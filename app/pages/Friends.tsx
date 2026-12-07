import { useCallback, useEffect, useState } from 'preact/hooks';
import { bucketOf } from '../../core/puzzle-select';
import { account, supabase, weekStart } from '../services/cloud';
import { useAtom } from '../services/store';
import { go } from '../router';

interface Person {
  id: string;
  name: string;
  rating?: number;
  level?: number;
  streak?: number;
  rush3?: number;
  rush5?: number;
  survival?: number;
  xp: number;
  puzzles: number;
}
interface FriendRow {
  id: string;
  requester: string;
  addressee: string;
  status: 'pending' | 'accepted';
}
interface DuelRow {
  id: string;
  a: string;
  b: string;
  status: string;
  created_at: string;
  started_at: string | null;
}

export function Friends() {
  const acc = useAtom(account);
  const [people, setPeople] = useState<Map<string, Person>>(new Map());
  const [rows, setRows] = useState<FriendRow[]>([]);
  const [duels, setDuels] = useState<DuelRow[]>([]);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  const me = acc.id;

  const load = useCallback(async () => {
    if (!me) return;
    const f = await supabase.from('chess_friends').select('id,requester,addressee,status');
    if (f.error) {
      setErr(f.error.message);
      setLoading(false);
      return;
    }
    const fr = (f.data ?? []) as FriendRow[];
    setRows(fr);
    const ids = new Set<string>([me]);
    for (const r of fr) {
      ids.add(r.requester);
      ids.add(r.addressee);
    }
    const idList = [...ids];
    const [p, s, w, d] = await Promise.all([
      supabase.from('chess_profiles').select('id,name').in('id', idList),
      supabase.from('chess_stats').select('*').in('user_id', idList),
      supabase.from('chess_weekly').select('user_id,xp,puzzles').eq('week_start', weekStart()).in('user_id', idList),
      supabase.from('chess_duels').select('id,a,b,status,created_at,started_at').in('status', ['pending', 'active']).gte('created_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString()).order('created_at', { ascending: false }),
    ]);
    const map = new Map<string, Person>();
    for (const r of p.data ?? []) map.set(r.id as string, { id: r.id as string, name: r.name as string, xp: 0, puzzles: 0 });
    for (const r of s.data ?? []) {
      const x = map.get(r.user_id as string);
      if (x) Object.assign(x, { rating: r.rating, level: r.level, streak: r.streak, rush3: r.best_rush3, rush5: r.best_rush5, survival: r.best_survival });
    }
    for (const r of w.data ?? []) {
      const x = map.get(r.user_id as string);
      if (x) Object.assign(x, { xp: r.xp, puzzles: r.puzzles });
    }
    setPeople(map);
    setDuels(((d.data ?? []) as DuelRow[]).filter((x) => !(x.status === 'active' && x.started_at && Date.now() - Date.parse(x.started_at) > 300000)));
    setLoading(false);
  }, [me]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 8000);
    return () => clearInterval(t);
  }, [load]);

  if (acc.status === 'loading') return <section class="page"><h1>Freunde</h1></section>;
  if (acc.status !== 'in' || acc.foreign || !me) {
    return (
      <section class="page">
        <h1>Freunde</h1>
        <div class="card">
          <p>Für Freunde und Liga brauchst du ein Konto.</p>
          <a class="button primary" href="#/konto">
            Zum Konto
          </a>
        </div>
      </section>
    );
  }

  async function add(e: Event) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const n = name.trim();
    if (n.length < 2) return;
    const { data, error } = await supabase.from('chess_profiles').select('id,name').ilike('name', n.replace(/[%_\\]/g, '\\$&')).maybeSingle();
    if (error || !data) {
      setErr('Diesen Namen gibt es nicht. Achte auf die genaue Schreibweise.');
      return;
    }
    if (data.id === me) {
      setErr('Das bist du selbst.');
      return;
    }
    const dup = rows.find((r) => r.requester === data.id || r.addressee === data.id);
    if (dup) {
      setErr(dup.status === 'accepted' ? 'Ihr seid schon befreundet.' : 'Es gibt schon eine offene Anfrage.');
      return;
    }
    const ins = await supabase.from('chess_friends').insert({ requester: me, addressee: data.id, status: 'pending' });
    if (ins.error) setErr('Anfrage ging nicht: ' + ins.error.message);
    else {
      setMsg(`Anfrage an ${data.name} geschickt.`);
      setName('');
      void load();
    }
  }

  async function accept(id: string) {
    await supabase.from('chess_friends').update({ status: 'accepted' }).eq('id', id);
    void load();
  }
  async function remove(id: string) {
    await supabase.from('chess_friends').delete().eq('id', id);
    void load();
  }

  async function challenge(friend: string) {
    setErr('');
    const mine = people.get(me!)?.rating ?? 1200;
    const theirs = people.get(friend)?.rating ?? 1200;
    const band = bucketOf(Math.round((mine + theirs) / 2));
    const { data, error } = await supabase.from('chess_duels').insert({ a: me, b: friend, band }).select('id').single();
    if (error || !data) setErr('Herausforderung ging nicht: ' + (error?.message ?? ''));
    else go(`duell/${data.id}`);
  }

  const accepted = rows.filter((r) => r.status === 'accepted').map((r) => (r.requester === me ? r.addressee : r.requester));
  const incoming = rows.filter((r) => r.status === 'pending' && r.addressee === me);
  const outgoing = rows.filter((r) => r.status === 'pending' && r.requester === me);
  const league = [me, ...accepted].map((id) => people.get(id)).filter((p): p is Person => !!p).sort((a, b) => b.xp - a.xp);
  const nameOf = (id: string) => people.get(id)?.name ?? '…';

  return (
    <section class="page">
      <h1>Freunde und Liga</h1>

      {duels.length > 0 && (
        <div class="card">
          <h2>Duelle</h2>
          <ul class="list">
            {duels.map((d) => (
              <li key={d.id} class="row between">
                <span>
                  {d.a === me ? `Du gegen ${nameOf(d.b)}` : `${nameOf(d.a)} fordert dich heraus`} <span class="muted small">{d.status === 'active' ? '(läuft)' : '(wartet)'}</span>
                </span>
                <a class="button" href={`#/duell/${d.id}`}>
                  {d.status === 'pending' && d.b === me ? 'Annehmen' : 'Öffnen'}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div class="card">
        <h2>Wochenliga</h2>
        <p class="muted small">Wochen-XP seit Montag. Nur du und deine Freunde stehen in der Liste.</p>
        {loading ? (
          <p class="muted">Lade ...</p>
        ) : (
          <ol class="league">
            {league.map((p, i) => (
              <li key={p.id} class={p.id === me ? 'me' : ''}>
                <span class="pos">{i + 1}</span>
                <button class="linkish" onClick={() => setOpen(open === p.id ? null : p.id)}>
                  {p.name}
                  {p.id === me ? ' (du)' : ''}
                </button>
                <span class="xp">{p.xp} XP</span>
                {open === p.id && (
                  <div class="friend-detail small muted">
                    Wertung {p.rating ?? '–'} · Stufe {p.level ?? '–'} · Serie {p.streak ?? 0} · Rush 3 min {p.rush3 ?? 0} · Rush 5 min {p.rush5 ?? 0} · Survival {p.survival ?? 0} · {p.puzzles} Aufgaben diese Woche
                    {p.id !== me && (
                      <div>
                        <button onClick={() => void challenge(p.id)}>Zum Duell herausfordern</button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      {incoming.length > 0 && (
        <div class="card">
          <h2>Anfragen</h2>
          <ul class="list">
            {incoming.map((r) => (
              <li key={r.id} class="row between">
                <span>{nameOf(r.requester)}</span>
                <span class="row">
                  <button class="primary" onClick={() => void accept(r.id)}>
                    Annehmen
                  </button>
                  <button onClick={() => void remove(r.id)}>Ablehnen</button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div class="card">
        <h2>Freund hinzufügen</h2>
        <form onSubmit={add} class="row wrap">
          <input type="text" placeholder="Anzeigename" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} maxLength={20} style={{ flex: 1, minWidth: '160px' }} />
          <button class="primary" type="submit">
            Anfrage senden
          </button>
        </form>
        {msg && <p class="status ok">{msg}</p>}
        {err && <p class="status bad">{err}</p>}
        {outgoing.length > 0 && (
          <p class="small muted">
            Offen: {outgoing.map((r) => nameOf(r.addressee)).join(', ')}
          </p>
        )}
        {accepted.length > 0 && (
          <details>
            <summary class="small">Freunde verwalten</summary>
            <ul class="list">
              {rows
                .filter((r) => r.status === 'accepted')
                .map((r) => (
                  <li key={r.id} class="row between">
                    <span>{nameOf(r.requester === me ? r.addressee : r.requester)}</span>
                    <button onClick={() => void remove(r.id)}>Entfernen</button>
                  </li>
                ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}
