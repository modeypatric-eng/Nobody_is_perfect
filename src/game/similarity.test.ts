import { describe, expect, it } from "vitest";
import { isSameAnswer } from "./similarity";

describe("isSameAnswer", () => {
  it.each([
    ["Er ist würfelförmig.", "wuerfelfoermig"],
    ["Einen Laib Käse", "einen käselaib"],
    ["Das Knurren und Gluckern im Bauch", "Knurren im Bauch"],
    ["Ein Dinosaurier", "ein Dinosauriar"],
  ])("erkennt „%s“ ≈ „%s“", (a, b) => {
    expect(isSameAnswer(a, b)).toBe(true);
  });

  it.each([
    ["Einen Laib Käse", "Einen Fußball"],
    ["Die Stelle zwischen den Augenbrauen", "Ein Muskel im Ohr"],
    ["Ein Dinosaurier", "Ein Musikinstrument"],
    ["Bluff von Anna Nummer 1", "Bluff von Bernd Nummer 1"],
    ["Ein kleiner Hund", "Ein kleiner Vogel"],
  ])("trennt „%s“ und „%s“", (a, b) => {
    expect(isSameAnswer(a, b)).toBe(false);
  });
});
