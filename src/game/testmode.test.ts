import { describe, expect, it } from "vitest";
import { createGame, reduce } from "./engine";
import type { Action, GameState } from "./types";

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reduce, state);
const join = (id: string): Action => ({ type: "join", playerId: id, name: id, avatar: "🦊" });
const start: Action = { type: "start", now: 0 };

describe("Testmodus", () => {
  it("startet ohne Testmodus nicht mit einem Spieler", () => {
    expect(run(createGame("raum01", 1), join("anna"), start).phase).toBe("lobby");
  });

  it("spielt mit einem Spieler bis zum Finale", () => {
    let s = run(createGame("raum01", 1), join("anna"), { type: "settings", settings: { testMode: true, perCategory: 1 } }, start);
    expect(s.phase).not.toBe("lobby");
    for (let i = 0; i < 60 && s.phase !== "final"; i++) {
      s = reduce(s, s.phase === "bluffing" ? { type: "bluff", playerId: "anna", text: "Ein blauer Hut" } : { type: "advance", now: i });
      s = reduce(s, { type: "tick", now: i });
    }
    expect(s.phase).toBe("final");
  });

  it("braucht mit menschlichem Vorleser einen zweiten Spieler", () => {
    const s = run(createGame("raum01", 1), join("anna"), { type: "settings", settings: { testMode: true, readerMode: "mensch" } });
    expect(reduce(s, start).phase).toBe("lobby");
    expect(run(s, join("bernd"), start).phase).not.toBe("lobby");
  });
});
