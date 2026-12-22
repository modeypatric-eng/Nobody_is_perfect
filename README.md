# Nobody is Perfect – Familien-Bluffspiel

Private Web-App für einen Bluff-Spieleabend im Familienkreis. Alle spielen auf ihrem Handy oder Tablet, ohne Installation und ohne Konto. Ein Showmaster (der Computer) führt durch den Abend.

„Nobody is Perfect“ ist ein Spiel von Ravensburger. Diese App bleibt privat und verwendet keine Originalkarten oder Markenelemente.

## Stand: Etappe 1 (Spielkern)

- Lobby mit freiem Namen (max. 20 Zeichen, pro Runde einmalig) und Tier-Icon passend zum Namen (neu würfeln, Galerie)
- Kompletter Spielablauf: Frage → Bluffen (90 s) → Tippen (45 s) → Nachprüfen → Auflösung → Punktestand → Finale
- Die Uhr beim Bluffen und Tippen startet erst, wenn der Showmaster fertig gesprochen hat (ohne Stimme sofort)
- „Frage wiederholen“ am Spieltisch hält die Uhr an, der Showmaster liest die Frage noch einmal vor, danach läuft die Restzeit weiter. Liest ein Mensch vor, startet ein zweiter Klick die Uhr wieder
- Alle Punkteregeln aus dem Konzept, inklusive „richtig gewusst“, zusammengelegter Bluffs, Vorleser-Regel und Stechfrage
- Vier Kategorien: Kuriositäten, Begriffe, Wahr oder falsch, Schätzfragen (Zitate sind auf Wunsch entfallen). Ein ganzes Spiel hat 16 Fragen, je vier pro Kategorie
- Schätzfragen: Alle tippen verdeckt eine Zahl, wer am nächsten dran ist, bekommt einen Punkt (bei gleichem Abstand alle Besten). Ein menschlicher Spielleiter schätzt nicht mit
- Vorlesen: der Showmaster (Computer) oder reihum ein Spielleiter (Mensch). Der Spieltisch zeigt groß, wer Spielleiter ist, und er startet und stoppt die Uhr auf seinem Handy
- Gerätestimme (Web Speech API) mit festen Sprüchen des Showmasters
- Vorlesen wahlweise durch den Showmaster oder reihum durch einen Menschen

## Stand: Etappe 2 (echte Handys)

- Spieltisch zeigt einen QR-Code; Einladung auch per Mail, Teilen oder Link kopieren
- Verbindung über Supabase Realtime Broadcast (öffentliche Kanäle, keine Tabellen): ein Kanal pro Tisch, ein privater Kanal pro Spieler
- Derselbe Link bringt einen Spieler nach Abbruch oder Neuladen mit Punktestand zurück (ID im Browser gespeichert)
- Live über Cloudflare Workers als statischer Export (`wrangler.jsonc`): Jede Änderung auf `main` geht automatisch online. `netlify.toml` gehört zur alten Netlify-Seite und fällt weg, sobald sie gelöscht ist

Ohne Netz zum Entwickeln: `NEXT_PUBLIC_TRANSPORT=lokal npm run dev` verbindet nur Tabs im selben Browser.

## Stand: Etappe 3 (Showmaster mit Stimme)

- Die Stimme des Showmasters wird am Spieltisch unter „Einstellungen“ gewählt: „Dr. Psycho“ (Standard) oder „Kalle“.
- Jeder Satz liegt als fertige Aufnahme in `public/stimme`. Beim Spielen wird nichts erzeugt, ElevenLabs ist dafür nicht nötig. Fehlt eine Aufnahme, spricht die Gerätestimme.
- Neue oder geänderte Sprüche und Fragen aufnehmen: `npx tsx scripts/stimme-aufnehmen.mts`. Das nimmt nur auf, was fehlt; `npm test` meldet fehlende Aufnahmen. Nur dafür gibt es die Supabase-Funktion `stimme` mit dem ElevenLabs-Schlüssel (Secret `ELEVENLABS_API_KEY` oder `ElevenLabs Key`).
- Zahlen werden zum Aufnehmen als Wörter ausgeschrieben (`scripts/aussprache.ts`).
- Alle Ansagen sind feste Sätze ohne Namen (`src/game/phrases.ts`); Namen stehen nur auf dem Bildschirm. Die Antworten zum Tippen liest er nicht vor, sie stehen nur auf dem Bildschirm. Die Sprüche kommen reihum (`src/lib/phrase-deck.ts`), auch über mehrere Abende.
- Weitere Stimmen: in `VOICES` in `src/lib/config.ts` eintragen und mit Kennung in `supabase/functions/stimme/index.ts`, dann aufnehmen.

## Intro

Nach „Spiel starten“ läuft am Spieltisch ein knapp 17 Sekunden langes Comic-Intro mit Jingle (`src/components/intro.tsx`, `src/app/intro.css`): Vorhang, alle Mitspieler mit Namen und Tier, die Kategorien, dann der Titel. Es lässt sich überspringen; das Spiel beginnt erst danach. Die Zeiten sind auf `public/musik/intro.mp3` abgestimmt, bei einem anderen Jingle müssen die Konstanten oben in `intro.tsx` angepasst werden.

## Musik

- Die Musik läuft nur am Spieltisch und nur, solange die Uhr läuft: erst das Thema der Kategorie, in den letzten 30 Sekunden der gemeinsame Countdown. Sein Schlusstreffer fällt genau auf null. Sind alle früher fertig, blendet die Musik aus.
- Begriffe: `begriffe.mp3`, Kuriositäten: `kurioses.mp3`, Wahr oder falsch und Schätzfragen: `tempo.mp3` (alle in `public/musik`, erzeugt mit Suno, Steuerung in `src/lib/music.ts`).
- Der Knopf „Musik an/aus“ oben am Spieltisch merkt sich die Wahl im Browser.
- Wird `countdown.mp3` ersetzt, muss `COUNTDOWN_HIT` (Stelle des Schlusstreffers in Sekunden) angepasst werden.

## Qualität der Antworten

- Regel für den Fragenpool: Richtige Antworten, die nur aus einem Begriff bestehen, immer mit passendem Artikel schreiben („Die Stelle …“, „Einen Laib Käse“). Beim Bluffen zeigt das Handy bei nur einem Wort einen Tipp, einen Artikel dazuzuschreiben.

- Rechtschreibung: Beim Abgeben prüft das Handy den Bluff kostenlos über die öffentliche LanguageTool-API (nur der Text, kein Name). Übernommen werden nur kleine Schreibfehler-Korrekturen; der Spieler kann sein Original behalten. Ist der Dienst nicht erreichbar, gilt der Originaltext.
- Liest ein Mensch vor, sieht er die eingegangenen Bluffs und kann Unsinn einmal zum Nachbessern zurückgeben, solange die Bluff-Zeit läuft.
- Beim Nachprüfen kann der Tisch Unsinn rauswerfen: Die Antwort verschwindet, Tipps darauf und Punkte dafür zählen nicht.

## Gedächtnis für Fragen

Der Spieltisch merkt sich im Browser (`localStorage`, `src/lib/asked.ts`), welche Fragen schon dran waren, auch über mehrere Spieltische und Abende. Neue Fragen kommen zuerst; ist eine Kategorie durch, kommen die am längsten zurückliegenden wieder. In der Lobby steht, wie viele Fragen noch neu sind, dort lässt sich das Gedächtnis zurücksetzen. Ein anderes Gerät oder ein anderer Browser als Spieltisch fängt bei null an.

## Ausprobieren

```bash
npm install
npm run dev
```

1. http://localhost:3000 öffnen und „Neuen Spieltisch öffnen“ klicken.
2. Den QR-Code mit drei Handys scannen (oder dreimal „Test-Spieler in neuem Tab“) und Namen eingeben.
3. Im Spieltisch-Tab „Spiel starten“. Für einen schnellen Test „Testmodus: An“ wählen: Dann reicht ein Spieler, das Spiel hat vier Fragen, und sie zählen nicht als gestellt.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/game` | Reine Spiellogik ohne Oberfläche: Ablauf (`engine.ts`), Ansichten ohne Geheimnisse (`views.ts`), Sprüche und Ansagen (`phrases.ts`, `narration.ts`), Textvergleich (`similarity.ts`), Fragen, Tiere |
| `src/transport` | Austauschbare Verbindung zwischen Spieltisch und Spielern: Supabase Realtime oder lokal `BroadcastChannel` |
| `src/components` | Spieltisch (`host-view.tsx`), Spieler-Ansicht (`player-view.tsx`), Bausteine |
| `src/lib` | IDs, Stimme, Musik, Fragen-Gedächtnis |

Der Spieltisch ist die einzige Instanz, die den vollständigen Spielstand kennt. Spieler bekommen nur, was sie sehen dürfen; die richtige Antwort ist vor der Auflösung nirgends markiert (siehe `secrecy.test.ts`).

## Tests

```bash
npm test
```
