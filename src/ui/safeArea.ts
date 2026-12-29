import type { SafeArea } from '../core/hud/hudLayout';

let measured: SafeArea | undefined;

// Turning the phone moves the camera to another edge.
window.addEventListener('resize', () => (measured = undefined));

/** For what is drawn on the canvas; HTML uses the same `--safe-…` variables from `menu.css`. */
export function safeArea(): SafeArea {
  return (measured ??= measure());
}

function measure(): SafeArea {
  const style = getComputedStyle(document.documentElement);
  const inset = (edge: keyof SafeArea) => parseFloat(style.getPropertyValue(`--safe-${edge}`)) || 0;
  return {
    top: inset('top'),
    right: inset('right'),
    bottom: inset('bottom'),
    left: inset('left'),
  };
}
