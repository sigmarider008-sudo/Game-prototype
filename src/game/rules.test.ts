import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerDamage,
  buildWavePlan,
  calculateKillScore,
  calculateVowMultiplier,
  calculateWarmthMultiplier,
  canCancelSwingIntoCombo,
  chooseSafeSpawnPoint,
  clampToArena,
  computeBossHealthBarState,
  computeCleaveBonusScore,
  computeJoystickVector,
  computeParryDeflectVelocity,
  computePillarFogShadow,
  computeRunCinders,
  computeRunGrade,
  computeSwingPhaseDurations,
  computeVolumetricFogProfile,
  derivePlayerStats,
  findCompletedResonance,
  findConnectedGamepad,
  findSynergyHint,
  getActiveResonances,
  getEliteSpawnChance,
  getEnemyBaseStats,
  getNextUpgradeCost,
  isCrescentWaveHit,
  isPerfectParryWindow,
  isPlayerDefeated,
  isTargetHitByArc,
  isWaveCleared,
  isWithinInteractRange,
  mapScreenDeltaToLocal,
  mapScreenPointToLocal,
  parseGamepadInput,
  pickDraftRelics,
  sanitizeSanctuaryProfile,
} from './rules';
import {
  buildGateChoices,
  CLOISTER_POOL,
  createRoomBraziers,
  createRoomPillars,
  findTriggeredGate,
  getRoomWaveNumber,
  isInCloisterWater,
  isInKilnAura,
  KILN_PIT,
} from './rooms';
import { createSeededRandom, pointToSegmentDist, resolveCircleOverlap } from './math';
import {
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  ARENA_BOTTOM,
  ARENA_CX,
  ARENA_CY,
  RELIC_CATALOG,
  RESONANCE_CATALOG,
} from './constants';

test('warmth multiplier scales cleanly with lit braziers', () => {
  assert.equal(calculateWarmthMultiplier(0), 1);
  assert.equal(calculateWarmthMultiplier(1), 1);
  assert.equal(calculateWarmthMultiplier(2), 2);
  assert.equal(calculateWarmthMultiplier(3), 3);
  assert.equal(calculateWarmthMultiplier(4), 4);
  assert.equal(calculateWarmthMultiplier(9), 4);
});

test('kill score reflects warmth multiplier, combo, difficulty, and parry bonus', () => {
  const base = calculateKillScore(100, 1, 'standard', 0, false);
  const warm = calculateKillScore(100, 4, 'standard', 0, false);
  const parry = calculateKillScore(100, 2, 'standard', 0, true);
  const eclipse = calculateKillScore(100, 2, 'eclipse', 4, false);

  assert.equal(base, 100);
  assert.equal(warm, 400);
  assert.equal(parry, 300);
  assert.ok(eclipse > calculateKillScore(100, 2, 'standard', 4, false));
});

test('player damage reaches zero honestly with no hidden floor', () => {
  assert.equal(applyPlayerDamage(5, 1), 4);
  assert.equal(applyPlayerDamage(1, 1), 0);
  assert.equal(applyPlayerDamage(1, 5), 0);
  assert.equal(isPlayerDefeated(0), true);
  assert.equal(isPlayerDefeated(1), false);
});

test('melee arc hit detection respects distance and aim cone', () => {
  // Directly in front
  assert.equal(isTargetHitByArc(0, 0, 0, Math.PI / 3, 100, 80, 0, 16), true);
  // Directly behind at distance
  assert.equal(isTargetHitByArc(0, 0, 0, Math.PI / 3, 100, -80, 0, 16), false);
  // Out of range even in front
  assert.equal(isTargetHitByArc(0, 0, 0, Math.PI / 3, 100, 140, 0, 16), false);
  // Close-quarters overlap hits generously
  assert.equal(isTargetHitByArc(0, 0, 0, Math.PI / 3, 100, -10, 0, 16), true);
});

test('parry deflection reverses and accelerates projectiles toward target', () => {
  const deflected = computeParryDeflectVelocity(100, 100, -300, 0, 2.0, 400, 100);
  assert.ok(deflected.vx > 480);
  assert.ok(Math.abs(deflected.vy) < 1);

  const fallback = computeParryDeflectVelocity(0, 0, 300, 0, 2.0);
  assert.ok(fallback.vx < -480);
});

test('wave plans ramp count, archetype variety, token cap, and trigger boss after 2 waves', () => {
  const w1 = buildWavePlan(1, 'standard');
  const w2 = buildWavePlan(2, 'standard');
  const w3 = buildWavePlan(3, 'standard');
  const w6 = buildWavePlan(6, 'standard');

  assert.equal(w1.isBoss, false);
  assert.equal(w2.isBoss, false);
  assert.ok(w1.attackTokenCap < w2.attackTokenCap);
  assert.ok(w2.entries.some((e) => e.kind === 'ram'));
  assert.ok(w2.entries.some((e) => e.kind === 'snuffer'));
  assert.equal(w3.isBoss, true);
  assert.equal(w3.entries[0].kind, 'warden');
  assert.equal(w6.isBoss, true);
  assert.equal(isWaveCleared(0, 0), true);
  assert.equal(isWaveCleared(1, 0), false);
  assert.equal(isWaveCleared(0, 1), false);
});

test('relics modify player stats accurately', () => {
  const base = derivePlayerStats('standard', []);
  const geared = derivePlayerStats('standard', [
    'iron_clapper',
    'ginkgo_stride',
    'brass_ward',
    'saffron_oil',
    'hearth_mender',
    'temple_echo',
  ]);

  assert.ok(geared.attackDamage > base.attackDamage);
  assert.ok(geared.dashCooldown < base.dashCooldown);
  assert.ok(geared.parryRadius > base.parryRadius);
  assert.ok(geared.brazierDrainMult < base.brazierDrainMult);
  assert.equal(geared.maxHp, base.maxHp + 1);
  assert.equal(geared.brazierIgniteBlast, true);
  assert.equal(geared.parryHealsOnStreak, true);
  assert.equal(geared.ironBastion, true);
});

test('draft picker returns 3 unique relics preferring unowned ones', () => {
  const rng = createSeededRandom(42);
  const draft = pickDraftRelics(['iron_clapper', 'ginkgo_stride'], rng);
  assert.equal(draft.length, 3);
  const ids = new Set(draft.map((d) => d.id));
  assert.equal(ids.size, 3);
  assert.equal(ids.has('iron_clapper'), false);
  assert.equal(ids.has('ginkgo_stride'), false);
});

test('spawn points keep safe opening distance inside courtyard bounds', () => {
  const rng = createSeededRandom(99);
  for (let i = 0; i < 20; i++) {
    const pt = chooseSafeSpawnPoint(ARENA_CX, ARENA_CY, rng);
    assert.ok(pt.x >= ARENA_LEFT && pt.x <= ARENA_RIGHT);
    assert.ok(pt.y >= ARENA_TOP && pt.y <= ARENA_BOTTOM);
    assert.ok(Math.hypot(pt.x - ARENA_CX, pt.y - ARENA_CY) >= 250);
  }
});

test('arena clamping and circle/segment geometry math hold', () => {
  const c = clampToArena(10, 10, 20);
  assert.equal(c.hitWall, true);
  assert.equal(c.x, ARENA_LEFT + 20);
  assert.equal(c.y, ARENA_TOP + 20);

  const overlap = resolveCircleOverlap(10, 0, 12, 0, 0, 10);
  assert.equal(overlap.hit, true);
  assert.ok(overlap.pushX > 11);

  assert.equal(pointToSegmentDist(5, 3, 0, 0, 10, 0), 3);
  assert.equal(pointToSegmentDist(14, 0, 0, 0, 10, 0), 4);
});

test('enemy stats scale cleanly across difficulties and waves', () => {
  const stdW1 = getEnemyBaseStats('wisp', 'standard', 1);
  const eclW4 = getEnemyBaseStats('wisp', 'eclipse', 4);
  const boss = getEnemyBaseStats('warden', 'standard', 5);
  assert.ok(eclW4.hp > stdW1.hp);
  assert.ok(eclW4.speed > stdW1.speed);
  assert.ok(boss.hp >= 500);
});

test('run grade calculation assigns S, A, B, and C thresholds deterministically', () => {
  assert.equal(
    computeRunGrade({
      outcome: 'victory',
      waveReached: 3,
      damageTaken: 0,
      parriesLanded: 5,
      score: 9000,
    }),
    'S'
  );
  assert.equal(
    computeRunGrade({
      outcome: 'victory',
      waveReached: 3,
      damageTaken: 5,
      parriesLanded: 1,
      score: 4000,
    }),
    'A'
  );
  assert.equal(
    computeRunGrade({
      outcome: 'gameover',
      waveReached: 3,
      damageTaken: 5,
      parriesLanded: 3,
      score: 3600,
    }),
    'B'
  );
  assert.equal(
    computeRunGrade({
      outcome: 'gameover',
      waveReached: 1,
      damageTaken: 5,
      parriesLanded: 0,
      score: 200,
    }),
    'C'
  );
});

test('crescent blade wave collision matches wide curved slash geometry', () => {
  // Moving downward at (0, 0) -> (0, 370), radius 22, target radius 15
  assert.equal(isCrescentWaveHit(0, 0, 0, 370, 22, 0, 26, 15), true); // leading edge center
  assert.equal(isCrescentWaveHit(0, 0, 0, 370, 22, 36, 4, 15), true); // wide right crescent wing
  assert.equal(isCrescentWaveHit(0, 0, 0, 370, 22, -36, 4, 15), true); // wide left crescent wing
  assert.equal(isCrescentWaveHit(0, 0, 0, 370, 22, 75, 0, 15), false); // outside wing span
  assert.equal(isCrescentWaveHit(0, 0, 0, 370, 22, 0, -45, 15), false); // well behind wave
});

test('joystick vector calculation applies deadzone, radial clamp, and knob containment', () => {
  const center = computeJoystickVector(0, 0, 34);
  assert.equal(center.moveX, 0);
  assert.equal(center.moveY, 0);
  assert.equal(center.knobX, 0);
  assert.equal(center.knobY, 0);

  // Inside deadzone (3px / 34px = 0.088 <= 0.14): no drift movement, subtle knob feedback
  const dead = computeJoystickVector(3, 0, 34, 0.14);
  assert.equal(dead.moveX, 0);
  assert.equal(dead.moveY, 0);
  assert.equal(dead.knobX, 3);

  // Diagonal pull beyond socket radius must stay on unit circle and knob within maxRadius
  const diag = computeJoystickVector(60, 60, 34, 0.14);
  const moveLen = Math.hypot(diag.moveX, diag.moveY);
  const knobLen = Math.hypot(diag.knobX, diag.knobY);
  assert.ok(Math.abs(moveLen - 1) < 0.001);
  assert.ok(Math.abs(knobLen - 34) < 0.001);
  assert.ok(Math.abs(diag.moveX - diag.moveY) < 0.001);
});

test('landscape 90deg CW rotation maps screen pointer coords and deltas accurately', () => {
  // Unrotated identity
  assert.deepEqual(mapScreenDeltaToLocal(10, -5, false), { x: 10, y: -5 });
  assert.deepEqual(
    mapScreenPointToLocal(120, 80, { left: 20, top: 10, right: 410 }, false),
    { x: 100, y: 70 }
  );

  // Rotated 90deg CW inside a 390x844 portrait screen -> 844x390 local landscape stage
  const rect = { left: 0, top: 0, right: 390 };
  // Screen top-right (390, 0) = local top-left (0, 0)
  assert.deepEqual(mapScreenPointToLocal(390, 0, rect, true), { x: 0, y: 0 });
  // Screen bottom-right (390, 844) = local top-right (844, 0)
  assert.deepEqual(mapScreenPointToLocal(390, 844, rect, true), { x: 844, y: 0 });
  // Screen top-left (0, 0) = local bottom-left (0, 390)
  assert.deepEqual(mapScreenPointToLocal(0, 0, rect, true), { x: 0, y: 390 });
  // Screen bottom-left (0, 844) = local bottom-right (844, 390)
  assert.deepEqual(mapScreenPointToLocal(0, 844, rect, true), { x: 844, y: 390 });

  // Dragging down on screen moves right in rotated landscape; dragging right moves up
  assert.deepEqual(mapScreenDeltaToLocal(0, 25, true), { x: 25, y: 0 });
  assert.deepEqual(mapScreenDeltaToLocal(25, 0, true), { x: 0, y: -25 });
});

test('multi-room temple progression builds valid gate choices and distinct layouts', () => {
  const g1 = buildGateChoices(1, false);
  assert.equal(g1.length, 2);
  assert.deepEqual(g1.map((g) => g.targetRoom).sort(), ['belfries', 'cloister']);

  const g2 = buildGateChoices(2, false);
  assert.equal(g2.length, 2);
  assert.deepEqual(g2.map((g) => g.targetRoom).sort(), ['kiln', 'shrine']);

  const g3 = buildGateChoices(3, false);
  assert.equal(g3.length, 1);
  assert.equal(g3[0].targetRoom, 'sanctum');

  assert.equal(createRoomBraziers('sanctum').length, 6);
  const belfryPillars = createRoomPillars('belfries');
  assert.equal(belfryPillars.length, 2);
  assert.equal(belfryPillars.every((p) => p.kind === 'bell'), true);

  // Sunken Cloister center bridge stays dry while upper/lower pool water slows
  assert.equal(isInCloisterWater(ARENA_CX, ARENA_CY), false);
  assert.equal(isInCloisterWater(ARENA_CX, CLOISTER_POOL.y + 40), true);

  // Incense Kiln aura activates in the perimeter ring outside the solid ember grate
  assert.equal(isInKilnAura(KILN_PIT.x, KILN_PIT.y), false);
  assert.equal(isInKilnAura(KILN_PIT.x + 120, KILN_PIT.y), true);
  assert.equal(isInKilnAura(KILN_PIT.x + 240, KILN_PIT.y), false);

  // Open gate threshold detection works for both north and east torii doors
  assert.equal(findTriggeredGate(ARENA_CX, ARENA_TOP + 20, g1)?.dir, 'north');
  assert.equal(findTriggeredGate(ARENA_RIGHT - 20, ARENA_CY, g1)?.dir, 'east');
  assert.equal(findTriggeredGate(ARENA_CX, ARENA_CY, g1), null);
});

test('endless mode cycles rooms cleanly, spawns a boss in every sanctum, and scales combat waves', () => {
  // Room 4 Sanctum finale must spawn the Eclipse Warden (boss wave 4)
  const r4Wave = getRoomWaveNumber('sanctum', 4);
  assert.equal(r4Wave, 4);
  const r4Plan = buildWavePlan(r4Wave, 'standard', true);
  assert.equal(r4Plan.isBoss, true);
  assert.equal(r4Plan.entries.some((e) => e.kind === 'warden'), true);

  // Endless gate cycle after victory: 4->5(kiln/shrine), 5->6(sanctum), 6->7(cloister/belfries),
  // 7->8(kiln/shrine), 8->9(sanctum), 9->10(cloister/belfries)
  assert.deepEqual(buildGateChoices(4, true).map((g) => g.targetRoom).sort(), ['kiln', 'shrine']);
  assert.deepEqual(buildGateChoices(5, true).map((g) => g.targetRoom), ['sanctum']);
  assert.deepEqual(buildGateChoices(6, true).map((g) => g.targetRoom).sort(), ['belfries', 'cloister']);
  assert.deepEqual(buildGateChoices(7, true).map((g) => g.targetRoom).sort(), ['kiln', 'shrine']);
  assert.deepEqual(buildGateChoices(8, true).map((g) => g.targetRoom), ['sanctum']);
  assert.deepEqual(buildGateChoices(9, true).map((g) => g.targetRoom).sort(), ['belfries', 'cloister']);

  // Every Endless Sanctum room (6, 9, 12) must spawn a scaled Warden boss
  const bossHp6 = getEnemyBaseStats('warden', 'standard', getRoomWaveNumber('sanctum', 6)).hp;
  const bossHp9 = getEnemyBaseStats('warden', 'standard', getRoomWaveNumber('sanctum', 9)).hp;
  const bossHp12 = getEnemyBaseStats('warden', 'standard', getRoomWaveNumber('sanctum', 12)).hp;
  assert.equal(buildWavePlan(getRoomWaveNumber('sanctum', 6), 'standard', true).isBoss, true);
  assert.equal(buildWavePlan(getRoomWaveNumber('sanctum', 9), 'standard', true).isBoss, true);
  assert.equal(buildWavePlan(getRoomWaveNumber('sanctum', 12), 'standard', true).isBoss, true);
  assert.equal(bossHp9 > bossHp6 && bossHp12 > bossHp9, true);

  // Endless non-boss combat rooms must escalate strictly past wave 3 without becoming accidental boss waves
  const w7 = getRoomWaveNumber('cloister', 7);
  const w8 = getRoomWaveNumber('kiln', 8);
  assert.equal(w7, 7);
  assert.equal(w8, 8);
  const p8 = buildWavePlan(w8, 'standard', false);
  assert.equal(p8.isBoss, false);
  assert.equal(p8.entries.some((e) => e.kind === 'warden'), false);
  assert.equal(p8.entries.length > buildWavePlan(3, 'standard', false).entries.length, true);

  // Relic draft never runs dry even if all unique relics are owned
  const fullPool = pickDraftRelics(
    ['iron_clapper', 'ginkgo_stride', 'brass_ward', 'saffron_oil', 'twin_chime', 'hearth_mender', 'ember_edge', 'temple_echo'],
    () => 0.5
  );
  assert.equal(fullPool.length, 3);
  assert.equal(new Set(fullPool.map((r) => r.id)).size, 3);
});

test('censer styles and temple vows alter player stats and reward multipliers accurately', () => {
  const pilgrim = derivePlayerStats('standard', []);
  const twin = derivePlayerStats('standard', [], 'twin');
  const bronze = derivePlayerStats('standard', [], 'bronze');

  assert.ok(twin.swingDurationScale < pilgrim.swingDurationScale);
  assert.ok(twin.dashCooldown < pilgrim.dashCooldown);
  assert.ok(twin.moveSpeed > pilgrim.moveSpeed);
  assert.ok(bronze.attackDamage > pilgrim.attackDamage);
  assert.ok(bronze.parryRadius > pilgrim.parryRadius);
  assert.ok(bronze.swingDurationScale > pilgrim.swingDurationScale);

  const vowed = derivePlayerStats('standard', [], 'pilgrim', ['dimming_night', 'fragile_seal', 'silent_chime']);
  assert.equal(vowed.maxHp, pilgrim.maxHp - 1);
  assert.ok(vowed.attackDamage > pilgrim.attackDamage);
  assert.ok(vowed.brazierDrainMult > pilgrim.brazierDrainMult);
  assert.ok(vowed.parryCooldown > pilgrim.parryCooldown);
  assert.equal(calculateVowMultiplier(['dimming_night', 'fragile_seal', 'fierce_tide', 'silent_chime']), 2.3);

  const fastWisp = getEnemyBaseStats('wisp', 'standard', 1, false, false, true);
  const normalWisp = getEnemyBaseStats('wisp', 'standard', 1, false, false, false);
  assert.ok(fastWisp.speed > normalWisp.speed);
});

test('blessing stacking and all four resonances cover every relic symmetrically', () => {
  const stackOne = derivePlayerStats('standard', ['iron_clapper']);
  const stackTwo = derivePlayerStats('standard', ['iron_clapper', 'iron_clapper']);
  assert.ok(stackTwo.attackDamage > stackOne.attackDamage);

  assert.equal(findCompletedResonance(['saffron_oil'], 'ember_edge')?.id, 'blazing_hearth');
  assert.equal(findCompletedResonance(['iron_clapper'], 'hearth_mender')?.id, 'iron_bastion');
  assert.equal(findCompletedResonance(['saffron_oil'], 'saffron_oil'), null);
  assert.equal(findSynergyHint([], 'ember_edge')?.partner.id, 'saffron_oil');
  assert.equal(findSynergyHint([], 'iron_clapper')?.resonance.id, 'iron_bastion');
  assert.equal(findSynergyHint(['saffron_oil'], 'ember_edge'), null);
  assert.equal(findSynergyHint(['ember_edge'], 'ember_edge'), null);

  // Every single relic belongs to a unique Resonance pair across all 4 resonances
  const resonanceRelics = Object.values(RESONANCE_CATALOG).flatMap((r) => r.pair);
  assert.equal(resonanceRelics.length, Object.keys(RELIC_CATALOG).length);
  assert.equal(new Set(resonanceRelics).size, Object.keys(RELIC_CATALOG).length);

  const withResonances = derivePlayerStats('standard', [
    'saffron_oil',
    'ember_edge',
    'twin_chime',
    'brass_ward',
    'ginkgo_stride',
    'temple_echo',
    'iron_clapper',
    'hearth_mender',
  ]);
  assert.equal(withResonances.blazingHearth, true);
  assert.equal(withResonances.goldenVolley, true);
  assert.equal(withResonances.galeBell, true);
  assert.equal(withResonances.ironBastion, true);
  assert.deepEqual(getActiveResonances(['iron_clapper', 'hearth_mender']), ['iron_bastion']);
});

test('hearth forge upgrades, perfect parry window, cleave bonus, and profile migration hold', () => {
  const base = derivePlayerStats('standard', []);
  const upgraded = derivePlayerStats('standard', [], 'pilgrim', [], {
    kindled_wick: 2,
    bell_harmonics: 3,
    cinder_vessel: 2,
  });
  assert.ok(upgraded.brazierDrainMult < base.brazierDrainMult);
  assert.ok(upgraded.attackDamage > base.attackDamage);
  assert.ok(upgraded.parryRadius > base.parryRadius);
  assert.ok(upgraded.cinderGainMult > 1.25);

  assert.equal(getNextUpgradeCost('kindled_wick', 0), 25);
  assert.equal(getNextUpgradeCost('kindled_wick', 3), null);

  // First 0.11s of 0.28s parry window triggers Perfect Parry
  assert.equal(isPerfectParryWindow(0.28), true);
  assert.equal(isPerfectParryWindow(0.2), true);
  assert.equal(isPerfectParryWindow(0.1), false);
  assert.equal(isPerfectParryWindow(0), false);

  assert.equal(computeCleaveBonusScore(1, 2, 'standard'), 0);
  assert.equal(computeCleaveBonusScore(2, 2, 'standard'), 150);
  assert.equal(computeCleaveBonusScore(3, 4, 'standard'), 600);

  // Older saved profile without `upgrades` migrates cleanly preserving cinders/unlocks
  const migrated = sanitizeSanctuaryProfile({
    cinders: 140,
    unlockedCensers: ['pilgrim', 'twin'],
    equippedCenser: 'twin',
    activeVows: ['fierce_tide'],
    stats: { totalRuns: 4, victories: 2, totalParries: 9, bestEndlessRoom: 7 },
  });
  assert.equal(migrated.cinders, 140);
  assert.equal(migrated.equippedCenser, 'twin');
  assert.deepEqual(migrated.upgrades, {});
  assert.equal(migrated.stats.bestEndlessRoom, 7);
});

test('cursed elites scale HP, score, and cinder payouts cleanly', () => {
  assert.equal(getEliteSpawnChance(1, false), 0);
  assert.ok(getEliteSpawnChance(3, false) > 0);
  assert.ok(getEliteSpawnChance(4, true) > getEliteSpawnChance(4, false));

  const norm = getEnemyBaseStats('ram', 'standard', 3, false, false);
  const elite = getEnemyBaseStats('ram', 'standard', 3, true, true);
  assert.ok(elite.hp > norm.hp * 1.9);

  const cBase = computeRunCinders({
    outcome: 'gameover',
    enemiesDefeated: 12,
    elitesDefeated: 0,
    parriesLanded: 2,
    roomsCleared: 1,
    difficulty: 'standard',
    vows: [],
  });
  const cVowed = computeRunCinders({
    outcome: 'victory',
    enemiesDefeated: 30,
    elitesDefeated: 3,
    parriesLanded: 6,
    roomsCleared: 4,
    difficulty: 'eclipse',
    vows: ['fierce_tide'],
    cinderGainMult: 1.45,
  });
  assert.ok(cVowed > cBase * 3);
});

test('volumetric fog profile and pillar shadow occlusion scale across rooms, braziers, and difficulties', () => {
  const brightStandard = computeVolumetricFogProfile({
    difficulty: 'standard',
    roomId: 'courtyard',
    litCount: 4,
    braziersTotal: 4,
    bossTension: 0,
    bossPhase2: false,
    isTitle: false,
  });
  const darkStandard = computeVolumetricFogProfile({
    difficulty: 'standard',
    roomId: 'courtyard',
    litCount: 0,
    braziersTotal: 4,
    bossTension: 0,
    bossPhase2: false,
    isTitle: false,
  });
  assert.ok(darkStandard.groundDensity > brightStandard.groundDensity);
  assert.ok(brightStandard.carveRadiusScale > darkStandard.carveRadiusScale);

  const cloister = computeVolumetricFogProfile({
    difficulty: 'standard',
    roomId: 'cloister',
    litCount: 2,
    braziersTotal: 4,
    bossTension: 0,
    bossPhase2: false,
    isTitle: false,
  });
  const eclipseBoss = computeVolumetricFogProfile({
    difficulty: 'eclipse',
    roomId: 'sanctum',
    litCount: 2,
    braziersTotal: 6,
    bossTension: 0.9,
    bossPhase2: true,
    isTitle: false,
  });
  assert.ok(cloister.groundDensity > brightStandard.groundDensity);
  assert.ok(eclipseBoss.driftSpeedX > cloister.driftSpeedX);

  // Pillar casts shadow directly away from light source within range and skips out-of-range lights
  const shadow = computePillarFogShadow(200, 100, 28, 100, 100, 360);
  assert.ok(shadow !== null);
  assert.ok(Math.abs(shadow.angle) < 0.01);
  assert.ok(shadow.length > 70);
  assert.equal(computePillarFogShadow(800, 100, 28, 100, 100, 360), null);
});

test('boss health bar state computes fill, ghost trail, clamping, and phase II threshold', () => {
  const full = computeBossHealthBarState(600, 600, 600, 1);
  assert.equal(full.hpPct, 1);
  assert.equal(full.ghostPct, 1);
  assert.equal(full.isPhase2, false);
  assert.equal(full.crossedPhase2Threshold, false);

  const mid = computeBossHealthBarState(420, 600, 495, 1);
  assert.ok(Math.abs(mid.hpPct - 0.7) < 0.001);
  assert.ok(mid.ghostPct > mid.hpPct);
  assert.equal(mid.crossedPhase2Threshold, false);

  const phase2 = computeBossHealthBarState(240, 600, 310, 2);
  assert.ok(Math.abs(phase2.hpPct - 0.4) < 0.001);
  assert.equal(phase2.isPhase2, true);
  assert.equal(phase2.crossedPhase2Threshold, true);

  const clamped = computeBossHealthBarState(-40, 0, 120, 1);
  assert.equal(clamped.hpPct, 0);
  assert.equal(clamped.ghostPct, 1);
});

test('protagonist swing cadence is grounded and permits late-recovery combo canceling', () => {
  const light = computeSwingPhaseDurations(1, 1.0);
  const heavy = computeSwingPhaseDurations(3, 1.0);
  const lightTotal = light.windup + light.active + light.recovery;
  const heavyTotal = heavy.windup + heavy.active + heavy.recovery;

  assert.ok(lightTotal >= 0.19 && lightTotal <= 0.24);
  assert.ok(heavyTotal >= 0.28 && heavyTotal <= 0.34);
  assert.ok(heavy.windup > light.windup);

  assert.equal(canCancelSwingIntoCombo(false, 'windup', 0, 0.05, 1), true);
  assert.equal(canCancelSwingIntoCombo(true, 'windup', 0.01, 0.044, 1), false);
  assert.equal(canCancelSwingIntoCombo(true, 'active', 0.01, 0.095, 1), false);
  assert.equal(canCancelSwingIntoCombo(true, 'recovery', 0.05, 0.078, 1), false);
  assert.equal(canCancelSwingIntoCombo(true, 'recovery', 0.02, 0.078, 1), true);
  assert.equal(canCancelSwingIntoCombo(true, 'recovery', 0.06, 0.118, 3), false);
  assert.equal(canCancelSwingIntoCombo(true, 'recovery', 0.03, 0.118, 3), true);

  const pilgrim = derivePlayerStats('standard', [], 'pilgrim');
  const warden = getEnemyBaseStats('warden', 'standard', 3);
  assert.ok(pilgrim.attackDamage <= 18);
  assert.ok(warden.hp >= 750);
});

test('gamepad helper handles deadzones, D-pad, twin-stick aim, edge triggers, and disconnect', () => {
  // Disconnect / null safety
  assert.equal(findConnectedGamepad([null, { connected: false }]), null);
  const off = parseGamepadInput(null);
  assert.equal(off.connected, false);
  assert.equal(off.moveX, 0);
  assert.equal(off.buttons.attack, false);

  // Active pad inside deadzone yields zero movement and aim
  const padIdle = {
    connected: true,
    axes: [0.08, -0.05, 0.1, 0.12],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  };
  assert.equal(findConnectedGamepad([null, padIdle]), padIdle);
  const idle = parseGamepadInput(padIdle);
  assert.equal(idle.connected, true);
  assert.equal(idle.moveX, 0);
  assert.equal(idle.moveY, 0);
  assert.equal(idle.aimActive, false);

  // Analog stick + trigger attack + parry + pause rising edges
  const btns1 = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  btns1[7] = { pressed: false, value: 0.7 }; // RT trigger attack
  btns1[5] = { pressed: true, value: 1 };    // RB parry
  btns1[9] = { pressed: true, value: 1 };    // Start pause
  const frame1 = parseGamepadInput(
    { connected: true, axes: [0.9, 0, -0.8, 0.6], buttons: btns1 },
    idle.buttons
  );
  assert.ok(frame1.moveX > 0.8 && frame1.moveY === 0);
  assert.equal(frame1.aimActive, true);
  assert.ok(frame1.aimX < 0 && frame1.aimY > 0);
  assert.equal(frame1.buttons.attack, true);
  assert.equal(frame1.justPressed.attack, true);
  assert.equal(frame1.justPressed.parry, true);
  assert.equal(frame1.justPressed.pause, true);

  // Holding same buttons produces no repeat justPressed edges, while D-pad overrides stick diagonally
  const btns2 = btns1.map((b) => ({ ...b }));
  btns2[12] = { pressed: true, value: 1 }; // D-pad Up
  btns2[14] = { pressed: true, value: 1 }; // D-pad Left
  const frame2 = parseGamepadInput(
    { connected: true, axes: [0.9, 0, 0, 0], buttons: btns2 },
    frame1.buttons
  );
  assert.equal(frame2.buttons.attack, true);
  assert.equal(frame2.justPressed.attack, false);
  assert.equal(frame2.justPressed.parry, false);
  assert.equal(frame2.justPressed.pause, false);
  assert.ok(Math.abs(frame2.moveX + Math.SQRT1_2) < 0.01);
  assert.ok(Math.abs(frame2.moveY + Math.SQRT1_2) < 0.01);
  assert.equal(frame2.buttons.interact, false);

  // Gamepad X button (index 2) raises interact edge cleanly without triggering attack
  const btns3 = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  btns3[2] = { pressed: true, value: 1 };
  const frame3 = parseGamepadInput(
    { connected: true, axes: [0, 0, 0, 0], buttons: btns3 },
    frame2.buttons
  );
  assert.equal(frame3.buttons.interact, true);
  assert.equal(frame3.justPressed.interact, true);
  assert.equal(frame3.buttons.attack, false);
});

test('shrine interact range helper handles exact boundary, out-of-range, and invalid coords', () => {
  assert.equal(isWithinInteractRange(640, 352, 640, 352, 88), true);
  assert.equal(isWithinInteractRange(640, 440, 640, 352, 88), true);
  assert.equal(isWithinInteractRange(640, 441, 640, 352, 88), false);
  assert.equal(isWithinInteractRange(640, 352, 640, 352, 0), false);
  assert.equal(isWithinInteractRange(Number.NaN, 352, 640, 352, 88), false);
});




