// Tile maps. Built with small fill/set calls so every row is the same length.
//   #  solid       =  solid furniture    -  one-way platform (jump up through it)
//   ^  hazard      P  start              C  safe TV (checkpoint)
//   I  the item    W  a woman at a sink  S  a spectator    B  the basketball    D  exit door

import { T } from '../core/engine';

export type EntityType = 'P' | 'C' | 'I' | 'W' | 'S' | 'B' | 'D';

const ENTITY_TYPES: ReadonlySet<string> = new Set<EntityType>(['P', 'C', 'I', 'W', 'S', 'B', 'D']);

function isEntityType(c: string): c is EntityType {
  return ENTITY_TYPES.has(c);
}

export interface MapEntity {
  type: EntityType;
  tx: number;
  ty: number;
  /** Centre of the tile. */
  x: number;
  y: number;
  /** The y of the floor under the tile. */
  ground: number;
}

interface MapBuilder {
  fill(x: number, y: number, w: number, h: number, c: string): void;
  set(x: number, y: number, c: string): void;
  clear(x: number, y: number, w: number, h: number): void;
}

function build(w: number, h: number, draw: (m: MapBuilder) => void): string[] {
  const grid: string[][] = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  const m: MapBuilder = {
    fill(x, y, ww, hh, c) {
      for (let j = y; j < y + hh; j++) {
        const row = grid[j];
        if (!row) continue;
        for (let i = x; i < x + ww; i++) if (i >= 0 && i < w) row[i] = c;
      }
    },
    set(x, y, c) {
      const row = grid[y];
      if (row && x >= 0 && x < w) row[x] = c;
    },
    clear(x, y, ww, hh) {
      m.fill(x, y, ww, hh, '.');
    },
  };
  draw(m);
  return grid.map((row) => row.join(''));
}

export class TileMap {
  readonly w: number;
  readonly h: number;
  /** Pixel size. */
  readonly pw: number;
  readonly ph: number;
  readonly entities: MapEntity[] = [];
  readonly grid: string[][];

  constructor(rows: readonly string[]) {
    this.h = rows.length;
    this.w = rows[0]?.length ?? 0;
    this.pw = this.w * T;
    this.ph = this.h * T;
    this.grid = rows.map((row, ty) =>
      [...row].map((c, tx) => {
        if (!isEntityType(c)) return c;
        this.entities.push({
          type: c,
          tx,
          ty,
          x: tx * T + T / 2,
          y: ty * T + T / 2,
          ground: (ty + 1) * T,
        });
        return '.';
      }),
    );
  }

  at(tx: number, ty: number): string | null {
    if (ty < 0 || ty >= this.h || tx < 0 || tx >= this.w) return null;
    return this.grid[ty]?.[tx] ?? null;
  }

  solid(tx: number, ty: number): boolean {
    if (tx < 0 || tx >= this.w) return true;
    if (ty < 0 || ty >= this.h) return false;
    const c = this.grid[ty]?.[tx];
    return c === '#' || c === '=';
  }

  oneway(tx: number, ty: number): boolean {
    return this.at(tx, ty) === '-';
  }

  find(type: EntityType): MapEntity[] {
    return this.entities.filter((e) => e.type === type);
  }

  /** The first entity of a type. Maps are authored here, so a missing one is a bug. */
  first(type: EntityType): MapEntity {
    const found = this.entities.find((e) => e.type === type);
    if (!found) throw new Error(`Map has no "${type}" entity`);
    return found;
  }
}

// ── The Host's stage ─────────────────────────────────────────────────────
export const BOSS_MAP = build(30, 17, (m) => {
  m.fill(0, 15, 30, 2, '#');
  m.fill(0, 0, 1, 15, '#');
  m.fill(29, 0, 1, 15, '#');
  m.fill(3, 13, 3, 1, '-');
  m.fill(24, 13, 3, 1, '-');
  m.fill(1, 11, 4, 1, '-');
  m.fill(25, 11, 4, 1, '-');
  m.fill(7, 9, 3, 1, '-');
  m.fill(20, 9, 3, 1, '-');
  m.fill(11, 7, 8, 1, '-');
});
