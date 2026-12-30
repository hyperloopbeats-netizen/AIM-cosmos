import type { PlacedStructure, StructureKind } from './types';
import { PLANET_RADIUS } from './generators';

export type BuildCategory = 'structure' | 'shelter' | 'decor' | 'outpost' | 'galactic';

export interface BasePartSpec {
  kind: StructureKind;
  category: BuildCategory;
  name: string;
  shortDesc: string;
  snapGrid: boolean;
  allowOverlap: boolean; // Floors, roofs, rugs, and wall decorations can sit near each other
  protectionValue: number; // Contribution to base shelter rating
  powerDelta: number; // + generates power, - consumes power
  cargoBonus: number;
  hasDoor?: boolean;
  hasBed?: boolean;
}

export const BASE_PART_SPECS: Record<StructureKind, BasePartSpec> = {
  // Modular Home Architecture
  floor_tile: {
    kind: 'floor_tile',
    category: 'structure',
    name: 'Deck Floor',
    shortDesc: 'Insulated pressurized foundation slab',
    snapGrid: true,
    allowOverlap: true,
    protectionValue: 8,
    powerDelta: 0,
    cargoBonus: 0,
  },
  wall_solid: {
    kind: 'wall_solid',
    category: 'structure',
    name: 'Bulkhead Wall',
    shortDesc: 'Armored storm-proof exterior wall',
    snapGrid: true,
    allowOverlap: true,
    protectionValue: 18,
    powerDelta: 0,
    cargoBonus: 0,
  },
  wall_window: {
    kind: 'wall_window',
    category: 'structure',
    name: 'Window Wall',
    shortDesc: 'Reinforced glass panoramic bulkhead',
    snapGrid: true,
    allowOverlap: true,
    protectionValue: 15,
    powerDelta: 0,
    cargoBonus: 0,
  },
  wall_door: {
    kind: 'wall_door',
    category: 'structure',
    name: 'Airlock Door',
    shortDesc: 'Sealing doorway — press [E] to open/close',
    snapGrid: true,
    allowOverlap: true,
    protectionValue: 16,
    powerDelta: -1,
    cargoBonus: 0,
    hasDoor: true,
  },
  roof_panel: {
    kind: 'roof_panel',
    category: 'structure',
    name: 'Roof Panel',
    shortDesc: 'Thermal & radiation overhead roof cap',
    snapGrid: true,
    allowOverlap: true,
    protectionValue: 24,
    powerDelta: 0,
    cargoBonus: 0,
  },
  ramp_stair: {
    kind: 'ramp_stair',
    category: 'structure',
    name: 'Entry Ramp',
    shortDesc: 'Angled deck access stair',
    snapGrid: true,
    allowOverlap: true,
    protectionValue: 0,
    powerDelta: 0,
    cargoBonus: 0,
  },

  // Protection & Gear Systems
  shelter_core: {
    kind: 'shelter_core',
    category: 'shelter',
    name: 'Shelter Core',
    shortDesc: 'Pressurizes home & shields against storms',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 35,
    powerDelta: -4,
    cargoBonus: 0,
  },
  gear_locker: {
    kind: 'gear_locker',
    category: 'shelter',
    name: 'Gear Locker',
    shortDesc: 'Locks & protects cargo/gear (+30 capacity)',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 8,
    powerDelta: -1,
    cargoBonus: 30,
  },
  o2_scrubber: {
    kind: 'o2_scrubber',
    category: 'shelter',
    name: 'O₂ Scrubber',
    shortDesc: 'Refills O₂, clears toxins & steadies temp',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 14,
    powerDelta: -2,
    cargoBonus: 0,
  },
  med_pod: {
    kind: 'med_pod',
    category: 'shelter',
    name: 'Medbay Pod',
    shortDesc: 'Heals HP, flushes rads & restores rest',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 12,
    powerDelta: -3,
    cargoBonus: 0,
    hasBed: true,
  },

  // Interior Decorations
  decor_lamp: {
    kind: 'decor_lamp',
    category: 'decor',
    name: 'Hab Lamp',
    shortDesc: 'Warm standing interior beacon light',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 0,
    powerDelta: -0.5,
    cargoBonus: 0,
  },
  decor_table: {
    kind: 'decor_table',
    category: 'decor',
    name: 'Desk & Chair',
    shortDesc: 'Workbench terminal desk with seat',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 0,
    powerDelta: 0,
    cargoBonus: 0,
  },
  decor_bed: {
    kind: 'decor_bed',
    category: 'decor',
    name: 'Crew Bunk',
    shortDesc: 'Rest station — restores Fatigue & Stamina',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 4,
    powerDelta: 0,
    cargoBonus: 0,
    hasBed: true,
  },
  decor_plant: {
    kind: 'decor_plant',
    category: 'decor',
    name: 'Indoor Flora',
    shortDesc: 'Bioluminescent potted oxygen plant',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 3,
    powerDelta: 0,
    cargoBonus: 0,
  },
  decor_rug: {
    kind: 'decor_rug',
    category: 'decor',
    name: 'Deck Mat',
    shortDesc: 'Insulated woven cabin floor rug',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 0,
    powerDelta: 0,
    cargoBonus: 0,
  },
  decor_flag: {
    kind: 'decor_flag',
    category: 'decor',
    name: 'Colony Banner',
    shortDesc: 'Tall lighted claim pennant',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 0,
    powerDelta: 0,
    cargoBonus: 0,
  },
  floor_carpet: {
    kind: 'floor_carpet',
    category: 'structure',
    name: 'Lounge Floor',
    shortDesc: 'Insulated warm-weave interior floor slab',
    snapGrid: true,
    allowOverlap: true,
    protectionValue: 10,
    powerDelta: 0,
    cargoBonus: 0,
  },
  wall_arch: {
    kind: 'wall_arch',
    category: 'structure',
    name: 'Doorway Arch',
    shortDesc: 'Open interior passage between rooms',
    snapGrid: true,
    allowOverlap: true,
    protectionValue: 8,
    powerDelta: 0,
    cargoBonus: 0,
  },
  decor_sofa: {
    kind: 'decor_sofa',
    category: 'decor',
    name: 'Lounge Sofa',
    shortDesc: 'Plush crew seating sofa',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 3,
    powerDelta: 0,
    cargoBonus: 0,
  },
  decor_shelf: {
    kind: 'decor_shelf',
    category: 'decor',
    name: 'Storage Shelf',
    shortDesc: 'Display shelving (+10 cargo capacity)',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 2,
    powerDelta: 0,
    cargoBonus: 10,
  },
  decor_screen: {
    kind: 'decor_screen',
    category: 'decor',
    name: 'Holo Screen',
    shortDesc: 'Wall-style ambient star-map display',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 0,
    powerDelta: -0.5,
    cargoBonus: 0,
  },
  decor_counter: {
    kind: 'decor_counter',
    category: 'decor',
    name: 'Galley Counter',
    shortDesc: 'Kitchen prep unit & ration sink',
    snapGrid: false,
    allowOverlap: true,
    protectionValue: 2,
    powerDelta: -0.5,
    cargoBonus: 0,
  },

  // Outpost & Mining Operations
  hab_dome: {
    kind: 'hab_dome',
    category: 'outpost',
    name: 'Hab Dome',
    shortDesc: 'Prefab pressurized surface shelter',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 65,
    powerDelta: -3,
    cargoBonus: 0,
  },
  solar_array: {
    kind: 'solar_array',
    category: 'outpost',
    name: 'Solar Array',
    shortDesc: '+12 grid power & fuel recharge',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 0,
    powerDelta: 12,
    cargoBonus: 0,
  },
  mining_beacon: {
    kind: 'mining_beacon',
    category: 'outpost',
    name: 'Mining Beacon',
    shortDesc: 'Light surface extractor (+1 ore/cycle)',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 0,
    powerDelta: -2,
    cargoBonus: 0,
  },
  auto_drill: {
    kind: 'auto_drill',
    category: 'outpost',
    name: 'Auto-Drill Rig',
    shortDesc: 'Heavy on-planet rig (+4 renewable ore/cycle)',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 0,
    powerDelta: -5,
    cargoBonus: 0,
  },
  orbital_uplink: {
    kind: 'orbital_uplink',
    category: 'outpost',
    name: 'Orbital Uplink',
    shortDesc: '+35% off-planet mining fleet yield',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 0,
    powerDelta: -4,
    cargoBonus: 0,
  },
  landing_pad: {
    kind: 'landing_pad',
    category: 'outpost',
    name: 'Landing Pad',
    shortDesc: 'Beacon-lit outpost landing apron',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 0,
    powerDelta: 0,
    cargoBonus: 0,
  },
  bio_planter: {
    kind: 'bio_planter',
    category: 'outpost',
    name: 'Bio Planter',
    shortDesc: 'Grows rations, O₂ & research XP',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 6,
    powerDelta: -1,
    cargoBonus: 0,
  },
  cargo_silo: {
    kind: 'cargo_silo',
    category: 'outpost',
    name: 'Cargo Silo',
    shortDesc: 'Surface vault (+15 cargo capacity)',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 0,
    powerDelta: 0,
    cargoBonus: 15,
  },
  defense_turret: {
    kind: 'defense_turret',
    category: 'outpost',
    name: 'AEGIS Turret',
    shortDesc: 'Automated plasma base defense sentry',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 10,
    powerDelta: -3,
    cargoBonus: 0,
  },
  // Planetary & Galactic Link Builds
  base_beacon: {
    kind: 'base_beacon',
    category: 'galactic',
    name: 'Map Beacon',
    shortDesc: 'Maps & labels this outpost on Planet Map',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 4,
    powerDelta: -1,
    cargoBonus: 0,
  },
  warp_gate: {
    kind: 'warp_gate',
    category: 'galactic',
    name: 'Warp Gate',
    shortDesc: 'Links star systems for low-fuel instant jump',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 12,
    powerDelta: -6,
    cargoBonus: 0,
  },
  subspace_relay: {
    kind: 'subspace_relay',
    category: 'galactic',
    name: 'Subspace Relay',
    shortDesc: '+45% output across linked mining & ranches',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 6,
    powerDelta: -5,
    cargoBonus: 0,
  },
  star_harvester: {
    kind: 'star_harvester',
    category: 'galactic',
    name: 'Star Harvester',
    shortDesc: 'Harvests trace He³ / Aetherium / Dark Matter',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 0,
    powerDelta: 18,
    cargoBonus: 0,
  },
  colony_nexus: {
    kind: 'colony_nexus',
    category: 'galactic',
    name: 'Colony Nexus',
    shortDesc: 'Master hub linking all bases across galaxies',
    snapGrid: false,
    allowOverlap: false,
    protectionValue: 28,
    powerDelta: -8,
    cargoBonus: 40,
  },
};

export const BUILD_CATEGORIES: Array<{ id: BuildCategory; label: string }> = [
  { id: 'structure', label: 'Home Parts' },
  { id: 'shelter', label: 'Protection' },
  { id: 'decor', label: 'Decor' },
  { id: 'outpost', label: 'Mining & Base' },
  { id: 'galactic', label: 'Galactic' },
];

export type ShelterStatus = 'Exposed' | 'Partial Cover' | 'Pressurized Home' | 'Fortified Sanctuary';

export interface BaseProtectionReport {
  protectionPct: number; // 0..100
  shelterStatus: ShelterStatus;
  isEnclosed: boolean;
  gearProtected: boolean;
  hasOxygenUnit: boolean;
  hasMedPod: boolean;
  hasBedNearby: boolean;
  powerGenerated: number;
  powerConsumed: number;
  powerOnline: boolean;
  nearbyWalls: number;
  nearbyFloors: number;
  nearbyRoofs: number;
  nearbyDoors: number;
  defenseBonus: number;
}

// Evaluates how well constructed walls, floors, doors, windows, roofs & shelter modules
// protect the player and their gear at a given unit-sphere direction (or overall on planet).
export function evaluateBaseProtection(
  playerDir: [number, number, number],
  planetStructures: PlacedStructure[],
  planetRadius = PLANET_RADIUS,
  inShipCabin = false
): BaseProtectionReport {
  let powerGenerated = 10; // Baseline AETHER-01 ship relay
  let powerConsumed = 0;
  let totalGearLockers = 0;

  for (const s of planetStructures) {
    const spec = BASE_PART_SPECS[s.kind];
    if (!spec) continue;
    if (spec.powerDelta >= 0) powerGenerated += spec.powerDelta;
    else powerConsumed += Math.abs(spec.powerDelta);
    if (s.kind === 'gear_locker' || s.kind === 'cargo_silo') totalGearLockers++;
  }

  const powerOnline = powerGenerated >= powerConsumed;

  if (inShipCabin) {
    return {
      protectionPct: 100,
      shelterStatus: 'Fortified Sanctuary',
      isEnclosed: true,
      gearProtected: true,
      hasOxygenUnit: true,
      hasMedPod: true,
      hasBedNearby: true,
      powerGenerated,
      powerConsumed,
      powerOnline: true,
      nearbyWalls: 4,
      nearbyFloors: 4,
      nearbyRoofs: 4,
      nearbyDoors: 1,
      defenseBonus: 8,
    };
  }

  const pLen = Math.hypot(playerDir[0], playerDir[1], playerDir[2]) || 1;
  const px = playerDir[0] / pLen;
  const py = playerDir[1] / pLen;
  const pz = playerDir[2] / pLen;

  let nearbyWalls = 0;
  let nearbyFloors = 0;
  let nearbyRoofs = 0;
  let nearbyDoors = 0;
  let hasHabDome = false;
  let hasShelterCore = false;
  let hasOxygenUnit = false;
  let hasMedPod = false;
  let hasBedNearby = false;
  let rawScore = 0;

  for (const s of planetStructures) {
    const len = Math.hypot(s.x, s.y, s.z) || 1;
    const isUnit = len > 0.75 && len < 1.35;
    const sx = isUnit ? s.x / len : s.x / Math.hypot(s.x, planetRadius, s.z);
    const sy = isUnit ? s.y / len : planetRadius / Math.hypot(s.x, planetRadius, s.z);
    const sz = isUnit ? s.z / len : s.z / Math.hypot(s.x, planetRadius, s.z);

    const dot = Math.max(-1, Math.min(1, px * sx + py * sy + pz * sz));
    const surfaceDist = Math.acos(dot) * planetRadius;
    if (surfaceDist > 12) continue;

    const spec = BASE_PART_SPECS[s.kind];
    if (!spec) continue;
    rawScore += spec.protectionValue * (surfaceDist < 7 ? 1 : 0.6);

    if (s.kind === 'wall_solid' || s.kind === 'wall_window' || s.kind === 'wall_arch') nearbyWalls++;
    if (s.kind === 'wall_door') {
      nearbyDoors++;
      nearbyWalls++;
    }
    if (s.kind === 'floor_tile' || s.kind === 'floor_carpet') nearbyFloors++;
    if (s.kind === 'roof_panel') nearbyRoofs++;
    if (s.kind === 'hab_dome' && surfaceDist < 8.5) hasHabDome = true;
    if (s.kind === 'shelter_core' && surfaceDist < 11.5) hasShelterCore = true;
    if (s.kind === 'o2_scrubber' && surfaceDist < 10.5) hasOxygenUnit = true;
    if (s.kind === 'med_pod' && surfaceDist < 9.5) {
      hasMedPod = true;
      hasBedNearby = true;
    }
    if (s.kind === 'decor_bed' && surfaceDist < 7.5) hasBedNearby = true;
  }

  // Enclosure rule: either a prefab Hab Dome, powered Shelter Core, or >= 2 walls + roof (or >= 3 walls + floor)
  const modularEnclosed =
    (nearbyWalls >= 2 && nearbyRoofs >= 1) || (nearbyWalls >= 3 && nearbyFloors >= 1);
  const isEnclosed = hasHabDome || (hasShelterCore && powerOnline) || modularEnclosed;

  if (!powerOnline && !modularEnclosed && !hasHabDome) {
    rawScore *= 0.65;
  }

  const protectionPct = Math.max(0, Math.min(100, Math.round(rawScore)));
  let shelterStatus: ShelterStatus = 'Exposed';
  if (protectionPct >= 85 && (isEnclosed || hasHabDome)) {
    shelterStatus = 'Fortified Sanctuary';
  } else if (isEnclosed || protectionPct >= 55) {
    shelterStatus = 'Pressurized Home';
  } else if (protectionPct >= 18) {
    shelterStatus = 'Partial Cover';
  }

  return {
    protectionPct,
    shelterStatus,
    isEnclosed,
    gearProtected: totalGearLockers > 0 || hasHabDome || isEnclosed,
    hasOxygenUnit: hasOxygenUnit || hasHabDome,
    hasMedPod,
    hasBedNearby,
    powerGenerated,
    powerConsumed,
    powerOnline,
    nearbyWalls,
    nearbyFloors,
    nearbyRoofs,
    nearbyDoors,
    defenseBonus: isEnclosed ? 4 + Math.min(6, Math.floor(protectionPct / 20)) : Math.floor(protectionPct / 30),
  };
}

export function computeBasePower(structures: PlacedStructure[]): {
  generated: number;
  consumed: number;
  online: boolean;
  uplinkBonus: number;
} {
  let generated = 10;
  let consumed = 0;
  let uplinks = 0;
  for (const s of structures) {
    const spec = BASE_PART_SPECS[s.kind];
    if (!spec) continue;
    if (spec.powerDelta >= 0) generated += spec.powerDelta;
    else consumed += Math.abs(spec.powerDelta);
    if (s.kind === 'orbital_uplink') uplinks++;
  }
  return {
    generated,
    consumed,
    online: generated >= consumed,
    uplinkBonus: 1 + uplinks * 0.35,
  };
}
