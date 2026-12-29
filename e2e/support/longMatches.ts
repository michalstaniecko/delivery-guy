import { spawn } from 'node:child_process';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

const FIRST_PORT = 2570;

export interface LongMatches {
  /** Makes the page play on this server; call it before the page opens the game. */
  invite(page: Page): Promise<void>;
  stop(): void;
}

/**
 * A server of its own for tests that play within a match, as on a slow machine those of the usual
 * one are over before two browsers have drawn what a test waits for.
 */
export async function startLongMatches(
  request: APIRequestContext,
  workerIndex: number,
): Promise<LongMatches> {
  const port = FIRST_PORT + workerIndex;
  const env = {
    ...process.env,
    PORT: String(port),
    MATCH_SECONDS: '300',
  };
  const server = spawn(process.execPath, ['--import', 'tsx', 'tools/local-server.ts'], {
    env,
    stdio: 'inherit',
  });
  const isUp = () =>
    request.get(`http://localhost:${port}/admin/login`).then(
      (response) => response.ok(),
      () => false,
    );
  await expect.poll(isUp).toBe(true);
  return {
    invite: async (page) => {
      await page.route('**/config.json', (route) =>
        route.fulfill({ json: { gameServer: `localhost:${port}` } }),
      );
    },
    stop: () => server.kill('SIGKILL'),
  };
}
