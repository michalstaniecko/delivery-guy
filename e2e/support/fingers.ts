import type { CDPSession, Locator, Page } from '@playwright/test';

interface Point {
  x: number;
  y: number;
}

/** Real multi-touch, which Playwright itself does not offer: its touchscreen only taps. */
export class Fingers {
  private readonly down = new Map<number, Point>();

  private constructor(private readonly session: CDPSession) {}

  static async on(page: Page): Promise<Fingers> {
    return new Fingers(await page.context().newCDPSession(page));
  }

  async press(finger: number, point: Point): Promise<void> {
    this.down.set(finger, point);
    await this.send('touchStart');
  }

  async slide(finger: number, point: Point): Promise<void> {
    this.down.set(finger, point);
    await this.send('touchMove');
  }

  async lift(finger: number): Promise<void> {
    this.down.delete(finger);
    await this.send('touchEnd');
  }

  private async send(type: 'touchStart' | 'touchMove' | 'touchEnd'): Promise<void> {
    const touchPoints = [...this.down].map(([id, point]) => ({ id, ...point }));
    await this.session.send('Input.dispatchTouchEvent', { type, touchPoints });
  }
}

export async function middleOf(target: Locator): Promise<Point> {
  const { x, y, width, height } = (await target.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
}
