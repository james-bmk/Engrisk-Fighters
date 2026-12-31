import { describe, expect, test } from 'vitest';
import bosses from '../../content/bosses.json';
import { openBosses, UNLOCKS } from '../../src/core/arena/locks';
import { createRng } from '../../src/core/ai/ai';
import { areaSpec, FOES, ITEMS, QUESTS, STORY, WORLD } from '../../src/core/hush/content';
import { questItem } from '../../src/core/hush/loot';
import { acceptQuest, countKill, finishQuest, questCount, questState, running } from '../../src/core/hush/quests';
import { newSave, setFlag } from '../../src/core/hush/save';
import { emptyProgress } from '../../src/core/learning/progress';

const propOf = (path: string) => { const [a, id] = path.split('/') as [string, string]; return areaSpec(a).props.find((p) => p.id === id); };
const quest = (id: string) => QUESTS.find((q) => q.id === id)!;

describe('side quests', () => {
  test('there are ten, each has somebody to give it and every text', () => {
    expect(QUESTS).toHaveLength(10);
    expect(new Set(QUESTS.map((q) => q.id)).size).toBe(10);
    for (const q of QUESTS) {
      expect(propOf(q.giver)?.name, q.id).toBeTruthy();
      for (const lines of [q.start, q.busy, q.end, q.tell?.heard ?? []]) for (const l of lines) expect(l.say && l.vi && l.who, q.id).toBeTruthy();
      expect(q.after).toHaveLength(2);
    }
    // Everybody who only stands there has a quest.
    for (const a of WORLD) for (const p of a.props) if (p.type === 'npc') expect(QUESTS.some((q) => q.giver === `${a.id}/${p.id}`) || p.when, `${a.id}/${p.id}`).toBeTruthy();
  });
  test('each one can be done: what it asks for is in the world', () => {
    for (const q of QUESTS) {
      const t = q.target;
      if ('foe' in t) expect(FOES[t.foe]).toBeDefined();
      if ('foe' in t) expect(WORLD.flatMap((a) => a.props).filter((p) => p.type === 'foes' && p.foe === t.foe).reduce((n, p) => n + (p.count ?? 1), 0), q.id).toBeGreaterThanOrEqual(t.count);
      if ('find' in t) expect(questCount(newSave('A', 'fire'), q)).toEqual([0, t.find]);
      if ('find' in t) expect(WORLD.flatMap((a) => a.props).filter((p) => p.type === 'find' && p.quest === q.id && !p.talk), q.id).toHaveLength(t.find);
      if ('clear' in t) { expect(propOf(t.at), q.id).toBeDefined(); expect(WORLD.some((a) => a.props.some((p) => p.group === t.clear)), q.id).toBe(true); }
      if ('to' in t) { expect(propOf(t.to), q.id).toBeDefined(); expect(q.tell!.options, q.id).toHaveLength(3); }
    }
    for (const a of WORLD) for (const p of a.props) if (p.type === 'find') { expect(quest(p.quest!)).toBeDefined(); if (p.talk) expect(STORY.talks[p.talk]).toBeDefined(); }
  });
  test('a hunt counts only its monster, only while it runs, and stops at the goal', () => {
    const save = newSave('A', 'fire');
    const tom = quest('tom');
    expect(countKill(save, 'bat')).toEqual([]);
    expect(questState(save, tom)).toBe('new');
    acceptQuest(save, tom);
    countKill(save, 'shade');
    expect(questCount(save, tom)).toEqual([0, 8]);
    for (let i = 0; i < 12; i++) countKill(save, 'bat');
    expect(save.quests).toEqual({ tom: 8 });
    expect(questState(save, tom)).toBe('ready');
    finishQuest(save, tom);
    expect(questState(save, tom)).toBe('done');
    expect(running(save)).toEqual([]);
  });
  test('something done before the quest was accepted still counts', () => {
    const save = newSave('A', 'fire');
    setFlag(save, 'clear:golem');
    expect(questState(save, quest('ben'))).toBe('new');
    acceptQuest(save, quest('ben'));
    expect(questState(save, quest('ben'))).toBe('ready');
  });
  test('a quest item is never of the lowest rarity', () => {
    for (let seed = 1; seed < 60; seed++) expect(questItem(ITEMS, 3, 1, createRng(seed)).rarity).toBeGreaterThan(0);
  });
});

describe('Boss Arena locks', () => {
  /** What the game can really set, so that no boss stays closed for ever. */
  const can = (rule: string) => {
    const props = WORLD.flatMap((a) => a.props.map((p) => ({ ...p, area: a.id })));
    const many = /^(\w+)>=(\d+)$/.exec(rule);
    const type = ({ free: 'captive', stone: 'stone' } as Record<string, string>)[many?.[1] ?? ''];
    if (many) return props.filter((p) => p.type === type).length >= Number(many[2]);
    const [kind, id] = rule.split(':');
    return props.some((p) => p.type === kind && (p.foe === id || p.id === id || `${p.area}/${p.id}` === id));
  };
  test('each boss waits for a different part of the story, which exists', () => {
    for (const b of bosses) for (const n of b.unlock.needs) expect(can(n), `${b.id}: ${n}`).toBe(true);
    expect(new Set(bosses.map((b) => b.unlock.goal)).size).toBe(bosses.length);
    expect(bosses.map((b) => b.unlock.chapter).sort()).toEqual([1, 1, 2, 2, 3, 3]);
  });
  test('a boss opens when its part is done, once, and stays open in a new adventure', () => {
    const progress = emptyProgress();
    expect(openBosses(progress)).toEqual([]);
    const save = (progress.hush = newSave('A', 'fire'));
    expect(openBosses(progress)).toEqual([]);
    for (const id of ['mia', 'ben']) setFlag(save, `free:${id}`);
    expect(openBosses(progress)).toEqual([]);
    setFlag(save, 'free:lily');
    expect(openBosses(progress)).toHaveLength(1);
    expect(progress.open).toEqual(['volt']);
    expect(openBosses(progress)).toEqual([]);
    progress.hush = newSave('B', 'water');
    openBosses(progress);
    expect(progress.open).toEqual(['volt']);
  });
  test('a boss beaten before there were locks stays open', () => {
    const progress = { ...emptyProgress(), bosses: ['nix'] };
    openBosses(progress);
    expect(progress.open).toEqual(['nix']);
    expect(Object.keys(UNLOCKS)).toHaveLength(6);
  });
});
