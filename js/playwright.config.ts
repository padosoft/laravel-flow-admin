import { defineConfig, devices } from '@playwright/test';

/**
 * Full scenario against the real JSON API: testbench serves the workbench
 * (sqlite file, core migrations, StudioDemoSeeder) and the demo page built
 * from the packaged bundle.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:8123', viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'npm run build:demo && cd .. && composer serve',
    url: 'http://127.0.0.1:8123/demo',
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
