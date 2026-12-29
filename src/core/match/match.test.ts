import { describe, expect, it } from 'vitest';
import { createCar } from '../car/carPhysics';
import { HANDS_OFF } from '../car/input';
import type { CarInput } from '../car/types';
import { placeCentre } from '../delivery/places';
import { tileCenterToWorld } from '../iso';
import { seededRandom } from '../traffic/random';
import {
  claimOrder,
  createMatch,
  MATCH_RULES,
  pointsOf,
  stepMatch,
  withoutPlayer,
  withPlayer,
  type Match,
} from './match';
import { readTestLevel } from './testLevel';

const FRAME = 1 / 30;
const level = readTestLevel();
const { places, goals } = level.delivery!;
const handsOff = () => HANDS_OFF;

function start(vehicles = ['pickup', 'sport'] as const, mode: Match['mode'] = 'coop'): Match {
  const players = vehicles.map((vehicle, i) => ({ id: `p${i + 1}`, vehicle }));
  return createMatch(level, players, { mode, trafficDensity: 0 }, seededRandom(1));
}

function run(match: Match, seconds: number, inputOf: (id: string) => CarInput = handsOff): Match {
  const random = seededRandom(2);
  let state = match;
  for (let t = 0; t < seconds - FRAME / 2; t += FRAME) {
    state = stepMatch(state, inputOf, FRAME, random);
  }
  return state;
}

const running = (match = start()) => run(match, MATCH_RULES.countdownSeconds + 2 * FRAME);
const playerOf = (match: Match, id: string) => match.players.find((player) => player.id === id)!;

function parkAt(match: Match, playerId: string, placeId: string): Match {
  const place = [places.depot, ...places.deliveries].find(({ id }) => id === placeId)!;
  const car = createCar(tileCenterToWorld(placeCentre(place)), 0);
  const players = match.players.map((player) =>
    player.id === playerId ? { ...player, car } : player,
  );
  return { ...match, players };
}

describe('a match', () => {
  it('holds the cars back until the countdown is over', () => {
    const accelerate = () => ({ ...HANDS_OFF, accelerate: true });
    const waiting = run(start(), MATCH_RULES.countdownSeconds / 2, accelerate);
    expect(waiting.phase).toBe('countdown');
    expect(playerOf(waiting, 'p1').car.speed).toBe(0);
    const driving = run(waiting, MATCH_RULES.countdownSeconds, accelerate);
    expect(driving.phase).toBe('driving');
    expect(playerOf(driving, 'p1').car.speed).toBeGreaterThan(0);
  });

  it('ends when the time is up, and the cars roll to a stop', () => {
    const over = run(running(), goals.durationSeconds + 1, () => ({
      ...HANDS_OFF,
      accelerate: true,
    }));
    expect(over).toMatchObject({ phase: 'finished', secondsLeft: 0 });
    expect(playerOf(run(over, 5), 'p1').car.speed).toBe(0);
  });

  it('lets each player drive their own car', () => {
    const match = run(running(), 1, (id) => ({ ...HANDS_OFF, accelerate: id === 'p2' }));
    expect(playerOf(match, 'p1').car.speed).toBe(0);
    expect(playerOf(match, 'p2').car.speed).toBeGreaterThan(0);
  });
});

describe('orders', () => {
  it('reward the player who delivers, and are gone for the others', () => {
    const match = running();
    const [order] = match.orders.open;
    const served = run(parkAt(match, 'p1', order!.placeId), 1);
    expect(playerOf(served, 'p1')).toMatchObject({ deliveredCount: 1, parcelsOnBoard: 2 });
    expect(playerOf(served, 'p1').latestReward!.isClean).toBe(true);
    expect(pointsOf(playerOf(served, 'p1'))).toBeGreaterThan(100);
    expect(pointsOf(playerOf(served, 'p2'))).toBe(0);
    expect(served.orders.open.map(({ id }) => id)).not.toContain(order!.id);
  });

  it('go to whoever comes first when two players stand at one address', () => {
    const match = running();
    const [order] = match.orders.open;
    const early = run(parkAt(match, 'p2', order!.placeId), 0.4);
    const { car } = playerOf(early, 'p2');
    // Beside each other rather than on top of one another, which would throw them apart.
    const beside = { ...car, position: { ...car.position, x: car.position.x + 60 } };
    const players = early.players.map((player) =>
      player.id === 'p1' ? { ...player, car: beside } : player,
    );
    const served = run({ ...early, players }, 0.4);
    expect(playerOf(served, 'p2').deliveredCount).toBe(1);
    expect(playerOf(served, 'p1').deliveredCount).toBe(0);
  });

  it('do not wait at an address without one', () => {
    const match = running();
    const idle = places.deliveries.find(
      ({ id }) => !match.orders.open.some(({ placeId }) => placeId === id),
    )!;
    const served = run(parkAt(match, 'p1', idle.id), 1);
    expect(playerOf(served, 'p1')).toMatchObject({ deliveredCount: 0, parcelsOnBoard: 3 });
  });

  it('pay no bonus for clean driving after an offence', () => {
    const match = running();
    const [order] = match.orders.open;
    const players = match.players.map((player) => ({
      ...player,
      drivingRecord: {
        ...player.drivingRecord,
        offences: { wrongWay: 1, onSidewalk: 0, collision: 0 },
      },
    }));
    const served = run(parkAt({ ...match, players }, 'p1', order!.placeId), 1);
    expect(playerOf(served, 'p1').latestReward!.isClean).toBe(false);
  });

  it('need a car with parcels, which the depot fills up', () => {
    const match = running();
    const [order] = match.orders.open;
    const players = match.players.map((player) => ({ ...player, parcelsOnBoard: 0 }));
    const empty = run(parkAt({ ...match, players }, 'p1', order!.placeId), 1);
    expect(playerOf(empty, 'p1').deliveredCount).toBe(0);
    const loaded = run(parkAt(empty, 'p1', places.depot.id), 1);
    expect(playerOf(loaded, 'p1').parcelsOnBoard).toBe(3);
  });
});

describe('players', () => {
  it('may join and leave in the middle of a match', () => {
    const joined = withPlayer(running(), { id: 'p3', vehicle: 'van' });
    expect(playerOf(joined, 'p3')).toMatchObject({ parcelsOnBoard: 6, deliveredCount: 0 });
    const left = run(withoutPlayer(joined, 'p1'), 1);
    expect(left.players.map(({ id }) => id)).toEqual(['p2', 'p3']);
  });

  it('leave what they earned to the team', () => {
    const match = running();
    const [me, ...others] = match.players;
    const earner = { ...me!, deliveredCount: 2, earnedByDeliveries: 300 };
    const left = withoutPlayer({ ...match, players: [earner, ...others] }, earner.id);
    expect(left.departed).toEqual({ points: 300, deliveredCount: 2 });
    expect(withoutPlayer(left, 'nobody')).toBe(left);
  });

  it('tell the others in a joint shift where they go, until they leave', () => {
    const match = running();
    const [order] = match.orders.open;
    const claimed = claimOrder(match, 'p1', order!.id);
    expect(claimed.orders.open[0]!.claimedBy).toBe('p1');
    expect(withoutPlayer(claimed, 'p1').orders.open[0]!.claimedBy).toBeUndefined();
    const delivered = run(parkAt(claimed, 'p2', order!.placeId), 1);
    expect(playerOf(delivered, 'p2').deliveredCount).toBe(1);
  });

  it('keep their way to themselves in a race', () => {
    const race = running(start(undefined, 'race'));
    expect(claimOrder(race, 'p1', race.orders.open[0]!.id)).toBe(race);
  });
});
