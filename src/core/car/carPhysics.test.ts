import { describe, expect, it } from 'vitest';
import {
  headingToVector,
  TILE_WIDTH,
  tileCenterToWorld,
  worldToTile,
  worldToTileFloat,
} from '../iso';
import { carCorners } from './carBody';
import { createCar, groundSpeed, speedToKmh, stepCar } from './carPhysics';
import type { CarSpec } from './carSpec';
import { SIMULATION } from './simulation';
import type { CarInput, CarState, CollisionWorld } from './types';
import { VEHICLES } from './vehicles';

const FRAME = 1 / 60;
/** Fixed here, so that tuning the cars of the game does not move the goalposts. */
const CAR: CarSpec = {
  mass: 1500,
  length: 72,
  width: 32,
  bodyHeight: 28,
  maxForwardSpeed: 380,
  maxReverseSpeed: 130,
  acceleration: 220,
  reverseAcceleration: 160,
  brakeDeceleration: 600,
  handbrakeDeceleration: 200,
  rollingDrag: 120,
  slowGroundSpeedFactor: 1,
  slowGroundDeceleration: 600,
  steeringRate: 2,
  fullLockSpeed: 90,
  rotationalInertia: 0.5,
  axleOffset: 24,
  frontGrip: 330,
  rearGrip: 270,
  rearGripWhileBraking: 0.6,
  rearGripWithHandbrake: 0.3,
  countersteer: 0.9,
  collisionBounce: 0.25,
  wallFriction: 0.25,
};
const openWorld: CollisionWorld = { isSolidTile: () => false };
/** Every tile past col 2 is solid, so the wall's face lies at `WALL_COL`. */
const wall: CollisionWorld = { isSolidTile: (col) => col > 2 };
const WALL_COL = 2.5;
/** Heading straight into `wall`; adding to it turns the nose toward lower rows. */
const INTO_WALL = -Math.PI / 4;
const singleTile = { col: 3, row: 0 };
const singleTileObstacle: CollisionWorld = {
  isSolidTile: (col, row) => col === singleTile.col && row === singleTile.row,
};

const noInput: CarInput = {
  accelerate: false,
  brakeOrReverse: false,
  handbrake: false,
  steerLeft: false,
  steerRight: false,
};
const gas = { ...noInput, accelerate: true };
const brake = { ...noInput, brakeOrReverse: true };

function drive(
  car: CarState,
  input: Partial<CarInput>,
  seconds: number,
  world: CollisionWorld = openWorld,
  onFrame?: (car: CarState) => void,
  spec = CAR,
): CarState {
  let state = car;
  for (let t = 0; t < seconds; t += FRAME) {
    state = stepCar(state, spec, { ...noInput, ...input }, FRAME, world);
    onFrame?.(state);
  }
  return state;
}

function moving(speed: number, heading = 0): CarState {
  return { ...createCar({ x: 0, y: 0 }, heading), speed };
}

/** Signed heading change in (-π, π], so wrapping past 0 does not confuse tests. */
function turnedBy(from: CarState, to: CarState): number {
  const delta = to.heading - from.heading;
  return Math.atan2(Math.sin(delta), Math.cos(delta));
}

/** Direction of travel relative to the nose, in degrees; far from 0 while sliding. */
function slideAngle({ speed, sideSpeed }: CarState): number {
  return (Math.atan2(sideSpeed, speed) * 180) / Math.PI;
}

/** How deep (px) solid ground reaches into the car body, sampled on a 1 px grid. */
function penetrationDepth(car: CarState, world: CollisionWorld): number {
  const forward = headingToVector(car.heading);
  const left = { x: forward.y, y: -forward.x };
  const halfLength = CAR.length / 2;
  const halfWidth = CAR.width / 2;
  let deepest = 0;
  for (let along = -halfLength; along <= halfLength; along++) {
    for (let across = -halfWidth; across <= halfWidth; across++) {
      const { col, row } = worldToTile({
        x: car.position.x + forward.x * along + left.x * across,
        y: car.position.y + forward.y * along + left.y * across,
      });
      if (!world.isSolidTile(col, row)) continue;
      const depth = Math.min(halfLength - Math.abs(along), halfWidth - Math.abs(across));
      deepest = Math.max(deepest, depth);
    }
  }
  return deepest;
}

describe('throttle and brakes', () => {
  it('accelerates forward along the heading', () => {
    const facingUpScreen = createCar({ x: 0, y: 0 }, Math.PI / 2);
    const car = drive(facingUpScreen, gas, 1);
    expect(car.speed).toBeGreaterThan(0);
    expect(car.position.y).toBeLessThan(-50);
    expect(car.position.x).toBeCloseTo(0, 6);
  });

  it('never exceeds the maximum forward speed', () => {
    const car = drive(createCar({ x: 0, y: 0 }, 0), gas, 10);
    expect(car.speed).toBeCloseTo(CAR.maxForwardSpeed);
  });

  it('brakes to a stop first, then reverses', () => {
    let car = drive(moving(300), brake, 0.3);
    expect(car.speed).toBeGreaterThan(0);
    expect(car.speed).toBeLessThan(300 - CAR.acceleration * 0.3);

    car = drive(car, brake, 1.5);
    expect(car.speed).toBeLessThan(0);
  });

  it('caps reverse speed', () => {
    const car = drive(createCar({ x: 0, y: 0 }, 0), brake, 10);
    expect(car.speed).toBeCloseTo(-CAR.maxReverseSpeed);
    expect(car.position.x).toBeLessThan(0);
  });

  it('throttle while reversing brakes before driving forward', () => {
    let car = drive(moving(-CAR.maxReverseSpeed), gas, 0.1);
    expect(car.speed).toBeLessThan(0);
    car = drive(car, gas, 1);
    expect(car.speed).toBeGreaterThan(0);
  });

  it('rolls to a stop without pedals and does not start reversing', () => {
    let lowest = Infinity;
    const car = drive(moving(200), {}, 5, openWorld, (s) => (lowest = Math.min(lowest, s.speed)));
    expect(car.speed).toBe(0);
    expect(lowest).toBe(0);
  });

  it('clamps huge time steps', () => {
    const car = stepCar(createCar({ x: 0, y: 0 }, 0), CAR, gas, 10, openWorld);
    expect(car.speed).toBeCloseTo(CAR.acceleration * SIMULATION.maxFrameDt);
  });
});

describe('steering', () => {
  it('does not turn while stationary', () => {
    const car = createCar({ x: 0, y: 0 }, 1);
    expect(drive(car, { steerLeft: true }, 1).heading).toBe(1);
  });

  it('turns left counter-clockwise when driving forward', () => {
    const start = moving(200);
    const car = drive(start, { accelerate: true, steerLeft: true }, 0.2);
    expect(turnedBy(start, car)).toBeGreaterThan(0);
  });

  it('turns right clockwise when driving forward', () => {
    const start = moving(200);
    const car = drive(start, { accelerate: true, steerRight: true }, 0.2);
    expect(turnedBy(start, car)).toBeLessThan(0);
  });

  it('mirrors steering in reverse', () => {
    const start = moving(-100);
    const car = drive(start, { brakeOrReverse: true, steerLeft: true }, 0.2);
    expect(turnedBy(start, car)).toBeLessThan(0);
  });

  it('turns more slowly at crawling speed than at cruising speed', () => {
    const turnIn = (speed: number) => drive(moving(speed), { steerLeft: true }, 0.2).spin;
    expect(turnIn(30)).toBeLessThan(turnIn(200));
  });
});

describe('sliding', () => {
  const TOP_SPEED = CAR.maxForwardSpeed;
  const turnLeft = { accelerate: true, steerLeft: true };

  it('grips in a bend taken slowly', () => {
    const car = drive(moving(120), { steerLeft: true }, 0.7);
    expect(turnedBy(moving(120), car)).toBeGreaterThan(1);
    // The nose leads and the rear wheels follow, so nothing slides outward.
    expect(slideAngle(car)).toBeGreaterThan(0);
  });

  it('swings the tail out in a bend taken at top speed', () => {
    const car = drive(moving(TOP_SPEED), turnLeft, 0.9);
    expect(slideAngle(car)).toBeLessThan(-10);
  });

  it('runs wider at top speed than at half of it', () => {
    const turnRadius = (speed: number) => {
      const car = drive(moving(speed), { steerLeft: true }, 0.3);
      return groundSpeed(car) / car.spin;
    };
    expect(turnRadius(TOP_SPEED)).toBeGreaterThan(turnRadius(TOP_SPEED / 2) * 1.5);
  });

  it('straightens out by itself soon after the wheel is released', () => {
    const sliding = drive(moving(TOP_SPEED), turnLeft, 1);
    const car = drive(sliding, gas, 0.7);
    expect(Math.abs(slideAngle(car))).toBeLessThan(2);
    expect(Math.abs(car.spin)).toBeLessThan(0.1);
    expect(Math.abs(turnedBy(sliding, car))).toBeLessThan(Math.PI / 6);
  });

  it('loses speed while sliding even with the throttle down', () => {
    expect(groundSpeed(drive(moving(TOP_SPEED), turnLeft, 1.2))).toBeLessThan(TOP_SPEED * 0.97);
  });

  it('slides the same way to both sides', () => {
    const left = drive(moving(TOP_SPEED), turnLeft, 0.8);
    const right = drive(moving(TOP_SPEED), { accelerate: true, steerRight: true }, 0.8);
    expect(right.spin).toBeCloseTo(-left.spin);
    expect(right.sideSpeed).toBeCloseTo(-left.sideSpeed);
  });

  it('regains control even when thrown fully sideways', () => {
    const sideways = { ...moving(0), sideSpeed: 300, spin: 3 };
    const car = drive(sideways, turnLeft, 1.5);
    expect(Math.abs(car.spin)).toBeLessThan(CAR.steeringRate * 1.6);
    expect(Math.abs(slideAngle(car))).toBeLessThan(45);
  });

  it('comes to a complete rest after a slide', () => {
    const car = drive(drive(moving(TOP_SPEED), turnLeft, 1), {}, 6);
    expect(groundSpeed(car)).toBeLessThan(0.01);
    expect(Math.abs(car.spin)).toBeLessThan(0.001);
  });
});

describe('handbrake', () => {
  const CRUISING_SPEED = CAR.maxForwardSpeed * 0.75;
  const turnLeft = { accelerate: true, steerLeft: true };

  it('swings the tail out in a bend that the car otherwise takes with grip', () => {
    const gripping = drive(moving(CRUISING_SPEED), turnLeft, 0.5);
    const sliding = drive(moving(CRUISING_SPEED), { ...turnLeft, handbrake: true }, 0.5);
    expect(slideAngle(gripping)).toBeGreaterThan(-10);
    expect(slideAngle(sliding)).toBeLessThan(-25);
    expect(sliding.spin).toBeGreaterThan(gripping.spin);
  });

  it('slides the same way to both sides', () => {
    const left = drive(moving(CRUISING_SPEED), { steerLeft: true, handbrake: true }, 0.4);
    const right = drive(moving(CRUISING_SPEED), { steerRight: true, handbrake: true }, 0.4);
    expect(right.spin).toBeCloseTo(-left.spin);
    expect(right.sideSpeed).toBeCloseTo(-left.sideSpeed);
  });

  it('keeps the car straight when the wheel is straight', () => {
    const car = drive(moving(CRUISING_SPEED), { handbrake: true }, 0.5);
    expect(car.heading).toBe(0);
    expect(car.sideSpeed).toBeCloseTo(0);
  });

  it('slows the car less than the brakes, but more than letting it roll', () => {
    const speedAfter = (input: Partial<CarInput>) =>
      drive(moving(CRUISING_SPEED), input, 0.3).speed;
    expect(speedAfter({ handbrake: true })).toBeLessThan(speedAfter({}));
    expect(speedAfter({ handbrake: true })).toBeGreaterThan(speedAfter(brake));
    expect(speedAfter({ ...brake, handbrake: true })).toBeCloseTo(speedAfter(brake));
  });

  it.each([gas, brake])('holds the car still against the pedals', (pedal) => {
    expect(drive(moving(0), { ...pedal, handbrake: true }, 1).speed).toBe(0);
  });

  it('stops a reversing car', () => {
    expect(drive(moving(-100), { ...brake, handbrake: true }, 1).speed).toBe(0);
  });
});

describe('collisions', () => {
  const start = (heading: number, speed = 0): CarState => ({
    ...createCar(tileCenterToWorld({ col: 0, row: 0 }), heading),
    speed,
  });
  const noseGap = (car: CarState) =>
    WALL_COL - Math.max(...carCorners(car, CAR).map((corner) => worldToTileFloat(corner).col));

  /** Drives until the first touch and returns the car right after it. */
  function hitWall(heading: number, speed: number): CarState {
    let car = start(heading, speed);
    for (let i = 0; i < 300; i++) {
      const next = stepCar(car, CAR, gas, FRAME, wall);
      if (Math.abs(next.spin) > 0.01 || next.speed < car.speed - 5) return next;
      car = next;
    }
    throw new Error('The car never reached the wall');
  }

  it('comes to rest against a wall without overlapping it', () => {
    let deepest = 0;
    const car = drive(start(INTO_WALL), gas, 4, wall, (s) => {
      deepest = Math.max(deepest, penetrationDepth(s, wall));
    });
    expect(deepest).toBe(0);
    expect(noseGap(car)).toBeGreaterThanOrEqual(0);
    expect(noseGap(car)).toBeLessThan(0.05);
    expect(groundSpeed(car)).toBeLessThan(5);
  });

  it('bounces straight back off a head-on hit, harder at higher speed', () => {
    const slow = hitWall(INTO_WALL, 100);
    const fast = hitWall(INTO_WALL, 350);
    expect(fast.speed).toBeLessThan(slow.speed);
    expect(slow.speed).toBeLessThan(0);
    expect(fast.speed).toBeGreaterThan(-CAR.maxForwardSpeed * 0.3);
    expect(Math.abs(fast.spin)).toBeLessThan(0.01);
  });

  it.each([1, -1])('turns the nose along the wall after a glancing hit (side %i)', (side) => {
    const glancing = start(INTO_WALL + side * (Math.PI / 3), 250);
    const car = drive(glancing, gas, 1.5, wall);
    const angleToWall = Math.PI / 2 - side * turnedBy(start(INTO_WALL), car);
    expect(Math.abs(angleToWall)).toBeLessThan(0.15);
  });

  it('keeps more speed the more glancing the hit', () => {
    const speedAfter = (degreesOffWall: number) => {
      const heading = INTO_WALL + ((90 - degreesOffWall) * Math.PI) / 180;
      return groundSpeed(hitWall(heading, 300));
    };
    expect(speedAfter(15)).toBeGreaterThan(speedAfter(40));
    expect(speedAfter(40)).toBeGreaterThan(speedAfter(75));
    expect(speedAfter(15)).toBeGreaterThan(240);
  });

  it('scrapes along a row of tiles without catching on the joints between them', () => {
    const alongWall = INTO_WALL + Math.PI / 2 - 0.1;
    let slowest = Infinity;
    const touching = drive(start(alongWall, 200), gas, 1.5, wall);
    const car = drive(touching, gas, 2, wall, (s) => (slowest = Math.min(slowest, s.speed)));
    expect(slowest).toBeGreaterThan(200);
    expect(worldToTileFloat(car.position).row).toBeLessThan(-5);
  });

  it.each([
    { lane: 0, heading: 0, blocked: true },
    { lane: 8, heading: 0.1, blocked: true },
    { lane: -12, heading: -0.2, blocked: true },
    // Clips the tile's bottom corner with its side, then slides past it.
    { lane: 64 + CAR.width / 2 - 4, heading: 0, blocked: false },
  ])(
    'keeps a solid tile corner out of the car body ($lane px, $heading rad)',
    ({ lane, heading, blocked }) => {
      const obstacle = tileCenterToWorld(singleTile);
      let deepest = 0;
      let furthest = -Infinity;
      drive(
        createCar({ x: 0, y: obstacle.y + lane }, heading),
        gas,
        1.5,
        singleTileObstacle,
        (s) => {
          deepest = Math.max(deepest, penetrationDepth(s, singleTileObstacle));
          furthest = Math.max(furthest, s.position.x);
        },
      );
      expect(furthest < obstacle.x).toBe(blocked);
      expect(deepest).toBe(0);
    },
  );

  it('spins when a tile corner clips one end of the bumper', () => {
    const obstacle = tileCenterToWorld(singleTile);
    const clipping = {
      ...createCar({ x: obstacle.x - 130, y: obstacle.y + 12 }, 0),
      speed: 300,
    };
    let fastestSpin = 0;
    drive(clipping, gas, 0.4, singleTileObstacle, (s) => {
      fastestSpin = Math.max(fastestSpin, s.spin);
    });
    expect(fastestSpin).toBeGreaterThan(0.5);
  });

  it.each([
    { name: 'thick walls', isSolidTile: (col: number, row: number) => col > 2 || row > 0 },
    {
      name: 'walls one tile thick',
      isSolidTile: (col: number, row: number) => (col === 3 && row <= 1) || (row === 1 && col <= 3),
    },
  ])('stays in an inner corner it is driven into ($name)', ({ isSolidTile }) => {
    const intoCorner = INTO_WALL - Math.PI / 4;
    for (const heading of [-0.6, -0.3, 0, 0.3, 0.6].map((turn) => intoCorner + turn)) {
      let deepest = 0;
      const car = drive(start(heading), gas, 5, { isSolidTile }, (s) => {
        deepest = Math.max(deepest, penetrationDepth(s, { isSolidTile }));
      });
      const { col, row } = worldToTileFloat(car.position);
      expect(deepest).toBe(0);
      expect(col).toBeLessThan(2.5);
      expect(row).toBeLessThan(0.5);
    }
  });

  it('never overlaps solid ground, however wildly it is driven', () => {
    const maze: CollisionWorld = {
      isSolidTile: (col, row) =>
        Math.abs(col) > 6 || Math.abs(row) > 6 || (col % 3 === 0 && row % 3 === 0 && col !== 0),
    };
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let car = createCar(tileCenterToWorld({ col: 1, row: 1 }), 0);
    let deepest = 0;
    for (let i = 0; i < 400; i++) {
      const input: CarInput = {
        accelerate: random() < 0.75,
        brakeOrReverse: random() < 0.25,
        handbrake: random() < 0.25,
        steerLeft: random() < 0.4,
        steerRight: random() < 0.4,
      };
      car = drive(car, input, 0.3, maze);
      deepest = Math.max(deepest, penetrationDepth(car, maze));
    }
    expect(deepest).toBe(0);
  });

  it('can back away after driving nose-first into a wall', () => {
    const stuck = drive(start(INTO_WALL + 0.3), gas, 4, wall);
    const car = drive(stuck, brake, 1, wall);
    expect(noseGap(car)).toBeGreaterThan(0.4);
  });
});

describe('speedToKmh', () => {
  it('converts world pixels per second to km/h', () => {
    expect(speedToKmh(SIMULATION.pixelsPerMetre)).toBeCloseTo(3.6);
    expect(speedToKmh(CAR.maxForwardSpeed)).toBeCloseTo(80.5, 0);
  });
});

describe('slow ground', () => {
  const LIMIT = 190;
  const grass: CollisionWorld = { isSolidTile: () => false, speedLimitAt: () => LIMIT };
  const start = createCar({ x: 0, y: 0 }, 0);

  it('caps acceleration at the limit', () => {
    expect(drive(start, gas, 5, grass).speed).toBeCloseTo(LIMIT);
  });

  it('eases a faster car down to the limit instead of stopping it at once', () => {
    const fast = { ...start, speed: CAR.maxForwardSpeed };
    const afterOneFrame = stepCar(fast, CAR, gas, FRAME, grass).speed;
    expect(afterOneFrame).toBeGreaterThan(LIMIT);
    expect(afterOneFrame).toBeLessThan(fast.speed);
    expect(drive(fast, gas, 1, grass).speed).toBeCloseTo(LIMIT);
  });

  it('slows a car made for it less', () => {
    const offRoader = { ...CAR, slowGroundSpeedFactor: 1.5 };
    let car = start;
    for (let i = 0; i < 300; i++) car = stepCar(car, offRoader, gas, FRAME, grass);
    expect(car.speed).toBeCloseTo(LIMIT * 1.5);
  });

  it('leaves braking and reversing below the limit unchanged', () => {
    expect(drive(start, brake, 3, grass).speed).toBeCloseTo(-CAR.maxReverseSpeed);
  });
});

describe.each(Object.values(VEHICLES))('the $id', ({ spec }) => {
  const flatOut = { ...moving(0), speed: spec.maxForwardSpeed };
  const steer = (seconds: number, input: Partial<CarInput>, from = flatOut) =>
    drive(from, input, seconds, openWorld, undefined, spec);

  it('can be caught after a full second of full lock at top speed', () => {
    const car = steer(0.8, gas, steer(1, { accelerate: true, steerLeft: true }));
    expect(Math.abs(slideAngle(car))).toBeLessThan(3);
    expect(car.speed).toBeGreaterThan(0);
  });

  it('drifts through a bend on a pull of the handbrake and drives out of it', () => {
    const cruising = { ...flatOut, speed: spec.maxForwardSpeed * 0.75 };
    const turn = { accelerate: true, steerLeft: true };
    const gripping = steer(0.4, turn, cruising);
    const drifting = steer(0.4, { ...turn, handbrake: true }, cruising);
    expect(slideAngle(gripping)).toBeGreaterThan(-10);
    expect(slideAngle(drifting)).toBeLessThan(-20);

    const recovered = steer(0.7, gas, drifting);
    expect(Math.abs(slideAngle(recovered))).toBeLessThan(5);
    expect(turnedBy(cruising, recovered)).toBeGreaterThan(Math.PI / 6);
    expect(turnedBy(cruising, recovered)).toBeLessThan(Math.PI / 2);
  });

  it('regains control even when thrown fully sideways', () => {
    const sideways = { ...moving(0), sideSpeed: spec.maxForwardSpeed * 0.8, spin: 3 };
    const car = steer(1.5, gas, sideways);
    expect(Math.abs(slideAngle(car))).toBeLessThan(10);
    expect(Math.abs(car.spin)).toBeLessThan(0.5);
  });

  it('turns around within a two-tile road when driven slowly', () => {
    const slow = { ...flatOut, speed: 80 };
    let widest = 0;
    drive(
      slow,
      { steerLeft: true },
      2.2,
      openWorld,
      (s) => {
        widest = Math.max(widest, Math.abs(s.position.y));
      },
      spec,
    );
    expect(widest).toBeLessThan(2 * TILE_WIDTH * Math.SQRT1_2);
  });
});
