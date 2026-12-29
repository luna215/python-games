// Characters and props, drawn as pixel shapes in code so they can animate freely.
// Shapes are [x, y, w, h, colour] in a local box; one pass draws a 1 px outline round
// the whole silhouette, a second fills the colours.

import { createLayer, type Ctx } from '../core/engine';
import { INK, disc, drawTV, drect, glow, line, rect, staticRect, thick } from '../core/gfx';
import { text } from '../core/font';

export type Shape = readonly [x: number, y: number, w: number, h: number, color: string];

export const K = {
  hair: '#3d2622',
  hairL: '#64412f',
  skin: '#f7caa3',
  skinS: '#dc9d7b',
  blush: '#ef8e86',
  hood: '#f2aa3c',
  hoodS: '#c47a26',
  hoodL: '#ffd57e',
  jean: '#4862ab',
  jeanS: '#30447f',
  sock: '#f4f2f7',
  sockS: '#c5c3d6',
  stripe: '#e24a52',
  stripeS: '#a8343c',
  mouth: '#8f4441',
  white: '#ffffff',
} as const;

export interface ShapeOptions {
  /** Width of the local box. */
  w?: number;
  /** Height of the local box (needed for flipY). */
  h?: number;
  /** 1 faces right, -1 faces left. */
  face?: number;
  flipY?: boolean | undefined;
  /** Draw every shape in this one colour. */
  tint?: string | undefined;
  /** Outline colour, or false for none. */
  outline?: string | false | undefined;
}

export function shapes(
  g: Ctx,
  ox: number,
  oy: number,
  S: readonly Shape[],
  o: ShapeOptions = {},
): void {
  const w = o.w ?? 16;
  const face = o.face ?? 1;
  const X = (sx: number, sw: number): number => ox + (face > 0 ? sx : w - sx - sw);
  const Y = (sy: number, sh: number): number => (o.flipY ? oy + ((o.h ?? 0) - sy - sh) : oy + sy);
  if (o.outline !== false) {
    g.fillStyle = o.outline ?? INK;
    for (const [sx, sy, sw, sh] of S) {
      const px = X(sx, sw);
      const py = Y(sy, sh);
      g.fillRect(px - 1, py, sw + 2, sh);
      g.fillRect(px, py - 1, sw, sh + 2);
    }
  }
  for (const [sx, sy, sw, sh, color] of S) {
    g.fillStyle = o.tint ?? color;
    g.fillRect(X(sx, sw), Y(sy, sh), sw, sh);
  }
}

// ── Luna ──────────────────────────────────────────────────────────────────
// Box is 16 × 30, facing right, feet on the bottom row.
export type KidAnim = 'idle' | 'walk' | 'jump' | 'fall' | 'reach';
export type KidExpr = 'normal' | 'annoyed' | 'scared' | 'happy' | 'sad' | 'dazed';

const KID_EXPRS: readonly string[] = ['normal', 'annoyed', 'scared', 'happy', 'sad', 'dazed'];

function isKidExpr(value: string | undefined): value is KidExpr {
  return KID_EXPRS.includes(value ?? '');
}

function kidExpr(expr: string | undefined): KidExpr {
  return isKidExpr(expr) ? expr : 'normal';
}

export interface KidOptions {
  anim?: KidAnim;
  frame?: number;
  expr?: KidExpr;
  blink?: boolean;
  squash?: number;
  /** Holding the remote. */
  hold?: boolean;
  face?: number;
  flipY?: boolean | undefined;
  tint?: string | undefined;
  outline?: string | false | undefined;
}

function kidShapes(o: KidOptions): Shape[] {
  const S: Shape[] = [];
  const a = (x: number, y: number, w: number, h: number, c: string): void => {
    S.push([x, y, w, h, c]);
  };
  const anim = o.anim ?? 'idle';
  const f = o.frame ?? 0;
  const expr = o.expr ?? 'normal';
  let by = 0;
  let fl = 0;
  let bl = 0;
  let fa = 0;
  let ba = 0;
  let fLift = 0;
  let bLift = 0;
  if (anim === 'idle') by = f % 2;
  if (anim === 'walk') {
    const p = f % 4;
    fl = [2, 0, -2, 0][p] ?? 0;
    bl = -fl;
    by = p % 2 ? -1 : 0;
    fa = [-1, 0, 1, 0][p] ?? 0;
    ba = -fa;
    fLift = p === 1 ? 1 : 0;
    bLift = p === 3 ? 1 : 0;
  }
  if (anim === 'jump' || anim === 'fall') by = -1;
  if ((o.squash ?? 0) > 3) by = 1;

  // legs
  const legTop = 22 + by;
  if (anim === 'jump') {
    a(4, legTop, 3, 5, K.jeanS);
    a(3, 27, 3, 2, K.sockS);
    a(3, 27, 3, 1, K.stripeS);
    a(9, legTop - 1, 3, 3, K.jean);
    a(10, legTop + 2, 3, 3, K.sock);
    a(10, legTop + 2, 3, 1, K.stripe);
    a(13, legTop + 3, 1, 2, K.sock);
  } else {
    a(5 + bl, legTop, 3, 27 - legTop - bLift, K.jeanS);
    a(5 + bl, 27 - bLift, 3, 3, K.sockS);
    a(8 + bl, 28 - bLift, 1, 2, K.sockS);
    a(5 + bl, 27 - bLift, 3, 1, K.stripeS);
    a(8 + fl, legTop, 3, 27 - legTop - fLift, K.jean);
    a(8 + fl, 27 - fLift, 3, 3, K.sock);
    a(11 + fl, 28 - fLift, 1, 2, K.sock);
    a(8 + fl, 27 - fLift, 3, 1, K.stripe);
  }

  // hood behind the neck, back arm
  a(2, 11 + by, 5, 4, K.hoodS);
  if (anim === 'jump') {
    a(2, 10 + by, 3, 5, K.hoodS);
    a(2, 8 + by, 3, 2, K.skinS);
  } else if (anim === 'fall') {
    a(3, 8 + by, 3, 6, K.hoodS);
    a(3, 6 + by, 3, 2, K.skinS);
  } else {
    a(4 + ba, 14 + by, 3, 7, K.hoodS);
    a(4 + ba, 21 + by, 3, 2, K.skinS);
  }

  // torso
  a(4, 13 + by, 9, 10, K.hood);
  a(5, 13 + by, 7, 1, K.hoodL);
  a(4, 21 + by, 9, 2, K.hoodS);
  a(6, 17 + by, 6, 1, K.hoodS);
  a(9, 14 + by, 1, 3, K.white);
  a(11, 14 + by, 1, 2, K.white);

  // front arm
  if (anim === 'jump') {
    a(10, 13 + by, 4, 3, K.hood);
    a(14, 13 + by, 2, 3, K.skin);
  } else if (anim === 'fall') {
    a(10, 8 + by, 3, 6, K.hood);
    a(10, 6 + by, 3, 2, K.skin);
  } else if (anim === 'reach') {
    a(10, 15 + by, 5, 3, K.hood);
    a(10, 15 + by, 5, 1, K.hoodL);
    a(15, 15 + by, 2, 3, K.skin);
  } else {
    a(8 + fa, 14 + by, 3, 7, K.hood);
    a(8 + fa, 15 + by, 1, 6, K.hoodS);
    a(8 + fa, 21 + by, 3, 2, K.skin);
    if (o.hold) {
      a(10 + fa, 18 + by, 2, 6, '#34323f');
      a(10 + fa, 18 + by, 2, 1, '#7dff9a');
    }
  }

  // head
  a(4, 3 + by, 10, 10, K.skin);
  a(3, 4 + by, 12, 8, K.skin);
  a(5, 12 + by, 8, 1, K.skinS);
  a(15, 8 + by, 1, 2, K.skin);
  // hair
  a(3, 1 + by, 11, 4, K.hair);
  a(5, 0 + by, 8, 1, K.hair);
  a(7, -1 + by, 2, 1, K.hair);
  a(2, 3 + by, 2, 5, K.hair);
  a(1, 4 + by, 1, 2, K.hair);
  a(3, 5 + by, 4, 4, K.hair);
  a(8, 5 + by, 6, 1, K.hair);
  a(13, 4 + by, 2, 2, K.hair);
  a(6, 1 + by, 5, 1, K.hairL);
  a(4, 2 + by, 2, 1, K.hairL);
  // ear
  a(6, 8 + by, 2, 2, K.skinS);
  // face
  const blink = o.blink === true && expr !== 'scared';
  if (expr === 'scared') {
    a(9, 6 + by, 2, 3, K.white);
    a(10, 7 + by, 1, 1, INK);
    a(12, 6 + by, 2, 3, K.white);
    a(13, 7 + by, 1, 1, INK);
    a(11, 10 + by, 2, 2, INK);
  } else if (expr === 'happy') {
    a(9, 8 + by, 1, 1, INK);
    a(10, 7 + by, 1, 1, INK);
    a(11, 8 + by, 1, 1, INK);
    a(12, 8 + by, 1, 1, INK);
    a(13, 7 + by, 1, 1, INK);
    a(14, 8 + by, 1, 1, INK);
    a(10, 10 + by, 1, 1, K.mouth);
    a(11, 11 + by, 2, 1, K.mouth);
    a(13, 10 + by, 1, 1, K.mouth);
    a(14, 10 + by, 1, 1, K.blush);
  } else if (expr === 'dazed') {
    a(9, 7 + by, 2, 1, INK);
    a(10, 8 + by, 1, 1, INK);
    a(12, 7 + by, 2, 1, INK);
    a(13, 8 + by, 1, 1, INK);
    a(10, 11 + by, 3, 1, K.mouth);
  } else {
    if (blink) {
      a(10, 8 + by, 1, 1, INK);
      a(13, 8 + by, 1, 1, INK);
    } else if (expr === 'annoyed') {
      a(10, 8 + by, 1, 1, INK);
      a(13, 8 + by, 1, 1, INK);
      a(9, 7 + by, 2, 1, K.hair);
      a(12, 7 + by, 2, 1, K.hair);
    } else {
      a(10, 7 + by, 1, 2, INK);
      a(13, 7 + by, 1, 2, INK);
    }
    if (expr === 'annoyed') a(10, 11 + by, 3, 1, K.mouth);
    else if (expr === 'sad') {
      a(10, 11 + by, 1, 1, K.mouth);
      a(11, 10 + by, 2, 1, K.mouth);
      a(13, 11 + by, 1, 1, K.mouth);
    } else a(11, 11 + by, 2, 1, K.mouth);
    a(14, 10 + by, 1, 1, K.blush);
  }
  return S;
}

// x = centre, y = the line the feet stand on (or hang from, when flipY).
export function drawKid(g: Ctx, x: number, y: number, o: KidOptions = {}): void {
  const S = kidShapes(o);
  const ox = Math.round(x) - 8;
  const oy = o.flipY ? Math.round(y) : Math.round(y) - 30;
  shapes(g, ox, oy, S, {
    w: 16,
    h: 30,
    face: o.face ?? 1,
    flipY: o.flipY,
    tint: o.tint,
    outline: o.outline,
  });
}

// ── Remy, the talking remote ─────────────────────────────────────────────
export function drawRemy(g: Ctx, x: number, y: number, o: RemyOptions = {}): void {
  const t = o.t ?? 0;
  const hop = o.hop ? Math.round(Math.abs(Math.sin(t * 0.12)) * 3) : 0;
  const ox = Math.round(x) - 5;
  const oy = Math.round(y) - 20 - hop;
  if (o.lying) {
    // flat on the floor, 20 wide × 6 tall
    rect(g, ox - 6, oy + 13, 22, 8, INK);
    rect(g, ox - 5, oy + 14, 20, 6, '#34323f');
    rect(g, ox - 5, oy + 14, 20, 1, '#4d4a5c');
    rect(g, ox + 10, oy + 15, 3, 4, '#0d2416');
    if (t % 120 > 6) rect(g, ox + 11, oy + 16, 1, 1, '#7dff9a');
    rect(g, ox + 6, oy + 16, 2, 2, '#ff5252');
    for (let i = 0; i < 3; i++) rect(g, ox - 3 + i * 3, oy + 16, 1, 2, '#9a97ad');
    return;
  }
  rect(g, ox - 1, oy, 12, 20, INK);
  rect(g, ox, oy - 1, 10, 22, INK);
  rect(g, ox, oy, 10, 20, '#34323f');
  rect(g, ox, oy + 1, 1, 18, '#4d4a5c');
  rect(g, ox + 9, oy + 1, 1, 18, '#24222d');
  rect(g, ox + 2, oy + 2, 6, 5, '#0d2416');
  const blink = t % 160 < 6;
  const eye = '#7dff9a';
  if (blink) {
    rect(g, ox + 3, oy + 4, 1, 1, eye);
    rect(g, ox + 6, oy + 4, 1, 1, eye);
  } else if (o.mood === 'worried') {
    rect(g, ox + 3, oy + 4, 1, 2, eye);
    rect(g, ox + 6, oy + 4, 1, 2, eye);
    rect(g, ox + 2, oy + 3, 2, 1, eye);
    rect(g, ox + 6, oy + 3, 2, 1, eye);
  } else {
    rect(g, ox + 3, oy + 3, 1, 2, eye);
    rect(g, ox + 6, oy + 3, 1, 2, eye);
  }
  rect(g, ox + 4, oy + 8, 2, 2, '#ff5252');
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      rect(g, ox + 2 + c * 2 + (c > 0 ? c - 1 : 0), oy + 11 + r * 2, 1, 1, '#9a97ad');
  rect(g, ox + 2, oy + 17, 1, 1, '#ff5252');
  rect(g, ox + 4, oy + 17, 1, 1, '#5ee07a');
  rect(g, ox + 6, oy + 17, 1, 1, '#ffe45e');
  rect(g, ox + 7, oy + 17, 1, 1, '#5ea8ff');
  if (o.feet) {
    rect(g, ox + 2, oy + 20, 2, 1 + hop, INK);
    rect(g, ox + 6, oy + 20, 2, 1 + hop, INK);
  }
}

// ── The Host ──────────────────────────────────────────────────────────────

export interface RemyOptions {
  t?: number;
  hop?: boolean;
  feet?: boolean;
  mood?: string | undefined;
  lying?: boolean;
}

export type HostExpr = 'grin' | 'talk' | 'angry' | 'hurt' | 'smug' | 'wink';

export interface HostOptions {
  t?: number;
  expr?: HostExpr;
  talk?: boolean;
  glitch?: boolean;
  armsUp?: boolean;
}

const HOST_EXPRS: readonly string[] = ['grin', 'talk', 'angry', 'hurt', 'smug', 'wink'];

function isHostExpr(value: string | undefined): value is HostExpr {
  return HOST_EXPRS.includes(value ?? '');
}

function hostExpr(expr: string | undefined): HostExpr {
  return isHostExpr(expr) ? expr : 'talk';
}

const hostBuf = createLayer(1, 1);
const pc = createLayer(20, 20);
const pg = pc.g;

// The Host's face, as it appears on any screen.
// expr: grin | talk | angry | hurt | smug | wink
export function hostFace(
  g: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  o: HostOptions = {},
): void {
  const t = o.t ?? 0;
  const expr = o.expr ?? 'grin';
  if (hostBuf.canvas.width !== w || hostBuf.canvas.height !== h) {
    hostBuf.canvas.width = w;
    hostBuf.canvas.height = h;
  }
  const hb = hostBuf.g;
  const angry = expr === 'angry' || expr === 'hurt';
  const C = angry ? '#ff5a7a' : '#5ef2ff';
  const C2 = angry ? '#6b1830' : '#16566a';
  rect(hb, 0, 0, w, h, angry ? '#1a0610' : '#061820');
  drect(hb, 0, 0, w, h, C2, 0.18);
  const ex1 = Math.round(w * 0.31);
  const ex2 = Math.round(w * 0.69);
  const ey = Math.round(h * 0.36);
  const er = Math.max(1, Math.round(w * 0.06));
  const eh = Math.max(2, Math.round(h * 0.12));
  const blink = t % 170 < 7 && expr !== 'hurt';
  const eyes: ReadonlyArray<readonly [number, number]> = [
    [0, ex1],
    [1, ex2],
  ];
  for (const [i, ex] of eyes) {
    if (expr === 'hurt') {
      line(hb, ex - er - 1, ey - eh, ex + er + 1, ey + eh, C);
      line(hb, ex + er + 1, ey - eh, ex - er - 1, ey + eh, C);
    } else if (blink || (expr === 'wink' && i === 1)) {
      rect(hb, ex - er - 1, ey, er * 2 + 3, Math.max(1, Math.round(h / 30)), C);
    } else {
      const top = angry ? ey - eh + 2 : ey - eh;
      rect(hb, ex - er, top, er * 2 + 1, ey + eh - top, C);
      rect(hb, ex - er - 1, top + 1, er * 2 + 3, ey + eh - top - 2, C);
      rect(
        hb,
        ex - er + 1,
        top + 1,
        Math.max(1, er - 1),
        Math.max(1, Math.round(eh * 0.5)),
        '#e9fdff',
      );
      if (angry)
        line(hb, ex - er * 3 * (i ? -1 : 1), ey - eh - 2, ex + er * (i ? -1 : 1), ey - eh + 2, C);
    }
  }
  const mx0 = Math.round(w * 0.17);
  const mx1 = Math.round(w * 0.83);
  const my = Math.round(h * 0.62);
  const depth = Math.max(3, Math.round(h * 0.2));
  const talking = expr === 'talk' || o.talk;
  const open = talking
    ? ([0.25, 0.7, 1, 0.5][Math.floor(t / 4) % 4] ?? 0.2)
    : expr === 'hurt'
      ? 0.8
      : 0.15;
  const curl = Math.max(1, Math.round(depth * 0.45));
  for (let px = mx0; px <= mx1; px++) {
    const u = ((px - mx0) / (mx1 - mx0)) * 2 - 1;
    const k = 1 - u * u;
    const yT = angry ? my + Math.round(curl * u * u) - curl : my - Math.round(curl * u * u);
    const yB = yT + Math.max(1, Math.round(depth * open * k));
    if (yB - yT > 2) {
      rect(hb, px, yT + 1, 1, yB - yT - 1, '#020608');
      if (!angry && px % 3 === 0 && Math.abs(u) < 0.8)
        rect(hb, px, yT + 1, 2, Math.max(1, Math.round(h / 28)), '#e9fdff');
      if (angry && px % 4 === 0 && Math.abs(u) < 0.85) rect(hb, px, yT + 1, 2, 2, '#ffd6de');
    }
    rect(hb, px, yT, 1, 1, C);
    rect(hb, px, yB, 1, 1, C);
  }
  // scanlines
  hb.fillStyle = 'rgba(0,0,0,0.3)';
  for (let r = 1; r < h; r += 2) hb.fillRect(0, r, w, 1);

  const glitch = expr === 'hurt' || o.glitch;
  if (glitch) {
    for (let sy = 0; sy < h; sy += 3) {
      const off = Math.random() < 0.35 ? Math.round((Math.random() - 0.5) * w * 0.2) : 0;
      g.drawImage(hostBuf.canvas, 0, sy, w, 3, x + off, y + sy, w, 3);
    }
    staticRect(g, x, y, w, h, 0.25);
  } else {
    g.drawImage(hostBuf.canvas, x, y);
  }
}

// The Host in person: a television for a head, a sequined suit, white gloves.
export function drawHost(g: Ctx, cx: number, top: number, o: HostOptions = {}): void {
  const t = o.t ?? 0;
  const sway = Math.round(Math.sin(t * 0.03) * 2);
  const by = top + 70;
  // suit
  for (let r = 0; r < 96; r++) {
    const half = Math.round(50 - r * 0.22);
    rect(g, cx - half - 1 + sway, by + r, half * 2 + 2, 1, INK);
    rect(g, cx - half + sway, by + r, half * 2, 1, r < 3 ? '#5b3a86' : '#2f1b4a');
  }
  // sequins
  for (let i = 0; i < 40; i++) {
    const sx = ((i * 73) % 90) - 45;
    const sy = ((i * 37) % 80) + 6;
    const half = 50 - sy * 0.22;
    if (Math.abs(sx) > half - 2) continue;
    if (((t >> 3) + i) % 7 === 0)
      rect(g, cx + sx + sway, by + sy, 1, 1, i % 2 ? '#ff7de3' : '#ffe45e');
    else if (i % 3 === 0) rect(g, cx + sx + sway, by + sy, 1, 1, '#4b3170');
  }
  // lapels, shirt, bow tie
  for (let r = 0; r < 34; r++) {
    const w = Math.max(0, 12 - Math.round(r * 0.36));
    rect(g, cx - w + sway, by + r, w * 2, 1, '#ece9f4');
    rect(g, cx - w - 7 + sway, by + r, 7, 1, '#47306b');
    rect(g, cx + w + sway, by + r, 7, 1, '#47306b');
  }
  rect(g, cx - 9 + sway, by + 2, 18, 7, INK);
  rect(g, cx - 8 + sway, by + 3, 6, 5, '#ff4fd8');
  rect(g, cx + 2 + sway, by + 3, 6, 5, '#ff4fd8');
  rect(g, cx - 2 + sway, by + 4, 4, 3, '#c2309f');
  // arms
  const wave = Math.round(Math.sin(t * 0.08) * 6);
  const wave2 = Math.round(Math.sin(t * 0.06 + 1) * 5);
  const lift = o.armsUp ? -24 : 0;
  const lsx = cx - 46 + sway;
  const rsx = cx + 46 + sway;
  thick(g, lsx, by + 8, lsx - 18, by + 34, INK, 5);
  thick(g, lsx - 18, by + 34, lsx - 10, by + 10 + wave + lift, INK, 5);
  thick(g, lsx, by + 8, lsx - 18, by + 34, '#2f1b4a', 3);
  thick(g, lsx - 18, by + 34, lsx - 10, by + 10 + wave + lift, '#2f1b4a', 3);
  thick(g, rsx, by + 8, rsx + 20, by + 28, INK, 5);
  thick(g, rsx + 20, by + 28, rsx + 26, by + 6 + wave2 + lift, INK, 5);
  thick(g, rsx, by + 8, rsx + 20, by + 28, '#2f1b4a', 3);
  thick(g, rsx + 20, by + 28, rsx + 26, by + 6 + wave2 + lift, '#2f1b4a', 3);
  // mic
  const mhx = lsx - 10;
  const mhy = by + 10 + wave + lift;
  rect(g, mhx - 1, mhy - 14, 3, 12, INK);
  rect(g, mhx, mhy - 13, 1, 10, '#8a8898');
  disc(g, mhx, mhy - 16, 4, INK);
  disc(g, mhx, mhy - 16, 3, '#c9c9d9');
  rect(g, mhx - 1, mhy - 18, 1, 1, '#ffffff');
  // gloves
  const gloves: ReadonlyArray<readonly [number, number]> = [
    [mhx, mhy],
    [rsx + 26, by + 6 + wave2 + lift],
  ];
  for (const [gx, gy] of gloves) {
    disc(g, gx, gy, 6, INK);
    disc(g, gx, gy, 5, '#f4f2fa');
    rect(g, gx - 3, gy - 6, 2, 3, '#f4f2fa');
    rect(g, gx + 1, gy - 6, 2, 3, '#f4f2fa');
    rect(g, gx - 2, gy + 2, 4, 1, '#c8c4d8');
  }
  // neck + head
  rect(g, cx - 7 + sway, top + 63, 14, 9, INK);
  rect(g, cx - 6 + sway, top + 63, 12, 8, '#1a1424');
  drawTV(g, cx - 47 + sway, top, 94, 66, {
    body: '#5b2a7a',
    light: '#8a4fb0',
    dark: '#3a1852',
    sw: 72,
    screen: (gg, sx, sy, sw, sh) => {
      hostFace(gg, sx, sy, sw, sh, o);
    },
  });
  // dissolve into static at the waist
  for (let r = 0; r < 34; r++) {
    const yy = by + 62 + r;
    const half = Math.round(50 - (62 + r) * 0.22);
    staticRect(g, cx - half + sway, yy, half * 2, 1, Math.min(1, r / 18));
  }
}

// ── Dialogue portraits (40 × 40) ─────────────────────────────────────────
export type PortraitName = 'kid' | 'host' | 'voice' | 'remy';

export function portrait(
  g: Ctx,
  who: PortraitName,
  x: number,
  y: number,
  expr: string | undefined,
  t: number,
): void {
  rect(g, x - 1, y - 1, 42, 42, INK);
  if (who === 'kid') {
    rect(g, x, y, 40, 40, '#2d2850');
    drect(g, x, y, 40, 40, '#3a3466', 0.5);
    pg.clearRect(0, 0, 20, 20);
    drawKid(pg, 10, 33, { expr: kidExpr(expr), blink: t % 150 < 6 });
    g.drawImage(pc.canvas, 0, 0, 20, 20, x, y + 2, 40, 40);
    rect(g, x, y + 40, 40, 2, INK);
  } else if (who === 'host') {
    rect(g, x, y, 40, 40, '#5b2a7a');
    rect(g, x, y, 40, 1, '#8a4fb0');
    rect(g, x + 2, y + 3, 36, 30, '#1b1a22');
    hostFace(g, x + 3, y + 4, 34, 28, { expr: hostExpr(expr), t, talk: true });
    rect(g, x + 4, y + 35, 2, 2, '#d8d1c2');
    rect(g, x + 8, y + 35, 2, 2, '#d8d1c2');
  } else if (who === 'voice') {
    rect(g, x, y, 40, 40, '#111');
    staticRect(g, x, y, 40, 40);
  } else if (who === 'remy') {
    rect(g, x, y, 40, 40, '#123022');
    drect(g, x, y, 40, 40, '#1c4430', 0.5);
    pg.clearRect(0, 0, 20, 20);
    drawRemy(pg, 10, 21, { t, mood: expr });
    g.drawImage(pc.canvas, 0, 0, 20, 20, x, y + 2, 40, 40);
  }
}

// ── The woman at the sink ─────────────────────────────────────────────────
const SKIN = '#e6cfb4';
const HAIR = '#6a5b4d';
const HAIR_L = '#948574';

export function drawWomanFace(g: Ctx, cx: number, cy: number, s: number, t: number): void {
  const px = (x: number, y: number, w: number, h: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(Math.round(cx + x * s), Math.round(cy + y * s), w * s, h * s);
  };
  px(-14, -16, 28, 32, INK);
  px(-13, -15, 26, 30, SKIN);
  px(-13, -15, 26, 7, HAIR);
  px(-13, -15, 4, 14, HAIR);
  px(9, -15, 4, 14, HAIR);
  px(-13, -12, 26, 1, HAIR_L);
  const shake = Math.round(Math.sin(t * 1.7) * 0.4 * s);
  g.save();
  g.translate(shake, 0);
  px(-9, -5, 6, 7, '#0b0709');
  px(3, -5, 6, 7, '#0b0709');
  px(-7, -3, 1, 1, '#ffffff');
  px(5, -3, 1, 1, '#ffffff');
  px(-11, 8, 22, 1, '#0b0709');
  px(-12, 7, 1, 1, '#0b0709');
  px(11, 7, 1, 1, '#0b0709');
  for (let i = -9; i <= 9; i += 3) px(i, 9, 1, 2, '#e8e4d8');
  g.restore();
}

// ── Things Luna must find ────────────────────────────────────────────────
export type ItemArt = 'knife' | 'batteries' | 'homeButton';

/** A glowing, slowly bobbing item, centred on (x, y). */
export function drawItem(g: Ctx, art: ItemArt, x: number, y: number, t: number): void {
  const bob = Math.round(Math.sin(t * 0.07) * 2);
  const cx = Math.round(x);
  const cy = Math.round(y) + bob;
  glow(
    g,
    cx,
    cy,
    26 + Math.sin(t * 0.1) * 3,
    art === 'knife' ? '#dfe8f6' : art === 'batteries' ? '#7dff9a' : '#ff9a5a',
    0.55,
  );
  if (art === 'knife') {
    for (let i = 0; i < 9; i++) {
      rect(g, cx - 4 + i, cy + 4 - i, 3, 3, INK);
    }
    for (let i = 0; i < 8; i++) {
      rect(g, cx - 3 + i, cy + 4 - i, 2, 2, i < 3 ? '#8a5a32' : '#dfe8f6');
    }
    rect(g, cx + 3, cy - 4, 1, 1, '#ffffff');
  } else if (art === 'batteries') {
    for (const dx of [-5, 1]) {
      rect(g, cx + dx - 1, cy - 7, 7, 15, INK);
      rect(g, cx + dx, cy - 6, 5, 13, '#2f7a45');
      rect(g, cx + dx, cy - 6, 5, 3, '#d4a017');
      rect(g, cx + dx + 1, cy - 8, 3, 2, INK);
      rect(g, cx + dx + 1, cy - 7, 3, 1, '#c9c9d9');
      rect(g, cx + dx, cy - 2, 1, 8, '#58c477');
    }
  } else {
    disc(g, cx, cy, 8, INK);
    disc(g, cx, cy, 7, '#e8672f');
    disc(g, cx, cy, 5, '#ffa564');
    rect(g, cx - 3, cy - 1, 7, 5, '#fff2d6');
    rect(g, cx - 1, cy - 3, 3, 2, '#fff2d6');
    rect(g, cx - 4, cy - 1, 9, 1, '#fff2d6');
    rect(g, cx - 1, cy + 1, 3, 3, '#e8672f');
  }
}

/** The Host's three plugs are gone; the item is what he carries. Draw it in its small HUD form. */
export function drawItemSlot(
  g: Ctx,
  art: ItemArt,
  x: number,
  y: number,
  have: boolean,
  t: number,
): void {
  rect(g, x - 1, y - 1, 15, 15, INK);
  rect(g, x, y, 13, 13, have ? '#2a2546' : '#14111f');
  if (have) {
    drawItem(g, art, x + 6, y + 6, t);
  } else {
    text('?', x + 4, y + 3, '#3a3556');
  }
}
