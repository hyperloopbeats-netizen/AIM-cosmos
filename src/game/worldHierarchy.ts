export const GENERATOR_VERSION = '3.0.0';

export type SpectralClassCode = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M';

export type CausalBiomeId =
  | 'polar_ice'
  | 'mountain_tundra'
  | 'river_valley'
  | 'temperate_forest'
  | 'rainforest'
  | 'wetland'
  | 'arid_basin'
  | 'volcanic_wastes'
  | 'obsidian_flats'
  | 'crystal_karst';

export type FloraArchetypeId =
  | 'spire_canopy'
  | 'slender_reed'
  | 'armored_shrub'
  | 'crystal_cluster'
  | 'broadleaf_grove'
  | 'lichen_mat'
  | 'mangrove_arch';

export type FaunaGuildId = 'herbivore' | 'predator' | 'glider' | 'amphibious';

export interface MacroPixelSeedInfo {
  x: number;
  y: number;
  seed: number;
  clusterName: string;
  spectralClass: SpectralClassCode;
  ageGyr: number;
  temperatureK: number;
  metallicity: number; // [Fe/H] approx -1.2 .. +0.6
  density: number;
  sunCount: number;
}

export interface OrbitalPlanetParams {
  planetSeed: number;
  pixelSeed: number;
  sunIndex: number;
  planetIdx: number;
  gravityG: number;
  axialTiltDeg: number;
  atmosphereDensity: number; // 0.05 .. 2.4
  waterTableLevel: number; // normalized -0.45 .. +0.45 relative to datum
  scaleMultiplier: number; // 20 .. 34 seamless 20x+ planetary scale
  radiationLevel: number; // 0.05 .. 1.0
  orbitalTempC: number;
  distFactor: number;
  generatorVersion: string;
}

export interface ContinentalCellInfo {
  continentSeed: number;
  cx: number;
  cy: number;
  plateId: number;
  plateElevation: number; // -0.6 .. +0.7
  ridgeStrength: number; // 0 .. 1
  basinDepth: number; // 0 .. 1
  rainShadowDirX: number;
  rainShadowDirY: number;
  drainageBasinId: number;
  lakePotential: number; // 0 .. 1
  soilBase: 'basalt' | 'obsidian' | 'granite' | 'silt' | 'sandstone' | 'permafrost';
}

export interface FloraPhysicsTraits {
  archetype: FloraArchetypeId;
  label: string;
  heightFactor: number; // 0.35 .. 2.4
  trunkSlenderness: number; // 0.4 .. 1.8 (higher = taller/thinner)
  armored: boolean;
  crystalline: boolean;
  bioluminescence: number; // 0 .. 1
  calorieDensity: number; // kcal/m^2 normalized 0.05 .. 1.0
  style: string;
  reason: string;
}

export interface FaunaGuildWeight {
  guild: FaunaGuildId;
  label: string;
  weight: number; // 0 .. 1
  habitatTag: string;
  reason: string;
}

export interface FaunaHabitatRules {
  habitatTags: string[];
  guilds: FaunaGuildWeight[];
  dominantGuild: FaunaGuildId;
  calorieSupport: number;
  summary: string;
}

export interface SoilComposition {
  silicate: number;
  mineral: number;
  organic: number;
  volcanic: number;
  primary: ContinentalCellInfo['soilBase'];
}

export interface LocalChunkData {
  generatorVersion: string;
  chunkKey: string;
  cx: number;
  cy: number;
  lx: number;
  ly: number;
  continentSeed: number;
  localSeed: number;
  latitude: number; // -1 .. +1
  elevation: number; // meters relative to datum (-140 .. +230)
  normalizedElevation: number; // -1 .. +1
  slopeDeg: number; // 0 .. 70
  isLake: boolean;
  isRiver: boolean;
  riverFlow: number; // 0 .. 1
  riverDownhillDir: { x: number; y: number };
  moisture: number; // 0 .. 1
  rainShadow: number; // 0 .. 1 (higher = drier leeward shadow)
  microTempC: number;
  soil: SoilComposition;
  habitatTags: string[];
  causalBiome: CausalBiomeId;
  causalBiomeLabel: string;
  biomeReason: string;
  flora: FloraPhysicsTraits;
  fauna: FaunaHabitatRules;
}

export interface HierarchyPlanetInput {
  systemX?: number;
  systemY?: number;
  sunIndex?: number;
  planetIndex?: number;
  seed?: number;
  planetSeed?: number;
  gravity?: number;
  gravityG?: number;
  axialTiltDeg?: number;
  atmosphereDensity?: number;
  waterTableLevel?: number;
  scaleMultiplier?: number;
  radiationLevel?: number;
  baseTempC?: number;
  orbitalTempC?: number;
}

export interface ChunkCoord {
  cx: number;
  cy: number;
  lx: number;
  ly: number;
}

export const CONTINENT_GRID_SPAN = 8;
export const LOCAL_CHUNKS_PER_CONTINENT = 8;

const CLUSTER_PREFIXES = [
  'Aurelia',
  'Vesper',
  'Caelum',
  'Lyra',
  'Orrery',
  'Nadir',
  'Helios',
  'Kestrel',
  'Sable',
  'Thalassa',
  'Cygnus',
  'Borealis',
];

const CLUSTER_SUFFIXES = [
  'Drift',
  'Expanse',
  'Reach',
  'Veil',
  'Arch',
  'Basin',
  'Spire',
  'Halo',
  'Crown',
  'Fold',
  'Rift',
  'Belt',
];

const BIOME_LABELS: Record<CausalBiomeId, string> = {
  polar_ice: 'Polar Ice',
  mountain_tundra: 'Mountain Tundra',
  river_valley: 'River Valley',
  temperate_forest: 'Temperate Forest',
  rainforest: 'High-Moisture Rainforest',
  wetland: 'Basin Wetland',
  arid_basin: 'Arid Rain-Shadow Basin',
  volcanic_wastes: 'Volcanic Wastes',
  obsidian_flats: 'Obsidian Flats',
  crystal_karst: 'Crystal Karst',
};

const SPECTRAL_TEMP_RANGES: Record<SpectralClassCode, [number, number]> = {
  O: [30000, 42000],
  B: [10500, 29000],
  A: [7500, 10000],
  F: [6000, 7400],
  G: [5200, 5950],
  K: [3700, 5150],
  M: [2400, 3650],
};

const SPECTRAL_AGE_RANGES: Record<SpectralClassCode, [number, number]> = {
  O: [0.004, 0.02],
  B: [0.02, 0.18],
  A: [0.15, 0.9],
  F: [0.8, 3.2],
  G: [1.5, 9.5],
  K: [2.5, 11.8],
  M: [3.2, 13.4],
};

/**
 * Pure 32-bit integer avalanche hash (Murmur3-inspired finalizer).
 * Deterministic across JS engines and platforms.
 */
export function hash32(value: number): number {
  let h = value | 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

export function hashStr(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return hash32(h);
}

/**
 * Combine a parent seed with any number of integer/string parts into a child sub-seed.
 */
export function subSeed(parentSeed: number, ...parts: Array<number | string>): number {
  let h = hash32(parentSeed ^ 0x9e3779b9);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const token = typeof p === 'string' ? hashStr(p) : hash32(Math.floor(p));
    h = hash32(Math.imul(h ^ token, 0x85ebca6b) + ((i + 1) * 0xc2b2ae35));
  }
  return h >>> 0;
}

export function seededUnit(seed: number): number {
  return (hash32(seed) >>> 0) / 4294967296;
}

export function seededRange(seed: number, min: number, max: number): number {
  return min + seededUnit(seed) * (max - min);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function wrapMod(n: number, mod: number): number {
  const m = n % mod;
  return m < 0 ? m + mod : m;
}

/** Smooth 2D value noise in [0, 1] keyed strictly by parentSeed. */
function smoothNoise2D(parentSeed: number, x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const n00 = seededUnit(subSeed(parentSeed, xi, yi, 11));
  const n10 = seededUnit(subSeed(parentSeed, xi + 1, yi, 11));
  const n01 = seededUnit(subSeed(parentSeed, xi, yi + 1, 11));
  const n11 = seededUnit(subSeed(parentSeed, xi + 1, yi + 1, 11));
  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

function fbm2D(parentSeed: number, x: number, y: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = 1;
  for (let o = 0; o < octaves; o++) {
    sum += smoothNoise2D(subSeed(parentSeed, o + 1, 29), x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

export function makeSectorCoord(
  systemX: number,
  systemY: number,
  sunIndex: number,
  planetIndex: number,
): string {
  return `${systemX}:${systemY}:${sunIndex}:${planetIndex}`;
}

export function makeChunkKey(cx: number, cy: number, lx: number, ly: number): string {
  return `${cx},${cy}:${lx},${ly}`;
}

export function parseChunkKey(key: string): ChunkCoord {
  const [cPart = '0,0', lPart = '0,0'] = key.split(':');
  const [cxStr = '0', cyStr = '0'] = cPart.split(',');
  const [lxStr = '0', lyStr = '0'] = lPart.split(',');
  return {
    cx: Number(cxStr) || 0,
    cy: Number(cyStr) || 0,
    lx: Number(lxStr) || 0,
    ly: Number(lyStr) || 0,
  };
}

/**
 * Tier 1: Macro Pixel (x, y) -> Cluster, Star Class, Age, Temperature, Metallicity.
 */
export function deriveMacroPixelSeed(x: number, y: number): MacroPixelSeedInfo {
  const seed = subSeed(0x41494d32, x, y, 'macro_pixel');
  const spectralRoll = seededUnit(subSeed(seed, 'spectral'));
  let spectralClass: SpectralClassCode = 'M';
  if (spectralRoll > 0.985) spectralClass = 'O';
  else if (spectralRoll > 0.955) spectralClass = 'B';
  else if (spectralRoll > 0.895) spectralClass = 'A';
  else if (spectralRoll > 0.785) spectralClass = 'F';
  else if (spectralRoll > 0.605) spectralClass = 'G';
  else if (spectralRoll > 0.365) spectralClass = 'K';

  const [tMin, tMax] = SPECTRAL_TEMP_RANGES[spectralClass];
  const [aMin, aMax] = SPECTRAL_AGE_RANGES[spectralClass];
  const temperatureK = Math.round(seededRange(subSeed(seed, 'temp'), tMin, tMax));
  const ageGyr = Number(seededRange(subSeed(seed, 'age'), aMin, aMax).toFixed(2));
  const metallicity = Number(seededRange(subSeed(seed, 'metal'), -1.1, 0.55).toFixed(2));

  // Cluster identity shared across 12x12 macro blocks for coherent galactic regions
  const clusterX = Math.floor(x / 12);
  const clusterY = Math.floor(y / 12);
  const clusterSeed = subSeed(0x434c5553, clusterX, clusterY);
  const prefix = CLUSTER_PREFIXES[clusterSeed % CLUSTER_PREFIXES.length];
  const suffix =
    CLUSTER_SUFFIXES[subSeed(clusterSeed, 'suffix') % CLUSTER_SUFFIXES.length];
  const clusterName = `${prefix} ${suffix}`;

  const density = Number(seededRange(subSeed(seed, 'density'), 0.25, 1.0).toFixed(2));
  const sunCount = Math.round(
    (1_200_000_000 + seededUnit(subSeed(seed, 'suns')) * 8_800_000_000) *
      (0.55 + density * 0.75),
  );

  return {
    x,
    y,
    seed,
    clusterName,
    spectralClass,
    ageGyr,
    temperatureK,
    metallicity,
    density,
    sunCount,
  };
}

/**
 * Tier 2: Orbital Seed hash(pixelSeed, sunIndex, planetIdx) -> Gravity, Axial Tilt,
 * Atmosphere Density, Water Table Level, Scale Multiplier (20x+ seamless).
 */
export function deriveOrbitalPlanetParams(
  pixelSeed: number,
  sunIndex: number,
  planetIdx: number,
  starTempK: number,
  starMetallicity: number,
): OrbitalPlanetParams {
  const planetSeed = subSeed(pixelSeed, 'orbit', sunIndex, planetIdx);
  const distFactor = clamp(0.18 + planetIdx * 0.16 + seededRange(subSeed(planetSeed, 'df'), -0.04, 0.08), 0.12, 1.55);

  const gravityG = Number(seededRange(subSeed(planetSeed, 'grav'), 0.28, 1.85).toFixed(2));
  const axialTiltDeg = Number(seededRange(subSeed(planetSeed, 'tilt'), 2, 48).toFixed(1));
  const metallicityBoost = clamp((starMetallicity + 1.1) / 1.65, 0, 1);
  const atmosphereDensity = Number(
    clamp(
      seededRange(subSeed(planetSeed, 'atmo'), 0.12, 1.95) * (0.72 + metallicityBoost * 0.55),
      0.08,
      2.35,
    ).toFixed(2),
  );

  // Star temp and orbit distance shape equilibrium temperature
  const starScale = clamp(starTempK / 5778, 0.48, 3.8);
  const rawTemp = 288 * Math.sqrt(starScale) / Math.pow(distFactor + 0.36, 0.62) - 273.15;
  const greenhouse = atmosphereDensity * 18;
  const orbitalTempC = Math.round(clamp(rawTemp + greenhouse, -185, 290));

  // Water table rises for temperate/high-atmo worlds and drops for scorching/airless ones
  const tempWindow = clamp(1 - Math.abs(orbitalTempC - 16) / 145, 0, 1);
  const waterTableLevel = Number(
    clamp(
      seededRange(subSeed(planetSeed, 'water'), -0.38, 0.24) + tempWindow * 0.26 - (orbitalTempC > 105 ? 0.28 : 0),
      -0.45,
      0.42,
    ).toFixed(2),
  );

  // Seamless 20x+ planetary scale multiplier derived deterministically per world
  const scaleMultiplier = Number(
    seededRange(subSeed(planetSeed, 'scale'), 20, 32).toFixed(1),
  );

  const radiationLevel = Number(
    clamp(
      (starTempK / 11000) * (1 / (distFactor + 0.35)) * (1.28 - atmosphereDensity * 0.35) +
        seededRange(subSeed(planetSeed, 'rad'), 0, 0.22),
      0.05,
      1.0,
    ).toFixed(2),
  );

  return {
    planetSeed,
    pixelSeed,
    sunIndex,
    planetIdx,
    gravityG,
    axialTiltDeg,
    atmosphereDensity,
    waterTableLevel,
    scaleMultiplier,
    radiationLevel,
    orbitalTempC,
    distFactor: Number(distFactor.toFixed(2)),
    generatorVersion: GENERATOR_VERSION,
  };
}

/**
 * Tier 3: Continental Grid hash(planetSeed, cx, cy) -> Tectonic plates, mountain ridges,
 * drainage basins, lake beds, prevailing wind / rain shadow vector.
 */
export function deriveContinentalCell(
  planetSeed: number,
  cxRaw: number,
  cyRaw: number,
  gravityG = 1.0,
  waterTableLevel = 0.05,
): ContinentalCellInfo {
  const cx = wrapMod(Math.floor(cxRaw), CONTINENT_GRID_SPAN);
  const cy = clamp(Math.floor(cyRaw), 0, CONTINENT_GRID_SPAN - 1);
  const continentSeed = subSeed(planetSeed, 'continent', cx, cy);

  const plateId = Math.floor(
    fbm2D(subSeed(planetSeed, 'plates'), cx * 0.65, cy * 0.65, 2) * 6,
  );
  const plateElevBase = seededRange(subSeed(planetSeed, 'plate_elev', plateId), -0.35, 0.45);
  const plateJitter = seededRange(subSeed(continentSeed, 'elev_j'), -0.22, 0.25);
  // Lower gravity allows taller tectonic uplift and sharper ridges
  const gravRelief = clamp(1.22 - gravityG * 0.25, 0.72, 1.38);
  const plateElevation = clamp((plateElevBase + plateJitter) * gravRelief, -0.65, 0.72);

  // Check neighbor plate difference for tectonic collision ridges
  const nEast = Math.floor(
    fbm2D(subSeed(planetSeed, 'plates'), wrapMod(cx + 1, CONTINENT_GRID_SPAN) * 0.65, cy * 0.65, 2) * 6,
  );
  const nSouth = Math.floor(
    fbm2D(subSeed(planetSeed, 'plates'), cx * 0.65, clamp(cy + 1, 0, CONTINENT_GRID_SPAN - 1) * 0.65, 2) * 6,
  );
  const boundaryBonus = (nEast !== plateId ? 0.34 : 0) + (nSouth !== plateId ? 0.22 : 0);
  const ridgeStrength = Number(
    clamp(
      (boundaryBonus + seededRange(subSeed(continentSeed, 'ridge'), 0.08, 0.58)) * gravRelief,
      0.08,
      1.0,
    ).toFixed(2),
  );

  const basinDepth = Number(
    clamp(
      seededRange(subSeed(continentSeed, 'basin'), 0.12, 0.92) - Math.max(0, plateElevation) * 0.55,
      0.05,
      1.0,
    ).toFixed(2),
  );

  // Prevailing wind flows west->east (with mild latitude wobble); mountains block it
  const windAngle = seededRange(subSeed(planetSeed, 'wind'), -0.38, 0.38);
  const rainShadowDirX = Number(Math.cos(windAngle).toFixed(3));
  const rainShadowDirY = Number(Math.sin(windAngle).toFixed(3));

  const drainageBasinId = subSeed(planetSeed, 'drainage', Math.floor(cx / 2), Math.floor(cy / 2)) % 16;
  const lakePotential = Number(
    clamp(basinDepth * 0.72 + (waterTableLevel + 0.45) * 0.52, 0.02, 1.0).toFixed(2),
  );

  const soilRoll = seededUnit(subSeed(continentSeed, 'soil'));
  const latitude = Math.abs((cy + 0.5) / CONTINENT_GRID_SPAN * 2 - 1);
  let soilBase: ContinentalCellInfo['soilBase'] = 'granite';
  if (latitude > 0.78) soilBase = 'permafrost';
  else if (ridgeStrength > 0.72 && soilRoll > 0.55) soilBase = 'obsidian';
  else if (plateElevation > 0.25 && soilRoll < 0.38) soilBase = 'basalt';
  else if (basinDepth > 0.62 && waterTableLevel > -0.05) soilBase = 'silt';
  else if (soilRoll > 0.65) soilBase = 'sandstone';

  return {
    continentSeed,
    cx,
    cy,
    plateId,
    plateElevation: Number(plateElevation.toFixed(3)),
    ridgeStrength,
    basinDepth,
    rainShadowDirX,
    rainShadowDirY,
    drainageBasinId,
    lakePotential,
    soilBase,
  };
}

/**
 * Helper to compute raw elevation at continuous global grid coords (gx, gy)
 * so river paths & rain shadows can genuinely sample upwind ridges and downhill neighbors.
 */
function sampleRawHeightNorm(
  planetSeed: number,
  gx: number,
  gy: number,
  gravityG: number,
  waterTableLevel: number,
): number {
  const span = CONTINENT_GRID_SPAN * LOCAL_CHUNKS_PER_CONTINENT;
  const wgx = wrapMod(gx, span);
  const wgy = clamp(gy, 0, span - 1);
  const cx = Math.floor(wgx / LOCAL_CHUNKS_PER_CONTINENT);
  const cy = Math.floor(wgy / LOCAL_CHUNKS_PER_CONTINENT);
  const cell = deriveContinentalCell(planetSeed, cx, cy, gravityG, waterTableLevel);

  const localDetail = fbm2D(subSeed(planetSeed, 'terrain_detail'), wgx * 0.14, wgy * 0.14, 3);
  const ridgeNoise = 1 - Math.abs(fbm2D(subSeed(planetSeed, 'ridge_noise'), wgx * 0.09, wgy * 0.09, 2) * 2 - 1);
  const ridgePeak = Math.pow(ridgeNoise, 2.2) * cell.ridgeStrength * 0.78;
  const basinCarve = (1 - smoothNoise2D(subSeed(planetSeed, 'basin_carve'), wgx * 0.11, wgy * 0.11)) * cell.basinDepth * 0.56;

  return clamp(cell.plateElevation + (localDetail - 0.5) * 0.55 + ridgePeak - basinCarve, -0.95, 0.98);
}

/**
 * Map a unit 3D surface normal direction to the active deterministic (cx, cy, lx, ly) chunk.
 * Wraps cleanly across the entire spherical world in O(1) time.
 */
export function worldDirToChunk(dir: { x: number; y: number; z: number }): ChunkCoord {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const nx = dir.x / len;
  const ny = clamp(dir.y / len, -1, 1);
  const nz = dir.z / len;

  const lon = Math.atan2(nz, nx); // -PI .. PI
  const u = (lon + Math.PI) / (2 * Math.PI); // 0 .. 1
  const lat = Math.asin(ny); // -PI/2 .. PI/2
  const v = (lat + Math.PI / 2) / Math.PI; // 0 .. 1

  const span = CONTINENT_GRID_SPAN * LOCAL_CHUNKS_PER_CONTINENT;
  const gx = wrapMod(Math.floor(u * span), span);
  const gy = clamp(Math.floor(v * span), 0, span - 1);

  return {
    cx: Math.floor(gx / LOCAL_CHUNKS_PER_CONTINENT),
    cy: Math.floor(gy / LOCAL_CHUNKS_PER_CONTINENT),
    lx: gx % LOCAL_CHUNKS_PER_CONTINENT,
    ly: gy % LOCAL_CHUNKS_PER_CONTINENT,
  };
}

/**
 * Resolve complete orbital params from a PlanetInfo-like object without storing maps.
 */
export function resolveHierarchyPlanetParams(
  planet: HierarchyPlanetInput,
  starTempK = 5778,
): OrbitalPlanetParams {
  const sysX = planet.systemX ?? 0;
  const sysY = planet.systemY ?? 0;
  const sunIdx = planet.sunIndex ?? 0;
  const pIdx = planet.planetIndex ?? 0;
  const macro = deriveMacroPixelSeed(sysX, sysY);
  const derived = deriveOrbitalPlanetParams(
    macro.seed,
    sunIdx,
    pIdx,
    starTempK || macro.temperatureK,
    macro.metallicity,
  );
  return {
    ...derived,
    planetSeed: planet.planetSeed ?? planet.seed ?? derived.planetSeed,
    gravityG: planet.gravityG ?? planet.gravity ?? derived.gravityG,
    axialTiltDeg: planet.axialTiltDeg ?? derived.axialTiltDeg,
    atmosphereDensity: planet.atmosphereDensity ?? derived.atmosphereDensity,
    waterTableLevel: planet.waterTableLevel ?? derived.waterTableLevel,
    scaleMultiplier: planet.scaleMultiplier ?? derived.scaleMultiplier,
    radiationLevel: planet.radiationLevel ?? derived.radiationLevel,
    orbitalTempC: planet.orbitalTempC ?? planet.baseTempC ?? derived.orbitalTempC,
  };
}

/**
 * Tier 4 + 4-Step Causal Generation Chain:
 * 1. Geology & Hydrology (elevation, slope, lakes, downhill rivers, rain shadows)
 * 2. Biome from Climate (latitude, elevation, moisture, starTempK)
 * 3. Flora from Biome Physics (Bio-Forge rules)
 * 4. Fauna from Flora Calorie Density & Terrain Geometry (Habitat rules)
 */
export function deriveLocalChunk(
  planet: HierarchyPlanetInput,
  cxRaw: number,
  cyRaw: number,
  lxRaw: number,
  lyRaw: number,
  starTempK = 5778,
): LocalChunkData {
  const orbital = resolveHierarchyPlanetParams(planet, starTempK);
  const cx = wrapMod(Math.floor(cxRaw), CONTINENT_GRID_SPAN);
  const cy = clamp(Math.floor(cyRaw), 0, CONTINENT_GRID_SPAN - 1);
  const lx = wrapMod(Math.floor(lxRaw), LOCAL_CHUNKS_PER_CONTINENT);
  const ly = wrapMod(Math.floor(lyRaw), LOCAL_CHUNKS_PER_CONTINENT);

  const cell = deriveContinentalCell(
    orbital.planetSeed,
    cx,
    cy,
    orbital.gravityG,
    orbital.waterTableLevel,
  );
  const localSeed = subSeed(cell.continentSeed, 'local_chunk', lx, ly);
  const key = makeChunkKey(cx, cy, lx, ly);

  const span = CONTINENT_GRID_SPAN * LOCAL_CHUNKS_PER_CONTINENT;
  const gx = cx * LOCAL_CHUNKS_PER_CONTINENT + lx;
  const gy = cy * LOCAL_CHUNKS_PER_CONTINENT + ly;
  const latitude = clamp((gy + 0.5) / span * 2 - 1, -1, 1);
  const absLat = Math.abs(latitude);

  // ---- STEP 1: Geology & Hydrology ----
  const hCenter = sampleRawHeightNorm(orbital.planetSeed, gx, gy, orbital.gravityG, orbital.waterTableLevel);
  const hE = sampleRawHeightNorm(orbital.planetSeed, gx + 1, gy, orbital.gravityG, orbital.waterTableLevel);
  const hW = sampleRawHeightNorm(orbital.planetSeed, gx - 1, gy, orbital.gravityG, orbital.waterTableLevel);
  const hN = sampleRawHeightNorm(orbital.planetSeed, gx, gy - 1, orbital.gravityG, orbital.waterTableLevel);
  const hS = sampleRawHeightNorm(orbital.planetSeed, gx, gy + 1, orbital.gravityG, orbital.waterTableLevel);

  const elevation = Math.round(Math.tanh(hCenter * 1.3) * 215);
  const normalizedElevation = Number(hCenter.toFixed(3));
  const gradX = (hE - hW) * 0.5;
  const gradY = (hS - hN) * 0.5;
  const slopeMag = Math.hypot(gradX, gradY);
  const slopeDeg = Number(clamp((Math.atan(slopeMag * 4.5) * 180) / Math.PI, 0, 72).toFixed(1));

  // Lake sits in any basin below water table level
  const isLake = hCenter < orbital.waterTableLevel - 0.04;

  // Downhill steepest descent vector (drives river direction)
  const neighbors = [
    { dx: 1, dy: 0, h: hE },
    { dx: -1, dy: 0, h: hW },
    { dx: 0, dy: -1, h: hN },
    { dx: 0, dy: 1, h: hS },
  ];
  let bestDown = { dx: 0, dy: 0, drop: 0 };
  for (const n of neighbors) {
    const drop = hCenter - n.h;
    if (drop > bestDown.drop) {
      bestDown = { dx: n.dx, dy: n.dy, drop };
    }
  }
  const uphillMax = Math.max(hE, hW, hN, hS) - hCenter;

  // Rain shadow: trace 1..4 cells upwind; tall ridges dry out leeward basins
  const windX = cell.rainShadowDirX;
  const windY = cell.rainShadowDirY;
  let upwindPeak = hCenter;
  for (let step = 1; step <= 4; step++) {
    const uh = sampleRawHeightNorm(
      orbital.planetSeed,
      Math.round(gx - windX * step),
      Math.round(gy - windY * step),
      orbital.gravityG,
      orbital.waterTableLevel,
    );
    if (uh > upwindPeak) upwindPeak = uh;
  }
  const ridgeBarrier = Math.max(0, upwindPeak - hCenter);
  const rainShadow = Number(clamp(ridgeBarrier * 1.65, 0, 1).toFixed(2));

  // Base atmospheric moisture rises with water table, atmosphere density, and equator proximity
  const latMoisture = 0.25 + (1 - Math.abs(absLat - 0.12)) * 0.45;
  const baseMoisture =
    latMoisture +
    (orbital.waterTableLevel + 0.35) * 0.38 +
    (orbital.atmosphereDensity - 0.6) * 0.12 -
    rainShadow * 0.62 -
    Math.max(0, hCenter - 0.35) * 0.28 +
    seededRange(subSeed(localSeed, 'moist_var'), -0.07, 0.07);

  // Rivers form in downhill drainage troughs fed by moisture & uphill catchments
  const catchment = Math.max(0, uphillMax) * 2.4 + (1 - Math.abs(hCenter - orbital.waterTableLevel)) * 0.25;
  const riverFlow = Number(
    clamp(
      !isLake && bestDown.drop > 0.025 && baseMoisture > 0.28
        ? (baseMoisture * 0.55 + catchment * 0.45) - 0.28
        : 0,
      0,
      1,
    ).toFixed(2),
  );
  const isRiver = !isLake && riverFlow >= 0.34;
  const moisture = Number(
    clamp(baseMoisture + (isLake ? 0.35 : 0) + (isRiver ? 0.24 : 0), 0.02, 1.0).toFixed(2),
  );

  // Local micro-temperature derived from orbital temp, starTempK, axial tilt, latitude & elevation lapse
  const tiltFactor = 1 + (orbital.axialTiltDeg / 45) * 0.28;
  const latDrop = absLat * 46 * tiltFactor;
  const elevDrop = Math.max(0, elevation) * 0.14;
  const starDelta = clamp((starTempK - 5778) / 1400, -6, 18);
  const microTempC = Math.round(orbital.orbitalTempC + starDelta - latDrop - elevDrop);

  // Soil composition from continental substrate + hydrology + local noise
  const volcanicBias =
    orbital.orbitalTempC > 72 || cell.soilBase === 'obsidian' || cell.soilBase === 'basalt'
      ? clamp(0.35 + (orbital.orbitalTempC > 80 ? 0.25 : 0) + orbital.radiationLevel * 0.18, 0, 0.85)
      : seededRange(subSeed(localSeed, 'volc'), 0.04, 0.22);
  const organicBias = clamp(moisture * (microTempC > -4 && microTempC < 52 ? 0.65 : 0.15), 0.02, 0.72);
  const mineralBias = clamp(0.18 + cell.ridgeStrength * 0.35 + orbital.radiationLevel * 0.18, 0.1, 0.75);
  const soilSum = volcanicBias + organicBias + mineralBias + 0.28;
  const soil: SoilComposition = {
    silicate: Number((0.28 / soilSum).toFixed(2)),
    mineral: Number((mineralBias / soilSum).toFixed(2)),
    organic: Number((organicBias / soilSum).toFixed(2)),
    volcanic: Number((volcanicBias / soilSum).toFixed(2)),
    primary: cell.soilBase,
  };

  // ---- STEP 2: Biome from Climate ----
  let causalBiome: CausalBiomeId = 'temperate_forest';
  let biomeReason = 'Balanced moisture and moderate elevation support canopy growth.';
  if ((absLat > 0.74 && microTempC < -2) || (microTempC < -20 && elevation < 75)) {
    causalBiome = 'polar_ice';
    biomeReason = `High latitude (${Math.round(absLat * 90)}°) and ${microTempC}°C freeze surface water.`;
  } else if (elevation > 82 || (elevation > 50 && microTempC < 4)) {
    causalBiome = 'mountain_tundra';
    biomeReason = `High elevation (${elevation}m) drops micro-climate to ${microTempC}°C.`;
  } else if (cell.soilBase === 'obsidian' && (orbital.radiationLevel > 0.45 || microTempC > 48)) {
    causalBiome = 'obsidian_flats';
    biomeReason = `Obsidian crust with ${Math.round(orbital.radiationLevel * 100)}% radiation inhibits soft soil.`;
  } else if (soil.volcanic > 0.42 && microTempC > 45) {
    causalBiome = 'volcanic_wastes';
    biomeReason = `Volcanic substrate (${Math.round(soil.volcanic * 100)}%) and heat (${microTempC}°C) bake terrain.`;
  } else if (orbital.radiationLevel > 0.62 && soil.mineral > 0.3) {
    causalBiome = 'crystal_karst';
    biomeReason = `High radiation (${Math.round(orbital.radiationLevel * 100)}%) & mineral rock crystallize formations.`;
  } else if (isLake || (moisture > 0.78 && slopeDeg < 12 && elevation < 28)) {
    causalBiome = 'wetland';
    biomeReason = `Basin flooding (${Math.round(moisture * 100)}% moisture, ${slopeDeg}° slope) creates saturated wetlands.`;
  } else if (isRiver && moisture >= 0.45) {
    causalBiome = 'river_valley';
    biomeReason = `Downhill river channel (${Math.round(riverFlow * 100)}% flow) feeds fertile silt banks.`;
  } else if (moisture < 0.34 || rainShadow > 0.48) {
    causalBiome = 'arid_basin';
    biomeReason = rainShadow > 0.42
      ? `Leeward rain shadow (${Math.round(rainShadow * 100)}%) blocks upwind moisture.`
      : `Low moisture (${Math.round(moisture * 100)}%) forms an arid drainage basin.`;
  } else if (moisture > 0.68 && microTempC >= 12) {
    causalBiome = 'rainforest';
    biomeReason = `High moisture (${Math.round(moisture * 100)}%) and warm ${microTempC}°C air drive dense canopy.`;
  }

  // ---- STEP 3: Flora (Bio-Forge Rules from Biome Physics) ----
  let flora: FloraPhysicsTraits;
  const lowGrav = orbital.gravityG < 0.85;
  const highRad = orbital.radiationLevel > 0.56;
  const volcanicRock = causalBiome === 'obsidian_flats' || causalBiome === 'volcanic_wastes' || soil.volcanic > 0.4;

  if (highRad || causalBiome === 'crystal_karst') {
    flora = {
      archetype: 'crystal_cluster',
      label: 'Crystalline Flora',
      heightFactor: Number(clamp(0.55 + (1 - orbital.gravityG) * 0.25, 0.4, 0.95).toFixed(2)),
      trunkSlenderness: 0.75,
      armored: true,
      crystalline: true,
      bioluminescence: Number(clamp(0.55 + orbital.radiationLevel * 0.4, 0.4, 1).toFixed(2)),
      calorieDensity: Number(clamp(0.18 + moisture * 0.22, 0.12, 0.45).toFixed(2)),
      style: 'Faceted low-lying crystal fronds',
      reason: `High radiation (${Math.round(orbital.radiationLevel * 100)}%) favors crystalline silica armor.`,
    };
  } else if (volcanicRock) {
    flora = {
      archetype: 'armored_shrub',
      label: 'Armored Basalt Shrub',
      heightFactor: Number(clamp(0.45 + moisture * 0.3, 0.35, 0.85).toFixed(2)),
      trunkSlenderness: 0.48,
      armored: true,
      crystalline: false,
      bioluminescence: 0.35,
      calorieDensity: Number(clamp(0.2 + moisture * 0.28, 0.14, 0.48).toFixed(2)),
      style: 'Low armored basalt-plated dome',
      reason: `Volcanic/obsidian rock requires thick armored low-lying flora.`,
    };
  } else if (lowGrav && moisture >= 0.58) {
    flora = {
      archetype: 'spire_canopy',
      label: 'Low-G Spire Canopy',
      heightFactor: Number(clamp(1.65 + (1.0 - orbital.gravityG) * 0.95, 1.5, 2.4).toFixed(2)),
      trunkSlenderness: Number(clamp(1.35 + (1.0 - orbital.gravityG) * 0.55, 1.25, 1.85).toFixed(2)),
      armored: false,
      crystalline: false,
      bioluminescence: Number(clamp(0.32 + moisture * 0.28, 0.25, 0.78).toFixed(2)),
      calorieDensity: Number(clamp(0.7 + moisture * 0.28, 0.62, 1.0).toFixed(2)),
      style: 'Tall thin hydraulic spires',
      reason: `Low gravity (${orbital.gravityG}g) + high moisture (${Math.round(moisture * 100)}%) grows tall thin trunks.`,
    };
  } else if (causalBiome === 'wetland' || causalBiome === 'river_valley') {
    flora = {
      archetype: isLake || causalBiome === 'wetland' ? 'mangrove_arch' : 'slender_reed',
      label: isLake || causalBiome === 'wetland' ? 'Hydro-Mangrove Arch' : 'Riverbank Reed Canopy',
      heightFactor: Number(clamp(1.1 + (lowGrav ? 0.35 : 0) + moisture * 0.35, 0.95, 1.95).toFixed(2)),
      trunkSlenderness: Number(clamp(1.05 + (lowGrav ? 0.35 : 0), 0.9, 1.55).toFixed(2)),
      armored: false,
      crystalline: false,
      bioluminescence: 0.42,
      calorieDensity: Number(clamp(0.68 + moisture * 0.26, 0.6, 0.96).toFixed(2)),
      style: 'Flexible stilt-root water flora',
      reason: `Saturated basin (${Math.round(moisture * 100)}% moisture) supports stilt-rooted calorie-rich flora.`,
    };
  } else if (causalBiome === 'polar_ice' || causalBiome === 'mountain_tundra' || causalBiome === 'arid_basin') {
    flora = {
      archetype: 'lichen_mat',
      label: causalBiome === 'arid_basin' ? 'Xerophyte Spine Mat' : 'Tundra Lichen Mat',
      heightFactor: Number(clamp(0.38 + moisture * 0.28, 0.35, 0.72).toFixed(2)),
      trunkSlenderness: 0.62,
      armored: causalBiome === 'arid_basin',
      crystalline: causalBiome === 'polar_ice',
      bioluminescence: 0.22,
      calorieDensity: Number(clamp(0.1 + moisture * 0.26, 0.08, 0.38).toFixed(2)),
      style: 'Hugging ground-mat flora',
      reason: `${BIOME_LABELS[causalBiome]} limits canopy height and favors water-retaining mats.`,
    };
  } else {
    flora = {
      archetype: 'broadleaf_grove',
      label: 'Temperate Broadleaf',
      heightFactor: Number(clamp(1.0 + (lowGrav ? 0.3 : 0) + moisture * 0.25, 0.85, 1.65).toFixed(2)),
      trunkSlenderness: Number(clamp(0.85 + (lowGrav ? 0.3 : 0), 0.75, 1.35).toFixed(2)),
      armored: false,
      crystalline: false,
      bioluminescence: 0.28,
      calorieDensity: Number(clamp(0.55 + moisture * 0.32, 0.48, 0.9).toFixed(2)),
      style: 'Layered canopy groves',
      reason: `Moderate ${orbital.gravityG}g gravity and ${Math.round(moisture * 100)}% moisture sustain broad canopies.`,
    };
  }

  // ---- STEP 4: Fauna (Habitat Rules from Flora Calorie Density & Terrain Geometry) ----
  const habitatTags: string[] = [];
  if (isLake) habitatTags.push('lake_shoreline', 'deep_basin');
  if (isRiver) habitatTags.push('river_corridor', 'freshwater');
  if (slopeDeg >= 18 || elevation >= 65) habitatTags.push('cliff_ledge', 'high_ridge');
  if (rainShadow >= 0.45) habitatTags.push('rain_shadow');
  if (flora.calorieDensity >= 0.62) habitatTags.push('high_calorie_browse');
  if (flora.armored || flora.crystalline) habitatTags.push('mineral_cover');
  if (orbital.gravityG < 0.85) habitatTags.push('low_g_updraft');
  if (habitatTags.length === 0) habitatTags.push('open_plain');

  const herbivoreW = clamp(0.15 + flora.calorieDensity * 0.85 - (slopeDeg > 35 ? 0.25 : 0), 0.08, 1.0);
  const predatorW = clamp(0.12 + herbivoreW * 0.58 + (habitatTags.includes('mineral_cover') ? 0.14 : 0), 0.1, 0.92);
  const gliderW = clamp(
    0.08 + (slopeDeg > 16 || elevation > 55 ? 0.46 : 0) + (orbital.gravityG < 0.9 ? (1.1 - orbital.gravityG) * 0.55 : 0.08),
    0.06,
    0.98,
  );
  const amphibiousW = clamp(
    0.04 + (isLake ? 0.72 : 0) + (isRiver ? 0.42 : 0) + (causalBiome === 'wetland' ? 0.48 : 0),
    0.04,
    0.98,
  );

  const guilds: FaunaGuildWeight[] = [
    {
      guild: 'herbivore',
      label: 'Grazers / Herbivores',
      weight: Number(herbivoreW.toFixed(2)),
      habitatTag: 'high_calorie_browse',
      reason: `Calorie density ${Math.round(flora.calorieDensity * 100)}% sustains herds.`,
    },
    {
      guild: 'predator',
      label: 'Corridor Predators',
      weight: Number(predatorW.toFixed(2)),
      habitatTag: 'prey_corridor',
      reason: `Tracks herbivore density (${Math.round(herbivoreW * 100)}%) across cover.`,
    },
    {
      guild: 'glider',
      label: 'Ridge Gliders / Flyers',
      weight: Number(gliderW.toFixed(2)),
      habitatTag: 'cliff_ledge',
      reason:
        slopeDeg > 16 || orbital.gravityG < 0.9
          ? `${slopeDeg}° cliffs & ${orbital.gravityG}g gravity favor aerial gliding.`
          : 'Flat terrain and heavier gravity limit soaring niches.',
    },
    {
      guild: 'amphibious',
      label: 'Shoreline Amphibians',
      weight: Number(amphibiousW.toFixed(2)),
      habitatTag: 'lake_shoreline',
      reason:
        isLake || isRiver || causalBiome === 'wetland'
          ? 'Standing water and riverbanks create amphibious nesting zones.'
          : 'Inland dry zone restricts amphibious spawning.',
    },
  ];

  const dominantGuild = [...guilds].sort((a, b) => b.weight - a.weight)[0].guild;

  const fauna: FaunaHabitatRules = {
    habitatTags,
    guilds,
    dominantGuild,
    calorieSupport: flora.calorieDensity,
    summary: guilds
      .filter((g) => g.weight >= 0.42)
      .map((g) => g.label.split(' ')[0])
      .join(' · ') || 'Sparse Scavengers',
  };

  return {
    generatorVersion: GENERATOR_VERSION,
    chunkKey: key,
    cx,
    cy,
    lx,
    ly,
    continentSeed: cell.continentSeed,
    localSeed,
    latitude: Number(latitude.toFixed(3)),
    elevation,
    normalizedElevation,
    slopeDeg,
    isLake,
    isRiver,
    riverFlow,
    riverDownhillDir: { x: bestDown.dx, y: bestDown.dy },
    moisture,
    rainShadow,
    microTempC,
    soil,
    habitatTags,
    causalBiome,
    causalBiomeLabel: BIOME_LABELS[causalBiome],
    biomeReason,
    flora,
    fauna,
  };
}

/**
 * Flat O(1) active chunk streaming helper.
 * Holds only the active chunk (and optional previous key check) without allocating a world map.
 */
export function getActiveChunkWindow(
  planet: HierarchyPlanetInput,
  playerDir: { x: number; y: number; z: number },
  starTempK = 5778,
): LocalChunkData {
  const { cx, cy, lx, ly } = worldDirToChunk(playerDir);
  return deriveLocalChunk(planet, cx, cy, lx, ly, starTempK);
}

/**
 * Compare leeward vs windward moisture along a continental ridge for diagnostics/UI.
 */
export function computeBiomeLabel(biome: CausalBiomeId): string {
  return BIOME_LABELS[biome];
}
