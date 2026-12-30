import { useState } from 'react';
import {
  X,
  Compass,
  Target,
  Rocket,
  CheckCircle2,
  MapPin,
  Cpu,
  Wrench,
  Mountain,
  Grid,
  Bot,
  Activity,
} from 'lucide-react';
import type { ActiveDrawer, PlanetInfo, ShipStats, StarSystemInfo, SunInfo, ViewMode } from '../game/types';
import { distanceBetweenSystems, formatBillions, getStarSystem } from '../game/universe';
import { RECOMMENDED_DESTINATIONS, type GoalActionType, type MissionGoal } from '../game/goals';
import { initWasmKernelSync } from '../game/wasmKernel';

interface PersonalComputerModalProps {
  system: StarSystemInfo;
  sun: SunInfo;
  planets: PlanetInfo[];
  planetIndex: number;
  stats: ShipStats;
  upgradesLevel: number;
  unlockedMatrixCount: number;
  placedStructuresCount: number;
  activeDaemonsCount: number;
  warpEfficiency: number;
  warpDriveLevel: number;
  goals: MissionGoal[];
  claimedGoals: Set<string>;
  onClaimGoal: (goal: MissionGoal) => void;
  onGoalAction: (action: GoalActionType) => void;
  onJumpToSystem: (x: number, y: number, sunIndex: number) => void;
  onLandPlanet: (planetIndex: number) => void;
  onChangeView: (v: ViewMode) => void;
  onOpenDrawer: (d: ActiveDrawer) => void;
  onClose: () => void;
}

export function PersonalComputerModal({
  system,
  sun,
  planets,
  planetIndex,
  stats,
  upgradesLevel,
  unlockedMatrixCount,
  placedStructuresCount,
  activeDaemonsCount,
  warpEfficiency,
  warpDriveLevel,
  goals,
  claimedGoals,
  onClaimGoal,
  onGoalAction,
  onJumpToSystem,
  onLandPlanet,
  onChangeView,
  onOpenDrawer,
  onClose,
}: PersonalComputerModalProps) {
  const [tab, setTab] = useState<'goals' | 'travel' | 'systems'>('goals');
  const [destX, setDestX] = useState(system.cx);
  const [destY, setDestY] = useState(system.cy);
  const [destSun, setDestSun] = useState(sun.sunIndex);

  const wasm = initWasmKernelSync().exports;
  const customDist = distanceBetweenSystems(system.cx, system.cy, destX, destY);
  const customCost = wasm.calcWarpFuel(customDist, warpDriveLevel, warpEfficiency);
  const customSys = getStarSystem(destX, destY);

  const completedCount = goals.filter((g) => claimedGoals.has(g.id)).length;
  const nextGoal = goals.find((g) => !claimedGoals.has(g.id)) ?? null;

  return (
    <div
      role="dialog"
      aria-label="AETHER-OS Personal Computer"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-4xl max-h-[86vh] hud-surface-strong rounded flex flex-col overflow-hidden border border-sky-500/35">
        {/* PC Title Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider bg-[#071120]">
          <div>
            <h2 className="font-display text-base font-semibold text-white tracking-wide">
              AETHER-OS Personal Computer
            </h2>
            <div className="text-xs text-slate-400 font-mono-num">
              {system.name} ({system.cx}, {system.cy}) · Goals {completedCount}/{goals.length} · Fuel {Math.round(stats.fuel)}/{stats.maxFuel} · Credits {Math.round(stats.credits)}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close personal computer"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation tabs */}
        <div className="flex items-center gap-1.5 px-5 py-2 border-b hud-divider bg-slate-950/60">
          {([
            ['goals', 'Next Goals', Target],
            ['travel', 'Travel & Warp', Compass],
            ['systems', 'Ship Console', Cpu],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                tab === id ? 'bg-[#38bdf8] text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto cosmos-scroll p-5">
          {tab === 'goals' && (
            <div className="space-y-4">
              {nextGoal && (
                <div className="bg-[#0c1a2e] border border-amber-400/45 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono-num text-amber-400">Active Priority Objective</div>
                    <h3 className="font-display text-base font-semibold text-white mt-0.5">{nextGoal.title}</h3>
                    <p className="text-xs text-slate-300 mt-1 max-w-xl">{nextGoal.summary}</p>
                    <div className="text-[11px] font-mono-num text-slate-400 mt-2">
                      Progress {Math.min(nextGoal.current, nextGoal.target)}/{nextGoal.target} {nextGoal.unit} · Reward: +{nextGoal.rewardCredits} credits · +{nextGoal.rewardXp} XP
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {nextGoal.current >= nextGoal.target && !claimedGoals.has(nextGoal.id) ? (
                      <button
                        type="button"
                        onClick={() => onClaimGoal(nextGoal)}
                        className="px-4 py-2 text-xs font-semibold rounded bg-emerald-400 hover:bg-emerald-300 text-[#05080f] cursor-pointer whitespace-nowrap"
                      >
                        Claim Reward
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onGoalAction(nextGoal.actionType)}
                        className="px-4 py-2 text-xs font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f] cursor-pointer whitespace-nowrap"
                      >
                        {nextGoal.actionLabel}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {goals.map((g) => {
                  const claimed = claimedGoals.has(g.id);
                  const ready = g.current >= g.target && !claimed;
                  const pct = Math.min(100, Math.round((g.current / g.target) * 100));

                  return (
                    <div
                      key={g.id}
                      className={`rounded border p-3.5 flex flex-col gap-2 ${
                        claimed
                          ? 'bg-slate-950/40 border-slate-800/80 opacity-65'
                          : ready
                          ? 'bg-emerald-950/30 border-emerald-500/45'
                          : 'bg-slate-950/65 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                            {claimed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            {g.title}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{g.summary}</div>
                        </div>
                        <span className="text-[11px] font-mono-num text-amber-400 shrink-0">{pct}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded overflow-hidden">
                        <div
                          className={`h-full transition-all ${claimed ? 'bg-emerald-500' : ready ? 'bg-emerald-400' : 'bg-sky-400'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-mono-num text-slate-400">
                          {Math.min(g.current, g.target)}/{g.target} {g.unit}
                        </span>
                        {claimed ? (
                          <span className="text-[11px] text-emerald-400 font-medium">Completed</span>
                        ) : ready ? (
                          <button
                            type="button"
                            onClick={() => onClaimGoal(g)}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded bg-emerald-400 text-[#05080f] cursor-pointer"
                          >
                            Claim
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onGoalAction(g.actionType)}
                            className="px-2.5 py-1 text-[11px] font-medium rounded bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer"
                          >
                            {g.actionLabel}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'travel' && (
            <div className="space-y-5">
              {/* Quick local view transit */}
              <div>
                <div className="text-xs font-semibold text-white mb-2">Current World Transit</div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => { onChangeView('surface'); onClose(); }} className="px-3 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-white cursor-pointer">
                    Deploy to Surface
                  </button>
                  <button type="button" onClick={() => { onChangeView('cabin'); onClose(); }} className="px-3 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-white cursor-pointer">
                    Enter AETHER-01 Cabin
                  </button>
                  <button type="button" onClick={() => { onChangeView('orbit'); onClose(); }} className="px-3 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-white cursor-pointer">
                    Ascend to Orbit
                  </button>
                  <button type="button" onClick={() => { onChangeView('atlas'); onClose(); }} className="px-3 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer">
                    Open 1px = 1 System Atlas
                  </button>
                </div>
              </div>

              {/* Planets orbiting current sun */}
              <div className="border-t hud-divider pt-4">
                <div className="text-xs font-semibold text-white mb-2">
                  Planets Orbiting {sun.name} ({planets.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {planets.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onLandPlanet(idx);
                        onClose();
                      }}
                      className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${
                        idx === planetIndex
                          ? 'border-amber-400 bg-slate-900 text-white'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-600 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold text-white flex items-center justify-between">
                        {p.name}
                        <MapPin className="w-3 h-3 text-amber-400" />
                      </div>
                      <div className="text-[11px] text-slate-400 capitalize mt-0.5">
                        {p.biome} · {p.gravityG.toFixed(2)}g · {p.primaryResource}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Curated warp destinations */}
              <div className="border-t hud-divider pt-4">
                <div className="text-xs font-semibold text-white mb-2">Recommended Warp Beacons</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RECOMMENDED_DESTINATIONS.map((d) => {
                    const dist = distanceBetweenSystems(system.cx, system.cy, d.x, d.y);
                    const cost = wasm.calcWarpFuel(dist, warpDriveLevel, warpEfficiency);
                    const here = d.x === system.cx && d.y === system.cy;
                    const sys = getStarSystem(d.x, d.y);
                    return (
                      <div key={`${d.x}:${d.y}`} className="flex items-center justify-between gap-2 bg-slate-950/65 border border-slate-800 rounded p-3">
                        <div>
                          <div className="text-xs font-semibold text-white">{d.label}</div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            ({d.x}, {d.y}) · {formatBillions(sys.sunCount)} suns · {d.note}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={here || stats.fuel < cost}
                          onClick={() => {
                            onJumpToSystem(d.x, d.y, d.sunIndex);
                            onClose();
                          }}
                          className="px-3 py-1.5 text-[11px] font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] disabled:bg-slate-800 disabled:text-slate-500 text-[#05080f] cursor-pointer whitespace-nowrap"
                        >
                          {here ? 'Current' : `Warp (${cost.toFixed(0)}f)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Direct coordinate jump */}
              <div className="border-t hud-divider pt-4 flex flex-wrap items-end gap-3">
                <label className="text-xs space-y-1">
                  <span className="text-slate-400 block">Target X</span>
                  <input type="number" value={destX} onChange={(e) => setDestX(Number(e.target.value) || 0)} className="w-24 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono-num text-white" />
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-slate-400 block">Target Y</span>
                  <input type="number" value={destY} onChange={(e) => setDestY(Number(e.target.value) || 0)} className="w-24 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono-num text-white" />
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-slate-400 block">Sun Index</span>
                  <input type="number" min={0} value={destSun} onChange={(e) => setDestSun(Math.max(0, Number(e.target.value) || 0))} className="w-28 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono-num text-white" />
                </label>
                <div className="flex-1 min-w-[160px] text-[11px] text-slate-400 font-mono-num pb-1.5">
                  {customSys.name} · {formatBillions(customSys.sunCount)} suns · Cost {customCost.toFixed(1)} fuel
                </div>
                <button
                  type="button"
                  disabled={stats.fuel < customCost || (destX === system.cx && destY === system.cy && destSun === sun.sunIndex)}
                  onClick={() => {
                    onJumpToSystem(destX, destY, destSun);
                    onClose();
                  }}
                  className="px-4 py-1.5 text-xs font-semibold rounded bg-[#38bdf8] hover:bg-sky-300 disabled:bg-slate-800 disabled:text-slate-500 text-[#05080f] flex items-center gap-1.5 cursor-pointer"
                >
                  <Rocket className="w-3.5 h-3.5" /> Execute Warp
                </button>
              </div>
            </div>
          )}

          {tab === 'systems' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-num">
                <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
                  <div className="text-slate-400">Ship Upgrades</div>
                  <div className="text-lg font-semibold text-white mt-0.5">{upgradesLevel}/30</div>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
                  <div className="text-slate-400">Matrix Nodes</div>
                  <div className="text-lg font-semibold text-amber-400 mt-0.5">{unlockedMatrixCount}/10k</div>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
                  <div className="text-slate-400">Outpost Builds</div>
                  <div className="text-lg font-semibold text-sky-300 mt-0.5">{placedStructuresCount}</div>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
                  <div className="text-slate-400">Active Daemons</div>
                  <div className="text-lg font-semibold text-emerald-400 mt-0.5">{activeDaemonsCount}/30</div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {([
                  ['terrainDesigner', 'Terrain Designer', 'Sculpt live 3D worlds', Mountain],
                  ['upgrades', 'Ship Upgrades', 'Hardware & cabin bays', Wrench],
                  ['matrix', '100×100 Matrix', '10,000-node progression', Grid],
                  ['agents', 'AI Agents', 'VECTRA & FLORA assistants', Bot],
                  ['daemons', '30 Daemons', 'Background automation', Activity],
                  ['kernel', 'Multi-Language Core', 'WebAssembly & AetherScript', Cpu],
                ] as const).map(([id, label, desc, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onOpenDrawer(id)}
                    className="p-3.5 rounded bg-slate-950/70 border border-slate-800 hover:border-amber-400/60 text-left cursor-pointer transition-colors"
                  >
                    <Icon className="w-4 h-4 text-amber-400 mb-2" />
                    <div className="text-xs font-semibold text-white">{label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
