/**
 * Nimmt alle fehlenden Sätze des Showmasters auf und legt sie in public/stimme ab.
 * Aufruf: npx tsx scripts/stimme-aufnehmen.mts
 * Nötig, sobald sich Sprüche oder Fragen ändern. Schon Aufgenommenes kostet nichts.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { SUPABASE_KEY, SUPABASE_URL, VOICES, type VoiceId } from "../src/lib/config";
import { allSentences, recordingPath } from "../src/lib/recordings";
import { pronounce } from "./aussprache";

const PUBLIC = join(import.meta.dirname, "..", "public");
const sentences = allSentences();
const voices = Object.keys(VOICES) as VoiceId[];

async function record(voice: VoiceId, sentence: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/stimme`, {
        method: "POST",
        headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ text: pronounce(sentence), voice }),
      });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      const { url } = (await res.json()) as { url: string };
      const audio = await fetch(url);
      if (!audio.ok) throw new Error(`Aufnahme ${audio.status}`);
      const file = join(PUBLIC, recordingPath(voice, sentence));
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(await audio.arrayBuffer()));
      return;
    } catch (error) {
      if (attempt === 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
}

const jobs = voices.flatMap((voice) =>
  sentences.filter((s) => !existsSync(join(PUBLIC, recordingPath(voice, s)))).map((s) => ({ voice, s })),
);
console.log(`${sentences.length} Sätze, ${jobs.length} Aufnahmen fehlen.`);
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await record(job.voice, job.s);
  }),
);

// Aufnahmen von Sätzen, die es nicht mehr gibt, wegräumen.
for (const voice of voices) {
  const wanted = new Set(sentences.map((s) => join(PUBLIC, recordingPath(voice, s))));
  const folder = join(PUBLIC, "stimme", voice);
  for (const name of readdirSync(folder)) if (!wanted.has(join(folder, name))) rmSync(join(folder, name));
}
console.log("Fertig.");
