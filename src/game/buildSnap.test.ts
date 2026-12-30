import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FLOOR_THICKNESS,
  HALF_PANEL,
  PANEL_SIZE,
  WALL_HEIGHT,
  clampElevation,
  computeAutoBuildAction,
  offsetOnSphere,
  resolveBuildPlacement,
  suggestNextBuildParts,
  surfaceArcDist,
} from './buildSnap';
import type { PlacedStructure, ResourceBag } from './types';

const R = 56;
const FULL_RES: ResourceBag = {
  ferrite: 200,
  silicate: 200,
  helium3: 200,
  aetherium: 200,
  xenocrystal: 200,
  biopolymer: 200,
  darkmatter: 200,
  voidshard: 200,
};

function makeStruct(
  id: string,
  kind: PlacedStructure['kind'],
  dir: [number, number, number],
  rotationY = 0,
  elevation = 0
): PlacedStructure {
  return {
    id,
    planetId: 'p1',
    kind,
    x: dir[0],
    y: dir[1],
    z: dir[2],
    rotationY,
    elevation,
    createdAt: 0,
  };
}

test('floor_tile auto-locks edge-to-edge to adjacent floor_tile at exact PANEL_SIZE', () => {
  const base = makeStruct('f1', 'floor_tile', [0, 1, 0], 0, 0.5);
  const aimEast = offsetOnSphere([0, 1, 0], 0, PANEL_SIZE + 0.6, 0.35, R);
  const res = resolveBuildPlacement({
    rawDir: aimEast,
    kind: 'floor_tile',
    existing: [base],
    planetRadius: R,
    autoSnap: true,
    autoLevel: true,
  });

  assert.equal(res.snapped, true);
  assert.match(res.snapLabel, /Edge-locked/);
  const distFromBase = surfaceArcDist(res.dir, [0, 1, 0], R);
  assert.ok(Math.abs(distFromBase - PANEL_SIZE) < 0.08, `expected ${PANEL_SIZE}, got ${distFromBase}`);
  assert.equal(res.elevation, 0.5);
});

test('wall_solid snaps onto deck floor edge with auto-rotated perpendicular alignment', () => {
  const floor = makeStruct('f1', 'floor_tile', [0, 1, 0], 0, 0);
  const aimEastEdge = offsetOnSphere([0, 1, 0], 0, HALF_PANEL + 0.3, 0.1, R);
  const res = resolveBuildPlacement({
    rawDir: aimEastEdge,
    kind: 'wall_solid',
    existing: [floor],
    planetRadius: R,
    autoSnap: true,
  });

  assert.equal(res.snapped, true);
  assert.match(res.snapLabel, /East Edge/);
  assert.ok(Math.abs(res.rotationY - Math.PI / 2) < 0.01);
});

test('wall_solid stacks onto second story when elevation offset matches WALL_HEIGHT', () => {
  const w1 = makeStruct('w1', 'wall_solid', [0, 1, 0], 0, 0);
  const res = resolveBuildPlacement({
    rawDir: [0, 1, 0],
    kind: 'wall_solid',
    existing: [w1],
    planetRadius: R,
    elevationOffset: WALL_HEIGHT,
    autoSnap: true,
  });

  assert.equal(res.snapped, true);
  assert.equal(res.storyLevel, 2);
  assert.ok(Math.abs(res.elevation - WALL_HEIGHT) < 0.05);
});

test('roof_panel locks directly over deck floor and blocks duplicate roof sockets', () => {
  const floor = makeStruct('f1', 'floor_tile', [0, 1, 0], 0, 0);
  const firstRoof = resolveBuildPlacement({
    rawDir: offsetOnSphere([0, 1, 0], 0, 0.4, 0.3, R),
    kind: 'roof_panel',
    existing: [floor],
    planetRadius: R,
  });
  assert.equal(firstRoof.snapped, true);
  assert.match(firstRoof.snapLabel, /Roof cap/);

  const existingRoof = makeStruct('r1', 'roof_panel', [0, 1, 0], 0, 0);
  const dup = resolveBuildPlacement({
    rawDir: [0, 1, 0],
    kind: 'roof_panel',
    existing: [floor, existingRoof],
    planetRadius: R,
    autoSnap: false,
  });
  assert.equal(dup.duplicateBlocked, true);
});

test('decor and protection items auto-seat flush on top of floor_tile surface', () => {
  const floor = makeStruct('f1', 'floor_tile', [0, 1, 0], 0, 1.0);
  const locker = resolveBuildPlacement({
    rawDir: offsetOnSphere([0, 1, 0], 0, 0.4, -0.3, R),
    kind: 'gear_locker',
    existing: [floor],
    planetRadius: R,
    autoSnap: true,
    autoLevel: true,
  });
  assert.equal(locker.snapped, true);
  assert.match(locker.snapLabel, /Seated on Deck Floor/);
  assert.ok(Math.abs(locker.elevation - (1.0 + FLOOR_THICKNESS)) < 0.02);
});

test('ramp_stair docks outside deck floor edge', () => {
  const floor = makeStruct('f1', 'floor_tile', [0, 1, 0], 0, 0);
  const aimSouth = offsetOnSphere([0, 1, 0], 0, 0.1, HALF_PANEL + 1.1, R);
  const ramp = resolveBuildPlacement({
    rawDir: aimSouth,
    kind: 'ramp_stair',
    existing: [floor],
    planetRadius: R,
  });
  assert.equal(ramp.snapped, true);
  assert.match(ramp.snapLabel, /Ramp/);
});

test('clampElevation bounds heights safely', () => {
  assert.equal(clampElevation(99), 14.5);
  assert.equal(clampElevation(-20), -1.5);
  assert.equal(clampElevation(2.5), 2.5);
});

test('suggestNextBuildParts and computeAutoBuildAction guide player from floor to enclosed home', () => {
  const emptySugs = suggestNextBuildParts([0, 1, 0], [], FULL_RES, true, R);
  assert.equal(emptySugs[0].kind, 'floor_tile');
  const starterAction = computeAutoBuildAction([0, 1, 0], [], FULL_RES, true, undefined, R);
  assert.ok(starterAction);
  assert.equal(starterAction?.kind, 'floor_tile');

  const floor = makeStruct('f1', 'floor_tile', [0, 1, 0], 0, 0);
  const nextSugs = suggestNextBuildParts([0, 1, 0], [floor], FULL_RES, true, R);
  assert.ok(nextSugs.some((s) => s.kind === 'wall_door' || s.kind === 'wall_solid'));

  const lowPowerSugs = suggestNextBuildParts([0, 1, 0], [floor], FULL_RES, false, R);
  assert.equal(lowPowerSugs[0].kind, 'solar_array');

  const autoWall = computeAutoBuildAction([0, 1, 0], [floor], FULL_RES, true, 'wall_solid', R);
  assert.ok(autoWall);
  assert.equal(autoWall?.kind, 'wall_solid');
});
