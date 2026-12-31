import { expect, test, type Page } from '@playwright/test';
import { playHush } from './hushBot';

const URL = new globalThis.URL('../../dist-e2e/index.html', import.meta.url).href;
const FLAGS = ['told:wake', 'been:village', 'camp:village', 'boss:bellkeeper', 'been:woods', 'skill:o'];

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${URL}?seed=5`);
  await expect(page.getByTestId('mode-hush')).toBeVisible();
  return errors;
}
const begin = (page: Page, element: string, patch: object) => page.evaluate(([e, p]) => window.__test.hush.begin(e, p), [element, patch] as const);
const save = (page: Page) => page.evaluate(() => window.__test.hush.save());
const answer = async (page: Page, right: boolean) => {
  const { typed, index, wrong } = await page.evaluate(() => { const c = window.__test.hush.asking(); return { typed: Boolean(c.question.typed), index: c.question.answerIndex as number, wrong: c.wrongPicks as number[], text: c.question.options[c.question.answerIndex] }; });
  if (!typed) return page.getByTestId(`option-${right ? index : [0, 1, 2, 3].find((i) => i !== index && !wrong.includes(i))}`).click();
  await page.getByTestId('answer').fill(right ? await page.evaluate(() => { const { question } = window.__test.hush.asking(); return question.options[question.answerIndex]; }) : `I do not know ${wrong.length}`);
  await page.getByTestId('check').click();
};
const finish = async (page: Page, right: boolean) => { while (!(await page.getByTestId('unleash').isVisible())) await answer(page, right); };

test('a new player sees the opening, picks an element and a name, walks to the fire, and the game remembers it', async ({ page }) => {
  const errors = await open(page);
  await page.getByTestId('mode-hush').click();
  await page.keyboard.press('Escape');
  await expect(async () => { await page.keyboard.press('Enter'); await expect(page.getByTestId('hush-create')).toBeVisible({ timeout: 300 }); }).toPass();
  for (const e of ['fire', 'water', 'earth', 'wind']) await expect(page.getByTestId(`element-${e}`)).toBeVisible();
  await page.getByTestId('element-water').click();
  await page.getByTestId('hero-name').fill('Test Hero');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('chapter-card')).toContainText('The Silent Village');
  await page.keyboard.press('Enter');
  await expect(page.locator('.dialogue')).toContainText('My name is Echo');
  await page.keyboard.press('KeyV');
  await expect(page.locator('.dialogue')).toContainText('Tôi tên là Echo');
  while (await page.getByTestId('talk-next').isVisible()) await page.keyboard.press('KeyE');
  const start = await page.evaluate(() => window.__test.hush.world().hero.y);
  await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => window.__test.hush.world().hero.y)).toBeLessThan(start - 30);
  await page.keyboard.up('KeyW');
  await page.evaluate(() => void window.__test.hush.use('camp'));
  await expect.poll(async () => (await save(page)).step).toBe(1);
  await page.reload();
  await expect(page.getByTestId('mode-hush')).toContainText('Continue (Test Hero, Level 1)');
  await page.getByTestId('mode-hush').click();
  expect(await save(page)).toMatchObject({ name: 'Test Hero', element: 'water', step: 1, camp: 'village/camp' });
  expect(errors).toEqual([]);
});

test('a chest opens with English: a miss shows the answer and loses nothing, a right answer always gives something', async ({ page }) => {
  const errors = await open(page);
  await begin(page, 'fire', { step: 1, camp: 'village/camp', flags: ['told:wake', 'camp:village'] });
  await page.evaluate(() => void window.__test.hush.use('v1'));
  await expect(page.getByTestId('challenge')).toBeVisible();
  await expect(page.getByTestId('timer')).toHaveCount(0);
  await finish(page, false);
  await expect(page.getByTestId('feedback')).toContainText('Good try');
  await page.getByTestId('unleash').click();
  expect((await save(page)).flags).not.toContain('chest:village/v1');
  await finish(page, true);
  await page.getByTestId('unleash').click();
  await expect(page.getByTestId('reward-next')).toBeVisible();
  await page.keyboard.press('Enter');
  const s = await save(page);
  expect(s.flags).toContain('chest:village/v1');
  expect(s.bag.length + s.coins + (s.potions - 3)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

const FULL = Array.from({ length: 24 }, (_, i) => ({ uid: i + 1, base: 'ember-blade', rarity: 0, level: 1, plus: 0, stats: { damage: 3 } }));
for (const [kind, area, prop, flag] of [['chest', 'village', 'v1', 'chest:village/v1'], ['captive', 'village', 'mia', 'free:mia'], ['door', 'temple', 'door2', 'door:temple/door2']] as const) {
  test(`${kind}: a nonsense answer opens nothing; a guided question decides`, async ({ page }) => {
    const errors = await open(page);
    await page.evaluate(() => { const p = window.__test.progress(); p.lessons = window.__test.topics(); });
    const history = () => page.evaluate(() => window.__test.progress().answers);
    await begin(page, 'fire', { step: 9, level: 9, camp: `${area}/camp`, flags: [...FLAGS, 'been:temple', 'clear:watch'] });
    // Ask until the game meets a sentence it cannot judge.
    let ungraded = false;
    for (let i = 0; i < 60 && !ungraded; i++) {
      await page.evaluate((id) => void window.__test.hush.use(id), prop);
      await expect(page.getByTestId('challenge')).toBeVisible();
      if (await page.getByTestId('check').isVisible()) {
        await page.getByTestId('answer').fill('banana banana banana');
        await page.getByTestId('check').click();
        ungraded = await page.evaluate(() => Boolean(window.__test.hush.asking().result?.review));
      }
      if (!ungraded) await page.getByTestId('leave-question').click();
    }
    expect(ungraded).toBe(true);
    await expect(page.getByTestId('feedback')).toContainText('One more question');
    expect((await save(page)).flags).not.toContain(flag);
    // Kept for the teacher as it was written, and no evidence of anything.
    expect((await history()).at(-1)).toMatchObject({ verdict: 'review', answer: 'banana banana banana' });
    const { xp, coins } = await save(page);
    await page.getByTestId('unleash').click();
    await expect(page.getByTestId('option-0')).toBeVisible();
    await expect(page.getByTestId('hint')).toBeVisible();
    await finish(page, false);
    await expect(page.getByTestId('feedback')).toContainText('Good try');
    await page.getByTestId('unleash').click();
    expect(await save(page)).toMatchObject({ xp, coins });
    expect((await save(page)).flags).not.toContain(flag);
    await finish(page, true);
    await page.getByTestId('unleash').click();
    await expect.poll(async () => (await save(page)).flags).toContain(flag);
    // Only a checked answer without any help counts as done alone.
    for (const r of await history()) if (r.verdict !== 'correct' || r.wrong.length) expect(r.support).not.toBe('independent');
    const evidence = (await history()).filter((r: { verdict: string; support: string }) => r.verdict === 'correct' && r.support === 'independent').length;
    expect(evidence).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}

test('an item from a chest is not lost when the bag is full: it survives a reload and another area, and is given once', async ({ page }) => {
  const errors = await open(page);
  await begin(page, 'fire', { step: 7, level: 5, camp: 'village/camp', camps: ['village/camp', 'woods/camp'], flags: FLAGS, bag: FULL, nextUid: 100 });
  const use = (id: string) => page.evaluate((x) => void window.__test.hush.use(x), id);
  let chest = '';
  for (const id of ['v1', 'v2', 'v3', 'v4']) {
    await use(id);
    await finish(page, true);
    await page.getByTestId('unleash').click();
    await expect(page.getByTestId('reward')).toBeVisible();
    if (await page.getByTestId('reward-note').isVisible()) chest = id;
    if (chest) break;
    await page.getByTestId('reward-next').click();
  }
  expect(chest).not.toBe('');
  const key = `village/${chest}`;
  // The page closes while the reward is still on screen.
  await page.reload();
  await page.getByTestId('mode-hush').click();
  const { held, flags, xp } = await save(page);
  const { uid } = held[key];
  expect(flags).not.toContain(`chest:${key}`);
  await page.evaluate(() => window.__test.hush.enter('woods', 'camp'));
  await page.evaluate(() => window.__test.hush.enter('village', 'camp'));
  await use(chest);
  await expect(page.getByTestId('reward-note')).toBeVisible();
  await page.getByTestId('reward-next').click();
  await page.keyboard.press('KeyB');
  await page.getByTestId('bag-0').click();
  await page.getByRole('button', { name: /Break/ }).click();
  await page.keyboard.press('Escape');
  // No second question and no second XP: it was already earned.
  await use(chest);
  await expect(page.getByTestId('reward-next')).toBeVisible();
  await expect(page.getByTestId('reward-note')).toHaveCount(0);
  await page.getByTestId('reward-next').click();
  await use(chest);
  await expect(page.getByTestId('challenge')).toHaveCount(0);
  await page.reload();
  await page.getByTestId('mode-hush').click();
  const after = await save(page);
  expect(after.bag.filter((i: { uid: number }) => i.uid === uid)).toHaveLength(1);
  expect(after.flags.filter((f: string) => f === `chest:${key}`)).toHaveLength(1);
  expect([after.held, after.xp]).toEqual([{}, xp]);
  expect(errors).toEqual([]);
});

test('several items wait in full-bag chests through death, the menu and a reload, and each is given once', async ({ page }) => {
  const errors = await open(page);
  const item = (uid: number) => ({ ...FULL[0]!, uid });
  await begin(page, 'fire', { step: 7, level: 5, xp: 12, coins: 40, camp: 'village/camp', camps: ['village/camp'], flags: FLAGS, bag: FULL, nextUid: 200, held: { 'village/v1': item(101), 'village/v3': item(102) } });
  // Fall to a monster.
  await page.evaluate(() => { const w = window.__test.hush.world(); const f = w.foes.find((x: { kind: string }) => x.kind === 'shade'); Object.assign(w.hero, { x: f.x + 12, y: f.y, hp: 1, safe: 0 }); });
  await page.getByTestId('wake').click({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => window.__test.hush.busy())).toBe(false);
  const kept = await save(page);
  expect(kept).toMatchObject({ level: 5, xp: 12, coins: 40, area: 'village', camp: 'village/camp' });
  expect([Object.keys(kept.held), kept.bag.length]).toEqual([['village/v1', 'village/v3'], 24]);
  await page.keyboard.press('Escape');
  await page.getByTestId('to-menu').click();
  await page.getByTestId('mode-hush').click();
  await page.reload();
  await page.getByTestId('mode-hush').click();
  expect(await save(page)).toEqual(kept);
  await page.keyboard.press('KeyB');
  for (let i = 0; i < 2; i++) { await page.getByTestId('bag-0').click(); await page.getByRole('button', { name: /Break/ }).click(); }
  await page.keyboard.press('Escape');
  for (const id of ['v1', 'v3']) { await page.evaluate((x) => void window.__test.hush.use(x), id); await page.getByTestId('reward-next').click(); }
  const after = await save(page);
  expect(after.bag.map((i: { uid: number }) => i.uid).filter((u: number) => u > 100)).toEqual([101, 102]);
  expect(after).toMatchObject({ held: {}, xp: 12, level: 5 });
  expect(errors).toEqual([]);
});

test('XP, coins and kills from a fight are still there after closing the page', async ({ page }) => {
  await open(page);
  await begin(page, 'fire', { step: 2, level: 1, ranks: { i: 1, o: 0, p: 0, u: 0 }, camp: 'village/camp', flags: ['told:wake', 'camp:village'] });
  await expect(async () => {
    await page.evaluate(() => { const w = window.__test.hush.world(); const f = w.foes.find((x: { kind: string }) => x.kind === 'shade'); f.hp = 1; Object.assign(w.hero, { x: f.x, y: f.y + 16, fx: 0, fy: -1, hp: 100 }); });
    await page.keyboard.press('KeyJ');
    await expect.poll(async () => (await save(page)).kills, { timeout: 400 }).toBeGreaterThan(0);
  }).toPass();
  const { xp, kills, level } = await save(page);
  await page.reload();
  await page.getByTestId('mode-hush').click();
  expect(await save(page)).toMatchObject({ xp, kills, level });
});

test('the Ultimate clock stops while the game is paused', async ({ page }) => {
  await open(page);
  await begin(page, 'wind', { step: 7, level: 9, ranks: { i: 1, o: 1, p: 1, u: 1 }, camp: 'woods/camp', flags: FLAGS });
  await page.evaluate(() => { window.__test.hush.world().hero.energy = 100; });
  await expect(async () => { await page.keyboard.press('KeyU'); await expect(page.getByTestId('challenge')).toBeVisible({ timeout: 300 }); }).toPass();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('hush-pause')).toBeVisible();
  const left = await page.getByTestId('timer').textContent();
  await page.waitForTimeout(2200);
  expect(await page.getByTestId('timer').textContent()).toBe(left);
  await page.getByTestId('resume').click();
  await expect.poll(async () => Number(await page.getByTestId('timer').textContent())).toBeLessThan(Number(left));
  await finish(page, true);
  await expect(page.getByTestId('feedback')).toContainText('(100%)');
});

for (const element of ['fire', 'water', 'earth', 'wind']) {
  test(`${element}: every skill and the Ultimate work in a real fight, and wait for their cooldown`, async ({ page }) => {
    const errors = await open(page);
    await begin(page, element, { step: 9, level: 9, ranks: { i: 2, o: 2, p: 2, u: 1 }, camp: 'temple/camp2', flags: [...FLAGS, 'been:temple'] });
    const world = (f: string) => page.evaluate((k) => { const { hero, foes } = window.__test.hush.world(); return k === 'hp' ? foes.reduce((n: number, x: { hp: number }) => n + x.hp, 0) : { ...hero.cool, energy: hero.energy }; }, f);
    const total = await world('hp');
    const near = () => page.evaluate(() => { const w = window.__test.hush.world(); const f = w.foes.find((x: { kind: string }) => x.kind === 'guard'); Object.assign(w.hero, { x: f.x, y: f.y + 24, fx: 0, fy: -1, hp: w.info.stats.maxHp }); });
    for (const k of ['i', 'o', 'p']) {
      await expect(async () => { await near(); await page.keyboard.press(`Key${k.toUpperCase()}`); await expect.poll(async () => (await world('cool'))[k], { timeout: 400 }).toBeGreaterThan(0); }).toPass();
    }
    await page.evaluate(() => { window.__test.hush.world().hero.energy = 100; });
    await expect(async () => { await near(); await page.keyboard.press('KeyU'); await expect(page.getByTestId('challenge')).toBeVisible({ timeout: 300 }); }).toPass();
    await finish(page, true);
    await page.getByTestId('unleash').click();
    await expect.poll(async () => (await world('cool')).energy).toBeLessThan(60);
    await expect.poll(() => world('hp')).toBeLessThan(total);
    expect(errors).toEqual([]);
  });
}

test('every door and campfire puts the hero on free ground', async ({ page }) => {
  await open(page);
  await begin(page, 'fire', { step: 13, level: 12, camp: 'fortress/camp', flags: [...FLAGS, 'boss:kai', 'been:cliffs', 'been:temple', 'been:crypt', 'been:fortress'] });
  const bad = await page.evaluate(() => {
    const { hush, places } = window.__test;
    return places().filter(([area, id]: [string, string]) => {
      hush.enter(area, id);
      const w = hush.world();
      const [x, y] = [Math.floor(w.hero.x / 16), Math.floor(w.hero.y / 16)];
      return !'.,_=^'.includes(w.area.grid[y][x]) || w.blocks.has(`${x},${y}`);
    });
  });
  expect(bad).toEqual([]);
});

test('both endings: a wrong sentence explains, a right one ends the story, and the choice is saved', async ({ page }) => {
  const errors = await open(page);
  await begin(page, 'water', { step: 14, level: 13, camp: 'fortress/camp2', camps: ['fortress/camp2'], flags: [...FLAGS, 'boss:kai', 'boss:hush', 'ultimate:stolen', 'ultimate:back', 'been:fortress'] });
  const skip = async (until: string) => { await expect(async () => { const next = page.getByTestId('talk-next'); if (await next.isVisible()) await next.click(); await expect(page.getByTestId(until)).toBeVisible({ timeout: 100 }); }).toPass(); };
  await skip('ending');
  await page.getByTestId('ending-destroy-1').click();
  await expect(page.getByTestId('ending-destroy')).toContainText('will fly');
  await page.getByTestId('ending-destroy-0').click();
  await skip('the-end');
  expect((await save(page)).ending).toBe('destroy');
  await page.getByTestId('other-ending').click();
  await expect(page.getByTestId('talk-next')).toBeVisible();
  // Closing the page here must not lock the story: the choice comes back.
  await page.reload();
  await page.getByTestId('mode-hush').click();
  await skip('ending');
  await page.getByTestId('ending-name-0').click();
  await skip('the-end');
  await page.getByTestId('to-menu').click();
  await page.reload();
  await page.getByTestId('mode-hush').click();
  expect((await save(page)).ending).toBe('name');
  await expect.poll(() => page.evaluate(() => window.__test.hush.busy())).toBe(false);
  expect(errors).toEqual([]);
});

test('a nonsense answer gives an Ultimate only half its power', async ({ page }) => {
  await open(page);
  let ungraded = false;
  for (let i = 0; i < 40 && !ungraded; i++) {
    await begin(page, 'earth', { step: 13, level: 9, ranks: { i: 1, o: 1, p: 1, u: 1 }, camp: 'woods/camp', flags: FLAGS });
    await page.evaluate(() => { window.__test.hush.world().hero.energy = 100; });
    await expect(async () => { await page.keyboard.press('KeyU'); await expect(page.getByTestId('challenge')).toBeVisible({ timeout: 300 }); }).toPass();
    if (!(await page.getByTestId('check').isVisible())) continue;
    await page.getByTestId('answer').fill('banana banana banana');
    await page.getByTestId('check').click();
    ungraded = await page.evaluate(() => Boolean(window.__test.hush.asking().result?.review));
  }
  expect(ungraded).toBe(true);
  await expect(page.getByTestId('feedback')).toHaveText('Compare your answer. (50%)');
  expect(await page.evaluate(() => window.__test.hush.asking().result.power)).toBe(0.5);
});

test('the Ultimate power on the screen is the power in the fight, and the saved answer says the same', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { const p = window.__test.progress(); p.lessons = window.__test.topics(); window.__test.hush.manual(true); });
  const fight = async (how: 'alone' | 'hint' | 'retry' | 'missed') => {
    await begin(page, 'fire', { step: 9, level: 9, ranks: { i: 1, o: 1, p: 1, u: 1 }, camp: 'temple/camp2', flags: [...FLAGS, 'been:temple'] });
    const total = await page.evaluate(() => {
      const w = window.__test.hush.world();
      const foe = w.foes.find((x: { kind: string }) => x.kind === 'guard');
      w.foes = [foe];
      foe.hp = 1e6;
      w.info.stats.crit = 0;
      Object.assign(w.hero, { x: foe.x, y: foe.y + 24, fx: 0, fy: -1, energy: 100, safe: 999 });
      return w.foes[0].hp;
    });
    await page.keyboard.press('KeyU');
    await page.evaluate(() => window.__test.hush.step(3));
    await expect(page.getByTestId('challenge')).toBeVisible();
    // A wrong sentence can be one the game cannot judge, which has its own test. A wrong option is always wrong.
    if ((how === 'retry' || how === 'missed') && (await page.getByTestId('check').isVisible())) return null;
    const before = await page.evaluate(() => window.__test.progress().answers.length);
    if (how === 'hint') await page.getByTestId('hint-button').click();
    if (how === 'retry') await answer(page, false);
    await finish(page, how !== 'missed');
    const text = await page.getByTestId('feedback').textContent();
    // Picking an option for a sentence the student should write is on purpose not saved as an answer.
    if ((await page.evaluate(() => window.__test.progress().answers.length)) === before) return null;
    const record = await page.evaluate(() => window.__test.progress().answers.at(-1));
    await page.getByTestId('unleash').click();
    await expect.poll(() => page.evaluate(() => window.__test.hush.busy())).toBe(false);
    const left = await page.evaluate(() => { window.__test.hush.step(240); return window.__test.hush.world().foes[0].hp; });
    return { text, damage: total - left, verdict: record.verdict, support: record.support };
  };
  const recorded = async (how: Parameters<typeof fight>[0]) => { for (let i = 0; i < 30; i++) { const r = await fight(how); if (r) return r; } throw new Error(`No recorded question: ${how}`); };
  const alone = await recorded('alone');
  expect(alone).toMatchObject({ text: expect.stringContaining('(100%)'), verdict: 'correct', support: 'independent' });
  expect(alone.damage).toBeGreaterThan(0);
  for (const [how, percent, verdict, support] of [['hint', 80, 'correct', 'hint'], ['retry', 80, 'correct', 'retry'], ['missed', 50, 'incorrect', 'revealed']] as const) {
    const result = await recorded(how);
    expect(result, how).toMatchObject({ text: expect.stringContaining(`(${percent}%)`), verdict, support });
    expect(Math.abs(result.damage / alone.damage - percent / 100), `${how}: ${result.damage} of ${alone.damage}`).toBeLessThan(0.05);
  }
});

for (const how of ['correct', 'missed', 'timeout'] as const) {
  test(`${how} Ultimate: topic results and question history are saved at once, before the screen is closed`, async ({ page }) => {
    await open(page);
    await page.evaluate(() => { window.__test.progress().lessons = window.__test.topics(); });
    await begin(page, 'fire', { step: 7, level: 9, ranks: { i: 1, o: 1, p: 1, u: 1 }, camp: 'woods/camp', flags: FLAGS });
    const ultimate = async () => {
      await page.evaluate(() => { window.__test.hush.world().hero.energy = 100; });
      await expect(async () => { await page.keyboard.press('KeyU'); await expect(page.getByTestId('challenge')).toBeVisible({ timeout: 300 }); }).toPass();
    };
    await ultimate();
    // A wrong option is always wrong. A wrong sentence can be one the game cannot judge.
    while (how === 'missed' && (await page.getByTestId('check').isVisible())) {
      await finish(page, true);
      await page.getByTestId('unleash').click();
      await ultimate();
    }
    const topics = (await save(page)).topics;
    if (how === 'timeout') await page.evaluate(() => { for (let i = 0; i < 60 * 31; i++) window.__test.hush.clock(); });
    else await finish(page, how === 'correct');
    await expect(page.getByTestId('unleash')).toBeVisible();
    const learned = () => page.evaluate(() => { const p = window.__test.progress(); return JSON.parse(JSON.stringify({ topics: p.hush.topics, arena: p.arena, answers: p.answers })); });
    const before = await learned();
    if (how === 'timeout') expect(before.topics).toEqual(topics);
    else expect(before.topics).not.toEqual(topics);
    expect(before.arena.length).toBeGreaterThan(0);
    await page.reload();
    await expect(page.getByTestId('mode-hush')).toBeVisible();
    expect(await learned()).toEqual(before);
  });
}

test('when the 30 seconds of an Ultimate run out, it hits the hero back', async ({ page }) => {
  await open(page);
  await begin(page, 'earth', { step: 7, level: 9, ranks: { i: 1, o: 1, p: 1, u: 1 }, camp: 'woods/camp', flags: FLAGS });
  await page.evaluate(() => { window.__test.hush.world().hero.energy = 100; });
  await expect(async () => { await page.keyboard.press('KeyU'); await expect(page.getByTestId('challenge')).toBeVisible({ timeout: 300 }); }).toPass();
  await expect(page.getByTestId('timer')).toBeVisible();
  const before = await page.evaluate(() => window.__test.hush.world().hero.hp);
  // The question stops the fight, but not its own clock.
  await page.evaluate(() => { for (let i = 0; i < 60 * 31; i++) window.__test.hush.step(1), window.__test.hush.clock(); });
  await page.getByTestId('unleash').click();
  await expect.poll(() => page.evaluate(() => window.__test.hush.world().hero.hp)).toBeLessThan(before);
});

test('bag, skills, map and pause work with the keyboard and the mouse', async ({ page }) => {
  const errors = await open(page);
  const sword = { uid: 1, base: 'ember-blade', rarity: 1, level: 5, plus: 0, stats: { damage: 26 } };
  await begin(page, 'wind', { step: 7, level: 5, points: 1, ranks: { i: 1, o: 1, p: 0, u: 0 }, camp: 'woods/camp', camps: ['village/camp', 'woods/camp'], flags: FLAGS, bag: [sword] });
  await page.keyboard.press('KeyB');
  await page.getByTestId('bag-0').click();
  await page.getByTestId('wear').click();
  expect((await save(page)).equip.weapon.uid).toBe(1);
  await page.keyboard.press('KeyT');
  await page.getByTestId('improve-i').click();
  expect(await save(page)).toMatchObject({ points: 0, ranks: { i: 2 } });
  await page.keyboard.press('KeyM');
  await page.getByRole('button', { name: /Village Square/ }).click();
  await expect.poll(async () => (await save(page)).area).toBe('village');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('hush-pause')).toBeVisible();
  await page.getByTestId('to-menu').click();
  // The other modes still work after the adventure.
  await page.getByTestId('mode-arena').click();
  await page.getByTestId('play').click();
  await expect.poll(async () => (await page.evaluate(() => window.__test.state())).phase).toBe('fight');
  expect(errors).toEqual([]);
});

test('a key held while walking through a door keeps working on the other side', async ({ page }) => {
  await open(page);
  await begin(page, 'fire', { step: 10, level: 9, camp: 'temple/camp', flags: [...FLAGS, 'boss:kai', 'been:temple'] });
  const y = () => page.evaluate(() => window.__test.hush.world().hero.y);
  await page.keyboard.down('KeyS');
  await page.evaluate(() => window.__test.hush.enter('temple', 'in'));
  const start = await y();
  // The key stays down and is not pressed again: tapping J, for example, ends its auto-repeat.
  await expect.poll(y).toBeGreaterThan(start + 4);
  await page.keyboard.up('KeyS');
  // The simulated player holds keys the same way. It once stood still for ever at this door.
  const result = await page.evaluate(playHush, { element: 'fire', smart: 1, react: 0.5, until: 'been:cliffs', seconds: 60, patch: { step: 10, level: 9, ranks: { i: 3, o: 2, p: 2, u: 1 }, camp: 'temple/camp', flags: [...FLAGS, 'boss:kai', 'been:temple'] } });
  expect(result.over, JSON.stringify(result.log)).toBe('been:cliffs');
});

test('beating the last boss leads to the ending', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(playHush, {
    element: 'fire', smart: 0.85, react: 0.5, until: 'none', seconds: 70,
    patch: { step: 13, level: 12, ranks: { i: 4, o: 3, p: 3, u: 2 }, camp: 'fortress/camp2', camps: ['fortress/camp', 'fortress/camp2'], flags: [...FLAGS, 'boss:kai', 'been:cliffs', 'been:fortress', 'ultimate:stolen', 'ultimate:back', 'door:fortress/door2', 'clear:yard'] },
  });
  expect(result.over, JSON.stringify({ stats: result.stats, log: result.log.slice(-6) })).toBe('ending');
});

for (const element of ['fire', 'water', 'earth', 'wind']) {
  test(`${element}: the whole story can be played to the end with the keyboard`, async ({ page }) => {
    test.setTimeout(280_000);
    const errors = await open(page);
    // The same seed plays the same game every time, on a fast and on a slow computer.
    const result = await page.evaluate(playHush, { element, smart: 0.85, react: 0.5, until: 'none', seconds: 240, seed: 1 });
    expect(result.over, JSON.stringify({ ...result, save: undefined, log: result.log.slice(-6) })).toBe('ending');
    expect(result.save.ending).toBe('name');
    // The test once ran out of time because it waited for a drawing at every step, which is slow without a graphics card.
    expect(result.stats.ticks / result.stats.draws).toBeGreaterThan(12);
    expect(errors).toEqual([]);
  });
}

const use = (page: Page, id: string) => page.evaluate((x) => void window.__test.hush.use(x), id);
/** Reads everything that is said, until the hero can move again. */
const read = async (page: Page) => {
  await expect(async () => {
    const next = page.locator('[data-testid=talk-next], [data-testid=chapter-next], [data-testid=reward-next]');
    if (await next.count()) await next.first().click({ timeout: 500 }).catch(() => {});
    expect(await page.evaluate(() => window.__test.hush.busy())).toBe(false);
  }).toPass({ intervals: [40] });
};
const FREED = ['free:mia', 'free:ben', 'free:lily', 'boss:kai', 'been:cliffs'];

test('all ten side quests can be taken, done and handed in, and each pays once', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page);
  await begin(page, 'fire', { step: 7, level: 5, camp: 'village/camp', camps: ['village/camp', 'woods/camp', 'cliffs/camp'], flags: [...FLAGS, ...FREED] });
  await read(page);
  const go = async (area: string) => { await page.evaluate((a) => window.__test.hush.enter(a, 'camp'), area); await read(page); };
  const list: [id: string, area: string, finds: string[], clear?: string][] = [
    ['mia', 'village', ['box1']], ['ben', 'village', [], 'golem'], ['lily', 'village', ['note1', 'note2', 'note3']], ['tom', 'village', []],
    ['ivy', 'woods', []], ['noah', 'woods', ['box1']], ['sam', 'woods', [], 'queen'],
    ['rosa', 'cliffs', []], ['max', 'cliffs', ['gear1', 'gear2', 'gear3', 'gear4']], ['nina', 'cliffs', []],
  ];
  let now = '';
  for (const [i, [id, area, finds, clear]] of list.entries()) {
    if (area !== now) await go((now = area));
    await use(page, id);
    await expect(page.locator('.dialogue')).toBeVisible();
    await read(page);
    await expect(page.getByTestId('hush-side')).toBeVisible();
    for (const f of finds) await use(page, f);
    await page.evaluate(([q, group]) => {
      const s = window.__test.hush.save();
      if (group) s.flags.push(`clear:${group}`);
      if (['tom', 'ivy', 'rosa'].includes(q!)) s.quests[q!] = 8;
    }, [id, clear ?? ''] as const);
    if (id === 'nina') {
      await go('village');
      await use(page, 'mia');
      await page.getByTestId('tell-2').click();
      await expect(page.getByTestId('tell')).toContainText('Nina nói');
      await page.getByTestId('tell-0').click();
      await read(page);
      await go('cliffs');
    }
    const before = await save(page);
    await use(page, id);
    if (!['mia', 'noah', 'nina'].includes(id)) { await finish(page, true); await page.getByTestId('unleash').click(); }
    await read(page);
    const after = await save(page);
    expect(after.flags, id).toContain(`quest:${id}`);
    expect(after.coins, id).toBeGreaterThan(before.coins);
    // Handing in again gives only a chat.
    await use(page, id);
    await read(page);
    expect((await save(page)).coins, id).toBe(after.coins);
    await page.keyboard.press('KeyQ');
    await expect(page.getByTestId('quest-count')).toHaveText(`${i + 1} / 10`);
    await page.keyboard.press('Escape');
  }
  await expect(page.getByTestId('hush-side')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a side quest survives a reload; a wrong box gives nothing; a full bag keeps the reward waiting', async ({ page }) => {
  const errors = await open(page);
  await begin(page, 'fire', { step: 7, level: 5, camp: 'village/camp', camps: ['village/camp'], flags: [...FLAGS, ...FREED], bag: FULL, nextUid: 100 });
  await read(page);
  expect(await page.evaluate(() => window.__test.hush.shown())).not.toContain('box1');
  await use(page, 'mia');
  await read(page);
  await page.reload();
  await page.getByTestId('mode-hush').click();
  await read(page);
  await use(page, 'box2');
  await expect(page.locator('.dialogue')).toContainText('not the right box');
  await read(page);
  expect((await save(page)).flags).not.toContain('find:village/box1');
  await use(page, 'box1');
  await use(page, 'mia');
  await expect(page.locator('.dialogue')).toContainText('Make room in your bag');
  await read(page);
  expect((await save(page)).flags).not.toContain('quest:mia');
  await page.evaluate(() => window.__test.hush.save().bag.pop());
  await use(page, 'mia');
  // The page closes while the reward is still being told.
  await expect(page.locator('.dialogue')).toBeVisible();
  await page.reload();
  await page.getByTestId('mode-hush').click();
  await read(page);
  const after = await save(page);
  expect(after.flags).toContain('quest:mia');
  expect(after.bag.filter((i: { uid: number }) => i.uid >= 100)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('Boss Arena: bosses are locked until their part of the story, and stay open in a new adventure', async ({ page }) => {
  const errors = await open(page);
  await page.getByTestId('mode-arena').click();
  await expect(page.locator('[data-testid^=locked-]')).toHaveCount(6);
  await expect(page.getByTestId('play')).toHaveCount(0);
  await page.getByTestId('boss-nix').click();
  await expect(page.getByTestId('boss-tip')).toContainText("Break Kai's mask (The Voice Thief, Chapter 2)");
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('arena-story')).toBeVisible();
  await page.reload();
  await begin(page, 'fire', { step: 7, level: 5, camp: 'village/camp', flags: [...FLAGS, 'free:mia', 'free:ben', 'free:lily'] });
  await read(page);
  await use(page, 'camp');
  await expect(page.locator('body')).toContainText('Boss Arena: Volt is open!');
  await page.evaluate(() => window.__test.hush.begin('water', {}));
  await page.reload();
  await page.getByTestId('mode-arena').click();
  await expect(page.locator('[data-testid^=locked-]')).toHaveCount(4);
  // An open boss is chosen already.
  await page.getByTestId('play').click();
  await expect.poll(async () => (await page.evaluate(() => window.__test.state())).phase).toBe('fight');
  await page.reload();
  await page.getByTestId('mode-arena').click();
  await page.getByTestId('boss-rivet').click();
  await expect(page.getByTestId('play')).toHaveCount(0);
  await page.getByTestId('arena-story').click();
  await expect.poll(() => page.evaluate(() => window.__test.hush.world()?.area.spec.id)).toBe('village');
  expect(errors).toEqual([]);
});

test('the goal arrow keeps to one of two stones on a river bank, and changes when the other is much nearer', async ({ page }) => {
  await open(page);
  await begin(page, 'fire', { step: 7, level: 5, camp: 'woods/camp', camps: ['woods/camp'], flags: [...FLAGS, 'stone:s1'] });
  await read(page);
  const goals = await page.evaluate(() => {
    const { hush } = window.__test;
    hush.manual(true);
    const w = hush.world();
    const [a, b] = ['s2', 's3'].map((id) => w.area.spec.props.find((p: { id: string }) => p.id === id));
    const at = (part: number) => { w.hero.x = 16 * (a.x + (b.x - a.x) * part); w.hero.y = 16 * (a.y + (b.y - a.y) * part); return hush.goal(); };
    return [0.1, 0.45, 0.55, 0.45, 0.9, 0.55, 0.45].map(at);
  });
  expect(goals).toEqual(['s2', 's2', 's2', 's2', 's3', 's3', 's3']);
});
