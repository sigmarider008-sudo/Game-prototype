import { useState } from 'react';
import attackSprite from '../assets/images/hud_btn_attack_1798301204996.jpg';
import dashSprite from '../assets/images/hud_btn_dash_1798301205670.jpg';
import parrySprite from '../assets/images/hud_btn_parry_1798301206263.jpg';
import interactSprite from '../assets/images/hud_btn_interact_1798650274804.jpg';
import joystickBaseSprite from '../assets/images/hud_joystick_base_1798301205382.jpg';
import joystickKnobSprite from '../assets/images/hud_joystick_knob_1798301207077.jpg';
import blessingIronBellSprite from '../assets/images/blessing_iron_bell_1798304547367.jpg';
import blessingGinkgoWindSprite from '../assets/images/blessing_ginkgo_wind_1798304547461.jpg';
import blessingSaffronFlameSprite from '../assets/images/blessing_saffron_flame_1798304549757.jpg';
import blessingEmberBladeSprite from '../assets/images/blessing_ember_blade_1798304548972.jpg';
import rankCrestRadiantSprite from '../assets/images/rank_crest_radiant_1798304548930.jpg';
import rankCrestForgedSprite from '../assets/images/rank_crest_forged_1798304550733.jpg';
import type { RelicId, RunRank } from '../game/types';

export const HUD_PRELOAD_URLS: string[] = [
  attackSprite,
  dashSprite,
  parrySprite,
  interactSprite,
  joystickBaseSprite,
  joystickKnobSprite,
  blessingIronBellSprite,
  blessingGinkgoWindSprite,
  blessingSaffronFlameSprite,
  blessingEmberBladeSprite,
  rankCrestRadiantSprite,
  rankCrestForgedSprite,
];

export type ActionMedallionKind = 'attack' | 'dash' | 'parry' | 'interact';

const SPRITE_MAP: Record<ActionMedallionKind, { src: string; scaleClass: string; ringColor: string }> = {
  attack: {
    src: attackSprite,
    scaleClass: 'scale-[1.18]',
    ringColor: '#F2735B',
  },
  dash: {
    src: dashSprite,
    scaleClass: 'scale-[1.16]',
    ringColor: '#F3EBDC',
  },
  parry: {
    src: parrySprite,
    scaleClass: 'scale-[1.18]',
    ringColor: '#FFE291',
  },
  interact: {
    src: interactSprite,
    scaleClass: 'scale-[1.16]',
    ringColor: '#FFE291',
  },
};

function ActionFallbackSvg({ kind }: { kind: ActionMedallionKind }) {
  if (kind === 'attack') {
    return (
      <svg viewBox="0 0 36 36" className="w-[62%] h-[62%]" aria-hidden="true">
        <path
          d="M8 26 C16 25 25 18 28 8 C23 14 15 19 8 21 Z"
          fill="#FFE291"
          stroke="#E85D46"
          strokeWidth="1.6"
        />
        <path d="M9 9 L26 26" stroke="#F3EBDC" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'dash') {
    return (
      <svg viewBox="0 0 36 36" className="w-[62%] h-[62%]" aria-hidden="true">
        <path
          d="M7 14 C14 12 20 12 28 15 M6 21 C14 19 22 19 29 22"
          fill="none"
          stroke="#F3EBDC"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M21 8 L29 15 L22 20 Z" fill="#E5A93C" />
      </svg>
    );
  }
  if (kind === 'interact') {
    return (
      <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
        <defs>
          <radialGradient id="interact-bell-bg" cx="46%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#3B2E1E" />
            <stop offset="65%" stopColor="#1B1618" />
            <stop offset="100%" stopColor="#0E1119" />
          </radialGradient>
          <linearGradient id="interact-bell-gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF2BF" />
            <stop offset="48%" stopColor="#E5A93C" />
            <stop offset="100%" stopColor="#9C651C" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="23" fill="url(#interact-bell-bg)" />
        {/* Outer subtle soundwave arcs */}
        <path d="M10 19 A16 16 0 0 0 10 29" fill="none" stroke="#FFE291" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
        <path d="M38 19 A16 16 0 0 1 38 29" fill="none" stroke="#FFE291" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
        {/* Hanging loop & temple bell body */}
        <path d="M21 12.5 C21 9.5 27 9.5 27 12.5" fill="none" stroke="#FFE291" strokeWidth="2.1" strokeLinecap="round" />
        <path
          d="M15 31 C15 27 16.5 22 17.6 17.5 C18.5 14 20.8 12.5 24 12.5 C27.2 12.5 29.5 14 30.4 17.5 C31.5 22 33 27 33 31 Z"
          fill="url(#interact-bell-gold)"
          stroke="#FFF4CC"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Decorative cinnabar band & brass rim */}
        <path d="M16.2 26.5 H31.8" stroke="#A63428" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="13.5" y="30.5" width="21" height="3.2" rx="1.6" fill="#FFE291" stroke="#6E4412" strokeWidth="0.9" />
        {/* Clapper */}
        <circle cx="24" cy="36.2" r="2.2" fill="#FFF0B8" stroke="#9C651C" strokeWidth="0.9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className="w-[62%] h-[62%]" aria-hidden="true">
      <circle cx="18" cy="18" r="11" fill="none" stroke="#FFE291" strokeWidth="1.8" strokeDasharray="4 3" />
      <path d="M12 22 L14 12 C15 9 21 9 22 12 L24 22 Z" fill="#E5A93C" stroke="#FFF4D2" strokeWidth="1.2" />
    </svg>
  );
}

interface ActionMedallionProps {
  kind: ActionMedallionKind;
  readyPct?: number;
  sizeClass?: string;
  pulse?: boolean;
}

export function ActionMedallion({
  kind,
  readyPct = 1,
  sizeClass = 'w-12 h-12',
  pulse = false,
}: ActionMedallionProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const cfg = SPRITE_MAP[kind];
  const ready = readyPct >= 0.99;

  // SVG circular cooldown arc
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, readyPct));
  const offset = circumference * (1 - clamped);

  return (
    <div
      className={`relative ${sizeClass} rounded-full overflow-hidden flex items-center justify-center bg-[#141923] transition-transform duration-150 ${
        ready ? 'opacity-100' : kind === 'interact' ? 'opacity-90' : 'opacity-75'
      } ${pulse ? 'animate-ready-pulse' : ''}`}
      style={{
        boxShadow: ready
          ? 'inset 0 1px 0 rgba(255, 240, 200, 0.3), 0 6px 18px rgba(4, 6, 12, 0.72), 0 0 16px -3px var(--theme-glow)'
          : 'inset 0 2px 6px rgba(4, 6, 12, 0.8), 0 4px 10px rgba(4, 6, 12, 0.55)',
      }}
    >
      {!imgFailed ? (
        <img
          src={cfg.src}
          alt=""
          loading="eager"
          decoding="sync"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${cfg.scaleClass} select-none pointer-events-none ${
            ready
              ? 'brightness-100 saturate-100'
              : kind === 'interact'
                ? 'brightness-75 saturate-75'
                : 'brightness-50 saturate-50'
          } transition-[filter] duration-100`}
        />
      ) : (
        <ActionFallbackSvg kind={kind} />
      )}

      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={
            ready
              ? kind === 'interact'
                ? 'rgba(255, 226, 145, 0.65)'
                : 'rgba(248, 212, 122, 0.35)'
              : kind === 'interact'
                ? 'rgba(229, 169, 60, 0.25)'
                : 'rgba(14, 18, 28, 0.78)'
          }
          strokeWidth="4.5"
        />
        {!ready && (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={cfg.ringColor}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        )}
      </svg>
    </div>
  );
}

export function JoystickBaseArt({ active }: { active: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`absolute inset-0 rounded-full overflow-hidden bg-[#141923] pointer-events-none transition-[box-shadow,filter] duration-150 ${
        active ? 'brightness-110' : 'brightness-95'
      }`}
      style={{
        boxShadow: active
          ? 'inset 0 2px 10px rgba(4, 6, 12, 0.85), 0 8px 24px rgba(4, 6, 12, 0.75), 0 0 20px -2px var(--theme-glow)'
          : 'inset 0 2px 8px rgba(4, 6, 12, 0.75), 0 6px 18px rgba(4, 6, 12, 0.65)',
      }}
    >
      {!imgFailed ? (
        <img
          src={joystickBaseSprite}
          alt=""
          loading="eager"
          decoding="sync"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-[1.22] select-none pointer-events-none"
        />
      ) : (
        <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
          <circle cx="50" cy="50" r="46" fill="#171D2B" stroke="#C89335" strokeWidth="5" />
          <circle cx="50" cy="50" r="32" fill="#10141F" stroke="#9B2D24" strokeWidth="2.5" />
          <path d="M50 8 L54 15 L46 15 Z M50 92 L54 85 L46 85 Z M8 50 L15 46 L15 54 Z M92 50 L85 46 L85 54 Z" fill="#F8D47A" />
        </svg>
      )}
    </div>
  );
}

export function JoystickKnobArt({ active }: { active: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className="w-full h-full rounded-full overflow-hidden bg-[#141923] pointer-events-none ring-1 ring-[#FFE291]/40"
      style={{
        boxShadow: active
          ? '0 8px 20px rgba(4, 6, 12, 0.85), 0 0 14px rgba(248, 212, 122, 0.48)'
          : '0 5px 14px rgba(4, 6, 12, 0.78), 0 0 6px rgba(229, 169, 60, 0.25)',
      }}
    >
      {!imgFailed ? (
        <img
          src={joystickKnobSprite}
          alt=""
          loading="eager"
          decoding="sync"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-[1.47] select-none pointer-events-none"
        />
      ) : (
        <svg viewBox="0 0 60 60" className="w-full h-full" aria-hidden="true">
          <circle cx="30" cy="30" r="28" fill="#C99438" stroke="#FFE291" strokeWidth="3" />
          <circle cx="30" cy="30" r="15" fill="#A92C23" stroke="#E5A93C" strokeWidth="2" />
        </svg>
      )}
    </div>
  );
}

const BLESSING_SPRITE_MAP: Partial<Record<RelicId, { src: string; scaleClass: string }>> = {
  iron_clapper: { src: blessingIronBellSprite, scaleClass: 'scale-[1.18]' },
  ginkgo_stride: { src: blessingGinkgoWindSprite, scaleClass: 'scale-[1.18]' },
  saffron_oil: { src: blessingSaffronFlameSprite, scaleClass: 'scale-[1.18]' },
  ember_edge: { src: blessingEmberBladeSprite, scaleClass: 'scale-[1.18]' },
};

function BlessingCraftSvg({ relicId }: { relicId: RelicId }) {
  return (
    <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id={`bg-${relicId}`} cx="42%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#2A3348" />
          <stop offset="62%" stopColor="#161C28" />
          <stop offset="100%" stopColor="#0E121B" />
        </radialGradient>
        <linearGradient id={`rim-${relicId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE699" />
          <stop offset="50%" stopColor="#C89132" />
          <stop offset="100%" stopColor="#7C5318" />
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="38" fill={`url(#bg-${relicId})`} stroke={`url(#rim-${relicId})`} strokeWidth="4" />
      <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(248, 212, 122, 0.25)" strokeWidth="1.2" strokeDasharray="3 3" />

      {relicId === 'brass_ward' && (
        <g>
          <circle cx="40" cy="40" r="24" fill="rgba(79, 158, 140, 0.14)" />
          <path
            d="M40 16 L59 25 V40 C59 51 50 59.5 40 64 C30 59.5 21 51 21 40 V25 Z"
            fill="#4F9E8C"
            stroke="#121620"
            strokeWidth="2.5"
          />
          <path
            d="M40 21 L54 28 V39.5 C54 48 47 54.5 40 58.2 C33 54.5 26 48 26 39.5 V28 Z"
            fill="none"
            stroke="#FFE699"
            strokeWidth="1.6"
          />
          <circle cx="40" cy="40" r="6.5" fill="#F8D47A" stroke="#121620" strokeWidth="1.8" />
        </g>
      )}

      {relicId === 'twin_chime' && (
        <g>
          <circle cx="40" cy="40" r="24" fill="rgba(248, 212, 122, 0.12)" />
          <path d="M22 54 L32 23 L38 35 L48 22 L40 54 Z" fill="#FFE291" stroke="#121620" strokeWidth="2.2" />
          <path d="M39 58 L46 29 L52 38 L59 28 L53 56 Z" fill="#E5A93C" stroke="#121620" strokeWidth="2.2" />
          <circle cx="31" cy="23" r="2.5" fill="#FFF8E2" />
          <circle cx="59" cy="27" r="2.5" fill="#FFF8E2" />
        </g>
      )}

      {relicId === 'hearth_mender' && (
        <g>
          <circle cx="40" cy="40" r="24" fill="rgba(217, 78, 59, 0.18)" />
          <path
            d="M40 16 L59 27 V51 L40 62 L21 51 V27 Z"
            fill="#D94E3B"
            stroke="#121620"
            strokeWidth="2.5"
          />
          <path
            d="M40 22 L53.5 30 V48 L40 56 L26.5 48 V30 Z"
            fill="none"
            stroke="#FFE291"
            strokeWidth="1.6"
          />
          <path
            d="M40 28 C44 33.5 47 36.5 47 41.5 A7 7 0 1 1 33 41.5 C33 36.5 36.5 33.5 40 28 Z"
            fill="#FFE291"
            stroke="#121620"
            strokeWidth="1.4"
          />
        </g>
      )}

      {relicId === 'temple_echo' && (
        <g>
          <circle cx="40" cy="40" r="23" fill="rgba(229, 169, 60, 0.12)" />
          <circle cx="40" cy="40" r="20" fill="none" stroke="#FFE291" strokeWidth="2.2" strokeDasharray="6 4" />
          <circle cx="40" cy="40" r="13.5" fill="none" stroke="#E85D46" strokeWidth="2.4" />
          <path d="M33 48 L36 33 C36.8 29 43.2 29 44 33 L47 48 Z" fill="#F8D47A" stroke="#121620" strokeWidth="1.8" />
          <circle cx="40" cy="50" r="2.6" fill="#D94E3B" stroke="#121620" strokeWidth="1.2" />
        </g>
      )}

      {(relicId === 'iron_clapper' ||
        relicId === 'ginkgo_stride' ||
        relicId === 'saffron_oil' ||
        relicId === 'ember_edge') && (
        <g>
          <circle cx="40" cy="40" r="22" fill="rgba(229, 169, 60, 0.14)" />
          <circle cx="40" cy="40" r="12" fill="#E5A93C" stroke="#121620" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}

export function BlessingMedallion({
  relicId,
  sizeClass = 'w-14 h-14',
}: {
  relicId: RelicId;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const sprite = BLESSING_SPRITE_MAP[relicId];

  return (
    <div
      className={`relative ${sizeClass} rounded-full overflow-hidden shrink-0 bg-[#141923] ring-1 ring-[#E5A93C]/45`}
      style={{
        boxShadow:
          'inset 0 1px 0 rgba(255, 240, 200, 0.25), 0 8px 18px rgba(4, 6, 12, 0.65), 0 0 14px -4px var(--theme-glow)',
      }}
    >
      {sprite && !imgFailed ? (
        <img
          src={sprite.src}
          alt=""
          loading="eager"
          decoding="sync"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${sprite.scaleClass} select-none pointer-events-none`}
        />
      ) : (
        <BlessingCraftSvg relicId={relicId} />
      )}
    </div>
  );
}

const RANK_COPY: Record<RunRank, { color: string; glow: string; isRadiant: boolean }> = {
  S: {
    color: 'text-[#FFF4C2]',
    glow: 'drop-shadow(0 0 10px rgba(255, 224, 130, 0.72))',
    isRadiant: true,
  },
  A: {
    color: 'text-[#F8D47A]',
    glow: 'drop-shadow(0 0 8px rgba(248, 212, 122, 0.55))',
    isRadiant: true,
  },
  B: {
    color: 'text-[#F2B59B]',
    glow: 'drop-shadow(0 0 8px rgba(242, 115, 91, 0.45))',
    isRadiant: false,
  },
  C: {
    color: 'text-[#D6CCB8]',
    glow: 'drop-shadow(0 2px 6px rgba(10, 12, 20, 0.8))',
    isRadiant: false,
  },
};

export function RankCrestMedallion({
  rank,
  sizeClass = 'w-24 h-24',
}: {
  rank: RunRank;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const cfg = RANK_COPY[rank];
  const src = cfg.isRadiant ? rankCrestRadiantSprite : rankCrestForgedSprite;

  return (
    <div
      className={`relative ${sizeClass} shrink-0 flex items-center justify-center select-none`}
      aria-label={`Rank ${rank}`}
    >
      {!imgFailed ? (
        <img
          src={src}
          alt={`Rank ${rank} Crest`}
          loading="eager"
          decoding="sync"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-contain scale-[1.12] pointer-events-none"
          style={{
            WebkitMaskImage: 'radial-gradient(circle, black 55%, transparent 78%)',
            maskImage: 'radial-gradient(circle, black 55%, transparent 78%)',
            filter: cfg.glow,
          }}
        />
      ) : (
        <div
          className={`absolute w-14 h-14 rounded-md rotate-45 flex items-center justify-center border ${
            cfg.isRadiant ? 'border-[#FFE08E]/80 bg-[#E5A93C]/20' : 'border-[#D9825B]/60 bg-[#C95E42]/18'
          }`}
        />
      )}
      <span
        className={`relative z-10 font-display text-2xl sm:text-3xl font-bold leading-none hud-text-shadow ${cfg.color}`}
      >
        {rank}
      </span>
    </div>
  );
}
