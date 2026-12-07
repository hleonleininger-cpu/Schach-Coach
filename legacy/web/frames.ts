/** Fotos der Aufzeichnung. Liegen nur lokal in IndexedDB und werden nach der Auswertung gelöscht. */
export interface Frame {
  id?: number;
  t: number;
  data: string; // JPEG als Data-URL
  final?: boolean;
}

const DB = 'cc_frames';
const STORE = 'frames';
export const MAX_FRAMES = 40;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const r = fn(t.objectStore(STORE));
        t.oncomplete = () => { db.close(); resolve(r.result); };
        t.onerror = () => { db.close(); reject(t.error); };
        t.onabort = () => { db.close(); reject(t.error); };
      }),
  );
}

export async function allFrames(): Promise<Frame[]> {
  try {
    return await tx<Frame[]>('readonly', (s) => s.getAll());
  } catch {
    return [];
  }
}

export async function addFrame(f: Frame): Promise<void> {
  await tx('readwrite', (s) => s.add(f));
  const all = await allFrames();
  // Älteste normale Fotos löschen, wenn die Grenze überschritten ist (das letzte Foto bleibt immer)
  const extra = all.length - MAX_FRAMES;
  if (extra > 0) {
    const old = all.filter((x) => !x.final).slice(0, extra);
    for (const o of old) await tx('readwrite', (s) => s.delete(o.id!));
  }
}

export async function clearFrames(): Promise<void> {
  try {
    await tx('readwrite', (s) => s.clear());
  } catch {
    /* nichts zu löschen */
  }
}
