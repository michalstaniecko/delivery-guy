import { describe, expect, it } from 'vitest';
import { interpolatePose } from './interpolation';
import { NET_RULES } from './netRules';
import { Timeline } from './timeline';

const secondsAt = (tick: number) => 100 + tick / NET_RULES.tickRate;

function received(ticks: readonly number[], delayOf = (_tick: number) => 0) {
  const timeline = new Timeline<{ tick: number }>();
  for (const tick of ticks) timeline.add({ tick }, secondsAt(tick + delayOf(tick)));
  return timeline;
}

const drawnTick = (timeline: Timeline<{ tick: number }>, seconds: number) => {
  const { from, to, progress } = timeline.sample(seconds)!;
  return from.tick + (to.tick - from.tick) * progress;
};

describe('Timeline', () => {
  it('has nothing to show before the first state arrives', () => {
    expect(new Timeline().sample(1)).toBeUndefined();
  });

  it('shows a moment between two known states', () => {
    const timeline = received([10, 12, 14, 16, 18, 20]);
    expect(drawnTick(timeline, secondsAt(21))).toBeCloseTo(21 - NET_RULES.renderDelayTicks);
  });

  it('moves on evenly although the states arrive unevenly', () => {
    const ticks = Array.from({ length: 40 }, (_, i) => 2 * i);
    const timeline = received(ticks, (tick) => (tick % 3 === 0 ? 1.5 : 0));
    const a = drawnTick(timeline, secondsAt(79));
    const b = drawnTick(timeline, secondsAt(80));
    expect(b - a).toBeCloseTo(1);
  });

  it('waits at the last known state when updates stop coming', () => {
    expect(drawnTick(received([0, 2, 4]), secondsAt(60))).toBe(4);
  });

  it('catches up after the browser slept', () => {
    const timeline = received([0, 2, 4]);
    timeline.add({ tick: 1000 }, secondsAt(6));
    timeline.add({ tick: 1002 }, secondsAt(8));
    expect(drawnTick(timeline, secondsAt(12))).toBe(1002);
  });
});

describe('interpolatePose', () => {
  it('turns the shorter way round', () => {
    const at = (heading: number) => ({ position: { x: 0, y: 0 }, heading });
    const { heading } = interpolatePose(at(3), at(-3), 0.5);
    expect(Math.cos(heading)).toBeCloseTo(-1);
  });

  it('does not slide a car across the city that was put elsewhere', () => {
    const from = { position: { x: 0, y: 0 }, heading: 0 };
    const to = { position: { x: 900, y: 0 }, heading: 1 };
    expect(interpolatePose(from, to, 0.5)).toBe(to);
  });
});
