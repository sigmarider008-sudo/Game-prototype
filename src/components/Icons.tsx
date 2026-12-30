import type { DifficultyId, RelicDef } from '../game/types';

/** Ornate antique metal corner filigree bracket tinted by active difficulty atmosphere */
export function BrassCorner({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`w-5 h-5 pointer-events-none select-none transition-colors duration-300 ${className}`}
      style={{ color: 'var(--theme-accent)' }}
      fill="none"
      aria-hidden="true"
    >
      <path d="M2 20V4a2 2 0 0 1 2-2h16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M6 14V8a2 2 0 0 1 2-2h6" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <circle cx="5.5" cy="5.5" r="1.7" style={{ fill: 'var(--theme-accent-bright)' }} />
    </svg>
  );
}

/** Miniature atmospheric crest icon for each difficulty option */
export function DifficultyCrest({ id, active }: { id: DifficultyId; active: boolean }) {
  return (
    <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
      {id === 'kindled' && (
        <>
          <path
            d="M9 2.2C11.8 5.2 13.5 7.7 13.5 10.2C13.5 12.9 11.5 15 9 15C6.5 15 4.5 12.9 4.5 10.2C4.5 7.9 6 6 7.4 4.4C7.5 6.3 8.4 7.1 9.2 7.1C9.5 5.4 9.3 3.7 9 2.2Z"
            fill={active ? '#141923' : '#F2B44B'}
          />
          <circle cx="9" cy="11.2" r="1.7" fill={active ? '#FFE699' : '#FFF6D6'} />
        </>
      )}
      {id === 'standard' && (
        <path
          d="M11.6 2.8A6.5 6.5 0 1 0 15.2 11.2A5.2 5.2 0 1 1 11.6 2.8Z"
          fill={active ? '#141923' : '#E5A93C'}
        />
      )}
      {id === 'eclipse' && (
        <>
          <circle cx="9" cy="9" r="5.6" stroke={active ? '#141923' : '#F25444'} strokeWidth="1.8" />
          <circle cx="9" cy="9" r="3.6" fill={active ? '#141923' : '#0E0812'} />
          <circle cx="12.6" cy="5.4" r="1.2" fill={active ? '#FFE2D9' : '#FF9C87'} />
        </>
      )}
    </svg>
  );
}

/** Living animated Temple Bell crest + sculptural wordmark reacting to difficulty atmosphere */
export function CinderbellLogo({
  centered = false,
  className = '',
}: {
  centered?: boolean;
  className?: string;
} = {}) {
  return (
    <div
      className={`relative flex flex-col select-none animate-subtle-float ${
        centered ? 'items-center' : 'items-start'
      } ${className}`}
    >
      {/* Subtle radial atmosphere halo behind emblem */}
      <div
        className={`pointer-events-none absolute -top-8 w-64 h-48 rounded-full animate-badge-glow transition-all duration-500 ${
          centered ? 'left-1/2 -translate-x-1/2' : '-left-8'
        }`}
        style={{
          background:
            'radial-gradient(circle, var(--theme-glow) 0%, rgba(217,78,59,0.08) 48%, rgba(217,78,59,0) 74%)',
        }}
      />

      <svg
        viewBox="0 0 366 108"
        className="relative z-10 w-[308px] sm:w-[376px] [@media(max-height:500px)]:w-[260px] h-auto overflow-visible"
        aria-label="Cinderbell"
        role="img"
      >
        <defs>
          <linearGradient id="cbBrass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--theme-accent-bright)', transition: 'stop-color 420ms ease' }} />
            <stop offset="48%" style={{ stopColor: 'var(--theme-accent)', transition: 'stop-color 420ms ease' }} />
            <stop offset="100%" style={{ stopColor: 'var(--theme-accent-deep)', transition: 'stop-color 420ms ease' }} />
          </linearGradient>
          <linearGradient id="cbWord" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF8EA" />
            <stop offset="66%" stopColor="#F0E2C6" />
            <stop offset="100%" style={{ stopColor: 'var(--theme-accent)', transition: 'stop-color 420ms ease' }} />
          </linearGradient>
        </defs>

        {/* Temple Bell Crest Emblem */}
        <g transform="translate(8, 8)">
          {/* Outer celestial eclipse ring */}
          <circle
            cx="42"
            cy="42"
            r="38"
            fill="rgba(18, 22, 34, 0.55)"
            style={{ stroke: 'var(--theme-border)', transition: 'stroke 420ms ease' }}
            strokeWidth="1.6"
            strokeDasharray="4 4"
          />
          {/* Waxing atmosphere crescent */}
          <path
            d="M 42 7 A 35 35 0 1 0 73 57 A 28.5 28.5 0 1 1 42 7 Z"
            style={{ fill: 'var(--theme-cta-top)', transition: 'fill 420ms ease' }}
            stroke="#121620"
            strokeWidth="2.8"
          />
          {/* Gentle swinging bell group */}
          <g className="animate-bell-sway">
            {/* Bell crown loop */}
            <path
              d="M 35 20 C 35 11 49 11 49 20"
              fill="none"
              style={{ stroke: 'var(--theme-accent-bright)', transition: 'stroke 420ms ease' }}
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            {/* Bell body silhouette */}
            <path
              d="M 22 61 L 28 31 C 29.5 21 54.5 21 56 31 L 62 61 Z"
              fill="url(#cbBrass)"
              stroke="#121620"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {/* Carved specular highlight streak */}
            <path
              d="M 33 32 L 30 56"
              stroke="rgba(255, 248, 220, 0.62)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Bell waist lacquer bands */}
            <rect x="26.5" y="40" width="31" height="4.2" rx="1.5" fill="#1E2534" opacity="0.65" />
            <rect x="25" y="47" width="34" height="2.6" rx="1.2" style={{ fill: 'var(--theme-accent-deep)' }} opacity="0.78" />
            {/* Rim flare */}
            <rect x="18.5" y="57.5" width="47" height="7.5" rx="3.2" style={{ fill: 'var(--theme-accent-bright)', transition: 'fill 420ms ease' }} stroke="#121620" strokeWidth="2.6" />
            {/* Hanging swaying ember clapper tassel */}
            <g className="animate-tassel-sway">
              <circle cx="42" cy="70" r="5" style={{ fill: 'var(--theme-cta-top)', transition: 'fill 420ms ease' }} stroke="#121620" strokeWidth="2.2" />
              <path d="M 42 75 L 36.5 91 L 47.5 91 Z" style={{ fill: 'var(--theme-cta-bottom)', transition: 'fill 420ms ease' }} stroke="#121620" strokeWidth="1.9" strokeLinejoin="round" />
              <line x1="42" y1="77" x2="42" y2="88" stroke="#FFE49E" strokeWidth="1.3" opacity="0.72" />
            </g>
          </g>
        </g>

        {/* Sculptural Display Wordmark */}
        <text
          x="100"
          y="61"
          fontFamily="'Fraunces', Georgia, serif"
          fontWeight="700"
          fontSize="52"
          letterSpacing="-0.5"
          fill="url(#cbWord)"
          stroke="#121620"
          strokeWidth="6.5"
          paintOrder="stroke fill"
        >
          Cinderbell
        </text>
        {/* Calligraphic metallic rule under wordmark */}
        <line x1="102" y1="73" x2="354" y2="73" style={{ stroke: 'var(--theme-accent)', transition: 'stroke 420ms ease' }} strokeWidth="2.2" strokeOpacity="0.85" strokeLinecap="round" />
        <line x1="102" y1="78" x2="220" y2="78" style={{ stroke: 'var(--theme-cta-top)', transition: 'stroke 420ms ease' }} strokeWidth="1.4" strokeOpacity="0.8" strokeLinecap="round" />
        <polygon points="102,73 108,68.5 114,73 108,77.5" style={{ fill: 'var(--theme-accent-bright)', transition: 'fill 420ms ease' }} stroke="#121620" strokeWidth="1.2" />
        <circle cx="354" cy="73" r="3" style={{ fill: 'var(--theme-cta-top)', transition: 'fill 420ms ease' }} stroke="#121620" strokeWidth="1.2" />
      </svg>
    </div>
  );
}

export function VitalitySeal({
  state,
  index = 0,
  critical = false,
  className = 'w-7 h-7',
}: {
  state: 'full' | 'cracked' | 'empty';
  index?: number;
  critical?: boolean;
  className?: string;
}) {
  if (state === 'empty') {
    return (
      <svg
        viewBox="0 0 26 26"
        className={`${className} shrink-0 opacity-75 transition-transform duration-200`}
        aria-hidden="true"
      >
        <path
          d="M13 2.5 L22.2 7.8 L22.2 18.2 L13 23.5 L3.8 18.2 L3.8 7.8 Z"
          fill="rgba(16,20,30,0.62)"
          stroke="rgba(199,189,169,0.42)"
          strokeWidth="1.6"
        />
        <circle cx="13" cy="13" r="3.4" fill="none" stroke="rgba(199,189,169,0.22)" strokeWidth="1.3" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 26 26"
      className={`${className} shrink-0 animate-seal-pop ${critical ? 'animate-seal-critical' : ''}`}
      style={{ animationDelay: `${index * 30}ms` }}
      aria-hidden="true"
    >
      {/* Inline SVG drop silhouette (zero CSS filter overhead!) */}
      <path
        d="M13 3.9 L22.2 9.2 L22.2 19.6 L13 24.9 L3.8 19.6 L3.8 9.2 Z"
        fill="rgba(8,10,16,0.62)"
      />
      {/* Main carved wax seal */}
      <path
        d="M13 2.5 L22.2 7.8 L22.2 18.2 L13 23.5 L3.8 18.2 L3.8 7.8 Z"
        fill={state === 'cracked' ? '#9B3025' : '#D94E3B'}
        stroke="#121620"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Gold inner bevel ring */}
      <path
        d="M13 5.1 L19.8 9.0 L19.8 17.0 L13 20.9 L6.2 17.0 L6.2 9.0 Z"
        fill="none"
        stroke="rgba(248,212,122,0.5)"
        strokeWidth="1.2"
      />
      {/* Upper glossy highlight facet */}
      <path d="M13 5.2 L19.4 8.9 L13 12.2 L6.6 8.9 Z" fill="#F4967E" opacity="0.52" />
      {state === 'cracked' ? (
        <path
          d="M14.2 6.2 L11.2 12.2 L14.8 14.0 L11.8 19.8"
          fill="none"
          stroke="#121620"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <circle cx="13" cy="13" r="3.1" fill="#FFE08E" stroke="#121620" strokeWidth="1.2" />
      )}
    </svg>
  );
}

export function FlamePip({
  lit,
  index = 0,
  className = 'w-4 h-4',
}: {
  lit: boolean;
  index?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} shrink-0 ${lit ? 'animate-flame-lit' : 'opacity-55'}`}
      style={lit ? { animationDelay: `${index * 220}ms` } : undefined}
      aria-hidden="true"
    >
      <path
        d="M12 2.4 C 14.8 6.8 19 9.5 19 14.2 A 7 7 0 1 1 5 14.2 C 5 10.4 7.8 7.8 9.4 6 C 9.7 8.1 10.6 9.1 11.2 9.3 C 10.6 6.6 11.2 4.2 12 2.4 Z"
        fill={lit ? '#F5A53A' : 'rgba(20,25,35,0.62)'}
        stroke={lit ? '#121620' : 'rgba(199,189,169,0.35)'}
        strokeWidth="1.8"
      />
      {lit && <circle cx="12" cy="15.2" r="2.6" fill="#FFF6D6" />}
    </svg>
  );
}

export function RelicGlyph({
  glyph,
  className = 'w-8 h-8',
}: {
  glyph: RelicDef['glyph'];
  className?: string;
}) {
  return (
    <svg viewBox="0 0 32 32" className={`${className} shrink-0`} aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" rx="6" fill="#182030" stroke="#E5A93C" strokeWidth="1.6" />
      <rect x="5" y="5" width="22" height="22" rx="3.5" fill="none" stroke="rgba(248,212,122,0.22)" strokeWidth="1" />
      {glyph === 'bell' && (
        <path d="M10.5 21.5 L12.8 11 C13.2 8.2 18.8 8.2 19.2 11 L21.5 21.5 Z M14 22.8 A2 2 0 0 0 18 22.8" fill="#E5A93C" stroke="#121620" strokeWidth="1.4" />
      )}
      {glyph === 'leaf' && (
        <path d="M16 7.5 C23 10 24 17 16 24.5 C8 17 9 10 16 7.5 Z M16 12 L16 23" fill="#F8D47A" stroke="#121620" strokeWidth="1.3" />
      )}
      {glyph === 'shield' && (
        <path d="M16 7 L24 10.5 V16 C24 20.5 20 23.8 16 25.5 C12 23.8 8 20.5 8 16 V10.5 Z" fill="#4F9E8C" stroke="#121620" strokeWidth="1.5" />
      )}
      {glyph === 'flame' && (
        <path d="M16 7 C19.5 11.2 21.8 14 21.8 18 A5.8 5.8 0 1 1 10.2 18 C10.2 14 13 11 16 7 Z" fill="#F2735B" stroke="#121620" strokeWidth="1.4" />
      )}
      {glyph === 'twin' && (
        <path d="M10 22 L14.5 9.5 L16.5 15 L22 9.5 L17.5 22 Z" fill="#F8D47A" stroke="#121620" strokeWidth="1.3" />
      )}
      {glyph === 'seal' && (
        <path d="M16 7.2 L23.5 11.5 V20.5 L16 24.8 L8.5 20.5 V11.5 Z" fill="#D94E3B" stroke="#121620" strokeWidth="1.5" />
      )}
      {glyph === 'blade' && (
        <path d="M9 23 C14 22 21 15 23 8 C16 10 10 16 9 23 Z" fill="#F8D47A" stroke="#121620" strokeWidth="1.3" />
      )}
      {glyph === 'ring' && (
        <>
          <circle cx="16" cy="16" r="7.5" fill="none" stroke="#F8D47A" strokeWidth="2.4" />
          <circle cx="16" cy="16" r="2.6" fill="#D94E3B" />
        </>
      )}
    </svg>
  );
}

export function MuteIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" fillOpacity="0.2" />
      {muted ? (
        <>
          <line x1="21" y1="9" x2="15" y2="15" />
          <line x1="15" y1="9" x2="21" y2="15" />
        </>
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.8 5.8a9 9 0 0 1 0 12.4" />
        </>
      )}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
      <rect x="6" y="5" width="4.5" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" />
    </svg>
  );
}

export function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12a8 8 0 1 0 2.5-5.8L4 8.5" />
      <path d="M4 4v4.5h4.5" />
    </svg>
  );
}

export function FullscreenIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {active ? (
        <>
          <path d="M9 4v4a1 1 0 0 1-1 1H4" />
          <path d="M15 4v4a1 1 0 0 0 1 1h4" />
          <path d="M9 20v-4a1 1 0 0 0-1-1H4" />
          <path d="M15 20v-4a1 1 0 0 1 1-1h4" />
        </>
      ) : (
        <>
          <path d="M4 9V5a1 1 0 0 1 1-1h4" />
          <path d="M20 9V5a1 1 0 0 0-1-1h-4" />
          <path d="M4 15v4a1 1 0 0 0 1 1h4" />
          <path d="M20 15v4a1 1 0 0 1-1 1h-4" />
        </>
      )}
    </svg>
  );
}

export function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export function ArmoryIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8.5 14.5 15.5 7.5" />
      <path d="M14 5l5 5" />
      <path d="M5 19l3.5-3.5" />
      <path d="M11 16.5C11 13.5 13 11.5 15.5 11.5c2.5 0 4.5 2 4.5 5l1 2H10l1-2Z" fill="currentColor" fillOpacity="0.16" />
      <circle cx="15.5" cy="20" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CinderFlameIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 2.4C15.2 6.8 19.2 9.6 19.2 14.2A7.2 7.2 0 1 1 4.8 14.2C4.8 10.2 7.8 7.6 9.5 5.8C9.8 8 10.7 9 11.3 9.2C10.7 6.5 11.2 4.2 12 2.4Z"
        fill="#F59E2D"
        stroke="#121620"
        strokeWidth="1.6"
      />
      <circle cx="12" cy="15.2" r="2.7" fill="#FFF4C8" />
    </svg>
  );
}

export function RotatePhoneIcon() {
  return (
    <svg viewBox="0 0 64 64" className="w-16 h-16 text-[#F8D47A] animate-rotate-phone" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="20" y="10" width="24" height="44" rx="4" fill="#232B3D" stroke="#E5A93C" />
      <circle cx="32" cy="48" r="1.6" fill="#F8D47A" stroke="none" />
      <line x1="27" y1="15" x2="37" y2="15" stroke="rgba(248,212,122,0.55)" strokeWidth="2" />
      <path d="M51 22a20 20 0 0 1 0 20" stroke="#F8D47A" strokeDasharray="3 3" strokeWidth="2" />
      <path d="M49 38l2 5 4.5-2" stroke="#F8D47A" strokeWidth="2" />
    </svg>
  );
}
