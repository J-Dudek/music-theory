import { defineConfig, devices } from '@playwright/test';

const PORT = 4300;
/** Build de production, seul à embarquer le service worker. */
const PORT_PWA = 4301;
const PWA = /pwa\.spec\.ts$/;

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/prechauffage.ts',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'pc',
      testIgnore: PWA,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'telephone',
      testIgnore: PWA,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'pwa',
      testMatch: PWA,
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT_PWA}` },
    },
  ],
  webServer: [
    {
      command: `npm run polices && npx ng serve --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
    },
    {
      command: `npm run build && node scripts/servir-dist.mjs ${PORT_PWA}`,
      url: `http://localhost:${PORT_PWA}`,
      reuseExistingServer: !process.env['CI'],
      timeout: 180_000,
    },
  ],
});
