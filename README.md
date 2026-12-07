# Schach-Coach

Eine Trainings-App zum Schach lernen. Läuft im Browser, lässt sich auf Handy, Tablet und PC installieren und braucht keine KI. Der Rechenteil ist Stockfish im Browser, alle Aufgaben kommen aus der offenen Lichess-Datenbank (CC0).

## Stand

| Bereich | Stand |
|---|---|
| Puzzles mit Wertung (Glicko), Hinweise, Lösung, Erklärung | fertig |
| Puzzle Rush (3 Min., 5 Min., Survival) | fertig |
| Tagesrätsel mit Kalender und Serie | fertig |
| Eigenes Training nach Thema und Schwierigkeit, Verpasste Aufgaben | fertig |
| Analyse-Brett mit Stockfish | fertig (wird in Phase 6 ausgebaut) |
| Heute-Seite mit Tagesziel, Serie, XP, Stufe | fertig |
| Offline-Betrieb (installierbar, Aufgabenpakete vorladbar) | fertig |
| Lektionen und Kurse | Phase 2 |
| Eröffnungstrainer | Phase 3 |
| Partie-Import, Review, Schwächentraining | Phase 4 |
| Konten, Freunde, Liga | Phase 5 |
| Bots, Endspiele, Vision-Training | Phase 6 |

Der alte Coach mit Bildschirmfotos und Claude liegt unverändert in `legacy/` und ist nicht Teil der neuen App.

## Windows: schnellster Start

1. ZIP entpacken, z. B. nach `C:\Users\<name>\schach-coach`.
2. `start.bat` doppelklicken. Der Browser öffnet sich auf http://localhost:5173 (Chrome oder Edge).
3. Das Fenster offen lassen, solange du trainierst.

Dafür braucht es nur Node.js (https://nodejs.org, LTS), kein `npm install`.

## Entwickeln

```bash
npm install
npm run data        # lädt Lichess-Aufgaben und Eröffnungsnamen (einmalig, ca. 300 MB Download, einige Minuten)
npm run dev         # Entwicklungsserver
npm run build       # Produktionsbuild nach dist/
npm run preview     # gebauten Stand ansehen
```

In PowerShell `npm.cmd` statt `npm` benutzen, falls die Ausführungsrichtlinie `npm` blockiert.

## Tests

```bash
npm test                         # Unit-Tests (Logik, Wertung, Auswahl, Rush, Board, echte Stockfish-Engine)
node scripts/validate-puzzles.mjs   # prüft jede Aufgabe in public/data auf legale Züge
node tests-e2e/p0.mjs            # Browser: Navigation, Brett, Engine, Offline, Handy
node tests-e2e/p1.mjs            # Browser: Puzzles, Rush, Tagesrätsel, eigenes Training, Offline
```

## Daten und Lizenzen

- Aufgaben und Eröffnungsnamen: Lichess Open Database, CC0.
- Figuren: „cburnett“ von Colin M. L. Burnett (BSD-Lizenz).
- Engine: Stockfish (GPL).
