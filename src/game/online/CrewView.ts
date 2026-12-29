import type Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { parseVehicleId } from '../../core/car/vehicles';
import { cssColour } from '../../core/colour';
import { crewColour } from '../../core/crew/crew';
import { playerName } from '../../i18n/current';
import type { GameRoom } from '../../online/gameRoom';
import { isModelLoaded } from '../car/vehicleModels';
import { VehicleSprite } from '../car/VehicleSprite';
import { depthForWorld } from '../world/depth';
import { HUD_DEPTH, HUD_TEXT_STYLE } from '../hud/hudStyle';

const NAME_HEIGHT_ABOVE_CAR = 58;
const AWAY_ALPHA = 0.45;

interface Figure {
  sprite: VehicleSprite;
  name: Phaser.GameObjects.Text;
}

/** Draws the cars of all players, with names over those of the others. */
export class CrewView {
  private readonly figures = new Map<string, Figure>();
  private drawnCars: ReadonlyMap<string, CarState> = new Map();

  constructor(private readonly scene: Phaser.Scene) {}

  get cars(): ReadonlyMap<string, CarState> {
    return this.drawnCars;
  }

  update(room: GameRoom | undefined, cars: ReadonlyMap<string, CarState>): void {
    this.drawnCars = cars;
    for (const [id, { sprite, name }] of this.figures) {
      if (cars.has(id) && room?.state.players.has(id)) continue;
      sprite.destroy();
      name.destroy();
      this.figures.delete(id);
    }
    for (const [id, car] of cars) {
      const player = room?.state.players.get(id);
      if (!player) continue;
      const vehicle = parseVehicleId(player.vehicle);
      if (!this.figures.has(id) && !isModelLoaded(this.scene, vehicle)) continue;
      const figure = this.figures.get(id) ?? this.addFigure(id);
      figure.sprite
        .show(vehicle, car, crewColour(player.colourNumber))
        .setDepth(depthForWorld(car.position));
      const alpha = player.isConnected ? 1 : AWAY_ALPHA;
      figure.sprite.setAlpha(alpha);
      const background = cssColour(crewColour(player.colourNumber));
      if (figure.name.style.backgroundColor !== background) {
        figure.name.setBackgroundColor(background);
      }
      figure.name
        .setText(playerName(player.name))
        .setPosition(figure.sprite.x, figure.sprite.y - NAME_HEIGHT_ABOVE_CAR)
        .setVisible(id !== room?.sessionId)
        .setAlpha(alpha);
    }
  }

  private addFigure(id: string): Figure {
    const name = this.scene.add
      .text(0, 0, '', {
        fontFamily: HUD_TEXT_STYLE.fontFamily,
        fontSize: '16px',
        fontStyle: 'bold',
        color: HUD_TEXT_STYLE.stroke,
        padding: { x: 7, y: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(HUD_DEPTH - 1);
    const figure = { sprite: new VehicleSprite(this.scene), name };
    this.figures.set(id, figure);
    return figure;
  }
}
