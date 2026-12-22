import { describe, expect, it } from "vitest";
import {
  POINTS,
  buildOptions,
  createGame,
  eligibleGuessers,
  mergeOptions,
  reduce,
  restoreGame,
} from "./engine";
import { getQuestion } from "./questions";
import { mulberry32 } from "./random";
import type { Action, GameState } from "./types";

const NOW = 1_000_000;

function apply(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce(reduce, state);
}

function lobby(names = ["Anna", "Bernd", "Clara", "Dieter"]): GameState {
  let s = createGame("raum", 42);
  names.forEach((name, i) => {
    s = reduce(s, { type: "join", playerId: `p${i + 1}`, name, avatar: "🐒" });
  });
  return s;
}

/** Startet ein Spiel und setzt die erste Runde auf die gewünschte Frage. */
function startWith(questionId: string, base = lobby()): GameState {
  let s = reduce(base, { type: "start", now: NOW });
  s = { ...s, questionOrder: [questionId, ...s.questionOrder.filter((id) => id !== questionId)] };
  // Erste Runde mit gewünschter Frage neu aufsetzen.
  const tf = getQuestion(questionId).category === "wahrfalsch";
  return {
    ...s,
    phase: tf ? "guessing" : "bluffing",
    round: {
      ...s.round!,
      questionId,
      deadline: NOW + (tf ? s.settings.guessSeconds : s.settings.bluffSeconds) * 1000,
      options: tf
        ? [
            { id: "wahr", text: "Wahr", authors: [], isTruth: getQuestion(questionId).isTrue === true },
            { id: "falsch", text: "Falsch", authors: [], isTruth: getQuestion(questionId).isTrue === false },
          ]
        : null,
    },
  };
}

function optionByText(s: GameState, text: string) {
  return s.round!.options!.find((o) => o.text === text)!;
}
function truthOption(s: GameState) {
  return s.round!.options!.find((o) => o.isTruth)!;
}

describe("Lobby", () => {
  it("lehnt doppelte und zu lange Namen ab", () => {
    let s = lobby(["Anna"]);
    s = reduce(s, { type: "join", playerId: "x", name: "anna", avatar: "🐻" });
    s = reduce(s, { type: "join", playerId: "y", name: "A".repeat(21), avatar: "🐻" });
    expect(s.players).toHaveLength(1);
  });

  it("startet erst ab drei Spielern", () => {
    expect(reduce(lobby(["Anna", "Bernd"]), { type: "start", now: NOW }).phase).toBe("lobby");
    expect(reduce(lobby(["Anna", "Bernd", "Clara"]), { type: "start", now: NOW }).phase).not.toBe("lobby");
  });

  it("stellt 16 Fragen, je vier pro Kategorie", () => {
    const s = reduce(lobby(), { type: "start", now: NOW });
    expect(s.questionOrder).toHaveLength(16);
    const cats = s.questionOrder.map((id) => getQuestion(id).category);
    for (const c of ["kuriositaeten", "begriffe", "wahrfalsch", "schaetzfragen"]) {
      expect(cats.filter((x) => x === c)).toHaveLength(4);
    }
  });

  it("lässt nach dem Start niemand Neues mehr herein, aber Bekannte zurück", () => {
    const s = reduce(lobby(), { type: "start", now: NOW });
    expect(reduce(s, { type: "join", playerId: "neu", name: "Neu", avatar: "🐻" }).players).toHaveLength(4);
    expect(reduce(s, { type: "join", playerId: "p1", name: "Anna", avatar: "🐻" })).toBe(s);
  });
});

describe("Gespeicherter Spielstand", () => {
  it("bleibt erhalten, solange es alle Fragen noch gibt", () => {
    const s = reduce(lobby(), { type: "start", now: NOW });
    expect(restoreGame(s)).toBe(s);
  });

  it("geht mit denselben Spielern in die Lobby, wenn eine Frage entfallen ist", () => {
    const s = reduce(lobby(), { type: "start", now: NOW });
    const alt = { ...s, settings: { ...s.settings, perCategory: 3 }, questionOrder: ["z-regen", ...s.questionOrder] };
    const neu = restoreGame(alt);
    expect(neu.phase).toBe("lobby");
    expect(neu.players).toEqual(s.players);
    expect(neu.settings.perCategory).toBe(4);
  });
});

describe("Eine Bluff-Runde", () => {
  it("vergibt Punkte für richtige Tipps und Reinfaller", () => {
    let s = startWith("b-glabella");
    s = apply(
      s,
      { type: "bluff", playerId: "p1", text: "Ein Muskel im Ohr" },
      { type: "bluff", playerId: "p2", text: "Eine italienische Nudelsorte" },
      { type: "bluff", playerId: "p3", text: "Ein Sternbild" },
      { type: "bluff", playerId: "p4", text: "Ein Teil der Orgel" },
    );
    s = reduce(s, { type: "tick", now: NOW + 1 }); // alle fertig → Tippen
    expect(s.phase).toBe("guessing");
    expect(s.round!.options).toHaveLength(5);

    const nudel = optionByText(s, "Eine italienische Nudelsorte");
    s = apply(
      s,
      { type: "guess", playerId: "p1", optionId: nudel.id },
      { type: "guess", playerId: "p3", optionId: nudel.id },
      { type: "guess", playerId: "p4", optionId: truthOption(s).id },
      { type: "guess", playerId: "p2", optionId: truthOption(s).id },
    );
    s = reduce(s, { type: "tick", now: NOW + 2 });
    expect(s.phase).toBe("reveal");
    expect(s.round!.revealStep).toBe(-1);

    // Auflösung durchklicken: Nachprüfen, 4 Bluffs, Wahrheit, dann Punktestand.
    for (let i = 0; i < 6; i++) s = reduce(s, { type: "advance", now: NOW });
    expect(s.phase).toBe("scores");
    expect(s.scores).toEqual({
      p1: 0,
      p2: 2 * POINTS.perFooled + POINTS.correctGuess,
      p3: 0,
      p4: POINTS.correctGuess,
    });
    expect(s.round!.result!.leadersAfter).toEqual(["p2"]);
  });

  it("zeigt die Wahrheit in der Auflösung zuletzt", () => {
    let s = startWith("b-glabella");
    s = apply(
      s,
      { type: "bluff", playerId: "p1", text: "Ein Muskel im Ohr" },
      { type: "bluff", playerId: "p2", text: "Eine Nudelsorte" },
      { type: "advance", now: NOW },
    );
    s = apply(s, { type: "advance", now: NOW }, { type: "advance", now: NOW });
    const order = s.round!.revealOrder;
    expect(s.round!.options!.find((o) => o.id === order[order.length - 1])!.isTruth).toBe(true);
  });

  it("sperrt die eigene Antwort beim Tippen", () => {
    let s = startWith("b-glabella");
    s = apply(s, { type: "bluff", playerId: "p1", text: "Ein Muskel im Ohr" }, { type: "advance", now: NOW });
    const own = optionByText(s, "Ein Muskel im Ohr");
    expect(reduce(s, { type: "guess", playerId: "p1", optionId: own.id }).round!.votes).toEqual({});
  });

  it("erkennt die richtige Antwort beim Bluffen und verlangt einen neuen Bluff", () => {
    let s = startWith("k-wombat");
    s = reduce(s, { type: "bluff", playerId: "p1", text: "er ist Würfelförmig!" });
    expect(s.round!.knewTruth).toEqual(["p1"]);
    expect(s.round!.bluffs.p1).toBeUndefined();
    s = reduce(s, { type: "bluff", playerId: "p1", text: "Er leuchtet im Dunkeln" });
    expect(s.round!.bluffs.p1).toBe("Er leuchtet im Dunkeln");
    s = reduce(s, { type: "advance", now: NOW });
    expect(eligibleGuessers(s)).not.toContain("p1");
    // p1 darf nicht tippen.
    expect(reduce(s, { type: "guess", playerId: "p1", optionId: truthOption(s).id }).round!.votes.p1).toBeUndefined();
    s = apply(s, { type: "advance", now: NOW }, { type: "advance", now: NOW }, { type: "advance", now: NOW }, {
      type: "advance",
      now: NOW,
    });
    expect(s.phase).toBe("scores");
    expect(s.scores.p1).toBe(POINTS.knewTruth);
  });

  it("legt fast gleiche Bluffs zusammen, beide Urheber rücken vor", () => {
    let s = startWith("b-borborygmus");
    s = apply(
      s,
      { type: "bluff", playerId: "p1", text: "Ein Dinosaurier" },
      { type: "bluff", playerId: "p2", text: "ein Dinosaurier." },
      { type: "bluff", playerId: "p3", text: "Ein Musikinstrument" },
      { type: "advance", now: NOW },
    );
    const dino = s.round!.options!.find((o) => o.authors.length === 2)!;
    expect(dino.authors.sort()).toEqual(["p1", "p2"]);
    s = apply(s, { type: "guess", playerId: "p4", optionId: dino.id }, { type: "advance", now: NOW });
    while (s.phase === "reveal") s = reduce(s, { type: "advance", now: NOW });
    expect(s.scores.p1).toBe(POINTS.perFooled);
    expect(s.scores.p2).toBe(POINTS.perFooled);
  });

  it("lässt auch tippen, wer nichts abgegeben hat", () => {
    let s = startWith("b-glabella");
    s = apply(s, { type: "bluff", playerId: "p1", text: "Ein Sternbild" }, { type: "advance", now: NOW });
    expect(eligibleGuessers(s)).toContain("p4");
    s = reduce(s, { type: "guess", playerId: "p4", optionId: truthOption(s).id });
    expect(s.round!.votes.p4).toBeDefined();
  });

  it("beendet das Bluffen, wenn die Zeit abgelaufen ist", () => {
    let s = startWith("b-glabella");
    expect(reduce(s, { type: "tick", now: NOW + 89_000 }).phase).toBe("bluffing");
    s = reduce(s, { type: "tick", now: NOW + 90_000 });
    expect(s.phase).toBe("guessing");
    // Beim Tippen läuft die Uhr erst, wenn die Antworten vorgelesen sind.
    expect(s.round!.deadline).toBeNull();
  });

  it("startet die Uhr erst, wenn der Showmaster fertig ist, und dann nur einmal", () => {
    let s = reduce(startWith("k-wombat"), { type: "restart" });
    s = reduce(s, { type: "start", now: NOW });
    const seconds = s.phase === "bluffing" ? 90 : 45;
    const clock = { type: "startClock", round: 1, phase: s.phase } as const;
    expect(s.round!.deadline).toBeNull();
    expect(reduce(s, { type: "tick", now: NOW + 500_000 })).toBe(s);
    expect(reduce(s, { ...clock, round: 2, now: NOW })).toBe(s);
    expect(reduce(s, { ...clock, phase: "reveal", now: NOW })).toBe(s);
    s = reduce(s, { ...clock, now: NOW + 12_000 });
    expect(s.round!.deadline).toBe(NOW + 12_000 + seconds * 1000);
    expect(reduce(s, { ...clock, now: NOW + 40_000 })).toBe(s);
  });

  it("hält die Uhr zum Wiederholen der Frage an und läuft mit der Restzeit weiter", () => {
    let s = startWith("b-glabella");
    s = reduce(s, { type: "pauseClock", now: NOW + 30_000 });
    expect(s.round!.deadline).toBeNull();
    expect(reduce(s, { type: "tick", now: NOW + 500_000 })).toBe(s);
    s = reduce(s, { type: "startClock", round: 1, phase: "bluffing", now: NOW + 40_000 });
    expect(s.round!.deadline).toBe(NOW + 100_000);
    // Die nächste Phase hat wieder ihre volle Zeit, auch wenn in der Pause weitergeschaltet wurde.
    s = apply(s, { type: "pauseClock", now: NOW + 50_000 }, { type: "advance", now: NOW + 51_000 });
    s = reduce(s, { type: "startClock", round: 1, phase: "guessing", now: NOW + 60_000 });
    expect(s.round!.deadline).toBe(NOW + 105_000);
  });
});

describe("Vorleser", () => {
  it("lässt den menschlichen Vorleser weder bluffen noch tippen", () => {
    let base = lobby();
    base = reduce(base, { type: "settings", settings: { readerMode: "mensch" } });
    let s = startWith("b-glabella", base);
    const reader = s.round!.readerId!;
    expect(reader).toBe("p1");
    s = reduce(s, { type: "bluff", playerId: reader, text: "Ein Sternbild" });
    expect(s.round!.bluffs[reader]).toBeUndefined();
    s = reduce(s, { type: "advance", now: NOW });
    expect(eligibleGuessers(s)).not.toContain(reader);
  });

  it("lässt bei Wahr/Falsch alle raten, auch den Vorleser", () => {
    let base = lobby();
    base = reduce(base, { type: "settings", settings: { readerMode: "mensch" } });
    const s = startWith("w-oktopus", base);
    expect(eligibleGuessers(s)).toEqual(["p1", "p2", "p3", "p4"]);
  });
});

describe("Wahr/Falsch", () => {
  it("überspringt das Bluffen und gibt 2 Felder für richtige Tipps", () => {
    let s = startWith("w-goldfisch");
    expect(s.phase).toBe("guessing");
    s = apply(
      s,
      { type: "guess", playerId: "p1", optionId: "falsch" },
      { type: "guess", playerId: "p2", optionId: "wahr" },
      { type: "guess", playerId: "p3", optionId: "falsch" },
      { type: "guess", playerId: "p4", optionId: "falsch" },
      { type: "tick", now: NOW },
    );
    expect(s.phase).toBe("reveal");
    expect(s.round!.revealStep).toBe(0);
    s = reduce(s, { type: "advance", now: NOW });
    expect(s.phase).toBe("scores");
    expect(s.scores).toEqual({ p1: 2, p2: 0, p3: 2, p4: 2 });
  });
});

describe("Zusammenlegen beim Nachprüfen", () => {
  it("wertet einen Bluff, der eigentlich stimmt, als gewusst", () => {
    let s = startWith("b-kalfaktor");
    s = apply(
      s,
      { type: "bluff", playerId: "p1", text: "Ein Hausmeister-Gehilfe für einfache Arbeiten" },
      { type: "bluff", playerId: "p2", text: "Ein Kaffeefilter" },
      { type: "advance", now: NOW },
    );
    const p1Option = s.round!.options!.find((o) => o.authors.includes("p1"))!;
    s = apply(
      s,
      { type: "guess", playerId: "p3", optionId: p1Option.id },
      { type: "guess", playerId: "p4", optionId: truthOption(s).id },
      { type: "advance", now: NOW },
      { type: "merge", sourceId: p1Option.id, targetId: truthOption(s).id },
    );
    expect(s.round!.knewTruth).toContain("p1");
    while (s.phase === "reveal") s = reduce(s, { type: "advance", now: NOW });
    expect(s.scores).toEqual({ p1: POINTS.knewTruth, p2: 0, p3: POINTS.correctGuess, p4: POINTS.correctGuess });
  });

  it("entfernt Tipps auf die eigene Antwort nach dem Zusammenlegen", () => {
    const options = buildOptions({ p1: "Alpha", p2: "Beta" }, ["p1", "p2"], "Wahr", mulberry32(1));
    const a = options.find((o) => o.text === "Alpha")!;
    const b = options.find((o) => o.text === "Beta")!;
    const round = {
      number: 1, questionId: "b-glabella", isTiebreak: false, readerId: null, bluffs: {}, knewTruth: [],
      options, votes: { p1: b.id, p3: a.id }, deadline: null, revealOrder: [], revealStep: -1, result: null,
    };
    const merged = mergeOptions(round, b.id, a.id);
    expect(merged.votes).toEqual({ p3: a.id });
    expect(merged.options!.find((o) => o.id === a.id)!.authors.sort()).toEqual(["p1", "p2"]);
  });
});

describe("Spielende", () => {
  function playToEnd(s: GameState, pickWinner: (s: GameState) => void = () => {}) {
    let guard = 0;
    while (s.phase !== "final" && guard++ < 500) {
      pickWinner(s);
      s = reduce(s, { type: "advance", now: NOW });
    }
    return s;
  }

  it("spielt bei Gleichstand eine Stechfrage", () => {
    let base = lobby();
    base = reduce(base, { type: "settings", settings: { perCategory: 1 } });
    let s = reduce(base, { type: "start", now: NOW });
    expect(s.questionOrder).toHaveLength(4);
    // Alle haben 0 Punkte → kein Gleichstand an der Spitze (keine Führung), also Finale.
    s = playToEnd(s);
    expect(s.phase).toBe("final");

    // Gleichstand mit Punkten erzwingen.
    let t = reduce(base, { type: "start", now: NOW });
    t = { ...t, roundIndex: t.questionOrder.length - 1, phase: "scores", scores: { p1: 5, p2: 5, p3: 1, p4: 0 } };
    t = reduce(t, { type: "advance", now: NOW });
    expect(t.round!.isTiebreak).toBe(true);
    expect(["bluffing", "guessing"]).toContain(t.phase);
  });
});

describe("Unsinn aussortieren", () => {
  it("lässt den Vorleser einen Bluff einmal zum Nachbessern zurückgeben", () => {
    let base = lobby();
    base = reduce(base, { type: "settings", settings: { readerMode: "mensch" } });
    let s = startWith("b-glabella", base);
    s = reduce(s, { type: "bluff", playerId: "p2", text: "Blablub" });
    // Nur der Vorleser darf zurückgeben.
    expect(reduce(s, { type: "returnBluff", playerId: "p3", authorId: "p2" })).toBe(s);
    s = reduce(s, { type: "returnBluff", playerId: "p1", authorId: "p2" });
    expect(s.round!.bluffs.p2).toBeUndefined();
    expect(s.round!.returned).toEqual(["p2"]);
    s = reduce(s, { type: "bluff", playerId: "p2", text: "Ein Teil der Stirn über der Nase" });
    // Ein zweites Mal geht nicht.
    expect(reduce(s, { type: "returnBluff", playerId: "p1", authorId: "p2" })).toBe(s);
  });

  it("wirft beim Nachprüfen einen Bluff ohne Punkte raus, aber nie die Wahrheit", () => {
    let s = startWith("b-kalfaktor");
    s = apply(
      s,
      { type: "bluff", playerId: "p1", text: "Asdf asdf" },
      { type: "bluff", playerId: "p2", text: "Ein Kaffeefilter" },
      { type: "advance", now: NOW },
    );
    const nonsense = optionByText(s, "Asdf asdf");
    s = apply(
      s,
      { type: "guess", playerId: "p3", optionId: nonsense.id },
      { type: "guess", playerId: "p4", optionId: nonsense.id },
      { type: "advance", now: NOW },
    );
    const truthId = truthOption(s).id;
    expect(reduce(s, { type: "reject", optionId: truthId })).toBe(s);
    s = reduce(s, { type: "reject", optionId: nonsense.id });
    expect(s.round!.options!.some((o) => o.id === nonsense.id)).toBe(false);
    expect(s.round!.rejected).toEqual([{ text: "Asdf asdf", authors: ["p1"] }]);
    while (s.phase === "reveal") s = reduce(s, { type: "advance", now: NOW });
    expect(s.scores).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
  });
});

describe("Punktestand", () => {
  it("kommt nach dem Aufdecken der Wahrheit von selbst", () => {
    let s = startWith("w-goldfisch");
    s = apply(
      s,
      { type: "guess", playerId: "p1", optionId: "falsch" },
      { type: "guess", playerId: "p2", optionId: "wahr" },
      { type: "guess", playerId: "p3", optionId: "falsch" },
      { type: "guess", playerId: "p4", optionId: "falsch" },
      { type: "tick", now: NOW },
    );
    expect(s.phase).toBe("reveal");
    s = reduce(s, { type: "tick", now: NOW + 5000 });
    expect(s.phase).toBe("reveal");
    s = reduce(s, { type: "tick", now: NOW + 10_000 });
    expect(s.phase).toBe("scores");
  });
});

describe("Gedächtnis für gestellte Fragen", () => {
  it("wiederholt nichts, solange jede Kategorie neue Fragen hat, danach die ältesten zuerst", () => {
    const asked: string[] = [];
    for (let game = 0; game < 8; game++) {
      const s = reduce({ ...lobby(), seed: game + 1 }, { type: "start", now: NOW, asked });
      expect(s.questionOrder).toHaveLength(16);
      expect(s.questionOrder.filter((id) => asked.includes(id))).toEqual([]);
      asked.push(...s.questionOrder);
    }
    // Nach 8 ganzen Spielen sind noch 2 von 34 Schätzfragen neu, dazu kommen die ältesten.
    const s = reduce(lobby(), { type: "start", now: NOW, asked });
    const estimates = (ids: string[]) => ids.filter((id) => getQuestion(id).category === "schaetzfragen");
    const next = estimates(s.questionOrder);
    expect(next.slice(0, 2).some((id) => asked.includes(id))).toBe(false);
    expect(next.slice(2)).toEqual(estimates(asked).slice(0, 2));
  });

  it("nimmt auch für das Stechen zuerst neue Fragen", () => {
    const first = reduce(lobby(), { type: "start", now: NOW });
    const asked = first.tiebreakPool.slice(0, 5);
    const s = reduce(lobby(), { type: "start", now: NOW, asked });
    expect(asked).not.toContain(s.tiebreakPool[0]);
  });
});
