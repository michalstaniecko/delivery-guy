import { CloseCode, matchMaker, Room, ServerError, type Client } from '@colyseus/core';
import { NET_RULES } from '../core/netplay/netRules';
import { randomRoomCode } from '../core/netplay/roomCode';
import { MatchRoom } from '../net/MatchRoom';
import { REFUSALS } from '../net/protocol';
import { readMode } from '../net/requests';
import { RoomState } from '../net/roomState';
import type { OnlineMap } from './levels';
import type { MatchLog } from './matchLog';
import { requireCurrentVersion } from './requests';

export interface RoomSetup {
  maps: ReadonlyMap<string, OnlineMap>;
  maxRooms: number;
  matchSeconds: number | undefined;
  matchLog: MatchLog;
}

/** An honest browser sends 30 inputs a second, and more only for a moment after a hiccup. */
const MAX_MESSAGES_PER_SECOND = 150;
/** Time to read the result before a server that is being replaced closes the room. */
const CLOSING_SECONDS = 15;

/** One group of friends who meet over the internet. */
export class DeliveryRoom extends Room<{ state: RoomState }> {
  override state = new RoomState();
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND;
  private room!: MatchRoom;
  private isClosing = false;
  /** Kept for players who lost the connection in the lobby, some of whom may be back already. */
  private lobbySeats: ReturnType<DeliveryRoom['allowReconnection']>[] = [];

  override async onCreate({
    maps,
    maxRooms,
    matchSeconds,
    matchLog,
    ...request
  }: RoomSetup & { mapId?: unknown; mode?: unknown }): Promise<void> {
    requireCurrentVersion(request);
    const { mapId } = request;
    const map = typeof mapId === 'string' ? maps.get(mapId) : undefined;
    const mode = readMode(request.mode);
    if (typeof mapId !== 'string' || !map || !mode) {
      throw new ServerError(REFUSALS.invalidRequest, 'Unknown map or mode');
    }
    if (matchMaker.stats.local.roomCount >= maxRooms) {
      throw new ServerError(REFUSALS.tooManyRooms, 'The server is full');
    }
    this.maxClients = map.maxPlayers;
    this.room = new MatchRoom(this.state, {
      mapId,
      mode,
      level: map.level,
      maxPlayers: map.maxPlayers,
      matchSeconds,
      startRecord: (match) => matchLog.start(match),
      broadcast: () => this.broadcastPatch(),
    });
    this.roomId = await findUnusedCode();
    await this.setPrivate();
    this.onMessage('*', (client, type, message: unknown) => {
      if (type === 'start' && this.isClosing) return;
      const wasInLobby = this.state.phase === 'lobby';
      this.room.receive(client.sessionId, type, message);
      if (wasInLobby && this.state.phase !== 'lobby') this.shortenLobbySeats();
    });
    this.setFixedTimestep(() => this.step(), NET_RULES.tickRate);
    // Each step sends its own updates. Switched off any earlier, Colyseus starts another timer,
    // which takes away the time meant for the steps.
    this.patchRate = null;
  }

  override onJoin(client: Client, options: unknown): void {
    requireCurrentVersion(options);
    this.room.join(client.sessionId, options);
  }

  override onDrop(client: Client): void {
    this.room.drop(client.sessionId);
    const isInLobby = this.state.phase === 'lobby';
    const seconds = isInLobby ? NET_RULES.lobbyReconnectSeconds : NET_RULES.reconnectSeconds;
    // Not awaited, or Colyseus would log an error for everyone who does not come back.
    const seat = this.allowReconnection(client, seconds);
    if (!isInLobby) return;
    this.lobbySeats.push(seat);
    this.afterReconnectTime(() => this.room.replaceAbsentHost());
  }

  override onReconnect(client: Client): void {
    this.room.reconnect(client.sessionId);
  }

  override onLeave(client: Client): void {
    this.room.leave(client.sessionId);
  }

  override async onDispose(): Promise<void> {
    // Missing when the room was refused.
    await this.room?.close();
  }

  /** Lets a match in progress finish when a new version replaces this server. */
  override onBeforeShutdown(): void {
    this.isClosing = true;
    if (!this.room.isPlaying) this.closeSoon();
  }

  private step(): void {
    const wasPlaying = this.room.isPlaying;
    this.room.step();
    if (this.isClosing && wasPlaying && !this.room.isPlaying) this.closeSoon();
  }

  /** In a match the car of a missing player does not wait as long as they may be away in the lobby. */
  private shortenLobbySeats(): void {
    const seats = this.lobbySeats.splice(0);
    // Changes nothing for those who are back.
    this.afterReconnectTime(() => seats.forEach((seat) => seat.reject(false)));
  }

  private afterReconnectTime(action: () => void): void {
    this.clock.setTimeout(action, NET_RULES.reconnectSeconds * 1000);
  }

  private closeSoon(): void {
    this.clock.setTimeout(
      () => void this.disconnect(CloseCode.SERVER_SHUTDOWN),
      CLOSING_SECONDS * 1000,
    );
  }
}

async function findUnusedCode(): Promise<string> {
  for (;;) {
    const code = randomRoomCode(Math.random);
    if ((await matchMaker.query({ roomId: code })).length === 0) return code;
  }
}
