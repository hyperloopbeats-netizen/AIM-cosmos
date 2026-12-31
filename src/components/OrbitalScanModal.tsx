import { ScanSearch, X } from 'lucide-react';
import { GRID, PULSES, SWEEP_FUEL, heatWord, pulsesLeft, type ScanSweep } from '../game/orbitalScan';

interface OrbitalScanModalProps {
  planetName: string;
  hasSite: boolean;
  alreadyFound: string | null;
  sweep: ScanSweep | null;
  fuel: number;
  onStart: () => void;
  onPulse: (x: number, y: number) => void;
  onClose: () => void;
}

const HEAT = ['bg-emerald-400', 'bg-amber-400', 'bg-orange-500/80', 'bg-sky-700/80', 'bg-slate-700'];

export function OrbitalScanModal({ planetName, hasSite, alreadyFound, sweep, fuel, onStart, onPulse, onClose }: OrbitalScanModalProps) {
  const left = sweep ? pulsesLeft(sweep) : 0;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-md hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <ScanSearch className="w-5 h-5 text-emerald-300" />
              ORBITAL SCAN · {planetName.toUpperCase()}
            </h2>
            <p className="text-xs text-slate-400">Pulse cells of the surface. Each reading says how many cells away the hidden site is.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close orbital scan" className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-3 text-xs">
          {alreadyFound ? (
            <p className="text-emerald-300">You found the {alreadyFound.toLowerCase()} here. Land there from the Sites list in the Atlas.</p>
          ) : !sweep || (!sweep.found && left <= 0) ? (
            <div className="flex flex-col gap-2 text-slate-300">
              {sweep && !sweep.found && <p className="text-amber-300">The sweep ran out of pulses. A new sweep starts fresh.</p>}
              <p>A sweep gives you {PULSES} pulses. {hasSite ? '' : 'Your instruments can still sweep, though this world may hide nothing.'}</p>
              <button
                type="button"
                disabled={fuel < SWEEP_FUEL}
                onClick={onStart}
                className="self-start px-3 py-1.5 rounded border text-xs font-medium cursor-pointer disabled:opacity-40 bg-emerald-500/20 border-emerald-400/60 text-emerald-100"
              >
                Start a sweep ({SWEEP_FUEL} fuel)
              </button>
            </div>
          ) : null}

          {sweep && !alreadyFound && (
            <>
              <div className="text-slate-300">{sweep.found ? 'Site located.' : `${left} pulses left`}</div>
              <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${GRID}, minmax(0, 1fr))` }} role="grid" aria-label="Surface grid">
                {Array.from({ length: GRID * GRID }, (_, i) => {
                  const x = i % GRID;
                  const y = Math.floor(i / GRID);
                  const p = sweep.probes.find((q) => q.x === x && q.y === y);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={!!p || sweep.found || left <= 0}
                      onClick={() => onPulse(x, y)}
                      aria-label={p ? `Cell ${x + 1}, ${y + 1}: ${heatWord(p.distance)}` : `Pulse cell ${x + 1}, ${y + 1}`}
                      className={`aspect-square rounded text-[10px] font-semibold text-slate-950 cursor-pointer disabled:cursor-default ${p ? HEAT[Math.min(4, p.distance)] : 'bg-slate-900 border border-slate-700 hover:bg-slate-800'}`}
                    >
                      {p ? (p.distance === 0 ? '◎' : p.distance) : ''}
                    </button>
                  );
                })}
              </div>
              {sweep.probes.length > 0 && <div className="text-slate-400">Last reading: {heatWord(sweep.probes[sweep.probes.length - 1].distance)}</div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
