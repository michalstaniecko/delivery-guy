import type Phaser from 'phaser';
import { cssColour } from '../../core/colour';
import type { EdgeMark } from '../../core/delivery/edgeMarks';
import { showWithScene } from '../hud/showWithScene';
import type { Claimant } from './crewGuidance';
import './edgeNames.css';

const FONT = '700 13px system-ui, sans-serif';
const PADDING = 6;

/**
 * Names and distances along the marks on the edge of the window. They are HTML, as text this small and turned
 * on its side would be blurred on the game's canvas.
 */
export class EdgeNames {
  private readonly root = document.createElement('div');
  private readonly labels = new Map<string, HTMLElement>();
  private readonly ruler = document.createElement('canvas').getContext('2d')!;
  private readonly measured = new Map<string, number>();
  private isShown = false;

  constructor(scene: Phaser.Scene) {
    this.root.className = 'edge-names';
    this.ruler.font = FONT;
    showWithScene(scene, this.root, () => this.isShown);
  }

  /** Measured off the page, which would otherwise be laid out anew. */
  widthOf(text: string): number {
    let width = this.measured.get(text);
    if (width === undefined) {
      width = Math.ceil(this.ruler.measureText(text).width) + 2 * PADDING;
      this.measured.set(text, width);
    }
    return width;
  }

  show(
    marks: readonly EdgeMark[],
    texts: ReadonlyMap<string, string>,
    claims: ReadonlyMap<string, Claimant> = new Map(),
  ): void {
    const named = marks.filter(({ id }) => texts.has(id));
    this.isShown = named.length > 0;
    for (const [id, label] of this.labels) {
      label.hidden = !named.some((mark) => mark.id === id);
    }
    for (const { id, isNearest, name } of named) {
      const label = this.labelOf(id);
      const text = texts.get(id)!;
      if (label.textContent !== text) label.textContent = text;
      const claimant = claims.get(id);
      label.classList.toggle('edge-names__name--nearest', isNearest);
      label.classList.toggle('edge-names__name--claimed', claimant !== undefined);
      label.style.setProperty('--claimant', claimant ? cssColour(claimant.colour) : '');
      label.style.transform = `translate(${name.x}px, ${name.y}px) translate(-50%, -50%) rotate(${name.angle}rad)`;
    }
  }

  private labelOf(id: string): HTMLElement {
    let label = this.labels.get(id);
    if (!label) {
      label = document.createElement('div');
      label.className = 'edge-names__name';
      label.style.font = FONT;
      label.style.lineHeight = '18px';
      this.labels.set(id, label);
      this.root.append(label);
    }
    return label;
  }
}
