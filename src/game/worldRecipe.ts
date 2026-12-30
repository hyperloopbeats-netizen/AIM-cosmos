import type { BiomeType, ResourceId } from './types';
import type { OrbitalPlanetParams } from './worldHierarchy';
import { seededUnit, subSeed } from './worldHierarchy';

/**
 * One recipe for every planet. Before this, getPlanetsForSun rolled the biome,
 * temperature and size with its own dice while worldHierarchy derived a second,
 * causal set of numbers that only fed HUD labels, so a "verdant" world could
 * read -120 °C and every planet was the same 1,120 m sphere.
 *
 * Now the orbital parameters (star temperature, orbit distance, atmosphere,
 * water table, gravity, radiation) decide biome, temperature, resources and
 * surface radius, and the orbit view, surface and HUD all read the result.
 */

/** Surface radius before this change, in metres. Planets with 1 G land near it. */
export const BASE_SURFACE_RADIUS_M = 1120;
export const MIN_SURFACE_RADIUS_M = 840;
export const MAX_SURFACE_RADIUS_M = 1680;

export interface PlanetRecipe {
  biome: BiomeType;
  tempC: number;
  gravityG: number;
  surfaceRadiusM: number;
  /** Size of the planet in the orbit view, scaled from surfaceRadiusM. */
  orbitRadius: number;
  primaryResource: ResourceId;
  secondaryResource: ResourceId;
  /** 0..1, from temperature extremes, radiation and thin air. */
  hazardLevel: number;
}

const BIOME_RESOURCES: Record<BiomeType, [ResourceId, ResourceId]> = {
  obsidian: ['ferrite', 'darkmatter'],
  verdant: ['biopolymer', 'silicate'],
  cryo: ['helium3', 'xenocrystal'],
  amber: ['silicate', 'ferrite'],
  pelagic: ['helium3', 'biopolymer'],
  volcanic: ['ferrite', 'aetherium'],
  crystalline: ['xenocrystal', 'voidshard'],
  fungal: ['biopolymer', 'aetherium'],
};

export function biomeResources(biome: BiomeType): [ResourceId, ResourceId] {
  return BIOME_RESOURCES[biome];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Picks the biome from climate. Each band is causal; a small seeded roll only
 * breaks ties inside a band so neighbouring worlds don't all look alike.
 */
export function chooseBiome(orbital: OrbitalPlanetParams, metallicity = 0): BiomeType {
  const t = orbital.orbitalTempC;
  const water = orbital.waterTableLevel;
  const air = orbital.atmosphereDensity;
  const rad = orbital.radiationLevel;
  const roll = seededUnit(subSeed(orbital.planetSeed, 'biome_tiebreak'));

  if (t >= 150) return 'volcanic';
  if (t >= 70) return water < -0.05 || roll < 0.55 ? 'amber' : 'volcanic';
  if (t <= -70) return air < 0.4 ? 'obsidian' : 'cryo';
  if (t <= -12) return air < 0.25 && roll < 0.5 ? 'obsidian' : 'cryo';

  // Temperate band, -12 .. 70 °C
  if (rad >= 0.75 || (metallicity > 0.25 && roll < 0.3)) return 'crystalline';
  if (air < 0.22) return 'obsidian';
  if (water >= 0.2) return 'pelagic';
  if (water <= -0.22) return 'amber';
  if (air >= 1.35 && t >= 5) return 'fungal';
  return roll < 0.18 ? 'fungal' : 'verdant';
}

/** Constant-density worlds: heavier means bigger. Kept within 0.75x..1.5x of the old size. */
export function surfaceRadiusFor(orbital: OrbitalPlanetParams): number {
  const raw = 56 * orbital.scaleMultiplier * (0.7 + 0.3 * orbital.gravityG);
  return Math.round(clamp(raw, MIN_SURFACE_RADIUS_M, MAX_SURFACE_RADIUS_M));
}

export function orbitRadiusFor(surfaceRadiusM: number): number {
  const t = (surfaceRadiusM - MIN_SURFACE_RADIUS_M) / (MAX_SURFACE_RADIUS_M - MIN_SURFACE_RADIUS_M);
  return Number((0.85 + clamp(t, 0, 1) * 1.95).toFixed(3));
}

export function hazardFor(orbital: OrbitalPlanetParams): number {
  const thermal = Math.abs(orbital.orbitalTempC - 18) / 220;
  const thinAir = orbital.atmosphereDensity < 0.3 ? (0.3 - orbital.atmosphereDensity) * 0.8 : 0;
  return Number(clamp(thermal + orbital.radiationLevel * 0.35 + thinAir, 0.05, 1).toFixed(2));
}

export function derivePlanetRecipe(orbital: OrbitalPlanetParams, metallicity = 0): PlanetRecipe {
  const biome = chooseBiome(orbital, metallicity);
  const [primaryResource, secondaryResource] = biomeResources(biome);
  const surfaceRadiusM = surfaceRadiusFor(orbital);
  return {
    biome,
    tempC: orbital.orbitalTempC,
    gravityG: orbital.gravityG,
    surfaceRadiusM,
    orbitRadius: orbitRadiusFor(surfaceRadiusM),
    primaryResource,
    secondaryResource,
    hazardLevel: hazardFor(orbital),
  };
}
