import { describe, expect, it } from 'vitest';
import { HANDS_OFF } from '../car/input';
import type { CarInput } from '../car/types';
import { decodeInput, encodeInput } from './inputCodec';
import { INPUT_QUEUE_RULES, InputQueue } from './inputQueue';

const GAS: CarInput = { ...HANDS_OFF, accelerate: true };
const LEFT: CarInput = { ...HANDS_OFF, steerLeft: true };

describe('the input codec', () => {
  it('brings back every combination of controls', () => {
    for (let bits = 0; bits < 32; bits++) expect(encodeInput(decodeInput(bits))).toBe(bits);
    expect(decodeInput(encodeInput(LEFT))).toEqual(LEFT);
  });
});

describe('InputQueue', () => {
  it('uses one frame for each step and tells which was the last', () => {
    const queue = new InputQueue();
    queue.add({ seq: 1, input: GAS });
    queue.add({ seq: 2, input: LEFT });
    expect(queue.next()).toBe(GAS);
    expect(queue.ackSeq).toBe(1);
    expect(queue.next()).toBe(LEFT);
    expect(queue.ackSeq).toBe(2);
  });

  it('holds the controls through a gap, but not forever', () => {
    const queue = new InputQueue();
    queue.add({ seq: 1, input: GAS });
    queue.next();
    for (let i = 0; i < INPUT_QUEUE_RULES.maxHeldSteps; i++) expect(queue.next()).toBe(GAS);
    expect(queue.next()).toBe(HANDS_OFF);
    queue.add({ seq: 2, input: LEFT });
    expect(queue.next()).toBe(LEFT);
  });

  it('skips the oldest frames when too many wait, so nobody drives faster by sending more', () => {
    const queue = new InputQueue();
    for (let seq = 1; seq <= 20; seq++) queue.add({ seq, input: GAS });
    queue.next();
    expect(queue.ackSeq).toBe(20 - INPUT_QUEUE_RULES.maxWaiting + 1);
  });

  it('gets rid of the delay that a hiccup leaves behind', () => {
    const queue = new InputQueue();
    for (let seq = 1; seq <= 3; seq++) queue.add({ seq, input: GAS });
    const play = (steps: number, seq: number) => {
      for (let i = 0; i < steps; i++) {
        queue.next();
        queue.add({ seq: seq + i, input: GAS });
      }
    };
    play(INPUT_QUEUE_RULES.stepsToFindSpare + 1, 4);
    const newestSeq = INPUT_QUEUE_RULES.stepsToFindSpare + 4;
    expect(newestSeq - queue.ackSeq).toBeLessThanOrEqual(1);
  });

  it('keeps frames waiting that an uneven line needs', () => {
    const queue = new InputQueue();
    const seqs = Array.from({ length: 200 }, (_, i) => i + 1);
    let previous = 0;
    for (const seq of seqs) {
      // Two frames arrive together every other step.
      if (seq % 2 === 0) {
        queue.add({ seq: seq - 1, input: GAS });
        queue.add({ seq, input: GAS });
      }
      queue.next();
      expect(queue.ackSeq - previous).toBeLessThanOrEqual(1);
      previous = queue.ackSeq;
    }
  });

  it('ignores frames that are repeated or late', () => {
    const queue = new InputQueue();
    queue.add({ seq: 5, input: GAS });
    queue.add({ seq: 5, input: LEFT });
    queue.add({ seq: 4, input: LEFT });
    expect(queue.next()).toBe(GAS);
    expect(queue.next()).toBe(GAS);
    expect(queue.ackSeq).toBe(5);
  });
});
