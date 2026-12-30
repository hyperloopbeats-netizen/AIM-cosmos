/**
 * Logistics: storage at each base and freight routes (roadmap item 14, E2).
 *
 * Ore no longer jumps into your hold from anywhere. It waits at the rig until
 * you fly to that planet and collect it, or until a hauler moves it. A base in
 * the same star system as a rig sends haulers that empty the rig into the
 * base's storage. Freight routes then carry stored goods from one base to
 * another along a network link: a colony nexus link is fastest, then a warp
 * gate pair, then a subspace relay. You load and unload base storage while
 * you're on that base's planet.
 */
import type { GalacticBaseRecord, GalacticLinkEdge } from './galacticMap';
import type { OffPlanetMiningOp } from './miningOps';
import { RESOURCES, type PlacedStructure, type ResourceBag, type ResourceId } from './types';

export type StoredBag = Partial<Record<ResourceId, number>>;

export interface FreightRoute {
  id: string;
  fromBaseId: string;
  toBaseId: string;
  /** Move only this resource, or whatever the source holds most of. */
  resourceId: ResourceId | 'any';
}

export interface LogisticsState {
  /** Base id, then what that base holds. Amounts may be fractional; the panel shows whole units. */
  storage: Record<string, StoredBag>;
  routes: FreightRoute[];
}

export const BASE_STORAGE = 200;
export const SILO_STORAGE = 150;
/** Units a second that haulers move from each rig into a base in its system. */
export const RIG_HAUL_RATE = 0.6;
/** Units a second that one freight route moves, by link kind. */
export const ROUTE_RATE: Record<GalacticLinkEdge['kind'], number> = { nexus: 0.8, warp_gate: 0.5, subspace: 0.2 };
export const MAX_ROUTES = 12;

export function createLogistics(): LogisticsState {
  return { storage: {}, routes: [] };
}

export function storedTotal(bag: StoredBag | undefined): number {
  if (!bag) return 0;
  return Object.values(bag).reduce((a, v) => a + Math.max(0, v ?? 0), 0);
}

export function storageCapacity(base: Pick<GalacticBaseRecord, 'planetId'>, structures: PlacedStructure[]): number {
  const silos = structures.filter((s) => s.planetId === base.planetId && s.kind === 'cargo_silo').length;
  return BASE_STORAGE + silos * SILO_STORAGE;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function addTo(bag: StoredBag, id: ResourceId, amt: number): StoredBag {
  const next = { ...bag, [id]: round2((bag[id] ?? 0) + amt) };
  if ((next[id] ?? 0) <= 0.001) delete next[id];
  return next;
}

/** True when the ship is on the rig's planet, so you can collect by hand. */
export function canCollectRigHere(op: Pick<OffPlanetMiningOp, 'planetId'>, herePlanetId: string): boolean {
  return op.planetId === herePlanetId;
}

/** The base whose haulers serve a rig: one on the rig's planet first, else any in its system. */
export function servingBase(
  op: Pick<OffPlanetMiningOp, 'planetId' | 'systemX' | 'systemY'>,
  bases: GalacticBaseRecord[]
): GalacticBaseRecord | undefined {
  return (
    bases.find((b) => b.planetId === op.planetId) ??
    bases.find((b) => b.systemX === op.systemX && b.systemY === op.systemY)
  );
}

export interface HaulResult {
  /** Units taken from each rig, by op id. */
  taken: Record<string, number>;
  /** Base each rig's ore went to, by op id. */
  dest: Record<string, string>;
  storage: Record<string, StoredBag>;
}

/** Haulers empty rigs into the base in their system, up to that base's free storage. */
export function haulRigs(
  ops: OffPlanetMiningOp[],
  bases: GalacticBaseRecord[],
  storage: Record<string, StoredBag>,
  structures: PlacedStructure[],
  dt: number
): HaulResult {
  const taken: Record<string, number> = {};
  const dest: Record<string, string> = {};
  const next = { ...storage };
  for (const op of ops) {
    if (op.buffer <= 0) continue;
    const base = servingBase(op, bases);
    if (!base) continue;
    const free = storageCapacity(base, structures) - storedTotal(next[base.id]);
    const amt = round2(Math.min(op.buffer, RIG_HAUL_RATE * dt, Math.max(0, free)));
    if (amt <= 0) continue;
    next[base.id] = addTo(next[base.id] ?? {}, op.resourceId, amt);
    taken[op.id] = amt;
    dest[op.id] = base.id;
  }
  return { taken, dest, storage: next };
}

/** Adds hauled ore onto storage that changed since the haul was worked out, so none is lost. */
export function creditHaul(
  storage: Record<string, StoredBag>,
  haul: Pick<HaulResult, 'taken' | 'dest'>,
  ops: Pick<OffPlanetMiningOp, 'id' | 'resourceId'>[]
): Record<string, StoredBag> {
  const next = { ...storage };
  for (const [opId, amt] of Object.entries(haul.taken)) {
    const op = ops.find((o) => o.id === opId);
    const baseId = haul.dest[opId];
    if (!op || !baseId) continue;
    next[baseId] = addTo(next[baseId] ?? {}, op.resourceId, amt);
  }
  return next;
}

/** The link that joins two bases, if the network has one. */
export function linkBetween(edges: GalacticLinkEdge[], a: string, b: string): GalacticLinkEdge | undefined {
  return edges.find((e) => (e.fromId === a && e.toId === b) || (e.fromId === b && e.toId === a));
}

function pickCargo(bag: StoredBag, want: FreightRoute['resourceId']): ResourceId | null {
  if (want !== 'any') return (bag[want] ?? 0) > 0 ? want : null;
  let best: ResourceId | null = null;
  for (const r of RESOURCES) if ((bag[r.id] ?? 0) > (best ? bag[best] ?? 0 : 0)) best = r.id;
  return best;
}

/** Runs every route for dt seconds. Routes without a link, or with nothing to carry, wait. */
export function stepRoutes(
  state: LogisticsState,
  edges: GalacticLinkEdge[],
  bases: GalacticBaseRecord[],
  structures: PlacedStructure[],
  dt: number
): LogisticsState {
  let storage = state.storage;
  for (const route of state.routes) {
    const link = linkBetween(edges, route.fromBaseId, route.toBaseId);
    const to = bases.find((b) => b.id === route.toBaseId);
    if (!link || !to) continue;
    const src = storage[route.fromBaseId] ?? {};
    const id = pickCargo(src, route.resourceId);
    if (!id) continue;
    const free = storageCapacity(to, structures) - storedTotal(storage[to.id]);
    const amt = round2(Math.min(src[id] ?? 0, ROUTE_RATE[link.kind] * dt, Math.max(0, free)));
    if (amt <= 0) continue;
    storage = {
      ...storage,
      [route.fromBaseId]: addTo(src, id, -amt),
      [to.id]: addTo(storage[to.id] ?? {}, id, amt),
    };
  }
  return storage === state.storage ? state : { ...state, storage };
}

export interface TransferResult {
  ok: boolean;
  reason?: 'nothing' | 'full';
  units: number;
  state: LogisticsState;
}

/** Moves whole units from your cargo into a base's storage. */
export function deposit(
  state: LogisticsState,
  base: GalacticBaseRecord,
  structures: PlacedStructure[],
  id: ResourceId,
  units: number,
  held: number
): TransferResult {
  const free = storageCapacity(base, structures) - storedTotal(state.storage[base.id]);
  const n = Math.max(0, Math.min(Math.floor(units), Math.floor(held), Math.floor(free)));
  if (Math.floor(held) <= 0 || units <= 0) return { ok: false, reason: 'nothing', units: 0, state };
  if (n <= 0) return { ok: false, reason: 'full', units: 0, state };
  return {
    ok: true,
    units: n,
    state: { ...state, storage: { ...state.storage, [base.id]: addTo(state.storage[base.id] ?? {}, id, n) } },
  };
}

/** Moves whole units from a base's storage into your cargo. */
export function withdraw(state: LogisticsState, baseId: string, id: ResourceId, units: number, cargoFree: number): TransferResult {
  const have = Math.floor(state.storage[baseId]?.[id] ?? 0);
  if (have <= 0 || units <= 0) return { ok: false, reason: 'nothing', units: 0, state };
  const n = Math.max(0, Math.min(Math.floor(units), have, Math.floor(cargoFree)));
  if (n <= 0) return { ok: false, reason: 'full', units: 0, state };
  return {
    ok: true,
    units: n,
    state: { ...state, storage: { ...state.storage, [baseId]: addTo(state.storage[baseId] ?? {}, id, -n) } },
  };
}

export function addRoute(state: LogisticsState, fromBaseId: string, toBaseId: string, resourceId: FreightRoute['resourceId'], now: number): LogisticsState {
  if (fromBaseId === toBaseId || state.routes.length >= MAX_ROUTES) return state;
  if (state.routes.some((r) => r.fromBaseId === fromBaseId && r.toBaseId === toBaseId && r.resourceId === resourceId)) return state;
  return { ...state, routes: [...state.routes, { id: `route_${now}_${state.routes.length}`, fromBaseId, toBaseId, resourceId }] };
}

export function removeRoute(state: LogisticsState, routeId: string): LogisticsState {
  return { ...state, routes: state.routes.filter((r) => r.id !== routeId) };
}

/** Checks loaded logistics state. */
export function sanitizeLogistics(raw: unknown): LogisticsState {
  const out = createLogistics();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as { storage?: unknown; routes?: unknown };
  const ids = new Set<string>(RESOURCES.map((x) => x.id));
  if (r.storage && typeof r.storage === 'object') {
    for (const [baseId, bag] of Object.entries(r.storage as Record<string, unknown>)) {
      if (!bag || typeof bag !== 'object') continue;
      const clean: StoredBag = {};
      for (const [id, v] of Object.entries(bag as Record<string, unknown>)) {
        if (ids.has(id) && typeof v === 'number' && Number.isFinite(v) && v > 0) clean[id as ResourceId] = Math.min(1e6, v);
      }
      if (Object.keys(clean).length) out.storage[baseId.slice(0, 120)] = clean;
    }
  }
  if (Array.isArray(r.routes)) {
    for (const x of r.routes.slice(0, MAX_ROUTES)) {
      if (!x || typeof x !== 'object') continue;
      const route = x as Partial<FreightRoute>;
      if (typeof route.id !== 'string' || typeof route.fromBaseId !== 'string' || typeof route.toBaseId !== 'string') continue;
      const res = route.resourceId === 'any' || (typeof route.resourceId === 'string' && ids.has(route.resourceId)) ? route.resourceId : 'any';
      out.routes.push({ id: route.id, fromBaseId: route.fromBaseId, toBaseId: route.toBaseId, resourceId: res as FreightRoute['resourceId'] });
    }
  }
  return out;
}

/** Adds stored goods into a whole-unit bag, for showing totals. */
export function wholeUnits(bag: StoredBag | undefined): Partial<ResourceBag> {
  const out: Partial<ResourceBag> = {};
  for (const [k, v] of Object.entries(bag ?? {})) {
    const n = Math.floor(v ?? 0);
    if (n > 0) out[k as ResourceId] = n;
  }
  return out;
}

/** What changed in base storage between two snapshots, by base and resource. */
export function storageDelta(before: Record<string, StoredBag>, after: Record<string, StoredBag>): Record<string, StoredBag> {
  const out: Record<string, StoredBag> = {};
  for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const b = before[id] ?? {};
    const a = after[id] ?? {};
    const d: StoredBag = {};
    for (const r of RESOURCES) {
      const diff = round2((a[r.id] ?? 0) - (b[r.id] ?? 0));
      if (diff !== 0) d[r.id] = diff;
    }
    if (Object.keys(d).length) out[id] = d;
  }
  return out;
}

/** Applies a storage change on top of the latest state, never below zero. */
export function applyStorageDelta(state: LogisticsState, delta: Record<string, StoredBag>): LogisticsState {
  if (!Object.keys(delta).length) return state;
  const storage = { ...state.storage };
  for (const [baseId, d] of Object.entries(delta)) {
    let bag = storage[baseId] ?? {};
    for (const [id, v] of Object.entries(d) as [ResourceId, number][]) {
      bag = addTo(bag, id, Math.max(v, -(bag[id] ?? 0)));
    }
    storage[baseId] = bag;
  }
  return { ...state, storage };
}
