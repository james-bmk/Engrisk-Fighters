/** The adventure "Hush", seen from above. Everything here is data from content/hush. */
export type Element = 'fire' | 'water' | 'earth' | 'wind';
export type SkillKey = 'i' | 'o' | 'p' | 'u';
export const SKILL_KEYS: readonly SkillKey[] = ['i', 'o', 'p', 'u'];
export type Effect = 'burn' | 'chill' | 'freeze' | 'stun' | 'push' | 'silence';

/** One building block of a skill. Heroes, monsters and bosses share the same blocks. Times are in ticks (60 = 1 second) unless named seconds. */
export type Part =
  | { do: 'strike'; reach: number; damage: number; push?: number; effect?: Effect }
  | ({ do: 'zone'; at: 'self' | 'front' | 'foes' | 'target' | 'around' | 'line'; dist?: number; count?: number; gap?: number } & ZoneSpec)
  | { do: 'shot'; speed: number; damage: number; radius: number; life: number; art: string; count?: number; spread?: number; pierce?: boolean; again?: number; push?: number; effect?: Effect; home?: number; ghost?: boolean; burst?: { radius: number; damage: number } }
  | { do: 'ring'; speed: number; max: number; damage: number; effect?: Effect }
  | { do: 'dash'; speed: number; ticks: number; damage: number; push?: number; effect?: Effect; crash?: boolean; trail?: ZoneSpec }
  | { do: 'guard'; seconds: number; soak: number }
  | { do: 'wall'; seconds: number; width: number }
  | { do: 'giant'; seconds: number }
  | { do: 'haste'; seconds: number; speed: number }
  | { do: 'summon'; foe: string; count: number; max: number }
  | { do: 'blink'; dist: number };

export interface ZoneSpec {
  radius: number; damage: number; art: string;
  /** Ticks of warning before the first hit. */
  delay?: number;
  hits?: number; every?: number; push?: number; pull?: number; effect?: Effect; follow?: boolean;
}

export interface SkillSpec { name: string; vi: string; cooldown: number; parts: Part[] }
export interface ElementSpec {
  id: Element; name: string; vi: string; about: string; aboutVi: string; strong: Element;
  color: string; light: string; dark: string; effect: Effect; skills: Record<SkillKey, SkillSpec>;
}

export interface Move {
  name: string;
  /** Used when the hero is between `far` and `range` pixels away. */
  range: number; far?: number;
  /** Ticks of warning, and ticks of rest afterwards. */
  wind: number; rest: number;
  /** Bosses only: the first phase that has this move, and the element it belongs to. */
  phase?: number; element?: Element;
  say?: string;
  parts: Part[];
}
export interface FoeSpec {
  name: string; title?: string;
  /** 'counter' is the element that beats the hero's. */
  element: Element | 'counter' | null;
  hp: number; speed: number; radius: number;
  /** The distance it likes to fight from. */
  keep: number;
  armor?: number; fly?: boolean; steady?: boolean; elite?: boolean; boss?: boolean; poise?: number;
  xp: number; coins: number; tip?: string; tipVi?: string;
  /** Health shares where the next phase begins, and the elements used in each phase. */
  phases?: number[]; elements?: Element[][];
  moves: Move[];
}

export type Slot = 'weapon' | 'armor' | 'boots' | 'charm';
export const SLOTS: readonly Slot[] = ['weapon', 'armor', 'boots', 'charm'];
export type StatKey = 'damage' | 'skill' | 'hp' | 'armor' | 'speed' | 'haste' | 'crit';
export type Perk = 'echo' | 'guardian' | 'comet' | 'thirst' | 'brave' | 'spark';
export interface Item { uid: number; base: string; rarity: 0 | 1 | 2; level: number; plus: number; stats: Partial<Record<StatKey, number>>; perk?: Perk }
export interface ItemData {
  monsterDrop: number; chestGear: number;
  rarity: { id: string; name: string; vi: string; chance: number; power: number; extra: number }[];
  stats: Record<StatKey, { name: string; vi: string; roll: number; flat?: boolean }>;
  perks: Record<Perk, { name: string; text: string; vi: string }>;
  bases: { id: string; slot: Slot; name: string; vi: string; icon: string; color: string; main: StatKey; value: number; legend: [name: string, vi: string, perk: Perk] }[];
  potion: { heal: number; max: number; price: number };
}

/** What the hero can do right now: level, clothes and skill ranks together. */
export interface HeroStats { maxHp: number; damage: number; skill: number; armor: number; speed: number; haste: number; crit: number; perks: Perk[] }

/** Anything placed in an area. x and y are tiles. */
export interface Prop {
  id: string;
  type: 'camp' | 'chest' | 'foes' | 'boss' | 'npc' | 'captive' | 'shrine' | 'stone' | 'door' | 'crystal' | 'key' | 'exit' | 'sign' | 'shop' | 'house' | 'lamp' | 'statue' | 'find';
  x: number; y: number; w?: number; h?: number;
  /** foes: which monster and how many. boss: which boss. */
  foe?: string; count?: number; group?: string;
  /** Shown only while these flags are true. A "!" in front means: while it is not. */
  when?: string[];
  /** door and exit: open when all of these are true. */
  needs?: string[];
  /** Said when it is still closed. */
  shut?: string; shutVi?: string;
  /** door: 'key' uses a key, 'rune' asks for English. */
  lock?: 'key' | 'rune';
  to?: string; at?: string;
  skill?: SkillKey;
  name?: string; look?: string; talk?: string;
  /** find: the side quest it belongs to. It is there only while the quest runs. */
  quest?: string;
}
export type Op =
  | ['rect', string, number, number, number, number]
  | ['oval', string, number, number, number, number]
  | ['line', string, number, ...number[]]
  | ['scatter', string, number, number, number, number, number];
export interface AreaSpec {
  id: string; name: string; vi: string; theme: string; chapter: number; level: number;
  w: number; h: number; fill: string; border?: string; ops: Op[]; props: Prop[];
}

export interface Line { who: string; say: string; vi: string }
export interface Step {
  id: string; chapter: number; goal: string; vi: string;
  /** Where the arrow points: an area, and a prop there. */
  area: string; prop?: string | string[];
  /** Finished when all of these are true. "kills:4" counts monsters since the step began. */
  done: string[];
  /** Said when the step begins. */
  start?: string;
  /** Also when it begins: a skill that wakes up, and flags that become true. */
  gives?: SkillKey;
  sets?: string[];
}

/** A side quest. Places are written "area/prop". */
export interface Quest {
  id: string; chapter: number; giver: string; name: string; vi: string; goal: string; goalVi: string;
  target: { foe: string; count: number } | { find: number } | { clear: string; at: string } | { to: string };
  /** Asks one English question at the end. Quests that already need careful reading do not. */
  ask: boolean;
  reward: { xp: number; coins: number; dust?: number; item?: boolean };
  start: Line[]; busy: Line[]; end: Line[];
  /** Said after the quest: English, Vietnamese. */
  after: [string, string];
  /** For a message: what was it? The first option is right. */
  tell?: { ask: string; options: string[]; why: string; heard: Line[] };
}
