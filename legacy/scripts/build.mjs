import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

rmSync('dist-legacy', { recursive: true, force: true });
mkdirSync('dist-legacy/engine', { recursive: true });
await build({
  entryPoints: ['legacy/web/app.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist-legacy/app.js',
  sourcemap: true,
});
cpSync('legacy/web/index.html', 'dist-legacy/index.html');
cpSync('legacy/web/style.css', 'dist-legacy/style.css');
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  cpSync(`node_modules/stockfish/bin/${f}`, `dist-legacy/engine/${f}`);
}
console.log('dist-legacy/ gebaut');
