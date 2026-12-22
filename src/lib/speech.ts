/**
 * Stimme des Showmasters. Zuerst ElevenLabs über die Supabase-Funktion „stimme“,
 * die jeden Satz einmal erzeugt und speichert. Klappt das nicht (kein Netz, kein Guthaben),
 * spricht die Gerätestimme (Web Speech API). Die Oberfläche ruft nur speak() und stop() auf.
 */
import { DEFAULT_VOICE, SUPABASE_KEY, SUPABASE_URL, VOICES, type VoiceId } from "./config";

const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/stimme`;
const REQUEST_TIMEOUT_MS = 8000;
const VOICE_KEY = "bluffspiel:showmaster";

/** Am Spieltisch gewählte Stimme, bleibt in diesem Browser gespeichert. */
export function loadVoice(): VoiceId {
  try {
    const saved = localStorage.getItem(VOICE_KEY);
    if (saved && Object.hasOwn(VOICES, saved)) return saved as VoiceId;
  } catch {
    // Kein Speicher: Standardstimme.
  }
  return DEFAULT_VOICE;
}

export function saveVoice(voice: VoiceId): void {
  try {
    localStorage.setItem(VOICE_KEY, voice);
  } catch {
    // Dann gilt die Standardstimme.
  }
}

export function speechAvailable(): boolean {
  return typeof window !== "undefined" && ("speechSynthesis" in window || "Audio" in window);
}

/** Teilt in Sätze, damit feste Sprüche einzeln gespeichert und wiederverwendet werden. */
export function splitSentences(text: string): string[] {
  const parts = text.replace(/\s+/g, " ").trim().match(/[^.!?…]+[.!?…]+["“”«»]?|[^.!?…]+$/g) ?? [];
  const out: string[] = [];
  let pending = "";
  for (const raw of parts) {
    const s = `${pending}${raw.trim()}`;
    if (!raw.trim()) continue;
    // Sehr kurze Stücke („1.“) mit dem nächsten Satz zusammen sprechen.
    if (raw.trim().length < 4) {
      pending = `${s} `;
      continue;
    }
    pending = "";
    out.push(s.length > 380 ? s.slice(0, 380) : s);
  }
  if (pending.trim()) out.push(pending.trim());
  return out;
}

// ---------------------------------------------------------------- Gerätestimme

function germanVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("de"));
  // Männliche Stimmen bevorzugen, passend zum Showmaster.
  const preferred = ["Markus", "Yannick", "Conrad", "Killian", "Stefan", "Google Deutsch"];
  return voices.find((v) => preferred.some((p) => v.name.includes(p))) ?? voices[0];
}

function deviceSpeak(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window) || !text.trim()) return resolve();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "de-DE";
    const voice = germanVoice();
    if (voice) utterance.voice = voice;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

// ---------------------------------------------------------------- ElevenLabs

/** Merkt sich Adressen bereits erzeugter Sätze für diesen Abend. */
const urlCache = new Map<string, Promise<string | null>>();
/** Nach einem harten Fehler (z. B. Guthaben alle) für diesen Abend nur noch Gerätestimme. */
let elevenDisabled = false;

function fetchUrl(sentence: string): Promise<string | null> {
  const voice = loadVoice();
  const cacheKey = `${voice}|${sentence}`;
  const cached = urlCache.get(cacheKey);
  if (cached) return cached;
  const promise = (async () => {
    if (elevenDisabled) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(FUNCTION_URL, {
        method: "POST",
        headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ text: sentence, voice }),
        signal: controller.signal,
      });
      if (!res.ok) {
        // Nicht eingerichtet, Guthaben alle oder Schlüssel ungültig: heute nicht mehr versuchen.
        // Bei 429 (zu viele gleichzeitig) nur diesen Satz mit der Gerätestimme sprechen.
        if (res.status === 503 || res.status === 401) elevenDisabled = true;
        if (res.status === 502) {
          const info = (await res.json().catch(() => ({}))) as { status?: number };
          if (info.status === 401 || info.status === 402) elevenDisabled = true;
        }
        return null;
      }
      const data = (await res.json()) as { url?: string };
      return data.url ?? null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();
  urlCache.set(cacheKey, promise);
  // Fehlschläge nicht dauerhaft merken.
  promise.then((url) => url || urlCache.delete(cacheKey));
  return promise;
}

let current: HTMLAudioElement | null = null;
let generation = 0;

function playUrl(url: string, isCurrent: () => boolean): Promise<boolean> {
  return new Promise((resolve) => {
    if (!isCurrent()) return resolve(true);
    const audio = new Audio(url);
    current = audio;
    audio.onended = () => resolve(true);
    audio.onerror = () => resolve(false);
    audio.play().catch(() => resolve(false));
  });
}

/** Spricht den Text. Ergibt true, wenn er zu Ende gesprochen wurde, false bei Unterbrechung. */
export async function speak(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  stopSpeaking();
  const myGeneration = ++generation;
  const isCurrent = () => generation === myGeneration;
  const sentences = splitSentences(text);
  // Höchstens zwei Sätze gleichzeitig anfragen (Grenze des kostenlosen Kontos), dann der Reihe nach abspielen.
  const urls: (Promise<string | null> | undefined)[] = [];
  const request = (i: number) => {
    if (i >= sentences.length || urls[i]) return;
    urls[i] = fetchUrl(sentences[i]);
  };
  request(0);
  request(1);
  for (let i = 0; i < sentences.length; i++) {
    if (!isCurrent()) return false;
    request(i);
    const url = await urls[i];
    request(i + 2);
    if (!isCurrent()) return false;
    const ok = url ? await playUrl(url, isCurrent) : false;
    if (!ok && isCurrent()) await deviceSpeak(sentences[i]);
  }
  return isCurrent();
}

export function stopSpeaking(): void {
  generation++;
  if (current) {
    current.pause();
    current = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
