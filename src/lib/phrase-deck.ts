import { PHRASES, type PhraseKey, type PickPhrase } from "../game/phrases";
import { hashString } from "../game/random";

const STORAGE_KEY = "bluffspiel:sprueche";

interface Pile {
  /** Schon gespielte Sprüche, der letzte steht hinten. */
  used: string[];
  /** Auftritt, für den der letzte Spruch gewählt wurde. */
  moment: string;
}
type Piles = Partial<Record<PhraseKey, Pile>>;

function load(storage: Storage): Piles {
  try {
    const saved: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "{}");
    return saved && typeof saved === "object" ? (saved as Piles) : {};
  } catch {
    return {};
  }
}

/**
 * Kartenstapel für die Sprüche: Jeder kommt einmal dran, bevor sich einer wiederholt,
 * auch über mehrere Spieleabende. Derselbe Auftritt bekommt immer denselben Spruch,
 * auch nach dem Neuladen.
 */
export function createPhraseDeck(storage: Storage): PickPhrase {
  const piles = load(storage);
  return (key, moment) => {
    const lines: readonly string[] = PHRASES[key];
    const pile = piles[key];
    let used = (Array.isArray(pile?.used) ? pile.used : []).filter((line) => lines.includes(line));
    const last = used.at(-1);
    if (last && pile?.moment === moment) return last;
    // Stapel durch: neu mischen, nur der letzte Spruch bleibt noch liegen.
    if (used.length >= lines.length) used = lines.length > 1 && last ? [last] : [];
    const fresh = lines.filter((line) => !used.includes(line));
    const line = fresh[hashString(`${moment}:${key}`) % fresh.length];
    piles[key] = { used: [...used, line], moment };
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(piles));
    } catch {
      // Speicher voll oder gesperrt: Der Stapel gilt dann nur bis zum Neuladen.
    }
    return line;
  };
}
