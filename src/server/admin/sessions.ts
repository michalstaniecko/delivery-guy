import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

export const SESSION_SECONDS = 7 * 24 * 60 * 60;

/** Logged in browsers. Only a hash is stored, so a copy of the database lets nobody in. */
export class Sessions {
  constructor(
    private readonly database: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  open(email: string): string {
    const token = randomBytes(32).toString('base64url');
    this.database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(this.now());
    this.database
      .prepare('INSERT INTO sessions (token_hash, email, expires_at) VALUES (?, ?, ?)')
      .run(hashOf(token), email, this.now() + SESSION_SECONDS * 1000);
    return token;
  }

  emailOf(token: string): string | undefined {
    const session = this.database
      .prepare('SELECT email FROM sessions WHERE token_hash = ? AND expires_at > ?')
      .get(hashOf(token), this.now());
    return session?.['email'] as string | undefined;
  }

  close(token: string): void {
    this.database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashOf(token));
  }
}

function hashOf(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
