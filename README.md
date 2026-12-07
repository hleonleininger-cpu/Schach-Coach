# Schach-Coach

Trainings-App für Schach. Sie läuft im Browser, lässt sich auf iPhone, iPad, Android, Mac und PC installieren und kommt ohne KI aus. Gerechnet wird mit Stockfish direkt im Browser. Alle Aufgaben stammen aus der offenen Lichess-Datenbank (CC0), Lektionen, Texte und Programmcode sind selbst geschrieben.

Live: https://schach-coach-henna.vercel.app

## Was drin ist

| Bereich | Inhalt |
|---|---|
| Heute | Tagesprogramm, Serie, XP, Stufenpfad mit Meilensteinen, Einstufungstest |
| Puzzles | Aufgaben mit Wertung, Puzzle Rush (3 Min., 5 Min., Survival), Tagesrätsel, eigenes Training nach Thema, verpasste Aufgaben, Hinweise und Erklärung |
| Lernen | 45 Lektionen in 6 Kursen (Grundlagen, Mattbilder, Taktik, Eröffnung, Strategie, Endspiele), Inhalte mit Stockfish geprüft |
| Eröffnungen | Starter-Repertoires, Linien üben, Wiederholkarten nach SM-2, PGN-Import, eigene Repertoires |
| Üben | 20 Bots (250 bis 2800) mit Vorgabe, Hinweis und Zugrücknahme, 17 Endspiele gegen Stockfish, Brett-Sicht (Koordinaten, Feldfarben, Springerwege, Blindschach) |
| Analyse | Partien von Chess.com und Lichess oder per PGN holen, mit Stockfish auswerten, Insights, Fehlerkarten, Blunder-Check, Wochenplan, Analyse-Brett mit Varianten, Pfeilen, Tablebase |
| Freunde | Konto mit Einladungscode, Cloud-Abgleich, Freundesliste, Wochenliga, Puzzle-Duelle |
| Einstellungen | Design, acht Brettfarben, Figurenkontrast, Töne, Animationen, Sicherung und Wiederherstellung |

Nicht enthalten, weil sie echte Mitspieler brauchen: Partien gegen Menschen, Clubs, Turniere, Foren, Varianten, Übertragungen. Es gibt keine Hilfe in laufenden Partien gegen Menschen.

## Weitergeben

Der Link genügt. Auf der Seite „Installieren“ (Einstellungen, App installieren) stehen die Schritte für iPhone, iPad, Android und PC samt QR-Code. Für ein Konto braucht es einen Einladungscode. Neue Codes legt man in der Tabelle `chess_codes` an.

Auf dem iPhone und iPad gilt: Erst über Safari „Teilen“, „Zum Home-Bildschirm“, dann die App über das Symbol starten. Safari löscht sonst die Daten von Webseiten, die eine Woche nicht besucht wurden.

## Windows ohne Internet

1. ZIP entpacken, zum Beispiel nach `C:\Users\<name>\schach-coach`.
2. `start.bat` doppelklicken. Der Browser öffnet http://localhost:5173 (Chrome oder Edge).
3. Das Fenster offen lassen, solange du trainierst.

Voraussetzung ist Node.js (https://nodejs.org, LTS). Ein `npm install` braucht es nicht.

## Entwickeln

```bash
npm install
node scripts/data.mjs   # lädt die Lichess-Daten (ca. 300 MB) und baut die Aufgabenpakete
npm run dev
```

| Befehl | Zweck |
|---|---|
| `npm test` | Unit-Tests (Vitest, teils mit echtem Stockfish) |
| `npm run typecheck` | TypeScript prüfen |
| `npm run build` | Produktions-Build nach `dist/` |
| `node tests-e2e/pN.mjs` | Browsertests mit Playwright (nach `npm run build`), `BASE=<url>` prüft eine veröffentlichte Seite |

Aufbau: `core/` reine Logik ohne Oberfläche, `app/` Oberfläche (Preact), `content/` Lektionen, Repertoires, Endspiele, `scripts/` Datenpipeline, `legacy/` der frühere Coach mit Bildschirmfotos und Claude (nicht Teil der App).

Stack: Vite, TypeScript, Preact, Dexie (IndexedDB), chess.js, Stockfish 19 lite im Web Worker, Supabase für Konten und Abgleich, Vercel zum Ausliefern.

## Bekannte Grenzen

- 45 Lektionen statt der angestrebten rund 60, 17 Endspiele.
- Der Import von Chess.com und Lichess ist nur gegen nachgebaute Antworten getestet, nicht gegen die echten Server.
- Ausgewertete Partien und Fehlerkarten liegen nur auf dem Gerät, nicht in der Cloud. Wertung, Serie, XP, Lektionen, Eröffnungskarten und Einstellungen werden abgeglichen.
- Die Schutzfunktion gegen geleakte Passwörter ist im Supabase-Projekt ausgeschaltet (im kostenlosen Tarif nicht verfügbar).
- Echte Geräte mit iOS und Safari wurden nicht getestet, nur Chromium mit Handy- und iPad-Maßen.
- Die Bot-Stärke ist geschätzt. Stockfish mit `UCI_Elo` weicht je nach Gerät und Bedenkzeit von echten Wertungen ab.

## Lizenzen

Figuren: „cburnett“ von Colin M. L. Burnett (BSD). Aufgaben und Eröffnungen: Lichess, CC0. Stockfish: GPL. Der restliche Code gehört dem Projekt.
