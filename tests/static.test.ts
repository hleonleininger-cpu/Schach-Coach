import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveStatic } from '../scripts/static.mjs';

describe('resolveStatic (Windows-Pfade)', () => {
  const root = 'C:\\Users\\nilsl\\chess-coach\\dist';
  const w = path.win32;
  it('löst normale Dateien auf', () => {
    expect(resolveStatic(root, '/app.js', w)).toBe('C:\\Users\\nilsl\\chess-coach\\dist\\app.js');
    expect(resolveStatic(root, '/engine/stockfish-19-lite-single.wasm?x=1', w)).toBe('C:\\Users\\nilsl\\chess-coach\\dist\\engine\\stockfish-19-lite-single.wasm');
  });
  it('liefert index.html für / und Ordner', () => {
    expect(resolveStatic(root, '/', w)).toBe('C:\\Users\\nilsl\\chess-coach\\dist\\index.html');
    expect(resolveStatic(root, '/engine/', w)).toBe('C:\\Users\\nilsl\\chess-coach\\dist\\engine\\index.html');
  });
  it('blockt Ausbruch nach oben (auch mit Backslash und Prozent-Kodierung)', () => {
    for (const u of ['/../package.json', '/..\\package.json', '/%2e%2e/package.json', '/%2e%2e%5cpackage.json', '/engine/../../x', '/..%2f..%2fWindows/win.ini', '/C:\\Windows\\win.ini']) {
      expect(resolveStatic(root, u, w), u).toBeNull();
    }
  });
  it('blockt ungültige Kodierung und Null-Bytes', () => {
    expect(resolveStatic(root, '/%E0%A4%A', w)).toBeNull();
    expect(resolveStatic(root, '/a%00b', w)).toBeNull();
  });
  it('Geschwisterordner mit gleichem Präfix zählt nicht als innerhalb', () => {
    expect(resolveStatic(root, '/../dist-secret/x', w)).toBeNull();
  });
});

describe('resolveStatic (Linux/Mac-Pfade)', () => {
  const root = '/home/user/chess-coach/dist';
  it('funktioniert wie unter Windows', () => {
    expect(resolveStatic(root, '/app.js')).toBe('/home/user/chess-coach/dist/app.js');
    expect(resolveStatic(root, '/')).toBe('/home/user/chess-coach/dist/index.html');
    expect(resolveStatic(root, '/../package.json')).toBeNull();
    expect(resolveStatic(root, '/%2e%2e/package.json')).toBeNull();
    expect(resolveStatic(root, '/../dist-x/a')).toBeNull();
  });
});
