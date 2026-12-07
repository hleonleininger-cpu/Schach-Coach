// Kopiert die Stockfish-Dateien aus node_modules nach public/engine (wird beim Start/Build automatisch ausgeführt).
import { cpSync, mkdirSync } from 'node:fs';

mkdirSync('public/engine', { recursive: true });
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  cpSync(`node_modules/stockfish/bin/${f}`, `public/engine/${f}`);
}
