import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStarSystem,
  getSunInSystem,
  getPlanetsForSun,
  distanceBetweenSystems,
} from './universe';

test('star systems are deterministic per 1px coordinate and contain billions of suns', () => {
  const a1 = getStarSystem(12, -34);
  const a2 = getStarSystem(12, -34);
  assert.equal(a1.seed, a2.seed);
  assert.equal(a1.name, a2.name);
  assert.ok(a1.sunCount >= 1_000_000_000 && a1.sunCount <= 12_500_000_000, `sunCount out of billions range: ${a1.sunCount}`);

  const b = getStarSystem(13, -34);
  assert.notEqual(a1.seed, b.seed);
});

test('large coordinate offsets work deterministically without NaN', () => {
  const far = getStarSystem(987654, -432109);
  assert.ok(Number.isFinite(far.sunCount));
  assert.ok(far.sunCount >= 1_000_000_000);
  const sun = getSunInSystem(987654, -432109, 555_555_555);
  assert.ok(sun.planetCount >= 3 && sun.planetCount <= 11);
});

test('planets generated for a sun are bounded and deterministic', () => {
  const p1 = getPlanetsForSun(0, 0, 42819);
  const p2 = getPlanetsForSun(0, 0, 42819);
  assert.equal(p1.length, p2.length);
  assert.ok(p1.length >= 3 && p1.length <= 11);
  assert.equal(p1[0].name, p2[0].name);
  assert.ok(p1[0].orbitDistance > 0);
});

test('distance calculation matches euclidean pixel distance', () => {
  assert.equal(distanceBetweenSystems(0, 0, 3, 4), 5);
});
