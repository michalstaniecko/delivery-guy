import { describe, expect, it } from 'vitest';
import { parseWorldElements } from '../world/elements';
import { readElementsFile } from '../world/worldFiles';
import { kmhToSpeed } from './carPhysics';
import { DEFAULT_VEHICLE, parseVehicleId, VEHICLES } from './vehicles';

const { sport, pickup, van } = VEHICLES;

describe('VEHICLES', () => {
  it('trades speed for room', () => {
    expect(sport.spec.maxForwardSpeed).toBeGreaterThan(pickup.spec.maxForwardSpeed);
    expect(pickup.spec.maxForwardSpeed).toBeGreaterThan(van.spec.maxForwardSpeed);
    expect(sport.parcelCapacity).toBeLessThan(pickup.parcelCapacity);
    expect(pickup.parcelCapacity).toBeLessThan(van.parcelCapacity);
  });

  it('lets only the off-roader keep its top speed on grass', () => {
    const { legend } = parseWorldElements(readElementsFile());
    const grassLimit = kmhToSpeed(legend['.']!.ground.speedLimitKmh!);
    const isSlowed = ({ spec }: typeof sport) =>
      grassLimit * spec.slowGroundSpeedFactor < spec.maxForwardSpeed;
    expect([sport, pickup, van].map(isSlowed)).toEqual([true, false, true]);
  });
});

describe('parseVehicleId', () => {
  it('falls back to the default for anything unknown', () => {
    expect(parseVehicleId('van')).toBe('van');
    expect(parseVehicleId('tank')).toBe(DEFAULT_VEHICLE);
    expect(parseVehicleId(undefined)).toBe(DEFAULT_VEHICLE);
  });
});
