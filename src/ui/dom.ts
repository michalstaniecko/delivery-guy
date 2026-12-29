import { texts } from '../i18n/current';

type Child = Node | string;

/** Creates an element; text children are always inserted as text, never as markup. */
export function el<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  attributes: Readonly<Record<string, string>> = {},
  ...children: readonly Child[]
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

export function button(
  label: string,
  onClick: () => void,
  kind: 'primary' | 'plain' = 'plain',
): HTMLButtonElement {
  const element = el('button', { type: 'button', class: `button button--${kind}` }, label);
  element.addEventListener('click', onClick);
  return element;
}

/** Names the key that does the same; hidden where the player has no keyboard. */
export function withShortcut(target: HTMLButtonElement, key: string): HTMLButtonElement {
  target.append(el('span', { class: 'shortcut' }, ` (${key})`));
  return target;
}

export function stars(earned: number): HTMLElement {
  const slots = [1, 2, 3].map((slot) =>
    el(
      'span',
      { class: slot <= earned ? 'star star--earned' : 'star', 'aria-hidden': 'true' },
      '★',
    ),
  );
  return el(
    'span',
    { class: 'stars', role: 'img', 'aria-label': texts().common.stars(earned) },
    ...slots,
  );
}

/** A named value on a shipping label. */
export function field(name: string, ...value: readonly Child[]): HTMLElement {
  return el('div', { class: 'label__field' }, el('dt', {}, name), el('dd', {}, ...value));
}

export function actionList(...buttons: readonly HTMLElement[]): HTMLElement {
  return el('div', { class: 'actions' }, ...buttons);
}
