import { describe, expect, it } from 'vitest';
import { fetchCloud, fetchTablebase, parseCloud, parseTablebase, pieceCount, tablebaseText } from '../core/online';

const json = (status: number, body: unknown) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe('Online-Hilfen', () => {
  it('zählt Steine', () => {
    expect(pieceCount('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1')).toBe(3);
    expect(pieceCount('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toBe(32);
  });

  it('liest die Tablebase-Antwort und dreht die Zugergebnisse um', () => {
    const t = parseTablebase({ category: 'win', dtz: 3, dtm: 7, moves: [{ uci: 'e2e4', san: 'e4', category: 'loss' }, { uci: 'a1a2', san: 'Ra2', category: 'draw' }] });
    expect(t?.category).toBe('win');
    expect(t?.moves[0].result).toBe('win');
    expect(t?.moves[1].result).toBe('draw');
    expect(tablebaseText('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1', t!)).toContain('Weiß gewinnt');
    expect(parseTablebase({})).toBeNull();
  });

  it('lehnt zu viele Steine ab, ohne das Netz zu fragen', async () => {
    let called = false;
    await expect(fetchTablebase('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', async () => ((called = true), { ok: true, status: 200, json: async () => ({}) }))).rejects.toThrow('7 Steine');
    expect(called).toBe(false);
  });

  it('meldet Fehler der Tablebase verständlich', async () => {
    await expect(fetchTablebase('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1', json(404, {}))).rejects.toThrow('Keine Daten');
    await expect(fetchTablebase('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1', json(500, {}))).rejects.toThrow('500');
  });

  it('liest die Cloud-Bewertung, 404 heißt "nichts gespeichert"', async () => {
    const ls = parseCloud({ depth: 40, pvs: [{ moves: 'e2e4 e7e5', cp: 20 }, { moves: 'd2d4', mate: 3 }] });
    expect(ls?.[0]).toMatchObject({ multipv: 1, depth: 40, cp: 20, pv: ['e2e4', 'e7e5'] });
    expect(ls?.[1].mate).toBe(3);
    expect(await fetchCloud('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1', json(404, {}))).toBeNull();
    await expect(fetchCloud('x', json(429, {}))).rejects.toThrow('429');
  });
});
