import type { Vec2 } from '../../core/iso';
import { DELIVERY_COLOURS } from './deliveryStyle';
import { traceRoundedRect } from './traceRoundedRect';

export const INK = cssColour(DELIVERY_COLOURS.panel);
const BORDER = 2;
const BORDER_COLOUR = '#ffffff';
const CAR_COLOUR = '#f08a24';
const CAR_LENGTH = 11;

/** An address. All marks are as large as `radius` with their border. */
export function drawDot(context: CanvasRenderingContext2D, { x, y }: Vec2, radius: number): void {
  context.beginPath();
  context.arc(x, y, radius - BORDER, 0, 2 * Math.PI);
  paintRaised(context, cssColour(DELIVERY_COLOURS.address));
}

/** A square with a house. */
export function drawDepot(context: CanvasRenderingContext2D, { x, y }: Vec2, radius: number): void {
  const half = radius - BORDER;
  context.beginPath();
  traceRoundedRect(
    context,
    { x: x - half, y: y - half, width: 2 * half, height: 2 * half },
    half * 0.45,
  );
  paintRaised(context, cssColour(DELIVERY_COLOURS.depot));
  context.beginPath();
  context.moveTo(x, y - half * 0.65);
  context.lineTo(x + half * 0.7, y);
  context.lineTo(x + half * 0.45, y);
  context.lineTo(x + half * 0.45, y + half * 0.6);
  context.lineTo(x - half * 0.45, y + half * 0.6);
  context.lineTo(x - half * 0.45, y);
  context.lineTo(x - half * 0.7, y);
  context.closePath();
  context.fillStyle = BORDER_COLOUR;
  context.fill();
}

export function drawCar(context: CanvasRenderingContext2D, { x, y }: Vec2, heading: number): void {
  context.save();
  context.translate(x, y);
  // Headings turn counter-clockwise on screen, and canvas angles clockwise.
  context.rotate(-heading);
  context.beginPath();
  context.moveTo(CAR_LENGTH, 0);
  context.lineTo(-CAR_LENGTH * 0.75, CAR_LENGTH * 0.72);
  context.lineTo(-CAR_LENGTH * 0.4, 0);
  context.lineTo(-CAR_LENGTH * 0.75, -CAR_LENGTH * 0.72);
  context.closePath();
  paintRaised(context, CAR_COLOUR);
  context.restore();
}

/** Fills the current path, with a light border and a soft shadow around it. */
function paintRaised(context: CanvasRenderingContext2D, colour: string): void {
  context.save();
  context.shadowColor = 'rgba(0, 0, 0, 0.5)';
  context.shadowBlur = 4;
  context.lineJoin = 'round';
  context.lineWidth = 2 * BORDER;
  context.strokeStyle = BORDER_COLOUR;
  context.stroke();
  context.restore();
  context.fillStyle = colour;
  context.fill();
}

function cssColour(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}
