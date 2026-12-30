import { HeartHandshake, X } from 'lucide-react';
import { CREW, crewSpec, memberOf, trustLevel, type CrewState } from '../game/crew';

interface CrewModalProps {
  crew: CrewState;
  onClose: () => void;
}

const LEVEL_LABEL = { loyal: 'Loyal', steady: 'Steady', wary: 'Wary' } as const;
const LEVEL_COLOR = { loyal: 'bg-emerald-400', steady: 'bg-sky-400', wary: 'bg-amber-400' } as const;

export function CrewModal({ crew, onClose }: CrewModalProps) {
  const banter = [...crew.banter].reverse().slice(0, 12);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-rose-300" />
              CREW
            </h2>
            <p className="text-xs text-slate-400">
              Your crew remember the voyage and how you treat them. Loyal crew work better, wary crew work worse.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close crew"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll grid gap-4 md:grid-cols-[1fr_16rem] text-xs">
          <div className="flex flex-col gap-2">
            {CREW.map((spec) => {
              const m = memberOf(crew, spec.id);
              const level = trustLevel(m.trust);
              return (
                <div key={spec.id} className="bg-slate-900/60 border border-slate-700/60 rounded p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-100 font-semibold">
                      {spec.name} <span className="text-slate-500 font-normal">{spec.role}</span>
                    </span>
                    <span className="text-slate-300">
                      {LEVEL_LABEL[level]} · {Math.round(m.trust)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 bg-slate-800 rounded overflow-hidden">
                    <div className={`h-full ${LEVEL_COLOR[level]}`} style={{ width: `${Math.round(m.trust)}%` }} />
                  </div>
                  <div className="mt-1.5 text-slate-400">
                    {level === 'steady'
                      ? `Loyal at 70: ${spec.perk.loyal}. Wary under 30: ${spec.perk.wary}.`
                      : level === 'loyal'
                      ? `Now: ${spec.perk.loyal}.`
                      : `Now: ${spec.perk.wary}.`}
                  </div>
                  {m.memories.length > 0 && (
                    <div className="mt-1 text-slate-300">Remembers: {m.memories.slice(0, 3).map((x) => x.text).join('; ')}</div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-col gap-1.5">
            <h3 className="text-slate-200 font-semibold">Crew chatter</h3>
            {banter.length === 0 && <p className="text-slate-500">Quiet so far. They talk once they have something to remember.</p>}
            {banter.map((b, i) => (
              <p key={`${b.t}-${i}`} className="text-slate-300">
                <span className="text-slate-100 font-medium">{crewSpec(b.speaker).name}:</span> {b.text}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
