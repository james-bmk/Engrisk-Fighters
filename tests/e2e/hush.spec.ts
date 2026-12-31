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

test('the whole story can be played to the end with the keyboard', async ({ page }) => {
  test.setTimeout(280_000);
  const errors = await open(page);
  const result = await page.evaluate(playHush, { element: 'fire', smart: 0.85, react: 0.5, until: 'none', seconds: 240 });
  expect(result.over, JSON.stringify({ ...result, save: undefined, log: result.log.slice(-6) })).toBe('ending');
  expect(result.save.ending).toBe('name');
  expect(errors).toEqual([]);
});
