import { describe, expect, it } from 'vitest';
import { seededRandom } from '../traffic/random';
import { EMPTY_ORDER_BOOK, orderPaceOf, stepOrders, withoutOrder, type OrderBook } from './orders';
import { readTestLevel } from './testLevel';

const { places, goals } = readTestLevel().delivery!;
const pace = orderPaceOf(places, goals);
const FRAME = 1 / 30;

function run(seconds: number, playerCount: number, onStep = (book: OrderBook) => book): OrderBook {
  const random = seededRandom(1);
  let book = EMPTY_ORDER_BOOK;
  for (let t = 0; t < seconds; t += FRAME) {
    book = onStep(stepOrders(book, places, pace, playerCount, FRAME, random));
  }
  return book;
}

describe('stepOrders', () => {
  it.each([1, 2, 3])('starts with one order more than there are players: %i', (playerCount) => {
    expect(run(FRAME / 2, playerCount).open).toHaveLength(playerCount + 1);
  });

  it('never has two orders for one address, even when nobody delivers', () => {
    run(120, 3, (book) => {
      const placeIds = book.open.map(({ placeId }) => placeId);
      expect(new Set(placeIds).size).toBe(placeIds.length);
      expect(placeIds.length).toBeLessThanOrEqual(places.deliveries.length);
      return book;
    });
  });

  it('counts the orders that ran out', () => {
    expect(run(pace.patienceSeconds - 1, 2).missedCount).toBe(0);
    expect(run(pace.patienceSeconds + 1, 2).missedCount).toBeGreaterThan(0);
  });

  it('brings more orders to more players', () => {
    const deliverAtOnce = (book: OrderBook) => {
      const [oldest] = book.open;
      return oldest && oldest.secondsLeft < pace.patienceSeconds - 8
        ? withoutOrder(book, oldest)
        : book;
    };
    const countFor = (playerCount: number) => run(60, playerCount, deliverAtOnce).nextId;
    expect(countFor(3)).toBeGreaterThan(countFor(1) * 1.5);
  });

  it('brings a new order at once when the last ones were delivered', () => {
    const book = run(1, 1);
    const cleared = book.open.reduce(withoutOrder, book);
    const next = stepOrders(cleared, places, pace, 1, FRAME, seededRandom(2));
    expect(next.open).toHaveLength(2);
    expect(next.missedCount).toBe(0);
  });
});
