import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CosmosWorldEngine, type WorldTelemetry } from './three/worldEngine';
import { TitleScreen } from './components/TitleScreen';
import { AtlasView } from './components/AtlasView';
import { DualThumbstickControls } from './components/DualThumbstickControls';
import { HudShell } from './components/HudShell';
import {
  distanceBetweenSystems,
  getPlanetsForSun,
  getStarSystem,
  getSunInSystem,
} from './game/universe';
import {
  aggregateMatrixBonuses,
  cellId,
  getCellStatus,
  getMatrixCell,
} from './game/matrix';
import { createInitialDaemons, stepDaemons } from './game/daemons';
import { UPGRADE_SPECS, applyShipStats, canAffordUpgrade, sumCargo } from './game/upgrades';
import { canAffordStructure, getStructureBlueprint, structureCargoBonus } from './game/gameplay';
import { evaluateGoals, getNextActiveGoal, type GoalActionType, type MissionGoal } from './game/goals';
import {
  generateSideMission,
  isSideMission,
  sideGoal,
  sideMissionsClaimed,
  storyGoal,
  type SideMission,
} from './game/missions';
import { parseShipBlueprint } from './game/shipDsl';
import { applyBlueprint, blueprintEffect, scaleFlightFuel } from './game/shipParts';
import { currentBase, describeRoute, planRoute, type WarpRoute } from './game/warpNetwork';
import { landingCheck, landingRefusal } from './game/landingRules';
import { effectiveHazard, threatProfile } from './game/difficulty';
import { launchFuel, quoteTransfer } from './game/orbitalMechanics';
import { descentProfile, landingFuel } from './game/flightModel';
import { landingSitesFor, siteAtDir, terrainForSite } from './game/landingSites';
import { buy as marketBuy, pruneMarket, quoteMarket, sell as marketSell, sellAll as marketSellAll, type MarketState } from './game/market';
import { collectOutput, setSpecialty, stepColonies, type ColonyState } from './game/colonies';
import {
  assignDaemon,
  colonyBoosts,
  createDaemonOps,
  livePosts,
  poweredShipDaemons,
  rigDaemonMult,
  shipPassives,
  shipPowerCap,
  shipPowerUsed,
  type DaemonOpsState,
  type DaemonPost,
} from './game/daemonOps';
import {
  CREW,
  addBanter,
  banterDue,
  createCrew,
  crewMemoryLine,
  crewPerks,
  crewSpec,
  recordCrewEvent,
  type CrewEvent,
  trustLevel,
  memberOf,
  type CrewState,
} from './game/crew';
import { daemonLevel } from './game/daemonOps';
import { PLANET_RADIUS } from './game/generators';
import { NAMING_XP, applyPlanetNames, createNames, setName, siteKey, siteName, type NameKind, type NameState } from './game/naming';
import { BOARD_LOOT_MULT, applyWalk, spacewalk, walkRefusal } from './game/spacewalk';
import { pickMood } from './game/music';
import { PAD_HELP, heldChanges, readPad, type PadHold } from './game/gamepad';
import { CockpitPanel } from './components/CockpitPanel';
import { cockpitAlarms, cockpitGauges, shouldSound, type CockpitInput } from './game/cockpit';
import { navLine, planetNav, systemNav, type NavTarget } from './game/navigation';
import { describeDevice, loadQualityLevel, resolveQuality, saveQualityLevel, stepDown, type QualityLevel } from './game/graphics';
import {
  SWEEP_FUEL,
  createOrbitalScans,
  hiddenReward,
  hiddenSiteFor,
  markClaimed,
  markFound,
  pulse,
  startSweep,
  type OrbitalScanState,
  type ScanSweep,
} from './game/orbitalScan';
import { createSpaceSites, exploreSite, markExplored, spaceSites as sitesInSystem, type SiteOutcome, type SpaceSite, type SpaceSitesState } from './game/spaceSites';
import {
  DOCK_FUEL,
  abandonMission,
  acceptMission,
  claimMission,
  createStations,
  dockRefusal,
  stationAt,
  stationBoard,
  type StationMission,
  type StationsState,
} from './game/stations';
import { applyItem, hubApi, itemLabel, loadIdentity, saveIdentity, type HubIdentity, type HubItem } from './game/hubClient';
import {
  beltStrike,
  cargoTaken,
  combatRound,
  hazardLine,
  radiationPerMinute,
  rollEncounter,
  shipCombatStats,
  standingAfter,
  stormState,
  systemHazards,
  type CombatAction,
  type ShipEncounter,
} from './game/spaceHazards';
import { describeEcology, ecologyFor, levelOf, recordHunt, spawnCounts, type EcologyState } from './game/ecosystems';
import {
  climateAt,
  forecastWarning,
  localClock,
  nightThermalDrain,
  soundscapeFor,
  stepClimateWeather,
  type ClimateNow,
  type ForecastWeather,
} from './game/climate';
import {
  applyStanding,
  attitudeOf,
  createFactionState,
  factionById,
  progressContract,
  territoryOf,
  tradeTerms,
  type FactionState,
} from './game/factions';
import {
  addRoute,
  applyStorageDelta,
  canCollectRigHere,
  createLogistics,
  creditHaul,
  storageDelta,
  deposit as logisticsDeposit,
  haulRigs,
  removeRoute,
  stepRoutes,
  withdraw as logisticsWithdraw,
  type FreightRoute,
  type LogisticsState,
} from './game/logistics';
import { GATED_STRUCTURES, fireModeAllowed, keystoneAt, keystoneFor, recipeAllowed, structureAllowed, unlockedContent } from './game/keystones';
import {
  createCodex,
  recordBelt,
  recordEvent,
  recordHabitat,
  recordLanding,
  recordScan,
  recordSkim,
  recordSpecies,
  systemKeyOf,
  type CodexState,
} from './game/codex';
import { RESOURCES } from './game/types';
import { BELT_COOLDOWN_SEC, BELT_FUEL, SKIM_FUEL, beltFor, getBodiesForSun, prospectBelt, skimYield } from './game/worldTypes';
import { sanitizeFloraContext, validateFlora } from './server/aiGateway';
import {
  clearSave,
  createDefaultSave,
  exportSave,
  importSave,
  loadSaveWithReport,
  persistSave,
} from './game/persistence';
import { SAVE_VERSION } from './game/saveMigrations';
import { applyOfflineProgress, formatOfflineReport } from './game/offlineSim';
import { WorldDeltaPersister, createIndexedDbBackend } from './game/worldDeltaDb';
import {
  GENERATOR_VERSION,
  deriveLocalChunk,
  makeChunkKey,
  worldDirToChunk,
} from './game/worldHierarchy';
import {
  countSectorDeltas,
  createEmptyDeltaStore,
  makeLocalKey,
  recordDelta,
  type DeltaMutationKind,
  type WorldDeltaStore,
} from './game/deltaStore';
import { cosmosAudio } from './game/audio';
import { initWasmKernelSync } from './game/wasmKernel';
import {
  applyCraftedItem,
  canCraftRecipe,
  createInitialCraftedInventory,
  createInitialSurvival,
  createInitialWeather,
  restAtShelter,
  stepSurvival,
  stepWeather,
  type CraftedInventory,
  type CraftedItemId,
  type CraftingRecipe,
  type SurvivalState,
  type WeatherState,
} from './game/survival';
import { computeBasePower, evaluateBaseProtection } from './game/baseBuilding';
import { ELEVATION_STEP, suggestNextBuildParts } from './game/buildSnap';
import {
  ANIMAL_PART_META,
  ANIMAL_SKILLS,
  computeRanchBonuses,
  createInitialAnimalParts,
  createTamedAnimal,
  getAnimalUpgradeCost,
  getKillPartDrops,
  stepTamedAnimals,
  type AnimalPartBag,
  type AnimalPartId,
  type AnimalRole,
  type TamedAnimal,
} from './game/domestication';
import { computeGalacticNetwork, type GalacticBaseRecord } from './game/galacticMap';
import {
  OFF_PLANET_RIG_SPECS,
  createOffPlanetMiningOp,
  getMiningOpUpgradeCost,
  getPlanetRenewableTraits,
  stepOffPlanetMiningOps,
  type MiningPowerMode,
  type OffPlanetMiningOp,
  type OffPlanetRigKind,
} from './game/miningOps';
import {
  WEAPON_TIERS,
  canAffordCost,
  computeDamageAgainst,
  createInitialWeapon,
  getWeaponStatUpgradeCost,
  getWeaponStats,
  type CombatTargetHUD,
  type CreatureSpec,
  type WeaponFireMode,
  type WeaponState,
} from './game/combat';
import type {
  ActiveDrawer,
  AtmosphereConfig,
  DaemonState,
  FloraAnalysis,
  FloraConfig,
  GamePhase,
  InteractionPrompt,
  LocomotionMode,
  PlacedStructure,
  ResourceBag,
  ResourceId,
  SaveData,
  ShipStats,
  StructureKind,
  SurfaceNodeHUD,
  TerrainConfig,
  UpgradeId,
  ViewMode,
} from './game/types';

import { lazyScreen, preloadScreens } from './lazyModal';

// Screens load on first open (extra item I9).
const GeneratorsDrawer = lazyScreen(() => import('./components/GeneratorsDrawer').then((m) => m.GeneratorsDrawer));
const TerrainDesignerModal = lazyScreen(() => import('./components/TerrainDesignerModal').then((m) => m.TerrainDesignerModal));
const PersonalComputerModal = lazyScreen(() => import('./components/PersonalComputerModal').then((m) => m.PersonalComputerModal));
const SurvivalCraftingModal = lazyScreen(() => import('./components/SurvivalCraftingModal').then((m) => m.SurvivalCraftingModal));
const CombatWeaponModal = lazyScreen(() => import('./components/CombatWeaponModal').then((m) => m.CombatWeaponModal));
const MiningOpsModal = lazyScreen(() => import('./components/MiningOpsModal').then((m) => m.MiningOpsModal));
const RanchDomesticationModal = lazyScreen(() => import('./components/RanchDomesticationModal').then((m) => m.RanchDomesticationModal));
const BaseMapModal = lazyScreen(() => import('./components/BaseMapModal').then((m) => m.BaseMapModal));
const MonsterStudioModal = lazyScreen(() => import('./components/MonsterStudioModal').then((m) => m.MonsterStudioModal));
const MatrixModal = lazyScreen(() => import('./components/MatrixModal').then((m) => m.MatrixModal));
const UpgradesDrawer = lazyScreen(() => import('./components/UpgradesDrawer').then((m) => m.UpgradesDrawer));
const AgentsDrawer = lazyScreen(() => import('./components/AgentsDrawer').then((m) => m.AgentsDrawer));
const DaemonsDrawer = lazyScreen(() => import('./components/DaemonsDrawer').then((m) => m.DaemonsDrawer));
const KernelDrawer = lazyScreen(() => import('./components/KernelDrawer').then((m) => m.KernelDrawer));
const PauseModal = lazyScreen(() => import('./components/PauseModal').then((m) => m.PauseModal));
const TradeTerminalModal = lazyScreen(() => import('./components/TradeTerminalModal').then((m) => m.TradeTerminalModal));
const LogisticsModal = lazyScreen(() => import('./components/LogisticsModal').then((m) => m.LogisticsModal));
const FactionsModal = lazyScreen(() => import('./components/FactionsModal').then((m) => m.FactionsModal));
const ColoniesModal = lazyScreen(() => import('./components/ColoniesModal').then((m) => m.ColoniesModal));
const CrewModal = lazyScreen(() => import('./components/CrewModal').then((m) => m.CrewModal));
const ShipCombatModal = lazyScreen(() => import('./components/ShipCombatModal').then((m) => m.ShipCombatModal));
const HubModal = lazyScreen(() => import('./components/HubModal').then((m) => m.HubModal));
const StationModal = lazyScreen(() => import('./components/StationModal').then((m) => m.StationModal));
const SignalsModal = lazyScreen(() => import('./components/SignalsModal').then((m) => m.SignalsModal));
const OrbitalScanModal = lazyScreen(() => import('./components/OrbitalScanModal').then((m) => m.OrbitalScanModal));
const CodexModal = lazyScreen(() => import('./components/CodexModal').then((m) => m.CodexModal));

const trustLevelOf = (crew: CrewState, id: Parameters<typeof memberOf>[1]) => trustLevel(memberOf(crew, id).trust);

export default function App() {
  // Load once: migrate older saves, then advance rigs and ranch for the time the game was closed.
  const initialLoad = useMemo(() => {
    const loaded = loadSaveWithReport();
    const offline = applyOfflineProgress(loaded.save);
    return { save: offline.save, notice: loaded.notice, offlineReport: offline.report };
  }, []);
  const initialSave: SaveData = initialLoad.save;
  // World changes are kept in IndexedDB, one record per planet, when the browser allows it.
  const deltaPersisterRef = useRef<WorldDeltaPersister | null>(null);
  const deltaHydrationRef = useRef<Promise<void> | null>(null);
  // Set while an imported save is being written, so nothing overwrites it before the reload.
  const saveLockedRef = useRef(false);
  const lastSaveFailureRef = useRef<string | null>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  // Where AETHER-01 actually is: which planet, and whether it is parked on the surface.
  const shipPlanetIdRef = useRef<string | null>(null);
  const shipOnSurfaceRef = useRef(false);
  const engineRef = useRef<CosmosWorldEngine | null>(null);
  // Graphics quality and recovering a lost 3D view (extra item I5).
  const [qualityLevel, setQualityLevel] = useState<QualityLevel>(() => loadQualityLevel());
  const quality = useMemo(() => resolveQuality(qualityLevel, describeDevice()), [qualityLevel]);
  const qualityRef = useRef(quality);
  qualityRef.current = quality;
  const [viewLost, setViewLost] = useState<'lost' | 'stuck' | null>(null);
  const [engineGen, setEngineGen] = useState(0);
  const wasm = useMemo(() => initWasmKernelSync().exports, []);

  const [phase, setPhase] = useState<GamePhase>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'playing';
    }
    return 'title';
  });
  const [viewMode, setViewMode] = useState<ViewMode>('orbit');
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>(null);
  const [dockHidden, setDockHidden] = useState(false);
  const [sticksVisible, setSticksVisible] = useState(true);
  const [muted, setMuted] = useState(false);

  const [systemX, setSystemX] = useState(initialSave.systemX);
  const [systemY, setSystemY] = useState(initialSave.systemY);
  const [sunIndex, setSunIndex] = useState(initialSave.sunIndex);
  const [planetIndex, setPlanetIndex] = useState(initialSave.planetIndex);

  const [resources, setResources] = useState<ResourceBag>(initialSave.resources);
  const [rawStats, setRawStats] = useState<ShipStats>(initialSave.stats);
  const [upgrades, setUpgrades] = useState<Record<UpgradeId, number>>(initialSave.upgrades);
  const [unlockedMatrix, setUnlockedMatrix] = useState<Set<string>>(
    () => new Set(initialSave.unlockedMatrix)
  );
  const [visitedSystems, setVisitedSystems] = useState<Set<string>>(
    () => new Set(initialSave.visitedSystems)
  );
  const [scannedPlanets, setScannedPlanets] = useState<Set<string>>(
    () => new Set(initialSave.scannedPlanets)
  );
  const [daemons, setDaemons] = useState<DaemonState[]>(() =>
    createInitialDaemons(initialSave.daemonsEnabled, initialSave.daemonOps?.runs)
  );
  const [shipBlueprint, setShipBlueprint] = useState<string>(initialSave.shipBlueprint);
  const [placedStructures, setPlacedStructures] = useState<PlacedStructure[]>(
    initialSave.placedStructures ?? []
  );
  const [claimedGoals, setClaimedGoals] = useState<Set<string>>(
    () => new Set(initialSave.claimedGoals ?? [])
  );

  // System 1: BIO-FORGE Survival, Weather & Crafting state
  const [survival, setSurvival] = useState<SurvivalState>(
    () => initialSave.survival ?? createInitialSurvival()
  );
  const [crafted, setCrafted] = useState<CraftedInventory>(
    () => initialSave.crafted ?? createInitialCraftedInventory()
  );
  const [weather, setWeather] = useState<ForecastWeather>(() => createInitialWeather());
  // Seconds of play on this planet's clock, for day, night and seasons (roadmap item 17).
  const climateClockRef = useRef(0);
  const [climate, setClimate] = useState<ClimateNow | null>(null);
  const warnedSpellRef = useRef<string | null>(null);
  const seasonRef = useRef<ClimateNow['season'] | undefined>(undefined);
  seasonRef.current = climate?.season;

  // System 2: AEGIS-COMBAT Weapon & Threat state
  const [weapon, setWeapon] = useState<WeaponState>(
    () => initialSave.weapon ?? createInitialWeapon()
  );
  const [targetCreature, setTargetCreature] = useState<CombatTargetHUD | null>(null);

  // System 3: Off-Planet Mining Operations
  const [miningOps, setMiningOps] = useState<OffPlanetMiningOp[]>(
    () => initialSave.miningOps ?? []
  );
  const [tamedAnimals, setTamedAnimals] = useState<TamedAnimal[]>(
    () => initialSave.tamedAnimals ?? []
  );
  const [animalParts, setAnimalParts] = useState<AnimalPartBag>(
    () => initialSave.animalParts ?? createInitialAnimalParts()
  );
  const [baseRecords, setBaseRecords] = useState<GalacticBaseRecord[]>(
    () => initialSave.baseRecords ?? []
  );
  const [worldDeltas, setWorldDeltas] = useState<WorldDeltaStore>(
    () => initialSave.worldDeltas ?? createEmptyDeltaStore(GENERATOR_VERSION)
  );

  // Build & Locomotion state
  const [buildMode, setBuildMode] = useState(false);
  const [selectedStructureKind, setSelectedStructureKind] = useState<StructureKind>('floor_tile');
  const [visitedCabin, setVisitedCabin] = useState(initialSave.visitedCabin === true);
  const [usedFlight, setUsedFlight] = useState(initialSave.usedFlight === true);
  const [telemetry, setTelemetry] = useState<WorldTelemetry>({
    locomotionMode: 'walk',
    altitude: 0,
    roomName: 'Operations Hub',
    energy: 100,
    inSafeZone: true,
    sprinting: false,
    prompt: null,
    buildValid: false,
    buildReason: '',
    buildSnapped: false,
    buildSnapLabel: '',
    buildElevation: 0,
    buildStoryLevel: 1,
    buildRotationDeg: 0,
    autoSnapEnabled: true,
    autoLevelEnabled: true,
    nearbyHostiles: 0,
    playerDir: [0, 1, 0],
  });

  const [terrainOverride, setTerrainOverride] = useState<TerrainConfig | null>(
    initialSave.terrainOverride ?? null
  );
  const [atmosphereOverride, setAtmosphereOverride] = useState<AtmosphereConfig | null>(
    initialSave.atmosphereOverride ?? null
  );
  const [floraOverride, setFloraOverride] = useState<FloraConfig | null>(
    initialSave.floraOverride ?? null
  );
  const [targetNode, setTargetNode] = useState<SurfaceNodeHUD | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number>(0);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Track cabin visits for PC goal progression
  useEffect(() => {
    if (viewMode === 'cabin') setVisitedCabin(true);
  }, [viewMode]);

  // Derived cosmic data
  const system = useMemo(() => getStarSystem(systemX, systemY), [systemX, systemY]);
  // The faction that holds this system, if any (roadmap item 15).
  const factionHere = useMemo(() => territoryOf(systemX, systemY), [systemX, systemY]);
  const factionHereRef = useRef(factionHere);
  factionHereRef.current = factionHere;
  const sun = useMemo(() => getSunInSystem(systemX, systemY, sunIndex), [systemX, systemY, sunIndex]);
  // Planets (typed: rocky, ocean, ringed, gas giant) followed by their landable moons.
  // Your own names for discoveries replace the generated ones everywhere (extra item E7).
  const [names, setNames] = useState<NameState>(() => initialSave.names ?? createNames());
  const [stations, setStations] = useState<StationsState>(() => initialSave.stations ?? createStations());
  const [siteState, setSiteState] = useState<SpaceSitesState>(() => initialSave.spaceSites ?? createSpaceSites());
  const [orbitalScans, setOrbitalScans] = useState<OrbitalScanState>(() => initialSave.orbitalScans ?? createOrbitalScans());
  const [scanIdx, setScanIdx] = useState<number | null>(null);
  const [sweep, setSweep] = useState<ScanSweep | null>(null);
  const planets = useMemo(() => applyPlanetNames(getBodiesForSun(systemX, systemY, sunIndex), names), [systemX, systemY, sunIndex, names]);
  const safePlanetIndex = Math.min(Math.max(0, planetIndex), Math.max(0, planets.length - 1));
  const planet = planets[safePlanetIndex] ?? planets[0];
  // Danger grows with distance from home, star heat and the world's own hazard.
  const threat = useMemo(() => threatProfile(planet, sun.spectralClass), [planet, sun.spectralClass]);

  const activeTerrain = terrainOverride ?? planet.terrain;
  const activeAtmosphere = atmosphereOverride ?? planet.atmosphere;
  const activeFlora = floraOverride ?? planet.flora;

  const matrixBonuses = useMemo(() => aggregateMatrixBonuses(unlockedMatrix), [unlockedMatrix]);
  const structureCounts = useMemo(() => {
    const counts: Partial<Record<StructureKind, number>> = {};
    placedStructures.forEach((s) => {
      counts[s.kind] = (counts[s.kind] ?? 0) + 1;
    });
    return counts;
  }, [placedStructures]);
  const dslBlocks = useMemo(() => parseShipBlueprint(shipBlueprint).blocks, [shipBlueprint]);
  // Blueprint parts set the ship's stats, measured against the stock blueprint (roadmap item 11).
  const blueprintFx = useMemo(() => blueprintEffect(dslBlocks, upgrades), [dslBlocks, upgrades]);
  // Living crew: memory, banter and trust (roadmap item 21).
  const [crew, setCrew] = useState<CrewState>(() => initialSave.crew ?? createCrew());
  const perks = useMemo(() => crewPerks(crew), [crew]);
  const perksKey = `${perks.flightFuelMult}|${perks.scanXpMult}|${JSON.stringify(perks.squadSpeed)}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const crewPerksStable = useMemo(() => perks, [perksKey]);
  const scanXpMultRef = useRef(crewPerksStable.scanXpMult);
  scanXpMultRef.current = crewPerksStable.scanXpMult;
  const noteCrew = useCallback((ev: CrewEvent) => setCrew((prev) => recordCrewEvent(prev, ev, Date.now()).state), []);
  // Daemons you manage: a ship power budget, levels and posts at colonies and rigs (roadmap item 20).
  const [daemonOps, setDaemonOps] = useState<DaemonOpsState>(() => ({ ...createDaemonOps(), posts: initialSave.daemonOps?.posts ?? {} }));
  const daemonPosts = useMemo(
    () => livePosts(daemonOps, baseRecords.filter((b) => b.hasColonyNexus).map((b) => b.id), miningOps.map((o) => o.id)),
    [daemonOps, baseRecords, miningOps]
  );
  const daemonPowerCap = useMemo(() => shipPowerCap(upgrades), [upgrades]);
  const poweredDaemons = useMemo(() => poweredShipDaemons(daemons, daemonPosts, daemonPowerCap), [daemons, daemonPosts, daemonPowerCap]);
  const passivesRaw = shipPassives(daemons, poweredDaemons);
  const passivesKey = `${passivesRaw.flightFuelMult}|${passivesRaw.nightDrainMult}|${passivesRaw.cargoBonus}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const daemonPassives = useMemo(() => passivesRaw, [passivesKey]);
  const flightFuelMultRef = useRef(blueprintFx.flightFuelMult * daemonPassives.flightFuelMult * crewPerksStable.flightFuelMult);
  flightFuelMultRef.current = blueprintFx.flightFuelMult * daemonPassives.flightFuelMult * crewPerksStable.flightFuelMult;
  const stats = useMemo(() => {
    const base = applyBlueprint(applyShipStats(rawStats, upgrades, matrixBonuses), blueprintFx);
    return { ...base, cargoCapacity: base.cargoCapacity + structureCargoBonus(structureCounts) + daemonPassives.cargoBonus };
  }, [rawStats, upgrades, matrixBonuses, structureCounts, blueprintFx, daemonPassives]);
  const cargoUsed = useMemo(() => sumCargo(resources), [resources]);
  const upgradeLevelsTotal = useMemo(
    () => Object.values(upgrades).reduce((sum, lvl) => sum + lvl, 0),
    [upgrades]
  );
  const activeDaemonsCount = useMemo(
    () => poweredDaemons.size,
    [poweredDaemons]
  );
  const weaponStats = useMemo(() => getWeaponStats(weapon), [weapon]);
  const planetStructures = useMemo(
    () => placedStructures.filter((s) => s.planetId === planet.id),
    [placedStructures, planet.id]
  );
  const basePower = useMemo(() => computeBasePower(planetStructures), [planetStructures]);
  const shelterReport = useMemo(
    () =>
      evaluateBaseProtection(
        telemetry.playerDir ?? [0, 1, 0],
        planetStructures,
        PLANET_RADIUS,
        viewMode === 'cabin' || viewMode === 'orbit' || viewMode === 'atlas'
      ),
    [telemetry.playerDir, planetStructures, viewMode]
  );

  const buildSuggestions = useMemo(
    () =>
      suggestNextBuildParts(
        telemetry.buildAimDir ?? telemetry.playerDir ?? [0, 1, 0],
        planetStructures,
        resources,
        basePower.online
      ),
    [telemetry.buildAimDir, telemetry.playerDir, planetStructures, resources, basePower.online]
  );
  const renewableTraits = useMemo(() => getPlanetRenewableTraits(planet), [planet]);
  // Keystone nodes in the matrix open advanced content; what you already use stays open (roadmap item 13).
  const content = useMemo(
    () =>
      unlockedContent(unlockedMatrix, {
        structures: placedStructures.map((p) => p.kind),
        fireMode: weapon.mode,
        recipes: (Object.keys(crafted) as CraftedItemId[]).filter((k) => (crafted[k] ?? 0) > 0),
      }),
    [unlockedMatrix, placedStructures, weapon.mode, crafted]
  );
  const contentRef = useRef(content);
  contentRef.current = content;
  const galacticNet = useMemo(
    () => computeGalacticNetwork(placedStructures, baseRecords, content.gateTier),
    [placedStructures, baseRecords, content.gateTier]
  );
  const ranchBonuses = useMemo(() => computeRanchBonuses(tamedAnimals), [tamedAnimals]);
  const hasCustomTerrain = Boolean(terrainOverride?.sculptGrid?.some((v) => Math.abs(v) > 0.1));

  // Personal Computer Goal Chain
  const tutorialGoals = useMemo(
    () =>
      evaluateGoals({
        stats,
        unlockedMatrixCount: unlockedMatrix.size,
        placedStructuresCount: placedStructures.length,
        upgradeLevelsTotal,
        hasCustomTerrain,
        visitedCabin,
        usedFlight,
        claimedGoals,
      }),
    [stats, unlockedMatrix.size, placedStructures.length, upgradeLevelsTotal, hasCustomTerrain, visitedCabin, usedFlight, claimedGoals]
  );
  // After the tutorial: the main story beat plus one side mission (roadmap item 8).
  const [marketState, setMarketState] = useState<MarketState>(() => initialSave.marketState ?? {});
  const [codex, setCodex] = useState<CodexState>(() => initialSave.codex ?? createCodex());
  const [logistics, setLogistics] = useState<LogisticsState>(() => initialSave.logistics ?? createLogistics());
  const [factions, setFactions] = useState<FactionState>(() => initialSave.factions ?? createFactionState());
  const [ecology, setEcology] = useState<EcologyState>(() => initialSave.ecology ?? {});
  const [colonies, setColonies] = useState<ColonyState>(() => initialSave.colonies ?? {});
  const colonyWarnedRef = useRef(new Map<string, number>());
  const ecologyRef = useRef(ecology);
  ecologyRef.current = ecology;
  const scarceWarnedRef = useRef(new Set<string>());
  const [sideMission, setSideMission] = useState<SideMission | null>(() =>
    isSideMission(initialSave.sideMission) ? initialSave.sideMission : null
  );
  const tutorialDone = useMemo(() => tutorialGoals.every((g) => claimedGoals.has(g.id)), [tutorialGoals, claimedGoals]);
  useEffect(() => {
    if (!tutorialDone) return;
    if (!sideMission || claimedGoals.has(sideMission.id)) {
      setSideMission(generateSideMission(sideMissionsClaimed(claimedGoals), stats));
    }
  }, [tutorialDone, sideMission, claimedGoals, stats]);
  const goals = useMemo(() => {
    if (!tutorialDone) return tutorialGoals;
    const builtPlanetIds = new Set(placedStructures.map((s) => s.planetId));
    const story = storyGoal({ stats, visitedSystems, scannedPlanets, builtPlanetIds, claimedGoals });
    const side = sideMission && !claimedGoals.has(sideMission.id) ? sideGoal(sideMission, stats) : null;
    return [...tutorialGoals, ...(story ? [story] : []), ...(side ? [side] : [])];
  }, [tutorialDone, tutorialGoals, stats, visitedSystems, scannedPlanets, placedStructures, claimedGoals, sideMission]);
  const nextGoal = useMemo(() => getNextActiveGoal(goals, claimedGoals), [goals, claimedGoals]);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  // Persist save helper
  const saveCurrentState = useCallback(
    (silent = false) => {
      const daemonsEnabled: Record<string, boolean> = {};
      daemons.forEach((d) => {
        daemonsEnabled[d.id] = d.enabled;
      });
      if (saveLockedRef.current) return;
      const persister = deltaPersisterRef.current;
      const deltasExternal = Boolean(persister?.isHydrated);
      const result = persistSave({
        version: SAVE_VERSION,
        systemX,
        systemY,
        sunIndex,
        planetIndex: safePlanetIndex,
        resources,
        stats: rawStats,
        upgrades,
        unlockedMatrix: Array.from(unlockedMatrix),
        visitedSystems: Array.from(visitedSystems),
        scannedPlanets: Array.from(scannedPlanets),
        daemonsEnabled,
        shipBlueprint,
        terrainOverride,
        atmosphereOverride,
        floraOverride,
        placedStructures,
        claimedGoals: Array.from(claimedGoals),
        visitedCabin,
        usedFlight,
        survival,
        crafted,
        weapon,
        miningOps,
        tamedAnimals,
        animalParts,
        baseRecords,
        generatorVersion: GENERATOR_VERSION,
        worldDeltas,
        worldDeltasExternal: deltasExternal,
        sideMission,
        marketState: pruneMarket(marketState, Date.now()),
        codex,
        logistics,
        factions,
        ecology,
        colonies,
        daemonOps: { posts: daemonOps.posts, runs: Object.fromEntries(daemons.filter((d) => d.runs > 0).map((d) => [d.id, d.runs])) },
        crew,
        names,
        stations,
        spaceSites: siteState,
        orbitalScans,
      });
      if (deltasExternal && persister) void persister.flush(worldDeltas);
      if (!result.ok) {
        // Warn once per kind of failure instead of on every autosave.
        if (!silent || lastSaveFailureRef.current !== result.reason) {
          showToast(
            result.reason === 'quota'
              ? 'Save failed: browser storage is full. Export your save from the pause menu.'
              : 'Save failed: browser storage is unavailable'
          );
        }
        lastSaveFailureRef.current = result.reason;
        return;
      }
      lastSaveFailureRef.current = null;
      if (!silent) showToast('Progress saved');
    },
    [
      daemons, systemX, systemY, sunIndex, safePlanetIndex, resources, rawStats,
      upgrades, unlockedMatrix, visitedSystems, scannedPlanets, shipBlueprint,
      terrainOverride, atmosphereOverride, floraOverride, placedStructures,
      claimedGoals, visitedCabin, usedFlight, survival, crafted, weapon, miningOps, tamedAnimals, animalParts,
      baseRecords, worldDeltas, sideMission, marketState, codex, logistics, factions, ecology, colonies, daemonOps, crew, names, stations, siteState, orbitalScans, showToast,
    ]
  );

  // Refs for stable WebGL callbacks without tearing down Three.js renderer
  const recordWorldDelta = useCallback(
    (
      coord: string,
      kind: DeltaMutationKind,
      id: string | number,
      value?: string | number | boolean | Record<string, unknown>,
      dir?: [number, number, number],
    ) => {
      const cc = dir ? worldDirToChunk({ x: dir[0], y: dir[1], z: dir[2] }) : { cx: 0, cy: 7, lx: 0, ly: 7 };
      const ck = makeChunkKey(cc.cx, cc.cy, cc.lx, cc.ly);
      const lk = makeLocalKey(kind, id);
      setWorldDeltas((prev) => recordDelta(prev, coord, ck, lk, kind, value));
    },
    [],
  );

  const saveCurrentStateRef = useRef(saveCurrentState);
  saveCurrentStateRef.current = saveCurrentState;
  const deltaPersistReadyRef = useRef(false);
  useEffect(() => {
    if (!deltaPersistReadyRef.current) {
      deltaPersistReadyRef.current = true;
      return;
    }
    saveCurrentStateRef.current(true);
  }, [worldDeltas]);

  // Move world changes into IndexedDB and pull stored ones back in.
  useEffect(() => {
    const backend = createIndexedDbBackend();
    if (!backend) return;
    const persister = new WorldDeltaPersister(backend);
    deltaPersisterRef.current = persister;
    const inline = initialSave.worldDeltas ?? createEmptyDeltaStore(GENERATOR_VERSION);
    deltaHydrationRef.current = persister
      .hydrate(inline)
      .then((merged) => {
        // Changes recorded while loading are merged on top of what was stored.
        setWorldDeltas((prev) => {
          let next = merged;
          for (const [coord, sector] of Object.entries(prev.sectors)) {
            const base = next.sectors[coord] ?? {};
            const out = { ...base };
            for (const [ck, chunk] of Object.entries(sector)) out[ck] = { ...(base[ck] ?? {}), ...chunk };
            next = { ...next, sectors: { ...next.sectors, [coord]: out } };
          }
          return next;
        });
      })
      .catch(() => {
        // IndexedDB refused: keep world changes inside the localStorage save, as before.
        deltaPersisterRef.current = null;
      });
  }, [initialSave]);

  // Stamp a new savedAt right after offline progress is applied, so a quick reload can't count the same time twice.
  useEffect(() => {
    if (initialLoad.offlineReport) saveCurrentStateRef.current(true);
  }, [initialLoad]);

  // Tell the player what happened to their save on load.
  useEffect(() => {
    const { notice, offlineReport } = initialLoad;
    const offlineText = offlineReport ? formatOfflineReport(offlineReport) : null;
    let msg: string | null = null;
    if (notice === 'corrupt-backed-up') msg = 'Your save could not be read. A copy was kept and a new expedition started.';
    else if (notice === 'newer-version-backed-up') msg = 'This save is from a newer version of the game. A copy was kept.';
    else if (notice === 'migrated') msg = offlineText ? `Save updated to the new format. ${offlineText}` : 'Save updated to the new format';
    else if (offlineText) msg = offlineText;
    if (msg) {
      const id = window.setTimeout(() => showToast(msg), 400);
      return () => window.clearTimeout(id);
    }
  }, [initialLoad, showToast]);

  // The crew remember what happens on the voyage (roadmap item 21). Counters are compared with the
  // last render, so loading a save adds nothing.
  const crewSnapRef = useRef<Record<string, number> | null>(null);
  useEffect(() => {
    const colonyPop = Object.values(colonies).reduce((a, c) => a + Math.floor(c.population), 0);
    const snap: Record<string, number> = {
      systems: visitedSystems.size,
      landed: rawStats.planetsLanded,
      scanned: rawStats.floraScanned,
      tamed: tamedAnimals.length,
      hunted: rawStats.creaturesDefeated ?? 0,
      sold: rawStats.unitsSold ?? 0,
      crafted: Object.values(crafted).reduce((a, n) => a + (n ?? 0), 0),
      built: placedStructures.length,
      lowFuel: rawStats.fuel < stats.maxFuel * 0.1 ? 1 : 0,
      lowHull: rawStats.hull < stats.maxHull * 0.35 ? 1 : 0,
      nearDeath: survival.health < 20 ? 1 : 0,
      colonyTens: Math.floor(colonyPop / 10),
    };
    const prev = crewSnapRef.current;
    crewSnapRef.current = snap;
    if (!prev || phase !== 'playing') return;
    const up = (k: string) => snap[k] > prev[k];
    if (up('systems')) noteCrew({ kind: 'new_system', detail: system.name });
    if (up('landed')) noteCrew({ kind: 'landing', detail: planet.name });
    if (up('scanned')) noteCrew({ kind: 'scan', detail: planet.name });
    if (up('tamed')) noteCrew({ kind: 'tame', detail: planet.name });
    if (up('hunted')) noteCrew({ kind: 'hunt', detail: planet.name });
    if (up('sold')) noteCrew({ kind: 'trade', detail: system.name });
    if (up('crafted')) noteCrew({ kind: 'craft', detail: 'new supplies' });
    if (up('built')) noteCrew({ kind: 'build', detail: (placedStructures[placedStructures.length - 1]?.kind ?? 'structure').replace(/_/g, ' ') });
    if (up('lowFuel')) noteCrew({ kind: 'low_fuel', detail: planet.name });
    if (up('lowHull')) noteCrew({ kind: 'hull_damage', detail: planet.name });
    if (up('nearDeath')) noteCrew({ kind: 'near_death', detail: planet.name });
    if (up('colonyTens')) {
      const biggest = baseRecords.filter((b) => colonies[b.id]).sort((a, b) => colonies[b.id].population - colonies[a.id].population)[0];
      noteCrew({ kind: 'colony_growth', detail: biggest ? `${biggest.name} colony` : 'a colony' });
    }
  }, [
    phase, visitedSystems, rawStats, tamedAnimals, crafted, placedStructures, survival.health, colonies, stats.maxFuel, stats.maxHull,
    system.name, planet.name, baseRecords, noteCrew,
  ]);

  // Say when a crew member's trust crosses a level, and pass on new banter.
  const crewSeenRef = useRef<{ levels: Record<string, string>; banterT: number } | null>(null);
  useEffect(() => {
    const levels = Object.fromEntries(CREW.map((c) => [c.id, trustLevelOf(crew, c.id)]));
    const banterT = crew.banter[crew.banter.length - 1]?.t ?? 0;
    const prev = crewSeenRef.current;
    crewSeenRef.current = { levels, banterT };
    if (!prev || phase !== 'playing') return;
    for (const c of CREW) {
      if (prev.levels[c.id] === levels[c.id]) continue;
      const spec = crewSpec(c.id);
      if (levels[c.id] === 'loyal') showToast(`${spec.name} trusts you now: ${spec.perk.loyal}`);
      else if (levels[c.id] === 'wary') showToast(`${spec.name} is losing faith in you: ${spec.perk.wary}`);
    }
    if (banterT > prev.banterT) {
      const first = crew.banter.find((b) => b.t === banterT);
      if (first) showToast(`${crewSpec(first.speaker).name}: ${first.text}`);
    }
  }, [crew, phase, showToast]);

  // Once per session, say when some enabled daemons are waiting for ship power (roadmap item 20).
  const powerNoticeRef = useRef(false);
  useEffect(() => {
    if (phase !== 'playing' || powerNoticeRef.current) return;
    const waiting = daemons.filter((d) => d.enabled && !daemonPosts[d.id] && !poweredDaemons.has(d.id)).length;
    if (waiting === 0) return;
    powerNoticeRef.current = true;
    // No cleanup: the daemons tick re-renders every half second and would cancel the timer.
    window.setTimeout(() => showToast(`${waiting} daemons are waiting for ship power. Open Daemons to choose which run.`), 2500);
  }, [phase, daemons, daemonPosts, poweredDaemons, showToast]);

  const handleExportSave = useCallback(() => {
    const persister = deltaPersisterRef.current;
    const daemonsEnabled: Record<string, boolean> = {};
    daemons.forEach((d) => {
      daemonsEnabled[d.id] = d.enabled;
    });
    // Save first so the export matches what is stored, then build the file from current state.
    saveCurrentState(true);
    const text = exportSave({
      version: SAVE_VERSION,
      systemX,
      systemY,
      sunIndex,
      planetIndex: safePlanetIndex,
      resources,
      stats: rawStats,
      upgrades,
      unlockedMatrix: Array.from(unlockedMatrix),
      visitedSystems: Array.from(visitedSystems),
      scannedPlanets: Array.from(scannedPlanets),
      daemonsEnabled,
      shipBlueprint,
      terrainOverride,
      atmosphereOverride,
      floraOverride,
      placedStructures,
      claimedGoals: Array.from(claimedGoals),
      visitedCabin,
      usedFlight,
      survival,
      crafted,
      weapon,
      miningOps,
      tamedAnimals,
      animalParts,
      baseRecords,
      generatorVersion: GENERATOR_VERSION,
      worldDeltas,
      worldDeltasExternal: Boolean(persister?.isHydrated),
      sideMission,
      marketState: pruneMarket(marketState, Date.now()),
      codex,
      logistics,
      factions,
      ecology,
      colonies,
      daemonOps: { posts: daemonOps.posts, runs: Object.fromEntries(daemons.filter((d) => d.runs > 0).map((d) => [d.id, d.runs])) },
      crew,
      names,
      stations,
      spaceSites: siteState,
      orbitalScans,
    });
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aim-cosmos-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Save exported');
  }, [
    daemons, saveCurrentState, systemX, systemY, sunIndex, safePlanetIndex, resources, rawStats, upgrades,
    unlockedMatrix, visitedSystems, scannedPlanets, shipBlueprint, terrainOverride, atmosphereOverride,
    floraOverride, placedStructures, claimedGoals, visitedCabin, usedFlight, survival, crafted, weapon,
    miningOps, tamedAnimals, animalParts, baseRecords, worldDeltas, sideMission, marketState, codex, logistics, factions, ecology, colonies, daemonOps, crew, names, stations, siteState, orbitalScans, showToast,
  ]);

  const handleImportSave = useCallback(
    async (file: File) => {
      const result = importSave(await file.text());
      if (!result.ok) {
        showToast(
          result.reason === 'newer-version'
            ? 'That save is from a newer version of the game'
            : 'That file is not an AIM Cosmos save'
        );
        return;
      }
      saveLockedRef.current = true;
      try {
        await deltaPersisterRef.current?.reset();
      } catch {
        // Stored world changes are replaced on the next save anyway.
      }
      const written = persistSave({ ...result.save, worldDeltasExternal: false });
      if (!written.ok) {
        saveLockedRef.current = false;
        showToast('Import failed: browser storage is full');
        return;
      }
      window.location.reload();
    },
    [showToast]
  );

  // Refs for stable WebGL callbacks without tearing down Three.js renderer
  const callbacksStateRef = useRef({ stats, upgrades, matrixBonuses, cargoUsed, planet, scannedPlanets, resources, telemetry, threat });
  callbacksStateRef.current = { stats, upgrades, matrixBonuses, cargoUsed, planet, scannedPlanets, resources, telemetry, threat };

  const handleInteractPrompt = useCallback(
    (prompt: InteractionPrompt) => {
      if (prompt.kind === 'enter_ship') {
        cosmosAudio.playAirlock();
        setBuildMode(false);
        setViewMode('cabin');
        showToast('Entered AETHER-01 interior');
      } else if (prompt.kind === 'exit_ship') {
        cosmosAudio.playAirlock();
        setViewMode('surface');
        showToast('Exited to planet surface');
      } else if (prompt.kind === 'computer') {
        cosmosAudio.playClick();
        setActiveDrawer('computer');
      } else if (prompt.kind === 'terrain') {
        cosmosAudio.playClick();
        setActiveDrawer('terrainDesigner');
      } else if (prompt.kind === 'bio_lab') {
        cosmosAudio.playClick();
        setActiveDrawer('agents');
      } else if (prompt.kind === 'upgrades') {
        cosmosAudio.playClick();
        setActiveDrawer('upgrades');
      } else if (prompt.kind === 'survival') {
        cosmosAudio.playClick();
        setActiveDrawer('survival');
      } else if (prompt.kind === 'combat') {
        cosmosAudio.playClick();
        setActiveDrawer('combat');
      } else if (prompt.kind === 'mining_ops') {
        cosmosAudio.playClick();
        setActiveDrawer('miningOps');
      } else if (prompt.kind === 'bed') {
        const isMedPod = prompt.label.toLowerCase().includes('medbay');
        cosmosAudio.playPickup();
        setSurvival((sv) => restAtShelter(sv, isMedPod));
        showToast(isMedPod ? 'Medbay Pod: Full HP, rads flushed & rested' : 'Rested in Crew Bunk: Fatigue & Stamina restored');
      } else if (prompt.kind === 'base_beacon' || prompt.kind === 'warp_gate' || prompt.kind === 'colony_nexus') {
        cosmosAudio.playClick();
        setActiveDrawer('baseMap');
      }
    },
    [showToast]
  );

  const handlePlaceStructure = useCallback(
    (kind: StructureKind, x: number, y: number, z: number, rotationY: number, elevation = 0) => {
      const cur = callbacksStateRef.current;
      if (!structureAllowed(kind, contentRef.current)) {
        const ks = keystoneFor({ kind: 'structure', structure: kind });
        showToast(`Research ${ks?.name ?? 'its keystone'} in the matrix to build this`);
        return;
      }
      if (!canAffordStructure(kind, cur.resources)) {
        showToast('Insufficient resources to build');
        return;
      }
      const bp = getStructureBlueprint(kind);
      setResources((prev) => {
        const next = { ...prev };
        Object.entries(bp.cost).forEach(([resId, amt]) => {
          next[resId as ResourceId] -= amt ?? 0;
        });
        return next;
      });
      const entry: PlacedStructure = {
        id: `${kind}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        planetId: cur.planet.id,
        kind,
        x,
        y,
        z,
        rotationY,
        elevation,
        createdAt: Date.now(),
      };
      setPlacedStructures((prev) => [...prev, entry]);
      recordWorldDelta(
        cur.planet.id,
        'build',
        entry.id,
        { kind, x: Number(x.toFixed(2)), y: Number(y.toFixed(2)), z: Number(z.toFixed(2)) },
        cur.telemetry.playerDir,
      );
      // Auto-register or update planet base record for Base Map & Galactic Link Network
      setBaseRecords((prev) => {
        const sysKey = `${systemX}:${systemY}`;
        const existing = prev.find((b) => b.planetId === cur.planet.id);
        if (existing) {
          return prev.map((b) =>
            b.planetId === cur.planet.id
              ? {
                  ...b,
                  structureCount: b.structureCount + 1,
                  hasWarpGate: b.hasWarpGate || kind === 'warp_gate',
                  hasSubspaceRelay: b.hasSubspaceRelay || kind === 'subspace_relay',
                  hasStarHarvester: b.hasStarHarvester || kind === 'star_harvester',
                  hasColonyNexus: b.hasColonyNexus || kind === 'colony_nexus',
                  updatedAt: Date.now(),
                }
              : b
          );
        }
        return [
          ...prev,
          {
            id: `base_${cur.planet.id}`,
            name: `${cur.planet.name} Outpost`,
            systemKey: sysKey,
            systemX,
            systemY,
            systemName: system.name,
            sunIndex,
            planetIndex: safePlanetIndex,
            planetId: cur.planet.id,
            planetName: cur.planet.name,
            anchorDir: [x, y, z],
            structureCount: 1,
            hasWarpGate: kind === 'warp_gate',
            hasSubspaceRelay: kind === 'subspace_relay',
            hasStarHarvester: kind === 'star_harvester',
            hasColonyNexus: kind === 'colony_nexus',
            updatedAt: Date.now(),
          },
        ];
      });
      setRawStats((s) => ({ ...s, researchXp: s.researchXp + 8 }));
      const elevTag = Math.abs(elevation) > 0.1 ? ` (${elevation >= 0 ? '+' : ''}${elevation.toFixed(1)}m)` : '';
      showToast(`Built ${bp.name}${elevTag}`);
    },
    [showToast, systemX, systemY, system.name, sunIndex, safePlanetIndex]
  );

  // Mount Three.js world engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new CosmosWorldEngine(mount, {
      onContextLost: () => setViewLost('lost'),
      onContextRestored: () => {
        setViewLost(null);
        // Step down so the phone is less likely to drop the view again.
        const down = stepDown(qualityRef.current.level);
        if (down !== qualityRef.current.level) {
          setQualityLevel(down);
          saveQualityLevel(down);
          showToast(`3D view restored. Graphics lowered to ${down} to keep it steady.`);
        } else showToast('3D view restored.');
      },
      onSelectPlanet: (idx) => {
        cosmosAudio.playClick();
        setPlanetIndex(idx);
        setTerrainOverride(null);
        setAtmosphereOverride(null);
        setFloraOverride(null);
      },
      onTargetNode: (node) => setTargetNode(node),
      onTargetCreature: (target) => setTargetCreature(target),
      onOpenCrate: () => {
        const lootMult = callbacksStateRef.current.threat?.lootMult ?? 1;
        const crateCredits = Math.round(28 * lootMult);
        setFactions((f) => applyStanding(f, factionHereRef.current, 'loot'));
        setRawStats((s) => ({
          ...s,
          credits: s.credits + crateCredits,
          cratesLooted: (s.cratesLooted ?? 0) + 1,
          researchXp: s.researchXp + Math.round(12 * lootMult),
        }));
        setCrafted((prev) => ({
          ...prev,
          medkit: (prev.medkit ?? 0) + 1,
          ammo_pack: (prev.ammo_pack ?? 0) + 1,
          o2_canister: (prev.o2_canister ?? 0) + 1,
        }));
        setSurvival((prev) => ({ ...prev, ammo: Math.min(prev.maxAmmo, prev.ammo + 18) }));
        showToast(`Crate looted · +${crateCredits} cr, +Medkit, +O₂, +Ammo`);
      },
      onWeaponFire: (ammoUsed) => {
        setSurvival((prev) => ({ ...prev, ammo: Math.max(0, prev.ammo - ammoUsed) }));
      },
      onCreatureDefeated: (spec: CreatureSpec) => {
        const partDrops = getKillPartDrops(spec);
        setResources((prev) => ({ ...prev, [spec.lootResource]: prev[spec.lootResource] + spec.lootAmount }));
        setAnimalParts((prev) => {
          const next = { ...prev };
          Object.entries(partDrops).forEach(([pid, amt]) => {
            next[pid as AnimalPartId] = (next[pid as AnimalPartId] ?? 0) + (amt ?? 0);
          });
          return next;
        });
        setRawStats((prev) => ({
          ...prev,
          creaturesDefeated: (prev.creaturesDefeated ?? 0) + 1,
          credits: prev.credits + spec.creditReward,
          researchXp: prev.researchXp + spec.xpReward,
        }));
        const partTxt = Object.entries(partDrops)
          .map(([pid, amt]) => `+${amt} ${ANIMAL_PART_META[pid as AnimalPartId].name}`)
          .join(', ');
        const curDef = callbacksStateRef.current;
        setCodex((c) => recordSpecies(c, spec, curDef.planet, 'defeated', Date.now()));
        setFactions((f) => applyStanding(f, factionHereRef.current, 'kill'));
        const huntedEco = recordHunt(ecologyRef.current, curDef.planet.id, spec.tier, Date.now(), seasonRef.current);
        ecologyRef.current = huntedEco;
        setEcology(huntedEco);
        const guildShare = huntedEco[curDef.planet.id];
        const guildKey = spec.tier === 'small' ? 'grazer' : spec.tier === 'medium' ? 'predator' : 'apex';
        const warnKey = `${curDef.planet.id}:${guildKey}`;
        if (guildShare && levelOf(guildShare[guildKey]) === 'scarce' && !scarceWarnedRef.current.has(warnKey)) {
          scarceWarnedRef.current.add(warnKey);
          const label = guildKey === 'grazer' ? 'Grazers' : guildKey === 'predator' ? 'Predators' : 'Apex hunters';
          showToast(`${label} on ${curDef.planet.name} are getting scarce. The food web will shift until they recover.`);
        }
        recordWorldDelta(curDef.planet.id, 'kill', spec.id, spec.name, curDef.telemetry.playerDir);
        showToast(`Defeated ${spec.name} · +${spec.lootAmount} ${spec.lootResource} · ${partTxt}`);
      },
      onCreatureTamed: (spec: CreatureSpec, packBonusCount = 0) => {
        const cur = callbacksStateRef.current;
        const pet = createTamedAnimal(spec, cur.planet.id, cur.planet.name, `${systemX}:${systemY}`);
        setTamedAnimals((prev) => [...prev, pet]);
        setCodex((c) => recordSpecies(c, spec, cur.planet, 'tamed', Date.now()));
        setFactions((f) => applyStanding(f, factionHereRef.current, 'tame'));
        const tamedEco = recordHunt(ecologyRef.current, cur.planet.id, spec.tier, Date.now(), seasonRef.current, 'tame');
        ecologyRef.current = tamedEco;
        setEcology(tamedEco);
        setRawStats((prev) => ({ ...prev, researchXp: prev.researchXp + spec.xpReward * 2 }));
        recordWorldDelta(cur.planet.id, 'tame', spec.id, spec.name, cur.telemetry.playerDir);
        if (packBonusCount > 0) {
          showToast(`Tamed ${spec.name} + ${packBonusCount} babies! Skill: ${ANIMAL_SKILLS[pet.skillId].name}`);
        } else if (packBonusCount === 0) {
          showToast(`Tamed ${spec.name}! Assigned skill: ${ANIMAL_SKILLS[pet.skillId].name}`);
        }
      },
      onCreatureLeadStarted: (spec: CreatureSpec, habitatName: string) => {
        const cur = callbacksStateRef.current;
        recordWorldDelta(cur.planet.id, 'take', spec.id, habitatName, cur.telemetry.playerDir);
        showToast(`${spec.name} is leading you to ${habitatName}! (Tame permanently locked)`);
      },
      onHabitatDiscovered: (habitat) => {
        const curHab = callbacksStateRef.current;
        setCodex((c) => recordHabitat(c, habitat.name, curHab.planet, Date.now()));
        setResources((prev) => ({
          ...prev,
          [habitat.protectedResource]: (prev[habitat.protectedResource] ?? 0) + habitat.lootBonus,
        }));
        setRawStats((prev) => ({
          ...prev,
          researchXp: prev.researchXp + 45,
          credits: prev.credits + 65,
        }));
        showToast(`Discovered ${habitat.name}! +${habitat.lootBonus} ${habitat.protectedResource} · +65 Cr`);
      },
      onPlayerDamaged: (rawDmg: number, attackerName: string) => {
        setSurvival((prev) => {
          const reduced = computeDamageAgainst(rawDmg, 0.1, prev.defenseLevel, false);
          let nextShield = prev.shield;
          let nextHealth = prev.health;
          const shieldAbsorb = Math.min(nextShield, reduced);
          nextShield -= shieldAbsorb;
          nextHealth = Math.max(0, nextHealth - (reduced - shieldAbsorb));
          if (nextHealth <= 0) {
            setViewMode('cabin');
            showToast(`Emergency warp to AETHER-01 medbay (${attackerName})`);
            return { ...prev, health: Math.round(prev.maxHealth * 0.65), shield: Math.round(prev.maxShield * 0.5), oxygen: 100 };
          }
          return { ...prev, shield: nextShield, health: nextHealth };
        });
      },
      onMineTick: (_nodeId, resourceId, isDepleted) => {
        const cur = callbacksStateRef.current;
        const yieldRaw = wasm.calcExtractionYield(
          2.2,
          cur.upgrades.miningLaser,
          cur.matrixBonuses.miningMult,
          1.0
        );
        const amount = Math.max(1, Math.round(yieldRaw));
        const free = Math.max(0, cur.stats.cargoCapacity - cur.cargoUsed);
        if (free <= 0) {
          showToast('Cargo hold full — build a Cargo Silo or upgrade');
          return;
        }
        const gain = Math.min(amount, free);
        cosmosAudio.playMineTick();
        setResources((prev) => ({ ...prev, [resourceId]: prev[resourceId] + gain }));
        if (isDepleted) {
          cosmosAudio.playPickup();
          setRawStats((prev) => ({
            ...prev,
            nodesMined: prev.nodesMined + 1,
            credits: prev.credits + 12,
          }));
          recordWorldDelta(cur.planet.id, 'mine', _nodeId, resourceId, cur.telemetry.playerDir);
          setFactions((f) => applyStanding(f, factionHereRef.current, 'mine'));
          showToast(`Node depleted · +${gain} ${resourceId}`);
        }
      },
      onScanFlora: () => {
        const cur = callbacksStateRef.current;
        const isNew = !cur.scannedPlanets.has(cur.planet.id);
        cosmosAudio.playPickup();
        const xpGain = Math.round((isNew ? 25 : 6) * cur.stats.scanMultiplier * scanXpMultRef.current);
        setRawStats((prev) => ({
          ...prev,
          floraScanned: prev.floraScanned + 1,
          researchXp: prev.researchXp + xpGain,
          credits: prev.credits + (isNew ? 20 : 4),
        }));
        recordWorldDelta(
          cur.planet.id,
          'scan',
          cur.telemetry.chunkKey ?? '0,0:0,0',
          cur.telemetry.causalBiomeLabel ?? cur.planet.biome,
          cur.telemetry.playerDir,
        );
        setCodex((c) => recordScan(c, cur.planet, Date.now()));
        setFactions((f) => applyStanding(f, factionHereRef.current, 'scan'));
        if (isNew) {
          setScannedPlanets((prev) => new Set(prev).add(cur.planet.id));
          showToast(`New flora species logged · +${xpGain} XP`);
        } else {
          showToast(`Flora scan complete · +${xpGain} XP`);
        }
      },
      onInteract: (p) => handleInteractPrompt(p),
      onPlaceStructure: handlePlaceStructure,
      onTelemetry: (t) => setTelemetry(t),
      onLocomotionChange: (mode: LocomotionMode) => {
        if (mode === 'fly') setUsedFlight(true);
      },
    }, qualityRef.current);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [wasm, showToast, handleInteractPrompt, handlePlaceStructure, engineGen]);
  useEffect(() => {
    engineRef.current?.setQuality(quality);
  }, [quality]);
  useEffect(() => {
    if (viewLost !== 'lost') return;
    const id = window.setTimeout(() => setViewLost((v) => (v === 'lost' ? 'stuck' : v)), 6000);
    return () => window.clearTimeout(id);
  }, [viewLost]);

  // Wildlife spawns follow each planet's populations, read when you arrive (roadmap item 18).
  const creatureCounts = useMemo(
    () => spawnCounts(ecologyFor(ecologyRef.current, planet.id, Date.now(), seasonRef.current)),
    // Only a new planet respawns its creatures, so only the planet changes this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [planet.id]
  );

  // Synchronize React state changes into live Three.js engine
  useEffect(() => {
    engineRef.current?.syncState({
      viewMode,
      isTitle: phase === 'title',
      isPaused: phase === 'paused',
      sun,
      planets,
      planetIndex: safePlanetIndex,
      terrain: activeTerrain,
      atmosphere: activeAtmosphere,
      flora: activeFlora,
      upgrades,
      weapon,
      ammo: survival.ammo,
      resources,
      placedStructures,
      buildMode,
      selectedStructureKind,
      dslBlocks,
      worldDeltas,
      creatureCounts,
    });
  }, [
    viewMode, phase, sun, planets, safePlanetIndex,
    activeTerrain, activeAtmosphere, activeFlora, upgrades, weapon, survival.ammo,
    resources, placedStructures, buildMode, selectedStructureKind, dslBlocks, worldDeltas, creatureCounts,
    // A rebuilt 3D view needs the whole state again.
    engineGen,
  ]);

  // Continuous Daemon + Outpost Structure scheduler loop (2Hz).
  // Everything the loop reads lives in this ref, refreshed on every render, so the
  // interval below is created once per play session instead of being torn down and
  // restarted whenever telemetry (about every 0.14 s) or weather changes.
  // Space hazards and ship encounters for this system (roadmap item 22).
  const spaceHaz = useMemo(
    () => systemHazards({ systemX, systemY, spectralClass: sun.spectralClass, hasBelt: !!beltFor(sun, planets), faction: factionHere }),
    [systemX, systemY, sun, planets, factionHere]
  );
  const [encounter, setEncounter] = useState<ShipEncounter | null>(null);
  const [hazardText, setHazardText] = useState('');
  const radiationAccRef = useRef(0);
  const stormWasActiveRef = useRef(false);
  const startEncounter = useCallback((enc: ShipEncounter | null) => {
    if (!enc) return;
    setEncounter((cur) => cur ?? enc);
    cosmosAudio.playWarp();
  }, []);
  // Shared galaxy (roadmap item 23): opt-in identity kept in this browser, and deliveries collected once a minute.
  const [hubIdentity, setHubIdentity] = useState<HubIdentity | null>(() => loadIdentity());
  const handleHubIdentity = useCallback((id: HubIdentity | null) => {
    saveIdentity(id);
    setHubIdentity(id);
  }, []);
  const applyHubItem = useCallback(
    (item: HubItem, sign: 1 | -1, why: string) => {
      if (item.kind === 'credits') setRawStats((st) => ({ ...st, credits: applyItem(item, sign, resources, st.credits).credits }));
      else setResources((r) => applyItem(item, sign, r, 0).resources);
      showToast(why);
    },
    [resources, showToast]
  );
  useEffect(() => {
    if (!hubIdentity || phase !== 'playing') return;
    let stopped = false;
    const collect = async () => {
      try {
        const { deliveries } = await hubApi.deliveries(hubIdentity.token);
        if (stopped) return;
        for (const d of deliveries) applyHubItem(d.item, 1, `${d.reason}: +${itemLabel(d.item)}`);
      } catch {
        /* offline or the hub is down: try again next time */
      }
    };
    void collect();
    const id = window.setInterval(collect, 60_000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, [hubIdentity, phase, applyHubItem]);

  const handleRename = useCallback(
    (kind: NameKind, id: string, text: string, was: string) => {
      const r = setName(names, kind, id, text);
      if (r.state === names) {
        if (text.trim()) showToast('Use 2 to 32 letters, numbers or spaces');
        return;
      }
      setNames(r.state);
      if (r.name) {
        setCodex((c) => recordEvent(c, `Named ${was} "${r.name}".`, Date.now()));
        if (r.first) setRawStats((st) => ({ ...st, researchXp: st.researchXp + NAMING_XP }));
        showToast(`Named ${was} "${r.name}"${r.first ? ` · +${NAMING_XP} XP` : ''}`);
      } else showToast(`${was} has its original name again`);
    },
    [names, showToast]
  );

  // Space stations: dock, refuel, repair and take missions (extra item E1).
  const [dockedKey, setDockedKey] = useState<string | null>(null);
  const station = useMemo(() => stationAt(systemX, systemY), [systemX, systemY]);
  const docked = !!station && dockedKey === station.key && (viewMode === 'orbit' || viewMode === 'atlas');
  useEffect(() => {
    if (dockedKey && (!station || station.key !== dockedKey || viewMode === 'surface' || viewMode === 'cabin')) setDockedKey(null);
  }, [dockedKey, station, viewMode]);
  const handleDock = useCallback(() => {
    if (!station) return;
    const refusal = dockRefusal(station, (f) => factions.standing[f]);
    if (refusal) return showToast(refusal);
    if (rawStats.fuel < DOCK_FUEL) return showToast(`Docking needs ${DOCK_FUEL} fuel`);
    setRawStats((st) => ({ ...st, fuel: Number(Math.max(0, st.fuel - DOCK_FUEL).toFixed(1)) }));
    setDockedKey(station.key);
    cosmosAudio.playAirlock();
    showToast(`Docked at ${station.name}`);
  }, [station, factions, rawStats.fuel, showToast]);
  const handleStationClaim = useCallback(
    (m: StationMission) => {
      if (m.kind === 'supply' && m.resourceId && m.amount) {
        if ((resources[m.resourceId] ?? 0) < m.amount) return showToast(`You need ${m.amount} ${m.resourceId} in the hold`);
        setResources((r) => ({ ...r, [m.resourceId!]: Math.max(0, r[m.resourceId!] - m.amount!) }));
      }
      const r = claimMission(stations, m.id);
      if (!r.mission) return;
      setStations(r.state);
      setRawStats((st) => ({ ...st, credits: st.credits + m.reward }));
      setCodex((c) => recordEvent(c, `Station mission done: ${m.title}.`, Date.now()));
      cosmosAudio.playPickup();
      showToast(`Mission complete · +${m.reward} credits`);
    },
    [resources, stations, showToast]
  );

  // Wrecks and signals in this system (extra item E4).
  const systemSites = useMemo(() => sitesInSystem(systemX, systemY), [systemX, systemY]);
  const [lastSite, setLastSite] = useState<{ site: SpaceSite; outcome: SiteOutcome } | null>(null);
  const handleExploreSite = useCallback(
    (site: SpaceSite, boarded = false) => {
      if (siteState.explored.includes(site.id)) return;
      if (rawStats.fuel < site.fuel) return showToast(`Reaching it needs ${site.fuel} fuel`);
      const base = exploreSite(site, [Math.random(), Math.random(), Math.random()]);
      let out = base;
      let walkText = '';
      // Boarding on a spacewalk finds more than the drones, and exposes you (extra item E3).
      if (boarded && site.kind === 'wreck') {
        const refusal = walkRefusal(survival, !!stormState(spaceHaz, Date.now() / 1000)?.active);
        if (refusal) return showToast(refusal);
        const walk = spacewalk({ kind: 'board', hullMissing: 0, hasPlate: false, starRadiation: spaceHaz.radiation, armorLevel: survival.armorLevel, rolls: [Math.random(), Math.random()] });
        setSurvival((sv) => applyWalk(sv, walk));
        walkText = ` ${walk.text}`;
        const loot: Partial<ResourceBag> = {};
        for (const [k, v] of Object.entries(base.loot)) loot[k as ResourceId] = Math.round((v ?? 0) * BOARD_LOOT_MULT);
        // Boarding parties step around the loose debris that hits drones.
        out = { ...base, loot, hullDamage: 0, xp: Math.round(base.xp * 1.5) };
      }
      setSiteState((st) => markExplored(st, site.id));
      let free = Math.max(0, stats.cargoCapacity - cargoUsed);
      const got: Partial<ResourceBag> = {};
      for (const [k, v] of Object.entries(out.loot)) {
        const n = Math.min(free, v ?? 0);
        if (n > 0) got[k as ResourceId] = n;
        free -= n;
      }
      setResources((r) => {
        const next = { ...r };
        for (const [k, v] of Object.entries(got)) next[k as ResourceId] += v ?? 0;
        return next;
      });
      setRawStats((st) => ({
        ...st,
        fuel: Number(Math.max(0, st.fuel - site.fuel).toFixed(1)),
        hull: Math.max(1, st.hull - out.hullDamage),
        credits: st.credits + out.credits,
        researchXp: st.researchXp + out.xp,
      }));
      setCodex((c) => recordEvent(c, out.lore ? `${site.name}: ${out.lore}` : `Explored ${site.name}.`, Date.now()));
      const lootText = Object.entries(got).map(([k, v]) => `+${v} ${k}`).join(', ');
      setLastSite({ site, outcome: { ...out, text: `${boarded ? 'You board on foot. ' : ''}${out.text}${lootText ? ` (${lootText})` : ''}${out.credits ? ` +${out.credits} credits.` : ''}${walkText}` } });
      if (out.kind === 'ambush') {
        startEncounter(
          rollEncounter({ systemX, systemY, hazards: { ...spaceHaz, pirateRisk: 1 }, faction: null, standing: 0, roll: 0, roll2: Math.random(), now: Date.now() })
        );
      }
      cosmosAudio.playPickup();
    },
    [siteState, rawStats.fuel, stats.cargoCapacity, cargoUsed, showToast, startEncounter, systemX, systemY, spaceHaz, survival]
  );
  const handleRepairWalk = useCallback(() => {
    const refusal = walkRefusal(survival, !!stormState(spaceHaz, Date.now() / 1000)?.active);
    if (refusal) return showToast(refusal);
    const walk = spacewalk({
      kind: 'repair', hullMissing: Math.max(0, stats.maxHull - rawStats.hull), hasPlate: (crafted.alloy_plate ?? 0) > 0,
      starRadiation: spaceHaz.radiation, armorLevel: survival.armorLevel, rolls: [Math.random(), Math.random()],
    });
    setSurvival((sv) => applyWalk(sv, walk));
    setRawStats((st) => ({ ...st, hull: Math.min(stats.maxHull, st.hull + walk.hullRepair) }));
    if (walk.usedPlate) setCrafted((c) => ({ ...c, alloy_plate: Math.max(0, (c.alloy_plate ?? 0) - 1) }));
    cosmosAudio.playAirlock();
    showToast(walk.text);
  }, [survival, spaceHaz, stats.maxHull, rawStats.hull, crafted, showToast]);

  // Music that follows the moment (extra item E8): danger, discovery, landing, surface or cruise.
  const [musicOn, setMusicOn] = useState(() => {
    try {
      return localStorage.getItem('aim-cosmos-music') !== 'off';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    cosmosAudio.setMusicOn(musicOn);
    // Only the first render reads the stored choice; the pause menu sets it after that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const discoveryAtRef = useRef(0);
  const landedAtRef = useRef(0);
  const discoverySnapRef = useRef<string | null>(null);
  useEffect(() => {
    const key = `${rawStats.floraScanned}|${Object.keys(codex.species).length}|${siteState.explored.length}|${orbitalScans.found.length}|${visitedSystems.size}`;
    if (discoverySnapRef.current !== null && discoverySnapRef.current !== key) discoveryAtRef.current = Date.now();
    discoverySnapRef.current = key;
  }, [rawStats.floraScanned, codex.species, siteState.explored.length, orbitalScans.found.length, visitedSystems.size]);
  useEffect(() => {
    if (viewMode === 'surface') landedAtRef.current = Date.now();
  }, [viewMode, planet.id]);
  const moodCtxRef = useRef({ viewMode, encounter: false, health: 1, storm: false });
  moodCtxRef.current = {
    viewMode,
    encounter: encounter !== null,
    health: survival.health / Math.max(1, survival.maxHealth),
    storm: !!stormState(spaceHaz, Date.now() / 1000)?.active,
  };
  useEffect(() => {
    if (phase !== 'playing') {
      cosmosAudio.stopMusic();
      return;
    }
    const update = () => {
      const m = moodCtxRef.current;
      cosmosAudio.setMusicMood(
        pickMood({
          viewMode: m.viewMode, inCombat: m.encounter, stormActive: m.storm, healthPct: m.health,
          now: Date.now(), discoveryAt: discoveryAtRef.current, landedAt: landedAtRef.current,
        })
      );
    };
    update();
    const id = window.setInterval(update, 2000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Game controllers (extra item E9): polled each frame while playing or paused.
  const [padConnected, setPadConnected] = useState(false);
  const padCtxRef = useRef({ phase, viewMode, buildMode });
  padCtxRef.current = { phase, viewMode, buildMode };
  useEffect(() => {
    const onConnect = () => {
      setPadConnected(true);
      showToast('Controller connected. The pause menu lists the buttons.');
    };
    const onDisconnect = () => {
      const any = Array.from(navigator.getGamepads?.() ?? []).some((g) => g?.connected);
      setPadConnected(any);
      if (!any) showToast('Controller disconnected');
    };
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    return () => {
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
    };
  }, [showToast]);
  useEffect(() => {
    if (!padConnected || (phase !== 'playing' && phase !== 'paused')) return;
    let raf = 0;
    let prevButtons: number[] | null = null;
    let prevHeld = new Set<PadHold>();
    let sticksLive = false;
    const VIEWS: ViewMode[] = ['atlas', 'orbit', 'surface', 'cabin'];
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const gp = Array.from(navigator.getGamepads?.() ?? []).find((g) => g?.connected);
      if (!gp) return;
      const buttons = gp.buttons.map((b) => b.value);
      const f = readPad({ axes: gp.axes, buttons }, prevButtons);
      prevButtons = buttons;
      const ctx = padCtxRef.current;
      const eng = engineRef.current;
      if (ctx.phase === 'paused') {
        if (f.pressed.includes('pause')) setPhase('playing');
        return;
      }
      // Sticks: write while moved, then once more at rest so the touch sticks take over again.
      const moving = f.move[0] !== 0 || f.move[1] !== 0 || f.look[0] !== 0 || f.look[1] !== 0;
      if (moving || sticksLive) {
        eng?.setMoveVector(f.move[0], f.move[1]);
        eng?.setLookVector(f.look[0], f.look[1]);
        sticksLive = moving;
      }
      const ch = heldChanges(prevHeld, f.held);
      for (const h of ch.on) eng?.setActionHeld(h, true);
      for (const h of ch.off) eng?.setActionHeld(h, false);
      prevHeld = f.held;
      for (const p of f.pressed) {
        if (p === 'jump') eng?.jumpOnce();
        else if (p === 'flight') eng?.toggleFlightMode();
        else if (p === 'scan') eng?.triggerScanAction();
        else if (p === 'build' && ctx.viewMode === 'surface') setBuildMode((b) => !b);
        else if (p === 'place' && ctx.buildMode) eng?.tryPlaceStructure();
        else if (p === 'pause') setPhase('paused');
        else if (p === 'atlas') {
          setBuildMode(false);
          setViewMode('atlas');
        } else if (p === 'nextView' || p === 'prevView') {
          const i = VIEWS.indexOf(ctx.viewMode);
          const next = VIEWS[(i + (p === 'nextView' ? 1 : VIEWS.length - 1)) % VIEWS.length];
          if (next !== 'surface') setBuildMode(false);
          setViewMode(next);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      for (const h of prevHeld) engineRef.current?.setActionHeld(h, false);
    };
  }, [padConnected, phase]);

  // A cockpit that reacts (extra item E10): gauges and alarms from the ship's real numbers, shown in space.
  const [cockpitCollapsed, setCockpitCollapsed] = useState(false);
  const cockpitInput: CockpitInput = {
    fuel: rawStats.fuel, maxFuel: stats.maxFuel, hull: rawStats.hull, maxHull: stats.maxHull,
    cargoUsed, cargoCapacity: stats.cargoCapacity,
    radiationPerMin: radiationPerMinute(spaceHaz, Date.now() / 1000, upgrades.atmosShield),
    stormActive: !!stormState(spaceHaz, Date.now() / 1000)?.active,
    hostileNearby: !!encounter && !encounter.over && encounter.hostile,
    powerUsed: shipPowerUsed(daemons, poweredDaemons), powerCap: daemonPowerCap,
  };
  const inSpaceView = viewMode === 'orbit' || viewMode === 'atlas';
  const alarms = inSpaceView ? cockpitAlarms(cockpitInput) : [];
  const alarmsRef = useRef(alarms);
  alarmsRef.current = alarms;
  const alarmSoundRef = useRef({ at: 0, ids: '' });
  useEffect(() => {
    if (phase !== 'playing') return;
    const check = () => {
      const r = shouldSound(alarmsRef.current, alarmSoundRef.current.at, alarmSoundRef.current.ids, Date.now());
      if (r.sound) {
        cosmosAudio.playAlarm();
        alarmSoundRef.current = { at: Date.now(), ids: r.ids };
      } else if (!r.ids) alarmSoundRef.current.ids = '';
    };
    check();
    const id = window.setInterval(check, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Navigation help (extra item I7): a target, its distance and cost, and whether to wait for the window.
  const [navTarget, setNavTarget] = useState<NavTarget | null>(null);
  const navTargetKey = navTarget ? (navTarget.kind === 'planet' ? `planet:${navTarget.planetId}` : `system:${navTarget.systemX}:${navTarget.systemY}`) : null;
  useEffect(() => {
    // Arriving clears the target.
    if (navTarget?.kind === 'system' && navTarget.systemX === systemX && navTarget.systemY === systemY) setNavTarget(null);
    if (navTarget?.kind === 'planet' && viewMode === 'surface' && planet.id === navTarget.planetId) setNavTarget(null);
    if (navTarget?.kind === 'planet' && !planets.some((p) => p.id === navTarget.planetId)) setNavTarget(null);
  }, [navTarget, systemX, systemY, viewMode, planet.id, planets]);
  // Called while rendering the cockpit, after the warp planner exists.
  const navTextFor = () => {
    if (!navTarget) return null;
    if (navTarget.kind === 'planet') {
      const to = planets.find((p) => p.id === navTarget.planetId);
      const from = planets.find((p) => p.id === shipPlanetIdRef.current) ?? planet;
      if (!to) return null;
      const n = planetNav(from, to, sun.massSolar, engineRef.current?.getElapsed() ?? 0, upgrades.warpDrive, descentProfile(to, upgrades.warpDrive).fuel, flightFuelMultRef.current);
      return navLine(navTarget, n, null);
    }
    return navLine(navTarget, null, systemNav({ x: systemX, y: systemY }, navTarget, planWarpRoute(navTarget.systemX, navTarget.systemY), rawStats.fuel));
  };

  // Once playing, fetch the other screens in the background (extra item I9).
  const preloadedRef = useRef(false);
  useEffect(() => {
    if (phase !== 'playing' || preloadedRef.current) return;
    preloadedRef.current = true;
    preloadScreens();
  }, [phase]);

  // One round of ship combat, then rewards or losses when it ends (roadmap item 22).
  const handleCombatAction = useCallback(
    (action: CombatAction) => {
      if (!encounter || encounter.over) return;
      const r = combatRound(encounter, action, {
        hull: rawStats.hull, maxHull: stats.maxHull, fuel: rawStats.fuel, credits: rawStats.credits,
        ship: shipCombatStats(upgrades), rolls: [Math.random(), Math.random(), Math.random()],
      });
      const enc = r.encounter;
      const won = enc.over === 'won';
      if (won && enc.kind === 'pirate') setStations((st) => ({ ...st, pirates: st.pirates + 1 }));
      setRawStats((s) => ({
        ...s,
        hull: Math.max(1, s.hull - r.hullDamage),
        fuel: Number(Math.max(0, s.fuel - r.fuelUsed).toFixed(1)),
        credits: s.credits - r.creditsPaid + (won ? enc.bounty : 0),
      }));
      if (r.hullDamage > 0) cosmosAudio.playMineTick();
      if (won) {
        let free = Math.max(0, stats.cargoCapacity - cargoUsed);
        const got: Partial<ResourceBag> = {};
        for (const [k, v] of Object.entries(enc.loot)) {
          const n = Math.min(free, v ?? 0);
          if (n > 0) got[k as ResourceId] = n;
          free -= n;
        }
        setResources((res) => {
          const next = { ...res };
          for (const [k, v] of Object.entries(got)) next[k as ResourceId] += v ?? 0;
          return next;
        });
        enc.log = [...enc.log, `Salvage: ${Object.entries(got).map(([k, v]) => `${v} ${k}`).join(', ') || 'hold full'}${enc.bounty ? `, ${enc.bounty} credits bounty` : ''}.`];
      }
      if (enc.over === 'lost') {
        const taken = cargoTaken(resources);
        setResources((res) => {
          const next = { ...res };
          for (const [k, v] of Object.entries(taken)) next[k as ResourceId] = Math.max(0, next[k as ResourceId] - (v ?? 0));
          return next;
        });
      }
      if (enc.over) {
        const st = standingAfter(enc, factionHere);
        if (st) {
          setFactions((f) => ({
            ...f,
            standing: { ...f.standing, [st.faction]: Math.max(-100, Math.min(100, Math.round((f.standing[st.faction] + st.delta) * 100) / 100)) },
          }));
        }
        const verb = { won: 'Destroyed', fled: 'Escaped', paid: 'Paid off', lost: 'Lost to', passed: 'Passed inspection by' }[enc.over];
        setCodex((c) => recordEvent(c, `${verb} ${enc.name} in ${system.name}.`, Date.now()));
      }
      setEncounter(enc);
    },
    [encounter, rawStats.hull, rawStats.fuel, rawStats.credits, stats.maxHull, stats.cargoCapacity, cargoUsed, upgrades, resources, factionHere, system.name]
  );

  const daemonCtxRef = useRef({
    speedMult: matrixBonuses.daemonSpeedMult,
    hazard: effectiveHazard(planet, threat),
    planet,
    resources,
    stats,
    cargoUsed,
    unlockedCount: unlockedMatrix.size,
    structureCounts,
    saveCurrentState,
    daemons,
    viewMode,
    telemetry,
    shelterReport,
    weather,
    miningOpsCount: miningOps.length,
    tamedAnimalsCount: tamedAnimals.length,
    uplinkBonus: basePower.uplinkBonus,
    galacticNet,
    climate,
    spectralClass: sun.spectralClass,
    atmosphere: activeAtmosphere,
    miningOps,
    baseRecords,
    placedStructures,
    logistics,
    colonies,
    poweredDaemons,
    spaceHaz,
    encounterOpen: encounter !== null,
    atmosShield: upgrades.atmosShield,
    factionStanding: factionHere ? factions.standing[factionHere] : 0,
    crew,
    squadSpeed: crewPerksStable.squadSpeed,
    daemonPosts,
    nightDrainMult: daemonPassives.nightDrainMult,
  });
  daemonCtxRef.current = {
    speedMult: matrixBonuses.daemonSpeedMult,
    hazard: effectiveHazard(planet, threat),
    planet,
    resources,
    stats,
    cargoUsed,
    unlockedCount: unlockedMatrix.size,
    structureCounts,
    saveCurrentState,
    daemons,
    viewMode,
    telemetry,
    shelterReport,
    weather,
    miningOpsCount: miningOps.length,
    tamedAnimalsCount: tamedAnimals.length,
    uplinkBonus: basePower.uplinkBonus,
    galacticNet,
    climate,
    spectralClass: sun.spectralClass,
    atmosphere: activeAtmosphere,
    miningOps,
    baseRecords,
    placedStructures,
    logistics,
    colonies,
    poweredDaemons,
    spaceHaz,
    encounterOpen: encounter !== null,
    atmosShield: upgrades.atmosShield,
    factionStanding: factionHere ? factions.standing[factionHere] : 0,
    crew,
    squadSpeed: crewPerksStable.squadSpeed,
    daemonPosts,
    nightDrainMult: daemonPassives.nightDrainMult,
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    let tickNum = 0;
    const id = window.setInterval(() => {
      tickNum++;
      const ctx = daemonCtxRef.current;
      const prevDaemons = ctx.daemons;
      const res = stepDaemons(prevDaemons, {
        dt: 0.5,
        speedMult: ctx.speedMult,
        planet: ctx.planet,
        resources: ctx.resources,
        stats: ctx.stats,
        totalCargo: ctx.cargoUsed,
        unlockedCount: ctx.unlockedCount,
        powered: ctx.poweredDaemons,
        posted: ctx.daemonPosts,
        squadSpeed: ctx.squadSpeed,
      });
      // Crew notice daemon level-ups, and squads left without power (roadmap item 21).
      for (let i = 0; i < res.daemons.length; i++) {
        const before = prevDaemons[i];
        const after = res.daemons[i];
        if (before && after.runs !== before.runs && daemonLevel(after.runs) > daemonLevel(before.runs)) {
          noteCrew({ kind: 'daemon_level', detail: `${after.name} (level ${daemonLevel(after.runs)})`, squad: after.squad });
        }
      }
      if (tickNum % 120 === 5) {
        const starved = new Set(res.daemons.filter((d) => d.lastOutput === 'No power').map((d) => d.squad));
        for (const sq of starved) noteCrew({ kind: 'no_power', detail: `${sq} squad`, squad: sq });
      }
      // Space hazards while the ship is in space: radiation, anomaly storms and the odd pirate (roadmap item 22).
      const inSpace = ctx.viewMode === 'orbit' || ctx.viewMode === 'atlas';
      const tSec = Date.now() / 1000;
      const storm = stormState(ctx.spaceHaz, tSec);
      if (inSpace && !ctx.encounterOpen) {
        radiationAccRef.current += (radiationPerMinute(ctx.spaceHaz, tSec, ctx.atmosShield) * 0.5) / 60;
        if (radiationAccRef.current >= 1) {
          const dmg = Math.floor(radiationAccRef.current);
          radiationAccRef.current -= dmg;
          setRawStats((sPrev) => ({ ...sPrev, hull: Math.max(1, sPrev.hull - dmg) }));
        }
        if (storm?.active && !stormWasActiveRef.current) {
          showToast(`Anomaly storm for ${storm.endsIn}s: radiation is much higher, and belt runs and skimming are closed`);
        }
        if (tickNum % 360 === 180 && Math.random() < 0.5) {
          startEncounter(
            rollEncounter({
              systemX: ctx.planet.systemX, systemY: ctx.planet.systemY, hazards: ctx.spaceHaz, faction: factionHereRef.current,
              standing: ctx.factionStanding, roll: Math.random(), roll2: Math.random(), now: Date.now(),
            })
          );
        }
      }
      stormWasActiveRef.current = !!storm?.active;
      if (tickNum % 4 === 2) {
        const line = inSpace ? hazardLine(ctx.spaceHaz, tSec, ctx.atmosShield) : '';
        setHazardText((prev) => (prev === line ? prev : line));
      }
      if (tickNum % 40 === 3 && banterDue(ctx.crew, Date.now())) {
        const nowMs = Date.now();
        setCrew((prev) => (banterDue(prev, nowMs) ? addBanter(prev, nowMs) : prev));
      }
      // Keep the ref current so a second tick before the next render steps from the new state.
      ctx.daemons = res.daemons;
      setDaemons(res.daemons);

      if (Object.keys(res.resourceDeltas).length > 0) {
        setResources((rPrev) => {
          const next = { ...rPrev };
          for (const [k, v] of Object.entries(res.resourceDeltas)) {
            next[k as ResourceId] += v ?? 0;
          }
          return next;
        });
      }
      // Passive outpost & Auto-Drill Rig extraction ticks every ~5 seconds
      const outpostOre =
        tickNum % 10 === 0
          ? (ctx.structureCounts.mining_beacon ?? 0) + (ctx.structureCounts.auto_drill ?? 0) * 4
          : 0;
      const outpostXp = tickNum % 10 === 0 ? (ctx.structureCounts.bio_planter ?? 0) * 2 : 0;
      const outpostHull = tickNum % 10 === 0 ? (ctx.structureCounts.hab_dome ?? 0) * 2 : 0;
      if (outpostOre > 0) {
        const free = Math.max(0, ctx.stats.cargoCapacity - ctx.cargoUsed);
        if (free > 0) {
          setResources((rPrev) => ({
            ...rPrev,
            [ctx.planet.primaryResource]: rPrev[ctx.planet.primaryResource] + Math.min(free, outpostOre),
          }));
        }
      }
      if (res.fuelDelta > 0 || res.hullDelta > 0 || res.xpDelta > 0 || res.creditsDelta > 0 || outpostXp > 0 || outpostHull > 0) {
        setRawStats((sPrev) => ({
          ...sPrev,
          fuel: Math.min(ctx.stats.maxFuel, sPrev.fuel + res.fuelDelta),
          hull: Math.min(ctx.stats.maxHull, sPrev.hull + res.hullDelta + outpostHull),
          researchXp: sPrev.researchXp + res.xpDelta + outpostXp,
          credits: sPrev.credits + res.creditsDelta,
        }));
      }
      // Step off-planet autonomous mining fleet operations (boosted by Subspace Relays & Colony Nexus!)
      if (ctx.miningOpsCount > 0) {
        setMiningOps((ops) => {
          const stepped = stepOffPlanetMiningOps(ops, 0.5, ctx.uplinkBonus * ctx.galacticNet.subspaceBonus, (op) =>
            rigDaemonMult(ctx.daemons, ctx.daemonPosts, op.id)
          );
          return stepped.ops;
        });
      }
      // Haulers empty rigs into a base in their system, and freight routes run between bases (roadmap item 14).
      if (tickNum % 2 === 0 && ctx.baseRecords.length > 0) {
        const haul = haulRigs(ctx.miningOps, ctx.baseRecords, ctx.logistics.storage, ctx.placedStructures, 1);
        const takenIds = Object.keys(haul.taken);
        if (takenIds.length > 0) {
          setMiningOps((ops) =>
            ops.map((o) => (haul.taken[o.id] ? { ...o, buffer: Math.max(0, Number((o.buffer - haul.taken[o.id]).toFixed(2))) } : o))
          );
        }
        const afterHaul = takenIds.length > 0 ? { ...ctx.logistics, storage: haul.storage } : ctx.logistics;
        const afterRoutes = stepRoutes(afterHaul, ctx.galacticNet.edges, ctx.baseRecords, ctx.placedStructures, 1);
        // Skip this tick if the player changed storage since the last render, so a deposit is never lost.
        if (afterRoutes !== ctx.logistics) {
          setLogistics((prev) =>
            prev === ctx.logistics
              ? afterRoutes
              : takenIds.length > 0
              ? { ...prev, storage: creditHaul(prev.storage, haul, ctx.miningOps) }
              : prev
          );
        }
      }
      // Colonies eat, grow, refine and earn every 20 seconds, catching up after time away (roadmap item 19).
      // Odd ticks, so this never shares a tick with the haulers.
      if (tickNum % 40 === 1 && ctx.baseRecords.some((b) => b.hasColonyNexus)) {
        const col = stepColonies(ctx.colonies, ctx.logistics, ctx.baseRecords, ctx.placedStructures, Date.now(), colonyBoosts(ctx.daemons, ctx.daemonPosts));
        setColonies(col.colonies);
        // Apply what the colonists used as a change, so a deposit made meanwhile is kept.
        const used = storageDelta(ctx.logistics.storage, col.logistics.storage);
        if (Object.keys(used).length) setLogistics((prev) => applyStorageDelta(prev, used));
        if (col.researchXp > 0 || col.credits > 0) {
          setRawStats((sPrev) => ({ ...sPrev, researchXp: sPrev.researchXp + col.researchXp, credits: sPrev.credits + col.credits }));
        }
        const nowMs = Date.now();
        for (const ev of col.events) {
          noteCrew({ kind: 'colony_loss', detail: ev.split(':')[0] });
          if ((colonyWarnedRef.current.get(ev) ?? 0) + 10 * 60_000 > nowMs) continue;
          colonyWarnedRef.current.set(ev, nowMs);
          showToast(ev);
        }
      }
      // Step tamed animal companions resource & part production
      if (ctx.tamedAnimalsCount > 0) {
        setTamedAnimals((prev) => stepTamedAnimals(prev, 0.5, ctx.galacticNet.subspaceBonus));
      }
      // Step galactic Star Harvester trace resource drain
      if (ctx.galacticNet.harvesterRatePerSec > 0 && tickNum % 10 === 0) {
        const amt = Math.max(1, Math.round(ctx.galacticNet.harvesterRatePerSec * 5));
        setResources((r) => ({
          ...r,
          helium3: r.helium3 + amt,
          aetherium: r.aetherium + Math.max(1, Math.floor(amt * 0.5)),
          darkmatter: r.darkmatter + (tickNum % 30 === 0 ? 1 : 0),
        }));
      }
      // Planet clock, then weather from the planet, its star and its season (roadmap item 17).
      climateClockRef.current += 0.5;
      const nowClimate = climateAt(ctx.planet, ctx.atmosphere, climateClockRef.current);
      if (tickNum % 4 === 0) setClimate(nowClimate);
      const roll = (((tickNum * 0.6180339887 + (ctx.planet.seed % 9973) * 0.000137) % 1) + 1) % 1;
      setWeather((wPrev) => stepClimateWeather(wPrev, 0.5, ctx.planet, ctx.spectralClass, nowClimate, ctx.hazard, roll));
      // Step full 10-vital Survival + Base Shelter Protection + AEGIS daemon bonuses
      const aegisBonus = prevDaemons.filter((d) => d.squad === 'Aegis' && ctx.poweredDaemons.has(d.id)).length;
      const { viewMode: vm, telemetry: tel, shelterReport: shelter, weather: wx } = ctx;
      setSurvival((sv) => {
        const stepped = stepSurvival(sv, {
          dt: 0.5,
          inSafeZone: vm === 'cabin' || vm === 'orbit' || vm === 'atlas' || tel.inSafeZone || shelter.isEnclosed,
          shelterPct: shelter.protectionPct,
          hasOxygenUnit: shelter.hasOxygenUnit,
          hasMedPod: shelter.hasMedPod,
          // Nights drain the suit's heat faster where the air is thin.
          weather: { ...wx, thermalPenalty: wx.thermalPenalty + nightThermalDrain(nowClimate, ctx.atmosphere) * ctx.nightDrainMult },
          // Threat tier adds to the world's own hazard (danger grows with distance).
          hazardLevel: ctx.hazard,
          shieldRating: ctx.stats.shieldRating,
          daemonBoost: aegisBonus * 0.25,
          sprinting: tel.sprinting,
          flying: tel.locomotionMode === 'fly',
        });
        return {
          ...stepped,
          health: Math.min(stepped.maxHealth, stepped.health + res.healthDelta),
          shield: Math.min(stepped.maxShield, stepped.shield + res.shieldDelta),
          oxygen: Math.min(100, stepped.oxygen + res.oxygenDelta),
          ammo: Math.min(stepped.maxAmmo, stepped.ammo + res.ammoDelta),
        };
      });
      if (res.shouldCheckpoint) ctx.saveCurrentState(true);
    }, 500);
    return () => window.clearInterval(id);
  }, [phase]);

  // Actions
  const handleStart = useCallback(() => {
    cosmosAudio.startAmbient();
    cosmosAudio.playClick();
    (document.activeElement as HTMLElement | null)?.blur?.();
    // Wait for stored world changes so mined nodes don't reappear for a moment.
    const hydration = deltaHydrationRef.current;
    if (hydration) {
      void hydration.finally(() => setPhase('playing'));
    } else {
      setPhase('playing');
    }
  }, []);

  // One set of warp rules for the Atlas estimate, system jumps and base warps.
  const warpDrive = useMemo(
    () => ({ tier: upgrades.warpDrive, efficiency: matrixBonuses.warpEfficiency, range: stats.warpRange }),
    [upgrades.warpDrive, matrixBonuses.warpEfficiency, stats.warpRange]
  );
  const planWarpRoute = useCallback(
    (tx: number, ty: number, targetBaseId?: string): WarpRoute | null => {
      const here = currentBase(baseRecords, { systemX, systemY, sunIndex, planetIndex: safePlanetIndex });
      return planRoute(
        { x: systemX, y: systemY, baseId: here?.id },
        { x: tx, y: ty, baseId: targetBaseId },
        warpDrive,
        baseRecords,
        galacticNet.edges,
        galacticNet.warpFuelDiscount
      );
    },
    [baseRecords, systemX, systemY, sunIndex, safePlanetIndex, warpDrive, galacticNet]
  );

  const handleJumpToSystem = useCallback(
    (tx: number, ty: number, tSun: number) => {
      const route = planWarpRoute(tx, ty);
      if (!route) {
        const dist = distanceBetweenSystems(systemX, systemY, tx, ty);
        showToast(`Out of warp range (${Math.round(dist)}/${Math.round(warpDrive.range)})`);
        return;
      }
      const cost = route.fuel;
      if (rawStats.fuel < cost) {
        showToast(`Need ${cost.toFixed(1)} fuel to jump`);
        return;
      }
      cosmosAudio.playWarp();
      engineRef.current?.triggerWarpEffect();
      // Jumping from a parked ship includes the launch burn; you arrive in orbit of the first planet.
      const launch = shipOnSurfaceRef.current ? scaleFlightFuel(launchFuel(planet, upgrades.warpDrive), flightFuelMultRef.current) : 0;
      shipOnSurfaceRef.current = false;
      shipPlanetIdRef.current = `${tx}:${ty}:${getSunInSystem(tx, ty, tSun).sunIndex}:0`;
      if (launch > 0) setRawStats((s) => ({ ...s, fuel: Math.max(0, Number((s.fuel - launch).toFixed(1))) }));
      const arrivalFaction = territoryOf(tx, ty);
      // Arriving in a new system can draw pirates, or a patrol from a faction that dislikes you (roadmap item 22).
      const arrivalHaz = systemHazards({ systemX: tx, systemY: ty, spectralClass: getSunInSystem(tx, ty, tSun).spectralClass, hasBelt: false, faction: arrivalFaction });
      const arrivalEnc = rollEncounter({
        systemX: tx, systemY: ty, hazards: arrivalHaz, faction: arrivalFaction,
        standing: arrivalFaction ? factions.standing[arrivalFaction] : 0, roll: Math.random(), roll2: Math.random(), now: Date.now(),
      });
      if (arrivalEnc) window.setTimeout(() => startEncounter(arrivalEnc), 1800);
      setCodex((c) =>
        recordEvent(
          c,
          `Jumped to ${getStarSystem(tx, ty).name}${arrivalFaction ? `, ${factionById(arrivalFaction).name} space` : ''}.`,
          Date.now()
        )
      );
      setSystemX(tx);
      setSystemY(ty);
      setSunIndex(tSun);
      setPlanetIndex(0);
      setTerrainOverride(null);
      setAtmosphereOverride(null);
      setFloraOverride(null);
      setBuildMode(false);
      setViewMode('orbit');
      setActiveDrawer(null);
      const key = `${tx}:${ty}`;
      setVisitedSystems((prev) => {
        const next = new Set(prev);
        next.add(key);
        setRawStats((s) => ({
          ...s,
          fuel: Math.max(0, s.fuel - cost),
          systemsVisited: next.size,
        }));
        return next;
      });
      showToast(`Warped to (${tx}, ${ty}) · ${describeRoute(route)}`);
    },
    [planWarpRoute, systemX, systemY, warpDrive.range, rawStats.fuel, showToast, planet, upgrades.warpDrive, factions, startEncounter]
  );

  // Landing sites, plus a hidden site once you've found it from orbit (extra item E5). Bases keep only the home pad.
  const sitesWithHidden = useCallback(
    (p: (typeof planets)[number]) => {
      const hasStructures = placedStructures.some((s) => s.planetId === p.id);
      const list = landingSitesFor(p, { hasStructures });
      const hidden = hiddenSiteFor(p);
      if (hasStructures || !hidden || !orbitalScans.found.includes(p.id)) return list;
      return [...list, siteAtDir(p, hidden.dir, 'hidden', `${hidden.label} (found from orbit)`)];
    },
    [placedStructures, orbitalScans.found]
  );

  const handleLandPlanet = useCallback((idx: number, siteId?: string) => {
    const target = planets[idx];
    if (target && !baseRecords.some((b) => b.planetId === target.id)) {
      const check = landingCheck(target, upgrades.atmosShield);
      if (!check.ok) {
        showToast(landingRefusal(target.name, check));
        return;
      }
    }
    cosmosAudio.playClick();
    setPlanetIndex(idx);
    // A chosen landing site sets the landscape around the pad; the home pad keeps the planet as generated.
    const site = target && siteId ? sitesWithHidden(target).find((s) => s.id === siteId) : undefined;
    // The first landing at a hidden site pays out.
    const hidden = target && site?.id === 'hidden' ? hiddenSiteFor(target) : null;
    if (target && hidden && !orbitalScans.claimed.includes(target.id)) {
      const reward = hiddenReward(hidden, target);
      setOrbitalScans((st) => markClaimed(st, target.id));
      setResources((r) => {
        const next = { ...r };
        for (const [k, v] of Object.entries(reward.loot)) next[k as ResourceId] += v ?? 0;
        return next;
      });
      setRawStats((st) => ({ ...st, credits: st.credits + reward.credits, researchXp: st.researchXp + reward.xp }));
      setCodex((c) => recordEvent(c, `${hidden.label} on ${target.name}: ${reward.text}`, Date.now()));
      window.setTimeout(() => showToast(`${hidden.label}: ${reward.text} +${reward.xp} XP`), 1200);
    }
    setTerrainOverride(target && site && site.dir ? terrainForSite(target.terrain, site) : null);
    setAtmosphereOverride(null);
    setFloraOverride(null);
    setBuildMode(false);
    setViewMode('surface');
    setActiveDrawer(null);
    setRawStats((s) => ({ ...s, planetsLanded: s.planetsLanded + 1 }));
  }, [planets, upgrades.atmosShield, baseRecords, sitesWithHidden, orbitalScans.claimed, showToast]);

  // With ?playtest in the address, the automated browser playtest can read the game
  // state and warp or land without clicking through screens (extra item I10).
  const playtestRef = useRef({ phase, viewMode, planetIndex: safePlanetIndex, system: systemKeyOf(sun), planets: planets.length, jump: handleJumpToSystem, land: handleLandPlanet });
  playtestRef.current = { phase, viewMode, planetIndex: safePlanetIndex, system: systemKeyOf(sun), planets: planets.length, jump: handleJumpToSystem, land: handleLandPlanet };
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('playtest')) return;
    const w = window as typeof window & { __aimPlaytest?: unknown };
    w.__aimPlaytest = {
      state: () => {
        const r = playtestRef.current;
        return { phase: r.phase, viewMode: r.viewMode, planetIndex: r.planetIndex, system: r.system, planets: r.planets, engine: engineRef.current?.playtestSnapshot() ?? null };
      },
      jump: (x: number, y: number, sunIdx = 0) => playtestRef.current.jump(x, y, sunIdx),
      land: (idx: number) => playtestRef.current.land(idx),
    };
    return () => { delete w.__aimPlaytest; };
  }, []);


  // Flight rules on every view change (orbital mechanics v2):
  //  - taking off from a surface burns launch fuel, more on heavy worlds
  //  - arriving on another planet's surface is a Hohmann transfer, cheaper in a window
  //  - extreme worlds need the Atmos Shield tier they call for
  // Every route to the surface (landing, leaving the cabin, a base warp) goes through here.
  useEffect(() => {
    if (shipPlanetIdRef.current === null) shipPlanetIdRef.current = planet.id;
    const wasOnSurface = shipOnSurfaceRef.current;
    const shipPlanet = planets.find((p) => p.id === shipPlanetIdRef.current) ?? planet;

    if (wasOnSurface && (viewMode === 'orbit' || viewMode === 'atlas')) {
      shipOnSurfaceRef.current = false;
      const cost = scaleFlightFuel(launchFuel(shipPlanet, upgrades.warpDrive), flightFuelMultRef.current);
      setRawStats((s) => {
        if (s.fuel >= cost) return { ...s, fuel: Number((s.fuel - cost).toFixed(1)) };
        // Not enough fuel: an emergency burn strains the hull instead of stranding you.
        const shortfall = cost - s.fuel;
        return { ...s, fuel: 0, hull: Math.max(1, Math.round(s.hull - shortfall * 3)) };
      });
      showToast(`Launch burn from ${shipPlanet.name}: ${cost} fuel`);
      return;
    }

    if (viewMode !== 'surface') return;
    if (wasOnSurface && shipPlanet.id === planet.id) return;

    // A planet where you already built a base stays reachable.
    if (!baseRecords.some((b) => b.planetId === planet.id)) {
      const check = landingCheck(planet, upgrades.atmosShield);
      if (!check.ok) {
        setViewMode('orbit');
        showToast(landingRefusal(planet.name, check));
        return;
      }
    }
    // Descent from orbit (flight model), plus a Hohmann transfer if the ship was at another planet.
    const descent = descentProfile(planet, upgrades.warpDrive);
    const quote =
      shipPlanet.id !== planet.id
        ? quoteTransfer(shipPlanet, planet, sun.massSolar, engineRef.current?.getElapsed() ?? 0, upgrades.warpDrive)
        : null;
    const total = scaleFlightFuel(descent.fuel + (quote?.fuel ?? 0), flightFuelMultRef.current);
    if (rawStats.fuel < total) {
      setViewMode('orbit');
      showToast(`Landing on ${planet.name} needs ${total} fuel`);
      return;
    }
    setRawStats((s) => ({
      ...s,
      fuel: Number(Math.max(0, s.fuel - total).toFixed(1)),
      moonLandings: (s.moonLandings ?? 0) + (planet.worldType === 'moon' ? 1 : 0),
    }));
    showToast(
      quote
        ? `Transfer and landing on ${planet.name}: ${total} fuel${quote.inWindow ? ' (in window)' : ` (window in ${quote.secondsToWindow}s)`}`
        : `Descent to ${planet.name}: ${total} fuel, ${descent.peakG} G peak${descent.heating >= 0.3 ? `, hull heating ${Math.round(descent.heating * 100)}%` : ''}`
    );
    shipPlanetIdRef.current = planet.id;
    shipOnSurfaceRef.current = true;
    setCodex((c) => recordLanding(c, planet, Date.now()));
    // Only view and planet changes should run this; fuel and upgrades are read as they are now.
  }, [viewMode, planet]);

  // Gas giants: skim the upper atmosphere for helium-3 instead of landing.
  const skimPassRef = useRef(0);
  const handleSkim = useCallback(
    (idx: number) => {
      const p = planets[idx];
      if (!p || p.worldType !== 'gas_giant') return;
      if (rawStats.fuel < SKIM_FUEL) {
        showToast(`Skimming needs ${SKIM_FUEL} fuel`);
        return;
      }
      const st = stormState(spaceHaz, Date.now() / 1000);
      if (st?.active) {
        showToast(`An anomaly storm is passing. Skimming reopens in ${st.endsIn}s.`);
        return;
      }
      const free = Math.max(0, stats.cargoCapacity - cargoUsed);
      if (free <= 0) {
        showToast('Cargo hold is full');
        return;
      }
      const y = skimYield(p, upgrades.atmosShield, skimPassRef.current++);
      const gained = Math.min(free, y.helium3);
      cosmosAudio.playCraft();
      setRawStats((s) => ({
        ...s,
        fuel: Number(Math.max(0, s.fuel - SKIM_FUEL).toFixed(1)),
        hull: Math.max(1, s.hull - y.hullDamage),
        gasGiantsSkimmed: (s.gasGiantsSkimmed ?? 0) + 1,
      }));
      setResources((r) => ({ ...r, helium3: r.helium3 + gained }));
      setCodex((c) => recordSkim(c, p, Date.now()));
      showToast(`Skimmed ${p.name}: +${gained} helium-3${y.hullDamage > 0 ? `, hull -${y.hullDamage}` : ''}`);
    },
    [planets, rawStats.fuel, stats.cargoCapacity, cargoUsed, upgrades.atmosShield, spaceHaz, showToast]
  );

  // Asteroid belts: prospect from orbit once a minute.
  const belt = useMemo(() => beltFor(sun, planets), [sun, planets]);
  const beltPassRef = useRef(0);
  const lastProspectAtRef = useRef(0);
  const handleProspectBelt = useCallback(() => {
    if (!belt) return;
    const now = Date.now();
    const waitSec = Math.ceil(BELT_COOLDOWN_SEC - (now - lastProspectAtRef.current) / 1000);
    if (waitSec > 0) {
      showToast(`Belt drones are still out. Try again in ${waitSec}s.`);
      return;
    }
    if (rawStats.fuel < BELT_FUEL) {
      showToast(`Prospecting needs ${BELT_FUEL} fuel`);
      return;
    }
    const st = stormState(spaceHaz, now / 1000);
    if (st?.active) {
      showToast(`An anomaly storm is passing. Belt runs reopen in ${st.endsIn}s.`);
      return;
    }
    let free = Math.max(0, stats.cargoCapacity - cargoUsed);
    if (free <= 0) {
      showToast('Cargo hold is full');
      return;
    }
    lastProspectAtRef.current = now;
    const ore = prospectBelt(belt, beltPassRef.current++, sun.seed);
    const taken: Partial<ResourceBag> = {};
    for (const [k, v] of Object.entries(ore)) {
      const amt = Math.min(free, v ?? 0);
      if (amt > 0) taken[k as ResourceId] = amt;
      free -= amt;
    }
    cosmosAudio.playCraft();
    const strike = beltStrike(spaceHaz, Math.random(), Math.random());
    setRawStats((s) => ({
      ...s,
      fuel: Number(Math.max(0, s.fuel - BELT_FUEL).toFixed(1)),
      beltRuns: (s.beltRuns ?? 0) + 1,
      hull: Math.max(1, s.hull - strike),
    }));
    if (strike > 0) window.setTimeout(() => showToast(`A rock clipped the hull during the belt run: hull -${strike}`), 1500);
    setResources((r) => {
      const next = { ...r };
      for (const [k, v] of Object.entries(taken)) next[k as ResourceId] += v ?? 0;
      return next;
    });
    setCodex((c) => recordBelt(c, systemKeyOf(sun), belt.label, now));
    showToast(`Prospected ${belt.label}: ${Object.entries(taken).map(([k, v]) => `+${v} ${k}`).join(', ') || 'nothing'}`);
  }, [belt, rawStats.fuel, stats.cargoCapacity, cargoUsed, sun, spaceHaz, showToast]);

  /** Fuel label for landing on a planet in this system, for the Atlas. */
  const transferLabelFor = useCallback(
    (idx: number): string | null => {
      const target = planets[idx];
      const from = planets.find((p) => p.id === shipPlanetIdRef.current);
      if (!target || !from || from.id === target.id) return null;
      const q = quoteTransfer(from, target, sun.massSolar, engineRef.current?.getElapsed() ?? 0, upgrades.warpDrive);
      const fuel = scaleFlightFuel(q.fuel + landingFuel(target, upgrades.warpDrive), flightFuelMultRef.current);
      return q.inWindow ? `${fuel} fuel, window` : `${fuel} fuel`;
    },
    [planets, sun.massSolar, upgrades.warpDrive, blueprintFx.flightFuelMult]
  );

  const handleUpgrade = useCallback(
    (id: UpgradeId) => {
      const spec = UPGRADE_SPECS.find((s) => s.id === id);
      if (!spec) return;
      const lvl = upgrades[id] ?? 0;
      if (!canAffordUpgrade(spec, lvl, resources)) return;
      const cost = spec.costsByLevel[lvl];
      cosmosAudio.playCraft();
      setResources((prev) => {
        const next = { ...prev };
        Object.entries(cost).forEach(([k, v]) => {
          next[k as ResourceId] -= v ?? 0;
        });
        return next;
      });
      setUpgrades((prev) => ({ ...prev, [id]: lvl + 1 }));
      showToast(`${spec.name} upgraded to Tier ${lvl + 1}`);
    },
    [upgrades, resources, showToast]
  );

  const handleUnlockMatrixCell = useCallback(
    (row: number, col: number) => {
      if (getCellStatus(row, col, unlockedMatrix, stats, resources) !== 'available') return;
      const cell = getMatrixCell(row, col);
      cosmosAudio.playCraft();
      if (cell.xpCost > 0) setRawStats((s) => ({ ...s, researchXp: Math.max(0, s.researchXp - cell.xpCost) }));
      setResources((prev) => {
        const next = { ...prev };
        Object.entries(cell.cost).forEach(([k, v]) => {
          next[k as ResourceId] -= v ?? 0;
        });
        return next;
      });
      setUnlockedMatrix((prev) => new Set(prev).add(cellId(row, col)));
      if (cell.bonusType === 'credits') {
        setRawStats((s) => ({ ...s, credits: s.credits + cell.bonusValue }));
      }
      const ks = keystoneAt(row, col);
      showToast(ks ? `Keystone ${cell.name}: ${ks.label}` : `Unlocked ${cell.name}`);
    },
    [unlockedMatrix, stats, resources, showToast]
  );

  const handleApplyFloraPreset = useCallback(
    (raw: FloraAnalysis) => {
      // Clamp again on the client so a bad answer can never push the generators out of range.
      const checked = validateFlora(raw, sanitizeFloraContext({ biome: planet.terrain.biome, planetName: planet.name }));
      if (!checked) {
        showToast('FLORA preset could not be read');
        return;
      }
      const analysis = checked as unknown as FloraAnalysis;
      cosmosAudio.playCraft();
      setTerrainOverride((prev) => ({ ...(prev ?? planet.terrain), ...analysis.suggestedTerrain }));
      setAtmosphereOverride((prev) => ({ ...(prev ?? planet.atmosphere), ...analysis.suggestedAtmosphere }));
      setFloraOverride((prev) => ({ ...(prev ?? planet.flora), ...analysis.suggestedFlora }));
      setViewMode('surface');
      setActiveDrawer(null);
      showToast(`Applied FLORA preset: ${analysis.speciesName}`);
    },
    [planet, showToast]
  );

  const handleClaimGoal = useCallback(
    (goal: MissionGoal) => {
      if (claimedGoals.has(goal.id) || goal.current < goal.target) return;
      cosmosAudio.playCraft();
      setClaimedGoals((prev) => new Set(prev).add(goal.id));
      setRawStats((s) => ({
        ...s,
        credits: s.credits + goal.rewardCredits,
        researchXp: s.researchXp + goal.rewardXp,
      }));
      if (goal.rewardResources) {
        setResources((prev) => {
          const next = { ...prev };
          Object.entries(goal.rewardResources!).forEach(([k, v]) => {
            next[k as ResourceId] += v ?? 0;
          });
          return next;
        });
      }
      showToast(`Goal complete · +${goal.rewardCredits} credits · +${goal.rewardXp} XP`);
    },
    [claimedGoals, showToast]
  );

  const marketCtx = useMemo(() => ({ systemX, systemY, sunIndex, planets }), [systemX, systemY, sunIndex, planets]);
  const factionStandingHere = factionHere ? factions.standing[factionHere] : 0;
  const marketTerms = useCallback(
    (id: ResourceId) => tradeTerms(factionHere, factionStandingHere, id),
    [factionHere, factionStandingHere]
  );

  /** Standing and contract progress from a sale in a faction's space. */
  const creditFactionSale = useCallback(
    (sold: Partial<Record<ResourceId, number>>) => {
      if (!factionHere) return;
      const spec = factionById(factionHere);
      let next = factions;
      let bonus = 0;
      for (const [id, n] of Object.entries(sold) as [ResourceId, number][]) {
        if (!n) continue;
        next = applyStanding(next, factionHere, spec.wants.includes(id) ? 'sellWanted' : 'sell', n);
        const prog = progressContract(next, factionHere, id, n);
        next = prog.state;
        if (prog.completed) {
          bonus += prog.completed.reward;
          showToast(`${spec.name} contract done: +${prog.completed.reward} cr and +10 standing`);
        }
      }
      setFactions(next);
      if (bonus > 0) setRawStats((s) => ({ ...s, credits: s.credits + bonus }));
    },
    [factionHere, factions, showToast]
  );

  const handleMarketSell = useCallback(
    (id: ResourceId, units: number) => {
      const res = marketSell(marketCtx, marketState, id, units, resources[id] ?? 0, Date.now(), marketTerms);
      if (!res.ok) {
        if (res.reason === 'refused' && factionHere) showToast(`The ${factionById(factionHere).name} refuse to trade with you`);
        return;
      }
      creditFactionSale({ [id]: res.units });
      setMarketState(res.state);
      setResources((r) => ({ ...r, [id]: Math.max(0, (r[id] ?? 0) - res.units) }));
      setRawStats((s) => ({ ...s, credits: s.credits + res.credits, unitsSold: (s.unitsSold ?? 0) + res.units }));
      cosmosAudio.playPickup();
      showToast(`Sold ${res.units} ${RESOURCES.find((r) => r.id === id)?.name ?? id} for ${res.credits} cr`);
    },
    [marketCtx, marketState, resources, marketTerms, factionHere, creditFactionSale, showToast]
  );

  const handleMarketBuy = useCallback(
    (id: ResourceId, units: number) => {
      const free = Math.max(0, stats.cargoCapacity - cargoUsed);
      const res = marketBuy(marketCtx, marketState, id, units, rawStats.credits, free, Date.now(), marketTerms);
      if (!res.ok) {
        showToast(
          res.reason === 'refused' && factionHere
            ? `The ${factionById(factionHere).name} refuse to trade with you`
            : res.reason === 'no-cargo-space'
            ? 'Cargo hold is full'
            : 'Not enough credits'
        );
        return;
      }
      setMarketState(res.state);
      setResources((r) => ({ ...r, [id]: (r[id] ?? 0) + res.units }));
      setRawStats((s) => ({ ...s, credits: s.credits - res.credits }));
      cosmosAudio.playClick();
      showToast(`Bought ${res.units} ${RESOURCES.find((r) => r.id === id)?.name ?? id} for ${res.credits} cr`);
    },
    [marketCtx, marketState, rawStats.credits, stats.cargoCapacity, cargoUsed, marketTerms, factionHere, showToast]
  );

  const handleMarketSellAll = useCallback(() => {
    const res = marketSellAll(marketCtx, marketState, resources, Date.now(), marketTerms);
    const units = Object.values(res.sold).reduce((a, v) => a + (v ?? 0), 0);
    if (units === 0) {
      if (factionHere && marketTerms('ferrite').refused) showToast(`The ${factionById(factionHere).name} refuse to trade with you`);
      return;
    }
    creditFactionSale(res.sold);
    setMarketState(res.state);
    setResources((r) => {
      const next = { ...r };
      for (const [id, n] of Object.entries(res.sold) as [ResourceId, number][]) next[id] = Math.max(0, (next[id] ?? 0) - n);
      return next;
    });
    setRawStats((s) => ({ ...s, credits: s.credits + res.credits, unitsSold: (s.unitsSold ?? 0) + units }));
    cosmosAudio.playPickup();
    showToast(`Sold ${units} units of cargo for ${res.credits} cr`);
  }, [marketCtx, marketState, resources, marketTerms, factionHere, creditFactionSale, showToast]);

  // Lights follow the planet's day, and the ambient sound follows its air and weather.
  useEffect(() => {
    if (viewMode === 'surface' && climate) engineRef.current?.setDaylight(climate.daylight);
    else engineRef.current?.setDaylight(1);
  }, [viewMode, climate?.daylight]);
  useEffect(() => {
    cosmosAudio.setSoundscape(soundscapeFor(activeAtmosphere, planet.biome, weather.kind, climate?.isNight ?? false));
  }, [activeAtmosphere, planet.biome, weather.kind, climate?.isNight]);
  // Warn once per spell when a storm is forecast.
  useEffect(() => {
    if (viewMode !== 'surface') return;
    const warning = forecastWarning(weather);
    // Outside the warning window, clear the mark so the next spell gets its own warning.
    if (!warning) {
      warnedSpellRef.current = null;
      return;
    }
    const spell = `${weather.kind}:${weather.next}`;
    if (warnedSpellRef.current !== spell) {
      warnedSpellRef.current = spell;
      showToast(warning);
    }
  }, [weather, viewMode, showToast]);
  useEffect(() => {
    climateClockRef.current = 0;
    setClimate(null);
  }, [planet.id]);

  const handleGoalAction = useCallback(
    (action: GoalActionType) => {
      cosmosAudio.playClick();
      if (action === 'open_surface') {
        setViewMode('surface');
        setActiveDrawer(null);
      } else if (action === 'open_cabin') {
        cosmosAudio.playAirlock();
        setViewMode('cabin');
        setActiveDrawer(null);
      } else if (action === 'open_atlas') {
        setViewMode('atlas');
        setActiveDrawer(null);
      } else if (action === 'open_terrain_designer') {
        setActiveDrawer('terrainDesigner');
      } else if (action === 'open_upgrades') {
        setActiveDrawer('upgrades');
      } else if (action === 'open_matrix') {
        setActiveDrawer('matrix');
      } else if (action === 'open_agents') {
        setActiveDrawer('agents');
      } else if (action === 'enter_build_mode') {
        setViewMode('surface');
        setBuildMode(true);
        setActiveDrawer(null);
      } else if (action === 'open_market') {
        setActiveDrawer('market');
      } else if (action === 'toggle_flight') {
        setViewMode('surface');
        setActiveDrawer(null);
        window.setTimeout(() => engineRef.current?.setLocomotionMode('fly'), 60);
      }
    },
    []
  );

  const handleReset = useCallback(() => {
    clearSave();
    void deltaPersisterRef.current?.reset();
    const def = createDefaultSave();
    setSystemX(def.systemX);
    setSystemY(def.systemY);
    setSunIndex(def.sunIndex);
    setPlanetIndex(def.planetIndex);
    setResources(def.resources);
    setRawStats(def.stats);
    setUpgrades(def.upgrades);
    setUnlockedMatrix(new Set());
    setVisitedSystems(new Set(def.visitedSystems));
    setScannedPlanets(new Set());
    setDaemons(createInitialDaemons());
    setDaemonOps(createDaemonOps());
    setCrew(createCrew());
    setNames(createNames());
    setStations(createStations());
    setSiteState(createSpaceSites());
    setOrbitalScans(createOrbitalScans());
    setShipBlueprint(def.shipBlueprint);
    setPlacedStructures([]);
    setClaimedGoals(new Set());
    setBuildMode(false);
    setVisitedCabin(false);
    setUsedFlight(false);
    setTerrainOverride(null);
    setAtmosphereOverride(null);
    setFloraOverride(null);
    setSurvival(createInitialSurvival());
    setCrafted(createInitialCraftedInventory());
    setWeather(createInitialWeather());
    setWeapon(createInitialWeapon());
    setMiningOps([]);
    setWorldDeltas(createEmptyDeltaStore(GENERATOR_VERSION));
    setTargetCreature(null);
    setActiveDrawer(null);
    setViewMode('orbit');
    setPhase('playing');
    showToast('Expedition reset');
  }, [showToast]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (phase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStart();
        }
        return;
      }
      if (e.code === 'Escape') {
        if (activeDrawer) {
          setActiveDrawer(null);
        } else if (buildMode) {
          setBuildMode(false);
        } else {
          setPhase((p) => (p === 'paused' ? 'playing' : 'paused'));
        }
        return;
      }
      if (e.code === 'KeyP') {
        setPhase((p) => (p === 'paused' ? 'playing' : 'paused'));
      } else if (e.code === 'KeyM') {
        setMuted(cosmosAudio.toggleMute());
      } else if (e.code === 'KeyH') {
        setDockHidden((d) => !d);
      } else if (e.code === 'KeyG' && !buildMode) {
        setSticksVisible((v) => !v);
      } else if (phase === 'playing') {
        if (e.code === 'Digit1') { setBuildMode(false); setViewMode('atlas'); }
        else if (e.code === 'Digit2') { setBuildMode(false); setViewMode('orbit'); }
        else if (e.code === 'Digit3') setViewMode('surface');
        else if (e.code === 'Digit4') { setBuildMode(false); setViewMode('cabin'); }
        else if (e.code === 'KeyB' && viewMode === 'surface') setBuildMode((b) => !b);
        else if (e.code === 'KeyT' && !targetCreature) setActiveDrawer((d) => (d === 'terrainDesigner' ? null : 'terrainDesigner'));
        else if (e.code === 'Tab') {
          e.preventDefault();
          setActiveDrawer((d) => (d === 'computer' ? null : 'computer'));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeDrawer, buildMode, viewMode, targetCreature, handleStart]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#05080f]">
      {/* Isolated WebGL Three.js Canvas Mount */}
      <div
        ref={canvasMountRef}
        data-testid="cosmos-canvas"
        className="fixed inset-0 w-full h-full"
      />

      {/* Title Screen overlay */}
      {phase === 'title' && <TitleScreen onStart={handleStart} />}

      {/* Infinite-scale 1px = 1 star system Atlas canvas */}
      {phase !== 'title' && viewMode === 'atlas' && (
        <AtlasView
          systemX={systemX}
          systemY={systemY}
          sunIndex={sunIndex}
          planets={planets}
          planetIndex={safePlanetIndex}
          fuel={stats.fuel}
          warpRange={stats.warpRange}
          warpEfficiency={matrixBonuses.warpEfficiency}
          onJumpToSystem={handleJumpToSystem}
          planRouteTo={(x, y) => planWarpRoute(x, y)}
          transferLabelFor={transferLabelFor}
          onSkim={handleSkim}
          belt={belt ? { label: belt.label, fuel: BELT_FUEL, onProspect: handleProspectBelt } : null}
          landingSitesFor={(idx) => {
            const p = planets[idx];
            return p
              ? sitesWithHidden(p).map((site) => ({
                  ...site,
                  label: siteName(names, p.id, site.id, site.label),
                }))
              : [];
          }}
          canName={(idx) => !!planets[idx] && !!codex.worlds[planets[idx].id]}
          targetKey={navTargetKey}
          onTargetPlanet={(idx) => {
            const p = planets[idx];
            if (p) setNavTarget(navTargetKey === `planet:${p.id}` ? null : { kind: 'planet', planetId: p.id, name: p.name });
          }}
          onTargetSystem={(x, y, sunIdx, name) =>
            setNavTarget(navTargetKey === `system:${x}:${y}` ? null : { kind: 'system', systemX: x, systemY: y, sunIndex: sunIdx, name })
          }
          onOrbitalScan={(idx) => {
            setScanIdx(idx);
            setSweep(null);
          }}
          onRenamePlanet={(idx, n) => planets[idx] && handleRename('planets', planets[idx].id, n, planets[idx].name)}
          onRenameSite={(idx, siteId, n) => {
            const p = planets[idx];
            if (p) handleRename('sites', siteKey(p.id, siteId), n, `a landing site on ${p.name}`);
          }}
          onSelectSun={(idx) => {
            cosmosAudio.playClick();
            setSunIndex(idx);
            setPlanetIndex(0);
            setTerrainOverride(null);
            setAtmosphereOverride(null);
            setFloraOverride(null);
          }}
          onSelectPlanet={(idx) => {
            cosmosAudio.playClick();
            setPlanetIndex(idx);
          }}
          onEnterOrbit={() => setViewMode('orbit')}
          onLandPlanet={handleLandPlanet}
          worldDeltas={worldDeltas}
        />
      )}

      {/* Dual Thumbstick & Full-Range Bobble Controls */}
      {phase === 'playing' && sticksVisible && !activeDrawer && (
        <DualThumbstickControls
          viewMode={viewMode}
          locomotionMode={telemetry.locomotionMode}
          buildMode={buildMode}
          energy={telemetry.energy}
          ammo={survival.ammo}
          prompt={telemetry.prompt}
          targetCreature={targetCreature}
          targetNode={targetNode}
          tameProgress={telemetry.tameProgress ?? 0}
          onMoveStick={(x, y) => engineRef.current?.setMoveVector(x, y)}
          onLookStick={(x, y) => engineRef.current?.setLookVector(x, y)}
          onActionHeld={(action, held) => engineRef.current?.setActionHeld(action, held)}
          onJump={() => engineRef.current?.jumpOnce()}
          onFire={() => engineRef.current?.fireWeaponOnce()}
          onToggleFlight={() => engineRef.current?.toggleFlightMode()}
          onScan={() => engineRef.current?.triggerScanAction()}
          onToggleBuild={() => setBuildMode((b) => !b)}
          onPlaceBuild={() => engineRef.current?.tryPlaceStructure()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onTakeCreature={() => engineRef.current?.triggerTakeCreature()}
          onOpenPc={() => setActiveDrawer('computer')}
        />
      )}

      {/* Playing HUD Shell */}
      {phase !== 'title' && (
        <HudShell
          system={system}
          sun={sun}
          planet={planet}
          viewMode={viewMode}
          activeDrawer={activeDrawer}
          dockHidden={dockHidden}
          sticksVisible={sticksVisible}
          muted={muted}
          stats={stats}
          resources={resources}
          cargoUsed={cargoUsed}
          unlockedCount={unlockedMatrix.size}
          targetNode={targetNode}
          targetCreature={targetCreature}
          survival={survival}
          weather={weather}
          climateLine={
            (viewMode === 'orbit' || viewMode === 'atlas') && hazardText
              ? hazardText
              : climate
              ? `${climate.locked ? 'Endless day' : `${localClock(climate)} ${climate.isNight ? 'night' : 'day'}`} · ${climate.season} · ${climate.tempOffsetC >= 0 ? '+' : ''}${climate.tempOffsetC}°C`
              : undefined
          }
          forecast={forecastWarning(weather) ?? undefined}
          shelter={shelterReport}
          isRenewablePlanet={renewableTraits.isRenewable}
          weaponAttackLevel={weaponStats.attackLevel}
          nearbyHostiles={telemetry.nearbyHostiles}
          locomotionMode={telemetry.locomotionMode}
          altitude={telemetry.altitude}
          roomName={telemetry.roomName}
          prompt={telemetry.prompt}
          buildMode={buildMode}
          selectedStructureKind={selectedStructureKind}
          lockedStructures={Array.from(GATED_STRUCTURES).filter((k) => !structureAllowed(k, content))}
          buildValid={telemetry.buildValid}
          buildReason={telemetry.buildReason}
          buildSnapped={telemetry.buildSnapped}
          buildElevation={telemetry.buildElevation}
          buildStoryLevel={telemetry.buildStoryLevel}
          buildRotationDeg={telemetry.buildRotationDeg}
          autoSnapEnabled={telemetry.autoSnapEnabled}
          autoLevelEnabled={telemetry.autoLevelEnabled}
          buildSuggestions={buildSuggestions}
          nextGoal={nextGoal}
          toast={toast}
          onChangeView={(v) => {
            if (v === 'cabin' && viewMode !== 'cabin') cosmosAudio.playAirlock();
            else cosmosAudio.playClick();
            if (v !== 'surface') {
              setBuildMode(false);
              setTargetNode(null);
            }
            setViewMode(v);
          }}
          onToggleDrawer={(d) => {
            cosmosAudio.playClick();
            setActiveDrawer((prev) => (prev === d ? null : d));
          }}
          onToggleDock={() => setDockHidden((h) => !h)}
          onToggleSticks={() => setSticksVisible((s) => !s)}
          onToggleBuildMode={() => setBuildMode((b) => !b)}
          onSelectStructure={(k) => setSelectedStructureKind(k)}
          onRotateBuild={() => engineRef.current?.rotateBuildGhost()}
          onAdjustElevation={(delta) => engineRef.current?.adjustBuildElevation(delta)}
          onResetElevation={() => engineRef.current?.resetBuildElevation()}
          onToggleAutoSnap={() => engineRef.current?.toggleAutoSnap()}
          onToggleAutoLevel={() => engineRef.current?.toggleAutoLevel()}
          onAutoPlaceNext={(preferredKind) => {
            const placed = engineRef.current?.triggerAutoPlaceNext(preferredKind);
            if (!placed) showToast('No affordable open socket nearby');
            else showToast(`Auto-locked: ${placed}`);
          }}
          elevationStep={ELEVATION_STEP}
          tameProgress={telemetry.tameProgress}
          tameTargetName={telemetry.tameTargetName}
          tameTargetDuration={telemetry.tameTargetDuration}
          tameLaserActive={telemetry.tameLaserActive}
          tameLaserTargetName={telemetry.tameLaserTargetName}
          tameLaserDistM={telemetry.tameLaserDistM}
          minimapData={telemetry.minimapData}
          noiseDb={telemetry.noiseDb}
          acousticLabel={telemetry.acousticLabel}
          acousticMultiplier={telemetry.acousticMultiplier}
          zoneLabel={telemetry.zoneLabel}
          slopeDeg={telemetry.slopeDeg}
          scalable={telemetry.scalable}
          inDeepWater={telemetry.inDeepWater}
          traversabilityLabel={telemetry.traversabilityLabel}
          nearestHabitatName={telemetry.nearestHabitatName}
          nearestHabitatDist={telemetry.nearestHabitatDist}
          nearestHabitatKind={telemetry.nearestHabitatKind}
          activeGuideHabitatName={telemetry.activeGuideHabitatName}
          scannerPulseActive={telemetry.scannerPulseActive}
          chunkKey={telemetry.chunkKey}
          causalBiomeLabel={telemetry.causalBiomeLabel}
          moisturePct={telemetry.moisturePct}
          rainShadowPct={telemetry.rainShadowPct}
          isRiver={telemetry.isRiver}
          isLake={telemetry.isLake}
          deltaCount={countSectorDeltas(worldDeltas, planet.id)}
          generatorVersion={GENERATOR_VERSION}
          onInteract={() => engineRef.current?.triggerInteract()}
          onToggleMute={() => setMuted(cosmosAudio.toggleMute())}
          onPause={() => setPhase('paused')}
          onSave={() => saveCurrentState(false)}
          onScan={() => engineRef.current?.triggerScanAction()}
        />
      )}

      {/* Active Drawers / Modals */}
      {phase === 'playing' && activeDrawer === 'computer' && (
        <PersonalComputerModal
          system={system}
          sun={sun}
          planets={planets}
          planetIndex={safePlanetIndex}
          stats={stats}
          upgradesLevel={upgradeLevelsTotal}
          unlockedMatrixCount={unlockedMatrix.size}
          placedStructuresCount={placedStructures.length}
          activeDaemonsCount={activeDaemonsCount}
          warpEfficiency={matrixBonuses.warpEfficiency}
          warpDriveLevel={upgrades.warpDrive}
          goals={goals}
          claimedGoals={claimedGoals}
          onClaimGoal={handleClaimGoal}
          onGoalAction={handleGoalAction}
          onJumpToSystem={handleJumpToSystem}
          onLandPlanet={handleLandPlanet}
          onChangeView={setViewMode}
          onOpenDrawer={(d) => setActiveDrawer(d)}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'terrainDesigner' && (
        <TerrainDesignerModal
          planetName={planet.name}
          terrain={activeTerrain}
          atmosphere={activeAtmosphere}
          flora={activeFlora}
          onChangeTerrain={(t) => setTerrainOverride(t)}
          onChangeAtmosphere={(a) => setAtmosphereOverride(a)}
          onChangeFlora={(f) => setFloraOverride(f)}
          onInspectSurface={() => {
            setViewMode('surface');
            setActiveDrawer(null);
          }}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'survival' && (
        <SurvivalCraftingModal
          survival={survival}
          crafted={crafted}
          resources={resources}
          inSafeZone={viewMode === 'cabin' || viewMode === 'orbit' || telemetry.inSafeZone || shelterReport.isEnclosed}
          planetHazard={activeAtmosphere.hazardLevel}
          weather={weather}
          shelter={shelterReport}
          causalEcology={(() => {
            const pDir = telemetry.playerDir ?? [0, 1, 0];
            const cc = worldDirToChunk({ x: pDir[0], y: pDir[1], z: pDir[2] });
            const chunk = deriveLocalChunk(planet, cc.cx, cc.cy, cc.lx, cc.ly, sun.temperatureK);
            return {
              chunkKey: telemetry.chunkKey ?? chunk.chunkKey,
              causalBiomeLabel: telemetry.causalBiomeLabel ?? chunk.causalBiomeLabel,
              biomeReason: telemetry.biomeReason ?? chunk.biomeReason,
              moisturePct: telemetry.moisturePct ?? Math.round(chunk.moisture * 100),
              rainShadowPct: telemetry.rainShadowPct ?? Math.round(chunk.rainShadow * 100),
              isRiver: telemetry.isRiver ?? chunk.isRiver,
              isLake: telemetry.isLake ?? chunk.isLake,
              floraLabel: telemetry.floraLabel ?? chunk.flora.label,
              floraStyle: telemetry.floraStyle ?? chunk.flora.style,
              floraReason: telemetry.floraReason ?? chunk.flora.reason,
              floraArmored: telemetry.floraArmored ?? chunk.flora.armored,
              floraCrystalline: telemetry.floraCrystalline ?? chunk.flora.crystalline,
              calorieDensity: telemetry.calorieDensity ?? chunk.flora.calorieDensity,
              faunaSummary: telemetry.faunaSummary ?? chunk.fauna.summary,
              habitatTags: telemetry.habitatTags ?? chunk.habitatTags,
              deltaCount: countSectorDeltas(worldDeltas, planet.id),
              generatorVersion: GENERATOR_VERSION,
            };
          })()}
          onRest={() => {
            cosmosAudio.playPickup();
            setSurvival((sv) => restAtShelter(sv, shelterReport.hasMedPod || viewMode === 'cabin'));
            showToast('Rested & recovered inside shelter');
          }}
          onCraft={(recipe: CraftingRecipe) => {
            if (!recipeAllowed(recipe.id, content)) {
              const ks = keystoneFor({ kind: 'recipe', recipe: recipe.id });
              showToast(`Research ${ks?.name ?? 'its keystone'} in the matrix to craft ${recipe.name}`);
              return;
            }
            if (!canCraftRecipe(recipe, resources, crafted)) return;
            cosmosAudio.playCraft();
            setResources((prev) => {
              const next = { ...prev };
              Object.entries(recipe.cost).forEach(([k, v]) => { next[k as ResourceId] -= v ?? 0; });
              return next;
            });
            setCrafted((prev) => {
              const next = { ...prev };
              Object.entries(recipe.craftedCost ?? {}).forEach(([k, v]) => {
                next[k as CraftedItemId] = Math.max(0, (next[k as CraftedItemId] ?? 0) - (v ?? 0));
              });
              next[recipe.id] = (next[recipe.id] ?? 0) + 1;
              return next;
            });
            showToast(`Crafted ${recipe.name}`);
          }}
          onUseItem={(id: CraftedItemId) => {
            if ((crafted[id] ?? 0) <= 0) return;
            const res = applyCraftedItem(id, survival);
            cosmosAudio.playPickup();
            setCrafted((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] ?? 0) - 1) }));
            setSurvival(res.survival);
            if (res.hullDelta > 0 || res.fuelDelta > 0) {
              setRawStats((s) => ({
                ...s,
                hull: Math.min(stats.maxHull, s.hull + res.hullDelta),
                fuel: Math.min(stats.maxFuel, s.fuel + res.fuelDelta),
              }));
            }
            showToast(res.message);
          }}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'combat' && (
        <CombatWeaponModal
          planet={planet}
          weapon={weapon}
          survival={survival}
          resources={resources}
          creaturesDefeated={rawStats.creaturesDefeated ?? 0}
          lockedModes={(['pulse', 'scatter', 'lance', 'rail'] as const).filter((m) => !fireModeAllowed(m, content))}
          onChangeWeaponMode={(mode: WeaponFireMode) => {
            if (!fireModeAllowed(mode, content)) {
              const ks = keystoneFor({ kind: 'fireMode', mode });
              showToast(`Research ${ks?.name ?? 'its keystone'} in the matrix to use this fire mode`);
              return;
            }
            setWeapon((prev) => ({ ...prev, mode }));
          }}
          onUpgradeWeaponTier={() => {
            if (weapon.tier >= WEAPON_TIERS.length) return;
            const nextTier = WEAPON_TIERS[weapon.tier];
            if (!canAffordCost(nextTier.cost, resources)) return;
            cosmosAudio.playCraft();
            setResources((prev) => {
              const next = { ...prev };
              Object.entries(nextTier.cost).forEach(([k, v]) => { next[k as ResourceId] -= v ?? 0; });
              return next;
            });
            setWeapon((prev) => ({ ...prev, tier: nextTier.tier }));
            showToast(`Upgraded weapon to ${nextTier.name}`);
          }}
          onUpgradeWeaponStat={(stat) => {
            const key = stat === 'damage' ? 'damageLevel' : stat === 'fireRate' ? 'fireRateLevel' : 'critLevel';
            const lvl = weapon[key];
            if (lvl >= 5) return;
            const cost = getWeaponStatUpgradeCost(stat, lvl);
            if (!canAffordCost(cost, resources)) return;
            cosmosAudio.playCraft();
            setResources((prev) => {
              const next = { ...prev };
              Object.entries(cost).forEach(([k, v]) => { next[k as ResourceId] -= v ?? 0; });
              return next;
            });
            setWeapon((prev) => ({ ...prev, [key]: lvl + 1 }));
            showToast(`Weapon ${stat} upgraded to Lv.${lvl + 1}`);
          }}
          onBuildTurret={() => {
            setSelectedStructureKind('defense_turret');
            setViewMode('surface');
            setBuildMode(true);
            setActiveDrawer(null);
            showToast('AEGIS Turret ready to place');
          }}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'miningOps' && (
        <MiningOpsModal
          currentPlanet={planet}
          planets={planets}
          placedStructures={placedStructures}
          miningOps={miningOps}
          resources={resources}
          powerGenerated={basePower.generated}
          powerConsumed={basePower.consumed}
          uplinkBonus={basePower.uplinkBonus}
          cargoFree={Math.max(0, stats.cargoCapacity - cargoUsed)}
          onDeploySurfaceRig={(kind) => {
            setSelectedStructureKind(kind);
            setViewMode('surface');
            setBuildMode(true);
            setActiveDrawer(null);
            showToast(`Ready to place ${getStructureBlueprint(kind).name}`);
          }}
          onDeployOffPlanetOp={(targetPlanet, kind: OffPlanetRigKind) => {
            const spec = OFF_PLANET_RIG_SPECS[kind];
            if (!canAffordCost(spec.cost, resources)) return;
            cosmosAudio.playCraft();
            setResources((prev) => {
              const next = { ...prev };
              Object.entries(spec.cost).forEach(([k, v]) => { next[k as ResourceId] -= v ?? 0; });
              return next;
            });
            const op = createOffPlanetMiningOp(targetPlanet, kind);
            setMiningOps((prev) => [...prev, op]);
            showToast(`Deployed ${spec.name} at ${targetPlanet.name}`);
          }}
          onCollectOp={(opId) => {
            const op = miningOps.find((o) => o.id === opId);
            if (!op) return;
            if (!canCollectRigHere(op, planet.id)) {
              showToast(`The ore waits at the rig on ${op.planetName}. Fly there, or build a base in its system so haulers move it.`);
              return;
            }
            const free = Math.max(0, stats.cargoCapacity - cargoUsed);
            const take = Math.min(Math.floor(op.buffer), free);
            if (take <= 0) return;
            cosmosAudio.playPickup();
            setResources((prev) => ({ ...prev, [op.resourceId]: prev[op.resourceId] + take }));
            setMiningOps((prev) => prev.map((o) => (o.id === opId ? { ...o, buffer: Math.max(0, o.buffer - take) } : o)));
            showToast(`Collected +${take} ${op.resourceId} from ${op.planetName}`);
          }}
          onCollectAll={() => {
            let remainingFree = Math.max(0, stats.cargoCapacity - cargoUsed);
            if (remainingFree <= 0) return;
            const gained: Partial<ResourceBag> = {};
            const nextOps = miningOps.map((op) => {
              if (!canCollectRigHere(op, planet.id)) return op;
              const avail = Math.floor(op.buffer);
              const take = Math.min(avail, remainingFree);
              if (take <= 0) return op;
              remainingFree -= take;
              gained[op.resourceId] = (gained[op.resourceId] ?? 0) + take;
              return { ...op, buffer: Math.max(0, op.buffer - take) };
            });
            if (Object.keys(gained).length === 0) {
              showToast(`No rig on ${planet.name} has ore ready. Other rigs keep theirs until you visit or haulers move it.`);
              return;
            }
            cosmosAudio.playPickup();
            setMiningOps(nextOps);
            setResources((prev) => {
              const next = { ...prev };
              Object.entries(gained).forEach(([k, v]) => { next[k as ResourceId] += v ?? 0; });
              return next;
            });
            showToast(`Collected rig ore on ${planet.name}`);
          }}
          onUpgradeOp={(opId) => {
            const op = miningOps.find((o) => o.id === opId);
            if (!op || op.tier >= 5) return;
            const cost = getMiningOpUpgradeCost(op);
            if (!canAffordCost(cost, resources)) return;
            cosmosAudio.playCraft();
            setResources((prev) => {
              const next = { ...prev };
              Object.entries(cost).forEach(([k, v]) => { next[k as ResourceId] -= v ?? 0; });
              return next;
            });
            setMiningOps((prev) => prev.map((o) => (o.id === opId ? { ...o, tier: o.tier + 1, maxBuffer: o.maxBuffer + 80 } : o)));
            showToast(`${op.planetName} rig upgraded to Tier ${op.tier + 1}`);
          }}
          onSetOpPowerMode={(opId, mode: MiningPowerMode) => {
            setMiningOps((prev) => prev.map((o) => (o.id === opId ? { ...o, powerMode: mode } : o)));
          }}
          onToggleOpActive={(opId) => {
            setMiningOps((prev) => prev.map((o) => (o.id === opId ? { ...o, active: !o.active } : o)));
          }}
          onRemoveOp={(opId) => {
            setMiningOps((prev) => prev.filter((o) => o.id !== opId));
            showToast('Mining operation decommissioned');
          }}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'ranch' && (
        <RanchDomesticationModal
          animals={tamedAnimals}
          animalParts={animalParts}
          credits={rawStats.credits}
          subspaceBonus={galacticNet.subspaceBonus}
          onSetRole={(animalId, role: AnimalRole) => {
            setTamedAnimals((prev) => prev.map((a) => (a.id === animalId ? { ...a, role } : a)));
          }}
          onCollectAnimal={(animalId) => {
            const a = tamedAnimals.find((x) => x.id === animalId);
            if (!a) return;
            const resAmt = Math.floor(a.resourceBuffer);
            const partAmt = Math.floor(a.partBuffer);
            const skill = ANIMAL_SKILLS[a.skillId];
            if (resAmt > 0) {
              setResources((prev) => ({ ...prev, [skill.primaryResource]: prev[skill.primaryResource] + resAmt }));
            }
            if (partAmt > 0) {
              setAnimalParts((prev) => ({ ...prev, [skill.primaryPart]: (prev[skill.primaryPart] ?? 0) + partAmt }));
            }
            setTamedAnimals((prev) =>
              prev.map((x) =>
                x.id === animalId
                  ? { ...x, resourceBuffer: x.resourceBuffer - resAmt, partBuffer: x.partBuffer - partAmt }
                  : x
              )
            );
            cosmosAudio.playPickup();
            showToast(`Collected ${resAmt} ${skill.primaryResource} & ${partAmt} ${ANIMAL_PART_META[skill.primaryPart].name}`);
          }}
          onCollectAll={() => {
            const addRes: Partial<Record<ResourceId, number>> = {};
            const addParts: Partial<Record<AnimalPartId, number>> = {};
            for (const a of tamedAnimals) {
              const rAmt = Math.floor(a.resourceBuffer);
              const pAmt = Math.floor(a.partBuffer);
              const sk = ANIMAL_SKILLS[a.skillId];
              if (rAmt > 0) addRes[sk.primaryResource] = (addRes[sk.primaryResource] ?? 0) + rAmt;
              if (pAmt > 0) addParts[sk.primaryPart] = (addParts[sk.primaryPart] ?? 0) + pAmt;
            }
            setResources((prev) => {
              const next = { ...prev };
              Object.entries(addRes).forEach(([k, v]) => {
                next[k as ResourceId] += v ?? 0;
              });
              return next;
            });
            setAnimalParts((prev) => {
              const next = { ...prev };
              Object.entries(addParts).forEach(([k, v]) => {
                next[k as AnimalPartId] = (next[k as AnimalPartId] ?? 0) + (v ?? 0);
              });
              return next;
            });
            setTamedAnimals((prev) =>
              prev.map((a) => ({
                ...a,
                resourceBuffer: a.resourceBuffer - Math.floor(a.resourceBuffer),
                partBuffer: a.partBuffer - Math.floor(a.partBuffer),
              }))
            );
            cosmosAudio.playPickup();
            showToast(`Collected all produce (${ranchBonuses.totalPendingResources} ore · ${ranchBonuses.totalPendingParts} parts)`);
          }}
          onUpgradeAnimal={(animalId) => {
            const a = tamedAnimals.find((x) => x.id === animalId);
            if (!a || a.level >= 5) return;
            const upg = getAnimalUpgradeCost(a);
            if (rawStats.credits < upg.credits || (animalParts[upg.partId] ?? 0) < upg.parts) return;
            setRawStats((s) => ({ ...s, credits: s.credits - upg.credits }));
            setAnimalParts((p) => ({ ...p, [upg.partId]: p[upg.partId] - upg.parts }));
            setTamedAnimals((prev) =>
              prev.map((x) => (x.id === animalId ? { ...x, level: x.level + 1, hopperCap: x.hopperCap + 25 } : x))
            );
            cosmosAudio.playBuildPlace();
            showToast(`${a.name} upgraded to Lv.${a.level + 1}!`);
          }}
          onReleaseAnimal={(animalId) => {
            setTamedAnimals((prev) => prev.filter((x) => x.id !== animalId));
            showToast('Companion released into the wild');
          }}
          onSellParts={(partId) => {
            const qty = animalParts[partId] ?? 0;
            if (qty <= 0) return;
            const val = qty * ANIMAL_PART_META[partId].value;
            setAnimalParts((prev) => ({ ...prev, [partId]: 0 }));
            setRawStats((s) => ({ ...s, credits: s.credits + val }));
            cosmosAudio.playPickup();
            showToast(`Sold ${qty} ${ANIMAL_PART_META[partId].name} for ${val} cr`);
          }}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'crew' && <CrewModal crew={crew} onClose={() => setActiveDrawer(null)} />}

      {phase === 'playing' && scanIdx !== null && planets[scanIdx] && (() => {
        const sp = planets[scanIdx];
        const hidden = hiddenSiteFor(sp);
        // A world with nothing hidden still reads, but every pulse comes back empty.
        const target = hidden ?? { planetId: sp.id, kind: 'ruin' as const, label: '', cell: [-99, -99] as [number, number], dir: [0, 1, 0] as [number, number, number] };
        return (
          <OrbitalScanModal
            planetName={sp.name}
            hasSite={!!hidden}
            alreadyFound={hidden && orbitalScans.found.includes(sp.id) ? hidden.label : null}
            sweep={sweep && sweep.planetId === sp.id ? sweep : null}
            fuel={rawStats.fuel}
            onStart={() => {
              if (rawStats.fuel < SWEEP_FUEL) return showToast(`A sweep needs ${SWEEP_FUEL} fuel`);
              setRawStats((st) => ({ ...st, fuel: Number(Math.max(0, st.fuel - SWEEP_FUEL).toFixed(1)) }));
              setSweep(startSweep(sp.id));
            }}
            onPulse={(x, y) => {
              if (!sweep) return;
              const next = pulse(sweep, target, x, y);
              setSweep(next);
              cosmosAudio.playClick();
              if (next.found && !sweep.found && hidden) {
                setOrbitalScans((st) => markFound(st, sp.id));
                setRawStats((st) => ({ ...st, researchXp: st.researchXp + 15 }));
                showToast(`${hidden.label} found on ${sp.name}. It's now a landing site.`);
              }
            }}
            onClose={() => setScanIdx(null)}
          />
        );
      })()}

      {phase === 'playing' && activeDrawer === 'signals' && (
        <SignalsModal
          sites={systemSites}
          explored={siteState.explored}
          inSpace={viewMode === 'orbit' || viewMode === 'atlas'}
          fuel={rawStats.fuel}
          last={lastSite && systemSites.some((x) => x.id === lastSite.site.id) ? lastSite : null}
          onExplore={handleExploreSite}
          walkRefusal={walkRefusal(survival, !!stormState(spaceHaz, Date.now() / 1000)?.active)}
          hullMissing={Math.max(0, Math.round(stats.maxHull - rawStats.hull))}
          alloyPlates={crafted.alloy_plate ?? 0}
          onRepairWalk={handleRepairWalk}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'station' && (
        <StationModal
          station={station}
          docked={docked}
          inSpace={viewMode === 'orbit' || viewMode === 'atlas'}
          refusal={station ? dockRefusal(station, (f) => factions.standing[f]) : null}
          fuel={rawStats.fuel}
          maxFuel={stats.maxFuel}
          hull={rawStats.hull}
          maxHull={stats.maxHull}
          credits={rawStats.credits}
          board={station && docked ? stationBoard(station, Date.now(), stations, rawStats.floraScanned) : []}
          stations={stations}
          floraScanned={rawStats.floraScanned}
          holdOf={(id) => resources[id] ?? 0}
          onDock={handleDock}
          onBuy={(what, units, cost) => {
            setRawStats((st) =>
              st.credits < cost
                ? st
                : what === 'fuel'
                ? { ...st, credits: st.credits - cost, fuel: Math.min(stats.maxFuel, st.fuel + units) }
                : { ...st, credits: st.credits - cost, hull: Math.min(stats.maxHull, st.hull + units) }
            );
            cosmosAudio.playCraft();
            showToast(what === 'fuel' ? `Refuelled ${units} for ${cost} credits` : `Repaired ${units} hull for ${cost} credits`);
          }}
          onAccept={(m) => {
            setStations((st) => acceptMission(st, m));
            showToast(`Mission taken: ${m.title}`);
          }}
          onAbandon={(id) => setStations((st) => abandonMission(st, id))}
          onClaim={handleStationClaim}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'hub' && (
        <HubModal
          identity={hubIdentity}
          onIdentity={handleHubIdentity}
          bases={baseRecords}
          systemX={systemX}
          systemY={systemY}
          resources={resources}
          credits={rawStats.credits}
          onApplyItem={applyHubItem}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && viewMode === 'orbit' && !activeDrawer && !encounter && (
        <CockpitPanel
          gauges={cockpitGauges(cockpitInput)}
          alarms={alarms}
          collapsed={cockpitCollapsed}
          onToggle={() => setCockpitCollapsed((c) => !c)}
          navLine={navTextFor()}
          onClearTarget={() => setNavTarget(null)}
        />
      )}

      {viewLost && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-6" role="alert">
          <div className="hud-surface rounded-lg border border-slate-600/50 p-5 max-w-sm text-center text-sm text-slate-200 flex flex-col gap-3">
            <p>{viewLost === 'lost' ? 'The browser dropped the 3D view. Restoring it…' : 'The 3D view did not come back by itself.'}</p>
            {viewLost === 'stuck' && (
              <button
                type="button"
                onClick={() => {
                  const down = stepDown(quality.level);
                  setQualityLevel(down);
                  saveQualityLevel(down);
                  setViewLost(null);
                  setEngineGen((g) => g + 1);
                }}
                className="px-3 py-2 rounded bg-[#f59e0b] text-[#05080f] font-semibold cursor-pointer"
              >
                Rebuild the 3D view
              </button>
            )}
            <p className="text-xs text-slate-400">Your game is saved. Rebuilding also lowers the graphics setting.</p>
          </div>
        </div>
      )}

      {phase === 'playing' && encounter && (
        <ShipCombatModal
          encounter={encounter}
          hull={rawStats.hull}
          maxHull={stats.maxHull}
          fuel={rawStats.fuel}
          credits={rawStats.credits}
          onAction={handleCombatAction}
          onClose={() => setEncounter((e) => (e?.over ? null : e))}
        />
      )}

      {phase === 'playing' && activeDrawer === 'colonies' && (
        <ColoniesModal
          bases={baseRecords}
          colonies={colonies}
          structures={placedStructures}
          storedFood={(baseId) => logistics.storage[baseId]?.biopolymer ?? 0}
          herePlanetId={planet.id}
          onCollect={(baseId) => {
            const b = baseRecords.find((x) => x.id === baseId);
            if (!b || b.planetId !== planet.id) return;
            const got = collectOutput(colonies, baseId);
            const n = Object.values(got.goods).reduce((a, v) => a + (v ?? 0), 0);
            if (!n) return;
            setColonies(got.colonies);
            setCrafted((prev) => {
              const next = { ...prev };
              for (const [id, v] of Object.entries(got.goods)) next[id as CraftedItemId] = (next[id as CraftedItemId] ?? 0) + (v ?? 0);
              return next;
            });
            cosmosAudio.playPickup();
            showToast(`Collected ${n} goods from ${b.name}`);
          }}
          onSetSpecialty={(baseId, sp) => setColonies((prev) => setSpecialty(prev, baseId, sp))}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'factions' && (
        <FactionsModal
          factions={factions}
          here={factionHere}
          systemName={system.name}
          recent={`${rawStats.creaturesDefeated ?? 0} creatures defeated, ${tamedAnimals.length} tamed, ${rawStats.unitsSold ?? 0} units sold`}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'logistics' && (
        <LogisticsModal
          bases={baseRecords}
          logistics={logistics}
          structures={placedStructures}
          edges={galacticNet.edges}
          miningOps={miningOps}
          herePlanetId={planet.id}
          cargo={resources}
          cargoFree={Math.max(0, stats.cargoCapacity - cargoUsed)}
          onDeposit={(baseId, id, units) => {
            const b = baseRecords.find((x) => x.id === baseId);
            if (!b || b.planetId !== planet.id) return;
            const r = logisticsDeposit(logistics, b, placedStructures, id, units, resources[id] ?? 0);
            if (!r.ok) {
              showToast(r.reason === 'full' ? `${b.name} storage is full. Build a Cargo Silo there.` : 'Nothing to store');
              return;
            }
            setLogistics(r.state);
            setResources((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] ?? 0) - r.units) }));
            showToast(`Stored ${r.units} ${id} at ${b.name}`);
          }}
          onWithdraw={(baseId, id, units) => {
            const b = baseRecords.find((x) => x.id === baseId);
            if (!b || b.planetId !== planet.id) return;
            const r = logisticsWithdraw(logistics, baseId, id, units, Math.max(0, stats.cargoCapacity - cargoUsed));
            if (!r.ok) {
              showToast(r.reason === 'full' ? 'Cargo hold is full' : 'Nothing stored here');
              return;
            }
            setLogistics(r.state);
            setResources((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + r.units }));
            showToast(`Loaded ${r.units} ${id} from ${b.name}`);
          }}
          onAddRoute={(fromId, toId, resId: FreightRoute['resourceId']) => {
            setLogistics((prev) => addRoute(prev, fromId, toId, resId, Date.now()));
          }}
          onRemoveRoute={(routeId) => setLogistics((prev) => removeRoute(prev, routeId))}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'codex' && (
        <CodexModal
          codex={codex}
          ecologyLine={`${planet.name}: ${describeEcology(ecologyFor(ecology, planet.id, Date.now(), climate?.season))}`}
          currentSystem={systemKeyOf(sun)}
          currentSystemName={system.name}
          speciesNames={names.species}
          onRenameSpecies={(key, n) => handleRename('species', key, n, key.split(':').slice(1).join(':'))}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'market' && (
        <TradeTerminalModal
          systemLabel={system.name}
          quotes={quoteMarket(marketCtx, marketState, Date.now(), marketTerms)}
          factionNote={
            factionHere
              ? `${factionById(factionHere).name} space · ${attitudeOf(factionStandingHere)} · they pay more for ${factionById(factionHere).wants.join(' and ')}`
              : undefined
          }
          cargo={resources}
          credits={rawStats.credits}
          cargoFree={Math.max(0, stats.cargoCapacity - cargoUsed)}
          onSell={handleMarketSell}
          onBuy={handleMarketBuy}
          onSellAll={handleMarketSellAll}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'baseMap' && (
        <BaseMapModal
          gateTier={content.gateTier}
          system={system}
          planet={planet}
          planetStructures={planetStructures}
          allStructures={placedStructures}
          baseRecords={baseRecords}
          playerDir={telemetry.playerDir ?? [0, 1, 0]}
          onTeleportToDir={(dir, label) => {
            setViewMode('surface');
            setActiveDrawer(null);
            engineRef.current?.teleportToPlanetDir(dir);
            showToast(`Fast-traveled to ${label}`);
          }}
          warpCostLabel={(rec) => {
            if (rec.systemX === systemX && rec.systemY === systemY && rec.sunIndex === sunIndex && rec.planetIndex === safePlanetIndex) {
              return 'here';
            }
            const r = planWarpRoute(rec.systemX, rec.systemY, rec.id);
            return r ? `${r.fuel} fuel` : 'out of range';
          }}
          onWarpToBase={(rec) => {
            const sameSpot =
              rec.systemX === systemX && rec.systemY === systemY && rec.sunIndex === sunIndex && rec.planetIndex === safePlanetIndex;
            const route = sameSpot ? null : planWarpRoute(rec.systemX, rec.systemY, rec.id);
            if (!sameSpot && !route) {
              showToast(`${rec.planetName} is out of warp range. Build a warp gate at both ends to link them.`);
              return;
            }
            const cost = route?.fuel ?? 0;
            if (rawStats.fuel < cost) {
              showToast(`Need ${cost.toFixed(1)} fuel to warp to ${rec.planetName}`);
              return;
            }
            const nextVisited = visitedSystems.has(rec.systemKey) ? visitedSystems : new Set(visitedSystems).add(rec.systemKey);
            setVisitedSystems(nextVisited);
            // The base warp delivers you straight to the base's surface.
            shipPlanetIdRef.current = rec.planetId;
            shipOnSurfaceRef.current = true;
            setRawStats((s) => ({ ...s, fuel: Math.max(0, s.fuel - cost), systemsVisited: nextVisited.size }));
            setSystemX(rec.systemX);
            setSystemY(rec.systemY);
            setSunIndex(rec.sunIndex);
            setPlanetIndex(rec.planetIndex);
            setViewMode('surface');
            setActiveDrawer(null);
            engineRef.current?.triggerWarpEffect();
            engineRef.current?.teleportToPlanetDir(rec.anchorDir);
            showToast(`Warp-linked to ${rec.planetName} (${rec.systemName})${route ? ` · ${describeRoute(route)}` : ''}`);
          }}
          onStartBuildKind={(kind) => {
            setViewMode('surface');
            setSelectedStructureKind(kind);
            setBuildMode(true);
            setActiveDrawer(null);
          }}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'monsterStudio' && (
        <MonsterStudioModal
          planet={planet}
          onClose={() => setActiveDrawer(null)}
          onNotify={showToast}
        />
      )}

      {phase === 'playing' && activeDrawer === 'generators' && (
        <GeneratorsDrawer
          terrain={activeTerrain}
          atmosphere={activeAtmosphere}
          flora={activeFlora}
          onChangeTerrain={(t) => setTerrainOverride(t)}
          onChangeAtmosphere={(a) => setAtmosphereOverride(a)}
          onChangeFlora={(f) => setFloraOverride(f)}
          onSwitchToSurface={() => {
            setViewMode('surface');
            setActiveDrawer(null);
          }}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'upgrades' && (
        <UpgradesDrawer
          resources={resources}
          upgrades={upgrades}
          stats={stats}
          onUpgrade={handleUpgrade}
          onRefuelWithCredits={() => {
            if (rawStats.credits < 25) return;
            cosmosAudio.playPickup();
            setRawStats((s) => ({
              ...s,
              credits: s.credits - 25,
              fuel: Math.min(stats.maxFuel, s.fuel + 40),
            }));
            showToast('Synthesized +40 fuel');
          }}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'matrix' && (
        <MatrixModal
          unlocked={unlockedMatrix}
          resources={resources}
          stats={stats}
          onUnlockCell={handleUnlockMatrixCell}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'agents' && (
        <AgentsDrawer
          systemX={systemX}
          systemY={systemY}
          sunIndex={sunIndex}
          planet={planet}
          terrain={activeTerrain}
          atmosphere={activeAtmosphere}
          flora={activeFlora}
          resources={resources}
          stats={stats}
          unlockedCount={unlockedMatrix.size}
          vectraMemory={crewMemoryLine(crew, 'vectra')}
          floraMemory={crewMemoryLine(crew, 'flora')}
          onPlotCourse={handleJumpToSystem}
          onApplyFloraPreset={handleApplyFloraPreset}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'daemons' && (
        <DaemonsDrawer
          daemons={daemons}
          powered={poweredDaemons}
          powerCap={daemonPowerCap}
          powerUsed={shipPowerUsed(daemons, poweredDaemons)}
          posts={daemonPosts}
          sites={[
            ...baseRecords.filter((b) => b.hasColonyNexus).map((b) => ({ kind: 'colony' as const, id: b.id, name: `${b.name} colony` })),
            ...miningOps.map((o) => ({ kind: 'rig' as const, id: o.id, name: `Rig at ${o.planetName}` })),
          ]}
          onAssign={(id, post: DaemonPost | null) => {
            const d = daemons.find((x) => x.id === id);
            const site = post && (post.kind === 'colony' ? baseRecords.find((b) => b.id === post.id)?.name : miningOps.find((o) => o.id === post.id)?.planetName);
            if (d && post && site) noteCrew({ kind: 'posted', detail: `${d.name} to ${site}`, squad: d.squad });
            setDaemonOps((prev) =>
              assignDaemon({ ...prev, posts: daemonPosts }, daemons, id, post, {
                colonies: baseRecords.filter((b) => b.hasColonyNexus).map((b) => b.id),
                rigs: miningOps.map((o) => o.id),
              })
            );
          }}
          onToggleDaemon={(id) =>
            setDaemons((prev) => prev.map((d) => (d.id === id ? { ...d, enabled: !d.enabled } : d)))
          }
          onSetAllEnabled={(enabled) => setDaemons((prev) => prev.map((d) => ({ ...d, enabled })))}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'playing' && activeDrawer === 'kernel' && (
        <KernelDrawer
          blueprint={shipBlueprint}
          upgrades={upgrades}
          onApplyBlueprint={(next) => {
            cosmosAudio.playCraft();
            setShipBlueprint(next);
            showToast('Ship blueprint updated');
          }}
          onClose={() => setActiveDrawer(null)}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          systemName={system.name}
          unlockedCount={unlockedMatrix.size}
          systemsVisited={visitedSystems.size}
          onResume={() => setPhase('playing')}
          onTitle={() => {
            setActiveDrawer(null);
            setPhase('title');
          }}
          onReset={handleReset}
          musicOn={musicOn}
          controllerHelp={padConnected ? PAD_HELP : undefined}
          quality={qualityLevel}
          qualityNote={qualityLevel === 'auto' ? `Auto chose ${quality.level}` : undefined}
          onQuality={(lv) => {
            setQualityLevel(lv);
            saveQualityLevel(lv);
            const next = resolveQuality(lv, describeDevice());
            if (next.antialias !== quality.antialias) showToast('Edge smoothing changes the next time the game loads.');
          }}
          onToggleMusic={() => {
            const next = !musicOn;
            cosmosAudio.setMusicOn(next);
            setMusicOn(next);
            try {
              localStorage.setItem('aim-cosmos-music', next ? 'on' : 'off');
            } catch {
              /* storage may be unavailable */
            }
          }}
          onExportSave={handleExportSave}
          onImportSave={handleImportSave}
        />
      )}
    </main>
  );
}
