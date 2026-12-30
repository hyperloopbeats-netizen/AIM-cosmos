import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MARKET_SPREAD,
  PRESSURE_HALF_LIFE_MS,
  buy,
  decayedPressure,
  localSupply,
  marketKey,
  pruneMarket,
  quoteMarket,
  sanitizeMarket,
  sell,
  sellAll,
  type MarketContext,
} from './market';
import { RESOURCES, type ResourceBag } from './types';
import { getBodiesForSun } from './worldTypes';

const T0 = 1_800_000_000_000;
const ferriteWorlds: MarketContext = {
  systemX: 3,
  systemY: -2,
  sunIndex: 0,
  planets: [
    { primaryResource: 'ferrite', secondaryResource: 'silicate' },
    { primaryResource: 'ferrite', secondaryResource: 'helium3' },
  ],
};

function emptyBag(): ResourceBag {
  return Object.fromEntries(RESOURCES.map((r) => [r.id, 0])) as ResourceBag;
}

test('what local worlds mine is cheap, and what none of them mine is dear', () => {
  const q = quoteMarket(ferriteWorlds, {}, T0);
  const fe = q.find((x) => x.id === 'ferrite')!;
  const vs = q.find((x) => x.id === 'voidshard')!;
  assert.equal(fe.supply, 'abundant');
  assert.equal(vs.supply, 'absent');
  assert.ok(fe.vsBase < 0.9, `ferrite should be under base, got ${fe.vsBase}`);
  assert.ok(vs.vsBase > 1.2, `void shard should be over base, got ${vs.vsBase}`);
  for (const x of q) assert.ok(x.buy > x.sell, `${x.id} buy above sell`);
});

test('prices are the same every time for the same system', () => {
  assert.deepEqual(quoteMarket(ferriteWorlds, {}, T0), quoteMarket(ferriteWorlds, {}, T0 + 5));
  const other = quoteMarket({ ...ferriteWorlds, systemX: 4 }, {}, T0);
  assert.notDeepEqual(quoteMarket(ferriteWorlds, {}, T0), other);
});

test('selling a lot pushes the price down, and each unit gets the price left by the last', () => {
  const before = quoteMarket(ferriteWorlds, {}, T0).find((x) => x.id === 'voidshard')!;
  const r = sell(ferriteWorlds, {}, 'voidshard', 60, 60, T0);
  assert.ok(r.ok);
  assert.equal(r.units, 60);
  assert.ok(r.credits < before.sell * 60, 'bulk sale earns less than 60 times the first unit');
  const after = quoteMarket(ferriteWorlds, r.state, T0).find((x) => x.id === 'voidshard')!;
  assert.ok(after.sell < before.sell * 0.6);
});

test('buying pushes the price up', () => {
  const before = quoteMarket(ferriteWorlds, {}, T0).find((x) => x.id === 'ferrite')!;
  const r = buy(ferriteWorlds, {}, 'ferrite', 40, 100_000, 500, T0);
  assert.ok(r.ok);
  const after = quoteMarket(ferriteWorlds, r.state, T0).find((x) => x.id === 'ferrite')!;
  assert.ok(after.buy > before.buy);
});

test('trade pressure fades by half each half-life', () => {
  const r = sell(ferriteWorlds, {}, 'aetherium', 50, 50, T0);
  const entry = r.state[marketKey(3, -2, 0)]!.aetherium!;
  assert.equal(entry.p, 50);
  assert.ok(Math.abs(decayedPressure(entry, T0 + PRESSURE_HALF_LIFE_MS) - 25) < 1e-9);
  const later = quoteMarket(ferriteWorlds, r.state, T0 + PRESSURE_HALF_LIFE_MS * 20).find((x) => x.id === 'aetherium')!;
  const fresh = quoteMarket(ferriteWorlds, {}, T0).find((x) => x.id === 'aetherium')!;
  assert.ok(Math.abs(later.sell - fresh.sell) < 0.02);
  assert.deepEqual(pruneMarket(r.state, T0 + PRESSURE_HALF_LIFE_MS * 20), {});
});

test('you cannot sell what you do not hold, or buy past your credits or cargo space', () => {
  assert.equal(sell(ferriteWorlds, {}, 'ferrite', 10, 0, T0).reason, 'none-to-sell');
  assert.equal(sell(ferriteWorlds, {}, 'ferrite', 10, 4, T0).units, 4);
  assert.equal(buy(ferriteWorlds, {}, 'ferrite', 10, 1_000, 0, T0).reason, 'no-cargo-space');
  assert.equal(buy(ferriteWorlds, {}, 'voidshard', 10, 5, 50, T0).reason, 'no-credits');
  const capped = buy(ferriteWorlds, {}, 'ferrite', 1000, 60, 1000, T0);
  assert.ok(capped.ok && capped.credits <= 60 && capped.units > 0);
  assert.equal(sell(ferriteWorlds, {}, 'ferrite', -3, 10, T0).reason, 'bad-amount');
});

test('a round trip in one place loses money, so profit has to come from hauling', () => {
  const b = buy(ferriteWorlds, {}, 'helium3', 30, 100_000, 100, T0);
  const s = sell(ferriteWorlds, b.state, 'helium3', 30, 30, T0);
  assert.ok(s.credits < b.credits);
});

test('hauling from where a resource is common to where it is absent pays', () => {
  const dry: MarketContext = { systemX: -8, systemY: 11, sunIndex: 0, planets: [{ primaryResource: 'silicate', secondaryResource: 'biopolymer' }] };
  const b = buy(ferriteWorlds, {}, 'ferrite', 20, 100_000, 100, T0);
  const s = sell(dry, {}, 'ferrite', 20, 20, T0);
  assert.ok(s.credits > b.credits, `bought for ${b.credits}, sold for ${s.credits}`);
});

test('sell all empties the cargo and pays for every unit', () => {
  const cargo = { ...emptyBag(), ferrite: 10, darkmatter: 3 };
  const r = sellAll(ferriteWorlds, {}, cargo, T0);
  assert.deepEqual(r.sold, { ferrite: 10, darkmatter: 3 });
  assert.ok(r.credits > 0);
});

test('loaded market state keeps only well-formed entries', () => {
  const raw = {
    '1:2:0': { ferrite: { p: 12, t: T0 }, bogus: { p: 1, t: T0 }, silicate: { p: 'x', t: T0 } },
    'not-a-key': { ferrite: { p: 1, t: T0 } },
    '3:4:1': { voidshard: { p: 1e9, t: T0 } },
  };
  assert.deepEqual(sanitizeMarket(raw), { '1:2:0': { ferrite: { p: 12, t: T0 } }, '3:4:1': { voidshard: { p: 1000, t: T0 } } });
  assert.deepEqual(sanitizeMarket(null), {});
});

test('real generated systems give a spread of cheap and dear goods', () => {
  let cheap = 0;
  let dear = 0;
  for (let x = 0; x < 12; x++) {
    const planets = getBodiesForSun(x, 1, 0);
    if (!planets.length) continue;
    const q = quoteMarket({ systemX: x, systemY: 1, sunIndex: 0, planets }, {}, T0);
    cheap += q.filter((z) => z.vsBase < 0.9).length;
    dear += q.filter((z) => z.vsBase > 1.2).length;
    for (const z of q) assert.ok(z.sell >= 1 && z.buy > z.sell && z.sell <= z.mid * (1 - MARKET_SPREAD) + 0.01);
  }
  assert.ok(cheap > 0 && dear > 0);
});

test('market state survives a save round trip', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const r = sell(ferriteWorlds, {}, 'darkmatter', 12, 12, T0);
  const loaded = normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), marketState: r.state })));
  assert.deepEqual(loaded.marketState, r.state);
  assert.deepEqual(createDefaultSave().marketState, {});
});
