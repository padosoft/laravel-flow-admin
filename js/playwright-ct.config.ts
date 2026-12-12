import { defineConfig, devices } from '@playwright/experimental-ct-react';

export default defineConfig({
  testDir: './ct',
  testMatch: /.*\.spec\.tsx/,
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  // Baselines are recorded on macOS; Linux CI renders fonts differently, so
  // there the behaviour assertions run and pixel comparisons are skipped.
  ignoreSnapshots: Boolean(process.env.CI),
  timeout: 20_000,
  fullyParallel: true,
  reporter: process.env.CI ? 'github' : 'list',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  use: {
    ...devices['Desktop Chrome'],
    ctPort: 3100,
    ctCacheDir: './ct/.cache',
    viewport: { width: 1000, height: 700 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
