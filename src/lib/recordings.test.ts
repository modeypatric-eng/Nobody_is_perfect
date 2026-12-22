import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { number, pronounce } from "../../scripts/aussprache";
import { forSpeech } from "../game/narration";
import { QUESTIONS } from "../game/questions";
import { VOICES, type VoiceId } from "./config";
import { allSentences, recordingPath } from "./recordings";
import { splitSentences } from "./sentences";

describe("Aufnahmen des Showmasters", () => {
  it.each(Object.keys(VOICES) as VoiceId[])("sind vollständig (%s), sonst: npx tsx scripts/stimme-aufnehmen.mts", (voice) => {
    const paths = allSentences().map((s) => ({ s, path: recordingPath(voice, s) }));
    expect(new Set(paths.map((p) => p.path)).size).toBe(paths.length);
    expect(paths.filter((p) => !existsSync(join("public", p.path))).map((p) => p.s)).toEqual([]);
  });

  it("passen auch, wenn vor und nach dem Text etwas gesagt wird", () => {
    const known = new Set(allSentences());
    for (const q of QUESTIONS) {
      const answer = /[.!?…]$/.test(q.answer) ? q.answer : `${q.answer}.`;
      const spoken = [`Frage 3. Begriffe. ${q.prompt}`, `Und jetzt: die Wahrheit! ${answer} Nicht alle liegen daneben.`];
      for (const s of spoken.flatMap((t) => splitSentences(forSpeech(t)))) expect(known).toContain(s);
    }
  });

  it("trennen keine Ordnungszahlen und Namen", () => {
    for (const s of ["Es war im 19. Jahrhundert.", "Wen stellte Papst Stephan VI. im Jahr 897 vor Gericht?", "Die Insel St. Martin ist geteilt."]) {
      expect(splitSentences(s)).toEqual([s]);
    }
  });

  it("sprechen Zahlen als Wörter", () => {
    expect(number(187888)).toBe("einhundertsiebenundachtzigtausendachthundertachtundachtzig");
    expect(pronounce("Am 9. November 1989 waren es 1665 Stufen.")).toBe(
      "Am neunten November neunzehnhundertneunundachtzig waren es eintausendsechshundertfünfundsechzig Stufen.",
    );
  });
});
