import type { Random } from '../traffic/random';

const CODE_LENGTH = 6;

/** Six digits that do not start with zero, so that nobody wonders whether to type it. */
export function randomRoomCode(random: Random): string {
  const lowest = 10 ** (CODE_LENGTH - 1);
  return String(lowest + Math.floor(random() * 9 * lowest));
}

/** Reads a code as people type or paste it, e.g. "482 913"; undefined when it is not one. */
export function parseRoomCode(typed: string): string | undefined {
  const digits = typed.replace(/[\s-]/g, '');
  return /^[1-9]\d{5}$/.test(digits) ? digits : undefined;
}

export function formatRoomCode(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}
