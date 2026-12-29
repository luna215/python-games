// Things that live in the channels, built from boxes: the woman with spatula hands, the
// spectators, the ball, the items, and the TVs that lead between channels.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createLayer, rng } from '../core/engine';
import { text } from '../core/font';
import { drawRemy, hostFace } from '../game/sprites';
import type { ItemId } from '../game/state';
import { glowSprite, glowing, lambert, makeTexture } from './build';
import { furnitureWood, metal } from './textures';

export interface Woman {
  group: THREE.Group;
  /** Poses her: how far she scrubs, and how far her arms are raised. */
  pose(scrub: number, raised: number): void;
  /** Turn her whole body toward a point on the floor. */
  face(x: number, z: number, rate: number): void;
}

const faceTexture = (): THREE.CanvasTexture =>
  makeTexture(32, 32, (g) => {
    g.fillStyle = '#e6cfb4';
    g.beginPath();
    g.ellipse(16, 16, 15, 16, 0, 0, Math.PI * 2);
    g.fill();
    // hollow eyes with a single bright point in each
    for (const x of [9, 23]) {
      g.fillStyle = '#a9826c';
      g.beginPath();
      g.ellipse(x, 13, 6, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0a0608';
      g.beginPath();
      g.ellipse(x, 13, 4, 4.5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff4d8';
      g.fillRect(x, 12, 1, 1);
    }
    g.fillStyle = '#c99c88';
    g.fillRect(4, 19, 5, 3);
    g.fillRect(23, 19, 5, 3);
    g.fillRect(15, 17, 2, 4);
    // a smile too wide for the face
    g.fillStyle = '#7a1f2a';
    g.beginPath();
    g.moveTo(5, 21);
    g.quadraticCurveTo(16, 26, 27, 21);
    g.quadraticCurveTo(16, 33, 5, 21);
    g.fill();
    g.fillStyle = '#f2e8d8';
    for (let x = 8; x < 25; x += 3) g.fillRect(x, 24, 2, 2);
  });

/** A turned shape: pairs of radius and height, spun round the middle, with optional pleats. */
function lathe(
  profile: ReadonlyArray<readonly [number, number]>,
  material: THREE.Material,
  pleats = 0,
): THREE.Mesh {
  const geometry = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    32,
  );
  if (pleats > 0) {
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const fold = 1 + Math.sin(Math.atan2(z, x) * pleats) * 0.07;
      position.setXYZ(i, x * fold, position.getY(i), z * fold);
    }
    geometry.computeVertexNormals();
  }
  return new THREE.Mesh(geometry, material);
}

const ball = (r: number, material: THREE.Material): THREE.Mesh =>
  new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), material);
const limb = (r: number, length: number, material: THREE.Material): THREE.Mesh =>
  new THREE.Mesh(new THREE.CapsuleGeometry(r, length, 4, 10), material);

export function createWoman(): Woman {
  const group = new THREE.Group();
  const dress = lambert('#c7a238');
  const skin = lambert('#e6cfb4');
  const hair = lambert('#4a3d33');
  const white = lambert('#e8e0d0');

  group.add(
    lathe(
      [
        [0.56, 0.08],
        [0.55, 0.14],
        [0.42, 0.55],
        [0.27, 0.95],
        [0.19, 1.14],
      ],
      dress,
      11,
    ),
    lathe(
      [
        [0.19, 1.14],
        [0.23, 1.3],
        [0.28, 1.52],
        [0.25, 1.66],
        [0.1, 1.74],
        [0.07, 1.82],
      ],
      dress,
    ),
  );
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 8, 24), white);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.14;
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.485, 0.74, 14, 1, true, -0.62, 1.24),
    new THREE.MeshLambertMaterial({ color: '#e8e0d0', side: THREE.DoubleSide }),
  );
  apron.position.y = 0.77;
  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.03), white);
  bib.position.set(0, 1.34, 0.245);
  bib.rotation.x = 0.16;
  const neck = limb(0.055, 0.1, skin);
  neck.position.y = 1.8;
  group.add(belt, apron, bib, neck);
  for (const side of [-1, 1]) {
    const collar = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 3), white);
    collar.position.set(side * 0.07, 1.69, 0.14);
    collar.rotation.z = side * 2.2;
    const shoe = ball(0.09, lambert('#3a1a1c'));
    shoe.scale.set(0.8, 0.55, 1.5);
    shoe.position.set(side * 0.16, 0.05, 0.14);
    const shin = limb(0.05, 0.14, skin);
    shin.position.set(side * 0.16, 0.13, 0.04);
    group.add(collar, shoe, shin);
  }

  const head = new THREE.Group();
  head.position.y = 2.0;
  const skull = ball(0.17, skin);
  skull.scale.set(1, 1.16, 1);
  const back = ball(0.2, hair);
  back.position.set(0, 0.03, -0.045);
  back.scale.set(1.05, 1.1, 0.92);
  const bun = ball(0.11, hair);
  bun.position.set(0, 0.25, -0.1);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.29, 0.34),
    new THREE.MeshBasicMaterial({ map: faceTexture(), transparent: true, color: 0xd8d0cc }),
  );
  face.position.set(0, -0.01, 0.172);
  head.add(skull, back, bun, face);
  // set curls round the hairline
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    const curl = ball(0.062, hair);
    curl.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.19 + 0.01, 0.07);
    head.add(curl);
  }
  group.add(head);

  const steel = new THREE.MeshPhongMaterial({
    color: '#b9bccb',
    shininess: 80,
    specular: 0x888888,
  });
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.31, 1.6, 0);
    const sleeve = ball(0.11, dress);
    const upper = limb(0.052, 0.46, skin);
    upper.position.y = -0.3;
    const hand = ball(0.065, skin);
    hand.position.y = -0.6;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.3, 8), steel);
    handle.position.y = -0.73;
    const paint = side < 0 ? lambert('#e86b3a') : steel;
    const blade = new THREE.Group();
    blade.position.y = -1.0;
    const frame = (w: number, h: number, x: number, y: number): void => {
      const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.025), paint);
      part.position.set(x, y, 0);
      blade.add(part);
    };
    frame(0.22, 0.07, 0, 0.12);
    frame(0.22, 0.06, 0, -0.13);
    for (const x of [-0.092, -0.031, 0.031, 0.092]) frame(0.034, 0.22, x, -0.005);
    arm.add(sleeve, upper, hand, handle, blade);
    group.add(arm);
    arms.push(arm);
  }

  return {
    group,
    pose(scrub, raised) {
      arms.forEach((arm, i) => {
        const swing = Math.sin(scrub * 0.35 + i * 2) * 0.35 * (1 - raised);
        arm.rotation.x = -0.9 * (1 - raised) + swing - raised * 0.4;
        arm.rotation.z =
          (i === 0 ? -1 : 1) * 0.12 * (1 - raised) + (i === 0 ? 1 : -1) * raised * 1.1;
      });
      head.rotation.z = raised * 0.28;
    },
    face(x, z, rate) {
      const want = Math.atan2(x - group.position.x, z - group.position.z);
      let diff = want - group.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      group.rotation.y += diff * rate;
    },
  };
}

export interface Spectator {
  group: THREE.Group;
  eyes: THREE.Mesh[];
}

const SPECTATOR_BODY = lambert('#0c0b15');
const TORSO = new THREE.CapsuleGeometry(0.22, 0.5, 4, 14);
const LEG = new THREE.CapsuleGeometry(0.09, 0.42, 4, 8);
const ARM = new THREE.CapsuleGeometry(0.065, 0.62, 4, 8);
const HEAD = new THREE.SphereGeometry(0.19, 18, 14);
const EYE = new THREE.CircleGeometry(0.035, 10);

export function createSpectator(): Spectator {
  const group = new THREE.Group();
  const part = (
    geometry: THREE.BufferGeometry,
    x: number,
    y: number,
    z = 0,
  ): THREE.Mesh<THREE.BufferGeometry, THREE.Material> => {
    const mesh = new THREE.Mesh(geometry, SPECTATOR_BODY);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  part(TORSO, 0, 1.0).scale.z = 0.66;
  part(HEAD, 0, 1.66).scale.y = 1.08;
  for (const side of [-1, 1]) {
    part(LEG, side * 0.12, 0.3);
    part(ARM, side * 0.29, 0.93).rotation.z = side * 0.09;
  }
  const eyes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(EYE, glowing('#e8e4d8'));
    eye.scale.y = 1.35;
    eye.position.set(side * 0.075, 1.69, 0.19);
    group.add(eye);
    eyes.push(eye);
  }
  return { group, eyes };
}

export function createBall(): THREE.Mesh {
  const texture = makeTexture(256, 128, (g) => {
    g.fillStyle = '#c96a22';
    g.fillRect(0, 0, 256, 128);
    const rand = rng(12);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = rand() < 0.6 ? 'rgba(60,20,0,0.35)' : 'rgba(255,190,120,0.3)';
      g.fillRect(rand() * 256, rand() * 128, 1, 1);
    }
    g.strokeStyle = '#2a1408';
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(256, 64);
    for (const x of [0, 128, 256]) {
      g.moveTo(x, 0);
      g.lineTo(x, 128);
    }
    for (const x of [64, 192]) {
      for (const side of [-1, 1]) {
        g.moveTo(x, 0);
        g.bezierCurveTo(x + side * 52, 30, x + side * 52, 98, x, 128);
      }
    }
    g.stroke();
  });
  return new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 32, 24),
    new THREE.MeshPhongMaterial({
      map: texture,
      bumpMap: texture,
      // faintly lit from within, so it can still be made out in a blackout
      emissive: '#ffffff',
      emissiveMap: texture,
      emissiveIntensity: 0.06,
      shininess: 24,
      specular: 0x442a18,
    }),
  );
}

/** A little brass key, lying flat. */
export function createKey(): THREE.Group {
  const group = new THREE.Group();
  const brass = new THREE.MeshPhongMaterial({
    color: '#d8a840',
    emissive: '#3a2808',
    shininess: 90,
    specular: 0xffe8a0,
  });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 8, 20), brass);
  bow.position.y = 0.11;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 8), brass);
  shank.position.y = -0.04;
  group.add(bow, shank);
  for (const [y, w] of [
    [-0.13, 0.07],
    [-0.085, 0.045],
  ] as const) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(w, 0.026, 0.016), brass);
    tooth.position.set(w / 2, y, 0);
    group.add(tooth);
  }
  group.add(glowSprite('#ffd870', 0.55));
  return group;
}

export function createItem(id: ItemId): THREE.Group {
  const group = new THREE.Group();
  if (id === 'knife') {
    const outline = new THREE.Shape();
    outline.moveTo(-0.035, 0);
    outline.lineTo(-0.035, 0.3);
    outline.quadraticCurveTo(-0.02, 0.38, 0.03, 0.42);
    outline.quadraticCurveTo(0.06, 0.25, 0.045, 0);
    const blade = new THREE.Mesh(
      new THREE.ExtrudeGeometry(outline, { depth: 0.006, bevelSize: 0.004, bevelThickness: 0.004 }),
      new THREE.MeshPhongMaterial({
        color: '#dfe6f0',
        emissive: '#59606a',
        shininess: 120,
        specular: 0xffffff,
      }),
    );
    blade.position.y = 0.02;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.05), lambert('#b9bccb'));
    const handle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.028, 0.12, 4, 10),
      lambert('#5a3a22'),
    );
    handle.position.y = -0.09;
    group.add(blade, guard, handle, glowSprite('#ffffff', 0.8));
  } else if (id === 'batteries') {
    for (const dx of [-0.08, 0.08]) {
      const cell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.26, 8),
        glowing('#4ac46a'),
      );
      cell.position.x = dx;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.04, 8),
        glowing('#d4d4e0'),
      );
      cap.position.set(dx, 0.15, 0);
      group.add(cell, cap);
    }
    group.add(glowSprite('#7dff9a', 1.1));
  } else {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12),
      glowing('#e8672f'),
    );
    disc.rotation.x = Math.PI / 2;
    group.add(disc, glowSprite('#ff9a5a', 1.1));
  }
  return group;
}

export type IngredientId = 'egg' | 'tomato' | 'lemon' | 'butter';

const INGREDIENT_COLORS: Readonly<Record<IngredientId, string>> = {
  egg: '#f2ead6',
  tomato: '#d8352a',
  lemon: '#f2d23a',
  butter: '#f2e08a',
};

export function createIngredient(id: IngredientId): THREE.Group {
  const group = new THREE.Group();
  const color = INGREDIENT_COLORS[id];
  const mesh =
    id === 'butter'
      ? new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.11), lambert(color))
      : new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lambert(color));
  if (id === 'egg') mesh.scale.set(0.8, 1.15, 0.8);
  if (id === 'lemon') mesh.scale.set(1.2, 0.9, 0.9);
  group.add(mesh, glowSprite(color, 0.7));
  return group;
}

const staticLayer = createLayer(96, 72);
const staticTexture = new THREE.CanvasTexture(staticLayer.canvas);
staticTexture.magFilter = THREE.NearestFilter;
staticTexture.minFilter = THREE.NearestFilter;
staticTexture.colorSpace = THREE.SRGBColorSpace;

let roll = 0;

/** A shared patch of TV snow. Call this every few steps to keep it hissing. */
export function tickStatic(): void {
  const { width, height } = staticLayer.canvas;
  const image = staticLayer.g.createImageData(width, height);
  roll = (roll + 3) % height;
  for (let y = 0; y < height; y++) {
    // scanlines, and a bright band rolling down the tube
    const line = (y % 2 === 0 ? 1 : 0.66) * (Math.abs(y - roll) < 7 ? 1.35 : 1);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const vignette = 1 - 0.7 * ((x / width - 0.5) ** 2 + (y / height - 0.5) ** 2) * 2;
      const v = (40 + Math.random() * 150) * line * vignette;
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = v + 14;
      image.data[i + 3] = 255;
    }
  }
  staticLayer.g.putImageData(image, 0, 0);
  staticTexture.needsUpdate = true;
}

export function staticMaterial(tint = 0xffffff): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: staticTexture, color: tint });
}

/** A screen that bulges slightly, like an old picture tube. */
function tubeGlass(w: number, h: number, depth: number): THREE.PlaneGeometry {
  const geometry = new THREE.PlaneGeometry(w, h, 12, 10);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const u = (position.getX(i) / w) * 2;
    const v = (position.getY(i) / h) * 2;
    position.setZ(i, depth * (1 - u * u) * (1 - v * v));
  }
  return geometry;
}

/** A big old TV on legs. Its screen faces +z; rotate the group to point it where you want. */
export function createPortalTV(label: string, color: string): THREE.Group {
  const group = new THREE.Group();
  const casing = furnitureWood(0x8a6a58);
  const dark = lambert('#14100e');
  const chrome = metal('#9a97a8');
  const add = <T extends THREE.Object3D>(object: T, x: number, y: number, z: number): T => {
    object.position.set(x, y, z);
    group.add(object);
    return object;
  };
  const rounded = (w: number, h: number, d: number, r: number, m: THREE.Material): THREE.Mesh =>
    new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m);

  add(rounded(2.4, 1.9, 1.0, 0.14, casing), 0, 1.15, -0.02);
  add(rounded(1.98, 1.62, 0.08, 0.04, dark), -0.13, 1.15, 0.47);
  add(new THREE.Mesh(tubeGlass(1.8, 1.44, 0.09), staticMaterial()), -0.13, 1.15, 0.516);
  // knobs and speaker slats down the right hand side
  for (const y of [1.78, 1.52]) {
    const knob = add(
      new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 16), chrome),
      1.02,
      y,
      0.52,
    );
    knob.rotation.x = Math.PI / 2;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.02), dark), 1.02, y + 0.02, 0.58);
  }
  for (let i = 0; i < 8; i++)
    add(
      new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.02), dark),
      1.02,
      0.58 + i * 0.09,
      0.49,
    );

  const tag = makeTexture(48, 16, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 48, 16);
    g.fillStyle = '#0a0a12';
    g.fillRect(2, 2, 44, 12);
    text(label, 24, 4, color, { g, s: 1, align: 'center' });
  });
  add(
    new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: tag })),
    -0.1,
    2.35,
    0.2,
  );
  add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), casing), -0.1, 2.1, 0.19);
  for (const x of [-0.95, 0.95]) {
    for (const z of [-0.32, 0.32]) {
      const leg = add(
        new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.035, 0.24, 10), dark),
        x,
        0.1,
        z,
      );
      leg.rotation.z = -Math.sign(x) * 0.2;
    }
  }
  const glow = glowSprite(color, 2.6);
  glow.material.opacity = 0.5;
  add(glow, -0.1, 1.15, 0.9);
  for (const side of [-1, 1]) {
    const ant = add(
      new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.9, 6), chrome),
      side * 0.35 - 0.1,
      2.45,
      -0.1,
    );
    ant.rotation.z = -side * 0.5;
    add(
      new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), chrome),
      side * 0.566 - 0.1,
      2.845,
      -0.1,
    );
  }
  return group;
}

/** A flat sprite of Remy, hovering. */
export function createRemy(): THREE.Sprite {
  const layer = createLayer(24, 32);
  drawRemy(layer.g, 12, 28, {});
  const texture = new THREE.CanvasTexture(layer.canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
  sprite.scale.set(0.45, 0.6, 1);
  return sprite;
}

/** The Host's grinning face, big, as a plane. Update `redraw` each time you want it to move. */
export function createHostScreen(
  w: number,
  h: number,
): { mesh: THREE.Mesh; redraw(t: number): void } {
  const layer = createLayer(64, 40);
  const texture = new THREE.CanvasTexture(layer.canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  return {
    mesh,
    redraw(t) {
      layer.g.fillStyle = '#120a1a';
      layer.g.fillRect(0, 0, 64, 40);
      hostFace(layer.g, 2, 2, 60, 36, { expr: t % 400 > 330 ? 'wink' : 'grin', t });
      texture.needsUpdate = true;
    },
  };
}
