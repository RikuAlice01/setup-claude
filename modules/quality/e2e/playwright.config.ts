import { defineConfig } from '@playwright/test';

// baseURL = the DEPLOYED app (e.g. docker). A spec never sees source that is not deployed —
// regression-proof logic in unit tests; e2e proves "the deployed thing works end to end".
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || '{{E2E_BASE_URL}}',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
