import type { Database } from '../database';

const LONGEST_EMAIL = 254;

export function parseEmail(text: string): string | undefined {
  const email = text.trim().toLowerCase();
  const isEmail = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/.test(email);
  return isEmail && email.length <= LONGEST_EMAIL ? email : undefined;
}

export class AdminList {
  constructor(private readonly database: Database) {}

  async emails(): Promise<string[]> {
    const admins = await this.database.query<{ email: string }>(
      'SELECT email FROM admins ORDER BY email',
    );
    return admins.map(({ email }) => email);
  }

  async has(email: string): Promise<boolean> {
    const found = await this.database.query('SELECT 1 FROM admins WHERE email = $1', [email]);
    return found.length > 0;
  }

  async add(email: string): Promise<void> {
    await this.database.query('INSERT INTO admins (email) VALUES ($1) ON CONFLICT DO NOTHING', [
      email,
    ]);
  }

  /** Adds each default admin once, so that a restart does not bring back one who was removed. */
  async addDefault(email: string): Promise<void> {
    await this.database.query(
      `WITH added AS (
        INSERT INTO default_admins (email) VALUES ($1) ON CONFLICT DO NOTHING RETURNING email
      )
      INSERT INTO admins (email) SELECT email FROM added ON CONFLICT DO NOTHING`,
      [email],
    );
  }

  /**
   * Also logs the admin out. The last one stays, as nobody could log in any more; the locks keep
   * two admins from removing each other at the same moment.
   */
  async remove(email: string): Promise<void> {
    await this.database.query(
      `WITH locked AS (SELECT email FROM admins ORDER BY email FOR UPDATE)
      DELETE FROM admins WHERE email = $1 AND (SELECT count(*) FROM locked) > 1`,
      [email],
    );
  }
}
