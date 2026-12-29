import { kmhToSpeed } from '../car/carPhysics';
import type { CarSpec } from '../car/carSpec';
import { SIMULATION } from '../car/simulation';
import { VEHICLE_IDS, VEHICLES, type Vehicle, type VehicleId } from '../car/vehicles';
import { DRIVING_CAMERA, type CameraFeel } from '../camera/cameraMotion';
import { SHIFT_RULES } from '../delivery/shift';
import { TRAFFIC_RULES } from '../traffic/traffic';

/** Values of the game itself, the same in every car. */
export interface GameTuning extends CameraFeel {
  /** How many times faster every car of the player drives the same lines, see `withPace`. */
  pace: number;
  /** How far the camera hangs above the city, as a multiple of the height at `DRIVING_ZOOM`. */
  cameraHeight: number;
  serviceSeconds: number;
  /** From 0 for empty roads to 1 for as many vehicles as the roads take. */
  trafficDensity: number;
}

type CarTuning = Pick<
  CarSpec,
  | 'maxForwardSpeed'
  | 'acceleration'
  | 'brakeDeceleration'
  | 'handbrakeDeceleration'
  | 'steeringRate'
  | 'frontGrip'
  | 'rearGrip'
  | 'rearGripWithHandbrake'
  | 'slowGroundSpeedFactor'
  | 'collisionBounce'
> &
  Pick<Vehicle, 'parcelCapacity'>;

export type KnobKey = keyof GameTuning | keyof CarTuning;
export type TuningGroup = 'game' | VehicleId;
export const TUNING_GROUPS: readonly TuningGroup[] = ['game', ...VEHICLE_IDS];

/** A value that can be changed while playing. The range is in the units shown to the player. */
export interface Knob<Key extends KnobKey = KnobKey> {
  key: Key;
  unit: string;
  /** Size of the shown unit in the units of the simulation. */
  unitSize: number;
  min: number;
  max: number;
  step: number;
  /** Gives the slider a switch, which sets 0 when turned off and this value when turned on. */
  switchedOnValue?: number;
}

/** Only the values that differ from the defaults, in shown units. */
export type Tuning = Readonly<
  Partial<Record<TuningGroup, Readonly<Partial<Record<KnobKey, number>>>>>
>;

export interface ChangedValue {
  group: TuningGroup;
  knob: Knob;
  value: number;
  defaultValue: number;
}

export const DEFAULT_GAME_TUNING: GameTuning = {
  pace: 1,
  cameraHeight: 0.85,
  ...DRIVING_CAMERA,
  serviceSeconds: SHIFT_RULES.serviceSeconds,
  trafficDensity: TRAFFIC_RULES.defaultDensity,
};

const KMH = { unit: 'km/h', unitSize: kmhToSpeed(1) };
const METRES_PER_SECOND_SQUARED = { unit: 'm/s²', unitSize: SIMULATION.pixelsPerMetre };
const DEGREES_PER_SECOND = { unit: '°/s', unitSize: Math.PI / 180 };
const PERCENT = { unit: '%', unitSize: 0.01 };
const TIMES = { unit: '×', unitSize: 1 };
const SECONDS = { unit: 's', unitSize: 1 };
const PIECES = { unit: 'pieces', unitSize: 1 };

const GAME_KNOBS: readonly Knob<keyof GameTuning>[] = [
  { key: 'pace', ...TIMES, min: 0.5, max: 2, step: 0.05 },
  { key: 'cameraHeight', ...PERCENT, min: 50, max: 200, step: 5 },
  { key: 'leadSeconds', ...SECONDS, min: 0, max: 1, step: 0.05 },
  { key: 'speedZoomOut', ...PERCENT, min: 0, max: 40, step: 1, switchedOnValue: 12 },
  { key: 'serviceSeconds', ...SECONDS, min: 0.1, max: 3, step: 0.1 },
  { key: 'trafficDensity', ...PERCENT, min: 0, max: 100, step: 5 },
];

const CAR_KNOBS: readonly Knob<keyof CarTuning>[] = [
  { key: 'maxForwardSpeed', ...KMH, min: 30, max: 220, step: 1 },
  { key: 'acceleration', ...METRES_PER_SECOND_SQUARED, min: 3, max: 60, step: 0.5 },
  { key: 'brakeDeceleration', ...METRES_PER_SECOND_SQUARED, min: 10, max: 100, step: 1 },
  { key: 'handbrakeDeceleration', ...METRES_PER_SECOND_SQUARED, min: 1, max: 60, step: 0.5 },
  { key: 'steeringRate', ...DEGREES_PER_SECOND, min: 60, max: 300, step: 5 },
  { key: 'frontGrip', ...METRES_PER_SECOND_SQUARED, min: 5, max: 80, step: 0.5 },
  { key: 'rearGrip', ...METRES_PER_SECOND_SQUARED, min: 5, max: 80, step: 0.5 },
  { key: 'rearGripWithHandbrake', ...PERCENT, min: 0, max: 100, step: 5 },
  { key: 'slowGroundSpeedFactor', ...TIMES, min: 0.3, max: 5, step: 0.1 },
  { key: 'collisionBounce', ...PERCENT, min: 0, max: 80, step: 5 },
  { key: 'parcelCapacity', ...PIECES, min: 1, max: 12, step: 1 },
];

export function knobsOf(group: TuningGroup): readonly Knob[] {
  return group === 'game' ? GAME_KNOBS : CAR_KNOBS;
}

export function defaultValue(group: TuningGroup, knob: Knob): number {
  const defaults: Partial<Record<KnobKey, number>> =
    group === 'game' ? DEFAULT_GAME_TUNING : carDefaults(VEHICLES[group]);
  return roundToStep(defaults[knob.key]! / knob.unitSize, knob);
}

export function currentValue(tuning: Tuning, group: TuningGroup, knob: Knob): number {
  return tuning[group]?.[knob.key] ?? defaultValue(group, knob);
}

/** Forgets a value that is back at its default. */
export function withValue(tuning: Tuning, group: TuningGroup, knob: Knob, value: number): Tuning {
  const fitted = roundToStep(Math.min(Math.max(value, knob.min), knob.max), knob);
  const values = { ...tuning[group], [knob.key]: fitted };
  if (fitted === defaultValue(group, knob)) delete values[knob.key];
  return { ...tuning, [group]: values };
}

export function changedValues(tuning: Tuning): ChangedValue[] {
  return TUNING_GROUPS.flatMap((group) =>
    knobsOf(group)
      .filter(({ key }) => tuning[group]?.[key] !== undefined)
      .map((knob) => ({
        group,
        knob,
        value: currentValue(tuning, group, knob),
        defaultValue: defaultValue(group, knob),
      })),
  );
}

export function isTuned(tuning: Tuning): boolean {
  return changedValues(tuning).length > 0;
}

/** Reads a saved tuning, skipping anything unknown and pulling the rest into range. */
export function parseTuning(saved: unknown): Tuning {
  let tuning: Tuning = {};
  for (const group of TUNING_GROUPS) {
    for (const knob of knobsOf(group)) {
      const value = fieldOf(fieldOf(saved, group), knob.key);
      if (typeof value === 'number' && Number.isFinite(value)) {
        tuning = withValue(tuning, group, knob, value);
      }
    }
  }
  return tuning;
}

export function tunedGame(tuning: Tuning): GameTuning {
  return { ...DEFAULT_GAME_TUNING, ...simulationValues(tuning, 'game') };
}

export function tunedVehicle(id: VehicleId, tuning: Tuning): Vehicle {
  const { spec, parcelCapacity } = VEHICLES[id];
  const { parcelCapacity: tunedCapacity = parcelCapacity, ...specChanges } = simulationValues(
    tuning,
    id,
  );
  return {
    id,
    spec: withPace({ ...spec, ...specChanges }, tunedGame(tuning).pace),
    parcelCapacity: tunedCapacity,
  };
}

/** The same car with its time running `pace` times faster: it takes the same lines, only quicker. */
export function withPace(spec: CarSpec, pace: number): CarSpec {
  const paceSquared = pace ** 2;
  return {
    ...spec,
    maxForwardSpeed: spec.maxForwardSpeed * pace,
    maxReverseSpeed: spec.maxReverseSpeed * pace,
    slowGroundSpeedFactor: spec.slowGroundSpeedFactor * pace,
    steeringRate: spec.steeringRate * pace,
    fullLockSpeed: spec.fullLockSpeed * pace,
    acceleration: spec.acceleration * paceSquared,
    reverseAcceleration: spec.reverseAcceleration * paceSquared,
    brakeDeceleration: spec.brakeDeceleration * paceSquared,
    handbrakeDeceleration: spec.handbrakeDeceleration * paceSquared,
    rollingDrag: spec.rollingDrag * paceSquared,
    slowGroundDeceleration: spec.slowGroundDeceleration * paceSquared,
    frontGrip: spec.frontGrip * paceSquared,
    rearGrip: spec.rearGrip * paceSquared,
  };
}

function carDefaults({ spec, parcelCapacity }: Vehicle): CarTuning {
  return { ...spec, parcelCapacity };
}

function simulationValues(tuning: Tuning, group: TuningGroup): Partial<Record<KnobKey, number>> {
  return Object.fromEntries(
    changedValues(tuning)
      .filter((changed) => changed.group === group)
      .map(({ knob, value }) => [knob.key, value * knob.unitSize]),
  );
}

function roundToStep(value: number, { step }: Knob): number {
  // Whole steps times a fraction such as 0.05 leave digits like 1.1500000000000001.
  return Number((Math.round(value / step) * step).toFixed(2));
}

function fieldOf(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}
