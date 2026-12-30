import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GATED_FIRE_MODES,
  GATED_RECIPES,
  GATED_STRUCTURES,
  KEYSTONES,
  fireModeAllowed,
  keystoneAt,
  keystoneFor,
  recipeAllowed,
  structureAllowed,
  unlockedContent,
} from './keystones';
import { MATRIX_SIZE, cellId, getCellStatus, getMatrixCell, meetsTask } from './matrix';
import { computeGalacticNetwork } from './galacticMap';
import { createInitialStats } from './persistence';
import { RESOURCES, type ResourceBag } from './types';

const rich = Object.fromEntries(RESOURCES.map((r) => [r.id, 10_000])) as ResourceBag;

test('keystones sit inside the matrix, one per cell, in their own band', () => {
  const cells = new Set<string>();
  for (const k of KEYSTONES) {
    assert.ok(k.row >= 0 && k.row < MATRIX_SIZE && k.col >= 0 && k.col < MATRIX_SIZE);
    assert.ok(!cells.has(cellId(k.row, k.col)), 'no two keystones share a cell');
    cells.add(cellId(k.row, k.col));
    assert.equal(keystoneAt(k.row, k.col), k);
    const cell = getMatrixCell(k.row, k.col);
    assert.equal(cell.name, k.name);
    assert.equal(cell.keystoneLabel, k.label);
  }
  assert.ok(GATED_STRUCTURES.has('warp_gate') && GATED_FIRE_MODES.has('rail') && GATED_RECIPES.has('warp_cell'));
});

test('keystones cost more research XP than the nodes next to them', () => {
  for (const k of KEYSTONES) {
    const ks = getMatrixCell(k.row, k.col);
    const nb = getMatrixCell(k.row, k.col + 1);
    assert.ok(ks.xpCost > nb.xpCost, `${k.name} costs ${ks.xpCost}, neighbour ${nb.xpCost}`);
  }
});

test('every node but the first costs research XP, and you need it to unlock', () => {
  assert.equal(getMatrixCell(0, 0).xpCost, 0);
  const c = getMatrixCell(0, 1);
  assert.ok(c.xpCost > 0);
  const poor = { ...createInitialStats(), researchXp: c.xpCost - 1 };
  const ok = { ...createInitialStats(), researchXp: c.xpCost };
  assert.equal(getCellStatus(0, 1, new Set(), poor, rich), 'locked');
  assert.equal(getCellStatus(0, 1, new Set(), ok, rich), 'available');
});

test('the matrix asks for the newer feats too', () => {
  const metrics = new Set<string>();
  for (let r = 0; r < MATRIX_SIZE; r++) for (let c = 0; c < MATRIX_SIZE; c++) metrics.add(getMatrixCell(r, c).taskMetric);
  for (const m of ['creaturesDefeated', 'cratesLooted', 'unitsSold', 'beltRuns', 'moonLandings', 'gasGiantsSkimmed']) {
    assert.ok(metrics.has(m), `some node asks for ${m}`);
  }
  const cell = { ...getMatrixCell(0, 1), taskMetric: 'unitsSold' as const, taskTarget: 40 };
  assert.equal(meetsTask(cell, { ...createInitialStats(), unitsSold: 39 }, 0), false);
  assert.equal(meetsTask(cell, { ...createInitialStats(), unitsSold: 40 }, 0), true);
  assert.equal(meetsTask(cell, createInitialStats(), 0), false);
});

test('gated content opens with its keystone', () => {
  const none = unlockedContent([]);
  assert.equal(structureAllowed('warp_gate', none), false);
  assert.equal(structureAllowed('floor_tile', none), true);
  assert.equal(fireModeAllowed('lance', none), false);
  assert.equal(fireModeAllowed('pulse', none), true);
  assert.equal(recipeAllowed('plasma_coil', none), false);
  assert.equal(recipeAllowed('medkit', none), true);
  const gate = keystoneFor({ kind: 'structure', structure: 'warp_gate' })!;
  const lance = keystoneFor({ kind: 'fireMode', mode: 'lance' })!;
  const got = unlockedContent([cellId(gate.row, gate.col), cellId(lance.row, lance.col), '0:0']);
  assert.equal(structureAllowed('warp_gate', got), true);
  assert.equal(fireModeAllowed('lance', got), true);
  assert.equal(fireModeAllowed('rail', got), false);
});

test('content an old save already uses stays open', () => {
  const owned = unlockedContent([], { structures: ['warp_gate', 'floor_tile'], fireMode: 'rail', recipes: ['nano_circuit'] });
  assert.equal(structureAllowed('warp_gate', owned), true);
  assert.equal(structureAllowed('colony_nexus', owned), false);
  assert.equal(fireModeAllowed('rail', owned), true);
  assert.equal(recipeAllowed('nano_circuit', owned), true);
});

test('gate tiers add to warp gate and nexus discounts, capped at 85%', () => {
  const t1 = keystoneFor({ kind: 'gateTier', tier: 1 })!;
  const t2 = keystoneFor({ kind: 'gateTier', tier: 2 })!;
  assert.equal(unlockedContent([cellId(t1.row, t1.col), cellId(t2.row, t2.col)]).gateTier, 2);
  const base = (id: string, gate: boolean) => ({
    id, systemX: 0, systemY: 0, sunIndex: 0, planetId: id, planetName: id, systemName: id,
    structureCount: 1, hasWarpGate: gate, hasSubspaceRelay: false, hasColonyNexus: false,
  });
  const bases = [base('a', true), base('b', true)] as unknown as Parameters<typeof computeGalacticNetwork>[1];
  const plain = computeGalacticNetwork([], bases, 0).edges[0].fuelDiscount;
  const tiered = computeGalacticNetwork([], bases, 2).edges[0].fuelDiscount;
  assert.ok(Math.abs(tiered - plain - 0.1) < 1e-9);
  assert.ok(computeGalacticNetwork([], bases, 10).edges[0].fuelDiscount <= 0.85);
});
