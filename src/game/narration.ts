import { computeRoundResult, leaders, totalRounds } from "./engine";
import { PHRASES, type PhraseKey } from "./phrases";
import { CATEGORY_LABELS } from "./types";
import { formatEstimate, rankEstimates } from "./estimate";
import { getQuestion, isEstimate, isTrueFalse } from "./questions";
import { hashString } from "./random";
import { optionLetter } from "./views";
import type { GameState } from "./types";

export interface Narration {
  /** Ändert sich mit jedem neuen Auftritt. */
  key: string;
  /** Spruch des Showmasters (wird angezeigt und gesprochen). */
  showmaster: string;
  /** Vorgelesener Text (Frage, Antworten). Leer, wenn ein Mensch vorliest. */
  read: string;
  /** Alles, was die Gerätestimme spricht, in der richtigen Reihenfolge. */
  speech: string;
  /** Frage (und Antworten) ohne Spruch, zum Wiederholen. Leer, wenn es nichts zu wiederholen gibt. */
  repeat: string;
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} und ${names[names.length - 1]}`;
}

function phrase(key: PhraseKey, seedKey: string, name = ""): string {
  const list = PHRASES[key];
  return list[hashString(seedKey) % list.length].replaceAll("{name}", name);
}

/** Text für die Sprachausgabe: Auslassungspunkte werden zu Pausen, Tausenderpunkte fallen weg. */
export function forSpeech(text: string): string {
  return text.replace(/[„“"]/g, "").replace(/(\d)\.(?=\d{3}(?!\d))/g, "$1").replace(/…/g, " … ").replace(/\s+/g, " ").trim();
}

function narrateParts(state: GameState): Omit<Narration, "speech" | "repeat"> & { readFirst?: boolean } {
  const round = state.round;
  const name = (id: string) => state.players.find((p) => p.id === id)?.name ?? "?";
  const base = `${state.seed}:${state.phase}:${round?.number ?? 0}:${round?.revealStep ?? 0}`;
  const humanReads = Boolean(round?.readerId);
  // Mit dieser Ansage weiß die Runde, wer gerade Spielleiter ist.
  const callReader = round?.readerId ? ` Spielleiter ist jetzt ${name(round.readerId)}. Bitte lesen Sie die Frage laut vor.` : "";

  if (!round || state.phase === "lobby") return { key: base, showmaster: "", read: "" };

  const q = getQuestion(round.questionId);
  const tf = isTrueFalse(q);
  const category = q.subtitle ? `${CATEGORY_LABELS[q.category]}, ${q.subtitle}` : CATEGORY_LABELS[q.category];
  const intro = round.number === 1 && !round.isTiebreak ? `${phrase("greeting", base)} ` : "";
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
      const options = (round.options ?? []).map((o, i) => `Antwort ${optionLetter(i)}: ${o.text}`).join(". ");
      return {
        key: base,
        showmaster: phrase("guessStart", base) + (round.readerId ? ` ${name(round.readerId)}, bitte lesen Sie jetzt alle Antworten vor.` : ""),
        read: humanReads ? "" : `Die Antworten. ${options}.`,
      };
    }

    case "reveal": {
      if (isEstimate(q)) {
        const best = rankEstimates(q, round.estimates ?? {}).filter((e) => e.winner);
        // Bei Gleichstand können die Besten darüber und darunter liegen, dann zählt nur der Name.
        const same = best.every((e) => e.value === best[0].value);
        const winners = best.length
          ? `Am nächsten dran: ${joinNames(best.map((e) => name(e.playerId)))}${same ? ` mit ${formatEstimate(best[0].value, q.unit)}` : ""}.`
          : phrase("noEstimates", base);
        return { key: base, showmaster: `${phrase("truth", base)} ${q.answer}. ${winners}`, read: "" };
      }
      if (round.revealStep === -1) {
        return {
          key: base,
          showmaster: "Bevor ich auflöse: Bedeuten zwei Antworten dasselbe? Dann legen Sie sie jetzt zusammen.",
          read: "",
        };
      }
      const option = round.options?.find((o) => o.id === round.revealOrder[round.revealStep]);
      if (!option) return { key: base, showmaster: "", read: "" };
      const voters = Object.entries(round.votes)
        .filter(([, v]) => v === option.id)
        .map(([voter]) => name(voter));
      if (!option.isTruth) {
        const authors = joinNames(option.authors.map(name));
        const victims = voters.length ? ` Hereingefallen: ${joinNames(voters)}.` : "";
        return {
          key: base,
          showmaster: (voters.length ? phrase("fooled", base, authors) : phrase("nobodyFooled", base, authors)) + victims,
          read: option.text,
          readFirst: true,
        };
      }
      const result = computeRoundResult(state);
      const correct = Object.values(result.perPlayer).some((r) => r.correct);
      const extra = result.allCorrect
        ? phrase("allCorrect", base)
        : !correct
          ? phrase("noneCorrect", base)
          : `Richtig getippt: ${joinNames(voters)}.`;
      const knew = round.knewTruth.length ? ` Gewusst hat es übrigens ${joinNames(round.knewTruth.map(name))}.` : "";
      return {
        key: base,
        showmaster: `${phrase("truth", base)} ${tf ? q.answer : `„${option.text}“`} ${extra}${knew}`,
        read: "",
      };
    }

    case "scores": {
      const result = round.result;
      const isLast = state.roundIndex >= totalRounds(state) - 1;
      const top = leaders(state.scores);
      let text = "Der Zwischenstand.";
      if (result && result.leadersAfter.length === 1 && result.leadersAfter.join() !== result.leadersBefore.join()) {
        // Ohne bisherige Spitze gibt es keinen Führungswechsel, nur einen ersten Vorsprung.
        const key = result.leadersBefore.length === 0 ? "firstLeader" : "leaderChange";
        text = phrase(key, base, name(result.leadersAfter[0]));
      }
      if (isLast && top.length > 1 && state.tiebreakPool.length > 0) text += ` ${phrase("tiebreak", base)}`;
      return { key: base, showmaster: text, read: "" };
    }

    case "final": {
      const top = leaders(state.scores);
      if (!top.length) return { key: base, showmaster: "Das Spiel ist aus. Punkte gab es keine, Spaß hoffentlich schon.", read: "" };
      const names = joinNames(top.map(name));
      return { key: base, showmaster: phrase(top.length > 1 ? "finalShared" : "final", base, names), read: "" };
    }
  }
  return { key: base, showmaster: "", read: "" };
}

export function narrate(state: GameState): Narration {
  const { readFirst, ...n } = narrateParts(state);
  const parts = readFirst ? [n.read, n.showmaster] : [n.showmaster, n.read];
  return { ...n, speech: forSpeech(parts.filter(Boolean).join(" ")), repeat: repeatText(state) };
}

function repeatText(state: GameState): string {
  const round = state.round;
  if (!round || round.readerId || (state.phase !== "bluffing" && state.phase !== "guessing")) return "";
  const q = getQuestion(round.questionId);
  const options =
    state.phase === "guessing" && !isTrueFalse(q) && !isEstimate(q)
      ? ` Die Antworten. ${(round.options ?? []).map((o, i) => `Antwort ${optionLetter(i)}: ${o.text}`).join(". ")}.`
      : "";
  return forSpeech(`Ich wiederhole die Frage. ${q.prompt}${options}`);
}
