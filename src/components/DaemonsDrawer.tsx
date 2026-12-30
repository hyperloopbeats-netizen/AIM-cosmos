import { useState } from 'react';
import { X } from 'lucide-react';
import type { DaemonSquad, DaemonState } from '../game/types';

interface DaemonsDrawerProps {
  daemons: DaemonState[];
  onToggleDaemon: (id: string) => void;
  onSetAllEnabled: (enabled: boolean) => void;
  onClose: () => void;
}

const SQUADS: Array<'All' | DaemonSquad> = [
  'All',
  'Extraction',
  'Navigation',
  'Ecology',
  'Ship Home',
  'Matrix',
  'Integrity',
  'Aegis',
];

export function DaemonsDrawer({
  daemons,
  onToggleDaemon,
  onSetAllEnabled,
  onClose,
}: DaemonsDrawerProps) {
  const [squad, setSquad] = useState<'All' | DaemonSquad>('All');
  const activeCount = daemons.filter((d) => d.enabled).length;
  const totalCount = daemons.length;
  const totalPower = daemons.reduce((acc, d) => acc + (d.enabled ? d.powerDraw : 0), 0);
  const filtered = squad === 'All' ? daemons : daemons.filter((d) => d.squad === squad);

  return (
    <section
      aria-label={`${totalCount} Autonomous Daemons`}
      className="fixed top-16 left-4 right-4 md:left-auto md:w-[560px] bottom-24 hud-surface-strong rounded z-20 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b hud-divider">
        <div>
          <h2 className="font-display text-sm font-semibold text-white tracking-wide">
            Autonomous Daemons ({activeCount}/{totalCount} Active)
          </h2>
          <div className="text-[11px] text-slate-400 font-mono-num">
            Draw {totalPower.toFixed(1)} kW · 7 squads · continuous scheduler
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSetAllEnabled(activeCount < totalCount)}
            className="px-2.5 py-1 text-[11px] rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer whitespace-nowrap"
          >
            {activeCount < totalCount ? 'Resume All' : 'Pause All'}
          </button>
          <button
            type="button"
            aria-label="Close daemons panel"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 px-3 py-2 border-b hud-divider overflow-x-auto cosmos-scroll">
        {SQUADS.map((sq) => (
          <button
            key={sq}
            type="button"
            onClick={() => setSquad(sq)}
            className={`px-2.5 py-1 text-xs rounded whitespace-nowrap cursor-pointer ${
              squad === sq ? 'bg-[#f59e0b] text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {sq}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto cosmos-scroll divide-y divide-slate-800/70">
        {filtered.map((d) => (
          <div key={d.id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
            <span className="font-mono-num text-slate-500 w-6 shrink-0">
              {String(d.index).padStart(2, '0')}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-white truncate">{d.name}</span>
                <span className="text-[11px] text-slate-400 font-mono-num shrink-0">
                  {d.squad} · {d.lastOutput}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-slate-800 rounded overflow-hidden">
                  <div
                    className={`h-full ${d.enabled ? 'bg-[#38bdf8]' : 'bg-slate-600'}`}
                    style={{ width: `${Math.round(d.progress * 100)}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] text-slate-400 w-10 text-right">
                  ×{d.runs}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleDaemon(d.id)}
              className={`px-2.5 py-1 text-[11px] rounded font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                d.enabled
                  ? 'bg-slate-800 text-sky-300 hover:bg-slate-700'
                  : 'bg-slate-900 text-slate-500 hover:text-slate-300'
              }`}
            >
              {d.enabled ? 'Active' : 'Paused'}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
