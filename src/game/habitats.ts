import type { BiomeType, ResourceId, TerrainConfig } from './types';
import type { CreatureSpec } from './combat';
import { samplePlanetoidHeight } from './generators';

// Living Zones, Scalable/Unscalable Terrain Checks, Animal Habitats (Caves, Nests, Groves, Roosts, Reefs),
// Size-Scaled TAME/TAKE Proximity Targeting, and Active Bio-Scanner Calculations.

export type LivingZoneId = 'sanctuary' | 'highlands' | 'lake_basin' | 'cavern_hollow';

export type HabitatKind =
  | 'burrow_nest'
  | 'cave_den'
  | 'flora_grove'
  | 'ridge_roost'
  | 'lakeshore_reef';

export type HabitatState = 'calm' | 'alert' | 'reinforced' | 'raided';

export interface TerrainZoneReport {
  zone: LivingZoneId;
  zoneLabel: string;
  slopeDeg: number;
  scalable: boolean;
  inDeepWater: boolean;
  movementMult: number;
  traversabilityLabel: string;
}

export interface HabitatSpec {
  id: string;
  name: string;
  kind: HabitatKind;
  zone: LivingZoneId;
  dir: [number, number, number];
  height: number;
  radius: number;
  protectedResource: ResourceId;
  lootBonus: number;
  accentHex: string;
  state: HabitatState;
}

export interface TameTakeEvaluation {
  inRange: boolean;
  proximityRadius: number;
  tamePotentialPct: number; // 0..100
  canTame: boolean;
  canTake: boolean;
  lockReason: string | null;
}

export const LIVING_ZONE_META: Record<
  LivingZoneId,
  { label: string; color: string; summary: string }
> = {
  sanctuary: {
    label: 'Sanctuary Plateau',
    color: '#34d399',
    summary: 'Calm gentle terrain near AETHER-01; ideal for building & taming.',
  },
  highlands: {
    label: 'Shear Highlands',
    color: '#f97316',
    summary: 'Towering alpine crags & unscalable cliffs holding apex roosts.',
  },
  lake_basin: {
    label: 'Abyssal Lake Basin',
    color: '#38bdf8',
    summary: 'Deep liquid basins & shoreline reefs with buoyant swimming drag.',
  },
  cavern_hollow: {
    label: 'Cavern Hollows',
    color: '#c084fc',
    summary: 'Resonant rocky dens & glowing crystal caves protecting rare flora.',
  },
};

export const HABITAT_META: Record<
  HabitatKind,
  { label: string; color: string; role: string }
> = {
  burrow_nest: { label: 'Burrow Nest', color: '#facc15', role: 'Egg clutch & surface cache' },
  cave_den: { label: 'Cave Den', color: '#c084fc', role: 'Echoing shelter & mineral vein' },
  flora_grove: { label: 'Flora Grove', color: '#4ade80', role: 'Protected bioluminescent garden' },
  ridge_roost: { label: 'Ridge Roost', color: '#fb7185', role: 'High-cliff predator aerie' },
  lakeshore_reef: { label: 'Lakeshore Reef', color: '#38bdf8', role: 'Deep-basin aquatic nursery' },
};

// Size-scaled target area for TAME & TAKE proximity (small=9m, medium=14m, large=22m).
export function getTameTakeProximity(tier: CreatureSpec['tier']): number {
  return tier === 'large' ? 22 : tier === 'medium' ? 14 : 9;
}

export function classifyTerrainZone(
  height: number,
  seaLevelHeight: number,
  slopeDeg: number,
  polarAng: number,
  isFlying: boolean,
  hasClimbUpgrade = false
): TerrainZoneReport {
  const maxScalableDeg = hasClimbUpgrade ? 49 : 36;
  const inDeepWater = height < seaLevelHeight - 1.5;
  const scalable = isFlying || slopeDeg <= maxScalableDeg;

  let zone: LivingZoneId = 'sanctuary';
  if (inDeepWater || height < seaLevelHeight + 6) {
    zone = 'lake_basin';
  } else if (height > 48 || slopeDeg > 34) {
    zone = 'highlands';
  } else if (polarAng > 0.16 && (Math.sin(polarAng * 28) > 0.25 || slopeDeg > 20)) {
    zone = 'cavern_hollow';
  }

  let movementMult = 1.0;
  let traversabilityLabel = 'Scalable Terrain';
  if (inDeepWater) {
    movementMult = isFlying ? 1.0 : 0.62;
    traversabilityLabel = isFlying ? 'Above Deep Lake' : 'Swimming · Deep Lake';
  } else if (!scalable) {
    movementMult = 0.0;
    traversabilityLabel = `Unscalable Cliff (${Math.round(slopeDeg)}°) · Fly!`;
  } else if (slopeDeg > 24 && !isFlying) {
    movementMult = 0.72;
    traversabilityLabel = `Steep Grade (${Math.round(slopeDeg)}°)`;
  }

  return {
    zone,
    zoneLabel: LIVING_ZONE_META[zone].label,
    slopeDeg: Math.round(slopeDeg),
    scalable,
    inDeepWater,
    movementMult,
    traversabilityLabel,
  };
}

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeDir(v: [number, number, number]): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

// Generates living habitats (caves, nests, groves, roosts, reefs) distributed around the 20x planetoid,
// keeping 3 starter living spaces within an exciting visible trek from AETHER-01.
export function generatePlanetHabitats(
  terrain: TerrainConfig,
  biome: BiomeType,
  primaryResource: ResourceId,
  secondaryResource: ResourceId,
  count = 12
): HabitatSpec[] {
  const rng = seededRng(terrain.seed ^ 0x8d4a21f3);
  const kinds: HabitatKind[] = ['burrow_nest', 'cave_den', 'flora_grove', 'ridge_roost', 'lakeshore_reef'];
  const namePrefixes: Record<HabitatKind, string[]> = {
    burrow_nest: ['Sun-Clutch', 'Moss-Hollow', 'Amber-Brood'],
    cave_den: ['Echo-Vault', 'Crystal-Maw', 'Obsidian-Lair'],
    flora_grove: ['Spore-Ring', 'Bloom-Sanctum', 'Emerald-Glade'],
    ridge_roost: ['Crag-Spire', 'Cloud-Aerie', 'Summit-Perch'],
    lakeshore_reef: ['Basin-Pool', 'Mirror-Cove', 'Abyss-Reef'],
  };

  const out: HabitatSpec[] = [];
  for (let i = 0; i < count; i++) {
    const kind = i === 0 ? 'burrow_nest' : i === 1 ? 'cave_den' : i === 2 ? 'flora_grove' : kinds[i % kinds.length];
    let dir: [number, number, number];
    if (i === 0) {
      dir = normalizeDir([0.028, 0.9994, -0.02]); // ~38m from North Pole ship
    } else if (i === 1) {
      dir = normalizeDir([-0.036, 0.999, -0.024]); // ~48m Cave Den
    } else if (i === 2) {
      dir = normalizeDir([0.042, 0.9988, 0.022]); // ~53m Flora Grove
    } else {
      const polar = 0.09 + rng() * (Math.PI - 0.25);
      const az = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.4;
      dir = [Math.sin(polar) * Math.cos(az), Math.cos(polar), Math.sin(polar) * Math.sin(az)];
    }

    const height = samplePlanetoidHeight(dir[0], dir[1], dir[2], terrain);
    const zone: LivingZoneId =
      kind === 'ridge_roost'
        ? 'highlands'
        : kind === 'lakeshore_reef'
        ? 'lake_basin'
        : kind === 'cave_den'
        ? 'cavern_hollow'
        : 'sanctuary';

    const names = namePrefixes[kind];
    const name = `${names[i % names.length]} #${i + 1}`;
    out.push({
      id: `hab_${terrain.seed}_${i}`,
      name,
      kind,
      zone,
      dir,
      height,
      radius: kind === 'cave_den' ? 14 : kind === 'flora_grove' ? 16 : 11,
      protectedResource: i % 3 === 0 ? secondaryResource : primaryResource,
      lootBonus: kind === 'ridge_roost' ? 35 : kind === 'cave_den' ? 28 : biome === 'fungal' ? 24 : 18,
      accentHex: HABITAT_META[kind].color,
      state: 'calm',
    });
  }
  return out;
}

// Evaluates active proximity & Tame vs Take rules:
// - Both require being inside the creature's size-scaled proximity zone (9m / 14m / 22m).
// - Once TAKE is used on an animal (takeLocked = true), it leads you to its nest and can NEVER be tamed!
export function evaluateTameTakeState(
  spec: CreatureSpec,
  distMeters: number,
  noiseDb: number,
  hpRatio: number,
  takeLocked: boolean
): TameTakeEvaluation {
  const proximityRadius = getTameTakeProximity(spec.tier);
  const inRange = distMeters <= proximityRadius;

  const calmBonus = Math.max(0, 1 - noiseDb / 110);
  const tierFactor = spec.tier === 'small' ? 0.92 : spec.tier === 'medium' ? 0.72 : 0.48;
  const aggroPenalty = spec.aggressionLevel * 4.5;
  const hpFactor = 0.78 + (1 - Math.max(0, Math.min(1, hpRatio))) * 0.25;
  const rawPct = (tierFactor * 72 + calmBonus * 38 - aggroPenalty) * hpFactor;
  const tamePotentialPct = takeLocked ? 0 : Math.round(Math.max(8, Math.min(99, rawPct)));

  let lockReason: string | null = null;
  if (takeLocked) {
    lockReason = 'Nest-Guided · Tame Locked Forever';
  } else if (!inRange) {
    lockReason = `Move within ${proximityRadius}m (${Math.round(distMeters)}m away)`;
  }

  return {
    inRange,
    proximityRadius,
    tamePotentialPct,
    canTame: inRange && !takeLocked,
    canTake: inRange && !takeLocked,
    lockReason,
  };
}
