import { describe, expect, it } from "vitest";
import { createGame, eligibleBluffers, eligibleGuessers, reduce } from "../game/engine";
import { narrate } from "../game/narration";
import { PHRASES, type PhraseKey } from "../game/phrases";
import { QUESTIONS } from "../game/questions";
import { createPhraseDeck } from "./phrase-deck";
import { splitSentences } from "./speech";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  } as unknown as Storage;
}

describe("Sprüche des Showmasters", () => {
  it("kommen reihum und nie zweimal hintereinander", () => {
    const pick = createPhraseDeck(memoryStorage());
    const lines = PHRASES.fooled;
    const heard = Array.from({ length: lines.length * 5 }, (_, i) => pick("fooled", `m${i}`));
    expect(new Set(heard.slice(0, lines.length)).size).toBe(lines.length);
    for (let i = 1; i < heard.length; i++) expect(heard[i]).not.toBe(heard[i - 1]);
  });

  it("bleiben für denselben Auftritt gleich, auch nach dem Neuladen", () => {
    const storage = memoryStorage();
    const first = createPhraseDeck(storage)("truth", "m1");
    const reloaded = createPhraseDeck(storage);
    expect(reloaded("truth", "m1")).toBe(first);
    expect(reloaded("truth", "m2")).not.toBe(first);
  });

  it("überstehen kaputte Speicherstände", () => {
    for (const bad of ["null", "{", '{"truth":{"used":5}}', '{"truth":{"used":["alt"],"moment":"m"}}']) {
      const storage = memoryStorage();
      storage.setItem("bluffspiel:sprueche", bad);
      expect(PHRASES.truth).toContain(createPhraseDeck(storage)("truth", "m"));
    }
  });

  it("enthalten keine Platzhalter und keine Dopplungen", () => {
    const all = (Object.keys(PHRASES) as PhraseKey[]).flatMap((k) => PHRASES[k] as string[]);
    expect(all.filter((line) => /[{}]/.test(line))).toEqual([]);
    expect(new Set(all).size).toBe(all.length);
  });

  // Damit sich alles einmal aufnehmen und lokal speichern lässt.
  it.each(["computer", "mensch"] as const)("bestehen im ganzen Spiel nur aus festen Sätzen (%s liest vor)", (readerMode) => {
    const names = ["Xaverl", "Yvonnchen", "Zenzi", "Quirinus"];
    const lies = ["Ein blauer Hut", "Kartoffelsalat mit Speck", "Sieben Zwerge", "Quietschende Türen"];
    const spoken = (text: string) => splitSentences(text.replace(/[„“"]/g, "").replace(/(\d)\.(?=\d{3}(?!\d))/g, "$1"));
    const known = new Set([
      ...Object.values(PHRASES).flat().flatMap(spoken),
      ...QUESTIONS.flatMap((q) => [q.prompt, /[.!?…]$/.test(q.answer) ? q.answer : `${q.answer}.`, `${q.subtitle ?? ""}.`]).flatMap(spoken),
      ...lies.map((l) => `${l}.`),
      ...["Die Antworten.", "Kuriositäten.", "Begriffe.", "Wahr oder falsch?", "Schätzfrage.", "Stechfrage."],
      ..."ABCDEFGH".split("").map((l) => `Antwort ${l}.`),
      ...Array.from({ length: 40 }, (_, i) => `Frage ${i + 1}.`),
    ]);
    const unknown = new Set<string>();
    const pick = createPhraseDeck(memoryStorage());
    for (let seed = 1; seed <= 12; seed++) {
      let s = createGame("raum01", seed);
      names.forEach((name, i) => (s = reduce(s, { type: "join", playerId: `p${i}`, name, avatar: "🦊" })));
      s = reduce(s, { type: "settings", settings: { readerMode } });
      s = reduce(s, { type: "start", now: 0 });
      for (let step = 0; step < 600 && s.phase !== "final"; step++) {
        const n = narrate(s, pick);
        for (const line of [...splitSentences(n.speech), ...splitSentences(n.repeat)]) if (!known.has(line)) unknown.add(line);
        if (s.phase === "bluffing") {
          for (const id of eligibleBluffers(s)) s = reduce(s, { type: "bluff", playerId: id, text: lies[Number(id[1])] });
        }
        if (s.phase === "guessing") {
          eligibleGuessers(s).forEach((id, i) => {
            const options = s.round!.options?.filter((o) => !o.authors.includes(id));
            s = options
              ? reduce(s, { type: "guess", playerId: id, optionId: options[(seed + i * step) % options.length].id })
              : reduce(s, { type: "estimate", playerId: id, value: seed * 10 + i });
          });
        }
        s = reduce(s, { type: "advance", now: 0 });
      }
      expect(s.phase).toBe("final");
      for (const line of splitSentences(narrate(s, pick).speech)) if (!known.has(line)) unknown.add(line);
    }
    expect([...unknown]).toEqual([]);
  });
});
