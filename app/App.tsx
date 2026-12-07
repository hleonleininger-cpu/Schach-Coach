import { useEffect, useState } from 'preact/hooks';
import { APP_NAME } from './i18n';
import { Account } from './pages/Account';
import { Analyse } from './pages/analyse';
import { DuelPage } from './pages/Duel';
import { Einstufung } from './pages/Einstufung';
import { Eroeffnungen } from './pages/Eroeffnungen';
import { Friends } from './pages/Friends';
import { Installieren } from './pages/Installieren';
import { Lernen } from './pages/Lernen';
import { Placeholder } from './pages/Placeholder';
import { Puzzles } from './pages/puzzles';
import { Settings } from './pages/Settings';
import { Spielen } from './pages/spielen';
import { Today } from './pages/Today';
import { go, useRoute } from './router';
import { Icon } from './ui/Icon';

const NAV = [
  { path: 'heute', label: 'Heute', icon: 'heute' },
  { path: 'puzzles', label: 'Puzzles', icon: 'puzzles' },
  { path: 'lernen', label: 'Lernen', icon: 'lernen' },
  { path: 'eroeffnungen', label: 'Eröffnungen', icon: 'eroeffnungen' },
  { path: 'spielen', label: 'Üben', icon: 'spielen' },
  { path: 'analyse', label: 'Analyse', icon: 'analyse' },
  { path: 'freunde', label: 'Freunde', icon: 'freunde' },
  { path: 'einstellungen', label: 'Einstellungen', icon: 'einstellungen' },
];

/** Seiten ohne eigenen Menüpunkt. */
const EXTRA = ['konto', 'duell', 'einstufung', 'installieren'];

function Page({ path, params }: { path: string; params: string[] }) {
  switch (path) {
    case 'heute':
      return <Today />;
    case 'puzzles':
      return <Puzzles params={params} />;
    case 'lernen':
      return <Lernen params={params} />;
    case 'eroeffnungen':
      return <Eroeffnungen params={params} />;
    case 'spielen':
      return <Spielen params={params} />;
    case 'analyse':
      return <Analyse params={params} />;
    case 'freunde':
      return <Friends />;
    case 'konto':
      return <Account />;
    case 'duell':
      return <DuelPage key={params[0]} id={params[0] ?? ''} />;
    case 'einstufung':
      return <Einstufung />;
    case 'installieren':
      return <Installieren />;
    case 'einstellungen':
      return <Settings />;
    default:
      return <Today />;
  }
}

export function App({ onUpdate }: { onUpdate?: () => void }) {
  const route = useRoute();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    addEventListener('online', on);
    addEventListener('offline', off);
    return () => {
      removeEventListener('online', on);
      removeEventListener('offline', off);
    };
  }, []);

  const active = NAV.some((n) => n.path === route.path) || EXTRA.includes(route.path) ? route.path : 'heute';
  return (
    <div class="shell">
      <aside class="side">
        <div class="brand">♞ {APP_NAME}</div>
        <nav>
          {NAV.map((n) => (
            <a key={n.path} href={`#/${n.path}`} class={n.path === active ? 'active' : ''} onClick={(e) => (e.preventDefault(), go(n.path))}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
            </a>
          ))}
        </nav>
      </aside>
      <main>
        {!online && <div class="banner">Du bist offline. Training mit gespeicherten Inhalten geht weiter.</div>}
        {onUpdate && (
          <div class="banner info">
            Eine neue Version ist da. <button onClick={onUpdate}>Jetzt aktualisieren</button>
          </div>
        )}
        <Page path={active} params={route.params} />
      </main>
    </div>
  );
}
