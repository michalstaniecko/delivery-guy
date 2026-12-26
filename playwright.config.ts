import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
/** Where a page opened over plain http looks for its game server. */
const GAME_SERVER_PORT = 2567;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  /** The shared CI machine draws the game without a GPU, so loading it takes several seconds. */
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `npm run build && npm run preview`,
      port: PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npx tsx src/server/main.ts',
      port: GAME_SERVER_PORT,
      reuseExistingServer: !process.env.CI,
      env: { PORT: String(GAME_SERVER_PORT), MATCH_SECONDS: '6', JOINS_PER_MINUTE: '1000' },
    },
  ],
});
