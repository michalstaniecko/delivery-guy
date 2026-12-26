import type Phaser from 'phaser';
import type { CarInput } from '../../core/car/types';

export function readKeys(keys: Phaser.Types.Input.Keyboard.CursorKeys): CarInput {
  return {
    accelerate: keys.up.isDown,
    brakeOrReverse: keys.down.isDown,
    handbrake: keys.space.isDown,
    steerLeft: keys.left.isDown,
    steerRight: keys.right.isDown,
  };
}
