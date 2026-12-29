// Building blocks for 3D rooms: pixel-art textures, a world that keeps track of what can be
// walked into, and a few small parts every room shares.

import * as THREE from 'three';
import { createLayer, rng, type Ctx } from '../core/engine';
import { text } from '../core/font';
import type { Aabb } from './physics';

export function makeTexture(
  w: number,
  h: number,
  draw: (g: Ctx, w: number, h: number) => void,
  repeat?: { x: number; y: number },
): THREE.CanvasTexture {
  const layer = createLayer(w, h);
  draw(layer.g, w, h);
  const texture = new THREE.CanvasTexture(layer.canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat.x, repeat.y);
  }
  return texture;
}

/** Speckle over a flat colour, for floors and walls. */
export function grain(
  base: string,
  speck: string[],
  seed: number,
  amount = 0.18,
): (g: Ctx, w: number, h: number) => void {
  return (g, w, h) => {
    const rand = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (rand() > amount) continue;
        g.fillStyle = speck[Math.floor(rand() * speck.length)] ?? base;
        g.fillRect(x, y, 1, 1);
      }
    }
  };
}

/** A texture with a line of pixel text on a flat colour. */
export function labelTexture(
  label: string,
  fg: string,
  bg: string,
  w = 64,
  h = 24,
  scale = 2,
): THREE.CanvasTexture {
  return makeTexture(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    text(label, w / 2, h / 2 - 3.5 * scale, fg, { g, s: scale, align: 'center' });
  });
}

const materials = new Map<string, THREE.MeshLambertMaterial>();

/** A shared plain-colour material. */
export function lambert(color: number | string): THREE.MeshLambertMaterial {
  const key = String(color);
  let m = materials.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color });
    materials.set(key, m);
  }
  return m;
}

export function glowing(color: number | string): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color });
}

export function textured(map: THREE.Texture, emissive = 0): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map });
  if (emissive > 0) {
    m.emissive = new THREE.Color(0xffffff);
    m.emissiveMap = map;
    m.emissiveIntensity = emissive;
  }
  return m;
}

/** A soft round glow that always faces the camera. */
export function glowSprite(color: string, size: number): THREE.Sprite {
  const texture = makeTexture(32, 32, (g) => {
    const gradient = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 32, 32);
  });
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  sprite.scale.set(size, size, 1);
  return sprite;
}

export interface BoxSpec {
  /** Centre of the box on the floor, and its base height. */
  x: number;
  y?: number;
  z: number;
  w: number;
  h: number;
  d: number;
  material: THREE.Material | THREE.Material[];
  /** Can the player bump into and stand on it? Default yes. */
  solid?: boolean;
  /** Does it hide the player from whatever is hunting them? Default: solid boxes taller than 1.2. */
  hides?: boolean;
}

export class World {
  readonly scene = new THREE.Scene();
  readonly boxes: Aabb[] = [];
  readonly camera = new THREE.PerspectiveCamera(72, 480 / 270, 0.05, 80);

  constructor(sky: number, near: number, far: number) {
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(sky, near, far);
    this.camera.rotation.order = 'YXZ';
  }

  box(spec: BoxSpec): THREE.Mesh {
    const { x, z, w, h, d, material, solid = true } = spec;
    const y = spec.y ?? 0;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y + h / 2, z);
    this.scene.add(mesh);
    if (solid) {
      this.boxes.push({
        x0: x - w / 2,
        y0: y,
        z0: z - d / 2,
        x1: x + w / 2,
        y1: y + h,
        z1: z + d / 2,
        blocksSight: spec.hides ?? (y < 1.2 && y + h > 1.2),
      });
    }
    return mesh;
  }

  /** The collider of the box added most recently. */
  lastBox(): Aabb {
    const box = this.boxes[this.boxes.length - 1];
    if (!box) throw new Error('No box has been added yet');
    return box;
  }

  /** A flat floor or ceiling. */
  plane(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    material: THREE.Material,
    facing: 'up' | 'down' = 'up',
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    mesh.rotation.x = facing === 'up' ? -Math.PI / 2 : Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    return mesh;
  }

  /** Four walls around the room, as thin solid boxes. */
  walls(halfX: number, halfZ: number, height: number, material: THREE.Material): void {
    const t = 0.5;
    this.box({ x: 0, z: -halfZ - t / 2, w: halfX * 2 + t * 2, h: height, d: t, material });
    this.box({ x: 0, z: halfZ + t / 2, w: halfX * 2 + t * 2, h: height, d: t, material });
    this.box({ x: -halfX - t / 2, z: 0, w: t, h: height, d: halfZ * 2, material });
    this.box({ x: halfX + t / 2, z: 0, w: t, h: height, d: halfZ * 2, material });
  }
}
