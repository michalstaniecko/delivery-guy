import { describe, expect, it } from 'vitest';
import {
  FULL_VERSION_ID,
  includesFullVersion,
  readPurchaseFailure,
  type PurchaseFailure,
  type StorePurchase,
} from './purchases';

describe('includesFullVersion', () => {
  const bought: StorePurchase = { productIdentifier: FULL_VERSION_ID };

  it.each<[string, StorePurchase[], boolean]>([
    ['nothing bought', [], false],
    ['bought in the App Store', [bought], true],
    ['paid in Google Play', [{ ...bought, purchaseState: '1' }], true],
    ['waiting for the payment in Google Play', [{ ...bought, purchaseState: '2' }], false],
    ['returned', [{ ...bought, revocationDate: '2026-12-29T10:00:00Z' }], false],
    ['another product', [{ productIdentifier: 'hat' }], false],
  ])('%s', (_name, purchases, isIncluded) => {
    expect(includesFullVersion(purchases)).toBe(isIncluded);
  });
});

describe('readPurchaseFailure', () => {
  it.each<[unknown, PurchaseFailure]>([
    [{ code: 'USER_CANCELED', message: 'Purchase is not purchased' }, 'cancelled'],
    [new Error('User cancelled'), 'cancelled'],
    [{ code: 'PURCHASE_PENDING', message: 'Purchase is pending' }, 'pending'],
    [new Error('Transaction pending'), 'pending'],
    [{ code: 'ITEM_ALREADY_OWNED', message: 'Purchase is not purchased' }, 'alreadyOwned'],
    [new Error('No connection'), 'failed'],
    ['text', 'failed'],
    [undefined, 'failed'],
  ])('%j: %s', (error, failure) => {
    expect(readPurchaseFailure(error)).toBe(failure);
  });
});
