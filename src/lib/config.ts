/**
 * Öffentliche Supabase-Zugangsdaten. Der „publishable key“ ist dafür gedacht, im Browser
 * zu stehen; er erlaubt hier nur öffentliche Realtime-Kanäle (keine Tabellen).
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://etpmghpioretvvcguwxz.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "sb_publishable_Qdb0iqWqVOZoPIIbjBIkgw_gW8FfxhD";

/** "lokal" = nur Tabs im selben Browser (zum Entwickeln ohne Netz). */
export const TRANSPORT = process.env.NEXT_PUBLIC_TRANSPORT === "lokal" ? "lokal" : "supabase";

/** Stimme des Showmasters bei ElevenLabs (braucht ein Abo). Die Kennungen kennt die Supabase-Funktion „stimme“. */
export const VOICE = "kalle";
