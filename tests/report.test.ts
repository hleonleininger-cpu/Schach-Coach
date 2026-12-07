import { describe, expect, it } from 'vitest';
import { DAY_MS, buildReport, reportDue, type GameRecord, type MistakeRecord } from '../core/report';
import { MemoryKV, Store } from '../core/store';

const game = (i: number, over: Partial<GameRecord> = {}): GameRecord => ({
  id: 'g' + i, date: 1_000_000 + i, color: 'w', result: '1-0', accuracy: 70, moves: 40,
  inaccuracies: 3, mistakes: 2, blunders: 1, reported: false, ...over,
});
const mistake = (gameId: string, category: MistakeRecord['category'], over: Partial<MistakeRecord> = {}): MistakeRecord => ({
  gameId, date: 0, ply: 10, color: 'w', phase: 'middlegame', category, severity: 'mistake',
  fen: 'x', played: 'Nf3', best: 'e4', drop: 25, ...over,
});

describe('reportDue', () => {
  it('nicht fällig ohne neue Partien', () => {
    expect(reportDue([], null, 9e9)).toBe(false);
    expect(reportDue([game(1, { reported: true })], null, 9e9)).toBe(false);
  });
  it('fällig nach 5 neuen Partien', () => {
    const gs = [1, 2, 3, 4, 5].map((i) => game(i));
    expect(reportDue(gs, Date.now(), Date.now())).toBe(true);
    expect(reportDue(gs.slice(0, 4), Date.now(), Date.now())).toBe(false);
  });
  it('fällig nach einem Tag mit mindestens einer neuen Partie', () => {
    const g = [game(1)];
    expect(reportDue(g, 1_000_000, 1_000_000 + DAY_MS - 1)).toBe(false);
    expect(reportDue(g, 1_000_000, 1_000_000 + DAY_MS)).toBe(true);
    expect(reportDue(g, null, g[0].date + DAY_MS)).toBe(true);
  });
});

describe('buildReport', () => {
  it('findet den häufigsten Fehler und die Phase', () => {
    const gs = [game(1), game(2, { result: '0-1' }), game(3, { result: '1/2-1/2' })];
    const ms = [
      mistake('g1', 'material_loss'), mistake('g1', 'material_loss'), mistake('g2', 'material_loss'),
      mistake('g2', 'tactic_missed', { phase: 'endgame' }), mistake('g3', 'opening', { severity: 'inaccuracy', phase: 'opening' }),
      mistake('fremd', 'mate_missed'),
    ];
    const r = buildReport(gs, ms, 5);
    expect(r.games).toBe(3);
    expect(r.score).toEqual({ wins: 1, losses: 1, draws: 1 });
    expect(r.categories[0].category).toBe('material_loss');
    expect(r.categories.find((c) => c.category === 'mate_missed')).toBeUndefined();
    expect(r.phases[0].phase).toBe('middlegame');
    expect(r.themes).toContain('hangingPiece');
    expect(r.summary).toContain('Material eingestellt');
  });
  it('kommt mit leeren Daten klar', () => {
    const r = buildReport([], [], 1);
    expect(r.games).toBe(0);
    expect(r.categories).toEqual([]);
  });
});

describe('Store', () => {
  it('speichert Partien und Fehler, markiert Berichte', () => {
    const s = new Store(new MemoryKV());
    s.addGame(game(1), [mistake('g1', 'opening')]);
    s.addGame(game(2), []);
    expect(s.games().length).toBe(2);
    expect(s.mistakes().length).toBe(1);
    s.markReported(['g1']);
    expect(s.games().find((g) => g.id === 'g1')!.reported).toBe(true);
    expect(s.games().find((g) => g.id === 'g2')!.reported).toBe(false);
    expect(s.puzzleRating()).toBe(1200);
    s.setPuzzleRating(1234.6);
    expect(s.puzzleRating()).toBe(1235);
  });
  it('überlebt kaputte Daten', () => {
    const kv = new MemoryKV();
    kv.setItem('cc_games', '{kaputt');
    expect(new Store(kv).games()).toEqual([]);
  });
});
