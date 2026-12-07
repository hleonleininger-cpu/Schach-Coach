import { useEffect, useState } from 'preact/hooks';

/** Kleiner reaktiver Speicher: Wert lesen, setzen, abonnieren. */
export class Atom<T> {
  private listeners = new Set<(v: T) => void>();
  constructor(private value: T) {}
  get(): T {
    return this.value;
  }
  set(next: T): void {
    this.value = next;
    for (const l of this.listeners) l(next);
  }
  update(patch: Partial<T> extends T ? Partial<T> : never): void {
    this.set({ ...this.value, ...patch });
  }
  subscribe(l: (v: T) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

export function useAtom<T>(atom: Atom<T>): T {
  const [v, setV] = useState(atom.get());
  useEffect(() => atom.subscribe(setV), [atom]);
  return v;
}
