import type { CombatConfig, CombatEvent, FighterState, InputFrame, MatchRules, MatchState, Side } from './types';

export const TICKS_PER_SECOND = 60;

const other = (side: Side): Side => (side === 'player' ? 'opponent' : 'player');
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function createFighter(x: number, facing: 1 | -1, hp: number): FighterState {
  return { x, facing, hp, energy: 0, action: 'idle', actionTick: 0, dodgeCooldown: 0, dodgeDir: -1, attackLanded: false };
}

export function createMatch(rules: MatchRules, config: CombatConfig): MatchState {
  return {
    phase: 'countdown',
    phaseTick: 0,
    combatTicks: 0,
    suddenDeath: false,
    winner: null,
    ultimatePower: 0,
    player: createFighter(config.stageMinX + 200, 1, rules.maxHp),
    opponent: createFighter(config.stageMaxX - 200, -1, rules.maxHp),
  };
}

export function canAct(f: FighterState): boolean {
  return f.action === 'idle' || f.action === 'walk' || f.action === 'block';
}

export function canUseUltimate(state: MatchState, config: CombatConfig): boolean {
  return state.phase === 'fight' && canAct(state.player) && state.player.energy >= config.energy.max;
}

function setAction(f: FighterState, action: FighterState['action']) {
  f.action = action;
  f.actionTick = 0;
}

function setPhase(state: MatchState, phase: MatchState['phase']) {
  state.phase = phase;
  state.phaseTick = 0;
}

/** Puts both fighters back in a safe, neutral stance after a pause. */
function resetToNeutral(state: MatchState, config: CombatConfig) {
  for (const f of [state.player, state.opponent]) {
    setAction(f, 'idle');
    f.attackLanded = false;
  }
  const dir = state.player.x <= state.opponent.x ? 1 : -1;
  const gap = config.attack.range + 80;
  const middle = clamp((state.player.x + state.opponent.x) / 2, config.stageMinX + gap / 2, config.stageMaxX - gap / 2);
  state.player.x = middle - (dir * gap) / 2;
  state.opponent.x = middle + (dir * gap) / 2;
  state.player.facing = dir;
  state.opponent.facing = dir === 1 ? -1 : 1;
}

/** Called once the Learning Challenge (if any) is finished. `power` is 0..1. */
export function resolveUltimate(state: MatchState, power: number) {
  if (state.phase !== 'challenge') return;
  state.ultimatePower = clamp(power, 0, 1);
  setPhase(state, 'ultimate');
  setAction(state.player, 'ultimate');
  setAction(state.opponent, 'idle');
}

function finish(state: MatchState, winner: Side | 'draw', events: CombatEvent[]) {
  state.winner = winner;
  setPhase(state, 'over');
  for (const side of ['player', 'opponent'] as const) {
    setAction(state[side], winner === side ? 'win' : winner === 'draw' ? 'idle' : 'ko');
  }
  events.push({ type: 'matchOver', winner });
}

function control(f: FighterState, foe: FighterState, input: InputFrame, side: Side, config: CombatConfig, events: CombatEvent[]) {
  if (!canAct(f)) return;
  f.facing = foe.x >= f.x ? 1 : -1;
  const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (input.dodge && f.dodgeCooldown === 0) {
    f.dodgeDir = move !== 0 ? (move as 1 | -1) : f.facing === 1 ? -1 : 1;
    f.dodgeCooldown = config.dodge.cooldown;
    setAction(f, 'dodge');
  } else if (input.attack) {
    f.attackLanded = false;
    setAction(f, 'attack');
    events.push({ type: 'swing', side });
  } else if (input.block) {
    if (f.action !== 'block') setAction(f, 'block');
  } else if (move !== 0) {
    f.x += move * config.walkSpeed;
    if (f.action !== 'walk') setAction(f, 'walk');
  } else if (f.action !== 'idle') {
    setAction(f, 'idle');
  }
}

function keepApart(state: MatchState, config: CombatConfig) {
  const { player: a, opponent: b } = state;
  for (const f of [a, b]) f.x = clamp(f.x, config.stageMinX, config.stageMaxX);
  if (a.action === 'dodge' || b.action === 'dodge') return;
  const overlap = config.bodyWidth - Math.abs(a.x - b.x);
  if (overlap <= 0) return;
  const [left, right] = a.x <= b.x ? [a, b] : [b, a];
  left.x = clamp(left.x - overlap / 2, config.stageMinX, config.stageMaxX);
  right.x = clamp(left.x + config.bodyWidth, config.stageMinX, config.stageMaxX);
  left.x = Math.min(left.x, right.x - config.bodyWidth);
}

interface Strike { target: Side; blocked: boolean }

function findStrike(state: MatchState, side: Side, config: CombatConfig, events: CombatEvent[]): Strike | null {
  const f = state[side];
  const foe = state[other(side)];
  const { startup, active, range } = config.attack;
  if (f.action !== 'attack' || f.attackLanded) return null;
  if (f.actionTick < startup || f.actionTick >= startup + active) return null;
  const distance = (foe.x - f.x) * f.facing;
  if (distance < 0 || distance > range) return null;
  if (foe.action === 'dodge' && foe.actionTick < config.dodge.invulnerable) {
    if (f.actionTick === startup) events.push({ type: 'dodged', target: other(side) });
    return null;
  }
  f.attackLanded = true;
  return { target: other(side), blocked: foe.action === 'block' && foe.facing !== f.facing };
}

function applyStrike(state: MatchState, strike: Strike, config: CombatConfig, events: CombatEvent[]) {
  const target = state[strike.target];
  const attacker = state[other(strike.target)];
  let damage = config.attack.damage;
  // In sudden death, blocking no longer reduces damage so a turtle cannot stall.
  if (state.suddenDeath) damage *= config.suddenDeathDamageFactor;
  else if (strike.blocked) damage *= config.block.damageFactor;
  damage = Math.max(1, Math.round(damage));
  const blocked = strike.blocked && !state.suddenDeath;
  target.hp = Math.max(0, target.hp - damage);
  const gain = (f: FighterState, n: number) => (f.energy = Math.min(config.energy.max, f.energy + n));
  if (blocked) {
    gain(target, config.energy.onBlock);
    target.x += attacker.facing * config.block.pushback;
  } else {
    gain(attacker, config.energy.onHit);
    gain(target, config.energy.onHurt);
    setAction(target, 'hit');
  }
  events.push({ type: 'hit', target: strike.target, damage, blocked });
}

function advance(f: FighterState, config: CombatConfig) {
  f.actionTick += 1;
  if (f.dodgeCooldown > 0) f.dodgeCooldown -= 1;
  if (f.action === 'dodge') {
    f.x += f.dodgeDir * config.dodge.speed;
    if (f.actionTick >= config.dodge.duration) setAction(f, 'idle');
  } else if (f.action === 'attack') {
    const { startup, active, recovery } = config.attack;
    if (f.actionTick >= startup + active + recovery) setAction(f, 'idle');
  } else if (f.action === 'hit' && f.actionTick >= config.hitStun) {
    setAction(f, 'idle');
  }
}

function checkKnockout(state: MatchState, events: CombatEvent[]) {
  const p = state.player.hp <= 0;
  const o = state.opponent.hp <= 0;
  if (p && o) finish(state, 'draw', events);
  else if (p) finish(state, 'opponent', events);
  else if (o) finish(state, 'player', events);
}

/** Advances the match by one fixed tick. Mutates `state` and returns what happened. */
export function step(
  state: MatchState,
  inputs: { player: InputFrame; opponent: InputFrame },
  rules: MatchRules,
  config: CombatConfig,
): CombatEvent[] {
  const events: CombatEvent[] = [];
  state.phaseTick += 1;

  if (state.phase === 'countdown') {
    if (state.phaseTick >= config.countdownTicks) setPhase(state, 'fight');
    return events;
  }
  if (state.phase === 'challenge') return events; // fully frozen while the learner reads
  if (state.phase === 'over') {
    state.player.actionTick += 1;
    state.opponent.actionTick += 1;
    return events;
  }
  if (state.phase === 'ultimate') {
    state.player.actionTick += 1;
    state.opponent.actionTick += 1;
    if (state.phaseTick === config.ultimate.impactAt) {
      const damage = Math.round(config.ultimate.damage * state.ultimatePower);
      state.opponent.hp = Math.max(0, state.opponent.hp - damage);
      setAction(state.opponent, 'hit');
      events.push({ type: 'ultimateHit', damage, power: state.ultimatePower });
    }
    if (state.phaseTick >= config.ultimate.duration) {
      checkKnockout(state, events);
      if (state.winner === null) {
        resetToNeutral(state, config);
        setPhase(state, 'countdown');
      }
    }
    return events;
  }

  // phase === 'fight'
  if (inputs.player.ultimate && canUseUltimate(state, config)) {
    state.player.energy = 0;
    setPhase(state, 'challenge');
    events.push({ type: 'ultimateRequested' });
    return events;
  }

  state.combatTicks += 1;
  if (!state.suddenDeath && rules.suddenDeathSeconds !== null && state.combatTicks >= rules.suddenDeathSeconds * TICKS_PER_SECOND) {
    state.suddenDeath = true;
    events.push({ type: 'suddenDeath' });
  }

  control(state.player, state.opponent, inputs.player, 'player', config, events);
  control(state.opponent, state.player, inputs.opponent, 'opponent', config, events);
  keepApart(state, config);

  // Find both strikes before applying either, so simultaneous attacks trade fairly.
  const strikes = [findStrike(state, 'player', config, events), findStrike(state, 'opponent', config, events)];
  advance(state.player, config);
  advance(state.opponent, config);
  for (const s of strikes) if (s) applyStrike(state, s, config, events);
  keepApart(state, config);
  checkKnockout(state, events);

  if (state.winner === null && rules.timeLimitSeconds !== null && state.combatTicks >= rules.timeLimitSeconds * TICKS_PER_SECOND) {
    const diff = state.player.hp - state.opponent.hp;
    finish(state, diff > 0 ? 'player' : diff < 0 ? 'opponent' : 'draw', events);
  }
  return events;
}
