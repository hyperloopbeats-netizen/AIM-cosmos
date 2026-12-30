import type { BiomeType, PlanetInfo, ResourceBag, ResourceId } from './types';

export type RenewableTraitKind =
  | 'bio_regrowth'
  | 'geothermal_vein'
  | 'solar_condensate'
  | 'crystal_bloom'
  | 'tidal_mineral'
  | 'non_renewable';

export interface RenewablePlanetTraits {
  isRenewable: boolean;
  trait: RenewableTraitKind;
  label: string;
  regrowPerSec: number; // fraction of vein maxAmount regrown per second (0 for non-renewable)
  regrowCycleSec: number;
  bonusYieldMult: number;
}

const BIOME_RENEWABLE_MAP: Record<BiomeType, { trait: RenewableTraitKind; label: string; chance: number }> = {
  verdant: { trait: 'bio_regrowth', label: 'Bio-Regrowth Flora', chance: 0.96 },
  fungal: { trait: 'bio_regrowth', label: 'Spore Mycelium Regrowth', chance: 0.92 },
  pelagic: { trait: 'tidal_mineral', label: 'Tidal Mineral Accretion', chance: 0.88 },
  crystalline: { trait: 'crystal_bloom', label: 'Self-Seeding Crystal Bloom', chance: 0.82 },
  volcanic: { trait: 'geothermal_vein', label: 'Geothermal Magma Upwelling', chance: 0.78 },
  cryo: { trait: 'solar_condensate', label: 'Cryo Vapor Condensation', chance: 0.74 },
  amber: { trait: 'solar_condensate', label: 'Solar-Wind Mineral Drift', chance: 0.58 },
  obsidian: { trait: 'geothermal_vein', label: 'Deep Mantle Fissure', chance: 0.45 },
};

export function getPlanetRenewableTraits(planet: Pick<PlanetInfo, 'seed' | 'biome'>): RenewablePlanetTraits {
  const info = BIOME_RENEWABLE_MAP[planet.biome];
  const roll = (((planet.seed ^ 0x4f1bbcdc) >>> 0) % 1000) / 1000;
  if (roll <= info.chance) {
    const speedFactor = 0.75 + (((planet.seed >>> 4) % 100) / 100) * 0.95;
    const regrowCycleSec = Math.round(42 / speedFactor);
    return {
      isRenewable: true,
      trait: info.trait,
      label: info.label,
      regrowPerSec: Number((1 / regrowCycleSec).toFixed(4)),
      regrowCycleSec,
      bonusYieldMult: Number((1.15 + (info.chance - 0.4) * 0.55).toFixed(2)),
    };
  }
  return {
    isRenewable: false,
    trait: 'non_renewable',
    label: 'Finite Crust Deposits',
    regrowPerSec: 0,
    regrowCycleSec: 0,
    bonusYieldMult: 1.0,
  };
}

export type OffPlanetRigKind = 'surface_rig' | 'orbital_harvester' | 'deep_core';
export type MiningPowerMode = 'eco' | 'balanced' | 'overclock';

export interface OffPlanetMiningOp {
  id: string;
  planetId: string;
  planetName: string;
  systemX: number;
  systemY: number;
  biome: BiomeType;
  resourceId: ResourceId;
  renewable: boolean;
  kind: OffPlanetRigKind;
  tier: number; // 1..5
  powerMode: MiningPowerMode;
  active: boolean;
  buffer: number; // uncollected ore stored in off-planet hopper
  maxBuffer: number;
  totalExtracted: number;
  installedAt: number;
}

export interface RigKindSpec {
  kind: OffPlanetRigKind;
  name: string;
  description: string;
  baseRatePerSec: number;
  baseBuffer: number;
  powerDraw: number;
  cost: Partial<ResourceBag>;
}

export const OFF_PLANET_RIG_SPECS: Record<OffPlanetRigKind, RigKindSpec> = {
  surface_rig: {
    kind: 'surface_rig',
    name: 'Autonomous Drill Fleet',
    description: 'Remote planetary drills sending ore to orbit.',
    baseRatePerSec: 0.48,
    baseBuffer: 120,
    powerDraw: 4,
    cost: { ferrite: 22, silicate: 14, helium3: 6 },
  },
  orbital_harvester: {
    kind: 'orbital_harvester',
    name: 'Orbital Skimmer Array',
    description: 'Space-borne siphons harvesting rings & upper atmosphere.',
    baseRatePerSec: 0.72,
    baseBuffer: 200,
    powerDraw: 6,
    cost: { ferrite: 34, silicate: 20, helium3: 14, aetherium: 6 },
  },
  deep_core: {
    kind: 'deep_core',
    name: 'Deep-Core Bore Station',
    description: 'Mantle-piercing industrial platform for massive output.',
    baseRatePerSec: 1.25,
    baseBuffer: 320,
    powerDraw: 10,
    cost: { ferrite: 48, aetherium: 14, xenocrystal: 12, helium3: 18 },
  },
};

export function createOffPlanetMiningOp(
  planet: PlanetInfo,
  kind: OffPlanetRigKind,
  resourceId?: ResourceId
): OffPlanetMiningOp {
  const spec = OFF_PLANET_RIG_SPECS[kind];
  const renew = getPlanetRenewableTraits(planet);
  return {
    id: `op_${kind}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    planetId: planet.id,
    planetName: planet.name,
    systemX: planet.systemX,
    systemY: planet.systemY,
    biome: planet.biome,
    resourceId: resourceId ?? planet.primaryResource,
    renewable: renew.isRenewable,
    kind,
    tier: 1,
    powerMode: 'balanced',
    active: true,
    buffer: 0,
    maxBuffer: spec.baseBuffer,
    totalExtracted: 0,
    installedAt: Date.now(),
  };
}

export function getMiningOpRatePerSec(op: OffPlanetMiningOp, uplinkBonus = 1): number {
  if (!op.active) return 0;
  const spec = OFF_PLANET_RIG_SPECS[op.kind];
  const tierMult = 1 + (op.tier - 1) * 0.45;
  const modeMult = op.powerMode === 'overclock' ? 1.55 : op.powerMode === 'eco' ? 0.65 : 1.0;
  const renewMult = op.renewable ? 1.2 : 0.92;
  return Number((spec.baseRatePerSec * tierMult * modeMult * renewMult * uplinkBonus).toFixed(2));
}

export function getMiningOpUpgradeCost(op: OffPlanetMiningOp): Partial<ResourceBag> {
  const scale = op.tier + 1;
  return {
    ferrite: 16 * scale,
    silicate: 10 * scale,
    helium3: 4 * scale,
    ...(op.tier >= 2 ? { aetherium: 4 * (op.tier - 1) } : {}),
  };
}

export function stepOffPlanetMiningOps(
  ops: OffPlanetMiningOp[],
  dt: number,
  uplinkBonus = 1,
  /** Extra output for one rig, such as daemons posted there. */
  opMult: (op: OffPlanetMiningOp) => number = () => 1
): { ops: OffPlanetMiningOp[]; fuelBurn: number } {
  let fuelBurn = 0;
  const next = ops.map((op) => {
    if (!op.active || op.buffer >= op.maxBuffer) return op;
    const rate = getMiningOpRatePerSec(op, uplinkBonus) * opMult(op);
    const gain = Math.min(op.maxBuffer - op.buffer, rate * dt);
    if (op.powerMode === 'overclock') fuelBurn += 0.04 * dt;
    return {
      ...op,
      buffer: Number((op.buffer + gain).toFixed(2)),
      totalExtracted: Number((op.totalExtracted + gain).toFixed(2)),
    };
  });
  return { ops: next, fuelBurn };
}
