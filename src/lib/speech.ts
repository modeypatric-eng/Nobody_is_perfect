/**
 * Gerätestimme (Web Speech API). Test und Reserve; in Etappe 3 kommt ElevenLabs dazu.
 * Der Anbieter bleibt austauschbar: Die Oberfläche ruft nur speak() und stop() auf.
 */

export function speechAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function germanVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("de"));
  // Weibliche, natürlich klingende Stimmen bevorzugen, wenn das Gerät sie anbietet.
  const preferred = ["Anna", "Petra", "Helena", "Katja", "Marlene", "Vicki", "Google Deutsch"];
  return voices.find((v) => preferred.some((p) => v.name.includes(p))) ?? voices[0];
}

export function speak(text: string): void {
  if (!speechAvailable() || !text.trim()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-DE";
  const voice = germanVoice();
  if (voice) utterance.voice = voice;
  utterance.rate = 1.0;
  utterance.pitch = 1.05;
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (speechAvailable()) window.speechSynthesis.cancel();
}
