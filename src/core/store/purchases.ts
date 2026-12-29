/** The one-off purchase that unlocks the bonus missions, under this id in both stores. */
export const FULL_VERSION_ID = 'com.rattletown.app.full_version';

export interface StorePurchase {
  productIdentifier: string;
  /** Google Play also lists purchases that are still waiting for the payment. */
  purchaseState?: string;
  /** Set by the App Store once the money has been returned. */
  revocationDate?: string;
}

export type PurchaseFailure = 'cancelled' | 'pending' | 'alreadyOwned' | 'failed';

const PAID_IN_GOOGLE_PLAY = '1';

export function includesFullVersion(purchases: readonly StorePurchase[]): boolean {
  return purchases.some(
    ({ productIdentifier, purchaseState, revocationDate }) =>
      productIdentifier === FULL_VERSION_ID &&
      (purchaseState === undefined || purchaseState === PAID_IN_GOOGLE_PLAY) &&
      !revocationDate,
  );
}

/** Google Play names the reason with a code, the App Store only with the text of the error. */
const FAILURE_REASONS: Readonly<Record<string, PurchaseFailure>> = {
  USER_CANCELED: 'cancelled',
  'User cancelled': 'cancelled',
  PURCHASE_PENDING: 'pending',
  'Transaction pending': 'pending',
  ITEM_ALREADY_OWNED: 'alreadyOwned',
};

export function readPurchaseFailure(error: unknown): PurchaseFailure {
  if (typeof error !== 'object' || error === null) return 'failed';
  const { code, message }: { code?: unknown; message?: unknown } = error;
  return FAILURE_REASONS[String(code)] ?? FAILURE_REASONS[String(message)] ?? 'failed';
}
