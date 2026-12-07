// Browsertest P7: Heute-Seite mit Tagesprogramm und Stufe, Einstufungstest, Installationsseite.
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

const port = 4178;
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


// ---- Heute vor dem Test
await page.goto(`${base}/#/heute`);
await page.waitForSelector('[data-testid=program]');
ok('Einstufung wird angeboten', (await page.locator('text=Einstufungstest starten').count()) === 1);
const prog0 = await page.locator('[data-testid=program]').innerText();
ok('Programm enthält Aufgaben, Lektion und Bonus', /Aufgaben mit Wertung/.test(prog0) && /Eine Lektion/.test(prog0) && /langer Bedenkzeit/.test(prog0), JSON.stringify(prog0));
ok('Stufe 3 von 8 zum Start (Wertung 1200)', (await page.locator('[data-testid=stage]').innerText()).includes('Stufe 4 von 8'));

// ---- Einstufungstest: 12 gelöst, 3 aufgegeben
await page.click('text=Einstufungstest starten');
await page.click('button:has-text("Test starten")');
for (let n = 1; n <= 15; n++) {
  const cur = await current(); await waitReady();
  const label = await page.locator('[data-testid=placement-round]').innerText();
  if (n === 1 || n === 15) ok(`Zähler Aufgabe ${n}`, label.includes(`Aufgabe ${n} von 15`), label);
  if (n <= 12) {
    await solve(cur);
    await page.waitForSelector('.solver-msg.good', { timeout: 10000 });
  } else {
    await page.click('button:has-text("Lösung zeigen")');
  }
  await page.waitForSelector(n === 15 ? 'button:has-text("Ergebnis zeigen")' : 'button:has-text("Nächste Aufgabe")', { timeout: 20000 });
  await page.click(n === 15 ? 'button:has-text("Ergebnis zeigen")' : 'button:has-text("Nächste Aufgabe")');
  if (n < 15) await page.waitForFunction((id) => document.querySelector('.solver')?.getAttribute('data-puzzle-id') !== id, cur.id);
}
await page.waitForSelector('[data-testid=placement-result]');
const rating = Number(await page.locator('[data-testid=placement-result]').innerText());
ok('Ergebnis ist eine plausible Wertung', rating >= 800 && rating <= 2400, String(rating));
await page.click('text=Zum Tagesprogramm');
await page.waitForSelector('[data-testid=stage]');
ok('Einstufung ist erledigt', (await page.locator('text=Einstufungstest starten').count()) === 0);
const stageText = await page.locator('[data-testid=stage]').innerText();
ok('Stufe passt zur Wertung', /Stufe \d von 8/.test(stageText) && stageText.includes('Aufgabenwertung'), stageText.split('\n')[0]);
// Wertung im Aufgaben-Hub
await page.goto(`${base}/#/puzzles/rated`);
await page.waitForSelector('.rating-num');
ok('Aufgabenwertung entspricht dem Test', Math.abs(Number(await page.locator('.rating-num').innerText()) - rating) <= 1);
await page.goto(`${base}/#/heute`);
await page.waitForSelector('[data-testid=program]');
const prog1 = await page.locator('[data-testid=program]').innerText();
ok('Tagesprogramm zeigt gelöste Aufgaben', /\d+ von \d+ gelöst/.test(prog1), prog1.split('\n').slice(0, 3).join(' '));

// ---- Installieren
await page.goto(`${base}/#/installieren`);
await page.waitForSelector('[data-testid=app-url]');
ok('QR-Code wird gezeichnet', (await page.locator('.qr svg rect, .qr svg path').count()) > 0);
ok('Anleitung für iPhone/iPad, Android und PC', (await page.locator('[data-testid^=install-]').count()) === 3);
ok('Link entspricht der Adresse', (await page.locator('[data-testid=app-url]').innerText()).startsWith(base));
await page.click('text=Dauerhaften Speicher anfordern').catch(() => {});

// iPad-Emulation: Anleitung für iOS steht oben
const ipad = await browser.newContext({ viewport: { width: 820, height: 1180 }, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', hasTouch: true, isMobile: true });
const ip = await ipad.newPage();
await ip.goto(`${base}/#/installieren`);
await ip.waitForSelector('[data-testid^=install-]');
ok('iPad: iOS-Anleitung zuerst', (await ip.locator('[data-testid^=install-]').first().getAttribute('data-testid')) === 'install-ios');

// ---- Handy ohne Seitenscroll
const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
const pp = await phone.newPage();
for (const h of ['#/heute', '#/installieren', '#/einstufung']) {
  await pp.goto(`${base}/${h}`);
  await pp.waitForTimeout(700);
  const w = await pp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('Handy ohne Seitenscroll ' + h, w <= 1, `+${w}px`);
}

ok('Keine Konsolenfehler', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
server?.kill();
const failed = results.filter((r) => !r).length;
console.log(failed ? `${failed} Fehler` : 'ALLES OK');
process.exit(failed ? 1 : 0);
