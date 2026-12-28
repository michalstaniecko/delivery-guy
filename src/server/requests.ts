import { ServerError } from '@colyseus/core';
import { REFUSALS } from '../net/protocol';
import { isCurrentVersion } from '../net/requests';

export function requireCurrentVersion(options: unknown): void {
  if (!isCurrentVersion(options)) {
    throw new ServerError(REFUSALS.outdated, 'The game and the server have different versions');
  }
}
