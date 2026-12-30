import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRAFTING_RECIPES,
  applyCraftedItem,
  canCraftRecipe,
  createInitialCraftedInventory,
  createInitialSurvival,
  createInitialWeather,
  getActiveAfflictions,
  restAtShelter,
  rollNextWeather,
  stepSurvival,
} from './survival';
import {
  WEAPON_TIERS,
  computeDamageAgainst,
  createInitialWeapon,
  generatePlanetCreatures,
  getWeaponStats,
} from './combat';
import {
  BASE_PART_SPECS,
  computeBasePower,
  evaluateBaseProtection,
} from './baseBuilding';
import {
  createOffPlanetMiningOp,
  getMiningOpRatePerSec,
  getPlanetRenewableTraits,
  stepOffPlanetMiningOps,
} from './miningOps';
import { structureCargoBonus } from './gameplay';
import {
  PLANET_RADIUS,
  createDefaultFlora,
  createDefaultTerrain,
  generateSphericalFloraInstances,
  generateSphericalResourceNodes,
  generateSupplyCrates,
  generateSurfaceBoulders,
  samplePlanetoidHeight,
} from './generators';
import { createInitialResources } from './persistence';
import { getPlanetsForSun } from './universe';
import type { PlacedStructure } from './types';

test('BIO-FORGE full 10-vital survival drains outside, handles weather/rads/toxins, rests, and crafts 16 items', () => {
  assert.equal(CRAFTING_RECIPES.length, 16);
  const start = createInitialSurvival();
  const storm = {
    ...createInitialWeather(),
    kind: 'solar_flare' as const,
    label: 'Solar Flare',
    severity: 0.85,
    radPenalty: 1.8,
    toxinPenalty: 1.2,
    thermalPenalty: 0.9,
    o2Penalty: 0.4,
  };
  const drained = stepSurvival(start, {
    dt: 10,
    inSafeZone: false,
    weather: storm,
    hazardLevel: 0.7,
    shieldRating: 0.1,
    daemonBoost: 0,
    sprinting: true,
    flying: false,
  });
  assert.ok(drained.oxygen < start.oxygen);
  assert.ok(drained.hydration < start.hydration);
  assert.ok(drained.nutrition < start.nutrition);
  assert.ok(drained.stamina < start.stamina);
  assert.ok(drained.radiation > start.radiation);
  assert.ok(drained.toxicity > start.toxicity);

  const safe = stepSurvival(drained, {
    dt: 8,
    inSafeZone: true,
    hasOxygenUnit: true,
    hasMedPod: true,
    hazardLevel: 0.7,
    shieldRating: 0.2,
    daemonBoost: 1,
    sprinting: false,
    flying: false,
  });
  assert.ok(safe.oxygen > drained.oxygen);
  assert.ok(safe.radiation < drained.radiation);
  assert.ok(safe.toxicity < drained.toxicity);

  const rested = restAtShelter({ ...drained, fatigue: 15, radiation: 65, toxicity: 55 }, true);
  assert.equal(rested.fatigue, 100);
  assert.equal(rested.stamina, 100);
  assert.ok(rested.radiation < 20);

  const nextW = rollNextWeather(0.8, 3);
  assert.ok(nextW.label.length > 0);
  assert.ok(getActiveAfflictions({ ...start, oxygen: 12, radiation: 80 }, false).length >= 2);

  const res = createInitialResources();
  const inv = createInitialCraftedInventory();
  const medkit = CRAFTING_RECIPES.find((r) => r.id === 'medkit')!;
  assert.equal(canCraftRecipe(medkit, res, inv), true);

  const hurt = { ...start, health: 40 };
  const healed = applyCraftedItem('medkit', hurt);
  assert.equal(healed.survival.health, 95);

  const radCleared = applyCraftedItem('rad_serum', { ...start, radiation: 70 });
  assert.equal(radCleared.survival.radiation, 5);

  const armored = applyCraftedItem('weapon_kit', start);
  assert.equal(armored.survival.armorLevel, 1);
  assert.ok(armored.survival.defenseLevel > start.defenseLevel);
});

test('modular base building calculates enclosure shelter protection, gear locker bonus, and power grid', () => {
  assert.ok(BASE_PART_SPECS.floor_tile && BASE_PART_SPECS.wall_solid && BASE_PART_SPECS.wall_window && BASE_PART_SPECS.wall_door && BASE_PART_SPECS.roof_panel);

  const exposed = evaluateBaseProtection([0, 1, 0], [], 56, false);
  assert.equal(exposed.shelterStatus, 'Exposed');
  assert.equal(exposed.isEnclosed, false);

  const baseParts: PlacedStructure[] = [
    { id: 'f1', planetId: 'p1', kind: 'floor_tile', x: 0, y: 1, z: 0, rotationY: 0, createdAt: 1 },
    { id: 'w1', planetId: 'p1', kind: 'wall_solid', x: 0.02, y: 0.999, z: 0, rotationY: 0, createdAt: 1 },
    { id: 'w2', planetId: 'p1', kind: 'wall_window', x: -0.02, y: 0.999, z: 0, rotationY: 0, createdAt: 1 },
    { id: 'd1', planetId: 'p1', kind: 'wall_door', x: 0, y: 0.999, z: 0.02, rotationY: 0, createdAt: 1 },
    { id: 'r1', planetId: 'p1', kind: 'roof_panel', x: 0, y: 1, z: 0, rotationY: 0, createdAt: 1 },
    { id: 'g1', planetId: 'p1', kind: 'gear_locker', x: 0.01, y: 1, z: 0.01, rotationY: 0, createdAt: 1 },
    { id: 's1', planetId: 'p1', kind: 'solar_array', x: 0.08, y: 0.99, z: 0, rotationY: 0, createdAt: 1 },
    { id: 'u1', planetId: 'p1', kind: 'orbital_uplink', x: 0.1, y: 0.99, z: 0, rotationY: 0, createdAt: 1 },
  ];

  const enclosed = evaluateBaseProtection([0, 1, 0], baseParts, 56, false);
  assert.equal(enclosed.isEnclosed, true);
  assert.equal(enclosed.gearProtected, true);
  assert.ok(enclosed.protectionPct >= 80);

  const power = computeBasePower(baseParts);
  assert.equal(power.online, true);
  assert.ok(power.uplinkBonus > 1.3);
  assert.equal(structureCargoBonus({ gear_locker: 2, cargo_silo: 1 }), 75);
});

test('renewable planets and off-planet mining operations accumulate ore with uplink and overclock boosts', () => {
  const planets = getPlanetsForSun(0, 0, 42819);
  const samplePlanet = planets[0];
  const traits = getPlanetRenewableTraits(samplePlanet);
  assert.ok(traits.label.length > 0);
  if (traits.isRenewable) assert.ok(traits.regrowCycleSec > 0);

  const op = createOffPlanetMiningOp(samplePlanet, 'orbital_harvester');
  const baseRate = getMiningOpRatePerSec(op, 1);
  const boostedRate = getMiningOpRatePerSec({ ...op, powerMode: 'overclock', tier: 2 }, 1.35);
  assert.ok(boostedRate > baseRate * 2);

  const stepped = stepOffPlanetMiningOps([op], 20, 1.35);
  assert.ok(stepped.ops[0].buffer > 0);
  assert.ok(stepped.ops[0].totalExtracted > 0);
});

test('AEGIS-COMBAT upgrades weapon stats, mitigates damage by defense, and generates 3 creature tiers', () => {
  assert.equal(WEAPON_TIERS.length, 5);
  const base = createInitialWeapon();
  const baseStats = getWeaponStats(base);
  const upgradedStats = getWeaponStats({
    ...base,
    tier: 3,
    damageLevel: 2,
    fireRateLevel: 1,
    critLevel: 2,
    mode: 'rail',
  });
  assert.ok(upgradedStats.damage > baseStats.damage * 2);
  assert.ok(upgradedStats.attackLevel > baseStats.attackLevel);
  assert.ok(upgradedStats.armorPierce > baseStats.armorPierce);

  const dmgLowDef = computeDamageAgainst(40, 0.2, 1, false);
  const dmgHighDef = computeDamageAgainst(40, 0.2, 9, false);
  const dmgCrit = computeDamageAgainst(40, 0.2, 3, true);
  assert.ok(dmgLowDef > dmgHighDef);
  assert.ok(dmgCrit > computeDamageAgainst(40, 0.2, 3, false));

  const creatures = generatePlanetCreatures(777, 'verdant', 'ferrite', 'xenocrystal');
  assert.equal(creatures.filter((c) => c.tier === 'small').length, 12);
  assert.equal(creatures.filter((c) => c.tier === 'medium').length, 7);
  assert.equal(creatures.filter((c) => c.tier === 'large').length, 3);
  assert.ok(creatures.some((c) => c.aggression === 'apex' && c.aggressionLevel === 10));
  assert.ok(creatures.every((c) => c.attackLevel >= 1 && c.defenseLevel >= 1));
});

test('spherical planetoid generators keep north pole flat and guarantee abundant single primary resource', () => {
  assert.equal(PLANET_RADIUS, 1120);
  const terrain = createDefaultTerrain(42819, 'verdant');
  const flora = createDefaultFlora(42819, 'verdant');

  const poleH = samplePlanetoidHeight(0, 1, 0, terrain);
  const apronH = samplePlanetoidHeight(0.016, Math.sqrt(1 - 0.016 * 0.016), 0, terrain);
  assert.ok(Math.abs(poleH) < 0.05);
  assert.ok(Math.abs(apronH) < 0.05);

  const trees = generateSphericalFloraInstances(flora, terrain, 240);
  assert.ok(trees.length >= 120, `Expected dense trees, got ${trees.length}`);

  const veins = generateSphericalResourceNodes(terrain, 28);
  const primaryVeins = veins.filter((v) => v.isPrimary);
  const primaryTotal = primaryVeins.reduce((sum, v) => sum + v.maxAmount, 0);
  assert.ok(primaryVeins.length >= 20, `Expected dominant primary veins, got ${primaryVeins.length}`);
  assert.ok(primaryTotal >= 3000, `Expected abundant primary resource (>=3000), got ${primaryTotal}`);

  const crates = generateSupplyCrates(terrain, 14);
  assert.equal(crates.length, 14);

  const boulders = generateSurfaceBoulders(terrain, 65);
  assert.equal(boulders.length, 65);
});

test('shelter checks use the real planet size by default, so far walls do not count', async () => {
  const { PLANET_RADIUS } = await import('./generators');
  const at = (k: PlacedStructure['kind'], x: number, z: number, i: number): PlacedStructure => {
    const y = Math.sqrt(1 - x * x - z * z);
    return { id: `${k}${i}`, planetId: 'p1', kind: k, x, y, z, rotationY: 0, createdAt: 1 };
  };
  const layout = (d: number) => [
    at('floor_tile', 0, 0, 1), at('roof_panel', 0, 0, 2),
    at('wall_solid', d, 0, 3), at('wall_window', -d, 0, 4), at('wall_door', 0, d, 5), at('wall_solid', 0, -d, 6),
  ];
  // Walls about 1.1 m away enclose you on the real 1,120 m planet...
  assert.equal(evaluateBaseProtection([0, 1, 0], layout(0.001)).isEnclosed, true);
  // ...walls 22 m away do not, though they would on the old 56 m planet.
  assert.equal(evaluateBaseProtection([0, 1, 0], layout(0.02)).isEnclosed, false);
  assert.equal(evaluateBaseProtection([0, 1, 0], layout(0.02), 56).isEnclosed, true);
  assert.equal(PLANET_RADIUS, 1120);
});
