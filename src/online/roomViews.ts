import { parseVehicleId, VEHICLES } from '../core/car/vehicles';
import { isInPlace, type Place, type Places } from '../core/delivery/places';
import type { Service } from '../core/delivery/service';
import type { Vec2 } from '../core/iso';
import { placesServing } from '../core/match/match';
import { parseMatchMode, type MatchMode } from '../core/match/matchModes';
import { teamPoints } from '../core/match/matchScore';
import type { Progress } from '../core/sound/progress';
import type { PlayerState, RoomState } from '../net/roomState';
import type { MatchHudView } from '../ui/online/MatchHud';
import type { LobbyPlayer } from '../ui/online/lobbyScreen';
import type { MatchResultView } from '../ui/online/matchResultScreen';

/** Turns the state of a room into what the screens show. */

export function modeOf({ mode }: Pick<RoomState, 'mode'>): MatchMode {
  return parseMatchMode(mode) ?? 'coop';
}

export function lobbyPlayers({ players, hostId }: RoomState, myId: string): LobbyPlayer[] {
  return [...players].map(([id, { name, vehicle, isConnected }]) => ({
    id,
    name,
    vehicle: parseVehicleId(vehicle),
    isMe: id === myId,
    isHost: id === hostId,
    isConnected,
  }));
}

export function matchResult(state: RoomState, myId: string): MatchResultView {
  return {
    mode: modeOf(state),
    missedCount: state.missedCount,
    departed: { points: state.departedPoints, deliveredCount: state.departedDeliveredCount },
    isHost: state.hostId === myId,
    players: [...state.players].map(([id, { name, points, deliveredCount }]) => ({
      name,
      points,
      deliveredCount,
      isMe: id === myId,
    })),
  };
}

export function scoresIn(state: RoomState, myId: string): MatchHudView['scores'] {
  const players = [...state.players].map(([id, { name, points }]) => ({
    id,
    name,
    points,
    isMe: id === myId,
  }));
  if (modeOf(state) === 'race') return players.sort((a, b) => b.points - a.points);
  const points = teamPoints(
    [...players.map((player) => player.points), state.departedPoints],
    state.missedCount,
  );
  return [{ id: 'team', name: 'Razem', points, isMe: true }];
}

/** The most urgent first. */
export function ordersIn(
  { orders, patienceSeconds, round }: RoomState,
  places: Places,
): MatchHudView['orders'] {
  return [...orders]
    .map(([id, { placeId, secondsLeft }]) => ({
      id: `${round}-${id}`,
      name: places.deliveries.find((place) => place.id === placeId)?.name ?? placeId,
      secondsLeft,
      share: secondsLeft / Math.max(1, patienceSeconds),
    }))
    .sort((a, b) => a.secondsLeft - b.secondsLeft);
}

/** Places where the player can load or hand over parcels now. */
export function targetsOf(state: RoomState, me: PlayerState, places: Places): readonly Place[] {
  const vehicle = VEHICLES[parseVehicleId(me.vehicle)];
  const open = [...state.orders].map(([id, order]) => ({
    ...order,
    id: Number(id),
    placeId: order.placeId,
  }));
  return placesServing({ parcelsOnBoard: me.parcelsOnBoard, vehicle }, { open }, places);
}

export function progressIn(state: RoomState, me: PlayerState): Progress {
  const { phase, secondsLeft, secondsUntilStart } = state;
  return {
    ending: phase === 'finished' ? 'complete' : undefined,
    parcelsOnBoard: me.parcelsOnBoard,
    deliveredCount: me.deliveredCount,
    offenceCount: me.offenceCount,
    secondsLeft,
    secondsUntilStart: phase === 'countdown' ? secondsUntilStart : undefined,
  };
}

export function serviceOf({ servicePlace, servicePercent }: PlayerState): Service | undefined {
  return servicePlace ? { placeId: servicePlace, progress: servicePercent / 100 } : undefined;
}

export function objectiveOf(
  state: RoomState,
  me: PlayerState,
  places: Places,
  position: Vec2,
): string {
  if (state.phase === 'countdown') return 'Zaraz ruszacie';
  if (me.servicePlace) {
    const isLoading = me.servicePlace === places.depot.id;
    const isParked = me.servicePercent > 0;
    if (!isParked) return 'Zatrzymaj się na polu';
    return isLoading ? 'Ładowanie paczek…' : 'Oddajesz paczkę…';
  }
  if (me.parcelsOnBoard === 0) return 'Auto puste. Wróć do magazynu po paczki';
  const servable = targetsOf(state, me, places);
  if (servable.some((place) => isInPlace(position, place))) return 'Zatrzymaj się na polu';
  return 'Dowieź paczkę pod adres, na którym czeka zlecenie';
}
