import { MATCH_MODES } from '../../core/match/matchModes';
import { texts } from '../../i18n/current';

export const modeOptions = () =>
  MATCH_MODES.map((value) => ({ value, label: texts().modes[value].name }));
