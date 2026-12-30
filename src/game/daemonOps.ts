// Daemons you manage (roadmap item 20): a ship power budget, levels earned by running,
// and posts at colonies and mining rigs where a daemon works for that site instead of the ship.
import type { DaemonSquad, DaemonState, UpgradeId } from './types';

export interface DaemonPost {
  kind: 'colony' | 'rig';
  /** Base id for a colony, mining op id for a rig. */
  id: string;
}

export interface DaemonOpsState {
  /** Daemons away from the ship, by daemon id. Missing means on the ship. */
  posts: Record<string, DaemonPost>;
  /** Lifetime runs by daemon id, which set its level. */
  runs: Record<string, number>;
}

export const createDaemonOps = (): DaemonOpsState => ({ posts: {}, runs: {} });

/** Runs needed for each level, from level 1. */
export const LEVEL_RUNS = [0, 25, 80, 200, 500] as const;
export const MAX_LEVEL = LEVEL_RUNS.length;
export const COLONY_SLOTS = 3;
export const RIG_SLOTS = 2;

export function daemonLevel(runs: number): number {
  let level = 1;
  for (let i = 1; i < LEVEL_RUNS.length; i++) if (runs >= LEVEL_RUNS[i]) level = i + 1;
  return level;
}

/** Runs still needed for the next level, or null at the top level. */
export function runsToNextLevel(runs: number): number | null {
  const level = daemonLevel(runs);
  return level >= MAX_LEVEL ? null : LEVEL_RUNS[level] - runs;
}

/** Output multiplier for a level: 1 at level 1, 2 at level 5. */
export const levelMult = (level: number) => 1 + 0.25 * (Math.max(1, Math.min(MAX_LEVEL, level)) - 1);

/** Whole units a resource daemon makes per run: 1, 2 from level 3, 3 at level 5. */
export const levelUnits = (level: number) => 1 + Math.floor((Math.max(1, level) - 1) / 2);

/** Kilowatts the ship can give its daemons. Warp drive, shielding and the bio scanner each add 2.5 per level. */
export function shipPowerCap(upgrades: Partial<Record<UpgradeId, number>>): number {
  const lv = (upgrades.warpDrive ?? 0) + (upgrades.atmosShield ?? 0) + (upgrades.bioScanner ?? 0);
  return 14 + 2.5 * lv;
}

const COLONY_SQUADS: DaemonSquad[] = ['Extraction', 'Ecology', 'Ship Home', 'Matrix', 'Navigation'];

export function canPostAt(squad: DaemonSquad, kind: DaemonPost['kind']): boolean {
  return kind === 'rig' ? squad === 'Extraction' : COLONY_SQUADS.includes(squad);
}

/** What a daemon does for a colony, by squad, in plain words for the drawer. */
export const COLONY_ROLE: Partial<Record<DaemonSquad, string>> = {
  Extraction: 'refinery work',
  Ecology: 'planter food',
  'Ship Home': 'colony air',
  Matrix: 'research XP',
  Navigation: 'trade credits',
};

/** Drops posts at sites that no longer exist, so those daemons come home. */
export function livePosts(state: DaemonOpsState, colonyIds: Iterable<string>, rigIds: Iterable<string>): Record<string, DaemonPost> {
  const colonies = new Set(colonyIds);
  const rigs = new Set(rigIds);
  const out: Record<string, DaemonPost> = {};
  for (const [id, p] of Object.entries(state.posts)) {
    if ((p.kind === 'colony' && colonies.has(p.id)) || (p.kind === 'rig' && rigs.has(p.id))) out[id] = p;
  }
  return out;
}

/** Enabled daemons on the ship that the power budget can run, first fit in daemon order. */
export function poweredShipDaemons(daemons: DaemonState[], posts: Record<string, DaemonPost>, cap: number): Set<string> {
  const on = new Set<string>();
  let used = 0;
  for (const d of daemons) {
    if (!d.enabled || posts[d.id]) continue;
    if (used + d.powerDraw > cap + 1e-9) continue;
    used += d.powerDraw;
    on.add(d.id);
  }
  return on;
}

export function shipPowerUsed(daemons: DaemonState[], powered: Set<string>): number {
  return Math.round(daemons.reduce((a, d) => a + (powered.has(d.id) ? d.powerDraw : 0), 0) * 10) / 10;
}

/**
 * Posts a daemon at a site, or brings it home with post null. Returns the same state when the
 * move isn't allowed: wrong squad for the site, the site is full, or the site isn't known.
 */
export function assignDaemon(
  state: DaemonOpsState,
  daemons: DaemonState[],
  daemonId: string,
  post: DaemonPost | null,
  sites: { colonies: string[]; rigs: string[] }
): DaemonOpsState {
  const d = daemons.find((x) => x.id === daemonId);
  if (!d) return state;
  if (!post) {
    if (!state.posts[daemonId]) return state;
    const posts = { ...state.posts };
    delete posts[daemonId];
    return { ...state, posts };
  }
  const known = post.kind === 'colony' ? sites.colonies.includes(post.id) : sites.rigs.includes(post.id);
  if (!known || !canPostAt(d.squad, post.kind)) return state;
  const cur = state.posts[daemonId];
  if (cur && cur.kind === post.kind && cur.id === post.id) return state;
  const taken = Object.entries(state.posts).filter(([id, p]) => id !== daemonId && p.kind === post.kind && p.id === post.id).length;
  if (taken >= (post.kind === 'colony' ? COLONY_SLOTS : RIG_SLOTS)) return state;
  return { ...state, posts: { ...state.posts, [daemonId]: { kind: post.kind, id: post.id } } };
}

/** Rig output multiplier from Extraction daemons posted there: +15% each at level 1, +30% at level 5. */
export function rigDaemonMult(daemons: DaemonState[], posts: Record<string, DaemonPost>, opId: string): number {
  let m = 1;
  for (const d of daemons) {
    const p = posts[d.id];
    if (p?.kind === 'rig' && p.id === opId && d.squad === 'Extraction') m += 0.15 * levelMult(daemonLevel(d.runs));
  }
  return m;
}

export interface ColonyBoost {
  /** Added to planter food, as a fraction. */
  food: number;
  /** Added to the colony's air, as a fraction. */
  oxygen: number;
  /** Added to refinery work, as a fraction. */
  refining: number;
  researchPerHour: number;
  creditsPerHour: number;
}

export function colonyBoosts(daemons: DaemonState[], posts: Record<string, DaemonPost>): Record<string, ColonyBoost> {
  const out: Record<string, ColonyBoost> = {};
  for (const d of daemons) {
    const p = posts[d.id];
    if (p?.kind !== 'colony') continue;
    const b = (out[p.id] ??= { food: 0, oxygen: 0, refining: 0, researchPerHour: 0, creditsPerHour: 0 });
    const m = levelMult(daemonLevel(d.runs));
    if (d.squad === 'Extraction') b.refining += 0.2 * m;
    else if (d.squad === 'Ecology') b.food += 0.15 * m;
    else if (d.squad === 'Ship Home') b.oxygen += 0.15 * m;
    else if (d.squad === 'Matrix') b.researchPerHour += 6 * m;
    else if (d.squad === 'Navigation') b.creditsPerHour += 10 * m;
  }
  return out;
}

export interface ShipPassives {
  /** Multiplies launch, landing and in-system flight fuel. */
  flightFuelMult: number;
  /** Multiplies the night chill on a planet's surface. */
  nightDrainMult: number;
  cargoBonus: number;
}

/** Steady effects from powered ship daemons that don't wait for a run. */
export function shipPassives(daemons: DaemonState[], powered: Set<string>): ShipPassives {
  const lvl = (id: string) => {
    const d = daemons.find((x) => x.id === id);
    return d && powered.has(id) ? daemonLevel(d.runs) : 0;
  };
  const drift = lvl('d09');
  const thermal = lvl('d16');
  const sorter = lvl('d29');
  return {
    flightFuelMult: drift ? 1 - 0.05 * levelMult(drift) : 1,
    nightDrainMult: thermal ? Math.max(0.4, 1 - 0.3 * levelMult(thermal)) : 1,
    cargoBonus: sorter * 4,
  };
}

export function sanitizeDaemonOps(raw: unknown): DaemonOpsState {
  const out = createDaemonOps();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<DaemonOpsState>;
  if (r.posts && typeof r.posts === 'object') {
    for (const [k, v] of Object.entries(r.posts).slice(0, 100)) {
      const p = v as Partial<DaemonPost> | null;
      if (p && (p.kind === 'colony' || p.kind === 'rig') && typeof p.id === 'string' && p.id.length < 100) out.posts[k] = { kind: p.kind, id: p.id };
    }
  }
  if (r.runs && typeof r.runs === 'object') {
    for (const [k, v] of Object.entries(r.runs).slice(0, 100)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) out.runs[k] = Math.min(1e7, Math.floor(v));
    }
  }
  return out;
}
