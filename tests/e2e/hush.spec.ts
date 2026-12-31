import { expect, test, type Page } from '@playwright/test';
import { playHush } from './hushBot';

const URL = new globalThis.URL('../../dist-e2e/index.html', import.meta.url).href;
const FLAGS = ['told:wake', 'been:village', 'camp:village', 'boss:bellkeeper', 'been:woods', 'skill:o'];

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${URL}?seed=5`);
  await expect(page.getByTestId('open-hush')).toBeVisible();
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
  await page.getByTestId('open-hush').click();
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
  await expect(page.getByTestId('open-hush')).toContainText('Continue (Test Hero, Level 1)');
  await page.getByTestId('open-hush').click();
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
    await page.getByTestId('unleash').click();
    await expect(page.getByTestId('option-0')).toBeVisible();
    await expect(page.getByTestId('hint')).toBeVisible();
    await finish(page, false);
    await expect(page.getByTestId('feedback')).toContainText('Good try');
    await page.getByTestId('unleash').click();
    expect((await save(page)).flags).not.toContain(flag);
    await finish(page, true);
    await page.getByTestId('unleash').click();
    await expect.poll(async () => (await save(page)).flags).toContain(flag);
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
  await page.getByTestId('open-hush').click();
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
  await page.getByTestId('open-hush').click();
  const after = await save(page);
  expect(after.bag.filter((i: { uid: number }) => i.uid === uid)).toHaveLength(1);
  expect(after.flags.filter((f: string) => f === `chest:${key}`)).toHaveLength(1);
  expect([after.held, after.xp]).toEqual([{}, xp]);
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
  // The keyboard repeats the held key.
  await page.keyboard.down('KeyS');
  await expect.poll(y).toBeGreaterThan(start + 4);
  await page.keyboard.up('KeyS');
  // The simulated player does the same: it leaves the temple, where it once stood still for ever.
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

test('the whole story can be played to the end with the keyboard', async ({ page }) => {
  test.setTimeout(280_000);
  const errors = await open(page);
  const result = await page.evaluate(playHush, { element: 'fire', smart: 0.85, react: 0.5, until: 'none', seconds: 240 });
  expect(result.over, JSON.stringify({ ...result, save: undefined, log: result.log.slice(-6) })).toBe('ending');
  expect(result.save.ending).toBe('name');
  // The test once ran out of time because it waited for a drawing at every step, which is slow without a graphics card.
  expect(result.stats.ticks / result.stats.draws).toBeGreaterThan(12);
  expect(errors).toEqual([]);
});
