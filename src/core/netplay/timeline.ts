import { NET_RULES } from './netRules';

/** Share of a new measurement in the estimate, which evens out jitter on the line. */
const SMOOTHING = 0.1;
/** Further off than this, e.g. after the browser slept, the estimate starts anew. */
const MAX_DRIFT_TICKS = 10;

export interface Timed {
  /** Step of the server's simulation in which it was taken. */
  tick: number;
}

/** Recent states of the city, to draw it smoothly a moment in the past. */
export class Timeline<Snapshot extends Timed> {
  private snapshots: Snapshot[] = [];
  /** Server ticks ahead of the browser's clock counted in ticks. */
  private offset: number | undefined;

  add(snapshot: Snapshot, nowSeconds: number): void {
    const latest = this.snapshots.at(-1);
    if (latest && snapshot.tick <= latest.tick) return;
    const measured = snapshot.tick - nowSeconds * NET_RULES.tickRate;
    const isLost = this.offset === undefined || Math.abs(measured - this.offset) > MAX_DRIFT_TICKS;
    this.offset = isLost ? measured : this.offset! + (measured - this.offset!) * SMOOTHING;
    this.snapshots.push(snapshot);
    const oldestNeeded = this.renderTick(nowSeconds);
    while (this.snapshots.length > 2 && this.snapshots[1]!.tick <= oldestNeeded) {
      this.snapshots.shift();
    }
  }

  get latest(): Snapshot | undefined {
    return this.snapshots.at(-1);
  }

  /** The two states around the moment to draw, and how far between them it lies, from 0 to 1. */
  sample(nowSeconds: number): { from: Snapshot; to: Snapshot; progress: number } | undefined {
    const tick = this.renderTick(nowSeconds);
    const next = this.snapshots.findIndex((snapshot) => snapshot.tick > tick);
    const to = next < 0 ? this.snapshots.at(-1) : this.snapshots[next];
    if (!to) return undefined;
    const from = next > 0 ? this.snapshots[next - 1]! : to;
    const progress = from === to ? 1 : (tick - from.tick) / (to.tick - from.tick);
    return { from, to, progress };
  }

  private renderTick(nowSeconds: number): number {
    return nowSeconds * NET_RULES.tickRate + (this.offset ?? 0) - NET_RULES.renderDelayTicks;
  }
}
