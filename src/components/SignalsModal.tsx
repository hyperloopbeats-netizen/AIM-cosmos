import { Radar, X } from 'lucide-react';
import type { SiteOutcome, SpaceSite } from '../game/spaceSites';

interface SignalsModalProps {
  sites: SpaceSite[];
  explored: string[];
  inSpace: boolean;
  fuel: number;
  last: { site: SpaceSite; outcome: SiteOutcome } | null;
  onExplore: (site: SpaceSite, boarded?: boolean) => void;
  /** Spacewalks (extra item E3): why one can't start, or null, and the hull to patch. */
  walkRefusal: string | null;
  hullMissing: number;
  alloyPlates: number;
  onRepairWalk: () => void;
  onClose: () => void;
}

export function SignalsModal({ sites, explored, inSpace, fuel, last, onExplore, walkRefusal, hullMissing, alloyPlates, onRepairWalk, onClose }: SignalsModalProps) {
  const canWalk = inSpace && !walkRefusal;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Radar className="w-5 h-5 text-violet-300" />
              WRECKS AND SIGNALS
            </h2>
            <p className="text-xs text-slate-400">Things drifting in this system. Each can be explored once, from orbit.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close wrecks and signals" className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-2 text-xs">
          {last && (
            <div className="bg-violet-950/40 border border-violet-700/50 rounded p-3 text-slate-200">
              <div className="font-semibold text-violet-200">{last.site.name}</div>
              <p>{last.outcome.text}</p>
              {last.outcome.lore && <p className="mt-1 italic text-slate-300">{last.outcome.lore}</p>}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 bg-slate-900/40 border border-slate-800 rounded px-3 py-2">
            <div>
              <div className="text-slate-100">Spacewalk to repair the hull</div>
              <div className="text-slate-500">
                {!inSpace ? 'Launch into orbit first.' : walkRefusal ?? `Costs suit oxygen and stamina.${alloyPlates > 0 ? ' Brings an alloy plate for a bigger patch.' : ''}`}
              </div>
            </div>
            <button
              type="button"
              disabled={!canWalk || hullMissing <= 0}
              onClick={onRepairWalk}
              className="px-3 py-1.5 rounded border text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-sky-500/15 border-sky-400/50 text-sky-100 shrink-0"
            >
              {hullMissing <= 0 ? 'Hull intact' : 'Go outside'}
            </button>
          </div>
          {sites.length === 0 && <p className="text-slate-400">Nothing drifting here. Systems further from home hold more.</p>}
          {sites.map((s) => {
            const done = explored.includes(s.id);
            return (
              <div key={s.id} className="flex items-center justify-between gap-2 bg-slate-900/60 border border-slate-700/60 rounded px-3 py-2">
                <div>
                  <div className="text-slate-100">{s.name}</div>
                  <div className="text-slate-500">{s.kind === 'wreck' ? 'Derelict ship' : 'Unknown signal'} · {s.fuel} fuel to reach</div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                {s.kind === 'wreck' && !done && (
                  <button
                    type="button"
                    disabled={!canWalk || fuel < s.fuel}
                    title="Board on a spacewalk: more salvage, more risk"
                    onClick={() => onExplore(s, true)}
                    className="px-3 py-1.5 rounded border text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-sky-500/15 border-sky-400/50 text-sky-100"
                  >
                    Board
                  </button>
                )}
                <button
                  type="button"
                  disabled={done || !inSpace || fuel < s.fuel}
                  title={!inSpace ? 'Launch into orbit first' : undefined}
                  onClick={() => onExplore(s)}
                  className="px-3 py-1.5 rounded border text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-violet-500/20 border-violet-400/60 text-violet-100"
                >
                  {done ? 'Explored' : s.kind === 'wreck' ? 'Send drones' : 'Explore'}
                </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
