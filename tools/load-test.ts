/**
 * Fills a game server with matches of players who drive around, and tells whether it keeps pace.
 *
 *   npx tsx tools/load-test.ts [url] [rooms] [seconds]
 */
import { Client, type Room } from '@colyseus/sdk';
import { HANDS_OFF } from '../src/core/car/input';
import { encodeInput } from '../src/core/netplay/inputCodec';
import { NET_RULES } from '../src/core/netplay/netRules';
import { PROTOCOL_VERSION, ROOM_NAME } from '../src/net/protocol';
import type { RoomState } from '../src/net/roomState';

const PLAYERS_PER_ROOM = 3;
const [url = 'ws://localhost:2567', roomCount = '10', seconds = '20'] = process.argv.slice(2);
const client = new Client(url);
const player = { protocolVersion: PROTOCOL_VERSION, name: '', vehicle: 'pickup' };
let receivedBytes = 0;

function countBytes(room: Room<unknown, RoomState>): Room<unknown, RoomState> {
  room.onMessage('*', () => {});
  const receive = room.connection.events.onmessage!;
  room.connection.events.onmessage = (event: MessageEvent) => {
    receivedBytes += (event.data as ArrayBuffer).byteLength;
    receive(event);
  };
  return room;
}

async function openRoom(): Promise<Room<unknown, RoomState>[]> {
  const options = { ...player, mapId: 'zielona-dolina', mode: 'coop' };
  const host = countBytes(await client.create<RoomState>(ROOM_NAME, options));
  const guests = Array.from({ length: PLAYERS_PER_ROOM - 1 }, async () =>
    countBytes(await client.joinById<RoomState>(host.roomId, player)),
  );
  const rooms = [host, ...(await Promise.all(guests))];
  host.send('start');
  return rooms;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const matches = await Promise.all(Array.from({ length: Number(roomCount) }, openRoom));
const players = matches.flat();
let seq = 0;
setInterval(() => {
  seq++;
  const steerLeft = seq % 90 < 25;
  const bits = encodeInput({ ...HANDS_OFF, accelerate: true, steerLeft });
  for (const room of players) room.send('input', { seq, bits });
}, 1000 / NET_RULES.tickRate);

await wait(5000);
const ticksBefore = matches.map(([host]) => host!.state.tick);
const start = performance.now();
receivedBytes = 0;
await wait(Number(seconds) * 1000);
const elapsed = (performance.now() - start) / 1000;
const rates = matches.map(([host], i) => (host!.state.tick - ticksBefore[i]!) / elapsed);
console.log({
  rooms: matches.length,
  players: players.length,
  slowestTicksPerSecond: Math.min(...rates).toFixed(1),
  kilobytesPerSecondPerPlayer: (receivedBytes / elapsed / players.length / 1024).toFixed(1),
});
await Promise.all(players.map((room) => room.leave()));
process.exit(0);
