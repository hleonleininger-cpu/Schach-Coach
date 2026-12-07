import type { Course } from '../../core/lesson';

export const endspiele: Course = {
  id: 'endspiele',
  title: 'Endspiele',
  about: 'Das Spiel mit wenig Material: König und Bauer, Opposition und die wichtigsten Turmendspiele.',
  level: 1000,
  lessons: [
    {
      id: 'e-koenig',
      title: 'Der König im Endspiel',
      about: 'Jetzt kämpft der König mit.',
      steps: [
        {
          t: 'info',
          title: 'Vom Opfer zum Kämpfer',
          text: 'Im Mittelspiel versteckst du den König. Im Endspiel, wenn Damen und die meisten Figuren abgetauscht sind, ist er eine starke Figur. Er hilft den Bauern, die Gegner zu stoppen, und besetzt wichtige Felder.',
        },
        { t: 'quiz', q: 'Wann zieht der König ins Zentrum?', options: ['Wenn die Damen getauscht sind und wenig Material übrig ist', 'In der Eröffnung', 'Nie'], answer: 0, why: 'Ohne Dame und viele Figuren droht kein Matt mehr, und jeder Zug zählt.' },
      ],
    },
    {
      id: 'e-opposition',
      title: 'Opposition',
      about: 'Die wichtigste Regel im Bauernendspiel.',
      steps: [
        {
          t: 'info',
          title: 'Gegenüber',
          text: 'Stehen sich die Könige mit genau einem Feld dazwischen gegenüber, hat der Spieler die Opposition, der NICHT am Zug ist. Der andere muss ausweichen und den Weg freigeben. Wer die Opposition hat, kann den gegnerischen König zurückdrängen.',
          fen: '8/8/8/4k3/8/4K3/8/8 w - - 0 1',
          marks: ['e3', 'e5'],
        },
        { t: 'move', fen: '8/8/8/4k3/8/8/4PK2/8 w - - 0 1', text: 'Weiß am Zug. Nur ein Zug gewinnt: Erobere die Opposition und einen Platz vor dem Bauern.', ok: ['Ke3'], verify: true, hint: 'Der König muss vor den Bauern.' },
        { t: 'move', fen: '8/8/8/3k4/8/8/3PK3/8 w - - 0 1', text: 'Wieder gewinnt nur ein Zug. Der König geht vor den Bauern.', ok: ['Kd3'], verify: true },
        { t: 'quiz', q: 'Wer hat die Opposition, wenn sich die Könige mit einem Feld dazwischen gegenüberstehen?', options: ['Der, der NICHT am Zug ist', 'Der, der am Zug ist', 'Immer Weiß'], answer: 0, why: 'Der am Zug muss ausweichen. Deshalb willst du die Opposition haben, nicht am Zug sein.' },
      ],
    },
    {
      id: 'e-sechste',
      title: 'Der König vor dem Bauern',
      about: 'Die sechste Reihe als Schlüssel.',
      steps: [
        {
          t: 'info',
          title: 'Auf der sechsten Reihe',
          text: 'Steht dein König mit dem Bauern auf der fünften Reihe vor ihm auf der sechsten Reihe, gewinnst du immer, egal, wer am Zug ist. Das ist die Grundregel für die Umwandlung.',
          fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
          marks: ['e6'],
        },
        { t: 'move', fen: '2k5/8/2K5/2P5/8/8/8/8 w - - 0 1', text: 'Der König steht auf der sechsten Reihe vor dem Bauern. Gewinne.', ok: ['Kd6', 'Kb6'], verify: true },
        { t: 'quiz', fen: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', q: 'Schwarz ist am Zug. Wer gewinnt?', options: ['Weiß', 'Schwarz', 'Remis'], answer: 0, why: 'Der König auf der sechsten Reihe vor dem Bauern gewinnt, auch wenn Schwarz am Zug ist.' },
        { t: 'move', fen: '4k3/8/8/4PK2/8/8/8/8 b - - 0 1', text: 'Du verteidigst als Schwarz. Nur zwei Züge halten Remis, hole die Opposition.', ok: ['Kf7', 'Ke7'], verify: true },
      ],
    },
    {
      id: 'e-randbauer',
      title: 'Der Randbauer',
      about: 'Warum der a- und der h-Bauer oft nicht gewinnen.',
      steps: [
        {
          t: 'info',
          title: 'Die Ecke als Rettung',
          text: 'Mit nur einem Randbauern gewinnt man kein Endspiel, wenn der gegnerische König die Umwandlungsecke erreicht. Er sitzt dort, und die Dame wäre patt. Deshalb tauscht man Figuren nicht blind in ein Endspiel mit Randbauern ab.',
          fen: '7k/8/7K/7P/8/8/8/8 w - - 0 1',
          marks: ['h8'],
        },
        { t: 'quiz', fen: '6k1/8/8/7P/6K1/8/8/8 w - - 0 1', q: 'Weiß hat nur den Randbauern h5 und der schwarze König kann die Ecke erreichen. Ergebnis bei bestem Spiel?', options: ['Remis', 'Weiß gewinnt', 'Schwarz gewinnt'], answer: 0, why: 'Der König erreicht h8 oder g7, und Weiß kommt nicht weiter.' },
      ],
    },
    {
      id: 'e-quadrat',
      title: 'Die Regel des Quadrats',
      about: 'Holt der König den Bauern noch ein?',
      steps: [
        {
          t: 'info',
          title: 'Ein Blick genügt',
          text: 'Stell dir ein Quadrat vor: Seine eine Kante ist der Weg des Bauern bis zur Umwandlung, die anderen Kanten liegen auf den Linien daneben. Betritt der König das Quadrat, holt er den Bauern ein. Bleibt er außerhalb, läuft der Bauer durch. Vergiss nicht, wer am Zug ist.',
          fen: '7k/8/8/8/p7/8/4K3/8 w - - 0 1',
          marks: ['a4', 'a1', 'd1', 'd4'],
        },
        { t: 'quiz', fen: '7k/8/8/8/p7/8/4K3/8 w - - 0 1', q: 'Weiß ist am Zug. Erreicht der König das Quadrat des schwarzen Bauern?', options: ['Ja, mit Kd3', 'Nein'], answer: 0, why: 'Der König geht auf d3, ins Quadrat. Er holt den Bauern auf a2 oder b2 ein.' },
      ],
    },
    {
      id: 'e-lucena',
      title: 'Turmendspiel: Die Lucena-Stellung',
      about: 'Mit Turm und Bauer die Umwandlung erzwingen.',
      steps: [
        {
          t: 'info',
          title: 'Eine Brücke bauen',
          text: 'Der Bauer steht auf der siebten Reihe, der König davor, der gegnerische König ist abgeschnitten. Um den eigenen König aus der Umwandlungsreihe herauszuführen, brauchst du Schutz vor Schachs: Du baust mit dem Turm eine Brücke, indem du ihn auf die vierte Reihe stellst und dein König dahinter Deckung findet.',
          fen: '3K4/3P1k2/8/8/8/8/r7/4R3 w - - 0 1',
          arrows: [['e1', 'e4', 'g']],
        },
        { t: 'quiz', q: 'Wozu dient die Brücke in der Lucena-Stellung?', options: ['Der König kann hinter dem Turm vor Schachs des Gegners Deckung finden', 'Um den Turm abzutauschen', 'Um den Bauern zu opfern'], answer: 0, why: 'Der Turm auf der vierten Reihe blockiert die Schachs, und der König erreicht die Umwandlung.' },
      ],
    },
    {
      id: 'e-philidor',
      title: 'Turmendspiel: Die Philidor-Stellung',
      about: 'Wie du Remis hältst.',
      steps: [
        {
          t: 'info',
          title: 'Die sechste Reihe halten',
          text: 'Wer mit dem Turm verteidigt, stellt ihn auf die sechste Reihe. Der gegnerische König kann dann nicht ins Brett eindringen. Zieht der Bauer auf die sechste Reihe, wechselt der Turm hinter den König und gibt von hinten Schach.',
          fen: '4k3/8/r7/3KP3/8/8/8/3R4 b - - 0 1',
          arrows: [['a6', 'h6', 'b']],
        },
        { t: 'move', fen: '4k3/8/r7/3KP3/8/8/8/3R4 b - - 0 1', text: 'Du hältst Remis, solange der Turm auf der sechsten Reihe bleibt. Ziehe mit dem König.', ok: ['Ke7', 'Kf7', 'Kd7'], verify: true },
        { t: 'quiz', q: 'Welche Reihe ist in der Philidor-Verteidigung entscheidend?', options: ['Die sechste', 'Die erste', 'Die vierte'], answer: 0, why: 'Der Turm auf der sechsten Reihe hält den gegnerischen König zurück.' },
      ],
    },
    {
      id: 'e-turm',
      title: 'Turmendspiele: drei Regeln',
      about: 'Faustregeln für das häufigste Endspiel.',
      steps: [
        {
          t: 'info',
          title: 'Drei Regeln',
          text: '1. Stelle den Turm hinter den Freibauern, den eigenen oder fremden. 2. Halte deinen Turm aktiv, auch wenn dich das einen Bauern kostet. 3. Schneide den gegnerischen König ab, wo es geht. Passive Türme verlieren Turmendspiele.',
        },
        { t: 'quiz', q: 'Wo steht dein Turm am besten, wenn du einen Freibauern hast?', options: ['Hinter dem Bauern', 'Vor dem Bauern', 'In der Ecke'], answer: 0, why: 'Hinter dem Bauern schützt er ihn und wird mit jedem Schritt stärker.' },
        { t: 'quiz', q: 'Dein Turm muss sich entscheiden: passiv verteidigen oder aktiv einen Bauern opfern?', options: ['Meistens aktiv', 'Immer passiv', 'Egal'], answer: 0, why: 'Ein aktiver Turm erzeugt Drohungen. Der passive Turm wird langsam erdrückt.' },
      ],
    },
  ],
};
