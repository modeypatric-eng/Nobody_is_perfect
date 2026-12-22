import { describe, expect, it } from "vitest";
import { createGame, reduce } from "./engine";
import { formatEstimate, parseEstimate } from "./estimate";
import { narrate } from "./narration";
import { PHRASES } from "./phrases";
import { QUESTIONS, getQuestion } from "./questions";
import type { GameState, ReaderMode } from "./types";
import { toPrivateState, toPublicState } from "./views";

const EIFFEL = "s-eiffelturm"; // 1.665 Stufen

function estimating(readerMode: ReaderMode = "computer"): GameState {
  let s = createGame("raum", 3);
  for (const [i, name] of ["Anna", "Bernd", "Clara", "Dieter"].entries()) {
    s = reduce(s, { type: "join", playerId: `p${i + 1}`, name, avatar: "🐒" });
  }
  s = reduce(s, { type: "settings", settings: { readerMode } });
  // Das Stechen startet jede gewünschte Frage auf dem normalen Weg.
  s = reduce(s, { type: "start", now: 0 });
  s = { ...s, phase: "scores", roundIndex: 99, scores: { p1: 5, p2: 5, p3: 0, p4: 0 }, tiebreakPool: [EIFFEL] };
  return reduce(s, { type: "advance", now: 0 });
}
const guess = (s: GameState, playerId: string, value: number) => reduce(s, { type: "estimate", playerId, value });
const pointsOf = (s: GameState) => Object.fromEntries(Object.entries(s.round!.result!.perPlayer).map(([id, r]) => [id, r.points]));

describe("Schätzfragen", () => {
  it("geben dem, der am nächsten dran ist, einen Punkt", () => {
    let s = estimating();
    expect(s.phase).toBe("guessing");
    s = guess(guess(guess(s, "p1", 1000), "p2", 1700), "p3", 1600);
    s = reduce(s, { type: "tick", now: 1 });
    expect(s.phase).toBe("guessing");
    s = reduce(guess(s, "p4", 9000), { type: "tick", now: 1 });
    expect(s.phase).toBe("reveal");
    expect(toPublicState(s).round!.estimates!.map((e) => e.playerId)).toEqual(["p2", "p3", "p1", "p4"]);
    expect(PHRASES.bestEstimate.some((line) => narrate(s).showmaster.endsWith(line))).toBe(true);
    s = reduce(s, { type: "tick", now: 60_000 });
    expect(s.phase).toBe("scores");
    expect(pointsOf(s)).toEqual({ p1: 0, p2: 1, p3: 0, p4: 0 });
  });

  it("geben bei gleichem Abstand allen Besten einen Punkt, egal ob zu hoch oder zu niedrig", () => {
    let s = estimating();
    for (const [id, v] of [["p1", 1655], ["p2", 1675], ["p3", 1], ["p4", 2]] as const) s = guess(s, id, v);
    s = reduce(reduce(s, { type: "advance", now: 0 }), { type: "advance", now: 0 });
    expect(pointsOf(s)).toEqual({ p1: 1, p2: 1, p3: 0, p4: 0 });
  });

  it("kommen ohne Schätzungen und mit ungültigen Werten zurecht", () => {
    let s = estimating();
    for (const bad of [NaN, Infinity, -5, "12" as unknown as number]) expect(guess(s, "p1", bad)).toBe(s);
    expect(guess(s, "fremd", 5)).toBe(s);
    s = reduce(s, { type: "startClock", round: s.round!.number, phase: s.phase, now: 0 });
    s = reduce(s, { type: "tick", now: 45_000 });
    expect(narrate(s).showmaster).toBeTruthy();
    s = reduce(s, { type: "advance", now: 1e9 });
    expect(pointsOf(s)).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
  });

  it("halten Lösung und Schätzungen bis zur Auflösung geheim, der Vorleser schätzt nicht mit", () => {
    let s = estimating("mensch");
    const reader = s.round!.readerId!;
    const other = s.players.find((p) => p.id !== reader)!.id;
    expect(guess(s, reader, 1665)).toBe(s);
    s = guess(s, other, 4321);
    const pub = JSON.stringify(toPublicState(s));
    expect(pub).not.toContain("4321");
    expect(pub).not.toContain("1665");
    expect(pub).not.toContain("1.665");
    expect(toPrivateState(s, other).myEstimate).toBe(4321);
    expect(toPrivateState(s, other).readerAnswer).toBeNull();
    expect(toPrivateState(s, reader).readerAnswer?.answer).toContain("1.665");
  });

  it("haben alle eine Zahl, die zur Lösung passt", () => {
    const estimates = QUESTIONS.filter((q) => q.category === "schaetzfragen");
    expect(estimates).toHaveLength(34);
    for (const q of estimates) expect(q.answer).toContain(formatEstimate(q.value!, q.unit));
  });
});

describe("Zahlen", () => {
  it("werden deutsch gelesen und geschrieben", () => {
    expect(["1.665", "21,6", "21.6", "10 000", "1.234.567,5", "0"].map(parseEstimate)).toEqual([1665, 21.6, 21.6, 10000, 1234567.5, 0]);
    expect(["", "abc", "-3", "1,2,3", "1e5", "9999999999999"].map(parseEstimate)).toEqual([null, null, null, null, null, null]);
    expect(formatEstimate(187888, "Seen")).toBe("187.888 Seen");
    expect(formatEstimate(1992)).toBe("1992");
    expect(getQuestion(EIFFEL).value).toBe(1665);
  });
});
