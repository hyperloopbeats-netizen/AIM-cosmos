import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKUP_STORAGE_KEY,
  LEGACY_STORAGE_KEYS,
  STORAGE_KEY,
  createDefaultSave,
  exportSave,
  importSave,
  loadSaveWithReport,
  persistSave,
  type StorageLike,
} from './persistence';
import { SAVE_VERSION, migrateSave } from './saveMigrations';
import { OFFLINE_CAP_SEC, applyOfflineProgress } from './offlineSim';
import { createOffPlanetMiningOp } from './miningOps';
import { recordDelta, createEmptyDeltaStore } from './deltaStore';
import { WorldDeltaPersister, createMemoryBackend } from './worldDeltaDb';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

function v1Save() {
  const { savedAt: _s, visitedCabin: _v, usedFlight: _u, worldDeltasExternal: _w, ...rest } = createDefaultSave();
  return { ...rest, version: 1, resources: { ...rest.resources, ferrite: 999 } };
}

test('a version 1 save from the old key loads and is migrated, not thrown away', () => {
  const storage = memoryStorage({ [LEGACY_STORAGE_KEYS[0]]: JSON.stringify(v1Save()) });
  const { save, notice, fromVersion } = loadSaveWithReport(storage);
  assert.equal(notice, 'migrated');
  assert.equal(fromVersion, 1);
  assert.equal(save.version, SAVE_VERSION);
  assert.equal(save.resources.ferrite, 999);
  assert.equal(save.visitedCabin, false);
  assert.equal(save.savedAt, null);
});

test('the new key wins over the legacy key', () => {
  const current = { ...createDefaultSave(), resources: { ...createDefaultSave().resources, ferrite: 5 } };
  const storage = memoryStorage({
    [STORAGE_KEY]: JSON.stringify(current),
    [LEGACY_STORAGE_KEYS[0]]: JSON.stringify(v1Save()),
  });
  const { save, notice } = loadSaveWithReport(storage);
  assert.equal(notice, 'loaded');
  assert.equal(save.resources.ferrite, 5);
});

test('a corrupt or newer save is backed up before a fresh start', () => {
  const corrupt = memoryStorage({ [STORAGE_KEY]: '{not json' });
  const r1 = loadSaveWithReport(corrupt);
  assert.equal(r1.notice, 'corrupt-backed-up');
  assert.equal(corrupt.data[BACKUP_STORAGE_KEY], '{not json');

  const future = JSON.stringify({ ...createDefaultSave(), version: SAVE_VERSION + 1 });
  const newer = memoryStorage({ [STORAGE_KEY]: future });
  const r2 = loadSaveWithReport(newer);
  assert.equal(r2.notice, 'newer-version-backed-up');
  assert.equal(newer.data[BACKUP_STORAGE_KEY], future);
  assert.equal(migrateSave({ version: 0 }).ok, false);
});

test('persistSave stamps savedAt, keeps tutorial flags and reports a full disk', () => {
  const storage = memoryStorage();
  const res = persistSave({ ...createDefaultSave(), visitedCabin: true }, storage, 1234);
  assert.equal(res.ok, true);
  const stored = JSON.parse(storage.data[STORAGE_KEY]);
  assert.equal(stored.savedAt, 1234);
  assert.equal(loadSaveWithReport(storage).save.visitedCabin, true);

  const full: StorageLike = {
    getItem: () => null,
    removeItem: () => {},
    setItem: () => {
      const err = new Error('full');
      (err as Error & { name: string }).name = 'QuotaExceededError';
      throw err;
    },
  };
  assert.deepEqual(persistSave(createDefaultSave(), full), { ok: false, reason: 'quota' });
});

test('world deltas are left out of localStorage when they live in IndexedDB', () => {
  const storage = memoryStorage();
  const deltas = recordDelta(createEmptyDeltaStore(), '0:0:1:2', 'c0', 'mine:1', 'mine');
  persistSave({ ...createDefaultSave(), worldDeltas: deltas, worldDeltasExternal: true }, storage);
  const stored = JSON.parse(storage.data[STORAGE_KEY]);
  assert.deepEqual(stored.worldDeltas.sectors, {});
  persistSave({ ...createDefaultSave(), worldDeltas: deltas, worldDeltasExternal: false }, storage);
  assert.ok(JSON.parse(storage.data[STORAGE_KEY]).worldDeltas.sectors['0:0:1:2']);
});

test('export then import round-trips, and junk is rejected', () => {
  const deltas = recordDelta(createEmptyDeltaStore(), '0:0:1:2', 'c0', 'mine:1', 'mine');
  const save = { ...createDefaultSave(), worldDeltas: deltas, worldDeltasExternal: true, claimedGoals: ['goal_board_ship'] };
  const back = importSave(exportSave(save, 5000));
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.deepEqual(back.save.claimedGoals, ['goal_board_ship']);
    assert.equal(back.save.worldDeltasExternal, false);
    assert.ok(back.save.worldDeltas?.sectors['0:0:1:2']);
  }
  assert.equal(importSave(JSON.stringify(v1Save())).ok, true);
  assert.deepEqual(importSave('nope'), { ok: false, reason: 'not-json' });
  assert.deepEqual(importSave('{"hello":1}'), { ok: false, reason: 'not-a-save' });
});

test('offline progress fills rig buffers, is capped, and skips short gaps', () => {
  const op = createOffPlanetMiningOp(
    { id: '1:1:0:0', name: 'Rock', primaryResource: 'ferrite', seed: 1, biome: 'verdant' } as never,
    'surface_rig',
  );
  const base = { ...createDefaultSave(), savedAt: 0, miningOps: [{ ...op, buffer: 0 }] };
  assert.equal(applyOfflineProgress(base, 30_000).report, null);
  const { save, report } = applyOfflineProgress(base, 10 * 3600 * 1000);
  assert.ok(report);
  assert.equal(report!.capped, true);
  assert.equal(report!.simulatedSec, OFFLINE_CAP_SEC);
  assert.ok(save.miningOps![0].buffer > 0);
  assert.ok(save.miningOps![0].buffer <= op.maxBuffer);
  assert.equal(applyOfflineProgress({ ...base, savedAt: null }, 99_999_999).report, null);
});

test('the IndexedDB persister writes only changed planets and merges on load', async () => {
  const stored = recordDelta(createEmptyDeltaStore(), 'A', 'c0', 'mine:1', 'mine');
  const backend = createMemoryBackend(stored.sectors);
  const persister = new WorldDeltaPersister(backend);

  // Not written before hydration, so a half-loaded state can't overwrite stored planets.
  await persister.flush(recordDelta(createEmptyDeltaStore(), 'A', 'c0', 'mine:2', 'mine'));
  assert.equal(backend.writes, 0);

  const inline = recordDelta(createEmptyDeltaStore(), 'B', 'c0', 'kill:9', 'kill');
  const merged = await persister.hydrate(inline);
  assert.ok(merged.sectors.A['c0']['mine:1']);
  assert.ok(merged.sectors.B['c0']['kill:9']);

  await persister.flush(merged);
  assert.equal(backend.writes, 1);
  const next = recordDelta(merged, 'B', 'c0', 'kill:10', 'kill');
  await persister.flush(next);
  assert.equal(backend.writes, 2);
  assert.ok(backend.data.B['c0']['kill:10']);
  await persister.flush(next);
  assert.equal(backend.writes, 2, 'unchanged store writes nothing');
});
