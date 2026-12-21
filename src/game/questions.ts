import type { Category, Question } from "./types";

/**
 * Probefragen aus dem Konzept (Etappe 1). Keine Originalkarten.
 * Die Wahr/Falsch-Karten sind Testkarten und sollten noch geprüft werden.
 */
export const QUESTIONS: Question[] = [
  {
    id: "k-wombat",
    category: "kuriositaeten",
    prompt: "Was ist am Kot des Wombats besonders?",
    answer: "Er ist würfelförmig.",
    source: { label: "DocCheck", url: "https://www.doccheck.com/de/detail/articles/31519-der-darm-der-wuerfel-produziert" },
  },
  {
    id: "k-frauentragen",
    category: "kuriositaeten",
    prompt: "Was gewinnt der Weltmeister im Frauentragen in Finnland?",
    answer: "Das Gewicht der Frau in Bier",
    source: { label: "WSVN/AP", url: "https://wsvn.com/sports/lithuanian-couple-crowned-wife-carrying-world-champions/" },
  },
  {
    id: "k-meerschweinchen",
    category: "kuriositaeten",
    prompt: "Was ist in der Schweiz beim Halten von Meerschweinchen verboten?",
    answer: "Eines allein zu halten",
    source: { label: "Gehege-Broschüre", url: "https://www.zooplus.ch/pictures/product/broschuere_gehege_nager.pdf" },
  },
  {
    id: "k-kaese",
    category: "kuriositaeten",
    prompt: "Was jagen Menschen in England jedes Jahr einen steilen Hang hinunter?",
    answer: "Einen Laib Käse",
    source: {
      label: "Euronews",
      url: "https://de.euronews.com/2025/05/27/in-bildern-munchner-youtuber-kopke-gewinnt-kase-rennen-in-gloucester",
    },
  },
  {
    id: "b-borborygmus",
    category: "begriffe",
    prompt: "Was ist ein Borborygmus?",
    answer: "Das Knurren und Gluckern im Bauch",
    source: { label: "DocCheck", url: "https://flexikon.doccheck.com/de/Borborygmus" },
  },
  {
    id: "b-kalfaktor",
    category: "begriffe",
    prompt: "Was ist ein Kalfaktor?",
    answer: "Jemand, der niedere Hilfsdienste verrichtet",
    source: { label: "Duden", url: "https://www.duden.de/rechtschreibung/Kalfaktor" },
  },
  {
    id: "b-glabella",
    category: "begriffe",
    prompt: "Was ist die Glabella?",
    answer: "Die Stelle zwischen den Augenbrauen",
    source: { label: "DocCheck", url: "https://flexikon.doccheck.com/de/Glabella" },
  },
  {
    id: "z-drei-seiten",
    category: "zitate",
    subtitle: "Karl Valentin",
    prompt: "„Jedes Ding hat drei Seiten: eine positive, eine negative und …“",
    answer: "… eine komische.",
    source: { label: "Mit Vergnügen", url: "https://muenchen.mitvergnuegen.com/2018/karl-valentin-zitate/" },
  },
  {
    id: "z-moegen",
    category: "zitate",
    subtitle: "Karl Valentin",
    prompt: "„Mögen hätt ich schon wollen, aber …“",
    answer: "… dürfen hab ich mich nicht getraut.",
    source: {
      label: "Der Standard",
      url: "https://www.derstandard.at/2000097281051/karl-valentin-orden-fuer-andreas-gabalier-ein-schlechter-witz",
    },
  },
  {
    id: "z-regen",
    category: "zitate",
    subtitle: "Karl Valentin",
    prompt: "„Ich freue mich, wenn es regnet, denn wenn ich mich nicht freue, …“",
    answer: "… regnet es auch.",
    source: { label: "in-muenchen", url: "https://www.in-muenchen.de/stadtleben/persoenlichkeiten/karl-valentin.html" },
  },
  {
    id: "w-oktopus",
    category: "wahrfalsch",
    prompt: "Ein Oktopus hat drei Herzen.",
    isTrue: true,
    answer: "Wahr: Zwei Herzen pumpen das Blut durch die Kiemen, das dritte durch den Körper.",
    source: { label: "Smithsonian Magazine", url: "https://www.smithsonianmag.com/science-nature/ten-curious-facts-about-octopuses-7625828/" },
  },
  {
    id: "w-goldfisch",
    category: "wahrfalsch",
    prompt: "Ein Goldfisch kann sich nur drei Sekunden lang etwas merken.",
    isTrue: false,
    answer: "Falsch: Goldfische erinnern sich nachweislich über Monate.",
    source: { label: "Live Science", url: "https://livescience.com/goldfish-memory.html" },
  },
  {
    id: "w-banane",
    category: "wahrfalsch",
    prompt: "Die Banane ist botanisch gesehen eine Beere.",
    isTrue: true,
    answer: "Wahr: Botanisch zählen Bananen, Gurken und Kürbisse zu den Beeren.",
    source: {
      label: "Botanischer Garten Uni Potsdam",
      url: "https://www.uni-potsdam.de/de/botanischer-garten/aktuelles/pflanze-des-monats/archiv/musa-paradisiaca",
    },
  },
];

export const CATEGORY_ORDER: Category[] = ["kuriositaeten", "begriffe", "zitate", "wahrfalsch"];

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));

export function getQuestion(id: string): Question {
  const q = byId.get(id);
  if (!q) throw new Error(`Unbekannte Frage: ${id}`);
  return q;
}

export function isTrueFalse(q: Question): boolean {
  return q.category === "wahrfalsch";
}
