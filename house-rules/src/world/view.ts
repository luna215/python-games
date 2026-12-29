// The 3D renderer. It draws onto a hidden canvas at the screen's full resolution, runs the
// picture through bloom and a film-like grade with a fine ordered dither, and copies the
// result into the main screen.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { H, RES, W, ctx, isTouch } from '../core/engine';
import { isHighQuality } from './quality';

/** How a place is graded. Put one in `scene.userData.look`. */
export interface Look {
  exposure: number;
  /** Colour pushed into the shadows. */
  shadow: THREE.ColorRepresentation;
  /** Colour the highlights lean toward. */
  light: THREE.ColorRepresentation;
  saturation: number;
  bloom: number;
}

const PLAIN: Look = { exposure: 1, shadow: 0x000000, light: 0xffffff, saturation: 1, bloom: 0.5 };

const Grade = {
  uniforms: {
    tDiffuse: { value: null },
    exposure: { value: 1 },
    shadow: { value: new THREE.Color() },
    light: { value: new THREE.Color() },
    saturation: { value: 1 },
    time: { value: 0 },
    size: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float exposure, saturation, time;
    uniform vec3 shadow, light;
    uniform vec2 size;
    varying vec2 vUv;

    float bayer2(vec2 p) { p = floor(p); return fract(p.x / 2.0 + p.y * p.y * 0.75); }
    float bayer4(vec2 p) { return bayer2(0.5 * p) * 0.25 + bayer2(p); }

    void main() {
      // a touch of lens colour fringing toward the corners
      vec2 off = vUv - 0.5;
      vec2 split = off * dot(off, off) * 0.008;
      vec3 c;
      c.r = texture2D(tDiffuse, vUv - split).r;
      c.g = texture2D(tDiffuse, vUv).g;
      c.b = texture2D(tDiffuse, vUv + split).b;
      c *= exposure;

      // roll bright areas off softly instead of clipping them flat
      vec3 over = max(c - 0.65, 0.0);
      c = min(c, vec3(0.65)) + 0.35 * (over / (over + 0.35));

      c = pow(max(c, 0.0), vec3(1.0 / 2.2));
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(lum), c, saturation);
      c += shadow * (1.0 - smoothstep(0.0, 0.55, lum));
      c *= mix(vec3(1.0), light, smoothstep(0.25, 0.95, lum));

      vec2 px = vUv * size;
      float grain = fract(sin(dot(px + fract(time) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
      c += (grain - 0.5) * 0.028;

      const float levels = 40.0;
      c = floor(c * levels + bayer4(px) + 0.03) / levels;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

interface Pipeline {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  view: RenderPass;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
  high: boolean;
}

let pipeline: Pipeline | null | undefined;
let frame = 0;

function build(): Pipeline | null {
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setPixelRatio(1);
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: isTouch ? 2 : 4,
    });
    const composer = new EffectComposer(renderer, target);
    const view = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.5, 0.4, 0.98);
    const grade = new ShaderPass(Grade);
    composer.addPass(view);
    composer.addPass(bloom);
    composer.addPass(grade);
    // `high` starts wrong on purpose, so that the first frame sizes everything.
    return { renderer, composer, view, bloom, grade, high: !isHighQuality() };
  } catch {
    return null;
  }
}

function getPipeline(): Pipeline | null {
  if (pipeline === undefined) pipeline = build();
  return pipeline;
}

/** Returns true when the setting has just changed. */
function applyQuality(p: Pipeline): boolean {
  const high = isHighQuality();
  if (p.high === high) return false;
  p.high = high;
  const scale = high ? RES : 1;
  p.renderer.setSize(W * scale, H * scale, false);
  p.composer.setSize(W * scale, H * scale);
  (p.grade.uniforms['size']?.value as THREE.Vector2).set(W * scale, H * scale);
  p.bloom.enabled = high;
  p.renderer.shadowMap.enabled = high;
  return true;
}

/** Shaders are built with or without shadows, so a change of setting rebuilds them. */
function rebuildMaterials(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (!isMesh(object)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material])
      material.needsUpdate = true;
  });
}

/** Is WebGL available? 3D scenes show a message when it is not. */
export function has3D(): boolean {
  return getPipeline() !== null;
}

type PlainMesh = THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;

function isMesh(object: THREE.Object3D): object is PlainMesh {
  return object instanceof THREE.Mesh;
}

/** Everything that reacts to light also casts and catches shadows. */
function prepare(scene: THREE.Scene): boolean {
  if (scene.userData['prepared'] === true) return false;
  scene.userData['prepared'] = true;
  scene.traverse((object) => {
    if (!isMesh(object)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const lit = materials.every(
      (m) => m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshPhongMaterial,
    );
    if (!lit) return;
    object.castShadow = object.userData['noCast'] !== true;
    object.receiveShadow = true;
  });
  return true;
}

/** Render the scene and put it on the main screen. */
export function present(scene: THREE.Scene, camera: THREE.Camera): void {
  const p = getPipeline();
  if (!p) return;
  const changed = applyQuality(p);
  if (changed) rebuildMaterials(scene);
  // Shadows cost a whole extra draw of the room, so redraw them every other frame.
  const fresh = prepare(scene);
  p.renderer.shadowMap.needsUpdate = fresh || changed || ++frame % 2 === 0;
  const look = (scene.userData['look'] as Look | undefined) ?? PLAIN;
  const u = p.grade.uniforms;
  u['exposure']!.value = look.exposure;
  (u['shadow']!.value as THREE.Color).set(look.shadow).convertLinearToSRGB();
  (u['light']!.value as THREE.Color).set(look.light).convertLinearToSRGB();
  u['saturation']!.value = look.saturation;
  u['time']!.value = (performance.now() / 1000) % 100;
  p.bloom.strength = look.bloom;
  p.view.scene = scene;
  p.view.camera = camera;
  p.composer.render();
  ctx.drawImage(p.renderer.domElement, 0, 0, W, H);
}

/** Free the GPU memory held by everything in a scene. */
export function disposeScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (object instanceof THREE.Light) object.dispose();
    if (object instanceof THREE.Points || object instanceof THREE.Sprite) {
      (object.material as THREE.Material).dispose();
      if (object instanceof THREE.Points) (object.geometry as THREE.BufferGeometry).dispose();
    }
    if (!isMesh(object)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      for (const slot of ['map', 'bumpMap', 'emissiveMap'] as const) {
        const texture = (material as unknown as Record<string, unknown>)[slot];
        if (texture instanceof THREE.Texture) texture.dispose();
      }
      material.dispose();
    }
  });
}
