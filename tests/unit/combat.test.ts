import { describe, expect, it } from 'vitest';
import combat from '../../content/combat.json';
import ai from '../../content/ai.json';
import rules from '../../content/match-rules.json';
import { createAi, createRng } from '../../src/core/ai/ai';
import { canUseUltimate, createMatch, resolveUltimate, step, TICKS_PER_SECOND } from '../../src/core/combat/engine';
import type { CombatEvent, InputFrame, MatchRules, MatchState } from '../../src/core/combat/types';

const std: MatchRules = rules.standard;

function run(state: MatchState, ticks: number, player: InputFrame = {}, opponent: InputFrame = {}, r = std) {
  const events: CombatEvent[] = [];
  for (let i = 0; i < ticks; i++) events.push(...step(state, { player, opponent }, r, combat));
  return events;
}

/** A match past the countdown, with the fighters in striking range. */
function close(r = std): MatchState {
  const s = createMatch(r, combat);
  run(s, combat.countdownTicks, {}, {}, r);
  s.player.x = 400;
  s.opponent.x = 500;
  return s;
}

const hits = (events: CombatEvent[]) => events.filter((e) => e.type === 'hit');

describe('movement', () => {
  it('ignores input during the countdown', () => {
    const s = createMatch(std, combat);
    const x = s.player.x;
    run(s, 10, { right: true });
    expect(s.player.x).toBe(x);
  });

  it('keeps fighters on the stage and apart', () => {
    const s = close();
    run(s, 400, { left: true });
    expect(s.player.x).toBe(combat.stageMinX);
    run(s, 400, { right: true });
    expect(s.opponent.x - s.player.x).toBeGreaterThanOrEqual(combat.bodyWidth);
    expect(s.opponent.x).toBeLessThanOrEqual(combat.stageMaxX);
  });
});

describe('attack, block, dodge', () => {
  it('damages once per swing and charges both meters', () => {
    const s = close();
    step(s, { player: { attack: true }, opponent: {} }, std, combat);
    const events = run(s, 40);
    expect(hits(events)).toHaveLength(1);
    expect(s.opponent.hp).toBe(std.maxHp - combat.attack.damage);
    expect(s.player.energy).toBe(combat.energy.onHit);
    expect(s.opponent.energy).toBe(combat.energy.onHurt);
    expect(s.player.action).toBe('idle');
    expect(s.opponent.action).toBe('idle');
  });

  it('misses out of range', () => {
    const s = close();
    s.opponent.x = s.player.x + combat.attack.range + 20;
    step(s, { player: { attack: true }, opponent: {} }, std, combat);
    expect(hits(run(s, 40))).toHaveLength(0);
  });

  it('block reduces damage', () => {
    const s = close();
    step(s, { player: { attack: true }, opponent: { block: true } }, std, combat);
    run(s, 40, {}, { block: true });
    expect(s.opponent.hp).toBe(std.maxHp - Math.round(combat.attack.damage * combat.block.damageFactor));
  });

  it('dodge avoids damage and has a cooldown', () => {
    const s = close();
    step(s, { player: { attack: true }, opponent: {} }, std, combat);
    run(s, combat.attack.startup - 2);
    step(s, { player: {}, opponent: { dodge: true, left: true } }, std, combat);
    run(s, 40);
    expect(s.opponent.hp).toBe(std.maxHp);
    step(s, { player: {}, opponent: { dodge: true } }, std, combat);
    expect(s.opponent.action).not.toBe('dodge');
  });

  it('simultaneous attacks trade', () => {
    const s = close();
    step(s, { player: { attack: true }, opponent: { attack: true } }, std, combat);
    run(s, 40);
    expect(s.player.hp).toBe(s.opponent.hp);
    expect(s.player.hp).toBeLessThan(std.maxHp);
  });
});

describe('ultimate', () => {
  function ready() {
    const s = close();
    s.player.energy = combat.energy.max;
    return s;
  }

  it('needs a full meter', () => {
    const s = close();
    expect(canUseUltimate(s, combat)).toBe(false);
    run(s, 1, { ultimate: true });
    expect(s.phase).toBe('fight');
  });

  it('freezes everything while the question is open', () => {
    const s = ready();
    step(s, { player: {}, opponent: { attack: true } }, std, combat);
    step(s, { player: { ultimate: true }, opponent: {} }, std, combat);
    expect(s.phase).toBe('challenge');
    const before = structuredClone({ p: s.player, o: s.opponent, t: s.combatTicks });
    run(s, 60 * TICKS_PER_SECOND, { attack: true }, { attack: true });
    expect({ p: s.player, o: s.opponent, t: s.combatTicks }).toEqual(before);
  });

  it.each([1, 0.8, 0.5])('hits with power %s, then resumes from a safe countdown', (power) => {
    const s = ready();
    run(s, 1, { ultimate: true });
    resolveUltimate(s, power);
    run(s, combat.ultimate.duration);
    expect(s.opponent.hp).toBe(std.maxHp - Math.round(combat.ultimate.damage * power));
    expect(s.player.energy).toBe(0);
    expect(s.phase).toBe('countdown');
    expect(s.player.action).toBe('idle');
    expect(Math.abs(s.player.x - s.opponent.x)).toBeGreaterThan(combat.attack.range);
  });

  it('can finish the match', () => {
    const s = ready();
    s.opponent.hp = 5;
    run(s, 1, { ultimate: true });
    resolveUltimate(s, 0.5);
    run(s, combat.ultimate.duration);
    expect(s.winner).toBe('player');
    expect(s.opponent.action).toBe('ko');
  });
});

describe('match end', () => {
  it('declares a winner on knockout and then stops', () => {
    const s = close();
    s.opponent.hp = 1;
    step(s, { player: { attack: true }, opponent: {} }, std, combat);
    const events = run(s, 40);
    expect(events.filter((e) => e.type === 'matchOver')).toHaveLength(1);
    expect(s.winner).toBe('player');
    run(s, 60, {}, { attack: true });
    expect(s.player.hp).toBe(std.maxHp);
  });

  it('cannot last forever: sudden death, then a time limit', () => {
    const short: MatchRules = { ...std, suddenDeathSeconds: 1, timeLimitSeconds: 2 };
    const s = close(short);
    s.player.hp = 90;
    run(s, TICKS_PER_SECOND, {}, {}, short);
    expect(s.suddenDeath).toBe(true);
    run(s, TICKS_PER_SECOND, {}, {}, short);
    expect(s.winner).toBe('opponent');
  });

  it('a new match starts completely clean', () => {
    const fresh = createMatch(std, combat);
    const used = close();
    run(used, 200, { attack: true }, { attack: true });
    expect(createMatch(std, combat)).toEqual(fresh);
  });
});

describe('AI', () => {
  it.each(['easy', 'normal', 'hard'] as const)('%s AI beats a passive player within the time limit', (level) => {
    for (let seed = 1; seed <= 5; seed++) {
      const think = createAi(() => ai[level], combat, createRng(seed));
      const s = createMatch(std, combat);
      for (let i = 0; i < 200 * TICKS_PER_SECOND && s.phase !== 'over'; i++) {
        step(s, { player: {}, opponent: think(s) }, std, combat);
      }
      expect(s.winner).toBe('opponent');
    }
  });
});
