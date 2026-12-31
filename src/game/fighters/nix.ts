import type { Canvas } from '../pixelArt';
import { Painter, reach, type FighterArt, type Pt, type Ramp } from '../painter';
import { along, armedArt, type ArmedPose } from './armed';
import { drawArm, drawLeg, place, pose, type HumanLook } from './human';

/* Nix, the Frost Fox: white fox mask, blue coat, three bushy tails and a long blade of ice. */
const INK = '#101a3c';
const FUR: Ramp = ['#ffffff', '#d3e6f7', '#8fb0d6'];
const COAT: Ramp = ['#4f86d9', '#2d5bb0', '#1b3678'];
const ICE: Ramp = ['#ffffff', '#a8f0ff', '#4fb8ea'];
const LOOK: HumanLook = { leg: ['#33437d', '#222f60', '#161f45'], boot: FUR, arm: COAT, forearm: FUR, hand: ['#33437d', '#222f60', '#161f45'], thick: 0.95, legLength: 11, armLength: 8.5 };
const HEAD = [
  '..kk......kk......',
  '..kwk....kwwk.....',
  '..kwwk...kwwk.....',
  '..kwbwk.kwbwk.....',
  '..kwbwwkwwbwk.....',
  '.kwwwwwwwwwwwk....',
  '.kwwwwwwwrwwwwk...',
  'kwwwwwwwwrwwwwwk..',
  'kwwwwwkkkwwwkkkk..',
  'kwwwwkccckwkcckk..',
  'klwwwwkkkwwwkkwwk.',
  '.klwwwrwwwwwwwwwwk',
  '.klwwrrrwwwwwwwkk.',
  '..kllwwwwwwwwkk...',
  '...kkllllwkkk.....',
  '.....kkkkk........',
] as const;
const COLORS = { k: INK, w: '#ffffff', l: '#a9c6e6', b: '#4f86d9', r: '#e2596b', c: '#5fe6ff' };
const W = 140;
const H = 104;
const ANCHOR: Pt = [62, 98];

function draw(q: ArmedPose, power = 0): Canvas {
  const p = new Painter(W, H, INK);
  const j = place(ANCHOR, q);
  p.rotate(q.rot, ANCHOR[0], ANCHOR[1] + q.hip[1]);
  for (const [k, lift] of [[0, 20], [1, 9], [2, -2]] as const) {
    const root: Pt = [j.hip[0] - 4, j.hip[1]];
    const w = q.wind * 0.5;
    p.path([root, [root[0] - 12 - w, root[1] + 3 - lift * 0.5], [root[0] - 21 - w * 1.4, root[1] - 2 - lift - w * 0.4], [root[0] - 24 - w * 1.6 + k * 3, root[1] - 12 - lift - w * 0.3]], 3, 5 - k * 0.6, FUR);
    p.oval([root[0] - 24 - w * 1.6 + k * 3, root[1] - 13 - lift - w * 0.3], 3, 4, ICE, false);
  }
  drawArm(p, [j.chest[0] - 3, j.chest[1] + 1], j.hb, LOOK, true);
  drawLeg(p, [j.hip[0] - 2, j.hip[1]], j.fb, LOOK, true);
  drawLeg(p, [j.hip[0] + 2, j.hip[1]], j.ff, LOOK, false);
  const wind = q.wind * 0.35;
  p.poly([[j.chest[0] - 6, j.chest[1] - 2], [j.chest[0] + 6, j.chest[1] - 2], [j.hip[0] + 4, j.hip[1]], [j.hip[0] + 7, j.hip[1] + 10], [j.hip[0] - 1, j.hip[1] + 7], [j.hip[0] - 10 - wind, j.hip[1] + 11], [j.hip[0] - 4, j.hip[1]]], COAT);
  p.limb([j.hip[0] - 4, j.hip[1] - 1], [j.hip[0] + 4, j.hip[1] - 1], 1.5, 1.5, ['#ff8d98', '#e2596b', '#a8344f'], false);
  p.stamp(HEAD, COLORS, j.head[0] - 8, j.head[1] - 14);
  p.oval([j.chest[0], j.chest[1] - 1], 7, 3.4, FUR);
  const shoulder: Pt = [j.chest[0] + 1, j.chest[1] + 2];
  const hand = reach(shoulder, j.hf, LOOK.armLength * 2);
  p.limb(along(hand, q.tool, -7), along(hand, q.tool, 4), 1.4, 1.4, ['#ff8d98', '#e2596b', '#a8344f']);
  p.poly([along(hand, q.tool, 5, -3), along(hand, q.tool, 36, -1.5), along(hand, q.tool, 42, 1), along(hand, q.tool, 34, 2.4), along(hand, q.tool, 5, 2.4)], ICE);
  p.limb(along(hand, q.tool, 5, -4), along(hand, q.tool, 5, 4), 1.3, 1.3, FUR);
  if (power > 0) for (let i = 0; i < 5; i++) p.dot(...along(hand, q.tool, 12 + i * 7, i % 2 ? -7 : 6), i % 2 ? '#ffffff' : '#a8f0ff', 2, 2);
  drawArm(p, shoulder, j.hf, LOOK, false);
  return p.canvas();
}
const STANCE = { tool: -0.75 };
export const nixArt = (): FighterArt => armedArt({ w: W, h: H, anchor: ANCHOR, size: 1, base: STANCE, draw, moves: { slash: 'cut', 'ice-wave': 'smash', icicles: 'cast', vanish: 'cut' } });
export const nixPicture = () => draw({ ...pose({ hip: [0, -23], chest: [3, -16], hf: [12, 7], hb: [9, 6], ff: [9, 0], fb: [-9, 0], wind: 5 }), ...STANCE });
