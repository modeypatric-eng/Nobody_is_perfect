"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { useSearchParams } from "next/navigation";
import { ANIMALS, suggestAnimal } from "@/game/avatars";
import { MAX_BLUFF_LENGTH, MAX_NAME_LENGTH } from "@/game/engine";
import { formatEstimate, parseEstimate } from "@/game/estimate";
import { CATEGORY_LABELS, type Action } from "@/game/types";
import { optionLetter, type PrivateState, type PublicState } from "@/game/views";
import { getPlayerId } from "@/lib/ids";
import { correctSpelling } from "@/lib/spellcheck";
import { createTransport, type Message, type RoomTransport } from "@/transport";
import { Scoreboard, rankPlayers } from "./scoreboard";
import { Avatar, Button, CategoryBadge, Countdown, Loading } from "./ui";

type PlayerAction = Extract<Action, { type: "join" | "bluff" | "guess" | "estimate" | "returnBluff" | "readerClock" }>;

function usePlayerGame(roomId: string) {
  const [playerId] = useState(() => getPlayerId(roomId));
  const [pub, setPub] = useState<PublicState | null>(null);
  const [priv, setPriv] = useState<PrivateState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const transportRef = useRef<RoomTransport | null>(null);
  const connected = useRef(false);

  useEffect(() => {
    const t = createTransport(roomId, { role: "player", playerId });
    transportRef.current = t;
    const unsubscribe = t.subscribe((m: Message) => {
      if (m.from !== "host") return;
      if (m.kind === "state") {
        connected.current = true;
        setPub(m.state);
      } else if (m.kind === "private" && m.to === playerId) {
        setPriv(m.state);
      } else if (m.kind === "error" && m.to === playerId) {
        setError(m.message);
      }
    });
    // Beim Spieltisch melden, bis er antwortet (er kann auch erst später öffnen).
    const hello = () => t.send({ from: "client", kind: "hello", playerId });
    // Nach jeder (Wieder-)Verbindung und wenn das Handy wieder aufwacht, neu melden.
    const offReady = t.onReady(hello);
    const onVisible = () => {
      if (document.visibilityState === "visible") hello();
    };
    document.addEventListener("visibilitychange", onVisible);
    const id = setInterval(() => {
      if (!connected.current) hello();
    }, 1500);
    return () => {
      offReady();
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(id);
      unsubscribe();
      t.close();
    };
  }, [roomId, playerId]);

  const send = useCallback(
    (action: PlayerAction) => {
      setError(null);
      transportRef.current?.send({ from: "client", kind: "action", playerId, action });
    },
    [playerId],
  );

  return { playerId, pub, priv, error, send };
}

export function PlayerView() {
  use(browser("Die Spieler-ID liegt im Browser."));
  const raum = useSearchParams().get("raum") ?? "";
  if (!/^[a-z0-9]{6,32}$/.test(raum)) return <Loading text="Dieser Einladungslink ist ungültig." />;
  return <PlayerTable raum={raum} />;
}

function PlayerTable({ raum }: { raum: string }) {
  const { playerId, pub, priv, error, send } = usePlayerGame(raum);

  if (!pub) return <Loading text="Suche den Spieltisch … Ist er in einem anderen Tab geöffnet?" />;

  const me = pub.players.find((p) => p.id === playerId);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 p-4">
      <header className="flex items-center justify-between">
        <span className="font-black">
          <span className="text-amber-300">Nobody</span> is Perfect
        </span>
        {me && (
          <span className="flex items-center gap-2 text-sm">
            <span className="text-xl">{me.avatar}</span>
            {me.name}
            {pub.phase !== "lobby" && (
              <span className="rounded-full bg-amber-400/20 px-2 font-mono text-amber-200">{pub.scores[me.id] ?? 0}</span>
            )}
          </span>
        )}
      </header>

      {error && <div className="rounded-2xl bg-rose-500/30 p-3 text-rose-50">{error}</div>}

      {!me ? (
        pub.phase === "lobby" ? (
          <JoinForm onJoin={(name, avatar) => send({ type: "join", playerId, name, avatar })} />
        ) : (
          <p className="text-white/70">Das Spiel läuft schon. Sie können beim nächsten Spiel mitmachen.</p>
        )
      ) : (
        <PlayerGame pub={pub} priv={priv} playerId={playerId} send={send} />
      )}
    </div>
  );
}

function JoinForm({ onJoin }: { onJoin: (name: string, avatar: string) => void }) {
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const [gallery, setGallery] = useState(false);
  const avatar = chosen ?? (name.trim() ? suggestAnimal(name).emoji : "🎭");
  const animalName = ANIMALS.find((a) => a.emoji === avatar)?.name;

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onJoin(name.trim(), avatar);
      }}
    >
      <h1 className="text-2xl font-bold">Willkommen am Tisch!</h1>
      <label className="flex flex-col gap-2">
        <span className="text-white/70">Wie sollen wir Sie nennen?</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_NAME_LENGTH}
          autoFocus
          placeholder="Ihr Name"
          className="rounded-2xl bg-white/10 px-4 py-3 text-lg outline-none ring-amber-300 focus:ring-2"
        />
      </label>

      <div className="flex items-center gap-4">
        <Avatar emoji={avatar} size="lg" />
        <div className="flex flex-col gap-1">
          <span className="text-white/70">{animalName ? `Ihr Tier: ${animalName}` : "Ihr Tier"}</span>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="px-3 py-2 text-sm"
              onClick={() => {
                const others = ANIMALS.filter((a) => a.emoji !== avatar);
                setChosen(others[Math.floor(Math.random() * others.length)].emoji);
              }}
            >
              🎲 Neu würfeln
            </Button>
            <Button variant="secondary" className="px-3 py-2 text-sm" onClick={() => setGallery(!gallery)}>
              Galerie
            </Button>
          </div>
        </div>
      </div>

      {gallery && (
        <div className="grid grid-cols-6 gap-2 rounded-2xl bg-white/5 p-3">
          {ANIMALS.map((a) => (
            <button
              key={a.emoji}
              type="button"
              title={a.name}
              onClick={() => {
                setChosen(a.emoji);
                setGallery(false);
              }}
              className={`rounded-xl p-1 text-3xl hover:bg-white/10 ${a.emoji === avatar ? "bg-amber-400/30" : ""}`}
            >
              {a.emoji}
            </button>
          ))}
        </div>
      )}

      <Button type="submit" disabled={!name.trim()} className="text-lg">
        Mitspielen
      </Button>
    </form>
  );
}

function PlayerGame({
  pub,
  priv,
  playerId,
  send,
}: {
  pub: PublicState;
  priv: PrivateState | null;
  playerId: string;
  send: (a: PlayerAction) => void;
}) {
  const round = pub.round;

  if (pub.phase === "lobby" || !round) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-xl font-semibold">Sie sind dabei! 🎉</p>
        <p className="text-white/70">Gleich geht es los. Am Tisch sitzen:</p>
        <ul className="flex flex-col gap-2">
          {pub.players.map((p) => (
            <li key={p.id} className="flex items-center gap-3">
              <Avatar emoji={p.avatar} size="sm" /> {p.name}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const category = round.subtitle ? `${CATEGORY_LABELS[round.category]} · ${round.subtitle}` : CATEGORY_LABELS[round.category];
  const reader = pub.players.find((p) => p.id === round.readerId);
  const asking = pub.phase === "bluffing" || pub.phase === "guessing";
  const header = (
    <div className="flex flex-col gap-3 rounded-3xl bg-white/5 p-4">
      {reader && asking && priv?.isReader && (
        <ReaderClock
          running={round.deadline !== null}
          paused={round.remainingMs !== undefined}
          reads={round.options && !round.isTrueFalse ? "alle Antworten" : "die Frage"}
          onClock={(run) => send({ type: "readerClock", playerId, run, now: Date.now() })}
        />
      )}
      {reader && asking && !priv?.isReader && (
        <p className="rounded-2xl bg-amber-400/20 p-3 text-amber-50">
          {reader.avatar} <b>{reader.name}</b> ist Spielleiter und liest vor.
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <CategoryBadge label={round.isTiebreak ? `Stechfrage · ${category}` : category} />
        {(pub.phase === "bluffing" || pub.phase === "guessing") && <Countdown deadline={round.deadline} remainingMs={round.remainingMs} waiting={round.readerId ? "Erst wird vorgelesen" : undefined} />}
      </div>
      <p className="text-xl font-bold leading-snug">{round.prompt}</p>
    </div>
  );

  if (pub.phase === "bluffing") {
    return (
      <div className="flex flex-col gap-4">
        {header}
        {priv?.isReader ? (
          <ReaderCard
            priv={priv}
            onReturn={(authorId) => send({ type: "returnBluff", playerId, authorId })}
          />
        ) : priv?.canBluff ? (
          <BluffForm priv={priv} onSubmit={(text) => send({ type: "bluff", playerId, text })} />
        ) : (
          <p className="text-white/70">Bitte warten …</p>
        )}
      </div>
    );
  }

  if (pub.phase === "guessing" && round.isEstimate) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        {priv?.isReader ? (
          <ReaderCard priv={priv} estimating />
        ) : priv?.canGuess ? (
          <EstimateForm
            key={round.number}
            unit={round.unit}
            mine={priv.myEstimate}
            onSubmit={(value) => send({ type: "estimate", playerId, value })}
          />
        ) : (
          <p className="text-white/70">Bitte warten …</p>
        )}
      </div>
    );
  }

  if (pub.phase === "guessing") {
    const options = round.options ?? [];
    return (
      <div className="flex flex-col gap-4">
        {header}
        {priv?.isReader && !round.isTrueFalse && <ReaderCard priv={priv} guessing />}
        {priv?.knewTruth && (
          <p className="rounded-2xl bg-emerald-500/20 p-3 text-emerald-50">
            Sie wussten die Antwort schon. In dieser Runde tippen Sie nicht mit.
          </p>
        )}
        {priv?.canGuess && <p className="text-white/70">Welche Antwort ist die richtige?</p>}
        <ul className={`grid gap-3 ${round.isTrueFalse ? "grid-cols-2" : ""}`}>
          {options.map((o, i) => {
            const own = priv?.ownOptionIds.includes(o.id);
            const mine = priv?.myVote === o.id;
            return (
              <li key={o.id}>
                <button
                  disabled={!priv?.canGuess || own}
                  onClick={() => send({ type: "guess", playerId, optionId: o.id })}
                  className={`w-full rounded-2xl p-4 text-left transition ${
                    round.isTrueFalse ? "py-8 text-center text-2xl font-bold" : "text-lg"
                  } ${
                    mine
                      ? "bg-amber-400 text-indigo-950"
                      : own
                        ? "cursor-not-allowed bg-white/5 text-white/40"
                        : priv?.isReader && !priv.canGuess
                          ? "bg-white/10"
                          : "bg-white/10 hover:bg-white/20 disabled:opacity-50"
                  }`}
                >
                  {!round.isTrueFalse && <span className="mr-2 font-black">{optionLetter(i)}</span>}
                  {o.text}
                  {own && <span className="ml-2 text-xs">(Ihre Antwort)</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {priv?.myVote && <p className="text-center text-white/60">Getippt! Sie können bis zum Ende noch wechseln.</p>}
      </div>
    );
  }

  if (pub.phase === "reveal" && round.isEstimate) {
    const mine = round.estimates?.find((e) => e.playerId === playerId);
    return (
      <div className="flex flex-col gap-4">
        {header}
        <p className="text-center text-white/70">👀 Schauen Sie auf den Spieltisch!</p>
        {round.truth && (
          <div className="rounded-2xl bg-emerald-500/25 p-4">
            <p className="text-lg font-semibold">✅ {round.truth.answer}</p>
            {mine && <p className="mt-1 text-sm text-white/80">Ihre Schätzung: {formatEstimate(mine.value, round.unit)}</p>}
            {mine?.winner && <p className="mt-1 text-sm font-semibold">Am nächsten dran! 🎉 Das gibt einen Punkt.</p>}
          </div>
        )}
      </div>
    );
  }

  if (pub.phase === "reveal") {
    const last = round.revealed[round.revealed.length - 1];
    const name = (id: string) => pub.players.find((p) => p.id === id)?.name ?? "?";
    return (
      <div className="flex flex-col gap-4">
        {header}
        <p className="text-center text-white/70">👀 Schauen Sie auf den Spieltisch!</p>
        {last && (
          <div className={`rounded-2xl p-4 ${last.isTruth ? "bg-emerald-500/25" : "bg-white/10"}`}>
            <p className="text-lg font-semibold">
              {last.isTruth && "✅ "}
              {last.text}
            </p>
            {!last.isTruth && <p className="text-sm text-white/70">Erfunden von {last.authors.map(name).join(" & ")}</p>}
            {last.voters.includes(playerId) && (
              <p className="mt-1 text-sm font-semibold">{last.isTruth ? "Richtig getippt! 🎉" : "Da sind Sie reingefallen. 🙈"}</p>
            )}
            {last.authors.includes(playerId) && last.voters.length > 0 && (
              <p className="mt-1 text-sm font-semibold">Ihr Bluff hat {last.voters.length} Person(en) überzeugt! 😎</p>
            )}
          </div>
        )}
      </div>
    );
  }

  // Punktestand und Finale
  const ranked = rankPlayers(pub.players, pub.scores);
  // Gleich viele Punkte = gleicher Platz.
  const myScore = pub.scores[playerId] ?? 0;
  const myRank = ranked.filter((p) => (pub.scores[p.id] ?? 0) > myScore).length + 1;
  return (
    <div className="flex flex-col gap-4">
      {pub.phase === "scores" && (
        <p className="text-center text-sm uppercase tracking-wide text-white/60">
          Punktestand nach Frage {round.number}
        </p>
      )}
      <p className="text-center text-xl font-bold">
        {pub.phase === "final" ? (myRank === 1 ? "🏆 Gewonnen!" : `Endstand: Platz ${myRank}`) : `Sie sind auf Platz ${myRank}`}
      </p>
      <Scoreboard players={pub.players} scores={pub.scores} result={round.result} highlightId={playerId} correctLabel={round.isEstimate ? "am nächsten dran" : undefined} />
    </div>
  );
}

function ReaderClock({
  running,
  paused,
  reads,
  onClock,
}: {
  running: boolean;
  paused: boolean;
  reads: string;
  onClock: (run: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-amber-400 p-4 text-indigo-950">
      <p className="text-2xl font-black">🎤 Sie sind Spielleiter!</p>
      <p>
        {running
          ? "Die Uhr läuft. Hat jemand etwas nicht verstanden? Dann halten Sie die Uhr an und lesen noch einmal vor."
          : `Lesen Sie ${reads} laut vor. ${paused ? "Die Uhr steht so lange." : "Die Uhr startet erst, wenn Sie tippen."}`}
      </p>
      <button
        onClick={() => onClock(!running)}
        className={`rounded-2xl px-5 py-3 text-lg font-bold ${running ? "bg-indigo-950/15" : "bg-indigo-950 text-white"}`}
      >
        {running ? "⏸ Uhr anhalten" : paused ? "▶ Uhr weiterlaufen lassen" : "▶ Vorgelesen, Uhr starten"}
      </button>
    </div>
  );
}

function ReaderCard({
  priv,
  guessing,
  estimating,
  onReturn,
}: {
  priv: PrivateState;
  guessing?: boolean;
  estimating?: boolean;
  onReturn?: (authorId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-indigo-500/30 p-4">
      <p className="text-sm text-white/80">
        {guessing
          ? "Sie kennen die Lösung und tippen in dieser Runde nicht."
          : estimating
            ? "Sie kennen die Lösung und schätzen in dieser Runde nicht mit."
            : "Sie kennen die Lösung, deshalb bluffen und tippen Sie in dieser Runde nicht."}
      </p>
      {priv.readerAnswer && (
        <details className="rounded-xl bg-black/30 p-3">
          <summary className="cursor-pointer text-sm text-white/70">Lösung (geheim halten!)</summary>
          <p className="mt-2 font-semibold">{priv.readerAnswer.answer}</p>
        </details>
      )}
      {!guessing && onReturn && (
        <div className="flex flex-col gap-2 rounded-xl bg-black/20 p-3">
          <p className="text-sm font-semibold">Eingegangene Bluffs</p>
          <p className="text-xs text-white/70">
            Ist ein Bluff völlig unsinnig, geben Sie ihn zurück. Der Spieler darf dann einmal nachbessern, solange die
            Zeit läuft.
          </p>
          {priv.readerBluffs.length === 0 ? (
            <p className="text-sm text-white/60">Noch keiner da …</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {priv.readerBluffs.map((b) => (
                <li key={b.authorId} className="flex items-center justify-between gap-2 rounded-lg bg-white/10 p-2">
                  <span>{b.text}</span>
                  {b.returnable ? (
                    <Button variant="secondary" className="shrink-0 px-3 py-1 text-xs" onClick={() => onReturn(b.authorId)}>
                      ↩︎ Zurückgeben
                    </Button>
                  ) : (
                    <span className="shrink-0 text-xs text-white/50">nachgebessert</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function EstimateForm({ unit, mine, onSubmit }: { unit?: string; mine: number | null; onSubmit: (value: number) => void }) {
  const [text, setText] = useState("");
  const value = parseEstimate(text);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (value === null) return;
        onSubmit(value);
        setText("");
      }}
    >
      {mine !== null && (
        <div className="rounded-2xl bg-white/10 p-4">
          <span className="text-sm text-white/60">Ihre Schätzung</span>
          <p className="text-2xl font-bold">{formatEstimate(mine, unit)}</p>
          <p className="mt-1 text-sm text-white/60">Sie können sie noch ändern, bis alle geschätzt haben.</p>
        </div>
      )}
      <label className="text-white/70" htmlFor="estimate">
        {mine === null ? "Was schätzen Sie?" : "Neue Schätzung:"}
      </label>
      <div className="flex items-center gap-3">
        <input
          id="estimate"
          value={text}
          onChange={(e) => setText(e.target.value)}
          inputMode="decimal"
          autoComplete="off"
          maxLength={20}
          autoFocus
          className="min-w-0 flex-1 rounded-2xl bg-white/10 px-4 py-3 text-2xl font-bold outline-none ring-amber-300 focus:ring-2"
        />
        <span className="text-white/80">{unit ?? "Jahreszahl"}</span>
      </div>
      {text.trim() !== "" && value === null && <p className="text-sm text-amber-200">Bitte nur eine Zahl eingeben.</p>}
      <Button type="submit" disabled={value === null}>
        {mine === null ? "Schätzung abgeben" : "Schätzung ändern"}
      </Button>
    </form>
  );
}

function BluffForm({ priv, onSubmit }: { priv: PrivateState; onSubmit: (text: string) => void }) {
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [checking, setChecking] = useState(false);
  /** Originaltext, falls die Rechtschreibprüfung etwas verbessert hat. */
  const [fix, setFix] = useState<{ original: string; corrected: string } | null>(null);
  const needsNew = priv.knewTruth && !priv.myBluff;
  const showForm = !priv.myBluff || editing;

  async function submit() {
    const original = text.trim();
    if (!original || checking) return;
    setChecking(true);
    const corrected = await correctSpelling(original);
    setChecking(false);
    onSubmit(corrected);
    setFix(corrected !== original ? { original, corrected } : null);
    setText("");
    setEditing(false);
  }

  return (
    <div className="flex flex-col gap-3">
      {needsNew && (
        <p className="rounded-2xl bg-emerald-500/20 p-3 text-emerald-50">
          Bravo, das ist die richtige Antwort! Dafür gibt es 2 Felder. Bitte reichen Sie jetzt einen Bluff nach. Tippen
          dürfen Sie in dieser Runde nicht.
        </p>
      )}
      {priv.mustRedo && (
        <p className="rounded-2xl bg-amber-500/25 p-3 text-amber-50">
          ↩︎ Der Spielleiter hat Ihren Bluff zurückgegeben, er passte nicht so recht zur Frage. Bitte schreiben Sie schnell
          einen neuen, solange die Zeit läuft.
        </p>
      )}
      {showForm ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label className="text-white/70" htmlFor="bluff">
            {needsNew ? "Ihr Bluff:" : "Erfinden Sie eine Antwort, die echt klingt:"}
          </label>
          <textarea
            id="bluff"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_BLUFF_LENGTH}
            rows={3}
            autoFocus
            disabled={checking}
            className="rounded-2xl bg-white/10 px-4 py-3 text-lg outline-none ring-amber-300 focus:ring-2"
          />
          {/^\S+$/.test(text.trim()) && text.trim().length > 2 && (
            <p className="text-sm text-amber-200">
              💡 Tipp: Mit Artikel klingt es echter, z. B. „Der …“, „Die …“ oder „Ein …“.
            </p>
          )}
          <Button type="submit" disabled={!text.trim() || checking}>
            {checking ? "Prüfe Rechtschreibung …" : "Abgeben"}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-2 rounded-2xl bg-white/10 p-4">
          <span className="text-sm text-white/60">Ihr Bluff</span>
          <p className="text-lg font-semibold">{priv.myBluff}</p>
          {fix && fix.corrected === priv.myBluff && (
            <p className="text-sm text-white/70">
              ✏️ Rechtschreibung verbessert.{" "}
              <button
                type="button"
                className="underline"
                onClick={() => {
                  onSubmit(fix.original);
                  setFix(null);
                }}
              >
                Original behalten: „{fix.original}“
              </button>
            </p>
          )}
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/60">Warten auf die anderen …</span>
            <Button variant="ghost" className="px-0 py-0 text-sm" onClick={() => setEditing(true)}>
              Ändern
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
