// Browsertest P0: Navigation, Brett (Ziehen und Antippen), Engine, Offline-Neustart, Handy-Ansicht.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');

const port = 4173;
const live = process.env.BASE; // z. B. BASE=https://schach-coach.vercel.app testet die veröffentlichte Seite
const server = live ? null : spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--bypass-lock', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch(live || `http://localhost:${port}/`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
const base = live ? live.replace(/\/$/, '') : `http://localhost:${port}`;
const out = process.env.SHOTS ?? '/tmp/shots';
const results = [];
const ok = (name, cond, extra = '') => { results.push([cond, name, extra]); console.log(cond ? 'OK  ' : 'FAIL', name, extra); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(base);
await page.waitForSelector('text=Tagesziel');
ok('Heute-Seite lädt', true);
await page.screenshot({ path: `${out}/heute.png` });

await page.click('.side nav a:has-text("Analyse")');
await page.waitForSelector('svg.board');
const sq = async (name) => {
  const box = await page.locator('svg.board').boundingBox();
  const f = 'abcdefgh'.indexOf(name[0]); const r = Number(name[1]);
  return { x: box.x + (f + 0.5) * box.width / 8, y: box.y + (8 - r + 0.5) * box.height / 8 };
};
// Ziehen e2 -> e4
let a = await sq('e2'), b = await sq('e4');
await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 }); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up();
await page.waitForSelector('.chip:has-text("e4")');
ok('Ziehen e2-e4', true);
// Antippen e7 -> e5
a = await sq('e7'); b = await sq('e5');
await page.mouse.click(a.x, a.y);
ok('Zielpunkte erscheinen', (await page.locator('circle.dest').count()) === 2);
await page.mouse.click(b.x, b.y);
await page.waitForSelector('.chip:has-text("e5")');
ok('Antippen e7-e5', true);
// Illegaler Zug wird nicht ausgeführt
a = await sq('e4'); b = await sq('e6');
await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
ok('Illegaler Zug bleibt aus', (await page.locator('.chip').count()) === 2);
// Engine
await page.check('text=Engine einschalten');
await page.waitForSelector('ol.lines li', { timeout: 30000 });
const evalText = await page.locator('ol.lines li').first().innerText();
ok('Engine liefert Varianten', /[+\-−]?\d|M\d/.test(evalText), evalText.replace(/\n/g, ' '));
await page.screenshot({ path: `${out}/analyse.png` });
// Zurück/Vor
await page.click('button[aria-label="Zurück"]');
ok('Zurück-Knopf', (await page.locator('.chip.on').innerText()).includes('e4'));

// Umwandlung
await page.fill('input[placeholder="FEN einfügen"]', '8/P6k/8/8/8/8/8/K7 w - - 0 1');
await page.click('button:has-text("Laden")');
await page.uncheck('text=Engine einschalten');
a = await sq('a7'); b = await sq('a8');
await page.mouse.click(a.x, a.y); await page.mouse.click(b.x, b.y);
await page.waitForSelector('.promo-choice');
await page.screenshot({ path: `${out}/umwandlung.png` });
await page.locator('.promo-choice').first().click();
await page.waitForSelector('.chip:has-text("a8=Q")');
ok('Umwandlung in Dame', true);

// Einstellungen
await page.click('.side nav a:has-text("Einstellungen")');
await page.selectOption('label:has-text("Brettfarben") select', 'gruen');
const light = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sq-dark').trim());
ok('Brettfarbe wechselt', light === '#769656', light);
await page.selectOption('label:has-text("Design") select', 'light');
await page.screenshot({ path: `${out}/einstellungen-hell.png` });
await page.selectOption('label:has-text("Design") select', 'dark');

// Daten bleiben nach Neuladen
await page.reload();
await page.waitForSelector('text=Tagesziel', { state: 'attached' }).catch(() => {});
const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
ok('Einstellungen bleiben nach Neuladen', theme === 'dark', String(theme));

// Service Worker und Offline
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(() => navigator.serviceWorker.controller !== null || true);
await page.reload();
await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
ok('Service Worker steuert die Seite', await page.evaluate(() => !!navigator.serviceWorker.controller));
await ctx.setOffline(true);
await page.goto(`${base}/#/analyse`);
await page.reload();
await page.waitForSelector('svg.board', { timeout: 10000 });
ok('Offline-Neustart funktioniert', true);
// Engine offline
await page.check('text=Engine einschalten');
await page.waitForSelector('ol.lines li', { timeout: 30000 });
ok('Engine läuft offline', true);
await ctx.setOffline(false);

// Handy
const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p2 = await phone.newPage();
await p2.goto(base);
await p2.waitForSelector('text=Tagesziel');
await p2.screenshot({ path: `${out}/handy-heute.png` });
await p2.click('.side nav a:has-text("Analyse")');
await p2.waitForSelector('svg.board');
const overflow = await p2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
ok('Handy: kein Querscrollen', !overflow);
await p2.screenshot({ path: `${out}/handy-analyse.png` });
ok('Keine Konsolenfehler', errors.length === 0, errors.join(' | '));

await browser.close();
server?.kill();
const failed = results.filter((r) => !r[0]);
console.log(failed.length ? `${failed.length} Fehler` : 'ALLE OK');
process.exit(failed.length ? 1 : 0);
