import test from 'node:test';
import assert from 'node:assert/strict';
import {
  circularVelocity,
  escapeVelocity,
  hohmannDeltaV,
  launchFuel,
  orbitalState,
  quoteTransfer,
  solveKepler,
  starMu,
} from './orbitalMechanics';
import { getPlanetsForSun, getSunInSystem } from './universe';

test('Kepler solver and orbit positions are consistent', () => {
  for (const e of [0, 0.05, 0.3, 0.7]) {
    for (const M of [0.1, 1, 2.5, -2]) {
      const E = solveKepler(M, e);
      assert.ok(Math.abs(E - e * Math.sin(E) - M) < 1e-8);
    }
  }
  const p = { initialAngle: 0, orbitSpeed: 0.1, eccentricity: 0.08, orbitDistance: 20 };
  const peri = orbitalState(p, 0);
  assert.ok(Math.abs(peri.radius - 20 * 0.92) < 1e-6, 'starts at periapsis');
  const apo = orbitalState(p, Math.PI / 0.1);
  assert.ok(Math.abs(apo.radius - 20 * 1.08) < 1e-6, 'half a period later at apoapsis');
  const circ = orbitalState({ ...p, eccentricity: 0 }, 3);
  assert.ok(Math.abs(circ.angle - 0.3) < 1e-9, 'circular orbits keep the old linear angle');
});

test('heavier and bigger worlds cost more to leave', () => {
  const light = { gravityG: 0.3, surfaceRadiusM: 860, atmosphereDensity: 0.2 };
  const earthy = { gravityG: 1, surfaceRadiusM: 1120, atmosphereDensity: 0.6 };
  const heavy = { gravityG: 1.8, surfaceRadiusM: 1650, atmosphereDensity: 1.8 };
  assert.ok(launchFuel(light) < launchFuel(earthy));
  assert.ok(launchFuel(earthy) < launchFuel(heavy));
  assert.ok(launchFuel(light) >= 1 && launchFuel(heavy) <= 12, `${launchFuel(light)} .. ${launchFuel(heavy)}`);
  assert.ok(escapeVelocity(earthy) > circularVelocity(earthy, 0));
  assert.ok(launchFuel(heavy, 8) < launchFuel(heavy, 0), 'better drives help');
});

test('Hohmann transfers grow with distance and windows make them cheaper', () => {
  const mu = starMu(1);
  assert.equal(hohmannDeltaV(mu, 20, 20), 0);
  assert.ok(hohmannDeltaV(mu, 20, 30) < hohmannDeltaV(mu, 20, 60));
  assert.ok(Math.abs(hohmannDeltaV(mu, 20, 60) - hohmannDeltaV(mu, 60, 20)) < 1e-9, 'symmetric');

  const sun = getSunInSystem(0, 0, 42819);
  const planets = getPlanetsForSun(0, 0, 42819);
  const [a, b] = [planets[2], planets[3]];
  let best = Infinity;
  let worst = 0;
  let sawWindow = false;
  for (let t = 0; t < 2000; t += 5) {
    const q = quoteTransfer(a, b, sun.massSolar, t);
    best = Math.min(best, q.fuel);
    worst = Math.max(worst, q.fuel);
    if (q.inWindow) {
      sawWindow = true;
      assert.equal(q.secondsToWindow, 0);
    } else {
      assert.ok(q.secondsToWindow > 0);
    }
  }
  assert.ok(sawWindow, 'a window comes round');
  assert.ok(worst > best, 'timing matters');
  assert.ok(best >= 1 && worst < 30, `neighbour hop costs ${best}..${worst} fuel`);
});
