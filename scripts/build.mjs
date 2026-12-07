import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/engine', { recursive: true });
await build({
  entryPoints: ['web/app.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist/app.js',
  sourcemap: true,
});
cpSync('web/index.html', 'dist/index.html');
cpSync('web/style.css', 'dist/style.css');
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  cpSync(`node_modules/stockfish/bin/${f}`, `dist/engine/${f}`);
}
console.log('dist/ gebaut');
