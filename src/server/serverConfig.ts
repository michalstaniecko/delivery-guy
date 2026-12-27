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
  /** PostgreSQL with the match log and the admins, such as `postgres://user:password@host:5432/name`. */
  databaseUrl: string | undefined;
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
    databaseUrl: env['DATABASE_URL'] || undefined,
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

function readMailConfig(env: NodeJS.ProcessEnv): MailConfig | undefined {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASSWORD: pass, MAIL_FROM: from } = env;
  if (!host) return undefined;
  if (!from) throw new Error('SMTP_HOST needs MAIL_FROM, the address that the emails come from');
  if (!user !== !pass) throw new Error('SMTP_USER and SMTP_PASSWORD need each other');
  return {
    host,
    port: positiveNumber(env, 'SMTP_PORT') ?? 587,
    login: user && pass ? { user, pass } : undefined,
    from,
  };
}

function positiveNumber(env: NodeJS.ProcessEnv, name: string): number | undefined {
  const text = env[name];
  if (!text) return undefined;
  const value = Number(text);
  if (!(value > 0)) throw new Error(`${name} must be a number above 0, not '${text}'`);
  return value;
}
