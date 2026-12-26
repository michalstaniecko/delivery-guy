import {
  changedValues,
  type Knob,
  type KnobKey,
  type Tuning,
  type TuningGroup,
} from '../core/tuning/tuning';
import { VEHICLE_LABELS } from './vehicleLabels';

export const KNOB_LABELS: Record<KnobKey, string> = {
  pace: 'Tempo jazdy',
  cameraHeight: 'Wysokość kamery',
  leadSeconds: 'Kamera wyprzedza auto o',
  speedZoomOut: 'Oddalenie przy prędkości',
  serviceSeconds: 'Postój przy paczce',
  trafficDensity: 'Gęstość ruchu ulicznego',
  maxForwardSpeed: 'Prędkość maksymalna',
  acceleration: 'Przyspieszenie',
  brakeDeceleration: 'Hamowanie',
  handbrakeDeceleration: 'Hamowanie ręcznym',
  steeringRate: 'Szybkość skrętu',
  frontGrip: 'Przyczepność przodu',
  rearGrip: 'Przyczepność tyłu',
  rearGripWithHandbrake: 'Przyczepność tyłu na ręcznym',
  slowGroundSpeedFactor: 'Prędkość na trawie (× limit)',
  collisionBounce: 'Odbicie od przeszkód',
  parcelCapacity: 'Ładowność (od nowej zmiany)',
};

export function groupLabel(group: TuningGroup): string {
  return group === 'game' ? 'Cała gra' : VEHICLE_LABELS[group].name;
}

/** The changed values as text to send to whoever sets the defaults. */
export function tuningReport(tuning: Tuning): string {
  return changedValues(tuning)
    .map(
      ({ group, knob, value, defaultValue }) =>
        `${groupLabel(group)}: ${KNOB_LABELS[knob.key]} ${withUnit(value, knob)} ` +
        `(było ${withUnit(defaultValue, knob)}) [${group}.${knob.key}]`,
    )
    .join('\n');
}

function withUnit(value: number, { unit }: Knob): string {
  return `${value} ${unit}`;
}
