"use client";

import { useEffect, useState } from "react";
import type { Player } from "@/game/types";

export function Avatar({ emoji, size = "md" }: { emoji: string; size?: "sm" | "md" | "lg" | "xl" }) {
  const sizes = { sm: "h-8 w-8 text-lg", md: "h-12 w-12 text-2xl", lg: "h-16 w-16 text-4xl", xl: "h-24 w-24 text-6xl" };
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-white/10 ring-2 ring-amber-300/60 ${sizes[size]}`}
    >
      {emoji}
    </span>
  );
}

export function PlayerChip({ player, done, dim }: { player: Player; done?: boolean; dim?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm ${
        dim ? "bg-white/5 text-white/40" : done ? "bg-emerald-500/25 text-emerald-100" : "bg-white/10 text-white/80"
      }`}
    >
      <span className="text-lg">{player.avatar}</span>
      {player.name}
      {done && <span aria-label="fertig">✓</span>}
    </span>
  );
}

export function Countdown({
  deadline,
  remainingMs,
  waiting = "Uhr startet gleich",
  className = "",
}: {
  deadline: number | null;
  /** Restzeit einer angehaltenen Uhr. */
  remainingMs?: number;
  /** Text, solange die Uhr noch nicht läuft. */
  waiting?: string;
  className?: string;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, []);
  if (deadline === null && remainingMs !== undefined) {
    return (
      <span className={`rounded-full bg-white/10 px-4 py-1 font-mono text-xl font-bold tabular-nums text-white/60 ${className}`}>
        ⏸ {Math.ceil(remainingMs / 1000)}s
      </span>
    );
  }
  if (deadline === null) {
    return <span className={`rounded-full bg-white/10 px-4 py-1 text-sm text-white/70 ${className}`}>⏳ {waiting}</span>;
  }
  if (now === null) return null;
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const urgent = seconds <= 10;
  return (
    <span
      className={`inline-flex min-w-16 justify-center rounded-full px-4 py-1 font-mono text-xl font-bold tabular-nums ${
        urgent ? "animate-pulse bg-rose-500 text-white" : "bg-white/10 text-amber-200"
      } ${className}`}
    >
      {seconds}s
    </span>
  );
}

export function Button({
  children,
  onClick,
  disabled,
  variant = "primary",
  className = "",
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
  type?: "button" | "submit";
}) {
  const styles = {
    primary: "bg-amber-400 text-indigo-950 hover:bg-amber-300 shadow-lg shadow-amber-500/20",
    secondary: "bg-white/15 text-white hover:bg-white/25",
    ghost: "bg-transparent text-white/70 hover:text-white underline-offset-4 hover:underline",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-2xl px-5 py-3 font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function CategoryBadge({ label }: { label: string }) {
  return (
    <span className="inline-block rounded-full bg-fuchsia-500/30 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-fuchsia-100">
      {label}
    </span>
  );
}

export function Loading({ text = "Einen Moment …" }: { text?: string }) {
  return <div className="flex flex-1 items-center justify-center p-10 text-white/60">{text}</div>;
}
