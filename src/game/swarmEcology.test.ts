import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TAME_LASER_RANGE,
  advanceOrganicGrowth,
  canFireTameLaserAt,
  collectUntamedBabiesForParent,
  generateParentBabySwarms,
  getGrowthScaleFactor,
  getGrowthStage,
} from './swarmEcology';

describe('swarmEcology', () => {
  it('maps growth progress monotonically across all 4 lifecycle stages', () => {
    assert.equal(getGrowthStage(0.0), 'hatchling');
    assert.equal(getGrowthStage(0.27), 'hatchling');
    assert.equal(getGrowthStage(0.28), 'juvenile');
    assert.equal(getGrowthStage(0.61), 'juvenile');
    assert.equal(getGrowthStage(0.62), 'subadult');
    assert.equal(getGrowthStage(0.93), 'subadult');
    assert.equal(getGrowthStage(0.94), 'adult');
    assert.equal(getGrowthStage(1.4), 'adult');
  });

  it('scales organically from 0.38x hatchling up to 1.0x adult monotonically', () => {
    assert.equal(getGrowthScaleFactor(0), 0.38);
    assert.equal(getGrowthScaleFactor(1), 1.0);
    let prev = 0;
    for (let i = 0; i <= 10; i++) {
      const s = getGrowthScaleFactor(i / 10);
      assert.ok(s > prev, `expected scale at ${i / 10} (${s}) > ${prev}`);
      prev = s;
    }
  });

  it('advances organic growth and flags maturation once', () => {
    const step1 = advanceOrganicGrowth(0.9, 0.05, 1.0, 1.0);
    assert.equal(step1.stage, 'adult');
    assert.equal(step1.justMatured, true);
    assert.ok(step1.growthProgress > 0.9);

    const step2 = advanceOrganicGrowth(step1.growthProgress, 0.05, 5.0, 1.0);
    assert.equal(step2.growthProgress, 1);
    assert.equal(step2.justMatured, false);
    assert.equal(step2.scaleFactor, 1.0);
  });

  it('generates 2 large parents each accompanied by 6 growing babies', () => {
    const swarm = generateParentBabySwarms(42, 'verdant', 'ferrite', 'aetherium', 1000, 2, 6);
    assert.equal(swarm.length, 14);

    const parents = swarm.filter((c) => c.brood.role === 'parent');
    const babies = swarm.filter((c) => c.brood.role === 'baby');
    assert.equal(parents.length, 2);
    assert.equal(babies.length, 12);

    for (const p of parents) {
      assert.equal(p.tier, 'large');
      assert.equal(p.brood.growthProgress, 1);
      const kids = babies.filter((b) => b.brood.parentId === p.id);
      assert.equal(kids.length, 6);
      for (const kid of kids) {
        assert.equal(kid.tier, 'small');
        assert.ok(kid.brood.growthProgress >= 0 && kid.brood.growthProgress < 1);
        assert.ok(kid.brood.growthRatePerSec > 0);
      }
    }
  });

  it('collects only living untamed babies linked to a parent for pack-taming', () => {
    const swarm = generateParentBabySwarms(99, 'crystalline', 'xenocrystal', 'silicate', 500, 2, 6);
    const parentId = swarm.find((c) => c.brood.role === 'parent')!.id;
    const entries = swarm.map((spec, idx) => ({
      spec,
      alive: idx !== 1, // kill 1st baby
      tamed: idx === 2, // 2nd baby already tamed
      brood: spec.brood,
    }));

    const adopted = collectUntamedBabiesForParent(entries, parentId);
    assert.equal(adopted.length, 4);
    assert.ok(adopted.every((c) => c.brood.parentId === parentId && c.alive && !c.tamed));
  });

  it('allows infinite-range tame laser unless target is dead, tamed, or takeLocked', () => {
    assert.equal(TAME_LASER_RANGE, Infinity);
    assert.deepEqual(canFireTameLaserAt({ alive: true, tamed: false, takeLocked: false }), {
      allowed: true,
      reason: null,
    });
    assert.equal(canFireTameLaserAt({ alive: false, tamed: false, takeLocked: false }).allowed, false);
    assert.equal(canFireTameLaserAt({ alive: true, tamed: true, takeLocked: false }).allowed, false);
    const locked = canFireTameLaserAt({ alive: true, tamed: false, takeLocked: true });
    assert.equal(locked.allowed, false);
    assert.match(locked.reason ?? '', /Tame Locked/i);
  });
});
