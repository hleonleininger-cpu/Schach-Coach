import type { Course } from '../../core/lesson';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

export const eroeffnung: Course = {
  id: 'eroeffnung',
  title: 'Eröffnungsgrundsätze',
  about: 'Wie du eine Partie sicher beginnst, ohne Varianten auswendig zu lernen.',
  level: 800,
  lessons: [
    {
      id: 'o-zentrum',
      title: 'Das Zentrum',
      about: 'Warum die vier Felder in der Mitte so wichtig sind.',
      steps: [
        {
          t: 'info',
          title: 'd4, e4, d5, e5',
          text: 'Von den Mittelfeldern aus erreichen deine Figuren das ganze Brett. Wer das Zentrum kontrolliert, hat mehr Platz und kommt schneller auf beide Flügel. Die einfachste Art, das zu tun: ein Mittelbauer zwei Felder vor.',
          fen: START,
          marks: ['d4', 'e4', 'd5', 'e5'],
        },
        { t: 'move', fen: START, text: 'Du hast Weiß. Besetze das Zentrum mit einem Bauern.', ok: ['e4', 'd4'], done: 'Das ist der häufigste Anfang. Der Bauer gibt außerdem Läufer und Dame Raum.' },
        {
          t: 'move',
          fen: AFTER_E4,
          text: 'Du hast Schwarz. Antworte im Zentrum.',
          ok: ['e5', 'c5', 'e6', 'c6', 'd5', 'd6'],
          wrong: { a6: 'Das ist langsam und tut nichts für das Zentrum.', h6: 'Ein Randbauer hilft dem Zentrum nicht.' },
          done: 'Gut. Mit e5 spiegelst du den Zug. Auch c5, e6, c6 und d5 sind bewährt.',
        },
        { t: 'quiz', q: 'Warum sind Randbauern (a- und h-Linie) in der Eröffnung meist keine gute Wahl?', options: ['Sie kontrollieren nichts im Zentrum', 'Sie sind schwächer als andere Bauern', 'Sie dürfen nicht ziehen'], answer: 0, why: 'Ein Randbauer steht weit weg von der Mitte und macht deinen Figuren kein Feld frei.' },
      ],
    },
    {
      id: 'o-entwicklung',
      title: 'Figuren entwickeln',
      about: 'Springer vor Läufer, und jede Figur nur einmal.',
      steps: [
        {
          t: 'info',
          title: 'Raus mit den Figuren',
          text: 'Entwickeln heißt, Springer und Läufer auf aktive Felder zu bringen. Springer ziehen meistens zuerst: Sie haben vor den Bauern wenige gute Felder. Danach die Läufer, und dann rochieren. Zieh in den ersten Zügen keine Figur zweimal, wenn es nicht sein muss.',
        },
        {
          t: 'move',
          fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
          text: 'Weiß ist am Zug. Entwickle eine neue Figur auf ein aktives Feld.',
          ok: ['Bb5', 'Bc4', 'Nc3', 'd4'],
          wrong: { Qe2: 'Die Dame zu früh zu ziehen kostet Zeit. Besser kommen erst Läufer und Springer.', a3: 'Ein Randbauer entwickelt keine Figur.', h3: 'Ein Randbauer entwickelt keine Figur.' },
          hint: 'Läufer oder Springer.',
        },
        { t: 'quiz', q: 'Was ist der Hauptgrund, in der Eröffnung die Dame nicht früh zu ziehen?', options: ['Sie wird mit Tempogewinn angegriffen', 'Sie darf nicht vor dem 5. Zug ziehen', 'Sie ist weniger wert als ein Springer'], answer: 0, why: 'Der Gegner entwickelt seine Figuren mit Angriff auf deine Dame, du verlierst Zeit.' },
      ],
    },
    {
      id: 'o-rochade',
      title: 'Früh rochieren',
      about: 'Der König in Sicherheit, der Turm im Spiel.',
      steps: [
        {
          t: 'info',
          title: 'Zwei Fliegen',
          text: 'Mit der Rochade bringst du den König hinter die Bauern und holst gleichzeitig den Turm ins Spiel. Rochiere meistens innerhalb der ersten zehn Züge, oft direkt nach der Entwicklung von Springer und Läufer.',
        },
        {
          t: 'move',
          fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
          text: 'Weiß hat Springer und Läufer entwickelt. Bring den König in Sicherheit.',
          ok: ['O-O'],
          done: 'Der König steht hinter den Bauern f2, g2, h2, und der Turm ist frei.',
        },
        { t: 'quiz', q: 'Wann solltest du auf die Rochade verzichten?', options: ['Wenn der Gegner gerade Schach droht oder die Felder angegriffen sind', 'Nie', 'Wenn der Gegner schon rochiert hat'], answer: 0, why: 'Eine angegriffene Rochade ist unmöglich. Manchmal ist es auch klug, zu warten, aber in der Eröffnung ist früh rochieren die Regel.' },
      ],
    },
    {
      id: 'o-regeln',
      title: 'Die Eröffnungsregeln im Überblick',
      about: 'Fünf Regeln, die fast immer helfen.',
      steps: [
        {
          t: 'info',
          title: 'Fünf Regeln',
          text: '1. Kämpfe um das Zentrum. 2. Entwickle Springer und Läufer. 3. Rochiere früh. 4. Ziehe keine Figur zweimal ohne Grund. 5. Hole die Dame nicht zu früh heraus. Wer das beachtet, kommt in jeder Eröffnung zu einer guten Stellung.',
        },
        { t: 'quiz', fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', q: 'Weiß hat die Dame schon im zweiten Zug herausgeholt. Was ist daran meist ein Problem?', options: ['Schwarz entwickelt mit Tempo', 'Die Dame kann nicht zurück', 'Es verstößt gegen die Regeln'], answer: 0, why: 'Zum Beispiel Sc6, später Sf6, und die Dame muss ausweichen. Das Tempo, also die Zeit, hat dann der Gegner.' },
        { t: 'quiz', q: 'Welche Figur entwickelst du meist als erste?', options: ['Den Springer', 'Den Turm', 'Den König'], answer: 0, why: 'Springer haben in der Grundstellung die meisten sinnvollen Felder und sind schnell aktiv.' },
        { t: 'quiz', q: 'Du hast bereits Läufer und Springer entwickelt. Was ist als Nächstes meist sinnvoll?', options: ['Rochieren', 'Den Springer zurückziehen', 'Mit der Dame angreifen'], answer: 0, why: 'Sicherheit zuerst. Danach kommen die Türme in die Mitte.' },
      ],
    },
    {
      id: 'o-italienisch',
      title: 'Praxis: Die Italienische Partie',
      about: 'Eine einfache, klare Eröffnung als Weiß.',
      steps: [
        {
          t: 'info',
          title: 'Zentrum, Entwicklung, Druck auf f7',
          text: 'Die Italienische Partie folgt allen Regeln: e4, Sf3, Lc4. Der Läufer zielt auf f7, den schwächsten Punkt der schwarzen Stellung. Danach folgt c3 und d4 für ein starkes Zentrum.',
        },
        { t: 'line', fen: START, text: 'Spiele die ersten drei Züge der Italienischen Partie.', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], done: 'Das ist die Stellung der Italienischen Partie.' },
        {
          t: 'line',
          fen: START,
          text: 'Und weiter: Schwarz setzt auf Läufer c5. Du baust mit c3 und d4 das Zentrum auf.',
          moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4'],
          done: 'Weiß hat ein starkes Bauernzentrum.',
        },
      ],
    },
    {
      id: 'o-schwarz',
      title: 'Praxis: Als Schwarz antworten',
      about: 'Zwei solide Antworten auf e4 und d4.',
      steps: [
        {
          t: 'info',
          title: 'Du bist Schwarz',
          text: 'Schwarz antwortet am einfachsten spiegelbildlich (1.e4 e5) oder greift mit 1...c5 (Sizilianisch) das Zentrum von der Seite an. Gegen 1.d4 ist 1...d5 die einfache Antwort.',
        },
        {
          t: 'line',
          fen: AFTER_E4,
          text: 'Spiele die Sizilianische Verteidigung bis zum Springerzug: c5, d6, cxd4, Sf6.',
          moves: ['c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6'],
          done: 'Schwarz hat sein Zentrum getauscht und eine aktive Stellung.',
        },
        {
          t: 'line',
          fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1',
          text: 'Gegen 1.d4 antwortest du mit dem eigenen Mittelbauern.',
          moves: ['d5', 'c4', 'e6', 'Nc3', 'Nf6'],
        },
      ],
    },
    {
      id: 'o-fallen',
      title: 'Fallen: schnell Matt',
      about: 'Das Narrenmatt und warum Bauernzüge vor dem König gefährlich sind.',
      steps: [
        {
          t: 'info',
          title: 'Das Narrenmatt',
          text: 'Das kürzeste Matt der Welt gelingt, wenn Weiß f3 und g4 spielt und Schwarz die Diagonale zum König öffnet. Es kommt kaum vor, zeigt aber, warum du die Königsdiagonale nicht leichtfertig öffnest.',
        },
        {
          t: 'move',
          fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2',
          text: 'Weiß hat f3 und g4 gespielt. Setze matt.',
          ok: ['Qh4'],
          mate: true,
        },
        { t: 'quiz', q: 'Wie schützt du dich vor solchen Ideen?', options: ['Keine Bauern vor dem König unnötig ziehen und die Diagonalen im Blick behalten', 'Den König nie rochieren', 'Die Dame früh tauschen'], answer: 0, why: 'Bauernzüge vor dem König sind unumkehrbar. Prüfe vorher, welche Diagonalen und Linien du öffnest.' },
      ],
    },
  ],
};
