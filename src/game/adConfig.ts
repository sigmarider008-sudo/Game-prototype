export type AdPlacementId = 'title_bottom' | 'pause_bottom' | 'draft_bottom' | 'end_run_bottom';

export interface AdSlotConfig {
  id: AdPlacementId;
  /** Human-readable slot name shown in code comments and reserved slot copy */
  label: string;
  /** Desktop target banner dimensions (standard IAB sizes) */
  width: number;
  height: number;
  /** Compact mobile / short-viewport banner dimensions */
  mobileWidth: number;
  mobileHeight: number;
  /** Toggle individual placements on or off */
  enabled: boolean;
  /**
   * Paste your ad network HTML/script embed snippet here when ready
   * (for example, Google AdSense, Adsterra, PropellerAds, or custom sponsor HTML).
   * When left empty, the reserved banner frame stays in place with zero layout shift.
   */
  htmlCode: string;
}

/**
 * Global toggle for all banner placements.
 * Active combat never displays ads so controls stay unobstructed.
 */
export const ADS_ENABLED = true;

/**
 * Centralized ad banner configuration.
 * Add your real ad codes to `htmlCode` for any slot below when you receive them.
 */
export const AD_SLOTS: Record<AdPlacementId, AdSlotConfig> = {
  title_bottom: {
    id: 'title_bottom',
    label: 'Title Screen Banner',
    width: 728,
    height: 90,
    mobileWidth: 320,
    mobileHeight: 50,
    enabled: true,
    htmlCode: '',
  },
  pause_bottom: {
    id: 'pause_bottom',
    label: 'Pause Menu Banner',
    width: 320,
    height: 50,
    mobileWidth: 320,
    mobileHeight: 50,
    enabled: true,
    htmlCode: '',
  },
  draft_bottom: {
    id: 'draft_bottom',
    label: 'Blessing Draft Banner',
    width: 468,
    height: 60,
    mobileWidth: 320,
    mobileHeight: 50,
    enabled: true,
    htmlCode: '',
  },
  end_run_bottom: {
    id: 'end_run_bottom',
    label: 'End of Run Banner',
    width: 468,
    height: 60,
    mobileWidth: 320,
    mobileHeight: 50,
    enabled: true,
    htmlCode: '',
  },
};

/**
 * Wraps a raw ad snippet in a clean isolated HTML document for safe iframe rendering.
 */
export function buildAdFrameDocument(snippet: string): string {
  return [
    '<!doctype html>',
    '<html><head><meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1" />',
    '<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;}</style>',
    '</head><body>',
    snippet,
    '</body></html>',
  ].join('');
}
