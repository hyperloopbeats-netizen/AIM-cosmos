/**
 * Wrecks and signals (extra item E4).
 *
 * Many systems hold something drifting in space: a derelict ship to strip
 * for salvage, or a signal to follow. Each one can be explored once. Wrecks
 * give salvage and sometimes a fragment of the precursor story, but loose
 * debris can hit the hull. Signals lead to a beacon cache, a story fragment,
 * a ship in distress, or now and then a pirate trap.
 */
import { getStarSystem, hashCoords } from './universe';
import { RESOURCES, type ResourceBag, type ResourceId } from './types';

export type SpaceSiteKind = 'wreck' | 'signal';

export interface SpaceSite {
  id: string;
  kind: SpaceSiteKind;
  name: string;
  /** Fuel to fly out to it. */
  fuel: number;
  tier: number;
}

const WRECK_NAMES = ['ore hauler', 'survey skiff', 'colony tender', 'courier', 'gunship', 'mining barge', 'pilgrim ark'];
const SIGNAL_NAMES = ['faint carrier wave', 'looping distress call', 'precursor tone', 'encrypted burst', 'old nav beacon'];

export const LORE = [
  'A cracked log plate: "The builders left before the stars cooled. They meant to come back."',
  'Hull etching in no known script, repeating one shape: a ring around a door.',
  'A recorder loop: "The quiet world listens. Do not build there unless you mean to stay."',
  'Star chart fragment marking a point past every known jump, labelled only "home".',
  'A pilot\'s last entry: "The signal answered me. It knew my name."',
  'Precursor alloy, still warm after ten thousand years.',
];

const r01 = (x: number, y: number, salt: number) => (hashCoords(x, y, salt) % 10_000) / 10_000;

export function spaceSites(systemX: number, systemY: number): SpaceSite[] {
  const x = Math.trunc(systemX);
  const y = Math.trunc(systemY);
  const dist = Math.hypot(x, y);
  if (dist < 3) return [];
  const tier = Math.min(5, 1 + Math.floor(Math.log2(1 + dist / 25)));
  const count = r01(x, y, 0x5173) < 0.5 ? 0 : r01(x, y, 0x5174) < 0.7 ? 1 : 2;
  const sys = getStarSystem(x, y).name;
  const out: SpaceSite[] = [];
  for (let i = 0; i < count; i++) {
    const kind: SpaceSiteKind = r01(x, y, 0x5175 + i) < 0.55 ? 'wreck' : 'signal';
    const names = kind === 'wreck' ? WRECK_NAMES : SIGNAL_NAMES;
    const n = names[hashCoords(x, y, 0x5176 + i) % names.length];
    out.push({
      id: `${x}:${y}:${i}`,
      kind,
      name: kind === 'wreck' ? `Derelict ${n} near ${sys}` : `A ${n} in ${sys}`,
      fuel: 1 + (hashCoords(x, y, 0x5177 + i) % 3),
      tier,
    });
  }
  return out;
}

export type SiteOutcomeKind = 'salvage' | 'lore' | 'beacon' | 'distress' | 'ambush';

export interface SiteOutcome {
  kind: SiteOutcomeKind;
  text: string;
  loot: Partial<ResourceBag>;
  credits: number;
  xp: number;
  hullDamage: number;
  /** A story fragment for the codex log. */
  lore?: string;
}

/** What you find. `rolls` are three numbers from 0 to 1. */
export function exploreSite(site: SpaceSite, rolls: [number, number, number]): SiteOutcome {
  const [a, b, c] = rolls;
  const res = (i: number): ResourceId => RESOURCES[Math.min(RESOURCES.length - 1, Math.floor(i * Math.min(RESOURCES.length, 3 + site.tier)))].id;
  const lore = LORE[Math.floor(c * LORE.length) % LORE.length];
  if (site.kind === 'wreck') {
    const first = res(a);
    const second = res(b);
    const loot: Partial<ResourceBag> = { [first]: 6 + site.tier * 4 };
    loot[second] = (loot[second] ?? 0) + 3 + site.tier * 2;
    const hullDamage = b < 0.3 ? Math.round(3 + c * 4 * site.tier) : 0;
    const withLore = a < 0.3;
    return {
      kind: withLore ? 'lore' : 'salvage',
      text: `You strip the wreck for salvage${hullDamage ? `, but loose debris hits the hull for ${hullDamage}` : ''}.${withLore ? ' Its log still holds something.' : ''}`,
      loot, credits: 0, xp: 10 + site.tier * 5, hullDamage, lore: withLore ? lore : undefined,
    };
  }
  if (a < 0.15 + site.tier * 0.03) {
    return { kind: 'ambush', text: 'The signal was bait. A pirate cutter powers up behind you.', loot: {}, credits: 0, xp: 0, hullDamage: 0 };
  }
  if (a < 0.45) {
    return { kind: 'beacon', text: 'An old nav beacon with a supply cache still clamped to it.', loot: { [res(b)]: 5 + site.tier * 3 }, credits: 40 + site.tier * 30, xp: 15, hullDamage: 0 };
  }
  if (a < 0.7) {
    return { kind: 'distress', text: 'A stranded crew. You share air and fuel, and they pay you from what they have.', loot: {}, credits: 80 + site.tier * 50, xp: 25, hullDamage: 0 };
  }
  return { kind: 'lore', text: 'The signal is a precursor recording.', loot: {}, credits: 0, xp: 40 + site.tier * 10, hullDamage: 0, lore };
}

export interface SpaceSitesState {
  explored: string[];
}

export const createSpaceSites = (): SpaceSitesState => ({ explored: [] });

export function markExplored(state: SpaceSitesState, id: string): SpaceSitesState {
  return state.explored.includes(id) ? state : { explored: [...state.explored, id].slice(-2000) };
}

export function sanitizeSpaceSites(raw: unknown): SpaceSitesState {
  const r = raw as Partial<SpaceSitesState> | null;
  return { explored: Array.isArray(r?.explored) ? r!.explored.filter((x) => typeof x === 'string' && x.length < 60).slice(-2000) : [] };
}
