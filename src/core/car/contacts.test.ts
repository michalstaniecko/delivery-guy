import { describe, expect, it } from 'vitest';
import { tileCenterToWorld } from '../iso';
import { carCorners, subtract } from './carBody';
import { PICKUP } from './carSpec';
import { findContacts } from './contacts';

/** Down the screen, turned a little so that one corner of the bumper leads. */
const HEADING = -Math.PI / 2 + 0.2;

/** Poses the car so that its leading corner lies `depth` px past where the four tiles meet. */
function carWithCornerPast(depth: number) {
  const meetingPoint = tileCenterToWorld({ col: 2.5, row: 0.5 });
  const tip = { x: meetingPoint.x, y: meetingPoint.y + depth };
  const atOrigin = { position: { x: 0, y: 0 }, heading: HEADING };
  const leading = carCorners(atOrigin, PICKUP).reduce((a, b) => (a.y > b.y ? a : b));
  return { tip, car: { position: subtract(tip, leading), heading: HEADING } };
}

describe('findContacts', () => {
  it.each([
    { name: 'thick walls', isSolidTile: (col: number, row: number) => col > 2 || row > 0 },
    {
      name: 'walls one tile thick',
      isSolidTile: (col: number, row: number) => (col === 3 && row <= 1) || (row === 1 && col <= 3),
    },
  ])('pushes back from both walls of an inner corner ($name)', ({ isSolidTile }) => {
    const { tip, car } = carWithCornerPast(1);
    const contacts = findContacts(car, PICKUP, { isSolidTile }).filter(
      ({ point }) => Math.hypot(point.x - tip.x, point.y - tip.y) < 0.001,
    );
    expect(contacts).toHaveLength(2);
    for (const { normal, depth } of contacts) {
      expect(normal.y).toBeLessThan(0);
      expect(depth).toBeCloseTo(Math.SQRT1_2);
    }
  });

  it('finds nothing on open ground', () => {
    expect(findContacts(carWithCornerPast(1).car, PICKUP, { isSolidTile: () => false })).toEqual(
      [],
    );
  });
});
