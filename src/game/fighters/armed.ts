import type { Canvas } from '../pixelArt';
import { tween, type FighterArt, type Pt } from '../painter';
import { breathe, pose, walkCycle, type HumanPose } from './human';

/** A two-legged boss with a weapon in the front hand. `tool` is its angle: 0 points forward, -PI/2 up. */
export type ArmedPose = HumanPose & { tool: number };
type Kind = 'cut' | 'thrust' | 'cast' | 'smash';

/** Builds every picture of such a boss. `size` stretches the poses for a bigger body. */
export function armedArt(o: { w: number; h: number; anchor: Pt; size: number; base: Partial<ArmedPose>; moves: Record<string, Kind>; draw(q: ArmedPose, power?: number): Canvas }): FighterArt {
  const big = (p: Pt): Pt => [p[0] * o.size, p[1] * o.size];
  const P = (q: Partial<ArmedPose>): ArmedPose => {
    const full = { ...pose({ hip: [0, -23], chest: [3, -16], head: [2, -3], hf: [12, 7], hb: [9, 6], ff: [9, 0], fb: [-9, 0], wind: 5 }), tool: -0.6, ...o.base, ...q };
    return { ...full, hip: big(full.hip), chest: big(full.chest), hf: big(full.hf), hb: big(full.hb), ff: big(full.ff), fb: big(full.fb) };
  };
  const ready = P({});
  const back = P({ hip: [-4, -21], chest: [-3, -16], hf: [-5, -13], ff: [10, 0], fb: [-11, 0], wind: 2, tool: -2.5 });
  const cut = P({ hip: [6, -19], chest: [9, -13], hf: [17, 7], hb: [-7, 4], ff: [16, 0], fb: [-13, 0], wind: 13, tool: 0.25 });
  const crouch = P({ hip: [-6, -15], chest: [6, -13], hf: [-3, 7], ff: [9, 0], fb: [-15, 0], wind: 3, tool: -0.1 });
  const lunge = P({ hip: [6, -17], chest: [12, -10], hf: [18, 1], ff: [17, 0], fb: [-19, -2], wind: 20, tool: 0 });
  const raised = P({ hip: [0, -24], chest: [-1, -16], hf: [5, -17], hb: [-8, 6], ff: [7, 0], fb: [-8, 0], wind: -5, tool: -1.6 });
  const gather = P({ hip: [0, -18], chest: [2, -15], hf: [8, 9], ff: [10, 0], fb: [-10, 0], wind: 0, tool: 0.5 });
  const smash = P({ hip: [5, -16], chest: [10, -11], hf: [15, 11], hb: [-6, 5], ff: [15, 0], fb: [-12, 0], wind: 12, tool: 0.75 });
  const keys: Record<Kind, ArmedPose[]> = {
    cut: [ready, back, cut, cut, ready], thrust: [ready, crouch, lunge, lunge, ready],
    cast: [ready, gather, raised, raised, ready], smash: [ready, raised, smash, smash, ready],
  };
  const same = (list: HumanPose[]) => (list as ArmedPose[]).map((q) => o.draw(q));
  return {
    w: o.w, h: o.h, anchor: o.anchor,
    frames: {
      idle: same(breathe(ready)),
      walk: same(walkCycle(ready, 10 * o.size)),
      guard: [0, 1].map((i) => o.draw(P({ hip: [-3, -20], chest: [1, -15], hf: [11, 0], tool: -1.2, wind: 3 + i }))),
      ...Object.fromEntries(Object.entries(o.moves).map(([id, kind]) => [id, tween(keys[kind], (q) => o.draw(q, 1))])),
      stunned: [0, 1].map((i) => o.draw(P({ hip: [-2, -16 + i], chest: [6, -12], head: [4, 2 + i], hf: [7, 13], hb: [-3, 13], wind: 0, tool: 1 }), -1)),
      hit: [o.draw(P({ hip: [-4, -20], chest: [-7, -14], head: [-2, 0], hf: [10, -3], hb: [-9, -4], wind: -6, tool: -1.1 }))],
      enrage: [0, 1].map((i) => o.draw(P({ hip: [0, -20], chest: [0, -16 - i], hf: [11, -9], hb: [-12, 4], ff: [12, 0], fb: [-12, 0], wind: -9 - i * 4, tool: -1.3 }), 2)),
      win: [0, 1].map((i) => o.draw(P({ hip: [0, -24], chest: [0, -16], hf: [6, -16 - i], hb: [-5, 8], ff: [5, 0], fb: [-6, 0], wind: 7 + i * 4, tool: -1.5 }))),
      ko: tween([P({ hip: [-4, -17], chest: [-8, -11], hf: [8, -5], hb: [-8, -4], wind: -4, tool: -0.6 }), P({ hip: [2, -6], chest: [-15, 1], head: [-5, 6], hf: [12, 5], hb: [9, 3], ff: [22, 0], fb: [18, 0], wind: -4, tool: 0 })], (q) => o.draw(q, -1)),
    },
  };
}
/** The point `length` away from the hand along the weapon. */
export const along = (hand: Pt, tool: number, length: number, side = 0): Pt => [hand[0] + Math.cos(tool) * length - Math.sin(tool) * side, hand[1] + Math.sin(tool) * length + Math.cos(tool) * side];
