/**
 * Interplanetary market (roadmap item 10, E1).
 *
 * Every star system sets its own prices from what its planets have and lack:
 * a resource that is the main ore of several local worlds is cheap here, and one
 * nobody mines here is dear. Prices also move when you trade. Selling a lot in
 * one place pushes its price down, buying pushes it up, and the push fades over
 * a few hours of real time, so hauling cargo between systems pays.
 */
import { RESOURCES, type PlanetInfo, type ResourceBag, type ResourceId } from './types';
import { hashCoords } from './universe';

/** Local trade terms, such as a faction's attitude (roadmap item 15). Leave out for none. */
export type TermsFor = (id: ResourceId) => { refused: boolean; sellMult: number; buyMult: number };
const NO_TERMS: TermsFor = () => ({ refused: false, sellMult: 1, buyMult: 1 });

/** Gap between what a terminal pays you and what it charges you, as a fraction of its mid price. */
export const MARKET_SPREAD = 0.12;
/** Units of trade that move a price by a factor of e. Bigger means a deeper market. */
export const MARKET_DEPTH = 90;
/** Time for half of a trade's push on price to fade. */
export const PRESSURE_HALF_LIFE_MS = 2 * 60 * 60 * 1000;
/** Pressure smaller than this is treated as gone, so old entries can be dropped from the save. */
const PRESSURE_EPSILON = 0.25;

export type SupplyLevel = 'abundant' | 'common' | 'scarce' | 'absent';

export interface PressureEntry {
  /** Positive after the player sold here (price down), negative after buying (price up). */
  p: number;
  /** When p was last written, in ms since the epoch. */
  t: number;
}

/** Saved market state: market key, then resource id. Only systems you traded in appear. */
export type MarketState = Record<string, Partial<Record<ResourceId, PressureEntry>>>;

export interface MarketQuote {
  id: ResourceId;
  supply: SupplyLevel;
  /** Price before trade pressure, per unit. */
  mid: number;
  /** What the terminal pays you now for one unit. */
  sell: number;
  /** What the terminal charges you now for one unit. */
  buy: number;
  /** Mid price compared with the galaxy-wide base value: 1.2 means 20% above. */
  vsBase: number;
  /** True when this terminal won't trade this resource with you. */
  refused: boolean;
}

export function marketKey(systemX: number, systemY: number, sunIndex: number): string {
  return `${systemX}:${systemY}:${sunIndex}`;
}

const BASE_VALUE = Object.fromEntries(RESOURCES.map((r) => [r.id, r.value])) as Record<ResourceId, number>;

/** How much of each resource the local worlds produce. Primary ore counts double. */
export function localSupply(planets: Pick<PlanetInfo, 'primaryResource' | 'secondaryResource'>[]): Record<ResourceId, number> {
  const out = Object.fromEntries(RESOURCES.map((r) => [r.id, 0])) as Record<ResourceId, number>;
  for (const p of planets) {
    out[p.primaryResource] += 2;
    out[p.secondaryResource] += 1;
  }
  return out;
}

export function supplyLevel(score: number): SupplyLevel {
  if (score >= 4) return 'abundant';
  if (score >= 2) return 'common';
  if (score >= 1) return 'scarce';
  return 'absent';
}

/** Multiplier on base value from local supply: 0.55 when plentiful, 1.45 when no world here has it. */
export function supplyFactor(score: number): number {
  return Math.max(0.55, Math.min(1.45, 1.45 - 0.2 * score));
}

/** A steady per-system nudge of up to 10% either way, so two similar systems still differ. */
export function localJitter(systemX: number, systemY: number, sunIndex: number, id: ResourceId): number {
  const salt = 7001 + sunIndex * 131 + RESOURCES.findIndex((r) => r.id === id) * 17;
  const u = hashCoords(systemX, systemY, salt) / 4294967296;
  return 0.9 + 0.2 * u;
}

/** Trade pressure left now, after fading since it was written. */
export function decayedPressure(entry: PressureEntry | undefined, now: number): number {
  if (!entry) return 0;
  const dt = Math.max(0, now - entry.t);
  return entry.p * Math.pow(0.5, dt / PRESSURE_HALF_LIFE_MS);
}

function pressureFactor(pressure: number): number {
  return Math.exp(-pressure / MARKET_DEPTH);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface MarketContext {
  systemX: number;
  systemY: number;
  sunIndex: number;
  planets: Pick<PlanetInfo, 'primaryResource' | 'secondaryResource'>[];
}

/** Mid price for one resource here, before trade pressure. */
export function midPrice(ctx: MarketContext, id: ResourceId, supply = localSupply(ctx.planets)): number {
  return BASE_VALUE[id] * supplyFactor(supply[id]) * localJitter(ctx.systemX, ctx.systemY, ctx.sunIndex, id);
}

/** The full board for one system, as the trade terminal shows it. */
export function quoteMarket(ctx: MarketContext, state: MarketState, now: number, terms: TermsFor = NO_TERMS): MarketQuote[] {
  const supply = localSupply(ctx.planets);
  const entries = state[marketKey(ctx.systemX, ctx.systemY, ctx.sunIndex)] ?? {};
  return RESOURCES.map((r) => {
    const mid = midPrice(ctx, r.id, supply);
    const live = mid * pressureFactor(decayedPressure(entries[r.id], now));
    const t = terms(r.id);
    return {
      id: r.id,
      supply: supplyLevel(supply[r.id]),
      mid: round2(mid),
      sell: Math.max(1, round2(live * (1 - MARKET_SPREAD) * t.sellMult)),
      buy: round2(live * (1 + MARKET_SPREAD) * t.buyMult),
      vsBase: round2(mid / r.value),
      refused: t.refused,
    };
  });
}

export interface TradeResult {
  ok: boolean;
  reason?: 'none-to-sell' | 'no-credits' | 'no-cargo-space' | 'bad-amount' | 'refused';
  units: number;
  /** Credits paid to you (sell) or by you (buy), rounded to whole credits. */
  credits: number;
  state: MarketState;
}

function writePressure(state: MarketState, key: string, id: ResourceId, p: number, now: number): MarketState {
  const sys = { ...(state[key] ?? {}) };
  if (Math.abs(p) < PRESSURE_EPSILON) delete sys[id];
  else sys[id] = { p, t: now };
  const next = { ...state };
  if (Object.keys(sys).length === 0) delete next[key];
  else next[key] = sys;
  return next;
}

/**
 * Sells units one at a time, so each unit gets the price that the units before it left.
 * Sells no more than you hold.
 */
export function sell(
  ctx: MarketContext,
  state: MarketState,
  id: ResourceId,
  units: number,
  held: number,
  now: number,
  terms: TermsFor = NO_TERMS
): TradeResult {
  const n = Math.min(Math.floor(units), Math.floor(held));
  if (!Number.isFinite(units) || units <= 0) return { ok: false, reason: 'bad-amount', units: 0, credits: 0, state };
  const t = terms(id);
  if (t.refused) return { ok: false, reason: 'refused', units: 0, credits: 0, state };
  if (n <= 0) return { ok: false, reason: 'none-to-sell', units: 0, credits: 0, state };
  const key = marketKey(ctx.systemX, ctx.systemY, ctx.sunIndex);
  const mid = midPrice(ctx, id);
  let p = decayedPressure(state[key]?.[id], now);
  let total = 0;
  for (let i = 0; i < n; i++) {
    total += Math.max(1, mid * pressureFactor(p) * (1 - MARKET_SPREAD) * t.sellMult);
    p += 1;
  }
  return { ok: true, units: n, credits: Math.round(total), state: writePressure(state, key, id, p, now) };
}

/** Buys up to `units`, stopping early when credits or cargo space run out. */
export function buy(
  ctx: MarketContext,
  state: MarketState,
  id: ResourceId,
  units: number,
  credits: number,
  cargoFree: number,
  now: number,
  terms: TermsFor = NO_TERMS
): TradeResult {
  if (!Number.isFinite(units) || units <= 0) return { ok: false, reason: 'bad-amount', units: 0, credits: 0, state };
  const t = terms(id);
  if (t.refused) return { ok: false, reason: 'refused', units: 0, credits: 0, state };
  const want = Math.min(Math.floor(units), Math.floor(cargoFree));
  if (want <= 0) return { ok: false, reason: 'no-cargo-space', units: 0, credits: 0, state };
  const key = marketKey(ctx.systemX, ctx.systemY, ctx.sunIndex);
  const mid = midPrice(ctx, id);
  let p = decayedPressure(state[key]?.[id], now);
  let total = 0;
  let n = 0;
  while (n < want) {
    const price = mid * pressureFactor(p) * (1 + MARKET_SPREAD) * t.buyMult;
    if (Math.round(total + price) > credits) break;
    total += price;
    p -= 1;
    n++;
  }
  if (n === 0) return { ok: false, reason: 'no-credits', units: 0, credits: 0, state };
  return { ok: true, units: n, credits: Math.round(total), state: writePressure(state, key, id, p, now) };
}

/** Sells every unit of every resource in cargo. Returns what was sold and the new state. */
export function sellAll(
  ctx: MarketContext,
  state: MarketState,
  cargo: ResourceBag,
  now: number,
  terms: TermsFor = NO_TERMS
): { credits: number; sold: Partial<ResourceBag>; state: MarketState } {
  let s = state;
  let credits = 0;
  const sold: Partial<ResourceBag> = {};
  for (const r of RESOURCES) {
    const held = cargo[r.id] ?? 0;
    if (held < 1) continue;
    const res = sell(ctx, s, r.id, held, held, now, terms);
    if (!res.ok) continue;
    s = res.state;
    credits += res.credits;
    sold[r.id] = res.units;
  }
  return { credits, sold, state: s };
}

/** Drops pressure that has faded to nothing, so the save stays small. */
export function pruneMarket(state: MarketState, now: number): MarketState {
  const out: MarketState = {};
  for (const [key, sys] of Object.entries(state)) {
    const kept: Partial<Record<ResourceId, PressureEntry>> = {};
    for (const [id, entry] of Object.entries(sys) as [ResourceId, PressureEntry][]) {
      const p = decayedPressure(entry, now);
      if (Math.abs(p) >= PRESSURE_EPSILON) kept[id] = { p, t: now };
    }
    if (Object.keys(kept).length) out[key] = kept;
  }
  return out;
}

/** Checks loaded market state, keeping only well-formed entries. */
export function sanitizeMarket(raw: unknown): MarketState {
  if (!raw || typeof raw !== 'object') return {};
  const ids = new Set<string>(RESOURCES.map((r) => r.id));
  const out: MarketState = {};
  for (const [key, sys] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^-?\d+:-?\d+:\d+$/.test(key) || !sys || typeof sys !== 'object') continue;
    const kept: Partial<Record<ResourceId, PressureEntry>> = {};
    for (const [id, e] of Object.entries(sys as Record<string, unknown>)) {
      const entry = e as Partial<PressureEntry> | null;
      if (!ids.has(id) || !entry || !Number.isFinite(entry.p) || !Number.isFinite(entry.t)) continue;
      kept[id as ResourceId] = { p: Math.max(-1000, Math.min(1000, entry.p as number)), t: entry.t as number };
    }
    if (Object.keys(kept).length) out[key] = kept;
  }
  return out;
}

/** The resource with the widest gap between here and the galaxy base, for a one-line tip. */
export function bestSaleHere(quotes: MarketQuote[], cargo: ResourceBag): MarketQuote | null {
  let best: MarketQuote | null = null;
  for (const q of quotes) {
    if ((cargo[q.id] ?? 0) < 1) continue;
    if (!best || q.vsBase > best.vsBase) best = q;
  }
  return best;
}
