import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SHIP_BLUEPRINT, parseShipBlueprint } from './shipDsl';
import { STOCK_TOTALS, applyBlueprint, blueprintEffect, blueprintTotals, flightFuelMultiplier, partUnlocked } from './shipParts';
import { applyShipStats } from './upgrades';
import { createInitialStats } from './persistence';
import type { UpgradeId } from './types';

const NO_UPGRADES: Record<UpgradeId, number> = { miningLaser: 0, cargoHold: 0, hullPlating: 0, warpDrive: 0, atmosShield: 0, bioScanner: 0 };
const NO_MATRIX = { miningMult: 0, warpEfficiency: 0, daemonSpeedMult: 0, researchMult: 0, cargoAdd: 0, hullAdd: 0, creditBonus: 0 };
const blocks = (src: string) => parseShipBlueprint(src).blocks;
const stockStats = () => applyShipStats(createInitialStats(), NO_UPGRADES, NO_MATRIX);

test('the stock blueprint leaves the ship exactly as it was', () => {
  const fx = blueprintEffect(blocks(DEFAULT_SHIP_BLUEPRINT), NO_UPGRADES);
  assert.deepEqual(Object.values(fx.delta).filter((v) => v !== 0), []);
  assert.equal(fx.flightFuelMult, 1);
  assert.deepEqual(applyBlueprint(stockStats(), fx), stockStats());
  assert.equal(STOCK_TOTALS.powerShare, 1);
});

test('adding cargo pods adds cargo and mass', () => {
  const src = `${DEFAULT_SHIP_BLUEPRINT}\ncargo_pod 0 -0.4 -1.8 1 #d97706\ncargo_pod 0 -0.4 1.8 1 #d97706`;
  const fx = blueprintEffect(blocks(src), NO_UPGRADES);
  assert.equal(fx.delta.cargoCapacity, 80);
  assert.ok(fx.flightFuelMult > 1, 'a heavier ship burns more flight fuel');
  assert.equal(applyBlueprint(stockStats(), fx).cargoCapacity, stockStats().cargoCapacity + 80);
});

test('removing parts takes their job away, down to a floor', () => {
  const fx = blueprintEffect([], NO_UPGRADES);
  const s = applyBlueprint(stockStats(), fx);
  assert.ok(s.cargoCapacity < stockStats().cargoCapacity);
  assert.ok(s.maxHull < stockStats().maxHull && s.maxHull >= 40);
  assert.ok(fx.flightFuelMult < 1, 'a stripped ship is lighter');
});

test('drawing more power than the ship makes runs powered parts at a share', () => {
  const coils = Array.from({ length: 8 }, (_, i) => `shield_coil 0 1.4 ${i * 0.2} 1 #38bdf8`).join('\n');
  const t = blueprintTotals(blocks(coils), NO_UPGRADES);
  assert.equal(t.powerDrawn, 24);
  assert.equal(t.powerMade, 8);
  assert.ok(Math.abs(t.powerShare - 1 / 3) < 0.001);
  assert.ok(Math.abs(t.shield - 0.48 / 3) < 0.001);
});

test('parts locked behind an upgrade tier add mass but no job', () => {
  const src = 'fuel_tank 0 0 0 1 #94a3b8';
  assert.equal(partUnlocked('fuel_tank', NO_UPGRADES), false);
  const locked = blueprintTotals(blocks(src), NO_UPGRADES);
  assert.equal(locked.fuel, 0);
  assert.equal(locked.offline.length, 1);
  assert.match(locked.offline[0].needs, /Cargo Hold tier 2/);
  const open = blueprintTotals(blocks(src), { ...NO_UPGRADES, cargoHold: 2 });
  assert.equal(open.fuel, 25);
  assert.equal(open.mass, locked.mass);
});

test('a reactor powers extra parts once warp drive tier 3 is reached', () => {
  const src = `${DEFAULT_SHIP_BLUEPRINT}\nreactor 0 0.8 0 1 #f97316\n${Array.from({ length: 4 }, () => 'shield_coil 0 1 0 1 #38bdf8').join('\n')}`;
  assert.ok(blueprintTotals(blocks(src), NO_UPGRADES).powerShare < 1);
  assert.equal(blueprintTotals(blocks(src), { ...NO_UPGRADES, warpDrive: 3 }).powerShare, 1);
});

test('thrusters cut flight fuel, within limits', () => {
  const t = blueprintTotals(blocks(`${DEFAULT_SHIP_BLUEPRINT}\nthruster 0 0 -2 1 #64748b`), { ...NO_UPGRADES, warpDrive: 2 });
  assert.ok(flightFuelMultiplier(t) < 1);
  const heavy = blueprintTotals(blocks(Array.from({ length: 24 }, () => 'cargo_pod 0 0 0 2.2 #d97706').join('\n')), NO_UPGRADES);
  assert.equal(flightFuelMultiplier(heavy), 2);
});

test('new part names parse in the ship DSL', () => {
  const r = parseShipBlueprint('reactor 0 0 0 1 #ffffff\nfuel_tank 0 0 0 1 #ffffff\nmining_rig 0 0 0 1 #ffffff\nthruster 0 0 0 1 #ffffff');
  assert.equal(r.errors.length, 0);
  assert.equal(r.blocks.length, 4);
});
