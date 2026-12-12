// Rewarded-ad hook point. OFF by default and not wired to any network: no ads, no purchases, no tracking ship in this
// build. The UI only ever asks "is a rewarded ad available?" so a real provider can be plugged in later without
// touching gameplay code.
//
// House rules for any future integration:
//   * never show forced or interstitial ads, never gate core progression behind watching one
//   * a rewarded ad is always opt-in and only grants a hint bulb or a one-time "continue"
//   * purchases (if ever added) are cosmetic packs or bulb bundles — never pay-to-win
//
// To enable: set the player-visible setting `ads` (Settings → "Offer optional rewarded ads") AND register a provider:
//   rewarded.provider = { ready: () => sdk.isReady(), show: () => sdk.showRewarded().then(() => true).catch(() => false) };

export const rewarded = {
  provider: null,
  /** True only when the player switched ads on AND a provider is registered and ready. */
  available(settings) {
    return !!(settings && settings.ads && this.provider && this.provider.ready());
  },
  async show(settings) {
    if (!this.available(settings)) return false;
    try { return !!(await this.provider.show()); } catch { return false; }
  },
};
