import { expect, test, type Page } from '@playwright/test';

const URL = new globalThis.URL('../../dist-e2e/index.html', import.meta.url).href;

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL + '?seed=5');
  await expect(page.getByTestId('home')).toBeVisible();
  return errors;
}

const type = async (page: Page, text: string) => {
  await page.getByTestId('answer').fill(text);
  await page.keyboard.press('Enter');
};

/** Walks with the real keyboard until the player is close to a map position. */
async function walkTo(page: Page, place: string, path: [number, number][]) {
  for (const [x, y] of path) {
    await expect(async () => {
      const at = await page.evaluate(() => window.__test.village());
      const [dx, dy] = [x - at.x, y - at.y];
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      const key = Math.abs(dx) >= 5 ? (dx > 0 ? 'KeyD' : 'KeyA') : dy > 0 ? 'KeyS' : 'KeyW';
      await page.keyboard.down(key);
      await page.waitForTimeout(Math.min(500, Math.max(20, (Math.abs(Math.abs(dx) >= 5 ? dx : dy) / 78) * 900)));
      await page.keyboard.up(key);
      throw new Error(`still walking to ${place}: ${at.x}, ${at.y} -> ${x}, ${y}`);
    }).toPass({ intervals: [30], timeout: 20_000 });
  }
  await expect.poll(async () => (await page.evaluate(() => window.__test.village())).near).toBe(place);
  await page.keyboard.press('KeyE');
}

const talk = async (page: Page, lines: number) => {
  for (let i = 0; i < lines; i++) {
    const text = await page.getByTestId('speech').textContent();
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('speech').filter({ hasText: text! })).toHaveCount(0);
  }
};
const lesson = async (page: Page) => {
  await expect(page.getByTestId('lesson')).toBeVisible();
  while (await page.getByTestId('lesson').count()) await page.getByTestId('lesson-next').click();
};

test('Adventure: the whole mission, from the first talk to the reward', async ({ page }) => {
  const errors = await open(page);
  await page.getByTestId('mode-adventure').click();
  await page.getByTestId('mission-lantern-gate').click();
  await expect(page.getByTestId('goal')).toContainText('Mia');

  await walkTo(page, 'mia', [[95, 119]]);
  await talk(page, 3);
  await lesson(page);
  await type(page, 'I will open the festival gate tonight');
  await expect(page.getByTestId('feedback')).toContainText('luyện "going to"');
  await type(page, "I'm going to open the festival gate tonight.");
  await expect(page.getByTestId('verdict')).toContainText('You fixed it');
  await page.keyboard.press('Enter');
  await talk(page, 1);
  await expect(page.getByTestId('plan')).toContainText("I'm going to open the festival gate tonight.");

  await walkTo(page, 'board', [[121, 116], [121, 98]]);
  await talk(page, 1);
  await lesson(page);
  await expect(page.getByTestId('notice')).toContainText('kept under the bridge');
  await page.getByTestId('notice-close').click();

  // Looking in the wrong place explains itself and does not move the mission on.
  await walkTo(page, 'well', [[121, 116], [90, 116], [90, 160], [76, 160]]);
  await expect(page.getByTestId('speech')).toContainText('cleaned every Monday');
  await talk(page, 1);
  await expect(page.getByTestId('goal')).toContainText('crystal');

  await walkTo(page, 'bridge', [[90, 160], [90, 114], [240, 110]]);
  await talk(page, 1);
  await walkTo(page, 'tree', [[285, 108]]);
  await talk(page, 1);
  await walkTo(page, 'robot', [[285, 110], [166, 110], [166, 70], [184, 70]]);
  await talk(page, 1);
  await type(page, 'The lanterns are lit by Mia every night');
  await page.getByTestId('continue').click();
  await talk(page, 1);
  await type(page, 'The gate is opened by the robot for the festival');
  await page.getByTestId('continue').click();
  await talk(page, 1);

  await walkTo(page, 'mia', [[166, 70], [166, 119], [95, 119]]);
  await talk(page, 1);
  await lesson(page);
  await type(page, "It's going to rain soon!");
  await page.getByTestId('continue').click();
  await talk(page, 2);
  await expect(page.getByTestId('mission-done')).toBeVisible();
  await expect(page.getByTestId('mission-xp')).toContainText('+100 XP');
  await expect(page.getByTestId('made').locator('li')).toHaveCount(4);

  // Straight on to the Arena, which still works.
  await page.getByTestId('fight-boss').click();
  await page.getByTestId('play').click();
  await expect.poll(async () => page.evaluate(() => window.__test.state().phase)).toBe('fight');
  expect(errors).toEqual([]);
});

test('Adventure keeps the finished steps after closing the page, and Esc pauses a dialogue', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.__test.progress().mission['lantern-gate'] = { step: 2, done: false, sentences: ['My sentence.'] };
    localStorage.setItem('engrisk-fighters:trial-progress:v1', JSON.stringify(window.__test.progress()));
  });
  await page.reload();
  await page.getByTestId('mode-adventure').click();
  await page.getByTestId('mission-lantern-gate').click();
  await expect(page.getByTestId('goal')).toContainText('crystal');
  await walkTo(page, 'mia', [[95, 119]]);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause')).toBeVisible();
  await page.keyboard.press('KeyE');
  await page.getByTestId('resume').click();
  await expect(page.getByTestId('dialogue')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByTestId('to-menu').click();
  await expect(page.getByTestId('home')).toBeVisible();
});

test('Dojo: a new topic is explained first, then all four exercise types work', async ({ page }) => {
  const errors = await open(page);
  await page.getByTestId('mode-dojo').click();
  await expect(page.getByTestId('topic-present-perfect')).toContainText('Coming Soon');
  await page.getByTestId('topic-be-going-to').click();
  await page.getByTestId('train-recognize').click();
  await lesson(page);

  // 1. Multiple Choice, by keyboard.
  await page.keyboard.press('Digit2');
  await expect(page.getByTestId('feedback')).toContainText('Not yet');
  await page.keyboard.press('Digit1');
  await expect(page.getByTestId('verdict')).toBeVisible();
  await page.keyboard.press('Enter');
  await page.getByTestId('quit').click();

  // 2. Fill in the Blank. Game keys such as A, D, J, K, L, U must reach the text box.
  await page.getByTestId('train-construct').click();
  await page.getByTestId('answer').pressSequentially('adjkluwsev');
  await expect(page.getByTestId('answer')).toHaveValue('adjkluwsev');
  await type(page, 'IS  going to visit');
  await expect(page.getByTestId('verdict')).toContainText('alone');
  await page.keyboard.press('Enter');

  // 3. Sentence Building, with all hints and the answer shown.
  await expect(page.getByTestId('cues')).toContainText('golf');
  for (let i = 1; i <= 3; i++) {
    await page.getByTestId('hint').click();
    await expect(page.getByTestId('hints').locator('li')).toHaveCount(i);
  }
  await page.getByTestId('hint').click();
  await expect(page.getByTestId('model')).toContainText('I am going to play golf with my school friends next weekend.');
  await page.getByTestId('continue').click();
  await page.getByTestId('quit').click();
  await expect(page.getByTestId('topic')).toContainText('1/2');
  await page.getByTestId('back').click();

  // 4. Sentence Transformation, and an answer the game is not sure about.
  await page.getByTestId('topic-passive-present').click();
  await page.getByTestId('train-apply').click();
  await lesson(page);
  await type(page, 'The classroom is cleaned by the students every day.');
  await expect(page.getByTestId('verdict')).toContainText('Needs review');
  await page.getByTestId('continue').click();
  await page.getByTestId('quit').click();
  await page.getByTestId('back').click();
  await page.getByTestId('back').click();

  // The Notebook keeps what needed help, also after a reload.
  await page.reload();
  await page.getByTestId('open-notebook').click();
  await expect(page.getByTestId('review-list').locator('li')).toHaveCount(2);
  await expect(page.getByTestId('teacher-text')).toHaveValue(/by the students every day/);
  await expect(page.getByTestId('trial-note')).toContainText('only in this browser');
  await page.getByTestId('practise-again').click();
  await type(page, "I'm going to play golf with my school friends next weekend");
  await expect(page.getByTestId('verdict')).toContainText('alone');
  await page.getByTestId('continue').click();
  await page.getByTestId('quit').click();
  await expect(page.getByTestId('review-list').locator('li')).toHaveCount(1);
  expect(errors).toEqual([]);
});

/** Puts the player next to a place. The first mission already proves that walking works. */
async function goTo(page: Page, place: string, x: number, y: number) {
  await page.evaluate(([x, y]) => window.__test.teleport(x, y), [x, y] as const);
  await expect.poll(async () => (await page.evaluate(() => window.__test.village())).near).toBe(place);
  await page.keyboard.press('KeyE');
}

test('Adventure: the second mission can be finished', async ({ page }) => {
  const errors = await open(page);
  await page.getByTestId('mode-adventure').click();
  await page.getByTestId('mission-golden-drum').click();
  await goTo(page, 'mia', 95, 118);
  await talk(page, 2);
  await lesson(page);
  await type(page, 'I saw the drum at the gate last night.');
  await page.getByTestId('continue').click();
  await talk(page, 1);
  await goTo(page, 'robot', 186, 70);
  await talk(page, 1);
  await type(page, 'taked');
  await expect(page.getByTestId('feedback')).toContainText('quá khứ');
  await type(page, 'took');
  await page.getByTestId('continue').click();
  await talk(page, 1);
  await goTo(page, 'board', 121, 98);
  await page.getByTestId('notice-close').click();
  await goTo(page, 'barrels', 285, 164);
  await expect(page.getByTestId('speech')).toContainText('the drum is not here');
  await talk(page, 1);
  await goTo(page, 'tree', 287, 106);
  await talk(page, 1);
  await goTo(page, 'barrels', 285, 164);
  await talk(page, 1);
  await lesson(page);
  await type(page, 'Why did you take the drum?');
  await page.getByTestId('continue').click();
  await talk(page, 2);
  await goTo(page, 'mia', 95, 118);
  await talk(page, 1);
  await type(page, "The cat didn't break the drum.");
  await page.getByTestId('continue').click();
  await talk(page, 2);
  await expect(page.getByTestId('mission-done')).toContainText('Detective Badge');
  expect(errors).toEqual([]);
});

const DAY = 86_400_000;
const seedProgress = (page: Page, daysAgo: number) =>
  page.evaluate((at) => {
    const record = (exerciseId: string, type: string, stage: string, support: string) => ({
      id: exerciseId, exerciseId, version: 1, conceptId: 'be-going-to', type, stage, answer: '', wrong: [], verdict: 'correct', support, at });
    localStorage.setItem('engrisk-fighters:trial-progress:v1', JSON.stringify({
      lessons: ['be-going-to'], xp: 0, mission: {}, answers: [record('gt-c1', 'gap', 'construct', 'hint'), record('gt-r1', 'choice', 'recognize', 'independent')] }));
  }, Date.now() - daysAgo * DAY);

test('Daily Warm-up opens on a new day, can be postponed, and is done once a day', async ({ page }) => {
  const errors = await open(page);
  await expect(page.getByTestId('open-warmup')).toHaveCount(0);
  await seedProgress(page, 1);
  await page.reload();
  await expect(page.getByTestId('welcome')).toContainText('Be going to');
  await page.getByTestId('warmup-later').click();
  await page.getByTestId('open-warmup').click();
  await page.getByTestId('warmup-start').click();
  await page.getByTestId('recall-show').click();
  await page.getByTestId('recall-yes').click();
  // The exercise that needed a hint yesterday comes first.
  await type(page, 'is going to visit');
  await expect(page.getByTestId('verdict')).toContainText('alone');
  await page.getByTestId('continue').click();
  for (let i = 0; i < 4; i++) {
    for (let h = 0; h < 4; h++) await page.getByTestId('hint').click();
    await page.getByTestId('continue').click();
  }
  await expect(page.getByTestId('warmup-end')).toContainText('1 of 5');
  await expect(page.getByTestId('warmup-end')).toContainText('+10 XP');
  await page.getByTestId('warmup-close').click();
  await expect(page.getByTestId('warmup-done')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('home')).toBeVisible();
  await expect(page.getByTestId('welcome')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Battle Arena asks about a topic learned in the Dojo and records only Multiple Choice exercises', async ({ page }) => {
  await open(page);
  await seedProgress(page, 0);
  await page.reload();
  await page.getByTestId('mode-arena').click();
  await page.getByTestId('play').click();
  await expect.poll(async () => page.evaluate(() => window.__test.state().phase)).toBe('fight');
  await page.evaluate(() => window.__test.fillUltimate());
  await expect(async () => {
    await page.keyboard.press('KeyU');
    await expect(page.getByTestId('challenge')).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(page.getByTestId('focus')).toContainText('Be going to');
  const index = await page.evaluate(() => window.__test.challenge().question.answerIndex);
  await page.getByTestId(`option-${index}`).click();
  await expect(page.getByTestId('feedback')).toContainText('100%');
  const [id, progress] = await page.evaluate(() => [window.__test.challenge()!.question.id, window.__test.progress()] as const);
  expect(progress.arena).toEqual([id]);
  if (id.startsWith('gt-r')) expect(progress.answers.at(-1)).toMatchObject({ exerciseId: id, support: 'independent' });
  else expect(progress.answers).toHaveLength(2);
});
