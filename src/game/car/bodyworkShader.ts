import { FRAMES_PER_ROW, VEHICLE_DIRECTIONS } from './vehicleSheets';

/** Height in metres that is white in the `-heights` sheets, see `NAJWYZSZE_AUTO` in `styl.py`. */
const HEIGHT_RANGE = 4;
/** Height in metres of the point in the middle of every frame, see `WYSOKOSC_CELU` in `auta.py`. */
const CAMERA_TARGET_HEIGHT = 0.8;

const glsl = (value: number) => value.toFixed(6);

/** `inTintEffect` and `inTexDatum` have no use of their own here, so they carry the damage. */
export const dentShaderInputs = `
/* Drawn a little deeper than it is, as from this far away small dents would not show. */
outCrushAhead = pow(inTintEffect, vec4(0.65));
float outModel = floor(inTexDatum / 65536.0);
float outRear = inTexDatum - outModel * 65536.0;
outCrushBehind = pow(vec2(floor(outRear / 256.0), mod(outRear, 256.0)) / 255.0, vec2(0.65));
outBody = uBodies[int(outModel + 0.5)];`;

export const damageVariables = `
/* Front left, front right, left, right; from 0 to 1. */
varying vec4 outCrushAhead;
/* Rear left, rear right. */
varying vec2 outCrushBehind;
/* Length and width of the vehicle, and width of the ground in a frame, in metres. */
varying vec3 outBody;`;

/**
 * The sheets show paintwork in pure green, the key colour. How much greener a pixel is than red or
 * blue tells how much paint it shows, apart from reflections, dust, rust and bare metal over it.
 *
 * Dents are worked out from the place on the vehicle that a pixel shows. The heights tell how far
 * above the ground it is, and together with the angle of the camera that gives all the rest. So a
 * dent stays where it is on the bodywork, whichever way the vehicle turns.
 */
export const bodyworkFunctions = `
uniform sampler2D uHeights;

const vec2 FRAMES = vec2(${glsl(FRAMES_PER_ROW)}, ${glsl(VEHICLE_DIRECTIONS / FRAMES_PER_ROW)});
const vec2 CAMERA = vec2(0.5, 0.866025);
const vec3 TO_LIGHT = vec3(-0.41, -0.17, 0.89);
/* The shadow in the frame is see-through. */
const float SOLID = 0.6;
const vec3 BARE_METAL = vec3(0.62, 0.65, 0.67);
const vec3 RUST = vec3(0.50, 0.24, 0.12);

bool isDented()
{
    return dot(outCrushAhead, vec4(1.0)) + outCrushBehind.x + outCrushBehind.y > 0.0;
}

vec2 headingAt(vec2 texCoord)
{
    vec2 cell = floor(vec2(texCoord.x, 1.0 - texCoord.y) * FRAMES);
    float angle = (cell.y * FRAMES.x + cell.x) * ${glsl((2 * Math.PI) / VEHICLE_DIRECTIONS)};
    return vec2(cos(angle), sin(angle));
}

/* Metres ahead of the middle of the vehicle, to its left, and above the ground. */
vec3 placeAt(vec2 texCoord, vec2 heading)
{
    vec2 inFrame = (fract(vec2(texCoord.x, 1.0 - texCoord.y) * FRAMES) - 0.5) * outBody.z;
    float height = texture2D(uHeights, texCoord).r * ${glsl(HEIGHT_RANGE)};
    float away = (-inFrame.y - (height - ${glsl(CAMERA_TARGET_HEIGHT)}) * CAMERA.y) / CAMERA.x;
    return vec3(
        inFrame.x * heading.x + away * heading.y,
        away * heading.x - inFrame.x * heading.y,
        height
    );
}

float hash(vec3 p)
{
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
}

/* Straight between its corners, as bent tin is, rather than smooth like clay. */
float noise(vec3 p)
{
    vec3 cell = floor(p);
    vec3 t = p - cell;
    cell += 100.0;
    vec2 e = vec2(0.0, 1.0);
    return mix(
        mix(mix(hash(cell), hash(cell + e.yxx), t.x),
            mix(hash(cell + e.xyx), hash(cell + e.yyx), t.x), t.y),
        mix(mix(hash(cell + e.xxy), hash(cell + e.yxy), t.x),
            mix(hash(cell + e.xyy), hash(cell + e.yyy), t.x), t.y),
        t.z);
}

/* How far the bodywork is crushed at a place: from the front or the rear, and from the sides. */
vec2 crushAt(vec3 place)
{
    vec2 p = place.xy / (outBody.xy * 0.5);
    float left = smoothstep(-0.9, 0.9, p.y);
    float front = mix(outCrushAhead.y, outCrushAhead.x, left) * smoothstep(0.3, 1.0, p.x);
    float rear = mix(outCrushBehind.y, outCrushBehind.x, left) * smoothstep(0.3, 1.0, -p.x);
    float side = mix(outCrushAhead.w, outCrushAhead.z, step(0.0, p.y));
    side *= smoothstep(0.25, 1.0, abs(p.y)) * (1.0 - smoothstep(0.25, 0.85, abs(p.x)));
    return vec2(max(front, rear), side);
}

/* Crumpled tin: flat facets that meet at sharp folds, where it is 0. */
float crumpleAt(vec3 place)
{
    /* Turned, so that the folds do not run along the bodywork. */
    vec3 p = mat3(0.8, 0.48, -0.36, -0.6, 0.64, -0.48, 0.0, 0.6, 0.8) * place;
    float coarse = abs(noise(p * 1.7) * 2.0 - 1.0);
    float fine = abs(noise(p * 3.9 + 7.0) * 2.0 - 1.0);
    return coarse * 0.8 + fine * 0.2;
}

/* Shows bodywork from further out, so that the outline gives way where it is crushed. */
vec2 dentedTexCoord(vec2 texCoord)
{
    if (!isDented()) return texCoord;
    vec2 heading = headingAt(texCoord);
    vec3 place = placeAt(texCoord, heading);
    vec2 crush = crushAt(place) * (0.65 + 0.7 * noise(place * 2.6));
    vec2 inward = crush * vec2(0.62, 0.34) * sign(place.xy);
    vec2 onGround = vec2(
        inward.x * heading.x - inward.y * heading.y,
        inward.x * heading.y + inward.y * heading.x
    );
    vec2 moved = texCoord + onGround * vec2(1.0, CAMERA.x) / outBody.z / FRAMES;
    /* Never into the next frame of the sheet. */
    vec2 cell = floor(texCoord * FRAMES);
    moved = clamp(moved, (cell + 0.01) / FRAMES, (cell + 0.99) / FRAMES);
    /* A crushed vehicle only gets smaller, so nothing solid shows up where there was none. */
    float alpha = getTexture(texCoord).a;
    return alpha < SOLID && getTexture(moved).a > alpha ? texCoord : moved;
}

vec4 applyBodywork(vec4 pixel, vec2 texCoord)
{
    float paint = max(0.0, pixel.g - max(pixel.r, pixel.b));
    vec3 withoutPaint = vec3(pixel.r, pixel.g - paint, pixel.b);
    vec3 colour = withoutPaint + paint * outTint.bgr;
    if (isDented() && pixel.a > SOLID)
    {
        vec2 heading = headingAt(texCoord);
        vec3 place = placeAt(texCoord, heading);
        vec2 crush = crushAt(place);
        float extent = min(1.0, max(crush.x, crush.y));
        vec3 toLight = vec3(
            TO_LIGHT.x * heading.x + TO_LIGHT.y * heading.y,
            TO_LIGHT.y * heading.x - TO_LIGHT.x * heading.y,
            TO_LIGHT.z
        );
        float crumple = crumpleAt(place);
        float relief = crumple - crumpleAt(place + toLight * 0.12);
        float fold = 1.0 - smoothstep(0.0, 0.2, crumple);
        float worn = extent * 0.28 + noise(place * 6.5) * 0.5 + fold * 0.36;
        float isHit = step(0.02, extent);
        vec3 metal = mix(outTint.bgr, RUST, smoothstep(0.69, 0.73, worn) * isHit * 0.8);
        metal = mix(metal, BARE_METAL, smoothstep(0.74, 0.78, worn) * isHit);
        colour = withoutPaint + paint * metal;
        float depth = smoothstep(0.0, 0.6, extent);
        colour *= 1.0 + clamp(relief * 2.4, -0.45, 0.5) * depth;
        colour *= 1.0 - 0.3 * depth * fold;
        colour = clamp(colour, 0.0, pixel.a);
    }
    return vec4(colour, pixel.a) * outTint.a;
}`;
