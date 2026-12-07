import { dayKey, levelOf, streakOf } from '../../core/progress';
import { db, useLive } from '../services/db';
import { settings } from '../services/settings';
import { useAtom } from '../services/store';
import { Icon } from '../ui/Icon';
import { go } from '../router';

const TILES = [
  { path: 'puzzles', title: 'Puzzles', text: 'Taktik trainieren, ohne Limit.', ready: true },
  { path: 'lernen', title: 'Lektionen', text: 'Kurse von den Regeln bis zum Endspiel.', ready: true },
  { path: 'eroeffnungen', title: 'Eröffnungen', text: 'Repertoire aufbauen und wiederholen.', ready: true },
  { path: 'freunde', title: 'Freunde', text: 'Wochenliga und Duelle mit Freunden.', ready: true },
  { path: 'spielen', title: 'Üben', text: 'Gegen Bots spielen, Endspiele, Brett-Sicht.', ready: true },
  { path: 'analyse', title: 'Partien', text: 'Eigene Partien auswerten und Fehler trainieren.', ready: true },
];

export function Today() {
  const s = useAtom(settings);
  const loaded = useLive(() => db.activity.toArray(), []);
  const days = loaded ?? [];
  const today = dayKey();
  const act = days.find((d) => d.day === today);
  const xpToday = act?.xp ?? 0;
  const total = days.reduce((a, d) => a + d.xp, 0);
  const lvl = levelOf(total);
  const streak = streakOf(days, today);
  const pct = Math.min(100, Math.round((xpToday / s.dailyGoal) * 100));

  return (
    <section class="page">
      <h1>Heute</h1>
      <div class="stats">
        <div class="stat">
          <Icon name="flamme" />
          <div>
            <strong>{streak}</strong>
            <span>{streak === 1 ? 'Tag in Folge' : 'Tage in Folge'}</span>
          </div>
        </div>
        <div class="stat">
          <Icon name="stern" />
          <div>
            <strong>Stufe {lvl.level}</strong>
            <span>
              {lvl.into} / {lvl.need} XP
            </span>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="row between">
          <h2>Tagesziel</h2>
          <span class="muted">
            {loaded ? xpToday : '…'} / {s.dailyGoal} XP
          </span>
        </div>
        <div class="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div style={{ width: `${pct}%` }} />
        </div>
        <p class="muted small">{pct >= 100 ? 'Geschafft. Alles, was du jetzt noch tust, ist Bonus.' : 'Löse Puzzles oder mache eine Lektion, um XP zu sammeln.'}</p>
      </div>

      <div class="grid">
        {TILES.map((t) => (
          <button key={t.path} class="tile" onClick={() => go(t.path)}>
            <strong>{t.title}</strong>
            <span>{t.text}</span>
            {!t.ready && <em class="badge">bald</em>}
          </button>
        ))}
      </div>
    </section>
  );
}
