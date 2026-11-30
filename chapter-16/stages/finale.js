// The finale: read the finished comic, sign the back (Look Back), get the card.

import { NAME, FROM, MESSAGE } from '../config.js';
import * as audio from '../audio.js';
import { h, sleep, sfx, buzz, confetti, svgImage } from '../fx.js';
import { panel, panelTexts, PANEL_ALT, PANEL_SIZE, jacket, JACKET_PATH, pochita, scene, FONT, C } from '../art.js';

export async function run(ctx) {
  for (;;) {
    await comic(ctx);
    if (!ctx.state.signed) await sign(ctx);
    const again = await card(ctx);
    if (!again) return;
  }
}

// ── 1. The finished chapter ───────────────────────────────────────────────
async function comic(ctx) {
  const btn = h('button.btn', { type: 'button' }, ctx.state.signed ? 'Back to your card' : 'One more thing…');
  const list = h(
    'ol.strip.full',
    { 'aria-label': 'Chapter 16, four panels' },
    [0, 1, 2, 3].map((i) => h('li.slot.filled', { html: panel(i, { p: `fc${i}` }), 'aria-label': PANEL_ALT[i] })),
  );
  const screen = h(
    'section.screen.comic',
    {},
    h('header.comic-head', {}, h('p.kicker', {}, '第16話'), h('h2', {}, 'CHAPTER 16'), h('p.byline', {}, 'story by Pochita · rescued by you')),
    list,
    h('p.tbc', {}, 'TO BE CONTINUED'),
    h('div.actions', {}, btn),
  );
  ctx.show(screen);

  // Panels ink in as they scroll into view.
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))), { threshold: 0.35 }) : null;
  [...list.children].forEach((li) => (io ? io.observe(li) : li.classList.add('in')));
  ctx.cheat = () => btn.click();
  await new Promise((r) => btn.addEventListener('click', r, { once: true }));
  io?.disconnect();
  audio.click();
}

// ── 2. Sign the back ──────────────────────────────────────────────────────
async function sign(ctx) {
  const CW = 600;
  const CH = 540; // the jacket is 300 × 270; draw at 2×
  const pad = h('canvas.sign-pad', { width: CW, height: CH, 'aria-label': 'Draw your signature on the back of the jacket' });
  const done = h('button.btn', { type: 'button' }, 'Skip');
  const clear = h('button.btn.ghost', { type: 'button', disabled: true }, 'Clear');
  const screen = h(
    'section.screen.sign',
    {},
    h('header.stage-head', {}, h('p.kicker', {}, 'Look Back'), h('h2', {}, 'Sign the back'), h('p.how', {}, "Fujino signed the back of Kyomoto's jacket. Every mangaka signs their work, and this chapter is yours. Sign it with your finger.")),
    h('div.jacket-wrap', { html: jacket({ p: 'sj' }) }, pad),
    h('div.actions.row', {}, clear, done),
  );
  ctx.show(screen);

  const g = pad.getContext('2d');
  g.scale(2, 2);
  g.clip(new Path2D(JACKET_PATH));
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = C.ink;
  g.fillStyle = C.ink;
  let inked = false;
  let pen = null;
  const at = (e) => {
    const r = pad.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 300, y: ((e.clientY - r.top) / r.height) * 270, t: performance.now() };
  };
  const markInked = () => {
    if (inked) return;
    inked = true;
    done.textContent = 'Sign it';
    clear.disabled = false;
  };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.init();
    pad.setPointerCapture(e.pointerId);
    const p = at(e);
    pen = { id: e.pointerId, last: p, mid: p, w: 3.2 };
    g.beginPath();
    g.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
    g.fill();
    markInked();
  });
  pad.addEventListener('pointermove', (e) => {
    if (!pen || e.pointerId !== pen.id) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of evs.length ? evs : [e]) {
      const p = at(ev);
      const dist = Math.hypot(p.x - pen.last.x, p.y - pen.last.y);
      if (dist < 0.6) continue;
      const speed = dist / Math.max(1, p.t - pen.last.t);
      // Brush-pen feel: fast strokes thin out, slow ones pool ink.
      const target = Math.max(1.4, Math.min(4.6, 4.6 - speed * 2.2));
      pen.w = pen.w * 0.65 + target * 0.35;
      const mid = { x: (pen.last.x + p.x) / 2, y: (pen.last.y + p.y) / 2 };
      g.lineWidth = pen.w;
      g.beginPath();
      g.moveTo(pen.mid.x, pen.mid.y);
      g.quadraticCurveTo(pen.last.x, pen.last.y, mid.x, mid.y);
      g.stroke();
      pen.last = p;
      pen.mid = mid;
    }
  });
  const lift = (e) => {
    if (pen && e.pointerId === pen.id) pen = null;
  };
  pad.addEventListener('pointerup', lift);
  pad.addEventListener('pointercancel', lift);
  clear.addEventListener('click', () => {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, CW, CH);
    g.restore();
    inked = false;
    done.textContent = 'Skip';
    clear.disabled = true;
    audio.swap();
  });

  ctx.cheat = () => {
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(110, 140);
    g.bezierCurveTo(130, 90, 150, 190, 170, 120);
    g.bezierCurveTo(180, 100, 190, 150, 200, 130);
    g.stroke();
    markInked();
    done.click();
  };
  await new Promise((r) => done.addEventListener('click', r, { once: true }));
  audio.stamp();
  buzz(30);
  ctx.state.signed = true;
  ctx.state.sig = inked ? pad.toDataURL('image/png') : null;
  ctx.save();
}

// ── 3. The birthday card ──────────────────────────────────────────────────
async function card(ctx) {
  const sig = ctx.state.sig;
  const save = h('button.btn', { type: 'button' }, 'Save your chapter');
  const reread = h('button.btn.ghost', { type: 'button' }, 'Read it again');
  const restart = h('button.linkish', { type: 'button' }, 'Play again from the start');
  const pochi = h('button.card-pochi', { type: 'button', 'aria-label': 'Rev Pochita', title: 'Tap me', html: scene(pochita({ x: 0, y: 0, mood: 'happy', p: 'cp' }), '-10 -10 240 160', 'cp') });
  const screen = h(
    'section.screen.card',
    {},
    h('div.burst', { 'aria-hidden': 'true' }),
    h('h1.hb', {}, h('span', {}, 'HAPPY'), h('span.big', {}, '16TH'), h('span', {}, 'BIRTHDAY')),
    h('p.hb-name', {}, NAME),
    h(
      'figure.signed',
      {},
      h('div.signed-jacket', { html: jacket({ p: 'cj' }) }, sig ? h('img', { src: sig, alt: 'Your signature' }) : null),
      h('figcaption', {}, sig ? 'signed by the mangaka' : 'the mangaka, too cool to sign'),
    ),
    h('div.paper.note', {}, MESSAGE.map((m) => h('p', {}, m)), h('p.from', {}, `— ${FROM}`)),
    h('p.lookback', {}, 'Look back on fifteen great chapters.', h('br'), h('b', {}, 'Chapter 16 starts today.')),
    pochi,
    h('div.actions.col', {}, save, reread, restart),
  );
  ctx.show(screen);

  await sleep(150);
  confetti({ count: 160, burst: { x: window.innerWidth / 2, y: window.innerHeight * 0.25 } });
  audio.birthday();
  buzz([30, 60, 30, 60, 90]);

  pochi.addEventListener('click', () => {
    audio.init();
    audio.rev(1200);
    buzz([30, 20, 60]);
    pochi.classList.remove('rev');
    void pochi.offsetWidth;
    pochi.classList.add('rev');
    pochi.innerHTML = scene(pochita({ x: 0, y: 0, mood: 'rev', p: 'cp' }), '-10 -10 240 160', 'cp');
    sfx('VRRM!', { x: 70, y: 70, size: 44, rotate: -10 });
    setTimeout(() => (pochi.innerHTML = scene(pochita({ x: 0, y: 0, mood: 'happy', p: 'cp' }), '-10 -10 240 160', 'cp')), 1300);
  });

  // Build the keepsake now, so tapping Save can open the share sheet straight away
  // (iOS only allows that right after a tap).
  let file = null;
  const ready = sleep(1800)
    .then(() => makeKeepsake(sig))
    .then((f) => (file = f))
    .catch((err) => {
      console.error(err);
      return null;
    });
  save.addEventListener('click', async () => {
    audio.click();
    if (!file) {
      save.textContent = 'Getting it ready…';
      await ready;
      save.textContent = 'Save your chapter';
    }
    if (!file) {
      save.textContent = "Couldn't make the image, sorry";
      return;
    }
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Chapter 16' });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    showImage(file);
  });

  let armed = false;
  restart.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      restart.textContent = 'Tap again to wipe your progress and start over';
      setTimeout(() => {
        armed = false;
        restart.textContent = 'Play again from the start';
      }, 3500);
      return;
    }
    ctx.restart();
  });

  ctx.cheat = null;
  ctx.keepsake = () => ready;
  return new Promise((r) => reread.addEventListener('click', () => (audio.click(), r(true)), { once: true }));
}

// Fallback when the share sheet isn't available: show the image to long-press.
function showImage(file) {
  const url = URL.createObjectURL(file);
  const close = h('button.btn.ghost', { type: 'button' }, 'Close');
  const dl = h('a.btn', { href: url, download: 'chapter-16.png' }, 'Download');
  const sheet = h(
    'div.sheet',
    { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Your chapter as an image' },
    h('p', {}, 'Press and hold the image to save it, or download it.'),
    h('img', { src: url, alt: 'Chapter 16, all four panels, with your signature' }),
    h('div.actions.row', {}, close, dl),
  );
  close.addEventListener('click', () => {
    sheet.remove();
    URL.revokeObjectURL(url);
  });
  document.body.append(sheet);
  close.focus();
}

// ── The keepsake image ────────────────────────────────────────────────────
function drawText(g, t, x, y, k) {
  g.save();
  g.translate(x, y);
  if (t.rot) g.rotate((t.rot * Math.PI) / 180);
  g.font = `${t.size * k}px ${FONT[t.f || 'd']}`;
  g.textAlign = { start: 'left', middle: 'center', end: 'right' }[t.a || 'middle'];
  g.textBaseline = 'alphabetic';
  const max = t.max ? t.max * k : undefined;
  if (t.stroke) {
    g.lineJoin = 'round';
    g.lineWidth = (t.sw || 4) * k;
    g.strokeStyle = t.stroke;
    g.strokeText(t.t, 0, 0, max);
  }
  g.fillStyle = t.fill || C.ink;
  g.fillText(t.t, 0, 0, max);
  g.restore();
}

async function makeKeepsake(sig) {
  await Promise.all([document.fonts.load('40px "Dela Gothic One"', 'ドヤッ第16話…ABC!?'), document.fonts.load('20px "Yusei Magic"', 'abc')]).catch(() => {});
  const W = 1080;
  const PAD = 60;
  const PWd = W - PAD * 2;
  const k = PWd / PANEL_SIZE.w;
  const PHt = PANEL_SIZE.h * k;
  const GAP = 34;
  const HEAD = 300;
  const FOOT = 470;
  const H = PAD + HEAD + 4 * PHt + 3 * GAP + FOOT + PAD;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Math.round(H);
  const g = c.getContext('2d');
  g.fillStyle = C.paper;
  g.fillRect(0, 0, W, H);

  const center = (text, y, size, font, fill, stroke, sw) => drawText(g, { t: text, size, f: font, fill, stroke, sw }, W / 2, y, 1);
  center('第16話', PAD + 46, 40, 'd', C.orange);
  center('CHAPTER 16', PAD + 168, 118, 'd', C.ink);
  center(`for ${NAME} · December 1, 2026`, PAD + 236, 40, 'h', C.ink);

  for (let i = 0; i < 4; i++) {
    const y = PAD + HEAD + i * (PHt + GAP);
    const img = await svgImage(panel(i, { p: `kp${i}`, withText: false }), Math.round(PWd), Math.round(PHt));
    g.drawImage(img, PAD, y, PWd, PHt);
    for (const t of panelTexts(i)) drawText(g, t, PAD + t.x * k, y + t.y * k, k);
    g.lineWidth = 8;
    g.strokeStyle = C.ink;
    g.strokeRect(PAD, y, PWd, PHt);
  }

  const fy = PAD + HEAD + 4 * PHt + 3 * GAP + 30;
  const jw = 440;
  const jh = (jw * 270) / 300;
  const jx = PAD;
  g.drawImage(await svgImage(jacket({ p: 'kj' }), jw, Math.round(jh)), jx, fy, jw, jh);
  if (sig) {
    const s = new Image();
    s.src = sig;
    await s.decode();
    g.drawImage(s, jx, fy, jw, jh);
  }
  const tx = jx + jw + 40 + (W - PAD - (jx + jw + 40)) / 2;
  const line = (t, y, size, fill) => drawText(g, { t, size, fill, stroke: C.ink, sw: 8, max: W - PAD - (jx + jw + 30) }, tx, fy + y, 1);
  line('HAPPY', 90, 70, C.orange);
  line('16TH', 200, 110, C.orange);
  line('BIRTHDAY', 290, 64, C.orange);
  drawText(g, { t: NAME, size: 62, f: 'd', fill: C.ink, max: W - PAD - (jx + jw + 30) }, tx, fy + 380, 1);

  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  if (!blob) throw new Error('toBlob failed');
  return new File([blob], 'chapter-16.png', { type: 'image/png' });
}
