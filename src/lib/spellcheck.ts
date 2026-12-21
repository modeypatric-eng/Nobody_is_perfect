/**
 * Kostenlose Rechtschreibprüfung über die öffentliche LanguageTool-API
 * (https://languagetool.org/http-api/). Kein Konto, kein Schlüssel.
 * Es geht nur der Bluff-Text hin, kein Name.
 */

import { levenshtein } from "../game/similarity";

const ENDPOINT = "https://api.languagetool.org/v2/check";
const TIMEOUT_MS = 3500;

/** Nur echte Schreibfehler werden still verbessert, keine Stil- oder Grammatikvorschläge. */
const AUTO_CATEGORIES = new Set(["TYPOS", "CASING", "COMPOUNDING", "CONFUSED_WORDS"]);

export interface LtMatch {
  offset: number;
  length: number;
  replacements: { value: string }[];
  rule?: { id?: string; category?: { id?: string } };
}

/**
 * Nur kleine Verbesserungen übernehmen (höchstens 2 Buchstaben anders, Groß/klein egal).
 * So wird aus „Banannen“ „Bananen“, aber nicht aus „feelern“ plötzlich „vielen“.
 */
export function isSmallFix(original: string, replacement: string): boolean {
  const a = original.toLocaleLowerCase("de-DE");
  const b = replacement.toLocaleLowerCase("de-DE");
  return levenshtein(a, b) <= (a.length <= 3 ? 1 : 2);
}

/** Wendet die eindeutigen Korrekturen auf den Text an (von hinten nach vorn). */
export function applyCorrections(text: string, matches: LtMatch[]): string {
  const usable = matches
    .filter((m) => AUTO_CATEGORIES.has(m.rule?.category?.id ?? "") && m.replacements[0]?.value !== undefined)
    .sort((a, b) => b.offset - a.offset);
  let result = text;
  let lastStart = Infinity;
  for (const m of usable) {
    // Überlappende Treffer überspringen.
    if (m.offset + m.length > lastStart) continue;
    if (!isSmallFix(text.slice(m.offset, m.offset + m.length), m.replacements[0].value)) continue;
    result = result.slice(0, m.offset) + m.replacements[0].value + result.slice(m.offset + m.length);
    lastStart = m.offset;
  }
  return result;
}

/** Großschreibung am Anfang, Leerzeichen glätten. */
export function tidy(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t ? t[0].toLocaleUpperCase("de-DE") + t.slice(1) : t;
}

/**
 * Liefert den verbesserten Text. Ist der Dienst nicht erreichbar oder zu langsam,
 * kommt der Originaltext zurück. Das Spiel hängt nie an der Prüfung.
 */
export async function correctSpelling(text: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const original = text.trim();
  if (!original) return original;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const body = new URLSearchParams({ text: original, language: "de-DE" });
    const res = await fetchImpl(ENDPOINT, { method: "POST", body, signal: controller.signal });
    if (!res.ok) return original;
    const data = (await res.json()) as { matches?: LtMatch[] };
    return tidy(applyCorrections(original, data.matches ?? []));
  } catch {
    return original;
  } finally {
    clearTimeout(timer);
  }
}
