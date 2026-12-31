import test from 'node:test';
import assert from 'node:assert/strict';
import { GRID, PULSES, createOrbitalScans, heatWord, hiddenReward, hiddenSiteFor, markClaimed, markFound, pulse, pulsesLeft, sanitizeOrbitalScans, startSweep } from './orbitalScan';
import { getBodiesForSun } from './worldTypes';

const rocky = () => {
  for (let x = 3; x < 60; x++) for (const p of getBodiesForSun(x, 5, 0)) if (hiddenSiteFor(p)) return p;
  throw new Error('no planet with a hidden site');
};

test('most rocky worlds hide a site, gas giants never do', () => {
  const bodies = Array.from({ length: 40 }, (_, x) => getBodiesForSun(x + 3, 2, 0)).flat();
  const rockyBodies = bodies.filter((p) => p.worldType !== 'gas_giant');
  const withSite = rockyBodies.filter((p) => hiddenSiteFor(p)).length;
  assert.ok(withSite / rockyBodies.length > 0.5 && withSite / rockyBodies.length < 0.9);
  assert.ok(bodies.filter((p) => p.worldType === 'gas_giant').every((p) => hiddenSiteFor(p) === null));
  const p = rocky();
  const site = hiddenSiteFor(p)!;
  assert.deepEqual(hiddenSiteFor(p), site);
  assert.ok(Math.abs(Math.hypot(...site.dir) - 1) < 1e-9);
  assert.ok(site.cell.every((c) => c >= 0 && c < GRID));
});

test('pulses report distance in cells, find the site, and run out', () => {
  const site = { ...hiddenSiteFor(rocky())!, cell: [2, 3] as [number, number] };
  let s = startSweep(site.planetId);
  s = pulse(s, site, 0, 0);
  assert.equal(s.probes[0].distance, 3);
  assert.equal(heatWord(3), 'Faint');
  assert.equal(pulse(s, site, 0, 0), s, 'the same cell twice does nothing');
  s = pulse(s, site, 2, 3);
  assert.ok(s.found);
  assert.equal(pulse(s, site, 1, 1), s, 'done once found');
  let miss = startSweep(site.planetId);
  for (let i = 0; i < PULSES + 2; i++) miss = pulse(miss, site, 5, i % GRID);
  assert.equal(pulsesLeft(miss), 0);
  assert.ok(!miss.found);
});

test('each kind of site pays out something', () => {
  const p = rocky();
  for (const kind of ['ruin', 'vein', 'crash'] as const) {
    const r = hiddenReward({ ...hiddenSiteFor(p)!, kind }, p);
    assert.ok(r.xp > 0 && (r.credits > 0 || Object.keys(r.loot).length > 0));
  }
});

test('found and claimed sites survive a save round trip', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const s = markClaimed(markFound(markFound(createOrbitalScans(), 'p1'), 'p1'), 'p1');
  assert.deepEqual(s, { found: ['p1'], claimed: ['p1'] });
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), orbitalScans: s }))).orbitalScans, s);
  assert.deepEqual(sanitizeOrbitalScans({ found: [3, 'x'] }), { found: ['x'], claimed: [] });
});

test('a hidden site becomes a landing site with real terrain numbers', async () => {
  const { siteAtDir } = await import('./landingSites');
  const p = rocky();
  const site = hiddenSiteFor(p)!;
  const ls = siteAtDir(p, site.dir, 'hidden', site.label);
  assert.equal(ls.kind, 'anomaly');
  assert.ok(Number.isFinite(ls.elevationM) && Number.isFinite(ls.slopeDeg));
});
