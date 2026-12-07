import { useEffect, useState } from 'preact/hooks';
import { shown } from '../../../core/rating';
import { themeName } from '../../../core/themes';
import { db, useLive } from '../../services/db';
import { getRatings, prefetchAround, type RatingsDoc } from '../../services/puzzles';
import { dayKey } from '../../../core/progress';
import { go } from '../../router';

export function Hub() {
  const [ratings, setRatings] = useState<RatingsDoc | null>(null);
  const [pref, setPref] = useState('');
  const attempts = useLive(() => db.attempts.toArray(), []) ?? [];
  const missed = useLive(() => db.missed.count(), []);
  const daily = useLive(() => db.daily.get(dayKey()), [], undefined);
  const best = useLive(() => db.kv.get('rushBest'), [], undefined);
  const bestMap = (best?.value ?? {}) as Record<string, number>;

  useEffect(() => {
    getRatings().then(setRatings);
  }, [attempts.length]);

  const total = attempts.length;
  const ok = attempts.filter((a) => a.ok).length;
  const themeRows = ratings
    ? Object.entries(ratings.themes)
        .filter(([, r]) => r.games >= 3)
        .sort((a, b) => a[1].rating - b[1].rating)
    : [];

  async function offline() {
    const r = ratings ? ratings.overall.rating : 1200;
    setPref('Lade Pakete ...');
    const n = await prefetchAround(r, 500, (d, t) => setPref(`Lade Pakete ${d} / ${t}`));
    setPref(n > 0 ? `${n} Pakete für den Offline-Betrieb gespeichert.` : 'Das ging nicht. Bist du online?');
  }

  return (
    <section class="page">
      <h1>Puzzles</h1>
      <button class="tile hero" onClick={() => go('puzzles/rated')}>
        <span class="muted small">Puzzles mit Wertung</span>
        <strong class="rating-num">{ratings ? shown(ratings.overall) : '…'}</strong>
        <span>{total === 0 ? 'Starte mit Aufgaben, die zu dir passen.' : `${ok} von ${total} im ersten Anlauf gelöst (${Math.round((ok / Math.max(1, total)) * 100)} %)`}</span>
      </button>

      <div class="grid">
        <div class="card">
          <h2>Puzzle Rush</h2>
          <p class="muted small">So viele wie möglich, drei Fehler frei.</p>
          <div class="row wrap">
            {(['3', '5', 'survival'] as const).map((m) => (
              <button key={m} onClick={() => go(`puzzles/rush/${m}`)}>
                {m === 'survival' ? 'Survival' : `${m} Min.`}
                <span class="muted small"> · {bestMap[m] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>
        <button class="tile" onClick={() => go('puzzles/daily')}>
          <strong>Tagesrätsel</strong>
          <span>{daily?.solved ? 'Heute gelöst. Morgen gibt es das nächste.' : 'Das Rätsel von heute wartet.'}</span>
        </button>
        <button class="tile" onClick={() => go('puzzles/custom')}>
          <strong>Eigenes Training</strong>
          <span>Wähle Themen und Schwierigkeit.</span>
        </button>
        <button class="tile" onClick={() => go('puzzles/missed')} disabled={!missed}>
          <strong>Verpasste Aufgaben</strong>
          <span>{missed === undefined ? '…' : missed === 0 ? 'Nichts offen.' : `${missed} zum Wiederholen.`}</span>
        </button>
      </div>

      {themeRows.length > 0 && (
        <div class="card">
          <h2>Deine Themen</h2>
          <p class="muted small">Sortiert von schwach nach stark. Das untere Ende ist, wo es sich am meisten lohnt.</p>
          <table>
            <tbody>
              {themeRows.slice(0, 12).map(([t, r]) => (
                <tr key={t}>
                  <td>{themeName(t)}</td>
                  <td class="num">{shown(r)}</td>
                  <td class="muted small num">{r.games}×</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div class="card">
        <h2>Offline trainieren</h2>
        <p class="muted small">Lädt die Aufgaben rund um deine Wertung (etwa 8 MB) auf das Gerät. Danach geht das Training ohne Netz.</p>
        <button onClick={offline}>Pakete laden</button>
        {pref && <p class="status">{pref}</p>}
      </div>
    </section>
  );
}
