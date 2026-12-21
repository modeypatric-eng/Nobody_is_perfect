import { describe, expect, it } from "vitest";
import { createGame, reduce } from "./engine";
import { narrate } from "./narration";
import { QUESTIONS, getQuestion } from "./questions";
import { toPrivateState, toPublicState } from "./views";
import type { GameState } from "./types";

function started(readerMode: "computer" | "mensch"): GameState {
  let s = createGame("raum", 7);
  for (const [i, name] of ["Anna", "Bernd", "Clara"].entries()) {
    s = reduce(s, { type: "join", playerId: `p${i + 1}`, name, avatar: "🐒" });
  }
  s = reduce(s, { type: "settings", settings: { readerMode } });
  return reduce(s, { type: "start", now: 0 });
}

describe("Die Wahrheit bleibt geheim", () => {
  it.each(["computer", "mensch"] as const)("vor der Auflösung (%s liest vor)", (mode) => {
    let s = started(mode);
    let checked = 0;
    for (let guard = 0; guard < 200 && s.phase !== "final"; guard++) {
      const q = getQuestion(s.round!.questionId);
      const secretPhase = s.phase === "bluffing" || s.phase === "guessing" || (s.phase === "reveal" && s.round!.revealStep === -1);
      if (secretPhase) {
        const pub = JSON.stringify(toPublicState(s));
        expect(pub).not.toContain("isTruth");
        expect(pub).not.toContain(q.source.url);
        if (q.category !== "wahrfalsch") {
          expect(toPublicState(s).round!.truth).toBeNull();
        }
        // Beim Tippen liest die Showmasterin alle Antworten vor, die Wahrheit unmarkiert dazwischen.
        if (s.phase !== "guessing") expect(narrate(s).speech).not.toContain(q.answer);
        for (const p of s.players) {
          const priv = toPrivateState(s, p.id);
          if (!priv.isReader) expect(priv.readerAnswer).toBeNull();
        }
        checked++;
      }
      if (s.phase === "bluffing") {
        s = reduce(s, { type: "bluff", playerId: "p2", text: "Etwas völlig Ausgedachtes" });
      }
      s = reduce(s, { type: "advance", now: 0 });
    }
    expect(s.phase).toBe("final");
    expect(checked).toBeGreaterThan(5);
  });

  it("hat zu jeder Frage eine Quelle", () => {
    for (const q of QUESTIONS) expect(q.source.url).toMatch(/^https:\/\//);
  });
});
