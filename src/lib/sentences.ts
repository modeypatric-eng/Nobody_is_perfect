/** Punkte, die keinen Satz beenden: „Papst Stephan VI. im Jahr“, „St. Martin“, „im 19. Jahrhundert“, „am 3. September“. */
const ABBREVIATION = /(^|\s)([IVX]+|St|Dr)\.$/;
const ORDINAL = /(^|\s)\d{1,2}\.$/;
const AFTER_ORDINAL =
  /^\s*(Jahrhundert|Geburtstag|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/;

/** Teilt in Sätze. Zu jedem festen Satz gibt es eine eigene Aufnahme. */
export function splitSentences(text: string): string[] {
  const parts = text.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+["“”«»]?|[^.!?]+$/g) ?? [];
  const out: string[] = [];
  let pending = "";
  parts.forEach((raw, i) => {
    if (!raw.trim()) return;
    const s = `${pending}${raw.trim()}`;
    const next = parts[i + 1] ?? "";
    const open =
      raw.trim().length < 4 || /^\s*[a-zäöü]/.test(next) || (next && ABBREVIATION.test(s)) || (ORDINAL.test(s) && AFTER_ORDINAL.test(next));
    if (open) {
      pending = `${s} `;
      return;
    }
    pending = "";
    out.push(s);
  });
  if (pending.trim()) out.push(pending.trim());
  return out;
}
