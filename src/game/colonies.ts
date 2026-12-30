/**
 * Colonies with population and production chains (roadmap item 19, E3).
 *
 * A base with a Colony Nexus becomes a settlement. Its colonists need food,
 * oxygen and power. Food comes from bio planters and from bio-polymer in the
 * base's storage; oxygen from O2 scrubbers and hab domes; power from the
 * planet's base grid. When every need is met, the colony grows up to its
 * housing; when a need goes short, morale falls and people leave. Colonists
 * staff refineries that turn raw ore in base storage into crafted goods, and
 * from 20 colonists a colony can take a specialty.
 */
import type { ColonyBoost } from './daemonOps';
import type { CraftedItemId } from './survival';
import type { GalacticBaseRecord } from './galacticMap';
import type { LogisticsState, StoredBag } from './logistics';
import type { PlacedStructure, ResourceId } from './types';
import { computeBasePower } from './baseBuilding';

export type ColonySpecialty = 'none' | 'farming' | 'refining' | 'research' | 'trade';

export interface Colony {
  population: number;
  /** 0 to 1. Falls when needs go short, recovers when they're met. */
  morale: number;
  specialty: ColonySpecialty;
  /** Finished goods waiting for you to collect at the base. */
  output: Partial<Record<CraftedItemId, number>>;
  /** Refining progress toward the next batch, by recipe. */
  progress: Partial<Record<CraftedItemId, number>>;
  t: number;
}

export type ColonyState = Record<string, Colony>;

export const FOUNDING_POPULATION = 6;
export const SPECIALTY_POPULATION = 20;
/** Biopolymer one colonist eats per hour of play. */
export const FOOD_PER_COLONIST_HOUR = 0.6;
const MAX_STEP_MIN = 8 * 60;

export interface Refinery {
  makes: CraftedItemId;
  inputs: Partial<Record<ResourceId, number>>;
  /** Colonist-minutes of work per batch. */
  work: number;
}

/** What colonists refine, cheapest first. Inputs come from base storage. */
export const REFINERIES: Refinery[] = [
  { makes: 'ration_pack', inputs: { biopolymer: 3 }, work: 30 },
  { makes: 'alloy_plate', inputs: { ferrite: 8, silicate: 6 }, work: 60 },
  { makes: 'energy_core', inputs: { helium3: 8, ferrite: 5 }, work: 80 },
  { makes: 'bio_gel', inputs: { biopolymer: 5, helium3: 2 }, work: 70 },
];

export function createColony(now: number): Colony {
  return { population: FOUNDING_POPULATION, morale: 0.8, specialty: 'none', output: {}, progress: {}, t: now };
}

export interface ColonyNeeds {
  housing: number;
  /** Most colonists the planters, air and housing here can keep, not counting stored food. */
  supported: number;
  /** Supply over demand, 0 to 1 or more, for each need. */
  food: number;
  oxygen: number;
  power: number;
}

const count = (structures: PlacedStructure[], planetId: string, kind: PlacedStructure['kind']) =>
  structures.filter((s) => s.planetId === planetId && s.kind === kind).length;

/** What the base can give its colonists, measured against what they need. */
export function colonyNeeds(
  c: Pick<Colony, 'population' | 'specialty'>,
  base: Pick<GalacticBaseRecord, 'planetId'>,
  structures: PlacedStructure[],
  storedFood: number,
  boost?: Pick<ColonyBoost, 'food' | 'oxygen'>
): ColonyNeeds {
  const here = structures.filter((s) => s.planetId === base.planetId);
  const housing = 10 + count(here, base.planetId, 'hab_dome') * 12 + count(here, base.planetId, 'colony_nexus') * 8;
  const farmBoost = c.specialty === 'farming' ? 1.5 : 1;
  const foodPerHour = count(here, base.planetId, 'bio_planter') * 4 * farmBoost * (1 + (boost?.food ?? 0)) + Math.max(0, storedFood);
  const o2 = (4 + count(here, base.planetId, 'o2_scrubber') * 12 + count(here, base.planetId, 'hab_dome') * 6) * (1 + (boost?.oxygen ?? 0));
  const grid = computeBasePower(here);
  const pop = Math.max(1, c.population);
  return {
    housing,
    supported: Math.floor(Math.min(housing, o2, foodPerHour / FOOD_PER_COLONIST_HOUR)),
    food: foodPerHour / (pop * FOOD_PER_COLONIST_HOUR),
    oxygen: o2 / pop,
    power: grid.online ? 1 : grid.generated / Math.max(1, grid.consumed),
  };
}

export interface ColonyStepResult {
  colonies: ColonyState;
  logistics: LogisticsState;
  /** Research XP and credits from specialised colonies. */
  researchXp: number;
  credits: number;
  /** Plain-words events worth a toast, such as a colony shrinking. */
  events: string[];
}

function take(bag: StoredBag, inputs: Partial<Record<ResourceId, number>>): StoredBag | null {
  const next = { ...bag };
  for (const [k, v] of Object.entries(inputs) as [ResourceId, number][]) {
    if ((next[k] ?? 0) < v) return null;
    next[k] = Math.round(((next[k] ?? 0) - v) * 100) / 100;
    if ((next[k] ?? 0) <= 0.001) delete next[k];
  }
  return next;
}

/**
 * Runs every colony up to `now`. Colonists eat stored biopolymer, grow or
 * shrink with their needs, refine goods from base storage and, if specialised,
 * earn research or credits.
 */
export function stepColonies(
  colonies: ColonyState,
  logistics: LogisticsState,
  bases: GalacticBaseRecord[],
  structures: PlacedStructure[],
  now: number,
  /** Help from daemons posted at each colony, by base id (roadmap item 20). */
  boosts: Record<string, ColonyBoost> = {}
): ColonyStepResult {
  let storage = logistics.storage;
  const out: ColonyState = {};
  let researchXp = 0;
  let credits = 0;
  const events: string[] = [];
  for (const base of bases) {
    if (!base.hasColonyNexus) continue;
    const prev = colonies[base.id] ?? createColony(now);
    const dtMin = Math.min(MAX_STEP_MIN, Math.max(0, (now - prev.t) / 60000));
    if (dtMin < 0.25) {
      out[base.id] = prev;
      continue;
    }
    const c: Colony = { ...prev, output: { ...prev.output }, progress: { ...prev.progress }, t: now };
    const boost = boosts[base.id];
    let bag: StoredBag = { ...(storage[base.id] ?? {}) };

    // Eat: planters first, then stored biopolymer.
    const needs0 = colonyNeeds(c, base, structures, 0, boost);
    const eatTotal = (c.population * FOOD_PER_COLONIST_HOUR * dtMin) / 60;
    const fromPlanters = Math.min(eatTotal, (needs0.food * c.population * FOOD_PER_COLONIST_HOUR * dtMin) / 60);
    const fromStore = Math.min(bag.biopolymer ?? 0, eatTotal - fromPlanters);
    if (fromStore > 0) {
      bag.biopolymer = Math.round(((bag.biopolymer ?? 0) - fromStore) * 100) / 100;
      if ((bag.biopolymer ?? 0) <= 0.001) delete bag.biopolymer;
    }
    const fed = eatTotal > 0 ? (fromPlanters + fromStore) / eatTotal : 1;
    const needs = colonyNeeds(c, base, structures, 0, boost);
    const met = Math.min(1, fed, needs.oxygen, needs.power);

    // Morale and population.
    const before = Math.floor(c.population);
    const moraleTarget = met >= 1 ? 1 : met * 0.7;
    c.morale = Math.round((c.morale + (moraleTarget - c.morale) * (1 - Math.exp(-dtMin / 30))) * 1000) / 1000;
    // Growth stops at what the base can keep: housing, air, and planters (or stored food while it lasts).
    const cap = (bag.biopolymer ?? 0) > 1 ? Math.min(needs.housing, needs.oxygen * c.population) : Math.max(FOUNDING_POPULATION, needs.supported);
    if (met >= 1 && c.morale > 0.6 && c.population < cap) {
      c.population = Math.min(cap, c.population + c.population * 0.02 * (dtMin / 10) * c.morale);
    } else if (met < 0.8) {
      c.population = Math.max(2, c.population - c.population * (0.8 - met) * 0.05 * (dtMin / 10));
    }
    c.population = Math.round(c.population * 100) / 100;
    const after = Math.floor(c.population);
    if (after < before) events.push(`${base.name}: colonists are leaving, needs not met`);

    // Refine with half the colonists, shared evenly between the recipes the stock can supply.
    const workers = Math.floor(c.population * 0.5) * c.morale * (c.specialty === 'refining' ? 1.6 : 1) * (1 + (boost?.refining ?? 0));
    const stocked = REFINERIES.filter((r) => take(bag, r.inputs) !== null);
    const share = stocked.length ? (workers * dtMin) / stocked.length : 0;
    const pending = new Map(stocked.map((r) => [r, (c.progress[r.makes] ?? 0) + share]));
    // Recipes take turns one batch at a time, so a shared ore like ferrite is split fairly.
    let madeAny = true;
    while (madeAny) {
      madeAny = false;
      for (const r of stocked) {
        const p = pending.get(r) ?? 0;
        if (p < r.work) continue;
        const next = take(bag, r.inputs);
        if (!next) {
          pending.set(r, 0); // out of stock: unfinished work is lost
          continue;
        }
        bag = next;
        pending.set(r, p - r.work);
        c.output[r.makes] = (c.output[r.makes] ?? 0) + 1;
        madeAny = true;
      }
    }
    for (const r of stocked) c.progress[r.makes] = Math.round((pending.get(r) ?? 0) * 100) / 100;

    // Specialties.
    if (c.population >= SPECIALTY_POPULATION) {
      if (c.specialty === 'research') researchXp += c.population * 0.15 * c.morale * dtMin;
      if (c.specialty === 'trade') credits += c.population * 0.25 * c.morale * dtMin;
    }
    if (boost) {
      researchXp += (boost.researchPerHour * dtMin) / 60;
      credits += (boost.creditsPerHour * dtMin) / 60;
    }

    storage = { ...storage, [base.id]: bag };
    out[base.id] = c;
  }
  return {
    colonies: out,
    logistics: storage === logistics.storage ? logistics : { ...logistics, storage },
    researchXp: Math.floor(researchXp),
    credits: Math.floor(credits),
    events,
  };
}

/** Moves a colony's finished goods into your inventory. */
export function collectOutput(colonies: ColonyState, baseId: string): { colonies: ColonyState; goods: Partial<Record<CraftedItemId, number>> } {
  const c = colonies[baseId];
  if (!c || Object.keys(c.output).length === 0) return { colonies, goods: {} };
  return { colonies: { ...colonies, [baseId]: { ...c, output: {} } }, goods: c.output };
}

export function setSpecialty(colonies: ColonyState, baseId: string, specialty: ColonySpecialty): ColonyState {
  const c = colonies[baseId];
  if (!c || (specialty !== 'none' && c.population < SPECIALTY_POPULATION)) return colonies;
  return { ...colonies, [baseId]: { ...c, specialty } };
}

const SPECIALTIES: ColonySpecialty[] = ['none', 'farming', 'refining', 'research', 'trade'];

export function sanitizeColonies(raw: unknown): ColonyState {
  if (!raw || typeof raw !== 'object') return {};
  const out: ColonyState = {};
  const items = new Set(REFINERIES.map((r) => r.makes));
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 200)) {
    const c = v as Partial<Colony> | null;
    if (!c || typeof c !== 'object') continue;
    if (![c.population, c.morale, c.t].every((x) => typeof x === 'number' && Number.isFinite(x))) continue;
    const bag = (o: unknown) => {
      const r: Partial<Record<CraftedItemId, number>> = {};
      if (o && typeof o === 'object') {
        for (const [id, n] of Object.entries(o as Record<string, unknown>)) {
          if (items.has(id as CraftedItemId) && typeof n === 'number' && Number.isFinite(n) && n > 0) r[id as CraftedItemId] = Math.min(1e5, n);
        }
      }
      return r;
    };
    out[k.slice(0, 120)] = {
      population: Math.max(2, Math.min(500, c.population as number)),
      morale: Math.max(0, Math.min(1, c.morale as number)),
      specialty: SPECIALTIES.includes(c.specialty as ColonySpecialty) ? (c.specialty as ColonySpecialty) : 'none',
      output: bag(c.output),
      progress: bag(c.progress),
      t: c.t as number,
    };
  }
  return out;
}
