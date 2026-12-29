import { HANDS_OFF } from '../core/car/input';
import { DEFAULT_VEHICLE } from '../core/car/vehicles';
import type { Level } from '../core/map/level';
import { freeColourNumber } from '../core/crew/crew';
import {
  claimOrder,
  createMatch,
  stepMatch,
  withoutPlayer,
  withPlayer,
  type Match,
  type NewPlayer,
} from '../core/match/match';
import type { MatchMode } from '../core/match/matchModes';
import { encodeInput } from '../core/netplay/inputCodec';
import { InputQueue } from '../core/netplay/inputQueue';
import { NET_RULES, TICK_SECONDS } from '../core/netplay/netRules';
import type { MatchRecord, NewMatch } from './matchRecord';
import { clearMatch, publishMatch } from './publishMatch';
import { fieldOf, readClaim, readInputFrame, readMode, readName, readVehicle } from './requests';
import { PlayerState, type RoomState } from './roomState';

export interface MatchRoomSetup {
  mapId: string;
  mode: MatchMode;
  level: Level;
  maxPlayers: number;
  /** Instead of the time that the map gives. */
  matchSeconds: number | undefined;
  startRecord(match: NewMatch): MatchRecord;
  /** Sends to all players what has changed in the state. */
  broadcast(): void;
}

/**
 * The rules of one room: a lobby where friends choose cars, and the matches that they play. Runs
 * wherever the city is simulated, on the game server or on the phone of the host.
 */
export class MatchRoom {
  private match: Match | undefined;
  private matchRecord: MatchRecord | undefined;
  private readonly inputQueues = new Map<string, InputQueue>();

  constructor(
    readonly state: RoomState,
    private readonly setup: MatchRoomSetup,
  ) {
    state.mapId = setup.mapId;
    state.mode = setup.mode;
    state.maxPlayers = setup.maxPlayers;
  }

  get isPlaying(): boolean {
    return this.match !== undefined && this.match.phase !== 'finished';
  }

  join(id: string, options: unknown): void {
    const player = new PlayerState();
    player.name = readName(options) || this.unusedName();
    player.vehicle = readVehicle(fieldOf(options, 'vehicle')) ?? DEFAULT_VEHICLE;
    player.colourNumber = freeColourNumber(
      [...this.state.players.values()].map(({ colourNumber }) => colourNumber),
    );
    this.inputQueues.set(id, new InputQueue());
    this.state.players.set(id, player);
    if (!this.state.hostId) this.state.hostId = id;
    if (this.match && this.isPlaying) {
      this.matchRecord?.countPlayers(this.state.players.size);
      this.match = withPlayer(this.match, this.toNewPlayer(id));
      this.publish();
    }
  }

  /** The player lost the connection, but may still come back. */
  drop(id: string): void {
    this.state.players.get(id)!.isConnected = false;
    this.inputQueues.get(id)?.clear();
    if (this.match) this.match = claimOrder(this.match, id, undefined);
  }

  reconnect(id: string): void {
    this.state.players.get(id)!.isConnected = true;
  }

  /** Lets someone who is there start the match when the host has been away for long. */
  replaceAbsentHost(): void {
    const { players, hostId } = this.state;
    if (players.get(hostId)?.isConnected) return;
    this.state.hostId = this.findPresentPlayer() ?? hostId;
  }

  leave(id: string): void {
    this.state.players.delete(id);
    this.inputQueues.delete(id);
    if (this.match) this.match = withoutPlayer(this.match, id);
    if (this.state.hostId !== id) return;
    const [firstPlayer = ''] = this.state.players.keys();
    this.state.hostId = this.findPresentPlayer() ?? firstPlayer;
  }

  /** Unknown messages come from a newer game or a prankster, and neither may close the room. */
  receive(id: string, type: unknown, message: unknown): void {
    switch (type) {
      case 'input': {
        const frame = readInputFrame(message);
        if (frame) this.inputQueues.get(id)?.add(frame);
        return;
      }
      case 'vehicle': {
        const vehicle = readVehicle(message);
        if (vehicle && !this.match) this.state.players.get(id)!.vehicle = vehicle;
        return;
      }
      case 'claim': {
        const orderId = readClaim(message);
        if (this.match && orderId !== undefined) {
          this.match = claimOrder(this.match, id, orderId ?? undefined);
        }
        return;
      }
      case 'mode': {
        const mode = readMode(message);
        if (mode && !this.match && this.isHost(id)) this.state.mode = mode;
        return;
      }
      case 'start':
        if (!this.isPlaying && this.isHost(id)) this.startMatch();
        return;
      case 'lobby':
        if (this.match && !this.isPlaying && this.isHost(id)) this.openLobby();
    }
  }

  /** Call `NET_RULES.tickRate` times a second. */
  step(): void {
    this.state.tick++;
    if (this.match) this.stepMatch(this.match);
    if (this.state.tick % NET_RULES.ticksPerUpdate === 0) this.publish();
  }

  async close(): Promise<void> {
    if (this.isPlaying) this.matchRecord?.end('abandoned');
    await this.matchRecord?.settled();
  }

  private findPresentPlayer(): string | undefined {
    return [...this.state.players].find(([, { isConnected }]) => isConnected)?.[0];
  }

  private isHost(id: string): boolean {
    return id === this.state.hostId;
  }

  private startMatch(): void {
    clearMatch(this.state);
    this.state.round++;
    const ids = [...this.state.players.keys()];
    this.match = createMatch(
      this.setup.level,
      ids.map((id) => this.toNewPlayer(id)),
      { mode: readMode(this.state.mode)!, durationSeconds: this.setup.matchSeconds },
      Math.random,
    );
    this.matchRecord = this.setup.startRecord({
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
    this.setup.broadcast();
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
  }

  private publish(): void {
    if (this.match) publishMatch(this.match, this.state);
    for (const [id, queue] of this.inputQueues) {
      const player = this.state.players.get(id)!;
      player.ackSeq = queue.ackSeq;
      player.heldInput = encodeInput(queue.held);
    }
    this.setup.broadcast();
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
