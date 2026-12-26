import type { CarInput, CarState } from '../car/types';
import { screenToWorld, type Vec2 } from '../iso';
import type { ScreenRect } from '../screenRect';

/** Farthest the knob of the steering stick goes from its middle, in window pixels. */
export const STICK_REACH = 48;
/** A thumb resting on the stick wanders this far, in window pixels. */
const STICK_DEAD_ZONE = 14;
/** Radians between the nose and the stick that are not worth steering for. */
const AIM_TOLERANCE = 0.06;
/** The wheels straighten this long before the nose arrives, so that it does not swing past. */
const ANTICIPATION_SECONDS = 0.12;

export type Steering = Pick<CarInput, 'steerLeft' | 'steerRight'>;

const STRAIGHT: Steering = { steerLeft: false, steerRight: false };

/** The button under a thumb, or the closest one, as a thumb drifts without the player seeing it. */
export function nearestButton<Button extends { area: ScreenRect }>(
  thumb: Vec2,
  buttons: readonly Button[],
): Button | undefined {
  return buttons.reduce<Button | undefined>(
    (nearest, button) =>
      nearest && distanceToRect(thumb, nearest.area) <= distanceToRect(thumb, button.area)
        ? nearest
        : button,
    undefined,
  );
}

/** Where to draw the knob of the stick for a thumb `offset` from its middle. */
export function knobOffset({ x, y }: Vec2): Vec2 {
  const overshoot = Math.max(1, Math.hypot(x, y) / STICK_REACH);
  return { x: x / overshoot, y: y / overshoot };
}

/**
 * Turns the nose to where the stick points on the screen, whichever way the car faces.
 * `offset` leads from the middle of the stick to the thumb.
 */
export function steerTowards(
  { heading, speed, spin }: Pick<CarState, 'heading' | 'speed' | 'spin'>,
  offset: Vec2,
): Steering {
  if (Math.hypot(offset.x, offset.y) < STICK_DEAD_ZONE) return STRAIGHT;
  const wanted = screenToWorld(offset);
  const toTurn = signedAngle(Math.atan2(-wanted.y, wanted.x) - heading);
  const toSteer = toTurn - spin * ANTICIPATION_SECONDS;
  if (Math.abs(toSteer) < AIM_TOLERANCE) return STRAIGHT;
  // In reverse the nose swings away from the side that the wheels point to.
  const isLeft = toSteer > 0 === speed >= 0;
  return { steerLeft: isLeft, steerRight: !isLeft };
}

function signedAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function distanceToRect({ x, y }: Vec2, area: ScreenRect): number {
  const dx = Math.max(area.x - x, 0, x - area.x - area.width);
  const dy = Math.max(area.y - y, 0, y - area.y - area.height);
  return Math.hypot(dx, dy);
}
