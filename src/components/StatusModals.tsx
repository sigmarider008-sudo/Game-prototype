import { CENSER_CATALOG, RELIC_CATALOG, RESONANCE_CATALOG, VOW_CATALOG } from '../game/constants';
import { countRelicStacks, findCompletedResonance, findSynergyHint } from '../game/rules';
import type { HudSnapshot, RelicId, RunRank } from '../game/types';
import { BlessingMedallion, RankCrestMedallion } from './HudSprites';
import { AdBannerSlot } from './AdBannerSlot';
import { BrassCorner, CinderFlameIcon } from './Icons';

const RANK_LABELS: Record<RunRank, string> = {
  S: 'Master Rank',
  A: 'Radiant Rank',
  B: 'Steady Rank',
  C: 'Kindled Rank',
};

const ROMAN_RANK = ['', 'I', 'II', 'III'] as const;

interface StatusModalsProps {
  hud: HudSnapshot;
  touchEnabled?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onChooseRelic: (id: RelicId) => void;
  onContinueEndless: () => void;
  onOpenArmory?: () => void;
}

export function StatusModals({
  hud,
  touchEnabled = false,
  onResume,
  onRestart,
  onTitle,
  onChooseRelic,
  onContinueEndless,
  onOpenArmory,
}: StatusModalsProps) {
  const relicStacks = countRelicStacks(hud.relics);

  if (hud.phase === 'paused') {
    const stackedEntries = (Object.entries(relicStacks) as Array<[RelicId, number]>);
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-3 [@media(max-height:500px)]:gap-2 overflow-y-auto bg-[#0C1018]/74 p-4 [@media(max-height:500px)]:p-2">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="lacquer-panel relative animate-modal-enter w-full max-w-sm rounded-lg p-7 sm:p-8 [@media(max-height:500px)]:p-4 flex flex-col gap-5 [@media(max-height:500px)]:gap-3"
        >
          <BrassCorner className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 w-4 h-4 sm:w-5 sm:h-5" />
          <BrassCorner className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-4 h-4 sm:w-5 sm:h-5 rotate-90" />
          <BrassCorner className="absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 w-4 h-4 sm:w-5 sm:h-5 -rotate-90" />
          <BrassCorner className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 w-4 h-4 sm:w-5 sm:h-5 rotate-180" />

          <div className="flex flex-col gap-1 text-center">
            <h2 id="pause-title" className="font-display text-3xl font-semibold theme-accent-text">
              Paused
            </h2>
            <p className="text-xs tracking-[0.06em] theme-muted-text tabular-nums">
              {hud.endless ? `Room ${hud.roomNumber}` : `Room ${hud.roomNumber}/${hud.totalRooms}`} · {CENSER_CATALOG[hud.censerId].name} · {hud.score.toLocaleString()}
              {hud.activeVows.length > 0 ? ` · ${hud.activeVows.length} Vow${hud.activeVows.length > 1 ? 's' : ''}` : ''}
            </p>
          </div>

          {(stackedEntries.length > 0 || hud.activeVows.length > 0) && (
            <div className="flex flex-col gap-2.5 pt-3 border-t border-[#E5A93C]/20">
              {stackedEntries.length > 0 && (
                <>
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#C7BDA9] text-center">
                    Active Blessings
                  </span>
                  <div className="flex flex-wrap justify-center gap-2">
                    {stackedEntries.map(([id, count]) => {
                      const def = RELIC_CATALOG[id];
                      return (
                        <div
                          key={id}
                          title={`${def.name} (Rank ${ROMAN_RANK[count]}): ${def.effect}`}
                          className="flex items-center gap-1.5 pr-2.5 pl-1 py-1 rounded-md bg-[#182030]/90 border border-[#E5A93C]/30"
                        >
                          <BlessingMedallion relicId={id} sizeClass="w-7 h-7" />
                          <span className="text-[11px] font-medium text-[#F3EBDC]">
                            {def.name}
                            {count > 1 ? ` ×${count}` : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
              {hud.resonances.length > 0 && (
                <p className="text-[11px] text-center text-[#FFE291]">
                  Resonance: {hud.resonances.map((r) => RESONANCE_CATALOG[r].name).join(' · ')}
                </p>
              )}
              {hud.activeVows.length > 0 && (
                <p className="text-[11px] text-center text-[#FF9E84]">
                  Vows: {hud.activeVows.map((v) => VOW_CATALOG[v].name).join(' · ')}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="lacquer-btn-primary w-full py-2.5 px-4 rounded-md font-semibold hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="lacquer-btn-secondary w-full py-2.5 px-4 rounded-md text-[#F3EBDC] font-medium hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="w-full py-2 px-4 rounded-md text-[#C7BDA9] hover:text-[#F3EBDC] font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Title Screen
            </button>
          </div>

          <p className="text-[10px] tracking-[0.06em] text-[#C7BDA9]/75 text-center border-t border-[#E5A93C]/16 pt-3">
            {hud.gamepadConnected
              ? 'LS Move · RS Aim · A/RT Strike · B/LB Dash · Y/RB Parry · X Interact · Start Resume'
              : touchEnabled
                ? 'Left Stick Move · Strike · Dash · Parry · Interact'
                : 'WASD Move · Click/J Strike · Space Dash · E Parry · F Interact · M Mute'}
          </p>
        </div>
        <AdBannerSlot placement="pause_bottom" className="w-full" />
      </div>
    );
  }

  if (hud.phase === 'draft') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-3 [@media(max-height:500px)]:gap-2 overflow-y-auto bg-[#0C1018]/78 p-4 [@media(max-height:500px)]:p-2">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="draft-title"
          data-testid="blessing-draft-modal"
          className="lacquer-panel relative animate-modal-enter w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-lg p-6 sm:p-9 [@media(max-height:500px)]:p-4 flex flex-col gap-6 [@media(max-height:500px)]:gap-3"
        >
          <BrassCorner className="absolute top-2.5 left-2.5" />
          <BrassCorner className="absolute top-2.5 right-2.5 rotate-90" />
          <BrassCorner className="absolute bottom-2.5 left-2.5 -rotate-90" />
          <BrassCorner className="absolute bottom-2.5 right-2.5 rotate-180" />

          <div className="flex flex-col gap-1 text-center">
            <h2 id="draft-title" className="font-display text-3xl sm:text-4xl font-semibold theme-accent-text">
              Choose a Blessing
            </h2>
            <p className="text-sm theme-muted-text">
              {hud.roomId === 'shrine'
                ? 'Relic Shrine · Select one blessing before entering the next gate'
                : hud.roomId === 'sanctum'
                  ? 'Sanctum cleared · Select a blessing before pressing deeper'
                  : (hud.wave + 1) % hud.totalWaves === 0
                    ? `Wave ${hud.wave} cleared · Choose a blessing before the Eclipse Warden arrives`
                    : `Wave ${hud.wave} cleared · Select one relic before Wave ${hud.wave + 1} begins`}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {hud.draftChoices.map((relic, idx) => {
              const currentCount = relicStacks[relic.id] ?? 0;
              const nextRank = currentCount > 0 ? Math.min(3, currentCount + 1) : 0;
              const resonance = findCompletedResonance(hud.relics, relic.id);
              const synergyHint =
                !resonance && nextRank === 0 ? findSynergyHint(hud.relics, relic.id) : null;
              return (
                <button
                  key={relic.id}
                  type="button"
                  data-testid={`blessing-card-${relic.id}`}
                  onClick={() => onChooseRelic(relic.id)}
                  style={{
                    animationDelay: `${idx * 60}ms`,
                    borderColor: resonance ? resonance.accentHex : undefined,
                  }}
                  className="lacquer-card relative group animate-stagger-1 h-full text-center sm:text-left rounded-md p-4 hover:-translate-y-1.5 cursor-pointer flex sm:flex-col items-center sm:items-stretch gap-3.5 focus-visible:outline-2 focus-visible:outline-[#F8D47A]"
                >
                  <div className="flex items-center justify-between w-auto sm:w-full shrink-0">
                    <span className="transition-transform duration-150 group-hover:scale-108">
                      <BlessingMedallion relicId={relic.id} sizeClass="w-14 h-14 sm:w-16 sm:h-16" />
                    </span>
                    <kbd className="hidden sm:inline-flex text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#182030] text-[#C7BDA9] border border-[#E5A93C]/30 group-hover:text-[#F8D47A] group-hover:border-[#F8D47A]/60 tabular-nums self-start">
                      {idx + 1}
                    </kbd>
                  </div>
                  <div className="flex flex-col gap-1 sm:pt-2 sm:border-t sm:border-[#E5A93C]/16 text-left">
                    {resonance && (
                      <span
                        className="text-[10px] uppercase tracking-[0.14em] font-semibold leading-tight"
                        style={{ color: resonance.accentHex }}
                      >
                        Completes {resonance.name}
                      </span>
                    )}
                    {nextRank > 0 && !resonance && (
                      <span className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[#F8D47A] leading-tight">
                        Rank {ROMAN_RANK[nextRank]}
                      </span>
                    )}
                    <span className="font-display text-lg font-semibold text-[#F3EBDC] group-hover:text-[#FFE699] transition-colors leading-snug">
                      {relic.name}
                    </span>
                    <span className="text-xs leading-relaxed text-[#C7BDA9]">
                      {resonance ? resonance.effect : relic.effect}
                    </span>
                    {synergyHint && (
                      <span
                        className="text-[10px] leading-snug mt-0.5 opacity-90"
                        style={{ color: synergyHint.resonance.accentHex }}
                      >
                        Pairs with {synergyHint.partner.name} → {synergyHint.resonance.name}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <AdBannerSlot placement="draft_bottom" className="w-full" />
      </div>
    );
  }

  if ((hud.phase === 'gameover' || hud.phase === 'victory') && hud.endRun) {
    const run = hud.endRun;
    const isWin = run.outcome === 'victory';
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-3 [@media(max-height:500px)]:gap-2 overflow-y-auto bg-[#0C1018]/80 p-3 sm:p-6 [@media(max-height:500px)]:p-2">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-title"
          data-testid="end-run-modal"
          className="end-run-panel lacquer-panel relative animate-modal-enter w-full max-w-[680px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-lg px-6 py-6 sm:px-8 sm:py-7 [@media(max-height:500px)]:px-5 [@media(max-height:500px)]:py-4 grid grid-cols-1 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)] [@media(max-height:500px)]:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-5 sm:gap-8 [@media(max-height:500px)]:gap-5 items-center"
        >
          <BrassCorner className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 w-4 h-4 sm:w-5 sm:h-5" />
          <BrassCorner className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-4 h-4 sm:w-5 sm:h-5 rotate-90" />
          <BrassCorner className="absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 w-4 h-4 sm:w-5 sm:h-5 -rotate-90" />
          <BrassCorner className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 w-4 h-4 sm:w-5 sm:h-5 rotate-180" />

          {/* Left Column: Rank Crest & Outcome Identity */}
          <div className="relative flex flex-col items-center justify-center text-center pb-4 sm:pb-0 sm:pr-7 [@media(max-height:500px)]:pb-0 [@media(max-height:500px)]:pr-4 border-b sm:border-b-0 sm:border-r [@media(max-height:500px)]:border-b-0 [@media(max-height:500px)]:border-r border-[#E5A93C]/22 gap-1.5 [@media(max-height:500px)]:gap-1">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute w-40 h-40 rounded-full opacity-55"
              style={{
                background: isWin
                  ? 'radial-gradient(circle, rgba(248, 212, 122, 0.24) 0%, rgba(248, 212, 122, 0) 70%)'
                  : 'radial-gradient(circle, rgba(232, 93, 70, 0.24) 0%, rgba(232, 93, 70, 0) 70%)',
              }}
            />
            {run.isNewBest && (
              <span className="relative z-10 text-[10px] uppercase tracking-[0.22em] font-semibold text-[#FFE08E] animate-badge-glow">
                New Record
              </span>
            )}
            <RankCrestMedallion
              rank={run.rank}
              sizeClass="end-run-crest relative z-10 w-24 h-24 sm:w-28 sm:h-28 [@media(max-height:500px)]:w-20 [@media(max-height:500px)]:h-20"
            />
            <span className="relative z-10 text-[10px] sm:text-[11px] uppercase tracking-[0.18em] theme-accent-text font-semibold -mt-1">
              {RANK_LABELS[run.rank]}
            </span>
            <h2
              id="end-title"
              className={`end-run-title relative z-10 font-display text-2xl sm:text-[28px] [@media(max-height:500px)]:text-xl font-semibold leading-tight mt-0.5 ${
                isWin ? 'text-[#F8D47A]' : 'text-[#F2735B]'
              }`}
            >
              {isWin ? 'Courtyard Kindled' : 'Flame Extinguished'}
            </h2>
            <p className="relative z-10 text-[11px] sm:text-xs text-[#C7BDA9] leading-snug">
              {isWin
                ? `All ${run.totalWaves} rooms cleared in ${run.elapsedSeconds}s`
                : `${
                    hud.endless
                      ? `Endless · Room ${hud.roomNumber}`
                      : `Room ${hud.roomNumber} of ${hud.totalRooms}`
                  }${
                    run.bossHpPctRemaining > 0 ? ` · Warden ${run.bossHpPctRemaining}% left` : ''
                  }`}
            </p>
            <div className="relative z-10 mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#FFE291] tabular-nums">
              <CinderFlameIcon className="w-3.5 h-3.5 shrink-0" />
              <span>+{run.cindersEarned} Cinders</span>
              <span className="text-[#C7BDA9]/70 font-normal">
                · {run.totalCinders.toLocaleString()} Banked
              </span>
            </div>
          </div>

          {/* Right Column: 2x2 Tabular Stat Ledger & Horizontal Action Controls */}
          <div className="flex flex-col justify-between gap-5 [@media(max-height:500px)]:gap-3.5">
            <div className="end-run-stats grid grid-cols-2 border-y border-[#E5A93C]/22 divide-x divide-[#E5A93C]/16">
              <div className="flex flex-col gap-3 [@media(max-height:500px)]:gap-2 pr-4 py-3 [@media(max-height:500px)]:py-2.5">
                <div className="flex flex-col animate-stagger-1">
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#C7BDA9]">
                    Score
                  </span>
                  <span className="font-display text-2xl [@media(max-height:500px)]:text-xl font-semibold text-[#F3EBDC] tabular-nums leading-tight">
                    {run.score.toLocaleString()}
                  </span>
                </div>
                <div className="flex flex-col pt-2.5 [@media(max-height:500px)]:pt-2 border-t border-[#E5A93C]/14 animate-stagger-3">
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#C7BDA9]">
                    Max Combo
                  </span>
                  <span className="font-display text-xl [@media(max-height:500px)]:text-lg font-semibold text-[#F3EBDC] tabular-nums leading-tight">
                    {run.maxCombo}×
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3 [@media(max-height:500px)]:gap-2 pl-4 py-3 [@media(max-height:500px)]:py-2.5">
                <div className="flex flex-col animate-stagger-2">
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#C7BDA9]">
                    Best
                  </span>
                  <span className="font-display text-2xl [@media(max-height:500px)]:text-xl font-semibold text-[#F8D47A] tabular-nums leading-tight">
                    {run.bestScore.toLocaleString()}
                  </span>
                </div>
                <div className="flex flex-col pt-2.5 [@media(max-height:500px)]:pt-2 border-t border-[#E5A93C]/14 animate-stagger-4">
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#C7BDA9]">
                    {isWin ? 'Parries' : 'Slain'}
                  </span>
                  <span className="font-display text-xl [@media(max-height:500px)]:text-lg font-semibold text-[#F3EBDC] tabular-nums leading-tight">
                    {isWin ? run.parriesLanded : run.enemiesDefeated}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 [@media(max-height:500px)]:gap-2">
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="lacquer-btn-primary cta-sheen relative overflow-hidden w-full py-2.5 [@media(max-height:500px)]:py-2 px-4 rounded-md font-semibold text-sm sm:text-base hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                {isWin ? 'Play Again' : 'Try Again'}
              </button>

              <div
                className={`grid gap-2 ${
                  isWin
                    ? onOpenArmory
                      ? 'grid-cols-3'
                      : 'grid-cols-2'
                    : onOpenArmory
                      ? 'grid-cols-2'
                      : 'grid-cols-1'
                }`}
              >
                {isWin && (
                  <button
                    type="button"
                    onClick={onContinueEndless}
                    className="lacquer-btn-secondary w-full py-2 [@media(max-height:500px)]:py-1.5 px-2.5 rounded-md theme-accent-text text-xs sm:text-sm font-medium hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
                  >
                    Endless
                  </button>
                )}
                {onOpenArmory && (
                  <button
                    type="button"
                    data-testid="end-run-armory-btn"
                    onClick={onOpenArmory}
                    className="lacquer-btn-secondary w-full py-2 [@media(max-height:500px)]:py-1.5 px-2.5 rounded-md text-[#FFE291] hover:text-[#FFF5D6] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Armory
                  </button>
                )}
                <button
                  type="button"
                  onClick={onTitle}
                  className="lacquer-btn-secondary w-full py-2 [@media(max-height:500px)]:py-1.5 px-2.5 rounded-md text-[#C7BDA9] hover:text-[#F3EBDC] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  Title Screen
                </button>
              </div>

              <p className="text-[10px] text-[#C7BDA9]/75 text-center leading-tight">
                {CENSER_CATALOG[run.censerId].name}
                {run.activeVows.length > 0 ? ` · ${run.activeVows.length} Vow${run.activeVows.length > 1 ? 's' : ''}` : ''}
                {run.resonances.length > 0
                  ? ` · ${run.resonances.map((r) => RESONANCE_CATALOG[r].name).join(', ')}`
                  : ''}
              </p>
            </div>
          </div>
        </div>
        <AdBannerSlot placement="end_run_bottom" className="w-full" />
      </div>
    );
  }

  return null;
}
