/** Pure combat types. Nothing in core/ may import Phaser, the DOM or a database. */
export type Side = 'player' | 'opponent';

export type Action = 'idle' | 'walk' | 'attack' | 'block' | 'dodge' | 'hit' | 'ultimate' | 'ko' | 'win';

/** `attack`, `dodge` and `ultimate` are one-shot presses; the rest are held. */
export interface InputFrame {
  left?: boolean;
  right?: boolean;
  block?: boolean;
  attack?: boolean;
  dodge?: boolean;
  ultimate?: boolean;
}

export interface FighterState {
  x: number;
  facing: 1 | -1;
  hp: number;
  energy: number;
  action: Action;
  actionTick: number;
  dodgeCooldown: number;
  dodgeDir: 1 | -1;
  /** True once the current attack has connected, so one swing damages once. */
  attackLanded: boolean;
}

export type Phase = 'countdown' | 'fight' | 'challenge' | 'ultimate' | 'over';

export interface MatchState {
  phase: Phase;
  phaseTick: number;
  /** Ticks spent actually fighting. Questions and countdowns do not count. */
  combatTicks: number;
  suddenDeath: boolean;
  winner: Side | 'draw' | null;
  ultimatePower: number;
  player: FighterState;
  opponent: FighterState;
}

export type CombatEvent =
  | { type: 'swing'; side: Side }
  | { type: 'hit'; target: Side; damage: number; blocked: boolean }
  | { type: 'dodged'; target: Side }
  | { type: 'ultimateRequested' }
  | { type: 'ultimateHit'; damage: number; power: number }
  | { type: 'suddenDeath' }
  | { type: 'matchOver'; winner: Side | 'draw' };

export interface MatchRules {
  maxHp: number;
  questionBudget: number;
  unchallengedPower: number;
  /** null disables the limit (for a later Free Battle mode). */
  suddenDeathSeconds: number | null;
  timeLimitSeconds: number | null;
}

export interface CombatConfig {
  stageMinX: number;
  stageMaxX: number;
  bodyWidth: number;
  walkSpeed: number;
  attack: { startup: number; active: number; recovery: number; damage: number; range: number };
  block: { damageFactor: number; pushback: number };
  dodge: { duration: number; speed: number; invulnerable: number; cooldown: number };
  hitStun: number;
  energy: { max: number; onHit: number; onHurt: number; onBlock: number };
  ultimate: { damage: number; duration: number; impactAt: number };
  countdownTicks: number;
  suddenDeathDamageFactor: number;
}
