/** Deutsche Namen und Erklärungen für die Lichess-Themen der Aufgaben. */

export interface ThemeInfo {
  name: string;
  text?: string;
}

export const THEME_INFO: Record<string, ThemeInfo> = {
  fork: { name: 'Gabel', text: 'Eine Figur greift zwei Ziele gleichzeitig an, der Gegner kann nur eines retten. Springer sind besonders gefährlich, weil man ihre Sprünge leicht übersieht.' },
  pin: { name: 'Fesselung', text: 'Eine Figur darf nicht ziehen, weil dahinter eine wertvollere steht (oder der König). Greife die gefesselte Figur mehrfach an.' },
  skewer: { name: 'Spieß', text: 'Umgekehrte Fesselung: Die wertvolle Figur steht vorn und muss weichen, dahinter fällt die andere.' },
  discoveredAttack: { name: 'Abzugsangriff', text: 'Eine Figur zieht weg und gibt der Linienfigur dahinter freie Bahn. Die ziehende Figur kann dabei selbst drohen.' },
  discoveredCheck: { name: 'Abzugsschach', text: 'Eine Figur zieht weg und gibt dadurch Schach. Die ziehende Figur kann in diesem Moment fast frei wirken, weil der Gegner das Schach beantworten muss.' },
  doubleCheck: { name: 'Doppelschach', text: 'Zwei Figuren geben gleichzeitig Schach. Dagegen hilft nur ein Königszug, Schlagen oder Blocken reicht nie.' },
  deflection: { name: 'Ablenkung', text: 'Eine Figur wird von ihrer wichtigen Aufgabe weggelockt, zum Beispiel vom Schutz einer anderen Figur oder eines Mattfeldes.' },
  attraction: { name: 'Anziehung', text: 'Der gegnerische König oder eine Figur wird durch ein Opfer auf ein Feld gezogen, wo er angreifbar ist.' },
  clearance: { name: 'Räumung', text: 'Ein Feld oder eine Linie wird frei gemacht, damit eine andere Figur dort wirken kann.' },
  interference: { name: 'Linienunterbrechung', text: 'Eine Figur wird zwischen zwei gegnerische Figuren gestellt und trennt so deren Verbindung.' },
  intermezzo: { name: 'Zwischenzug', text: 'Statt des erwarteten Zugs kommt erst ein anderer, meist mit Schach oder Drohung, und die Folge ändert sich.' },
  xRayAttack: { name: 'Röntgenangriff', text: 'Eine Figur wirkt durch eine andere hindurch auf ein Feld, zum Beispiel zwei Türme hintereinander.' },
  zugzwang: { name: 'Zugzwang', text: 'Jeder mögliche Zug verschlechtert die Stellung des Spielers am Zug. Das Beste wäre, nicht ziehen zu müssen.' },
  sacrifice: { name: 'Opfer', text: 'Material wird gegeben, um dafür Matt, mehr Material oder eine entscheidende Stellung zu bekommen.' },
  quietMove: { name: 'Stiller Zug', text: 'Weder Schach noch Schlagzug, aber der Zug schafft eine Drohung, die sich nicht mehr abwehren lässt.' },
  defensiveMove: { name: 'Verteidigung', text: 'Der Gegner droht etwas. Finde die Drohung und den Zug, der sie mit dem geringsten Aufwand stoppt.' },
  capturingDefender: { name: 'Verteidiger schlagen', text: 'Die Figur, die ein Ziel deckt, wird geschlagen. Danach fällt das ungeschützte Ziel.' },
  hangingPiece: { name: 'Ungedeckte Figur', text: 'Prüfe, welche Figuren ungedeckt stehen, bei dir und beim Gegner. Genau hier gehen die meisten Partien verloren.' },
  trappedPiece: { name: 'Gefangene Figur', text: 'Eine Figur hat keine sicheren Felder mehr und kann gewonnen werden.' },
  exposedKing: { name: 'Offener König', text: 'Der König hat kaum Deckung. Schachs und Opfer wirken hier stärker als sonst.' },
  advancedPawn: { name: 'Weit vorgerückter Bauer', text: 'Ein Bauer kurz vor der Umwandlung bindet gegnerische Figuren und schafft Drohungen.' },
  promotion: { name: 'Umwandlung', text: 'Ein Bauer erreicht die letzte Reihe und wird zur neuen Figur, meist zur Dame.' },
  underPromotion: { name: 'Unterverwandlung', text: 'Die Umwandlung in Turm, Läufer oder Springer ist hier besser als in die Dame, etwa um ein Patt zu vermeiden oder Schach mit Gabel zu geben.' },
  enPassant: { name: 'En passant', text: 'Ein Bauer schlägt einen gegnerischen Bauern, der gerade zwei Felder vorgerückt ist, im Vorbeigehen.' },
  castling: { name: 'Rochade', text: 'Die Rochade spielt in dieser Aufgabe eine taktische Rolle.' },
  attackingF2F7: { name: 'Angriff auf f2/f7', text: 'Die Felder f2 und f7 sind am Anfang nur vom König gedeckt und deshalb ein häufiges Ziel.' },
  kingsideAttack: { name: 'Angriff am Königsflügel', text: 'Der Angriff richtet sich gegen den König, der auf dem Königsflügel (kurz rochiert) steht.' },
  queensideAttack: { name: 'Angriff am Damenflügel', text: 'Der Angriff richtet sich gegen den König, der auf dem Damenflügel (lang rochiert) steht.' },
  collinearMove: { name: 'Zug auf derselben Linie', text: 'Eine Figur zieht auf der Linie einer gegnerischen Figur oder entlang der eigenen Angriffsrichtung.' },
  zwischenzug: { name: 'Zwischenzug' },
  mate: { name: 'Matt' },
  mateIn1: { name: 'Matt in 1', text: 'Prüfe jedes Schachgebot. Matt heißt: Der König steht im Schach und kann weder ausweichen noch den Angreifer schlagen noch den Angriff blockieren.' },
  mateIn2: { name: 'Matt in 2', text: 'Suche zuerst einen Zug, der Fluchtfelder wegnimmt (oft ein Schach), und prüfe, ob jede Antwort zu einem Mattzug führt.' },
  mateIn3: { name: 'Matt in 3' },
  mateIn4: { name: 'Matt in 4' },
  mateIn5: { name: 'Matt in 5 oder länger' },
  backRankMate: { name: 'Grundreihenmatt', text: 'Der König steht hinter seinen eigenen Bauern auf der Grundreihe und hat keine Luft. Ein Turm oder eine Dame auf der Grundreihe setzt matt. Schaffe dir selbst ein Luftloch, bevor es nötig wird.' },
  smotheredMate: { name: 'Erstickungsmatt', text: 'Ein Springer setzt den König matt, der von seinen eigenen Figuren umstellt ist.' },
  anastasiaMate: { name: 'Anastasia-Matt' },
  arabianMate: { name: 'Arabisches Matt', text: 'Turm und Springer setzen den König in der Ecke matt.' },
  bodenMate: { name: 'Boden-Matt', text: 'Zwei Läufer auf sich kreuzenden Diagonalen setzen matt, eigene Figuren des Königs versperren die Fluchtfelder.' },
  doubleBishopMate: { name: 'Doppelläufer-Matt' },
  dovetailMate: { name: 'Dovetail-Matt' },
  swallowstailMate: { name: 'Schwalbenschwanz-Matt' },
  hookMate: { name: 'Haken-Matt' },
  killBoxMate: { name: 'Kill-Box-Matt' },
  vukovicMate: { name: 'Vukovic-Matt' },
  balestraMate: { name: 'Balestra-Matt' },
  blindSwineMate: { name: 'Blind-Swine-Matt' },
  cornerMate: { name: 'Eckmatt' },
  epauletteMate: { name: 'Epauletten-Matt' },
  morphysMate: { name: 'Morphy-Matt' },
  operaMate: { name: 'Opernmatt' },
  pillsburysMate: { name: 'Pillsbury-Matt' },
  triangleMate: { name: 'Dreiecks-Matt' },
  opening: { name: 'Eröffnung' },
  middlegame: { name: 'Mittelspiel' },
  endgame: { name: 'Endspiel', text: 'Aktiviere den König, schaffe Freibauern und denke in Tempi. Im Endspiel zählt Genauigkeit mehr als Ideenreichtum.' },
  pawnEndgame: { name: 'Bauernendspiel' },
  rookEndgame: { name: 'Turmendspiel' },
  bishopEndgame: { name: 'Läuferendspiel' },
  knightEndgame: { name: 'Springerendspiel' },
  queenEndgame: { name: 'Damenendspiel' },
  queenRookEndgame: { name: 'Dame-und-Turm-Endspiel' },
  advantage: { name: 'Vorteil ausbauen', text: 'Du stehst besser, jetzt kommt es darauf an, den Vorteil sauber zu verwerten.' },
  crushing: { name: 'Gewinnstellung' },
  equality: { name: 'Ausgleich' },
  oneMove: { name: 'Ein Zug' },
  short: { name: 'Kurz' },
  long: { name: 'Lang' },
  veryLong: { name: 'Sehr lang' },
  master: { name: 'Aus Meisterpartie' },
  masterVsMaster: { name: 'Meister gegen Meister' },
  superGM: { name: 'Aus Großmeisterpartie' },
};

export function themeName(id: string): string {
  return THEME_INFO[id]?.name ?? id;
}

/** Themen, die nur die Art der Aufgabe beschreiben und für Erklärungen nichts beitragen. */
const META = new Set(['short', 'long', 'veryLong', 'oneMove', 'crushing', 'advantage', 'equality', 'master', 'masterVsMaster', 'superGM', 'opening', 'middlegame', 'endgame', 'mate']);

/** Die Themen einer Aufgabe, die sich zum Erklären eignen (ohne Meta-Themen). */
export function explainable(themes: string[]): string[] {
  const main = themes.filter((t) => !META.has(t));
  return main.length ? main : themes.filter((t) => THEME_INFO[t]?.text);
}

export interface ThemeGroup {
  title: string;
  ids: string[];
}

export const THEME_GROUPS: ThemeGroup[] = [
  { title: 'Taktik', ids: ['fork', 'pin', 'skewer', 'discoveredAttack', 'discoveredCheck', 'doubleCheck', 'deflection', 'attraction', 'clearance', 'interference', 'intermezzo', 'xRayAttack', 'zugzwang', 'sacrifice', 'quietMove', 'defensiveMove', 'capturingDefender', 'hangingPiece', 'trappedPiece', 'exposedKing', 'attackingF2F7'] },
  { title: 'Matt', ids: ['mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'backRankMate', 'smotheredMate', 'anastasiaMate', 'arabianMate', 'bodenMate', 'doubleBishopMate', 'dovetailMate', 'hookMate', 'killBoxMate', 'vukovicMate', 'cornerMate', 'epauletteMate', 'morphysMate', 'operaMate', 'pillsburysMate', 'triangleMate'] },
  { title: 'Bauern', ids: ['advancedPawn', 'promotion', 'underPromotion', 'enPassant'] },
  { title: 'Phase', ids: ['opening', 'middlegame', 'endgame', 'pawnEndgame', 'rookEndgame', 'bishopEndgame', 'knightEndgame', 'queenEndgame'] },
  { title: 'Angriff', ids: ['kingsideAttack', 'queensideAttack', 'castling'] },
];
