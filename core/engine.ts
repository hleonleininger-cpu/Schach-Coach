/** Minimale Schnittstelle zur Engine, damit Browser (Worker) und Node-Tests dieselbe Klasse nutzen. */
export interface Transport {
  send(cmd: string): void;
  onLine(cb: (line: string) => void): void;
  terminate(): void;
}

export interface Line {
  multipv: number;
  depth: number;
  /** Bewertung in Centipawns aus Sicht von Weiß */
  cp?: number;
  /** Matt in n Zügen aus Sicht von Weiß (negativ = Schwarz setzt matt) */
  mate?: number;
  /** Variante in UCI-Notation */
  pv: string[];
}

export interface AnalyzeOptions {
  depth?: number;
  multipv?: number;
  onUpdate?: (lines: Line[]) => void;
}

export class Engine {
  private listeners = new Set<(l: string) => void>();
  private busy: Promise<unknown> | null = null;
  private multipv = 3;

  constructor(private t: Transport) {
    t.onLine((chunk) => {
      for (const l of chunk.split('\n')) {
        const line = l.trim();
        if (line) this.listeners.forEach((f) => f(line));
      }
    });
  }

  private waitFor(pred: (l: string) => boolean): Promise<string> {
    return new Promise((resolve) => {
      const f = (l: string) => {
        if (pred(l)) {
          this.listeners.delete(f);
          resolve(l);
        }
      };
      this.listeners.add(f);
    });
  }

  async init(multipv = 3): Promise<void> {
    const ok = this.waitFor((l) => l === 'uciok');
    this.t.send('uci');
    await ok;
    this.multipv = -1;
    await this.setMultiPV(multipv);
  }

  async setMultiPV(n: number): Promise<void> {
    if (n === this.multipv) return;
    this.multipv = n;
    this.t.send(`setoption name MultiPV value ${n}`);
    const ready = this.waitFor((l) => l === 'readyok');
    this.t.send('isready');
    await ready;
  }

  /** UCI-Option setzen (z. B. UCI_LimitStrength, UCI_Elo) und auf die Bestätigung warten. */
  async setOption(name: string, value: string | number | boolean): Promise<void> {
    this.t.send(`setoption name ${name} value ${value}`);
    const ready = this.waitFor((l) => l === 'readyok');
    this.t.send('isready');
    await ready;
  }

  async analyze(fen: string, opts: AnalyzeOptions = {}): Promise<Line[]> {
    if (this.busy) {
      this.t.send('stop');
      await this.busy;
    }
    if (opts.multipv) await this.setMultiPV(opts.multipv);
    const depth = opts.depth ?? 16;
    const whiteToMove = fen.split(' ')[1] !== 'b';
    const lines = new Map<number, Line>();

    const onInfo = (l: string) => {
      if (!l.startsWith('info ') || !l.includes(' pv ')) return;
      const tok = l.split(' ');
      const num = (key: string) => {
        const i = tok.indexOf(key);
        return i >= 0 ? Number(tok[i + 1]) : undefined;
      };
      const multipv = num('multipv') ?? 1;
      const depthNow = num('depth') ?? 0;
      const si = tok.indexOf('score');
      if (si < 0) return;
      const kind = tok[si + 1];
      const val = Number(tok[si + 2]);
      if (kind !== 'cp' && kind !== 'mate') return;
      const sign = whiteToMove ? 1 : -1;
      const line: Line = {
        multipv,
        depth: depthNow,
        pv: tok.slice(tok.indexOf('pv') + 1),
      };
      if (kind === 'cp') line.cp = val * sign;
      else line.mate = val * sign;
      lines.set(multipv, line);
      opts.onUpdate?.(sorted());
    };
    const sorted = () => [...lines.values()].sort((a, b) => a.multipv - b.multipv);

    this.listeners.add(onInfo);
    const done = this.waitFor((l) => l.startsWith('bestmove'));
    this.busy = done;
    this.t.send(`position fen ${fen}`);
    this.t.send(`go depth ${depth}`);
    await done;
    this.listeners.delete(onInfo);
    this.busy = null;
    return sorted();
  }

  stop(): void {
    this.t.send('stop');
  }

  terminate(): void {
    this.t.terminate();
  }
}

/** Gewinnchance für Weiß in Prozent (Lichess-Formel). */
export function winPercent(line: Pick<Line, 'cp' | 'mate'>): number {
  if (line.mate !== undefined) return line.mate > 0 ? 100 : 0;
  const cp = line.cp ?? 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function formatEval(line: Pick<Line, 'cp' | 'mate'>): string {
  if (line.mate !== undefined) {
    return line.mate > 0 ? `Matt in ${line.mate} für Weiß` : `Matt in ${-line.mate} für Schwarz`;
  }
  const v = (line.cp ?? 0) / 100;
  return (v > 0 ? '+' : '') + v.toFixed(2);
}

export function workerTransport(url: string): Transport {
  const w = new Worker(url);
  return {
    send: (c) => w.postMessage(c),
    onLine: (cb) => {
      w.onmessage = (e) => cb(String(e.data));
    },
    terminate: () => w.terminate(),
  };
}
