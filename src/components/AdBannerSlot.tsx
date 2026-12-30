import { useEffect, useState } from 'react';
import {
  ADS_ENABLED,
  AD_SLOTS,
  buildAdFrameDocument,
  type AdPlacementId,
} from '../game/adConfig';

interface AdBannerSlotProps {
  placement: AdPlacementId;
  className?: string;
}

function useCompactBanner(): boolean {
  const [compact, setCompact] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 780 || window.innerHeight <= 620;
  });

  useEffect(() => {
    const sync = () => {
      setCompact(window.innerWidth < 780 || window.innerHeight <= 620);
    };
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, []);

  return compact;
}

/**
 * Isolated, layout-locked ad banner container styled to match Cinderbell's
 * carved lacquer & brass palette. Renders third-party snippets safely inside
 * a sandboxed iframe once configured in `src/game/adConfig.ts`.
 */
export function AdBannerSlot({ placement, className = '' }: AdBannerSlotProps) {
  const compact = useCompactBanner();
  const slot = AD_SLOTS[placement];

  if (!ADS_ENABLED || !slot.enabled) return null;

  const targetW = compact ? slot.mobileWidth : slot.width;
  const targetH = compact ? slot.mobileHeight : slot.height;
  const trimmedCode = slot.htmlCode.trim();
  const hasAdCode = trimmedCode.length > 0;

  return (
    <aside
      aria-label={`Advertisement space: ${slot.label}`}
      data-testid={`ad-banner-${placement}`}
      data-ad-placement={placement}
      data-ad-state={hasAdCode ? 'live' : 'reserved'}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={`pointer-events-auto relative shrink-0 flex flex-col items-center justify-center select-none ${className}`}
    >
      <div
        style={{
          width: `min(100%, ${targetW}px)`,
          height: `${targetH}px`,
        }}
        className="relative flex items-center justify-center overflow-hidden rounded-md bg-[#0E131D]/84 border border-[#E5A93C]/22 shadow-[0_8px_22px_rgba(4,6,12,0.52),inset_0_1px_0_rgba(255,240,200,0.08)]"
      >
        {/* Subtle brass registration ticks matching the game's frame motif */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 left-1 w-2 h-2 border-t border-l border-[#E5A93C]/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 right-1 w-2 h-2 border-t border-r border-[#E5A93C]/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 border-b border-l border-[#E5A93C]/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 border-b border-r border-[#E5A93C]/45"
        />

        {hasAdCode ? (
          <iframe
            title={`Advertisement — ${slot.label}`}
            srcDoc={buildAdFrameDocument(trimmedCode)}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
            referrerPolicy="no-referrer-when-downgrade"
            scrolling="no"
            className="block w-full h-full border-0 bg-transparent"
          />
        ) : (
          <div className="flex items-center justify-center gap-2.5 px-4 text-center">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E5A93C]/80 whitespace-nowrap">
              Ad Banner
            </span>
            <span className="text-[#E5A93C]/35" aria-hidden="true">·</span>
            <span className="text-[11px] font-medium text-[#CFC4B0]/85 whitespace-nowrap">
              {slot.label}
            </span>
            <span className="hidden sm:inline text-[#E5A93C]/35" aria-hidden="true">·</span>
            <span className="hidden sm:inline text-[10px] font-medium text-[#CFC4B0]/65 tabular-nums whitespace-nowrap">
              {targetW}×{targetH}
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
