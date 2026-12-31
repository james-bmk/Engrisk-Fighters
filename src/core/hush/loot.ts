import type { HushSave } from './save';
import { SLOTS, type HeroStats, type Item, type ItemData, type Perk, type Slot, type StatKey } from './types';

export const BAG_SIZE = 24;
export const MAX_PLUS = 5;
type Rng = () => number;

const pick = <T>(list: readonly T[], rng: Rng) => list[Math.floor(rng() * list.length)]!;
export const baseOf = (data: ItemData, item: Item) => data.bases.find((b) => b.id === item.base)!;
export const nameOf = (data: ItemData, item: Item) => {
  const base = baseOf(data, item);
  return { name: item.rarity === 2 ? base.legend[0] : base.name, vi: item.rarity === 2 ? base.legend[1] : base.vi };
};

export function rollItem(data: ItemData, level: number, uid: number, rng: Rng): Item {
  const base = pick(data.bases, rng);
  let roll = rng();
  let rarity = data.rarity.findIndex((r) => (roll -= r.chance) < 0);
  if (rarity < 0) rarity = 0;
  const { power, extra } = data.rarity[rarity]!;
  const grow = (1 + 0.07 * (level - 1)) * power;
  const stats: Item['stats'] = { [base.main]: Math.round(base.value * grow * (0.9 + rng() * 0.2)) };
  const rest = (Object.keys(data.stats) as StatKey[]).filter((s) => s !== base.main);
  for (let i = 0; i < extra; i++) {
    const [stat] = rest.splice(Math.floor(rng() * rest.length), 1);
    stats[stat!] = Math.max(1, Math.round(data.stats[stat!].roll * grow * (0.7 + rng() * 0.5)));
  }
  return { uid, base: base.id, rarity: rarity as Item['rarity'], level, plus: 0, stats, ...(rarity === 2 ? { perk: base.legend[2] } : {}) };
}

export type Loot = { item: Item } | { potions: number } | { coins: number };

/** A beaten monster leaves something behind 10% of the time. Most of it is equipment. */
export function monsterLoot(data: ItemData, level: number, uid: number, rng: Rng): Loot | null {
  if (rng() >= data.monsterDrop) return null;
  return rng() < 0.75 ? { item: rollItem(data, level, uid, rng) } : { potions: 1 };
}

/** A chest is never empty: half the time equipment, otherwise coins or potions. */
export function chestLoot(data: ItemData, level: number, uid: number, rng: Rng): Loot {
  if (rng() < data.chestGear) return { item: rollItem(data, level, uid, rng) };
  return rng() < 0.5 ? { potions: 2 } : { coins: 25 + level * 5 };
}

/** Each plus adds a tenth. */
/** What a side quest gives: always at least the second rarity. */
export function questItem(data: ItemData, level: number, uid: number, rng: Rng): Item {
  for (let i = 0; i < 60; i++) { const item = rollItem(data, level, uid, rng); if (item.rarity > 0) return item; }
  return rollItem(data, level, uid, rng);
}

export const statOf = (item: Item, key: StatKey) => Math.round((item.stats[key] ?? 0) * (1 + item.plus * 0.1));
export const sellPrice = (item: Item) => Math.round((6 + item.level * 2) * [1, 2.5, 6][item.rarity]!);
export const dustOf = (item: Item) => [1, 3, 8][item.rarity]! + item.plus;
export const upgradeCost = (item: Item) => (item.plus + 1) * [2, 3, 5][item.rarity]!;

export function heroStats(save: Pick<HushSave, 'level' | 'equip'>): HeroStats {
  const worn = SLOTS.map((s) => save.equip[s]).filter((i): i is Item => Boolean(i));
  const sum = (key: StatKey) => worn.reduce((n, i) => n + statOf(i, key), 0) / 100;
  const level = 1 + 0.06 * (save.level - 1);
  return {
    maxHp: 100 + 8 * (save.level - 1) + Math.round(sum('hp') * 100),
    damage: level * (1 + sum('damage')),
    skill: level * (1 + sum('skill')),
    armor: Math.min(0.6, sum('armor')),
    speed: 1 + Math.min(0.4, sum('speed')),
    haste: Math.min(0.5, sum('haste')),
    crit: Math.min(0.6, 0.05 + sum('crit')),
    perks: [...new Set(worn.flatMap((i): Perk[] => (i.perk ? [i.perk] : [])))],
  };
}

const at = (save: HushSave, uid: number) => save.bag.findIndex((i) => i.uid === uid);

/** Puts an item into the bag. False when the bag is full. */
export function addToBag(save: HushSave, item: Item): boolean {
  if (save.bag.length >= BAG_SIZE) return false;
  save.bag.push(item);
  return true;
}
/**
 * Gives what a solved chest holds, once. With a full bag the item stays in the chest, saved
 * with the game, and the chest stays closed until there is room.
 */
export function claimChest(save: HushSave, data: ItemData, chest: string, loot: Loot): 'given' | 'held' | 'empty' {
  const flag = `chest:${chest}`;
  if (save.flags.includes(flag)) return 'empty';
  if ('item' in loot) {
    if (!addToBag(save, loot.item)) { save.held = { ...save.held, [chest]: loot.item }; return 'held'; }
  } else if ('potions' in loot) save.potions = Math.min(data.potion.max, save.potions + loot.potions);
  else save.coins += loot.coins;
  if (save.held) delete save.held[chest];
  save.flags.push(flag);
  return 'given';
}
/** Wears an item. What was worn before goes back into its place in the bag. */
export function wear(save: HushSave, data: ItemData, uid: number) {
  const i = at(save, uid);
  if (i < 0) return;
  const item = save.bag[i]!;
  const { slot } = baseOf(data, item);
  const old = save.equip[slot];
  save.equip[slot] = item;
  save.bag.splice(i, 1, ...(old ? [old] : []));
}
export function takeOff(save: HushSave, slot: Slot): boolean {
  const item = save.equip[slot];
  if (!item || !addToBag(save, item)) return false;
  save.equip[slot] = null;
  return true;
}
/** Selling gives coins; breaking gives dust for upgrades. Only things in the bag, never what is worn. */
export function sell(save: HushSave, uid: number) {
  const i = at(save, uid);
  if (i >= 0) save.coins += sellPrice(save.bag.splice(i, 1)[0]!);
}
export function breakDown(save: HushSave, uid: number) {
  const i = at(save, uid);
  if (i >= 0) save.dust += dustOf(save.bag.splice(i, 1)[0]!);
}
export function upgrade(save: HushSave, item: Item): boolean {
  const cost = upgradeCost(item);
  if (item.plus >= MAX_PLUS || save.dust < cost) return false;
  save.dust -= cost;
  item.plus += 1;
  return true;
}
export function buyPotion(save: HushSave, data: ItemData): boolean {
  if (save.coins < data.potion.price || save.potions >= data.potion.max) return false;
  save.coins -= data.potion.price;
  save.potions += 1;
  return true;
}
