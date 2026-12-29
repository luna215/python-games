// Scenery that is only there to be looked at. Nothing here can be bumped into.

import * as THREE from 'three';
import { rng } from '../core/engine';
import { glowSprite, glowing, lambert, makeTexture } from './build';

type Vec = readonly [number, number, number];

/** Add a mesh to a parent at a position. */
export function put<T extends THREE.Object3D>(parent: THREE.Object3D, object: T, at: Vec): T {
  object.position.set(...at);
  parent.add(object);
  return object;
}

export function block(
  parent: THREE.Object3D,
  size: Vec,
  at: Vec,
  material: THREE.Material,
): THREE.Mesh {
  return put(parent, new THREE.Mesh(new THREE.BoxGeometry(...size), material), at);
}

export function tube(
  parent: THREE.Object3D,
  radius: number,
  length: number,
  at: Vec,
  material: THREE.Material,
  sides = 12,
): THREE.Mesh {
  return put(
    parent,
    new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, sides), material),
    at,
  );
}

/** A thin rod from one point to another. */
export function rod(
  parent: THREE.Object3D,
  from: Vec,
  to: Vec,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, dir.length(), 6),
    material,
  );
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

/** A sagging cable through some points. */
export function cable(
  parent: THREE.Object3D,
  points: readonly Vec[],
  radius: number,
  material: THREE.Material,
): void {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, points.length * 14, radius, 5),
    material,
  );
  mesh.userData['noCast'] = true;
  parent.add(mesh);
}

/** A flat picture on a wall or prop. It glows by itself unless `lit`. */
export function picture(
  parent: THREE.Object3D,
  w: number,
  h: number,
  at: Vec,
  map: THREE.Texture,
  turn = 0,
  lit = false,
): THREE.Mesh {
  const material = lit
    ? new THREE.MeshLambertMaterial({ map })
    : new THREE.MeshBasicMaterial({ map });
  const mesh = put(parent, new THREE.Mesh(new THREE.PlaneGeometry(w, h), material), at);
  mesh.rotation.y = turn;
  return mesh;
}

/** A visible shaft of light in dusty air, from a lamp toward the floor. */
export function lightCone(
  parent: THREE.Object3D,
  from: Vec,
  to: Vec,
  radius: number,
  color: THREE.ColorRepresentation,
  strength = 0.16,
): THREE.Mesh {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const length = a.distanceTo(b);
  const geometry = new THREE.CylinderGeometry(0.16, radius, length, 24, 1, true);
  geometry.translate(0, -length / 2, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: new THREE.Color(color) },
      strength: { value: strength },
      span: { value: length },
    },
    vertexShader: /* glsl */ `
      uniform float span;
      varying float fall;
      varying vec3 n, v;
      void main() {
        fall = 1.0 + position.y / span;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        n = normalize(normalMatrix * normal);
        v = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 tint;
      uniform float strength;
      varying float fall;
      varying vec3 n, v;
      void main() {
        // thick in the middle, fading to nothing at the edges and the floor
        float edge = pow(abs(dot(normalize(n), normalize(v))), 2.2);
        float near = smoothstep(0.3, 2.5, length(v));
        gl_FragColor = vec4(tint * strength * edge * fall * fall * near, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = put(parent, new THREE.Mesh(geometry, material), from);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.clone().sub(a).normalize());
  return mesh;
}

/** A theatre lamp: a black can with a bright lens, hung from the rig and aimed. */
export function spotCan(parent: THREE.Object3D, at: Vec, aim: Vec, color: string): THREE.Group {
  const can = new THREE.Group();
  const shell = lambert('#1b1a22');
  const body = tube(can, 0.22, 0.46, [0, 0, 0], shell, 14);
  body.rotation.x = Math.PI / 2;
  const lip = put(
    can,
    new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 6, 18), shell),
    [0, 0, 0.23],
  );
  lip.userData['noCast'] = true;
  put(can, new THREE.Mesh(new THREE.CircleGeometry(0.19, 18), glowing(color)), [0, 0, 0.235]);
  for (const side of [-1, 1]) block(can, [0.03, 0.42, 0.05], [side * 0.26, 0.18, 0], shell);
  block(can, [0.55, 0.04, 0.06], [0, 0.4, 0], shell);
  put(parent, can, at);
  can.lookAt(...aim);
  return can;
}

/** A lattice girder along x or z. */
export function truss(
  parent: THREE.Object3D,
  from: Vec,
  to: Vec,
  depth: number,
  material: THREE.Material,
): void {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const step = b.clone().sub(a);
  const count = Math.max(1, Math.round(step.length() / (depth * 2.4)));
  step.divideScalar(count);
  rod(parent, from, to, 0.05, material);
  rod(parent, [a.x, a.y - depth, a.z], [b.x, b.y - depth, b.z], 0.05, material);
  for (let i = 0; i < count; i++) {
    const p = a.clone().addScaledVector(step, i);
    const q = p.clone().add(step);
    const m = p.clone().addScaledVector(step, 0.5);
    rod(parent, [p.x, p.y - depth, p.z], [m.x, m.y, m.z], 0.028, material);
    rod(parent, [m.x, m.y, m.z], [q.x, q.y - depth, q.z], 0.028, material);
  }
}

/** Motes drifting in the air. They move by themselves. */
export function dust(
  parent: THREE.Object3D,
  area: Vec,
  count: number,
  color: THREE.ColorRepresentation,
  seed: number,
): void {
  const rand = rng(seed);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions.set([(rand() - 0.5) * area[0], rand() * area[1], (rand() - 0.5) * area[2]], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color,
      size: 0.016,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  points.frustumCulled = false;
  // Three works out the view matrix after this, so moving here takes effect this frame.
  points.onBeforeRender = () => {
    const t = performance.now() / 1000;
    points.position.set(
      Math.sin(t * 0.11) * 0.5,
      Math.sin(t * 0.23) * 0.18,
      Math.cos(t * 0.09) * 0.5,
    );
    points.updateMatrixWorld();
  };
  parent.add(points);
}

/** A candle with a flame that flickers. */
export function candle(parent: THREE.Object3D, at: Vec): void {
  const group = put(parent, new THREE.Group(), at);
  tube(group, 0.06, 0.03, [0, 0.015, 0], lambert('#8a7a4a'));
  tube(group, 0.022, 0.24, [0, 0.15, 0], lambert('#e8dcc0'), 8);
  const flame = put(
    group,
    new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), glowing('#ffd27a')),
    [0, 0.3, 0],
  );
  flame.scale.y = 1.9;
  const halo = put(group, glowSprite('#ff9a3a', 0.3), [0, 0.31, 0]);
  const phase = at[0] * 7 + at[2] * 3;
  flame.onBeforeRender = () => {
    const t = performance.now() / 1000 + phase;
    halo.scale.setScalar(0.3 + Math.sin(t * 9) * 0.02 + Math.sin(t * 23) * 0.015);
  };
}

/** A banner or poster painted to order. */
export function poster(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  return makeTexture(w, h, draw);
}
