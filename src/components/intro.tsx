"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Bangers } from "next/font/google";
import type { Player } from "@/game/types";
import { playIntro, stopIntro } from "@/lib/music";
import "@/app/intro.css";

const comic = Bangers({ weight: "400", subsets: ["latin"], preload: false });

/**
 * Taktgenaue Zeiten (Sekunden) zu public/musik/intro.mp3: 118 Schläge pro Minute.
 * Jede Szene beginnt auf einer Eins. Nach dem Titel setzt die Band kurz aus und endet mit dem Schlussakkord.
 */
const BEAT = 0.508;
const WELCOME = 0.4;
const CAST = 2.44;
const CATEGORY = 6.5;
const QUESTION = 8.53;
const TITLE = 10.55;
const BREAK = 12.59;
const FINAL = 14.86;
const END = 16.6;

const LIES = [
  "Ehrenwort!",
  "Ich war dabei!",
  "Steht im Lexikon!",
  "Ohne Witz!",
  "Fragt meine Oma!",
  "Weiß doch jeder!",
  "Ist belegt!",
  "Nie gelogen!",
];

const CATEGORIES = [
  { emoji: "📖", text: "Begriffe!", color: "#facc15" },
  { emoji: "🦆", text: "Kuriositäten!", color: "#f472b6" },
  { emoji: "🤥", text: "Wahr oder falsch?", color: "#34d399" },
  { emoji: "🎯", text: "Schätzfragen!", color: "#60a5fa" },
];

const CONFETTI_COLORS = ["#facc15", "#f472b6", "#34d399", "#60a5fa", "#fb923c"];

const at = (delay: number, more: Record<string, string | number> = {}) =>
  ({ "--at": `${delay.toFixed(3)}s`, ...more }) as CSSProperties;
const scene = (from: number, to: number) => ({ "--in": `${from}s`, "--out": `${to}s` }) as CSSProperties;

export function Intro({ players, sound, onDone }: { players: Player[]; sound: boolean; onDone: () => void }) {
  // Wer während des Intros dazukommt, bringt die laufende Animation nicht durcheinander.
  const [cast] = useState(players);
  const [running, setRunning] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    let cancelled = false;
    void (sound ? playIntro() : Promise.resolve()).then(() => {
      if (!cancelled) setRunning(true);
    });
    return () => {
      cancelled = true;
      stopIntro();
    };
    // Nur beim Einblenden starten, nicht bei jedem Umschalten der Musik.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => done.current(), END * 1000);
    return () => clearTimeout(id);
  }, [running]);

  const step = Math.min(BEAT, (CATEGORY - CAST - 2 * BEAT) / Math.max(1, cast.length));
  const size = cast.length <= 3 ? "large" : cast.length <= 8 ? "medium" : "small";

  // Ab vier Leuten in zwei oder drei gleich vollen Reihen, damit niemand allein steht.
  const rows = cast.length <= 3 ? 1 : cast.length <= 8 ? 2 : 3;
  const columns = Math.max(1, Math.ceil(cast.length / rows));

  return (
    <div className={`intro ${comic.className}`} role="dialog" aria-label="Intro">
      {running && (
        <div aria-hidden>
          <div className="intro-scene" style={scene(0, CATEGORY)}>
            <div className="intro-rays" style={{ "--a": "#7c3aed", "--b": "#5b21b6" } as CSSProperties} />
            <div className={`intro-cast intro-cast-${size}`} style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}>
              {cast.map((p, i) => (
                <div key={p.id} className="intro-player" style={at(CAST + i * step, { "--tilt": `${i % 2 ? 4 : -4}deg` })}>
                  <span className="intro-bubble">{LIES[i % LIES.length]}</span>
                  <span className="intro-face">{p.avatar}</span>
                  <span className="intro-name">{p.name}</span>
                </div>
              ))}
            </div>
            <div className="intro-curtain intro-curtain-left" style={at(CAST - 0.25)} />
            <div className="intro-curtain intro-curtain-right" style={at(CAST - 0.25)} />
            <div className="intro-scene" style={scene(WELCOME, CAST - 0.2)}>
              <p className="intro-welcome intro-word" style={at(WELCOME, { "--tilt": "-4deg" })}>
                Herzlich willkommen!
              </p>
            </div>
          </div>

          {CATEGORIES.map((c, i) => (
            <div key={c.text} className="intro-scene" style={scene(CATEGORY + i * BEAT, CATEGORY + (i + 1) * BEAT)}>
              <div className="intro-dots" style={{ background: c.color }} />
              <div className="intro-slam" style={at(CATEGORY + i * BEAT, { "--tilt": `${i % 2 ? 5 : -5}deg` })}>
                <span className="intro-big-emoji">{c.emoji}</span>
                <span className="intro-word">{c.text}</span>
              </div>
            </div>
          ))}

          <div className="intro-scene" style={scene(QUESTION, TITLE)}>
            <div className="intro-rays" style={{ "--a": "#f43f5e", "--b": "#be123c" } as CSSProperties} />
            <p className="intro-question">
              {["Wer", "lügt", "am", "besten?"].map((w, i) => (
                <span key={w} style={at(QUESTION + i * BEAT, { "--tilt": `${[-6, 4, -3, 6][i]}deg` })}>
                  {w}
                </span>
              ))}
            </p>
          </div>

          <div className="intro-scene" style={scene(TITLE, 99)}>
            <div className="intro-rays" style={{ "--a": "#facc15", "--b": "#fb923c" } as CSSProperties} />
            {Array.from({ length: 48 }, (_, i) => (
              <span
                key={i}
                className="intro-confetti"
                style={at(FINAL, {
                  "--x": `${Math.cos(i * 2.4) * (20 + ((i * 7) % 35))}vw`,
                  "--y": `${Math.sin(i * 2.4) * (18 + ((i * 11) % 30))}vh`,
                  "--turn": `${(i * 97) % 720}deg`,
                  background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                })}
              />
            ))}
            <div className="intro-title">
              <span className="intro-mask" style={at(BREAK)}>
                🎭
              </span>
              <span className="intro-nobody">
                {[..."Nobody"].map((l, i) => (
                  <span key={i} style={at(TITLE + (i * BEAT) / 3)}>
                    {l}
                  </span>
                ))}
              </span>
              <span className="intro-perfect" style={at(TITLE + 2 * BEAT)}>
                is perfec
                <span className="intro-crooked" style={at(FINAL)}>
                  t
                </span>
              </span>
            </div>
          </div>
        </div>
      )}
      <button className="intro-skip" onClick={() => done.current()} autoFocus>
        Überspringen
      </button>
    </div>
  );
}
