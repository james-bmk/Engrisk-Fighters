import { expect, test, type Page } from '@playwright/test';

// Open the built single file directly, exactly as a play-tester would.
const URL = new globalThis.URL('../../dist-e2e/index.html', import.meta.url).href;

declare global {
  interface Window { __test: any }
}

const state = (page: Page) => page.evaluate(() => window.__test.state());

async function begin(page: Page, query = '?seed=5') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL + query);
  await page.evaluate(() => window.__test.openAll());
  await page.getByTestId('mode-arena').click();
  await page.getByTestId('play').click();
  await expect.poll(async () => (await state(page)).phase).toBe('fight');
  return errors;
}

async function openUltimate(page: Page) {
  await expect.poll(async () => (await state(page)).phase).toBe('fight');
  await page.evaluate(() => window.__test.fillUltimate());
  // Retry: the key is ignored while the fighter is being hit.
  await expect(async () => {
    await page.keyboard.press('KeyU');
    await expect(page.getByTestId('challenge')).toBeVisible({ timeout: 300 });
  }).toPass();
}

const correctIndex = (page: Page): Promise<number> => page.evaluate(() => window.__test.challenge().question.answerIndex);

async function unleash(page: Page) {
  const before = (await state(page)).opponent.hp;
  await page.getByTestId('unleash').click();
  await expect.poll(async () => (await state(page)).opponent.hp).toBeLessThan(before);
  return before - (await state(page)).opponent.hp;
}

test('controls move and attack', async ({ page }) => {
  const errors = await begin(page);
  const x = (await state(page)).player.x;
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await state(page)).player.x).toBeGreaterThan(x + 20);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyK');
  await expect.poll(async () => (await state(page)).player.action).toBe('block');
  await page.keyboard.up('KeyK');
  await page.keyboard.press('KeyW');
  await expect.poll(async () => (await state(page)).player.y).toBeGreaterThan(30);
  expect(errors).toEqual([]);
});

test('choosing a boss: each one fights, and a win is remembered', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL + '?seed=5&mode=quick');
  await page.evaluate(() => window.__test.openAll());
  await page.getByTestId('mode-arena').click();
  for (const [i, id] of ['volt', 'grumble', 'vesper', 'nix', 'bramble', 'rivet'].entries()) {
    await page.getByTestId(`boss-${id}`).click();
    await page.getByTestId('play').click();
    await expect.poll(async () => (await state(page)).phase).toBe('fight');
    await expect(page.locator('.panel.opponent')).toContainText(id, { ignoreCase: true });
    // Each boss warns before its first attack.
    await expect.poll(async () => (await state(page)).opponent.move, { intervals: [50] }).not.toBeNull();
    await page.evaluate(() => window.__test.setHp('opponent', 1));
    await expect(async () => {
      await page.keyboard.press('KeyQ');
      expect((await state(page)).winner).toBe('player');
    }).toPass({ timeout: 20_000 });
    await expect(page.getByTestId('results')).toBeVisible();
    await page.getByTestId('to-bosses').click();
    await expect(page.locator('[data-testid^=beaten-]')).toHaveCount(i + 1);
  }
  await page.reload();
  await page.getByTestId('mode-arena').click();
  await expect(page.getByTestId('beaten-vesper')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a full match against the AI ends on its own, then restarts clean', async ({ page }) => {
  const errors = await begin(page, '?seed=5&mode=quick');
  // Stand still and let the AI win: proves a real fight reaches an end.
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 80_000 });
  expect((await state(page)).winner).toBe('opponent');
  await page.getByTestId('again').click();
  const fresh = await state(page);
  expect([fresh.player.hp, fresh.opponent.hp, fresh.player.energy, fresh.winner]).toEqual([130, 264, 0, null]);
  expect(errors).toEqual([]);
});

test('correct answer: full power, and no damage while reading', async ({ page }) => {
  const errors = await begin(page);
  await openUltimate(page);
  const frozen = await state(page);
  await page.waitForTimeout(1500);
  const later = await state(page);
  expect([later.player, later.opponent, later.combatTicks]).toEqual([frozen.player, frozen.opponent, frozen.combatTicks]);
  await page.getByTestId(`option-${await correctIndex(page)}`).click();
  await expect(page.getByTestId('feedback')).toContainText('100%');
  expect(await unleash(page)).toBe(60);
  expect(errors).toEqual([]);
});

test('the 30 second clock: it runs while answering, and running out turns the Ultimate back on the player', async ({ page }) => {
  const errors = await begin(page);
  await openUltimate(page);
  await expect(page.getByTestId('timer')).toHaveText(/^(30|29)$/);
  await expect(page.getByTestId('timer')).toHaveText('28');
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('timer')).toHaveText(/^2[5-8]$/); // the hint does not restart it
  const answers = await page.evaluate(() => window.__test.progress().answers.length);
  await page.evaluate(() => window.__test.setAnswerTicks(30));
  await expect(page.getByTestId('feedback')).toContainText("Time's up");
  await expect(page.getByTestId('timer')).toHaveCount(0);
  expect(await page.evaluate(() => window.__test.progress().answers.length)).toBe(answers);
  const before = await state(page);
  await page.getByTestId('unleash').click();
  // Straight back to the fight: no countdown, no banner.
  await page.waitForFunction(() => window.__test.state().phase === 'fight');
  const after = await state(page);
  expect([before.player.hp - after.player.hp, before.opponent.hp - after.opponent.hp]).toEqual([30, 0]);
  await expect(page.locator('.banner')).toHaveText('');
  expect(errors).toEqual([]);
});

test('hint: reduced power', async ({ page }) => {
  await begin(page);
  await openUltimate(page);
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('hint')).toBeVisible();
  await page.keyboard.press(`Digit${(await correctIndex(page)) + 1}`);
  expect(await unleash(page)).toBe(48);
});

test('two wrong answers still fire a weaker Ultimate; the second question is about another topic', async ({ page }) => {
  await begin(page);
  await openUltimate(page);
  const topic = await page.evaluate(() => window.__test.challenge()!.question.conceptId);
  const right = await correctIndex(page);
  const [a, b] = [0, 1, 2, 3].filter((i) => i !== right);
  await page.getByTestId(`option-${a}`).click();
  await expect(page.getByTestId('hint')).toBeVisible();
  await page.getByTestId(`option-${b}`).click();
  expect(await unleash(page)).toBe(30);
  await openUltimate(page);
  expect(await page.evaluate(() => window.__test.challenge()!.question.conceptId)).not.toBe(topic);
});

test('the second question is typed: the letters go into the box, not to the fight or the hint', async ({ page }) => {
  const errors = await begin(page);
  await openUltimate(page);
  await page.getByTestId(`option-${await correctIndex(page)}`).click();
  await unleash(page);
  await openUltimate(page);
  const answerBox = page.getByTestId('answer');
  await expect(answerBox).toBeFocused();
  await expect(page.getByTestId('timer')).toHaveText(/^(30|29)$/);
  await page.keyboard.type('huh 12');
  await expect(answerBox).toHaveValue('huh 12');
  await expect(page.getByTestId('hint')).toHaveCount(0);
  await page.getByTestId('hint-button').click();
  await expect(page.getByTestId('hint')).toBeVisible();
  await expect(answerBox).toHaveValue('huh 12');
  await answerBox.fill(await page.evaluate(() => window.__test.challenge()!.question.options[0]!));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('feedback')).toContainText('80%');
  expect(await unleash(page)).toBe(48);
  expect(errors).toEqual([]);
});

test('with challenges off the fight still works and Ultimate fires', async ({ page }) => {
  await page.goto(URL);
  await page.evaluate(() => window.__test.openAll());
  await page.getByTestId('mode-arena').click();
  await page.getByTestId('toggle-challenges').click();
  await page.getByTestId('play').click();
  await expect.poll(async () => (await state(page)).phase).toBe('fight');
  await page.evaluate(() => window.__test.fillUltimate());
  await expect(async () => {
    await page.keyboard.press('KeyU');
    expect((await state(page)).opponent.hp).toBe(440 - 48);
  }).toPass();
  await expect(page.getByTestId('challenge')).toHaveCount(0);
});

test('Esc pauses the fight', async ({ page }) => {
  await begin(page);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause')).toBeVisible();
  const frozen = await state(page);
  await page.waitForTimeout(500);
  expect(await state(page)).toEqual(frozen);
  await page.getByTestId('resume').click();
  await expect.poll(async () => (await state(page)).combatTicks).toBeGreaterThan(frozen.combatTicks);
});
