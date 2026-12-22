import { eligibleBluffers, eligibleGuessers, totalRounds } from "./engine";
import { rankEstimates, type RankedEstimate } from "./estimate";
import { getQuestion, isEstimate, isTrueFalse } from "./questions";
import type { Category, GameState, Phase, Player, RoundResult, Settings, Source } from "./types";

/** Was alle sehen dürfen. Enthält nie die Wahrheit vor der Auflösung. */
export interface PublicState {
  roomId: string;
  phase: Phase;
  players: Player[];
  settings: Settings;
  scores: Record<string, number>;
  totalRounds: number;
  round: PublicRound | null;
}

export interface RevealItem {
  id: string;
  text: string;
  authors: string[];
  voters: string[];
  isTruth: boolean;
}

export interface PublicRound {
  number: number;
  isTiebreak: boolean;
  category: Category;
  subtitle?: string;
  prompt: string;
  isTrueFalse: boolean;
  isEstimate: boolean;
  /** Einheit der Schätzfrage. Fehlt bei Jahreszahlen. */
  unit?: string;
  /** Alle Schätzungen, die beste zuerst. Erst bei der Auflösung gesetzt. */
  estimates: RankedEstimate[] | null;
  readerId: string | null;
  deadline: number | null;
  /** Restzeit in Millisekunden, solange die Uhr angehalten ist. */
  remainingMs?: number;
  bluffers: string[];
  bluffedIds: string[];
  guessers: string[];
  votedIds: string[];
  options: { id: string; text: string }[] | null;
  revealStep: number;
  revealTotal: number;
  revealed: RevealItem[];
  /** Erst nach Aufdecken der Wahrheit gesetzt. */
  truth: { answer: string; source: Source } | null;
  result: RoundResult | null;
}

/** Was nur ein bestimmter Spieler sieht. */
export interface PrivateState {
  playerId: string;
  isReader: boolean;
  /** Nur für den menschlichen Vorleser bei Bluff- und Schätzfragen. */
  readerAnswer: { answer: string; source: Source } | null;
  myBluff: string | null;
  knewTruth: boolean;
  canBluff: boolean;
  canGuess: boolean;
  ownOptionIds: string[];
  myVote: string | null;
  myEstimate: number | null;
  /** Der Vorleser hat den Bluff zurückgegeben, ein neuer fehlt noch. */
  mustRedo: boolean;
  /** Nur für den menschlichen Vorleser beim Bluffen: die eingegangenen Bluffs. */
  readerBluffs: { authorId: string; text: string; returnable: boolean }[];
}

export function toPublicState(state: GameState): PublicState {
  const round = state.round;
  let publicRound: PublicRound | null = null;
  if (round) {
    const q = getQuestion(round.questionId);
    const options = round.options ?? [];
    const showReveal = state.phase === "reveal" && round.revealStep >= 0;
    const afterReveal = state.phase === "scores" || state.phase === "final";
    const revealedIds = afterReveal
      ? round.revealOrder
      : showReveal
        ? round.revealOrder.slice(0, round.revealStep + 1)
        : [];
    const revealed: RevealItem[] = revealedIds
      .map((id) => options.find((o) => o.id === id))
      .filter((o) => o !== undefined)
      .map((o) => ({
        id: o.id,
        text: o.text,
        authors: o.authors,
        voters: Object.entries(round.votes)
          .filter(([, v]) => v === o.id)
          .map(([voter]) => voter),
        isTruth: o.isTruth,
      }));
    const estimate = isEstimate(q);
    const truthShown = estimate ? showReveal || afterReveal : revealed.some((r) => r.isTruth);
    publicRound = {
      number: round.number,
      isTiebreak: round.isTiebreak,
      category: q.category,
      subtitle: q.subtitle,
      prompt: q.prompt,
      isTrueFalse: isTrueFalse(q),
      isEstimate: estimate,
      unit: q.unit,
      estimates: estimate && truthShown ? rankEstimates(q, round.estimates ?? {}) : null,
      readerId: round.readerId,
      deadline: round.deadline,
      remainingMs: round.remainingMs,
      bluffers: eligibleBluffers(state),
      bluffedIds: Object.keys(round.bluffs),
      guessers: eligibleGuessers(state),
      votedIds: Object.keys(estimate ? (round.estimates ?? {}) : round.votes),
      options:
        state.phase === "guessing" || (state.phase === "reveal" && round.revealStep === -1)
          ? options.map((o) => ({ id: o.id, text: o.text }))
          : null,
      revealStep: round.revealStep,
      revealTotal: round.revealOrder.length,
      revealed,
      truth: truthShown ? { answer: q.answer, source: q.source } : null,
      result: state.phase === "scores" || state.phase === "final" ? round.result : null,
    };
  }
  return {
    roomId: state.roomId,
    phase: state.phase,
    players: state.players,
    settings: state.settings,
    scores: state.scores,
    totalRounds: totalRounds(state),
    round: publicRound,
  };
}

export function toPrivateState(state: GameState, playerId: string): PrivateState {
  const round = state.round;
  const empty: PrivateState = {
    playerId,
    isReader: false,
    readerAnswer: null,
    myBluff: null,
    knewTruth: false,
    canBluff: false,
    canGuess: false,
    ownOptionIds: [],
    myVote: null,
    myEstimate: null,
    mustRedo: false,
    readerBluffs: [],
  };
  if (!round) return empty;
  const q = getQuestion(round.questionId);
  const isReader = round.readerId === playerId;
  return {
    playerId,
    isReader,
    readerAnswer: isReader && !isTrueFalse(q) ? { answer: q.answer, source: q.source } : null,
    myBluff: round.bluffs[playerId] ?? null,
    knewTruth: round.knewTruth.includes(playerId),
    canBluff: state.phase === "bluffing" && eligibleBluffers(state).includes(playerId),
    canGuess: state.phase === "guessing" && eligibleGuessers(state).includes(playerId),
    ownOptionIds: (round.options ?? []).filter((o) => o.authors.includes(playerId)).map((o) => o.id),
    myVote: round.votes[playerId] ?? null,
    myEstimate: round.estimates?.[playerId] ?? null,
    mustRedo: state.phase === "bluffing" && (round.returned ?? []).includes(playerId) && !round.bluffs[playerId],
    readerBluffs:
      isReader && state.phase === "bluffing"
        ? Object.entries(round.bluffs).map(([authorId, text]) => ({
            authorId,
            text,
            returnable: !(round.returned ?? []).includes(authorId),
          }))
        : [],
  };
}

/** Antworten heißen A, B, C … (Zahlen sprang die Stimme manchmal ins Englische). */
export function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}
