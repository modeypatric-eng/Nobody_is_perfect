"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browser } from "react-dom";
import { useSearchParams } from "next/navigation";
import { canJoin, createGame, minPlayers, reduce, restoreGame, validateName } from "@/game/engine";
import { narrate } from "@/game/narration";
import { PHRASES } from "@/game/phrases";
import { CATEGORY_LABELS, type Action, type GameState, type Player } from "@/game/types";
import { optionLetter, toPrivateState, toPublicState, type PublicRound, type PublicState } from "@/game/views";
import { formatEstimate } from "@/game/estimate";
import { CATEGORY_ORDER, QUESTIONS } from "@/game/questions";
import { forgetAsked, loadAsked, rememberAsked } from "@/lib/asked";
import { randomSeed } from "@/lib/ids";
import { duckMusic, loadMusicOn, playMusic, preloadMusic, saveMusicOn, stopMusic } from "@/lib/music";
import { createPhraseDeck } from "@/lib/phrase-deck";
import { VOICES, type VoiceId } from "@/lib/config";
import { loadVoice, saveVoice, speak, speechAvailable, stopSpeaking } from "@/lib/speech";
import { CLIENT_ACTIONS, createTransport, type Message, type RoomTransport } from "@/transport";
import { Intro } from "./intro";
import { InvitePanel } from "./invite";
import { Scoreboard, rankPlayers } from "./scoreboard";
import { Avatar, Button, CategoryBadge, Countdown, Loading, PlayerChip } from "./ui";

const storageKey = (roomId: string) => `bluffspiel:tisch:${roomId}`;

function loadState(roomId: string): GameState {
  try {
    const saved = localStorage.getItem(storageKey(roomId));
    if (saved) return restoreGame(JSON.parse(saved) as GameState);
  } catch {
    // Kaputter Speicherstand: neu beginnen.
  }
  return createGame(roomId, randomSeed());
}

function useHostGame(roomId: string) {
  const [state, setState] = useState<GameState>(() => loadState(roomId));
  const stateRef = useRef(state);
  const transportRef = useRef<RoomTransport | null>(null);

  const dispatch = useCallback((action: Action) => {
    setState((s) => {
      const next = reduce(s, action);
      stateRef.current = next;
      return next;
    });
  }, []);

  const broadcast = useCallback((s: GameState) => {
    const t = transportRef.current;
    if (!t) return;
    t.send({ from: "host", kind: "state", state: toPublicState(s) });
    for (const p of s.players) t.send({ from: "host", kind: "private", to: p.id, state: toPrivateState(s, p.id) });
  }, []);

  useEffect(() => {
    const t = createTransport(roomId, { role: "host" });
    transportRef.current = t;
    const unsubscribe = t.subscribe((m: Message) => {
      if (m.from !== "client") return;
      const s = stateRef.current;
      if (m.kind === "hello") {
        broadcast(s);
        return;
      }
      const { action, playerId } = m;
      if (action.playerId !== playerId) return;
      if (!(CLIENT_ACTIONS as readonly string[]).includes(action.type)) return;
      if (action.type === "join") {
        const error = !canJoin(s, playerId)
          ? "Das Spiel läuft schon. Neue Mitspieler können erst in der nächsten Runde dazukommen."
          : validateName(s, playerId, action.name);
        if (error) {
          t.send({ from: "host", kind: "error", to: playerId, message: error });
          return;
        }
      }
      // Es gilt immer die Uhrzeit des Spieltischs, Handys können falsch gehen.
      dispatch(action.type === "readerClock" ? { ...action, now: Date.now() } : action);
    });
    const offReady = t.onReady(() => broadcast(stateRef.current));
    return () => {
      offReady();
      unsubscribe();
      t.close();
      transportRef.current = null;
    };
  }, [roomId, broadcast, dispatch]);

  // Speichern (Wiederherstellen nach Neuladen) und an alle senden.
  useEffect(() => {
    stateRef.current = state;
    localStorage.setItem(storageKey(roomId), JSON.stringify(state));
    broadcast(state);
  }, [state, roomId, broadcast]);

  // Jede gestellte Frage merken, damit sie an späteren Abenden nicht gleich wiederkommt.
  // Im Testmodus nicht, sonst wären die Fragen für den Spieleabend verbraucht.
  const questionId = state.round?.questionId;
  const testMode = state.settings.testMode ?? false;
  useEffect(() => {
    if (questionId && !testMode) rememberAsked(questionId);
  }, [questionId, testMode]);

  // Uhr: Zeit abgelaufen oder alle fertig?
  useEffect(() => {
    const id = setInterval(() => dispatch({ type: "tick", now: Date.now() }), 500);
    return () => clearInterval(id);
  }, [dispatch]);

  return { state, dispatch };
}

export function HostView() {
  use(browser("Der Spieltisch hält den Spielstand im Browser."));
  const raum = useSearchParams().get("raum") ?? "";
  if (!/^[a-z0-9]{6,32}$/.test(raum)) return <Loading text="Dieser Spieltisch-Link ist ungültig." />;
  return <HostTable raum={raum} />;
}

function HostTable({ raum }: { raum: string }) {
  const { state, dispatch } = useHostGame(raum);
  const pub = useMemo(() => toPublicState(state), [state]);
  const [pickPhrase] = useState(() => createPhraseDeck(localStorage));
  const narration = useMemo(() => narrate(state, pickPhrase), [state, pickPhrase]);
  const [voiceOn, setVoiceOn] = useState(true);
  const [musicOn, setMusicOn] = useState(loadMusicOn);
  const [introOn, setIntroOn] = useState(false);
  const spokenKey = useRef<string | null>(null);
  const clockTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const roundNumber = state.round?.number ?? 0;
  const phase = state.phase;
  const startClock = useCallback(
    () => dispatch({ type: "startClock", round: roundNumber, phase, now: Date.now() }),
    [dispatch, roundNumber, phase],
  );
  // Liest ein Mensch vor, startet er die Uhr selbst, sobald er fertig ist.
  const humanReads = Boolean(state.round?.readerId);
  const afterAnnouncement = useCallback(() => {
    if (!humanReads) startClock();
  }, [humanReads, startClock]);
  /** Spricht und startet danach die Uhr. Bleibt die Stimme hängen, startet sie nach großzügiger Wartezeit trotzdem. */
  const announce = useCallback(
    (text: string) => {
      clearTimeout(clockTimer.current);
      clockTimer.current = setTimeout(afterAnnouncement, 15_000 + text.length * 100);
      duckMusic(true);
      void speak(text).then((finished) => {
        if (!finished) return;
        duckMusic(false);
        afterAnnouncement();
      });
    },
    [afterAnnouncement],
  );

  const { key: narrationKey, speech } = narration;
  useEffect(() => {
    if (!voiceOn) {
      afterAnnouncement();
      return;
    }
    if (spokenKey.current === narrationKey) return;
    spokenKey.current = narrationKey;
    announce(speech);
  }, [narrationKey, speech, voiceOn, announce, afterAnnouncement]);

  /** Hält die Uhr an und stellt die Frage noch einmal, auch bei ausgeschalteter Stimme. Danach läuft die Restzeit weiter. */
  const repeatQuestion = () => {
    dispatch({ type: "pauseClock", now: Date.now() });
    if (narration.repeat) announce(narration.repeat);
  };

  // Musik läuft genau so lange wie die Uhr beim Bluffen und Tippen.
  useEffect(() => {
    if (musicOn) preloadMusic();
  }, [musicOn]);
  const category = pub.round?.category;
  const deadline = state.round?.deadline ?? null;
  const { bluffSeconds, guessSeconds } = state.settings;
  useEffect(() => {
    if (!musicOn || !category || deadline === null) return;
    if (phase !== "bluffing" && phase !== "guessing") return;
    void playMusic(category, phase === "bluffing" ? bluffSeconds : guessSeconds, deadline);
    return stopMusic;
  }, [musicOn, category, phase, deadline, bluffSeconds, guessSeconds]);

  const now = () => Date.now();
  const advance = () => dispatch({ type: "advance", now: now() });
  const startGame = () => {
    setIntroOn(false);
    dispatch({ type: "start", now: now(), asked: loadAsked() });
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-black tracking-tight">
          <span className="text-amber-300">Nobody</span> is Perfect
          <span className="ml-3 text-sm font-normal text-white/50">Spieltisch</span>
        </h1>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              saveMusicOn(!musicOn);
              setMusicOn(!musicOn);
            }}
            className="text-sm"
          >
            {musicOn ? "🎵 Musik an" : "🎵 Musik aus"}
          </Button>
          {speechAvailable() && (
            <Button
              variant="secondary"
              onClick={() => {
                if (voiceOn) {
                  stopSpeaking();
                  duckMusic(false);
                }
                setVoiceOn(!voiceOn);
              }}
              className="text-sm"
            >
              {voiceOn ? "🔊 Stimme an" : "🔇 Stimme aus"}
            </Button>
          )}
        </div>
      </header>

      {narration.showmaster && (
        <div className="flex items-start gap-3 rounded-3xl bg-gradient-to-r from-fuchsia-600/40 to-indigo-600/40 p-4">
          <span className="text-3xl" aria-hidden>
            🎤
          </span>
          <p className="text-lg italic text-white/90">{narration.showmaster}</p>
          {voiceOn && !narration.repeat && (
            <button
              className="ml-auto text-sm text-white/50 hover:text-white"
              onClick={() => announce(narration.speech)}
              title="Noch einmal sprechen"
            >
              ↻
            </button>
          )}
        </div>
      )}

      {pub.phase === "lobby" && <Lobby state={state} dispatch={dispatch} onStart={() => setIntroOn(true)} />}
      {introOn && <Intro players={state.players} sound={musicOn} onDone={startGame} />}
      {pub.round && pub.phase !== "lobby" && (
        <RoundView pub={pub} state={state} dispatch={dispatch} onAdvance={advance} onRepeat={repeatQuestion} onResume={startClock} />
      )}
    </div>
  );
}

function Lobby({ state, dispatch, onStart }: { state: GameState; dispatch: (a: Action) => void; onStart: () => void }) {
  const link = `${window.location.origin}/spiel?raum=${state.roomId}`;
  const { readerMode, perCategory, testMode = false } = state.settings;
  const needed = minPlayers(state.settings);
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6 md:col-span-2">
        <h2 className="text-xl font-bold">Mitspieler einladen</h2>
        <InvitePanel link={link} />
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6">
        <h2 className="text-xl font-bold">
          Am Tisch <span className="text-white/50">({state.players.length})</span>
        </h2>
        {state.players.length === 0 && <p className="text-white/50">Noch niemand da.</p>}
        <ul className="flex flex-col gap-2">
          {state.players.map((p) => (
            <li key={p.id} className="flex items-center gap-3">
              <Avatar emoji={p.avatar} size="sm" />
              <span className="flex-1 font-semibold">{p.name}</span>
              <button
                className="text-sm text-white/40 hover:text-rose-300"
                onClick={() => dispatch({ type: "remove", playerId: p.id })}
              >
                entfernen
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6">
        <h2 className="text-xl font-bold">Einstellungen</h2>
        <div className="flex flex-wrap gap-6">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm text-white/60">Wer liest die Fragen vor?</legend>
            <div className="flex gap-2">
              <Toggle active={readerMode === "computer"} onClick={() => dispatch({ type: "settings", settings: { readerMode: "computer" } })}>
                Showmaster (Computer)
              </Toggle>
              <Toggle active={readerMode === "mensch"} onClick={() => dispatch({ type: "settings", settings: { readerMode: "mensch" } })}>
                Spielleiter (Mensch, reihum)
              </Toggle>
            </div>
          </fieldset>
          {speechAvailable() && <VoicePicker />}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm text-white/60">Spiellänge</legend>
            <div className="flex gap-2">
              <Toggle active={perCategory === 1} onClick={() => dispatch({ type: "settings", settings: { perCategory: 1 } })}>
                Kurz ({CATEGORY_ORDER.length} Fragen)
              </Toggle>
              <Toggle active={perCategory === 4} onClick={() => dispatch({ type: "settings", settings: { perCategory: 4 } })}>
                Ganz ({4 * CATEGORY_ORDER.length} Fragen)
              </Toggle>
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm text-white/60">Testmodus</legend>
            <div className="flex gap-2">
              <Toggle active={!testMode} onClick={() => dispatch({ type: "settings", settings: { testMode: false } })}>
                Aus
              </Toggle>
              <Toggle active={testMode} onClick={() => dispatch({ type: "settings", settings: { testMode: true, perCategory: 1 } })}>
                An (ab 1 Spieler)
              </Toggle>
            </div>
          </fieldset>
        </div>
        {testMode && (
          <p className="text-sm text-white/60">Die Fragen im Testmodus zählen nicht als gestellt und können am Spieleabend wiederkommen.</p>
        )}
        <QuestionMemory />
        <div className="flex items-center gap-4">
          <Button
            disabled={state.players.length < needed}
            onClick={onStart}
            className="text-lg"
          >
            Spiel starten
          </Button>
          {state.players.length < needed && (
            <span className="text-white/60">Es braucht mindestens {needed === 1 ? "einen" : needed} Mitspieler.</span>
          )}
        </div>
      </section>
    </div>
  );
}

/** Ein Spruch aus dem Spiel, damit die Probe keine zusätzliche Aufnahme braucht. */
const VOICE_SAMPLE = PHRASES.greeting[PHRASES.greeting.length - 1];

/** Wählt die Stimme des Showmasters und spielt sie gleich zur Probe. */
function VoicePicker() {
  const [voice, setVoice] = useState(loadVoice);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm text-white/60">Stimme des Showmasters</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(VOICES) as VoiceId[]).map((id) => (
          <Toggle
            key={id}
            active={voice === id}
            onClick={() => {
              saveVoice(id);
              setVoice(id);
              void speak(VOICE_SAMPLE);
            }}
          >
            {VOICES[id]}
          </Toggle>
        ))}
      </div>
    </fieldset>
  );
}

/** Zeigt, wie viele Fragen noch neu sind, und löscht das Gedächtnis erst nach Rückfrage. */
function QuestionMemory() {
  const [asked, setAsked] = useState(() => loadAsked().length);
  const [confirming, setConfirming] = useState(false);
  const fresh = QUESTIONS.length - asked;
  const linkStyle = "underline underline-offset-2 hover:text-white";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/60">
      <span>
        {fresh > 0
          ? `${fresh} von ${QUESTIONS.length} Fragen waren hier noch nicht dran.`
          : "Alle Fragen waren schon dran. Jetzt kommen die ältesten zuerst wieder."}
      </span>
      {asked > 0 && !confirming && (
        <button className={linkStyle} onClick={() => setConfirming(true)}>
          Zurücksetzen
        </button>
      )}
      {confirming && (
        <span className="flex gap-4">
          <button
            className={linkStyle}
            onClick={() => {
              forgetAsked();
              setAsked(0);
              setConfirming(false);
            }}
          >
            Ja, alle wieder als neu zählen
          </button>
          <button className={linkStyle} onClick={() => setConfirming(false)}>
            Abbrechen
          </button>
        </span>
      )}
    </div>
  );
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
        active ? "bg-amber-400 text-indigo-950" : "bg-white/10 text-white/80 hover:bg-white/20"
      }`}
    >
      {children}
    </button>
  );
}

function RoundView({
  pub,
  state,
  dispatch,
  onAdvance,
  onRepeat,
  onResume,
}: {
  pub: PublicState;
  state: GameState;
  dispatch: (a: Action) => void;
  onAdvance: () => void;
  onRepeat: () => void;
  onResume: () => void;
}) {
  const round = pub.round!;
  const players = pub.players;
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? "?";
  const reader = round.readerId ? players.find((p) => p.id === round.readerId) : null;
  const category = round.subtitle ? `${CATEGORY_LABELS[round.category]} · ${round.subtitle}` : CATEGORY_LABELS[round.category];
  const roundLabel = round.isTiebreak ? "Stechfrage" : `Frage ${round.number} von ${pub.totalRounds}`;

  // Liest ein Mensch vor, hält der Knopf nur die Uhr an, bis er fertig ist.
  const paused = state.round?.remainingMs !== undefined;
  const showRepeat = pub.phase === "bluffing" || pub.phase === "guessing";

  if (pub.phase === "final") return <Final pub={pub} dispatch={dispatch} />;

  return (
    <div className="flex flex-col gap-6">
      {reader && showRepeat && (
        <section className="flex items-center gap-5 rounded-3xl bg-amber-400 p-5 text-indigo-950">
          <Avatar emoji={reader.avatar} size="lg" />
          <div>
            <p className="text-3xl font-black md:text-4xl">{reader.name} ist Spielleiter</p>
            <p className="mt-1 text-lg">
              {pub.phase === "guessing" && round.options && !round.isTrueFalse ? "Liest jetzt alle Antworten vor" : "Liest die Frage vor"} und startet
              dann auf dem eigenen Handy die Uhr.
              {round.isTrueFalse ? " Tippt danach selbst mit." : " Spielt in dieser Runde nicht mit."}
            </p>
          </div>
        </section>
      )}
      <section className="rounded-3xl bg-white/5 p-6">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <span className="text-sm text-white/60">{roundLabel}</span>
          <CategoryBadge label={category} />
          <span className="ml-auto">
            {(pub.phase === "bluffing" || pub.phase === "guessing") && <Countdown deadline={round.deadline} remainingMs={round.remainingMs} waiting={round.readerId ? "Erst wird vorgelesen" : undefined} />}
          </span>
        </div>
        <p className="text-3xl font-bold leading-snug md:text-4xl">{round.prompt}</p>
        {showRepeat && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {reader && round.deadline === null ? (
              <Button variant="secondary" onClick={onResume}>{paused ? "▶ Uhr weiterlaufen lassen" : "▶ Vorgelesen, Uhr starten"}</Button>
            ) : (
              <Button variant="secondary" onClick={onRepeat}>
                {reader ? "⏸ Uhr anhalten" : "🔁 Frage wiederholen"}
              </Button>
            )}
            {paused && (
              <span className="text-sm text-white/60">
                {reader ? "Die Uhr ist angehalten." : "Die Uhr ist angehalten und läuft gleich mit der Restzeit weiter."}
              </span>
            )}
          </div>
        )}
      </section>

      {pub.phase === "bluffing" && (
        <section className="flex flex-col gap-4">
          <p className="text-white/70">Alle schreiben jetzt auf ihrem Gerät eine erfundene Antwort.</p>
          <div className="flex flex-wrap gap-2">
            {round.bluffers.map((id) => (
              <PlayerChip key={id} player={players.find((p) => p.id === id)!} done={round.bluffedIds.includes(id)} />
            ))}
          </div>
          <div>
            <Button variant="secondary" onClick={onAdvance}>
              Bluffzeit beenden
            </Button>
          </div>
        </section>
      )}

      {pub.phase === "guessing" && (round.options || round.isEstimate) && (
        <section className="flex flex-col gap-4">
          {round.isEstimate && <p className="text-white/70">Alle tippen jetzt auf ihrem Gerät eine Zahl. Wer am nächsten dran ist, bekommt einen Punkt.</p>}
          <ol className="grid gap-3 md:grid-cols-2">
            {round.options?.map((o, i) => (
              <li key={o.id} className="flex gap-3 rounded-2xl bg-white/10 p-4 text-xl">
                <span className="font-black text-amber-300">{optionLetter(i)}</span>
                <span>{o.text}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            {round.guessers.map((id) => (
              <PlayerChip key={id} player={players.find((p) => p.id === id)!} done={round.votedIds.includes(id)} />
            ))}
          </div>
          <div>
            <Button variant="secondary" onClick={onAdvance}>
              Tippzeit beenden
            </Button>
          </div>
        </section>
      )}

      {pub.phase === "reveal" && round.revealStep === -1 && (
        <MergePanel state={state} dispatch={dispatch} onDone={onAdvance} />
      )}

      {pub.phase === "reveal" && round.isEstimate && <EstimateReveal round={round} players={players} onAdvance={onAdvance} />}

      {pub.phase === "reveal" && !round.isEstimate && round.revealStep >= 0 && (
        <section className="flex flex-col gap-4">
          {round.revealed.map((item, i) => {
            const current = i === round.revealed.length - 1;
            return (
              <div
                key={item.id}
                className={`rounded-2xl p-5 transition ${
                  item.isTruth
                    ? "bg-emerald-500/25 ring-2 ring-emerald-300"
                    : current
                      ? "bg-white/15 ring-2 ring-amber-300"
                      : "bg-white/5 opacity-70"
                }`}
              >
                <p className="text-2xl font-semibold">
                  {item.isTruth && "✅ "}
                  {item.text}
                </p>
                {!item.isTruth && (
                  <p className="mt-2 text-white/80">
                    Erfunden von <b>{item.authors.map(name).join(" & ")}</b>
                    {" · "}
                    {item.voters.length ? (
                      <>
                        reingefallen: <b>{item.voters.map(name).join(", ")}</b> (+{3 * item.voters.length} je Urheber)
                      </>
                    ) : (
                      "niemand reingefallen"
                    )}
                  </p>
                )}
                {item.isTruth && (
                  <div className="mt-2 text-white/80">
                    {round.isTrueFalse && round.truth && <p className="mb-1">{round.truth.answer}</p>}
                    <p>
                      Richtig getippt: <b>{item.voters.length ? item.voters.map(name).join(", ") : "niemand"}</b>
                    </p>
                    {round.truth && (
                      <a
                        href={round.truth.source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-sm text-emerald-200 underline"
                      >
                        Quelle: {round.truth.source.label}
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div>
            <Button onClick={onAdvance}>
              {round.revealStep < round.revealTotal - 1
                ? round.revealStep === round.revealTotal - 2
                  ? "Die Wahrheit aufdecken"
                  : "Nächste Antwort"
                : "Gleich kommt der Punktestand … jetzt zeigen"}
            </Button>
          </div>
        </section>
      )}

      {pub.phase === "scores" && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-bold">Punktestand</h2>
          <Scoreboard players={players} scores={pub.scores} result={round.result} correctLabel={round.isEstimate ? "am nächsten dran" : undefined} />
          <div>
            <Button onClick={onAdvance}>Weiter</Button>
          </div>
        </section>
      )}
    </div>
  );
}

function EstimateReveal({ round, players, onAdvance }: { round: PublicRound; players: Player[]; onAdvance: () => void }) {
  const estimates = round.estimates ?? [];
  return (
    <section className="flex flex-col gap-4">
      {round.truth && (
        <div className="rounded-2xl bg-emerald-500/25 p-5 ring-2 ring-emerald-300">
          <p className="text-3xl font-semibold">✅ {round.truth.answer}</p>
          <a
            href={round.truth.source.url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block text-sm text-emerald-200 underline"
          >
            Quelle: {round.truth.source.label}
          </a>
        </div>
      )}
      {estimates.length === 0 && <p className="text-white/70">Niemand hat geschätzt.</p>}
      <ol className="flex flex-col gap-2">
        {estimates.map((e) => {
          const player = players.find((p) => p.id === e.playerId);
          if (!player) return null;
          return (
            <li
              key={e.playerId}
              className={`flex items-center gap-3 rounded-2xl p-3 ${e.winner ? "bg-amber-400/20 ring-2 ring-amber-300" : "bg-white/5"}`}
            >
              <Avatar emoji={player.avatar} size="sm" />
              <span className="flex-1 font-semibold">
                {player.name}
                {e.winner && <span className="ml-2 text-sm text-amber-200">am nächsten dran, +1</span>}
              </span>
              <span className="text-xl font-bold tabular-nums">{formatEstimate(e.value, round.unit)}</span>
            </li>
          );
        })}
      </ol>
      <div>
        <Button onClick={onAdvance}>Gleich kommt der Punktestand … jetzt zeigen</Button>
      </div>
    </section>
  );
}

function MergePanel({ state, dispatch, onDone }: { state: GameState; dispatch: (a: Action) => void; onDone: () => void }) {
  const options = state.round?.options ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const [rejectMode, setRejectMode] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const indexOf = (id: string) => options.findIndex((o) => o.id === id);
  const rejected = state.round?.rejected ?? [];
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6">
      <h2 className="text-xl font-bold">Nachprüfen</h2>
      <p className="text-white/70">
        Bedeuten zwei Antworten dasselbe? Tippen Sie erst die eine, dann die andere an, um sie zusammenzulegen. Die
        Urheber teilen sich dann die Punkte. Welche Antwort stimmt, verrät dieser Schritt nicht.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={rejectMode ? "primary" : "secondary"}
          className="px-3 py-2 text-sm"
          onClick={() => {
            setRejectMode(!rejectMode);
            setSelected(null);
            setNotice(null);
          }}
        >
          {rejectMode ? "Fertig mit Rauswerfen" : "🗑️ Unsinn rauswerfen"}
        </Button>
        {rejectMode && (
          <span className="text-sm text-white/70">
            Tippen Sie eine völlig unsinnige Antwort an. Sie fliegt raus, Punkte gibt es dafür keine.
          </span>
        )}
      </div>
      {notice && <p className="rounded-2xl bg-indigo-500/30 p-3 text-indigo-50">🎙️ {notice}</p>}
      <ul className="grid gap-2 md:grid-cols-2">
        {options.map((o) => (
          <li key={o.id}>
            <button
              onClick={() => {
                if (rejectMode) {
                  if (o.isTruth) {
                    setNotice("Oh nein, die bleibt schön drin! Warum, sehen Sie gleich.");
                  } else {
                    dispatch({ type: "reject", optionId: o.id });
                    setNotice(PHRASES.rejected[rejected.length % PHRASES.rejected.length]);
                  }
                  return;
                }
                if (!selected) setSelected(o.id);
                else if (selected === o.id) setSelected(null);
                else {
                  dispatch({ type: "merge", sourceId: selected, targetId: o.id });
                  setSelected(null);
                }
              }}
              className={`w-full rounded-2xl p-4 text-left text-lg transition ${
                selected === o.id
                  ? "bg-amber-400 text-indigo-950"
                  : rejectMode
                    ? "bg-white/10 hover:bg-rose-500/40"
                    : "bg-white/10 hover:bg-white/20"
              }`}
            >
              <span className="mr-2 font-black">{optionLetter(indexOf(o.id))}</span>
              {o.text}
            </button>
          </li>
        ))}
      </ul>
      {selected && <p className="text-amber-200">Jetzt die Antwort antippen, die dasselbe bedeutet.</p>}
      {rejected.length > 0 && (
        <p className="text-sm text-white/60">Rausgeworfen: {rejected.map((r) => `„${r.text}“`).join(", ")}</p>
      )}
      <div>
        <Button onClick={onDone}>Auflösen</Button>
      </div>
    </section>
  );
}

function Final({ pub, dispatch }: { pub: PublicState; dispatch: (a: Action) => void }) {
  const ranked = rankPlayers(pub.players, pub.scores);
  const top = ranked.filter((p) => (pub.scores[p.id] ?? 0) === (pub.scores[ranked[0]?.id] ?? 0));
  return (
    <section className="flex flex-col items-center gap-6 text-center">
      <div className="text-7xl">🏆</div>
      <div className="flex flex-wrap justify-center gap-6">
        {top.map((p) => (
          <div key={p.id} className="flex flex-col items-center gap-2">
            <Avatar emoji={p.avatar} size="xl" />
            <span className="text-2xl font-black text-amber-300">{p.name}</span>
          </div>
        ))}
      </div>
      <div className="w-full max-w-xl text-left">
        <Scoreboard players={pub.players} scores={pub.scores} />
      </div>
      <Button onClick={() => dispatch({ type: "restart" })}>Neues Spiel mit denselben Leuten</Button>
    </section>
  );
}
