import type { ResourceBag, ResourceId, ShipStats, UpgradeId } from './types';
import type { MatrixBonuses } from './matrix';

export interface UpgradeSpec {
  id: UpgradeId;
  name: string;
  slotLabel: string;
  description: string;
  maxLevel: number;
  baseEffect: string;
  costsByLevel: Array<Partial<ResourceBag>>;
}

export const UPGRADE_SPECS: UpgradeSpec[] = [
  {
    id: 'miningLaser',
    name: 'Mining Laser',
    slotLabel: 'Bow Turret',
    description: 'Increases surface extraction yield and beam speed.',
    maxLevel: 5,
    baseEffect: '+35% yield / tier',
    costsByLevel: [
      { ferrite: 18, silicate: 10 },
      { ferrite: 34, silicate: 22, helium3: 8 },
      { ferrite: 56, aetherium: 14, xenocrystal: 10 },
      { aetherium: 28, xenocrystal: 24, darkmatter: 8 },
      { xenocrystal: 40, darkmatter: 20, voidshard: 10 },
    ],
  },
  {
    id: 'cargoHold',
    name: 'Cargo Hold',
    slotLabel: 'Ventral Pods',
    description: 'Expands modular pod storage capacity for minerals.',
    maxLevel: 5,
    baseEffect: '+90 capacity / tier',
    costsByLevel: [
      { ferrite: 20, silicate: 14 },
      { ferrite: 42, silicate: 24 },
      { ferrite: 68, biopolymer: 18, helium3: 14 },
      { silicate: 55, aetherium: 22, biopolymer: 26 },
      { aetherium: 38, darkmatter: 14, voidshard: 8 },
    ],
  },
  {
    id: 'hullPlating',
    name: 'Hull Plating',
    slotLabel: 'Outer Armor',
    description: 'Reinforces AETHER-01 chassis and max hull integrity.',
    maxLevel: 5,
    baseEffect: '+40 max hull / tier',
    costsByLevel: [
      { ferrite: 24, silicate: 8 },
      { ferrite: 46, helium3: 12 },
      { ferrite: 75, xenocrystal: 14 },
      { aetherium: 26, xenocrystal: 22 },
      { darkmatter: 18, voidshard: 12 },
    ],
  },
  {
    id: 'warpDrive',
    name: 'Warp Drive',
    slotLabel: 'Aft Ring',
    description: 'Extends system jump range and cuts jump fuel cost. Tiers 6 to 8 open long-range rings.',
    maxLevel: 8,
    baseEffect: '+35px range / tier, +80px from tier 6',
    costsByLevel: [
      { helium3: 14, ferrite: 16 },
      { helium3: 26, aetherium: 10 },
      { helium3: 40, aetherium: 20, xenocrystal: 12 },
      { aetherium: 34, darkmatter: 14 },
      { darkmatter: 26, voidshard: 16 },
      { helium3: 80, darkmatter: 40, voidshard: 28 },
      { aetherium: 90, darkmatter: 60, voidshard: 44 },
      { xenocrystal: 120, darkmatter: 90, voidshard: 70 },
    ],
  },
  {
    id: 'atmosShield',
    name: 'Atmos Shield',
    slotLabel: 'Dorsal Coil',
    description: 'Protects cabin & pilot on harsh worlds. Tier 6 clears landing on extreme worlds, tier 7 on the most severe.',
    maxLevel: 7,
    baseEffect: '+20% resistance / tier; T6 extreme, T7 severe landings',
    costsByLevel: [
      { silicate: 18, helium3: 8 },
      { silicate: 32, biopolymer: 12, helium3: 14 },
      { biopolymer: 24, aetherium: 16 },
      { xenocrystal: 26, aetherium: 24 },
      { darkmatter: 22, voidshard: 14 },
      { xenocrystal: 60, darkmatter: 36, voidshard: 24 },
      { aetherium: 80, darkmatter: 60, voidshard: 48 },
    ],
  },
  {
    id: 'bioScanner',
    name: 'Bio-Scanner',
    slotLabel: 'Observatory Dome',
    description: 'Multiplies research XP gained from flora & terrain scans.',
    maxLevel: 5,
    baseEffect: '+40% scan XP / tier',
    costsByLevel: [
      { biopolymer: 12, silicate: 12 },
      { biopolymer: 24, xenocrystal: 8 },
      { biopolymer: 36, xenocrystal: 18, aetherium: 10 },
      { xenocrystal: 30, aetherium: 22, darkmatter: 6 },
      { darkmatter: 18, voidshard: 12, biopolymer: 40 },
    ],
  },
];

export function canAffordUpgrade(
  spec: UpgradeSpec,
  currentLevel: number,
  resources: ResourceBag
): boolean {
  if (currentLevel >= spec.maxLevel) return false;
  const cost = spec.costsByLevel[currentLevel];
  if (!cost) return false;
  return Object.entries(cost).every(([k, v]) => (resources[k as ResourceId] ?? 0) >= (v ?? 0));
}

export function applyShipStats(
  base: ShipStats,
  upgrades: Record<UpgradeId, number>,
  bonuses: MatrixBonuses
): ShipStats {
  const maxHull = Math.round(100 + upgrades.hullPlating * 40 + bonuses.hullAdd);
  const cargoCapacity = Math.round(180 + upgrades.cargoHold * 90 + bonuses.cargoAdd);
  const maxFuel = Math.round(120 + upgrades.warpDrive * 30);
  return {
    ...base,
    maxHull,
    hull: Math.min(maxHull, base.hull),
    maxFuel,
    fuel: Math.min(maxFuel, base.fuel),
    cargoCapacity,
    miningRate: Number((8 * (1 + upgrades.miningLaser * 0.35 + bonuses.miningMult)).toFixed(2)),
    warpRange: warpRangeForTier(upgrades.warpDrive),
    shieldRating: Math.min(1, 0.25 + upgrades.atmosShield * 0.15),
    scanMultiplier: Number((1 + upgrades.bioScanner * 0.4 + bonuses.researchMult).toFixed(2)),
  };
}

/** Tiers 1-5 add 35 px each; tiers 6-8 are long-range rings of 80 px each. */
export function warpRangeForTier(tier: number): number {
  const t = Math.max(0, Math.floor(tier));
  return 45 + Math.min(t, 5) * 35 + Math.max(0, t - 5) * 80;
}

export function sumCargo(resources: ResourceBag): number {
  return Object.values(resources).reduce((acc, v) => acc + Math.max(0, Math.floor(v)), 0);
}
