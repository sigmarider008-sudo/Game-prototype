import { SoundEngine } from './audio';
import {
  ARENA_BOTTOM,
  ARENA_CX,
  ARENA_CY,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  CENSER_CATALOG,
  createInitialBraziers,
  createInitialPillars,
  PALETTE,
  STORAGE_BEST_KEY,
  STORAGE_MUTED_KEY,
  STORAGE_PROFILE_KEY,
  STORAGE_REDUCED_SHAKE_KEY,
  TOTAL_WAVES,
  WORLD_H,
  WORLD_W,
} from './constants';
import {
  angleDiff,
  clamp,
  createSeededRandom,
  damp,
  dist,
  normalizeVec,
  resolveCircleOverlap,
} from './math';
import {
  PARTICLE_KIND_EMBER,
  PARTICLE_KIND_SHARD,
  PARTICLE_KIND_SMOKE,
  PARTICLE_KIND_SPARK,
  ParticlePool,
} from './particles';
import { CourtyardRenderer } from './renderer';
import {
  applyPlayerDamage,
  buildWavePlan,
  calculateKillScore,
  calculateVowMultiplier,
  calculateWarmthMultiplier,
  canCancelSwingIntoCombo,
  chooseSafeSpawnPoint,
  clampToArena,
  computeCleaveBonusScore,
  computeParryDeflectVelocity,
  computeRunCinders,
  computeRunGrade,
  computeSwingPhaseDurations,
  countLitBraziers,
  derivePlayerStats,
  findCompletedResonance,
  findConnectedGamepad,
  GamepadButtonsState,
  getActiveResonances,
  getEliteSpawnChance,
  getEnemyBasePoints,
  getEnemyBaseStats,
  getNextUpgradeCost,
  getUpgradeRank,
  isCrescentWaveHit,
  isPerfectParryWindow,
  isPlayerDefeated,
  isTargetHitByArc,
  isWaveCleared,
  isWithinInteractRange,
  mapScreenPointToLocal,
  parseGamepadInput,
  pickDraftRelics,
  sanitizeSanctuaryProfile,
} from './rules';
import {
  buildGateChoices,
  createRoomBraziers,
  createRoomPillars,
  findTriggeredGate,
  getRoomWaveNumber,
  isInCloisterWater,
  isInKilnAura,
  KILN_PIT,
  ROOM_CATALOG,
  SANCTUM_DAIS,
  SHRINE_ALTAR,
  TOTAL_ROOMS,
} from './rooms';
import type {
  Brazier,
  CenserId,
  CinderDrop,
  DifficultyId,
  EndRunSnapshot,
  Enemy,
  EnemyKind,
  FloatingCallout,
  GamePhase,
  HudSnapshot,
  Leaf,
  Pillar,
  Player,
  PlayerStats,
  Projectile,
  RelicDef,
  RelicId,
  RoomGate,
  RoomId,
  SanctuaryProfile,
  SanctuaryUpgradeId,
  ScorchDecal,
  Shockwave,
  SlashCut,
  VowId,
  WaveEntry,
} from './types';

export interface TouchInputState {
  moveX: number;
  moveY: number;
}

export class CinderbellEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly renderer: CourtyardRenderer;
  private readonly sound = new SoundEngine();
  private readonly particles = new ParticlePool();
  private readonly onHudChange: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private resizeObserver: ResizeObserver | null = null;
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private dpr = 1;
  private landscapeRotated = false;

  private phase: GamePhase = 'title';
  private difficulty: DifficultyId = 'standard';
  private endless = false;
  private time = 0;
  private runElapsed = 0;
  private hitstop = 0;
  private trauma = 0;
  private cameraX = 0;
  private cameraY = 0;
  private damagePulse = 0;
  private waveBanner = '';
  private waveBannerSubtitle = '';
  private waveBannerTone: 'wave' | 'boss' | 'phase2' = 'wave';
  private waveBannerTimer = 0;
  private bossTension = 0;
  private bossLanded = false;
  private bossEvolveSwapped = false;
  private readonly bossArrivalDuration = 2.2;
  private readonly bossEvolveDuration = 1.85;
  private defeatDelay = 0;
  private hudEmitAccum = 0;
  private lastHudKey = '';
  private nextEntityId = 1;
  private rng = createSeededRandom(Date.now() & 0xffffffff);

  // Persistent progression & Sanctuary Armory
  private bestScore = 0;
  private reducedShake = false;
  private profile: SanctuaryProfile;
  private runCenserId: CenserId = 'pilgrim';
  private runVows: VowId[] = [];
  private score = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private swingKills = 0;
  private wave = 1;
  private waveSpawnTimer = 0;
  private pendingSpawns: WaveEntry[] = [];
  private attackTokenCap = 2;
  private enemiesDefeated = 0;
  private elitesDefeated = 0;
  private parriesLanded = 0;
  private damageTaken = 0;
  private relics: RelicId[] = [];
  private draftChoices: RelicDef[] = [];
  private endRun: EndRunSnapshot | null = null;

  // Multi-room temple progression state
  private roomId: RoomId = 'courtyard';
  private roomNumber = 1;
  private openGates: RoomGate[] = [];
  private roomTransitionTimer = 0;
  private readonly roomTransitionDuration = 0.72;
  private roomTransitionTarget: RoomId | null = null;
  private roomTransitionSwapped = false;
  private shrineUsed = false;
  private kilnTimer = 4.2;
  private kilnTelegraph = 0;
  private kilnAuraActive = false;

  // World entities
  private stats: PlayerStats = derivePlayerStats('standard', []);
  private player: Player;
  private pillars: Pillar[] = createInitialPillars();
  private braziers: Brazier[] = createInitialBraziers();
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private shockwaves: Shockwave[] = [];
  private slashCuts: SlashCut[] = [];
  private decals: ScorchDecal[] = [];
  private callouts: FloatingCallout[] = [];
  private cinderDrops: CinderDrop[] = [];
  private cindersCollectedMidRun = 0;
  private cinderChimeStep = 0;
  private leaves: Leaf[] = [];

  // Input state
  private keys = new Set<string>();
  private mouseWorldX = ARENA_CX + 120;
  private mouseWorldY = ARENA_CY;
  private mouseActive = false;
  private mouseDownLeft = false;
  private touchMove: TouchInputState = { moveX: 0, moveY: 0 };
  private gamepadConnected = false;
  private gamepadMoveX = 0;
  private gamepadMoveY = 0;
  private gamepadAimX = 0;
  private gamepadAimY = 0;
  private gamepadAimActive = false;
  private gamepadAttackDown = false;
  private gamepadPrevButtons: GamepadButtonsState = {
    attack: false,
    dash: false,
    parry: false,
    interact: false,
    pause: false,
    confirm: false,
    cancel: false,
  };

  constructor(
    canvas: HTMLCanvasElement,
    onHudChange: (snapshot: HudSnapshot) => void,
    onLoadProgress?: (loaded: number, total: number) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.ctx = ctx;
    this.renderer = new CourtyardRenderer(onLoadProgress);
    this.onHudChange = onHudChange;

    this.bestScore = this.loadBestScore();
    this.reducedShake = this.loadReducedShake();
    this.profile = this.loadProfile();
    this.runCenserId = this.profile.equippedCenser;
    this.runVows = [...this.profile.activeVows];
    this.stats = derivePlayerStats(
      this.difficulty,
      [],
      this.profile.equippedCenser,
      this.profile.activeVows,
      this.profile.upgrades
    );
    this.sound.setMuted(this.loadMuted());
    this.renderer.setDifficulty(this.difficulty, false);
    this.player = this.createPlayer(this.stats);
    this.seedLeaves();
    this.handleResize();
    this.bindEvents();
    this.setBodyState('title');
    this.emitHud(true);

    // Check URL autostart query flag
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startRun(this.difficulty, false);
      const roomParam = params.get('room');
      if (roomParam === 'sanctum') {
        this.enterRoom('sanctum', TOTAL_ROOMS, true);
        if (params.get('bossPhase') === '2') {
          this.pendingSpawns = [];
          this.spawnEnemy('warden');
          const warden = this.enemies.find((e) => e.kind === 'warden');
          if (warden) {
            warden.hp = Math.round(warden.maxHp * 0.44);
            warden.ghostHp = Math.round(warden.maxHp * 0.56);
            warden.bossPhase = 2;
            warden.state = 'move';
            warden.stateTimer = 0;
            warden.attackCooldown = 0.05;
            warden.bossPattern = 0;
            this.bossTension = 1;
            this.bossLanded = true;
            this.bossEvolveSwapped = true;
            this.emitHud(true);
          }
        }
      } else if (
        roomParam === 'cloister' ||
        roomParam === 'belfries' ||
        roomParam === 'kiln' ||
        roomParam === 'shrine'
      ) {
        this.enterRoom(roomParam, roomParam === 'shrine' || roomParam === 'kiln' ? 3 : 2, true);
      }
    }

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private loadBestScore(): number {
    try {
      const raw = localStorage.getItem(STORAGE_BEST_KEY);
      const parsed = raw ? Number(raw) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(value: number): void {
    try {
      localStorage.setItem(STORAGE_BEST_KEY, String(Math.floor(value)));
    } catch {
      // Ignore storage errors
    }
  }

  private loadMuted(): boolean {
    try {
      return localStorage.getItem(STORAGE_MUTED_KEY) === '1';
    } catch {
      return false;
    }
  }

  private saveMuted(muted: boolean): void {
    try {
      localStorage.setItem(STORAGE_MUTED_KEY, muted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  private loadReducedShake(): boolean {
    try {
      return localStorage.getItem(STORAGE_REDUCED_SHAKE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private saveReducedShake(enabled: boolean): void {
    try {
      localStorage.setItem(STORAGE_REDUCED_SHAKE_KEY, enabled ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  private loadProfile(): SanctuaryProfile {
    try {
      const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
      if (!raw) return sanitizeSanctuaryProfile(null);
      return sanitizeSanctuaryProfile(JSON.parse(raw));
    } catch {
      return sanitizeSanctuaryProfile(null);
    }
  }

  private saveProfile(): void {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(this.profile));
    } catch {
      // Ignore storage errors
    }
  }

  private addDecal(x: number, y: number, radius: number, kind: ScorchDecal['kind']): void {
    this.decals.push({
      x,
      y,
      radius,
      alpha: kind === 'scorch' ? 0.34 : 0.45,
      life: 16,
      maxLife: 16,
      kind,
    });
    if (this.decals.length > 28) this.decals.shift();
  }

  private createPlayer(stats: PlayerStats): Player {
    const startX = ARENA_CX;
    const startY = ARENA_CY + 16;
    const scarf = Array.from({ length: 6 }, (_, i) => ({ x: startX - i * 8, y: startY - 6 }));
    return {
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      radius: 17,
      aimAngle: -Math.PI * 0.12,
      facingX: 1,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      ghostHp: stats.maxHp,
      invulnTimer: 0,
      hitFlash: 0,
      squashX: 1,
      squashY: 1,
      gaitPhase: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 1,
      dashDirY: 0,
      dashBuffer: 0,
      attackBuffer: 0,
      parryBuffer: 0,
      comboStep: 0,
      comboResetTimer: 0,
      parryTimer: 0,
      parryCooldown: 0,
      parryRadius: stats.parryRadius,
      parryStreak: 0,
      swing: {
        active: false,
        comboStep: 1,
        phase: 'windup',
        timer: 0,
        duration: 0,
        angle: 0,
        sweepDir: 1,
        range: stats.attackRange,
        arc: stats.attackArc,
        damage: stats.attackDamage,
        hitIds: new Set<number>(),
        isDashStrike: false,
      },
      scarf,
      afterimages: [],
      graceTimer: 0,
      empoweredStrikeTimer: 0,
      bastionWardReady: stats.ironBastion,
    };
  }

  private seedLeaves(): void {
    this.leaves = [];
    const hues: Leaf['hue'][] = ['gold', 'amber', 'ochre'];
    for (let i = 0; i < 24; i++) {
      this.leaves.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        vx: 16 + Math.random() * 20,
        vy: 12 + Math.random() * 16,
        size: 4.5 + Math.random() * 3.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 2.2,
        swayPhase: Math.random() * Math.PI * 2,
        hue: hues[i % hues.length],
      });
    }
  }

  private setBodyState(state: GamePhase): void {
    const mapped =
      state === 'victory' ? 'gameover' : state;
    document.body.dataset.state = mapped;
    document.body.dataset.phase = state;
  }

  // ---- Public API called from React Shell ----

  setDifficulty(diff: DifficultyId): void {
    this.sound.unlock();
    this.sound.playUiClick();
    if (this.difficulty !== diff) {
      this.difficulty = diff;
      this.renderer.setDifficulty(diff, true);
      if (this.phase === 'title') {
        this.stats = derivePlayerStats(
          this.difficulty,
          [],
          this.profile.equippedCenser,
          this.profile.activeVows,
          this.profile.upgrades
        );
        this.player = this.createPlayer(this.stats);
      }
    }
    this.emitHud(true);
  }

  unlockCenser(id: CenserId): boolean {
    this.sound.unlock();
    if (this.profile.unlockedCensers.includes(id)) {
      this.equipCenser(id);
      return true;
    }
    const cost = CENSER_CATALOG[id].cost;
    if (this.profile.cinders < cost) return false;
    this.profile.cinders -= cost;
    this.profile.unlockedCensers = [...this.profile.unlockedCensers, id];
    this.profile.equippedCenser = id;
    this.saveProfile();
    this.sound.playBell(587.33, 0.22, 1.15);
    if (this.phase === 'title') {
      this.runCenserId = id;
      this.stats = derivePlayerStats(
        this.difficulty,
        [],
        this.profile.equippedCenser,
        this.profile.activeVows,
        this.profile.upgrades
      );
      this.player = this.createPlayer(this.stats);
    }
    this.emitHud(true);
    return true;
  }

  equipCenser(id: CenserId): void {
    this.sound.unlock();
    if (!this.profile.unlockedCensers.includes(id)) return;
    this.sound.playUiClick();
    this.profile.equippedCenser = id;
    this.saveProfile();
    if (this.phase === 'title') {
      this.runCenserId = id;
      this.stats = derivePlayerStats(
        this.difficulty,
        [],
        this.profile.equippedCenser,
        this.profile.activeVows,
        this.profile.upgrades
      );
      this.player = this.createPlayer(this.stats);
    }
    this.emitHud(true);
  }

  purchaseUpgrade(id: SanctuaryUpgradeId): boolean {
    this.sound.unlock();
    const currentRank = getUpgradeRank(this.profile.upgrades, id);
    const cost = getNextUpgradeCost(id, currentRank);
    if (cost === null || this.profile.cinders < cost) return false;
    this.profile.cinders -= cost;
    this.profile.upgrades = {
      ...this.profile.upgrades,
      [id]: currentRank + 1,
    };
    this.saveProfile();
    this.sound.playForgeUpgrade();
    this.stats = derivePlayerStats(
      this.difficulty,
      this.phase === 'title' ? [] : this.relics,
      this.phase === 'title' ? this.profile.equippedCenser : this.runCenserId,
      this.phase === 'title' ? this.profile.activeVows : this.runVows,
      this.profile.upgrades
    );
    if (this.phase === 'title') {
      this.player = this.createPlayer(this.stats);
    } else {
      this.player.parryRadius = this.stats.parryRadius;
    }
    this.emitHud(true);
    return true;
  }

  toggleVow(id: VowId): void {
    this.sound.unlock();
    this.sound.playUiClick();
    if (this.profile.activeVows.includes(id)) {
      this.profile.activeVows = this.profile.activeVows.filter((v) => v !== id);
    } else {
      this.profile.activeVows = [...this.profile.activeVows, id];
    }
    this.saveProfile();
    if (this.phase === 'title') {
      this.runVows = [...this.profile.activeVows];
      this.stats = derivePlayerStats(
        this.difficulty,
        [],
        this.profile.equippedCenser,
        this.profile.activeVows,
        this.profile.upgrades
      );
      this.player = this.createPlayer(this.stats);
    }
    this.emitHud(true);
  }

  clearVows(): void {
    if (this.profile.activeVows.length === 0) return;
    this.sound.unlock();
    this.sound.playUiClick();
    this.profile.activeVows = [];
    this.saveProfile();
    if (this.phase === 'title') {
      this.runVows = [];
      this.stats = derivePlayerStats(
        this.difficulty,
        [],
        this.profile.equippedCenser,
        this.profile.activeVows,
        this.profile.upgrades
      );
      this.player = this.createPlayer(this.stats);
    }
    this.emitHud(true);
  }

  toggleReducedShake(): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.reducedShake = !this.reducedShake;
    this.saveReducedShake(this.reducedShake);
    this.emitHud(true);
  }

  startRun(difficulty?: DifficultyId, unlockAudio = true, endless = false): void {
    if (difficulty && difficulty !== this.difficulty) {
      this.difficulty = difficulty;
      this.renderer.setDifficulty(difficulty, true);
    } else if (difficulty) {
      this.difficulty = difficulty;
    }
    if (unlockAudio) {
      this.sound.unlock();
      this.sound.playWaveClear();
    }

    this.rng = createSeededRandom((Date.now() ^ 0x9e3779b9) >>> 0);
    this.endless = endless;
    this.score = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.wave = 1;
    this.enemiesDefeated = 0;
    this.elitesDefeated = 0;
    this.parriesLanded = 0;
    this.damageTaken = 0;
    this.runElapsed = 0;
    this.hitstop = 0;
    this.trauma = 0;
    this.damagePulse = 0;
    this.defeatDelay = 0;
    this.bossTension = 0;
    this.bossLanded = false;
    this.bossEvolveSwapped = false;
    this.relics = [];
    this.draftChoices = [];
    this.endRun = null;
    this.cinderDrops = [];
    this.cindersCollectedMidRun = 0;
    this.cinderChimeStep = 0;

    this.runCenserId = this.profile.equippedCenser;
    this.runVows = [...this.profile.activeVows];
    this.stats = derivePlayerStats(
      this.difficulty,
      this.relics,
      this.runCenserId,
      this.runVows,
      this.profile.upgrades
    );
    this.player = this.createPlayer(this.stats);
    this.openGates = [];
    this.roomTransitionTimer = 0;
    this.roomTransitionTarget = null;
    this.roomTransitionSwapped = false;
    this.clearHeldInputs();
    this.phase = 'playing';
    this.setBodyState('playing');

    const params = new URLSearchParams(window.location.search);
    const requestedRoom = params.get('room') as RoomId | null;
    const validRooms: RoomId[] = ['courtyard', 'cloister', 'belfries', 'kiln', 'shrine', 'sanctum'];
    const initialRoom: RoomId =
      requestedRoom && validRooms.includes(requestedRoom) ? requestedRoom : 'courtyard';
    const initialRoomNum =
      initialRoom === 'courtyard'
        ? 1
        : initialRoom === 'cloister' || initialRoom === 'belfries'
          ? 2
          : initialRoom === 'kiln' || initialRoom === 'shrine'
            ? 3
            : 4;
    this.enterRoom(initialRoom, initialRoomNum, true);
    this.emitHud(true);
  }

  continueEndless(): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.endless = true;
    this.endRun = null;
    this.phase = 'playing';
    this.setBodyState('playing');
    this.clearHeldInputs();
    this.openDraft();
  }

  togglePause(): void {
    if (this.phase === 'playing') {
      this.sound.playUiClick();
      this.phase = 'paused';
      this.setBodyState('paused');
      this.clearHeldInputs();
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.sound.playUiClick();
      this.phase = 'playing';
      this.setBodyState('playing');
      this.clearHeldInputs();
      this.emitHud(true);
    }
  }

  returnToTitle(): void {
    this.sound.playUiClick();
    this.phase = 'title';
    this.setBodyState('title');
    this.clearHeldInputs();
    this.endRun = null;
    this.bossTension = 0;
    this.bossLanded = false;
    this.bossEvolveSwapped = false;
    this.waveBanner = '';
    this.waveBannerSubtitle = '';
    this.waveBannerTimer = 0;
    this.enemies = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.slashCuts = [];
    this.decals = [];
    this.callouts = [];
    this.cinderDrops = [];
    this.cindersCollectedMidRun = 0;
    this.cinderChimeStep = 0;
    this.pillars = createInitialPillars();
    this.braziers = createInitialBraziers();
    this.roomId = 'courtyard';
    this.roomNumber = 1;
    this.endless = false;
    this.openGates = [];
    this.roomTransitionTimer = 0;
    this.roomTransitionTarget = null;
    this.shrineUsed = false;
    this.kilnTelegraph = 0;
    this.kilnAuraActive = false;
    this.renderer.setRoom('courtyard');
    this.runCenserId = this.profile.equippedCenser;
    this.runVows = [...this.profile.activeVows];
    this.stats = derivePlayerStats(
      this.difficulty,
      [],
      this.runCenserId,
      this.runVows,
      this.profile.upgrades
    );
    this.player = this.createPlayer(this.stats);
    this.emitHud(true);
  }

  toggleMute(): void {
    this.sound.unlock();
    const muted = this.sound.toggleMute();
    this.saveMuted(muted);
    this.emitHud(true);
  }

  chooseRelic(id: RelicId): void {
    if (this.phase !== 'draft') return;
    this.sound.unlock();
    const completed = findCompletedResonance(this.relics, id);
    if (completed) {
      this.sound.playResonanceChord();
    } else {
      this.sound.playBell(587.33, 0.22, 1.1);
    }
    this.relics.push(id);
    const prevMax = this.player.maxHp;
    this.stats = derivePlayerStats(
      this.difficulty,
      this.relics,
      this.runCenserId,
      this.runVows,
      this.profile.upgrades
    );
    this.player.maxHp = this.stats.maxHp;
    this.player.parryRadius = this.stats.parryRadius;
    if (completed?.id === 'iron_bastion') {
      this.player.bastionWardReady = true;
    }

    if (id === 'hearth_mender') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
      this.player.ghostHp = Math.max(this.player.ghostHp, this.player.hp);
    } else if (this.player.maxHp > prevMax) {
      this.player.hp += this.player.maxHp - prevMax;
    }

    if (completed) {
      this.shockwaves.push({
        x: this.player.x,
        y: this.player.y,
        radius: 22,
        maxRadius: 210,
        alpha: 0.95,
        color: completed.accentHex,
        lineWidth: 5,
      });
      this.addCallout(
        this.player.x,
        this.player.y - 44,
        `Resonance · ${completed.name}`,
        completed.accentHex,
        1.2
      );
    }

    // Relight one unlit brazier slightly on every room transition if all dark
    if (countLitBraziers(this.braziers) === 0 && this.braziers.length > 0) {
      this.igniteBrazier(this.braziers[0], true);
    }

    this.draftChoices = [];
    this.phase = 'playing';
    this.setBodyState('playing');
    this.clearHeldInputs();

    // After claiming a blessing in the Shrine or post-victory Endless draft, open the next gate!
    if (this.roomId === 'shrine' || this.endless) {
      this.openGates = buildGateChoices(this.roomNumber, this.endless);
      this.waveBanner = 'Gate Unsealed';
      this.waveBannerSubtitle =
        this.openGates.length === 1
          ? `Enter the ${this.openGates[0].label}`
          : 'Step through a torii gate to proceed';
      this.waveBannerTone = 'wave';
      this.waveBannerTimer = 3.2;
      this.emitHud(true);
      return;
    }

    this.beginWave(this.wave + 1);
    this.emitHud(true);
  }

  setTouchMove(x: number, y: number): void {
    const len = Math.hypot(x, y);
    if (len > 1) {
      this.touchMove.moveX = x / len;
      this.touchMove.moveY = y / len;
    } else {
      this.touchMove.moveX = x;
      this.touchMove.moveY = y;
    }
    if (len > 0.05) {
      this.mouseActive = false;
    }
  }

  triggerTouchAction(action: 'attack' | 'dash' | 'parry' | 'interact'): void {
    this.sound.unlock();
    this.mouseActive = false;
    if (this.phase !== 'playing') return;
    if (action === 'attack') this.player.attackBuffer = 0.16;
    if (action === 'dash') this.player.dashBuffer = 0.14;
    if (action === 'parry') this.player.parryBuffer = 0.14;
    if (action === 'interact') this.triggerShrineInteract();
  }

  private isShrineInRange(): boolean {
    if (this.roomId !== 'shrine' || this.shrineUsed || this.phase !== 'playing') return false;
    return isWithinInteractRange(
      this.player.x,
      this.player.y,
      SHRINE_ALTAR.x,
      SHRINE_ALTAR.y,
      SHRINE_ALTAR.interactRadius
    );
  }

  private triggerShrineInteract(): boolean {
    if (!this.isShrineInRange()) return false;
    this.shrineUsed = true;
    this.sound.playWaveClear();
    if (this.player.hp < this.player.maxHp) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
      this.addCallout(this.player.x, this.player.y - 36, '+2 Seals', PALETTE.ivory, 1.15);
    } else {
      this.score += 250;
      this.cindersCollectedMidRun += 8;
      this.profile.cinders += 8;
      this.saveProfile();
      this.addCallout(this.player.x, this.player.y - 36, 'Full Seals · +8 Cinders', '#FFE291', 1.15);
    }
    this.shockwaves.push({
      x: SHRINE_ALTAR.x,
      y: SHRINE_ALTAR.y,
      radius: 24,
      maxRadius: 195,
      alpha: 0.9,
      color: PALETTE.brassBright,
      lineWidth: 4,
    });
    this.openDraft();
    return true;
  }

  setLandscapeRotated(rotated: boolean): void {
    this.landscapeRotated = rotated;
    this.handleResize();
  }

  destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  // ---- Input & Resize ----

  private resetGamepadInput(): void {
    this.gamepadMoveX = 0;
    this.gamepadMoveY = 0;
    this.gamepadAimX = 0;
    this.gamepadAimY = 0;
    this.gamepadAimActive = false;
    this.gamepadAttackDown = false;
    this.gamepadPrevButtons = {
      attack: false,
      dash: false,
      parry: false,
      interact: false,
      pause: false,
      confirm: false,
      cancel: false,
    };
  }

  private clearHeldInputs(): void {
    this.keys.clear();
    this.mouseDownLeft = false;
    this.touchMove.moveX = 0;
    this.touchMove.moveY = 0;
    this.gamepadMoveX = 0;
    this.gamepadMoveY = 0;
    this.gamepadAimActive = false;
    this.gamepadAttackDown = false;
  }

  private readRawGamepads(): (Gamepad | null)[] | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    try {
      return Array.from(navigator.getGamepads());
    } catch {
      return null;
    }
  }

  private setGamepadConnected(connected: boolean): void {
    if (this.gamepadConnected === connected) return;
    this.gamepadConnected = connected;
    if (connected) {
      this.touchMove.moveX = 0;
      this.touchMove.moveY = 0;
      this.mouseActive = false;
      this.mouseDownLeft = false;
    } else {
      this.resetGamepadInput();
    }
    this.emitHud(true);
  }

  private handleGamepadConnected = (): void => {
    this.setGamepadConnected(true);
  };

  private handleGamepadDisconnected = (): void => {
    const active = findConnectedGamepad(this.readRawGamepads());
    this.setGamepadConnected(Boolean(active));
  };

  private pollGamepad(): void {
    const rawPad = findConnectedGamepad(this.readRawGamepads());
    if (!rawPad) {
      if (this.gamepadConnected) {
        this.setGamepadConnected(false);
      }
      return;
    }

    if (!this.gamepadConnected) {
      this.setGamepadConnected(true);
    }

    const parsed = parseGamepadInput(rawPad, this.gamepadPrevButtons);
    this.gamepadPrevButtons = parsed.buttons;
    this.gamepadMoveX = parsed.moveX;
    this.gamepadMoveY = parsed.moveY;
    this.gamepadAimX = parsed.aimX;
    this.gamepadAimY = parsed.aimY;
    this.gamepadAimActive = parsed.aimActive;
    this.gamepadAttackDown = parsed.buttons.attack;

    const hasStickOrBtn =
      Math.abs(parsed.moveX) > 0.05 ||
      Math.abs(parsed.moveY) > 0.05 ||
      parsed.aimActive ||
      parsed.buttons.attack ||
      parsed.buttons.dash ||
      parsed.buttons.parry ||
      parsed.buttons.interact ||
      parsed.buttons.pause;
    if (hasStickOrBtn) {
      this.mouseActive = false;
      this.touchMove.moveX = 0;
      this.touchMove.moveY = 0;
    }

    const overlayModalOpen =
      typeof document !== 'undefined' &&
      Boolean(document.querySelector('[data-testid="settings-modal"], [data-testid="sanctuary-modal"]'));
    if (this.phase === 'title') {
      if (!overlayModalOpen && (parsed.justPressed.pause || parsed.justPressed.confirm)) {
        this.sound.unlock();
        this.startRun(this.difficulty, true, false);
      }
      return;
    }

    if (this.phase === 'gameover' || this.phase === 'victory') {
      if (!overlayModalOpen && (parsed.justPressed.pause || parsed.justPressed.confirm)) {
        this.sound.unlock();
        this.startRun(this.difficulty, true, this.endless);
      }
      return;
    }

    if (this.phase === 'paused') {
      if (!overlayModalOpen && (parsed.justPressed.pause || parsed.justPressed.cancel)) {
        this.togglePause();
      }
      return;
    }

    if (this.phase === 'playing') {
      if (parsed.justPressed.pause) {
        this.togglePause();
        return;
      }
      if (parsed.justPressed.interact && this.isShrineInRange()) {
        this.sound.unlock();
        this.triggerShrineInteract();
        return;
      }
      if (parsed.justPressed.attack) {
        this.sound.unlock();
        this.player.attackBuffer = 0.16;
      }
      if (parsed.justPressed.dash) {
        this.sound.unlock();
        this.player.dashBuffer = 0.14;
      }
      if (parsed.justPressed.parry) {
        this.sound.unlock();
        this.player.parryBuffer = 0.14;
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('gamepadconnected', this.handleGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);

    if (findConnectedGamepad(this.readRawGamepads())) {
      this.gamepadConnected = true;
    }

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(h * this.dpr));

    // Fit full courtyard cleanly inside viewport with cover-safe aspect matching
    const scaleX = w / WORLD_W;
    const scaleY = h / WORLD_H;
    this.viewScale = Math.min(scaleX, scaleY);
    this.viewOffsetX = (w - WORLD_W * this.viewScale) * 0.5;
    this.viewOffsetY = (h - WORLD_H * this.viewScale) * 0.5;
  };

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const local = mapScreenPointToLocal(clientX, clientY, rect, this.landscapeRotated);
    const lx = local.x - this.viewOffsetX;
    const ly = local.y - this.viewOffsetY;
    return {
      x: lx / this.viewScale + this.cameraX,
      y: ly / this.viewScale + this.cameraY,
    };
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    const pt = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = pt.x;
    this.mouseWorldY = pt.y;
    this.mouseActive = true;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (e.pointerType === 'touch') return;
    const pt = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = pt.x;
    this.mouseWorldY = pt.y;
    this.mouseActive = true;

    if (this.phase !== 'playing') return;
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.player.attackBuffer = 0.16;
    } else if (e.button === 2) {
      this.player.parryBuffer = 0.14;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.button === 0) this.mouseDownLeft = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleBlur = (): void => {
    this.clearHeldInputs();
  };

  private handleVisibility = (): void => {
    if (document.hidden) this.clearHeldInputs();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    const wasDown = this.keys.has(code);
    this.keys.add(code);

    if (wasDown) return;

    this.sound.unlock();

    // Global utility keys
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    // Block keyboard shortcuts when Armory or Settings overlay dialogs are open
    if (document.querySelector('[data-testid="sanctuary-modal"], [data-testid="settings-modal"]')) {
      return;
    }

    if (this.phase === 'title') {
      if (document.querySelector('[role="dialog"]')) return;
      if (code === 'Enter' || code === 'Space') {
        this.startRun(this.difficulty);
      }
      return;
    }

    if (this.phase === 'draft') {
      if (code === 'Digit1' && this.draftChoices[0]) this.chooseRelic(this.draftChoices[0].id);
      if (code === 'Digit2' && this.draftChoices[1]) this.chooseRelic(this.draftChoices[1].id);
      if (code === 'Digit3' && this.draftChoices[2]) this.chooseRelic(this.draftChoices[2].id);
      return;
    }

    if (this.phase === 'gameover' || this.phase === 'victory') {
      if (code === 'Enter' || code === 'Space' || code === 'KeyR') {
        this.startRun(this.difficulty);
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      this.togglePause();
      return;
    }

    if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
      this.startRun(this.difficulty);
      return;
    }

    if (this.phase !== 'playing') return;

    // Edge-triggered one-shot combat buffers
    if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
      this.player.dashBuffer = 0.14;
    } else if (code === 'KeyJ' || code === 'KeyZ') {
      this.mouseActive = false;
      this.player.attackBuffer = 0.16;
    } else if (code === 'KeyF') {
      this.sound.unlock();
      this.triggerShrineInteract();
    } else if (code === 'KeyE' || code === 'KeyK' || code === 'KeyX' || code === 'KeyQ') {
      this.player.parryBuffer = 0.14;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  // ---- Main Fixed-Clamped Loop ----

  private loop = (now: number): void => {
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.time += dt;
    this.pollGamepad();

    if (this.phase === 'title') {
      this.updateTitleAmbient(dt);
    } else if (this.phase === 'playing') {
      this.sound.tickAmbient(dt, true, this.bossTension);
      // Real-dt visual feedback continues ticking even during hitstop freeze
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
      this.damagePulse = Math.max(0, this.damagePulse - dt * 2.4);
      this.updateLeaves(dt);
      this.particles.update(dt);
      this.updateCallouts(dt);

      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - dt);
      } else {
        this.updatePlaying(dt);
      }
    } else {
      // Subtle ambient leaf sway on pause / draft / gameover screens
      this.trauma = Math.max(0, this.trauma - dt * 2.5);
      this.updateLeaves(dt * 0.35);
      this.particles.update(dt * 0.45);
    }

    this.renderFrame();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateTitleAmbient(dt: number): void {
    // Gentle atmospheric camera pan across the dusk courtyard
    this.cameraX = Math.sin(this.time * 0.28) * 20;
    this.cameraY = Math.cos(this.time * 0.22) * 11;

    // Gentle idling keeper breathing & scarf drift
    this.player.aimAngle = Math.sin(this.time * 0.6) * 0.35 - 0.12;
    this.player.gaitPhase += dt * 1.1;
    this.updateScarf(dt, 42, 8);
    this.updateLeaves(dt);

    // Emit warm ambient embers from the lit title braziers
    for (const b of this.braziers) {
      if (b.lit && Math.random() < dt * 7) {
        this.particles.emit(
          b.x + (Math.random() - 0.5) * 14,
          b.y - 12,
          (Math.random() - 0.5) * 18,
          -34 - Math.random() * 26,
          2.6 + Math.random() * 2.5,
          0.4,
          0.7 + Math.random() * 0.5,
          Math.random() < 0.5 ? PALETTE.brassBright : PALETTE.amberGlow,
          PARTICLE_KIND_EMBER,
          1.2,
          -20
        );
      }
    }
    this.particles.update(dt);
  }

  private enterRoom(roomId: RoomId, roomNumber: number, showBanner = true): void {
    const def = ROOM_CATALOG[roomId];
    this.roomId = roomId;
    this.roomNumber = roomNumber;
    this.openGates = [];
    this.shrineUsed = false;
    this.kilnTimer = 4.2;
    this.kilnTelegraph = 0;
    this.kilnAuraActive = false;

    this.enemies = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.slashCuts = [];
    this.decals = [];
    this.callouts = [];
    this.cinderDrops = [];
    this.pendingSpawns = [];
    this.particles.clear();

    this.pillars = createRoomPillars(roomId);
    this.braziers = createRoomBraziers(roomId);
    this.renderer.setRoom(roomId);

    this.player.x = def.spawnX;
    this.player.y = def.spawnY;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.player.invulnTimer = 0.8;
    this.player.bastionWardReady = this.stats.ironBastion;
    this.player.aimAngle = roomId === 'cloister' ? 0 : -Math.PI * 0.5;
    this.player.scarf = Array.from({ length: 6 }, (_, i) => ({
      x: def.spawnX - Math.cos(this.player.aimAngle) * i * 7,
      y: def.spawnY - Math.sin(this.player.aimAngle) * i * 7,
    }));

    this.bossTension = roomId === 'sanctum' ? 0.55 : 0;
    this.bossLanded = false;
    this.bossEvolveSwapped = false;

    if (def.kind === 'shrine') {
      this.wave = roomNumber;
      this.waveBanner = def.name;
      this.waveBannerSubtitle = def.subtitle;
      this.waveBannerTone = 'wave';
      this.waveBannerTimer = 3.2;
      this.emitHud(true);
      return;
    }

    const waveNum = getRoomWaveNumber(roomId, roomNumber);
    this.beginWave(waveNum, def.kind === 'boss');
    if (showBanner) {
      this.waveBanner =
        def.kind === 'boss'
          ? roomNumber > TOTAL_ROOMS
            ? `Endless Sanctum · Room ${roomNumber}`
            : def.name
          : def.name;
      this.waveBannerSubtitle = def.subtitle;
      this.waveBannerTone = def.kind === 'boss' ? 'boss' : 'wave';
      this.waveBannerTimer = 3.0;
    }
    this.emitHud(true);
  }

  private startRoomTransition(targetRoom: RoomId): void {
    if (this.roomTransitionTimer > 0) return;
    this.collectAllCinders();
    this.sound.playBell(392, 0.24, 1.35);
    this.roomTransitionTimer = this.roomTransitionDuration;
    this.roomTransitionTarget = targetRoom;
    this.roomTransitionSwapped = false;
    this.clearHeldInputs();
  }

  private ringGreatBell(bell: Pillar): void {
    if (bell.kind !== 'bell' || (bell.bellCooldown ?? 0) > 0) return;
    bell.bellCooldown = 3.2;
    bell.bellSwing = 1.0;
    bell.hitFlash = 1.0;
    this.sound.playBell(220, 0.34, 2.1);
    this.trauma = Math.min(1, this.trauma + 0.34);
    this.hitstop = Math.max(this.hitstop, 0.055);
    this.scatterLeaves(bell.x, bell.y, 260, 320);

    const blastR = 275;
    this.shockwaves.push({
      x: bell.x,
      y: bell.y,
      radius: 26,
      maxRadius: blastR,
      alpha: 0.95,
      color: PALETTE.brassBright,
      lineWidth: 6,
    });
    this.shockwaves.push({
      x: bell.x,
      y: bell.y,
      radius: 16,
      maxRadius: blastR * 0.72,
      alpha: 0.75,
      color: PALETTE.ivory,
      lineWidth: 3,
    });
    this.addCallout(bell.x, bell.y - 54, 'Resonance!', PALETTE.brassBright, 1.15);

    // Relight nearby braziers with the golden bell wave
    for (const b of this.braziers) {
      if (dist(bell.x, bell.y, b.x, b.y) <= 360) {
        if (!b.lit || b.fuel < 85) {
          this.igniteBrazier(b, true);
        }
      }
    }

    // Stun, damage, and knock back enemies in the golden ring
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      if (dist(bell.x, bell.y, e.x, e.y) <= blastR + e.radius) {
        this.damageEnemy(e, 28, bell.x, bell.y, true, false);
        if (e.hp > 0) {
          e.state = 'stunned';
          e.stateTimer = e.kind === 'warden' ? 0.65 : 1.45;
          e.hasToken = false;
        }
      }
    }
  }

  private beginWave(waveNum: number, isBossRoom = false): void {
    this.wave = waveNum;
    const plan = buildWavePlan(waveNum, this.difficulty, isBossRoom);
    this.pendingSpawns = plan.entries;
    this.attackTokenCap = plan.attackTokenCap;
    this.waveSpawnTimer = 0;
    this.waveBanner = plan.isBoss
      ? waveNum === TOTAL_WAVES
        ? 'The Eclipse Warden'
        : `Endless Warden · Wave ${waveNum}`
      : `Wave ${waveNum}`;
    this.waveBannerSubtitle = plan.isBoss
      ? waveNum === TOTAL_WAVES
        ? 'Lord of the Darkened Bell'
        : 'Awakened Courtyard Trial'
      : waveNum === 1
        ? 'The Courtyard Stirs'
        : waveNum === 2
          ? 'Embers Gather'
          : 'Endless Vigil';
    this.waveBannerTone = plan.isBoss ? 'boss' : 'wave';
    this.waveBannerTimer = 2.8;
  }

  private openDraft(): void {
    this.draftChoices = pickDraftRelics(this.relics, this.rng);
    this.phase = 'draft';
    this.setBodyState('draft');
    this.clearHeldInputs();
    this.emitHud(true);
  }

  private updatePlaying(dt: number): void {
    if (this.defeatDelay > 0) {
      this.defeatDelay -= dt;
      this.updateShockwaves(dt);
      this.updateDecals(dt);
      if (this.defeatDelay <= 0) {
        this.finalizeRun('gameover');
      }
      return;
    }

    // Handle smooth doorway fade transition between rooms
    if (this.roomTransitionTimer > 0) {
      this.roomTransitionTimer = Math.max(0, this.roomTransitionTimer - dt);
      if (
        !this.roomTransitionSwapped &&
        this.roomTransitionTimer <= this.roomTransitionDuration * 0.5 &&
        this.roomTransitionTarget
      ) {
        this.roomTransitionSwapped = true;
        this.enterRoom(this.roomTransitionTarget, this.roomNumber + 1, true);
      }
      if (this.roomTransitionTimer <= 0) {
        this.roomTransitionTarget = null;
      }
      return;
    }

    this.runElapsed += dt;

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) {
        this.waveBanner = '';
        this.waveBannerSubtitle = '';
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Smooth boss atmosphere tension ramp (dread builds in Eclipse Sanctum!)
    const activeBoss = this.enemies.find((e) => e.kind === 'warden' && e.state !== 'ko') ?? null;
    const isBossPending = this.roomId === 'sanctum' && this.pendingSpawns.some((s) => s.kind === 'warden');
    const tensionTarget = activeBoss
      ? activeBoss.bossPhase === 2 || activeBoss.state === 'evolve'
        ? 1.0
        : 0.85
      : isBossPending
        ? 0.58
        : 0;
    this.bossTension = damp(this.bossTension, tensionTarget, tensionTarget > this.bossTension ? 1.8 : 1.1, dt);

    // Subtle camera follow bias keeping center clear (frames the Eclipse Warden during arrival!)
    let targetCamX = clamp((this.player.x - ARENA_CX) * 0.08, -28, 28);
    let targetCamY = clamp((this.player.y - ARENA_CY) * 0.08, -18, 18);
    if (activeBoss && activeBoss.state === 'spawn') {
      targetCamX = (activeBoss.x - ARENA_CX) * 0.22;
      targetCamY = clamp((activeBoss.y - ARENA_CY) * 0.22 - 14, -46, 16);
    }
    this.cameraX = damp(this.cameraX, targetCamX, activeBoss?.state === 'spawn' ? 4.2 : 5, dt);
    this.cameraY = damp(this.cameraY, targetCamY, activeBoss?.state === 'spawn' ? 4.2 : 5, dt);

    // 1. Spawn scheduled enemies
    this.waveSpawnTimer += dt;
    while (this.pendingSpawns.length > 0 && this.pendingSpawns[0].delay <= this.waveSpawnTimer) {
      const entry = this.pendingSpawns.shift()!;
      this.spawnEnemy(entry.kind);
    }

    // 2. Update braziers (slow fuel burn & ambient embers; keep Shrine burning warmly)
    if (this.roomId !== 'shrine') {
      this.updateBraziers(dt);
    }

    // 3. Update pillar hit flash & resonant bell animations
    for (const p of this.pillars) {
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 6);
      if (p.kind === 'bell') {
        if ((p.bellCooldown ?? 0) > 0) p.bellCooldown = Math.max(0, (p.bellCooldown ?? 0) - dt);
        if ((p.bellSwing ?? 0) > 0) p.bellSwing = Math.max(0, (p.bellSwing ?? 0) - dt * 0.9);
      }
    }

    // 3b. Incense Kiln ember aura & periodic telegraphed ring eruption
    if (this.roomId === 'kiln' && this.openGates.length === 0) {
      this.kilnAuraActive = isInKilnAura(this.player.x, this.player.y);
      if (this.kilnTelegraph > 0) {
        this.kilnTelegraph = Math.max(0, this.kilnTelegraph - dt);
        if (this.kilnTelegraph <= 0) {
          this.kilnTimer = 5.4;
          this.sound.playBrazierIgnite();
          this.trauma = Math.min(1, this.trauma + 0.28);
          this.shockwaves.push({
            x: KILN_PIT.x,
            y: KILN_PIT.y,
            radius: KILN_PIT.eruptMinRadius,
            maxRadius: KILN_PIT.eruptMaxRadius,
            alpha: 0.95,
            color: PALETTE.cinnabarBright,
            lineWidth: 10,
          });
          this.particles.burst(KILN_PIT.x, KILN_PIT.y, 22, 110, 230, PALETTE.brassBright, PALETTE.cinnabarBright, 4, 8, 0.3, 0.65, PARTICLE_KIND_EMBER);

          const pd = dist(this.player.x, this.player.y, KILN_PIT.x, KILN_PIT.y);
          if (
            this.player.dashTimer <= 0 &&
            this.player.invulnTimer <= 0 &&
            pd >= KILN_PIT.eruptMinRadius - 8 &&
            pd <= KILN_PIT.eruptMaxRadius
          ) {
            this.hurtPlayer(1, KILN_PIT.x, KILN_PIT.y);
          }

          for (const e of this.enemies) {
            if (e.state === 'ko') continue;
            const ed = dist(e.x, e.y, KILN_PIT.x, KILN_PIT.y);
            if (ed >= KILN_PIT.eruptMinRadius - 20 && ed <= KILN_PIT.eruptMaxRadius + e.radius) {
              this.damageEnemy(e, 34, KILN_PIT.x, KILN_PIT.y, true, false);
            }
          }
        }
      } else {
        this.kilnTimer -= dt;
        if (this.kilnTimer <= 0) {
          this.kilnTelegraph = 1.25;
        }
      }
    } else {
      this.kilnAuraActive = false;
      this.kilnTelegraph = 0;
    }

    // 4. Update player movement, dash, parry, and censer swing
    this.updatePlayer(dt);

    // Subtle ember motes when bathed in Incense Kiln heat aura
    if (this.kilnAuraActive && Math.random() < dt * 16) {
      this.particles.emit(
        this.player.x + (Math.random() - 0.5) * 26,
        this.player.y + (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 22,
        -40 - Math.random() * 28,
        2.0 + Math.random() * 1.8,
        0.35,
        0.48,
        Math.random() < 0.5 ? '#FFE291' : PALETTE.cinnabarBright,
        PARTICLE_KIND_EMBER,
        1.1,
        -18
      );
    }

    // 4b. Relic Shrine interaction is triggered manually via Interact (F / Touch Interact / Gamepad X)

    // 5. Update enemies & crowd token allocation
    this.updateEnemies(dt);

    // 6. Update projectiles & collisions
    this.updateProjectiles(dt);

    // 6b. Update magnetic Cinder drops
    this.updateCinderDrops(dt);

    // 7. Update shockwaves, blade cut marks, and surface decals
    this.updateShockwaves(dt);
    this.updateSlashCuts(dt);
    this.updateDecals(dt);

    // 8. Check room clear -> open two carved torii gates (or trigger victory in Eclipse Sanctum!)
    if (this.roomId !== 'shrine' && this.openGates.length === 0) {
      const livingEnemies = this.enemies.filter((e) => e.state !== 'ko').length;
      if (isWaveCleared(this.pendingSpawns.length, livingEnemies)) {
        this.collectAllCinders();
        if (this.roomId === 'sanctum' && !this.endless) {
          this.finalizeRun('victory');
        } else if (this.roomId === 'sanctum' && this.endless) {
          this.sound.playWaveClear();
          const lit = countLitBraziers(this.braziers);
          if (lit > 0) {
            this.score += lit * 100;
            this.addCallout(ARENA_CX, ARENA_CY - 48, `Warmth +${lit * 100}`, PALETTE.brassBright, 1.15);
          }
          if (this.player.hp < this.player.maxHp) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
            this.addCallout(this.player.x, this.player.y - 36, '+1 Seal', PALETTE.ivory, 1.0);
          }
          this.openDraft();
        } else {
          this.sound.playWaveClear();
          const lit = countLitBraziers(this.braziers);
          if (lit > 0) {
            this.score += lit * 75;
            this.addCallout(ARENA_CX, ARENA_CY - 48, `Warmth +${lit * 75}`, PALETTE.brassBright, 1.15);
          }
          if (this.roomNumber % 2 === 0 && this.player.hp < this.player.maxHp) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
            this.addCallout(this.player.x, this.player.y - 36, '+1 Seal', PALETTE.ivory, 1.0);
          }
          this.openGates = buildGateChoices(this.roomNumber, this.endless);
          this.waveBanner = 'Room Cleared';
          this.waveBannerSubtitle =
            this.openGates.length === 1
              ? `Enter ${this.openGates[0].label}`
              : 'Walk through a torii gate to proceed';
          this.waveBannerTone = 'wave';
          this.waveBannerTimer = 4.2;
          this.emitHud(true);
        }
      }
    }

    // 9. Check open torii gate threshold entry
    if (this.openGates.length > 0) {
      const hitGate = findTriggeredGate(this.player.x, this.player.y, this.openGates);
      if (hitGate) {
        this.startRoomTransition(hitGate.targetRoom);
      }
    }
  }

  private finalizeRun(outcome: 'victory' | 'gameover'): void {
    const isNewBest = this.score > this.bestScore;
    if (isNewBest) {
      this.bestScore = this.score;
      this.saveBestScore(this.bestScore);
    }
    const boss = this.enemies.find((e) => e.kind === 'warden');
    const bossPct = boss && boss.hp > 0 ? Math.round((boss.hp / boss.maxHp) * 100) : 0;
    const rank = computeRunGrade({
      outcome,
      waveReached: this.wave,
      damageTaken: this.damageTaken,
      parriesLanded: this.parriesLanded,
      score: this.score,
    });

    const roomsCleared =
      outcome === 'victory' ? this.roomNumber : Math.max(0, this.roomNumber - 1);
    const completionCinders = computeRunCinders({
      outcome,
      enemiesDefeated: this.enemiesDefeated,
      elitesDefeated: this.elitesDefeated,
      parriesLanded: this.parriesLanded,
      roomsCleared,
      difficulty: this.difficulty,
      vows: this.runVows,
      cinderGainMult: this.stats.cinderGainMult,
    });

    this.profile.cinders += completionCinders;
    const cindersEarned = completionCinders + this.cindersCollectedMidRun;
    this.profile.stats.totalRuns += 1;
    if (outcome === 'victory') {
      this.profile.stats.victories += 1;
    }
    this.profile.stats.totalParries += this.parriesLanded;
    if (this.endless) {
      this.profile.stats.bestEndlessRoom = Math.max(
        this.profile.stats.bestEndlessRoom,
        this.roomNumber
      );
    }
    this.saveProfile();

    this.endRun = {
      outcome,
      rank,
      score: this.score,
      bestScore: this.bestScore,
      isNewBest,
      waveReached: this.wave,
      totalWaves: TOTAL_WAVES,
      enemiesDefeated: this.enemiesDefeated,
      parriesLanded: this.parriesLanded,
      maxCombo: this.maxCombo,
      elapsedSeconds: Math.round(this.runElapsed),
      damageTaken: this.damageTaken,
      bossHpPctRemaining: bossPct,
      difficulty: this.difficulty,
      endlessWave: this.wave,
      cindersEarned,
      totalCinders: this.profile.cinders,
      censerId: this.runCenserId,
      activeVows: [...this.runVows],
      resonances: getActiveResonances(this.relics),
    };

    if (outcome === 'victory') {
      this.sound.playVictory();
      this.phase = 'victory';
      this.setBodyState('victory');
    } else {
      this.sound.playDefeat();
      this.phase = 'gameover';
      this.setBodyState('gameover');
    }
    this.clearHeldInputs();
    this.emitHud(true);
  }

  private updateBraziers(dt: number): void {
    for (const b of this.braziers) {
      if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dt * 2.5);
      if (!b.lit) {
        b.snuffProgress = Math.max(0, b.snuffProgress - dt * 1.4);
        continue;
      }
      // Slow organic fuel drain (keeps player rotating around the courtyard)
      const drainRate = 2.0 * this.stats.brazierDrainMult;
      b.fuel = Math.max(0, b.fuel - drainRate * dt);
      if (b.fuel <= 0) {
        b.lit = false;
        b.snuffProgress = 0;
        this.sound.playBrazierSnuff();
        this.particles.burst(b.x, b.y - 8, 12, 24, 72, '#6A7385', '#3A4152', 5, 9, 0.35, 0.7, PARTICLE_KIND_SMOKE);
      } else if (Math.random() < dt * 8) {
        this.particles.emit(
          b.x + (Math.random() - 0.5) * 14,
          b.y - 12,
          (Math.random() - 0.5) * 16,
          -34 - Math.random() * 28,
          2.2 + Math.random() * 2.4,
          0.4,
          0.55 + Math.random() * 0.45,
          Math.random() < 0.55 ? PALETTE.brassBright : PALETTE.cinnabarBright,
          PARTICLE_KIND_EMBER,
          1.4,
          -22
        );
      }
    }
  }

  private igniteBrazier(b: Brazier, free = false): void {
    const wasLit = b.lit;
    b.lit = true;
    b.fuel = 100;
    b.pulse = 1;
    b.snuffProgress = 0;
    if (!wasLit || !free) {
      this.sound.playBrazierIgnite();
      this.particles.burst(b.x, b.y - 10, 22, 65, 195, PALETTE.brassBright, PALETTE.cinnabarBright, 3, 6.5, 0.25, 0.55, PARTICLE_KIND_EMBER);
      const blastR = this.stats.blazingHearth ? 225 : 175;
      const blastDmg = this.stats.blazingHearth ? 48 : 34;
      this.shockwaves.push({
        x: b.x,
        y: b.y,
        radius: 18,
        maxRadius: this.stats.brazierIgniteBlast ? blastR : 95,
        alpha: 0.9,
        color: this.stats.blazingHearth ? '#FF9E68' : PALETTE.brassBright,
        lineWidth: this.stats.brazierIgniteBlast ? 5.5 : 3,
      });
      if (!wasLit) {
        this.addCallout(b.x, b.y - 36, 'Lit!', PALETTE.brassBright, 1.05);
      }

      if (this.stats.brazierIgniteBlast) {
        for (const e of this.enemies) {
          if (e.state === 'ko') continue;
          if (dist(b.x, b.y, e.x, e.y) <= blastR + e.radius) {
            this.damageEnemy(e, blastDmg, b.x, b.y, false, false);
          }
        }
      }
    }
  }

  private getMoveInput(): { x: number; y: number } {
    let x = this.touchMove.moveX + this.gamepadMoveX;
    let y = this.touchMove.moveY + this.gamepadMoveY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    const n = normalizeVec(x, y);
    return n.len > 1 ? { x: n.x, y: n.y } : { x, y };
  }

  private updatePlayer(dt: number): void {
    const p = this.player;

    // Decay timers & buffers
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt * 8);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.parryCooldown = Math.max(0, p.parryCooldown - dt);
    p.parryTimer = Math.max(0, p.parryTimer - dt);
    p.dashBuffer = Math.max(0, p.dashBuffer - dt);
    p.attackBuffer = Math.max(0, p.attackBuffer - dt);
    p.parryBuffer = Math.max(0, p.parryBuffer - dt);
    p.comboResetTimer = Math.max(0, p.comboResetTimer - dt);
    p.graceTimer = Math.max(0, p.graceTimer - dt);
    p.empoweredStrikeTimer = Math.max(0, p.empoweredStrikeTimer - dt);
    p.ghostHp = damp(p.ghostHp, p.hp, 3.2, dt);

    if (p.comboResetTimer <= 0 && !p.swing.active) {
      p.comboStep = 0;
    }

    // Spring squash & stretch back to (1, 1)
    p.squashX = damp(p.squashX, 1, 14, dt);
    p.squashY = damp(p.squashY, 1, 14, dt);

    // Hold-to-chain gentle follow-up attacks for mouse comfort
    const canChainSwing = canCancelSwingIntoCombo(
      p.swing.active,
      p.swing.phase,
      p.swing.timer,
      p.swing.duration,
      p.swing.comboStep
    );
    if ((this.mouseDownLeft || this.gamepadAttackDown) && canChainSwing && p.attackBuffer <= 0) {
      p.attackBuffer = 0.08;
    }

    const move = this.getMoveInput();

    // Update aim angle (twin-stick right stick overrides mouse/movement aim cleanly)
    if (this.gamepadAimActive) {
      p.aimAngle = Math.atan2(this.gamepadAimY, this.gamepadAimX);
    } else if (this.mouseActive) {
      p.aimAngle = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);
    } else if (Math.abs(move.x) > 0.05 || Math.abs(move.y) > 0.05) {
      p.aimAngle = Math.atan2(move.y, move.x);
    }
    p.facingX = Math.cos(p.aimAngle) >= 0 ? 1 : -1;

    // Buffered Parry (Resonance Bell Toll) — immediately cancels active swing for zero-latency defense
    if (p.parryBuffer > 0 && p.parryCooldown <= 0) {
      p.swing.active = false;
      this.executeParry();
      p.parryBuffer = 0;
    }

    // Buffered Dash (Windstep) — immediately cancels active swing for instant evasion
    if (p.dashBuffer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.swing.active = false;
      const dir =
        Math.abs(move.x) > 0.05 || Math.abs(move.y) > 0.05
          ? normalizeVec(move.x, move.y)
          : { x: Math.cos(p.aimAngle), y: Math.sin(p.aimAngle), len: 1 };
      p.dashDirX = dir.x;
      p.dashDirY = dir.y;
      p.dashTimer = 0.16;
      p.dashCooldown = this.stats.dashCooldown;
      p.invulnTimer = Math.max(p.invulnTimer, 0.21);
      p.dashBuffer = 0;
      p.squashX = 1.24;
      p.squashY = 0.8;
      this.sound.playDash(dir.x);
      this.particles.burst(p.x, p.y + 8, 7, 35, 110, PALETTE.ivoryMuted, PALETTE.brassBright, 2.5, 5, 0.16, 0.34, PARTICLE_KIND_SMOKE);
      this.scatterLeaves(p.x, p.y, 130, 180);

      if (this.stats.dashEchoBurst) {
        const gale = this.stats.galeBell;
        const burstR = gale ? 126 : 84;
        const burstDmg = gale ? 18 : 14;
        this.shockwaves.push({
          x: p.x,
          y: p.y,
          radius: 14,
          maxRadius: burstR,
          alpha: 0.78,
          color: gale ? PALETTE.jadeBright : PALETTE.brassBright,
          lineWidth: gale ? 4 : 3,
        });
        let galeHits = 0;
        for (const e of this.enemies) {
          if (e.state === 'ko') continue;
          if (dist(p.x, p.y, e.x, e.y) <= burstR + e.radius) {
            this.damageEnemy(e, burstDmg, p.x, p.y, false, false);
            galeHits += 1;
            if (gale && e.hp > 0 && e.state === 'windup') {
              e.state = 'stunned';
              e.stateTimer = e.kind === 'warden' ? 0.5 : 0.9;
              e.hasToken = false;
              this.addCallout(e.x, e.y - 28, 'Gale Stun', PALETTE.jadeBright, 0.92);
            }
          }
        }
        if (gale) {
          if (galeHits > 0) {
            p.parryCooldown = Math.max(0, p.parryCooldown - 0.28 * galeHits);
          }
          for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
            const proj = this.projectiles[pi];
            if (proj.fromPlayer || proj.kind === 'wave') continue;
            if (dist(p.x, p.y, proj.x, proj.y) <= 88 + proj.radius) {
              if (proj.kind === 'dart') {
                this.deflectProjectile(proj);
              } else {
                this.particles.burst(
                  proj.x,
                  proj.y,
                  8,
                  40,
                  150,
                  PALETTE.jadeBright,
                  '#FFFFFF',
                  2,
                  4.5,
                  0.14,
                  0.28,
                  PARTICLE_KIND_SPARK
                );
                this.projectiles.splice(pi, 1);
              }
            }
          }
        }
      }
    }

    // Buffered Attack (3-hit Censer Combo / Dash-Strike) with early recovery cancel
    if (
      p.attackBuffer > 0 &&
      canCancelSwingIntoCombo(
        p.swing.active,
        p.swing.phase,
        p.swing.timer,
        p.swing.duration,
        p.swing.comboStep
      )
    ) {
      this.executeSwing();
      p.attackBuffer = 0;
    }

    // Velocity integration
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDirX * this.stats.dashSpeed;
      p.vy = p.dashDirY * this.stats.dashSpeed;
      if (Math.random() < 0.85) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          alpha: 0.88,
          angle: Math.atan2(p.dashDirY, p.dashDirX),
        });
      }
    } else {
      const swingMult = p.swing.active && p.swing.phase === 'active' ? 0.72 : 1.0;
      const waterMult = this.roomId === 'cloister' && isInCloisterWater(p.x, p.y) ? 0.92 : 1.0;
      const targetVx = move.x * this.stats.moveSpeed * swingMult * waterMult;
      const targetVy = move.y * this.stats.moveSpeed * swingMult * waterMult;
      p.vx = damp(p.vx, targetVx, 16, dt);
      p.vy = damp(p.vy, targetVy, 16, dt);
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Distance-synced gait bob & quiet dust steps
    const stepSpeed = Math.hypot(p.vx, p.vy);
    p.gaitPhase += stepSpeed * dt * 0.045;
    if (stepSpeed > 90 && p.dashTimer <= 0 && Math.random() < dt * 9) {
      const inWater = this.roomId === 'cloister' && isInCloisterWater(p.x, p.y);
      this.particles.emit(
        p.x + (Math.random() - 0.5) * 10,
        p.y + 10,
        -p.vx * 0.08 + (Math.random() - 0.5) * 14,
        -p.vy * 0.08 + (Math.random() - 0.5) * 14,
        inWater ? 4.2 : 3.2,
        inWater ? 11.0 : 7.0,
        0.26,
        inWater ? 'rgba(136, 212, 200, 0.55)' : 'rgba(199, 189, 169, 0.5)',
        PARTICLE_KIND_SMOKE,
        3.0
      );
    }

    // Resolve pillar, brazier, kiln pit, and shrine altar solid collisions
    for (const pil of this.pillars) {
      const res = resolveCircleOverlap(p.x, p.y, p.radius, pil.x, pil.y, pil.radius);
      if (res.hit) {
        p.x += res.pushX;
        p.y += res.pushY;
      }
    }
    for (const b of this.braziers) {
      const res = resolveCircleOverlap(p.x, p.y, p.radius, b.x, b.y, b.radius * 0.85);
      if (res.hit) {
        p.x += res.pushX;
        p.y += res.pushY;
      }
    }
    if (this.roomId === 'kiln') {
      const res = resolveCircleOverlap(p.x, p.y, p.radius, KILN_PIT.x, KILN_PIT.y, KILN_PIT.innerRadius);
      if (res.hit) {
        p.x += res.pushX;
        p.y += res.pushY;
      }
    }
    if (this.roomId === 'shrine') {
      const res = resolveCircleOverlap(p.x, p.y, p.radius, SHRINE_ALTAR.x, SHRINE_ALTAR.y, SHRINE_ALTAR.radius);
      if (res.hit) {
        p.x += res.pushX;
        p.y += res.pushY;
      }
    }

    // Clamp to courtyard interior
    const clamped = clampToArena(p.x, p.y, p.radius);
    p.x = clamped.x;
    p.y = clamped.y;

    // Fade dash afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 4.5;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    // Update active melee swing curve
    this.updateSwing(dt);

    // Update Verlet scarf ribbon
    this.updateScarf(dt, 28 - p.vx * 0.14, 4 - p.vy * 0.1);
  }

  private executeSwing(): void {
    const p = this.player;
    const isDashStrike = p.dashTimer > 0.01;
    const nextStep = isDashStrike
      ? 3
      : (((p.comboStep % 3) + 1) as 1 | 2 | 3);

    p.comboStep = nextStep;
    p.comboResetTimer = 0.72;
    const heavy = nextStep === 3;
    const kilnMult = this.kilnAuraActive ? 1.22 : 1.0;
    const twinDashMult = this.runCenserId === 'twin' && isDashStrike ? 1.15 : 1.0;
    const isEmpowered = this.runCenserId === 'pilgrim' && p.empoweredStrikeTimer > 0;
    const riposteMult = isEmpowered ? 1.2 : 1.0;
    if (isEmpowered) {
      p.empoweredStrikeTimer = 0;
    }
    const damage = Math.round(
      this.stats.attackDamage *
        (heavy ? 1.4 : nextStep === 2 ? 1.1 : 1.0) *
        kilnMult *
        twinDashMult *
        riposteMult
    );
    const range = this.stats.attackRange + (heavy ? 22 : 0) + (isDashStrike ? 16 : 0);
    const arc = this.stats.attackArc + (heavy ? 0.55 : 0);

    const { windup: windupDur } = computeSwingPhaseDurations(
      nextStep,
      this.stats.swingDurationScale
    );
    p.swing = {
      active: true,
      comboStep: nextStep,
      phase: 'windup',
      timer: windupDur,
      duration: windupDur,
      angle: p.aimAngle,
      sweepDir: nextStep === 2 ? -1 : 1,
      range,
      arc,
      damage,
      hitIds: new Set<number>(),
      isDashStrike,
      isEmpowered,
    };

    this.swingKills = 0;
    // Crisp forward lunge impulse balanced for snappy chaining
    p.vx += Math.cos(p.aimAngle) * (heavy ? 220 : 125);
    p.vy += Math.sin(p.aimAngle) * (heavy ? 220 : 125);
    p.squashX = 1.16;
    p.squashY = 0.88;
    if (heavy) {
      this.sound.playSwingWindup();
    }
  }

  private updateSwing(dt: number): void {
    const p = this.player;
    const s = p.swing;
    if (!s.active) return;

    s.timer -= dt;
    if (s.phase === 'windup' && s.timer <= 0) {
      s.phase = 'active';
      s.duration = computeSwingPhaseDurations(
        s.comboStep,
        this.stats.swingDurationScale
      ).active;
      s.timer = s.duration;
      this.sound.playSwing(s.comboStep, s.angle, s.isDashStrike);

      if (s.comboStep === 3 && this.stats.comboBurnBonus) {
        const blazing = this.stats.blazingHearth;
        const scorchR = blazing ? 175 : 130;
        const waveX = p.x + Math.cos(s.angle) * 32;
        const waveY = p.y + Math.sin(s.angle) * 32;
        this.shockwaves.push({
          x: waveX,
          y: waveY,
          radius: 16,
          maxRadius: scorchR,
          alpha: 0.9,
          color: blazing ? '#FF9E68' : PALETTE.cinnabarBright,
          lineWidth: blazing ? 5.5 : 4,
        });
        if (blazing) {
          for (const e of this.enemies) {
            if (e.state === 'ko' || s.hitIds.has(e.id)) continue;
            if (dist(waveX, waveY, e.x, e.y) <= scorchR + e.radius) {
              s.hitIds.add(e.id);
              this.damageEnemy(
                e,
                Math.round(this.stats.attackDamage * 0.72),
                waveX,
                waveY,
                true,
                false
              );
            }
          }
          for (const b of this.braziers) {
            if ((!b.lit || b.fuel < 55) && dist(waveX, waveY, b.x, b.y) <= 185 + b.radius) {
              this.igniteBrazier(b, false);
            }
          }
        }
      }
      // Whisper Twin-Bell signature: 3rd hit & Dash-Strike fire a swift jade-gold Wind-Blade
      if (this.runCenserId === 'twin' && (s.comboStep === 3 || s.isDashStrike)) {
        const wSpd = 560;
        this.sound.playWindBlade();
        this.projectiles.push({
          id: this.nextEntityId++,
          x: p.x + Math.cos(s.angle) * 28,
          y: p.y + Math.sin(s.angle) * 28,
          vx: Math.cos(s.angle) * wSpd,
          vy: Math.sin(s.angle) * wSpd,
          radius: 15,
          fromPlayer: true,
          damage: Math.round(this.stats.attackDamage * 0.72),
          life: 0.68,
          maxLife: 0.68,
          color: PALETTE.jadeBright,
          deflected: false,
          kind: 'wind',
          trail: [],
          hitEnemyIds: new Set<number>(),
        });
      }

      // Sunken Bronze signature: 3rd hit slams a stunning earth Tremor
      if (this.runCenserId === 'bronze' && s.comboStep === 3) {
        const slamX = p.x + Math.cos(s.angle) * 52;
        const slamY = p.y + Math.sin(s.angle) * 52;
        const slamR = 128;
        this.sound.playTremorSlam();
        this.trauma = Math.min(1, this.trauma + 0.24);
        this.addDecal(slamX, slamY + 6, 36, 'crack');
        this.shockwaves.push({
          x: slamX,
          y: slamY,
          radius: 18,
          maxRadius: slamR,
          alpha: 0.92,
          color: PALETTE.cinnabarBright,
          lineWidth: 5.5,
        });
        this.particles.burst(slamX, slamY, 12, 65, 190, PALETTE.brassBright, PALETTE.cinnabarBright, 2.5, 5.5, 0.2, 0.42, PARTICLE_KIND_SHARD);
        for (const e of this.enemies) {
          if (e.state === 'ko') continue;
          if (dist(slamX, slamY, e.x, e.y) <= slamR + e.radius) {
            if (!s.hitIds.has(e.id)) {
              s.hitIds.add(e.id);
              this.damageEnemy(e, Math.round(this.stats.attackDamage * 0.55), slamX, slamY, true, false);
            }
            if (e.hp > 0 && e.kind !== 'warden' && e.state === 'windup') {
              e.state = 'stunned';
              e.stateTimer = 0.65;
              e.hasToken = false;
              this.addCallout(e.x, e.y - 30, 'Tremor Stun', PALETTE.cinnabarBright, 0.92);
            }
          }
        }
      }

      this.scatterLeaves(p.x + Math.cos(s.angle) * 44, p.y + Math.sin(s.angle) * 44, 140, 220);
    }

    if (s.phase === 'active') {
      // Check enemy hits inside swing cone
      for (const e of this.enemies) {
        if (e.state === 'ko' || s.hitIds.has(e.id)) continue;
        if (
          isTargetHitByArc(
            p.x,
            p.y,
            s.angle,
            s.arc * 0.5,
            s.range,
            e.x,
            e.y,
            e.radius
          )
        ) {
          s.hitIds.add(e.id);
          const facing = Math.cos(s.angle) < 0 ? -1 : 1;
          const cutAngle =
            s.angle + (s.comboStep === 3 ? 0.16 * facing : s.comboStep === 2 ? -0.48 * facing : 0.44 * facing);
          this.damageEnemy(e, s.damage, p.x, p.y, s.comboStep === 3, false, {
            comboStep: s.comboStep,
            cutAngle,
          });
        }
      }

      // Censer swing can also ignite or refuel adjacent braziers!
      for (const b of this.braziers) {
        if (
          isTargetHitByArc(
            p.x,
            p.y,
            s.angle,
            s.arc * 0.58,
            s.range + 10,
            b.x,
            b.y,
            b.radius
          )
        ) {
          if (!b.lit || b.fuel < 68) {
            this.igniteBrazier(b, false);
          }
        }
      }

      // Twin Belfries: swinging near a resonant temple bell unleashes a golden shockwave
      for (const pil of this.pillars) {
        if (
          pil.kind === 'bell' &&
          isTargetHitByArc(p.x, p.y, s.angle, s.arc * 0.6, s.range + 16, pil.x, pil.y, pil.radius)
        ) {
          this.ringGreatBell(pil);
        }
      }

      // Heavy 3rd swing can cleave projectiles away defensively
      if (s.comboStep === 3) {
        for (const proj of this.projectiles) {
          if (proj.fromPlayer) continue;
          const hitProj =
            proj.kind === 'wave'
              ? isCrescentWaveHit(proj.x, proj.y, proj.vx, proj.vy, proj.radius, p.x, p.y, s.range * 0.7)
              : isTargetHitByArc(p.x, p.y, s.angle, s.arc * 0.55, s.range, proj.x, proj.y, proj.radius + 6);
          if (hitProj) {
            this.deflectProjectile(proj);
          }
        }
      }

      if (s.timer <= 0) {
        if (this.swingKills >= 2) {
          const lit = countLitBraziers(this.braziers);
          const bonus = computeCleaveBonusScore(this.swingKills, lit, this.difficulty);
          this.score += bonus;
          const label =
            this.swingKills >= 3 ? `Triple Cleave! +${bonus}` : `Double Cleave! +${bonus}`;
          this.addCallout(p.x, p.y - 54, label, '#FFE291', 1.18);
          this.swingKills = 0;
        }
        s.phase = 'recovery';
        s.duration = computeSwingPhaseDurations(
          s.comboStep,
          this.stats.swingDurationScale
        ).recovery;
        s.timer = s.duration;
      }
    } else if (s.phase === 'recovery' && s.timer <= 0) {
      s.active = false;
    }
  }

  private executeParry(): void {
    const p = this.player;
    p.parryTimer = 0.28;
    p.parryCooldown = this.stats.parryCooldown;
    p.squashX = 0.86;
    p.squashY = 1.18;
    this.sound.playParryCast();

    this.shockwaves.push({
      x: p.x,
      y: p.y,
      radius: 16,
      maxRadius: p.parryRadius,
      alpha: 0.92,
      color: PALETTE.brassBright,
      lineWidth: 4.5,
    });
    this.scatterLeaves(p.x, p.y, 175, 240);

    const perfectTiming = isPerfectParryWindow(p.parryTimer);
    let deflectedAny = false;
    for (const proj of this.projectiles) {
      if (proj.fromPlayer) continue;
      const inParry =
        proj.kind === 'wave'
          ? isCrescentWaveHit(proj.x, proj.y, proj.vx, proj.vy, proj.radius, p.x, p.y, p.parryRadius + 10)
          : dist(p.x, p.y, proj.x, proj.y) <= p.parryRadius + proj.radius + 10;
      if (inParry) {
        this.deflectProjectile(proj, perfectTiming);
        deflectedAny = true;
      }
    }

    // Ringing the temple bell lights nearby braziers & resonates with Twin Belfry bells
    for (const b of this.braziers) {
      if (dist(p.x, p.y, b.x, b.y) <= p.parryRadius + b.radius + 16) {
        this.igniteBrazier(b, false);
      }
    }
    for (const pil of this.pillars) {
      if (pil.kind === 'bell' && dist(p.x, p.y, pil.x, pil.y) <= p.parryRadius + pil.radius + 26) {
        this.ringGreatBell(pil);
      }
    }

    // Stun nearby winding-up enemies and knock back wisps
    let stunnedAny = false;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d <= p.parryRadius + e.radius) {
        if (e.state === 'windup' || (e.kind === 'snuffer' && e.state === 'attack')) {
          e.state = 'stunned';
          e.stateTimer = e.kind === 'warden' ? 0.6 : 1.3;
          e.hasToken = false;
          stunnedAny = true;
          this.addCallout(e.x, e.y - 30, 'Stunned', PALETTE.brassBright, 0.95);
          this.particles.burst(e.x, e.y, 10, 60, 170, PALETTE.brassBright, PALETTE.ivory, 2.5, 5, 0.2, 0.4, PARTICLE_KIND_SPARK);
        }
        const n = normalizeVec(e.x - p.x, e.y - p.y);
        const kb = e.kind === 'warden' ? 90 : 250;
        e.vx += n.x * kb;
        e.vy += n.y * kb;
      }
    }

    if (deflectedAny || stunnedAny) {
      if (this.runCenserId === 'pilgrim') {
        p.empoweredStrikeTimer = 2.4;
      }
      if (perfectTiming && deflectedAny) {
        const warmth = calculateWarmthMultiplier(countLitBraziers(this.braziers));
        const bonus = 120 * warmth;
        this.score += bonus;
        p.parryCooldown = 0;
        this.sound.playPerfectParry();
        this.spawnCinders(p.x, p.y, 1);
        this.shockwaves.push({
          x: p.x,
          y: p.y,
          radius: 22,
          maxRadius: p.parryRadius * 1.35,
          alpha: 0.95,
          color: '#FFF6D6',
          lineWidth: 5,
        });
        this.addCallout(p.x, p.y - 44, `Perfect Parry! +${bonus}`, '#FFF6D6', 1.24);
      }
    }

    if (deflectedAny) {
      this.hitstop = Math.max(this.hitstop, 0.075);
      this.trauma = Math.min(1, this.trauma + 0.45);
      if (!perfectTiming) {
        p.parryCooldown = Math.min(p.parryCooldown, 0.22); // reward mastery with quick re-ring!
      }
      p.parryStreak += 1;
      const healModulo = this.stats.goldenVolley ? 2 : 3;
      if (this.stats.parryHealsOnStreak && p.parryStreak % healModulo === 0 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 1);
        this.addCallout(p.x, p.y - 42, '+1 Seal', PALETTE.jadeBright, 1.05);
      }
    }
  }

  private deflectProjectile(proj: Projectile, isPerfect = false): void {
    // Pick nearest living enemy to home the reflected shot
    let nearest: Enemy | null = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const d = dist(proj.x, proj.y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        nearest = e;
      }
    }

    const vel = computeParryDeflectVelocity(
      proj.x,
      proj.y,
      proj.vx,
      proj.vy,
      isPerfect ? 2.2 : 2.0,
      nearest?.x,
      nearest?.y
    );

    proj.fromPlayer = true;
    proj.deflected = true;
    proj.vx = vel.vx;
    proj.vy = vel.vy;
    proj.damage = isPerfect ? 46 : 32;
    proj.color = PALETTE.brassBright;
    proj.life = 2.0;

    this.parriesLanded += 1;
    if (!isPerfect) {
      this.sound.playParryDeflect();
      this.addCallout(proj.x, proj.y - 20, 'Parry!', PALETTE.brassBright, 1.18);
    }
    this.particles.burst(proj.x, proj.y, 16, 80, 240, '#FFF6DF', PALETTE.brassBright, 2.5, 6, 0.2, 0.42, PARTICLE_KIND_SPARK);

    if (this.stats.twinParrySplit) {
      const baseAngle = Math.atan2(vel.vy, vel.vx);
      const spd = Math.hypot(vel.vx, vel.vy);
      const fanAngles = this.stats.goldenVolley ? [-0.26, 0, 0.26] : [-0.22, 0.22];
      const splitDmg = this.stats.goldenVolley ? 26 : 20;
      for (const offset of fanAngles) {
        this.projectiles.push({
          id: this.nextEntityId++,
          x: proj.x,
          y: proj.y,
          vx: Math.cos(baseAngle + offset) * spd,
          vy: Math.sin(baseAngle + offset) * spd,
          radius: 7,
          fromPlayer: true,
          damage: splitDmg,
          life: 1.8,
          maxLife: 1.8,
          color: this.stats.goldenVolley ? '#FFE291' : PALETTE.brassBright,
          deflected: true,
          kind: 'dart',
          trail: [],
        });
      }
    }
  }

  private updateScarf(dt: number, windX: number, windY: number): void {
    const scarf = this.player.scarf;
    if (scarf.length === 0) return;
    scarf[0].x = this.player.x - Math.cos(this.player.aimAngle) * 7;
    scarf[0].y = this.player.y - 10 - Math.sin(this.player.aimAngle) * 4;

    const segLen = 8.5;
    for (let i = 1; i < scarf.length; i++) {
      const prev = scarf[i - 1];
      const curr = scarf[i];
      curr.x += (windX + Math.sin(this.time * 7 + i * 0.9) * 18) * dt;
      curr.y += (windY + Math.cos(this.time * 5 + i * 0.7) * 12) * dt;

      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d > segLen) {
        curr.x = prev.x + (dx / d) * segLen;
        curr.y = prev.y + (dy / d) * segLen;
      }
    }
  }

  // ---- Enemies & Distinct AI Policies ----

  private spawnEnemy(kind: EnemyKind): void {
    const isBoss = kind === 'warden';
    const pos = isBoss
      ? { x: ARENA_CX, y: ARENA_TOP + 176 }
      : chooseSafeSpawnPoint(this.player.x, this.player.y, this.rng);
    const fierceTide = this.runVows.includes('fierce_tide');
    const silentChime = this.runVows.includes('silent_chime');
    const elite =
      (kind === 'archer' || kind === 'ram' || kind === 'snuffer') &&
      this.rng() < getEliteSpawnChance(this.roomNumber, fierceTide);
    const stats = getEnemyBaseStats(kind, this.difficulty, this.wave, elite, fierceTide, silentChime);
    const spawnDur = isBoss ? this.bossArrivalDuration : 0.48;

    const enemy: Enemy = {
      id: this.nextEntityId++,
      kind,
      elite,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      radius: stats.radius,
      hp: stats.hp,
      maxHp: stats.hp,
      ghostHp: stats.hp,
      speed: stats.speed,
      state: 'spawn',
      stateTimer: spawnDur,
      stateDuration: spawnDur,
      angle: Math.atan2(this.player.y - pos.y, this.player.x - pos.x),
      targetX: pos.x,
      targetY: pos.y,
      targetBrazierId: null,
      hasToken: false,
      hitFlash: 0,
      koTimer: 0,
      koAngle: (this.rng() - 0.5) * 1.6,
      bobPhase: this.rng() * Math.PI * 2,
      bossPattern: 0,
      bossPhase: 1,
      attackCooldown: isBoss ? 1.1 : 0.7 + this.rng() * 0.8,
      damageFlashTimer: 0,
      subBurstCount: 0,
      subBurstTimer: 0,
      leapStartX: pos.x,
      leapStartY: pos.y,
    };

    this.enemies.push(enemy);
    if (isBoss) {
      this.bossLanded = false;
      this.sound.playBossArrivalOmen();
      this.trauma = Math.min(1, this.trauma + 0.16);
      this.particles.burst(pos.x, pos.y + 8, 18, 20, 68, PALETTE.cinnabarBright, PALETTE.brassBright, 2.5, 5.5, 0.45, 0.9, PARTICLE_KIND_EMBER);
    } else {
      this.particles.burst(
        pos.x,
        pos.y,
        elite ? 14 : 10,
        28,
        95,
        elite ? '#C864FF' : PALETTE.cinnabar,
        '#363C4D',
        4,
        8,
        0.25,
        0.55,
        PARTICLE_KIND_SMOKE
      );
    }
  }

  private countActiveTokens(): number {
    let n = 0;
    for (const e of this.enemies) {
      if (e.hasToken && e.state !== 'ko') n++;
    }
    return n;
  }

  private updateEnemies(dt: number): void {
    const p = this.player;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt * 10);
      e.ghostHp = damp(e.ghostHp, e.hp, 4.5, dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= Math.exp(-5 * dt);
        e.vy *= Math.exp(-5 * dt);
        if (e.koTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.state === 'spawn') {
        e.stateTimer -= dt;
        if (e.kind === 'warden') {
          const elapsed = e.stateDuration - e.stateTimer;
          // Emit converging ominous embers while seal charges on courtyard floor
          if (elapsed < 0.88 && Math.random() < dt * 26) {
            const ang = this.rng() * Math.PI * 2;
            const r = 74 + this.rng() * 44;
            this.particles.emit(
              e.x + Math.cos(ang) * r,
              e.y + 8 + Math.sin(ang) * r * 0.58,
              -Math.cos(ang) * 72,
              -Math.sin(ang) * 42 - 18,
              2.4 + this.rng() * 2.2,
              0.25,
              0.55,
              Math.random() < 0.5 ? PALETTE.cinnabarBright : PALETTE.brassBright,
              PARTICLE_KIND_EMBER,
              1.0,
              -14
            );
          }
          // Seismic impact at t = 1.28s
          if (!this.bossLanded && elapsed >= 1.28) {
            this.bossLanded = true;
            this.hitstop = Math.max(this.hitstop, 0.055);
            this.trauma = Math.min(1, this.trauma + 0.65);
            this.sound.playBossLanding();
            this.addDecal(e.x, e.y + 10, 68, 'crack');
            this.shockwaves.push(
              {
                x: e.x,
                y: e.y + 8,
                radius: 24,
                maxRadius: 210,
                alpha: 0.96,
                color: PALETTE.brassBright,
                lineWidth: 5.5,
              },
              {
                x: e.x,
                y: e.y + 8,
                radius: 16,
                maxRadius: 290,
                alpha: 0.8,
                color: PALETTE.cinnabarBright,
                lineWidth: 4,
              }
            );
            this.particles.burst(e.x, e.y + 8, 28, 90, 290, PALETTE.brassBright, PALETTE.cinnabarBright, 3.2, 6.8, 0.25, 0.62, PARTICLE_KIND_SHARD);
            this.particles.burst(e.x, e.y + 10, 18, 35, 165, '#4A434B', '#23202A', 7, 13, 0.35, 0.72, PARTICLE_KIND_SMOKE);
            // Gently push player outward if standing right beneath the landing spot (no unfair cheap hit)
            const pdx = p.x - e.x;
            const pdy = p.y - e.y;
            const pd = Math.hypot(pdx, pdy);
            if (pd < 96) {
              const push = normalizeVec(pdx || 0, pdy || 1);
              p.vx += push.x * 360;
              p.vy += push.y * 360;
            }
          }
          // Keep Warden facing the player cleanly once rising to guard
          if (elapsed > 1.28) {
            e.angle = Math.atan2(p.y - e.y, p.x - e.x);
          }
        }
        if (e.stateTimer <= 0) e.state = 'move';
        continue;
      }

      if (e.state === 'evolve') {
        e.stateTimer -= dt;
        const elapsed = e.stateDuration - e.stateTimer;
        // Converging fiery embers while molten armor cracks open before evolution flash
        if (elapsed < 0.72 && Math.random() < dt * 36) {
          const ang = this.rng() * Math.PI * 2;
          const r = 64 + this.rng() * 68;
          this.particles.emit(
            e.x + Math.cos(ang) * r,
            e.y + Math.sin(ang) * r * 0.65,
            -Math.cos(ang) * 110,
            -Math.sin(ang) * 72 - 22,
            2.6 + this.rng() * 2.8,
            0.22,
            0.52,
            Math.random() < 0.5 ? PALETTE.cinnabarBright : '#FFE8A0',
            PARTICLE_KIND_EMBER,
            1.1,
            -24
          );
        }
        // EVOLUTION ERUPTION at t = 0.72s! Seamlessly swaps sprite to evolved Phase II molten armor!
        if (!this.bossEvolveSwapped && elapsed >= 0.72) {
          this.bossEvolveSwapped = true;
          e.bossPhase = 2;
          this.hitstop = Math.max(this.hitstop, 0.065);
          this.trauma = Math.min(1, this.trauma + 0.8);
          this.sound.playBossEvolve();
          this.addDecal(e.x, e.y + 8, 78, 'scorch');
          this.addDecal(e.x, e.y + 8, 66, 'crack');
          this.shockwaves.push(
            {
              x: e.x,
              y: e.y,
              radius: 26,
              maxRadius: 260,
              alpha: 0.98,
              color: '#FFF0C2',
              lineWidth: 6.5,
            },
            {
              x: e.x,
              y: e.y,
              radius: 20,
              maxRadius: 340,
              alpha: 0.9,
              color: PALETTE.cinnabarBright,
              lineWidth: 5,
            }
          );
          this.particles.burst(e.x, e.y - 16, 40, 120, 320, '#FFE4A0', PALETTE.cinnabarBright, 3.2, 7.2, 0.3, 0.72, PARTICLE_KIND_SHARD);
          this.particles.burst(e.x, e.y, 24, 45, 190, '#6B2420', '#241820', 7, 14, 0.38, 0.82, PARTICLE_KIND_SMOKE);
          this.spawnCinders(e.x, e.y, 6);
          this.addCallout(e.x, e.y - 148, 'Phase II · Awakened', '#FFE4A0', 1.45);
          this.waveBanner = 'Phase II · Awakened';
          this.waveBannerSubtitle = 'Crimson Eclipse Unleashed';
          this.waveBannerTone = 'phase2';
          this.waveBannerTimer = 2.7;
          // Safe outward knockback if player is right inside eruption blast
          const pdx = p.x - e.x;
          const pdy = p.y - e.y;
          const pd = Math.hypot(pdx, pdy);
          if (pd < 130) {
            const push = normalizeVec(pdx || 0, pdy || 1);
            p.vx += push.x * 400;
            p.vy += push.y * 400;
          }
        }
        // Subtle rising flame embers as awakened Warden levitates & descends
        if (elapsed >= 0.72 && Math.random() < dt * 24) {
          this.particles.emit(
            e.x + (this.rng() - 0.5) * 66,
            e.y + 10 + (this.rng() - 0.5) * 20,
            (this.rng() - 0.5) * 38,
            -75 - this.rng() * 85,
            2.8 + this.rng() * 2.5,
            0.35,
            0.65,
            Math.random() < 0.55 ? '#FF784A' : '#FFE4A0',
            PARTICLE_KIND_EMBER,
            1.1,
            -30
          );
        }
        e.angle = Math.atan2(p.y - e.y, p.x - e.x);
        if (e.stateTimer <= 0) {
          e.state = 'move';
          e.attackCooldown = 0.65;
        }
        continue;
      }

      if (e.state === 'stunned') {
        e.stateTimer -= dt;
        e.vx *= Math.exp(-6 * dt);
        e.vy *= Math.exp(-6 * dt);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        this.clampEnemyAndPillars(e, false);
        if (e.stateTimer <= 0) {
          e.state = 'move';
          e.attackCooldown = 0.7;
        }
        continue;
      }

      const eDt =
        this.roomId === 'cloister' && isInCloisterWater(e.x, e.y) ? dt * 0.72 : dt;
      if (e.kind === 'wisp') this.updateWisp(e, eDt);
      else if (e.kind === 'archer') this.updateArcher(e, eDt);
      else if (e.kind === 'ram') this.updateRam(e, eDt);
      else if (e.kind === 'snuffer') this.updateSnuffer(e, eDt);
      else if (e.kind === 'warden') this.updateWarden(e, eDt);

      // Gentle enemy-to-enemy separation so silhouettes stay crisp
      for (let j = i - 1; j >= 0; j--) {
        const other = this.enemies[j];
        if (other.state === 'ko') continue;
        const sep = resolveCircleOverlap(e.x, e.y, e.radius + 4, other.x, other.y, other.radius + 4);
        if (sep.hit) {
          e.x += sep.pushX * 0.5;
          e.y += sep.pushY * 0.5;
          other.x -= sep.pushX * 0.5;
          other.y -= sep.pushY * 0.5;
        }
      }

      // Check contact damage with player (wisps, ram charge, warden body)
      if (
        p.invulnTimer <= 0 &&
        (e.kind === 'warden' || e.state === 'attack' || e.kind === 'wisp')
      ) {
        const contactR = e.kind === 'wisp' ? e.radius + p.radius - 4 : e.radius + p.radius - 2;
        if (dist(e.x, e.y, p.x, p.y) < contactR) {
          if (e.kind === 'snuffer' || e.kind === 'archer') continue;
          this.hurtPlayer(1, e.x, e.y);
          if (e.kind === 'ram' && e.state === 'attack') {
            e.state = 'recover';
            e.stateTimer = 0.75;
            e.hasToken = false;
          }
        }
      }
    }
  }

  private updateWisp(e: Enemy, dt: number): void {
    const dx = this.player.x - e.x;
    const dy = this.player.y - e.y;
    const d = Math.hypot(dx, dy) || 0.001;
    e.angle = Math.atan2(dy, dx);

    if (e.state === 'move') {
      const sway = Math.sin(this.time * 4.5 + e.bobPhase) * 0.35;
      const moveA = e.angle + sway;
      e.vx = damp(e.vx, Math.cos(moveA) * e.speed, 6, dt);
      e.vy = damp(e.vy, Math.sin(moveA) * e.speed, 6, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (d < 138 && e.attackCooldown <= 0 && this.countActiveTokens() < this.attackTokenCap) {
        e.state = 'windup';
        e.stateDuration = 0.36;
        e.stateTimer = 0.36;
        e.hasToken = true;
        e.vx *= 0.25;
        e.vy *= 0.25;
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        e.stateDuration = 0.26;
        e.stateTimer = 0.26;
        e.vx = Math.cos(e.angle) * (e.speed * 2.4);
        e.vy = Math.sin(e.angle) * (e.speed * 2.4);
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateDuration = 0.42;
        e.stateTimer = 0.42;
        e.hasToken = false;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      e.vx *= Math.exp(-7 * dt);
      e.vy *= Math.exp(-7 * dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.stateTimer <= 0) {
        e.state = 'move';
        e.attackCooldown = 0.9;
      }
    }

    this.clampEnemyAndPillars(e, false);
  }

  private updateArcher(e: Enemy, dt: number): void {
    const dx = this.player.x - e.x;
    const dy = this.player.y - e.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const toPlayerAngle = Math.atan2(dy, dx);

    if (e.state === 'move') {
      e.angle = toPlayerAngle;
      // Kiter policy: maintain 250-330px ideal ring while strafing smoothly
      let radial = 0;
      if (d < 220) radial = -1;
      else if (d > 340) radial = 1;
      const strafe = Math.sin(e.bobPhase) >= 0 ? 1 : -1;
      const dirX = (dx / d) * radial + (-dy / d) * strafe * 0.65;
      const dirY = (dy / d) * radial + (dx / d) * strafe * 0.65;
      const n = normalizeVec(dirX, dirY);
      e.vx = damp(e.vx, n.x * e.speed, 6, dt);
      e.vy = damp(e.vy, n.y * e.speed, 6, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (d < 460 && e.attackCooldown <= 0 && this.countActiveTokens() < this.attackTokenCap) {
        e.state = 'windup';
        e.stateDuration = 0.68;
        e.stateTimer = 0.68;
        e.hasToken = true;
        e.vx = 0;
        e.vy = 0;
        this.sound.playTelegraph('archer');
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      // Lock aim on final 30% so sidestep feels responsive and fair!
      if (e.stateTimer > e.stateDuration * 0.28) {
        e.angle += angleDiff(e.angle, toPlayerAngle) * Math.min(1, dt * 8);
      }
      if (e.stateTimer <= 0) {
        // Fire deflectable fire-rocket bolt (hiya) — Cursed Elites fire twin forked rockets
        const spd = e.elite ? 360 : 335;
        const angles = e.elite ? [e.angle - 0.14, e.angle + 0.14] : [e.angle];
        const launchX = e.x + Math.cos(e.angle) * 20;
        const launchY = e.y - 6 + Math.sin(e.angle) * 20;
        for (const a of angles) {
          this.projectiles.push({
            id: this.nextEntityId++,
            x: launchX,
            y: launchY,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            radius: 7,
            fromPlayer: false,
            damage: 1,
            life: 2.8,
            maxLife: 2.8,
            color: e.elite ? '#C864FF' : PALETTE.cinnabarBright,
            deflected: false,
            kind: 'dart',
            trail: [],
          });
        }
        this.sound.playArcherRocketLaunch((e.x - ARENA_CX) / 480);
        this.particles.burst(
          launchX,
          launchY,
          5,
          45,
          135,
          PALETTE.brassBright,
          PALETTE.cinnabarBright,
          1.8,
          3.8,
          0.1,
          0.22,
          PARTICLE_KIND_EMBER,
          e.angle + Math.PI,
          0.65
        );
        e.state = 'recover';
        e.stateDuration = 0.85;
        e.stateTimer = 0.85;
        e.hasToken = false;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'move';
        e.attackCooldown = 1.35 + this.rng() * 0.5;
      }
    }

    this.clampEnemyAndPillars(e, false);
  }

  private updateRam(e: Enemy, dt: number): void {
    const dx = this.player.x - e.x;
    const dy = this.player.y - e.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const toPlayerAngle = Math.atan2(dy, dx);

    if (e.state === 'move') {
      e.angle = toPlayerAngle;
      e.vx = damp(e.vx, (dx / d) * e.speed, 4.5, dt);
      e.vy = damp(e.vy, (dy / d) * e.speed, 4.5, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (d < 340 && e.attackCooldown <= 0 && this.countActiveTokens() < this.attackTokenCap) {
        e.state = 'windup';
        e.stateDuration = 0.72;
        e.stateTimer = 0.72;
        e.hasToken = true;
        e.vx = 0;
        e.vy = 0;
        this.sound.playTelegraph('ram');
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer > e.stateDuration * 0.45) {
        e.angle += angleDiff(e.angle, toPlayerAngle) * Math.min(1, dt * 6);
      }
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        e.stateDuration = 0.62;
        e.stateTimer = 0.62;
        const chargeSpeed = e.elite ? 610 : 520;
        e.vx = Math.cos(e.angle) * chargeSpeed;
        e.vy = Math.sin(e.angle) * chargeSpeed;
        this.particles.burst(e.x, e.y + 10, 8, 40, 120, PALETTE.ivoryMuted, '#5A5048', 4, 7, 0.2, 0.4, PARTICLE_KIND_SMOKE);
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const hitObstacle = this.clampEnemyAndPillars(e, true);
      if (hitObstacle) {
        // Stun crash against stone pillar!
        e.state = 'stunned';
        e.stateDuration = 2.0;
        e.stateTimer = 2.0;
        e.hasToken = false;
        e.vx = -e.vx * 0.22;
        e.vy = -e.vy * 0.22;
        this.hitstop = Math.max(this.hitstop, 0.055);
        this.trauma = Math.min(1, this.trauma + 0.42);
        this.sound.playPillarCrash();
        this.addDecal(e.x, e.y + 8, 30, 'crack');
        this.addCallout(e.x, e.y - 36, 'Crash!', PALETTE.telegraphOchre, 1.15);
        this.particles.burst(e.x, e.y, 16, 65, 220, PALETTE.ivoryMuted, PALETTE.brass, 3, 6.5, 0.2, 0.45, PARTICLE_KIND_SHARD);
        if (e.elite) {
          this.shockwaves.push({
            x: e.x,
            y: e.y,
            radius: 16,
            maxRadius: 115,
            alpha: 0.9,
            color: '#C864FF',
            lineWidth: 4.5,
          });
          if (
            this.player.dashTimer <= 0 &&
            this.player.invulnTimer <= 0 &&
            dist(e.x, e.y, this.player.x, this.player.y) <= 115 + this.player.radius * 0.5
          ) {
            this.hurtPlayer(1, e.x, e.y);
          }
        }
        return;
      }
      if (e.stateTimer <= 0) {
        if (e.elite) {
          this.shockwaves.push({
            x: e.x,
            y: e.y,
            radius: 16,
            maxRadius: 115,
            alpha: 0.88,
            color: '#C864FF',
            lineWidth: 4,
          });
          if (
            this.player.dashTimer <= 0 &&
            this.player.invulnTimer <= 0 &&
            dist(e.x, e.y, this.player.x, this.player.y) <= 115 + this.player.radius * 0.5
          ) {
            this.hurtPlayer(1, e.x, e.y);
          }
        }
        e.state = 'recover';
        e.stateDuration = 0.72;
        e.stateTimer = 0.72;
        e.hasToken = false;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      e.vx *= Math.exp(-6 * dt);
      e.vy *= Math.exp(-6 * dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      this.clampEnemyAndPillars(e, false);
      if (e.stateTimer <= 0) {
        e.state = 'move';
        e.attackCooldown = 1.6;
      }
    }
  }

  private updateSnuffer(e: Enemy, dt: number): void {
    // Objective Saboteur policy: always glides to nearest LIT brazier, ignoring player!
    let target: Brazier | null = null;
    let bestD = Infinity;
    for (const b of this.braziers) {
      if (!b.lit) continue;
      const d = dist(e.x, e.y, b.x, b.y);
      if (d < bestD) {
        bestD = d;
        target = b;
      }
    }

    if (!target) {
      // Fallback drift slowly away from player if all braziers are dark
      const dx = e.x - this.player.x;
      const dy = e.y - this.player.y;
      const n = normalizeVec(dx, dy);
      e.x += n.x * e.speed * 0.6 * dt;
      e.y += n.y * e.speed * 0.6 * dt;
      this.clampEnemyAndPillars(e, false);
      return;
    }

    e.targetBrazierId = target.id;
    const d = dist(e.x, e.y, target.x, target.y);

    if (d > target.radius + e.radius + 26) {
      e.state = 'move';
      const n = normalizeVec(target.x - e.x, target.y - e.y);
      e.vx = damp(e.vx, n.x * e.speed, 6, dt);
      e.vy = damp(e.vy, n.y * e.speed, 6, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else {
      if (e.state !== 'attack') {
        e.state = 'attack';
        this.sound.playTelegraph('snuffer');
      }
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      target.snuffProgress += dt * (e.elite ? 1.05 : 0.72);
      if (target.snuffProgress >= 1) {
        target.lit = false;
        target.fuel = 0;
        target.snuffProgress = 0;
        this.sound.playBrazierSnuff();
        this.addCallout(target.x, target.y - 36, 'Snuffed!', PALETTE.jadeBright, 1.05);
        this.particles.burst(target.x, target.y - 8, 18, 30, 120, PALETTE.jadeBright, '#2A3342', 4, 8, 0.3, 0.65, PARTICLE_KIND_SMOKE);
        e.state = 'move';
      }
    }

    this.clampEnemyAndPillars(e, false);
  }

  private updateWarden(e: Enemy, dt: number): void {
    const p = this.player;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const toPlayerAngle = Math.atan2(dy, dx);

    // Phase 2 evolution trigger at 50% HP (dramatic animated transformation!)
    if (e.bossPhase === 1 && e.hp <= e.maxHp * 0.5) {
      e.state = 'evolve';
      e.stateDuration = this.bossEvolveDuration;
      e.stateTimer = this.bossEvolveDuration;
      e.vx = 0;
      e.vy = 0;
      this.bossEvolveSwapped = false;
      this.trauma = Math.min(1, this.trauma + 0.3);
      this.sound.playBossArrivalOmen();
      this.sound.playBossRoar('strain');
      this.shockwaves.push({
        x: e.x,
        y: e.y,
        radius: 110,
        maxRadius: 24,
        alpha: 0.8,
        color: PALETTE.cinnabarBright,
        lineWidth: 4,
      });
      return;
    }

    const phaseSpeed = e.bossPhase === 2 ? 1.32 : 1.0;

    if (e.state === 'move') {
      e.angle = toPlayerAngle;
      // Add subtle diagonal flanking weave so the Warden visibly uses 8-direction rear/front/side strides!
      const perpAngle = toPlayerAngle + Math.PI * 0.5 * (e.id % 2 === 0 ? 1 : -1);
      const strafeMag = d > 190 ? Math.sin(this.time * 1.45) * 0.48 : Math.sin(this.time * 1.9) * 0.72;
      const moveX = (dx / d) + Math.cos(perpAngle) * strafeMag;
      const moveY = (dy / d) + Math.sin(perpAngle) * strafeMag;
      const moveN = normalizeVec(moveX, moveY);
      e.vx = damp(e.vx, moveN.x * e.speed * phaseSpeed, 5.2, dt);
      e.vy = damp(e.vy, moveN.y * e.speed * phaseSpeed, 5.2, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      // Ambient molten embers drifting off awakened Phase II cape & armor
      if (e.bossPhase === 2 && Math.random() < dt * 14) {
        this.particles.emit(
          e.x + (this.rng() - 0.5) * 58,
          e.y - 10 + (this.rng() - 0.5) * 34,
          -e.vx * 0.2 + (this.rng() - 0.5) * 24,
          -42 - this.rng() * 52,
          2.2 + this.rng() * 2.2,
          0.35,
          0.58,
          Math.random() < 0.5 ? '#FF7048' : '#FFE49C',
          PARTICLE_KIND_EMBER,
          1.0,
          -20
        );
      }

      if (e.attackCooldown <= 0) {
        // Distance-aware pattern selection so the Warden stays tactical at both close and long range
        let nextPattern = ((e.bossPattern + 1) % 3) as 0 | 1 | 2;
        if (d > 245 && nextPattern === 0) {
          nextPattern = e.id % 2 === 0 ? 2 : 1;
        }
        e.bossPattern = nextPattern;
        e.state = 'windup';
        e.vx = 0;
        e.vy = 0;
        this.sound.playTelegraph('warden');

        if (e.bossPattern === 0) {
          // Sweeping Cleave + Crescent Wave (Phase II upgrades to Twin Eclipse Cleave + Dual Waves!)
          e.stateDuration = 0.56 / phaseSpeed;
          e.stateTimer = e.stateDuration;
          e.subBurstCount = e.bossPhase === 2 ? 1 : 0;
          e.subBurstTimer = 0;
          e.cleaveHitMask = 0;
        } else if (e.bossPattern === 1) {
          // Spiral Ember Volley + Aimed Closing Fan (Phase II upgrades to 3-wave Blood-Star Helix!)
          e.stateDuration = 0.48 / phaseSpeed;
          e.stateTimer = e.stateDuration;
          e.subBurstCount = e.bossPhase === 2 ? 3 : 2;
          e.subBurstTimer = 0;
        } else {
          // Crashing Leap Slam + Radial Fissure Bolts (4 diagonal in Phase I, 8 radial in Phase II)
          e.stateDuration = 0.72 / phaseSpeed;
          e.stateTimer = e.stateDuration;
          e.subBurstCount = 0;
          e.leapStartX = e.x;
          e.leapStartY = e.y;
          e.targetX = clamp(p.x + p.vx * 0.16, ARENA_LEFT + 72, ARENA_RIGHT - 72);
          e.targetY = clamp(p.y + p.vy * 0.16, ARENA_TOP + 72, ARENA_BOTTOM - 72);
        }
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      if (e.bossPattern === 0 && e.stateTimer > e.stateDuration * 0.22) {
        e.angle += angleDiff(e.angle, toPlayerAngle) * Math.min(1, dt * 8.5);
      }
      if (e.bossPattern === 2 && e.subBurstCount === 0 && e.stateTimer <= e.stateDuration * 0.72) {
        e.subBurstCount = 1;
        this.sound.playBossLeap();
      }
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        if (e.bossPattern === 0) {
          e.stateDuration = e.bossPhase === 2 ? 0.52 : 0.26;
          e.stateTimer = e.stateDuration;
          e.subBurstTimer = 0.24;
          e.cleaveHitMask = 0;
          this.fireWardenCleave(e, p, false);
          // Even in Phase I, Sweeping Cleave sends a parryable crescent slash wave!
          this.spawnWardenWave(e, false);
        } else if (e.bossPattern === 1) {
          e.stateDuration = e.bossPhase === 2 ? 0.96 : 0.62;
          e.stateTimer = e.stateDuration;
        } else {
          // Crashing Leap Impact (4 diagonal bolts in Phase I, 8 radial molten bolts in Phase II!)
          e.stateDuration = 0.28;
          e.stateTimer = 0.28;
          e.x = e.targetX;
          e.y = e.targetY;
          this.trauma = Math.min(1, this.trauma + (e.bossPhase === 2 ? 0.72 : 0.52));
          this.sound.playPillarCrash();
          if (e.bossPhase === 2) {
            this.sound.playBossRoar('slam');
          }
          this.addDecal(e.x, e.y + 8, e.bossPhase === 2 ? 64 : 48, 'crack');
          this.particles.burst(e.x, e.y, e.bossPhase === 2 ? 34 : 24, 90, 290, PALETTE.brassBright, PALETTE.cinnabarBright, 3.5, 7, 0.25, 0.58, PARTICLE_KIND_SHARD);
          this.shockwaves.push({
            x: e.x,
            y: e.y,
            radius: 18,
            maxRadius: e.bossPhase === 2 ? 156 : 122,
            alpha: 0.95,
            color: e.bossPhase === 2 ? '#FFE4A0' : PALETTE.cinnabarBright,
            lineWidth: 6,
          });
          const boltCount = e.bossPhase === 2 ? 8 : 4;
          const baseOffset = e.bossPhase === 2 ? 0 : Math.PI * 0.25;
          const bSpd = e.bossPhase === 2 ? 295 : 245;
          for (let k = 0; k < boltCount; k++) {
            const ba = baseOffset + (k / boltCount) * Math.PI * 2;
            this.projectiles.push({
              id: this.nextEntityId++,
              x: e.x + Math.cos(ba) * 32,
              y: e.y + Math.sin(ba) * 32,
              vx: Math.cos(ba) * bSpd,
              vy: Math.sin(ba) * bSpd,
              radius: e.bossPhase === 2 ? 9.5 : 8.5,
              fromPlayer: false,
              damage: 1,
              life: 2.6,
              maxLife: 2.6,
              color: e.bossPhase === 2 ? '#FF5E3C' : PALETTE.amberGlow,
              deflected: false,
              kind: 'orb',
              trail: [],
            });
          }
          if (p.invulnTimer <= 0 && dist(e.x, e.y, p.x, p.y) <= (e.bossPhase === 2 ? 128 : 112) + p.radius * 0.6) {
            this.hurtPlayer(1, e.x, e.y);
          }
        }
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      // Phase II Twin Eclipse Cleave: active sweep hitboxes + chained reverse backhand slash + dual waves!
      if (e.bossPattern === 0) {
        const attackElapsed = e.stateDuration - e.stateTimer;
        if (attackElapsed <= 0.19) {
          this.checkWardenCleaveDamage(e, p, 1);
        }
        if (e.bossPhase === 2 && e.subBurstCount > 0) {
          e.subBurstTimer -= dt;
          if (e.subBurstTimer <= 0) {
            e.subBurstCount = 0;
            e.angle = toPlayerAngle;
            e.x += Math.cos(e.angle) * 28;
            e.y += Math.sin(e.angle) * 28;
            this.fireWardenCleave(e, p, true);
            this.spawnWardenWave(e, true);
          }
        }
        if (e.bossPhase === 2 && attackElapsed >= 0.24 && attackElapsed <= 0.46) {
          this.checkWardenCleaveDamage(e, p, 2);
        }
      }
      if (e.bossPattern === 1 && e.subBurstCount > 0) {
        e.subBurstTimer -= dt;
        if (e.subBurstTimer <= 0) {
          e.subBurstTimer = e.bossPhase === 2 ? 0.24 : 0.27;
          e.subBurstCount -= 1;
          const isP2 = e.bossPhase === 2;
          const orbCount = isP2 ? 8 : 6;
          const spinDir = e.subBurstCount % 2 === 0 ? 1 : -1;
          const rotOffset = spinDir * e.subBurstCount * 0.42 + this.time;
          for (let k = 0; k < orbCount; k++) {
            const a = rotOffset + (k / orbCount) * Math.PI * 2;
            const spd = isP2 ? 275 : 235;
            this.projectiles.push({
              id: this.nextEntityId++,
              x: e.x + Math.cos(a) * 32,
              y: e.y + Math.sin(a) * 32,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              radius: isP2 ? 10 : 9,
              fromPlayer: false,
              damage: 1,
              life: 3.4,
              maxLife: 3.4,
              color: isP2 ? (k % 2 === 0 ? '#FF5E3A' : '#FFD678') : PALETTE.amberGlow,
              deflected: false,
              kind: 'orb',
              trail: [],
            });
          }
          // Final helix pulse also launches a 3-bolt aimed ember fan toward the player!
          if (e.subBurstCount === 0) {
            const fanSpread = isP2 ? [-0.26, 0, 0.26] : [-0.22, 0.22];
            const fanSpd = isP2 ? 305 : 265;
            for (const off of fanSpread) {
              const fa = toPlayerAngle + off;
              this.projectiles.push({
                id: this.nextEntityId++,
                x: e.x + Math.cos(fa) * 34,
                y: e.y + Math.sin(fa) * 34,
                vx: Math.cos(fa) * fanSpd,
                vy: Math.sin(fa) * fanSpd,
                radius: 9.5,
                fromPlayer: false,
                damage: 1,
                life: 3.0,
                maxLife: 3.0,
                color: '#FFE291',
                deflected: false,
                kind: 'orb',
                trail: [],
              });
            }
          }
          this.sound.playBossVolley(isP2);
        }
      }

      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = e.bossPhase === 2 ? 0.42 : 0.60;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'move';
        e.attackCooldown = e.bossPhase === 2 ? 0.48 : 0.72;
      }
    }

    this.clampEnemyAndPillars(e, false);
  }

  private spawnWardenWave(e: Enemy, isSecond: boolean): void {
    const wSpd = isSecond ? 410 : 370;
    this.projectiles.push({
      id: this.nextEntityId++,
      x: e.x + Math.cos(e.angle) * 28,
      y: e.y + Math.sin(e.angle) * 28,
      vx: Math.cos(e.angle) * wSpd,
      vy: Math.sin(e.angle) * wSpd,
      radius: 22,
      fromPlayer: false,
      damage: 1,
      life: 2.3,
      maxLife: 2.3,
      color: isSecond ? '#FFD274' : '#FF6A45',
      deflected: false,
      kind: 'wave',
      trail: [],
    });
  }

  private fireWardenCleave(e: Enemy, p: Player, isSecond: boolean): void {
    this.sound.playBossCleave(isSecond, e.bossPhase === 2);
    const reach = e.bossPhase === 2 ? 176 : 152;
    this.shockwaves.push({
      x: e.x + Math.cos(e.angle) * 44,
      y: e.y + Math.sin(e.angle) * 44,
      radius: 22,
      maxRadius: reach + 8,
      alpha: 0.92,
      color: isSecond ? '#FFE4A0' : PALETTE.cinnabarBright,
      lineWidth: 6,
    });
    const sparkCount = e.bossPhase === 2 ? 10 : 6;
    for (let k = 0; k < sparkCount; k++) {
      const u = k / Math.max(1, sparkCount - 1) - 0.5;
      const a = e.angle + u * Math.PI * 0.95;
      const rx = e.x + Math.cos(a) * (reach * 0.85);
      const ry = e.y + Math.sin(a) * (reach * 0.65) - 14;
      this.particles.emit(
        rx,
        ry,
        Math.cos(a) * 140 + (this.rng() - 0.5) * 60,
        Math.sin(a) * 140 - 35,
        2.6 + this.rng() * 2.5,
        0.22,
        0.42,
        isSecond ? '#FFF0B2' : '#FF724A',
        PARTICLE_KIND_EMBER,
        1.5,
        -25
      );
    }
    this.checkWardenCleaveDamage(e, p, isSecond ? 2 : 1);
  }

  private checkWardenCleaveDamage(e: Enemy, p: Player, swingBit: 1 | 2): void {
    const mask = e.cleaveHitMask ?? 0;
    if ((mask & swingBit) !== 0 || p.invulnTimer > 0) return;
    const reach = e.bossPhase === 2 ? 176 : 152;
    const originX = e.x + Math.cos(e.angle) * 20;
    const originY = e.y + Math.sin(e.angle) * 20;
    if (isTargetHitByArc(originX, originY, e.angle, Math.PI * 0.52, reach, p.x, p.y, p.radius)) {
      e.cleaveHitMask = mask | swingBit;
      this.hurtPlayer(1, e.x, e.y);
    }
  }

  private clampEnemyAndPillars(e: Enemy, reportPillarCrash: boolean): boolean {
    let crashed = false;
    for (const pil of this.pillars) {
      const res = resolveCircleOverlap(e.x, e.y, e.radius, pil.x, pil.y, pil.radius);
      if (res.hit) {
        e.x += res.pushX;
        e.y += res.pushY;
        if (reportPillarCrash) {
          pil.chips = Math.min(2, pil.chips + 1);
          pil.hitFlash = 1;
          crashed = true;
        }
      }
    }
    if (this.roomId === 'kiln') {
      const res = resolveCircleOverlap(e.x, e.y, e.radius, KILN_PIT.x, KILN_PIT.y, KILN_PIT.innerRadius);
      if (res.hit) {
        e.x += res.pushX;
        e.y += res.pushY;
      }
    }
    if (this.roomId === 'shrine') {
      const res = resolveCircleOverlap(e.x, e.y, e.radius, SHRINE_ALTAR.x, SHRINE_ALTAR.y, SHRINE_ALTAR.radius);
      if (res.hit) {
        e.x += res.pushX;
        e.y += res.pushY;
      }
    }
    const clamped = clampToArena(e.x, e.y, e.radius);
    e.x = clamped.x;
    e.y = clamped.y;
    if (reportPillarCrash && clamped.hitWall) {
      crashed = true;
    }
    return crashed;
  }

  private damageEnemy(
    e: Enemy,
    amount: number,
    srcX: number,
    srcY: number,
    heavy: boolean,
    wasParry: boolean,
    katana?: { comboStep: 1 | 2 | 3; cutAngle: number }
  ): void {
    if (e.state === 'ko' || (e.kind === 'warden' && (e.state === 'spawn' || e.state === 'evolve'))) return;
    const willKill = e.hp - amount <= 0;
    e.hp -= amount;
    e.hitFlash = 1;

    const n = normalizeVec(e.x - srcX, e.y - srcY);
    const kb = e.kind === 'warden' ? (heavy ? 70 : 35) : heavy ? 280 : 185;
    e.vx += n.x * kb;
    e.vy += n.y * kb;

    const armored = e.kind === 'warden' || e.kind === 'ram' || wasParry;
    if (katana) {
      const pan = Math.max(-0.7, Math.min(0.7, (e.x - ARENA_CX) / 480));
      this.sound.playKatanaSlice({
        heavy,
        armored,
        isKill: willKill,
        pan,
        comboStep: katana.comboStep,
      });
      this.slashCuts.push({
        x: e.x,
        y: e.y - (e.kind === 'warden' ? 22 : 12),
        angle: katana.cutAngle,
        length: heavy || willKill ? (e.kind === 'warden' ? 124 : 98) : e.kind === 'warden' ? 96 : 74,
        width: heavy || willKill ? 6.2 : 4.4,
        life: willKill ? 0.22 : 0.17,
        maxLife: willKill ? 0.22 : 0.17,
        color: heavy || willKill ? '#FFE399' : '#FFF7E0',
        isKill: willKill,
      });
      // Razor exit-spray sparks along the katana's slicing trajectory
      this.particles.burst(
        e.x,
        e.y - 10,
        willKill ? 10 : 6,
        140,
        320,
        '#FFFFFF',
        heavy ? PALETTE.cinnabarBright : '#FFD478',
        1.8,
        4.0,
        0.12,
        0.26,
        PARTICLE_KIND_SPARK,
        katana.cutAngle,
        0.42
      );
    } else {
      this.sound.playHit(heavy || wasParry, armored);
    }

    this.particles.burst(
      e.x,
      e.y,
      heavy || wasParry ? 14 : 7,
      70,
      230,
      wasParry ? PALETTE.brassBright : '#FFF3D6',
      PALETTE.cinnabarBright,
      2.2,
      5.5,
      0.16,
      0.38,
      PARTICLE_KIND_SPARK,
      Math.atan2(n.y, n.x),
      1.2
    );

    if (heavy || wasParry || (katana && willKill)) {
      this.hitstop = Math.max(this.hitstop, wasParry ? 0.058 : 0.042);
      this.trauma = Math.min(1, this.trauma + (wasParry ? 0.36 : 0.25));
    } else if (katana) {
      this.hitstop = Math.max(this.hitstop, 0.018);
      this.trauma = Math.min(1, this.trauma + 0.11);
    } else {
      this.trauma = Math.min(1, this.trauma + 0.1);
    }

    this.addCallout(
      e.x + (Math.random() - 0.5) * 14,
      e.y - e.radius - 10,
      `${amount}`,
      wasParry ? PALETTE.brassBright : heavy ? '#FFE6A8' : PALETTE.ivory,
      wasParry ? 1.25 : heavy ? 1.1 : 0.92
    );

    if (e.hp <= 0) {
      e.hp = 0;
      e.state = 'ko';
      e.koTimer = 0.35;
      e.hasToken = false;
      this.enemiesDefeated += 1;
      if (katana) {
        this.swingKills += 1;
      }
      if (e.elite) {
        this.elitesDefeated += 1;
      }
      this.comboCount += 1;
      if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
      this.comboTimer = 3.2;
      if (this.comboCount > 0 && this.comboCount % 5 === 0) {
        this.sound.playComboMilestone(this.comboCount);
        this.addCallout(this.player.x, this.player.y - 50, `${this.comboCount}× Streak!`, '#FFE291', 1.15);
      }

      // Finisher KOs feed nearby lit braziers (boosted by Iron Bastion resonance)
      if (heavy) {
        const fuelBonus = this.stats.ironBastion ? 15 : 6;
        for (const b of this.braziers) {
          if (b.lit && b.fuel < 100 && dist(e.x, e.y, b.x, b.y) <= 280) {
            b.fuel = Math.min(100, b.fuel + fuelBonus);
            b.pulse = Math.max(b.pulse, 0.45);
          }
        }
      }

      // Sizzling steam puffs when fiery KOs occur in Sunken Cloister shallow pools
      if (this.roomId === 'cloister' && isInCloisterWater(e.x, e.y)) {
        this.particles.burst(e.x, e.y, 10, 28, 95, 'rgba(218, 240, 240, 0.72)', 'rgba(136, 208, 200, 0.42)', 5, 10, 0.25, 0.55, PARTICLE_KIND_SMOKE);
      }

      const lit = countLitBraziers(this.braziers);
      const pts = calculateKillScore(
        getEnemyBasePoints(e.kind),
        lit,
        this.difficulty,
        this.comboCount,
        wasParry,
        calculateVowMultiplier(this.runVows),
        Boolean(e.elite)
      );
      this.score += pts;

      if (e.kind === 'warden') {
        this.spawnCinders(e.x, e.y, 10);
      } else if (e.elite) {
        this.spawnCinders(e.x, e.y, 4);
      }

      this.addDecal(e.x, e.y + 6, e.kind === 'warden' ? 56 : 18, 'scorch');
      if (e.kind === 'warden') {
        this.sound.playBossDefeat();
      } else {
        this.sound.playEnemyKo();
      }
      this.hitstop = Math.max(this.hitstop, e.kind === 'warden' ? 0.08 : 0.042);
      this.trauma = Math.min(1, this.trauma + (e.kind === 'warden' ? 0.7 : 0.22));
      this.particles.burst(e.x, e.y, e.kind === 'warden' ? 36 : 16, 50, 210, PALETTE.brassBright, PALETTE.cinnabar, 3, 7, 0.25, 0.58, PARTICLE_KIND_SHARD);
      this.particles.burst(e.x, e.y, 8, 20, 80, '#444E61', '#222836', 6, 11, 0.35, 0.65, PARTICLE_KIND_SMOKE);
    }
  }

  private hurtPlayer(amount: number, srcX: number, srcY: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.defeatDelay > 0) return;

    if (p.bastionWardReady && amount > 0) {
      p.bastionWardReady = false;
      p.invulnTimer = 0.95;
      p.hitFlash = 0.6;
      const n = normalizeVec(p.x - srcX, p.y - srcY);
      p.vx += n.x * 230;
      p.vy += n.y * 230;
      this.hitstop = 0.055;
      this.trauma = Math.min(1, this.trauma + 0.3);
      this.sound.playBastionWardBreak();
      this.shockwaves.push({
        x: p.x,
        y: p.y,
        radius: 18,
        maxRadius: 135,
        alpha: 0.95,
        color: '#F3C874',
        lineWidth: 5,
      });
      this.particles.burst(p.x, p.y, 16, 75, 220, '#F3C874', PALETTE.ivory, 2.5, 5.5, 0.2, 0.45, PARTICLE_KIND_SPARK);
      this.addCallout(p.x, p.y - 38, 'Bastion Ward!', '#F3C874', 1.15);
      this.emitHud(true);
      return;
    }

    p.hp = applyPlayerDamage(p.hp, amount);
    this.damageTaken += amount;
    p.invulnTimer = 1.05;
    p.hitFlash = 1;
    p.parryStreak = 0;
    this.damagePulse = 1;
    this.comboCount = 0;

    const n = normalizeVec(p.x - srcX, p.y - srcY);
    p.vx += n.x * 290;
    p.vy += n.y * 290;
    p.squashX = 1.24;
    p.squashY = 0.78;

    this.hitstop = 0.068;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.sound.playPlayerHurt();
    this.particles.burst(p.x, p.y, 16, 60, 210, PALETTE.cinnabarBright, PALETTE.ivory, 2.5, 6, 0.2, 0.45, PARTICLE_KIND_SPARK);

    if (isPlayerDefeated(p.hp)) {
      this.defeatDelay = 0.55;
      this.trauma = 0.85;
    }
    this.emitHud(true);
  }

  // ---- Projectiles, Shockwaves, Leaves, Callouts ----

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      proj.trail.push({ x: proj.x, y: proj.y });
      if (proj.trail.length > 7) proj.trail.shift();

      if (proj.kind === 'orb') {
        const ang = Math.atan2(proj.vy, proj.vx);
        const bx = proj.x - Math.cos(ang) * proj.radius * 0.7;
        const by = proj.y - Math.sin(ang) * proj.radius * 0.7;
        this.particles.emit(
          bx + (this.rng() - 0.5) * 8,
          by + (this.rng() - 0.5) * 8,
          -proj.vx * 0.14 + (this.rng() - 0.5) * 48,
          -proj.vy * 0.14 - 22 + (this.rng() - 0.5) * 42,
          2.2 + this.rng() * 2.4,
          0.18,
          0.34,
          proj.deflected ? PALETTE.brassBright : this.rng() < 0.55 ? '#FF6A3A' : '#FFD478',
          PARTICLE_KIND_EMBER,
          1.8,
          -15
        );
        if (this.rng() < 0.45) {
          this.particles.emit(
            bx,
            by,
            -proj.vx * 0.08 + (this.rng() - 0.5) * 24,
            -proj.vy * 0.08 - 18,
            3.2 + this.rng() * 2.8,
            0.22,
            0.4,
            '#3C2A32',
            PARTICLE_KIND_SMOKE,
            2.2,
            -12
          );
        }
      } else if (proj.kind === 'wave' && this.rng() < 0.75) {
        const ang = Math.atan2(proj.vy, proj.vx);
        const side = this.rng() < 0.5 ? 1 : -1;
        const tipX = proj.x + Math.cos(ang + side * 1.15) * proj.radius * 1.5;
        const tipY = proj.y + Math.sin(ang + side * 1.15) * proj.radius * 1.5;
        this.particles.emit(
          tipX,
          tipY,
          -proj.vx * 0.15 + (this.rng() - 0.5) * 50,
          -proj.vy * 0.15 + (this.rng() - 0.5) * 50,
          2.2 + this.rng() * 2,
          0.16,
          0.3,
          proj.deflected ? '#FFF3C4' : '#FF7648',
          PARTICLE_KIND_EMBER,
          1.5,
          -10
        );
      }

      const outOfBounds =
        proj.x < ARENA_LEFT - 12 ||
        proj.x > ARENA_RIGHT + 12 ||
        proj.y < ARENA_TOP - 12 ||
        proj.y > ARENA_BOTTOM + 12;
      if (proj.life <= 0 || outOfBounds) {
        if (outOfBounds && proj.kind === 'dart') {
          this.sound.playArcherRocketImpact((proj.x - ARENA_CX) / 480, false);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // Blocked by courtyard stone pillars
      let hitPillar = false;
      for (const pil of this.pillars) {
        const blockDist = proj.kind === 'wave' ? pil.radius + proj.radius * 0.55 : pil.radius + proj.radius;
        if (dist(proj.x, proj.y, pil.x, pil.y) <= blockDist) {
          pil.hitFlash = 0.6;
          this.particles.burst(
            proj.x,
            proj.y,
            proj.kind === 'orb' ? 11 : 5,
            35,
            155,
            proj.kind === 'orb' ? '#FF7842' : proj.color,
            proj.kind === 'orb' ? '#FFE298' : PALETTE.ivoryMuted,
            2.2,
            4.8,
            0.16,
            0.34,
            proj.kind === 'orb' ? PARTICLE_KIND_EMBER : PARTICLE_KIND_SPARK
          );
          if (proj.kind === 'dart') {
            this.sound.playArcherRocketImpact((proj.x - ARENA_CX) / 480, true);
          }
          hitPillar = true;
          break;
        }
      }
      if (hitPillar) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.fromPlayer) {
        if (proj.kind === 'wind') {
          for (const e of this.enemies) {
            if (e.state === 'ko' || proj.hitEnemyIds?.has(e.id)) continue;
            if (isCrescentWaveHit(proj.x, proj.y, proj.vx, proj.vy, proj.radius, e.x, e.y, e.radius + 4)) {
              proj.hitEnemyIds?.add(e.id);
              this.damageEnemy(e, proj.damage, proj.x, proj.y, false, false);
            }
          }
        } else {
          let hitEnemy = false;
          for (const e of this.enemies) {
            if (e.state === 'ko') continue;
            const hitE =
              proj.kind === 'wave'
                ? isCrescentWaveHit(proj.x, proj.y, proj.vx, proj.vy, proj.radius, e.x, e.y, e.radius + 4)
                : dist(proj.x, proj.y, e.x, e.y) <= e.radius + proj.radius + 4;
            if (hitE) {
              this.damageEnemy(e, proj.damage, proj.x, proj.y, true, true);
              hitEnemy = true;
              break;
            }
          }
          if (hitEnemy) {
            this.projectiles.splice(i, 1);
          }
        }
      } else {
        const hitsPlayer =
          proj.kind === 'wave'
            ? isCrescentWaveHit(proj.x, proj.y, proj.vx, proj.vy, proj.radius, p.x, p.y, p.radius)
            : dist(proj.x, proj.y, p.x, p.y) <= p.radius + proj.radius;
        if (hitsPlayer) {
          if (p.dashTimer > 0 && p.graceTimer <= 0) {
            // Resonance Grace dodge through projectile!
            p.graceTimer = 0.45;
            p.dashCooldown = 0;
            this.sound.playGrace();
            this.addCallout(p.x, p.y - 34, 'Grace', PALETTE.brassBright, 0.95);
            continue;
          }
          if (p.invulnTimer <= 0) {
            if (proj.kind === 'dart') {
              this.sound.playArcherRocketImpact((proj.x - ARENA_CX) / 480, false);
            } else if (proj.kind === 'orb') {
              this.particles.burst(proj.x, proj.y, 10, 45, 165, '#FF6838', '#FFE49E', 2.4, 5, 0.18, 0.36, PARTICLE_KIND_EMBER);
            }
            this.hurtPlayer(proj.damage, proj.x, proj.y);
            this.projectiles.splice(i, 1);
          }
        }
      }
    }
  }

  private spawnCinders(x: number, y: number, count: number): void {
    const clampedCount = Math.min(12, Math.max(1, count));
    for (let i = 0; i < clampedCount; i++) {
      const ang = (i / clampedCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const spd = 95 + Math.random() * 115;
      this.cinderDrops.push({
        id: this.nextEntityId++,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        value: 1,
        life: 16,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  private collectAllCinders(): void {
    if (this.cinderDrops.length === 0) return;
    let total = 0;
    for (const drop of this.cinderDrops) {
      total += drop.value;
    }
    this.cinderDrops = [];
    if (total <= 0) return;
    this.cindersCollectedMidRun += total;
    this.profile.cinders += total;
    this.saveProfile();
    this.sound.playCinderPickup(this.cinderChimeStep++);
    this.addCallout(
      this.player.x,
      this.player.y - 34,
      `+${total} Cinder${total > 1 ? 's' : ''}`,
      PALETTE.brassBright,
      1.0
    );
    this.emitHud(true);
  }

  private updateCinderDrops(dt: number): void {
    if (this.cinderDrops.length === 0) return;
    const p = this.player;
    let collected = 0;
    for (let i = this.cinderDrops.length - 1; i >= 0; i--) {
      const drop = this.cinderDrops[i];
      drop.life -= dt;
      drop.bobPhase += dt * 4.5;
      if (drop.life <= 0) {
        this.cinderDrops.splice(i, 1);
        continue;
      }

      const magnetRadius = 195 + getUpgradeRank(this.profile.upgrades, 'cinder_vessel') * 48;
      const d = dist(drop.x, drop.y, p.x, p.y);
      if (d < magnetRadius) {
        const n = normalizeVec(p.x - drop.x, p.y - drop.y);
        const pull = 360 + (1 - d / magnetRadius) * 440;
        drop.vx = damp(drop.vx, n.x * pull, 10, dt);
        drop.vy = damp(drop.vy, n.y * pull, 10, dt);
      } else {
        drop.vx = damp(drop.vx, 0, 5.5, dt);
        drop.vy = damp(drop.vy, 0, 5.5, dt);
      }

      drop.x = clamp(drop.x + drop.vx * dt, ARENA_LEFT + 14, ARENA_RIGHT - 14);
      drop.y = clamp(drop.y + drop.vy * dt, ARENA_TOP + 14, ARENA_BOTTOM - 14);

      if (d <= p.radius + 18) {
        collected += drop.value;
        this.particles.burst(
          drop.x,
          drop.y,
          5,
          35,
          110,
          PALETTE.brassBright,
          '#FFF5D0',
          1.8,
          3.8,
          0.15,
          0.32,
          PARTICLE_KIND_EMBER
        );
        this.cinderDrops.splice(i, 1);
      }
    }

    if (collected > 0) {
      this.cindersCollectedMidRun += collected;
      this.profile.cinders += collected;
      this.saveProfile();
      this.sound.playCinderPickup(this.cinderChimeStep++);
      this.addCallout(
        p.x,
        p.y - 30,
        `+${collected} Cinder${collected > 1 ? 's' : ''}`,
        PALETTE.brassBright,
        0.92
      );
      this.emitHud(true);
    }
  }

  private updateShockwaves(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.radius = damp(s.radius, s.maxRadius, 10, dt);
      s.alpha -= dt * 3.1;
      if (s.alpha <= 0) this.shockwaves.splice(i, 1);
    }
  }

  private updateSlashCuts(dt: number): void {
    for (let i = this.slashCuts.length - 1; i >= 0; i--) {
      const c = this.slashCuts[i];
      c.life -= dt;
      if (c.life <= 0) this.slashCuts.splice(i, 1);
    }
  }

  private updateDecals(dt: number): void {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      if (d.life <= 0) this.decals.splice(i, 1);
    }
  }

  private updateLeaves(dt: number): void {
    for (const l of this.leaves) {
      l.swayPhase += dt * 1.8;
      l.x += (l.vx + Math.sin(l.swayPhase) * 16) * dt;
      l.y += l.vy * dt;
      l.rot += l.vRot * dt;
      // Gently settle horizontal velocity back toward breeze
      l.vx = damp(l.vx, 22, 1.4, dt);
      l.vy = damp(l.vy, 16, 1.4, dt);

      if (l.x > WORLD_W + 20) l.x = -20;
      if (l.y > WORLD_H + 20) l.y = -20;
    }
  }

  private scatterLeaves(x: number, y: number, radius: number, force: number): void {
    for (const l of this.leaves) {
      const d = dist(x, y, l.x, l.y);
      if (d < radius) {
        const n = normalizeVec(l.x - x, l.y - y);
        const k = 1 - d / radius;
        l.vx += n.x * force * k;
        l.vy += n.y * force * k;
        l.vRot += (Math.random() - 0.5) * 6 * k;
      }
    }
  }

  private addCallout(x: number, y: number, text: string, color: string, scale = 1): void {
    this.callouts.push({
      x,
      y,
      vy: -52,
      text,
      color,
      life: 0.65,
      maxLife: 0.65,
      scale,
    });
  }

  private updateCallouts(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      c.vy *= Math.exp(-3.5 * dt);
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  // ---- Render ----

  private renderFrame(): void {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.renderer.renderFullBleedBackdrop(ctx, this.canvas.width, this.canvas.height);

    ctx.setTransform(
      this.viewScale * this.dpr,
      0,
      0,
      this.viewScale * this.dpr,
      this.viewOffsetX * this.dpr,
      this.viewOffsetY * this.dpr
    );

    const shakeScale = this.reducedShake ? 0.22 : 1.0;
    const shakeMag = this.trauma * this.trauma * 15 * shakeScale;
    const shakeX = (Math.random() * 2 - 1) * shakeMag;
    const shakeY = (Math.random() * 2 - 1) * shakeMag;
    const lowHpPulse =
      this.player.hp === 1 ? 0.55 + 0.45 * Math.sin(this.time * 7) : 0;

    const halfTrans = this.roomTransitionDuration * 0.5;
    const transitionAlpha =
      this.roomTransitionTimer > 0
        ? clamp(1 - Math.abs(this.roomTransitionTimer - halfTrans) / halfTrans, 0, 1)
        : 0;
    const litCount = countLitBraziers(this.braziers);
    const sanctumShadow =
      this.roomId === 'sanctum' && litCount < SANCTUM_DAIS.minLitForLight
        ? clamp((SANCTUM_DAIS.minLitForLight - litCount) / SANCTUM_DAIS.minLitForLight, 0, 1)
        : 0;

    this.renderer.render(ctx, {
      time: this.time,
      isTitle: this.phase === 'title',
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      shakeX,
      shakeY,
      player: this.player,
      pillars: this.pillars,
      braziers: this.braziers,
      enemies: this.enemies,
      projectiles: this.projectiles,
      shockwaves: this.shockwaves,
      slashCuts: this.slashCuts,
      decals: this.decals,
      callouts: this.callouts,
      leaves: this.leaves,
      particles: this.particles,
      litCount,
      lowHpPulse,
      mouseWorldX: this.mouseWorldX,
      mouseWorldY: this.mouseWorldY,
      mouseAimActive: this.mouseActive,
      bossTension: this.bossTension,
      bossPhase2: this.enemies.some((e) => e.kind === 'warden' && e.state !== 'ko' && e.bossPhase === 2),
      bossIntroActive: this.enemies.some((e) => e.kind === 'warden' && (e.state === 'spawn' || e.state === 'evolve')),
      roomId: this.roomId,
      openGates: this.openGates,
      kilnTelegraph: this.kilnTelegraph,
      kilnAuraActive: this.kilnAuraActive,
      shrineUsed: this.shrineUsed,
      sanctumShadow,
      roomTransitionAlpha: transitionAlpha,
      censerId: this.phase === 'title' ? this.profile.equippedCenser : this.runCenserId,
      dashCooldownMax: this.stats.dashCooldown,
      parryCooldownMax: this.stats.parryCooldown,
      cinderDrops: this.cinderDrops,
    });
  }

  // ---- Throttled HUD Snapshots ----

  private emitHud(force: boolean): void {
    const lit = countLitBraziers(this.braziers);
    const living = this.enemies.filter((e) => e.state !== 'ko');
    const boss = living.find((e) => e.kind === 'warden') ?? null;

    const snap: HudSnapshot = {
      phase: this.phase,
      difficulty: this.difficulty,
      hp: Math.round(this.player.hp),
      maxHp: Math.round(this.player.maxHp),
      ghostHp: Number(this.player.ghostHp.toFixed(1)),
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      wave: this.wave,
      totalWaves: TOTAL_WAVES,
      endless: this.endless,
      enemiesRemaining: living.length + this.pendingSpawns.length,
      braziersLit: lit,
      multiplier: calculateWarmthMultiplier(lit),
      muted: this.sound.isMuted(),
      reducedShake: this.reducedShake,
      dashReadyPct: clamp(1 - this.player.dashCooldown / this.stats.dashCooldown, 0, 1),
      parryReadyPct: clamp(1 - this.player.parryCooldown / this.stats.parryCooldown, 0, 1),
      bastionWardReady: this.player.bastionWardReady,
      relics: [...this.relics],
      resonances: getActiveResonances(this.relics),
      draftChoices: this.draftChoices,
      bossActive: Boolean(boss),
      bossName: 'Eclipse Warden',
      bossHp: boss ? Math.round(boss.hp) : 0,
      bossMaxHp: boss ? Math.round(boss.maxHp) : 0,
      bossGhostHp: boss ? Math.round(boss.ghostHp) : 0,
      bossPhase: boss ? boss.bossPhase : 1,
      waveBanner: this.waveBanner,
      waveBannerSubtitle: this.waveBannerSubtitle,
      waveBannerTone: this.waveBannerTone,
      comboCount: this.comboCount,
      maxCombo: this.maxCombo,
      lowHp: this.player.hp === 1,
      damagePulse: this.damagePulse,
      mouseAimActive: this.mouseActive,
      gamepadConnected: this.gamepadConnected,
      endRun: this.endRun,
      roomId: this.roomId,
      roomName: ROOM_CATALOG[this.roomId].name,
      roomNumber: this.roomNumber,
      totalRooms: TOTAL_ROOMS,
      gatesOpen: this.openGates.length > 0,
      shrineActive: this.roomId === 'shrine' && !this.shrineUsed,
      shrineInRange: this.isShrineInRange(),
      kilnAuraActive: this.kilnAuraActive,
      braziersTotal: this.braziers.length,
      cinders: this.profile.cinders,
      censerId: this.phase === 'title' ? this.profile.equippedCenser : this.runCenserId,
      unlockedCensers: [...this.profile.unlockedCensers],
      activeVows: [...this.profile.activeVows],
      upgrades: { ...this.profile.upgrades },
      sanctuaryStats: { ...this.profile.stats },
    };

    const key = [
      snap.phase,
      snap.difficulty,
      snap.hp,
      snap.maxHp,
      snap.score,
      snap.wave,
      snap.roomId,
      snap.roomNumber,
      snap.gatesOpen ? 1 : 0,
      snap.shrineActive ? 1 : 0,
      snap.shrineInRange ? 1 : 0,
      snap.kilnAuraActive ? 1 : 0,
      snap.enemiesRemaining,
      snap.braziersLit,
      snap.braziersTotal,
      snap.muted ? 1 : 0,
      snap.reducedShake ? 1 : 0,
      snap.bastionWardReady ? 1 : 0,
      Math.round(snap.dashReadyPct * 10),
      Math.round(snap.parryReadyPct * 10),
      snap.bossHp,
      Math.round(snap.bossGhostHp),
      snap.bossPhase,
      snap.waveBanner,
      snap.waveBannerTone,
      snap.comboCount,
      snap.mouseAimActive ? 1 : 0,
      snap.gamepadConnected ? 1 : 0,
      snap.relics.length,
      snap.resonances.length,
      snap.cinders,
      snap.censerId,
      snap.unlockedCensers.length,
      snap.activeVows.join(','),
      JSON.stringify(snap.upgrades),
      snap.endRun ? snap.endRun.outcome : '',
    ].join('|');

    if (force || key !== this.lastHudKey) {
      this.lastHudKey = key;
      this.onHudChange(snap);
    }
  }
}
