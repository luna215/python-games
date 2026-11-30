// Panel 4: devils are going for the cake. Swipe to slice 16 of them.
// Slicing Denji's bread or jam costs you an extra devil.

import * as audio from '../audio.js';
import { h, sleep, sfx, buzz, shake, loop, bitmap } from '../fx.js';
import { devil, bread, jar, cake, defs, C } from '../art.js';

const GOAL = 16;
const wrapSvg = (inner, p, vb = '0 0 100 100') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${defs(p)}${inner}</svg>`;

export async function run(ctx) {
  const canvas = h('canvas.slice-canvas', { role: 'img', 'aria-label': 'Devils fly up from the bottom. Swipe across them to slice them.' });
  const num = h('b', {}, String(GOAL));
  const counter = h('div.slice-count', { 'aria-live': 'polite' }, num, h('span', {}, 'devils', h('br'), 'left'));
  const banner = h('div.slice-banner', {}, h('b', {}, 'SWIPE TO START'), h('span', {}, 'Slice the devils. Not the bread!'));
  const wrap = h('div.slice-wrap', {}, canvas, counter, banner);
  const screen = h(
    'section.screen.slice',
    {},
    h('header.stage-head', {}, h('p.kicker', {}, 'Panel 4 of 4'), h('h2', {}, 'Rev It'), h('p.how', {}, "Devils smelled the cake. Swipe to slice 16 of them. Don't touch Denji's bread or jam!")),
    wrap,
  );
  ctx.show(screen);

  const [d0, d1, d2, br, ja, ck] = await Promise.all([
    bitmap(wrapSvg(devil({ color: C.devil[0], p: 'k0' }), 'k0'), 100, 100),
    bitmap(wrapSvg(devil({ color: C.devil[1], p: 'k1' }), 'k1'), 100, 100),
    bitmap(wrapSvg(devil({ color: C.devil[2], p: 'k2' }), 'k2'), 100, 100),
    bitmap(wrapSvg(bread(), 'kb'), 100, 100),
    bitmap(wrapSvg(jar(), 'kj'), 100, 100),
    bitmap(wrapSvg(cake({ p: 'kc' }), 'kc', '0 0 200 196'), 200, 196),
  ]);
  const DEVILS = [d0, d1, d2];

  const g = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let W = 1;
  let H = 1;
  const resize = () => {
    const r = wrap.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);

  // Halftone backdrop, drawn once per size.
  const dots = document.createElement('canvas');
  dots.width = dots.height = 10;
  const dg = dots.getContext('2d');
  dg.fillStyle = 'rgba(21,17,15,.08)';
  dg.beginPath();
  dg.arc(5, 5, 1.6, 0, Math.PI * 2);
  dg.fill();
  const dotPattern = g.createPattern(dots, 'repeat');

  let left = GOAL;
  let started = false;
  let over = false;
  let time = 0;
  let slow = 1;
  let spawnIn = 0.4;
  const things = [];
  const halves = [];
  const parts = [];
  const floaters = [];
  const queue = [];
  let trail = [];
  const grav = () => H * 1.45;
  const radius = () => Math.max(28, Math.min(46, Math.min(W, H) * 0.1));

  function launch(type) {
    const r = radius() * (type === 'devil' ? 1 : 0.85);
    const x = W * (0.14 + Math.random() * 0.72);
    const apex = H * (0.1 + Math.random() * 0.32);
    const G = grav();
    const vy = -Math.sqrt(2 * G * (H + r - apex));
    const up = -vy / G;
    const vx = (W * (0.25 + Math.random() * 0.5) - x) / (up * 1.7);
    const img = type === 'devil' ? DEVILS[(Math.random() * 3) | 0] : type === 'bread' ? br : ja;
    things.push({ type, x, y: H + r, vx, vy, rot: (Math.random() - 0.5) * 1.2, vr: (Math.random() - 0.5) * 3, r, img, alive: true });
  }
  function wave() {
    const p = 1 - left / GOAL;
    let n = 1;
    if (Math.random() < 0.3 + p * 0.5) n++;
    if (p > 0.45 && Math.random() < 0.35) n++;
    for (let i = 0; i < n; i++) queue.push({ at: time + i * 0.2, type: 'devil' });
    if (Math.random() < 0.3) queue.push({ at: time + 0.1 + Math.random() * 0.25, type: Math.random() < 0.55 ? 'bread' : 'jar' });
    spawnIn = 1.25 - p * 0.4 + Math.random() * 0.3;
  }

  const burst = (x, y, color, n, speed) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, r: 2 + Math.random() * 5, life: 0.5 + Math.random() * 0.5, color, kind: 'blob' });
    }
  };
  const float = (text, x, y, color, size = 26) => floaters.push({ text, x, y: y - 20, life: 1, color, size });
  const setCount = () => {
    num.textContent = String(left);
    counter.classList.remove('bump');
    void counter.offsetWidth;
    counter.classList.add('bump');
  };

  let strokeHits = 0;
  function cut(o, angle) {
    o.alive = false;
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    for (const side of [-1, 1])
      halves.push({ img: o.img, x: o.x, y: o.y, vx: o.vx * 0.3 + nx * side * 150, vy: o.vy * 0.2 + ny * side * 150 - 80, rot: o.rot, vr: side * 4, r: o.r, local: angle - o.rot, side, life: 1.6 });
    if (o.type === 'devil') {
      strokeHits++;
      left = Math.max(0, left - 1);
      setCount();
      burst(o.x, o.y, C.blood, 14, 260);
      burst(o.x, o.y, C.ink, 5, 200);
      audio.slice(strokeHits);
      buzz(14);
      if (strokeHits >= 2) float(`×${strokeHits} COMBO!`, o.x, o.y - o.r, C.orange, 22 + strokeHits * 3);
      if (left === 0) win();
    } else {
      left = Math.min(GOAL, left + 1);
      setCount();
      counter.classList.add('hurt');
      setTimeout(() => counter.classList.remove('hurt'), 500);
      burst(o.x, o.y, C.jam, 18, 220);
      audio.wrong();
      buzz([20, 40, 20]);
      float(o.type === 'bread' ? 'MY BREAD!!' : 'MY JAM!!', o.x, o.y - o.r, C.blood);
      float('DENJI:', o.x, o.y - o.r - 26, C.ink, 14);
      float('+1 devil', o.x, o.y + o.r + 10, C.ink, 16);
    }
  }

  function hitTest(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const L2 = dx * dx + dy * dy || 1;
    const angle = Math.atan2(dy, dx);
    for (const o of things) {
      if (!o.alive || o.y > H + o.r * 0.5) continue;
      const t = Math.max(0, Math.min(1, ((o.x - x1) * dx + (o.y - y1) * dy) / L2));
      const px = x1 + t * dx - o.x;
      const py = y1 + t * dy - o.y;
      if (px * px + py * py < (o.r * 0.95) ** 2) cut(o, L2 > 4 ? angle : Math.random() * Math.PI);
    }
  }

  // ── Input ──
  let eng = null;
  let ptr = null;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (over) return;
    e.preventDefault();
    audio.init();
    canvas.setPointerCapture(e.pointerId);
    if (!started) {
      started = true;
      banner.hidden = true;
      spawnIn = 0.25;
    }
    eng = eng || audio.engine();
    eng?.set(0.3);
    const p = pos(e);
    ptr = { id: e.pointerId, ...p, t: performance.now() };
    strokeHits = 0;
    trail = [{ ...p, t: performance.now() }];
    hitTest(p.x, p.y, p.x, p.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!ptr || e.pointerId !== ptr.id || over) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) {
      const p = pos(ev);
      const now = performance.now();
      hitTest(ptr.x, ptr.y, p.x, p.y);
      const speed = Math.hypot(p.x - ptr.x, p.y - ptr.y) / Math.max(1, now - ptr.t);
      eng?.set(Math.min(1, 0.3 + speed * 0.35), 0.05);
      if (speed > 0.6 && Math.random() < 0.5)
        parts.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 300, vy: -Math.random() * 250, r: 1.5, life: 0.35, color: Math.random() < 0.5 ? '#ffd166' : C.orange, kind: 'spark' });
      ptr = { id: ptr.id, ...p, t: now };
      trail.push({ ...p, t: now });
    }
  });
  const lift = (e) => {
    if (!ptr || e.pointerId !== ptr.id) return;
    ptr = null;
    eng?.set(0.06, 0.15);
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  const onHide = () => document.hidden && eng?.set(0, 0.05);
  document.addEventListener('visibilitychange', onHide);

  // ── Loop ──
  const stop = loop((rawDt, now) => {
    const dt = rawDt * slow;
    time += dt;
    if (started && !over) {
      spawnIn -= dt;
      const live = things.some((o) => o.alive && o.type === 'devil');
      if (spawnIn <= 0 || (!live && !queue.length && spawnIn > 0.35)) wave();
    }
    for (let i = queue.length - 1; i >= 0; i--)
      if (queue[i].at <= time) {
        if (!over) launch(queue[i].type);
        queue.splice(i, 1);
      }
    const G = grav();
    for (const o of things) {
      o.vy += G * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.rot += o.vr * dt;
    }
    for (let i = things.length - 1; i >= 0; i--) if (!things[i].alive || (things[i].vy > 0 && things[i].y > H + things[i].r * 1.5)) things.splice(i, 1);
    for (const f of halves) {
      f.vy += G * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vr * dt;
      f.life -= dt;
    }
    for (let i = halves.length - 1; i >= 0; i--) if (halves[i].life <= 0 || halves[i].y > H + 120) halves.splice(i, 1);
    for (const p of parts) {
      p.vy += G * 0.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    for (const f of floaters) {
      f.y -= 40 * dt;
      f.life -= dt * 0.9;
    }
    for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].life <= 0) floaters.splice(i, 1);
    const since = performance.now() - 130;
    trail = trail.filter((p) => p.t >= since);
    draw();
  });

  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = C.paper;
    g.fillRect(0, 0, W, H);
    g.fillStyle = dotPattern;
    g.fillRect(0, 0, W, H);
    const cw = Math.min(W * 0.42, 180);
    const chh = (cw * 196) / 200;
    g.drawImage(ck, (W - cw) / 2, H - chh - 6, cw, chh);

    for (const o of things) {
      if (!o.alive) continue;
      const s = o.r * 2.4;
      g.save();
      g.translate(o.x, o.y);
      g.rotate(o.rot);
      g.drawImage(o.img, -s / 2, -s / 2, s, s);
      g.restore();
    }
    for (const f of halves) {
      const s = f.r * 2.4;
      g.save();
      g.globalAlpha = Math.min(1, f.life * 2);
      g.translate(f.x, f.y);
      g.rotate(f.rot);
      g.rotate(f.local);
      g.beginPath();
      g.rect(-s, f.side < 0 ? -s : 0, s * 2, s);
      g.clip();
      g.rotate(-f.local);
      g.drawImage(f.img, -s / 2, -s / 2, s, s);
      g.restore();
    }
    for (const p of parts) {
      g.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      g.fillStyle = p.color;
      if (p.kind === 'spark') {
        g.strokeStyle = p.color;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        g.stroke();
      } else {
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    if (trail.length > 1) {
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const [color, w] of [
        [C.ink, 13],
        [C.orange, 9],
        ['#fff4d6', 3],
      ]) {
        g.strokeStyle = color;
        for (let i = 1; i < trail.length; i++) {
          g.lineWidth = w * (0.25 + (0.75 * i) / trail.length);
          g.beginPath();
          g.moveTo(trail[i - 1].x, trail[i - 1].y);
          g.lineTo(trail[i].x, trail[i].y);
          g.stroke();
        }
      }
    }
    for (const f of floaters) {
      g.globalAlpha = Math.max(0, Math.min(1, f.life * 2));
      g.font = `${f.size}px "Dela Gothic One", "Arial Black", sans-serif`;
      g.textAlign = 'center';
      g.lineWidth = 5;
      g.strokeStyle = C.white;
      g.lineJoin = 'round';
      g.strokeText(f.text, f.x, f.y);
      g.fillStyle = f.color;
      g.fillText(f.text, f.x, f.y);
    }
    g.globalAlpha = 1;
  }

  let finish;
  const done = new Promise((r) => (finish = r));
  async function win() {
    if (over) return;
    over = true;
    slow = 0.3;
    eng?.stop(0.2);
    eng = null;
    audio.rev(1600);
    buzz([40, 40, 160]);
    shake(wrap, 8, 600);
    banner.replaceChildren(h('b', {}, '16 / 16!'), h('span', {}, 'The cake is safe.'));
    banner.hidden = false;
    banner.classList.add('win');
    sfx('VRRRM!!', { x: 50, y: 30, size: 64, rotate: -10, ms: 1200 });
    await sleep(900);
    slow = 1;
    await sleep(1400);
    stop();
    ro.disconnect();
    document.removeEventListener('visibilitychange', onHide);
    finish();
  }

  ctx.cheat = () => {
    left = 1;
    setCount();
    things.push({ type: 'devil', x: W / 2, y: H / 2, vx: 0, vy: 0, rot: 0, vr: 0, r: radius(), img: d0, alive: true });
    cut(things[things.length - 1], 0.3);
  };
  ctx.peekGame = () => ({ left, started, over, things: things.filter((o) => o.alive).map(({ type, x, y, r }) => ({ type, x, y, r })) });
  await done;
}
