import { SKILL_KEYS, type Element, type Item, type Prop, type SkillKey, type Slot, type Step } from './types';

export type Level = 'easy' | 'normal' | 'hard';
/** The whole adventure. Kept inside the learning progress, in this browser only. */
export interface HushSave {
  v: 1;
  name: string;
  element: Element;
  difficulty: Level;
  area: string;
  /** The campfire to wake up at, and all campfires found, as "area/camp". */
  camp: string;
  camps: string[];
  level: number;
  xp: number;
  points: number;
  /** 0 means not found yet. */
  ranks: Record<SkillKey, number>;
  coins: number;
  dust: number;
  potions: number;
  keys: number;
  equip: Record<Slot, Item | null>;
  bag: Item[];
  nextUid: number;
  /** Items still inside chests that were solved with a full bag, by "area/chest". Older saves have none. */
  held?: Record<string, Item>;
  /** Side quests that were accepted, with the monsters beaten for them. Older saves have none. */
  quests?: Record<string, number>;
  /** Everything that happened once: "chest:v1", "boss:kai", "free:mia"... */
  flags: string[];
  step: number;
  /** Monsters beaten since this step began, and in total. */
  stepKills: number;
  kills: number;
  /** Results per topic, newest last, so weak topics come back more often. */
  topics: Record<string, number[]>;
  ending: 'destroy' | 'name' | null;
}

export const MAX_LEVEL = 25;
export const MAX_RANK = 5;

export const newSave = (name: string, element: Element, difficulty: Level = 'easy'): HushSave => ({
  v: 1, name: name.trim().slice(0, 14) || 'Hero', element, difficulty, area: 'village', camp: 'village/start', camps: [], level: 1, xp: 0, points: 0,
  ranks: { i: 0, o: 0, p: 0, u: 0 }, coins: 0, dust: 0, potions: 3, keys: 0, equip: { weapon: null, armor: null, boots: null, charm: null }, bag: [], nextUid: 1,
  flags: [], step: 0, stepKills: 0, kills: 0, topics: {}, ending: null,
});

export const xpToNext = (level: number) => Math.round(35 * level ** 1.35);

/** Adds XP. Every level gives one skill point. Returns how many levels were gained. */
export function gainXp(save: HushSave, xp: number): number {
  let gained = 0;
  save.xp += xp;
  while (save.level < MAX_LEVEL && save.xp >= xpToNext(save.level)) {
    save.xp -= xpToNext(save.level);
    save.level += 1;
    save.points += 1;
    gained += 1;
  }
  return gained;
}

export function upgradeSkill(save: HushSave, key: SkillKey): boolean {
  if (save.points < 1 || save.ranks[key] < 1 || save.ranks[key] >= MAX_RANK) return false;
  save.points -= 1;
  save.ranks[key] += 1;
  return true;
}
export const unlockSkill = (save: HushSave, key: SkillKey) => { save.ranks[key] = Math.max(1, save.ranks[key]); };

export const has = (save: HushSave, flag: string) => save.flags.includes(flag);
export const setFlag = (save: HushSave, flag: string) => { if (!has(save, flag)) save.flags.push(flag); };

/** "boss:kai", "!boss:kai", "free>=3" (three flags that start with "free:"), "kills>=4", "skill:o". */
export function isTrue(save: HushSave, rule: string): boolean {
  if (rule.startsWith('!')) return !isTrue(save, rule.slice(1));
  const count = /^(\w+)>=(\d+)$/.exec(rule);
  if (count) return (count[1] === 'kills' ? save.stepKills : save.flags.filter((f) => f.startsWith(`${count[1]}:`)).length) >= Number(count[2]);
  const skill = /^skill:([iopu])$/.exec(rule);
  if (skill && SKILL_KEYS.includes(skill[1] as SkillKey)) return save.ranks[skill[1] as SkillKey] > 0;
  return has(save, rule);
}
export const allTrue = (save: HushSave, rules: readonly string[] = []) => rules.every((r) => isTrue(save, r));

/** What is remembered about one thing in one area: "chest:crypt/c1". */
export const flagOf = (area: string, p: Pick<Prop, 'type' | 'id'>) => `${p.type}:${area}/${p.id}`;
export const isOpen = (save: HushSave, area: string, p: Prop) => (p.lock ? has(save, flagOf(area, p)) : allTrue(save, p.needs));
/** The Ultimate is stolen for a while in Chapter 3. */
export const activeRanks = (save: HushSave): Record<SkillKey, number> => ({ ...save.ranks, u: has(save, 'ultimate:stolen') && !has(save, 'ultimate:back') ? 0 : save.ranks.u });

/** Moves the story on. Returns the steps that have just begun. */
export function advanceStory(save: HushSave, steps: readonly Step[]): Step[] {
  const begun: Step[] = [];
  while (save.step < steps.length && allTrue(save, steps[save.step]!.done)) {
    save.step += 1;
    save.stepKills = 0;
    const next = steps[save.step];
    if (!next) break;
    if (next.gives) unlockSkill(save, next.gives);
    for (const flag of next.sets ?? []) setFlag(save, flag);
    begun.push(next);
  }
  return begun;
}

/** Remembers the last results of a topic. The weakest topics are asked more. */
export function noteTopic(save: HushSave, concept: string, right: boolean) {
  save.topics[concept] = [...(save.topics[concept] ?? []), right ? 1 : 0].slice(-4);
}
export const weakTopics = (save: HushSave) => Object.entries(save.topics).filter(([, r]) => r.filter((x) => x === 0).length * 2 >= r.length).map(([id]) => id);
