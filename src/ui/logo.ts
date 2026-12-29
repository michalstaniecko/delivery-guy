const SVG = 'http://www.w3.org/2000/svg';

/** The logo in one line. Its shapes are in `index.html`, as the loading screen needs them first. */
export function logoImage(): SVGSVGElement {
  const image = document.createElementNS(SVG, 'svg');
  image.setAttribute('class', 'logo__image');
  image.setAttribute('viewBox', '0 0 1445 281');
  image.setAttribute('aria-hidden', 'true');
  const shapes = document.createElementNS(SVG, 'use');
  shapes.setAttribute('href', '#logo-wide');
  image.append(shapes);
  return image;
}
