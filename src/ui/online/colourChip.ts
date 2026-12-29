import { cssColour } from '../../core/colour';
import { el } from '../dom';

/** The colour of a player's car, beside their name. */
export function colourChip(colour: number): HTMLElement {
  return el('span', { class: 'colour-chip', style: `background: ${cssColour(colour)}` });
}
