// The Host's stage. He is plugged in at three places; pull all three plugs while dodging
// falling static, scan-line beams and homing eyeballs. When he goes dark, his stolen
// HOME button is all that is left.

import { music, setDread, setStatic, sfx } from '../core/audio';
import {
  H,
  T,
  W,
  canvas,
  clamp,
  createLayer,
  ctx,
  input,
  overlap,
  pick,
  rand,
  setCRT,
  type Ctx,
} from '../core/engine';
import { text } from '../core/font';
import { INK, Particles, disc, drect, glow, rect, staticRect } from '../core/gfx';
import { hint, itemTray, prompt } from '../game/hud';
import { BOSS_MAP, TileMap } from '../game/maps';
import { Player } from '../game/player';
import { Script, act, say, wait, type Step } from '../game/script';
import { K, drawHost, drawItem } from '../game/sprites';
import { game, go, save, type Scene } from '../game/state';

const ANCHOR = { x: 240, y: 128 };
const FLOOR = 240;

interface Plug {
  x: number;
  y: number;
  /** Which wall it is in: 1 left, -1 right, 0 the ceiling. */
  dir: -1 | 0 | 1;
  near(): boolean;
  pulled: boolean;
}

interface Block {
  x: number;
  y: number;
  vy: number;
  warn: number;
  dead: boolean;
}

interface Beam {
  y: number;
  h: number;
  warn: number;
  live: number;
}

interface Eye {
  x: number;
  y: number;
  life: number;
  ph: number;
}

type Phase = 'intro' | 'fight' | 'dead' | 'talk' | 'finale' | 'home' | 'leaving';

export default function bossScene(): Scene {
  const map = new TileMap(BOSS_MAP);
  const player = new Player(240, FLOOR);
  const script = new Script();
  const particles = new Particles();
  const plugs: Plug[] = [
    {
      x: 17,
      y: 150,
      dir: 1,
      near: () => player.cx < 70 && Math.abs(player.feet - 176) < 2 && player.grounded,
      pulled: false,
    },
    {
      x: 463,
      y: 150,
      dir: -1,
      near: () => player.cx > 410 && Math.abs(player.feet - 176) < 2 && player.grounded,
      pulled: false,
    },
    {
      x: 240,
      y: 112,
      dir: 0,
      near: () =>
        Math.abs(player.cx - 240) < 22 && Math.abs(player.feet - 112) < 2 && player.grounded,
      pulled: false,
    },
  ];
  let rain: Block[] = [];
  let beams: Beam[] = [];
  let eyes: Eye[] = [];
  let t = 0;
  let phase: Phase = 'intro';
  let rainT = 60;
  let beamT = 160;
  let eyeT = 200;
  let grace = 0;
  let deadT = 0;
  let invuln = 0;
  let shake = 0;
  let hostHurt = 0;
  let hostShow = false;
  let hintT = 0;
  let crtT = 0;
  const button = { x: 240, y: -20, vy: 0, landed: false };
  const snap = createLayer(W, H);

  setCRT(true);
  setStatic(0.05);
  setDread(0.5);
  music(null);

  function pulledCount(): number {
    return plugs.filter((p) => p.pulled).length;
  }

  script.run(
    wait(30),
    act(() => {
      hostShow = true;
      sfx('tvon');
      shake = 3;
    }),
    wait(40),
    say('host', 'You came to my studio. How rude. How BRAVE.', { expr: 'angry' }),
    say('host', 'Nobody leaves Channel Zero. You will stay right here, and be a rerun, FOREVER.', {
      expr: 'angry',
    }),
    say(
      'remy',
      'Kid! His cords! He is plugged in at three places. Pull the plugs and he goes dark!',
    ),
    act(() => {
      phase = 'fight';
      music('boss');
      hintT = 300;
    }),
  );

  function shatter(x: number, y: number): void {
    for (let i = 0; i < 12; i++) {
      particles.add({
        x: x + rand(-6, 6),
        y: y + rand(-6, 6),
        vx: rand(-2, 2),
        vy: rand(-2.5, 0),
        g: 0.15,
        life: 26,
        c: 'static',
        drag: 0.97,
      });
    }
  }

  function pop(e: Eye): void {
    for (let i = 0; i < 14; i++) {
      particles.add({
        x: e.x,
        y: e.y,
        vx: rand(-1.5, 1.5),
        vy: rand(-1.5, 1.5),
        life: 22,
        c: i % 2 ? '#ff5a7a' : '#ffffff',
        drag: 0.92,
      });
    }
  }

  function clearHazards(): void {
    for (const r of rain) shatter(r.x, r.y + 8);
    rain = [];
    beams = [];
    for (const e of eyes) pop(e);
    eyes = [];
  }

  function die(): void {
    if (phase !== 'fight' || invuln > 0) return;
    phase = 'dead';
    deadT = 0;
    game.deaths++;
    sfx('die');
    shake = 6;
    for (let i = 0; i < 80; i++) {
      particles.add({
        x: player.cx + rand(-7, 7),
        y: player.cy + rand(-13, 13),
        vx: rand(-2.5, 2.5),
        vy: rand(-3, 1.5),
        g: 0.08,
        drag: 0.96,
        life: 40 + rand(30),
        c: i % 3 ? 'static' : pick([K.hood, K.jean, K.skin]),
        s: Math.random() < 0.3 ? 2 : 1,
      });
    }
  }

  function afterPull(lines: Step[], resume: () => void): void {
    phase = 'talk';
    script.run(wait(40), ...lines, act(resume));
  }

  function pull(plug: Plug): void {
    plug.pulled = true;
    sfx('plug');
    shake = 8;
    hostHurt = 80;
    clearHazards();
    for (let i = 0; i < 30; i++) {
      particles.add({
        x: plug.x,
        y: plug.y,
        vx: rand(-3, 3),
        vy: rand(-3, 1),
        g: 0.12,
        life: 30,
        c: i % 2 ? '#fff1b8' : '#7af4ff',
        drag: 0.95,
      });
    }
    const n = pulledCount();
    if (n === 1) {
      afterPull(
        [
          say('host', 'OW! That is MY plug!', { expr: 'hurt' }),
          say('host', 'Do you have ANY idea what the electricity costs in here?', {
            expr: 'angry',
          }),
        ],
        () => {
          phase = 'fight';
          grace = 60;
          beamT = 120;
        },
      );
    } else if (n === 2) {
      afterPull(
        [
          say('host', 'STOP THAT! New rule: NOBODY TOUCHES THE HOST.', { expr: 'angry' }),
          say('kid', 'I thought there were no rules in here.', { expr: 'annoyed' }),
          say('host', '...Rules are perfectly fine when they are MINE.', { expr: 'angry' }),
        ],
        () => {
          phase = 'fight';
          grace = 60;
          beamT = 140;
          eyeT = 90;
        },
      );
    } else {
      music(null);
      phase = 'finale';
      script.run(
        wait(50),
        say('host', 'No... no, no, NO.', { expr: 'hurt' }),
        say('host', 'Do not turn me off. It is so quiet when I am off. It is so—', {
          expr: 'hurt',
        }),
        act(() => {
          crtT = 1;
          sfx('crtoff');
          setStatic(0);
        }),
      );
    }
  }

  function spawnAttacks(): void {
    const n = pulledCount();
    if (grace > 0) {
      grace--;
      return;
    }
    if (--rainT <= 0) {
      rainT = [78, 66, 56][n] ?? 56;
      rain.push({
        x: clamp(player.cx + rand(-56, 56), 26, W - 26),
        y: -18,
        vy: 0,
        warn: 46,
        dead: false,
      });
      sfx('warn');
    }
    if (n >= 1 && --beamT <= 0) {
      beamT = [0, 280, 240][n] ?? 240;
      beams.push({ y: Math.round(player.feet) - 18, h: 14, warn: 72, live: 26 });
      sfx('charge');
    }
    if (n >= 2 && --eyeT <= 0) {
      eyeT = 360;
      eyes.push({ x: 214, y: 34, life: 330, ph: 0 }, { x: 266, y: 34, life: 330, ph: 2 });
    }
  }

  function updateHazards(): void {
    const hitbox = { x: player.x + 2, y: player.y + 3, w: player.w - 4, h: player.h - 5 };
    for (const r of rain) {
      if (r.warn > 0) {
        r.warn--;
        continue;
      }
      r.vy = Math.min(8, r.vy + 0.6);
      r.y += r.vy;
      const tx = Math.floor(r.x / T);
      const ty = Math.floor((r.y + 16) / T);
      if (map.solid(tx, ty) || (map.oneway(tx, ty) && r.y + 16 - r.vy <= ty * T + 1)) {
        r.dead = true;
        shatter(r.x, ty * T - 4);
        sfx('crash');
      }
      if (!r.dead && overlap(hitbox, { x: r.x - 7, y: r.y + 1, w: 14, h: 14 })) die();
    }
    rain = rain.filter((r) => !r.dead);
    for (const b of beams) {
      if (b.warn > 0) {
        b.warn--;
        if (b.warn === 0) {
          sfx('beam');
          shake = 3;
        }
        continue;
      }
      b.live--;
      if (overlap(hitbox, { x: 0, y: b.y, w: W, h: b.h })) die();
    }
    beams = beams.filter((b) => b.warn > 0 || b.live > 0);
    for (const e of eyes) {
      e.life--;
      const dx = player.cx - e.x;
      const dy = player.cy - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.x += (dx / d) * 0.85 + Math.sin(t * 0.08 + e.ph) * 0.5;
      e.y += (dy / d) * 0.85 + Math.cos(t * 0.06 + e.ph) * 0.4;
      if (d < 10) die();
      if (e.life <= 0) pop(e);
    }
    eyes = eyes.filter((e) => e.life > 0);
  }

  function takeButton(): void {
    game.items.homeButton = true;
    save();
    sfx('pickup');
    phase = 'leaving';
    player.locked = true;
    script.run(
      say('remy', 'My HOME button! Oh, kid. Oh, I can feel it. Hold on to me. Hold on TIGHT.'),
      say('kid', 'Are you sure this will work?', { expr: 'scared' }),
      say('remy', 'No. Close your eyes.'),
      act(() => {
        sfx('whoosh');
        go('room', { ending: true }, 70, '#ffffff');
      }),
    );
  }

  function update(): void {
    t++;
    shake = shake > 0.2 ? shake * 0.88 : 0;
    if (hostHurt > 0) hostHurt--;
    if (hintT > 0) hintT--;
    if (invuln > 0) invuln--;
    script.focusY = player.cy;
    script.update();
    particles.update();
    if (crtT) {
      crtT++;
      if (crtT === 100) {
        crtT = 0;
        hostShow = false;
        phase = 'home';
        sfx('thump');
        script.run(wait(30), say('remy', 'Is it over? ...Kid. Look. He dropped something.'));
      }
      return;
    }
    if (phase === 'dead') {
      deadT++;
      if (deadT === 60) {
        player.place(240, FLOOR);
        clearHazards();
        invuln = 90;
        grace = 70;
        phase = 'fight';
      }
      return;
    }
    if (phase === 'home') {
      button.vy = Math.min(5, button.vy + 0.25);
      button.y += button.vy;
      if (button.y > FLOOR - 12) {
        button.y = FLOOR - 12;
        if (!button.landed) {
          button.landed = true;
          sfx('thump');
        }
        button.vy = 0;
      }
    }
    player.locked = script.busy || (phase !== 'fight' && phase !== 'home');
    player.update(map);
    if (phase === 'fight') {
      spawnAttacks();
      updateHazards();
      if (!player.locked && input.hit('act')) {
        const plug = plugs.find((p) => !p.pulled && p.near());
        if (plug) pull(plug);
      }
    } else if (
      phase === 'home' &&
      button.landed &&
      !script.busy &&
      Math.abs(button.x - player.cx) < 14
    ) {
      takeButton();
    }
  }

  function cord(
    g: Ctx,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    sag: number,
    color: string,
  ): void {
    const points: Array<readonly [number, number]> = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      points.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag]);
    }
    for (const [pass, c] of [
      [1, INK],
      [0, color],
    ] as const) {
      let [px, py] = points[0] ?? [x0, y0];
      for (const [x, y] of points.slice(1)) {
        rect(
          g,
          Math.min(px, x) - pass,
          Math.min(py, y) - pass,
          Math.abs(x - px) + 1 + pass * 2,
          Math.abs(y - py) + 1 + pass * 2,
          c,
        );
        px = x;
        py = y;
      }
    }
  }

  function drawStage(g: Ctx): void {
    rect(g, 0, 0, W, H, '#0b0a14');
    staticRect(g, 0, 0, W, H, 0.06);
    for (const [sx, dir] of [
      [40, 1],
      [440, -1],
    ] as const) {
      for (let y = 0; y < 240; y += 2) {
        const cx = sx + dir * y * 0.7 + Math.sin(t * 0.02) * y * 0.2 * dir;
        const hw = 6 + y * 0.18;
        drect(g, cx - hw, y, hw * 2, 2, '#c8b8ff', phase === 'home' ? 0.03 : 0.1);
      }
    }
    for (let x = 24; x < W - 16; x += 16)
      rect(
        g,
        x,
        6,
        3,
        3,
        ((x >> 4) + (t >> 3)) % 3 === 0 && phase !== 'home' ? '#ffe45e' : '#3a2e1a',
      );
  }

  function drawPlugs(g: Ctx): void {
    for (const p of plugs) {
      if (p.dir) {
        const wx = p.dir > 0 ? p.x - 1 : p.x - 8;
        rect(g, wx, p.y - 8, 9, 22, INK);
        rect(g, wx + 1, p.y - 7, 7, 20, '#d8d2c6');
        rect(g, wx + 3, p.y - 3, 1, 3, INK);
        rect(g, wx + 5, p.y - 3, 1, 3, INK);
        if (!p.pulled) {
          const bx = p.dir > 0 ? p.x + 1 : p.x - 11;
          rect(g, bx - 1, p.y - 4, 12, 12, INK);
          rect(g, bx, p.y - 3, 10, 10, '#2c2a36');
          rect(g, bx, p.y - 3, 10, 1, '#4a4858');
        }
      } else {
        rect(g, p.x - 8, p.y - 2, 16, 3, INK);
        rect(g, p.x - 7, p.y - 2, 14, 2, '#d8d2c6');
        if (!p.pulled) {
          rect(g, p.x - 6, p.y - 13, 12, 12, INK);
          rect(g, p.x - 5, p.y - 12, 10, 10, '#2c2a36');
          rect(g, p.x - 5, p.y - 12, 10, 1, '#4a4858');
        }
      }
      if (!p.pulled && phase === 'fight')
        glow(g, p.x, p.y, 18 + Math.sin(t * 0.15) * 3, '#ffe45e', 0.3);
    }
  }

  function drawCords(g: Ctx): void {
    for (const p of plugs) {
      if (p.pulled) {
        const ex = ANCHOR.x + (p.x - 240) * 0.35;
        cord(g, ANCHOR.x + (p.x - 240) * 0.2, ANCHOR.y, ex, 238, 6, '#2c2a36');
        if (t % 10 === 0 && hostShow)
          particles.add({
            x: ex,
            y: 236,
            vx: rand(-1, 1),
            vy: -rand(0.5, 1.5),
            g: 0.1,
            life: 14,
            c: '#7af4ff',
          });
      } else {
        const ex = p.x + p.dir * 9;
        const ey = p.dir ? p.y + 4 : p.y - 10;
        cord(g, ex, ey, ANCHOR.x + (p.x - 240) * 0.2, ANCHOR.y, p.dir ? 26 : -8, '#3a3848');
      }
    }
  }

  function drawHazards(g: Ctx): void {
    for (const b of beams) {
      if (b.warn > 0) {
        if ((b.warn >> 2) % 2) {
          rect(g, 0, b.y + b.h / 2, W, 1, '#ff5a7a');
          text('!', 22, b.y + 3, '#ff5a7a');
          text('!', W - 26, b.y + 3, '#ff5a7a');
        }
      } else {
        rect(g, 0, b.y - 1, W, b.h + 2, '#ff5a7a');
        staticRect(g, 0, b.y, W, b.h, 0.6);
        rect(g, 0, b.y + 4, W, b.h - 8, '#ffffff');
      }
    }
    for (const r of rain) {
      if (r.warn > 0) {
        if ((r.warn >> 2) % 2) {
          text('▼', r.x - 2, 14, '#ff6ad5');
          for (let y = 26; y < 236; y += 8) rect(g, r.x, y, 1, 3, '#ff6ad5');
        }
      } else {
        rect(g, r.x - 8, r.y, 16, 16, INK);
        staticRect(g, r.x - 7, r.y + 1, 14, 14);
        rect(g, r.x - 7, r.y + 1, 14, 1, '#7af4ff');
      }
    }
    for (const e of eyes) {
      const x = Math.round(e.x);
      const y = Math.round(e.y);
      disc(g, x, y, 7, INK);
      disc(g, x, y, 6, '#f4f2fa');
      const dx = clamp(Math.round((player.cx - e.x) / 20), -2, 2);
      const dy = clamp(Math.round((player.cy - e.y) / 20), -2, 2);
      disc(g, x + dx, y + dy, 3, '#5ef2ff');
      disc(g, x + dx, y + dy, 1, INK);
      if (e.life < 60 && e.life % 6 < 3) staticRect(g, x - 6, y - 6, 13, 13, 0.7);
    }
  }

  function drawWorld(g: Ctx): void {
    drawStage(g);
    if (hostShow) {
      const flick = t < 120 && Math.random() < 0.25;
      const talking = script.speaker === 'host';
      if (!flick) {
        drawHost(g, 240, 14, {
          t,
          expr: hostHurt > 0 ? 'hurt' : talking ? 'talk' : 'angry',
          talk: talking,
          glitch: hostHurt > 0 || phase === 'finale',
          armsUp: hostHurt > 0,
        });
      }
    }
    drawCords(g);
    for (const wx of [0, W - T]) {
      rect(g, wx, 0, T, FLOOR, '#0d0c18');
      staticRect(g, wx, 0, T, FLOOR, 0.35);
      rect(g, wx === 0 ? T - 1 : wx, 0, 1, FLOOR, '#5ef2ff');
    }
    for (let ty = 0; ty < map.h; ty++) {
      for (let tx = 0; tx < map.w; tx++) {
        if (map.at(tx, ty) !== '-') continue;
        const x = tx * T;
        const y = ty * T;
        rect(g, x, y, T, 6, INK);
        rect(g, x, y + 1, T, 4, '#1c1a2c');
        staticRect(g, x, y + 2, T, 3, 0.35);
        rect(g, x, y + 1, T, 1, '#5ef2ff');
      }
    }
    rect(g, 0, FLOOR, W, H - FLOOR, '#0d0c18');
    staticRect(g, 0, FLOOR + 1, W, H - FLOOR - 1, 0.4);
    rect(g, 0, FLOOR, W, 1, '#5ef2ff');
    drawPlugs(g);
    drawHazards(g);
    if (phase === 'home' || phase === 'leaving') {
      drect(g, 0, 0, W, H, '#000000', 0.55);
      drawItem(g, 'homeButton', button.x, button.y, t);
    }
    if (phase !== 'dead' && !(invuln > 0 && t % 6 < 3)) player.draw(g, 0, 0);
    particles.draw(g, 0, 0);
  }

  function drawCrtOff(g: Ctx): void {
    snap.g.drawImage(canvas, 0, 0, W, H);
    rect(g, 0, 0, W, H, '#000000');
    const k = crtT;
    if (k < 22) {
      const hh = Math.max(2, Math.round(H * (1 - k / 22) ** 2));
      g.drawImage(snap.canvas, 0, 0, W, H, 0, Math.round(H / 2 - hh / 2), W, hh);
      drect(g, 0, Math.round(H / 2 - hh / 2), W, hh, '#ffffff', k / 22);
    } else if (k < 40) {
      const ww = Math.max(2, Math.round(W * (1 - (k - 22) / 18) ** 2));
      rect(g, W / 2 - ww / 2, H / 2 - 1, ww, 2, '#ffffff');
    } else if (k < 70) {
      const r = Math.max(0, Math.round(3 * (1 - (k - 40) / 30)));
      if (r > 0) disc(g, W / 2, H / 2, r, '#ffffff');
    }
  }

  function draw(): void {
    const g = ctx;
    const sx = shake ? Math.round(rand(-shake, shake)) : 0;
    const sy = shake ? Math.round(rand(-shake, shake)) : 0;
    g.save();
    g.translate(sx, sy);
    drawWorld(g);
    g.restore();

    if (phase === 'fight' && !script.busy) {
      const plug = plugs.find((p) => !p.pulled && p.near());
      if (plug) prompt(g, player.cx, player.y - 24, 'PULL', t);
      if (hintT > 0) hint('Stand by a plug and press E to pull it', 254);
      plugs.forEach((p, i) => {
        rect(g, 20 + i * 14, 36, 10, 10, INK);
        rect(g, 21 + i * 14, 37, 8, 8, p.pulled ? '#3a3848' : '#ffe45e');
      });
    }
    if (phase === 'home' && !script.busy && button.landed) hint('Pick up the HOME button', 254);
    itemTray(g, t);
    script.draw(g);
    if (crtT) drawCrtOff(g);
  }

  return {
    player,
    busy: () => script.busy,
    pausable: () => phase === 'fight',
    timed: true,
    update,
    draw,
  };
}
