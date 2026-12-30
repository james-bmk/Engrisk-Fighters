import { gapBetween, type MatchSetup } from '../combat/engine';
import type { BossIntent, MatchState } from '../combat/types';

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

/** Picks what the boss tries next, from the moves in content/bosses.json. */
export function createBossAi({ boss, level }: MatchSetup, rng: () => number) {
  let last: string | null = null;
  let guard = 0;
  let sawAttack = false;
  let shownRage = false;
  return function think(state: MatchState): BossIntent {
    const { player, opponent: me } = state;
    if (state.phase !== 'fight') {
      last = null;
      guard = 0;
      return {};
    }
    // One guard decision for each attack the player starts.
    const attacking = player.action === 'jab1' && player.actionTick <= 1;
    if (attacking && !sawAttack && guard === 0 && rng() < boss.guardChance * level.guardFactor) guard = 50;
    sawAttack = attacking;
    // After blocking a punch the boss strikes back at once.
    if (guard > 0 && me.action === 'guard' && me.actionTick > 14 && me.rest === 0) guard = 0;
    if (guard > 0) {
      guard -= 1;
      return { guard: true };
    }
    const gap = gapBetween(state, boss);
    if (me.rest === 0) {
      const options = boss.moves.filter((m) => gap >= m.minGap && gap <= m.maxGap && (me.enraged || !m.enragedOnly) && (!m.heal || me.hp < me.maxHp * 0.8));
      // Never the same move twice in a row when there is a choice.
      let fresh = options.length > 1 ? options.filter((m) => m.id !== last) : options;
      // An angry boss opens with its new move, so the player always gets to see it.
      if (me.enraged && !shownRage) {
        shownRage = true;
        fresh = options.filter((m) => m.enragedOnly);
      }
      let roll = rng() * fresh.reduce((sum, m) => sum + m.weight, 0);
      const move = fresh.find((m) => (roll -= m.weight) <= 0) ?? fresh[0];
      if (move) {
        last = move.id;
        return { move: move.id };
      }
    }
    const toward = player.x >= me.x ? 1 : -1;
    if (gap > boss.keepGap + 25) return { walk: toward };
    if (gap < boss.keepGap - 45) return { walk: toward === 1 ? -1 : 1 };
    return {};
  };
}
