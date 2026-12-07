// Browsertest P2/P5: Lektion durchspielen, Fortschritt, Konto-Seite (abgemeldet), Freunde-Hinweis, Handy-Ansicht.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');

const port = 4174;
const live = process.env.BASE;
const server = live ? null : spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--bypass-lock', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch(live || `http://localhost:${port}/`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
const base = live ? live.replace(/\/$/, '') : `http://localhost:${port}`;
const out = process.env.SHOTS ?? '/tmp/shots';
let failed = 0;
const ok = (name, cond, extra = '') => { if (!cond) failed++; console.log(cond ? 'OK  ' : 'FAIL', name, extra); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });

const sq = async (name) => {
  const box = await page.locator('svg.board').boundingBox();
  const f = 'abcdefgh'.indexOf(name[0]); const r = Number(name[1]);
  return { x: box.x + (f + 0.5) * box.width / 8, y: box.y + (8 - r + 0.5) * box.height / 8 };
};
const move = async (from, to) => {
  const a = await sq(from), b = await sq(to);
  await page.mouse.click(a.x, a.y); await page.waitForTimeout(80); await page.mouse.click(b.x, b.y); await page.waitForTimeout(150);
};

await page.goto(base + '/#/lernen');
await page.waitForSelector('text=Grundlagen');
const courses = await page.locator('.tile').count();
ok('Kursliste zeigt sechs Kurse', courses === 6, String(courses));
await page.click('.tile:has-text("Grundlagen")');
await page.waitForSelector('.lesson-row');
ok('Kurs zeigt zehn Lektionen', (await page.locator('.lesson-row').count()) === 10);

// Lektion "Der Turm"
await page.click('.lesson-row:has-text("Der Turm")');
await page.waitForSelector('svg.board');
await page.click('button:has-text("Weiter")');
// Schritt 2: Rd7 (falscher Zug zuerst)
await page.waitForSelector('text=Ziehe den Turm auf das Feld d7');
await move('d4', 'd6');
ok('Falscher Zug wird gemeldet', (await page.locator('.solver-msg').innerText()).includes('nicht'));
await move('d4', 'd7');
await page.waitForSelector('button:has-text("Weiter")');
await page.click('button:has-text("Weiter")');
await page.waitForSelector('text=Ziehe den Turm auf das Feld a4');
await move('d4', 'a4');
await page.click('button:has-text("Weiter")');
await page.waitForSelector('text=Schlage den schwarzen Bauern');
await move('d1', 'd5');
await page.click('button:has-text("Weiter")');
// Quiz: Antwort 14
await page.waitForSelector('text=Wie viele Felder');
await page.click('button.option:has-text("8")');
await page.click('button.option:has-text("14")');
await page.click('button:has-text("Fertig")');
await page.waitForSelector('text=Lektion geschafft');
ok('Lektion abgeschlossen mit Sternen', (await page.locator('.stars .star.on').count()) >= 1);
await page.screenshot({ path: `${out}/lektion-fertig.png` });
await page.click('button:has-text("Zum Kurs")');
await page.waitForSelector('.lesson-row');
ok('Fortschritt im Kurs sichtbar', (await page.locator('.lesson-row:has-text("Der Turm") .star.on').count()) >= 1);

// Konto abgemeldet
await page.goto(base + '/#/konto?code=ABCD-1234');
await page.waitForSelector('text=Konto anlegen');
ok('Einladungscode aus Link vorbelegt', (await page.inputValue('input[autocapitalize="characters"]')) === 'ABCD-1234');
await page.click('button:has-text("Anmelden")');
ok('Anmeldeformular', (await page.locator('input[type="password"]').count()) === 1);
await page.goto(base + '/#/freunde');
await page.waitForSelector('text=Für Freunde und Liga brauchst du ein Konto');
ok('Freunde ohne Konto: Hinweis', true);

// Handy
await ctx.close();
const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p2 = await phone.newPage();
await p2.goto(base + '/#/lernen/grundlagen/g-brett');
await p2.waitForSelector('svg.board');
const overflow = await p2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
ok('Handy: kein seitliches Scrollen in der Lektion', !overflow);
await p2.screenshot({ path: `${out}/lektion-handy.png` });

ok('Keine JavaScript-Fehler', errors.length === 0, errors.join(' | '));
await browser.close();
server?.kill();
process.exit(failed ? 1 : 0);
