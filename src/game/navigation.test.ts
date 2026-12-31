import test from 'node:test';
import assert from 'node:assert/strict';
import { navLine, planetNav, systemNav } from './navigation';
import { getBodiesForSun } from './worldTypes';

const bodies = getBodiesForSun(4, 4, 0);
const [a, b] = [bodies[0], bodies[bodies.length - 1]];

test('a world target tells you the fuel now and whether waiting helps', () => {
  let sawWait = false;
  for (let t = 0; t < 4000; t += 37) {
    const n = planetNav(a, b, 1, t, 0);
    assert.ok(n.fuelNow >= n.fuelInWindow);
    assert.ok(n.advice.length > 10);
    if (n.inWindow) assert.equal(n.waitSec, 0);
    else if (n.saves >= 2) sawWait = true;
  }
  assert.ok(sawWait, 'somewhere in the orbit, waiting saves fuel');
  assert.ok(planetNav(a, b, 1, 0, 0, 5).fuelNow >= planetNav(a, b, 1, 0, 0).fuelNow + 5, 'landing fuel is added');
});

test('a system target uses the warp route', () => {
  assert.equal(systemNav({ x: 0, y: 0 }, { systemX: 0, systemY: 0, name: 'Home' }, null, 10).advice, 'You are in Home.');
  const out = systemNav({ x: 0, y: 0 }, { systemX: 300, systemY: 0, name: 'Far' }, null, 10);
  assert.ok(!out.reachable && out.advice.includes('out of warp range'));
  const ok = systemNav({ x: 0, y: 0 }, { systemX: 30, systemY: 40, name: 'Kel' }, { fuel: 12.34, hops: [1, 2] }, 50);
  assert.deepEqual([ok.distance, ok.fuel, ok.jumps], [50, 12.3, 2]);
  assert.ok(ok.advice.includes('over 2 jumps'));
  assert.ok(systemNav({ x: 0, y: 0 }, { systemX: 30, systemY: 40, name: 'Kel' }, { fuel: 20, hops: [1] }, 5).advice.includes('you have 5'));
});

test('the cockpit line names the target', () => {
  assert.equal(navLine(null, null, null), null);
  const p = planetNav(a, b, 1, 0, 0);
  assert.ok(navLine({ kind: 'planet', planetId: b.id, name: 'Vor' }, p, null)!.startsWith('→ Vor · '));
});
