import { useState } from 'react';
import { BrassCorner, CinderbellLogo } from './Icons';
import { TITLE_KEY_ART_URL } from './menuAssets';

interface LoadingScreenProps {
  /** Normalized progress from 0 to 1 */
  progress: number;
  /** True while fading out into the main menu */
  exiting: boolean;
}

function getLoadingPhrase(pct: number): string {
  if (pct >= 100) return 'Sanctuary ready';
  if (pct >= 72) return 'Lighting the brass braziers…';
  if (pct >= 38) return 'Awakening temple spirits…';
  return 'Kindling the courtyard…';
}

export function LoadingScreen({ progress, exiting }: LoadingScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const clamped = Math.max(0, Math.min(1, progress));
  const pct = Math.round(clamped * 100);

  return (
    <div
      data-testid="loading-screen"
      aria-label="Loading Cinderbell"
      aria-busy={!exiting}
      className={`loading-screen-root fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-[#0e121b] transition-opacity duration-500 ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Painted twilight temple key art backdrop */}
      {!imgFailed && (
        <img
          src={TITLE_KEY_ART_URL}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="animate-keyart-drift absolute inset-0 h-full w-full object-cover object-center select-none pointer-events-none"
        />
      )}

      {/* Atmospheric vignette scrim for rich commercial depth & contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: imgFailed
            ? 'radial-gradient(ellipse at 50% 42%, #242b3d 0%, #111520 55%, #090c13 100%)'
            : 'radial-gradient(ellipse at 50% 48%, rgba(12,16,26,0.52) 0%, rgba(10,13,22,0.72) 56%, rgba(6,8,14,0.92) 100%)',
        }}
      />

      {/* Quiet bottom-up gradient anchoring the loading meter */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5"
        style={{
          background: 'linear-gradient(180deg, rgba(8,11,18,0) 0%, rgba(8,11,18,0.78) 100%)',
        }}
      />

      {/* Ornate sanctuary perimeter frame */}
      <div
        aria-hidden="true"
        className="title-frame pointer-events-none fixed inset-3 sm:inset-5 [@media(max-height:500px)]:inset-2 rounded-lg"
        style={{
          border: '1px solid rgba(229, 169, 60, 0.34)',
          boxShadow: 'inset 0 0 0 1px rgba(255, 240, 200, 0.05)',
        }}
      >
        <BrassCorner className="absolute -top-1 -left-1 w-6 h-6 opacity-85" />
        <BrassCorner className="absolute -top-1 -right-1 w-6 h-6 rotate-90 opacity-85" />
        <BrassCorner className="absolute -bottom-1 -left-1 w-6 h-6 -rotate-90 opacity-85" />
        <BrassCorner className="absolute -bottom-1 -right-1 w-6 h-6 rotate-180 opacity-85" />
      </div>

      {/* Centered crest & authentic progress meter */}
      <div className="loading-content relative z-10 flex w-full max-w-lg flex-col items-center px-8 gap-7 [@media(max-height:500px)]:gap-5">
        <CinderbellLogo centered className="loading-logo" />

        <div className="w-[min(25rem,78vw)] flex flex-col gap-2.5">
          {/* Carved recessed brass track */}
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-label="Asset loading progress"
            className="relative h-1.5 w-full rounded-full overflow-hidden"
            style={{
              background: 'rgba(10, 14, 22, 0.88)',
              border: '1px solid rgba(229, 169, 60, 0.36)',
              boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.85), 0 0 18px rgba(245, 165, 58, 0.14)',
            }}
          >
            <div
              className="relative h-full w-full origin-left rounded-full transition-transform duration-200 ease-out"
              style={{
                transform: `scaleX(${clamped})`,
                background:
                  'linear-gradient(90deg, #9f5a1f 0%, #e5a93c 55%, #ffe699 88%, #fff6d6 100%)',
                boxShadow: '0 0 14px rgba(255, 210, 110, 0.65)',
              }}
            />
          </div>

          <div className="flex items-center justify-between text-xs tracking-[0.06em] hud-text-shadow">
            <span className="text-[#E6DCCB]/90 font-medium">{getLoadingPhrase(pct)}</span>
            <span className="text-[#F8D47A] font-semibold tabular-nums">{pct}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
