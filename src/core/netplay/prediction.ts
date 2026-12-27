import type { CarPose } from '../car/carBody';
import { stepCar } from '../car/carPhysics';
import type { CarSpec } from '../car/carSpec';
import { crash, type CrashCar } from '../car/crash';
import type { CarInput, CarState } from '../car/types';
import { headingToVector } from '../iso';
import type { CityMap } from '../map/cityMap';
import { stepProps, type StreetProp } from '../props/streetProps';
import type { InputFrame } from './inputQueue';
import { distanceBetween, shortestTurn } from './interpolation';
import { TICK_SECONDS } from './netRules';

/** Cars further away cannot get in the way within the time that is predicted. */
const NEARBY = 500;
/** Longer than any delay on the line that still lets one play. */
const MAX_PENDING = 60;
const CORRECTION = {
  /** Share of an error that is still visible after a second. */
  remainderPerSecond: 0.0005,
  /** The car is put right at once when it is this far off, e.g. on a new starting place. */
  maxDistance: 150,
} as const;

/** What the server knows about the city around the player. */
export interface ServerView {
  car: CarState;
  /** Last input that the server has already used for `car`. */
  ackSeq: number;
  others: readonly CrashCar[];
  props: readonly StreetProp[];
}

interface PredictedCity {
  car: CarState;
  others: readonly CrashCar[];
  props: readonly StreetProp[];
}

/**
 * Drives the player's own car at once, without waiting for the server, by the same rules. When
 * the server answers, it starts from the server's state and repeats the input still on its way.
 */
export class Prediction {
  private city: PredictedCity;
  private pending: InputFrame[] = [];
  private nextSeq = 1;
  private lastInput: CarInput | undefined;
  /** From where the car should be to where it is drawn; fades, so that corrections do not jerk. */
  private error: CarPose = NO_ERROR;

  constructor(
    private readonly map: CityMap,
    private readonly spec: CarSpec,
    view: ServerView,
  ) {
    this.city = view;
    this.nextSeq = view.ackSeq + 1;
  }

  get car(): CarState {
    return this.city.car;
  }

  /** With whatever the player has just knocked over, which the server has yet to confirm. */
  get props(): readonly StreetProp[] {
    return this.city.props;
  }

  /** Makes one step; returns the frame to send to the server. */
  step(input: CarInput): InputFrame {
    const frame = { seq: this.nextSeq++, input };
    this.pending.push(frame);
    if (this.pending.length > MAX_PENDING) this.pending.shift();
    this.city = this.predict(this.city, input);
    this.lastInput = input;
    return frame;
  }

  /** `sinceStep` is the time since the last step, so that the car is where it was drawn. */
  correct(view: ServerView, sinceStep: number): void {
    const shown = this.drawnPose(sinceStep);
    this.pending = this.pending.filter(({ seq }) => seq > view.ackSeq);
    const nearby = view.others.filter(
      ({ car }) => distanceBetween(car.position, view.car.position) < NEARBY,
    );
    this.city = this.pending.reduce<PredictedCity>((city, { input }) => this.predict(city, input), {
      ...view,
      others: nearby,
    });
    const { position, heading } = this.carAfter(sinceStep);
    const isLost = distanceBetween(shown.position, position) > CORRECTION.maxDistance;
    this.error = isLost
      ? NO_ERROR
      : {
          position: { x: shown.position.x - position.x, y: shown.position.y - position.y },
          heading: shortestTurn(heading, shown.heading),
        };
  }

  /** The car to draw `sinceStep` seconds after the last step. */
  draw(sinceStep: number, dt: number): CarState {
    const remainder = CORRECTION.remainderPerSecond ** dt;
    this.error = {
      position: {
        x: this.error.position.x * remainder,
        y: this.error.position.y * remainder,
      },
      heading: this.error.heading * remainder,
    };
    return { ...this.carAfter(sinceStep), ...this.drawnPose(sinceStep) };
  }

  private drawnPose(sinceStep: number): CarPose {
    const { position, heading } = this.carAfter(sinceStep);
    return {
      position: { x: position.x + this.error.position.x, y: position.y + this.error.position.y },
      heading: heading + this.error.heading,
    };
  }

  private carAfter(sinceStep: number): CarState {
    if (!this.lastInput || sinceStep <= 0) return this.car;
    return stepCar(this.car, this.spec, this.lastInput, sinceStep, this.map);
  }

  private predict({ car, others, props }: PredictedCity, input: CarInput): PredictedCity {
    let mine = stepCar(car, this.spec, input, TICK_SECONDS, this.map);
    const moved = others.map((other) => {
      const rolling = { ...other, car: rollOn(other.car) };
      const crashed = crash({ car: mine, spec: this.spec }, rolling, this.map);
      if (!crashed) return rolling;
      mine = crashed.cars[0];
      return { ...other, car: crashed.cars[1] };
    });
    const pushed = stepProps(props, [{ car: mine, spec: this.spec }], TICK_SECONDS, this.map);
    return { car: pushed.cars[0]!, others: moved, props: pushed.props };
  }
}

const NO_ERROR: CarPose = { position: { x: 0, y: 0 }, heading: 0 };

/** Nobody knows what others will do, so they are taken to keep their speed. */
function rollOn(car: CarState): CarState {
  const { x, y } = headingToVector(car.heading);
  const distance = car.speed * TICK_SECONDS;
  return {
    ...car,
    position: { x: car.position.x + x * distance, y: car.position.y + y * distance },
  };
}
