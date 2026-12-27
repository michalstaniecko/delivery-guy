import type { CarPose } from '../car/carBody';
import { stepCar } from '../car/carPhysics';
import type { CarSpec } from '../car/carSpec';
import { wayClearOf, type CrashCar } from '../car/crash';
import { HANDS_OFF } from '../car/input';
import type { CarInput, CarState } from '../car/types';
import type { CityMap } from '../map/cityMap';
import { stepProps, type StreetProp } from '../props/streetProps';
import type { InputFrame } from './inputQueue';
import { distanceBetween, shortestTurn } from './interpolation';
import { meet, moveOn, withPush, type OtherCar } from './motion';
import { TICK_SECONDS } from './netRules';

/** Longer than any delay on the line that still lets one play. */
const MAX_PENDING = 60;
/** Nobody can tell what others do for longer than this, so they wait there for news. */
const MAX_FORESEEN_STEPS = 20;
/** Around the player; what others run into further away may show a moment later. */
const INTERACTION_DISTANCE = 1000;
const CORRECTION = {
  /** Share of an error that is still visible after a second. */
  remainderPerSecond: 0.0005,
  /** A car is put right at once when it is this far off, e.g. on a new starting place. */
  maxDistance: 150,
} as const;

/** What the server knows about the city around the player. */
export interface ServerView {
  car: CarState;
  /** Last input that the server has already used for `car`. */
  ackSeq: number;
  others: readonly OtherCar[];
  props: readonly StreetProp[];
  /** After the end cars only roll to a stop, whatever the players do. */
  isOver?: boolean;
}

type Cars = Pick<ServerView, 'car' | 'others'>;
type PredictedCity = Cars & Pick<ServerView, 'props'>;

/** Cars where they should be drawn. */
export interface DrawnCars {
  car: CarState;
  /** By their ids. */
  others: ReadonlyMap<OtherCar['id'], CarState>;
}

/** The player's own car among the drawing errors, which are otherwise kept by id. */
const MINE = Symbol('mine');
type ErrorKey = OtherCar['id'] | typeof MINE;

/**
 * Drives the player's own car at once, without waiting for the server, by the same rules. When
 * the server answers, it starts from the server's state and repeats the input still on its way.
 * All others are moved on to the same moment, so that cars touch on screen when they crash.
 */
export class Prediction {
  private city: PredictedCity;
  private pending: InputFrame[] = [];
  private nextSeq = 1;
  private lastInput: CarInput | undefined;
  private isOver: boolean;
  /** From where cars should be to where they are drawn; fade, so that corrections do not jerk. */
  private errors: ReadonlyMap<ErrorKey, CarPose> = new Map();

  /** `shown` is where cars were drawn before, from where they move on without a jerk. */
  constructor(
    private readonly map: CityMap,
    private readonly spec: CarSpec,
    view: ServerView,
    shown?: DrawnCars,
  ) {
    this.city = view;
    this.isOver = view.isOver ?? false;
    if (shown) this.errors = errorsBetween(view, shown);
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
    this.city = this.predictStep(this.city, input, this.pending.length);
    this.lastInput = input;
    return frame;
  }

  /** `sinceStep` is the time since the last step, so that the cars are where they were drawn. */
  correct(view: ServerView, sinceStep: number): void {
    const shown = this.drawnCars(sinceStep);
    this.isOver = view.isOver ?? false;
    this.pending = this.pending.filter(({ seq }) => seq > view.ackSeq);
    this.city = this.pending.reduce<PredictedCity>(
      (city, { input }, i) => this.predictStep(city, input, i + 1),
      view,
    );
    this.errors = errorsBetween(this.cityAfter(sinceStep), shown);
  }

  /** The cars `sinceStep` seconds after the last step; `dt` after they were last drawn. */
  draw(sinceStep: number, dt: number): DrawnCars {
    const remainder = CORRECTION.remainderPerSecond ** dt;
    this.errors = new Map([...this.errors].map(([id, error]) => [id, fade(error, remainder)]));
    return this.drawnCars(sinceStep);
  }

  private drawnCars(sinceStep: number): DrawnCars {
    const { car, others } = this.cityAfter(sinceStep);
    const mine = { car: shift(car, this.errors.get(MINE)), spec: this.spec };
    return {
      car: mine.car,
      others: new Map(
        others.map((other) => {
          const shown = shift(other.car, this.errors.get(other.id));
          return [other.id, keepClear(mine, { car: shown, spec: other.spec })];
        }),
      ),
    };
  }

  /** Crashes between two steps count too, or fast cars would overlap until the next step. */
  private cityAfter(sinceStep: number): Cars {
    if (!this.lastInput || sinceStep <= 0) return this.city;
    return this.moveCars(this.city, this.lastInput, sinceStep, this.pending.length + 1);
  }

  private predictStep(city: PredictedCity, input: CarInput, stepsAhead: number): PredictedCity {
    const { car, others } = this.moveCars(city, input, TICK_SECONDS, stepsAhead);
    const near = others.filter((other) => isNear(car, other));
    // Everyone else first, as on the server.
    const pushed = stepProps(
      city.props,
      [...near, { car, spec: this.spec }],
      TICK_SECONDS,
      this.map,
    );
    const pushedCars = new Map(near.map(({ id }, i) => [id, pushed.cars[i]!]));
    return {
      car: pushed.cars.at(-1)!,
      others: others.map((other) => withPush(other, pushedCars.get(other.id) ?? other.car)),
      props: pushed.props,
    };
  }

  private moveCars({ car, others }: Cars, input: CarInput, dt: number, stepsAhead: number): Cars {
    const { spec, map } = this;
    const held = this.isOver ? HANDS_OFF : input;
    let mine: OtherCar = {
      id: '',
      car: stepCar(car, spec, held, dt, map),
      spec,
      course: { type: 'held', input: held },
    };
    const isForeseeable = stepsAhead <= MAX_FORESEEN_STEPS;
    const moved = isForeseeable ? others.map((other) => moveOn(other, dt, map)) : [...others];
    if (isForeseeable) this.crashOthers(moved, mine.car);
    // Last, so that nothing overlaps the player's car.
    for (const [i, other] of moved.entries()) [mine, moved[i]] = meet(mine, other, map);
    return { car: mine.car, others: moved };
  }

  private crashOthers(others: OtherCar[], myCar: CarState): void {
    const near = [...others.keys()].filter((i) => isNear(myCar, others[i]!));
    for (const [n, i] of near.entries()) {
      for (const j of near.slice(n + 1)) {
        [others[i], others[j]] = meet(others[i]!, others[j]!, this.map);
      }
    }
  }
}

function isNear(myCar: CarState, { car }: OtherCar): boolean {
  return distanceBetween(myCar.position, car.position) < INTERACTION_DISTANCE;
}

function errorsBetween({ car, others }: Cars, shown: DrawnCars): ReadonlyMap<ErrorKey, CarPose> {
  const errors = new Map<ErrorKey, CarPose>([[MINE, errorBetween(car, shown.car)]]);
  for (const other of others) {
    const before = shown.others.get(other.id);
    if (before) errors.set(other.id, errorBetween(other.car, before));
  }
  return errors;
}

function errorBetween(actual: CarPose, shown: CarPose): CarPose {
  if (distanceBetween(shown.position, actual.position) > CORRECTION.maxDistance) return NO_ERROR;
  return {
    position: {
      x: shown.position.x - actual.position.x,
      y: shown.position.y - actual.position.y,
    },
    heading: shortestTurn(actual.heading, shown.heading),
  };
}

/** Cars that do not overlap still may once their errors are added, so the other one makes room. */
function keepClear(mine: CrashCar, other: CrashCar): CarState {
  const way = wayClearOf(mine, other);
  return way ? shift(other.car, { position: way, heading: 0 }) : other.car;
}

function fade({ position, heading }: CarPose, remainder: number): CarPose {
  return {
    position: { x: position.x * remainder, y: position.y * remainder },
    heading: heading * remainder,
  };
}

function shift(car: CarState, { position, heading } = NO_ERROR): CarState {
  return {
    ...car,
    position: { x: car.position.x + position.x, y: car.position.y + position.y },
    heading: car.heading + heading,
  };
}

const NO_ERROR: CarPose = { position: { x: 0, y: 0 }, heading: 0 };
