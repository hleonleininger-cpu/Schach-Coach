import { useEffect, useState } from 'preact/hooks';
import { computeInsights, insightSentences, type Bucket, type Insights as Ins } from '../../../core/insights';
import { insightGames } from '../../services/games';
import { Bar, Tabs, when } from './shared';

function Buckets({ list }: { list: Bucket[] }) {
  if (!list.length) return <p class="muted small">Noch keine Daten.</p>;
  return (
    <div>
      {list.map((b) => (
        <Bar key={b.key} label={b.label} value={b.score} text={`${Math.round(b.score)} % Punkte · ${b.games} ${b.games === 1 ? 'Partie' : 'Partien'} · Genauigkeit ${Math.round(b.accuracy)} %`} tone={b.score >= 50 ? 'good' : 'bad'} />
      ))}
    </div>
  );
}

function Trend({ points }: { points: { date: number; elo: number }[] }) {
  if (points.length < 3) return <p class="muted small">Für den Verlauf brauche ich mindestens drei Partien mit Wertungsangabe.</p>;
  const W = 400;
  const H = 110;
  const lo = Math.min(...points.map((p) => p.elo)) - 20;
  const hi = Math.max(...points.map((p) => p.elo)) + 20;
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (e: number) => H - ((e - lo) / (hi - lo || 1)) * H;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.elo).toFixed(1)}`).join(' ');
  return (
    <div>
      <svg class="evalgraph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Wertungsverlauf von ${points[0].elo} auf ${points[points.length - 1].elo}`}>
        <rect x="0" y="0" width={W} height={H} class="eg-bg" />
        <path d={d} class="eg-line" fill="none" />
      </svg>
      <p class="muted small">
        {when(points[0].date)}: {points[0].elo} → {when(points[points.length - 1].date)}: {points[points.length - 1].elo}
      </p>
    </div>
  );
}

export function Insights() {
  const [ins, setIns] = useState<Ins | null>(null);
  useEffect(() => {
    void insightGames().then((g) => setIns(computeInsights(g)));
  }, []);

  return (
    <section class="page">
      <h1>Auswertung</h1>
      <Tabs active="insights" />
      {ins === null ? (
        <p class="muted">Lade ...</p>
      ) : ins.games === 0 ? (
        <div class="card">
          <p>Hier erscheinen Statistiken, sobald du Partien ausgewertet hast und die Farbe bekannt ist.</p>
          <a class="button primary" href="#/analyse">
            Partien holen
          </a>
        </div>
      ) : (
        <>
          <div class="card">
            <h2>Überblick</h2>
            <p>
              {ins.games} Partien · {ins.score.wins} Siege, {ins.score.draws} Remis, {ins.score.losses} Niederlagen · Genauigkeit im Schnitt {Math.round(ins.accuracy)} %
            </p>
            {ins.games < 5 && <p class="muted small">Mit wenigen Partien sind die Zahlen noch zufällig. Ab etwa zehn Partien werden sie belastbar.</p>}
            {insightSentences(ins).map((s, i) => (
              <p key={i} class="insight">
                {s}
              </p>
            ))}
          </div>
          <div class="card">
            <h2>Farben</h2>
            <Buckets list={ins.byColor} />
          </div>
          <div class="card">
            <h2>Eröffnungen mit Weiß</h2>
            <Buckets list={ins.byOpening.w} />
            <h2>Eröffnungen mit Schwarz</h2>
            <Buckets list={ins.byOpening.b} />
          </div>
          <div class="card">
            <h2>Wo passieren die Fehler?</h2>
            {ins.phaseErrors.map((p) => (
              <Bar key={p.phase} label={p.label} value={Math.min(100, p.perGame * 25)} text={`${p.perGame.toFixed(1)} pro Partie`} tone={p.perGame >= 1 ? 'bad' : 'good'} />
            ))}
            <p class="muted small">Gezählt werden Fehler und Patzer, keine Ungenauigkeiten.</p>
          </div>
          <div class="card">
            <h2>Zeit</h2>
            {ins.time.known === 0 ? (
              <p class="muted small">Für diese Partien liegen keine Uhrzeiten vor. Chess.com und Lichess liefern sie bei Partien mit Bedenkzeit mit.</p>
            ) : (
              <>
                <p class="small muted">Aus {ins.time.known} Partien mit Uhrzeiten.</p>
                {ins.time.avgSpent.map((a) => (
                  <Bar key={a.phase} label={`Zeit pro Zug im ${a.label}`} value={Math.min(100, a.seconds * 3)} text={`${a.seconds.toFixed(1)} s`} />
                ))}
                {ins.time.lowTimeRate !== null && ins.time.normalRate !== null && (
                  <p class="small">
                    Fehlerquote bei über 30 s Restzeit: {Math.round(ins.time.normalRate * 100)} %, bei unter 30 s: {Math.round(ins.time.lowTimeRate * 100)} %.
                  </p>
                )}
              </>
            )}
          </div>
          <div class="card">
            <h2>Tageszeit</h2>
            <Buckets list={ins.byHour} />
          </div>
          {ins.byTimeClass.length > 0 && (
            <div class="card">
              <h2>Bedenkzeit</h2>
              <Buckets list={ins.byTimeClass} />
            </div>
          )}
          <div class="card">
            <h2>Wertungsverlauf</h2>
            <Trend points={ins.trend} />
          </div>
        </>
      )}
    </section>
  );
}
