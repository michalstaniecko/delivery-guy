import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** A game that someone nearby is hosting. */
export interface NearbyGame {
  /** Name under which the phone of its host announces it. */
  id: string;
  name: string;
}

/** Where to connect: a game found nearby, or the address that its host's phone shows. */
export type LanTarget = { game: string } | { address: string };

export interface LanEvents {
  /** A guest has reached this phone. */
  opened: { connection: string };
  message: { connection: string; text: string };
  closed: { connection: string };
  games: { games: NearbyGame[] };
}

/**
 * Connects phones in one Wi-Fi network without the internet. Browsers cannot accept connections,
 * so the app does it: `LanPlugin.swift` on iOS and `LanPlugin.java` on Android.
 */
export interface LanPlugin {
  /** Accepts guests, also after the app comes back from the background. */
  host(options: { name: string }): Promise<void>;
  stopHosting(): Promise<void>;
  /** This phone's addresses in Wi-Fi networks, its own hotspot included. */
  getAddresses(): Promise<{ addresses: string[] }>;
  startSearch(): Promise<void>;
  stopSearch(): Promise<void>;
  connect(target: LanTarget): Promise<{ connection: string }>;
  send(options: { connection: string; text: string }): Promise<void>;
  close(options: { connection: string }): Promise<void>;
  addListener<Name extends keyof LanEvents>(
    name: Name,
    listener: (event: LanEvents[Name]) => void,
  ): Promise<PluginListenerHandle>;
}

declare global {
  interface Window {
    /** Set by Playwright to connect two pages, as no browser can host a game. */
    __DG_LAN_PLUGIN__?: LanPlugin;
  }
}

const native = registerPlugin<LanPlugin>('Lan');

/** Undefined in a browser. */
export function findLanPlugin(): LanPlugin | undefined {
  return Capacitor.isNativePlatform() ? native : globalThis.window?.__DG_LAN_PLUGIN__;
}

export const isInApp = (): boolean => findLanPlugin() !== undefined;
