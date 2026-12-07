import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { APP_NAME } from '../i18n';

type Platform = 'ios' | 'android' | 'desktop';

export function platformOf(ua = navigator.userAgent, touch = navigator.maxTouchPoints): Platform {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

export function isInstalled(): boolean {
  return matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

interface PromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function Qr({ text }: { text: string }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }, [text]);
  return <div class="qr" role="img" aria-label="QR-Code zum Link der App" dangerouslySetInnerHTML={{ __html: svg }} />;
}

const STEPS: Record<Platform, { title: string; steps: string[] }> = {
  ios: {
    title: 'iPhone und iPad (Safari)',
    steps: [
      'Öffne diesen Link in Safari. In anderen Browsern fehlt der Menüpunkt.',
      'Tippe auf das Teilen-Symbol (Quadrat mit Pfeil nach oben).',
      'Wähle „Zum Home-Bildschirm“ und bestätige mit „Hinzufügen“.',
      'Starte die App ab jetzt über das neue Symbol. Nur so bleiben deine Daten dauerhaft gespeichert.',
    ],
  },
  android: {
    title: 'Android (Chrome)',
    steps: ['Öffne den Link in Chrome.', 'Tippe auf „Installieren“ (Knopf unten) oder im Menü ⋮ auf „App installieren“.', 'Starte die App über das neue Symbol.'],
  },
  desktop: {
    title: 'PC und Mac (Chrome, Edge)',
    steps: ['Klicke in der Adressleiste rechts auf das Installieren-Symbol (Monitor mit Pfeil).', 'Oder im Menü ⋮ auf „App installieren“ beziehungsweise „Schach-Coach installieren“.', 'Safari am Mac: Datei, „Zum Dock hinzufügen“.'],
  },
};

export function Installieren() {
  const url = useMemo(() => location.origin + location.pathname.replace(/index\.html$/, ''), []);
  const mine = platformOf();
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [installed, setInstalled] = useState(isInstalled());
  const [persist, setPersist] = useState<'unknown' | 'yes' | 'no'>('unknown');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setPrompt(((window as unknown as { __installPrompt?: PromptEvent }).__installPrompt as PromptEvent) ?? null);
    const on = (e: Event) => {
      e.preventDefault();
      setPrompt(e as PromptEvent);
    };
    const done = () => setInstalled(true);
    addEventListener('beforeinstallprompt', on);
    addEventListener('appinstalled', done);
    void navigator.storage?.persisted?.().then((p) => setPersist(p ? 'yes' : 'no'));
    return () => {
      removeEventListener('beforeinstallprompt', on);
      removeEventListener('appinstalled', done);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const r = await prompt.userChoice;
    if (r.outcome === 'accepted') setInstalled(true);
    setPrompt(null);
  }

  async function keep() {
    try {
      const ok = (await navigator.storage?.persist?.()) ?? false;
      setPersist(ok ? 'yes' : 'no');
      setMsg(ok ? 'Der Speicher ist jetzt geschützt.' : 'Der Browser hat abgelehnt. Mit der installierten App klappt es meist.');
    } catch {
      setMsg('Dein Browser unterstützt das nicht.');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMsg('Link kopiert.');
    } catch {
      setMsg(url);
    }
  }

  async function share() {
    try {
      await navigator.share?.({ title: APP_NAME, url });
    } catch {
      /* abgebrochen */
    }
  }

  const order: Platform[] = [mine, ...(['ios', 'android', 'desktop'] as Platform[]).filter((p) => p !== mine)];
  return (
    <section class="page">
      <h1>{APP_NAME} installieren</h1>
      {installed ? (
        <div class="card">
          <p>Die App ist installiert. Du kannst sie über das Symbol auf deinem Gerät starten.</p>
        </div>
      ) : (
        <p class="muted">Als installierte App startet sie schneller, läuft ohne Internet und behält deine Daten zuverlässiger.</p>
      )}
      {prompt && !installed && (
        <div class="card">
          <button class="primary" onClick={() => void install()}>
            Jetzt installieren
          </button>
        </div>
      )}
      {order.map((p, i) => (
        <div class="card" key={p} data-testid={`install-${p}`}>
          <h2>
            {STEPS[p].title}
            {i === 0 && <span class="badge"> dein Gerät</span>}
          </h2>
          <ol>
            {STEPS[p].steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      ))}
      <div class="card">
        <h2>An Freunde weitergeben</h2>
        <p class="muted small">Der Link genügt. Wer ihn öffnet, kann die App sofort benutzen. Für Konto und Wochenliga braucht es einen Einladungscode.</p>
        <p>
          <code data-testid="app-url">{url}</code>
        </p>
        <Qr text={url} />
        <div class="row wrap">
          <button onClick={() => void copy()}>Link kopieren</button>
          {typeof navigator.share === 'function' && <button onClick={() => void share()}>Teilen</button>}
        </div>
      </div>
      <div class="card">
        <h2>Speicher schützen</h2>
        <p class="small">Deine Daten liegen auf dem Gerät. Safari löscht sie bei Webseiten, die nicht installiert sind, nach etwa einer Woche ohne Besuch. Ein Konto mit Cloud-Abgleich sichert Wertung, Serie und Fortschritt zusätzlich.</p>
        <p class="small">Status: {persist === 'yes' ? 'geschützt' : persist === 'no' ? 'nicht geschützt' : 'unbekannt'}</p>
        {persist !== 'yes' && <button onClick={() => void keep()}>Dauerhaften Speicher anfordern</button>}
        {msg && <p class="muted small" role="status">{msg}</p>}
      </div>
    </section>
  );
}
