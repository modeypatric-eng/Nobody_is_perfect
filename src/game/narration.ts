import { computeRoundResult, leaders, totalRounds } from "./engine";
import { PHRASES, type PickPhrase } from "./phrases";
import { CATEGORY_LABELS } from "./types";
import { getQuestion, isEstimate, isTrueFalse } from "./questions";
import { hashString } from "./random";
import type { GameState } from "./types";

export interface Narration {
  /** Ändert sich mit jedem neuen Auftritt. */
  key: string;
  /** Spruch des Showmasters (wird angezeigt und gesprochen). */
  showmaster: string;
  /** Vorgelesene Frage. Leer, wenn ein Mensch vorliest. Die Antworten stehen nur auf dem Bildschirm. */
  read: string;
  /** Alles, was die Gerätestimme spricht, in der richtigen Reihenfolge. */
  speech: string;
  /** Frage zum Wiederholen. Leer, wenn es nichts zu wiederholen gibt. */
  repeat: string;
}

/** Ohne Kartenstapel (z. B. in Tests) entscheidet nur der Auftritt. */
const pickByMoment: PickPhrase = (key, moment) => PHRASES[key][hashString(moment) % PHRASES[key].length];

/** Mit Satzzeichen am Ende, damit jede Antwort ein eigener Satz (und eine eigene Aufnahme) bleibt. */
const sentence = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);
const quoted = (text: string) => (/[.!?…]$/.test(text.trim()) ? `„${text.trim()}“` : `„${text.trim()}“.`);

/** Text für die Sprachausgabe: Auslassungspunkte werden zu Pausen, Tausenderpunkte fallen weg. */
export function forSpeech(text: string): string {
  return text.replace(/[„“"]/g, "").replace(/(\d)\.(?=\d{3}(?!\d))/g, "$1").replace(/…/g, " … ").replace(/\s+/g, " ").trim();
}

function narrateParts(state: GameState, phrase: PickPhrase): Omit<Narration, "speech" | "repeat"> {
  const round = state.round;
  const base = `${state.seed}:${state.phase}:${round?.number ?? 0}:${round?.revealStep ?? 0}`;
  const humanReads = Boolean(round?.readerId);
  const callReader = humanReads ? ` ${phrase("readerQuestion", base)}` : "";

  if (!round || state.phase === "lobby") return { key: base, showmaster: "", read: "" };

  const q = getQuestion(round.questionId);
  const tf = isTrueFalse(q);
  const category = q.subtitle ? `${CATEGORY_LABELS[q.category]}, ${q.subtitle}` : CATEGORY_LABELS[q.category];
  const total = totalRounds(state);
  const opening = round.isTiebreak
    ? null
    : round.number === 1
      ? "greeting"
      : state.roundIndex === total - 1
        ? "lastQuestion"
        : total >= 8 && state.roundIndex === total / 2
          ? "halftime"
          : null;
  const intro = opening ? `${phrase(opening, base)} ` : "";
  const label = round.isTiebreak ? "Stechfrage" : `Frage ${round.number}`;

  switch (state.phase) {
    case "bluffing":
      return {
        key: base,
        showmaster: intro + phrase("bluffStart", base) + callReader,
        read: humanReads ? "" : `${label}. ${category}. ${q.prompt}`,
      };

    case "guessing": {
      if (isEstimate(q)) {
        return {
          key: base,
          showmaster: intro + phrase("estimateStart", base) + callReader,
          read: humanReads ? "" : `${label}. Schätzfrage. ${q.prompt}`,
        };
      }
      if (tf) {
        return {
          key: base,
          showmaster: intro + phrase("trueFalseStart", base) + callReader,
          read: humanReads ? "" : `${label}. Wahr oder falsch? ${q.prompt}`,
        };
      }
      return {
        key: base,
        showmaster: phrase("guessStart", base) + (humanReads ? ` ${phrase("readerAnswers", base)}` : ""),
        // Bewusst nicht vorlesen: Erfundene Antworten lassen sich nicht vorab aufnehmen,
        // und nur die echte zu sprechen, würde sie verraten.
        read: "",
      };
    }

    case "reveal": {
      if (isEstimate(q)) {
        const comment = phrase(Object.keys(round.estimates ?? {}).length ? "bestEstimate" : "noEstimates", base);
        return { key: base, showmaster: `${phrase("truth", base)} ${sentence(q.answer)} ${comment}`, read: "" };
      }
      if (round.revealStep === -1) {
        return {
          key: base,
          showmaster: phrase("merge", base),
          read: "",
        };
      }
      const option = round.options?.find((o) => o.id === round.revealOrder[round.revealStep]);
      if (!option) return { key: base, showmaster: "", read: "" };
      if (!option.isTruth) {
        const victims = Object.values(round.votes).filter((v) => v === option.id).length;
        return {
          key: base,
          showmaster: phrase(victims >= 3 ? "fooledMany" : victims ? "fooled" : "nobodyFooled", base),
          read: "",
        };
      }
      const result = computeRoundResult(state);
      const correct = Object.values(result.perPlayer).some((r) => r.correct);
      const extra = phrase(result.allCorrect ? "allCorrect" : correct ? "someCorrect" : "noneCorrect", base);
      const knew = round.knewTruth.length ? ` ${phrase("knewTruth", base)}` : "";
      return {
        key: base,
        showmaster: `${phrase("truth", base)} ${tf ? sentence(q.answer) : quoted(option.text)} ${extra}${knew}`,
        read: "",
      };
    }

    case "scores": {
      const result = round.result;
      const isLast = state.roundIndex >= totalRounds(state) - 1;
      const after = result?.leadersAfter ?? [];
      const before = result?.leadersBefore ?? [];
      const changed = after.join() !== before.join();
      if (isLast && after.length > 1 && state.tiebreakPool.length > 0) {
        return { key: base, showmaster: phrase("tiebreak", base), read: "" };
      }
      // Ohne bisherige Spitze gibt es keinen Führungswechsel, nur einen ersten Vorsprung.
      const key =
        changed && after.length === 1
          ? before.length === 0
            ? "firstLeader"
            : "leaderChange"
          : changed && after.length > 1 && !isLast
            ? "leaderTie"
            : "standings";
      return { key: base, showmaster: phrase(key, base), read: "" };
    }

    case "final": {
      const top = leaders(state.scores).length;
      return { key: base, showmaster: phrase(top === 0 ? "finalNoPoints" : top > 1 ? "finalShared" : "final", base), read: "" };
    }
  }
  return { key: base, showmaster: "", read: "" };
}

export function narrate(state: GameState, phrase: PickPhrase = pickByMoment): Narration {
  const n = narrateParts(state, phrase);
  return { ...n, speech: forSpeech([n.showmaster, n.read].filter(Boolean).join(" ")), repeat: repeatText(state, n.key, phrase) };
}

function repeatText(state: GameState, moment: string, phrase: PickPhrase): string {
  const round = state.round;
  if (!round || round.readerId || (state.phase !== "bluffing" && state.phase !== "guessing")) return "";
  const q = getQuestion(round.questionId);
  return forSpeech(`${phrase("repeat", moment)} ${q.prompt}`);
}
