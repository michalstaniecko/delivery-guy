import { describe, expect, it } from 'vitest';
import { carCorners, toBody } from '../car/carBody';
import { createCar, groundSpeed, stepCar } from '../car/carPhysics';
import { PICKUP, SPORT, VAN, type CarSpec } from '../car/carSpec';
import type { CrashCar } from '../car/crash';
import type { CarInput, CarState, CollisionWorld } from '../car/types';
import type { Vec2 } from '../iso';
import { polygonsOverlap } from '../polygon';
import { TRAFFIC_KINDS } from '../traffic/trafficKinds';
import { readPropsFile } from '../world/worldFiles';
import { parseProps } from './propCatalogue';
import { basePositionOf, createProps, isWrecked, specOf, stepProps } from './streetProps';
import type { StreetProp } from './streetProps';

const FRAME = 1 / 60;
const { kinds } = parseProps(readPropsFile());
const kindOf = (id: string) => kinds.find((kind) => kind.id === id)!;
const openWorld: CollisionWorld = { isSolidTile: () => false };
const gas: CarInput = {
  accelerate: true,
  brakeOrReverse: false,
  handbrake: false,
  steerLeft: false,
  steerRight: false,
};
const coast: CarInput = { ...gas, accelerate: false };
const brake: CarInput = { ...coast, brakeOrReverse: true };

const placed = (id: string, x = 0, y = 0) => ({ kind: kindOf(id), position: { x, y }, facing: 0 });

/** A car on its way along +x, which reaches the origin after a few frames. */
function carBefore(spec: CarSpec, speed: number, y = 0): CrashCar {
  return { spec, car: { ...createCar({ x: -spec.length / 2 - 12, y }, 0), speed } };
}

interface Scene {
  props: readonly StreetProp[];
  car: CarState;
}

function run(
  { props, car }: Scene,
  spec: CarSpec,
  seconds: number,
  { input = coast, world = openWorld, dt = FRAME, onFrame = (_: Scene): void => {} } = {},
): Scene {
  let scene = { props, car };
  for (let t = 0; t < seconds; t += dt) {
    const moved = stepCar(scene.car, spec, input, dt, world);
    const step = stepProps(scene.props, [{ car: moved, spec }], dt, world);
    scene = { props: step.props, car: step.cars[0]! };
    onFrame(scene);
  }
  return scene;
}

function hit(id: string, spec: CarSpec, speed: number, seconds = 0.3, y = 0) {
  const { car } = carBefore(spec, speed, y);
  return run({ props: createProps([placed(id)]), car }, spec, seconds);
}

const travelled = ({ body, origin }: StreetProp) =>
  Math.hypot(body.position.x - origin.position.x, body.position.y - origin.position.y);

describe('an anchored prop', () => {
  it.each(['hydrant', 'street-lamp', 'traffic-light', 'bollard'])(
    'stops a slow car and stays where it is: %s',
    (id) => {
      const { props, car } = hit(id, PICKUP, 50, 1);
      expect(props[0]!.phase).toBe('placed');
      expect(car.position.x + PICKUP.length / 2).toBeLessThan(kindOf(id).length);
      expect(car.speed).toBeLessThanOrEqual(0);
    },
  );

  it.each(['hydrant', 'street-lamp', 'traffic-light', 'bollard', 'mailbox', 'road-sign'])(
    'is torn off by a fast car and falls away from it: %s',
    (id) => {
      const [prop] = hit(id, PICKUP, 400, 3).props;
      expect(isWrecked(prop!)).toBe(true);
      expect(prop!.phase).toBe('resting');
      expect(prop!.tilt).toBeGreaterThan(1);
      expect(prop!.body.position.x).toBeGreaterThan(40);
    },
  );

  it('slows a light car more than a heavy one', () => {
    const lostBy = (spec: CarSpec) => {
      const free = run({ props: [], car: carBefore(spec, 340).car }, spec, 0.3).car.speed;
      return free - hit('hydrant', spec, 340).car.speed;
    };
    expect(lostBy(VAN)).toBeGreaterThan(10);
    expect(lostBy(SPORT)).toBeGreaterThan(lostBy(PICKUP));
    expect(lostBy(PICKUP)).toBeGreaterThan(lostBy(VAN));
  });

  it('turns a car that catches it with the end of its bumper', () => {
    let mostSpin = 0;
    run(
      { props: createProps([placed('hydrant')]), car: carBefore(SPORT, 400, 12).car },
      SPORT,
      0.2,
      {
        onFrame: ({ car }) => {
          mostSpin = Math.max(mostSpin, Math.abs(car.spin));
        },
      },
    );
    expect(mostSpin).toBeGreaterThan(0.2);
  });

  it('is torn off by traffic just the same', () => {
    const { spec } = TRAFFIC_KINDS.find(({ id }) => id === 'truck')!;
    expect(isWrecked(hit('street-lamp', spec, 150).props[0]!)).toBe(true);
  });

  it('is hit even by the fastest car in the longest frame', () => {
    for (let gap = 0; gap < 60; gap += 5) {
      const car = { ...createCar({ x: -SPORT.length / 2 - gap, y: 10 }, 0), speed: 1180 };
      const { props } = run({ props: createProps([placed('hydrant')]), car }, SPORT, 0.2, {
        dt: 0.05,
      });
      expect(isWrecked(props[0]!)).toBe(true);
      expect(props[0]!.body.position.x).toBeGreaterThan(60);
    }
  });
});

describe('a driver who keeps the gas down', () => {
  /** Speeds as a share of the speed just before the hit. */
  function driveThrough(id: string, spec: CarSpec) {
    const speed = spec.maxForwardSpeed;
    const { car } = carBefore(spec, speed);
    let slowest = 1;
    let secondsSlowed = 0;
    run({ props: createProps([placed(id)]), car }, spec, 4, {
      input: gas,
      onFrame: (scene) => {
        const share = scene.car.speed / speed;
        slowest = Math.min(slowest, share);
        if (share < 0.95) secondsSlowed += FRAME;
      },
    });
    return { slowest, secondsSlowed };
  }

  it.each([PICKUP, SPORT, VAN])('feels a lamp for a good while (car %#)', (spec) => {
    const { slowest, secondsSlowed } = driveThrough('street-lamp', spec);
    expect(slowest).toBeLessThan(0.7);
    expect(slowest).toBeGreaterThan(0.2);
    expect(secondsSlowed).toBeGreaterThan(0.4);
  });

  it('is slowed the more, the heavier the thing', () => {
    const ids = ['cafe-chair', 'bench', 'planter', 'street-lamp'];
    const slowest = ids.map((id) => driveThrough(id, PICKUP).slowest);
    expect(slowest).toEqual([...slowest].sort((a, b) => b - a));
    expect(slowest[0]).toBeGreaterThan(0.95);
    expect(slowest[1]).toBeLessThan(0.93);
  });
});

describe('a loose prop', () => {
  it('flies the farther, the faster the car', () => {
    const distances = [80, 200, 400].map((speed) =>
      travelled(hit('cafe-chair', PICKUP, speed, 4).props[0]!),
    );
    expect(distances[0]).toBeGreaterThan(5);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it('hardly slows the car', () => {
    const { car } = hit('cafe-chair', PICKUP, 400);
    expect(car.speed).toBeGreaterThan(345);
  });

  it('is pushed along by a slow car without falling over when it is low and wide', () => {
    const [planter] = hit('planter', PICKUP, 60, 1).props;
    expect(travelled(planter!)).toBeGreaterThan(1);
    expect(planter!.tilt).toBe(0);
  });

  it('knocks over what it runs into', () => {
    const { car } = carBefore(PICKUP, 420);
    const props = createProps([placed('cafe-parasol'), placed('cafe-chair', 70)]);
    const after = run({ props, car: { ...car, position: { x: -70, y: 0 } } }, PICKUP, 0.35, {
      onFrame: ({ car: { position } }) => {
        // The car itself never reaches the chair.
        expect(position.x + PICKUP.length / 2).toBeLessThan(200);
      },
    });
    expect(after.props[1]!.phase).not.toBe('placed');
  });

  it('cannot tear a hydrant off the ground', () => {
    const [chair, hydrant] = createProps([placed('cafe-chair'), placed('hydrant', 40)]);
    const flying = {
      ...chair!,
      phase: 'moving' as const,
      body: { ...chair!.body, velocity: { x: 500, y: 0 } },
    };
    let props: readonly StreetProp[] = [flying, hydrant!];
    for (let t = 0; t < 2; t += FRAME) props = stepProps(props, [], FRAME, openWorld).props;
    expect(props[1]!.phase).toBe('placed');
    expect(props[0]!.body.position.x).toBeLessThan(40);
  });

  it('passes on momentum without adding any', () => {
    const [chair] = createProps([placed('planter')]);
    const spec = PICKUP;
    const car = { ...createCar({ x: -spec.length / 2 - 3, y: 4 }, 0), speed: 300 };
    const step = stepProps([chair!], [{ car, spec }], 0, openWorld);
    const { velocity } = toBody(step.cars[0]!, spec);
    const hitProp = step.props[0]!;
    expect(velocity.x * spec.mass + hitProp.body.velocity.x * specOf(hitProp).mass).toBeCloseTo(
      300 * spec.mass,
      3,
    );
  });
});

describe('every prop', () => {
  it.each(kinds.map(({ id }) => id))('comes to rest after a crash: %s', (id) => {
    const start = { props: createProps([placed(id)]), car: carBefore(SPORT, 590, 6).car };
    const { props } = run(run(start, SPORT, 0.2), SPORT, 0.5, { input: brake });
    const rested = run({ props, car: createCar({ x: 0, y: 5000 }, 0) }, SPORT, 5).props;
    expect(rested[0]!.phase).toBe('resting');
    expect(rested[0]!.altitude).toBe(0);
    expect(travelled(rested[0]!)).toBeLessThan(700);
  });

  it('is left alone, as the same object, while nothing touches it', () => {
    const props = createProps(kinds.map(({ id }, i) => placed(id, i * 200)));
    const far: CrashCar = { car: createCar({ x: 0, y: 5000 }, 0), spec: PICKUP };
    const step = stepProps(props, [far], FRAME, openWorld);
    expect(step.props.every((prop, i) => prop === props[i])).toBe(true);
    expect(step.cars[0]).toBe(far.car);
  });

  it('falls with its foot where it stood', () => {
    let [lamp] = createProps([placed('street-lamp')]);
    const foot: Vec2 = { ...lamp!.body.position };
    lamp = { ...lamp!, phase: 'moving', tiltRate: 2 };
    for (let t = 0; t < 2; t += FRAME) [lamp] = stepProps([lamp!], [], FRAME, openWorld).props;
    expect(lamp!.phase).toBe('resting');
    expect(basePositionOf(lamp!).x).toBeCloseTo(foot.x);
    expect(basePositionOf(lamp!).y).toBeCloseTo(foot.y);
  });

  it('never ends up inside a car, and a car never in a wall, however wildly it is driven', () => {
    const world: CollisionWorld = {
      isSolidTile: (col, row) => Math.max(Math.abs(col), Math.abs(row)) > 3,
    };
    const ids = kinds.map(({ id }) => id);
    const props = createProps(
      Array.from({ length: 40 }, (_, i) =>
        placed(ids[i % ids.length]!, ((i % 8) - 3.5) * 50, (Math.floor(i / 8) - 2) * 50),
      ),
    );
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let scene: Scene = { props, car: createCar({ x: 0, y: -200 }, -Math.PI / 2) };
    let overlaps = 0;
    for (let i = 0; i < 200; i++) {
      const input: CarInput = {
        // Backs up now and then, or it would soon be stuck at a wall.
        accelerate: i % 8 < 5,
        brakeOrReverse: i % 8 >= 5,
        handbrake: random() < 0.2,
        steerLeft: random() < 0.4,
        steerRight: random() < 0.4,
      };
      scene = run(scene, PICKUP, 0.3, {
        input,
        world,
        onFrame: ({ props: now, car }) => {
          const outline = carCorners(car, PICKUP);
          expect(Number.isFinite(groundSpeed(car))).toBe(true);
          const isInside = now.some(
            (prop) =>
              prop.altitude === 0 &&
              polygonsOverlap(carCorners(prop.body, specOf(prop)), outline, 6),
          );
          if (isInside) overlaps++;
        },
      });
    }
    expect(overlaps).toBe(0);
    expect(scene.props.filter(({ phase }) => phase !== 'placed').length).toBeGreaterThan(5);
  });
});
