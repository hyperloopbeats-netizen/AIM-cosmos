import test from 'node:test';
import assert from 'node:assert/strict';
import { rotatePoleToSite, samplePlanetoidHeight, createDefaultTerrain } from './generators';
import { ascentProfile, descentProfile, landingFuel, touchdownDamage } from './flightModel';
import { landingSitesFor, terrainForSite } from './landingSites';
import { getPlanetsForSun } from './universe';

test('rotatePoleToSite carries the pole onto the site and keeps lengths', () => {
  const site: [number, number, number] = [0.6, 0.0, 0.8];
  const r = rotatePoleToSite(0, 1, 0, site);
  assert.ok(Math.hypot(r[0] - 0.6, r[1], r[2] - 0.8) < 1e-9);
  const v = rotatePoleToSite(0.3, 0.4, Math.sqrt(1 - 0.25), [0, -1, 0]);
  assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9);
  assert.deepEqual(rotatePoleToSite(0.1, 0.2, 0.3, [0, 1, 0]), [0.1, 0.2, 0.3]);
});

test('the pad stays flat at the pole whatever the site; the landscape changes', () => {
  const terrain = createDefaultTerrain(1234, 'verdant');
  const sited = { ...terrain, siteDir: [0.6, 0, 0.8] as [number, number, number] };
  assert.equal(samplePlanetoidHeight(0, 1, 0, terrain), 0);
  assert.equal(samplePlanetoidHeight(0, 1, 0, sited), 0);
  const away = [Math.sin(0.4), Math.cos(0.4), 0] as const;
  assert.notEqual(samplePlanetoidHeight(...away, terrain), samplePlanetoidHeight(...away, sited));
});

test('ascent and descent depend on gravity and air', () => {
  const thin = { gravityG: 1, surfaceRadiusM: 1120, atmosphereDensity: 0.1 };
  const thick = { gravityG: 1, surfaceRadiusM: 1120, atmosphereDensity: 2 };
  assert.ok(landingFuel(thick) < landingFuel(thin), 'aerobraking saves fuel');
  assert.ok(descentProfile(thick).heating > descentProfile(thin).heating, 'but runs hotter');
  const heavy = { gravityG: 1.8, surfaceRadiusM: 1600, atmosphereDensity: 0.1 };
  assert.ok(ascentProfile(heavy).fuel > ascentProfile(thin).fuel);
  assert.ok(ascentProfile(thin).durationSec > 0);
  assert.equal(touchdownDamage(5, 1), 0);
  assert.ok(touchdownDamage(25, 1.8) > touchdownDamage(25, 0.5));
});

test('landing sites: home pad plus distinct dry sites, home only with structures', () => {
  const planets = getPlanetsForSun(0, 0, 42819);
  let total = 0;
  for (const p of planets) {
    const sites = landingSitesFor(p);
    assert.equal(sites[0].kind, 'home');
    assert.ok(sites.length >= 1 && sites.length <= 4);
    assert.equal(new Set(sites.map((s) => s.kind)).size, sites.length, 'kinds are distinct');
    assert.deepEqual(landingSitesFor(p), sites, 'deterministic');
    total += sites.length - 1;
    for (const s of sites.slice(1)) assert.ok(s.dir && Math.abs(Math.hypot(...s.dir) - 1) < 1e-3);
  }
  assert.ok(total >= planets.length, `only ${total} alternative sites across the system`);
  assert.equal(landingSitesFor(planets[0], { hasStructures: true }).length, 1);
  const site = landingSitesFor(planets[3])[1];
  if (site) assert.deepEqual(terrainForSite(planets[3].terrain, site).siteDir, site.dir);
  assert.equal(terrainForSite({ ...planets[3].terrain, siteDir: [1, 0, 0] }, landingSitesFor(planets[3])[0]).siteDir, undefined);
});
