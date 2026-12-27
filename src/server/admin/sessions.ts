import { createHash, randomBytes } from 'node:crypto';
import type { Database } from '../database';

export const SESSION_SECONDS = 7 * 24 * 60 * 60;

/** Logged in browsers. Only a hash is stored, so a copy of the database lets nobody in. */
export class Sessions {
  constructor(private readonly database: Database) {}

  async open(email: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.database.query('DELETE FROM sessions WHERE expires_at <= $1', [new Date()]);
    await this.database.query(
      'INSERT INTO sessions (token_hash, email, expires_at) VALUES ($1, $2, $3)',
      [hashOf(token), email, new Date(Date.now() + SESSION_SECONDS * 1000)],
    );
    return token;
  }

  async emailOf(token: string): Promise<string | undefined> {
    const [session] = await this.database.query<{ email: string }>(
      'SELECT email FROM sessions WHERE token_hash = $1 AND expires_at > $2',
      [hashOf(token), new Date()],
    );
    return session?.email;
  }

  async close(token: string): Promise<void> {
    await this.database.query('DELETE FROM sessions WHERE token_hash = $1', [hashOf(token)]);
  }
}

function hashOf(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
