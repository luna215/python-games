// Channel Zero: a hall of dead TVs, a big armchair, the Host grinning from a giant screen, and
// a TV for every channel. Walk into a TV to tune in. The studio door waits for the batteries.

import * as THREE from 'three';
import { setStatic, sfx } from '../core/audio';
import { clamp, rand } from '../core/engine';
import { staticRect } from '../core/gfx';
import type { LevelId } from '../game/state';
import { createHostScreen, createPortalTV, createRemy, tickStatic } from '../world/actors';
import { World, glowSprite, glowing, labelTexture, lambert } from '../world/build';
import { barsMaterial, dressHub, floorMaterial, stackedTV } from './hub-dressing';
import type { Place, PlaceDef, PlaceHost } from './types';

const HALF = 12;
const TV_Z = -10.4;
const PORTALS: ReadonlyArray<{ id: LevelId; x: number; label: string; color: string }> = [
  { id: 'kitchen', x: -6.5, label: 'CH 4', color: '#ffd37a' },
  { id: 'gym', x: 6.5, label: 'CH 5', color: '#7dc4ff' },
];

function create(host: PlaceHost): Place {
  const world = new World(0x05040c, 16, 52);
  const { scene } = world;

  scene.add(new THREE.AmbientLight(0x7a86c8, 2.6));
  const center = new THREE.PointLight(0xaab4ff, 70, 50, 1.2);
  center.position.set(0, 6, 0);
  scene.add(center);

  world.plane(0, 0, 0, HALF * 2, HALF * 2, floorMaterial());
  scene.userData['look'] = {
    exposure: 1,
    shadow: 0x02000a,
    light: 0xf4f0ff,
    saturation: 1.12,
    bloom: 0.5,
  };
  const overheadSpot = new THREE.SpotLight(0xc8ccff, 70, 22, 0.95, 0.8, 1.1);
  overheadSpot.position.set(0, 8.6, -0.5);
  overheadSpot.target.position.set(0, 0, 0.5);
  overheadSpot.castShadow = true;
  overheadSpot.shadow.mapSize.set(1024, 1024);
  overheadSpot.shadow.bias = -0.002;
  overheadSpot.shadow.normalBias = 0.03;
  scene.add(overheadSpot, overheadSpot.target);
  dressHub(world, HALF, TV_Z);
  world.plane(0, 9, 0, HALF * 2, HALF * 2, glowing('#06050e'), 'down');
  world.walls(HALF, HALF, 9, barsMaterial());

  // dead TVs stacked into pillars
  for (const [px, pz] of [
    [-8, 5],
    [8, 5],
    [-8, -3],
    [8, -3],
  ] as const) {
    for (let i = 0; i < 6; i++) {
      const tv = stackedTV(i % 2 ? 0x55557a : 0x3e3e60);
      tv.position.set(px + (i % 2) * 0.1, i * 1.3 + 0.65, pz);
      // turned to face the chair, more or less
      tv.rotation.y = Math.atan2(-px, 1 - pz) + (i % 3) * 0.16 - 0.16;
      scene.add(tv);
    }
    world.box({ x: px, z: pz, w: 1.4, h: 7.8, d: 1.2, material: lambert('#000') }).visible = false;
  }

  // a living room that does not belong here
  const fabric = lambert('#7a2a3c');
  world.box({ x: 0, z: 2.4, w: 1.1, h: 0.5, d: 1.0, material: fabric });
  world.box({ x: 0, z: 2.9, y: 0.5, w: 1.1, h: 0.7, d: 0.2, material: fabric });
  world.box({ x: -0.65, z: 2.4, w: 0.2, h: 0.75, d: 1.0, material: fabric });
  world.box({ x: 0.65, z: 2.4, w: 0.2, h: 0.75, d: 1.0, material: fabric });
  world.box({ x: 3.0, z: 1.2, w: 0.9, h: 0.45, d: 0.9, material: lambert('#4a3424') });
  world.box({
    x: 3.0,
    z: 1.2,
    y: 0.45,
    w: 0.08,
    h: 1.3,
    d: 0.08,
    material: lambert('#2a2a30'),
    solid: false,
  });
  const lampGlow = glowSprite('#ffd98a', 3);
  lampGlow.position.set(3.0, 1.9, 1.2);
  scene.add(lampGlow);
  const lamp = new THREE.PointLight(0xffd98a, 16, 9, 1.5);
  lamp.position.set(3, 1.8, 1.2);
  scene.add(lamp);

  // the Host, watching
  const hostScreen = createHostScreen(7, 4.4);
  hostScreen.mesh.position.set(0, 7, -HALF + 0.05);
  scene.add(hostScreen.mesh);
  const hostLight = new THREE.PointLight(0xc080ff, 40, 24, 1.4);
  hostLight.position.set(0, 6, -9);
  scene.add(hostLight);

  // TVs to the channels
  const tvFronts: Array<{ id: LevelId; x: number; z: number }> = [];
  for (const portal of PORTALS) {
    const tv = createPortalTV(portal.label, portal.color);
    tv.position.set(portal.x, 0, TV_Z);
    scene.add(tv);
    world.box({ x: portal.x, z: TV_Z, w: 2.4, h: 2.0, d: 1.0, material: lambert('#000') }).visible =
      false;
    tvFronts.push({ id: portal.id, x: portal.x - 0.1, z: TV_Z + 1.3 });
    const wash = new THREE.PointLight(new THREE.Color(portal.color), 20, 10, 1.5);
    wash.position.set(portal.x, 1.6, TV_Z + 1.6);
    scene.add(wash);
  }

  // the studio door
  world.box({
    x: 0,
    z: -HALF + 0.25,
    w: 3.8,
    h: 4.5,
    d: 0.5,
    material: lambert('#0c0a14'),
    solid: false,
  });
  const panelMat = lambert('#3a1014');
  const panels = [-1, 1].map((side) => {
    const mesh = world.box({
      x: side * 0.76,
      z: -HALF + 0.6,
      w: 1.5,
      h: 4.1,
      d: 0.2,
      material: panelMat,
    });
    return { mesh, side, block: world.lastBox() };
  });
  const noPower = labelTexture('NO POWER', '#ff5a4a', '#1a0608', 64, 16, 1);
  const onAir = labelTexture('ON AIR', '#7dff9a', '#06180c', 64, 16, 1);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.55),
    new THREE.MeshBasicMaterial({ map: noPower }),
  );
  sign.position.set(0, 4.75, -HALF + 0.55);
  scene.add(sign);

  let open = host.has('batteries') ? 1 : 0;
  let opening = false;
  const setOpen = (k: number): void => {
    for (const p of panels) p.mesh.position.x = p.side * (0.76 + 1.5 * k);
  };
  const unblock = (): void => {
    for (const { block } of panels) {
      const i = world.boxes.indexOf(block);
      if (i >= 0) world.boxes.splice(i, 1);
    }
  };
  if (open === 1) {
    setOpen(1);
    unblock();
    sign.material = new THREE.MeshBasicMaterial({ map: onAir });
  }

  const remy = createRemy();
  scene.add(remy);

  const from = host.from;
  const front = tvFronts.find((tv) => tv.id === from);
  const spawn = front ? { x: front.x, z: front.z + 3.2, yaw: Math.PI } : { x: 0, z: 9, yaw: 0 };
  setStatic(0.02);

  if (host.arrive) host.caption('REMY', 'Luna! Pick a channel. There has to be a way home.', 300);
  const justPowered = host.has('batteries') && from === 'gym';
  if (justPowered) {
    open = 0;
    setOpen(0);
    opening = true;
  }

  function update(): void {
    const { player } = host;
    for (const tv of tvFronts) {
      if (Math.hypot(player.x - tv.x, player.z - tv.z) < 1.15) host.travel(tv.id, { from: tv.id });
    }
    if (opening) {
      if (host.t === 70) {
        host.caption('REMY', 'The studio door. It has power now.', 220);
        sfx('door');
      }
      if (host.t > 70 && open < 1) {
        open = Math.min(1, open + 0.01);
        setOpen(open);
        if (open >= 1) {
          unblock();
          sign.material = new THREE.MeshBasicMaterial({ map: onAir });
          opening = false;
        }
      }
    }
    if (open >= 1 && player.z < -HALF + 1.4 && Math.abs(player.x) < 1.6) host.travel('boss');
    if (
      open < 1 &&
      !opening &&
      player.z < -HALF + 2.2 &&
      Math.abs(player.x) < 2 &&
      host.t % 300 === 0
    )
      host.caption('LUNA', 'No power. The screen says NO POWER.', 180);
  }

  function beforeDraw(): void {
    const { player } = host;
    if (host.t % 3 === 0) tickStatic();
    if (host.t % 6 === 0) hostScreen.redraw(host.t);
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    const wantX = player.x + cos * 1.5 - sin * 2.4;
    const wantZ = player.z - sin * 1.5 - cos * 2.4;
    remy.position.x += (wantX - remy.position.x) * 0.04;
    remy.position.z += (wantZ - remy.position.z) * 0.04;
    remy.position.y = clamp(1.7 + Math.sin(host.t * 0.05) * 0.1, 0, 3);
    center.intensity = 70 + Math.sin(host.t * 0.07) * 4;
  }

  return {
    world,
    spawn,
    bounds: { x: HALF, z: HALF },
    update,
    reset() {
      /* nothing in Channel Zero can hurt her */
    },
    beforeDraw,
    drawOverlay(g) {
      if (Math.random() < 0.02) staticRect(g, 0, rand(0, 270), 480, 2, 0.35);
    },
  };
}

export const hub: PlaceDef = {
  id: 'hub',
  num: 0,
  title: 'CHANNEL ZERO',
  hint: 'Every TV is a way out.',
  music: 'hub',
  dread: 0.2,
  create,
};
