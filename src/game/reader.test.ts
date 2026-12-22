import { describe, expect, it } from "vitest";
import { createGame, reduce } from "./engine";
import { narrate } from "./narration";
import type { GameState } from "./types";

function started(): GameState {
  let s = createGame("raum123", 1);
  s = reduce(s, { type: "settings", settings: { readerMode: "mensch" } });
  for (const [id, name] of [["a", "Anna"], ["b", "Bernd"], ["c", "Clara"]]) {
    s = reduce(s, { type: "join", playerId: id, name, avatar: "🦊" });
  }
  return reduce(s, { type: "start", now: 0 });
}

describe("menschlicher Spielleiter", () => {
  it("wird vom Showmaster ohne Namen angesagt", () => {
    expect(started().round!.readerId).toBe("a");
    expect(narrate(started()).speech).toContain("Spielleiter");
    expect(narrate(started()).speech).not.toContain("Anna");
  });

  it("startet und stoppt die Uhr, andere Spieler dürfen das nicht", () => {
    let s = started();
    s = reduce(s, { type: "readerClock", playerId: "b", run: true, now: 1_000 });
    expect(s.round!.deadline).toBeNull();
    s = reduce(s, { type: "readerClock", playerId: "a", run: true, now: 1_000 });
    const deadline = s.round!.deadline!;
    expect(deadline).toBeGreaterThan(1_000);
    s = reduce(s, { type: "readerClock", playerId: "b", run: false, now: 5_000 });
    expect(s.round!.deadline).toBe(deadline);
    s = reduce(s, { type: "readerClock", playerId: "a", run: false, now: 5_000 });
    expect(s.round!.deadline).toBeNull();
    s = reduce(s, { type: "readerClock", playerId: "a", run: true, now: 9_000 });
    expect(s.round!.deadline).toBe(deadline + 4_000);
  });
});
