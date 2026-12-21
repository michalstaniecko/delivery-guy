/** Flat, soft colours chosen to sit well next to the orange Blender-rendered pickup. */
export const PALETTE = {
  grass: [0x8cc46e, 0x89c16b, 0x8fc771],
  grassBladeDark: 0x6fa857,
  grassBladeLight: 0xa6d68a,
  road: 0x575c66,
  roadSpeckle: 0x4d525b,
  roadCentreLine: 0xf4d27a,
  sidewalk: 0xddd5c4,
  sidewalkJoint: 0xc6bca8,
  water: 0x58aedb,
  waterRipple: 0x9fdcf3,
  mapSkirtLeft: 0x8a6a48,
  mapSkirtRight: 0x6e523a,
  mapSkirtLip: 0x79b25d,
  shadow: 0x1f2b1c,
  window: 0x3f5f7a,
  windowLit: 0xffe6a3,
  roof: 0x8d8f96,
  trunk: 0x7a5535,
  treeLeaves: [0x5fae58, 0x4f9c4c, 0x3f8a42],
} as const;

/** Wall colours for buildings; each face is shaded from the same base. */
export const BUILDING_WALLS = [0xf1dfbf, 0xe7a67f, 0xa9d6c2, 0xaec3e3, 0xf2c46d] as const;

/** Scales each RGB channel, e.g. 0.8 for a face turned away from the light. */
export function shade(color: number, factor: number): number {
  const channel = (shift: number) =>
    Math.min(255, Math.round(((color >> shift) & 0xff) * factor)) << shift;
  return channel(16) | channel(8) | channel(0);
}
