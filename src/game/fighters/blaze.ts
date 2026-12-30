import type { Canvas } from '../pixelArt';
import { Painter, tween, type FighterArt, type Pt, type Ramp } from '../painter';
import { breathe, drawArm, drawLeg, place, pose, walkCycle, type HumanLook, type HumanPose } from './human';

/*
 * Blaze in battle. Colours and clothes match the village hero in pixelArt.ts:
 * red spiky hair with orange streaks, yellow headband and scarf, red jacket,
 * dark blue trousers, brown boots.
 */
const INK = '#1a1030';
const RED: Ramp = ['#e8504a', '#c22f3a', '#7d1c36'];
const SCARF: Ramp = ['#fff3bd', '#ffe08a', '#d99a3a'];
const LOOK: HumanLook = {
  leg: ['#4d53a0', '#34386b', '#22244c'],
  boot: ['#a56a49', '#7a4a33', '#4d2c26'],
  arm: RED,
  forearm: ['#ffe0bd', '#f7c79d', '#cf8f6b'],
  hand: SCARF,
  thick: 1, legLength: 9.5, armLength: 8,
};
const HEAD_COLORS: Record<string, string> = {
  k: INK, H: '#e2492c', h: '#9c2320', y: '#ffa63d', t: '#ffe08a', T: '#d99a3a', s: '#f7c79d', d: '#cf8f6b', w: '#ffffff', b: '#7d1c36',
};
/** Faces right. The neck joins near column 9 of the last row. */
export const BLAZE_HEAD = [
  '......k....kk.......',
  '..kk.kHk..kHHk......',
  '..kHkkHHkkHHHk.kk...',
  '...kHHyHHHyHHkkHk...',
  '.kkkHHyyHHyyHHHHk...',
  'kHHHHHHyHHHyHHHHHk..',
  '.kkHhHHHHHHHHyHHHk..',
  '..kHhhHHhHHHHHHyHk..',
  '.kHHhtttttttttttttk.',
  'kHHhTtttttttttttttk.',
  '.kkhhhHhhshhsshhsk..',
  '..khhhsdsskkksskkk..',
  '...khdsdsswksssswk..',
  '....kdssssssssssk...',
  '.....kdssssskkssk...',
  '......kddsssssdk....',
  '.......kkddddkk.....',
] as const;

const SHUT = ['..khhhsdsskkksskkk..', '...khdsdsskksssskk..'];
const HURT_HEAD = BLAZE_HEAD.map((r, i) => (i === 11 ? '..khhhsdssssssssss..' : i === 12 ? SHUT[1]! : r));

function trail(from: Pt, wind: number, length: number, drop: number): Pt[] {
  return [0, 1, 2, 3].map((i) => [from[0] - (length * i) / 3 - wind * i * 0.25, from[1] + (drop * i * i) / 9 - wind * i * 0.28 + (i % 2) * 1.2] as Pt);
}

const W = 104;
const H = 84;
const ANCHOR: Pt = [46, 78];

function draw(q: HumanPose, face: readonly string[] = BLAZE_HEAD): Canvas {
  const p = new Painter(W, H, INK);
  const j = place(ANCHOR, q);
  p.rotate(q.rot, ANCHOR[0], ANCHOR[1] + q.hip[1]);
  const shoulderB: Pt = [j.chest[0] - 3, j.chest[1] + 1];
  const shoulderF: Pt = [j.chest[0] + 1, j.chest[1] + 2];
  drawArm(p, shoulderB, j.hb, LOOK, true);
  p.path(trail([j.chest[0] - 4, j.chest[1] - 2], q.wind, 11, 9), 2.4, 1.2, SCARF);
  drawLeg(p, [j.hip[0] - 2, j.hip[1]], j.fb, LOOK, true);
  drawLeg(p, [j.hip[0] + 1.5, j.hip[1]], j.ff, LOOK, false);
  // Jacket: wide shoulders, belt with a gold buckle.
  p.poly([[j.chest[0] - 6, j.chest[1] - 2], [j.chest[0] + 5, j.chest[1] - 2], [j.hip[0] + 5, j.hip[1] + 1], [j.hip[0] - 5.5, j.hip[1] + 1]], RED);
  p.limb([(j.chest[0] + j.hip[0]) / 2 + 3, (j.chest[1] + j.hip[1]) / 2 - 3], [j.hip[0] + 3, j.hip[1] - 2], 0.8, 0.8, SCARF, false);
  p.limb([j.hip[0] - 4.5, j.hip[1]], [j.hip[0] + 4.5, j.hip[1]], 1.4, 1.4, ['#5a2a4d', '#3a1a38', '#2a1030'], false);
  p.dot(j.hip[0] + 1, j.hip[1] - 1, '#ffd166', 3, 3);
  p.path(trail([j.head[0] - 8, j.head[1] - 7], q.wind * 1.2, 10, 4), 1.4, 0.8, SCARF);
  p.stamp(face, HEAD_COLORS, j.head[0] - 10, j.head[1] - 15);
  p.limb([j.chest[0] - 4, j.chest[1] - 1], [j.chest[0] + 5, j.chest[1]], 2.6, 2.4, SCARF);
  drawArm(p, shoulderF, j.hf, LOOK, false);
  return p.canvas();
}

const guard = pose({});
const punch = (o: Partial<HumanPose>) => pose({ chest: [6, -14], ff: [12, 0], fb: [-11, 0], wind: 9, ...o });

export function blazeArt(): FighterArt {
  const a = (...keys: HumanPose[]) => tween(keys, draw);
  const down = pose({ hip: [2, -6], chest: [-14, 1], head: [-4, 7], hf: [-4, 6], hb: [8, 3], ff: [21, 0], fb: [17, 0], wind: -3 });
  return {
    w: W, h: H, anchor: ANCHOR,
    frames: {
      idle: breathe(guard).map((q) => draw(q)),
      walk: walkCycle(guard, 10).map((q) => draw(q)),
      jump: [
        draw(pose({ hip: [0, -20], ff: [5, -7], fb: [-6, -2], hf: [10, -8], hb: [-6, -6], wind: -3 })),
        draw(pose({ hip: [0, -22], ff: [6, -11], fb: [-5, -8], hf: [9, -4], hb: [-8, -2], wind: 0 })),
        draw(pose({ hip: [0, -20], ff: [5, -5], fb: [-5, -1], hf: [11, -9], hb: [-9, -9], wind: 9 })),
      ],
      // Attack key poses: guard, wind up, hit, hold, guard.
      jab1: a(guard, pose({ chest: [0, -15], hf: [3, 3], hb: [9, -1] }), punch({ hf: [18, -1], hb: [2, 4] }), punch({ hf: [18, 0], hb: [2, 4] }), guard),
      jab2: a(guard, pose({ chest: [3, -15], hb: [-6, 2], hf: [9, 1] }), punch({ chest: [8, -13], hb: [21, 0], hf: [1, 5] }), punch({ chest: [8, -13], hb: [21, 1], hf: [1, 5] }), guard),
      kick: a(guard, pose({ hip: [-2, -20], chest: [-3, -14], ff: [6, -14], fb: [-3, 0], hf: [7, 2], hb: [-6, 2], wind: 6 }), pose({ hip: [2, -20], chest: [-7, -13], ff: [22, -25], fb: [-2, 0], hf: [4, 5], hb: [-9, 1], wind: 10 }), pose({ hip: [2, -20], chest: [-7, -13], ff: [22, -23], fb: [-2, 0], hf: [4, 5], hb: [-9, 1], wind: 9 }), guard),
      heavy: a(guard, pose({ hip: [-4, -13], chest: [-5, -13], hf: [-9, 6], hb: [8, 2], ff: [9, 0], fb: [-11, 0], wind: 2 }), pose({ hip: [6, -20], chest: [7, -14], hf: [15, -8], hb: [-6, 5], ff: [14, 0], fb: [-9, 0], wind: 14 }), pose({ hip: [6, -20], chest: [7, -14], hf: [13, -11], hb: [-6, 5], ff: [14, 0], fb: [-9, 0], wind: 11 }), guard),
      rising: a(guard, pose({ hip: [2, -12], chest: [6, -12], hf: [2, 9], hb: [6, 5], ff: [10, 0], fb: [-9, 0], wind: 2 }), pose({ hip: [6, -28], chest: [2, -16], hf: [9, -19], hb: [-8, 6], ff: [11, -13], fb: [-3, -5], wind: -9 }), pose({ hip: [6, -31], chest: [2, -16], hf: [8, -20], hb: [-8, 7], ff: [10, -16], fb: [-3, -7], wind: -11 }), guard),
      rush: a(pose({ hip: [0, -14], chest: [9, -10], hf: [14, 0], hb: [-8, 4], ff: [12, 0], fb: [-15, -1], wind: 14 }), pose({ hip: [3, -14], chest: [13, -8], head: [4, 0], hf: [19, 0], hb: [-12, -1], ff: [10, -4], fb: [-20, -5], wind: 22 })),
      air: a(pose({ hip: [0, -22], ff: [6, -11], fb: [-5, -8], hf: [9, -4], hb: [-8, -2] }), pose({ hip: [2, -22], chest: [-6, -13], ff: [20, -7], fb: [-3, -14], hf: [3, 5], hb: [-10, -3], wind: 10 })),
      fireball: a(guard, pose({ hip: [-3, -17], chest: [-3, -14], hf: [-7, 6], hb: [-8, 8], fb: [-10, 0] }), pose({ hip: [4, -18], chest: [7, -13], hf: [17, 1], hb: [17, 4], ff: [12, 0], fb: [-10, 0], wind: 11 }), pose({ hip: [4, -18], chest: [6, -13], hf: [16, 1], hb: [16, 4], ff: [12, 0], fb: [-10, 0], wind: 8 }), guard),
      block: [draw(pose({ hip: [-3, -18], chest: [-1, -14], head: [0, -1], hf: [9, -7], hb: [9, 0], ff: [7, 0], fb: [-10, 0], wind: 2 }))],
      dodge: a(pose({ hip: [0, -13], chest: [8, -9], head: [4, 1], hf: [8, 6], hb: [-8, 1], ff: [9, 0], fb: [-14, 0], wind: 12 }), pose({ hip: [0, -11], chest: [10, -8], head: [4, 2], hf: [9, 7], hb: [-10, 0], ff: [13, 0], fb: [-13, 0], wind: 16 })),
      hit: [draw(pose({ hip: [-3, -18], chest: [-7, -13], head: [-2, 0], hf: [10, -3], hb: [-7, -4], ff: [7, 0], fb: [-9, 0], wind: -5 }), HURT_HEAD)],
      charge: [0, 1].map((i) => draw(pose({ hip: [0, -16], chest: [0, -14 - i], hf: [8, 9], hb: [-9, 9], ff: [11, 0], fb: [-11, 0], wind: -8 - i * 3 }))),
      release: a(pose({ hip: [-4, -15], chest: [-6, -13], hf: [-10, 2], hb: [-8, 5], ff: [10, 0], fb: [-12, 0], wind: 0 }), pose({ hip: [7, -17], chest: [9, -12], hf: [18, -1], hb: [18, 3], ff: [16, 0], fb: [-12, 0], wind: 18 })),
      win: [0, 1].map((i) => draw(pose({ hip: [0, -20 - i], chest: [0, -15], hf: [11, -13 - i], hb: [-7, 9], ff: [5, 0], fb: [-5, 0], wind: 3 + i * 3 }))),
      ko: tween([pose({ hip: [-4, -16], chest: [-9, -11], hf: [8, -5], hb: [-8, -5], ff: [10, 0], fb: [2, 0], wind: -4 }), down], (q) => draw(q, HURT_HEAD)),
    },
  };
}
export const blazePicture = () => draw(guard);
