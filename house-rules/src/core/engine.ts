// Core: the 480×270 screen (backed by twice as many pixels for the 3D rooms), scaling, input (keyboard + touch), the 60 Hz loop and math helpers.

export const W = 480;
export const H = 270;
export const T = 16; // tile size
/** Real canvas pixels per game pixel. 2D drawing stays in game pixels; 3D uses all of them. */
export const RES = 2;

export type Ctx = CanvasRenderingContext2D;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layer {
  canvas: HTMLCanvasElement;
  g: Ctx;
}

/** Look up an element that the page must contain, failing loudly if it is missing. */
function requireElement<E extends HTMLElement>(id: string, type: new () => E): E {
  const el = document.getElementById(id);
  if (!(el instanceof type)) throw new Error(`index.html is missing #${id}`);
  return el;
}

/** An off-screen canvas with a 2D context, crisp-pixel by default. */
export function createLayer(w: number, h: number): Layer {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D canvas is not available');
  g.imageSmoothingEnabled = false;
  return { canvas, g };
}

export const canvas = requireElement('screen', HTMLCanvasElement);
canvas.width = W * RES;
canvas.height = H * RES;
const screenContext = canvas.getContext('2d');
if (!screenContext) throw new Error('2D canvas is not available');
export const ctx: Ctx = screenContext;
ctx.setTransform(RES, 0, 0, RES, 0, 0);
ctx.imageSmoothingEnabled = false;

const crt = requireElement('crt', HTMLDivElement);

// Whole-number scaling keeps every game pixel the same size. Fall back to a
// fractional scale only when whole numbers would waste too much of the screen.
function fit(): void {
  const s = Math.min(innerWidth / W, innerHeight / H);
  const whole = Math.floor(s);
  const k = whole >= 1 && whole / s > 0.8 ? whole : s;
  for (const el of [canvas, crt]) {
    el.style.width = `${Math.floor(W * k)}px`;
    el.style.height = `${Math.floor(H * k)}px`;
  }
  // Shrinking with hard pixels shimmers, so smooth it when the screen has fewer pixels than we do.
  canvas.style.imageRendering = k * devicePixelRatio < RES ? 'auto' : 'pixelated';
  crt.style.setProperty('--px', `${k}px`);
}
addEventListener('resize', fit);
fit();

export function setCRT(on: boolean): void {
  crt.classList.toggle('on', on);
}

// ── Input ─────────────────────────────────────────────────────────────────
const BUTTONS = ['left', 'right', 'up', 'down', 'jump', 'act', 'pause', 'mute'] as const;
export type Button = (typeof BUTTONS)[number];

function isButton(value: string | undefined): value is Button {
  return BUTTONS.some((b) => b === value);
}

const KEYS: Readonly<Record<string, Button>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'jump',
  KeyZ: 'jump',
  KeyK: 'jump',
  KeyE: 'act',
  KeyX: 'act',
  Enter: 'act',
  KeyJ: 'act',
  Escape: 'pause',
  KeyP: 'pause',
  KeyM: 'mute',
};

const held = new Set<Button>();
const hits = new Set<Button>();
const rawKeys = new Set<string>();
const anyListeners: Array<(button: Button) => void> = [];

export const input = {
  /** Is the button currently held down? */
  down: (button: Button): boolean => held.has(button),
  /** Was the button pressed during this step? */
  hit: (button: Button): boolean => hits.has(button),
  /** Confirm: the act or jump button was pressed this step. */
  ok: (): boolean => hits.has('act') || hits.has('jump'),
  /** Is this physical key (a KeyboardEvent.code) held? Used for free movement. */
  raw: (code: string): boolean => rawKeys.has(code),
  /** The on-screen stick, each axis from -1 to 1. Up is negative y. */
  stick: { x: 0, y: 0 },
  /** Mouse or finger drag since the last step, in screen pixels. */
  look: { x: 0, y: 0 },
  press(button: Button): void {
    if (!held.has(button)) hits.add(button);
    held.add(button);
    for (const listener of anyListeners) listener(button);
  },
  release(button: Button): void {
    held.delete(button);
  },
  /** Called by the loop after every logic step. */
  endStep(): void {
    hits.clear();
    input.look.x = 0;
    input.look.y = 0;
  },
  onAny(listener: (button: Button) => void): void {
    anyListeners.push(listener);
  },
};

addEventListener('keydown', (e) => {
  const button = KEYS[e.code];
  if (!button || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  rawKeys.add(e.code);
  if (!e.repeat) input.press(button);
});
addEventListener('keyup', (e) => {
  rawKeys.delete(e.code);
  const button = KEYS[e.code];
  if (button) input.release(button);
});
addEventListener('blur', () => {
  held.clear();
  rawKeys.clear();
});

export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

/** `side` is the 2D layout (left, right, jump). `free` is first-person: a stick and a look pad. */
export type ControlMode = 'side' | 'free';
let mode: ControlMode = 'side';

const touchPads = requireElement('touch', HTMLDivElement);
const lookPad = requireElement('look', HTMLDivElement);
const stickEl = requireElement('stick', HTMLDivElement);
const knobEl = requireElement('knob', HTMLDivElement);

export function getControls(): ControlMode {
  return mode;
}

export function setControls(next: ControlMode): void {
  mode = next;
  touchPads.classList.toggle('free', next === 'free');
  lookPad.hidden = !isTouch || next !== 'free';
  input.stick.x = 0;
  input.stick.y = 0;
  if (next === 'side' && document.pointerLockElement === canvas) document.exitPointerLock();
}

export function isLocked(): boolean {
  return document.pointerLockElement === canvas;
}

if (isTouch) {
  touchPads.hidden = false;
  for (const el of touchPads.querySelectorAll('button')) {
    const key = el.dataset['k'];
    if (!isButton(key)) continue;
    const on = (e: PointerEvent): void => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('on');
      input.press(key);
    };
    const off = (e: Event): void => {
      e.preventDefault();
      el.classList.remove('on');
      input.release(key);
    };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  const STICK_RADIUS = 46;
  const moveStick = (e: PointerEvent): void => {
    const box = stickEl.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width / 2);
    const dy = e.clientY - (box.top + box.height / 2);
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, len / STICK_RADIUS);
    input.stick.x = (dx / len) * k;
    input.stick.y = (dy / len) * k;
    knobEl.style.transform = `translate(${input.stick.x * STICK_RADIUS}px, ${input.stick.y * STICK_RADIUS}px)`;
  };
  const releaseStick = (): void => {
    input.stick.x = 0;
    input.stick.y = 0;
    knobEl.style.transform = '';
  };
  stickEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stickEl.setPointerCapture(e.pointerId);
    moveStick(e);
  });
  stickEl.addEventListener('pointermove', (e) => {
    if (stickEl.hasPointerCapture(e.pointerId)) moveStick(e);
  });
  stickEl.addEventListener('pointerup', releaseStick);
  stickEl.addEventListener('pointercancel', releaseStick);

  const TOUCH_LOOK = 1.4;
  let lookId = -1;
  let lastX = 0;
  let lastY = 0;
  lookPad.addEventListener('pointerdown', (e) => {
    if (lookId !== -1) return;
    e.preventDefault();
    lookPad.setPointerCapture(e.pointerId);
    lookId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  lookPad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    input.look.x += (e.clientX - lastX) * TOUCH_LOOK;
    input.look.y += (e.clientY - lastY) * TOUCH_LOOK;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  const endLook = (e: PointerEvent): void => {
    if (e.pointerId === lookId) lookId = -1;
  };
  lookPad.addEventListener('pointerup', endLook);
  lookPad.addEventListener('pointercancel', endLook);
}

// Tapping or clicking the picture itself acts like E (advance dialogue, pick menu items).
// In first-person on a computer, a click captures the mouse for looking around instead.
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (mode === 'free' && !isTouch) {
    if (!isLocked()) void canvas.requestPointerLock();
    return;
  }
  input.press('act');
  setTimeout(() => input.release('act'), 90);
});

addEventListener('mousemove', (e) => {
  if (!isLocked()) return;
  input.look.x += e.movementX;
  input.look.y += e.movementY;
});

// Letting go of the mouse (Esc) while exploring opens the pause menu.
document.addEventListener('pointerlockchange', () => {
  if (!isLocked() && mode === 'free') input.press('pause');
});

// ── Loop ──────────────────────────────────────────────────────────────────
const STEP_MS = 1000 / 60;
const MAX_STEPS_PER_FRAME = 5;

/** Game logic runs at a fixed 60 steps a second; drawing happens once per display frame. */
export function loop(step: () => void, render: () => void): void {
  let last = performance.now();
  let acc = 0;
  const frame = (now: number): void => {
    acc += Math.min(250, now - last);
    last = now;
    let n = 0;
    while (acc >= STEP_MS && n < MAX_STEPS_PER_FRAME) {
      step();
      input.endStep();
      acc -= STEP_MS;
      n++;
    }
    if (n === MAX_STEPS_PER_FRAME) acc = 0;
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ── Math helpers ──────────────────────────────────────────────────────────
export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Move `v` toward `target` by at most `amt`. */
export function approach(v: number, target: number, amt: number): number {
  return v < target ? Math.min(v + amt, target) : Math.max(v - amt, target);
}

/** `rand(n)` is 0..n, `rand(a, b)` is a..b. */
export function rand(a = 1, b?: number): number {
  return b === undefined ? Math.random() * a : a + Math.random() * (b - a);
}

/** Random whole number from `a` to `b`, both included. */
export function irand(a: number, b: number): number {
  return Math.floor(rand(a, b + 1));
}

export function pick<V>(items: readonly V[]): V {
  const item = items[Math.floor(Math.random() * items.length)];
  if (item === undefined) throw new Error('pick() needs a non-empty list');
  return item;
}

export function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

export function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Seeded random, so painted details come out the same every time. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
