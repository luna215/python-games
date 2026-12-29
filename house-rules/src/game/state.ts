// Progress, saving, and switching between scenes with a dithered fade.

import { fade } from '../core/gfx';
import type { FirstPerson } from '../world/physics';
import type { Player } from './player';

const KEY = 'house-rules.v2';

export const LEVEL_IDS = ['kitchen', 'gym'] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

/** The things Luna has to find to get home. */
export const ITEM_IDS = ['knife', 'batteries', 'homeButton'] as const;
export type ItemId = (typeof ITEM_IDS)[number];

/** Which channel gives which item. The Host keeps the last one. */
export const LEVEL_ITEM: Readonly<Record<LevelId, ItemId>> = { kitchen: 'knife', gym: 'batteries' };

/** Everywhere Luna can stand in 3D. */
export type PlaceId = 'hub' | LevelId;

export interface GameState {
  items: Record<ItemId, boolean>;
  deaths: number;
  frames: number;
  seenHub: boolean;
  finished: boolean;
}

function fresh(): GameState {
  return {
    items: { knife: false, batteries: false, homeButton: false },
    deaths: 0,
    frames: 0,
    seenHub: false,
    finished: false,
  };
}

export const game: GameState = fresh();

export function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(game));
  } catch {
    /* private mode */
  }
}

export function hasSave(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Load saved progress, ignoring anything that does not look right. */
export function load(): boolean {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data)) return false;
    const saved = isRecord(data['items']) ? data['items'] : {};
    for (const id of ITEM_IDS) game.items[id] = saved[id] === true;
    if (typeof data['deaths'] === 'number') game.deaths = data['deaths'];
    if (typeof data['frames'] === 'number') game.frames = data['frames'];
    game.seenHub = data['seenHub'] === true;
    game.finished = data['finished'] === true;
    return true;
  } catch {
    return false;
  }
}

export function resetGame(): void {
  Object.assign(game, fresh());
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function itemCount(): number {
  return ITEM_IDS.filter((id) => game.items[id]).length;
}

/** The batteries power the studio door, so once they are found the way to the Host is open. */
export function studioOpen(): boolean {
  return game.items.batteries;
}

// ── Scenes ────────────────────────────────────────────────────────────────
export type SceneName = 'title' | 'intro' | 'room' | 'world' | 'boss';

export interface SceneOptions {
  id?: PlaceId | undefined;
  ending?: boolean;
  arrive?: boolean;
  /** Which channel Luna just came out of, so she appears in front of its TV. */
  from?: LevelId | undefined;
}

export interface MenuEntry {
  label: string;
  run: () => void;
}

export interface Scene {
  /** Exposed so test scripts can steer Luna. */
  readonly player?: Player | FirstPerson;
  update(): void;
  draw(): void;
  exit?(): void;
  /** Dialogue or a cutscene is running. */
  busy?(): boolean;
  /** May the player pause here? */
  pausable?: () => boolean;
  /** Does the play-time clock run here? */
  timed?: boolean;
  /** Extra entries for the pause menu. */
  menu?: MenuEntry[];
}

type SceneFactory = (opts: SceneOptions) => Scene;

const factories = new Map<SceneName, SceneFactory>();
let current: Scene | null = null;
let pending: { name: SceneName; opts: SceneOptions } | null = null;
let fadeT = 0;
let fadeLen = 20;
let fadeDir = 0;
let fadeColor = '#000';

export function register(name: SceneName, factory: SceneFactory): void {
  factories.set(name, factory);
}

export function scene(): Scene | null {
  return current;
}

export function go(name: SceneName, opts: SceneOptions = {}, len = 20, color = '#000'): void {
  pending = { name, opts };
  fadeColor = color;
  if (len <= 0) {
    fadeT = 0;
    fadeDir = 0;
    swap();
    return;
  }
  fadeLen = len;
  fadeDir = 1;
}

function swap(): void {
  current?.exit?.();
  if (!pending) return;
  const { name, opts } = pending;
  pending = null;
  const factory = factories.get(name);
  if (!factory) throw new Error(`No scene registered as "${name}"`);
  current = factory(opts);
  if (fadeT > 0) fadeDir = -1;
}

export function stepScene(): void {
  if (fadeDir === 1) {
    fadeT++;
    if (fadeT >= fadeLen) {
      fadeT = fadeLen;
      swap();
    }
    return;
  }
  if (fadeDir === -1) {
    fadeT--;
    if (fadeT <= 0) {
      fadeT = 0;
      fadeDir = 0;
    }
  }
  current?.update();
}

export function drawScene(): void {
  current?.draw();
  if (fadeT > 0) fade(fadeT / fadeLen, fadeColor);
}
