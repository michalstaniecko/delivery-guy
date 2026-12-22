import type { VehicleId } from '../core/car/vehicles';

interface VehicleLabel {
  name: string;
  /** What to expect behind the wheel, for a player who is choosing. */
  character: string;
}

export const VEHICLE_LABELS: Record<VehicleId, VehicleLabel> = {
  sport: {
    name: 'Sportowe',
    character: 'Najszybsze, ale zarzuca tyłem w zakrętach, a trawa mocno je zwalnia.',
  },
  pickup: {
    name: 'Terenowe',
    character: 'Nie zwalnia na trawie, więc skraca drogę przez parki i łąki.',
  },
  van: {
    name: 'Dostawcze',
    character: 'Wolne i ciężkie, za to mieści najwięcej paczek i pewnie trzyma się drogi.',
  },
};
