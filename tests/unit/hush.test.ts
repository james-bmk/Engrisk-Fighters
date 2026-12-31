import { describe, expect, test } from 'vitest';
import { createRng } from '../../src/core/ai/ai';
import { areaSpec, ELEMENTS, FOES, ITEMS, STORY, WORLD } from '../../src/core/hush/content';
import { advantage, createWorld, ENERGY, placeProps, releaseUltimate, spawnFoe, step, type GameEvent, type Input, type World } from '../../src/core/hush/engine';
import { addToBag, BAG_SIZE, breakDown, chestLoot, claimChest, heroStats, monsterLoot, rollItem, sell, statOf, upgrade, wear } from '../../src/core/hush/loot';
import { blockedTiles, buildArea, centre, reachable, TILE, WALKABLE } from '../../src/core/hush/map';
import { activeRanks, advanceStory, allTrue, flagOf, gainXp, isOpen, isTrue, newSave, setFlag, unlockSkill, upgradeSkill, weakTopics, noteTopic, xpToNext, type HushSave } from '../../src/core/hush/save';
import type { AreaSpec, Element, Prop, SkillKey } from '../../src/core/hush/types';

const FLAT: AreaSpec = { id: 'flat', name: '', vi: '', theme: 'cave', chapter: 1, level: 1, w: 30, h: 30, fill: '_', ops: [], props: [] };
const NONE: Input = { x: 0, y: 0 };
function arena(element: Element = 'fire', o: { ranks?: Partial<Record<SkillKey, number>>; spec?: AreaSpec; seed?: number } = {}) {
  const save = newSave('Test', element);
  const w = createWorld({ area: buildArea(o.spec ?? FLAT), at: { x: 240, y: 240 }, info: { element: ELEMENTS.find((e) => e.id === element)!, ranks: { i: 1, o: 1, p: 1, u: 1, ...o.ranks }, stats: { ...heroStats(save), crit: 0 } }, hp: 100, energy: 0, foes: FOES, elements: ELEMENTS, hurtBy: 1, ally: false, take: () => true, rng: createRng(o.seed ?? 3) });
  w.hero.safe = 0;
  return w;
}
const run = (w: World, ticks: number, input: Input | ((t: number) => Input) = NONE) => {
  const events: GameEvent[] = [];
  for (let t = 0; t < ticks; t++) events.push(...step(w, typeof input === 'function' ? input(t) : input));
  return events;
};

describe('world', () => {
  test.each(WORLD.map((a) => [a.id, a] as const))('%s: everything can be reached on foot, with every door open', (_, spec) => {
    const area = buildArea(spec);
    const entry = spec.props.find((p) => p.type === 'exit')!;
    const closed = new Set(spec.props.flatMap((p) => blockedTiles(p).map(([x, y]) => `${x},${y}`)));
    const seen = reachable(area, entry.x + ((entry.w ?? 1) >> 1), entry.y, closed);
    for (const p of spec.props) {
      const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(`${p.x + dx!},${p.y + dy!}`));
      expect(near || p.type === 'house' || p.type === 'lamp', `${spec.id}/${p.id}`).toBe(true);
      if (p.type === 'foes' || p.type === 'boss' || p.type === 'exit') expect(WALKABLE, `${spec.id}/${p.id}`).toContain(area.grid[p.y]![p.x]);
    }
  });
  test.each(WORLD.flatMap((a) => a.props.filter((p) => p.type === 'door').map((p) => [`${a.id}/${p.id}`, a, p] as const)))('%s cannot be walked around', (_, spec, door) => {
    const entry = spec.props.find((p) => p.type === 'exit')!;
    const closed = new Set(Array.from({ length: door.w ?? 1 }, (_, i) => `${door.x + i},${door.y}`));
    const seen = reachable(buildArea(spec), entry.x + ((entry.w ?? 1) >> 1), entry.y, closed);
    const middle = door.x + ((door.w ?? 1) >> 1);
    expect([seen.has(`${middle},${door.y + 1}`), seen.has(`${middle},${door.y - 1}`)]).toEqual([true, false]);
  });
  test('exits lead to places that exist, ids are unique, and every talk is written', () => {
    for (const a of WORLD) {
      expect(new Set(a.props.map((p) => p.id)).size).toBe(a.props.length);
      for (const p of a.props) {
        if (p.type === 'exit') expect(areaSpec(p.to!).props.some((q) => q.id === p.at)).toBe(true);
        if (p.foe) expect(FOES[p.foe]).toBeDefined();
        if (p.talk) expect(STORY.talks[p.talk]).toBeDefined();
        if (p.type === 'captive') expect(STORY.talks[`free-${p.id}`]).toBeDefined();
        if (p.type === 'boss') { expect(STORY.talks[`boss-${p.foe}`]).toBeDefined(); expect(STORY.talks[`after-${p.foe}`]).toBeDefined(); }
      }
    }
    for (const s of STORY.steps) {
      if (s.start) expect(STORY.talks[s.start], s.start).toBeDefined();
      for (const id of [s.prop ?? []].flat()) expect(areaSpec(s.area).props.some((p) => p.id === id), `${s.id}: ${id}`).toBe(true);
    }
    for (const f of Object.values(FOES)) for (const m of f.moves) for (const p of m.parts) if (p.do === 'summon') expect(FOES[p.foe]).toBeDefined();
  });
  test('the story can be finished in order, and a locked road opens only when its step is done', () => {
    // Plays the story as a logic puzzle: go where it is open, do what is there, until nothing is left.
    const save = newSave('A', 'fire');
    const areas = new Map(WORLD.map((a) => [a.id, buildArea(a)]));
    const at = new Map<string, Set<string>>();
    const key = (a: string, p: Prop) => `${a}/${p.id}`;
    const explore = () => {
      const starts: [string, number, number][] = [['village', 28, 33]];
      const seenExit = new Set<string>();
      at.clear();
      for (const [id, x, y] of starts) {
        setFlag(save, `been:${id}`);
        const spec = areaSpec(id);
        const closed = new Set(spec.props.filter((p) => allTrue(save, p.when)).flatMap((p) => [...blockedTiles(p), ...(p.type === 'door' && !isOpen(save, id, p) ? Array.from({ length: p.w ?? 1 }, (_, i) => [p.x + i, p.y] as [number, number]) : [])].map(([a, b]) => `${a},${b}`)));
        const seen = reachable(areas.get(id)!, x, y, closed);
        at.set(id, new Set([...(at.get(id) ?? []), ...seen]));
        for (const p of spec.props) {
          const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(`${p.x + dx!},${p.y + dy!}`));
          if (!near || !allTrue(save, p.when)) continue;
          if (p.type === 'exit' && allTrue(save, p.needs) && !seenExit.has(key(id, p))) {
            seenExit.add(key(id, p));
            const to = areaSpec(p.to!).props.find((q) => q.id === p.at)!;
            starts.push([p.to!, to.x + ((to.w ?? 1) >> 1), to.y]);
          }
          if (p.type === 'camp') setFlag(save, `camp:${id}`);
          if (p.type === 'foes') { save.stepKills += 1; if (p.group) setFlag(save, `clear:${p.group}`); }
          if (p.type === 'captive') setFlag(save, `free:${p.id}`);
          if (p.type === 'stone') setFlag(save, `stone:${p.id}`);
          if (p.type === 'crystal') setFlag(save, `crystal:${p.id}`);
          if (p.type === 'shrine') unlockSkill(save, p.skill!);
          if (p.type === 'key' && !save.flags.includes(key(id, p))) { setFlag(save, key(id, p)); save.keys += 1; }
          if (p.type === 'door' && p.lock && allTrue(save, p.needs) && !isOpen(save, id, p)) { if (p.lock === 'rune') setFlag(save, flagOf(id, p)); else if (save.keys) { save.keys -= 1; setFlag(save, flagOf(id, p)); } }
          if (p.type === 'boss') setFlag(save, `boss:${p.foe}`);
        }
      }
    };
    expect(allTrue(save, areaSpec('village').props.find((p) => p.id === 'to-woods')!.needs)).toBe(false);
    const order: string[] = [];
    for (let round = 0; round < 40 && save.step < STORY.steps.length; round++) { explore(); order.push(...advanceStory(save, STORY.steps).map((s) => s.id)); }
    expect(order).toEqual(STORY.steps.slice(1).map((s) => s.id));
    expect(save.step).toBe(STORY.steps.length);
    expect([save.ranks, activeRanks(save).u]).toEqual([{ i: 1, o: 1, p: 1, u: 1 }, 0]);
    setFlag(save, 'ultimate:back');
    expect(activeRanks(save).u).toBe(1);
  });
});

describe('chests', () => {
  const item = (uid: number) => rollItem(ITEMS, 3, uid, createRng(uid));
  const reload = (save: HushSave): HushSave => JSON.parse(JSON.stringify(save));
  test('with a full bag the item waits in the chest, also after reloading, and is given once', () => {
    let save = newSave('A', 'fire');
    for (let i = 1; i <= BAG_SIZE; i++) save.bag.push(item(i));
    const prize = item(99);
    expect(claimChest(save, ITEMS, 'village/v1', { item: prize })).toBe('held');
    expect(save.flags).not.toContain('chest:village/v1');
    save = reload(save);
    expect(save.held).toEqual({ 'village/v1': prize });
    // Trying again while the bag is still full changes nothing.
    expect(claimChest(save, ITEMS, 'village/v1', { item: save.held!['village/v1']! })).toBe('held');
    expect(save.bag).toHaveLength(BAG_SIZE);
    sell(save, 1);
    expect(claimChest(save, ITEMS, 'village/v1', { item: save.held!['village/v1']! })).toBe('given');
    save = reload(save);
    expect([save.held, save.bag.filter((i) => i.uid === 99).length, save.flags.filter((f) => f === 'chest:village/v1').length]).toEqual([{}, 1, 1]);
    expect(claimChest(save, ITEMS, 'village/v1', { item: prize })).toBe('empty');
    expect(save.bag.filter((i) => i.uid === 99)).toHaveLength(1);
  });
  test('chests are kept apart, and a save from before this rule still works', () => {
    const save = newSave('A', 'fire');
    expect('held' in save).toBe(false);
    expect(claimChest(save, ITEMS, 'village/v1', { coins: 30 })).toBe('given');
    expect(claimChest(save, ITEMS, 'mine/c1', { potions: 2 })).toBe('given');
    expect([save.coins, save.potions, save.flags]).toEqual([30, 5, ['chest:village/v1', 'chest:mine/c1']]);
  });
});

describe('loot', () => {
  const rng = createRng(11);
  test('monsters drop something 10% of the time', () => {
    const drops = Array.from({ length: 20000 }, () => monsterLoot(ITEMS, 5, 1, rng)).filter(Boolean).length;
    expect(drops / 20000).toBeCloseTo(0.1, 1);
    expect(Math.abs(drops / 20000 - 0.1)).toBeLessThan(0.01);
  });
  test('a chest is never empty, and half of them hold equipment', () => {
    const all = Array.from({ length: 20000 }, () => chestLoot(ITEMS, 5, 1, rng));
    expect(Math.abs(all.filter((l) => 'item' in l).length / 20000 - 0.5)).toBeLessThan(0.015);
    expect(all.every((l) => 'item' in l || ('coins' in l ? l.coins > 0 : l.potions > 0))).toBe(true);
  });
  test('rarity adds stats, and a legendary has a power', () => {
    const items = Array.from({ length: 3000 }, (_, i) => rollItem(ITEMS, 4, i, rng));
    for (const i of items) { expect(Object.keys(i.stats)).toHaveLength(1 + i.rarity); expect(Boolean(i.perk)).toBe(i.rarity === 2); }
    expect(new Set(items.map((i) => i.base)).size).toBe(ITEMS.bases.length);
  });
  test('wearing swaps, changes the numbers, and never loses an item', () => {
    const save = newSave('A', 'earth');
    const make = (uid: number) => ({ uid, base: 'ember-blade', rarity: 0 as const, level: 1, plus: 0, stats: { damage: 10 * uid } });
    addToBag(save, make(1)); addToBag(save, make(2));
    const before = heroStats(save).damage;
    wear(save, ITEMS, 1);
    expect(heroStats(save).damage).toBeCloseTo(before * 1.1);
    wear(save, ITEMS, 2);
    expect(save.equip.weapon!.uid).toBe(2);
    expect(save.bag.map((i) => i.uid)).toEqual([1]);
    sell(save, 2); breakDown(save, 2);
    expect(save.equip.weapon!.uid).toBe(2);
    breakDown(save, 1);
    expect([save.bag.length, save.dust]).toEqual([0, 1]);
    expect(upgrade(save, save.equip.weapon!)).toBe(false);
    save.dust = 50;
    for (let i = 0; i < 8; i++) upgrade(save, save.equip.weapon!);
    expect(save.equip.weapon!.plus).toBe(5);
    expect(statOf(save.equip.weapon!, 'damage')).toBe(30);
  });
  test('a full bag refuses more', () => {
    const save = newSave('A', 'wind');
    for (let i = 0; i < BAG_SIZE; i++) expect(addToBag(save, rollItem(ITEMS, 1, i, rng))).toBe(true);
    expect(addToBag(save, rollItem(ITEMS, 1, 99, rng))).toBe(false);
  });
});

describe('growing', () => {
  test('levels give skill points; only found skills can be improved, up to rank 5', () => {
    const save = newSave('A', 'water');
    expect(gainXp(save, xpToNext(1) + xpToNext(2))).toBe(2);
    expect([save.level, save.points, save.xp]).toEqual([3, 2, 0]);
    expect(upgradeSkill(save, 'i')).toBe(false);
    unlockSkill(save, 'i');
    expect(upgradeSkill(save, 'i')).toBe(true);
    save.points = 20;
    for (let i = 0; i < 9; i++) upgradeSkill(save, 'i');
    expect([save.ranks.i, save.points]).toEqual([5, 17]);
  });
  test('rules in the content are understood', () => {
    const save = newSave('A', 'water');
    save.flags = ['free:mia', 'free:ben'];
    save.stepKills = 4;
    expect([isTrue(save, 'free>=2'), isTrue(save, 'free>=3'), isTrue(save, 'kills>=4'), isTrue(save, '!boss:kai'), isTrue(save, 'skill:o')]).toEqual([true, false, true, true, false]);
  });
  test('a topic is weak while half of its last answers were missed', () => {
    const save = newSave('A', 'water');
    noteTopic(save, 'past-simple', false); noteTopic(save, 'passive', true);
    expect(weakTopics(save)).toEqual(['past-simple']);
    noteTopic(save, 'past-simple', true); noteTopic(save, 'past-simple', true);
    expect(weakTopics(save)).toEqual([]);
  });
});

describe('fighting', () => {
  test('a campfire is safe, until the hero attacks from it', () => {
    const w = arena('fire', { spec: { ...FLAT, props: [{ id: 'camp', type: 'camp', x: 15, y: 13 } as Prop] } });
    placeProps(w, () => true, () => true, () => false);
    const foe = spawnFoe(w, 'shade', w.hero.x + 30, w.hero.y);
    foe.state = 'move';
    run(w, 400);
    expect([w.hero.hp, foe.state]).toEqual([100, 'idle']);
    run(w, 200, (t) => ({ x: foe.x > w.hero.x + 12 ? 1 : 0, y: 0, attack: t % 20 === 0 }));
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(foe.state).not.toBe('idle');
  });
  test('J hits what is in front, three hits make a combo', () => {
    const w = arena();
    const foe = spawnFoe(w, 'golem', 240, 262);
    foe.state = 'move'; foe.wait = 9999;
    const hits = run(w, 70, { ...NONE, attack: true }).filter((e) => e.type === 'hit');
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect((hits[2] as { amount: number }).amount).toBeGreaterThan((hits[0] as { amount: number }).amount);
  });
  test('blocking cuts damage, a perfect block takes none, a roll avoids it', () => {
    const attack = (input: (t: number) => Input) => {
      const w = arena();
      const foe = spawnFoe(w, 'shade', 240, 256);
      foe.state = 'wind'; foe.move = FOES.shade!.moves[0]!; foe.t = 28;
      const events = run(w, 40, input);
      return { hp: w.hero.hp, events };
    };
    expect(attack(() => NONE).hp).toBe(91);
    expect(attack(() => ({ ...NONE, block: true })).hp).toBe(98);
    const perfect = attack((t) => ({ ...NONE, block: t > 20 }));
    expect(perfect.hp).toBe(100);
    expect(perfect.events.some((e) => e.type === 'perfect')).toBe(true);
    expect(attack((t) => ({ x: 0, y: -1, dodge: t === 22 })).hp).toBe(100);
  });
  test('a pillar stops the Bell Keeper\'s sound wave', () => {
    const ring = (pillar: boolean) => {
      const w = arena('fire', { spec: pillar ? { ...FLAT, ops: [['rect', 'O', 14, 11, 2, 1]] } : FLAT });
      w.rings.push({ id: 1, x: 240, y: 120, r: 6, speed: 2, max: 220, damage: 20, done: false, from: 0 });
      run(w, 90);
      return w.hero.hp;
    };
    expect([ring(false), ring(true)]).toEqual([80, 100]);
  });
  test('each element beats one and loses to one', () => {
    for (const e of ELEMENTS) {
      expect(ELEMENTS.filter((o) => advantage(ELEMENTS, e.id, o.id) > 1)).toHaveLength(1);
      expect(ELEMENTS.filter((o) => advantage(ELEMENTS, e.id, o.id) < 1)).toHaveLength(1);
    }
    for (const e of ELEMENTS) {
      const kai = spawnFoe(arena(e.id), 'kai', 200, 200);
      expect(advantage(ELEMENTS, kai.element, e.id)).toBe(1.3);
    }
  });
  test.each(ELEMENTS.flatMap((e) => (['i', 'o', 'p'] as const).map((k) => [e.id, k] as const)))('%s: skill %s works, waits, and needs to be found first', (element, key) => {
    const w = arena(element);
    const foe = spawnFoe(w, 'golem', 240, 270);
    foe.state = 'move'; foe.wait = 9999;
    const events = run(w, 90, { ...NONE, [key]: true });
    expect(events.filter((e) => e.type === 'cast')).toHaveLength(1);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(w.hero.cool[key]).toBeGreaterThan(0);
    const locked = arena(element, { ranks: { [key]: 0 } });
    expect(run(locked, 30, { ...NONE, [key]: true }).some((e) => e.type === 'cast')).toBe(false);
  });
  test.each(ELEMENTS.map((e) => [e.id] as const))('%s: the Ultimate waits for the answer, then hurts; more power hurts more', (element) => {
    const damage = (power: number) => {
      const w = arena(element);
      w.hero.energy = ENERGY;
      const foe = spawnFoe(w, 'golem', 240, 275);
      foe.maxHp = foe.hp = 5000; foe.state = 'move'; foe.wait = 9999;
      expect(run(w, 1, { ...NONE, u: true }).some((e) => e.type === 'ultimate')).toBe(true);
      const { tick } = w;
      run(w, 50);
      expect([w.tick, foe.hp]).toEqual([tick, 5000]);
      releaseUltimate(w, power);
      expect(w.hero.energy).toBe(0);
      run(w, 200);
      return 5000 - foe.hp;
    };
    expect(damage(1)).toBeGreaterThan(40);
    expect(damage(1)).toBeGreaterThan(damage(0.5));
  });
  test('when the time runs out the Ultimate turns back, but cannot beat the hero', () => {
    const w = arena();
    w.hero.energy = ENERGY; w.hero.hp = 10;
    run(w, 1, { ...NONE, u: true });
    releaseUltimate(w, 0.5, true);
    expect([w.hero.hp, w.hero.energy, w.zones.length]).toEqual([1, 0, 0]);
  });
  test('beating a group is announced once, and doors follow the rules', () => {
    const crypt = buildArea(areaSpec('crypt'));
    const save = newSave('A', 'fire');
    const w = arena('fire', { spec: areaSpec('crypt') });
    w.area = crypt;
    Object.assign(w.hero, centre({ x: 22, y: 30 }));
    const place = () => placeProps(w, (p) => allTrue(save, p.when), (p) => allTrue(save, p.needs) && !p.lock, () => false);
    place();
    expect(w.blocks.get('22,23')).toBe('door1');
    for (const f of w.foes) if (f.group === 'hall') { f.hp = f.maxHp = 1; f.x = w.hero.x; f.y = w.hero.y - 20; }
    const events: GameEvent[] = [];
    for (let i = 0; i < 1500 && !events.some((e) => e.type === 'clear'); i++) { w.hero.hp = 100; events.push(...step(w, { ...NONE, attack: true })); }
    expect(events.filter((e) => e.type === 'clear')).toEqual([{ type: 'clear', group: 'hall' }]);
    setFlag(save, 'clear:hall');
    place();
    expect(w.blocks.has('22,23')).toBe(false);
  });
});

/** A simple player: walks up, hits, rolls away from red warnings, uses skills when ready. `skill` is how often it reacts. */
function fightBoss(element: Element, boss: string, area: string, level: number, react: number, hurtBy: number, seed: number) {
  const save = newSave('Bot', element);
  save.level = level;
  const spec = areaSpec(area);
  const prop = spec.props.find((p) => p.foe === boss)!;
  const rng = createRng(seed);
  const at = centre({ x: prop.x, y: prop.y + 4 });
  const rank = Math.min(5, 1 + Math.floor(level / 4));
  const w = createWorld({ area: buildArea(spec), at, info: { element: ELEMENTS.find((e) => e.id === element)!, ranks: { i: rank, o: rank, p: rank, u: rank }, stats: heroStats(save) }, hp: 9999, energy: 0, foes: FOES, elements: ELEMENTS, hurtBy, ally: boss === 'hush', take: () => true, rng: createRng(seed + 7) });
  const c = centre(prop);
  const foe = spawnFoe(w, boss, c.x, c.y, prop.id);
  let potions = 3;
  let plan = false;
  for (let t = 0; t < TPS_LIMIT; t++) {
    const h = w.hero;
    if (h.action === 'dead') return { win: false, ticks: t, left: foe.hp / foe.maxHp };
    if (foe.hp <= 0) return { win: true, ticks: t, left: 0 };
    if (h.hp < w.info.stats.maxHp * 0.35 && potions-- > 0) h.hp += w.info.stats.maxHp * 0.4;
    const target = w.foes[0] ?? foe;
    const [dx, dy] = [target.x - h.x, target.y - h.y];
    const d = Math.hypot(dx, dy);
    const danger = w.zones.find((z) => z.side === 'foe' && Math.hypot(z.x - h.x, z.y - h.y) < z.r + 8);
    if (t % 20 === 0) plan = rng() < react;
    const input: Input = { x: Math.abs(dx) > 6 ? Math.sign(dx) : 0, y: Math.abs(dy) > 6 ? Math.sign(dy) : 0 };
    if (danger && plan) { input.x = Math.sign(h.x - danger.x) || 1; input.y = Math.sign(h.y - danger.y); input.dodge = true; }
    else if (w.foes.some((f) => f.state === 'wind' && f.t < 8) && plan && d < 60) input.block = true;
    else if (d < 30) { input.x = input.y = 0; input.attack = t % 3 === 0; }
    if (d < 90) { input.i = true; input.o = plan; input.p = d < 45; input.u = true; }
    step(w, input);
    if (w.hold) releaseUltimate(w, 0.8);
  }
  return { win: false, ticks: TPS_LIMIT, left: foe.hp / foe.maxHp };
}
const TPS_LIMIT = 60 * 60 * 6;


describe('balance (simulated players only)', () => {
  test.each([['bellkeeper', 'crypt', 5], ['kai', 'temple', 9], ['hush', 'fortress', 13]] as const)('%s can be beaten on Easy with every element, and is not over at once', (boss, area, level) => {
    for (const { id } of ELEMENTS) {
      const runs = Array.from({ length: 8 }, (_, i) => fightBoss(id, boss, area, level, 0.5, 0.6, i * 31 + 5));
      const wins = runs.filter((r) => r.win);
      if (process.env.SHOW) console.log(boss, id, `${wins.length}/8`, 'seconds', wins.map((r) => Math.round(r.ticks / 60)).join(' '), 'left', runs.filter((r) => !r.win).map((r) => r.left.toFixed(2)).join(' '));
      expect(wins.length, `${boss} ${id}`).toBeGreaterThanOrEqual(5);
      expect(Math.min(...wins.map((r) => r.ticks)) / 60).toBeGreaterThan(15);
    }
  });
});
