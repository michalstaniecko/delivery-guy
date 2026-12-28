import { expect, test, type Page } from '@playwright/test';
import { openStartScreen, startGame } from './support/game';

/** Listens in on everything that the page sends to the speakers. */
async function tapSpeakers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (target: AudioNode) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, target: AudioNode) {
      if (target instanceof AudioDestinationNode) {
        const analyser = new AnalyserNode(this.context, { fftSize: 8192 });
        connect.call(this, analyser);
        window.__gameAudio = this.context as AudioContext;
        window.__loudness = () => {
          const samples = new Float32Array(analyser.fftSize);
          analyser.getFloatTimeDomainData(samples);
          return Math.max(...samples.map(Math.abs));
        };
      }
      return connect.call(this, target);
    } as typeof AudioNode.prototype.connect;
  });
}

declare global {
  interface Window {
    __loudness?: () => number;
    __gameAudio?: AudioContext;
  }
}

const loudness = (page: Page) => page.evaluate(() => window.__loudness!());

test('the engine is heard on the road, but not in a pause or with the sound off', async ({
  page,
}) => {
  await tapSpeakers(page);
  await startGame(page);
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.05);
  await page.keyboard.up('ArrowUp');

  await page.keyboard.press('Escape');
  await expect.poll(() => loudness(page)).toBeLessThan(0.001);

  await page.getByRole('button', { name: 'Opcje' }).click();
  await page.getByText('Bez dźwięku').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.evaluate(() => window.__DG__!.getCar().speed)).toBeGreaterThan(50);
  expect(await loudness(page)).toBe(0);
});

test('sounds reach the speakers sooner than the browser would send them by default', async ({
  page,
}) => {
  await tapSpeakers(page);
  await startGame(page);
  const { game, usual } = await page.evaluate(() => ({
    game: window.__gameAudio!.baseLatency,
    usual: new AudioContext().baseLatency,
  }));
  expect(game).toBeLessThan(usual);
});

test('an iPhone in silent mode plays the game, but keeps the music of others when it is mute', async ({
  page,
}) => {
  // Only Safari has audio sessions. With any type but `playback`, silent mode mutes the page.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
  });
  const sessionType = () => page.evaluate(() => navigator.audioSession!.type);
  await openStartScreen(page);
  expect(await sessionType()).toBe('playback');
  await page.getByRole('button', { name: 'Opcje' }).click();
  await page.getByText('Bez dźwięku').click();
  expect(await sessionType()).toBe('ambient');
});

test('the game works without its sound files', async ({ page }) => {
  await page.route('**/assets/sounds/*', (route) => route.abort());
  await startGame(page);
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.evaluate(() => window.__DG__!.getCar().speed)).toBeGreaterThan(50);
});
