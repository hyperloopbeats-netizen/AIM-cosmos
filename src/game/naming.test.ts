import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPlanetNames, cleanName, createNames, sanitizeNames, setName, siteName, speciesName } from './naming';

test('names are cleaned and kept short', () => {
  assert.equal(cleanName('  New   Eden!! <b> '), 'New Eden b');
  assert.equal(cleanName('Ñandú-7'), 'Ñandú-7');
  assert.equal(cleanName('x'), null);
  assert.equal(cleanName('a'.repeat(50))!.length, 32);
});

test('the first name earns XP once; empty text clears it', () => {
  let r = setName(createNames(), 'planets', 'p1', 'Haven');
  assert.ok(r.first);
  r = setName(r.state, 'planets', 'p1', 'Haven Prime');
  assert.ok(!r.first);
  assert.equal(r.state.planets.p1, 'Haven Prime');
  assert.equal(setName(r.state, 'planets', 'p1', '!!').state, r.state, 'bad text changes nothing');
  assert.equal(setName(r.state, 'planets', 'p1', '').state.planets.p1, undefined);
});

test('names show in place of generated ones', () => {
  let n = setName(createNames(), 'planets', 'p2', 'Cinder').state;
  n = setName(n, 'species', 'small:Glimmerbug', 'Puff').state;
  n = setName(n, 'sites', 'p2|site_1', 'Red Shelf').state;
  const planets = applyPlanetNames([{ id: 'p1', name: 'Kel' }, { id: 'p2', name: 'Vor' }], n);
  assert.deepEqual(planets.map((p) => p.name), ['Kel', 'Cinder']);
  assert.equal(speciesName(n, 'small:Glimmerbug', 'Glimmerbug'), 'Puff');
  assert.equal(siteName(n, 'p2', 'site_1', 'Highland'), 'Red Shelf');
  assert.equal(siteName(n, 'p2', 'site_2', 'Highland'), 'Highland');
});

test('names survive a save round trip, and junk is dropped', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const names = setName(createNames(), 'planets', 'p1', 'Haven').state;
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), names }))).names, names);
  assert.deepEqual(sanitizeNames({ planets: { a: 3, b: '!' , c: 'Ok' }, junk: {} }), { planets: { c: 'Ok' }, species: {}, sites: {} });
});
