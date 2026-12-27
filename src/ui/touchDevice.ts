let hasTouched = false;

window.addEventListener(
  'pointerdown',
  ({ pointerType }) => (hasTouched ||= pointerType === 'touch'),
  {
    capture: true,
  },
);

/** True on phones and tablets at once, and on a laptop with a touch screen after the first touch. */
export function isTouchInUse(): boolean {
  return hasTouched || window.matchMedia('(pointer: coarse)').matches;
}
