import type { DatabaseSync } from 'node:sqlite';

const LONGEST_EMAIL = 254;

export function parseEmail(text: string): string | undefined {
  const email = text.trim().toLowerCase();
  const isEmail = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/.test(email);
  return isEmail && email.length <= LONGEST_EMAIL ? email : undefined;
}

export class AdminList {
  constructor(private readonly database: DatabaseSync) {}

  emails(): string[] {
    return this.database
      .prepare('SELECT email FROM admins ORDER BY email')
      .all()
      .map(({ email }) => email as string);
  }

  has(email: string): boolean {
    return this.database.prepare('SELECT 1 FROM admins WHERE email = ?').get(email) !== undefined;
  }

  add(email: string): void {
    this.database.prepare('INSERT OR IGNORE INTO admins (email) VALUES (?)').run(email);
  }

  /** Adds each default admin once, so that a restart does not bring back one who was removed. */
  addDefault(email: string): void {
    this.database.exec('BEGIN IMMEDIATE');
    try {
      const { changes } = this.database
        .prepare('INSERT OR IGNORE INTO default_admins (email) VALUES (?)')
        .run(email);
      if (changes > 0) this.add(email);
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  /** Also logs the admin out. The last one stays, as nobody could log in any more. */
  remove(email: string): boolean {
    const { changes } = this.database
      .prepare('DELETE FROM admins WHERE email = ? AND (SELECT count(*) FROM admins) > 1')
      .run(email);
    return changes > 0;
  }
}
