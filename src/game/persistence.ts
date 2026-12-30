import type { ResourceBag, SaveData, ShipStats, UpgradeId } from './types';
import { DEFAULT_SHIP_BLUEPRINT } from './shipDsl';
import { createInitialCraftedInventory, createInitialSurvival } from './survival';
import { createInitialWeapon } from './combat';
import { createInitialAnimalParts } from './domestication';
import { createEmptyDeltaStore, hydrateDeltaStore } from './deltaStore';
import { GENERATOR_VERSION } from './worldHierarchy';

const STORAGE_KEY = 'aim_cosmos_save_v1';

export function createInitialResources(): ResourceBag {
  return {
    ferrite: 48,
    silicate: 32,
    helium3: 24,
    aetherium: 8,
    xenocrystal: 6,
    biopolymer: 16,
    darkmatter: 0,
    voidshard: 0,
  };
}

export function createInitialStats(): ShipStats {
  return {
    hull: 100,
    maxHull: 100,
    fuel: 120,
    maxFuel: 120,
    cargoCapacity: 220,
    miningRate: 8,
    warpRange: 45,
    shieldRating: 0.25,
    scanMultiplier: 1,
    credits: 140,
    researchXp: 0,
    systemsVisited: 1,
    planetsLanded: 1,
    floraScanned: 0,
    nodesMined: 0,
    creaturesDefeated: 0,
    cratesLooted: 0,
  };
}

export function createInitialUpgrades(): Record<UpgradeId, number> {
  return {
    miningLaser: 0,
    cargoHold: 0,
    hullPlating: 0,
    warpDrive: 0,
    atmosShield: 0,
    bioScanner: 0,
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    systemX: 0,
    systemY: 0,
    sunIndex: 42819,
    planetIndex: 3, // the temperate verdant world in the home system (generator 3)
    resources: createInitialResources(),
    stats: createInitialStats(),
    upgrades: createInitialUpgrades(),
    unlockedMatrix: [],
    visitedSystems: ['0:0'],
    scannedPlanets: [],
    daemonsEnabled: {},
    shipBlueprint: DEFAULT_SHIP_BLUEPRINT,
    terrainOverride: null,
    atmosphereOverride: null,
    floraOverride: null,
    placedStructures: [],
    claimedGoals: [],
    survival: createInitialSurvival(),
    crafted: createInitialCraftedInventory(),
    weapon: createInitialWeapon(),
    miningOps: [],
    tamedAnimals: [],
    animalParts: createInitialAnimalParts(),
    baseRecords: [],
    generatorVersion: GENERATOR_VERSION,
    worldDeltas: createEmptyDeltaStore(GENERATOR_VERSION),
  };
}

export function loadSave(): SaveData {
  if (typeof window === 'undefined') return createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) return createDefaultSave();
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      resources: { ...def.resources, ...(parsed.resources ?? {}) },
      stats: { ...def.stats, ...(parsed.stats ?? {}) },
      upgrades: { ...def.upgrades, ...(parsed.upgrades ?? {}) },
      unlockedMatrix: Array.isArray(parsed.unlockedMatrix) ? parsed.unlockedMatrix : [],
      visitedSystems: Array.isArray(parsed.visitedSystems) ? parsed.visitedSystems : ['0:0'],
      scannedPlanets: Array.isArray(parsed.scannedPlanets) ? parsed.scannedPlanets : [],
      daemonsEnabled: parsed.daemonsEnabled ?? {},
      shipBlueprint: typeof parsed.shipBlueprint === 'string' ? parsed.shipBlueprint : DEFAULT_SHIP_BLUEPRINT,
      placedStructures: Array.isArray(parsed.placedStructures) ? parsed.placedStructures : [],
      claimedGoals: Array.isArray(parsed.claimedGoals) ? parsed.claimedGoals : [],
      survival: { ...createInitialSurvival(), ...(parsed.survival ?? {}) },
      crafted: { ...createInitialCraftedInventory(), ...(parsed.crafted ?? {}) },
      weapon: { ...createInitialWeapon(), ...(parsed.weapon ?? {}) },
      miningOps: Array.isArray(parsed.miningOps) ? parsed.miningOps : [],
      tamedAnimals: Array.isArray(parsed.tamedAnimals) ? parsed.tamedAnimals : [],
      animalParts: { ...createInitialAnimalParts(), ...(parsed.animalParts ?? {}) },
      baseRecords: Array.isArray(parsed.baseRecords) ? parsed.baseRecords : [],
      generatorVersion: GENERATOR_VERSION,
      worldDeltas: hydrateDeltaStore(parsed.worldDeltas),
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(data: SaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearSave(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
