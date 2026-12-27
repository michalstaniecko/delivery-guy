import type { AddressInfo } from 'node:net';
import { Client } from '@colyseus/sdk';
import { expect, it, vi } from 'vitest';
import { PROTOCOL_VERSION, ROOM_NAME } from '../net/protocol';
import type { RoomState } from '../net/roomState';
import { createGameServer } from './gameServer';
import { readServerConfig } from './serverConfig';

it(
  'lets a match finish before a new version replaces the server',
  { timeout: 15_000 },
  async () => {
    const server = createGameServer(
      readServerConfig({ DATABASE_FILE: ':memory:', MATCH_SECONDS: '1' }),
    );
    await server.listen(0);
    const { port } = server.transport.server!.address() as AddressInfo;
    const client = new Client(`ws://localhost:${port}`);
    const options = { protocolVersion: PROTOCOL_VERSION, mapId: 'zielona-dolina', mode: 'race' };
    const room = await client.create<RoomState>(ROOM_NAME, options);
    room.onMessage('*', () => {});
    room.send('start');
    await vi.waitFor(() => expect(room.state.phase).toBe('countdown'));

    const shutdown = server.gracefullyShutdown(false);
    await expect(client.create(ROOM_NAME, options)).rejects.toThrow();
    await vi.waitFor(() => expect(room.state.phase).toBe('finished'), { timeout: 8000 });
    await room.leave();
    await shutdown;
  },
);
