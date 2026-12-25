import type Phaser from 'phaser';
import { SCORE_RULES } from '../../core/delivery/score';
import type { DrivingRecord } from '../../core/roadRules/drivingRecord';
import { OFFENCE_LABELS } from '../../ui/offenceLabels';
import { HUD_DEPTH, HUD_MARGIN, HUD_TEXT_STYLE } from '../hud/hudStyle';

const PENALTY_BACKGROUND = 'rgba(150, 38, 38, 0.92)';
const PENALTY_SECONDS = 1.6;
/** Spares a driver who only cuts a corner the warning. */
const WARNING_AFTER_SECONDS = 0.5;

/** Warns at the top of the screen before an offence costs points, and tells when it did. */
export class ConductHud {
  private readonly message: Phaser.GameObjects.Text;

  constructor(private readonly scene: Phaser.Scene) {
    this.message = scene.add
      .text(0, 0, '', { ...HUD_TEXT_STYLE, fontSize: '20px' })
      .setOrigin(0.5, 0)
      .setPadding(16, 8)
      .setBackgroundColor(PENALTY_BACKGROUND)
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH);
  }

  show(record: DrivingRecord): void {
    const text = messageFor(record);
    this.message
      .setPosition(this.scene.scale.width / 2, HUD_MARGIN)
      .setVisible(text !== undefined)
      .setText(text ?? '');
  }
}

function messageFor({ latest, ongoing }: DrivingRecord): string | undefined {
  if (latest && latest.secondsAgo < PENALTY_SECONDS) {
    return `−${SCORE_RULES.penalties[latest.offence]}  ${OFFENCE_LABELS[latest.offence].name}`;
  }
  if (ongoing && ongoing.seconds >= WARNING_AFTER_SECONDS) {
    return OFFENCE_LABELS[ongoing.offence].warning;
  }
  return undefined;
}
