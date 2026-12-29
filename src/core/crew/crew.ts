/**
 * One for each player in a room, told apart also by those who do not see red and green. None is
 * the pink of the addresses or the navy blue of the depot.
 */
export const CREW_COLOURS = [0xf28a1c, 0x2e8c8a, 0xf6f4ee] as const;

export const crewColour = (number: number): number => CREW_COLOURS[number % CREW_COLOURS.length]!;

/** Number of the first colour that nobody has, so that no player changes colour when one leaves. */
export function freeColourNumber(taken: Iterable<number>): number {
  const used = new Set(taken);
  let number = 0;
  while (used.has(number)) number++;
  return number;
}

/** One character for each name: its first, or its last where others start alike, as in "Kurier 2". */
export function initialsOf(names: readonly string[]): string[] {
  const firsts = names.map((name) => characterAt(name, 0));
  const lasts = names.map((name) => characterAt(name, -1));
  const numbers = names.map((_, i) => String(i + 1));
  const initials = numbers.map((number, i) => {
    if (isUnique(firsts, i)) return firsts[i]!;
    return isUnique(lasts, i) ? lasts[i]! : number;
  });
  return new Set(initials).size === names.length ? initials : numbers;
}

const characterAt = (name: string, index: number) => ([...name].at(index) ?? '').toUpperCase();

const isUnique = (characters: readonly string[], index: number) =>
  characters.every((character, i) => i === index || character !== characters[index]);
