import { randomBytes, randomInt } from 'node:crypto';

const CODE_DIGITS = 8;
const ATTEMPTS = 5;
export const CODE_MINUTES = 10;

interface Login {
  email: string;
  code: string;
  expiresAt: number;
  attemptsLeft: number;
}

/**
 * Codes that wait to be typed in. Each belongs to the browser that asked for it, so guessing in
 * another one neither uses up its attempts nor gains from its owner's email.
 */
export class LoginCodes {
  private readonly logins = new Map<string, Login>();

  constructor(private readonly now: () => number = Date.now) {}

  create(email: string): { loginId: string; code: string } {
    this.forgetExpired();
    const loginId = randomBytes(32).toString('base64url');
    const code = String(randomInt(10 ** CODE_DIGITS)).padStart(CODE_DIGITS, '0');
    const expiresAt = this.now() + CODE_MINUTES * 60 * 1000;
    this.logins.set(loginId, { email, code, expiresAt, attemptsLeft: ATTEMPTS });
    return { loginId, code };
  }

  /** Gives the email that the code was sent to. A code works only once. */
  redeem(loginId: string, typedCode: string): string | undefined {
    const login = this.logins.get(loginId);
    if (!login || login.expiresAt <= this.now()) return undefined;
    login.attemptsLeft--;
    const isRight = typedCode.replace(/\D/g, '') === login.code;
    if (isRight || login.attemptsLeft === 0) this.logins.delete(loginId);
    return isRight ? login.email : undefined;
  }

  private forgetExpired(): void {
    for (const [id, { expiresAt }] of this.logins) {
      if (expiresAt <= this.now()) this.logins.delete(id);
    }
  }
}
