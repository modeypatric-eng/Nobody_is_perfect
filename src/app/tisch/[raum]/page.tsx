import { Suspense } from "react";
import { HostView } from "@/components/host-view";
import { Loading } from "@/components/ui";

export default function TischPage() {
  return (
    <Suspense fallback={<Loading text="Der Spieltisch wird aufgebaut …" />}>
      <HostView />
    </Suspense>
  );
}
