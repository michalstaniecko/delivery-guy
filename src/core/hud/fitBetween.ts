import { spreadAlong, type Stretch } from './spreadAlong';

/** A free part of a closed line, between two obstacles. */
export interface Room {
  start: number;
  end: number;
}

type Direction = -1 | 1;

interface Guest<Item extends Stretch> {
  item: Item;
  /** Which way it was moved out of a crowded room, as going back would never end. */
  moved?: Direction;
}

/**
 * Puts stretches of a closed line into the `rooms` on it, given in order, as near to where they
 * want to be as they fit with a `gap` between any two. A crowded room sends those at its ends on
 * to the next rooms.
 */
export function fitBetween<Item extends Stretch>(
  lineLength: number,
  stretches: readonly Item[],
  rooms: readonly Room[],
  gap: number,
): Item[] {
  if (rooms.length === 0) return spreadAlong(lineLength, stretches, gap);
  const guests: Guest<Item>[][] = rooms.map(() => []);
  for (const item of stretches) {
    const { room, at } = nearestRoom(item.at, rooms, lineLength);
    guests[room]!.push({ item: { ...item, at } });
  }
  for (const list of guests) list.sort((a, b) => a.item.at - b.item.at);

  for (let move = 0; move < stretches.length * rooms.length; move++) {
    const crowded = guests.findIndex((list, index) => spareIn(rooms[index]!, list, gap) < 0);
    if (crowded < 0 || !sendOn(crowded, guests, rooms, gap)) break;
  }
  return guests.flatMap((list, index) =>
    lineUp(
      list.map(({ item }) => item),
      rooms[index]!,
      gap,
    ),
  );
}

function nearestRoom(at: number, rooms: readonly Room[], lineLength: number) {
  const options = rooms.flatMap(({ start, end }, room) =>
    [at, at - lineLength, at + lineLength].map((same) => {
      const inside = Math.min(Math.max(same, start), end);
      return { room, at: inside, distance: Math.abs(inside - same) };
    }),
  );
  return options.reduce((best, option) => (option.distance < best.distance ? option : best));
}

function spareIn<Item extends Stretch>(
  { start, end }: Room,
  guests: readonly Guest<Item>[],
  gap: number,
): number {
  const taken = guests.reduce((sum, { item }) => sum + item.length + gap, -gap);
  return guests.length === 0 ? end - start : end - start - taken;
}

/** Moves one guest at either end to the neighbouring room, first of all to one with space for it. */
function sendOn<Item extends Stretch>(
  from: number,
  guests: Guest<Item>[][],
  rooms: readonly Room[],
  gap: number,
): boolean {
  const list = guests[from]!;
  const { start, end } = rooms[from]!;
  const options = ([-1, 1] as const)
    .map((direction) => {
      const guest = (direction < 0 ? list[0] : list.at(-1))!;
      const to = (from + direction + rooms.length) % rooms.length;
      const way = direction < 0 ? guest.item.at - start : end - guest.item.at;
      const lacksSpace = spareIn(rooms[to]!, guests[to]!, gap) < guest.item.length + gap;
      return { direction, guest, to, way, lacksSpace };
    })
    .filter(({ direction, guest }) => (guest.moved ?? direction) === direction)
    .sort((a, b) => Number(a.lacksSpace) - Number(b.lacksSpace) || a.way - b.way);
  const [best] = options;
  if (!best) return false;
  const { direction, guest, to } = best;
  const at = direction < 0 ? rooms[to]!.end : rooms[to]!.start;
  const moved = { item: { ...guest.item, at }, moved: direction };
  if (direction < 0) {
    list.shift();
    guests[to]!.push(moved);
  } else {
    list.pop();
    guests[to]!.unshift(moved);
  }
  return true;
}

/** Spreads the items evenly, then pushes them back between the ends of the room. */
function lineUp<Item extends Stretch>(
  items: readonly Item[],
  { start, end }: Room,
  gap: number,
): Item[] {
  const line = spreadAlong(Infinity, items, gap);
  let free = start;
  for (const item of line) {
    item.at = Math.max(item.at, free + item.length / 2);
    free = item.at + item.length / 2 + gap;
  }
  free = end;
  for (const item of [...line].reverse()) {
    item.at = Math.min(item.at, free - item.length / 2);
    free = item.at - item.length / 2 - gap;
  }
  return line;
}
