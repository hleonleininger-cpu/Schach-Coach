// Prüft alle Aufgaben in public/data: Jeder Zug muss legal sein, die Lösung muss zur Stellung passen.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { Chess } from 'chess.js';

const dir = 'public/data/puzzles';
if (!existsSync(dir)) { console.log('Keine Daten gefunden. Erst "npm run data" ausführen.'); process.exit(1); }
let total = 0, bad = 0;
const files = [...readdirSync(dir).map((f) => `${dir}/${f}`), 'public/data/starter.json', 'public/data/daily.json'];
for (const f of files) {
  for (const [id, fen, moves, rating, themes] of JSON.parse(readFileSync(f, 'utf8'))) {
    total++;
    try {
      const c = new Chess(fen);
      const mv = moves.split(' ');
      if (mv.length < 2 || mv.length % 2 === 1) throw new Error('Zuganzahl ungerade/gerade falsch: ' + mv.length);
      for (const m of mv) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
      if (!(rating > 0) || !themes) throw new Error('Wertung/Themen fehlen');
    } catch (e) {
      if (bad++ < 10) console.log('FEHLER', f, id, e.message);
    }
  }
}
console.log(`${total} Aufgaben geprüft, ${bad} fehlerhaft`);
process.exit(bad ? 1 : 0);
