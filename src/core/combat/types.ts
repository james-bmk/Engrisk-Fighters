/** Pure combat types. Nothing in core/ may import Phaser, the DOM or a database. */
export type Side = 'player' | 'opponent';

export type PlayerAction =
  | 'idle' | 'walk' | 'jump' | 'jab1' | 'jab2' | 'kick' | 'heavy' | 'air' | 'fireball'
  | 'rising' | 'rush' | 'shield'
  | 'block' | 'dodge' | 'hit' | 'ultimate' | 'ko' | 'win';

export type BossAction =
  | 'idle' | 'walk' | 'guard' | 'windup' | 'strike' | 'recover' | 'stunned' | 'enrage' | 'hit' | 'ko' | 'win';

export type PlayerMove = 'jab1' | 'jab2' | 'kick' | 'heavy' | 'air' | 'rising';
/** Skills on their own cooldown, besides the fireball. */
export type Skill = 'rising' | 'rush' | 'shield';

/** `left`, `right` and `block` are held; the rest are one-shot presses. */
export interface InputFrame {
  left?: boolean;
  right?: boolean;
  block?: boolean;
  jump?: boolean;
  attack?: boolean;
  heavy?: boolean;
  fireball?: boolean;
  rising?: boolean;
  rush?: boolean;
  shield?: boolean;
  dodge?: boolean;
  ultimate?: boolean;
}

/** What the boss wants to do this tick. The engine decides whether it can. */
export interface BossIntent {
  move?: string;
  walk?: -1 | 0 | 1;
  guard?: boolean;
}

interface Body {
  x: number;
  /** Height above the floor. */
  y: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  actionTick: number;
}

export interface PlayerState extends Body {
  action: PlayerAction;
  vy: number;
  energy: number;
  dodgeCooldown: number;
  dodgeDir: 1 | -1;
  fireballCooldown: number;
  cooldowns: Record<Skill, number>;
  /** The Fire Shield takes one hit while this runs. */
  shieldTicks: number;
  /** After being hit the player is safe for a moment, so a boss cannot lock them down. */
  safeTicks: number;
  /** True once the current attack has connected, so one swing damages once. */
  attackLanded: boolean;
  /** Hits landed in a row, and the ticks left to continue the chain. */
  combo: number;
  comboTicks: number;
}

export interface BossState extends Body {
  /** Ticks spent turning towards the player. */
  turning: number;
  action: BossAction;
  move: string | null;
  /** Empties when hit. At zero the boss is stunned and takes extra damage. */
  poise: number;
  enraged: boolean;
  /** Which hits of the current move have connected. */
  landed: number;
  /** Counts down after a move before the boss may start another. */
  rest: number;
  /** Length of the current windup, after difficulty and rage. */
  windupTicks: number;
}

export type HazardKind = 'fireball' | 'rock' | 'orb' | 'wave' | 'bolt' | 'boulder' | 'moonbeam' | 'icicle' | 'seed' | 'root' | 'bomb';

export interface Hazard {
  id: number;
  owner: Side;
  kind: HazardKind;
  x: number;
  y: number;
  vx: number;
  damage: number;
  unblockable: boolean;
  /** Ticks of floor warning before a falling hazard lands. */
  delay: number;
  ttl: number;
}

export type Phase = 'countdown' | 'fight' | 'challenge' | 'ultimate' | 'over';

export interface MatchState {
  phase: Phase;
  phaseTick: number;
  /** Ticks spent actually fighting. Questions and the opening countdown do not count. */
  combatTicks: number;
  suddenDeath: boolean;
  winner: Side | 'draw' | null;
  ultimatePower: number;
  /** The boss throws this Ultimate back: the player takes the damage. */
  ultimateReflected: boolean;
  player: PlayerState;
  opponent: BossState;
  hazards: Hazard[];
  nextHazard: number;
}

export type CombatEvent =
  | { type: 'swing'; side: Side; move: string }
  | { type: 'jump' }
  | { type: 'telegraph'; move: string }
  | { type: 'hit'; target: Side; damage: number; blocked: boolean; heavy: boolean; combo: number }
  | { type: 'parry'; reflected: boolean }
  | { type: 'dodged'; target: Side }
  | { type: 'guardBreak' }
  | { type: 'shieldUp' }
  | { type: 'shieldBroken' }
  | { type: 'armoured' }
  | { type: 'blink'; from: number; to: number }
  | { type: 'healed'; amount: number }
  | { type: 'interrupted' }
  | { type: 'stunned' }
  | { type: 'enraged' }
  | { type: 'spawn'; kind: HazardKind }
  | { type: 'land'; kind: HazardKind; x: number }
  | { type: 'ultimateRequested' }
  | { type: 'ultimateHit'; damage: number; power: number }
  | { type: 'ultimateReflected' }
  | { type: 'ultimateBackfire'; damage: number }
  | { type: 'suddenDeath' }
  | { type: 'matchOver'; winner: Side | 'draw' };

export interface MatchRules {
  maxHp: number;
  bossHpFactor: number;
  questionBudget: number;
  /** Time to answer one Ultimate question, both tries together. */
  answerSeconds: number;
  /** Typing a whole sentence takes longer than choosing. */
  sentenceSeconds: number;
  unchallengedPower: number;
  /** null disables the limit (for a later Free Battle mode). */
  suddenDeathSeconds: number | null;
  timeLimitSeconds: number | null;
}

export interface MoveStats { startup: number; active: number; recovery: number; damage: number; range: number; poise: number; push: number }

export interface CombatConfig {
  stageMinX: number;
  stageMaxX: number;
  bodyWidth: number;
  walkSpeed: number;
  jump: { velocity: number; gravity: number; airSpeed: number; clearHeight: number };
  moves: Record<PlayerMove, MoveStats>;
  /** How high above the floor a standing punch or kick can reach. */
  groundReach: number;
  fireball: { castAt: number; duration: number; cooldown: number; damage: number; poise: number; speed: number };
  rising: { cooldown: number };
  rush: { duration: number; speed: number; invulnerable: number; cooldown: number; damage: number; poise: number; reach: number };
  fireShield: { castTicks: number; lasts: number; cooldown: number };
  block: { damageFactor: number; pushback: number; parryWindow: number; parryPoise: number };
  dodge: { duration: number; speed: number; invulnerable: number; cooldown: number };
  hitStun: number;
  safeAfterHit: number;
  comboWindow: number;
  energy: { max: number; onHit: number; onHeavy: number; onHurt: number; onBlock: number; onParry: number };
  ultimate: { damage: number; duration: number; impactAt: number; /** Flight back to the player when it is reflected. */ returnTicks: number };
  boss: { stunTicks: number; staggerTicks: number; provokedTicks: number; stunDamageFactor: number; guardDamageFactor: number; enrageAt: number; enrageTicks: number; enrageSpeed: number };
  countdownTicks: number;
  suddenDeathDamageFactor: number;
}

export interface BossSpawn {
  kind: HazardKind;
  /** Tick of the strike when it appears. */
  at: number;
  /** Falling hazards land near the player; the others leave from the boss. */
  offset?: number;
  delay?: number;
  speed?: number;
  y?: number;
  /** Send one the other way too. */
  both?: boolean;
}

export interface BossMove {
  id: string;
  /** The safest reply, shown to the player as a one-word cue. */
  answer: 'BLOCK' | 'JUMP' | 'DODGE' | 'MOVE' | 'ATTACK';
  unblockable: boolean;
  windup: number;
  active: number;
  recovery: number;
  damage: number;
  /** The boss uses the move when the gap to the player is inside these limits. */
  minGap: number;
  maxGap: number;
  weight: number;
  enragedOnly?: boolean;
  /** Close contact. Absent when only the spawned hazards hurt. */
  range?: number;
  /** Ticks of the strike when each hit starts. */
  hits?: number[];
  /** A player above this height is missed. */
  height?: number;
  lunge?: number;
  /** Hover this high during the strike. */
  rise?: number;
  /** Vanishes and reappears behind the player when the strike starts. */
  blink?: boolean;
  /** Health back every ten ticks of the strike, until something hits the boss. */
  heal?: number;
  spawn?: BossSpawn[];
}

export interface BossConfig {
  id: string;
  name: string;
  hp: number;
  width: number;
  walkSpeed: number;
  hover: number;
  poise: number;
  /** Share of normal damage taken while ready. Stunned or open after a move, it takes more. */
  armour: number;
  /** A shield: used instead of `armour` for hits from the front. */
  frontArmour?: number;
  /** A slow boss needs this long to turn around, and cannot act meanwhile. */
  turnTicks?: number;
  guardChance: number;
  /** The gap the boss likes to keep. */
  keepGap: number;
  moves: BossMove[];
}

/** Difficulty changes the fight only. It never depends on English ability. */
export interface AiProfile {
  rest: number;
  windupFactor: number;
  damageFactor: number;
  guardFactor: number;
}
