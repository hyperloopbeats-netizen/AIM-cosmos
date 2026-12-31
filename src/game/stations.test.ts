import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_EPOCH_MS,
  MAX_ACTIVE,
  acceptMission,
  claimMission,
  createStations,
  dockRefusal,
  missionProgress,
  quoteService,
  sanitizeStations,
  stationAt,
  stationBoard,
} from './stations';

const T = 1_800_000_000_000;

test('home always has a station, and about half of other systems do', () => {
  assert.ok(stationAt(0, 0));
  let n = 0;
  for (let x = 1; x <= 200; x++) if (stationAt(x, 7)) n++;
  assert.ok(n > 80 && n < 140, `${n} of 200`);
  const st = stationAt(0, 0)!;
  assert.equal(stationAt(0, 0)!.name, st.name, 'stations are the same every time');
  assert.ok(st.fuelPrice > 0 && st.repairPrice > 0);
});

test('a hostile faction refuses docking', () => {
  let st = null;
  for (let x = 20; !st?.faction; x++) st = stationAt(x, 20);
  assert.ok(dockRefusal(st!, () => -80));
  assert.equal(dockRefusal(st!, () => 0), null);
});

test('the board offers missions, changes each epoch, and taken ones leave it', () => {
  const st = stationAt(0, 0)!;
  const board = stationBoard(st, T, createStations(), 0);
  assert.ok(board.length >= 2);
  const later = stationBoard(st, T + BOARD_EPOCH_MS, createStations(), 0);
  assert.notDeepEqual(board.map((m) => m.id), later.map((m) => m.id));
  const s = acceptMission(createStations(), board[0]);
  assert.equal(s.active.length, 1);
  assert.ok(!stationBoard(st, T, s, 0).some((m) => m.id === board[0].id));
  assert.equal(acceptMission(s, board[0]), s, 'not twice');
});

test('no more than three missions at once', () => {
  let s = createStations();
  for (let i = 0; i < 5; i++) s = acceptMission(s, { id: `m${i}`, kind: 'bounty', fromKey: '0:0', fromName: 'X', title: 't', reward: 1, target: 1, baseline: 0 });
  assert.equal(s.active.length, MAX_ACTIVE);
});

test('progress for each kind of mission', () => {
  const home = stationAt(0, 0)!;
  const ctx = { pirates: 3, floraScanned: 5, holdOf: () => 30 };
  const bounty = { id: 'b', kind: 'bounty' as const, fromKey: '0:0', fromName: 'X', title: 't', reward: 1, target: 2, baseline: 2 };
  assert.deepEqual(missionProgress(bounty, home, ctx), { done: false, line: '1 of 2 pirates', canClaimHere: false });
  assert.ok(missionProgress({ ...bounty, baseline: 1 }, home, ctx).canClaimHere);
  const supply = { id: 's', kind: 'supply' as const, fromKey: '0:0', fromName: 'X', title: 't', reward: 1, resourceId: 'ferrite' as const, amount: 25 };
  assert.ok(missionProgress(supply, home, ctx).canClaimHere);
  assert.ok(!missionProgress({ ...supply, fromKey: '9:9' }, home, ctx).canClaimHere, 'supplies go back to where you took the job');
  const courier = { id: 'c', kind: 'courier' as const, fromKey: '9:9', fromName: 'X', title: 't', reward: 1, toKey: '0:0', toName: 'Home' };
  assert.ok(missionProgress(courier, home, ctx).canClaimHere);
  assert.ok(!missionProgress(courier, null, ctx).done);
});

test('claiming pays once', () => {
  const s = acceptMission(createStations(), { id: 'm', kind: 'survey', fromKey: '0:0', fromName: 'X', title: 't', reward: 90, target: 1, baseline: 0 });
  const r = claimMission(s, 'm');
  assert.equal(r.mission?.reward, 90);
  assert.equal(r.state.done, 1);
  assert.equal(claimMission(r.state, 'm').mission, null);
});

test('services cost what you can afford', () => {
  assert.deepEqual(quoteService(2.5, 40, 1000), { units: 40, cost: 100 });
  assert.deepEqual(quoteService(2.5, 40, 50), { units: 20, cost: 50 });
  assert.deepEqual(quoteService(2.5, 0, 50), { units: 0, cost: 0 });
});

test('station state survives a save round trip, and junk is dropped', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const s = { ...acceptMission(createStations(), { id: 'm', kind: 'survey', fromKey: '0:0', fromName: 'X', title: 't', reward: 90, target: 1, baseline: 0 }), pirates: 2 };
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), stations: s }))).stations, s);
  assert.deepEqual(sanitizeStations({ active: [{ id: 1 }], taken: [3], done: -2 }), createStations());
});
