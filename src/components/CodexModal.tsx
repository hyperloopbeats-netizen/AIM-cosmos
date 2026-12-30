import { RenameButton } from './RenameButton';
import { useMemo, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { systemCompletion, type CodexState, type WorldEntry } from '../game/codex';
import { beltFor, getBodiesForSun, sunFor } from '../game/worldTypes';
import { getStarSystem } from '../game/universe';

interface CodexModalProps {
  codex: CodexState;
  /** "x:y:sun" for where the ship is now. */
  currentSystem: string;
  currentSystemName: string;
  /** Food web on the current planet (roadmap item 18). */
  ecologyLine?: string;
  /** Your names for species, by codex key (extra item E7). */
  speciesNames?: Record<string, string>;
  onRenameSpecies?: (key: string, name: string) => void;
  onClose: () => void;
}

type Tab = 'systems' | 'species' | 'log';

function parseSystemKey(key: string): [number, number, number] | null {
  const m = /^(-?\d+):(-?\d+):(\d+)$/.exec(key);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function completionFor(codex: CodexState, key: string) {
  const parts = parseSystemKey(key);
  if (!parts) return null;
  const [x, y, s] = parts;
  const bodies = getBodiesForSun(x, y, s);
  const belt = beltFor(sunFor(x, y, s), bodies);
  return systemCompletion(codex, bodies, key, !!belt);
}

function formatWhen(at: number): string {
  if (!at) return '';
  const d = new Date(at);
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}

export function CodexModal({ codex, currentSystem, currentSystemName, ecologyLine, speciesNames = {}, onRenameSpecies, onClose }: CodexModalProps) {
  const [tab, setTab] = useState<Tab>('systems');

  const systems = useMemo(() => {
    const byKey = new Map<string, WorldEntry[]>();
    byKey.set(currentSystem, []);
    for (const w of Object.values(codex.worlds)) {
      const list = byKey.get(w.system) ?? [];
      list.push(w);
      byKey.set(w.system, list);
    }
    return Array.from(byKey.entries()).map(([key, worlds]) => {
      const parts = parseSystemKey(key);
      const name = key === currentSystem ? currentSystemName : parts ? getStarSystem(parts[0], parts[1]).name : key;
      return { key, name, worlds, completion: completionFor(codex, key) };
    });
  }, [codex, currentSystem, currentSystemName]);

  const species = useMemo(
    () => Object.values(codex.species).sort((a, b) => a.firstAt - b.firstAt),
    [codex.species]
  );
  const finds = useMemo(() => Object.values(codex.finds).sort((a, b) => b.at - a.at), [codex.finds]);
  const log = useMemo(() => [...codex.log].reverse(), [codex.log]);
  const worldsLanded = Object.values(codex.worlds).filter((w) => w.landed).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-sky-300" />
              CODEX · Ship's Log
            </h2>
            <p className="text-xs text-slate-400">
              Species: <span className="text-emerald-300">{species.length}</span>
              {' · '}Worlds landed: <span className="text-sky-300">{worldsLanded}</span>
              {' · '}Finds: <span className="text-amber-300">{finds.length}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close codex"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 p-2 bg-slate-950/60 border-b hud-divider">
          {(['systems', 'species', 'log'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-1.5 text-xs font-medium rounded uppercase cursor-pointer ${
                tab === t ? 'bg-sky-400 text-[#05080f] font-semibold' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t === 'systems' ? 'Systems' : t === 'species' ? 'Species' : "Ship's log"}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-2 text-xs">
          {tab === 'systems' &&
            systems.map((sys) => {
              const c = sys.completion;
              const pct = c ? Math.round(c.share * 100) : 0;
              return (
                <div key={sys.key} className="bg-slate-900/60 border border-slate-700/60 rounded p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-slate-100 font-semibold">
                      {sys.name}
                      {sys.key === currentSystem && <span className="ml-2 text-[10px] text-sky-300">here</span>}
                    </div>
                    <div className="text-slate-300">{c ? `${c.done} / ${c.total} · ${pct}%` : ''}</div>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded bg-slate-800 overflow-hidden">
                    <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                  </div>
                  {sys.worlds.length > 0 && (
                    <div className="mt-1.5 text-[11px] text-slate-400">
                      {sys.worlds
                        .map((w) => `${w.name}${w.landed ? ' (landed)' : ''}${w.scanned ? ' (scanned)' : ''}${w.skimmed ? ' (skimmed)' : ''}`)
                        .join(' · ')}
                    </div>
                  )}
                  {c && c.remaining.length > 0 && (
                    <div className="mt-1 text-[11px] text-slate-500">Still to do: {c.remaining.slice(0, 4).join(', ')}{c.remaining.length > 4 ? ` and ${c.remaining.length - 4} more` : ''}</div>
                  )}
                </div>
              );
            })}

          {tab === 'species' && (
            <>
              {ecologyLine && (
                <div className="bg-slate-900/70 border border-emerald-800/60 rounded px-3 py-2 text-emerald-200">{ecologyLine}</div>
              )}
              {species.length === 0 && <p className="text-slate-400">No species yet. Defeat or tame a creature to log it.</p>}
              {species.map((sp) => (
                <div key={`${sp.tier}:${sp.name}`} className="flex items-center justify-between gap-3 bg-slate-900/60 border border-slate-700/60 rounded px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-slate-100 flex items-center gap-1">
                      <span>{speciesNames[`${sp.tier}:${sp.name}`] ?? sp.name}</span>
                      {speciesNames[`${sp.tier}:${sp.name}`] && <span className="text-[10px] text-slate-500">({sp.name})</span>}
                      <span className="text-[10px] text-slate-400 uppercase">{sp.tier}</span>
                      {onRenameSpecies && (
                        <RenameButton
                          current={speciesNames[`${sp.tier}:${sp.name}`] ?? sp.name}
                          label={sp.name}
                          onRename={(n) => onRenameSpecies(`${sp.tier}:${sp.name}`, n)}
                        />
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">Seen on {sp.worlds.join(', ')}</div>
                  </div>
                  <div className="text-right text-[11px] text-slate-300 shrink-0">
                    {sp.defeated > 0 && <div>Defeated {sp.defeated}</div>}
                    {sp.tamed > 0 && <div className="text-emerald-300">Tamed {sp.tamed}</div>}
                  </div>
                </div>
              ))}
              {finds.length > 0 && <div className="mt-2 text-slate-400 uppercase text-[10px] tracking-wide">Finds</div>}
              {finds.map((f) => (
                <div key={`${f.kind}:${f.world}:${f.name}`} className="flex items-center justify-between bg-slate-900/40 border border-slate-800 rounded px-3 py-1.5">
                  <span className="text-amber-200">{f.name}</span>
                  <span className="text-[10px] text-slate-400">{f.kind === 'habitat' ? `Habitat on ${f.world}` : 'Asteroid belt'}</span>
                </div>
              ))}
            </>
          )}

          {tab === 'log' && (
            <>
              {log.length === 0 && <p className="text-slate-400">The log is empty. Land, scan or jump to start it.</p>}
              {log.map((e, i) => (
                <div key={`${e.at}-${i}`} className="flex gap-3 border-b border-slate-800/70 py-1">
                  <span className="w-28 shrink-0 text-[10px] text-slate-500">{formatWhen(e.at)}</span>
                  <span className="text-slate-200">{e.text}</span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
