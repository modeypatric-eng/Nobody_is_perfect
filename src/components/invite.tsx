"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "./ui";

export function InvitePanel({ link }: { link: string }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(link, { margin: 1, width: 640, color: { dark: "#1e1b4b", light: "#ffffff" } }).then((url) => {
      if (!cancelled) setQr(url);
    });
    return () => {
      cancelled = true;
    };
  }, [link]);

  const subject = "Einladung zum Bluffspiel";
  const body = `Komm mit an den Spieltisch! Öffne diesen Link auf deinem Handy:\n\n${link}\n\nViel Spaß beim Flunkern!`;
  const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="flex h-56 w-56 shrink-0 items-center justify-center self-center rounded-2xl bg-white p-2">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="QR-Code zum Mitspielen" className="h-full w-full" />
        ) : (
          <span className="text-sm text-indigo-950/60">QR-Code …</span>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-white/80">
          <b>Handy-Kamera auf den Code richten</b> und den Link öffnen. Nichts installieren, kein Konto.
        </p>
        <code className="break-all rounded-xl bg-black/30 p-3 text-xs text-amber-100">{link}</code>
        <div className="flex flex-wrap gap-2">
          <a href={mailto}>
            <Button variant="secondary" className="text-sm">
              ✉️ Per Mail einladen
            </Button>
          </a>
          {canShare && (
            <Button
              variant="secondary"
              className="text-sm"
              onClick={() => navigator.share({ title: subject, text: "Komm mit an den Spieltisch!", url: link }).catch(() => {})}
            >
              Teilen …
            </Button>
          )}
          <Button
            variant="secondary"
            className="text-sm"
            onClick={() => {
              navigator.clipboard?.writeText(link);
              setCopied(true);
            }}
          >
            {copied ? "Kopiert ✓" : "Link kopieren"}
          </Button>
          <Button variant="ghost" className="text-sm" onClick={() => window.open(`${link}&neu=1`, "_blank")}>
            Test-Spieler in neuem Tab
          </Button>
        </div>
      </div>
    </div>
  );
}
