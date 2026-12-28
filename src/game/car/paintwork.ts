import Phaser from 'phaser';
import { NO_DAMAGE, toSteps, type Damage } from '../../core/car/damage';
import { bodyworkFunctions, damageVariables, dentShaderInputs } from './bodyworkShader';
import { MODELS, type ModelId } from './vehicleSheets';

const { RenderNodes } = Phaser.Renderer.WebGL;
type RenderNodeManager = Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager;
type GLTexture = Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;

const BATCH_NODE = 'BatchHandlerPaintwork';
const SUBMITTER_NODE = 'SubmitterPaintwork';
const HEIGHTS_TEXTURE_UNIT = 1;

/** A vehicle's damage in the two numbers that the graphics card gets with each corner of a sprite. */
interface Dents {
  /** Front left, front right, left and right, with a byte for each. */
  ahead: number;
  /** The place of the model among `MODELS`, rear left and rear right. */
  modelAndRear: number;
}

const dentsOf = new WeakMap<Phaser.GameObjects.GameObject, Dents>();
const NO_DENTS: Dents = { ahead: 0, modelAndRear: 0 };

/** Draws sprites of vehicles in the colour of their tint, dented as `dentsOf` tells. */
class PaintworkBatchHandler extends RenderNodes.BatchHandlerQuad {
  private dents = NO_DENTS;
  private heights: GLTexture | undefined;
  private readonly corners = new Uint32Array(8);

  constructor(manager: RenderNodeManager) {
    super(manager, { name: BATCH_NODE });
    this.programManager.replaceAddition('Tint', {
      // Compiled shaders are kept by the names of their additions, so this one needs its own.
      name: 'Paintwork',
      additions: {
        outVariables: damageVariables,
        vertexHeader: `uniform vec3 uBodies[${MODELS.length}];`,
        vertexProcess: dentShaderInputs,
        fragmentHeader: bodyworkFunctions,
        texCoord: 'texCoord = dentedTexCoord(texCoord);',
        fragmentProcess: 'fragColor = applyBodywork(fragColor, texCoord);',
      },
      tags: ['TINT'],
    });
    this.programManager.setUniform('uHeights', HEIGHTS_TEXTURE_UNIT);
    this.programManager.setUniform(
      'uBodies[0]',
      MODELS.flatMap(({ length, width, frameMetres }) => [length, width, frameMetres]),
    );
  }

  /** Call before a sprite is added to the batch. */
  prepare(sprite: Phaser.GameObjects.GameObject): void {
    this.dents = dentsOf.get(sprite) ?? NO_DENTS;
    const { texture } = sprite as Phaser.GameObjects.Sprite;
    this.heights = texture.dataSource[0]?.glTexture ?? undefined;
  }

  override batchQuad(
    ...[context, texture, quad, uvSource, tints, options]: Parameters<
      Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad['batchQuad']
    >
  ): void {
    this.corners.set(tints);
    this.corners.fill(this.dents.ahead, 4);
    super.batchQuad(context, texture, quad, uvSource, this.corners, options);
  }

  override batchTextures(sheet: GLTexture): number {
    if (this.currentBatchEntry.texture[0] !== sheet) {
      this.pushCurrentBatchEntry();
      const entry = this.currentBatchEntry;
      entry.texture[0] = sheet;
      if (this.heights) entry.texture[HEIGHTS_TEXTURE_UNIT] = this.heights;
      // Counts only the sheets, as another count would need another shader.
      entry.unit = 1;
    }
    return this.dents.modelAndRear;
  }
}

class PaintworkSubmitter extends RenderNodes.SubmitterQuad {
  constructor(manager: RenderNodeManager) {
    super(manager, { name: SUBMITTER_NODE });
  }

  override run(...args: Parameters<Phaser.Renderer.WebGL.RenderNodes.SubmitterQuad['run']>): void {
    const [, sprite] = args;
    (this.manager.getNode(BATCH_NODE) as PaintworkBatchHandler).prepare(sprite);
    super.run(...args);
  }
}

/** For the config of the game. */
export const PAINTWORK_NODES = {
  [BATCH_NODE]: PaintworkBatchHandler,
  [SUBMITTER_NODE]: PaintworkSubmitter,
};

/** Gives a sprite with a sheet in the key colour the colour of its tint instead. */
export function paintSprite(sprite: Phaser.GameObjects.Sprite, colour: number): void {
  sprite
    .setRenderNodeRole('BatchHandler', BATCH_NODE)
    .setRenderNodeRole('Submitter', SUBMITTER_NODE)
    .setTint(colour);
}

/** Dents a sprite that `paintSprite` has painted. */
export function dentSprite(
  sprite: Phaser.GameObjects.Sprite,
  model: ModelId,
  damage: Damage = NO_DAMAGE,
): void {
  const [frontLeft, frontRight, left, right, rearLeft, rearRight] = [
    damage.frontLeft,
    damage.frontRight,
    damage.left,
    damage.right,
    damage.rearLeft,
    damage.rearRight,
  ].map(toSteps) as [number, number, number, number, number, number];
  const modelIndex = MODELS.findIndex(({ id }) => id === model);
  dentsOf.set(sprite, {
    ahead: (frontLeft | (frontRight << 8) | (left << 16) | (right << 24)) >>> 0,
    modelAndRear: (modelIndex << 16) | (rearLeft << 8) | rearRight,
  });
}
