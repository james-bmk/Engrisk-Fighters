import { Painter, type Pt, type Ramp } from '../painter';
import { BLAZE, blazeFrames, type Canvas, type Colors } from '../pixelArt';
import type { Element } from '../../core/hush/types';

/* Everyone who moves in the adventure. All drawn in code for this project. */
const INK = '#150d2c';
const HERO: Record<Element, Colors> = {
  fire: BLAZE,
  water: { ...BLAZE, H: '#3a7ad0', h: '#24408c', y: '#8fd6ff', t: '#e6fbff', T: '#8fc4dc', r: '#2b6cb0', R: '#1b3f78', b: '#2a3560', o: '#51607a', g: '#a8f0ff' },
  earth: { ...BLAZE, H: '#7a5232', h: '#4a3220', y: '#b07c46', t: '#f0dca0', T: '#b89a5a', r: '#5f8a45', R: '#3a5a30', b: '#4f4030', o: '#6b4a30' },
  wind: { ...BLAZE, H: '#e2f4ec', h: '#93bcb0', y: '#ffffff', t: '#7ff0d0', T: '#3fa890', r: '#6a5cc0', R: '#443a88', b: '#34406b', o: '#5a5480', g: '#eafff6' },
};
const KAI: Colors = { ...BLAZE, H: '#3f3a66', h: '#262145', y: '#f4f1ff', t: '#fff0c8', T: '#c8b07a', r: '#2f9c8c', R: '#1c6068', b: '#403b58', o: '#8c5c38' };
const MASKED: Colors = { ...KAI, s: '#f3edff', d: '#b9aed6', t: '#5a4290', T: '#3a2a66', r: '#41316f', R: '#2a1d4d', y: '#c9b8ff', b: '#251b45', o: '#3a2f5c' };
export const heroFrames = (e: Element) => blazeFrames(HERO[e]);
export const kaiFrames = (masked: boolean) => blazeFrames(masked ? MASKED : KAI);

type Draw = (p: Painter, t: number) => void;
/** Four frames of a small loop. t goes once around from 0 to 1. */
const loop = (w: number, h: number, draw: Draw, ink = INK) => [0, 0.25, 0.5, 0.75].map((t) => { const p = new Painter(w, h, ink); draw(p, t); return p.canvas(); });
const wave = (t: number, shift = 0) => Math.sin((t + shift) * Math.PI * 2);

const NIGHT: Ramp = ['#7a5cc4', '#4b3690', '#2c1f5c'];
const PALE: Ramp = ['#fbf6ff', '#d9d0ec', '#9c90c0'];
const STONE: Ramp = ['#b5b8cc', '#7f849e', '#4e5370'];
const MOSS: Ramp = ['#9fd07a', '#5f9a55', '#36663f'];
const WOOD: Ramp = ['#b98a5a', '#85593a', '#523526'];
const GOLD: Ramp = ['#fff0a8', '#ffd166', '#c98a2e'];
const STEEL: Ramp = ['#f4f8ff', '#b7c6e4', '#6c7ba8'];

const ghost: Draw = (p, t) => {
  const y = wave(t) * 1.2;
  p.path([[11, 12 + y], [10 + wave(t, 0.1) * 2, 20 + y], [8 + wave(t, 0.3) * 3, 25]], 6.5, 1.5, NIGHT);
  p.oval([11, 10 + y], 7.5, 7.5, NIGHT);
  for (const x of [-1, 1]) p.limb([11 + x * 6, 14 + y], [11 + x * 9, 17 + y - wave(t, 0.2) * 2], 1.8, 1, NIGHT);
  p.dot(8, 9 + y, '#ffffff', 2, 3); p.dot(13, 9 + y, '#ffffff', 2, 3); p.dot(9, 10 + y, '#ff5a7a'); p.dot(13, 10 + y, '#ff5a7a');
};
const bat: Draw = (p, t) => {
  const f = wave(t) * 5;
  for (const s of [-1, 1]) p.poly([[13 + s * 3, 11], [13 + s * 12, 7 - f], [13 + s * 11, 13 - f * 0.4], [13 + s * 7, 13], [13 + s * 4, 16]], ['#8a5aa8', '#5c3a7c', '#38224f']);
  p.oval([13, 12], 5, 5.5, ['#a878c4', '#6f4a90', '#442a5e']);
  for (const s of [-1, 1]) p.poly([[13 + s * 1, 8], [13 + s * 5, 8], [13 + s * 4, 2]], ['#a878c4', '#6f4a90', '#442a5e']);
  p.dot(10, 11, '#ffe08a', 2, 2); p.dot(14, 11, '#ffe08a', 2, 2);
  p.dot(11, 15, '#ffffff'); p.dot(14, 15, '#ffffff');
};
const whisper: Draw = (p, t) => {
  const y = wave(t) * 1.5;
  p.path([[11, 13 + y], [11, 20 + y], [12 + wave(t, 0.2) * 3, 27]], 6, 1, ['#8fd8f0', '#4a94c4', '#285a8c']);
  p.oval([11, 11 + y], 7, 7.5, ['#b8f0ff', '#62b4dc', '#2f6a9c']);
  p.oval([11, 12 + y], 4.6, 4.8, PALE, false);
  p.dot(8, 10 + y, INK, 2, 2); p.dot(13, 10 + y, INK, 2, 2); p.oval([11.5, 14.5 + y], 1.6, 1.8, [INK, INK, INK], false);
};
const guard: Draw = (p, t) => {
  const b = Math.abs(wave(t)) * 0.8;
  for (const x of [9, 17]) p.limb([x, 21], [x, 27], 3, 3.4, STONE);
  p.poly([[5, 9 + b], [21, 9 + b], [20, 22], [6, 22]], STONE);
  p.oval([13, 7 + b], 5.5, 5.5, STONE);
  p.dot(9, 6 + b, '#ffb84d', 3, 2); p.dot(14, 6 + b, '#ffb84d', 3, 2);
  p.limb([4, 12 + b], [3, 19 + b], 3, 3.6, STONE);
  p.poly([[16, 10 + b], [25, 11 + b], [25, 20 + b], [20.5, 25 + b], [16, 20 + b]], ['#d8b070', '#a07a44', '#6a4a2c']);
  p.dot(19, 14 + b, '#fff0b0', 3, 4);
  p.tint([7, 11 + b], 3, '#5f9a55', [STONE[0], STONE[1]]);
};
const moth: Draw = (p, t) => {
  const f = 1 - Math.abs(wave(t)) * 0.45;
  for (const s of [-1, 1]) {
    p.oval([15 + s * 8 * f, 10], 7 * f, 7, ['#ffe6c4', '#d8a878', '#94684c']);
    p.oval([15 + s * 6 * f, 18], 5 * f, 5, ['#f0c49a', '#b9825a', '#7a4f3c']);
    p.oval([15 + s * 8.5 * f, 10], 2.6 * f, 2.8, ['#7a5cc4', '#4b3690', '#2c1f5c'], false);
  }
  p.path([[15, 7], [15, 13], [15, 20]], 2.8, 1.6, ['#f7ead4', '#b99a7c', '#7c5f50']);
  p.limb([14, 5], [11, 1], 0.6, 0.6, [INK, INK, INK], false); p.limb([16, 5], [19, 1], 0.6, 0.6, [INK, INK, INK], false);
  p.dot(13, 6, INK, 1, 2); p.dot(16, 6, INK, 1, 2);
};
const crawler: Draw = (p, t) => {
  for (const [i, x] of [4, 9, 17, 22].entries()) p.path([[13, 15], [x, 13 + wave(t, i * 0.25) * 1.5], [x + (x < 13 ? -2 : 2), 22]], 2, 1, WOOD);
  p.oval([13, 14], 8, 7, WOOD);
  p.oval([13, 10], 6.5, 4, MOSS);
  p.dot(9, 14, '#ff7a5c', 2, 3); p.dot(15, 14, '#ff7a5c', 2, 3);
  p.limb([10, 19], [16, 19], 0.8, 0.8, [INK, INK, INK], false);
  p.dot(8, 7, '#ffd166', 2, 2); p.dot(15, 6, '#ff8fa3', 2, 2);
};
const knight: Draw = (p, t) => {
  const b = Math.abs(wave(t)) * 0.8;
  p.poly([[7, 11 + b], [18, 11 + b], [22 + wave(t), 27], [4 - wave(t), 27]], ['#ff9a6a', '#c4483a', '#7a2436']);
  for (const x of [9, 16]) p.limb([x, 21], [x, 27], 2.4, 2.8, STEEL);
  p.poly([[6, 10 + b], [19, 10 + b], [17, 21 + b], [8, 21 + b]], STEEL);
  p.oval([12.5, 7 + b], 5.5, 6, STEEL);
  p.dot(9, 7 + b, INK, 8, 2); p.dot(10, 7 + b, '#ff8a3d', 2, 1); p.dot(14, 7 + b, '#ff8a3d', 2, 1);
  p.limb([12.5, 1 + b], [12.5, 4 + b], 1.6, 1.6, ['#ffb08a', '#e0573f', '#92303a']);
  p.limb([22, 20 + b], [24, 5 + b], 1.4, 1, ['#ffffff', '#ffd9a8', '#ff9a4d']); p.limb([19, 18 + b], [24, 19 + b], 1, 1, GOLD);
};
const eye: Draw = (p, t) => {
  const y = wave(t) * 1.5;
  for (let i = 0; i < 5; i++) { const a = (i / 5 + t * 0.2) * Math.PI * 2; p.limb([14, 14 + y], [14 + Math.cos(a) * 12, 14 + y + Math.sin(a) * 11], 2.4, 0.8, ['#7ff0d0', '#3fa890', '#1f6a62']); }
  p.oval([14, 14 + y], 8.5, 8.5, ['#c8fff0', '#63d9b0', '#1f7a72']);
  p.oval([14, 14 + y], 6, 5.6, ['#ffffff', '#ffffff', '#dfe6f4'], false);
  p.oval([14, 14 + y], 3.2, 3.8, ['#c05cff', '#8a2be0', '#4a1480'], false);
  p.dot(14, 12 + y, INK, 1, 4); p.dot(12, 11 + y, '#ffffff', 2, 2);
};
const hollow: Draw = (p, t) => {
  const y = wave(t);
  p.poly([[7, 10 + y], [17, 10 + y], [21 + wave(t, 0.2), 28], [15, 25], [12, 29], [9, 25], [3 + wave(t, 0.4), 28]], ['#5a5488', '#322c58', '#1c1738']);
  p.oval([12, 9 + y], 6.5, 7, ['#5a5488', '#322c58', '#1c1738']);
  p.oval([12.5, 10 + y], 4.4, 5, PALE, false);
  p.dot(10, 9 + y, '#4aa8ff', 2, 2); p.dot(14, 9 + y, '#4aa8ff', 2, 2);
  for (const s of [-1, 1]) p.path([[12 + s * 5, 14 + y], [12 + s * 9, 18 + y], [12 + s * 8, 23 + wave(t, 0.3) * 1.5]], 1.8, 0.8, PALE);
};
const golem: Draw = (p, t) => {
  const b = Math.abs(wave(t)) * 1.2;
  for (const x of [15, 31]) p.limb([x, 34], [x, 44], 5, 6, STONE);
  p.oval([23, 24 + b], 15, 14, STONE);
  p.oval([23, 11 + b], 8, 7, STONE);
  p.dot(17, 11 + b, '#ffb84d', 4, 3); p.dot(25, 11 + b, '#ffb84d', 4, 3);
  for (const s of [-1, 1]) { p.limb([23 + s * 13, 18 + b], [23 + s * 18, 33 + b], 5, 7, STONE); }
  p.oval([23, 25 + b], 5, 5, ['#fff0a8', '#ffa63d', '#c2562a'], false);
  p.tint([13, 15 + b], 6, '#5f9a55', [STONE[0], STONE[1]]); p.tint([34, 22 + b], 5, '#5f9a55', [STONE[0], STONE[1]]);
};
const queen: Draw = (p, t) => {
  const f = 1 - Math.abs(wave(t)) * 0.4;
  for (const s of [-1, 1]) {
    p.oval([28 + s * 16 * f, 16], 13 * f, 13, ['#ffd0e6', '#c45c9c', '#7a2f6c']);
    p.oval([28 + s * 12 * f, 32], 9 * f, 9, ['#ffb8a0', '#c4684c', '#7c3a3a']);
    p.oval([28 + s * 17 * f, 16], 5 * f, 5.5, GOLD, false); p.oval([28 + s * 17 * f, 16], 2.4 * f, 3, [INK, INK, INK], false);
  }
  p.path([[28, 12], [28, 24], [28, 38]], 5.5, 2.5, ['#fff3dc', '#d2a8b8', '#855a7c']);
  p.oval([28, 9], 5.5, 5, ['#fff3dc', '#d2a8b8', '#855a7c']);
  p.dot(24, 8, '#8a2be0', 3, 3); p.dot(30, 8, '#8a2be0', 3, 3);
  for (const s of [-1, 1]) p.path([[28 + s * 2, 4], [28 + s * 6, 1], [28 + s * 10, 2]], 0.9, 0.6, GOLD);
  p.poly([[24, 5], [25, 1], [28, 3], [31, 1], [32, 5]], GOLD);
};
const bird: Draw = (p, t) => {
  const f = wave(t) * 9;
  for (const s of [-1, 1]) {
    p.poly([[32 + s * 5, 20], [32 + s * 19, 9 - f], [32 + s * 31, 13 - f], [32 + s * 26, 20 - f * 0.6], [32 + s * 21, 23 - f * 0.4], [32 + s * 15, 26], [32 + s * 6, 29]], ['#a8c4ff', '#5470c8', '#2c3a80']);
    p.limb([32 + s * 10, 20], [32 + s * 26, 14 - f], 1, 0.6, GOLD, false);
  }
  p.poly([[28, 32], [36, 32], [40, 45], [32, 41], [24, 45]], ['#7f9cf0', '#4058a8', '#222c66']);
  p.oval([32, 24], 8, 11, ['#c8daff', '#6a88dc', '#34489a']);
  p.oval([32, 13], 6.5, 6.5, ['#c8daff', '#6a88dc', '#34489a']);
  p.poly([[29, 15], [35, 15], [32, 22]], GOLD);
  p.dot(27, 11, '#fff27a', 3, 3); p.dot(34, 11, '#fff27a', 3, 3);
  p.poly([[29, 8], [30, 2], [32, 6], [34, 1], [35, 8]], GOLD);
};
const bellkeeper: Draw = (p, t) => {
  const b = Math.abs(wave(t)) * 1.4;
  const robe: Ramp = ['#9a7cc8', '#5d4490', '#33245c'];
  const bronze: Ramp = ['#ffe6a0', '#cf9440', '#7c4f26'];
  p.limb([22, 48], [21, 57], 5, 6, robe); p.limb([38, 48], [39, 57], 5, 6, robe);
  p.poly([[14, 26 + b], [46, 26 + b], [50, 54], [10, 54]], robe);
  // The bell he wears instead of a head.
  p.poly([[20, 24 + b], [23, 8 + b], [30, 3 + b], [37, 8 + b], [40, 24 + b], [44, 28 + b], [16, 28 + b]], bronze);
  p.limb([18, 27 + b], [42, 27 + b], 2.4, 2.4, bronze);
  p.dot(23, 16 + b, INK, 5, 4); p.dot(32, 16 + b, INK, 5, 4); p.dot(24, 17 + b, '#c05cff', 3, 2); p.dot(33, 17 + b, '#c05cff', 3, 2);
  p.oval([30, 31 + b], 3, 3, GOLD);
  p.limb([24, 22 + b], [22, 26 + b], 0.8, 0.8, ['#5a3a1c', '#5a3a1c', '#5a3a1c'], false);
  p.limb([13, 30 + b], [7, 42 + b], 5, 5.5, robe); p.oval([7, 45 + b], 5, 5, bronze);
  p.limb([47, 30 + b], [52, 41 + b], 5, 5, robe);
  p.limb([53, 54], [53, 20 + b], 1.8, 1.8, WOOD); p.poly([[45, 12 + b], [61, 12 + b], [61, 23 + b], [45, 23 + b]], bronze); p.oval([53, 42 + b], 4, 4, bronze);
  for (const x of [18, 30, 42]) p.limb([x, 40], [x - 1, 53], 0.7, 0.7, [robe[2], robe[2], robe[2]], false);
};
const hush: Draw = (p, t) => {
  const y = wave(t) * 2;
  const cloak: Ramp = ['#4a3a80', '#2a1d52', '#150d2f'];
  for (let i = 0; i < 6; i++) { const x = 14 + i * 9.5; p.path([[36, 40 + y], [x, 56], [x + wave(t, i * 0.17) * 4, 74]], 8, 1.4, cloak); }
  p.poly([[14, 34 + y], [22, 20 + y], [50, 20 + y], [58, 34 + y], [62, 58], [10, 58]], cloak);
  for (const s of [-1, 1]) {
    p.path([[36 + s * 20, 34 + y], [36 + s * 29, 42 + y + wave(t, 0.2) * 2], [36 + s * 28, 54 + y]], 5, 3, cloak);
    for (const d of [-3, 0, 3]) p.limb([36 + s * 28 + d, 55 + y], [36 + s * 28 + d * 1.6, 62 + y], 1.4, 0.7, PALE);
  }
  p.oval([36, 18 + y], 15, 17, cloak);
  p.poly([[36, 3 + y], [46, 8 + y], [48, 20 + y], [42, 32 + y], [36, 36 + y], [30, 32 + y], [24, 20 + y], [26, 8 + y]], PALE);
  p.poly([[27, 18 + y], [34, 21 + y], [33, 24 + y], [28, 22 + y]], [INK, INK, INK], false); p.poly([[45, 18 + y], [38, 21 + y], [39, 24 + y], [44, 22 + y]], [INK, INK, INK], false);
  p.dot(30, 20 + y, '#d08cff', 2, 2); p.dot(40, 20 + y, '#d08cff', 2, 2);
  p.oval([36, 11 + y], 3, 3, ['#d8b46a', '#a88a4a', '#5f4a2a'], false);
  for (const [a, b] of [[[41, 6], [39, 11]], [[39, 11], [42, 15]], [[42, 15], [40, 19]]] as [Pt, Pt][]) p.limb([a[0], a[1] + y], [b[0], b[1] + y], 0.6, 0.6, ['#3a2a60', '#3a2a60', '#3a2a60'], false);
};

const DRAW: Record<string, [w: number, h: number, draw: Draw]> = {
  shade: [22, 28, ghost], bat: [27, 19, bat], whisper: [23, 29, whisper], guard: [28, 31, guard], moth: [31, 25, moth], crawler: [27, 24, crawler], knight: [28, 31, knight], eye: [29, 29, eye], hollow: [25, 31, hollow],
  golem: [48, 51, golem], mothqueen: [58, 43, queen], thunderbird: [66, 47, bird], bellkeeper: [63, 64, bellkeeper], hush: [72, 77, hush],
};
export const FOE_KINDS = Object.keys(DRAW);
export const foeFrames = (kind: string): Canvas[] => loop(...DRAW[kind]!);

export function spirit(color: Ramp): Canvas[] {
  return loop(18, 18, (p, t) => { p.oval([9, 9], 5 + wave(t) * 0.6, 5 + wave(t) * 0.6, color, false); p.oval([9, 9], 2.6, 2.6, ['#ffffff', '#ffffff', '#eafcff'], false); });
}
