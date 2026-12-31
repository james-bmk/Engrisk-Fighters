import { blockedTiles, centre, SOLID, TILE, tileAt, WALKABLE, type Area } from './map';
import type { Effect, Element, ElementSpec, FoeSpec, HeroStats, Move, Part, Prop, SkillKey, ZoneSpec } from './types';
import type { Loot } from './loot';

/*
 * The fight seen from above. Pure rules: no drawing, no English, no saving.
 * One step is 1/60 of a second. Positions are art pixels, at the feet.
 */
export const TPS = 60;
export const ENERGY = 100;
const COMBO = [{ ticks: 17, damage: 9, push: 1 }, { ticks: 17, damage: 9, push: 1 }, { ticks: 25, damage: 15, push: 4 }] as const;
const REACH = 27;
const HIT_AT = 5;
export const DODGE = { ticks: 17, speed: 3.3, wait: 26 };
export const PERFECT = 10;
const SPIKES = 150;
export const spikesUp = (tick: number) => tick % SPIKES > 95;

type V = { x: number; y: number };
export interface Input { x: number; y: number; block?: boolean; attack?: boolean; dodge?: boolean; i?: boolean; o?: boolean; p?: boolean; u?: boolean }

interface Dash { vx: number; vy: number; left: number; damage: number; push: number; effect?: Effect; crash?: boolean; trail?: ZoneSpec; hit: Set<number> }
export interface Hero {
  x: number; y: number; fx: number; fy: number; hp: number; energy: number;
  action: 'free' | 'attack' | 'dash' | 'dodge' | 'cast' | 'hurt' | 'dead';
  t: number; combo: number; comboT: number; next: boolean;
  cool: Record<'i' | 'o' | 'p', number>; dodgeWait: number;
  /** Ticks in which nothing can hurt the hero. */
  safe: number;
  block: boolean; blockT: number; moving: boolean;
  chill: number; silence: number; giant: number; haste: number; hasteBy: number;
  guard: { left: number; soak: number } | null;
  dash: Dash | null;
}
export interface Foe {
  id: number; kind: string; spec: FoeSpec; prop: string; group: string;
  x: number; y: number; fx: number; fy: number; hp: number; maxHp: number; power: number;
  state: 'sleep' | 'idle' | 'move' | 'wind' | 'dash' | 'rest';
  t: number; move: Move | null; last: string; wait: number; side: 1 | -1;
  phase: number; element: Element | null; poise: number;
  stun: number; frozen: boolean; chill: number; burn: number; flinch: number; flash: number;
  dash: Dash | null; walked: boolean;
}
export interface Shot { id: number; side: Side; x: number; y: number; vx: number; vy: number; r: number; damage: number; life: number; age: number; art: string; pierce: boolean; again: number; push: number; effect?: Effect; home: number; ghost: boolean; burst?: { radius: number; damage: number }; element: Element | null; hit: Map<number, number>; from: number }
export interface Zone { id: number; side: Side; x: number; y: number; r: number; age: number; delay: number; hits: number; every: number; damage: number; push: number; pull: number; effect?: Effect; follow: boolean; art: string; element: Element | null; from: number }
export interface Ring { id: number; x: number; y: number; r: number; speed: number; max: number; damage: number; effect?: Effect; done: boolean; from: number }
export interface Drop { id: number; x: number; y: number; loot: Loot; age: number }
export interface Ally { x: number; y: number; fx: number; t: number; moving: boolean }
type Side = 'hero' | 'foe';

export type GameEvent =
  | { type: 'swing'; combo: number }
  | { type: 'cast'; key: SkillKey }
  | { type: 'hit'; x: number; y: number; amount: number; crit: boolean; good: number; foe: number; heavy: boolean }
  | { type: 'hurt'; x: number; y: number; amount: number; blocked: boolean }
  | { type: 'perfect' | 'dodged' | 'ultimate' | 'dead' | 'heal'; x: number; y: number; amount?: number }
  | { type: 'warn'; foe: number; say?: string; blockable: boolean }
  | { type: 'kill'; foe: Foe }
  | { type: 'boss'; foe: Foe }
  | { type: 'phase' | 'break'; foe: Foe }
  | { type: 'clear'; group: string }
  | { type: 'crystal'; id: string }
  | { type: 'boom'; x: number; y: number; r: number; art: string };

export interface HeroInfo { element: ElementSpec; ranks: Record<SkillKey, number>; stats: HeroStats }
export interface World {
  area: Area; tick: number; hero: Hero; info: HeroInfo; foes: Foe[]; shots: Shot[]; zones: Zone[]; rings: Ring[]; drops: Drop[]; ally: Ally | null;
  walls: { key: string; x: number; y: number; left: number }[];
  /** Tiles closed by doors, people and things. */
  blocks: Map<string, string>;
  crystals: { id: string; x: number; y: number }[];
  /** Campfires are safe places, unless the hero attacks from there. */
  camps: V[]; calm: number;
  spawned: Set<string>; cleared: Set<string>;
  events: GameEvent[]; rng: () => number; nextId: number; foeData: Record<string, FoeSpec>; elements: ElementSpec[];
  /** Incoming damage by difficulty, and monster strength by area. */
  hurtBy: number;
  /** Waiting for the Ultimate question. */
  hold: boolean;
  /** Picks up a drop. False leaves it on the ground (the bag is full). */
  take: (loot: Loot) => boolean;
  field: Map<string, number>;
}

const dist = (a: V, b: V) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (x: number, y: number): [number, number] => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };

export function createWorld(o: { area: Area; at: V; info: HeroInfo; hp: number; energy: number; foes: Record<string, FoeSpec>; elements: ElementSpec[]; hurtBy: number; ally: boolean; take: World['take']; rng: () => number }): World {
  const w: World = {
    area: o.area, tick: 0, info: o.info, foes: [], shots: [], zones: [], rings: [], drops: [], walls: [], blocks: new Map(), crystals: [], camps: [], calm: 999, spawned: new Set(), cleared: new Set(),
    ally: o.ally ? { x: o.at.x - 14, y: o.at.y, fx: 1, t: 0, moving: false } : null,
    events: [], rng: o.rng, nextId: 1, foeData: o.foes, elements: o.elements, hurtBy: o.hurtBy, hold: false, take: o.take, field: new Map(),
    hero: {
      x: o.at.x, y: o.at.y, fx: 0, fy: 1, hp: Math.min(o.hp, o.info.stats.maxHp), energy: o.energy, action: 'free', t: 0, combo: 0, comboT: 0, next: false,
      cool: { i: 0, o: 0, p: 0 }, dodgeWait: 0, safe: 60, block: false, blockT: 0, moving: false, chill: 0, silence: 0, giant: 0, haste: 0, hasteBy: 0, guard: null, dash: null,
    },
  };
  return w;
}

/** Monsters grow with the area. */
const growth = (level: number) => ({ hp: 1 + 0.17 * (level - 1), power: 1 + 0.085 * (level - 1) });

export function spawnFoe(w: World, kind: string, x: number, y: number, prop = '', group = '', asleep = false): Foe {
  const spec = w.foeData[kind]!;
  const g = growth(w.area.spec.level);
  const hero = w.info.element.id;
  const counter = w.elements.find((e) => e.strong === hero)!.id;
  const hp = Math.round(spec.hp * g.hp);
  const foe: Foe = {
    id: w.nextId++, kind, spec, prop, group, x, y, fx: 0, fy: 1, hp, maxHp: hp, power: g.power, state: asleep ? 'sleep' : 'idle', t: 0, move: null, last: '', wait: 40 + w.rng() * 50, side: w.rng() < 0.5 ? 1 : -1,
    phase: 0, element: spec.element === 'counter' ? counter : spec.element, poise: 0, stun: 0, frozen: false, chill: 0, burn: 0, flinch: 0, flash: 0, dash: null, walked: false,
  };
  w.foes.push(foe);
  return foe;
}

/** Puts doors, people and monsters in place. Called again whenever the story changes something. */
export function placeProps(w: World, visible: (p: Prop) => boolean, open: (p: Prop) => boolean, beaten: (p: Prop) => boolean) {
  w.blocks.clear();
  w.crystals = [];
  w.camps = [];
  for (const p of w.area.spec.props) {
    if (!visible(p)) continue;
    for (const [x, y] of blockedTiles(p)) w.blocks.set(`${x},${y}`, p.id);
    if (p.type === 'door' && !open(p)) for (let j = 0; j < (p.h ?? 1); j++) for (let i = 0; i < (p.w ?? 1); i++) w.blocks.set(`${p.x + i},${p.y + j}`, p.id);
    if (p.type === 'camp') w.camps.push(centre(p));
    if (p.type === 'crystal') w.crystals.push({ id: p.id, ...centre(p) });
    if ((p.type === 'foes' || p.type === 'boss') && !w.spawned.has(p.id)) {
      w.spawned.add(p.id);
      if (beaten(p)) continue;
      const c = centre(p);
      if (p.type === 'boss') spawnFoe(w, p.foe!, c.x, c.y, p.id, p.group ?? '', true);
      else for (let i = 0; i < (p.count ?? 1); i++) {
        const a = (i / (p.count ?? 1)) * Math.PI * 2 + 0.6;
        const far = p.count === 1 ? 0 : 20;
        const at = { x: c.x + Math.cos(a) * far, y: c.y + Math.sin(a) * far };
        spawnFoe(w, p.foe!, ...(solid(w, at.x, at.y, 5) ? [c.x, c.y] as const : [at.x, at.y] as const), p.id, p.group ?? '');
      }
    }
  }
  for (const wall of w.walls) w.blocks.set(wall.key, 'wall');
}

function closed(w: World, x: number, y: number, sky: boolean) {
  const t = tileAt(w.area, x, y);
  if (sky ? SOLID.includes(t) : !WALKABLE.includes(t)) return true;
  return w.blocks.has(`${Math.floor(x / TILE)},${Math.floor(y / TILE)}`);
}
export function solid(w: World, x: number, y: number, r = 5, sky = false) {
  return closed(w, x - r, y - 4, sky) || closed(w, x + r, y - 4, sky) || closed(w, x - r, y + 2, sky) || closed(w, x + r, y + 2, sky);
}
/** Nothing solid between two points. */
export function sees(w: World, a: V, b: V) {
  const n = Math.ceil(dist(a, b) / 6);
  for (let i = 1; i < n; i++) if (closed(w, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n - 2, true)) return false;
  return true;
}
/** Moves and slides along walls. Returns false when completely stopped. */
function go(w: World, a: V, dx: number, dy: number, r = 5, sky = false) {
  let moved = false;
  // A body pushed into something may always walk out of it.
  const stuck = solid(w, a.x, a.y, r, sky);
  if (dx && (stuck || !solid(w, a.x + dx, a.y, r, sky))) { a.x += dx; moved = true; }
  if (dy && (stuck || !solid(w, a.x, a.y + dy, r, sky))) { a.y += dy; moved = true; }
  a.x = Math.max(6, Math.min(w.area.w * TILE - 6, a.x));
  a.y = Math.max(8, Math.min(w.area.h * TILE - 4, a.y));
  return moved;
}
function shove(w: World, a: V, dx: number, dy: number, r: number, sky: boolean) {
  const n = Math.ceil(Math.hypot(dx, dy) / 4);
  for (let i = 0; i < n; i++) if (!solid(w, a.x + dx / n, a.y + dy / n, r, sky)) { a.x += dx / n; a.y += dy / n; }
}

/** 1.3 when the attack beats the target's element, 0.8 when it is beaten by it. */
export function advantage(elements: readonly ElementSpec[], attack: Element | null, target: Element | null) {
  if (!attack || !target) return 1;
  if (elements.find((e) => e.id === attack)?.strong === target) return 1.3;
  return elements.find((e) => e.id === target)?.strong === attack ? 0.8 : 1;
}

const resting = (w: World) => w.calm > 90 && w.camps.some((c) => dist(c, w.hero) < 46);
const awake = (f: Foe) => f.state !== 'sleep' && f.hp > 0;

function hurtFoe(w: World, f: Foe, base: number, o: { push?: number; effect?: Effect | undefined; from: V; energy?: number; element?: Element | null }) {
  if (!awake(f)) return;
  const { stats, element } = w.info;
  const crit = w.rng() < stats.crit;
  const good = advantage(w.elements, o.element === undefined ? element.id : o.element, f.element);
  const brave = stats.perks.includes('brave') && w.hero.hp < stats.maxHp * 0.35 ? 1.35 : 1;
  const open = f.stun > 0 ? 1.25 : 1;
  const amount = Math.max(1, Math.round(base * good * brave * open * (crit ? 2 : 1) * (f.stun > 0 ? 1 : 1 - (f.spec.armor ?? 0))));
  f.hp -= amount;
  w.calm = 0;
  f.flash = 6;
  if (f.state === 'idle') { f.state = 'move'; f.wait = 20; }
  const tough = f.spec.steady ?? false;
  w.events.push({ type: 'hit', x: f.x, y: f.y, amount, crit, good, foe: f.id, heavy: (o.push ?? 0) >= 4 || amount > 30 });
  w.hero.energy = Math.min(ENERGY, w.hero.energy + (o.energy ?? 1) * (stats.perks.includes('spark') ? 1.5 : 1));
  if (o.push) {
    const [x, y] = unit(f.x - o.from.x, f.y - o.from.y);
    const k = o.push * 4 * (tough ? 0.15 : 1);
    shove(w, f, x * k, y * k, 5, f.spec.fly ?? false);
  }
  if (!tough) {
    f.flinch = 10;
    if (f.state === 'wind') { f.state = 'rest'; f.t = 24; }
  }
  const big = f.spec.boss || f.spec.elite;
  if (o.effect === 'burn') f.burn = 150;
  else if (o.effect === 'chill') f.chill = 130;
  else if (o.effect === 'freeze' && !big) { f.stun = 110; f.frozen = true; f.dash = null; f.state = 'move'; }
  else if (o.effect === 'stun' && !big) { f.stun = 75; f.frozen = false; f.dash = null; f.state = 'move'; }
  else if (o.effect === 'freeze' || o.effect === 'stun') { f.poise += 14; f.chill = 90; }
  if (f.spec.poise && f.stun <= 0) {
    f.poise += amount * 0.6;
    if (f.poise >= f.spec.poise * growth(w.area.spec.level).hp) breakFoe(w, f, 130);
  }
  const phase = (f.spec.phases ?? []).filter((p) => f.hp <= f.maxHp * p).length;
  if (phase > f.phase && f.hp > 0) {
    f.phase = phase;
    f.stun = 0;
    f.dash = null;
    f.state = 'rest';
    f.t = 60;
    w.events.push({ type: 'phase', foe: f });
  }
  if (f.hp <= 0) fell(w, f);
}

/** The guard of a big enemy is broken: it cannot move for a while. */
function breakFoe(w: World, f: Foe, ticks: number) {
  f.poise = 0;
  f.stun = ticks;
  f.frozen = false;
  f.dash = null;
  f.state = 'move';
  f.wait = 30;
  w.events.push({ type: 'break', foe: f });
}

function fell(w: World, f: Foe) {
  f.hp = 0;
  w.hero.energy = Math.min(ENERGY, w.hero.energy + 4);
  if (w.info.stats.perks.includes('thirst')) heal(w, 4);
  w.events.push({ type: 'kill', foe: f });
  if (f.spec.boss) {
    // The fight is over: nothing left in the air may hurt.
    w.shots = w.shots.filter((s) => s.side === 'hero');
    w.zones = w.zones.filter((z) => z.side === 'hero');
    w.rings = [];
    for (const other of w.foes) if (other !== f && other.prop === '') other.hp = 0;
  }
  if (f.group && !w.foes.some((o) => o.group === f.group && o.hp > 0) && !w.cleared.has(f.group)) {
    w.cleared.add(f.group);
    w.events.push({ type: 'clear', group: f.group });
  }
}

export function heal(w: World, amount: number) {
  const h = w.hero;
  const by = Math.min(Math.round(amount), w.info.stats.maxHp - h.hp);
  if (by > 0 && h.action !== 'dead') { h.hp += by; w.events.push({ type: 'heal', x: h.x, y: h.y, amount: by }); }
}

function hurtHero(w: World, base: number, from: V, o: { blockable: boolean; push?: number; effect?: Effect | undefined; foe?: Foe | undefined }): boolean {
  const h = w.hero;
  if (h.action === 'dead' || w.hold || resting(w)) return false;
  if (h.safe > 0) {
    if (h.action === 'dodge' && h.t === DODGE.ticks - 1) w.events.push({ type: 'dodged', x: h.x, y: h.y });
    return false;
  }
  const [dx, dy] = unit(from.x - h.x, from.y - h.y);
  let blocked = false;
  if (h.block && o.blockable && dx * h.fx + dy * h.fy > -0.2) {
    h.energy = Math.min(ENERGY, h.energy + 5);
    if (h.blockT <= PERFECT) {
      h.energy = Math.min(ENERGY, h.energy + 5);
      w.events.push({ type: 'perfect', x: h.x, y: h.y });
      h.safe = 12;
      if (w.info.stats.perks.includes('guardian')) heal(w, 8);
      if (o.foe) { if (o.foe.spec.poise) o.foe.poise += 22; else { o.foe.stun = 60; o.foe.dash = null; o.foe.state = 'move'; } }
      return true;
    }
    blocked = true;
  }
  let amount = base * w.hurtBy * (1 - w.info.stats.armor) * (blocked ? 0.25 : 1) * (h.giant > 0 ? 0.4 : 1);
  if (h.guard) {
    const soaked = Math.min(h.guard.soak, amount);
    h.guard.soak -= soaked;
    amount -= soaked;
    if (h.guard.soak <= 0) h.guard = null;
  }
  amount = Math.round(amount);
  h.hp = Math.max(0, h.hp - amount);
  h.energy = Math.min(ENERGY, h.energy + 3);
  w.events.push({ type: 'hurt', x: h.x, y: h.y, amount, blocked });
  if (o.push && !h.giant) shove(w, h, -dx * o.push * (blocked ? 2 : 4), -dy * o.push * (blocked ? 2 : 4), 5, false);
  if (!blocked) {
    if (o.effect === 'chill' || o.effect === 'freeze') h.chill = 80;
    if (o.effect === 'silence') h.silence = 240;
    h.safe = 45;
    if (!h.giant && amount > 0) { h.action = 'hurt'; h.t = 12; h.dash = null; }
  } else h.safe = 14;
  if (h.hp <= 0) { h.action = 'dead'; h.t = 0; w.events.push({ type: 'dead', x: h.x, y: h.y }); }
  return true;
}

interface Caster { side: Side; x: number; y: number; fx: number; fy: number; power: number; wide: number; element: Element | null; from: number; r: number }

function addZone(w: World, c: Caster, z: ZoneSpec, x: number, y: number, extra = 0) {
  w.zones.push({
    id: w.nextId++, side: c.side, x, y, r: z.radius * c.wide, age: 0, delay: (z.delay ?? 0) + extra, hits: z.hits ?? 1, every: z.every ?? 30, damage: z.damage * c.power, push: z.push ?? 0, pull: z.pull ?? 0,
    ...(z.effect ? { effect: z.effect } : {}), follow: z.follow ?? false, art: z.art === 'own' ? { fire: 'flame', water: 'ice', earth: 'quake', wind: 'tornado' }[c.element ?? 'fire'] : z.art, element: c.element, from: c.from,
  });
}

/** Runs one building block. The same code serves the hero's skills and every monster's moves. */
function cast(w: World, c: Caster, part: Part, foe: Foe | null) {
  const h = w.hero;
  const target: V = foe ? h : { x: c.x + c.fx * 60, y: c.y + c.fy * 60 };
  if (part.do === 'strike') {
    if (foe) {
      const [dx, dy] = unit(h.x - foe.x, h.y - foe.y);
      if (dist(h, foe) < part.reach + 6 && (dx * foe.fx + dy * foe.fy > 0.35 || dist(h, foe) < 10)) hurtHero(w, part.damage * c.power, foe, { blockable: true, push: part.push ?? 1.5, effect: part.effect, foe });
    }
  } else if (part.do === 'zone') {
    const count = part.count ?? 1;
    const near = w.foes.filter((f) => awake(f) && dist(f, c) < (part.dist ?? 120));
    for (let i = 0; i < count; i++) {
      const a = w.rng() * Math.PI * 2;
      const spread = Math.sqrt(w.rng()) * (part.dist ?? 0);
      const [x, y] = part.at === 'self' ? [c.x, c.y]
        : part.at === 'front' ? [c.x + c.fx * (part.dist ?? 20), c.y + c.fy * (part.dist ?? 20)]
        : part.at === 'line' ? [c.x + c.fx * (part.dist ?? 20) * (i + 1), c.y + c.fy * (part.dist ?? 20) * (i + 1)]
        : part.at === 'around' ? [c.x + Math.cos(a) * spread, c.y + Math.sin(a) * spread]
        : part.at === 'foes' ? (near.length ? [near[i % near.length]!.x, near[i % near.length]!.y] : [target.x + Math.cos(a) * 40, target.y + Math.sin(a) * 40])
        : i === 0 ? [target.x, target.y] : [target.x + Math.cos(a) * spread, target.y + Math.sin(a) * spread];
      addZone(w, c, part, x!, y!, i * (part.gap ?? 0));
    }
  } else if (part.do === 'shot') {
    const count = part.count ?? 1;
    const base = Math.atan2(c.fy, c.fx);
    for (let i = 0; i < count; i++) {
      const a = base + ((i - (count - 1) / 2) * (part.spread ?? 0) * Math.PI) / 180;
      w.shots.push({
        id: w.nextId++, side: c.side, x: c.x + Math.cos(a) * (c.r + 4), y: c.y + Math.sin(a) * (c.r + 4), vx: Math.cos(a) * part.speed, vy: Math.sin(a) * part.speed, r: part.radius * c.wide, damage: part.damage * c.power, life: part.life, age: 0, art: part.art,
        pierce: part.pierce ?? false, again: part.again ?? 0, push: part.push ?? 1, ...(part.effect ? { effect: part.effect } : {}), home: part.home ?? 0, ghost: part.ghost ?? false,
        ...(part.burst ? { burst: { radius: part.burst.radius * c.wide, damage: part.burst.damage * c.power } } : {}), element: c.element, hit: new Map(), from: c.from,
      });
    }
  } else if (part.do === 'ring') {
    w.rings.push({ id: w.nextId++, x: c.x, y: c.y, r: 6, speed: part.speed, max: part.max, damage: part.damage * c.power, ...(part.effect ? { effect: part.effect } : {}), done: false, from: c.from });
  } else if (part.do === 'dash') {
    const dash: Dash = { vx: c.fx * part.speed, vy: c.fy * part.speed, left: part.ticks, damage: part.damage * c.power, push: part.push ?? 2, ...(part.effect ? { effect: part.effect } : {}), ...(part.crash ? { crash: true } : {}), ...(part.trail ? { trail: part.trail } : {}), hit: new Set() };
    if (foe) { foe.dash = dash; foe.state = 'dash'; } else { h.dash = dash; h.action = 'dash'; h.t = part.ticks; h.safe = part.ticks + 6; }
  } else if (part.do === 'guard') h.guard = { left: part.seconds * TPS, soak: part.soak * c.power };
  else if (part.do === 'giant') h.giant = part.seconds * TPS;
  else if (part.do === 'haste') { h.haste = part.seconds * TPS; h.hasteBy = part.speed; }
  else if (part.do === 'wall') {
    // A row of stones across the way the hero looks.
    const [px, py] = Math.abs(c.fx) > Math.abs(c.fy) ? [0, 1] : [1, 0];
    const [mx, my] = [Math.floor((c.x + c.fx * 26) / TILE), Math.floor((c.y + c.fy * 26) / TILE)];
    for (let i = 0; i < part.width; i++) {
      const [x, y] = [mx + px * (i - (part.width >> 1)), my + py * (i - (part.width >> 1))];
      const key = `${x},${y}`;
      const mid = { x: x * TILE + 8, y: y * TILE + 8 };
      if (w.blocks.has(key) || !WALKABLE.includes(tileAt(w.area, mid.x, mid.y)) || dist(mid, h) < 13) continue;
      w.walls.push({ key, x, y, left: part.seconds * TPS });
      w.blocks.set(key, 'wall');
    }
  } else if (part.do === 'summon' && foe) {
    const have = w.foes.filter((f) => f.hp > 0 && f !== foe && f.prop === '').length;
    for (let i = 0; i < Math.min(part.count, part.max - have); i++) {
      const a = w.rng() * Math.PI * 2;
      const at = { x: foe.x + Math.cos(a) * 34, y: foe.y + Math.sin(a) * 34 };
      const made = spawnFoe(w, part.foe, ...(solid(w, at.x, at.y) ? [foe.x, foe.y] as const : [at.x, at.y] as const));
      made.state = 'move';
    }
  } else if (part.do === 'blink' && foe) {
    w.events.push({ type: 'boom', x: foe.x, y: foe.y, r: 12, art: 'smoke' });
    for (const [bx, by] of [[-h.fx, -h.fy], [h.fy, h.fx], [-h.fy, -h.fx], [h.fx, h.fy]] as const) {
      const at = { x: h.x + bx * part.dist, y: h.y + by * part.dist };
      if (!solid(w, at.x, at.y)) { Object.assign(foe, at); break; }
    }
    [foe.fx, foe.fy] = unit(h.x - foe.x, h.y - foe.y);
    foe.wait = Math.min(foe.wait, 6);
    w.events.push({ type: 'boom', x: foe.x, y: foe.y, r: 12, art: 'smoke' });
  }
}

export const rankPower = (rank: number) => 1 + 0.22 * (rank - 1);
/** Rank 3 makes a skill wider. Rank 5 makes it come back much faster. */
export const rankWide = (rank: number) => (rank >= 3 ? 1.25 : 1);
export const cooldownTicks = (info: HeroInfo, key: SkillKey) => Math.round(info.element.skills[key].cooldown * TPS * (1 - info.stats.haste) * (1 - 0.04 * (info.ranks[key] - 1)) * (info.ranks[key] >= 5 ? 0.75 : 1));

function castSkill(w: World, key: SkillKey, power = 1) {
  const h = w.hero;
  const rank = Math.max(1, w.info.ranks[key]);
  const c: Caster = { side: 'hero', x: h.x, y: h.y, fx: h.fx, fy: h.fy, power: power * w.info.stats.skill * rankPower(rank), wide: rankWide(rank), element: w.info.element.id, from: 0, r: 6 };
  h.action = 'cast';
  h.t = 14;
  h.block = false;
  w.events.push({ type: 'cast', key });
  for (const part of w.info.element.skills[key].parts) cast(w, c, part, null);
}

/** Turns to the nearest enemy that is roughly ahead, so keyboard aiming feels fair. */
function aim(w: World, range: number) {
  const h = w.hero;
  let best: Foe | null = null;
  let score = Infinity;
  for (const f of w.foes) {
    if (!awake(f)) continue;
    const d = dist(f, h) - f.spec.radius;
    if (d > range) continue;
    const [dx, dy] = unit(f.x - h.x, f.y - h.y);
    const ahead = dx * h.fx + dy * h.fy;
    if (ahead < -0.3 && d > 40) continue;
    const s = d * (1.6 - ahead);
    if (s < score) { score = s; best = f; }
  }
  if (best) [h.fx, h.fy] = unit(best.x - h.x, best.y - h.y);
}

function hitCrystals(w: World, at: V, r: number) {
  for (const c of w.crystals) if (dist(c, at) < r + 8) w.events.push({ type: 'crystal', id: c.id });
}

function heroStrike(w: World) {
  const h = w.hero;
  const c = COMBO[h.combo]!;
  const big = h.giant > 0;
  const reach = big ? 44 : REACH;
  let any = false;
  for (const f of w.foes) {
    if (!awake(f) || dist(f, h) > reach + f.spec.radius) continue;
    const [dx, dy] = unit(f.x - h.x, f.y - h.y);
    if (!big && dx * h.fx + dy * h.fy < 0.2 && dist(f, h) > f.spec.radius + 6) continue;
    hurtFoe(w, f, c.damage * w.info.stats.damage * (big ? 2.1 : 1), { push: big ? 4 : c.push, from: h, energy: big ? 0 : 2.4 });
    any = true;
  }
  hitCrystals(w, { x: h.x + h.fx * 14, y: h.y + h.fy * 14 }, 14);
  if (big) w.events.push({ type: 'boom', x: h.x + h.fx * 16, y: h.y + h.fy * 16, r: 26, art: 'dust' });
  if (h.combo === 2 && w.info.stats.perks.includes('echo')) {
    cast(w, { side: 'hero', x: h.x, y: h.y, fx: h.fx, fy: h.fy, power: w.info.stats.damage, wide: 1, element: w.info.element.id, from: 0, r: 6 }, { do: 'shot', speed: 4, damage: 12, radius: 9, life: 32, pierce: true, art: 'blade' }, null);
  }
  return any;
}

function stepHero(w: World, input: Input) {
  const h = w.hero;
  const { stats, ranks } = w.info;
  for (const k of ['i', 'o', 'p'] as const) if (h.cool[k] > 0) h.cool[k]--;
  for (const k of ['dodgeWait', 'safe', 'chill', 'silence', 'giant', 'haste', 'comboT'] as const) if (h[k] > 0) h[k]--;
  if (h.guard && --h.guard.left <= 0) h.guard = null;
  h.moving = false;
  if (h.action === 'dead') { h.t++; return; }
  if (h.comboT <= 0 && h.action !== 'attack') h.combo = 0;

  const [ix, iy] = input.x || input.y ? unit(input.x, input.y) : [0, 0];
  const speed = 1.42 * stats.speed * (h.chill > 0 ? 0.55 : 1) * (1 + (h.haste > 0 ? h.hasteBy : 0));

  if (h.action === 'dash' && h.dash) {
    const d = h.dash;
    go(w, h, d.vx, 0);
    go(w, h, 0, d.vy);
    for (const f of w.foes) if (awake(f) && !d.hit.has(f.id) && dist(f, h) < f.spec.radius + 12) { d.hit.add(f.id); hurtFoe(w, f, d.damage, { push: d.push, effect: d.effect, from: h, energy: 1 }); }
    hitCrystals(w, h, 8);
    if (d.trail && d.left % 4 === 0) addZone(w, { side: 'hero', x: h.x, y: h.y, fx: 0, fy: 0, power: d.damage / 20, wide: 1, element: w.info.element.id, from: 0, r: 0 }, d.trail, h.x, h.y);
    if (--d.left <= 0) { h.dash = null; h.action = 'free'; }
    return;
  }
  if (h.action === 'dodge') {
    go(w, h, h.fx * DODGE.speed * stats.speed, 0);
    go(w, h, 0, h.fy * DODGE.speed * stats.speed);
    if (--h.t <= 0) h.action = 'free';
    return;
  }
  if (h.action === 'attack') {
    const c = COMBO[h.combo]!;
    const age = c.ticks - h.t;
    if (age < 6) go(w, h, h.fx * 0.9, h.fy * 0.9);
    if (age === HIT_AT) heroStrike(w);
    if (input.attack) h.next = true;
    // Dodging and skills may always cut an attack short.
    if (input.dodge && h.dodgeWait <= 0) h.t = 0;
    if (--h.t <= 0) { h.action = 'free'; h.comboT = 26; h.combo = (h.combo + 1) % 3; if (!h.next) return dodgeOr(); }
    else return;
  }
  if (h.action === 'hurt' || h.action === 'cast') {
    if (--h.t <= 0) h.action = 'free';
    return;
  }
  dodgeOr();

  function dodgeOr() {
    if (input.dodge && h.dodgeWait <= 0) {
      if (ix || iy) [h.fx, h.fy] = [ix, iy];
      h.action = 'dodge';
      h.t = DODGE.ticks;
      h.safe = Math.max(h.safe, DODGE.ticks);
      h.dodgeWait = DODGE.ticks + DODGE.wait;
      h.block = false;
      h.next = false;
      if (stats.perks.includes('comet')) addZone(w, { side: 'hero', x: h.x, y: h.y, fx: 0, fy: 0, power: stats.skill, wide: 1, element: w.info.element.id, from: 0, r: 0 }, { radius: 24, damage: 16, delay: 14, push: 2, art: 'own' }, h.x, h.y);
      return;
    }
    if (ix || iy) [h.fx, h.fy] = [ix, iy];
    for (const k of ['i', 'o', 'p'] as const) {
      if (!input[k] || ranks[k] < 1 || h.cool[k] > 0 || h.silence > 0) continue;
      h.cool[k] = cooldownTicks(w.info, k);
      aim(w, 130);
      castSkill(w, k);
      return;
    }
    if (input.u && ranks.u > 0 && h.energy >= ENERGY) {
      aim(w, 160);
      w.hold = true;
      w.events.push({ type: 'ultimate', x: h.x, y: h.y });
      return;
    }
    if (input.attack || h.next) {
      h.next = false;
      aim(w, 34);
      h.action = 'attack';
      h.t = COMBO[h.combo]!.ticks;
      h.block = false;
      w.events.push({ type: 'swing', combo: h.combo });
      return;
    }
    const wasBlocking = h.block;
    h.block = Boolean(input.block);
    h.blockT = h.block ? (wasBlocking ? h.blockT + 1 : 0) : 99;
    if (h.block && !wasBlocking) aim(w, 80);
    if (ix || iy) {
      h.moving = true;
      const s = speed * (h.block ? 0.4 : 1);
      if (h.block && wasBlocking) aim(w, 80);
      go(w, h, ix * s, 0);
      go(w, h, 0, iy * s);
    }
  }
}

/** Ends the Ultimate question. When the time ran out, the power turns on the hero instead. */
export function releaseUltimate(w: World, power: number, timeUp = false) {
  if (!w.hold) return;
  w.hold = false;
  const h = w.hero;
  h.energy = 0;
  if (timeUp) {
    // A quarter of the health, but it never beats the hero alone.
    const amount = Math.min(h.hp - 1, Math.round(w.info.stats.maxHp * 0.25));
    h.hp -= amount;
    h.safe = 60;
    w.events.push({ type: 'boom', x: h.x, y: h.y, r: 30, art: 'smoke' }, { type: 'hurt', x: h.x, y: h.y, amount, blocked: false });
    return;
  }
  h.safe = 90;
  castSkill(w, 'u', power);
}

/** Distances to the hero around walls, so monsters can find the way. */
function chart(w: World) {
  const start: [number, number] = [Math.floor(w.hero.x / TILE), Math.floor(w.hero.y / TILE)];
  w.field = new Map([[`${start[0]},${start[1]}`, 0]]);
  const queue = [start];
  for (const [x, y] of queue) {
    const d = w.field.get(`${x},${y}`)!;
    if (d > 15) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const key = `${x + dx},${y + dy}`;
      if (w.field.has(key) || w.blocks.has(key) || !WALKABLE.includes(w.area.grid[y + dy]?.[x + dx] ?? '#')) continue;
      w.field.set(key, d + 1);
      queue.push([x + dx, y + dy]);
    }
  }
}

function walk(w: World, f: Foe, tx: number, ty: number, speed: number) {
  const sky = f.spec.fly ?? false;
  let [dx, dy] = unit(tx - f.x, ty - f.y);
  if (!sky && tx === w.hero.x && ty === w.hero.y && !sees(w, f, w.hero)) {
    const [cx, cy] = [Math.floor(f.x / TILE), Math.floor(f.y / TILE)];
    let best = w.field.get(`${cx},${cy}`) ?? 99;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const d = w.field.get(`${cx + ox},${cy + oy}`) ?? 99;
      if (d < best) { best = d; [dx, dy] = unit((cx + ox) * TILE + 8 - f.x, (cy + oy) * TILE + 9 - f.y); }
    }
  }
  f.walked = go(w, f, dx * speed, 0, 5, sky);
  f.walked = go(w, f, 0, dy * speed, 5, sky) || f.walked;
}

const BLOCKABLE = new Set(['strike', 'shot', 'dash']);

function stepFoe(w: World, f: Foe) {
  const h = w.hero;
  const { spec } = f;
  if (f.flash > 0) f.flash--;
  if (f.chill > 0) f.chill--;
  f.walked = false;
  if (f.burn > 0 && --f.burn % 40 === 0 && awake(f)) {
    const amount = Math.max(1, Math.round(3 * w.info.stats.skill));
    f.hp -= amount;
    w.events.push({ type: 'hit', x: f.x, y: f.y, amount, crit: false, good: 1, foe: f.id, heavy: false });
    if (f.hp <= 0) return fell(w, f);
  }
  const d = dist(f, h);
  if (f.state === 'sleep') {
    if (d < 92 && h.action !== 'dead' && sees(w, f, h)) w.events.push({ type: 'boss', foe: f });
    return;
  }
  if (f.stun > 0) { f.stun--; return; }
  f.frozen = false;
  if (f.flinch > 0) { f.flinch--; return; }
  if (h.action === 'dead') { if (f.state !== 'idle') { f.state = 'idle'; f.dash = null; } return; }
  const slow = f.chill > 0 ? 0.5 : 1;

  // Monsters stop at the light of a campfire.
  if (resting(w) && !spec.boss) { f.state = 'idle'; f.dash = null; return; }
  if (f.state === 'idle') {
    if (d < 108 && sees(w, f, h)) {
      for (const o of w.foes) if (o.state === 'idle' && (o === f || (o.prop === f.prop && dist(o, f) < 90))) { o.state = 'move'; o.wait = 25 + w.rng() * 50; }
    }
    return;
  }
  if (f.state === 'dash' && f.dash) {
    const dash = f.dash;
    const before = { x: f.x, y: f.y };
    go(w, f, dash.vx * slow, 0, 5, spec.fly ?? false);
    go(w, f, 0, dash.vy * slow, 5, spec.fly ?? false);
    const stopped = dist(before, f) < Math.hypot(dash.vx, dash.vy) * slow * 0.4;
    if (dash.trail && dash.left % 5 === 0) addZone(w, casterOf(f), dash.trail, f.x, f.y);
    if (!dash.hit.has(0) && d < spec.radius + 10) { dash.hit.add(0); hurtHero(w, dash.damage, f, { blockable: true, push: 2.5, foe: f }); }
    if (!f.dash) return;
    if (stopped && dash.crash) { w.events.push({ type: 'boom', x: f.x, y: f.y, r: 24, art: 'dust' }); return breakFoe(w, f, 150); }
    if (stopped || --dash.left <= 0) { f.dash = null; f.state = 'rest'; f.t = f.move?.rest ?? 40; }
    return;
  }
  if (f.state === 'rest') {
    if (--f.t <= 0) f.state = 'move';
    return;
  }
  if (f.state === 'wind' && f.move) {
    // The aim is locked a moment before the attack, so a late step aside works.
    if (f.t > 9) [f.fx, f.fy] = unit(h.x - f.x, h.y - f.y);
    if (--f.t > 0) return;
    const move = f.move;
    f.state = 'rest';
    f.t = Math.round(move.rest * (1 - 0.18 * f.phase));
    f.wait = spec.boss ? 8 : 30 + w.rng() * 40;
    for (const part of move.parts) cast(w, casterOf(f), part, f);
    return;
  }

  [f.fx, f.fy] = unit(h.x - f.x, h.y - f.y);
  if (d > 260 && !spec.boss) { f.state = 'idle'; return; }
  if (f.wait > 0) f.wait--;
  const clear = sees(w, f, h);
  const busy = w.foes.filter((o) => o !== f && (o.state === 'wind' || o.state === 'dash') && !o.spec.boss).length;
  // At most two ordinary monsters attack at the same time.
  if (f.wait <= 0 && clear && (spec.boss || busy < 2)) {
    let can = spec.moves.filter((m) => d <= m.range + spec.radius && d >= (m.far ?? 0) && (m.phase ?? 0) <= f.phase && (!m.element || !spec.elements || spec.elements[f.phase]!.includes(m.element)));
    can = can.filter((m) => !m.parts.some((p) => p.do === 'summon' && w.foes.filter((o) => o.hp > 0 && o !== f && o.prop === '').length >= p.max));
    if (can.length > 1) can = can.filter((m) => m.name !== f.last);
    const move = can[Math.floor(w.rng() * can.length)];
    if (move) {
      f.move = move;
      f.last = move.name;
      f.state = 'wind';
      f.t = Math.round(move.wind * (1 - 0.08 * f.phase));
      if (move.element) f.element = move.element;
      if (w.rng() < 0.4) f.side = f.side === 1 ? -1 : 1;
      w.events.push({ type: 'warn', foe: f.id, ...(move.say ? { say: move.say } : {}), blockable: move.parts.every((p) => BLOCKABLE.has(p.do)) });
      return;
    }
  }
  const speed = spec.speed * slow * (1 + 0.12 * f.phase);
  if (d > spec.keep + 6 || !clear) walk(w, f, h.x, h.y, speed);
  else if (d < spec.keep - 16) walk(w, f, f.x * 2 - h.x, f.y * 2 - h.y, speed * 0.8);
  else if (spec.keep > 30) walk(w, f, f.x - f.fy * f.side * 20, f.y + f.fx * f.side * 20, speed * 0.55);
}
const casterOf = (f: Foe): Caster => ({ side: 'foe', x: f.x, y: f.y, fx: f.fx, fy: f.fy, power: f.power, wide: 1, element: f.element, from: f.id, r: f.spec.radius });

function stepShots(w: World) {
  const h = w.hero;
  for (const s of w.shots) {
    s.age++;
    if (s.home > 0) {
      const near = w.foes.filter(awake).sort((a, b) => dist(a, s) - dist(b, s) + ((s.hit.get(a.id) ?? 0) > s.age - 60 ? 200 : 0) - ((s.hit.get(b.id) ?? 0) > s.age - 60 ? 200 : 0))[0];
      const goal = near ?? h;
      const v = Math.hypot(s.vx, s.vy);
      const now = Math.atan2(s.vy, s.vx);
      const turn = Math.atan2(Math.sin(Math.atan2(goal.y - s.y, goal.x - s.x) - now), Math.cos(Math.atan2(goal.y - s.y, goal.x - s.x) - now));
      const a = now + Math.max(-s.home, Math.min(s.home, turn));
      [s.vx, s.vy] = [Math.cos(a) * v, Math.sin(a) * v];
    }
    s.x += s.vx;
    s.y += s.vy;
    let end = s.age >= s.life;
    if (!s.ghost && closed(w, s.x, s.y, true)) end = true;
    if (s.side === 'hero') {
      hitCrystals(w, s, s.r);
      for (const f of w.foes) {
        if (!awake(f) || dist(f, s) > s.r + f.spec.radius) continue;
        const last = s.hit.get(f.id);
        if (last !== undefined && (!s.again || s.age - last < s.again)) continue;
        s.hit.set(f.id, s.age);
        hurtFoe(w, f, s.damage, { push: s.push, effect: s.effect, from: { x: s.x - s.vx * 6, y: s.y - s.vy * 6 }, energy: s.again ? 0 : 1 });
        if (!s.pierce) { end = true; break; }
      }
    } else if (!s.hit.has(0) && dist(h, s) < s.r + 5) {
      const blocking = h.block;
      if (hurtHero(w, s.damage, { x: s.x - s.vx * 4, y: s.y - s.vy * 4 }, { blockable: true, push: s.push, effect: s.effect })) {
        s.hit.set(0, s.age);
        // A perfect block sends the shot back.
        if (blocking && h.blockT <= PERFECT) Object.assign(s, { side: 'hero', vx: -s.vx * 1.4, vy: -s.vy * 1.4, life: s.age + 80, damage: s.damage * 2, hit: new Map(), element: null });
        else if (!s.pierce) end = true;
      }
    }
    if (end) {
      s.life = -1;
      if (s.burst) {
        addZone(w, { side: s.side, x: s.x, y: s.y, fx: 0, fy: 0, power: 1, wide: 1, element: s.element, from: s.from, r: 0 }, { radius: s.burst.radius, damage: s.burst.damage, push: 3, ...(s.effect ? { effect: s.effect } : {}), art: 'dust' }, s.x, s.y);
      }
    }
  }
  w.shots = w.shots.filter((s) => s.life >= 0);
}

function stepZones(w: World) {
  const h = w.hero;
  for (const z of w.zones) {
    if (z.follow) { const c = z.side === 'hero' ? h : w.foes.find((f) => f.id === z.from); if (c) { z.x = c.x; z.y = c.y; } }
    const age = z.age++ - z.delay;
    if (age < 0) continue;
    if (z.pull && age < z.hits * z.every) {
      for (const b of z.side === 'hero' ? w.foes.filter((f) => awake(f) && !f.spec.steady) : [h]) {
        const d = dist(b, z);
        if (d < z.r * 1.5 && d > 4) { const [x, y] = unit(z.x - b.x, z.y - b.y); go(w, b, x * z.pull * 0.4, 0, 5, true); go(w, b, 0, y * z.pull * 0.4, 5, true); }
      }
    }
    if (age % z.every !== 0 || age / z.every >= z.hits) continue;
    w.events.push({ type: 'boom', x: z.x, y: z.y, r: z.r, art: z.art });
    if (z.side === 'hero') {
      hitCrystals(w, z, z.r);
      for (const f of w.foes) if (awake(f) && dist(f, z) < z.r + f.spec.radius) hurtFoe(w, f, z.damage, { push: z.push, effect: z.effect, from: z, energy: z.hits > 1 || z.r > 90 ? 0.3 : 1 });
    } else if (dist(h, z) < z.r + 2) hurtHero(w, z.damage, z, { blockable: false, push: z.push, effect: z.effect });
  }
  w.zones = w.zones.filter((z) => z.age - z.delay < z.hits * z.every - (z.hits === 1 ? z.every - 20 : 0));
}

function stepRings(w: World) {
  const h = w.hero;
  for (const r of w.rings) {
    r.r += r.speed;
    // A pillar or wall between the hero and the sound stops it.
    if (!r.done && Math.abs(dist(h, r) - r.r) < 5) {
      if (!sees(w, r, h)) r.done = true;
      else if (hurtHero(w, r.damage, r, { blockable: false, push: 3, effect: r.effect })) r.done = true;
    }
  }
  w.rings = w.rings.filter((r) => r.r < r.max);
}

function stepAlly(w: World) {
  const a = w.ally;
  if (!a) return;
  const h = w.hero;
  if (a.t > 0) a.t--;
  a.moving = false;
  if (dist(a, h) > 220) { a.x = h.x - h.fx * 12; a.y = h.y - h.fy * 12; }
  const foe = w.foes.filter((f) => awake(f) && f.state !== 'idle' && dist(f, h) < 110).sort((p, q) => dist(p, a) - dist(q, a))[0];
  const goal = foe ?? h;
  const d = dist(a, goal);
  const stop = foe ? foe.spec.radius + 16 : 22;
  if (Math.abs(goal.x - a.x) > 2) a.fx = Math.sign(goal.x - a.x);
  if (d > stop) {
    const [x, y] = unit(goal.x - a.x, goal.y - a.y);
    go(w, a, x * 1.5, 0, 4, true);
    go(w, a, 0, y * 1.5, 4, true);
    a.moving = true;
  } else if (foe && a.t <= 0) {
    a.t = 60;
    hurtFoe(w, foe, 8 * w.info.stats.damage, { push: 1, from: a, energy: 1, element: null });
  }
}

/** One tick. Returns what happened, for sounds, pictures and the story. */
export function step(w: World, input: Input): GameEvent[] {
  w.events = [];
  if (w.hold) return w.events;
  w.tick++;
  w.calm++;
  if (w.tick % 12 === 1) chart(w);
  stepHero(w, input);
  if (!w.hold) {
    for (const f of w.foes) if (f.hp > 0) stepFoe(w, f);
    // Bodies push each other apart.
    for (const [i, a] of w.foes.entries()) for (const b of w.foes.slice(i + 1)) {
      const gap = (a.spec.radius + b.spec.radius) * 0.9 - dist(a, b);
      if (gap <= 0 || a.state === 'sleep' || b.state === 'sleep') continue;
      const [x, y] = unit(a.x - b.x + 0.01, a.y - b.y);
      go(w, a, (x * gap) / 4, 0, 5, a.spec.fly); go(w, a, 0, (y * gap) / 4, 5, a.spec.fly);
      go(w, b, (-x * gap) / 4, 0, 5, b.spec.fly); go(w, b, 0, (-y * gap) / 4, 5, b.spec.fly);
    }
    stepShots(w);
    stepZones(w);
    stepRings(w);
    stepAlly(w);
    if (tileAt(w.area, w.hero.x, w.hero.y) === '^' && spikesUp(w.tick)) hurtHero(w, 8, { x: w.hero.x, y: w.hero.y + 1 }, { blockable: false });
    for (const wall of w.walls) if (--wall.left <= 0 && w.blocks.get(wall.key) === 'wall') w.blocks.delete(wall.key);
    w.walls = w.walls.filter((x) => x.left > 0);
    for (const drop of w.drops) if (++drop.age > 20 && dist(drop, w.hero) < 14 && w.take(drop.loot)) drop.age = -1;
    w.drops = w.drops.filter((x) => x.age >= 0);
  }
  w.foes = w.foes.filter((f) => f.hp > 0);
  return w.events;
}

export function dropLoot(w: World, x: number, y: number, loot: Loot) {
  w.drops.push({ id: w.nextId++, x, y, loot, age: 0 });
}
