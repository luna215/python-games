// The shared runner for every place Luna can walk around in 3D: Channel Zero and the channels.
// It owns the camera, the body, deaths and respawns, captions and the HUD; each place plugs in
// its own room and rules (see src/places).

import { hush, music, setDread, setStatic, sfx } from '../core/audio';
import {
  H,
  W,
  ctx,
  input,
  isLocked,
  isTouch,
  rand,
  setControls,
  setCRT,
  type Ctx,
} from '../core/engine';
import { LINE, text, wrap } from '../core/font';
import { INK, fade, rect, staticScreen, vignette } from '../core/gfx';
import { itemTray, osd } from '../game/hud';
import { drawWomanFace } from '../game/sprites';
import {
  game,
  go,
  save,
  type ItemId,
  type PlaceId,
  type Scene,
  type SceneOptions,
} from '../game/state';
import { PLACES } from '../places';
import type { Interactable, PlaceHost, Spawn } from '../places/types';
import { disposeScene, has3D, present } from './view';
import { FirstPerson } from './physics';

const DEAD_FRAMES = 80;
const REACH = 2.6;
const FACING = 0.8;

type Phase = 'play' | 'dead' | 'leaving';

interface Caption {
  who: string;
  color: string;
  text: string;
  frames: number;
}

export default function worldScene({ id = 'hub', from, arrive }: SceneOptions): Scene {
  const placeId: PlaceId = id;
  const def = PLACES[placeId];
  let spawn: Spawn = { x: 0, z: 0, yaw: 0 };
  const player = new FirstPerson(0, 0, 0);
  const interactables: Interactable[] = [];
  const captions: Caption[] = [];

  let t = 0;
  let phase: Phase = 'play';
  let deadT = 0;
  let cause: 'woman' | 'spectator' = 'woman';
  let osdT = 200;
  let titleT = 240;
  let promptText = '';
  let shake = 0;
  let target: Interactable | null = null;

  setCRT(true);
  setControls('free');
  music(def.music);
  setStatic(0);
  setDread(def.dread);
  hush(false);

  const host: PlaceHost = {
    player,
    get t() {
      return t;
    },
    get shake() {
      return shake;
    },
    set shake(v: number) {
      shake = v;
    },
    from,
    arrive: arrive === true,
    interactables,
    has: (item: ItemId) => game.items[item],
    collect(item) {
      game.items[item] = true;
      save();
      sfx('pickup');
    },
    caption(who, line, frames = 260) {
      const color = who === 'REMY' ? '#7dff9a' : who === 'LUNA' ? '#ffe45e' : '#ff8a7a';
      captions.push({ who, color, text: line, frames });
    },
    prompt(line) {
      promptText = line;
    },
    kill(why) {
      if (phase !== 'play') return;
      phase = 'dead';
      deadT = 0;
      cause = why;
      game.deaths++;
      shake = 0.5;
      sfx('scare');
    },
    setSpawn(next) {
      spawn = next;
    },
    travel(to, opts = {}) {
      if (phase !== 'play') return;
      phase = 'leaving';
      player.locked = true;
      if (to === 'boss') go('boss', {}, 45, '#ffffff');
      else go('world', { id: to, ...opts }, 40, '#ffffff');
      sfx('tvon');
    },
  };

  const place = def.create(host);
  spawn = place.spawn;
  player.place(spawn.x, spawn.z, spawn.yaw);

  function respawn(): void {
    player.place(spawn.x, spawn.z, spawn.yaw);
    phase = 'play';
    osdT = 70;
    shake = 0;
    hush(false);
    place.reset();
  }

  function pickTarget(): Interactable | null {
    const eye = { x: player.x, y: player.eyeHeight, z: player.z };
    const look = {
      x: -Math.sin(player.yaw) * Math.cos(player.pitch),
      y: Math.sin(player.pitch),
      z: -Math.cos(player.yaw) * Math.cos(player.pitch),
    };
    let best: Interactable | null = null;
    let bestDot = FACING;
    for (const item of interactables) {
      if (!item.active()) continue;
      const dx = item.x - eye.x;
      const dy = item.y - eye.y;
      const dz = item.z - eye.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > (item.reach ?? REACH) || dist < 0.01) continue;
      const dot = (dx * look.x + dy * look.y + dz * look.z) / dist;
      if (dot > bestDot) {
        bestDot = dot;
        best = item;
      }
    }
    return best;
  }

  function update(): void {
    t++;
    if (osdT > 0) osdT--;
    if (titleT > 0) titleT--;
    shake = shake > 0.02 ? shake * 0.88 : 0;
    const head = captions[0];
    if (head && --head.frames <= 0) captions.shift();

    if (phase === 'play') {
      promptText = '';
      player.update(place.world.boxes, place.bounds, place.slow?.() ?? 1);
      if (player.footstep) sfx('step');
      if (player.jumped) sfx('jump');
      if (player.landed) sfx('land');
      target = pickTarget();
      if (target && input.hit('act')) target.use();
      place.update();
      if (target && !promptText) promptText = target.label;
    } else if (phase === 'dead') {
      deadT++;
      if (deadT === DEAD_FRAMES) respawn();
    }
  }

  function drawDeathScare(g: Ctx): void {
    if (deadT < 6) {
      fade(1 - deadT / 6, '#ffffff');
      return;
    }
    if (deadT > DEAD_FRAMES - 12) fade((deadT - (DEAD_FRAMES - 12)) / 12, '#000000');
    rect(g, 0, 0, W, H, '#000000');
    staticScreen(g, 0.25 + Math.random() * 0.15);
    const jolt = Math.round(rand(-2, 2));
    if (cause === 'woman') {
      drawWomanFace(g, W / 2 + jolt, H / 2, 6, deadT);
    } else {
      const big = 1 + Math.min(1, deadT / 30);
      for (const dx of [-46, 28])
        rect(g, W / 2 + dx * big + jolt, H / 2 - 20, 18 * big, 28 * big, '#e8e4d8');
      for (const dx of [-40, 34])
        rect(g, W / 2 + dx * big + jolt, H / 2 - 6, 6 * big, 8 * big, '#ff4a3a');
    }
  }

  function drawCaptions(g: Ctx): void {
    const head = captions[0];
    if (!head) return;
    const lines = wrap(head.text, 360);
    const h = 8 + lines.length * LINE;
    const y = H - 12 - h;
    const alpha = Math.min(1, head.frames / 20);
    g.globalAlpha = alpha;
    rect(g, 50, y - 1, 380, h + 2, INK);
    rect(g, 51, y, 378, h, '#0c1014');
    text(head.who, 58, y + 4, head.color, { g });
    lines.forEach((line, i) =>
      text(line, 58 + (i === 0 ? 8 + head.who.length * 6 : 0), y + 4 + i * LINE, '#e8f2e8', { g }),
    );
    g.globalAlpha = 1;
  }

  function draw(): void {
    const g = ctx;
    if (!has3D()) {
      rect(g, 0, 0, W, H, '#07060d');
      text('This game needs WebGL to show 3D rooms.', W / 2, H / 2, '#f2eee6', { align: 'center' });
      return;
    }
    const cam = place.world.camera;
    const jx = shake ? rand(-shake, shake) * 0.05 : 0;
    const jy = shake ? rand(-shake, shake) * 0.05 : 0;
    cam.position.set(player.x, player.eyeHeight, player.z);
    cam.rotation.set(player.pitch + jy, player.yaw + jx, 0);
    place.beforeDraw?.();
    present(place.world.scene, cam);
    place.drawOverlay(g);
    vignette(g, 0.35);

    if (phase === 'dead') {
      drawDeathScare(g);
      return;
    }
    rect(g, W / 2 - 1, H / 2 - 1, 3, 3, 'rgba(255,255,255,0.55)');
    place.drawHud?.(g);
    if (promptText && phase === 'play') {
      const w = promptText.length * 6 + 10;
      rect(g, Math.round(W / 2 - w / 2), 160, w, 13, 'rgba(8,6,16,0.75)');
      text(promptText, W / 2, 163, '#ffe45e', { align: 'center' });
    }
    if (osdT > 0) osd(`CH ${String(def.num).padStart(2, '0')}`, 200 - osdT);
    itemTray(g, t);
    if (titleT > 0 && titleT < 220 && !(titleT > 210 && titleT % 4 < 2)) {
      text(def.title, W / 2, 92, '#e8e4d8', { s: 2, align: 'center', outline: INK });
      text(def.hint, W / 2, 118, '#b9c4d8', { align: 'center', shadow: INK });
    }
    if (t < 900 && placeId === 'hub') {
      const keys = isTouch
        ? 'STICK to move · DRAG to look · JUMP · E to use'
        : 'WASD move · mouse or ←→ look · SPACE jump · E use';
      text(keys, W / 2, 6, '#8a86aa', { align: 'center', shadow: INK });
    }
    if (!isTouch && !isLocked() && t > 30)
      text('CLICK to look around with the mouse', W / 2, H - 9, '#6f6b8a', {
        align: 'center',
        shadow: INK,
      });
    drawCaptions(g);
  }

  return {
    player,
    busy: () => false,
    pausable: () => phase === 'play',
    timed: true,
    menu:
      placeId === 'hub'
        ? []
        : [{ label: 'Back to Channel Zero', run: () => go('world', { id: 'hub', from: placeId }) }],
    update,
    draw,
    exit() {
      setControls('side');
      disposeScene(place.world.scene);
    },
  };
}
