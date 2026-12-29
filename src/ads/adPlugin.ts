import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  AdMobPlusEvents,
  InterstitialAd,
  MaxAdContentRating,
  PrivacyOptionsRequirementStatus,
} from '@capgo/capacitor-admob';
import { isInApp } from '../lan/lanPlugin';

export interface AdConsent {
  canShowAds: boolean;
  /** Where the law lets players change their mind, the game has to offer it. */
  canBeChanged: boolean;
}

/** Full-screen ads. */
export interface AdPlugin {
  /** Asks the player for consent where the law requires it. */
  askForConsent(): Promise<AdConsent>;
  changeConsent(): Promise<void>;
  load(): Promise<void>;
  /** Resolves once the player has closed the ad, and rejects when it could not be shown. */
  show(): Promise<void>;
}

declare global {
  interface Window {
    /** Set by Playwright, as a browser shows no ads. */
    __DG_AD_PLUGIN__?: AdPlugin;
  }
}

/** Google's test ads, which earn nothing. See "Reklamy" in README.md before a release. */
const AD_UNITS: Readonly<Record<string, string>> = {
  ios: 'ca-app-pub-3940256099942544/4411468910',
  android: 'ca-app-pub-3940256099942544/1033173712',
};

let interstitial: InterstitialAd | undefined;

const native: AdPlugin = {
  askForConsent: async () => {
    let consent = await AdMob.requestConsentInfo();
    if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
      consent = await AdMob.showConsentForm();
    }
    await AdMob.configRequest({ maxAdContentRating: MaxAdContentRating.G });
    return {
      canShowAds: consent.canRequestAds,
      canBeChanged:
        consent.privacyOptionsRequirementStatus === PrivacyOptionsRequirementStatus.REQUIRED,
    };
  },
  changeConsent: () => AdMob.showPrivacyOptionsForm(),
  load: () => {
    interstitial = new InterstitialAd({ adUnitId: AD_UNITS[Capacitor.getPlatform()]! });
    return interstitial.load();
  },
  show: async () => {
    let close!: () => void;
    let fail!: (reason: Error) => void;
    const closed = new Promise<void>((resolve, reject) => {
      close = resolve;
      fail = reject;
    });
    const { InterstitialDismiss, InterstitialShowFail } = AdMobPlusEvents;
    const listeners = await Promise.all([
      AdMob.addListener(InterstitialDismiss, close),
      AdMob.addListener(InterstitialShowFail, ({ message }) => fail(new Error(message))),
    ]);
    try {
      await Promise.all([interstitial!.show(), closed]);
    } finally {
      for (const listener of listeners) void listener.remove();
    }
  },
};

/** Undefined in a browser. */
export function findAdPlugin(): AdPlugin | undefined {
  return isInApp() ? native : window.__DG_AD_PLUGIN__;
}
