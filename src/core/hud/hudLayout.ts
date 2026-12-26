import type { ScreenRect } from '../screenRect';

interface Size {
  width: number;
  height: number;
}

/** Corners of the window under the driving buttons, margins included. */
export interface TouchPads {
  left: Size;
  right: Size;
}

/** Where the HUD keeps clear of its fixed corners and of the player's thumbs, in window pixels. */
export interface HudLayout {
  /** Bottom centre of the line that tells what to do next, and how wide it may get. */
  objective: { x: number; bottom: number; maxWidth: number };
  /** Top of the warnings in the middle of the window. */
  warningTop: number;
  /** Where the badges of the targets may be. */
  badges: ScreenRect;
  badgeScale: number;
}

const MARGIN = 16;
/** The speed, the menu button, the clock and the parcels. */
const TOP_CORNERS_HEIGHT = 145;
const BADGE_SIDE = 48;
/** Keeps a badge at the edge of a phone from reaching the car in the middle. */
const TOUCH_BADGE = { side: 34, scale: 0.78 } as const;
const OBJECTIVE_HEIGHT = 84;
/** Narrower than this, the objective would wrap into a tall column. */
const MIN_WIDTH_BETWEEN_PADS = 280;

export function layoutHud(window: Size, pads: TouchPads | undefined): HudLayout {
  if (!pads) return layoutWithoutPads(window);
  const between = window.width - pads.left.width - pads.right.width;
  return between >= MIN_WIDTH_BETWEEN_PADS
    ? layoutBetweenPads(window, pads, between)
    : layoutAbovePads(window, pads);
}

/** Tickets of an online match stand in a row between the corners, or below them on a phone. */
const ORDERS = { height: 64, narrowWindow: 720 } as const;

/** Makes room for the tickets with the orders where they would cover the badges. */
export function belowOrders(layout: HudLayout, { width, height: windowHeight }: Size): HudLayout {
  const isUpright = windowHeight >= width;
  if (width > ORDERS.narrowWindow || !isUpright) return layout;
  const { x, y, width: badgesWidth, height } = layout.badges;
  const badges = area(x, y + ORDERS.height, x + badgesWidth, y + height);
  return { ...layout, badges };
}

function layoutWithoutPads({ width, height }: Size): HudLayout {
  return {
    objective: { x: width / 2, bottom: height - MARGIN, maxWidth: width - 2 * MARGIN },
    warningTop: MARGIN,
    badges: area(BADGE_SIDE, TOP_CORNERS_HEIGHT, width - BADGE_SIDE, height - 100),
    badgeScale: 1,
  };
}

/** A phone held sideways: too low to leave whole rows free, but with room in the middle. */
function layoutBetweenPads({ height }: Size, { left }: TouchPads, between: number): HudLayout {
  return {
    objective: { x: left.width + between / 2, bottom: height - MARGIN, maxWidth: between },
    warningTop: MARGIN,
    badges: area(
      left.width + MARGIN,
      BADGE_SIDE,
      left.width + between - MARGIN,
      height - OBJECTIVE_HEIGHT,
    ),
    badgeScale: TOUCH_BADGE.scale,
  };
}

function layoutAbovePads({ width, height }: Size, { left, right }: TouchPads): HudLayout {
  const bottom = height - Math.max(left.height, right.height);
  return {
    objective: { x: width / 2, bottom, maxWidth: width - 2 * MARGIN },
    warningTop: TOP_CORNERS_HEIGHT,
    badges: area(
      TOUCH_BADGE.side,
      TOP_CORNERS_HEIGHT,
      width - TOUCH_BADGE.side,
      bottom - OBJECTIVE_HEIGHT,
    ),
    badgeScale: TOUCH_BADGE.scale,
  };
}

function area(left: number, top: number, right: number, bottom: number): ScreenRect {
  return {
    x: left,
    y: top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}
