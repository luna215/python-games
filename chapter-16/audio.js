// Every sound is synthesised with Web Audio, so there are no files to load.
// Browsers (iOS especially) only allow audio after a tap, so init() must be
// called from inside a pointer/click handler.

let ctx = null;
let master = null;
let noise = null;
let muted = false;

function unlockBlip() {
  const s = ctx.createBufferSource();
  s.buffer = ctx.createBuffer(1, 1, 22050);
  s.connect(master);
  s.start(0);
}

export function init() {
  if (ctx) {
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
      unlockBlip();
    }
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 6;
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(comp).connect(ctx.destination);

  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // A silent blip inside the gesture is what actually unlocks iOS.
  unlockBlip();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.02);
}
export const isMuted = () => muted;

// Sounds may be scheduled while a resume() is still settling; they play once it does.
const ready = () => ctx && ctx.state !== 'closed' && !muted;
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

function tone(freq, start, dur, { type = 'sine', vol = 0.2, attack = 0.005, slide = null, filter = null } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  let node = o;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filter.type || 'lowpass';
    f.frequency.value = filter.freq;
    node = o.connect(f);
  }
  node.connect(g).connect(master);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function hiss(start, dur, { vol = 0.2, from = 4000, to = 1200, q = 1 } = {}) {
  const n = ctx.createBufferSource();
  n.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, start);
  f.frequency.exponentialRampToValueAtTime(to, start + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  n.connect(f).connect(g).connect(master);
  n.start(start, Math.random() * 0.5);
  n.stop(start + dur + 0.05);
}

function shaperCurve(k) {
  const c = new Float32Array(1024);
  for (let i = 0; i < c.length; i++) c[i] = Math.tanh(k * (i / 511.5 - 1));
  return c;
}

// A two-stroke engine: a distorted saw+square buzz, chopped by an LFO at
// half the firing rate, with filtered noise on top for the chain.
// Returns { set(level 0..1), stop() } or null when audio isn't available.
export function engine() {
  if (!ready()) return null;
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(master);

  const a = ctx.createOscillator();
  a.type = 'sawtooth';
  const b = ctx.createOscillator();
  b.type = 'square';
  const ga = ctx.createGain();
  ga.gain.value = 0.35;
  const gb = ctx.createGain();
  gb.gain.value = 0.18;
  const shaper = ctx.createWaveShaper();
  shaper.curve = shaperCurve(6);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 3;
  const chop = ctx.createGain();
  chop.gain.value = 0.6;
  const lfo = ctx.createOscillator();
  lfo.type = 'square';
  const depth = ctx.createGain();
  depth.gain.value = 0.4;
  lfo.connect(depth).connect(chop.gain);
  a.connect(ga).connect(shaper);
  b.connect(gb).connect(shaper);
  shaper.connect(lp).connect(chop).connect(out);

  const n = ctx.createBufferSource();
  n.buffer = noise;
  n.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 3200;
  bp.Q.value = 0.7;
  const ng = ctx.createGain();
  ng.gain.value = 0;
  n.connect(bp).connect(ng).connect(out);

  const ctl = {
    set(level, tc = 0.06) {
      const t = ctx.currentTime;
      const f = 46 + level * 150;
      a.frequency.setTargetAtTime(f, t, tc);
      b.frequency.setTargetAtTime(f * 1.013, t, tc);
      lfo.frequency.setTargetAtTime(f / 2, t, tc);
      lp.frequency.setTargetAtTime(700 + level * 3000, t, tc);
      depth.gain.setTargetAtTime(0.45 - level * 0.3, t, tc);
      ng.gain.setTargetAtTime(level * level * 0.16, t, tc);
      out.gain.setTargetAtTime(level > 0.01 ? 0.18 + level * 0.32 : 0, t, tc);
    },
    stop(fade = 0.25) {
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, fade / 3);
      for (const s of [a, b, lfo, n]) s.stop(t + fade + 0.2);
    },
  };
  ctl.set(0, 0.01);
  a.start();
  b.start();
  lfo.start();
  n.start();
  return ctl;
}

// The full start-up: idle, a hard rev, then fade back down.
export function rev(ms = 1800) {
  const e = engine();
  if (!e) return;
  e.set(0.25, 0.02);
  setTimeout(() => e.set(1, 0.12), 120);
  setTimeout(() => e.set(0.75, 0.1), ms * 0.55);
  setTimeout(() => e.set(1, 0.08), ms * 0.65);
  setTimeout(() => e.set(0.3, 0.2), ms * 0.85);
  setTimeout(() => e.stop(0.5), ms);
}

// An engine that coughs and dies. `strength` 1..2 makes it try harder.
export function sputter(strength = 1) {
  if (!ready()) return;
  const t = ctx.currentTime;
  const count = 2 + strength * 2;
  for (let i = 0; i < count; i++) {
    const at = t + i * (0.1 + Math.random() * 0.04);
    const v = 0.35 * (1 - i / (count + 1)) * (0.7 + strength * 0.25);
    tone(58 + Math.random() * 14, at, 0.1, { type: 'sawtooth', vol: v, slide: 38, filter: { freq: 700 } });
    hiss(at, 0.06, { vol: v * 0.5, from: 1200, to: 400 });
  }
}

export function click() {
  if (!ready()) return;
  tone(1900, ctx.currentTime, 0.035, { vol: 0.09 });
}

export function tick(i = 0) {
  if (!ready()) return;
  tone(660 + i * 40, ctx.currentTime, 0.05, { type: 'triangle', vol: 0.08 });
}

export function swap() {
  if (!ready()) return;
  const t = ctx.currentTime;
  hiss(t, 0.09, { vol: 0.12, from: 2500, to: 5000, q: 2 });
  tone(420, t, 0.07, { type: 'triangle', vol: 0.08, slide: 620 });
}

export function chime() {
  if (!ready()) return;
  const t = ctx.currentTime;
  [72, 76, 79, 84].forEach((n, i) => {
    tone(midi(n + 12), t + i * 0.07, 0.5, { type: 'triangle', vol: 0.14 });
    tone(midi(n), t + i * 0.07, 0.4, { type: 'sine', vol: 0.08 });
  });
}

export function wrong() {
  if (!ready()) return;
  const t = ctx.currentTime;
  tone(150, t, 0.22, { type: 'square', vol: 0.12, slide: 95, filter: { freq: 900 } });
}

export function stamp() {
  if (!ready()) return;
  const t = ctx.currentTime;
  tone(170, t, 0.22, { type: 'sine', vol: 0.5, slide: 45 });
  hiss(t, 0.05, { vol: 0.25, from: 900, to: 300 });
}

export function slice(combo = 1) {
  if (!ready()) return;
  const t = ctx.currentTime;
  hiss(t, 0.14, { vol: 0.3, from: 6500, to: 1400, q: 1.4 });
  tone(90 + combo * 25, t, 0.12, { type: 'sawtooth', vol: 0.16, slide: 260, filter: { freq: 2200 } });
}

export function splat() {
  if (!ready()) return;
  const t = ctx.currentTime;
  hiss(t, 0.12, { vol: 0.2, from: 700, to: 200, q: 0.8 });
}

export function pop() {
  if (!ready()) return;
  tone(500 + Math.random() * 400, ctx.currentTime, 0.06, { type: 'triangle', vol: 0.05, slide: 1200 });
}

// "Happy Birthday to You" is public domain. Square-wave lead, triangle bass.
export function birthday() {
  if (!ready()) return 0;
  const beat = 60 / 138;
  const G4 = 67, A4 = 69, B4 = 71, C5 = 72, D5 = 74, E5 = 76, F5 = 77, G5 = 79;
  const tune = [
    [G4, 0.75], [G4, 0.25], [A4, 1], [G4, 1], [C5, 1], [B4, 2],
    [G4, 0.75], [G4, 0.25], [A4, 1], [G4, 1], [D5, 1], [C5, 2],
    [G4, 0.75], [G4, 0.25], [G5, 1], [E5, 1], [C5, 1], [B4, 1], [A4, 1],
    [F5, 0.75], [F5, 0.25], [E5, 1], [C5, 1], [D5, 1], [C5, 3],
  ];
  // [bass note, beat it lands on]
  const bass = [[48, 1], [43, 4], [43, 7], [48, 10], [48, 13], [41, 16], [43, 19], [48, 22]];
  const t0 = ctx.currentTime + 0.1;
  let at = 0;
  for (const [n, len] of tune) {
    tone(midi(n), t0 + at * beat, len * beat * 0.92, { type: 'square', vol: 0.07, filter: { freq: 3200 } });
    tone(midi(n + 12), t0 + at * beat, len * beat * 0.5, { type: 'triangle', vol: 0.03 });
    at += len;
  }
  for (const [n, b] of bass) tone(midi(n), t0 + b * beat, beat * 2.6, { type: 'triangle', vol: 0.16 });
  return at * beat * 1000;
}
