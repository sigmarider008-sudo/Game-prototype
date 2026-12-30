import type {
  Brazier,
  CenserDef,
  CenserId,
  DifficultyConfig,
  DifficultyId,
  Pillar,
  RelicDef,
  RelicId,
  ResonanceDef,
  ResonanceId,
  SanctuaryUpgradeDef,
  SanctuaryUpgradeId,
  VowDef,
  VowId,
} from './types';

export const WORLD_W = 1280;
export const WORLD_H = 720;

export const ARENA_MARGIN_X = 84;
export const ARENA_MARGIN_Y = 66;
export const ARENA_LEFT = ARENA_MARGIN_X;
export const ARENA_RIGHT = WORLD_W - ARENA_MARGIN_X;
export const ARENA_TOP = ARENA_MARGIN_Y;
export const ARENA_BOTTOM = WORLD_H - ARENA_MARGIN_Y;
export const ARENA_CX = WORLD_W / 2;
export const ARENA_CY = WORLD_H / 2;

export const TOTAL_WAVES = 3;
export const MAX_PARTICLES = 320;
export const STORAGE_BEST_KEY = 'cinderbell_best_score_v1';
export const STORAGE_MUTED_KEY = 'cinderbell_muted_v1';
export const STORAGE_REDUCED_SHAKE_KEY = 'cinderbell_reduced_shake_v1';
export const STORAGE_PROFILE_KEY = 'cinderbell_profile_v1';

/** Warm hand-painted twilight temple courtyard palette (60-30-10 discipline) */
export const PALETTE = {
  nightOuter: '#141923',
  slateDark: '#1E2534',
  slateMid: '#283142',
  slateStone: '#323C4F',
  slateLight: '#455068',
  moss: '#3E5E52',
  mossLight: '#547C6A',
  ivory: '#F3EBDC',
  ivoryMuted: '#C7BDA9',
  brass: '#E5A93C',
  brassBright: '#F8D47A',
  brassDeep: '#9B6B22',
  cinnabar: '#D94E3B',
  cinnabarBright: '#F2735B',
  cinnabarDeep: '#8E2B20',
  jade: '#4F9E8C',
  jadeBright: '#7CD0BA',
  ink: '#121620',
  amberGlow: '#F59E2D',
  telegraphRed: '#EC5840',
  telegraphOchre: '#F2B84B',
} as const;

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  kindled: {
    id: 'kindled',
    label: 'Kindled',
    startingHp: 6,
    enemyHpScale: 0.85,
    enemySpeedScale: 0.9,
    spawnCountScale: 0.85,
    scoreScale: 0.85,
    brazierDrainScale: 0.75,
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    startingHp: 5,
    enemyHpScale: 1.0,
    enemySpeedScale: 1.0,
    spawnCountScale: 1.0,
    scoreScale: 1.0,
    brazierDrainScale: 1.0,
  },
  eclipse: {
    id: 'eclipse',
    label: 'Eclipse',
    startingHp: 4,
    enemyHpScale: 1.2,
    enemySpeedScale: 1.12,
    spawnCountScale: 1.18,
    scoreScale: 1.35,
    brazierDrainScale: 1.25,
  },
};

export const RELIC_CATALOG: Record<RelicId, RelicDef> = {
  iron_clapper: {
    id: 'iron_clapper',
    name: 'Iron Clapper',
    effect: '+28% censer damage and wider strike arc',
    glyph: 'bell',
  },
  ginkgo_stride: {
    id: 'ginkgo_stride',
    name: 'Ginkgo Stride',
    effect: 'Faster Windstep recharge and wake sparks',
    glyph: 'leaf',
  },
  brass_ward: {
    id: 'brass_ward',
    name: 'Brass Ward',
    effect: 'Larger parry bell ring and every 3rd deflect heals 1 seal',
    glyph: 'shield',
  },
  saffron_oil: {
    id: 'saffron_oil',
    name: 'Saffron Oil',
    effect: 'Braziers burn 35% longer and ignite with a shockwave',
    glyph: 'flame',
  },
  twin_chime: {
    id: 'twin_chime',
    name: 'Twin Chime',
    effect: 'Deflected darts split into twin golden bolts',
    glyph: 'twin',
  },
  hearth_mender: {
    id: 'hearth_mender',
    name: 'Hearth Mender',
    effect: 'Gain +1 max vitality seal and restore 2 seals',
    glyph: 'seal',
  },
  ember_edge: {
    id: 'ember_edge',
    name: 'Ember Edge',
    effect: '3rd combo bell toll blasts a scorching shockwave',
    glyph: 'blade',
  },
  temple_echo: {
    id: 'temple_echo',
    name: 'Temple Echo',
    effect: 'Faster parry recharge and longer blade reach',
    glyph: 'ring',
  },
};

export const CENSER_CATALOG: Record<CenserId, CenserDef> = {
  pilgrim: {
    id: 'pilgrim',
    name: "Pilgrim's Brass",
    tagline: 'Balanced Form',
    effect: 'Versatile sweep & steady stride; Parry empowers next strike (+25%)',
    cost: 0,
    accentHex: '#E5A93C',
    swingColor: '#E8B24B',
    swingMidColor: '#FFEAB0',
  },
  twin: {
    id: 'twin',
    name: 'Whisper Twin-Bell',
    tagline: 'Swift Combo',
    effect: '24% faster swings & swift dash; 3rd hit & Dash-Strike fire a Wind-Blade',
    cost: 90,
    accentHex: '#7CD0BA',
    swingColor: '#5CB8A3',
    swingMidColor: '#D6FFF3',
  },
  bronze: {
    id: 'bronze',
    name: 'Sunken Bronze',
    tagline: 'Heavy Slam',
    effect: '+33% damage & wide parry ring; 3rd hit slams a stunning Tremor',
    cost: 160,
    accentHex: '#F2735B',
    swingColor: '#D94E3B',
    swingMidColor: '#FFD6A0',
  },
};

export const VOW_CATALOG: Record<VowId, VowDef> = {
  dimming_night: {
    id: 'dimming_night',
    name: 'Dimming Night',
    effect: 'Braziers burn down 45% faster',
    bonusPct: 25,
  },
  fragile_seal: {
    id: 'fragile_seal',
    name: 'Fragile Seal',
    effect: 'Begin with 1 fewer Seal, deal +25% strike damage',
    bonusPct: 35,
  },
  fierce_tide: {
    id: 'fierce_tide',
    name: 'Fierce Tide',
    effect: '+25% enemy vitality and more Cursed Elites',
    bonusPct: 40,
  },
  silent_chime: {
    id: 'silent_chime',
    name: 'Silent Chime',
    effect: 'Parry recharges 30% slower & foes strike 12% swifter',
    bonusPct: 30,
  },
};

export const RESONANCE_CATALOG: Record<ResonanceId, ResonanceDef> = {
  blazing_hearth: {
    id: 'blazing_hearth',
    name: 'Blazing Hearth',
    pair: ['saffron_oil', 'ember_edge'],
    effect: '3rd combo scorches wide & relights nearby braziers',
    accentHex: '#FF9E68',
  },
  golden_volley: {
    id: 'golden_volley',
    name: 'Golden Volley',
    pair: ['twin_chime', 'brass_ward'],
    effect: 'Deflects fan 3 extra bolts & heal every 2nd parry',
    accentHex: '#FFE291',
  },
  gale_bell: {
    id: 'gale_bell',
    name: 'Gale Bell',
    pair: ['ginkgo_stride', 'temple_echo'],
    effect: 'Windstep clears darts, stuns foes & trims parry cooldown',
    accentHex: '#7CD0BA',
  },
  iron_bastion: {
    id: 'iron_bastion',
    name: 'Iron Bastion',
    pair: ['iron_clapper', 'hearth_mender'],
    effect: 'Gain a per-room Bastion Ward that blocks 1 hit & finishers stoke braziers',
    accentHex: '#F3C874',
  },
};

export const SANCTUARY_UPGRADE_CATALOG: Record<SanctuaryUpgradeId, SanctuaryUpgradeDef> = {
  kindled_wick: {
    id: 'kindled_wick',
    name: 'Kindled Wick',
    effect: 'Braziers burn 12% slower per rank',
    maxRank: 3,
    costs: [25, 55, 95],
  },
  bell_harmonics: {
    id: 'bell_harmonics',
    name: 'Bell Harmonics',
    effect: '+8% censer damage & +6% parry ring per rank',
    maxRank: 3,
    costs: [30, 65, 110],
  },
  cinder_vessel: {
    id: 'cinder_vessel',
    name: 'Cinder Vessel',
    effect: '+15% run Cinders & wider cinder magnet per rank',
    maxRank: 3,
    costs: [25, 60, 100],
  },
};

export function createInitialPillars(): Pillar[] {
  const dx = 240;
  const dy = 132;
  return [
    { id: 0, x: ARENA_CX - dx, y: ARENA_CY - dy, radius: 28, chips: 0, hitFlash: 0 },
    { id: 1, x: ARENA_CX + dx, y: ARENA_CY - dy, radius: 28, chips: 0, hitFlash: 0 },
    { id: 2, x: ARENA_CX - dx, y: ARENA_CY + dy, radius: 28, chips: 0, hitFlash: 0 },
    { id: 3, x: ARENA_CX + dx, y: ARENA_CY + dy, radius: 28, chips: 0, hitFlash: 0 },
  ];
}

export function createInitialBraziers(): Brazier[] {
  const bx = 448;
  const by = 204;
  return [
    { id: 0, x: ARENA_CX - bx, y: ARENA_CY - by, radius: 26, lit: false, fuel: 0, pulse: 0, snuffProgress: 0 },
    { id: 1, x: ARENA_CX + bx, y: ARENA_CY - by, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
    { id: 2, x: ARENA_CX - bx, y: ARENA_CY + by, radius: 26, lit: false, fuel: 0, pulse: 0, snuffProgress: 0 },
    { id: 3, x: ARENA_CX + bx, y: ARENA_CY + by, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
  ];
}

export interface AtmosphereTheme {
  id: DifficultyId;
  tagline: string;
  skyStops: [string, string, string, string, string];
  horizonGlow: [string, string, string];
  ridgeColor: string;
  moonKind: 'lantern' | 'waxing' | 'eclipse';
  moonFill: string;
  moonShadow: string;
  moonCorona: string;
  starColor: string;
  moteColor: string;
  moteSpeedY: number;
  floorTint: string;
  outerTint: string;
  vignetteTint: string;
  reticleStroke: string;
  reticleDot: string;
}

export const ATMOSPHERES: Record<DifficultyId, AtmosphereTheme> = {
  kindled: {
    id: 'kindled',
    tagline: 'Golden Hearth · Warm forgiving dusk',
    skyStops: ['#1B2238', '#332C4A', '#5E3D3A', '#2B2436', '#171522'],
    horizonGlow: ['rgba(255, 214, 128, 0.44)', 'rgba(240, 146, 62, 0.2)', 'rgba(240, 146, 62, 0)'],
    ridgeColor: 'rgba(34, 28, 46, 0.68)',
    moonKind: 'lantern',
    moonFill: 'rgba(255, 241, 186, 0.94)',
    moonShadow: 'rgba(255, 210, 118, 0.26)',
    moonCorona: 'rgba(255, 206, 108, 0.34)',
    starColor: 'rgba(255, 248, 218, ',
    moteColor: '#FFF0A8',
    moteSpeedY: -10,
    floorTint: 'rgba(248, 186, 92, 0.08)',
    outerTint: 'rgba(245, 168, 72, 0.06)',
    vignetteTint: 'rgba(36, 20, 12, 0.22)',
    reticleStroke: '#FFE594',
    reticleDot: '#FFA74D',
  },
  standard: {
    id: 'standard',
    tagline: 'Autumn Twilight · Balanced trial',
    skyStops: ['#121728', '#222139', '#382736', '#1D1E2E', '#11141E'],
    horizonGlow: ['rgba(248, 198, 118, 0.34)', 'rgba(217, 94, 62, 0.14)', 'rgba(217, 94, 62, 0)'],
    ridgeColor: 'rgba(22, 23, 38, 0.72)',
    moonKind: 'waxing',
    moonFill: 'rgba(255, 240, 200, 0.88)',
    moonShadow: '#181E30',
    moonCorona: 'rgba(248, 212, 122, 0.18)',
    starColor: 'rgba(255, 244, 214, ',
    moteColor: '#FFE8A3',
    moteSpeedY: -4,
    floorTint: 'rgba(0, 0, 0, 0)',
    outerTint: 'rgba(0, 0, 0, 0)',
    vignetteTint: 'rgba(10, 12, 20, 0.26)',
    reticleStroke: '#FFE08E',
    reticleDot: '#F2735B',
  },
  eclipse: {
    id: 'eclipse',
    tagline: 'Blood Eclipse · Relentless storm',
    skyStops: ['#0A0812', '#1C0E20', '#441321', '#1A0D18', '#09070F'],
    horizonGlow: ['rgba(235, 68, 68, 0.42)', 'rgba(164, 28, 48, 0.22)', 'rgba(120, 16, 36, 0)'],
    ridgeColor: 'rgba(18, 8, 16, 0.86)',
    moonKind: 'eclipse',
    moonFill: '#0C0810',
    moonShadow: '#0C0810',
    moonCorona: 'rgba(242, 72, 68, 0.78)',
    starColor: 'rgba(255, 184, 178, ',
    moteColor: '#FF6B4A',
    moteSpeedY: -24,
    floorTint: 'rgba(186, 32, 46, 0.13)',
    outerTint: 'rgba(130, 16, 36, 0.14)',
    vignetteTint: 'rgba(32, 6, 12, 0.42)',
    reticleStroke: '#FF8A75',
    reticleDot: '#FF3E38',
  },
};
