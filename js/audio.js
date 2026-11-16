// Sons synthétisés avec Web Audio (aucun fichier). Démarre après le premier toucher.
const KEY = 'testqi.son';
let ctx = null, master = null, amb = null;
let on = localStorage.getItem(KEY) !== '0';

function ensure() {
  if (ctx) return ctx;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = on ? 1 : 0;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, dur, { type = 'sine', vol = 0.08, at = 0, slide = 0 } = {}) {
  if (!ensure() || !on) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function startAmbient() {
  if (!ensure() || amb) return;
  const g = ctx.createGain();
  g.gain.value = 0.0001;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.7;
  const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
  lfo.frequency.value = 0.07; lfoG.gain.value = 180;
  lfo.connect(lfoG).connect(lp.frequency);
  const oscs = [110, 164.81, 220.5, 246.94].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i % 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    o.detune.value = (i - 1.5) * 4;
    o.connect(lp);
    o.start();
    return o;
  });
  lp.connect(g).connect(master);
  lfo.start();
  g.gain.exponentialRampToValueAtTime(0.022, ctx.currentTime + 4);
  amb = { g, oscs, lfo };
}

export const sfx = {
  unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    startAmbient();
  },
  get on() { return on; },
  toggle() {
    on = !on;
    localStorage.setItem(KEY, on ? '1' : '0');
    if (ensure()) master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.08);
    if (on) this.unlock();
    return on;
  },
  tap: () => tone(740, 0.09, { vol: 0.04 }),
  ok: () => { tone(880, 0.35, { vol: 0.06 }); tone(1318.5, 0.5, { vol: 0.045, at: 0.08 }); },
  bad: () => tone(196, 0.32, { type: 'triangle', vol: 0.07, slide: 0.8 }),
  tick: () => tone(1046, 0.06, { vol: 0.025 }),
  start: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.5, { vol: 0.045, at: i * 0.09 })),
  star: () => { tone(1567.98, 0.6, { vol: 0.04 }); tone(2093, 0.8, { vol: 0.025, at: 0.06 }); },
  result: () => [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => tone(f, 1.2, { vol: 0.045, at: i * 0.14 })),
  digit: (d) => tone(392 * 2 ** (d / 12), 0.4, { vol: 0.05 }),
};
