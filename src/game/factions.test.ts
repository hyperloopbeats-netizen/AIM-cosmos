import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FACTIONS,
  HOME_RADIUS,
  applyStanding,
  attitudeOf,
  contractFor,
  createFactionState,
  envoyFallback,
  nextContract,
  progressContract,
  sanitizeFactionState,
  territoryOf,
  tradeTerms,
} from './factions';
import { quoteMarket, sell, type MarketContext } from './market';
import { sanitizeEnvoyContext, validateEnvoy, envoyCacheKey } from '../server/envoy';

test('home space is unclaimed, and every faction holds territory somewhere', () => {
  for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) {
    if (Math.hypot(x, y) < HOME_RADIUS) assert.equal(territoryOf(x, y), null);
  }
  const seen = new Set<string>();
  let unclaimed = 0;
  for (let x = -150; x <= 150; x += 3) for (let y = -150; y <= 150; y += 3) {
    const f = territoryOf(x, y);
    if (f) seen.add(f);
    else unclaimed++;
  }
  assert.equal(seen.size, FACTIONS.length);
  assert.ok(unclaimed > 0);
  assert.equal(territoryOf(40, -70), territoryOf(40, -70));
});

test('standing moves only in a faction space, by its reactions, within limits', () => {
  let s = createFactionState();
  assert.equal(applyStanding(s, null, 'kill'), s);
  s = applyStanding(s, 'mycel', 'kill', 5);
  assert.equal(s.standing.mycel, -10);
  s = applyStanding(s, 'mycel', 'tame', 10);
  assert.equal(s.standing.mycel, 20);
  assert.equal(applyStanding(s, 'rustborn', 'loot', 500).standing.rustborn, 100);
  assert.equal(attitudeOf(-40), 'hostile');
  assert.equal(attitudeOf(0), 'neutral');
  assert.equal(attitudeOf(60), 'allied');
});

test('trade terms favour what a faction wants and refuse the hostile', () => {
  const want = tradeTerms('vael', 0, 'biopolymer');
  const plain = tradeTerms('vael', 0, 'ferrite');
  assert.ok(want.sellMult > plain.sellMult);
  assert.ok(tradeTerms('vael', 0, 'xenocrystal').buyMult < 1, 'what they offer is cheap to buy');
  assert.ok(tradeTerms('vael', 70, 'ferrite').sellMult > plain.sellMult, 'allies get better prices');
  assert.equal(tradeTerms('vael', -50, 'ferrite').refused, true);
  assert.deepEqual(tradeTerms(null, -99, 'ferrite'), { refused: false, sellMult: 1, buyMult: 1 });
});

test('the market applies faction terms', () => {
  const ctx: MarketContext = { systemX: 50, systemY: 50, sunIndex: 0, planets: [{ primaryResource: 'ferrite', secondaryResource: 'silicate' }] };
  const T = 1_800_000_000_000;
  const terms = (id: Parameters<typeof tradeTerms>[2]) => tradeTerms('rustborn', 0, id);
  const plain = quoteMarket(ctx, {}, T).find((q) => q.id === 'helium3')!;
  const withTerms = quoteMarket(ctx, {}, T, terms).find((q) => q.id === 'helium3')!;
  assert.ok(withTerms.sell > plain.sell);
  const hostile = (id: Parameters<typeof tradeTerms>[2]) => tradeTerms('rustborn', -80, id);
  assert.equal(sell(ctx, {}, 'ferrite', 5, 5, T, hostile).reason, 'refused');
  assert.ok(quoteMarket(ctx, {}, T, hostile).every((q) => q.refused));
});

test('contracts count wanted sales in faction space, then pay and move on', () => {
  let s = createFactionState();
  const c0 = contractFor(s, 'helion')!;
  assert.deepEqual(c0, nextContract('helion', 0));
  let r = progressContract(s, 'helion', c0.resourceId, c0.target - 1);
  assert.equal(r.completed, null);
  r = progressContract(r.state, 'helion', 'ferrite', 50);
  assert.equal(r.completed, null, 'other goods do not count');
  r = progressContract(r.state, 'helion', c0.resourceId, 5);
  assert.ok(r.completed);
  assert.equal(r.state.standing.helion, 10);
  assert.equal(r.state.contractsDone.helion, 1);
  assert.notDeepEqual(contractFor(r.state, 'helion'), c0);
  s = applyStanding(s, 'mycel', 'kill', 30);
  assert.equal(contractFor(s, 'mycel'), null, 'no contract while hostile');
});

test('faction state survives a save round trip, and junk is dropped', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  let s = applyStanding(createFactionState(), 'archive', 'scan', 4);
  s = progressContract(s, 'archive', 'voidshard', 3).state;
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), factions: s }))).factions, s);
  const junk = sanitizeFactionState({ standing: { vael: 900, nope: 3 }, contracts: { vael: { resourceId: 'x' } }, contractsDone: { vael: -1 } });
  assert.equal(junk.standing.vael, 100);
  assert.deepEqual(junk.contracts, {});
  assert.deepEqual(junk.contractsDone, {});
});

test('envoys answer in character without AI, and their answers are checked', () => {
  for (const f of FACTIONS) {
    for (const st of [-80, 0, 80]) {
      const a = envoyFallback(f.id, st);
      assert.ok(a.greeting.includes(f.name) && a.request && a.tip);
    }
  }
  assert.ok(envoyFallback('rustborn', -80).greeting.includes('will not trade'));
  const ctx = sanitizeEnvoyContext({ factionId: 'bogus', standing: 9999, systemName: 'x'.repeat(200) });
  assert.equal(ctx.factionId, FACTIONS[0].id);
  assert.equal(ctx.standing, 100);
  assert.ok(ctx.systemName.length <= 60);
  assert.equal(validateEnvoy({ greeting: 'hi' }), null);
  assert.deepEqual(validateEnvoy({ greeting: ' Hi ', request: 'Bring ore', tip: 'Be kind' }), { greeting: 'Hi', request: 'Bring ore', tip: 'Be kind' });
  assert.equal(envoyCacheKey(ctx, 'Hello'), envoyCacheKey({ ...ctx, standing: 90 }, 'hello'));
});
