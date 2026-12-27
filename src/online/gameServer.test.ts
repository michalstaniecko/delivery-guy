import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverAddress } from './gameServer';
import { OnlineError } from './onlineError';

const page = { protocol: 'https:', host: 'game.example.com', hostname: 'game.example.com' };
const localPage = { protocol: 'http:', host: 'localhost:8080', hostname: 'localhost' };

describe('serverAddress', () => {
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => void vi.restoreAllMocks());

  it.each([
    'wss://game-ws.example.com',
    'wss://game-ws.example.com/',
    'https://game-ws.example.com',
    'game-ws.example.com',
    ' game-ws.example.com ',
  ])("understands '%s'", (typed) => {
    expect(serverAddress(typed, page)).toBe('wss://game-ws.example.com');
  });

  it.each(['ws://localhost:2567', 'localhost:2567'])('keeps the port of %s', (typed) => {
    expect(serverAddress(typed, localPage)).toBe('ws://localhost:2567');
  });

  it.each([
    'game.example.com',
    'wss://game.example.com',
    'wss://game.example.com:443/',
    'ftp://game-ws.example.com',
    'wss://',
  ])("reports '%s' as a wrong setting", (typed) => {
    expect(() => serverAddress(typed, page)).toThrow(new OnlineError('misconfigured'));
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('GAME_SERVER_URL'));
  });
});
