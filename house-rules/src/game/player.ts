// Luna as a platformer character: run, jump, coyote time and a jump buffer.

import { sfx } from '../core/audio';
import { approach, clamp, input, T, type Ctx } from '../core/engine';
import { drawKid, type KidAnim, type KidExpr } from './sprites';
import type { TileMap } from './maps';

export interface PlayerEffects {
  jump?(p: Player): void;
  land?(p: Player): void;
}

export interface PlayerDrawOptions {
  anim?: KidAnim;
  expr?: KidExpr;
  tint?: string;
}

const RUN_SPEED = 2;
const JUMP_SPEED = -5.3;
const GRAVITY = 0.3;
const MAX_FALL = 5.5;
const COYOTE_FRAMES = 6;
const BUFFER_FRAMES = 7;

export class Player {
  readonly w = 10;
  readonly h = 24;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  /** 1 faces right, -1 faces left. */
  face = 1;
  grounded = false;
  /** Input is ignored (cutscenes, being caught). */
  locked = false;
  /** Holding Remy. */
  holding = false;
  expr: KidExpr = 'normal';
  animT = 0;
  private coyote = 0;
  private buffer = 0;
  private stepT = 0;
  private land = 0;

  constructor(feetX: number, feetY: number) {
    this.place(feetX, feetY);
  }

  place(feetX: number, feetY: number): void {
    this.x = feetX - this.w / 2;
    this.y = feetY - this.h;
    this.vx = 0;
    this.vy = 0;
    this.face = 1;
    this.grounded = false;
    this.coyote = 0;
    this.buffer = 0;
    this.animT = 0;
    this.stepT = 0;
    this.land = 0;
  }

  get cx(): number {
    return this.x + this.w / 2;
  }

  get cy(): number {
    return this.y + this.h / 2;
  }

  get feet(): number {
    return this.y + this.h;
  }

  /** Is Luna trying to move, or still sliding? The woman at the sink cares. */
  get moving(): boolean {
    return (
      Math.abs(this.vx) > 0.35 ||
      input.down('left') ||
      input.down('right') ||
      input.hit('jump') ||
      input.hit('up')
    );
  }

  update(map: TileMap, fx: PlayerEffects = {}): void {
    let dir = 0;
    if (!this.locked) {
      if (input.down('left')) dir--;
      if (input.down('right')) dir++;
    }
    if (dir) {
      this.vx = approach(this.vx, dir * RUN_SPEED, this.grounded ? 0.3 : 0.22);
      this.face = dir;
    } else {
      this.vx = approach(this.vx, 0, this.grounded ? 0.4 : 0.15);
    }

    const jumpHit = !this.locked && (input.hit('jump') || input.hit('up'));
    const jumpHeld = !this.locked && (input.down('jump') || input.down('up'));
    this.buffer = jumpHit ? BUFFER_FRAMES : Math.max(0, this.buffer - 1);
    this.coyote = this.grounded ? COYOTE_FRAMES : Math.max(0, this.coyote - 1);
    if (this.buffer && this.coyote) {
      this.buffer = 0;
      this.coyote = 0;
      this.grounded = false;
      this.vy = JUMP_SPEED;
      sfx('jump');
      fx.jump?.(this);
    }
    if (!jumpHeld && this.vy < -2) this.vy = -2;
    this.vy = clamp(this.vy + GRAVITY, -MAX_FALL, MAX_FALL);

    this.x += this.vx;
    this.collideX(map);
    const prevBottom = this.y + this.h;
    this.y += this.vy;
    const hit = this.collideY(map, prevBottom);
    const wasGrounded = this.grounded;
    this.grounded = hit === 1;
    if (this.grounded && !wasGrounded) {
      this.land = 6;
      sfx('land');
      fx.land?.(this);
    }
    if (this.land) this.land--;
    this.animT++;
    if (this.grounded && Math.abs(this.vx) > 0.3) {
      this.stepT += Math.abs(this.vx);
      if (this.stepT > 15) {
        this.stepT = 0;
        sfx('step');
      }
    }
  }

  private collideX(map: TileMap): void {
    const y0 = Math.floor(this.y / T);
    const y1 = Math.floor((this.y + this.h - 0.01) / T);
    if (this.vx > 0) {
      const tx = Math.floor((this.x + this.w - 0.01) / T);
      for (let ty = y0; ty <= y1; ty++) {
        if (map.solid(tx, ty)) {
          this.x = tx * T - this.w;
          this.vx = 0;
          return;
        }
      }
    } else if (this.vx < 0) {
      const tx = Math.floor(this.x / T);
      for (let ty = y0; ty <= y1; ty++) {
        if (map.solid(tx, ty)) {
          this.x = (tx + 1) * T;
          this.vx = 0;
          return;
        }
      }
    }
  }

  /** Returns 1 when landed on something, -1 when bumping a ceiling, else 0. */
  private collideY(map: TileMap, prevBottom: number): number {
    const x0 = Math.floor(this.x / T);
    const x1 = Math.floor((this.x + this.w - 0.01) / T);
    if (this.vy > 0) {
      const ty = Math.floor((this.y + this.h - 0.01) / T);
      for (let tx = x0; tx <= x1; tx++) {
        if (map.solid(tx, ty) || (map.oneway(tx, ty) && prevBottom <= ty * T + 0.5)) {
          this.y = ty * T - this.h;
          this.vy = 0;
          return 1;
        }
      }
    } else if (this.vy < 0) {
      const ty = Math.floor(this.y / T);
      for (let tx = x0; tx <= x1; tx++) {
        if (map.solid(tx, ty)) {
          this.y = (ty + 1) * T;
          this.vy = 0;
          return -1;
        }
      }
    }
    return 0;
  }

  draw(g: Ctx, camx: number, camy: number, o: PlayerDrawOptions = {}): void {
    let anim: KidAnim = 'idle';
    let frame = 0;
    if (o.anim) anim = o.anim;
    else if (!this.grounded) anim = this.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(this.vx) > 0.3) {
      anim = 'walk';
      frame = Math.floor(this.animT / 6) % 4;
    } else frame = Math.floor(this.animT / 40) % 2;
    drawKid(g, Math.round(this.cx - camx), Math.round(this.feet - camy), {
      face: this.face,
      anim,
      frame,
      blink: this.animT % 190 < 6,
      expr: o.expr ?? this.expr,
      squash: this.land,
      hold: this.holding,
      tint: o.tint,
    });
  }
}
