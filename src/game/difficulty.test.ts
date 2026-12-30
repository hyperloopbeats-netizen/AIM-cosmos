import test from 'node:test';
import assert from 'node:assert/strict';
import { applyThreatToCreatures, effectiveHazard, threatProfile, threatTier } from './difficulty';
import { generatePlanetCreatures } from './combat';

const world = (x: number, y: number, hazard = 0.2, radiationLevel = 0.2) =>
  ({ systemX: x, systemY: y, atmosphere: { hazardLevel: hazard }, radiationLevel }) as never;

test('threat grows with distance, star heat and world hazard', () => {
  assert.equal(threatTier(world(0, 0)), 1, 'home is calm');
  assert.ok(threatTier(world(140, 0)) > threatTier(world(30, 0)));
  assert.ok(threatTier(world(290, 0)) >= 4, 'Act III space is hostile');
  assert.ok(threatTier(world(30, 0), 'O') > threatTier(world(30, 0), 'G'));
  assert.ok(threatTier(world(30, 0, 0.9, 0.9)) > threatTier(world(30, 0)));
  assert.equal(threatTier(world(5000, 0, 1, 1), 'O'), 5);
});

test('creatures scale with the tier and pay more', () => {
  const base = generatePlanetCreatures(42, 'verdant', 'ferrite', 'silicate');
  const calm = applyThreatToCreatures(base, threatProfile(world(0, 0)));
  assert.deepEqual(calm, base, 'tier 1 is unchanged');
  const far = threatProfile(world(290, 0, 0.6, 0.6));
  const hard = applyThreatToCreatures(base, far);
  hard.forEach((c, i) => {
    assert.ok(c.maxHp > base[i].maxHp);
    assert.ok(c.lootAmount >= base[i].lootAmount);
    assert.ok(c.attackLevel <= 10 && c.defenseLevel <= 10 && c.aggressionLevel <= 10);
  });
  assert.ok(hard.filter((c, i) => c.aggression !== base[i].aggression).length > 0, 'some calm creatures turn aggressive');
  assert.deepEqual(applyThreatToCreatures(base, far), hard, 'deterministic');
  assert.ok(effectiveHazard({ atmosphere: { hazardLevel: 0.9 } } as never, far) <= 1);
});
