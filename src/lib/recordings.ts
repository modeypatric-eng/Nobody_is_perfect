import { forSpeech } from "../game/narration";
import { PHRASES, type PhraseKey } from "../game/phrases";
import { CATEGORY_ORDER, QUESTIONS, isEstimate, isTrueFalse } from "../game/questions";
import { hashString } from "../game/random";
import { CATEGORY_LABELS } from "../game/types";
import type { VoiceId } from "./config";
import { splitSentences } from "./sentences";

/** Adresse der gespeicherten Aufnahme eines Satzes (liegt in public/stimme). */
export function recordingPath(voice: VoiceId, sentence: string): string {
  return `/stimme/${voice}/${hashString(sentence).toString(16).padStart(8, "0")}.mp3`;
}

/** So viele Fragen hat ein ganzes Spiel (4 je Kategorie). */
const MAX_QUESTIONS = 4 * CATEGORY_ORDER.length;

/** Alle Sätze, die der Showmaster sagen kann. Für jeden braucht es eine Aufnahme je Stimme. */
export function allSentences(): string[] {
  const texts = [
    ...Array.from({ length: MAX_QUESTIONS }, (_, i) => `Frage ${i + 1}.`),
    "Stechfrage.",
    "Schätzfrage.",
    "Wahr oder falsch?",
    ...QUESTIONS.filter((q) => !isEstimate(q) && !isTrueFalse(q)).map(
      (q) => `${CATEGORY_LABELS[q.category]}${q.subtitle ? `, ${q.subtitle}` : ""}.`,
    ),
    // „rejected“ wird nur angezeigt.
    ...(Object.keys(PHRASES) as PhraseKey[]).filter((key) => key !== "rejected").flatMap((key) => PHRASES[key]),
    ...QUESTIONS.flatMap((q) => [q.prompt, /[.!?…]$/.test(q.answer) ? q.answer : `${q.answer}.`]),
  ];
  return [...new Set(texts.flatMap((text) => splitSentences(forSpeech(text))))];
}
