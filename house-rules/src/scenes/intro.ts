// The opening: one more note on the fridge, and one more, and one more...

import { music, setDread, setStatic, sfx } from '../core/audio';
import { H, W, ctx, input, isTouch, setCRT } from '../core/engine';
import { LINE, text, wrap } from '../core/font';
import { INK, drect, fade, rect } from '../core/gfx';
import { go, type Scene } from '../game/state';

interface Note {
  x: number;
  y: number;
  c: string;
  txt: string;
}

const NOTES: readonly Note[] = [
  { x: 28, y: 26, c: '#ffe27a', txt: 'Shoes OFF at the door!' },
  { x: 176, y: 18, c: '#ffb3c7', txt: 'Homework BEFORE games.' },
  { x: 318, y: 34, c: '#a8d8ff', txt: 'No food upstairs!!' },
  { x: 46, y: 104, c: '#b8f0a8', txt: 'Feet OFF the couch, mister.' },
  { x: 196, y: 92, c: '#ffe27a', txt: 'Be home before DARK.' },
  { x: 330, y: 116, c: '#ffb3c7', txt: 'NO running in the house!' },
  { x: 112, y: 176, c: '#a8d8ff', txt: 'No TV after 9. I mean it.' },
];

const START = 30;
const GAP = 42;
const BIG = START + NOTES.length * GAP + 30;
const END = BIG + 110;

export default function introScene(): Scene {
  let t = 0;
  let done = false;

  setCRT(false);
  setStatic(0);
  setDread(0);
  music(null);

  function update(): void {
    t++;
    for (let i = 0; i < NOTES.length; i++) if (t === START + i * GAP) sfx('thump');
    if (t === BIG) sfx('slam');
    if (!done && (t === END || (t > 20 && input.ok()))) {
      done = true;
      sfx('slam');
      go('room', {}, 30);
    }
  }

  function draw(): void {
    const g = ctx;
    const shake = t >= BIG && t < BIG + 14 ? Math.round((Math.random() - 0.5) * 6) : 0;
    g.save();
    g.translate(shake, 0);
    // the fridge door
    rect(g, -8, -8, W + 16, H + 16, '#cfd6de');
    drect(g, 0, 0, W, H, '#bfc7d2', 0.3);
    rect(g, 0, 0, 10, H, '#aab3c0');
    rect(g, 446, 40, 10, 190, INK);
    rect(g, 447, 41, 8, 188, '#e8edf2');
    rect(g, 447, 41, 2, 188, '#ffffff');
    // a drawing taped up, and magnets
    rect(g, 360, 190, 64, 52, '#fdfbf4');
    rect(g, 370, 222, 44, 12, '#5fa04e');
    rect(g, 380, 202, 14, 20, '#e8a33a');
    rect(g, 383, 198, 8, 6, '#f7caa3');
    rect(g, 400, 200, 8, 8, '#ffe45e');
    rect(g, 386, 186, 12, 8, '#e24a52');
    rect(g, 20, 230, 10, 10, '#4862ab');
    rect(g, 300, 14, 10, 10, '#3a9a4a');

    NOTES.forEach((n, i) => {
      const at = START + i * GAP;
      if (t < at) return;
      const pop = t - at < 3 ? 2 : 0;
      const w = 118 + pop * 2;
      const h = 52 + pop * 2;
      const x = n.x - pop;
      const y = n.y - pop;
      rect(g, x + 3, y + 3, w, h, 'rgba(20,15,28,0.35)');
      rect(g, x - 1, y - 1, w + 2, h + 2, INK);
      rect(g, x, y, w, h, n.c);
      rect(g, x, y, w, 4, 'rgba(255,255,255,0.35)');
      rect(g, x + w / 2 - 5, y - 4, 10, 6, '#e0463c');
      wrap(n.txt, w - 14).forEach((ln, k) => text(ln, x + 7, y + 10 + k * LINE, '#2a2235'));
      text('- Mom', x + w - 8, y + h - 12, '#6a5a6a', { align: 'right' });
    });

    if (t >= BIG) {
      fade(Math.min(0.6, (t - BIG) / 20));
      text('LUNA. ROOM. NOW.', W / 2, 112, '#ff4a4a', { s: 3, align: 'center', outline: INK });
    }
    g.restore();
    if (t > 40 && t < BIG)
      text(isTouch ? 'tap to skip' : 'E to skip', W - 8, H - 12, '#7a7a94', { align: 'right' });
  }

  return { update, draw };
}
