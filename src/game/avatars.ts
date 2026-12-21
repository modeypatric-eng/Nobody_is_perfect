import { hashString } from "./random";

export interface Animal {
  emoji: string;
  name: string;
}

export const ANIMALS: Animal[] = [
  { emoji: "🐒", name: "Affe" }, { emoji: "🐻", name: "Bär" }, { emoji: "🦫", name: "Biber" },
  { emoji: "🦡", name: "Dachs" }, { emoji: "🐬", name: "Delfin" }, { emoji: "🐘", name: "Elefant" },
  { emoji: "🦉", name: "Eule" }, { emoji: "🦥", name: "Faultier" }, { emoji: "🦩", name: "Flamingo" },
  { emoji: "🐸", name: "Frosch" }, { emoji: "🦊", name: "Fuchs" }, { emoji: "🦒", name: "Giraffe" },
  { emoji: "🦍", name: "Gorilla" }, { emoji: "🐹", name: "Hamster" }, { emoji: "🐰", name: "Hase" },
  { emoji: "🐶", name: "Hund" }, { emoji: "🦔", name: "Igel" }, { emoji: "🐆", name: "Jaguar" },
  { emoji: "🐪", name: "Kamel" }, { emoji: "🐱", name: "Katze" }, { emoji: "🐨", name: "Koala" },
  { emoji: "🐊", name: "Krokodil" }, { emoji: "🐮", name: "Kuh" }, { emoji: "🦙", name: "Lama" },
  { emoji: "🦁", name: "Löwe" }, { emoji: "🐭", name: "Maus" }, { emoji: "🦏", name: "Nashorn" },
  { emoji: "🐙", name: "Oktopus" }, { emoji: "🦦", name: "Otter" }, { emoji: "🐼", name: "Panda" },
  { emoji: "🦜", name: "Papagei" }, { emoji: "🐴", name: "Pferd" }, { emoji: "🐧", name: "Pinguin" },
  { emoji: "🪼", name: "Qualle" }, { emoji: "🦝", name: "Waschbär" }, { emoji: "🐑", name: "Schaf" },
  { emoji: "🐢", name: "Schildkröte" }, { emoji: "🐷", name: "Schwein" }, { emoji: "🐯", name: "Tiger" },
  { emoji: "🦄", name: "Einhorn" }, { emoji: "🐳", name: "Wal" }, { emoji: "🐺", name: "Wolf" },
  { emoji: "🦓", name: "Zebra" }, { emoji: "🦘", name: "Känguru" }, { emoji: "🐞", name: "Marienkäfer" },
  { emoji: "🦭", name: "Robbe" }, { emoji: "🦢", name: "Schwan" }, { emoji: "🐿️", name: "Eichhörnchen" },
];

function firstLetter(text: string): string {
  return text.trim().charAt(0).toLocaleUpperCase("de-DE");
}

/** Schlägt passend zum Namen ein Tier vor, bevorzugt mit gleichem Anfangsbuchstaben. */
export function suggestAnimal(name: string): Animal {
  const letter = firstLetter(name);
  const matching = ANIMALS.filter((a) => firstLetter(a.name) === letter);
  const pool = matching.length ? matching : ANIMALS;
  return pool[hashString(name.trim().toLowerCase()) % pool.length];
}

export function animalByEmoji(emoji: string): Animal | undefined {
  return ANIMALS.find((a) => a.emoji === emoji);
}
