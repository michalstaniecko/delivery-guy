import { cssColour } from '../../core/colour';
import type { Vec2 } from '../../core/iso';
import type { Claimant } from './crewGuidance';
import { DELIVERY_COLOURS } from './deliveryStyle';
import { traceRoundedRect } from './traceRoundedRect';

export const INK = cssColour(DELIVERY_COLOURS.panel);
const BORDER = 2;
const BORDER_COLOUR = '#ffffff';
const CAR_COLOUR = 0xc8372d;
const CAR_LENGTH = 11;
const FRIEND_SCALE = 0.8;

/** An address, in the colour of the player who goes there. All marks are as large as `radius` with their border. */
export function drawDot(
  context: CanvasRenderingContext2D,
  { x, y }: Vec2,
  radius: number,
  claimant?: Claimant,
): void {
  context.beginPath();
  context.arc(x, y, radius - BORDER, 0, 2 * Math.PI);
  paintRaised(context, cssColour(claimant?.colour ?? DELIVERY_COLOURS.address));
  if (!claimant) return;
  context.beginPath();
  context.arc(x, y, radius - BORDER / 2, 0, 2 * Math.PI);
  context.lineWidth = BORDER;
  context.strokeStyle = INK;
  context.stroke();
  context.font = `800 ${Math.round(radius * 1.15)}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = INK;
  context.fillText(claimant.initial, x, y + 0.5);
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

export function drawFriend(
  context: CanvasRenderingContext2D,
  { x, y }: Vec2,
  heading: number,
  colour: number,
): void {
  context.save();
  context.translate(x, y);
  context.scale(FRIEND_SCALE, FRIEND_SCALE);
  drawCar(context, { x: 0, y: 0 }, heading, colour);
  context.restore();
}

export function drawCar(
  context: CanvasRenderingContext2D,
  { x, y }: Vec2,
  heading: number,
  colour = CAR_COLOUR,
): void {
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
  paintRaised(context, cssColour(colour));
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
