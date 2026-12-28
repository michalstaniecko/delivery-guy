import type { PluginListenerHandle } from '@capacitor/core';
import { Encoder } from '@colyseus/schema';
import type { Level } from '../core/map/level';
import type { MatchMode } from '../core/match/matchModes';
import { NET_RULES, TICK_SECONDS } from '../core/netplay/netRules';
import { MatchRoom } from '../net/MatchRoom';
import { NO_RECORD } from '../net/matchRecord';
import type { JoinOptions } from '../net/protocol';
import { isCurrentVersion } from '../net/requests';
import { RoomState } from '../net/roomState';
import type { LanPlugin } from './lanPlugin';
import { LanRoom } from './LanRoom';
import {
  encodeBytes,
  LAN_RULES,
  readMessage,
  type GuestMessage,
  type HostMessage,
} from './messages';

export interface HostedGame {
  mapId: string;
  level: Level;
  maxPlayers: number;
  mode: MatchMode;
  /** Instead of the time that the map gives. */
  matchSeconds?: number;
}

/** A guest's place in the room, kept for a while after the connection breaks. */
interface Seat {
  id: string;
  token: string;
  /** Undefined while the guest is away. */
  connection: string | undefined;
  /** When the guest was last heard, or went away. */
  since: number;
}

const HOST_ID = 'host';
/** More often than the steps, so that each comes close to its time. */
const CLOCK_MS = (TICK_SECONDS * 1000) / 3;
/** After a longer pause, e.g. in the background, the city does not make up for lost time. */
const MAX_STEPS_AT_ONCE = 5;

/** Does on the phone of the host what the game server does on the internet. */
export class LanHost extends LanRoom {
  readonly state = new RoomState();
  readonly sessionId = HOST_ID;
  readonly connection = { isOpen: true };
  private readonly encoder = new Encoder(this.state);
  private readonly room: MatchRoom;
  private readonly seats = new Map<string, Seat>();
  private readonly subscriptions: Promise<PluginListenerHandle>[];
  private readonly clock: ReturnType<typeof setInterval>;
  private lastClockAt = performance.now();
  private secondsDue = 0;

  private constructor(
    private readonly plugin: LanPlugin,
    game: HostedGame,
    player: JoinOptions,
  ) {
    super();
    this.room = new MatchRoom(this.state, {
      ...game,
      matchSeconds: game.matchSeconds,
      startRecord: () => NO_RECORD,
      broadcast: () => this.broadcast(),
    });
    this.room.join(HOST_ID, player);
    this.subscriptions = [
      plugin.addListener('message', ({ connection, text }) => this.hear(connection, text)),
      plugin.addListener('closed', ({ connection }) => this.lose(this.seatOf(connection))),
    ];
    this.clock = setInterval(() => this.run(), CLOCK_MS);
  }

  static async open(plugin: LanPlugin, game: HostedGame, player: JoinOptions): Promise<LanHost> {
    const host = new LanHost(plugin, game, player);
    try {
      await Promise.all(host.subscriptions);
      await plugin.host({ name: host.state.players.get(HOST_ID)!.name });
      return host;
    } catch (error) {
      await host.close();
      throw error;
    }
  }

  send(type: string, message: unknown): void {
    this.room.receive(HOST_ID, type, message);
  }

  async leave(): Promise<void> {
    if (!this.connection.isOpen) return;
    const connections = [...this.seats.values()].flatMap(({ connection }) => connection ?? []);
    // Closed only after the guests know, or they would wait for this phone to come back.
    await Promise.all(connections.map((connection) => this.tell(connection, { type: 'bye' })));
    await Promise.all(connections.map((connection) => this.plugin.close({ connection })));
    await this.close();
    this.left.tell();
  }

  private async close(): Promise<void> {
    this.connection.isOpen = false;
    clearInterval(this.clock);
    for (const subscription of this.subscriptions) void subscription.then((it) => it.remove());
    await this.plugin.stopHosting();
  }

  private run(): void {
    const now = performance.now();
    this.secondsDue = Math.min(
      this.secondsDue + (now - this.lastClockAt) / 1000,
      MAX_STEPS_AT_ONCE * TICK_SECONDS,
    );
    this.lastClockAt = now;
    while (this.secondsDue >= TICK_SECONDS) {
      this.secondsDue -= TICK_SECONDS;
      this.room.step();
    }
    for (const seat of [...this.seats.values()]) this.checkOn(seat, (now - seat.since) / 1000);
  }

  private checkOn(seat: Seat, seconds: number): void {
    if (seat.connection) {
      if (seconds > LAN_RULES.silenceSeconds) this.lose(seat);
    } else if (seconds > NET_RULES.reconnectSeconds) {
      this.seats.delete(seat.id);
      this.room.leave(seat.id);
    }
  }

  private broadcast(): void {
    const isAnyoneHere = [...this.seats.values()].some(({ connection }) => connection);
    if (isAnyoneHere && this.encoder.hasChanges) {
      const patch = encodeBytes(this.encoder.encode());
      for (const { connection } of this.seats.values()) {
        if (connection) void this.tell(connection, { type: 'patch', patch });
      }
    }
    this.encoder.discardChanges();
    this.stateChanged.tell(this.state);
  }

  private hear(connection: string, text: string): void {
    const message = readMessage<GuestMessage>(text);
    const seat = this.seatOf(connection);
    if (seat) seat.since = performance.now();
    if (message?.type === 'hello' && !seat) this.welcome(connection, message);
    else if (message?.type === 'tell' && seat) {
      this.room.receive(seat.id, message.about, message.message);
    } else if (message?.type === 'bye' && seat) this.sayGoodbye(seat);
  }

  private welcome(connection: string, { player, token }: GuestMessage & { type: 'hello' }): void {
    if (!isCurrentVersion(player)) return this.refuse(connection, 'outdated');
    const seat = token ? this.returnTo(token) : this.takeNewSeat(player);
    if (!seat) return this.refuse(connection, token ? 'seatGone' : 'full');
    // Those who are here already get to know first, as the newcomer starts with the whole state.
    this.broadcast();
    seat.connection = connection;
    seat.since = performance.now();
    const state = encodeBytes(this.encoder.encodeAll());
    void this.tell(connection, { type: 'welcome', id: seat.id, token: seat.token, state });
  }

  private takeNewSeat(player: unknown): Seat | undefined {
    if (this.state.players.size >= this.state.maxPlayers) return undefined;
    const id = crypto.randomUUID();
    const seat = { id, token: crypto.randomUUID(), connection: undefined, since: 0 };
    this.seats.set(id, seat);
    this.room.join(id, player);
    return seat;
  }

  private returnTo(token: string): Seat | undefined {
    const seat = [...this.seats.values()].find((candidate) => candidate.token === token);
    if (!seat) return undefined;
    // The guest may notice first that the old connection is dead.
    if (seat.connection) this.lose(seat);
    this.room.reconnect(seat.id);
    return seat;
  }

  private refuse(
    connection: string,
    problem: Extract<HostMessage, { type: 'refused' }>['problem'],
  ): void {
    void this.tell(connection, { type: 'refused', problem });
  }

  private lose(seat: Seat | undefined): void {
    if (!seat?.connection) return;
    void this.plugin.close({ connection: seat.connection });
    seat.connection = undefined;
    seat.since = performance.now();
    this.room.drop(seat.id);
  }

  private sayGoodbye(seat: Seat): void {
    if (seat.connection) void this.plugin.close({ connection: seat.connection });
    this.seats.delete(seat.id);
    this.room.leave(seat.id);
  }

  private seatOf(connection: string): Seat | undefined {
    return [...this.seats.values()].find((seat) => seat.connection === connection);
  }

  /** A guest who is gone by now is noticed when the connection closes. */
  private async tell(connection: string, message: HostMessage): Promise<void> {
    await this.plugin.send({ connection, text: JSON.stringify(message) }).catch(() => {});
  }
}
