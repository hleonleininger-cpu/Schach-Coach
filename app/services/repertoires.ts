import { STARTER } from '../../content/repertoires';
import { buildIndex, type OpeningIndex, type OpeningRow } from '../../core/openings';
import { buildCards, type RepCard, type Repertoire } from '../../core/repertoire';
import { isDue, isNew, newCard, review, type Grade, type SrsCard } from '../../core/srs';
import { kvGet, kvSet } from './db';

const CUSTOM_KEY = 'repCustom';
const SRS_KEY = 'srs';

export type SrsMap = Record<string, SrsCard>;

export async function loadRepertoires(): Promise<Repertoire[]> {
  const custom = await kvGet<Repertoire[]>(CUSTOM_KEY, []);
  return [...STARTER, ...custom];
}

export async function saveCustom(rep: Repertoire): Promise<void> {
  const all = await kvGet<Repertoire[]>(CUSTOM_KEY, []);
  const i = all.findIndex((r) => r.id === rep.id);
  if (i >= 0) all[i] = rep;
  else all.push(rep);
  await kvSet(CUSTOM_KEY, all);
}

export async function deleteCustom(id: string): Promise<void> {
  const all = await kvGet<Repertoire[]>(CUSTOM_KEY, []);
  await kvSet(CUSTOM_KEY, all.filter((r) => r.id !== id));
}

export const loadSrs = () => kvGet<SrsMap>(SRS_KEY, {});

export async function gradeCard(id: string, grade: Grade): Promise<SrsCard> {
  const map = await loadSrs();
  const next = review(map[id] ?? newCard(), grade);
  map[id] = next;
  await kvSet(SRS_KEY, map);
  return next;
}

export interface RepStats {
  total: number;
  due: number;
  fresh: number;
  learned: number;
}

export function statsFor(cards: RepCard[], srs: SrsMap, now = Date.now()): RepStats {
  let due = 0;
  let fresh = 0;
  let learned = 0;
  for (const c of cards) {
    const s = srs[c.id];
    if (isNew(s)) fresh++;
    else if (isDue(s, now)) due++;
    if (s && s.reps >= 3) learned++;
  }
  return { total: cards.length, due, fresh, learned };
}

export function cardsOf(reps: Repertoire[]): RepCard[] {
  return reps.flatMap(buildCards);
}

let indexPromise: Promise<OpeningIndex | null> | null = null;
export function loadOpeningIndex(): Promise<OpeningIndex | null> {
  indexPromise ??= fetch(`${import.meta.env.BASE_URL}data/openings.json`)
    .then((r) => (r.ok ? (r.json() as Promise<OpeningRow[]>) : Promise.reject(new Error('openings'))))
    .then(buildIndex)
    .catch(() => null);
  return indexPromise;
}
