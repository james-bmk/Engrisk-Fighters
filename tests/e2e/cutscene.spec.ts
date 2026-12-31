import { expect, test, type Page } from '@playwright/test';
import opening from '../../content/cutscenes/opening.json' with { type: 'json' };

const URL = new globalThis.URL('../../dist-e2e/index.html', import.meta.url).href;
const watch = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};

test('the opening plays every scene to the end, can be watched again, and returns to the menu', async ({ page }) => {
  const errors = watch(page);
  await page.goto(URL + '?seed=5');
  await page.getByTestId('open-story').click();
  const cutscene = page.getByTestId('cutscene');
  const seen = new Set<string>();
  await expect(async () => {
    seen.add((await cutscene.getAttribute('data-shot'))!);
    if (await page.getByTestId('cine-end').count() === 0) await page.keyboard.press('KeyE');
    await expect(page.getByTestId('cine-end')).toBeVisible({ timeout: 60 });
  }).toPass({ intervals: [20], timeout: 45_000 });
  expect([...seen]).toEqual(opening.shots.map((s) => s.scene));
  await page.getByTestId('cine-again').click();
  await expect(cutscene).toHaveAttribute('data-shot', 'festival');
  await page.keyboard.press('Escape');
  await expect(cutscene).toHaveCount(0);
  await page.getByTestId('mode-dojo').click();
  await expect(page.getByTestId('skill-tree')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the opening can show Vietnamese, waits for the reader, and can be skipped from a direct link', async ({ page }) => {
  const errors = watch(page);
  await page.goto(URL + '?seed=5&cutscene=opening');
  const text = page.getByTestId('cine-text');
  await expect(text).toContainText('Tonight is the Festival of Voices.');
  await expect(text).not.toContainText('Lễ hội');
  await page.keyboard.press('KeyV');
  await expect(text).toContainText('Lễ hội Tiếng Nói');
  await expect(page.getByTestId('cine-next')).toBeVisible();
  await page.getByTestId('cine-next').click();
  await expect(text).toContainText('Ai cũng hát');
  await page.getByTestId('cine-skip').click();
  await expect(page.getByTestId('home')).toBeVisible();
  expect(errors).toEqual([]);
});
