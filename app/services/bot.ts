import { isFullStrength, pickMove, type BotLevel } from '../../core/bot';
import { getBotEngine } from './engine';

/** Zug des Bots in UCI-Schreibweise. */
export async function botMove(fen: string, level: BotLevel): Promise<string> {
  const e = await getBotEngine();
  if (level.mode === 'limit') {
    if (isFullStrength(level)) await e.setOption('UCI_LimitStrength', false);
    else {
      await e.setOption('UCI_LimitStrength', true);
      await e.setOption('UCI_Elo', level.elo);
    }
    const lines = await e.analyze(fen, { depth: level.depth, multipv: 1 });
    if (lines[0]?.pv[0]) return lines[0].pv[0];
  }
  await e.setOption('UCI_LimitStrength', false);
  const lines = await e.analyze(fen, { depth: level.depth, multipv: 6 });
  return pickMove(fen, lines, level);
}
