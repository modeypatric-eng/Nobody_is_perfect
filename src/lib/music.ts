/**
 * Musik am Spieltisch, während die Uhr läuft: erst das Thema der Kategorie, in den letzten
 * 30 Sekunden der gemeinsame Countdown, dessen Schlusstreffer genau auf null fällt.
 * Web Audio statt <audio>, weil sich damit sekundengenau planen und auch auf iPads ausblenden lässt.
 */
import type { Category } from "../game/types";

export type Track = "begriffe" | "kurioses" | "tempo" | "countdown" | "intro";

const THEME: Record<Category, Track> = {
  begriffe: "begriffe",
  kuriositaeten: "kurioses",
  wahrfalsch: "tempo",
  schaetzfragen: "tempo",
};

/** Stelle des Schlusstreffers in countdown.mp3, in Sekunden. */
export const COUNTDOWN_HIT = 30.03;
const VOLUME = 0.5;
const DUCKED_VOLUME = 0.12;
/** Beim Intro spricht niemand, der Jingle darf lauter sein als die Musik beim Nachdenken. */
const INTRO_GAIN = 1.6;
const CROSSFADE = 0.4;
const FADE_OUT = 0.6;

export interface Cue {
  track: Track;
  /** Start in Sekunden ab jetzt. */
  delay: number;
  /** Einstieg in das Stück in Sekunden (größer null nach einem Neuladen). */
  offset: number;
  /** Ende in Sekunden ab jetzt; fehlt es, spielt das Stück aus. */
  stop?: number;
}

/** Was wann spielt, wenn von `total` Sekunden noch `remaining` übrig sind. */
export function planCues(category: Category, total: number, remaining: number): Cue[] {
  if (remaining <= 0) return [];
  const untilCountdown = remaining - COUNTDOWN_HIT;
  const cues: Cue[] = [];
  if (untilCountdown > 0) {
    cues.push({ track: THEME[category], delay: 0, offset: Math.max(0, total - remaining), stop: untilCountdown });
  }
  cues.push({ track: "countdown", delay: Math.max(0, untilCountdown), offset: Math.max(0, -untilCountdown) });
  return cues;
}

// ---------------------------------------------------------------- Wiedergabe

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let ducked = false;
const buffers = new Map<Track, Promise<AudioBuffer | null>>();
let playing: { gain: GainNode; sources: AudioBufferSourceNode[]; deadline: number } | null = null;
let generation = 0;

function context(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  const created = new AudioContext();
  ctx = created;
  master = created.createGain();
  master.gain.value = ducked ? DUCKED_VOLUME : VOLUME;
  master.connect(created.destination);
  // Browser erlauben Ton erst nach einer Berührung, zum Beispiel nach dem Neuladen.
  const unlock = () => {
    if (created.state !== "running") void created.resume().catch(() => {});
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  return created;
}

function load(track: Track, audio: AudioContext): Promise<AudioBuffer | null> {
  const known = buffers.get(track);
  if (known) return known;
  const promise = fetch(`/musik/${track}.mp3`)
    .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
    .then((data) => audio.decodeAudioData(data))
    .catch(() => {
      // Fehlschläge nicht merken, die nächste Frage versucht es erneut.
      buffers.delete(track);
      return null;
    });
  buffers.set(track, promise);
  return promise;
}

/** Lädt alle Stücke vorab, damit die Musik pünktlich einsetzt. */
export function preloadMusic(): void {
  const audio = context();
  if (!audio) return;
  for (const track of [...new Set(Object.values(THEME)), "countdown" as const, "intro" as const]) void load(track, audio);
}

/** Spielt die Musik zur laufenden Uhr. `deadline` ist deren Ende in Millisekunden (Date.now). */
export async function playMusic(category: Category, total: number, deadline: number): Promise<void> {
  const audio = context();
  if (!audio || !master) return;
  stopMusic();
  const mine = generation;
  const tracks: Track[] = [THEME[category], "countdown"];
  const loaded = await Promise.all(tracks.map((t) => load(t, audio)));
  // Wartet, bis der Browser Ton erlaubt; erst dann stimmt die Zeitrechnung.
  await audio.resume().catch(() => {});
  if (mine !== generation || audio.state !== "running") return;

  const start = audio.currentTime;
  const gain = audio.createGain();
  gain.connect(master);
  const sources: AudioBufferSourceNode[] = [];
  for (const cue of planCues(category, total, (deadline - Date.now()) / 1000)) {
    const buffer = loaded[tracks.indexOf(cue.track)];
    if (!buffer || cue.offset >= buffer.duration) continue;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const own = audio.createGain();
    source.connect(own).connect(gain);
    source.start(start + cue.delay, cue.offset);
    if (cue.stop !== undefined) {
      own.gain.setValueAtTime(1, start + cue.stop);
      own.gain.linearRampToValueAtTime(0, start + cue.stop + CROSSFADE);
      source.stop(start + cue.stop + CROSSFADE);
    }
    sources.push(source);
  }
  playing = { gain, sources, deadline };
}

/** Beendet die Musik weich. Ist die Zeit abgelaufen, darf der Schlusstreffer ausklingen. */
export function stopMusic(): void {
  generation++;
  if (!playing || !ctx) return;
  const { gain, sources, deadline } = playing;
  playing = null;
  if (Date.now() >= deadline) return;
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(1, now);
  gain.gain.linearRampToValueAtTime(0, now + FADE_OUT);
  for (const source of sources) source.stop(now + FADE_OUT);
}

let introSound: { gain: GainNode; source: AudioBufferSourceNode } | null = null;

/** Spielt den Jingle. Ergibt sich, sobald er einsetzt (oder klar ist, dass kein Ton kommt), damit das Bild im Takt bleibt. */
export async function playIntro(): Promise<void> {
  const audio = context();
  if (!audio || !master) return;
  const wait = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000));
  const mine = generation;
  const buffer = await Promise.race([load("intro", audio), wait]);
  await Promise.race([audio.resume().catch(() => {}), wait]);
  if (!buffer || mine !== generation || audio.state !== "running") return;
  stopIntro();
  const gain = audio.createGain();
  gain.gain.value = INTRO_GAIN;
  gain.connect(master);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(gain);
  source.start();
  introSound = { gain, source };
}

export function stopIntro(): void {
  if (!introSound || !ctx) return;
  const { gain, source } = introSound;
  introSound = null;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  source.stop(ctx.currentTime + 0.5);
}

/** Leiser, solange der Showmaster spricht. */
export function duckMusic(on: boolean): void {
  ducked = on;
  if (ctx && master) master.gain.setTargetAtTime(on ? DUCKED_VOLUME : VOLUME, ctx.currentTime, 0.1);
}

// ---------------------------------------------------------------- Schalter

const KEY = "bluffspiel:musik";

export function loadMusicOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "aus";
  } catch {
    return true;
  }
}

export function saveMusicOn(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "an" : "aus");
  } catch {
    // Kein Speicher verfügbar: Der Schalter gilt nur bis zum Neuladen.
  }
}
