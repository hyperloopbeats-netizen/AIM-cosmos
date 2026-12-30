/**
 * Keystone nodes in the research matrix (roadmap item 13, G3).
 *
 * A keystone is a matrix node that unlocks content rather than a flat bonus:
 * advanced structures, weapon fire modes, crafting recipes and warp gate tiers.
 * Content you already use stays open, so an old save loses nothing: a structure
 * you have placed, the fire mode you have selected and a recipe you have made
 * before all count as unlocked.
 */
import type { CraftedItemId } from './survival';
import type { WeaponFireMode } from './combat';
import type { StructureKind } from './types';

export type KeystoneUnlock =
  | { kind: 'structure'; structure: StructureKind }
  | { kind: 'fireMode'; mode: WeaponFireMode }
  | { kind: 'recipe'; recipe: CraftedItemId }
  | { kind: 'gateTier'; tier: number };

export interface Keystone {
  row: number;
  col: number;
  name: string;
  unlock: KeystoneUnlock;
  /** One line for the matrix panel. */
  label: string;
}

/**
 * Each keystone sits a few steps from the start of its discipline's band
 * (row 10 x d, column 0), so every one can be reached by a path of unlocks.
 */
export const KEYSTONES: Keystone[] = [
  { row: 2, col: 5, name: 'Gate Harmonics I', unlock: { kind: 'gateTier', tier: 1 }, label: 'Warp gates and nexus links cut 5% more fuel' },
  { row: 5, col: 12, name: 'Gate Harmonics II', unlock: { kind: 'gateTier', tier: 2 }, label: 'Warp gates and nexus links cut another 5%' },
  { row: 3, col: 9, name: 'Warp Cell Synthesis', unlock: { kind: 'recipe', recipe: 'warp_cell' }, label: 'Unlocks the Warp Cell recipe' },
  { row: 33, col: 4, name: 'Coherent Beam Optics', unlock: { kind: 'fireMode', mode: 'lance' }, label: 'Unlocks the Beam Lance fire mode' },
  { row: 36, col: 10, name: 'Mass Driver Optics', unlock: { kind: 'fireMode', mode: 'rail' }, label: 'Unlocks the Rail Slug fire mode' },
  { row: 52, col: 4, name: 'Plasma Containment', unlock: { kind: 'recipe', recipe: 'plasma_coil' }, label: 'Unlocks the Plasma Coil recipe' },
  { row: 55, col: 9, name: 'Nanofabrication', unlock: { kind: 'recipe', recipe: 'nano_circuit' }, label: 'Unlocks the Nano Circuit recipe' },
  { row: 72, col: 3, name: 'Gate Schematics', unlock: { kind: 'structure', structure: 'warp_gate' }, label: 'Unlocks the Warp Gate structure' },
  { row: 73, col: 7, name: 'Subspace Theory', unlock: { kind: 'structure', structure: 'subspace_relay' }, label: 'Unlocks the Subspace Relay structure' },
  { row: 76, col: 12, name: 'Colony Charter', unlock: { kind: 'structure', structure: 'colony_nexus' }, label: 'Unlocks the Colony Nexus structure' },
  { row: 93, col: 8, name: 'Stellar Siphon', unlock: { kind: 'structure', structure: 'star_harvester' }, label: 'Unlocks the Star Harvester structure' },
];

const BY_CELL = new Map(KEYSTONES.map((k) => [`${k.row}:${k.col}`, k]));

export function keystoneAt(row: number, col: number): Keystone | undefined {
  return BY_CELL.get(`${row}:${col}`);
}

export const GATED_STRUCTURES = new Set<StructureKind>(
  KEYSTONES.flatMap((k) => (k.unlock.kind === 'structure' ? [k.unlock.structure] : []))
);
export const GATED_FIRE_MODES = new Set<WeaponFireMode>(
  KEYSTONES.flatMap((k) => (k.unlock.kind === 'fireMode' ? [k.unlock.mode] : []))
);
export const GATED_RECIPES = new Set<CraftedItemId>(
  KEYSTONES.flatMap((k) => (k.unlock.kind === 'recipe' ? [k.unlock.recipe] : []))
);

export interface UnlockedContent {
  structures: Set<StructureKind>;
  fireModes: Set<WeaponFireMode>;
  recipes: Set<CraftedItemId>;
  gateTier: number;
}

/** What the unlocked keystones open, plus what the player already uses. */
export function unlockedContent(
  unlockedCells: Iterable<string>,
  owned: { structures?: Iterable<StructureKind>; fireMode?: WeaponFireMode; recipes?: Iterable<CraftedItemId> } = {}
): UnlockedContent {
  const out: UnlockedContent = { structures: new Set(), fireModes: new Set(), recipes: new Set(), gateTier: 0 };
  for (const id of unlockedCells) {
    const k = BY_CELL.get(id);
    if (!k) continue;
    const u = k.unlock;
    if (u.kind === 'structure') out.structures.add(u.structure);
    else if (u.kind === 'fireMode') out.fireModes.add(u.mode);
    else if (u.kind === 'recipe') out.recipes.add(u.recipe);
    else out.gateTier = Math.max(out.gateTier, u.tier);
  }
  for (const s of owned.structures ?? []) if (GATED_STRUCTURES.has(s)) out.structures.add(s);
  if (owned.fireMode && GATED_FIRE_MODES.has(owned.fireMode)) out.fireModes.add(owned.fireMode);
  for (const r of owned.recipes ?? []) if (GATED_RECIPES.has(r)) out.recipes.add(r);
  return out;
}

export function structureAllowed(kind: StructureKind, content: UnlockedContent): boolean {
  return !GATED_STRUCTURES.has(kind) || content.structures.has(kind);
}

export function fireModeAllowed(mode: WeaponFireMode, content: UnlockedContent): boolean {
  return !GATED_FIRE_MODES.has(mode) || content.fireModes.has(mode);
}

export function recipeAllowed(recipe: CraftedItemId, content: UnlockedContent): boolean {
  return !GATED_RECIPES.has(recipe) || content.recipes.has(recipe);
}

/** The keystone that opens something, for a "research X first" message. */
export function keystoneFor(unlock: KeystoneUnlock): Keystone | undefined {
  return KEYSTONES.find((k) => JSON.stringify(k.unlock) === JSON.stringify(unlock));
}

/** Extra fuel discount on warp gate and nexus links for each gate tier. */
export const GATE_TIER_DISCOUNT = 0.05;
