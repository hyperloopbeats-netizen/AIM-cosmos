import test from 'node:test';
import assert from 'node:assert/strict';
import { beltFor, getBodiesForSun, prospectBelt, skimYield, skyBodies } from './worldTypes';
import { getPlanetsForSun, getSunInSystem } from './universe';
import { landingCheck } from './landingRules';
import { quoteTransfer, launchFuel } from './orbitalMechanics';

function sample() {
  const out = [];
  for (let x = -8; x <= 8; x += 4) for (let y = -8; y <= 8; y += 4) for (const s of [0, 5]) {
    out.push({ sun: getSunInSystem(x, y, s), bodies: getBodiesForSun(x, y, s) });
  }
  return out;
}

test('bodies are the planets, typed, followed by their moons', () => {
  for (const { sun, bodies } of sample()) {
    const planets = getPlanetsForSun(sun.systemX, sun.systemY, sun.sunIndex);
    assert.deepEqual(bodies.slice(0, planets.length).map((b) => b.id), planets.map((p) => p.id), 'planet indices unchanged');
    bodies.forEach((b, i) => assert.equal(b.planetIndex, i));
    for (const m of bodies.slice(planets.length)) {
      assert.equal(m.worldType, 'moon');
      const parent = bodies.find((b) => b.id === m.parentId)!;
      assert.ok(parent && !parent.parentId);
      assert.ok(m.gravityG < 0.35 && m.surfaceRadiusM! <= 840);
    }
  }
  const types = new Set(sample().flatMap(({ bodies }) => bodies.map((b) => b.worldType)));
  for (const t of ['rocky', 'moon', 'gas_giant']) assert.ok(types.has(t as never), `no ${t} in sample`);
});

test('gas giants cannot be landed on but can be skimmed', () => {
  const giant = sample().flatMap(({ bodies }) => bodies).find((b) => b.worldType === 'gas_giant')!;
  const check = landingCheck(giant, 99);
  assert.equal(check.ok, false);
  const y = skimYield(giant, 0);
  assert.ok(y.helium3 >= 14);
  assert.ok(skimYield(giant, 5).hullDamage <= y.hullDamage, 'shields reduce skim damage');
});

test('moons are cheap hops and cheap to leave', () => {
  const { sun, bodies } = sample().find(({ bodies }) => bodies.some((b) => b.worldType === 'moon'))!;
  const moon = bodies.find((b) => b.worldType === 'moon')!;
  const parent = bodies.find((b) => b.id === moon.parentId)!;
  assert.equal(quoteTransfer(parent, moon, sun.massSolar, 0).fuel, 1, 'same orbit around the star');
  assert.ok(launchFuel(moon) < launchFuel(parent));
});

test('belts sit between planets and yield ore', () => {
  let found = 0;
  for (const { sun, bodies } of sample()) {
    const belt = beltFor(sun, bodies);
    if (!belt) continue;
    found++;
    const real = bodies.filter((b) => !b.parentId);
    assert.ok(belt.orbitDistance > real[0].orbitDistance && belt.orbitDistance < real[real.length - 1].orbitDistance);
    const ore = prospectBelt(belt, 0, sun.seed);
    assert.ok((ore.ferrite ?? 0) > 0);
    assert.deepEqual(prospectBelt(belt, 0, sun.seed), ore);
  }
  assert.ok(found > 0);
});

test('the sky shows the real star, siblings, and a moon its parent', () => {
  const { sun, bodies } = sample().find(({ bodies }) => bodies.some((b) => b.worldType === 'moon'))!;
  const planet = bodies[0];
  const sky = skyBodies(planet, bodies, sun, 0);
  const star = sky.find((b) => b.kind === 'star')!;
  assert.equal(star.colorHex, sun.colorHex);
  assert.ok(star.dir[1] > 0, 'above the horizon');
  for (const b of sky) assert.ok(Math.abs(Math.hypot(...b.dir) - 1) < 1e-6);
  const moon = bodies.find((b) => b.worldType === 'moon')!;
  assert.ok(skyBodies(moon, bodies, sun, 0).some((b) => b.kind === 'parent' && b.id === moon.parentId));
  assert.ok(!sky.some((b) => b.id === planet.id), 'a world does not see itself');
});
