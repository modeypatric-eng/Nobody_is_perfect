"use client";

import { useRouter } from "next/navigation";
import { randomId } from "@/lib/ids";
import { Button } from "./ui";

export function StartScreen() {
  const router = useRouter();
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-8 p-8 text-center">
      <div className="text-7xl" aria-hidden>
        🎭
      </div>
      <h1 className="text-5xl font-black tracking-tight">
        <span className="text-amber-300">Nobody</span> is Perfect
      </h1>
      <p className="text-lg text-white/70">
        Das Bluffspiel für den Familienabend. Erfinden Sie Antworten, die echt klingen, und finden Sie die Wahrheit.
      </p>
      <Button className="text-xl" onClick={() => router.push(`/tisch?raum=${randomId()}`)}>
        Neuen Spieltisch öffnen
      </Button>
      <p className="max-w-md text-sm text-white/50">
        Der Spieltisch läuft auf einem Tablet oder Laptop, den alle sehen können. Die Mitspieler öffnen den Einladungslink
        auf ihrem eigenen Gerät.
      </p>
    </main>
  );
}
