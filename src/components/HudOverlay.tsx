import { useEffect, useRef, useState } from 'react';
import { RELIC_CATALOG, RESONANCE_CATALOG } from '../game/constants';
import { computeBossHealthBarState, countRelicStacks } from '../game/rules';
import type { HudSnapshot, RelicId } from '../game/types';
import { ActionMedallion } from './HudSprites';
import {
  FlamePip,
  PauseIcon,
  RelicGlyph,
  RestartIcon,
  SettingsIcon,
  VitalitySeal,
} from './Icons';

interface HudOverlayProps {
  hud: HudSnapshot;
  touchEnabled: boolean;
  onOpenSettings: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export function HudOverlay({
  hud,
  touchEnabled,
  onOpenSettings,
  onTogglePause,
  onRestart,
}: HudOverlayProps) {
  const prevScoreRef = useRef(hud.score);
  const [scoreBumpId, setScoreBumpId] = useState(0);
  const [lastDelta, setLastDelta] = useState<{ id: number; amount: number } | null>(null);

  const prevDashReady = useRef(true);
  const prevParryReady = useRef(true);
  const [dashPulseId, setDashPulseId] = useState(0);
  const [parryPulseId, setParryPulseId] = useState(0);

  useEffect(() => {
    const diff = hud.score - prevScoreRef.current;
    if (diff > 0) {
      setScoreBumpId((n) => n + 1);
      setLastDelta({ id: Date.now() + Math.random(), amount: diff });
    }
    prevScoreRef.current = hud.score;
  }, [hud.score]);

  useEffect(() => {
    const dashReady = hud.dashReadyPct >= 0.99;
    if (dashReady && !prevDashReady.current) setDashPulseId((n) => n + 1);
    prevDashReady.current = dashReady;

    const parryReady = hud.parryReadyPct >= 0.99;
    if (parryReady && !prevParryReady.current) setParryPulseId((n) => n + 1);
    prevParryReady.current = parryReady;
  }, [hud.dashReadyPct, hud.parryReadyPct]);

  const showHud = hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'draft';
  if (!showHud) return null;

  const dashReady = hud.dashReadyPct >= 0.99;
  const parryReady = hud.parryReadyPct >= 0.99;
  const stackedRelics = Object.entries(countRelicStacks(hud.relics)) as Array<[RelicId, number]>;

  return (
    <div className="hud-overlay-root fixed inset-0 pointer-events-none z-10 flex flex-col justify-between pt-[max(0.85rem,env(safe-area-inset-top))] pb-[max(0.85rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:p-6 [@media(max-height:500px)]:py-2.5">
      {/* Minimal Top Perimeter HUD (unboxed, clean twilight-temple aesthetic) */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Minimal Vitality Wax Seals + Warmth Pips */}
        <div className="flex flex-col gap-1.5 pt-0.5">
          <div
            className="flex items-center gap-1"
            aria-label={`Vitality ${hud.hp} of ${hud.maxHp}`}
          >
            {Array.from({ length: hud.maxHp }).map((_, i) => {
              const state =
                i < hud.hp
                  ? hud.hp === 1
                    ? 'cracked'
                    : 'full'
                  : 'empty';
              return (
                <VitalitySeal
                  key={`${i}-${state}`}
                  state={state}
                  index={i}
                  critical={hud.hp === 1 && i === 0}
                  className="w-5 h-5 sm:w-[22px] sm:h-[22px]"
                />
              );
            })}
            {hud.bastionWardReady && (
              <svg
                viewBox="0 0 24 24"
                data-testid="hud-bastion-ward"
                aria-label="Bastion Ward ready"
                className="w-5 h-5 sm:w-[22px] sm:h-[22px] ml-0.5 shrink-0 animate-seal-pop"
              >
                <title>Bastion Ward ready — absorbs 1 hit</title>
                <path
                  d="M12 2.5 L20 6 V12 C20 17 16.5 20.4 12 22 C7.5 20.4 4 17 4 12 V6 Z"
                  fill="#E5A93C"
                  stroke="#121620"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 5.2 L17.2 7.5 V12 C17.2 15.2 14.8 17.8 12 19.1 C9.2 17.8 6.8 15.2 6.8 12 V7.5 Z"
                  fill="#FFE69E"
                  opacity="0.72"
                />
              </svg>
            )}
          </div>

          <div
            className="flex items-center gap-1.5 hud-text-shadow"
            title={`Lit braziers (${hud.braziersLit}/${hud.braziersTotal}) — ×${hud.multiplier} kill score & room bonus`}
          >
            <div
              className="flex items-center gap-0.5"
              aria-label={`${hud.braziersLit} of ${hud.braziersTotal} braziers lit, ×${hud.multiplier} score multiplier`}
            >
              {Array.from({ length: Math.max(4, hud.braziersTotal) }).map((_, i) => (
                <FlamePip
                  key={i}
                  lit={i < hud.braziersLit}
                  index={i}
                  className="w-3.5 h-3.5"
                />
              ))}
            </div>
            <span
              key={`warmth-${hud.multiplier}`}
              className="font-display text-sm font-semibold tabular-nums leading-none animate-score-bump theme-accent-text"
            >
              ×{hud.multiplier}
            </span>
            {hud.kilnAuraActive && (
              <span className="ml-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF9E70] leading-none">
                +22%
              </span>
            )}
          </div>

          {touchEnabled && !hud.gamepadConnected && stackedRelics.length > 0 && (
            <div
              className="flex items-center gap-1 pt-0.5"
              aria-label="Collected blessings"
            >
              {stackedRelics.map(([id, count]) => (
                <div
                  key={id}
                  title={`${RELIC_CATALOG[id].name}${count > 1 ? ` ×${count}` : ''}`}
                  className="relative w-5 h-5 animate-seal-pop"
                >
                  <RelicGlyph glyph={RELIC_CATALOG[id].glyph} className="w-5 h-5" />
                  {count > 1 && (
                    <span className="absolute -right-1 -bottom-1 text-[8px] font-bold text-[#FFE291] hud-text-shadow tabular-nums leading-none">
                      ×{count}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Center: Minimal Wave Counter OR Minimalistic Boss Health Bar */}
        <div
          className={`flex flex-col items-center gap-1 min-w-[180px] flex-1 pt-0.5 ${
            hud.bossActive ? 'max-w-[330px]' : 'max-w-[320px]'
          }`}
        >
          {hud.bossActive ? (
            (() => {
              const bossBar = computeBossHealthBarState(
                hud.bossHp,
                hud.bossMaxHp,
                hud.bossGhostHp,
                hud.bossPhase
              );
              return (
                <div
                  className="w-full flex flex-col items-center gap-1 animate-modal-enter hud-text-shadow"
                  data-testid="boss-health-container"
                  data-phase={hud.bossPhase}
                >
                  <div className="flex items-baseline justify-between w-full gap-3">
                    <span
                      className={`font-display text-[11px] sm:text-xs font-semibold tracking-[0.14em] uppercase ${
                        bossBar.isPhase2 ? 'text-[#FFB39E]' : 'theme-accent-text'
                      }`}
                    >
                      {hud.bossName}
                      {bossBar.isPhase2 && (
                        <span className="ml-1.5 text-[10px] tracking-[0.18em] text-[#FF7E61]">
                          II
                        </span>
                      )}
                    </span>
                    <span
                      data-testid="boss-health-text"
                      className="text-[11px] text-[#F3EBDC]/85 font-medium tabular-nums"
                    >
                      {hud.bossHp.toLocaleString()} / {hud.bossMaxHp.toLocaleString()}
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label={`${hud.bossName} health`}
                    aria-valuemin={0}
                    aria-valuemax={Math.max(1, hud.bossMaxHp)}
                    aria-valuenow={Math.max(0, hud.bossHp)}
                    data-testid="boss-health-bar"
                    className={`relative w-full h-1.5 rounded-full overflow-hidden bg-[#0A0C13]/75 ring-1 ${
                      bossBar.isPhase2
                        ? 'ring-[#FF6A4A]/55 shadow-[0_0_10px_rgba(255,90,54,0.35),0_1px_6px_rgba(0,0,0,0.7)]'
                        : 'ring-[#E5A93C]/40 shadow-[0_1px_6px_rgba(0,0,0,0.7)]'
                    }`}
                  >
                    {/* Delayed ivory-gold damage trail */}
                    <div
                      data-testid="boss-health-ghost"
                      className="absolute inset-y-0 left-0 w-full rounded-full bg-[#FFE4B5]/70 transition-transform duration-300 ease-out origin-left"
                      style={{
                        transform: `scaleX(${bossBar.ghostPct})`,
                      }}
                    />
                    {/* Active molten cinnabar-amber health bar */}
                    <div
                      data-testid="boss-health-fill"
                      className={`absolute inset-y-0 left-0 w-full rounded-full origin-left transition-transform duration-100 ease-out ${
                        bossBar.isPhase2
                          ? 'bg-gradient-to-r from-[#B81C2A] via-[#FF4A38] to-[#FFD274]'
                          : 'bg-gradient-to-r from-[#9E241C] via-[#D94E3B] to-[#F2A65A]'
                      }`}
                      style={{
                        transform: `scaleX(${bossBar.hpPct})`,
                      }}
                    />
                    {/* Subtle 50% Phase II notch */}
                    <span
                      className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1px] pointer-events-none ${
                        bossBar.crossedPhase2Threshold
                          ? 'bg-[#FFE4A0]/55'
                          : 'bg-[#0B0D14]/70'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="flex flex-col items-center gap-0.5 -mt-2 [@media(max-height:500px)]:-mt-0.5 hud-text-shadow">
              <div className="flex items-center gap-2 text-[11px] [@media(max-height:500px)]:text-[10px] uppercase tracking-[0.16em] px-3 py-0.5 rounded-sm bg-[#0B0E17]/78 border border-[#E5A93C]/22 shadow-[0_2px_10px_rgba(0,0,0,0.55)]">
                <span className="theme-muted-text font-medium whitespace-nowrap">
                  {hud.endless
                    ? `Room ${hud.roomNumber}`
                    : `Room ${hud.roomNumber}/${hud.totalRooms}`}
                </span>
                <span style={{ color: 'var(--theme-accent)' }} aria-hidden="true">·</span>
                <span
                  key={`status-${hud.gatesOpen ? 'gate' : hud.shrineActive || (hud.roomId === 'shrine' && hud.phase === 'draft') ? 'shrine' : hud.enemiesRemaining}`}
                  className="font-semibold text-[#F3EBDC] tabular-nums whitespace-nowrap animate-seal-pop"
                >
                  {hud.gatesOpen
                    ? 'Choose Gate'
                    : hud.shrineActive || (hud.roomId === 'shrine' && hud.phase === 'draft')
                      ? 'Shrine'
                      : hud.phase === 'draft'
                        ? 'Blessing'
                        : `${hud.enemiesRemaining} Left`}
                </span>
              </div>
            </div>
          )}

          {/* Minimal Calligraphic Wave & Boss Phase Announcement */}
          {hud.waveBanner && hud.phase === 'playing' && (
            <div
              key={`wave-${hud.waveBanner}-${hud.waveBannerTone}`}
              data-testid="hud-announcement-banner"
              data-tone={hud.waveBannerTone}
              className="mt-14 [@media(max-height:500px)]:mt-8 pointer-events-none flex flex-col items-center gap-0.5 animate-wave-title hud-text-shadow"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-8 sm:w-12 h-[1.5px] origin-right animate-wave-line ${
                    hud.waveBannerTone === 'wave'
                      ? 'bg-gradient-to-l from-[#E5A93C]/85 to-transparent'
                      : 'bg-gradient-to-l from-[#FF8A70]/90 to-transparent'
                  }`}
                />
                <span
                  className={`font-display text-sm sm:text-base font-semibold tracking-wide whitespace-nowrap ${
                    hud.waveBannerTone === 'phase2'
                      ? 'text-[#FF9E84]'
                      : hud.waveBannerTone === 'boss'
                        ? 'text-[#FFB899]'
                        : 'text-[#FFE6A3]'
                  }`}
                >
                  {hud.waveBanner}
                </span>
                <span
                  className={`w-8 sm:w-12 h-[1.5px] origin-left animate-wave-line ${
                    hud.waveBannerTone === 'wave'
                      ? 'bg-gradient-to-r from-[#E5A93C]/85 to-transparent'
                      : 'bg-gradient-to-r from-[#FF8A70]/90 to-transparent'
                  }`}
                />
              </div>
              {hud.waveBannerSubtitle && (
                <span className="text-[10px] uppercase tracking-[0.16em] text-[#D8CEBC]/90 leading-none whitespace-nowrap">
                  {hud.waveBannerSubtitle}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Clean Tabular Score + Minimal Utility Icons */}
        <div className="flex items-center gap-3.5">
          <div className="relative flex flex-col items-end hud-text-shadow">
            <span className="text-[10px] uppercase tracking-[0.16em] theme-muted-text leading-none mb-0.5">
              Score
            </span>
            <span
              key={`score-${scoreBumpId}`}
              data-testid="hud-score"
              className={`font-display text-2xl sm:text-[26px] font-semibold tabular-nums leading-none ${
                scoreBumpId > 0 ? 'animate-score-bump theme-accent-text' : 'text-[#F3EBDC]'
              }`}
            >
              {hud.score.toLocaleString()}
            </span>
            {lastDelta && (
              <span
                key={`delta-${lastDelta.id}`}
                className="absolute right-0 -bottom-4 text-[11px] font-semibold theme-accent-text tabular-nums animate-float-delta pointer-events-none"
              >
                +{lastDelta.amount}
              </span>
            )}
            {hud.comboCount >= 2 && (
              <span
                key={`combo-${hud.comboCount}`}
                className="mt-0.5 text-[11px] font-semibold text-[#F2735B] tabular-nums animate-score-bump"
              >
                {hud.comboCount}×
              </span>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-settings-btn"
              aria-label="Settings"
              title="Settings"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="w-8 h-8 flex items-center justify-center rounded-md bg-[#121621]/45 hover:bg-[#1E2534]/80 border border-[#E5A93C]/22 hover:border-[#F8D47A]/55 text-[#E6DCCB]/85 hover:text-[#FFE291] transition-colors active:scale-95 cursor-pointer"
            >
              <SettingsIcon />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
              title="Pause (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-8 h-8 flex items-center justify-center rounded-md bg-[#121621]/45 hover:bg-[#1E2534]/80 border border-[#E5A93C]/22 hover:border-[#F8D47A]/55 text-[#E6DCCB]/85 hover:text-[#FFE291] transition-colors active:scale-95 cursor-pointer"
            >
              <PauseIcon />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart run"
              title="Restart (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="group w-8 h-8 flex items-center justify-center rounded-md bg-[#121621]/45 hover:bg-[#1E2534]/80 border border-[#E5A93C]/22 hover:border-[#F8D47A]/55 text-[#E6DCCB]/85 hover:text-[#FFE291] transition-colors active:scale-95 cursor-pointer"
            >
              <span className="transition-transform duration-200 group-hover:-rotate-45">
                <RestartIcon />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Perimeter: Relic Strip + Sculpted Combat Medallion Dock (desktop OR controller mode) */}
      {(!touchEnabled || hud.gamepadConnected) && (
        <div
          data-testid="hud-ability-dock"
          data-input-mode={hud.gamepadConnected ? 'gamepad' : 'keyboard'}
          className="relative flex items-end justify-center gap-4 hud-text-shadow"
        >
          {stackedRelics.length > 0 && (
            <div
              className="hidden sm:flex items-center gap-1.5 absolute left-0 bottom-0"
              aria-label="Collected blessings"
            >
              {stackedRelics.map(([id, count]) => (
                <div
                  key={id}
                  title={`${RELIC_CATALOG[id].name}${count > 1 ? ` ×${count}` : ''}: ${RELIC_CATALOG[id].effect}`}
                  className="relative w-7 h-7 animate-seal-pop"
                >
                  <RelicGlyph glyph={RELIC_CATALOG[id].glyph} className="w-7 h-7" />
                  {count > 1 && (
                    <span className="absolute -right-1 -bottom-0.5 text-[9px] font-bold text-[#FFE291] hud-text-shadow tabular-nums leading-none">
                      ×{count}
                    </span>
                  )}
                </div>
              ))}
              {hud.resonances.length > 0 && (
                <span
                  title={hud.resonances.map((r) => `${RESONANCE_CATALOG[r].name}: ${RESONANCE_CATALOG[r].effect}`).join(' · ')}
                  className="ml-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FFE291] hud-text-shadow whitespace-nowrap"
                >
                  ✦ {hud.resonances.map((r) => RESONANCE_CATALOG[r].name).join(' · ')}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-col items-center gap-1 min-w-[68px]">
            <ActionMedallion kind="attack" readyPct={1} sizeClass="w-11 h-11 sm:w-12 sm:h-12" />
            <div className="lacquer-keycap flex items-center justify-center gap-1.5 px-2 py-0.5 rounded">
              <kbd className="text-[9px] font-semibold text-[#FFE291]">
                {hud.gamepadConnected ? 'A / RT' : 'LMB'}
              </kbd>
              <span className="text-[10px] font-medium text-[#F3EBDC] leading-none">Strike</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1 min-w-[68px]">
            <ActionMedallion
              kind="dash"
              readyPct={hud.dashReadyPct}
              sizeClass="w-11 h-11 sm:w-12 sm:h-12"
              pulse={dashPulseId > 0}
            />
            <div
              className={`lacquer-keycap flex items-center justify-center gap-1.5 px-2 py-0.5 rounded ${
                dashReady ? 'opacity-100' : 'opacity-70'
              }`}
            >
              <kbd className="text-[9px] font-semibold text-[#F3EBDC]">
                {hud.gamepadConnected ? 'B / LB' : 'Space'}
              </kbd>
              <span className="text-[10px] font-medium text-[#F3EBDC] leading-none">Dash</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1 min-w-[68px]">
            <ActionMedallion
              kind="parry"
              readyPct={hud.parryReadyPct}
              sizeClass="w-11 h-11 sm:w-12 sm:h-12"
              pulse={parryPulseId > 0}
            />
            <div
              className={`lacquer-keycap flex items-center justify-center gap-1.5 px-2 py-0.5 rounded ${
                parryReady ? 'opacity-100' : 'opacity-70'
              }`}
            >
              <kbd className="text-[9px] font-semibold theme-accent-text">
                {hud.gamepadConnected ? 'Y / RB' : 'E'}
              </kbd>
              <span className="text-[10px] font-medium theme-accent-text leading-none">Parry</span>
            </div>
          </div>

          <div
            data-testid="hud-interact-slot"
            data-active={hud.shrineInRange ? 'true' : 'false'}
            className={`flex flex-col items-center gap-1 min-w-[68px] transition-opacity duration-150 ${
              hud.shrineInRange ? 'opacity-100' : hud.shrineActive ? 'opacity-80' : 'opacity-60'
            }`}
          >
            <ActionMedallion
              kind="interact"
              readyPct={hud.shrineInRange ? 1 : 0}
              sizeClass="w-11 h-11 sm:w-12 sm:h-12"
              pulse={hud.shrineInRange}
            />
            <div className="lacquer-keycap flex items-center justify-center gap-1.5 px-2 py-0.5 rounded">
              <kbd className="text-[9px] font-semibold text-[#FFE291]">
                {hud.gamepadConnected ? 'X' : 'F'}
              </kbd>
              <span className="text-[10px] font-medium text-[#FFE291] leading-none">Interact</span>
            </div>
          </div>
        </div>
      )}

      {/* Brief non-blocking damage pulse border tint */}
      {hud.damagePulse > 0.05 && (
        <div
          key={hud.hp}
          className="fixed inset-0 pointer-events-none border-4 border-[#D94E3B]/75 animate-damage-flash"
        />
      )}
    </div>
  );
}
