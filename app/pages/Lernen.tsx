import { useEffect, useState } from 'preact/hooks';
import { COURSES } from '../../content';
import { gradedSteps } from '../../core/lesson';
import { XP } from '../../core/progress';
import { addActivity, kvGet, kvSet } from '../services/db';
import { LessonPlayer, type LessonResult } from '../ui/LessonPlayer';
import { go } from '../router';

type Progress = Record<string, { stars: number; at: number }>;
const KEY = 'lessons';

function Stars({ n }: { n: number }) {
  return (
    <span class="stars" aria-label={`${n} von 3 Sternen`}>
      {[1, 2, 3].map((i) => (
        <span key={i} class={i <= n ? 'star on' : 'star'}>
          ★
        </span>
      ))}
    </span>
  );
}

export function Lernen({ params }: { params: string[] }) {
  const [prog, setProg] = useState<Progress | null>(null);
  const [result, setResult] = useState<LessonResult | null>(null);
  useEffect(() => {
    void kvGet<Progress>(KEY, {}).then(setProg);
  }, [params.join('/')]);

  const course = COURSES.find((c) => c.id === params[0]);
  const lesson = course?.lessons.find((l) => l.id === params[1]);

  async function finish(r: LessonResult) {
    if (!lesson) return;
    const all = await kvGet<Progress>(KEY, {});
    const old = all[lesson.id];
    if (!old || r.stars > old.stars) all[lesson.id] = { stars: r.stars, at: Date.now() };
    if (!old) await addActivity({ xp: XP.lessonDone, lessons: 1 });
    await kvSet(KEY, all);
    setProg({ ...all });
    setResult(r);
  }

  if (course && lesson) {
    if (result) {
      const idx = course.lessons.indexOf(lesson);
      const nextL = course.lessons[idx + 1];
      return (
        <section class="page">
          <div class="card center">
            <h2>Lektion geschafft</h2>
            <p>
              <Stars n={result.stars} />
            </p>
            <p class="muted small">
              {result.mistakes} Fehlversuche, {result.hints} Hinweise, {gradedSteps(lesson)} Prüfschritte
            </p>
            <div class="row wrap center-row">
              {nextL && (
                <button
                  class="primary"
                  onClick={() => {
                    setResult(null);
                    go(`lernen/${course.id}/${nextL.id}`);
                  }}
                >
                  Nächste Lektion
                </button>
              )}
              <button
                onClick={() => {
                  setResult(null);
                  go(`lernen/${course.id}`);
                }}
              >
                Zum Kurs
              </button>
              <button
                onClick={() => {
                  setResult(null);
                  go(`lernen/${course.id}/${lesson.id}`);
                }}
              >
                Nochmal
              </button>
            </div>
          </div>
        </section>
      );
    }
    return <LessonPlayer key={lesson.id} lesson={lesson} onFinish={(r) => void finish(r)} onExit={() => go(`lernen/${course.id}`)} />;
  }

  if (course) {
    const done = course.lessons.filter((l) => prog?.[l.id]).length;
    const firstOpen = course.lessons.find((l) => !prog?.[l.id]);
    return (
      <section class="page">
        <div class="row between">
          <h1>{course.title}</h1>
          <a href="#/lernen" class="small">
            Alle Kurse
          </a>
        </div>
        <p class="muted">{course.about}</p>
        <div class="progress" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={course.lessons.length}>
          <div style={{ width: `${(done / course.lessons.length) * 100}%` }} />
        </div>
        <p class="small muted">
          {done} von {course.lessons.length} Lektionen
        </p>
        {firstOpen && (
          <button class="primary" onClick={() => go(`lernen/${course.id}/${firstOpen.id}`)}>
            {done === 0 ? 'Kurs beginnen' : 'Weitermachen'}
          </button>
        )}
        <ol class="lessons">
          {course.lessons.map((l, i) => (
            <li key={l.id}>
              <a class="lesson-row" href={`#/lernen/${course.id}/${l.id}`}>
                <span class="num">{i + 1}</span>
                <span class="lt">
                  <strong>{l.title}</strong>
                  <span class="muted small">{l.about}</span>
                </span>
                {prog?.[l.id] ? <Stars n={prog[l.id].stars} /> : <span class="muted small">neu</span>}
              </a>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  return (
    <section class="page">
      <h1>Lernen</h1>
      <p class="muted">Kurze Lektionen mit Brett: erst erklärt, dann selbst gespielt. Die Kurse bauen aufeinander auf, du kannst aber überall einsteigen.</p>
      <div class="grid">
        {COURSES.map((c) => {
          const done = c.lessons.filter((l) => prog?.[l.id]).length;
          return (
            <button key={c.id} class="tile" onClick={() => go(`lernen/${c.id}`)}>
              <strong>{c.title}</strong>
              <span>{c.about}</span>
              <span class="small">
                {done} / {c.lessons.length} Lektionen
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
