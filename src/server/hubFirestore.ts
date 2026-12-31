// Keeps the shared galaxy in Firestore, so several server copies share one galaxy and nothing
// is lost when hosting restarts (roadmap item 23, follow-up).
//
// Each player, offer and delivery is its own document. Every server keeps a live copy of all of
// them through Firestore listeners and runs the same rules as the file store. A change is written
// in a transaction that first checks that none of the documents it touches changed on another
// server; if one did, the server takes the newer copy and runs the change again.
import { createHubState, type HubDelivery, type HubOffer, type HubPlayer, type HubState } from './galaxyHub.ts';
import type { HubBackend, HubChange } from './hubBackend.ts';

export type Kind = 'players' | 'offers' | 'deliveries';
export const KINDS: Kind[] = ['players', 'offers', 'deliveries'];
/** A document key such as "offers/o_abc". */
export type DocKey = `${Kind}/${string}`;
type Doc = HubPlayer | HubOffer | HubDelivery;

/** The few things the store needs from a document database. Firestore and the tests' fake both provide them. */
export interface DocDb {
  /** Calls back with every document now and with each later change; `ready` fires once all kinds are loaded. */
  watch(onChange: (key: DocKey, data: Doc | null) => void, ready: () => void, failed: (err: unknown) => void): () => void;
  /** Reads documents fresh. */
  read(keys: DocKey[]): Promise<Map<DocKey, Doc | null>>;
  /**
   * Writes `writes` (null deletes) only if every key in `expected` still holds that JSON (null: absent).
   * Resolves false, writing nothing, when one has changed.
   */
  commit(expected: Map<DocKey, string | null>, writes: Map<DocKey, Doc | null>): Promise<boolean>;
}

/** JSON with keys in a fixed order, so two copies of the same record compare equal. */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`;
  if (v && typeof v === 'object') {
    const keys = Object.keys(v).filter((k) => (v as Record<string, unknown>)[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

function docsOf(state: HubState): Map<DocKey, Doc> {
  const m = new Map<DocKey, Doc>();
  for (const [id, p] of Object.entries(state.players)) m.set(`players/${id}`, p);
  for (const o of state.offers) m.set(`offers/${o.id}`, o);
  for (const d of state.deliveries) m.set(`deliveries/${d.id}`, d);
  return m;
}

/** The documents that differ between two states. Records the rules left untouched keep their object, so most are skipped without comparing. */
export function diffStates(prev: HubState, next: HubState): Map<DocKey, Doc | null> {
  const out = new Map<DocKey, Doc | null>();
  if (prev === next) return out;
  const a = docsOf(prev);
  const b = docsOf(next);
  for (const [k, v] of b) {
    const old = a.get(k);
    if (old !== v && (!old || stableJson(old) !== stableJson(v))) out.set(k, v);
  }
  for (const k of a.keys()) if (!b.has(k)) out.set(k, null);
  return out;
}

function validDoc(key: DocKey, d: unknown): d is Doc {
  if (!d || typeof d !== 'object') return false;
  const r = d as Record<string, unknown>;
  if (key.startsWith('players/')) return typeof r.tokenHash === 'string' && typeof r.callsign === 'string' && Array.isArray(r.bases);
  if (key.startsWith('offers/')) return typeof r.id === 'string' && typeof r.ownerId === 'string';
  return typeof r.id === 'string' && typeof r.playerId === 'string';
}

export class FirestoreHubStore implements HubBackend {
  readonly ready: Promise<void>;
  private docs = new Map<DocKey, { data: Doc; json: string }>();
  private cached: HubState | null = createHubState();
  private db: DocDb;
  private retries: number;

  constructor(db: DocDb, retries = 4) {
    this.db = db;
    this.retries = retries;
    this.ready = new Promise((resolve, reject) => {
      db.watch((key, data) => this.take(key, data), resolve, reject);
    });
  }

  private take(key: DocKey, data: Doc | null) {
    if (data && validDoc(key, data)) this.docs.set(key, { data, json: stableJson(data) });
    else this.docs.delete(key);
    this.cached = null;
  }

  get state(): HubState {
    if (this.cached) return this.cached;
    const s = createHubState();
    for (const [k, { data }] of this.docs) {
      if (k.startsWith('players/')) s.players[k.slice(8)] = data as HubPlayer;
    }
    for (const [k, { data }] of this.docs) {
      if (k.startsWith('offers/') && s.players[(data as HubOffer).ownerId]) s.offers.push(data as HubOffer);
      else if (k.startsWith('deliveries/') && s.players[(data as HubDelivery).playerId]) s.deliveries.push(data as HubDelivery);
    }
    s.offers.sort((x, y) => x.createdAt - y.createdAt);
    s.deliveries.sort((x, y) => x.createdAt - y.createdAt);
    this.cached = s;
    return s;
  }

  async update<R extends { state: HubState }>(change: HubChange<R>): Promise<R | { error: string }> {
    await this.ready;
    for (let attempt = 0; attempt < this.retries; attempt += 1) {
      const base = this.state;
      const r = change(base);
      if ('error' in r) return r;
      const writes = diffStates(base, r.state);
      if (!writes.size) return r;
      const expected = new Map<DocKey, string | null>();
      for (const k of writes.keys()) expected.set(k, this.docs.get(k)?.json ?? null);
      if (await this.db.commit(expected, writes)) {
        for (const [k, v] of writes) this.take(k, v);
        return r;
      }
      // Another server changed one of these records first: take its copy and run the change again.
      const fresh = await this.db.read([...writes.keys()]);
      for (const [k, v] of fresh) this.take(k, v);
    }
    return { error: 'The shared galaxy is busy. Try again in a moment.' };
  }
}

/** Connects to Firestore. Documents go in the collections `<prefix>players`, `<prefix>offers` and `<prefix>deliveries`. */
export async function firestoreDocDb(prefix = 'hub_'): Promise<DocDb> {
  const { Firestore } = await import('@google-cloud/firestore');
  // Without Google Cloud credentials the Firestore library rejects promises that nothing waits on,
  // which would stop the whole server. Swallow only that error so the game keeps running and the
  // shared galaxy answers "unavailable" (the probe below reports it once).
  process.on('unhandledRejection', (err) => {
    if (err instanceof Error && /default credentials/i.test(err.message)) return;
    throw err;
  });
  const fs = new Firestore({ ignoreUndefinedProperties: true });
  const ref = (key: DocKey) => {
    const i = key.indexOf('/');
    return fs.collection(prefix + key.slice(0, i)).doc(key.slice(i + 1));
  };
  class Conflict extends Error {}
  return {
    watch(onChange, ready, failed) {
      const loaded = new Set<Kind>();
      let stops: (() => void)[] = [];
      let stopped = false;
      // Check the connection and credentials first: a listener started without them can crash the server.
      fs.collection(prefix + 'players').limit(1).get().then(
        () => {
          if (!stopped) stops = listen();
        },
        (err) => {
          console.error('Shared galaxy could not reach Firestore. Check the project and its credentials:', err?.message ?? err);
          failed(err);
        },
      );
      const listen = () => KINDS.map((kind) =>
        fs.collection(prefix + kind).onSnapshot(
          (snap) => {
            for (const c of snap.docChanges()) {
              onChange(`${kind}/${c.doc.id}`, c.type === 'removed' ? null : (c.doc.data() as Doc));
            }
            if (!loaded.has(kind)) {
              loaded.add(kind);
              if (loaded.size === KINDS.length) ready();
            }
          },
          (err) => {
            console.error(`Shared galaxy lost its Firestore link (${kind}):`, err);
            failed(err);
          },
        ),
      );
      return () => {
        stopped = true;
        stops.forEach((s) => s());
      };
    },
    async read(keys) {
      const out = new Map<DocKey, Doc | null>();
      if (!keys.length) return out;
      const snaps = await fs.getAll(...keys.map(ref));
      keys.forEach((k, i) => out.set(k, snaps[i].exists ? (snaps[i].data() as Doc) : null));
      return out;
    },
    async commit(expected, writes) {
      try {
        await fs.runTransaction(async (tx) => {
          const keys = [...expected.keys()];
          const snaps = keys.length ? await tx.getAll(...keys.map(ref)) : [];
          keys.forEach((k, i) => {
            const now = snaps[i].exists ? stableJson(snaps[i].data()) : null;
            if (now !== expected.get(k)) throw new Conflict();
          });
          for (const [k, v] of writes) {
            if (v) tx.set(ref(k), v);
            else tx.delete(ref(k));
          }
        });
        return true;
      } catch (err) {
        if (err instanceof Conflict) return false;
        throw err;
      }
    },
  };
}
