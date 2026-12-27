/** The proxy in front of the server adds the address it saw as the last one; earlier ones can be made up. */
export function addressOf(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'direct';
}
