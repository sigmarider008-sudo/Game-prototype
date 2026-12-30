import { useEffect } from 'react';
import { BrassCorner, CloseIcon, FullscreenIcon, MuteIcon } from './Icons';

interface SettingsModalProps {
  open: boolean;
  muted: boolean;
  reducedShake: boolean;
  isFullscreen: boolean;
  touchEnabled: boolean;
  gamepadConnected?: boolean;
  onToggleMute: () => void;
  onToggleReducedShake: () => void;
  onToggleFullscreen: () => void;
  onClose: () => void;
}

function ShakeIcon({ gentle }: { gentle: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="6" y="5" width="12" height="14" rx="2" fill="currentColor" fillOpacity="0.16" />
      {!gentle ? (
        <>
          <path d="M2.5 9.5v5" />
          <path d="M21.5 9.5v5" />
        </>
      ) : (
        <line x1="9" y1="12" x2="15" y2="12" />
      )}
    </svg>
  );
}

export function SettingsModal({
  open,
  muted,
  reducedShake,
  isFullscreen,
  touchEnabled,
  gamepadConnected = false,
  onToggleMute,
  onToggleReducedShake,
  onToggleFullscreen,
  onClose,
}: SettingsModalProps) {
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

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0C1018]/74 p-4 [@media(max-height:500px)]:p-2"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        data-testid="settings-modal"
        onClick={(e) => e.stopPropagation()}
        className="lacquer-panel relative animate-modal-enter w-full max-w-sm max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-lg p-6 sm:p-7 [@media(max-height:500px)]:p-4 flex flex-col gap-5 [@media(max-height:500px)]:gap-2.5"
      >
        <BrassCorner className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 w-4 h-4 sm:w-5 sm:h-5" />
        <BrassCorner className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-4 h-4 sm:w-5 sm:h-5 rotate-90" />
        <BrassCorner className="absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 w-4 h-4 sm:w-5 sm:h-5 -rotate-90" />
        <BrassCorner className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 w-4 h-4 sm:w-5 sm:h-5 rotate-180" />

        <div className="flex items-center justify-between gap-3">
          <h2
            id="settings-title"
            className="font-display text-2xl sm:text-[26px] [@media(max-height:500px)]:text-lg font-semibold theme-accent-text leading-none"
          >
            Settings
          </h2>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="lacquer-icon-btn w-8 h-8 flex items-center justify-center rounded-md text-[#CFC4B0] hover:text-[#FFE291] cursor-pointer"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex flex-col divide-y divide-[#E5A93C]/16 border-y border-[#E5A93C]/20">
          {/* Audio toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={!muted}
            data-testid="settings-toggle-audio"
            onClick={onToggleMute}
            className="flex items-center justify-between gap-4 py-3 [@media(max-height:500px)]:py-2 text-left group cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-md bg-[#182030]/90 border border-[#E5A93C]/28 flex items-center justify-center text-[#F8D47A]">
                <MuteIcon muted={muted} />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-[#F3EBDC] group-hover:text-[#FFE699] transition-colors leading-tight">
                  Audio
                </span>
                <span className="text-[11px] text-[#CFC4B0]/80 leading-tight mt-0.5">
                  {muted ? 'Muted' : 'Enabled'}
                </span>
              </span>
            </span>

            <span
              className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200"
              style={{
                background: muted ? 'rgba(18, 22, 34, 0.9)' : 'rgba(229, 169, 60, 0.3)',
                borderColor: muted ? 'rgba(199, 189, 169, 0.35)' : 'rgba(255, 226, 145, 0.72)',
              }}
            >
              <span
                className="inline-block h-4 w-4 rounded-full transition-transform duration-200"
                style={{
                  transform: muted ? 'translateX(3px)' : 'translateX(23px)',
                  background: muted ? '#8A8578' : '#FFE291',
                }}
              />
            </span>
          </button>

          {/* Reduced Screen Shake toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={reducedShake}
            data-testid="settings-toggle-shake"
            onClick={onToggleReducedShake}
            className="flex items-center justify-between gap-4 py-3 [@media(max-height:500px)]:py-2 text-left group cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-md bg-[#182030]/90 border border-[#E5A93C]/28 flex items-center justify-center text-[#F8D47A]">
                <ShakeIcon gentle={reducedShake} />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-[#F3EBDC] group-hover:text-[#FFE699] transition-colors leading-tight">
                  Screen Shake
                </span>
                <span className="text-[11px] text-[#CFC4B0]/80 leading-tight mt-0.5">
                  {reducedShake ? 'Gentle' : 'Normal'}
                </span>
              </span>
            </span>

            <span
              className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200"
              style={{
                background: reducedShake ? 'rgba(229, 169, 60, 0.3)' : 'rgba(18, 22, 34, 0.9)',
                borderColor: reducedShake ? 'rgba(255, 226, 145, 0.72)' : 'rgba(199, 189, 169, 0.35)',
              }}
            >
              <span
                className="inline-block h-4 w-4 rounded-full transition-transform duration-200"
                style={{
                  transform: reducedShake ? 'translateX(23px)' : 'translateX(3px)',
                  background: reducedShake ? '#FFE291' : '#8A8578',
                }}
              />
            </span>
          </button>

          {/* Fullscreen toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={isFullscreen}
            data-testid="settings-toggle-fullscreen"
            onClick={onToggleFullscreen}
            className="flex items-center justify-between gap-4 py-3 [@media(max-height:500px)]:py-2 text-left group cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-md bg-[#182030]/90 border border-[#E5A93C]/28 flex items-center justify-center text-[#F8D47A]">
                <FullscreenIcon active={isFullscreen} />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-[#F3EBDC] group-hover:text-[#FFE699] transition-colors leading-tight">
                  Fullscreen
                </span>
                <span className="text-[11px] text-[#CFC4B0]/80 leading-tight mt-0.5">
                  {isFullscreen ? 'Active' : 'Windowed'}
                </span>
              </span>
            </span>

            <span
              className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200"
              style={{
                background: isFullscreen ? 'rgba(229, 169, 60, 0.3)' : 'rgba(18, 22, 34, 0.9)',
                borderColor: isFullscreen ? 'rgba(255, 226, 145, 0.72)' : 'rgba(199, 189, 169, 0.35)',
              }}
            >
              <span
                className="inline-block h-4 w-4 rounded-full transition-transform duration-200"
                style={{
                  transform: isFullscreen ? 'translateX(23px)' : 'translateX(3px)',
                  background: isFullscreen ? '#FFE291' : '#8A8578',
                }}
              />
            </span>
          </button>
        </div>

        <p className="text-[10px] tracking-[0.06em] text-[#C7BDA9]/75 text-center leading-relaxed text-balance">
          {gamepadConnected
            ? 'LS Move · RS Aim · A / RT Strike · B / LB Dash · Y / RB Parry · X Interact · Start Pause'
            : touchEnabled
              ? 'Left Stick Move · Strike · Dash · Parry · Interact'
              : 'WASD Move · Click Strike · Space Dash · E Parry · F Interact · M Mute'}
        </p>

        <button
          type="button"
          onClick={onClose}
          className="lacquer-btn-primary w-full py-2.5 [@media(max-height:500px)]:py-1.5 px-4 rounded-md font-semibold text-sm hover:-translate-y-0.5 cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
