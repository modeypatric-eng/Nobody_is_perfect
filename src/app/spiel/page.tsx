import { Suspense } from "react";
import { PlayerView } from "@/components/player-view";
import { Loading } from "@/components/ui";

export default function SpielPage() {
  return (
    <Suspense fallback={<Loading text="Verbinde mit dem Spieltisch …" />}>
      <PlayerView />
    </Suspense>
  );
}
