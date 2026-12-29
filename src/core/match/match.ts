import { HANDS_OFF } from '../car/input';
import type { CarInput, CarState } from '../car/types';
import { VEHICLES, type Vehicle, type VehicleId } from '../car/vehicles';
import { createCity, stepCity, withTrafficAround, type City } from '../city/city';
import { isInPlace, type Place, type Places } from '../delivery/places';
import { stepService, type Service } from '../delivery/service';
import { SHIFT_RULES } from '../delivery/shift';
import type { Vec2 } from '../iso';
import type { Delivery, Level } from '../map/level';
import {
  CLEAN_RECORD,
  OFFENCES,
  stepDrivingRecord,
  type DrivingRecord,
} from '../roadRules/drivingRecord';
import type { Random } from '../traffic/random';
import { TRAFFIC_RULES } from '../traffic/traffic';
import type { MatchMode, MatchPhase } from './matchModes';
import { playerPoints, rewardFor, type Reward } from './matchScore';
import {
  EMPTY_ORDER_BOOK,
  orderPaceOf,
  stepOrders,
  withClaim,
  withoutOrder,
  type OrderBook,
  type OrderPace,
} from './orders';
import { parkAtStart } from './startingGrid';

export const MATCH_RULES = {
  countdownSeconds: 3,
  /** World pixels from a player within which vehicles do not vanish and appear elsewhere. */
  sightDistance: 1500,
} as const;

export interface MatchPlayer {
  id: string;
  vehicle: Vehicle;
  car: CarState;
  parcelsOnBoard: number;
  service: Service | undefined;
  drivingRecord: DrivingRecord;
  deliveredCount: number;
  earnedByDeliveries: number;
  latestReward: Reward | undefined;
  /** All offences up to the last delivery, to tell whether the next one is a clean one. */
  offencesBefore: number;
}

/** One round in which several players serve the same city. */
export interface Match {
  mode: MatchMode;
  map: Level['map'];
  spawn: Level['spawn'];
  delivery: Delivery;
  pace: OrderPace;
  phase: MatchPhase;
  secondsUntilStart: number;
  secondsLeft: number;
  city: City;
  players: readonly MatchPlayer[];
  /** What players earned who left before the end; it still belongs to the team. */
  departed: { points: number; deliveredCount: number };
  orders: OrderBook;
}

export interface MatchSettings {
  mode: MatchMode;
  trafficDensity?: number;
  /** Instead of the time that the map gives. */
  durationSeconds?: number | undefined;
}

export interface NewPlayer {
  id: string;
  vehicle: VehicleId;
}

export function createMatch(
  level: Level,
  newPlayers: readonly NewPlayer[],
  settings: MatchSettings,
  random: Random,
): Match {
  const { map, spawn, delivery } = level;
  if (!delivery) throw new Error('A match needs a map with places');
  const empty: Match = {
    mode: settings.mode,
    map,
    spawn,
    delivery,
    pace: orderPaceOf(delivery.places, delivery.goals),
    phase: 'countdown',
    secondsUntilStart: MATCH_RULES.countdownSeconds,
    secondsLeft: settings.durationSeconds ?? delivery.goals.durationSeconds,
    city: createCity(level),
    players: [],
    departed: { points: 0, deliveredCount: 0 },
    orders: EMPTY_ORDER_BOOK,
  };
  const match = newPlayers.reduce(withPlayer, empty);
  const density = settings.trafficDensity ?? TRAFFIC_RULES.defaultDensity;
  const cars = match.players.map(({ car }) => car);
  return { ...match, city: withTrafficAround(match.city, density, cars, random) };
}

/** Lets someone in, also in the middle of the match. */
export function withPlayer(match: Match, { id, vehicle: vehicleId }: NewPlayer): Match {
  const { traffic } = match.city;
  const others = [...match.players, ...traffic.vehicles].map(({ car }) => car);
  const vehicle = VEHICLES[vehicleId];
  const player: MatchPlayer = {
    id,
    vehicle,
    car: parkAtStart(match, traffic.network, others),
    parcelsOnBoard: vehicle.parcelCapacity,
    service: undefined,
    drivingRecord: CLEAN_RECORD,
    deliveredCount: 0,
    earnedByDeliveries: 0,
    latestReward: undefined,
    offencesBefore: 0,
  };
  return { ...match, players: [...match.players, player] };
}

export function withoutPlayer(match: Match, id: string): Match {
  const leaving = match.players.find((player) => player.id === id);
  if (!leaving) return match;
  return {
    ...match,
    players: match.players.filter((player) => player !== leaving),
    orders: withClaim(match.orders, id, undefined),
    departed: {
      points: match.departed.points + pointsOf(leaving),
      deliveredCount: match.departed.deliveredCount + leaving.deliveredCount,
    },
  };
}

/** In a race nobody tells the others where they go. */
export function claimOrder(match: Match, playerId: string, orderId: number | undefined): Match {
  if (match.mode !== 'coop') return match;
  return { ...match, orders: withClaim(match.orders, playerId, orderId) };
}

export function pointsOf({ earnedByDeliveries, drivingRecord }: MatchPlayer): number {
  return playerPoints(earnedByDeliveries, drivingRecord);
}

/** `inputOf` gives the controls of each player; cars only roll to a stop once the match is over. */
export function stepMatch(
  match: Match,
  inputOf: (playerId: string) => CarInput,
  dt: number,
  random: Random,
): Match {
  if (match.phase === 'countdown') return countDown(match, dt);
  const isDriving = match.phase === 'driving';
  const { match: moved, haveCausedCrash } = drive(
    match,
    isDriving ? inputOf : () => HANDS_OFF,
    dt,
    random,
  );
  if (!isDriving || moved.players.length === 0) return moved;
  const judged = judgeDriving(moved, haveCausedCrash, dt);
  const served = judged.players.reduce((state, player) => serve(state, player, dt), judged);
  const secondsLeft = Math.max(0, served.secondsLeft - dt);
  if (secondsLeft === 0) return finish(served);
  const orders = stepOrders(
    served.orders,
    served.delivery.places,
    served.pace,
    served.players.length,
    dt,
    random,
  );
  return { ...served, secondsLeft, orders };
}

function countDown(match: Match, dt: number): Match {
  const secondsUntilStart = Math.max(0, match.secondsUntilStart - dt);
  return { ...match, secondsUntilStart, phase: secondsUntilStart > 0 ? 'countdown' : 'driving' };
}

function finish(match: Match): Match {
  const players = match.players.map((player) => ({ ...player, service: undefined }));
  return { ...match, players, phase: 'finished', secondsLeft: 0 };
}

function drive(
  match: Match,
  inputOf: (playerId: string) => CarInput,
  dt: number,
  random: Random,
): { match: Match; haveCausedCrash: readonly boolean[] } {
  const drivers = match.players.map(({ id, car, vehicle: { spec } }) => ({
    car,
    spec,
    input: inputOf(id),
  }));
  const isInSight = ({ x, y }: Vec2) =>
    drivers.some(
      ({ car: { position } }) =>
        Math.hypot(position.x - x, position.y - y) < MATCH_RULES.sightDistance,
    );
  const { city, cars, haveCausedCrash } = stepCity(match.city, drivers, dt, random, isInSight);
  const players = match.players.map((player, i) => ({ ...player, car: cars[i]! }));
  return { match: { ...match, city, players }, haveCausedCrash };
}

function judgeDriving(match: Match, haveCausedCrash: readonly boolean[], dt: number): Match {
  const layout = { map: match.map, network: match.city.traffic.network };
  const players = match.players.map((player, i) => ({
    ...player,
    drivingRecord: stepDrivingRecord(
      player.drivingRecord,
      player.car,
      haveCausedCrash[i]!,
      layout,
      dt,
    ),
  }));
  return { ...match, players };
}

/** Loads or unloads one car; a delivered order is gone before the next player's turn. */
function serve(match: Match, player: MatchPlayer, dt: number): Match {
  const { places } = match.delivery;
  const place = placesServing(player, match.orders, places).find((candidate) =>
    isInPlace(player.car.position, candidate),
  );
  const service =
    place && stepService(player.service, place, player.car, dt / SHIFT_RULES.serviceSeconds);
  if (!place || !service || service.progress < 1) return withChanged(match, { ...player, service });

  const served = { ...player, service: undefined };
  if (place === places.depot) {
    return withChanged(match, { ...served, parcelsOnBoard: player.vehicle.parcelCapacity });
  }
  return deliver(match, served, place);
}

/** Where the player can load or hand over parcels now. */
export function placesServing(
  { parcelsOnBoard, vehicle }: Pick<MatchPlayer, 'parcelsOnBoard' | 'vehicle'>,
  { open }: Pick<OrderBook, 'open'>,
  { depot, deliveries }: Places,
): readonly Place[] {
  const hasRoom = parcelsOnBoard < vehicle.parcelCapacity;
  const isWaiting = ({ id }: Place) => open.some(({ placeId }) => placeId === id);
  return [...(hasRoom ? [depot] : []), ...(parcelsOnBoard > 0 ? deliveries.filter(isWaiting) : [])];
}

function deliver(match: Match, player: MatchPlayer, place: Place): Match {
  const order = match.orders.open.find(({ placeId }) => placeId === place.id)!;
  const offences = countOffences(player.drivingRecord);
  const waitedShare = 1 - order.secondsLeft / match.pace.patienceSeconds;
  const reward = rewardFor(waitedShare, offences === player.offencesBefore);
  const delivered: MatchPlayer = {
    ...player,
    parcelsOnBoard: player.parcelsOnBoard - 1,
    deliveredCount: player.deliveredCount + 1,
    earnedByDeliveries: player.earnedByDeliveries + reward.points,
    latestReward: reward,
    offencesBefore: offences,
  };
  return { ...withChanged(match, delivered), orders: withoutOrder(match.orders, order) };
}

export function countOffences({ offences }: DrivingRecord): number {
  return OFFENCES.reduce((sum, offence) => sum + offences[offence], 0);
}

function withChanged(match: Match, changed: MatchPlayer): Match {
  const players = match.players.map((player) => (player.id === changed.id ? changed : player));
  return { ...match, players };
}
