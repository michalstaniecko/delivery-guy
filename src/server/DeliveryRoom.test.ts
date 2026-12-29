import type { AddressInfo } from 'node:net';
import { Client, type Room } from '@colyseus/sdk';
import { CloseCode, matchMaker } from '@colyseus/core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HANDS_OFF } from '../core/car/input';
import { encodeInput } from '../core/netplay/inputCodec';
import { NET_RULES } from '../core/netplay/netRules';
import { parseRoomCode } from '../core/netplay/roomCode';
import { MATCH_RULES } from '../core/match/match';
import { PROTOCOL_VERSION, REFUSALS, ROOM_NAME, type CreateOptions } from '../net/protocol';
import type { RoomState } from '../net/roomState';
import { DeliveryRoom } from './DeliveryRoom';
import { createGameServer } from './gameServer';
import { MatchLog } from './matchLog';
import { createTestDatabase, emptyTables } from '../../tools/localDatabase';
import { readServerConfig } from './serverConfig';

const MATCH_SECONDS = 2;
const GAS = encodeInput({ ...HANDS_OFF, accelerate: true });
const PLAYER = { protocolVersion: PROTOCOL_VERSION, name: '', vehicle: 'van' };
const NEW_ROOM = { ...PLAYER, mapId: 'zielona-dolina', mode: 'coop' };

const database = await createTestDatabase();
const matchLog = new MatchLog(database);

let client: Client;
let server: ReturnType<typeof createGameServer>;
const joined: Room<unknown, RoomState>[] = [];

beforeAll(async () => {
  // Its start keeps the processor busy, which would hold up the rooms.
  await emptyTables(database);
  const config = readServerConfig({
    JOINS_PER_MINUTE: '1000',
    MATCH_SECONDS: `${MATCH_SECONDS}`,
  });
  server = createGameServer(config, { database, sendCode: async () => {} });
  await server.listen(0);
  const { port } = server.transport.server!.address() as AddressInfo;
  client = new Client(`ws://localhost:${port}`);
});

afterAll(() => server.gracefullyShutdown(false));

afterEach(async () => {
  await Promise.all(joined.splice(0).map((room) => room.leave()));
});

async function enter(entering: Promise<Room<unknown, RoomState>>) {
  const room = await entering;
  room.onMessage('*', () => {});
  joined.push(room);
  await vi.waitFor(() => expect(room.state.players?.has(room.sessionId)).toBe(true));
  return room;
}

const create = (options: Partial<CreateOptions> = {}) =>
  enter(client.create<RoomState>(ROOM_NAME, { ...NEW_ROOM, ...options }));
const join = (code: string, options = {}) =>
  enter(client.joinById<RoomState>(code, { ...PLAYER, ...options }));
const meIn = (room: Room<unknown, RoomState>) => room.state.players.get(room.sessionId)!;
const phaseOf = (room: Room<unknown, RoomState>) => room.state.phase;
const reaches = (room: Room<unknown, RoomState>, phase: string) =>
  vi.waitFor(() => expect(phaseOf(room)).toBe(phase), {
    timeout: (MATCH_RULES.countdownSeconds + MATCH_SECONDS + 2) * 1000,
  });

describe('entering a room', () => {
  it('needs only its six digits', async () => {
    const host = await create({ name: '  Ola   K ' });
    expect(parseRoomCode(host.roomId)).toBe(host.roomId);
    const guest = await join(host.roomId, { vehicle: 'pickup' });
    expect(meIn(host).name).toBe('Ola K');
    expect(meIn(guest).name).toBe('Kurier 1');
    expect(meIn(guest).vehicle).toBe('pickup');
    expect(guest.state.hostId).toBe(host.sessionId);
    expect(guest.state.mapId).toBe('zielona-dolina');
    expect(meIn(guest).colourNumber).not.toBe(meIn(host).colourNumber);
  });

  it('is refused when there is no such room or no seat left', async () => {
    await expect(join('123456')).rejects.toThrow('not found');
    const { roomId, state } = await create();
    for (let i = 1; i < state.maxPlayers; i++) await join(roomId);
    await expect(join(roomId)).rejects.toThrow();
  });

  it('is refused to an outdated game and to made up requests', async () => {
    const outdated = { protocolVersion: PROTOCOL_VERSION - 1 };
    await expect(create(outdated)).rejects.toMatchObject({ code: REFUSALS.outdated });
    const { roomId } = await create();
    await expect(join(roomId, outdated)).rejects.toMatchObject({ code: REFUSALS.outdated });
    await expect(create({ mapId: '../elements' })).rejects.toMatchObject({
      code: REFUSALS.invalidRequest,
    });
  });
});

describe('the lobby', () => {
  it('lets everyone choose a car, but only the host choose the mode and start', async () => {
    const host = await create();
    const guest = await join(host.roomId);
    guest.send('mode', 'race');
    guest.send('start');
    guest.send('vehicle', 'pickup');
    await vi.waitFor(() => expect(host.state.players.get(guest.sessionId)!.vehicle).toBe('pickup'));
    expect(host.state).toMatchObject({ mode: 'coop', phase: 'lobby' });
    host.send('mode', 'race');
    await vi.waitFor(() => expect(guest.state.mode).toBe('race'));
    host.send('start');
    await reaches(guest, 'countdown');
  });

  it('passes on to the next player when the host leaves', async () => {
    const host = await create();
    const guest = await join(host.roomId);
    await joined.shift()!.leave();
    await vi.waitFor(() => expect(guest.state.hostId).toBe(guest.sessionId));
    expect(guest.state.players.size).toBe(1);
  });

  it('waits longer for a dropped player than a match does', async () => {
    const waiting = vi.spyOn(DeliveryRoom.prototype, 'allowReconnection');
    const secondsGivenTo = async (room: Room<unknown, RoomState>) => {
      waiting.mockClear();
      room.connection.close(CloseCode.MAY_TRY_RECONNECT);
      await new Promise<void>((resolve) => room.onReconnect.once(() => resolve()));
      expect(waiting).toHaveBeenCalledOnce();
      return waiting.mock.calls[0]![1];
    };
    const host = await create();
    const guest = await join(host.roomId);
    guest.reconnection.minUptime = 0;
    expect(await secondsGivenTo(guest)).toBe(NET_RULES.lobbyReconnectSeconds);
    host.send('start');
    await reaches(guest, 'countdown');
    expect(await secondsGivenTo(guest)).toBe(NET_RULES.reconnectSeconds);
    waiting.mockRestore();
  });

  it('does not wait long for a missing host nor, once the match starts, for a missing car', async () => {
    const reconnectTime = vi
      .spyOn(NET_RULES as { reconnectSeconds: number }, 'reconnectSeconds', 'get')
      .mockReturnValue(0.5);
    const host = await create();
    const guest = await join(host.roomId);
    host.reconnection.enabled = false;
    host.connection.close(CloseCode.MAY_TRY_RECONNECT);
    joined.splice(joined.indexOf(host), 1);
    await vi.waitFor(() => expect(guest.state.hostId).toBe(guest.sessionId), 3000);
    expect(guest.state.players.size).toBe(2);
    guest.send('start');
    await vi.waitFor(() => expect(guest.state.players.size).toBe(1), 3000);
    expect(phaseOf(guest)).not.toBe('lobby');
    reconnectTime.mockRestore();
  });

  it('survives messages that make no sense', async () => {
    const host = await create();
    host.send('nonsense', { a: 1 });
    host.send('input', 'left');
    host.send('input', { seq: -1, bits: Number.NaN });
    host.send('vehicle', { id: 'tank' });
    host.send('claim', 'everything');
    host.send('claim', 0);
    host.send('vehicle', 'pickup');
    await vi.waitFor(() => expect(meIn(host).vehicle).toBe('pickup'));
  });
});

describe('a match', { timeout: 20_000 }, () => {
  it('tells everyone who is on the way to an order, until that player loses the connection', async () => {
    const host = await create();
    const guest = await join(host.roomId);
    host.send('start');
    await vi.waitFor(() => expect(host.state.orders?.size).toBeGreaterThan(0), { timeout: 8000 });
    const [id] = [...host.state.orders.keys()];
    const claimant = () => host.state.orders.get(id!)?.claimedBy;
    const { reconnectionToken } = guest;
    guest.send('claim', Number(id));
    await vi.waitFor(() => expect(claimant()).toBe(guest.sessionId));
    guest.reconnection.enabled = false;
    guest.connection.close(CloseCode.MAY_TRY_RECONNECT);
    await vi.waitFor(() => expect(claimant()).toBe(''));
    joined.splice(joined.indexOf(guest), 1);
    await enter(client.reconnect<RoomState>(reconnectionToken));
  });

  it('drives the cars by their players, ends by itself and leads back to the lobby', async () => {
    const host = await create();
    const guest = await join(host.roomId);
    host.send('start');
    await reaches(guest, 'countdown');
    const [hostStart, guestStart] = [meIn(host), meIn(guest)].map(({ x, y }) => ({ x, y }));
    await reaches(guest, 'driving');
    await vi.waitFor(() => expect(guest.state.orders.size).toBeGreaterThan(0));
    for (let seq = 1; seq <= 20; seq++) {
      host.send('input', { seq, bits: GAS });
      await new Promise((resolve) => setTimeout(resolve, 33));
    }
    await vi.waitFor(() => expect(meIn(host).ackSeq).toBe(20));
    const drivenBy = (id: string, start: { x: number; y: number }) => {
      const { x, y } = guest.state.players.get(id)!;
      return Math.hypot(x - start.x, y - start.y);
    };
    expect(drivenBy(host.sessionId, hostStart!)).toBeGreaterThan(20);
    expect(drivenBy(guest.sessionId, guestStart!)).toBe(0);
    await reaches(guest, 'finished');
    host.send('lobby');
    await reaches(guest, 'lobby');
    expect(guest.state.traffic.size).toBe(0);
  });

  it('keeps the seat of a player who lost the connection and lets friends join later', async () => {
    const host = await create();
    const guest = await join(host.roomId);
    host.send('start');
    await reaches(guest, 'countdown');
    guest.reconnection.enabled = false;
    const { reconnectionToken, sessionId } = guest;
    guest.connection.close(CloseCode.MAY_TRY_RECONNECT);
    await vi.waitFor(() => expect(host.state.players.get(sessionId)!.isConnected).toBe(false));
    joined.splice(joined.indexOf(guest), 1);
    const back = await enter(client.reconnect<RoomState>(reconnectionToken));
    expect(back.sessionId).toBe(sessionId);
    await vi.waitFor(() => expect(meIn(back).isConnected).toBe(true));
    const latecomer = await join(host.roomId);
    expect(phaseOf(latecomer)).not.toBe('lobby');
    expect(meIn(latecomer).x).not.toBe(0);
  });
});

describe('the match log', { timeout: 20_000 }, () => {
  const showsNoLiveMatch = () => vi.waitFor(async () => expect(await matchLog.live()).toEqual([]));

  // The end of a match is written down only after its players have left.
  beforeEach(showsNoLiveMatch);

  it('follows a match from its start to its end', async () => {
    const host = await create({ mode: 'race' });
    host.send('start');
    await reaches(host, 'countdown');
    await vi.waitFor(async () =>
      expect(await matchLog.live()).toMatchObject([
        { mapId: 'zielona-dolina', mode: 'race', players: 1 },
      ]),
    );
    await join(host.roomId);
    await vi.waitFor(async () => expect(await matchLog.live()).toMatchObject([{ players: 2 }]));
    await reaches(host, 'finished');
    await showsNoLiveMatch();
    expect(await matchLog.past(1)).toMatchObject([{ players: 2, outcome: 'finished' }]);
  });

  it('notes that everyone left before the end', async () => {
    const host = await create();
    host.send('start');
    await reaches(host, 'countdown');
    await vi.waitFor(async () => expect(await matchLog.live()).toHaveLength(1));
    await joined.shift()!.leave();
    await showsNoLiveMatch();
    expect(await matchLog.past(1)).toMatchObject([{ outcome: 'abandoned' }]);
  });
});

describe('the server', () => {
  it('keeps the pace that the browsers reckon with', async () => {
    const { state } = await create();
    const [tick, start] = [state.tick, performance.now()];
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const ticksPerSecond = (state.tick - tick) / ((performance.now() - start) / 1000);
    expect(ticksPerSecond).toBeGreaterThan(NET_RULES.tickRate * 0.8);
    expect(ticksPerSecond).toBeLessThan(NET_RULES.tickRate * 1.2);
  });

  it('forgets rooms that everyone has left', async () => {
    const { roomId } = await create();
    await joined.shift()!.leave();
    await vi.waitFor(async () => expect(await matchMaker.query({ roomId })).toHaveLength(0));
  });
});
