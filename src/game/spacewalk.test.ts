import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_LOOT_MULT, MIN_OXYGEN, PLATE_BONUS, REPAIR_BASE, applyWalk, spacewalk, walkRefusal } from './spacewalk';

const sv = { health: 80, maxHealth: 100, shield: 20, maxShield: 50, oxygen: 90, hydration: 90, nutrition: 90, thermal: 90, stamina: 90, fatigue: 90, radiation: 0, toxicity: 0, ammo: 0, maxAmmo: 50, defenseLevel: 1, armorLevel: 0 };

test('walks are refused in storms, low on air or worn out', () => {
  assert.ok(walkRefusal(sv, true));
  assert.ok(walkRefusal({ ...sv, oxygen: MIN_OXYGEN - 1 }, false));
  assert.ok(walkRefusal({ ...sv, stamina: 5 }, false));
  assert.equal(walkRefusal(sv, false), null);
});

test('a repair walk patches the hull, more with an alloy plate', () => {
  const plain = spacewalk({ kind: 'repair', hullMissing: 60, hasPlate: false, starRadiation: 0.1, armorLevel: 0, rolls: [0.99, 0.5] });
  assert.equal(plain.hullRepair, REPAIR_BASE);
  assert.ok(!plain.usedPlate && plain.health === 0 && plain.oxygen < 0);
  const plated = spacewalk({ kind: 'repair', hullMissing: 60, hasPlate: true, starRadiation: 0.1, armorLevel: 0, rolls: [0.99, 0.5] });
  assert.equal(plated.hullRepair, REPAIR_BASE + PLATE_BONUS);
  assert.ok(plated.usedPlate);
  const small = spacewalk({ kind: 'repair', hullMissing: 4, hasPlate: true, starRadiation: 0, armorLevel: 0, rolls: [0.99, 0.5] });
  assert.equal(small.hullRepair, 4);
  assert.ok(!small.usedPlate, 'a plate is kept for a big repair');
});

test('micrometeorites hurt, armour softens them, and boarding costs more air', () => {
  const hit = spacewalk({ kind: 'board', hullMissing: 0, hasPlate: false, starRadiation: 0.9, armorLevel: 0, rolls: [0.01, 1] });
  assert.ok(hit.shield < 0 && hit.health < 0 && hit.text.includes('micrometeorite'));
  const armoured = spacewalk({ kind: 'board', hullMissing: 0, hasPlate: false, starRadiation: 0.9, armorLevel: 5, rolls: [0.01, 1] });
  assert.ok(armoured.shield + armoured.health > hit.shield + hit.health);
  const repair = spacewalk({ kind: 'repair', hullMissing: 10, hasPlate: false, starRadiation: 0.9, armorLevel: 0, rolls: [0.99, 0] });
  assert.ok(hit.oxygen < repair.oxygen && hit.radiation > repair.radiation);
  assert.ok(BOARD_LOOT_MULT > 1);
});

test('walk changes stay within the suit limits', () => {
  const after = applyWalk({ ...sv, oxygen: 10, health: 5, shield: 0 }, { oxygen: -24, stamina: -25, radiation: 200, health: -40, shield: -30, hullRepair: 0, usedPlate: false, text: '' });
  assert.equal(after.oxygen, 0);
  assert.equal(after.health, 1);
  assert.equal(after.radiation, 100);
  assert.equal(after.shield, 0);
});
