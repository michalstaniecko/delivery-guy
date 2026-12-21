import { describe, expect, it } from 'vitest';
import { CAR_TUNING, createCar, footprint, speedToKmh, stepCar } from './carPhysics';
import { headingToVector, tileCenterToWorld, worldToTile, worldToTileFloat } from '../iso';
import type { CarInput, CarState, CollisionWorld } from './types';

const FRAME = 1 / 60;
const openWorld: CollisionWorld = { isSolidAt: () => false };
const WALL_X = 200;
const wallOnTheRight: CollisionWorld = { isSolidAt: (p) => p.x > WALL_X };

/** A tile edge, which runs diagonally in world space: everything past row −0.5 is solid. */
const tileEdgeWall: CollisionWorld = { isSolidAt: (p) => worldToTileFloat(p).row < -0.5 };
/** Heading straight into `tileEdgeWall`. */
const INTO_TILE_EDGE = Math.PI / 4;
const singleTile = { col: 3, row: 0 };
const singleTileObstacle: CollisionWorld = {
  isSolidAt: (p) => {
    const tile = worldToTile(p);
    return tile.col === singleTile.col && tile.row === singleTile.row;
  },
};

const noInput: CarInput = {
  accelerate: false,
  brakeOrReverse: false,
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
): CarState {
  let state = car;
  for (let t = 0; t < seconds; t += FRAME) {
    state = stepCar(state, { ...noInput, ...input }, FRAME, world);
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

function overlaps(car: CarState, world: CollisionWorld): boolean {
  return footprint(car).some((p) => world.isSolidAt(p));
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
    expect(car.speed).toBe(CAR_TUNING.maxForwardSpeed);
  });

  it('brakes to a stop first, then reverses', () => {
    let car = drive(moving(300), brake, 0.3);
    expect(car.speed).toBeGreaterThan(0);
    expect(car.speed).toBeLessThan(300 - CAR_TUNING.acceleration * 0.3);

    car = drive(car, brake, 1.5);
    expect(car.speed).toBeLessThan(0);
  });

  it('caps reverse speed', () => {
    const car = drive(createCar({ x: 0, y: 0 }, 0), brake, 10);
    expect(car.speed).toBe(-CAR_TUNING.maxReverseSpeed);
    expect(car.position.x).toBeLessThan(0);
  });

  it('throttle while reversing brakes before driving forward', () => {
    let car = drive(moving(-CAR_TUNING.maxReverseSpeed), gas, 0.1);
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
    const car = stepCar(createCar({ x: 0, y: 0 }, 0), gas, 10, openWorld);
    expect(car.speed).toBeCloseTo(CAR_TUNING.acceleration * CAR_TUNING.maxFrameDt);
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
    const crawl = moving(10);
    const cruise = moving(200);
    const turnLeft = { steerLeft: true };
    expect(
      turnedBy(crawl, stepCar(crawl, { ...noInput, ...turnLeft }, FRAME, openWorld)),
    ).toBeLessThan(
      turnedBy(cruise, stepCar(cruise, { ...noInput, ...turnLeft }, FRAME, openWorld)),
    );
  });
});

describe('collisions', () => {
  it('stops before a wall and never overlaps it', () => {
    let everOverlapped = false;
    const car = drive(createCar({ x: 0, y: 0 }, 0), gas, 3, wallOnTheRight, (s) => {
      everOverlapped ||= overlaps(s, wallOnTheRight);
    });
    expect(everOverlapped).toBe(false);
    expect(car.position.x + CAR_TUNING.carLength / 2).toBeLessThanOrEqual(WALL_X);
    expect(car.position.x + CAR_TUNING.carLength / 2).toBeGreaterThan(WALL_X - 10);
  });

  it('bounces back a little on impact', () => {
    const nearWall = {
      ...moving(300),
      position: { x: WALL_X - CAR_TUNING.carLength / 2 - 1, y: 0 },
    };
    const car = stepCar(nearWall, noInput, FRAME, wallOnTheRight);
    expect(car.speed).toBeLessThan(0);
    expect(car.speed).toBeGreaterThan(-300 * CAR_TUNING.collisionBounce - 1);
  });

  it('slides along a wall hit at an angle', () => {
    const angledTowardWall = createCar({ x: 0, y: 0 }, Math.PI / 6);
    let everOverlapped = false;
    const car = drive(angledTowardWall, gas, 3, wallOnTheRight, (s) => {
      everOverlapped ||= overlaps(s, wallOnTheRight);
    });
    expect(everOverlapped).toBe(false);
    expect(car.position.y).toBeLessThan(-150);
    expect(car.speed).toBeGreaterThan(0);
  });

  it.each([20, 45, 60])('slides along a tile edge hit at %i°', (degrees) => {
    const towardWall = INTO_TILE_EDGE + ((90 - degrees) * Math.PI) / 180;
    let everOverlapped = false;
    const car = drive(createCar({ x: 0, y: 0 }, towardWall), gas, 3, tileEdgeWall, (s) => {
      everOverlapped ||= overlaps(s, tileEdgeWall);
    });
    expect(everOverlapped).toBe(false);
    expect(car.speed).toBeGreaterThan(30);
    expect(Math.hypot(car.position.x, car.position.y)).toBeGreaterThan(80);
  });

  it.each([
    { lane: 0, heading: 0, blocked: true },
    { lane: 8, heading: 0.1, blocked: true },
    { lane: -12, heading: -0.2, blocked: true },
    // Clips the tile's bottom corner with its side, then slides past it.
    { lane: 64 + CAR_TUNING.carWidth / 2 - 4, heading: 0, blocked: false },
  ])(
    'keeps a solid tile corner out of the car body ($lane px, $heading rad)',
    ({ lane, heading, blocked }) => {
      const obstacle = tileCenterToWorld(singleTile);
      let deepestPoke = 0;
      const car = drive(
        createCar({ x: 0, y: obstacle.y + lane }, heading),
        gas,
        3,
        singleTileObstacle,
        (s) => {
          deepestPoke = Math.max(deepestPoke, penetrationDepth(s, singleTileObstacle));
        },
      );
      expect(car.position.x < obstacle.x).toBe(blocked);
      expect(deepestPoke).toBeLessThanOrEqual(CAR_TUNING.footprintSampleSpacing / 2);
    },
  );

  it('refuses to rotate into a wall', () => {
    const touchingWall = {
      ...moving(0, Math.PI / 2),
      position: { x: WALL_X - CAR_TUNING.carWidth / 2 - 0.5, y: 0 },
    };
    const car = drive(touchingWall, { accelerate: true, steerRight: true }, 1, wallOnTheRight);
    expect(overlaps(car, wallOnTheRight)).toBe(false);
  });
});

/** How deep (px) solid ground reaches into the car body, sampled on a 1 px grid. */
function penetrationDepth(car: CarState, world: CollisionWorld): number {
  const forward = headingToVector(car.heading);
  const left = { x: forward.y, y: -forward.x };
  const halfLength = CAR_TUNING.carLength / 2;
  const halfWidth = CAR_TUNING.carWidth / 2;
  let deepest = 0;
  for (let along = -halfLength; along <= halfLength; along++) {
    for (let across = -halfWidth; across <= halfWidth; across++) {
      const point = {
        x: car.position.x + forward.x * along + left.x * across,
        y: car.position.y + forward.y * along + left.y * across,
      };
      if (!world.isSolidAt(point)) continue;
      const depth = Math.min(halfLength - Math.abs(along), halfWidth - Math.abs(across));
      deepest = Math.max(deepest, depth);
    }
  }
  return deepest;
}

describe('footprint', () => {
  it('outlines the car along its heading', () => {
    const points = footprint(createCar({ x: 100, y: 50 }, 0));
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    points.forEach((point, i) => {
      const next = points[(i + 1) % points.length]!;
      expect(Math.hypot(next.x - point.x, next.y - point.y)).toBeLessThanOrEqual(
        CAR_TUNING.footprintSampleSpacing,
      );
    });
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(CAR_TUNING.carLength);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(CAR_TUNING.carWidth);
  });
});

describe('speedToKmh', () => {
  it('converts world pixels per second to km/h', () => {
    expect(speedToKmh(CAR_TUNING.pixelsPerMetre)).toBeCloseTo(3.6);
    expect(speedToKmh(CAR_TUNING.maxForwardSpeed)).toBeCloseTo(80.5, 0);
  });
});

describe('slow ground', () => {
  const LIMIT = 190;
  const grass: CollisionWorld = { isSolidAt: () => false, speedLimitAt: () => LIMIT };
  const start = createCar({ x: 0, y: 0 }, 0);

  it('caps acceleration at the limit', () => {
    expect(drive(start, gas, 5, grass).speed).toBeCloseTo(LIMIT);
  });

  it('eases a faster car down to the limit instead of stopping it at once', () => {
    const fast = { ...start, speed: CAR_TUNING.maxForwardSpeed };
    const afterOneFrame = stepCar(fast, gas, FRAME, grass).speed;
    expect(afterOneFrame).toBeGreaterThan(LIMIT);
    expect(afterOneFrame).toBeLessThan(fast.speed);
    expect(drive(fast, gas, 1, grass).speed).toBeCloseTo(LIMIT);
  });

  it('leaves braking and reversing below the limit unchanged', () => {
    expect(drive(start, brake, 3, grass).speed).toBeCloseTo(-CAR_TUNING.maxReverseSpeed);
  });
});
