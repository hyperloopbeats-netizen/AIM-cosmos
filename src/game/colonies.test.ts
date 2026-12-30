import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FOUNDING_POPULATION,
  SPECIALTY_POPULATION,
  collectOutput,
  colonyNeeds,
  createColony,
  sanitizeColonies,
  setSpecialty,
  stepColonies,
} from './colonies';
import { createLogistics } from './logistics';
import type { GalacticBaseRecord } from './galacticMap';
import type { PlacedStructure, StructureKind } from './types';

const T = 1_800_000_000_000;
const HOUR = 3_600_000;

function base(nexus = true): GalacticBaseRecord {
  return {
    id: 'b1', name: 'Haven', systemKey: '0:0', systemX: 0, systemY: 0, systemName: 'Sol', sunIndex: 0, planetIndex: 0,
    planetId: 'p1', planetName: 'Terra', anchorDir: [0, 1, 0], structureCount: 3,
    hasWarpGate: false, hasSubspaceRelay: false, hasStarHarvester: false, hasColonyNexus: nexus, updatedAt: 0,
  };
}
let n = 0;
const s = (kind: StructureKind, planetId = 'p1') =>
  ({ id: `s${n++}`, planetId, kind, x: 0, y: 0, z: 0, rotationY: 0, createdAt: 0 }) as PlacedStructure;
const goodBase = () => [s('colony_nexus'), s('hab_dome'), s('hab_dome'), s('o2_scrubber'), ...Array.from({ length: 7 }, () => s('bio_planter')), s('solar_array'), s('solar_array')];

test('a base becomes a colony only with a colony nexus', () => {
  const none = stepColonies({}, createLogistics(), [base(false)], [], T);
  assert.deepEqual(none.colonies, {});
  const some = stepColonies({}, createLogistics(), [base()], goodBase(), T);
  assert.equal(some.colonies.b1.population, FOUNDING_POPULATION);
});

test('a well supplied colony grows up to its housing', () => {
  const st = goodBase();
  const housing = colonyNeeds({ population: 6, specialty: 'none' }, base(), st, 0).housing;
  let c = { b1: createColony(T) };
  let lg = createLogistics();
  for (let h = 1; h <= 40; h++) {
    const r = stepColonies(c, lg, [base()], st, T + h * HOUR);
    c = r.colonies as typeof c;
    lg = r.logistics;
  }
  assert.ok(c.b1.population > FOUNDING_POPULATION * 2, `grew to ${c.b1.population}`);
  assert.ok(c.b1.population <= housing);
  // With few planters, food caps growth below housing.
  let lean = { b1: createColony(T) };
  const leanBase = [s('colony_nexus'), s('hab_dome'), s('hab_dome'), s('o2_scrubber'), s('bio_planter'), s('solar_array')];
  for (let h = 1; h <= 40; h++) lean = stepColonies(lean, createLogistics(), [base()], leanBase, T + h * HOUR).colonies as typeof lean;
  assert.ok(lean.b1.population < c.b1.population);
  assert.ok(c.b1.morale > 0.9);
});

test('without oxygen or food a colony shrinks and morale falls', () => {
  const bare = [s('colony_nexus')];
  let c = { b1: { ...createColony(T), population: 30 } };
  for (let h = 1; h <= 10; h++) c = stepColonies(c, createLogistics(), [base()], bare, T + h * HOUR).colonies as typeof c;
  assert.ok(c.b1.population < 30);
  assert.ok(c.b1.morale < 0.6);
});

test('colonists eat stored biopolymer when planters fall short', () => {
  const st = [s('colony_nexus'), s('o2_scrubber'), s('hab_dome')];
  const lg = { ...createLogistics(), storage: { b1: { biopolymer: 50 } } };
  const r = stepColonies({ b1: createColony(T) }, lg, [base()], st, T + HOUR);
  assert.ok((r.logistics.storage.b1.biopolymer ?? 0) < 50);
});

test('colonists refine stored ore into goods you can collect', () => {
  const lg = { ...createLogistics(), storage: { b1: { ferrite: 100, silicate: 100, helium3: 50 } } };
  const r = stepColonies({ b1: { ...createColony(T), population: 20, morale: 1 } }, lg, [base()], goodBase(), T + 2 * HOUR);
  const made = r.colonies.b1.output;
  assert.ok((made.alloy_plate ?? 0) > 0 && (made.energy_core ?? 0) > 0, JSON.stringify(made));
  assert.ok((r.logistics.storage.b1.ferrite ?? 0) < 100);
  const got = collectOutput(r.colonies, 'b1');
  assert.deepEqual(got.goods, made);
  assert.deepEqual(got.colonies.b1.output, {});
});

test('specialties open at 20 colonists and pay out', () => {
  const small = { b1: createColony(T) };
  assert.equal(setSpecialty(small, 'b1', 'research'), small);
  const big = setSpecialty({ b1: { ...createColony(T), population: SPECIALTY_POPULATION + 5, morale: 1 } }, 'b1', 'research');
  assert.equal(big.b1.specialty, 'research');
  const r = stepColonies(big, createLogistics(), [base()], goodBase(), T + HOUR);
  assert.ok(r.researchXp > 0 && r.credits === 0);
  const trade = setSpecialty({ b1: { ...createColony(T), population: 25, morale: 1 } }, 'b1', 'trade');
  assert.ok(stepColonies(trade, createLogistics(), [base()], goodBase(), T + HOUR).credits > 0);
});

test('colonies survive a save round trip, and junk is dropped', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const c = { b1: { ...createColony(T), output: { alloy_plate: 2 } } };
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), colonies: c }))).colonies, c);
  const junk = sanitizeColonies({ a: { population: 'x' }, b: { population: 9999, morale: 3, t: 1, specialty: 'evil', output: { medkit: 2, alloy_plate: -1 } } });
  assert.deepEqual(junk, { b: { population: 500, morale: 1, specialty: 'none', output: {}, progress: {}, t: 1 } });
});
