import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTIONS } from "../game/questions";
import { forgetAsked, loadAsked, rememberAsked } from "./asked";

const [a, b] = QUESTIONS.map((q) => q.id);

describe("Gedächtnis für gestellte Fragen", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("merkt sich Fragen einmal, die zuletzt gestellte am Ende", () => {
    rememberAsked(a);
    rememberAsked(b);
    rememberAsked(a);
    expect(loadAsked()).toEqual([b, a]);
  });

  it("vergisst alles auf Wunsch", () => {
    rememberAsked(a);
    forgetAsked();
    expect(loadAsked()).toEqual([]);
  });

  it("übersteht kaputte Daten, entfernte Fragen und fehlenden Speicher", () => {
    store.set("bluffspiel:gestellt", "{kaputt");
    expect(loadAsked()).toEqual([]);
    store.set("bluffspiel:gestellt", JSON.stringify([a, "gibt-es-nicht", 7]));
    expect(loadAsked()).toEqual([a]);
    vi.stubGlobal("localStorage", undefined);
    expect(() => rememberAsked(a)).not.toThrow();
    expect(loadAsked()).toEqual([]);
  });
});
