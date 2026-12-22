const ONES = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
ONES.push("dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn");
const TENS = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"];
const UNITS = /^\s*(Stufen|Kilometer|Meter|Tage|Tonnen|Seen)/;
const ROMAN: Record<string, string> = { II: "Zweite", VI: "Sechste", XIV: "Vierzehnte" };

/** 1 steht in Zusammensetzungen als „ein“ („einundzwanzig“, „eintausend“). */
const joined = (n: number) => (n === 1 ? "ein" : number(n));

export function number(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return (n % 10 ? `${joined(n % 10)}und` : "") + TENS[Math.floor(n / 10)];
  if (n < 1000) return `${joined(Math.floor(n / 100))}hundert${n % 100 ? number(n % 100) : ""}`;
  return `${joined(Math.floor(n / 1000))}tausend${n % 1000 ? number(n % 1000) : ""}`;
}

const year = (n: number) => `${number(Math.floor(n / 100))}hundert${n % 100 ? number(n % 100) : ""}`;

const ordinal = (n: number) => {
  const special: Record<number, string> = { 1: "ersten", 3: "dritten", 7: "siebten", 8: "achten" };
  return special[n] ?? number(n) + (n < 20 ? "ten" : "sten");
};

/** Schreibt Zahlen als Wörter aus, damit die Stimme sie richtig betont. */
export function pronounce(sentence: string): string {
  return sentence
    .replace(/\b([IVX]+)\.(?=\s)/g, (all, r: string) => (ROMAN[r] ? `der ${ROMAN[r]}` : all))
    .replace(/\b(\d{1,2})\.(?= \p{Lu})/gu, (_, d: string) => ordinal(Number(d)))
    .replace(/\b(\d),(\d\d) Metern/g, (_, a: string, b: string) => `${a === "1" ? "einem" : number(Number(a))} Meter ${number(Number(b))}`)
    .replace(/\b(\d+),(\d+)/g, (_, a: string, b: string) => `${number(Number(a))} Komma ${[...b].map((d) => ONES[Number(d)]).join(" ")}`)
    .replace(/\d+/g, (d, at: number, all: string) => {
      const n = Number(d);
      return n >= 1100 && n < 2000 && !UNITS.test(all.slice(at + d.length)) ? year(n) : number(n);
    });
}
