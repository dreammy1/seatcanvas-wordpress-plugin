import { defineConfig } from '@playwright/test';

const isCI = Boolean(process.env.CI);
const browserName = process.env.PLAYWRIGHT_BROWSER || 'chromium';

if (!['chromium', 'firefox', 'webkit'].includes(browserName)) {
  throw new Error(`Unsupported PLAYWRIGHT_BROWSER: ${browserName}`);
}

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.mjs',
  timeout: 180_000,
  expect: {
    timeout: 20_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: isCI ? 1 : 0,
  reporter: isCI
    ? [['line'], ['html', { outputFolder: 'playwright-report', open: 'never' }]]
    : [['list']],
  outputDir: 'test-results',
  projects: [
    {
      name: browserName,
      use: { browserName },
    },
  ],
  use: {
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
