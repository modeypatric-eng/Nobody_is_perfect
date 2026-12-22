import { hasQuestion } from "../game/questions";

/**
 * Gedächtnis des Spieltischs: welche Fragen in diesem Browser schon dran waren,
 * die am längsten zurückliegende zuerst. Gilt über alle Spieltische hinweg.
 */
const KEY = "bluffspiel:gestellt";

export function loadAsked(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return [...new Set(saved.filter((id): id is string => typeof id === "string" && hasQuestion(id)))];
  } catch {
    return [];
  }
}

export function rememberAsked(id: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...loadAsked().filter((a) => a !== id), id]));
  } catch {
    // Kein Speicher verfügbar: Das Spiel läuft ohne Gedächtnis weiter.
  }
}

export function forgetAsked(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Kein Speicher verfügbar: nichts zu löschen.
  }
}
