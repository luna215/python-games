// Channel 4: a cooking show, filmed in a big dark studio. The woman hums while she works, moving
// between the sink, the stove and the dining set. When the humming stops she freezes, turns round,
// and anything that moves is seen.
//
// The puzzle is a chain. The brass key on the dining table opens the prop room. A coat hanger in
// there hooks a fuse down off a high cabinet. A screwdriver waits on top of the fridge, up the
// crates. The screwdriver opens the breaker panel and the fuse powers the studio, which lights the
// monitors with a code. The code opens the cover on the counter, and under it is a knife. The panel
// is loud, so she hears it. A radio across the studio pulls her away for a while. Taking the knife
// is a very bad idea.

import * as THREE from 'three';
import { hush, setDread, sfx } from '../core/audio';
import { H, W, clamp, createLayer, irand, type Ctx } from '../core/engine';
import { text } from '../core/font';
import { drect, rect, staticRect } from '../core/gfx';
import {
  createItem,
  createPortalTV,
  createSpectator,
  createWoman,
  staticMaterial,
  tickStatic,
} from '../world/actors';
import { World, glowSprite, glowing, grain, lambert, makeTexture, textured } from '../world/build';
import { lineBlocked, type Aabb } from '../world/physics';
import type { Place, PlaceDef, PlaceHost } from './types';

type Mood = 'washing' | 'listening' | 'watching' | 'away';

interface Stop {
  x: number;
  z: number;
  /** A point she faces while she works here. Walking-through stops have none. */
  look?: { x: number; z: number };
  dwell: number;
}

const HALF_X = 15;
const HALF_Z = 19;
const LISTEN_FRAMES = 70;
const GRACE_FRAMES = 14;
const WALK = 1.3;
const HURRY = 2.7;
const CHASE_SPEED = 3.9;
const CHASE_DELAY = 55;
const CATCH = 1.0;
const INSPECT_FRAMES = 420;
const RADIO_COOLDOWN = 1500;

type Gear = 'key' | 'hanger' | 'fuse' | 'screwdriver';

const GEAR_COLORS: Readonly<Record<Gear, string>> = {
  key: '#e8b84a',
  hanger: '#c8ccd8',
  fuse: '#ffd23a',
  screwdriver: '#d8352a',
};
const GEAR_NAMES: Readonly<Record<Gear, string>> = {
  key: 'PROP ROOM KEY',
  hanger: 'COAT HANGER',
  fuse: 'FUSE',
  screwdriver: 'SCREWDRIVER',
};
const HANGER_HOME = new THREE.Vector3(-12.8, 1.0, -10.4);
const FUSE_HOME = new THREE.Vector3(-14.4, 2.15, -10.4);
const FUSE_DROPPED = new THREE.Vector3(-13.6, 0.15, -9.2);
const SCREWDRIVER_HOME = new THREE.Vector3(6.5, 2.5, -18.0);
const PANEL = { x: -7.3, y: 1.5, z: -14.5 };
const MONITOR = { x: 12.03, y: 3.5, z: 14 };
const DIAL_X = [-1.0, 0, 1.0];
const ISLAND = { x: 0, z: -12.6 };
const EXIT_TV = { x: -5.5, z: 18.4 };
const RADIO = { x: -10.6, z: 3 };
const SINK = { x: 0, z: -17.0, look: { x: 0, z: -30 } };
const STOVE = { x: -4.6, z: -17.0, look: { x: -4.6, z: -30 } };
const TABLE_END = { x: 11.5, z: -6.6, look: { x: 11.5, z: -30 } };
const ROUTE: readonly Stop[] = [
  { ...SINK, dwell: 420 },
  { ...STOVE, dwell: 360 },
  { ...SINK, dwell: 240 },
  { x: 8.0, z: -14.0, dwell: 0 },
  { x: 8.6, z: -7.4, dwell: 0 },
  { ...TABLE_END, dwell: 420 },
  { x: 8.6, z: -7.4, dwell: 0 },
  { x: 8.0, z: -14.0, dwell: 0 },
];

function paintedWindow(): THREE.CanvasTexture {
  return makeTexture(48, 24, (g, w, h) => {
    g.fillStyle = '#0a1230';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8e4c8';
    g.fillRect(34, 4, 5, 5);
    g.fillStyle = '#10162e';
    g.fillRect(31, 4, 3, 5);
    g.fillStyle = '#05060f';
    for (const [x, hh] of [
      [2, 7],
      [10, 10],
      [18, 6],
      [24, 9],
    ] as const) {
      g.fillRect(x, h - hh, 7, hh);
      g.fillStyle = '#e8c24a';
      g.fillRect(x + 2, h - hh + 2, 1, 1);
      g.fillStyle = '#05060f';
    }
    g.fillStyle = '#05060f';
    g.fillRect(22, 0, 1, h);
    g.fillRect(0, 11, w, 1);
  });
}

function portrait(): THREE.CanvasTexture {
  return makeTexture(40, 28, (g, w, h) => {
    g.fillStyle = '#3a2a1c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9b48a';
    g.fillRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#1a1612';
    for (const [x, y, ww, hh] of [
      [8, 8, 7, 14],
      [18, 6, 8, 16],
      [29, 10, 6, 12],
    ] as const) {
      g.fillRect(x, y + 6, ww, hh);
      g.fillRect(x + 1, y, ww - 2, 7);
    }
    g.fillStyle = '#e8e4d8';
    for (const x of [10, 13, 21, 24, 30, 33]) g.fillRect(x, 10, 1, 1);
  });
}

function create(host: PlaceHost): Place {
  const world = new World(0x040306, 14, 46);
  const { scene } = world;
  const { player } = host;

  scene.add(new THREE.AmbientLight(0x5a4a68, 2.8));
  const keyLight = new THREE.PointLight(0xffe0a8, 95, 26, 1.3);
  keyLight.position.set(0, 6, -14);
  scene.add(keyLight);
  const sideLight = new THREE.PointLight(0xffd8a0, 40, 16, 1.3);
  sideLight.position.set(-7, 3.5, -10);
  scene.add(sideLight);
  const diningLight = new THREE.PointLight(0xffc890, 55, 14, 1.3);
  diningLight.position.set(11.5, 4, -9.5);
  scene.add(diningLight);
  const closetLight = new THREE.PointLight(0xffe0b0, 26, 8, 1.4);
  closetLight.position.set(-12, 2.8, -9);
  scene.add(closetLight);
  const foyerLight = new THREE.PointLight(0x7a8ab8, 70, 20, 1.3);
  foyerLight.position.set(-3, 5, 14);
  scene.add(foyerLight);
  const alarm = new THREE.PointLight(0xff2010, 0, 30, 1.2);
  alarm.position.set(0, 5, -8);
  scene.add(alarm);

  // the studio floor, ceiling and walls
  const floorTexture = makeTexture(32, 32, grain('#1c1b20', ['#25242a', '#141318'], 11, 0.3), {
    x: 10,
    y: 12,
  });
  world.plane(0, 0, 0, HALF_X * 2, HALF_Z * 2, textured(floorTexture));
  world.plane(0, 8, 0, HALF_X * 2, HALF_Z * 2, glowing('#030204'), 'down');
  world.walls(HALF_X, HALF_Z, 8, lambert('#09080b'));
  const tape = lambert('#5a5a6a');
  for (const [x, z, w, d] of [
    [-3, 8, 0.08, 6],
    [4, 10, 5, 0.08],
    [-6, -4, 0.08, 4],
    [0, -9, 8, 0.08],
    [9, 2, 0.08, 7],
    [-2, 0, 0.5, 0.08],
    [-2, 0, 0.08, 0.5],
    [6, -1, 0.5, 0.08],
    [6, -1, 0.08, 0.5],
  ] as const) {
    world.box({ x, z, w, h: 0.02, d, material: tape, solid: false });
  }
  const cable = lambert('#0c0c10');
  for (const [x, z, w, d] of [
    [-4, 5, 0.12, 22],
    [-4, -6, 9, 0.12],
    [5, 6, 0.12, 14],
    [7, -1, 3.4, 0.12],
    [-9, 10, 5, 0.12],
  ] as const) {
    world.box({ x, z, w, h: 0.05, d, material: cable, solid: false });
  }

  // lighting rig: bars across the ceiling, with lamps pointing down at the sets
  for (const x of [-12, -8, -4, 0, 4, 8, 12]) {
    world.box({
      x,
      y: 7.4,
      z: 0,
      w: 0.2,
      h: 0.2,
      d: 38,
      material: lambert('#15141a'),
      solid: false,
    });
  }
  for (const z of [-16, -10, -4, 2, 8, 14]) {
    world.box({
      x: 0,
      y: 7.2,
      z,
      w: 30,
      h: 0.14,
      d: 0.2,
      material: lambert('#15141a'),
      solid: false,
    });
  }
  for (const [x, z] of [
    [-6, -16],
    [-2, -16],
    [2, -16],
    [6, -16],
    [-4, -10],
    [4, -10],
    [11, -10],
    [-12, -9],
    [-3, 12],
  ] as const) {
    const lamp = world.box({
      x,
      y: 6.5,
      z,
      w: 0.5,
      h: 0.5,
      d: 0.5,
      material: glowing('#ffe9b8'),
      solid: false,
    });
    lamp.rotation.x = 0.3;
    const halo = glowSprite('#ffe9b8', 1.6);
    halo.position.set(x, 6.3, z);
    scene.add(halo);
  }

  // ── the kitchen set ──
  const wallTexture = makeTexture(32, 32, grain('#b9a266', ['#c7b274', '#a89258'], 3, 0.22), {
    x: 5,
    y: 1,
  });
  const wallPaper = textured(wallTexture);
  world.box({ x: 0, z: -18.65, w: 15.2, h: 3.8, d: 0.3, material: wallPaper });
  world.box({ x: -7.5, z: -15.6, w: 0.3, h: 3.8, d: 6.4, material: wallPaper });
  world.box({ x: 7.5, z: -15.6, w: 0.3, h: 3.8, d: 6.4, material: wallPaper });
  const tileTexture = makeTexture(
    16,
    16,
    (g) => {
      g.fillStyle = '#cfd6cf';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#8a948a';
      g.fillRect(0, 0, 16, 1);
      g.fillRect(0, 0, 1, 16);
    },
    { x: 14, y: 1 },
  );
  world.box({
    x: 0,
    y: 0.9,
    z: -18.45,
    w: 14.8,
    h: 0.9,
    d: 0.06,
    material: textured(tileTexture),
    solid: false,
  });
  const cabinet = lambert('#6b4a2c');
  const top = lambert('#d8d0c0');
  world.box({ x: STOVE.x, z: -18.1, w: 1.4, h: 0.95, d: 0.9, material: lambert('#2a2a30') });
  for (const b of [0.18, -0.18]) {
    world.box({
      x: STOVE.x + b * 2,
      y: 0.95,
      z: -18.1,
      w: 0.4,
      h: 0.03,
      d: 0.4,
      material: glowing('#3a3a44'),
      solid: false,
    });
  }
  world.box({ x: -2.8, z: -18.1, w: 1.8, h: 0.9, d: 0.9, material: cabinet });
  world.box({ x: 0, z: -18.1, w: 1.8, h: 0.9, d: 0.9, material: cabinet });
  world.box({ x: 2.0, z: -18.1, w: 1.8, h: 0.9, d: 0.9, material: cabinet });
  world.box({ x: -0.4, y: 0.9, z: -18.1, w: 7.6, h: 0.06, d: 0.94, material: top, solid: false });
  world.box({
    x: 0,
    y: 0.92,
    z: -18.15,
    w: 1.2,
    h: 0.04,
    d: 0.5,
    material: glowing('#4a525a'),
    solid: false,
  });
  world.box({
    x: 0,
    y: 1.0,
    z: -18.4,
    w: 0.06,
    h: 0.5,
    d: 0.06,
    material: lambert('#b9bccb'),
    solid: false,
  });
  world.box({ x: -3.4, y: 2.0, z: -18.3, w: 3.2, h: 0.8, d: 0.4, material: cabinet, solid: false });
  world.box({ x: 3.0, y: 2.0, z: -18.3, w: 2.6, h: 0.8, d: 0.4, material: cabinet, solid: false });
  const window = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.3),
    new THREE.MeshBasicMaterial({ map: paintedWindow() }),
  );
  window.position.set(0, 2.1, -18.48);
  scene.add(window);

  // fridge, with crates to climb up to the top of it
  world.box({ x: 6.5, z: -18.1, w: 1.0, h: 2.4, d: 0.8, material: lambert('#e8e4dc') });
  const wood = lambert('#8a6a3c');
  world.box({ x: 3.4, z: -18.0, w: 0.8, h: 0.5, d: 0.8, material: wood });
  world.box({ x: 4.3, z: -18.0, w: 0.8, h: 1.1, d: 0.8, material: wood });
  world.box({ x: 5.2, z: -18.0, w: 0.8, h: 1.7, d: 0.8, material: wood });
  world.box({
    x: 6.5,
    y: 0.9,
    z: -17.69,
    w: 0.9,
    h: 0.03,
    d: 0.02,
    material: lambert('#8a867e'),
    solid: false,
  });
  world.box({
    x: STOVE.x,
    y: 0.02,
    z: -17.64,
    w: 1.2,
    h: 0.7,
    d: 0.05,
    material: lambert('#3a3a42'),
    solid: false,
  });

  // the counter where the dish is made
  world.box({ x: ISLAND.x, z: ISLAND.z, w: 3.4, h: 0.95, d: 1.2, material: lambert('#8a6a42') });
  world.box({
    x: ISLAND.x,
    y: 0.95,
    z: ISLAND.z,
    w: 3.5,
    h: 0.06,
    d: 1.3,
    material: lambert('#c9b48a'),
    solid: false,
  });

  // a boom mic hanging over the set
  const boom = world.box({
    x: -2.2,
    y: 4.3,
    z: -14.5,
    w: 0.05,
    h: 0.05,
    d: 4.0,
    material: lambert('#1a1a20'),
    solid: false,
  });
  boom.rotation.x = 0.12;
  world.box({
    x: -2.2,
    y: 4.0,
    z: -12.5,
    w: 0.14,
    h: 0.14,
    d: 0.4,
    material: lambert('#3a3a40'),
    solid: false,
  });

  // ── the dining set ──
  const clothTexture = makeTexture(
    8,
    8,
    (g) => {
      g.fillStyle = '#d8d0c0';
      g.fillRect(0, 0, 8, 8);
      g.fillStyle = '#b8483a';
      g.fillRect(0, 0, 8, 1);
      g.fillRect(0, 0, 1, 8);
    },
    { x: 3, y: 8 },
  );
  world.box({ x: 11.5, z: -9.5, w: 1.5, h: 0.85, d: 4.4, material: textured(clothTexture) });
  const chairs = lambert('#5a3a24');
  for (const [cx, cz, back] of [
    [10.2, -11.2, -1],
    [10.2, -9.5, -1],
    [10.2, -7.8, -1],
    [12.8, -11.2, 1],
    [12.8, -9.5, 1],
    [12.8, -7.8, 1],
    [11.5, -12.6, 0],
  ] as const) {
    world.box({ x: cx, z: cz, w: 0.5, h: 0.45, d: 0.5, material: chairs });
    if (back !== 0)
      world.box({
        x: cx + back * 0.22,
        y: 0.45,
        z: cz,
        w: 0.06,
        h: 0.55,
        d: 0.5,
        material: chairs,
        solid: false,
      });
    else
      world.box({
        x: cx,
        y: 0.45,
        z: cz - 0.22,
        w: 0.5,
        h: 0.55,
        d: 0.06,
        material: chairs,
        solid: false,
      });
  }
  const plate = lambert('#e8e4dc');
  for (const [px, pz] of [
    [10.85, -11.2],
    [10.85, -9.5],
    [10.85, -7.8],
    [12.15, -11.2],
    [12.15, -9.5],
    [12.15, -7.8],
  ] as const) {
    world.box({ x: px, y: 0.85, z: pz, w: 0.36, h: 0.03, d: 0.36, material: plate, solid: false });
  }
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.14),
    new THREE.MeshBasicMaterial({
      map: makeTexture(24, 10, (g) => {
        g.fillStyle = '#f2ead6';
        g.fillRect(0, 0, 24, 10);
        text('LUNA', 12, 1, '#7a1f2a', { g, align: 'center' });
      }),
    }),
  );
  card.position.set(10.62, 0.95, -9.5);
  card.rotation.y = -Math.PI / 2 + 0.25;
  scene.add(card);
  const dinnerFlat = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.7),
    new THREE.MeshBasicMaterial({ map: portrait() }),
  );
  dinnerFlat.position.set(14.82, 2.2, -9.5);
  dinnerFlat.rotation.y = -Math.PI / 2;
  scene.add(dinnerFlat);
  const keyMesh = createItem('knife');
  keyMesh.scale.setScalar(0.6);
  keyMesh.rotation.z = Math.PI / 2;
  keyMesh.position.set(10.85, 0.98, -9.5);
  scene.add(keyMesh);

  // ── the prop room, locked, with a hanger and a fuse the hanger can reach ──
  const planks = lambert('#3a2c22');
  world.box({ x: -12.1, z: -12.15, w: 5.5, h: 3.6, d: 0.3, material: planks });
  world.box({ x: -12.1, z: -5.85, w: 5.5, h: 3.6, d: 0.3, material: planks });
  world.box({ x: -14.85, z: -9, w: 0.3, h: 3.6, d: 6.3, material: planks });
  world.box({ x: -9.5, z: -10.875, w: 0.3, h: 3.6, d: 2.55, material: planks });
  world.box({ x: -9.5, z: -7.125, w: 0.3, h: 3.6, d: 2.55, material: planks });
  world.box({ x: -12.1, y: 3.6, z: -9, w: 5.8, h: 0.2, d: 6.6, material: planks, solid: false });
  const door = world.box({ x: -9.5, z: -9, w: 0.2, h: 2.6, d: 1.2, material: lambert('#4a2a1c') });
  const doorBlock = world.lastBox();
  world.box({
    x: -12.1,
    y: 3.4,
    z: -9,
    w: 0.1,
    h: 0.1,
    d: 6,
    material: lambert('#222'),
    solid: false,
  });
  world.box({ x: -14.4, z: -10.4, w: 0.8, h: 2.0, d: 1.4, material: lambert('#5a4a3a') });
  world.box({ x: -14.4, z: -7.6, w: 0.8, h: 1.0, d: 2.2, material: lambert('#5a4a3a') });
  world.box({ x: -12.8, z: -10.4, w: 0.8, h: 0.9, d: 0.8, material: wood });
  const dummy = createSpectator();
  dummy.group.position.set(-13.0, 0, -6.8);
  dummy.group.rotation.y = Math.PI / 2 - 0.2;
  scene.add(dummy.group);
  world.box({ x: -13.0, z: -6.8, w: 0.6, h: 1.9, d: 0.5, material: lambert('#000') }).visible =
    false;
  const lockSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.3),
    new THREE.MeshBasicMaterial({
      map: makeTexture(24, 12, (g) => {
        g.fillStyle = '#2a0808';
        g.fillRect(0, 0, 24, 12);
        text('LOCKED', 12, 2, '#ff5a4a', { g, align: 'center' });
      }),
    }),
  );
  lockSign.position.set(-9.38, 1.9, -9);
  lockSign.rotation.y = Math.PI / 2;
  scene.add(lockSign);

  // ── the audience, in the dark, who do not blink ──
  for (const side of [-1, 1]) {
    world.box({ x: side * 13.2, z: 4.5, w: 1.2, h: 0.5, d: 14, material: lambert('#2a2630') });
    world.box({ x: side * 14.3, z: 4.5, w: 1.0, h: 1.0, d: 14, material: lambert('#2a2630') });
    for (let i = 0; i < 8; i++) {
      for (const [sx, top] of [
        [13.2, 0.5],
        [14.3, 1.0],
      ] as const) {
        if ((i + (top > 0.7 ? 1 : 0)) % 3 === 2) continue;
        const sitter = createSpectator();
        const sz = -2 + i * 1.7;
        sitter.group.position.set(side * sx, top - 0.45, sz);
        sitter.group.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        scene.add(sitter.group);
      }
    }
  }
  const applause = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.6),
    new THREE.MeshBasicMaterial({
      map: makeTexture(48, 12, (g) => {
        g.fillStyle = '#1a0a04';
        g.fillRect(0, 0, 48, 12);
        text('APPLAUSE', 24, 2, '#ffb02a', { g, align: 'center' });
      }),
    }),
  );
  applause.position.set(14.88, 5.2, 4.5);
  applause.rotation.y = -Math.PI / 2;
  scene.add(applause);

  // cameras and other things to hide behind
  for (const [cx, cz, turn] of [
    [-6.8, -8.5, 0.6],
    [6.6, -4.2, -0.5],
    [-1.6, 2.5, 0.2],
  ] as const) {
    world.box({ x: cx, z: cz, w: 1.2, h: 0.5, d: 1.2, material: lambert('#2a2a30') });
    const body = world.box({
      x: cx,
      y: 0.6,
      z: cz,
      w: 0.9,
      h: 1.0,
      d: 1.4,
      material: lambert('#3a3a44'),
    });
    body.rotation.y = turn;
    const tally = glowSprite('#ff3020', 0.5);
    tally.position.set(cx, 1.75, cz);
    scene.add(tally);
  }
  world.box({ x: 4.5, z: 6, w: 2.2, h: 1.8, d: 0.4, material: lambert('#1a1a20') });
  world.box({ x: -8.4, z: 8.5, w: 1.4, h: 0.8, d: 0.7, material: lambert('#4a3a2a') });
  world.box({
    x: -8.4,
    y: 0.8,
    z: 8.5,
    w: 0.4,
    h: 0.4,
    d: 0.3,
    material: glowing('#e8e4a8'),
    solid: false,
  });
  const slate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.36),
    new THREE.MeshBasicMaterial({
      map: makeTexture(32, 24, (g) => {
        g.fillStyle = '#0a0a0e';
        g.fillRect(0, 0, 32, 24);
        g.fillStyle = '#e8e4d8';
        g.fillRect(0, 0, 32, 4);
        text('SCENE 4', 3, 7, '#e8e4d8', { g });
        text('TAKE 16', 3, 15, '#e8e4d8', { g });
      }),
    }),
  );
  slate.position.set(-8.2, 0.95, 8.12);
  slate.rotation.x = -0.9;
  scene.add(slate);
  for (let i = 0; i < 4; i++) {
    world.box({
      x: 12.8,
      y: i * 1.0,
      z: 14,
      w: 1.5,
      h: 1.0,
      d: 1.2,
      material: staticMaterial(0x6a6a88),
      solid: i === 0,
    });
  }

  // the way back
  const exit = createPortalTV('CH 0', '#9aa4c8');
  exit.position.set(EXIT_TV.x, 0, EXIT_TV.z);
  exit.rotation.y = Math.PI;
  scene.add(exit);
  world.box({
    x: EXIT_TV.x,
    z: EXIT_TV.z,
    w: 2.4,
    h: 2.0,
    d: 1.0,
    material: lambert('#000'),
  }).visible = false;
  const exitFront = { x: EXIT_TV.x + 0.1, z: EXIT_TV.z - 1.35 };
  const onAir = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.5),
    new THREE.MeshBasicMaterial({
      map: makeTexture(32, 10, (g) => {
        g.fillStyle = '#330606';
        g.fillRect(0, 0, 32, 10);
        text('ON AIR', 16, 1, '#ff4a3a', { g, align: 'center' });
      }),
    }),
  );
  onAir.position.set(-2.4, 3.3, 18.85);
  onAir.rotation.y = Math.PI;
  scene.add(onAir);

  // the radio that can pull her away
  world.box({ x: RADIO.x, z: RADIO.z, w: 0.8, h: 0.8, d: 0.8, material: lambert('#4a3a2a') });
  world.box({
    x: RADIO.x,
    y: 0.8,
    z: RADIO.z,
    w: 0.45,
    h: 0.28,
    d: 0.2,
    material: lambert('#8a2a2a'),
    solid: false,
  });
  const radioGlow = glowSprite('#7dff9a', 1.6);
  radioGlow.position.set(RADIO.x, 1.0, RADIO.z);
  radioGlow.visible = false;
  scene.add(radioGlow);

  // ── the woman ──
  const woman = createWoman();
  woman.group.position.set(SINK.x, 0, SINK.z);
  woman.group.rotation.y = Math.PI;
  scene.add(woman.group);
  world.box({ x: SINK.x, z: SINK.z, w: 0.8, h: 2.3, d: 0.8, material: lambert('#000') }).visible =
    false;
  const womanBlock: Aabb = world.lastBox();
  const sightBoxes = world.boxes.filter((box) => box !== womanBlock);

  // ── state ──
  const have = new Set<Gear>();
  const code = [irand(1, 9), irand(0, 9), irand(0, 9)];
  const dials = [0, 0, 0];
  let closetOpen = false;
  let fuseDown = false;
  let panel: 0 | 1 | 2 = 0;
  let dish = host.has('knife');
  let mood: Mood = 'washing';
  let timer = 600;
  let grace = 0;
  let escape = false;
  let chaseDelay = 0;
  let knifeTaken = host.has('knife');
  let scrub = 0;
  let raised = 0;
  let spawned = false;
  let stopIndex = 0;
  let dwellT = 0;
  let hurry = false;
  let awayPhase: 'go' | 'inspect' = 'go';
  let awayT = 0;
  let radioCooldown = 0;
  let pendingReveal = 0;
  let doorSlide = 0;

  // ── the checklist, on the teleprompter ──
  const rows: readonly { name: string; done: () => boolean }[] = [
    { name: 'KEY', done: () => closetOpen || have.has('key') },
    { name: 'HANGER', done: () => fuseDown || have.has('hanger') },
    { name: 'FUSE', done: () => panel === 2 || have.has('fuse') },
    { name: 'DRIVER', done: () => panel >= 1 || have.has('screwdriver') },
    { name: 'POWER', done: () => panel === 2 },
    { name: 'CODE', done: () => dish },
  ];
  const promptLayer = createLayer(64, 56);
  const promptTexture = new THREE.CanvasTexture(promptLayer.canvas);
  promptTexture.magFilter = THREE.NearestFilter;
  promptTexture.minFilter = THREE.NearestFilter;
  promptTexture.colorSpace = THREE.SRGBColorSpace;
  const prompter = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 1.75),
    new THREE.MeshBasicMaterial({ map: promptTexture }),
  );
  prompter.position.set(-3.8, 1.9, 12.72);
  scene.add(prompter);
  world.box({ x: -3.8, y: 1.0, z: 12.6, w: 2.1, h: 1.8, d: 0.2, material: lambert('#15151c') });
  world.box({
    x: -3.8,
    z: 12.6,
    w: 0.14,
    h: 1.0,
    d: 0.14,
    material: lambert('#2a2a30'),
    solid: false,
  });

  function drawPrompter(): void {
    const g = promptLayer.g;
    rect(g, 0, 0, 64, 56, '#08141a');
    rect(g, 0, 0, 64, 1, '#2a6a7a');
    text('TONIGHT', 32, 2, '#7ad8e8', { g, align: 'center' });
    rows.forEach((row, i) => {
      const y = 11 + i * 7;
      const done = row.done();
      rect(g, 4, y, 5, 5, done ? '#2a5a3a' : '#e8f2e8');
      text(row.name, 13, y, done ? '#4a6a5a' : '#e8f2e8', { g });
      if (done) text('OK', 50, y, '#5dff7a', { g });
    });
    promptTexture.needsUpdate = true;
  }
  drawPrompter();

  // ── the tools ──
  const steel = glowing('#c8ccd8');
  const hangerMesh = new THREE.Group();
  const hangerBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.03), steel);
  hangerMesh.add(hangerBar);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.03), steel);
    arm.position.set(side * 0.1, 0.1, 0);
    arm.rotation.z = side * -0.55;
    hangerMesh.add(arm);
  }
  const hangerHook = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), steel);
  hangerHook.position.set(0, 0.2, 0);
  hangerMesh.add(hangerHook);
  const hangerGlow = glowSprite('#c8ccd8', 0.7);
  hangerGlow.position.y = 0.1;
  hangerMesh.add(hangerGlow);
  hangerMesh.position.copy(HANGER_HOME);
  scene.add(hangerMesh);

  const fuseMesh = new THREE.Group();
  const fuseGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8),
    glowing('#ffd23a'),
  );
  fuseGlass.rotation.z = Math.PI / 2;
  fuseMesh.add(fuseGlass);
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.11), steel);
    cap.position.x = side * 0.09;
    fuseMesh.add(cap);
  }
  const fuseGlow = glowSprite('#ffd23a', 0.7);
  fuseMesh.add(fuseGlow);
  fuseMesh.position.copy(FUSE_HOME);
  scene.add(fuseMesh);

  const driverMesh = new THREE.Group();
  const driverHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.07), glowing('#d8352a'));
  driverHandle.position.x = -0.1;
  driverMesh.add(driverHandle);
  const driverShaft = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.025), steel);
  driverShaft.position.x = 0.1;
  driverMesh.add(driverShaft);
  const driverGlow = glowSprite('#ff6a4a', 0.7);
  driverMesh.add(driverGlow);
  driverMesh.position.copy(SCREWDRIVER_HOME);
  scene.add(driverMesh);

  // ── the breaker panel on the wall of the kitchen set ──
  world.box({
    x: PANEL.x + 0.04,
    y: 1.1,
    z: PANEL.z,
    w: 0.06,
    h: 0.8,
    d: 0.6,
    material: lambert('#1a1a20'),
    solid: false,
  });
  const panelCover = world.box({
    x: PANEL.x + 0.1,
    y: 1.12,
    z: PANEL.z,
    w: 0.04,
    h: 0.76,
    d: 0.56,
    material: lambert('#6a6a72'),
    solid: false,
  });
  const panelGlow = glowSprite('#7dff9a', 1.0);
  panelGlow.position.set(PANEL.x + 0.2, 1.5, PANEL.z);
  panelGlow.visible = false;
  scene.add(panelGlow);

  // ── the monitors, which show the code once there is power ──
  const monitorLayer = createLayer(56, 36);
  const monitorTexture = new THREE.CanvasTexture(monitorLayer.canvas);
  monitorTexture.magFilter = THREE.NearestFilter;
  monitorTexture.minFilter = THREE.NearestFilter;
  monitorTexture.colorSpace = THREE.SRGBColorSpace;
  const monitor = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.9),
    new THREE.MeshBasicMaterial({ map: monitorTexture }),
  );
  monitor.position.set(MONITOR.x, MONITOR.y, MONITOR.z);
  monitor.rotation.y = -Math.PI / 2;
  scene.add(monitor);

  function drawMonitor(): void {
    const g = monitorLayer.g;
    rect(g, 0, 0, 56, 36, '#02060a');
    if (panel < 2) {
      text('NO SIGNAL', 28, 14, '#2a3a3a', { g, align: 'center' });
    } else {
      rect(g, 0, 0, 56, 2, '#2a8a5a');
      text('LOCK CODE', 28, 4, '#7dff9a', { g, align: 'center' });
      code.forEach((digit, i) => {
        text(String(digit), 6 + i * 17, 14, '#e8f2e8', { g, s: 3 });
      });
    }
    monitorTexture.needsUpdate = true;
  }
  drawMonitor();

  // ── the dials, on the front of the counter ──
  const lockLayer = createLayer(96, 16);
  const lockTexture = new THREE.CanvasTexture(lockLayer.canvas);
  lockTexture.magFilter = THREE.NearestFilter;
  lockTexture.minFilter = THREE.NearestFilter;
  lockTexture.colorSpace = THREE.SRGBColorSpace;
  const lockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.5),
    new THREE.MeshBasicMaterial({ map: lockTexture }),
  );
  lockFace.position.set(ISLAND.x, 0.5, ISLAND.z + 0.61);
  scene.add(lockFace);

  function drawLock(): void {
    const g = lockLayer.g;
    rect(g, 0, 0, 96, 16, '#1a1208');
    dials.forEach((digit, i) => {
      rect(g, 14 + i * 32, 1, 20, 14, '#0a0a0e');
      text(String(digit), 18 + i * 32, 1, dish ? '#7dff9a' : '#ffb02a', { g, s: 2 });
    });
    lockTexture.needsUpdate = true;
  }
  drawLock();

  const dishKnife = createItem('knife');
  dishKnife.position.set(ISLAND.x, 1.25, ISLAND.z);
  dishKnife.visible = false;
  scene.add(dishKnife);
  const cloche = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    lambert('#c9ccd8'),
  );
  cloche.position.set(ISLAND.x, 1.0, ISLAND.z);
  cloche.visible = !dish;
  scene.add(cloche);

  if (dish) {
    keyMesh.visible = false;
    hangerMesh.visible = false;
    fuseMesh.visible = false;
    driverMesh.visible = false;
  }

  function setMood(next: Mood): void {
    mood = next;
    if (next === 'listening') {
      timer = LISTEN_FRAMES;
      hush(true);
      sfx('heartbeat');
    } else if (next === 'watching') {
      timer = irand(80, 110);
      grace = GRACE_FRAMES;
      sfx('creak');
    } else if (next === 'washing') {
      timer = irand(600, 900);
      hush(false);
      sfx('creak');
    }
  }

  function hearing(): void {
    if (mood === 'washing' && !escape) setMood('listening');
  }

  host.interactables.push({
    x: 11.0,
    y: 1.0,
    z: -9.5,
    label: 'E  TAKE THE KEY',
    active: () => !have.has('key') && !closetOpen && !dish,
    use() {
      have.add('key');
      keyMesh.visible = false;
      sfx('pickup');
      drawPrompter();
      host.caption('LUNA', 'A little brass key. It was under my name.', 200);
    },
  });

  host.interactables.push({
    x: -9.4,
    y: 1.3,
    z: -9,
    reach: 2.8,
    label: 'E  OPEN THE PROP ROOM',
    active: () => !closetOpen && !dish,
    use() {
      if (!have.has('key')) {
        sfx('warn');
        host.caption('LUNA', 'Locked. There has to be a key somewhere.', 160);
        return;
      }
      have.delete('key');
      closetOpen = true;
      lockSign.visible = false;
      sfx('door');
    },
  });

  host.interactables.push({
    x: HANGER_HOME.x,
    y: HANGER_HOME.y,
    z: HANGER_HOME.z,
    reach: 2.6,
    label: 'E  TAKE THE COAT HANGER',
    active: () => closetOpen && !have.has('hanger') && !fuseDown && !dish,
    use() {
      have.add('hanger');
      hangerMesh.visible = false;
      sfx('pickup');
      drawPrompter();
    },
  });

  host.interactables.push({
    x: FUSE_HOME.x,
    y: FUSE_HOME.y,
    z: FUSE_HOME.z,
    reach: 2.8,
    label: 'E  REACH FOR THE FUSE',
    active: () => closetOpen && !fuseDown && !dish,
    use() {
      if (!have.has('hanger')) {
        sfx('warn');
        host.caption(
          'LUNA',
          'A fuse, on top of the cabinet. Too high. I need something long.',
          200,
        );
        return;
      }
      have.delete('hanger');
      fuseDown = true;
      fuseMesh.position.copy(FUSE_DROPPED);
      sfx('clatter');
      drawPrompter();
    },
  });

  host.interactables.push({
    x: FUSE_DROPPED.x,
    y: FUSE_DROPPED.y,
    z: FUSE_DROPPED.z,
    reach: 2.8,
    label: 'E  TAKE THE FUSE',
    active: () => fuseDown && !have.has('fuse') && panel < 2 && !dish,
    use() {
      have.add('fuse');
      fuseMesh.visible = false;
      sfx('pickup');
      drawPrompter();
    },
  });

  host.interactables.push({
    x: SCREWDRIVER_HOME.x,
    y: SCREWDRIVER_HOME.y,
    z: SCREWDRIVER_HOME.z,
    reach: 2.4,
    label: 'E  TAKE THE SCREWDRIVER',
    active: () => !have.has('screwdriver') && panel === 0 && player.y > 0.9 && !dish,
    use() {
      have.add('screwdriver');
      driverMesh.visible = false;
      sfx('pickup');
      drawPrompter();
    },
  });

  host.interactables.push({
    x: PANEL.x + 0.2,
    y: PANEL.y,
    z: PANEL.z,
    reach: 2.4,
    label: 'E  UNSCREW THE PANEL',
    active: () => panel === 0 && !dish,
    use() {
      if (!have.has('screwdriver')) {
        sfx('warn');
        host.caption('LUNA', 'Four screws. I need a screwdriver.', 160);
        return;
      }
      have.delete('screwdriver');
      panel = 1;
      panelCover.visible = false;
      sfx('clatter');
      drawPrompter();
      hearing();
    },
  });

  host.interactables.push({
    x: PANEL.x + 0.2,
    y: PANEL.y,
    z: PANEL.z,
    reach: 2.4,
    label: 'E  PUT IN THE FUSE',
    active: () => panel === 1 && !dish,
    use() {
      if (!have.has('fuse')) {
        sfx('warn');
        host.caption('LUNA', 'An empty fuse slot. The studio is dead without one.', 180);
        return;
      }
      have.delete('fuse');
      panel = 2;
      fuseMesh.visible = true;
      fuseMesh.position.set(PANEL.x + 0.14, PANEL.y, PANEL.z);
      fuseMesh.rotation.set(0, 0, Math.PI / 2);
      fuseMesh.scale.setScalar(0.8);
      panelGlow.visible = true;
      sfx('lamp');
      host.shake = 3;
      host.setSpawn({ x: ISLAND.x, z: ISLAND.z + 2.2, yaw: 0 });
      drawPrompter();
      drawMonitor();
      host.caption('LUNA', 'The monitors came on. Far away, by the door.', 220);
      hearing();
    },
  });

  for (let i = 0; i < 3; i++) {
    host.interactables.push({
      x: DIAL_X[i] ?? 0,
      y: 0.5,
      z: ISLAND.z + 0.65,
      reach: 1.9,
      label: `E  TURN DIAL ${i + 1}`,
      active: () => !dish,
      use() {
        dials[i] = ((dials[i] ?? 0) + 1) % 10;
        sfx('beep');
        drawLock();
        if (dials.every((digit, j) => digit === code[j])) finishDish();
      },
    });
  }

  host.interactables.push({
    x: RADIO.x,
    y: 1.0,
    z: RADIO.z,
    reach: 2.8,
    label: 'E  TURN ON THE RADIO',
    active: () => radioCooldown === 0 && !dish && mood !== 'away' && !escape,
    use() {
      if (mood !== 'washing') {
        sfx('warn');
        return;
      }
      mood = 'away';
      awayPhase = 'go';
      awayT = 0;
      radioCooldown = RADIO_COOLDOWN;
      radioGlow.visible = true;
      hush(false);
      sfx('tvon');
    },
  });

  host.interactables.push({
    x: ISLAND.x,
    y: 1.25,
    z: ISLAND.z,
    reach: 2.8,
    label: 'E  TAKE THE KNIFE',
    active: () => dish && !knifeTaken && dishKnife.visible,
    use() {
      knifeTaken = true;
      dishKnife.visible = false;
      woman.group.position.set(SINK.x, 0, SINK.z);
      host.collect('knife');
      host.shake = 4;
      escape = true;
      chaseDelay = CHASE_DELAY;
      mood = 'watching';
      timer = 99999;
      grace = 0;
      hush(true);
      setDread(0.8);
      sfx('creak');
      host.caption('WOMAN', 'Dinner is ready.', 220);
    },
  });

  function finishDish(): void {
    dish = true;
    drawLock();
    drawPrompter();
    sfx('lamp');
    pendingReveal = 80;
  }

  function startRoute(): void {
    stopIndex = 0;
    dwellT = 0;
  }

  function reset(): void {
    woman.group.position.set(SINK.x, 0, SINK.z);
    startRoute();
    hurry = false;
    mood = 'washing';
    timer = 600;
    grace = 0;
    radioGlow.visible = false;
    if (escape) {
      mood = 'watching';
      timer = 99999;
      chaseDelay = CHASE_DELAY;
      hush(true);
    }
  }

  function moveWoman(tx: number, tz: number, speed: number): number {
    const wp = woman.group.position;
    const dx = tx - wp.x;
    const dz = tz - wp.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.05) {
      const step = Math.min(dist, speed / 60);
      wp.x += (dx / dist) * step;
      wp.z += (dz / dist) * step;
      woman.face(wp.x + dx, wp.z + dz, 0.15);
    }
    return dist;
  }

  function walkRoute(): void {
    const stop = ROUTE[stopIndex];
    if (!stop) return;
    const dist = moveWoman(stop.x, stop.z, hurry ? HURRY : WALK);
    if (dist > 0.06) return;
    hurry = false;
    if (stop.look) woman.face(stop.look.x, stop.look.z, 0.2);
    if (dwellT < stop.dwell) {
      dwellT++;
      scrub++;
    } else {
      dwellT = 0;
      stopIndex = (stopIndex + 1) % ROUTE.length;
    }
  }

  function updateAway(): void {
    awayT++;
    if (awayPhase === 'go') {
      if (moveWoman(RADIO.x + 0.2, RADIO.z + 1.4, HURRY) < 0.1) {
        awayPhase = 'inspect';
        awayT = 0;
      }
    } else {
      woman.face(RADIO.x, RADIO.z, 0.1);
      if (awayT > INSPECT_FRAMES) {
        radioGlow.visible = false;
        hurry = true;
        startRoute();
        setMood('washing');
      }
    }
    if (host.t % 24 === 0 && radioGlow.visible) sfx('beep');
  }

  function womanDistance(): number {
    const wp = woman.group.position;
    return Math.hypot(wp.x - player.x, wp.z - player.z);
  }

  function updateBlock(): void {
    const wp = woman.group.position;
    womanBlock.x0 = wp.x - 0.4;
    womanBlock.x1 = wp.x + 0.4;
    womanBlock.z0 = wp.z - 0.4;
    womanBlock.z1 = wp.z + 0.4;
  }

  function update(): void {
    const wp = woman.group.position;
    if (!spawned) {
      spawned = true;
      host.caption('LUNA', 'A cooking show. Nobody is filming.', 200);
    }
    if (player.landed) grace = Math.max(grace, GRACE_FRAMES);
    if (radioCooldown > 0) radioCooldown--;

    if (pendingReveal > 0 && --pendingReveal === 0) {
      cloche.visible = false;
      dishKnife.visible = true;
      sfx('pickup');
    }
    if (closetOpen && doorSlide < 1) {
      doorSlide = Math.min(1, doorSlide + 0.03);
      door.position.z = -9 - doorSlide * 1.25;
      if (doorSlide >= 1) {
        const i = world.boxes.indexOf(doorBlock);
        if (i >= 0) world.boxes.splice(i, 1);
      }
    }

    if (Math.hypot(player.x - exitFront.x, player.z - exitFront.z) < 1.15) {
      host.travel('hub', { from: 'kitchen' });
    }

    if (escape) {
      if (chaseDelay > 0) {
        chaseDelay--;
        woman.face(player.x, player.z, 0.25);
      } else {
        const dx = player.x - wp.x;
        const dz = player.z - wp.z;
        const len = Math.hypot(dx, dz) || 1;
        wp.x += (dx / len) * CHASE_SPEED * (1 / 60);
        wp.z += (dz / len) * CHASE_SPEED * (1 / 60);
        woman.face(player.x, player.z, 0.3);
        if (len < 0.85 && player.y < 2) host.kill('woman');
        if (host.t % 14 === 0) sfx('footfall', { vol: clamp(1 - len / 14, 0.1, 0.9) });
      }
      updateBlock();
      return;
    }

    const dist = womanDistance();
    if (dist < CATCH && player.y < 2) {
      host.kill('woman');
      return;
    }

    if (mood === 'away') {
      updateAway();
    } else {
      timer--;
      if (mood === 'washing') {
        walkRoute();
        if (host.t % 16 === 0) sfx('scrub', { vol: clamp(1 - dist / 16, 0.05, 1) });
        if (timer <= 0) setMood('listening');
      } else if (mood === 'listening') {
        if (timer === 36) sfx('drip', { vol: clamp(1 - dist / 16, 0.1, 1) });
        if (timer <= 0) setMood('watching');
      } else {
        if (grace > 0) grace--;
        else if (player.moving) {
          const seen = !lineBlocked(sightBoxes, { x: wp.x, z: wp.z }, { x: player.x, z: player.z });
          if (seen) host.kill('woman');
        }
        if (timer <= 0) setMood('washing');
      }
    }
    updateBlock();
  }

  const watching = (): boolean => mood === 'watching' || escape;

  function beforeDraw(): void {
    if (watching() && !escape) woman.face(player.x, player.z, 0.22);
    raised += ((watching() ? 1 : 0) - raised) * 0.15;
    woman.pose(scrub, raised);
    hangerMesh.rotation.y = host.t * 0.03;
    driverMesh.rotation.y = host.t * 0.03;
    if (panel < 2) fuseMesh.rotation.y = host.t * 0.03;
    if (panel === 2 && host.t % 5 === 0) panelGlow.visible = Math.random() < 0.9;
    dishKnife.rotation.y = host.t * 0.04;
    keyMesh.rotation.y = host.t * 0.03;
    if (host.t % 3 === 0) tickStatic();
    alarm.intensity = escape ? 40 + Math.sin(host.t * 0.15) * 25 : watching() ? 14 : 0;
    keyLight.intensity = watching() && !escape ? 70 : 95;
  }

  function drawOverlay(g: Ctx): void {
    const tension = mood === 'listening' ? 1 - timer / LISTEN_FRAMES : watching() ? 1 : 0;
    if (tension > 0) {
      drect(g, 0, 0, W, H, '#3a0000', 0.08 + tension * 0.14);
      if (mood === 'watching' && Math.random() < 0.08)
        staticRect(g, 0, Math.random() * H, W, 2, 0.4);
    }
  }

  function drawHud(g: Ctx): void {
    let y = 34;
    for (const gear of have) {
      rect(g, 8, y, 10, 10, GEAR_COLORS[gear]);
      text(GEAR_NAMES[gear], 22, y + 1, '#e8f2e8', { g, shadow: '#000' });
      y += 14;
    }
  }

  return {
    world,
    spawn: { x: -1.5, z: 15.5, yaw: 0 },
    bounds: { x: HALF_X, z: HALF_Z },
    update,
    reset,
    beforeDraw,
    drawOverlay,
    drawHud,
  };
}

export const kitchen: PlaceDef = {
  id: 'kitchen',
  num: 4,
  title: 'THE KITCHEN',
  hint: 'When the humming stops, stop moving.',
  music: 'kitchen',
  dread: 0.35,
  create,
};
