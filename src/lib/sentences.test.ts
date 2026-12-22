import { describe, expect, it } from "vitest";
import { splitSentences } from "./sentences";

describe("Sätze für die Stimme", () => {
  it("teilt in Sätze, damit feste Sprüche wiederverwendbar sind", () => {
    expect(splitSentences("Guten Abend! Heute lügen alle. Die Antworten. 1: Ein Hut. 2: Käse")).toEqual([
      "Guten Abend!",
      "Heute lügen alle.",
      "Die Antworten.",
      "1: Ein Hut.",
      "2: Käse",
    ]);
  });

  it("spricht sehr kurze Stücke mit dem nächsten Satz", () => {
    expect(splitSentences("Na? Gut so.")).toEqual(["Na? Gut so."]);
  });
});
