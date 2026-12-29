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

/** Edges of the window under the camera, the round corners and the system's gestures. */
export interface SafeArea {
  top: number;
  right: number;
  bottom: number;
}

const WHOLE_WINDOW: SafeArea = { top: 0, right: 0, bottom: 0 };

/** Where the HUD keeps clear of its fixed corners and of the player's thumbs, in window pixels. */
export interface HudLayout {
  /** Bottom centre of the line that tells what to do next, and how wide it may get. */
  objective: { x: number; bottom: number; maxWidth: number };
  /** Upper right corner of the clock. */
  clock: { right: number; top: number };
  /** Top of the warnings in the middle of the window. */
  warningTop: number;
  /** Where the badges of the targets may be. */
  badges: ScreenRect;
  badgeScale: number;
  /** Undefined on a touch screen, where the edge of the window leads to the targets instead. */
  minimap: ScreenRect | undefined;
}

const MARGIN = 16;
/** The speed, the menu button, the clock and the parcels. */
const TOP_CORNERS_HEIGHT = 145;
/** With touch buttons, where the menu button is small and the speed and the points are left out. */
const TOUCH_CORNERS_HEIGHT = 72;
const BADGE_SIDE = 48;
/** Small, to keep clear of the car in the middle; below the corners there is room for an arrow. */
const TOUCH_BADGE = { side: 34, top: TOUCH_CORNERS_HEIGHT + 25, scale: 0.78 } as const;
/** Diameter of the circle, as a share of the shorter side of the window. */
const MINIMAP = { share: 0.29, min: 140, max: 250 } as const;
const OBJECTIVE_HEIGHT = 84;
/** Narrower than this, the objective would wrap into a tall column. */
const MIN_WIDTH_BETWEEN_PADS = 280;
/** Narrower than this, the objective moves aside from the middle to get more room. */
const MIN_CENTRED_OBJECTIVE = 420;

/** The buttons grow over the unsafe edges themselves, so the pads already include them. */
export function layoutHud(
  window: Size,
  pads: TouchPads | undefined,
  safeArea = WHOLE_WINDOW,
): HudLayout {
  const clock = { right: window.width - MARGIN - safeArea.right, top: MARGIN + safeArea.top };
  return { ...layoutBody(window, pads, safeArea), clock };
}

type HudBody = Omit<HudLayout, 'clock'>;

function layoutBody(window: Size, pads: TouchPads | undefined, safeArea: SafeArea): HudBody {
  if (!pads) return layoutWithoutPads(window);
  const between = window.width - pads.left.width - pads.right.width;
  return between >= MIN_WIDTH_BETWEEN_PADS
    ? layoutBetweenPads(window, pads, between, safeArea)
    : layoutAbovePads(window, pads, safeArea);
}

/** Tickets of an online match stand in a row between the corners, or below them on a phone. */
const ORDERS = { bottomOnPhone: 252, bottomOnSidewaysPhone: 118, narrowWindow: 720 } as const;

/** Makes room for the tickets with the orders where they would cover the badges. */
export function belowOrders(
  layout: HudLayout,
  { width, height: windowHeight }: Size,
  safeArea = WHOLE_WINDOW,
): HudLayout {
  const isUpright = windowHeight >= width;
  const isOnTouchScreen = layout.minimap === undefined;
  const ordersBottom =
    width <= ORDERS.narrowWindow && isUpright
      ? ORDERS.bottomOnPhone
      : isOnTouchScreen
        ? ORDERS.bottomOnSidewaysPhone
        : undefined;
  if (ordersBottom === undefined) return layout;
  const { x, y, width: badgesWidth, height } = layout.badges;
  const badges = area(x, Math.max(y, ordersBottom + safeArea.top), x + badgesWidth, y + height);
  return { ...layout, badges };
}

function layoutWithoutPads({ width, height }: Size): HudBody {
  const minimap = placeMinimap({ width, height });
  return {
    objective: { ...besideMinimap(width, minimap), bottom: height - MARGIN },
    warningTop: MARGIN,
    badges: area(BADGE_SIDE, TOP_CORNERS_HEIGHT, width - BADGE_SIDE, height - 100),
    badgeScale: 1,
    minimap,
  };
}

/** In the lower left corner, the only one that nothing else uses. */
function placeMinimap({ width, height }: Size): ScreenRect {
  const { share, min, max } = MINIMAP;
  const size = Math.round(Math.min(Math.max(Math.min(width, height) * share, min), max));
  return { x: MARGIN, y: height - MARGIN - size, width: size, height: size };
}

function besideMinimap(
  windowWidth: number,
  { x, width }: ScreenRect,
): { x: number; maxWidth: number } {
  const left = x + width + MARGIN;
  const centredWidth = windowWidth - 2 * left;
  if (centredWidth >= MIN_CENTRED_OBJECTIVE) return { x: windowWidth / 2, maxWidth: centredWidth };
  const right = windowWidth - MARGIN;
  return { x: (left + right) / 2, maxWidth: Math.max(1, right - left) };
}

/** A phone held sideways: too low to leave whole rows free, but with room in the middle. */
function layoutBetweenPads(
  { height }: Size,
  { left }: TouchPads,
  between: number,
  { top, bottom }: SafeArea,
): HudBody {
  return {
    objective: { x: left.width + between / 2, bottom: height - bottom - MARGIN, maxWidth: between },
    warningTop: top + MARGIN,
    badges: area(
      left.width + MARGIN,
      top + BADGE_SIDE,
      left.width + between - MARGIN,
      height - bottom - OBJECTIVE_HEIGHT,
    ),
    badgeScale: TOUCH_BADGE.scale,
    minimap: undefined,
  };
}

function layoutAbovePads(
  { width, height }: Size,
  { left, right }: TouchPads,
  { top }: SafeArea,
): HudBody {
  const bottom = height - Math.max(left.height, right.height);
  return {
    objective: { x: width / 2, bottom, maxWidth: width - 2 * MARGIN },
    warningTop: top + TOUCH_CORNERS_HEIGHT,
    badges: area(
      TOUCH_BADGE.side,
      top + TOUCH_BADGE.top,
      width - TOUCH_BADGE.side,
      bottom - OBJECTIVE_HEIGHT,
    ),
    badgeScale: TOUCH_BADGE.scale,
    minimap: undefined,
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
