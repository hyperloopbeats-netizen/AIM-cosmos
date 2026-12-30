import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlanetsForSun, getStarSystem, getSunInSystem } from './universe';
import { deriveMacroPixelSeed, resolveHierarchyPlanetParams } from './worldHierarchy';
import {
  MAX_SURFACE_RADIUS_M,
  MIN_SURFACE_RADIUS_M,
  biomeResources,
  chooseBiome,
  derivePlanetRecipe,
} from './worldRecipe';

function samplePlanets() {
  const out = [];
  for (let x = -6; x <= 6; x += 3) {
    for (let y = -6; y <= 6; y += 3) {
      for (const sunIndex of [0, 7, 42819]) {
        const sun = getSunInSystem(x, y, sunIndex);
        out.push(...getPlanetsForSun(x, y, sunIndex).map((p) => ({ p, sun })));
      }
    }
  }
  return out;
}

test('a system lists the same star class that drives its planets', () => {
  for (let x = -20; x <= 20; x += 5) {
    for (let y = -20; y <= 20; y += 5) {
      assert.equal(getStarSystem(x, y).dominantClass, deriveMacroPixelSeed(x, y).spectralClass);
    }
  }
});

test('HUD numbers match the recipe the surface uses', () => {
  for (const { p, sun } of samplePlanets()) {
    const orbital = resolveHierarchyPlanetParams(p, sun.temperatureK);
    assert.equal(p.tempC, orbital.orbitalTempC, `${p.id} temperature`);
    assert.equal(p.gravityG, orbital.gravityG, `${p.id} gravity`);
    const recipe = derivePlanetRecipe(orbital, deriveMacroPixelSeed(p.systemX, p.systemY).metallicity);
    assert.equal(p.biome, recipe.biome, `${p.id} biome`);
    assert.equal(p.surfaceRadiusM, recipe.surfaceRadiusM);
    assert.deepEqual([p.primaryResource, p.secondaryResource], biomeResources(p.biome));
    assert.equal(p.terrain.biome, p.biome);
  }
});

test('biomes follow climate: no frozen jungles or temperate lava fields', () => {
  for (const { p } of samplePlanets()) {
    if (p.biome === 'verdant' || p.biome === 'pelagic' || p.biome === 'fungal') {
      assert.ok(p.tempC > -12 && p.tempC < 70, `${p.id} ${p.biome} at ${p.tempC}°C`);
    }
    if (p.biome === 'cryo') assert.ok(p.tempC <= -12, `${p.id} cryo at ${p.tempC}°C`);
    if (p.tempC >= 150) assert.equal(p.biome, 'volcanic');
  }
});

test('planet size scales with gravity and stays within bounds', () => {
  const planets = samplePlanets().map(({ p }) => p);
  const sizes = new Set(planets.map((p) => p.surfaceRadiusM));
  assert.ok(sizes.size > 5, 'planets are no longer all the same size');
  for (const p of planets) {
    assert.ok(p.surfaceRadiusM! >= MIN_SURFACE_RADIUS_M && p.surfaceRadiusM! <= MAX_SURFACE_RADIUS_M);
  }
  const base = resolveHierarchyPlanetParams(planets[0], 5778);
  const light = derivePlanetRecipe({ ...base, gravityG: 0.3, scaleMultiplier: 22 });
  const heavy = derivePlanetRecipe({ ...base, gravityG: 1.8, scaleMultiplier: 22 });
  assert.ok(heavy.surfaceRadiusM > light.surfaceRadiusM);
  assert.ok(heavy.orbitRadius > light.orbitRadius);
});

test('the recipe is deterministic and covers several biomes', () => {
  const a = getPlanetsForSun(2, 3, 5);
  const b = getPlanetsForSun(2, 3, 5);
  assert.deepEqual(a, b);
  const biomes = new Set(samplePlanets().map(({ p }) => p.biome));
  assert.ok(biomes.size >= 5, `only ${[...biomes].join(', ')}`);
  const base = resolveHierarchyPlanetParams(a[0], 5778);
  assert.equal(chooseBiome({ ...base, orbitalTempC: 220 }), 'volcanic');
  assert.equal(chooseBiome({ ...base, orbitalTempC: -150, atmosphereDensity: 1 }), 'cryo');
});
