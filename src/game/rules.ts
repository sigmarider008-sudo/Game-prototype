import {
  ARENA_BOTTOM,
  ARENA_CX,
  ARENA_CY,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  DIFFICULTIES,
  RELIC_CATALOG,
  RESONANCE_CATALOG,
  SANCTUARY_UPGRADE_CATALOG,
  TOTAL_WAVES,
  VOW_CATALOG,
} from './constants';
import { clamp, isAngleWithinArc, normalizeVec } from './math';
import type {
  Brazier,
  CenserId,
  DifficultyId,
  EnemyKind,
  PlayerStats,
  RelicDef,
  RelicId,
  ResonanceDef,
  ResonanceId,
  RoomId,
  SanctuaryProfile,
  SanctuaryUpgradeId,
  VowId,
  WaveEntry,
  WavePlan,
} from './types';

export function countRelicStacks(relics: RelicId[]): Partial<Record<RelicId, number>> {
  const counts: Partial<Record<RelicId, number>> = {};
  for (const r of relics) {
    counts[r] = Math.min(3, (counts[r] ?? 0) + 1);
  }
  return counts;
}

export function getActiveResonances(relics: RelicId[]): ResonanceId[] {
  const owned = new Set(relics);
  const active: ResonanceId[] = [];
  for (const def of Object.values(RESONANCE_CATALOG)) {
    if (owned.has(def.pair[0]) && owned.has(def.pair[1])) {
      active.push(def.id);
    }
  }
  return active;
}

export function findCompletedResonance(
  owned: RelicId[],
  candidate: RelicId
): ResonanceDef | null {
  const set = new Set(owned);
  if (set.has(candidate)) return null;
  for (const def of Object.values(RESONANCE_CATALOG)) {
    const [a, b] = def.pair;
    if ((a === candidate && set.has(b)) || (b === candidate && set.has(a))) {
      return def;
    }
  }
  return null;
}

export function findSynergyHint(
  owned: RelicId[],
  candidate: RelicId
): { partner: RelicDef; resonance: ResonanceDef } | null {
  const set = new Set(owned);
  if (set.has(candidate)) return null;
  for (const def of Object.values(RESONANCE_CATALOG)) {
    const [a, b] = def.pair;
    if (a === candidate && !set.has(b)) {
      return { partner: RELIC_CATALOG[b], resonance: def };
    }
    if (b === candidate && !set.has(a)) {
      return { partner: RELIC_CATALOG[a], resonance: def };
    }
  }
  return null;
}

export function calculateVowMultiplier(vows: VowId[]): number {
  let bonusPct = 0;
  const seen = new Set<VowId>();
  for (const v of vows) {
    if (seen.has(v)) continue;
    seen.add(v);
    bonusPct += VOW_CATALOG[v]?.bonusPct ?? 0;
  }
  return 1 + bonusPct / 100;
}

export function getUpgradeRank(
  upgrades: Partial<Record<SanctuaryUpgradeId, number>> | undefined,
  id: SanctuaryUpgradeId
): number {
  const maxRank = SANCTUARY_UPGRADE_CATALOG[id].maxRank;
  const raw = upgrades?.[id] ?? 0;
  return clamp(Math.floor(Number.isFinite(raw) ? raw : 0), 0, maxRank);
}

export function getNextUpgradeCost(id: SanctuaryUpgradeId, currentRank: number): number | null {
  const def = SANCTUARY_UPGRADE_CATALOG[id];
  if (currentRank >= def.maxRank) return null;
  return def.costs[Math.max(0, currentRank)] ?? null;
}

export function sanitizeSanctuaryProfile(raw: unknown): SanctuaryProfile {
  const fallback: SanctuaryProfile = {
    cinders: 0,
    unlockedCensers: ['pilgrim'],
    equippedCenser: 'pilgrim',
    activeVows: [],
    upgrades: {},
    stats: {
      totalRuns: 0,
      victories: 0,
      totalParries: 0,
      bestEndlessRoom: 0,
    },
  };
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<SanctuaryProfile>;
  const validCensers: CenserId[] = ['pilgrim', 'twin', 'bronze'];
  const validVows: VowId[] = ['dimming_night', 'fragile_seal', 'fierce_tide', 'silent_chime'];
  const unlocked = Array.isArray(parsed.unlockedCensers)
    ? parsed.unlockedCensers.filter((c): c is CenserId => validCensers.includes(c))
    : [];
  if (!unlocked.includes('pilgrim')) unlocked.unshift('pilgrim');
  const equipped: CenserId =
    parsed.equippedCenser && unlocked.includes(parsed.equippedCenser)
      ? parsed.equippedCenser
      : 'pilgrim';
  const activeVows = Array.isArray(parsed.activeVows)
    ? Array.from(new Set(parsed.activeVows.filter((v): v is VowId => validVows.includes(v))))
    : [];
  const cinders =
    typeof parsed.cinders === 'number' && Number.isFinite(parsed.cinders) && parsed.cinders >= 0
      ? Math.floor(parsed.cinders)
      : 0;
  const upgrades: Partial<Record<SanctuaryUpgradeId, number>> = {};
  for (const uid of Object.keys(SANCTUARY_UPGRADE_CATALOG) as SanctuaryUpgradeId[]) {
    const rank = getUpgradeRank(parsed.upgrades, uid);
    if (rank > 0) upgrades[uid] = rank;
  }
  const rawStats = parsed.stats;
  return {
    cinders,
    unlockedCensers: unlocked,
    equippedCenser: equipped,
    activeVows,
    upgrades,
    stats: {
      totalRuns: Math.max(0, Math.floor(Number(rawStats?.totalRuns) || 0)),
      victories: Math.max(0, Math.floor(Number(rawStats?.victories) || 0)),
      totalParries: Math.max(0, Math.floor(Number(rawStats?.totalParries) || 0)),
      bestEndlessRoom: Math.max(0, Math.floor(Number(rawStats?.bestEndlessRoom) || 0)),
    },
  };
}

export function derivePlayerStats(
  difficulty: DifficultyId,
  relics: RelicId[],
  censerId: CenserId = 'pilgrim',
  vows: VowId[] = [],
  upgrades: Partial<Record<SanctuaryUpgradeId, number>> = {}
): PlayerStats {
  const diff = DIFFICULTIES[difficulty];
  const wickRank = getUpgradeRank(upgrades, 'kindled_wick');
  const harmonicsRank = getUpgradeRank(upgrades, 'bell_harmonics');
  const vesselRank = getUpgradeRank(upgrades, 'cinder_vessel');

  const stats: PlayerStats = {
    censerId,
    maxHp: diff.startingHp,
    moveSpeed: 295,
    attackDamage: 16,
    attackRange: 108,
    attackArc: Math.PI * 0.56,
    swingDurationScale: 1.0,
    dashCooldown: 0.72,
    dashSpeed: 760,
    parryRadius: 92,
    parryCooldown: 1.05,
    brazierDrainMult: diff.brazierDrainScale * Math.pow(0.88, wickRank),
    brazierIgniteBlast: false,
    twinParrySplit: false,
    dashEchoBurst: false,
    comboBurnBonus: false,
    parryHealsOnStreak: false,
    blazingHearth: false,
    goldenVolley: false,
    galeBell: false,
    ironBastion: false,
    cinderGainMult: 1 + vesselRank * 0.15,
  };

  if (censerId === 'twin') {
    stats.attackDamage = 13;
    stats.attackRange = 104;
    stats.attackArc = Math.PI * 0.44;
    stats.swingDurationScale = 0.76;
    stats.dashCooldown = 0.54;
    stats.moveSpeed = 314;
    stats.parryRadius = 88;
  } else if (censerId === 'bronze') {
    stats.attackDamage = 21;
    stats.attackRange = 118;
    stats.attackArc = Math.PI * 0.76;
    stats.swingDurationScale = 1.18;
    stats.dashCooldown = 0.84;
    stats.moveSpeed = 282;
    stats.parryRadius = 118;
  }

  if (harmonicsRank > 0) {
    stats.attackDamage = Math.round(stats.attackDamage * (1 + harmonicsRank * 0.06));
    stats.parryRadius = Math.round(stats.parryRadius * (1 + harmonicsRank * 0.06));
  }

  const stacks = countRelicStacks(relics);
  const clapper = stacks.iron_clapper ?? 0;
  if (clapper > 0) {
    stats.attackDamage = Math.round(stats.attackDamage * (1 + 0.28 + (clapper - 1) * 0.18));
    stats.attackArc = Math.min(Math.PI * 0.92, stats.attackArc + 0.24 + (clapper - 1) * 0.12);
  }
  const ginkgo = stacks.ginkgo_stride ?? 0;
  if (ginkgo > 0) {
    stats.dashCooldown *= 0.7 * Math.pow(0.88, ginkgo - 1);
    stats.moveSpeed += 26 + (ginkgo - 1) * 14;
    stats.dashEchoBurst = true;
  }
  const ward = stacks.brass_ward ?? 0;
  if (ward > 0) {
    stats.parryRadius += 28 + (ward - 1) * 14;
    stats.parryHealsOnStreak = true;
  }
  const saffron = stacks.saffron_oil ?? 0;
  if (saffron > 0) {
    stats.brazierDrainMult *= 0.65 * Math.pow(0.85, saffron - 1);
    stats.brazierIgniteBlast = true;
  }
  if ((stacks.twin_chime ?? 0) > 0) {
    stats.twinParrySplit = true;
  }
  const mender = stacks.hearth_mender ?? 0;
  if (mender > 0) {
    stats.maxHp += mender;
  }
  const ember = stacks.ember_edge ?? 0;
  if (ember > 0) {
    stats.comboBurnBonus = true;
    stats.attackDamage += 3 * ember;
  }
  const echo = stacks.temple_echo ?? 0;
  if (echo > 0) {
    stats.parryCooldown *= 0.68 * Math.pow(0.86, echo - 1);
    stats.attackRange += 20 + (echo - 1) * 12;
  }

  const resonances = new Set(getActiveResonances(relics));
  stats.blazingHearth = resonances.has('blazing_hearth');
  stats.goldenVolley = resonances.has('golden_volley');
  stats.galeBell = resonances.has('gale_bell');
  stats.ironBastion = resonances.has('iron_bastion');

  const vowSet = new Set(vows);
  if (vowSet.has('dimming_night')) {
    stats.brazierDrainMult *= 1.45;
  }
  if (vowSet.has('fragile_seal')) {
    stats.maxHp = Math.max(2, stats.maxHp - 1);
    stats.attackDamage = Math.round(stats.attackDamage * 1.25);
  }
  if (vowSet.has('silent_chime')) {
    stats.parryCooldown *= 1.3;
  }

  return stats;
}

export function countLitBraziers(braziers: Brazier[]): number {
  let count = 0;
  for (const b of braziers) {
    if (b.lit) count++;
  }
  return count;
}

/** Warmth multiplier equals 1..4 based on lit braziers */
export function calculateWarmthMultiplier(litCount: number): number {
  return clamp(Math.max(1, litCount), 1, 4);
}

export function calculateKillScore(
  basePoints: number,
  litBraziers: number,
  difficulty: DifficultyId,
  comboCount: number,
  wasParryKill: boolean,
  vowMultiplier = 1,
  isElite = false
): number {
  const diffScale = DIFFICULTIES[difficulty].scoreScale;
  const warmth = calculateWarmthMultiplier(litBraziers);
  const comboBonus = 1 + Math.min(0.75, comboCount * 0.05);
  const parryBonus = wasParryKill ? 1.5 : 1.0;
  const eliteMult = isElite ? 2.2 : 1.0;
  return Math.round(basePoints * warmth * diffScale * comboBonus * parryBonus * vowMultiplier * eliteMult);
}

export function getEnemyBasePoints(kind: EnemyKind): number {
  switch (kind) {
    case 'wisp':
      return 60;
    case 'archer':
      return 110;
    case 'ram':
      return 150;
    case 'snuffer':
      return 130;
    case 'warden':
      return 1200;
  }
}

export function getEnemyBaseStats(
  kind: EnemyKind,
  difficulty: DifficultyId,
  wave: number,
  elite = false,
  fierceTide = false,
  silentChime = false
): { hp: number; speed: number; radius: number } {
  const diff = DIFFICULTIES[difficulty];
  const waveHpScale = 1 + Math.max(0, wave - 1) * 0.08;
  const waveSpdScale = 1 + Math.max(0, wave - 1) * 0.03;
  const vowHpMult = fierceTide ? 1.25 : 1.0;
  const vowSpdMult = silentChime ? 1.12 : 1.0;
  const eliteHpMult = elite ? 1.65 : 1.0;
  const eliteSpdMult = elite ? 1.12 : 1.0;
  const eliteRadMult = elite ? 1.12 : 1.0;

  switch (kind) {
    case 'wisp':
      return {
        hp: Math.round(48 * diff.enemyHpScale * waveHpScale * vowHpMult * eliteHpMult),
        speed: 134 * diff.enemySpeedScale * waveSpdScale * eliteSpdMult * vowSpdMult,
        radius: Math.round(17 * eliteRadMult),
      };
    case 'archer':
      return {
        hp: Math.round(66 * diff.enemyHpScale * waveHpScale * vowHpMult * eliteHpMult),
        speed: 98 * diff.enemySpeedScale * waveSpdScale * eliteSpdMult * vowSpdMult,
        radius: Math.round(19 * eliteRadMult),
      };
    case 'ram':
      return {
        hp: Math.round(132 * diff.enemyHpScale * waveHpScale * vowHpMult * eliteHpMult),
        speed: 108 * diff.enemySpeedScale * waveSpdScale * eliteSpdMult * vowSpdMult,
        radius: Math.round(26 * eliteRadMult),
      };
    case 'snuffer':
      return {
        hp: Math.round(74 * diff.enemyHpScale * waveHpScale * vowHpMult * eliteHpMult),
        speed: 114 * diff.enemySpeedScale * waveSpdScale * eliteSpdMult * vowSpdMult,
        radius: Math.round(20 * eliteRadMult),
      };
    case 'warden':
      return {
        hp: Math.round((780 + Math.max(0, wave - TOTAL_WAVES) * 200) * diff.enemyHpScale * vowHpMult),
        speed: 108 * diff.enemySpeedScale * vowSpdMult,
        radius: 44,
      };
  }
}

export function getEliteSpawnChance(roomNumber: number, fierceTide: boolean): number {
  if (roomNumber < 3 && !fierceTide) return 0;
  const base = roomNumber < 3 ? 0 : roomNumber === 3 ? 0.22 : 0.3 + Math.min(0.32, (roomNumber - 4) * 0.04);
  return Math.min(0.75, base + (fierceTide ? 0.25 : 0));
}

/** Smooth multi-knob difficulty ramp: wave composition, count, and attack token cap */
export function buildWavePlan(
  wave: number,
  difficulty: DifficultyId,
  isBossOverride?: boolean
): WavePlan {
  const diff = DIFFICULTIES[difficulty];
  const scale = diff.spawnCountScale;
  const isBoss = isBossOverride ?? (wave >= TOTAL_WAVES && wave % TOTAL_WAVES === 0);

  if (isBoss) {
    const entries: WaveEntry[] = [{ kind: 'warden', delay: 0.6 }];
    const extras = wave > TOTAL_WAVES ? 4 : 2;
    for (let i = 0; i < extras; i++) {
      entries.push({ kind: i % 2 === 0 ? 'wisp' : 'snuffer', delay: 5.5 + i * 3.8 });
    }
    return { wave, isBoss: true, attackTokenCap: 4, entries };
  }

  const entries: WaveEntry[] = [];
  if (wave === 1) {
    const wisps = Math.max(4, Math.round(5 * scale));
    for (let i = 0; i < wisps; i++) entries.push({ kind: 'wisp', delay: 1.0 + i * 1.15 });
    entries.push({ kind: 'archer', delay: 4.5 });
    return { wave, isBoss: false, attackTokenCap: 2, entries };
  }

  if (wave === 2) {
    const wisps = Math.max(4, Math.round(5 * scale));
    const archers = Math.max(2, Math.round(2 * scale));
    for (let i = 0; i < wisps; i++) entries.push({ kind: 'wisp', delay: 0.8 + i * 1.0 });
    for (let i = 0; i < archers; i++) entries.push({ kind: 'archer', delay: 2.2 + i * 2.4 });
    entries.push({ kind: 'ram', delay: 3.6 });
    entries.push({ kind: 'snuffer', delay: 4.4 });
    entries.sort((a, b) => a.delay - b.delay);
    return { wave, isBoss: false, attackTokenCap: 3, entries };
  }

  if (wave === 3) {
    const wisps = Math.max(4, Math.round(5 * scale));
    const rams = Math.max(1, Math.round(2 * scale));
    const archers = Math.max(2, Math.round(2 * scale));
    for (let i = 0; i < wisps; i++) entries.push({ kind: 'wisp', delay: 0.7 + i * 0.95 });
    for (let i = 0; i < rams; i++) entries.push({ kind: 'ram', delay: 1.9 + i * 3.2 });
    for (let i = 0; i < archers; i++) entries.push({ kind: 'archer', delay: 2.8 + i * 2.6 });
    entries.push({ kind: 'snuffer', delay: 4.2 });
    entries.sort((a, b) => a.delay - b.delay);
    return { wave, isBoss: false, attackTokenCap: 3, entries };
  }

  // Wave 4 and endless non-boss waves
  const tier = Math.max(0, wave - 4);
  const wisps = Math.round((6 + tier * 2) * scale);
  const archers = Math.round((3 + Math.floor(tier * 0.5)) * scale);
  const rams = Math.round((2 + Math.floor(tier * 0.6)) * scale);
  const snuffers = Math.round((2 + Math.floor(tier * 0.4)) * scale);

  for (let i = 0; i < wisps; i++) entries.push({ kind: 'wisp', delay: 0.6 + i * 0.85 });
  for (let i = 0; i < archers; i++) entries.push({ kind: 'archer', delay: 1.5 + i * 2.0 });
  for (let i = 0; i < rams; i++) entries.push({ kind: 'ram', delay: 2.4 + i * 2.7 });
  for (let i = 0; i < snuffers; i++) entries.push({ kind: 'snuffer', delay: 3.0 + i * 2.8 });
  entries.sort((a, b) => a.delay - b.delay);
  return { wave, isBoss: false, attackTokenCap: 4, entries };
}

/** Check whether a melee arc strikes a circular target */
export function isTargetHitByArc(
  originX: number,
  originY: number,
  aimAngle: number,
  halfArc: number,
  range: number,
  targetX: number,
  targetY: number,
  targetRadius: number
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const d = Math.hypot(dx, dy);
  if (d > range + targetRadius) return false;
  if (d <= targetRadius + 16) return true; // generous close-quarters hit
  const angle = Math.atan2(dy, dx);
  return isAngleWithinArc(angle, aimAngle, halfArc);
}

/**
 * Exact collision check matching the rendered crescent blade wave (kind: 'wave'):
 * accounts for lateral wing span (~±1.93*radius) and forward leading blade curve (~+0.55*rad).
 */
export function isCrescentWaveHit(
  waveX: number,
  waveY: number,
  waveVx: number,
  waveVy: number,
  waveRadius: number,
  targetX: number,
  targetY: number,
  targetRadius: number
): boolean {
  const spd = Math.hypot(waveVx, waveVy);
  const fx = spd > 0.001 ? waveVx / spd : 1;
  const fy = spd > 0.001 ? waveVy / spd : 0;
  const px = -fy;
  const py = fx;

  const dx = targetX - waveX;
  const dy = targetY - waveY;
  const fwd = dx * fx + dy * fy;
  const lat = dx * px + dy * py;

  const rad = waveRadius * 2.15;
  const maxLat = rad * Math.sin(1.12); // ~1.93 * waveRadius
  if (Math.abs(lat) > maxLat + targetRadius * 0.85) return false;

  const clampedLat = clamp(lat, -maxLat, maxLat);
  const spineFwd = -rad * 0.45 + Math.sqrt(Math.max(0, rad * rad - clampedLat * clampedLat));
  const dToSpine = Math.hypot(fwd - spineFwd, lat - clampedLat);
  if (dToSpine <= targetRadius + waveRadius * 0.38) return true;

  // Also cover the inner crescent body immediately behind the leading blade spine
  return (
    Math.abs(lat) <= maxLat * 0.92 &&
    fwd >= spineFwd - waveRadius * 0.78 - targetRadius * 0.5 &&
    fwd <= spineFwd + targetRadius * 0.85
  );
}

/** Apply damage without any hidden Math.max(1, hp) floor so defeat is honestly reachable */
export function applyPlayerDamage(currentHp: number, amount: number): number {
  return Math.max(0, currentHp - Math.max(0, amount));
}

export function isPlayerDefeated(hp: number): boolean {
  return hp <= 0;
}

export function isWaveCleared(remainingSpawns: number, livingEnemies: number): boolean {
  return remainingSpawns <= 0 && livingEnemies <= 0;
}

/** Compute deflected projectile velocity aiming back toward nearest threat or sender */
export function computeParryDeflectVelocity(
  projX: number,
  projY: number,
  origVx: number,
  origVy: number,
  speedBoost = 1.95,
  targetX?: number,
  targetY?: number
): { vx: number; vy: number } {
  const origSpeed = Math.hypot(origVx, origVy) || 320;
  const newSpeed = clamp(origSpeed * speedBoost, 480, 760);

  if (targetX !== undefined && targetY !== undefined) {
    const dx = targetX - projX;
    const dy = targetY - projY;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      return { vx: (dx / d) * newSpeed, vy: (dy / d) * newSpeed };
    }
  }
  return { vx: (-origVx / origSpeed) * newSpeed, vy: (-origVy / origSpeed) * newSpeed };
}

/** Pick a spawn position along courtyard edge well outside the player's safe opening radius */
export function chooseSafeSpawnPoint(
  playerX: number,
  playerY: number,
  rng: () => number
): { x: number; y: number } {
  const pad = 42;
  for (let attempt = 0; attempt < 16; attempt++) {
    const edge = Math.floor(rng() * 4);
    let x = ARENA_LEFT + pad;
    let y = ARENA_TOP + pad;
    if (edge === 0) {
      x = ARENA_LEFT + pad + rng() * (ARENA_RIGHT - ARENA_LEFT - pad * 2);
      y = ARENA_TOP + pad;
    } else if (edge === 1) {
      x = ARENA_LEFT + pad + rng() * (ARENA_RIGHT - ARENA_LEFT - pad * 2);
      y = ARENA_BOTTOM - pad;
    } else if (edge === 2) {
      x = ARENA_LEFT + pad;
      y = ARENA_TOP + pad + rng() * (ARENA_BOTTOM - ARENA_TOP - pad * 2);
    } else {
      x = ARENA_RIGHT - pad;
      y = ARENA_TOP + pad + rng() * (ARENA_BOTTOM - ARENA_TOP - pad * 2);
    }
    if (Math.hypot(x - playerX, y - playerY) >= 260) {
      return { x, y };
    }
  }
  return {
    x: playerX > ARENA_CX ? ARENA_LEFT + pad : ARENA_RIGHT - pad,
    y: playerY > ARENA_CY ? ARENA_TOP + pad : ARENA_BOTTOM - pad,
  };
}

/** Pick 3 unique relics for the between-wave draft, preferring unowned then stackable (< Rank III) */
export function pickDraftRelics(owned: RelicId[], rng: () => number): RelicDef[] {
  const all = Object.values(RELIC_CATALOG);
  const stacks = countRelicStacks(owned);
  const shuffle = <T>(arr: T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const unowned = shuffle(all.filter((r) => (stacks[r.id] ?? 0) === 0));
  const upgradable = shuffle(
    all.filter((r) => {
      const c = stacks[r.id] ?? 0;
      return c > 0 && c < 3;
    })
  );

  // Slightly bubble up unowned partner relics that complete a Resonance!
  unowned.sort((a, b) => {
    const ar = findCompletedResonance(owned, a.id) ? 1 : 0;
    const br = findCompletedResonance(owned, b.id) ? 1 : 0;
    return br - ar;
  });

  const picked: RelicDef[] = [];
  const used = new Set<RelicId>();
  for (const r of [...unowned, ...upgradable, ...shuffle(all)]) {
    if (picked.length >= 3) break;
    if (used.has(r.id)) continue;
    used.add(r.id);
    picked.push(r);
  }
  return picked;
}

export function isPerfectParryWindow(parryTimer: number, parryDuration = 0.28): boolean {
  if (parryTimer <= 0) return false;
  const elapsed = parryDuration - parryTimer;
  return elapsed >= 0 && elapsed <= 0.11;
}

export function computeCleaveBonusScore(
  killsInSwing: number,
  litBraziers: number,
  difficulty: DifficultyId
): number {
  if (killsInSwing < 2) return 0;
  const warmth = calculateWarmthMultiplier(litBraziers);
  const diffScale = DIFFICULTIES[difficulty].scoreScale;
  return Math.round((killsInSwing - 1) * 75 * warmth * diffScale);
}

export function computeRunCinders(input: {
  outcome: 'victory' | 'gameover';
  enemiesDefeated: number;
  elitesDefeated: number;
  parriesLanded: number;
  roomsCleared: number;
  difficulty: DifficultyId;
  vows: VowId[];
  cinderGainMult?: number;
}): number {
  const diffScale = DIFFICULTIES[input.difficulty].scoreScale;
  const vowScale = calculateVowMultiplier(input.vows);
  const upgradeScale = input.cinderGainMult ?? 1;
  const base =
    input.enemiesDefeated * 1.6 +
    input.elitesDefeated * 5 +
    input.parriesLanded * 3 +
    input.roomsCleared * 14 +
    (input.outcome === 'victory' ? 45 : 0);
  return Math.max(6, Math.round(base * diffScale * vowScale * upgradeScale));
}

/** Clamp a circle entity strictly within the courtyard floor */
export function clampToArena(
  x: number,
  y: number,
  radius: number
): { x: number; y: number; hitWall: boolean } {
  const minX = ARENA_LEFT + radius;
  const maxX = ARENA_RIGHT - radius;
  const minY = ARENA_TOP + radius;
  const maxY = ARENA_BOTTOM - radius;
  const cx = clamp(x, minX, maxX);
  const cy = clamp(y, minY, maxY);
  return { x: cx, y: cy, hitWall: cx !== x || cy !== y };
}

/** Deterministic run mastery grade calculated from outcome, wave, damage, parries, and score */
export function computeRunGrade(input: {
  outcome: 'victory' | 'gameover';
  waveReached: number;
  damageTaken: number;
  parriesLanded: number;
  score: number;
}): 'S' | 'A' | 'B' | 'C' {
  let pts = 0;
  if (input.outcome === 'victory') pts += 55;
  else pts += Math.min(40, input.waveReached * 13);

  pts += Math.min(20, input.parriesLanded * 4);
  pts += Math.min(20, Math.floor(input.score / 800) * 2);
  pts -= Math.min(25, input.damageTaken * 5);

  if (input.outcome === 'victory' && input.damageTaken <= 1 && pts >= 70) return 'S';
  if (pts >= 62) return 'S';
  if (pts >= 44) return 'A';
  if (pts >= 24) return 'B';
  return 'C';
}

export interface JoystickVectorResult {
  moveX: number;
  moveY: number;
  knobX: number;
  knobY: number;
  magnitude: number;
}

/**
 * Normalize virtual thumbstick offset into a radially clamped [-1..1] movement vector
 * with a clean inner deadzone and bounded circular knob pixel coordinates.
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzoneRatio = 0.14
): JoystickVectorResult {
  const safeMax = Math.max(1, maxRadius);
  const d = Math.hypot(dx, dy);
  if (d <= 0.0001) {
    return { moveX: 0, moveY: 0, knobX: 0, knobY: 0, magnitude: 0 };
  }

  const nx = dx / d;
  const ny = dy / d;
  const clampedDist = Math.min(d, safeMax);
  const knobX = nx * clampedDist;
  const knobY = ny * clampedDist;
  const rawRatio = clampedDist / safeMax;

  if (rawRatio <= deadzoneRatio) {
    return { moveX: 0, moveY: 0, knobX, knobY, magnitude: 0 };
  }

  const mag = clamp((rawRatio - deadzoneRatio) / Math.max(0.01, 1 - deadzoneRatio), 0, 1);
  return {
    moveX: nx * mag,
    moveY: ny * mag,
    knobX,
    knobY,
    magnitude: mag,
  };
}

/**
 * Convert a viewport pointer delta into the element's local coordinate space
 * when the root stage is CSS-rotated 90deg clockwise to stay in landscape.
 */
export function mapScreenDeltaToLocal(
  dx: number,
  dy: number,
  rotated90CW: boolean
): { x: number; y: number } {
  if (!rotated90CW) return { x: dx, y: dy };
  return { x: dy, y: -dx || 0 };
}

/**
 * Convert a viewport client point into local stage coordinates relative to
 * its axis-aligned bounding rect, accounting for 90deg clockwise landscape rotation.
 */
export function mapScreenPointToLocal(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; right: number },
  rotated90CW: boolean
): { x: number; y: number } {
  if (!rotated90CW) {
    return { x: clientX - rect.left, y: clientY - rect.top };
  }
  return { x: clientY - rect.top, y: rect.right - clientX };
}

export interface VolumetricFogProfile {
  groundDensity: number;
  canopyDensity: number;
  driftSpeedX: number;
  driftSpeedY: number;
  fogRgb: string;
  warmScatterRgb: string;
  beamRgb: string;
  beamAlpha: number;
  carveRadiusScale: number;
}

/**
 * Derive volumetric twilight fog density, scattering color, light-beam intensity,
 * and drift velocity from difficulty, room biome, brazier warmth, and boss tension.
 */
export function computeVolumetricFogProfile(input: {
  difficulty: DifficultyId;
  roomId: RoomId;
  litCount: number;
  braziersTotal: number;
  bossTension: number;
  bossPhase2: boolean;
  isTitle: boolean;
}): VolumetricFogProfile {
  const total = Math.max(1, input.braziersTotal);
  const litRatio = clamp(input.litCount / total, 0, 1);
  const darkFactor = 1 - litRatio;
  const tension = input.isTitle ? 0 : clamp(input.bossTension, 0, 1);

  let groundDensity = input.isTitle ? 0.34 : 0.28 + darkFactor * 0.28 + tension * 0.14;
  let canopyDensity = input.isTitle ? 0.14 : 0.12 + darkFactor * 0.11 + tension * 0.09;
  let driftSpeedX = (input.difficulty === 'eclipse' ? 22 : input.difficulty === 'kindled' ? 11 : 15) * (1 + tension * 0.6);
  let driftSpeedY = input.difficulty === 'eclipse' ? -8 : -3.5;

  let fogRgb = '164, 182, 214';
  let warmScatterRgb = '255, 206, 120';
  let beamRgb = '248, 206, 128';
  let beamAlpha = 0.09 + litRatio * 0.06;

  if (input.difficulty === 'kindled') {
    fogRgb = '226, 192, 146';
    warmScatterRgb = '255, 224, 152';
    beamRgb = '255, 224, 148';
    beamAlpha += 0.04;
    groundDensity *= 0.88;
  } else if (input.difficulty === 'eclipse') {
    fogRgb = '144, 92, 124';
    warmScatterRgb = '245, 132, 92';
    beamRgb = '242, 118, 92';
    groundDensity += 0.08;
    canopyDensity += 0.04;
  }

  if (input.roomId === 'cloister') {
    fogRgb = input.difficulty === 'eclipse' ? '138, 128, 168' : '138, 196, 190';
    groundDensity += 0.13;
    canopyDensity += 0.03;
  } else if (input.roomId === 'kiln') {
    fogRgb = '216, 146, 102';
    warmScatterRgb = '255, 164, 92';
    beamRgb = '255, 178, 108';
    driftSpeedY = -12;
  } else if (input.roomId === 'shrine') {
    fogRgb = '212, 196, 164';
    beamAlpha += 0.06;
    groundDensity *= 0.84;
  } else if (input.roomId === 'sanctum') {
    groundDensity += 0.08;
    canopyDensity += 0.05;
  }

  if (tension > 0.3) {
    fogRgb = input.bossPhase2 ? '176, 82, 98' : '138, 86, 126';
    warmScatterRgb = input.bossPhase2 ? '255, 114, 84' : '242, 138, 96';
  }

  return {
    groundDensity: clamp(groundDensity, 0.18, 0.72),
    canopyDensity: clamp(canopyDensity, 0.08, 0.34),
    driftSpeedX,
    driftSpeedY,
    fogRgb,
    warmScatterRgb,
    beamRgb,
    beamAlpha: clamp(beamAlpha, 0.05, 0.24),
    carveRadiusScale: 0.94 + litRatio * 0.26,
  };
}

/**
 * Compute an occluded volumetric shadow wedge behind a pillar away from the nearest light source.
 */
export function computePillarFogShadow(
  pillarX: number,
  pillarY: number,
  pillarRadius: number,
  lightX: number,
  lightY: number,
  maxLightDist = 360
): { angle: number; length: number; halfSpread: number; alpha: number } | null {
  const dx = pillarX - lightX;
  const dy = pillarY - lightY;
  const d = Math.hypot(dx, dy);
  if (d < 8 || d > maxLightDist) return null;
  const falloff = 1 - d / maxLightDist;
  const angle = Math.atan2(dy, dx);
  const length = clamp(72 + falloff * 110, 64, 182);
  const halfSpread = Math.asin(clamp(pillarRadius / Math.max(pillarRadius + 6, d), 0.12, 0.65));
  return {
    angle,
    length,
    halfSpread,
    alpha: clamp(0.18 + falloff * 0.36, 0.12, 0.54),
  };
}

export interface BossHealthBarState {
  hpPct: number;
  ghostPct: number;
  isPhase2: boolean;
  crossedPhase2Threshold: boolean;
}

/**
 * Compute normalized [0..1] boss health bar fill, delayed ghost trail ratio,
 * and Phase II threshold state with safe clamping.
 */
export function computeBossHealthBarState(
  hp: number,
  maxHp: number,
  ghostHp: number,
  bossPhase: 1 | 2
): BossHealthBarState {
  const safeMax = Math.max(1, maxHp);
  const hpPct = clamp(hp / safeMax, 0, 1);
  const ghostPct = clamp(Math.max(hpPct, ghostHp / safeMax), 0, 1);
  return {
    hpPct,
    ghostPct,
    isPhase2: bossPhase === 2,
    crossedPhase2Threshold: bossPhase === 2 || hpPct <= 0.5,
  };
}

export interface SwingPhaseDurations {
  windup: number;
  active: number;
  recovery: number;
}

/**
 * Compute natural, grounded melee phase durations for a given combo step and censer speed scale.
 */
export function computeSwingPhaseDurations(
  comboStep: 1 | 2 | 3,
  swingDurationScale: number
): SwingPhaseDurations {
  const scale = Math.max(0.5, swingDurationScale);
  const heavy = comboStep === 3;
  return {
    windup: (heavy ? 0.070 : 0.044) * scale,
    active: (heavy ? 0.130 : 0.095) * scale,
    recovery: (heavy ? 0.118 : 0.078) * scale,
  };
}

/**
 * Allow chaining the next combo strike near the end of follow-through recovery.
 */
export function canCancelSwingIntoCombo(
  active: boolean,
  phase: 'windup' | 'active' | 'recovery',
  timer: number,
  duration: number,
  comboStep: 1 | 2 | 3
): boolean {
  if (!active) return true;
  if (phase !== 'recovery') return false;
  const elapsedFrac = 1 - timer / Math.max(0.001, duration);
  return elapsedFrac >= (comboStep === 3 ? 0.72 : 0.68);
}

export interface GamepadButtonLike {
  pressed?: boolean;
  value?: number;
}

export interface GamepadLike {
  connected?: boolean;
  axes?: readonly number[];
  buttons?: readonly (GamepadButtonLike | null | undefined)[];
}

export interface GamepadButtonsState {
  attack: boolean;
  dash: boolean;
  parry: boolean;
  interact: boolean;
  pause: boolean;
  confirm: boolean;
  cancel: boolean;
}

export interface GamepadParsedInput {
  connected: boolean;
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimActive: boolean;
  buttons: GamepadButtonsState;
  justPressed: GamepadButtonsState;
}

const EMPTY_GAMEPAD_BUTTONS: GamepadButtonsState = {
  attack: false,
  dash: false,
  parry: false,
  interact: false,
  pause: false,
  confirm: false,
  cancel: false,
};

function isGamepadBtnDown(
  buttons: readonly (GamepadButtonLike | null | undefined)[],
  idx: number,
  threshold = 0.35
): boolean {
  const b = buttons[idx];
  if (!b) return false;
  return Boolean(b.pressed) || (typeof b.value === 'number' && b.value >= threshold);
}

function applyRadialDeadzone(
  ax: number,
  ay: number,
  deadzone: number
): { x: number; y: number; active: boolean } {
  const rawX = Number.isFinite(ax) ? ax : 0;
  const rawY = Number.isFinite(ay) ? ay : 0;
  const mag = Math.hypot(rawX, rawY);
  if (mag <= deadzone) {
    return { x: 0, y: 0, active: false };
  }
  const scaled = clamp((mag - deadzone) / Math.max(0.01, 1 - deadzone), 0, 1);
  return {
    x: (rawX / mag) * scaled,
    y: (rawY / mag) * scaled,
    active: true,
  };
}

/**
 * Find the first connected gamepad in a list returned by navigator.getGamepads().
 */
export function findConnectedGamepad(
  pads: ArrayLike<GamepadLike | null | undefined> | null | undefined
): GamepadLike | null {
  if (!pads) return null;
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (pad && pad.connected !== false) {
      return pad;
    }
  }
  return null;
}

/**
 * Parse a standard W3C gamepad snapshot into movement, twin-stick aim,
 * held button states, and rising-edge justPressed flags.
 */
export function parseGamepadInput(
  pad: GamepadLike | null | undefined,
  prevButtons?: GamepadButtonsState | null,
  moveDeadzone = 0.16,
  aimDeadzone = 0.24
): GamepadParsedInput {
  if (!pad || pad.connected === false) {
    return {
      connected: false,
      moveX: 0,
      moveY: 0,
      aimX: 0,
      aimY: 0,
      aimActive: false,
      buttons: { ...EMPTY_GAMEPAD_BUTTONS },
      justPressed: { ...EMPTY_GAMEPAD_BUTTONS },
    };
  }

  const axes = pad.axes ?? [];
  const rawButtons = pad.buttons ?? [];

  const leftStick = applyRadialDeadzone(axes[0] ?? 0, axes[1] ?? 0, moveDeadzone);
  let mx = leftStick.x;
  let my = leftStick.y;

  const dpadUp = isGamepadBtnDown(rawButtons, 12);
  const dpadDown = isGamepadBtnDown(rawButtons, 13);
  const dpadLeft = isGamepadBtnDown(rawButtons, 14);
  const dpadRight = isGamepadBtnDown(rawButtons, 15);
  if (dpadUp || dpadDown || dpadLeft || dpadRight) {
    const dx = (dpadRight ? 1 : 0) - (dpadLeft ? 1 : 0);
    const dy = (dpadDown ? 1 : 0) - (dpadUp ? 1 : 0);
    const n = normalizeVec(dx, dy);
    mx = n.x;
    my = n.y;
  }

  const rightStick = applyRadialDeadzone(axes[2] ?? 0, axes[3] ?? 0, aimDeadzone);

  const buttons: GamepadButtonsState = {
    attack: isGamepadBtnDown(rawButtons, 0) || isGamepadBtnDown(rawButtons, 7),
    dash: isGamepadBtnDown(rawButtons, 1) || isGamepadBtnDown(rawButtons, 4) || isGamepadBtnDown(rawButtons, 6),
    parry: isGamepadBtnDown(rawButtons, 3) || isGamepadBtnDown(rawButtons, 5),
    interact: isGamepadBtnDown(rawButtons, 2),
    pause: isGamepadBtnDown(rawButtons, 9),
    confirm: isGamepadBtnDown(rawButtons, 0),
    cancel: isGamepadBtnDown(rawButtons, 1),
  };

  const prev = prevButtons ?? EMPTY_GAMEPAD_BUTTONS;
  const justPressed: GamepadButtonsState = {
    attack: buttons.attack && !prev.attack,
    dash: buttons.dash && !prev.dash,
    parry: buttons.parry && !prev.parry,
    interact: buttons.interact && !prev.interact,
    pause: buttons.pause && !prev.pause,
    confirm: buttons.confirm && !prev.confirm,
    cancel: buttons.cancel && !prev.cancel,
  };

  return {
    connected: true,
    moveX: mx,
    moveY: my,
    aimX: rightStick.x,
    aimY: rightStick.y,
    aimActive: rightStick.active,
    buttons,
    justPressed,
  };
}

/**
 * Returns true when an actor position is within an interactive radius of a target altar/bell.
 */
export function isWithinInteractRange(
  px: number,
  py: number,
  targetX: number,
  targetY: number,
  radius: number
): boolean {
  if (!Number.isFinite(px) || !Number.isFinite(py) || radius <= 0) return false;
  return Math.hypot(px - targetX, py - targetY) <= radius;
}




