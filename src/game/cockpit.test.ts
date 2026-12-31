import test from 'node:test';
import assert from 'node:assert/strict';
import { cockpitAlarms, cockpitGauges, shouldSound, type CockpitInput } from './cockpit';

const ok: CockpitInput = { fuel: 80, maxFuel: 100, hull: 90, maxHull: 100, cargoUsed: 10, cargoCapacity: 100, radiationPerMin: 1, stormActive: false, hostileNearby: false, powerUsed: 8, powerCap: 14 };

test('a healthy ship has no alarms', () => {
  assert.deepEqual(cockpitAlarms(ok), []);
  assert.ok(cockpitGauges(ok).every((g) => g.level === 'ok'));
});

test('alarms go off from the real numbers, critical first', () => {
  const a = cockpitAlarms({ ...ok, fuel: 5, hull: 35, hostileNearby: true, stormActive: true, cargoUsed: 100, radiationPerMin: 5 });
  assert.deepEqual(a.map((x) => x.id), ['fuel', 'hostile', 'hull', 'storm', 'rad', 'cargo']);
  assert.equal(a[0].level, 'critical');
  assert.equal(cockpitAlarms({ ...ok, fuel: 15 })[0].level, 'warning');
  assert.equal(cockpitGauges({ ...ok, hull: 10 }).find((g) => g.id === 'hull')!.level, 'critical');
});

test('the alarm sounds on a new critical alarm, then every 8 seconds', () => {
  const crit = cockpitAlarms({ ...ok, fuel: 2 });
  const first = shouldSound(crit, 0, '', 10_000);
  assert.ok(first.sound);
  assert.ok(!shouldSound(crit, 10_000, first.ids, 15_000).sound);
  assert.ok(shouldSound(crit, 10_000, first.ids, 18_000).sound);
  assert.ok(!shouldSound(cockpitAlarms({ ...ok, fuel: 15 }), 0, '', 10_000).sound, 'warnings stay quiet');
});
