import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePlanetAcousticProfile,
  computePlayerNoiseDb,
  evaluateCreatureSoundReaction,
} from './acoustics';
import {
  HABITAT_META,
  classifyTerrainZone,
  evaluateTameTakeState,
  generatePlanetHabitats,
  getTameTakeProximity,
} from './habitats';
import { PLANET_RADIUS, WORLD_SCALE_MULTIPLIER, createDefaultAtmosphere, createDefaultTerrain } from './generators';
import { generatePlanetCreatures } from './combat';

test('planetary world scale is expanded 20x with 1120m radius', () => {
  assert.equal(WORLD_SCALE_MULTIPLIER, 20);
  assert.equal(PLANET_RADIUS, 1120);
});

test('planetary acoustics vary by atmosphere density, pressure, wind, and biome', () => {
  const denseAtmo = {
    ...createDefaultAtmosphere(11, 'crystalline'),
    pressureAtm: 2.1,
    density: 0.95,
    windSpeed: 0.08,
  };
  const thinAtmo = {
    ...createDefaultAtmosphere(12, 'obsidian'),
    pressureAtm: 0.25,
    density: 0.15,
    windSpeed: 0.65,
  };

  const denseProfile = computePlanetAcousticProfile(denseAtmo, 'crystalline');
  const thinProfile = computePlanetAcousticProfile(thinAtmo, 'obsidian');
  assert.ok(denseProfile.multiplier > thinProfile.multiplier);
  assert.ok(denseProfile.propagationRange > thinProfile.propagationRange);

  const quietDb = computePlayerNoiseDb(
    { moving: false, sprinting: false, flying: false, mining: false, firing: false, building: false },
    denseProfile
  );
  const loudDb = computePlayerNoiseDb(
    { moving: true, sprinting: true, flying: false, mining: false, firing: true, building: false },
    denseProfile
  );
  assert.ok(loudDb > quietDb + 35);

  const creatures = generatePlanetCreatures(77, 'crystalline', 'xenocrystal', 'ferrite');
  const passive = creatures.find((c) => c.aggression === 'passive') ?? creatures[0];
  const apex = creatures.find((c) => c.aggression === 'apex') ?? creatures[creatures.length - 1];

  const quietReaction = evaluateCreatureSoundReaction(passive, quietDb, 28, denseProfile);
  assert.equal(quietReaction.reaction, 'calm');

  const loudPassive = evaluateCreatureSoundReaction({ ...passive, aggression: 'passive' }, loudDb, 16, denseProfile);
  assert.equal(loudPassive.reaction, 'flee_to_nest');

  const loudApex = evaluateCreatureSoundReaction({ ...apex, aggression: 'apex' }, loudDb, 16, denseProfile);
  assert.equal(loudApex.reaction, 'defend_habitat');
});

test('terrain zones classify deep lakes, scalable hills, and unscalable shear cliffs', () => {
  const flat = classifyTerrainZone(8, -10, 8, 0.01, false, false);
  assert.equal(flat.zone, 'sanctuary');
  assert.equal(flat.scalable, true);
  assert.equal(flat.inDeepWater, false);

  const lake = classifyTerrainZone(-34, -10, 4, 0.25, false, false);
  assert.equal(lake.zone, 'lake_basin');
  assert.equal(lake.inDeepWater, true);
  assert.ok(lake.movementMult < 0.7);

  const cliff = classifyTerrainZone(95, -10, 44, 0.3, false, false);
  assert.equal(cliff.zone, 'highlands');
  assert.equal(cliff.scalable, false);
  assert.equal(cliff.movementMult, 0);

  const cliffFlying = classifyTerrainZone(95, -10, 44, 0.3, true, false);
  assert.equal(cliffFlying.scalable, true);
  assert.equal(cliffFlying.movementMult, 1);

  const cliffClimbGear = classifyTerrainZone(95, -10, 44, 0.3, false, true);
  assert.equal(cliffClimbGear.scalable, true);
});

test('habitats generate starter living zones close to landing pad and cover all 5 types', () => {
  const terrain = createDefaultTerrain(42819, 'verdant');
  const habitats = generatePlanetHabitats(terrain, 'verdant', 'ferrite', 'biopolymer', 12);
  assert.equal(habitats.length, 12);
  assert.equal(habitats[0].kind, 'burrow_nest');
  assert.equal(habitats[1].kind, 'cave_den');
  assert.equal(habitats[2].kind, 'flora_grove');
  assert.ok(habitats.every((h) => Boolean(HABITAT_META[h.kind])));
  assert.ok(habitats.some((h) => h.kind === 'ridge_roost'));
  assert.ok(habitats.some((h) => h.kind === 'lakeshore_reef'));
});

test('size-scaled TAME/TAKE proximity and permanent takeLocked enforcement', () => {
  assert.equal(getTameTakeProximity('small'), 9);
  assert.equal(getTameTakeProximity('medium'), 14);
  assert.equal(getTameTakeProximity('large'), 22);

  const creatures = generatePlanetCreatures(99, 'verdant', 'ferrite', 'xenocrystal');
  const small = creatures.find((c) => c.tier === 'small')!;
  const large = creatures.find((c) => c.tier === 'large')!;

  const tooFarSmall = evaluateTameTakeState(small, 12, 15, 1.0, false);
  assert.equal(tooFarSmall.inRange, false);
  assert.equal(tooFarSmall.canTame, false);
  assert.equal(tooFarSmall.canTake, false);

  const inRangeLarge = evaluateTameTakeState(large, 18, 15, 1.0, false);
  assert.equal(inRangeLarge.inRange, true);
  assert.equal(inRangeLarge.canTame, true);
  assert.equal(inRangeLarge.canTake, true);

  // Quiet approach increases tame potential vs loud gunfire
  const quietPot = evaluateTameTakeState(small, 6, 12, 1.0, false).tamePotentialPct;
  const loudPot = evaluateTameTakeState(small, 6, 92, 1.0, false).tamePotentialPct;
  assert.ok(quietPot > loudPot);

  // Once TAKE is used (takeLocked = true), taming is PERMANENTLY disabled and potential drops to 0
  const locked = evaluateTameTakeState(small, 4, 10, 0.5, true);
  assert.equal(locked.canTame, false);
  assert.equal(locked.canTake, false);
  assert.equal(locked.tamePotentialPct, 0);
  assert.ok(locked.lockReason?.includes('Locked'));
});
