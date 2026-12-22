import { describe, expect, it } from 'vitest';
import { carCorners } from '../car/carBody';
import { createCar, stepCar } from '../car/carPhysics';
import { PICKUP } from '../car/carSpec';
import type { CarInput, CarState } from '../car/types';
import { tileCenterToWorld } from '../iso';
import { polygonsOverlap } from '../polygon';
import { parseWorldElements } from '../world/elements';
import { readElementsFile } from '../world/worldFiles';
import { parseCityMap, type CityMap } from './cityMap';

const { legend } = parseWorldElements(readElementsFile());
const FRAME = 1 / 60;
const ALONG_COLS = -Math.PI / 4;
const gas = {
  accelerate: true,
  brakeOrReverse: false,
  handbrake: false,
  steerLeft: false,
  steerRight: false,
};
const REACH = PICKUP.length;
/** Overlaps this shallow (px) come from rounding. */
const ROUNDING = 1e-5;

function hitsObstacle(car: CarState, map: CityMap): boolean {
  const outline = carCorners(car, PICKUP);
  return map
    .obstaclesNear(car.position, REACH)
    .some((obstacle) => polygonsOverlap(obstacle, outline, ROUNDING));
}

/** Drives along the columns for 3 s, `lane` rows off the middle of an object at col 6. */
function drivePast(symbol: string, lane: number) {
  const empty = '.'.repeat(20);
  const withObject = `${empty.slice(0, 6)}${symbol}${empty.slice(7)}`;
  const map = parseCityMap([empty, empty, withObject, empty, empty], legend);
  let car = createCar(tileCenterToWorld({ col: 2, row: 2 + lane }), ALONG_COLS);
  let hardestHit = 0;
  let spinAfterHit = 0;
  for (let t = 0; t < 3; t += FRAME) {
    const next = stepCar(car, PICKUP, gas, FRAME, map);
    const hit = car.speed - next.speed;
    if (hit > hardestHit) {
      hardestHit = hit;
      spinAfterHit = Math.abs(next.spin);
    }
    car = next;
  }
  return { hardestHit, spinAfterHit };
}

describe('driving past objects', () => {
  it.each([0.3, -0.3])('passes under a tree crown beside the trunk (lane %f)', (lane) => {
    expect(drivePast('T', lane).hardestHit).toBe(0);
  });

  it('bounces straight back off a trunk hit with the middle of the bumper', () => {
    const { hardestHit, spinAfterHit } = drivePast('T', 0);
    expect(hardestHit).toBeGreaterThan(50);
    expect(spinAfterHit).toBeLessThan(0.05);
  });

  it('spins when a trunk clips the end of the bumper', () => {
    console.log(
      drivePast('T', 0.05),
      drivePast('T', 0.1),
      drivePast('T', -0.15),
      drivePast('T', 0.15),
    );
    expect(drivePast('T', 0.15).spinAfterHit).toBeGreaterThan(0.5);
  });

  it('crashes into a building anywhere on its tile', () => {
    expect(drivePast('1', 0.3).hardestHit).toBeGreaterThan(50);
  });

  it('never overlaps trunks or walls, however wildly it is driven', () => {
    const map = parseCityMap(
      [
        '~~~~~~~~',
        '~......~',
        '~.T.T1.~',
        '~..T...~',
        '~.T.1T.~',
        '~T..T..~',
        '~......~',
        '~~~~~~~~',
      ],
      legend,
    );
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let car = createCar(tileCenterToWorld({ col: 1, row: 1 }), ALONG_COLS);
    let overlaps = 0;
    for (let i = 0; i < 600; i++) {
      const input: CarInput = {
        accelerate: random() < 0.75,
        brakeOrReverse: random() < 0.25,
        handbrake: random() < 0.25,
        steerLeft: random() < 0.4,
        steerRight: random() < 0.4,
      };
      for (let t = 0; t < 0.3; t += FRAME) {
        car = stepCar(car, PICKUP, input, FRAME, map);
        const cornerInWall = carCorners(car, PICKUP).some((corner) => map.isSolidAt(corner));
        if (cornerInWall || hitsObstacle(car, map)) overlaps++;
      }
    }
    expect(overlaps).toBe(0);
  });
});
