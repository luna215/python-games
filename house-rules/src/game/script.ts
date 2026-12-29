// Cutscenes and dialogue: a queue of steps run one after another.
//   say('kid', 'text', { expr })   wait(frames)   act(fn)   until(fn)   tween(frames, fn)

import { blip, type BlipVoice } from '../core/audio';
import { ctx, input, W, type Ctx } from '../core/engine';
import { LINE, measure, text, wrap } from '../core/font';
import { INK, rect, staticRect } from '../core/gfx';
import { portrait, type PortraitName } from './sprites';

export interface Speaker {
  name: string;
  color: string;
  text?: string;
  pitch: number;
  voice?: BlipVoice;
  portrait: PortraitName | null;
  jitter?: number;
  box?: string;
  edge?: string;
}

export const SPEAKERS = {
  kid: { name: 'LUNA', color: '#ffd37a', pitch: 540, portrait: 'kid' },
  think: { name: '', color: '#b9b6d3', text: '#cfcbe6', pitch: 300, portrait: 'kid' },
  host: {
    name: 'THE HOST',
    color: '#5ef2ff',
    pitch: 120,
    voice: 'host',
    portrait: 'host',
    jitter: 0.06,
    box: '#1a0f2a',
    edge: '#7d3fa0',
  },
  voice: {
    name: '???',
    color: '#c9c9d9',
    text: '#d8d8e8',
    pitch: 95,
    voice: 'host',
    portrait: 'voice',
    jitter: 0.12,
    box: '#101014',
    edge: '#55555f',
  },
  remy: {
    name: 'REMY',
    color: '#7dff9a',
    pitch: 880,
    portrait: 'remy',
    box: '#0f1c18',
    edge: '#2f6b4a',
  },
  woman: {
    name: 'THE WOMAN',
    color: '#d9b14a',
    text: '#efe3c2',
    pitch: 170,
    voice: 'host',
    portrait: null,
    jitter: 0.04,
    box: '#1d1608',
    edge: '#6b5a1f',
  },
  mom: { name: 'MOM (downstairs)', color: '#ff9fb8', pitch: 400, portrait: null },
  note: { name: '', color: '#e8e4d8', pitch: 0, portrait: null },
} as const satisfies Record<string, Speaker>;

export type SpeakerId = keyof typeof SPEAKERS;

export interface SayOptions {
  /** Portrait expression. */
  expr?: string;
  /** Override the text colour. */
  color?: string;
  /** Characters typed per step (default 0.85). */
  speed?: number;
  /** Advance by itself this many steps after the line finishes. */
  auto?: number;
}

export type Step =
  | ({ kind: 'say'; who: SpeakerId; text: string } & SayOptions)
  | { kind: 'wait'; frames: number }
  | { kind: 'do'; fn: () => void }
  | { kind: 'until'; fn: () => boolean }
  | { kind: 'tween'; frames: number; fn: (k: number) => void };

export function say(who: SpeakerId, txt: string, o: SayOptions = {}): Step {
  return { kind: 'say', who, text: txt, ...o };
}

export function wait(frames: number): Step {
  return { kind: 'wait', frames };
}

export function act(fn: () => void): Step {
  return { kind: 'do', fn };
}

export function until(fn: () => boolean): Step {
  return { kind: 'until', fn };
}

export function tween(frames: number, fn: (k: number) => void): Step {
  return { kind: 'tween', frames, fn };
}

/** The runtime state of a line being typed out. */
interface Typing {
  speaker: Speaker;
  lines: string[];
  flat: string;
  shown: number;
  pause: number;
  done: boolean;
  blips: number;
}

export class Script {
  private queue: Step[] = [];
  private cur: Step | null = null;
  private typing: Typing | null = null;
  private t = 0;
  /** Screen y of whoever the camera is on; the box avoids covering them. */
  focusY = 0;
  /** A fixed box position, instead of choosing top or bottom. */
  boxY: number | null = null;

  get busy(): boolean {
    return this.cur !== null || this.queue.length > 0;
  }

  /** Who is talking right now (or null). */
  get speaker(): SpeakerId | null {
    return this.cur?.kind === 'say' ? this.cur.who : null;
  }

  run(...steps: Array<Step | readonly Step[]>): this {
    this.queue.push(...steps.flat());
    return this;
  }

  clear(): void {
    this.queue = [];
    this.cur = null;
    this.typing = null;
  }

  update(): void {
    for (let guard = 0; guard < 60; guard++) {
      if (!this.cur) {
        const next = this.queue.shift();
        if (!next) return;
        this.cur = next;
        this.begin(next);
      }
      if (!this.advance(this.cur)) return;
      this.cur = null;
      this.typing = null;
    }
  }

  private begin(step: Step): void {
    this.t = 0;
    if (step.kind !== 'say') return;
    const speaker: Speaker = SPEAKERS[step.who];
    const lines = wrap(step.text, speaker.portrait ? 384 : 440);
    this.typing = {
      speaker,
      lines,
      flat: lines.join(''),
      shown: 0,
      pause: 0,
      done: false,
      blips: 0,
    };
  }

  /** Run one step of the current action. Returns true when it is finished. */
  private advance(step: Step): boolean {
    this.t++;
    switch (step.kind) {
      case 'do':
        step.fn();
        return true;
      case 'wait':
        return this.t >= step.frames;
      case 'until':
        return step.fn();
      case 'tween':
        step.fn(Math.min(1, this.t / step.frames));
        return this.t >= step.frames;
      case 'say':
        return this.advanceSay(step);
    }
  }

  private advanceSay(step: Extract<Step, { kind: 'say' }>): boolean {
    const ty = this.typing;
    if (!ty) return true;
    if (!ty.done) {
      if (ty.pause > 0) {
        ty.pause--;
      } else {
        const before = Math.floor(ty.shown);
        ty.shown = Math.min(ty.flat.length, ty.shown + (step.speed ?? 0.85));
        const after = Math.floor(ty.shown);
        for (let i = before; i < after; i++) {
          const ch = ty.flat[i] ?? '';
          if (i < ty.flat.length - 1) {
            if (/[.!?]/.test(ch) && ty.flat[i + 1] !== '.') ty.pause = 9;
            else if (ch === ',') ty.pause = 4;
          }
          if (ch !== ' ' && ty.blips++ % 2 === 0)
            blip(ty.speaker.voice ?? 'plain', ty.speaker.pitch);
        }
      }
      if (ty.shown >= ty.flat.length) {
        ty.done = true;
      } else if (this.t > 3 && input.ok()) {
        ty.shown = ty.flat.length;
        ty.done = true;
      }
      return false;
    }
    if (step.auto) return this.t > step.auto;
    return input.ok();
  }

  draw(g: Ctx = ctx): void {
    const step = this.cur;
    const ty = this.typing;
    if (step?.kind !== 'say' || !ty) return;
    const sp = ty.speaker;
    const x = 8;
    const y = this.boxY ?? (this.focusY > 140 ? 18 : 196);
    const w = W - 16;
    const h = 66;
    const box = sp.box ?? '#15122a';
    const edge = sp.edge ?? '#3f3a6c';
    rect(g, x - 1, y - 1, w + 2, h + 2, INK);
    rect(g, x, y, w, h, box);
    rect(g, x + 1, y + 1, w - 2, 1, edge);
    rect(g, x + 1, y + h - 2, w - 2, 1, '#0a0814');
    rect(g, x + 1, y + 1, 1, h - 2, edge);
    rect(g, x + w - 2, y + 1, 1, h - 2, '#0a0814');
    if (sp.jitter && Math.random() < 0.2) {
      staticRect(g, x + 2, y + 2 + Math.floor(Math.random() * (h - 6)), w - 4, 1, 0.5);
    }

    let tx = x + 12;
    if (sp.portrait) {
      portrait(g, sp.portrait, x + 9, y + 12, step.expr, this.t);
      tx = x + 62;
    }
    if (sp.name) {
      const nameW = measure(sp.name) + 10;
      rect(g, x + 6, y - 11, nameW + 2, 12, INK);
      rect(g, x + 7, y - 10, nameW, 11, box);
      text(sp.name, x + 12, y - 8, sp.color);
    }
    let remaining = Math.floor(ty.shown);
    const color = step.color ?? sp.text ?? '#f2eee6';
    ty.lines.forEach((ln, i) => {
      const n = Math.min(ln.length, remaining);
      remaining -= n;
      if (n > 0) text(ln.slice(0, n), tx, y + 11 + i * LINE, color, { jitter: sp.jitter ?? 0 });
    });
    if (ty.done && !step.auto && (this.t >> 4) % 2 === 0)
      text('▼', x + w - 14, y + h - 13, sp.color);
  }
}
