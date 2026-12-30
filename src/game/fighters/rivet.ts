import type { Canvas } from '../pixelArt';
import { Painter, reach, type FighterArt, type Pt, type Ramp } from '../painter';
import { along, armedArt, type ArmedPose } from './armed';
import { drawArm, drawLeg, place, pose, type HumanLook } from './human';

/* Rivet, the Clockwork Knight: brass barrel body, a turning key in the back, tower shield and hammer. */
const INK = '#1d1420';
const BRASS: Ramp = ['#ffdf8a', '#d99a3a', '#8a5424'];
const STEEL: Ramp = ['#dfe6ee', '#8c97ab', '#4a5268'];
const RED: Ramp = ['#ff7a5c', '#c2392f', '#7a1f2c'];
const LOOK: HumanLook = { leg: STEEL, boot: BRASS, arm: STEEL, forearm: BRASS, hand: STEEL, thick: 1.6, legLength: 14, armLength: 12 };
const HEAD = [
  '......rrrrr.......',
  '....krrrrrrrk.....',
  '....kkkkkkkkkk....',
  '...kyyggggggGGk...',
  '..kyyggggggggGGk..',
  '..kyggggggggggGk..',
  '..kggkkkkkkkkkkkk.',
  '..kggkddddddddddk.',
  '..kggkddooddoodk..',
  '..kggkddooddoodk..',
  '..kGgkkkkkkkkkkkk.',
  '..kGggkgkgkgkgkk..',
  '..kGGgkgkgkgkgk...',
  '...kGGGGGGGGGk....',
  '....kkkkkkkkk.....',
] as const;
const COLORS = { k: INK, r: '#c2392f', y: '#ffdf8a', g: '#d99a3a', G: '#8a5424', d: '#3a1c28', o: '#ffb63d' };
const OFF = { ...COLORS, o: '#6a3a3a' };
const HOT = { ...COLORS, o: '#ff5a3d', d: '#6a1c1c' };
const W = 172;
const H = 128;
const ANCHOR: Pt = [76, 121];

function draw(q: ArmedPose, power = 0): Canvas {
  const p = new Painter(W, H, INK);
  const j = place(ANCHOR, q);
  p.rotate(q.rot, ANCHOR[0], ANCHOR[1] + q.hip[1]);
  // The key turns with the body's sway.
  const key: Pt = [j.chest[0] - 24, j.chest[1] + 8];
  const turn = 3 + Math.abs(Math.sin(q.wind)) * 5;
  p.limb([j.chest[0] - 10, j.chest[1] + 8], key, 2, 2, STEEL);
  p.oval([key[0] - 2, key[1] - turn], 4, turn, BRASS);
  p.oval([key[0] - 2, key[1] + turn], 4, turn, BRASS);
  drawLeg(p, [j.hip[0] - 5, j.hip[1]], j.fb, LOOK, true);
  drawLeg(p, [j.hip[0] + 5, j.hip[1]], j.ff, LOOK, false);
  const mid: Pt = [(j.chest[0] + j.hip[0]) / 2, (j.chest[1] + j.hip[1]) / 2 + 1];
  p.oval(mid, 16, 17, BRASS);
  p.limb([mid[0] - 14, mid[1] + 6], [mid[0] + 14, mid[1] + 6], 2, 2, STEEL, false);
  // A gear window with the works inside.
  p.oval([mid[0] + 3, mid[1] - 3], 7, 7, [INK, INK, INK]);
  for (let i = 0; i < 6; i++) p.dot(mid[0] + 2 + Math.cos(i * 1.05 + q.wind * 0.2) * 5, mid[1] - 4 + Math.sin(i * 1.05 + q.wind * 0.2) * 5, power < 0 ? '#4a5268' : '#ffb63d', 2, 2);
  p.oval([mid[0] + 3, mid[1] - 3], 3, 3, power < 0 ? STEEL : ['#fff3b0', '#ffb63d', '#e2692c'], false);
  p.stamp(HEAD, power < 0 ? OFF : power > 1 ? HOT : COLORS, j.head[0] - 8, j.head[1] - 13);
  if (power > 0) for (let i = 0; i < 3; i++) p.oval([j.chest[0] - 14 - i * 5, j.chest[1] - 10 - i * 7], 4 - i * 0.8, 4 - i * 0.8, ['#ffffff', '#e4dbe4', '#b3a7bd'], false);
  // Hammer arm.
  const shoulder: Pt = [j.chest[0] - 4, j.chest[1] + 5];
  const hand = reach(shoulder, j.hf, LOOK.armLength * 2);
  p.limb(along(hand, q.tool, -9), along(hand, q.tool, 26), 2, 2, ['#a56a49', '#7a4a33', '#4d2c26']);
  p.poly([along(hand, q.tool, 20, -13), along(hand, q.tool, 35, -13), along(hand, q.tool, 35, 13), along(hand, q.tool, 20, 13)], STEEL);
  p.poly([along(hand, q.tool, 24, -13), along(hand, q.tool, 31, -13), along(hand, q.tool, 31, 13), along(hand, q.tool, 24, 13)], RED, false);
  p.oval([j.chest[0] - 5, j.chest[1] + 3], 8, 7, STEEL);
  drawArm(p, shoulder, j.hf, LOOK, false);
  // Tower shield, always between Rivet and the player.
  const s: Pt = power < 0 ? [j.hip[0] + 24, Math.min(ANCHOR[1] - 16, j.hip[1] + 14)] : [j.chest[0] + 21, j.chest[1] + 20];
  p.poly([[s[0] - 6, s[1] - 24], [s[0] + 7, s[1] - 21], [s[0] + 10, s[1]], [s[0] + 6, s[1] + 19], [s[0] - 5, s[1] + 24]], STEEL);
  p.poly([[s[0] - 3, s[1] - 18], [s[0] + 5, s[1] - 16], [s[0] + 7, s[1]], [s[0] + 3, s[1] + 14], [s[0] - 2, s[1] + 18]], RED, false);
  p.oval([s[0] + 2, s[1] - 1], 4, 5, BRASS);
  return p.canvas();
}
const STANCE = { tool: -1.9, hf: [-4, 4] as Pt };
export const rivetArt = (): FighterArt => armedArt({ w: W, h: H, anchor: ANCHOR, size: 1.3, base: STANCE, draw, moves: { hammer: 'smash', charge: 'thrust', bombs: 'cast', overdrive: 'smash' } });
export const rivetPicture = () => draw({ ...pose({ hip: [0, -30], chest: [4, -21], hb: [12, 8], ff: [12, 0], fb: [-12, 0], wind: 5 }), tool: -1.9, hf: [-5, 5] });
