// How the gymnasium looks. All of it is scenery.

import * as THREE from 'three';
import { text } from '../core/font';
import { glowing, lambert, type World } from '../world/build';
import { block, dust, lightCone, picture, poster, put, rod, truss, tube } from '../world/decor';
import { fabric, furnitureWood, metal } from '../world/textures';

/** Moonlight through dirty glass. */
function windowPane(): THREE.CanvasTexture {
  return poster(64, 36, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#16244a');
    sky.addColorStop(1, '#3a4c78');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#05070f';
    for (let x = 0; x < w; x += 5) g.fillRect(x, h - 5 - ((x * 7) % 9), 5, 14);
    g.fillStyle = '#10141c';
    for (let x = 0; x <= w; x += 16) g.fillRect(x - 1, 0, 2, h);
    g.fillRect(0, h / 2 - 1, w, 2);
  });
}

function banner(top: string, bottom: string, color: string): THREE.CanvasTexture {
  return poster(48, 64, (g, w, h) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, 0);
    g.lineTo(w, h - 14);
    g.lineTo(w / 2, h);
    g.lineTo(0, h - 14);
    g.fill();
    g.strokeStyle = '#d8b848';
    g.lineWidth = 2;
    g.strokeRect(3, 3, w - 6, h - 20);
    text(top, w / 2, 10, '#f0e4c0', { g, align: 'center' });
    text(bottom, w / 2, 24, '#f0e4c0', { g, align: 'center' });
    text('CHAMPS', w / 2, 38, '#d8b848', { g, align: 'center' });
  });
}

export function dressGym(world: World, halfX: number, halfZ: number): void {
  const { scene } = world;
  const steel = metal('#55555f');
  const chrome = metal('#a0a0ac');
  const wood = furnitureWood(0x9a7058);

  // roof girders
  for (const x of [-12, -6, 0, 6, 12])
    truss(scene, [x, 7.45, -halfZ], [x, 7.45, halfZ], 0.6, steel);
  for (const z of [-4.5, 0, 4.5]) truss(scene, [-halfX, 7.45, z], [halfX, 7.45, z], 0.3, steel);
  // lamp shades with wire cages
  for (const x of [-9, -3, 3, 9]) {
    for (const z of [-3, 3]) {
      block(scene, [2.36, 0.1, 0.66], [x, 7.42, z], lambert('#24262c'));
      for (let dx = -1; dx <= 1; dx += 0.4)
        block(scene, [0.02, 0.02, 0.6], [x + dx, 7.16, z], chrome);
    }
  }

  // windows, their frames, and the moonlight they let in
  const glass = windowPane();
  for (const x of [-8, -2.7, 2.7, 8]) {
    picture(scene, 2.2, 1.2, [x, 5.6, -halfZ + 0.03], glass);
    block(scene, [2.44, 0.1, 0.16], [x, 4.95, -halfZ + 0.08], lambert('#8a9090'));
    block(scene, [2.36, 0.08, 0.08], [x, 6.25, -halfZ + 0.04], lambert('#6a7070'));
    lightCone(scene, [x, 5.6, -halfZ + 0.3], [x + 1.2, 0, -halfZ + 5], 1.5, '#7a98e0', 0.06);
  }

  // crash mats along the walls, in school colours
  const pad = fabric('#2a3c78', 0.6, 18);
  const gold = fabric('#a88828', 0.6, 18);
  for (let x = -halfX + 0.75; x < halfX; x += 1.5) {
    const m = Math.round(x) % 4 === 0 ? gold : pad;
    world.box({
      x,
      y: 0.1,
      z: -halfZ + 0.09,
      w: 1.44,
      h: 1.8,
      d: 0.16,
      material: m,
      solid: false,
      bevel: 0.05,
    });
  }
  for (const side of [-1, 1]) {
    for (let z = -halfZ + 0.75; z < halfZ - 3.5; z += 1.5) {
      // leave room for the way out, and for the doors opposite
      if (Math.abs(z) < 2 || (side > 0 && Math.abs(z + 4.8) < 2)) continue;
      world.box({
        x: side * (halfX - 0.09),
        y: 0.1,
        z,
        w: 0.16,
        h: 1.8,
        d: 1.44,
        material: pad,
        solid: false,
        bevel: 0.05,
      });
    }
    // painted stripe
    block(scene, [0.02, 0.24, halfZ * 2], [side * (halfX - 0.01), 3.7, 0], lambert('#a88828'));
  }
  block(scene, [halfX * 2, 0.24, 0.02], [0, 3.7, -halfZ + 0.01], lambert('#a88828'));

  // seats on the bleacher steps, with an aisle up the middle
  const seat = furnitureWood(0xc09070);
  for (let i = 0; i < 5; i++) {
    const front = 4.6 + 0.75 * i;
    const top = 0.4 * (i + 1);
    for (const side of [-1, 1]) {
      block(scene, [9.2, 0.06, 0.34], [side * 5.35, top + 0.03, front + 0.4], seat);
      block(scene, [9.2, 0.05, 0.04], [side * 5.35, top - 0.2, front - 0.02], steel);
    }
    block(scene, [1.4, 0.012, 0.75], [0, top + 0.007, front + 0.37], lambert('#2a2a30'));
    block(scene, [1.4, 0.03, 0.05], [0, top + 0.01, front + 0.02], lambert('#c8a828'));
  }
  for (const x of [-10, -0.72, 0.72, 10]) {
    rod(scene, [x, 0.4, 4.62], [x, 1.3, 4.62], 0.03, chrome);
    rod(scene, [x, 2.0, 7.65], [x, 2.9, 7.65], 0.03, chrome);
    rod(scene, [x, 1.3, 4.62], [x, 2.9, 7.65], 0.03, chrome);
  }

  // nets and backboard markings
  for (const side of [-1, 1]) {
    const cord = lambert('#c8c4bc');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const b = a + Math.PI / 6;
      const cx = side * 12.1;
      const at = (angle: number, r: number, y: number): [number, number, number] => [
        cx + Math.cos(angle) * r,
        y,
        Math.sin(angle) * r,
      ];
      for (const to of [b, a - Math.PI / 6]) {
        const string = rod(scene, at(a, 0.22, 2.9), at(to, 0.13, 2.5), 0.006, cord);
        string.userData['noCast'] = true;
      }
    }
    const x = side * 12.4;
    for (const [h, d, y, z] of [
      [0.04, 0.62, 3.35, 0],
      [0.04, 0.62, 2.93, 0],
      [0.46, 0.04, 3.14, -0.3],
      [0.46, 0.04, 3.14, 0.3],
    ] as const) {
      block(scene, [0.012, h, d], [x, y, z], lambert('#c84a22'));
    }
    block(scene, [0.3, 0.07, 0.09], [side * 12.32, 2.9, 0], lambert('#c84a22'));
  }

  // the scoreboard's case
  block(scene, [3.24, 0.12, 0.14], [0, 5.76, -halfZ + 0.07], steel);
  block(scene, [3.24, 0.12, 0.14], [0, 4.24, -halfZ + 0.07], steel);
  for (const x of [-1.56, 1.56]) block(scene, [0.12, 1.4, 0.14], [x, 5, -halfZ + 0.07], steel);
  for (const [x, c] of [
    [-1.2, '#ff3020'],
    [1.2, '#3a1008'],
  ] as const) {
    put(scene, new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glowing(c)), [
      x,
      5.9,
      -halfZ + 0.12,
    ]);
  }

  // banners from better years
  (
    [
      ['STATE', '1986', '#6a1a22'],
      ['COUNTY', '1991', '#1a2a5a'],
      ['REGION', '1994', '#6a1a22'],
    ] as const
  ).forEach(([top, year, color], i) => {
    const z = -5 + i * 3.2;
    const cloth = picture(
      scene,
      1.2,
      1.6,
      [-halfX + 0.04, 5.1, z],
      banner(top, year, color),
      Math.PI / 2,
      true,
    );
    (cloth.material as THREE.Material).transparent = true;
  });

  // double doors that are chained shut
  for (const dz of [-0.62, 0.62]) {
    block(scene, [0.1, 2.6, 1.18], [halfX - 0.05, 1.3, -4.8 + dz], metal('#5a2a2a'));
    block(scene, [0.04, 0.6, 0.4], [halfX - 0.11, 1.8, -4.8 + dz], glowing('#05070c'));
    block(scene, [0.06, 0.06, 0.8], [halfX - 0.14, 1.1, -4.8 + dz], chrome);
  }
  for (let i = 0; i < 9; i++) {
    const link = put(scene, new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 6, 12), chrome), [
      halfX - 0.2,
      1.08 - Math.sin((i / 8) * Math.PI) * 0.16,
      -5.2 + i * 0.1,
    ]);
    link.rotation.y = i % 2 ? Math.PI / 2 : 0;
  }
  const exitSign = poster(40, 14, (g) => {
    g.fillStyle = '#06200c';
    g.fillRect(0, 0, 40, 14);
    text('EXIT', 20, 3, '#5dff7a', { g, align: 'center' });
  });
  picture(scene, 0.8, 0.28, [halfX - 0.04, 2.95, -4.8], exitSign, -Math.PI / 2);

  // a bench, a ball rack with nothing in it, and a climbing rope
  block(scene, [3, 0.07, 0.4], [-6, 0.48, -halfZ + 0.55], wood);
  for (const x of [-7.3, -4.7]) block(scene, [0.08, 0.46, 0.36], [x, 0.23, -halfZ + 0.55], steel);
  for (const y of [0.35, 0.85]) {
    for (const dz of [-0.2, 0.2])
      rod(scene, [5, y, -halfZ + 0.55 + dz], [7, y, -halfZ + 0.55 + dz], 0.02, chrome);
  }
  for (const x of [5, 7]) {
    for (const dz of [-0.2, 0.2])
      rod(scene, [x, 0, -halfZ + 0.55 + dz], [x, 0.95, -halfZ + 0.55 + dz], 0.025, chrome);
  }
  rod(scene, [9.6, 7.3, -5.4], [9.6, 1.2, -5.4], 0.035, fabric('#9a8050', 0.2));
  tube(scene, 0.09, 0.22, [9.6, 1.12, -5.4], fabric('#8a7040', 0.2));

  dust(scene, [24, 6, 15], 400, '#d8d0b0', 9);
}
