import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HANDS_OFF } from '../core/car/input';
import { MATCH_RULES } from '../core/match/match';
import { readTestLevel } from '../core/match/testLevel';
import { encodeInput } from '../core/netplay/inputCodec';
import { NET_RULES } from '../core/netplay/netRules';
import { PROTOCOL_VERSION, type JoinOptions } from '../net/protocol';
import { LanGuest } from './LanGuest';
import { LanHost } from './LanHost';
import { LAN_RULES } from './messages';
import { TestNetwork } from './testNetwork';

const GAS = encodeInput({ ...HANDS_OFF, accelerate: true });
const MATCH_SECONDS = 3;
const level = readTestLevel();

let network: TestNetwork;
let host: LanHost;

const player = (name: string, options: Partial<JoinOptions> = {}): JoinOptions => ({
  protocolVersion: PROTOCOL_VERSION,
  name,
  vehicle: 'van',
  ...options,
});
const join = (options?: Partial<JoinOptions>) =>
  LanGuest.join(network.phone(), { address: TestNetwork.HOST_ADDRESS }, player('Janek', options));
const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);
/** What both ends must agree on: numbers lose some digits on the way, and the tick moves on. */
const stateOf = (room: LanHost | LanGuest): unknown =>
  JSON.parse(JSON.stringify({ ...room.state.toJSON(), tick: 0 }), (_key, value: unknown) =>
    typeof value === 'number' ? Math.fround(value) : value,
  );

beforeEach(async () => {
  vi.useFakeTimers();
  network = new TestNetwork();
  const game = {
    mapId: 'zielona-dolina',
    level,
    maxPlayers: 2,
    mode: 'coop' as const,
    matchSeconds: MATCH_SECONDS,
  };
  host = await LanHost.open(network.phone(), game, player('Ola'));
});

afterEach(async () => {
  await host.leave();
  vi.useRealTimers();
});

describe('a room on the phone of the host', () => {
  it('shows the guest the same state as the host has, from the lobby to the result', async () => {
    const guest = await join();
    host.send('mode', 'race');
    guest.send('vehicle', 'pickup');
    await pass(0.2);
    expect(guest.state.mode).toBe('race');
    expect(host.state.players.get(guest.sessionId)).toMatchObject({
      name: 'Janek',
      vehicle: 'pickup',
    });

    host.send('start', null);
    await pass(MATCH_RULES.countdownSeconds + 1);
    expect(guest.state.phase).toBe('driving');
    expect(guest.state.traffic.size).toBeGreaterThan(0);
    expect(stateOf(guest)).toEqual(stateOf(host));

    await pass(MATCH_SECONDS);
    expect(guest.state.phase).toBe('finished');
    host.send('lobby', null);
    await pass(0.2);
    expect(guest.state).toMatchObject({ phase: 'lobby' });
    expect(guest.state.traffic.size).toBe(0);
  });

  it('drives the car of the guest by what the guest holds', async () => {
    const guest = await join();
    host.send('start', null);
    await pass(MATCH_RULES.countdownSeconds + 0.2);
    const me = host.state.players.get(guest.sessionId)!;
    const start = { x: me.x, y: me.y };
    for (let seq = 1; seq <= NET_RULES.tickRate; seq++) {
      guest.send('input', { seq, bits: GAS });
      await pass(1 / NET_RULES.tickRate);
    }
    await pass(0.2);
    expect(Math.hypot(me.x - start.x, me.y - start.y)).toBeGreaterThan(20);
    expect(guest.state.players.get(guest.sessionId)!.ackSeq).toBe(NET_RULES.tickRate);
  });

  it('keeps the pace of the game server', async () => {
    const { tick } = host.state;
    await pass(2);
    expect(host.state.tick - tick).toBeGreaterThanOrEqual(2 * NET_RULES.tickRate - 1);
    expect(host.state.tick - tick).toBeLessThanOrEqual(2 * NET_RULES.tickRate + 1);
  });

  it('lets only the host start', async () => {
    const guest = await join();
    guest.send('start', null);
    await pass(0.2);
    expect(host.state.phase).toBe('lobby');
  });

  it('refuses an outdated game and one guest too many', async () => {
    await expect(join({ protocolVersion: PROTOCOL_VERSION - 1 })).rejects.toMatchObject({
      problem: 'outdated',
    });
    await join();
    await expect(join()).rejects.toMatchObject({ problem: 'full' });
    expect(host.state.players.size).toBe(2);
  });

  it('survives messages that make no sense', async () => {
    const stranger = network.phone();
    const { connection } = await stranger.connect({ address: TestNetwork.HOST_ADDRESS });
    const hello = JSON.stringify({ type: 'hello', player: { ...player('X'), name: 7 } });
    for (const text of ['', 'null', '7', '{"type":"tell"}', '{"type":"hello"}', hello, hello]) {
      await stranger.send({ connection, text });
    }
    await stranger.send({ connection, text: '{"type":"tell","about":"input","message":"left"}' });
    await pass(0.2);
    expect([...host.state.players.values()].map(({ name }) => name)).toEqual(['Ola', 'Kurier 1']);
  });
});

describe('a broken connection', () => {
  it('is noticed in silence and mended, with the same seat', async () => {
    const guest = await join();
    const { sessionId } = guest;
    const events: string[] = [];
    guest.onDrop(() => events.push('drop'));
    guest.onReconnect(() => events.push('reconnect'));
    host.send('start', null);
    network.isInRange = false;
    await pass(LAN_RULES.silenceSeconds + 2);
    expect(events).toEqual(['drop']);
    expect(guest.connection.isOpen).toBe(false);
    expect(host.state.players.get(sessionId)!.isConnected).toBe(false);

    network.isInRange = true;
    await pass(LAN_RULES.retrySeconds + 0.5);
    expect(events).toEqual(['drop', 'reconnect']);
    expect(guest.sessionId).toBe(sessionId);
    expect(guest.state.players.get(sessionId)!.isConnected).toBe(true);
    await pass(0.2);
    expect(stateOf(guest)).toEqual(stateOf(host));
  });

  it('is given up after a while on both ends', async () => {
    const guest = await join();
    const left = vi.fn();
    guest.onLeave(left);
    network.isInRange = false;
    await pass(LAN_RULES.silenceSeconds + NET_RULES.reconnectSeconds + 3);
    expect(left).toHaveBeenCalledOnce();
    expect(host.state.players.size).toBe(1);
  });
});

describe('leaving', () => {
  it('frees the seat of a guest at once', async () => {
    const guest = await join();
    await guest.leave();
    await pass(0.1);
    expect(host.state.players.size).toBe(1);
    await join();
    expect(host.state.players.size).toBe(2);
  });

  it('ends the room for everyone when the host goes', async () => {
    const guest = await join();
    const left = vi.fn();
    guest.onLeave(left);
    await host.leave();
    await pass(0.1);
    expect(left).toHaveBeenCalledOnce();
    await expect(join()).rejects.toMatchObject({ problem: 'hostUnreachable' });
  });
});
