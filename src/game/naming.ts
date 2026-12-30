// Name your discoveries (extra item E7): your own names for planets, species and landing sites.
// Names live in the save, by id, and replace the generated names wherever the game shows them.
import type { PlanetInfo } from './types';

export interface NameState {
  planets: Record<string, string>;
  /** By codex species key ("tier:generated name"). */
  species: Record<string, string>;
  /** By "planetId|siteId". */
  sites: Record<string, string>;
}

export const createNames = (): NameState => ({ planets: {}, species: {}, sites: {} });
export const MAX_NAME = 32;
/** Research XP for the first name you give a discovery. */
export const NAMING_XP = 10;

/** Letters (any script), digits, spaces and a few marks; 2 to 32 characters. Returns null when nothing usable is left. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} '\-.]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME);
  return s.length >= 2 ? s : null;
}

export type NameKind = keyof NameState;
export const siteKey = (planetId: string, siteId: string) => `${planetId}|${siteId}`;

/**
 * Sets or clears (empty text) a name. Returns the new state, and whether this is the first time
 * that discovery got a name, which earns NAMING_XP. Bad text returns the state unchanged.
 */
export function setName(state: NameState, kind: NameKind, id: string, raw: string): { state: NameState; first: boolean; name: string | null } {
  if (!id) return { state, first: false, name: null };
  if (raw.trim() === '') {
    if (!(id in state[kind])) return { state, first: false, name: null };
    const next = { ...state[kind] };
    delete next[id];
    return { state: { ...state, [kind]: next }, first: false, name: null };
  }
  const name = cleanName(raw);
  if (!name) return { state, first: false, name: null };
  const first = !(id in state[kind]);
  return { state: { ...state, [kind]: { ...state[kind], [id]: name } }, first, name };
}

export function applyPlanetNames<T extends Pick<PlanetInfo, 'id' | 'name'>>(planets: T[], names: NameState): T[] {
  if (!Object.keys(names.planets).length) return planets;
  return planets.map((p) => (names.planets[p.id] ? { ...p, name: names.planets[p.id] } : p));
}

export const speciesName = (names: NameState, key: string, fallback: string) => names.species[key] ?? fallback;
export const siteName = (names: NameState, planetId: string, siteId: string, fallback: string) =>
  names.sites[siteKey(planetId, siteId)] ?? fallback;

export function sanitizeNames(raw: unknown): NameState {
  const out = createNames();
  if (!raw || typeof raw !== 'object') return out;
  for (const kind of ['planets', 'species', 'sites'] as const) {
    const src = (raw as Record<string, unknown>)[kind];
    if (!src || typeof src !== 'object') continue;
    for (const [k, v] of Object.entries(src as Record<string, unknown>).slice(0, 2000)) {
      const name = cleanName(v);
      if (name && k.length <= 200) out[kind][k] = name;
    }
  }
  return out;
}
