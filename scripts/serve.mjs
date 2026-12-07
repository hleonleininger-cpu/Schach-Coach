import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveStatic } from './static.mjs';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.map': 'application/json',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};
const rootArg = process.argv.find((a) => a.startsWith('--root='));
const root = fileURLToPath(new URL('../' + (rootArg ? rootArg.slice(7) : 'dist') + '/', import.meta.url));
const port = Number(process.env.PORT ?? 5173);
const url = `http://localhost:${port}`;

const server = createServer(async (req, res) => {
  const file = resolveStatic(root, req.url ?? '/');
  if (!file) {
    res.writeHead(403).end('verboten');
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': types[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    }).end(body);
  } catch {
    res.writeHead(404).end('nicht gefunden');
  }
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`Port ${port} ist belegt. Läuft der Coach vielleicht schon? Dann öffne einfach ${url}`);
  } else {
    console.error(e.message);
  }
  process.exit(1);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Schach-Coach läuft: ${url}`);
  console.log('Zum Beenden dieses Fenster schließen oder Strg+C drücken.');
  if (process.argv.includes('--open')) {
    const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    try {
      spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
    } catch { /* Browser bitte selbst öffnen */ }
  }
});
