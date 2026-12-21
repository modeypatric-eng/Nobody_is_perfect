/**
 * Einfacher Textvergleich für Etappe 1: erkennt fast gleiche Antworten
 * (Groß-/Kleinschreibung, Satzzeichen, Füllwörter, kleine Tippfehler).
 * In Etappe 4 übernimmt das eine KI.
 */

const STOP_WORDS = new Set([
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "eines",
  "er", "sie", "es", "ist", "sind", "war", "wird", "werden", "man", "und", "oder", "zu", "im", "in",
  "am", "an", "auf", "von", "vom", "mit", "fuer", "als", "so", "sehr", "ganz", "nur", "auch",
]);

export function normalize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0 && !STOP_WORDS.has(w));
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

interface Scores {
  char: number;
  word: number;
  compact: number;
  glued: number;
}

function scores(a: string, b: string): Scores | null {
  const ta = normalize(a);
  const tb = normalize(b);
  if (!ta.length || !tb.length) return null;
  const ja = ta.join(" ");
  const jb = tb.join(" ");
  const charScore = 1 - levenshtein(ja, jb) / Math.max(ja.length, jb.length);

  // Wortweise: Anteil der Wörter, die im jeweils anderen Text (fast) vorkommen.
  const matches = (x: string[], y: string[]) =>
    x.filter((w) => y.some((v) => v === w || (w.length > 4 && levenshtein(w, v) <= 1))).length;
  const wordScore = (matches(ta, tb) + matches(tb, ta)) / (ta.length + tb.length);

  // Zusammengesetzte Wörter: „Laib Käse“ ≈ „Käselaib“.
  const compact = (t: string[]) => [...t].sort().join("");
  const ca = compact(ta);
  const cb = compact(tb);
  const compactScore = 1 - levenshtein(ca, cb) / Math.max(ca.length, cb.length);
  const glued = ta.join("") === tb.join("") || ca === cb ? 1 : 0;

  return { char: charScore, word: wordScore, compact: compactScore, glued };
}

/** Ähnlichkeit zwischen 0 und 1. */
export function similarity(a: string, b: string): number {
  const s = scores(a, b);
  return s ? Math.max(s.char, s.word, s.compact, s.glued) : 0;
}

/**
 * Gleiche Bedeutung? Zeichenvergleich ist strenger als Wortvergleich, damit
 * „Bluff von Anna“ und „Bluff von Bernd“ getrennt bleiben, Tippfehler aber nicht.
 */
export function isSameAnswer(a: string, b: string): boolean {
  const s = scores(a, b);
  if (!s) return false;
  return s.glued === 1 || s.word >= 0.8 || s.char >= 0.85 || s.compact >= 0.85;
}
