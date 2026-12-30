import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialDaemons, stepDaemons } from './daemons';
import { getPlanetsForSun } from './universe';
import { createInitialResources, createInitialStats } from './persistence';

test('system boots with exactly 35 distinct daemons across 7 squads', () => {
  const daemons = createInitialDaemons();
  assert.equal(daemons.length, 35);
  const uniqueIds = new Set(daemons.map((d) => d.id));
  assert.equal(uniqueIds.size, 35);
  const squads = new Set(daemons.map((d) => d.squad));
  assert.equal(squads.size, 7);
  assert.ok(squads.has('Aegis'));
  for (const id of ['d31', 'd32', 'd33', 'd34', 'd35']) {
    assert.ok(uniqueIds.has(id), `Missing daemon ${id}`);
  }
});

test('stepping daemons advances cycles and produces resources/XP/credits/aegis bonuses', () => {
  const daemons = createInitialDaemons();
  const planet = getPlanetsForSun(0, 0, 42819)[0];
  const res = createInitialResources();
  const stats = createInitialStats();
  const tick = stepDaemons(daemons, {
    dt: 25,
    speedMult: 0,
    planet,
    resources: res,
    stats,
    totalCargo: 50,
    unlockedCount: 0,
  });
  assert.ok(tick.daemons.some((d) => d.runs > 0));
  assert.ok(tick.xpDelta > 0);
  assert.ok(tick.creditsDelta > 0);
  assert.ok(tick.ammoDelta > 0);
  assert.ok(tick.oxygenDelta > 0);
  assert.ok(tick.shieldDelta > 0);
  assert.ok(tick.healthDelta > 0);
  assert.ok(tick.shouldCheckpoint);
});
