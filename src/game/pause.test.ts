import { describe, expect, it } from "vitest";
import { createGame, reduce } from "./engine";
import { toPublicState } from "./views";

describe("Frage wiederholen", () => {
  it("lässt die Uhr mit der Restzeit weiterlaufen, auch nach mehreren Wiederholungen", () => {
    let s = createGame("raum123", 1);
    s = reduce(s, { type: "settings", settings: { testMode: true } });
    s = reduce(s, { type: "join", playerId: "a", name: "Anna", avatar: "🦊" });
    s = reduce(s, { type: "start", now: 0 });
    const round = s.round!.number;
    const phase = s.phase;
    const total = (phase === "bluffing" ? s.settings.bluffSeconds : s.settings.guessSeconds) * 1000;
    const start = (now: number) => reduce(s, { type: "startClock", round, phase, now });

    s = start(1_000);
    expect(s.round!.deadline).toBe(1_000 + total);

    s = reduce(s, { type: "pauseClock", now: 11_000 });
    expect(toPublicState(s).round).toMatchObject({ deadline: null, remainingMs: total - 10_000 });
    // Noch einmal gedrückt, während die Uhr schon steht.
    s = reduce(s, { type: "pauseClock", now: 15_000 });
    s = start(21_000);
    expect(s.round!.deadline).toBe(21_000 + total - 10_000);

    s = reduce(s, { type: "pauseClock", now: 26_000 });
    s = start(40_000);
    expect(s.round!.deadline).toBe(40_000 + total - 15_000);
  });
});
