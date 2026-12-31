import type { PlanetInfo, TerrainConfig } from './types';
import { samplePlanetoidHeight } from './generators';
import { subSeed, seededUnit } from './worldHierarchy';

/**
 * Landing sites. The ship's pad is at the north pole, where the world has its
 * flat plateau and fine detail, so a landing site works by choosing which
 * part of the planet's landscape surrounds that pad.
 */

export type SiteKind = 'home' | 'highland' | 'plains' | 'shore' | 'rugged' | 'anomaly';

export interface LandingSite {
  id: string;
  label: string;
  kind: SiteKind;
  /** Unit direction of the site; null for the home pad (the planet as generated). */
  dir: [number, number, number] | null;
  /** Height of the surrounding landscape above datum. The pad itself is always flat. */
  elevationM: number;
  /** Typical ground slope around the pad. */
  slopeDeg: number;
}

const RADIUS_FOR_SLOPE = 1120;

function siteDirFor(seed: number, i: number): [number, number, number] {
  const u = seededUnit(subSeed(seed, 'site_u', i)) * 2 - 1;
  const phi = seededUnit(subSeed(seed, 'site_phi', i)) * Math.PI * 2;
  const r = Math.sqrt(Math.max(0, 1 - u * u));
  return [r * Math.cos(phi), u, r * Math.sin(phi)];
}

/** Height and slope of raw terrain at a direction, ignoring the pole pad. */
function sampleRaw(dir: [number, number, number], terrain: TerrainConfig): { h: number; slopeDeg: number } {
  // Rotate the site to the pole and sample just outside the pad's flat zone,
  // where the landscape at the site shows through.
  const cfg: TerrainConfig = { ...terrain, siteDir: dir, sculptGrid: undefined };
  const at = (theta: number, phi: number) => {
    const s = Math.sin(theta);
    return samplePlanetoidHeight(s * Math.cos(phi), Math.cos(theta), s * Math.sin(phi), cfg);
  };
  const theta = 0.2;
  const step = 0.02;
  const h = at(theta, 0);
  const hT = at(theta + step, 0);
  const hP = at(theta, step / Math.sin(theta));
  const run = step * RADIUS_FOR_SLOPE;
  const grad = Math.hypot(hT - h, hP - h) / run;
  return { h, slopeDeg: Number(((Math.atan(grad) * 180) / Math.PI).toFixed(1)) };
}

function kindFor(h: number, seaLevelM: number, slopeDeg: number): SiteKind {
  if (h < seaLevelM + 6 && h > seaLevelM - 10) return 'shore';
  if (h > 60) return 'highland';
  if (slopeDeg > 28) return 'rugged';
  return 'plains';
}

const KIND_LABEL: Record<SiteKind, string> = {
  home: 'Home pad',
  highland: 'Highland ridge',
  plains: 'Open plains',
  shore: 'Shoreline',
  rugged: 'Rugged hills',
  anomaly: 'Anomaly found from orbit',
};

/** A landing site at a given direction, with the landscape's height and slope there (extra item E5). */
export function siteAtDir(
  planet: Pick<PlanetInfo, 'terrain'>,
  dir: [number, number, number],
  id: string,
  label: string,
): LandingSite {
  const { h, slopeDeg } = sampleRaw(dir, planet.terrain);
  return {
    id,
    label,
    kind: 'anomaly',
    dir: dir.map((v) => Number(v.toFixed(5))) as [number, number, number],
    elevationM: Math.round(h),
    slopeDeg,
  };
}

/**
 * The home pad plus up to `count` alternative sites. Sites under water are
 * skipped. Planets with structures only offer the home pad, so a base never
 * ends up floating over a different landscape.
 */
export function landingSitesFor(
  planet: Pick<PlanetInfo, 'id' | 'seed' | 'gravityG' | 'terrain'>,
  options: { count?: number; hasStructures?: boolean } = {},
): LandingSite[] {
  const home: LandingSite = { id: 'home', label: KIND_LABEL.home, kind: 'home', dir: null, elevationM: 0, slopeDeg: 0 };
  if (options.hasStructures) return [home];
  const count = options.count ?? 3;
  const seaLevelM = planet.terrain.seaLevel * 160;
  const sites: LandingSite[] = [home];
  for (let i = 0; i < count * 4 && sites.length <= count; i++) {
    const dir = siteDirFor(planet.seed, i);
    const { h, slopeDeg } = sampleRaw(dir, planet.terrain);
    if (h < seaLevelM - 10) continue;
    const kind = kindFor(h, seaLevelM, slopeDeg);
    if (sites.some((s) => s.kind === kind)) continue;
    sites.push({
      id: `site_${i}`,
      label: KIND_LABEL[kind],
      kind,
      dir: dir.map((v) => Number(v.toFixed(5))) as [number, number, number],
      elevationM: Math.round(h),
      slopeDeg,
    });
  }
  return sites;
}

/** Terrain to use when landing at `site`. */
export function terrainForSite(base: TerrainConfig, site: LandingSite): TerrainConfig {
  if (!site.dir) {
    const { siteDir: _drop, ...rest } = base;
    return rest;
  }
  return { ...base, siteDir: site.dir };
}
