import { Satellite, X } from 'lucide-react';
import { DOCK_FUEL, MAX_ACTIVE, missionProgress, quoteService, type Station, type StationMission, type StationsState } from '../game/stations';
import type { ResourceId } from '../game/types';
import { factionById } from '../game/factions';

interface StationModalProps {
  station: Station | null;
  docked: boolean;
  inSpace: boolean;
  refusal: string | null;
  fuel: number;
  maxFuel: number;
  hull: number;
  maxHull: number;
  credits: number;
  board: StationMission[];
  stations: StationsState;
  floraScanned: number;
  holdOf: (id: ResourceId) => number;
  onDock: () => void;
  onBuy: (what: 'fuel' | 'hull', units: number, cost: number) => void;
  onAccept: (m: StationMission) => void;
  onAbandon: (id: string) => void;
  onClaim: (m: StationMission) => void;
  onClose: () => void;
}

const btn = 'px-3 py-1.5 rounded border text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

export function StationModal(p: StationModalProps) {
  const st = p.station;
  const fuelQ = st ? quoteService(st.fuelPrice, p.maxFuel - p.fuel, p.credits) : null;
  const hullQ = st ? quoteService(st.repairPrice, p.maxHull - p.hull, p.credits) : null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Satellite className="w-5 h-5 text-cyan-300" />
              {st ? st.name.toUpperCase() : 'NO STATION HERE'}
            </h2>
            <p className="text-xs text-slate-400">
              {st
                ? `${st.faction ? `${factionById(st.faction).name} station` : 'Independent station'} · fuel ${st.fuelPrice} cr · repairs ${st.repairPrice} cr per point`
                : 'This system has no station. About half of all systems have one, and home always does.'}
            </p>
          </div>
          <button type="button" onClick={p.onClose} aria-label="Close station" className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-4 text-xs">
          {st && !p.docked && (
            <div className="flex flex-col gap-2 text-slate-300">
              {p.refusal ? (
                <p className="text-rose-300">{p.refusal}</p>
              ) : !p.inSpace ? (
                <p>Launch into orbit to dock.</p>
              ) : (
                <button type="button" className={`${btn} self-start bg-cyan-500/20 border-cyan-400/60 text-cyan-100`} disabled={p.fuel < DOCK_FUEL} onClick={p.onDock}>
                  Dock ({DOCK_FUEL} fuel)
                </button>
              )}
            </div>
          )}

          {st && p.docked && (
            <>
              <section className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className={`${btn} bg-sky-500/15 border-sky-400/50 text-sky-100`}
                  disabled={!fuelQ || fuelQ.units <= 0}
                  onClick={() => fuelQ && p.onBuy('fuel', fuelQ.units, fuelQ.cost)}
                >
                  {fuelQ && fuelQ.units > 0 ? `Refuel ${fuelQ.units} for ${fuelQ.cost} cr` : p.fuel >= p.maxFuel ? 'Tanks are full' : 'Not enough credits'}
                </button>
                <button
                  type="button"
                  className={`${btn} bg-emerald-500/15 border-emerald-400/50 text-emerald-100`}
                  disabled={!hullQ || hullQ.units <= 0}
                  onClick={() => hullQ && p.onBuy('hull', hullQ.units, hullQ.cost)}
                >
                  {hullQ && hullQ.units > 0 ? `Repair ${hullQ.units} hull for ${hullQ.cost} cr` : p.hull >= p.maxHull ? 'Hull is intact' : 'Not enough credits'}
                </button>
              </section>

              <section>
                <h3 className="text-slate-200 font-semibold mb-1.5">Mission board</h3>
                {p.board.length === 0 && <p className="text-slate-500">Nothing new. The board changes every 20 minutes.</p>}
                <div className="flex flex-col gap-1.5">
                  {p.board.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2 bg-slate-900/60 border border-slate-700/60 rounded px-3 py-2">
                      <span className="text-slate-200">{m.title} <span className="text-amber-300">· {m.reward} cr</span></span>
                      <button
                        type="button"
                        className={`${btn} bg-slate-800 border-slate-600 text-slate-100`}
                        disabled={p.stations.active.length >= MAX_ACTIVE}
                        title={p.stations.active.length >= MAX_ACTIVE ? `You can run ${MAX_ACTIVE} missions at once` : undefined}
                        onClick={() => p.onAccept(m)}
                      >
                        Accept
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          <section>
            <h3 className="text-slate-200 font-semibold mb-1.5">Your station missions ({p.stations.active.length}/{MAX_ACTIVE})</h3>
            {p.stations.active.length === 0 && <p className="text-slate-500">None yet. Dock at a station to take one.</p>}
            <div className="flex flex-col gap-1.5">
              {p.stations.active.map((m) => {
                const prog = missionProgress(m, p.docked ? st : null, { pirates: p.stations.pirates, floraScanned: p.floraScanned, holdOf: p.holdOf });
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2 bg-slate-900/40 border border-slate-800 rounded px-3 py-2">
                    <div>
                      <div className="text-slate-200">{m.title} <span className="text-amber-300">· {m.reward} cr</span></div>
                      <div className="text-slate-500">From {m.fromName} · {prog.line}</div>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      {prog.canClaimHere && (
                        <button type="button" className={`${btn} bg-amber-500/20 border-amber-400/60 text-amber-100`} onClick={() => p.onClaim(m)}>
                          Hand in
                        </button>
                      )}
                      <button type="button" className={`${btn} bg-slate-900 border-slate-700 text-slate-400`} onClick={() => p.onAbandon(m.id)}>
                        Drop
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
