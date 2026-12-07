import type { Course } from '../../core/lesson';

export const strategie: Course = {
  id: 'strategie',
  title: 'Strategie',
  about: 'Pläne, Strukturen und gute Felder: wie du auch ohne Taktik besser stehst.',
  level: 1000,
  lessons: [
    {
      id: 's-struktur',
      title: 'Bauernstruktur',
      about: 'Isolierte, doppelte und rückständige Bauern.',
      steps: [
        {
          t: 'info',
          title: 'Bauern bewegen sich nicht zurück',
          text: 'Jeder Bauernzug verändert die Stellung für immer. Schwache Strukturen sind: der Doppelbauer (zwei Bauern auf einer Linie), der isolierte Bauer (ohne Nachbarbauern) und der rückständige Bauer (er kann nicht mehr sicher vorrücken).',
        },
        { t: 'quiz', fen: '4k3/8/8/8/8/2P5/2P5/4K3 w - - 0 1', marks: ['c2', 'c3'], q: 'Wie heißt diese Struktur?', options: ['Doppelbauer', 'Freibauer', 'Rückständiger Bauer'], answer: 0, why: 'Zwei Bauern auf derselben Linie sind ein Doppelbauer. Sie decken sich nicht gegenseitig.' },
        { t: 'quiz', fen: '4k3/8/8/8/8/8/P2P3P/4K3 w - - 0 1', marks: ['d2'], q: 'Der Bauer d2 hat keine Nachbarn auf der c- und e-Linie. Wie heißt er?', options: ['Isolierter Bauer', 'Freibauer', 'Rückständiger Bauer'], answer: 0, why: 'Ohne Nachbarbauern kann ihn kein Bauer decken. Er muss von Figuren geschützt werden.' },
        { t: 'quiz', q: 'Welcher Bauer ist besonders stark?', options: ['Der Freibauer, den kein gegnerischer Bauer aufhalten kann', 'Der Doppelbauer', 'Der Randbauer'], answer: 0, why: 'Ein Freibauer hat auf seinem Weg und auf den Nachbarlinien keine gegnerischen Bauern. Er bindet gegnerische Figuren.' },
      ],
    },
    {
      id: 's-linien',
      title: 'Offene Linien und Turm',
      about: 'Türme gehören auf Linien ohne Bauern.',
      steps: [
        {
          t: 'info',
          title: 'Die Linie öffnen',
          text: 'Türme sind hinter Bauern wirkungslos. Sie brauchen Linien, auf denen kein Bauer steht. Eine offene Linie ist völlig frei von Bauern, eine halboffene hat nur einen gegnerischen Bauern. Besetze offene Linien mit dem Turm, bevor es der Gegner tut.',
          fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/R3R1K1 w - - 0 1',
          marks: ['c1', 'd1', 'e1'],
        },
        { t: 'quiz', fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/R3R1K1 w - - 0 1', q: 'Welche dieser Linien ist offen?', options: ['Die c-Linie', 'Die a-Linie', 'Die f-Linie'], answer: 0, why: 'Auf c, d und e steht kein Bauer. Auf a stehen Bauern beider Seiten, auf f ebenfalls.' },
        { t: 'move', fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/R3R1K1 w - - 0 1', text: 'Ein Turm steht schon auf der e-Linie. Stelle den anderen auf eine offene Linie.', ok: ['Rac1', 'Rad1'], hint: 'Der Turm auf a1 ist eingesperrt.' },
        { t: 'quiz', q: 'Was ist das Ziel eines Turms auf einer offenen Linie?', options: ['In das gegnerische Lager einzudringen, vor allem auf die siebte Reihe', 'Die Linie nur zu verteidigen', 'Den eigenen König zu schützen'], answer: 0, why: 'Ein Turm auf der siebten Reihe greift Bauern an und fesselt den König an die Grundreihe.' },
      ],
    },
    {
      id: 's-laeuferpaar',
      title: 'Läuferpaar und Springer',
      about: 'Wann welche Figur besser ist.',
      steps: [
        {
          t: 'info',
          title: 'Läufer für offene, Springer für geschlossene Stellungen',
          text: 'Läufer sind stark, wenn das Brett offen ist: sie schießen über lange Diagonalen. Zwei Läufer zusammen decken beide Feldfarben und sind oft gegen Läufer und Springer im Vorteil. Springer lieben geschlossene Stellungen mit vielen Bauern, wo sie über die Kette springen und feste Posten besetzen können.',
        },
        { t: 'quiz', q: 'Das Brett ist weit offen, kaum Bauern. Welche Figur ist meist stärker?', options: ['Der Läufer', 'Der Springer', 'Beide gleich'], answer: 0, why: 'Der Läufer wirkt über das ganze Brett, der Springer ist langsam.' },
        { t: 'quiz', q: 'Welche Seite hat in offenen Stellungen oft einen Vorteil?', options: ['Wer zwei Läufer gegen Läufer und Springer hat', 'Wer zwei Springer hat', 'Wer mehr Bauern auf dem Rand hat'], answer: 0, why: 'Das Läuferpaar kontrolliert helle und dunkle Felder zugleich.' },
        { t: 'quiz', q: 'Was ist ein Springerposten (Vorposten)?', options: ['Ein Feld tief in der gegnerischen Hälfte, das kein gegnerischer Bauer mehr angreifen kann', 'Ein Feld in der Ecke', 'Ein Feld auf der Grundreihe'], answer: 0, why: 'Dort steht der Springer sicher, greift viele Felder an und lässt sich nur durch Figurentausch vertreiben.' },
      ],
    },
    {
      id: 's-koenig',
      title: 'Königssicherheit',
      about: 'Der Bauernschild und warum man ihn nicht aufreißt.',
      steps: [
        {
          t: 'info',
          title: 'Hinter den Bauern',
          text: 'Nach der Rochade bilden f-, g- und h-Bauer den Schutz des Königs. Jeder Zug daraus schwächt. Ziehe sie nur, wenn du es berechnet hast. Die beste Antwort auf einen Flügelangriff ist oft ein Gegenschlag in der Mitte.',
          fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7',
          marks: ['f2', 'g2', 'h2', 'g1'],
        },
        { t: 'quiz', q: 'Dein König ist rochiert. Was schwächt ihn am stärksten?', options: ['Der Vorstoß des g- und h-Bauern', 'Der Zug des a-Bauern', 'Ein Turmtausch'], answer: 0, why: 'Die Bauern vor dem König sind sein Schild. Wer sie vorschiebt, lässt Feldern und Linien freie Bahn.' },
        { t: 'quiz', q: 'Der Gegner hat auf dem Königsflügel viele Figuren. Was ist meist die beste Reaktion?', options: ['Im Zentrum aktiv werden und Figuren zur Verteidigung holen', 'Alle Bauern vorschieben', 'Die Dame tauschen und hoffen'], answer: 0, why: 'Ein Flügelangriff verliert gegen eine Reaktion im Zentrum, weil dort die Linien liegen.' },
      ],
    },
    {
      id: 's-plan',
      title: 'Einen Plan finden',
      about: 'Eine Frage genügt: Was will ich?',
      steps: [
        {
          t: 'info',
          title: 'Drei Fragen',
          text: '1. Was sind die Schwächen beider Seiten, zum Beispiel isolierte Bauern oder schlecht stehende Figuren? 2. Was ist meine schlechteste Figur, und wie bringe ich sie ins Spiel? 3. Was will der Gegner? Aus den Antworten folgt fast immer ein Plan.',
        },
        { t: 'quiz', q: 'Du weißt nicht, was du ziehen sollst. Welcher Gedanke hilft am meisten?', options: ['Verbessere deine schlechteste Figur', 'Ziehe einen Randbauern', 'Tausche die Dame'], answer: 0, why: 'Eine Figur, die nichts tut, ist ein Geschenk an den Gegner. Bring sie auf ein aktives Feld.' },
        { t: 'quiz', q: 'Was zeigt ein guter Plan im Mittelspiel?', options: ['Er nimmt auf Schwächen des Gegners Bezug', 'Er ist möglichst kompliziert', 'Er ändert sich jeden Zug'], answer: 0, why: 'Ein Plan ist keine Folge zufälliger Züge, sondern zielt auf eine konkrete Schwäche oder einen Vorteil.' },
      ],
    },
  ],
};
