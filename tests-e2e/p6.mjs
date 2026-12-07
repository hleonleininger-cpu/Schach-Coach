// Browsertest P6: Üben-Hub, Bot-Partie, Endspiel, Brett-Sicht, Analyse-Brett (Varianten, PGN, Zeichnen, Online gemockt).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');

const port = 4177;
const live = process.env.BASE;
const server = live ? null : spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--bypass-lock', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch(live || `http://localhost:${port}/`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
const base = live ? live.replace(/\/$/, '') : `http://localhost:${port}`;
let failed = 0;
const ok = (name, cond, extra = '') => { if (!cond) failed++; console.log(cond ? 'OK  ' : 'FAIL', name, extra); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });

const sq = async (name, flipped = false) => {
  const box = await page.locator('svg.board').first().boundingBox();
  const f = 'abcdefgh'.indexOf(name[0]); const r = Number(name[1]);
  const x = flipped ? 7 - f : f; const y = flipped ? r - 1 : 8 - r;
  return { x: box.x + (x + 0.5) * box.width / 8, y: box.y + (y + 0.5) * box.height / 8 };
};
const move = async (from, to, flipped) => {
  const a = await sq(from, flipped), b = await sq(to, flipped);
  await page.mouse.click(a.x, a.y); await page.waitForTimeout(80); await page.mouse.click(b.x, b.y); await page.waitForTimeout(150);
};
const text = () => page.locator('body').innerText();

// --- Hub
await page.goto(base + '/#/spielen');
await page.waitForSelector('text=Üben und spielen');
ok('Hub zeigt vier Kacheln', (await page.locator('a.tile').count()) === 4);
ok('Menüpunkt Üben vorhanden', (await page.locator('nav a, aside a, .nav a').filter({ hasText: 'Üben' }).count()) > 0);

// --- Bot
await page.goto(base + '/#/spielen/bot');
await page.waitForSelector('text=Gegner');
ok('20 Bots zur Auswahl', (await page.locator('button.bot').count()) === 20);
await page.locator('button.bot').first().click();
await page.getByLabel('Übungsmodus', { exact: false }).check().catch(() => {});
await page.getByRole('button', { name: 'Partie starten' }).click();
await page.waitForSelector('svg.board');
await move('e2', 'e4');
await page.waitForFunction(() => /1\. e4\s*e\d|1\. e4/.test(document.body.innerText) && document.querySelectorAll('.moves .chip').length >= 2, null, { timeout: 30000 });
ok('Bot antwortet', (await page.locator('.moves .chip').count()) >= 2);
const hintBtn = page.getByRole('button', { name: 'Hinweis' });
if (await hintBtn.count()) {
  await hintBtn.click();
  await page.waitForFunction(() => document.querySelector('svg.board g.arrow') !== null, null, { timeout: 30000 }).catch(() => {});
  ok('Hinweis zeigt Pfeil', (await page.locator('svg.board g.arrow').count()) > 0);
  await page.getByRole('button', { name: 'Zug zurück' }).click();
  await page.waitForTimeout(300);
  ok('Zug zurück nimmt beide Halbzüge', (await page.locator('.moves .chip').count()) === 0);
} else ok('Übungsmodus aktiv', false);
await move('d2', 'd4');
await page.waitForFunction(() => document.querySelectorAll('.moves .chip').length >= 2, null, { timeout: 30000 });
await page.getByRole('button', { name: 'Aufgeben' }).click();
await page.waitForSelector('text=Verloren');
ok('Aufgeben beendet die Partie', true);
await page.getByRole('button', { name: 'Partie auswerten' }).click();
await page.waitForFunction(() => location.hash.includes('analyse/partie/bot-'));
ok('Partie ist gespeichert und zur Auswertung offen', true);

// --- Endspiel
await page.goto(base + '/#/spielen/endspiele');
await page.waitForSelector('text=Endspiele');
ok('17 Endspiele gelistet', (await page.locator('a.button', { hasText: 'Üben' }).count()) === 17);
await page.goto(base + '/#/spielen/endspiele/matt-leiter');
await page.waitForSelector('svg.board');
await move('b2', 'b7');
await page.waitForFunction(() => !document.body.innerText.includes('Der Gegner antwortet'), null, { timeout: 30000 });
await page.waitForTimeout(300);
await move('a1', 'a8');
await page.waitForFunction(() => /Matt|geschafft|Gewonnen|Ziel erreicht/i.test(document.querySelector('.solver-msg')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {});
const msgEnd = await page.locator('.solver-msg').innerText();
ok('Leitermatt gelingt', /Matt|geschafft|Gewonnen|erreicht/i.test(msgEnd), JSON.stringify(msgEnd));
await page.goto(base + '/#/spielen/endspiele');
await page.waitForSelector('text=✓ ');
ok('Erfolg wird abgehakt', true);

// --- Vision
await page.goto(base + '/#/spielen/vision/koordinaten');
await page.getByRole('button', { name: 'Start' }).click();
await page.waitForSelector('svg.board');
const tgt = await page.locator('.card strong, .big-square').first().innerText().catch(() => '');
await page.mouse.click((await sq('e4')).x, (await sq('e4')).y);
ok('Koordinaten laufen', true, tgt);
await page.goto(base + '/#/spielen/vision/farben');
await page.getByRole('button', { name: 'Start' }).click();
await page.getByRole('button', { name: 'Hell' }).click();
ok('Feldfarben laufen', (await page.getByRole('button', { name: 'Dunkel' }).count()) > 0);
await page.goto(base + '/#/spielen/vision/springer');
await page.waitForSelector('svg.board');
ok('Springerwege laden', true);
await page.goto(base + '/#/spielen/vision/blind');
await page.waitForSelector('text=Blindschach');
ok('Blindschach lädt', true);

// --- Analyse-Brett
await page.route('https://tablebase.lichess.ovh/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ category: 'win', dtz: 5, dtm: 9, moves: [{ uci: 'e1d2', san: 'Kd2', category: 'loss' }, { uci: 'e1f1', san: 'Kf1', category: 'draw' }] }) }));
await page.route('https://lichess.org/api/cloud-eval**', (r) => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
await page.goto(base + '/#/analyse/brett');
await page.waitForSelector('svg.board');
await move('e2', 'e4'); await move('e7', 'e5'); await move('g1', 'f3');
ok('Hauptlinie wird angezeigt', (await page.locator('[data-testid=tree]').innerText()).includes('1. e4'));
// zurück zu 1.e4 und andere Antwort -> Variante
await page.locator('[data-testid=tree] button', { hasText: 'e4' }).first().click();
await page.waitForTimeout(100);
await move('c7', 'c5');
let tree = await page.locator('[data-testid=tree]').innerText();
ok('Variante in Klammern', /\(\s*1\.\.\. c5/.test(tree.replace(/\n/g, ' ')), JSON.stringify(tree));
ok('Hauptlinie bleibt erhalten', tree.includes('Nf3'));
// Variante zur Hauptvariante machen
await page.getByRole('button', { name: 'Zur Hauptvariante' }).click();
tree = (await page.locator('[data-testid=tree]').innerText()).replace(/\n/g, ' ');
ok('Befördern vertauscht die Reihenfolge', /1\. e4 c5 \( ?1\.\.\. e5/.test(tree), tree);
// löschen
await page.getByRole('button', { name: 'Zug und Folgezüge löschen' }).click();
tree = (await page.locator('[data-testid=tree]').innerText()).replace(/\n/g, ' ');
ok('Löschen entfernt die Variante', !tree.includes('c5'), tree);
// PGN-Export enthält Varianten, Laden nur Hauptlinie
await page.getByRole('button', { name: 'PGN kopieren' }).click();
const pgn = await page.locator('textarea').inputValue();
ok('PGN-Export', pgn.includes('[Event "Analyse"]') && pgn.includes('1. e4 e5 2. Nf3'));
await page.locator('textarea').fill('1. d4 d5 2. c4 e6 3. Nc3 Nf6 *');
await page.getByRole('button', { name: 'Laden' }).click();
await page.waitForFunction(() => document.querySelector('[data-testid=tree]')?.textContent?.includes('Nc3'));
ok('PGN laden', true);
// FEN laden + Tablebase (gemockt) + Cloud 404
await page.locator('textarea').fill('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1');
await page.getByRole('button', { name: 'Laden' }).click();
await page.getByRole('button', { name: 'Tablebase' }).click();
await page.waitForSelector('[data-testid=tb]');
ok('Tablebase zeigt Gewinn für Weiß', (await page.locator('[data-testid=tb]').innerText()).includes('Weiß gewinnt'));
await page.getByRole('button', { name: 'Cloud-Bewertung' }).click();
await page.waitForSelector('text=keine gespeicherte Bewertung');
ok('Cloud 404 sauber gemeldet', true);
// Offline: Fehlermeldung statt Absturz
await page.route('https://tablebase.lichess.ovh/**', (r) => r.abort());
await page.getByRole('button', { name: 'Tablebase' }).click();
await page.waitForSelector('text=Keine Verbindung');
ok('Offline-Hinweis bei Tablebase', true);
// Zeichnen: Rechtsklick-Pfeil e2 -> e4
await page.getByRole('button', { name: 'Neu' }).click();
await page.waitForTimeout(400);
const a = await sq('e2'), b = await sq('e4');
await page.mouse.move(a.x, a.y); await page.mouse.down({ button: 'right' }); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up({ button: 'right' });
ok('Rechtsklick zeichnet Pfeil', (await page.locator('svg.board g.arrow').count()) === 1);
await page.mouse.move(a.x, a.y); await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' });
ok('Rechtsklick auf ein Feld zeichnet Kreis', (await page.locator('svg.board circle[fill=none]').count()) === 1);
await move('e2', 'e4');
ok('Zeichnungen verschwinden mit dem Zug', (await page.locator('svg.board g.arrow').count()) === 0);
// Zeichenmodus (Touch)
await page.getByRole('button', { name: 'Zeichnen' }).click();
const c = await sq('d2'), d = await sq('d4');
await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(d.x, d.y, { steps: 4 }); await page.mouse.up();
ok('Zeichenmodus zeichnet statt zu ziehen', (await page.locator('svg.board g.arrow').count()) === 1 && (await page.locator('[data-testid=tree]').innerText()).split('\n').length < 4);
await page.getByRole('button', { name: 'Zeichnen' }).click();

// --- Handy: kein seitliches Scrollen
const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
const pp = await phone.newPage();
for (const h of ['#/spielen', '#/spielen/bot', '#/spielen/endspiele', '#/spielen/vision', '#/analyse/brett', '#/spielen/endspiele/matt-leiter']) {
  await pp.goto(base + '/' + h);
  await pp.waitForTimeout(500);
  const w = await pp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('Handy ohne Seitenscroll ' + h, w <= 1, `+${w}px`);
}

ok('Keine Konsolenfehler', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
server?.kill();
console.log(failed ? `\n${failed} Fehler` : '\nALLES OK');
process.exit(failed ? 1 : 0);
