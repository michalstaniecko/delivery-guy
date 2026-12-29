import type { Places } from '../delivery/places';
import type { ShiftGoals } from '../delivery/shift';
import type { Random } from '../traffic/random';

export const ORDER_RULES = {
  /** Time between orders for one player, compared to the pace of an expert on the map. */
  leisure: 2,
  /** How many deliveries at that pace fit in the time that a customer waits. */
  patienceInDeliveries: 5,
} as const;

/** An address that waits for one parcel, whoever brings it. */
export interface Order {
  id: number;
  placeId: string;
  secondsLeft: number;
  /** Player who has told the others that they are on the way; anyone may still deliver. */
  claimedBy?: string | undefined;
}

/** How fast orders come in and run out, as each map takes a different time to drive around. */
export interface OrderPace {
  patienceSeconds: number;
  /** For one player; more players share more orders. */
  secondsBetweenOrders: number;
}

export interface OrderBook {
  open: readonly Order[];
  nextId: number;
  secondsUntilNext: number;
  /** Orders that nobody delivered in time. */
  missedCount: number;
}

export const EMPTY_ORDER_BOOK: OrderBook = {
  open: [],
  nextId: 0,
  secondsUntilNext: 0,
  missedCount: 0,
};

export function orderPaceOf({ deliveries }: Places, { threeStarSeconds }: ShiftGoals): OrderPace {
  const secondsPerDelivery = threeStarSeconds / deliveries.length;
  return {
    patienceSeconds: secondsPerDelivery * ORDER_RULES.patienceInDeliveries,
    secondsBetweenOrders: secondsPerDelivery * ORDER_RULES.leisure,
  };
}

/** Lets time pass: old orders run out, and new ones come in for addresses that have none. */
export function stepOrders(
  book: OrderBook,
  { deliveries }: Places,
  pace: OrderPace,
  playerCount: number,
  dt: number,
  random: Random,
): OrderBook {
  const aged = book.open.map((order) => ({ ...order, secondsLeft: order.secondsLeft - dt }));
  const open = aged.filter(({ secondsLeft }) => secondsLeft > 0);
  const missedCount = book.missedCount + aged.length - open.length;
  let { nextId } = book;
  let secondsUntilNext = book.secondsUntilNext - dt;
  // Nobody waits for work, and there is a choice of where to go, as long as the addresses suffice.
  const minOpen = Math.min(playerCount + 1, deliveries.length);
  while (secondsUntilNext <= 0 || open.length < minOpen) {
    if (secondsUntilNext <= 0) secondsUntilNext += pace.secondsBetweenOrders / playerCount;
    const free = deliveries.filter(({ id }) => !open.some(({ placeId }) => placeId === id));
    const place = free[Math.floor(random() * free.length)];
    if (place) open.push({ id: nextId++, placeId: place.id, secondsLeft: pace.patienceSeconds });
  }
  return { open, nextId, secondsUntilNext, missedCount };
}

/**
 * Tells that the player is on the way to one order, and no longer to any other. Without an order,
 * or with one that someone else already goes to, the player is on the way to none.
 */
export function withClaim(
  book: OrderBook,
  playerId: string,
  orderId: number | undefined,
): OrderBook {
  const open = book.open.map((order) => {
    const isFree = order.claimedBy === undefined || order.claimedBy === playerId;
    if (order.id === orderId && isFree) return { ...order, claimedBy: playerId };
    return order.claimedBy === playerId ? { ...order, claimedBy: undefined } : order;
  });
  return { ...book, open };
}

export function withoutOrder(book: OrderBook, { id }: Order): OrderBook {
  return { ...book, open: book.open.filter((order) => order.id !== id) };
}
