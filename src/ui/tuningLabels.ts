import { changedValues, type Knob, type Tuning, type TuningGroup } from '../core/tuning/tuning';
import { texts } from '../i18n/current';

export function groupLabel(group: TuningGroup): string {
  const { tuning, vehicles } = texts();
  return group === 'game' ? tuning.wholeGame : vehicles[group].name;
}

/** The changed values as text to send to whoever sets the defaults. */
export function tuningReport(tuning: Tuning): string {
  const { knobs, was } = texts().tuning;
  return changedValues(tuning)
    .map(
      ({ group, knob, value, defaultValue }) =>
        `${groupLabel(group)}: ${knobs[knob.key]} ${withUnit(value, knob)} ` +
        `(${was(withUnit(defaultValue, knob))}) [${group}.${knob.key}]`,
    )
    .join('\n');
}

export const unitLabel = ({ unit }: Knob): string =>
  unit === 'pieces' ? texts().tuning.pieces : unit;

export function withUnit(value: number, knob: Knob): string {
  return `${value} ${unitLabel(knob)}`;
}
