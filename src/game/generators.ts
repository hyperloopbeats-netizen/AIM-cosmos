import type {
  AtmosphereConfig,
  BiomeType,
  FloraConfig,
  FloraStyle,
  TerrainConfig,
} from './types';

function hash2d(ix: number, iz: number, seed: number): number {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface BiomePalette {
  label: string;
  groundLow: string;
  groundMid: string;
  groundHigh: string;
  groundPeak: string;
  waterHex: string;
  accentHex: string;
  skyHue: number;
  mieHue: number;
  floraHue: number;
  floraAccent: number;
  floraStyle: FloraStyle;
}

export const BIOME_PALETTES: Record<BiomeType, BiomePalette> = {
  obsidian: {
    label: 'Obsidian Basalt',
    groundLow: '#11151d',
    groundMid: '#232b38',
    groundHigh: '#3d4859',
    groundPeak: '#8a99ad',
    waterHex: '#0b1929',
    accentHex: '#a78bfa',
    skyHue: 232,
    mieHue: 280,
    floraHue: 268,
    floraAccent: 196,
    floraStyle: 'crystalline',
  },
  verdant: {
    label: 'Verdant Biosphere',
    groundLow: '#1d362d',
    groundMid: '#2e573b',
    groundHigh: '#635c49',
    groundPeak: '#d6e2e8',
    waterHex: '#10445e',
    accentHex: '#4ade80',
    skyHue: 204,
    mieHue: 42,
    floraHue: 138,
    floraAccent: 162,
    floraStyle: 'canopy',
  },
  cryo: {
    label: 'Cryo Glacier',
    groundLow: '#2b435c',
    groundMid: '#587fa3',
    groundHigh: '#9ec0db',
    groundPeak: '#eaf4fc',
    waterHex: '#15344f',
    accentHex: '#38bdf8',
    skyHue: 208,
    mieHue: 185,
    floraHue: 192,
    floraAccent: 224,
    floraStyle: 'spindle',
  },
  amber: {
    label: 'Amber Dunes',
    groundLow: '#4a2e1a',
    groundMid: '#8a562a',
    groundHigh: '#c4864b',
    groundPeak: '#edd0a8',
    waterHex: '#2c4c57',
    accentHex: '#f59e0b',
    skyHue: 28,
    mieHue: 44,
    floraHue: 42,
    floraAccent: 18,
    floraStyle: 'bulb',
  },
  pelagic: {
    label: 'Pelagic Atoll',
    groundLow: '#0e3547',
    groundMid: '#2a636e',
    groundHigh: '#8c9c7d',
    groundPeak: '#dce3d5',
    waterHex: '#0c4f6e',
    accentHex: '#2dd4bf',
    skyHue: 194,
    mieHue: 164,
    floraHue: 168,
    floraAccent: 194,
    floraStyle: 'coral',
  },
  volcanic: {
    label: 'Volcanic Caldera',
    groundLow: '#1f1614',
    groundMid: '#3d251d',
    groundHigh: '#693c28',
    groundPeak: '#c95c26',
    waterHex: '#9c2f0c',
    accentHex: '#f97316',
    skyHue: 14,
    mieHue: 32,
    floraHue: 16,
    floraAccent: 48,
    floraStyle: 'spindle',
  },
  crystalline: {
    label: 'Crystalline Shelf',
    groundLow: '#1e243b',
    groundMid: '#38466e',
    groundHigh: '#6f7ca6',
    groundPeak: '#cbe8f7',
    waterHex: '#152d52',
    accentHex: '#22d3ee',
    skyHue: 218,
    mieHue: 178,
    floraHue: 186,
    floraAccent: 295,
    floraStyle: 'crystalline',
  },
  fungal: {
    label: 'Fungal Hollow',
    groundLow: '#261f33',
    groundMid: '#3e3352',
    groundHigh: '#6e5c78',
    groundPeak: '#b89ec4',
    waterHex: '#1f364d',
    accentHex: '#e879f9',
    skyHue: 274,
    mieHue: 320,
    floraHue: 300,
    floraAccent: 165,
    floraStyle: 'bulb',
  },
};

export function createDefaultTerrain(seed: number, biome: BiomeType): TerrainConfig {
  const rng = seeded(seed);
  return {
    seed: seed >>> 0,
    ruggedness: Number((0.35 + rng() * 0.55).toFixed(2)),
    tectonicRidge: Number((0.2 + rng() * 0.6).toFixed(2)),
    craterDensity: Number((0.1 + rng() * 0.65).toFixed(2)),
    terraceStrength: Number((rng() * 0.5).toFixed(2)),
    seaLevel: Number((-0.12 + rng() * 0.24).toFixed(2)),
    biome,
    heightScale: Math.round(9 + rng() * 12),
  };
}

export function createDefaultAtmosphere(seed: number, biome: BiomeType, tempC = 12): AtmosphereConfig {
  const rng = seeded(seed);
  const pal = BIOME_PALETTES[biome];
  return {
    seed: seed >>> 0,
    density: Number((0.35 + rng() * 0.55).toFixed(2)),
    rayleighHue: Math.round((pal.skyHue + (rng() - 0.5) * 28 + 360) % 360),
    mieTintHue: Math.round((pal.mieHue + (rng() - 0.5) * 32 + 360) % 360),
    cloudCover: Number((0.15 + rng() * 0.7).toFixed(2)),
    windSpeed: Number((0.2 + rng() * 0.65).toFixed(2)),
    auroraIntensity: Number((biome === 'cryo' || biome === 'obsidian' || rng() > 0.65 ? 0.35 + rng() * 0.6 : rng() * 0.25).toFixed(2)),
    pressureAtm: Number((0.35 + rng() * 1.9).toFixed(2)),
    hazardLevel: Number((Math.min(1, Math.max(0.05, Math.abs(tempC - 18) / 220 + rng() * 0.2))).toFixed(2)),
  };
}

export function createDefaultFlora(seed: number, biome: BiomeType): FloraConfig {
  const rng = seeded(seed);
  const pal = BIOME_PALETTES[biome];
  const styles: FloraStyle[] = ['spindle', 'fern', 'crystalline', 'canopy', 'bulb', 'coral'];
  return {
    seed: seed >>> 0,
    style: rng() < 0.7 ? pal.floraStyle : styles[Math.floor(rng() * styles.length)],
    density: Number((0.28 + rng() * 0.62).toFixed(2)),
    branchAngle: Math.round(20 + rng() * 48),
    heightScale: Number((0.75 + rng() * 0.95).toFixed(2)),
    bioluminescence: Number((biome === 'fungal' || biome === 'crystalline' || biome === 'obsidian' ? 0.55 + rng() * 0.45 : 0.1 + rng() * 0.45).toFixed(2)),
    hue: Math.round((pal.floraHue + (rng() - 0.5) * 36 + 360) % 360),
    accentHue: Math.round((pal.floraAccent + (rng() - 0.5) * 40 + 360) % 360),
    sporeDrift: Number((0.15 + rng() * 0.7).toFixed(2)),
  };
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2d(ix, iz, seed);
  const b = hash2d(ix + 1, iz, seed);
  const c = hash2d(ix, iz + 1, seed);
  const d = hash2d(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise2D(x * freq, z * freq, seed + i * 101) * 2 - 1);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return value / norm;
}

// 1) TERRAIN GENERATOR: Multi-octave fBM + domain warp + ridged multifractal + crater carving + terraces
// Guarantees a flat landing apron around (0, 0) so the player ship & spawn stay flush and unobstructed.
export function sampleTerrainHeight(x: number, z: number, cfg: TerrainConfig): number {
  const s = cfg.seed | 0;
  const freq = 0.022 + cfg.ruggedness * 0.028;

  // Domain warp
  const wx = fbm(x * 0.018, z * 0.018, s + 17, 2) * 14 * cfg.ruggedness;
  const wz = fbm(x * 0.018 + 31.4, z * 0.018 - 19.7, s + 53, 2) * 14 * cfg.ruggedness;

  const base = fbm((x + wx) * freq, (z + wz) * freq, s, 4);
  const ridgeRaw = 1 - Math.abs(fbm((x - wx * 0.4) * freq * 1.15, (z + wz * 0.4) * freq * 1.15, s + 211, 3));
  const ridge = ridgeRaw * ridgeRaw * cfg.tectonicRidge;

  let h = base * (0.65 + cfg.ruggedness * 0.55) + ridge * 0.85;

  // Terracing
  if (cfg.terraceStrength > 0.01) {
    const levels = 6;
    const stepped = Math.round(h * levels) / levels;
    h = h * (1 - cfg.terraceStrength * 0.65) + stepped * (cfg.terraceStrength * 0.65);
  }

  // Deterministic crater carving
  if (cfg.craterDensity > 0.05) {
    const cell = 28;
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    const ch = hash2d(cx, cz, s + 997);
    if (ch < cfg.craterDensity * 0.72) {
      const centerX = (cx + 0.25 + hash2d(cx, cz, s + 131) * 0.5) * cell;
      const centerZ = (cz + 0.25 + hash2d(cx, cz, s + 193) * 0.5) * cell;
      const r = 4.5 + hash2d(cx, cz, s + 311) * 6.5;
      const d = Math.hypot(x - centerX, z - centerZ) / r;
      if (d < 1.25) {
        const bowl = Math.max(0, 1 - d * d) * -0.45;
        const rim = Math.exp(-Math.pow((d - 0.92) * 5.2, 2)) * 0.18;
        h += bowl + rim;
      }
    }
  }

  // Smooth landing clearing around origin (ship sits at (0, 0, -6))
  const distFromCenter = Math.hypot(x, z + 2);
  const clearingMask = Math.min(1, Math.max(0, (distFromCenter - 11) / 14));
  const smoothClearing = clearingMask * clearingMask * (3 - 2 * clearingMask);

  // Perimeter rim lift so outdoor horizon reads naturally enclosed by distant ridges
  const rimLift = Math.max(0, (distFromCenter - 58) / 40);
  const rimAdd = rimLift * rimLift * 0.9;

  // Custom Terrain Designer sculpt grid offset (32x32 covering -80..80 on X and Z)
  const sculptOffset = cfg.sculptGrid ? sampleSculptOffset(x, z, cfg.sculptGrid) : 0;

  return (h * cfg.heightScale + rimAdd * cfg.heightScale * 0.55) * smoothClearing + sculptOffset * smoothClearing;
}

export const SCULPT_GRID_SIZE = 32;
export const TERRAIN_HALF_SPAN = 80;

export function createEmptySculptGrid(): number[] {
  return new Array(SCULPT_GRID_SIZE * SCULPT_GRID_SIZE).fill(0);
}

export function sampleSculptOffset(x: number, z: number, grid: number[]): number {
  if (!grid || grid.length !== SCULPT_GRID_SIZE * SCULPT_GRID_SIZE) return 0;
  const u = Math.max(0, Math.min(1, (x + TERRAIN_HALF_SPAN) / (TERRAIN_HALF_SPAN * 2))) * (SCULPT_GRID_SIZE - 1);
  const v = Math.max(0, Math.min(1, (z + TERRAIN_HALF_SPAN) / (TERRAIN_HALF_SPAN * 2))) * (SCULPT_GRID_SIZE - 1);
  const x0 = Math.floor(u);
  const z0 = Math.floor(v);
  const x1 = Math.min(SCULPT_GRID_SIZE - 1, x0 + 1);
  const z1 = Math.min(SCULPT_GRID_SIZE - 1, z0 + 1);
  const tx = u - x0;
  const tz = v - z0;
  const a = grid[z0 * SCULPT_GRID_SIZE + x0] ?? 0;
  const b = grid[z0 * SCULPT_GRID_SIZE + x1] ?? 0;
  const c = grid[z1 * SCULPT_GRID_SIZE + x0] ?? 0;
  const d = grid[z1 * SCULPT_GRID_SIZE + x1] ?? 0;
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

export type SculptBrushMode = 'raise' | 'lower' | 'flatten' | 'crater' | 'ridge' | 'smooth';

export function applySculptBrush(
  grid: number[] | undefined,
  normX: number, // 0..1
  normZ: number, // 0..1
  mode: SculptBrushMode,
  radius = 3.2,
  strength = 1.6
): number[] {
  const next = grid && grid.length === SCULPT_GRID_SIZE * SCULPT_GRID_SIZE
    ? grid.slice()
    : createEmptySculptGrid();
  const cx = normX * (SCULPT_GRID_SIZE - 1);
  const cz = normZ * (SCULPT_GRID_SIZE - 1);
  const r2 = radius * radius;
  const clamp = (v: number) => Math.max(-14, Math.min(16, Number(v.toFixed(2))));

  const avgCenter = (() => {
    const icx = Math.round(Math.max(0, Math.min(SCULPT_GRID_SIZE - 1, cx)));
    const icz = Math.round(Math.max(0, Math.min(SCULPT_GRID_SIZE - 1, cz)));
    return next[icz * SCULPT_GRID_SIZE + icx] ?? 0;
  })();

  for (let gz = 0; gz < SCULPT_GRID_SIZE; gz++) {
    for (let gx = 0; gx < SCULPT_GRID_SIZE; gx++) {
      const dx = gx - cx;
      const dz = gz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > r2) continue;
      const t = Math.sqrt(d2) / Math.max(0.001, radius);
      const falloff = (1 - t * t) * (1 - t * t);
      const idx = gz * SCULPT_GRID_SIZE + gx;
      const cur = next[idx];

      if (mode === 'raise') {
        next[idx] = clamp(cur + strength * falloff);
      } else if (mode === 'lower') {
        next[idx] = clamp(cur - strength * falloff);
      } else if (mode === 'flatten') {
        next[idx] = clamp(cur + (avgCenter - cur) * Math.min(1, falloff * 0.65));
      } else if (mode === 'crater') {
        const bowl = t < 0.72 ? -strength * 1.4 * (1 - (t / 0.72) ** 2) : 0;
        const rim = Math.exp(-Math.pow((t - 0.8) * 6.5, 2)) * strength * 0.75;
        next[idx] = clamp(cur + bowl + rim);
      } else if (mode === 'ridge') {
        const spine = Math.exp(-Math.pow(dx * 0.65, 2)) * falloff;
        next[idx] = clamp(cur + strength * 1.35 * spine);
      } else if (mode === 'smooth') {
        let sum = 0;
        let count = 0;
        for (let oz = -1; oz <= 1; oz++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = gx + ox;
            const nz = gz + oz;
            if (nx >= 0 && nx < SCULPT_GRID_SIZE && nz >= 0 && nz < SCULPT_GRID_SIZE) {
              sum += next[nz * SCULPT_GRID_SIZE + nx];
              count++;
            }
          }
        }
        next[idx] = clamp(cur + (sum / count - cur) * Math.min(1, falloff * 0.7));
      }
    }
  }
  return next;
}

export const TERRAIN_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<TerrainConfig>;
}> = [
  { id: 'canyon', label: 'Canyon Mesa', patch: { ruggedness: 0.72, tectonicRidge: 0.78, terraceStrength: 0.82, craterDensity: 0.15, seaLevel: -0.25, heightScale: 20 } },
  { id: 'archipelago', label: 'Archipelago', patch: { ruggedness: 0.58, tectonicRidge: 0.32, terraceStrength: 0.15, craterDensity: 0.12, seaLevel: 0.18, heightScale: 16 } },
  { id: 'crater', label: 'Crater Basin', patch: { ruggedness: 0.44, tectonicRidge: 0.25, terraceStrength: 0.1, craterDensity: 0.92, seaLevel: -0.35, heightScale: 15 } },
  { id: 'spires', label: 'Spire Valley', patch: { ruggedness: 0.88, tectonicRidge: 0.95, terraceStrength: 0.2, craterDensity: 0.22, seaLevel: -0.2, heightScale: 24 } },
  { id: 'plateau', label: 'Flat Outpost', patch: { ruggedness: 0.22, tectonicRidge: 0.12, terraceStrength: 0.65, craterDensity: 0.05, seaLevel: -0.45, heightScale: 7 } },
];

// 2) ATMOSPHERE GENERATOR: Converts optical knobs into physical sky/fog/scattering colors
export interface AtmosphereOptics {
  skyZenithHex: string;
  skyHorizonHex: string;
  sunGlowHex: string;
  fogHex: string;
  fogDensity: number;
  cloudOpacity: number;
  auroraHex: string;
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (hue < 60) { r = c; g = x; }
  else if (hue < 120) { r = x; g = c; }
  else if (hue < 180) { g = c; b = x; }
  else if (hue < 240) { g = x; b = c; }
  else if (hue < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function computeAtmosphereOptics(cfg: AtmosphereConfig): AtmosphereOptics {
  const skyZenithHex = hslToHex(cfg.rayleighHue, 0.55, 0.08 + cfg.density * 0.08);
  const skyHorizonHex = hslToHex(
    (cfg.rayleighHue * 0.55 + cfg.mieTintHue * 0.45) % 360,
    0.45,
    0.20 + cfg.density * 0.14
  );
  const sunGlowHex = hslToHex(cfg.mieTintHue, 0.85, 0.68);
  const fogHex = hslToHex(cfg.rayleighHue, 0.35, 0.12 + cfg.density * 0.09);
  const fogDensity = 0.0045 + cfg.density * 0.011;
  const cloudOpacity = cfg.cloudCover * 0.72;
  const auroraHex = hslToHex((cfg.rayleighHue + 135) % 360, 0.88, 0.62);
  return { skyZenithHex, skyHorizonHex, sunGlowHex, fogHex, fogDensity, cloudOpacity, auroraHex };
}

// 3) PLANT LIFE (FLORA) GENERATOR: Produces grounded specimen placement specs
export interface FloraInstanceSpec {
  x: number;
  z: number;
  y: number;
  scale: number;
  rotationY: number;
  leanX: number;
  leanZ: number;
  hueOffset: number;
  emissiveBoost: number;
}

export function generateFloraInstances(
  flora: FloraConfig,
  terrain: TerrainConfig,
  maxCount = 96
): FloraInstanceSpec[] {
  const rng = seeded(flora.seed);
  const targetCount = Math.max(8, Math.round(maxCount * flora.density));
  const out: FloraInstanceSpec[] = [];
  let attempts = 0;

  while (out.length < targetCount && attempts < targetCount * 6) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const radius = 13 + Math.sqrt(rng()) * 56;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 2;
    const y = sampleTerrainHeight(x, z, terrain);
    // Avoid submerging under sea level
    if (y < terrain.seaLevel * terrain.heightScale - 0.6) continue;
    // Keep front walk corridor open right near ship ramp
    if (Math.abs(x) < 4 && z > -2 && z < 16) continue;

    out.push({
      x,
      z,
      y,
      scale: (0.75 + rng() * 0.55) * flora.heightScale,
      rotationY: rng() * Math.PI * 2,
      leanX: (rng() - 0.5) * 0.16,
      leanZ: (rng() - 0.5) * 0.16,
      hueOffset: (rng() - 0.5) * 0.08,
      emissiveBoost: 0.4 + rng() * 0.6,
    });
  }

  return out;
}

export interface ResourceNodeSpec {
  id: number;
  x: number;
  z: number;
  y: number;
  isPrimary: boolean;
  scale: number;
  rotationY: number;
  maxAmount: number;
}

export function generateResourceNodes(terrain: TerrainConfig, count = 24): ResourceNodeSpec[] {
  const rng = seeded(terrain.seed ^ 0x517cc1b7);
  const nodes: ResourceNodeSpec[] = [];
  for (let i = 0; i < count; i++) {
    // Frame starter veins cleanly left/right of parked ship
    const isNear = i < 4;
    const nearAngles = [0.35, Math.PI - 0.35, -0.58, Math.PI + 0.52];
    const angle = isNear ? nearAngles[i] : (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.32;
    const dist = isNear ? 11 + i * 2.1 : 17 + rng() * 38;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist + 4;
    const y = sampleTerrainHeight(x, z, terrain);
    // Guarantee abundant single primary resource on every planet (~85% primary mega-veins)
    const isPrimary = i < 4 ? true : i % 7 !== 6;
    nodes.push({
      id: i,
      x,
      z,
      y,
      isPrimary,
      scale: (isPrimary ? 1.05 : 0.85) + rng() * 0.65,
      rotationY: rng() * Math.PI * 2,
      maxAmount: isPrimary ? 160 + Math.floor(rng() * 120) : 65 + Math.floor(rng() * 45),
    });
  }
  return nodes;
}

// === MASSIVE 20x ROUND PLANETOID SEAMLESS SPHERICAL GENERATORS ===
export const WORLD_SCALE_MULTIPLIER = 20;
export const PLANET_RADIUS = 56 * WORLD_SCALE_MULTIPLIER; // 1120m radius (20x scale!)

function fbm3D(x: number, y: number, z: number, seed: number): number {
  // Seam-free triplanar blended fBM on the unit sphere
  const a = fbm(x * 1.4 + y * 0.85, z * 1.4 - y * 0.7, seed, 3);
  const b = fbm(y * 1.5 - z * 0.65, x * 1.3 + z * 0.75, seed + 71, 3);
  const c = fbm(z * 1.45 + x * 0.55, y * 1.4 - x * 0.8, seed + 139, 3);
  return (a + b + c) / 3;
}

// Deterministic crater centers on the unit sphere
function sampleSphereCraters(dx: number, dy: number, dz: number, cfg: TerrainConfig): number {
  if (cfg.craterDensity <= 0.05) return 0;
  const rng = seeded(cfg.seed ^ 0x2c1b3c6d);
  const count = Math.round(6 + cfg.craterDensity * 14);
  let delta = 0;
  for (let i = 0; i < count; i++) {
    const theta = 0.38 + rng() * (Math.PI - 0.55); // keep north pole ship pad clean
    const phi = rng() * Math.PI * 2;
    const cx = Math.sin(theta) * Math.cos(phi);
    const cy = Math.cos(theta);
    const cz = Math.sin(theta) * Math.sin(phi);
    const rAng = 0.09 + rng() * 0.14;
    const dot = Math.max(-1, Math.min(1, dx * cx + dy * cy + dz * cz));
    const ang = Math.acos(dot);
    if (ang < rAng * 1.3) {
      const t = ang / rAng;
      if (t < 0.82) delta -= (1 - (t / 0.82) ** 2) * 0.24 * cfg.craterDensity;
      delta += Math.exp(-Math.pow((t - 0.92) * 6.0, 2)) * 0.14 * cfg.craterDensity;
    }
  }
  return delta;
}

/**
 * Rotation that carries the north pole (0, 1, 0) onto `site`, applied to `n`.
 * Used for landing sites: the ship's pad stays at the pole, and the landscape
 * that surrounds it comes from the chosen site.
 */
export function rotatePoleToSite(
  nx: number,
  ny: number,
  nz: number,
  site: [number, number, number],
): [number, number, number] {
  const sl = Math.hypot(site[0], site[1], site[2]) || 1;
  const tx = site[0] / sl;
  const ty = site[1] / sl;
  const tz = site[2] / sl;
  // Axis = up × target, angle = acos(up · target) (Rodrigues' formula).
  let ax = tz;
  let az = -tx;
  const sinA = Math.hypot(ax, az);
  const cosA = ty;
  if (sinA < 1e-9) return cosA > 0 ? [nx, ny, nz] : [nx, -ny, -nz];
  ax /= sinA;
  az /= sinA;
  // k = (ax, 0, az); v' = v cos + (k × v) sin + k (k·v)(1 − cos)
  const kx = ax;
  const kz = az;
  const crossX = -kz * ny; // k × v with ky = 0
  const crossY = kz * nx - kx * nz;
  const crossZ = kx * ny;
  const dot = kx * nx + kz * nz;
  return [
    nx * cosA + crossX * sinA + kx * dot * (1 - cosA),
    ny * cosA + crossY * sinA,
    nz * cosA + crossZ * sinA + kz * dot * (1 - cosA),
  ];
}

export function samplePlanetoidHeight(dx: number, dy: number, dz: number, cfg: TerrainConfig): number {
  const len = Math.hypot(dx, dy, dz) || 1;
  // The pad (flat plateau under the ship) and sculpt grid stay at the pole; the landscape
  // itself is sampled from the chosen landing site.
  const polarNy = dy / len;
  const [nx, ny, nz] = cfg.siteDir
    ? rotatePoleToSite(dx / len, dy / len, dz / len, cfg.siteDir)
    : [dx / len, dy / len, dz / len];

  const s = cfg.seed | 0;
  // Macro continental + massive mountain & deep lake basin frequencies across the 20x world
  const macroFreq = 2.4 + cfg.ruggedness * 2.1;
  const detailFreq = 9.5 + cfg.ruggedness * 4.5;
  const macro = fbm3D(nx * macroFreq, ny * macroFreq, nz * macroFreq, s);
  const detail = fbm3D(nx * detailFreq, ny * detailFreq, nz * detailFreq, s + 197);
  const ridgeRaw = 1 - Math.abs(fbm3D(nx * macroFreq * 1.65, ny * macroFreq * 1.65, nz * macroFreq * 1.65, s + 313));
  const mountainPeak = Math.pow(Math.max(0, ridgeRaw), 2.1) * (1.25 + cfg.tectonicRidge * 1.45);
  // fbm3D returns [-1, 1] centered at 0: negative macro pockets carve deep abyssal lakes (-125m), positive macro builds continents & highlands.
  const basinMask = macro < -0.16 ? -Math.pow((-0.16 - macro) / 0.84, 1.35) * 2.1 : 0;

  let h = (macro + 0.12) * (0.95 + cfg.ruggedness * 0.65) + mountainPeak + basinMask + detail * 0.24;

  if (cfg.terraceStrength > 0.01) {
    const levels = 7;
    const stepped = Math.round(h * levels) / levels;
    h = h * (1 - cfg.terraceStrength * 0.45) + stepped * (cfg.terraceStrength * 0.45);
  }

  h += sampleSphereCraters(nx, ny, nz, cfg) * 2.4;

  // Smooth wide Sanctuary Plateau around North Pole (0..50m completely flat for AETHER-01 & building,
  // rolling smoothly from 50..200m into towering +220m mountains and deep -125m lakes!)
  const polarAng = Math.acos(Math.max(-1, Math.min(1, polarNy)));
  const padMask = Math.min(1, Math.max(0, (polarAng - 0.045) / 0.14));
  const smoothPad = padMask * padMask * (3 - 2 * padMask);

  // Blend Terrain Designer sculptGrid onto the north-polar build basin
  let sculptOffset = 0;
  if (cfg.sculptGrid && polarAng < 0.18) {
    const sx = (dx / len) * TERRAIN_HALF_SPAN * 9.0;
    const sz = (dz / len) * TERRAIN_HALF_SPAN * 9.0;
    sculptOffset = sampleSculptOffset(sx, sz, cfg.sculptGrid) * 1.4 * smoothPad;
  }

  // Towering organic mountains up to +220m & deep abyssal lake basins plunging to -125m (no harsh clamp plateau!)
  const verticalScale = Math.max(38, cfg.heightScale * 2.4);
  const rawY = h * verticalScale * smoothPad + sculptOffset;
  return rawY >= 0 ? Math.tanh(rawY / 165) * 220 : Math.tanh(rawY / 100) * 125;
}

export interface SphericalObjectSpec {
  id: number;
  dir: [number, number, number];
  height: number;
  scale: number;
  rotationY: number;
  variant: number;
}

export interface SphericalResourceNodeSpec extends SphericalObjectSpec {
  isPrimary: boolean;
  maxAmount: number;
}

function randomSphereDir(rng: () => number, minPolar: number, maxPolar: number): [number, number, number] {
  const cosMin = Math.cos(maxPolar);
  const cosMax = Math.cos(minPolar);
  const u = cosMin + rng() * (cosMax - cosMin);
  const sinT = Math.sqrt(Math.max(0, 1 - u * u));
  const phi = rng() * Math.PI * 2;
  return [sinT * Math.cos(phi), u, sinT * Math.sin(phi)];
}

export function generateSphericalFloraInstances(
  flora: FloraConfig,
  terrain: TerrainConfig,
  maxCount = 260
): SphericalObjectSpec[] {
  const rng = seeded(flora.seed ^ 0x3c6ef372);
  const target = Math.max(90, Math.round(maxCount * (0.65 + flora.density * 0.55)));
  const out: SphericalObjectSpec[] = [];
  let attempts = 0;
  const seaLevelY = terrain.seaLevel * 42 - 12;
  while (out.length < target && attempts < target * 5) {
    attempts++;
    // Mix lush nearby Sanctuary groves (45% within ~24..180m) with planet-wide forests
    const near = out.length < target * 0.45;
    const dir = near ? randomSphereDir(rng, 0.022, 0.16) : randomSphereDir(rng, 0.16, Math.PI - 0.08);
    // Keep boarding corridor right in front of AETHER-01 open
    if (dir[1] > 0.996 && Math.abs(dir[0]) < 0.018 && dir[2] > 0) continue;
    const h = samplePlanetoidHeight(dir[0], dir[1], dir[2], terrain);
    if (h < seaLevelY) continue;
    out.push({
      id: out.length,
      dir,
      height: h,
      scale: (near ? 0.95 : 1.35) * (0.78 + rng() * 0.78) * flora.heightScale,
      rotationY: rng() * Math.PI * 2,
      variant: Math.floor(rng() * 3),
    });
  }
  return out;
}

export function generateSphericalResourceNodes(
  terrain: TerrainConfig,
  count = 32
): SphericalResourceNodeSpec[] {
  const rng = seeded(terrain.seed ^ 0x517cc1b7);
  const nodes: SphericalResourceNodeSpec[] = [];
  // Guarantee 4 rich primary veins right next to AETHER-01 (~22-32m away) for immediate playability
  const starterDirs: Array<[number, number, number]> = [
    [0.018, 0.9996, 0.012],
    [-0.021, 0.9995, 0.014],
    [0.026, 0.9995, -0.014],
    [-0.024, 0.9995, -0.015],
  ];
  for (let i = 0; i < count; i++) {
    let dir: [number, number, number];
    if (i < starterDirs.length) {
      const sd = starterDirs[i];
      const l = Math.hypot(sd[0], sd[1], sd[2]);
      dir = [sd[0] / l, sd[1] / l, sd[2] / l];
    } else if (i < 12) {
      dir = randomSphereDir(rng, 0.026, 0.14);
    } else {
      dir = randomSphereDir(rng, 0.14, Math.PI - 0.12);
    }
    const isPrimary = i < 6 ? true : i % 7 !== 6;
    const height = samplePlanetoidHeight(dir[0], dir[1], dir[2], terrain);
    nodes.push({
      id: i,
      dir,
      height,
      isPrimary,
      scale: (isPrimary ? 1.15 : 0.9) + rng() * 0.65,
      rotationY: rng() * Math.PI * 2,
      variant: i % 3,
      maxAmount: isPrimary ? 200 + Math.floor(rng() * 140) : 85 + Math.floor(rng() * 60),
    });
  }
  return nodes;
}

export function generateSupplyCrates(terrain: TerrainConfig, count = 16): SphericalObjectSpec[] {
  const rng = seeded(terrain.seed ^ 0xa5a5a5a5);
  const out: SphericalObjectSpec[] = [];
  const starter: Array<[number, number, number]> = [
    [0.011, 0.9998, 0.015],
    [-0.012, 0.9998, 0.013],
  ];
  for (let i = 0; i < count; i++) {
    let dir: [number, number, number];
    if (i < starter.length) {
      const s = starter[i];
      const l = Math.hypot(s[0], s[1], s[2]);
      dir = [s[0] / l, s[1] / l, s[2] / l];
    } else if (i < 6) {
      dir = randomSphereDir(rng, 0.028, 0.14);
    } else {
      dir = randomSphereDir(rng, 0.14, Math.PI - 0.12);
    }
    const height = samplePlanetoidHeight(dir[0], dir[1], dir[2], terrain);
    out.push({
      id: i,
      dir,
      height,
      scale: 1.0 + rng() * 0.25,
      rotationY: rng() * Math.PI * 2,
      variant: i % 3,
    });
  }
  return out;
}

export function generateSurfaceBoulders(terrain: TerrainConfig, count = 90): SphericalObjectSpec[] {
  const rng = seeded(terrain.seed ^ 0x6a09e667);
  const out: SphericalObjectSpec[] = [];
  for (let i = 0; i < count; i++) {
    const near = i < count * 0.4;
    const dir = near ? randomSphereDir(rng, 0.025, 0.18) : randomSphereDir(rng, 0.18, Math.PI - 0.08);
    const height = samplePlanetoidHeight(dir[0], dir[1], dir[2], terrain);
    out.push({
      id: i,
      dir,
      height,
      scale: (near ? 0.85 : 2.1) + rng() * (near ? 1.8 : 4.2),
      rotationY: rng() * Math.PI * 2,
      variant: i % 2,
    });
  }
  return out;
}
