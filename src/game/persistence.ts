import { sanitizeMarket } from './market';
import { createCodex, sanitizeCodex } from './codex';
import { createLogistics, sanitizeLogistics } from './logistics';
import { createFactionState, sanitizeFactionState } from './factions';
import { sanitizeEcology } from './ecosystems';
import { sanitizeColonies } from './colonies';
import { sanitizeDaemonOps } from './daemonOps';
import { sanitizeCrew } from './crew';
import { sanitizeNames } from './naming';
import { sanitizeStations } from './stations';
import { sanitizeSpaceSites } from './spaceSites';
import { sanitizeOrbitalScans } from './orbitalScan';
import type { ResourceBag, SaveData, ShipStats, UpgradeId } from './types';
import { DEFAULT_SHIP_BLUEPRINT } from './shipDsl';
import { createInitialCraftedInventory, createInitialSurvival } from './survival';
import { createInitialWeapon } from './combat';
import { createInitialAnimalParts } from './domestication';
import { createEmptyDeltaStore, hydrateDeltaStore } from './deltaStore';
import { GENERATOR_VERSION } from './worldHierarchy';
import { SAVE_VERSION, migrateSave } from './saveMigrations';

/** Where the current save lives. */
export const STORAGE_KEY = 'aim_cosmos_save';
/** Older keys we still read from, newest first. Never deleted, so they act as a backup. */
export const LEGACY_STORAGE_KEYS = ['aim_cosmos_save_v1'];
/** A save we could not read (corrupt, or from a newer game) is copied here before anything overwrites it. */
export const BACKUP_STORAGE_KEY = 'aim_cosmos_save_backup';

/** The subset of the Web Storage API persistence needs, so tests can pass an in-memory store. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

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
    version: SAVE_VERSION,
    savedAt: null,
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
    visitedCabin: false,
    usedFlight: false,
    survival: createInitialSurvival(),
    crafted: createInitialCraftedInventory(),
    weapon: createInitialWeapon(),
    miningOps: [],
    tamedAnimals: [],
    animalParts: createInitialAnimalParts(),
    baseRecords: [],
    generatorVersion: GENERATOR_VERSION,
    worldDeltas: createEmptyDeltaStore(GENERATOR_VERSION),
    worldDeltasExternal: false,
    marketState: {},
    codex: createCodex(),
    logistics: createLogistics(),
    factions: createFactionState(),
    ecology: {},
    colonies: {},
    daemonOps: { posts: {}, runs: {} },
    crew: { members: {}, banter: [], lastBanterAt: 0 },
    names: { planets: {}, species: {}, sites: {} },
    stations: { active: [], taken: [], done: 0, pirates: 0 },
    spaceSites: { explored: [] },
    orbitalScans: { found: [], claimed: [] },
  };
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Merges a migrated save over the defaults so every field exists and has the right type. */
export function normalizeSave(parsed: Partial<SaveData>): SaveData {
  const def = createDefaultSave();
  return {
    ...def,
    ...parsed,
    version: SAVE_VERSION,
    savedAt: typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : null,
    systemX: finiteOr(parsed.systemX, def.systemX),
    systemY: finiteOr(parsed.systemY, def.systemY),
    sunIndex: finiteOr(parsed.sunIndex, def.sunIndex),
    planetIndex: finiteOr(parsed.planetIndex, def.planetIndex),
    resources: { ...def.resources, ...(parsed.resources ?? {}) },
    stats: { ...def.stats, ...(parsed.stats ?? {}) },
    upgrades: { ...def.upgrades, ...(parsed.upgrades ?? {}) },
    unlockedMatrix: Array.isArray(parsed.unlockedMatrix) ? parsed.unlockedMatrix : [],
    visitedSystems: Array.isArray(parsed.visitedSystems) ? parsed.visitedSystems : ['0:0'],
    scannedPlanets: Array.isArray(parsed.scannedPlanets) ? parsed.scannedPlanets : [],
    daemonsEnabled: parsed.daemonsEnabled && typeof parsed.daemonsEnabled === 'object' ? parsed.daemonsEnabled : {},
    shipBlueprint: typeof parsed.shipBlueprint === 'string' ? parsed.shipBlueprint : DEFAULT_SHIP_BLUEPRINT,
    placedStructures: Array.isArray(parsed.placedStructures) ? parsed.placedStructures : [],
    claimedGoals: Array.isArray(parsed.claimedGoals) ? parsed.claimedGoals : [],
    visitedCabin: parsed.visitedCabin === true,
    usedFlight: parsed.usedFlight === true,
    survival: { ...createInitialSurvival(), ...(parsed.survival ?? {}) },
    crafted: { ...createInitialCraftedInventory(), ...(parsed.crafted ?? {}) },
    weapon: { ...createInitialWeapon(), ...(parsed.weapon ?? {}) },
    miningOps: Array.isArray(parsed.miningOps) ? parsed.miningOps : [],
    tamedAnimals: Array.isArray(parsed.tamedAnimals) ? parsed.tamedAnimals : [],
    animalParts: { ...createInitialAnimalParts(), ...(parsed.animalParts ?? {}) },
    baseRecords: Array.isArray(parsed.baseRecords) ? parsed.baseRecords : [],
    generatorVersion: GENERATOR_VERSION,
    worldDeltas: hydrateDeltaStore(parsed.worldDeltas),
    worldDeltasExternal: parsed.worldDeltasExternal === true,
    // Validated by the mission code on load; anything else is dropped there.
    sideMission: parsed.sideMission && typeof parsed.sideMission === 'object' ? parsed.sideMission : null,
    marketState: sanitizeMarket(parsed.marketState),
    codex: sanitizeCodex(parsed.codex),
    logistics: sanitizeLogistics(parsed.logistics),
    factions: sanitizeFactionState(parsed.factions),
    ecology: sanitizeEcology(parsed.ecology),
    colonies: sanitizeColonies(parsed.colonies),
    daemonOps: sanitizeDaemonOps(parsed.daemonOps),
    crew: sanitizeCrew(parsed.crew),
    names: sanitizeNames(parsed.names),
    stations: sanitizeStations(parsed.stations),
    spaceSites: sanitizeSpaceSites(parsed.spaceSites),
    orbitalScans: sanitizeOrbitalScans(parsed.orbitalScans),
  };
}

export type LoadNotice = 'fresh' | 'loaded' | 'migrated' | 'corrupt-backed-up' | 'newer-version-backed-up';

export interface LoadResult {
  save: SaveData;
  notice: LoadNotice;
  fromVersion?: number;
}

/** Parses, migrates and normalizes one stored JSON string. */
export function parseStoredSave(raw: string): LoadResult | { error: 'corrupt' | 'newer-version'; fromVersion?: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: 'corrupt' };
  }
  const outcome = migrateSave(parsed);
  if (!outcome.ok) {
    return outcome.reason === 'newer-version'
      ? { error: 'newer-version', fromVersion: outcome.fromVersion }
      : { error: 'corrupt' };
  }
  return {
    save: normalizeSave(outcome.save as Partial<SaveData>),
    notice: outcome.migrated ? 'migrated' : 'loaded',
    fromVersion: outcome.fromVersion,
  };
}

/**
 * Loads the save, migrating older versions forward. A save that can't be read
 * is copied to BACKUP_STORAGE_KEY first, so a bad update never silently wipes progress.
 */
export function loadSaveWithReport(storage: StorageLike | null = defaultStorage()): LoadResult {
  if (!storage) return { save: createDefaultSave(), notice: 'fresh' };
  for (const key of [STORAGE_KEY, ...LEGACY_STORAGE_KEYS]) {
    let raw: string | null = null;
    try {
      raw = storage.getItem(key);
    } catch {
      raw = null;
    }
    if (!raw) continue;
    const result = parseStoredSave(raw);
    if ('save' in result) {
      // A save read from a legacy key always counts as migrated.
      return key === STORAGE_KEY ? result : { ...result, notice: 'migrated' };
    }
    try {
      storage.setItem(BACKUP_STORAGE_KEY, raw);
    } catch {
      // Storage full: the original key is still untouched until the next save.
    }
    return {
      save: createDefaultSave(),
      notice: result.error === 'newer-version' ? 'newer-version-backed-up' : 'corrupt-backed-up',
      fromVersion: result.fromVersion,
    };
  }
  return { save: createDefaultSave(), notice: 'fresh' };
}

export function loadSave(): SaveData {
  return loadSaveWithReport().save;
}

export type PersistResult =
  | { ok: true; bytes: number }
  | { ok: false; reason: 'unavailable' | 'quota' | 'error' };

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

/**
 * Writes the save. When world deltas live in IndexedDB (worldDeltasExternal),
 * they are left out of the localStorage copy so it stays small.
 * Returns why a write failed so the game can warn the player instead of
 * pretending the save worked.
 */
export function persistSave(data: SaveData, storage: StorageLike | null = defaultStorage(), now = Date.now()): PersistResult {
  if (!storage) return { ok: false, reason: 'unavailable' };
  const toWrite: SaveData = {
    ...data,
    version: SAVE_VERSION,
    savedAt: now,
    ...(data.worldDeltasExternal
      ? { worldDeltas: createEmptyDeltaStore(data.worldDeltas?.generatorVersion ?? GENERATOR_VERSION) }
      : {}),
  };
  const json = JSON.stringify(toWrite);
  try {
    storage.setItem(STORAGE_KEY, json);
    return { ok: true, bytes: json.length };
  } catch (err) {
    return { ok: false, reason: isQuotaError(err) ? 'quota' : 'error' };
  }
}

export function clearSave(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  for (const key of [STORAGE_KEY, ...LEGACY_STORAGE_KEYS]) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore
    }
  }
}

const EXPORT_FORMAT = 'aim-cosmos-save';

/** A portable copy of the save, with world deltas always included. */
export function exportSave(data: SaveData, now = Date.now()): string {
  return JSON.stringify(
    {
      format: EXPORT_FORMAT,
      exportedAt: new Date(now).toISOString(),
      save: { ...data, version: SAVE_VERSION, savedAt: now, worldDeltasExternal: false },
    },
    null,
    2,
  );
}

export type ImportResult =
  | { ok: true; save: SaveData; fromVersion: number }
  | { ok: false; reason: 'not-json' | 'not-a-save' | 'newer-version' };

/** Reads an exported save (or a raw stored save) and migrates it to the current version. */
export function importSave(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-json' };
  }
  const inner =
    parsed && typeof parsed === 'object' && (parsed as { format?: unknown }).format === EXPORT_FORMAT
      ? (parsed as { save?: unknown }).save
      : parsed;
  if (!inner || typeof inner !== 'object' || !('resources' in inner) || !('stats' in inner)) {
    return { ok: false, reason: 'not-a-save' };
  }
  const outcome = migrateSave(inner);
  if (!outcome.ok) {
    return { ok: false, reason: outcome.reason === 'newer-version' ? 'newer-version' : 'not-a-save' };
  }
  const save = normalizeSave(outcome.save as Partial<SaveData>);
  // Imported world deltas arrive inline; the game moves them to IndexedDB on the next save.
  return { ok: true, save: { ...save, worldDeltasExternal: false }, fromVersion: outcome.fromVersion };
}
