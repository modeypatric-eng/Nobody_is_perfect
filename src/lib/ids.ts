const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

/** Nicht erratbare ID (Standard: 12 Zeichen, ca. 60 Bit). */
export function randomId(length = 12): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/**
 * Spieler-ID pro Raum. Auf dem Handy bleibt sie dauerhaft gespeichert, damit derselbe
 * Link nach einem Abbruch zurück ins Spiel führt. Mit `neu=1` im Link (Knopf
 * „Spieler-Tab öffnen“) bekommt ein Tab eine eigene ID, zum Testen am Rechner.
 */
export function getPlayerId(roomId: string): string {
  const key = `bluffspiel:spieler:${roomId}`;
  const fresh = new URLSearchParams(window.location.search).get("neu") === "1";
  let id = sessionStorage.getItem(key);
  if (!id && !fresh) id = localStorage.getItem(key);
  if (!id) id = randomId(10);
  sessionStorage.setItem(key, id);
  if (!fresh) localStorage.setItem(key, id);
  return id;
}

export function randomSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}
