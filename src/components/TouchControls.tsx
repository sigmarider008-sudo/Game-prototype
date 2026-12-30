import { useCallback, useEffect, useRef, useState } from 'react';
import { computeJoystickVector, mapScreenDeltaToLocal } from '../game/rules';
import { ActionMedallion, JoystickBaseArt, JoystickKnobArt } from './HudSprites';

interface TouchControlsProps {
  visible: boolean;
  touchEnabled: boolean;
  gamepadConnected?: boolean;
  rotatedLandscape?: boolean;
  dashReadyPct: number;
  parryReadyPct: number;
  shrineActive?: boolean;
  shrineInRange?: boolean;
  onMove: (x: number, y: number) => void;
  onAction: (action: 'attack' | 'dash' | 'parry' | 'interact') => void;
}

const JOYSTICK_MAX_RADIUS = 34;

export function TouchControls({
  visible,
  touchEnabled,
  gamepadConnected = false,
  rotatedLandscape = false,
  dashReadyPct,
  parryReadyPct,
  shrineActive = false,
  shrineInRange = false,
  onMove,
  onAction,
}: TouchControlsProps) {
  const activePointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean; angleDeg: number; mag: number }>({
    x: 0,
    y: 0,
    active: false,
    angleDeg: 0,
    mag: 0,
  });

  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const activeShown = visible && touchEnabled && !gamepadConnected;
  const wasShownRef = useRef(activeShown);

  const resetStick = useCallback(() => {
    activePointerIdRef.current = null;
    originRef.current = null;
    setKnob((prev) =>
      prev.x === 0 && prev.y === 0 && !prev.active && prev.angleDeg === 0 && prev.mag === 0
        ? prev
        : { x: 0, y: 0, active: false, angleDeg: 0, mag: 0 }
    );
    onMoveRef.current(0, 0);
  }, []);

  useEffect(() => {
    if (wasShownRef.current && !activeShown) {
      resetStick();
    }
    wasShownRef.current = activeShown;
  }, [activeShown, resetStick]);

  if (!activeShown) return null;

  const updateFromClient = (clientX: number, clientY: number) => {
    if (!originRef.current) return;
    const rawDx = clientX - originRef.current.x;
    const rawDy = clientY - originRef.current.y;
    const mapped = mapScreenDeltaToLocal(rawDx, rawDy, rotatedLandscape);
    const vec = computeJoystickVector(mapped.x, mapped.y, JOYSTICK_MAX_RADIUS, 0.14);
    const angleDeg = (Math.atan2(mapped.y, mapped.x) * 180) / Math.PI;
    setKnob({
      x: vec.knobX,
      y: vec.knobY,
      active: true,
      angleDeg,
      mag: vec.magnitude,
    });
    onMove(vec.moveX, vec.moveY);
  };

  return (
    <div
      data-testid="touch-controls"
      className="fixed inset-x-0 bottom-[max(0.85rem,env(safe-area-inset-bottom))] z-20 px-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] flex items-end justify-between pointer-events-none select-none"
    >
      {/* Interactive Virtual Movement Joystick */}
      <div
        role="slider"
        aria-label="Movement joystick"
        aria-valuetext={`${Math.round(knob.mag * 100)}%`}
        data-testid="touch-joystick"
        className="pointer-events-auto relative w-28 h-28 rounded-full flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
            return;
          }
          activePointerIdRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Synthetic test events may omit pointer capture registration
          }
          const rect = e.currentTarget.getBoundingClientRect();
          originRef.current = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          };
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerIdRef.current !== e.pointerId || !originRef.current) return;
          e.preventDefault();
          e.stopPropagation();
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          e.preventDefault();
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          resetStick();
        }}
        onLostPointerCapture={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          resetStick();
        }}
      >
        <JoystickBaseArt active={knob.active} />

        {/* Directional brass gleam along rim when deflecting */}
        {knob.active && knob.mag > 0.05 && (
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              transform: `rotate(${knob.angleDeg}deg)`,
              background:
                'radial-gradient(circle at 92% 50%, rgba(255, 226, 145, 0.36) 0%, rgba(232, 93, 70, 0.14) 24%, transparent 55%)',
            }}
          />
        )}

        {/* Movable Domed Brass & Cinnabar Thumbstick Cap */}
        <div
          data-testid="touch-joystick-knob"
          className={`relative w-12 h-12 rounded-full pointer-events-none ${
            knob.active ? 'transition-none' : 'transition-transform duration-120 ease-out'
          }`}
          style={{
            transform: `translate3d(${knob.x.toFixed(1)}px, ${knob.y.toFixed(1)}px, 0) scale(${
              knob.active ? 1.07 : 1
            })`,
          }}
        >
          <JoystickKnobArt active={knob.active} />
        </div>
      </div>

      {/* Tactile Combat Medallion Cluster */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5 pb-0.5">
        <div
          className={`flex flex-col items-center gap-1 transition-opacity duration-150 ${
            shrineInRange ? 'opacity-100' : shrineActive ? 'opacity-80' : 'opacity-60'
          }`}
        >
          <button
            type="button"
            data-testid="touch-btn-interact"
            aria-label="Interact"
            aria-disabled={!shrineInRange}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onAction('interact');
            }}
            className="relative rounded-full touch-none select-none active:scale-92 transition-transform duration-75 cursor-pointer"
          >
            <ActionMedallion
              kind="interact"
              readyPct={shrineInRange ? 1 : 0}
              sizeClass="w-14 h-14"
              pulse={shrineInRange}
            />
          </button>
          <span
            className={`text-[10px] font-semibold uppercase tracking-[0.14em] hud-text-shadow leading-none ${
              shrineInRange ? 'text-[#FFE291]' : 'text-[#CFC4B0]'
            }`}
          >
            Interact
          </span>
        </div>

        <div className="flex items-end gap-3">
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              data-testid="touch-btn-parry"
              aria-label="Parry"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onAction('parry');
              }}
              className="relative rounded-full touch-none select-none active:scale-92 transition-transform duration-75 cursor-pointer"
            >
              <ActionMedallion kind="parry" readyPct={parryReadyPct} sizeClass="w-14 h-14" />
            </button>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] theme-accent-text hud-text-shadow leading-none">
              Parry
            </span>
          </div>

        <div className="flex flex-col items-center gap-1 mb-2.5">
          <button
            type="button"
            data-testid="touch-btn-dash"
            aria-label="Dash"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onAction('dash');
            }}
            className="relative rounded-full touch-none select-none active:scale-92 transition-transform duration-75 cursor-pointer"
          >
            <ActionMedallion kind="dash" readyPct={dashReadyPct} sizeClass="w-14 h-14" />
          </button>
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F3EBDC] hud-text-shadow leading-none">
            Dash
          </span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            data-testid="touch-btn-attack"
            aria-label="Strike"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onAction('attack');
            }}
            className="relative rounded-full touch-none select-none active:scale-92 transition-transform duration-75 cursor-pointer"
          >
            <ActionMedallion kind="attack" readyPct={1} sizeClass="w-[70px] h-[70px]" />
          </button>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FFE291] hud-text-shadow leading-none">
              Strike
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
