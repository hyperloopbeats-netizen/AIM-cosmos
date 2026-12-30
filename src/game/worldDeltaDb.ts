import type { SectorDeltaMap, WorldDeltaStore } from './deltaStore';
import { hydrateDeltaStore } from './deltaStore';

/**
 * World changes (mined nodes, kills, builds) used to live inside the single
 * localStorage save, which grows without limit and hits the ~5 MB quota.
 * This keeps them in IndexedDB instead, one record per planet coord, and
 * only rewrites the planets that changed since the last write.
 */
export interface SectorBackend {
  readAll(): Promise<Record<string, SectorDeltaMap>>;
  write(changed: Record<string, SectorDeltaMap>, removed: string[]): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = 'aim_cosmos_world';
const STORE = 'sectors';

function promisify<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** IndexedDB backend, or null where IndexedDB isn't available (tests, some private modes). */
export function createIndexedDbBackend(): SectorBackend | null {
  if (typeof indexedDB === 'undefined') return null;
  let dbPromise: Promise<IDBDatabase> | null = null;
  const open = () => {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  };
  return {
    async readAll() {
      const db = await open();
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const [keys, values] = await Promise.all([
        promisify(store.getAllKeys()),
        promisify(store.getAll() as IDBRequest<SectorDeltaMap[]>),
      ]);
      const out: Record<string, SectorDeltaMap> = {};
      keys.forEach((k, i) => {
        out[String(k)] = values[i];
      });
      return out;
    },
    async write(changed, removed) {
      const db = await open();
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      for (const [coord, sector] of Object.entries(changed)) store.put(sector, coord);
      for (const coord of removed) store.delete(coord);
      await txDone(tx);
    },
    async clear() {
      const db = await open();
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      await txDone(tx);
    },
  };
}

/** In-memory backend for tests. */
export function createMemoryBackend(initial: Record<string, SectorDeltaMap> = {}): SectorBackend & {
  data: Record<string, SectorDeltaMap>;
  writes: number;
} {
  const backend = {
    data: { ...initial },
    writes: 0,
    async readAll() {
      return { ...backend.data };
    },
    async write(changed: Record<string, SectorDeltaMap>, removed: string[]) {
      backend.writes += 1;
      Object.assign(backend.data, changed);
      for (const coord of removed) delete backend.data[coord];
    },
    async clear() {
      backend.data = {};
    },
  };
  return backend;
}

/**
 * Tracks which planets were last written, so each flush writes only planets
 * whose sector object changed. recordDelta never mutates, so an unchanged
 * planet keeps the same object and is skipped.
 */
export class WorldDeltaPersister {
  private lastWritten: Record<string, SectorDeltaMap> = {};
  private pending: Promise<void> = Promise.resolve();
  private hydrated = false;
  private readonly backend: SectorBackend;

  constructor(backend: SectorBackend) {
    this.backend = backend;
  }

  get isHydrated(): boolean {
    return this.hydrated;
  }

  /**
   * Reads stored planets and merges them under `current`, so changes made
   * before loading finished win. Planets still inside an old inline save
   * are kept too and written out on the next flush.
   */
  async hydrate(current: WorldDeltaStore): Promise<WorldDeltaStore> {
    const stored = await this.backend.readAll();
    this.lastWritten = { ...stored };
    this.hydrated = true;
    const sectors: Record<string, SectorDeltaMap> = { ...stored };
    for (const [coord, sector] of Object.entries(current.sectors)) {
      const base = sectors[coord] ?? {};
      const merged: SectorDeltaMap = { ...base };
      for (const [chunkKey, chunk] of Object.entries(sector)) {
        merged[chunkKey] = { ...(base[chunkKey] ?? {}), ...chunk };
      }
      sectors[coord] = merged;
    }
    return hydrateDeltaStore({ ...current, sectors });
  }

  /** Writes changed planets. Calls are queued so writes never interleave. */
  flush(store: WorldDeltaStore): Promise<void> {
    if (!this.hydrated) return this.pending;
    const changed: Record<string, SectorDeltaMap> = {};
    for (const [coord, sector] of Object.entries(store.sectors)) {
      if (this.lastWritten[coord] !== sector) changed[coord] = sector;
    }
    const removed = Object.keys(this.lastWritten).filter((coord) => !(coord in store.sectors));
    if (Object.keys(changed).length === 0 && removed.length === 0) return this.pending;
    this.lastWritten = { ...store.sectors };
    this.pending = this.pending.then(() => this.backend.write(changed, removed)).catch(() => undefined);
    return this.pending;
  }

  async reset(): Promise<void> {
    this.lastWritten = {};
    await this.pending;
    await this.backend.clear();
  }
}
