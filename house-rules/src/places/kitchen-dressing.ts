// How the kitchen studio looks. All of it is scenery: what can be bumped into, hidden
// behind or picked up is set out in kitchen.ts.

import * as THREE from 'three';
import { rng } from '../core/engine';
import { text } from '../core/font';
import { contactShadow, glowing, lambert, makeTexture, type World } from '../world/build';
import {
  block,
  cable,
  candle,
  dust,
  lightCone,
  picture,
  put,
  rod,
  spotCan,
  truss,
  tube,
} from '../world/decor';
import { fabric, fitPlane, furnitureWood, metal, tiles, woodFloor } from '../world/textures';

type Add = THREE.Object3D;

const chrome = (): THREE.Material => metal('#a8a6b4');
const black = (): THREE.Material => lambert('#141318');
const china = (): THREE.Material =>
  new THREE.MeshPhongMaterial({ color: '#dcd8cc', shininess: 70, specular: 0x555555 });

function sphere(
  parent: Add,
  r: number,
  at: readonly [number, number, number],
  color: string,
): THREE.Mesh {
  return put(parent, new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), lambert(color)), at);
}

/** A dining chair, its back toward `back` along x, or toward -z when `back` is 0. */
export function chair(parent: Add, x: number, z: number, back: number): void {
  const g = put(parent, new THREE.Group(), [x, 0, z]);
  g.rotation.y = back === 0 ? 0 : back > 0 ? -Math.PI / 2 : Math.PI / 2;
  const wood = furnitureWood(0xa87860);
  for (const sx of [-0.2, 0.2]) {
    block(g, [0.055, 0.44, 0.055], [sx, 0.22, 0.2], wood);
    block(g, [0.055, 1.02, 0.055], [sx, 0.51, -0.22], wood);
  }
  block(g, [0.5, 0.06, 0.5], [0, 0.45, 0], wood);
  block(g, [0.42, 0.04, 0.42], [0, 0.49, 0.01], fabric('#7a2a30', 0.3));
  block(g, [0.44, 0.12, 0.04], [0, 0.95, -0.22], wood);
  for (const sx of [-0.1, 0, 0.1]) block(g, [0.035, 0.4, 0.02], [sx, 0.7, -0.22], wood);
}

/** A studio camera on a rolling pedestal. */
export function studioCamera(parent: Add, x: number, z: number, turn: number): void {
  const g = put(parent, new THREE.Group(), [x, 0, z]);
  const shell = metal('#5a5a68');
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + turn;
    const foot: [number, number, number] = [Math.sin(a) * 0.55, 0.08, Math.cos(a) * 0.55];
    rod(g, [0, 0.45, 0], foot, 0.05, black());
    const wheel = tube(g, 0.09, 0.07, foot, black(), 14);
    wheel.rotation.z = Math.PI / 2;
  }
  tube(g, 0.11, 0.7, [0, 0.7, 0], chrome());
  tube(g, 0.2, 0.08, [0, 1.06, 0], black(), 18);
  const head = put(g, new THREE.Group(), [0, 1.38, 0]);
  head.rotation.y = turn;
  block(head, [0.62, 0.56, 1.0], [0, 0, 0], shell);
  block(head, [0.66, 0.08, 1.04], [0, 0.31, 0], black());
  const lens = tube(head, 0.17, 0.4, [0, 0, -0.68], black(), 18);
  lens.rotation.x = Math.PI / 2;
  const hood = tube(head, 0.23, 0.14, [0, 0, -0.9], black(), 18);
  hood.rotation.x = Math.PI / 2;
  put(
    head,
    new THREE.Mesh(
      new THREE.CircleGeometry(0.15, 20),
      new THREE.MeshPhongMaterial({ color: '#101838', shininess: 200, specular: 0xaabbff }),
    ),
    [0, 0, -0.975],
  ).rotation.y = Math.PI;
  block(head, [0.26, 0.2, 0.26], [-0.2, 0.44, 0.3], black());
  put(
    head,
    new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.14), glowing('#2a5a4a')),
    [-0.2, 0.44, 0.435],
  );
  block(head, [0.1, 0.07, 0.06], [0.18, 0.39, -0.46], glowing('#ff3020'));
  for (const side of [-1, 1]) {
    rod(head, [side * 0.2, -0.1, 0.5], [side * 0.34, -0.24, 0.82], 0.022, chrome());
  }
}

function setFloors(world: World): void {
  const checker = fitPlane(tiles('#b8b2a0', '#4a463e', 0.5, '#4a2a2a', 40), 14.7, 6);
  world.plane(0, 0.008, -15.5, 14.7, 6, checker);
  const boardsFloor = fitPlane(woodFloor(0xb09080), 4.6, 7.6);
  world.plane(11.6, 0.008, -9.6, 4.6, 7.6, boardsFloor);
  const rugMaterial = fabric('#5a1c24', 0.6);
  fitPlane(rugMaterial, 3.2, 6);
  world.plane(11.5, 0.016, -9.5, 3.2, 6, rugMaterial);
}

function setWalls(world: World): void {
  const { scene } = world;
  const wainscot = furnitureWood(0x9a7058);
  const trim = furnitureWood(0x6a4a38);
  // back wall, then the two returns
  for (const [w, d, x, z] of [
    [14.7, 0.05, 0, -18.47],
    [0.05, 6, -7.32, -15.5],
    [0.05, 6, 7.32, -15.5],
  ] as const) {
    world.box({ x, z, w, d, h: 0.9, material: wainscot, solid: false });
    world.box({ x, y: 0.9, z, w: w + 0.04, d: d + 0.04, h: 0.06, material: trim, solid: false });
    world.box({ x, y: 3.62, z, w: w + 0.08, d: d + 0.08, h: 0.18, material: trim, solid: false });
  }
  // the backs of the flats are bare timber and braces: it is only a set
  for (const side of [-1, 1]) {
    for (const z of [-17.6, -15.6, -13.6]) {
      rod(scene, [side * 7.66, 3.4, z], [side * 8.9, 0.02, z], 0.045, trim);
      block(scene, [0.5, 0.18, 0.34], [side * 8.8, 0.09, z], lambert('#6a5a3a'));
    }
  }
}

function cabinetFronts(world: World): void {
  const { scene } = world;
  const door = furnitureWood(0xb89070);
  const knob = chrome();
  const front = (x: number, y: number, w: number, h: number, z: number): void => {
    block(scene, [w, h, 0.035], [x, y, z], door);
    block(scene, [w - 0.14, h - 0.14, 0.02], [x, y, z + 0.022], furnitureWood(0x9a7458));
  };
  for (const x of [-2.8, 0, 2.0]) {
    for (const side of [-1, 1]) {
      front(x + side * 0.43, 0.34, 0.78, 0.52, -17.63);
      front(x + side * 0.43, 0.75, 0.78, 0.2, -17.63);
      sphere(scene, 0.035, [x + side * 0.1, 0.45, -17.58], '#d8c890');
      block(scene, [0.22, 0.03, 0.03], [x + side * 0.43, 0.75, -17.58], knob);
    }
  }
  for (const [x, w] of [
    [-3.4, 3.2],
    [3.0, 2.6],
  ] as const) {
    const n = Math.round(w / 0.75);
    for (let i = 0; i < n; i++) {
      const cx = x - w / 2 + (w / n) * (i + 0.5);
      front(cx, 2.4, w / n - 0.05, 0.72, -18.08);
      sphere(scene, 0.03, [cx + (i % 2 ? -0.22 : 0.22), 2.14, -18.04], '#d8c890');
    }
    block(scene, [w + 0.1, 0.07, 0.48], [x, 2.84, -18.28], furnitureWood(0x6a4a38));
  }
}

function appliances(world: World): void {
  const { scene } = world;
  const steel = chrome();
  // stove: splash back, knobs, oven window, burners, pots, and the hood above
  block(scene, [1.44, 0.3, 0.08], [-4.6, 1.1, -18.46], steel);
  for (const dx of [-0.45, -0.15, 0.15, 0.45]) {
    const k = tube(scene, 0.055, 0.06, [-4.6 + dx, 0.84, -17.62], black(), 14);
    k.rotation.x = Math.PI / 2;
  }
  block(scene, [0.7, 0.34, 0.02], [-4.6, 0.38, -17.6], glowing('#2a1206'));
  block(scene, [0.9, 0.04, 0.07], [-4.6, 0.66, -17.56], steel);
  for (const x of [-4.96, -4.24]) {
    const ring = put(scene, new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 6, 24), black()), [
      x,
      0.985,
      -18.1,
    ]);
    ring.rotation.x = Math.PI / 2;
  }
  tube(scene, 0.19, 0.22, [-4.96, 1.1, -18.1], steel, 20);
  tube(scene, 0.2, 0.02, [-4.96, 1.22, -18.1], black(), 20);
  sphere(scene, 0.03, [-4.96, 1.25, -18.1], '#141318');
  tube(scene, 0.17, 0.07, [-4.24, 1.02, -18.1], black(), 20);
  block(scene, [0.03, 0.03, 0.34], [-4.24, 1.04, -17.8], black());
  const hood = put(
    scene,
    new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.95, 0.45, 4), steel),
    [-4.6, 2.05, -18.12],
  );
  hood.rotation.y = Math.PI / 4;
  hood.scale.z = 0.62;
  block(scene, [0.5, 1.5, 0.3], [-4.6, 3.0, -18.34], steel);

  // sink basin and a swan-neck tap
  block(scene, [1.06, 0.015, 0.4], [0, 0.968, -18.14], metal('#4a525a'));
  const neck = put(
    scene,
    new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 20, Math.PI), steel),
    [0, 1.48, -18.23],
  );
  neck.rotation.y = Math.PI / 2;
  for (const dx of [-0.18, 0.18]) tube(scene, 0.04, 0.14, [dx, 1.03, -18.38], steel);
  // drying rack with plates on edge
  for (let i = 0; i < 4; i++) {
    const plate = tube(scene, 0.19, 0.018, [1.25 + i * 0.13, 1.14, -18.15], china(), 24);
    plate.rotation.z = Math.PI / 2 - 0.12;
  }
  block(scene, [0.6, 0.03, 0.42], [1.45, 0.975, -18.15], steel);

  // fridge: door seam, handles, magnets and a child's drawing
  block(scene, [1.02, 0.025, 0.02], [6.5, 1.62, -17.69], black());
  block(scene, [0.05, 0.5, 0.07], [6.12, 2.0, -17.65], steel);
  block(scene, [0.05, 0.7, 0.07], [6.12, 1.2, -17.65], steel);
  const drawing = makeTexture(32, 40, (g) => {
    g.fillStyle = '#efe8d8';
    g.fillRect(0, 0, 32, 40);
    g.strokeStyle = '#3a4a8a';
    g.strokeRect(6.5, 18.5, 14, 12);
    g.fillStyle = '#a83a2a';
    g.fillRect(5, 14, 17, 4);
    g.fillStyle = '#20181c';
    g.fillRect(24, 14, 3, 16);
    g.fillRect(23, 10, 5, 5);
    text('MOM?', 16, 31, '#20181c', { g, align: 'center' });
  });
  picture(scene, 0.34, 0.43, [6.62, 1.24, -17.685], drawing, 0, true);
  for (const [x, y, c] of [
    [6.62, 1.47, '#d8352a'],
    [6.34, 2.1, '#3a8ad8'],
    [6.78, 1.95, '#e8c23a'],
  ] as const) {
    block(scene, [0.06, 0.06, 0.03], [x, y, -17.69], lambert(c));
  }
}

function clutter(world: World): void {
  const { scene } = world;
  const rand = rng(77);
  // hanging pans on a rail
  rod(scene, [-6.6, 2.0, -18.35], [-5.4, 2.0, -18.35], 0.018, chrome());
  [0.2, 0.15, 0.17].forEach((r, i) => {
    const x = -6.4 + i * 0.42;
    block(scene, [0.025, 0.24, 0.025], [x, 1.86, -18.35], black());
    const pan = tube(scene, r, 0.06, [x, 1.74 - r, -18.36], metal(i === 1 ? '#a8603a' : '#55555f'));
    pan.rotation.x = Math.PI / 2;
  });
  // jars along the counter
  for (let i = 0; i < 6; i++) {
    const x = -3.7 + i * 0.3 + rand() * 0.06;
    const h = 0.18 + rand() * 0.16;
    const tint = ['#8a6a3a', '#a8a890', '#8a3a2a', '#5a7a4a'][i % 4] ?? '#888';
    tube(scene, 0.085, h, [x, 0.96 + h / 2, -18.32], lambert(tint));
    tube(scene, 0.09, 0.035, [x, 0.975 + h, -18.32], chrome());
  }
  // knife block and a bread board
  const blockMesh = block(scene, [0.2, 0.28, 0.16], [2.6, 1.08, -18.25], furnitureWood());
  blockMesh.rotation.x = -0.35;
  for (const dx of [-0.05, 0.02])
    block(scene, [0.035, 0.13, 0.04], [2.6 + dx, 1.27, -18.34], black());
  // the clock is stopped
  const face = makeTexture(48, 48, (g) => {
    g.fillStyle = '#2a1c14';
    g.beginPath();
    g.arc(24, 24, 23, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e8e0c8';
    g.beginPath();
    g.arc(24, 24, 20, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#20181c';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.fillRect(23 + Math.sin(a) * 17, 23 - Math.cos(a) * 17, 2, 2);
    }
    g.fillRect(23, 10, 2, 15);
    g.fillRect(23, 23, 11, 3);
  });
  const clock = picture(scene, 0.6, 0.6, [-1.75, 3.15, -18.47], face, 0, true);
  (clock.material as THREE.Material).transparent = true;
  // window frame and curtains
  const frame = furnitureWood(0xd8c8a8);
  for (const [w, h, x, y] of [
    [2.56, 0.09, 0, 2.79],
    [2.7, 0.11, 0, 1.41],
    [0.09, 1.3, -1.24, 2.1],
    [0.09, 1.3, 1.24, 2.1],
  ] as const) {
    block(scene, [w, h, 0.08], [x, y, -18.45], frame);
  }
  const cloth = fabric('#8a2a30', 0.4);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      tube(scene, 0.07, 1.6, [side * (1.3 + i * 0.1), 2.12, -18.4 + (i % 2) * 0.05], cloth, 8);
    }
  }
  rod(scene, [-1.85, 2.95, -18.38], [1.85, 2.95, -18.38], 0.02, chrome());
}

function island(world: World): void {
  const { scene } = world;
  const panel = furnitureWood(0xa07858);
  for (const side of [-1, 1]) block(scene, [0.05, 0.66, 0.92], [side * 1.71, 0.47, -12.6], panel);
  block(scene, [3.44, 0.08, 1.24], [0, 0.04, -12.6], lambert('#2a1c14'));
  // chopping board with what is left of the vegetables
  block(scene, [0.62, 0.04, 0.42], [-1.15, 1.03, -12.55], furnitureWood(0xd0a878));
  for (let i = 0; i < 5; i++) {
    const slice = tube(
      scene,
      0.055,
      0.025,
      [-1.34 + i * 0.075, 1.065, -12.5],
      lambert('#d8762a'),
      14,
    );
    slice.rotation.z = 0.3;
  }
  sphere(scene, 0.09, [-0.95, 1.14, -12.66], '#b83228');
  sphere(scene, 0.08, [-0.78, 1.09, -12.45], '#b83228');
  const bowl = put(
    scene,
    new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshPhongMaterial({ color: '#4a6a9a', side: THREE.DoubleSide, shininess: 80 }),
    ),
    [1.15, 1.27, -12.6],
  );
  bowl.userData['noCast'] = true;
  for (const [dx, dy, dz] of [
    [-0.07, 0, 0.02],
    [0.08, 0.01, -0.05],
    [0.01, 0.08, 0.03],
  ] as const) {
    sphere(scene, 0.085, [1.15 + dx, 1.15 + dy, -12.6 + dz], '#e8c23a');
  }
  const rim = put(
    scene,
    new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.02, 6, 32), chrome()),
    [0, 1.02, -12.6],
  );
  rim.rotation.x = Math.PI / 2;
}

function dinner(world: World): void {
  const { scene } = world;
  const porcelain = china();
  for (const x of [10.85, 12.15]) {
    for (const z of [-11.2, -9.5, -7.8]) {
      tube(scene, 0.21, 0.015, [x, 0.858, z], porcelain, 28);
      tube(scene, 0.13, 0.008, [x, 0.869, z], lambert('#bcb4a4'), 28);
      block(scene, [0.025, 0.008, 0.28], [x, 0.855, z - 0.29], chrome());
      block(scene, [0.025, 0.008, 0.28], [x, 0.855, z + 0.29], chrome());
      const inward = x < 11.5 ? 0.24 : -0.24;
      tube(scene, 0.045, 0.14, [x + inward, 0.93, z + 0.22], lambert('#7a2430'), 12);
    }
  }
  // the roast, and candles that somebody keeps lit
  tube(scene, 0.34, 0.03, [11.5, 0.865, -9.5], chrome(), 28);
  const roast = sphere(scene, 0.2, [11.5, 0.99, -9.5], '#8a4a22');
  roast.scale.set(1.25, 0.72, 1);
  for (const side of [-1, 1]) {
    const leg = tube(scene, 0.045, 0.2, [11.5 + side * 0.14, 1.07, -9.34], lambert('#7a3e1c'), 8);
    leg.rotation.set(0.9, 0, side * 0.5);
    sphere(scene, 0.035, [11.5 + side * 0.19, 1.13, -9.27], '#e8dcc0');
  }
  for (const z of [-10.9, -10.2, -8.8, -8.1]) candle(scene, [11.5, 0.85, z]);
  // a frame round the family portrait
  const gilt = metal('#a8843a');
  for (const [h, d, y, z] of [
    [0.12, 2.64, 3.11, -9.5],
    [0.12, 2.64, 1.29, -9.5],
    [1.8, 0.12, 2.2, -10.76],
    [1.8, 0.12, 2.2, -8.24],
  ] as const) {
    block(scene, [0.09, h, d], [14.83, y, z], gilt);
  }
}

function propRoom(world: World): void {
  const { scene } = world;
  const rand = rng(31);
  const card = lambert('#8a7050');
  const tape = lambert('#c0a878');
  for (const y of [1.6, 2.4]) {
    block(scene, [3.0, 0.06, 0.4], [-11.6, y, -11.78], furnitureWood(0x7a5a48));
    for (let x = -12.9; x < -10.3; x += 0.55) {
      const h = 0.22 + rand() * 0.34;
      block(scene, [0.4, h, 0.32], [x, y + 0.03 + h / 2, -11.78], card);
      block(scene, [0.07, h + 0.005, 0.325], [x, y + 0.03 + h / 2, -11.78], tape);
    }
  }
  // cabinet doors, so the tall one reads as a cupboard
  for (const dz of [-0.35, 0.35]) {
    block(scene, [0.03, 1.8, 0.62], [-13.98, 1.0, -10.4 + dz], furnitureWood(0x8a6a58));
    sphere(scene, 0.035, [-13.94, 1.0, -10.4 + dz * 0.2], '#d8c890');
  }
  // a rail of costumes
  rod(scene, [-11.9, 2.1, -6.4], [-10.2, 2.1, -6.4], 0.025, chrome());
  ['#5a2a4a', '#2a4a5a', '#8a8070', '#5a1a1a', '#3a3a2a'].forEach((c, i) => {
    const coat = put(
      scene,
      new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.26, 1.2, 10), fabric(c, 0.4)),
      [-11.7 + i * 0.34, 1.45, -6.4],
    );
    coat.scale.x = 0.55;
  });
  // one bare bulb
  rod(scene, [-12.1, 3.6, -9], [-12.1, 2.95, -9], 0.01, black());
  sphere(scene, 0.07, [-12.1, 2.9, -9], '#000').material = glowing('#ffe8b0');
}

function rigging(world: World): void {
  const { scene } = world;
  const iron = lambert('#2a2934');
  for (const x of [-12, -6, 0, 6, 12]) truss(scene, [x, 7.7, -18.8], [x, 7.7, 18.8], 0.45, iron);
  for (const z of [-16, -10, -2, 8, 15]) truss(scene, [-14.8, 7.4, z], [14.8, 7.4, z], 0.32, iron);
  for (const [x, z, tx, tz, colour, cone] of [
    [-6, -16, -4.6, -18, '#ffe9b8', 0.07],
    [-2, -16, -1.5, -17, '#ffe9b8', 0.09],
    [2, -16, 1.5, -17, '#ffe9b8', 0.09],
    [6, -16, 6, -18, '#ffe9b8', 0],
    [-4, -10, -0.8, -13, '#ffd8a0', 0.1],
    [4, -10, 0.8, -13, '#ffd8a0', 0.1],
    [11, -10, 11.5, -9.5, '#ffc890', 0.12],
    [-3, 12, -5, 16, '#a8b8ff', 0.1],
    [10, 4, 13.5, 4, '#7a8ac8', 0],
    [-10, 4, -13.5, 4, '#7a8ac8', 0],
  ] as const) {
    const can = spotCan(scene, [x, 6.4, z], [tx, 0.5, tz], colour);
    can.traverse((part) => (part.userData['noCast'] = true));
    rod(scene, [x, 6.8, z], [x, 7.4, z], 0.02, iron);
    if (cone > 0) lightCone(scene, [x, 6.35, z], [tx, 0, tz], 1.7, colour, cone);
  }
}

function studioFloorThings(world: World): void {
  const { scene } = world;
  const lead = lambert('#101016');
  cable(
    scene,
    [
      [-6.8, 0.6, -8.5],
      [-5.8, 0.04, -7],
      [-6.4, 0.04, -2],
      [-4.6, 0.04, 4],
      [-5.6, 0.04, 11],
      [-9, 0.04, 15],
      [-14.9, 0.04, 16],
    ],
    0.035,
    lead,
  );
  cable(
    scene,
    [
      [6.6, 0.6, -4.2],
      [7.8, 0.04, -2.4],
      [6.2, 0.04, 2],
      [8.4, 0.04, 8],
      [12.6, 0.04, 13.4],
    ],
    0.035,
    lead,
  );
  cable(
    scene,
    [
      [-1.6, 0.5, 2.5],
      [-0.4, 0.04, 4.6],
      [-2.6, 0.04, 8],
      [-0.8, 0.04, 14],
      [2, 0.04, 18.9],
    ],
    0.03,
    lead,
  );
  // flight cases shoved against the walls
  const shell = metal('#3a3a48');
  const edge = chrome();
  for (const [x, y, z, w, h, d] of [
    [8.5, 0, 17.8, 1.8, 0.9, 1.0],
    [8.9, 0.9, 17.9, 1.1, 0.6, 0.8],
    [10.8, 0, 18.1, 1.0, 1.3, 0.8],
  ] as const) {
    world.box({ x, y, z, w, h, d, material: shell, bevel: 0.05, shadow: y === 0, solid: false });
    for (const dy of [0.04, h - 0.04])
      block(scene, [w + 0.02, 0.05, d + 0.02], [x, y + dy, z], edge);
  }
  // the radio's face
  for (let i = 0; i < 5; i++)
    block(scene, [0.022, 0.18, 0.01], [-10.74 + i * 0.045, 0.94, 3.11], black());
  const dial = tube(scene, 0.045, 0.02, [-10.46, 0.95, 3.11], chrome(), 14);
  dial.rotation.x = Math.PI / 2;
  rod(scene, [-10.42, 1.08, 3.0], [-10.2, 1.7, 3.0], 0.008, chrome());

  // braces behind the lone flat
  for (const dx of [-0.9, 0.9]) {
    rod(scene, [4.5 + dx, 1.6, 5.8], [4.5 + dx, 0.03, 5.0], 0.035, furnitureWood(0x8a6a48));
    block(scene, [0.3, 0.14, 0.24], [4.5 + dx, 0.07, 5.05], lambert('#4a4030'));
  }
}

function audienceSeats(world: World): void {
  const { scene } = world;
  const velvet = fabric('#4a1822', 0.4);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      for (const [sx, top] of [
        [13.55, 0.5],
        [14.7, 1.0],
      ] as const) {
        const z = -2 + i * 1.7;
        block(scene, [0.1, 0.8, 0.68], [side * sx, top + 0.4, z], velvet);
        block(scene, [0.5, 0.05, 0.06], [side * (sx - 0.3), top + 0.36, z - 0.4], black());
      }
    }
    rod(scene, [side * 12.55, 0.95, -2.6], [side * 12.55, 0.95, 11.6], 0.03, chrome());
    for (let z = -2.6; z <= 11.6; z += 2.84)
      rod(scene, [side * 12.55, 0, z], [side * 12.55, 0.95, z], 0.025, chrome());
  }
}

export function dressKitchen(world: World): void {
  const { scene } = world;
  setFloors(world);
  setWalls(world);
  cabinetFronts(world);
  appliances(world);
  clutter(world);
  island(world);
  dinner(world);
  propRoom(world);
  rigging(world);
  studioFloorThings(world);
  audienceSeats(world);
  dust(scene, [28, 6, 36], 1400, '#c8b890', 4);
  const under = contactShadow(1.5, 4.4, 0.5);
  under.position.set(11.5, 0.02, -9.5);
  scene.add(under);
}
