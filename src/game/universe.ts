import type {
  BiomeType,
  PlanetInfo,
  ResourceId,
  SpectralClass,
  StarSystemInfo,
  SunInfo,
} from './types';
import { createDefaultAtmosphere, createDefaultFlora, createDefaultTerrain } from './generators';
import {
  GENERATOR_VERSION,
  deriveMacroPixelSeed,
  deriveOrbitalPlanetParams,
} from './worldHierarchy';

// Deterministic integer hash (splitmix32 variant) supporting arbitrarily large signed coordinates.
export function hashCoords(x: number, y: number, salt = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}

export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SYLLABLES_A = [
  'Ae', 'Vex', 'Or', 'Kael', 'Zyn', 'Sol', 'Thal', 'Nyx', 'Cyr', 'Val',
  'Iri', 'Lyr', 'Dra', 'Qen', 'Mir', 'Bel', 'Hel', 'Vor', 'Tal', 'Sar',
  'Eos', 'Kov', 'Pel', 'Ryn', 'Xan', 'Umb', 'Ast', 'Fen', 'Cor', 'Oph',
];
const SYLLABLES_B = [
  'ta', 'ri', 'on', 'en', 'va', 'li', 'os', 'um', 'ar', 'ek',
  'is', 'un', 'al', 'or', 'el', 'za', 'na', 'xi', 'th', 'ro',
];
const SYLLABLES_C = [
  'is', 'os', 'an', 'ea', 'ix', 'on', 'ar', 'us', 'ia', 'en',
  'or', 'yx', 'ae', 'um', 'prime', 'minor', 'nexus', 'core', 'spire', 'reach',
];

export const SPECTRAL_META: Record<SpectralClass, { tempMin: number; tempMax: number; color: string; corona: string; weight: number }> = {
  O: { tempMin: 30000, tempMax: 48000, color: '#a5c8ff', corona: '#60a5fa', weight: 0.03 },
  B: { tempMin: 10000, tempMax: 29999, color: '#cad8ff', corona: '#818cf8', weight: 0.08 },
  A: { tempMin: 7500, tempMax: 9999, color: '#f2f5ff', corona: '#bae6fd', weight: 0.14 },
  F: { tempMin: 6000, tempMax: 7499, color: '#fff4d6', corona: '#fde68a', weight: 0.18 },
  G: { tempMin: 5200, tempMax: 5999, color: '#ffe3a3', corona: '#fbbf24', weight: 0.22 },
  K: { tempMin: 3700, tempMax: 5199, color: '#ffc082', corona: '#f97316', weight: 0.20 },
  M: { tempMin: 2400, tempMax: 3699, color: '#ff8a65', corona: '#ef4444', weight: 0.15 },
};

const SPECTRAL_ORDER: SpectralClass[] = ['O', 'B', 'A', 'F', 'G', 'K', 'M'];

function pickSpectral(r: number): SpectralClass {
  let acc = 0;
  for (const cls of SPECTRAL_ORDER) {
    acc += SPECTRAL_META[cls].weight;
    if (r <= acc) return cls;
  }
  return 'G';
}

export function generateName(seed: number, numericSuffix?: number): string {
  const rng = createRng(seed);
  const a = SYLLABLES_A[Math.floor(rng() * SYLLABLES_A.length)];
  const b = rng() > 0.35 ? SYLLABLES_B[Math.floor(rng() * SYLLABLES_B.length)] : '';
  const c = SYLLABLES_C[Math.floor(rng() * SYLLABLES_C.length)];
  const base = `${a}${b}${c}`;
  if (numericSuffix !== undefined) {
    return `${base}-${numericSuffix}`;
  }
  return base;
}

// Smooth value noise for macro cosmic filament structure across infinite pixel space
function hash2f(ix: number, iy: number): number {
  return hashCoords(ix, iy, 9913) / 4294967296;
}

export function cosmicFilamentDensity(x: number, y: number): number {
  const scale = 0.045;
  const px = x * scale;
  const py = y * scale;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2f(ix, iy);
  const b = hash2f(ix + 1, iy);
  const c = hash2f(ix, iy + 1);
  const d = hash2f(ix + 1, iy + 1);
  const n1 = a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;

  // Secondary spiral arm ridge
  const angle = Math.atan2(y, x);
  const dist = Math.hypot(x, y);
  const spiral = 0.5 + 0.5 * Math.sin(angle * 3 - Math.log(1 + dist * 0.12) * 3.4);
  return Math.min(1, Math.max(0.08, n1 * 0.65 + spiral * 0.35));
}

export function getStarSystem(cx: number, cy: number): StarSystemInfo {
  const x = Math.trunc(cx);
  const y = Math.trunc(cy);
  const seed = hashCoords(x, y, 4242);
  const rng = createRng(seed);
  const density = cosmicFilamentDensity(x, y);
  const dominantClass = pickSpectral(rng());
  const meta = SPECTRAL_META[dominantClass];

  // Each 1 pixel star system contains 1 billion to 12 billion suns
  const baseBillions = 1.0 + density * 9.5 + rng() * 1.5;
  const sunCount = Math.floor(baseBillions * 1_000_000_000);
  const anomalyLevel = Number((rng() * 0.65 + (density > 0.72 ? 0.35 : 0.05)).toFixed(3));
  const sectorX = Math.floor(x / 100);
  const sectorY = Math.floor(y / 100);

  const macro = deriveMacroPixelSeed(x, y);

  return {
    cx: x,
    cy: y,
    seed,
    name: `${generateName(seed)} Cluster`,
    sunCount,
    dominantClass,
    density,
    anomalyLevel,
    colorHex: meta.color,
    luminosity: 0.4 + density * 0.6,
    sectorLabel: `S[${sectorX},${sectorY}]`,
    ageGyr: macro.ageGyr,
    temperatureK: macro.temperatureK,
    metallicity: macro.metallicity,
    generatorVersion: GENERATOR_VERSION,
  };
}

export function getSunInSystem(cx: number, cy: number, sunIndex: number): SunInfo {
  const sys = getStarSystem(cx, cy);
  const clampedIndex = ((Math.trunc(sunIndex) % sys.sunCount) + sys.sunCount) % sys.sunCount;
  const seed = hashCoords(sys.cx ^ (clampedIndex * 31), sys.cy ^ (clampedIndex >>> 5), clampedIndex);
  const rng = createRng(seed);
  const spectralClass = rng() < 0.45 ? sys.dominantClass : pickSpectral(rng());
  const meta = SPECTRAL_META[spectralClass];
  const temperatureK = Math.round(meta.tempMin + rng() * (meta.tempMax - meta.tempMin));
  const massSolar = Number((0.4 + rng() * (spectralClass === 'O' ? 18 : spectralClass === 'B' ? 8 : 2.1)).toFixed(2));
  const radiusSolar = Number((0.6 + rng() * (spectralClass === 'O' ? 6.5 : 2.2)).toFixed(2));
  const planetCount = 3 + Math.floor(rng() * 8); // 3 to 10 planets

  return {
    systemX: sys.cx,
    systemY: sys.cy,
    sunIndex: clampedIndex,
    seed,
    name: `${generateName(seed, (clampedIndex % 997) + 1)}`,
    spectralClass,
    temperatureK,
    radiusSolar,
    massSolar,
    colorHex: meta.color,
    coronaHex: meta.corona,
    planetCount,
  };
}

const BIOME_LIST: BiomeType[] = [
  'obsidian',
  'verdant',
  'cryo',
  'amber',
  'pelagic',
  'volcanic',
  'crystalline',
  'fungal',
];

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

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function getPlanetsForSun(cx: number, cy: number, sunIndex: number): PlanetInfo[] {
  const sys = getStarSystem(cx, cy);
  const sun = getSunInSystem(cx, cy, sunIndex);
  const macro = deriveMacroPixelSeed(sys.cx, sys.cy);
  const planets: PlanetInfo[] = [];

  for (let i = 0; i < sun.planetCount; i++) {
    const pSeed = hashCoords(sun.seed, i + 1, 7771);
    const rng = createRng(pSeed);
    const orbital = deriveOrbitalPlanetParams(
      macro.seed,
      sun.sunIndex,
      i,
      sun.temperatureK,
      macro.metallicity,
    );

    // Inner planets hotter, outer planets colder
    const distFactor = (i + 1) / sun.planetCount;
    let biome: BiomeType;
    if (distFactor < 0.22) {
      biome = rng() < 0.65 ? 'volcanic' : 'amber';
    } else if (distFactor > 0.78) {
      biome = rng() < 0.6 ? 'cryo' : 'obsidian';
    } else if (distFactor > 0.35 && distFactor < 0.68) {
      const midBiomes: BiomeType[] = ['verdant', 'pelagic', 'fungal', 'crystalline', 'amber'];
      biome = midBiomes[Math.floor(rng() * midBiomes.length)];
    } else {
      biome = BIOME_LIST[Math.floor(rng() * BIOME_LIST.length)];
    }

    const orbitDistance = 12 + i * 8.5 + rng() * 2.5;
    const radius = 0.85 + rng() * 1.95;
    const orbitSpeed = 0.32 / Math.sqrt(orbitDistance / 10);
    const eccentricity = Number((rng() * 0.08).toFixed(3));
    const inclination = Number(((rng() - 0.5) * 0.14).toFixed(3));
    const initialAngle = rng() * Math.PI * 2;
    const tempBase = (sun.temperatureK / 5778) * 180 * (1 - distFactor * 1.15);
    const tempC = Math.round(tempBase + (rng() - 0.5) * 50);
    const gravityG = orbital.gravityG;
    const hasRings = rng() > 0.68 || (biome === 'crystalline' && rng() > 0.35);
    const ringColors = ['#d6c7a9', '#8cc2e3', '#c4b5fd', '#eab308', '#94a3b8'];
    const ringColorHex = ringColors[Math.floor(rng() * ringColors.length)];
    const moonCount = Math.floor(rng() * 4);
    const [primaryResource, secondaryResource] = BIOME_RESOURCES[biome];

    const terrain = createDefaultTerrain(pSeed, biome);
    terrain.seaLevel = Math.max(-0.4, Math.min(0.14, orbital.waterTableLevel));
    const atmosphere = createDefaultAtmosphere(pSeed ^ 0x9e3779b9, biome, tempC);
    atmosphere.density = Math.min(1, Math.max(0.1, orbital.atmosphereDensity * 0.5));
    const flora = createDefaultFlora(pSeed ^ 0x85ebca6b, biome);

    planets.push({
      id: `${sun.systemX}:${sun.systemY}:${sun.sunIndex}:${i}`,
      systemX: sun.systemX,
      systemY: sun.systemY,
      sunIndex: sun.sunIndex,
      planetIndex: i,
      seed: pSeed,
      name: `${sun.name} ${ROMAN[i] ?? i + 1}`,
      biome,
      radius,
      orbitDistance,
      orbitSpeed,
      eccentricity,
      inclination,
      initialAngle,
      gravityG,
      tempC,
      hasRings,
      ringColorHex,
      moonCount,
      primaryResource,
      secondaryResource,
      terrain,
      atmosphere,
      flora,
      axialTiltDeg: orbital.axialTiltDeg,
      atmosphereDensity: orbital.atmosphereDensity,
      waterTableLevel: orbital.waterTableLevel,
      scaleMultiplier: orbital.scaleMultiplier,
      radiationLevel: orbital.radiationLevel,
      planetSeed: orbital.planetSeed,
      generatorVersion: GENERATOR_VERSION,
    });
  }

  return planets;
}

export function formatBillions(count: number): string {
  if (count >= 1_000_000_000) {
    return `${(count / 1_000_000_000).toFixed(2)}B`;
  }
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1)}M`;
  }
  return count.toLocaleString();
}

export function distanceBetweenSystems(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}
