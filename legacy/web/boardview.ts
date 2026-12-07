const GLYPH: Record<string, string> = {
  K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟',
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};

export interface BoardOpts {
  flip?: boolean;
  /** Züge in UCI, werden als Felder hervorgehoben */
  best?: string | null;
  played?: string | null;
  last?: string | null;
  selected?: string | null;
  targets?: string[];
  onSquare?: (square: string) => void;
}

export function drawBoard(el: HTMLElement, fen: string, o: BoardOpts = {}): void {
  el.textContent = '';
  el.classList.add('board');
  const rows = fen.split(' ')[0].split('/');
  if (rows.length !== 8) return;
  const grid = rows.map((r) => {
    const out: string[] = [];
    for (const ch of r) /\d/.test(ch) ? out.push(...Array(Number(ch)).fill('')) : out.push(ch);
    return out;
  });
  const sq = (u?: string | null) => (u ? [u.slice(0, 2), u.slice(2, 4)] : []);
  const best = new Set(sq(o.best));
  const played = new Set(sq(o.played));
  const last = new Set(sq(o.last));
  const targets = new Set(o.targets ?? []);
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const rr = o.flip ? 7 - r : r;
      const ff = o.flip ? 7 - f : f;
      const name = 'abcdefgh'[ff] + (8 - rr);
      const piece = grid[rr][ff];
      const d = document.createElement('div');
      d.className = 'sq ' + ((rr + ff) % 2 === 0 ? 'l' : 'd');
      if (best.has(name)) d.classList.add('hl');
      if (played.has(name)) d.classList.add('hl2');
      if (last.has(name)) d.classList.add('last');
      if (o.selected === name) d.classList.add('sel');
      if (targets.has(name)) d.classList.add('tgt');
      if (piece) {
        const s = document.createElement('span');
        s.className = piece === piece.toUpperCase() ? 'w' : 'b';
        s.textContent = GLYPH[piece] ?? '?';
        d.appendChild(s);
      }
      if (o.onSquare) {
        d.classList.add('click');
        d.addEventListener('click', () => o.onSquare!(name));
      }
      el.appendChild(d);
    }
  }
}
