const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

/** Nicht erratbare ID (Standard: 12 Zeichen, ca. 60 Bit). */
export function randomId(length = 12): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/**
 * Spieler-ID pro Raum. Etappe 1 nutzt sessionStorage, damit mehrere Tabs
 * im selben Browser als verschiedene Spieler zählen. Ein Neuladen behält die ID.
 */
export function getPlayerId(roomId: string): string {
  const key = `bluffspiel:spieler:${roomId}`;
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = randomId(10);
    sessionStorage.setItem(key, id);
  }
  return id;
}

export function randomSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}
