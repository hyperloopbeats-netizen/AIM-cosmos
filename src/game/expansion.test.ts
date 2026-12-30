import assert from 'node:assert/strict';
import test from 'node:test';
import type { CreatureSpec } from './combat.ts';
import type { PlacedStructure } from './types.ts';
import {
  ANIMAL_SKILLS,
  assignSkillForCreature,
  computeRanchBonuses,
  createInitialAnimalParts,
  createTamedAnimal,
  getAnimalUpgradeCost,
  getKillPartDrops,
  getTameDurationSec,
  stepTamedAnimals,
} from './domestication.ts';
import { resolveSphereCollisions } from './collision.ts';
import {
  buildPlanetMapPins,
  computeGalacticNetwork,
  dirToPlanetMapUV,
  isGalacticKind,
  type GalacticBaseRecord,
} from './galacticMap.ts';
import { offsetOnSphere, surfaceArcDist } from './buildSnap.ts';

function makeCreature(overrides: Partial<CreatureSpec> = {}): CreatureSpec {
  return {
    id: 1,
    name: 'Test Grazer',
    tier: 'small',
    aggression: 'passive',
    aggressionLevel: 1,
    attackLevel: 1,
    defenseLevel: 1,
    attackStyle: 'bite',
    maxHp: 40,
    speed: 3,
    scale: 1,
    bodyColor: '#86efac',
    accentColor: '#38bdf8',
    xpReward: 20,
    creditReward: 15,
    lootResource: 'biopolymer',
    lootAmount: 5,
    spawnDir: [0, 1, 0],
    ...overrides,
  };
}

function makeStructure(overrides: Partial<PlacedStructure> = {}): PlacedStructure {
  return {
    id: 's1',
    kind: 'wall_solid',
    planetId: 'p1',
    x: 0,
    y: 1,
    z: 0,
    rotationY: 0,
    elevation: 0,
    createdAt: 0,
    ...overrides,
  };
}

test('getTameDurationSec scales upward by tier and aggression level', () => {
  const smallPassive = getTameDurationSec(makeCreature({ tier: 'small', aggression: 'passive', aggressionLevel: 1 }));
  const mediumDef = getTameDurationSec(makeCreature({ tier: 'medium', aggression: 'defensive', aggressionLevel: 4 }));
  const largeApex = getTameDurationSec(makeCreature({ tier: 'large', aggression: 'apex', aggressionLevel: 10 }));

  assert.ok(smallPassive > 2 && smallPassive < 4);
  assert.ok(mediumDef > smallPassive);
  assert.ok(largeApex > mediumDef);
  assert.ok(largeApex >= 13);
});

test('createTamedAnimal assigns valid skills, roles, and buffers', () => {
  const apex = makeCreature({ id: 9, tier: 'large', aggression: 'apex', attackLevel: 9 });
  const pet = createTamedAnimal(apex, 'p1', 'Verdant Alpha', '0:0');
  assert.equal(pet.skillId, 'apex_hauler');
  assert.equal(pet.role, 'guard');
  assert.equal(pet.level, 1);
  assert.equal(pet.hopperCap, 120);
  assert.equal(assignSkillForCreature(makeCreature({ lootResource: 'aetherium' })), 'aether_siphon');
  assert.equal(assignSkillForCreature(makeCreature({ lootResource: 'helium3' })), 'cryo_carrier');
});

test('stepTamedAnimals accumulates resources/parts and respects subspaceBonus', () => {
  const pet = createTamedAnimal(makeCreature({ id: 2, lootResource: 'biopolymer' }), 'p1', 'Verdant', '0:0');
  const [normal] = stepTamedAnimals([pet], 10, 1.0);
  const [boosted] = stepTamedAnimals([pet], 10, 2.0);
  assert.ok(normal.resourceBuffer > 0);
  assert.ok(normal.partBuffer > 0);
  assert.ok(boosted.resourceBuffer > normal.resourceBuffer * 1.9);
  assert.ok(boosted.partBuffer > normal.partBuffer * 1.9);
  assert.ok(normal.bond > pet.bond);

  const [resting] = stepTamedAnimals([{ ...pet, role: 'rest' }], 10, 1.0);
  assert.equal(resting.resourceBuffer, 0);
  assert.ok(resting.bond > normal.bond);
});

test('getKillPartDrops, ranch bonuses, and upgrade cost work accurately', () => {
  const parts = createInitialAnimalParts();
  assert.equal(Object.keys(parts).length, 6);

  const largeDrops = getKillPartDrops(makeCreature({ tier: 'large', aggression: 'apex', attackLevel: 9 }));
  assert.equal(largeDrops.plasma_horn, 3);
  assert.equal(largeDrops.bio_hide, 1);

  const petA = {
    ...createTamedAnimal(makeCreature({ id: 10, tier: 'large', aggression: 'apex', attackLevel: 9 }), 'p1', 'P', '0:0'),
    resourceBuffer: 12.8,
    partBuffer: 3.4,
  };
  const bonuses = computeRanchBonuses([petA]);
  assert.equal(bonuses.defenseBonus, ANIMAL_SKILLS.apex_hauler.defenseBonus);
  assert.equal(bonuses.cargoBonus, ANIMAL_SKILLS.apex_hauler.cargoBonus);
  assert.equal(bonuses.totalPendingResources, 12);
  assert.equal(bonuses.totalPendingParts, 3);

  const cost = getAnimalUpgradeCost(petA);
  assert.equal(cost.partId, 'plasma_horn');
  assert.equal(cost.credits, 115);
  assert.equal(cost.parts, 2);
});

test('resolveSphereCollisions blocks solid walls and closed doors while keeping open doors and arches passable', () => {
  const R = 56;
  const wallDir = offsetOnSphere([0, 1, 0], 0, 18, 0, R);
  const wall = makeStructure({ id: 'w1', kind: 'wall_solid', x: wallDir[0], y: wallDir[1], z: wallDir[2] });
  const nearWall = offsetOnSphere(wallDir, 0, 0, 0.25, R);

  const pushed = resolveSphereCollisions(nearWall, 0, 0.55, [wall], new Set(), R, false);
  const origDist = surfaceArcDist(wallDir, nearWall, R);
  const pushedDist = surfaceArcDist(wallDir, pushed, R);
  assert.ok(pushedDist > origDist + 0.3, `Expected player pushed outside wall (${pushedDist} vs ${origDist})`);

  const door = makeStructure({ id: 'd1', kind: 'wall_door', x: wallDir[0], y: wallDir[1], z: wallDir[2] });
  const blockedDoor = resolveSphereCollisions(nearWall, 0, 0.55, [door], new Set(), R, false);
  assert.ok(surfaceArcDist(wallDir, blockedDoor, R) > origDist + 0.3, 'Closed door should block player');

  const passedOpenDoor = resolveSphereCollisions(nearWall, 0, 0.55, [door], new Set(['d1']), R, false);
  assert.ok(surfaceArcDist(wallDir, passedOpenDoor, R) < 0.35, 'Open door should let player walk through center');

  const arch = makeStructure({ id: 'a1', kind: 'wall_arch', x: wallDir[0], y: wallDir[1], z: wallDir[2] });
  const passedArch = resolveSphereCollisions(nearWall, 0, 0.55, [arch], new Set(), R, false);
  assert.ok(surfaceArcDist(wallDir, passedArch, R) < 0.35, 'Wall arch should let player walk through center');
});

test('resolveSphereCollisions blocks ship hull except open boarding ramp and leaves warp gate portal open', () => {
  const R = 56;
  const sideOfShip = offsetOnSphere([0, 1, 0], 0, 3.0, 0.0, R);
  const pushedFromShip = resolveSphereCollisions(sideOfShip, 0.5, 0.55, [], new Set(), R, true);
  assert.ok(
    surfaceArcDist([0, 1, 0], pushedFromShip, R) > surfaceArcDist([0, 1, 0], sideOfShip, R) + 1.0,
    'Ship side hull should push player outward'
  );

  const rampEntry = offsetOnSphere([0, 1, 0], 0, 0, 3.1, R);
  const atRamp = resolveSphereCollisions(rampEntry, 0.5, 0.55, [], new Set(), R, true);
  assert.ok(surfaceArcDist(rampEntry, atRamp, R) < 0.05, 'Ship boarding ramp corridor must stay open');

  const gateDir = offsetOnSphere([0, 1, 0], 0, -20, 0, R);
  const gate = makeStructure({ id: 'g1', kind: 'warp_gate', x: gateDir[0], y: gateDir[1], z: gateDir[2] });
  const insidePortal = offsetOnSphere(gateDir, 0, 0.2, 0.2, R);
  const afterGate = resolveSphereCollisions(insidePortal, 0.5, 0.55, [gate], new Set(), R, false);
  assert.ok(surfaceArcDist(insidePortal, afterGate, R) < 0.05, 'Warp gate portal center must stay passable');
});

test('galacticMap projects UV bounds, clusters pins, and computes network links and bonuses', () => {
  const north = dirToPlanetMapUV([0, 1, 0]);
  assert.equal(north.lat, 90);
  assert.equal(north.v, 0);
  assert.ok(north.u >= 0 && north.u <= 1);

  assert.equal(isGalacticKind('warp_gate'), true);
  assert.equal(isGalacticKind('base_beacon'), true);
  assert.equal(isGalacticKind('floor_tile'), false);

  const R = 56;
  const p1 = offsetOnSphere([0, 1, 0], 0, 14, 0, R);
  const p2 = offsetOnSphere([0, 1, 0], 0, 18, 0, R);
  const far = offsetOnSphere([0, 1, 0], 0, -30, 0, R);
  const structs = [
    makeStructure({ id: 'a', kind: 'floor_tile', x: p1[0], y: p1[1], z: p1[2] }),
    makeStructure({ id: 'b', kind: 'base_beacon', x: p2[0], y: p2[1], z: p2[2] }),
    makeStructure({ id: 'c', kind: 'warp_gate', x: far[0], y: far[1], z: far[2] }),
  ];

  const pins = buildPlanetMapPins(structs, [0, 1, 0], [0, 1, 0], R);
  assert.equal(pins.filter((p) => p.kind === 'beacon').length, 1);
  assert.equal(pins.filter((p) => p.kind === 'warp_gate').length, 1);
  assert.equal(pins.filter((p) => p.kind === 'ship').length, 1);
  assert.equal(pins.filter((p) => p.kind === 'player').length, 1);

  const records: GalacticBaseRecord[] = [
    {
      id: 'b1',
      name: 'Alpha Gate',
      systemKey: '0:0',
      systemX: 0,
      systemY: 0,
      systemName: 'Solis',
      sunIndex: 0,
      planetIndex: 0,
      planetId: 'p1',
      planetName: 'Verdant',
      anchorDir: [0, 1, 0],
      structureCount: 8,
      hasWarpGate: true,
      hasSubspaceRelay: true,
      hasStarHarvester: true,
      hasColonyNexus: false,
      updatedAt: 1,
    },
    {
      id: 'b2',
      name: 'Beta Gate',
      systemKey: '12:4',
      systemX: 12,
      systemY: 4,
      systemName: 'Vega',
      sunIndex: 0,
      planetIndex: 1,
      planetId: 'p2',
      planetName: 'Cryos',
      anchorDir: [0, 1, 0],
      structureCount: 5,
      hasWarpGate: true,
      hasSubspaceRelay: false,
      hasStarHarvester: false,
      hasColonyNexus: true,
      updatedAt: 2,
    },
  ];
  const allS = [
    makeStructure({ id: 's1', kind: 'warp_gate' }),
    makeStructure({ id: 's2', kind: 'subspace_relay' }),
    makeStructure({ id: 's3', kind: 'star_harvester' }),
    makeStructure({ id: 's4', kind: 'colony_nexus' }),
  ];
  const net = computeGalacticNetwork(allS, records);
  assert.equal(net.edges.length, 1);
  assert.equal(net.edges[0].kind, 'nexus');
  assert.ok(net.subspaceBonus > 2.0);
  assert.ok(net.warpFuelDiscount >= 0.6);
  assert.ok(net.harvesterRatePerSec > 0.2);
});
