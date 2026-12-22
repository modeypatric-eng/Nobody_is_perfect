import type { Question } from "./types";

/** Obergrenze für Schätzungen, damit Tippfehler die Anzeige nicht sprengen. */
export const MAX_ESTIMATE = 1e12;

/** „1665“ → „1.665 Stufen“. Jahreszahlen haben keine Einheit und bekommen keinen Tausenderpunkt. */
export function formatEstimate(value: number, unit?: string): string {
  const number = value.toLocaleString("de-DE", { maximumFractionDigits: 3, useGrouping: Boolean(unit) });
  return unit ? `${number} ${unit}` : number;
}

/** Liest eine deutsch getippte Zahl: „1.665“, „21,6“, „10 000“. Alles andere ergibt null. */
export function parseEstimate(raw: string): number | null {
  let text = raw.replace(/\s/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(text)) text = text.replaceAll(".", "");
  if (!/^\d+([.,]\d+)?$/.test(text)) return null;
  const value = Number(text.replace(",", "."));
  return isValidEstimate(value) ? value : null;
}

export function isValidEstimate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_ESTIMATE;
}

export interface RankedEstimate {
  playerId: string;
  value: number;
  /** Am nächsten dran (bei gleichem Abstand mehrere). */
  winner: boolean;
}

/** Schätzungen nach Abstand zur richtigen Zahl, die beste zuerst. */
export function rankEstimates(q: Question, estimates: Record<string, number>): RankedEstimate[] {
  // Gerundet, damit Rechenfehler bei Kommazahlen keinen Gleichstand verhindern.
  const distance = (value: number) => Math.round(Math.abs(value - q.value!) * 1e6) / 1e6;
  const sorted = Object.entries(estimates).sort(([, a], [, b]) => distance(a) - distance(b));
  return sorted.map(([playerId, value]) => ({
    playerId,
    value,
    winner: distance(value) === distance(sorted[0][1]),
  }));
}
