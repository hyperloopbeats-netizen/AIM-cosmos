import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONTINENT_GRID_SPAN,
  GENERATOR_VERSION,
  LOCAL_CHUNKS_PER_CONTINENT,
  deriveContinentalCell,
  deriveLocalChunk,
  deriveMacroPixelSeed,
  deriveOrbitalPlanetParams,
  getActiveChunkWindow,
  hash32,
  makeChunkKey,
  makeSectorCoord,
  subSeed,
  worldDirToChunk,
} from './worldHierarchy';
import {
  applyDeltasToChunk,
  collectSectorMutationIds,
  countChunkDeltas,
  countSectorDeltas,
  countTotalDeltas,
  createEmptyDeltaStore,
  getChunkDeltas,
  hydrateDeltaStore,
  makeLocalKey,
  recordDelta,
  serializeDeltaStore,
} from './deltaStore';
import { getPlanetsForSun, getStarSystem } from './universe';

test('hierarchical sub-seed hashing is pure and deterministic across all 4 tiers', () => {
  assert.equal(hash32(42), hash32(42));
  assert.notEqual(hash32(42), hash32(43));
  assert.equal(subSeed(1234, 'a', 7, 9), subSeed(1234, 'a', 7, 9));
  assert.notEqual(subSeed(1234, 'a', 7, 9), subSeed(1234, 'a', 7, 10));

  const m1 = deriveMacroPixelSeed(12, -5);
  const m2 = deriveMacroPixelSeed(12, -5);
  const mOther = deriveMacroPixelSeed(13, -5);
  assert.deepEqual(m1, m2);
  assert.notEqual(m1.seed, mOther.seed);
  assert.ok(m1.ageGyr > 0);
  assert.ok(m1.temperatureK >= 2400 && m1.temperatureK <= 42000);
  assert.ok(m1.metallicity >= -1.2 && m1.metallicity <= 0.6);

  const o1 = deriveOrbitalPlanetParams(m1.seed, 3, 2, m1.temperatureK, m1.metallicity);
  const o2 = deriveOrbitalPlanetParams(m1.seed, 3, 2, m1.temperatureK, m1.metallicity);
  const oOther = deriveOrbitalPlanetParams(m1.seed, 3, 3, m1.temperatureK, m1.metallicity);
  assert.deepEqual(o1, o2);
  assert.notEqual(o1.planetSeed, oOther.planetSeed);
  assert.ok(o1.scaleMultiplier >= 20, `expected 20x+ scale multiplier, got ${o1.scaleMultiplier}`);
  assert.ok(o1.axialTiltDeg >= 2 && o1.axialTiltDeg <= 48);
  assert.ok(o1.atmosphereDensity > 0);

  const c1 = deriveContinentalCell(o1.planetSeed, 2, 4, o1.gravityG, o1.waterTableLevel);
  const c2 = deriveContinentalCell(o1.planetSeed, 2, 4, o1.gravityG, o1.waterTableLevel);
  assert.deepEqual(c1, c2);
  assert.ok(c1.ridgeStrength >= 0 && c1.ridgeStrength <= 1);
  assert.ok(c1.basinDepth >= 0 && c1.basinDepth <= 1);

  const l1 = deriveLocalChunk({ planetSeed: o1.planetSeed, gravityG: o1.gravityG, waterTableLevel: o1.waterTableLevel, atmosphereDensity: o1.atmosphereDensity, radiationLevel: o1.radiationLevel, orbitalTempC: o1.orbitalTempC }, 2, 4, 3, 5, m1.temperatureK);
  const l2 = deriveLocalChunk({ planetSeed: o1.planetSeed, gravityG: o1.gravityG, waterTableLevel: o1.waterTableLevel, atmosphereDensity: o1.atmosphereDensity, radiationLevel: o1.radiationLevel, orbitalTempC: o1.orbitalTempC }, 2, 4, 3, 5, m1.temperatureK);
  assert.deepEqual(l1, l2);
  assert.equal(l1.generatorVersion, GENERATOR_VERSION);
  assert.equal(l1.chunkKey, makeChunkKey(2, 4, 3, 5));
});

test('causal climate/biome derives polar ice near poles and responds to star temperature', () => {
  const basePlanet = {
    planetSeed: 991823,
    gravityG: 1.0,
    axialTiltDeg: 22,
    atmosphereDensity: 1.0,
    waterTableLevel: 0.1,
    radiationLevel: 0.2,
    orbitalTempC: 18,
  };
  const polar = deriveLocalChunk(basePlanet, 0, 0, 0, 0, 5800);
  assert.equal(polar.causalBiome, 'polar_ice');

  const hotStarChunk = deriveLocalChunk({ ...basePlanet, orbitalTempC: 68 }, 3, 4, 4, 4, 14000);
  const coolStarChunk = deriveLocalChunk({ ...basePlanet, orbitalTempC: -32 }, 3, 4, 4, 4, 3000);
  assert.ok(hotStarChunk.microTempC > coolStarChunk.microTempC);
});

test('hydrology generates rain shadows, lakes in basins below water table, and downhill rivers', () => {
  const planet = {
    planetSeed: 441299,
    gravityG: 0.9,
    axialTiltDeg: 18,
    atmosphereDensity: 1.25,
    waterTableLevel: 0.18,
    radiationLevel: 0.18,
    orbitalTempC: 20,
  };

  let foundRainShadow = false;
  let foundLake = false;
  let foundRiver = false;

  for (let cx = 0; cx < CONTINENT_GRID_SPAN; cx++) {
    for (let cy = 1; cy < CONTINENT_GRID_SPAN - 1; cy++) {
      for (let lx = 0; lx < LOCAL_CHUNKS_PER_CONTINENT; lx += 2) {
        for (let ly = 0; ly < LOCAL_CHUNKS_PER_CONTINENT; ly += 2) {
          const ch = deriveLocalChunk(planet, cx, cy, lx, ly, 5800);
          if (ch.rainShadow >= 0.4) foundRainShadow = true;
          if (ch.isLake) {
            foundLake = true;
            assert.ok(ch.normalizedElevation < planet.waterTableLevel - 0.039);
          }
          if (ch.isRiver) {
            foundRiver = true;
            assert.ok(ch.riverFlow >= 0.34);
            assert.ok(ch.riverDownhillDir.x !== 0 || ch.riverDownhillDir.y !== 0);
          }
        }
      }
    }
  }

  assert.ok(foundRainShadow, 'expected at least one leeward rain-shadow cell');
  assert.ok(foundLake, 'expected at least one basin lake cell');
  assert.ok(foundRiver, 'expected at least one downhill river cell');
});

test('Bio-Forge flora rules produce tall/thin spires in low-g high-moisture and armored/crystalline flora under radiation/volcanic rock', () => {
  const lowGPlanet = {
    planetSeed: 771122,
    gravityG: 0.45,
    axialTiltDeg: 10,
    atmosphereDensity: 1.7,
    waterTableLevel: 0.38,
    radiationLevel: 0.1,
    orbitalTempC: 22,
  };

  let sawSpire = false;
  for (let cx = 0; cx < CONTINENT_GRID_SPAN && !sawSpire; cx++) {
    for (let lx = 0; lx < LOCAL_CHUNKS_PER_CONTINENT && !sawSpire; lx++) {
      const ch = deriveLocalChunk(lowGPlanet, cx, 4, lx, 4, 5800);
      if (ch.flora.archetype === 'spire_canopy') {
        sawSpire = true;
        assert.ok(ch.flora.heightFactor >= 1.5);
        assert.ok(ch.flora.trunkSlenderness >= 1.25);
        assert.ok(ch.flora.calorieDensity >= 0.6);
      }
    }
  }
  assert.ok(sawSpire, 'expected low-g high-moisture world to grow tall thin spire_canopy flora');

  const highRadPlanet = {
    planetSeed: 771122,
    gravityG: 1.2,
    axialTiltDeg: 15,
    atmosphereDensity: 0.4,
    waterTableLevel: -0.25,
    radiationLevel: 0.88,
    orbitalTempC: 55,
  };
  const radChunk = deriveLocalChunk(highRadPlanet, 2, 4, 2, 4, 11500);
  assert.equal(radChunk.flora.crystalline, true);
  assert.equal(radChunk.flora.armored, true);
  assert.ok(radChunk.flora.heightFactor < 1.0);
});

test('fauna habitat rules react to calorie density, cliff geometry, and water shorelines', () => {
  const planet = {
    planetSeed: 223344,
    gravityG: 0.55,
    axialTiltDeg: 16,
    atmosphereDensity: 1.3,
    waterTableLevel: 0.25,
    radiationLevel: 0.15,
    orbitalTempC: 22,
  };
  let sawHighAmphibious = false;
  let sawHighGlider = false;
  for (let cx = 0; cx < CONTINENT_GRID_SPAN; cx++) {
    for (let cy = 1; cy < CONTINENT_GRID_SPAN - 1; cy++) {
      const ch = deriveLocalChunk(planet, cx, cy, 3, 3, 5800);
      const amphib = ch.fauna.guilds.find((g) => g.guild === 'amphibious')!;
      const glider = ch.fauna.guilds.find((g) => g.guild === 'glider')!;
      if (ch.isLake && amphib.weight >= 0.65) sawHighAmphibious = true;
      if ((ch.slopeDeg > 16 || planet.gravityG < 0.9) && glider.weight >= 0.35) sawHighGlider = true;
    }
  }
  assert.ok(sawHighAmphibious, 'expected lakeshore chunks to boost amphibious fauna weight');
  assert.ok(sawHighGlider, 'expected low-g/cliff chunks to boost glider fauna weight');
});

test('worldDirToChunk wraps cleanly and getActiveChunkWindow stays stateless O(1)', () => {
  const cNorth = worldDirToChunk({ x: 0, y: 1, z: 0 });
  const cSouth = worldDirToChunk({ x: 0, y: -1, z: 0 });
  assert.equal(cNorth.cy, CONTINENT_GRID_SPAN - 1);
  assert.equal(cSouth.cy, 0);

  const planet = { planetSeed: 551100, gravityG: 1.0, waterTableLevel: 0.05 };
  const active = getActiveChunkWindow(planet, { x: 0.1, y: 0.99, z: -0.05 }, 5778);
  assert.equal(active.generatorVersion, GENERATOR_VERSION);
  assert.ok(active.chunkKey.includes(':'));
});

test('sparse delta store records, overlays, serializes, and migrates across generator versions', () => {
  const coord = makeSectorCoord(0, 0, 42819, 2);
  const ck = makeChunkKey(3, 4, 2, 1);

  let store = createEmptyDeltaStore(GENERATOR_VERSION);
  store = recordDelta(store, coord, ck, makeLocalKey('mine', 14), 'mine', 'ferrite', 100);
  store = recordDelta(store, coord, ck, makeLocalKey('build', 'dome_1'), 'build', { kind: 'hab_dome' }, 200);
  store = recordDelta(store, coord, ck, makeLocalKey('scan', ck), 'scan', 'River Valley', 300);
  store = recordDelta(store, coord, ck, makeLocalKey('kill', 'c_7'), 'kill', 'Spire Stalker', 400);

  assert.equal(countChunkDeltas(store, coord, ck), 4);
  assert.equal(countSectorDeltas(store, coord), 4);
  assert.equal(countTotalDeltas(store), 4);

  const minedIds = collectSectorMutationIds(store, coord, 'mine');
  assert.ok(minedIds.has('14'));

  // Round-trip serialization preserves sparse entries
  const json = serializeDeltaStore(store);
  const hydrated = hydrateDeltaStore(JSON.parse(json));
  assert.equal(countSectorDeltas(hydrated, coord), 4);

  // Legacy generatorVersion migration keeps discoveries intact and flags legacy version
  const legacyRaw = {
    generatorVersion: '1.0.0',
    sectors: {
      [coord]: {
        [ck]: {
          'scan:old': { kind: 'scan', value: 'Old Grove', generatorVersion: '1.0.0', ts: 50 },
        },
      },
    },
  };
  const migrated = hydrateDeltaStore(legacyRaw);
  assert.equal(migrated.generatorVersion, GENERATOR_VERSION);
  assert.deepEqual(migrated.migratedFromVersions, ['1.0.0']);
  const baseChunk = deriveLocalChunk({ planetSeed: 12345 }, 3, 4, 2, 1, 5778);
  const overlay = applyDeltasToChunk(baseChunk, getChunkDeltas(migrated, coord, ck));
  assert.equal(overlay.mutationCount, 1);
  assert.equal(overlay.hasLegacyVersionMutation, true);
  assert.deepEqual(overlay.scannedKeys, ['scan:old']);
});

test('universe integration populates macro pixel and orbital hierarchy fields seamlessly', () => {
  const sys = getStarSystem(0, 0);
  assert.equal(sys.generatorVersion, GENERATOR_VERSION);
  assert.ok((sys.ageGyr ?? 0) > 0);
  assert.ok((sys.temperatureK ?? 0) >= 2400);
  assert.ok(sys.metallicity !== undefined);

  const planets = getPlanetsForSun(0, 0, 42819);
  assert.ok(planets.length >= 3);
  for (const p of planets) {
    assert.equal(p.generatorVersion, GENERATOR_VERSION);
    assert.ok((p.scaleMultiplier ?? 0) >= 20);
    assert.ok(p.axialTiltDeg !== undefined);
    assert.ok(p.waterTableLevel !== undefined);
    assert.ok(p.atmosphereDensity !== undefined);
    assert.ok(p.planetSeed !== undefined);
  }
});
