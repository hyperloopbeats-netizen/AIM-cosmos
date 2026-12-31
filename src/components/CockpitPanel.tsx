import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Alarm, Gauge } from '../game/cockpit';

interface CockpitPanelProps {
  gauges: Gauge[];
  alarms: Alarm[];
  collapsed: boolean;
  onToggle: () => void;
  /** The navigation target and its advice (extra item I7). */
  navLine?: string | null;
  onClearTarget?: () => void;
}

const BAR = { ok: 'bg-sky-400', warning: 'bg-amber-400', critical: 'bg-rose-500' } as const;

/** The ship's console in space: real gauges, and alarms that flash. */
export function CockpitPanel({ gauges, alarms, collapsed, onToggle, navLine, onClearTarget }: CockpitPanelProps) {
  const critical = alarms.some((a) => a.level === 'critical');
  return (
    <section
      aria-label="Cockpit"
      className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,30rem)] hud-surface rounded border ${critical ? 'border-rose-500/70' : 'border-slate-600/50'} text-[11px]`}
    >
      <button type="button" onClick={onToggle} className="w-full flex items-center justify-between px-3 py-1.5 cursor-pointer" aria-expanded={!collapsed}>
        <span className="font-display tracking-widest text-slate-300">COCKPIT</span>
        <span className="flex items-center gap-2">
          {alarms.slice(0, 3).map((a) => (
            <span
              key={a.id}
              role={a.level === 'critical' ? 'alert' : undefined}
              className={`px-1.5 py-0.5 rounded font-semibold ${a.level === 'critical' ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-500/25 text-amber-200'}`}
            >
              {a.text}
            </span>
          ))}
          {collapsed ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </span>
      </button>
      {navLine && (
        <div className="flex items-center justify-between gap-2 px-3 pb-1.5 text-cyan-200">
          <span>{navLine}</span>
          {onClearTarget && (
            <button type="button" onClick={onClearTarget} className="text-slate-400 hover:text-white cursor-pointer shrink-0" aria-label="Clear navigation target">
              Clear
            </button>
          )}
        </div>
      )}
      {!collapsed && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 px-3 pb-2.5">
          {gauges.map((g) => (
            <div key={g.id}>
              <div className="flex justify-between text-slate-400">
                <span>{g.label}</span>
                <span className={g.level === 'ok' ? 'text-slate-300 font-mono-num' : g.level === 'warning' ? 'text-amber-200 font-mono-num' : 'text-rose-300 font-mono-num'}>{g.readout}</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                <div className={`h-full ${BAR[g.level]}`} style={{ width: `${Math.max(0, Math.min(100, (g.value / Math.max(0.0001, g.max)) * 100))}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
