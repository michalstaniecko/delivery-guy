import Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { SIMULATION } from '../../core/car/simulation';
import { worldToScreen } from '../../core/iso';
import { isModelLoaded, modelSize, type ModelId } from './vehicleModels';
import { CAMERA_TARGET_HEIGHT } from './vehicleShaders';
import {
  PICTURE_PIXELS_PER_METRE,
  studioOf,
  type Picture,
  type VehicleStudio,
} from './VehicleStudio';

const DISPLAY_SCALE = SIMULATION.pixelsPerMetre / PICTURE_PIXELS_PER_METRE;
/** Makes the marker about as long as a car. */
const MISSING_MODEL_SCALE = 1.5;
const CAMERA_ELEVATION = Math.PI / 6;

/** A vehicle in the 2D city: a picture of its 3D model, kept in sync with a simulated `CarState`. */
export class VehicleSprite extends Phaser.GameObjects.Image {
  private readonly studio: VehicleStudio;
  private picture: Picture | undefined;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0, '__DEFAULT');
    this.studio = studioOf(scene);
    this.setVisible(false);
    scene.add.existing(this);
  }

  /** Keeps showing the previous model until the files of a newly chosen one arrive. */
  show(wanted: ModelId, car: CarState, paint: number): this {
    const { x, y } = worldToScreen(car.position);
    this.setPosition(x, y);
    const model = isModelLoaded(this.scene, wanted) ? wanted : this.picture?.model;
    if (this.studio.isClosed) return this;
    if (!model) return this.markMissing();
    const picture = this.pictureOf(model);
    const { heading, damage } = car;
    const shownPaint = model === wanted ? paint : (picture.look?.paint ?? paint);
    this.studio.photograph(picture, { model, heading, paint: shownPaint, damage });
    return this.setVisible(true);
  }

  /** Makes room for the pictures of other vehicles. */
  hide(): this {
    this.dropPicture();
    return this.setVisible(false);
  }

  override destroy(fromScene?: boolean): void {
    this.dropPicture();
    super.destroy(fromScene);
  }

  /** What others can crash into has to be seen, also when its files could not be downloaded. */
  private markMissing(): this {
    return this.setTexture('__MISSING').setScale(MISSING_MODEL_SCALE).setVisible(true);
  }

  private pictureOf(model: ModelId): Picture {
    if (this.picture?.model === model) return this.picture;
    this.dropPicture();
    this.picture = this.studio.reserve(model);
    const { texture, frame } = this.picture;
    const targetAboveGround = CAMERA_TARGET_HEIGHT * Math.cos(CAMERA_ELEVATION);
    this.setTexture(texture, frame).setScale(DISPLAY_SCALE);
    this.setOrigin(0.5, 0.5 + targetAboveGround / modelSize(model).frame);
    return this.picture;
  }

  private dropPicture(): void {
    if (this.picture) this.studio.release(this.picture);
    this.picture = undefined;
  }
}
