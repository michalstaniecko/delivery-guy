import { kmhToSpeed } from '../car/carPhysics';
import { PICKUP, type CarSpec } from '../car/carSpec';
import { SIMULATION } from '../car/simulation';

export const TRAFFIC_KIND_IDS = [
  'hatchback',
  'sedan',
  'estate',
  'suv',
  'offroader',
  'courier',
  'truck',
  'tipper',
  'excavator',
  'loader',
] as const;
export type TrafficKindId = (typeof TRAFFIC_KIND_IDS)[number];

/** A kind of vehicle that drives around the city on its own. */
export interface TrafficKind {
  id: TrafficKindId;
  spec: CarSpec;
  cruiseSpeed: number;
  /** How often it is met compared to the other kinds. */
  share: number;
}

interface Measurements {
  /** In metres. */
  size: readonly [length: number, width: number, height: number];
  mass: number;
  cruiseKmh: number;
  acceleration: number;
  brakeDeceleration: number;
  steeringRate: number;
  share: number;
}

/** Pixels on screen for each metre of height, as in the renders. */
const SCREEN_HEIGHT_PER_METRE = SIMULATION.pixelsPerMetre * Math.cos(Math.PI / 6);

/** Heavier vehicles also pull away, brake and turn more slowly. */
const MEASUREMENTS: Readonly<Record<TrafficKindId, Measurements>> = {
  hatchback: {
    size: [3.7, 1.7, 1.45],
    mass: 950,
    cruiseKmh: 50,
    acceleration: 170,
    brakeDeceleration: 620,
    steeringRate: 2.6,
    share: 5,
  },
  sedan: {
    size: [4.5, 1.75, 1.4],
    mass: 1350,
    cruiseKmh: 52,
    acceleration: 180,
    brakeDeceleration: 620,
    steeringRate: 2.4,
    share: 5,
  },
  estate: {
    size: [4.6, 1.75, 1.6],
    mass: 1550,
    cruiseKmh: 48,
    acceleration: 160,
    brakeDeceleration: 600,
    steeringRate: 2.4,
    share: 3,
  },
  suv: {
    size: [4.5, 1.9, 1.75],
    mass: 2200,
    cruiseKmh: 52,
    acceleration: 170,
    brakeDeceleration: 580,
    steeringRate: 2.4,
    share: 3,
  },
  offroader: {
    size: [4, 1.8, 1.95],
    mass: 1900,
    cruiseKmh: 45,
    acceleration: 140,
    brakeDeceleration: 560,
    steeringRate: 2.5,
    share: 2,
  },
  courier: {
    size: [5.6, 2, 2.55],
    mass: 3200,
    cruiseKmh: 45,
    acceleration: 120,
    brakeDeceleration: 520,
    steeringRate: 2.1,
    share: 3,
  },
  truck: {
    size: [6.9, 2.25, 2.95],
    mass: 8500,
    cruiseKmh: 40,
    acceleration: 80,
    brakeDeceleration: 440,
    steeringRate: 1.7,
    share: 2,
  },
  tipper: {
    size: [6.8, 2.35, 2.6],
    mass: 18000,
    cruiseKmh: 36,
    acceleration: 65,
    brakeDeceleration: 400,
    steeringRate: 1.7,
    share: 2,
  },
  excavator: {
    size: [5.4, 2.4, 2.8],
    mass: 16000,
    cruiseKmh: 26,
    acceleration: 60,
    brakeDeceleration: 380,
    steeringRate: 1.8,
    share: 1,
  },
  loader: {
    size: [6.1, 2.4, 2.8],
    mass: 12000,
    cruiseKmh: 30,
    acceleration: 70,
    brakeDeceleration: 380,
    steeringRate: 1.8,
    share: 1,
  },
};

export const TRAFFIC_KINDS: readonly TrafficKind[] = TRAFFIC_KIND_IDS.map((id) =>
  toKind(id, MEASUREMENTS[id]),
);

function toKind(id: TrafficKindId, measured: Measurements): TrafficKind {
  const [length, width, height] = measured.size.map((metres) => metres * SIMULATION.pixelsPerMetre);
  const { mass, acceleration, brakeDeceleration, steeringRate } = measured;
  const cruiseSpeed = kmhToSpeed(measured.cruiseKmh);
  return {
    id,
    cruiseSpeed,
    share: measured.share,
    spec: {
      ...PICKUP,
      mass,
      length: length!,
      width: width!,
      bodyHeight: (height! / SIMULATION.pixelsPerMetre) * SCREEN_HEIGHT_PER_METRE,
      maxForwardSpeed: cruiseSpeed,
      maxReverseSpeed: 80,
      acceleration,
      reverseAcceleration: acceleration,
      brakeDeceleration,
      handbrakeDeceleration: 330,
      slowGroundSpeedFactor: 1,
      steeringRate,
      rotationalInertia: 0.8,
      axleOffset: length! / 3,
    },
  };
}
