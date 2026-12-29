// How Channel Zero looks. All of it is scenery.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from '../core/engine';
import { staticMaterial } from '../world/actors';
import { glowSprite, glowing, lambert, makeTexture, type World } from '../world/build';
import { block, cable, dust, lightCone, picture, put, rod, tube } from '../world/decor';
import { metal } from '../world/textures';

/** A wall of faint test-card bars, as if the dark itself were a dead channel. */
function barsTexture(): THREE.CanvasTexture {
  const texture = makeTexture(
    64,
    128,
    (g, w, h) => {
      const rand = rng(19);
      g.fillStyle = '#17112e';
      g.fillRect(0, 0, w, h);
      ['#221a44', '#1c2448', '#1a1a3a', '#241844'].forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(i * 16 + 2, 0, 11, h);
      });
      for (let y = 0; y < h; y += 2) {
        g.fillStyle = `rgba(0,0,0,${0.15 + rand() * 0.2})`;
        g.fillRect(0, y, w, 1);
      }
    },
    { x: 8, y: 1 },
  );
  return texture;
}

export function barsMaterial(): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ map: barsTexture() });
}

/** The black glass floor, ruled with light. */
export function floorMaterial(): THREE.MeshPhongMaterial {
  const tile = (bg: string, line: string, fleck: string): THREE.CanvasTexture =>
    makeTexture(
      64,
      64,
      (g) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, 64, 64);
        g.fillStyle = line;
        g.fillRect(0, 0, 64, 1);
        g.fillRect(0, 0, 1, 64);
        const rand = rng(7);
        g.fillStyle = fleck;
        for (let i = 0; i < 30; i++) g.fillRect(rand() * 64, rand() * 64, 1, 1);
      },
      { x: 24, y: 24 },
    );
  return new THREE.MeshPhongMaterial({
    map: tile('#0d0b1a', '#1c3058', '#202a4a'),
    emissive: 0xffffff,
    emissiveMap: tile('#000000', '#122c50', '#0a1020'),
    specular: 0x777799,
    shininess: 70,
  });
}

/** One old set for a stack: a rounded cabinet, a bezel, snow on the glass and two knobs. */
export function stackedTV(tint: number): THREE.Group {
  const group = new THREE.Group();
  const shell = put(
    group,
    new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.24, 1.2, 2, 0.09), lambert('#2c2638')),
    [0, 0, 0],
  );
  shell.name = 'shell';
  block(group, [1.12, 0.94, 0.03], [-0.08, 0.02, 0.6], lambert('#0a0810'));
  put(
    group,
    new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.8), staticMaterial(tint)),
    [-0.08, 0.02, 0.62],
  );
  for (const y of [0.3, 0.1]) {
    const knob = tube(group, 0.05, 0.05, [0.57, y, 0.61], metal('#8a879a'), 10);
    knob.rotation.x = Math.PI / 2;
  }
  return group;
}

export function dressHub(world: World, half: number, tvZ: number): void {
  const { scene } = world;
  const rand = rng(53);
  const lead = lambert('#07060e');
  const chrome = metal('#8a879a');

  // cables from every set, snaking toward the chair
  for (const [x, z] of [
    [-8, 5],
    [8, 5],
    [-8, -3],
    [8, -3],
    [-6.5, tvZ],
    [6.5, tvZ],
  ] as const) {
    cable(
      scene,
      [
        [x, 0.3, z],
        [x * 0.82, 0.03, z * 0.85 + 1.2],
        [x * 0.5, 0.03, z * 0.45 - 0.8 + rand()],
        [x * 0.2, 0.03, 2.6 + rand()],
        [0, 0.03, 2.8],
      ],
      0.045,
      lead,
    );
  }

  // sets left adrift, high up and far off
  for (let i = 0; i < 26; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const along = (rand() - 0.5) * half * 1.8;
    const flip = rand() < 0.5;
    const tv = stackedTV([0x5a5a80, 0x80507a, 0x4a7088][i % 3] ?? 0x666688);
    const scale = 0.35 + rand() * 0.5;
    tv.scale.setScalar(scale);
    tv.position.set(
      flip ? side * (half - 1) : along,
      4.4 + rand() * 4,
      flip ? along : side * (half - 1),
    );
    tv.lookAt(0, 2, 0);
    tv.rotation.z = (rand() - 0.5) * 0.7;
    scene.add(tv);
  }

  // the Host's screen, framed in marquee bulbs
  const top = 9.25;
  const bottom = 4.75;
  for (let i = 0; i <= 14; i++) {
    const x = -3.7 + (i / 14) * 7.4;
    for (const y of [bottom + 0.02, Math.min(8.95, top)]) {
      put(scene, new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glowing('#d890ff')), [
        x,
        y,
        -half + 0.12,
      ]);
    }
  }
  for (const side of [-1, 1]) {
    block(scene, [0.18, 4.3, 0.16], [side * 3.72, 6.95, -half + 0.08], lambert('#2a1c48'));
    // studio door frame
    block(scene, [0.24, 4.5, 0.36], [side * 1.98, 2.25, -half + 0.6], chrome);
    for (let y = 0.5; y < 4.4; y += 0.55) {
      put(scene, new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glowing('#ffcf6a')), [
        side * 1.98,
        y,
        -half + 0.8,
      ]);
    }
  }
  block(scene, [4.2, 0.24, 0.36], [0, 4.46, -half + 0.6], chrome);

  // the armchair's cushions, and a television's remote-sized side table things
  const plush = lambert('#8a2e44');
  for (const [w, h, d, x, y, z] of [
    [1.0, 0.18, 0.8, 0, 0.58, 2.32],
    [0.92, 0.55, 0.14, 0, 0.98, 2.74],
    [0.26, 0.16, 1.02, -0.65, 0.8, 2.4],
    [0.26, 0.16, 1.02, 0.65, 0.8, 2.4],
  ] as const) {
    put(scene, new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.07), plush), [x, y, z]);
  }
  // the standing lamp
  const shade = put(
    scene,
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.42, 0.42, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: '#c89858', side: THREE.DoubleSide }),
    ),
    [3.0, 1.88, 1.2],
  );
  shade.userData['noCast'] = true;
  tube(scene, 0.3, 0.05, [3.0, 0.48, 1.2], chrome, 20);
  lightCone(scene, [3, 1.8, 1.2], [3, 0, 1.2], 1.3, '#ffd98a', 0.1);
  rod(scene, [2.7, 0.46, 1.5], [3.35, 0.46, 0.95], 0.012, chrome);

  // a rug worth the name
  const rug = makeTexture(128, 128, (g) => {
    ['#3a1a2c', '#7a3048', '#3a1a2c', '#c08858', '#3a1a2c', '#5a2038', '#2a1220'].forEach(
      (c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(64, 64, 64 - i * 8, 0, Math.PI * 2);
        g.fill();
      },
    );
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.fillStyle = '#c08858';
      g.fillRect(62 + Math.cos(a) * 44, 62 + Math.sin(a) * 44, 4, 4);
    }
  });
  const round = picture(scene, 6.4, 6.4, [0, 0.03, 1], rug, 0, true);
  round.rotation.x = -Math.PI / 2;
  const mat = round.material as THREE.MeshLambertMaterial;
  mat.transparent = true;
  mat.alphaTest = 0.5;

  // light falling from nowhere onto the chair and each channel
  lightCone(scene, [0, 8.9, 1.4], [0, 0, 1.6], 2.6, '#8a90ff', 0.09);
  for (const [x, c] of [
    [-6.5, '#ffd37a'],
    [6.5, '#7dc4ff'],
  ] as const) {
    lightCone(scene, [x, 8.9, tvZ + 0.6], [x, 0, tvZ + 1], 2, c, 0.1);
    const pool = glowSprite(c, 1.2);
    pool.position.set(x, 0.1, tvZ + 1.4);
    pool.scale.set(3.4, 0.5, 1);
    scene.add(pool);
  }

  dust(scene, [22, 8, 22], 1100, '#a8b0ff', 2);
}
