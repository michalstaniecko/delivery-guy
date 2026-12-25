import { describe, expect, it } from 'vitest';
import { add, carCorners, scale, toBody } from './carBody';
import { createCar, groundSpeed } from './carPhysics';
import { PICKUP, type CarSpec } from './carSpec';
import { crash, type CrashCar } from './crash';
import type { CollisionWorld } from './types';
import { intersectPolygons } from '../polygon';

const openWorld: CollisionWorld = { isSolidTile: () => false };
const ofMass = (mass: number): CarSpec => ({ ...PICKUP, mass });

/** Two cars nose to tail along +x, overlapping by a few pixels, the rear one moving. */
function rearEnd(frontMass: number, sideways = 0): [CrashCar, CrashCar] {
  const rear = { ...createCar({ x: 0, y: 0 }, 0), speed: 400 };
  const front = createCar({ x: PICKUP.length - 4, y: sideways }, 0);
  return [
    { car: rear, spec: ofMass(2000) },
    { car: front, spec: ofMass(frontMass) },
  ];
}

const momentum = ({ car, spec }: CrashCar) => scale(toBody(car, spec).velocity, spec.mass);

describe('crash', () => {
  it('leaves cars alone that do not touch', () => {
    const [a, b] = rearEnd(2000);
    const farther = { ...b, car: { ...b.car, position: { x: PICKUP.length + 1, y: 0 } } };
    expect(crash(a, farther, openWorld)).toBeUndefined();
  });

  it('passes momentum on without adding any', () => {
    const [a, b] = rearEnd(5000, 12);
    const { cars } = crash(a, b, openWorld)!;
    const before = add(momentum(a), momentum(b));
    const after = add(momentum({ ...a, car: cars[0] }), momentum({ ...b, car: cars[1] }));
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('throws a light car far and hardly moves a heavy one', () => {
    const pushedSpeed = (mass: number) => {
      const [a, b] = rearEnd(mass);
      return groundSpeed(crash(a, b, openWorld)!.cars[1]);
    };
    expect(pushedSpeed(950)).toBeGreaterThan(300);
    expect(pushedSpeed(2000)).toBeLessThan(pushedSpeed(950));
    expect(pushedSpeed(16000)).toBeLessThan(80);
  });

  it('throws the player back off a much heavier vehicle', () => {
    const [a, b] = rearEnd(16000);
    expect(crash(a, b, openWorld)!.cars[0].speed).toBeLessThan(0);
  });

  it('spins a car that is hit off its middle', () => {
    const [a, b] = rearEnd(2000, 15);
    expect(Math.abs(crash(a, b, openWorld)!.cars[1].spin)).toBeGreaterThan(0.5);
  });

  it.each([
    { name: 'on open ground', world: openWorld },
    // The rear bumper of the moving car stands right against it.
    { name: 'with a wall behind one of them', world: { isSolidTile: (col: number) => col < 0 } },
  ])('moves the cars apart $name', ({ world }) => {
    const [a, b] = rearEnd(950);
    const { cars } = crash(a, b, world)!;
    const shared = intersectPolygons(carCorners(cars[0], a.spec), carCorners(cars[1], b.spec));
    expect(shared).toEqual([]);
  });
});
