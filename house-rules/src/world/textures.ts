// Surface materials, painted in code. Each knows how many metres one tile of it covers
// (`userData.tile`), so that boxes of any size show it at the same scale.

import * as THREE from 'three';
import { rng, type Ctx } from '../core/engine';
import { makeTexture } from './build';

type Paint = (g: Ctx, w: number, h: number, rand: () => number) => void;

interface SurfaceOptions {
  /** Metres covered by one tile of the texture. */
  tile: readonly [number, number];
  color?: THREE.ColorRepresentation;
  /** How deep the bumps look, using the picture's own light and dark. */
  bump?: number;
  /** How polished it is. Omit for matte. */
  shine?: number;
  gloss?: THREE.ColorRepresentation;
}

export type Surface = THREE.MeshLambertMaterial | THREE.MeshPhongMaterial;

function surface(size: number, seed: number, paint: Paint, o: SurfaceOptions): Surface {
  const map = makeTexture(size, size, (g, w, h) => paint(g, w, h, rng(seed)), { x: 1, y: 1 });
  const common = {
    map,
    color: o.color ?? 0xffffff,
    bumpMap: o.bump ? map : null,
    bumpScale: o.bump ?? 1,
  };
  const material =
    o.shine === undefined
      ? new THREE.MeshLambertMaterial(common)
      : new THREE.MeshPhongMaterial({
          ...common,
          shininess: o.shine,
          specular: new THREE.Color(o.gloss ?? 0x333333),
        });
  material.userData['tile'] = o.tile;
  return material;
}

/** A plane's texture repeats to suit its real size. Returns the same material. */
export function fitPlane<M extends Surface>(material: M, w: number, d: number): M {
  const [tu, tv] = material.userData['tile'] as readonly [number, number];
  material.map?.repeat.set(w / tu, d / tv);
  return material;
}

/** Scatter soft light and dark flecks over what is already painted. */
function mottle(g: Ctx, w: number, h: number, rand: () => number, count: number, a: number): void {
  for (let i = 0; i < count; i++) {
    const v = rand() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${rand() * a})`;
    const s = 1 + Math.floor(rand() * 3);
    g.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), s, s);
  }
}

/** Large faint blotches: damp, wear and old spills. */
function stains(
  g: Ctx,
  w: number,
  h: number,
  rand: () => number,
  count: number,
  rgb: string,
): void {
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = (0.04 + rand() * 0.14) * w;
    const gradient = g.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, `rgba(${rgb},${0.08 + rand() * 0.2})`);
    gradient.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gradient;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

/** Long boards with grain, seams and nail heads. */
function boards(tones: readonly string[], rows: number): Paint {
  return (g, w, h, rand) => {
    const bh = h / rows;
    for (let row = 0; row < rows; row++) {
      const y = row * bh;
      const split = Math.floor(rand() * w);
      for (const [x0, len] of [
        [split, w / 2],
        [split + w / 2, w / 2],
      ] as const) {
        const tone = tones[Math.floor(rand() * tones.length)] ?? '#000';
        for (const x of [x0, x0 - w]) {
          g.fillStyle = tone;
          g.fillRect(x, y, len, bh);
          g.fillStyle = 'rgba(0,0,0,0.55)';
          g.fillRect(x, y, 1, bh);
        }
        for (let i = 0; i < 14; i++) {
          g.fillStyle = rand() < 0.6 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.09)';
          const gx = x0 + rand() * len;
          const gy = y + 1 + Math.floor(rand() * (bh - 2));
          const gw = 6 + rand() * len * 0.4;
          g.fillRect(gx, gy, gw, 1);
          g.fillRect(gx - w, gy, gw, 1);
        }
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect((x0 + 4) % w, y + 3, 2, 2);
        g.fillRect((x0 + 4) % w, y + bh - 5, 2, 2);
      }
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(0, y, w, 1);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(0, y + 1, w, 1);
    }
    mottle(g, w, h, rand, 700, 0.08);
  };
}

export const woodFloor = (color?: number): Surface =>
  surface(128, 21, boards(['#6a4526', '#5c3b20', '#755030', '#64421f'], 8), {
    tile: [2, 2],
    bump: 1.5,
    shine: 26,
    gloss: 0x3a2a18,
    color,
  });

export const planks = (color?: number): Surface =>
  surface(128, 5, boards(['#59412e', '#4a3526', '#634a34'], 5), {
    tile: [1.4, 1.4],
    bump: 2,
    color,
  });

export const furnitureWood = (color?: number): Surface =>
  surface(128, 9, boards(['#8a6238', '#80592f', '#936a3e'], 3), {
    tile: [1.2, 1.2],
    shine: 30,
    gloss: 0x2a2014,
    color,
  });

/** A crate side: a frame, three slats and a brace. */
export function crate(): Surface {
  return surface(
    64,
    14,
    (g, w, h, rand) => {
      boards(['#8a6a3c', '#7d5f34', '#94734a'], 4)(g, w, h, rand);
      g.strokeStyle = '#5a4224';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(8, h - 8);
      g.lineTo(w - 8, 8);
      g.stroke();
      g.fillStyle = '#c0b8a8';
      for (const x of [3, w - 5]) for (const y of [3, h - 5]) g.fillRect(x, y, 2, 2);
    },
    { tile: [0.8, 0.8], bump: 2 },
  );
}

/** Faded striped wallpaper with a small repeating flower. */
export function wallpaper(): Surface {
  return surface(
    128,
    3,
    (g, w, h, rand) => {
      g.fillStyle = '#b39c60';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) {
        g.fillStyle = '#a58f55';
        g.fillRect(x, 0, 12, h);
        g.fillStyle = '#c6b176';
        g.fillRect(x + 13, 0, 1, h);
        g.fillRect(x + 31, 0, 1, h);
      }
      for (let y = 8; y < h; y += 32) {
        for (let x = 22; x < w; x += 32) {
          const yy = y + (((x - 22) / 32) % 2) * 16;
          g.fillStyle = '#7d5a3a';
          g.fillRect(x - 1, yy - 4, 3, 9);
          g.fillRect(x - 4, yy - 1, 9, 3);
          g.fillStyle = '#a8503a';
          g.fillRect(x - 1, yy - 1, 3, 3);
          g.fillStyle = '#6f7a44';
          g.fillRect(x - 3, yy + 6, 2, 3);
          g.fillRect(x + 2, yy + 8, 2, 3);
        }
      }
      stains(g, w, h, rand, 9, '70,45,15');
      mottle(g, w, h, rand, 900, 0.07);
    },
    { tile: [1.6, 1.6] },
  );
}

/** Square tiles with grout. `second` makes a checkerboard. */
export function tiles(
  color: string,
  grout: string,
  size: number,
  second?: string,
  shine = 60,
): Surface {
  return surface(
    128,
    8,
    (g, w, h, rand) => {
      const s = w / 4;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          g.fillStyle = second && (x + y) % 2 === 1 ? second : color;
          g.fillRect(x * s, y * s, s, s);
          g.fillStyle = `rgba(0,0,0,${rand() * 0.1})`;
          g.fillRect(x * s, y * s, s, s);
          g.fillStyle = 'rgba(255,255,255,0.25)';
          g.fillRect(x * s + 2, y * s + 2, s - 4, 1);
          g.fillRect(x * s + 2, y * s + 2, 1, s - 4);
          g.fillStyle = grout;
          g.fillRect(x * s, y * s, s, 2);
          g.fillRect(x * s, y * s, 2, s);
        }
      }
      stains(g, w, h, rand, 5, '40,30,10');
      mottle(g, w, h, rand, 400, 0.08);
    },
    { tile: [size * 4, size * 4], bump: 1.5, shine, gloss: 0x555555 },
  );
}

/** Poured studio floor: blotchy, scuffed and a little polished. */
export function concrete(): Surface {
  return surface(
    256,
    11,
    (g, w, h, rand) => {
      g.fillStyle = '#35343b';
      g.fillRect(0, 0, w, h);
      stains(g, w, h, rand, 60, '0,0,0');
      stains(g, w, h, rand, 30, '150,145,160');
      mottle(g, w, h, rand, 5000, 0.09);
      g.strokeStyle = 'rgba(200,200,210,0.09)';
      for (let i = 0; i < 40; i++) {
        const x = rand() * w;
        const y = rand() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + rand() * 30, y + rand() * 30 - 15, x + rand() * 50 - 25, y + 20);
        g.stroke();
      }
    },
    { tile: [6, 6], bump: 1.2, shine: 22, gloss: 0x26262c },
  );
}

/** Wedges of sound-deadening foam, turned in a checkerboard. */
export function foam(): Surface {
  return surface(
    128,
    4,
    (g, w, h, rand) => {
      const s = w / 4;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          for (let i = 0; i < s; i++) {
            const v = 14 + Math.round(30 * Math.abs(Math.sin((i / s) * Math.PI * 4)));
            g.fillStyle = `rgb(${v},${v - 2},${v + 6})`;
            if ((x + y) % 2 === 0) g.fillRect(x * s + i, y * s, 1, s);
            else g.fillRect(x * s, y * s + i, s, 1);
          }
          g.fillStyle = 'rgba(0,0,0,0.7)';
          g.fillRect(x * s, y * s, s, 1);
          g.fillRect(x * s, y * s, 1, s);
        }
      }
      mottle(g, w, h, rand, 500, 0.1);
    },
    { tile: [2, 2], bump: 3 },
  );
}

/** Painted cinder blocks. */
export function cinderBlock(color: string): Surface {
  return surface(
    128,
    17,
    (g, w, h, rand) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      const bh = h / 4;
      for (let row = 0; row < 4; row++) {
        for (let x = (row % 2) * 32; x < w + 64; x += 64) {
          g.fillStyle = `rgba(0,0,0,${rand() * 0.12})`;
          g.fillRect(x - 64, row * bh, 64, bh);
          g.fillStyle = 'rgba(0,0,0,0.45)';
          g.fillRect((x + w) % w, row * bh, 2, bh);
        }
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(0, row * bh, w, 2);
        g.fillStyle = 'rgba(255,255,255,0.14)';
        g.fillRect(0, row * bh + 2, w, 1);
      }
      mottle(g, w, h, rand, 2200, 0.12);
      stains(g, w, h, rand, 7, '10,15,5');
    },
    { tile: [1.6, 0.8], bump: 3 },
  );
}

/** Woven cloth: upholstery, carpet and padding. */
export function fabric(color: string, size = 0.5, shine?: number): Surface {
  return surface(
    64,
    23,
    (g, w, h, rand) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        for (let x = (y / 2) % 2; x < w; x += 2) {
          g.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.07)';
          g.fillRect(x, y, 1, 2);
        }
      }
      mottle(g, w, h, rand, 160, 0.12);
    },
    { tile: [size, size], bump: 1, shine, gloss: 0x222222 },
  );
}

/** Scratched painted or bare metal. */
export function metal(color: string): Surface {
  return surface(
    64,
    31,
    (g, w, h, rand) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.12)';
        g.fillRect(rand() * w, rand() * h, 1, 4 + rand() * 20);
      }
    },
    { tile: [1, 1], shine: 80, gloss: 0x777777 },
  );
}

/** A whole varnished basketball court, 26 m by 16 m, at 40 pixels to the metre. */
export function court(): THREE.MeshPhongMaterial {
  const M = 40;
  const map = makeTexture(26 * M, 16 * M, (g, w, h) => {
    const rand = rng(41);
    const tones = ['#b98446', '#ad7a3e', '#c28d4e', '#a87538', '#b48042'];
    for (let y = 0; y < h; y += 8) {
      let x = -rand() * 120;
      while (x < w) {
        const len = 50 + rand() * 110;
        g.fillStyle = tones[Math.floor(rand() * tones.length)] ?? '#b98446';
        g.fillRect(x, y, len, 8);
        g.fillStyle = 'rgba(60,30,5,0.45)';
        g.fillRect(x, y, 1, 8);
        g.fillStyle = 'rgba(255,230,190,0.12)';
        g.fillRect(x + 4 + rand() * 20, y + 2 + rand() * 4, len * 0.5, 1);
        x += len;
      }
      g.fillStyle = 'rgba(60,30,5,0.3)';
      g.fillRect(0, y, w, 1);
    }
    const cx = w / 2;
    const cy = h / 2;
    const inset = M * 0.9;
    const half = cx - inset;
    g.fillStyle = 'rgba(130,30,30,0.72)';
    for (const side of [-1, 1]) {
      const edge = cx + side * half;
      g.fillRect(Math.min(edge, edge - side * 5.8 * M), cy - 2.45 * M, 5.8 * M, 4.9 * M);
    }
    g.beginPath();
    g.arc(cx, cy, 1.8 * M, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ece6d6';
    g.lineWidth = 3;
    g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    g.beginPath();
    g.moveTo(cx, inset);
    g.lineTo(cx, h - inset);
    g.stroke();
    for (const r of [1.8 * M, 0.6 * M]) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (const side of [-1, 1]) {
      const edge = cx + side * half;
      g.strokeRect(Math.min(edge, edge - side * 5.8 * M), cy - 2.45 * M, 5.8 * M, 4.9 * M);
      g.beginPath();
      g.arc(edge - side * 5.8 * M, cy, 1.8 * M, -Math.PI / 2, Math.PI / 2, side > 0);
      g.stroke();
      g.beginPath();
      g.arc(edge - side * 1.6 * M, cy, 6.6 * M, -Math.PI / 2, Math.PI / 2, side > 0);
      g.stroke();
    }
    // years of sneakers
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(20,10,5,${rand() * 0.2})`;
      g.lineWidth = 1 + rand() * 2;
      const x = rand() * w;
      const y = rand() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + rand() * 20, y + rand() * 20 - 10, x + rand() * 36 - 18, y + 8);
      g.stroke();
    }
    stains(g, w, h, rand, 30, '30,15,0');
  });
  return new THREE.MeshPhongMaterial({ map, shininess: 55, specular: 0x6a5030 });
}
