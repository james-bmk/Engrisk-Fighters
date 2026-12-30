import { describe, expect, it } from 'vitest';
import ai from '../../content/ai.json';
import bossList from '../../content/bosses.json';
import combat from '../../content/combat.json';
import rules from '../../content/match-rules.json';
import { createBossAi, createRng } from '../../src/core/ai/ai';
import { canPress, canUseUltimate, createMatch, gapBetween, resolveUltimate, step, TICKS_PER_SECOND, type MatchSetup } from '../../src/core/combat/engine';
import type { BossConfig, BossIntent, CombatEvent, InputFrame, MatchRules, MatchState } from '../../src/core/combat/types';

const std: MatchRules = rules.standard;
const bosses = bossList as BossConfig[];
const setupFor = (id = 'volt', r = std): MatchSetup => ({ rules: r, config: combat, boss: bosses.find((b) => b.id === id)!, level: ai.normal });
const volt = setupFor('volt');
const grumble = setupFor('grumble');
const vesper = setupFor('vesper');

function run(state: MatchState, ticks: number, player: InputFrame = {}, opponent: BossIntent = {}, setup = volt) {
  const events: CombatEvent[] = [];
  for (let i = 0; i < ticks; i++) events.push(...step(state, { player, opponent }, setup));
  return events;
}

/** A match past the countdown, with the given free space between the fighters. */
function close(setup = volt, gap = 50): MatchState {
  const s = createMatch(setup);
  run(s, combat.countdownTicks, {}, {}, setup);
  s.player.x = 400;
  s.opponent.x = 400 + setup.boss.width / 2 + gap;
  s.opponent.rest = 0;
  return s;
}

const hits = (events: CombatEvent[], target: 'player' | 'opponent') => events.filter((e) => e.type === 'hit' && e.target === target);
const has = (events: CombatEvent[], type: CombatEvent['type']) => events.some((e) => e.type === type);
/** Runs until the boss swings, and returns everything that happened. */
function windUp(s: MatchState, move: string, setup: MatchSetup, player: InputFrame = {}) {
  const events = run(s, 1, player, { move }, setup);
  while (s.opponent.action === 'windup') events.push(...run(s, 1, player, {}, setup));
  return events;
}

describe('movement', () => {
  it('ignores input during the countdown', () => {
    const s = createMatch(volt);
    const x = s.player.x;
    run(s, 10, { right: true });
    expect(s.player.x).toBe(x);
  });

  it('keeps fighters on the stage and apart', () => {
    const s = close();
    run(s, 400, { left: true });
    expect(s.player.x).toBe(combat.stageMinX);
    run(s, 400, { right: true });
    expect(Math.abs(s.opponent.x - s.player.x)).toBeGreaterThanOrEqual((combat.bodyWidth + volt.boss.width) / 2 - combat.walkSpeed);
    expect(s.opponent.x).toBeLessThanOrEqual(combat.stageMaxX);
  });

  it('jumps, lands, and can jump over the boss', () => {
    const s = close();
    run(s, 1, { jump: true });
    let top = 0;
    for (let i = 0; i < 60 && s.player.action === 'jump'; i++) { run(s, 1, { right: true }); top = Math.max(top, s.player.y); }
    expect(top).toBeGreaterThan(100);
    expect([s.player.y, s.player.action === 'jump']).toEqual([0, false]);
    expect(s.player.x).toBeGreaterThan(s.opponent.x);
  });
});

describe('player attacks', () => {
  it('damages once per swing and fills the meter', () => {
    const s = close();
    const events = [...run(s, 1, { attack: true }), ...run(s, 40)];
    expect(hits(events, 'opponent')).toHaveLength(1);
    expect(s.opponent.hp).toBeLessThan(s.opponent.maxHp);
    expect(s.player.energy).toBe(combat.energy.onHit);
    expect(s.player.action).toBe('idle');
  });

  it('misses out of range', () => {
    const s = close(volt, combat.moves.jab1.range + 20);
    expect(hits([...run(s, 1, { attack: true }), ...run(s, 40)], 'opponent')).toHaveLength(0);
  });

  it('three quick presses make a combo that ends in a kick', () => {
    const s = close();
    const events: CombatEvent[] = [];
    let presses = 0;
    for (let i = 0; i < 90; i++) {
      const attack = presses < 3 && canPress(s, combat);
      if (attack) presses += 1;
      events.push(...run(s, 1, { attack }));
    }
    expect(events.flatMap((e) => (e.type === 'swing' && e.side === 'player' ? [e.move] : []))).toEqual(['jab1', 'jab2', 'kick']);
    expect(hits(events, 'opponent').map((e) => e.type === 'hit' && e.combo)).toEqual([1, 2, 3]);
  });

  it('a guard stops punches but a power hit breaks it', () => {
    const s = close();
    run(s, 1, {}, { guard: true });
    const jab = [...run(s, 1, { attack: true }, { guard: true }), ...run(s, 30, {}, { guard: true })];
    expect(hits(jab, 'opponent')).toMatchObject([{ blocked: true }]);
    const heavy = [...run(s, 1, { heavy: true }, { guard: true }), ...run(s, 20, {}, { guard: true })];
    expect(has(heavy, 'guardBreak')).toBe(true);
    expect(s.opponent.action).toBe('hit');
  });

  it('a fireball reaches the boss from far away, then needs time', () => {
    const s = close(volt, 350);
    const events = [...run(s, 1, { fireball: true }), ...run(s, 70)];
    expect(hits(events, 'opponent')).toHaveLength(1);
    expect(s.player.fireballCooldown).toBeGreaterThan(0);
    expect(has(run(s, 40, { fireball: true }), 'spawn')).toBe(false);
  });

  it('a flying boss is out of reach of punches but not of jump kicks', () => {
    const high = () => { const s = close(vesper, 20); s.opponent.move = 'moonlight'; s.opponent.action = 'recover'; s.opponent.y = 120; return s; };
    const a = high();
    a.player.action = 'jab1';
    a.player.actionTick = combat.moves.jab1.startup;
    expect(hits(run(a, 1, {}, {}, vesper), 'opponent')).toHaveLength(0);
    const b = high();
    b.player.action = 'jump';
    b.player.y = 80;
    expect(hits([...run(b, 1, { attack: true }, {}, vesper), ...run(b, 10, {}, {}, vesper)], 'opponent')).toHaveLength(1);
  });

  it('an empty poise bar stuns the boss, who then takes more damage', () => {
    const s = close(grumble);
    const jabDamage = () => { const before = s.opponent.hp; run(s, 1, { attack: true }, {}, grumble); run(s, 25, {}, {}, grumble); return before - s.opponent.hp; };
    const normal = jabDamage();
    s.opponent.poise = 1;
    const events = [...run(s, 1, { attack: true }, {}, grumble), ...run(s, 25, {}, {}, grumble)];
    expect(has(events, 'stunned')).toBe(true);
    expect(jabDamage()).toBeGreaterThan(normal * 2);
    run(s, combat.boss.stunTicks, {}, {}, grumble);
    expect(s.opponent.action).not.toBe('stunned');
  });
});

describe('defence', () => {
  it('a boss always warns before it hits', () => {
    for (const boss of bosses) {
      for (const move of boss.moves) {
        const s = close(setupFor(boss.id), Math.max(move.minGap, 20));
        s.opponent.enraged = true;
        const events = windUp(s, move.id, { ...setupFor(boss.id), level: ai.hard });
        expect(events[0]).toEqual({ type: 'telegraph', move: move.id });
        expect(hits(events.slice(0, -1), 'player')).toHaveLength(0);
        // Even on Hard and enraged there is a third of a second to react.
        expect(s.opponent.windupTicks).toBeGreaterThanOrEqual(17);
      }
    }
  });

  it('block reduces a yellow attack', () => {
    const s = close(grumble);
    windUp(s, 'swing', grumble, { block: true });
    const events = run(s, 12, { block: true }, {}, grumble);
    expect(hits(events, 'player')).toMatchObject([{ blocked: true, damage: Math.round(17 * combat.block.damageFactor) }]);
  });

  it('a block pressed at the last moment is perfect: no damage and the boss staggers', () => {
    const s = close(grumble);
    windUp(s, 'swing', grumble);
    s.opponent.action = 'windup';
    s.opponent.actionTick = s.opponent.windupTicks - 2;
    s.player.hp = std.maxHp;
    s.player.action = 'idle';
    s.player.safeTicks = 0;
    const events = run(s, 6, { block: true }, {}, grumble);
    expect(has(events, 'parry')).toBe(true);
    expect(s.player.hp).toBe(std.maxHp);
    expect(s.opponent.action).toBe('hit');
  });

  it('a perfect block sends a rock back', () => {
    const s = close(grumble, 300);
    windUp(s, 'throw', grumble);
    while (!s.hazards.some((h) => Math.abs(h.x - s.player.x) < 60)) run(s, 1, {}, {}, grumble);
    const events = run(s, 90, { block: true }, {}, grumble);
    expect(events).toContainEqual({ type: 'parry', reflected: true });
    expect(hits(events, 'opponent')).toHaveLength(1);
    expect(s.player.hp).toBe(std.maxHp);
  });

  it('a red attack goes through a block, but a jump clears it', () => {
    const slam = (reply: InputFrame) => {
      const s = close(grumble, 160);
      windUp(s, 'slam', grumble);
      while (!s.hazards.some((h) => h.vx < 0 && h.x - s.player.x < 110)) run(s, 1, {}, {}, grumble);
      return hits(run(s, 40, reply, {}, grumble), 'player');
    };
    expect(slam({ block: true })).toMatchObject([{ blocked: false }]);
    expect(slam({ jump: true })).toHaveLength(0);
  });

  it('dodge avoids a dash and has a cooldown', () => {
    const s = close(volt, 150);
    windUp(s, 'dash', volt);
    while (gapBetween(s, volt.boss) > 70) run(s, 1);
    const events = [...run(s, 1, { dodge: true, right: true }), ...run(s, 20)];
    expect(hits(events, 'player')).toHaveLength(0);
    expect(s.player.hp).toBe(std.maxHp);
    run(s, 1, { dodge: true });
    expect(s.player.action).not.toBe('dodge');
  });

  it('falling attacks warn first and miss a player who moves away', () => {
    const s = close(volt, 200);
    windUp(s, 'thunder', volt);
    const stay = structuredClone(s);
    expect(hits(run(stay, 130), 'player').length).toBeGreaterThan(0);
    expect(hits(run(s, 130, { left: true }), 'player')).toHaveLength(0);
  });

  it('cannot be hit again straight after a hit', () => {
    const s = close(volt);
    windUp(s, 'flurry', volt);
    expect(hits(run(s, 40), 'player')).toHaveLength(1);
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
    run(s, 1, {}, { move: 'flurry' });
    run(s, 1, { ultimate: true });
    expect(s.phase).toBe('challenge');
    const before = structuredClone({ p: s.player, o: s.opponent, h: s.hazards, t: s.combatTicks });
    run(s, 60 * TICKS_PER_SECOND, { attack: true }, { move: 'flurry' });
    expect({ p: s.player, o: s.opponent, h: s.hazards, t: s.combatTicks }).toEqual(before);
  });

  it.each([1, 0.8, 0.5])('hits with power %s, then the fight goes straight on', (power) => {
    const s = ready();
    const places = [s.player.x, s.opponent.x];
    run(s, 1, { ultimate: true });
    resolveUltimate(s, power);
    run(s, combat.ultimate.duration);
    expect(s.opponent.hp).toBe(s.opponent.maxHp - Math.round(combat.ultimate.damage * power));
    expect(s.player.energy).toBe(0);
    expect(s.phase).toBe('fight');
    expect([s.player.x, s.opponent.x]).toEqual(places);
    expect([s.player.action, s.opponent.action, s.hazards.length]).toEqual(['idle', 'idle', 0]);
    expect(canPress(s, combat)).toBe(true);
    expect(s.opponent.rest).toBeGreaterThan(20);
  });

  it.each(['volt', 'grumble', 'vesper'])('%s throws it back when time ran out: half the damage to the player, none to the boss', (id) => {
    const setup = setupFor(id);
    const s = close(setup);
    s.player.energy = combat.energy.max;
    run(s, 1, { ultimate: true }, {}, setup);
    resolveUltimate(s, 0.5, true);
    const events = run(s, combat.ultimate.duration, {}, {}, setup);
    expect(events.map((e) => e.type)).toEqual(['ultimateReflected', 'ultimateBackfire']);
    expect([s.player.hp, s.opponent.hp]).toEqual([s.player.maxHp - combat.ultimate.damage / 2, s.opponent.maxHp]);
    expect([s.phase, s.player.action, s.opponent.action, s.player.energy]).toEqual(['fight', 'idle', 'idle', 0]);
    // The next one is a normal Ultimate again.
    s.player.energy = combat.energy.max;
    run(s, 1, { ultimate: true }, {}, setup);
    resolveUltimate(s, 1);
    run(s, combat.ultimate.duration, {}, {}, setup);
    expect(s.opponent.hp).toBe(s.opponent.maxHp - combat.ultimate.damage);
  });

  it('can knock the player out when it is thrown back', () => {
    const s = ready();
    s.player.hp = 20;
    run(s, 1, { ultimate: true });
    resolveUltimate(s, 0.5, true);
    run(s, combat.ultimate.duration);
    expect([s.player.hp, s.winner]).toEqual([0, 'opponent']);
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

describe('match', () => {
  it('the boss gets angry once, at half health', () => {
    const s = close();
    s.opponent.hp = s.opponent.maxHp / 2 + 1;
    const events = [...run(s, 1, { attack: true }), ...run(s, 100)];
    expect(events.filter((e) => e.type === 'enraged')).toHaveLength(1);
    expect(s.opponent.enraged).toBe(true);
    expect(has([...run(s, 1, { attack: true }), ...run(s, 40)], 'enraged')).toBe(false);
  });

  // EF-007: the Ultimate used to take a boss below the line without making it angry.
  describe.each(bosses.map((b) => b.id))('EF-007 %s gets angry below the line', (id) => {
    const setup = setupFor(id);
    const nearLine = () => {
      const s = close(setup);
      s.opponent.hp = Math.floor(s.opponent.maxHp * combat.boss.enrageAt) + 1;
      return s;
    };
    const angry = (events: CombatEvent[]) => events.filter((e) => e.type === 'enraged').length;

    it.each([1, 0.8, 0.5])('after an Ultimate at power %s, and stays angry in the next round', (power) => {
      const s = nearLine();
      s.player.energy = combat.energy.max;
      run(s, 1, { ultimate: true }, {}, setup);
      resolveUltimate(s, power);
      expect(angry(run(s, combat.ultimate.duration + combat.countdownTicks, {}, {}, setup))).toBe(1);
      expect([s.phase, s.opponent.enraged]).toEqual(['fight', true]);
      s.opponent.rest = 0; // skip the short pause before its first move
      const move = createBossAi(setup, createRng(1))(s).move;
      expect(setup.boss.moves.find((m) => m.id === move)?.enragedOnly).toBe(true);
    });

    it('after a punch, a power hit, a jump kick or a fireball', () => {
      for (const press of ['attack', 'heavy', 'fireball'] as const) {
        const s = nearLine();
        expect(angry([...run(s, 1, { [press]: true }, {}, setup), ...run(s, 60, {}, {}, setup)]), press).toBe(1);
      }
      const s = nearLine();
      Object.assign(s.player, { action: 'jump', y: 60 });
      expect(angry([...run(s, 1, { attack: true }, {}, setup), ...run(s, 30, {}, {}, setup)])).toBe(1);
    });

    it('after a reflected shot', () => {
      const s = nearLine();
      s.hazards.push({ id: 99, owner: 'player', kind: 'rock', x: s.opponent.x - 80, y: 70, vx: 8, damage: 13, unblockable: false, delay: 0, ttl: 60 });
      expect(angry(run(s, 20, {}, {}, setup))).toBe(1);
    });

    it('while stunned, without ending the stun early', () => {
      const s = nearLine();
      s.opponent.action = 'stunned';
      s.opponent.actionTick = 0;
      expect(angry([...run(s, 1, { attack: true }, {}, setup), ...run(s, 20, {}, {}, setup)])).toBe(1);
      expect(s.opponent.action).toBe('stunned');
    });

    it('but not above the line, and not when knocked out', () => {
      const ultimate = (hp: number) => {
        const s = close(setup);
        s.opponent.hp = hp;
        s.player.energy = combat.energy.max;
        run(s, 1, { ultimate: true }, {}, setup);
        resolveUltimate(s, 1);
        return angry(run(s, combat.ultimate.duration, {}, {}, setup));
      };
      expect(ultimate(setup.boss.hp)).toBe(0);
      expect(ultimate(10)).toBe(0);
    });
  });

  it('declares a winner on knockout and then stops', () => {
    const s = close();
    s.opponent.hp = 1;
    const events = [...run(s, 1, { attack: true }), ...run(s, 40)];
    expect(events.filter((e) => e.type === 'matchOver')).toHaveLength(1);
    expect(s.winner).toBe('player');
    run(s, 60, {}, { move: 'flurry' });
    expect(s.player.hp).toBe(std.maxHp);
  });

  it('cannot last forever: sudden death, then a time limit', () => {
    const short = setupFor('volt', { ...std, suddenDeathSeconds: 1, timeLimitSeconds: 2 });
    const s = close(short);
    s.player.hp = 90;
    run(s, TICKS_PER_SECOND, {}, {}, short);
    expect(s.suddenDeath).toBe(true);
    run(s, TICKS_PER_SECOND, {}, {}, short);
    expect(s.winner).toBe('opponent');
  });

  it('a new match starts completely clean', () => {
    const fresh = createMatch(volt);
    const used = close();
    run(used, 200, { attack: true }, { move: 'thunder' });
    expect(createMatch(volt)).toEqual(fresh);
  });
});

/** A player who only walks forward and presses J. */
function mash(s: MatchState, setup: MatchSetup): InputFrame {
  const toward = s.opponent.x > s.player.x ? 'right' : 'left';
  return gapBetween(s, setup.boss) > 60 ? { [toward]: true } : { attack: canPress(s, combat) };
}
function play(setup: MatchSetup, seed: number, player: (s: MatchState) => InputFrame) {
  const think = createBossAi(setup, createRng(seed));
  const s = createMatch(setup);
  const used = new Set<string>();
  for (let i = 0; i < 200 * TICKS_PER_SECOND && s.phase !== 'over'; i++) {
    for (const e of step(s, { player: player(s), opponent: think(s) }, setup)) if (e.type === 'telegraph') used.add(e.move);
  }
  return { s, used };
}

describe.each(bosses.map((b) => b.id))('boss AI: %s', (id) => {
  it.each(['easy', 'normal', 'hard'] as const)('beats a passive player on %s', (level) => {
    for (let seed = 1; seed <= 5; seed++) expect(play({ ...setupFor(id), level: ai[level] }, seed, () => ({})).s.winner).toBe('opponent');
  });

  it('uses every move it has', () => {
    const setup = setupFor(id);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      // One player who stays close and one who keeps away.
      for (const m of play(setup, seed, (s) => mash(s, setup)).used) seen.add(m);
      for (const m of play(setup, seed, () => ({ left: true })).used) seen.add(m);
    }
    expect([...seen].sort()).toEqual(setup.boss.moves.map((m) => m.id).sort());
  });

  it('on Hard, pressing only J is not enough', () => {
    const setup = { ...setupFor(id), level: ai.hard };
    let wins = 0;
    for (let seed = 1; seed <= 20; seed++) if (play(setup, seed, (s) => mash(s, setup)).s.winner === 'player') wins += 1;
    expect(wins).toBeLessThanOrEqual(5);
  });
});

describe('new skills', () => {
  it('Rising Flame reaches a flying boss that punches cannot, then needs to recharge', () => {
    const high = { ...vesper, boss: { ...vesper.boss, hover: combat.groundReach + 20 } };
    const s = close(high);
    expect(hits(run(s, 60, { attack: true }, {}, high), 'opponent')).toHaveLength(0);
    run(s, 60, {}, {}, high);
    expect(hits(run(s, 20, { rising: true }, {}, high), 'opponent')).toHaveLength(1);
    expect(s.player.cooldowns.rising).toBeGreaterThan(0);
  });

  it('Flame Dash goes through the boss, hits once and cannot be hit', () => {
    const rivet = setupFor('rivet');
    const s = close(rivet);
    s.hazards.push({ id: 9, owner: 'opponent', kind: 'wave', x: s.player.x + 40, y: 0, vx: -8, damage: 14, unblockable: true, delay: 0, ttl: 60 });
    const events = run(s, combat.rush.duration + 2, { rush: true }, {}, rivet);
    expect(hits(events, 'opponent')).toHaveLength(1);
    expect(hits(events, 'player')).toHaveLength(0);
    expect(s.player.x).toBeGreaterThan(s.opponent.x);
  });

  it('Fire Shield takes one hit of any kind, then is gone', () => {
    const s = close(grumble);
    run(s, combat.fireShield.castTicks + 2, { shield: true }, {}, grumble);
    const blow = () => s.hazards.push({ id: 9, owner: 'opponent', kind: 'wave', x: s.player.x, y: 0, vx: 0, damage: 14, unblockable: true, delay: 0, ttl: 60 });
    blow();
    expect(has(run(s, 2, {}, {}, grumble), 'shieldBroken')).toBe(true);
    expect(s.player.hp).toBe(s.player.maxHp);
    s.hazards = [];
    run(s, combat.safeAfterHit + 1, {}, {}, grumble);
    blow();
    run(s, 2, {}, {}, grumble);
    expect(s.player.hp).toBeLessThan(s.player.maxHp);
    expect(s.player.cooldowns.shield).toBeGreaterThan(0);
  });
});

describe('new boss tricks', () => {
  it('Nix strikes from behind, and the hit can be blocked', () => {
    const nix = setupFor('nix');
    const s = close(nix);
    s.opponent.enraged = true;
    const events = windUp(s, 'vanish', nix, { block: true });
    events.push(...run(s, 38, { block: true }, {}, nix));
    expect(has(events, 'blink')).toBe(true);
    expect(s.opponent.x).toBeLessThan(s.player.x);
    expect(s.player.hp).toBeGreaterThan(s.player.maxHp - 14);
  });

  it('Bramble heals while the flower is open, until it is hit', () => {
    const bramble = setupFor('bramble');
    const s = close(bramble);
    s.opponent.hp = 200;
    windUp(s, 'bloom', bramble);
    run(s, 40, {}, {}, bramble);
    expect(s.opponent.hp).toBeGreaterThanOrEqual(212);
    const events = run(s, 20, { attack: true }, {}, bramble);
    expect(has(events, 'interrupted')).toBe(true);
    const hp = s.opponent.hp;
    run(s, 40, {}, {}, bramble);
    expect(s.opponent.hp).toBeLessThanOrEqual(hp);
  });

  it('Rivet takes much more damage from behind than through the shield', () => {
    const rivet = setupFor('rivet');
    const punch = (back: boolean) => {
      const s = close(rivet, 20);
      if (back) s.opponent.facing = 1;
      const [hit] = hits(run(s, 20, { heavy: true }, {}, rivet), 'opponent');
      return (hit as { damage: number }).damage;
    };
    expect(punch(true)).toBeGreaterThan(punch(false) * 1.5);
  });
});
