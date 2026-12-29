// The 3D renderer. It draws at the game's 480×270 size onto a hidden canvas, which is then
// dithered down to a limited palette and copied into the main screen, so 3D scenes keep the
// same chunky pixels as everything else.

import * as THREE from 'three';
import { H, W, ctx } from '../core/engine';
import { BAYER } from '../core/gfx';

let renderer: THREE.WebGLRenderer | null | undefined;
let post: { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } | null = null;

function getRenderer(): THREE.WebGLRenderer | null {
  if (renderer !== undefined) return renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('2D canvas is not available');
    post = { canvas, g };
  } catch {
    renderer = null;
  }
  return renderer;
}

const LEVELS = 11;
const SPREAD = 255 / LEVELS;

/** Is WebGL available? 3D scenes show a message when it is not. */
export function has3D(): boolean {
  return getRenderer() !== null;
}

/** Render the scene and put it on the main screen, dithered to a limited palette. */
export function present(scene: THREE.Scene, camera: THREE.Camera): void {
  const r = getRenderer();
  if (!r || !post) return;
  r.render(scene, camera);
  const { canvas, g } = post;
  g.drawImage(r.domElement, 0, 0);
  const image = g.getImageData(0, 0, W, H);
  const px = image.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const bias = ((BAYER[(y & 3) * 4 + (x & 3)] ?? 0) / 16 - 0.5) * SPREAD * 0.55;
      px[i] = Math.round((px[i] ?? 0) / SPREAD + bias / SPREAD) * SPREAD;
      px[i + 1] = Math.round((px[i + 1] ?? 0) / SPREAD + bias / SPREAD) * SPREAD;
      px[i + 2] = Math.round((px[i + 2] ?? 0) / SPREAD + bias / SPREAD) * SPREAD;
    }
  }
  g.putImageData(image, 0, 0);
  ctx.drawImage(canvas, 0, 0);
}

type PlainMesh = THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;

function isMesh(object: THREE.Object3D): object is PlainMesh {
  return object instanceof THREE.Mesh;
}

/** Free the GPU memory held by everything in a scene. */
export function disposeScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (!isMesh(object)) return;
    const mesh = object;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
      material.dispose();
    }
  });
}
