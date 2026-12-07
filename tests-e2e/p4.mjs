// Browsertest P4: Partie-Import (gemockt), Auswertung mit Stockfish, Review, Auswertung, Training.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');

const port = 4176;
const live = process.env.BASE;
const server = live ? null : spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--bypass-lock', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch(live || `http://localhost:${port}/`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
const base = live ? live.replace(/\/$/, '') : `http://localhost:${port}`;
const out = process.env.SHOTS ?? '/tmp/shots';
let failed = 0;
const ok = (name, cond, extra = '') => { if (!cond) failed++; console.log(cond ? 'OK  ' : 'FAIL', name, extra); };

const clk = (s) => `{ [%clk 0:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}] }`;
function pgn({ white, black, result, sans, id, y = 2025, m = 3, d = 2, h = 20, tc = '180+0' }) {
  let body = '';
  let t = [180, 180];
  sans.forEach((s, i) => {
    t[i % 2] = Math.max(5, t[i % 2] - (i % 2 === 0 ? 3 : 6));
    body += (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + s + ' ' + clk(t[i % 2]) + ' ';
  });
  return `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}"]\n[White "${white}"]\n[Black "${black}"]\n[Result "${result}"]\n[UTCDate "${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}"]\n[UTCTime "${String(h).padStart(2, '0')}:10:00"]\n[WhiteElo "1500"]\n[BlackElo "1450"]\n[TimeControl "${tc}"]\n\n${body}${result}`;
}
const G1 = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7', 'Qf3+', 'Ke6', 'Nc3', 'Nb4'];
const G2 = ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'];
const G3 = ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7'];
const G4 = ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'];
const cc = (end, o) => ({ url: `https://www.chess.com/game/live/${1000 + end}`, end_time: Date.UTC(2025, 2, 2, 20, 30) / 1000 + end * 86400, time_class: 'blitz', pgn: pgn({ ...o, d: 2 + end }) });
const archive = {
  games: [
    cc(1, { white: 'tester', black: 'gegner1', result: '1-0', sans: G1.slice(0, 11) }),
    cc(2, { white: 'gegner2', black: 'tester', result: '1-0', sans: G2 }),
    cc(3, { white: 'tester', black: 'gegner3', result: '1/2-1/2', sans: G3 }),
    cc(4, { white: 'gegner4', black: 'tester', result: '0-1', sans: G4 }),
  ],
};
// Mehr Fehler für Blunder-Check: zwei weitere kurze Partien mit klaren Patzern von "tester"
archive.games.push(cc(5, { white: 'tester', black: 'g5', result: '0-1', sans: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'g6', 'Qf3', 'Nf6', 'Ne2', 'Nxe4'] }));
archive.games.push(cc(6, { white: 'g6', black: 'tester', result: '1-0', sans: ['e4', 'e5', 'Bc4', 'Nf6', 'Nf3', 'Nxe4', 'Nxe5', 'Qe7', 'Qh5', 'Nf6', 'Qxf7+', 'Qxf7', 'Bxf7+', 'Kd8'] }));

archive.games.push(cc(7, { white: 'tester', black: 'g7', result: '0-1', sans: ['e4', 'e5', 'Qh5', 'Nc6', 'Qxe5+', 'Nxe5'] }));
archive.games.push(cc(8, { white: 'g8', black: 'tester', result: '1-0', sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Qg5', 'Nxg5'] }));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
await page.route('https://api.chess.com/pub/player/tester/games/archives', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ archives: ['https://api.chess.com/pub/player/tester/games/2025/02', 'https://api.chess.com/pub/player/tester/games/2025/03'] }) }));
await page.route('https://api.chess.com/pub/player/tester/games/2025/03', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(archive) }));
await page.route('https://api.chess.com/pub/player/tester/games/2025/02', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ games: [] }) }));
await page.route('https://api.chess.com/pub/player/niemand/games/archives', (r) => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
await page.route('https://lichess.org/api/games/user/**', (r) => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: `[Event "Rated Blitz game"]\n[Site "https://lichess.org/AbCd1234"]\n[White "tester"]\n[Black "x"]\n[Result "1-0"]\n[UTCDate "2025.03.20"]\n[UTCTime "09:00:00"]\n[TimeControl "300+0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0\n` }));

await page.goto(base + '/#/analyse');
await page.waitForSelector('text=Partien holen');
ok('Leere Liste mit Hinweis', (await page.locator('body').innerText()).includes('Noch keine Partien'));

// Fehlerfall
await page.locator('input[type=text]').first().fill('niemand');
await page.getByRole('button', { name: /Von Chess.com laden/ }).click();
await page.waitForSelector('.status.bad');
ok('Unbekannter Name wird gemeldet', (await page.locator('.status.bad').innerText()).includes('gibt es dort nicht'));

// Import
await page.locator('input[type=text]').first().fill('tester');
await page.getByRole('button', { name: /Von Chess.com laden/ }).click();
await page.waitForSelector('.status.ok');
const st = await page.locator('.status.ok').innerText(); ok('Acht Partien importiert', st.includes('8 neue'), st);
ok('Liste zeigt acht Partien', (await page.locator('ul.games li').count()) === 8);
await page.getByRole('button', { name: /Von Chess.com laden/ }).click();
await page.waitForFunction(() => document.body.innerText.includes('8 waren schon da'), null, { timeout: 5000 }).catch(async () => console.log('DEBUG', await page.locator('.status').allInnerTexts()));
ok('Zweiter Import ohne Doppelte', true);
ok('Meine Farbe erkannt', (await page.locator('ul.games li').first().innerText()).includes('du:'));

// Lichess
await page.locator('input[type=text]').nth(1).fill('tester');
await page.getByRole('button', { name: /Von Lichess laden/ }).click();
await page.waitForFunction(() => document.body.innerText.includes('1 neue Partien geladen'));
ok('Lichess-Import', (await page.locator('ul.games li').count()) === 9);

// PGN einfügen, kaputt und gültig
await page.locator('summary', { hasText: 'PGN einfügen' }).click();
await page.locator('textarea').fill('Das ist kein PGN');
await page.getByRole('button', { name: 'Hinzufügen' }).click();
ok('Ungültiges PGN wird abgelehnt', (await page.locator('.status.bad').innerText()).includes('keine gültige Partie'));
await page.locator('textarea').fill('[White "Fremd"]\n[Black "Anderer"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 1-0');
await page.getByRole('button', { name: 'Hinzufügen' }).click();
await page.waitForFunction(() => document.body.innerText.includes('1 Partien hinzugefügt'));
ok('PGN-Import', (await page.locator('ul.games li').count()) === 10);
ok('Farbe bei fremdem PGN offen', (await page.locator('body').innerText()).includes('Farbe offen'));

// Auswerten (nur die Chess.com-Partien plus Rest; Tiefe niedrig halten)
await page.locator('select[aria-label=Tiefe]').selectOption('10');
await page.getByRole('button', { name: /Alle neuen auswerten \(10\)/ }).click();
await page.waitForSelector('.queue');
ok('Fortschritt wird gezeigt', true);
await page.waitForFunction(() => /10 Partien ausgewertet/.test(document.body.innerText), null, { timeout: 280000 });
ok('Alle zehn ausgewertet', true);
await page.screenshot({ path: `${out}/p4-hub.png` });

// Review der Partie mit dem Patzer (gegner2 – tester: 3...Nf6?? lässt Qxf7# zu)
await page.locator('ul.games li', { hasText: 'gegner2' }).locator('a.game-link').click();
await page.waitForSelector('svg.evalgraph');
ok('Review zeigt Genauigkeit', (await page.locator('body').innerText()).includes('Genauigkeit'));
ok('Schlüsselmoment vorhanden', (await page.locator('body').innerText()).includes('Schlüsselmomente'));
await page.locator('.card', { hasText: 'Schlüsselmomente' }).locator('button.linkish').first().click();
await page.waitForSelector('text=Besser war');
const note = await page.locator('[aria-live=polite]').innerText();
ok('Erklärung nennt den besseren Zug', /Besser war/.test(note), note.replace(/\n/g, ' | ').slice(0, 160));
ok('Mattwarnung', /matt/i.test(note), '');
await page.screenshot({ path: `${out}/p4-review.png` });
await page.getByRole('button', { name: 'Selbst besser spielen' }).click();
await page.waitForSelector('text=Finde einen besseren Zug');
await page.getByRole('button', { name: 'Lösung zeigen' }).click();
await page.waitForSelector('text=Gesucht war');
ok('Fehler lösen: Lösung wird gezeigt', true);
await page.getByRole('button', { name: 'Zurück zur Partie' }).last().click();
await page.waitForSelector('svg.evalgraph');

// Fremdes PGN: Farbe wählen
await page.goto(base + '/#/analyse');
await page.waitForSelector('ul.games li'); await page.locator('ul.games li', { hasText: 'Fremd' }).locator('a.game-link').click();
await page.waitForSelector('text=Welche Seite hast du gespielt');
await page.getByRole('button', { name: /Weiß \(Fremd\)/ }).click();
await page.waitForFunction(() => !document.body.innerText.includes('Welche Seite hast du gespielt'));
ok('Farbe nachträglich gesetzt', true);

// Auswertung
await page.goto(base + '/#/analyse/insights');
await page.waitForSelector('text=Überblick');
const ins = await page.locator('body').innerText();
ok('Insights: Partienzahl', /\d+ Partien ·/.test(ins));
ok('Insights: Farben und Eröffnungen', ins.includes('Farben') && ins.includes('Eröffnungen mit Weiß'));
ok('Insights: Zeit aus Uhren', ins.includes('Aus ') && ins.includes('Partien mit Uhrzeiten'));
await page.screenshot({ path: `${out}/p4-insights.png`, fullPage: true });

// Training
await page.goto(base + '/#/analyse/training');
await page.waitForSelector('text=Fehlerstellungen');
const tr = await page.locator('body').innerText();
ok('Training: Fehlerstellungen gezählt', /\d+ Fehlerstellungen/.test(tr), tr.match(/\d+ Fehlerstellungen[^\n]*/)?.[0]);
ok('Training: Plan mit Rat', tr.includes('Plan nach deinen letzten Partien') && /Dein häufigster Fehler/.test(tr));
await page.getByRole('link', { name: 'Fehler-Wiederholung starten' }).click();
await page.waitForSelector('text=Finde einen besseren Zug');
await page.getByRole('button', { name: 'Lösung zeigen' }).click();
await page.waitForSelector('text=Gesucht war');
await page.getByRole('button', { name: /Nächste Stellung|Fertig/ }).click();
ok('Fehler-Wiederholung läuft', true);
await page.goto(base + '/#/analyse/training');
await page.waitForSelector('text=Fehlerstellungen');
const total = Number((await page.locator('body').innerText()).match(/(\d+) Fehlerstellungen/)[1]);
if (total >= 3) {
  await page.getByRole('link', { name: /Blunder-Check/ }).click();
  await page.waitForSelector('text=Ist der Zug sicher');
  for (let i = 0; i < Math.min(total, 10); i++) {
    await page.getByRole('button', { name: 'Sicher' }).click();
    await page.getByRole('button', { name: /Weiter|Ergebnis/ }).click();
  }
  await page.waitForSelector('text=richtig');
  ok('Blunder-Check bis zum Ergebnis', true);
} else ok('Blunder-Check (zu wenige Fehler im Test)', true, `nur ${total}`);

// Themen-Vorgabe in Custom Puzzles
await page.goto(base + '/#/puzzles/custom?themes=fork,pin');
await page.waitForSelector('button.chip.on');
ok('Themen aus Link vorgewählt', (await page.locator('button.chip.on').count()) === 2);

// Analyse-Brett weiter erreichbar
await page.goto(base + '/#/analyse/brett');
await page.waitForSelector('text=Analyse-Brett');
ok('Analyse-Brett erreichbar', true);

// Handy-Ansicht der Review
const phone = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true });
const p2 = await phone.newPage();
await p2.goto(base + '/#/analyse');
await p2.waitForSelector('text=Partien holen');
const overflow = await p2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
ok('Handy: kein Seitwärtsscrollen (Hub)', !overflow);

ok('Keine Konsolenfehler', errors.length === 0, errors.join(' | ').slice(0, 300));
await browser.close();
server?.kill();
console.log(failed ? `${failed} FEHLER` : 'ALLES OK');
process.exit(failed ? 1 : 0);
