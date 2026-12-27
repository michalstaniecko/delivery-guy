import { describe, expect, it } from 'vitest';
import { LoginCodes } from './loginCodes';

const EMAIL = 'ola@example.com';
const wrong = (code: string) => (code === '00000000' ? '11111111' : '00000000');

describe('a login code', () => {
  it('works once, also typed with a space', () => {
    const codes = new LoginCodes();
    const { loginId, code } = codes.create(EMAIL);
    expect(code).toMatch(/^\d{8}$/);
    expect(codes.redeem(loginId, ` ${code.slice(0, 4)} ${code.slice(4)}`)).toBe(EMAIL);
    expect(codes.redeem(loginId, code)).toBeUndefined();
  });

  it('works only in the browser that asked for it', () => {
    const codes = new LoginCodes();
    const { code } = codes.create(EMAIL);
    const { loginId: otherId } = codes.create('jan@example.com');
    expect(codes.redeem('', code)).toBeUndefined();
    expect(codes.redeem(otherId, code)).not.toBe(EMAIL);
  });

  it('is lost after five wrong attempts', () => {
    const codes = new LoginCodes();
    const { loginId, code } = codes.create(EMAIL);
    for (let i = 0; i < 5; i++) expect(codes.redeem(loginId, wrong(code))).toBeUndefined();
    expect(codes.redeem(loginId, code)).toBeUndefined();
  });

  it('expires after ten minutes', () => {
    let now = 0;
    const codes = new LoginCodes(() => now);
    const { loginId, code } = codes.create(EMAIL);
    now = 10 * 60 * 1000;
    expect(codes.redeem(loginId, code)).toBeUndefined();
  });
});
