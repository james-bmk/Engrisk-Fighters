import type {
  AiProfile, BossConfig, BossIntent, BossMove, BossState, CombatConfig, CombatEvent, Hazard, HazardKind,
  InputFrame, MatchRules, MatchState, PlayerMove, PlayerState,
} from './types';

export const TICKS_PER_SECOND = 60;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Everything about a match that does not change while it is played. */
export interface MatchSetup {
  rules: MatchRules;
  config: CombatConfig;
  boss: BossConfig;
  level: AiProfile;
}

export function createMatch({ rules, config, boss }: MatchSetup): MatchState {
  const bossHp = Math.round(boss.hp * rules.bossHpFactor);
  return {
    phase: 'countdown',
    phaseTick: 0,
    combatTicks: 0,
    suddenDeath: false,
    winner: null,
    ultimatePower: 0,
    ultimateReflected: false,
    player: {
      x: config.stageMinX + 200, y: 0, vy: 0, facing: 1, hp: rules.maxHp, maxHp: rules.maxHp, energy: 0,
      action: 'idle', actionTick: 0, dodgeCooldown: 0, dodgeDir: -1, fireballCooldown: 0, safeTicks: 0,
      cooldowns: { rising: 0, rush: 0, shield: 0 }, shieldTicks: 0,
      attackLanded: false, combo: 0, comboTicks: 0,
    },
    opponent: {
      x: config.stageMaxX - 200, y: boss.hover, facing: -1, turning: 0, hp: bossHp, maxHp: bossHp, action: 'idle', actionTick: 0,
      move: null, poise: boss.poise, enraged: false, landed: 0, rest: 30, windupTicks: 0,
    },
    hazards: [],
    nextHazard: 1,
  };
}

const NEXT_IN_CHAIN: Partial<Record<PlayerState['action'], PlayerMove>> = { jab1: 'jab2', jab2: 'kick' };
const isAttack = (action: string): action is PlayerMove => ['jab1', 'jab2', 'kick', 'heavy', 'air', 'rising'].includes(action);

export function canAct(p: PlayerState): boolean {
  return p.action === 'idle' || p.action === 'walk' || p.action === 'block';
}

/** After a punch has swung, the next attack may start early. That is a combo. */
function canChain(p: PlayerState, config: CombatConfig): boolean {
  if (p.action !== 'jab1' && p.action !== 'jab2') return false;
  const m = config.moves[p.action];
  return p.actionTick >= m.startup + m.active;
}

/** True when a buffered key press would do something now. */
export function canPress(state: MatchState, config: CombatConfig): boolean {
  const p = state.player;
  return state.phase === 'fight' && (canAct(p) || canChain(p, config) || p.action === 'jump');
}

export function canUseUltimate(state: MatchState, config: CombatConfig): boolean {
  return state.phase === 'fight' && canAct(state.player) && state.player.energy >= config.energy.max;
}

/** Free floor between the player and the edge of the boss's body. */
export function gapBetween(state: MatchState, boss: BossConfig): number {
  return Math.abs(state.player.x - state.opponent.x) - boss.width / 2;
}

export const currentMove = (state: MatchState, boss: BossConfig): BossMove | null =>
  boss.moves.find((m) => m.id === state.opponent.move) ?? null;

function act<T extends PlayerState | BossState>(f: T, action: T['action']) {
  f.action = action;
  f.actionTick = 0;
}

function setPhase(state: MatchState, phase: MatchState['phase']) {
  state.phase = phase;
  state.phaseTick = 0;
}

/** After the Ultimate the fight goes straight on: same places, free to move, a short breath before the boss acts. */
function carryOn(state: MatchState, { boss }: MatchSetup) {
  const { player, opponent } = state;
  act(player, 'idle');
  act(opponent, 'idle');
  Object.assign(player, { y: 0, vy: 0, attackLanded: false });
  Object.assign(opponent, { y: boss.hover, move: null, landed: 0, rest: 40 });
  state.hazards = [];
  setPhase(state, 'fight');
}

/** Called once the Learning Challenge (if any) is finished. `power` is 0..1. */
export function resolveUltimate(state: MatchState, power: number, reflected = false) {
  if (state.phase !== 'challenge') return;
  state.ultimatePower = clamp(power, 0, 1);
  state.ultimateReflected = reflected;
  setPhase(state, 'ultimate');
  act(state.player, 'ultimate');
  act(state.opponent, reflected ? 'guard' : 'idle');
  state.opponent.move = null;
  state.hazards = [];
  state.player.facing = state.opponent.x >= state.player.x ? 1 : -1;
  state.opponent.facing = state.player.facing === 1 ? -1 : 1;
}

function finish(state: MatchState, winner: MatchState['winner'], events: CombatEvent[]) {
  state.winner = winner;
  setPhase(state, 'over');
  state.hazards = [];
  act(state.player, winner === 'player' ? 'win' : winner === 'draw' ? 'idle' : 'ko');
  act(state.opponent, winner === 'opponent' ? 'win' : winner === 'draw' ? 'idle' : 'ko');
  state.player.y = 0;
  events.push({ type: 'matchOver', winner: winner! });
}

const gain = (p: PlayerState, n: number, config: CombatConfig) => (p.energy = Math.min(config.energy.max, p.energy + n));

/* The player. */

function startMove(p: PlayerState, move: PlayerMove, events: CombatEvent[]) {
  p.attackLanded = false;
  act(p, move);
  events.push({ type: 'swing', side: 'player', move });
}

function controlPlayer(state: MatchState, input: InputFrame, config: CombatConfig, events: CombatEvent[]) {
  const p = state.player;
  const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (p.action === 'jump' || p.action === 'air') {
    p.x += move * config.jump.airSpeed;
    if (p.action === 'jump' && (input.attack || input.heavy)) startMove(p, 'air', events);
    return;
  }
  const chaining = canChain(p, config);
  if (!canAct(p) && !chaining) return;
  p.facing = state.opponent.x >= p.x ? 1 : -1;
  if (input.dodge && p.dodgeCooldown === 0) {
    p.dodgeDir = move !== 0 ? (move as 1 | -1) : p.facing === 1 ? -1 : 1;
    p.dodgeCooldown = config.dodge.cooldown;
    act(p, 'dodge');
  } else if (input.jump) {
    p.vy = config.jump.velocity;
    act(p, 'jump');
    events.push({ type: 'jump' });
  } else if (input.fireball && p.fireballCooldown === 0) {
    p.fireballCooldown = config.fireball.cooldown;
    act(p, 'fireball');
  } else if (input.shield && p.cooldowns.shield === 0) {
    p.cooldowns.shield = config.fireShield.cooldown;
    p.shieldTicks = config.fireShield.lasts;
    act(p, 'shield');
    events.push({ type: 'shieldUp' });
  } else if (input.rush && p.cooldowns.rush === 0) {
    p.cooldowns.rush = config.rush.cooldown;
    if (move !== 0) p.facing = move as 1 | -1;
    p.attackLanded = false;
    act(p, 'rush');
    events.push({ type: 'swing', side: 'player', move: 'rush' });
  } else if (input.rising && p.cooldowns.rising === 0) {
    p.cooldowns.rising = config.rising.cooldown;
    startMove(p, 'rising', events);
  } else if (input.heavy) startMove(p, 'heavy', events);
  else if (input.attack) startMove(p, (chaining && NEXT_IN_CHAIN[p.action]) || 'jab1', events);
  else if (chaining) return;
  else if (input.block) {
    if (p.action !== 'block') act(p, 'block');
  } else if (move !== 0) {
    p.x += move * config.walkSpeed;
    if (p.action !== 'walk') act(p, 'walk');
  } else if (p.action !== 'idle') act(p, 'idle');
}

function advancePlayer(state: MatchState, config: CombatConfig, events: CombatEvent[]) {
  const p = state.player;
  p.actionTick += 1;
  if (p.dodgeCooldown > 0) p.dodgeCooldown -= 1;
  if (p.fireballCooldown > 0) p.fireballCooldown -= 1;
  if (p.safeTicks > 0) p.safeTicks -= 1;
  if (p.shieldTicks > 0) p.shieldTicks -= 1;
  for (const k of ['rising', 'rush', 'shield'] as const) if (p.cooldowns[k] > 0) p.cooldowns[k] -= 1;
  if (p.comboTicks > 0 && --p.comboTicks === 0) p.combo = 0;
  if (p.y > 0 || p.vy > 0) {
    p.y = Math.max(0, p.y + p.vy);
    p.vy -= config.jump.gravity;
    if (p.y === 0) {
      p.vy = 0;
      if (p.action === 'jump' || p.action === 'air') act(p, 'idle');
    }
  }
  if (p.action === 'dodge') {
    p.x += p.dodgeDir * config.dodge.speed;
    if (p.actionTick >= config.dodge.duration) act(p, 'idle');
  } else if (p.action === 'rush') {
    p.x += p.facing * config.rush.speed;
    if (p.actionTick >= config.rush.duration) act(p, 'idle');
  } else if (p.action === 'shield') {
    if (p.actionTick >= config.fireShield.castTicks) act(p, 'idle');
  } else if (p.action === 'fireball') {
    if (p.actionTick === config.fireball.castAt) {
      const { damage, speed } = config.fireball;
      addHazard(state, { owner: 'player', kind: 'fireball', x: p.x + p.facing * 50, y: 80, vx: p.facing * speed, damage, unblockable: false, delay: 0, ttl: 150 }, events);
    }
    if (p.actionTick >= config.fireball.duration) act(p, 'idle');
  } else if (isAttack(p.action) && p.action !== 'air') {
    const { startup, active, recovery } = config.moves[p.action];
    if (p.actionTick >= startup + active + recovery) act(p, 'idle');
  } else if (p.action === 'hit' && p.actionTick >= config.hitStun && p.y === 0) act(p, 'idle');
}

/* Damage. */

function damageBoss(state: MatchState, hit: { damage: number; poise: number; push: number; heavy: boolean; from: number }, setup: MatchSetup, events: CombatEvent[]) {
  const { config, boss } = setup;
  const b = state.opponent;
  const p = state.player;
  const stunned = b.action === 'stunned';
  const guarded = b.action === 'guard';
  // Right after its own attack the boss is open. That is the moment to hit back.
  const open = b.action === 'recover' || b.action === 'hit';
  const shielded = boss.frontArmour !== undefined && !stunned && !open && hit.from === -b.facing;
  let factor = stunned ? config.boss.stunDamageFactor : open ? 1 : shielded ? boss.frontArmour! : boss.armour;
  if (shielded) events.push({ type: 'armoured' });
  if (guarded && !hit.heavy) factor *= config.boss.guardDamageFactor;
  if (state.suddenDeath) factor *= config.suddenDeathDamageFactor;
  const damage = Math.max(1, Math.round(hit.damage * factor));
  b.hp = Math.max(0, b.hp - damage);
  p.combo += 1;
  p.comboTicks = config.comboWindow;
  gain(p, hit.heavy ? config.energy.onHeavy : config.energy.onHit, config);
  const blocked = guarded && !hit.heavy;
  events.push({ type: 'hit', target: 'opponent', damage, blocked, heavy: hit.heavy, combo: p.combo });
  // Punching without a break provokes the boss into attacking sooner.
  b.rest = blocked ? 0 : Math.max(0, b.rest - config.boss.provokedTicks);
  if (blocked) return checkRage(state, config, events);
  if (b.action === 'strike' && currentMove(state, boss)?.heal) {
    events.push({ type: 'interrupted' });
    hurtPoise(state, config.block.parryPoise, setup, events, true);
    return checkRage(state, config, events);
  }
  // Bosses are heavy: only a stunned one is pushed back by every hit.
  b.x += hit.from * (stunned ? hit.push : hit.push * 0.3);
  if (guarded) {
    events.push({ type: 'guardBreak' });
    hurtPoise(state, boss.poise * 0.5, setup, events, true);
  } else if (!stunned && b.action !== 'enrage') hurtPoise(state, hit.poise * (open ? 1.5 : 1), setup, events);
  checkRage(state, config, events);
}

/** `stagger` interrupts the boss: a broken guard or a perfect block. */
function hurtPoise(state: MatchState, amount: number, { boss }: MatchSetup, events: CombatEvent[], stagger = false) {
  const b = state.opponent;
  b.poise = Math.max(0, b.poise - amount);
  if (b.poise > 0) {
    if (stagger) {
      b.move = null;
      act(b, 'hit');
    }
    return;
  }
  b.poise = boss.poise;
  b.move = null;
  act(b, 'stunned');
  events.push({ type: 'stunned' });
}

/** Call after anything that lowers the boss's health. It happens once per match. */
function checkRage(state: MatchState, config: CombatConfig, events: CombatEvent[]) {
  const b = state.opponent;
  if (b.enraged || b.hp <= 0 || b.hp > b.maxHp * config.boss.enrageAt) return;
  b.enraged = true;
  events.push({ type: 'enraged' });
  // A stun runs its course, and the Ultimate keeps its own animation.
  if (state.phase !== 'fight' || b.action === 'stunned') return;
  b.move = null;
  act(b, 'enrage');
}

interface Blow { damage: number; unblockable: boolean; from: number; hazard?: Hazard }

/** Returns true when the blow is used up, whether or not it hurt. */
function strikePlayer(state: MatchState, blow: Blow, setup: MatchSetup, events: CombatEvent[]): boolean {
  const { config, level } = setup;
  const p = state.player;
  if ((p.action === 'dodge' && p.actionTick < config.dodge.invulnerable) || (p.action === 'rush' && p.actionTick < config.rush.invulnerable)) {
    events.push({ type: 'dodged', target: 'player' });
    return true;
  }
  if (p.safeTicks > 0) return false;
  if (p.shieldTicks > 0) {
    p.shieldTicks = 0;
    p.safeTicks = config.safeAfterHit;
    events.push({ type: 'shieldBroken' });
    return true;
  }
  let damage = blow.damage * level.damageFactor * (state.suddenDeath ? config.suddenDeathDamageFactor : 1);
  const facingIt = p.facing === (blow.from === 1 ? -1 : 1);
  const blocked = p.action === 'block' && facingIt && !blow.unblockable;
  if (blocked && p.actionTick < config.block.parryWindow) {
    gain(p, config.energy.onParry, config);
    events.push({ type: 'parry', reflected: Boolean(blow.hazard) });
    if (blow.hazard) {
      Object.assign(blow.hazard, { owner: 'player', vx: -blow.hazard.vx * 1.6, ttl: 150 });
      return false;
    }
    hurtPoise(state, config.block.parryPoise, setup, events, true);
    return true;
  }
  if (blocked) damage *= config.block.damageFactor;
  damage = Math.max(1, Math.round(damage));
  p.hp = Math.max(0, p.hp - damage);
  if (blocked) {
    gain(p, config.energy.onBlock, config);
    p.x += blow.from * config.block.pushback;
  } else {
    gain(p, config.energy.onHurt, config);
    p.x += blow.from * 26;
    p.combo = 0;
    p.comboTicks = 0;
    p.safeTicks = config.safeAfterHit;
    act(p, 'hit');
  }
  events.push({ type: 'hit', target: 'player', damage, blocked, heavy: blow.damage >= 14, combo: 0 });
  return true;
}

function playerStrike(state: MatchState, setup: MatchSetup, events: CombatEvent[]) {
  const { config, boss } = setup;
  const p = state.player;
  const b = state.opponent;
  if (p.action === 'rush' && !p.attackLanded && Math.abs(b.x - p.x) <= boss.width / 2 + config.rush.reach && b.y <= config.groundReach) {
    p.attackLanded = true;
    // The dash goes through a front shield, so it always counts as a hit in the back.
    damageBoss(state, { damage: config.rush.damage, poise: config.rush.poise, push: 0, heavy: false, from: b.facing }, setup, events);
    return;
  }
  if (!isAttack(p.action) || p.attackLanded) return;
  const m = config.moves[p.action];
  if (p.actionTick < m.startup || p.actionTick >= m.startup + m.active) return;
  if (gapBetween(state, boss) > m.range) return;
  // Someone standing inside the boss still hits it; otherwise they must face it.
  if ((b.x - p.x) * p.facing < -boss.width / 2) return;
  if (p.action !== 'air' && p.action !== 'rising' && b.y > config.groundReach) return;
  p.attackLanded = true;
  damageBoss(state, { ...m, heavy: p.action === 'heavy' || p.action === 'rising', from: p.facing }, setup, events);
}

/* The boss. */

function controlBoss(state: MatchState, intent: BossIntent, { config, boss, level }: MatchSetup, events: CombatEvent[]) {
  const b = state.opponent;
  if (b.action !== 'idle' && b.action !== 'walk' && b.action !== 'guard') return;
  const side = state.player.x >= b.x ? 1 : -1;
  if (side === b.facing) b.turning = 0;
  else if (++b.turning <= (boss.turnTicks ?? 0)) {
    if (b.action !== 'idle') act(b, 'idle');
    return;
  } else {
    b.facing = side;
    b.turning = 0;
  }
  const move = b.rest === 0 ? boss.moves.find((m) => m.id === intent.move) : undefined;
  if (move) {
    b.move = move.id;
    b.landed = 0;
    b.windupTicks = Math.round(move.windup * level.windupFactor * (b.enraged ? config.boss.enrageSpeed : 1));
    act(b, 'windup');
    events.push({ type: 'telegraph', move: move.id });
  } else if (intent.guard) {
    if (b.action !== 'guard') act(b, 'guard');
  } else if (intent.walk) {
    b.x += intent.walk * boss.walkSpeed * (b.enraged ? 1.25 : 1);
    if (b.action !== 'walk') act(b, 'walk');
  } else if (b.action !== 'idle') act(b, 'idle');
}

const FALLING: HazardKind[] = ['bolt', 'boulder', 'moonbeam', 'icicle', 'root', 'bomb'];
export const isFalling = (kind: HazardKind) => FALLING.includes(kind);
/** How long a falling hazard hurts after it lands, and how wide it is. */
const LANDED_TICKS = 10;
export const FALL_RADIUS = 46;

function addHazard(state: MatchState, h: Omit<Hazard, 'id'>, events: CombatEvent[]) {
  state.hazards.push({ id: state.nextHazard++, ...h });
  events.push({ type: 'spawn', kind: h.kind });
}

function bossStrike(state: MatchState, setup: MatchSetup, events: CombatEvent[]) {
  const { boss, config } = setup;
  const b = state.opponent;
  const move = currentMove(state, boss);
  if (b.action !== 'strike' || !move) return;
  const t = b.actionTick;
  if (move.lunge) b.x += b.facing * move.lunge;
  if (move.blink && t === 1) {
    const p = state.player;
    const from = b.x;
    const away = boss.width / 2 + 60;
    const behind = p.x - p.facing * away;
    // With a wall behind the player there is no room, so it is the other side.
    b.x = behind < config.stageMinX || behind > config.stageMaxX ? p.x + p.facing * away : behind;
    b.facing = p.x >= b.x ? 1 : -1;
    events.push({ type: 'blink', from, to: b.x });
  }
  if (move.heal && t % 10 === 0 && b.hp < b.maxHp) {
    const amount = Math.min(move.heal, b.maxHp - b.hp);
    b.hp += amount;
    events.push({ type: 'healed', amount });
  }
  for (const s of move.spawn ?? []) {
    if (s.at !== t) continue;
    const base = { owner: 'opponent' as const, kind: s.kind, damage: move.damage, unblockable: move.unblockable };
    if (isFalling(s.kind)) {
      const x = clamp(state.player.x + (s.offset ?? 0), config.stageMinX, config.stageMaxX);
      addHazard(state, { ...base, x, y: 0, vx: 0, delay: s.delay ?? 40, ttl: LANDED_TICKS }, events);
    } else {
      for (const dir of s.both ? [b.facing, -b.facing] : [b.facing]) {
        addHazard(state, { ...base, x: b.x + dir * (boss.width / 2), y: s.y ?? 70, vx: dir * (s.speed ?? 6), delay: 0, ttl: 200 }, events);
      }
    }
  }
  if (move.range === undefined) return;
  const starts = move.hits ?? [0];
  const n = starts.filter((s) => s <= t).length;
  if (n <= b.landed) return;
  const p = state.player;
  if (gapBetween(state, boss) > move.range || p.y > (move.height ?? 90)) return;
  if ((p.x - b.x) * b.facing < -boss.width / 2) return;
  const blow = { damage: move.damage, unblockable: move.unblockable, from: b.facing };
  if (strikePlayer(state, blow, setup, events)) b.landed = n;
}

function advanceBoss(state: MatchState, setup: MatchSetup, events: CombatEvent[]) {
  const { boss, config, level } = setup;
  const b = state.opponent;
  const move = currentMove(state, boss);
  b.actionTick += 1;
  if (b.rest > 0) b.rest -= 1;
  // Hovering: up for a high move, down to the floor when stunned.
  const goal = b.action === 'stunned' ? 0 : move?.rise && b.action !== 'recover' ? move.rise : move?.lunge && b.action === 'strike' ? 0 : boss.hover;
  b.y += clamp(goal - b.y, -7, 7);
  if (b.action === 'windup' && b.actionTick >= b.windupTicks) {
    act(b, 'strike');
    events.push({ type: 'swing', side: 'opponent', move: b.move! });
  } else if (b.action === 'strike' && move && b.actionTick >= move.active) act(b, 'recover');
  else if (b.action === 'recover' && move && b.actionTick >= move.recovery) {
    b.move = null;
    b.rest = Math.round(level.rest * (b.enraged ? config.boss.enrageSpeed : 1));
    act(b, 'idle');
  } else if (b.action === 'stunned' && b.actionTick >= config.boss.stunTicks) {
    b.rest = 20;
    act(b, 'idle');
  } else if (b.action === 'hit' && b.actionTick >= config.boss.staggerTicks) act(b, 'idle');
  else if (b.action === 'enrage' && b.actionTick >= config.boss.enrageTicks) {
    b.rest = 10;
    act(b, 'idle');
  }
}

function advanceHazards(state: MatchState, setup: MatchSetup, events: CombatEvent[]) {
  const { config, boss } = setup;
  const p = state.player;
  const b = state.opponent;
  const kept: Hazard[] = [];
  for (const h of state.hazards) {
    if (h.delay > 0) {
      h.delay -= 1;
      if (h.delay === 0) events.push({ type: 'land', kind: h.kind, x: h.x });
      kept.push(h);
      continue;
    }
    h.x += h.vx;
    h.ttl -= 1;
    let used = h.ttl <= 0 || h.x < config.stageMinX - 100 || h.x > config.stageMaxX + 100;
    if (!used && h.owner === 'player') {
      if (Math.abs(h.x - b.x) <= boss.width / 2 + 14) {
        damageBoss(state, { damage: h.kind === 'fireball' ? h.damage : h.damage * 1.5, poise: config.fireball.poise, push: 10, heavy: false, from: Math.sign(h.vx) }, setup, events);
        used = true;
      }
    } else if (!used) {
      const near = Math.abs(h.x - p.x) <= (isFalling(h.kind) ? FALL_RADIUS : 34);
      const high = h.kind === 'wave' ? p.y <= 36 : isFalling(h.kind) || (p.y < h.y + 20 && p.y + 130 > h.y);
      const from = h.vx ? Math.sign(h.vx) : p.x >= h.x ? 1 : -1;
      if (near && high) used = strikePlayer(state, { damage: h.damage, unblockable: h.unblockable, from, hazard: h.vx ? h : undefined }, setup, events);
    }
    if (!used) kept.push(h);
  }
  state.hazards = kept;
}

function keepOnStage(state: MatchState, { config, boss }: MatchSetup) {
  const { player: p, opponent: b } = state;
  p.x = clamp(p.x, config.stageMinX, config.stageMaxX);
  b.x = clamp(b.x, config.stageMinX, config.stageMaxX);
  // Jumping over, rolling through and dashing past are all allowed.
  if (p.action === 'dodge' || p.action === 'rush' || p.y > config.jump.clearHeight || (b.action === 'strike' && b.move !== null)) return;
  const need = (config.bodyWidth + boss.width) / 2;
  const overlap = need - Math.abs(p.x - b.x);
  if (overlap <= 0) return;
  const side = p.x <= b.x ? -1 : 1;
  p.x = clamp(p.x + side * Math.min(overlap, 12), config.stageMinX, config.stageMaxX);
  // Against a wall the boss gives way instead.
  if (p.x === config.stageMinX || p.x === config.stageMaxX) b.x = clamp(b.x - side * Math.min(overlap, 6), config.stageMinX, config.stageMaxX);
}

function checkKnockout(state: MatchState, events: CombatEvent[]) {
  const p = state.player.hp <= 0;
  const o = state.opponent.hp <= 0;
  if (p && o) finish(state, 'draw', events);
  else if (p) finish(state, 'opponent', events);
  else if (o) finish(state, 'player', events);
}

/** Advances the match by one fixed tick. Mutates `state` and returns what happened. */
export function step(state: MatchState, inputs: { player: InputFrame; opponent: BossIntent }, setup: MatchSetup): CombatEvent[] {
  const { config, rules } = setup;
  const events: CombatEvent[] = [];
  state.phaseTick += 1;

  if (state.phase === 'countdown') {
    state.player.actionTick += 1;
    state.opponent.actionTick += 1;
    if (state.phaseTick >= config.countdownTicks) setPhase(state, 'fight');
    return events;
  }
  if (state.phase === 'challenge') return events; // fully frozen while the learner reads
  if (state.phase === 'over') {
    state.player.actionTick += 1;
    state.opponent.actionTick += 1;
    state.opponent.y = Math.max(0, state.opponent.y - (state.winner === 'player' ? 5 : 0));
    return events;
  }
  if (state.phase === 'ultimate') {
    state.player.actionTick += 1;
    state.opponent.actionTick += 1;
    state.player.y = 0;
    const damage = Math.round(config.ultimate.damage * state.ultimatePower);
    if (state.ultimateReflected) {
      if (state.phaseTick === config.ultimate.impactAt) events.push({ type: 'ultimateReflected' });
      if (state.phaseTick === config.ultimate.impactAt + config.ultimate.returnTicks) {
        state.player.hp = Math.max(0, state.player.hp - damage);
        act(state.player, 'hit');
        events.push({ type: 'ultimateBackfire', damage });
      }
    } else if (state.phaseTick === config.ultimate.impactAt) {
      state.opponent.hp = Math.max(0, state.opponent.hp - damage);
      act(state.opponent, 'hit');
      events.push({ type: 'ultimateHit', damage, power: state.ultimatePower });
      checkRage(state, config, events);
    }
    if (state.phaseTick >= config.ultimate.duration) {
      checkKnockout(state, events);
      if (state.winner === null) carryOn(state, setup);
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

  controlPlayer(state, inputs.player, config, events);
  controlBoss(state, inputs.opponent, setup, events);
  keepOnStage(state, setup);
  // The boss resolves first: a swing that is interrupted does not land.
  bossStrike(state, setup, events);
  playerStrike(state, setup, events);
  advancePlayer(state, config, events);
  advanceBoss(state, setup, events);
  advanceHazards(state, setup, events);
  keepOnStage(state, setup);
  checkKnockout(state, events);

  if (state.winner === null && rules.timeLimitSeconds !== null && state.combatTicks >= rules.timeLimitSeconds * TICKS_PER_SECOND) {
    const diff = state.player.hp / state.player.maxHp - state.opponent.hp / state.opponent.maxHp;
    finish(state, diff > 0 ? 'player' : diff < 0 ? 'opponent' : 'draw', events);
  }
  return events;
}
