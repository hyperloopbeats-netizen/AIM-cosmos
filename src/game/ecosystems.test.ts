import test from 'node:test';
import assert from 'node:assert/strict';
import { balance, createEcology, describeEcology, ecologyFor, recordHunt, sanitizeEcology, seasonalCapacity, spawnCounts, stepEcology } from './ecosystems';

const T = 1_800_000_000_000;
const MIN = 60_000;

test('an untouched world stays in balance and spawns the normal numbers', () => {
  const e = stepEcology(createEcology(T), T + 300 * MIN);
  for (const v of [e.grazer, e.predator, e.apex]) assert.ok(Math.abs(v - 1) < 0.01);
  assert.deepEqual(spawnCounts(e), { small: 10, medium: 6, large: 2 });
  assert.deepEqual(balance({ grazer: 1, predator: 1, apex: 1 }), { grazer: 1, predator: 1, apex: 1 });
});

test('hunting lowers a guild, and the web reacts', () => {
  let s = {};
  for (let i = 0; i < 3; i++) s = recordHunt(s, 'p1', 'large', T);
  const hit = ecologyFor(s, 'p1', T);
  assert.ok(hit.apex < 0.2);
  assert.equal(spawnCounts(hit).large, 0, 'apex hunters are gone for now');
  const later = ecologyFor(s, 'p1', T + 60 * MIN);
  assert.ok(later.predator > 1.05, 'with fewer apex hunters, predators boom');
  const muchLater = ecologyFor(s, 'p1', T + 120 * MIN);
  assert.ok(muchLater.grazer < 1, 'and more predators thin the grazers');
});

test('a world recovers when left alone', () => {
  let s = {};
  for (let i = 0; i < 10; i++) s = recordHunt(s, 'p1', 'small', T);
  assert.ok(ecologyFor(s, 'p1', T).grazer < 0.5);
  const back = ecologyFor(s, 'p1', T + 8 * 60 * MIN);
  for (const v of [back.grazer, back.predator, back.apex]) assert.ok(Math.abs(v - 1) < 0.08, `recovered to ${v}`);
});

test('grazers migrate with the seasons', () => {
  assert.ok(seasonalCapacity('winter') < seasonalCapacity('summer'));
  const winter = stepEcology(createEcology(T), T + 240 * MIN, 'winter');
  const summer = stepEcology(createEcology(T), T + 240 * MIN, 'summer');
  assert.ok(winter.grazer < 0.85 && summer.grazer > 1.05);
  assert.ok(spawnCounts(winter).small < spawnCounts(summer).small);
});

test('taming takes half as much as hunting', () => {
  const kill = ecologyFor(recordHunt({}, 'p', 'medium', T), 'p', T).predator;
  const tame = ecologyFor(recordHunt({}, 'p', 'medium', T, undefined, 'tame'), 'p', T).predator;
  assert.ok(Math.abs((1 - kill) - 2 * (1 - tame)) < 1e-9);
});

test('ecology survives a save round trip, and junk is dropped', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const s = recordHunt({}, 'a:b:0:1', 'small', T);
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), ecology: s }))).ecology, s);
  assert.deepEqual(sanitizeEcology({ x: { grazer: 'a' }, y: { grazer: 9, predator: 1, apex: 1, t: 1 } }), { y: { grazer: 1.6, predator: 1, apex: 1, t: 1 } });
  assert.match(describeEcology(createEcology(T)), /Grazers 100% \(healthy\)/);
});
