"use client";

import type { Player, RoundResult } from "@/game/types";
import { Avatar } from "./ui";

export function rankPlayers(players: Player[], scores: Record<string, number>) {
  return [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0) || a.name.localeCompare(b.name, "de"));
}

export function Scoreboard({
  players,
  scores,
  result,
  highlightId,
  correctLabel = "richtig getippt",
}: {
  players: Player[];
  scores: Record<string, number>;
  result?: RoundResult | null;
  highlightId?: string;
  correctLabel?: string;
}) {
  const ranked = rankPlayers(players, scores);
  const max = Math.max(20, ...ranked.map((p) => scores[p.id] ?? 0));
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? "?";
  // Gleiche Punktzahl = gleicher Platz.
  const ranks = ranked.map((p) => ranked.findIndex((q) => (scores[q.id] ?? 0) === (scores[p.id] ?? 0)) + 1);
  return (
    <ol className="flex w-full flex-col gap-3">
      {ranked.map((p, i) => {
        const score = scores[p.id] ?? 0;
        const rank = ranks[i];
        const r = result?.perPlayer[p.id];
        const details: string[] = [];
        if (r?.correct) details.push(correctLabel);
        if (r?.knewTruth) details.push("gewusst");
        if (r?.fooled.length) details.push(`${r.fooled.map(name).join(", ")} reingelegt`);
        return (
          <li
            key={p.id}
            className={`flex items-center gap-3 rounded-2xl p-3 ${p.id === highlightId ? "bg-amber-400/20 ring-2 ring-amber-300" : "bg-white/5"}`}
          >
            <span className="w-6 text-center text-lg font-bold text-white/60">{rank}.</span>
            <Avatar emoji={p.avatar} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-semibold">{p.name}</span>
                <span className="font-mono tabular-nums">
                  {r && r.points > 0 && <span className="mr-2 text-emerald-300">+{r.points}</span>}
                  <span className="text-lg font-bold text-amber-200">{score}</span>
                  <span className="text-xs text-white/50"> Felder</span>
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300 to-fuchsia-400 transition-all duration-700"
                  style={{ width: `${(score / max) * 100}%` }}
                />
              </div>
              {details.length > 0 && <div className="mt-1 text-xs text-white/60">{details.join(" · ")}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
