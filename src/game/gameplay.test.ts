import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampInsideShip,
  detectCabinStation,
  getShipRoomName,
  isInsideShipFloor,
  isNearShipBoardingRamp,
  isPlacementValid,
  structureCargoBonus,
} from './gameplay';
import { applySculptBrush, sampleSculptOffset, sampleTerrainHeight, createDefaultTerrain } from './generators';
import { createInitialResources } from './persistence';

test('ship interior floor allows walking across all connected rooms and blocks outer walls', () => {
  assert.equal(isInsideShipFloor(0, -2.5), true); // Bridge
  assert.equal(isInsideShipFloor(0, 0.8), true);  // Hub
  assert.equal(isInsideShipFloor(-4.6, 1.2), true); // Port Bio-Lab
  assert.equal(isInsideShipFloor(4.6, 1.2), true);  // Starboard Workshop
  assert.equal(isInsideShipFloor(0, 5.2), true);  // Aft Airlock bay
  assert.equal(isInsideShipFloor(-8.0, 1.2), false); // Beyond port wall
  assert.equal(isInsideShipFloor(0, 9.0), false); // Beyond aft bulkhead

  const blockedWall = clampInsideShip(-3.1, 2.6, -3.6, 2.6); // Solid bulkhead wall next to doorway
  assert.equal(blockedWall.x, -3.1);
  const slideDoor = clampInsideShip(-3.1, 1.2, -3.6, 2.6); // Slides into open doorway along z=1.2
  assert.equal(slideDoor.x, -3.6);
  assert.equal(slideDoor.z, 1.2);
  assert.equal(getShipRoomName(0, -2.5), 'Command Bridge');
  assert.equal(getShipRoomName(-4.8, 1.2), 'Bio-Lab & Medbay');
  assert.equal(getShipRoomName(4.8, 1.2), 'Armory & Workshop');
  assert.equal(getShipRoomName(0, 5.2), 'Airlock & Warp Bay');
});

test('interior station detection and surface boarding ramp work cleanly', () => {
  assert.equal(detectCabinStation(0, -2.3)?.kind, 'computer');
  assert.equal(detectCabinStation(0, 1.1)?.kind, 'terrain');
  assert.equal(detectCabinStation(-4.9, 1.2)?.kind, 'survival');
  assert.equal(detectCabinStation(4.9, 1.2)?.kind, 'combat');
  assert.equal(detectCabinStation(0, 5.95)?.kind, 'exit_ship');

  assert.equal(isNearShipBoardingRamp(0, 2.4, 0), true);
  assert.equal(isNearShipBoardingRamp(0, 2.4, 8), false);
  assert.equal(isNearShipBoardingRamp(20, 20, 0), false);
});

test('structure placement validates affordability, ship clearance, and overlaps', () => {
  const res = createInitialResources();
  const clear = isPlacementValid(16, 16, 'hab_dome', [], res);
  assert.equal(clear.valid, true);

  const tooClose = isPlacementValid(0, -3.5, 'hab_dome', [], res);
  assert.equal(tooClose.valid, false);

  const overlap = isPlacementValid(16.5, 16.5, 'solar_array', [{ x: 16, z: 16, kind: 'hab_dome' }], res);
  assert.equal(overlap.valid, false);

  assert.equal(structureCargoBonus({ cargo_silo: 3 }), 45);
});

test('terrain sculpt brushes raise heightmap deterministically and blend into terrain sampling', () => {
  const base = createDefaultTerrain(101, 'verdant');
  const sculptedGrid = applySculptBrush(undefined, 0.78, 0.78, 'raise', 3.5, 3.0);
  const offsetAtBrush = sampleSculptOffset(45, 45, sculptedGrid);
  assert.ok(offsetAtBrush > 1.5);

  const sculptedTerrain = { ...base, sculptGrid: sculptedGrid };
  const hBefore = sampleTerrainHeight(45, 45, base);
  const hAfter = sampleTerrainHeight(45, 45, sculptedTerrain);
  assert.ok(hAfter > hBefore + 1.0);
});
