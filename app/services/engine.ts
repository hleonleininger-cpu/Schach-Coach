import { Engine, workerTransport } from '../../core/engine';

let enginePromise: Promise<Engine> | null = null;

/** Eine gemeinsame Stockfish-Instanz im Web Worker, startet beim ersten Bedarf. */
export function getEngine(): Promise<Engine> {
  enginePromise ??= (async () => {
    const e = new Engine(workerTransport(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`));
    await e.init(3);
    return e;
  })().catch((err) => {
    enginePromise = null;
    throw err;
  });
  return enginePromise;
}
