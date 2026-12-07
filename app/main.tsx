import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { initCloud } from './services/cloud';
import { loadSettings } from './services/settings';
import { startSync } from './services/sync';
import './styles.css';

// Der Installationsdialog (Android/PC) kommt früh und wird für die Installationsseite aufgehoben.
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as unknown as { __installPrompt?: Event }).__installPrompt = e;
});

const root = document.getElementById('app')!;
let showUpdate: (() => void) | undefined;

function draw() {
  render(<App onUpdate={showUpdate} />, root);
}

async function start() {
  try {
    await loadSettings();
  } catch (e) {
    console.warn('Einstellungen konnten nicht geladen werden', e);
  }
  draw();
  startSync();
  void initCloud();
  const update = registerSW({
    onNeedRefresh() {
      showUpdate = () => void update(true);
      draw();
    },
  });
}

void start();
