export type GamePhase = 'title' | 'playing' | 'paused';

export type ViewMode = 'atlas' | 'orbit' | 'surface' | 'cabin';

export type ActiveDrawer =
  | null
  | 'generators'
  | 'terrainDesigner'
  | 'computer'
  | 'survival'
  | 'combat'
  | 'miningOps'
  | 'ranch'
  | 'baseMap'
  | 'monsterStudio'
  | 'upgrades'
  | 'matrix'
  | 'agents'
  | 'daemons'
  | 'kernel'
  | 'market'
  | 'codex'
  | 'logistics'
  | 'factions'
  | 'colonies'
  | 'crew'
  | 'hub'
  | 'station'
  | 'signals';

export type LocomotionMode = 'walk' | 'fly';

export type StructureKind =
  // Outpost & Mining
  | 'hab_dome'
  | 'solar_array'
  | 'mining_beacon'
  | 'auto_drill'
  | 'orbital_uplink'
  | 'landing_pad'
  | 'bio_planter'
  | 'cargo_silo'
  | 'defense_turret'
  // Modular Home Building
  | 'floor_tile'
  | 'floor_carpet'
  | 'wall_solid'
  | 'wall_window'
  | 'wall_door'
  | 'wall_arch'
  | 'roof_panel'
  | 'ramp_stair'
  // Shelter & Gear Protection
  | 'shelter_core'
  | 'gear_locker'
  | 'o2_scrubber'
  | 'med_pod'
  // Interior Decorations
  | 'decor_lamp'
  | 'decor_table'
  | 'decor_bed'
  | 'decor_plant'
  | 'decor_rug'
  | 'decor_flag'
  | 'decor_sofa'
  | 'decor_shelf'
  | 'decor_screen'
  | 'decor_counter'
  // Planetary & Galactic Link Builds
  | 'base_beacon'
  | 'warp_gate'
  | 'subspace_relay'
  | 'star_harvester'
  | 'colony_nexus';

export interface PlacedStructure {
  id: string;
  planetId: string;
  kind: StructureKind;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  elevation?: number;
  createdAt: number;
}

export interface InteractionPrompt {
  id: string;
  label: string;
  actionLabel: string;
  keyHint: string;
  kind:
    | 'enter_ship'
    | 'exit_ship'
    | 'computer'
    | 'terrain'
    | 'bio_lab'
    | 'upgrades'
    | 'survival'
    | 'combat'
    | 'mining_ops'
    | 'door'
    | 'bed'
    | 'tame'
    | 'base_beacon'
    | 'warp_gate'
    | 'colony_nexus'
    | 'crate'
    | 'ore';
}

export interface ControlVector {
  x: number; // -1..1
  y: number; // -1..1
}

export type SpectralClass = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M';

export type ResourceId =
  | 'ferrite'
  | 'silicate'
  | 'helium3'
  | 'aetherium'
  | 'xenocrystal'
  | 'biopolymer'
  | 'darkmatter'
  | 'voidshard';

export interface ResourceMeta {
  id: ResourceId;
  name: string;
  symbol: string;
  color: string;
  value: number;
}

export const RESOURCES: ResourceMeta[] = [
  { id: 'ferrite', name: 'Ferrite', symbol: 'Fe', color: '#94a3b8', value: 6 },
  { id: 'silicate', name: 'Silicate', symbol: 'Si', color: '#d4b483', value: 8 },
  { id: 'helium3', name: 'Helium-3', symbol: 'He³', color: '#38bdf8', value: 14 },
  { id: 'aetherium', name: 'Aetherium', symbol: 'Ae', color: '#a78bfa', value: 28 },
  { id: 'xenocrystal', name: 'Xenocrystal', symbol: 'Xc', color: '#22d3ee', value: 36 },
  { id: 'biopolymer', name: 'Bio-Polymer', symbol: 'Bp', color: '#4ade80', value: 24 },
  { id: 'darkmatter', name: 'Dark Matter', symbol: 'Dm', color: '#f472b6', value: 65 },
  { id: 'voidshard', name: 'Void Shard', symbol: 'Vs', color: '#f59e0b', value: 90 },
];

export type ResourceBag = Record<ResourceId, number>;

export interface StarSystemInfo {
  cx: number;
  cy: number;
  seed: number;
  name: string;
  sunCount: number; // Billions (e.g. 1.2e9 to 11.8e9)
  dominantClass: SpectralClass;
  density: number; // 0..1 filament density
  anomalyLevel: number; // 0..1
  colorHex: string;
  luminosity: number;
  sectorLabel: string;
  ageGyr?: number;
  temperatureK?: number;
  metallicity?: number;
  generatorVersion?: string;
}

export interface SunInfo {
  systemX: number;
  systemY: number;
  sunIndex: number; // 0 .. sunCount - 1
  seed: number;
  name: string;
  spectralClass: SpectralClass;
  temperatureK: number;
  radiusSolar: number;
  massSolar: number;
  colorHex: string;
  coronaHex: string;
  planetCount: number;
}

export type BiomeType =
  | 'obsidian'
  | 'verdant'
  | 'cryo'
  | 'amber'
  | 'pelagic'
  | 'volcanic'
  | 'crystalline'
  | 'fungal';

export interface TerrainConfig {
  seed: number;
  ruggedness: number; // 0.1..1.0
  tectonicRidge: number; // 0.0..1.0
  craterDensity: number; // 0.0..1.0
  terraceStrength: number; // 0.0..1.0
  seaLevel: number; // -0.5..0.5
  biome: BiomeType;
  heightScale: number; // 4..26
  sculptGrid?: number[]; // Optional 32x32 height offset grid (-14..+14m)
  /** Chosen landing site (unit direction). The landscape around the pad is sampled from here. */
  siteDir?: [number, number, number];
}

export interface AtmosphereConfig {
  seed: number;
  density: number; // 0.1..1.0
  rayleighHue: number; // 0..360
  mieTintHue: number; // 0..360
  cloudCover: number; // 0.0..1.0
  windSpeed: number; // 0.0..1.0
  auroraIntensity: number; // 0.0..1.0
  pressureAtm: number; // 0.1..3.5
  hazardLevel: number; // 0.0..1.0
}

export type FloraStyle = 'spindle' | 'fern' | 'crystalline' | 'canopy' | 'bulb' | 'coral';

export interface FloraConfig {
  seed: number;
  style: FloraStyle;
  density: number; // 0.05..1.0
  branchAngle: number; // 15..75 deg
  heightScale: number; // 0.4..2.2
  bioluminescence: number; // 0.0..1.0
  hue: number; // 0..360
  accentHue: number; // 0..360
  sporeDrift: number; // 0.0..1.0
}

export interface PlanetInfo {
  id: string;
  systemX: number;
  systemY: number;
  sunIndex: number;
  planetIndex: number;
  seed: number;
  name: string;
  biome: BiomeType;
  radius: number; // visual orbit unit 1.0..3.6
  orbitDistance: number; // visual units
  orbitSpeed: number;
  eccentricity: number;
  inclination: number;
  initialAngle: number;
  gravityG: number;
  tempC: number;
  hasRings: boolean;
  ringColorHex: string;
  moonCount: number;
  primaryResource: ResourceId;
  secondaryResource: ResourceId;
  terrain: TerrainConfig;
  atmosphere: AtmosphereConfig;
  flora: FloraConfig;
  axialTiltDeg?: number;
  atmosphereDensity?: number;
  waterTableLevel?: number;
  scaleMultiplier?: number;
  radiationLevel?: number;
  planetSeed?: number;
  generatorVersion?: string;
  /** Equilibrium temperature from the orbital recipe (same as tempC since generator 3). */
  orbitalTempC?: number;
  /** Surface sphere radius in metres, from the world recipe. */
  surfaceRadiusM?: number;
  /** What kind of body this is (world types, roadmap item 7). */
  worldType?: 'rocky' | 'ocean' | 'ringed' | 'gas_giant' | 'moon';
  /** For a moon: the id of the planet it orbits. */
  parentId?: string;
}

export type UpgradeId =
  | 'miningLaser'
  | 'cargoHold'
  | 'hullPlating'
  | 'warpDrive'
  | 'atmosShield'
  | 'bioScanner';

export interface UpgradeState {
  id: UpgradeId;
  level: number; // 0..5
}

export interface ShipStats {
  hull: number;
  maxHull: number;
  fuel: number;
  maxFuel: number;
  cargoCapacity: number;
  miningRate: number;
  warpRange: number;
  shieldRating: number;
  scanMultiplier: number;
  credits: number;
  researchXp: number;
  systemsVisited: number;
  planetsLanded: number;
  floraScanned: number;
  nodesMined: number;
  creaturesDefeated?: number;
  cratesLooted?: number;
  /** Counters for missions (roadmap item 8). */
  moonLandings?: number;
  gasGiantsSkimmed?: number;
  beltRuns?: number;
  /** Resource units sold at trade terminals (roadmap item 10). */
  unitsSold?: number;
}

export type MatrixDiscipline =
  | 'Propulsion'
  | 'Metallurgy'
  | 'Xenobotany'
  | 'Optics'
  | 'Cryogenics'
  | 'Quantum'
  | 'Acoustics'
  | 'Architecture'
  | 'Terramorphing'
  | 'Voidcraft';

export interface MatrixCell {
  row: number;
  col: number;
  id: string;
  code: string;
  name: string;
  discipline: MatrixDiscipline;
  tier: number; // 1..10
  cost: Partial<ResourceBag>;
  bonusLabel: string;
  bonusType: 'mining' | 'cargo' | 'warp' | 'hull' | 'daemon' | 'research' | 'credits';
  bonusValue: number;
  taskLabel: string;
  taskMetric:
    | 'systemsVisited'
    | 'planetsLanded'
    | 'floraScanned'
    | 'nodesMined'
    | 'unlockedCount'
    | 'researchXp'
    | 'creaturesDefeated'
    | 'cratesLooted'
    | 'unitsSold'
    | 'beltRuns'
    | 'moonLandings'
    | 'gasGiantsSkimmed';
  /** Research XP spent to unlock this node (roadmap item 13). */
  xpCost: number;
  /** Set on keystone nodes: what the keystone unlocks. */
  keystoneLabel?: string;
  taskTarget: number;
}

export type DaemonSquad =
  | 'Extraction'
  | 'Navigation'
  | 'Ecology'
  | 'Ship Home'
  | 'Matrix'
  | 'Integrity'
  | 'Aegis';

export interface DaemonState {
  id: string;
  index: number;
  name: string;
  squad: DaemonSquad;
  role: string;
  enabled: boolean;
  intervalSec: number;
  progress: number; // 0..1
  runs: number;
  powerDraw: number;
  lastOutput: string;
}

export interface VectraRecommendation {
  targetSystemX: number;
  targetSystemY: number;
  targetSunIndex: number;
  recommendedBiome: BiomeType;
  priorityResource: ResourceId;
  matrixFocusCode: string;
  strategyTitle: string;
  rationale: string;
  estimatedFuelCost: number;
}

export interface FloraAnalysis {
  speciesName: string;
  taxonomy: string;
  fieldLog: string;
  symbiosisNote: string;
  suggestedTerrain: Partial<Pick<TerrainConfig, 'ruggedness' | 'tectonicRidge' | 'craterDensity' | 'terraceStrength' | 'seaLevel' | 'biome'>>;
  suggestedAtmosphere: Partial<Pick<AtmosphereConfig, 'density' | 'rayleighHue' | 'mieTintHue' | 'cloudCover' | 'auroraIntensity' | 'windSpeed'>>;
  suggestedFlora: Partial<Pick<FloraConfig, 'style' | 'density' | 'branchAngle' | 'heightScale' | 'bioluminescence' | 'hue' | 'accentHue'>>;
}

export interface SaveData {
  version: number;
  /** When this save was last written (ms since epoch), used for offline progress. */
  savedAt?: number | null;
  systemX: number;
  systemY: number;
  sunIndex: number;
  planetIndex: number;
  resources: ResourceBag;
  stats: ShipStats;
  upgrades: Record<UpgradeId, number>;
  unlockedMatrix: string[];
  visitedSystems: string[];
  scannedPlanets: string[];
  daemonsEnabled: Record<string, boolean>;
  shipBlueprint: string;
  terrainOverride?: TerrainConfig | null;
  atmosphereOverride?: AtmosphereConfig | null;
  floraOverride?: FloraConfig | null;
  placedStructures?: PlacedStructure[];
  claimedGoals?: string[];
  /** Tutorial flags that used to reset on every reload. */
  visitedCabin?: boolean;
  usedFlight?: boolean;
  survival?: import('./survival').SurvivalState;
  crafted?: import('./survival').CraftedInventory;
  weapon?: import('./combat').WeaponState;
  miningOps?: import('./miningOps').OffPlanetMiningOp[];
  tamedAnimals?: import('./domestication').TamedAnimal[];
  animalParts?: import('./domestication').AnimalPartBag;
  baseRecords?: import('./galacticMap').GalacticBaseRecord[];
  generatorVersion?: string;
  worldDeltas?: import('./deltaStore').WorldDeltaStore;
  /** True when world deltas live in IndexedDB (one record per planet) instead of inside this save. */
  worldDeltasExternal?: boolean;
  /** The side mission in progress, with the counter value it started from. */
  sideMission?: import('./missions').SideMission | null;
  /** Trade pressure left by the player in each system's market (roadmap item 10). */
  marketState?: import('./market').MarketState;
  /** Species, worlds, finds and the ship's log (roadmap item 12). */
  codex?: import('./codex').CodexState;
  /** Base storage and freight routes (roadmap item 14). */
  logistics?: import('./logistics').LogisticsState;
  /** Standing and contracts with each faction (roadmap item 15). */
  factions?: import('./factions').FactionState;
  /** Wildlife populations on each planet visited (roadmap item 18). */
  ecology?: import('./ecosystems').EcologyState;
  /** Colonies at bases with a Colony Nexus (roadmap item 19). */
  colonies?: import('./colonies').ColonyState;
  /** Daemon posts at colonies and rigs, and lifetime runs that set levels (roadmap item 20). */
  daemonOps?: import('./daemonOps').DaemonOpsState;
  /** Crew memory, banter and trust (roadmap item 21). */
  crew?: import('./crew').CrewState;
  /** Your names for planets, species and landing sites (extra item E7). */
  names?: import('./naming').NameState;
  /** Station missions and the pirate tally for bounties (extra item E1). */
  stations?: import('./stations').StationsState;
  /** Wrecks and signals already explored (extra item E4). */
  spaceSites?: import('./spaceSites').SpaceSitesState;
  /** Hidden sites found from orbit and claimed on landing (extra item E5). */
  orbitalScans?: import('./orbitalScan').OrbitalScanState;
}

export interface SurfaceNodeHUD {
  id: number;
  kind: 'ore' | 'flora';
  label: string;
  resourceId?: ResourceId;
  distance: number;
  remaining: number;
  maxAmount: number;
  isMining?: boolean;
}
