export type Category = "kuriositaeten" | "begriffe" | "wahrfalsch" | "schaetzfragen";

export const CATEGORY_LABELS: Record<Category, string> = {
  kuriositaeten: "Kuriositäten",
  begriffe: "Begriffe",
  wahrfalsch: "Wahr oder falsch",
  schaetzfragen: "Schätzfragen",
};

export interface Source {
  label: string;
  url: string;
}

export interface Question {
  id: string;
  category: Category;
  /** Optionaler Zusatz zur Kategorie, z. B. „Tierreich“. */
  subtitle?: string;
  prompt: string;
  /** Die wahre Antwort. Bei Wahr/Falsch eine Erklärung für die Auflösung. */
  answer: string;
  /** Nur bei Wahr/Falsch: Ist die Aussage wahr? */
  isTrue?: boolean;
  /** Nur bei Schätzfragen: die richtige Zahl. */
  value?: number;
  /** Nur bei Schätzfragen, z. B. „Stufen“. Fehlt bei Jahreszahlen. */
  unit?: string;
  source: Source;
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
}

export type ReaderMode = "computer" | "mensch";

export interface Settings {
  readerMode: ReaderMode;
  /** Anzahl Fragen pro Kategorie (1 = kurzes Spiel, 4 = volles Spiel mit 16 Fragen). */
  perCategory: number;
  bluffSeconds: number;
  guessSeconds: number;
  /** Zum Ausprobieren: Das Spiel startet schon mit einem Spieler. */
  testMode?: boolean;
}

export type Phase = "lobby" | "bluffing" | "guessing" | "reveal" | "scores" | "final";

export interface AnswerOption {
  id: string;
  text: string;
  /** Urheber eines Bluffs (bei zusammengelegten Bluffs mehrere). Bei der Wahrheit leer. */
  authors: string[];
  isTruth: boolean;
}

export interface Round {
  number: number;
  questionId: string;
  isTiebreak: boolean;
  /** Spieler, der vorliest, oder null, wenn der Computer vorliest. */
  readerId: string | null;
  /** Gültige Bluffs je Spieler. */
  bluffs: Record<string, string>;
  /** Spieler, die die richtige Antwort schon beim Bluffen wussten. */
  knewTruth: string[];
  options: AnswerOption[] | null;
  votes: Record<string, string>;
  /** Nur bei Schätzfragen: Schätzung je Spieler. */
  estimates?: Record<string, number>;
  /** Zeitpunkt (ms), zu dem die laufende Phase endet. Beim Bluffen und Tippen null, bis die Uhr startet. */
  deadline: number | null;
  /** Restzeit (ms), solange die Uhr zum Wiederholen der Frage angehalten ist. */
  remainingMs?: number;
  /** Reihenfolge der Auflösung (Options-IDs, Wahrheit zuletzt). */
  revealOrder: string[];
  /** Spieler, deren Bluff der Vorleser zum Nachbessern zurückgegeben hat (je Runde einmal). */
  returned?: string[];
  /** Beim Nachprüfen rausgeworfene Bluffs (ohne Punkte). */
  rejected?: { text: string; authors: string[] }[];
  /** -1 = Nachprüfen (zusammenlegen), danach Index in revealOrder. */
  revealStep: number;
  result: RoundResult | null;
}

export interface PlayerRoundResult {
  correct: boolean;
  knewTruth: boolean;
  fooled: string[];
  points: number;
}

export interface RoundResult {
  perPlayer: Record<string, PlayerRoundResult>;
  allCorrect: boolean;
  leadersBefore: string[];
  leadersAfter: string[];
}

export interface GameState {
  roomId: string;
  phase: Phase;
  players: Player[];
  settings: Settings;
  questionOrder: string[];
  /** Fragen, die als Stechfrage dienen können. */
  tiebreakPool: string[];
  roundIndex: number;
  round: Round | null;
  scores: Record<string, number>;
  seed: number;
  /** Laufender Zähler, damit jede Zufallsentscheidung reproduzierbar bleibt. */
  rngCounter: number;
}

export type Action =
  | { type: "join"; playerId: string; name: string; avatar: string }
  | { type: "remove"; playerId: string }
  | { type: "settings"; settings: Partial<Settings> }
  /** `asked`: schon gestellte Fragen, die am längsten zurückliegende zuerst. */
  | { type: "start"; now: number; asked?: string[] }
  | { type: "bluff"; playerId: string; text: string }
  | { type: "guess"; playerId: string; optionId: string }
  | { type: "estimate"; playerId: string; value: number }
  | { type: "returnBluff"; playerId: string; authorId: string }
  /** Der menschliche Spielleiter startet die Uhr nach dem Vorlesen oder hält sie an. */
  | { type: "readerClock"; playerId: string; run: boolean; now: number }
  | { type: "merge"; sourceId: string; targetId: string }
  | { type: "reject"; optionId: string }
  | { type: "advance"; now: number }
  /** Startet die Uhr, sobald der Showmaster fertig gesprochen hat. `round` und `phase` schützen vor verspäteten Aufrufen. */
  | { type: "startClock"; round: number; phase: Phase; now: number }
  /** Hält die Uhr an, damit die Frage noch einmal gestellt werden kann. Weiter geht es mit `startClock`. */
  | { type: "pauseClock"; now: number }
  | { type: "tick"; now: number }
  | { type: "restart" };
