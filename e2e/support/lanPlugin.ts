import type { BrowserContext } from '@playwright/test';

/**
 * Lets pages of one browser reach each other as phones in one Wi-Fi network do, in place of the
 * app's native code. Only one of them may host.
 */
export async function connectPagesAsPhones(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const HOST = 'host';
    type Letter = { to: string; name: string; event: unknown };
    const me = {
      address: crypto.randomUUID() as string,
      gameName: undefined as string | undefined,
    };
    const air = new BroadcastChannel('wifi');
    const listeners = new Map<string, Set<(event: never) => void>>();
    const isSearching = { now: false };
    const tell = (name: string, event: unknown) => {
      for (const listener of listeners.get(name) ?? []) listener(event as never);
    };
    const post = (to: string, name: string, event: unknown) =>
      air.postMessage({ to, name, event } satisfies Letter);
    const announce = () => {
      const games = me.gameName === undefined ? [] : [{ id: HOST, name: me.gameName }];
      post('everyone', 'games', { games });
    };
    // A connection goes by the address of the other end.
    air.onmessage = ({ data }: MessageEvent<Letter>) => {
      if (data.to === 'everyone') {
        if (data.name === 'search' && me.gameName !== undefined) announce();
        if (data.name === 'games' && isSearching.now) tell('games', data.event);
      } else if (data.to === me.address || (data.to === HOST && me.gameName !== undefined)) {
        tell(data.name, data.event);
      }
    };
    const myEnd = () => (me.gameName === undefined ? me.address : HOST);
    window.__DG_LAN_PLUGIN__ = {
      host: async ({ name }) => {
        me.gameName = name;
        announce();
      },
      stopHosting: async () => {
        me.gameName = undefined;
        announce();
      },
      getAddresses: async () => ({ addresses: ['172.20.10.1'] }),
      startSearch: async () => {
        isSearching.now = true;
        post('everyone', 'search', {});
      },
      stopSearch: async () => {
        isSearching.now = false;
      },
      connect: async () => {
        post(HOST, 'opened', { connection: me.address });
        return { connection: HOST };
      },
      send: async ({ connection, text }) =>
        post(connection, 'message', { connection: myEnd(), text }),
      close: async ({ connection }) => post(connection, 'closed', { connection: myEnd() }),
      addListener: async (name, listener) => {
        const all = listeners.get(name) ?? new Set();
        listeners.set(name, all.add(listener as (event: never) => void));
        return { remove: async () => void all.delete(listener as (event: never) => void) };
      },
    };
  });
}
