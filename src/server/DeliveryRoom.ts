import { CloseCode, matchMaker, Room, ServerError, type Client } from '@colyseus/core';
import { HANDS_OFF } from '../core/car/input';
import { DEFAULT_VEHICLE } from '../core/car/vehicles';
import {
  createMatch,
  stepMatch,
  withoutPlayer,
  withPlayer,
  type Match,
  type NewPlayer,
} from '../core/match/match';
import { encodeInput } from '../core/netplay/inputCodec';
import { InputQueue } from '../core/netplay/inputQueue';
import { NET_RULES, TICK_SECONDS } from '../core/netplay/netRules';
import { randomRoomCode } from '../core/netplay/roomCode';
import { REFUSALS } from '../net/protocol';
import { PlayerState, RoomState } from '../net/roomState';
import type { OnlineMap } from './levels';
import type { MatchLog, MatchRecord } from './matchLog';
import { clearMatch, publishMatch } from './publishMatch';
import {
  fieldOf,
  readInputFrame,
  readMode,
  readName,
  readVehicle,
  requireCurrentVersion,
} from './requests';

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

/** One group of friends: a lobby where they choose cars, and the matches that they play. */
export class DeliveryRoom extends Room<{ state: RoomState }> {
  override state = new RoomState();
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND;
  private setup!: RoomSetup;
  private map!: OnlineMap;
  private match: Match | undefined;
  private matchRecord: MatchRecord | undefined;
  private isClosing = false;
  private readonly inputQueues = new Map<string, InputQueue>();

  override async onCreate(options: RoomSetup & { mapId?: unknown; mode?: unknown }): Promise<void> {
    requireCurrentVersion(options);
    this.setup = options;
    const { mapId } = options;
    const map = typeof mapId === 'string' ? options.maps.get(mapId) : undefined;
    const mode = readMode(options.mode);
    if (typeof mapId !== 'string' || !map || !mode) {
      throw new ServerError(REFUSALS.invalidRequest, 'Unknown map or mode');
    }
    if (matchMaker.stats.local.roomCount >= options.maxRooms) {
      throw new ServerError(REFUSALS.tooManyRooms, 'The server is full');
    }
    this.map = map;
    this.maxClients = map.maxPlayers;
    this.state.mapId = mapId;
    this.state.mode = mode;
    this.state.maxPlayers = map.maxPlayers;
    this.roomId = await findUnusedCode();
    await this.setPrivate();
    this.listenToPlayers();
    this.setFixedTimestep(() => this.step(), NET_RULES.tickRate);
    // Each step sends its own updates. Switched off any earlier, Colyseus starts another timer,
    // which takes away the time meant for the steps.
    this.patchRate = null;
  }

  override onJoin(client: Client, options: unknown): void {
    requireCurrentVersion(options);
    const player = new PlayerState();
    player.name = readName(options) || this.unusedName();
    player.vehicle = readVehicle(fieldOf(options, 'vehicle')) ?? DEFAULT_VEHICLE;
    const id = client.sessionId;
    this.inputQueues.set(id, new InputQueue());
    this.state.players.set(id, player);
    if (!this.state.hostId) this.state.hostId = id;
    if (this.match && this.match.phase !== 'finished') {
      this.matchRecord?.countPlayers(this.state.players.size);
      this.match = withPlayer(this.match, this.toNewPlayer(id));
      this.publish();
    }
  }

  override onDrop(client: Client): void {
    this.state.players.get(client.sessionId)!.isConnected = false;
    this.inputQueues.get(client.sessionId)?.clear();
    // Not awaited, or Colyseus would log an error for everyone who does not come back.
    void this.allowReconnection(client, NET_RULES.reconnectSeconds);
  }

  override onReconnect(client: Client): void {
    this.state.players.get(client.sessionId)!.isConnected = true;
  }

  override onLeave(client: Client): void {
    const id = client.sessionId;
    this.state.players.delete(id);
    this.inputQueues.delete(id);
    if (this.match) this.match = withoutPlayer(this.match, id);
    if (this.state.hostId === id) this.state.hostId = [...this.state.players.keys()][0] ?? '';
  }

  override async onDispose(): Promise<void> {
    if (this.isPlaying) this.matchRecord?.end('abandoned');
    await this.matchRecord?.settled();
  }

  /** Lets a match in progress finish when a new version replaces this server. */
  override onBeforeShutdown(): void {
    this.isClosing = true;
    if (!this.isPlaying) this.closeSoon();
  }

  private get isPlaying(): boolean {
    return this.match !== undefined && this.match.phase !== 'finished';
  }

  private listenToPlayers(): void {
    this.onMessage('input', (client, message: unknown) => {
      const frame = readInputFrame(message);
      if (frame) this.inputQueues.get(client.sessionId)?.add(frame);
    });
    this.onMessage('vehicle', (client, message: unknown) => {
      const vehicle = readVehicle(message);
      if (vehicle && !this.match) this.state.players.get(client.sessionId)!.vehicle = vehicle;
    });
    this.onMessage('mode', (client, message: unknown) => {
      const mode = readMode(message);
      if (mode && !this.match && this.isHost(client)) this.state.mode = mode;
    });
    this.onMessage('start', (client) => {
      if (!this.isPlaying && !this.isClosing && this.isHost(client)) this.startMatch();
    });
    this.onMessage('lobby', (client) => {
      if (this.match && !this.isPlaying && this.isHost(client)) this.openLobby();
    });
    // Unknown messages come from a newer game or a prankster, and neither may close the room.
    this.onMessage('*', () => {});
  }

  private isHost(client: Client): boolean {
    return client.sessionId === this.state.hostId;
  }

  private startMatch(): void {
    clearMatch(this.state);
    this.state.round++;
    const ids = [...this.state.players.keys()];
    this.match = createMatch(
      this.map.level,
      ids.map((id) => this.toNewPlayer(id)),
      { mode: readMode(this.state.mode)!, durationSeconds: this.setup.matchSeconds },
      Math.random,
    );
    this.matchRecord = this.setup.matchLog.start({
      mapId: this.state.mapId,
      mode: this.match.mode,
      players: ids.length,
      seconds: this.match.secondsUntilStart + this.match.secondsLeft,
    });
    this.publish();
  }

  private openLobby(): void {
    this.match = undefined;
    clearMatch(this.state);
    this.state.phase = 'lobby';
    this.broadcastPatch();
  }

  private step(): void {
    this.state.tick++;
    if (this.match) this.stepMatch(this.match);
    if (this.state.tick % NET_RULES.ticksPerUpdate === 0) this.publish();
  }

  private stepMatch(match: Match): void {
    const heldInputs = new Map([...this.inputQueues].map(([id, queue]) => [id, queue.next()]));
    this.match = stepMatch(
      match,
      (id) => heldInputs.get(id) ?? HANDS_OFF,
      TICK_SECONDS,
      Math.random,
    );
    const hasFinished = match.phase === 'driving' && this.match.phase === 'finished';
    if (hasFinished) this.matchRecord?.end('finished');
    if (hasFinished && this.isClosing) this.closeSoon();
  }

  private publish(): void {
    if (this.match) publishMatch(this.match, this.state);
    for (const [id, queue] of this.inputQueues) {
      const player = this.state.players.get(id)!;
      player.ackSeq = queue.ackSeq;
      player.heldInput = encodeInput(queue.held);
    }
    this.broadcastPatch();
  }

  private closeSoon(): void {
    this.clock.setTimeout(
      () => void this.disconnect(CloseCode.SERVER_SHUTDOWN),
      CLOSING_SECONDS * 1000,
    );
  }

  private toNewPlayer(id: string): NewPlayer {
    return { id, vehicle: readVehicle(this.state.players.get(id)!.vehicle)! };
  }

  private unusedName(): string {
    const taken = new Set([...this.state.players.values()].map(({ name }) => name));
    let number = 1;
    while (taken.has(`Kurier ${number}`)) number++;
    return `Kurier ${number}`;
  }
}

async function findUnusedCode(): Promise<string> {
  for (;;) {
    const code = randomRoomCode(Math.random);
    if ((await matchMaker.query({ roomId: code })).length === 0) return code;
  }
}
