import { sprite, type Canvas } from '../pixelArt';
import { Painter, type Pt, type Ramp } from '../painter';
import { drawArm, drawLeg, place, pose, walkCycle, type HumanLook, type HumanPose } from '../fighters/human';

/*
 * The people of the opening. All drawn in code for this project.
 * The hero wears a hood and never shows a face: the student chooses the element
 * and the name later, so nothing here says who the hero is.
 */
const INK = '#1a1030';

/* ---- Villagers: 16x19, facing us. ---- */
type Colors = Record<string, string>;
const HEADS = {
  short: ['....kkkkkkkk....', '...kHHHHHHHHk...', '..kHHyyHHHHHHk..', '..kHHHHHHHHHHk..', '..kHhHHhHHhHHk..', '..khssssssssHk..', '..khsesssseshk..', '..kdsesssseshk..', '...kdssmmssdk...', '....kkddddkk....'],
  long: ['....kkkkkkkk....', '..kkHHHHHHHHkk..', '.kHHyyHHHHHHHHk.', '.kHHHHHHHHHHHHk.', '.kHhHHhHHhHHhHk.', '.kHhssssssssHHk.', '.kHhsessssesHHk.', '.kHhsessssesHHk.', '.kHhdssmmssdHHk.', '.khhkkddddkkhhk.'],
  hat: ['.....kkkkkk.....', '....kggggggk....', '...kgggggggGk...', '.kkttttttttttkk.', 'kGGGGGGGGGGGGGGk', '..kkssssssssKk..', '..khsesssseshk..', '..khsessssesdk..', '...kwwwmmwwwk...', '....kwwwwwwk....'],
};
const BODY = ['...krrrrrrrrk...', '..krrRrrrrRrrk..', '..krrRrGGrRrrk..', '..kssRrrrrRssk..', '...kkRRRRRRkk...', '....kbbkkbbk....', '....kbbkkbbk....', '....kookkook....', '....kkk..kkk....'];
const BODY_UP = ['.ssrrrrrrrrrrss.', '..krrRrrrrRrrk..', '...kkRrGGrRkk...', '....kRrrrrRk....', '...kkRRRRRRkk...', '....kbbkkbbk....', '....kbbkkbbk....', '....kookkook....', '....kkk..kkk....'];
export interface Villager { head: keyof typeof HEADS; hair: string; hairDark: string; shirt: string; shirtDark: string; skin: string; skinDark: string }
export const VILLAGERS: Villager[] = [
  { head: 'short', hair: '#8a5a34', hairDark: '#5e3a26', shirt: '#4f9e6a', shirtDark: '#2f6b4e', skin: '#f3c39a', skinDark: '#c98a68' },
  { head: 'long', hair: '#2f2a4a', hairDark: '#1f1a36', shirt: '#e08a4a', shirtDark: '#a5562f', skin: '#d99e74', skinDark: '#a86f50' },
  { head: 'hat', hair: '#d8d4e8', hairDark: '#a9a3c4', shirt: '#8a6ac0', shirtDark: '#5a4290', skin: '#efbd95', skinDark: '#c08463' },
  { head: 'long', hair: '#c2703a', hairDark: '#8a4628', shirt: '#4aa3b8', shirtDark: '#2d6d88', skin: '#f7cfa8', skinDark: '#d19770' },
  { head: 'short', hair: '#1f1a30', hairDark: '#151022', shirt: '#d6b04a', shirtDark: '#9a7430', skin: '#b97f58', skinDark: '#875539' },
];
/** `silenced`: the voice is gone, and so is the mouth. The colour leaves too. */
export function villager(v: Villager, o: { up?: boolean; sing?: boolean; silenced?: boolean } = {}): Canvas {
  const colors: Colors = {
    k: INK, K: INK, H: v.hair, h: v.hairDark, y: v.hair, s: v.skin, d: v.skinDark, e: '#2a1a3a', w: '#e8e4f2', m: o.silenced ? v.skin : o.sing ? '#7a2436' : v.skinDark,
    r: v.shirt, R: v.shirtDark, g: '#c9a05a', G: '#8a6336', t: '#7a3d4a', b: '#3a3f66', o: '#5a3a34',
  };
  if (v.head === 'hat' && o.silenced) colors.m = '#e8e4f2';
  if (o.silenced) for (const [key, color] of Object.entries(colors)) if (color !== INK) colors[key] = grey(color);
  return sprite([...HEADS[v.head], ...(o.up ? BODY_UP : BODY)], colors);
}
function grey(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const l = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) * 0.62;
  const to = (v: number) => Math.min(255, Math.round(v)).toString(16).padStart(2, '0');
  return `#${to(l * 0.86 + 14)}${to(l * 0.9 + 16)}${to(l * 1.1 + 34)}`;
}

/* ---- Kai and the hero in full, side view. ---- */
const TEAL: Ramp = ['#5fd0b4', '#2f9c8c', '#1c6068'];
const SKIN: Ramp = ['#ffd9b0', '#eeb288', '#bd7d60'];
const KAI: HumanLook = { leg: ['#5b5672', '#403b58', '#2b2740'], boot: ['#c08a52', '#8c5c38', '#5a3828'], arm: TEAL, forearm: TEAL, hand: SKIN, thick: 1, legLength: 9.5, armLength: 8 };
const KAI_COLORS: Colors = { k: INK, H: '#3f3a66', h: '#262145', l: '#6a639a', w: '#f4f1ff', s: SKIN[1], d: SKIN[2], S: SKIN[0], m: '#7a2436', W: '#ffffff' };
const KAI_TOP = [
  '.....kkk..kkkk......', '...kkHHHkkHHHHkk....', '..kHHHllHHHHwwHHk...', '..kHHllHHHHwwHHHHk..', '.kHHHHHHHHwwHHHHHHk.', 'kHHHHHHHHwwHHHHHHHk.', '.kHHhHHHHwHHHhHHHHk.', 'kHHhhHHhHHHHhhHHhHk.', '.kHhhhHhhHHhhshhsk..', '.khhhhhhhshhssshsk..', '..khhhhsssssssssk...',
];
const KAI_CALM = ['..khhhsdsskkksskkk..', '...khdsdssWksssWkk..', '....kdssssssssssk...', '.....kdssssskkssk...', '......kddsssssdk....', '.......kkddddkk.....'];
const KAI_SHOUT = ['..khhhsdskkssssskk..', '...khdsdssWksssWkk..', '....kdssssssssssk...', '.....kdssskmmmmsk...', '......kddskmmmkk....', '.......kkddkkk......'];

const HOOD: Ramp = ['#a3a8cc', '#6f749e', '#454970'];
const CLOTH: Ramp = ['#f0e6cf', '#cbbd9f', '#8f8069'];
const HERO: HumanLook = { leg: ['#5a5f86', '#3f4368', '#2a2d4a'], boot: ['#a08468', '#6f5846', '#473730'], arm: CLOTH, forearm: CLOTH, hand: SKIN, thick: 1, legLength: 9.5, armLength: 8 };

export const FIGURE = { w: 104, h: 84, anchor: [46, 78] as Pt };

function body(q: HumanPose, look: HumanLook, top: Ramp, extras: { behind(p: Painter, j: ReturnType<typeof place>): void; head(p: Painter, j: ReturnType<typeof place>): void }): Canvas {
  const a = FIGURE.anchor;
  const p = new Painter(FIGURE.w, FIGURE.h, INK);
  const j = place(a, q);
  p.rotate(q.rot, a[0], a[1] + q.hip[1]);
  extras.behind(p, j);
  drawArm(p, [j.chest[0] - 3, j.chest[1] + 1], j.hb, look, true);
  drawLeg(p, [j.hip[0] - 2, j.hip[1]], j.fb, look, true);
  drawLeg(p, [j.hip[0] + 1.5, j.hip[1]], j.ff, look, false);
  p.poly([[j.chest[0] - 6, j.chest[1] - 2], [j.chest[0] + 5, j.chest[1] - 2], [j.hip[0] + 5, j.hip[1] + 2], [j.hip[0] - 5.5, j.hip[1] + 2]], top);
  p.limb([j.hip[0] - 4.5, j.hip[1]], [j.hip[0] + 4.5, j.hip[1]], 1.3, 1.3, ['#6b4a3a', '#4a3028', '#33201f'], false);
  extras.head(p, j);
  drawArm(p, [j.chest[0] + 1, j.chest[1] + 2], j.hf, look, false);
  return p.canvas();
}

export const kaiFigure = (q: HumanPose, shout = false, bell = true): Canvas => body(q, KAI, TEAL, {
  behind: () => {},
  head(p, j) {
    p.stamp([...KAI_TOP, ...(shout ? KAI_SHOUT : KAI_CALM)], KAI_COLORS, j.head[0] - 10, j.head[1] - 15);
    p.limb([j.chest[0] - 3, j.chest[1] - 1], [j.chest[0] + 5, j.chest[1]], 1.8, 1.8, ['#fff6de', '#e8d8b0', '#a89470']);
    if (bell) { p.dot(j.chest[0] + 3, j.chest[1] + 3, '#ffd166', 4, 3); p.dot(j.chest[0] + 4, j.chest[1] + 2, '#fff0b0', 2, 2); }
  },
});

export const heroFigure = (q: HumanPose): Canvas => body(q, HERO, CLOTH, {
  behind(p, j) {
    // A short travelling cloak.
    p.poly([[j.chest[0] - 1, j.chest[1] - 3], [j.chest[0] - 7, j.chest[1]], [j.hip[0] - 9 - q.wind, j.hip[1] + 7 - q.wind * 0.3], [j.hip[0] - 1, j.hip[1] + 6]], HOOD);
  },
  head(p, j) {
    const [x, y] = [j.head[0], j.head[1] - 6];
    p.poly([[x - 12, y - 4], [x - 6, y - 5], [x - 5, y + 4], [x - 15 - q.wind * 0.2, y + 1]], HOOD);
    p.oval([x - 1, y], 9.5, 9.5, HOOD);
    // Inside the hood only shadow and one eye.
    p.oval([x + 3.5, y + 1], 5.5, 6.8, ['#2c2448', '#211a3a', '#1a1430'], false);
    p.dot(x + 4, y + 1, '#ffffff', 1, 2);
    p.dot(x + 7, y + 1, '#ffffff', 1, 2);
    p.limb([j.chest[0] - 5, j.chest[1] - 1], [j.chest[0] + 5, j.chest[1]], 2.6, 2.4, HOOD);
  },
});

export const POSES = {
  stand: pose({ hf: [5, 13], hb: [-4, 13], ff: [4, 0], fb: [-4, 0], wind: 1 }),
  /** Frozen, looking at what is coming. */
  fear: pose({ hip: [-2, -18], chest: [-3, -14], head: [0, -2], hf: [9, -5], hb: [6, -1], ff: [6, 0], fb: [-9, 0], wind: 2 }),
  shove: pose({ hip: [5, -18], chest: [8, -12], hf: [18, 0], hb: [17, 3], ff: [13, 0], fb: [-12, 0], wind: 12 }),
  fly: pose({ hip: [0, -20], chest: [-9, -11], head: [-1, -2], hf: [11, -9], hb: [9, -5], ff: [15, -9], fb: [11, -3], wind: -9 }),
  sit: pose({ hip: [0, -5], chest: [-6, -13], hf: [16, -5], hb: [-9, 14], ff: [18, 0], fb: [12, 0], wind: 0 }),
  dragged: pose({ hip: [0, -22], chest: [3, -15], hf: [13, 9], hb: [-9, 9], ff: [-5, -3], fb: [-10, -8], wind: 6 }),
  kneel: pose({ hip: [-3, -11], chest: [4, -13], head: [4, 1], hf: [5, 15], hb: [1, 16], ff: [7, 0], fb: [-14, 0], wind: 0 }),
  lookUp: pose({ hip: [-3, -11], chest: [1, -14], head: [-1, -2], hf: [6, 11], hb: [-3, 13], ff: [7, 0], fb: [-14, 0], wind: 1 }),
};
export const RUN = walkCycle(pose({ chest: [7, -13], hf: [9, 5], hb: [-3, 5], wind: 8 }), 13, 2.4);

/* ---- Kai close up. ---- */
const HAIR: Ramp = ['#5a5388', '#3a3460', '#241f42'];
export type Mood = 'smile' | 'laugh';
export function kaiBust(mood: Mood, blink = false): Canvas {
  const p = new Painter(150, 150, INK);
  const x = 74;
  // Back hair, jacket, neck.
  p.oval([x + 3, 58], 34, 36, [HAIR[1], HAIR[2], HAIR[2]]);
  p.poly([[x - 24, 106], [x + 24, 104], [x + 56, 122], [x + 64, 152], [x - 60, 152], [x - 52, 124]], TEAL);
  p.limb([x + 1, 88], [x + 1, 108], 11, 13, [SKIN[1], SKIN[2], '#8f5a48']);
  p.poly([[x - 13, 107], [x + 15, 107], [x + 1, 130]], ['#fff6de', '#e8d8b0', '#a89470']);
  p.poly([[x - 16, 101], [x - 26, 109], [x - 10, 132], [x - 1, 124]], ['#8fe8d0', '#4bbfa6', '#2a7f7c']);
  p.poly([[x + 17, 101], [x + 27, 109], [x + 12, 132], [x + 2, 124]], TEAL);
  // The bell he always wears.
  p.limb([x - 10, 110], [x, 133], 0.7, 0.7, ['#6b4a3a', '#6b4a3a', '#6b4a3a'], false);
  p.limb([x + 12, 110], [x + 1, 133], 0.7, 0.7, ['#6b4a3a', '#6b4a3a', '#6b4a3a'], false);
  p.oval([x, 138], 6, 6, ['#fff0b0', '#ffd166', '#c98a2e']);
  p.limb([x - 7, 143], [x + 7, 143], 1.4, 1.4, ['#ffe08a', '#e0a83e', '#a06a24']);
  p.oval([x, 146], 1.8, 1.8, ['#a06a24', '#7a4a1c', '#5a3414']);
  // Ear, face, jaw.
  p.oval([x + 27, 68], 5.5, 8, SKIN);
  p.oval([x + 27, 69], 2.4, 4, [SKIN[2], SKIN[2], SKIN[2]], false);
  p.poly([[x - 26, 52], [x - 25, 72], [x - 17, 88], [x - 6, 95], [x + 3, 95], [x + 16, 88], [x + 25, 72], [x + 27, 50], [x + 10, 34], [x - 14, 34]], SKIN);
  // Eyes.
  for (const [ex, w] of [[x - 14, 9], [x + 9, 10]] as const) {
    if (blink || mood === 'laugh') {
      p.limb([ex - w / 2, 69], [ex, 66], 0.9, 0.9, [INK, INK, INK], false);
      p.limb([ex, 66], [ex + w / 2, 69], 0.9, 0.9, [INK, INK, INK], false);
    } else {
      p.oval([ex, 67], w / 2 + 0.5, 6, ['#ffffff', '#ffffff', '#e4dcf0'], false);
      p.oval([ex - 1, 67.5], 3.5, 5, ['#3f9d8c', '#2a7468', '#1b4c4c'], false);
      p.oval([ex - 1, 68], 1.7, 2.8, [INK, INK, INK], false);
      p.dot(ex - 3, 64, '#ffffff', 2, 2);
      p.limb([ex - w / 2 - 0.5, 62.5], [ex + w / 2 + 0.5, 62], 1, 1, [INK, INK, INK], false);
    }
    p.limb([ex - w / 2 - 1, 55], [ex + w / 2 + 1, mood === 'laugh' ? 53.5 : 55], 1.3, 1, [HAIR[2], HAIR[2], HAIR[2]], false);
  }
  p.limb([x - 5, 74], [x - 6, 77], 0.7, 0.8, [SKIN[2], SKIN[2], SKIN[2]], false);
  p.oval([x - 18, 77], 4, 2, ['#f59a80', '#f59a80', '#f59a80'], false);
  p.oval([x + 15, 77], 4, 2, ['#f59a80', '#f59a80', '#f59a80'], false);
  if (mood === 'laugh') {
    p.poly([[x - 11, 81], [x + 7, 81], [x + 3, 89], [x - 6, 90]], ['#8f2c40', '#7a2436', '#5a1a30']);
    p.dot(x - 9, 82, '#ffffff', 14, 2);
    p.oval([x - 2, 88.5], 3.5, 1.5, ['#f0808a', '#e0687a', '#e0687a'], false);
  } else {
    p.limb([x - 9, 82], [x - 3, 84.5], 0.9, 0.9, ['#7a2436', '#7a2436', '#7a2436'], false);
    p.limb([x - 3, 84.5], [x + 6, 81.5], 0.9, 0.9, ['#7a2436', '#7a2436', '#7a2436'], false);
  }
  // Front hair in clumps, with one white lock.
  p.poly([[x - 32, 60], [x - 34, 36], [x - 20, 16], [x + 4, 9], [x + 26, 17], [x + 37, 38], [x + 33, 64], [x + 27, 46], [x - 24, 44]], HAIR);
  for (const [a, b, c] of [
    [[-33, 34], [-15, 36], [-29, 63]], [[-24, 30], [-4, 32], [-18, 54]], [[4, 30], [22, 32], [16, 51]], [[16, 30], [36, 36], [30, 60]],
    [[-28, 28], [-14, 14], [-40, 14]], [[-12, 18], [6, 12], [-8, -1]], [[8, 14], [26, 20], [28, 3]], [[24, 24], [35, 38], [46, 22]],
  ] as [Pt, Pt, Pt][]) p.poly([a, b, c].map(([dx, dy]) => [x + dx, dy] as Pt), HAIR);
  p.poly([[x - 9, 17], [x + 7, 24], [x + 5, 40], [x - 4, 54], [x - 6, 36]], ['#ffffff', '#ece8fb', '#b5aed6']);
  return p.canvas();
}

/** The hero from behind, over the shoulder. */
export function heroBack(): Canvas {
  const p = new Painter(130, 130, INK);
  // Cloak over the shoulders, then the hood with its soft point hanging back.
  p.oval([60, 138], 60, 48, HOOD);
  for (const [a, b] of [[[34, 102], [24, 130]], [[60, 104], [59, 130]], [[86, 102], [97, 130]]] as [Pt, Pt][]) p.limb(a, b, 1, 0.8, [HOOD[2], HOOD[2], HOOD[2]], false);
  p.oval([59, 90], 38, 12, HOOD);
  p.oval([59, 52], 35, 40, HOOD);
  p.poly([[36, 58], [80, 58], [64, 104], [56, 106]], HOOD);
  p.limb([59, 14], [59, 58], 0.8, 0.8, [HOOD[2], HOOD[2], HOOD[2]], false);
  p.limb([44, 66], [57, 96], 0.8, 0.8, [HOOD[2], HOOD[2], HOOD[2]], false);
  // Warm light of the festival on the edge.
  p.path([[91, 36], [94, 52], [91, 70]], 1, 1, ['#ffcf9a', '#ffcf9a', '#e8a070']);
  return p.canvas();
}

/* ---- Hush. ---- */
/** A guardian's face with no mouth. The mark on the forehead is also on the village bell tower. */
export function hushMask(eyes: number): Canvas {
  const p = new Painter(130, 160, '#0a0618');
  const x = 65;
  p.poly([[x, 0], [x + 38, 14], [x + 58, 52], [x + 56, 104], [x + 34, 146], [x, 160], [x - 34, 146], [x - 56, 104], [x - 58, 52], [x - 38, 14]], ['#352659', '#1d1438', '#110b25']);
  p.poly([[x, 16], [x + 26, 22], [x + 40, 46], [x + 40, 82], [x + 27, 116], [x, 142], [x - 27, 116], [x - 40, 82], [x - 40, 46], [x - 26, 22]], ['#fbf6ff', '#d9d0ec', '#9c90c0']);
  // Smooth and empty where a mouth should be.
  p.oval([x, 106], 22, 26, ['#e6def4', '#d9d0ec', '#c9bee2'], false);
  for (const s of [-1, 1]) {
    p.poly([[x + s * 7, 74], [x + s * 32, 58], [x + s * 31, 71], [x + s * 18, 80]], ['#1a1030', '#1a1030', '#0a0618']);
    if (eyes > 0) {
      p.oval([x + s * 20, 70], 5 * eyes, 4 * eyes, ['#f4c8ff', '#c05cff', '#8a2be0'], false);
      p.dot(x + s * 20 - 1, 69, '#ffffff', 2, 2);
    }
    p.limb([x + s * 20, 84], [x + s * 17, 110], 1.4, 0.4, ['#8a6fc4', '#7a5cb8', '#6a4aa8'], false);
  }
  p.limb([x, 60], [x, 88], 1, 2, ['#ffffff', '#c4b8df', '#a99bcb'], false);
  // Bell mark, worn and split by a crack.
  p.oval([x, 38], 8, 8, ['#a88a4a', '#8a6c38', '#5f4a2a'], false);
  p.oval([x, 38], 5.5, 5.5, ['#efe7fb', '#d9d0ec', '#c4b8df'], false);
  p.poly([[x - 3, 40], [x - 2, 35], [x + 2, 35], [x + 3, 40]], ['#a88a4a', '#8a6c38', '#5f4a2a'], false);
  const crack: Pt[] = [[x + 14, 20], [x + 9, 30], [x + 15, 38], [x + 8, 50], [x + 12, 57]];
  crack.slice(1).forEach((b, i) => p.limb(crack[i]!, b, 0.7, 0.7, ['#3a2a60', '#3a2a60', '#3a2a60'], false));
  return p.canvas();
}
