// Channel 5: an abandoned gymnasium with one basketball in the middle of the floor. Whoever
// is in the bleachers only moves when the lights are out. The ball needs the knife from
// Channel 4 to be cut open.

import * as THREE from 'three';
import { hush, setDread, sfx } from '../core/audio';
import { H, W, clamp, input, irand, rand, type Ctx } from '../core/engine';
import { drect, rect } from '../core/gfx';
import {
  createBall,
  createPortalTV,
  createSpectator,
  tickStatic,
  type Spectator,
} from '../world/actors';
import { World, glowSprite, glowing, lambert, makeTexture, textured } from '../world/build';
import type { Place, PlaceDef, PlaceHost } from './types';

type Lights = 'on' | 'flicker' | 'off';

const HALF_X = 13;
const HALF_Z = 8;
const WALK_SPEED = 2.2;
const CHASE_SPEED = 3.5;
const WAKE_RANGE = 14;
const CUT_FRAMES = 100;
const BOUNCE_FRAMES = 52;
const MAX_WALKERS = 14;
const FIRST_LIGHTS = 600;

interface Walker {
  actor: Spectator;
  active: boolean;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
}

function courtTexture(): THREE.CanvasTexture {
  return makeTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#a8763a';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) {
      g.fillStyle = x % 8 === 0 ? '#b8823f' : '#9a6a32';
      g.fillRect(x, 0, 1, h);
    }
    g.strokeStyle = '#e8e4d8';
    g.lineWidth = 1;
    g.strokeRect(6.5, 6.5, w - 13, h - 13);
    g.beginPath();
    g.moveTo(w / 2, 6);
    g.lineTo(w / 2, h - 6);
    g.stroke();
    g.beginPath();
    g.arc(w / 2, h / 2, 14, 0, Math.PI * 2);
    g.stroke();
    for (const side of [0, 1]) {
      const x = side === 0 ? 6 : w - 6 - 38;
      g.strokeRect(x + 0.5, h / 2 - 12.5, 38, 24);
    }
  });
}

function create(host: PlaceHost): Place {
  const world = new World(0x020308, 8, 28);
  const { scene } = world;
  const { player } = host;

  const ambient = new THREE.AmbientLight(0x8890a8, 2.2);
  scene.add(ambient);
  const overhead = new THREE.PointLight(0xfff0c8, 110, 30, 1.2);
  overhead.position.set(0, 6, 0);
  scene.add(overhead);
  const lamp = new THREE.PointLight(0xffe0b0, 0, 8, 1.5);
  scene.add(lamp);

  world.plane(0, 0, 0, HALF_X * 2, HALF_Z * 2, textured(courtTexture()));
  world.plane(0, 7.5, 0, HALF_X * 2, HALF_Z * 2, glowing('#020204'), 'down');
  world.walls(HALF_X, HALF_Z, 7.5, lambert('#2e3a38'));

  const fixtureOn = glowing('#fff2c8');
  const fixtureOff = glowing('#1a1a20');
  const fixtures: THREE.Mesh[] = [];
  for (const x of [-9, -3, 3, 9]) {
    for (const z of [-3, 3]) {
      fixtures.push(
        world.box({ x, y: 7.2, z, w: 2.2, h: 0.2, d: 0.5, material: fixtureOn, solid: false }),
      );
    }
  }
  for (const x of [-8, -2.7, 2.7, 8]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), glowing('#0a1426'));
    pane.position.set(x, 5.6, -HALF_Z + 0.02);
    scene.add(pane);
  }

  // hoops
  for (const side of [-1, 1]) {
    world.box({ x: side * 12.7, z: 0, w: 0.15, h: 3.1, d: 0.15, material: lambert('#4a4a52') });
    world.box({
      x: side * 12.45,
      y: 2.55,
      z: 0,
      w: 0.08,
      h: 1.0,
      d: 1.8,
      material: lambert('#d8d8e0'),
      solid: false,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.025, 6, 14), glowing('#e8572a'));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(side * 12.1, 2.9, 0);
    scene.add(rim);
  }

  // bleachers, empty
  const wood = lambert('#5a3a22');
  for (let i = 0; i < 5; i++) {
    const front = 4.6 + 0.75 * i;
    const h = 0.4 * (i + 1);
    world.box({ x: 0, z: (front + HALF_Z) / 2, w: 20, h, d: HALF_Z - front, material: wood });
  }

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 1.4),
    new THREE.MeshBasicMaterial({
      map: makeTexture(48, 22, (g) => {
        g.fillStyle = '#10100c';
        g.fillRect(0, 0, 48, 22);
        g.fillStyle = '#c8321e';
        g.fillRect(8, 6, 8, 10);
        g.fillRect(32, 6, 8, 10);
        g.fillStyle = '#10100c';
        g.fillRect(10, 8, 4, 6);
        g.fillRect(34, 8, 4, 6);
        g.fillStyle = '#c8321e';
        g.fillRect(23, 9, 2, 2);
        g.fillRect(23, 13, 2, 2);
      }),
    }),
  );
  board.position.set(0, 5, -HALF_Z + 0.03);
  scene.add(board);

  // the way back
  const exit = createPortalTV('CH 0', '#9aa4c8');
  exit.position.set(-12.3, 0, 0);
  exit.rotation.y = Math.PI / 2;
  scene.add(exit);
  world.box({ x: -12.3, z: 0, w: 1.0, h: 2.0, d: 2.4, material: lambert('#000') }).visible = false;
  const exitFront = { x: -11.0, z: 0 };

  // the ball
  const ball = createBall();
  ball.position.set(0, 0.36, 0);
  scene.add(ball);
  const ballGlow = glowSprite('#ffd8a0', 2.4);
  ballGlow.position.set(0, 0.6, 0);
  scene.add(ballGlow);

  // the ones that walk. Nobody is here at first: they turn up as the room stays lit and dark.
  const walkers: Walker[] = Array.from({ length: MAX_WALKERS }, () => {
    const actor = createSpectator();
    actor.group.visible = false;
    scene.add(actor.group);
    return { actor, active: false, homeX: 0, homeZ: 0, x: 0, z: 0 };
  });

  function placeWalker(w: Walker, from: { x: number; z: number }): void {
    let x = 0;
    let z = 0;
    for (let i = 0; i < 40; i++) {
      x = rand(-10.5, 10.5);
      z = rand(-6.5, 3.8);
      if (Math.hypot(x - from.x, z - from.z) >= 7 && Math.hypot(x, z) >= 2.5) break;
    }
    w.homeX = x;
    w.homeZ = z;
    w.x = x;
    w.z = z;
  }

  const spawnPoint = { x: -8, z: 0 };
  let lights: Lights = 'on';
  let timer = FIRST_LIGHTS;
  let blackouts = 0;
  let cutting = 0;
  let popped = host.has('batteries');
  let chase = false;
  let noticedFirst = false;
  let nag = 0;

  if (popped) {
    ball.scale.y = 0.15;
    ball.position.y = 0.06;
    ballGlow.visible = false;
  }

  const lit = (): boolean => lights === 'on' || (lights === 'flicker' && (host.t >> 2) % 2 === 0);

  function applyLights(): void {
    const on = lit();
    ambient.intensity = on ? 2.2 : 0.12;
    overhead.intensity = on ? 110 : 0;
    lamp.intensity = on ? 0 : 14;
    for (const f of fixtures) f.material = on ? fixtureOn : fixtureOff;
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = on ? 8 : 4;
      scene.fog.far = on ? 28 : 16;
    }
  }

  function nextLights(): void {
    if (lights === 'on') {
      lights = 'flicker';
      timer = 36;
      sfx('flicker');
    } else if (lights === 'flicker') {
      lights = 'off';
      timer = chase ? 60 : Math.min(170, irand(70, 100) + blackouts * 8);
      blackouts++;
      sfx('lightsOut');
    } else {
      lights = 'on';
      timer = chase ? 20 : Math.max(220, irand(300, 420) - blackouts * 20);
      sfx('lightsOn');
      if (!chase) {
        const arrivals = 1 + (blackouts > 3 ? 1 : 0) + (blackouts > 6 ? 1 : 0);
        let added = 0;
        for (const w of walkers) {
          if (w.active || added >= arrivals) continue;
          w.active = true;
          placeWalker(w, player);
          added++;
        }
      }
    }
  }

  function reset(): void {
    lights = 'on';
    timer = 300;
    cutting = 0;
    for (const w of walkers) {
      w.x = w.homeX;
      w.z = w.homeZ;
      if (w.active && Math.hypot(w.homeX - spawnPoint.x, w.homeZ - spawnPoint.z) < 6) {
        placeWalker(w, spawnPoint);
      }
    }
    if (chase) {
      lights = 'off';
      timer = 60;
      hush(true);
    }
  }

  function finishCut(): void {
    popped = true;
    cutting = 0;
    ball.scale.y = 0.15;
    ball.position.y = 0.06;
    ballGlow.visible = false;
    host.collect('batteries');
    host.shake = 5;
    chase = true;
    let awake = walkers.filter((w) => w.active).length;
    for (const w of walkers) {
      if (awake >= 7) break;
      if (w.active) continue;
      w.active = true;
      placeWalker(w, player);
      awake++;
    }
    lights = 'off';
    timer = 60;
    sfx('lightsOut');
    sfx('scare');
    hush(true);
    setDread(0.9);
  }

  function update(): void {
    const dx0 = ball.position.x - player.x;
    const dz0 = ball.position.z - player.z;
    const ballDist = Math.hypot(dx0, dz0);

    if (!popped && host.t % BOUNCE_FRAMES === 0) {
      const side = dx0 * Math.cos(player.yaw) - dz0 * Math.sin(player.yaw);
      sfx('bounce', { vol: clamp(1 - ballDist / 22, 0.04, 1), pan: clamp(side / 8, -1, 1) });
    }

    if (nag > 0) nag--;
    if (!popped && ballDist < 2.1) {
      if (host.has('knife')) {
        host.prompt('HOLD E  CUT IT OPEN');
        if (input.down('act')) {
          cutting++;
          if (cutting % 10 === 0) sfx('scrub');
          host.shake = Math.max(host.shake, 0.6);
          if (cutting >= CUT_FRAMES) finishCut();
        } else {
          cutting = Math.max(0, cutting - 3);
        }
      } else {
        host.prompt('E  EXAMINE');
        if (input.hit('act') && nag === 0) {
          nag = 160;
          host.caption('LUNA', 'It is full. Something is inside. I need something sharp.', 200);
        }
      }
    } else {
      cutting = Math.max(0, cutting - 3);
    }

    timer--;
    if (timer <= 0) nextLights();

    if (!lit()) {
      const speed = (chase ? CHASE_SPEED : Math.min(3.1, WALK_SPEED + blackouts * 0.1)) / 60;
      for (const w of walkers) {
        if (!w.active) continue;
        const dx = player.x - w.x;
        const dz = player.z - w.z;
        const dist = Math.hypot(dx, dz);
        if (!chase && dist > WAKE_RANGE) continue;
        w.x += (dx / (dist || 1)) * speed;
        w.z += (dz / (dist || 1)) * speed;
        if (host.t % 18 === 0 && dist < WAKE_RANGE) {
          const side = dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw);
          sfx('footfall', {
            vol: clamp(1 - dist / WAKE_RANGE, 0.1, 0.8),
            pan: clamp(side / -8, -1, 1),
          });
        }
      }
    }
    for (const w of walkers) {
      if (w.active && Math.hypot(player.x - w.x, player.z - w.z) < 0.75) {
        host.kill('spectator');
        return;
      }
    }

    if (
      !noticedFirst &&
      !lit() &&
      walkers.some(
        (w) =>
          w.active &&
          Math.hypot(player.x - w.x, player.z - w.z) < 9 &&
          Math.hypot(w.x - w.homeX, w.z - w.homeZ) > 0.5,
      )
    ) {
      noticedFirst = true;
      host.caption('REMY', 'That one is closer than it was. KEEP MOVING.', 220);
    }

    if (Math.hypot(player.x - exitFront.x, player.z - exitFront.z) < 1.15)
      host.travel('hub', { from: 'gym' });
  }

  function beforeDraw(): void {
    applyLights();
    lamp.position.set(player.x, player.eyeHeight, player.z);
    if (!popped) {
      const k = (host.t % BOUNCE_FRAMES) / BOUNCE_FRAMES;
      const lift = cutting > 0 ? 0 : Math.abs(Math.sin(k * Math.PI)) * 0.55;
      ball.position.y = 0.36 + lift;
      ball.position.x = cutting > 0 ? (Math.random() - 0.5) * 0.04 : 0;
    }
    for (const w of walkers) {
      w.actor.group.visible = w.active;
      w.actor.group.position.set(w.x, 0, w.z);
      w.actor.group.rotation.y = Math.atan2(player.x - w.x, player.z - w.z);
      const close = Math.hypot(player.x - w.x, player.z - w.z) < 3;
      for (const eye of w.actor.eyes) {
        const material = eye.material;
        if (material instanceof THREE.MeshBasicMaterial)
          material.color.set(close && !lit() ? '#ff4a3a' : '#e8e4d8');
      }
    }
    if (host.t % 3 === 0) tickStatic();
  }

  function drawOverlay(g: Ctx): void {
    if (!lit()) drect(g, 0, 0, W, H, '#000008', chase ? 0.1 : 0.2);
    if (chase) drect(g, 0, 0, W, H, '#3a0000', 0.1 + Math.sin(host.t * 0.12) * 0.04);
    if (cutting > 0) {
      const k = cutting / CUT_FRAMES;
      rect(g, W / 2 - 31, 184, 62, 7, '#140f1c');
      rect(g, W / 2 - 30, 185, Math.round(60 * k), 5, '#ffd37a');
    }
  }

  return {
    world,
    spawn: { x: -8, z: 0, yaw: -Math.PI / 2 },
    bounds: { x: HALF_X, z: HALF_Z },
    update,
    reset,
    beforeDraw,
    drawOverlay,
  };
}

export const gym: PlaceDef = {
  id: 'gym',
  num: 5,
  title: 'THE GYMNASIUM',
  hint: 'They only move when the lights are out.',
  music: 'gym',
  dread: 0.6,
  create,
};
