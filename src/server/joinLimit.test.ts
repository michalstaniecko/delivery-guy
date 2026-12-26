import { describe, expect, it } from 'vitest';
import { createJoinLimit } from './joinLimit';

const requestFrom = (forwardedFor: string, method = 'POST') =>
  new Request('http://server/matchmake/joinById/482913', {
    method,
    headers: { 'x-forwarded-for': forwardedFor },
  });

describe('the limit of joins', () => {
  it('stops one address and leaves others alone', async () => {
    const check = createJoinLimit(2);
    expect(await check(requestFrom('1.1.1.1'))).toBeUndefined();
    expect(await check(requestFrom('1.1.1.1'))).toBeUndefined();
    expect((await check(requestFrom('1.1.1.1')))?.status).toBe(429);
    expect(await check(requestFrom('2.2.2.2'))).toBeUndefined();
  });

  it('is not fooled by an address that the sender made up', async () => {
    const check = createJoinLimit(1);
    await check(requestFrom('9.9.9.1, 1.1.1.1'));
    expect((await check(requestFrom('9.9.9.2, 1.1.1.1')))?.status).toBe(429);
  });

  it('does not count health checks', async () => {
    const check = createJoinLimit(1);
    for (let i = 0; i < 5; i++) {
      expect(await check(requestFrom('1.1.1.1', 'GET'))).toBeUndefined();
    }
  });
});
