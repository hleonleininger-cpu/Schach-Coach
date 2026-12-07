import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { FILES, isPromotionMove, piecesOf, type Color, type PieceType } from '../../core/board';
import { settings } from '../services/settings';
import { useAtom } from '../services/store';
import { pieceUrl } from './pieces';

export interface Arrow {
  from: string;
  to: string;
  color?: string;
}
export type MarkKind = 'hint' | 'good' | 'bad' | 'select';
export interface Mark {
  sq: string;
  kind: MarkKind;
}

export interface BoardProps {
  fen: string;
  orientation?: Color;
  /** Legale Züge für die Seite am Zug. Ohne diese Angabe ist das Brett nur zum Ansehen. */
  dests?: Map<string, string[]>;
  lastMove?: [string, string] | null;
  arrows?: Arrow[];
  marks?: Mark[];
  onMove?: (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => void;
  /** Antippen eines Feldes (für Übungen ohne Figurenzüge). */
  onSquare?: (sq: string) => void;
  /** Animation des letzten Zugs; bei eigenen Zügen per Ziehen nicht nötig. */
  animateKey?: string | number;
  label?: string;
  /** Rechtsklick/Ziehen zeichnet Pfeile und Kreise (Analyse). */
  allowDraw?: boolean;
  /** Zeichenmodus für Touch: Ziehen zeichnet, statt Figuren zu bewegen. */
  drawMode?: boolean;
}

interface Shape {
  from: string;
  to: string; // gleich `from` = Kreis
  color: string;
}
const SHAPE_COLORS = { green: 'rgba(21,160,70,.85)', red: 'rgba(200,50,50,.85)', blue: 'rgba(40,110,210,.85)', yellow: 'rgba(235,170,0,.9)' };

const PROMO: ('q' | 'r' | 'n' | 'b')[] = ['q', 'r', 'b', 'n'];

function coords(sq: string, flipped: boolean): { x: number; y: number } {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  return flipped ? { x: 7 - f, y: r } : { x: f, y: 7 - r };
}

export function Board(props: BoardProps) {
  const { fen, orientation = 'w', dests, lastMove, arrows = [], marks = [], onMove, onSquare, animateKey, label, allowDraw, drawMode } = props;
  const flipped = orientation === 'b';
  const s = useAtom(settings);
  const svgRef = useRef<SVGSVGElement>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ sq: string; x: number; y: number; moved: boolean } | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [draft, setDraft] = useState<Shape | null>(null);
  const skipAnim = useRef(false);
  const prevFen = useRef(fen);

  const pieces = piecesOf(fen);
  const turnColor: Color = fen.split(' ')[1] === 'b' ? 'b' : 'w';

  // Auswahl zurücksetzen, sobald sich die Stellung ändert
  useEffect(() => {
    setSel(null);
    setDrag(null);
    setPromo(null);
    setShapes([]);
    setDraft(null);
  }, [fen]);

  // Zug animieren (nicht bei Zügen, die der Nutzer selbst gezogen hat)
  useLayoutEffect(() => {
    if (prevFen.current === fen) return;
    prevFen.current = fen;
    if (skipAnim.current) {
      skipAnim.current = false;
      return;
    }
    if (!s.animate || !lastMove || !svgRef.current) return;
    const [from, to] = lastMove;
    const a = coords(from, flipped);
    const b = coords(to, flipped);
    const el = svgRef.current.querySelector<SVGElement>(`[data-piece="${to}"]`);
    el?.animate?.([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: 'translate(0px, 0px)' }], { duration: 160, easing: 'ease-out' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, animateKey]);

  function squareAt(e: PointerEvent): string | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    const fx = ((e.clientX - r.left) / r.width) * 8;
    const fy = ((e.clientY - r.top) / r.height) * 8;
    if (fx < 0 || fy < 0 || fx >= 8 || fy >= 8) return null;
    const col = Math.floor(fx);
    const row = Math.floor(fy);
    return FILES[flipped ? 7 - col : col] + (flipped ? row + 1 : 8 - row);
  }

  function pointInBoard(e: PointerEvent): { x: number; y: number } {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 8, y: ((e.clientY - r.top) / r.height) * 8 };
  }

  function attempt(from: string, to: string): void {
    skipAnim.current = true;
    if (isPromotionMove(fen, from, to)) {
      setPromo({ from, to });
      return;
    }
    setSel(null);
    onMove?.(from, to);
  }

  function colorOf(e: PointerEvent): string {
    return e.shiftKey ? SHAPE_COLORS.red : e.ctrlKey || e.metaKey ? SHAPE_COLORS.blue : e.altKey ? SHAPE_COLORS.yellow : SHAPE_COLORS.green;
  }

  function down(e: PointerEvent): void {
    if (allowDraw && (e.button === 2 || drawMode)) {
      const q = squareAt(e);
      if (!q) return;
      setSel(null);
      setDraft({ from: q, to: q, color: colorOf(e) });
      svgRef.current?.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    if (shapes.length) setShapes([]);
    if (onSquare) {
      const q = squareAt(e);
      if (q) onSquare(q);
      if (!dests) return;
    }
    if (!dests || promo) return;
    const sq = squareAt(e);
    if (!sq) return;
    if (sel && sel !== sq && dests.get(sel)?.includes(sq)) {
      attempt(sel, sq);
      return;
    }
    if (dests.has(sq)) {
      setSel(sq);
      const p = pointInBoard(e);
      setDrag({ sq, x: p.x, y: p.y, moved: false });
      svgRef.current?.setPointerCapture(e.pointerId);
      e.preventDefault();
    } else {
      setSel(null);
    }
  }

  function move(e: PointerEvent): void {
    if (draft) {
      const q = squareAt(e);
      if (q && q !== draft.to) setDraft({ ...draft, to: q });
      return;
    }
    if (!drag) return;
    const p = pointInBoard(e);
    setDrag({ ...drag, x: p.x, y: p.y, moved: drag.moved || Math.hypot(p.x - drag.x, p.y - drag.y) > 0.12 });
  }

  function up(e: PointerEvent): void {
    if (draft) {
      const q = squareAt(e) ?? draft.to;
      const sh = { ...draft, to: q };
      setDraft(null);
      setShapes((cur) => {
        const same = (a: Shape) => a.from === sh.from && a.to === sh.to;
        return cur.some(same) ? cur.filter((a) => !same(a)) : [...cur, sh];
      });
      return;
    }
    if (!drag) return;
    const target = squareAt(e);
    const from = drag.sq;
    const moved = drag.moved;
    setDrag(null);
    if (moved && target && target !== from && dests?.get(from)?.includes(target)) attempt(from, target);
    else if (moved) setSel(null); // losgelassen ohne gültiges Ziel
    // ohne Bewegung: Figur bleibt ausgewählt (Antippen)
  }

  const targets = sel ? dests?.get(sel) ?? [] : [];
  const occupied = new Set(pieces.map((p) => p.sq));

  const squares = [];
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = FILES[f] + (r + 1);
      const { x, y } = coords(sq, flipped);
      const light = (f + r) % 2 === 1;
      squares.push(<rect key={sq} x={x} y={y} width="1" height="1" class={light ? 'sq-l' : 'sq-d'} />);
    }
  }

  const overlay = [];
  if (lastMove) {
    for (const sq of lastMove) {
      const c = coords(sq, flipped);
      overlay.push(<rect key={`last${sq}`} x={c.x} y={c.y} width="1" height="1" class="ov-last" />);
    }
  }
  for (const m of marks) {
    const c = coords(m.sq, flipped);
    overlay.push(<rect key={`m${m.sq}${m.kind}`} x={c.x} y={c.y} width="1" height="1" class={`ov-${m.kind}`} />);
  }
  if (sel) {
    const c = coords(sel, flipped);
    overlay.push(<rect key="sel" x={c.x} y={c.y} width="1" height="1" class="ov-select" />);
  }

  const dots = (s.moveDots === false ? [] : targets).map((t) => {
    const c = coords(t, flipped);
    return occupied.has(t) ? (
      <circle key={`t${t}`} cx={c.x + 0.5} cy={c.y + 0.5} r="0.46" class="dest-cap" />
    ) : (
      <circle key={`t${t}`} cx={c.x + 0.5} cy={c.y + 0.5} r="0.16" class="dest" />
    );
  });

  const labels = [];
  if (s.coords) {
    const isLight = (file: number, rank0: number) => (file + rank0) % 2 === 1;
    for (let i = 0; i < 8; i++) {
      const file = flipped ? 7 - i : i;
      const leftRank0 = flipped ? i : 7 - i;
      const leftFile0 = flipped ? 7 : 0;
      labels.push(
        <text key={`f${i}`} x={i + 0.93} y="7.93" class={isLight(file, flipped ? 7 : 0) ? 'coord on-l' : 'coord on-d'} text-anchor="end">
          {FILES[file]}
        </text>,
        <text key={`r${i}`} x="0.07" y={i + 0.2} class={isLight(leftFile0, leftRank0) ? 'coord on-l' : 'coord on-d'}>
          {leftRank0 + 1}
        </text>,
      );
    }
  }

  return (
    <svg
      ref={svgRef}
      class="board"
      viewBox="0 0 8 8"
      role="img"
      aria-label={label ?? 'Schachbrett'}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => (setDrag(null), setDraft(null))}
      onContextMenu={(e) => allowDraw && e.preventDefault()}
    >
      <g>{squares}</g>
      <g>{overlay}</g>
      <g>{dots}</g>
      <g>
        {pieces.map((p) => {
          const c = coords(p.sq, flipped);
          const isDrag = drag?.sq === p.sq && drag.moved;
          return (
            <image
              key={p.sq + p.color + p.type}
              data-piece={p.sq}
              href={pieceUrl(p.color, p.type as PieceType)}
              x={c.x}
              y={c.y}
              width="1"
              height="1"
              opacity={isDrag ? 0.35 : 1}
              style={{ cursor: dests?.has(p.sq) && p.color === turnColor ? 'grab' : 'default' }}
            />
          );
        })}
      </g>
      <g class="coords">{labels}</g>
      {[...shapes, ...(draft ? [draft] : [])].filter((a) => a.from === a.to).map((a, i) => {
        const c = coords(a.from, flipped);
        return <circle key={`c${i}`} cx={c.x + 0.5} cy={c.y + 0.5} r="0.44" fill="none" stroke={a.color} stroke-width="0.07" />;
      })}
      {[...arrows.map((a) => ({ from: a.from, to: a.to, color: a.color ?? 'rgba(255,170,0,.85)' })), ...shapes, ...(draft ? [draft] : [])]
        .filter((a) => a.from !== a.to)
        .map((a, i) => {
          const p = coords(a.from, flipped);
          const q = coords(a.to, flipped);
          const x1 = p.x + 0.5;
          const y1 = p.y + 0.5;
          const x2 = q.x + 0.5;
          const y2 = q.y + 0.5;
          const len = Math.hypot(x2 - x1, y2 - y1) || 1;
          const ux = (x2 - x1) / len;
          const uy = (y2 - y1) / len;
          const head = 0.38;
          const bx = x2 - ux * head;
          const by = y2 - uy * head;
          return (
            <g key={`a${i}`} class="arrow">
              <line x1={x1 + ux * 0.1} y1={y1 + uy * 0.1} x2={bx} y2={by} stroke={a.color} stroke-width="0.17" stroke-linecap="round" />
              <polygon points={`${x2},${y2} ${bx - uy * 0.22},${by + ux * 0.22} ${bx + uy * 0.22},${by - ux * 0.22}`} fill={a.color} />
            </g>
          );
        })}
      {drag?.moved &&
        (() => {
          const p = pieces.find((x) => x.sq === drag.sq);
          if (!p) return null;
          return <image href={pieceUrl(p.color, p.type as PieceType)} x={drag.x - 0.6} y={drag.y - 0.6} width="1.2" height="1.2" style={{ pointerEvents: 'none' }} />;
        })()}
      {promo && (
        <g>
          <rect x="0" y="0" width="8" height="8" fill="rgba(0,0,0,.45)" onClick={() => (setPromo(null), setSel(null))} />
          {PROMO.map((t, i) => {
            const color: Color = promo.to[1] === '8' ? 'w' : 'b';
            const c = coords(promo.to, flipped);
            const dir = c.y === 0 ? 1 : -1;
            const y = c.y + dir * i;
            return (
              <g
                key={t}
                class="promo-choice"
                onClick={() => {
                  const { from, to } = promo;
                  setPromo(null);
                  setSel(null);
                  onMove?.(from, to, t);
                }}
              >
                <rect x={c.x} y={y} width="1" height="1" fill="var(--panel)" stroke="var(--accent)" stroke-width="0.04" />
                <image href={pieceUrl(color, t)} x={c.x} y={y} width="1" height="1" />
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}
