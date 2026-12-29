import type { Page } from '@playwright/test';

/** Stands in for the app's native ads with a button over the whole page that closes the ad. */
export async function addAds(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__DG_AD_PLUGIN__ = {
      askForConsent: async () => ({ canShowAds: true, canBeChanged: true }),
      changeConsent: async () => undefined,
      load: async () => undefined,
      show: () =>
        new Promise((resolve) => {
          const ad = document.createElement('button');
          ad.textContent = 'Zamknij reklamę';
          ad.style.cssText = 'position: fixed; inset: 0; z-index: 9999';
          ad.onclick = () => {
            ad.remove();
            resolve();
          };
          document.body.append(ad);
        }),
    };
  });
}
