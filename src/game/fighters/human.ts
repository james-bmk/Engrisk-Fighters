import { joint, reach, type Painter, type Pt, type Ramp } from '../painter';

/** Where a two-legged fighter puts body, hands and feet. x grows forward, y grows down, 0 is the floor. */
export interface HumanPose {
  hip: Pt;
  /** Shoulders relative to the hip. */
  chest: Pt;
  head: Pt;
  /** Hands relative to the shoulders. */
  hf: Pt;
  hb: Pt;
  /** Feet relative to the fighter's floor point. */
  ff: Pt;
  fb: Pt;
  rot: number;
  /** How far cloth and hair trail behind. */
  wind: number;
}

export const GUARD: HumanPose = {
  hip: [-1, -20], chest: [2, -15], head: [2, -3], hf: [12, 3], hb: [8, 5], ff: [7, 0], fb: [-8, 0], rot: 0, wind: 4,
};
export const pose = (p: Partial<HumanPose>): HumanPose => ({ ...GUARD, ...p });

export interface HumanLook {
  leg: Ramp;
  boot: Ramp;
  arm: Ramp;
  forearm: Ramp;
  hand: Ramp;
  thick: number;
  legLength: number;
  armLength: number;
}

export interface Joints { hip: Pt; chest: Pt; head: Pt; hf: Pt; hb: Pt; ef: Pt; eb: Pt }

export function drawLeg(p: Painter, hip: Pt, foot: Pt, look: HumanLook, back: boolean) {
  const ankle = reach(hip, [foot[0], foot[1] - 3], look.legLength * 2);
  const knee = joint(hip, ankle, look.legLength, look.legLength, -1);
  const leg: Ramp = back ? [look.leg[1], look.leg[2], look.leg[2]] : look.leg;
  p.limb(hip, knee, 4 * look.thick, 3.2 * look.thick, leg);
  p.limb(knee, ankle, 3.2 * look.thick, 2.6 * look.thick, leg);
  p.limb([knee[0] * 0.35 + ankle[0] * 0.65, knee[1] * 0.35 + ankle[1] * 0.65], ankle, 3.2 * look.thick, 3 * look.thick, look.boot);
  p.limb([ankle[0], ankle[1] + 0.5], [ankle[0] + 4, ankle[1] + 1], 2.6, 2, look.boot);
}

export function drawArm(p: Painter, shoulder: Pt, hand: Pt, look: HumanLook, back: boolean): Pt {
  const h = reach(shoulder, hand, look.armLength * 2);
  const elbow = joint(shoulder, h, look.armLength, look.armLength, 1);
  const dim = (r: Ramp): Ramp => (back ? [r[1], r[2], r[2]] : r);
  p.limb(shoulder, elbow, 3.2 * look.thick, 2.6 * look.thick, dim(look.arm));
  p.limb(elbow, h, 2.5 * look.thick, 2.2 * look.thick, dim(look.forearm));
  p.oval(h, 3 * look.thick, 2.9 * look.thick, dim(look.hand));
  return elbow;
}

/** Turns a pose into canvas points. */
export function place(a: Pt, q: HumanPose) {
  const hip: Pt = [a[0] + q.hip[0], a[1] + q.hip[1]];
  const chest: Pt = [hip[0] + q.chest[0], hip[1] + q.chest[1]];
  return {
    hip, chest,
    head: [chest[0] + q.head[0], chest[1] + q.head[1]] as Pt,
    hf: [chest[0] + q.hf[0], chest[1] + q.hf[1]] as Pt,
    hb: [chest[0] + q.hb[0], chest[1] + q.hb[1]] as Pt,
    ff: [a[0] + q.ff[0], a[1] + q.ff[1]] as Pt,
    fb: [a[0] + q.fb[0], a[1] + q.fb[1]] as Pt,
  };
}

/** Eight walking steps from a stance. */
export function walkCycle(base: HumanPose, stride: number, bounce = 1.4): HumanPose[] {
  return Array.from({ length: 8 }, (_, i) => {
    const t = (i / 8) * Math.PI * 2;
    const foot = (phase: number): Pt => [Math.cos(t + phase) * stride, -Math.max(0, Math.sin(t + phase)) * 5];
    return { ...base, ff: foot(0), fb: foot(Math.PI), hip: [base.hip[0], base.hip[1] - Math.abs(Math.sin(t)) * bounce], hf: [base.hf[0] - Math.cos(t) * 3, base.hf[1]], hb: [base.hb[0] + Math.cos(t) * 3, base.hb[1]], wind: base.wind + 4 };
  });
}

export function breathe(base: HumanPose, frames = 6, depth = 1.2): HumanPose[] {
  return Array.from({ length: frames }, (_, i) => {
    const t = Math.sin((i / frames) * Math.PI * 2);
    return { ...base, chest: [base.chest[0], base.chest[1] + t * depth], hf: [base.hf[0], base.hf[1] - t * 0.6], wind: base.wind + t * 1.5 };
  });
}
