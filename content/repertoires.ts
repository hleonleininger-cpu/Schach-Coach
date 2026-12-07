import type { Repertoire } from '../core/repertoire';

/** Mitgelieferte Starter-Repertoires. Eigene Zugfolgen, von Stockfish auf grobe Fehler geprüft. */
export const STARTER: Repertoire[] = [
  {
    id: 'italienisch',
    name: 'Italienische Partie (Weiß)',
    color: 'w',
    about: 'Klare Entwicklung, Druck auf f7 und ein starkes Zentrum. Ein guter erster Eröffnungsaufbau mit Weiß.',
    lines: [
      { id: 'pianissimo', name: 'Giuoco Pianissimo', note: 'Ruhig aufbauen: c3, d3, Rochade, Sbd2.', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O', 'Re1', 'a6', 'Bb3', 'Ba7', 'h3', 'h6', 'Nbd2'] },
      { id: 'pianissimo-be7', name: 'Pianissimo gegen Be7', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Be7', 'O-O', 'O-O', 'Re1', 'd6', 'c3'] },
      { id: 'grosses-zentrum', name: 'Mit d4 ins Zentrum', note: 'Nach c3 folgt d4. Schwarz bekommt Gegenspiel, du bekommst das Zentrum.', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2', 'Bxd2+', 'Nbxd2', 'd5', 'exd5', 'Nxd5', 'Qb3'] },
      { id: 'evans', name: 'Evans-Gambit', note: 'Ein Bauer für schnelle Entwicklung und ein starkes Zentrum.', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O', 'd6', 'cxd4', 'Bb6', 'Nc3'] },
      { id: 'zweispringer', name: 'Zweispringerspiel', note: 'Gegen 3...Sf6 ist 4.Sg5 scharf, aber du bekommst Initiative.', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Na5', 'Bb5+', 'c6', 'dxc6', 'bxc6', 'Be2', 'h6', 'Nf3', 'e4', 'Ne5'] },
    ],
  },
  {
    id: 'london',
    name: 'Londoner System (Weiß)',
    color: 'w',
    about: 'Ein Aufbau, den du fast immer spielen kannst: d4, Lf4, e3, Sf3. Wenig Theorie, klare Pläne.',
    lines: [
      { id: 'vs-d5', name: 'Gegen 1...d5 und ...e6', moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'e6', 'Nf3', 'Bd6', 'Bg3', 'O-O', 'Nbd2', 'c5', 'c3', 'Nc6', 'Bd3'] },
      { id: 'vs-c5', name: 'Gegen ...c5 und ...Sc6', moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6', 'Nd2', 'e6', 'Ngf3', 'Bd6', 'Bg3', 'O-O', 'Bd3', 'b6', 'Ne5'] },
      { id: 'vs-kid', name: 'Gegen Königsindisch', moves: ['d4', 'Nf6', 'Bf4', 'g6', 'e3', 'Bg7', 'Nf3', 'O-O', 'h3', 'd6', 'Be2', 'Nbd7', 'O-O', 'c5', 'c3'] },
      { id: 'vs-c5-direkt', name: 'Gegen 2...c5', moves: ['d4', 'd5', 'Bf4', 'c5', 'e3', 'Nc6', 'c3', 'Qb6', 'Qb3', 'c4', 'Qxb6', 'axb6', 'Nd2', 'e6', 'Ngf3'] },
    ],
  },
  {
    id: 'caro-kann',
    name: 'Caro-Kann (Schwarz)',
    color: 'b',
    about: 'Solide gegen 1.e4: erst c6, dann d5. Der Läufer kommt vor die Bauernkette.',
    lines: [
      { id: 'klassisch', name: 'Klassisch: 4...Lf5', moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6', 'h4', 'h6', 'Nf3', 'Nd7', 'h5', 'Bh7', 'Bd3', 'Bxd3', 'Qxd3', 'e6'] },
      { id: 'vorstoss', name: 'Vorstoßvariante 3.e5', moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5', 'Be3', 'cxd4', 'Nxd4', 'Ne7', 'Nd2', 'Nd7'] },
      { id: 'abtausch', name: 'Abtauschvariante', moves: ['e4', 'c6', 'd4', 'd5', 'exd5', 'cxd5', 'c4', 'Nf6', 'Nc3', 'e6', 'Nf3', 'Be7', 'cxd5', 'Nxd5', 'Bd3', 'Nc6', 'O-O', 'O-O'] },
    ],
  },
  {
    id: 'damengambit-abgelehnt',
    name: 'Damengambit abgelehnt (Schwarz)',
    color: 'b',
    about: 'Antwort auf 1.d4 mit c4: ...d5, ...e6 und ...Sf6. Solide, wenig Überraschungen.',
    lines: [
      { id: 'klassisch', name: 'Klassisch mit Lg5', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'h6', 'Bh4', 'b6', 'cxd5', 'Nxd5', 'Bxe7', 'Qxe7', 'Nxd5', 'exd5', 'Rc1', 'Be6'] },
      { id: 'slawisch', name: 'Slawische Verteidigung', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6', 'Bxc4', 'Bb4', 'O-O', 'Nbd7', 'Qe2', 'Bg6', 'e4', 'O-O'] },
    ],
  },
];
