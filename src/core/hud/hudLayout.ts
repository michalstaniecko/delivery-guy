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
  left: number;
}

const WHOLE_WINDOW: SafeArea = { top: 0, right: 0, bottom: 0, left: 0 };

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
  /** Arrows of the badges, for which a touch screen has no room. */
  hasBadgeArrows: boolean;
  /** Undefined on a touch screen, where the edge of the window leads to the targets instead. */
  minimap: ScreenRect | undefined;
  /** Leads to the targets in place of a minimap. */
  edge: EdgeLayout | undefined;
}

export interface EdgeLayout {
  /** The marks run along its sides. */
  frame: ScreenRect;
  /** Names beside the marks may not cover these. */
  obstacles: readonly ScreenRect[];
  /** Targets under the touch buttons are led to like those outside the window. */
  covers: readonly ScreenRect[];
}

const MARGIN = 16;
/** The speed, the menu button, the clock and the parcels. */
const TOP_CORNERS_HEIGHT = 145;
/** With touch buttons, where the menu button is small and the speed and the points are left out. */
const TOUCH_CORNERS_HEIGHT = 72;
/** From the edge of the window, or of its safe area, to the middle of the marks along it. */
const EDGE_MARK_INSET = 8;
/** In the upper left corner of a touch screen; see `.pause-button` in `menu.css`. */
const MENU_BUTTON = { x: 16, y: 12, width: 44, height: 44 } as const;
/** Where the clock and the points begin; see `.hud-corner` in `online.css`. */
const CORNER_TOP = 10;
/** The clock, the parcels and the longest warning about collisions of a shift; see `ShiftHud`. */
const SHIFT_CORNER: Size = { width: 170, height: 82 };
/** Below the touch buttons there is room for names; see `.touch__pad` in `touchControls.css`. */
const BELOW_BUTTONS = 36;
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
  corner = SHIFT_CORNER,
): HudLayout {
  const clock = { right: window.width - MARGIN - safeArea.right, top: MARGIN + safeArea.top };
  const edge = pads && {
    frame: edgeFrame(window, safeArea),
    obstacles: edgeObstacles(window, pads, safeArea, corner),
    covers: coveredAreas(window, pads),
  };
  return { ...layoutBody(window, pads, safeArea), clock, edge };
}

type HudBody = Omit<HudLayout, 'clock' | 'edge'>;

function edgeFrame({ width, height }: Size, { top, right, bottom, left }: SafeArea): ScreenRect {
  const inset = EDGE_MARK_INSET;
  return area(left + inset, top + inset, width - right - inset, height - bottom - inset);
}

function layoutBody(window: Size, pads: TouchPads | undefined, safeArea: SafeArea): HudBody {
  if (!pads) return layoutWithoutPads(window);
  const between = widthBetween(window, pads);
  return between >= MIN_WIDTH_BETWEEN_PADS
    ? layoutBetweenPads(window, pads, between, safeArea)
    : layoutAbovePads(window, pads, safeArea);
}

/** Tickets of an online match stand in a row between the corners, or below them on a phone. */
const ORDERS = { bottomOnPhone: 252, bottomSideways: 104, narrowWindow: 720 } as const;

/** The layout for an online match, whose clock and points take up `corner`. */
export function layoutMatchHud(
  window: Size,
  pads: TouchPads | undefined,
  safeArea: SafeArea,
  corner: Size,
): HudLayout {
  const layout = layoutHud(window, pads, safeArea, corner);
  return {
    ...layout,
    badges: belowOrders(layout.badges, window, pads !== undefined, safeArea),
  };
}

/** Makes room for the tickets with the orders where they would cover the badges. */
function belowOrders(
  badges: ScreenRect,
  { width, height: windowHeight }: Size,
  hasPads: boolean,
  { top }: SafeArea,
): ScreenRect {
  const isUpright = windowHeight >= width;
  const isNarrow = isUpright && width <= ORDERS.narrowWindow;
  if (!isNarrow && !hasPads) return badges;
  const ordersBottom = top + (isNarrow ? ORDERS.bottomOnPhone : ORDERS.bottomSideways);
  const { x, y, width: badgesWidth, height } = badges;
  return area(x, Math.max(y, ordersBottom), x + badgesWidth, y + height);
}

function edgeObstacles(
  window: Size,
  pads: TouchPads,
  safeArea: SafeArea,
  corner: Size,
): ScreenRect[] {
  const { width, height } = window;
  const menuButton = {
    ...MENU_BUTTON,
    x: MENU_BUTTON.x + safeArea.left,
    y: MENU_BUTTON.y + safeArea.top,
  };
  const clockAndPoints = {
    x: width - safeArea.right - MARGIN - corner.width,
    y: safeArea.top + CORNER_TOP,
    // Also what little is left between them and the edge.
    width: corner.width + MARGIN,
    height: corner.height,
  };
  if (width > height) return [menuButton, clockAndPoints];
  // Held upright, a phone is too narrow for names beside the buttons.
  const lowest = height - safeArea.bottom - BELOW_BUTTONS;
  const buttons = padAreas(window, pads).map(({ x, y, width: padWidth }) =>
    area(x, y, x + padWidth, lowest),
  );
  return [menuButton, clockAndPoints, ...buttons];
}

/** The pads and, on a phone held upright, also the narrow gap between them. */
function coveredAreas(window: Size, pads: TouchPads): ScreenRect[] {
  const areas = padAreas(window, pads);
  if (widthBetween(window, pads) >= MIN_WIDTH_BETWEEN_PADS) return areas;
  const height = Math.min(pads.left.height, pads.right.height);
  return [...areas, { x: 0, y: window.height - height, width: window.width, height }];
}

function widthBetween({ width }: Size, { left, right }: TouchPads): number {
  return width - left.width - right.width;
}

function padAreas({ width, height }: Size, { left, right }: TouchPads): ScreenRect[] {
  return [
    { x: 0, y: height - left.height, ...left },
    { x: width - right.width, y: height - right.height, ...right },
  ];
}

function layoutWithoutPads({ width, height }: Size): HudBody {
  const minimap = placeMinimap({ width, height });
  return {
    objective: { ...besideMinimap(width, minimap), bottom: height - MARGIN },
    warningTop: MARGIN,
    badges: area(BADGE_SIDE, TOP_CORNERS_HEIGHT, width - BADGE_SIDE, height - 100),
    badgeScale: 1,
    hasBadgeArrows: true,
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
    objective: {
      x: left.width + between / 2,
      bottom: height - bottom - BELOW_BUTTONS,
      maxWidth: between,
    },
    warningTop: top + MARGIN,
    badges: area(
      left.width + MARGIN,
      top + BADGE_SIDE,
      left.width + between - MARGIN,
      height - bottom - OBJECTIVE_HEIGHT,
    ),
    badgeScale: TOUCH_BADGE.scale,
    hasBadgeArrows: false,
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
    hasBadgeArrows: false,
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
