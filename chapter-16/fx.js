export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// h('div.card', { onclick }, 'text', childNode) → element
export function h(spec, attrs = {}, ...children) {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}

// Vibration works on Android; iOS Safari ignores it, which is fine.
export function buzz(pattern) {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}

export function shake(el = document.getElementById('app'), power = 8, ms = 420) {
  if (reduceMotion || !el.animate) return;
  const frames = [];
  for (let i = 0; i <= 8; i++) {
    const p = power * (1 - i / 8);
    frames.push({ transform: `translate(${(Math.random() * 2 - 1) * p}px, ${(Math.random() * 2 - 1) * p}px)` });
  }
  frames.push({ transform: 'none' });
  el.animate(frames, { duration: ms, easing: 'linear' });
}

// A manga sound effect that slams in and fades out.
export function sfx(text, { x = 50, y = 40, rotate = -8, size = 64, color = 'var(--orange)', parent = document.getElementById('app'), ms = 900 } = {}) {
  const el = h('div.sfx', { 'aria-hidden': 'true' }, text);
  const fits = (Math.min(window.innerWidth, 480) * 0.88) / (text.length * 0.82);
  Object.assign(el.style, { left: `${x}%`, top: `${y}%`, fontSize: `${Math.min(size, fits)}px`, color, '--r': `${rotate}deg` });
  parent.append(el);
  setTimeout(() => el.remove(), ms + 50);
  el.style.animationDuration = `${ms}ms`;
  return el;
}

// Paper confetti from the top of the screen, plus a burst from (x, y).
export function confetti({ count = 140, burst = null, ms = 4200 } = {}) {
  const c = h('canvas.confetti', { 'aria-hidden': 'true' });
  document.body.append(c);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth;
  const H = window.innerHeight;
  c.width = W * dpr;
  c.height = H * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const colors = ['#ff6b1a', '#e3262b', '#8ec3ee', '#f6f0e4', '#ffd166', '#15110f'];
  const bits = [];
  for (let i = 0; i < count; i++) {
    const fromBurst = burst && i < count * 0.45;
    const a = Math.random() * Math.PI * 2;
    const sp = 4 + Math.random() * 9;
    bits.push({
      x: fromBurst ? burst.x : Math.random() * W,
      y: fromBurst ? burst.y : -20 - Math.random() * H * 0.6,
      vx: fromBurst ? Math.cos(a) * sp : (Math.random() - 0.5) * 2,
      vy: fromBurst ? Math.sin(a) * sp - 4 : 1 + Math.random() * 3,
      w: 6 + Math.random() * 7,
      h: 4 + Math.random() * 5,
      r: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.3,
      tilt: Math.random() * 6,
      color: colors[(Math.random() * colors.length) | 0],
    });
  }
  const t0 = performance.now();
  let last = t0;
  function frame(now) {
    const dt = Math.min(2, (now - last) / 16.7);
    last = now;
    const life = (now - t0) / ms;
    g.clearRect(0, 0, W, H);
    g.globalAlpha = life > 0.75 ? Math.max(0, (1 - life) / 0.25) : 1;
    for (const b of bits) {
      b.vy += 0.12 * dt;
      b.vx *= 0.99;
      b.vy *= 0.99;
      b.x += b.vx * dt + Math.sin((now / 300) + b.tilt) * 0.6;
      b.y += b.vy * dt;
      b.r += b.vr * dt;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.r);
      g.scale(1, Math.cos(now / 160 + b.tilt));
      g.fillStyle = b.color;
      g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      g.restore();
    }
    if (life < 1) requestAnimationFrame(frame);
    else c.remove();
  }
  requestAnimationFrame(frame);
}

// Run fn on every animation frame until it returns false or stop() is called.
export function loop(fn) {
  let id = 0;
  let last = performance.now();
  let running = true;
  const step = (now) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (fn(dt, now) === false) return;
    id = requestAnimationFrame(step);
  };
  id = requestAnimationFrame(step);
  return () => {
    running = false;
    cancelAnimationFrame(id);
  };
}

// Turn an SVG string into a decoded <img>, sized for crisp canvas drawing.
export async function svgImage(svg, w, h) {
  const sized = svg.replace('<svg ', `<svg width="${w}" height="${h}" `);
  const img = new Image();
  img.decoding = 'async';
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized);
  await (img.decode ? img.decode() : new Promise((r) => (img.onload = r)));
  return img;
}

// Rasterise once so the game loop draws bitmaps, not SVG (Safari is slow at that).
export async function bitmap(svg, w, h, scale = 2) {
  const img = await svgImage(svg, w * scale, h * scale);
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  c.getContext('2d').drawImage(img, 0, 0);
  return c;
}
