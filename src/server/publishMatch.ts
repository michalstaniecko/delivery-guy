import { countOffences, pointsOf, type Match, type MatchPlayer } from '../core/match/match';
import type { StreetProp } from '../core/props/streetProps';
import { imminentOffence } from '../core/roadRules/drivingRecord';
import { TRAFFIC_KINDS } from '../core/traffic/trafficKinds';
import type { TrafficVehicle } from '../core/traffic/trafficVehicle';
import {
  OrderState,
  PropState,
  VehicleState,
  type PlayerState,
  type RoomState,
} from '../net/roomState';

/** Copies the match into the state that Colyseus sends to the players. */
export function publishMatch(match: Match, state: RoomState): void {
  state.phase = match.phase;
  state.secondsUntilStart = Math.ceil(match.secondsUntilStart);
  state.secondsLeft = Math.ceil(match.secondsLeft);
  state.missedCount = match.orders.missedCount;
  state.patienceSeconds = Math.ceil(match.pace.patienceSeconds);
  for (const player of match.players) {
    const shared = state.players.get(player.id);
    if (shared) publishPlayer(player, shared);
  }
  publishTraffic(match.city.traffic.vehicles, state);
  publishProps(match.city.props, state);
  publishOrders(match, state);
}

export function clearMatch(state: RoomState): void {
  state.traffic.clear();
  state.props.clear();
  state.orders.clear();
}

function publishPlayer(player: MatchPlayer, shared: PlayerState): void {
  const { car, drivingRecord, service, latestReward } = player;
  shared.x = car.position.x;
  shared.y = car.position.y;
  shared.heading = car.heading;
  shared.speed = car.speed;
  shared.sideSpeed = car.sideSpeed;
  shared.spin = car.spin;
  shared.parcelsOnBoard = player.parcelsOnBoard;
  shared.servicePlace = service?.placeId ?? '';
  shared.servicePercent = Math.round((service?.progress ?? 0) * 100);
  shared.points = pointsOf(player);
  shared.deliveredCount = player.deliveredCount;
  shared.latestReward = latestReward?.points ?? 0;
  shared.isLatestRewardClean = latestReward?.isClean ?? false;
  shared.warning = imminentOffence(drivingRecord) ?? '';
  shared.offenceCount = countOffences(drivingRecord);
  shared.latestOffence = drivingRecord.latest?.offence ?? '';
}

function publishTraffic(vehicles: readonly TrafficVehicle[], { traffic }: RoomState): void {
  const ids = new Set(vehicles.map(({ id }) => String(id)));
  for (const id of [...traffic.keys()]) if (!ids.has(id)) traffic.delete(id);
  for (const { id, kind, car } of vehicles) {
    const key = String(id);
    let shared = traffic.get(key);
    if (!shared) {
      shared = new VehicleState();
      shared.kind = TRAFFIC_KINDS.indexOf(kind);
      traffic.set(key, shared);
    }
    shared.x = car.position.x;
    shared.y = car.position.y;
    shared.heading = car.heading;
  }
}

function publishProps(all: readonly StreetProp[], { props }: RoomState): void {
  for (const { id, phase, body, yaw, tilt, altitude } of all) {
    if (phase === 'placed') continue;
    const key = String(id);
    let shared = props.get(key);
    if (!shared) {
      shared = new PropState();
      props.set(key, shared);
    }
    shared.isMoving = phase === 'moving';
    shared.x = body.position.x;
    shared.y = body.position.y;
    shared.heading = body.heading;
    shared.yaw = yaw;
    shared.tilt = tilt;
    shared.altitude = altitude;
  }
}

function publishOrders({ orders: { open } }: Match, { orders }: RoomState): void {
  const ids = new Set(open.map(({ id }) => String(id)));
  for (const id of [...orders.keys()]) if (!ids.has(id)) orders.delete(id);
  for (const { id, placeId, secondsLeft } of open) {
    const key = String(id);
    let shared = orders.get(key);
    if (!shared) {
      shared = new OrderState();
      shared.placeId = placeId;
      orders.set(key, shared);
    }
    shared.secondsLeft = Math.ceil(secondsLeft);
  }
}
