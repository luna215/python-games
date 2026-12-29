// Title: Luna's house at night, one upstairs window flickering TV-blue.

import { music, setDread, setStatic, sfx } from '../core/audio';
import { H, W, createLayer, ctx, input, isTouch, rng, setCRT, type Layer } from '../core/engine';
import { text } from '../core/font';
import { INK, dgrad, disc, drect, glow, rect, staticRect } from '../core/gfx';
import { game, go, hasSave, load, resetGame, type Scene } from '../game/state';

function paintSky(): Layer {
  const layer = createLayer(W, H);
  const g = layer.g;
  dgrad(g, 0, 0, W, 200, '#06061a', '#2b2052');
  const r = rng(5);
  for (let i = 0; i < 90; i++)
    rect(g, r() * W, r() * 170, 1, 1, r() < 0.25 ? '#c8ccf0' : '#5a5f96');
  disc(g, 402, 52, 13, '#fff3cf');
  disc(g, 408, 48, 12, '#110f2e');
  // hills
  g.fillStyle = '#120f2a';
  for (let x = 0; x < W; x++)
    g.fillRect(x, Math.round(186 + Math.sin(x * 0.012) * 8 + Math.sin(x * 0.04) * 3), 1, H);
  // the house
  const hx = 170;
  const gy = 222;
  rect(g, 284, 92, 14, 34, INK);
  rect(g, 285, 93, 12, 33, '#2c1c2a');
  for (let k = 0; k < 58; k++)
    rect(g, hx - 14 + k, 150 - k * 0.8, 168 - k * 2, 1, k > 55 ? INK : '#2a1a30');
  for (let k = 0; k < 58; k++) {
    rect(g, hx - 15 + k, 150 - k * 0.8, 1, 1, INK);
    rect(g, hx + 154 - k, 150 - k * 0.8, 1, 1, INK);
  }
  rect(g, hx - 16, 150, 172, 3, INK);
  rect(g, hx - 1, 152, 142, gy - 152, INK);
  rect(g, hx, 153, 140, gy - 153, '#3a2c4e');
  for (let y = 157; y < gy; y += 5) rect(g, hx, y, 140, 1, '#33274a');
  // windows (the TV window is painted live)
  for (const [wx, wy] of [
    [hx + 18, 162],
    [hx + 18, 192],
    [hx + 102, 192],
  ] as const) {
    rect(g, wx - 1, wy - 1, 22, 20, INK);
    rect(g, wx, wy, 20, 18, wy === 192 && wx > hx + 50 ? '#c8923c' : '#141225');
    rect(g, wx + 9, wy, 2, 18, '#2a2040');
    rect(g, wx, wy + 8, 20, 2, '#2a2040');
  }
  rect(g, hx + 60, gy - 36, 20, 36, INK);
  rect(g, hx + 61, gy - 35, 18, 35, '#4a2a2a');
  rect(g, hx + 75, gy - 18, 2, 2, '#c9a35a');
  // trees
  for (const [tx, s] of [
    [60, 1],
    [118, 0.8],
    [372, 0.9],
    [430, 1.1],
  ] as const) {
    rect(g, tx - 2, gy - 50 * s, 4, 50 * s, '#0a0918');
    for (let k = 0; k < 6; k++)
      disc(
        g,
        tx + Math.round(Math.sin(tx + k) * 8),
        gy - 50 * s - k * 9 * s,
        Math.round((16 - k * 2) * s),
        '#0c0a1c',
      );
  }
  // ground
  rect(g, 0, gy, W, H - gy, '#0e0c20');
  drect(g, 0, gy, W, 4, '#1d2f2a', 0.5);
  for (let x = 8; x < W; x += 12) rect(g, x, gy - 8, 2, 8, '#0a0918');
  rect(g, 0, gy - 6, hx - 20, 1, '#0a0918');
  rect(g, hx + 160, gy - 6, W, 1, '#0a0918');
  return layer;
}

const FLICKER = ['#9ad8ff', '#c8eeff', '#6aa8e0', '#e8f8ff', '#8ac0f0'] as const;

export default function titleScene(): Scene {
  const sky = paintSky();
  let t = 0;
  let stage: 'press' | 'menu' | 'gone' = 'press';
  let sel = 0;
  const items = hasSave() ? (['CONTINUE', 'NEW GAME'] as const) : (['NEW GAME'] as const);
  let flick: string = FLICKER[0];

  setCRT(false);
  setStatic(0);
  setDread(0.1);
  music('title');

  function choose(): void {
    const item = items[sel];
    sfx('confirm');
    if (item === 'CONTINUE') {
      load();
      if (game.seenHub) go('world', { id: 'hub' }, 40);
      else go('room', {}, 40);
    } else {
      resetGame();
      go('intro', {}, 40);
    }
    stage = 'gone';
  }

  function update(): void {
    t++;
    if (t % 5 === 0) flick = FLICKER[Math.floor(Math.random() * FLICKER.length)] ?? FLICKER[0];
    if (stage === 'press' && t > 20 && input.ok()) {
      stage = 'menu';
      sfx('select');
      return;
    }
    if (stage === 'menu') {
      if (input.hit('up') || input.hit('left')) {
        sel = (sel + items.length - 1) % items.length;
        sfx('select');
      }
      if (input.hit('down') || input.hit('right')) {
        sel = (sel + 1) % items.length;
        sfx('select');
      }
      if (input.ok()) choose();
    }
  }

  function draw(): void {
    const g = ctx;
    g.drawImage(sky.canvas, 0, 0);
    for (let i = 0; i < 12; i++) {
      if ((t + i * 37) % 160 < 8) rect(g, (i * 97) % W, (i * 53) % 150, 1, 1, '#ffffff');
    }
    // someone stands in the kitchen window now and then
    if (t % 700 > 560) {
      const kx = 170 + 102 + 8;
      rect(g, kx, 200, 5, 9, '#0a0612');
      rect(g, kx + 1, 196, 3, 4, '#0a0612');
      rect(g, kx - 2, 203, 2, 4, '#0a0612');
      rect(g, kx + 5, 203, 2, 4, '#0a0612');
    }
    // the TV window upstairs
    const wx = 272;
    const wy = 162;
    rect(g, wx, wy, 20, 18, flick);
    staticRect(g, wx, wy, 20, 18, 0.25);
    rect(g, wx + 9, wy, 2, 18, '#2a2040');
    rect(g, wx, wy + 8, 20, 2, '#2a2040');
    glow(g, wx + 10, wy + 9, 46 + Math.random() * 6, '#7ad0ff', 0.35);

    const glitch = t % 200 < 7;
    if (glitch) {
      text('HOUSE RULES', W / 2 + 3, 26, '#ff4fd8', { s: 4, align: 'center' });
      text('HOUSE RULES', W / 2 - 3, 26, '#5ef2ff', { s: 4, align: 'center' });
    }
    text('HOUSE RULES', W / 2, 26, '#f3e9d2', {
      s: 4,
      align: 'center',
      outline: INK,
      shadow: '#3a2a5a',
    });
    if (glitch) staticRect(g, 80, 30 + ((t * 7) % 30), 320, 3, 0.8);
    text('something is on channel zero', W / 2, 70, '#a8acdc', { align: 'center', shadow: INK });

    if (stage === 'press') {
      if ((t >> 5) % 2 === 0)
        text(isTouch ? 'TAP TO START' : 'PRESS ENTER', W / 2, 242, '#ffe45e', {
          align: 'center',
          outline: INK,
        });
    } else if (stage === 'menu') {
      items.forEach((label, i) => {
        const y = 234 + i * 13 - (items.length - 1) * 6;
        const on = i === sel;
        text(on ? `▶ ${label}` : label, W / 2, y, on ? '#ffe45e' : '#9a96b8', {
          align: 'center',
          outline: INK,
        });
      });
    }
    if (!isTouch)
      text('ARROWS/WASD move · SPACE jump · E use · ESC pause · M mute', W / 2, 258, '#5a5a86', {
        align: 'center',
      });
  }

  return { update, draw };
}
