// On-screen bits shared by scenes: TV-style channel OSD, the Host's banner,
// the item tray, and the little "E" prompt over things you can use.

import { W, type Ctx } from '../core/engine';
import { LINE, measure, text, wrap } from '../core/font';
import { INK, rect } from '../core/gfx';
import { drawItemSlot, hostFace } from './sprites';
import { game, ITEM_IDS } from './state';

export function osd(label: string, t: number): void {
  if (t < 10 && t % 4 < 2) return;
  text(label, 14, 12, '#5dff7a', { s: 2, shadow: '#0b3a14' });
}

export function banner(g: Ctx, msg: string, t: number): void {
  const slide = Math.min(1, t / 14);
  const y = Math.round(-40 + slide * 46);
  const lines = wrap(msg, 330);
  const h = 14 + lines.length * LINE;
  const x = 60;
  const w = W - 120;
  rect(g, x - 1, y - 1, w + 2, h + 2, INK);
  rect(g, x, y, w, h, '#1a0f2a');
  rect(g, x + 1, y + 1, w - 2, 1, '#7d3fa0');
  rect(g, x + 5, y + 5, 30, 24, '#5b2a7a');
  hostFace(g, x + 7, y + 7, 26, 20, { expr: 'talk', t, talk: true });
  let remaining = Math.floor(t * 0.9);
  lines.forEach((ln, i) => {
    const n = Math.min(ln.length, remaining);
    remaining -= n;
    if (n > 0) text(ln.slice(0, n), x + 42, y + 7 + i * LINE, '#bff8ff', { jitter: 0.03 });
  });
}

/** The three things Luna needs, in the top-right corner. */
export function itemTray(g: Ctx, t: number): void {
  const x0 = W - 8 - ITEM_IDS.length * 17;
  ITEM_IDS.forEach((id, i) => {
    drawItemSlot(g, id, x0 + i * 17, 8, game.items[id], t);
  });
}

export function prompt(g: Ctx, x: number, y: number, label: string, t: number): void {
  const bob = Math.round(Math.sin(t * 0.12) * 1.5);
  const lw = label ? measure(label) + 4 : 0;
  const w = 11 + lw;
  const ox = Math.round(x - w / 2);
  const oy = Math.round(y + bob);
  rect(g, ox - 1, oy - 1, w + 2, 13, INK);
  rect(g, ox, oy, w, 11, '#f2eee6');
  rect(g, ox, oy + 10, w, 1, '#a8a3c0');
  rect(g, ox + 1, oy + 1, 9, 8, '#2a2546');
  text('E', ox + 3, oy + 1, '#ffe45e');
  if (label) text(label, ox + 13, oy + 1, '#2a2546');
}

export function hint(msg: string, y = 250, color = '#f2eee6'): void {
  text(msg, W / 2, y, color, { align: 'center', shadow: INK });
}
