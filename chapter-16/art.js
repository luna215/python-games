// All the artwork, as SVG strings. Original drawings, inked manga-style:
// flat fills, thick outlines, and halftone dots for shading.

import { NAME } from './config.js';

export const C = {
  ink: '#15110f',
  paper: '#f6f0e4',
  white: '#fffdf8',
  orange: '#ff6b1a',
  orangeD: '#cf4a0e',
  sky: '#8ec3ee',
  night: '#24304a',
  blood: '#e3262b',
  jam: '#c3102c',
  metal: '#cfd4db',
  metalD: '#8a929e',
  crust: '#c7843e',
  crumb: '#f5d9a3',
  wood: '#b0703f',
  devil: ['#9db586', '#b39ac4', '#d89b7d'],
};
const I = C.ink;

export const FONT = {
  d: "'Dela Gothic One', 'Arial Black', 'Helvetica Neue', sans-serif",
  h: "'Yusei Magic', 'Marker Felt', 'Chalkboard SE', sans-serif",
};

// Halftone dots and hatching, namespaced by `p` so several SVGs can share a page.
export const defs = (p) => `<defs>
<pattern id="${p}ht" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.2" fill="${I}"/></pattern>
<pattern id="${p}ht2" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="3.5" cy="3.5" r="1.3" fill="${I}"/></pattern>
<pattern id="${p}hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="6" stroke="${I}" stroke-width="1.3"/></pattern>
</defs>`;

// Seeded random, so generated details (speed lines, splats) draw the same every time.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ── Pochita ───────────────────────────────────────────────────────────────
// Native box is 210 × 136, facing right. mood: normal | happy | sleep | shock | rev | proud
export function pochita({ x = 0, y = 0, s = 1, flip = false, mood = 'normal', p = 'a', tail = true } = {}) {
  const tf = flip ? `translate(${x + 210 * s} ${y}) scale(${-s} ${s})` : `translate(${x} ${y}) scale(${s})`;
  let teeth = '';
  for (let tx = 148; tx <= 188; tx += 8) teeth += `M${tx} 60 l4 -8 l4 8Z M${tx} 84 l4 8 l4 -8Z `;
  for (const a of [-55, 0, 55]) {
    const r = (a * Math.PI) / 180;
    const cx = 194 + Math.cos(r) * 12;
    const cy = 72 + Math.sin(r) * 12;
    const ox = Math.cos(r) * 8;
    const oy = Math.sin(r) * 8;
    teeth += `M${cx - Math.sin(r) * 4} ${cy + Math.cos(r) * 4} l${ox + Math.sin(r) * 4} ${oy - Math.cos(r) * 4} l${Math.sin(r) * 4 - ox} ${-Math.cos(r) * 4 - oy}Z `;
  }

  const eyes = {
    normal: `<ellipse cx="125" cy="57" rx="10.5" ry="12.5" fill="#fff" stroke="${I}" stroke-width="3"/><circle cx="128" cy="58.5" r="6.2" fill="${I}"/><circle cx="130.5" cy="55.5" r="2.1" fill="#fff"/>`,
    happy: `<path d="M116 60 Q126 47 136 60" fill="none" stroke="${I}" stroke-width="4.5" stroke-linecap="round"/>`,
    sleep: `<path d="M116 57 Q126 65 136 57" fill="none" stroke="${I}" stroke-width="4" stroke-linecap="round"/>`,
    shock: `<circle cx="126" cy="56" r="11.5" fill="#fff" stroke="${I}" stroke-width="3"/><circle cx="126.5" cy="56.5" r="2.8" fill="${I}"/>`,
  };
  eyes.rev = eyes.happy;
  eyes.proud = `<path d="M116 58 Q126 52 136 58" fill="none" stroke="${I}" stroke-width="4.5" stroke-linecap="round"/><path d="M114 46 L138 50" stroke="${I}" stroke-width="4" stroke-linecap="round"/>`;

  const grin = `<path d="M124 93 L160 89 Q152 112 138 111 Q127 108 124 93Z" fill="${I}"/><path d="M126 93.6 L130 99.5 L134 93.2 L138 99 L142 92.8 L146 98.6 L150 92.3 L154 98 L158 91.4Z" fill="#fff"/><ellipse cx="141" cy="105" rx="7" ry="3.6" fill="#ef7083"/>`;
  const mouths = {
    normal: `<path d="M127 97 l5 -5 l5 5 l5 -5 l5 5 l5 -5" fill="none" stroke="${I}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`,
    happy: grin,
    rev: grin,
    proud: `<path d="M126 96 Q140 103 156 93" fill="none" stroke="${I}" stroke-width="3.5" stroke-linecap="round"/>`,
    sleep: `<path d="M131 98 q6 4 12 0" fill="none" stroke="${I}" stroke-width="3" stroke-linecap="round"/>`,
    shock: `<ellipse cx="142" cy="99" rx="5" ry="6.5" fill="${I}"/>`,
  };

  const extra = {
    shock: `<path d="M98 22 q-7 11 0 15 q7 -4 0 -15z" fill="${C.sky}" stroke="${I}" stroke-width="2.5"/>`,
    rev: `<g stroke="${I}" stroke-width="3.5" stroke-linecap="round"><path d="M206 50 l12 -8"/><path d="M212 72 l14 0"/><path d="M206 94 l12 8"/></g><g stroke="#ffb020" stroke-width="3" stroke-linecap="round"><path d="M178 44 l4 -10"/><path d="M190 46 l9 -7"/><path d="M180 100 l4 10"/></g>`,
    sleep: `<g fill="none" stroke="${I}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"><path d="M150 18 h12 l-12 14 h12"/><path d="M170 2 h9 l-9 10 h9"/></g>`,
  };

  return `<g transform="${tf}">
${tail ? `<path d="M56 86 C40 92 26 84 19 70" fill="none" stroke="${I}" stroke-width="5.5" stroke-linecap="round"/>
<rect x="5" y="58" width="24" height="10" rx="5" transform="rotate(-62 17 63)" fill="${I}"/>` : ''}
<rect x="72" y="96" width="16" height="38" rx="7" fill="${C.orangeD}" stroke="${I}" stroke-width="3.5"/>
<rect x="132" y="96" width="16" height="38" rx="7" fill="${C.orangeD}" stroke="${I}" stroke-width="3.5"/>
<rect x="58" y="98" width="17" height="38" rx="7" fill="${C.orange}" stroke="${I}" stroke-width="3.5"/>
<rect x="116" y="98" width="17" height="38" rx="7" fill="${C.orange}" stroke="${I}" stroke-width="3.5"/>
<path d="${teeth}" fill="${I}"/>
<rect x="138" y="59" width="68" height="26" rx="13" fill="${C.metal}" stroke="${I}" stroke-width="3.5"/>
<path d="M150 72 H192" stroke="${C.metalD}" stroke-width="3.5" stroke-linecap="round"/>
<path d="M50 80 C50 50 74 38 104 38 C138 38 162 54 162 80 C162 106 140 120 104 120 C70 120 50 106 50 80Z" fill="${C.orange}" stroke="${I}" stroke-width="4"/>
<path d="M54 92 C66 114 146 116 160 92 C156 110 138 120 104 120 C72 120 58 108 54 92Z" fill="url(#${p}ht)" opacity=".4"/>
<path d="M74 52 Q92 42 112 43" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/>
<path d="M82 110 l2 8 M96 113 l1 8 M110 113 l-1 8" stroke="${I}" stroke-width="2.6" stroke-linecap="round"/>
<path d="M84 44 L87 20 Q88 15 94 15 L117 15 Q123 15 123 21 L124 41" fill="none" stroke="${I}" stroke-width="8.5" stroke-linejoin="round" stroke-linecap="round"/>
${eyes[mood] || eyes.normal}
${mouths[mood] || mouths.normal}
${extra[mood] || ''}
</g>`;
}

// ── Zombie devil head ─────────────────────────────────────────────────────
// Native box 100 × 100.
export function devil({ x = 0, y = 0, s = 1, color = C.devil[0], p = 'a', drool = true } = {}) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
<path d="M30 30 L15 3 L45 21Z" fill="#efe6cf" stroke="${I}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M70 30 L85 3 L55 21Z" fill="#efe6cf" stroke="${I}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M50 14 C77 14 92 32 92 55 C92 79 73 94 50 94 C27 94 8 79 8 55 C8 32 23 14 50 14Z" fill="${color}" stroke="${I}" stroke-width="4"/>
<path d="M85 42 C94 64 84 88 56 93 C75 84 87 66 85 42Z" fill="url(#${p}ht)" opacity=".55"/>
<circle cx="34" cy="50" r="10.5" fill="${I}"/><circle cx="66" cy="50" r="10.5" fill="${I}"/>
<circle cx="36.5" cy="47.5" r="2.8" fill="#fff"/><circle cx="63.5" cy="47.5" r="2.8" fill="#fff"/>
<path d="M24 69 Q50 86 76 69" fill="none" stroke="${I}" stroke-width="4" stroke-linecap="round"/>
<path d="M33 70 l-2 9 M42 75 l-1 9 M51 77 v9 M60 75 l1 9 M69 71 l2 9" stroke="${I}" stroke-width="3" stroke-linecap="round"/>
<path d="M44 24 l10 8 M54 24 l-10 8" stroke="${I}" stroke-width="2.6" stroke-linecap="round"/>
${drool ? `<path d="M75 74 q5 11 0 15 q-5 -4 0 -15z" fill="${C.sky}" stroke="${I}" stroke-width="2.2"/>` : ''}
</g>`;
}

// ── Food ──────────────────────────────────────────────────────────────────
// Toast with jam, box 100 × 100.
export function bread({ x = 0, y = 0, s = 1 } = {}) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
<path d="M12 40 C6 18 28 6 50 12 C72 6 94 18 88 40 L86 90 Q86 95 81 95 L19 95 Q14 95 14 90Z" fill="${C.crust}" stroke="${I}" stroke-width="4" stroke-linejoin="round"/>
<path d="M21 42 C16 26 32 18 50 22 C68 18 84 26 79 42 L78 86 L22 86Z" fill="${C.crumb}"/>
<path d="M28 47 C34 36 64 34 72 47 C78 57 70 72 61 70 C57 79 44 80 40 72 C30 74 22 59 28 47Z" fill="${C.jam}" stroke="${I}" stroke-width="2.6"/>
<path d="M38 49 q8 -6 17 -2" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".75"/>
<circle cx="30" cy="80" r="1.8" fill="${C.crust}"/><circle cx="68" cy="82" r="1.8" fill="${C.crust}"/><circle cx="58" cy="30" r="1.6" fill="${C.crust}"/>
</g>`;
}

// Jam jar, box 100 × 100.
export function jar({ x = 0, y = 0, s = 1, spoon = false } = {}) {
  let check = '';
  for (let i = 0; i < 7; i++) check += `<rect x="${24 + i * 8}" y="${i % 2 ? 10 : 17}" width="4" height="7" fill="#fff" opacity=".85"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">
${spoon ? `<path d="M64 30 L84 -6" stroke="${I}" stroke-width="9" stroke-linecap="round"/><path d="M64 30 L84 -6" stroke="${C.metal}" stroke-width="4.5" stroke-linecap="round"/>` : ''}
${spoon ? '' : `<rect x="21" y="8" width="58" height="19" rx="4" fill="${C.blood}" stroke="${I}" stroke-width="3.5"/>${check}`}
<path d="M20 27 h60 v7 q9 4 9 15 v35 q0 12 -12 12 h-54 q-12 0 -12 -12 v-35 q0 -11 9 -15z" fill="#f6e9e8" stroke="${I}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M14 47 q36 -7 72 0 v37 q0 8 -8 8 h-56 q-8 0 -8 -8z" fill="${C.jam}"/>
<rect x="28" y="53" width="44" height="26" rx="3" fill="${C.paper}" stroke="${I}" stroke-width="2.5"/>
<text x="50" y="72" font-family="${FONT.d}" font-size="15" text-anchor="middle" fill="${C.jam}">JAM</text>
<path d="M78 42 v40" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>
</g>`;
}

// A layer cake made of bread and jam (Denji-approved), with "1" and "6" candles.
// Box 200 × 196. lit=false hides the flames.
export function cake({ x = 0, y = 0, s = 1, lit = true, p = 'a' } = {}) {
  const layer = (top, h) => `<rect x="24" y="${top}" width="152" height="${h}" rx="5" fill="${C.crumb}" stroke="${I}" stroke-width="3.5"/>
<rect x="24" y="${top}" width="9" height="${h}" rx="4" fill="${C.crust}" stroke="${I}" stroke-width="3"/>
<rect x="167" y="${top}" width="9" height="${h}" rx="4" fill="${C.crust}" stroke="${I}" stroke-width="3"/>`;
  const jamLayer = (top) => `<rect x="28" y="${top}" width="144" height="8" fill="${C.jam}" stroke="${I}" stroke-width="2.5"/>`;
  const candle = (d) => `<path d="${d}" fill="none" stroke="${I}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
<path d="${d}" fill="none" stroke="${C.sky}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
<path d="${d}" fill="none" stroke="#fff" stroke-width="11" stroke-dasharray="3 9" stroke-linejoin="round" opacity=".9"/>`;
  const flame = (fx, fy) => `<path d="M${fx} ${fy} v-10" stroke="${I}" stroke-width="3" stroke-linecap="round"/>
${lit ? `<path d="M${fx} ${fy - 30} C${fx + 10} ${fy - 18} ${fx + 8} ${fy - 8} ${fx} ${fy - 8} C${fx - 8} ${fy - 8} ${fx - 10} ${fy - 18} ${fx} ${fy - 30}Z" fill="${C.orange}" stroke="${I}" stroke-width="2.6"/>
<path d="M${fx} ${fy - 21} C${fx + 4} ${fy - 15} ${fx + 4} ${fy - 11} ${fx} ${fy - 11} C${fx - 4} ${fy - 11} ${fx - 4} ${fy - 15} ${fx} ${fy - 21}Z" fill="#ffd166"/>` : ''}`;
  return `<g transform="translate(${x} ${y}) scale(${s})">
<ellipse cx="100" cy="183" rx="94" ry="12" fill="#fff" stroke="${I}" stroke-width="3.5"/>
${layer(150, 30)}${jamLayer(142)}${layer(114, 30)}${jamLayer(106)}${layer(80, 28)}
<path d="M24 86 Q24 76 34 76 H166 Q176 76 176 86 V90 Q170 96 166 90 Q160 104 152 92 Q144 98 136 90 Q128 108 118 92 Q108 98 100 90 Q92 104 82 90 Q74 96 66 90 Q58 106 48 92 Q40 98 34 90 Q28 96 24 90Z" fill="${C.jam}" stroke="${I}" stroke-width="3" stroke-linejoin="round"/>
<path d="M40 82 H90" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>
<path d="M30 150 h140 v28 h-140z" fill="url(#${p}ht)" opacity=".18"/>
${candle('M58 48 L72 36 V72')}
${candle('M142 38 Q116 40 114 60 Q114 72 128 72 Q142 72 142 61 Q142 50 128 50 Q118 50 114 58')}
${flame(72, 30)}${flame(134, 30)}
</g>`;
}

// The back of a padded hanten jacket, for signing. Box 300 × 270.
export const JACKET_PATH = 'M106 20 L194 20 L204 32 L288 46 L294 172 L228 172 L228 252 L72 252 L72 172 L6 172 L12 46 L96 32Z';
export function jacket({ p = 'j' } = {}) {
  let quilt = '';
  for (let i = -10; i < 30; i++) quilt += `M${i * 18} 0 l140 270 `;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 270">${defs(p)}
<clipPath id="${p}body"><path d="${JACKET_PATH}"/></clipPath>
<path d="${JACKET_PATH}" fill="#d6c3a0"/>
<g clip-path="url(#${p}body)"><path d="${quilt}" stroke="#b79e76" stroke-width="2" fill="none"/>
<rect x="70" y="238" width="160" height="16" fill="#7d5235"/>
<path d="M4 156 H72 V174 H4Z M228 156 H296 V174 H228Z" fill="#7d5235"/>
<path d="M204 32 L288 46 L294 172 L270 172 L262 60Z M228 120 V252 H206Z" fill="url(#${p}ht)" opacity=".22"/></g>
<path d="${JACKET_PATH}" fill="none" stroke="${I}" stroke-width="4" stroke-linejoin="round"/>
<path d="M96 32 L106 20 L194 20 L204 32 Q150 48 96 32Z" fill="#7d5235" stroke="${I}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M72 60 V172 M228 60 V172" stroke="${I}" stroke-width="3" fill="none"/>
</svg>`;
}

// ── Comic panels ──────────────────────────────────────────────────────────
// Each panel is 400 × 280. Text lives in a separate list so the keepsake image
// can draw it with the page's web fonts (SVG drawn into a canvas can't load them).

const PW = 400;
const PH = 280;

function textSvg(t) {
  const est = t.t.length * t.size * (t.f === 'h' ? 0.55 : 0.92);
  const fit = t.max && est > t.max ? ` textLength="${t.max}" lengthAdjust="spacingAndGlyphs"` : '';
  const rot = t.rot ? ` transform="rotate(${t.rot} ${t.x} ${t.y})"` : '';
  const stroke = t.stroke ? ` stroke="${t.stroke}" stroke-width="${t.sw || 4}" stroke-linejoin="round" paint-order="stroke"` : '';
  const esc = t.t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<text x="${t.x}" y="${t.y}" font-family="${FONT[t.f || 'd']}" font-size="${t.size}" text-anchor="${t.a || 'middle'}" fill="${t.fill || I}"${stroke}${rot}${fit}>${esc}</text>`;
}

const box = (x, y, w, h, sw = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.white}" stroke="${I}" stroke-width="${sw}"/>`;
const wall = (p) => `<rect width="${PW}" height="${PH}" fill="${C.paper}"/><rect y="60" width="${PW}" height="150" fill="url(#${p}ht2)" opacity=".13"/>`;

function speedLines(cx, cy, seed, inner = 120) {
  const r = rng(seed);
  let d = '';
  for (let a = 0; a < 360; a += 3 + r() * 4) {
    const t = (a * Math.PI) / 180;
    const w = 0.012 + r() * 0.02;
    const rin = inner + r() * 50;
    const R = 420;
    d += `M${cx + Math.cos(t - w) * R} ${cy + Math.sin(t - w) * R} L${cx + Math.cos(t) * rin} ${cy + Math.sin(t) * rin} L${cx + Math.cos(t + w) * R} ${cy + Math.sin(t + w) * R}Z `;
  }
  return `<path d="${d}" fill="${I}"/>`;
}

function splats(seed, spots) {
  const r = rng(seed);
  let out = '';
  for (const [x, y, s, col] of spots) {
    let d = '';
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = s * (0.6 + r() * 0.6);
      d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr * 0.7).toFixed(1)} `;
    }
    out += `<path d="${d}Z" fill="${col}" stroke="${I}" stroke-width="2" stroke-linejoin="round"/>`;
    for (let k = 0; k < 3; k++) out += `<circle cx="${x + (r() - 0.5) * s * 3}" cy="${y + (r() - 0.5) * s * 1.6}" r="${1.5 + r() * 2.5}" fill="${col}"/>`;
  }
  return out;
}

// A devil cut clean in half: two clipped copies pushed apart.
function slicedDevil(x, y, s, color, p, id, angle) {
  return `<clipPath id="${p}${id}a"><rect x="-20" y="-20" width="140" height="70" transform="rotate(${angle} 50 50)"/></clipPath>
<clipPath id="${p}${id}b"><rect x="-20" y="50" width="140" height="70" transform="rotate(${angle} 50 50)"/></clipPath>
<g transform="translate(${x} ${y}) scale(${s})">
<g transform="translate(-6 -10) rotate(-12 50 50)" clip-path="url(#${p}${id}a)">${devil({ color, p, drool: false })}</g>
<g transform="translate(6 10) rotate(10 50 50)" clip-path="url(#${p}${id}b)">${devil({ color, p, drool: false })}</g>
</g>`;
}

const PANELS = [
  // 起 — the setup
  (p) => ({
    art: `${wall(p)}
<rect y="214" width="${PW}" height="66" fill="#e9dfcc"/><path d="M0 214 H400 M0 240 H400 M0 262 H400" stroke="${I}" stroke-width="1.5" opacity=".35"/><path d="M0 214 H400" stroke="${I}" stroke-width="3"/>
<rect x="166" y="78" width="74" height="82" fill="${C.night}" stroke="${I}" stroke-width="4"/>
<circle cx="220" cy="98" r="10" fill="${C.paper}"/><circle cx="214" cy="95" r="9" fill="${C.night}"/>
<path d="M182 92 l2 5 l5 1 l-5 1 l-2 5 l-2 -5 l-5 -1 l5 -1z M196 132 l1.5 4 l4 1 l-4 1 l-1.5 4 l-1.5 -4 l-4 -1 l4 -1z" fill="#ffd166"/>
<path d="M203 78 V160 M166 119 H240" stroke="${I}" stroke-width="3.5"/>
<rect x="54" y="62" width="7" height="16" rx="3" fill="${I}"/><rect x="108" y="62" width="7" height="16" rx="3" fill="${I}"/>
<rect x="30" y="72" width="110" height="128" rx="4" fill="${C.white}" stroke="${I}" stroke-width="4"/>
<path d="M30 102 V76 Q30 72 34 72 H136 Q140 72 140 76 V102Z" fill="${C.blood}" stroke="${I}" stroke-width="4"/>
<path d="M58 152 C55 124 110 116 114 146 C118 174 66 182 57 156 C54 140 70 127 94 125" fill="none" stroke="${C.blood}" stroke-width="4" stroke-linecap="round"/>
${pochita({ x: 212, y: 82, s: 0.8, flip: true, mood: 'normal', p })}
${box(12, 10, 376, 44)}
${box(212, 236, 176, 32, 2.5)}`,
    texts: [
      { t: 'DECEMBER 1ST.', x: 200, y: 43, size: 25, max: 352 },
      { t: 'DEC', x: 85, y: 95, size: 19, fill: '#fff' },
      { t: '1', x: 85, y: 170, size: 60 },
      { t: 'TUESDAY', x: 85, y: 192, size: 10 },
      { t: '!', x: 264, y: 100, size: 40, rot: 10, fill: C.blood, stroke: I, sw: 3 },
      { t: 'a very special day.', x: 300, y: 258, size: 15, f: 'h' },
    ],
  }),
  // 承 — the build-up
  (p) => {
    let tower = '';
    const offs = [0, 6, -4, 5];
    for (let i = 0; i < 4; i++) {
      const top = 176 - i * 26;
      const ox = 206 + offs[i];
      tower += `<rect x="${ox}" y="${top}" width="96" height="20" rx="6" fill="${C.crumb}" stroke="${I}" stroke-width="3"/>
<rect x="${ox}" y="${top}" width="8" height="20" rx="4" fill="${C.crust}" stroke="${I}" stroke-width="2.5"/><rect x="${ox + 88}" y="${top}" width="8" height="20" rx="4" fill="${C.crust}" stroke="${I}" stroke-width="2.5"/>
${i < 3 ? `<path d="M${ox + 6} ${top} h84 v-6 h-84z" fill="${C.jam}" stroke="${I}" stroke-width="2"/><path d="M${ox + 30} ${top} q3 9 6 0 M${ox + 64} ${top} q3 7 6 0" fill="${C.jam}" stroke="${I}" stroke-width="2"/>` : ''}`;
    }
    return {
      art: `${wall(p)}
<rect y="196" width="${PW}" height="84" fill="url(#${p}ht)" opacity=".2"/>
<rect x="-4" y="196" width="408" height="16" fill="${C.wood}" stroke="${I}" stroke-width="3.5"/>
${tower}
<path d="M196 112 q-6 6 0 12 q6 6 0 12 M316 112 q6 6 0 12 q-6 6 0 12" fill="none" stroke="${I}" stroke-width="2.5" stroke-linecap="round"/>
${jar({ x: 318, y: 134, s: 0.62, spoon: true })}
<path d="M300 199 q10 -5 16 2 q-6 6 -16 -2z" fill="${C.jam}" stroke="${I}" stroke-width="2"/>
${pochita({ x: 10, y: 88, s: 0.8, mood: 'proud', p })}
${box(12, 10, 376, 44)}
${box(14, 236, 150, 32, 2.5)}`,
      texts: [
        { t: 'BREAD + JAM = CAKE.', x: 200, y: 43, size: 23, max: 352 },
        { t: 'ドヤッ', x: 160, y: 90, size: 30, rot: -12, fill: C.orange, stroke: I, sw: 6 },
        { t: '(smug)', x: 166, y: 110, size: 13, f: 'h', rot: -12 },
        { t: 'obviously.', x: 89, y: 258, size: 15, f: 'h' },
      ],
    };
  },
  // 転 — the twist
  (p) => ({
    art: `${wall(p)}
<clipPath id="${p}win"><rect x="260" y="66" width="126" height="104"/></clipPath>
<rect x="260" y="66" width="126" height="104" fill="${C.night}"/>
<g clip-path="url(#${p}win)">${devil({ x: 262, y: 96, s: 0.46, color: C.devil[0], p })}${devil({ x: 306, y: 78, s: 0.56, color: C.devil[1], p })}${devil({ x: 340, y: 108, s: 0.46, color: C.devil[2], p })}</g>
<path d="M323 66 V170 M260 118 H386" stroke="${I}" stroke-width="4"/>
<rect x="260" y="66" width="126" height="104" fill="none" stroke="${I}" stroke-width="4.5"/>
<rect y="214" width="${PW}" height="66" fill="#e9dfcc"/><path d="M0 214 H400" stroke="${I}" stroke-width="3"/>
<rect x="30" y="196" width="218" height="14" fill="${C.wood}" stroke="${I}" stroke-width="3.5"/>
<path d="M44 210 V250 M234 210 V250" stroke="${I}" stroke-width="6"/>
${cake({ x: 67, y: 55, s: 0.72, p })}
${pochita({ x: 262, y: 198, s: 0.5, mood: 'shock', p })}
${box(12, 10, 150, 44)}
${box(14, 236, 196, 32, 2.5)}`,
    texts: [
      { t: '…UH-OH.', x: 87, y: 43, size: 25, max: 130 },
      { t: 'SNIFF SNIFF', x: 323, y: 52, size: 16, rot: -4, fill: C.white, stroke: I, sw: 4 },
      { t: '!?', x: 286, y: 206, size: 24, rot: -10, fill: C.blood, stroke: I, sw: 3 },
      { t: 'someone else smelled it.', x: 112, y: 258, size: 15, f: 'h' },
    ],
  }),
  // 結 — the payoff
  (p) => ({
    art: `<rect width="${PW}" height="${PH}" fill="${C.paper}"/>
${speedLines(170, 130, 16, 110)}
${splats(7, [[40, 200, 16, C.blood], [96, 64, 9, C.blood], [300, 70, 8, I], [300, 196, 12, C.blood]])}
${slicedDevil(4, 120, 0.62, C.devil[1], p, 'l', 28)}
${slicedDevil(326, 14, 0.5, C.devil[0], p, 'r', -24)}
${pochita({ x: 70, y: 66, s: 0.95, mood: 'rev', p })}
${cake({ x: 274, y: 112, s: 0.5, p })}
<rect x="-4" y="214" width="408" height="70" fill="${C.blood}" stroke="${I}" stroke-width="4"/>`,
    texts: [
      { t: 'VRRRRM!!', x: 132, y: 54, size: 34, rot: -8, fill: C.orange, stroke: I, sw: 7, max: 230 },
      { t: 'HAPPY 16TH BIRTHDAY,', x: 200, y: 240, size: 17, fill: C.white, stroke: I, sw: 4, max: 370 },
      { t: `${NAME.toUpperCase()}!`, x: 200, y: 271, size: 26, fill: C.white, stroke: I, sw: 5, max: 370 },
    ],
  }),
];

// n is 0..3. withText=false gives art only (for the keepsake renderer).
export function panel(n, { p = `p${n}`, withText = true } = {}) {
  const { art, texts } = PANELS[n](p);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" role="img" aria-label="Panel ${n + 1}">${defs(p)}${art}${withText ? texts.map(textSvg).join('') : ''}</svg>`;
}
export const panelTexts = (n) => PANELS[n]('x').texts;
export const PANEL_SIZE = { w: PW, h: PH };

export const PANEL_ALT = [
  'Panel 1: December 1st. Pochita stares at a calendar with the 1 circled in red.',
  'Panel 2: Pochita, very smug, has built a cake out of bread and jam.',
  'Panel 3: A cake with 1 and 6 candles. Devils press their faces against the window, sniffing.',
  'Panel 4: Pochita revs through the devils. The cake survives. Happy 16th birthday!',
];

// Standalone SVG wrapper for one-off pieces (Pochita on the cover, etc.).
export function scene(inner, vb, p = 's', label = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${label ? ` role="img" aria-label="${label}"` : ' aria-hidden="true"'}>${defs(p)}${inner}</svg>`;
}
