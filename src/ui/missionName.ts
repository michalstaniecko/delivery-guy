import type { MissionPlace } from '../core/campaign/campaign';
import { texts } from '../i18n/current';
import { cityTexts } from '../i18n/world';

/** The city and the place of the mission in it, such as "Zakole, misja 2 z 3". */
export function nameMission({ city, mission }: MissionPlace): string {
  const { bonusMission, missionOf } = texts().start;
  const regular = city.missions.filter(({ bonus }) => !bonus);
  const step = mission.bonus
    ? bonusMission
    : missionOf(regular.indexOf(mission) + 1, regular.length);
  return `${cityTexts(city).name}, ${step}`;
}
