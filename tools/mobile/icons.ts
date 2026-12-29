/**
 * Draws the icons of the mobile app from the logo in `index.html`.
 *
 *   npx tsx tools/mobile/icons.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const IOS = 'ios/App/App/Assets.xcassets/AppIcon.appiconset';
const ANDROID = 'android/app/src/main/res';
/** Android draws icons in units of 1/160 inch; these are the pixels for each on various screens. */
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

interface Colours {
  van: string;
  key: string;
  wheel: string;
  hub: string;
}

interface Icon {
  path: string;
  size: number;
  background: string;
  colours: Colours;
  /** Height of the van with its key as a share of the icon. */
  mark: number;
  radius: string;
}

const TEAL = '#2e8c8a';
const INK = '#16222e';
const colours: Colours = { van: '#f6f4ee', key: '#f2b705', wheel: INK, hub: '#f2b705' };
const nightColours: Colours = { ...colours, wheel: '#c8372d', hub: '#f6f4ee' };
/** The phone lays its own colour over the greys. */
const greys: Colours = { van: '#ffffff', key: '#d0d0d0', wheel: '#a0a0a0', hub: '#000000' };
/** Only the opacity counts: the phone fills the shape with the colour of its theme. */
const silhouette: Colours = { van: '#fff', key: '#fff', wheel: '#fff', hub: 'transparent' };

const iosIcon = { size: 1024, mark: 0.8, radius: '0' };

const icons: Icon[] = [
  { ...iosIcon, path: `${IOS}/AppIcon-512@2x.png`, background: TEAL, colours },
  { ...iosIcon, path: `${IOS}/AppIcon-dark.png`, background: INK, colours: nightColours },
  { ...iosIcon, path: `${IOS}/AppIcon-tinted.png`, background: '#000', colours: greys },
  ...Object.entries(DENSITIES).flatMap(([density, scale]) => {
    const folder = `${ANDROID}/mipmap-${density}`;
    const legacy = { size: 48 * scale, background: TEAL, colours };
    // Phones cut the edges off in shapes of their own.
    const layer = { size: 108 * scale, background: 'transparent', mark: 0.48, radius: '0' };
    return [
      { ...legacy, path: `${folder}/ic_launcher.png`, mark: 0.8, radius: '18%' },
      { ...legacy, path: `${folder}/ic_launcher_round.png`, mark: 0.7, radius: '50%' },
      { ...layer, path: `${folder}/ic_launcher_foreground.png`, colours },
      { ...layer, path: `${folder}/ic_launcher_monochrome.png`, colours: silhouette },
    ];
  }),
];

function logoShapes(): string {
  const shapes = /<svg id="logo-shapes"[\s\S]*?<\/svg>/.exec(readFileSync('index.html', 'utf8'));
  if (!shapes) throw new Error('index.html has no logo shapes');
  return shapes[0];
}

const shapes = logoShapes();
const browser = await chromium.launch();
const page = await browser.newPage();
for (const { path, size, background, colours, mark, radius } of icons) {
  const { van, key, wheel, hub } = colours;
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`
    <body style="margin:0">
      ${shapes}
      <div style="display:grid;place-items:center;width:${size}px;height:${size}px;background:${background};border-radius:${radius};--logo-van:${van};--logo-key:${key};--logo-wheel:${wheel};--logo-hub:${hub}">
        <svg viewBox="0 -70 187 276" style="height:${size * mark}px"><use href="#logo-mark" /></svg>
      </div>
    </body>`);
  // The App Store refuses an icon with transparency.
  const omitBackground = !path.startsWith('ios');
  writeFileSync(path, await page.screenshot({ omitBackground }));
}
await browser.close();
