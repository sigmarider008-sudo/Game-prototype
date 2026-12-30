import { useState } from 'react';
import { CENSER_CATALOG, DIFFICULTIES } from '../game/constants';
import { calculateVowMultiplier } from '../game/rules';
import type { CenserId, DifficultyId, SanctuaryUpgradeId, VowId } from '../game/types';
import { ArmoryIcon, BrassCorner, CinderbellLogo, CinderFlameIcon, DifficultyCrest, SettingsIcon } from './Icons';
import { AdBannerSlot } from './AdBannerSlot';
import { DIFFICULTY_EMBLEM_URLS, TITLE_KEY_ART_URL } from './menuAssets';

interface TitleOverlayProps {
  difficulty: DifficultyId;
  bestScore: number;
  cinders: number;
  censerId: CenserId;
  activeVows: VowId[];
  upgrades?: Partial<Record<SanctuaryUpgradeId, number>>;
  touchEnabled: boolean;
  gamepadConnected?: boolean;
  exiting?: boolean;
  onDifficultyChange: (diff: DifficultyId) => void;
  onStart: () => void;
  onStartEndless: () => void;
  onOpenArmory: () => void;
  onOpenSettings: () => void;
}

const DIFF_ORDER: DifficultyId[] = ['kindled', 'standard', 'eclipse'];

const DIFF_SPEC: Record<DifficultyId, { tagline: string; seals: string; detail: string }> = {
  kindled: { tagline: 'Golden Hearth', seals: '6 Seals', detail: 'Gentle drain' },
  standard: { tagline: 'Autumn Dusk', seals: '5 Seals', detail: 'Classic trial' },
  eclipse: { tagline: 'Blood Eclipse', seals: '4 Seals', detail: '+35% Score' },
};

const DIFF_ACCENT: Record<
  DifficultyId,
  { ring: string; activeBorder: string; glow: string; label: string; tagline: string }
> = {
  kindled: {
    ring: 'rgba(242, 180, 75, 0.7)',
    activeBorder: 'rgba(255, 224, 138, 0.9)',
    glow: 'rgba(245, 180, 68, 0.34)',
    label: '#FFF2CC',
    tagline: '#F8D47A',
  },
  standard: {
    ring: 'rgba(229, 169, 60, 0.65)',
    activeBorder: 'rgba(255, 226, 145, 0.9)',
    glow: 'rgba(229, 169, 60, 0.32)',
    label: '#FFF6E3',
    tagline: '#F5CD72',
  },
  eclipse: {
    ring: 'rgba(224, 83, 72, 0.72)',
    activeBorder: 'rgba(255, 142, 122, 0.92)',
    glow: 'rgba(224, 62, 62, 0.38)',
    label: '#FFECE8',
    tagline: '#FF9C87',
  },
};

function KeyCap({ label }: { label: string }) {
  return (
    <kbd
      className="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-semibold tracking-normal text-[#F3EBDC] rounded"
      style={{
        background: 'linear-gradient(180deg, rgba(44, 52, 72, 0.88) 0%, rgba(20, 24, 36, 0.94) 100%)',
        border: '1px solid var(--theme-border)',
        boxShadow: 'inset 0 1px 0 rgba(255,244,214,0.16), 0 1px 0 rgba(8,10,16,0.9)',
      }}
    >
      {label}
    </kbd>
  );
}

function DifficultyEmblem({ id, active }: { id: DifficultyId; active: boolean }) {
  const [failed, setFailed] = useState(false);
  const accent = DIFF_ACCENT[id];

  return (
    <div
      className="diff-card-emblem relative flex items-center justify-center w-14 h-14 sm:w-[68px] sm:h-[68px] [@media(max-height:500px)]:w-11 [@media(max-height:500px)]:h-11 rounded-full shrink-0 overflow-hidden transition-transform duration-200"
      style={{
        border: `2px solid ${active ? accent.activeBorder : 'rgba(218, 198, 160, 0.3)'}`,
        boxShadow: active
          ? `0 0 20px ${accent.glow}, inset 0 0 8px rgba(0,0,0,0.45)`
          : 'inset 0 0 10px rgba(0,0,0,0.65), 0 4px 10px rgba(0,0,0,0.45)',
        transform: active ? 'scale(1.05)' : 'scale(1)',
        background: '#141925',
      }}
    >
      {!failed ? (
        <img
          src={DIFFICULTY_EMBLEM_URLS[id]}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover scale-[1.08] transition-opacity duration-200 select-none pointer-events-none ${
            active ? 'opacity-100' : 'opacity-72 group-hover:opacity-95'
          }`}
        />
      ) : (
        <div className="scale-150">
          <DifficultyCrest id={id} active={false} />
        </div>
      )}
    </div>
  );
}

export function TitleOverlay({
  difficulty,
  bestScore,
  cinders,
  censerId,
  activeVows,
  upgrades = {},
  touchEnabled,
  gamepadConnected = false,
  exiting = false,
  onDifficultyChange,
  onStart,
  onStartEndless,
  onOpenArmory,
  onOpenSettings,
}: TitleOverlayProps) {
  const [bgFailed, setBgFailed] = useState(false);
  const totalForgeRank = Object.values(upgrades).reduce((acc, n) => acc + (n ?? 0), 0);
  const armoryCustomized = censerId !== 'pilgrim' || activeVows.length > 0 || totalForgeRank > 0;
  const vowBonusPct = Math.round((calculateVowMultiplier(activeVows) - 1) * 100);

  return (
    <div
      data-testid="title-overlay"
      className={`title-overlay-root fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-[#0f141e] p-[max(1.1rem,env(safe-area-inset-top))] pl-[max(1.35rem,env(safe-area-inset-left))] pr-[max(1.35rem,env(safe-area-inset-right))] pb-[max(1.1rem,env(safe-area-inset-bottom))] sm:px-10 sm:py-9 [@media(max-height:500px)]:py-5 transition-opacity duration-200 ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Painted twilight temple courtyard key art backdrop clipped in fixed frame so Ken Burns scale never overflows scrollHeight */}
      {!bgFailed && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
          <img
            src={TITLE_KEY_ART_URL}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className={`${
              exiting ? '' : 'animate-keyart-drift'
            } h-full w-full object-cover object-center select-none pointer-events-none`}
          />
        </div>
      )}

      {/* Atmosphere-reactive twilight wash shifting live per difficulty */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 transition-all duration-500"
        style={{
          background: bgFailed
            ? 'radial-gradient(ellipse at 50% 42%, var(--theme-scrim) 0%, #101520 55%, #080b12 100%)'
            : 'radial-gradient(ellipse at 50% 44%, rgba(12,16,26,0.34) 0%, var(--theme-scrim) 62%, rgba(6,8,14,0.88) 100%)',
        }}
      />

      {/* Subtle top-and-bottom edge vignettes so logo and controls sit on calm space */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-1/3"
        style={{
          background: 'linear-gradient(180deg, rgba(8,11,18,0.62) 0%, rgba(8,11,18,0) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-1/3"
        style={{
          background: 'linear-gradient(0deg, rgba(8,11,18,0.72) 0%, rgba(8,11,18,0) 100%)',
        }}
      />

      {/* Carved Brass & Lacquer Sanctuary Diorama Frame */}
      <div
        aria-hidden="true"
        className="title-frame pointer-events-none fixed inset-3 sm:inset-5 [@media(max-height:500px)]:inset-2 rounded-lg transition-colors duration-500"
        style={{
          border: '1px solid var(--theme-border)',
          boxShadow: 'inset 0 0 0 1px rgba(255, 240, 200, 0.05)',
        }}
      >
        <BrassCorner className="absolute -top-1 -left-1 w-6 h-6 opacity-90" />
        <BrassCorner className="absolute -top-1 -right-1 w-6 h-6 rotate-90 opacity-90" />
        <BrassCorner className="absolute -bottom-1 -left-1 w-6 h-6 -rotate-90 opacity-90" />
        <BrassCorner className="absolute -bottom-1 -right-1 w-6 h-6 rotate-180 opacity-90" />
      </div>

      {/* Corner Best Score (top-left) & Utility Buttons (top-right) — floated so center keeps full height on short viewports */}
      {bestScore > 0 && (
        <div className="title-best pointer-events-none fixed top-[max(1.25rem,env(safe-area-inset-top))] left-[max(1.35rem,env(safe-area-inset-left))] sm:top-9 sm:left-9 [@media(max-height:500px)]:top-4 [@media(max-height:500px)]:left-4 z-30 flex flex-col hud-text-shadow">
          <span className="text-[10px] font-medium uppercase tracking-[0.16em] theme-muted-text leading-tight">
            Best
          </span>
          <span className="font-display text-xl sm:text-2xl [@media(max-height:500px)]:text-lg font-semibold theme-accent-text tabular-nums leading-none">
            {bestScore.toLocaleString()}
          </span>
        </div>
      )}

      <div className="title-utility fixed top-[max(1.25rem,env(safe-area-inset-top))] right-[max(1.35rem,env(safe-area-inset-right))] sm:top-9 sm:right-9 [@media(max-height:500px)]:top-4 [@media(max-height:500px)]:right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          tabIndex={-1}
          data-testid="title-armory-btn"
          aria-label={`Sanctuary Armory (${cinders} Cinders)`}
          title="Sanctuary Armory & Temple Vows"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenArmory();
          }}
          className="lacquer-icon-btn h-9 sm:h-10 [@media(max-height:500px)]:h-8 px-2.5 sm:px-3 flex items-center gap-2 rounded-md text-[#F3EBDC] active:scale-95 cursor-pointer"
        >
          <ArmoryIcon />
          <span className="text-xs sm:text-[13px] [@media(max-height:500px)]:text-[11px] font-semibold tracking-wide">
            Armory
          </span>
          <span className="inline-flex items-center gap-1 pl-1.5 border-l border-[#E5A93C]/25 text-xs font-semibold text-[#FFE291] tabular-nums">
            <CinderFlameIcon className="w-3.5 h-3.5 shrink-0" />
            {cinders.toLocaleString()}
          </span>
          {armoryCustomized && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#F2735B]"
              aria-hidden="true"
            />
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="title-settings-btn"
          aria-label="Settings"
          title="Settings"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSettings();
          }}
          className="lacquer-icon-btn w-9 h-9 sm:w-10 sm:h-10 [@media(max-height:500px)]:w-8 [@media(max-height:500px)]:h-8 flex items-center justify-center rounded-md text-[#F3EBDC] active:scale-95 cursor-pointer"
        >
          <SettingsIcon />
        </button>
      </div>

      {/* Centered Commercial Front-End Flow: Crest -> Difficulty Area FIRST -> Play Button UNDER */}
      <div className="title-front-end relative z-10 flex flex-1 flex-col items-center justify-center gap-3.5 sm:gap-4 [@media(max-height:500px)]:gap-1.5 px-2">
        <div className="animate-stagger-1">
          <CinderbellLogo centered className="title-menu-logo" />
        </div>

        {/* Difficulty Selection Area FIRST */}
        <section
          aria-label="Choose difficulty"
          className="animate-stagger-2 flex w-full max-w-[660px] [@media(max-height:500px)]:max-w-[590px] flex-col items-center gap-2.5 [@media(max-height:500px)]:gap-1"
        >
          <span className="text-[11px] [@media(max-height:500px)]:text-[10px] font-semibold uppercase tracking-[0.2em] theme-muted-text hud-text-shadow">
            Select Difficulty
          </span>

          <div
            role="group"
            aria-label="Difficulty"
            className="diff-grid grid w-full grid-cols-3 gap-3 sm:gap-4 [@media(max-height:500px)]:gap-2.5"
          >
            {DIFF_ORDER.map((id) => {
              const active = difficulty === id;
              const accent = DIFF_ACCENT[id];
              const spec = DIFF_SPEC[id];
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onDifficultyChange(id);
                  }}
                  className="diff-card group relative flex flex-col items-center text-center rounded-lg px-3 py-4 sm:px-4 sm:py-4.5 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-2 cursor-pointer transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[#F8D47A]"
                  style={{
                    background: active
                      ? 'linear-gradient(180deg, rgba(44, 48, 66, 0.9) 0%, rgba(19, 22, 34, 0.95) 100%)'
                      : 'linear-gradient(180deg, rgba(22, 27, 40, 0.62) 0%, rgba(12, 16, 25, 0.76) 100%)',
                    border: `1.5px solid ${active ? accent.activeBorder : 'rgba(229, 169, 60, 0.24)'}`,
                    boxShadow: active
                      ? `0 14px 30px rgba(4, 6, 12, 0.72), 0 0 26px -4px ${accent.glow}, inset 0 1px 0 rgba(255, 245, 218, 0.28)`
                      : '0 8px 18px rgba(4, 6, 12, 0.42), inset 0 1px 0 rgba(255, 240, 205, 0.08)',
                    transform: active ? 'translateY(-3px)' : 'translateY(0)',
                  }}
                >
                  {active && (
                    <>
                      <BrassCorner className="absolute top-1 left-1 w-3 h-3 opacity-90" />
                      <BrassCorner className="absolute bottom-1 right-1 w-3 h-3 rotate-180 opacity-90" />
                    </>
                  )}

                  <DifficultyEmblem id={id} active={active} />

                  <span
                    className="diff-card-title mt-2.5 [@media(max-height:500px)]:mt-1 font-display text-base sm:text-lg [@media(max-height:500px)]:text-sm font-semibold tracking-tight leading-tight transition-colors duration-200"
                    style={{ color: active ? accent.label : '#E3D8C5' }}
                  >
                    {DIFFICULTIES[id].label}
                  </span>

                  <span
                    className="diff-card-tagline mt-0.5 text-[10px] sm:text-[11px] [@media(max-height:500px)]:text-[9.5px] font-medium uppercase tracking-[0.14em] whitespace-nowrap transition-colors duration-200"
                    style={{ color: active ? accent.tagline : 'rgba(207, 196, 176, 0.74)' }}
                  >
                    {spec.tagline}
                  </span>

                  <span className="diff-card-spec mt-1.5 [@media(max-height:500px)]:mt-0.5 text-[11px] [@media(max-height:500px)]:text-[10px] leading-snug text-[#CFC4B0]/90 whitespace-nowrap">
                    {spec.seals} · {spec.detail}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Primary Play & Endless Mode Buttons side-by-side directly UNDER the Difficulty Area */}
        <div className="animate-stagger-3 flex items-center justify-center gap-3 sm:gap-4 [@media(max-height:500px)]:gap-2.5 pt-1 [@media(max-height:500px)]:pt-0">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="title-play-btn lacquer-btn-primary cta-sheen animate-cta-pulse relative overflow-hidden group min-w-[11.5rem] sm:min-w-[13.5rem] [@media(max-height:500px)]:min-w-[10.5rem] px-7 sm:px-9 [@media(max-height:500px)]:px-6 py-3.5 sm:py-4 [@media(max-height:500px)]:py-2.5 font-display text-lg sm:text-xl [@media(max-height:500px)]:text-base font-semibold tracking-wider uppercase rounded-md hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F8D47A]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3px] rounded-sm border border-[#FFF4D6]/22"
            />
            <BrassCorner className="absolute top-1 left-1 w-3 h-3 opacity-90" />
            <BrassCorner className="absolute top-1 right-1 w-3 h-3 rotate-90 opacity-90" />
            <BrassCorner className="absolute bottom-1 left-1 w-3 h-3 -rotate-90 opacity-90" />
            <BrassCorner className="absolute bottom-1 right-1 w-3 h-3 rotate-180 opacity-90" />
            <span className="relative z-10 flex items-center justify-center gap-2.5">
              <svg
                viewBox="0 0 16 16"
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M4 2.2L13.5 8L4 13.8V2.2Z" />
              </svg>
              <span>Play</span>
            </span>
          </button>

          <button
            type="button"
            data-start-endless="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartEndless();
            }}
            className="title-endless-btn lacquer-btn-secondary relative overflow-hidden group min-w-[11.5rem] sm:min-w-[13.5rem] [@media(max-height:500px)]:min-w-[10.5rem] px-6 sm:px-8 [@media(max-height:500px)]:px-5 py-3.5 sm:py-4 [@media(max-height:500px)]:py-2.5 font-display text-lg sm:text-xl [@media(max-height:500px)]:text-base font-semibold tracking-wider uppercase rounded-md text-[#F8D47A] hover:text-[#FFF2CC] hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F8D47A]"
            style={{
              borderColor: 'rgba(229, 169, 60, 0.52)',
              boxShadow: '0 10px 22px rgba(4, 6, 12, 0.56), inset 0 1px 0 rgba(255, 240, 200, 0.16)',
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3px] rounded-sm border border-[#E5A93C]/20"
            />
            <BrassCorner className="absolute top-1 left-1 w-3 h-3 opacity-80" />
            <BrassCorner className="absolute top-1 right-1 w-3 h-3 rotate-90 opacity-80" />
            <BrassCorner className="absolute bottom-1 left-1 w-3 h-3 -rotate-90 opacity-80" />
            <BrassCorner className="absolute bottom-1 right-1 w-3 h-3 rotate-180 opacity-80" />
            <span className="relative z-10 flex items-center justify-center gap-2.5">
              <svg
                viewBox="0 0 24 16"
                className="w-5 h-3.5 transition-transform duration-150 group-hover:scale-105"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18.2 4.2c-2.2 0-3.7 1.8-6.2 3.8-2.5 2-4 3.8-6.2 3.8A3.8 3.8 0 0 1 2 8a3.8 3.8 0 0 1 3.8-3.8c2.2 0 3.7 1.8 6.2 3.8 2.5 2 4 3.8 6.2 3.8A3.8 3.8 0 0 0 22 8a3.8 3.8 0 0 0-3.8-3.8Z" />
              </svg>
              <span>Endless</span>
            </span>
          </button>
        </div>

        <p
          data-testid="title-loadout-summary"
          className="animate-stagger-3 text-[11px] [@media(max-height:500px)]:text-[10px] tracking-[0.06em] text-[#CFC4B0]/85 hud-text-shadow text-center mt-0"
        >
          <span className="font-medium text-[#F3EBDC]">{CENSER_CATALOG[censerId].name}</span>
          {totalForgeRank > 0 && (
            <>
              <span className="mx-1.5 text-[#E5A93C]/55" aria-hidden="true">·</span>
              <span className="text-[#FFE291]">Forge +{totalForgeRank}</span>
            </>
          )}
          {activeVows.length > 0 ? (
            <>
              <span className="mx-1.5 text-[#E5A93C]/55" aria-hidden="true">·</span>
              <span className="text-[#F8D47A]">
                {activeVows.length} Vow{activeVows.length > 1 ? 's' : ''} (+{vowBonusPct}% Spoils)
              </span>
            </>
          ) : (
            <>
              <span className="mx-1.5 text-[#E5A93C]/55" aria-hidden="true">·</span>
              <span>No Temple Vows</span>
            </>
          )}
        </p>
      </div>

      {/* Bottom Safe Margin: Responsive Ad Banner + Quiet Control Summary */}
      <div className="animate-stagger-4 relative z-10 flex flex-col items-center gap-2 [@media(max-height:500px)]:gap-1 pt-2 [@media(max-height:500px)]:pt-1">
        <AdBannerSlot placement="title_bottom" className="w-full" />
        {gamepadConnected ? (
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] sm:text-xs text-[#E6DCCB]/85 hud-text-shadow">
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="LS" /> <span>Move</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="A / RT" /> <span>Strike</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="B / LB" /> <span>Dash</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="Y / RB" /> <span>Parry</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="X" /> <span>Interact</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="Start" /> <span>Pause</span>
            </span>
          </div>
        ) : touchEnabled ? (
          <div className="flex items-center gap-3 text-[11px] sm:text-xs text-[#E6DCCB]/85 hud-text-shadow">
            <span>Left Stick Move</span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span>Strike &amp; Interact</span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span>Dash &amp; Bell Parry</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] sm:text-xs text-[#E6DCCB]/85 hud-text-shadow">
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="WASD" /> <span>Move</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="Click / J" /> <span>Strike</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="Space" /> <span>Dash</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="E" /> <span>Parry</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="F" /> <span>Interact</span>
            </span>
            <span className="text-[#E5A93C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KeyCap label="Esc" /> <span>Pause</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
