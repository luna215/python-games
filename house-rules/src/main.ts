// Channel 0: entry point. Registers scenes, runs the loop, handles pause and mute.
//
// Test shortcuts (add to the URL):
//   ?scene=room               the bedroom          ?scene=room&ending    the ending
//   ?scene=world              Channel Zero          &arrive  as if just pulled in
//   ?scene=world&id=kitchen   a channel (kitchen or gym)
//   ?scene=boss               the Host             &items=knife,batteries  pretend those are found

import './styles.css';
import { duck, isMuted, sfx, toggleMute, unlock } from './core/audio';
import {
  H,
  W,
  ctx,
  getControls,
  input,
  isTouch,
  loop,
  setControls,
  type ControlMode,
} from './core/engine';
import { text } from './core/font';
import { isHighQuality, toggleQuality } from './world/quality';
import { INK, fade, rect, tickNoise } from './core/gfx';
import worldScene from './world/runner';
import boss from './scenes/boss';
import intro from './scenes/intro';
import room from './scenes/room';
import title from './scenes/title';
import {
  ITEM_IDS,
  LEVEL_IDS,
  drawScene,
  game,
  go,
  register,
  save,
  scene,
  stepScene,
  type PlaceId,
  type SceneName,
} from './game/state';

declare global {
  interface Window {
    /** For poking at the game from the browser console. */
    houseRules?: { scene: typeof scene; game: typeof game; go: typeof go };
  }
}

register('title', title);
register('intro', intro);
register('room', room);
register('world', worldScene);
register('boss', boss);

input.onAny(() => unlock());
for (const type of ['pointerdown', 'touchend', 'click', 'keydown'] as const) {
  addEventListener(type, () => unlock(), { capture: true });
}
unlock();

const SCENE_NAMES: readonly SceneName[] = ['title', 'intro', 'room', 'world', 'boss'];

function isSceneName(value: string | null): value is SceneName {
  return SCENE_NAMES.some((name) => name === value);
}

function isPlaceId(value: string | null): value is PlaceId {
  return value === 'hub' || LEVEL_IDS.some((id) => id === value);
}

const query = new URLSearchParams(location.search);
const wanted = query.get('items');
if (wanted !== null) {
  const names = wanted.split(',');
  for (const id of ITEM_IDS) game.items[id] = names.includes(id);
  game.seenHub = true;
  save();
}
const sceneParam =
  query.get('scene') === 'hub' || query.get('scene') === 'level' ? 'world' : query.get('scene');
const idParam = query.get('id');
go(
  isSceneName(sceneParam) ? sceneParam : 'title',
  {
    id: isPlaceId(idParam) ? idParam : undefined,
    ending: query.has('ending'),
    arrive: query.has('arrive'),
  },
  0,
);

window.houseRules = { scene, game, go };

// ── Pause menu ────────────────────────────────────────────────────────────
interface PauseItem {
  label: string;
  run: () => void;
}

let paused = false;
let sel = 0;
let controlsBeforePause: ControlMode = 'side';

function resume(): void {
  paused = false;
  setControls(controlsBeforePause);
  duck(false);
}

function pause(): void {
  paused = true;
  sel = 0;
  controlsBeforePause = getControls();
  setControls('side');
  duck(true);
}

function pauseItems(): PauseItem[] {
  return [
    { label: 'Resume', run: resume },
    ...(scene()?.menu ?? []).map((entry) => ({
      label: entry.label,
      run: () => {
        resume();
        entry.run();
      },
    })),
    { label: `Sound: ${isMuted() ? 'Off' : 'On'}`, run: () => void toggleMute() },
    { label: `Graphics: ${isHighQuality() ? 'High' : 'Low'}`, run: toggleQuality },
    {
      label: 'Quit to title',
      run: () => {
        resume();
        go('title', {}, 30);
      },
    },
  ];
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused && scene()?.pausable?.()) pause();
});

function step(): void {
  if (input.hit('mute')) toggleMute();
  if (input.hit('pause')) {
    if (paused) {
      resume();
      return;
    }
    if (scene()?.pausable?.()) {
      pause();
      sfx('select');
      return;
    }
  }
  if (paused) {
    const list = pauseItems();
    if (input.hit('up') || input.hit('left')) {
      sel = (sel + list.length - 1) % list.length;
      sfx('select');
    }
    if (input.hit('down') || input.hit('right')) {
      sel = (sel + 1) % list.length;
      sfx('select');
    }
    if (input.ok()) {
      sfx('confirm');
      list[sel]?.run();
    }
    return;
  }
  tickNoise();
  if (scene()?.timed) game.frames++;
  stepScene();
}

function render(): void {
  drawScene();
  if (!paused) return;
  fade(0.65);
  const list = pauseItems();
  const h = 40 + list.length * 14;
  const y = Math.round(H / 2 - h / 2) - 10;
  rect(ctx, 149, y - 1, 182, h + 2, INK);
  rect(ctx, 150, y, 180, h, '#15122a');
  rect(ctx, 151, y + 1, 178, 1, '#3f3a6c');
  text('PAUSED', W / 2, y + 8, '#f3e9d2', { s: 2, align: 'center' });
  list.forEach((item, i) => {
    const on = i === sel;
    text(on ? `▶ ${item.label}` : item.label, W / 2, y + 32 + i * 14, on ? '#ffe45e' : '#a8a4c8', {
      align: 'center',
    });
  });
  text(
    isTouch ? 'LEFT / RIGHT choose · E select' : 'UP / DOWN choose · E select · M mute',
    W / 2,
    y + h + 10,
    '#8a86aa',
    { align: 'center', shadow: INK },
  );
}

loop(step, render);
