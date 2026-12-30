import type { ResourceBag, ResourceId } from './types';

// System 1: BIO-FORGE Complete Survival & Crafting Engine
export type WeatherKind =
  | 'calm'
  | 'dust_storm'
  | 'cryo_blizzard'
  | 'acid_rain'
  | 'solar_flare'
  | 'spore_bloom';

export interface WeatherState {
  kind: WeatherKind;
  label: string;
  severity: number; // 0..1
  timeRemainingSec: number;
  thermalPenalty: number;
  radPenalty: number;
  toxinPenalty: number;
  o2Penalty: number;
}

export interface SurvivalState {
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  oxygen: number; // 0..100
  hydration: number; // 0..100
  nutrition: number; // 0..100
  thermal: number; // 0..100 suit thermal integrity
  stamina: number; // 0..100 sprint/jump/mine stamina
  fatigue: number; // 0..100 rest level (100 = fully rested)
  radiation: number; // 0..100 exposure (0 = clean, 100 = critical)
  toxicity: number; // 0..100 toxin load (0 = clean, 100 = critical)
  ammo: number;
  maxAmmo: number;
  defenseLevel: number; // 1..15 derived from armor + crafted items
  armorLevel: number; // 0..5 crafted thermal/composite suit upgrades
}

export type CraftedItemId =
  | 'medkit'
  | 'o2_canister'
  | 'ration_pack'
  | 'shield_cell'
  | 'ammo_pack'
  | 'alloy_plate'
  | 'energy_core'
  | 'bio_gel'
  | 'plasma_coil'
  | 'nano_circuit'
  | 'warp_cell'
  | 'weapon_kit'
  | 'water_filter'
  | 'rad_serum'
  | 'stim_pack'
  | 'repair_foam';

export interface CraftingRecipe {
  id: CraftedItemId;
  name: string;
  category: 'survival' | 'combat' | 'material' | 'ship';
  description: string;
  cost: Partial<ResourceBag>;
  craftedCost?: Partial<Record<CraftedItemId, number>>;
  effectLabel: string;
  color: string;
  usable: boolean;
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'medkit',
    name: 'Nano-Medkit',
    category: 'survival',
    description: 'Restores pilot health and seals suit lacerations.',
    cost: { biopolymer: 4, silicate: 2 },
    effectLabel: '+55 Health',
    color: '#4ade80',
    usable: true,
  },
  {
    id: 'o2_canister',
    name: 'O₂ Canister',
    category: 'survival',
    description: 'High-pressure breathable oxygen reserve.',
    cost: { silicate: 3, helium3: 2 },
    effectLabel: '+65 Oxygen',
    color: '#38bdf8',
    usable: true,
  },
  {
    id: 'ration_pack',
    name: 'Nutrient Ration',
    category: 'survival',
    description: 'Synthesized hydration & calorie field pouch.',
    cost: { biopolymer: 3 },
    effectLabel: '+55 Food & Water',
    color: '#f59e0b',
    usable: true,
  },
  {
    id: 'water_filter',
    name: 'Purified Flask',
    category: 'survival',
    description: 'Electrolyte hydration that flushes suit toxins.',
    cost: { silicate: 2, biopolymer: 2 },
    effectLabel: '+55 Water · -25 Toxins',
    color: '#06b6d4',
    usable: true,
  },
  {
    id: 'rad_serum',
    name: 'Anti-Rad Serum',
    category: 'survival',
    description: 'Chelating compound purging solar & crust radiation.',
    cost: { biopolymer: 4, aetherium: 1 },
    effectLabel: '-65 Radiation · +15 HP',
    color: '#eab308',
    usable: true,
  },
  {
    id: 'stim_pack',
    name: 'Cryo-Espresso Stim',
    category: 'survival',
    description: 'Restores combat stamina and clears expedition fatigue.',
    cost: { biopolymer: 2, helium3: 2 },
    effectLabel: '+70 Stamina · +45 Rest',
    color: '#a3e635',
    usable: true,
  },
  {
    id: 'shield_cell',
    name: 'Shield Cell',
    category: 'combat',
    description: 'Overcharges exosuit kinetic barrier instantly.',
    cost: { ferrite: 4, helium3: 3 },
    effectLabel: '+60 Shield',
    color: '#a78bfa',
    usable: true,
  },
  {
    id: 'ammo_pack',
    name: 'Plasma Mag',
    category: 'combat',
    description: 'High-density containment cells for handheld weapons.',
    cost: { ferrite: 4, silicate: 2 },
    effectLabel: '+45 Ammo',
    color: '#fb923c',
    usable: true,
  },
  {
    id: 'alloy_plate',
    name: 'Composite Alloy',
    category: 'material',
    description: 'Forged ferrite-silicate plate for base walls & hull repairs.',
    cost: { ferrite: 8, silicate: 6 },
    effectLabel: '+20 Hull / crafting',
    color: '#94a3b8',
    usable: true,
  },
  {
    id: 'energy_core',
    name: 'Energy Core',
    category: 'material',
    description: 'Compact reactor cell used in advanced weapons & rigs.',
    cost: { helium3: 8, ferrite: 5 },
    effectLabel: 'Component',
    color: '#38bdf8',
    usable: false,
  },
  {
    id: 'bio_gel',
    name: 'Bio-Thermal Gel',
    category: 'survival',
    description: 'Insulating polymer stabilizing extreme planet temps.',
    cost: { biopolymer: 5, helium3: 2 },
    effectLabel: '+60 Thermal',
    color: '#2dd4bf',
    usable: true,
  },
  {
    id: 'plasma_coil',
    name: 'Plasma Coil',
    category: 'combat',
    description: 'Superconducting coil for high-tier weapon upgrades.',
    cost: { xenocrystal: 4, ferrite: 6 },
    effectLabel: 'Weapon Part',
    color: '#22d3ee',
    usable: false,
  },
  {
    id: 'nano_circuit',
    name: 'Nano-Circuit',
    category: 'material',
    description: 'Precision control array for AEGIS turrets & drones.',
    cost: { silicate: 8, aetherium: 3 },
    effectLabel: 'Component',
    color: '#e879f9',
    usable: false,
  },
  {
    id: 'warp_cell',
    name: 'Warp Fuel Cell',
    category: 'ship',
    description: 'Refined jump canister replenishing AETHER-01 tank.',
    cost: { helium3: 6, aetherium: 2 },
    effectLabel: '+55 Ship Fuel',
    color: '#60a5fa',
    usable: true,
  },
  {
    id: 'repair_foam',
    name: 'Sealant Foam',
    category: 'ship',
    description: 'Quick-hardening polymer patching ship hull & suit shields.',
    cost: { ferrite: 5, biopolymer: 3 },
    effectLabel: '+30 Hull · +35 Shield',
    color: '#34d399',
    usable: true,
  },
  {
    id: 'weapon_kit',
    name: 'Weapon Mod Kit',
    category: 'combat',
    description: 'Upgrades exosuit armor rating (+1 Suit Defense).',
    cost: { ferrite: 10, xenocrystal: 4 },
    craftedCost: { alloy_plate: 1 },
    effectLabel: '+1 Suit Armor Tier',
    color: '#f43f5e',
    usable: true,
  },
];

export type CraftedInventory = Record<CraftedItemId, number>;

export function createInitialSurvival(): SurvivalState {
  return {
    health: 100,
    maxHealth: 100,
    shield: 80,
    maxShield: 80,
    oxygen: 100,
    hydration: 100,
    nutrition: 100,
    thermal: 100,
    stamina: 100,
    fatigue: 100,
    radiation: 0,
    toxicity: 0,
    ammo: 60,
    maxAmmo: 60,
    defenseLevel: 2,
    armorLevel: 0,
  };
}

export function createInitialCraftedInventory(): CraftedInventory {
  return {
    medkit: 2,
    o2_canister: 2,
    ration_pack: 2,
    shield_cell: 2,
    ammo_pack: 2,
    alloy_plate: 1,
    energy_core: 0,
    bio_gel: 1,
    plasma_coil: 0,
    nano_circuit: 0,
    warp_cell: 1,
    weapon_kit: 0,
    water_filter: 2,
    rad_serum: 1,
    stim_pack: 2,
    repair_foam: 1,
  };
}

export function createInitialWeather(): WeatherState {
  return {
    kind: 'calm',
    label: 'Clear Skies',
    severity: 0.05,
    timeRemainingSec: 55,
    thermalPenalty: 0,
    radPenalty: 0,
    toxinPenalty: 0,
    o2Penalty: 0,
  };
}

export function rollNextWeather(hazardLevel: number, tickSeed: number): WeatherState {
  const pool: WeatherKind[] =
    hazardLevel > 0.55
      ? ['dust_storm', 'solar_flare', 'acid_rain', 'cryo_blizzard', 'calm']
      : ['calm', 'calm', 'dust_storm', 'spore_bloom', 'acid_rain', 'solar_flare'];
  const kind = pool[Math.abs(Math.floor(tickSeed)) % pool.length];
  return rollWeatherOfKind(kind, tickSeed);
}

/** A spell of one kind of weather, lasting 38 to 72 seconds. */
export function rollWeatherOfKind(kind: WeatherKind, tickSeed: number): WeatherState {
  const duration = 38 + (Math.abs(Math.floor(tickSeed * 7)) % 35);
  switch (kind) {
    case 'dust_storm':
      return { kind, label: 'Dust Storm', severity: 0.58, timeRemainingSec: duration, thermalPenalty: 0.4, radPenalty: 0.1, toxinPenalty: 0.25, o2Penalty: 0.45 };
    case 'cryo_blizzard':
      return { kind, label: 'Cryo Blizzard', severity: 0.78, timeRemainingSec: duration, thermalPenalty: 1.45, radPenalty: 0.05, toxinPenalty: 0, o2Penalty: 0.3 };
    case 'acid_rain':
      return { kind, label: 'Acid Rain', severity: 0.72, timeRemainingSec: duration, thermalPenalty: 0.35, radPenalty: 0.15, toxinPenalty: 1.1, o2Penalty: 0.25 };
    case 'solar_flare':
      return { kind, label: 'Solar Flare', severity: 0.85, timeRemainingSec: duration, thermalPenalty: 0.75, radPenalty: 1.65, toxinPenalty: 0, o2Penalty: 0.2 };
    case 'spore_bloom':
      return { kind, label: 'Toxic Spore Bloom', severity: 0.62, timeRemainingSec: duration, thermalPenalty: 0.1, radPenalty: 0, toxinPenalty: 1.35, o2Penalty: 0.5 };
    default:
      return { kind: 'calm', label: 'Clear Skies', severity: 0.05, timeRemainingSec: duration + 15, thermalPenalty: 0, radPenalty: 0, toxinPenalty: 0, o2Penalty: 0 };
  }
}

export function stepWeather(prev: WeatherState, dt: number, hazardLevel: number, tickSeed: number): WeatherState {
  const nextTime = prev.timeRemainingSec - dt;
  if (nextTime <= 0) {
    return rollNextWeather(hazardLevel, tickSeed);
  }
  return { ...prev, timeRemainingSec: nextTime };
}

export function getRecipe(id: CraftedItemId): CraftingRecipe {
  return CRAFTING_RECIPES.find((r) => r.id === id) ?? CRAFTING_RECIPES[0];
}

export function canCraftRecipe(
  recipe: CraftingRecipe,
  resources: ResourceBag,
  crafted: CraftedInventory
): boolean {
  const okRaw = Object.entries(recipe.cost).every(
    ([resId, amt]) => (resources[resId as ResourceId] ?? 0) >= (amt ?? 0)
  );
  if (!okRaw) return false;
  if (recipe.craftedCost) {
    return Object.entries(recipe.craftedCost).every(
      ([cid, amt]) => (crafted[cid as CraftedItemId] ?? 0) >= (amt ?? 0)
    );
  }
  return true;
}

export interface SurvivalAffliction {
  id: string;
  label: string;
  severity: 'good' | 'warn' | 'critical';
}

export function getActiveAfflictions(sv: SurvivalState, inShelter = false): SurvivalAffliction[] {
  const list: SurvivalAffliction[] = [];
  if (inShelter) list.push({ id: 'sheltered', label: 'Sheltered', severity: 'good' });
  if (sv.oxygen < 25) list.push({ id: 'hypoxia', label: 'Hypoxia', severity: sv.oxygen < 10 ? 'critical' : 'warn' });
  if (sv.thermal < 28) list.push({ id: 'hypothermia', label: 'Thermal Stress', severity: sv.thermal < 10 ? 'critical' : 'warn' });
  if (sv.hydration < 25) list.push({ id: 'dehydrated', label: 'Dehydrated', severity: sv.hydration < 10 ? 'critical' : 'warn' });
  if (sv.nutrition < 25) list.push({ id: 'starving', label: 'Low Calories', severity: sv.nutrition < 10 ? 'critical' : 'warn' });
  if (sv.fatigue < 22) list.push({ id: 'exhausted', label: 'Exhausted', severity: sv.fatigue < 8 ? 'critical' : 'warn' });
  if (sv.radiation > 45) list.push({ id: 'irradiated', label: 'Irradiated', severity: sv.radiation > 75 ? 'critical' : 'warn' });
  if (sv.toxicity > 45) list.push({ id: 'toxic', label: 'Toxic Load', severity: sv.toxicity > 75 ? 'critical' : 'warn' });
  return list;
}

export interface SurvivalTickParams {
  dt: number;
  inSafeZone: boolean; // Inside ship cabin, Hab Dome, or enclosed base home
  shelterPct?: number; // 0..100 from constructed base walls/roof/doors/core
  hasOxygenUnit?: boolean;
  hasMedPod?: boolean;
  weather?: WeatherState;
  hazardLevel: number; // 0..1 from planet atmosphere
  shieldRating: number; // 0..1 from ship atmosShield
  daemonBoost: number; // bonus regen from AEGIS/VITAL daemons
  sprinting: boolean;
  flying: boolean;
}

export function stepSurvival(prev: SurvivalState, p: SurvivalTickParams): SurvivalState {
  const next: SurvivalState = {
    ...prev,
    stamina: prev.stamina ?? 100,
    fatigue: prev.fatigue ?? 100,
    radiation: prev.radiation ?? 0,
    toxicity: prev.toxicity ?? 0,
  };
  const shelterFactor = Math.max(0, Math.min(1, (p.shelterPct ?? (p.inSafeZone ? 100 : 0)) / 100));

  if (p.inSafeZone || shelterFactor >= 0.75) {
    const o2Regen = p.hasOxygenUnit ? 26 : 18;
    const hpRegen = p.hasMedPod ? 10 : 4.5;
    next.oxygen = Math.min(100, next.oxygen + p.dt * (o2Regen + p.daemonBoost * 4));
    next.thermal = Math.min(100, next.thermal + p.dt * 18);
    next.shield = Math.min(next.maxShield, next.shield + p.dt * (14 + p.daemonBoost * 3));
    next.health = Math.min(next.maxHealth, next.health + p.dt * (hpRegen + p.daemonBoost * 2));
    next.stamina = Math.min(100, next.stamina + p.dt * 24);
    next.radiation = Math.max(0, next.radiation - p.dt * (p.hasMedPod ? 6.5 : 2.8));
    next.toxicity = Math.max(0, next.toxicity - p.dt * (p.hasOxygenUnit ? 7.2 : 3.2));
    next.fatigue = Math.min(100, next.fatigue + p.dt * (p.hasMedPod ? 2.4 : 0.65));
    next.hydration = Math.max(0, next.hydration - p.dt * 0.04);
    next.nutrition = Math.max(0, next.nutrition - p.dt * 0.03);
    return next;
  }

  // Outside (partially mitigated by any nearby walls/roofs, armor, and ship atmosphere shield)
  const w = p.weather;
  const coverMit = 1 - shelterFactor * 0.65;
  const suitMit = 1 - Math.min(0.75, p.shieldRating * 0.45 + next.armorLevel * 0.08);
  const mitigation = coverMit * suitMit;

  const o2Rate = (0.3 + p.hazardLevel * 0.7 + (w?.o2Penalty ?? 0)) * mitigation + (p.flying ? 0.22 : 0);
  const hydRate = 0.14 + (p.sprinting ? 0.12 : 0) + (p.hazardLevel * 0.15 * mitigation);
  const nutRate = 0.11 + (p.sprinting ? 0.08 : 0);
  const thermBase = p.hazardLevel > 0.35 ? (p.hazardLevel - 0.3) * 1.1 : -3.0;
  const thermRate = (thermBase + (w?.thermalPenalty ?? 0)) * mitigation;

  next.oxygen = Math.max(0, Math.min(100, next.oxygen - o2Rate * p.dt));
  next.hydration = Math.max(0, Math.min(100, next.hydration - hydRate * p.dt));
  next.nutrition = Math.max(0, Math.min(100, next.nutrition - nutRate * p.dt));
  next.thermal = Math.max(0, Math.min(100, next.thermal - thermRate * p.dt));

  // Stamina drain when sprinting/flying, recovery when resting/walking
  if (p.sprinting || p.flying) {
    next.stamina = Math.max(0, next.stamina - p.dt * (p.sprinting ? 14 : 6));
  } else {
    next.stamina = Math.min(100, next.stamina + p.dt * 12);
  }

  // Fatigue slowly decreases during long surface expeditions
  next.fatigue = Math.max(0, next.fatigue - p.dt * (p.sprinting ? 0.22 : 0.08));

  // Radiation & toxicity rise during storms/high-hazard worlds, fade gently in clear air
  const radGain = ((w?.radPenalty ?? 0) + Math.max(0, p.hazardLevel - 0.52) * 0.9) * mitigation;
  next.radiation = Math.max(0, Math.min(100, next.radiation + (radGain > 0.05 ? radGain : -0.4) * p.dt));

  const toxGain = (w?.toxinPenalty ?? 0) * mitigation;
  next.toxicity = Math.max(0, Math.min(100, next.toxicity + (toxGain > 0.05 ? toxGain : -0.55) * p.dt));

  // Passive suit shield trickle recharge
  next.shield = Math.min(next.maxShield, next.shield + p.dt * (1.8 + p.daemonBoost * 1.6));

  // Critical depletion damages health smoothly
  let hazardDmg = 0;
  if (next.oxygen <= 0) hazardDmg += 4.5;
  if (next.thermal <= 0) hazardDmg += 2.2;
  if (next.hydration <= 0) hazardDmg += 0.8;
  if (next.nutrition <= 0) hazardDmg += 0.7;
  if (next.radiation >= 85) hazardDmg += 1.6;
  if (next.toxicity >= 85) hazardDmg += 1.4;

  if (hazardDmg > 0) {
    next.health = Math.max(0, next.health - hazardDmg * p.dt);
  }
  return next;
}

export function restAtShelter(sv: SurvivalState, isMedPod = false): SurvivalState {
  return {
    ...sv,
    fatigue: 100,
    stamina: 100,
    oxygen: 100,
    thermal: 100,
    shield: sv.maxShield,
    health: isMedPod ? sv.maxHealth : Math.min(sv.maxHealth, sv.health + 40),
    radiation: Math.max(0, (sv.radiation ?? 0) - (isMedPod ? 80 : 35)),
    toxicity: Math.max(0, (sv.toxicity ?? 0) - (isMedPod ? 80 : 35)),
  };
}

export function applyCraftedItem(
  id: CraftedItemId,
  survival: SurvivalState
): { survival: SurvivalState; hullDelta: number; fuelDelta: number; message: string } {
  const next = { ...survival };
  switch (id) {
    case 'medkit':
      next.health = Math.min(next.maxHealth, next.health + 55);
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: '+55 Health restored' };
    case 'o2_canister':
      next.oxygen = Math.min(100, next.oxygen + 65);
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: '+65% Oxygen refilled' };
    case 'ration_pack':
      next.hydration = Math.min(100, next.hydration + 55);
      next.nutrition = Math.min(100, next.nutrition + 55);
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: '+55% Hydration & Nutrition' };
    case 'water_filter':
      next.hydration = Math.min(100, next.hydration + 55);
      next.toxicity = Math.max(0, (next.toxicity ?? 0) - 25);
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: '+55% Water & -25 Toxins' };
    case 'rad_serum':
      next.radiation = Math.max(0, (next.radiation ?? 0) - 65);
      next.health = Math.min(next.maxHealth, next.health + 15);
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: '-65 Radiation & +15 Health' };
    case 'stim_pack':
      next.stamina = 100;
      next.fatigue = Math.min(100, (next.fatigue ?? 100) + 45);
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: 'Stamina maxed & +45 Rest' };
    case 'shield_cell':
      next.shield = Math.min(next.maxShield, next.shield + 60);
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: '+60 Shield charged' };
    case 'ammo_pack':
      next.ammo = Math.min(next.maxAmmo, next.ammo + 45);
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: '+45 Plasma Ammo loaded' };
    case 'bio_gel':
      next.thermal = Math.min(100, next.thermal + 60);
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: '+60% Thermal suit integrity' };
    case 'alloy_plate':
      return { survival: next, hullDelta: 20, fuelDelta: 0, message: '+20 AETHER-01 Hull repaired' };
    case 'repair_foam':
      next.shield = Math.min(next.maxShield, next.shield + 35);
      return { survival: next, hullDelta: 30, fuelDelta: 0, message: '+30 Hull & +35 Shield sealed' };
    case 'warp_cell':
      return { survival: next, hullDelta: 0, fuelDelta: 55, message: '+55 Warp Fuel synthesized' };
    case 'weapon_kit':
      if (next.armorLevel < 5) {
        next.armorLevel += 1;
        next.defenseLevel = 2 + next.armorLevel * 2;
        next.maxShield += 20;
        next.shield = next.maxShield;
        next.maxHealth += 15;
        next.health = next.maxHealth;
        return { survival: next, hullDelta: 0, fuelDelta: 0, message: `Suit Armor upgraded to Mk.${next.armorLevel}` };
      }
      next.shield = next.maxShield;
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: 'Shield recharged (Max Armor)' };
    default:
      return { survival: next, hullDelta: 0, fuelDelta: 0, message: 'Component stored' };
  }
}
