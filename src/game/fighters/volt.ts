import type { Canvas } from '../pixelArt';
import { Painter, tween, type FighterArt, type Pt, type Ramp } from '../painter';
import { breathe, drawArm, drawLeg, place, pose, walkCycle, type HumanLook, type HumanPose } from './human';

/* Volt, the Storm Runner: tall, masked, split cape, lightning crest, huge storm gauntlets. */
const INK = '#120c30';
const SUIT: Ramp = ['#5a7cf2', '#3858d6', '#20308f'];
const VIOLET: Ramp = ['#c99bff', '#8a4be0', '#4f2596'];
const METAL: Ramp = ['#eaf6ff', '#9db8dc', '#53668f'];
const HAIR: Ramp = ['#ffffff', '#dcd8ff', '#9a92d8'];
const LOOK: HumanLook = {
  leg: ['#38407e', '#262b5c', '#171a3d'],
  boot: METAL,
  arm: SUIT,
  forearm: METAL,
  hand: METAL,
  thick: 1.05, legLength: 11.5, armLength: 9,
};
const COLORS: Record<string, string> = {
  k: INK, y: '#fff27a', o: '#ffc53d', v: '#8a4be0', V: '#4f2596', l: '#c99bff', c: '#8ffcff', C: '#2fb4e8', m: '#3858d6', w: '#ffffff', M: '#20308f',
};
/** A closed helmet with one glowing visor and a lightning crest. */
export const VOLT_HEAD = [
  '............kkkk..',
  '..........kkyyk...',
  '........kkyyok....',
  '......kkyyyokk....',
  '.....kyyyyyyyyk...',
  '....kkkkkyyyokkk..',
  '...kllvvvkyokvvvk.',
  '..kllvvvvkokvvvvk.',
  '..klvvvvvkkvvvvvk.',
  '..kvvvvkkkkkkkkkkk',
  '..kvvvkccccccwwcck',
  '..kVvvkCccccccwwck',
  '..kVVvvkkkkkkkkkk.',
  '...kVVmmmmmmmmmk..',
  '...kkMMmmkmkmkk...',
  '.....kkMMMMMkk....',
  '.......kkkkk......',
] as const;
const DARK_HEAD = VOLT_HEAD.map((r) => r.replace(/[cCw]/g, 'V'));

const W = 120;
const H = 96;
const ANCHOR: Pt = [54, 90];

function draw(q: HumanPose, spark = 0, head: readonly string[] = VOLT_HEAD): Canvas {
  const p = new Painter(W, H, INK);
  const j = place(ANCHOR, q);
  p.rotate(q.rot, ANCHOR[0], ANCHOR[1] + q.hip[1]);
  // Split cape: two long pointed tails.
  for (const [len, drop, r] of [[22, 22, 3.4], [15, 27, 3]] as const) {
    p.path([0, 1, 2, 3].map((i) => [j.chest[0] - 4 - (len * i) / 3 - q.wind * i * 0.35, Math.min(ANCHOR[1] - 1, j.chest[1] + 1 + (drop * i) / 3 - q.wind * i * 0.45 + (i % 2) * 1.5)] as Pt), r, 0.6, VIOLET);
  }
  const gauntlet = (elbow: Pt, hand: Pt) => {
    p.limb([elbow[0] * 0.5 + hand[0] * 0.5, elbow[1] * 0.5 + hand[1] * 0.5], hand, 3.6, 4.6, METAL);
    p.dot(hand[0] - 1, hand[1] - 1, '#8ffcff', 3, 2);
    for (let i = 0; i < spark; i++) {
      const t = i * 2.4 + spark;
      p.dot(hand[0] + Math.cos(t) * 7, hand[1] + Math.sin(t) * 7, i % 2 ? '#ffffff' : '#fff27a', 2, 1);
      p.dot(hand[0] + Math.cos(t) * 8 + 1, hand[1] + Math.sin(t) * 8 + 1, '#8ffcff', 1, 2);
    }
  };
  const shoulderB: Pt = [j.chest[0] - 3, j.chest[1] + 1];
  const shoulderF: Pt = [j.chest[0] + 1, j.chest[1] + 2];
  gauntlet(drawArm(p, shoulderB, j.hb, LOOK, true), j.hb);
  drawLeg(p, [j.hip[0] - 2, j.hip[1]], j.fb, LOOK, true);
  drawLeg(p, [j.hip[0] + 2, j.hip[1]], j.ff, LOOK, false);
  p.poly([[j.chest[0] - 7, j.chest[1] - 2], [j.chest[0] + 7, j.chest[1] - 2], [j.hip[0] + 4, j.hip[1] + 1], [j.hip[0] - 4, j.hip[1] + 1]], SUIT);
  // Lightning mark on the chest.
  const mid: Pt = [(j.chest[0] + j.hip[0]) / 2 + 1, (j.chest[1] + j.hip[1]) / 2];
  p.poly([[mid[0] + 2, mid[1] - 7], [mid[0] - 2, mid[1]], [mid[0] + 1, mid[1]], [mid[0] - 1, mid[1] + 6], [mid[0] + 4, mid[1] - 2], [mid[0] + 1, mid[1] - 2]], ['#fff27a', '#fff27a', '#ffc53d'], false);
  // White hair streams from under the helmet.
  p.path([0, 1, 2, 3].map((i) => [j.head[0] - 6 - i * 5 - q.wind * i * 0.3, j.head[1] - 5 + i * i * 0.9 - q.wind * i * 0.25 + (i % 2)] as Pt), 3, 0.7, HAIR);
  p.stamp(head, COLORS, j.head[0] - 8, j.head[1] - 15);
  p.oval([j.chest[0] - 1, j.chest[1]], 4.6, 3.4, VIOLET);
  gauntlet(drawArm(p, shoulderF, j.hf, LOOK, false), j.hf);
  return p.canvas();
}

const base: Partial<HumanPose> = { hip: [0, -24], chest: [3, -17], head: [2, -3], hf: [13, 6], hb: [8, 9], ff: [9, 0], fb: [-9, 0], wind: 6 };
const vp = (o: Partial<HumanPose>) => pose({ ...base, ...o });

export function voltArt(): FighterArt {
  const ready = vp({});
  const a = (...keys: HumanPose[]) => { let i = 0; return tween(keys, (q) => draw(q, i++ > 1 ? 5 : 2)); };
  const lunge = vp({ hip: [6, -17], chest: [13, -10], head: [4, -1], hf: [20, 0], hb: [-10, -2], ff: [17, 0], fb: [-19, -2], wind: 22 });
  const crouch = vp({ hip: [-6, -15], chest: [6, -13], hf: [-6, 9], hb: [-9, 4], ff: [9, 0], fb: [-15, 0], wind: 3 });
  const sky = vp({ hip: [0, -25], chest: [-1, -17], hf: [6, -20], hb: [-7, -16], ff: [7, 0], fb: [-8, 0], wind: -5 });
  return {
    w: W, h: H, anchor: ANCHOR,
    frames: {
      idle: breathe(ready).map((q, i) => draw(q, i % 3 === 0 ? 2 : 0)),
      walk: walkCycle(ready, 12).map((q) => draw(q, 1)),
      guard: [0, 1].map((i) => draw(vp({ hip: [-3, -21], chest: [1, -16], head: [0, -1], hf: [12, -3], hb: [11, 5], wind: 3 + i }), 3 + i)),
      flurry: a(ready, vp({ hip: [-3, -21], chest: [-3, -16], hf: [-6, 3], hb: [9, 1] }), vp({ hip: [5, -21], chest: [8, -15], hf: [20, -2], hb: [-4, 5], ff: [15, 0], wind: 12 }), vp({ hip: [6, -21], chest: [10, -14], hb: [22, 0], hf: [2, 6], ff: [15, 0], wind: 13 }), ready),
      dash: a(ready, crouch, lunge, lunge, ready),
      'storm-dash': a(ready, crouch, { ...lunge, wind: 28 }, { ...lunge, wind: 28 }, ready),
      thunder: a(ready, vp({ hip: [0, -19], chest: [0, -16], hf: [9, 8], hb: [-9, 8], wind: 0 }), sky, sky, ready),
      stunned: [0, 1].map((i) => draw(vp({ hip: [-2, -17 + i], chest: [6, -13], head: [4, 2 + i], hf: [5, 15], hb: [-1, 15], ff: [10, 0], fb: [-9, 0], wind: 0 }), 0, i ? DARK_HEAD : VOLT_HEAD)),
      hit: [draw(vp({ hip: [-4, -21], chest: [-8, -15], head: [-2, 0], hf: [11, -4], hb: [-9, -5], wind: -6 }), 1)],
      enrage: [0, 1].map((i) => draw(vp({ hip: [0, -20], chest: [0, -17 - i], hf: [12, 5], hb: [-13, 5], ff: [12, 0], fb: [-12, 0], wind: -10 - i * 4 }), 7 + i)),
      win: [0, 1].map((i) => draw(vp({ hip: [0, -25], chest: [-1, -17], hf: [9, 6], hb: [-3, 8], ff: [5, 0], fb: [-6, 0], wind: 8 + i * 4 }), 2 + i)),
      ko: tween([vp({ hip: [-4, -18], chest: [-9, -12], hf: [8, -5], hb: [-8, -4], wind: -4 }), vp({ hip: [2, -6], chest: [-17, 1], head: [-5, 7], hf: [-4, 6], hb: [9, 3], ff: [25, 0], fb: [20, 0], wind: -4 })], (q) => draw(q, 0, DARK_HEAD)),
    },
  };
}
export const voltPicture = () => draw(vp({}), 2);
