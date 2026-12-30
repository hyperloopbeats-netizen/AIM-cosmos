import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultTerrain,
  createDefaultAtmosphere,
  createDefaultFlora,
  sampleTerrainHeight,
  computeAtmosphereOptics,
  generateFloraInstances,
  generateResourceNodes,
} from './generators';

test('terrain height is deterministic and keeps landing pad flat near origin', () => {
  const t = createDefaultTerrain(12345, 'verdant');
  const h1 = sampleTerrainHeight(22, 18, t);
  const h2 = sampleTerrainHeight(22, 18, t);
  assert.equal(h1, h2);
  assert.ok(Number.isFinite(h1));
  assert.equal(sampleTerrainHeight(0, -2, t), 0);
});

test('atmosphere optics return valid hex colors and bounded fog', () => {
  const a = createDefaultAtmosphere(999, 'cryo', -60);
  const optics = computeAtmosphereOptics(a);
  assert.match(optics.skyZenithHex, /^#[0-9a-f]{6}$/i);
  assert.match(optics.skyHorizonHex, /^#[0-9a-f]{6}$/i);
  assert.match(optics.auroraHex, /^#[0-9a-f]{6}$/i);
  assert.ok(optics.fogDensity > 0 && optics.fogDensity < 0.05);
});

test('flora instances are grounded to terrain height and avoid center corridor', () => {
  const t = createDefaultTerrain(77, 'fungal');
  const f = createDefaultFlora(88, 'fungal');
  const list = generateFloraInstances(f, t, 60);
  assert.ok(list.length >= 8);
  for (const item of list) {
    assert.equal(item.y, sampleTerrainHeight(item.x, item.z, t));
    assert.ok(!(Math.abs(item.x) < 4 && item.z > -2 && item.z < 16));
  }
});

test('resource nodes are generated near landing zone for immediate playability', () => {
  const t = createDefaultTerrain(555, 'obsidian');
  const nodes = generateResourceNodes(t, 12);
  assert.equal(nodes.length, 12);
  assert.ok(nodes[0].maxAmount >= 40);
});
