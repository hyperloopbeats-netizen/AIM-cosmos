import { useState } from 'react';
import { X, Pickaxe, Satellite, Zap, RefreshCw, ArrowUpCircle, Trash2, Power, Play, Pause, PackageCheck } from 'lucide-react';
import {
  OFF_PLANET_RIG_SPECS,
  getMiningOpRatePerSec,
  getMiningOpUpgradeCost,
  getPlanetRenewableTraits,
  type MiningPowerMode,
  type OffPlanetMiningOp,
  type OffPlanetRigKind,
} from '../game/miningOps';
import { canAffordCost } from '../game/combat';
import { RESOURCES, type PlacedStructure, type PlanetInfo, type ResourceBag, type StructureKind } from '../game/types';

interface MiningOpsModalProps {
  currentPlanet: PlanetInfo;
  planets: PlanetInfo[];
  placedStructures: PlacedStructure[];
  miningOps: OffPlanetMiningOp[];
  resources: ResourceBag;
  powerGenerated: number;
  powerConsumed: number;
  uplinkBonus: number;
  cargoFree: number;
  onDeploySurfaceRig: (kind: StructureKind) => void;
  onDeployOffPlanetOp: (planet: PlanetInfo, kind: OffPlanetRigKind) => void;
  onCollectOp: (opId: string) => void;
  onCollectAll: () => void;
  onUpgradeOp: (opId: string) => void;
  onSetOpPowerMode: (opId: string, mode: MiningPowerMode) => void;
  onToggleOpActive: (opId: string) => void;
  onRemoveOp: (opId: string) => void;
  onClose: () => void;
}

export function MiningOpsModal({
  currentPlanet,
  planets,
  placedStructures,
  miningOps,
  resources,
  powerGenerated,
  powerConsumed,
  uplinkBonus,
  cargoFree,
  onDeploySurfaceRig,
  onDeployOffPlanetOp,
  onCollectOp,
  onCollectAll,
  onUpgradeOp,
  onSetOpPowerMode,
  onToggleOpActive,
  onRemoveOp,
  onClose,
}: MiningOpsModalProps) {
  const [tab, setTab] = useState<'on_planet' | 'off_planet'>('off_planet');
  const [targetPlanetIdx, setTargetPlanetIdx] = useState<number>(currentPlanet.planetIndex);
  const [selectedRig, setSelectedRig] = useState<OffPlanetRigKind>('surface_rig');

  const curRenew = getPlanetRenewableTraits(currentPlanet);
  const planetStructures = placedStructures.filter((s) => s.planetId === currentPlanet.id);
  const drills = planetStructures.filter((s) => s.kind === 'auto_drill').length;
  const beacons = planetStructures.filter((s) => s.kind === 'mining_beacon').length;
  const solars = planetStructures.filter((s) => s.kind === 'solar_array').length;
  const uplinks = planetStructures.filter((s) => s.kind === 'orbital_uplink').length;

  const targetPlanet = planets[targetPlanetIdx] ?? currentPlanet;
  const targetRenew = getPlanetRenewableTraits(targetPlanet);
  const rigSpec = OFF_PLANET_RIG_SPECS[selectedRig];
  const canDeployRig = canAffordCost(rigSpec.cost, resources);
  const totalBuffered = Math.floor(miningOps.reduce((sum, op) => sum + op.buffer, 0));

  const fmtCost = (cost: Partial<ResourceBag>) =>
    Object.entries(cost)
      .map(([k, v]) => `${RESOURCES.find((r) => r.id === k)?.symbol ?? k} ${v}`)
      .join(' · ');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">MINING-OPS · On & Off-Planet Extraction</h2>
            <p className="text-xs text-slate-400">
              Power: <span className={powerGenerated >= powerConsumed ? 'text-emerald-300' : 'text-rose-400'}>{powerConsumed}/{powerGenerated} kW used</span>
              {' · '}Uplink Boost: <span className="text-sky-300">{uplinkBonus.toFixed(2)}×</span>
              {' · '}Hold Free: <span className="text-amber-300">{cargoFree}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mining Ops"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-between gap-2 px-5 pt-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('on_planet')}
              className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                tab === 'on_planet' ? 'bg-[#f59e0b] text-[#05080f]' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Pickaxe className="w-3.5 h-3.5" /> On-Planet ({drills + beacons})
            </button>
            <button
              type="button"
              onClick={() => setTab('off_planet')}
              className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                tab === 'off_planet' ? 'bg-[#38bdf8] text-[#05080f]' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Satellite className="w-3.5 h-3.5" /> Off-Planet Fleet ({miningOps.length})
            </button>
          </div>

          {tab === 'off_planet' && totalBuffered > 0 && (
            <button
              type="button"
              onClick={onCollectAll}
              disabled={cargoFree <= 0}
              className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                cargoFree > 0 ? 'bg-emerald-500 text-[#05080f] hover:bg-emerald-400' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <PackageCheck className="w-3.5 h-3.5" /> Collect All ({totalBuffered} ore)
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto cosmos-scroll flex flex-col gap-4">
          {tab === 'on_planet' && (
            <>
              {/* Current planet renewable profile */}
              <div className="bg-slate-950/75 border border-slate-700/60 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase font-mono-num text-slate-400">Active World Survey · {currentPlanet.name}</div>
                  <div className="text-lg font-display font-semibold text-white mt-0.5 flex items-center gap-2">
                    <span className="capitalize">{RESOURCES.find((r) => r.id === currentPlanet.primaryResource)?.name ?? currentPlanet.primaryResource}</span>
                    {curRenew.isRenewable ? (
                      <span className="text-[11px] font-mono-num text-emerald-300 bg-emerald-500/15 border border-emerald-400/40 px-2 py-0.5 rounded flex items-center gap-1">
                        <RefreshCw className="w-3 h-3" /> Renewable · {curRenew.regrowCycleSec}s cycle
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono-num text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                        Finite Deposits
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {curRenew.label} · Yield multiplier <span className="font-mono-num text-amber-300">{curRenew.bonusYieldMult}×</span>.
                    {curRenew.isRenewable ? ' Depleted ore veins naturally regenerate over time.' : ' Deploy deep-core orbital rigs for high yield.'}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono-num shrink-0">
                  <div className="bg-slate-900 rounded px-3 py-2 text-center"><div className="text-white font-semibold">{drills}</div><div className="text-[10px] text-slate-400">Auto-Drills</div></div>
                  <div className="bg-slate-900 rounded px-3 py-2 text-center"><div className="text-amber-300 font-semibold">{beacons}</div><div className="text-[10px] text-slate-400">Beacons</div></div>
                  <div className="bg-slate-900 rounded px-3 py-2 text-center"><div className="text-sky-300 font-semibold">{solars}</div><div className="text-[10px] text-slate-400">Solars</div></div>
                  <div className="bg-slate-900 rounded px-3 py-2 text-center"><div className="text-cyan-300 font-semibold">{uplinks}</div><div className="text-[10px] text-slate-400">Uplinks</div></div>
                </div>
              </div>

              {/* Surface rig deploy shortcuts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {([
                  { kind: 'auto_drill' as StructureKind, title: 'Auto-Drill Rig', desc: '+4 primary ore every 5s', badge: 'Heavy Rig' },
                  { kind: 'mining_beacon' as StructureKind, title: 'Mining Beacon', desc: '+1 primary ore every 5s', badge: 'Light Rig' },
                  { kind: 'solar_array' as StructureKind, title: 'Solar Array', desc: '+12 kW power & fuel', badge: 'Power' },
                  { kind: 'orbital_uplink' as StructureKind, title: 'Orbital Uplink', desc: '+35% off-planet output', badge: 'Relay' },
                ]).map((item) => (
                  <div key={item.kind} className="bg-slate-950/70 border border-slate-700/60 rounded p-3 flex flex-col justify-between gap-2.5">
                    <div>
                      <div className="text-[10px] font-mono-num uppercase text-amber-300">{item.badge}</div>
                      <div className="text-sm font-semibold text-white mt-0.5">{item.title}</div>
                      <p className="text-[11px] text-slate-400 mt-1">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeploySurfaceRig(item.kind)}
                      className="w-full py-1.5 rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f] text-xs font-semibold cursor-pointer"
                    >
                      Build on Surface
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'off_planet' && (
            <>
              {/* Deploy remote rig onto ANY planet in current system */}
              <div className="bg-slate-950/75 border border-slate-700/60 rounded-lg p-4 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">Launch Remote Mining Operation</div>
                    <div className="text-[11px] text-slate-400">Extract resources continuously from any planet — even across star systems.</div>
                  </div>
                  <select
                    aria-label="Target Planet"
                    value={targetPlanetIdx}
                    onChange={(e) => setTargetPlanetIdx(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-600 rounded px-2.5 py-1.5 text-xs text-white"
                  >
                    {planets.map((p, idx) => {
                      const ren = getPlanetRenewableTraits(p);
                      const resSym = RESOURCES.find((r) => r.id === p.primaryResource)?.symbol ?? p.primaryResource;
                      return (
                        <option key={p.id} value={idx}>
                          {p.name} · {resSym} {ren.isRenewable ? '(Renewable)' : '(Finite)'}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {Object.values(OFF_PLANET_RIG_SPECS).map((sp) => {
                    const affordable = canAffordCost(sp.cost, resources);
                    return (
                      <button
                        key={sp.kind}
                        type="button"
                        onClick={() => setSelectedRig(sp.kind)}
                        className={`p-2.5 rounded border text-left cursor-pointer ${
                          selectedRig === sp.kind
                            ? 'bg-slate-800 border-sky-400 text-white'
                            : 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="text-xs font-semibold">{sp.name}</div>
                        <div className="text-[10px] font-mono-num text-emerald-300 mt-0.5">
                          {sp.baseRatePerSec}/s · {sp.baseBuffer} hopper
                        </div>
                        <div className={`text-[10px] font-mono-num mt-1 ${affordable ? 'text-amber-300' : 'text-rose-400'}`}>
                          {fmtCost(sp.cost)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-[11px] text-slate-300">
                    Target: <span className="text-white font-semibold">{targetPlanet.name}</span> · Primary:{' '}
                    <span className="text-amber-300 capitalize">{targetPlanet.primaryResource}</span>{' '}
                    {targetRenew.isRenewable ? (
                      <span className="text-emerald-300">· Renewable (+20% output)</span>
                    ) : (
                      <span className="text-slate-400">· Finite crust</span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!canDeployRig}
                    onClick={() => onDeployOffPlanetOp(targetPlanet, selectedRig)}
                    className={`px-4 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                      canDeployRig ? 'bg-[#38bdf8] hover:bg-sky-300 text-[#05080f]' : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    Deploy {rigSpec.name}
                  </button>
                </div>
              </div>

              {/* Active Off-Planet Fleet List */}
              {miningOps.length === 0 ? (
                <div className="bg-slate-950/40 border border-dashed border-slate-700 rounded-lg p-8 text-center text-xs text-slate-400">
                  No off-planet mining operations deployed yet. Select a planet above and launch your first autonomous drill fleet!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {miningOps.map((op) => {
                    const rate = getMiningOpRatePerSec(op, uplinkBonus);
                    const upgCost = getMiningOpUpgradeCost(op);
                    const canUpg = op.tier < 5 && canAffordCost(upgCost, resources);
                    const pct = Math.min(100, (op.buffer / op.maxBuffer) * 100);
                    return (
                      <div key={op.id} className="bg-slate-950/75 border border-slate-700/60 rounded p-3.5 flex flex-col gap-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                              {op.planetName}
                              <span className="text-[10px] font-mono-num text-amber-300">T{op.tier}</span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {OFF_PLANET_RIG_SPECS[op.kind].name} · <span className="capitalize text-sky-300">{op.resourceId}</span>
                              {op.renewable && <span className="text-emerald-300 ml-1">· Renewable</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={op.active ? 'Pause rig' : 'Resume rig'}
                              onClick={() => onToggleOpActive(op.id)}
                              className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
                            >
                              {op.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
                            </button>
                            <button
                              type="button"
                              aria-label="Remove rig"
                              onClick={() => onRemoveOp(op.id)}
                              className="p-1.5 rounded bg-slate-900 hover:bg-rose-900/60 text-slate-400 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Hopper progress bar */}
                        <div>
                          <div className="flex justify-between text-[11px] font-mono-num mb-1">
                            <span className="text-slate-300">Hopper {Math.floor(op.buffer)}/{op.maxBuffer}</span>
                            <span className="text-emerald-300">{op.active ? `+${rate}/s` : 'Paused'}</span>
                          </div>
                          <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                            <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                          </div>
                        </div>

                        {/* Power mode pills */}
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <Zap className="w-3 h-3 text-amber-400 shrink-0" />
                          {(['eco', 'balanced', 'overclock'] as MiningPowerMode[]).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => onSetOpPowerMode(op.id, m)}
                              className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                                op.powerMode === m ? 'bg-amber-500 text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-400 hover:text-white'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={Math.floor(op.buffer) <= 0 || cargoFree <= 0 || op.planetId !== currentPlanet.id}
                            onClick={() => onCollectOp(op.id)}
                            title={op.planetId !== currentPlanet.id ? `Collect on ${op.planetName}, or let a base in its system haul it` : undefined}
                            className={`flex-1 py-1.5 rounded text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                              Math.floor(op.buffer) > 0 && cargoFree > 0 && op.planetId === currentPlanet.id
                                ? 'bg-emerald-500 text-[#05080f] hover:bg-emerald-400'
                                : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />{' '}
                            {op.planetId === currentPlanet.id ? `Collect (${Math.floor(op.buffer)})` : `At rig (${Math.floor(op.buffer)})`}
                          </button>
                          {op.tier < 5 && (
                            <button
                              type="button"
                              disabled={!canUpg}
                              onClick={() => onUpgradeOp(op.id)}
                              title={`Cost: ${fmtCost(upgCost)}`}
                              className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                                canUpg ? 'bg-sky-500 text-[#05080f] hover:bg-sky-400' : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5" /> T{op.tier + 1}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
