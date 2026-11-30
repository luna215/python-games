// Panel 3: a picture-logic puzzle in Kyomoto's sketchbook. Solving it draws
// the birthday cake. The picture was checked to have exactly one solution
// that can be reached by logic alone, with no guessing.

import * as audio from '../audio.js';
import { h, sleep, sfx, buzz } from '../fx.js';

const PIC = [
  '..#....#..',
  '..........',
  '.##...###.',
  '..#...#...',
  '..#...###.',
  '..#...#.#.',
  '.###..###.',
  '##########',
  '#.##.##.##',
  '##########',
];
const N = 10;
const SOL = PIC.map((r) => [...r].map((c) => (c === '#' ? 1 : 0)));
// What colour each filled square becomes once it's solved.
const tint = (r) => (r === 0 ? 'flame' : r <= 6 ? 'candle' : r === 7 ? 'jam' : r === 8 ? 'crumb' : 'crust');

const runs = (line) => {
  const out = [];
  let n = 0;
  for (const v of line) {
    if (v === 1) n++;
    else if (n) out.push(n), (n = 0);
  }
  if (n) out.push(n);
  return out.length ? out : [0];
};
const ROWS = SOL.map(runs);
const COLS = [...Array(N).keys()].map((c) => runs(SOL.map((r) => r[c])));
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function howTo() {
  const ok = h('button.btn', { type: 'button' }, 'Got it');
  const sheet = h(
    'div.modal',
    { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'howto-title' },
    h(
      'div.paper.modal-card',
      {},
      h('p.kicker', {}, 'How to play'),
      h('h3', { id: 'howto-title' }, 'Fill in the picture'),
      h('p', {}, 'The numbers beside each row and above each column are runs of filled squares, in order, with at least one gap between runs.'),
      h('div.example', { role: 'img', 'aria-label': 'Example: the clue 3 1 means three filled, a gap, then one filled' }, h('span.ex-clue', {}, h('b', {}, '3'), h('b', {}, '1')), h('span.ex-row', {}, ...[1, 1, 1, 0, 1].map((v) => h('i' + (v ? '.f' : ''))))),
      h('p', {}, h('b', {}, 'Start with the 10s.'), ' A 10 fills its whole row. A 0 means the row is empty.'),
      h('p', {}, 'Drag to fill several squares at once. Switch to ✕ to mark squares you know are blank. Stuck? Hint shows mistakes, or fills a row.'),
      ok,
    ),
  );
  document.body.append(sheet);
  ok.focus();
  ok.addEventListener('click', () => (audio.click(), sheet.remove()), { once: true });
}

export async function run(ctx) {
  const grid = SOL.map((r) => r.map(() => 0)); // 0 empty, 1 filled, 2 marked
  let tool = 'fill';
  let solved = false;

  const cells = [];
  const board = h('div.nono-board', { role: 'grid', 'aria-label': 'Sketchbook grid, 10 by 10' });
  for (let r = 0; r < N; r++) {
    const row = h('div.nono-row', { role: 'row' });
    for (let c = 0; c < N; c++) {
      const cell = h('div.cell', { role: 'gridcell', 'aria-label': `Row ${r + 1}, column ${c + 1}, empty` });
      if (c === 4) cell.classList.add('bar-r');
      if (r === 4) cell.classList.add('bar-b');
      cells.push(cell);
      row.append(cell);
    }
    board.append(row);
  }
  const rowClues = h('div.clues.rows', { 'aria-hidden': 'true' }, ROWS.map((cl) => h('div.clue', {}, cl.map((n) => h('span', {}, String(n))))));
  const colClues = h('div.clues.cols', { 'aria-hidden': 'true' }, COLS.map((cl) => h('div.clue', {}, cl.map((n) => h('span', {}, String(n))))));
  const nono = h('div.nono', {}, h('div.corner', { 'aria-hidden': 'true' }), colClues, rowClues, board);

  const fillBtn = h('button.seg.on', { type: 'button', 'aria-pressed': 'true' }, h('span.ico.fill-ico'), 'Fill');
  const markBtn = h('button.seg', { type: 'button', 'aria-pressed': 'false' }, h('span.ico', {}, '✕'), 'Mark');
  const hintBtn = h('button.btn.ghost.small', { type: 'button' }, 'Hint');
  const helpBtn = h('button.help', { type: 'button', 'aria-label': 'How to play' }, '?');
  const status = h('p.toast', { 'aria-live': 'polite' });
  let toastTimer = 0;
  const say = (text) => {
    status.textContent = text;
    status.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => status.classList.remove('show'), 2600);
  };
  const screen = h(
    'section.screen.sketch',
    {},
    h('header.stage-head', {}, h('p.kicker', {}, "Panel 3 of 4 · Kyomoto's"), h('h2', {}, 'Sketchbook')),
    h('div.nono-wrap', {}, nono),
    h('div.tools', {}, h('div.segs', { role: 'group', 'aria-label': 'Tool' }, fillBtn, markBtn), helpBtn, hintBtn),
    status,
  );
  ctx.show(screen);
  helpBtn.addEventListener('click', () => (audio.click(), howTo()));
  if (!ctx.state.seenHowto) {
    ctx.state.seenHowto = true;
    ctx.save();
    howTo();
  }

  // Size the squares to the space left on screen, by width and by height.
  const wrap = screen.querySelector('.nono-wrap');
  const fit = () => {
    const byW = (wrap.clientWidth - (rowClues.offsetWidth || 64) - 14) / N;
    const byH = (wrap.clientHeight - (colClues.offsetHeight || 80) - 17) / N;
    const size = Math.max(22, Math.min(40, Math.floor(Math.min(byW, byH))));
    nono.style.setProperty('--cell', `${size}px`);
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(screen);

  const setTool = (t) => {
    tool = t;
    fillBtn.classList.toggle('on', t === 'fill');
    markBtn.classList.toggle('on', t === 'mark');
    fillBtn.setAttribute('aria-pressed', String(t === 'fill'));
    markBtn.setAttribute('aria-pressed', String(t === 'mark'));
    audio.click();
  };
  fillBtn.addEventListener('click', () => setTool('fill'));
  markBtn.addEventListener('click', () => setTool('mark'));

  const LABEL = ['empty', 'filled', 'marked blank'];
  function paint(r, c, v) {
    grid[r][c] = v;
    const el = cells[r * N + c];
    el.classList.toggle('f', v === 1);
    el.classList.toggle('x', v === 2);
    el.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}, ${LABEL[v]}`);
  }
  function refreshClues() {
    for (let r = 0; r < N; r++) rowClues.children[r].classList.toggle('done', same(runs(grid[r]), ROWS[r]));
    for (let c = 0; c < N; c++) colClues.children[c].classList.toggle('done', same(runs(grid.map((row) => row[c])), COLS[c]));
  }
  const isSolved = () => grid.every((row, r) => row.every((v, c) => (v === 1) === (SOL[r][c] === 1)));

  let finish;
  const done = new Promise((res) => (finish = res));

  async function win() {
    solved = true;
    board.classList.add('solved');
    say('Sketch complete!');
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const el = cells[r * N + c];
        el.classList.remove('x');
        if (SOL[r][c]) {
          el.classList.add('ink', tint(r));
          el.style.transitionDelay = `${(N - 1 - r) * 70 + c * 12}ms`;
        }
      }
    await sleep(200);
    audio.chime();
    buzz([30, 50, 30]);
    await sleep(800);
    sfx('16!', { x: 50, y: 50, size: 96, rotate: -8, color: 'var(--orange)' });
    await sleep(1300);
    ro.disconnect();
    clearTimeout(toastTimer);
    finish();
  }
  function check() {
    refreshClues();
    if (!solved && isSolved()) win();
  }

  // Drag painting. The first square decides what the stroke does (fill,
  // erase, mark or unmark) and the stroke locks to that square's row or column.
  let stroke = null;
  const cellAt = (x, y) => {
    const b = board.getBoundingClientRect();
    const c = Math.floor(((x - b.left) / b.width) * N);
    const r = Math.floor(((y - b.top) / b.height) * N);
    return r >= 0 && r < N && c >= 0 && c < N ? [r, c] : null;
  };
  function apply(r, c) {
    const cur = grid[r][c];
    const { action } = stroke;
    if (action === 'fill' && cur === 0) paint(r, c, 1);
    else if (action === 'mark' && cur === 0) paint(r, c, 2);
    else if (action === 'clear-f' && cur === 1) paint(r, c, 0);
    else if (action === 'clear-x' && cur === 2) paint(r, c, 0);
    else return false;
    return true;
  }
  board.addEventListener('pointerdown', (e) => {
    if (solved) return;
    const at = cellAt(e.clientX, e.clientY);
    if (!at) return;
    e.preventDefault();
    audio.init();
    board.setPointerCapture(e.pointerId);
    const [r, c] = at;
    const cur = grid[r][c];
    const action = tool === 'fill' ? (cur === 1 ? 'clear-f' : cur === 2 ? 'clear-x' : 'fill') : cur === 2 ? 'clear-x' : cur === 1 ? 'clear-f' : 'mark';
    stroke = { id: e.pointerId, r, c, action, axis: null, last: `${r},${c}` };
    if (apply(r, c)) audio.tick(c);
    buzz(6);
  });
  board.addEventListener('pointermove', (e) => {
    if (!stroke || e.pointerId !== stroke.id) return;
    const at = cellAt(e.clientX, e.clientY);
    if (!at) return;
    let [r, c] = at;
    if (!stroke.axis && (r !== stroke.r || c !== stroke.c)) stroke.axis = Math.abs(r - stroke.r) >= Math.abs(c - stroke.c) ? 'col' : 'row';
    if (stroke.axis === 'row') r = stroke.r;
    if (stroke.axis === 'col') c = stroke.c;
    const key = `${r},${c}`;
    if (key === stroke.last) return;
    stroke.last = key;
    // Fill every square between the start and here, so fast swipes don't skip.
    let changed = false;
    if (stroke.axis === 'row') for (let k = Math.min(c, stroke.c); k <= Math.max(c, stroke.c); k++) changed = apply(r, k) || changed;
    else for (let k = Math.min(r, stroke.r); k <= Math.max(r, stroke.r); k++) changed = apply(k, c) || changed;
    if (changed) {
      audio.tick(stroke.axis === 'row' ? c : r);
      buzz(4);
    }
  });
  const end = (e) => {
    if (!stroke || e.pointerId !== stroke.id) return;
    stroke = null;
    check();
  };
  board.addEventListener('pointerup', end);
  board.addEventListener('pointercancel', end);

  hintBtn.addEventListener('click', async () => {
    if (solved) return;
    audio.init();
    const wrong = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if ((grid[r][c] === 1 && !SOL[r][c]) || (grid[r][c] === 2 && SOL[r][c])) wrong.push(cells[r * N + c]);
    if (wrong.length) {
      wrong.forEach((el) => el.classList.add('oops'));
      audio.wrong();
      say(wrong.length === 1 ? "That red square doesn't belong." : `Those ${wrong.length} red squares don't belong.`);
      setTimeout(() => wrong.forEach((el) => el.classList.remove('oops')), 1600);
      return;
    }
    // Otherwise finish the first incomplete row for them.
    for (let r = 0; r < N; r++) {
      if (grid[r].every((v, c) => (v === 1) === (SOL[r][c] === 1))) continue;
      for (let c = 0; c < N; c++) paint(r, c, SOL[r][c] ? 1 : 2);
      cells.slice(r * N, r * N + N).forEach((el) => {
        el.classList.add('hinted');
        setTimeout(() => el.classList.remove('hinted'), 900);
      });
      say(`Row ${r + 1} filled in for you.`);
      audio.swap();
      check();
      return;
    }
  });

  ctx.cheat = () => {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) paint(r, c, SOL[r][c]);
    check();
  };
  ctx.solution = SOL;
  await done;
}
