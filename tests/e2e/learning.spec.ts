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

const lesson = async (page: Page) => {
  await expect(page.getByTestId('lesson')).toBeVisible();
  while (await page.getByTestId('lesson').count()) await page.getByTestId('lesson-next').click();
};

test('the menu opens The Voice Thief, and a save from the old Adventure still works', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => localStorage.setItem('engrisk-fighters:trial-progress:v1', JSON.stringify({
    ...window.__test.progress(), lessons: ['be-going-to'], xp: 140, mission: { 'lantern-gate': { step: 2, done: false, sentences: ['My sentence.'] }, 'golden-drum': { step: 0, done: true, sentences: [] } },
    answers: [{ id: 'a', exerciseId: 'gt-m1', version: 1, conceptId: 'be-going-to', type: 'transform', stage: 'construct', answer: '', wrong: ['x'], verdict: 'incorrect', support: 'revealed', at: Date.now() }] })));
  await page.reload();
  await expect(page.locator('.modes .mode b')).toHaveText(['The Voice Thief', 'Dojo', 'Boss Arena']);
  await expect(page.getByTestId('fighter-level')).not.toContainText(/ 1$/);
  // An exercise from an old mission stays in the Notebook.
  await page.getByTestId('open-notebook').click();
  await expect(page.getByTestId('review-list').locator('li')).toHaveCount(1);
  await page.getByTestId('back').click();
  await page.getByTestId('mode-hush').click();
  await page.keyboard.press('Escape');
  await expect(async () => { await page.keyboard.press('Enter'); await expect(page.getByTestId('hush-create')).toBeVisible({ timeout: 300 }); }).toPass();
  expect(errors).toEqual([]);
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
  await page.evaluate(() => window.__test.openAll());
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
