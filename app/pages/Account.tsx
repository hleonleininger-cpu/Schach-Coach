import { useEffect, useState } from 'preact/hooks';
import { account, deleteAccount, register, signIn, signOut } from '../services/cloud';
import { syncNow, syncState } from '../services/sync';
import { useAtom } from '../services/store';

function codeFromHash(): string {
  const m = location.hash.match(/[?&]code=([A-Za-z0-9-]+)/);
  return m ? m[1].toUpperCase() : '';
}

export function Account() {
  const acc = useAtom(account);
  const sync = useAtom(syncState);
  const [mode, setMode] = useState<'login' | 'register'>(codeFromHash() ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState(codeFromHash());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    setErr('');
  }, [mode]);

  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const res = mode === 'login' ? await signIn(email, password) : await register({ code: code.trim().toUpperCase(), email: email.trim(), password, name: name.trim() });
    setBusy(false);
    if (res) setErr(res);
    else setPassword('');
  }

  async function remove() {
    setBusy(true);
    const res = await deleteAccount();
    setBusy(false);
    setConfirmDel(false);
    if (res) setErr(res);
  }

  if (acc.status === 'loading') {
    return (
      <section class="page">
        <h1>Konto</h1>
        <p class="muted">Lade ...</p>
      </section>
    );
  }

  if (acc.status === 'in' && !acc.foreign) {
    return (
      <section class="page">
        <h1>Konto</h1>
        <div class="card">
          <h2>{acc.name ?? 'Angemeldet'}</h2>
          <p class="muted">{acc.email}</p>
          <p class="small">
            {sync.running ? 'Gleiche ab ...' : sync.error ? <span class="status bad">Abgleich fehlgeschlagen: {sync.error}</span> : sync.last ? `Zuletzt abgeglichen um ${new Date(sync.last).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr.` : 'Noch nicht abgeglichen.'}
          </p>
          <div class="row wrap">
            <button onClick={() => void syncNow()} disabled={sync.running}>
              Jetzt abgleichen
            </button>
            <a class="button" href="#/freunde">
              Freunde und Liga
            </a>
            <button onClick={() => void signOut()}>Abmelden</button>
          </div>
        </div>
        <div class="card">
          <h2>Was gespeichert wird</h2>
          <p class="small muted">
            Auf dem Server liegen: dein Anzeigename, deine E-Mail-Adresse, Wertungen, Tagesaktivität und XP, Bestwerte, verpasste Aufgaben und deine Einstellungen. Freunde sehen Name, Wertung, Stufe, Serie, Bestwerte und die Wochen-XP. Einzelne
            Versuche, Partien und Analysen bleiben auf deinem Gerät.
          </p>
        </div>
        <div class="card">
          <h2>Konto löschen</h2>
          <p class="small muted">Löscht dein Konto und alle Daten auf dem Server. Die Daten auf diesem Gerät bleiben erhalten.</p>
          {err && <p class="status bad">{err}</p>}
          {confirmDel ? (
            <div class="row wrap">
              <button onClick={() => void remove()} disabled={busy}>
                Ja, endgültig löschen
              </button>
              <button onClick={() => setConfirmDel(false)}>Abbrechen</button>
            </div>
          ) : (
            <button onClick={() => setConfirmDel(true)}>Konto löschen</button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section class="page">
      <h1>Konto</h1>
      <p class="muted">Mit einem Konto laufen Fortschritt und Wertung auf allen deinen Geräten gleich. Außerdem kannst du dich mit Freunden messen. Das Training geht auch ohne Konto.</p>
      <div class="card">
        <div class="row">
          <button class={mode === 'login' ? 'primary' : ''} onClick={() => setMode('login')}>
            Anmelden
          </button>
          <button class={mode === 'register' ? 'primary' : ''} onClick={() => setMode('register')}>
            Registrieren
          </button>
        </div>
        <form onSubmit={submit} class="form">
          {mode === 'register' && (
            <>
              <label>
                Einladungscode
                <input type="text" value={code} onInput={(e) => setCode((e.target as HTMLInputElement).value)} autocomplete="off" autocapitalize="characters" required />
              </label>
              <label>
                Anzeigename (2 bis 20 Zeichen)
                <input type="text" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} maxLength={20} minLength={2} autocomplete="nickname" required />
              </label>
            </>
          )}
          <label>
            E-Mail
            <input type="email" value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} autocomplete="email" required />
          </label>
          <label>
            Passwort{mode === 'register' ? ' (mindestens 8 Zeichen)' : ''}
            <input type="password" value={password} onInput={(e) => setPassword((e.target as HTMLInputElement).value)} minLength={mode === 'register' ? 8 : undefined} autocomplete={mode === 'login' ? 'current-password' : 'new-password'} required />
          </label>
          {err && (
            <p class="status bad" role="alert">
              {err}
            </p>
          )}
          <button class="primary" type="submit" disabled={busy}>
            {busy ? 'Moment ...' : mode === 'login' ? 'Anmelden' : 'Konto anlegen'}
          </button>
        </form>
        {mode === 'register' && <p class="small muted">Einen Einladungscode bekommst du von dem, der dir den Link gegeben hat.</p>}
      </div>
    </section>
  );
}
