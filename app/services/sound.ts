import { settings } from './settings';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!settings.get().sound) return null;
  try {
    ctx ??= new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, start = 0, slideTo?: number): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur: number, gain: number, cutoff: number): void {
  const a = audio();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

export const sound = {
  move: () => {
    noise(0.07, 0.5, 900);
    tone(180, 0.06, 'sine', 0.25, 0, 90);
  },
  capture: () => {
    noise(0.12, 0.8, 1800);
    tone(140, 0.1, 'triangle', 0.35, 0, 70);
  },
  check: () => {
    noise(0.1, 0.6, 1500);
    tone(660, 0.12, 'square', 0.08, 0.03);
  },
  correct: () => {
    tone(523, 0.12, 'sine', 0.2);
    tone(784, 0.18, 'sine', 0.2, 0.09);
  },
  wrong: () => {
    tone(220, 0.22, 'sawtooth', 0.15, 0, 140);
  },
  done: () => {
    tone(523, 0.12, 'sine', 0.2);
    tone(659, 0.12, 'sine', 0.2, 0.1);
    tone(784, 0.12, 'sine', 0.2, 0.2);
    tone(1047, 0.3, 'sine', 0.2, 0.3);
  },
};
