import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  // Only one test at a time can change fees in the shared catalog.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    browserName: 'chromium',
    locale: 'en-PH',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'narrow', use: { viewport: { width: 360, height: 812 } } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
  ],
  webServer: {
    command: 'node --import tsx tests/e2e/server.ts',
    // Playwright exports this private directory to its workers after startup.
    wait: { stdout: new RegExp('Student test server ready: (?<occ_e2e_dir>[^\\r\\n]+)\\r?\\n') },
    timeout: 120_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 15_000 },
  },
});
