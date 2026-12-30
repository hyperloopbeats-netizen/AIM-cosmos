import { GENERATOR_VERSION, type LocalChunkData } from './worldHierarchy';

export type DeltaMutationKind = 'mine' | 'build' | 'scan' | 'kill' | 'tame' | 'take';

export interface WorldDeltaMutation {
  kind: DeltaMutationKind;
  value?: string | number | boolean | Record<string, unknown>;
  generatorVersion: string;
  ts: number;
}

export type ChunkDeltaMap = Record<string, WorldDeltaMutation>; // localKey -> mutation
export type SectorDeltaMap = Record<string, ChunkDeltaMap>; // chunkKey -> localKey -> mutation

export interface WorldDeltaStore {
  generatorVersion: string;
  /** coord ("sysX:sysY:sunIdx:planetIdx") -> chunkKey -> localKey -> mutation */
  sectors: Record<string, SectorDeltaMap>;
  /** Tracks original generatorVersion seen on first migration for safe evolution */
  migratedFromVersions?: string[];
}

export interface AppliedChunkOverlay {
  chunk: LocalChunkData;
  minedKeys: string[];
  scannedKeys: string[];
  killedKeys: string[];
  tamedKeys: string[];
  takenKeys: string[];
  builtEntries: Array<{ localKey: string; value: WorldDeltaMutation['value'] }>;
  mutationCount: number;
  hasLegacyVersionMutation: boolean;
}

export function createEmptyDeltaStore(generatorVersion = GENERATOR_VERSION): WorldDeltaStore {
  return {
    generatorVersion,
    sectors: {},
  };
}

export function makeLocalKey(kind: DeltaMutationKind, id: string | number): string {
  return `${kind}:${String(id)}`;
}

/**
 * Immutable sparse write: records only player changes keyed by coord -> chunkKey -> localKey.
 */
export function recordDelta(
  store: WorldDeltaStore,
  coord: string,
  chunkKey: string,
  localKey: string,
  kind: DeltaMutationKind,
  value?: WorldDeltaMutation['value'],
  now = Date.now(),
): WorldDeltaStore {
  const prevSector = store.sectors[coord] ?? {};
  const prevChunk = prevSector[chunkKey] ?? {};
  const mutation: WorldDeltaMutation = {
    kind,
    value,
    generatorVersion: store.generatorVersion || GENERATOR_VERSION,
    ts: now,
  };
  return {
    ...store,
    generatorVersion: store.generatorVersion || GENERATOR_VERSION,
    sectors: {
      ...store.sectors,
      [coord]: {
        ...prevSector,
        [chunkKey]: {
          ...prevChunk,
          [localKey]: mutation,
        },
      },
    },
  };
}

export function getSectorDeltas(store: WorldDeltaStore | undefined, coord: string): SectorDeltaMap {
  if (!store || !store.sectors) return {};
  return store.sectors[coord] ?? {};
}

export function getChunkDeltas(
  store: WorldDeltaStore | undefined,
  coord: string,
  chunkKey: string,
): ChunkDeltaMap {
  if (!store || !store.sectors) return {};
  return store.sectors[coord]?.[chunkKey] ?? {};
}

export function countChunkDeltas(
  store: WorldDeltaStore | undefined,
  coord: string,
  chunkKey: string,
): number {
  return Object.keys(getChunkDeltas(store, coord, chunkKey)).length;
}

export function countSectorDeltas(store: WorldDeltaStore | undefined, coord: string): number {
  const sector = getSectorDeltas(store, coord);
  let total = 0;
  for (const ck of Object.keys(sector)) {
    total += Object.keys(sector[ck]).length;
  }
  return total;
}

export function countTotalDeltas(store: WorldDeltaStore | undefined): number {
  if (!store || !store.sectors) return 0;
  let total = 0;
  for (const coord of Object.keys(store.sectors)) {
    total += countSectorDeltas(store, coord);
  }
  return total;
}

/**
 * Pure overlay applicator: takes a deterministically generated base chunk and applies
 * sparse delta mutations on top without mutating the base generator output.
 */
export function applyDeltasToChunk(
  baseChunk: LocalChunkData,
  deltas: ChunkDeltaMap,
): AppliedChunkOverlay {
  const minedKeys: string[] = [];
  const scannedKeys: string[] = [];
  const killedKeys: string[] = [];
  const tamedKeys: string[] = [];
  const takenKeys: string[] = [];
  const builtEntries: Array<{ localKey: string; value: WorldDeltaMutation['value'] }> = [];
  let hasLegacyVersionMutation = false;

  const keys = Object.keys(deltas);
  for (const lk of keys) {
    const m = deltas[lk];
    if (!m) continue;
    if (m.generatorVersion && m.generatorVersion !== baseChunk.generatorVersion) {
      hasLegacyVersionMutation = true;
    }
    switch (m.kind) {
      case 'mine':
        minedKeys.push(lk);
        break;
      case 'scan':
        scannedKeys.push(lk);
        break;
      case 'kill':
        killedKeys.push(lk);
        break;
      case 'tame':
        tamedKeys.push(lk);
        break;
      case 'take':
        takenKeys.push(lk);
        break;
      case 'build':
        builtEntries.push({ localKey: lk, value: m.value });
        break;
    }
  }

  return {
    chunk: baseChunk,
    minedKeys,
    scannedKeys,
    killedKeys,
    tamedKeys,
    takenKeys,
    builtEntries,
    mutationCount: keys.length,
    hasLegacyVersionMutation,
  };
}

/**
 * Safe hydration / migration: preserves all older generatorVersion discoveries/bases
 * while tagging the store at the current generatorVersion.
 */
export function hydrateDeltaStore(raw: unknown): WorldDeltaStore {
  if (!raw || typeof raw !== 'object') {
    return createEmptyDeltaStore(GENERATOR_VERSION);
  }
  const obj = raw as Partial<WorldDeltaStore>;
  const rawSectors = obj.sectors && typeof obj.sectors === 'object' ? obj.sectors : {};
  const sanitizedSectors: Record<string, SectorDeltaMap> = {};

  for (const coord of Object.keys(rawSectors)) {
    const sec = rawSectors[coord];
    if (!sec || typeof sec !== 'object') continue;
    const outSec: SectorDeltaMap = {};
    for (const chunkKey of Object.keys(sec)) {
      const chunk = sec[chunkKey];
      if (!chunk || typeof chunk !== 'object') continue;
      const outChunk: ChunkDeltaMap = {};
      for (const localKey of Object.keys(chunk)) {
        const m = chunk[localKey];
        if (!m || typeof m !== 'object' || !('kind' in m)) continue;
        outChunk[localKey] = {
          kind: m.kind,
          value: m.value,
          generatorVersion:
            typeof m.generatorVersion === 'string' && m.generatorVersion.length > 0
              ? m.generatorVersion
              : typeof obj.generatorVersion === 'string'
                ? obj.generatorVersion
                : '1.0.0',
          ts: typeof m.ts === 'number' ? m.ts : 0,
        };
      }
      if (Object.keys(outChunk).length > 0) {
        outSec[chunkKey] = outChunk;
      }
    }
    if (Object.keys(outSec).length > 0) {
      sanitizedSectors[coord] = outSec;
    }
  }

  const prevVer =
    typeof obj.generatorVersion === 'string' && obj.generatorVersion.length > 0
      ? obj.generatorVersion
      : '1.0.0';
  const migratedFromVersions =
    prevVer !== GENERATOR_VERSION
      ? Array.from(new Set([...(obj.migratedFromVersions ?? []), prevVer]))
      : obj.migratedFromVersions;

  return {
    generatorVersion: GENERATOR_VERSION,
    sectors: sanitizedSectors,
    ...(migratedFromVersions && migratedFromVersions.length > 0
      ? { migratedFromVersions }
      : {}),
  };
}

export function serializeDeltaStore(store: WorldDeltaStore): string {
  return JSON.stringify(store);
}

/** Collect all mutations of a given kind across every chunk of a sector coord. */
export function collectSectorMutationIds(
  store: WorldDeltaStore | undefined,
  coord: string,
  kind: DeltaMutationKind,
): Set<string> {
  const out = new Set<string>();
  const prefix = `${kind}:`;
  const sector = getSectorDeltas(store, coord);
  for (const ck of Object.keys(sector)) {
    const chunk = sector[ck];
    for (const lk of Object.keys(chunk)) {
      if (chunk[lk]?.kind === kind) {
        out.add(lk.startsWith(prefix) ? lk.slice(prefix.length) : lk);
      }
    }
  }
  return out;
}
