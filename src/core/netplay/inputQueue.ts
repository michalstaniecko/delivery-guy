import { HANDS_OFF } from '../car/input';
import type { CarInput } from '../car/types';

/** The controls that a player's browser held during one step of the simulation. */
export interface InputFrame {
  /** Counts the steps of that browser. */
  seq: number;
  input: CarInput;
}

export const INPUT_QUEUE_RULES = {
  /** More waiting frames than this only delay the car, so the oldest are skipped. */
  maxWaiting: 4,
  /** Steps for which the last controls stay down when no new ones arrive, e.g. on a bad line. */
  maxHeldSteps: 10,
  /** Frames that were never needed for this many steps only delay the car, so they are skipped. */
  stepsToFindSpare: 60,
} as const;

/** Evens out the uneven arrival of one player's input, so that each step uses exactly one frame. */
export class InputQueue {
  private waiting: InputFrame[] = [];
  private latest: InputFrame = { seq: 0, input: HANDS_OFF };
  private heldSteps = 0;
  /** The fewest frames left waiting after any of the last `watchedSteps` steps. */
  private spare = Infinity;
  private watchedSteps = 0;

  /** Sequence number of the last frame that was used or skipped. */
  get ackSeq(): number {
    return this.latest.seq;
  }

  /** The controls of the last step. */
  get held(): CarInput {
    return this.heldSteps > INPUT_QUEUE_RULES.maxHeldSteps ? HANDS_OFF : this.latest.input;
  }

  add(frame: InputFrame): void {
    const newestSeq = this.waiting.at(-1)?.seq ?? this.latest.seq;
    if (frame.seq <= newestSeq) return;
    this.waiting.push(frame);
    if (this.waiting.length > INPUT_QUEUE_RULES.maxWaiting) this.latest = this.waiting.shift()!;
  }

  /** The controls for the next step; lets go of them when the player has gone quiet. */
  next(): CarInput {
    const frame = this.waiting.shift();
    this.heldSteps = frame ? 0 : this.heldSteps + 1;
    if (frame) this.latest = frame;
    this.skipSpare();
    return this.held;
  }

  /** After a hiccup on the line everything would arrive too early for the rest of the match. */
  private skipSpare(): void {
    this.spare = Math.min(this.spare, this.waiting.length);
    if (++this.watchedSteps < INPUT_QUEUE_RULES.stepsToFindSpare) return;
    this.latest = this.waiting.splice(0, this.spare).at(-1) ?? this.latest;
    this.watchFromNow();
  }

  private watchFromNow(): void {
    this.spare = Infinity;
    this.watchedSteps = 0;
  }

  /** Forgets everything, for a browser that starts counting anew. */
  clear(): void {
    this.waiting = [];
    this.latest = { seq: 0, input: HANDS_OFF };
    this.heldSteps = 0;
    this.watchFromNow();
  }
}
