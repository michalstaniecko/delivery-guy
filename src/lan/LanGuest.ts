import type { PluginListenerHandle } from '@capacitor/core';
import { Decoder } from '@colyseus/schema';
import { NET_RULES } from '../core/netplay/netRules';
import type { JoinOptions } from '../net/protocol';
import { RoomState } from '../net/roomState';
import { OnlineError } from '../online/onlineError';
import type { LanPlugin, LanTarget } from './lanPlugin';
import { LanRoom } from './LanRoom';
import {
  decodeBytes,
  LAN_RULES,
  readMessage,
  type GuestMessage,
  type HostMessage,
} from './messages';

interface Welcome {
  resolve(): void;
  reject(error: OnlineError): void;
}

/** A room on the phone of a friend, reached over Wi-Fi. */
export class LanGuest extends LanRoom {
  readonly connection = { isOpen: false };
  private decoder = new Decoder(new RoomState());
  private id = '';
  private token: string | undefined;
  private link: string | undefined;
  private welcome: Welcome | undefined;
  /** Messages can overtake the answer to `connect`, which tells whose they are. */
  private early: { connection: string; text: string }[] = [];
  private hasLeft = false;
  private heardAt = 0;
  private readonly subscriptions: Promise<PluginListenerHandle>[];
  private pulse: ReturnType<typeof setInterval> | undefined;

  private constructor(
    private readonly plugin: LanPlugin,
    private readonly target: LanTarget,
    private readonly player: JoinOptions,
  ) {
    super();
    this.subscriptions = [
      plugin.addListener('message', ({ connection, text }) => {
        if (connection === this.link) this.hear(text);
        else if (!this.link) this.early.push({ connection, text });
      }),
      plugin.addListener('closed', ({ connection }) => {
        if (connection === this.link) this.lose();
      }),
    ];
  }

  static async join(plugin: LanPlugin, target: LanTarget, player: JoinOptions): Promise<LanGuest> {
    const guest = new LanGuest(plugin, target, player);
    try {
      await Promise.all(guest.subscriptions);
      await guest.enter();
    } catch (error) {
      guest.finish();
      throw error instanceof OnlineError ? error : new OnlineError('hostUnreachable');
    }
    guest.pulse = setInterval(() => guest.keepInTouch(), LAN_RULES.pingSeconds * 1000);
    return guest;
  }

  get state(): RoomState {
    return this.decoder.state;
  }

  get sessionId(): string {
    return this.id;
  }

  send(about: string, message: unknown): void {
    this.tell({ type: 'tell', about, message });
  }

  async leave(): Promise<void> {
    if (this.hasLeft) return;
    this.tell({ type: 'bye' });
    this.finish();
    this.left.tell();
  }

  private async enter(): Promise<void> {
    this.early = [];
    const { connection } = await this.plugin.connect(this.target);
    this.link = connection;
    try {
      await new Promise<void>((resolve, reject) => {
        this.welcome = { resolve, reject };
        setTimeout(
          () => reject(new OnlineError('hostUnreachable')),
          LAN_RULES.silenceSeconds * 1000,
        );
        this.tell({ type: 'hello', player: this.player, token: this.token });
        for (const { connection: from, text } of this.early.splice(0)) {
          if (from === connection) this.hear(text);
        }
      });
    } catch (error) {
      this.hangUp();
      throw error;
    } finally {
      this.welcome = undefined;
    }
  }

  private hear(text: string): void {
    this.heardAt = performance.now();
    const message = readMessage<HostMessage>(text);
    switch (message?.type) {
      case 'welcome':
        this.id = message.id;
        this.token = message.token;
        this.decoder = new Decoder(new RoomState());
        this.decoder.decode(decodeBytes(message.state));
        this.connection.isOpen = true;
        this.welcome?.resolve();
        return;
      case 'refused':
        this.welcome?.reject(new OnlineError(message.problem));
        return;
      case 'patch':
        if (!this.connection.isOpen) return;
        this.decoder.decode(decodeBytes(message.patch));
        this.stateChanged.tell(this.state);
        return;
      case 'bye':
        this.finish();
        this.left.tell();
    }
  }

  private keepInTouch(): void {
    if (!this.connection.isOpen) return;
    if (performance.now() - this.heardAt > LAN_RULES.silenceSeconds * 1000) this.lose();
    else this.tell({ type: 'ping' });
  }

  private lose(): void {
    this.welcome?.reject(new OnlineError('hostUnreachable'));
    if (!this.connection.isOpen) return;
    this.hangUp();
    this.dropped.tell();
    void this.comeBack();
  }

  private async comeBack(): Promise<void> {
    const giveUpAt = performance.now() + NET_RULES.reconnectSeconds * 1000;
    while (!this.hasLeft && performance.now() < giveUpAt) {
      try {
        await this.enter();
        if (this.hasLeft) return this.hangUp();
        this.reconnected.tell();
        this.stateChanged.tell(this.state);
        return;
      } catch (error) {
        if (error instanceof OnlineError && error.problem === 'seatGone') break;
        await new Promise((resolve) => setTimeout(resolve, LAN_RULES.retrySeconds * 1000));
      }
    }
    if (this.hasLeft) return;
    this.finish();
    this.left.tell();
  }

  private finish(): void {
    this.hasLeft = true;
    clearInterval(this.pulse);
    for (const subscription of this.subscriptions) void subscription.then((it) => it.remove());
    this.hangUp();
  }

  private hangUp(): void {
    this.connection.isOpen = false;
    if (this.link) this.plugin.close({ connection: this.link }).catch(() => {});
    this.link = undefined;
  }

  private tell(message: GuestMessage): void {
    if (!this.link) return;
    // A connection that broke is noticed when it closes.
    this.plugin.send({ connection: this.link, text: JSON.stringify(message) }).catch(() => {});
  }
}
