import type { Page } from '@playwright/test';

interface FakeStore {
  price?: string;
  owns?: boolean;
  /** Why the payment does not go through, as the App Store words it. */
  failure?: string;
}

/** Stands in for the App Store and Google Play. Remembers the purchase until the page reloads. */
export async function addStore(page: Page, store: FakeStore = {}): Promise<void> {
  await page.addInitScript(({ price = '19,99 zł', owns = false, failure }) => {
    const purchases = owns ? [{ productIdentifier: 'com.rattletown.app.full_version' }] : [];
    window.__DG_STORE_PLUGIN__ = {
      getPrice: async () => price,
      purchase: async (productIdentifier) => {
        if (failure !== undefined) throw new Error(failure);
        const purchase = { productIdentifier };
        purchases.push(purchase);
        return purchase;
      },
      getPurchases: async () => purchases,
      restore: async () => undefined,
      onPurchase: () => undefined,
    };
  }, store);
}
