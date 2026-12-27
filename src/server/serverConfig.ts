import { parseEmail } from './admin/adminList';
import type { MailConfig } from './admin/mailer';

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
  /** File with the match log and the admins; it has to outlive the container. */
  databaseFile: string;
  /** Email of the first admin of the panel at `/admin`. */
  defaultAdmin: string | undefined;
  mail: MailConfig | undefined;
}

export function readServerConfig(env: NodeJS.ProcessEnv): ServerConfig {
  return {
    port: positiveNumber(env, 'PORT') ?? 2567,
    worldFolder: env['WORLD_FOLDER'] || 'public/assets/world',
    maxRooms: positiveNumber(env, 'MAX_ROOMS') ?? 20,
    joinsPerMinute: positiveNumber(env, 'JOINS_PER_MINUTE') ?? 60,
    matchSeconds: positiveNumber(env, 'MATCH_SECONDS'),
    simulatedLatencyMs: positiveNumber(env, 'SIMULATED_LATENCY_MS') ?? 0,
    databaseFile: env['DATABASE_FILE'] || 'data/delivery-guy.db',
    defaultAdmin: readDefaultAdmin(env),
    mail: readMailConfig(env),
  };
}

function readDefaultAdmin({ ADMIN_EMAIL: text }: NodeJS.ProcessEnv): string | undefined {
  if (!text) return undefined;
  const email = parseEmail(text);
  if (!email) throw new Error(`ADMIN_EMAIL must be an email address, not '${text}'`);
  return email;
}

function readMailConfig({ SMTP_URL, MAIL_FROM }: NodeJS.ProcessEnv): MailConfig | undefined {
  if (!SMTP_URL) return undefined;
  if (!MAIL_FROM)
    throw new Error('SMTP_URL needs MAIL_FROM, the address that the emails come from');
  return { smtpUrl: SMTP_URL, from: MAIL_FROM };
}

function positiveNumber(env: NodeJS.ProcessEnv, name: string): number | undefined {
  const text = env[name];
  if (!text) return undefined;
  const value = Number(text);
  if (!(value > 0)) throw new Error(`${name} must be a number above 0, not '${text}'`);
  return value;
}
