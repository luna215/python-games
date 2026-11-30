// Panel 1: the chainsaw cut panel 1 into strips. Swap them back into order.

import * as audio from '../audio.js';
import { h, sleep, sfx, buzz } from '../fx.js';
import { panel } from '../art.js';

const N = 6;

// A shuffle where no strip starts in its own slot.
function derange(n) {
  for (;;) {
    const a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    if (a.every((v, i) => v !== i)) return a;
  }
}

// Ragged left/right edges, as a polygon with a fixed point count so it can
// animate to straight edges when solved.
function edges(ragged, i) {
  const pts = [];
  const teeth = 18;
  const L = ragged && i > 0 ? 7 : 0;
  const R = ragged && i < N - 1 ? 7 : 0;
  for (let k = 0; k <= teeth; k++) pts.push(`${k % 2 ? L : 0}% ${(k / teeth) * 100}%`);
  for (let k = teeth; k >= 0; k--) pts.push(`${100 - (k % 2 ? R : 0)}% ${(k / teeth) * 100}%`);
  return `polygon(${pts.join(',')})`;
}

export async function run(ctx) {
  const order = derange(N); // order[slot] = piece
  const board = h('div.shred-board', { role: 'group', 'aria-label': 'Shredded strips of panel 1' });
  const strips = [];
  for (let piece = 0; piece < N; piece++) {
    const s = h('button.shred-strip', { type: 'button', html: panel(0, { p: `sh${piece}` }) });
    s.querySelector('svg').style.width = `${N * 100}%`;
    s.querySelector('svg').style.marginLeft = `${-piece * 100}%`;
    s.querySelector('svg').removeAttribute('role');
    s.style.width = `${100 / N}%`;
    s.dataset.piece = piece;
    strips[piece] = s;
    board.append(s);
  }
  const status = h('p.status', { 'aria-live': 'polite' }, '');
  const screen = h(
    'section.screen.shred',
    {},
    h('header.stage-head', {}, h('p.kicker', {}, 'Panel 1 of 4'), h('h2', {}, 'Shredded'), h('p.how', {}, 'Tap two strips to swap them, or drag one onto another. Put panel 1 back together.')),
    h('div.board-wrap', {}, board),
    status,
  );
  ctx.show(screen);

  let selected = -1; // slot
  let solved = false;
  const slotOf = (piece) => order.indexOf(piece);

  function layout(skip = -1) {
    order.forEach((piece, slot) => {
      const s = strips[piece];
      if (piece === skip) return;
      s.style.transform = `translateX(${slot * 100}%)${slot === selected ? ' translateY(-8px)' : ''}`;
      s.style.clipPath = edges(!solved, piece);
      s.classList.toggle('sel', slot === selected);
      s.setAttribute('aria-label', `Strip in position ${slot + 1}${slot === selected ? ', selected' : ''}`);
      s.setAttribute('aria-pressed', String(slot === selected));
    });
  }
  layout();

  let finish;
  const done = new Promise((r) => (finish = r));

  function swap(a, b) {
    [order[a], order[b]] = [order[b], order[a]];
    selected = -1;
    audio.swap();
    buzz(10);
    layout();
    if (order.every((p, i) => p === i)) win();
  }

  async function win() {
    solved = true;
    board.classList.add('solved');
    layout();
    status.textContent = 'Panel 1 recovered!';
    await sleep(260);
    audio.chime();
    buzz([30, 50, 30]);
    sfx('SNAP!', { x: 50, y: 42, size: 72, rotate: -8 });
    await sleep(1500);
    finish();
  }

  // Tap-tap to swap, or drag a strip sideways and drop it on another.
  let drag = null;
  board.addEventListener('pointerdown', (e) => {
    const s = e.target.closest('.shred-strip');
    if (!s || solved) return;
    e.preventDefault();
    s.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, piece: +s.dataset.piece, x0: e.clientX, dx: 0, moving: false };
  });
  board.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x0;
    if (!drag.moving && Math.abs(drag.dx) > 8) {
      drag.moving = true;
      selected = -1;
      layout();
      strips[drag.piece].classList.add('dragging');
    }
    if (drag.moving) {
      const slot = slotOf(drag.piece);
      strips[drag.piece].style.transform = `translateX(calc(${slot * 100}% + ${drag.dx}px)) translateY(-8px)`;
    }
  });
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    const s = strips[d.piece];
    s.classList.remove('dragging');
    const from = slotOf(d.piece);
    if (d.moving) {
      const w = board.getBoundingClientRect().width / N;
      const to = Math.max(0, Math.min(N - 1, Math.round(from + d.dx / w)));
      if (to !== from) swap(from, to);
      else layout();
      return;
    }
    if (selected === -1) {
      selected = from;
      audio.tick(from);
      layout();
    } else if (selected === from) {
      selected = -1;
      layout();
    } else swap(selected, from);
  };
  board.addEventListener('pointerup', up);
  board.addEventListener('pointercancel', (e) => {
    if (drag && e.pointerId === drag.id) {
      strips[drag.piece].classList.remove('dragging');
      drag = null;
      layout();
    }
  });
  // Keyboard: Enter/Space on a strip selects it, then on another swaps.
  board.addEventListener('keydown', (e) => {
    const s = e.target.closest('.shred-strip');
    if (!s || solved || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    const slot = slotOf(+s.dataset.piece);
    if (selected === -1) {
      selected = slot;
      layout();
    } else if (selected === slot) {
      selected = -1;
      layout();
    } else swap(selected, slot);
  });

  ctx.cheat = () => {
    order.splice(0, N, ...[...Array(N).keys()]);
    layout();
    win();
  };
  ctx.peek = () => [...order];
  await done;
}
