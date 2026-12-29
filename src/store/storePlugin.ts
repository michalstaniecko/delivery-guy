import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import type { StorePurchase } from '../core/store/purchases';
import { isInApp } from '../lan/lanPlugin';

/** The App Store or Google Play, whichever the app came from. */
export interface StorePlugin {
  getPrice(productId: string): Promise<string>;
  /** Rejects when the player gives up or the payment fails. */
  purchase(productId: string): Promise<StorePurchase>;
  /** What the player owns now, without anything returned. */
  getPurchases(): Promise<StorePurchase[]>;
  /** Asks the store for purchases from another device; the App Store may ask for a password. */
  restore(): Promise<void>;
  /** Called for a purchase finished outside the game, e.g. approved by a parent. */
  onPurchase(listener: (purchase: StorePurchase) => void): void;
}

declare global {
  interface Window {
    /** Set by Playwright, as a browser has no store. */
    __DG_STORE_PLUGIN__?: StorePlugin;
  }
}

const productType = PURCHASE_TYPE.INAPP;

const native: StorePlugin = {
  getPrice: async (productIdentifier) =>
    (await NativePurchases.getProduct({ productIdentifier, productType })).product.priceString,
  purchase: (productIdentifier) =>
    NativePurchases.purchaseProduct({ productIdentifier, productType }),
  getPurchases: async () => {
    const owned = { productType, onlyCurrentEntitlements: true };
    return (await NativePurchases.getPurchases(owned)).purchases;
  },
  restore: () => NativePurchases.restorePurchases(),
  onPurchase: (listener) => void NativePurchases.addListener('transactionUpdated', listener),
};

/** Undefined in a browser. */
export function findStorePlugin(): StorePlugin | undefined {
  return isInApp() ? native : window.__DG_STORE_PLUGIN__;
}
