import type { Category, Phase } from './motifs';

export const CATEGORY_LABEL: Record<Category, string> = {
  mate_missed: 'Matt verpasst',
  mate_allowed: 'Matt zugelassen',
  material_loss: 'Material eingestellt',
  tactic_missed: 'Taktik verpasst',
  opening: 'Eröffnungsfehler',
  endgame: 'Endspielfehler',
  positional: 'Positionelle Ungenauigkeit',
};

export const PHASE_LABEL: Record<Phase, string> = {
  opening: 'Eröffnung',
  middlegame: 'Mittelspiel',
  endgame: 'Endspiel',
};

export const PHASE_IN: Record<Phase, string> = {
  opening: 'in der Eröffnung',
  middlegame: 'im Mittelspiel',
  endgame: 'im Endspiel',
};

/** Kurzer, konkreter Rat pro Fehlerart. */
export const CATEGORY_ADVICE: Record<Category, string> = {
  mate_missed:
    'Prüfe vor jedem Zug alle Schachgebote, auch die scheinbar sinnlosen. Wenn der gegnerische König wenig Fluchtfelder hat, zähle durch: Schach, Antwort, Schach, Matt.',
  mate_allowed:
    'Frag dich vor dem Ziehen: Welche Schachs hat der Gegner danach? Achte auf deine Grundreihe und darauf, wie viele Figuren deinen König decken.',
  material_loss:
    'Mach vor jedem Zug einen Sicherheitscheck: Was greift der Gegner nach meinem Zug an? Welche meiner Figuren sind ungedeckt? Ungedeckte Figuren sind die häufigste Ursache für verlorene Partien.',
  tactic_missed:
    'Suche in jeder Stellung zuerst Schach, Schlagzüge und Drohungen, für dich und für den Gegner. Tägliche Taktikaufgaben schärfen den Blick für Gabeln, Fesselungen und Abzüge.',
  opening:
    'Halte dich an die Grundsätze: Figuren entwickeln, Zentrum besetzen, früh rochieren, nicht mehrfach mit derselben Figur ziehen. Lerne zwei bis drei Eröffnungen mit den Ideen dahinter, nicht nur die Züge.',
  endgame:
    'Übe die Grundlagen: König aktivieren, Opposition, Freibauern, Turmendspiele (Lucena, Philidor). Im Endspiel entscheidet jedes Tempo.',
  positional:
    'Ein Plan hilft mehr als der nächste Zug: Welche Figur steht am schlechtesten? Wo sind schwache Felder oder offene Linien? Verbessere zuerst deine schlechteste Figur.',
};

/** Passende Lichess-Puzzle-Themen je Fehlerart. */
export const CATEGORY_THEMES: Record<Category, string[]> = {
  mate_missed: ['mateIn1', 'mateIn2', 'mate'],
  mate_allowed: ['backRankMate', 'defensiveMove', 'mate'],
  material_loss: ['hangingPiece', 'trappedPiece', 'defensiveMove'],
  tactic_missed: ['fork', 'pin', 'skewer', 'discoveredAttack'],
  opening: ['opening', 'hangingPiece'],
  endgame: ['endgame', 'pawnEndgame', 'rookEndgame'],
  positional: ['advantage', 'middlegame', 'quietMove'],
};

export interface Theme {
  id: string;
  name: string;
  lesson: string;
}

export const THEMES: Theme[] = [
  {
    id: 'mateIn1',
    name: 'Matt in 1',
    lesson: 'Prüfe jedes Schachgebot. Matt heißt: Der König steht im Schach und kann weder ausweichen, noch den Angreifer schlagen, noch den Angriff blockieren. Zähle seine Fluchtfelder.',
  },
  {
    id: 'mateIn2',
    name: 'Matt in 2',
    lesson: 'Suche zuerst einen Zug, der die Fluchtfelder wegnimmt (oft ein Schach), und prüfe, ob jede Antwort des Gegners zu einem Mattzug führt.',
  },
  {
    id: 'backRankMate',
    name: 'Grundreihenmatt',
    lesson: 'Der König steht hinter seinen eigenen Bauern auf der Grundreihe und hat keine Luft. Ein Turm oder eine Dame auf der Grundreihe setzt matt. Schaffe dir selbst ein Luftloch (h3 oder h6), bevor es nötig wird.',
  },
  {
    id: 'fork',
    name: 'Gabel',
    lesson: 'Eine Figur greift zwei Ziele gleichzeitig an, der Gegner kann nur eines retten. Springer sind besonders gefährlich, weil man ihre Sprünge leicht übersieht. Eine Gabel mit Schach ist unabwehrbar.',
  },
  {
    id: 'pin',
    name: 'Fesselung',
    lesson: 'Eine Figur darf nicht ziehen, weil dahinter eine wertvollere steht (oder der König). Greife die gefesselte Figur mehrfach an, sie kann sich nicht wehren.',
  },
  {
    id: 'skewer',
    name: 'Spieß',
    lesson: 'Umgekehrte Fesselung: Die wertvolle Figur steht vorn und muss weichen, dahinter fällt die andere. Linienfiguren (Turm, Läufer, Dame) spießen.',
  },
  {
    id: 'discoveredAttack',
    name: 'Abzugsangriff',
    lesson: 'Eine Figur zieht weg und gibt der Linienfigur dahinter freie Bahn. Die ziehende Figur kann dabei selbst drohen (Doppelangriff).',
  },
  {
    id: 'hangingPiece',
    name: 'Ungedeckte Figur',
    lesson: 'Prüfe vor jedem Zug, welche Figuren ungedeckt stehen, bei dir und beim Gegner. Genau hier gehen die meisten Partien verloren.',
  },
  {
    id: 'trappedPiece',
    name: 'Gefangene Figur',
    lesson: 'Eine Figur hat keine sicheren Felder mehr und kann gewonnen werden. Zähle die Fluchtfelder, bevor du einen Läufer oder die Dame in die gegnerische Hälfte schickst.',
  },
  {
    id: 'defensiveMove',
    name: 'Verteidigung',
    lesson: 'Der Gegner droht etwas. Finde die Drohung, dann den Zug, der sie mit dem geringsten Aufwand stoppt: wegziehen, decken, blockieren oder zurückschlagen.',
  },
  {
    id: 'opening',
    name: 'Eröffnung',
    lesson: 'Entwickle Figuren, besetze das Zentrum, rochiere früh. Taktiken in der Eröffnung entstehen oft, wenn jemand einen Entwicklungsrückstand hat.',
  },
  {
    id: 'endgame',
    name: 'Endspiel',
    lesson: 'Aktiviere den König, schaffe Freibauern und denke in Tempi. Im Endspiel zählt Genauigkeit mehr als Ideenreichtum.',
  },
  {
    id: 'advantage',
    name: 'Vorteil ausbauen',
    lesson: 'Du stehst besser, jetzt kommt es darauf an, den Vorteil sauber zu verwerten: Figuren tauschen, Drohungen des Gegners löschen, dann zuschlagen.',
  },
  {
    id: 'crushing',
    name: 'Gewinnstellung',
    lesson: 'In dieser Stellung steht ein klarer Gewinn bereit. Suche forcierende Züge: Schach, Schlagzüge, Drohungen.',
  },
];

export function themeById(id: string): Theme | undefined {
  return THEMES.find((t) => t.id === id);
}
