// Browsertest P1: Wertungs-Puzzles, Hinweis, Fehler, Rush, Tagesrätsel, eigenes Training, Verpasste, Offline.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { Chess } = require('chess.js');

// Aufgaben aus den echten Datenpaketen (für die richtigen Lösungszüge)
const rows = new Map();
for (const f of readdirSync('public/data/puzzles')) for (const r of JSON.parse(readFileSync(`public/data/puzzles/${f}`, 'utf8'))) rows.set(r[0], r);
for (const f of ['starter', 'daily']) for (const r of JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'))) rows.set(r[0], r);

const port = 4174;
const live = process.env.BASE; // z. B. BASE=https://schach-coach.vercel.app testet die veröffentlichte Seite
const server = live ? null : spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--bypass-lock', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch(live || `http://localhost:${port}/`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
const base = live ? live.replace(/\/$/, '') : `http://localhost:${port}`;
const out = process.env.SHOTS ?? '/tmp/shots';
const results = [];
const ok = (name, cond, extra = '') => { results.push(cond); console.log(cond ? 'OK  ' : 'FAIL', name, extra); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('requestfailed', (r) => errors.push('FAILED ' + r.url().replace(/^https?:\/\/[^/]+/, '') + ' ' + (r.failure()?.errorText ?? '')));
page.on('pageerror', (e) => { console.log('PAGEERROR', JSON.stringify(e.message), (e.stack||'').slice(0,600)); errors.push(e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });

async function sqXY(name, flipped) {
  const box = await page.locator('svg.board').first().boundingBox();
  const f = 'abcdefgh'.indexOf(name[0]); const r = Number(name[1]);
  const col = flipped ? 7 - f : f; const row = flipped ? r - 1 : 8 - r;
  return { x: box.x + (col + 0.5) * box.width / 8, y: box.y + (row + 0.5) * box.height / 8 };
}
async function drag(uci, flipped) {
  const a = await sqXY(uci.slice(0, 2), flipped), b = await sqXY(uci.slice(2, 4), flipped);
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  if (uci.length > 4) { await page.waitForSelector('.promo-choice'); const i = 'qrbn'.indexOf(uci[4]); await page.locator('.promo-choice').nth(i).click(); }
}
async function current() {
  await page.waitForSelector('.solver[data-puzzle-id]');
  const id = await page.getAttribute('.solver', 'data-puzzle-id');
  const row = rows.get(id);
  const c = new Chess(row[1]); const mv = row[2].split(' ');
  c.move({ from: mv[0].slice(0, 2), to: mv[0].slice(2, 4), promotion: mv[0][4] });
  return { id, row, mv, flipped: c.turn() === 'b' };
}
async function waitReady() { await page.waitForSelector('.solver-msg:has-text("Finde den besten Zug")', { timeout: 10000 }); }
async function solve(cur) {
  for (let i = 1; i < cur.mv.length; i += 2) {
    await drag(cur.mv[i], cur.flipped);
    await page.waitForTimeout(i + 2 < cur.mv.length ? 650 : 200);
  }
}
/** Ein legaler, aber falscher Zug (nicht der Lösungszug). */
async function wrongMove(cur) {
  const c = new Chess(cur.row[1]); c.move({ from: cur.mv[0].slice(0, 2), to: cur.mv[0].slice(2, 4), promotion: cur.mv[0][4] });
  const bad = c.moves({ verbose: true }).find((m) => m.from + m.to !== cur.mv[1].slice(0, 4) && !m.promotion);
  await drag(bad.from + bad.to, cur.flipped);
}

// ---- Wertungs-Puzzles
await page.goto(`${base}/#/puzzles`);
await page.waitForSelector('text=Puzzles mit Wertung');
await page.screenshot({ path: `${out}/p1-hub.png` });
await page.click('.tile.hero');
let cur = await current(); await waitReady();
ok('Aufgabe geladen, Wertung 1200 am Start', (await page.locator('.rating-num').innerText()).trim() === '1200');
await page.screenshot({ path: `${out}/p1-rated.png` });
await solve(cur);
await page.waitForSelector('.solver-msg.good', { timeout: 8000 });
ok('Sauber gelöst', (await page.locator('.solver-msg').innerText()).includes('Sauber'));
await page.waitForSelector('.delta.up');
ok('Wertung steigt', true, await page.locator('.delta').innerText());
await page.screenshot({ path: `${out}/p1-solved.png` });
ok('Erklärung nach der Lösung', (await page.locator('.explain').count()) === 1);

// zweite Aufgabe: Fehler
await page.click('button:has-text("Nächste Aufgabe")');
await page.waitForFunction((id) => document.querySelector('.solver')?.getAttribute('data-puzzle-id') !== id, cur.id);
cur = await current(); await waitReady();
await wrongMove(cur);
await page.waitForSelector('.solver-msg:has-text("nicht der richtige Zug")');
ok('Falscher Zug wird abgelehnt', true);
await page.waitForSelector('.delta.down');
ok('Wertung fällt nach Fehler', true, await page.locator('.delta').innerText());
await page.click('button:has-text("Hinweis")');
ok('Hinweis markiert Feld', (await page.locator('rect.ov-hint').count()) === 1);
await page.click('button:has-text("Lösung zeigen")');
await page.waitForSelector('button:has-text("Nächste Aufgabe")', { timeout: 15000 });
ok('Lösung wird gezeigt', true);

// ---- Rush: 2 richtig, dann 3 Fehler
await page.goto(`${base}/#/puzzles/rush/3`);
await page.click('button:has-text("Los geht")');
for (let n = 0; n < 2; n++) {
  cur = await current(); await waitReady();
  await solve(cur);
  await page.waitForFunction((id) => document.querySelector('.solver')?.getAttribute('data-puzzle-id') !== id, cur.id, { timeout: 8000 });
}
ok('Rush zählt gelöste Aufgaben', (await page.locator('.rush-score strong').innerText()) === '2');
for (let n = 0; n < 3; n++) {
  cur = await current(); await waitReady();
  await wrongMove(cur);
  await page.waitForTimeout(1300);
}
await page.waitForSelector('.card.center h2');
ok('Rush endet nach drei Fehlern', (await page.locator('.card.center h2').innerText()).includes('2 gelöst'));
await page.screenshot({ path: `${out}/p1-rush-over.png` });

// ---- Tagesrätsel
await page.goto(`${base}/#/puzzles/daily`);
cur = await current(); await waitReady();
await solve(cur);
await page.waitForSelector('.solver-msg.good', { timeout: 8000 });
await page.waitForSelector('.cal-day.done');
ok('Tagesrätsel gelöst, Kalender markiert', true);
ok('Serie 1 Tag', (await page.locator('p:has-text("Serie")').innerText()).includes('1'));

// ---- Eigenes Training mit Thema Gabel
await page.goto(`${base}/#/puzzles/custom`);
await page.click('.chip:has-text("Gabel")');
await page.click('button:has-text("Training starten")');
cur = await current();
ok('Thema Gabel wird beachtet', (await page.getAttribute('.solver', 'data-themes')).includes('fork'));
await page.screenshot({ path: `${out}/p1-custom.png` });

// ---- Verpasste
await page.goto(`${base}/#/puzzles`);
await page.waitForFunction(() => /\d+ zum Wiederholen|Nichts offen/.test(document.body.innerText));
const missedText = await page.locator('.tile:has-text("Verpasste Aufgaben")').innerText();
ok('Verpasste Aufgaben werden gemerkt', /\d+ zum Wiederholen/.test(missedText), missedText.replace(/\n/g, ' '));
// ---- Heute: XP
await page.goto(`${base}/#/heute`);
await page.waitForFunction(() => /\d+ \/ 50 XP/.test(document.body.innerText));
const xp = await page.locator('.card:has-text("Tagesziel") .muted').first().innerText();
ok('XP und Serie auf der Startseite', /[1-9]\d* \/ 50 XP/.test(xp), xp);
await page.screenshot({ path: `${out}/p1-heute.png` });

// ---- Offline: Pakete laden, dann ohne Netz weiter
await page.goto(`${base}/#/puzzles`);
await page.click('button:has-text("Pakete laden")');
await page.waitForSelector('text=Pakete für den Offline-Betrieb gespeichert', { timeout: 60000 });
ok('Pakete für Offline geladen', true);
await page.reload();
await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
await ctx.setOffline(true);
await page.goto(`${base}/#/puzzles/rated`);
await page.reload();
cur = await current(); await waitReady();
await solve(cur);
await page.waitForSelector('.solver-msg.good', { timeout: 8000 });
ok('Training funktioniert offline', true);
await ctx.setOffline(false);

// ---- Handy
const phone = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p2 = await phone.newPage();
await p2.goto(`${base}/#/puzzles/rated`);
await p2.waitForSelector('.solver[data-puzzle-id]');
await p2.waitForSelector('.solver-msg:has-text("Finde den besten Zug")');
await p2.screenshot({ path: `${out}/p1-handy.png` });
ok('Handy: kein Querscrollen', !(await p2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
ok('Keine Konsolenfehler', errors.length === 0, errors.join(' | '));

await browser.close();
server?.kill();
const failed = results.filter((r) => !r).length;
console.log(failed ? `${failed} Fehler` : 'ALLE OK');
process.exit(failed ? 1 : 0);
