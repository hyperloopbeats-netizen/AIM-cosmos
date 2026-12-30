import type { CreatureSpec } from './combat';
import type { ResourceId } from './types';

export type AnimalPartId =
  | 'bio_hide'
  | 'chitin_plate'
  | 'aether_gland'
  | 'cryo_core'
  | 'spore_fiber'
  | 'plasma_horn';

export type AnimalPartBag = Record<AnimalPartId, number>;

export type AnimalSkillId =
  | 'ore_sniffer'
  | 'bio_grazer'
  | 'guard_pack'
  | 'cryo_carrier'
  | 'spore_weaver'
  | 'aether_siphon'
  | 'apex_hauler';

export type AnimalRole = 'extract' | 'produce' | 'guard' | 'rest';

export interface AnimalPartMeta {
  id: AnimalPartId;
  name: string;
  color: string;
  value: number;
  desc: string;
}

export const ANIMAL_PART_META: Record<AnimalPartId, AnimalPartMeta> = {
  bio_hide: { id: 'bio_hide', name: 'Bio Hide', color: '#86efac', value: 18, desc: 'Insulated organic suit lining' },
  chitin_plate: { id: 'chitin_plate', name: 'Chitin Plate', color: '#94a3b8', value: 26, desc: 'Armored shell composite' },
  aether_gland: { id: 'aether_gland', name: 'Aether Gland', color: '#38bdf8', value: 42, desc: 'Bio-energetic catalyst sac' },
  cryo_core: { id: 'cryo_core', name: 'Cryo Core', color: '#67e8f9', value: 38, desc: 'Sub-zero cooling organ' },
  spore_fiber: { id: 'spore_fiber', name: 'Spore Fiber', color: '#c084fc', value: 22, desc: 'Flexible glowing habitat weave' },
  plasma_horn: { id: 'plasma_horn', name: 'Plasma Horn', color: '#fb7185', value: 65, desc: 'Apex bio-capacitor crest' },
};

export interface AnimalSkillSpec {
  id: AnimalSkillId;
  name: string;
  primaryResource: ResourceId;
  primaryPart: AnimalPartId;
  baseExtractRate: number; // resource units/sec
  basePartRate: number; // part units/sec
  defenseBonus: number;
  cargoBonus: number;
  summary: string;
}

export const ANIMAL_SKILLS: Record<AnimalSkillId, AnimalSkillSpec> = {
  ore_sniffer: {
    id: 'ore_sniffer',
    name: 'Ore Sniffer',
    primaryResource: 'ferrite',
    primaryPart: 'chitin_plate',
    baseExtractRate: 0.24,
    basePartRate: 0.055,
    defenseBonus: 0,
    cargoBonus: 8,
    summary: 'Uncovers surface ore veins & sheds armor plates',
  },
  bio_grazer: {
    id: 'bio_grazer',
    name: 'Bio Grazer',
    primaryResource: 'biopolymer',
    primaryPart: 'bio_hide',
    baseExtractRate: 0.28,
    basePartRate: 0.075,
    defenseBonus: 0,
    cargoBonus: 5,
    summary: 'Produces clean Bio-Polymer & insulated hides',
  },
  guard_pack: {
    id: 'guard_pack',
    name: 'Pack Guardian',
    primaryResource: 'silicate',
    primaryPart: 'chitin_plate',
    baseExtractRate: 0.16,
    basePartRate: 0.06,
    defenseBonus: 3,
    cargoBonus: 6,
    summary: 'Defends base perimeter & sheds heavy chitin',
  },
  cryo_carrier: {
    id: 'cryo_carrier',
    name: 'Cryo Carrier',
    primaryResource: 'helium3',
    primaryPart: 'cryo_core',
    baseExtractRate: 0.2,
    basePartRate: 0.05,
    defenseBonus: 1,
    cargoBonus: 18,
    summary: 'Hauls heavy cargo & condenses Helium-3',
  },
  spore_weaver: {
    id: 'spore_weaver',
    name: 'Spore Weaver',
    primaryResource: 'biopolymer',
    primaryPart: 'spore_fiber',
    baseExtractRate: 0.26,
    basePartRate: 0.085,
    defenseBonus: 0,
    cargoBonus: 4,
    summary: 'Spins bioluminescent fibers & rations',
  },
  aether_siphon: {
    id: 'aether_siphon',
    name: 'Aether Siphon',
    primaryResource: 'aetherium',
    primaryPart: 'aether_gland',
    baseExtractRate: 0.12,
    basePartRate: 0.045,
    defenseBonus: 2,
    cargoBonus: 8,
    summary: 'Condenses ambient Aetherium & catalyst glands',
  },
  apex_hauler: {
    id: 'apex_hauler',
    name: 'Apex Leviathan',
    primaryResource: 'xenocrystal',
    primaryPart: 'plasma_horn',
    baseExtractRate: 0.18,
    basePartRate: 0.038,
    defenseBonus: 5,
    cargoBonus: 28,
    summary: 'Elite resource extraction, defense & plasma horns',
  },
};

export interface TamedAnimal {
  id: string;
  creatureId: number;
  name: string;
  tier: CreatureSpec['tier'];
  skillId: AnimalSkillId;
  role: AnimalRole;
  level: number;
  bond: number; // 0..100
  planetId: string;
  planetName: string;
  systemKey: string;
  bodyColor: string;
  accentColor: string;
  resourceBuffer: number;
  partBuffer: number;
  hopperCap: number;
  tamedAt: number;
}

export function createInitialAnimalParts(): AnimalPartBag {
  return {
    bio_hide: 0,
    chitin_plate: 0,
    aether_gland: 0,
    cryo_core: 0,
    spore_fiber: 0,
    plasma_horn: 0,
  };
}

// Taming duration varies by creature tier & aggression so small passive animals tame fast and apex titans take patience.
export function getTameDurationSec(spec: CreatureSpec): number {
  const tierBase = spec.tier === 'small' ? 2.6 : spec.tier === 'medium' ? 5.2 : 9.4;
  const aggroAdd =
    spec.aggression === 'passive'
      ? 0
      : spec.aggression === 'defensive'
      ? 0.8
      : spec.aggression === 'territorial'
      ? 1.8
      : spec.aggression === 'hostile'
      ? 2.8
      : 4.2;
  return Number((tierBase + aggroAdd + spec.aggressionLevel * 0.18).toFixed(1));
}

export function assignSkillForCreature(spec: CreatureSpec): AnimalSkillId {
  if (spec.aggression === 'apex' || (spec.tier === 'large' && spec.attackLevel >= 7)) {
    return 'apex_hauler';
  }
  if (spec.lootResource === 'aetherium') return 'aether_siphon';
  if (spec.lootResource === 'helium3') return 'cryo_carrier';
  if (spec.lootResource === 'biopolymer') {
    return spec.id % 2 === 0 ? 'spore_weaver' : 'bio_grazer';
  }
  if (spec.aggression === 'hostile' || spec.aggression === 'territorial') return 'guard_pack';
  return spec.tier === 'large' ? 'cryo_carrier' : 'ore_sniffer';
}

export function createTamedAnimal(
  spec: CreatureSpec,
  planetId: string,
  planetName: string,
  systemKey: string
): TamedAnimal {
  const skillId = assignSkillForCreature(spec);
  return {
    id: `pet_${spec.id}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    creatureId: spec.id,
    name: spec.name,
    tier: spec.tier,
    skillId,
    role: spec.aggression === 'hostile' || spec.aggression === 'apex' ? 'guard' : 'extract',
    level: 1,
    bond: 20,
    planetId,
    planetName,
    systemKey,
    bodyColor: spec.bodyColor,
    accentColor: spec.accentColor,
    resourceBuffer: 0,
    partBuffer: 0,
    hopperCap: spec.tier === 'large' ? 120 : spec.tier === 'medium' ? 75 : 48,
    tamedAt: Date.now(),
  };
}

export function getKillPartDrops(spec: CreatureSpec): Partial<AnimalPartBag> {
  const skill = ANIMAL_SKILLS[assignSkillForCreature(spec)];
  const qty = spec.tier === 'large' ? 3 : spec.tier === 'medium' ? 2 : 1;
  const out: Partial<AnimalPartBag> = { [skill.primaryPart]: qty };
  if (spec.tier === 'large') out.bio_hide = (out.bio_hide ?? 0) + 1;
  return out;
}

export function stepTamedAnimals(
  animals: TamedAnimal[],
  dt: number,
  subspaceBonus = 1.0
): TamedAnimal[] {
  if (animals.length === 0 || dt <= 0) return animals;
  return animals.map((a) => {
    const skill = ANIMAL_SKILLS[a.skillId];
    const roleExtractMult = a.role === 'extract' ? 1.35 : a.role === 'produce' ? 0.55 : a.role === 'guard' ? 0.3 : 0;
    const rolePartMult = a.role === 'produce' ? 1.55 : a.role === 'extract' ? 0.55 : a.role === 'guard' ? 0.35 : 0;
    const levelMult = 1 + (a.level - 1) * 0.22;
    const bondMult = 0.8 + (a.bond / 100) * 0.5;
    const nextBond = Math.min(100, a.bond + dt * (a.role === 'rest' ? 0.85 : 0.22));
    const resAdd = skill.baseExtractRate * roleExtractMult * levelMult * bondMult * subspaceBonus * dt;
    const partAdd = skill.basePartRate * rolePartMult * levelMult * bondMult * subspaceBonus * dt;
    return {
      ...a,
      bond: nextBond,
      resourceBuffer: Math.min(a.hopperCap, a.resourceBuffer + resAdd),
      partBuffer: Math.min(Math.round(a.hopperCap * 0.45), a.partBuffer + partAdd),
    };
  });
}

export function computeRanchBonuses(animals: TamedAnimal[]): {
  defenseBonus: number;
  cargoBonus: number;
  totalPendingResources: number;
  totalPendingParts: number;
} {
  let defenseBonus = 0;
  let cargoBonus = 0;
  let totalPendingResources = 0;
  let totalPendingParts = 0;
  for (const a of animals) {
    const skill = ANIMAL_SKILLS[a.skillId];
    if (a.role === 'guard') defenseBonus += skill.defenseBonus;
    else defenseBonus += Math.floor(skill.defenseBonus * 0.4);
    cargoBonus += skill.cargoBonus;
    totalPendingResources += Math.floor(a.resourceBuffer);
    totalPendingParts += Math.floor(a.partBuffer);
  }
  return { defenseBonus, cargoBonus, totalPendingResources, totalPendingParts };
}

export function getAnimalUpgradeCost(animal: TamedAnimal): { credits: number; partId: AnimalPartId; parts: number } {
  const skill = ANIMAL_SKILLS[animal.skillId];
  return {
    credits: 60 + animal.level * 55,
    partId: skill.primaryPart,
    parts: 1 + animal.level,
  };
}
