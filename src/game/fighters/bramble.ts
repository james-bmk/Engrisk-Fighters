import type { Canvas } from '../pixelArt';
import { Painter, tween, type FighterArt, type Pt, type Ramp } from '../painter';

/* Bramble, the Thorn King: a bulb on walking roots, thorny vine arms and a flower for a head. */
const INK = '#12241c';
const LEAF: Ramp = ['#b8ee6a', '#5fae48', '#2c6b45'];
const VINE: Ramp = ['#7fcf58', '#3f8f4a', '#1f5a3e'];
const ROOT: Ramp = ['#c08a5c', '#855638', '#523329'];
const PETAL: Ramp = ['#ff9ad0', '#e2457f', '#97235f'];
const GOLD: Ramp = ['#fff3a0', '#ffc53d', '#cf7f2a'];

interface Pose { body: Pt; tilt: number; head: Pt; hf: Pt; hb: Pt; open: number; step: number; mouth: number }
const BASE: Pose = { body: [0, -34], tilt: 0, head: [9, -30], hf: [30, -2], hb: [-27, -2], open: 0.55, step: 0, mouth: 0.4 };
const bp = (o: Partial<Pose>): Pose => ({ ...BASE, ...o });
const W = 190;
const H = 130;
const ANCHOR: Pt = [80, 123];

function draw(q: Pose, dizzy = false): Canvas {
  const p = new Painter(W, H, INK);
  const b: Pt = [ANCHOR[0] + q.body[0], ANCHOR[1] + q.body[1]];
  p.rotate(q.tilt, b[0], b[1] + 14);
  const at = (x: number, y: number): Pt => [b[0] + x, b[1] + y];
  const vine = (from: Pt, to: Pt, ramp: Ramp) => {
    const bend: Pt = [(from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 9 - Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.12];
    const mid = (a: Pt, c: Pt): Pt => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 1];
    const line = [from, mid(from, bend), bend, mid(bend, to), to];
    p.path(line, 5, 3.4, ramp);
    for (const [i, v] of line.entries()) if (i) p.poly([[v[0] - 2, v[1] - 3], [v[0] + 1, v[1] - 9], [v[0] + 3, v[1] - 3]], GOLD);
    p.oval(to, 6, 6, ramp);
    for (const k of [-0.7, 0, 0.7]) p.path([to, [to[0] + Math.cos(k) * 11 * Math.sign(to[0] - from[0] || 1), to[1] + Math.sin(k) * 11]], 2.4, 0.6, GOLD);
  };
  vine(at(-13, -9), at(...q.hb), VINE);
  // Roots for legs.
  for (const [k, x] of [-26, -13, 2, 16, 28].entries()) {
    const lift = Math.max(0, Math.sin(q.step + k * 1.9)) * (q.step ? 6 : 0);
    p.path([[b[0] + x * 0.4, b[1] + 13], [b[0] + x * 0.9, b[1] + 17 - lift], [ANCHOR[0] + x + Math.sign(x) * 4, ANCHOR[1] - 3 - lift]], 5, 2.4, ROOT);
  }
  p.oval(at(0, 1), 23, 20, VINE);
  for (const x of [-13, 0, 13]) p.path([at(x * 0.5, -17), at(x * 1.15, 0), at(x * 0.6, 19)], 1.2, 1, LEAF);
  for (const [x, y] of [[-19, -6], [-7, 6], [8, -5], [18, 5]] as const) p.poly([at(x - 3, y + 2), at(x, y - 6), at(x + 3, y + 2)], GOLD);
  // Leaf collar, then the flower.
  for (const x of [-18, -8, 8, 18]) p.path([at(x * 0.3, -17), at(x, -20), at(x * 1.5, -13)], 4, 0.8, LEAF);
  const h = at(...q.head);
  p.path([at(1, -15), [(h[0] + b[0]) / 2, h[1] + 12], h], 5, 4.5, VINE);
  const petals = 9;
  for (let i = 0; i < petals; i++) {
    const t = (i / petals) * Math.PI * 2 + 0.2;
    const r = 8 + q.open * 9;
    p.oval([h[0] + Math.cos(t) * r, h[1] + Math.sin(t) * r], 6 + q.open * 2, 6 + q.open * 2, i % 2 ? PETAL : ['#ffc2e2', '#f0699f', '#b0376f']);
  }
  p.oval(h, 11, 11, GOLD);
  const eye = dizzy ? '#8a5424' : '#97235f';
  p.dot(h[0], h[1] - 5, eye, 3, dizzy ? 1 : 4);
  p.dot(h[0] + 6, h[1] - 5, eye, 3, dizzy ? 1 : 4);
  if (!dizzy) { p.dot(h[0] - 2, h[1] - 7, INK, 5, 1); p.dot(h[0] + 5, h[1] - 7, INK, 5, 1); }
  p.oval([h[0] + 4, h[1] + 4], 5, 1.2 + q.mouth * 3.4, [INK, INK, INK], false);
  p.dot(h[0] + 1, h[1] + 3, '#ffffff', 2, 2);
  p.dot(h[0] + 6, h[1] + 3, '#ffffff', 2, 2);
  vine(at(12, -6), at(...q.hf), LEAF);
  return p.canvas();
}

export function brambleArt(): FighterArt {
  const a = (...keys: Pose[]) => tween(keys, (q) => draw(q));
  const cycle = (n: number, f: (t: number) => Partial<Pose>) => Array.from({ length: n }, (_, i) => draw(bp(f((i / n) * Math.PI * 2))));
  const whip = bp({ body: [5, -33], tilt: 0.1, head: [17, -28], hf: [72, -2], hb: [-24, -12], mouth: 1 });
  const dug = bp({ body: [3, -28], tilt: 0.06, head: [13, -26], hf: [30, 22], hb: [-28, 22], open: 0.3, mouth: 1 });
  const up = bp({ body: [0, -38], head: [5, -32], hf: [24, -34], hb: [-26, -34], open: 0.8, mouth: 1 });
  const flower = bp({ body: [0, -34], head: [4, -33], hf: [33, -22], hb: [-33, -22], open: 1.35, mouth: 0 });
  const spit = bp({ body: [3, -34], head: [18, -26], open: 0.9, mouth: 1.4 });
  return {
    w: W, h: H, anchor: ANCHOR,
    frames: {
      idle: cycle(6, (t) => ({ body: [0, -34 + Math.sin(t)], hf: [30, -2 + Math.sin(t + 1) * 3], hb: [-27, -2 - Math.sin(t) * 3], open: 0.55 + Math.sin(t) * 0.08 })),
      walk: cycle(8, (t) => ({ body: [0, -34 - Math.abs(Math.sin(t))], tilt: Math.sin(t) * 0.04, step: t + 0.01, hf: [30 + Math.cos(t) * 4, -3], hb: [-27 + Math.cos(t) * 4, -3] })),
      vine: a(BASE, bp({ body: [-5, -34], tilt: -0.1, head: [2, -30], hf: [-20, -34], hb: [-24, 4] }), whip, whip, BASE),
      seeds: a(BASE, bp({ body: [-3, -34], head: [0, -32], open: 0.1, mouth: 0 }), spit, spit, BASE),
      roots: a(BASE, up, dug, dug, BASE),
      bloom: a(BASE, bp({ open: 0.05, body: [0, -29], head: [5, -26], hf: [22, 8], hb: [-22, 8], mouth: 0 }), flower, flower, BASE),
      thornquake: a(BASE, up, dug, dug, BASE),
      stunned: [0, 1].map((i) => draw(bp({ body: [2, -29 + i], tilt: 0.12, head: [19, -17 + i], hf: [30, 22], hb: [-26, 22], open: 0.25 }), true)),
      hit: [draw(bp({ body: [-5, -34], tilt: -0.14, head: [-2, -29], hf: [27, -18], hb: [-29, -14], mouth: 1.2 }))],
      enrage: [0, 1].map((i) => draw(bp({ body: [0, -36 - i], head: [6, -32], hf: [34, -20 - i * 4], hb: [-34, -20 - i * 4], open: 1 + i * 0.12, mouth: 1.4 }))),
      win: [0, 1].map((i) => draw(bp({ body: [0, -36 - i], hf: [26, -32 - i * 4], hb: [-26, -32 + i * 4], open: 1, mouth: 1 }))),
      ko: tween([bp({ body: [-4, -31], tilt: -0.12, open: 0.4 }), bp({ body: [0, -18], tilt: 0.1, head: [30, 3], hf: [42, 11], hb: [-36, 11], open: 0.1, mouth: 0 })], (q) => draw(q, true)),
    },
  };
}
export const bramblePicture = () => draw(BASE);
