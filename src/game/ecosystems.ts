/**
 * Living ecosystems (roadmap item 18, W4).
 *
 * Each planet's wildlife falls into three guilds that form a food web:
 * grazers (the small creatures) eat plants, predators (medium) eat grazers, and
 * apex hunters (large) eat predators. Each guild's population is kept as a
 * share of what the planet can carry, where 1 is normal. Populations drift
 * toward a balance set by their food and by who hunts them, so the web reacts
 * to the player. Hunt the apex hunters out and predators boom while grazers
 * crash; leave a world alone and it recovers. Grazers migrate with the
 * seasons, so they thin out in winter and return in spring. The share sets how
 * many creatures of each size spawn when you land.
 */
import type { CreatureTier } from './combat';
import type { Season } from './climate';

export type Guild = 'grazer' | 'predator' | 'apex';

export const GUILD_OF_TIER: Record<CreatureTier, Guild> = { small: 'grazer', medium: 'predator', large: 'apex' };

export interface PlanetEcology {
  grazer: number;
  predator: number;
  apex: number;
  /** When this was last stepped, in ms since the epoch. */
  t: number;
}

export type EcologyState = Record<string, PlanetEcology>;

/** Creatures of each guild that spawn on a planet at normal population. */
export const BASE_SPAWNS: Record<Guild, number> = { grazer: 10, predator: 6, apex: 2 };

/** Minutes of real time for each guild to close most of the gap to its balance. */
const RECOVERY_MIN: Record<Guild, number> = { grazer: 12, predator: 25, apex: 50 };

/** Share of the population one kill removes. */
const KILL_SHARE: Record<Guild, number> = { grazer: 0.06, predator: 0.12, apex: 0.3 };

/** Most real time stepped at once, so a long absence settles without overshooting. */
const MAX_STEP_MS = 8 * 60 * 60 * 1000;
const MAX_TRACKED = 300;

export function createEcology(now: number): PlanetEcology {
  return { grazer: 1, predator: 1, apex: 1, t: now };
}

/** How much grazing land there is in each season. Grazers migrate away in winter. */
export function seasonalCapacity(season: Season | undefined): number {
  switch (season) {
    case 'winter': return 0.6;
    case 'autumn': return 0.85;
    case 'spring': return 1.1;
    case 'summer': return 1.2;
    default: return 1;
  }
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Where each guild is heading, given the others. At normal capacity the balance is 1, 1, 1. */
export function balance(e: Pick<PlanetEcology, 'grazer' | 'predator' | 'apex'>, capacity = 1): Record<Guild, number> {
  return {
    grazer: clamp(capacity * (1.25 - 0.25 * e.predator), 0.05, 1.6),
    // Predators follow their food, held down by apex hunters.
    predator: clamp(e.grazer * (1.2 - 0.2 * e.apex), 0.02, 1.6),
    apex: clamp(e.predator, 0.02, 1.4),
  };
}

/** Steps a planet's populations forward to `now`, a minute at a time. */
export function stepEcology(e: PlanetEcology, now: number, season?: Season): PlanetEcology {
  const dtMs = clamp(now - e.t, 0, MAX_STEP_MS);
  if (dtMs < 1000) return e;
  const cap = seasonalCapacity(season);
  let { grazer, predator, apex } = e;
  const steps = Math.ceil(dtMs / 60000);
  const stepMin = dtMs / 60000 / steps;
  for (let i = 0; i < steps; i++) {
    const b = balance({ grazer, predator, apex }, cap);
    const k = (g: Guild) => 1 - Math.exp(-stepMin / RECOVERY_MIN[g]);
    grazer += (b.grazer - grazer) * k('grazer');
    predator += (b.predator - predator) * k('predator');
    apex += (b.apex - apex) * k('apex');
  }
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return { grazer: r(grazer), predator: r(predator), apex: r(apex), t: now };
}

/** The ecology of a planet now, stepped from its saved state or fresh. */
export function ecologyFor(state: EcologyState, planetId: string, now: number, season?: Season): PlanetEcology {
  const e = state[planetId];
  return e ? stepEcology(e, now, season) : createEcology(now);
}

/** A hunt or a taming takes a creature out of the wild. Taming takes half as much. */
export function recordHunt(
  state: EcologyState,
  planetId: string,
  tier: CreatureTier,
  now: number,
  season?: Season,
  kind: 'kill' | 'tame' = 'kill'
): EcologyState {
  const e = ecologyFor(state, planetId, now, season);
  const g = GUILD_OF_TIER[tier];
  const share = KILL_SHARE[g] * (kind === 'tame' ? 0.5 : 1);
  const next = { ...state, [planetId]: { ...e, [g]: Math.round(clamp(e[g] - share, 0.02, 1.6) * 1000) / 1000 } };
  return prune(next);
}

function prune(state: EcologyState): EcologyState {
  const keys = Object.keys(state);
  if (keys.length <= MAX_TRACKED) return state;
  const keep = keys.sort((a, b) => state[b].t - state[a].t).slice(0, MAX_TRACKED);
  return Object.fromEntries(keep.map((k) => [k, state[k]]));
}

/** How many creatures of each size spawn, from the populations. */
export function spawnCounts(e: Pick<PlanetEcology, 'grazer' | 'predator' | 'apex'>): { small: number; medium: number; large: number } {
  const n = (g: Guild) => Math.max(0, Math.round(BASE_SPAWNS[g] * clamp(e[g], 0, 1.5)));
  return { small: n('grazer'), medium: n('predator'), large: e.apex < 0.2 ? 0 : Math.max(1, n('apex')) };
}

export type PopulationLevel = 'scarce' | 'thin' | 'healthy' | 'booming';

export function levelOf(share: number): PopulationLevel {
  if (share < 0.35) return 'scarce';
  if (share < 0.8) return 'thin';
  if (share <= 1.2) return 'healthy';
  return 'booming';
}

/** One line on a planet's food web, for the codex. */
export function describeEcology(e: Pick<PlanetEcology, 'grazer' | 'predator' | 'apex'>): string {
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  return `Grazers ${pct(e.grazer)} (${levelOf(e.grazer)}) · Predators ${pct(e.predator)} (${levelOf(e.predator)}) · Apex ${pct(e.apex)} (${levelOf(e.apex)})`;
}

export function sanitizeEcology(raw: unknown): EcologyState {
  if (!raw || typeof raw !== 'object') return {};
  const out: EcologyState = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const e = v as Partial<PlanetEcology> | null;
    if (!e || typeof e !== 'object') continue;
    const vals = [e.grazer, e.predator, e.apex, e.t];
    if (!vals.every((x) => typeof x === 'number' && Number.isFinite(x))) continue;
    out[k.slice(0, 100)] = {
      grazer: clamp(e.grazer as number, 0.02, 1.6),
      predator: clamp(e.predator as number, 0.02, 1.6),
      apex: clamp(e.apex as number, 0.02, 1.4),
      t: e.t as number,
    };
  }
  return prune(out);
}
