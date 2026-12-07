import { useEffect, useState } from 'preact/hooks';
import { dailyProgram, milestones, stageOf, stageProgress, type Milestone, type ProgramItem, type Stage } from '../../core/path';
import { dayKey, levelOf, streakOf } from '../../core/progress';
import { db, kvGet, kvSet, useLive } from '../services/db';
import { getPlacement, loadProgramInputs, loadStats, type Placement } from '../services/path';
import { settings } from '../services/settings';
import { useAtom } from '../services/store';
import { Icon } from '../ui/Icon';
import { go } from '../router';
import { isInstalled } from './Installieren';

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

  const [plan, setPlan] = useState<{ stage: Stage; ms: Milestone[]; items: ProgramItem[]; placement: Placement | null; games: number } | null>(null);
  const [hideInstall, setHideInstall] = useState(true);
  useEffect(() => {
    void (async () => {
      const stats = await loadStats();
      const inputs = await loadProgramInputs(stats);
      const stage = stageOf(stats.puzzleRating);
      setPlan({ stage, ms: milestones(stage, stats), items: dailyProgram(inputs), placement: await getPlacement(), games: (await db.attempts.count()) });
    })();
    void kvGet<boolean>('local:installHint', false).then((d) => setHideInstall(d || isInstalled()));
    // Tagesprogramm neu berechnen, wenn sich die Aktivität ändert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xpToday, loaded?.length]);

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

      {plan && !plan.placement && plan.games < 20 && (
        <div class="card">
          <h2>Wo stehst du?</h2>
          <p>Der Einstufungstest (15 Aufgaben) legt deine Startwertung und deine Stufe fest. Danach passt sich das Tagesprogramm an.</p>
          <a class="button primary" href="#/einstufung">
            Einstufungstest starten
          </a>
        </div>
      )}

      {plan && (
        <div class="card" data-testid="program">
          <h2>Dein Programm für heute</h2>
          <ul class="program">
            {plan.items.map((i) => (
              <li key={i.id} class={i.done ? 'done' : ''}>
                <span class="check-mark" aria-hidden="true">{i.done ? '✓' : i.bonus ? '+' : '○'}</span>
                <span class="what">
                  <strong>{i.title}</strong>
                  <span>{i.text}</span>
                </span>
                <button onClick={() => go(i.path)}>{i.done ? 'Nochmal' : 'Los'}</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {plan && (
        <div class="card" data-testid="stage">
          <div class="row between">
            <h2>
              Stufe {plan.stage.index + 1} von 8: {plan.stage.name}
            </h2>
            <span class="muted small">{Math.round(stageProgress(plan.ms) * 100)} %</span>
          </div>
          <p class="small">{plan.stage.about}</p>
          <ul class="milestones">
            {plan.ms.map((m) => (
              <li key={m.id} class={m.done ? 'done' : ''}>
                {m.done ? '✓ ' : ''}
                {m.label}: {m.have} / {m.need}
                <div class="bar">
                  <div style={{ width: `${Math.min(100, (m.have / Math.max(1, m.need)) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p class="muted small">Ehrlich gesagt: Für mehr Spielstärke brauchst du regelmäßig Partien mit langer Bedenkzeit und deren Auswertung. Die App ergänzt das, sie ersetzt es nicht.</p>
        </div>
      )}

      {!hideInstall && (
        <div class="card">
          <h2>Als App installieren</h2>
          <p class="small">Startet schneller, läuft ohne Internet und behält deine Daten sicherer.</p>
          <div class="row wrap">
            <a class="button primary" href="#/installieren">
              So geht es
            </a>
            <button
              onClick={() => {
                setHideInstall(true);
                void kvSet('local:installHint', true);
              }}
            >
              Später
            </button>
          </div>
        </div>
      )}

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
