/**
 * Scanning from orbit (extra item E5).
 *
 * Most rocky worlds hide one site you can't see from the landing list: a
 * precursor ruin, a rich vein or a crash site. From orbit you can run a scan
 * sweep over a 6 by 6 grid of the surface. Each pulse on a cell tells you how
 * far the site is, in cells. Find it within six pulses and it becomes a
 * landing site; the first landing there pays out.
 */
import { seededUnit, subSeed } from './worldHierarchy';
import type { PlanetInfo, ResourceBag } from './types';

export const GRID = 6;
export const PULSES = 6;
export const SWEEP_FUEL = 2;

export type HiddenKind = 'ruin' | 'vein' | 'crash';

export interface HiddenSite {
  planetId: string;
  kind: HiddenKind;
  label: string;
  cell: [number, number];
  dir: [number, number, number];
}

const LABEL: Record<HiddenKind, string> = { ruin: 'Precursor ruin', vein: 'Rich ore vein', crash: 'Old crash site' };

/** The hidden site on a planet, if it has one. Gas giants have none. */
export function hiddenSiteFor(planet: Pick<PlanetInfo, 'id' | 'seed' | 'worldType'>): HiddenSite | null {
  if (planet.worldType === 'gas_giant') return null;
  if (seededUnit(subSeed(planet.seed, 'hidden', 0)) >= 0.7) return null;
  const roll = seededUnit(subSeed(planet.seed, 'hidden', 1));
  const kind: HiddenKind = roll < 0.34 ? 'ruin' : roll < 0.67 ? 'vein' : 'crash';
  const gx = Math.floor(seededUnit(subSeed(planet.seed, 'hidden', 2)) * GRID);
  const gy = Math.floor(seededUnit(subSeed(planet.seed, 'hidden', 3)) * GRID);
  // Cells map to longitude (x) and latitude bands (y), away from the poles.
  const lon = ((gx + 0.5) / GRID) * Math.PI * 2;
  const lat = (((gy + 0.5) / GRID) * 2 - 1) * (Math.PI / 2.6);
  const dir: [number, number, number] = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
  return { planetId: planet.id, kind, label: LABEL[kind], cell: [gx, gy], dir };
}

export interface ScanProbe {
  x: number;
  y: number;
  /** Cells away from the site, counting diagonal steps as one. */
  distance: number;
}

export interface ScanSweep {
  planetId: string;
  probes: ScanProbe[];
  found: boolean;
}

export const startSweep = (planetId: string): ScanSweep => ({ planetId, probes: [], found: false });
export const pulsesLeft = (s: ScanSweep) => PULSES - s.probes.length;

export function pulse(s: ScanSweep, site: HiddenSite, x: number, y: number): ScanSweep {
  if (s.found || pulsesLeft(s) <= 0 || s.probes.some((p) => p.x === x && p.y === y)) return s;
  if (x < 0 || y < 0 || x >= GRID || y >= GRID) return s;
  const distance = Math.max(Math.abs(site.cell[0] - x), Math.abs(site.cell[1] - y));
  return { ...s, probes: [...s.probes, { x, y, distance }], found: distance === 0 };
}

/** Plain words for a pulse reading. */
export const heatWord = (d: number) => (d === 0 ? 'Found it' : d === 1 ? 'Very close' : d === 2 ? 'Warm' : d === 3 ? 'Faint' : 'Nothing');

export interface HiddenReward {
  loot: Partial<ResourceBag>;
  credits: number;
  xp: number;
  text: string;
}

export function hiddenReward(site: HiddenSite, planet: Pick<PlanetInfo, 'primaryResource' | 'secondaryResource'>): HiddenReward {
  if (site.kind === 'ruin') return { loot: { aetherium: 6 }, credits: 0, xp: 90, text: 'The ruin is older than any record. Your scanners drink it in.' };
  if (site.kind === 'vein') return { loot: { [planet.secondaryResource]: 18, [planet.primaryResource]: 12 } as Partial<ResourceBag>, credits: 0, xp: 30, text: 'A seam of ore breaks the surface here.' };
  return { loot: { ferrite: 10 }, credits: 150, xp: 40, text: 'A long-dead ship. Its emergency cache and scrap are still worth something.' };
}

export interface OrbitalScanState {
  /** Planets whose hidden site you found. */
  found: string[];
  /** Planets whose hidden site paid out on landing. */
  claimed: string[];
}

export const createOrbitalScans = (): OrbitalScanState => ({ found: [], claimed: [] });

export function markFound(state: OrbitalScanState, planetId: string): OrbitalScanState {
  return state.found.includes(planetId) ? state : { ...state, found: [...state.found, planetId].slice(-3000) };
}

export function markClaimed(state: OrbitalScanState, planetId: string): OrbitalScanState {
  return state.claimed.includes(planetId) ? state : { ...state, claimed: [...state.claimed, planetId].slice(-3000) };
}

export function sanitizeOrbitalScans(raw: unknown): OrbitalScanState {
  const r = raw as Partial<OrbitalScanState> | null;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length < 100).slice(-3000) : []);
  return { found: list(r?.found), claimed: list(r?.claimed) };
}
