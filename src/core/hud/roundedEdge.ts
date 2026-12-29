import type { Vec2 } from '../iso';
import type { ScreenRect } from '../screenRect';

const QUARTER_TURN = Math.PI / 2;

/** One side with the corner that follows it, clockwise. */
interface Side {
  /** Distance along the edge at which the side begins. */
  offset: number;
  length: number;
  start: Vec2;
  direction: Vec2;
  /** Direction out of the rectangle, in radians clockwise from the screen's right. */
  outward: number;
  cornerCentre: Vec2;
}

/** The edge of a rectangle with rounded corners, measured clockwise from the left end of its top. */
export class RoundedEdge {
  readonly length: number;
  private readonly sides: readonly Side[];
  private readonly cornerLength: number;

  constructor(
    { x, y, width, height }: ScreenRect,
    private readonly radius: number,
  ) {
    const [left, right] = [x + radius, x + width - radius];
    const [top, bottom] = [y + radius, y + height - radius];
    const centres = [
      { x: left, y: top },
      { x: right, y: top },
      { x: right, y: bottom },
      { x: left, y: bottom },
    ];
    this.cornerLength = radius * QUARTER_TURN;
    let offset = 0;
    this.sides = centres.map((from, index) => {
      const cornerCentre = centres[(index + 1) % centres.length]!;
      const outward = (index - 1) * QUARTER_TURN;
      const length = Math.abs(cornerCentre.x - from.x) + Math.abs(cornerCentre.y - from.y);
      const side = {
        offset,
        length,
        start: moveBy(from, outward, radius),
        direction: moveBy({ x: 0, y: 0 }, outward + QUARTER_TURN, 1),
        outward,
        cornerCentre,
      };
      offset += length + this.cornerLength;
      return side;
    });
    this.length = offset;
  }

  /** The sides without the round corners, as distances along the edge. */
  get straights(): { start: number; end: number }[] {
    return this.sides.map(({ offset, length }) => ({ start: offset, end: offset + length }));
  }

  /** Goes round again for a distance below zero or beyond the whole edge. */
  pointAt(distance: number): Vec2 {
    const { side, onSide } = this.locate(distance);
    const { start, direction, length, outward, cornerCentre } = side;
    if (onSide <= length) {
      return { x: start.x + direction.x * onSide, y: start.y + direction.y * onSide };
    }
    return moveBy(cornerCentre, outward + (onSide - length) / this.radius, this.radius);
  }

  /** Direction out of the rectangle, in radians clockwise from the screen's right. */
  outwardAt(distance: number): number {
    const { side, onSide } = this.locate(distance);
    return side.outward + Math.max(0, onSide - side.length) / this.radius;
  }

  private locate(distance: number): { side: Side; onSide: number } {
    const along = ((distance % this.length) + this.length) % this.length;
    const side = this.sides.filter(({ offset }) => offset <= along).at(-1)!;
    return { side, onSide: along - side.offset };
  }

  /** Distance along the edge of its point nearest to one on or outside the rectangle. */
  distanceNearest({ x, y }: Vec2): number {
    const { start: topLeft } = this.sides[0]!;
    const { cornerCentre: bottomRight } = this.sides[1]!;
    const inner = {
      x: Math.min(Math.max(x, topLeft.x), bottomRight.x),
      y: Math.min(Math.max(y, topLeft.y + this.radius), bottomRight.y),
    };
    const turnsFromTop = Math.atan2(y - inner.y, x - inner.x) / QUARTER_TURN + 1;
    // Not just adding, which would round a tiny negative number up to a whole turn.
    const turns = (turnsFromTop + this.sides.length) % this.sides.length;
    const index = Math.floor(turns);
    const { offset, start, direction } = this.sides[index]!;
    const alongSide = (inner.x - start.x) * direction.x + (inner.y - start.y) * direction.y;
    return offset + alongSide + (turns - index) * this.cornerLength;
  }
}

function moveBy({ x, y }: Vec2, angle: number, distance: number): Vec2 {
  return { x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance };
}
