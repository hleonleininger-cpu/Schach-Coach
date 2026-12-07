import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Atom } from './store';

/** Öffentliche Zugangsdaten (Projekt-URL und publishable Key). Der Key ist für den Browser gedacht, der Schutz liegt in den Row-Level-Security-Regeln. */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://hjlkaclimldsofvsevzd.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'sb_publishable_iT9SzytOlih1HBt0gqiOsA_8se1eGTK';

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'schach-coach-auth', detectSessionInUrl: false },
});

export interface AccountState {
  status: 'loading' | 'out' | 'in';
  id?: string;
  email?: string;
  name?: string;
  /** Anmeldung ist da, aber das Konto gehört nicht zu dieser App. */
  foreign?: boolean;
}

export const account = new Atom<AccountState>({ status: 'loading' });

const listeners = new Set<(a: AccountState) => void>();
export function onAccountChange(fn: (a: AccountState) => void): void {
  listeners.add(fn);
}

async function loadProfile(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const s = data.session;
  if (!s) {
    account.set({ status: 'out' });
    return;
  }
  const { data: p, error } = await supabase.from('chess_profiles').select('id,name').eq('id', s.user.id).maybeSingle();
  if (error && !navigator.onLine) {
    // Ohne Netz: Anmeldung gilt weiter, Name unbekannt.
    account.set({ status: 'in', id: s.user.id, email: s.user.email ?? undefined, name: account.get().name });
  } else if (!p) {
    account.set({ status: 'in', id: s.user.id, email: s.user.email ?? undefined, foreign: true });
  } else {
    account.set({ status: 'in', id: s.user.id, email: s.user.email ?? undefined, name: p.name as string });
  }
  for (const l of listeners) l(account.get());
}

let started = false;
export async function initCloud(): Promise<void> {
  if (started) return;
  started = true;
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') account.set({ status: 'out' });
    if (event === 'SIGNED_IN') void loadProfile();
  });
  try {
    await loadProfile();
  } catch {
    account.set({ status: 'out' });
  }
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return /invalid/i.test(error.message) ? 'E-Mail oder Passwort stimmt nicht.' : error.message;
  await loadProfile();
  if (account.get().foreign) {
    await supabase.auth.signOut();
    return 'Zu dieser E-Mail-Adresse gibt es hier kein Konto. Registriere dich mit einem Einladungscode.';
  }
  return null;
}

async function callApi(body: Record<string, unknown>, token?: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/chess-api`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    return res.ok && json.ok ? { ok: true } : { ok: false, error: json.error ?? 'Das hat nicht geklappt.' };
  } catch {
    return { ok: false, error: 'Keine Verbindung. Prüfe dein Netz und versuche es noch einmal.' };
  }
}

export async function register(input: { code: string; email: string; password: string; name: string }): Promise<string | null> {
  const r = await callApi({ action: 'register', ...input });
  if (!r.ok) return r.error ?? 'Registrierung fehlgeschlagen.';
  return signIn(input.email, input.password);
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
  account.set({ status: 'out' });
}

export async function deleteAccount(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return 'Nicht angemeldet.';
  const r = await callApi({ action: 'delete' }, data.session.access_token);
  if (!r.ok) return r.error ?? 'Löschen fehlgeschlagen.';
  await supabase.auth.signOut();
  account.set({ status: 'out' });
  return null;
}

/** Wochenbeginn (Montag) als YYYY-MM-DD in lokaler Zeit. */
export function weekStart(t = Date.now()): string {
  const d = new Date(t);
  const wd = (d.getDay() + 6) % 7;
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - wd, 12);
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`;
}
