/**
 * Codex and ship's log (roadmap item 12, A2).
 *
 * A lasting journal of the species you've met, the worlds you've set foot on
 * and the finds you've made, with a short ship's log of notable moments and how
 * much of each system you have completed. Everything here is saved.
 */
import type { PlanetInfo } from './types';
import type { CreatureSpec } from './combat';

export const LOG_LIMIT = 150;
const WORLDS_PER_SPECIES = 8;

export interface SpeciesEntry {
  name: string;
  tier: CreatureSpec['tier'];
  /** Names of worlds where you've met it, first first. */
  worlds: string[];
  defeated: number;
  tamed: number;
  firstAt: number;
}

export interface WorldEntry {
  name: string;
  /** "x:y:sun" for the system it belongs to. */
  system: string;
  biome: PlanetInfo['biome'];
  worldType: NonNullable<PlanetInfo['worldType']>;
  landed: boolean;
  scanned: boolean;
  skimmed: boolean;
  firstAt: number;
}

export interface FindEntry {
  kind: 'habitat' | 'belt';
  name: string;
  world: string;
  at: number;
}

export interface LogEntry {
  at: number;
  text: string;
}

export interface CodexState {
  species: Record<string, SpeciesEntry>;
  worlds: Record<string, WorldEntry>;
  finds: Record<string, FindEntry>;
  /** Oldest first, capped at LOG_LIMIT. */
  log: LogEntry[];
  /** Belts you've prospected, by system key. */
  belts: string[];
}

export function createCodex(): CodexState {
  return { species: {}, worlds: {}, finds: {}, log: [], belts: [] };
}

export function systemKeyOf(planet: Pick<PlanetInfo, 'systemX' | 'systemY' | 'sunIndex'>): string {
  return `${planet.systemX}:${planet.systemY}:${planet.sunIndex}`;
}

export function speciesKey(spec: Pick<CreatureSpec, 'name' | 'tier'>): string {
  return `${spec.tier}:${spec.name}`;
}

function addLog(c: CodexState, text: string, at: number): LogEntry[] {
  const log = [...c.log, { at, text }];
  return log.length > LOG_LIMIT ? log.slice(log.length - LOG_LIMIT) : log;
}

function ensureWorld(c: CodexState, planet: PlanetInfo, at: number): WorldEntry {
  return (
    c.worlds[planet.id] ?? {
      name: planet.name,
      system: systemKeyOf(planet),
      biome: planet.biome,
      worldType: planet.worldType ?? 'rocky',
      landed: false,
      scanned: false,
      skimmed: false,
      firstAt: at,
    }
  );
}

/** A creature was defeated or tamed. New species get a log line. */
export function recordSpecies(
  c: CodexState,
  spec: Pick<CreatureSpec, 'name' | 'tier'>,
  planet: Pick<PlanetInfo, 'name'>,
  outcome: 'defeated' | 'tamed',
  at: number
): CodexState {
  const key = speciesKey(spec);
  const prev = c.species[key];
  const worlds = prev?.worlds.includes(planet.name) ? prev.worlds : [...(prev?.worlds ?? []), planet.name].slice(0, WORLDS_PER_SPECIES);
  const entry: SpeciesEntry = {
    name: spec.name,
    tier: spec.tier,
    worlds,
    defeated: (prev?.defeated ?? 0) + (outcome === 'defeated' ? 1 : 0),
    tamed: (prev?.tamed ?? 0) + (outcome === 'tamed' ? 1 : 0),
    firstAt: prev?.firstAt ?? at,
  };
  const next = { ...c, species: { ...c.species, [key]: entry } };
  if (!prev) next.log = addLog(c, `New species: ${spec.name} (${spec.tier}) on ${planet.name}.`, at);
  return next;
}

/** You touched down on a world. The first landing gets a log line. */
export function recordLanding(c: CodexState, planet: PlanetInfo, at: number): CodexState {
  const w = ensureWorld(c, planet, at);
  if (w.landed) return c;
  return {
    ...c,
    worlds: { ...c.worlds, [planet.id]: { ...w, landed: true } },
    log: addLog(c, `First landing on ${planet.name}.`, at),
  };
}

export function recordScan(c: CodexState, planet: PlanetInfo, at: number): CodexState {
  const w = ensureWorld(c, planet, at);
  if (w.scanned) return c;
  return {
    ...c,
    worlds: { ...c.worlds, [planet.id]: { ...w, scanned: true } },
    log: addLog(c, `Flora of ${planet.name} catalogued.`, at),
  };
}

export function recordSkim(c: CodexState, planet: PlanetInfo, at: number): CodexState {
  const w = ensureWorld(c, planet, at);
  if (w.skimmed) return c;
  return {
    ...c,
    worlds: { ...c.worlds, [planet.id]: { ...w, skimmed: true } },
    log: addLog(c, `First skim pass through ${planet.name}.`, at),
  };
}

export function recordHabitat(c: CodexState, name: string, planet: Pick<PlanetInfo, 'id' | 'name'>, at: number): CodexState {
  const key = `habitat:${planet.id}:${name}`;
  if (c.finds[key]) return c;
  return {
    ...c,
    finds: { ...c.finds, [key]: { kind: 'habitat', name, world: planet.name, at } },
    log: addLog(c, `Found ${name} on ${planet.name}.`, at),
  };
}

export function recordBelt(c: CodexState, systemKey: string, beltName: string, at: number): CodexState {
  if (c.belts.includes(systemKey)) return c;
  return {
    ...c,
    belts: [...c.belts, systemKey],
    finds: { ...c.finds, [`belt:${systemKey}`]: { kind: 'belt', name: beltName, world: beltName, at } },
    log: addLog(c, `Prospected ${beltName}.`, at),
  };
}

/** A free-form log line, such as arriving in a new system. */
export function recordEvent(c: CodexState, text: string, at: number): CodexState {
  return { ...c, log: addLog(c, text.slice(0, 160), at) };
}

export interface SystemCompletion {
  done: number;
  total: number;
  /** 0 to 1. */
  share: number;
  /** What is left, in plain words, for the codex panel. */
  remaining: string[];
}

/**
 * How much of a system you've done. Each rocky, ocean or ringed world and each
 * moon counts a landing and a flora scan. A gas giant counts a skim pass. A belt
 * counts a prospecting run.
 */
export function systemCompletion(
  c: CodexState,
  bodies: Pick<PlanetInfo, 'id' | 'name' | 'worldType'>[],
  systemKey: string,
  hasBelt: boolean
): SystemCompletion {
  let done = 0;
  let total = 0;
  const remaining: string[] = [];
  for (const b of bodies) {
    const w = c.worlds[b.id];
    if (b.worldType === 'gas_giant') {
      total += 1;
      if (w?.skimmed) done += 1;
      else remaining.push(`Skim ${b.name}`);
      continue;
    }
    total += 2;
    if (w?.landed) done += 1;
    else remaining.push(`Land on ${b.name}`);
    if (w?.scanned) done += 1;
    else remaining.push(`Scan flora on ${b.name}`);
  }
  if (hasBelt) {
    total += 1;
    if (c.belts.includes(systemKey)) done += 1;
    else remaining.push('Prospect the belt');
  }
  return { done, total, share: total ? done / total : 0, remaining };
}

/** Checks a loaded codex, keeping well-formed entries and dropping the rest. */
export function sanitizeCodex(raw: unknown): CodexState {
  const out = createCodex();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<Record<keyof CodexState, unknown>>;
  const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  const str = (v: unknown, max = 80) => (typeof v === 'string' ? v.slice(0, max) : '');
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  if (isObj(r.species)) {
    for (const [k, v] of Object.entries(r.species)) {
      if (!isObj(v) || typeof v.name !== 'string') continue;
      const tier = v.tier === 'small' || v.tier === 'medium' || v.tier === 'large' ? v.tier : 'small';
      out.species[k.slice(0, 100)] = {
        name: str(v.name),
        tier,
        worlds: Array.isArray(v.worlds) ? v.worlds.filter((x): x is string => typeof x === 'string').slice(0, WORLDS_PER_SPECIES) : [],
        defeated: Math.max(0, Math.floor(num(v.defeated))),
        tamed: Math.max(0, Math.floor(num(v.tamed))),
        firstAt: num(v.firstAt),
      };
    }
  }
  if (isObj(r.worlds)) {
    for (const [k, v] of Object.entries(r.worlds)) {
      if (!isObj(v) || typeof v.name !== 'string' || typeof v.system !== 'string') continue;
      out.worlds[k.slice(0, 100)] = {
        name: str(v.name),
        system: str(v.system, 40),
        biome: v.biome as WorldEntry['biome'],
        worldType: (typeof v.worldType === 'string' ? v.worldType : 'rocky') as WorldEntry['worldType'],
        landed: v.landed === true,
        scanned: v.scanned === true,
        skimmed: v.skimmed === true,
        firstAt: num(v.firstAt),
      };
    }
  }
  if (isObj(r.finds)) {
    for (const [k, v] of Object.entries(r.finds)) {
      if (!isObj(v) || (v.kind !== 'habitat' && v.kind !== 'belt')) continue;
      out.finds[k.slice(0, 140)] = { kind: v.kind, name: str(v.name), world: str(v.world), at: num(v.at) };
    }
  }
  if (Array.isArray(r.log)) {
    out.log = r.log
      .filter((e): e is LogEntry => isObj(e) && typeof e.text === 'string')
      .map((e) => ({ at: num(e.at), text: str(e.text, 160) }))
      .slice(-LOG_LIMIT);
  }
  if (Array.isArray(r.belts)) out.belts = r.belts.filter((x): x is string => typeof x === 'string').slice(0, 2000);
  return out;
}
