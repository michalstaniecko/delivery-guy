import Phaser from 'phaser';
import { formatClock } from '../../core/delivery/clock';
import { SCORE_RULES, type ShiftResult } from '../../core/delivery/score';
import type { ShiftPhase } from '../../core/delivery/shift';
import { HUD_DEPTH, HUD_TEXT_STYLE } from '../hud/hudStyle';
import { DELIVERY_COLOURS } from './deliveryStyle';

const PANEL_DEPTH = HUD_DEPTH + 1;
const START_PANEL = { width: 520, height: 170 } as const;
const RESULT_PANEL = { width: 440, height: 330 } as const;
/** Keeps the start panel above the car, which stands in the middle of the window. */
const START_PANEL_HEIGHT_FRACTION = 0.27;

/** The rules shown before the shift and the result shown after it. */
export class ShiftPanels {
  private readonly start: Phaser.GameObjects.Container;
  private readonly result: Phaser.GameObjects.Container;
  private readonly title: Phaser.GameObjects.Text;
  private readonly summary: Phaser.GameObjects.Text;
  private readonly stars: Phaser.GameObjects.Star[];

  constructor(
    private readonly scene: Phaser.Scene,
    onRestart: () => void,
  ) {
    this.start = this.createPanel(START_PANEL, [
      this.text(-52, 'Rozwieź wszystkie paczki w 3 minuty', 28),
      this.text(-4, 'Zatrzymaj się na polu adresu, żeby oddać paczkę.', 18),
      this.text(48, 'Naciśnij ↑, żeby ruszyć', 20, '#f4d27a'),
    ]);

    this.title = this.text(-126, '', 28);
    this.stars = [-80, 0, 80].map((x) => scene.add.star(x, -62, 5, 14, 32));
    this.summary = this.text(28, '', 20).setAlign('center').setLineSpacing(6);
    const restart = this.text(122, 'Jeszcze raz (R)', 22, '#1d2a1f')
      .setStroke('#1d2a1f', 0)
      .setBackgroundColor('#f4d27a')
      .setPadding(18, 10)
      .setInteractive({ useHandCursor: true })
      // Clicks are matched against the button's own scroll factor, not the panel's.
      .setScrollFactor(0)
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onRestart);
    this.result = this.createPanel(RESULT_PANEL, [
      this.title,
      ...this.stars,
      this.summary,
      restart,
    ]);
  }

  show(phase: ShiftPhase, result: ShiftResult): void {
    const { width, height } = this.scene.scale;
    this.start
      .setPosition(width / 2, height * START_PANEL_HEIGHT_FRACTION)
      .setVisible(phase === 'ready');
    this.result.setPosition(width / 2, height / 2).setVisible(phase === 'finished');
    if (phase === 'finished') this.showResult(result);
  }

  private showResult({ delivered, total, secondsUsed, points, stars }: ShiftResult): void {
    const isComplete = delivered === total;
    this.title.setText(isComplete ? 'Wszystko dowiezione!' : 'Koniec czasu');
    this.stars.forEach((star, i) =>
      star.setFillStyle(
        i < stars ? DELIVERY_COLOURS.star : DELIVERY_COLOURS.idle,
        i < stars ? 1 : 0.4,
      ),
    );
    this.summary.setText([
      `Paczki: ${delivered} z ${total}   Czas: ${formatClock(secondsUsed)}`,
      `Punkty: ${points}`,
      nextGoal(stars),
    ]);
  }

  private createPanel(
    { width, height }: { width: number; height: number },
    content: Phaser.GameObjects.GameObject[],
  ): Phaser.GameObjects.Container {
    const background = this.scene.add
      .rectangle(0, 0, width, height, DELIVERY_COLOURS.panel, 0.97)
      .setStrokeStyle(3, DELIVERY_COLOURS.light, 0.8);
    return this.scene.add
      .container(0, 0, [background, ...content])
      .setScrollFactor(0)
      .setDepth(PANEL_DEPTH);
  }

  private text(y: number, content: string, size: number, color: string = HUD_TEXT_STYLE.color) {
    return this.scene.add
      .text(0, y, content, { ...HUD_TEXT_STYLE, color, fontSize: `${size}px` })
      .setOrigin(0.5);
  }
}

function nextGoal(stars: ShiftResult['stars']): string {
  switch (stars) {
    case 3:
      return 'Najlepsza ocena!';
    case 2:
      return `Trzecia gwiazdka: komplet w ${formatClock(SCORE_RULES.threeStarSeconds)}`;
    case 1:
      return 'Druga gwiazdka: dowieź wszystkie paczki';
    case 0:
      return `Pierwsza gwiazdka: ${SCORE_RULES.parcelsForFirstStar} paczki`;
  }
}
