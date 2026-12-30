import type * as Phaser from 'phaser';
import type { FighterState, CombatConfig } from '../core/combat/types';

/**
 * Simple pixel art drawn in code. It is original work with no third-party
 * licence. Real sprite sheets can replace it by providing the same frame names.
 */
export interface Palette { body: string; trim: string; hair: string }

export const FRAME_SIZE = 48;
export const SCALE = 4;

type Rect = [x: number, y: number, w: number, h: number, color: string];

const SKIN = '#f2b98a';
const DARK = '#1c1530';
const PANTS = '#2e2a45';

interface Pose {
  crouch?: number;
  lean?: number;
  legs?: [back: number, front: number];
  front?: [dx: number, dy: number, w: number, h: number];
  back?: [dx: number, dy: number, w: number, h: number];
  aura?: boolean;
  down?: boolean;
}

const GUARD: Pose['front'] = [6, 2, 4, 9];
const POSES: Record<string, Pose> = {
  idle0: {},
  idle1: { crouch: 1 },
  walk0: { legs: [-3, 3] },
  walk1: { legs: [-1, 1], crouch: 1 },
  walk2: { legs: [3, -3] },
  walk3: { legs: [1, -1], crouch: 1 },
  windup: { lean: -2, front: [-1, 2, 5, 4], legs: [-2, 2] },
  punch: { lean: 3, front: [8, 2, 15, 4], legs: [-4, 3] },
  recover: { lean: 1, front: [7, 3, 9, 4], legs: [-3, 2] },
  block: { crouch: 2, lean: -1, front: [8, -5, 4, 15], back: [5, -3, 4, 12] },
  dodge: { crouch: 8, lean: -5, legs: [-5, 5] },
  hit: { lean: -5, front: [-1, -1, 9, 3], back: [-6, -3, 8, 3] },
  charge: { crouch: 4, aura: true, front: [-2, 5, 6, 5], back: [-4, 5, 5, 5], legs: [-5, 5] },
  release: { lean: 4, aura: true, front: [8, 1, 16, 6], back: [6, 6, 13, 4], legs: [-6, 4] },
  win0: { front: [6, -13, 4, 14], back: [-5, 1, 4, 11] },
  win1: { crouch: 1, front: [6, -15, 4, 16], back: [-5, -10, 4, 13] },
  ko: { down: true },
};

export const FRAME_NAMES = Object.keys(POSES);

function parts(p: Pose, c: Palette): Rect[] {
  if (p.down) {
    return [
      [8, 39, 10, 6, PANTS], [17, 37, 14, 8, c.body], [22, 37, 3, 8, c.trim],
      [31, 36, 10, 9, SKIN], [38, 35, 5, 10, c.hair], [20, 43, 10, 3, SKIN],
    ];
  }
  const crouch = p.crouch ?? 0;
  const lean = p.lean ?? 0;
  const [backLeg, frontLeg] = p.legs ?? [-1, 1];
  const torsoX = 19 + lean;
  const torsoY = 22 + crouch;
  const legY = 34 + crouch;
  const arm = (a: NonNullable<Pose['front']>, sleeve: string): Rect[] => {
    const [dx, dy, w, h] = a;
    const x = torsoX + dx;
    const y = torsoY + dy;
    const flat = w >= h;
    // The fist sits at the far end of the arm.
    const fist: Rect = flat ? [x + w - 3, y - 1, 5, h + 2, SKIN] : [x - 1, dy < -6 ? y - 2 : y + h - 3, w + 2, 5, SKIN];
    return [[x, y, w, h, sleeve], fist];
  };
  const leg = (offset: number): Rect[] => {
    const x = 21 + offset;
    return [[x, legY, 4, 46 - legY - 3, PANTS], [x + Math.sign(offset), 43, 6, 3, c.trim]];
  };
  return [
    ...arm(p.back ?? [-3, 3, 4, 8], c.hair),
    ...leg(backLeg),
    [torsoX, torsoY, 10, 13, c.body],
    [torsoX, torsoY + 9, 10, 2, c.trim],
    [torsoX + 6, torsoY + 1, 2, 8, c.trim],
    [torsoX + 1 + Math.sign(lean), torsoY - 10, 9, 10, SKIN],
    [torsoX + Math.sign(lean), torsoY - 12, 11, 4, c.hair],
    [torsoX + Math.sign(lean), torsoY - 9, 3, 7, c.hair],
    [torsoX + 7 + Math.sign(lean), torsoY - 6, 2, 2, DARK],
    [torsoX + 1 + Math.sign(lean), torsoY - 8, 9, 2, c.trim],
    ...leg(frontLeg),
    ...arm(p.front ?? GUARD!, c.body),
  ];
}

function draw(pose: Pose, palette: Palette, flat?: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = FRAME_SIZE;
  const ctx = canvas.getContext('2d')!;
  const rects = parts(pose, palette);
  if (pose.aura && !flat) {
    ctx.fillStyle = palette.trim;
    for (let i = 0; i < 22; i++) ctx.fillRect(10 + ((i * 17) % 30), 8 + ((i * 11) % 36), 1, 3);
  }
  for (const [x, y, w, h, color] of rects) {
    ctx.fillStyle = flat ?? DARK;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = flat ?? color;
    ctx.fillRect(x, y, w, h);
    if (flat || w < 4 || h < 4) continue;
    // Light from the upper left, shade below: gives flat shapes some volume.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(x, y, w - 1, 1);
    ctx.fillRect(x, y, 1, h - 1);
    ctx.fillStyle = 'rgba(20, 8, 50, 0.32)';
    ctx.fillRect(x + 1, y + h - 1, w - 1, 1);
    ctx.fillRect(x + w - 1, y + 1, 1, h - 1);
  }
  return canvas;
}

export function registerFighterTextures(scene: Phaser.Scene, key: string, palette: Palette) {
  for (const [name, pose] of Object.entries(POSES)) {
    if (!scene.textures.exists(`${key}-${name}`)) {
      scene.textures.addCanvas(`${key}-${name}`, draw(pose, palette));
      scene.textures.addCanvas(`${key}-${name}-flash`, draw(pose, palette, '#ffffff'));
    }
  }
}

/** Maps combat state to an animation frame. Rendering never changes the state. */
export function frameFor(f: FighterState, config: CombatConfig, ultimateTick: number | null): string {
  const t = f.actionTick;
  const cycle = (n: number, ticks: number) => Math.floor(t / ticks) % n;
  switch (f.action) {
    case 'idle': return `idle${cycle(2, 24)}`;
    case 'walk': return `walk${cycle(4, 8)}`;
    case 'attack':
      if (t < config.attack.startup) return 'windup';
      return t < config.attack.startup + config.attack.active + 4 ? 'punch' : 'recover';
    case 'block': return 'block';
    case 'dodge': return 'dodge';
    case 'hit': return 'hit';
    case 'ultimate': return (ultimateTick ?? 0) < config.ultimate.impactAt ? 'charge' : 'release';
    case 'win': return `win${cycle(2, 20)}`;
    case 'ko': return t < 10 ? 'hit' : 'ko';
  }
}
