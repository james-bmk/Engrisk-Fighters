import type { Canvas } from '../pixelArt';
import { joint, Painter, tween, type FighterArt, type Pt, type Ramp } from '../painter';

/* Vesper, the Moth Queen: eye-spotted wings, feather antennae, fur collar, and a crook with a stolen lantern. */
const INK = '#1d0f33';
const WING: Ramp = ['#c56bd0', '#8f3fa8', '#5a2580'];
const UNDER: Ramp = ['#5f56b8', '#403a8a', '#292560'];
const GOWN: Ramp = ['#4a4391', '#312a68', '#1f1a48'];
const FUR: Ramp = ['#fffaf0', '#f0dcd0', '#b99ab0'];
const SKIN: Ramp = ['#e9dcff', '#c3b0ea', '#8d78c0'];
const GOLD: Ramp = ['#fff0a8', '#ffc85a', '#b8742a'];
const COLORS: Record<string, string> = { k: INK, f: '#fffaf0', F: '#d9bfc8', s: '#e0d0fa', d: '#a48fd2', p: '#ff5fb0', P: '#b02a80', w: '#ffffff', g: '#ffc85a', G: '#b8742a' };
/** Big moth eyes under a small gold crown. */
const HEAD = [
  '....k..k..k...',
  '...kgkkgkkgk..',
  '...kggggggGk..',
  '..kffffffffFk.',
  '.kfffffffffffk',
  '.kffkkkfsskkkk',
  'kFffpppkskpppk',
  'kFfkpwppkkpwpk',
  'kFfkppPpkkpPpk',
  '.kFdkpPkskkPk.',
  '.kFddkksssskk.',
  '..kkddsskksk..',
  '....kkdddkk...',
] as const;
const TIRED = HEAD.map((r, i) => (i === 6 || i === 7 ? r.replace(/[pwP]/g, 'd') : r));

interface Pose { body: Pt; tilt: number; flap: number; hf: Pt; hb: Pt; staff: number; tail: number; light: number }
const BASE: Pose = { body: [0, -40], tilt: 0.05, flap: 0.4, hf: [14, 3], hb: [-4, 9], staff: 0.15, tail: 0, light: 1 };
const vp = (o: Partial<Pose>): Pose => ({ ...BASE, ...o });

const W = 160;
const H = 126;
const ANCHOR: Pt = [80, 118];

function draw(q: Pose, tired = false): Canvas {
  const p = new Painter(W, H, INK);
  const c: Pt = [ANCHOR[0] + q.body[0], ANCHOR[1] + q.body[1]];
  p.rotate(q.tilt, c[0], c[1]);
  const at = (x: number, y: number): Pt => [c[0] + x, c[1] + y];
  // flap 0: wings spread wide; 1: folded up behind.
  const s = 1 - q.flap * 0.55;
  const lift = q.flap * 17;
  const wing = (dir: number, dim: boolean) => {
    const w = (x: number, y: number) => at(dir * x * s - 2, y - (lift * x) / 44);
    const top: Ramp = dim ? [WING[1], WING[2], WING[2]] : WING;
    p.poly([w(2, 2), w(24, 8), w(31, 22), w(22, 27), w(17, 39), w(9, 26), w(1, 10)], UNDER);
    p.oval(w(19, 17), 4.2 * s + 1, 4.2, ['#ff9ad0', '#ff7fc4', '#b02a80'], false);
    p.poly([w(1, -8), w(15, -29), w(34, -38), w(48, -34), w(46, -18), w(36, -3), w(22, 7), w(3, 5)], top);
    p.poly([w(34, -34), w(46, -32), w(44, -19), w(39, -12), w(41, -24)], GOLD, false);
    p.oval(w(26, -15), 7.5 * s + 1, 7.5, [INK, INK, INK], false);
    p.oval(w(26, -15), 6 * s + 0.6, 6, GOLD, false);
    p.oval(w(26, -15), 3 * s + 0.5, 3.4, ['#3a1a5e', '#1d0f33', '#1d0f33'], false);
    p.dot(...w(27, -17), '#ffffff', 2, 2);
    for (const [x, y] of [[8, -13], [14, -23], [12, -4]] as const) p.limb(w(3, -4), w(x + 5, y), 0.5, 0.5, [WING[2], WING[2], WING[2]], false);
  };
  wing(-1, false);
  wing(1, true);
  const arm = (from: Pt, to: Pt) => {
    const elbow = joint(from, to, 9, 9, 1);
    p.limb(from, elbow, 2.4, 2, SKIN);
    p.limb(elbow, to, 2.4, 1.9, SKIN);
    p.oval(to, 2.3, 2.3, SKIN);
  };
  arm(at(-4, -7), at(...q.hb));
  // Gown ends in a curled moth tail.
  p.path([at(0, -6), at(-1, 8), at(-3 - q.tail, 20), at(-1 - q.tail * 2, 30), at(6 - q.tail * 2.4, 35)], 7, 1.6, GOWN);
  for (const [y, w] of [[7, 11], [14, 10], [21, 7]] as const) p.dot(c[0] - w / 2 - 2 - (q.tail * y) / 20, c[1] + y, '#ffc85a', w, 1);
  p.oval(at(1, -9), 9, 5.5, FUR);
  for (const x of [-6, -2, 3, 7]) p.dot(...at(x, -5), '#b99ab0', 1, 3);
  // Feather antennae.
  for (const [dx, tip] of [[-2, -14], [6, 12]] as const) {
    const line: Pt[] = [at(dx, -24), at(dx + tip * 0.4, -33), at(dx + tip, -38)];
    p.path(line, 0.9, 0.5, GOLD);
    for (let i = 1; i < 6; i++) p.dot(c[0] + dx + tip * (i / 6) - 1, c[1] - 26 - i * 2.2 - (i % 2), '#ffc85a', 3, 1);
  }
  p.stamp(tired ? TIRED : HEAD, COLORS, c[0] - 5, c[1] - 26);
  // The crook and its lantern.
  const hand = at(...q.hf);
  const along = (d: number): Pt => [hand[0] + Math.sin(q.staff) * d, hand[1] - Math.cos(q.staff) * d];
  p.limb(along(-20), along(18), 1.1, 1.1, GOLD);
  const top = along(18);
  p.path([top, [top[0] + 3, top[1] - 4], [top[0] + 8, top[1] - 3], [top[0] + 9, top[1] + 1]], 1.1, 0.8, GOLD);
  const l: Pt = [top[0] + 9, top[1] + 6];
  if (q.light > 1.3) p.oval(l, 8, 8.5, ['#ff9ad0', '#ff7fc4', '#c94aa0'], false);
  p.oval(l, 4, 5, q.light > 0.5 ? ['#ffffff', '#ffe08a', '#ff9b3d'] : ['#9b6475', '#7d4a5c', '#5a3450']);
  p.dot(l[0] - 2, l[1] - 6, INK, 5, 1);
  p.dot(l[0] - 2, l[1] + 5, INK, 5, 1);
  arm(at(5, -7), hand);
  return p.canvas();
}

export function vesperArt(): FighterArt {
  const a = (...keys: Pose[]) => tween(keys, (q) => draw(q));
  const fly = (n: number, o: Partial<Pose>) => Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return draw(vp({ ...o, flap: 0.4 + Math.sin(t) * 0.4, tail: Math.sin(t) * 2, body: [o.body?.[0] ?? 0, (o.body?.[1] ?? -40) + Math.cos(t) * 2] }));
  });
  const raise = vp({ flap: 0.05, hf: [10, -14], hb: [-12, -8], staff: 0, light: 2 });
  const dive = vp({ tilt: 0.95, flap: 0.95, hf: [15, 1], hb: [-3, 8], staff: 0.9, body: [4, -34], tail: 5, light: 1.6 });
  const beat = vp({ tilt: -0.1, flap: 0, hf: [12, 2], hb: [-13, 2], light: 1.5 });
  return {
    w: W, h: H, anchor: ANCHOR,
    frames: {
      idle: fly(8, {}),
      walk: fly(8, { tilt: 0.18, tail: 3 }),
      orbs: a(BASE, vp({ tilt: -0.1, flap: 0.8, hf: [4, -6], staff: -0.7, light: 2 }), vp({ tilt: 0.15, flap: 0.1, hf: [18, -2], staff: 0.9, light: 2 }), vp({ tilt: 0.15, flap: 0.3, hf: [18, -1], staff: 0.9, light: 2 }), BASE),
      staff: a(BASE, vp({ tilt: -0.22, flap: 0.9, hf: [-2, -11], staff: -1.1, light: 1.6 }), vp({ tilt: 0.28, flap: 0, hf: [18, 2], staff: 1.6, light: 1.6 }), vp({ tilt: 0.28, flap: 0.2, hf: [17, 4], staff: 1.9, light: 1.6 }), BASE),
      swoop: a(BASE, vp({ tilt: -0.35, flap: 0.05, hf: [6, -4], staff: -0.4, body: [-5, -46], light: 1.8 }), dive, dive, BASE),
      moonlight: a(BASE, vp({ flap: 0.9, hf: [8, -2], light: 1.5 }), raise, { ...raise, flap: 0.5 }, BASE),
      gale: a(BASE, vp({ tilt: -0.15, flap: 1, light: 1.5 }), beat, { ...beat, flap: 0.8 }, BASE),
      stunned: [0, 1].map((i) => draw(vp({ body: [0, -34 + i], tilt: 0.3, flap: 0.85, hf: [13, 9], hb: [-2, 14], staff: 1.2, light: 0.2, tail: -2 }), true)),
      hit: [draw(vp({ tilt: -0.35, flap: 0.1, hf: [13, -6], hb: [-12, -6], staff: -0.3 }), true)],
      enrage: [0, 1].map((i) => draw(vp({ body: [0, -41 - i], flap: 0.02 + i * 0.12, hf: [15, -10], hb: [-14, -8], staff: 0.1, light: 2 }))),
      win: fly(8, { hf: [10, -14], staff: 0, light: 2 }),
      ko: tween([vp({ tilt: -0.4, flap: 0.2, light: 0.2, body: [0, -36] }), vp({ tilt: 1.35, flap: 1, body: [-6, -14], hf: [8, 12], hb: [2, 10], staff: 0.4, light: 0, tail: 0 })], (q) => draw(q, true)),
    },
  };
}
export const vesperPicture = () => draw(vp({ flap: 0.1 }));
