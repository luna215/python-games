// The cover: pull Pochita's cord until the chainsaw starts, then he shreds the manga.

import { NAME } from '../config.js';
import * as audio from '../audio.js';
import { h, sleep, sfx, shake, buzz, reduceMotion } from '../fx.js';
import { pochita, defs, scene, C } from '../art.js';

const TAIL = { x: 106, y: 122 }; // where the cord leaves Pochita, in SVG units
const REST = { x: 80, y: 228 }; // where the handle hangs
const ARM = 62; // how far down counts as a real pull
const MAX_Y = 350;

const cordPath = (x, y) => `M${TAIL.x} ${TAIL.y} C${TAIL.x - 26} ${TAIL.y + 10 + (y - TAIL.y) * 0.3} ${x} ${y - 52} ${x} ${y - 6}`;

const PROMPTS = [
  'Pull the cord to start',
  'It coughed. Chainsaws never start first try. Again!',
  "He's awake! One more, harder!",
];

export async function run(ctx) {
  let mood = 'sleep';
  const svg = `<svg class="cord-svg" viewBox="0 0 300 360" role="img" aria-label="Pochita, with a pull-cord for a tail">${defs('cv')}
<path class="cord" d="${cordPath(REST.x, REST.y)}" fill="none" stroke="${C.ink}" stroke-width="5.5" stroke-linecap="round"/>
<g class="poch">${pochita({ x: 50, y: 36, mood, p: 'cv', tail: false })}</g>
<g class="pull-label" aria-hidden="true"><text x="${REST.x + 40}" y="${REST.y + 6}" font-size="22">PULL</text><path d="M${REST.x + 64} ${REST.y + 16} v24 m-8 -9 l8 9 l8 -9" fill="none" stroke="${C.orange}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>
<g class="handle" transform="translate(${REST.x} ${REST.y})">
<circle class="ring" r="30" fill="none" stroke="${C.orange}" stroke-width="3" stroke-dasharray="7 7"/>
<rect x="-21" y="-7.5" width="42" height="15" rx="7.5" fill="${C.ink}" stroke="${C.paper}" stroke-width="2"/>
<rect x="-14" y="-3.5" width="28" height="3" rx="1.5" fill="#fff" opacity=".35"/>
</g></svg>`;

  const prompt = h('p.prompt', { 'aria-live': 'polite' }, PROMPTS[0]);
  const stageEl = h('div.cord-wrap', { html: svg, tabindex: '0', role: 'button', 'aria-label': 'Pull the cord' });
  const screen = h(
    'section.screen.cover',
    {},
    h('div.cover-head', {}, h('h1.title', {}, 'CHAPTER ', h('span', {}, '16')), h('p.byline', {}, 'a birthday manga for ', h('b', {}, NAME))),
    stageEl,
    prompt,
    h('p.cover-hint', {}, 'Sound on. (Headphones if you\'re somewhere quiet.)'),
  );
  ctx.show(screen);

  const el = stageEl.querySelector('svg');
  const cord = el.querySelector('.cord');
  const handle = el.querySelector('.handle');
  const poch = el.querySelector('.poch');
  const setMood = (m) => {
    mood = m;
    poch.innerHTML = pochita({ x: 50, y: 36, mood, p: 'cv', tail: false });
  };
  let hx = REST.x;
  let hy = REST.y;
  const place = (x, y) => {
    hx = x;
    hy = y;
    handle.setAttribute('transform', `translate(${x} ${y})`);
    cord.setAttribute('d', cordPath(x, y));
  };
  const toSvg = (e) => {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(el.getScreenCTM().inverse());
    return { x: pt.x, y: pt.y };
  };

  let springId = 0;
  const springBack = () =>
    new Promise((resolve) => {
      cancelAnimationFrame(springId);
      let vy = 0;
      let vx = 0;
      const step = () => {
        vy = (vy + (REST.y - hy) * 0.22) * 0.72;
        vx = (vx + (REST.x - hx) * 0.22) * 0.72;
        place(hx + vx, hy + vy);
        if (Math.abs(REST.y - hy) + Math.abs(vy) + Math.abs(REST.x - hx) > 0.4) springId = requestAnimationFrame(step);
        else {
          place(REST.x, REST.y);
          resolve();
        }
      };
      springId = requestAnimationFrame(step);
    });

  let pulls = 0;
  let busy = false;
  let finished;
  const done = new Promise((r) => (finished = r));

  async function pulled() {
    pulls++;
    el.classList.add('pulled-once');
    if (pulls === 1) {
      audio.sputter(1);
      buzz(20);
      sfx('put… put…', { x: 62, y: 38, size: 30, rotate: -6, color: 'var(--paper)' });
      poch.classList.remove('wobble');
      void poch.getBBox();
      poch.classList.add('wobble');
      prompt.textContent = PROMPTS[1];
    } else if (pulls === 2) {
      audio.sputter(2);
      buzz([20, 40, 30]);
      sfx('BRT-BRT…', { x: 60, y: 36, size: 40, rotate: 6, color: 'var(--paper)' });
      setMood('normal');
      shake(stageEl, 4, 300);
      prompt.textContent = PROMPTS[2];
    } else {
      busy = true;
      audio.rev(2000);
      buzz([60, 30, 120, 30, 200]);
      setMood('rev');
      screen.classList.add('revving');
      prompt.textContent = 'VRRRRRM!!';
      sfx('VRRRRM!!', { x: 50, y: 30, size: 64, rotate: -10, ms: 1300 });
      shake(document.getElementById('app'), 10, 1200);
      await sleep(1400);
      await shredAway(screen);
      finished();
    }
  }

  // Drag anywhere on the art to pull. A tap counts too, so nobody gets stuck.
  let drag = null;
  el.addEventListener('pointerdown', (e) => {
    if (busy) return;
    audio.init();
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    cancelAnimationFrame(springId);
    const p = toSvg(e);
    drag = { id: e.pointerId, sx: p.x, sy: p.y, moved: 0, armed: false };
    el.classList.add('grabbing');
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = toSvg(e);
    const dy = Math.max(0, p.y - drag.sy);
    const pull = dy < 110 ? dy : 110 + (dy - 110) * 0.35;
    drag.moved = Math.max(drag.moved, Math.hypot(p.x - drag.sx, p.y - drag.sy));
    place(REST.x + (p.x - drag.sx) * 0.3, Math.min(MAX_Y, REST.y + pull));
    if (!drag.armed && pull > ARM) {
      drag.armed = true;
      el.classList.add('armed');
      audio.click();
      buzz(8);
    }
  });
  const release = async (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    el.classList.remove('grabbing', 'armed');
    if (d.armed) {
      springBack();
      pulled();
    } else if (d.moved < 8) {
      busy = true;
      await autoPull();
      busy = pulls >= 3;
      pulled();
    } else {
      prompt.textContent = 'Pull it further down!';
      springBack();
    }
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  stageEl.addEventListener('keydown', async (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !busy) {
      e.preventDefault();
      audio.init();
      busy = true;
      await autoPull();
      busy = pulls >= 3;
      pulled();
    }
  });

  async function autoPull() {
    const from = hy;
    const to = REST.y + ARM + 40;
    const t0 = performance.now();
    await new Promise((r) => {
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 170);
        place(REST.x, from + (to - from) * (1 - (1 - k) * (1 - k)));
        if (k < 1) requestAnimationFrame(step);
        else r();
      };
      requestAnimationFrame(step);
    });
    springBack();
  }

  ctx.cheat = () => {
    pulls = 2;
    pulled();
  };
  await done;
  await story(ctx);
}

// Cut the whole screen into strips with chainsaw-ragged edges and drop them.
async function shredAway(screen) {
  const r = screen.getBoundingClientRect();
  const N = 7;
  const layer = h('div.shred-layer', { 'aria-hidden': 'true' });
  Object.assign(layer.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 100;
    const b = ((i + 1) / N) * 100;
    const pts = [];
    const teeth = 16;
    for (let k = 0; k <= teeth; k++) pts.push(`${a + (i && k % 2 ? 1.6 : 0)}% ${(k / teeth) * 100}%`);
    for (let k = teeth; k >= 0; k--) pts.push(`${b - (i < N - 1 && k % 2 ? 1.6 : 0)}% ${(k / teeth) * 100}%`);
    const piece = h('div.shred-piece');
    piece.style.clipPath = `polygon(${pts.join(',')})`;
    piece.append(screen.cloneNode(true));
    layer.append(piece);
  }
  document.body.append(layer);
  screen.style.visibility = 'hidden';
  audio.slice(2);
  const pieces = [...layer.children];
  await Promise.all(
    pieces.map((p, i) => {
      const dir = i % 2 ? 1 : -1;
      const anim = p.animate(
        reduceMotion
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              { transform: 'none' },
              { transform: `translate(${dir * 6}px, 18px) rotate(${dir * 2}deg)`, offset: 0.25 },
              { transform: `translate(${dir * (20 + i * 4)}px, ${window.innerHeight}px) rotate(${dir * (8 + i * 3)}deg)` },
            ],
        { duration: 1000 + i * 60, delay: i * 45, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' },
      );
      return anim.finished;
    }),
  );
  layer.remove();
}

async function story(ctx) {
  let scraps = '';
  const bits = [
    [26, 40, -18],
    [228, 30, 14],
    [250, 120, -8],
    [10, 130, 22],
    [150, 6, -4],
  ];
  for (const [x, y, r] of bits)
    scraps += `<g transform="rotate(${r} ${x + 20} ${y + 25})"><path d="M${x} ${y} h40 l-3 8 l4 8 l-3 8 l3 8 l-3 8 l2 10 h-40 l3 -9 l-4 -8 l3 -8 l-3 -8 l4 -8z" fill="${C.white}" stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round"/><path d="M${x + 8} ${y + 14} h22 M${x + 8} ${y + 24} h16 M${x + 8} ${y + 34} h20" stroke="${C.ink}" stroke-width="2" opacity=".5"/></g>`;
  const btn = h('button.btn', { type: 'button', autofocus: true }, 'Find panel 1');
  const screen = h(
    'section.screen.story',
    {},
    h('div.story-art', { html: scene(scraps + pochita({ x: 50, y: 50, mood: 'shock', p: 'sa' }), '0 0 300 200', 'sa', 'Pochita, looking guilty, surrounded by torn manga pages') }),
    h('p.narr', {}, '…Pochita got a ', h('em', {}, 'little'), ' too excited.'),
    h('p.story-text', {}, 'Your birthday manga is in pieces. Win back all four panels to read it.'),
    h('div.actions', {}, btn),
  );
  ctx.show(screen);
  await new Promise((r) => btn.addEventListener('click', r, { once: true }));
  audio.click();
}
