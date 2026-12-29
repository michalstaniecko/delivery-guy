import type { Delivery } from '../map/level';
import { parseShiftGoals } from '../delivery/shift';
import type { Mission } from './campaign';

/** The shift of a mission: only some addresses of the city, with time goals of its own. */
export function missionDelivery({ places }: Delivery, mission: Mission): Delivery {
  const deliveries = mission.deliveries.map((id) => {
    const place = places.deliveries.find((candidate) => candidate.id === id);
    if (!place) throw new Error(`Mission '${mission.id}' delivers to unknown address '${id}'`);
    return place;
  });
  return { places: { ...places, deliveries }, goals: parseShiftGoals(mission) };
}
