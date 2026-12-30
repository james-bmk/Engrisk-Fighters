import { canAct } from '../combat/engine';
import type { CombatConfig, InputFrame, MatchState } from '../combat/types';

/** AI strength depends on fighting behaviour only, never on English ability. */
export interface AiProfile {
  reactionTicks: number;
  aggression: number;
  blockChance: number;
  dodgeChance: number;
}

/** Small seeded generator so matches can be reproduced in tests. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createAi(getProfile: () => AiProfile, config: CombatConfig, rng: () => number) {
  let plan: InputFrame = {};
  let wait = 0;
  return function think(state: MatchState): InputFrame {
    if (state.phase !== 'fight') {
      plan = {};
      wait = 0;
      return {};
    }
    const me = state.opponent;
    const foe = state.player;
    if (wait > 0) {
      wait -= 1;
      return plan;
    }
    if (!canAct(me)) return {};
    const profile = getProfile();
    wait = profile.reactionTicks;
    const distance = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    let press: InputFrame = {};
    if (foe.action === 'attack' && distance <= config.attack.range + 30 && rng() < profile.blockChance + profile.dodgeChance) {
      if (rng() < profile.dodgeChance / (profile.blockChance + profile.dodgeChance)) press = { dodge: true };
      plan = press.dodge ? {} : { block: true };
    } else if (distance > config.attack.range - 10) {
      plan = rng() < 0.85 ? { [toward]: true } : {};
    } else if (rng() < profile.aggression) {
      press = { attack: true };
      plan = {};
    } else {
      plan = rng() < 0.5 ? { [away]: true } : {};
    }
    return { ...plan, ...press };
  };
}
