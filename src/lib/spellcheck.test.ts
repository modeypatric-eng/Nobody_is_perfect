import { describe, expect, it } from "vitest";
import { applyCorrections, correctSpelling, tidy, type LtMatch } from "./spellcheck";

const typo = (offset: number, length: number, value: string, cat = "TYPOS"): LtMatch => ({
  offset,
  length,
  replacements: [{ value }],
  rule: { category: { id: cat } },
});

describe("Rechtschreibprüfung", () => {
  it("verbessert Tippfehler und Großschreibung", () => {
    const text = "ein kleiner hund der Banannen isst";
    const out = applyCorrections(text, [typo(0, 3, "Ein", "CASING"), typo(12, 4, "Hund", "CASING"), typo(21, 8, "Bananen")]);
    expect(out).toBe("Ein kleiner Hund der Bananen isst");
  });

  it("übernimmt keine großen Umdeutungen", () => {
    expect(applyCorrections("mit feelern", [typo(4, 7, "vielen")])).toBe("mit feelern");
  });

  it("lässt Stil- und Grammatikvorschläge weg", () => {
    expect(applyCorrections("Das ist gut", [typo(0, 3, "Dies", "STYLE")])).toBe("Das ist gut");
  });

  it("überspringt überlappende Treffer", () => {
    expect(applyCorrections("abc deg", [typo(0, 7, "abc dex"), typo(4, 3, "def")])).toBe("abc def");
  });

  it("glättet Leerzeichen und schreibt den Anfang groß", () => {
    expect(tidy("  ein   Test ")).toBe("Ein Test");
  });

  it("gibt bei Fehler den Originaltext zurück", async () => {
    const failing = (() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    expect(await correctSpelling("ein tset", failing)).toBe("ein tset");
  });

  it("nutzt die Antwort des Dienstes", async () => {
    const ok = (async () =>
      new Response(JSON.stringify({ matches: [typo(4, 4, "Test")] }), { status: 200 })) as unknown as typeof fetch;
    expect(await correctSpelling("ein tset", ok)).toBe("Ein Test");
  });
});
