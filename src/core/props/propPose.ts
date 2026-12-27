import { headingToVector, type Vec2 } from '../iso';
import { turnLeft } from '../car/carBody';
import { convexHull, type ConvexPolygon } from '../polygon';
import type { PropKind } from './propCatalogue';
import type { MeshPart, Vec3 } from './propMesh';

/** How a model is turned in space. */
export interface PropPose {
  /** Direction in which the prop leans. */
  heading: number;
  /** Turn of the model around its own upright axis, relative to `heading`. */
  yaw: number;
  /** From 0 for upright to about a quarter turn for lying on the ground. */
  tilt: number;
  /** Height above the ground, in world pixels. */
  altitude: number;
}

export interface ScreenFace {
  points: readonly Vec2[];
  color: number;
}

/** What to draw, relative to the point on screen where the middle of the base would stand. */
export interface PropDrawing {
  /** Areas in shade on the ground; they may overlap. */
  shadows: readonly ConvexPolygon[];
  /** Back to front. */
  faces: readonly ScreenFace[];
}

/** The camera looks down at 30°, see `core/iso`. */
const CAMERA_SIN = 0.5;
const CAMERA_COS = Math.cos(Math.PI / 6);
/** Toward the camera, with x to the right of the screen, y toward the viewer and z up. */
const TO_CAMERA: Vec3 = [0, CAMERA_COS, CAMERA_SIN];
/** The same as `KLUCZ` in `tools/blender/blacha/styl.py`, which lights the trees and buildings. */
const TO_LIGHT: Vec3 = [-0.41, 0.17, 0.9];
const BASE_BRIGHTNESS = 0.72;
const LIGHT_STRENGTH = 0.34;
/** Where the shadow of a point falls for each pixel of its height. */
const SHADOW_SLANT: Vec2 = { x: 0.46, y: -0.19 };

/** `isLit` shows lamps in the colour in which they flash. */
export function drawProp({ parts }: PropKind, pose: PropPose, isLit: boolean): PropDrawing {
  const turn = turnerFor(pose);
  const turned = parts.map((part) => turnPart(part, turn));
  const lowest = Math.min(...turned.flatMap(({ points }) => points.map(([, , z]) => z)));
  const lift = pose.altitude - lowest;
  const toScreen = ([x, y, z]: Vec3): Vec2 => ({
    x,
    y: y * CAMERA_SIN - (z + lift) * CAMERA_COS,
  });
  const toShadow = ([x, y, z]: Vec3): Vec2 => ({
    x: x + (z + lift) * SHADOW_SLANT.x,
    y: (y + (z + lift) * SHADOW_SLANT.y) * CAMERA_SIN,
  });
  const backToFront = [...turned].sort(
    (a, b) => product(a.centre, TO_CAMERA) - product(b.centre, TO_CAMERA),
  );
  return {
    shadows: turned.map(({ points }) => convexHull(points.map(toShadow))),
    faces: backToFront.flatMap(({ faces, part: { color, blinkColor = color } }) =>
      faces
        .filter(({ normal }) => product(normal, TO_CAMERA) > 0)
        .map(({ points, normal }) => ({
          points: points.map(toScreen),
          color: shade(isLit ? blinkColor : color, normal),
        })),
    ),
  };
}

/**
 * How far a prop leans when it lies on the ground: until something above its base, such as the
 * canopy of a parasol, comes to rest.
 */
export function lyingTilt({ parts }: PropKind, yaw: number): number {
  const turnUpright = turnerFor({ heading: 0, yaw, tilt: 0 });
  const points = parts.flatMap(({ faces }) =>
    faces.flatMap((face) => face.points.map(turnUpright)),
  );
  const edge = Math.max(...points.filter(([, , z]) => z < 1).map(([x]) => x));
  const raised = points.filter(([, , z]) => z >= 1);
  return Math.min(...raised.map(([x, , z]) => Math.atan2(z, x - edge)));
}

type Turner = (point: Vec3) => Vec3;

function turnerFor({ heading, yaw, tilt }: Omit<PropPose, 'altitude'>): Turner {
  const ahead = headingToVector(heading);
  const left = turnLeft(ahead);
  const [yawCos, yawSin] = [Math.cos(yaw), Math.sin(yaw)];
  const [tiltCos, tiltSin] = [Math.cos(tilt), Math.sin(tilt)];
  return ([x, y, z]) => {
    const lean = x * yawCos - y * yawSin;
    const side = x * yawSin + y * yawCos;
    const forward = lean * tiltCos + z * tiltSin;
    return [
      ahead.x * forward + left.x * side,
      ahead.y * forward + left.y * side,
      z * tiltCos - lean * tiltSin,
    ];
  };
}

function turnPart(part: MeshPart, turn: Turner) {
  const faces = part.faces.map(({ points, normal }) => ({
    points: points.map(turn),
    normal: turn(normal),
  }));
  return {
    part,
    faces,
    points: faces.flatMap(({ points }) => points),
    centre: turn(part.centre),
  };
}

function product(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function shade(color: number, normal: Vec3): number {
  const brightness = Math.min(1, BASE_BRIGHTNESS + LIGHT_STRENGTH * product(normal, TO_LIGHT));
  const channel = (shift: number) => Math.round(((color >> shift) & 0xff) * brightness) << shift;
  return channel(16) | channel(8) | channel(0);
}
