import type { PlanetInfo, ResourceBag, SunInfo } from './types';
import { createDefaultAtmosphere, createDefaultFlora, createDefaultTerrain, BIOME_PALETTES } from './generators';
import { getPlanetsForSun, getSunInSystem } from './universe';
import { biomeResources } from './worldRecipe';
import { seededRange, seededUnit, subSeed } from './worldHierarchy';
import { orbitalState } from './orbitalMechanics';

/**
 * World types (roadmap item 7): gas giants you skim for helium-3 instead of
 * landing on, moons you can land on, a mineable belt in many systems, and
 * the real star and sibling bodies in each world's sky.
 */

export type WorldType = NonNullable<PlanetInfo['worldType']>;

/** Big, heavy, outer worlds are gas giants. Thick-water worlds are oceans; ringed rocky worlds keep their rings. */
export function classifyWorld(p: PlanetInfo, planetCount: number): WorldType {
  if (p.parentId) return 'moon';
  const outer = p.planetIndex >= Math.max(2, Math.floor(planetCount * 0.5));
  if (outer && p.gravityG >= 1.3 && (p.atmosphereDensity ?? 0) >= 0.9) return 'gas_giant';
  if ((p.waterTableLevel ?? 0) >= 0.3 && p.biome === 'pelagic') return 'ocean';
  if (p.hasRings) return 'ringed';
  return 'rocky';
}

/** Moons you can land on, from the planet's moonCount. Small, light and cold or airless. */
export function moonsFor(p: PlanetInfo, firstIndex: number): PlanetInfo[] {
  const out: PlanetInfo[] = [];
  for (let m = 0; m < p.moonCount; m++) {
    const seed = subSeed(p.seed, 'moon', m) >>> 0;
    const icy = p.tempC < 20 || seededUnit(subSeed(seed, 'icy')) < 0.4;
    const biome = icy ? 'cryo' : 'obsidian';
    const gravityG = Number(seededRange(subSeed(seed, 'g'), 0.08, 0.32).toFixed(2));
    const tempC = Math.round(p.tempC - 20 - seededRange(subSeed(seed, 't'), 0, 40));
    const terrain = createDefaultTerrain(seed, biome);
    terrain.seaLevel = -0.4;
    terrain.craterDensity = Math.max(terrain.craterDensity, 0.55);
    const atmosphere = createDefaultAtmosphere(seed ^ 0x9e3779b9, biome, tempC);
    atmosphere.density = 0.1;
    atmosphere.cloudCover = 0;
    atmosphere.hazardLevel = Math.min(1, Number((atmosphere.hazardLevel + 0.1).toFixed(2)));
    const flora = createDefaultFlora(seed ^ 0x85ebca6b, biome);
    flora.density = 0.05;
    const [primaryResource, secondaryResource] = biomeResources(biome);
    out.push({
      ...p,
      id: `${p.id}:m${m}`,
      planetIndex: firstIndex + m,
      seed,
      name: `${p.name}-${String.fromCharCode(97 + m)}`,
      biome,
      radius: Number((0.35 + m * 0.08).toFixed(2)),
      gravityG,
      tempC,
      orbitalTempC: tempC,
      hasRings: false,
      moonCount: 0,
      primaryResource,
      secondaryResource,
      terrain,
      atmosphere,
      flora,
      atmosphereDensity: 0.05,
      surfaceRadiusM: Math.round(seededRange(subSeed(seed, 'r'), 700, 840)),
      worldType: 'moon',
      parentId: p.id,
    });
  }
  return out;
}

/** Every landable or skimmable body of a star: its planets (typed), then their moons. */
export function getBodiesForSun(cx: number, cy: number, sunIndex: number): PlanetInfo[] {
  const planets = getPlanetsForSun(cx, cy, sunIndex).map((p, _i, all) => ({ ...p, worldType: classifyWorld(p, all.length) }));
  const moons: PlanetInfo[] = [];
  for (const p of planets) {
    if (p.worldType === 'gas_giant' || p.worldType === 'ringed' || p.worldType === 'rocky' || p.worldType === 'ocean') {
      moons.push(...moonsFor(p, planets.length + moons.length));
    }
  }
  return [...planets, ...moons];
}

// ---------- gas giant skimming ----------

export const SKIM_FUEL = 3;

/** Helium-3 from one skim pass through a gas giant's upper atmosphere, and the hull it costs. */
export function skimYield(p: PlanetInfo, shieldTier: number, pass = 0): { helium3: number; hullDamage: number } {
  const air = Math.min(2.4, p.atmosphereDensity ?? 1);
  const roll = seededUnit(subSeed(p.seed, 'skim', pass));
  const helium3 = Math.round(14 + air * 10 + roll * 8);
  const hullDamage = Math.max(0, Math.round((p.gravityG * 6 + air * 3) * (1 - Math.min(5, shieldTier) * 0.15) * (0.6 + roll * 0.6)));
  return { helium3, hullDamage };
}

// ---------- asteroid belts ----------

export interface BeltInfo {
  /** Orbit distance of the belt, between two planets. */
  orbitDistance: number;
  richness: number;
  label: string;
}

/** About 60% of suns have a belt between two of their planets. */
export function beltFor(sun: SunInfo, planets: PlanetInfo[]): BeltInfo | null {
  const roll = seededUnit(subSeed(sun.seed >>> 0, 'belt'));
  const real = planets.filter((p) => !p.parentId);
  if (roll > 0.6 || real.length < 3) return null;
  const gap = 1 + Math.floor(seededUnit(subSeed(sun.seed >>> 0, 'belt_gap')) * (real.length - 2));
  const orbitDistance = Number(((real[gap - 1].orbitDistance + real[gap].orbitDistance) / 2).toFixed(1));
  const richness = Number((0.5 + seededUnit(subSeed(sun.seed >>> 0, 'belt_rich')) * 0.8).toFixed(2));
  return { orbitDistance, richness, label: `${sun.name} belt` };
}

export const BELT_FUEL = 4;
export const BELT_COOLDOWN_SEC = 60;

/** Ore from one prospecting run in the belt. */
export function prospectBelt(belt: BeltInfo, pass: number, seed: number): Partial<ResourceBag> {
  const r = (k: string) => seededUnit(subSeed(seed >>> 0, 'prospect', pass, k));
  return {
    ferrite: Math.round((10 + r('fe') * 14) * belt.richness),
    silicate: Math.round((8 + r('si') * 10) * belt.richness),
    xenocrystal: Math.round((2 + r('xc') * 6) * belt.richness),
    ...(r('vs') > 0.85 ? { voidshard: 1 } : {}),
  };
}

// ---------- the sky ----------

export interface SkyBody {
  id: string;
  /** Unit direction in the surface sky (y is up). */
  dir: [number, number, number];
  /** Apparent angular radius in radians. */
  angularRadius: number;
  colorHex: string;
  kind: 'star' | 'parent' | 'sibling';
}

/**
 * What hangs in the sky of `body` at time t: its real star, its parent if it
 * is a moon, and sibling planets at their actual relative positions.
 */
export function skyBodies(body: PlanetInfo, bodies: PlanetInfo[], sun: Pick<SunInfo, 'colorHex' | 'radiusSolar'>, t = 0): SkyBody[] {
  const parent = body.parentId ? bodies.find((b) => b.id === body.parentId) : undefined;
  const anchor = parent ?? body;
  const here = orbitalState(anchor, t);
  const hx = Math.cos(here.angle) * here.radius;
  const hz = Math.sin(here.angle) * here.radius;
  const tilt = ((body.axialTiltDeg ?? 18) * Math.PI) / 180;
  const toSky = (dx: number, dz: number, elevationBias: number): [number, number, number] => {
    const len = Math.hypot(dx, dz) || 1;
    const y = Math.max(0.12, Math.min(0.85, 0.3 + elevationBias + Math.sin(tilt) * 0.2));
    const s = Math.sqrt(1 - y * y);
    return [(dx / len) * s, y, (dz / len) * s];
  };
  const out: SkyBody[] = [];
  const starDist = Math.max(1, here.radius);
  out.push({
    id: 'star',
    dir: toSky(-hx, -hz, 0.25),
    angularRadius: Math.min(0.2, (0.012 * Math.max(0.3, sun.radiusSolar) * 30) / starDist),
    colorHex: sun.colorHex,
    kind: 'star',
  });
  if (parent) {
    out.push({
      id: parent.id,
      dir: toSky(1, 0.4, 0.15),
      angularRadius: parent.worldType === 'gas_giant' ? 0.32 : 0.16,
      colorHex: parent.worldType === 'gas_giant' ? '#d9c3a5' : BIOME_PALETTES[parent.biome].groundMid,
      kind: 'parent',
    });
  }
  for (const b of bodies) {
    if (b.parentId || b.id === anchor.id) continue;
    const s = orbitalState(b, t);
    const dx = Math.cos(s.angle) * s.radius - hx;
    const dz = Math.sin(s.angle) * s.radius - hz;
    const dist = Math.hypot(dx, dz);
    const size = (b.worldType === 'gas_giant' ? 1.8 : 1) * b.radius * 0.02 / Math.max(1, dist / 10);
    if (size < 0.002) continue;
    out.push({
      id: b.id,
      dir: toSky(dx, dz, 0),
      angularRadius: Number(size.toFixed(4)),
      colorHex: b.worldType === 'gas_giant' ? '#d9c3a5' : BIOME_PALETTES[b.biome].groundMid,
      kind: 'sibling',
    });
  }
  return out;
}

export function sunFor(cx: number, cy: number, sunIndex: number): SunInfo {
  return getSunInSystem(cx, cy, sunIndex);
}
