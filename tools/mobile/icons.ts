/**
 * Draws the icons of the mobile app from the game's own van.
 *
 *   npx tsx tools/mobile/icons.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const VAN = readFileSync('public/assets/vehicles/van-card.webp').toString('base64');
const PAPER = '#f2b705';
const ANDROID = 'android/app/src/main/res';
/** Android draws icons in units of 1/160 inch; these are the pixels for each on various screens. */
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

interface Icon {
  path: string;
  size: number;
  background: string;
  /** Width of the van as a share of the icon. */
  van: number;
  radius: string;
}

const icons: Icon[] = [
  {
    path: 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',
    size: 1024,
    background: PAPER,
    van: 0.86,
    radius: '0',
  },
  ...Object.entries(DENSITIES).flatMap(([density, scale]) => {
    const folder = `${ANDROID}/mipmap-${density}`;
    const legacy = { size: 48 * scale, background: PAPER, van: 0.82 };
    return [
      { ...legacy, path: `${folder}/ic_launcher.png`, radius: '18%' },
      { ...legacy, path: `${folder}/ic_launcher_round.png`, radius: '50%' },
      // Phones cut the edges off in shapes of their own.
      {
        path: `${folder}/ic_launcher_foreground.png`,
        size: 108 * scale,
        background: 'transparent',
        van: 0.56,
        radius: '0',
      },
    ];
  }),
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { path, size, background, van, radius } of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`
    <body style="margin:0">
      <div style="display:grid;place-items:center;width:${size}px;height:${size}px;background:${background};border-radius:${radius}">
        <img src="data:image/webp;base64,${VAN}" style="width:${van * 100}%">
      </div>
    </body>`);
  await page.waitForFunction(() => document.querySelector('img')!.complete);
  // The App Store refuses an icon with transparency.
  const omitBackground = !path.startsWith('ios');
  writeFileSync(path, await page.screenshot({ omitBackground }));
}
await browser.close();
