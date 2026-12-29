// Things that live in the channels, built from boxes: the woman with spatula hands, the
// spectators, the ball, the items, and the TVs that lead between channels.

import * as THREE from 'three';
import { createLayer, rng } from '../core/engine';
import { text } from '../core/font';
import { drawRemy, hostFace } from '../game/sprites';
import type { ItemId } from '../game/state';
import { glowSprite, glowing, lambert, makeTexture, textured } from './build';

export interface Woman {
  group: THREE.Group;
  /** Poses her: how far she scrubs, and how far her arms are raised. */
  pose(scrub: number, raised: number): void;
  /** Turn her whole body toward a point on the floor. */
  face(x: number, z: number, rate: number): void;
}

const faceTexture = (): THREE.CanvasTexture =>
  makeTexture(16, 16, (g) => {
    g.fillStyle = '#e6cfb4';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#bfa488';
    g.fillRect(0, 12, 16, 4);
    g.fillStyle = '#0a0608';
    g.fillRect(3, 5, 3, 4);
    g.fillRect(10, 5, 3, 4);
    g.fillStyle = '#7a1f2a';
    g.fillRect(3, 11, 10, 3);
    g.fillStyle = '#f2e8d8';
    for (let x = 4; x < 13; x += 2) g.fillRect(x, 11, 1, 2);
  });

export function createWoman(): Woman {
  const group = new THREE.Group();
  const dress = lambert('#c7a238');
  const skin = lambert('#e6cfb4');
  const hair = lambert('#4a3d33');

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 1.1, 8), dress);
  skirt.position.y = 0.55;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.3), dress);
  torso.position.y = 1.4;
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.7, 0.02), lambert('#e8e0d0'));
  apron.position.set(0, 1.2, 0.16);
  group.add(skirt, torso, apron);

  const head = new THREE.Group();
  head.position.y = 1.98;
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), skin);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), hair);
  back.position.z = -0.09;
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), hair);
  top.position.y = 0.22;
  const bun = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), hair);
  bun.position.set(0, 0.34, -0.12);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.3),
    new THREE.MeshBasicMaterial({ map: faceTexture() }),
  );
  face.position.set(0, -0.02, 0.165);
  head.add(skull, back, top, bun, face);
  group.add(head);

  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.34, 1.6, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.1), skin);
    upper.position.y = -0.27;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6),
      lambert('#b9bccb'),
    );
    handle.position.y = -0.7;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.3, 0.03),
      lambert(side < 0 ? '#e86b3a' : '#b9bccb'),
    );
    blade.position.y = -1.0;
    arm.add(upper, handle, blade);
    group.add(arm);
    arms.push(arm);
  }

  return {
    group,
    pose(scrub, raised) {
      arms.forEach((arm, i) => {
        const swing = Math.sin(scrub * 0.35 + i * 2) * 0.35 * (1 - raised);
        arm.rotation.x = -0.9 * (1 - raised) + swing - raised * 0.4;
        arm.rotation.z = (i === 0 ? 1 : -1) * raised * 1.1;
      });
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

const SPECTATOR_BODY = lambert('#0a0912');

export function createSpectator(): Spectator {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 0.32), SPECTATOR_BODY);
  body.position.y = 0.95;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.25), SPECTATOR_BODY);
  legs.position.y = 0.25;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.3), SPECTATOR_BODY);
  head.position.y = 1.65;
  group.add(body, legs, head);
  const eyes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.1), glowing('#e8e4d8'));
    eye.position.set(side * 0.08, 1.68, 0.16);
    group.add(eye);
    eyes.push(eye);
  }
  return { group, eyes };
}

export function createBall(): THREE.Mesh {
  const texture = makeTexture(64, 32, (g) => {
    g.fillStyle = '#d9772a';
    g.fillRect(0, 0, 64, 32);
    g.fillStyle = '#2a1408';
    g.fillRect(0, 15, 64, 2);
    for (const x of [0, 16, 32, 48]) g.fillRect(x, 0, 2, 32);
  });
  return new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), textured(texture));
}

export function createItem(id: ItemId): THREE.Group {
  const group = new THREE.Group();
  if (id === 'knife') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.012), glowing('#e8eef6'));
    blade.position.y = 0.2;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.04), lambert('#5a3a22'));
    handle.position.y = -0.08;
    group.add(blade, handle, glowSprite('#ffffff', 1.1));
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

const staticLayer = createLayer(48, 36);
const staticTexture = new THREE.CanvasTexture(staticLayer.canvas);
staticTexture.magFilter = THREE.NearestFilter;
staticTexture.minFilter = THREE.NearestFilter;
staticTexture.colorSpace = THREE.SRGBColorSpace;

/** A shared patch of TV snow. Call this every few steps to keep it hissing. */
export function tickStatic(): void {
  const image = staticLayer.g.createImageData(48, 36);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 40 + Math.floor(Math.random() * 150);
    image.data[i] = v;
    image.data[i + 1] = v;
    image.data[i + 2] = v + 10;
    image.data[i + 3] = 255;
  }
  staticLayer.g.putImageData(image, 0, 0);
  staticTexture.needsUpdate = true;
}

export function staticMaterial(tint = 0xffffff): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: staticTexture, color: tint });
}

/** A big old TV on legs. Its screen faces +z; rotate the group to point it where you want. */
export function createPortalTV(label: string, color: string): THREE.Group {
  const group = new THREE.Group();
  const casing = lambert('#3a2f28');
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.9, 1.0), casing);
  body.position.y = 1.15;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), staticMaterial());
  screen.position.set(-0.1, 1.15, 0.51);
  const tag = makeTexture(48, 16, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 48, 16);
    g.fillStyle = '#0a0a12';
    g.fillRect(2, 2, 44, 12);
    text(label, 24, 4, color, { g, s: 1, align: 'center' });
  });
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.34),
    new THREE.MeshBasicMaterial({ map: tag }),
  );
  sign.position.set(-0.1, 2.35, 0.2);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), casing);
  post.position.set(-0.1, 2.1, 0.2);
  const feet = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 0.8), lambert('#1c1612'));
  feet.position.y = 0.1;
  const glow = glowSprite(color, 3.2);
  glow.position.set(-0.1, 1.15, 0.9);
  for (const side of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.9, 0.03), lambert('#8d889c'));
    ant.position.set(side * 0.35 - 0.1, 2.55, -0.1);
    ant.rotation.z = -side * 0.5;
    group.add(ant);
  }
  group.add(body, screen, sign, post, feet, glow);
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

/** A floor of dim light and dark grid for the void between channels. */
export function gridTexture(): THREE.CanvasTexture {
  const random = rng(7);
  return makeTexture(
    32,
    32,
    (g) => {
      g.fillStyle = '#0b0a16';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#1a2a4a';
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
      g.fillStyle = '#10182c';
      for (let i = 0; i < 24; i++)
        g.fillRect(Math.floor(random() * 32), Math.floor(random() * 32), 1, 1);
    },
    { x: 24, y: 24 },
  );
}
