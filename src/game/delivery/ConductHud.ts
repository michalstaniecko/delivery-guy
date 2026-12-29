import type Phaser from 'phaser';
import { SCORE_RULES } from '../../core/delivery/score';
import { imminentOffence, type DrivingRecord } from '../../core/roadRules/drivingRecord';
import { texts } from '../../i18n/current';
import { HUD_DEPTH, HUD_TEXT_STYLE, resizeText } from '../hud/hudStyle';

const PENALTY_BACKGROUND = 'rgba(150, 38, 38, 0.92)';
const FONT_SIZE = { normal: 20, withTouchButtons: 16 } as const;
const PENALTY_SECONDS = 1.6;

/** Warns at the top of the screen before an offence costs points, and tells when it did. */
export class ConductHud {
  private readonly message: Phaser.GameObjects.Text;

  constructor(private readonly scene: Phaser.Scene) {
    this.message = scene.add
      .text(0, 0, '', { ...HUD_TEXT_STYLE, fontSize: `${FONT_SIZE.normal}px` })
      .setOrigin(0.5, 0)
      .setPadding(16, 8)
      .setBackgroundColor(PENALTY_BACKGROUND)
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH);
  }

  show(record: DrivingRecord, top: number, hasTouchButtons: boolean): void {
    const text = messageFor(record);
    resizeText(this.message, hasTouchButtons ? FONT_SIZE.withTouchButtons : FONT_SIZE.normal);
    this.message
      .setPosition(this.scene.scale.width / 2, top)
      .setVisible(text !== undefined)
      .setText(text ?? '');
  }
}

function messageFor(record: DrivingRecord): string | undefined {
  const { latest } = record;
  const { offences } = texts();
  if (latest && latest.secondsAgo < PENALTY_SECONDS) {
    return `−${SCORE_RULES.penalties[latest.offence]}  ${offences[latest.offence].name}`;
  }
  const warning = imminentOffence(record);
  return warning && offences[warning].warning;
}
