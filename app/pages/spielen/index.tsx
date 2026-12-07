import { Bot } from './Bot';
import { Endspiele } from './Endspiele';
import { Vision } from './Vision';

export function Spielen({ params }: { params: string[] }) {
  switch (params[0]) {
    case 'bot':
      return <Bot />;
    case 'endspiele':
      return <Endspiele id={params[1]} />;
    case 'vision':
      return <Vision mode={params[1]} />;
    default:
      return (
        <section class="page">
          <h1>Üben und spielen</h1>
          <div class="tiles">
            <a class="tile" href="#/spielen/bot">
              <strong>Gegen Bots spielen</strong>
              <span class="muted small">20 Gegner von 250 bis 2800, mit Vorgabe, Hinweis und Zug zurück. Danach Auswertung.</span>
            </a>
            <a class="tile" href="#/spielen/endspiele">
              <strong>Endspiele</strong>
              <span class="muted small">Matt mit wenigen Figuren, Bauernendspiele, Lucena und Philidor gegen die Engine.</span>
            </a>
            <a class="tile" href="#/spielen/vision">
              <strong>Brett-Sicht</strong>
              <span class="muted small">Koordinaten, Feldfarben, Springerwege und Blindschach.</span>
            </a>
            <a class="tile" href="#/analyse/brett">
              <strong>Analyse-Brett</strong>
              <span class="muted small">Eigene Stellungen und Varianten mit Engine, Tablebase und Cloud-Bewertung.</span>
            </a>
          </div>
        </section>
      );
  }
}
