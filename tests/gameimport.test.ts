import { describe, expect, it } from 'vitest';
import { fromChessCom, fromLichessPgn, gameFromPgn, latestArchives, myColor, parseClocks, splitPgns } from '../core/gameimport';

const LI = `[Event "Rated Blitz game"]
[Site "https://lichess.org/AbCd1234"]
[Date "2025.03.02"]
[White "Alice"]
[Black "Bob"]
[Result "1-0"]
[UTCDate "2025.03.02"]
[UTCTime "18:30:05"]
[WhiteElo "1500"]
[BlackElo "1480"]
[TimeControl "180+0"]

1. e4 { [%clk 0:03:00] } e5 { [%clk 0:03:00] } 2. Nf3 { [%clk 0:02:58] } Nc6 { [%clk 0:02:57] } 3. Bb5 { [%clk 0:02:50] } a6 { [%clk 0:02:50.5] } 1-0

[Event "Rated Rapid game"]
[Site "https://lichess.org/Zz9y8x7w"]
[White "Bob"]
[Black "Alice"]
[Result "0-1"]
[UTCDate "2025.03.03"]
[UTCTime "10:00:00"]
[TimeControl "600+0"]

1. d4 d5 2. c4 e6 0-1
`;

describe('Import', () => {
  it('trennt mehrere Partien und liest Kopfdaten', () => {
    expect(splitPgns(LI)).toHaveLength(2);
    const games = fromLichessPgn(LI);
    expect(games.map((g) => g.id)).toEqual(['li-AbCd1234', 'li-Zz9y8x7w']);
    expect(games[0]).toMatchObject({ white: 'Alice', black: 'Bob', whiteElo: 1500, result: '1-0', timeClass: 'blitz', source: 'lichess' });
    expect(games[1].timeClass).toBe('rapid');
    expect(new Date(games[0].date).toISOString()).toBe('2025-03-02T18:30:05.000Z');
  });
  it('trennt Kopf und Zugtext nicht, auch ohne Event-Tag', () => {
    const t = '[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0\n\n[White "C"]\n[Black "D"]\n\n1. d4 d5 2. c4 e6 *';
    const parts = splitPgns(t);
    expect(parts).toHaveLength(2);
    expect(fromLichessPgn(t).map((g) => g.white)).toEqual(['A', 'C']);
    expect(splitPgns('1. e4 e5 2. Nf3 Nc6\n\n1. d4 d5 2. c4 e6')).toHaveLength(2);
  });
  it('liest Uhren in Sekunden', () => {
    expect(parseClocks(splitPgns(LI)[0])).toEqual([180, 180, 178, 177, 170, 170.5]);
  });
  it('erkennt meine Seite ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    const g = fromLichessPgn(LI)[0];
    expect(myColor(g, ['alice'])).toBe('w');
    expect(myColor(g, ['BOB'])).toBe('b');
    expect(myColor(g, ['carol'])).toBeNull();
  });
  it('Chess.com-Antwort wird umgewandelt', () => {
    const json = { games: [{ url: 'https://www.chess.com/game/live/123456789', pgn: '[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "2025.01.05"]\n[White "A"]\n[Black "B"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 0-1', end_time: 1736100000, time_class: 'rapid' }, { url: 'x' }] };
    const g = fromChessCom(json);
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ id: 'cc-123456789', source: 'chesscom', timeClass: 'rapid', date: 1736100000000, result: '0-1' });
  });
  it('wählt die letzten Monatsarchive', () => {
    const a = ['https://api.chess.com/pub/player/x/games/2025/01', 'https://api.chess.com/pub/player/x/games/2025/03', 'https://api.chess.com/pub/player/x/games/2025/02'];
    expect(latestArchives(a, 2)).toEqual([a[1], a[2]]);
  });
  it('zu kurze oder kaputte Partien werden verworfen', () => {
    expect(gameFromPgn('1. e4 *', 'pgn')).toBeNull();
    expect(gameFromPgn('Unsinn', 'pgn')).toBeNull();
  });
});
