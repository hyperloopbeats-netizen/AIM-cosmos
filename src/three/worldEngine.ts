import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  AtmosphereConfig,
  FloraConfig,
  InteractionPrompt,
  LocomotionMode,
  PlacedStructure,
  PlanetInfo,
  ResourceBag,
  ResourceId,
  StructureKind,
  SunInfo,
  SurfaceNodeHUD,
  TerrainConfig,
  UpgradeId,
  ViewMode,
} from '../game/types';
import {
  BIOME_PALETTES,
  PLANET_RADIUS,
  computeAtmosphereOptics,
  generateSphericalFloraInstances,
  generateSphericalResourceNodes,
  generateSupplyCrates,
  generateSurfaceBoulders,
  samplePlanetoidHeight,
} from '../game/generators';
import {
  clampInsideShip,
  detectCabinStation,
  getShipRoomName,
  isPlacementValid,
} from '../game/gameplay';
import {
  computeDamageAgainst,
  generatePlanetCreatures,
  getWeaponStats,
  type CombatTargetHUD,
  type CreatureSpec,
  type WeaponState,
} from '../game/combat';
import { initWasmKernelSync } from '../game/wasmKernel';
import type { ShipBlockNode } from '../game/shipDsl';
import { cosmosAudio } from '../game/audio';
import {
  createAtmosphericSkyDomeMaterial,
  createCoronaHaloMaterial,
  createPlanetAtmosphereRimMaterial,
  createShimmerWaterMaterial,
  createStarSurfaceMaterial,
} from './shaders';
import {
  createContactShadowTexture,
  createPlanetMapTexture,
  createSurfaceBumpTexture,
} from './textures';
import { createAetherShipModel, type ShipModelHandles } from './shipModel';
import { createShipInterior, type ShipInteriorHandles } from './shipInterior';
import { createStructureMesh } from './structures';
import { createCreatureMesh, createSupplyCrateMesh, type CreatureMeshHandle } from './creatures';
import { createWeaponViewmodel, type WeaponViewmodelHandle } from './weaponModel';
import { evaluateBaseProtection } from '../game/baseBuilding';
import { getPlanetRenewableTraits } from '../game/miningOps';
import {
  ELEVATION_STEP,
  WALL_HEIGHT,
  clampElevation,
  computeAutoBuildAction,
  getStoryLevel,
  resolveBuildPlacement,
} from '../game/buildSnap';
import { resolveSphereCollisions } from '../game/collision';
import { getTameDurationSec } from '../game/domestication';
import {
  computePlanetAcousticProfile,
  computePlayerNoiseDb,
  evaluateCreatureSoundReaction,
  type PlanetAcousticProfile,
} from '../game/acoustics';
import {
  HABITAT_META,
  classifyTerrainZone,
  evaluateTameTakeState,
  generatePlanetHabitats,
  getTameTakeProximity,
  type HabitatSpec,
} from '../game/habitats';
import {
  GENERATOR_VERSION,
  deriveLocalChunk,
  makeChunkKey,
  worldDirToChunk,
  type LocalChunkData,
} from '../game/worldHierarchy';
import {
  collectSectorMutationIds,
  countSectorDeltas,
  type WorldDeltaStore,
} from '../game/deltaStore';
import { orbitalState } from '../game/orbitalMechanics';
import { skyBodies } from '../game/worldTypes';
import { applyThreatToCreatures, threatProfile } from '../game/difficulty';
import {
  advanceOrganicGrowth,
  canFireTameLaserAt,
  collectUntamedBabiesForParent,
  generateParentBabySwarms,
  type BroodCreatureMeta,
  type MinimapBlip,
  type MinimapTelemetry,
} from '../game/swarmEcology';

export const ORBIT_SCALE = 20;

export interface WorldTelemetry {
  locomotionMode: LocomotionMode;
  altitude: number;
  roomName: string;
  energy: number;
  inSafeZone: boolean;
  sprinting: boolean;
  prompt: InteractionPrompt | null;
  buildValid: boolean;
  buildReason: string;
  buildSnapped: boolean;
  buildSnapLabel: string;
  buildElevation: number;
  buildStoryLevel: number;
  buildRotationDeg: number;
  autoSnapEnabled: boolean;
  autoLevelEnabled: boolean;
  nearbyHostiles: number;
  playerDir?: [number, number, number];
  buildAimDir?: [number, number, number];
  tameProgress?: number; // 0..1 when actively taming
  tameTargetName?: string;
  tameTargetDuration?: number;
  // Active Scanner, Acoustics, Terrain Zone & Habitat telemetry
  noiseDb?: number;
  acousticLabel?: string;
  acousticMultiplier?: number;
  zoneLabel?: string;
  slopeDeg?: number;
  scalable?: boolean;
  inDeepWater?: boolean;
  traversabilityLabel?: string;
  nearestHabitatName?: string;
  nearestHabitatDist?: number;
  nearestHabitatKind?: string;
  activeGuideHabitatName?: string;
  scannerPulseActive?: boolean;
  // Cascading deterministic chunk & sparse delta telemetry
  chunkKey?: string;
  causalBiomeLabel?: string;
  biomeReason?: string;
  moisturePct?: number;
  rainShadowPct?: number;
  isRiver?: boolean;
  isLake?: boolean;
  floraLabel?: string;
  floraStyle?: string;
  floraReason?: string;
  floraArmored?: boolean;
  floraCrystalline?: boolean;
  calorieDensity?: number;
  faunaSummary?: string;
  habitatTags?: string[];
  deltaCount?: number;
  generatorVersion?: string;
  tameLaserActive?: boolean;
  tameLaserTargetName?: string;
  tameLaserDistM?: number;
  minimapData?: MinimapTelemetry;
}

export interface WorldCallbacks {
  /** The browser dropped or restored the 3D view (extra item I5). */
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onSelectPlanet?: (index: number) => void;
  onTargetNode?: (node: SurfaceNodeHUD | null) => void;
  onTargetCreature?: (target: CombatTargetHUD | null) => void;
  onMineTick?: (nodeId: number, resourceId: ResourceId, isDepleted: boolean) => void;
  onScanFlora?: () => void;
  onInteract?: (prompt: InteractionPrompt) => void;
  onOpenCrate?: (crateId: number) => void;
  onWeaponFire?: (ammoUsed: number) => void;
  onCreatureDefeated?: (spec: CreatureSpec) => void;
  onCreatureTamed?: (spec: CreatureSpec, packBonusCount?: number) => void;
  onCreatureLeadStarted?: (spec: CreatureSpec, habitatName: string) => void;
  onHabitatDiscovered?: (habitat: HabitatSpec) => void;
  onPlayerDamaged?: (damage: number, attackerName: string, attackStyle: string) => void;
  onPlaceStructure?: (kind: StructureKind, x: number, y: number, z: number, rotationY: number, elevation?: number) => void;
  onTelemetry?: (t: WorldTelemetry) => void;
  onLocomotionChange?: (mode: LocomotionMode) => void;
}

interface OrbitPlanetEntry {
  index: number;
  planet: PlanetInfo;
  group: THREE.Group;
  mesh: THREE.Mesh;
  ring?: THREE.Mesh;
  atmo: THREE.Mesh;
}

interface SurfaceNodeEntry {
  id: number;
  isPrimary: boolean;
  resourceId: ResourceId;
  mesh: THREE.Group;
  remaining: number;
  maxAmount: number;
  pos: THREE.Vector3;
}

interface CrateEntry {
  id: number;
  opened: boolean;
  mesh: THREE.Group;
  pos: THREE.Vector3;
}

interface HabitatEntry {
  spec: HabitatSpec;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  discovered: boolean;
}

interface CreatureEntry {
  spec: CreatureSpec;
  handle: CreatureMeshHandle;
  dir: THREE.Vector3;
  fwd: THREE.Vector3;
  hp: number;
  alive: boolean;
  tamed?: boolean;
  takeLocked?: boolean;
  leadingToHabitatId?: string | null;
  habitatId?: string;
  soundReaction?: 'calm' | 'curious' | 'flee_to_nest' | 'defend_habitat';
  collarMesh?: THREE.Mesh;
  wanderTimer: number;
  attackCooldown: number;
  aggroed: boolean;
  brood?: BroodCreatureMeta;
}

interface ProjectileEntry {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  fromPlayer: boolean;
  damage: number;
  armorPierce: number;
  attackerName: string;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _yawQuat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class CosmosWorldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private callbacks: WorldCallbacks;
  private wasm = initWasmKernelSync().exports;

  // Scene groups
  private orbitGroup = new THREE.Group();
  private surfaceGroup = new THREE.Group();
  private structuresGroup = new THREE.Group();
  private creaturesGroup = new THREE.Group();
  private habitatsGroup = new THREE.Group();
  private cratesGroup = new THREE.Group();
  private projectilesGroup = new THREE.Group();
  private shipShadow: THREE.Mesh;
  private starfieldPoints: THREE.Points;

  // Lights
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  /** 0 in full night, 1 in full day, from the planet's climate (roadmap item 17). */
  private daylight = 1;
  private creatureCounts = { small: 10, medium: 6, large: 2 };
  private rimLight: THREE.DirectionalLight;
  private sunPointLight: THREE.PointLight;

  // Dynamic assets
  private orbitPlanets: OrbitPlanetEntry[] = [];
  private surfaceNodes: SurfaceNodeEntry[] = [];
  private crates: CrateEntry[] = [];
  private habitats: HabitatEntry[] = [];
  private creatures: CreatureEntry[] = [];
  private projectiles: ProjectileEntry[] = [];
  private surfaceShip: ShipModelHandles;
  private interior: ShipInteriorHandles;
  private weaponModel: WeaponViewmodelHandle;
  private skyDomeMat: THREE.ShaderMaterial | null = null;
  private waterMat: THREE.ShaderMaterial | null = null;
  private cloudShell: THREE.Mesh | null = null;
  private sporePoints: THREE.Points | null = null;
  private miningBeam: THREE.Mesh;
  private tameLaserBeam: THREE.Mesh;
  private guideLine: THREE.Line;
  private buildGhost: THREE.Group | null = null;
  private buildGhostKind: StructureKind | null = null;
  private snapRing: THREE.Mesh;
  private snapLinkLine: THREE.Line;
  private elevDropLine: THREE.Line;
  private acousticProfile: PlanetAcousticProfile = {
    multiplier: 1,
    label: 'Standard Acoustics',
    ambientDb: 18,
    propagationRange: 120,
    windMaskingDb: 6,
    summary: 'Balanced sound propagation across terrain.',
  };
  private playerNoiseDb = 12;
  private lastShotTime = -10;
  private scanPulseTimer = 0;

  // Pooled instanced sparks
  private readonly PARTICLE_COUNT = 56;
  private particleMesh: THREE.InstancedMesh;
  private particlePos: Float32Array;
  private particleVel: Float32Array;
  private particleLife: Float32Array;
  private particleCursor = 0;

  // State
  private viewMode: ViewMode = 'orbit';
  private isTitle = true;
  private isPaused = false;
  private currentSun: SunInfo | null = null;
  private currentPlanet: PlanetInfo | null = null;
  private selectedPlanetIndex = 0;
  private activeTerrain: TerrainConfig | null = null;
  private activeAtmosphere: AtmosphereConfig | null = null;
  private activeFlora: FloraConfig | null = null;
  private activeChunk: LocalChunkData | null = null;
  private activeChunkKey = '';
  private worldDeltas: WorldDeltaStore | undefined = undefined;
  /** Every body of the current star (planets, then moons), for the surface sky. */
  private currentBodies: PlanetInfo[] = [];
  /** Surface sphere radius for the current planet, from its world recipe. */
  private planetRadius = PLANET_RADIUS;
  private upgrades: Record<UpgradeId, number> = {
    miningLaser: 0, cargoHold: 0, hullPlating: 0, warpDrive: 0, atmosShield: 0, bioScanner: 0,
  };
  private weaponState: WeaponState = { tier: 1, damageLevel: 0, fireRateLevel: 0, critLevel: 0, mode: 'pulse' };
  private ammoCount = 60;
  private resources: ResourceBag = {
    ferrite: 0, silicate: 0, helium3: 0, aetherium: 0,
    xenocrystal: 0, biopolymer: 0, darkmatter: 0, voidshard: 0,
  };
  private placedStructures: PlacedStructure[] = [];
  private buildMode = false;
  private selectedStructureKind: StructureKind = 'hab_dome';
  private buildValid = false;
  private buildReason = '';
  private buildSnapped = false;
  private buildSnapLabel = 'Free placement';
  private buildElevation = 0;
  private buildResolvedElevation = 0;
  private buildStoryLevel = 1;
  private autoSnapEnabled = true;
  private autoLevelEnabled = true;
  private buildTargetPos = new THREE.Vector3();
  private buildTargetDir = new THREE.Vector3(0, 1, 0);
  private buildAimDir = new THREE.Vector3(0, 1, 0);
  private buildTargetRotY = 0;
  private buildAppliedRotY = 0;
  private openDoorIds = new Set<string>();
  private structureMeshes = new Map<string, THREE.Group>();
  private tamingCreatureId: number | null = null;
  private tamingProgressSec = 0;
  private tamingDurationSec = 0;
  private tamingTargetName = '';
  private aimedCreatureRef: CreatureEntry | null = null;

  // Spherical player state (tangent-frame quaternion walk/fly around the entire round planetoid!)
  private playerDir = new THREE.Vector3(0, 0.981, 0.196).normalize();
  private playerFwd = new THREE.Vector3(0, 0.196, -0.981).normalize(); // face AETHER-01 on spawn
  private playerAlt = 1.85; // height above local planetoid ground
  private playerVelY = 0;
  private playerGrounded = true;
  private coyoteTimer = 0;
  private headBobPhase = 0;
  private stepAudioTimer = 0;
  private suitEnergy = 100;
  private locomotionMode: LocomotionMode = 'walk';
  private playerPitch = 0.04;

  // Input
  private keys = new Set<string>();
  private moveStick = { x: 0, y: 0 };
  private lookStick = { x: 0, y: 0 };
  private heldActions = new Set<'mine' | 'fire' | 'tame' | 'thrustUp' | 'thrustDown' | 'sprint'>();
  private dragging = false;
  private pointerDown = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Orbit camera
  private orbitYaw = 0.55;
  private orbitPitch = 0.42;
  private orbitDist = 52 * ORBIT_SCALE;
  private targetOrbitDist = 52 * ORBIT_SCALE;

  // Cabin FPS state
  private cabinPos = new THREE.Vector3(0, 1.65, 2.55);
  private cabinYaw = 0;
  private cabinPitch = -0.02;
  private cabinBobPhase = 0;

  private currentPrompt: InteractionPrompt | null = null;
  private warpFlash = 0;
  private elapsed = 0;
  private lastFrameTs = 0;
  private frameId = 0;
  private destroyed = false;
  private raycaster = new THREE.Raycaster();
  private mouseNdc = new THREE.Vector2();
  private mineCooldown = 0;
  private fireCooldown = 0;
  private turretCooldown = 0;
  private thrusterAudioTimer = 0;
  private lastTargetEmit = 0;
  private lastTelemetryEmit = 0;
  private contactShadowTex: THREE.CanvasTexture;
  private resizeObserver: ResizeObserver;
  private orbitAnimMaterials: THREE.ShaderMaterial[] = [];
  private lastStructuresSignature = '';
  private projGeo = new THREE.SphereGeometry(0.18, 6, 6);

  constructor(
    container: HTMLElement,
    callbacks: WorldCallbacks = {},
    /** Graphics quality (extra item I5). Antialiasing is fixed for the renderer's life. */
    quality: { maxPixelRatio: number; shadows: boolean; antialias: boolean } = { maxPixelRatio: 2, shadows: true, antialias: true }
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.maxPixelRatio = quality.maxPixelRatio;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && quality.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.maxPixelRatio));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04070e);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(64, w / Math.max(1, h), 0.25, 28000);
    this.scene.add(this.camera);

    // First-person weapon viewmodel attached to camera
    this.weaponModel = createWeaponViewmodel();
    this.weaponModel.root.visible = false;
    this.camera.add(this.weaponModel.root);

    // Lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x8ec5ff, 0x1e293b, 0.85);
    this.keyLight = new THREE.DirectionalLight(0xffe7c2, 2.35);
    this.keyLight.position.set(40, 88, 36);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = quality.shadows;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 3600;
      const d = 180;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
    }
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.95);
    this.rimLight.position.set(-48, -32, -52);
    this.sunPointLight = new THREE.PointLight(0xfff1d6, 3.4, 240 * ORBIT_SCALE, 0.45);
    this.scene.add(this.hemiLight, this.keyLight, this.rimLight, this.sunPointLight);

    // Interior & scene groups
    this.interior = createShipInterior(this.renderer.capabilities.getMaxAnisotropy());
    this.orbitGroup.visible = true;
    this.surfaceGroup.visible = false;
    this.interior.root.visible = false;
    this.scene.add(this.orbitGroup, this.surfaceGroup, this.interior.root);

    this.contactShadowTex = createContactShadowTexture();
    this.starfieldPoints = this.buildStarfield();
    this.scene.add(this.starfieldPoints);

    // Mining laser beam
    const beamGeo = new THREE.CylinderGeometry(0.05, 0.09, 1, 8);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 0.5);
    this.miningBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
      })
    );
    this.miningBeam.visible = false;
    this.surfaceGroup.add(this.miningBeam);

    // Infinite-range electric-emerald Tame Laser beam
    const tameBeamGeo = new THREE.CylinderGeometry(0.06, 0.13, 1, 10);
    tameBeamGeo.rotateX(Math.PI / 2);
    tameBeamGeo.translate(0, 0, 0.5);
    this.tameLaserBeam = new THREE.Mesh(
      tameBeamGeo,
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.tameLaserBeam.visible = false;
    this.surfaceGroup.add(this.tameLaserBeam);

    // Pooled spark particles
    this.particlePos = new Float32Array(this.PARTICLE_COUNT * 3);
    this.particleVel = new Float32Array(this.PARTICLE_COUNT * 3);
    this.particleLife = new Float32Array(this.PARTICLE_COUNT);
    const pGeo = new THREE.OctahedronGeometry(0.13, 0);
    this.particleMesh = new THREE.InstancedMesh(
      pGeo,
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      this.PARTICLE_COUNT
    );
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.PARTICLE_COUNT; i++) {
      _dummy.position.set(0, -300, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.surfaceGroup.add(this.particleMesh);

    // AETHER-01 parked squarely on top of the round planetoid (North Pole (0, PLANET_RADIUS, 0))
    this.surfaceShip = createAetherShipModel(this.renderer.capabilities.getMaxAnisotropy());
    this.surfaceShip.root.position.set(0, this.planetRadius, 0);
    this.shipShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 14.5),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    this.shipShadow.rotation.x = -Math.PI / 2;
    this.shipShadow.position.set(0, this.planetRadius + 0.05, 0);
    // 3D Auto-Lock visual guides (snap ring, anchor link line, elevation drop-line)
    const snapRingGeo = new THREE.RingGeometry(0.58, 0.92, 28);
    snapRingGeo.rotateX(-Math.PI / 2);
    this.snapRing = new THREE.Mesh(
      snapRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    this.snapRing.visible = false;
    this.snapRing.renderOrder = 10;

    const linkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.snapLinkLine = new THREE.Line(
      linkGeo,
      new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85, depthTest: false })
    );
    this.snapLinkLine.visible = false;
    this.snapLinkLine.renderOrder = 10;

    const dropGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.elevDropLine = new THREE.Line(
      dropGeo,
      new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.78 })
    );
    this.elevDropLine.visible = false;

    const guideGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.guideLine = new THREE.Line(
      guideGeo,
      new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.92, depthTest: false })
    );
    this.guideLine.visible = false;
    this.guideLine.renderOrder = 12;

    this.surfaceGroup.add(
      this.surfaceShip.root,
      this.shipShadow,
      this.structuresGroup,
      this.habitatsGroup,
      this.cratesGroup,
      this.creaturesGroup,
      this.projectilesGroup,
      this.snapRing,
      this.snapLinkLine,
      this.elevDropLine,
      this.guideLine
    );

    this.attachEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    if (!this.isSoftwareGl) this.renderer.compile(this.scene, this.camera);

    this.lastFrameTs = performance.now();
    this.loop();
  }

  // === Public controls API ===
  public setMoveVector(x: number, y: number): void {
    this.moveStick.x = Math.max(-1, Math.min(1, x));
    this.moveStick.y = Math.max(-1, Math.min(1, y));
  }

  public setLookVector(x: number, y: number): void {
    this.lookStick.x = Math.max(-1, Math.min(1, x));
    this.lookStick.y = Math.max(-1, Math.min(1, y));
  }

  public setActionHeld(action: 'mine' | 'fire' | 'tame' | 'thrustUp' | 'thrustDown' | 'sprint', held: boolean): void {
    if (held) this.heldActions.add(action);
    else this.heldActions.delete(action);
  }

  public setLocomotionMode(mode: LocomotionMode): void {
    if (this.locomotionMode === mode) return;
    this.locomotionMode = mode;
    if (mode === 'fly') {
      this.playerVelY = Math.max(this.playerVelY, 7.2);
      this.playerGrounded = false;
      cosmosAudio.playThruster();
    }
    this.callbacks.onLocomotionChange?.(mode);
  }

  public toggleFlightMode(): void {
    if (this.viewMode !== 'surface') return;
    this.setLocomotionMode(this.locomotionMode === 'walk' ? 'fly' : 'walk');
  }

  public jumpOnce(): void {
    if (this.viewMode !== 'surface') return;
    if (this.locomotionMode === 'fly') {
      this.playerVelY = Math.max(this.playerVelY, 6.2);
      cosmosAudio.playThruster();
      return;
    }
    if (this.playerGrounded || this.coyoteTimer > 0) {
      const gravityG = this.currentPlanet?.gravityG ?? 1;
      this.playerVelY = 8.4 / Math.sqrt(Math.max(0.45, Math.min(1.6, gravityG)));
      this.playerGrounded = false;
      this.coyoteTimer = 0;
      cosmosAudio.playThruster();
    }
  }

  public fireWeaponOnce(): void {
    if (this.viewMode !== 'surface' || this.isTitle || this.isPaused || this.buildMode) return;
    const stats = getWeaponStats(this.weaponState);
    if (this.fireCooldown > 0) return;
    if (this.ammoCount < stats.ammoPerShot) return;

    this.fireCooldown = 1 / stats.fireRate;
    this.lastShotTime = this.elapsed;
    this.weaponModel.triggerRecoil();
    cosmosAudio.playThruster();
    this.callbacks.onWeaponFire?.(stats.ammoPerShot);

    const pellets = this.weaponState.mode === 'scatter' ? 3 : 1;
    const aimDir = this.camera.getWorldDirection(_v1).clone();
    const camPos = this.camera.position.clone();
    const rightVec = _v2.crossVectors(aimDir, this.playerDir).normalize();
    const origin = camPos.addScaledVector(rightVec, 0.32).addScaledVector(this.playerDir, -0.18).addScaledVector(aimDir, 0.9);
    const speed = this.weaponState.mode === 'rail' ? 92 : this.weaponState.mode === 'lance' ? 76 : 62;
    const color = new THREE.Color(stats.color);

    for (let i = 0; i < pellets; i++) {
      const dir = aimDir.clone();
      if (pellets > 1) {
        dir.addScaledVector(rightVec, (i - 1) * 0.055).normalize();
      }
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(this.projGeo, mat);
      mesh.position.copy(origin);
      if (this.weaponState.mode === 'rail' || this.weaponState.mode === 'lance') {
        mesh.scale.set(0.65, 0.65, 2.8);
        mesh.lookAt(origin.clone().add(dir));
      }
      this.projectilesGroup.add(mesh);
      this.projectiles.push({
        mesh,
        pos: origin.clone(),
        vel: dir.multiplyScalar(speed),
        life: stats.range / speed,
        fromPlayer: true,
        damage: stats.damage,
        armorPierce: stats.armorPierce,
        attackerName: stats.name,
      });
    }
  }

  public rotateBuildGhost(): void {
    const step = this.autoSnapEnabled ? Math.PI / 2 : Math.PI / 4;
    this.buildTargetRotY = (this.buildTargetRotY + step) % (Math.PI * 2);
  }

  public adjustBuildElevation(delta: number): void {
    this.buildElevation = clampElevation(this.buildElevation + delta);
  }

  public resetBuildElevation(): void {
    this.buildElevation = 0;
  }

  public teleportToPlanetDir(dir: [number, number, number]): void {
    this.playerDir.set(dir[0], dir[1], dir[2]).normalize();
    // Slight south offset so we land right in front of the beacon/ship/base rather than inside it
    const tangent = new THREE.Vector3(0, 0, 1);
    tangent.addScaledVector(this.playerDir, -tangent.dot(this.playerDir));
    if (tangent.lengthSq() < 0.01) tangent.set(1, 0, 0);
    tangent.normalize();
    this.playerDir.addScaledVector(tangent, 5.2 / this.planetRadius).normalize();
    this.playerFwd.copy(tangent).negate().normalize();
    this.projectForwardTangent();
    this.playerAlt = 2.05;
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.spawnBurst(this.playerDir.clone().multiplyScalar(this.planetRadius + 1.4), 18);
  }

  public toggleAutoSnap(): void {
    this.autoSnapEnabled = !this.autoSnapEnabled;
  }

  public toggleAutoLevel(): void {
    this.autoLevelEnabled = !this.autoLevelEnabled;
  }

  public triggerAutoPlaceNext(preferredKind?: StructureKind): string | null {
    if (!this.buildMode || this.viewMode !== 'surface' || !this.currentPlanet) return null;
    const planetStructures = this.placedStructures;
    let powerGen = 10;
    let powerUsed = 0;
    for (const s of planetStructures) {
      if (s.kind === 'solar_array') powerGen += 12;
      else if (s.kind === 'auto_drill') powerUsed += 5;
      else if (s.kind === 'shelter_core' || s.kind === 'orbital_uplink') powerUsed += 4;
      else if (s.kind === 'med_pod' || s.kind === 'hab_dome' || s.kind === 'defense_turret') powerUsed += 3;
      else if (s.kind === 'o2_scrubber' || s.kind === 'mining_beacon') powerUsed += 2;
      else if (s.kind === 'wall_door' || s.kind === 'gear_locker' || s.kind === 'bio_planter') powerUsed += 1;
    }
    const action = computeAutoBuildAction(
      [this.buildAimDir.x, this.buildAimDir.y, this.buildAimDir.z],
      planetStructures,
      this.resources,
      powerGen >= powerUsed,
      preferredKind,
      this.planetRadius
    );
    if (!action) return null;
    const dir = new THREE.Vector3(action.dir[0], action.dir[1], action.dir[2]).normalize();
    const h = this.activeTerrain ? samplePlanetoidHeight(dir.x, dir.y, dir.z, this.activeTerrain) : 0;
    this.spawnBurst(dir.clone().multiplyScalar(this.planetRadius + h + action.elevation + 1.1), 16);
    cosmosAudio.playBuildPlace();
    this.callbacks.onPlaceStructure?.(
      action.kind,
      Number(dir.x.toFixed(4)),
      Number(dir.y.toFixed(4)),
      Number(dir.z.toFixed(4)),
      Number(action.rotationY.toFixed(3)),
      Number(action.elevation.toFixed(2))
    );
    return action.label;
  }

  public triggerInteract(): void {
    if (this.isTitle || this.isPaused) return;
    if (this.viewMode === 'surface' && this.buildMode) {
      this.tryPlaceStructure();
      return;
    }
    if (this.currentPrompt) {
      if (this.currentPrompt.kind === 'crate') {
        const crate = this.crates.find((c) => !c.opened && `crate_${c.id}` === this.currentPrompt!.id);
        if (crate) {
          crate.opened = true;
          crate.mesh.visible = false;
          this.spawnBurst(crate.pos, 14);
          cosmosAudio.playPickup();
          this.callbacks.onOpenCrate?.(crate.id);
          return;
        }
      }
      if (this.currentPrompt.kind === 'door') {
        const doorId = this.currentPrompt.id.replace('door_', '');
        if (this.openDoorIds.has(doorId)) this.openDoorIds.delete(doorId);
        else this.openDoorIds.add(doorId);
        cosmosAudio.playAirlock();
        return;
      }
      this.callbacks.onInteract?.(this.currentPrompt);
    }
  }

  public tryPlaceStructure(): void {
    if (!this.buildMode || this.viewMode !== 'surface' || !this.currentPlanet) return;
    if (!this.buildValid) return;
    this.spawnBurst(this.buildTargetPos.clone().addScaledVector(this.buildTargetDir, 1.4), 14);
    cosmosAudio.playBuildPlace();
    this.callbacks.onPlaceStructure?.(
      this.selectedStructureKind,
      Number(this.buildTargetDir.x.toFixed(4)),
      Number(this.buildTargetDir.y.toFixed(4)),
      Number(this.buildTargetDir.z.toFixed(4)),
      Number(this.buildAppliedRotY.toFixed(3)),
      Number(this.buildResolvedElevation.toFixed(2))
    );
  }

  public triggerScanAction(): void {
    if (this.viewMode === 'surface') {
      this.scanPulseTimer = 2.6;
      const lookTarget = this.camera.position.clone().add(this.camera.getWorldDirection(_v1).multiplyScalar(7));
      this.spawnBurst(lookTarget, 12);
      this.callbacks.onScanFlora?.();
    }
  }

  public triggerTakeCreature(): boolean {
    if (this.viewMode !== 'surface' || this.isTitle || this.isPaused || this.buildMode) return false;
    const c = this.aimedCreatureRef;
    if (!c || !c.alive || c.tamed || c.takeLocked) return false;

    const playerWorldPos = this.camera.position;
    const dist = c.handle.root.position.distanceTo(playerWorldPos);
    const evalState = evaluateTameTakeState(c.spec, dist, this.playerNoiseDb, c.hp / c.spec.maxHp, false);
    if (!evalState.canTake) return false;

    const hab =
      this.habitats.find((h) => h.spec.id === c.habitatId) ||
      this.habitats[0];
    if (!hab) return false;

    c.takeLocked = true;
    c.aggroed = false;
    c.leadingToHabitatId = hab.spec.id;
    c.soundReaction = 'curious';

    // Attach amber guide collar halo to signify permanent Take lock
    if (!c.collarMesh) {
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(c.spec.tier === 'large' ? 1.5 : 0.85, 0.08, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = c.spec.tier === 'large' ? 2.4 : 1.3;
      c.handle.root.add(collar);
      c.collarMesh = collar;
    }

    this.tamingCreatureId = null;
    this.tamingProgressSec = 0;
    this.tamingDurationSec = 0;
    this.tamingTargetName = '';
    this.spawnBurst(c.handle.root.position.clone().addScaledVector(c.dir, 1.4), 18);
    cosmosAudio.playPickup();
    this.callbacks.onCreatureLeadStarted?.(c.spec, hab.spec.name);
    return true;
  }

  public interactNearestHabitat(): boolean {
    if (this.viewMode !== 'surface') return false;
    const playerWorldPos = this.camera.position;
    const hab = this.habitats.find((h) => h.pos.distanceTo(playerWorldPos) < h.spec.radius + 8);
    if (!hab) return false;
    hab.discovered = true;
    hab.spec.state = hab.spec.state === 'reinforced' ? 'calm' : 'reinforced';
    this.spawnBurst(hab.pos.clone().addScaledVector(new THREE.Vector3(...hab.spec.dir), 2.5), 22);
    cosmosAudio.playBuildPlace();
    this.callbacks.onHabitatDiscovered?.(hab.spec);
    return true;
  }

  /** Seconds of simulation time, the clock planet orbits run on. */
  public getElapsed(): number {
    return this.elapsed;
  }

  public triggerWarpEffect(): void {
    this.warpFlash = 1.0;
  }

  public resetCabinSpawn(nearAirlock = false): void {
    this.cabinPos.set(0, 1.65, nearAirlock ? 3.05 : 2.55);
    this.cabinYaw = 0;
    this.cabinPitch = -0.02;
  }

  public resetSurfaceSpawnAtShipRamp(): void {
    this.playerDir.set(0, this.planetRadius, 15.6).normalize();
    this.playerFwd.set(0, 15.6, -this.planetRadius).normalize();
    this.projectForwardTangent();
    this.playerAlt = 2.05;
    this.playerPitch = 0.02;
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.locomotionMode = 'walk';
    this.callbacks.onLocomotionChange?.('walk');
  }

  private projectForwardTangent(): void {
    // Keep playerFwd strictly perpendicular to playerDir
    const dot = this.playerFwd.dot(this.playerDir);
    this.playerFwd.addScaledVector(this.playerDir, -dot);
    if (this.playerFwd.lengthSq() < 1e-6) {
      this.playerFwd.set(0, 0, -1);
      const d2 = this.playerFwd.dot(this.playerDir);
      this.playerFwd.addScaledVector(this.playerDir, -d2);
    }
    this.playerFwd.normalize();
  }

  private placeObjectOnSphere(obj: THREE.Object3D, dir: THREE.Vector3, radialOffset: number, yawRad = 0): void {
    const unit = _v1.copy(dir).normalize();
    const r = this.planetRadius + (this.activeTerrain ? samplePlanetoidHeight(unit.x, unit.y, unit.z, this.activeTerrain) : 0) + radialOffset;
    obj.position.copy(unit).multiplyScalar(r);
    _quat.setFromUnitVectors(WORLD_UP, unit);
    if (yawRad !== 0) {
      _yawQuat.setFromAxisAngle(WORLD_UP, yawRad);
      _quat.multiply(_yawQuat);
    }
    obj.quaternion.copy(_quat);
  }

  private buildStarfield(): THREE.Points {
    const count = 2600;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = [0xffffff, 0xcad8ff, 0xffe6bd, 0xffd1b3, 0xa5f3fc];
    let s = 13379001;
    const rand = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const r = 6000 + rand() * 6000;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(1 - 2 * rand());
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      _color.setHex(palette[Math.floor(rand() * palette.length)]);
      const dim = 0.55 + rand() * 0.45;
      col[i * 3] = _color.r * dim;
      col[i * 3 + 1] = _color.g * dim;
      col[i * 3 + 2] = _color.b * dim;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.78, depthWrite: false, fog: false })
    );
  }

  public syncState(params: {
    viewMode: ViewMode;
    isTitle: boolean;
    isPaused: boolean;
    sun: SunInfo;
    planets: PlanetInfo[];
    planetIndex: number;
    terrain: TerrainConfig;
    atmosphere: AtmosphereConfig;
    flora: FloraConfig;
    upgrades: Record<UpgradeId, number>;
    weapon: WeaponState;
    ammo: number;
    resources: ResourceBag;
    placedStructures: PlacedStructure[];
    buildMode: boolean;
    selectedStructureKind: StructureKind;
    dslBlocks: ShipBlockNode[];
    worldDeltas?: WorldDeltaStore;
    /** Wild creatures of each size to spawn, from the planet's ecology (roadmap item 18). */
    creatureCounts?: { small: number; medium: number; large: number };
  }): void {
    this.worldDeltas = params.worldDeltas;
    if (params.creatureCounts) this.creatureCounts = params.creatureCounts;
    this.currentBodies = params.planets;
    const sunChanged = !this.currentSun || this.currentSun.seed !== params.sun.seed;
    const prevMode = this.viewMode;
    const prevPlanetId = this.currentPlanet?.id;
    const planet = params.planets[params.planetIndex] ?? params.planets[0];
    const planetChanged = Boolean(planet && prevPlanetId !== planet.id);
    const genChanged =
      !this.activeTerrain ||
      JSON.stringify(this.activeTerrain) !== JSON.stringify(params.terrain) ||
      JSON.stringify(this.activeAtmosphere) !== JSON.stringify(params.atmosphere) ||
      JSON.stringify(this.activeFlora) !== JSON.stringify(params.flora);

    this.viewMode = params.viewMode;
    this.isTitle = params.isTitle;
    this.isPaused = params.isPaused;
    this.currentSun = params.sun;
    this.currentPlanet = planet ?? null;
    this.selectedPlanetIndex = params.planetIndex;
    this.upgrades = params.upgrades;
    this.weaponState = params.weapon;
    this.ammoCount = params.ammo;
    this.resources = params.resources;
    this.buildMode = params.buildMode;
    this.selectedStructureKind = params.selectedStructureKind;

    this.surfaceShip.updateUpgrades(params.upgrades);
    this.surfaceShip.updateDslBlocks(params.dslBlocks);
    this.interior.updateUpgrades(params.upgrades);
    this.weaponModel.updateTier(params.weapon.tier);

    if (prevMode !== params.viewMode && params.viewMode === 'cabin') {
      this.resetCabinSpawn(prevMode === 'surface');
    } else if (prevMode === 'cabin' && params.viewMode === 'surface') {
      this.resetSurfaceSpawnAtShipRamp();
    }

    if (sunChanged) {
      this.warpFlash = 1.0;
      this.rebuildOrbitSystem(params.sun, params.planets);
    }

    if (genChanged || sunChanged || planetChanged) {
      const keepPlayerPos = !sunChanged && !planetChanged && this.activeTerrain !== null;
      this.activeTerrain = { ...params.terrain, sculptGrid: params.terrain.sculptGrid?.slice() };
      this.activeAtmosphere = { ...params.atmosphere };
      this.activeFlora = { ...params.flora };
      if (planet) {
        this.rebuildSurfacePlanetoid(planet, params.terrain, params.atmosphere, params.flora, keepPlayerPos);
        this.updateCabinBackdrop(planet);
      }
    }

    const planetStructures = planet ? params.placedStructures.filter((s) => s.planetId === planet.id) : [];
    const sig = `${planet?.id ?? ''}:${planetStructures.map((s) => s.id).join(',')}:${genChanged ? this.elapsed : ''}`;
    if (sig !== this.lastStructuresSignature || genChanged) {
      this.lastStructuresSignature = sig;
      this.placedStructures = planetStructures;
      this.rebuildPlacedStructures(planetStructures, params.terrain);
    }

    this.syncBuildGhost();

    const showOrbit = this.isTitle || this.viewMode === 'orbit' || this.viewMode === 'atlas';
    this.orbitGroup.visible = showOrbit;
    this.surfaceGroup.visible = !this.isTitle && this.viewMode === 'surface';
    this.interior.root.visible = !this.isTitle && this.viewMode === 'cabin';
    this.starfieldPoints.visible = true;
    this.weaponModel.root.visible = !this.isTitle && this.viewMode === 'surface' && !this.buildMode;
    if (this.viewMode !== 'surface' || this.isTitle) this.tameLaserBeam.visible = false;

    if (this.viewMode === 'surface' && !this.isTitle) {
      const optics = computeAtmosphereOptics(params.atmosphere);
      const mistHorizon = new THREE.Color(optics.skyHorizonHex).lerp(new THREE.Color('#97c9c2'), 0.62);
      const mistZenith = new THREE.Color(optics.skyZenithHex).lerp(new THREE.Color('#1d445d'), 0.58);
      this.scene.background = mistZenith;
      this.scene.fog = new THREE.FogExp2(mistHorizon.getHex(), Math.min(0.0011, optics.fogDensity * 0.22));
      this.sunPointLight.intensity = 0;
      this.applyDaylight();
      this.hemiLight.color.set(optics.skyHorizonHex).lerp(new THREE.Color(0xffffff), 0.42);
    } else {
      this.scene.background = new THREE.Color(0x04070e);
      this.scene.fog = null;
      this.sunPointLight.intensity = this.viewMode === 'cabin' ? 1.5 : 3.9;
      this.keyLight.intensity = this.viewMode === 'cabin' ? 1.3 : 0.78;
      this.hemiLight.intensity = 0.72;
    }
  }

  /** Dims the surface lights toward night; never fully dark, so the player can still see. */
  public setDaylight(f: number): void {
    const next = Math.max(0, Math.min(1, Number.isFinite(f) ? f : 1));
    if (Math.abs(next - this.daylight) < 0.01) return;
    this.daylight = next;
    if (this.viewMode === 'surface' && !this.isTitle) this.applyDaylight();
  }

  private applyDaylight(): void {
    this.keyLight.intensity = 2.45 * (0.22 + 0.78 * this.daylight);
    this.hemiLight.intensity = 0.96 * (0.42 + 0.58 * this.daylight);
  }

  private syncBuildGhost(): void {
    if (!this.buildMode || this.viewMode !== 'surface') {
      if (this.buildGhost) this.buildGhost.visible = false;
      this.snapRing.visible = false;
      this.snapLinkLine.visible = false;
      this.elevDropLine.visible = false;
      return;
    }
    if (this.buildGhostKind !== this.selectedStructureKind || !this.buildGhost) {
      if (this.buildGhost) {
        this.surfaceGroup.remove(this.buildGhost);
        this.buildGhost.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const m = obj.material;
            if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
            else m?.dispose();
          }
        });
      }
      this.buildGhost = createStructureMesh(this.selectedStructureKind, true);
      this.buildGhostKind = this.selectedStructureKind;
      this.surfaceGroup.add(this.buildGhost);
    }
    this.buildGhost.visible = true;
  }

  private rebuildPlacedStructures(structures: PlacedStructure[], _terrain: TerrainConfig): void {
    this.clearGroup(this.structuresGroup);
    this.structureMeshes.clear();
    structures.forEach((s) => {
      const mesh = createStructureMesh(s.kind, false);
      mesh.userData.structureId = s.id;
      // Detect spherical unit vector (len ~ 1) vs legacy flat coords
      const len = Math.hypot(s.x, s.y, s.z);
      const elev = s.elevation ?? 0;
      if (len > 0.75 && len < 1.35) {
        this.placeObjectOnSphere(mesh, new THREE.Vector3(s.x, s.y, s.z), elev, s.rotationY);
      } else {
        const mappedDir = new THREE.Vector3(s.x, this.planetRadius, s.z).normalize();
        this.placeObjectOnSphere(mesh, mappedDir, elev, s.rotationY);
      }
      this.structureMeshes.set(s.id, mesh);
      this.structuresGroup.add(mesh);
    });
  }

  private clearGroup(g: THREE.Group, keep?: Set<THREE.Object3D>): void {
    const toRemove: THREE.Object3D[] = [];
    g.children.forEach((c) => {
      if (!keep || !keep.has(c)) toRemove.push(c);
    });
    toRemove.forEach((obj) => {
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.Points) {
          child.geometry?.dispose();
          const m = child.material;
          if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
          else m?.dispose();
        }
      });
      g.remove(obj);
    });
  }

  private rebuildOrbitSystem(sun: SunInfo, planets: PlanetInfo[]): void {
    this.clearGroup(this.orbitGroup);
    this.orbitPlanets = [];
    this.orbitAnimMaterials = [];

    const starRadius = Math.min(6.4, Math.max(3.4, 2.9 + sun.radiusSolar * 0.45)) * ORBIT_SCALE * 0.5;
    const starMat = createStarSurfaceMaterial(sun.colorHex, sun.coronaHex);
    this.orbitGroup.add(new THREE.Mesh(new THREE.SphereGeometry(starRadius, 28, 24), starMat));
    this.orbitAnimMaterials.push(starMat);

    const coronaMat = createCoronaHaloMaterial(sun.coronaHex);
    this.orbitGroup.add(new THREE.Mesh(new THREE.SphereGeometry(starRadius * 1.75, 24, 20), coronaMat));
    this.orbitAnimMaterials.push(coronaMat);

    this.sunPointLight.color.set(sun.colorHex);
    const aniso = this.renderer.capabilities.getMaxAnisotropy();

    planets.forEach((p, idx) => {
      // Moons are drawn around their parent below, not as separate orbits.
      if (p.parentId) return;
      const oDist = p.orbitDistance * ORBIT_SCALE;
      const pRad = p.radius * ORBIT_SCALE * 0.6;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 72; s++) {
        const a = (s / 72) * Math.PI * 2;
        pts.push(new THREE.Vector3(
          Math.cos(a) * oDist,
          Math.sin(a) * oDist * Math.sin(p.inclination),
          Math.sin(a) * oDist * (1 - p.eccentricity)
        ));
      }
      this.orbitGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({
            color: idx === this.selectedPlanetIndex ? 0xf59e0b : 0x475569,
            transparent: true,
            opacity: idx === this.selectedPlanetIndex ? 0.85 : 0.34,
          })
        )
      );

      const group = new THREE.Group();
      const mapTex = createPlanetMapTexture(p.seed, p.biome, aniso);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(pRad, 28, 20),
        new THREE.MeshStandardMaterial({ color: 0xffffff, map: mapTex, roughness: 0.72, metalness: 0.08 })
      );
      mesh.userData.planetIndex = idx;
      group.add(mesh);

      const optics = computeAtmosphereOptics(p.atmosphere);
      const atmo = new THREE.Mesh(
        new THREE.SphereGeometry(pRad * 1.14, 22, 16),
        createPlanetAtmosphereRimMaterial(optics.skyHorizonHex, 0.52 + p.atmosphere.density * 0.42)
      );
      group.add(atmo);

      let ring: THREE.Mesh | undefined;
      if (p.hasRings) {
        const rGeo = new THREE.RingGeometry(pRad * 1.38, pRad * 2.28, 48);
        rGeo.rotateX(Math.PI / 2);
        ring = new THREE.Mesh(
          rGeo,
          new THREE.MeshBasicMaterial({ color: p.ringColorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
        );
        ring.rotation.z = 0.25;
        group.add(ring);
      }

      for (let m = 0; m < p.moonCount; m++) {
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry((0.18 + m * 0.06) * ORBIT_SCALE * 0.55, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 })
        );
        const ma = m * 2.1 + idx;
        moon.position.set(
          Math.cos(ma) * (pRad + (1.15 + m * 0.55) * ORBIT_SCALE * 0.55),
          0.22 * ORBIT_SCALE * 0.5,
          Math.sin(ma) * (pRad + (1.15 + m * 0.55) * ORBIT_SCALE * 0.55)
        );
        group.add(moon);
      }

      this.orbitGroup.add(group);
      this.orbitPlanets.push({ index: idx, planet: p, group, mesh, ring, atmo });
    });

    const beltCount = 140;
    const belt = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.32 * ORBIT_SCALE * 0.42, 0),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.2 }),
      beltCount
    );
    const beltR = (14 + Math.max(2, planets.length - 2) * 5.2) * ORBIT_SCALE;
    for (let i = 0; i < beltCount; i++) {
      const a = (i / beltCount) * Math.PI * 2 + (i % 7) * 0.08;
      const r = beltR + (((i * 19) % 10) * 0.7 - 3.5) * ORBIT_SCALE;
      _dummy.position.set(Math.cos(a) * r, ((i * 13) % 10 - 5) * 0.25 * ORBIT_SCALE, Math.sin(a) * r);
      _dummy.rotation.set(i * 0.4, i * 0.7, 0);
      _dummy.scale.setScalar(0.55 + ((i * 37) % 10) * 0.14);
      _dummy.updateMatrix();
      belt.setMatrixAt(i, _dummy.matrix);
    }
    belt.computeBoundingSphere();
    this.orbitGroup.add(belt);
  }

  private rebuildSurfacePlanetoid(
    planet: PlanetInfo,
    terrain: TerrainConfig,
    atmo: AtmosphereConfig,
    flora: FloraConfig,
    keepPlayerPos: boolean
  ): void {
    // Each planet has its own size now. Re-seat the parked ship on the new sphere.
    this.planetRadius = planet.surfaceRadiusM ?? PLANET_RADIUS;
    this.surfaceShip.root.position.set(0, this.planetRadius, 0);
    this.shipShadow.position.set(0, this.planetRadius + 0.05, 0);
    const keep = new Set<THREE.Object3D>([
      this.miningBeam,
      this.tameLaserBeam,
      this.particleMesh,
      this.surfaceShip.root,
      this.shipShadow,
      this.structuresGroup,
      this.habitatsGroup,
      this.cratesGroup,
      this.creaturesGroup,
      this.projectilesGroup,
      this.snapRing,
      this.snapLinkLine,
      this.elevDropLine,
      this.guideLine,
    ]);
    if (this.buildGhost) keep.add(this.buildGhost);
    this.clearGroup(this.surfaceGroup, keep);
    this.clearGroup(this.habitatsGroup);
    this.clearGroup(this.cratesGroup);
    this.creatures.forEach((c) => c.handle.dispose());
    this.clearGroup(this.creaturesGroup);
    this.clearGroup(this.projectilesGroup);
    this.surfaceNodes = [];
    this.habitats = [];
    this.crates = [];
    this.creatures = [];
    this.projectiles = [];

    this.acousticProfile = computePlanetAcousticProfile(atmo, terrain.biome);
    const initCc = worldDirToChunk(this.playerDir);
    this.activeChunkKey = makeChunkKey(initCc.cx, initCc.cy, initCc.lx, initCc.ly);
    this.activeChunk = deriveLocalChunk(
      planet,
      initCc.cx,
      initCc.cy,
      initCc.lx,
      initCc.ly,
      this.currentSun?.temperatureK ?? 5778,
    );

    const pal = BIOME_PALETTES[terrain.biome];
    const optics = computeAtmosphereOptics(atmo);
    const aniso = this.renderer.capabilities.getMaxAnisotropy();

    // 1. Atmospheric Teal-to-Indigo Sky Dome enclosing the entire 20x planetoid
    const artZenith = new THREE.Color(optics.skyZenithHex).lerp(new THREE.Color('#1d445d'), 0.58);
    const artHorizon = new THREE.Color(optics.skyHorizonHex).lerp(new THREE.Color('#97c9c2'), 0.56);
    const artSunGlow = new THREE.Color(optics.sunGlowHex).lerp(new THREE.Color('#fef3c7'), 0.45);
    this.skyDomeMat = createAtmosphericSkyDomeMaterial(
      `#${artZenith.getHexString()}`,
      `#${artHorizon.getHexString()}`,
      `#${artSunGlow.getHexString()}`,
      optics.auroraHex,
      Math.min(0.45, atmo.cloudCover),
      atmo.auroraIntensity
    );
    this.surfaceGroup.add(new THREE.Mesh(new THREE.SphereGeometry(4800, 28, 18), this.skyDomeMat));

    // Distant visible Sun disk + luminous corona halo + majestic banded ringed gas giant in upper-right sky
    const sunColor = new THREE.Color(this.currentSun?.colorHex ?? '#fff4d6');
    const sunDisk = new THREE.Mesh(
      new THREE.SphereGeometry(210, 20, 14),
      new THREE.MeshBasicMaterial({ color: sunColor, fog: false })
    );
    // True sky (world types): the real star, a moon's parent and sibling planets where they actually are.
    const sky = skyBodies(planet, this.currentBodies, this.currentSun ?? { colorHex: '#fff4d6', radiusSolar: 1 }, this.elapsed);
    const skyStar = sky.find((b) => b.kind === 'star');
    if (skyStar) {
      sunDisk.position.set(skyStar.dir[0] * 4300, skyStar.dir[1] * 4300, skyStar.dir[2] * 4300);
      sunDisk.scale.setScalar(Math.min(2.4, Math.max(0.45, (skyStar.angularRadius * 4300) / 210)));
    } else {
      sunDisk.position.set(110 * 24, 108 * 24, -125 * 24);
    }
    this.surfaceGroup.add(sunDisk);

    const coronaCanvas = document.createElement('canvas');
    coronaCanvas.width = 128;
    coronaCanvas.height = 128;
    const cctx = coronaCanvas.getContext('2d');
    if (cctx) {
      const grad = cctx.createRadialGradient(64, 64, 12, 64, 64, 64);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, `#${sunColor.getHexString()}cc`);
      grad.addColorStop(0.65, `#${sunColor.getHexString()}33`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      cctx.fillStyle = grad;
      cctx.fillRect(0, 0, 128, 128);
    }
    const coronaTex = new THREE.CanvasTexture(coronaCanvas);
    const sunCorona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coronaTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    sunCorona.position.copy(sunDisk.position);
    sunCorona.scale.set(1250 * sunDisk.scale.x, 1250 * sunDisk.scale.x, 1);
    this.surfaceGroup.add(sunCorona);

    // Banded Gas Giant canvas texture (warm cream/peach/teal atmospheric bands)
    const ggCanvas = document.createElement('canvas');
    ggCanvas.width = 256;
    ggCanvas.height = 128;
    const gctx = ggCanvas.getContext('2d');
    if (gctx) {
      const gGrad = gctx.createLinearGradient(0, 0, 0, 128);
      gGrad.addColorStop(0.0, '#7ea8b8');
      gGrad.addColorStop(0.18, '#cbb59e');
      gGrad.addColorStop(0.32, '#f0d7b8');
      gGrad.addColorStop(0.46, '#b8c4c2');
      gGrad.addColorStop(0.62, '#e2c1a4');
      gGrad.addColorStop(0.78, '#7ea2b3');
      gGrad.addColorStop(1.0, '#4f6d82');
      gctx.fillStyle = gGrad;
      gctx.fillRect(0, 0, 256, 128);
      for (let s = 0; s < 14; s++) {
        gctx.fillStyle = s % 2 === 0 ? 'rgba(255,248,232,0.16)' : 'rgba(65,92,118,0.16)';
        gctx.fillRect(0, s * 9.5, 256, 3.5 + (s % 3));
      }
    }
    const ggTex = new THREE.CanvasTexture(ggCanvas);
    ggTex.colorSpace = THREE.SRGBColorSpace;

    const moonGroup = new THREE.Group();
    // The banded ringed giant only shows when a gas giant (or a moon's parent) is really in this sky.
    const skyGiant = sky.find((b) => b.kind === 'parent') ?? sky.find((b) => b.kind === 'sibling' && b.colorHex === '#d9c3a5');
    if (skyGiant) {
      moonGroup.position.set(skyGiant.dir[0] * 4000, skyGiant.dir[1] * 4000, skyGiant.dir[2] * 4000);
      moonGroup.scale.setScalar(Math.min(2.2, Math.max(0.2, (skyGiant.angularRadius * 4000) / 330)));
    } else {
      moonGroup.visible = false;
    }
    const moonSphere = new THREE.Mesh(
      new THREE.SphereGeometry(330, 32, 24),
      new THREE.MeshBasicMaterial({ map: ggTex, fog: false })
    );
    moonSphere.rotation.z = -0.22;
    moonGroup.add(moonSphere);

    const moonHalo = new THREE.Mesh(
      new THREE.SphereGeometry(368, 24, 18),
      new THREE.MeshBasicMaterial({
        color: '#b8ebe6',
        transparent: true,
        opacity: 0.28,
        side: THREE.BackSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    );
    moonGroup.add(moonHalo);

    // Multi-band translucent planetary rings
    [
      { inner: 415, outer: 510, op: 0.52, col: '#eadfce' },
      { inner: 525, outer: 625, op: 0.34, col: '#bddbe2' },
      { inner: 640, outer: 700, op: 0.2, col: '#dfeef2' },
    ].forEach((rb) => {
      const rMesh = new THREE.Mesh(
        new THREE.RingGeometry(rb.inner, rb.outer, 64),
        new THREE.MeshBasicMaterial({
          color: rb.col,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: rb.op,
          depthWrite: false,
          fog: false,
        })
      );
      rMesh.rotation.set(Math.PI * 0.42, 0.24, -0.34);
      moonGroup.add(rMesh);
    });
    this.surfaceGroup.add(moonGroup);

    // Other planets of the system as small discs at their real bearings.
    for (const b of sky) {
      if (b.kind === 'star' || b === skyGiant) continue;
      const r = Math.max(6, b.angularRadius * 4000);
      const disc = new THREE.Mesh(
        new THREE.SphereGeometry(r, 12, 8),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(b.colorHex), fog: false })
      );
      disc.position.set(b.dir[0] * 4000, b.dir[1] * 4000, b.dir[2] * 4000);
      this.surfaceGroup.add(disc);
    }

    // 2. Massive 20x Round Planetoid Terrain: High-precision Global Shell + Local 72x72 Sanctuary Cap!
    // (Using SphereGeometry/cap eliminates the 196m chord gap of coarse IcosahedronGeometry(1120,5) so zero floating objects!)
    const seaLevelY = terrain.seaLevel * 42 - 12;
    // Crisp faceted tri-tone low-poly mountain palette blended with biome identity
    const cBed = new THREE.Color('#2c5d63').lerp(new THREE.Color(pal.groundLow), 0.35);
    const cLow = new THREE.Color('#6f9687').lerp(new THREE.Color(pal.groundLow), 0.45);
    const cMid = new THREE.Color('#a48a94').lerp(new THREE.Color(pal.groundMid), 0.45);
    const cHigh = new THREE.Color('#778b9c').lerp(new THREE.Color(pal.groundHigh), 0.4);
    const cPeak = new THREE.Color('#b6b9be').lerp(new THREE.Color(pal.groundPeak), 0.35);
    const cCliff = new THREE.Color('#6a4f63');
    const cSnow = new THREE.Color(0xeef6ff);
    const cRiver = new THREE.Color(0x0ea5e9).lerp(new THREE.Color(0x0369a1), 0.45);
    const cArid = new THREE.Color(0xc29b62);
    const cWet = new THREE.Color(0x1f5f46);

    const colorVertex = (nx: number, ny: number, nz: number, h: number, outArr: Float32Array, idx: number) => {
      const hEpsX = samplePlanetoidHeight(nx + 0.012, ny, nz, terrain);
      const hEpsZ = samplePlanetoidHeight(nx, ny, nz + 0.012, terrain);
      const slope = Math.min(1, Math.hypot(hEpsX - h, hEpsZ - h) / 26);
      const absLat = Math.abs(ny);

      if (h < seaLevelY - 4) {
        _color.copy(cBed);
      } else if (h < seaLevelY + 10) {
        _color.lerpColors(cBed, cLow, Math.max(0, Math.min(1, (h - (seaLevelY - 4)) / 14)));
      } else if (h < 42) {
        _color.lerpColors(cLow, cMid, Math.max(0, Math.min(1, (h - 10) / 32)));
      } else if (h < 95) {
        _color.lerpColors(cMid, cHigh, Math.max(0, Math.min(1, (h - 42) / 53)));
      } else {
        _color.lerpColors(cPeak, cSnow, Math.max(0, Math.min(1, (h - 95) / 80)));
      }

      // Causal climate/hydrology tinting: polar ice (cold worlds), rain-shadow arid basins, wetlands & rivers
      const coldWorld = terrain.biome === 'cryo' || planet.tempC < 12;
      if (coldWorld && absLat > 0.78) {
        _color.lerp(cSnow, Math.min(0.68, (absLat - 0.78) * 3.1));
      } else if (h > seaLevelY + 2 && h < 58 && slope < 0.28) {
        const ridgeShadow = Math.max(0, hEpsX - h) * 0.035;
        if (ridgeShadow > 0.22) {
          _color.lerp(cArid, Math.min(0.32, ridgeShadow));
        } else if (h < seaLevelY + 18 && terrain.seaLevel > -0.1) {
          _color.lerp(cWet, 0.24);
        }
        if (Math.abs(Math.sin(nx * 19 + nz * 13) * Math.cos(nz * 11 - nx * 7)) > 0.91 && h < 26 && h > seaLevelY + 1) {
          _color.lerp(cRiver, 0.48);
        }
      }

      if (slope > 0.3 && h > seaLevelY) {
        _color.lerp(cCliff, Math.min(0.62, (slope - 0.3) * 0.85));
      }
      if (ny > 0.9985) {
        _color.lerp(cHigh, 0.25);
      }
      outArr[idx * 3] = _color.r;
      outArr[idx * 3 + 1] = _color.g;
      outArr[idx * 3 + 2] = _color.b;
    };

    const bump = createSurfaceBumpTexture(terrain.seed, aniso);
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      bumpMap: bump,
      bumpScale: 0.42,
      roughness: 0.86,
      metalness: 0.06,
      flatShading: true,
    });

    // 2a. Global 20x planetoid sphere (seamless continents, towering mountains & deep lakes across the entire globe)
    const planetGeo = new THREE.SphereGeometry(this.planetRadius, 72, 48);
    const posAttr = planetGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const len = Math.hypot(x, y, z) || 1;
      const nx = x / len;
      const ny = y / len;
      const nz = z / len;
      const h = samplePlanetoidHeight(nx, ny, nz, terrain);
      const polar = Math.acos(Math.max(-1, Math.min(1, ny)));
      // Slightly recess under the high-res local polar cap so zero z-fighting occurs
      const recess = polar < 0.34 ? -1.1 : 0;
      const r = this.planetRadius + h + recess;
      posAttr.setXYZ(i, nx * r, ny * r, nz * r);
      colorVertex(nx, ny, nz, h, colors, i);
    }
    planetGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    planetGeo.computeVertexNormals();
    const planetMesh = new THREE.Mesh(planetGeo, terrainMat);
    planetMesh.receiveShadow = true;
    this.surfaceGroup.add(planetMesh);

    // 2b. High-Resolution Local Sanctuary & Surrounding Valley Cap (72x72 exact height-sampled spherical grid, ~11m quads!)
    const capSegs = 68;
    const capSpan = 760; // covers ±380m around AETHER-01 cleanly (flat pad, rolling hills, nearby habitats, lake basin & flanking mountains)
    const capGeo = new THREE.PlaneGeometry(capSpan, capSpan, capSegs, capSegs);
    capGeo.rotateX(-Math.PI / 2);
    const cPos = capGeo.attributes.position as THREE.BufferAttribute;
    const cColors = new Float32Array(cPos.count * 3);
    for (let i = 0; i < cPos.count; i++) {
      const gx = cPos.getX(i);
      const gz = cPos.getZ(i);
      const len = Math.hypot(gx, this.planetRadius, gz) || 1;
      const nx = gx / len;
      const ny = this.planetRadius / len;
      const nz = gz / len;
      const h = samplePlanetoidHeight(nx, ny, nz, terrain);
      const edgeFrac = Math.max(Math.abs(gx), Math.abs(gz)) / (capSpan * 0.5);
      const skirt = edgeFrac > 0.92 ? -((edgeFrac - 0.92) / 0.08) * 14 : 0;
      const r = this.planetRadius + h + skirt;
      cPos.setXYZ(i, nx * r, ny * r, nz * r);
      colorVertex(nx, ny, nz, h, cColors, i);
    }
    capGeo.setAttribute('color', new THREE.BufferAttribute(cColors, 3));
    capGeo.computeVertexNormals();
    const capMesh = new THREE.Mesh(capGeo, terrainMat);
    capMesh.receiveShadow = true;
    this.surfaceGroup.add(capMesh);

    // Shimmering translucent turquoise lake / ocean sphere wrapped cleanly inside planetoid basins
    const seaR = this.planetRadius + seaLevelY;
    this.waterMat = null;
    if (seaR > this.planetRadius - 120) {
      if (terrain.biome === 'volcanic') {
        const seaMesh = new THREE.Mesh(
          new THREE.SphereGeometry(seaR, 48, 32),
          new THREE.MeshPhysicalMaterial({
            color: pal.waterHex,
            roughness: 0.32,
            metalness: 0.25,
            transparent: true,
            opacity: 0.92,
            emissive: new THREE.Color(0x9a3412),
            emissiveIntensity: 0.65,
          })
        );
        this.surfaceGroup.add(seaMesh);
      } else {
        this.waterMat = createShimmerWaterMaterial('#5ad2cc', '#1d667c', '#e6fbff');
        const seaMesh = new THREE.Mesh(new THREE.SphereGeometry(seaR, 56, 36), this.waterMat);
        this.surfaceGroup.add(seaMesh);
      }
    }

    // Glowing Fresnel atmosphere halo shell around the round planetoid
    const atmoHalo = new THREE.Mesh(
      new THREE.SphereGeometry(this.planetRadius * 1.13, 30, 22),
      createPlanetAtmosphereRimMaterial(optics.skyHorizonHex, 0.42 + atmo.density * 0.4)
    );
    this.surfaceGroup.add(atmoHalo);

    // High-altitude soft cloud shell
    const cloudMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(optics.skyHorizonHex).lerp(new THREE.Color(0xffffff), 0.72),
      transparent: true,
      opacity: Math.min(0.085, atmo.cloudCover * 0.1),
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.cloudShell = new THREE.Mesh(new THREE.SphereGeometry(this.planetRadius + 260, 24, 16), cloudMat);
    this.surfaceGroup.add(this.cloudShell);

    // Single majestic planetary ring curving dramatically across the sky
    if (planet.hasRings) {
      const rGeo = new THREE.RingGeometry(this.planetRadius * 1.42, this.planetRadius * 1.95, 72);
      rGeo.rotateX(Math.PI / 2.25);
      const rMesh = new THREE.Mesh(
        rGeo,
        new THREE.MeshBasicMaterial({
          color: planet.ringColorHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })
      );
      rMesh.rotation.z = 0.28;
      this.surfaceGroup.add(rMesh);
    }

    // 3. Rich Instanced Alien Forest & Trees (240+ around the entire globe!)
    const treeSpecs = generateSphericalFloraInstances(flora, terrain, 240);
    const trunkGeo =
      flora.style === 'crystalline'
        ? new THREE.CylinderGeometry(0.18, 0.42, 3.0, 5)
        : new THREE.CylinderGeometry(0.14, 0.34, 2.7, 7);
    trunkGeo.translate(0, 1.35, 0);

    const crownGeo =
      flora.style === 'spindle'
        ? new THREE.ConeGeometry(1.05, 3.0, 6)
        : flora.style === 'crystalline'
        ? new THREE.OctahedronGeometry(1.1, 0)
        : flora.style === 'coral'
        ? new THREE.DodecahedronGeometry(1.05, 0)
        : flora.style === 'fern'
        ? new THREE.ConeGeometry(1.65, 1.15, 7)
        : flora.style === 'bulb'
        ? new THREE.SphereGeometry(1.1, 10, 8)
        : new THREE.IcosahedronGeometry(1.45, 1);
    crownGeo.translate(0, 3.1, 0);

    const trunkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(flora.hue / 360, 0.3, 0.24),
      roughness: 0.9,
    });
    const crownColor = new THREE.Color().setHSL(flora.hue / 360, 0.62, 0.44);
    const accentColor = new THREE.Color().setHSL(flora.accentHue / 360, 0.78, 0.54);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.48,
      emissive: accentColor,
      emissiveIntensity: flora.bioluminescence * 0.58,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpecs.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeSpecs.length);
    const spread = 0.7 + (flora.branchAngle / 75) * 0.7;

    treeSpecs.forEach((sp, i) => {
      const d = _v1.set(sp.dir[0], sp.dir[1], sp.dir[2]).normalize();
      const r = this.planetRadius + sp.height - 0.35;
      _dummy.position.copy(d).multiplyScalar(r);
      _quat.setFromUnitVectors(WORLD_UP, d);
      _yawQuat.setFromAxisAngle(WORLD_UP, sp.rotationY);
      _quat.multiply(_yawQuat);
      _dummy.quaternion.copy(_quat);
      _dummy.scale.set(sp.scale * 0.92, sp.scale, sp.scale * 0.92);
      _dummy.updateMatrix();
      trunks.setMatrixAt(i, _dummy.matrix);

      _dummy.scale.set(sp.scale * spread, sp.scale * (0.9 + sp.variant * 0.14), sp.scale * spread);
      _dummy.updateMatrix();
      crowns.setMatrixAt(i, _dummy.matrix);

      _color.copy(crownColor).offsetHSL((sp.variant - 1) * 0.05, 0, (sp.variant - 1) * 0.05);
      crowns.setColorAt(i, _color);
    });
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    this.surfaceGroup.add(trunks, crowns);

    // 4. Rocky Terrain Boulders (65 across the globe for tactile relief)
    const boulderSpecs = generateSurfaceBoulders(terrain, 65);
    const boulders = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({ color: pal.groundHigh, roughness: 0.92, metalness: 0.1 }),
      boulderSpecs.length
    );
    boulderSpecs.forEach((b, i) => {
      const d = _v1.set(b.dir[0], b.dir[1], b.dir[2]).normalize();
      const r = this.planetRadius + b.height - 0.25;
      _dummy.position.copy(d).multiplyScalar(r);
      _quat.setFromUnitVectors(WORLD_UP, d);
      _dummy.quaternion.copy(_quat);
      _dummy.scale.set(b.scale * 1.2, b.scale * 0.72, b.scale);
      _dummy.updateMatrix();
      boulders.setMatrixAt(i, _dummy.matrix);
    });
    boulders.computeBoundingSphere();
    this.surfaceGroup.add(boulders);

    // 5. Airborne spores orbiting planetoid atmosphere
    const spCount = 150;
    const spPos = new Float32Array(spCount * 3);
    for (let i = 0; i < spCount; i++) {
      const th = Math.acos(1 - 2 * ((i * 0.6180339) % 1));
      const ph = i * 2.3999632;
      const r = this.planetRadius + 2.5 + (i % 9) * 1.4;
      spPos[i * 3] = r * Math.sin(th) * Math.cos(ph);
      spPos[i * 3 + 1] = r * Math.cos(th);
      spPos[i * 3 + 2] = r * Math.sin(th) * Math.sin(ph);
    }
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    this.sporePoints = new THREE.Points(
      spGeo,
      new THREE.PointsMaterial({ color: accentColor, map: coronaTex, size: 0.36, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.surfaceGroup.add(this.sporePoints);

    // 6. Super-Rich Abundant Ore Veins (42 mega-veins + glowing faceted crystal spires!)
    const nodeSpecs = generateSphericalResourceNodes(terrain, 42);
    const rockGeo = new THREE.DodecahedronGeometry(0.95, 0);
    const crystalGeo = new THREE.OctahedronGeometry(0.48, 0);
    const spireMatCyan = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });
    const spireMatAmethyst = new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: 0x9333ea,
      emissiveIntensity: 0.48,
      roughness: 0.16,
      metalness: 0.32,
      transparent: true,
      opacity: 0.86,
      flatShading: true,
    });
    // Place dramatic faceted crystal clusters overlooking the landing valley
    for (let sc = 0; sc < 14; sc++) {
      const ang = (sc / 14) * Math.PI * 2;
      const distR = 0.018 + (sc % 3) * 0.014;
      const cd = new THREE.Vector3(Math.cos(ang) * distR, 1, Math.sin(ang) * distR).normalize();
      const cluster = new THREE.Group();
      const shardCount = 3 + (sc % 3);
      for (let sh = 0; sh < shardCount; sh++) {
        const sMesh = new THREE.Mesh(
          new THREE.ConeGeometry(0.48 + (sh % 2) * 0.25, 2.4 + sh * 0.9, 5),
          (sc + sh) % 2 === 0 ? spireMatCyan : spireMatAmethyst
        );
        sMesh.position.set(Math.cos(sh * 2.1) * 0.55, 1.1 + sh * 0.35, Math.sin(sh * 2.1) * 0.55);
        sMesh.rotation.set((sh - 1) * 0.24, sh * 1.1, (sc % 2 === 0 ? 1 : -1) * 0.18);
        cluster.add(sMesh);
      }
      this.placeObjectOnSphere(cluster, cd, -0.25, ang);
      this.surfaceGroup.add(cluster);
    }
    const minedDeltaIds = collectSectorMutationIds(this.worldDeltas, planet.id, 'mine');
    nodeSpecs.forEach((ns) => {
      const resourceId = ns.isPrimary ? planet.primaryResource : planet.secondaryResource;
      const g = new THREE.Group();
      const rock = new THREE.Mesh(
        rockGeo,
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.25 })
      );
      rock.position.y = 0.35;
      rock.scale.set(1.22, 1.05, 1.08);
      g.add(rock);

      const crystalMat = new THREE.MeshStandardMaterial({
        color: ns.isPrimary ? 0xf59e0b : 0x22d3ee,
        emissive: ns.isPrimary ? 0xf59e0b : 0x06b6d4,
        emissiveIntensity: 0.72,
        roughness: 0.16,
        metalness: 0.5,
      });
      const crystalCount = ns.isPrimary ? 4 : 3;
      for (let c = 0; c < crystalCount; c++) {
        const cr = new THREE.Mesh(crystalGeo, crystalMat);
        const a = (c / crystalCount) * Math.PI * 2;
        cr.position.set(Math.cos(a) * 0.42, 0.92 + (c % 2) * 0.3, Math.sin(a) * 0.35);
        cr.rotation.set(0.32 * c, a, 0.2);
        cr.scale.set(0.75, ns.isPrimary ? 1.75 : 1.35, 0.75);
        g.add(cr);
      }
      const d = new THREE.Vector3(ns.dir[0], ns.dir[1], ns.dir[2]).normalize();
      this.placeObjectOnSphere(g, d, 0.08, ns.rotationY);
      g.scale.setScalar(ns.scale);
      this.surfaceGroup.add(g);

      const worldPos = d.clone().multiplyScalar(this.planetRadius + ns.height + 0.85);
      const isDepletedByDelta = minedDeltaIds.has(String(ns.id));
      if (isDepletedByDelta) {
        g.visible = false;
      }
      this.surfaceNodes.push({
        id: ns.id,
        isPrimary: ns.isPrimary,
        resourceId,
        mesh: g,
        remaining: isDepletedByDelta ? 0 : ns.maxAmount,
        maxAmount: ns.maxAmount,
        pos: worldPos,
      });
    });

    // 7. Small Lootable Supply Crates scattered across the planetoid
    const crateSpecs = generateSupplyCrates(terrain, 14);
    crateSpecs.forEach((cs) => {
      const g = createSupplyCrateMesh(cs.variant);
      const d = new THREE.Vector3(cs.dir[0], cs.dir[1], cs.dir[2]).normalize();
      this.placeObjectOnSphere(g, d, -0.04, cs.rotationY);
      g.scale.setScalar(cs.scale);
      this.cratesGroup.add(g);
      this.crates.push({
        id: cs.id,
        opened: false,
        mesh: g,
        pos: g.position.clone(),
      });
    });

    // 7b. Animal Habitats: Caves, Burrow Nests, Flora Groves, Ridge Roosts, Lakeshore Reefs
    const habSpecs = generatePlanetHabitats(terrain, terrain.biome, planet.primaryResource, planet.secondaryResource, 12);
    habSpecs.forEach((hs) => {
      const hg = new THREE.Group();
      const accent = new THREE.Color(hs.accentHex);
      if (hs.kind === 'cave_den') {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(6.8, 2.3, 8, 16, Math.PI),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92, flatShading: true })
        );
        arch.position.y = 0.2;
        hg.add(arch);
        const core = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.6, 0),
          new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85 })
        );
        core.position.y = 2.6;
        hg.add(core);
      } else if (hs.kind === 'burrow_nest') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(4.4, 0.72, 7, 16),
          new THREE.MeshStandardMaterial({ color: 0x785a32, roughness: 0.95 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.35;
        hg.add(ring);
        for (let e = 0; e < 3; e++) {
          const egg = new THREE.Mesh(
            new THREE.SphereGeometry(0.68, 10, 8),
            new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.45, roughness: 0.25 })
          );
          const ea = (e / 3) * Math.PI * 2;
          egg.scale.set(0.82, 1.25, 0.82);
          egg.position.set(Math.cos(ea) * 1.35, 0.75, Math.sin(ea) * 1.35);
          hg.add(egg);
        }
      } else if (hs.kind === 'flora_grove') {
        const pool = new THREE.Mesh(
          new THREE.CylinderGeometry(5.5, 6.2, 0.35, 16),
          new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.32, roughness: 0.4 })
        );
        pool.position.y = 0.12;
        hg.add(pool);
        for (let t = 0; t < 4; t++) {
          const ta = (t / 4) * Math.PI * 2;
          const spire = new THREE.Mesh(
            new THREE.ConeGeometry(1.15, 5.8, 6),
            new THREE.MeshStandardMaterial({ color: 0x166534, emissive: accent, emissiveIntensity: 0.4 })
          );
          spire.position.set(Math.cos(ta) * 4.2, 2.9, Math.sin(ta) * 4.2);
          hg.add(spire);
        }
      } else if (hs.kind === 'ridge_roost') {
        for (let p = 0; p < 3; p++) {
          const pa = (p / 3) * Math.PI * 2;
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.8, 1.5, 7.5 + p * 1.5, 6),
            new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
          );
          pillar.position.set(Math.cos(pa) * 3.8, 3.5, Math.sin(pa) * 3.8);
          hg.add(pillar);
        }
      } else {
        const coral = new THREE.Mesh(
          new THREE.TorusKnotGeometry(2.4, 0.45, 36, 6),
          new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.55, roughness: 0.3 })
        );
        coral.position.y = 2.2;
        hg.add(coral);
      }

      // Vertical soft locator beacon ring so player spots habitats across the 20x expanse
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 18, 8),
        new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.22, depthWrite: false })
      );
      beacon.position.y = 9;
      hg.add(beacon);

      const hd = new THREE.Vector3(hs.dir[0], hs.dir[1], hs.dir[2]).normalize();
      this.placeObjectOnSphere(hg, hd, -0.85, 0);
      this.habitatsGroup.add(hg);
      this.habitats.push({ spec: hs, mesh: hg, pos: hg.position.clone(), discovered: false });
    });

    // 8. Rich Alien Ecosystem: 2 Large Parents with Swarms of Organically Growing Babies + Wild Fauna!
    // Danger grows with distance: the planet's threat tier scales the wildlife.
    const threat = threatProfile(planet, this.currentSun?.spectralClass ?? 'G');
    const wildSpecs = applyThreatToCreatures(
      generatePlanetCreatures(
        terrain.seed,
        terrain.biome,
        planet.primaryResource,
        planet.secondaryResource,
        this.creatureCounts.small,
        this.creatureCounts.medium,
        this.creatureCounts.large
      ),
      threat
    );
    const broodSpecs = generateParentBabySwarms(
      terrain.seed,
      terrain.biome,
      planet.primaryResource,
      planet.secondaryResource,
      1000,
      2,
      6
    );
    const allCreatureSpecs: Array<CreatureSpec & { brood?: BroodCreatureMeta }> = [...broodSpecs, ...wildSpecs];
    const killedDeltaIds = collectSectorMutationIds(this.worldDeltas, planet.id, 'kill');
    const tamedDeltaIds = collectSectorMutationIds(this.worldDeltas, planet.id, 'tame');
    const takenDeltaIds = collectSectorMutationIds(this.worldDeltas, planet.id, 'take');
    allCreatureSpecs.forEach((spec, idx) => {
      const handle = createCreatureMesh(spec);
      const assignedHab = this.habitats[idx % Math.max(1, this.habitats.length)];
      const dir = new THREE.Vector3(spec.spawnDir[0], spec.spawnDir[1], spec.spawnDir[2]).normalize();
      if (!spec.brood) {
        if (idx === broodSpecs.length) dir.set(0.011, 0.9999, -0.004).normalize();
        else if (idx === broodSpecs.length + 1) dir.set(-0.014, 0.9998, 0.009).normalize();
        else if (assignedHab) {
          const jx = ((idx * 17) % 10 - 5) * 0.003;
          const jz = ((idx * 29) % 10 - 5) * 0.003;
          dir.set(assignedHab.spec.dir[0] + jx, assignedHab.spec.dir[1], assignedHab.spec.dir[2] + jz).normalize();
        }
      }
      const fwd = new THREE.Vector3(1, 0, 0).cross(dir).normalize();
      this.placeObjectOnSphere(handle.root, dir, 0, 0);
      handle.root.scale.setScalar(spec.scale);
      this.creaturesGroup.add(handle.root);
      const specKey = String(spec.id);
      const deadByDelta = killedDeltaIds.has(specKey);
      const tamedByDelta = tamedDeltaIds.has(specKey);
      const takenByDelta = takenDeltaIds.has(specKey);
      if (deadByDelta) {
        handle.root.visible = false;
      }
      const entry: CreatureEntry = {
        spec,
        handle,
        dir,
        fwd,
        hp: deadByDelta ? 0 : spec.maxHp,
        alive: !deadByDelta,
        tamed: tamedByDelta,
        takeLocked: takenByDelta,
        leadingToHabitatId: null,
        habitatId: assignedHab?.spec.id,
        soundReaction: 'calm',
        wanderTimer: 2 + (idx % 4),
        attackCooldown: 1.5,
        aggroed: false,
        brood: spec.brood ? { ...spec.brood } : undefined,
      };
      if (tamedByDelta) {
        const collar = new THREE.Mesh(
          new THREE.TorusGeometry(spec.tier === 'large' ? 1.5 : 0.85, 0.08, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0x34d399 })
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.y = spec.tier === 'large' ? 2.4 : 1.3;
        handle.root.add(collar);
        entry.collarMesh = collar;
      }
      this.creatures.push(entry);
    });

    if (!keepPlayerPos) {
      this.resetSurfaceSpawnAtShipRamp();
    }
  }

  private updateCabinBackdrop(planet: PlanetInfo): void {
    const mat = this.interior.planetBackdrop.material as THREE.MeshStandardMaterial;
    mat.map?.dispose();
    mat.map = createPlanetMapTexture(planet.seed, planet.biome, this.renderer.capabilities.getMaxAnisotropy());
    mat.color.setHex(0xffffff);
    mat.needsUpdate = true;
  }

  private spawnBurst(origin: THREE.Vector3, count = 8): void {
    const up = _v2.copy(origin).normalize();
    for (let i = 0; i < count; i++) {
      const idx = this.particleCursor % this.PARTICLE_COUNT;
      this.particleCursor++;
      this.particlePos[idx * 3] = origin.x;
      this.particlePos[idx * 3 + 1] = origin.y;
      this.particlePos[idx * 3 + 2] = origin.z;
      this.particleVel[idx * 3] = (Math.random() - 0.5) * 6 + up.x * 2.5;
      this.particleVel[idx * 3 + 1] = (Math.random() - 0.5) * 6 + up.y * 2.5;
      this.particleVel[idx * 3 + 2] = (Math.random() - 0.5) * 6 + up.z * 2.5;
      this.particleLife[idx] = 0.42 + Math.random() * 0.3;
    }
  }

  private findClosestNode(playerWorldPos: THREE.Vector3): SurfaceNodeEntry | null {
    let best: SurfaceNodeEntry | null = null;
    let bestDist = 11.5;
    for (const node of this.surfaceNodes) {
      if (node.remaining <= 0) continue;
      const d = node.pos.distanceTo(playerWorldPos);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  private moveTangent(dir: THREE.Vector3, fwd: THREE.Vector3, moveVec: THREE.Vector3, dist: number): void {
    if (dist <= 0.0001) return;
    const prevDir = _v2.copy(dir);
    dir.addScaledVector(moveVec, dist / this.planetRadius).normalize();
    _quat.setFromUnitVectors(prevDir, dir);
    fwd.applyQuaternion(_quat).normalize();
    const dot = fwd.dot(dir);
    fwd.addScaledVector(dir, -dot).normalize();
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    if (this.warpFlash > 0) this.warpFlash = Math.max(0, this.warpFlash - dt * 1.8);
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.scanPulseTimer > 0) this.scanPulseTimer = Math.max(0, this.scanPulseTimer - dt);

    for (const mat of this.orbitAnimMaterials) mat.uniforms.uTime.value = this.elapsed;
    for (const entry of this.orbitPlanets) {
      const p = entry.planet;
      // Kepler ellipse: planets speed up near periapsis (orbitalMechanics v2).
      const { angle, radius } = orbitalState(p, this.elapsed);
      const oDist = radius * ORBIT_SCALE;
      entry.group.position.set(
        Math.cos(angle) * oDist,
        Math.sin(angle) * oDist * Math.sin(p.inclination),
        Math.sin(angle) * oDist
      );
      entry.mesh.rotation.y += dt * 0.25;
      if (entry.ring) entry.ring.rotation.z = 0.25 + Math.sin(this.elapsed * 0.2) * 0.02;
    }

    if (this.skyDomeMat) this.skyDomeMat.uniforms.uTime.value = this.elapsed;
    if (this.waterMat) this.waterMat.uniforms.uTime.value = this.elapsed;
    if (this.cloudShell) this.cloudShell.rotation.y += dt * 0.012;
    if (this.sporePoints) this.sporePoints.rotation.y += dt * 0.018;
    this.surfaceShip.animate(this.elapsed);
    this.interior.animate(this.elapsed, dt);

    this.structuresGroup.traverse((obj) => {
      if (obj.userData?.spin) obj.rotation.y += dt * 1.8;
    });
    this.cratesGroup.traverse((obj) => {
      if (obj.userData?.spin) obj.rotation.y += dt * 2.4;
    });

    if (this.isTitle) {
      const a = this.elapsed * 0.14 + 0.55;
      this.camera.position.set(
        Math.cos(a) * 44 * ORBIT_SCALE,
        (16 + Math.sin(this.elapsed * 0.25) * 4) * ORBIT_SCALE,
        Math.sin(a) * 44 * ORBIT_SCALE
      );
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(6 * ORBIT_SCALE, 0, -4 * ORBIT_SCALE);
      return;
    }
    if (this.isPaused) return;

    const lkx = this.lookStick.x;
    const lky = this.lookStick.y;

    // === 20x EXPANDED ORBIT VIEW ===
    if (this.viewMode === 'orbit') {
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.orbitYaw += dt * 1.1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.orbitYaw -= dt * 1.1;
      this.orbitYaw -= lkx * dt * 1.65;
      // REVERSED right thumbstick UP/DOWN
      this.orbitPitch = Math.max(-0.45, Math.min(1.25, this.orbitPitch - lky * dt * 1.1));
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.targetOrbitDist = Math.max(140, this.targetOrbitDist - dt * 28 * ORBIT_SCALE);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.targetOrbitDist = Math.min(2400, this.targetOrbitDist + dt * 28 * ORBIT_SCALE);
      this.targetOrbitDist = Math.max(140, Math.min(2400, this.targetOrbitDist - this.moveStick.y * dt * 30 * ORBIT_SCALE));
      this.orbitYaw += this.moveStick.x * dt * 0.65;

      this.orbitDist = THREE.MathUtils.damp(this.orbitDist, this.targetOrbitDist, 6, dt);
      // A selected moon frames its parent planet.
      const selectedBody = this.currentBodies[this.selectedPlanetIndex];
      const target = (
        this.orbitPlanets.find((ep) => ep.index === this.selectedPlanetIndex) ??
        this.orbitPlanets.find((ep) => ep.planet.id === selectedBody?.parentId)
      )?.group.position;
      const cx = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      const cy = Math.sin(this.orbitPitch) * this.orbitDist;
      const cz = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      _v1.set(cx, cy, cz);
      if (target) _v1.add(target).multiplyScalar(0.5);
      this.camera.position.lerp(_v1, 1 - Math.exp(-5 * dt));
      this.camera.up.set(0, 1, 0);
      if (target) this.camera.lookAt(_v2.copy(target).multiplyScalar(0.38));
      else this.camera.lookAt(0, 0, 0);
      return;
    }

    // === SMALL ROUND PLANETOID SURFACE VIEW ===
    if (this.viewMode === 'surface' && this.activeTerrain) {
      const yawDelta =
        ((this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) ? 1.65 : 0) -
        (this.keys.has('ArrowRight') ? 1.65 : 0) -
        lkx * 2.2;
      if (Math.abs(yawDelta) > 0.0001) {
        _yawQuat.setFromAxisAngle(this.playerDir, yawDelta * dt);
        this.playerFwd.applyQuaternion(_yawQuat).normalize();
      }
      // REVERSED right thumbstick UP/DOWN: pushing stick UP (+lky) looks UP (+playerPitch)
      this.playerPitch = Math.max(-0.82, Math.min(0.92, this.playerPitch + lky * 1.45 * dt));

      _right.crossVectors(this.playerFwd, this.playerDir).normalize();
      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.heldActions.has('sprint');
      const seaLevelY = this.activeTerrain.seaLevel * 42 - 12;
      const curH = samplePlanetoidHeight(this.playerDir.x, this.playerDir.y, this.playerDir.z, this.activeTerrain);
      const polarAng = Math.acos(Math.max(-1, Math.min(1, this.playerDir.y)));
      const speed = this.locomotionMode === 'fly' ? 44.0 : sprinting ? 22.0 : 13.5;

      let moveF = this.moveStick.y;
      let moveR = this.moveStick.x;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
      if (this.keys.has('KeyD')) moveR += 1;
      if (this.keys.has('KeyA')) moveR -= 1;
      const mag = Math.hypot(moveF, moveR);
      if (mag > 1) {
        moveF /= mag;
        moveR /= mag;
      }

      // Sample slope ahead to enforce scalable vs unscalable cliffs!
      let curSlopeDeg = 0;
      if (mag > 0.04) {
        _forward.copy(this.playerFwd).multiplyScalar(moveF).addScaledVector(_right, moveR).normalize();
        const prevDirX = this.playerDir.x;
        const prevDirY = this.playerDir.y;
        const prevDirZ = this.playerDir.z;

        const aheadDir = this.playerDir.clone().addScaledVector(_forward, 4.0 / this.planetRadius).normalize();
        const aheadH = samplePlanetoidHeight(aheadDir.x, aheadDir.y, aheadDir.z, this.activeTerrain);
        const rise = aheadH - curH;
        const slopeDeg = (Math.atan2(Math.abs(rise), 4.0) * 180) / Math.PI;
        curSlopeDeg = rise > 0 ? slopeDeg : 0;

        const zoneCheck = classifyTerrainZone(
          curH,
          seaLevelY,
          curSlopeDeg,
          polarAng,
          this.locomotionMode === 'fly',
          this.upgrades.atmosShield >= 2
        );
        const moveScale = zoneCheck.scalable ? zoneCheck.movementMult : 0;
        if (moveScale > 0) {
          this.moveTangent(this.playerDir, this.playerFwd, _forward, mag * speed * moveScale * dt);
        }

        // Solid collision blocking against walls, closed doors, furniture, machinery & ship hull
        const resolved = resolveSphereCollisions(
          [this.playerDir.x, this.playerDir.y, this.playerDir.z],
          this.playerAlt - 1.85,
          0.52,
          this.placedStructures,
          this.openDoorIds,
          this.planetRadius,
          true
        );
        this.playerDir.set(resolved[0], resolved[1], resolved[2]);
        const movedSq = (this.playerDir.x - prevDirX) ** 2 + (this.playerDir.y - prevDirY) ** 2 + (this.playerDir.z - prevDirZ) ** 2;
        if (movedSq > 1e-8 && this.locomotionMode === 'walk' && this.playerGrounded) {
          this.headBobPhase += mag * dt * (sprinting ? 11.5 : 8.5);
          this.stepAudioTimer -= dt;
          if (this.stepAudioTimer <= 0) {
            this.stepAudioTimer = sprinting ? 0.28 : 0.42;
            cosmosAudio.playFootstep(false);
          }
        }
      }

      const activeZoneReport = classifyTerrainZone(
        samplePlanetoidHeight(this.playerDir.x, this.playerDir.y, this.playerDir.z, this.activeTerrain),
        seaLevelY,
        curSlopeDeg,
        Math.acos(Math.max(-1, Math.min(1, this.playerDir.y))),
        this.locomotionMode === 'fly',
        this.upgrades.atmosShield >= 2
      );

      // O(1) lazy active chunk streaming: only recompute on chunk boundary crossings
      if (this.currentPlanet) {
        const cc = worldDirToChunk(this.playerDir);
        const ck = makeChunkKey(cc.cx, cc.cy, cc.lx, cc.ly);
        if (ck !== this.activeChunkKey || !this.activeChunk) {
          this.activeChunkKey = ck;
          this.activeChunk = deriveLocalChunk(
            this.currentPlanet,
            cc.cx,
            cc.cy,
            cc.lx,
            cc.ly,
            this.currentSun?.temperatureK ?? 5778,
          );
        }
      }

      // Gravity / Jetpack flight (20x ceiling up to 290m to scale giant mountain peaks!)
      const gravityG = this.currentPlanet?.gravityG ?? 1;
      const gravity = 17.5 * Math.max(0.4, Math.min(1.65, gravityG));
      const solarBonus = this.placedStructures.filter((s) => s.kind === 'solar_array').length * 4;

      if (this.locomotionMode === 'fly') {
        const upHeld = this.keys.has('Space') || this.heldActions.has('thrustUp');
        const downHeld = this.keys.has('KeyC') || this.heldActions.has('thrustDown');
        let targetVy = 0;
        if (upHeld && this.suitEnergy > 2) {
          targetVy = 26.0;
          this.suitEnergy = Math.max(0, this.suitEnergy - dt * 8);
          this.thrusterAudioTimer -= dt;
          if (this.thrusterAudioTimer <= 0) {
            this.thrusterAudioTimer = 0.24;
            cosmosAudio.playThruster();
          }
        } else if (downHeld) {
          targetVy = -26.0;
        } else {
          this.suitEnergy = Math.max(0, Math.min(100, this.suitEnergy - dt * (1.2 - Math.min(1.0, solarBonus * 0.2))));
        }
        this.playerVelY = THREE.MathUtils.damp(this.playerVelY, targetVy, 8, dt);
        this.playerAlt = Math.max(1.85, Math.min(290, this.playerAlt + this.playerVelY * dt));
        this.playerGrounded = this.playerAlt <= 1.95;
      } else {
        this.suitEnergy = Math.min(100, this.suitEnergy + dt * (16 + solarBonus));
        if (this.playerGrounded) this.coyoteTimer = 0.12;
        else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        if (!this.playerGrounded || this.playerVelY > 0) {
          this.playerVelY -= gravity * dt;
          this.playerAlt += this.playerVelY * dt;
        }
        if (this.playerAlt <= 1.85) {
          this.playerAlt = 1.85;
          this.playerVelY = 0;
          this.playerGrounded = true;
        } else {
          this.playerGrounded = false;
        }
      }

      const groundR = this.planetRadius + samplePlanetoidHeight(this.playerDir.x, this.playerDir.y, this.playerDir.z, this.activeTerrain);
      const bobY = this.locomotionMode === 'walk' && this.playerGrounded && mag > 0.08 ? Math.sin(this.headBobPhase) * 0.06 : 0;
      const playerWorldPos = this.playerDir.clone().multiplyScalar(groundR + this.playerAlt + bobY);

      this.camera.position.copy(playerWorldPos);
      this.camera.up.copy(this.playerDir);
      const lookDir = _v1
        .copy(this.playerFwd)
        .multiplyScalar(Math.cos(this.playerPitch))
        .addScaledVector(this.playerDir, Math.sin(this.playerPitch))
        .normalize();
      this.camera.lookAt(playerWorldPos.clone().addScaledVector(lookDir, 10));

      this.weaponModel.animate(dt, this.elapsed, this.playerGrounded ? mag : 0.25);

      // Hold Fire button or click weapon
      if (this.heldActions.has('fire')) {
        this.fireWeaponOnce();
      }

      // Build Mode ghost preview with Auto-Locking Panel Snap, Elevation & 3D Lock Guides
      if (this.buildMode && this.buildGhost) {
        const aimDist = 8.8;
        const rawGhostDir = this.playerDir.clone().addScaledVector(this.playerFwd, aimDist / this.planetRadius).normalize();
        this.buildAimDir.copy(rawGhostDir);

        const snap = resolveBuildPlacement({
          rawDir: [rawGhostDir.x, rawGhostDir.y, rawGhostDir.z],
          kind: this.selectedStructureKind,
          existing: this.placedStructures,
          planetRadius: this.planetRadius,
          elevationOffset: this.buildElevation,
          manualRotY: this.buildTargetRotY,
          autoSnap: this.autoSnapEnabled,
          autoLevel: this.autoLevelEnabled,
        });

        const ghostDir = new THREE.Vector3(snap.dir[0], snap.dir[1], snap.dir[2]).normalize();
        const ghostH = samplePlanetoidHeight(ghostDir.x, ghostDir.y, ghostDir.z, this.activeTerrain);
        this.buildTargetDir.copy(ghostDir);
        this.buildAppliedRotY = snap.rotationY;
        this.buildResolvedElevation = snap.elevation;
        this.buildSnapped = snap.snapped;
        this.buildSnapLabel = snap.snapLabel;
        this.buildStoryLevel = snap.storyLevel;
        this.buildTargetPos.copy(ghostDir).multiplyScalar(this.planetRadius + ghostH + snap.elevation);
        this.placeObjectOnSphere(this.buildGhost, ghostDir, snap.elevation, snap.rotationY);

        const flatX = ghostDir.x * this.planetRadius;
        const flatZ = ghostDir.z * this.planetRadius;
        const check = isPlacementValid(
          flatX,
          flatZ,
          this.selectedStructureKind,
          this.placedStructures.map((s) => ({
            x: s.x * this.planetRadius,
            z: s.z * this.planetRadius,
            kind: s.kind,
          })),
          this.resources
        );
        const valid = check.valid && !snap.duplicateBlocked;
        this.buildValid = valid;
        this.buildReason = snap.duplicateBlocked
          ? 'Socket occupied'
          : !check.valid
          ? check.reason
          : snap.snapped
          ? snap.snapLabel
          : snap.snapLabel;

        const tint = !valid ? 0xf43f5e : snap.snapped ? 0x34d399 : 0x22d3ee;
        this.buildGhost.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
            obj.material.color.setHex(tint);
          }
        });

        // Show pulsing lock ring + link line when auto-snapped
        if (snap.snapped && snap.anchorDir) {
          this.snapRing.visible = true;
          this.snapRing.position.copy(this.buildTargetPos).addScaledVector(ghostDir, 0.14);
          _quat.setFromUnitVectors(WORLD_UP, ghostDir);
          this.snapRing.quaternion.copy(_quat);
          const ringScale = 1 + Math.sin(this.elapsed * 8) * 0.14;
          this.snapRing.scale.set(ringScale, 1, ringScale);
          (this.snapRing.material as THREE.MeshBasicMaterial).color.setHex(tint);

          const aDir = new THREE.Vector3(snap.anchorDir[0], snap.anchorDir[1], snap.anchorDir[2]).normalize();
          const aH = samplePlanetoidHeight(aDir.x, aDir.y, aDir.z, this.activeTerrain);
          const anchorWorld = aDir.multiplyScalar(this.planetRadius + aH + snap.anchorElevation + 0.35);
          const ghostWorld = this.buildTargetPos.clone().addScaledVector(ghostDir, 0.35);
          const posAttr = this.snapLinkLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          posAttr.setXYZ(0, anchorWorld.x, anchorWorld.y, anchorWorld.z);
          posAttr.setXYZ(1, ghostWorld.x, ghostWorld.y, ghostWorld.z);
          posAttr.needsUpdate = true;
          (this.snapLinkLine.material as THREE.LineBasicMaterial).color.setHex(tint);
          this.snapLinkLine.visible = true;
        } else {
          this.snapRing.visible = false;
          this.snapLinkLine.visible = false;
        }

        // Vertical drop-line down to terrain when elevated above ground
        if (Math.abs(snap.elevation) > 0.18) {
          const groundPos = ghostDir.clone().multiplyScalar(this.planetRadius + ghostH);
          const dAttr = this.elevDropLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          dAttr.setXYZ(0, groundPos.x, groundPos.y, groundPos.z);
          dAttr.setXYZ(1, this.buildTargetPos.x, this.buildTargetPos.y, this.buildTargetPos.z);
          dAttr.needsUpdate = true;
          this.elevDropLine.visible = true;
        } else {
          this.elevDropLine.visible = false;
        }
      } else {
        this.snapRing.visible = false;
        this.snapLinkLine.visible = false;
        this.elevDropLine.visible = false;
      }

      // Animate placed airlock doors smoothly open/closed
      for (const [sid, grp] of this.structureMeshes.entries()) {
        const isOpen = this.openDoorIds.has(sid);
        grp.traverse((child) => {
          if (child.userData?.doorLeaf) {
            const targetY = isOpen ? 2.85 : 1.09;
            child.position.y += (targetY - child.position.y) * Math.min(1, dt * 6);
          }
        });
      }

      // Renewable ore vein natural regeneration over time
      if (this.currentPlanet) {
        const renew = getPlanetRenewableTraits(this.currentPlanet);
        if (renew.isRenewable && renew.regrowPerSec > 0) {
          for (const node of this.surfaceNodes) {
            if (node.remaining < node.maxAmount) {
              node.remaining = Math.min(node.maxAmount, node.remaining + node.maxAmount * renew.regrowPerSec * dt);
              if (node.remaining > 1 && !node.mesh.visible) node.mesh.visible = true;
            }
          }
        }
      }

      // Evaluate base enclosure protection (blocks weather hazards & creature attacks!)
      const shipWorldPos = this.surfaceShip.root.position;
      const distShip = playerWorldPos.distanceTo(shipWorldPos);
      const shelterReport = evaluateBaseProtection(
        [this.playerDir.x, this.playerDir.y, this.playerDir.z],
        this.placedStructures,
        this.planetRadius,
        false
      );
      const inSafeZone = distShip < 12 || shelterReport.isEnclosed;

      // Check nearby interactive prompts: ship ramp, airlock door, bed/medpod, supply crate
      const nearCrate = this.crates.find((c) => !c.opened && c.pos.distanceTo(playerWorldPos) < 5.5);
      const nearDoor = this.placedStructures.find((s) => {
        if (s.kind !== 'wall_door') return false;
        const m = this.structureMeshes.get(s.id);
        return m ? m.position.distanceTo(playerWorldPos) < 4.8 : false;
      });
      const nearBed = this.placedStructures.find((s) => {
        if (s.kind !== 'decor_bed' && s.kind !== 'med_pod') return false;
        const m = this.structureMeshes.get(s.id);
        return m ? m.position.distanceTo(playerWorldPos) < 4.8 : false;
      });

      if (!this.buildMode && distShip < 10.2 && this.playerAlt < 4.5 && playerWorldPos.z > -0.5) {
        this.currentPrompt = {
          id: 'board_ship',
          label: 'AETHER-01 Airlock Ramp',
          actionLabel: 'Enter Ship',
          keyHint: 'E',
          kind: 'enter_ship',
        };
      } else if (!this.buildMode && nearDoor) {
        const isOpen = this.openDoorIds.has(nearDoor.id);
        this.currentPrompt = {
          id: `door_${nearDoor.id}`,
          label: 'Airlock Door',
          actionLabel: isOpen ? 'Close Door' : 'Open Door',
          keyHint: 'E',
          kind: 'door',
        };
      } else if (!this.buildMode && nearBed) {
        this.currentPrompt = {
          id: `bed_${nearBed.id}`,
          label: nearBed.kind === 'med_pod' ? 'Auto-Medbay Pod' : 'Crew Sleeping Bunk',
          actionLabel: nearBed.kind === 'med_pod' ? 'Full Heal & Rest' : 'Rest & Recover',
          keyHint: 'E',
          kind: 'bed',
        };
      } else if (!this.buildMode && nearCrate) {
        this.currentPrompt = {
          id: `crate_${nearCrate.id}`,
          label: 'Salvage Supply Crate',
          actionLabel: 'Open Crate',
          keyHint: 'E',
          kind: 'crate',
        };
      } else if (!this.buildMode) {
        const nearGalactic = this.placedStructures.find((s) => {
          if (s.kind !== 'base_beacon' && s.kind !== 'warp_gate' && s.kind !== 'colony_nexus') return false;
          const sp = new THREE.Vector3(s.x, s.y, s.z).normalize().multiplyScalar(this.planetRadius);
          return sp.distanceTo(playerWorldPos) < 5.5;
        });
        if (nearGalactic) {
          const galKind: 'base_beacon' | 'warp_gate' | 'colony_nexus' =
            nearGalactic.kind === 'warp_gate'
              ? 'warp_gate'
              : nearGalactic.kind === 'colony_nexus'
              ? 'colony_nexus'
              : 'base_beacon';
          this.currentPrompt = {
            id: `gal_${nearGalactic.id}`,
            label:
              galKind === 'warp_gate'
                ? 'Planetary Warp Gate'
                : galKind === 'colony_nexus'
                ? 'Colony Nexus Hub'
                : 'Base Map Beacon',
            actionLabel: 'Open Planet & Galaxy Map',
            keyHint: 'E',
            kind: galKind,
          };
        } else {
          this.currentPrompt = null;
        }
      } else {
        this.currentPrompt = null;
      }

      // Mining beam
      const closest = this.buildMode ? null : this.findClosestNode(playerWorldPos);
      const mineRequested = (this.keys.has('KeyE') && !this.currentPrompt) || this.heldActions.has('mine');
      const isMining = Boolean(closest && mineRequested);
      if (closest && isMining) {
        this.miningBeam.visible = true;
        const beamStart = playerWorldPos.clone().addScaledVector(_right, 0.36).addScaledVector(this.playerDir, -0.28);
        this.miningBeam.position.copy(beamStart);
        this.miningBeam.lookAt(closest.pos);
        this.miningBeam.scale.set(1, 1, beamStart.distanceTo(closest.pos));
        this.mineCooldown -= dt;
        if (this.mineCooldown <= 0) {
          this.mineCooldown = 0.22;
          const amount = Math.max(1, Math.round(3 + this.upgrades.miningLaser));
          closest.remaining = Math.max(0, closest.remaining - amount);
          this.spawnBurst(closest.pos, 6);
          const depleted = closest.remaining <= 0;
          if (depleted) closest.mesh.visible = false;
          this.callbacks.onMineTick?.(closest.id, closest.resourceId, depleted);
        }
      } else {
        this.miningBeam.visible = false;
        this.mineCooldown = 0;
      }

      // Compute live planetary noise level (dB) based on player actions & atmosphere acoustics
      this.playerNoiseDb = computePlayerNoiseDb(
        {
          moving: mag > 0.06,
          sprinting,
          flying: this.locomotionMode === 'fly',
          mining: isMining,
          firing: this.elapsed - this.lastShotTime < 0.75 || this.heldActions.has('fire'),
          building: this.buildMode,
        },
        this.acousticProfile
      );

      // Find nearest animal habitat
      let nearestHab: HabitatEntry | null = null;
      let nearestHabDist = Infinity;
      for (const h of this.habitats) {
        const hd = h.pos.distanceTo(playerWorldPos);
        if (hd < nearestHabDist) {
          nearestHabDist = hd;
          nearestHab = h;
        }
      }

      // Step Creatures (habitat defense, sound reactivity, TAKE nest-guide trail, TAME proximity lock!)
      let aimedCreature: CombatTargetHUD | null = null;
      this.aimedCreatureRef = null;
      let aimedBestDot = 0.92;
      let nearbyHostiles = 0;
      let activeGuideLine = false;
      let activeGuideHabitatName = '';

      for (const c of this.creatures) {
        if (!c.alive) continue;
        const cPos = c.handle.root.position;
        const dist = cPos.distanceTo(playerWorldPos);
        const homeHab = this.habitats.find((h) => h.spec.id === c.habitatId);
        const reaction = evaluateCreatureSoundReaction(c.spec, this.playerNoiseDb, dist, this.acousticProfile);
        c.soundReaction = reaction.reaction;

        const canAggro =
          !c.tamed &&
          !c.leadingToHabitatId &&
          (c.spec.aggression === 'hostile' ||
            c.spec.aggression === 'apex' ||
            (c.spec.aggression === 'territorial' && dist < 16) ||
            reaction.reaction === 'defend_habitat');
        if (canAggro && dist < Math.max(24, reaction.hearingRadius * 0.45) && !inSafeZone) {
          c.aggroed = true;
        }
        if (c.tamed || c.leadingToHabitatId) c.aggroed = false;
        if (c.aggroed && dist < 30) nearbyHostiles++;

        let moving = false;
        if (c.leadingToHabitatId) {
          const targetHab = this.habitats.find((h) => h.spec.id === c.leadingToHabitatId);
          if (targetHab) {
            const habDir = _forward.set(targetHab.spec.dir[0], targetHab.spec.dir[1], targetHab.spec.dir[2]).normalize();
            const dHab = cPos.distanceTo(targetHab.pos);
            activeGuideHabitatName = targetHab.spec.name;

            // Draw glowing amber guide line directly from animal to its habitat!
            const lAttr = this.guideLine.geometry.getAttribute('position') as THREE.BufferAttribute;
            const pStart = cPos.clone().addScaledVector(c.dir, 1.8);
            const pEnd = targetHab.pos.clone().addScaledVector(habDir, 3.0);
            lAttr.setXYZ(0, pStart.x, pStart.y, pStart.z);
            lAttr.setXYZ(1, pEnd.x, pEnd.y, pEnd.z);
            lAttr.needsUpdate = true;
            this.guideLine.visible = true;
            activeGuideLine = true;

            if (dHab > 9) {
              const toHab = _v2.copy(habDir).sub(c.dir);
              toHab.addScaledVector(c.dir, -toHab.dot(c.dir)).normalize();
              this.moveTangent(c.dir, c.fwd, toHab, c.spec.speed * 1.15 * dt);
              c.fwd.copy(toHab);
              moving = true;
            } else {
              if (!targetHab.discovered) {
                targetHab.discovered = true;
                this.spawnBurst(targetHab.pos.clone().addScaledVector(habDir, 2.5), 24);
                cosmosAudio.playPickup();
                this.callbacks.onHabitatDiscovered?.(targetHab.spec);
              }
              c.leadingToHabitatId = null;
            }
          } else {
            c.leadingToHabitatId = null;
          }
        } else if (c.tamed) {
          c.wanderTimer -= dt;
          if (dist > 14 && dist < 44) {
            const toP = _forward.copy(this.playerDir).sub(c.dir);
            toP.addScaledVector(c.dir, -toP.dot(c.dir)).normalize();
            this.moveTangent(c.dir, c.fwd, toP, c.spec.speed * 0.72 * dt);
            c.fwd.copy(toP);
            moving = true;
          } else {
            if (c.wanderTimer <= 0) {
              c.wanderTimer = 3.0 + Math.random() * 3.5;
              const turn = (Math.random() - 0.5) * 1.8;
              _yawQuat.setFromAxisAngle(c.dir, turn);
              c.fwd.applyQuaternion(_yawQuat).normalize();
            }
            this.moveTangent(c.dir, c.fwd, c.fwd, c.spec.speed * 0.25 * dt);
            moving = true;
          }
        } else if (c.aggroed && !inSafeZone && dist > 3.2 && dist < 34) {
          const toP = _forward.copy(this.playerDir).sub(c.dir);
          toP.addScaledVector(c.dir, -toP.dot(c.dir)).normalize();
          this.moveTangent(c.dir, c.fwd, toP, c.spec.speed * reaction.speedMult * dt);
          c.fwd.copy(toP);
          moving = true;
        } else if (reaction.reaction === 'flee_to_nest' && homeHab && dist < 42) {
          const habDir = _forward.set(homeHab.spec.dir[0], homeHab.spec.dir[1], homeHab.spec.dir[2]).normalize();
          const toHab = _v2.copy(habDir).sub(c.dir);
          if (toHab.lengthSq() > 1e-6) {
            toHab.addScaledVector(c.dir, -toHab.dot(c.dir)).normalize();
            this.moveTangent(c.dir, c.fwd, toHab, c.spec.speed * 1.35 * dt);
            c.fwd.copy(toHab);
            moving = true;
          }
        } else if (reaction.reaction === 'curious' && dist < 36 && dist > 7) {
          const toP = _forward.copy(this.playerDir).sub(c.dir);
          toP.addScaledVector(c.dir, -toP.dot(c.dir)).normalize();
          this.moveTangent(c.dir, c.fwd, toP, c.spec.speed * 0.35 * dt);
          c.fwd.copy(toP);
          moving = true;
        } else {
          c.wanderTimer -= dt;
          if (c.wanderTimer <= 0) {
            c.wanderTimer = 2.5 + Math.random() * 3.5;
            const turn = (Math.random() - 0.5) * 2.2;
            _yawQuat.setFromAxisAngle(c.dir, turn);
            c.fwd.applyQuaternion(_yawQuat).normalize();
          }
          if (c.spec.aggression === 'passive' && dist < 6) {
            const away = _forward.copy(c.dir).sub(this.playerDir);
            away.addScaledVector(c.dir, -away.dot(c.dir)).normalize();
            this.moveTangent(c.dir, c.fwd, away, c.spec.speed * 1.3 * dt);
            c.fwd.copy(away);
            moving = true;
          } else {
            this.moveTangent(c.dir, c.fwd, c.fwd, c.spec.speed * 0.45 * dt);
            moving = true;
          }
        }

        const cResolved = resolveSphereCollisions(
          [c.dir.x, c.dir.y, c.dir.z],
          0.3,
          c.spec.tier === 'large' ? 1.25 : 0.65,
          this.placedStructures,
          this.openDoorIds,
          this.planetRadius,
          true
        );
        c.dir.set(cResolved[0], cResolved[1], cResolved[2]);

        const ch = samplePlanetoidHeight(c.dir.x, c.dir.y, c.dir.z, this.activeTerrain);
        c.handle.root.position.copy(c.dir).multiplyScalar(this.planetRadius + ch);
        _quat.setFromUnitVectors(WORLD_UP, c.dir);
        const rightC = _v2.crossVectors(c.dir, c.fwd).normalize();
        const basis = new THREE.Matrix4().makeBasis(rightC, c.dir, c.fwd);
        c.handle.root.quaternion.setFromRotationMatrix(basis);
        c.handle.hpBarBg.quaternion.copy(this.camera.quaternion).premultiply(c.handle.root.quaternion.clone().invert());
        c.handle.hpBarFill.quaternion.copy(c.handle.hpBarBg.quaternion);
        c.handle.animate(this.elapsed, moving, c.hp / c.spec.maxHp, dt);
        if (c.collarMesh) {
          c.collarMesh.rotation.z = this.elapsed * 2.2;
        }

        // Hostile creature attacks player
        if (!c.tamed && !c.leadingToHabitatId && c.aggroed && !inSafeZone && dist < 18) {
          c.attackCooldown -= dt;
          if (c.attackCooldown <= 0) {
            c.attackCooldown = c.spec.tier === 'large' ? 2.4 : c.spec.tier === 'medium' ? 1.9 : 1.5;
            const dmg = 3 + c.spec.attackLevel * 2.2;
            if (c.spec.attackStyle === 'spit' || c.spec.attackStyle === 'plasma_arc' || dist > 6.5) {
              const pDir = playerWorldPos.clone().sub(cPos).normalize();
              const mesh = new THREE.Mesh(
                this.projGeo,
                new THREE.MeshBasicMaterial({ color: c.spec.aggression === 'apex' ? 0xf43f5e : 0xf97316 })
              );
              const start = cPos.clone().addScaledVector(c.dir, c.spec.tier === 'large' ? 2.6 : 1.2);
              mesh.position.copy(start);
              this.projectilesGroup.add(mesh);
              this.projectiles.push({
                mesh,
                pos: start,
                vel: pDir.multiplyScalar(22),
                life: 1.5,
                fromPlayer: false,
                damage: dmg,
                armorPierce: 0.1,
                attackerName: c.spec.name,
              });
            } else {
              this.callbacks.onPlayerDamaged?.(dmg, c.spec.name, c.spec.attackStyle);
            }
          }
        }

        // Real-time Organic Growth for Baby Swarm Members + Follow Parent Herding
        if (c.brood?.role === 'baby' && c.alive) {
          if (c.brood.growthProgress < 1) {
            const gs = advanceOrganicGrowth(c.brood.growthProgress, c.brood.growthRatePerSec, dt, 1.0);
            c.brood.growthProgress = gs.growthProgress;
            c.brood.growthStage = gs.stage;
            c.handle.root.scale.setScalar(c.brood.baseScale * gs.scaleFactor);
          }
          const parentEntry = this.creatures.find((p) => p.spec.id === c.brood?.parentId && p.alive);
          if (parentEntry) {
            const distToParent = c.dir.distanceTo(parentEntry.dir) * this.planetRadius;
            if (distToParent > 11) {
              const towardParent = parentEntry.dir.clone().sub(c.dir).normalize();
              c.dir.addScaledVector(towardParent, (dt * 3.8) / this.planetRadius).normalize();
              this.placeObjectOnSphere(c.handle.root, c.dir, 0, Math.atan2(towardParent.x, towardParent.z));
            }
          }
        }

        // Active Reticle Targeting: INFINITE RANGE for Tame Laser (any distance!)
        const aimVec = cPos.clone().addScaledVector(c.dir, c.spec.tier === 'large' ? 2.1 : 1.0).sub(playerWorldPos).normalize();
        const dot = aimVec.dot(lookDir);
        if (dot > aimedBestDot && dot > 0.88) {
          aimedBestDot = dot;
          this.aimedCreatureRef = c;
          const evalTT = evaluateTameTakeState(c.spec, dist, this.playerNoiseDb, c.hp / c.spec.maxHp, Boolean(c.takeLocked));
          const babyCount = c.brood?.role === 'parent' ? collectUntamedBabiesForParent(this.creatures, c.spec.id).length : 0;
          aimedCreature = {
            id: c.spec.id,
            name: c.tamed ? `${c.spec.name} (Tamed)` : c.spec.name,
            tier: c.spec.tier,
            aggression: c.tamed ? 'passive' : c.spec.aggression,
            aggressionLevel: c.tamed ? 1 : c.spec.aggressionLevel,
            attackLevel: c.spec.attackLevel,
            defenseLevel: c.spec.defenseLevel,
            hp: Math.max(0, Math.round(c.hp)),
            maxHp: c.spec.maxHp,
            distance: Math.round(dist),
            proximityRadius: getTameTakeProximity(c.spec.tier),
            inProximity: evalTT.inRange,
            tamePotentialPct: evalTT.tamePotentialPct,
            // TAME laser works from ANY distance (unless takeLocked!)
            canTame: !c.tamed && !c.takeLocked,
            canTake: evalTT.canTake && !c.tamed,
            takeLocked: Boolean(c.takeLocked),
            leadingToNest: Boolean(c.leadingToHabitatId),
            habitatName: homeHab?.spec.name,
            soundReaction: c.soundReaction,
            broodRole: c.brood?.role,
            growthStage: c.brood?.growthStage,
            growthPct: c.brood ? Math.round(c.brood.growthProgress * 100) : undefined,
            babyCount,
          };
        }
      }
      if (!activeGuideLine) this.guideLine.visible = false;

      // INFINITE-RANGE TAME LASER: Works from ANY distance! Taming a Parent adopts ALL its babies too!
      const tameHeld = (this.keys.has('KeyT') || this.heldActions.has('tame')) && !this.buildMode;
      const targetToTame = this.aimedCreatureRef;
      const laserAllowed = targetToTame
        ? canFireTameLaserAt({
            alive: targetToTame.alive,
            tamed: Boolean(targetToTame.tamed),
            takeLocked: Boolean(targetToTame.takeLocked),
          }).allowed
        : false;

      let tameLaserActive = false;
      let tameLaserTargetName = '';
      let tameLaserDistM = 0;

      if (tameHeld && targetToTame && laserAllowed) {
        const beamStart = playerWorldPos.clone().addScaledVector(lookDir, 1.4).addScaledVector(WORLD_UP, -0.25);
        const beamEnd = targetToTame.handle.root.position.clone().addScaledVector(targetToTame.dir, targetToTame.spec.tier === 'large' ? 2.2 : 0.9);
        this.tameLaserBeam.visible = true;
        this.tameLaserBeam.position.copy(beamStart);
        this.tameLaserBeam.lookAt(beamEnd);
        const bDist = beamStart.distanceTo(beamEnd);
        this.tameLaserBeam.scale.set(1 + Math.sin(this.elapsed * 22) * 0.25, 1 + Math.sin(this.elapsed * 22) * 0.25, bDist);
        tameLaserActive = true;
        tameLaserTargetName = targetToTame.spec.name;
        tameLaserDistM = Math.round(bDist);

        if (this.tamingCreatureId !== targetToTame.spec.id) {
          this.tamingCreatureId = targetToTame.spec.id;
          this.tamingProgressSec = 0;
          this.tamingDurationSec = getTameDurationSec(targetToTame.spec);
          this.tamingTargetName = targetToTame.spec.name;
        }
        const quietBoost = 0.85 + (1 - this.playerNoiseDb / 100) * 0.75;
        this.tamingProgressSec += dt * quietBoost;

        if (this.tamingProgressSec >= this.tamingDurationSec) {
          const markTamed = (entry: CreatureEntry, packBonusCount = 0) => {
            entry.tamed = true;
            entry.aggroed = false;
            entry.hp = entry.spec.maxHp;
            if (!entry.collarMesh) {
              const collar = new THREE.Mesh(
                new THREE.TorusGeometry(entry.spec.tier === 'large' ? 1.5 : 0.85, 0.08, 8, 24),
                new THREE.MeshBasicMaterial({ color: 0x34d399 })
              );
              collar.rotation.x = Math.PI / 2;
              collar.position.y = entry.spec.tier === 'large' ? 2.4 : 1.3;
              entry.handle.root.add(collar);
              entry.collarMesh = collar;
            }
            this.spawnBurst(entry.handle.root.position.clone().addScaledVector(entry.dir, 1.2), 14);
            this.callbacks.onCreatureTamed?.(entry.spec, packBonusCount);
          };

          // Pack-taming: if this is a Parent, automatically tame ALL of its babies too!
          const kids =
            targetToTame.brood?.role === 'parent'
              ? collectUntamedBabiesForParent(this.creatures, targetToTame.spec.id)
              : [];
          markTamed(targetToTame, kids.length);
          for (const kid of kids) {
            markTamed(kid, -1);
          }
          cosmosAudio.playPickup();
          this.tamingCreatureId = null;
          this.tamingProgressSec = 0;
          this.tamingDurationSec = 0;
          this.tamingTargetName = '';
        }
      } else {
        this.tameLaserBeam.visible = false;
        if (this.tamingProgressSec > 0) {
          this.tamingProgressSec = Math.max(0, this.tamingProgressSec - dt * 1.4);
          if (this.tamingProgressSec <= 0.02) {
            this.tamingCreatureId = null;
            this.tamingDurationSec = 0;
            this.tamingTargetName = '';
          }
        }
      }

      // Automated AEGIS Defense Turrets shoot nearby aggroed/hostile creatures
      this.turretCooldown -= dt;
      if (this.turretCooldown <= 0) {
        const turrets = this.placedStructures.filter((s) => s.kind === 'defense_turret');
        for (const t of turrets) {
          const tPos = new THREE.Vector3(t.x, t.y, t.z).normalize().multiplyScalar(this.planetRadius + 2.0);
          const threat = this.creatures.find(
            (c) => c.alive && (c.spec.aggression === 'hostile' || c.spec.aggression === 'apex' || c.aggroed) && c.handle.root.position.distanceTo(tPos) < 28
          );
          if (threat) {
            this.turretCooldown = 1.1;
            const pDir = threat.handle.root.position.clone().sub(tPos).normalize();
            const mesh = new THREE.Mesh(this.projGeo, new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
            mesh.position.copy(tPos);
            this.projectilesGroup.add(mesh);
            this.projectiles.push({
              mesh, pos: tPos, vel: pDir.multiplyScalar(54), life: 1.0,
              fromPlayer: true, damage: 22, armorPierce: 0.4, attackerName: 'AEGIS Turret',
            });
            break;
          }
        }
      }

      // Step projectiles & hit detection
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life -= dt;
        pr.pos.addScaledVector(pr.vel, dt);
        pr.mesh.position.copy(pr.pos);
        let remove = pr.life <= 0;

        if (!remove && pr.fromPlayer) {
          for (const c of this.creatures) {
            if (!c.alive) continue;
            const hitR = c.spec.tier === 'large' ? 3.2 : c.spec.tier === 'medium' ? 2.0 : 1.3;
            const center = c.handle.root.position.clone().addScaledVector(c.dir, hitR * 0.5);
            if (pr.pos.distanceTo(center) < hitR) {
              const isCrit = Math.random() < getWeaponStats(this.weaponState).critChance;
              const dmg = computeDamageAgainst(pr.damage, pr.armorPierce, c.spec.defenseLevel, isCrit);
              c.hp -= dmg;
              c.aggroed = true;
              c.handle.hitFlash();
              this.spawnBurst(pr.pos, 8);
              if (c.hp <= 0) {
                c.alive = false;
                c.handle.root.visible = false;
                this.spawnBurst(center, 18);
                cosmosAudio.playPickup();
                this.callbacks.onCreatureDefeated?.(c.spec);
              }
              remove = true;
              break;
            }
          }
        } else if (!remove && !pr.fromPlayer) {
          if (pr.pos.distanceTo(playerWorldPos) < 1.8) {
            this.callbacks.onPlayerDamaged?.(pr.damage, pr.attackerName, 'projectile');
            this.spawnBurst(pr.pos, 6);
            remove = true;
          }
        }

        if (remove) {
          this.projectilesGroup.remove(pr.mesh);
          (pr.mesh.material as THREE.Material).dispose();
          this.projectiles.splice(i, 1);
        }
      }

      if (this.elapsed - this.lastTargetEmit > 0.12) {
        this.lastTargetEmit = this.elapsed;
        this.callbacks.onTargetCreature?.(aimedCreature);
        if (closest) {
          this.callbacks.onTargetNode?.({
            id: closest.id,
            kind: 'ore',
            label: closest.resourceId,
            resourceId: closest.resourceId,
            distance: Math.round(closest.pos.distanceTo(playerWorldPos)),
            remaining: closest.remaining,
            maxAmount: closest.maxAmount,
            isMining,
          });
        } else {
          this.callbacks.onTargetNode?.(null);
        }
      }

      if (this.elapsed - this.lastTelemetryEmit > 0.14) {
        this.lastTelemetryEmit = this.elapsed;

        // Build live player-oriented minimap telemetry (UP = player forward)
        const mapRadiusM = 140;
        const fwdTan = _forward.copy(this.playerFwd);
        fwdTan.addScaledVector(this.playerDir, -fwdTan.dot(this.playerDir)).normalize();
        const rightTan = _right.crossVectors(fwdTan, this.playerDir).normalize();
        const projectToMap = (worldPos: THREE.Vector3): [number, number] => {
          const delta = _v1.copy(worldPos).sub(playerWorldPos);
          const rx = delta.dot(rightTan) / mapRadiusM;
          const ry = -delta.dot(fwdTan) / mapRadiusM;
          const d = Math.hypot(rx, ry);
          if (d > 0.92) return [(rx / d) * 0.92, (ry / d) * 0.92];
          return [rx, ry];
        };

        const shipPos = this.surfaceShip.root.position;
        const shipDistM = shipPos.distanceTo(playerWorldPos);
        const [shipRelX, shipRelY] = projectToMap(shipPos);

        const blips: MinimapBlip[] = [];
        let resourceCount = 0;
        for (const n of this.surfaceNodes) {
          if (n.remaining <= 0) continue;
          resourceCount++;
          const [bx, by] = projectToMap(n.pos);
          blips.push({ x: bx, y: by, kind: n.isPrimary ? 'resource' : 'resource_secondary' });
        }
        for (const h of this.habitats) {
          const [bx, by] = projectToMap(h.pos);
          blips.push({ x: bx, y: by, kind: 'habitat', label: h.spec.name });
        }
        let parentCount = 0;
        let babyCount = 0;
        for (const c of this.creatures) {
          if (!c.alive) continue;
          const [bx, by] = projectToMap(c.handle.root.position);
          if (c.tamed) {
            blips.push({ x: bx, y: by, kind: 'tamed' });
          } else if (c.brood?.role === 'parent') {
            parentCount++;
            blips.push({ x: bx, y: by, kind: 'parent', label: c.spec.name });
          } else if (c.brood?.role === 'baby') {
            babyCount++;
            blips.push({ x: bx, y: by, kind: 'baby' });
          }
        }
        const minimapData: MinimapTelemetry = {
          playerHeadingRad: Math.atan2(fwdTan.x, fwdTan.z),
          shipDistM,
          shipRelX,
          shipRelY,
          radiusMeters: mapRadiusM,
          blips,
          resourceCount,
          parentCount,
          babyCount,
        };

        this.callbacks.onTelemetry?.({
          locomotionMode: this.locomotionMode,
          altitude: Math.max(0, this.playerAlt - 1.85),
          roomName: '',
          energy: Math.round(this.suitEnergy),
          inSafeZone,
          sprinting,
          prompt: this.currentPrompt,
          buildValid: this.buildValid,
          buildReason: this.buildReason,
          buildSnapped: this.buildSnapped,
          buildSnapLabel: this.buildSnapLabel,
          buildElevation: Number(this.buildResolvedElevation.toFixed(2)),
          buildStoryLevel: this.buildStoryLevel,
          buildRotationDeg: Math.round(((this.buildAppliedRotY * 180) / Math.PI) % 360),
          autoSnapEnabled: this.autoSnapEnabled,
          autoLevelEnabled: this.autoLevelEnabled,
          nearbyHostiles,
          playerDir: [this.playerDir.x, this.playerDir.y, this.playerDir.z],
          buildAimDir: [this.buildAimDir.x, this.buildAimDir.y, this.buildAimDir.z],
          tameProgress: this.tamingDurationSec > 0 ? Math.min(1, this.tamingProgressSec / this.tamingDurationSec) : 0,
          tameTargetName: this.tamingTargetName,
          tameTargetDuration: this.tamingDurationSec,
          noiseDb: this.playerNoiseDb,
          acousticLabel: this.acousticProfile.label,
          acousticMultiplier: this.acousticProfile.multiplier,
          zoneLabel: activeZoneReport.zoneLabel,
          slopeDeg: activeZoneReport.slopeDeg,
          scalable: activeZoneReport.scalable,
          inDeepWater: activeZoneReport.inDeepWater,
          traversabilityLabel: activeZoneReport.traversabilityLabel,
          nearestHabitatName: nearestHab ? nearestHab.spec.name : undefined,
          nearestHabitatDist: nearestHab ? Math.round(nearestHabDist) : undefined,
          nearestHabitatKind: nearestHab ? HABITAT_META[nearestHab.spec.kind].label : undefined,
          activeGuideHabitatName: activeGuideHabitatName || undefined,
          scannerPulseActive: this.scanPulseTimer > 0,
          chunkKey: this.activeChunk?.chunkKey,
          causalBiomeLabel: this.activeChunk?.causalBiomeLabel,
          biomeReason: this.activeChunk?.biomeReason,
          moisturePct: this.activeChunk ? Math.round(this.activeChunk.moisture * 100) : undefined,
          rainShadowPct: this.activeChunk ? Math.round(this.activeChunk.rainShadow * 100) : undefined,
          isRiver: this.activeChunk?.isRiver,
          isLake: this.activeChunk?.isLake,
          floraLabel: this.activeChunk?.flora.label,
          floraStyle: this.activeChunk?.flora.style,
          floraReason: this.activeChunk?.flora.reason,
          floraArmored: this.activeChunk?.flora.armored,
          floraCrystalline: this.activeChunk?.flora.crystalline,
          calorieDensity: this.activeChunk?.flora.calorieDensity,
          faunaSummary: this.activeChunk?.fauna.summary,
          habitatTags: this.activeChunk?.habitatTags,
          deltaCount: this.currentPlanet ? countSectorDeltas(this.worldDeltas, this.currentPlanet.id) : 0,
          generatorVersion: GENERATOR_VERSION,
          tameLaserActive,
          tameLaserTargetName: tameLaserTargetName || undefined,
          tameLaserDistM: tameLaserActive ? tameLaserDistM : undefined,
          minimapData,
        });
      }

      // Spark particle update
      let dirty = false;
      for (let i = 0; i < this.PARTICLE_COUNT; i++) {
        if (this.particleLife[i] <= 0) continue;
        dirty = true;
        this.particleLife[i] -= dt;
        if (this.particleLife[i] <= 0) {
          _dummy.position.set(0, -300, 0);
          _dummy.scale.setScalar(0.001);
        } else {
          this.particlePos[i * 3] += this.particleVel[i * 3] * dt;
          this.particlePos[i * 3 + 1] += this.particleVel[i * 3 + 1] * dt;
          this.particlePos[i * 3 + 2] += this.particleVel[i * 3 + 2] * dt;
          _dummy.position.set(this.particlePos[i * 3], this.particlePos[i * 3 + 1], this.particlePos[i * 3 + 2]);
          _dummy.scale.setScalar(Math.max(0.05, this.particleLife[i] * 1.4));
        }
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
      }
      if (dirty) this.particleMesh.instanceMatrix.needsUpdate = true;
      return;
    }

    // === SHIP CABIN INTERIOR VIEW ===
    if (this.viewMode === 'cabin') {
      if (this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) this.cabinYaw += 1.45 * dt;
      if (this.keys.has('ArrowRight')) this.cabinYaw -= 1.45 * dt;
      this.cabinYaw -= lkx * 2.0 * dt;
      // REVERSED right thumbstick UP/DOWN
      this.cabinPitch = Math.max(-0.55, Math.min(0.62, this.cabinPitch + lky * 1.2 * dt));

      _forward.set(-Math.sin(this.cabinYaw), 0, -Math.cos(this.cabinYaw)).normalize();
      _right.crossVectors(_forward, WORLD_UP).normalize();
      let mf = this.moveStick.y;
      let mr = this.moveStick.x;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mf += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mf -= 1;
      if (this.keys.has('KeyD')) mr += 1;
      if (this.keys.has('KeyA')) mr -= 1;
      const cmag = Math.hypot(mf, mr);
      if (cmag > 1) {
        mf /= cmag;
        mr /= cmag;
      }

      if (cmag > 0.04) {
        const nextX = this.cabinPos.x + (_forward.x * mf + _right.x * mr) * 4.4 * dt;
        const nextZ = this.cabinPos.z + (_forward.z * mf + _right.z * mr) * 4.4 * dt;
        const clamped = clampInsideShip(this.cabinPos.x, this.cabinPos.z, nextX, nextZ);
        this.cabinPos.x = clamped.x;
        this.cabinPos.z = clamped.z;
        this.cabinBobPhase += cmag * dt * 8.2;
        this.stepAudioTimer -= dt;
        if (this.stepAudioTimer <= 0) {
          this.stepAudioTimer = 0.44;
          cosmosAudio.playFootstep(true);
        }
      }

      const cbob = cmag > 0.08 ? Math.sin(this.cabinBobPhase) * 0.035 : 0;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(this.cabinPos.x, this.cabinPos.y + cbob, this.cabinPos.z);
      this.camera.lookAt(
        this.cabinPos.x - Math.sin(this.cabinYaw) * 4,
        this.cabinPos.y + cbob + Math.sin(this.cabinPitch) * 4,
        this.cabinPos.z - Math.cos(this.cabinYaw) * 4
      );

      this.currentPrompt = detectCabinStation(this.cabinPos.x, this.cabinPos.z);
      if (this.elapsed - this.lastTelemetryEmit > 0.14) {
        this.lastTelemetryEmit = this.elapsed;
        this.callbacks.onTelemetry?.({
          locomotionMode: 'walk',
          altitude: 0,
          roomName: getShipRoomName(this.cabinPos.x, this.cabinPos.z),
          energy: Math.round(this.suitEnergy),
          inSafeZone: true,
          sprinting: false,
          prompt: this.currentPrompt,
          buildValid: false,
          buildReason: '',
          buildSnapped: false,
          buildSnapLabel: '',
          buildElevation: 0,
          buildStoryLevel: 1,
          buildRotationDeg: 0,
          autoSnapEnabled: this.autoSnapEnabled,
          autoLevelEnabled: this.autoLevelEnabled,
          nearbyHostiles: 0,
        });
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (): void => {
    if (this.destroyed || this.contextLost) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTs) / 1000));
    this.lastFrameTs = now;

    if ((this.viewMode !== 'atlas' || this.isTitle) && this.currentSun) {
      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);
      this.framesDrawn += 1;
    }
    if (this.isSoftwareGl) this.afterDraw(this.loop);
    else this.frameId = requestAnimationFrame(this.loop);
  };

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
    this.keys.add(e.code);
    if (this.isTitle || this.isPaused) return;
    if (e.code === 'KeyF' && this.viewMode === 'surface') this.triggerScanAction();
    else if (e.code === 'KeyV' && this.viewMode === 'surface') this.toggleFlightMode();
    else if (e.code === 'Space' && this.viewMode === 'surface' && this.locomotionMode === 'walk') {
      e.preventDefault();
      this.jumpOnce();
    } else if (e.code === 'KeyE') {
      if (this.buildMode && this.viewMode === 'surface') this.tryPlaceStructure();
      else if (this.currentPrompt) this.triggerInteract();
    } else if (e.code === 'KeyR' && this.viewMode === 'surface') {
      if (this.buildMode) this.rotateBuildGhost();
      else this.fireWeaponOnce();
    } else if (this.buildMode && this.viewMode === 'surface') {
      const step = e.shiftKey ? WALL_HEIGHT : ELEVATION_STEP;
      if (e.code === 'KeyZ' || e.code === 'BracketLeft' || e.code === 'PageDown') {
        e.preventDefault();
        this.adjustBuildElevation(-step);
      } else if (e.code === 'KeyC' || e.code === 'BracketRight' || e.code === 'PageUp') {
        e.preventDefault();
        this.adjustBuildElevation(step);
      } else if (e.code === 'KeyX') {
        this.resetBuildElevation();
      } else if (e.code === 'KeyL') {
        this.toggleAutoSnap();
      } else if (e.code === 'KeyG') {
        this.triggerAutoPlaceNext();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.heldActions.clear();
    this.moveStick = { x: 0, y: 0 };
    this.lookStick = { x: 0, y: 0 };
    this.dragging = false;
    this.pointerDown = false;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.target !== this.renderer.domElement) return;
    this.dragging = true;
    this.pointerDown = true;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging || this.isTitle || this.isPaused) return;
    const dx = e.clientX - this.lastMouseX;
    const dy = e.clientY - this.lastMouseY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    if (this.viewMode === 'orbit') {
      this.orbitYaw -= dx * 0.0055;
      this.orbitPitch = Math.max(-0.45, Math.min(1.25, this.orbitPitch + dy * 0.0045));
    } else if (this.viewMode === 'surface') {
      _yawQuat.setFromAxisAngle(this.playerDir, -dx * 0.005);
      this.playerFwd.applyQuaternion(_yawQuat).normalize();
      this.playerPitch = Math.max(-0.82, Math.min(0.92, this.playerPitch - dy * 0.004));
    } else if (this.viewMode === 'cabin') {
      this.cabinYaw -= dx * 0.005;
      this.cabinPitch = Math.max(-0.55, Math.min(0.62, this.cabinPitch - dy * 0.004));
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    this.dragging = false;
    this.pointerDown = false;

    if (moved < 6 && e.target === this.renderer.domElement && !this.isTitle) {
      if (this.viewMode === 'surface') {
        if (this.buildMode) this.tryPlaceStructure();
        else this.fireWeaponOnce();
        return;
      }
      if (this.viewMode === 'orbit') {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.mouseNdc, this.camera);
        const hits = this.raycaster.intersectObjects(this.orbitPlanets.map((ep) => ep.mesh), false);
        if (hits.length > 0) {
          const idx = hits[0].object.userData.planetIndex;
          if (typeof idx === 'number') this.callbacks.onSelectPlanet?.(idx);
        }
      }
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (e.target !== this.renderer.domElement) return;
    if (this.viewMode === 'orbit' && !this.isTitle) {
      this.targetOrbitDist = Math.max(140, Math.min(2400, this.targetOrbitDist + e.deltaY * 1.15));
    } else if (this.viewMode === 'surface' && this.buildMode && !this.isTitle) {
      const step = e.shiftKey ? WALL_HEIGHT : ELEVATION_STEP;
      this.adjustBuildElevation(e.deltaY < 0 ? step : -step);
    }
  };

  private attachEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('wheel', this.onWheel, { passive: true });
    // A phone can drop the 3D view under memory pressure. Pause, then carry on when the browser restores it.
    el.addEventListener('webglcontextlost', this.onContextLost);
    el.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private contextLost = false;
  private maxPixelRatio = 2;

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.callbacks.onContextLost?.();
  };

  private onContextRestored = (): void => {
    if (this.destroyed) return;
    this.contextLost = false;
    this.lastFrameTs = performance.now();
    this.callbacks.onContextRestored?.();
    this.loop();
  };

  /** Changes pixel ratio and shadows without rebuilding the world (extra item I5). */
  private framesDrawn = 0;

  /** Read-only numbers for the browser playtest (extra item I10). */
  public playtestSnapshot(): { frames: number; viewMode: ViewMode; dir: [number, number, number]; alt: number; contextLost: boolean } {
    return {
      frames: this.framesDrawn,
      viewMode: this.viewMode,
      dir: [this.playerDir.x, this.playerDir.y, this.playerDir.z],
      alt: this.playerAlt,
      contextLost: this.contextLost,
    };
  }

  public setQuality(q: { maxPixelRatio: number; shadows: boolean }): void {
    if (this.isSoftwareGl) return;
    this.maxPixelRatio = q.maxPixelRatio;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.maxPixelRatio));
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    if (this.renderer.shadowMap.enabled !== q.shadows) {
      this.renderer.shadowMap.enabled = q.shadows;
      this.keyLight.castShadow = q.shadows;
      // Materials compile shadow code in, so they need a rebuild when shadows change.
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (!m) return;
        for (const mat of Array.isArray(m) ? m : [m]) mat.needsUpdate = true;
      });
    }
  }

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.surfaceShip.dispose();
    this.interior.dispose();
    this.weaponModel.dispose();
    this.contactShadowTex.dispose();
    this.projGeo.dispose();
    this.creatures.forEach((c) => c.handle.dispose());
    this.clearGroup(this.orbitGroup);
    this.clearGroup(this.surfaceGroup);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
