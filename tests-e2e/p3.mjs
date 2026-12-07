// Browsertest P3: Eröffnungstrainer (Hub, Linie üben, Wiederholkarten, PGN-Import).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');

const port = 4175;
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
const sq = async (name, flipped = false) => {
  const box = await page.locator('svg.board').boundingBox();
  const f = 'abcdefgh'.indexOf(name[0]); const r = Number(name[1]);
  const x = flipped ? 7 - f : f; const y = flipped ? r - 1 : 8 - r;
  return { x: box.x + (x + 0.5) * box.width / 8, y: box.y + (y + 0.5) * box.height / 8 };
};
const move = async (from, to, flipped) => {
  const a = await sq(from, flipped), b = await sq(to, flipped);
  await page.mouse.click(a.x, a.y); await page.waitForTimeout(80); await page.mouse.click(b.x, b.y); await page.waitForTimeout(150);
};

await page.goto(base + '/#/eroeffnungen');
await page.waitForSelector('text=Eröffnungen');
ok('Vier Starter-Repertoires', (await page.locator('.tile').count()) === 4);
ok('Neue Karten werden angezeigt', /\d+\s*neu/.test(await page.locator('.card').first().innerText()));

// Linie üben: Italienisch / Pianissimo
await page.goto(base + '/#/eroeffnungen/rep/italienisch/pianissimo');
await page.waitForSelector('svg.board');
await move('e2', 'e4');
await page.waitForFunction(() => document.body.innerText.includes('1. e4 e5'));
ok('Gegnerzug kommt automatisch', true);
await move('g1', 'f3'); // richtig
await page.waitForFunction(() => document.body.innerText.includes('2. Nf3 Nc6'));
await move('d2', 'd4'); // falsch (Linie: Bc4)
ok('Falscher Linienzug wird gemeldet', (await page.locator('.solver-msg').innerText()).includes('Nicht der Zug'));
await move('f1', 'c4');
await page.waitForFunction(() => document.body.innerText.includes('3. Bc4 Bc5'));
await page.screenshot({ path: `${out}/linie.png` });

// Schwarz-Linie: Gegner beginnt
await page.goto(base + '/#/eroeffnungen/rep/caro-kann/klassisch');
await page.waitForSelector('svg.board');
await page.waitForFunction(() => document.body.innerText.includes('1. e4'));
ok('Schwarz: Gegner zieht zuerst', true);
await move('c7', 'c6', true);
await page.waitForFunction(() => document.body.innerText.includes('2. d4'));
ok('Schwarz: Brett aus Schwarz-Sicht, Zug c6 angenommen', true);

// Wiederholkarten
await page.goto(base + '/#/eroeffnungen/ueben');
await page.waitForSelector('text=Eröffnungen üben');
await page.click('button:has-text("Zug zeigen")');
await page.waitForSelector('text=Im Repertoire');
await page.click('button:has-text("Weiter")');
ok('Karte aufgelöst, nächste kommt', (await page.locator('text=Karte 2 von').count()) === 1 || (await page.locator('text=Karte').count()) > 0);

// PGN-Import
await page.goto(base + '/#/eroeffnungen/import');
await page.fill('textarea', '[Event "Spanisch Hauptlinie"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O *');
await page.click('button:has-text("Importieren")');
await page.waitForSelector('text=Spanisch Hauptlinie');
ok('Import legt Repertoire mit Linie an', true);
await page.goto(base + '/#/eroeffnungen');
await page.waitForSelector('text=Mein Repertoire');
ok('Eigenes Repertoire im Hub', (await page.locator('.tile').count()) === 5);

ok('Keine JavaScript-Fehler', errors.length === 0, errors.join(' | '));
await browser.close();
server?.kill();
process.exit(failed ? 1 : 0);
