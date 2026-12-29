// What the shared 3D runner offers each place, and what each place has to provide.

import type { SongName } from '../core/audio';
import type { Ctx } from '../core/engine';
import type { ItemId, LevelId, PlaceId } from '../game/state';
import type { World } from '../world/build';
import type { FirstPerson } from '../world/physics';

export interface Spawn {
  x: number;
  z: number;
  /** Which way she faces. 0 looks toward -z; positive turns left. */
  yaw: number;
}

/** Something to look at and press E on. */
export interface Interactable {
  x: number;
  y: number;
  z: number;
  reach?: number;
  label: string;
  active(): boolean;
  use(): void;
}

export type Speaker = 'REMY' | 'LUNA' | 'WOMAN';

export interface PlaceHost {
  readonly player: FirstPerson;
  /** Steps since she arrived. */
  readonly t: number;
  /** Camera shake, 0 for none. */
  shake: number;
  /** The channel she just came out of, if she came from one. */
  readonly from: LevelId | undefined;
  /** She has just been pulled into the TV from her room. */
  readonly arrive: boolean;
  readonly interactables: Interactable[];
  has(item: ItemId): boolean;
  collect(item: ItemId): void;
  /** A short line along the bottom of the screen. It never stops her moving. */
  caption(who: Speaker, text: string, frames?: number): void;
  /** Show this text as the prompt for this step. */
  prompt(text: string): void;
  kill(cause: 'woman' | 'spectator'): void;
  setSpawn(spawn: Spawn): void;
  travel(to: PlaceId | 'boss', opts?: { from?: LevelId }): void;
}

export interface Place {
  readonly world: World;
  readonly spawn: Spawn;
  /** Half the width and depth of the room, which she cannot leave. */
  readonly bounds: { x: number; z: number };
  /** How fast she may move right now, 1 for normal. */
  slow?(): number;
  /** Runs every step while she is alive. */
  update(): void;
  /** Put things back the way they were when she last started from a spawn. */
  reset(): void;
  /** Runs just before each frame is drawn: animate things. */
  beforeDraw?(): void;
  /** Screen-space effects over the picture. */
  drawOverlay(g: Ctx): void;
  /** Extra HUD, like what she is holding. */
  drawHud?(g: Ctx): void;
}

export interface PlaceDef {
  id: PlaceId;
  /** Channel number shown on screen. */
  num: number;
  title: string;
  hint: string;
  music: SongName;
  /** How loud the low drone is, 0–1. */
  dread: number;
  create(host: PlaceHost): Place;
}
