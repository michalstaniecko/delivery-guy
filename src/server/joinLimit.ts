import { RateLimiterMemory } from 'rate-limiter-flexible';

const TOO_MANY_REQUESTS = 429;

/**
 * Refuses an address that creates or joins rooms too often, which keeps anyone from finding
 * other people's rooms by trying all the codes.
 */
export function createJoinLimit(joinsPerMinute: number) {
  const limiter = new RateLimiterMemory({ points: joinsPerMinute, duration: 60 });
  return async (request: Request): Promise<Response | undefined> => {
    if (request.method !== 'POST') return undefined;
    try {
      await limiter.consume(addressOf(request));
      return undefined;
    } catch {
      return Response.json(
        { code: TOO_MANY_REQUESTS, error: 'Too many attempts' },
        { status: TOO_MANY_REQUESTS },
      );
    }
  };
}

/** The proxy in front of the server adds the address it saw as the last one; earlier ones can be made up. */
function addressOf(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'direct';
}
