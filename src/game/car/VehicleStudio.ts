import Phaser from 'phaser';
import { isSameDamage, type Damage } from '../../core/car/damage';
import { CellGrid, type Cell } from '../../core/models/cellGrid';
import { parseVehicleMesh, type MeshData } from '../../core/models/glb';
import { colourKey, meshKey, modelSize, surfaceKey, type ModelId } from './vehicleModels';
import {
  bodyFragmentShader,
  bodyVertexShader,
  shadowFragmentShader,
  shadowVertexShader,
} from './vehicleShaders';

type Program = Phaser.Renderer.WebGL.Wrappers.WebGLProgramWrapper;
type VertexArray = Phaser.Renderer.WebGL.Wrappers.WebGLVAOWrapper;
type GLTexture = Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;
/** Its type leaves out that nothing may be in use as well. */
type GLState = Phaser.Types.Renderer.WebGL.WebGLGlobalParameters;
type LayoutWrapper = Phaser.Renderer.WebGL.Wrappers.WebGLVertexBufferLayoutWrapper;
type BufferLayout = Phaser.Types.Renderer.WebGL.WebGLAttributeBufferLayout;

/** The type of the library asks for a program as well, which the class itself does not take. */
const LayoutWrapper = Phaser.Renderer.WebGL.Wrappers
  .WebGLVertexBufferLayoutWrapper as unknown as new (
  renderer: Phaser.Renderer.WebGL.WebGLRenderer,
  layout: BufferLayout,
  buffer: Phaser.Renderer.WebGL.Wrappers.WebGLBufferWrapper,
) => LayoutWrapper;

/** Twice as many as the usual camera shows, which smooths the edges. */
export const PICTURE_PIXELS_PER_METRE = 256 / 6;
/** Room for 16 cars or 4 lorries; another page is added when more of them are in view. */
const PAGE_PIXELS = 1024;
const UNIT_PIXELS = 64;
/** Turning by less moves no part of a vehicle by a tenth of a pixel on the screen. */
const VISIBLE_TURN = 0.002;

/** All that a picture of a vehicle depends on. */
export interface Look {
  model: ModelId;
  heading: number;
  paint: number;
  damage: Damage;
}

/** A picture of one vehicle, drawn again whenever its look changes. */
export interface Picture {
  readonly model: ModelId;
  readonly texture: string;
  readonly frame: string;
  readonly page: Page;
  readonly cell: Cell;
  look: Look | undefined;
}

interface Page {
  texture: string;
  grid: CellGrid;
  context: Phaser.Renderer.WebGL.DrawingContext;
}

interface Drawable {
  program: Program;
  vertices: VertexArray;
  indexCount: number;
  textures: GLTexture[];
}

interface UploadedModel {
  extent: number;
  body: Drawable;
  shadow: Drawable;
}

const studios = new WeakMap<Phaser.Game, VehicleStudio>();

/** The one that all scenes of a game share. */
export function studioOf({ game }: Phaser.Scene): VehicleStudio {
  const studio = studios.get(game) ?? new VehicleStudio(game);
  studios.set(game, studio);
  return studio;
}

/**
 * Takes pictures of the 3D models of vehicles, which sprites then show in the 2D city. A vehicle
 * that drives straight on keeps its picture, so it costs no more than any other sprite.
 */
export class VehicleStudio {
  private readonly renderer: Phaser.Renderer.WebGL.WebGLRenderer;
  private readonly bodyProgram: Program;
  private readonly shadowProgram: Program;
  private readonly pages: Page[] = [];
  private readonly models = new Map<ModelId, UploadedModel>();
  private readonly pictures = new Set<Picture>();

  constructor(private readonly game: Phaser.Game) {
    const { renderer } = game;
    if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) {
      throw new Error('The game needs WebGL to draw vehicles');
    }
    this.renderer = renderer;
    this.bodyProgram = renderer.createProgram(bodyVertexShader, bodyFragmentShader);
    this.bodyProgram.setUniform('uColour', 0);
    this.bodyProgram.setUniform('uSurface', 1);
    this.shadowProgram = renderer.createProgram(shadowVertexShader, shadowFragmentShader);
    // Phones take the graphics card away from an app in the background, along with the pictures.
    renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, () => {
      for (const picture of this.pictures) picture.look = undefined;
    });
  }

  /** Nothing can be drawn between the loss of the graphics card and its return. */
  get isClosed(): boolean {
    return this.renderer.contextLost || this.renderer.gl.isContextLost();
  }

  /** Room for a picture; give it back with `release`. */
  reserve(model: ModelId): Picture {
    const size = Math.ceil((modelSize(model).frame * PICTURE_PIXELS_PER_METRE) / UNIT_PIXELS);
    for (const page of this.pages) {
      const cell = page.grid.take(size);
      if (cell) return this.addPicture(model, page, cell);
    }
    const page = this.addPage();
    return this.addPicture(model, page, page.grid.take(size)!);
  }

  release(picture: Picture): void {
    if (this.pictures.delete(picture)) picture.page.grid.release(picture.cell);
  }

  photograph(picture: Picture, look: Look): void {
    if (picture.look && !looksDifferent(picture.look, look)) return;
    picture.look = look;
    const { context } = picture.page;
    const { x, y, size } = pixelsOf(picture.cell);
    context.setScissorBox(x, y, size, size);
    context.use();
    this.setTheScene(picture, look);
    const { body, shadow } = this.modelOf(look.model);
    this.renderer.glWrapper.updateDepthTest({ depthTest: true });
    this.draw(shadow, context);
    this.draw(body, context);
    // Nothing else in the game knows of depth.
    this.renderer.glWrapper.updateDepthTest({ depthTest: false });
    context.release();
  }

  private setTheScene({ cell }: Picture, { model, heading, paint, damage }: Look): void {
    const { x, y, size } = pixelsOf(cell);
    const { length, width, frame } = modelSize(model);
    const half = size / PAGE_PIXELS;
    const colour = Phaser.Display.Color.IntegerToRGB(paint);
    const uniforms = {
      uExtent: this.modelOf(model).extent,
      uHeading: [Math.cos(heading), Math.sin(heading)],
      uFrame: frame,
      uCell: [(2 * x) / PAGE_PIXELS + half - 1, 1 - (2 * y) / PAGE_PIXELS - half, half],
      uSize: [length, width],
      uCrushAhead: [damage.frontLeft, damage.frontRight, damage.left, damage.right].map(deepened),
      uCrushBehind: [damage.rearLeft, damage.rearRight].map(deepened),
      uPaint: [colour.r, colour.g, colour.b].map((value) => (value / 255) ** 2.2),
    };
    for (const [name, value] of Object.entries(uniforms)) {
      this.bodyProgram.setUniform(name, value);
      this.shadowProgram.setUniform(name, value);
    }
  }

  private draw(
    { program, vertices, indexCount, textures }: Drawable,
    context: Phaser.Renderer.WebGL.DrawingContext,
  ): void {
    const { TRIANGLES } = this.renderer.gl;
    this.renderer.drawElements(context, textures, program, vertices, indexCount, 0, TRIANGLES);
  }

  private modelOf(id: ModelId): UploadedModel {
    const known = this.models.get(id);
    if (known) return known;
    const { extent, body, shadow } = parseVehicleMesh(
      this.game.cache.binary.get(meshKey(id)) as ArrayBuffer,
    );
    const textures = [colourKey(id), surfaceKey(id)].map(
      (key) => this.game.textures.getFrame(key)!.glTexture!,
    );
    const model = {
      extent,
      body: this.upload(this.bodyProgram, body, textures, [
        this.layout('inPosition', 4, 'SHORT', body.positions),
        this.layout('inNormal', 4, 'BYTE', body.normals),
        this.layout('inTextureCoord', 2, 'UNSIGNED_SHORT', body.textureCoords),
      ]),
      shadow: this.upload(
        this.shadowProgram,
        shadow,
        [],
        [this.layout('inPosition', 4, 'SHORT', shadow.positions)],
      ),
    };
    this.models.set(id, model);
    return model;
  }

  private upload(
    program: Program,
    { indices }: MeshData,
    textures: GLTexture[],
    layouts: LayoutWrapper[],
  ): Drawable {
    const { renderer } = this;
    // The last one used would otherwise lose its own index buffer to the new one.
    renderer.glWrapper.updateVAO({ vao: null } as unknown as GLState);
    const indexBuffer = renderer.createIndexBuffer(bufferOf(indices), renderer.gl.STATIC_DRAW);
    const vertices = renderer.createVAO(program, indexBuffer, layouts as unknown as BufferLayout[]);
    return { program, vertices, indexCount: indices.length, textures };
  }

  private layout(
    name: string,
    size: number,
    type: 'BYTE' | 'SHORT' | 'UNSIGNED_SHORT',
    values: Int8Array | Int16Array | Uint16Array,
  ): LayoutWrapper {
    const { renderer } = this;
    const usage = renderer.gl.STATIC_DRAW;
    const attributes = [{ name, size, type, normalized: true, offset: 0 }];
    return new LayoutWrapper(
      renderer,
      {
        usage,
        count: values.length / size,
        stride: 0,
        // The type of the library describes one attribute, although it takes a list.
        layout: attributes as unknown as BufferLayout['layout'],
      },
      renderer.createVertexBuffer(bufferOf(values), usage),
    );
  }

  private addPicture(model: ModelId, page: Page, cell: Cell): Picture {
    const { x, y, size } = pixelsOf(cell);
    const texture = this.game.textures.get(page.texture);
    const frame = `${x}-${y}-${size}`;
    if (!texture.has(frame)) texture.add(frame, 0, x, y, size, size);
    const picture = { model, texture: page.texture, frame, page, cell, look: undefined };
    this.pictures.add(picture);
    return picture;
  }

  private addPage(): Page {
    const context = new Phaser.Renderer.WebGL.DrawingContext(this.renderer, {
      width: PAGE_PIXELS,
      height: PAGE_PIXELS,
      depthBuffer: true,
    });
    const texture = `vehicles-${this.pages.length}`;
    this.game.textures.addGLTexture(texture, context.texture!);
    const page = { texture, grid: new CellGrid(PAGE_PIXELS / UNIT_PIXELS), context };
    this.pages.push(page);
    return page;
  }
}

/** Drawn a little deeper than it is, as from this far away small dents would not show. */
const deepened = (extent: number) => extent ** 0.65;

const pixelsOf = ({ x, y, size }: Cell) => ({
  x: x * UNIT_PIXELS,
  y: y * UNIT_PIXELS,
  size: size * UNIT_PIXELS,
});

const bufferOf = ({ buffer }: ArrayBufferView) => buffer as ArrayBuffer;

function looksDifferent(before: Look, after: Look): boolean {
  return (
    before.model !== after.model ||
    before.paint !== after.paint ||
    !isSameDamage(before.damage, after.damage) ||
    Math.abs(before.heading - after.heading) > VISIBLE_TURN
  );
}
