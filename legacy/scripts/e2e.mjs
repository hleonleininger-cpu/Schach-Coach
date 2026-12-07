// Browser-Test: echte Stockfish-Engine im Browser, Claude-API und Bildschirmfreigabe sind gemockt.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';

const port = 5199;
const server = spawn('node', ['scripts/serve.mjs', '--root=dist-legacy'], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
const apiCalls = [];
let visionContext = 'bot_game';

await page.route('https://api.anthropic.com/**', async (route) => {
  const body = JSON.parse(route.request().postData());
  const hasImage = JSON.stringify(body.messages).includes('"type":"image"');
  apiCalls.push(hasImage ? 'vision' : 'coach');
  const text = hasImage
    ? JSON.stringify({ placement: '6k1/5ppp/8/8/8/8/5PPP/R5K1', side_to_move: 'w', context: visionContext, confidence: 'high', notes: '' })
    : 'Weiß setzt mit Ra8 Matt: Die schwarze Grundreihe ist durch die eigenen Bauern blockiert (Grundreihenmatt).';
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text }] }) });
});

await page.addInitScript(() => {
  navigator.mediaDevices.getDisplayMedia = async () => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600;
    const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 800, 600);
    setInterval(() => g.fillRect(0, 0, 1, 1), 100);
    return c.captureStream(10);
  };
});

const fail = (m) => { console.error('FEHLER:', m); process.exitCode = 1; };
await page.goto(`http://localhost:${port}/`);
await page.fill('#apiKey', 'test-key');
await page.click('#share');
await page.waitForFunction(() => !document.getElementById('snap').disabled);

// 1) Bot-Modus: Foto -> Lesen -> Engine -> Coach
await page.selectOption('#mode', 'bot');
await page.click('#snap');
await page.waitForFunction(() => document.getElementById('coach').textContent.includes('Grundreihenmatt'), null, { timeout: 60000 });
const lines = await page.textContent('#lines');
const evalText = await page.textContent('#evaltext');
console.log('Bot-Modus Eval:', evalText, '| Linien:', lines.split('\n')[0]);
if (!/Ra8#/.test(lines)) fail('Ra8# nicht in den Linien');
if (!/Matt in 1/.test(evalText)) fail('Matt in 1 nicht erkannt');
await page.screenshot({ path: process.argv[2] ?? 'e2e-bot.png' });

// 2) Modus "echte Partie": keine API-Aufrufe, Hilfe gesperrt
const before = apiCalls.length;
await page.selectOption('#mode', 'live_human');
await page.click('#snap');
await page.waitForTimeout(500);
if (apiCalls.length !== before) fail('API-Aufruf trotz gesperrtem Modus');
if (!(await page.textContent('#coach')).includes('keine Zugvorschläge')) fail('Sperrtext fehlt');
for (const id of ['h1', 'h2', 'h3', 'stuck', 'analyze']) if (!(await page.isDisabled('#' + id))) fail(id + ' nicht deaktiviert');
if ((await page.textContent('#lines')).trim() !== '') fail('Linien noch sichtbar im gesperrten Modus');
console.log('Sperre Modus live_human: ok');

// 3) Erlaubter Modus, aber Screenshot zeigt Partie gegen Menschen: lesen ja, Engine/Coach nein
visionContext = 'live_game_vs_human';
await page.selectOption('#mode', 'bot');
await page.click('#snap');
await page.waitForFunction(() => document.getElementById('status').textContent === 'Gesperrt.', null, { timeout: 20000 });
if (apiCalls.filter((c) => c === 'vision').length !== 2) fail('Erwartet: zweiter Vision-Aufruf');
const calls = apiCalls.join(',');
if (apiCalls.filter((c) => c === 'coach').length !== 1) fail('Coach nach Sperre aufgerufen: ' + calls);
if ((await page.textContent('#lines')).trim() !== '') fail('Linien trotz Erkennung "Partie gegen Mensch"');
console.log('Sperre per Screenshot-Erkennung: ok | API-Aufrufe:', calls);

await browser.close();
server.kill();
