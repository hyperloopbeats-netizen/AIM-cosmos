import test from 'node:test';
import assert from 'node:assert/strict';
import { UPGRADE_SPECS, applyShipStats, warpRangeForTier } from './upgrades';
import { createInitialStats, createInitialUpgrades } from './persistence';
import { aggregateMatrixBonuses } from './matrix';
import { landingCheck, landingClass } from './landingRules';
import { createInitialDaemons, stepDaemons } from './daemons';
import { getPlanetsForSun } from './universe';

test('warp tiers 1-5 keep their range, 6-8 add long-range rings', () => {
  assert.equal(warpRangeForTier(0), 45);
  assert.equal(warpRangeForTier(5), 220, 'unchanged up to tier 5');
  assert.equal(warpRangeForTier(6), 300);
  assert.equal(warpRangeForTier(8), 460);
  const spec = UPGRADE_SPECS.find((s) => s.id === 'warpDrive')!;
  assert.equal(spec.maxLevel, 8);
  assert.equal(spec.costsByLevel.length, 8);
  const shield = UPGRADE_SPECS.find((s) => s.id === 'atmosShield')!;
  assert.equal(shield.costsByLevel.length, shield.maxLevel);
  const stats = applyShipStats(createInitialStats(), { ...createInitialUpgrades(), warpDrive: 7 }, aggregateMatrixBonuses(new Set()));
  assert.equal(stats.warpRange, 380);
});

test('extreme worlds need Atmos Shield 6, severe ones 7', () => {
  const base = { tempC: 20, gravityG: 1, atmosphere: { hazardLevel: 0.3 } } as never;
  assert.equal(landingClass(base), 'normal');
  assert.deepEqual(landingCheck(base, 0), { ok: true });
  const extreme = { tempC: 240, gravityG: 1, atmosphere: { hazardLevel: 0.6 } } as never;
  assert.equal(landingClass(extreme), 'extreme');
  assert.equal(landingCheck(extreme, 5).ok, false);
  assert.equal(landingCheck(extreme, 6).ok, true);
  const severe = { tempC: -185, gravityG: 1, atmosphere: { hazardLevel: 0.6 } } as never;
  assert.equal(landingCheck(severe, 6).ok, false);
  assert.equal(landingCheck(severe, 7).ok, true);
});

test('the home system stays landable at the start', () => {
  const home = getPlanetsForSun(0, 0, 42819);
  assert.ok(home.filter((p) => landingCheck(p, 0).ok).length >= home.length - 2);
  assert.equal(landingCheck(home[3], 0).ok, true, 'the starting world');
});

test('fuel daemons now give a trickle instead of a stream', () => {
  const planet = getPlanetsForSun(0, 0, 42819)[3];
  let daemons = createInitialDaemons().map((d) => ({ ...d, enabled: d.id === 'd08' || d.id === 'd10' }));
  let fuel = 0;
  for (let i = 0; i < 120; i++) {
    const res = stepDaemons(daemons, {
      dt: 0.5, speedMult: 0, planet, resources: {} as never, stats: createInitialStats(), totalCargo: 0, unlockedCount: 0,
    });
    daemons = res.daemons;
    fuel += res.fuelDelta;
  }
  // One minute of play: about 2.8 fuel now, about 17 before.
  assert.ok(fuel > 1 && fuel < 4, `got ${fuel}`);
});
