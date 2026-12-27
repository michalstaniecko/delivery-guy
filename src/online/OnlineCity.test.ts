import { describe, expect, it } from 'vitest';
import { HANDS_OFF } from '../core/car/input';
import { createMatch, stepMatch, type Match } from '../core/match/match';
import { readTestLevel } from '../core/match/testLevel';
import type { InputFrame } from '../core/netplay/inputQueue';
import { InputQueue } from '../core/netplay/inputQueue';
import { distanceBetween } from '../core/netplay/interpolation';
import { TICK_SECONDS } from '../core/netplay/netRules';
import { seededRandom } from '../core/traffic/random';
import { PlayerState, RoomState } from '../net/roomState';
import { publishMatch } from '../server/publishMatch';
import { OnlineCity } from './OnlineCity';

const GAS = { ...HANDS_OFF, accelerate: true };
const level = readTestLevel();

/** A match on the server and the browser of its first player, without the network between them. */
class Rehearsal {
  match: Match;
  readonly state = new RoomState();
  readonly city = new OnlineCity(level, 'me');
  readonly queue = new InputQueue();
  now = 100;
  private readonly random = seededRandom(3);

  constructor() {
    const players = [
      { id: 'me', vehicle: 'pickup' as const },
      { id: 'friend', vehicle: 'van' as const },
    ];
    this.match = createMatch(level, players, { mode: 'coop' }, this.random);
    for (const { id, vehicle } of players) {
      const shared = new PlayerState();
      shared.vehicle = vehicle;
      this.state.players.set(id, shared);
    }
    this.publish();
  }

  tick(input = HANDS_OFF, friendInput = HANDS_OFF): InputFrame[] {
    this.now += TICK_SECONDS;
    const frames = this.city.drive(input, TICK_SECONDS + 1e-9);
    for (const frame of frames) this.queue.add(frame);
    const inputs = { me: this.queue.next(), friend: friendInput };
    this.match = stepMatch(
      this.match,
      (id) => inputs[id as 'me' | 'friend'],
      TICK_SECONDS,
      this.random,
    );
    this.state.tick++;
    if (this.state.tick % 2 === 0) this.publish();
    return frames;
  }

  untilDriving(): void {
    while (this.state.phase !== 'driving') this.tick();
  }

  private publish(): void {
    publishMatch(this.match, this.state);
    this.state.players.get('me')!.ackSeq = this.queue.ackSeq;
    this.city.receive(this.state, this.now);
  }
}

describe('OnlineCity', () => {
  it('shows nothing until the server tells about the city', () => {
    expect(new OnlineCity(level, 'me').frame(1, 0)).toBeUndefined();
  });

  it('shows everyone at the start, but nobody can move during the countdown', () => {
    const rehearsal = new Rehearsal();
    expect(rehearsal.tick(GAS)).toEqual([]);
    const { players, vehicles } = rehearsal.city.frame(rehearsal.now, 0)!;
    expect([...players.keys()]).toEqual(['me', 'friend']);
    expect(vehicles.length).toBeGreaterThan(0);
  });

  it('keeps the own car where the server will have it', () => {
    const rehearsal = new Rehearsal();
    rehearsal.untilDriving();
    for (let i = 0; i < 45; i++) rehearsal.tick(GAS);
    const mine = rehearsal.city.frame(rehearsal.now, 0)!.players.get('me')!;
    const { car } = rehearsal.match.players[0]!;
    expect(car.speed).toBeGreaterThan(100);
    expect(distanceBetween(mine.position, car.position)).toBeLessThan(3);
  });

  it('draws a friend smoothly, a moment behind', () => {
    const rehearsal = new Rehearsal();
    rehearsal.untilDriving();
    const steps: number[] = [];
    let before: { x: number; y: number } | undefined;
    for (let i = 0; i < 40; i++) {
      rehearsal.tick(HANDS_OFF, GAS);
      const { position } = rehearsal.city.frame(rehearsal.now, 0)!.players.get('friend')!;
      if (before && i > 20) steps.push(distanceBetween(before, position));
      before = position;
    }
    expect(Math.min(...steps)).toBeGreaterThan(0);
    const changes = steps.slice(1).map((step, i) => Math.abs(step - steps[i]!));
    expect(Math.max(...changes)).toBeLessThan(1);
  });

  it('starts anew in the next round', () => {
    const rehearsal = new Rehearsal();
    rehearsal.untilDriving();
    for (let i = 0; i < 20; i++) rehearsal.tick(GAS);
    const idsNow = () => rehearsal.city.frame(rehearsal.now, 0)!.vehicles.map(({ id }) => id);
    const idsBefore = idsNow();
    rehearsal.state.round++;
    rehearsal.state.phase = 'countdown';
    rehearsal.city.receive(rehearsal.state, rehearsal.now);
    expect(rehearsal.city.drive(GAS, 1)).toEqual([]);
    expect(idsNow().filter((id) => idsBefore.includes(id))).toEqual([]);
  });

  it('stands still while the connection is broken and goes on from there', () => {
    const rehearsal = new Rehearsal();
    rehearsal.untilDriving();
    for (let i = 0; i < 30; i++) rehearsal.tick(GAS, GAS);
    const { city } = rehearsal;
    const placesNow = () => {
      const { players, vehicles } = city.frame(rehearsal.now, 0)!;
      return [...players.values(), ...vehicles.map(({ car }) => car)].map((car) => car.position);
    };
    const before = placesNow();
    city.interrupt();
    rehearsal.now += 1;
    expect(placesNow()).toEqual(before);
    city.receive(rehearsal.state, rehearsal.now);
    for (const [i, place] of placesNow().entries()) {
      expect(distanceBetween(place, before[i]!)).toBeLessThan(1);
    }
  });

  it('does not race ahead after a pause', () => {
    const rehearsal = new Rehearsal();
    rehearsal.untilDriving();
    expect(rehearsal.city.drive(GAS, 60).length).toBeLessThanOrEqual(5);
  });
});
