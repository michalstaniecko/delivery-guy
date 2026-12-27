import { describe, expect, it } from 'vitest';
import { createCar } from '../car/carPhysics';
import type { CarState } from '../car/types';
import { STILL_CAMERA, stepCameraMotion, zoomToFit, type CameraFeel } from './cameraMotion';

const FEEL: CameraFeel = { leadSeconds: 0.5, speedZoomOut: 0.2 };
const VIEW = { width: 1600, height: 900 };
const FRAME = 1 / 60;
const FACING_RIGHT = 0;
const FACING_UP = Math.PI / 2;

const driving = (speed: number, heading = FACING_RIGHT): CarState => ({
  ...createCar({ x: 0, y: 0 }, heading),
  speed,
});

function settle(car: CarState, feel = FEEL) {
  let camera = STILL_CAMERA;
  for (let i = 0; i < 600; i++) camera = stepCameraMotion(camera, car, feel, VIEW, FRAME);
  return camera;
}

describe('stepCameraMotion', () => {
  it('leaves the view alone while the car stands', () => {
    expect(settle(driving(0))).toEqual(STILL_CAMERA);
  });

  it('looks ahead in the direction of travel, also in reverse', () => {
    expect(settle(driving(300)).lead.x).toBeCloseTo(150);
    expect(settle(driving(-100)).lead.x).toBeCloseTo(-50);
    // The ground is seen at an angle, so the way up the screen looks half as long.
    expect(settle(driving(300, FACING_UP)).lead.y).toBeCloseTo(-75);
  });

  it('shows more of the map the faster the car goes', () => {
    expect(settle(driving(300)).zoomFactor).toBeCloseTo(0.9);
    expect(settle(driving(600)).zoomFactor).toBeCloseTo(0.8);
    expect(settle(driving(2000)).zoomFactor).toBeCloseTo(0.8);
  });

  it('keeps a very fast car in view', () => {
    expect(settle(driving(5000)).lead.x).toBeCloseTo(VIEW.width / 4);
  });

  it('follows a sudden stop gradually', () => {
    const fast = settle(driving(600));
    const stopped = stepCameraMotion(fast, driving(0), FEEL, VIEW, FRAME);
    expect(stopped.lead.x).toBeGreaterThan(fast.lead.x * 0.9);
  });

  it('can be turned off', () => {
    expect(settle(driving(600), { leadSeconds: 0, speedZoomOut: 0 })).toEqual(STILL_CAMERA);
  });
});

describe('zoomToFit', () => {
  it.each([
    ['leaves a desktop window alone', { width: 1280, height: 720 }, 1],
    ['shows more on an upright phone', { width: 392, height: 800 }, 0.7],
    ['shows as much on a phone held sideways', { width: 800, height: 392 }, 0.7],
    ['keeps cars readable on the smallest phone', { width: 320, height: 500 }, 0.7],
  ])('%s', (_what, window, zoom) => {
    expect(zoomToFit(window)).toBeCloseTo(zoom);
  });
});
