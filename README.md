# Nobody is Perfect – Familien-Bluffspiel

Private Web-App für einen Bluff-Spieleabend im Familienkreis. Alle spielen auf ihrem Handy oder Tablet, ohne Installation und ohne Konto. Eine Showmasterin (der Computer) führt durch den Abend.

„Nobody is Perfect“ ist ein Spiel von Ravensburger. Diese App bleibt privat und verwendet keine Originalkarten oder Markenelemente.

## Stand: Etappe 1 (Spielkern)

- Lobby mit freiem Namen (max. 20 Zeichen, pro Runde einmalig) und Tier-Icon passend zum Namen (neu würfeln, Galerie)
- Kompletter Spielablauf: Frage → Bluffen (90 s) → Tippen (45 s) → Nachprüfen → Auflösung → Punktestand → Finale
- Alle Punkteregeln aus dem Konzept, inklusive „richtig gewusst“, zusammengelegter Bluffs, Vorleser-Regel und Stechfrage
- 10 Probefragen aus dem Konzept plus 3 Wahr/Falsch-Testkarten
- Gerätestimme (Web Speech API) mit festen Sprüchen der Showmasterin
- Vorlesen wahlweise durch die Showmasterin oder reihum durch einen Menschen

In Etappe 1 laufen Spieltisch und Spieler als **Tabs im selben Browser**. Echte Handys über Link und QR-Code kommen in Etappe 2 (Supabase Realtime).

## Ausprobieren

```bash
npm install
npm run dev
```

1. http://localhost:3000 öffnen und „Neuen Spieltisch öffnen“ klicken.
2. Dreimal „Spieler-Tab öffnen“ klicken und in jedem Tab einen Namen eingeben.
3. Im Spieltisch-Tab „Spiel starten“. Für einen schnellen Test „Kurz (4 Fragen)“ wählen.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/game` | Reine Spiellogik ohne Oberfläche: Ablauf (`engine.ts`), Ansichten ohne Geheimnisse (`views.ts`), Sprüche und Ansagen (`phrases.ts`, `narration.ts`), Textvergleich (`similarity.ts`), Fragen, Tiere |
| `src/transport` | Austauschbare Verbindung zwischen Spieltisch und Spielern. Etappe 1: `BroadcastChannel` |
| `src/components` | Spieltisch (`host-view.tsx`), Spieler-Ansicht (`player-view.tsx`), Bausteine |
| `src/lib` | IDs, Gerätestimme |

Der Spieltisch ist die einzige Instanz, die den vollständigen Spielstand kennt. Spieler bekommen nur, was sie sehen dürfen; die richtige Antwort ist vor der Auflösung nirgends markiert (siehe `secrecy.test.ts`).

## Tests

```bash
npm test
```
