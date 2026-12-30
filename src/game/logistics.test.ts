import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_STORAGE,
  MAX_ROUTES,
  RIG_HAUL_RATE,
  ROUTE_RATE,
  SILO_STORAGE,
  addRoute,
  canCollectRigHere,
  createLogistics,
  deposit,
  haulRigs,
  removeRoute,
  sanitizeLogistics,
  servingBase,
  stepRoutes,
  storageCapacity,
  storedTotal,
  withdraw,
} from './logistics';
import { computeGalacticNetwork, type GalacticBaseRecord } from './galacticMap';
import type { OffPlanetMiningOp } from './miningOps';
import type { PlacedStructure } from './types';

function base(id: string, x: number, planetId: string, gate = false): GalacticBaseRecord {
  return {
    id, name: id, systemKey: `${x}:0`, systemX: x, systemY: 0, systemName: `S${x}`, sunIndex: 0, planetIndex: 0,
    planetId, planetName: planetId, anchorDir: [0, 1, 0], structureCount: 1,
    hasWarpGate: gate, hasSubspaceRelay: false, hasStarHarvester: false, hasColonyNexus: false, updatedAt: 0,
  };
}

function rig(id: string, x: number, planetId: string, buffer: number): OffPlanetMiningOp {
  return {
    id, planetId, planetName: planetId, systemX: x, systemY: 0, biome: 'verdant', resourceId: 'ferrite', renewable: false,
    kind: 'surface_rig', tier: 1, powerMode: 'balanced', active: true, buffer, maxBuffer: 200, totalExtracted: 0, installedAt: 0,
  };
}

const silo = (planetId: string): PlacedStructure =>
  ({ id: `s${Math.random()}`, planetId, kind: 'cargo_silo', x: 0, y: 0, z: 0, rotationY: 0, createdAt: 0 }) as PlacedStructure;

test('you collect a rig by hand only on its own planet', () => {
  assert.equal(canCollectRigHere(rig('r', 0, 'p1', 10), 'p1'), true);
  assert.equal(canCollectRigHere(rig('r', 0, 'p1', 10), 'p2'), false);
});

test('a base in the rig system sends haulers; a base on the rig planet comes first', () => {
  const far = base('far', 9, 'q');
  const sys = base('sys', 0, 'p2');
  const same = base('same', 0, 'p1');
  assert.equal(servingBase(rig('r', 0, 'p1', 5), [far, sys, same])?.id, 'same');
  assert.equal(servingBase(rig('r', 0, 'p3', 5), [far, sys])?.id, 'sys');
  assert.equal(servingBase(rig('r', 4, 'p9', 5), [far, sys]), undefined);
});

test('haulers move ore from rigs into base storage at their rate, up to capacity', () => {
  const b = base('b', 0, 'p1');
  const r = haulRigs([rig('r1', 0, 'p1', 50), rig('r2', 5, 'x', 50)], [b], {}, [], 10);
  assert.equal(r.taken.r1, RIG_HAUL_RATE * 10);
  assert.equal(r.taken.r2, undefined, 'a rig with no base in its system keeps its ore');
  assert.equal(r.storage.b.ferrite, RIG_HAUL_RATE * 10);
  const full = haulRigs([rig('r1', 0, 'p1', 50)], [b], { b: { silicate: BASE_STORAGE } }, [], 10);
  assert.equal(full.taken.r1, undefined);
});

test('cargo silos at a base add storage', () => {
  const b = base('b', 0, 'p1');
  assert.equal(storageCapacity(b, []), BASE_STORAGE);
  assert.equal(storageCapacity(b, [silo('p1'), silo('p1'), silo('elsewhere')]), BASE_STORAGE + 2 * SILO_STORAGE);
});

test('freight routes need a network link and move at its rate', () => {
  const a = base('a', 0, 'p1', true);
  const b = base('b', 3, 'p2', true);
  const c = base('c', 6, 'p3', false);
  const net = computeGalacticNetwork([], [a, b, c]);
  let s = addRoute(createLogistics(), 'a', 'b', 'any', 1);
  s = addRoute(s, 'a', 'c', 'any', 2);
  s = { ...s, storage: { a: { ferrite: 30, silicate: 5 } } };
  const next = stepRoutes(s, net.edges, [a, b, c], [], 10);
  const moved = ROUTE_RATE.warp_gate * 10;
  assert.equal(next.storage.b.ferrite, moved, 'the gate pair carries the biggest stock');
  assert.equal(next.storage.a.ferrite, 30 - moved);
  assert.equal(next.storage.c, undefined, 'no link to c, so that route waits');
  assert.equal(storedTotal(next.storage.a) + storedTotal(next.storage.b), 35);
});

test('loading and unloading base storage uses whole units and respects space', () => {
  const b = base('b', 0, 'p1');
  const d = deposit(createLogistics(), b, [], 'helium3', 50, 30);
  assert.ok(d.ok);
  assert.equal(d.units, 30);
  assert.equal(deposit(createLogistics(), b, [], 'helium3', 5, 0).reason, 'nothing');
  assert.equal(deposit({ ...createLogistics(), storage: { b: { ferrite: BASE_STORAGE } } }, b, [], 'helium3', 5, 5).reason, 'full');
  const w = withdraw(d.state, 'b', 'helium3', 100, 12);
  assert.equal(w.units, 12);
  assert.equal(w.state.storage.b.helium3, 18);
  assert.equal(withdraw(d.state, 'b', 'helium3', 5, 0).reason, 'full');
});

test('routes can be added once, capped, and removed', () => {
  let s = addRoute(createLogistics(), 'a', 'b', 'any', 1);
  assert.equal(addRoute(s, 'a', 'b', 'any', 2), s);
  assert.equal(addRoute(s, 'a', 'a', 'any', 2), s);
  for (let i = 0; i < 20; i++) s = addRoute(s, 'a', `x${i}`, 'any', i);
  assert.equal(s.routes.length, MAX_ROUTES);
  assert.equal(removeRoute(s, s.routes[0].id).routes.length, MAX_ROUTES - 1);
});

test('logistics survive a save round trip, and junk is dropped', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const s = { storage: { b: { ferrite: 12.5 } }, routes: [{ id: 'r1', fromBaseId: 'a', toBaseId: 'b', resourceId: 'any' as const }] };
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), logistics: s }))).logistics, s);
  assert.deepEqual(createDefaultSave().logistics, createLogistics());
  const junk = sanitizeLogistics({ storage: { b: { ferrite: -3, nope: 4, silicate: 2 } }, routes: [{ id: 1 }, { id: 'x', fromBaseId: 'a', toBaseId: 'b', resourceId: 'zz' }] });
  assert.deepEqual(junk, { storage: { b: { silicate: 2 } }, routes: [{ id: 'x', fromBaseId: 'a', toBaseId: 'b', resourceId: 'any' }] });
});

test('hauled ore is credited even when storage changed meanwhile', async () => {
  const { creditHaul } = await import('./logistics');
  const b = base('b', 0, 'p1');
  const ops = [rig('r1', 0, 'p1', 50)];
  const haul = haulRigs(ops, [b], {}, [], 2);
  const changed = { b: { silicate: 7 } };
  assert.deepEqual(creditHaul(changed, haul, ops), { b: { silicate: 7, ferrite: RIG_HAUL_RATE * 2 } });
});

test('storage changes can be applied on top of newer storage, never below zero', async () => {
  const { storageDelta, applyStorageDelta } = await import('./logistics');
  const d = storageDelta({ b: { ferrite: 10, silicate: 4 } }, { b: { ferrite: 2, silicate: 4, helium3: 1 } });
  assert.deepEqual(d, { b: { ferrite: -8, helium3: 1 } });
  const later = { ...createLogistics(), storage: { b: { ferrite: 5, silicate: 9 } } };
  assert.deepEqual(applyStorageDelta(later, d).storage, { b: { silicate: 9, helium3: 1 } });
});
