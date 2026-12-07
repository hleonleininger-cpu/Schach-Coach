import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { loadSettings } from './services/settings';
import './styles.css';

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
  const update = registerSW({
    onNeedRefresh() {
      showUpdate = () => void update(true);
      draw();
    },
  });
}

void start();
