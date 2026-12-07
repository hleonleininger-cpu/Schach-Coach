import Dexie from 'dexie';
import { dayKey, levelOf, streakOf } from '../../core/progress';
import { account, onAccountChange, supabase, weekStart } from './cloud';
import { db, kvGet, kvSet, type ActivityRow, type DailyRow, type KvRow, type MissedRow } from './db';
import { Atom } from './store';

/**
 * Abgleich mit der Cloud. Jedes Stück Daten ist ein Dokument mit Zeitstempel, der neuere Stand gewinnt.
 * Versuchs-Protokolle (attempts) bleiben auf dem Gerät.
 */

export interface SyncState {
  running: boolean;
  last?: number;
  error?: string;
}
export const syncState = new Atom<SyncState>({ running: false });

interface Doc {
  id: string;
  at: number;
  data: unknown;
}

const MAX_MISSED = 300;
const LOCAL_PREFIX = 'local:';

async function localDocs(): Promise<Map<string, Doc>> {
  const out = new Map<string, Doc>();
  for (const r of await db.kv.toArray()) {
    if (r.key.startsWith(LOCAL_PREFIX)) continue;
    out.set(`kv:${r.key}`, { id: `kv:${r.key}`, at: r.updatedAt, data: r.value });
  }
  for (const r of await db.activity.toArray()) out.set(`act:${r.day}`, { id: `act:${r.day}`, at: r.updatedAt, data: r });
  for (const r of await db.daily.toArray()) out.set(`daily:${r.day}`, { id: `daily:${r.day}`, at: r.at, data: r });
  const missed = await db.missed.orderBy('at').reverse().limit(MAX_MISSED).toArray();
  for (const r of missed) out.set(`miss:${r.id}`, { id: `miss:${r.id}`, at: r.at, data: r });
  return out;
}

async function applyRemote(doc: Doc): Promise<void> {
  const [kind, ...rest] = doc.id.split(':');
  const key = rest.join(':');
  const data = doc.data as Record<string, unknown> | null;
  switch (kind) {
    case 'kv':
      await db.kv.put({ key, value: doc.data, updatedAt: doc.at } satisfies KvRow);
      break;
    case 'act':
      await db.activity.put({ ...(data as unknown as ActivityRow), updatedAt: doc.at });
      break;
    case 'daily':
      await db.daily.put(data as unknown as DailyRow);
      break;
    case 'miss':
      if (data?.gone) await db.missed.delete(key);
      else await db.missed.put(data as unknown as MissedRow);
      break;
  }
}

// --- Löschungen bei "verpasste Aufgaben" müssen auch in die Cloud wandern.
const TOMB_KEY = `${LOCAL_PREFIX}tombs`;
type Tomb = { id: string; at: number };
let applying = false;

db.missed.hook('deleting', (pk) => {
  if (applying) return;
  // Außerhalb der laufenden Transaktion, sonst fehlt dem Zugriff auf `kv` der Speicher im Transaktionsumfang.
  void Dexie.ignoreTransaction(async () => {
    const tombs = await kvGet<Tomb[]>(TOMB_KEY, []);
    tombs.push({ id: String(pk), at: Date.now() });
    await kvSet(TOMB_KEY, tombs.slice(-500));
  });
});

let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;

export function schedulePush(delay = 4000): void {
  if (account.get().status !== 'in' || account.get().foreign) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), delay);
}

for (const t of [db.kv, db.activity, db.daily, db.missed]) {
  t.hook('creating', () => {
    if (!applying) schedulePush();
  });
  t.hook('updating', () => {
    if (!applying) schedulePush();
  });
}

async function pullAll(userId: string): Promise<Map<string, Doc>> {
  const out = new Map<string, Doc>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('chess_sync')
      .select('doc_id,data,updated_at')
      .eq('user_id', userId)
      .order('doc_id')
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) out.set(r.doc_id as string, { id: r.doc_id as string, at: Number(r.updated_at), data: r.data });
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function syncNow(): Promise<void> {
  const acc = account.get();
  if (running || acc.status !== 'in' || acc.foreign || !acc.id || !navigator.onLine) return;
  running = true;
  syncState.set({ ...syncState.get(), running: true, error: undefined });
  try {
    const remote = await pullAll(acc.id);
    const local = await localDocs();
    const tombs = await kvGet<Tomb[]>(TOMB_KEY, []);
    for (const t of tombs) {
      const id = `miss:${t.id}`;
      const r = remote.get(id);
      if (!r || r.at < t.at) local.set(id, { id, at: t.at, data: { gone: true } });
    }

    const toPush: Doc[] = [];
    const toApply: Doc[] = [];
    for (const [id, l] of local) {
      const r = remote.get(id);
      if (!r || l.at > r.at) toPush.push(l);
    }
    for (const [id, r] of remote) {
      const l = local.get(id);
      if (!l || r.at > l.at) toApply.push(r);
    }

    applying = true;
    try {
      for (const d of toApply) {
        if (d.id.startsWith('miss:') && (d.data as { gone?: boolean } | null)?.gone && !(await db.missed.get(d.id.slice(5)))) continue;
        await applyRemote(d);
      }
    } finally {
      applying = false;
    }

    for (let i = 0; i < toPush.length; i += 100) {
      const rows = toPush.slice(i, i + 100).map((d) => ({ user_id: acc.id, doc_id: d.id, data: d.data ?? null, updated_at: d.at }));
      const { error } = await supabase.from('chess_sync').upsert(rows);
      if (error) throw new Error(error.message);
    }
    if (tombs.length) {
      applying = true;
      try {
        await kvSet(TOMB_KEY, []);
      } finally {
        applying = false;
      }
    }
    await publishStats(acc.id);
    syncState.set({ running: false, last: Date.now() });
  } catch (e) {
    syncState.set({ ...syncState.get(), running: false, error: e instanceof Error ? e.message : String(e) });
  } finally {
    running = false;
  }
}

/** Zahlen für Freunde: Wertung, Stufe, Serie, Bestwerte, Wochen-XP. */
async function publishStats(userId: string): Promise<void> {
  const acts = await db.activity.toArray();
  const total = acts.reduce((a, d) => a + d.xp, 0);
  const ratings = await kvGet<{ overall?: { rating?: number } }>('puzzleRatings', {});
  const best = await kvGet<Record<string, number>>('rushBest', {});
  const ws = weekStart();
  const inWeek = acts.filter((a) => a.day >= ws);
  await supabase.from('chess_stats').upsert({
    user_id: userId,
    rating: Math.max(0, Math.min(4000, Math.round(ratings.overall?.rating ?? 1200))),
    level: levelOf(total).level,
    streak: streakOf(acts, dayKey()),
    best_rush3: Math.min(1000, best['3'] ?? best['rush3'] ?? 0),
    best_rush5: Math.min(1000, best['5'] ?? best['rush5'] ?? 0),
    best_survival: Math.min(1000, best['survival'] ?? 0),
    updated_at: new Date().toISOString(),
  });
  await supabase.from('chess_weekly').upsert({
    user_id: userId,
    week_start: ws,
    xp: Math.min(200000, inWeek.reduce((a, d) => a + d.xp, 0)),
    puzzles: Math.min(100000, inWeek.reduce((a, d) => a + d.puzzles, 0)),
    updated_at: new Date().toISOString(),
  });
}

let wired = false;
export function startSync(): void {
  if (wired) return;
  wired = true;
  onAccountChange((a) => {
    if (a.status === 'in' && !a.foreign) void syncNow();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow();
  });
  addEventListener('online', () => void syncNow());
  if (account.get().status === 'in') void syncNow();
}
