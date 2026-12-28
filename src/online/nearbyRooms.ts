import type { Level } from '../core/map/level';
import type { MatchMode } from '../core/match/matchModes';
import { LanGuest } from '../lan/LanGuest';
import { LanHost } from '../lan/LanHost';
import { findLanPlugin, type LanPlugin, type LanTarget, type NearbyGame } from '../lan/lanPlugin';
import { PROTOCOL_VERSION, type JoinOptions } from '../net/protocol';
import type { GameRoom } from './gameRoom';
import { OnlineError } from './onlineError';

type NewPlayer = Omit<JoinOptions, 'protocolVersion'>;

export interface NearbyRoomSetup {
  mapId: string;
  level: Level;
  maxPlayers: number;
  mode: MatchMode;
}

const identify = (player: NewPlayer): JoinOptions => ({
  ...player,
  protocolVersion: PROTOCOL_VERSION,
});

function requirePlugin(): LanPlugin {
  const plugin = findLanPlugin();
  if (!plugin) throw new OnlineError('unavailable');
  return plugin;
}

/** Makes this phone the server of the room. */
export async function hostNearby(setup: NearbyRoomSetup, player: NewPlayer): Promise<GameRoom> {
  try {
    return await LanHost.open(requirePlugin(), setup, identify(player));
  } catch (error) {
    console.error(error);
    throw error instanceof OnlineError ? error : new OnlineError('cannotHost');
  }
}

export const joinNearby = async (target: LanTarget, player: NewPlayer): Promise<GameRoom> =>
  LanGuest.join(requirePlugin(), target, identify(player));

/** Calls back with the games around whenever they change; returns how to stop looking. */
export function watchNearbyGames(onChange: (games: readonly NearbyGame[]) => void): () => void {
  const plugin = findLanPlugin();
  if (!plugin) return () => {};
  const subscription = plugin.addListener('games', ({ games }) => onChange(games));
  // Without the search the address of the host still works.
  void subscription.then(() => plugin.startSearch()).catch(console.warn);
  return () => {
    void subscription.then((it) => it.remove());
    plugin.stopSearch().catch(console.warn);
  };
}

/** This phone's addresses, which guests can type in when they do not see the game. */
export async function myAddresses(): Promise<readonly string[]> {
  try {
    return (await requirePlugin().getAddresses()).addresses;
  } catch (error) {
    console.warn(error);
    return [];
  }
}
