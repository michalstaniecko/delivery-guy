/** Settings of the server, given as environment variables. */
export interface ServerConfig {
  port: number;
  /** Folder with the maps, the same files that the game downloads. */
  worldFolder: string;
  maxRooms: number;
  /** How many times one address may create or join a room in a minute. */
  joinsPerMinute: number;
  /** Shortens every match, for tests. */
  matchSeconds: number | undefined;
  /** Delay added to every message, to try out a bad connection during development. */
  simulatedLatencyMs: number;
}

export function readServerConfig(env: NodeJS.ProcessEnv): ServerConfig {
  return {
    port: positiveNumber(env, 'PORT') ?? 2567,
    worldFolder: env['WORLD_FOLDER'] || 'public/assets/world',
    maxRooms: positiveNumber(env, 'MAX_ROOMS') ?? 20,
    joinsPerMinute: positiveNumber(env, 'JOINS_PER_MINUTE') ?? 60,
    matchSeconds: positiveNumber(env, 'MATCH_SECONDS'),
    simulatedLatencyMs: positiveNumber(env, 'SIMULATED_LATENCY_MS') ?? 0,
  };
}

function positiveNumber(env: NodeJS.ProcessEnv, name: string): number | undefined {
  const text = env[name];
  if (!text) return undefined;
  const value = Number(text);
  if (!(value > 0)) throw new Error(`${name} must be a number above 0, not '${text}'`);
  return value;
}
