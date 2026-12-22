/**
 * Stimme des Showmasters. Jeder Satz liegt als Aufnahme in public/stimme, es wird nichts
 * neu erzeugt. Fehlt eine Aufnahme, spricht die Gerätestimme (Web Speech API).
 * Neue Texte aufnehmen: scripts/stimme-aufnehmen.mts.
 */
import { DEFAULT_VOICE, VOICES, type VoiceId } from "./config";
import { recordingPath } from "./recordings";
import { splitSentences } from "./sentences";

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

// ---------------------------------------------------------------- Aufnahmen

let current: HTMLAudioElement | null = null;
let generation = 0;

function load(sentence: string): HTMLAudioElement {
  const audio = new Audio(recordingPath(loadVoice(), sentence));
  audio.preload = "auto";
  return audio;
}

function play(audio: HTMLAudioElement): Promise<boolean> {
  return new Promise((resolve) => {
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
  let next = sentences.length ? load(sentences[0]) : null;
  for (let i = 0; i < sentences.length; i++) {
    const audio = next!;
    // Den folgenden Satz schon laden, damit keine Lücke entsteht.
    next = i + 1 < sentences.length ? load(sentences[i + 1]) : null;
    const ok = await play(audio);
    if (!isCurrent()) return false;
    if (!ok) await deviceSpeak(sentences[i]);
    if (!isCurrent()) return false;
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
