// Boxes to walk into, stand on and hide behind, and a first-person body that moves among them.

import { approach, clamp, input } from '../core/engine';

export interface Aabb {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  /** Does this box stop the woman and the spectators from seeing through it? */
  blocksSight: boolean;
}

const RADIUS = 0.32;
const HEIGHT = 1.7;
const EYE = 1.55;
const STEP_UP = 0.42;
const GRAVITY = 20;
const JUMP = 6.4;
const WALK = 4.2;
const DT = 1 / 60;
const EPS = 0.001;

export interface Vec2 {
  x: number;
  z: number;
}

/** Does the straight line between two points on the floor pass through a box that blocks sight? */
export function lineBlocked(boxes: readonly Aabb[], a: Vec2, b: Vec2): boolean {
  for (const box of boxes) {
    if (!box.blocksSight) continue;
    let t0 = 0;
    let t1 = 1;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    let hit = true;
    for (const [d, o, lo, hi] of [
      [dx, a.x, box.x0, box.x1],
      [dz, a.z, box.z0, box.z1],
    ] as const) {
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) hit = false;
        continue;
      }
      const ta = (lo - o) / d;
      const tb = (hi - o) / d;
      t0 = Math.max(t0, Math.min(ta, tb));
      t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (hit && t0 <= t1) return true;
  }
  return false;
}

export class FirstPerson {
  x: number;
  y = 0;
  z: number;
  yaw: number;
  pitch = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  grounded = false;
  locked = false;
  private bobPhase = 0;
  private stepped = false;
  /** Set for one step each time a foot should hit the floor. */
  footstep = false;
  /** Set for one step when the player leaves the ground. */
  jumped = false;
  /** Set for one step when the player lands. */
  landed = false;

  constructor(x: number, z: number, yaw: number) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
  }

  get eyeHeight(): number {
    return this.y + EYE + Math.sin(this.bobPhase) * 0.035 * Math.min(1, this.speed / WALK);
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  /** Walking or jumping, which is what the woman is watching for. Drifting through the air is not. */
  get moving(): boolean {
    return (this.grounded && this.speed > 0.3) || this.jumped;
  }

  place(x: number, z: number, yaw: number): void {
    this.x = x;
    this.y = 0;
    this.z = z;
    this.yaw = yaw;
    this.pitch = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
  }

  update(boxes: readonly Aabb[], bounds: { x: number; z: number }, slow = 1): void {
    this.footstep = false;
    this.jumped = false;
    this.landed = false;

    const turn = (input.raw('ArrowRight') ? 1 : 0) - (input.raw('ArrowLeft') ? 1 : 0);
    const tilt = (input.raw('ArrowDown') ? 1 : 0) - (input.raw('ArrowUp') ? 1 : 0);
    if (!this.locked) {
      this.yaw -= turn * 2.1 * DT + input.look.x * 0.0026;
      this.pitch = clamp(this.pitch - tilt * 1.4 * DT - input.look.y * 0.0026, -1.2, 1.2);
    }

    let mx = (input.raw('KeyD') ? 1 : 0) - (input.raw('KeyA') ? 1 : 0) + input.stick.x;
    let mz = (input.raw('KeyS') ? 1 : 0) - (input.raw('KeyW') ? 1 : 0) + input.stick.y;
    if (this.locked) {
      mx = 0;
      mz = 0;
    }
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wantX = (mx * cos + mz * sin) * WALK * slow;
    const wantZ = (-mx * sin + mz * cos) * WALK * slow;
    const rate = (this.grounded ? 40 : 10) * DT;
    this.vx = approach(this.vx, wantX, rate);
    this.vz = approach(this.vz, wantZ, rate);

    if (this.grounded && !this.locked && input.hit('jump')) {
      this.vy = JUMP;
      this.grounded = false;
      this.jumped = true;
    }

    this.moveHorizontal(boxes, 'x', this.vx * DT);
    this.moveHorizontal(boxes, 'z', this.vz * DT);
    this.x = clamp(this.x, -bounds.x + RADIUS, bounds.x - RADIUS);
    this.z = clamp(this.z, -bounds.z + RADIUS, bounds.z - RADIUS);
    this.moveVertical(boxes);

    if (this.grounded && this.speed > 0.8) {
      this.bobPhase += this.speed * DT * 2.4;
      const half = Math.floor(this.bobPhase / Math.PI) % 2 === 0;
      if (half !== this.stepped) {
        this.stepped = half;
        this.footstep = true;
      }
    }
  }

  private overlaps(box: Aabb, y: number): boolean {
    return (
      this.x + RADIUS > box.x0 &&
      this.x - RADIUS < box.x1 &&
      this.z + RADIUS > box.z0 &&
      this.z - RADIUS < box.z1 &&
      y < box.y1 - EPS &&
      y + HEIGHT > box.y0 + EPS
    );
  }

  private moveHorizontal(boxes: readonly Aabb[], axis: 'x' | 'z', amount: number): void {
    if (amount === 0) return;
    this[axis] += amount;
    for (const box of boxes) {
      if (!this.overlaps(box, this.y)) continue;
      if (this.grounded && box.y1 - this.y <= STEP_UP && !this.overlaps(box, box.y1)) {
        this.y = box.y1;
        continue;
      }
      const lo = axis === 'x' ? box.x0 : box.z0;
      const hi = axis === 'x' ? box.x1 : box.z1;
      this[axis] = amount > 0 ? lo - RADIUS - EPS : hi + RADIUS + EPS;
      if (axis === 'x') this.vx = 0;
      else this.vz = 0;
    }
  }

  private moveVertical(boxes: readonly Aabb[]): void {
    const before = this.y;
    this.vy -= GRAVITY * DT;
    this.y += this.vy * DT;
    this.grounded = false;
    if (this.y <= 0) {
      this.y = 0;
      if (this.vy < -3) this.landed = true;
      this.vy = 0;
      this.grounded = true;
    }
    for (const box of boxes) {
      if (!this.overlaps(box, this.y)) continue;
      if (this.vy <= 0 && before >= box.y1 - 0.05) {
        this.y = box.y1;
        if (this.vy < -3) this.landed = true;
        this.vy = 0;
        this.grounded = true;
      } else if (this.vy > 0 && this.y + HEIGHT > box.y0 && before + HEIGHT <= box.y0 + 0.05) {
        this.y = box.y0 - HEIGHT - EPS;
        this.vy = 0;
      }
    }
  }
}
