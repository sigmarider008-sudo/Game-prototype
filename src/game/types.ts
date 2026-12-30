export type GamePhase = 'title' | 'playing' | 'paused' | 'draft' | 'gameover' | 'victory';

export type DifficultyId = 'kindled' | 'standard' | 'eclipse';

export type CenserId = 'pilgrim' | 'twin' | 'bronze';

export type VowId = 'dimming_night' | 'fragile_seal' | 'fierce_tide' | 'silent_chime';

export type ResonanceId = 'blazing_hearth' | 'golden_volley' | 'gale_bell' | 'iron_bastion';

export type SanctuaryUpgradeId = 'kindled_wick' | 'bell_harmonics' | 'cinder_vessel';

export type EnemyKind = 'wisp' | 'archer' | 'ram' | 'snuffer' | 'warden';

export type RelicId =
  | 'iron_clapper'
  | 'ginkgo_stride'
  | 'brass_ward'
  | 'saffron_oil'
  | 'twin_chime'
  | 'hearth_mender'
  | 'ember_edge'
  | 'temple_echo';

export interface Vec2 {
  x: number;
  y: number;
}

export type RoomId = 'courtyard' | 'cloister' | 'belfries' | 'kiln' | 'shrine' | 'sanctum';

export interface RoomGate {
  dir: 'north' | 'east';
  x: number;
  y: number;
  targetRoom: RoomId;
  label: string;
  tag: string;
  accentHex: string;
}

export interface Pillar {
  id: number;
  x: number;
  y: number;
  radius: number;
  chips: number;
  hitFlash: number;
  kind?: 'stone' | 'bell';
  bellCooldown?: number;
  bellSwing?: number;
}

export interface Brazier {
  id: number;
  x: number;
  y: number;
  radius: number;
  lit: boolean;
  /** 0..100 fuel remaining while lit */
  fuel: number;
  /** 0..1 ignite pulse visual */
  pulse: number;
  /** being drained by a snuffer */
  snuffProgress: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  startingHp: number;
  enemyHpScale: number;
  enemySpeedScale: number;
  spawnCountScale: number;
  scoreScale: number;
  brazierDrainScale: number;
}

export interface RelicDef {
  id: RelicId;
  name: string;
  effect: string;
  glyph: 'bell' | 'leaf' | 'shield' | 'flame' | 'twin' | 'seal' | 'blade' | 'ring';
}

export interface CenserDef {
  id: CenserId;
  name: string;
  tagline: string;
  effect: string;
  cost: number;
  accentHex: string;
  swingColor: string;
  swingMidColor: string;
}

export interface VowDef {
  id: VowId;
  name: string;
  effect: string;
  bonusPct: number;
}

export interface ResonanceDef {
  id: ResonanceId;
  name: string;
  pair: [RelicId, RelicId];
  effect: string;
  accentHex: string;
}

export interface SanctuaryUpgradeDef {
  id: SanctuaryUpgradeId;
  name: string;
  effect: string;
  maxRank: number;
  costs: number[];
}

export interface SanctuaryStats {
  totalRuns: number;
  victories: number;
  totalParries: number;
  bestEndlessRoom: number;
}

export interface SanctuaryProfile {
  cinders: number;
  unlockedCensers: CenserId[];
  equippedCenser: CenserId;
  activeVows: VowId[];
  upgrades: Partial<Record<SanctuaryUpgradeId, number>>;
  stats: SanctuaryStats;
}

export interface PlayerStats {
  censerId: CenserId;
  maxHp: number;
  moveSpeed: number;
  attackDamage: number;
  attackRange: number;
  attackArc: number;
  swingDurationScale: number;
  dashCooldown: number;
  dashSpeed: number;
  parryRadius: number;
  parryCooldown: number;
  brazierDrainMult: number;
  brazierIgniteBlast: boolean;
  twinParrySplit: boolean;
  dashEchoBurst: boolean;
  comboBurnBonus: boolean;
  parryHealsOnStreak: boolean;
  blazingHearth: boolean;
  goldenVolley: boolean;
  galeBell: boolean;
  ironBastion: boolean;
  cinderGainMult: number;
}

export interface WaveEntry {
  kind: EnemyKind;
  delay: number;
}

export interface WavePlan {
  wave: number;
  isBoss: boolean;
  attackTokenCap: number;
  entries: WaveEntry[];
}

export interface SlashSwing {
  active: boolean;
  comboStep: 1 | 2 | 3;
  phase: 'windup' | 'active' | 'recovery';
  timer: number;
  duration: number;
  angle: number;
  sweepDir: 1 | -1;
  range: number;
  arc: number;
  damage: number;
  hitIds: Set<number>;
  isDashStrike: boolean;
  isEmpowered?: boolean;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  facingX: number;
  hp: number;
  maxHp: number;
  /** delayed visual ghost HP for drain bar */
  ghostHp: number;
  invulnTimer: number;
  hitFlash: number;
  squashX: number;
  squashY: number;
  gaitPhase: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  dashBuffer: number;
  attackBuffer: number;
  parryBuffer: number;
  comboStep: 0 | 1 | 2 | 3;
  comboResetTimer: number;
  parryTimer: number;
  parryCooldown: number;
  parryRadius: number;
  parryStreak: number;
  swing: SlashSwing;
  scarf: Vec2[];
  afterimages: Array<{ x: number; y: number; alpha: number; angle: number }>;
  graceTimer: number;
  empoweredStrikeTimer: number;
  bastionWardReady: boolean;
}

export type EnemyState =
  | 'spawn'
  | 'evolve'
  | 'move'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'stunned'
  | 'ko';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  elite?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  speed: number;
  state: EnemyState;
  stateTimer: number;
  stateDuration: number;
  angle: number;
  targetX: number;
  targetY: number;
  targetBrazierId: number | null;
  hasToken: boolean;
  hitFlash: number;
  koTimer: number;
  koAngle: number;
  bobPhase: number;
  bossPattern: 0 | 1 | 2;
  bossPhase: 1 | 2;
  attackCooldown: number;
  damageFlashTimer: number;
  subBurstCount: number;
  subBurstTimer: number;
  leapStartX: number;
  leapStartY: number;
  cleaveHitMask?: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fromPlayer: boolean;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  deflected: boolean;
  kind: 'dart' | 'orb' | 'wave' | 'wind';
  trail: Vec2[];
  hitEnemyIds?: Set<number>;
}

export interface CinderDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
  bobPhase: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
  dashed?: boolean;
}

export interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface SlashCut {
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  life: number;
  maxLife: number;
  color: string;
  isKill: boolean;
}

export interface Leaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  swayPhase: number;
  hue: 'gold' | 'amber' | 'ochre';
}

export type RunRank = 'S' | 'A' | 'B' | 'C';

export interface ScorchDecal {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'scorch' | 'crack';
}

export interface EndRunSnapshot {
  outcome: 'victory' | 'gameover';
  rank: RunRank;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  waveReached: number;
  totalWaves: number;
  enemiesDefeated: number;
  parriesLanded: number;
  maxCombo: number;
  elapsedSeconds: number;
  damageTaken: number;
  bossHpPctRemaining: number;
  difficulty: DifficultyId;
  endlessWave: number;
  cindersEarned: number;
  totalCinders: number;
  censerId: CenserId;
  activeVows: VowId[];
  resonances: ResonanceId[];
}

export interface HudSnapshot {
  phase: GamePhase;
  difficulty: DifficultyId;
  hp: number;
  maxHp: number;
  ghostHp: number;
  score: number;
  bestScore: number;
  wave: number;
  totalWaves: number;
  endless: boolean;
  enemiesRemaining: number;
  braziersLit: number;
  multiplier: number;
  muted: boolean;
  reducedShake: boolean;
  dashReadyPct: number;
  parryReadyPct: number;
  bastionWardReady: boolean;
  relics: RelicId[];
  resonances: ResonanceId[];
  draftChoices: RelicDef[];
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossGhostHp: number;
  bossPhase: 1 | 2;
  waveBanner: string;
  waveBannerSubtitle: string;
  waveBannerTone: 'wave' | 'boss' | 'phase2';
  comboCount: number;
  maxCombo: number;
  mouseAimActive: boolean;
  gamepadConnected: boolean;
  lowHp: boolean;
  damagePulse: number;
  endRun: EndRunSnapshot | null;
  roomId: RoomId;
  roomName: string;
  roomNumber: number;
  totalRooms: number;
  gatesOpen: boolean;
  shrineActive: boolean;
  shrineInRange: boolean;
  kilnAuraActive: boolean;
  braziersTotal: number;
  cinders: number;
  censerId: CenserId;
  unlockedCensers: CenserId[];
  activeVows: VowId[];
  upgrades: Partial<Record<SanctuaryUpgradeId, number>>;
  sanctuaryStats: SanctuaryStats;
}
