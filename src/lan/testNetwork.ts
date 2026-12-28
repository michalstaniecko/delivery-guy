import type { LanEvents, LanPlugin, LanTarget } from './lanPlugin';

type Listener = (event: never) => void;

/** For tests: phones in one Wi-Fi network, with the host's one at a known address. */
export class TestNetwork {
  static readonly HOST_ADDRESS = '172.20.10.1';
  private host: TestPhone | undefined;
  private connections = 0;
  private readonly peers = new Map<string, { phone: TestPhone; connection: string }>();
  /** While out of range nothing arrives and nobody is told about it. */
  isInRange = true;

  phone(): TestPhone {
    return new TestPhone(this);
  }

  startHosting(phone: TestPhone | undefined): void {
    this.host = phone;
  }

  connect(guest: TestPhone, target: LanTarget): string {
    const isKnown = 'address' in target && target.address === TestNetwork.HOST_ADDRESS;
    if (!this.host || !isKnown || !this.isInRange) throw new Error('Nobody answers');
    const number = ++this.connections;
    const [there, here] = [`guest-${number}`, `host-${number}`];
    this.peers.set(here, { phone: this.host, connection: there });
    this.peers.set(there, { phone: guest, connection: here });
    this.host.tell('opened', { connection: there });
    return here;
  }

  async send(connection: string, text: string): Promise<void> {
    const peer = this.peers.get(connection);
    if (!peer) throw new Error('Closed');
    if (this.isInRange) peer.phone.tell('message', { connection: peer.connection, text });
  }

  close(connection: string): void {
    const peer = this.peers.get(connection);
    if (!peer) return;
    this.peers.delete(connection);
    if (!this.isInRange) return;
    this.peers.delete(peer.connection);
    peer.phone.tell('closed', { connection: peer.connection });
  }
}

export class TestPhone implements LanPlugin {
  private readonly listeners = new Map<string, Set<Listener>>();
  /** Messages in the order of sending, for tests that look at what goes over the air. */
  readonly sent: string[] = [];

  constructor(private readonly network: TestNetwork) {}

  tell<Name extends keyof LanEvents>(name: Name, event: LanEvents[Name]): void {
    queueMicrotask(() => {
      for (const listener of this.listeners.get(name) ?? []) listener(event as never);
    });
  }

  async host(): Promise<void> {
    this.network.startHosting(this);
  }

  async stopHosting(): Promise<void> {
    this.network.startHosting(undefined);
  }

  async getAddresses(): Promise<{ addresses: string[] }> {
    return { addresses: [TestNetwork.HOST_ADDRESS] };
  }

  async startSearch(): Promise<void> {}
  async stopSearch(): Promise<void> {}

  async connect(target: LanTarget): Promise<{ connection: string }> {
    return { connection: this.network.connect(this, target) };
  }

  async send({ connection, text }: { connection: string; text: string }): Promise<void> {
    this.sent.push(text);
    await this.network.send(connection, text);
  }

  async close({ connection }: { connection: string }): Promise<void> {
    this.network.close(connection);
  }

  async addListener<Name extends keyof LanEvents>(
    name: Name,
    listener: (event: LanEvents[Name]) => void,
  ): Promise<{ remove: () => Promise<void> }> {
    const all = this.listeners.get(name) ?? new Set();
    this.listeners.set(name, all.add(listener as Listener));
    return { remove: async () => void all.delete(listener as Listener) };
  }
}
