import { NAME, UNLOCK_AT } from './config.js';
import * as audio from './audio.js';
import { h, sleep, sfx, buzz } from './fx.js';
import { panel, pochita, scene, PANEL_ALT } from './art.js';
import * as cover from './stages/cover.js';
import * as shred from './stages/shred.js';
import * as exam from './stages/exam.js';
import * as sketch from './stages/sketch.js';
import * as slice from './stages/slice.js';
import * as finale from './stages/finale.js';

// ── Progress, kept so a reload (or a phone that kills the tab) resumes ─────
const KEY = 'chapter16:v1';
const params = new URLSearchParams(location.search);
const preview = params.has('preview');

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
if (params.has('reset')) {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
const state = { stage: 0, muted: false, ...load() };
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
}

const STAGES = [cover, shred, exam, sketch, slice, finale];
const NEXT = ['', 'Devil Hunter Exam', "Kyomoto's Sketchbook", 'Rev It', ''];
const KANJI = [
  ['起', 'setup'],
  ['承', 'build'],
  ['転', 'twist'],
  ['結', 'payoff'],
];

const root = document.getElementById('stage');
const hud = document.getElementById('hud');
const muteBtn = document.getElementById('mute');

const ctx = { root, state, save, preview };

// Browsers only let audio start from a real gesture, and on touch screens that
// means the finger lifting, not landing. Listen for every lift so sound unlocks
// (and recovers after iOS suspends it for a call or an app switch).
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, () => audio.init(), { capture: true, passive: true });
if (preview) window.__ch16 = ctx;

// ── HUD ───────────────────────────────────────────────────────────────────
function setHud(show = true) {
  hud.hidden = !show;
  const got = Math.max(0, Math.min(4, state.stage - 1));
  hud.querySelectorAll('.pips li').forEach((li, i) => li.classList.toggle('on', i < got));
  hud.querySelector('.pips').setAttribute('aria-label', `${got} of 4 panels recovered`);
}
function setMute(m) {
  state.muted = m;
  save();
  audio.setMuted(m);
  muteBtn.setAttribute('aria-pressed', String(m));
  muteBtn.setAttribute('aria-label', m ? 'Sound off' : 'Sound on');
  muteBtn.classList.toggle('off', m);
}
muteBtn.addEventListener('click', () => {
  audio.init();
  setMute(!state.muted);
  audio.click();
});
setMute(!!state.muted);

export function show(screen) {
  root.replaceChildren(screen);
  root.scrollTop = 0;
  window.scrollTo(0, 0);
  const focusable = screen.querySelector('h1, h2');
  if (focusable) {
    focusable.setAttribute('tabindex', '-1');
    focusable.focus({ preventScroll: true });
  }
}
ctx.show = show;

// ── The midnight gate ─────────────────────────────────────────────────────
async function gate() {
  if (preview || Date.now() >= UNLOCK_AT) return;
  setHud(false);
  const parts = h('div.count', { role: 'timer', 'aria-live': 'off' });
  const unlockLocal = new Date(UNLOCK_AT).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const screen = h(
    'section.screen.gate',
    {},
    h('p.kicker', {}, '次回 · NEXT CHAPTER'),
    h('div.gate-art', { html: scene(pochita({ x: 45, y: 30, mood: 'sleep', p: 'g' }), '0 0 300 180', 'g', 'Pochita, asleep') }),
    h('h1.title', {}, 'CHAPTER ', h('span', {}, '16')),
    h('p.gate-for', {}, `for ${NAME}`),
    h('p.gate-label', {}, 'opens in'),
    parts,
    h('p.gate-when', {}, `Dec 1 · 12:00 AM Pacific`),
    new Date(UNLOCK_AT).getHours() || new Date(UNLOCK_AT).getMinutes() ? h('p.gate-local', {}, `(${unlockLocal} your time)`) : null,
  );
  show(screen);

  const cell = (n, label) => h('span.unit', {}, h('b', {}, String(n).padStart(2, '0')), h('small', {}, label));
  await new Promise((resolve) => {
    const tick = () => {
      const left = UNLOCK_AT - Date.now();
      if (left <= 0) {
        clearInterval(iv);
        document.removeEventListener('visibilitychange', tick);
        resolve();
        return;
      }
      const s = Math.floor(left / 1000);
      const d = Math.floor(s / 86400);
      const units = [];
      if (d) units.push(cell(d, d === 1 ? 'day' : 'days'));
      units.push(cell(Math.floor((s % 86400) / 3600), 'hrs'), cell(Math.floor((s % 3600) / 60), 'min'), cell(s % 60, 'sec'));
      parts.replaceChildren(...units);
      parts.setAttribute('aria-label', `${d ? d + ' days ' : ''}${Math.floor((s % 86400) / 3600)} hours ${Math.floor((s % 3600) / 60)} minutes until it opens`);
      screen.classList.toggle('soon', left < 60000);
    };
    const iv = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    tick();
  });

  // It's midnight.
  screen.classList.add('open');
  parts.replaceChildren(h('span.now', {}, "IT'S TIME."));
  sfx('!!', { x: 50, y: 30, size: 120, color: 'var(--orange)', ms: 1200 });
  buzz([30, 60, 30]);
  await sleep(1800);
}

// ── Between puzzles: the strip so far ─────────────────────────────────────
function strip(got, fresh = -1) {
  return h(
    'ol.strip',
    { 'aria-label': 'Your four-panel comic' },
    KANJI.map(([k, word], i) =>
      i < got
        ? h('li.slot.filled' + (i === fresh ? '.fresh' : ''), { html: panel(i, { p: `st${i}` }), 'aria-label': PANEL_ALT[i] })
        : h('li.slot.empty', { 'aria-label': `Panel ${i + 1}, still missing` }, h('span.kanji', {}, k), h('span.qmark', {}, '?'), h('small', {}, word)),
    ),
  );
}

async function recovered(n) {
  setHud();
  const done = n === 4;
  const btn = h('button.btn', { type: 'button', autofocus: true }, done ? 'Read your chapter' : `Next: ${NEXT[n]}`);
  const screen = h(
    'section.screen.recovered',
    {},
    h('header.stage-head', {}, h('p.kicker', {}, `Panel ${n} recovered`), h('h2', {}, done ? 'All four panels!' : `${n} of 4`)),
    strip(n, n - 1),
    h('p.strip-note', {}, 'Yonkoma: four panels, read top to bottom.'),
    h('div.actions', {}, btn),
  );
  show(screen);
  setTimeout(() => {
    audio.stamp();
    buzz(25);
  }, 260);
  await new Promise((r) => btn.addEventListener('click', r, { once: true }));
  audio.click();
}

// ── Coming back to a game in progress ─────────────────────────────────────
async function welcomeBack() {
  const got = Math.max(0, Math.min(4, state.stage - 1));
  const finished = state.stage >= 5;
  const btn = h('button.btn', { type: 'button', autofocus: true }, finished ? 'Read your chapter' : 'Keep going');
  const screen = h(
    'section.screen.recovered',
    {},
    h('header.stage-head', {}, h('p.kicker', {}, 'Welcome back'), h('h2', {}, finished ? 'Chapter 16' : `${got} of 4 panels`)),
    strip(got),
    h('div.actions', {}, btn),
  );
  setHud();
  show(screen);
  await new Promise((r) => btn.addEventListener('click', r, { once: true }));
  audio.init();
  audio.click();
}

// ── Run ───────────────────────────────────────────────────────────────────
async function play(from) {
  for (let i = from; i < STAGES.length; i++) {
    state.stage = i;
    save();
    setHud();
    await STAGES[i].run(ctx);
    if (i >= 1 && i <= 4) {
      state.stage = i + 1;
      save();
      await recovered(i);
    }
  }
}

ctx.restart = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  const url = new URL(location.href);
  url.searchParams.delete('stage');
  location.replace(url);
};

async function boot() {
  // Give the display font a moment so the cover doesn't flash in a fallback face.
  await Promise.race([Promise.all([document.fonts.load('40px "Dela Gothic One"', 'CHAPTER 16 第16話'), document.fonts.load('20px "Yusei Magic"')]), sleep(1500)]).catch(() => {});

  if (preview && params.has('stage')) {
    state.stage = Math.max(0, Math.min(5, parseInt(params.get('stage'), 10) || 0));
    save();
  }
  await gate();
  if (state.stage > 0) await welcomeBack();
  await play(Math.min(state.stage, 5));
}

boot();
