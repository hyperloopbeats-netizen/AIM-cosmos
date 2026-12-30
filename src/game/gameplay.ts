import type {
  InteractionPrompt,
  ResourceBag,
  ResourceId,
  StructureKind,
} from './types';
import { BASE_PART_SPECS } from './baseBuilding';

export interface StructureBlueprint {
  kind: StructureKind;
  name: string;
  role: string;
  cost: Partial<ResourceBag>;
  color: string;
  radius: number;
  passiveLabel: string;
}

export const STRUCTURE_CATALOG: StructureBlueprint[] = [
  // Modular Home Architecture
  {
    kind: 'floor_tile',
    name: 'Deck Floor',
    role: 'Pressurized insulated floor slab',
    cost: { ferrite: 3, silicate: 2 },
    color: '#64748b',
    radius: 1.9,
    passiveLabel: 'Home foundation',
  },
  {
    kind: 'wall_solid',
    name: 'Bulkhead Wall',
    role: 'Armored storm-proof wall',
    cost: { ferrite: 4, silicate: 2 },
    color: '#94a3b8',
    radius: 1.2,
    passiveLabel: 'Blocks storms & rads',
  },
  {
    kind: 'wall_window',
    name: 'Window Wall',
    role: 'Reinforced glass wall panel',
    cost: { ferrite: 3, silicate: 4 },
    color: '#38bdf8',
    radius: 1.2,
    passiveLabel: 'Sheltered view wall',
  },
  {
    kind: 'wall_door',
    name: 'Airlock Door',
    role: 'Pressurized sliding door [E]',
    cost: { ferrite: 5, silicate: 2 },
    color: '#f59e0b',
    radius: 1.2,
    passiveLabel: 'Opens/closes [E]',
  },
  {
    kind: 'roof_panel',
    name: 'Roof Panel',
    role: 'Overhead insulated ceiling',
    cost: { ferrite: 4, silicate: 3 },
    color: '#cbd5e1',
    radius: 1.9,
    passiveLabel: 'Completes enclosure',
  },
  {
    kind: 'ramp_stair',
    name: 'Entry Ramp',
    role: 'Angled deck access stair',
    cost: { ferrite: 3, silicate: 2 },
    color: '#475569',
    radius: 1.4,
    passiveLabel: 'Home access ramp',
  },

  // Protection & Gear Systems
  {
    kind: 'shelter_core',
    name: 'Shelter Core',
    role: 'Pressurized field generator',
    cost: { ferrite: 10, silicate: 6, helium3: 4 },
    color: '#38bdf8',
    radius: 1.6,
    passiveLabel: 'Powers safe zone dome',
  },
  {
    kind: 'gear_locker',
    name: 'Gear Locker',
    role: 'Armored storage & gear vault',
    cost: { ferrite: 6, silicate: 4 },
    color: '#a78bfa',
    radius: 1.1,
    passiveLabel: 'Protects gear · +30 cargo',
  },
  {
    kind: 'o2_scrubber',
    name: 'O₂ Scrubber',
    role: 'Air & toxin purifier unit',
    cost: { ferrite: 6, biopolymer: 4 },
    color: '#2dd4bf',
    radius: 1.1,
    passiveLabel: 'Refills O₂ · clears toxins',
  },
  {
    kind: 'med_pod',
    name: 'Medbay Pod',
    role: 'Rest & recovery station [E]',
    cost: { ferrite: 8, biopolymer: 6, helium3: 2 },
    color: '#4ade80',
    radius: 1.3,
    passiveLabel: 'Heals HP, rads & rest',
  },

  // Interior Decorations
  {
    kind: 'decor_lamp',
    name: 'Hab Lamp',
    role: 'Warm standing interior light',
    cost: { ferrite: 2, silicate: 1 },
    color: '#fbbf24',
    radius: 0.6,
    passiveLabel: 'Interior lighting',
  },
  {
    kind: 'decor_table',
    name: 'Desk & Chair',
    role: 'Habitat work terminal desk',
    cost: { ferrite: 3, silicate: 2 },
    color: '#94a3b8',
    radius: 0.9,
    passiveLabel: 'Home furniture',
  },
  {
    kind: 'decor_bed',
    name: 'Crew Bunk',
    role: 'Sleep station — press [E] to rest',
    cost: { ferrite: 3, biopolymer: 3 },
    color: '#60a5fa',
    radius: 1.0,
    passiveLabel: 'Restores fatigue',
  },
  {
    kind: 'decor_plant',
    name: 'Indoor Flora',
    role: 'Potted bioluminescent plant',
    cost: { biopolymer: 2, silicate: 1 },
    color: '#4ade80',
    radius: 0.6,
    passiveLabel: 'Air & decor',
  },
  {
    kind: 'decor_rug',
    name: 'Deck Mat',
    role: 'Woven insulated floor rug',
    cost: { biopolymer: 2 },
    color: '#f97316',
    radius: 1.1,
    passiveLabel: 'Floor decor',
  },
  {
    kind: 'decor_flag',
    name: 'Colony Banner',
    role: 'Illuminated outpost pennant',
    cost: { ferrite: 2, biopolymer: 1 },
    color: '#f59e0b',
    radius: 0.6,
    passiveLabel: 'Base marker',
  },

  // Outpost & Mining Operations
  {
    kind: 'hab_dome',
    name: 'Hab Dome',
    role: 'Pressurized surface shelter',
    cost: { ferrite: 10, silicate: 8 },
    color: '#38bdf8',
    radius: 3.1,
    passiveLabel: 'Instant safe shelter',
  },
  {
    kind: 'floor_carpet',
    name: 'Lounge Floor',
    role: 'Warm-weave insulated room slab',
    cost: { ferrite: 3, biopolymer: 2 },
    color: '#f97316',
    radius: 1.9,
    passiveLabel: 'Flat lounge deck',
  },
  {
    kind: 'wall_arch',
    name: 'Doorway Arch',
    role: 'Walk-through interior room arch',
    cost: { ferrite: 3, silicate: 2 },
    color: '#cbd5e1',
    radius: 1.2,
    passiveLabel: 'Connects flat rooms',
  },
  {
    kind: 'decor_sofa',
    name: 'Lounge Sofa',
    role: 'Plush crew cabin seating',
    cost: { biopolymer: 4, ferrite: 2 },
    color: '#3b82f6',
    radius: 1.0,
    passiveLabel: 'Cozy cabin decor',
  },
  {
    kind: 'decor_shelf',
    name: 'Storage Shelf',
    role: 'Display rack & locker shelf',
    cost: { ferrite: 4, silicate: 2 },
    color: '#d97706',
    radius: 0.9,
    passiveLabel: '+10 cargo capacity',
  },
  {
    kind: 'decor_screen',
    name: 'Holo Screen',
    role: 'Ambient star-map wall display',
    cost: { silicate: 3, helium3: 1 },
    color: '#22d3ee',
    radius: 0.8,
    passiveLabel: 'Indoor telemetry art',
  },
  {
    kind: 'decor_counter',
    name: 'Galley Counter',
    role: 'Kitchen prep unit & sink',
    cost: { ferrite: 4, silicate: 3 },
    color: '#94a3b8',
    radius: 1.0,
    passiveLabel: 'Habitat kitchen decor',
  },
  {
    kind: 'base_beacon',
    name: 'Map Beacon',
    role: 'Registers base pin on Planet Map',
    cost: { ferrite: 8, silicate: 4, helium3: 2 },
    color: '#facc15',
    radius: 1.0,
    passiveLabel: 'Maps & fast-travel pin',
  },
  {
    kind: 'warp_gate',
    name: 'Warp Gate',
    role: 'Cross-system instant transit ring',
    cost: { ferrite: 26, aetherium: 12, xenocrystal: 8 },
    color: '#a855f7',
    radius: 2.6,
    passiveLabel: 'Links star systems',
  },
  {
    kind: 'subspace_relay',
    name: 'Subspace Relay',
    role: 'Galactic comms & harvest booster',
    cost: { ferrite: 20, silicate: 14, aetherium: 8 },
    color: '#38bdf8',
    radius: 1.8,
    passiveLabel: '+45% fleet & ranch yield',
  },
  {
    kind: 'star_harvester',
    name: 'Star Harvester',
    role: 'Solar collector (+18 kW & rare ore)',
    cost: { ferrite: 24, helium3: 12, aetherium: 10 },
    color: '#fb923c',
    radius: 2.0,
    passiveLabel: '+18 kW · stellar drain',
  },
  {
    kind: 'colony_nexus',
    name: 'Colony Nexus',
    role: 'Master galactic hub linking bases',
    cost: { ferrite: 34, aetherium: 16, xenocrystal: 14, helium3: 14 },
    color: '#22d3ee',
    radius: 2.4,
    passiveLabel: 'Links galaxy +40 cargo',
  },
  {
    kind: 'solar_array',
    name: 'Solar Array',
    role: 'Photovoltaic field wing',
    cost: { ferrite: 6, silicate: 6 },
    color: '#f59e0b',
    radius: 2.2,
    passiveLabel: '+12 grid power & fuel',
  },
  {
    kind: 'mining_beacon',
    name: 'Mining Beacon',
    role: 'Automated vein extractor',
    cost: { ferrite: 12, helium3: 4 },
    color: '#fb923c',
    radius: 1.8,
    passiveLabel: '+1 ore/cycle on-planet',
  },
  {
    kind: 'auto_drill',
    name: 'Auto-Drill Rig',
    role: 'Heavy renewable ore drill',
    cost: { ferrite: 18, silicate: 8, helium3: 6 },
    color: '#f97316',
    radius: 2.1,
    passiveLabel: '+4 ore/cycle on-planet',
  },
  {
    kind: 'orbital_uplink',
    name: 'Orbital Uplink',
    role: 'Relay dish for mining fleet',
    cost: { ferrite: 16, silicate: 10, aetherium: 4 },
    color: '#38bdf8',
    radius: 2.0,
    passiveLabel: '+35% off-planet fleet yield',
  },
  {
    kind: 'landing_pad',
    name: 'Landing Pad',
    role: 'Beacon-lit apron deck',
    cost: { ferrite: 14, silicate: 6 },
    color: '#94a3b8',
    radius: 4.0,
    passiveLabel: 'Safe approach marker',
  },
  {
    kind: 'bio_planter',
    name: 'Bio Planter',
    role: 'Hydroponic flora cradle',
    cost: { biopolymer: 6, silicate: 4 },
    color: '#4ade80',
    radius: 1.9,
    passiveLabel: '+Rations & XP drift',
  },
  {
    kind: 'cargo_silo',
    name: 'Cargo Silo',
    role: 'Surface storage vault',
    cost: { ferrite: 10, aetherium: 2 },
    color: '#a78bfa',
    radius: 2.1,
    passiveLabel: '+15 storage capacity',
  },
  {
    kind: 'defense_turret',
    name: 'AEGIS Turret',
    role: 'Automated plasma sentry',
    cost: { ferrite: 14, silicate: 6, helium3: 4 },
    color: '#f43f5e',
    radius: 2.0,
    passiveLabel: 'Defends base vs creatures',
  },
];

export function getStructureBlueprint(kind: StructureKind): StructureBlueprint {
  return STRUCTURE_CATALOG.find((s) => s.kind === kind) ?? STRUCTURE_CATALOG[0];
}

export function canAffordStructure(kind: StructureKind, resources: ResourceBag): boolean {
  const bp = getStructureBlueprint(kind);
  return Object.entries(bp.cost).every(([resId, amt]) => (resources[resId as ResourceId] ?? 0) >= (amt ?? 0));
}

export function structureCargoBonus(placedCountByKind: Partial<Record<StructureKind, number>>): number {
  return (placedCountByKind.cargo_silo ?? 0) * 15 + (placedCountByKind.gear_locker ?? 0) * 30;
}

export function isPlacementValid(
  x: number,
  z: number,
  kind: StructureKind,
  existing: Array<{ x: number; z: number; kind: StructureKind }>,
  resources: ResourceBag
): { valid: boolean; reason: string } {
  if (!canAffordStructure(kind, resources)) {
    return { valid: false, reason: 'Insufficient resources' };
  }
  const distFromCenter = Math.hypot(x, z);
  if (distFromCenter > 90) {
    return { valid: false, reason: 'Outside build perimeter' };
  }
  // Keep clear of parked AETHER-01 ship footprint centered at (0, -4.5)
  const distFromShip = Math.hypot(x, z + 4.5);
  const bp = getStructureBlueprint(kind);
  const spec = BASE_PART_SPECS[kind];
  if (distFromShip < (spec?.allowOverlap ? 4.4 : 5.6 + bp.radius * 0.45)) {
    return { valid: false, reason: 'Too close to AETHER-01' };
  }
  if (!spec?.allowOverlap) {
    for (const s of existing) {
      if (BASE_PART_SPECS[s.kind]?.allowOverlap) continue;
      const otherBp = getStructureBlueprint(s.kind);
      if (Math.hypot(x - s.x, z - s.z) < bp.radius + otherBp.radius + 0.4) {
        return { valid: false, reason: 'Overlaps another structure' };
      }
    }
  }
  return { valid: true, reason: 'Ready to place' };
}

export function isInsideShipFloor(x: number, z: number): boolean {
  // Bridge + Central Hub
  if (x >= -3.15 && x <= 3.15 && z >= -3.35 && z <= 3.35) return true;
  // Port doorway corridor & Bio-Lab/Quarters (wall spans x: -3.72..-3.15)
  if (x >= -3.75 && x <= -3.15 && z >= 0.3 && z <= 2.1) return true;
  if (x >= -5.85 && x < -3.75 && z >= -0.15 && z <= 2.75) return true;
  // Starboard doorway corridor & Cargo/Workshop (wall spans x: 3.15..3.72)
  if (x >= 3.15 && x <= 3.75 && z >= 0.3 && z <= 2.1) return true;
  if (x > 3.75 && x <= 5.85 && z >= -0.15 && z <= 2.75) return true;
  // Aft doorway corridor & Airlock/Warp Core bay (wall spans z: 3.35..3.9)
  if (z >= 3.35 && z <= 3.9 && x >= -1.2 && x <= 1.2) return true;
  if (z > 3.9 && z <= 6.65 && x >= -2.65 && x <= 2.65) return true;
  return false;
}

export function clampInsideShip(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextZ: number
): { x: number; z: number } {
  if (isInsideShipFloor(nextX, nextZ)) return { x: nextX, z: nextZ };
  if (isInsideShipFloor(nextX, prevZ)) return { x: nextX, z: prevZ };
  if (isInsideShipFloor(prevX, nextZ)) return { x: prevX, z: nextZ };
  return { x: prevX, z: prevZ };
}

export function getShipRoomName(x: number, z: number): string {
  if (z < -0.95) return 'Command Bridge';
  if (x < -3.35) return 'Bio-Lab & Medbay';
  if (x > 3.35) return 'Armory & Workshop';
  if (z > 3.4) return 'Airlock & Warp Bay';
  return 'Operations Hub';
}

export function detectCabinStation(x: number, z: number): InteractionPrompt | null {
  if (Math.hypot(x - 0, z - -2.35) < 1.9) {
    return {
      id: 'station_pc',
      label: 'Helm Personal Computer',
      actionLabel: 'Open AETHER-OS',
      keyHint: 'E',
      kind: 'computer',
    };
  }
  if (Math.hypot(x - 0, z - 1.1) < 2.1) {
    return {
      id: 'station_holo',
      label: 'Holographic Terrain Table',
      actionLabel: 'Open Terrain Designer',
      keyHint: 'E',
      kind: 'terrain',
    };
  }
  if (Math.hypot(x - -4.9, z - 1.2) < 1.85) {
    return {
      id: 'station_bio',
      label: 'BIO-FORGE & Hydroponics',
      actionLabel: 'Open Bio-Forge',
      keyHint: 'E',
      kind: 'survival',
    };
  }
  if (Math.hypot(x - 4.9, z - 1.2) < 1.85) {
    return {
      id: 'station_work',
      label: 'AEGIS Armory & Workshop',
      actionLabel: 'Open Weapons & Armor',
      keyHint: 'E',
      kind: 'combat',
    };
  }
  if (Math.hypot(x - 0, z - 6.15) < 1.25) {
    return {
      id: 'station_exit',
      label: 'Main Boarding Airlock',
      actionLabel: 'Exit to Surface',
      keyHint: 'E',
      kind: 'exit_ship',
    };
  }
  return null;
}

// Surface ramp boarding zone at the front of AETHER-01 (ship sits at (0,0,-4.5), ramp extends to z ~ +2.6)
export function isNearShipBoardingRamp(x: number, z: number, altitudeAboveGround: number): boolean {
  if (altitudeAboveGround > 4.2) return false;
  return Math.hypot(x - 0, z - 1.6) < 4.6;
}
