import type { SaveData } from './types';

/**
 * Current save format version. Bump this and add a step to SAVE_MIGRATIONS
 * whenever the shape of SaveData changes in a way old saves need help with.
 */
export const SAVE_VERSION = 2;

type LooseSave = Record<string, unknown> & { version?: unknown };

/**
 * One step per version: SAVE_MIGRATIONS[n] turns a version-n save into a
 * version-(n+1) save. Steps only add or rename fields; normalizeSave fills
 * every remaining default afterwards.
 */
export const SAVE_MIGRATIONS: Record<number, (save: LooseSave) => LooseSave> = {
  // v1 -> v2: adds savedAt (for offline progress) and the two tutorial flags
  // that used to live only in memory, and marks world deltas as inline.
  1: (save) => ({
    ...save,
    version: 2,
    savedAt: typeof save.savedAt === 'number' ? save.savedAt : null,
    visitedCabin: save.visitedCabin === true,
    usedFlight: save.usedFlight === true,
    worldDeltasExternal: false,
  }),
};

export type MigrationOutcome =
  | { ok: true; save: LooseSave; fromVersion: number; migrated: boolean }
  | { ok: false; reason: 'not-an-object' | 'bad-version' | 'newer-version'; fromVersion?: number };

/** Walks a parsed save forward to SAVE_VERSION, one step at a time. */
export function migrateSave(raw: unknown): MigrationOutcome {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'not-an-object' };
  }
  const start = (raw as LooseSave).version;
  if (typeof start !== 'number' || !Number.isInteger(start) || start < 1) {
    return { ok: false, reason: 'bad-version' };
  }
  if (start > SAVE_VERSION) {
    return { ok: false, reason: 'newer-version', fromVersion: start };
  }
  let save = raw as LooseSave;
  let v = start;
  while (v < SAVE_VERSION) {
    const step = SAVE_MIGRATIONS[v];
    if (!step) return { ok: false, reason: 'bad-version', fromVersion: start };
    save = step(save);
    v += 1;
    save.version = v;
  }
  return { ok: true, save, fromVersion: start, migrated: start !== SAVE_VERSION };
}

export type { SaveData };
