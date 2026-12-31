import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptOffer, authPlayer, postOffer, registerPlayer, takeDeliveries, type HubState } from './galaxyHub.ts';
import { FirestoreHubStore, diffStates, stableJson, type DocDb, type DocKey } from './hubFirestore.ts';

const T = 1_800_000_000_000;

/** An in-memory document database shared by several "servers". Change notices can be held back to mimic a slow listener. */
class FakeDb {
  docs = new Map<DocKey, unknown>();
  watchers: ((k: DocKey, d: never) => void)[] = [];
  held: (() => void)[] = [];
  hold = false;
  commits = 0;
  conflicts = 0;
  client(): DocDb {
    return {
      watch: (onChange, ready) => {
        this.watchers.push(onChange as never);
        for (const [k, v] of this.docs) onChange(k, structuredClone(v) as never);
        queueMicrotask(ready);
        return () => {};
      },
      read: async (keys) => new Map(keys.map((k) => [k, this.docs.has(k) ? (structuredClone(this.docs.get(k)) as never) : null])),
      commit: async (expected, writes) => {
        for (const [k, json] of expected) {
          const now = this.docs.has(k) ? stableJson(this.docs.get(k)) : null;
          if (now !== json) {
            this.conflicts += 1;
            return false;
          }
        }
        this.commits += 1;
        for (const [k, v] of writes) {
          if (v) this.docs.set(k, structuredClone(v));
          else this.docs.delete(k);
          const send = () => this.watchers.forEach((w) => w(k, (v ? structuredClone(v) : null) as never));
          if (this.hold) this.held.push(send);
          else send();
        }
        return true;
      },
    };
  }
  release() {
    this.held.splice(0).forEach((f) => f());
  }
}

const ok = <R,>(r: R | { error: string }): R => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as R;
};

async function setup() {
  const db = new FakeDb();
  const a = new FirestoreHubStore(db.client());
  const b = new FirestoreHubStore(db.client());
  await Promise.all([a.ready, b.ready]);
  const seller = ok(await a.update((s) => registerPlayer(s, T)));
  const buyer = ok(await b.update((s) => registerPlayer(s, T)));
  return { db, a, b, seller, buyer };
}

test('stable JSON ignores key order and missing values', () => {
  assert.equal(stableJson({ b: 1, a: [{ y: 2, x: undefined, z: 'q' }] }), stableJson({ a: [{ z: 'q', y: 2 }], b: 1 }));
  assert.notEqual(stableJson({ a: 1 }), stableJson({ a: 2 }));
});

test('only the records a change touched are written', () => {
  const s1 = ok(registerPlayer({ players: {}, offers: [], deliveries: [] }, T));
  const s2 = ok(registerPlayer(s1.state, T));
  const d = diffStates(s1.state, s2.state);
  assert.deepEqual([...d.keys()], [`players/${s2.player.id}`]);
  const gone: HubState = { ...s2.state, players: { [s1.player.id]: s1.player } };
  assert.deepEqual([...diffStates(s2.state, gone).entries()], [[`players/${s2.player.id}`, null]]);
});

test('two servers share one galaxy', async () => {
  const { a, b, seller, buyer } = await setup();
  assert.equal(Object.keys(a.state.players).length, 2);
  assert.equal(authPlayer(a.state, buyer.token)?.id, buyer.player.id, 'a player who joined on B can sign in on A');
  assert.equal(authPlayer(b.state, seller.token)?.id, seller.player.id);
});

test('a new server starts from what is already stored', async () => {
  const { db, seller } = await setup();
  const c = new FirestoreHubStore(db.client());
  await c.ready;
  assert.equal(authPlayer(c.state, seller.token)?.id, seller.player.id);
});

test('an offer taken on two servers at once goes to only one buyer', async () => {
  const { db, a, b, seller, buyer } = await setup();
  const third = ok(await a.update((s) => registerPlayer(s, T)));
  const offer = ok(await a.update((s) => postOffer(s, seller.player.id, { give: { kind: 'resource', id: 'ferrite', amount: 10 }, want: { kind: 'credits', amount: 50 } }, T)));
  // Server B has not heard yet that A sold the offer.
  db.hold = true;
  ok(await a.update((s) => acceptOffer(s, third.player.id, offer.offer.id, T + 1)));
  const late = await b.update((s) => acceptOffer(s, buyer.player.id, offer.offer.id, T + 2));
  db.release();
  db.hold = false;
  assert.ok('error' in late, 'the second buyer is told the offer is gone');
  assert.ok(db.conflicts >= 1, 'B noticed the clash and re-read the offer');
  const forBuyer = ok(await b.update((s) => takeDeliveries(s, buyer.player.id)));
  assert.equal(forBuyer.deliveries.length, 0, 'nothing was delivered twice');
  const forSeller = ok(await a.update((s) => takeDeliveries(s, seller.player.id)));
  assert.equal(forSeller.deliveries.length, 1, 'the seller is paid once');
});

test('malformed documents are skipped', async () => {
  const db = new FakeDb();
  db.docs.set('players/x' as DocKey, { callsign: 1 });
  db.docs.set('offers/o' as DocKey, { id: 'o', ownerId: 'nobody' });
  const s = new FirestoreHubStore(db.client());
  await s.ready;
  assert.deepEqual(s.state, { players: {}, offers: [], deliveries: [] });
});

test('a change that keeps clashing gives up with a message', async () => {
  const db = new FakeDb();
  const client = db.client();
  const s = new FirestoreHubStore({ ...client, commit: async () => false }, 3);
  await s.ready;
  const r = await s.update((st) => registerPlayer(st, T));
  assert.ok('error' in r);
});
