// Drawing helpers: pixel shapes, ordered dithering, TV static, dithered darkness, particles.

import { createLayer, ctx, H, RES, W, type Ctx, type Layer } from './engine';

export const INK = '#140f1c';
export const BAYER: readonly number[] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function rect(g: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** A one-pixel Bresenham line. */
export function line(g: Ctx, ax: number, ay: number, bx: number, by: number, c: string): void {
  let x0 = Math.round(ax);
  let y0 = Math.round(ay);
  const x1 = Math.round(bx);
  const y1 = Math.round(by);
  g.fillStyle = c;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (let i = 0; i < 4000; i++) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

export function thick(
  g: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  c: string,
  w = 3,
): void {
  const r = Math.floor(w / 2);
  for (let ox = -r; ox <= r; ox++) {
    for (let oy = -r; oy <= r; oy++) line(g, x0 + ox, y0 + oy, x1 + ox, y1 + oy, c);
  }
}

export function disc(g: Ctx, cx: number, cy: number, r: number, c: string): void {
  g.fillStyle = c;
  const x = Math.round(cx);
  const y = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
    g.fillRect(x - w, y + dy, w * 2 + 1, 1);
  }
}

export function ellipse(g: Ctx, cx: number, cy: number, rx: number, ry: number, c: string): void {
  g.fillStyle = c;
  const x = Math.round(cx);
  const y = Math.round(cy);
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)) + 0.5);
    g.fillRect(x - w, y + dy, w * 2 + 1, 1);
  }
}

// ── Ordered dithering ─────────────────────────────────────────────────────
const patterns = new Map<string, CanvasPattern>();

/** A 4×4 Bayer pattern covering `level`/16 of its pixels with `color`. */
export function dpat(color: string, level: number): CanvasPattern {
  const key = `${color}|${level}`;
  const cached = patterns.get(key);
  if (cached) return cached;
  const { canvas, g } = createLayer(4, 4);
  g.fillStyle = color;
  for (let i = 0; i < 16; i++) {
    if ((BAYER[i] ?? 0) < level) g.fillRect(i & 3, i >> 2, 1, 1);
  }
  const pattern = ctx.createPattern(canvas, 'repeat');
  if (!pattern) throw new Error('Could not create a dither pattern');
  patterns.set(key, pattern);
  return pattern;
}

/** Fill a rectangle with `color` covering `amount` (0–1) of its pixels in a Bayer pattern. */
export function drect(
  g: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  amount: number,
): void {
  const level = Math.round(Math.max(0, Math.min(1, amount)) * 16);
  if (!level) return;
  g.fillStyle = level >= 16 ? color : dpat(color, level);
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** A smooth see-through wash of colour, for tinting the 3D rooms. */
export function wash(g: Ctx, color: string, amount: number): void {
  if (amount <= 0) return;
  g.save();
  g.globalAlpha = Math.min(1, amount);
  g.fillStyle = color;
  g.fillRect(0, 0, W, H);
  g.restore();
}

/** Vertical dithered gradient between two colours. */
export function dgrad(
  g: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  c0: string,
  c1: string,
): void {
  rect(g, x, y, w, h, c0);
  for (let r = 0; r < h; r++) drect(g, x, y + r, w, 1, c1, r / (h - 1));
}

/** Dithered fade of the whole screen toward `color`. */
export function fade(amount: number, color = '#000'): void {
  if (amount <= 0) return;
  ctx.save();
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  drect(ctx, 0, 0, W, H, color, amount);
  ctx.restore();
}

/** Soft coloured light, blended over the pixels underneath. */
export function glow(g: Ctx, x: number, y: number, r: number, color: string, a: number): void {
  if (a <= 0 || r <= 0) return;
  const gradient = g.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = Math.min(1, a);
  g.fillStyle = gradient;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}

/** A heavy dark vignette that closes in as `amount` rises. Used for dread. */
export function vignette(g: Ctx, amount: number): void {
  if (amount <= 0) return;
  const gradient = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, W * 0.62);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, `rgba(0,0,0,${Math.min(1, amount)})`);
  g.fillStyle = gradient;
  g.fillRect(0, 0, W, H);
}

// ── TV static ─────────────────────────────────────────────────────────────
const NOISE_FRAMES = 6;
const noiseFrames: Layer[] = [];
for (let n = 0; n < NOISE_FRAMES; n++) {
  const layer = createLayer(W, H);
  const img = layer.g.createImageData(W, H);
  const d = new Uint32Array(img.data.buffer);
  for (let y = 0; y < H; y++) {
    const band = Math.random() < 0.07 ? 55 : 0;
    for (let x = 0; x < W; x++) {
      const r = Math.random();
      const v = Math.min(255, (r * r * 235 + band) | 0);
      d[y * W + x] = 0xff000000 | (v << 16) | (v << 8) | v;
    }
  }
  layer.g.putImageData(img, 0, 0);
  noiseFrames.push(layer);
}
let noiseIndex = 0;

/** Advance to the next pre-rendered noise frame. Call once per step. */
export function tickNoise(): void {
  noiseIndex = (noiseIndex + 1) % NOISE_FRAMES;
}

function currentNoise(): HTMLCanvasElement {
  const layer = noiseFrames[noiseIndex];
  if (!layer) throw new Error('Noise frames are missing');
  return layer.canvas;
}

export function staticRect(g: Ctx, x: number, y: number, w: number, h: number, alpha = 1): void {
  const sw = Math.round(Math.min(w, W));
  const sh = Math.round(Math.min(h, H));
  if (sw <= 0 || sh <= 0 || alpha <= 0) return;
  const sx = (Math.random() * (W - sw + 1)) | 0;
  const sy = (Math.random() * (H - sh + 1)) | 0;
  if (alpha < 1) g.globalAlpha = alpha;
  g.drawImage(currentNoise(), sx, sy, sw, sh, Math.round(x), Math.round(y), sw, sh);
  if (alpha < 1) g.globalAlpha = 1;
}

export function staticScreen(g: Ctx, alpha = 1): void {
  if (alpha < 1) g.globalAlpha = alpha;
  g.drawImage(currentNoise(), 0, 0);
  if (alpha < 1) g.globalAlpha = 1;
}

// ── Darkness ──────────────────────────────────────────────────────────────
export type RGB = readonly [number, number, number];

export interface Light {
  x: number;
  y: number;
  r: number;
  /** Intensity, default 1. */
  i?: number;
}

/**
 * A full-screen layer of dithered shadow with holes punched by lights. Three tones
 * (clear, half, deep) dithered together give soft-looking light with hard pixels.
 */
export class Darkness {
  private readonly layer = createLayer(W, H);
  private readonly image = this.layer.g.createImageData(W, H);
  private readonly pixels = new Uint32Array(this.image.data.buffer);
  private readonly levels = new Float32Array(W * H);
  private tones: readonly [number, number, number] = [0, 0, 0];

  constructor(color: RGB = [7, 6, 18]) {
    this.setColor(color);
  }

  setColor([r, g, b]: RGB): void {
    const tone = (a: number): number => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
    this.tones = [tone(0), tone(140), tone(238)];
  }

  /** `ambient` is darkness everywhere (0–1); lights are in screen pixels. */
  render(ambient: number, lights: readonly Light[]): void {
    const v = this.levels;
    v.fill(ambient);
    for (const light of lights) {
      const r = light.r;
      const strength = light.i ?? 1;
      if (r <= 0 || strength <= 0) continue;
      const x0 = Math.max(0, Math.floor(light.x - r));
      const x1 = Math.min(W - 1, Math.ceil(light.x + r));
      const y0 = Math.max(0, Math.floor(light.y - r));
      const y1 = Math.min(H - 1, Math.ceil(light.y + r));
      const r2 = r * r;
      for (let y = y0; y <= y1; y++) {
        const dy = y - light.y;
        const row = y * W;
        for (let x = x0; x <= x1; x++) {
          const dx = x - light.x;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2) v[row + x] = (v[row + x] ?? 0) - (1 - d2 / r2) * strength;
        }
      }
    }
    const px = this.pixels;
    const [clear, half, deep] = this.tones;
    const tones = [clear, half, deep];
    for (let y = 0; y < H; y++) {
      const row = y * W;
      const by = (y & 3) << 2;
      for (let x = 0; x < W; x++) {
        let d = v[row + x] ?? 0;
        if (d <= 0) {
          px[row + x] = 0;
          continue;
        }
        if (d >= 1) {
          px[row + x] = deep;
          continue;
        }
        d *= 2;
        const lv = d | 0;
        const t = ((BAYER[by | (x & 3)] ?? 0) + 0.5) / 16;
        px[row + x] = tones[Math.min(2, lv + (d - lv > t ? 1 : 0))] ?? deep;
      }
    }
    this.layer.g.putImageData(this.image, 0, 0);
  }

  draw(g: Ctx = ctx): void {
    g.drawImage(this.layer.canvas, 0, 0);
  }
}

// ── Particles ─────────────────────────────────────────────────────────────
const GREYS = Array.from({ length: 8 }, (_, i) => {
  const v = 40 + i * 30;
  return `rgb(${v},${v},${v})`;
});

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Gravity added to vy each step. */
  g: number;
  /** Velocity multiplier each step. */
  drag: number;
  life: number;
  t: number;
  /** Size in pixels. */
  s: number;
  /** A CSS colour, or 'static' for flickering greys. */
  c: string;
  /** Pull the particle toward a point by `k` of the distance each step. */
  to?: { x: number; y: number; k: number };
}

export type ParticleInit = Pick<Particle, 'x' | 'y'> & Partial<Omit<Particle, 'x' | 'y' | 't'>>;

export class Particles {
  private items: Particle[] = [];

  add(init: ParticleInit): void {
    this.items.push({ vx: 0, vy: 0, g: 0, drag: 1, life: 30, s: 1, c: '#fff', ...init, t: 0 });
  }

  update(): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      if (!p) continue;
      p.t++;
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.g;
      p.x += p.vx;
      p.y += p.vy;
      if (p.to) {
        p.x += (p.to.x - p.x) * p.to.k;
        p.y += (p.to.y - p.y) * p.to.k;
      }
      if (p.t >= p.life) this.items.splice(i, 1);
    }
  }

  draw(g: Ctx, cx = 0, cy = 0): void {
    for (const p of this.items) {
      g.fillStyle = p.c === 'static' ? (GREYS[(Math.random() * 8) | 0] ?? '#888') : p.c;
      g.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), p.s, p.s);
    }
  }

  clear(): void {
    this.items.length = 0;
  }
}

// ── A CRT television ──────────────────────────────────────────────────────
export type TVScreen =
  'static' | 'off' | ((g: Ctx, x: number, y: number, w: number, h: number) => void);

export interface TVOptions {
  screen?: TVScreen;
  antenna?: boolean;
  /** Leg height in pixels; omit for no legs. */
  legs?: number;
  grain?: boolean;
  /** Screen width in pixels. */
  sw?: number;
  body?: string;
  light?: string;
  dark?: string;
}

export interface TVScreenArea {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function drawTV(
  g: Ctx,
  tx: number,
  ty: number,
  w: number,
  h: number,
  o: TVOptions = {},
): TVScreenArea {
  const x = Math.round(tx);
  const y = Math.round(ty);
  const body = o.body ?? '#5c4433';
  const light = o.light ?? '#7a5b41';
  const dark = o.dark ?? '#3e2c21';
  if (o.antenna !== false) {
    const ax = x + Math.round(w * 0.42);
    const lx = ax - Math.round(w * 0.3);
    const ly = y - Math.round(h * 0.55);
    const rx = ax + Math.round(w * 0.32);
    const ry = y - Math.round(h * 0.62);
    line(g, ax, y - 2, lx, ly, '#b9b6c8');
    line(g, ax, y - 2, rx, ry, '#b9b6c8');
    rect(g, lx - 1, ly - 1, 2, 2, '#ecebf3');
    rect(g, rx - 1, ry - 1, 2, 2, '#ecebf3');
    rect(g, ax - 4, y - 3, 9, 3, INK);
    rect(g, ax - 3, y - 2, 7, 2, '#2c2a36');
  }
  if (o.legs) {
    rect(g, x + 3, y + h, 3, o.legs, INK);
    rect(g, x + w - 6, y + h, 3, o.legs, INK);
  }
  rect(g, x - 1, y, w + 2, h, INK);
  rect(g, x, y - 1, w, h + 2, INK);
  rect(g, x, y, w, h, body);
  rect(g, x, y, w, 1, light);
  rect(g, x, y + h - 2, w, 2, dark);
  if (o.grain) {
    for (let i = 4; i < h - 3; i += 4)
      rect(g, x + 1 + ((i * 5) % 7), y + i, Math.round(w * 0.35), 1, dark);
  }

  const sw = o.sw ?? Math.round(w * 0.7);
  const sh = h - 8;
  const sx = x + 4;
  const sy = y + 4;
  rect(g, sx - 2, sy - 2, sw + 4, sh + 4, '#1b1a22');
  if (typeof o.screen === 'function') {
    g.save();
    g.beginPath();
    g.rect(sx, sy, sw, sh);
    g.clip();
    o.screen(g, sx, sy, sw, sh);
    g.restore();
  } else if (o.screen === 'static') {
    staticRect(g, sx, sy, sw, sh);
  } else {
    rect(g, sx, sy, sw, sh, '#1d2723');
    rect(g, sx + 2, sy + 2, Math.round(sw * 0.3), 1, '#2f3d37');
    rect(g, sx + 2, sy + 2, 1, Math.round(sh * 0.35), '#2f3d37');
  }
  const corners: ReadonlyArray<readonly [number, number]> = [
    [sx, sy],
    [sx + sw - 1, sy],
    [sx, sy + sh - 1],
    [sx + sw - 1, sy + sh - 1],
  ];
  for (const [cx, cy] of corners) rect(g, cx, cy, 1, 1, '#1b1a22');

  const kx = sx + sw + 3;
  const kw = x + w - kx - 2;
  if (kw >= 3) {
    const kc = Math.round(kx + kw / 2);
    rect(g, kc - 2, sy + 2, 4, 4, INK);
    rect(g, kc - 1, sy + 3, 2, 2, '#d8d1c2');
    rect(g, kc - 2, sy + 9, 4, 4, INK);
    rect(g, kc - 1, sy + 10, 2, 2, '#d8d1c2');
    for (let i = sy + 17; i < sy + sh - 1; i += 2) rect(g, kx, i, kw, 1, dark);
  }
  return { sx, sy, sw, sh };
}
