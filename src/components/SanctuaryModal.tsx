import { useEffect, useState } from 'react';
import {
  CENSER_CATALOG,
  RELIC_CATALOG,
  RESONANCE_CATALOG,
  SANCTUARY_UPGRADE_CATALOG,
  VOW_CATALOG,
} from '../game/constants';
import { ROOM_CATALOG } from '../game/rooms';
import {
  calculateVowMultiplier,
  getNextUpgradeCost,
  getUpgradeRank,
} from '../game/rules';
import type {
  CenserId,
  ResonanceId,
  RoomId,
  SanctuaryStats,
  SanctuaryUpgradeId,
  VowId,
} from '../game/types';
import { BrassCorner, CinderFlameIcon, CloseIcon } from './Icons';

interface SanctuaryModalProps {
  open: boolean;
  cinders: number;
  censerId: CenserId;
  unlockedCensers: CenserId[];
  activeVows: VowId[];
  upgrades: Partial<Record<SanctuaryUpgradeId, number>>;
  sanctuaryStats: SanctuaryStats;
  onEquipCenser: (id: CenserId) => void;
  onUnlockCenser: (id: CenserId) => void;
  onPurchaseUpgrade: (id: SanctuaryUpgradeId) => void;
  onToggleVow: (id: VowId) => void;
  onClearVows?: () => void;
  onClose: () => void;
}

type SanctuaryTab = 'armory' | 'vows' | 'codex';

const CENSER_ORDER: CenserId[] = ['pilgrim', 'twin', 'bronze'];
const UPGRADE_ORDER: SanctuaryUpgradeId[] = ['kindled_wick', 'bell_harmonics', 'cinder_vessel'];
const VOW_ORDER: VowId[] = ['dimming_night', 'fragile_seal', 'fierce_tide', 'silent_chime'];
const RESONANCE_ORDER: ResonanceId[] = ['blazing_hearth', 'golden_volley', 'gale_bell', 'iron_bastion'];
const ROOM_ORDER: RoomId[] = ['courtyard', 'cloister', 'belfries', 'kiln', 'shrine', 'sanctum'];

const FOE_CODEX: Array<{ name: string; trait: string }> = [
  { name: 'Soot Wisp', trait: 'Swift shadow rusher; falls cleanly to bell sweeps' },
  { name: 'Ember Archer', trait: 'Fires ranged cinder darts; deflect back with Parry' },
  { name: 'Soot Ram', trait: 'Telegraphs heavy charges; parry or sidestep into pillars' },
  { name: 'Cinder Snuffer', trait: 'Stalks lit braziers to drain warmth & multiply score loss' },
  { name: 'Eclipse Warden', trait: 'Two-phase sanctum boss; keep 3+ braziers lit to weaken its dusk' },
];

export function SanctuaryModal({
  open,
  cinders,
  censerId,
  unlockedCensers,
  activeVows,
  upgrades,
  sanctuaryStats,
  onEquipCenser,
  onUnlockCenser,
  onPurchaseUpgrade,
  onToggleVow,
  onClearVows,
  onClose,
}: SanctuaryModalProps) {
  const [tab, setTab] = useState<SanctuaryTab>('armory');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const vowMult = calculateVowMultiplier(activeVows);
  const vowBonusPct = Math.round((vowMult - 1) * 100);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0C1018]/78 p-3 sm:p-5 [@media(max-height:500px)]:p-2"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sanctuary-title"
        data-testid="sanctuary-modal"
        onClick={(e) => e.stopPropagation()}
        className="lacquer-panel relative animate-modal-enter w-full max-w-[740px] max-h-[calc(100dvh-1.5rem)] [@media(max-height:500px)]:max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-lg p-5 sm:p-6 [@media(max-height:500px)]:px-5 [@media(max-height:500px)]:py-3.5 flex flex-col gap-3.5 [@media(max-height:500px)]:gap-2"
      >
        <BrassCorner className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 w-4 h-4 sm:w-5 sm:h-5" />
        <BrassCorner className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-4 h-4 sm:w-5 sm:h-5 rotate-90" />
        <BrassCorner className="absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 w-4 h-4 sm:w-5 sm:h-5 -rotate-90" />
        <BrassCorner className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 w-4 h-4 sm:w-5 sm:h-5 rotate-180" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2
              id="sanctuary-title"
              className="font-display text-2xl sm:text-[26px] [@media(max-height:500px)]:text-lg font-semibold theme-accent-text leading-none"
            >
              Sanctuary Armory
            </h2>
            <p className="text-[11px] [@media(max-height:500px)]:hidden text-[#C7BDA9]/85">
              Forge censer forms, kindle Hearth upgrades, and study Temple Resonances
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              data-testid="sanctuary-cinders"
              className="lacquer-plate flex items-center gap-1.5 px-2.5 py-1.5 rounded-md"
              title="Cinders earned from every temple run"
            >
              <CinderFlameIcon className="w-4 h-4 shrink-0" />
              <span className="font-display text-sm sm:text-base font-semibold text-[#FFE291] tabular-nums leading-none">
                {cinders.toLocaleString()}
              </span>
              <span className="text-[10px] uppercase tracking-[0.12em] text-[#C7BDA9]">
                Cinders
              </span>
            </div>

            <button
              type="button"
              aria-label="Close armory"
              onClick={onClose}
              className="lacquer-icon-btn w-8 h-8 flex items-center justify-center rounded-md text-[#CFC4B0] hover:text-[#FFE291] cursor-pointer shrink-0"
            >
              <CloseIcon />
            </button>
          </div>
        </div>

        {/* Carved Brass Tab Navigation */}
        <div
          role="tablist"
          aria-label="Sanctuary sections"
          className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-[#111520]/85 border border-[#E5A93C]/22"
        >
          {(
            [
              { id: 'armory', label: 'Armory & Forge' },
              {
                id: 'vows',
                label:
                  activeVows.length > 0 ? `Temple Vows (${activeVows.length})` : 'Temple Vows',
              },
              { id: 'codex', label: 'Temple Codex' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`sanctuary-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`py-1.5 [@media(max-height:500px)]:py-1 px-2 rounded text-xs [@media(max-height:500px)]:text-[11px] font-semibold tracking-wide cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#E5A93C]/20 text-[#FFE291] border border-[#F8D47A]/55 shadow-[inset_0_1px_0_rgba(255,245,214,0.2)]'
                    : 'text-[#C7BDA9]/80 hover:text-[#F3EBDC] border border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ARMORY & HEARTH FORGE */}
        {tab === 'armory' && (
          <div className="flex flex-col gap-3.5 [@media(max-height:500px)]:gap-2">
            {/* Censer Styles Section */}
            <section
              aria-label="Censer Styles"
              className="flex flex-col gap-2 [@media(max-height:500px)]:gap-1"
            >
              <div className="flex items-baseline justify-between">
                <h3 className="text-[11px] [@media(max-height:500px)]:text-[10px] uppercase tracking-[0.18em] font-semibold text-[#CFC4B0]">
                  Censer Styles
                </h3>
                <span className="text-[11px] [@media(max-height:500px)]:text-[10px] text-[#C7BDA9]/75">
                  Equipped:{' '}
                  <span className="text-[#F8D47A] font-medium">
                    {CENSER_CATALOG[censerId].name}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 [@media(max-height:500px)]:grid-cols-3 [@media(max-height:500px)]:gap-2">
                {CENSER_ORDER.map((id) => {
                  const def = CENSER_CATALOG[id];
                  const unlocked = unlockedCensers.includes(id);
                  const equipped = censerId === id;
                  const affordable = cinders >= def.cost;

                  return (
                    <div
                      key={id}
                      data-testid={`censer-card-${id}`}
                      className="lacquer-card h-full rounded-md p-3 [@media(max-height:500px)]:p-2 flex flex-col justify-between gap-2 [@media(max-height:500px)]:gap-1 transition-colors"
                      style={{
                        borderColor: equipped ? def.accentHex : undefined,
                        boxShadow: equipped
                          ? `inset 0 1px 0 rgba(255,245,220,0.22), 0 0 18px -4px ${def.accentHex}55`
                          : undefined,
                      }}
                    >
                      <div className="flex flex-col gap-1 [@media(max-height:500px)]:gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm sm:text-base [@media(max-height:500px)]:text-[13px] font-semibold text-[#F3EBDC] leading-tight">
                            {def.name}
                          </span>
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              background: def.accentHex,
                              boxShadow: `0 0 8px ${def.accentHex}`,
                            }}
                            aria-hidden="true"
                          />
                        </div>
                        <span
                          className="text-[10px] [@media(max-height:500px)]:text-[9px] uppercase tracking-[0.14em] font-semibold leading-none"
                          style={{ color: def.accentHex }}
                        >
                          {def.tagline}
                        </span>
                        <p className="text-[11px] [@media(max-height:500px)]:text-[10px] leading-snug [@media(max-height:500px)]:leading-tight text-[#C7BDA9]/90 mt-0.5">
                          {def.effect}
                        </p>
                      </div>

                      {equipped ? (
                        <button
                          type="button"
                          disabled
                          data-testid={`censer-action-${id}`}
                          className="w-full py-1.5 [@media(max-height:500px)]:py-1 px-2.5 rounded text-xs [@media(max-height:500px)]:text-[11px] font-semibold tracking-wide bg-[#E5A93C]/18 border border-[#FFE291]/60 text-[#FFE291] cursor-default whitespace-nowrap"
                        >
                          Equipped
                        </button>
                      ) : unlocked ? (
                        <button
                          type="button"
                          data-testid={`censer-action-${id}`}
                          onClick={() => onEquipCenser(id)}
                          className="lacquer-btn-secondary w-full py-1.5 [@media(max-height:500px)]:py-1 px-2.5 rounded text-xs [@media(max-height:500px)]:text-[11px] font-semibold text-[#F3EBDC] hover:text-[#FFE291] cursor-pointer whitespace-nowrap"
                        >
                          Equip
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!affordable}
                          data-testid={`censer-action-${id}`}
                          onClick={() => onUnlockCenser(id)}
                          className={`w-full py-1.5 [@media(max-height:500px)]:py-1 px-2.5 rounded text-xs [@media(max-height:500px)]:text-[11px] font-semibold tracking-wide whitespace-nowrap transition-all ${
                            affordable
                              ? 'lacquer-btn-primary cursor-pointer'
                              : 'bg-[#141824]/80 border border-[#C7BDA9]/20 text-[#8A8578] cursor-not-allowed'
                          }`}
                        >
                          Unlock · {def.cost}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Hearth Forge Permanent Upgrades */}
            <section
              aria-label="Hearth Forge"
              className="flex flex-col gap-2 [@media(max-height:500px)]:gap-1 pt-2 [@media(max-height:500px)]:pt-1 border-t border-[#E5A93C]/18"
            >
              <div className="flex items-baseline justify-between">
                <h3 className="text-[11px] [@media(max-height:500px)]:text-[10px] uppercase tracking-[0.18em] font-semibold text-[#CFC4B0]">
                  Hearth Forge
                </h3>
                <span className="text-[11px] [@media(max-height:500px)]:text-[10px] text-[#C7BDA9]/75">
                  Permanent sanctuary blessings
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 [@media(max-height:500px)]:grid-cols-3 [@media(max-height:500px)]:gap-2">
                {UPGRADE_ORDER.map((id) => {
                  const def = SANCTUARY_UPGRADE_CATALOG[id];
                  const rank = getUpgradeRank(upgrades, id);
                  const nextCost = getNextUpgradeCost(id, rank);
                  const maxed = nextCost === null;
                  const affordable = nextCost !== null && cinders >= nextCost;

                  return (
                    <div
                      key={id}
                      data-testid={`forge-card-${id}`}
                      className="lacquer-card h-full rounded-md p-3 [@media(max-height:500px)]:p-2 flex flex-col justify-between gap-2 [@media(max-height:500px)]:gap-1"
                    >
                      <div className="flex flex-col gap-1 [@media(max-height:500px)]:gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm [@media(max-height:500px)]:text-[13px] font-semibold text-[#F3EBDC] leading-tight">
                            {def.name}
                          </span>
                          <span
                            className="flex items-center gap-1 shrink-0"
                            aria-label={`Rank ${rank} of ${def.maxRank}`}
                          >
                            {Array.from({ length: def.maxRank }).map((_, idx) => (
                              <span
                                key={idx}
                                className="w-2 h-2 rotate-45 border transition-colors"
                                style={{
                                  background:
                                    idx < rank ? '#F8D47A' : 'rgba(18, 22, 34, 0.85)',
                                  borderColor:
                                    idx < rank
                                      ? '#FFE291'
                                      : 'rgba(199, 189, 169, 0.35)',
                                }}
                              />
                            ))}
                          </span>
                        </div>
                        <p className="text-[11px] [@media(max-height:500px)]:text-[10px] leading-snug [@media(max-height:500px)]:leading-tight text-[#C7BDA9]/90">
                          {def.effect}
                        </p>
                      </div>

                      {maxed ? (
                        <button
                          type="button"
                          disabled
                          data-testid={`forge-action-${id}`}
                          className="w-full py-1.5 [@media(max-height:500px)]:py-1 px-2.5 rounded text-xs [@media(max-height:500px)]:text-[11px] font-semibold tracking-wide bg-[#E5A93C]/16 border border-[#FFE291]/55 text-[#FFE291] cursor-default whitespace-nowrap"
                        >
                          Mastered
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!affordable}
                          data-testid={`forge-action-${id}`}
                          onClick={() => onPurchaseUpgrade(id)}
                          className={`w-full py-1.5 [@media(max-height:500px)]:py-1 px-2.5 rounded text-xs [@media(max-height:500px)]:text-[11px] font-semibold tracking-wide whitespace-nowrap transition-all ${
                            affordable
                              ? 'lacquer-btn-primary cursor-pointer'
                              : 'bg-[#141824]/80 border border-[#C7BDA9]/20 text-[#8A8578] cursor-not-allowed'
                          }`}
                        >
                          Forge · {nextCost}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: TEMPLE VOWS */}
        {tab === 'vows' && (
          <section
            aria-label="Temple Vows"
            className="flex flex-col gap-2.5 [@media(max-height:500px)]:gap-1.5"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[11px] [@media(max-height:500px)]:text-[10px] uppercase tracking-[0.18em] font-semibold text-[#CFC4B0]">
                Temple Vows
              </h3>
              <div className="flex items-center gap-2.5 text-[11px] [@media(max-height:500px)]:text-[10px] font-medium tabular-nums">
                {vowBonusPct > 0 ? (
                  <>
                    <span className="text-[#F8D47A]">
                      +{vowBonusPct}% Score &amp; Cinders (×{vowMult.toFixed(2)})
                    </span>
                    {onClearVows && (
                      <button
                        type="button"
                        data-testid="vows-reset-btn"
                        onClick={onClearVows}
                        className="text-[#C7BDA9]/75 hover:text-[#FFE291] underline underline-offset-2 cursor-pointer transition-colors"
                      >
                        Reset Vows
                      </button>
                    )}
                  </>
                ) : (
                  <span className="text-[#C7BDA9]/70">
                    Optional hardships for higher score &amp; Cinder rewards
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 [@media(max-height:500px)]:grid-cols-2 gap-2.5 [@media(max-height:500px)]:gap-2">
              {VOW_ORDER.map((id) => {
                const vow = VOW_CATALOG[id];
                const active = activeVows.includes(id);

                return (
                  <button
                    key={id}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    data-testid={`vow-toggle-${id}`}
                    onClick={() => onToggleVow(id)}
                    className="lacquer-card rounded-md p-3.5 [@media(max-height:500px)]:p-2.5 text-left flex flex-col justify-between gap-2 [@media(max-height:500px)]:gap-1 cursor-pointer transition-all"
                    style={{
                      borderColor: active ? 'rgba(242, 115, 91, 0.85)' : undefined,
                      background: active
                        ? 'linear-gradient(180deg, rgba(64, 28, 34, 0.82) 0%, rgba(22, 14, 20, 0.94) 100%)'
                        : undefined,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="flex flex-col">
                        <span className="font-display text-sm sm:text-base [@media(max-height:500px)]:text-[13px] font-semibold text-[#F3EBDC] leading-tight">
                          {vow.name}
                        </span>
                        <span className="text-[10px] font-semibold text-[#F8D47A] tabular-nums mt-0.5">
                          +{vow.bonusPct}% Score &amp; Cinders
                        </span>
                      </div>

                      <span
                        aria-hidden="true"
                        className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-200 mt-0.5"
                        style={{
                          background: active
                            ? 'rgba(217, 78, 59, 0.38)'
                            : 'rgba(18, 22, 34, 0.9)',
                          borderColor: active
                            ? 'rgba(242, 115, 91, 0.85)'
                            : 'rgba(199, 189, 169, 0.32)',
                        }}
                      >
                        <span
                          className="inline-block h-3.5 w-3.5 rounded-full transition-transform duration-200"
                          style={{
                            transform: active ? 'translateX(18px)' : 'translateX(2px)',
                            background: active ? '#FF9E84' : '#8A8578',
                          }}
                        />
                      </span>
                    </div>

                    <p className="text-[11px] [@media(max-height:500px)]:text-[10px] leading-snug [@media(max-height:500px)]:leading-tight text-[#C7BDA9]/90">
                      {vow.effect}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: TEMPLE CODEX (Resonances, Foes & Chambers) */}
        {tab === 'codex' && (
          <div
            data-testid="sanctuary-codex-panel"
            className="grid grid-cols-1 sm:grid-cols-2 [@media(max-height:500px)]:grid-cols-2 gap-3 [@media(max-height:500px)]:gap-2"
          >
            {/* Duo Resonances */}
            <section className="flex flex-col gap-1.5">
              <h3 className="text-[11px] [@media(max-height:500px)]:text-[10px] uppercase tracking-[0.18em] font-semibold text-[#CFC4B0]">
                Duo Resonances (Pair 2 Relics)
              </h3>
              <div className="flex flex-col gap-1.5 [@media(max-height:500px)]:gap-1">
                {RESONANCE_ORDER.map((id) => {
                  const res = RESONANCE_CATALOG[id];
                  const pairNames = `${RELIC_CATALOG[res.pair[0]].name} + ${RELIC_CATALOG[res.pair[1]].name}`;
                  return (
                    <div
                      key={id}
                      className="lacquer-card rounded-md px-3 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 flex flex-col gap-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-display text-xs sm:text-[13px] font-semibold leading-tight"
                          style={{ color: res.accentHex }}
                        >
                          ✦ {res.name}
                        </span>
                        <span className="text-[10px] text-[#E6DCCB]/80 truncate">
                          {pairNames}
                        </span>
                      </div>
                      <p className="text-[10.5px] [@media(max-height:500px)]:text-[10px] leading-snug text-[#C7BDA9]/90">
                        {res.effect}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Foes & Temple Chambers */}
            <section className="flex flex-col gap-1.5">
              <h3 className="text-[11px] [@media(max-height:500px)]:text-[10px] uppercase tracking-[0.18em] font-semibold text-[#CFC4B0]">
                Foes &amp; Chambers
              </h3>
              <div className="lacquer-card rounded-md px-3 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 flex flex-col gap-1">
                {FOE_CODEX.map((foe) => (
                  <div
                    key={foe.name}
                    className="flex flex-col border-b last:border-b-0 border-[#E5A93C]/12 pb-1 last:pb-0"
                  >
                    <span className="text-[11px] font-semibold text-[#F3EBDC] leading-tight">
                      {foe.name}
                    </span>
                    <span className="text-[10px] text-[#C7BDA9]/85 leading-tight">
                      {foe.trait}
                    </span>
                  </div>
                ))}
              </div>

              <div className="lacquer-card rounded-md px-3 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 grid grid-cols-2 gap-x-2 gap-y-1">
                {ROOM_ORDER.map((rId) => {
                  const room = ROOM_CATALOG[rId];
                  return (
                    <div key={rId} className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ background: room.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="text-[10px] text-[#F3EBDC]/90 truncate">
                        {room.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* Footer Mastery Ledger + Done */}
        <div className="flex flex-col sm:flex-row [@media(max-height:500px)]:flex-row items-center justify-between gap-2.5 [@media(max-height:500px)]:gap-2 pt-2 [@media(max-height:500px)]:pt-1.5 border-t border-[#E5A93C]/18">
          <p className="text-[11px] [@media(max-height:500px)]:text-[10px] text-[#C7BDA9]/85 tabular-nums text-center sm:text-left">
            Runs {sanctuaryStats.totalRuns}
            <span className="mx-1.5 text-[#E5A93C]/50" aria-hidden="true">·</span>
            Victories {sanctuaryStats.victories}
            <span className="mx-1.5 text-[#E5A93C]/50" aria-hidden="true">·</span>
            Best Endless {sanctuaryStats.bestEndlessRoom > 0 ? `Room ${sanctuaryStats.bestEndlessRoom}` : '—'}
            <span className="mx-1.5 text-[#E5A93C]/50" aria-hidden="true">·</span>
            Parries {sanctuaryStats.totalParries}
          </p>

          <button
            type="button"
            onClick={onClose}
            className="lacquer-btn-primary w-full sm:w-auto [@media(max-height:500px)]:w-auto min-w-[7.5rem] [@media(max-height:500px)]:min-w-[6rem] py-2 [@media(max-height:500px)]:py-1 px-5 [@media(max-height:500px)]:px-4 rounded-md font-semibold text-sm [@media(max-height:500px)]:text-xs hover:-translate-y-0.5 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
