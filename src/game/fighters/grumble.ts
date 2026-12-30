import type { Canvas } from '../pixelArt';
import { blend, joint, Painter, tween, type FighterArt, type Pt, type Ramp } from '../painter';

/* Grumble, the Stone Giant: a walking hill with moss, a small tree and a lantern burning in the chest. */
const INK = '#1c1424';
const ROCK: Ramp = ['#b3a595', '#857a78', '#544c5c'];
const DEEP: Ramp = ['#857a78', '#5f5663', '#3d3547'];
const MOSS: Ramp = ['#9ad45f', '#5c9e4a', '#2f6b48'];
const FIRE: Ramp = ['#fff3b0', '#ffb63d', '#f0702a'];

interface Pose { body: Pt; tilt: number; head: Pt; hf: Pt; hb: Pt; ff: Pt; fb: Pt; glow: number; mouth: number; broken: number }
const BASE: Pose = { body: [0, -36], tilt: 0, head: [21, -19], hf: [25, 21], hb: [-24, 22], ff: [13, 0], fb: [-13, 0], glow: 1, mouth: 0, broken: 0 };
const gp = (o: Partial<Pose>): Pose => ({ ...BASE, ...o });

const W = 150;
const H = 120;
const ANCHOR: Pt = [72, 113];

function rock(c: Pt, r: number, seed: number, squash = 1): Pt[] {
  return Array.from({ length: 9 }, (_, i) => {
    const t = (i / 9) * Math.PI * 2 + seed;
    const k = r * (0.88 + 0.16 * Math.sin(i * 2.7 + seed * 3));
    return [c[0] + Math.cos(t) * k, c[1] + Math.sin(t) * k * squash];
  });
}

function draw(q: Pose): Canvas {
  const p = new Painter(W, H, INK);
  const b: Pt = [ANCHOR[0] + q.body[0], ANCHOR[1] + q.body[1]];
  p.rotate(q.tilt, b[0], b[1] + 14);
  const at = (o: Pt): Pt => [b[0] + o[0], b[1] + o[1]];
  const arm = (shoulder: Pt, hand: Pt, ramp: Ramp, seed: number) => {
    const elbow = joint(shoulder, hand, 17, 16, 1);
    p.limb(shoulder, elbow, 7, 6, ramp);
    p.limb(elbow, hand, 6.5, 8, ramp);
    p.poly(rock(hand, 11.5, seed), ramp);
    // Knuckles.
    for (let i = 0; i < 3; i++) p.dot(hand[0] + 3 - i * 4, hand[1] + 3, INK, 1, 4);
  };
  arm(at([-15, -13]), at(q.hb), DEEP, 0.4);
  for (const [foot, ramp, hipX] of [[q.fb, DEEP, -9], [q.ff, ROCK, 9]] as const) {
    const f: Pt = [ANCHOR[0] + foot[0], ANCHOR[1] + foot[1] - 5];
    p.limb([b[0] + hipX, b[1] + 16], f, 8, 7.5, ramp);
    p.poly([[f[0] - 9, f[1] + 5], [f[0] - 8, f[1] - 3], [f[0] + 6, f[1] - 4], [f[0] + 12, f[1] + 1], [f[0] + 12, f[1] + 5]], ramp);
  }
  // The little tree on the back.
  p.path([at([-13, -20]), at([-16, -30]), at([-14, -37])], 1.8, 1, ['#a0694c', '#7a4a3a', '#5a3432']);
  p.oval(at([-20, -37]), 6, 5, MOSS);
  p.oval(at([-9, -39]), 6, 5, MOSS);
  p.oval(at([-15, -44]), 7, 6, MOSS);
  // Body: one huge boulder.
  p.poly([at([-24, -4]), at([-21, -18]), at([-9, -26]), at([8, -25]), at([21, -17]), at([25, -2]), at([19, 14]), at([7, 21]), at([-10, 21]), at([-20, 13])], ROCK);
  for (const [x, y, r] of [[-14, -21, 8], [-22, -13, 6], [6, -24, 5]] as const) p.tint(at([x, y]), r, x < -20 ? '#2f6b48' : '#5c9e4a', ROCK as string[]);
  for (const [x, y] of [[-15, -24], [-10, -23], [-20, -16], [4, -24]] as const) p.dot(...at([x, y]), '#9ad45f', 3, 1);
  for (const [x, y, w] of [[-18, 2, 5], [-14, 3, 1], [-13, 10, 4], [13, 9, 6], [16, 10, 1], [-6, 17, 4]] as const) p.dot(...at([x, y]), '#544c5c', w, 1);
  // The stolen lantern.
  p.oval(at([4, 1]), 10, 11, [INK, INK, INK]);
  if (q.glow > 0.2) {
    p.oval(at([4, 1]), 7.5, 8.5, q.glow > 0.7 ? FIRE : ['#d98a4a', '#a0503a', '#6a2f3a'], false);
    if (q.glow > 1.3) p.oval(at([4, 1]), 5, 6, ['#ffffff', '#fff3b0', '#ffe08a'], false);
  }
  for (const x of [-1, 4, 9]) p.dot(...at([x, -8]), INK, 1, 18);
  p.dot(...at([-4, 0]), INK, 16, 1);
  if (q.broken > 0.5) for (const [x, y, w, h] of [[-12, -14, 1, 7], [-11, -8, 4, 1], [-8, -7, 1, 6], [15, -14, 1, 6], [13, -9, 3, 1], [-16, 6, 7, 1], [-10, 6, 1, 8]] as const) p.dot(...at([x, y]), '#ffb63d', w, h);
  arm(at([11, -8]), at(q.hf), ROCK, 1.3);
  // Head: low between the shoulders, heavy brow and jaw.
  const h = at(q.head);
  p.poly([[h[0] - 9, h[1] - 7], [h[0] - 3, h[1] - 11], [h[0] + 7, h[1] - 9], [h[0] + 11, h[1] - 1], [h[0] + 9, h[1] + 8], [h[0] - 6, h[1] + 8], [h[0] - 11, h[1] + 1]], ROCK);
  p.tint([h[0] - 3, h[1] - 9], 6, '#5c9e4a', ROCK as string[]);
  p.dot(h[0] - 4, h[1] - 3, INK, 15, 5);
  const eye = q.glow < 0.5 ? '#7d4a5c' : q.glow > 1.3 ? '#ff6a3d' : '#ffd166';
  p.dot(h[0], h[1] - 2, eye, 3, 3);
  p.dot(h[0] + 7, h[1] - 2, eye, 3, 3);
  p.dot(h[0] - 1, h[1] + 4, INK, 11, 1 + Math.round(q.mouth * 3));
  p.dot(h[0] + 1, h[1] + 3, '#e8dcc8', 2, 2);
  p.dot(h[0] + 7, h[1] + 3, '#e8dcc8', 2, 2);
  return p.canvas();
}

export function grumbleArt(): FighterArt {
  const a = (...keys: Pose[]) => tween(keys, draw);
  const cycle = (n: number, f: (t: number) => Partial<Pose>) => Array.from({ length: n }, (_, i) => draw(gp(f((i / n) * Math.PI * 2))));
  const up = gp({ body: [-3, -39], tilt: -0.12, hf: [15, -38], hb: [-9, -40], head: [20, -17], glow: 1.5, mouth: 1 });
  const slammed = gp({ body: [5, -30], tilt: 0.2, hf: [33, 19], hb: [17, 24], head: [24, -13], glow: 1.5, mouth: 1 });
  const wide = gp({ body: [-5, -35], tilt: -0.14, hf: [-10, 2], hb: [-26, 14], glow: 1.4 });
  const swung = gp({ body: [8, -34], tilt: 0.16, hf: [44, 2], hb: [-22, 12], head: [24, -17], glow: 1.4, mouth: 1 });
  return {
    w: W, h: H, anchor: ANCHOR,
    frames: {
      idle: cycle(6, (t) => ({ body: [0, -36 + Math.sin(t)], hf: [27, 20 + Math.sin(t) * 1.5], glow: 1 + Math.sin(t) * 0.1 })),
      walk: cycle(8, (t) => ({ body: [0, -36 - Math.abs(Math.sin(t)) * 2], tilt: Math.sin(t) * 0.05, ff: [12 + Math.cos(t) * 8, -Math.max(0, Math.sin(t)) * 6], fb: [-12 - Math.cos(t) * 8, -Math.max(0, -Math.sin(t)) * 6], hf: [27 - Math.cos(t) * 5, 19], hb: [-24 + Math.cos(t) * 5, 21] })),
      swing: a(BASE, wide, swung, swung, BASE),
      slam: a(BASE, up, slammed, slammed, BASE),
      throw: a(BASE, gp({ body: [-5, -36], tilt: -0.16, hf: [-4, -34], hb: [-26, 14], glow: 1.3 }), gp({ body: [6, -35], tilt: 0.14, hf: [40, -8], hb: [-26, 10], mouth: 1 }), gp({ body: [6, -35], tilt: 0.14, hf: [38, 4], hb: [-26, 10] }), BASE),
      rockfall: a(BASE, up, gp({ ...slammed, head: [22, -21] }), gp({ ...slammed, head: [22, -21], glow: 2 }), BASE),
      stunned: [0, 1].map((i) => draw(gp({ body: [2, -27 + i], tilt: 0.22, head: [25, -9 + i], hf: [27, 27 - i], hb: [-16, 26 - i], glow: 0.4, broken: 1 }))),
      hit: [draw(gp({ body: [-5, -36], tilt: -0.14, hf: [28, 6], hb: [-26, 8], mouth: 1 }))],
      enrage: [0, 1].map((i) => draw(gp({ body: [0, -38 - i], hf: [31, 2 - i * 2], hb: [-29, 2 - i * 2], head: [19, -24], glow: 1.8, mouth: 1 }))),
      win: [0, 1].map((i) => draw(gp({ body: [0, -37 - i], hf: [22, -34 - i * 3], hb: [-20, -34 + i * 3], mouth: 1, glow: 1.4 }))),
      ko: tween([gp({ body: [-4, -33], tilt: -0.15, glow: 0.6, broken: 1 }), blend(BASE, gp({ body: [0, -21], tilt: 0.12, head: [21, 8], hf: [31, 13], hb: [-32, 13], ff: [20, 0], fb: [-20, 0], glow: 0, broken: 1 }), 1)], draw),
    },
  };
}
export const grumblePicture = () => draw(BASE);
