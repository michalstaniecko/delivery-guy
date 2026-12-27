/** Colours of what is drawn from the map's shape; the rest of the style is in `docs/grafika.md`. */
export const PALETTE = {
  /** White no more, after all those tyres. */
  roadPaint: 0xd9d6cb,
  /** As the road looks in `ground.webp`, where paint has come off it. */
  road: 0x546069,
  /** The tin tray that the city stands on. */
  tray: 0xc8372d,
  trayHighlight: 0xe8735f,
  trayStripe: 0xf2efe6,
  traySideLeft: 0xa52b23,
  traySideRight: 0x7f1f1a,
} as const;
