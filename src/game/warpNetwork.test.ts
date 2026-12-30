import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_JUMP_FUEL, currentBase, directHop, jumpFuel, planRoute, type WarpDrive } from './warpNetwork';
import { computeGalacticNetwork, type GalacticBaseRecord } from './galacticMap';
import { initWasmKernelSync } from './wasmKernel';

function base(id: string, x: number, y: number, opts: Partial<GalacticBaseRecord> = {}): GalacticBaseRecord {
  return {
    id, name: id, systemKey: `${x}:${y}`, systemX: x, systemY: y, systemName: id, sunIndex: 0, planetIndex: 0,
    planetId: `${x}:${y}:0:0`, planetName: id, anchorDir: [0, 1, 0], structureCount: 1,
    hasWarpGate: false, hasSubspaceRelay: false, hasStarHarvester: false, hasColonyNexus: false, updatedAt: 0,
    ...opts,
  };
}

const drive: WarpDrive = { tier: 2, efficiency: 0.1, range: 45 };

test('jumpFuel matches the kernel formula the jump used to charge', () => {
  const wasm = initWasmKernelSync().exports;
  for (const d of [10, 30, 44.5]) {
    assert.equal(jumpFuel(d, drive), Number(wasm.calcWarpFuel(d, drive.tier, drive.efficiency).toFixed(1)));
  }
  assert.equal(jumpFuel(0, drive), MIN_JUMP_FUEL, 'same-system hops are no longer free');
  assert.ok(jumpFuel(40, drive, 0.65) < jumpFuel(40, drive));
  assert.equal(jumpFuel(40, drive, 5), jumpFuel(40, drive, 0.85), 'discount is capped');
});

test('plain jumps respect range; gate links skip it and are discounted', () => {
  const a = base('A', 0, 0, { hasWarpGate: true });
  const b = base('B', 200, 0, { hasWarpGate: true });
  const net = computeGalacticNetwork([], [a, b]);
  assert.equal(directHop({ x: 0, y: 0 }, { x: 200, y: 0 }, drive, [a, b], net.edges, 0), null);
  const linked = directHop({ x: 0, y: 0, baseId: 'A' }, { x: 200, y: 0, baseId: 'B' }, drive, [a, b], net.edges, 0)!;
  assert.equal(linked.via, 'warp_gate');
  assert.equal(linked.fuel, jumpFuel(200, drive, 0.65));
});

test('a jump from a gate system gets the network discount', () => {
  const a = base('A', 0, 0, { hasWarpGate: true });
  const hop = directHop({ x: 0, y: 0 }, { x: 30, y: 0 }, drive, [a], [], 0.25)!;
  assert.equal(hop.discount, 0.25);
  const noGate = directHop({ x: 5, y: 5 }, { x: 30, y: 5 }, drive, [a], [], 0.25)!;
  assert.equal(noGate.discount, 0);
});

test('planRoute hops through linked bases to reach far systems', () => {
  const a = base('A', 0, 0, { hasWarpGate: true });
  const b = base('B', 300, 0, { hasWarpGate: true });
  const bases = [a, b];
  const net = computeGalacticNetwork([], bases);
  // Standing at base A, a system 20 px past base B is reachable via the gate link.
  const route = planRoute({ x: 0, y: 0, baseId: 'A' }, { x: 320, y: 0 }, drive, bases, net.edges, net.warpFuelDiscount)!;
  assert.ok(route);
  assert.equal(route.hops.length, 2);
  assert.equal(route.hops[0].via, 'warp_gate');
  assert.equal(route.fuel, Number((route.hops[0].fuel + route.hops[1].fuel).toFixed(1)));
  // Without standing at the base, the far system is out of reach.
  assert.equal(planRoute({ x: 100, y: 100 }, { x: 320, y: 0 }, drive, bases, net.edges, 0), null);
  // A short jump is a single hop.
  const near = planRoute({ x: 0, y: 0 }, { x: 10, y: 0 }, drive, [], [], 0)!;
  assert.equal(near.hops.length, 1);
  assert.equal(near.fuel, jumpFuel(10, drive));
});

test('currentBase finds the base the player is standing at', () => {
  const a = base('A', 1, 2, { sunIndex: 3, planetIndex: 1 });
  assert.equal(currentBase([a], { systemX: 1, systemY: 2, sunIndex: 3, planetIndex: 1 })?.id, 'A');
  assert.equal(currentBase([a], { systemX: 1, systemY: 2, sunIndex: 3, planetIndex: 0 }), undefined);
});
