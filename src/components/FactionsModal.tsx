import { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { RESOURCES } from '../game/types';
import { FACTIONS, attitudeOf, contractFor, factionById, type FactionId, type FactionState } from '../game/factions';

interface FactionsModalProps {
  factions: FactionState;
  /** The faction whose space the ship is in, if any. */
  here: FactionId | null;
  systemName: string;
  recent: string;
  onClose: () => void;
}

interface EnvoyReply {
  greeting: string;
  request: string;
  tip: string;
  note?: string;
}

const ATTITUDE_CLASS: Record<string, string> = {
  hostile: 'text-rose-400',
  wary: 'text-amber-300',
  neutral: 'text-slate-300',
  friendly: 'text-emerald-300',
  allied: 'text-sky-300',
};

const resName = (id: string) => RESOURCES.find((r) => r.id === id)?.name ?? id;

export function FactionsModal({ factions, here, systemName, recent, onClose }: FactionsModalProps) {
  const [prompt, setPrompt] = useState('');
  const [reply, setReply] = useState<EnvoyReply | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const hail = async () => {
    if (!here) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/agents/envoy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, context: { factionId: here, standing: factions.standing[here], systemName, recent } }),
      });
      const data = await resp.json();
      if (!resp.ok) setError(data?.error || 'The envoy did not answer.');
      else setReply(data as EnvoyReply);
    } catch {
      setError('Unable to reach the envoy channel.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Flag className="w-5 h-5 text-fuchsia-300" />
              FACTIONS · {here ? `${factionById(here).name} space` : 'Unclaimed space'}
            </h2>
            <p className="text-xs text-slate-400">
              Standing moves with what you do in each faction's space. Terminals there pay more for what it wants.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close factions"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-3 text-xs">
          {here && (
            <section className="bg-slate-900/70 border border-fuchsia-700/50 rounded p-3 flex flex-col gap-2">
              <div className="text-slate-100 font-semibold">Hail the {factionById(here).name} envoy</div>
              <div className="flex gap-2">
                <input
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value.slice(0, 200))}
                  placeholder="Ask about their worlds, or leave blank to hail"
                  className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={hail}
                  className="px-3 py-1 rounded bg-fuchsia-500/20 border border-fuchsia-400/60 text-fuchsia-100 disabled:opacity-40 cursor-pointer"
                >
                  {loading ? 'Hailing' : 'Hail'}
                </button>
              </div>
              {error && <div className="text-rose-300">{error}</div>}
              {reply && (
                <div className="text-slate-200 space-y-1">
                  <p>{reply.greeting}</p>
                  <p className="text-slate-300">{reply.request}</p>
                  <p className="text-slate-400">{reply.tip}</p>
                  {reply.note && <p className="text-[10px] text-slate-500">{reply.note}</p>}
                </div>
              )}
            </section>
          )}

          {FACTIONS.map((f) => {
            const standing = factions.standing[f.id];
            const att = attitudeOf(standing);
            const c = contractFor(factions, f.id);
            const pct = Math.round((standing + 100) / 2);
            return (
              <div key={f.id} className={`bg-slate-900/60 border rounded p-3 ${here === f.id ? 'border-fuchsia-500/60' : 'border-slate-700/60'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold" style={{ color: f.color }}>
                    {f.name} <span className="text-[10px] text-slate-400 font-normal">{f.kind}</span>
                  </div>
                  <div className={ATTITUDE_CLASS[att]}>
                    {att[0].toUpperCase() + att.slice(1)} · {standing > 0 ? '+' : ''}{Math.round(standing)}
                  </div>
                </div>
                <div className="mt-1 h-1.5 rounded bg-slate-800 overflow-hidden">
                  <div className="h-full" style={{ width: `${pct}%`, background: f.color }} />
                </div>
                <p className="mt-1.5 text-slate-400">{f.blurb}</p>
                <div className="mt-1 text-slate-300">
                  Wants {resName(f.wants[0])} and {resName(f.wants[1])} · sells {resName(f.offers)} cheap
                </div>
                <div className="mt-1 text-slate-400">
                  {c
                    ? `Contract: sell ${c.target} ${resName(c.resourceId)} in their space (${c.progress} / ${c.target}) for ${c.reward} cr and +10 standing`
                    : 'No contract while they are hostile'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
