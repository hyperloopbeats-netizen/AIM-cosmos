import { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Menu,
  Save,
  Monitor,
  Mountain,
  Hammer,
  HeartPulse,
  Crosshair,
  Pickaxe,
  RotateCw,
  ShieldCheck,
  CloudLightning,
  Magnet,
  AlignVerticalJustifyEnd,
  Sparkles,
  Minus,
  Plus,
  Zap,
  PawPrint,
  Map as MapIcon,
  Radar,
  Target,
  MapPin,
  ChevronRight,
  DoorOpen,
  Sliders,
  Wrench,
  Grid,
  Bot,
  Activity,
  Cpu,
  Store,
  BookOpen,
  Truck,
  Flag,
  Users,
  HeartHandshake,
  Globe2,
  Satellite,
  X,
  Radio,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  RESOURCES,
  type ActiveDrawer,
  type InteractionPrompt,
  type LocomotionMode,
  type PlanetInfo,
  type ResourceBag,
  type ResourceId,
  type ShipStats,
  type StarSystemInfo,
  type StructureKind,
  type SunInfo,
  type SurfaceNodeHUD,
  type ViewMode,
} from '../game/types';
import { getActiveAfflictions, type SurvivalState, type WeatherState } from '../game/survival';
import { BASE_PART_SPECS, BUILD_CATEGORIES, type BaseProtectionReport, type BuildCategory } from '../game/baseBuilding';
import type { BuildSuggestion } from '../game/buildSnap';
import type { CombatTargetHUD } from '../game/combat';
import { STRUCTURE_CATALOG, canAffordStructure } from '../game/gameplay';
import type { MissionGoal } from '../game/goals';
import type { MinimapTelemetry } from '../game/swarmEcology';
import { Minimap } from './Minimap';

interface HudShellProps {
  system: StarSystemInfo;
  sun: SunInfo;
  planet: PlanetInfo;
  viewMode: ViewMode;
  activeDrawer: ActiveDrawer;
  dockHidden: boolean;
  sticksVisible: boolean;
  muted: boolean;
  stats: ShipStats;
  resources: ResourceBag;
  cargoUsed: number;
  unlockedCount: number;
  targetNode: SurfaceNodeHUD | null;
  targetCreature: CombatTargetHUD | null;
  survival: SurvivalState;
  weather?: WeatherState;
  /** Local time, season and temperature change (roadmap item 17). */
  climateLine?: string;
  /** A storm warning, when one is due. */
  forecast?: string;
  shelter?: BaseProtectionReport;
  isRenewablePlanet?: boolean;
  weaponAttackLevel: number;
  nearbyHostiles: number;
  locomotionMode: LocomotionMode;
  altitude: number;
  roomName: string;
  prompt: InteractionPrompt | null;
  buildMode: boolean;
  selectedStructureKind: StructureKind;
  /** Structures that need a matrix keystone first. */
  lockedStructures?: StructureKind[];
  buildValid: boolean;
  buildReason: string;
  buildSnapped?: boolean;
  buildElevation?: number;
  buildStoryLevel?: number;
  buildRotationDeg?: number;
  autoSnapEnabled?: boolean;
  autoLevelEnabled?: boolean;
  buildSuggestions?: BuildSuggestion[];
  elevationStep?: number;
  tameProgress?: number;
  tameTargetName?: string;
  tameTargetDuration?: number;
  tameLaserActive?: boolean;
  tameLaserTargetName?: string;
  tameLaserDistM?: number;
  minimapData?: MinimapTelemetry;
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
  chunkKey?: string;
  causalBiomeLabel?: string;
  moisturePct?: number;
  rainShadowPct?: number;
  isRiver?: boolean;
  isLake?: boolean;
  deltaCount?: number;
  generatorVersion?: string;
  nextGoal: MissionGoal | null;
  toast: string | null;
  onChangeView: (v: ViewMode) => void;
  onToggleDrawer: (d: ActiveDrawer) => void;
  onToggleDock: () => void;
  onToggleSticks: () => void;
  onToggleBuildMode: () => void;
  onSelectStructure: (kind: StructureKind) => void;
  onRotateBuild?: () => void;
  onAdjustElevation?: (delta: number) => void;
  onResetElevation?: () => void;
  onToggleAutoSnap?: () => void;
  onToggleAutoLevel?: () => void;
  onAutoPlaceNext?: (preferredKind?: StructureKind) => void;
  onInteract: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onSave: () => void;
  onScan: () => void;
}

type LeftTab = 'goal' | 'scan' | 'habitat' | 'map' | null;

const PRIMARY_VIEWS: Array<{ id: ViewMode; label: string }> = [
  { id: 'atlas', label: 'Atlas' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'surface', label: 'Surface' },
  { id: 'cabin', label: 'Ship' },
];

export function HudShell({
  system,
  planet,
  viewMode,
  activeDrawer,
  dockHidden,
  sticksVisible,
  muted,
  stats,
  resources,
  cargoUsed,
  targetNode,
  targetCreature,
  survival,
  weather,
  climateLine,
  forecast,
  shelter,
  isRenewablePlanet,
  weaponAttackLevel,
  nearbyHostiles,
  locomotionMode,
  altitude,
  roomName,
  prompt,
  buildMode,
  selectedStructureKind,
  lockedStructures = [],
  buildValid,
  buildReason,
  buildSnapped = false,
  buildElevation = 0,
  buildStoryLevel = 1,
  buildRotationDeg = 0,
  autoSnapEnabled = true,
  autoLevelEnabled = true,
  buildSuggestions = [],
  elevationStep = 0.5,
  tameProgress = 0,
  tameTargetName = '',
  tameTargetDuration = 0,
  tameLaserActive = false,
  tameLaserTargetName = '',
  tameLaserDistM = 0,
  minimapData,
  noiseDb = 12,
  acousticLabel = 'Standard Acoustics',
  acousticMultiplier = 1,
  zoneLabel = 'Sanctuary Plateau',
  slopeDeg = 0,
  scalable = true,
  inDeepWater = false,
  traversabilityLabel = 'Scalable Terrain',
  nearestHabitatName,
  nearestHabitatDist,
  nearestHabitatKind,
  activeGuideHabitatName,
  scannerPulseActive = false,
  chunkKey,
  causalBiomeLabel,
  moisturePct,
  rainShadowPct,
  isRiver,
  isLake,
  deltaCount = 0,
  generatorVersion = '2.0.0',
  nextGoal,
  toast,
  onChangeView,
  onToggleDrawer,
  onToggleDock,
  onToggleSticks,
  onToggleBuildMode,
  onSelectStructure,
  onRotateBuild,
  onAdjustElevation,
  onResetElevation,
  onToggleAutoSnap,
  onToggleAutoLevel,
  onAutoPlaceNext,
  onInteract,
  onToggleMute,
  onPause,
  onSave,
  onScan,
}: HudShellProps) {
  const [buildCat, setBuildCat] = useState<BuildCategory>('structure');
  const [openTab, setOpenTab] = useState<LeftTab>(null);
  const [toolsOpen, setToolsOpen] = useState(false);

  const leftEdgeRef = useRef<HTMLDivElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);

  const afflictions = getActiveAfflictions(survival, Boolean(shelter?.isEnclosed));
  const filteredParts = STRUCTURE_CATALOG.filter((bp) => BASE_PART_SPECS[bp.kind]?.category === buildCat);

  // Auto-collapse side cards & tools popover when tapping outside
  useEffect(() => {
    if (!openTab && !toolsOpen) return;
    const onOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (openTab && leftEdgeRef.current && target && !leftEdgeRef.current.contains(target)) {
        setOpenTab(null);
      }
      if (toolsOpen && toolsRef.current && target && !toolsRef.current.contains(target)) {
        setToolsOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, [openTab, toolsOpen]);

  // Collapse popovers when switching into a modal drawer
  useEffect(() => {
    if (activeDrawer) {
      setOpenTab(null);
      setToolsOpen(false);
    }
  }, [activeDrawer]);

  const shortSystemName = system.name.split(' ')[0];
  const openDrawerAndCloseTools = (d: ActiveDrawer) => {
    setToolsOpen(false);
    onToggleDrawer(d);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* === TOP EDGE: SINGLE-ROW FLOATING GLASS BAR (~3.5% height) === */}
      <div className="flex items-center justify-between gap-2 px-2.5 pt-2">
        {/* Left Glass Telemetry Pill */}
        <div
          className="pointer-events-auto hud-glass rounded-full h-[30px] px-3 flex items-center gap-1.5 text-[10.5px] font-mono-num text-white/95 whitespace-nowrap overflow-hidden max-w-[calc(100vw-116px)]"
          title={`${system.name} · ${viewMode === 'cabin' && roomName ? roomName : planet.name}`}
        >
          <span className="font-display font-semibold tracking-tight text-white">
            {shortSystemName}
          </span>
          <span className="text-white/55">({system.cx},{system.cy})</span>
          <span className="text-white/30">·</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="text-white/65 hidden xs:inline">HP</span>
            <span className="text-emerald-300 font-semibold">{Math.round(survival.health)}</span>
          </span>
          <span className="text-white/30">·</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
            <span className="text-white/65 hidden xs:inline">SHD</span>
            <span className="text-white font-semibold">{Math.round(survival.shield)}</span>
          </span>
          <span className="text-white/30">·</span>
          <span className="inline-flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${survival.oxygen < 25 ? 'bg-rose-400' : 'bg-cyan-300'}`} />
            <span className="text-white/65">O₂</span>
            <span className={survival.oxygen < 25 ? 'text-rose-300 font-semibold' : 'text-cyan-100 font-semibold'}>
              {Math.round(survival.oxygen)}%
            </span>
          </span>
          {viewMode === 'surface' && locomotionMode === 'fly' && (
            <>
              <span className="text-white/30 hidden sm:inline">·</span>
              <span className="text-sky-300 hidden sm:inline">{altitude.toFixed(0)}m</span>
            </>
          )}
          {viewMode === 'cabin' && roomName && (
            <>
              <span className="text-white/30 hidden sm:inline">·</span>
              <span className="text-sky-200/90 hidden sm:inline truncate max-w-[120px]">{roomName}</span>
            </>
          )}
          <span className="text-white/30 hidden lg:inline">·</span>
          <span className="text-white/70 hidden lg:inline">
            ATK {weaponAttackLevel} · DEF {survival.defenseLevel} · Hull {Math.round(stats.hull)} · Cargo {cargoUsed}/{stats.cargoCapacity}
          </span>
          {nearbyHostiles > 0 && (
            <span className="ml-0.5 text-rose-300 font-semibold">⚠{nearbyHostiles}</span>
          )}
        </div>

        {/* Right Glass Utility Icon Pill */}
        <div className="pointer-events-auto hud-glass rounded-full h-[30px] px-1 flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Save progress"
            title="Save"
            onClick={(e) => {
              e.currentTarget.blur();
              onSave();
            }}
            className="w-7 h-7 flex items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-7 h-7 flex items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-amber-300" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            title="Menu / Pause [P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-7 h-7 flex items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          >
            <Menu className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* === LEFT MARGIN COLLAPSED FLOATING EDGE TABS === */}
      {!activeDrawer && viewMode !== 'atlas' && (
        <div
          ref={leftEdgeRef}
          className="fixed left-2.5 top-[48px] z-20 pointer-events-none flex flex-col items-start gap-1.5"
        >
          {/* Goal Tab */}
          {nextGoal && (
            <div className="pointer-events-auto flex flex-col items-start gap-1">
              <button
                type="button"
                onClick={() => setOpenTab((t) => (t === 'goal' ? null : 'goal'))}
                className={`hud-glass rounded-full h-[26px] pl-2 pr-2.5 flex items-center gap-1.5 text-[10.5px] font-medium cursor-pointer transition-colors ${
                  openTab === 'goal' ? 'text-amber-200 border-amber-300/45' : 'text-white/90 hover:text-white'
                }`}
              >
                <Target className="w-3 h-3 text-amber-300 shrink-0" />
                <span>Goal</span>
                <ChevronRight className={`w-3 h-3 text-white/50 transition-transform ${openTab === 'goal' ? 'rotate-90' : ''}`} />
              </button>

              {openTab === 'goal' && (
                <div className="hud-glass-card rounded-xl p-2.5 w-[228px] text-[10.5px] text-white/90 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-semibold text-amber-200 truncate">{nextGoal.title}</span>
                    <span className="font-mono-num text-white/60 shrink-0">
                      {Math.min(nextGoal.current, nextGoal.target)}/{nextGoal.target}
                    </span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-amber-300"
                      style={{ width: `${Math.min(100, (nextGoal.current / Math.max(1, nextGoal.target)) * 100)}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTab(null);
                      onToggleDrawer('computer');
                    }}
                    className="w-full py-1 rounded-lg bg-sky-400/20 border border-sky-300/35 text-sky-200 text-[10px] font-medium flex items-center justify-center gap-1 hover:bg-sky-400/30 cursor-pointer"
                  >
                    <Monitor className="w-3 h-3" /> Open Mission PC
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Bio-Acoustic Scanner Tab */}
          {viewMode === 'surface' && (
            <div className="pointer-events-auto flex flex-col items-start gap-1">
              <button
                type="button"
                onClick={() => setOpenTab((t) => (t === 'scan' ? null : 'scan'))}
                className={`hud-glass rounded-full h-[26px] pl-2 pr-2.5 flex items-center gap-1.5 text-[10.5px] font-mono-num cursor-pointer transition-colors ${
                  scannerPulseActive
                    ? 'text-cyan-200 border-cyan-300/60 shadow-[0_0_12px_rgba(34,211,238,0.3)]'
                    : openTab === 'scan'
                    ? 'text-sky-200 border-sky-300/45'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                <Radar className={`w-3 h-3 text-sky-300 shrink-0 ${scannerPulseActive ? 'animate-spin' : ''}`} />
                <span>Bio-Scan: {noiseDb} dB</span>
                <ChevronRight className={`w-3 h-3 text-white/50 transition-transform ${openTab === 'scan' ? 'rotate-90' : ''}`} />
              </button>

              {openTab === 'scan' && (
                <div
                  data-testid="active-scanner-panel"
                  className="hud-glass-card rounded-xl p-2.5 w-[244px] text-[10px] font-mono-num space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sky-200 font-display font-semibold uppercase tracking-wide">
                      Bio-Acoustic Scanner
                    </span>
                    <span className={noiseDb >= 65 ? 'text-rose-300 font-semibold' : noiseDb >= 35 ? 'text-amber-300' : 'text-emerald-300'}>
                      {noiseDb} dB · {acousticMultiplier.toFixed(2)}×
                    </span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        noiseDb >= 65 ? 'bg-rose-400' : noiseDb >= 35 ? 'bg-amber-300' : 'bg-cyan-300'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(4, noiseDb))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-white/80">
                    <span className="truncate">{acousticLabel}</span>
                    <span className="text-sky-200 shrink-0">{zoneLabel}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={!scalable ? 'text-rose-300' : inDeepWater ? 'text-sky-300' : 'text-emerald-300'}>
                      {traversabilityLabel}
                    </span>
                    <span className="text-white/55">{slopeDeg}°</span>
                  </div>
                  {shelter && (
                    <div className="flex items-center justify-between gap-2 text-white/75 pt-1 border-t border-white/10">
                      <span className="flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-emerald-300" />
                        {shelter.isEnclosed ? shelter.shelterStatus : `Cover ${shelter.protectionPct}%`}
                      </span>
                      <span className="text-amber-200">
                        {RESOURCES.find((r) => r.id === planet.primaryResource)?.name ?? planet.primaryResource}
                        {isRenewablePlanet ? ' ↻' : ''}
                      </span>
                    </div>
                  )}
                  {weather && weather.kind !== 'calm' && (
                    <div className="flex items-center gap-1 text-amber-200">
                      <CloudLightning className="w-3 h-3" /> {weather.label}
                    </div>
                  )}
                  {climateLine && <div className="text-sky-200/80 text-[9.5px]">{climateLine}</div>}
                  {forecast && <div className="text-rose-300 text-[9.5px]">{forecast}</div>}
                  {chunkKey && (
                    <div
                      data-testid="scanner-causal-row"
                      className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-cyan-200/90 text-[9.5px]"
                    >
                      <span className="truncate">
                        {causalBiomeLabel ?? 'Survey'} · {moisturePct ?? 0}% H₂O
                        {isRiver ? ' · River' : isLake ? ' · Lake' : (rainShadowPct ?? 0) >= 40 ? ' · Shadow' : ''}
                      </span>
                      <span className="text-white/50 shrink-0">[{chunkKey}] Δ{deltaCount}</span>
                    </div>
                  )}
                  {afflictions.filter((a) => a.severity !== 'good').slice(0, 2).map((af) => (
                    <div key={af.id} className={af.severity === 'critical' ? 'text-rose-300' : 'text-amber-200'}>
                      • {af.label}
                    </div>
                  ))}
                  {activeGuideHabitatName && (
                    <div className="rounded-md bg-amber-500/20 border border-amber-300/40 px-2 py-0.5 text-amber-100 font-semibold">
                      LEADING → {activeGuideHabitatName} · Tame Locked
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Nearest Habitat Edge Tab */}
          {viewMode === 'surface' && nearestHabitatName && (
            <div className="pointer-events-auto flex flex-col items-start gap-1">
              <button
                type="button"
                onClick={() => setOpenTab((t) => (t === 'habitat' ? null : 'habitat'))}
                className={`hud-glass rounded-full h-[26px] pl-2 pr-2.5 flex items-center gap-1.5 text-[10.5px] font-mono-num cursor-pointer transition-colors ${
                  openTab === 'habitat' ? 'text-amber-200 border-amber-300/45' : 'text-white/90 hover:text-white'
                }`}
              >
                <MapPin className="w-3 h-3 text-amber-300 shrink-0" />
                <span className="truncate max-w-[116px]">{nearestHabitatName}</span>
                <span className="text-white/45">·</span>
                <span className="text-amber-200/95">{nearestHabitatDist}m</span>
                <ChevronRight className={`w-3 h-3 text-white/50 transition-transform ${openTab === 'habitat' ? 'rotate-90' : ''}`} />
              </button>

              {openTab === 'habitat' && (
                <div className="hud-glass-card rounded-xl p-2.5 w-[224px] text-[10px] space-y-1.5">
                  <div className="font-display font-semibold text-amber-200">{nearestHabitatName}</div>
                  <div className="font-mono-num text-white/70 flex items-center justify-between">
                    <span>{nearestHabitatKind ?? 'Habitat Zone'}</span>
                    <span>{nearestHabitatDist}m</span>
                  </div>
                  <div className="text-white/60">
                    Use <span className="text-amber-200">TAKE</span> near wildlife to follow to their nest (locks taming forever).
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTab(null);
                      onToggleDrawer('baseMap');
                    }}
                    className="w-full py-1 rounded-lg bg-white/10 border border-white/15 text-white/90 text-[10px] font-medium flex items-center justify-center gap-1 hover:bg-white/15 cursor-pointer"
                  >
                    <MapIcon className="w-3 h-3" /> Open Planetary Map
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Orbit hierarchy readout chip */}
          {viewMode === 'orbit' && (
            <div
              data-testid="orbit-hierarchy-readout"
              className="pointer-events-auto hud-glass rounded-full px-2.5 py-1 text-[10px] font-mono-num text-cyan-200/95"
            >
              Tilt {planet.axialTiltDeg ?? 18}° · H₂O {(planet.waterTableLevel ?? 0) >= 0 ? `+${planet.waterTableLevel ?? 0}` : planet.waterTableLevel} · {planet.scaleMultiplier ?? 20}× · v{generatorVersion}
              {deltaCount > 0 ? ` · Δ${deltaCount}` : ''}
            </div>
          )}

          {/* Mobile Minimap Edge Tab (<640px) */}
          {viewMode === 'surface' && (
            <div className="pointer-events-auto sm:hidden flex flex-col items-start gap-1">
              <button
                type="button"
                onClick={() => setOpenTab((t) => (t === 'map' ? null : 'map'))}
                className={`hud-glass rounded-full h-[26px] pl-2 pr-2.5 flex items-center gap-1.5 text-[10.5px] font-mono-num cursor-pointer transition-colors ${
                  openTab === 'map' ? 'text-sky-200 border-sky-300/45' : 'text-white/90 hover:text-white'
                }`}
              >
                <MapIcon className="w-3 h-3 text-amber-300 shrink-0" />
                <span>{Math.round(minimapData?.shipDistM ?? 0)}m</span>
                <ChevronRight className={`w-3 h-3 text-white/50 transition-transform ${openTab === 'map' ? 'rotate-90' : ''}`} />
              </button>
              {openTab === 'map' && <Minimap data={minimapData} compact={false} />}
            </div>
          )}

          {/* Desktop/Tablet Always-Visible Compact Minimap (sm+) */}
          {viewMode === 'surface' && (
            <div className="hidden sm:block pt-0.5">
              <Minimap data={minimapData} compact />
            </div>
          )}
        </div>
      )}

      {/* === CENTER RETICLE (Clean Broken-Arc SVG matching reference) === */}
      {(viewMode === 'surface' || viewMode === 'cabin') && !activeDrawer && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center">
          <svg viewBox="0 0 40 40" className="w-9 h-9 opacity-85" aria-hidden="true">
            <path
              d="M 11 16 A 10 10 0 0 1 16 11"
              fill="none"
              stroke={tameLaserActive ? '#34d399' : targetNode?.isMining || buildMode ? '#fbbf24' : 'rgba(255,255,255,0.85)'}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M 24 11 A 10 10 0 0 1 29 16"
              fill="none"
              stroke={tameLaserActive ? '#34d399' : targetNode?.isMining || buildMode ? '#fbbf24' : 'rgba(255,255,255,0.85)'}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M 29 24 A 10 10 0 0 1 24 29"
              fill="none"
              stroke={tameLaserActive ? '#34d399' : targetNode?.isMining || buildMode ? '#fbbf24' : 'rgba(255,255,255,0.85)'}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M 16 29 A 10 10 0 0 1 11 24"
              fill="none"
              stroke={tameLaserActive ? '#34d399' : targetNode?.isMining || buildMode ? '#fbbf24' : 'rgba(255,255,255,0.85)'}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <line x1="20" y1="6" x2="20" y2="11" stroke="rgba(255,255,255,0.75)" strokeWidth="1.2" />
            <line x1="20" y1="29" x2="20" y2="34" stroke="rgba(255,255,255,0.75)" strokeWidth="1.2" />
            <line x1="6" y1="20" x2="11" y2="20" stroke="rgba(255,255,255,0.75)" strokeWidth="1.2" />
            <line x1="29" y1="20" x2="34" y2="20" stroke="rgba(255,255,255,0.75)" strokeWidth="1.2" />
            <circle
              cx="20"
              cy="20"
              r="1.8"
              fill={tameLaserActive ? '#34d399' : targetNode || prompt ? '#fbbf24' : '#e0f2fe'}
            />
          </svg>

          {/* Active Tame Laser Telemetry Pill */}
          {tameLaserActive && viewMode === 'surface' && (
            <div className="mt-2 hud-glass rounded-full px-3 py-0.5 text-[10px] font-mono-num text-emerald-200 border border-emerald-300/50 flex items-center gap-1.5">
              <Radio className="w-3 h-3 animate-pulse text-emerald-300" />
              <span>Tame Laser → {tameLaserTargetName} · {tameLaserDistM}m</span>
            </div>
          )}

          {prompt && (
            <button
              type="button"
              onClick={onInteract}
              className="pointer-events-auto mt-2.5 hud-glass-card border-amber-300/50 rounded-full px-3.5 py-1 text-center text-[11px] flex items-center gap-2 hover:bg-white/10 cursor-pointer"
            >
              <DoorOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-medium text-white">{prompt.label}</span>
              <span className="text-amber-300 font-mono-num">[{prompt.keyHint}] {prompt.actionLabel}</span>
            </button>
          )}

          {!prompt && buildMode && viewMode === 'surface' && (
            <div
              className={`mt-2.5 hud-glass-card rounded-full px-3 py-1 text-[10.5px] font-mono-num flex items-center gap-1.5 border ${
                !buildValid ? 'border-rose-400/50' : buildSnapped ? 'border-emerald-300/55' : 'border-cyan-300/40'
              }`}
            >
              {buildValid && buildSnapped && (
                <span className="text-emerald-300 font-semibold flex items-center gap-0.5">
                  <Magnet className="w-3 h-3" /> LOCKED
                </span>
              )}
              <span className={!buildValid ? 'text-rose-300' : buildSnapped ? 'text-emerald-100' : 'text-cyan-200'}>
                {buildReason}
              </span>
              {buildElevation !== 0 && (
                <span className="text-amber-200">
                  · {buildElevation > 0 ? `+${buildElevation.toFixed(1)}m` : `${buildElevation.toFixed(1)}m`}
                  {buildStoryLevel > 1 ? ` (Lv.${buildStoryLevel})` : ''}
                </span>
              )}
            </div>
          )}

          {!prompt && !buildMode && targetCreature && viewMode === 'surface' && (
            <div
              className={`mt-2.5 hud-glass-card rounded-xl px-3 py-1.5 text-center text-[10.5px] border min-w-[186px] ${
                targetCreature.takeLocked
                  ? 'border-amber-300/50'
                  : tameLaserActive
                  ? 'border-emerald-300/70'
                  : 'border-white/15'
              }`}
            >
              <div className="font-semibold text-white flex items-center justify-center gap-1.5">
                <span>{targetCreature.name}</span>
                {targetCreature.broodRole === 'parent' && (
                  <span className="text-[9px] font-mono-num px-1 rounded bg-rose-500/25 text-rose-200">
                    Parent{typeof targetCreature.babyCount === 'number' && targetCreature.babyCount > 0 ? ` +${targetCreature.babyCount}` : ''}
                  </span>
                )}
                {targetCreature.broodRole === 'baby' && (
                  <span className="text-[9px] font-mono-num px-1 rounded bg-pink-500/20 text-pink-200">
                    {targetCreature.growthStage ?? 'baby'} {targetCreature.growthPct ?? 0}%
                  </span>
                )}
              </div>
              <div className="text-[9.5px] font-mono-num text-white/65">
                {targetCreature.tier} · {targetCreature.aggression} · {targetCreature.distance}m
              </div>
              <div className="w-36 h-1 bg-white/10 rounded-full overflow-hidden mx-auto mt-1">
                <div
                  className="h-full bg-rose-400"
                  style={{ width: `${Math.max(0, (targetCreature.hp / targetCreature.maxHp) * 100)}%` }}
                />
              </div>
              {!targetCreature.name.includes('(Tamed)') && (
                <div className="mt-1 text-[9.5px] font-mono-num">
                  {targetCreature.takeLocked ? (
                    <span className="text-amber-200">
                      {targetCreature.leadingToNest ? `Leading → ${targetCreature.habitatName ?? 'Nest'}` : 'Tame Locked Forever'}
                    </span>
                  ) : tameProgress > 0 ? (
                    <div className="space-y-0.5">
                      <div className="text-emerald-200">
                        Taming {tameTargetName || targetCreature.name} {Math.round(tameProgress * 100)}% ({tameTargetDuration.toFixed(1)}s)
                      </div>
                      <div className="w-36 h-1 bg-white/10 rounded-full overflow-hidden mx-auto">
                        <div className="h-full bg-emerald-400" style={{ width: `${Math.min(100, tameProgress * 100)}%` }} />
                      </div>
                    </div>
                  ) : (
                    <span className="text-emerald-200/90">
                      Hold TAME Laser (any dist)
                      {targetCreature.broodRole === 'parent' ? ' · Adopts Kids' : ''}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {!prompt && !buildMode && !targetCreature && targetNode && viewMode === 'surface' && (
            <div className="mt-2.5 hud-glass rounded-full px-3 py-1 text-center text-[10.5px] font-mono-num flex items-center gap-1.5">
              <span className="font-semibold text-amber-200 capitalize">{targetNode.label}</span>
              <span className="text-white/45">·</span>
              <span className="text-white/80">{targetNode.distance}m</span>
              <span className="text-white/45">·</span>
              <span className="text-white/65">{targetNode.remaining}/{targetNode.maxAmount}</span>
            </div>
          )}
        </div>
      )}

      {/* Subtle transient toast */}
      {toast && (
        <div className="fixed top-[46px] left-1/2 -translate-x-1/2 hud-glass-card rounded-full px-3.5 py-1 text-[11px] text-amber-200 font-medium z-30 whitespace-nowrap max-w-[92vw] truncate">
          {toast}
        </div>
      )}

      {/* === BOTTOM EDGE: BUILD PALETTE (when active) + FLOATING 34px GLASS PILL BAR (~3.5% height) === */}
      <div
        className="flex flex-col items-center px-2 pointer-events-none gap-1.5"
        style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
      >
        {viewMode === 'surface' && buildMode && !activeDrawer && (
          <div className="pointer-events-auto hud-glass-card rounded-xl px-2.5 py-2 flex flex-col gap-1.5 max-w-[94vw] md:max-w-[780px] border border-amber-300/35">
            {buildSuggestions.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto cosmos-scroll pb-0.5 border-b border-white/10">
                <span className="text-[10px] font-semibold text-amber-200 uppercase tracking-wide flex items-center gap-1 shrink-0">
                  <Sparkles className="w-3 h-3" /> Next:
                </span>
                {buildSuggestions.slice(0, 3).map((sug) => {
                  const isSel = selectedStructureKind === sug.kind;
                  return (
                    <div
                      key={`${sug.kind}_${sug.badge}`}
                      className={`flex items-center rounded text-[10px] shrink-0 border ${
                        isSel
                          ? 'bg-emerald-500/25 border-emerald-300/60 text-emerald-100'
                          : 'bg-white/5 border-white/12 text-white/85'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const cat = BASE_PART_SPECS[sug.kind]?.category;
                          if (cat) setBuildCat(cat);
                          onSelectStructure(sug.kind);
                        }}
                        title={sug.reason}
                        className="px-2 py-0.5 flex items-center gap-1 hover:text-white cursor-pointer"
                      >
                        <span className="font-mono-num text-[9px] text-amber-300">{sug.badge}</span>
                        <span className="font-semibold whitespace-nowrap">{sug.name}</span>
                      </button>
                      {sug.affordable && sug.autoAction && onAutoPlaceNext && (
                        <button
                          type="button"
                          onClick={() => onAutoPlaceNext(sug.kind)}
                          title={`Auto-snap & place ${sug.name}`}
                          className="px-1.5 py-0.5 border-l border-white/15 text-emerald-300 hover:bg-emerald-500/25 rounded-r cursor-pointer"
                        >
                          <Zap className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                {BUILD_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setBuildCat(cat.id);
                      const first = STRUCTURE_CATALOG.find((s) => BASE_PART_SPECS[s.kind]?.category === cat.id);
                      if (first) onSelectStructure(first.kind);
                    }}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer whitespace-nowrap ${
                      buildCat === cat.id ? 'bg-amber-400 text-[#05080f]' : 'bg-white/10 text-white/80 hover:bg-white/15'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                {onToggleAutoSnap && (
                  <button
                    type="button"
                    onClick={onToggleAutoSnap}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                      autoSnapEnabled ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/45' : 'bg-white/5 text-white/55 border border-white/15'
                    }`}
                  >
                    <Magnet className="w-3 h-3" /> Lock
                  </button>
                )}
                {onToggleAutoLevel && (
                  <button
                    type="button"
                    onClick={onToggleAutoLevel}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                      autoLevelEnabled ? 'bg-sky-500/25 text-sky-200 border border-sky-300/40' : 'bg-white/5 text-white/55 border border-white/15'
                    }`}
                  >
                    <AlignVerticalJustifyEnd className="w-3 h-3" /> Level
                  </button>
                )}
                {onAdjustElevation && (
                  <div className="flex items-center bg-white/10 border border-white/15 rounded-full overflow-hidden">
                    <button type="button" onClick={() => onAdjustElevation(-elevationStep)} className="px-1.5 py-0.5 text-white/80 hover:text-white cursor-pointer">
                      <Minus className="w-3 h-3" />
                    </button>
                    <button type="button" onClick={() => onResetElevation?.()} className="px-1.5 py-0.5 text-[10px] font-mono-num text-amber-200 cursor-pointer">
                      {buildElevation >= 0 ? `+${buildElevation.toFixed(1)}m` : `${buildElevation.toFixed(1)}m`}
                    </button>
                    <button type="button" onClick={() => onAdjustElevation(elevationStep)} className="px-1.5 py-0.5 text-white/80 hover:text-white cursor-pointer">
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                )}
                {onRotateBuild && (
                  <button type="button" onClick={onRotateBuild} className="px-2 py-0.5 rounded-full bg-white/10 text-sky-200 text-[10px] font-mono-num flex items-center gap-1 cursor-pointer">
                    <RotateCw className="w-3 h-3" /> {buildRotationDeg}°
                  </button>
                )}
                {onAutoPlaceNext && (
                  <button type="button" onClick={() => onAutoPlaceNext()} className="px-2 py-0.5 rounded-full bg-emerald-400 text-[#05080f] text-[10px] font-bold flex items-center gap-1 cursor-pointer">
                    <Zap className="w-3 h-3" /> Auto
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto cosmos-scroll">
              {filteredParts.map((bp) => {
                const locked = lockedStructures.includes(bp.kind);
                const affordable = !locked && canAffordStructure(bp.kind, resources);
                const costText = locked
                  ? 'Needs keystone'
                  : Object.entries(bp.cost)
                      .map(([k, v]) => `${(k as ResourceId).slice(0, 2)} ${v}`)
                      .join(' · ');
                return (
                  <button
                    key={bp.kind}
                    type="button"
                    onClick={() => onSelectStructure(bp.kind)}
                    title={bp.role}
                    className={`px-2.5 py-1 rounded-lg text-left cursor-pointer shrink-0 transition-colors ${
                      selectedStructureKind === bp.kind
                        ? 'bg-amber-400 text-[#05080f]'
                        : affordable
                        ? 'bg-white/10 hover:bg-white/15 text-white/90'
                        : 'bg-black/25 text-white/40'
                    }`}
                  >
                    <div className="text-[10.5px] font-semibold leading-tight whitespace-nowrap">{bp.name}</div>
                    <div className={`text-[9px] font-mono-num leading-tight ${selectedStructureKind === bp.kind ? 'text-slate-900' : affordable ? 'text-white/60' : 'text-rose-300/75'}`}>
                      {costText}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Single Compact Floating Glass Bottom Pill Bar (34px height) */}
        <div ref={toolsRef} className={`relative pointer-events-auto flex flex-col items-center ${toolsOpen ? 'z-30' : ''}`}>
          {/* Floating Tools Mini-Popover */}
          {toolsOpen && (
            <div
              data-testid="tools-popover"
              className="mb-2 hud-glass-card rounded-2xl p-2.5 w-[276px] max-w-[92vw] space-y-2 shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-display font-semibold uppercase tracking-wider text-white/75">
                  Ship &amp; World Tools
                </span>
                <button
                  type="button"
                  onClick={() => setToolsOpen(false)}
                  aria-label="Close tools menu"
                  className="text-white/55 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Primary 4 requested quick tools */}
              <div className="grid grid-cols-4 gap-1.5">
                <ToolBtn
                  icon={<Monitor className="w-3.5 h-3.5" />}
                  label="PC"
                  active={activeDrawer === 'computer'}
                  onClick={() => openDrawerAndCloseTools('computer')}
                />
                <ToolBtn
                  icon={<Mountain className="w-3.5 h-3.5" />}
                  label="Terrain"
                  active={activeDrawer === 'terrainDesigner'}
                  onClick={() => openDrawerAndCloseTools('terrainDesigner')}
                />
                <ToolBtn
                  icon={<Hammer className="w-3.5 h-3.5" />}
                  label="Build"
                  active={buildMode}
                  onClick={() => {
                    setToolsOpen(false);
                    if (viewMode !== 'surface') onChangeView('surface');
                    onToggleBuildMode();
                  }}
                />
                <ToolBtn
                  icon={<Radar className="w-3.5 h-3.5" />}
                  label="Scan"
                  active={false}
                  onClick={() => {
                    setToolsOpen(false);
                    onScan();
                  }}
                />
              </div>

              {/* Extended Systems Grid (preserving every single game drawer) */}
              <div className="grid grid-cols-4 gap-1 pt-1.5 border-t border-white/10">
                <ToolBtn icon={<HeartPulse className="w-3 h-3" />} label="Bio-Forge" compact active={activeDrawer === 'survival'} onClick={() => openDrawerAndCloseTools('survival')} />
                <ToolBtn icon={<Crosshair className="w-3 h-3" />} label="Aegis" compact active={activeDrawer === 'combat'} onClick={() => openDrawerAndCloseTools('combat')} />
                <ToolBtn icon={<Pickaxe className="w-3 h-3" />} label="Mining" compact active={activeDrawer === 'miningOps'} onClick={() => openDrawerAndCloseTools('miningOps')} />
                <ToolBtn icon={<PawPrint className="w-3 h-3" />} label="Ranch" compact active={activeDrawer === 'ranch'} onClick={() => openDrawerAndCloseTools('ranch')} />
                <ToolBtn icon={<MapIcon className="w-3 h-3" />} label="Map" compact active={activeDrawer === 'baseMap'} onClick={() => openDrawerAndCloseTools('baseMap')} />
                <ToolBtn icon={<Sparkles className="w-3 h-3" />} label="Sprites" compact active={activeDrawer === 'monsterStudio'} onClick={() => openDrawerAndCloseTools('monsterStudio')} />
                <ToolBtn icon={<Sliders className="w-3 h-3" />} label="Gen" compact active={activeDrawer === 'generators'} onClick={() => openDrawerAndCloseTools('generators')} />
                <ToolBtn icon={<Wrench className="w-3 h-3" />} label="Upgrades" compact active={activeDrawer === 'upgrades'} onClick={() => openDrawerAndCloseTools('upgrades')} />
                <ToolBtn icon={<Grid className="w-3 h-3" />} label="Matrix" compact active={activeDrawer === 'matrix'} onClick={() => openDrawerAndCloseTools('matrix')} />
                <ToolBtn icon={<Bot className="w-3 h-3" />} label="Agents" compact active={activeDrawer === 'agents'} onClick={() => openDrawerAndCloseTools('agents')} />
                <ToolBtn icon={<Activity className="w-3 h-3" />} label="Daemons" compact active={activeDrawer === 'daemons'} onClick={() => openDrawerAndCloseTools('daemons')} />
                <ToolBtn icon={<Cpu className="w-3 h-3" />} label="Core" compact active={activeDrawer === 'kernel'} onClick={() => openDrawerAndCloseTools('kernel')} />
                <ToolBtn icon={<Store className="w-3 h-3" />} label="Market" compact active={activeDrawer === 'market'} onClick={() => openDrawerAndCloseTools('market')} />
                <ToolBtn icon={<BookOpen className="w-3 h-3" />} label="Codex" compact active={activeDrawer === 'codex'} onClick={() => openDrawerAndCloseTools('codex')} />
                <ToolBtn icon={<Truck className="w-3 h-3" />} label="Freight" compact active={activeDrawer === 'logistics'} onClick={() => openDrawerAndCloseTools('logistics')} />
                <ToolBtn icon={<Flag className="w-3 h-3" />} label="Factions" compact active={activeDrawer === 'factions'} onClick={() => openDrawerAndCloseTools('factions')} />
                <ToolBtn icon={<Users className="w-3 h-3" />} label="Colonies" compact active={activeDrawer === 'colonies'} onClick={() => openDrawerAndCloseTools('colonies')} />
                <ToolBtn icon={<HeartHandshake className="w-3 h-3" />} label="Crew" compact active={activeDrawer === 'crew'} onClick={() => openDrawerAndCloseTools('crew')} />
                <ToolBtn icon={<Satellite className="w-3 h-3" />} label="Station" compact active={activeDrawer === 'station'} onClick={() => openDrawerAndCloseTools('station')} />
                <ToolBtn icon={<Radar className="w-3 h-3" />} label="Signals" compact active={activeDrawer === 'signals'} onClick={() => openDrawerAndCloseTools('signals')} />
                <ToolBtn icon={<Globe2 className="w-3 h-3" />} label="Hub" compact active={activeDrawer === 'hub'} onClick={() => openDrawerAndCloseTools('hub')} />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    onToggleSticks();
                    setToolsOpen(false);
                  }}
                  className="flex-1 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] text-white/75 flex items-center justify-center gap-1 cursor-pointer"
                >
                  {sticksVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  {sticksVisible ? 'Hide Touch' : 'Show Touch'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleDock();
                    setToolsOpen(false);
                  }}
                  className="flex-1 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] text-white/75 flex items-center justify-center gap-1 cursor-pointer"
                >
                  {dockHidden ? 'Show Nav' : 'Compact Nav'}
                </button>
              </div>
            </div>
          )}

          {!dockHidden ? (
            <nav
              aria-label="Primary Game Controls"
              className="hud-glass rounded-full h-[34px] px-2 flex items-center gap-0.5 text-[11px] font-medium"
            >
              {PRIMARY_VIEWS.map((v, idx) => (
                <div key={v.id} className="flex items-center">
                  {idx > 0 && <span className="text-white/25 px-0.5 select-none">·</span>}
                  <button
                    type="button"
                    onClick={() => onChangeView(v.id)}
                    className={`px-2 py-1 rounded-full whitespace-nowrap cursor-pointer transition-colors ${
                      viewMode === v.id
                        ? 'text-amber-300 font-semibold'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {v.label}
                  </button>
                </div>
              ))}
              <span className="text-white/25 px-0.5 select-none">·</span>
              <button
                type="button"
                data-testid="btn-tools"
                onClick={() => setToolsOpen((o) => !o)}
                className={`px-2 py-1 rounded-full whitespace-nowrap cursor-pointer flex items-center gap-0.5 transition-colors ${
                  toolsOpen || activeDrawer
                    ? 'text-sky-300 font-semibold'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <Plus className={`w-3 h-3 transition-transform ${toolsOpen ? 'rotate-45' : ''}`} />
                <span>Tools</span>
              </button>
            </nav>
          ) : (
            <button
              type="button"
              onClick={onToggleDock}
              className="hud-glass rounded-full h-[28px] px-3 text-[10.5px] text-white/80 hover:text-white cursor-pointer"
            >
              Show Nav
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ToolBtn({
  icon,
  label,
  active,
  compact = false,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  compact?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors border ${
        compact ? 'py-1.5 px-1 text-[9.5px]' : 'py-2 px-1 text-[10px]'
      } ${
        active
          ? 'bg-sky-400/25 border-sky-300/55 text-sky-100'
          : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/12 hover:text-white'
      }`}
    >
      {icon}
      <span className="leading-none whitespace-nowrap">{label}</span>
    </button>
  );
}
