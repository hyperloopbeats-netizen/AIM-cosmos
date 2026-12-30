import { useState } from 'react';
import { X } from 'lucide-react';
import type { DaemonSquad, DaemonState } from '../game/types';
import { COLONY_ROLE, canPostAt, daemonLevel, runsToNextLevel, type DaemonPost } from '../game/daemonOps';

export interface DaemonSite {
  kind: DaemonPost['kind'];
  id: string;
  name: string;
}

interface DaemonsDrawerProps {
  daemons: DaemonState[];
  powered: Set<string>;
  powerCap: number;
  powerUsed: number;
  posts: Record<string, DaemonPost>;
  sites: DaemonSite[];
  onAssign: (id: string, post: DaemonPost | null) => void;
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
  powered,
  powerCap,
  powerUsed,
  posts,
  sites,
  onAssign,
  onToggleDaemon,
  onSetAllEnabled,
  onClose,
}: DaemonsDrawerProps) {
  const [squad, setSquad] = useState<'All' | DaemonSquad>('All');
  const activeCount = daemons.filter((d) => d.enabled).length;
  const totalCount = daemons.length;
  const awayCount = Object.keys(posts).length;
  const unpowered = daemons.filter((d) => d.enabled && !posts[d.id] && !powered.has(d.id)).length;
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
            Ship power {powerUsed.toFixed(1)} / {powerCap.toFixed(1)} kW
            {unpowered > 0 ? ` · ${unpowered} without power` : ''}
            {awayCount > 0 ? ` · ${awayCount} posted away` : ''}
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
        {unpowered > 0 && (
          <p className="px-4 py-2 text-[11px] text-amber-300/90">
            The ship runs daemons in order until its power is spent. Pause the ones you don't need, post some to a colony or rig, or
            upgrade the warp drive, shielding or bio scanner for more power.
          </p>
        )}
        {filtered.map((d) => {
          const post = posts[d.id];
          const level = daemonLevel(d.runs);
          const toNext = runsToNextLevel(d.runs);
          const options = sites.filter((st) => canPostAt(d.squad, st.kind));
          const noPower = d.enabled && !post && !powered.has(d.id);
          return (
          <div key={d.id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
            <span className="font-mono-num text-slate-500 w-6 shrink-0">
              {String(d.index).padStart(2, '0')}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-white truncate">
                  {d.name} <span className="text-amber-300 font-mono-num">Lv {level}</span>
                  {toNext !== null && <span className="text-slate-500 font-normal"> · {toNext} runs to next</span>}
                </span>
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
              {options.length > 0 && (
                <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500">Post</span>
                  <select
                    aria-label={`Where ${d.name} works`}
                    value={post ? `${post.kind}:${post.id}` : 'ship'}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === 'ship') return onAssign(d.id, null);
                      const i = v.indexOf(':');
                      onAssign(d.id, { kind: v.slice(0, i) as DaemonPost['kind'], id: v.slice(i + 1) });
                    }}
                    className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-slate-200"
                  >
                    <option value="ship">Ship</option>
                    {options.map((st) => (
                      <option key={`${st.kind}:${st.id}`} value={`${st.kind}:${st.id}`}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                  {post && (
                    <span className="text-teal-300">
                      {post.kind === 'rig' ? 'more rig output' : `more ${COLONY_ROLE[d.squad] ?? 'help'}`}
                    </span>
                  )}
                </div>
              )}
            </div>
            {post ? (
              <span className="px-2.5 py-1 text-[11px] rounded bg-teal-900/50 text-teal-200 whitespace-nowrap shrink-0">On site</span>
            ) : (
            <button
              type="button"
              onClick={() => onToggleDaemon(d.id)}
              className={`px-2.5 py-1 text-[11px] rounded font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                d.enabled
                  ? 'bg-slate-800 text-sky-300 hover:bg-slate-700'
                  : 'bg-slate-900 text-slate-500 hover:text-slate-300'
              }`}
            >
              {noPower ? 'No power' : d.enabled ? 'Active' : 'Paused'}
            </button>
            )}
          </div>
          );
        })}
      </div>
    </section>
  );
}
