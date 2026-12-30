import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  retries: 0,
  use: { viewport: { width: 1100, height: 700 }, trace: 'off', actionTimeout: 10_000 },
});
