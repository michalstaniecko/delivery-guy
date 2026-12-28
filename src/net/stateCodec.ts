import { inertiaOf } from '../core/car/carBody';
import { BODY_PARTS, fromSteps, mapParts, toSteps } from '../core/car/damage';
import type { CarState } from '../core/car/types';
import { specOf, type StreetProp } from '../core/props/streetProps';
import type { PropState, VehicleState } from './roomState';

type SharedCar = Pick<
  VehicleState,
  'x' | 'y' | 'heading' | 'speed' | 'sideSpeed' | 'spin' | 'damage'
>;

export function writeCar(car: CarState, to: SharedCar): void {
  const { position, heading, speed, sideSpeed, spin, damage } = car;
  to.x = position.x;
  to.y = position.y;
  to.heading = heading;
  to.speed = speed;
  to.sideSpeed = sideSpeed;
  to.spin = spin;
  for (const part of BODY_PARTS) to.damage[part] = toSteps(damage[part]);
}

export function readCar(shared: SharedCar): CarState {
  const { x, y, heading, speed, sideSpeed, spin } = shared;
  const damage = mapParts((part) => fromSteps(shared.damage[part]));
  return { position: { x, y }, heading, speed, sideSpeed, spin, damage };
}

export function writeProp({ phase, body, ...pose }: StreetProp, to: PropState): void {
  to.isMoving = phase === 'moving';
  to.x = body.position.x;
  to.y = body.position.y;
  to.heading = body.heading;
  to.velocityX = body.velocity.x;
  to.velocityY = body.velocity.y;
  to.spin = body.spin;
  to.yaw = pose.yaw;
  to.tilt = pose.tilt;
  to.tiltRate = pose.tiltRate;
  to.altitude = pose.altitude;
  to.climb = pose.climb;
}

/** `placed` is the prop as the map puts it. */
export function readProp(shared: PropState, placed: StreetProp): StreetProp {
  const { yaw, tilt, tiltRate, altitude, climb } = shared;
  return {
    ...placed,
    phase: shared.isMoving ? 'moving' : 'resting',
    body: {
      position: { x: shared.x, y: shared.y },
      heading: shared.heading,
      velocity: { x: shared.velocityX, y: shared.velocityY },
      spin: shared.spin,
      inertia: inertiaOf(specOf({ kind: placed.kind, yaw, tilt })),
    },
    yaw,
    tilt,
    tiltRate,
    altitude,
    climb,
  };
}
