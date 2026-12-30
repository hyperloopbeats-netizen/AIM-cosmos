import { useState } from 'react';
import { X, Map, Globe2, Navigation, Radio, Sparkles, Compass, Link2 } from 'lucide-react';
import type { PlacedStructure, PlanetInfo, StarSystemInfo, StructureKind } from '../game/types';
import {
  buildPlanetMapPins,
  computeGalacticNetwork,
  type GalacticBaseRecord,
} from '../game/galacticMap';

interface BaseMapModalProps {
  /** Gate tier from matrix keystones. */
  gateTier?: number;
  system: StarSystemInfo;
  planet: PlanetInfo;
  planetStructures: PlacedStructure[];
  allStructures: PlacedStructure[];
  baseRecords: GalacticBaseRecord[];
  playerDir: [number, number, number];
  onTeleportToDir: (dir: [number, number, number], label: string) => void;
  onWarpToBase: (record: GalacticBaseRecord) => void;
  /** Fuel label for warping to a base, from the same planner the warp charges with. */
  warpCostLabel?: (record: GalacticBaseRecord) => string;
  onStartBuildKind: (kind: StructureKind) => void;
  onClose: () => void;
}

export function BaseMapModal({
  gateTier = 0,
  system,
  planet,
  planetStructures,
  allStructures,
  baseRecords,
  playerDir,
  onTeleportToDir,
  onWarpToBase,
  warpCostLabel,
  onStartBuildKind,
  onClose,
}: BaseMapModalProps) {
  const [tab, setTab] = useState<'planet' | 'galaxy'>('planet');
  const pins = buildPlanetMapPins(planetStructures, playerDir, [0, 1, 0]);
  const basePins = pins.filter((p) => p.kind !== 'player');
  const net = computeGalacticNetwork(allStructures, baseRecords, gateTier);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Map className="w-5 h-5 text-amber-400" />
              BASE-MAP · Planetary Cartography & Galactic Links
            </h2>
            <p className="text-xs text-slate-400">
              {system.name} · {planet.name} · Mapped Bases: <span className="text-amber-300">{baseRecords.length}</span>
              {' · '}Network Boost: <span className="text-sky-300">{net.subspaceBonus.toFixed(2)}×</span>
              {' · '}Warp Discount: <span className="text-purple-300">{Math.round(net.warpFuelDiscount * 100)}%</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Base Map"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('planet')}
            className={`px-3.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              tab === 'planet' ? 'bg-amber-500 text-[#05080f]' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Compass className="w-3.5 h-3.5" /> Planet Surface Map ({basePins.length} pins)
          </button>
          <button
            type="button"
            onClick={() => setTab('galaxy')}
            className={`px-3.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              tab === 'galaxy' ? 'bg-purple-500 text-white' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" /> Galactic Link Network ({net.edges.length} links)
          </button>
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-4">
          {tab === 'planet' ? (
            <>
              {/* Interactive Equirectangular Sphere Map */}
              <div className="relative w-full aspect-[2/1] bg-slate-950 rounded-lg border border-slate-700/80 overflow-hidden">
                <svg viewBox="0 0 800 400" className="w-full h-full">
                  {/* Subtle latitude / longitude grid */}
                  {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <line key={`v${i}`} x1={i * 100} y1={0} x2={i * 100} y2={400} stroke="#1e293b" strokeWidth={1} />
                  ))}
                  {[1, 2, 3].map((i) => (
                    <line key={`h${i}`} x1={0} y1={i * 100} x2={800} y2={i * 100} stroke="#1e293b" strokeWidth={1} />
                  ))}
                  <line x1={0} y1={200} x2={800} y2={200} stroke="#334155" strokeWidth={1.5} strokeDasharray="6 4" />
                  <text x={14} y={24} fill="#64748b" fontSize={11} fontFamily="monospace">NORTH POLE (AETHER-01)</text>
                  <text x={14} y={386} fill="#64748b" fontSize={11} fontFamily="monospace">SOUTH POLE</text>

                  {/* Pins with collision-avoiding label offsets */}
                  {(() => {
                    const placed: Array<{ lx: number; ly: number }> = [];
                    return pins.map((p, idx) => {
                      const cx = Math.max(36, Math.min(764, p.u * 800));
                      const cy = Math.max(24, Math.min(376, p.v * 400));
                      const color =
                        p.kind === 'player'
                          ? '#34d399'
                          : p.kind === 'ship'
                          ? '#38bdf8'
                          : p.kind === 'nexus'
                          ? '#22d3ee'
                          : p.kind === 'warp_gate'
                          ? '#c084fc'
                          : p.kind === 'beacon'
                          ? '#facc15'
                          : '#f59e0b';

                      const candidates: Array<{ x: number; y: number; anchor: 'start' | 'end' | 'middle' }> = [
                        { x: cx + 14, y: cy + 4, anchor: 'start' },
                        { x: cx - 14, y: cy + 4, anchor: 'end' },
                        { x: cx, y: cy + 28, anchor: 'middle' },
                        { x: cx + 14, y: cy + 22, anchor: 'start' },
                        { x: cx - 14, y: cy + 22, anchor: 'end' },
                        { x: cx + 14, y: cy + 40, anchor: 'start' },
                        { x: cx - 14, y: cy + 40, anchor: 'end' },
                        { x: cx, y: cy + 52, anchor: 'middle' },
                      ];
                      let best = candidates[idx % candidates.length];
                      for (const c of candidates) {
                        const clampedY = Math.max(20, Math.min(384, c.y));
                        const boxX = c.anchor === 'end' ? c.x - 42 : c.anchor === 'start' ? c.x + 42 : c.x;
                        const overlaps = placed.some(
                          (q) => Math.abs(q.lx - boxX) < 88 && Math.abs(q.ly - clampedY) < 16
                        );
                        if (!overlaps) {
                          best = { ...c, y: clampedY };
                          break;
                        }
                      }
                      const boxX = best.anchor === 'end' ? best.x - 42 : best.anchor === 'start' ? best.x + 42 : best.x;
                      placed.push({ lx: boxX, ly: best.y });
                      const needsLeader = Math.hypot(best.x - cx, best.y - cy) > 22;

                      return (
                        <g key={p.id}>
                          {needsLeader && (
                            <line
                              x1={cx}
                              y1={cy}
                              x2={best.x}
                              y2={best.y - 3}
                              stroke={color}
                              strokeWidth={1}
                              opacity={0.55}
                              strokeDasharray="2 2"
                            />
                          )}
                          <circle cx={cx} cy={cy} r={p.kind === 'player' ? 5.5 : 8} fill={color} opacity={0.95} />
                          {p.kind !== 'player' && (
                            <circle cx={cx} cy={cy} r={13} fill="none" stroke={color} strokeWidth={1.3} opacity={0.48} />
                          )}
                          <text
                            x={best.x}
                            y={best.y}
                            textAnchor={best.anchor}
                            fill="#f8fafc"
                            fontSize={11}
                            fontFamily="sans-serif"
                            fontWeight="600"
                            stroke="#020617"
                            strokeWidth={3}
                            paintOrder="stroke"
                          >
                            {p.label}
                          </text>
                        </g>
                      );
                    });
                  })()}
                </svg>
              </div>

              {/* Fast-Travel Base Pins List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {basePins.map((p) => (
                  <div
                    key={p.id}
                    className="bg-slate-900/85 border border-slate-700/70 rounded p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">{p.label}</div>
                      <div className="text-[10px] font-mono-num text-slate-400">
                        {p.lat.toFixed(0)}° lat · {p.lon.toFixed(0)}° lon
                        {p.count ? ` · ${p.count} ${p.count === 1 ? 'part' : 'parts'}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onTeleportToDir(p.dir, p.label)}
                      className="px-2.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-[#05080f] text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Navigation className="w-3 h-3" /> Go
                    </button>
                  </div>
                ))}
              </div>

              {/* Quick Galactic Build Shortcuts */}
              <div className="bg-slate-900/60 border border-slate-700/60 rounded p-3 flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs text-slate-300 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Place Galactic structures to pin bases and link star systems:
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onStartBuildKind('base_beacon')}
                    className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[11px] font-semibold hover:bg-amber-500/30 cursor-pointer"
                  >
                    + Map Beacon
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartBuildKind('warp_gate')}
                    className="px-2.5 py-1 rounded bg-purple-500/20 border border-purple-400/50 text-purple-300 text-[11px] font-semibold hover:bg-purple-500/30 cursor-pointer"
                  >
                    + Warp Gate
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartBuildKind('colony_nexus')}
                    className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 text-[11px] font-semibold hover:bg-cyan-500/30 cursor-pointer"
                  >
                    + Colony Nexus
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Galactic Link Network KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-slate-900/80 border border-slate-700/60 rounded p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Warp Gates</div>
                  <div className="text-xl font-mono-num font-bold text-purple-300">{net.warpGateCount}</div>
                </div>
                <div className="bg-slate-900/80 border border-slate-700/60 rounded p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Subspace Relays</div>
                  <div className="text-xl font-mono-num font-bold text-sky-300">{net.relayCount}</div>
                </div>
                <div className="bg-slate-900/80 border border-slate-700/60 rounded p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Star Harvesters</div>
                  <div className="text-xl font-mono-num font-bold text-amber-300">{net.harvesterCount}</div>
                </div>
                <div className="bg-slate-900/80 border border-slate-700/60 rounded p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Colony Nexuses</div>
                  <div className="text-xl font-mono-num font-bold text-cyan-300">{net.nexusCount}</div>
                </div>
              </div>

              {/* Constellation Link Graph */}
              <div className="w-full h-56 bg-slate-950 rounded-lg border border-slate-700/80 overflow-hidden">
                <svg viewBox="0 0 800 220" className="w-full h-full">
                  {baseRecords.length === 0 ? (
                    <text x={400} y={115} textAnchor="middle" fill="#64748b" fontSize={13}>
                      Build a Map Beacon, Warp Gate, or Colony Nexus to link this star system.
                    </text>
                  ) : (
                    <>
                      {net.edges.map((e, idx) => {
                        const aIdx = baseRecords.findIndex((b) => b.id === e.fromId);
                        const bIdx = baseRecords.findIndex((b) => b.id === e.toId);
                        if (aIdx < 0 || bIdx < 0) return null;
                        const ax = 120 + (aIdx / Math.max(1, baseRecords.length - 1)) * 560;
                        const bx = 120 + (bIdx / Math.max(1, baseRecords.length - 1)) * 560;
                        const ay = 75 + (aIdx % 2) * 70;
                        const by = 75 + (bIdx % 2) * 70;
                        return (
                          <line
                            key={idx}
                            x1={ax}
                            y1={ay}
                            x2={bx}
                            y2={by}
                            stroke={e.kind === 'nexus' ? '#22d3ee' : e.kind === 'warp_gate' ? '#c084fc' : '#38bdf8'}
                            strokeWidth={2.5}
                            strokeDasharray={e.kind === 'subspace' ? '6 4' : undefined}
                            opacity={0.78}
                          />
                        );
                      })}
                      {baseRecords.map((b, idx) => {
                        const cx = baseRecords.length === 1 ? 400 : 120 + (idx / (baseRecords.length - 1)) * 560;
                        const cy = 75 + (idx % 2) * 70;
                        const col = b.hasColonyNexus ? '#22d3ee' : b.hasWarpGate ? '#c084fc' : '#facc15';
                        return (
                          <g key={b.id}>
                            <circle cx={cx} cy={cy} r={12} fill={col} />
                            <text x={cx} y={cy + 28} textAnchor="middle" fill="#f8fafc" fontSize={11} fontWeight="600">
                              {b.planetName}
                            </text>
                            <text x={cx} y={cy + 42} textAnchor="middle" fill="#94a3b8" fontSize={10}>
                              {b.systemName}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  )}
                </svg>
              </div>

              {/* Linked Base Jump Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {baseRecords.map((b) => (
                  <div
                    key={b.id}
                    className="bg-slate-900/85 border border-slate-700/70 rounded p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                        <Radio className="w-3.5 h-3.5 text-cyan-400" />
                        {b.planetName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {b.systemName} ({b.systemX}, {b.systemY}) · {b.structureCount} {b.structureCount === 1 ? 'structure' : 'structures'}
                        {b.hasWarpGate ? ' · Warp Gate' : ''}
                        {b.hasColonyNexus ? ' · Colony Nexus' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onWarpToBase(b)}
                      className="px-3 py-1.5 rounded bg-purple-500 hover:bg-purple-400 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Link2 className="w-3.5 h-3.5" /> Jump{warpCostLabel ? ` · ${warpCostLabel(b)}` : ''}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
