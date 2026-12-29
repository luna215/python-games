// All sound is synthesised with Web Audio: effects, dialogue blips, TV static, a low dread
// drone, and a small step sequencer for the music. Nothing plays until the first key or tap.

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

interface AudioGraph {
  ac: AudioContext;
  master: GainNode;
  sfxBus: GainNode;
  musicBus: GainNode;
  noise: AudioBuffer;
  staticGain: GainNode;
  staticFilter: BiquadFilterNode;
  droneGain: GainNode;
  droneFilter: BiquadFilterNode;
}

const MUTE_KEY = 'house-rules.muted';
const MASTER_LEVEL = 0.9;
const MUSIC_LEVEL = 0.42;
const MUSIC_DUCKED = 0.12;

let audio: AudioGraph | null = null;
let muted = false;
let wantSong: SongName | null = null;
let wantStatic = 0;
let wantDread = 0;
let ducked = false;
let hushed = false;

try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  /* private mode */
}

export function isMuted(): boolean {
  return muted;
}

export function unlock(): void {
  if (audio) {
    if (audio.ac.state === 'suspended') void audio.ac.resume();
    return;
  }
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctor) return;
  const ac = new Ctor();
  const master = ac.createGain();
  master.gain.value = muted ? 0 : MASTER_LEVEL;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 4;
  comp.connect(master);
  master.connect(ac.destination);
  const sfxBus = ac.createGain();
  sfxBus.gain.value = 0.7;
  sfxBus.connect(comp);
  const musicBus = ac.createGain();
  musicBus.gain.value = MUSIC_LEVEL;
  musicBus.connect(comp);

  const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const hissSource = ac.createBufferSource();
  hissSource.buffer = noise;
  hissSource.loop = true;
  const staticFilter = ac.createBiquadFilter();
  staticFilter.type = 'bandpass';
  staticFilter.frequency.value = 3200;
  staticFilter.Q.value = 0.5;
  const staticGain = ac.createGain();
  staticGain.gain.value = 0;
  hissSource.connect(staticFilter).connect(staticGain).connect(sfxBus);
  hissSource.start();

  // A pair of slightly detuned low saws through a filter: the sound of a room that is wrong.
  const droneGain = ac.createGain();
  droneGain.gain.value = 0;
  const droneFilter = ac.createBiquadFilter();
  droneFilter.type = 'lowpass';
  droneFilter.frequency.value = 180;
  droneFilter.connect(droneGain).connect(sfxBus);
  for (const f of [55, 55.7]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.connect(droneFilter);
    o.start();
  }

  audio = { ac, master, sfxBus, musicBus, noise, staticGain, staticFilter, droneGain, droneFilter };
  setStatic(wantStatic);
  setDread(wantDread);
  applyMusicLevel();
  if (wantSong) {
    const song = wantSong;
    wantSong = null;
    currentSong = null;
    music(song);
  }
}

export function toggleMute(): boolean {
  muted = !muted;
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (audio)
    audio.master.gain.setTargetAtTime(muted ? 0 : MASTER_LEVEL, audio.ac.currentTime, 0.05);
  return muted;
}

function applyMusicLevel(): void {
  if (!audio) return;
  const level = hushed ? 0 : ducked ? MUSIC_DUCKED : MUSIC_LEVEL;
  audio.musicBus.gain.setTargetAtTime(level, audio.ac.currentTime, hushed ? 0.03 : 0.1);
}

/** Lower the music (and silence the static) while something important is said. */
export function duck(on: boolean): void {
  ducked = on;
  applyMusicLevel();
  if (!audio) return;
  if (on) audio.staticGain.gain.setTargetAtTime(0, audio.ac.currentTime, 0.05);
  else setStatic(wantStatic);
}

/** Cut the music to silence (and bring it back). Silence is scarier than any song. */
export function hush(on: boolean): void {
  hushed = on;
  applyMusicLevel();
}

/** TV static bed, level 0–1. */
export function setStatic(level: number, ramp = 0.15): void {
  wantStatic = level;
  if (!audio) return;
  audio.staticGain.gain.setTargetAtTime(level * 0.22, audio.ac.currentTime, ramp);
  audio.staticFilter.frequency.setTargetAtTime(2400 + level * 2600, audio.ac.currentTime, ramp);
}

/** A low, unsettling drone, level 0–1. */
export function setDread(level: number, ramp = 0.6): void {
  wantDread = level;
  if (!audio) return;
  audio.droneGain.gain.setTargetAtTime(level * 0.16, audio.ac.currentTime, ramp);
  audio.droneFilter.frequency.setTargetAtTime(150 + level * 260, audio.ac.currentTime, ramp);
}

// The bus of the effect currently being started. sfx() sets it, so every tone and hiss an
// effect makes lands on the same volume and pan.
let effectBus: AudioNode | null = null;

interface ToneOptions {
  f?: number;
  f2?: number;
  type?: OscillatorType;
  t?: number;
  v?: number;
  a?: number;
  when?: number;
  bus?: AudioNode;
  detune?: number;
}

function tone({
  f = 440,
  f2,
  type = 'square',
  t = 0.1,
  v = 0.2,
  a = 0.004,
  when = 0,
  bus,
  detune = 0,
}: ToneOptions): void {
  if (!audio) return;
  const { ac } = audio;
  const t0 = ac.currentTime + when;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t0 + t);
  o.detune.value = detune;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
  o.connect(g).connect(bus ?? effectBus ?? audio.sfxBus);
  o.start(t0);
  o.stop(t0 + t + 0.05);
}

interface HissOptions {
  t?: number;
  v?: number;
  f?: number;
  f2?: number;
  q?: number;
  type?: BiquadFilterType;
  when?: number;
  a?: number;
  bus?: AudioNode;
}

function hiss({
  t = 0.2,
  v = 0.3,
  f = 2000,
  f2,
  q = 1,
  type = 'bandpass',
  when = 0,
  a = 0.004,
  bus,
}: HissOptions): void {
  if (!audio) return;
  const { ac } = audio;
  const t0 = ac.currentTime + when;
  const s = ac.createBufferSource();
  s.buffer = audio.noise;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(f, t0);
  if (f2) filter.frequency.exponentialRampToValueAtTime(f2, t0 + t);
  filter.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
  s.connect(filter)
    .connect(g)
    .connect(bus ?? effectBus ?? audio.sfxBus);
  s.start(t0, Math.random() * 1.5);
  s.stop(t0 + t + 0.05);
}

const SFX = {
  jump: () => tone({ f: 220, f2: 430, t: 0.12, v: 0.08, type: 'triangle' }),
  land: () => hiss({ t: 0.07, v: 0.18, f: 500, type: 'lowpass' }),
  step: () => hiss({ t: 0.03, v: 0.05, f: 1800, q: 2 }),
  /** A lamp or a lit window: a soft, slightly wrong chime. */
  lamp: () => {
    tone({ f: 392, t: 0.5, v: 0.08, type: 'sine' });
    tone({ f: 587, t: 0.7, v: 0.06, type: 'sine', when: 0.1, detune: 18 });
    hiss({ t: 0.2, v: 0.06, f: 4000 });
  },
  /** Picking up something Luna needs. */
  pickup: () => {
    [330, 415, 494, 659].forEach((f, i) => {
      tone({ f, t: 0.9, v: 0.09, type: 'sine', when: i * 0.14, detune: i * 9 });
      tone({ f: f / 2, t: 1.1, v: 0.05, type: 'triangle', when: i * 0.14 });
    });
    hiss({ t: 0.8, v: 0.12, f: 900, f2: 5000, a: 0.3, when: 0.2 });
  },
  die: () => {
    hiss({ t: 0.55, v: 0.35, f: 5000, f2: 300 });
    tone({ f: 220, f2: 40, t: 0.45, v: 0.1, type: 'sawtooth' });
  },
  door: () => {
    tone({ f: 190, f2: 110, t: 0.18, v: 0.12, type: 'triangle' });
    hiss({ t: 0.12, v: 0.1, f: 900 });
  },
  click: () => {
    hiss({ t: 0.03, v: 0.4, f: 3500, type: 'highpass' });
    tone({ f: 90, t: 0.06, v: 0.2, type: 'sine' });
  },
  tvon: () => {
    SFX.click();
    tone({ f: 7800, t: 1.2, v: 0.012, type: 'sine', a: 0.05 });
    hiss({ t: 0.6, v: 0.25, f: 3000, when: 0.03 });
  },
  slam: () => {
    hiss({ t: 0.35, v: 0.8, f: 260, type: 'lowpass' });
    tone({ f: 85, f2: 38, t: 0.32, v: 0.5, type: 'sine' });
  },
  thump: () => {
    hiss({ t: 0.08, v: 0.35, f: 700, type: 'lowpass' });
    tone({ f: 140, f2: 60, t: 0.1, v: 0.25, type: 'sine' });
  },
  whoosh: () => {
    hiss({ t: 1.6, v: 0.45, f: 200, f2: 6000, a: 0.6 });
    tone({ f: 80, f2: 900, t: 1.6, v: 0.06, type: 'sawtooth', a: 0.8 });
  },
  plug: () => {
    tone({ f: 160, f2: 55, t: 0.35, v: 0.2, type: 'square' });
    hiss({ t: 0.3, v: 0.35, f: 6000, type: 'highpass' });
  },
  spark: () => hiss({ t: 0.1, v: 0.2, f: 7000, type: 'highpass' }),
  hostHurt: () => {
    tone({ f: 300, f2: 60, t: 0.5, v: 0.15, type: 'sawtooth' });
    hiss({ t: 0.5, v: 0.3, f: 2000 });
  },
  charge: () => tone({ f: 200, f2: 900, t: 0.8, v: 0.05, type: 'sawtooth', a: 0.4 }),
  beam: () => {
    hiss({ t: 0.45, v: 0.35, f: 1500, q: 0.5 });
    tone({ f: 110, t: 0.45, v: 0.12, type: 'sawtooth' });
  },
  crash: () => {
    hiss({ t: 0.25, v: 0.3, f: 1200, f2: 300 });
    tone({ f: 120, f2: 50, t: 0.2, v: 0.15, type: 'square' });
  },
  warn: () => tone({ f: 880, t: 0.06, v: 0.05, type: 'square' }),
  crtoff: () => {
    tone({ f: 2400, f2: 40, t: 0.6, v: 0.12, type: 'sine' });
    hiss({ t: 0.4, v: 0.3, f: 4000, f2: 200 });
  },
  beep: () => tone({ f: 1760, t: 0.08, v: 0.06, type: 'square' }),
  scribble: () => hiss({ t: 0.05, v: 0.12, f: 2600 + Math.random() * 1600, q: 3 }),
  unplug: () => {
    tone({ f: 120, f2: 50, t: 0.2, v: 0.2, type: 'square' });
    hiss({ t: 0.08, v: 0.3, f: 2500 });
  },
  select: () => tone({ f: 660, t: 0.05, v: 0.07, type: 'square' }),
  confirm: () => {
    tone({ f: 660, t: 0.06, v: 0.08 });
    tone({ f: 990, t: 0.1, v: 0.08, when: 0.06 });
  },
  /** A plate being scrubbed. */
  scrub: () => hiss({ t: 0.18, v: 0.09, f: 1800 + Math.random() * 1200, q: 2.5, a: 0.05 }),
  drip: () => {
    tone({ f: 1500, f2: 800, t: 0.06, v: 0.07, type: 'sine' });
    tone({ f: 1400, f2: 700, t: 0.09, v: 0.025, type: 'sine', when: 0.16 });
  },
  /** Metal on metal: spatula hands on a pan. */
  clatter: () => {
    for (let i = 0; i < 5; i++) {
      const when = i * 0.045 + Math.random() * 0.02;
      hiss({ t: 0.05, v: 0.2, f: 5000 + Math.random() * 2500, type: 'highpass', when });
      tone({ f: 1300 + Math.random() * 1700, t: 0.12, v: 0.06, type: 'square', when });
    }
  },
  /** A basketball bounce. Pass `vol` and `pan` to place it in the room. */
  bounce: () => {
    tone({ f: 120, f2: 52, t: 0.13, v: 0.5, type: 'sine' });
    hiss({ t: 0.05, v: 0.22, f: 650, type: 'lowpass' });
    tone({ f: 330, f2: 200, t: 0.05, v: 0.08, type: 'triangle' });
  },
  squeak: () => {
    tone({ f: 1700, f2: 2700, t: 0.07, v: 0.045, type: 'triangle' });
    tone({ f: 2100, f2: 3000, t: 0.06, v: 0.04, type: 'triangle', when: 0.1 });
  },
  /** A fluorescent tube struggling. */
  flicker: () => {
    hiss({ t: 0.12, v: 0.14, f: 6000, type: 'highpass' });
    tone({ f: 100, t: 0.12, v: 0.05, type: 'sawtooth' });
  },
  lightsOut: () => {
    tone({ f: 70, f2: 40, t: 0.3, v: 0.3, type: 'sine' });
    hiss({ t: 0.2, v: 0.2, f: 300, type: 'lowpass' });
  },
  lightsOn: () => {
    SFX.click();
    tone({ f: 120, t: 0.25, v: 0.05, type: 'sawtooth', when: 0.02 });
    hiss({ t: 0.2, v: 0.1, f: 7000, type: 'highpass', when: 0.02 });
  },
  /** A stinger: a cluster of notes that should not be together. */
  scare: () => {
    for (const f of [233, 247, 311, 466])
      tone({ f, t: 1.1, v: 0.07, type: 'sawtooth', detune: Math.random() * 30 });
    hiss({ t: 0.8, v: 0.5, f: 3500, f2: 500 });
    tone({ f: 60, t: 0.9, v: 0.3, type: 'sine' });
  },
  whisper: () => {
    hiss({ t: 1.1, v: 0.12, f: 2200, f2: 3400, q: 9, a: 0.35 });
    hiss({ t: 0.9, v: 0.09, f: 3100, f2: 1800, q: 9, a: 0.3, when: 0.2 });
  },
  heartbeat: () => {
    tone({ f: 62, f2: 40, t: 0.14, v: 0.5, type: 'sine' });
    tone({ f: 58, f2: 38, t: 0.16, v: 0.4, type: 'sine', when: 0.17 });
  },
  creak: () => {
    tone({ f: 90, f2: 150, t: 0.6, v: 0.05, type: 'sawtooth', a: 0.15 });
    hiss({ t: 0.6, v: 0.1, f: 450, f2: 700, q: 9, a: 0.15 });
  },
  /** A heavy footstep from something that should not be able to walk. */
  footfall: () => {
    hiss({ t: 0.1, v: 0.3, f: 300, type: 'lowpass' });
    tone({ f: 70, f2: 38, t: 0.14, v: 0.35, type: 'sine' });
  },
} satisfies Record<string, () => void>;

export type SfxName = keyof typeof SFX;

export interface SfxOptions {
  /** 0–1 volume multiplier. */
  vol?: number;
  /** -1 (left) to 1 (right). */
  pan?: number;
}

export function sfx(name: SfxName, { vol = 1, pan = 0 }: SfxOptions = {}): void {
  if (!audio || vol <= 0) return;
  if (vol === 1 && pan === 0) {
    SFX[name]();
    return;
  }
  const gain = audio.ac.createGain();
  gain.gain.value = vol;
  const panner = audio.ac.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  gain.connect(panner).connect(audio.sfxBus);
  effectBus = gain;
  try {
    SFX[name]();
  } finally {
    effectBus = null;
  }
}

export type BlipVoice = 'host' | 'plain';

/** The little sound that goes with each typed character of dialogue. */
export function blip(voice: BlipVoice, pitch: number): void {
  if (!audio || !pitch) return;
  if (voice === 'host') {
    tone({ f: pitch * (0.9 + Math.random() * 0.3), t: 0.07, v: 0.06, type: 'sawtooth' });
    hiss({ t: 0.05, v: 0.05, f: 2500 });
  } else {
    tone({ f: pitch * (0.94 + Math.random() * 0.12), t: 0.045, v: 0.045, type: 'square' });
  }
}

// ── Music ─────────────────────────────────────────────────────────────────
// Each track is a string of 8th-note steps: a note ("C#5"), '-' to hold, '.' to rest.
// Drum tracks use k (kick), s (snare), h (hat).
interface TrackDef {
  wave?: OscillatorType;
  drums?: boolean;
  v: number;
  detune?: number;
  notes: string;
}

interface SongDef {
  bpm: number;
  tracks: readonly TrackDef[];
}

const SONGS = {
  // A music box that has been left running too long.
  title: {
    bpm: 60,
    tracks: [
      {
        wave: 'triangle',
        v: 0.09,
        detune: 24,
        notes: 'A4 - - . C5 - - . E5 - - . D5 - - . C5 - - . B4 - - . A4 - - - - . . .',
      },
      {
        wave: 'sine',
        v: 0.16,
        notes: 'A2 - - - - - - - - - - - - - - - F2 - - - - - - - - - - - E2 - - -',
      },
      {
        wave: 'sine',
        v: 0.02,
        notes: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . A#5 - . .',
      },
    ],
  },
  room: {
    bpm: 66,
    tracks: [
      {
        wave: 'triangle',
        v: 0.1,
        detune: 20,
        notes: 'E5 - - . D5 - - . C5 - - . B4 - - . A4 - . . C5 - . . B4 - - - - . . .',
      },
      {
        wave: 'sine',
        v: 0.12,
        notes: 'A2 - - - - - - - F2 - - - - - - - D2 - - - - - - - E2 - - - - - - -',
      },
      {
        wave: 'sine',
        v: 0.02,
        notes: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . . . A#5 .',
      },
    ],
  },
  // Channel Zero: a game-show theme played slow and a little flat.
  hub: {
    bpm: 90,
    tracks: [
      {
        wave: 'square',
        v: 0.04,
        detune: 30,
        notes: 'D5 . F5 . A5 . . . G#5 . F5 . D5 . . . C#5 . E5 . G5 . . . F5 . E5 . C#5 . . .',
      },
      {
        wave: 'triangle',
        v: 0.14,
        notes: 'D2 - - - - - - - A#1 - - - - - - - A1 - - - - - - - A1 - - - E2 - - -',
      },
      { drums: true, v: 0.3, notes: 'k . k . . . . . . . . . . . . .' },
    ],
  },
  // A lullaby hummed by something that learned the tune from a recording.
  kitchen: {
    bpm: 60,
    tracks: [
      {
        wave: 'sine',
        v: 0.15,
        detune: 44,
        notes: 'G4 - - . B4 - - . D5 - - . C5 - B4 - A4 - - . F#4 - - . G4 - - - - . . .',
      },
      {
        wave: 'triangle',
        v: 0.1,
        notes: 'G2 - - - - - - - - - - - - - - - D#2 - - - - - - - - - - - - - - -',
      },
    ],
  },
  gym: {
    bpm: 48,
    tracks: [
      {
        wave: 'sine',
        v: 0.2,
        detune: 16,
        notes: 'E2 - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -',
      },
      {
        wave: 'sine',
        v: 0.022,
        notes: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . F#6 - . .',
      },
    ],
  },
  boss: {
    bpm: 150,
    tracks: [
      {
        wave: 'sawtooth',
        v: 0.04,
        detune: 14,
        notes:
          'D5 . D5 . F5 . D5 . G5 . F5 . E5 . C5 . D5 . D5 . F5 . A5 . G#5 . G5 . F5 . E5 . A#4 . A#4 . D5 . A#4 . C5 . D5 . E5 . F5 . A4 . C#5 . E5 . A5 . G5 . F5 . E5 . C#5 .',
      },
      {
        wave: 'square',
        v: 0.045,
        notes:
          'D2 . D3 . D2 . D3 . D2 . D3 . D2 . D3 . D2 . D3 . D2 . D3 . D2 . D3 . D2 . D3 . A#1 . A#2 . A#1 . A#2 . C2 . C3 . C2 . C3 . A1 . A2 . A1 . A2 . A1 . A2 . C#2 . C#3 .',
      },
      { drums: true, v: 0.55, notes: 'k . h . s . h k k . h . s . s h' },
    ],
  },
  end: {
    bpm: 72,
    tracks: [
      {
        wave: 'triangle',
        v: 0.11,
        detune: 14,
        notes:
          'C5 - E5 - G5 - E5 - F5 - A5 - G5 - - - E5 - G5 - C6 - G5 - F5 - E5 - D5 - - - C5 - E5 - G5 - E5 - F5 - A5 - G5 - E5 - D5 - F5 - E5 - D5 - C5 - - - - - - -',
      },
      {
        wave: 'sine',
        v: 0.15,
        notes:
          'C3 - - - G2 - - - F2 - - - C3 - - - A2 - - - E2 - - - F2 - - - G2 - - - C3 - - - G2 - - - F2 - - - C3 - - - D3 - - - G2 - - - C3 - - - - - - -',
      },
    ],
  },
} satisfies Record<string, SongDef>;

export type SongName = keyof typeof SONGS;

type StepEvent = { kind: 'drum'; drum: string } | { kind: 'note'; f: number; len: number } | null;

interface Track extends TrackDef {
  seq: readonly StepEvent[];
}

const NOTE_OFFSETS: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function freq(token: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(token);
  const letter = m?.[1];
  const octave = m?.[3];
  if (letter === undefined || octave === undefined) return 0;
  const accidental = m?.[2] === '#' ? 1 : m?.[2] === 'b' ? -1 : 0;
  const semitones = (NOTE_OFFSETS[letter] ?? 0) + accidental + (Number(octave) + 1) * 12;
  return 440 * 2 ** ((semitones - 69) / 12);
}

function parse(track: TrackDef): StepEvent[] {
  const tokens = track.notes.trim().split(/\s+/);
  return tokens.map((token, i): StepEvent => {
    if (token === '.' || token === '-') return null;
    if (track.drums) return { kind: 'drum', drum: token };
    let len = 1;
    while (tokens[i + len] === '-') len++;
    return { kind: 'note', f: freq(token), len };
  });
}

const PARSED = new Map<SongName, { bpm: number; tracks: Track[] }>();
for (const [name, def] of Object.entries(SONGS) as Array<[SongName, SongDef]>) {
  PARSED.set(name, { bpm: def.bpm, tracks: def.tracks.map((tr) => ({ ...tr, seq: parse(tr) })) });
}

let currentSong: SongName | null = null;
let songGain: GainNode | null = null;
let stepIndex = 0;
let nextTime = 0;
let timer: ReturnType<typeof setInterval> | null = null;

/** Start a song (fading out the old one). Pass null for silence. */
export function music(name: SongName | null): void {
  if (name === currentSong) return;
  currentSong = name;
  if (!audio) {
    wantSong = name;
    return;
  }
  const { ac, musicBus } = audio;
  if (songGain) {
    const old = songGain;
    old.gain.setTargetAtTime(0, ac.currentTime, 0.25);
    setTimeout(() => old.disconnect(), 1500);
    songGain = null;
  }
  if (!name) return;
  songGain = ac.createGain();
  songGain.gain.value = 1;
  songGain.connect(musicBus);
  stepIndex = 0;
  nextTime = ac.currentTime + 0.08;
  timer ??= setInterval(schedule, 25);
}

function drum(kind: string, v: number, t0: number, out: AudioNode): void {
  if (!audio) return;
  const when = t0 - audio.ac.currentTime;
  if (kind === 'k') {
    tone({ f: 150, f2: 40, t: 0.16, v: 0.5 * v, type: 'sine', when, bus: out });
  } else if (kind === 's') {
    hiss({ t: 0.13, v: 0.22 * v, f: 1800, q: 0.7, when, bus: out });
    tone({ f: 210, t: 0.05, v: 0.1 * v, type: 'triangle', when, bus: out });
  } else if (kind === 'h') {
    hiss({ t: 0.03, v: 0.08 * v, f: 8000, type: 'highpass', when, bus: out });
  }
}

function schedule(): void {
  if (!audio || !songGain || !currentSong) return;
  const song = PARSED.get(currentSong);
  if (!song) return;
  const { ac } = audio;
  const dur = 60 / song.bpm / 2;
  while (nextTime < ac.currentTime + 0.12) {
    for (const track of song.tracks) {
      const ev = track.seq[stepIndex % track.seq.length];
      if (!ev) continue;
      if (ev.kind === 'drum') {
        drum(ev.drum, track.v, nextTime, songGain);
      } else if (ev.f) {
        const len = ev.len * dur;
        const o = ac.createOscillator();
        o.type = track.wave ?? 'square';
        o.frequency.value = ev.f;
        if (track.detune) o.detune.value = (Math.random() - 0.5) * track.detune;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, nextTime);
        g.gain.linearRampToValueAtTime(track.v, nextTime + 0.012);
        g.gain.setTargetAtTime(track.v * 0.6, nextTime + 0.05, 0.1);
        g.gain.setTargetAtTime(0.0001, nextTime + len * 0.85, 0.04);
        o.connect(g).connect(songGain);
        o.start(nextTime);
        o.stop(nextTime + len + 0.3);
      }
    }
    nextTime += dur;
    stepIndex++;
  }
}
