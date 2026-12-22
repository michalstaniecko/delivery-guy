import { add, scale, subtract, turnLeft } from '../car/carBody';
import { groundSpeed } from '../car/carPhysics';
import type { CarState } from '../car/types';
import { headingToVector, worldToScreen, type Vec2 } from '../iso';

/** How the camera answers the car's speed. */
export interface CameraFeel {
  /** The camera looks at where the car will be after this many seconds. */
  leadSeconds: number;
  /** Share of the zoom taken away at `FULL_ZOOM_OUT_SPEED`. */
  speedZoomOut: number;
}

export const DRIVING_CAMERA: CameraFeel = { leadSeconds: 0.35, speedZoomOut: 0.12 };

/** What the car's motion adds to a camera centred on it. */
export interface CameraMotion {
  /** Offset from the car in screen space, before zooming. */
  lead: Vec2;
  zoomFactor: number;
}

export const STILL_CAMERA: CameraMotion = { lead: { x: 0, y: 0 }, zoomFactor: 1 };

/** World pixels per second. */
const FULL_ZOOM_OUT_SPEED = 600;
/** Share of the remaining way covered per second, so a crash does not jerk the view. */
const RESPONSE = 3;
/** Largest lead as a share of the view, which keeps even the fastest car on screen. */
const MAX_LEAD = 0.25;

export function stepCameraMotion(
  camera: CameraMotion,
  car: CarState,
  { leadSeconds, speedZoomOut }: CameraFeel,
  view: { width: number; height: number },
  dt: number,
): CameraMotion {
  const ahead = scale(worldToScreen(velocityOf(car)), leadSeconds);
  const lead = {
    x: clamp(ahead.x, view.width * MAX_LEAD),
    y: clamp(ahead.y, view.height * MAX_LEAD),
  };
  const speedShare = Math.min(groundSpeed(car) / FULL_ZOOM_OUT_SPEED, 1);
  const zoomFactor = 1 - speedZoomOut * speedShare;
  const progress = 1 - Math.exp(-RESPONSE * dt);
  return {
    lead: add(camera.lead, scale(subtract(lead, camera.lead), progress)),
    zoomFactor: camera.zoomFactor + (zoomFactor - camera.zoomFactor) * progress,
  };
}

function velocityOf({ heading, speed, sideSpeed }: CarState): Vec2 {
  const forward = headingToVector(heading);
  return add(scale(forward, speed), scale(turnLeft(forward), sideSpeed));
}

function clamp(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value));
}
