const glsl = (value: number) => value.toFixed(6);

/** The camera looks at the ground from 30°, see `core/iso`. */
const CAMERA_ELEVATION = Math.PI / 6;
/** Height in metres of the point in the middle of every picture. */
export const CAMERA_TARGET_HEIGHT = 0.8;
/** The key light, the same as `KLUCZ` in `tools/blender/blacha/styl.py`. */
const KEY_LIGHT = { x: -0.6, y: -0.25, z: 1.3 };

/** Turns a place on the vehicle, in metres, into one in its cell of the picture. */
const camera = `
uniform vec2 uHeading;
uniform float uFrame;
/* Middle and half of the side of the cell, from -1 to 1 across the whole picture. */
uniform vec3 uCell;

const vec2 CAMERA = vec2(${glsl(Math.sin(CAMERA_ELEVATION))}, ${glsl(Math.cos(CAMERA_ELEVATION))});

vec3 turned(vec3 v)
{
    return vec3(v.x * uHeading.x - v.y * uHeading.y, v.x * uHeading.y + v.y * uHeading.x, v.z);
}

/* From -1 to 1 across the cell. */
vec2 seenAt(vec3 world)
{
    float up = world.y * CAMERA.x + (world.z - ${glsl(CAMERA_TARGET_HEIGHT)}) * CAMERA.y;
    return vec2(world.x, up) * 2.0 / uFrame;
}`;

/** Dents are worked out from the place on the bodywork, so they turn together with it. */
const crush = `
/* Front left, front right, left, right; from 0 to 1. */
uniform vec4 uCrushAhead;
/* Rear left, rear right. */
uniform vec2 uCrushBehind;
/* Length and width of the vehicle in metres. */
uniform vec2 uSize;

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
    vec2 p = place.xy / (uSize * 0.5);
    float left = smoothstep(-0.9, 0.9, p.y);
    float front = mix(uCrushAhead.y, uCrushAhead.x, left) * smoothstep(0.3, 1.0, p.x);
    float rear = mix(uCrushBehind.y, uCrushBehind.x, left) * smoothstep(0.3, 1.0, -p.x);
    float side = mix(uCrushAhead.w, uCrushAhead.z, step(0.0, p.y));
    side *= smoothstep(0.25, 1.0, abs(p.y)) * (1.0 - smoothstep(0.25, 0.85, abs(p.x)));
    return vec2(max(front, rear), side);
}`;

/** A crushed vehicle only gets smaller. */
const dent = `
vec3 dented(vec3 place)
{
    /* Slower than the corners are apart, so that windows and stripes move along with the wall. */
    vec2 crush = crushAt(place) * (0.7 + 0.6 * noise(place * 1.3));
    return vec3(place.xy - crush * vec2(0.62, 0.34) * sign(place.xy), place.z);
}`;

const FARTHEST = 12;

export const bodyVertexShader = `
precision highp float;
attribute vec4 inPosition;
attribute vec4 inNormal;
attribute vec2 inTextureCoord;
uniform float uExtent;
varying vec3 vPlace;
varying vec3 vNormal;
varying vec2 vTextureCoord;
${camera}
${crush}
${dent}

void main()
{
    vPlace = inPosition.xyz * uExtent;
    vNormal = inNormal.xyz;
    /* Rows of an image are counted from its top. */
    vTextureCoord = inTextureCoord;
    /* What covers what stays as on a straight car, or the wall behind a window would show through. */
    vec3 straight = turned(vPlace);
    float towardCamera = straight.z * CAMERA.x - straight.y * CAMERA.y;
    gl_Position = vec4(uCell.xy + seenAt(turned(dented(vPlace))) * uCell.z, -towardCamera / ${glsl(FARTHEST)}, 1.0);
}`;

/**
 * The light of the Blender scene in `_oswietl` of `tools/blender/blacha/baza.py`: a sun, a weaker
 * one, a sky that is brighter higher up, and two softboxes that shine in the paint. The textures
 * hold linear shares, apart from the colour, and how much of the sky each place sees.
 *
 * Paintwork is pure green in the texture, the key colour. How much greener a pixel is than red or
 * blue tells how much paint it shows, apart from dust, rust and bare metal over it.
 */
export const bodyFragmentShader = `
precision highp float;
uniform sampler2D uColour;
uniform sampler2D uSurface;
uniform vec3 uPaint;
varying vec3 vPlace;
varying vec3 vNormal;
varying vec2 vTextureCoord;
${camera}
${crush}

const vec3 TO_CAMERA = vec3(0.0, -${glsl(Math.cos(CAMERA_ELEVATION))}, ${glsl(Math.sin(CAMERA_ELEVATION))});
const vec3 TO_SUN = vec3(${unit(KEY_LIGHT.x, KEY_LIGHT.y, KEY_LIGHT.z)});
const vec3 TO_FILL = vec3(${unit(0.9, -0.8, 0.6)});
const vec3 TO_SOFTBOX = vec3(${unit(-0.3, 0.35, 1)});
const vec3 TO_SIDE_SOFTBOX = vec3(${unit(0.75, -0.35, 0.6)});
const float SUN = 2.3;
const float FILL = 0.25;
const float SOFTBOX = 3.5;
/* Solid angles. */
const float SOFTBOX_SIZE = 0.53;
const float SIDE_SOFTBOX_SIZE = 0.25;
const float EXPOSURE = 0.683;
const float PI = 3.141593;
const vec3 BARE_METAL = vec3(0.342, 0.380, 0.406);
const vec3 RUST = vec3(0.214, 0.047, 0.013);

vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
vec3 toScreen(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }

float sky(float up) { return mix(0.14, 0.75, clamp((up + 0.05) / 0.8, 0.0, 1.0)); }

/* A light of some size in a reflection, blurred by the roughness of the surface. */
float glare(vec3 reflected, vec3 toLight, float size, float strength, float blur)
{
    float spread = size + blur;
    return strength * size / spread * exp(2.0 * PI / spread * (dot(reflected, toLight) - 1.0) * 0.8);
}

/* Rough surfaces mix what they reflect until it is no different from lit, the light they catch. */
float mirrored(vec3 reflected, float roughness, float open, float lit)
{
    float alpha = roughness * roughness;
    float blur = 2.8 * PI * alpha * alpha + 0.004;
    float ground = smoothstep(-0.15 - roughness * 0.5, 0.05 + roughness * 0.5, reflected.z);
    float light = mix(0.13, sky(mix(reflected.z, 0.5, roughness * 0.5)), ground);
    light += glare(reflected, TO_SOFTBOX, SOFTBOX_SIZE, SOFTBOX, blur);
    light += glare(reflected, TO_SIDE_SOFTBOX, SIDE_SOFTBOX_SIZE, SOFTBOX, blur);
    light += min(4.0, glare(reflected, TO_SUN, 0.004, SUN / 0.004, blur));
    return mix(light * open, lit / PI, smoothstep(0.3, 0.8, roughness));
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

void main()
{
    vec3 texel = toLinear(texture2D(uColour, vTextureCoord).rgb);
    vec3 surface = texture2D(uSurface, vTextureCoord).rgb;
    float roughness = max(surface.g, 0.05);
    float metalness = surface.b;
    float paint = max(0.0, texel.g - max(texel.r, texel.b));
    vec3 withoutPaint = vec3(texel.r, texel.g - paint, texel.b);
    vec3 paintColour = uPaint;
    float relief = 1.0;
    float depth = 0.0;

    vec2 crush = crushAt(vPlace);
    float extent = min(1.0, max(crush.x, crush.y));
    if (extent > 0.0)
    {
        vec3 toLight = vec3(
            TO_SUN.x * uHeading.x + TO_SUN.y * uHeading.y,
            TO_SUN.y * uHeading.x - TO_SUN.x * uHeading.y,
            TO_SUN.z);
        float crumple = crumpleAt(vPlace);
        float slope = crumple - crumpleAt(vPlace + toLight * 0.12);
        float fold = 1.0 - smoothstep(0.0, 0.2, crumple);
        float worn = extent * 0.28 + noise(vPlace * 6.5) * 0.5 + fold * 0.36;
        float isHit = step(0.02, extent);
        paintColour = mix(paintColour, RUST, smoothstep(0.69, 0.73, worn) * isHit * 0.8);
        paintColour = mix(paintColour, BARE_METAL, smoothstep(0.74, 0.78, worn) * isHit);
        depth = smoothstep(0.0, 0.6, extent);
        relief = 1.0 + clamp(slope * 2.4, -0.45, 0.5) * depth;
        relief *= 1.0 - 0.3 * depth * fold;
        relief *= relief;
        roughness = mix(roughness, max(roughness, 0.55), depth);
    }

    vec3 colour = withoutPaint + paint * paintColour;
    /* Pressed tin is never quite flat, which shows in what it reflects. */
    vec3 wave = sin(vPlace.yzx * 3.1 + vPlace.zxy * 1.7) * 0.06 * step(0.02, paint);
    vec3 normal = normalize(turned(normalize(vNormal) + wave));
    vec3 reflected = reflect(-TO_CAMERA, normal);
    /* Dents bring to light what was covered. */
    float seen = max(surface.r, 0.35 * depth);
    float open = clamp(seen / (0.5 + 0.5 * normal.z), 0.0, 1.0);
    float sunlit = smoothstep(0.25, 0.7, open);

    float lit = SUN * max(dot(normal, TO_SUN), 0.0) * sunlit;
    lit += FILL * max(dot(normal, TO_FILL), 0.0) * open;
    lit += SOFTBOX * SOFTBOX_SIZE * max(dot(normal, TO_SOFTBOX), 0.0) * open;
    lit += SOFTBOX * SIDE_SOFTBOX_SIZE * max(dot(normal, TO_SIDE_SOFTBOX), 0.0) * open;
    lit += PI * 0.5 * seen;

    float grazing = pow(1.0 - max(dot(normal, TO_CAMERA), 0.0), 5.0);
    vec3 shine = mix(vec3(0.04), colour, metalness);
    shine += (1.0 - shine) * grazing * (1.0 - roughness);
    vec3 light = colour * (1.0 - metalness) * lit / PI;
    light += shine * mirrored(reflected, roughness, open, lit);
    float lacquer = (1.0 - metalness) * smoothstep(0.65, 0.3, roughness);
    light += lacquer * (0.06 + 0.94 * grazing) * mirrored(reflected, 0.1, open, lit);
    gl_FragColor = vec4(toScreen(light * EXPOSURE * relief), 1.0);
}`;

/** The vehicle flattened on the ground along the light, as `NA_ZIEMIE` does in Blender. */
export const shadowVertexShader = `
precision highp float;
attribute vec4 inPosition;
uniform float uExtent;
varying vec2 vInCell;
${camera}
${crush}
${dent}

void main()
{
    vec3 world = turned(dented(inPosition.xyz * uExtent));
    vec2 onGround = world.xy - world.z * vec2(${glsl(KEY_LIGHT.x / KEY_LIGHT.z)}, ${glsl(KEY_LIGHT.y / KEY_LIGHT.z)});
    vInCell = seenAt(vec3(onGround, 0.0));
    /* All as far away as can be, so each pixel is darkened once and the vehicle covers it. */
    gl_Position = vec4(uCell.xy + vInCell * uCell.z, 0.999, 1.0);
}`;

export const shadowFragmentShader = `
precision highp float;
varying vec2 vInCell;

const vec4 SHADOW = vec4(0.086, 0.133, 0.180, 1.0) * 0.45;

void main()
{
    /* A long shadow fades out before the edge of the picture. */
    vec2 inside = smoothstep(vec2(1.0), vec2(0.9), abs(vInCell));
    gl_FragColor = SHADOW * min(inside.x, inside.y);
}`;

function unit(x: number, y: number, z: number): string {
  const length = Math.hypot(x, y, z);
  return [x, y, z].map((value) => glsl(value / length)).join(', ');
}
