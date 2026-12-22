// Stimme des Showmasters: wandelt einen Satz über ElevenLabs in Sprache um.
// Jeder Satz wird einmal erzeugt und im öffentlichen Bucket „stimme“ gespeichert,
// damit er beim nächsten Mal kein Guthaben mehr kostet.
// Der ElevenLabs-Schlüssel liegt nur hier als Secret ELEVENLABS_API_KEY.
import { createClient } from "npm:@supabase/supabase-js@2";

const DEFAULT_VOICE = Deno.env.get("ELEVENLABS_VOICE_ID") ?? "ZLb7mLJF7nktaIs5wPzj"; // „Kalle“
/** Erlaubte Stimmen. Fertige ElevenLabs-Stimmen gehen auch im kostenlosen Konto. */
const VOICES: Record<string, string> = {
  kalle: "ZLb7mLJF7nktaIs5wPzj",
  psycho: "g0tHfBSvEn2aMW4K9kAL", // „Dr. Psycho“, zur Probe
  professor: "BjsDKUXtLmAu98RSzqH0", // „Mad Professor“, wie Kalle nur mit Abo
  adam: "pNInz6obpgDQGcFmaJgB",
  george: "JBFqnCBsd6RMkjVDRZzb",
};
// Flash v2.5 hält sich an language_code (immer Deutsch) und kostet nur halb so viel.
const MODEL_ID = "eleven_flash_v2_5";
const MAX_CHARS = 400;
const BUCKET = "stimme";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, x-client-info, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const publishable = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}")) as string[];
const secretKey = (JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>)["default"];
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, secretKey);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Nur POST" }, 405);
  // Nur unsere eigene App (mit dem öffentlichen Schlüssel) darf fragen.
  if (!publishable.includes(req.headers.get("apikey") ?? "")) return json({ error: "Nicht erlaubt" }, 401);

  let text = "";
  let VOICE_ID = DEFAULT_VOICE;
  try {
    const body = await req.json();
    text = String(body.text ?? "").replace(/\s+/g, " ").trim();
    if (typeof body.voice === "string" && VOICES[body.voice]) VOICE_ID = VOICES[body.voice];
  } catch {
    return json({ error: "Ungültige Anfrage" }, 400);
  }
  if (!text || text.length > MAX_CHARS) return json({ error: "Text fehlt oder ist zu lang" }, 400);

  const path = `${await sha256(`${VOICE_ID}|${MODEL_ID}|${text}`)}.mp3`;
  const publicUrl = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  // Schon einmal erzeugt? Dann kostet es nichts.
  const head = await fetch(publicUrl, { method: "HEAD" });
  if (head.ok) return json({ url: publicUrl, cached: true });

  // Im Dashboard wurde der Schlüssel als „ElevenLabs Key“ gespeichert; beide Namen gehen.
  const apiKey = (Deno.env.get("ELEVENLABS_API_KEY") ?? Deno.env.get("ElevenLabs Key"))?.trim();
  if (!apiKey) {
    // Nur Namen (nie Werte) ähnlicher Secrets nennen, damit ein Tippfehler auffällt.
    const similar = Object.keys(Deno.env.toObject()).filter((k) => /eleven|xi_|api_key/i.test(k));
    return json({ error: "Stimme nicht eingerichtet", similar }, 503);
  }

  const tts = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_64`,
    {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: MODEL_ID, language_code: "de" }),
    },
  );
  if (!tts.ok) {
    const detail = (await tts.text()).slice(0, 300);
    console.error("ElevenLabs", tts.status, detail);
    let reason = "";
    try {
      reason = JSON.parse(detail)?.detail?.status ?? "";
    } catch {
      // kein JSON
    }
    // 429 = gerade zu viele gleichzeitige Anfragen: später nochmal versuchen lohnt sich.
    return json({ error: "ElevenLabs nicht verfügbar", status: tts.status, reason }, tts.status === 429 ? 429 : 502);
  }
  const audio = new Uint8Array(await tts.arrayBuffer());
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, audio, { contentType: "audio/mpeg", upsert: true, cacheControl: "31536000" });
  if (error) console.error("Speichern", error.message);
  return json({ url: publicUrl, cached: false });
});
