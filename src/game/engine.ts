import { CATEGORY_ORDER, QUESTIONS, getQuestion, hasQuestion, isBluff, isEstimate, isTrueFalse } from "./questions";
import { isValidEstimate, rankEstimates } from "./estimate";
import { mulberry32, shuffle } from "./random";
import { isSameAnswer } from "./similarity";
import type {
  Action,
  AnswerOption,
  Category,
  GameState,
  PlayerRoundResult,
  Question,
  Round,
  RoundResult,
  Settings,
} from "./types";

const MIN_PLAYERS = 3;
/** Im Testmodus reicht ein Spieler, mit menschlichem Vorleser braucht es dazu einen zweiten. */
export function minPlayers({ testMode, readerMode }: Settings): number {
  if (!testMode) return MIN_PLAYERS;
  return readerMode === "mensch" ? 2 : 1;
}
export const MAX_NAME_LENGTH = 20;
export const MAX_BLUFF_LENGTH = 120;

export const DEFAULT_SETTINGS: Settings = {
  readerMode: "computer",
  perCategory: 4,
  bluffSeconds: 90,
  guessSeconds: 45,
};

/** So lange bleibt die aufgedeckte Wahrheit stehen, dann kommt der Punktestand von selbst. */
export const AUTO_SCORES_SECONDS = 10;
/** Bei Schätzfragen gibt es mehr zu lesen: alle Schätzungen auf einmal. */
export const ESTIMATE_REVEAL_SECONDS = 15;

export const POINTS = {
  correctGuess: 2,
  perFooled: 3,
  knewTruth: 2,
  trueFalseCorrect: 2,
  closestEstimate: 1,
} as const;

export function createGame(roomId: string, seed: number): GameState {
  return {
    roomId,
    phase: "lobby",
    players: [],
    settings: { ...DEFAULT_SETTINGS },
    questionOrder: [],
    tiebreakPool: [],
    roundIndex: 0,
    round: null,
    scores: {},
    seed,
    rngCounter: 0,
  };
}

/** Liefert einen Zufallsgenerator und den Zustand mit erhöhtem Zähler. */
function nextRandom(state: GameState): [() => number, GameState] {
  const rand = mulberry32(state.seed + state.rngCounter * 7919);
  return [rand, { ...state, rngCounter: state.rngCounter + 1 }];
}

// ---------------------------------------------------------------- Abfragen

export function currentQuestion(state: GameState): Question | null {
  return state.round ? getQuestion(state.round.questionId) : null;
}

export function totalRounds(state: GameState): number {
  return state.questionOrder.length;
}

export function eligibleBluffers(state: GameState): string[] {
  const round = state.round;
  if (!round || !isBluff(getQuestion(round.questionId))) return [];
  return state.players.map((p) => p.id).filter((id) => id !== round.readerId);
}

export function eligibleGuessers(state: GameState): string[] {
  const round = state.round;
  if (!round) return [];
  const ids = state.players.map((p) => p.id);
  // Bei Wahr/Falsch raten alle, auch der Vorleser.
  if (isTrueFalse(getQuestion(round.questionId))) return ids;
  return ids.filter((id) => id !== round.readerId && !round.knewTruth.includes(id));
}

export function leaders(scores: Record<string, number>): string[] {
  const entries = Object.entries(scores);
  const max = Math.max(0, ...entries.map(([, s]) => s));
  if (max <= 0) return [];
  return entries.filter(([, s]) => s === max).map(([id]) => id);
}

export function validateName(state: GameState, playerId: string, rawName: string): string | null {
  const name = rawName.trim();
  if (!name) return "Bitte geben Sie einen Namen ein.";
  if (name.length > MAX_NAME_LENGTH) return `Höchstens ${MAX_NAME_LENGTH} Zeichen, bitte.`;
  const taken = state.players.some(
    (p) => p.id !== playerId && p.name.toLocaleLowerCase("de-DE") === name.toLocaleLowerCase("de-DE"),
  );
  if (taken) return "Diesen Namen gibt es in dieser Runde schon.";
  return null;
}

/**
 * Gespeicherten Spielstand übernehmen. Enthält er Fragen, die es nicht mehr gibt,
 * geht es mit denselben Spielern zurück in die Lobby.
 */
export function restoreGame(saved: GameState): GameState {
  const ids = [...saved.questionOrder, ...saved.tiebreakPool, ...(saved.round ? [saved.round.questionId] : [])];
  if (ids.every(hasQuestion)) return saved;
  const fresh = createGame(saved.roomId, saved.seed);
  return { ...fresh, players: saved.players, settings: { ...saved.settings, perCategory: fresh.settings.perCategory } };
}

export function canJoin(state: GameState, playerId: string): boolean {
  return state.phase === "lobby" || state.players.some((p) => p.id === playerId);
}

// ---------------------------------------------------------------- Aufbau

/**
 * Stellt die Fragen eines Spiels zusammen. Fragen aus `asked` (älteste zuerst) kommen
 * erst dran, wenn ihre Kategorie nichts Neues mehr hat, und dann die ältesten zuerst.
 */
export function buildQuestionOrder(
  perCategory: number,
  rand: () => number,
  asked: string[] = [],
  pool: Question[] = QUESTIONS,
): { order: string[]; tiebreakPool: string[] } {
  const askedAt = new Map(asked.map((id, i) => [id, i]));
  const mix = (questions: Question[]) =>
    shuffle(questions, rand).sort((a, b) => (askedAt.get(a.id) ?? -1) - (askedAt.get(b.id) ?? -1));
  const byCategory = new Map<Category, Question[]>();
  for (const cat of CATEGORY_ORDER) {
    byCategory.set(cat, mix(pool.filter((q) => q.category === cat)));
  }
  const order: string[] = [];
  for (let i = 0; i < perCategory; i++) {
    const block = shuffle(CATEGORY_ORDER, rand)
      .map((cat) => byCategory.get(cat)![i])
      .filter((q): q is Question => Boolean(q));
    order.push(...block.map((q) => q.id));
  }
  const used = new Set(order);
  // Stechfragen: übrige Bluff-Fragen zuerst, dann der Rest.
  const rest = pool.filter((q) => !used.has(q.id));
  const tiebreakPool = mix(rest.filter(isBluff))
    .concat(mix(rest.filter((q) => !isBluff(q))))
    .map((q) => q.id);
  return { order, tiebreakPool };
}

function trueFalseOptions(q: Question): AnswerOption[] {
  return [
    { id: "wahr", text: "Wahr", authors: [], isTruth: q.isTrue === true },
    { id: "falsch", text: "Falsch", authors: [], isTruth: q.isTrue === false },
  ];
}

function startRound(state: GameState, questionId: string, isTiebreak: boolean): GameState {
  const q = getQuestion(questionId);
  const number = state.round ? state.round.number + 1 : 1;
  const readerId =
    state.settings.readerMode === "mensch" && state.players.length
      ? state.players[(number - 1) % state.players.length].id
      : null;
  const bluff = isBluff(q);
  const round: Round = {
    number,
    questionId,
    isTiebreak,
    readerId,
    bluffs: {},
    knewTruth: [],
    options: isTrueFalse(q) ? trueFalseOptions(q) : null,
    votes: {},
    estimates: {},
    deadline: null,
    returned: [],
    rejected: [],
    revealOrder: [],
    revealStep: -1,
    result: null,
  };
  return { ...state, phase: bluff ? "bluffing" : "guessing", round };
}

/** Fasst fast gleiche Bluffs zusammen und mischt sie mit der Wahrheit. */
export function buildOptions(
  bluffs: Record<string, string>,
  playerOrder: string[],
  truth: string,
  rand: () => number,
): AnswerOption[] {
  const groups: { text: string; authors: string[] }[] = [];
  for (const pid of playerOrder) {
    const text = bluffs[pid];
    if (!text) continue;
    const group = groups.find((g) => isSameAnswer(g.text, text));
    if (group) group.authors.push(pid);
    else groups.push({ text, authors: [pid] });
  }
  const all = [
    ...groups.map((g) => ({ text: g.text, authors: g.authors, isTruth: false })),
    { text: truth, authors: [] as string[], isTruth: true },
  ];
  // IDs erst nach dem Mischen vergeben, damit sie nichts verraten.
  return shuffle(all, rand).map((o, i) => ({ id: `o${i + 1}`, ...o }));
}

function goGuessing(state: GameState): GameState {
  const round = state.round!;
  const q = getQuestion(round.questionId);
  const [rand, s] = nextRandom(state);
  const options = buildOptions(
    round.bluffs,
    state.players.map((p) => p.id),
    q.answer,
    rand,
  );
  return {
    ...s,
    phase: "guessing",
    round: { ...round, options, deadline: null, remainingMs: undefined },
  };
}

function goReveal(state: GameState, now: number): GameState {
  const round = state.round!;
  const q = getQuestion(round.questionId);
  if (isEstimate(q)) {
    return { ...state, phase: "reveal", round: { ...round, deadline: now + ESTIMATE_REVEAL_SECONDS * 1000, revealStep: 0 } };
  }
  if (isTrueFalse(q)) {
    const truth = round.options!.find((o) => o.isTruth)!;
    return {
      ...state,
      phase: "reveal",
      round: { ...round, deadline: now + AUTO_SCORES_SECONDS * 1000, revealOrder: [truth.id], revealStep: 0 },
    };
  }
  return { ...state, phase: "reveal", round: { ...round, deadline: null, revealStep: -1 } };
}

/** Bluffs nach Stimmen aufsteigend, die Wahrheit zuletzt. */
export function computeRevealOrder(round: Round): string[] {
  const options = round.options ?? [];
  const votesFor = (id: string) => Object.values(round.votes).filter((v) => v === id).length;
  const bluffs = options
    .filter((o) => !o.isTruth)
    .map((o, i) => ({ id: o.id, votes: votesFor(o.id), i }))
    .sort((a, b) => a.votes - b.votes || a.i - b.i)
    .map((o) => o.id);
  const truth = options.find((o) => o.isTruth);
  return truth ? [...bluffs, truth.id] : bluffs;
}

/** Legt zwei Antworten zusammen (z. B. weil sie dasselbe bedeuten). */
export function mergeOptions(round: Round, sourceId: string, targetId: string): Round {
  const options = round.options ?? [];
  const source = options.find((o) => o.id === sourceId);
  const target = options.find((o) => o.id === targetId);
  if (!source || !target || source.id === target.id) return round;

  const isTruth = source.isTruth || target.isTruth;
  const keep = source.isTruth ? source : target;
  const bluffAuthors = [...target.authors, ...source.authors];
  let knewTruth = round.knewTruth;
  let authors: string[];
  if (isTruth) {
    // Wer einen Bluff schrieb, der eigentlich die Wahrheit ist, wusste es.
    knewTruth = [...new Set([...knewTruth, ...bluffAuthors])];
    authors = [];
  } else {
    authors = [...new Set(bluffAuthors)];
  }
  const merged: AnswerOption = { ...keep, authors, isTruth };

  const votes: Record<string, string> = {};
  for (const [voter, optionId] of Object.entries(round.votes)) {
    const v = optionId === source.id || optionId === target.id ? merged.id : optionId;
    // Wer es wusste, tippt nicht. Auf die eigene Antwort zählt kein Tipp.
    if (knewTruth.includes(voter)) continue;
    if (v === merged.id && merged.authors.includes(voter)) continue;
    votes[voter] = v;
  }

  return {
    ...round,
    knewTruth,
    votes,
    // Die zusammengelegte Antwort bleibt an der Stelle der Ziel-Antwort.
    options: options.filter((o) => o.id !== source.id).map((o) => (o.id === target.id ? merged : o)),
  };
}

/** Wirft einen unsinnigen Bluff raus: Er verschwindet, Tipps darauf zählen nicht, Punkte gibt es keine. */
export function rejectOption(round: Round, optionId: string): Round {
  const options = round.options ?? [];
  const option = options.find((o) => o.id === optionId);
  if (!option || option.isTruth) return round;
  const votes = Object.fromEntries(Object.entries(round.votes).filter(([, v]) => v !== optionId));
  return {
    ...round,
    votes,
    options: options.filter((o) => o.id !== optionId),
    rejected: [...(round.rejected ?? []), { text: option.text, authors: option.authors }],
  };
}

export function computeRoundResult(state: GameState): RoundResult {
  const round = state.round!;
  const q = getQuestion(round.questionId);
  const tf = isTrueFalse(q);
  const options = new Map((round.options ?? []).map((o) => [o.id, o]));
  const perPlayer: Record<string, PlayerRoundResult> = {};
  for (const p of state.players) {
    perPlayer[p.id] = { correct: false, knewTruth: false, fooled: [], points: 0 };
  }

  for (const [voter, optionId] of Object.entries(round.votes)) {
    const option = options.get(optionId);
    if (!option || !perPlayer[voter]) continue;
    if (option.isTruth) {
      perPlayer[voter].correct = true;
      perPlayer[voter].points += tf ? POINTS.trueFalseCorrect : POINTS.correctGuess;
    } else {
      for (const author of option.authors) {
        if (!perPlayer[author] || author === voter) continue;
        perPlayer[author].fooled.push(voter);
        perPlayer[author].points += POINTS.perFooled;
      }
    }
  }
  for (const id of round.knewTruth) {
    if (!perPlayer[id]) continue;
    perPlayer[id].knewTruth = true;
    perPlayer[id].points += POINTS.knewTruth;
  }

  if (isEstimate(q)) {
    for (const { playerId, winner } of rankEstimates(q, round.estimates ?? {})) {
      if (!winner || !perPlayer[playerId]) continue;
      perPlayer[playerId].correct = true;
      perPlayer[playerId].points += POINTS.closestEstimate;
    }
  }

  const guessers = eligibleGuessers(state);
  const allCorrect = guessers.length >= 2 && guessers.every((id) => perPlayer[id]?.correct);
  const after: Record<string, number> = { ...state.scores };
  for (const [id, r] of Object.entries(perPlayer)) after[id] = (after[id] ?? 0) + r.points;

  return { perPlayer, allCorrect, leadersBefore: leaders(state.scores), leadersAfter: leaders(after) };
}

function finishRound(state: GameState): GameState {
  const result = computeRoundResult(state);
  const scores = { ...state.scores };
  for (const [id, r] of Object.entries(result.perPlayer)) scores[id] = (scores[id] ?? 0) + r.points;
  return { ...state, phase: "scores", scores, round: { ...state.round!, result } };
}

function nextAfterScores(state: GameState): GameState {
  const nextIndex = state.roundIndex + 1;
  if (nextIndex < state.questionOrder.length) {
    return startRound({ ...state, roundIndex: nextIndex }, state.questionOrder[nextIndex], false);
  }
  const top = leaders(state.scores);
  if (top.length > 1 && state.tiebreakPool.length > 0) {
    const [questionId, ...rest] = state.tiebreakPool;
    return startRound({ ...state, tiebreakPool: rest }, questionId, true);
  }
  return { ...state, phase: "final" };
}

function allBluffed(state: GameState): boolean {
  const ids = eligibleBluffers(state);
  return ids.length > 0 && ids.every((id) => Boolean(state.round!.bluffs[id]));
}

function allVoted(state: GameState): boolean {
  const round = state.round!;
  const done = isEstimate(getQuestion(round.questionId)) ? (round.estimates ?? {}) : round.votes;
  return eligibleGuessers(state).every((id) => id in done);
}

// ---------------------------------------------------------------- Reducer

export function reduce(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "join": {
      if (!canJoin(state, action.playerId)) return state;
      const existing = state.players.find((p) => p.id === action.playerId);
      if (existing && state.phase !== "lobby") return state;
      if (validateName(state, action.playerId, action.name)) return state;
      const player = { id: action.playerId, name: action.name.trim(), avatar: action.avatar };
      const players = existing
        ? state.players.map((p) => (p.id === player.id ? player : p))
        : [...state.players, player];
      return { ...state, players };
    }

    case "remove": {
      if (state.phase !== "lobby") return state;
      return { ...state, players: state.players.filter((p) => p.id !== action.playerId) };
    }

    case "settings": {
      if (state.phase !== "lobby") return state;
      return { ...state, settings: { ...state.settings, ...action.settings } };
    }

    case "start": {
      if (state.phase !== "lobby" || state.players.length < minPlayers(state.settings)) return state;
      const [rand, s] = nextRandom(state);
      const { order, tiebreakPool } = buildQuestionOrder(state.settings.perCategory, rand, action.asked);
      const scores = Object.fromEntries(state.players.map((p) => [p.id, 0]));
      return startRound(
        { ...s, questionOrder: order, tiebreakPool, roundIndex: 0, scores, round: null },
        order[0],
        false,
      );
    }

    case "bluff": {
      const round = state.round;
      if (state.phase !== "bluffing" || !round) return state;
      if (!eligibleBluffers(state).includes(action.playerId)) return state;
      const text = action.text.trim().slice(0, MAX_BLUFF_LENGTH);
      if (!text) return state;
      const q = getQuestion(round.questionId);
      const bluffs = { ...round.bluffs };
      if (isSameAnswer(text, q.answer)) {
        // Richtig gewusst: Punkte gibt es, aber ein Bluff muss nachgereicht werden.
        delete bluffs[action.playerId];
        const knewTruth = round.knewTruth.includes(action.playerId)
          ? round.knewTruth
          : [...round.knewTruth, action.playerId];
        return { ...state, round: { ...round, bluffs, knewTruth } };
      }
      bluffs[action.playerId] = text;
      return { ...state, round: { ...round, bluffs } };
    }

    case "returnBluff": {
      // Der menschliche Vorleser kennt die Lösung und darf Unsinn einmal zurückgeben.
      const round = state.round;
      if (state.phase !== "bluffing" || !round || round.readerId !== action.playerId) return state;
      const returned = round.returned ?? [];
      if (!round.bluffs[action.authorId] || returned.includes(action.authorId)) return state;
      const bluffs = { ...round.bluffs };
      delete bluffs[action.authorId];
      return { ...state, round: { ...round, bluffs, returned: [...returned, action.authorId] } };
    }

    case "reject": {
      const round = state.round;
      if (state.phase !== "reveal" || !round || round.revealStep !== -1) return state;
      const next = rejectOption(round, action.optionId);
      return next === round ? state : { ...state, round: next };
    }

    case "guess": {
      const round = state.round;
      if (state.phase !== "guessing" || !round?.options) return state;
      if (!eligibleGuessers(state).includes(action.playerId)) return state;
      const option = round.options.find((o) => o.id === action.optionId);
      if (!option || option.authors.includes(action.playerId)) return state;
      return { ...state, round: { ...round, votes: { ...round.votes, [action.playerId]: option.id } } };
    }

    case "estimate": {
      const round = state.round;
      if (state.phase !== "guessing" || !round || !isEstimate(getQuestion(round.questionId))) return state;
      if (!eligibleGuessers(state).includes(action.playerId) || !isValidEstimate(action.value)) return state;
      return { ...state, round: { ...round, estimates: { ...round.estimates, [action.playerId]: action.value } } };
    }

    case "merge": {
      const round = state.round;
      if (state.phase !== "reveal" || !round || round.revealStep !== -1) return state;
      return { ...state, round: mergeOptions(round, action.sourceId, action.targetId) };
    }

    case "startClock": {
      const round = state.round;
      if (!round || round.deadline !== null || round.number !== action.round || state.phase !== action.phase) return state;
      if (state.phase !== "bluffing" && state.phase !== "guessing") return state;
      const seconds = state.phase === "bluffing" ? state.settings.bluffSeconds : state.settings.guessSeconds;
      const left = round.remainingMs ?? seconds * 1000;
      return { ...state, round: { ...round, deadline: action.now + left, remainingMs: undefined } };
    }

    case "pauseClock": {
      const round = state.round;
      if (!round || round.deadline === null || action.now >= round.deadline) return state;
      if (state.phase !== "bluffing" && state.phase !== "guessing") return state;
      return { ...state, round: { ...round, deadline: null, remainingMs: round.deadline - action.now } };
    }

    case "readerClock": {
      const round = state.round;
      if (!round || round.readerId !== action.playerId) return state;
      return action.run
        ? reduce(state, { type: "startClock", round: round.number, phase: state.phase, now: action.now })
        : reduce(state, { type: "pauseClock", now: action.now });
    }

    case "tick": {
      const round = state.round;
      if (!round) return state;
      const timeUp = round.deadline !== null && action.now >= round.deadline;
      if (state.phase === "bluffing" && (timeUp || allBluffed(state))) return goGuessing(state);
      if (state.phase === "guessing" && (timeUp || allVoted(state))) return goReveal(state, action.now);
      // Nach dem Aufdecken der Wahrheit kommt der Punktestand automatisch auf alle Geräte.
      if (state.phase === "reveal" && round.revealStep >= 0 && timeUp) return finishRound(state);
      return state;
    }

    case "advance": {
      const round = state.round;
      switch (state.phase) {
        case "bluffing":
          return goGuessing(state);
        case "guessing":
          return goReveal(state, action.now);
        case "reveal": {
          if (!round) return state;
          if (round.revealStep === -1) {
            const revealOrder = computeRevealOrder(round);
            const deadline = revealOrder.length === 1 ? action.now + AUTO_SCORES_SECONDS * 1000 : null;
            return { ...state, round: { ...round, revealOrder, revealStep: 0, deadline } };
          }
          if (round.revealStep < round.revealOrder.length - 1) {
            const step = round.revealStep + 1;
            const truthShown = step === round.revealOrder.length - 1;
            const deadline = truthShown ? action.now + AUTO_SCORES_SECONDS * 1000 : null;
            return { ...state, round: { ...round, revealStep: step, deadline } };
          }
          return finishRound(state);
        }
        case "scores":
          return nextAfterScores(state);
        default:
          return state;
      }
    }

    case "restart": {
      return {
        ...createGame(state.roomId, state.seed),
        players: state.players,
        settings: state.settings,
        rngCounter: state.rngCounter,
      };
    }
  }
}
