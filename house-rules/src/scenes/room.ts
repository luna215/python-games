// Luna's bedroom. Used twice: at the start (the wish, the TV, getting pulled in)
// and at the end (back home, one new house rule, lights out).

import { music, setDread, setStatic, sfx } from '../core/audio';
import {
  H,
  W,
  approach,
  clamp,
  createLayer,
  ctx,
  easeInOut,
  input,
  isTouch,
  lerp,
  rand,
  setCRT,
  type Ctx,
  type Layer,
} from '../core/engine';
import { LINE, measure, text } from '../core/font';
import {
  Darkness,
  INK,
  Particles,
  dgrad,
  disc,
  drawTV,
  drect,
  fade,
  glow,
  line,
  rect,
  staticRect,
  type Light,
} from '../core/gfx';
import { hint, prompt } from '../game/hud';
import { Script, act, say, wait, type SpeakerId } from '../game/script';
import { drawKid, drawRemy, hostFace, type KidAnim, type KidExpr } from '../game/sprites';
import { game, go, itemCount, save, type Scene, type SceneOptions } from '../game/state';

const FLOOR = 230;
const BED = { x0: 86, x1: 182, top: 190 };
const TV = { x: 404, y: 138, w: 56, h: 46, cx: 427, cy: 158 };

export const RULES = [
  'Shoes off at the door.',
  'Homework BEFORE games.',
  'No food upstairs.',
  'Feet on the floor, not on the furniture.',
  'Be home before dark.',
  'No running in the house.',
  'Make your bed. Every day.',
  'Clothes go IN the hamper.',
  'No TV after 9.',
  'Lights out at 9:30.',
  'No yelling.',
  'Say please and thank you.',
  'No slamming doors.',
  'No jumping on the bed.',
  "Don't touch the thermostat.",
] as const;
const NEW_RULE = 'NO TALKING TVs.';

/** A line Luna says when looking at something: who, what, and an optional expression. */
type LookLine = readonly [SpeakerId, string, string?];

type ZoneId = 'rules' | 'bed' | 'laundry' | 'window' | 'desk' | 'tv';

interface Zone {
  id: ZoneId;
  x0: number;
  x1: number;
  label: string;
}

const ZONES: readonly Zone[] = [
  { id: 'rules', x0: 12, x1: 68, label: 'READ' },
  { id: 'bed', x0: 86, x1: 182, label: 'LOOK' },
  { id: 'laundry', x0: 190, x1: 228, label: 'LOOK' },
  { id: 'window', x0: 236, x1: 298, label: 'LOOK' },
  { id: 'desk', x0: 306, x1: 388, label: 'LOOK' },
  { id: 'tv', x0: 396, x1: 470, label: 'LOOK' },
];

type Phase = 'intro' | 'free' | 'event' | 'approach' | 'suck' | 'e-intro' | 'e-free';
const ACTIVE_PHASES: readonly Phase[] = ['free', 'approach', 'e-free'];

interface Kid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
  onGround: boolean;
  animT: number;
  expr: KidExpr;
  anim: KidAnim | null;
}

/** The list of house rules, shown big. `add` types out the new rule. */
interface Overlay {
  t: number;
  add: boolean;
  done: boolean;
  after: () => void;
}

// ── The room, painted once ────────────────────────────────────────────────
function paintRoom(): Layer {
  const layer = createLayer(W, H);
  const g = layer.g;

  // wallpaper
  rect(g, 0, 0, W, FLOOR, '#5a548f');
  for (let x = 0; x < W; x += 16) rect(g, x, 0, 2, FLOOR, '#605a97');
  for (let y = 18; y < FLOOR - 14; y += 16) {
    for (let x = 9; x < W; x += 16) {
      rect(g, x, y, 1, 1, '#6f69a8');
      rect(g, x - 1, y + 1, 3, 1, '#6f69a8');
      rect(g, x, y + 2, 1, 1, '#6f69a8');
    }
  }
  rect(g, 0, 0, W, 6, '#3e3a6a');
  rect(g, 0, 6, W, 1, '#7a74ad');
  rect(g, 0, 7, W, 1, '#2c2950');
  drect(g, 0, 8, W, 16, '#3e3a6a', 0.3);
  rect(g, 0, FLOOR - 10, W, 10, '#d6cfe0');
  rect(g, 0, FLOOR - 10, W, 1, '#f0ebf6');
  rect(g, 0, FLOOR - 2, W, 2, '#8f88a8');

  // floorboards
  rect(g, 0, FLOOR, W, H - FLOOR, '#7a5236');
  const bands = [FLOOR, 236, 243, 252, 263, H];
  for (let i = 0; i < bands.length - 1; i++) {
    const y0 = bands[i] ?? 0;
    const y1 = bands[i + 1] ?? 0;
    rect(g, 0, y0, W, 1, '#5e3d27');
    rect(g, 0, y0 + 1, W, 1, '#8d6243');
    const step = 44 + i * 16;
    for (let x = (i * 29) % step; x < W; x += step) rect(g, x, y0 + 1, 1, y1 - y0 - 1, '#5e3d27');
  }

  // rug
  for (let y = 231; y <= 240; y++) {
    const inset = y === 231 || y === 240 ? 16 : y === 232 || y === 239 ? 6 : 0;
    rect(g, 150 + inset, y, 180 - inset * 2, 1, y === 231 || y === 240 ? '#a3557a' : '#7a3a5a');
  }
  for (let x = 166; x < 316; x += 10) rect(g, x, 235, 4, 1, '#c27a9a');

  // door + the rules
  rect(g, 14, 104, 52, FLOOR - 104, '#d8d0c4');
  rect(g, 14, 104, 52, 1, '#f2ece2');
  rect(g, 17, 107, 46, FLOOR - 107, INK);
  rect(g, 18, 108, 44, FLOOR - 108, '#8a5a3c');
  for (const [px, py, pw, ph] of [
    [22, 114, 16, 40],
    [42, 114, 16, 40],
    [22, 162, 16, 60],
    [42, 162, 16, 60],
  ] as const) {
    rect(g, px, py, pw, ph, '#6b4329');
    rect(g, px + 1, py + 1, pw - 1, ph - 1, '#a06d4a');
    rect(g, px + 1, py + 1, pw - 2, ph - 2, '#8a5a3c');
  }
  rect(g, 54, 170, 5, 5, INK);
  rect(g, 55, 171, 3, 3, '#e0b04a');
  rect(g, 55, 171, 1, 1, '#fff1b8');
  rect(g, 23, 119, 32, 40, '#2a2235');
  rect(g, 24, 120, 30, 38, '#f3eedf');
  rect(g, 24, 120, 30, 5, '#d9534f');
  for (let i = 0; i < 9; i++) {
    rect(g, 26, 128 + i * 3, 2, 1, '#a0505a');
    rect(g, 29, 128 + i * 3, 10 + ((i * 7) % 13), 1, '#7a7a8a');
  }
  rect(g, 22, 118, 6, 3, '#e9dcae');
  rect(g, 50, 118, 6, 3, '#e9dcae');

  // family photo over the bed
  rect(g, 117, 118, 26, 22, INK);
  rect(g, 118, 119, 24, 20, '#c9a35a');
  rect(g, 120, 121, 20, 16, '#8ec3ee');
  rect(g, 120, 131, 20, 6, '#5f9a4e');
  for (const [fx, fh, col] of [
    [123, 9, '#d9534f'],
    [128, 7, '#f2aa3c'],
    [133, 9, '#4862ab'],
  ] as const) {
    rect(g, fx, 137 - fh, 3, fh - 3, col);
    rect(g, fx, 137 - fh - 2, 3, 3, '#f7caa3');
  }

  // bed
  rect(g, 77, 148, 10, 82, INK);
  rect(g, 78, 150, 8, 80, '#6b4630');
  rect(g, 78, 149, 8, 1, '#6b4630');
  rect(g, 79, 151, 2, 76, '#87593c');
  rect(g, 77, 199, 112, 22, INK);
  rect(g, 78, 200, 110, 20, '#6b4630');
  rect(g, 78, 200, 110, 2, '#87593c');
  rect(g, 80, 220, 5, 10, INK);
  rect(g, 180, 220, 5, 10, INK);
  rect(g, 86, 212, 94, 8, '#3a2a1e');
  rect(g, 86, 191, 96, 10, INK);
  rect(g, 86, 192, 96, 9, '#e8e4f0');
  rect(g, 86, 181, 23, 12, INK);
  rect(g, 87, 182, 21, 10, '#f4f1f8');
  rect(g, 87, 190, 21, 2, '#cfcae0');
  rect(g, 103, 187, 80, 22, INK);
  rect(g, 104, 188, 78, 20, '#4a6cc2');
  rect(g, 104, 188, 78, 3, '#6d8fe0');
  rect(g, 104, 204, 78, 4, '#3d5aa6');
  for (let i = 0; i < 9; i++) {
    const sx = 110 + i * 8;
    const sy = 194 + ((i * 5) % 9);
    rect(g, sx, sy, 1, 1, '#ffe78a');
    rect(g, sx - 1, sy + 1, 3, 1, '#ffe78a');
    rect(g, sx, sy + 2, 1, 1, '#ffe78a');
  }
  rect(g, 181, 168, 10, 62, INK);
  rect(g, 182, 170, 8, 60, '#6b4630');
  rect(g, 182, 169, 8, 1, '#6b4630');
  rect(g, 183, 171, 2, 56, '#87593c');

  // laundry pile
  const blob = (x: number, y: number, w: number, h: number, col: string, sh: string): void => {
    rect(g, x - 1, y, w + 2, h, INK);
    rect(g, x, y - 1, w, h + 1, INK);
    rect(g, x, y, w, h, col);
    rect(g, x, y + h - 2, w, 2, sh);
  };
  blob(206, 214, 18, 16, '#4f9a5a', '#3a7444');
  blob(194, 219, 16, 11, '#c84a4a', '#9a3434');
  blob(212, 223, 14, 7, '#4862ab', '#30447f');
  rect(g, 200, 214, 7, 5, INK);
  rect(g, 201, 215, 5, 3, '#f4f2f7');
  rect(g, 201, 215, 5, 1, '#e24a52');

  // window
  rect(g, 222, 47, 92, 3, '#c9a35a');
  rect(g, 220, 46, 4, 5, '#e0b04a');
  rect(g, 312, 46, 4, 5, '#e0b04a');
  rect(g, 234, 54, 68, 90, '#e6e0d6');
  dgrad(g, 240, 60, 56, 78, '#0b0d2c', '#2c2a5e');
  const r = (n: number): number => (Math.sin(n * 91.7) * 43758.5) % 1;
  for (let i = 0; i < 18; i++)
    rect(
      g,
      241 + Math.abs(r(i)) * 54,
      61 + Math.abs(r(i + 40)) * 40,
      1,
      1,
      i % 4 ? '#8f93c8' : '#ffffff',
    );
  disc(g, 284, 74, 7, '#fff5d6');
  disc(g, 287, 72, 6, '#1b1c44');
  for (let x = 240; x < 296; x++) {
    const hh =
      118 +
      Math.round(Math.sin(x * 0.4) * 2) -
      (x > 248 && x < 262 ? 8 : 0) -
      (x > 272 && x < 288 ? 5 : 0);
    rect(g, x, hh, 1, 138 - hh, '#151431');
  }
  for (const [wx, wy] of [
    [251, 114],
    [256, 114],
    [276, 117],
    [281, 117],
    [251, 120],
  ] as const)
    rect(g, wx, wy, 2, 2, '#ffcf6b');
  rect(g, 266, 60, 3, 78, '#e6e0d6');
  rect(g, 240, 97, 56, 3, '#e6e0d6');
  rect(g, 230, 142, 76, 5, '#f0ebe2');
  rect(g, 230, 146, 76, 1, '#a8a0b8');
  for (const cx of [224, 298]) {
    rect(g, cx, 50, 14, 98, '#7a4d9a');
    for (let i = 0; i < 14; i += 4) rect(g, cx + i, 50, 1, 98, '#5f3a7a');
    rect(g, cx + 2, 50, 1, 98, '#9466b8');
    rect(g, cx, 146, 14, 2, '#5f3a7a');
  }

  // poster
  rect(g, 323, 59, 36, 50, INK);
  rect(g, 324, 60, 34, 48, '#f0ece0');
  rect(g, 326, 62, 30, 44, '#1e2a4a');
  disc(g, 340, 80, 8, '#e0864a');
  line(g, 327, 84, 353, 76, '#f5c38a');
  for (const [sx, sy] of [
    [330, 66],
    [350, 70],
    [334, 98],
    [352, 95],
    [345, 64],
  ] as const)
    rect(g, sx, sy, 1, 1, '#ffffff');
  rect(g, 329, 96, 24, 7, '#d9534f');
  rect(g, 322, 58, 5, 3, '#e9dcae');
  rect(g, 355, 58, 5, 3, '#e9dcae');

  // desk, chair, lamp
  rect(g, 305, 183, 82, 7, INK);
  rect(g, 306, 184, 80, 5, '#9a6a45');
  rect(g, 306, 184, 80, 1, '#b5845a');
  rect(g, 306, 188, 80, 1, '#6f4a30');
  rect(g, 308, 190, 5, 40, INK);
  rect(g, 309, 190, 3, 40, '#7a5236');
  rect(g, 351, 189, 31, 26, INK);
  rect(g, 352, 190, 29, 24, '#87593c');
  rect(g, 352, 201, 29, 1, '#6b4329');
  rect(g, 364, 195, 5, 2, '#e0b04a');
  rect(g, 364, 206, 5, 2, '#e0b04a');
  rect(g, 378, 214, 4, 16, INK);
  rect(g, 315, 180, 16, 4, '#f4f1f8');
  for (let i = 0; i < 3; i++) rect(g, 317, 181 + i, 10, 1, i === 1 ? '#9aa0c8' : '#f4f1f8');
  rect(g, 318, 178, 14, 2, '#f4f1f8');
  rect(g, 331, 181, 10, 1, '#f2c84a');
  rect(g, 341, 181, 2, 1, '#e8a0a0');
  rect(g, 337, 172, 24, 12, INK);
  rect(g, 338, 173, 22, 10, '#2a2833');
  rect(g, 339, 174, 20, 8, '#1a0808');
  // lamp
  rect(g, 365, 179, 14, 5, INK);
  rect(g, 366, 180, 12, 3, '#3b8a6e');
  line(g, 372, 179, 376, 160, INK);
  line(g, 373, 179, 377, 160, '#3b8a6e');
  line(g, 376, 160, 370, 151, INK);
  line(g, 377, 160, 371, 151, '#3b8a6e');
  for (let i = 0; i < 8; i++)
    rect(g, 362 + Math.floor(i / 2), 146 + i, 16 - i, 1, i === 0 ? INK : '#3b8a6e');
  rect(g, 362, 146, 1, 9, INK);
  // chair
  rect(g, 343, 165, 7, 36, INK);
  rect(g, 344, 166, 5, 34, '#3f3a5e');
  rect(g, 321, 197, 30, 6, INK);
  rect(g, 322, 198, 28, 4, '#4a4470');
  rect(g, 334, 203, 4, 18, INK);
  rect(g, 322, 221, 28, 3, INK);
  rect(g, 322, 224, 3, 3, INK);
  rect(g, 347, 224, 3, 3, INK);

  // dresser
  rect(g, 393, 183, 76, 6, INK);
  rect(g, 394, 184, 74, 4, '#a06d4a');
  rect(g, 395, 188, 72, 38, INK);
  rect(g, 396, 188, 70, 37, '#8a5a3c');
  for (let i = 0; i < 3; i++) {
    rect(g, 398, 190 + i * 12, 66, 1, '#6b4329');
    rect(g, 398, 190 + i * 12 + 10, 66, 1, '#a06d4a');
    rect(g, 412, 194 + i * 12, 5, 2, '#e0b04a');
    rect(g, 445, 194 + i * 12, 5, 2, '#e0b04a');
  }
  rect(g, 398, 225, 4, 5, INK);
  rect(g, 460, 225, 4, 5, INK);
  return layer;
}

export default function roomScene(opts: SceneOptions): Scene {
  const ending = opts.ending === true;
  const bg = paintRoom();
  const bgPixels = bg.g.getImageData(0, 0, W, H).data;
  const kidLayer = createLayer(20, 34);
  const dark = new Darkness([8, 6, 22]);
  const particles = new Particles();
  const script = new Script();

  const kid: Kid = {
    x: ending ? 404 : 62,
    y: FLOOR,
    vx: 0,
    vy: 0,
    face: ending ? -1 : 1,
    onGround: true,
    animT: 0,
    expr: ending ? 'dazed' : 'annoyed',
    anim: null,
  };
  let t = 0;
  let phase: Phase = ending ? 'e-intro' : 'intro';
  let lampOn = true;
  let lampFlicker = 0;
  let tvOn = false;
  let tvLevel = 0;
  let tvFace = 0;
  let clock = ending ? '9:01' : '8:57';
  let shake = 0;
  let overlay: Overlay | null = null;
  let hintMsg = '';
  let hintT = 0;
  let voice: { msg: string; t: number } | null = null;
  const said = new Set<string>();
  const seen = new Map<ZoneId, number>();
  let bedBounces = 0;
  let momYelled = false;
  let doorTried = false;
  let suckT = 0;
  let endStep = 0;
  let inBed = false;
  let dazeT = ending ? 200 : 0;
  let theEnd = 0;
  let afterglow = ending ? 1 : 0;
  let unplugged = false;

  setCRT(false);
  setStatic(0);
  setDread(ending ? 0 : 0.12);
  music(ending ? 'end' : 'room');

  const walkHint = isTouch
    ? '◀ ▶ walk   ·   E look at things'
    : '← → walk   ·   E look at things   ·   SPACE jump';

  function showHint(msg: string, frames = 320): void {
    hintMsg = msg;
    hintT = frames;
  }

  // ── Opening ──
  if (!ending) {
    script.run(
      wait(40),
      say('think', '(Sent to my room. AGAIN.)', { expr: 'annoyed' }),
      say('think', '(All because of ONE tiny rule.)', { expr: 'annoyed' }),
      say('think', '(Okay. Maybe four tiny rules.)', { expr: 'normal' }),
      act(() => {
        phase = 'free';
        showHint(walkHint, 400);
      }),
    );
  } else {
    script.run(
      wait(90),
      act(() => {
        kid.expr = 'scared';
      }),
      say('think', '(...!)', { expr: 'scared' }),
      say('think', "(My room. It's my ROOM. I'm HOME.)", { expr: 'happy' }),
      act(() => {
        kid.expr = 'normal';
      }),
      say('think', '(The clock says 9:01. It felt like years in there.)', { expr: 'normal' }),
      say('remy', "Ow. You're squeezing me, kid.", { expr: 'normal' }),
      say('kid', 'Remy! You made it!', { expr: 'happy' }),
      say('remy', 'Fresh batteries. Best night of my life. ...Shh. Listen.'),
      say('mom', 'Luna? Are you okay up there? I heard a thump.'),
      say('kid', "...Yeah! I'm okay, Mom!", { expr: 'happy' }),
      say('mom', 'Okay, sweetie. Lights out at nine-thirty!'),
      say('kid', '...Okay!', { expr: 'happy' }),
      say('think', "(Huh. Never thought I'd be happy to hear that.)", { expr: 'happy' }),
      say('think', '(Actually... I think the list needs one more rule.)', { expr: 'normal' }),
      act(() => {
        phase = 'e-free';
        showHint('Add a rule to the list on the door.', 9999);
      }),
    );
  }

  function zoneAt(x: number): Zone | undefined {
    return ZONES.find((z) => x >= z.x0 && x <= z.x1);
  }

  function lookLines(id: ZoneId, n: number): readonly LookLine[] {
    switch (id) {
      case 'bed':
        return n
          ? [['think', '(Still made. For now.)']]
          : [
              ['think', '(Rule seven: make your bed. Every. Single. Day.)', 'annoyed'],
              ['think', "(I'm just going to mess it up again tonight!)", 'annoyed'],
            ];
      case 'laundry':
        return n
          ? [['think', "(It's a pile. It's fine.)"]]
          : [
              ['think', '(Rule eight: clothes go IN the hamper.)'],
              ['think', '(The floor is basically a hamper. A big flat hamper.)', 'happy'],
            ];
      case 'window':
        return n
          ? [['think', '(Dark out.)']]
          : [
              ['think', '(Everybody else is still outside.)', 'sad'],
              [
                'think',
                "(Rule five: be home before dark. Like the dark's gonna eat me or something.)",
                'annoyed',
              ],
            ];
      case 'desk':
        return n
          ? [['think', `(${clock}. Still homework.)`]]
          : [
              ['think', '(Math homework. Rule two: homework BEFORE games.)', 'annoyed'],
              ['think', `(The clock says ${clock}. Bedtime is basically now.)`, 'sad'],
            ];
      case 'tv':
        return n
          ? [['think', '(Off. Like always.)']]
          : [
              ['think', '(Rule nine: no TV after nine.)'],
              ['think', `(It's ${clock}. Three whole minutes of TV. What's the point.)`, 'annoyed'],
            ];
      case 'rules':
        return [];
    }
  }

  function look(id: ZoneId): void {
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    if (id === 'rules') {
      overlay = {
        t: 0,
        add: false,
        done: false,
        after: () => {
          if (n) return;
          script.run(
            say('think', '(Fifteen rules. FIFTEEN.)', { expr: 'annoyed' }),
            say('think', '(Number fourteen was added after The Incident. It was ONE time.)', {
              expr: 'annoyed',
            }),
          );
        },
      };
      return;
    }
    script.run(
      ...lookLines(id, n).map(([who, txt, expr]) => say(who, txt, { expr: expr ?? 'normal' })),
    );
  }

  function startEvent(): void {
    phase = 'event';
    hintT = 0;
    script.run(
      wait(20),
      say('kid', 'Ugh! I wish there were NO rules. None. Zero!', { expr: 'annoyed' }),
      wait(50),
      act(() => {
        clock = '9:00';
        sfx('beep');
      }),
      wait(50),
      act(() => {
        tvOn = true;
        tvLevel = 0.35;
        sfx('tvon');
        setStatic(0.12);
        setDread(0.4);
        shake = 3;
        music(null);
        kid.expr = 'scared';
      }),
      wait(30),
      act(() => {
        lampFlicker = 70;
      }),
      wait(90),
      say('kid', '...The TV just turned on. By itself.', { expr: 'scared' }),
      say('voice', '...hey... ...kid...'),
      say('kid', 'H-hello?', { expr: 'scared' }),
      say('voice', '...I heard your wish...'),
      say('voice', '...come closer... ...I can make it come true...'),
      act(() => {
        phase = 'approach';
      }),
    );
  }

  function startSuck(): void {
    phase = 'suck';
    suckT = 0;
    voice = null;
    kid.anim = 'reach';
    kid.face = 1;
    sfx('click');
  }

  function bedSequence(): void {
    script.run(
      act(() => {
        inBed = true;
        lampOn = false;
        sfx('click');
        music(null);
      }),
      wait(150),
      act(() => {
        tvFace = 26;
        setStatic(0.25);
        voice = { msg: '...see you next time...', t: 0 };
      }),
      wait(30),
      act(() => {
        setStatic(0);
      }),
      wait(110),
      act(() => {
        voice = null;
        music('kitchen');
        setDread(0.3);
      }),
      wait(160),
      say('woman', 'Dinner is ready.'),
      act(() => {
        theEnd = 1;
        game.finished = true;
        save();
        music('end');
        setDread(0);
      }),
    );
  }

  function useEnding(id: ZoneId): void {
    if (endStep === 0 && id === 'rules') {
      overlay = {
        t: 0,
        add: true,
        done: false,
        after: () => {
          endStep = 1;
          script.run(
            say('think', '(There. Perfect.)', { expr: 'happy' }),
            act(() => {
              showHint('Unplug the TV.', 9999);
            }),
          );
        },
      };
      hintT = 0;
      return;
    }
    if (endStep === 1 && id === 'tv') {
      hintT = 0;
      unplugged = true;
      sfx('unplug');
      script.run(
        say('think', '(Unplugged. Just in case.)', { expr: 'normal' }),
        wait(40),
        say('remy', '(a tiny voice from the remote) ...Night, kid.'),
        say('kid', '...Night, Remy.', { expr: 'happy' }),
        act(() => {
          endStep = 2;
          showHint('Time for bed.', 9999);
        }),
      );
      return;
    }
    if (endStep === 2 && id === 'bed') {
      hintT = 0;
      endStep = 3;
      bedSequence();
      return;
    }
    const lines: Record<ZoneId, readonly LookLine[]> = {
      rules: [['think', '(Sixteen rules. Sixteen is a good number.)', 'happy']],
      bed: [['think', endStep < 2 ? '(Not yet. One more thing.)' : '(Bed.)']],
      laundry: [['think', '(...Fine. Hamper. Tomorrow. Promise.)']],
      window: [['think', "(Still dark out. ...I'm good in here, actually.)", 'happy']],
      desk: [['think', '(Homework first tomorrow. Before games. Obviously.)', 'happy']],
      tv: [['think', unplugged ? "(It's staying unplugged.)" : '(Not yet.)']],
    };
    script.run(...lines[id].map(([who, txt, expr]) => say(who, txt, { expr: expr ?? 'normal' })));
  }

  function moveKid(locked: boolean): void {
    let dir = 0;
    if (!locked) {
      if (input.down('left')) dir--;
      if (input.down('right')) dir++;
    }
    kid.vx = dir ? approach(kid.vx, dir * 1.6, 0.3) : approach(kid.vx, 0, 0.4);
    if (dir) kid.face = dir;
    if (!locked && kid.onGround && (input.hit('jump') || input.hit('up'))) {
      kid.vy = -5.3;
      kid.onGround = false;
      sfx('jump');
    }
    kid.vy = Math.min(6, kid.vy + 0.3);
    kid.x = clamp(kid.x + kid.vx, 14, 466);
    const prevY = kid.y;
    kid.y += kid.vy;
    const overBed = kid.x > BED.x0 && kid.x < BED.x1;
    const wasGround = kid.onGround;
    kid.onGround = false;
    if (overBed && kid.vy >= 0 && prevY <= BED.top + 0.01 && kid.y >= BED.top) {
      kid.y = BED.top;
      if (kid.vy > 2.5 && !locked) {
        kid.vy = -Math.min(6.2, kid.vy * 0.95 + 0.6);
        bedBounces++;
        sfx('thump');
        if (bedBounces >= 4 && !momYelled && phase === 'free') {
          momYelled = true;
          script.run(
            wait(20),
            say('mom', 'LUNA! No jumping on the bed! Rule FOURTEEN!'),
            say('think', '(...How does she even KNOW?)', { expr: 'scared' }),
          );
        }
      } else {
        kid.vy = 0;
        kid.onGround = true;
      }
    } else if (kid.y >= FLOOR) {
      kid.y = FLOOR;
      if (!wasGround && kid.vy > 1.5) sfx('land');
      kid.vy = 0;
      kid.onGround = true;
      bedBounces = 0;
    }
    if (kid.onGround && Math.abs(kid.vx) > 0.2) kid.animT++;
    else kid.animT = 0;
  }

  function updateOverlay(o: Overlay): void {
    o.t++;
    if (o.add) {
      const n = Math.floor(Math.max(0, o.t - 40) / 6);
      if (n <= NEW_RULE.length && (o.t - 40) % 6 === 0 && o.t > 40) sfx('scribble');
      o.done = n >= NEW_RULE.length + 3;
    } else {
      o.done = o.t > 20;
    }
    if (o.done && input.ok()) {
      overlay = null;
      sfx('select');
      o.after();
    }
  }

  function updateApproach(): void {
    const d = Math.abs(kid.x - TV.cx);
    const close = clamp(1 - (d - 30) / 320, 0, 1);
    tvLevel = 0.35 + close * 0.65;
    setStatic(0.12 + close * 0.6);
    shake = Math.max(shake, close * 1.4);
    const lines: ReadonlyArray<readonly [number, string]> = [
      [300, 'closer...'],
      [210, 'no bedtime... no chores... no rules...'],
      [120, 'just touch the screen...'],
    ];
    for (const [range, msg] of lines) {
      if (d < range && !said.has(msg)) {
        said.add(msg);
        voice = { msg, t: 0 };
      }
    }
  }

  function updateSuck(): void {
    suckT++;
    setStatic(Math.min(1, 0.7 + suckT / 100));
    shake = Math.min(3, 1 + suckT / 40);
    if (suckT === 40) sfx('whoosh');
    if (suckT > 30) {
      for (let i = 0; i < 7; i++) {
        const px = Math.floor(rand(W));
        const py = Math.floor(rand(H));
        const k = (py * W + px) * 4;
        particles.add({
          x: px,
          y: py,
          life: 60,
          c: `rgb(${bgPixels[k] ?? 0},${bgPixels[k + 1] ?? 0},${bgPixels[k + 2] ?? 0})`,
          s: Math.random() < 0.3 ? 2 : 1,
          to: { x: TV.cx, y: TV.cy, k: 0.05 + Math.random() * 0.04 },
        });
      }
    }
    if (suckT === 125) go('world', { id: 'hub', arrive: true }, 35, '#ffffff');
  }

  function update(): void {
    t++;
    if (hintT > 0 && hintT < 9000) hintT--;
    if (dazeT > 0) dazeT--;
    shake = shake > 0.2 ? shake * 0.9 : 0;
    if (afterglow > 0) afterglow = Math.max(0, afterglow - 0.012);
    if (tvFace > 0) tvFace--;
    particles.update();

    if (theEnd) {
      theEnd++;
      if (theEnd > 120 && input.ok()) go('title', {}, 50);
      return;
    }

    if (lampFlicker > 0) {
      lampFlicker--;
      lampOn = lampFlicker > 0 ? Math.random() < 0.45 : false;
      if (lampFlicker % 9 === 0) sfx('spark');
    }

    if (overlay) {
      updateOverlay(overlay);
      return;
    }

    script.focusY = kid.y - 15;
    const wasBusy = script.busy;
    script.update();
    const locked = wasBusy || script.busy || !ACTIVE_PHASES.includes(phase) || inBed;
    if (phase !== 'suck' && !inBed) moveKid(locked);

    if (phase === 'free' && !script.busy && seen.has('rules') && seen.size >= 3) startEvent();
    if (phase === 'approach') updateApproach();
    if (voice) voice.t++;

    if (!locked && input.hit('act')) {
      const zone = zoneAt(kid.x);
      if (zone && kid.onGround) {
        if (phase === 'free') look(zone.id);
        else if (phase === 'e-free') useEnding(zone.id);
        else if (phase === 'approach') {
          if (zone.id === 'tv') startSuck();
          else if (zone.id === 'rules') {
            script.run(
              say('think', doorTried ? '(Still locked!)' : "(The door won't open!)", {
                expr: 'scared',
              }),
            );
            doorTried = true;
          }
        }
      }
    }
    if (phase === 'suck') updateSuck();
  }

  function tvScreen(g: Ctx, sx: number, sy: number, sw: number, sh: number): void {
    if (tvFace > 0) {
      staticRect(g, sx, sy, sw, sh);
      if (tvFace % 6 < 4) hostFace(g, sx, sy, sw, sh, { expr: 'grin', t, glitch: true });
      return;
    }
    if (!tvOn) {
      rect(g, sx, sy, sw, sh, '#1d2723');
      rect(g, sx + 2, sy + 2, 10, 1, '#2f3d37');
      rect(g, sx + 2, sy + 2, 1, 8, '#2f3d37');
      if (afterglow > 0)
        disc(g, sx + sw / 2, sy + sh / 2, Math.max(0, Math.round(afterglow * 3)), '#dff6ff');
      return;
    }
    staticRect(g, sx, sy, sw, sh);
    if (phase === 'suck' && suckT % 6 < 3) rect(g, sx, sy, sw, sh, '#e8f8ff');
    if (phase === 'approach' && Math.random() < tvLevel * 0.12)
      hostFace(g, sx, sy, sw, sh, { expr: 'grin', t, glitch: true });
  }

  function drawKidFigure(g: Ctx): void {
    if (inBed) {
      g.save();
      g.beginPath();
      g.rect(80, 150, 40, 37);
      g.clip();
      drawKid(g, 98, 204, { face: 1, blink: true, expr: 'happy' });
      g.restore();
    } else if (phase === 'suck' && suckT > 40) {
      const p = easeInOut(Math.min(1, (suckT - 40) / 80));
      kidLayer.g.clearRect(0, 0, 20, 34);
      drawKid(kidLayer.g, 10, 32, { anim: 'fall', face: 1, expr: 'scared' });
      const cx = lerp(kid.x, TV.cx, p);
      const cy = lerp(kid.y - 16, TV.cy, p);
      const dw = Math.max(
        1,
        Math.round(20 * (1 - p * 0.92) * (1 + Math.sin(t * 0.8) * 0.15 * (1 - p))),
      );
      const dh = Math.max(1, Math.round(34 * (1 - p * 0.9)));
      if (p < 1)
        g.drawImage(
          kidLayer.canvas,
          0,
          0,
          20,
          34,
          Math.round(cx - dw / 2),
          Math.round(cy - dh / 2),
          dw,
          dh,
        );
    } else {
      let anim: KidAnim = kid.anim ?? 'idle';
      let frame = Math.floor(t / 40) % 2;
      if (!kid.anim) {
        if (!kid.onGround) anim = kid.vy < 0 ? 'jump' : 'fall';
        else if (Math.abs(kid.vx) > 0.2) {
          anim = 'walk';
          frame = Math.floor(kid.animT / 7) % 4;
        }
      }
      drawKid(g, kid.x, kid.y, { face: kid.face, anim, frame, expr: kid.expr, blink: t % 170 < 6 });
      if (dazeT > 0) {
        for (let i = 0; i < 3; i++) {
          const a = t * 0.1 + (i * Math.PI * 2) / 3;
          const stx = Math.round(kid.x + Math.cos(a) * 9);
          const sty = Math.round(kid.y - 34 + Math.sin(a) * 3);
          rect(g, stx, sty - 1, 1, 3, '#ffe45e');
          rect(g, stx - 1, sty, 3, 1, '#ffe45e');
        }
      }
    }
  }

  function drawLighting(g: Ctx): void {
    const lights: Light[] = [];
    if (lampOn) lights.push({ x: 370, y: 172, r: 118, i: 1.05 });
    if (!inBed && phase !== 'suck') lights.push({ x: kid.x, y: kid.y - 14, r: 36, i: 0.4 });
    lights.push({ x: 268, y: 100, r: 64, i: 0.5 });
    lights.push({ x: 268, y: 246, r: 50, i: 0.32 });
    lights.push({ x: 40, y: 232, r: 26, i: 0.5 });
    const tvLight = tvOn ? tvLevel * (0.8 + Math.random() * 0.25) : tvFace > 0 ? 0.6 : 0;
    if (tvLight > 0)
      lights.push({ x: TV.cx, y: TV.cy + 8, r: 70 + tvLight * 120, i: 0.6 + tvLight * 0.6 });
    dark.render(theEnd || inBed ? 0.74 : lampOn ? 0.5 : 0.66, lights);
    dark.draw(g);
    if (lampOn) glow(g, 370, 165, 100, '#ffb85a', 0.2);
    if (tvLight > 0) glow(g, TV.cx, TV.cy, 70 + tvLight * 110, '#8adcff', 0.18 + tvLight * 0.12);
    glow(g, 268, 100, 50, '#9fb0ff', 0.1);
  }

  function promptLabel(zone: Zone): string | null {
    if (phase === 'approach')
      return zone.id === 'tv' ? 'TOUCH' : zone.id === 'rules' ? 'OPEN' : null;
    if (phase === 'e-free') {
      if (zone.id === 'rules') return 'WRITE';
      if (zone.id === 'tv') return endStep === 1 ? 'UNPLUG' : 'LOOK';
      if (zone.id === 'bed') return endStep === 2 ? 'SLEEP' : 'LOOK';
      return 'LOOK';
    }
    return zone.label;
  }

  function draw(): void {
    const g = ctx;
    const sx = shake ? Math.round(rand(-shake, shake)) : 0;
    const sy = shake ? Math.round(rand(-shake, shake)) : 0;
    g.save();
    g.translate(sx, sy);
    g.drawImage(bg.canvas, 0, 0);

    rect(g, 18, 229, 44, 1, t % 97 < 3 && phase === 'approach' ? '#5a4a30' : '#ffd27a');
    text(clock, 349, 174, '#ff4040', { align: 'center' });
    rect(g, 364, 152, 12, 2, lampOn ? '#fff4c8' : '#5a5a4a');
    drawTV(g, TV.x, TV.y, TV.w, TV.h, { grain: true, sw: 38, screen: tvScreen });
    if (unplugged) {
      rect(g, 462, 176, 6, 3, INK);
      line(g, 468, 178, 474, 229, INK);
      rect(g, 470, 226, 6, 4, INK);
      rect(g, 471, 227, 4, 2, '#d8d1c2');
    } else {
      line(g, 462, 176, 470, 222, INK);
    }
    if (ending) drawRemy(g, 398, 190, { lying: true, t });

    drawKidFigure(g);
    drawLighting(g);
    particles.draw(g);

    if (voice && voice.t < 200 && (voice.t < 170 || voice.t % 4 < 2)) {
      text(voice.msg, clamp(TV.cx, 120, W - 120), 100 - Math.min(10, voice.t / 6), '#d8e6f0', {
        align: 'center',
        jitter: 0.25,
        shadow: INK,
      });
    }
    g.restore();

    const canAct = !script.busy && !overlay && !inBed && ACTIVE_PHASES.includes(phase);
    const zone = zoneAt(kid.x);
    if (canAct && kid.onGround && zone) {
      const label = promptLabel(zone);
      if (label) prompt(g, kid.x, kid.y - 46, label, t);
    }
    if (hintT > 0) hint(hintMsg, 254);
    if (overlay) drawRules(g, overlay);
    script.draw(g);
    if (theEnd) drawTheEnd();
  }

  function drawRules(g: Ctx, o: Overlay): void {
    fade(0.5);
    const x = 102;
    const y = 12;
    const w = 276;
    const h = 246;
    rect(g, x - 1, y + 1, w + 2, h, INK);
    rect(g, x + 2, y + 3, w, h, '#0c0a16');
    rect(g, x, y, w, h, '#f6f1e2');
    for (let ly = y + 36; ly < y + h - 4; ly += LINE) rect(g, x + 4, ly + 9, w - 8, 1, '#dcd6ea');
    rect(g, x + 26, y + 30, 1, h - 32, '#f0a0a8');
    rect(g, x, y, w, 26, '#d9534f');
    text('HOUSE RULES', x + w / 2, y + 5, '#fff4e0', { s: 2, align: 'center' });
    RULES.forEach((ruleText, i) => {
      const ly = y + 34 + i * LINE;
      text(`${i + 1}.`, x + 23, ly, '#a0505a', { align: 'right' });
      text(ruleText, x + 31, ly, i === 13 ? '#3a4aa0' : '#2a2235');
    });
    if (o.add) {
      const n = Math.floor(Math.max(0, o.t - 40) / 6);
      const ly = y + 34 + RULES.length * LINE;
      text('16.', x + 23, ly, '#a0505a', { align: 'right' });
      text(NEW_RULE.slice(0, n), x + 31, ly, '#d02a3a');
      if (n < NEW_RULE.length && o.t > 40)
        rect(g, x + 32 + measure(NEW_RULE.slice(0, n)), ly - 2, 2, 10, '#f2c84a');
    }
    if (o.done && (t >> 4) % 2 === 0) text('▼', x + w - 12, y + h - 12, '#d9534f');
  }

  function drawTheEnd(): void {
    fade(Math.min(1, theEnd / 60) * 0.72);
    if (theEnd < 30) return;
    text('THE END', W / 2, 52, '#f3e9d2', { s: 4, align: 'center', outline: INK });
    if (theEnd < 70) return;
    const secs = Math.floor(game.frames / 60);
    const rows: ReadonlyArray<readonly [string, string]> = [
      ['Things found to get home', `${itemCount()} / 3`],
      ['New rules written', '1'],
      ['Times caught', String(game.deaths)],
      ['Time inside the TV', `${Math.floor(secs / 60)}m ${String(secs % 60).padStart(2, '0')}s`],
    ];
    rows.forEach(([k, v], i) => {
      const yy = 116 + i * 14;
      text(k, 150, yy, '#cfcbe6', { shadow: INK });
      text(v, 330, yy, '#ffe45e', { align: 'right', shadow: INK });
    });
    if (theEnd > 120 && (t >> 5) % 2 === 0) {
      text(
        isTouch ? 'TAP TO RETURN TO THE TITLE' : 'PRESS E TO RETURN TO THE TITLE',
        W / 2,
        200,
        '#f2eee6',
        { align: 'center', shadow: INK },
      );
    }
  }

  return {
    busy: () => script.busy || overlay !== null,
    pausable: () => !theEnd,
    timed: false,
    update,
    draw,
  };
}
