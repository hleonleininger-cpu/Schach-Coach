import type { Course } from '../../core/lesson';

export const mattbilder: Course = {
  id: 'mattbilder',
  title: 'Mattbilder',
  about: 'Die wichtigsten Muster, mit denen Partien enden. Wer sie kennt, sieht Matt-Chancen sofort.',
  level: 600,
  lessons: [
    {
      id: 'm-grundreihe',
      title: 'Das Grundreihenmatt',
      about: 'Der König sitzt hinter seinen eigenen Bauern fest.',
      steps: [
        {
          t: 'info',
          title: 'Das Muster',
          text: 'Der König steht auf der Grundreihe, davor seine Bauern. Er hat keine Fluchtfelder. Ein Turm oder eine Dame, die die Reihe erreicht, setzt matt. Dieses Muster entscheidet auf jedem Niveau Partien.',
          fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
          arrows: [['d1', 'd8', 'g']],
          marks: ['f8', 'g7', 'h8'],
        },
        { t: 'move', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', text: 'Setze matt.', ok: ['Rd8'], mate: true },
        {
          t: 'move',
          fen: '3r2k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1',
          text: 'Schlage den Turm und setze damit matt.',
          ok: ['Qxd8'],
          mate: true,
          done: 'Die Dame schlägt mit Schach, und niemand kann dazwischenziehen.',
        },
        {
          t: 'move',
          fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1',
          text: 'Schwarz droht Td1 matt. Verhindere es mit einem Bauernzug, der deinem König ein Fluchtfeld schafft.',
          ok: ['h3', 'h4', 'g3', 'g4', 'f3', 'f4'],
          wrong: { Kh1: 'Auch auf h1 sitzt der König hinter seinen Bauern: Td1 ist wieder matt.' },
          hint: 'Ein Bauer vor dem König muss Platz machen.',
        },
        { t: 'quiz', q: 'Wie nennt man den Bauernzug, der dem König ein Fluchtfeld verschafft?', options: ['Luft schaffen', 'Rochade', 'Tempo gewinnen'], answer: 0, why: 'Einen Bauern der Grundreihe zu ziehen, nennt man Luft schaffen. Das gehört in jede Eröffnung.' },
      ],
    },
    {
      id: 'm-leiter',
      title: 'Das Leitermatt',
      about: 'Zwei Türme treiben den König Reihe um Reihe an den Rand.',
      steps: [
        {
          t: 'info',
          title: 'Zwei Türme',
          text: 'Zwei Türme setzen den König ohne Hilfe matt. Der eine sperrt eine ganze Reihe ab, der andere gibt Schach. Dann tauschen sie die Rollen, bis der König am Rand ist. Das sieht aus wie eine Leiter.',
          fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1',
          arrows: [['a7', 'h7', 'g']],
        },
        { t: 'move', fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1', text: 'Der Turm auf a7 sperrt die siebte Reihe. Setze mit dem anderen Turm matt.', ok: ['Rb8'], mate: true },
        {
          t: 'line',
          fen: '7k/8/8/8/8/8/R7/1R4K1 w - - 0 1',
          text: 'Matt in zwei: Sperre erst die siebte Reihe. Der König hat nur einen Zug.',
          moves: ['Ra7', 'Kg8', 'Rb8'],
          mate: true,
          hint: 'Beginne mit dem Turm von a2.',
        },
        { t: 'quiz', q: 'Warum funktioniert das Leitermatt?', options: ['Ein Turm sperrt eine Reihe, der andere gibt Schach auf der nächsten', 'Die Türme stehen auf der gleichen Linie', 'Der König hat keine Bauern'], answer: 0, why: 'Der König kann nie in die gesperrte Reihe zurück. Er wird Reihe für Reihe zum Rand gedrängt.' },
      ],
    },
    {
      id: 'm-dame-koenig',
      title: 'Dame und Turm mit König',
      about: 'Die Standard-Endpositionen mit wenigen Figuren.',
      steps: [
        {
          t: 'info',
          title: 'Der König hilft',
          text: 'Mit nur einer Figur kannst du nicht matt setzen, der König muss helfen. Er deckt die Dame oder den Turm und nimmt Fluchtfelder weg.',
        },
        { t: 'move', fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', text: 'Die Dame gibt auf der siebten Reihe Matt, gedeckt vom König.', ok: ['Qg7'], mate: true, wrong: { Qg8: 'Das ist Schach, aber der König schlägt die ungedeckte Dame.' } },
        { t: 'move', fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1', text: 'Der König nimmt dem Gegner die siebte Reihe. Jetzt setzt der Turm auf der achten Reihe matt.', ok: ['Ra8'], mate: true },
        { t: 'quiz', fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1', q: 'Welche Felder nimmt der weiße König dem schwarzen König weg?', options: ['g7 und h7', 'g8 und h8', 'nur g7'], answer: 0, why: 'Der König auf g6 deckt f7, g7 und h7. Auf der achten Reihe erledigt das der Turm.' },
      ],
    },
    {
      id: 'm-erstickt',
      title: 'Das erstickte Matt',
      about: 'Der Springer setzt matt, weil die eigenen Figuren im Weg stehen.',
      steps: [
        {
          t: 'info',
          title: 'Eingemauert',
          text: 'Wenn der König in der Ecke von eigenen Figuren eingeschlossen ist, genügt ein Springerschach. Der Springer kann nicht geschlagen werden und kein Fluchtfeld ist frei. Das Matt kommt oft nach einem Damenopfer.',
          fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
          arrows: [['g5', 'f7', 'g']],
        },
        { t: 'move', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', text: 'Setze matt.', ok: ['Nf7'], mate: true },
        {
          t: 'quiz',
          fen: '6rk/5Npp/8/8/8/8/8/6K1 b - - 0 1',
          q: 'Warum kann der König nirgendwohin?',
          options: ['Seine eigenen Figuren und Bauern blockieren alle Felder', 'Der Turm deckt alle Felder', 'Der Springer deckt alle Felder'],
          answer: 0,
          why: 'Turm g8, Bauern g7 und h7 nehmen ihm die Felder selbst. Deshalb heißt das Muster erstickt.',
        },
      ],
    },
    {
      id: 'm-anastasia',
      title: 'Anastasias Matt',
      about: 'Springer und Turm gegen den König am Rand.',
      steps: [
        {
          t: 'info',
          title: 'Das Muster',
          text: 'Der Springer deckt zwei Fluchtfelder, der eigene Bauer des Gegners versperrt ein drittes, und der Turm gibt Schach über die h-Linie. Der König wird am Rand erdrückt.',
          fen: '8/4N1pk/8/8/8/8/5K2/R7 w - - 0 1',
          arrows: [
            ['e7', 'g8', 'g'],
            ['e7', 'g6', 'g'],
            ['a1', 'h1', 'b'],
          ],
        },
        { t: 'move', fen: '8/4N1pk/8/8/8/8/5K2/R7 w - - 0 1', text: 'Setze matt.', ok: ['Rh1'], mate: true },
      ],
    },
    {
      id: 'm-arabisch',
      title: 'Das arabische Matt',
      about: 'Turm auf der siebten Reihe, vom Springer gedeckt.',
      steps: [
        {
          t: 'info',
          title: 'Turm und Springer',
          text: 'Der König sitzt in der Ecke. Der Turm schlägt neben ihm zu und wird vom Springer gedeckt, der gleichzeitig das Fluchtfeld deckt. So kann der König den Turm nicht schlagen.',
          fen: '7k/R7/5N2/8/8/8/8/6K1 w - - 0 1',
          arrows: [
            ['a7', 'h7', 'b'],
            ['f6', 'h7', 'g'],
            ['f6', 'g8', 'g'],
          ],
        },
        { t: 'move', fen: '7k/R7/5N2/8/8/8/8/6K1 w - - 0 1', text: 'Setze matt.', ok: ['Rh7'], mate: true },
      ],
    },
    {
      id: 'm-schaefer',
      title: 'Das Schäfermatt und wie du es abwehrst',
      about: 'Das schnelle Matt auf f7, und wie du nicht darauf hereinfällst.',
      steps: [
        {
          t: 'info',
          title: 'Das Ziel: f7',
          text: 'Der Bauer f7 ist am Anfang nur vom König gedeckt. Dame und Läufer greifen ihn gemeinsam an. Wer nur ein paar Bauernzüge macht und die Dame früh herausholt, fällt oft darauf herein.',
          fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
          arrows: [
            ['h5', 'f7', 'r'],
            ['c4', 'f7', 'r'],
          ],
        },
        {
          t: 'move',
          fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
          text: 'Du hast Schwarz. Weiß droht auf f7 matt. Wehre die Drohung ab.',
          ok: ['Nf6', 'g6', 'Qe7', 'Nh6'],
          wrong: { Nd4: 'Das greift die Dame nicht an. Es folgt Dxf7 matt.', Nge7: 'Der Springer nimmt dem König das Feld e7 weg. Dxf7 ist wieder matt.' },
          hint: 'Deck f7 oder greife die Dame an.',
        },
        {
          t: 'move',
          fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
          text: 'Und hier hat Schwarz nicht aufgepasst. Setze matt.',
          ok: ['Qxf7'],
          mate: true,
        },
      ],
    },
    {
      id: 'm-denken',
      title: 'Matt finden: die Denkregel',
      about: 'In welcher Reihenfolge du Züge prüfst.',
      steps: [
        {
          t: 'info',
          title: 'Erst Schach, dann Schlagen, dann Drohen',
          text: 'Wenn du Matt suchst, geh alle Schachgebote durch. Jeder Zug, der den König angreift, ist ein Kandidat. Prüfe dann: Wohin kann der König ausweichen? Kann ich das Schach schlagen oder blockieren? Meistens bleiben nur zwei oder drei Züge, und du siehst schnell, ob einer matt setzt.',
        },
        { t: 'quiz', q: 'Du suchst Matt. Womit beginnst du?', options: ['Mit allen Schachgeboten', 'Mit dem Zug der Dame', 'Mit dem Tausch der Türme'], answer: 0, why: 'Matt braucht immer ein Schach. Zähle zuerst alle Schachgebote auf.' },
        {
          t: 'move',
          fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
          text: 'Zähle in Gedanken die Schachgebote durch und setze matt.',
          ok: ['Ra8'],
          mate: true,
        },
      ],
    },
  ],
};
