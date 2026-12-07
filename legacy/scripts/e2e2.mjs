// Browser-Test für Partie, Berichte und Taktik. Claude-API und Lichess sind gemockt, Stockfish ist echt.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');

const SHOTS = process.argv[2] ?? '.';
const port = 5198;
const server = spawn('node', ['scripts/serve.mjs', '--root=dist-legacy'], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
const apiCalls = [];
let failed = 0;
const check = (cond, msg) => { if (!cond) { failed++; console.error('FEHLER:', msg); } else console.log('ok:', msg); };

await page.route('https://api.anthropic.com/**', async (route) => {
  apiCalls.push('api');
  const body = JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ pgn: '1. e4 e5 2. Nf3 Nc6', result: '1-0', my_color: 'w' }) }] });
  await route.fulfill({ status: 200, contentType: 'application/json', body });
});
let lichessMode = 'ok';
await page.route('https://lichess.org/api/puzzle/next*', async (route) => {
  if (lichessMode === 'down') return route.abort();
  await route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ game: { pgn: '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6' }, puzzle: { id: 'mock1', rating: 700, solution: ['h5f7'], themes: ['mateIn1'] } }),
  });
});
await page.addInitScript(() => {
  navigator.mediaDevices.getDisplayMedia = async () => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600;
    const g = c.getContext('2d'); let i = 0;
    setInterval(() => { g.fillStyle = `hsl(${(i += 20) % 360} 40% 40%)`; g.fillRect(0, 0, 800, 600); }, 100);
    return c.captureStream(10);
  };
});

await page.goto(`http://localhost:${port}/`);
await page.fill('#apiKey', 'test-key');
await page.dispatchEvent('#apiKey', 'change');

// ---- Aufzeichnen ----
await page.click('[data-tab="game"]');
await page.evaluate(() => { const s = document.getElementById('g-interval'); s.insertAdjacentHTML('beforeend', '<option value="1">1 s</option>'); s.value = '1'; });
await page.click('#g-share');
await page.waitForFunction(() => !document.getElementById('g-start').disabled);
await page.click('#g-start');
await page.waitForTimeout(3500);
const status = await page.textContent('#g-status');
check(/Aufzeichnung läuft · \d+ Fotos/.test(status), 'Status während der Aufzeichnung: ' + status.slice(0, 60));
check(await page.isDisabled('#g-analyze') && await page.isDisabled('#g-read'), 'Auswertung ist während der Aufzeichnung gesperrt');
check(await page.isDisabled('#g-pgn'), 'PGN-Feld ist während der Aufzeichnung gesperrt');
check(apiCalls.length === 0, 'Kein API-Aufruf während der Aufzeichnung');
await page.click('#g-stop');
await page.waitForFunction(() => document.getElementById('g-status').textContent.includes('beendet'));
const nFrames = await page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('cc_frames', 1);
  r.onsuccess = () => { const q = r.result.transaction('frames').objectStore('frames').count(); q.onsuccess = () => res(q.result); };
}));
check(nFrames >= 3, `Fotos in IndexedDB gespeichert (${nFrames})`);
check((await page.locator('#g-frames img.thumb').count()) >= 3, 'Vorschaubilder sichtbar');
check(!(await page.isDisabled('#g-analyze')), 'Auswertung nach "Partie beenden" frei');

// ---- Zugliste aus Foto (API) ----
await page.click('#g-read');
await page.waitForFunction(() => document.getElementById('g-pgn').value.includes('Nf3'));
check(apiCalls.length === 1, 'Zugliste aus Foto: genau 1 API-Aufruf');
await page.fill('#g-pgn', '');

// ---- Nicht beendete Partie wird abgelehnt ----
const PGN = '1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5 4. d4 Nc6 5. d5 Nb8 6. Nc3 Nf6 7. Bg5 Be7';
await page.fill('#g-pgn', PGN);
await page.click('#g-analyze');
await page.waitForFunction(() => document.getElementById('g-msg').textContent.includes('nicht beendet'));
check(true, 'Partie ohne Ergebnis wird nicht ausgewertet');

// ---- Auswerten ----
await page.selectOption('#g-result', '0-1');
await page.click('#g-analyze');
await page.waitForSelector('#g-out:not([hidden])', { timeout: 120000 });
const head = await page.textContent('#g-out h2');
check(/Auswertung: \d+ % Genauigkeit/.test(head), head);
check((await page.locator('#g-out .chip').count()) === 14, 'Zugverlauf mit 14 Zügen: ' + (await page.locator('#g-out .chip').count()));
const games = await page.evaluate(() => JSON.parse(localStorage.getItem('cc_games') ?? '[]'));
const mist = await page.evaluate(() => JSON.parse(localStorage.getItem('cc_mistakes') ?? '[]'));
check(games.length === 1, 'Partie gespeichert');
check(mist.some((m) => m.category === 'material_loss' && m.severity === 'blunder'), 'Damenverlust als Patzer / Material eingestellt erkannt');
check(mist.length === games[0].inaccuracies + games[0].mistakes + games[0].blunders && mist.length > 0, `Fehler gespeichert (${mist.length}): ` + [...new Set(mist.map((m) => m.category))].join(', '));
await page.screenshot({ path: `${SHOTS}/e2e-game.png`, fullPage: true });

// ---- Fotos löschen, Fehler bleiben ----
await page.click('#g-out button.primary');
await page.waitForTimeout(300);
const left = await page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('cc_frames', 1);
  r.onsuccess = () => { const q = r.result.transaction('frames').objectStore('frames').count(); q.onsuccess = () => res(q.result); };
}));
check(left === 0, 'Fotos nach "Fertig" gelöscht');
check((await page.evaluate(() => JSON.parse(localStorage.getItem('cc_mistakes')).length)) === mist.length, 'Fehler bleiben gespeichert');

// ---- gleiche Partie nicht doppelt ----
await page.fill('#g-pgn', PGN);
await page.click('#g-analyze');
await page.waitForFunction(() => document.getElementById('g-msg').textContent.includes('nicht doppelt'), null, { timeout: 120000 });
check((await page.evaluate(() => JSON.parse(localStorage.getItem('cc_games')).length)) === 1, 'Keine Doppelzählung');

// ---- Berichte ----
await page.click('[data-tab="reports"]');
check((await page.textContent('#r-banner')).includes('neue'), 'Banner: ' + (await page.textContent('#r-banner')));
check(!(await page.isDisabled('#r-create')), 'Bericht kann erstellt werden');
await page.click('#r-create');
await page.waitForSelector('#r-report:not([hidden])');
const rep = await page.textContent('#r-report');
check(/1 Partie ausgewertet/.test(rep) && /Dein häufigster Fehler/.test(rep), 'Bericht enthält Zusammenfassung und häufigsten Fehler');
check((await page.evaluate(() => JSON.parse(localStorage.getItem('cc_games'))[0].reported)) === true, 'Partie als berichtet markiert');
await page.screenshot({ path: `${SHOTS}/e2e-reports.png`, fullPage: true });

// ---- Taktik: Weiterleitung aus Bericht, Lichess-Aufgabe lösen ----
await page.click('#r-report button.primary');
await page.waitForFunction(() => document.getElementById('t-source').textContent.includes('Lichess'));
check((await page.inputValue('#t-theme')) === 'weak', 'Training für Schwächen gewählt');
const rating0 = Number(await page.textContent('#t-rating'));
// falscher Zug (Dame h5 nach e5 schlägt Bauer), dann richtiger Zug h5 -> f7
const sq = (file, rank) => page.locator('#t-board .sq').nth((8 - rank) * 8 + 'abcdefgh'.indexOf(file));
await sq('h', 5).click(); await sq('e', 5).click();
check((await page.textContent('#t-msg')).includes('Nicht der beste Zug'), 'Falscher Zug wird abgelehnt');
await sq('h', 5).click(); await sq('f', 7).click();
await page.waitForFunction(() => /Gelöst|Richtig gelöst/.test(document.getElementById('t-msg').textContent));
check((await page.textContent('#t-msg')).includes('mit Hilfe oder Fehlversuchen'), 'Mit Fehlversuch zählt nicht als sauber gelöst');
check(Number(await page.textContent('#t-rating')) < rating0, 'Wertung sinkt nach unsauberer Lösung');
await page.screenshot({ path: `${SHOTS}/e2e-tactics.png`, fullPage: true });

// ---- Taktik: Lichess nicht erreichbar -> Starteraufgabe ----
lichessMode = 'down';
await page.click('#t-next');
await page.waitForFunction(() => document.getElementById('t-source').textContent.includes('offline'));
check(true, 'Fallback auf Starteraufgabe, wenn Lichess nicht erreichbar ist');

await browser.close();
server.kill();
console.log(failed ? `${failed} Fehler` : 'alles ok');
process.exit(failed ? 1 : 0);
