import Phaser from 'phaser';

const NODE_NAME = 'BatchHandlerPaintwork';

/**
 * The sheets show paintwork in pure green, the key colour. How much greener a pixel is than red or
 * blue tells how much paint it shows, apart from reflections, dust, rust and bare metal over it.
 */
const PAINT_SHADER = `
vec4 applyPaint(vec4 pixel)
{
    float paint = max(0.0, pixel.g - max(pixel.r, pixel.b));
    vec3 withoutPaint = vec3(pixel.r, pixel.g - paint, pixel.b);
    return vec4(withoutPaint + paint * outTint.bgr, pixel.a) * outTint.a;
}`;

class PaintworkBatchHandler extends Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super(manager, { name: NODE_NAME });
    this.programManager.replaceAddition('Tint', {
      // Compiled shaders are kept by the names of their additions, so this one needs its own.
      name: 'Paintwork',
      additions: {
        fragmentHeader: PAINT_SHADER,
        fragmentProcess: 'fragColor = applyPaint(fragColor);',
      },
      tags: ['TINT'],
    });
  }
}

/** For the config of the game. */
export const PAINTWORK_NODES = { [NODE_NAME]: PaintworkBatchHandler };

/** Gives a sprite with a sheet in the key colour the colour of its tint instead. */
export function paintSprite(sprite: Phaser.GameObjects.Sprite, colour: number): void {
  sprite.setRenderNodeRole('BatchHandler', NODE_NAME).setTint(colour);
}
