import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGoals, getNextActiveGoal } from './goals';
import { createInitialStats } from './persistence';

test('goals engine prioritizes claimable objectives then next incomplete goal', () => {
  const stats = createInitialStats();
  const goals = evaluateGoals({
    stats,
    unlockedMatrixCount: 0,
    placedStructuresCount: 0,
    upgradeLevelsTotal: 0,
    hasCustomTerrain: false,
    visitedCabin: false,
    usedFlight: false,
    claimedGoals: new Set(),
  });
  assert.ok(goals.length >= 8);
  const first = getNextActiveGoal(goals, new Set());
  assert.equal(first?.id, 'goal_board_ship');

  const goalsAfterVisit = evaluateGoals({
    stats,
    unlockedMatrixCount: 0,
    placedStructuresCount: 0,
    upgradeLevelsTotal: 0,
    hasCustomTerrain: false,
    visitedCabin: true,
    usedFlight: false,
    claimedGoals: new Set(['goal_board_ship']),
  });
  const next = getNextActiveGoal(goalsAfterVisit, new Set(['goal_board_ship']));
  assert.equal(next?.id, 'goal_mine_node');
});
