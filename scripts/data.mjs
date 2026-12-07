// Lädt die offenen Lichess-Daten (CC0) und baut daraus die Pakete für die App:
//   public/data/puzzles/r<Wertung>.json   Aufgaben, je 100 Wertungspunkte ein Paket
//   public/data/starter.json              kleines Startpaket, wird mit der App gecacht
//   public/data/daily.json                Pool für das Tagesrätsel
//   public/data/themes.json               Themen mit Anzahl
//   public/data/openings.json             Eröffnungsnamen mit ECO-Code
// Aufruf: npm run data   (Node 22.15 oder neuer, braucht Internet, dauert einige Minuten)
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync, renameSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { PassThrough } from 'node:stream';

const PUZZLE_URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const OPENING_URLS = ['a', 'b', 'c', 'd', 'e'].map((x) => `https://raw.githubusercontent.com/lichess-org/chess-openings/master/${x}.tsv`);
const CACHE = '.data-cache/lichess_db_puzzle.csv.zst';
const OUT = 'public/data';
const PER_BUCKET_THEME = 90; // so viele Aufgaben je Wertungspaket und Thema
const MIN_POP = 80, MIN_PLAYS = 150, MAX_DEV = 110;

mkdirSync('.data-cache', { recursive: true });
mkdirSync(`${OUT}/puzzles`, { recursive: true });

async function download(url, file) {
  if (existsSync(file) && statSync(file).size > 1e6) {
    console.log(`Cache gefunden: ${file}`);
    return;
  }
  console.log(`Lade ${url} ...`);
  // curl (auch unter Windows 10/11 vorhanden) nutzt Proxy-Einstellungen und kann fortsetzen
  const r = spawnSync('curl', ['-L', '--fail', '--retry', '5', '--retry-delay', '3', '-C', '-', '-o', file + '.part', url], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`Download fehlgeschlagen (curl Code ${r.status}). Prüfe die Internetverbindung.`);
  renameSync(file + '.part', file);
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const bucketOf = (rating) => Math.min(3000, Math.max(400, Math.floor(rating / 100) * 100));

async function puzzles() {
  await download(PUZZLE_URL, CACHE);
  // Die Datei besteht aus mehreren Zstd-Frames mit "Skippable Frames" dazwischen. Nodes eigener Dekoder
  // bricht daran ab, deshalb der reine JS-Dekoder fzstd, der blockweise liest.
  const { Decompress } = await import('fzstd');
  const lineStream = new PassThrough();
  const rl = createInterface({ input: lineStream, crlfDelay: Infinity });
  const dec = new Decompress((chunk, final) => {
    lineStream.write(Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength));
    if (final) lineStream.end();
  });
  (async () => {
    try {
      for await (const part of createReadStream(CACHE, { highWaterMark: 4 << 20 })) {
        dec.push(new Uint8Array(part.buffer, part.byteOffset, part.byteLength));
        if (lineStream.writableLength > 64e6) await new Promise((r) => lineStream.once('drain', r));
      }
      dec.push(new Uint8Array(0), true);
    } catch (e) {
      lineStream.destroy(e);
    }
  })();
  const lists = new Map(); // "bucket|theme" -> Aufgaben
  const themeCount = new Map();
  const dailyPool = [];
  const starterPool = [];
  let n = 0, kept = 0;

  const score = (p) => p.pop * 1e6 + p.plays;
  const trim = (arr, max) => { arr.sort((a, b) => score(b) - score(a)); arr.length = Math.min(arr.length, max); };

  for await (const line of rl) {
    if (n++ === 0 && line.startsWith('PuzzleId')) continue;
    const f = line.split(',');
    if (f.length < 8) continue;
    const [id, fen, moves, rating, dev, pop, plays, themes, , opening] = f;
    const p = { id, fen, moves, rating: +rating, dev: +dev, pop: +pop, plays: +plays, themes, opening: opening ?? '' };
    if (p.pop < MIN_POP || p.plays < MIN_PLAYS || p.dev > MAX_DEV) continue;
    kept++;
    const b = bucketOf(p.rating);
    for (const t of p.themes.split(' ')) {
      if (!t) continue;
      const key = `${b}|${t}`;
      let arr = lists.get(key);
      if (!arr) lists.set(key, (arr = []));
      arr.push(p);
      if (arr.length > PER_BUCKET_THEME * 5) trim(arr, PER_BUCKET_THEME * 2);
    }
    if (p.pop >= 94 && p.plays >= 1500 && p.rating >= 800 && p.rating <= 2200) dailyPool.push(p);
    if (p.pop >= 92 && p.plays >= 800 && p.rating >= 500 && p.rating <= 1700 && hash(p.id) % 400 === 0) starterPool.push(p);
    if (n % 1_000_000 === 0) console.log(`  ${(n / 1e6).toFixed(0)} Mio. Zeilen gelesen, ${kept} behalten`);
  }
  console.log(`${n} Zeilen gelesen, ${kept} erfüllen die Qualitätsregeln`);

  const byBucket = new Map();
  for (const [key, arr] of lists) {
    trim(arr, PER_BUCKET_THEME);
    const b = Number(key.split('|')[0]);
    let m = byBucket.get(b);
    if (!m) byBucket.set(b, (m = new Map()));
    for (const p of arr) m.set(p.id, p);
  }
  const row = (p) => [p.id, p.fen, p.moves, p.rating, p.themes, p.opening];
  const index = [];
  let total = 0;
  for (const [b, m] of [...byBucket].sort((a, c) => a[0] - c[0])) {
    const rows = [...m.values()].sort((a, c) => a.rating - c.rating || (a.id < c.id ? -1 : 1));
    writeFileSync(`${OUT}/puzzles/r${b}.json`, JSON.stringify(rows.map(row)));
    index.push({ bucket: b, count: rows.length });
    total += rows.length;
    for (const p of rows) for (const t of p.themes.split(' ')) if (t) themeCount.set(t, (themeCount.get(t) ?? 0) + 1);
  }
  console.log(`${total} Aufgaben in ${index.length} Paketen`);

  dailyPool.sort((a, c) => hash(a.id) - hash(c.id));
  writeFileSync(`${OUT}/daily.json`, JSON.stringify(dailyPool.slice(0, 730).map(row)));
  starterPool.sort((a, c) => a.rating - c.rating);
  writeFileSync(`${OUT}/starter.json`, JSON.stringify(starterPool.slice(0, 160).map(row)));
  writeFileSync(`${OUT}/themes.json`, JSON.stringify({ buckets: index, themes: [...themeCount].sort((a, c) => c[1] - a[1]) }));
  console.log(`Tagesrätsel-Pool: ${Math.min(730, dailyPool.length)}, Startpaket: ${Math.min(160, starterPool.length)}`);
}

async function openings() {
  const all = [];
  for (const url of OPENING_URLS) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const text = await res.text();
    for (const line of text.split('\n').slice(1)) {
      const [eco, name, pgn] = line.split('\t');
      if (eco && name && pgn) all.push([eco.trim(), name.trim(), pgn.trim()]);
    }
  }
  writeFileSync(`${OUT}/openings.json`, JSON.stringify(all));
  console.log(`${all.length} Eröffnungen`);
}

const only = process.argv[2];
if (!only || only === 'openings') await openings();
if (!only || only === 'puzzles') await puzzles();
console.log('Fertig.');
