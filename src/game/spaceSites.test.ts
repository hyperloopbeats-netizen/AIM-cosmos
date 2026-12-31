import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpaceSites, exploreSite, markExplored, sanitizeSpaceSites, spaceSites } from './spaceSites';

test('sites are seeded per system, none right at home', () => {
  assert.deepEqual(spaceSites(0, 0), []);
  let total = 0;
  for (let x = 10; x < 110; x++) total += spaceSites(x, 9).length;
  assert.ok(total > 30 && total < 150, `${total} sites in 100 systems`);
  assert.deepEqual(spaceSites(40, 9), spaceSites(40, 9));
});

test('wrecks give salvage, sometimes lore, and can hurt the hull', () => {
  const wreck = { id: 'w', kind: 'wreck' as const, name: 'w', fuel: 1, tier: 2 };
  const a = exploreSite(wreck, [0.9, 0.9, 0.5]);
  assert.equal(a.kind, 'salvage');
  assert.ok(Object.values(a.loot).reduce((s, n) => s + (n ?? 0), 0) > 0);
  assert.equal(a.hullDamage, 0);
  const b = exploreSite(wreck, [0.1, 0.1, 0.5]);
  assert.equal(b.kind, 'lore');
  assert.ok(b.lore && b.hullDamage > 0);
});

test('signals lead to traps, caches, people in distress or lore', () => {
  const sig = { id: 's', kind: 'signal' as const, name: 's', fuel: 1, tier: 1 };
  const kinds = [0.05, 0.3, 0.6, 0.9].map((a) => exploreSite(sig, [a, 0.5, 0.5]).kind);
  assert.deepEqual(kinds, ['ambush', 'beacon', 'distress', 'lore']);
});

test('explored sites are remembered and survive a save round trip', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const s = markExplored(markExplored(createSpaceSites(), 'a'), 'a');
  assert.deepEqual(s.explored, ['a']);
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), spaceSites: s }))).spaceSites, s);
  assert.deepEqual(sanitizeSpaceSites({ explored: [1, 'b'] }), { explored: ['b'] });
});
