import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HUB_LIMITS,
  RateLimiter,
  acceptOffer,
  authPlayer,
  board,
  cancelOffer,
  createHubState,
  expireOffers,
  loadHubState,
  mapNear,
  postOffer,
  registerPlayer,
  takeDeliveries,
  updateBases,
  type HubState,
} from './galaxyHub.ts';

const T = 1_800_000_000_000;
function two() {
  const a = registerPlayer(createHubState(), T);
  if ('error' in a) throw new Error(a.error);
  const b = registerPlayer(a.state, T);
  if ('error' in b) throw new Error(b.error);
  return { state: b.state, a: a.player, aTok: a.token, b: b.player, bTok: b.token };
}
const ok = <R,>(r: R | { error: string }): R => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as R;
};

test('players register with a callsign and sign in with their token only', () => {
  const { state, a, aTok } = two();
  assert.match(a.callsign, /^\w+ \w+ \d{3}$/);
  assert.equal(authPlayer(state, aTok)?.id, a.id);
  assert.equal(authPlayer(state, 'x'.repeat(30)), null);
  assert.ok(!JSON.stringify(state).includes(aTok), 'the token itself is never stored');
});

test('shared bases are checked and show up for other players, nearest first', () => {
  let { state, a, b } = two();
  state = ok(updateBases(state, a.id, [
    { systemX: 10, systemY: 0, name: '<b>Haven</b>', planetName: 'Terra', structureCount: 9 },
    { systemX: 'x', systemY: 0 },
    { systemX: 400, systemY: 0, name: 'Far' },
  ], T)).state;
  assert.equal(state.players[a.id].bases.length, 2);
  assert.equal(state.players[a.id].bases[0].name, 'b Haven /b');
  const near = mapNear(state, b.id, 0, 0, 100);
  assert.equal(near.length, 1);
  assert.equal(near[0].callsign, a.callsign);
  assert.equal(mapNear(state, a.id, 0, 0, 1000).length, 0, 'you do not see your own bases');
});

test('offers need one resource and one credits side, within limits', () => {
  const { state, a } = two();
  assert.ok('error' in postOffer(state, a.id, { give: { kind: 'credits', amount: 5 }, want: { kind: 'credits', amount: 5 } }, T));
  assert.ok('error' in postOffer(state, a.id, { give: { kind: 'resource', id: 'gold', amount: 5 }, want: { kind: 'credits', amount: 5 } }, T));
  assert.ok('error' in postOffer(state, a.id, { give: { kind: 'resource', id: 'ferrite', amount: 0 }, want: { kind: 'credits', amount: 5 } }, T));
  const big = ok(postOffer(state, a.id, { give: { kind: 'resource', id: 'ferrite', amount: 9999 }, want: { kind: 'credits', amount: 5 } }, T));
  assert.equal(big.offer.give.amount, HUB_LIMITS.maxResourceAmount);
  let s: HubState = state;
  for (let i = 0; i < HUB_LIMITS.maxOpenOffersPerPlayer; i++) {
    s = ok(postOffer(s, a.id, { give: { kind: 'resource', id: 'ferrite', amount: 1 }, want: { kind: 'credits', amount: 5 } }, T)).state;
  }
  assert.ok('error' in postOffer(s, a.id, { give: { kind: 'resource', id: 'ferrite', amount: 1 }, want: { kind: 'credits', amount: 5 } }, T));
});

test('an offer is taken once, never by its owner, and the owner is paid by delivery', () => {
  let { state, a, b } = two();
  const posted = ok(postOffer(state, a.id, { give: { kind: 'resource', id: 'helium3', amount: 20 }, want: { kind: 'credits', amount: 300 }, note: 'fresh' }, T));
  state = posted.state;
  assert.equal(board(state, b.id, T).length, 1);
  assert.ok('error' in acceptOffer(state, a.id, posted.offer.id, T));
  const took = ok(acceptOffer(state, b.id, posted.offer.id, T));
  assert.deepEqual(took.receive, { kind: 'resource', id: 'helium3', amount: 20 });
  assert.deepEqual(took.pay, { kind: 'credits', amount: 300 });
  assert.ok('error' in acceptOffer(took.state, b.id, posted.offer.id, T), 'taken once');
  const got = takeDeliveries(took.state, a.id);
  assert.equal(got.deliveries.length, 1);
  assert.deepEqual(got.deliveries[0].item, { kind: 'credits', amount: 300 });
  assert.equal(takeDeliveries(got.state, a.id).deliveries.length, 0, 'collected once');
});

test('cancelled and expired offers return what they held', () => {
  let { state, a, b } = two();
  const p1 = ok(postOffer(state, a.id, { give: { kind: 'credits', amount: 100 }, want: { kind: 'resource', id: 'ferrite', amount: 40 } }, T));
  state = p1.state;
  assert.ok('error' in cancelOffer(state, b.id, p1.offer.id, T), 'only the owner can cancel');
  state = ok(cancelOffer(state, a.id, p1.offer.id, T)).state;
  const p2 = ok(postOffer(state, a.id, { give: { kind: 'resource', id: 'silicate', amount: 7 }, want: { kind: 'credits', amount: 50 } }, T));
  state = expireOffers(p2.state, T + HUB_LIMITS.offerLifetimeMs + 1);
  assert.equal(board(state, b.id, T + HUB_LIMITS.offerLifetimeMs + 1).length, 0);
  const back = takeDeliveries(state, a.id).deliveries.map((d) => d.item);
  assert.deepEqual(back, [{ kind: 'credits', amount: 100 }, { kind: 'resource', id: 'silicate', amount: 7 }]);
});

test('the stored hub file loads back, and junk is dropped', () => {
  const { state } = two();
  assert.deepEqual(loadHubState(JSON.parse(JSON.stringify(state))), state);
  assert.deepEqual(loadHubState({ players: { x: { callsign: 1 } }, offers: [{ id: 'o', ownerId: 'nobody' }] }), createHubState());
});

test('the rate limiter allows a set number of calls per window', () => {
  const r = new RateLimiter(2, 1000);
  assert.ok(r.allow('ip', 0) && r.allow('ip', 10));
  assert.ok(!r.allow('ip', 20));
  assert.ok(r.allow('ip', 1100));
  assert.ok(r.allow('other', 20));
});

test('a player who leaves takes their bases, offers and deliveries with them', async () => {
  const { removePlayer } = await import('./galaxyHub.ts');
  let { state, a, b } = two();
  state = ok(updateBases(state, a.id, [{ systemX: 1, systemY: 1 }], T)).state;
  state = ok(postOffer(state, a.id, { give: { kind: 'credits', amount: 5 }, want: { kind: 'resource', id: 'ferrite', amount: 1 } }, T)).state;
  state = removePlayer(state, a.id);
  assert.equal(state.players[a.id], undefined);
  assert.equal(board(state, b.id, T).length, 0);
  assert.equal(mapNear(state, b.id, 0, 0, 100).length, 0);
});
