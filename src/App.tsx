import { useCallback, useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { HUD_PRELOAD_URLS } from './components/HudSprites';
import { LoadingScreen } from './components/LoadingScreen';
import { MENU_PRELOAD_URLS } from './components/menuAssets';
import { SanctuaryModal } from './components/SanctuaryModal';
import { SettingsModal } from './components/SettingsModal';
import { StatusModals } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { TOTAL_WAVES } from './game/constants';
import { CinderbellEngine } from './game/engine';
import type { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  difficulty: 'standard',
  hp: 5,
  maxHp: 5,
  ghostHp: 5,
  score: 0,
  bestScore: 0,
  wave: 1,
  totalWaves: TOTAL_WAVES,
  endless: false,
  enemiesRemaining: 0,
  braziersLit: 2,
  multiplier: 2,
  muted: false,
  reducedShake: false,
  dashReadyPct: 1,
  parryReadyPct: 1,
  bastionWardReady: false,
  relics: [],
  resonances: [],
  draftChoices: [],
  bossActive: false,
  bossName: 'Eclipse Warden',
  bossHp: 0,
  bossMaxHp: 0,
  bossGhostHp: 0,
  bossPhase: 1,
  waveBanner: '',
  waveBannerSubtitle: '',
  waveBannerTone: 'wave',
  comboCount: 0,
  maxCombo: 0,
  mouseAimActive: false,
  gamepadConnected: false,
  lowHp: false,
  damagePulse: 0,
  endRun: null,
  roomId: 'courtyard',
  roomName: 'Outer Courtyard',
  roomNumber: 1,
  totalRooms: 4,
  gatesOpen: false,
  shrineActive: false,
  shrineInRange: false,
  kilnAuraActive: false,
  braziersTotal: 4,
  cinders: 0,
  censerId: 'pilgrim',
  unlockedCensers: ['pilgrim'],
  activeVows: [],
  upgrades: {},
  sanctuaryStats: {
    totalRuns: 0,
    victories: 0,
    totalParries: 0,
    bestEndlessRoom: 0,
  },
};

function isAutostartMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

const ALL_UI_PRELOAD_URLS: string[] = [...MENU_PRELOAD_URLS, ...HUD_PRELOAD_URLS];

// Retain decoded Image instances so Chromium never evicts control/blessing bitmaps mid-session
const PRELOADED_UI_CACHE: HTMLImageElement[] = [];

const MIN_LOADING_MS = 1150;
const READY_HOLD_MS = 200;
const LOADING_FADE_MS = 420;
const TITLE_FADE_MS = 240;
const SAFETY_TIMEOUT_MS = 6500;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CinderbellEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const settingsPausedRunRef = useRef(false);
  const [isPortrait, setIsPortrait] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth;
  });
  const [touchEnabled, setTouchEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  });

  // Commercial loading screen state (skipped when ?autostart=1)
  const [loadingMounted, setLoadingMounted] = useState(() => !isAutostartMode());
  const [loadingExiting, setLoadingExiting] = useState(false);
  const [displayProgress, setDisplayProgress] = useState(0);

  // Smooth dissolve when transitioning from Difficulty+Play menu into main game area
  const [titleMounted, setTitleMounted] = useState(true);
  const [titleExiting, setTitleExiting] = useState(false);
  const prevPhaseRef = useRef<HudSnapshot['phase']>('title');

  // Shared asset progress tracker across engine sprites + painted menu art
  const spriteLoadedRef = useRef(0);
  const spriteTotalRef = useRef(15);
  const menuLoadedRef = useRef(0);
  const menuTotalRef = useRef(ALL_UI_PRELOAD_URLS.length);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new CinderbellEngine(
      canvas,
      (snap) => {
        setHud(snap);
      },
      (loaded, total) => {
        spriteLoadedRef.current = loaded;
        if (total > 0) spriteTotalRef.current = total;
      }
    );
    engineRef.current = engine;
    engine.setLandscapeRotated(window.innerHeight > window.innerWidth);
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Preload & decode painted key art, difficulty emblems, HUD controls, blessings, and rank crests
  useEffect(() => {
    const startTime = performance.now();
    let uiLoaded = 0;
    let cancelled = false;
    PRELOADED_UI_CACHE.length = 0;

    ALL_UI_PRELOAD_URLS.forEach((url) => {
      const img = new Image();
      img.decoding = 'async';
      PRELOADED_UI_CACHE.push(img);

      let settled = false;
      const markDone = () => {
        if (settled || cancelled) return;
        settled = true;
        uiLoaded += 1;
        menuLoadedRef.current = uiLoaded;
      };

      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(markDone, markDone);
        } else {
          markDone();
        }
      };
      img.onerror = markDone;
      img.src = url;
    });

    if (isAutostartMode()) {
      return () => {
        cancelled = true;
      };
    }

    let rafId = 0;
    let shown = 0;
    let readyAt: number | null = null;
    let fadeTimer = 0;
    let unmountTimer = 0;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const total = Math.max(1, spriteTotalRef.current + menuTotalRef.current);
      const loaded = spriteLoadedRef.current + menuLoadedRef.current;
      const realPct = elapsed >= SAFETY_TIMEOUT_MS ? 1 : Math.min(1, loaded / total);

      // Pace displayed bar smoothly so fast local loads still feel composed
      const timeCap = Math.min(1, elapsed / MIN_LOADING_MS);
      const target = Math.min(realPct, timeCap);
      shown += (target - shown) * 0.22;
      if (target >= 1 && shown > 0.985) shown = 1;

      setDisplayProgress(shown);

      if (realPct >= 1 && elapsed >= MIN_LOADING_MS && shown >= 1) {
        if (readyAt === null) {
          readyAt = now;
          fadeTimer = window.setTimeout(() => {
            if (cancelled) return;
            setLoadingExiting(true);
            unmountTimer = window.setTimeout(() => {
              if (!cancelled) setLoadingMounted(false);
            }, LOADING_FADE_MS);
          }, READY_HOLD_MS);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(unmountTimer);
    };
  }, []);

  // Coordinate smooth exit fade when leaving the Difficulty+Play front-end into gameplay
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = hud.phase;

    if (hud.phase === 'title') {
      setTitleMounted(true);
      setTitleExiting(false);
      return;
    }

    if (prev === 'title' && hud.phase === 'playing' && !isAutostartMode()) {
      setTitleExiting(true);
      const t = window.setTimeout(() => {
        setTitleMounted(false);
        setTitleExiting(false);
      }, TITLE_FADE_MS);
      return () => window.clearTimeout(t);
    }

    setTitleMounted(false);
    setTitleExiting(false);
  }, [hud.phase]);

  useEffect(() => {
    const syncOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      document.body.dataset.landscapeRotated = portrait ? 'true' : 'false';
      engineRef.current?.setLandscapeRotated(portrait);
    };
    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, []);

  useEffect(() => {
    const coarseQuery = window.matchMedia?.('(pointer: coarse)');
    const syncCoarse = () => {
      if (coarseQuery?.matches) setTouchEnabled(true);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setTouchEnabled(true);
      } else if (e.pointerType === 'mouse' && !coarseQuery?.matches) {
        setTouchEnabled(false);
      }
    };
    const onTouchStart = () => setTouchEnabled(true);

    coarseQuery?.addEventListener?.('change', syncCoarse);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
    return () => {
      coarseQuery?.removeEventListener?.('change', syncCoarse);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('touchstart', onTouchStart, true);
    };
  }, []);

  useEffect(() => {
    const sync = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      } else {
        document.documentElement.requestFullscreen?.().catch(() => {});
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        orient?.lock?.('landscape')?.catch(() => {});
      }
    } catch {
      // Ignore fullscreen/orientation rejections inside sandboxed iframes
    }
  };

  const lockLandscape = () => {
    try {
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      orient?.lock?.('landscape')?.catch(() => {});
    } catch {
      // Ignore safely in browsers/iframes that disallow orientation lock outside fullscreen
    }
  };

  const openSettings = () => {
    if (hud.phase === 'playing') {
      settingsPausedRunRef.current = true;
      engineRef.current?.togglePause();
    } else {
      settingsPausedRunRef.current = false;
    }
    setSettingsOpen(true);
  };

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    if (settingsPausedRunRef.current) {
      settingsPausedRunRef.current = false;
      engineRef.current?.togglePause();
    }
  }, []);

  const closeArmory = useCallback(() => {
    setArmoryOpen(false);
  }, []);

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchAction = useCallback((act: 'attack' | 'dash' | 'parry' | 'interact') => {
    engineRef.current?.triggerTouchAction(act);
  }, []);

  const handleStart = () => {
    engineRef.current?.startRun(hud.difficulty, true, false);
    lockLandscape();
  };

  const handleStartEndless = () => {
    engineRef.current?.startRun(hud.difficulty, true, true);
    lockLandscape();
  };

  return (
    <main
      data-difficulty={hud.difficulty}
      data-landscape-rotated={isPortrait ? 'true' : 'false'}
      className={
        isPortrait
          ? 'landscape-lock-stage overflow-hidden bg-[#141923]'
          : 'relative w-full h-full overflow-hidden bg-[#141923]'
      }
    >
      {/* Isolated Canvas surface: React state updates never recreate the simulation */}
      <div className="w-full h-full">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className={`block w-full h-full ${
            hud.phase === 'playing' && hud.mouseAimActive ? 'cursor-none' : 'cursor-default'
          }`}
        />
      </div>

      {titleMounted && (!loadingMounted || loadingExiting) && (
        <TitleOverlay
          difficulty={hud.difficulty}
          bestScore={hud.bestScore}
          cinders={hud.cinders}
          censerId={hud.censerId}
          activeVows={hud.activeVows}
          upgrades={hud.upgrades}
          touchEnabled={touchEnabled}
          gamepadConnected={hud.gamepadConnected}
          exiting={titleExiting}
          onDifficultyChange={(d) => engineRef.current?.setDifficulty(d)}
          onStart={handleStart}
          onStartEndless={handleStartEndless}
          onOpenArmory={() => setArmoryOpen(true)}
          onOpenSettings={openSettings}
        />
      )}

      <HudOverlay
        hud={hud}
        touchEnabled={touchEnabled}
        onOpenSettings={openSettings}
        onTogglePause={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.startRun(hud.difficulty, true, hud.endless)}
      />

      {!(settingsOpen && hud.phase === 'paused') && (
        <StatusModals
          hud={hud}
          touchEnabled={touchEnabled}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.startRun(hud.difficulty, true, hud.endless)}
          onTitle={() => engineRef.current?.returnToTitle()}
          onChooseRelic={(id) => engineRef.current?.chooseRelic(id)}
          onContinueEndless={() => engineRef.current?.continueEndless()}
          onOpenArmory={() => setArmoryOpen(true)}
        />
      )}

      <SanctuaryModal
        open={armoryOpen}
        cinders={hud.cinders}
        censerId={hud.censerId}
        unlockedCensers={hud.unlockedCensers}
        activeVows={hud.activeVows}
        upgrades={hud.upgrades}
        sanctuaryStats={hud.sanctuaryStats}
        onEquipCenser={(id) => engineRef.current?.equipCenser(id)}
        onUnlockCenser={(id) => engineRef.current?.unlockCenser(id)}
        onPurchaseUpgrade={(id) => engineRef.current?.purchaseUpgrade(id)}
        onToggleVow={(id) => engineRef.current?.toggleVow(id)}
        onClearVows={() => engineRef.current?.clearVows()}
        onClose={closeArmory}
      />

      <SettingsModal
        open={settingsOpen}
        muted={hud.muted}
        reducedShake={hud.reducedShake}
        isFullscreen={isFullscreen}
        touchEnabled={touchEnabled}
        gamepadConnected={hud.gamepadConnected}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onToggleReducedShake={() => engineRef.current?.toggleReducedShake()}
        onToggleFullscreen={toggleFullscreen}
        onClose={closeSettings}
      />

      <TouchControls
        visible={hud.phase === 'playing'}
        touchEnabled={touchEnabled}
        gamepadConnected={hud.gamepadConnected}
        rotatedLandscape={isPortrait}
        dashReadyPct={hud.dashReadyPct}
        parryReadyPct={hud.parryReadyPct}
        shrineActive={hud.shrineActive}
        shrineInRange={hud.shrineInRange}
        onMove={handleTouchMove}
        onAction={handleTouchAction}
      />

      {loadingMounted && <LoadingScreen progress={displayProgress} exiting={loadingExiting} />}
    </main>
  );
}
