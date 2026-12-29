import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
/** Where a page opened over plain http looks for its game server. */
const GAME_SERVER_PORT = 2567;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['blob']] : 'list',
  // The game slows down when a machine without a GPU draws under 20 frames per second, so what
  // takes 2 s on a computer can take over 5 s in CI. Longer waits cost nothing when a test passes.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    // The tests look for the texts in Polish; other languages have tests of their own.
    locale: 'pl-PL',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Types are checked by `npm run typecheck`, so they need not hold up every run in the browser.
      command: 'npx vite build && npm run preview',
      port: PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // The bundle that goes into the image, to notice when a library does not survive bundling.
      command: 'npm run build:server && npx tsx tools/local-server.ts dist-server/main.js',
      port: GAME_SERVER_PORT,
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: String(GAME_SERVER_PORT),
        MATCH_SECONDS: '6',
        JOINS_PER_MINUTE: '1000',
      },
    },
  ],
});
