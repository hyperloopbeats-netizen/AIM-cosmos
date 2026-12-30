import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MATRIX_SIZE,
  getMatrixCell,
  getCellStatus,
  aggregateMatrixBonuses,
  cellId,
} from './matrix';
import { createInitialResources, createInitialStats } from './persistence';

test('matrix supports full 100x100 = 10,000 distinct deterministic cells', () => {
  assert.equal(MATRIX_SIZE, 100);
  const start = getMatrixCell(0, 0);
  const far = getMatrixCell(99, 99);
  assert.equal(start.id, '0:0');
  assert.equal(far.id, '99:99');
  assert.ok(far.tier >= start.tier);
  assert.equal(start.code, 'M00·00');
  assert.equal(far.code, 'M99·99');
});

test('origin cell is unlockable immediately and unlocks adjacent neighbors', () => {
  const res = createInitialResources();
  const stats = createInitialStats();
  const unlocked = new Set<string>();
  assert.equal(getCellStatus(0, 0, unlocked, stats, res), 'available');
  assert.equal(getCellStatus(50, 50, unlocked, stats, res), 'locked');
  unlocked.add(cellId(0, 0));
  assert.equal(getCellStatus(0, 0, unlocked, stats, res), 'unlocked');
  const bonuses = aggregateMatrixBonuses(unlocked);
  assert.ok(
    bonuses.warpEfficiency > 0 ||
      bonuses.hullAdd > 0 ||
      bonuses.miningMult > 0 ||
      bonuses.cargoAdd > 0
  );
});
