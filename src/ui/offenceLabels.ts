import type { Offence } from '../core/roadRules/drivingRecord';

export const OFFENCE_LABELS: Readonly<Record<Offence, { name: string; warning: string }>> = {
  wrongWay: { name: 'Jazda pod prąd', warning: 'Jedziesz pod prąd' },
  onSidewalk: { name: 'Jazda po chodniku', warning: 'Jedziesz po chodniku' },
  collision: { name: 'Stłuczka', warning: 'Stłuczka' },
};
