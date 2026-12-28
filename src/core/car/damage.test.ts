import { describe, expect, it } from 'vitest';
import { headingToVector, tileCenterToWorld, TILE_SIDE } from '../iso';
import { createCar, stepCar } from './carPhysics';
import { PICKUP, SPORT, VAN, type CarSpec } from './carSpec';
import { crash } from './crash';
import {
  BODY_PARTS,
  isDamaged,
  isSameDamage,
  mapParts,
  NO_DAMAGE,
  withDamage,
  type Damage,
} from './damage';
import { HANDS_OFF } from './input';
import type { CarInput, CarState, CollisionWorld } from './types';

const FRAME = 1 / 60;
const OPEN_GROUND: CollisionWorld = { isSolidTile: () => false };
/** Solid from the edge of tile column 5 on, square to a car that drives along the columns. */
const WALL: CollisionWorld = { isSolidTile: (col) => col >= 5 };
const TOWARD_WALL = -Math.PI / 4;
const GAS: CarInput = { ...HANDS_OFF, accelerate: true };
const WRECKED = mapParts(() => 1);

const damaged = (parts: Partial<Damage>): Damage => ({ ...NO_DAMAGE, ...parts });

function drive(
  car: CarState,
  input: CarInput,
  seconds: number,
  { spec = PICKUP, world = OPEN_GROUND }: { spec?: CarSpec; world?: CollisionWorld } = {},
): CarState {
  let state = car;
  for (let t = 0; t < seconds; t += FRAME) state = stepCar(state, spec, input, FRAME, world);
  return state;
}

/** Runs into the wall with the nose turned away from it by `angle`; returns the damage. */
function hitWall(speed: number, angle = 0, before = NO_DAMAGE): Damage {
  const heading = TOWARD_WALL + angle;
  const { x, y } = headingToVector(TOWARD_WALL);
  const middle = tileCenterToWorld({ col: 4, row: 0 });
  const gap = TILE_SIDE / 2 - PICKUP.length / 2 - 12;
  const position = { x: middle.x + x * gap, y: middle.y + y * gap };
  const car = { ...createCar(position, heading), speed, damage: before };
  return drive(car, HANDS_OFF, 0.3, { world: WALL }).damage;
}

describe('damage from a hit', () => {
  it('crushes both front corners alike when a car runs straight into a wall', () => {
    const damage = hitWall(350);
    expect(damage.frontLeft).toBeGreaterThan(0.3);
    expect(damage.frontRight).toBeCloseTo(damage.frontLeft, 1);
    expect(damage.rearLeft + damage.rearRight).toBe(0);
  });

  it('grows with the speed, and a soft bump leaves no mark', () => {
    expect(hitWall(60)).toEqual(NO_DAMAGE);
    expect(hitWall(200).frontLeft).toBeGreaterThan(0);
    expect(hitWall(400).frontLeft).toBeGreaterThan(hitWall(200).frontLeft);
  });

  it('is worst at the corner that took the hit', () => {
    // The nose is turned to the left, so the right corner meets the wall first.
    const damage = hitWall(350, 0.5);
    expect(damage.frontRight).toBeGreaterThan(damage.frontLeft + 0.1);
  });

  it('adds up, each next hit of the same strength adding less, and never exceeds the whole', () => {
    const first = hitWall(250);
    const second = hitWall(250, 0, first);
    expect(second.frontLeft).toBeGreaterThan(first.frontLeft);
    expect(second.frontLeft).toBeLessThan(first.frontLeft * 2.5);
    let damage = NO_DAMAGE;
    for (let i = 0; i < 30; i++) damage = hitWall(430, 0, damage);
    expect(damage.frontLeft).toBe(1);
  });

  it('does not come from leaning on a wall with the gas down', () => {
    const { x, y } = headingToVector(TOWARD_WALL);
    const middle = tileCenterToWorld({ col: 4, row: 0 });
    const gap = TILE_SIDE / 2 - PICKUP.length / 2 - 0.5;
    const car = createCar({ x: middle.x + x * gap, y: middle.y + y * gap }, TOWARD_WALL);
    expect(drive(car, GAS, 3, { world: WALL }).damage).toEqual(NO_DAMAGE);
  });

  it('marks the front of the car that drove and the side of the one it hit', () => {
    const striker = { ...createCar({ x: 0, y: 0 }, 0), speed: 400 };
    const target = createCar({ x: PICKUP.length / 2 + VAN.width / 2 - 3, y: 0 }, Math.PI / 2);
    const { cars } = crash(
      { car: striker, spec: PICKUP },
      { car: target, spec: VAN },
      OPEN_GROUND,
    )!;
    expect(cars[0].damage.frontLeft).toBeGreaterThan(0);
    expect(cars[0].damage.rearLeft).toBe(0);
    // It faces up the screen, and the other car came from the left.
    expect(cars[1].damage.left).toBeGreaterThan(0);
    expect(cars[1].damage.right).toBe(0);
  });

  it('is smaller for the heavier of two cars', () => {
    const striker = { ...createCar({ x: 0, y: 0 }, 0), speed: 500 };
    const target = createCar({ x: (SPORT.length + VAN.length) / 2 - 3, y: 0 }, 0);
    const { cars } = crash({ car: striker, spec: SPORT }, { car: target, spec: VAN }, OPEN_GROUND)!;
    expect(cars[0].damage.frontLeft).toBeGreaterThan(cars[1].damage.rearLeft);
  });
});

describe('comparing damage', () => {
  it('counts a copy from the network as the same, and a dent in any part as different', () => {
    expect(isSameDamage(NO_DAMAGE, { ...NO_DAMAGE })).toBe(true);
    for (const part of BODY_PARTS) {
      expect(isSameDamage(NO_DAMAGE, { ...NO_DAMAGE, [part]: 0.1 }), part).toBe(false);
    }
  });
});

describe('a damaged car', () => {
  const start = createCar({ x: 0, y: 0 }, 0);

  it('drives as ever when nothing is crushed', () => {
    expect(withDamage(PICKUP, NO_DAMAGE)).toEqual({ ...PICKUP, steeringPull: 0 });
    expect(drive(start, GAS, 2).heading).toBe(0);
  });

  it('speeds up more slowly and does not get as fast, but still gets around', () => {
    const whole = (seconds: number) => drive(start, GAS, seconds).speed;
    const wrecked = (seconds: number) => drive({ ...start, damage: WRECKED }, GAS, seconds).speed;
    expect(wrecked(0.5)).toBeLessThan(whole(0.5) * 0.7);
    expect(wrecked(5)).toBeLessThan(whole(5) * 0.8);
    expect(wrecked(5)).toBeGreaterThan(whole(5) * 0.5);
  });

  it.each([
    ['left', { frontLeft: 0.8 }, 1],
    ['right', { frontRight: 0.8 }, -1],
  ] as const)('pulls to the %s when that corner is crushed', (_, parts, direction) => {
    const car = drive({ ...start, damage: damaged(parts) }, GAS, 1.5);
    const turned = Math.atan2(Math.sin(car.heading), Math.cos(car.heading)) * direction;
    expect(turned).toBeGreaterThan(0.05);
    // The driver can hold it straight with short touches of the wheel.
    expect(turned).toBeLessThan(0.6);
  });

  it('needs a longer way to stop', () => {
    const stopping = (damage: Damage) => {
      const brake = { ...HANDS_OFF, brakeOrReverse: true };
      return drive({ ...start, speed: 300, damage }, brake, 0.3).position.x;
    };
    expect(stopping(WRECKED)).toBeGreaterThan(stopping(NO_DAMAGE));
  });

  it('stays damaged while it drives on', () => {
    const damage = damaged({ rearRight: 0.4 });
    expect(drive({ ...start, damage }, GAS, 1).damage).toBe(damage);
  });
});

describe('isDamaged', () => {
  it('tells of any single part', () => {
    expect(isDamaged(NO_DAMAGE)).toBe(false);
    for (const part of BODY_PARTS) expect(isDamaged(damaged({ [part]: 0.1 }))).toBe(true);
  });
});
