import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLONY_SLOTS,
  RIG_SLOTS,
  assignDaemon,
  colonyBoosts,
  createDaemonOps,
  daemonLevel,
  livePosts,
  poweredShipDaemons,
  rigDaemonMult,
  runsToNextLevel,
  sanitizeDaemonOps,
  shipPassives,
  shipPowerCap,
  shipPowerUsed,
} from './daemonOps';
import { createInitialDaemons, stepDaemons } from './daemons';
import { getPlanetsForSun } from './universe';
import { createInitialResources, createInitialStats } from './persistence';

const sites = { colonies: ['b1', 'b2'], rigs: ['r1'] };

test('levels come from lifetime runs', () => {
  assert.equal(daemonLevel(0), 1);
  assert.equal(daemonLevel(25), 2);
  assert.equal(daemonLevel(199), 3);
  assert.equal(daemonLevel(10_000), 5);
  assert.equal(runsToNextLevel(20), 5);
  assert.equal(runsToNextLevel(600), null);
});

test('the power budget runs daemons in order until it is spent, and grows with upgrades', () => {
  const ds = createInitialDaemons();
  const cap = shipPowerCap({});
  const on = poweredShipDaemons(ds, {}, cap);
  assert.ok(on.size > 0 && on.size < ds.length);
  assert.ok(shipPowerUsed(ds, on) <= cap);
  assert.ok(on.has('d01'));
  const full = poweredShipDaemons(ds, {}, shipPowerCap({ warpDrive: 5, atmosShield: 5, bioScanner: 5 }));
  assert.equal(full.size, ds.length);
  // Pausing one frees power for a later one.
  const paused = ds.map((d) => (d.id === 'd01' ? { ...d, enabled: false } : d));
  assert.ok(poweredShipDaemons(paused, {}, cap).size >= on.size);
});

test('daemons without power do nothing, and posted daemons keep levelling off the ship', () => {
  const ds = createInitialDaemons();
  const planet = getPlanetsForSun(0, 0, 42819)[0];
  const tick = stepDaemons(ds, {
    dt: 40, speedMult: 0, planet, resources: createInitialResources(), stats: createInitialStats(), totalCargo: 0, unlockedCount: 0,
    powered: new Set(['d01']), posted: { d02: { kind: 'colony', id: 'b1' } },
  });
  const by = (id: string) => tick.daemons.find((d) => d.id === id)!;
  assert.ok(by('d01').runs > 0);
  assert.ok(by('d02').runs > 0 && by('d02').lastOutput === 'Working on site');
  assert.equal(by('d03').runs, 0);
  assert.equal(by('d03').lastOutput, 'No power');
  assert.equal(tick.resourceDeltas.silicate, undefined);
});

test('higher levels give more per run', () => {
  const planet = getPlanetsForSun(0, 0, 42819)[0];
  const run = (runs: number) =>
    stepDaemons(createInitialDaemons(undefined, { d25: runs, d04: runs }), {
      dt: 16, speedMult: 0, planet, resources: createInitialResources(), stats: createInitialStats(), totalCargo: 0, unlockedCount: 0,
      powered: new Set(['d25', 'd04']),
    });
  const low = run(0);
  const high = run(600);
  assert.ok(high.creditsDelta > low.creditsDelta);
  assert.ok((high.resourceDeltas.ferrite ?? 0) > (low.resourceDeltas.ferrite ?? 0));
  assert.ok(Number.isInteger(high.creditsDelta));
});

test('daemons that only printed text now do something', () => {
  const planet = getPlanetsForSun(0, 0, 42819)[0];
  const ids = ['d07', 'd12', 'd17', 'd20', 'd21', 'd22', 'd24', 'd26', 'd28'];
  const tick = stepDaemons(createInitialDaemons(), {
    dt: 30, speedMult: 0, planet, resources: createInitialResources(), stats: createInitialStats(), totalCargo: 0, unlockedCount: 0,
    powered: new Set(ids),
  });
  assert.ok(tick.fuelDelta > 0 && tick.xpDelta > 0 && tick.oxygenDelta > 0 && tick.shieldDelta > 0 && tick.creditsDelta > 0 && tick.hullDelta > 0);
  const ds = createInitialDaemons();
  const p = shipPassives(ds, new Set(['d09', 'd16', 'd29']));
  assert.ok(p.flightFuelMult < 1 && p.nightDrainMult < 1 && p.cargoBonus > 0);
  assert.deepEqual(shipPassives(ds, new Set()), { flightFuelMult: 1, nightDrainMult: 1, cargoBonus: 0 });
});

test('posting checks the squad, the site and its slots', () => {
  const ds = createInitialDaemons();
  let st = createDaemonOps();
  assert.equal(assignDaemon(st, ds, 'd31', { kind: 'colony', id: 'b1' }, sites), st, 'Aegis stays on the ship');
  assert.equal(assignDaemon(st, ds, 'd06', { kind: 'rig', id: 'r1' }, sites), st, 'only Extraction works rigs');
  assert.equal(assignDaemon(st, ds, 'd01', { kind: 'colony', id: 'nope' }, sites), st);
  for (const id of ['d01', 'd02', 'd03']) st = assignDaemon(st, ds, id, { kind: 'colony', id: 'b1' }, sites);
  assert.equal(Object.keys(st.posts).length, COLONY_SLOTS);
  assert.equal(assignDaemon(st, ds, 'd04', { kind: 'colony', id: 'b1' }, sites), st, 'colony full');
  st = assignDaemon(st, ds, 'd04', { kind: 'rig', id: 'r1' }, sites);
  st = assignDaemon(st, ds, 'd05', { kind: 'rig', id: 'r1' }, sites);
  assert.equal(Object.values(st.posts).filter((p) => p.kind === 'rig').length, RIG_SLOTS);
  st = assignDaemon(st, ds, 'd01', null, sites);
  assert.equal(st.posts.d01, undefined);
  // Posted daemons draw no ship power.
  assert.ok(!poweredShipDaemons(ds, st.posts, 100).has('d02'));
});

test('posted daemons help their colony and rig', () => {
  const ds = createInitialDaemons(undefined, { d04: 600 });
  const posts = { d04: { kind: 'rig' as const, id: 'r1' }, d11: { kind: 'colony' as const, id: 'b1' }, d21: { kind: 'colony' as const, id: 'b1' } };
  assert.ok(Math.abs(rigDaemonMult(ds, posts, 'r1') - 1.3) < 1e-9);
  assert.equal(rigDaemonMult(ds, posts, 'r2'), 1);
  const b = colonyBoosts(ds, posts).b1;
  assert.ok(b.food > 0 && b.researchPerHour > 0 && b.refining === 0);
  // A gone site sends its daemons home.
  assert.deepEqual(Object.keys(livePosts({ posts, runs: {} }, ['b1'], [])), ['d11', 'd21']);
});

test('colony help shows up in a colony step', async () => {
  const { createColony, stepColonies } = await import('./colonies');
  const { createLogistics } = await import('./logistics');
  const T = 1_800_000_000_000;
  const base = { id: 'b1', name: 'H', planetId: 'p1', hasColonyNexus: true } as never;
  const r = stepColonies({ b1: createColony(T) }, createLogistics(), [base], [], T + 3_600_000, {
    b1: { food: 0, oxygen: 0, refining: 0, researchPerHour: 12, creditsPerHour: 20 },
  });
  assert.equal(r.researchXp, 12);
  assert.equal(r.credits, 20);
});

test('daemon posts and levels survive a save round trip', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const ops = { posts: { d01: { kind: 'rig' as const, id: 'r1' } }, runs: { d01: 42 } };
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), daemonOps: ops }))).daemonOps, ops);
  assert.deepEqual(sanitizeDaemonOps({ posts: { a: { kind: 'moon', id: 'x' } }, runs: { a: -3, b: 'x', c: 7.6 } }), { posts: {}, runs: { c: 7 } });
});
