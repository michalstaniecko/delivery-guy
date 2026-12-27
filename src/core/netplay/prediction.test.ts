import { describe, expect, it } from 'vitest';
import { createCar } from '../car/carPhysics';
import { PICKUP, VAN } from '../car/carSpec';
import { wayClearOf } from '../car/crash';
import { HANDS_OFF } from '../car/input';
import type { CarInput, CarState } from '../car/types';
import { createCity, stepCity } from '../city/city';
import { headingToVector, tileCenterToWorld } from '../iso';
import { readTestLevel } from '../match/testLevel';
import { distanceBetween } from './interpolation';
import { courseOnLane, type Course } from './motion';
import { TICK_SECONDS } from './netRules';
import { Prediction, type ServerView } from './prediction';

const GAS: CarInput = { ...HANDS_OFF, accelerate: true };
const ROLLING: Course = { type: 'held', input: HANDS_OFF };
const GAS_LEFT: CarInput = { ...GAS, steerLeft: true };
const level = readTestLevel();
const heading = -Math.PI / 4;
const start = createCar(tileCenterToWorld({ col: 24, row: 17 }), heading);
const { props } = createCity(level);

const ahead = (car: CarState, distance: number): CarState => {
  const { x, y } = headingToVector(car.heading);
  return {
    ...car,
    position: { x: car.position.x + x * distance, y: car.position.y + y * distance },
  };
};

/** The server and one browser, with `delay` steps on the way in each direction. */
function play(
  inputAt: (step: number) => CarInput,
  steps: number,
  { delay = 3, parked = [] as CarState[] } = {},
) {
  let city = createCity(level);
  let cars: readonly CarState[] = [start, ...parked];
  const view = (ackSeq: number): ServerView => ({
    car: cars[0]!,
    ackSeq,
    others: cars.slice(1).map((car, i) => ({ id: i, car, spec: VAN, course: ROLLING })),
    props: city.props,
  });
  const prediction = new Prediction(level.map, PICKUP, view(0));
  const toServer: { seq: number; input: CarInput }[] = [];
  const toBrowser: ServerView[] = [];
  const corrections: number[] = [];
  for (let step = 0; step < steps; step++) {
    toServer.push(prediction.step(inputAt(step)));
    const arrived = toServer[step - delay];
    if (arrived) {
      const drivers = cars.map((car, i) => ({
        car,
        spec: i === 0 ? PICKUP : VAN,
        input: i === 0 ? arrived.input : HANDS_OFF,
      }));
      ({ city, cars } = stepCity(city, drivers, TICK_SECONDS, Math.random, () => true));
      toBrowser.push(view(arrived.seq));
    }
    const answer = toBrowser[step - 2 * delay];
    if (answer) {
      const before = prediction.car;
      prediction.correct(answer, 0);
      corrections.push(distanceBetween(before.position, prediction.car.position));
    }
  }
  return { prediction, corrections, serverCar: cars[0]! };
}

describe('Prediction', () => {
  it('moves the car at once, before the server answers', () => {
    const { prediction } = play(() => GAS, 3, { delay: 10 });
    expect(prediction.car.speed).toBeGreaterThan(0);
  });

  it('needs no corrections on a free road, however long the line', () => {
    const { corrections } = play((step) => (step % 20 < 6 ? GAS_LEFT : GAS), 60, { delay: 5 });
    expect(corrections.length).toBeGreaterThan(40);
    expect(Math.max(...corrections)).toBeLessThan(1e-6);
  });

  it('foresees a crash into another car', () => {
    const parked = [ahead(start, 330)];
    const { corrections, prediction, serverCar } = play(() => GAS, 60, { parked });
    expect(Math.max(...corrections)).toBeLessThan(25);
    expect(distanceBetween(prediction.car.position, serverCar.position)).toBeLessThan(60);
  });

  it('shows a crash that happens between two steps at once', () => {
    const fast = { ...start, speed: 400 };
    const touching = ahead(start, (PICKUP.length + VAN.length) / 2 + 3);
    const others = [{ id: 7, car: touching, spec: VAN, course: ROLLING }];
    const prediction = new Prediction(level.map, PICKUP, { car: fast, ackSeq: 0, others, props });
    prediction.step(HANDS_OFF);
    for (const sinceStep of [0, 0.01, 0.02, 0.03]) {
      const drawn = prediction.draw(sinceStep, 0);
      const mine = { car: drawn.car, spec: PICKUP };
      expect(wayClearOf(mine, { car: drawn.others.get(7)!, spec: VAN })).toBeUndefined();
    }
  });

  it('does not guess for long what others do when the server is silent', () => {
    const passing = { ...ahead(start, -400), speed: 200 };
    const others = [
      { id: 7, car: passing, spec: VAN, course: courseOnLane(undefined, passing, 0, VAN) },
    ];
    const prediction = new Prediction(level.map, PICKUP, { car: start, ackSeq: 0, others, props });
    const stepAndLook = (steps: number) => {
      for (let i = 0; i < steps; i++) prediction.step(HANDS_OFF);
      return prediction.draw(0, 0).others.get(7)!.position;
    };
    expect(distanceBetween(stepAndLook(5), passing.position)).toBeGreaterThan(20);
    const last = stepAndLook(30);
    expect(stepAndLook(10)).toEqual(last);
  });

  it('lets others crash into each other and knock over props without waiting', () => {
    const lamp = props.find(({ body }) => distanceBetween(body.position, start.position) < 900)!;
    const { x, y } = lamp.body.position;
    const ramming = { ...createCar({ x: x - 60, y }, 0), speed: 340 };
    const hit = { ...createCar({ x: x - 60, y: y + 800 }, 0), speed: 340 };
    const standing = createCar({ x: x + 60, y: y + 800 }, 0);
    const others = [ramming, hit, standing].map((car, id) => ({
      id,
      car,
      spec: VAN,
      course: ROLLING,
    }));
    const prediction = new Prediction(level.map, PICKUP, { car: start, ackSeq: 0, others, props });
    for (let i = 0; i < 8; i++) prediction.step(HANDS_OFF);
    expect(prediction.props.find(({ id }) => id === lamp.id)!.phase).not.toBe('placed');
    const drawn = prediction.draw(0, 0).others;
    expect(drawn.get(2)!.speed).toBeGreaterThan(20);
    const [a, b] = [1, 2].map((id) => ({ car: drawn.get(id)!, spec: VAN }));
    expect(wayClearOf(a!, b!)).toBeUndefined();
  });

  it('lets go of the controls when the match is over', () => {
    const view = { car: { ...start, speed: 200 }, ackSeq: 0, others: [], props };
    const prediction = new Prediction(level.map, PICKUP, view);
    for (let i = 0; i < 5; i++) prediction.step(GAS);
    prediction.correct({ ...view, isOver: true }, 0);
    expect(prediction.car.speed).toBeLessThan(200);
  });

  it('hides a correction at first and then lets it fade', () => {
    const view = { car: start, ackSeq: 0, others: [], props };
    const prediction = new Prediction(level.map, PICKUP, view);
    prediction.correct({ ...view, car: ahead(start, 30) }, 0);
    const shown = prediction.draw(0, 0);
    expect(distanceBetween(shown.car.position, start.position)).toBeLessThan(0.01);
    const later = prediction.draw(0, 0.5);
    expect(distanceBetween(later.car.position, ahead(start, 30).position)).toBeLessThan(1);
  });

  it('puts a car that is far off right at once', () => {
    const view = { car: start, ackSeq: 0, others: [], props };
    const prediction = new Prediction(level.map, PICKUP, view);
    prediction.correct({ ...view, car: ahead(start, 400) }, 0);
    expect(prediction.draw(0, 0).car.position).toEqual(ahead(start, 400).position);
  });

  it('goes on counting where the server left off after coming back', () => {
    const view = { car: start, ackSeq: 41, others: [], props };
    expect(new Prediction(level.map, PICKUP, view).step(GAS).seq).toBe(42);
  });
});
