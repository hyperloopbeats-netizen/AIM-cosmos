import type { GalacticBaseRecord, GalacticLinkEdge } from './galacticMap';

/**
 * One set of warp rules for every jump: the Atlas estimate, system jumps and
 * warps to a base all use jumpFuel and planRoute, so the cost the player sees
 * is the cost they pay.
 */

/** Even a hop inside the same system burns some fuel. */
export const MIN_JUMP_FUEL = 2;

export interface WarpDrive {
  /** Upgrade level of the warp drive. */
  tier: number;
  /** Matrix warp efficiency bonus (0 = none). */
  efficiency: number;
  /** Maximum distance of one unaided jump, in star-system pixels. */
  range: number;
}

export interface WarpPoint {
  x: number;
  y: number;
  /** Set when this point is one of the player's bases. */
  baseId?: string;
}

export interface WarpHop {
  from: WarpPoint;
  to: WarpPoint;
  distance: number;
  fuel: number;
  /** How the hop is made. A gate link ignores the range limit. */
  via: 'jump' | 'warp_gate' | 'nexus' | 'subspace';
  discount: number;
}

export interface WarpRoute {
  hops: WarpHop[];
  fuel: number;
  distance: number;
}

export function systemDistance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * Fuel for one hop. Matches wasmKernel.calcWarpFuel (dist * 1.35 / (1 + tier * 0.11 + efficiency)),
 * which the Atlas used to estimate without the tier term, then applies a discount.
 */
export function jumpFuel(distance: number, drive: Pick<WarpDrive, 'tier' | 'efficiency'>, discount = 0): number {
  const raw = (Math.max(0, distance) * 1.35) / (1 + Math.max(0, drive.tier) * 0.11 + Math.max(0, drive.efficiency));
  const d = Math.min(0.85, Math.max(0, discount));
  return Number(Math.max(MIN_JUMP_FUEL, raw * (1 - d)).toFixed(1));
}

/** True when this system holds one of the player's bases with a warp gate or colony nexus. */
export function systemHasGate(x: number, y: number, bases: GalacticBaseRecord[]): boolean {
  return bases.some((b) => b.systemX === x && b.systemY === y && (b.hasWarpGate || b.hasColonyNexus));
}

function linkBetween(edges: GalacticLinkEdge[], a: string, b: string): GalacticLinkEdge | undefined {
  return edges.find((e) => (e.fromId === a && e.toId === b) || (e.fromId === b && e.toId === a));
}

/**
 * Cost of one direct hop. Linked bases use their link's discount and ignore
 * range. A plain jump from a system with a gate gets the network discount.
 * Returns null when the hop is out of range.
 */
export function directHop(
  from: WarpPoint,
  to: WarpPoint,
  drive: WarpDrive,
  bases: GalacticBaseRecord[],
  edges: GalacticLinkEdge[],
  networkDiscount: number,
): WarpHop | null {
  const distance = systemDistance(from.x, from.y, to.x, to.y);
  if (from.baseId && to.baseId) {
    const link = linkBetween(edges, from.baseId, to.baseId);
    if (link) {
      return { from, to, distance, via: link.kind, discount: link.fuelDiscount, fuel: jumpFuel(distance, drive, link.fuelDiscount) };
    }
  }
  if (distance > drive.range) return null;
  const discount = systemHasGate(from.x, from.y, bases) ? networkDiscount : 0;
  return { from, to, distance, via: 'jump', discount, fuel: jumpFuel(distance, drive, discount) };
}

/**
 * Cheapest route (by fuel) from `from` to `to`, hopping through the player's
 * bases where that helps. Returns null when no chain of hops reaches it.
 */
export function planRoute(
  from: WarpPoint,
  to: WarpPoint,
  drive: WarpDrive,
  bases: GalacticBaseRecord[],
  edges: GalacticLinkEdge[],
  networkDiscount: number,
): WarpRoute | null {
  const nodes: WarpPoint[] = [from, to];
  for (const b of bases) nodes.push({ x: b.systemX, y: b.systemY, baseId: b.id });
  const n = nodes.length;
  const dist = new Array<number>(n).fill(Infinity);
  const prev = new Array<{ node: number; hop: WarpHop } | null>(n).fill(null);
  const done = new Array<boolean>(n).fill(false);
  dist[0] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u === -1 || dist[i] < dist[u])) u = i;
    if (u === -1 || u === 1) break;
    done[u] = true;
    for (let v = 0; v < n; v++) {
      if (v === u || done[v] || v === 0) continue;
      const hop = directHop(nodes[u], nodes[v], drive, bases, edges, networkDiscount);
      if (!hop) continue;
      const alt = dist[u] + hop.fuel;
      // Ties prefer fewer hops.
      if (alt < dist[v] - 1e-9) {
        dist[v] = alt;
        prev[v] = { node: u, hop };
      }
    }
  }
  if (dist[1] === Infinity) return null;
  const hops: WarpHop[] = [];
  for (let at = 1; prev[at]; at = prev[at]!.node) hops.unshift(prev[at]!.hop);
  return {
    hops,
    fuel: Number(hops.reduce((s, h) => s + h.fuel, 0).toFixed(1)),
    distance: Number(hops.reduce((s, h) => s + h.distance, 0).toFixed(1)),
  };
}

/** The base the player is standing at, if any: same system, sun and planet. */
export function currentBase(
  bases: GalacticBaseRecord[],
  at: { systemX: number; systemY: number; sunIndex: number; planetIndex: number },
): GalacticBaseRecord | undefined {
  return bases.find(
    (b) => b.systemX === at.systemX && b.systemY === at.systemY && b.sunIndex === at.sunIndex && b.planetIndex === at.planetIndex,
  );
}

export function describeRoute(route: WarpRoute): string {
  if (route.hops.length <= 1) return `${route.fuel} fuel`;
  return `${route.fuel} fuel over ${route.hops.length} hops`;
}
