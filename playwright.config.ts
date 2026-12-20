import { defineConfig } from '@playwright/test';

// Set BASE_URL to run the functional tests against the live site: npm run test:live
const live = process.env.BASE_URL;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: live ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // One committed set of baselines, made on Linux by the "Update visual baselines" workflow.
  // Baselines made on Windows or macOS are for local use and are ignored by git.
  snapshotPathTemplate: '{testDir}/baselines/{platform}/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled' } },
  use: {
    baseURL: live ?? 'http://localhost:4322',
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
  },
  webServer: live ? undefined : {
    command: 'npm run preview -- --port 4322',
    url: 'http://localhost:4322',
    reuseExistingServer: false,
  },
});
