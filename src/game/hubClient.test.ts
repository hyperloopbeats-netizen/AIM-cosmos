import test from 'node:test';
import assert from 'node:assert/strict';
import { applyItem, canPay, itemLabel, shareableBases } from './hubClient';
import { createInitialResources } from './persistence';

test('trade items can be checked, paid and received', () => {
  const res = { ...createInitialResources(), ferrite: 30 };
  assert.ok(canPay({ kind: 'resource', id: 'ferrite', amount: 30 }, res, 0));
  assert.ok(!canPay({ kind: 'credits', amount: 10 }, res, 9));
  const paid = applyItem({ kind: 'resource', id: 'ferrite', amount: 12 }, -1, res, 100);
  assert.equal(paid.resources.ferrite, 18);
  assert.equal(applyItem({ kind: 'credits', amount: 50 }, 1, res, 100).credits, 150);
  assert.equal(itemLabel({ kind: 'resource', id: 'helium3', amount: 4 }), '4 Helium-3');
});

test('only base locations and kinds are shared', () => {
  const shared = shareableBases([{ id: 'secret', name: 'Haven', systemKey: '0:0', systemX: 3, systemY: 4, systemName: 'Sol', sunIndex: 0, planetIndex: 0, planetId: 'p', planetName: 'Terra', anchorDir: [0, 1, 0], structureCount: 5, hasWarpGate: true, hasSubspaceRelay: false, hasStarHarvester: false, hasColonyNexus: false, updatedAt: 1 }]);
  assert.deepEqual(Object.keys(shared[0]).sort(), ['hasColonyNexus', 'hasWarpGate', 'name', 'planetName', 'structureCount', 'systemName', 'systemX', 'systemY']);
});
