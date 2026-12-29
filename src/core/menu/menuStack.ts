/** `start`, `pause` and `result` open the menu; the others open on top of them. */
export type RootScreen = 'start' | 'pause' | 'result';
export type SubScreen = 'briefing' | 'help' | 'options' | 'missions' | 'fullVersion';
export type MenuScreen = RootScreen | SubScreen;

/** Open screens, the visible one last. Empty while the player drives. */
export type MenuStack = readonly [] | readonly [RootScreen, ...SubScreen[]];

export const CLOSED_MENU: MenuStack = [];

export function visibleScreen(stack: MenuStack): MenuScreen | undefined {
  return stack.at(-1);
}

export function openSubScreen(stack: MenuStack, screen: SubScreen): MenuStack {
  const [root, ...above] = stack;
  return root ? [root, ...above, screen] : stack;
}

/** What Escape does: pauses the drive, leaves a sub-screen, or resumes a paused drive. */
export function stepBack(stack: MenuStack): MenuStack {
  const [root, ...above] = stack;
  if (!root) return ['pause'];
  if (above.length > 0) return [root, ...above.slice(0, -1)];
  return root === 'pause' ? CLOSED_MENU : stack;
}

/** The car still rolls to a stop behind the result, but stands still behind other menus. */
export function freezesGame([root]: MenuStack): boolean {
  return root === 'start' || root === 'pause';
}
