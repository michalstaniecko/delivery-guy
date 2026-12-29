import { beforeEach, describe, expect, it } from 'vitest';
import { readTestLevel } from '../core/match/testLevel';
import { NO_RECORD } from './matchRecord';
import { MatchRoom } from './MatchRoom';
import { RoomState } from './roomState';

let room: MatchRoom;

beforeEach(() => {
  room = new MatchRoom(new RoomState(), {
    mapId: 'zielona-dolina',
    mode: 'coop',
    level: readTestLevel(),
    maxPlayers: 4,
    matchSeconds: undefined,
    startRecord: () => NO_RECORD,
    broadcast: () => {},
  });
  for (const id of ['first', 'second', 'third']) room.join(id, {});
});

describe('when the host leaves', () => {
  it('passes the room on to a player who is there, not to one who lost the connection', () => {
    room.drop('second');
    room.leave('first');
    expect(room.state.hostId).toBe('third');
    room.receive('third', 'start', null);
    expect(room.isPlaying).toBe(true);
  });

  it('keeps the room for a player who may still come back when nobody else is there', () => {
    room.drop('second');
    room.drop('third');
    room.leave('first');
    expect(room.state.hostId).toBe('second');
  });
});
