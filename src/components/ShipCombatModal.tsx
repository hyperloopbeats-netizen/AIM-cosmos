import { Crosshair, Radio, Rocket, Coins, X } from 'lucide-react';
import { EVADE_FUEL, type CombatAction, type ShipEncounter } from '../game/spaceHazards';

interface ShipCombatModalProps {
  encounter: ShipEncounter;
  hull: number;
  maxHull: number;
  fuel: number;
  credits: number;
  onAction: (a: CombatAction) => void;
  onClose: () => void;
}

const END_TITLE = {
  won: 'Victory',
  fled: 'You got away',
  paid: 'They let you go',
  lost: 'Ship disabled',
  passed: 'Inspection passed',
} as const;

function Bar({ value, max, tone }: { value: number; max: number; tone: string }) {
  return (
    <div className="h-2 bg-slate-800 rounded overflow-hidden">
      <div className={`h-full ${tone}`} style={{ width: `${Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))}%` }} />
    </div>
  );
}

export function ShipCombatModal({ encounter: e, hull, maxHull, fuel, credits, onAction, onClose }: ShipCombatModalProps) {
  const btn = 'flex items-center justify-center gap-1.5 px-3 py-2 rounded border text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75" role="dialog" aria-label={`Encounter with ${e.name}`}>
      <div className="w-full max-w-lg hud-surface rounded-lg border border-rose-500/40 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">{e.over ? END_TITLE[e.over] : e.name}</h2>
            <p className="text-xs text-slate-400">
              {e.kind === 'pirate' ? 'Pirates' : e.hostile ? 'Hostile patrol' : 'Patrol inspection'}
              {e.demand > 0 && !e.over ? ` · asking ${e.demand} credits` : ''}
            </p>
          </div>
          {e.over && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close encounter"
              className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 flex flex-col gap-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-slate-300"><span>Your hull</span><span>{Math.round(hull)} / {Math.round(maxHull)}</span></div>
              <Bar value={hull} max={maxHull} tone="bg-sky-400" />
            </div>
            <div>
              <div className="flex justify-between text-slate-300"><span>{e.name}</span><span>{Math.round(e.hull)} / {e.maxHull}</span></div>
              <Bar value={e.hull} max={e.maxHull} tone="bg-rose-400" />
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded p-2.5 min-h-[7rem] flex flex-col gap-1">
            {e.log.map((line, i) => (
              <p key={i} className={i === e.log.length - 1 ? 'text-slate-100' : 'text-slate-400'}>{line}</p>
            ))}
          </div>

          {!e.over ? (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={`${btn} bg-rose-500/20 border-rose-400/60 text-rose-100`} onClick={() => onAction('fire')}>
                <Crosshair className="w-3.5 h-3.5" /> Fire
              </button>
              <button type="button" className={`${btn} bg-sky-500/15 border-sky-400/50 text-sky-100`} disabled={fuel < EVADE_FUEL} onClick={() => onAction('evade')}>
                <Rocket className="w-3.5 h-3.5" /> Evade ({EVADE_FUEL} fuel)
              </button>
              <button type="button" className={`${btn} bg-slate-800 border-slate-600 text-slate-200`} onClick={() => onAction('hail')}>
                <Radio className="w-3.5 h-3.5" /> Hail
              </button>
              <button
                type="button"
                className={`${btn} bg-amber-500/15 border-amber-400/50 text-amber-100`}
                disabled={e.demand <= 0 || credits < e.demand}
                onClick={() => onAction('pay')}
              >
                <Coins className="w-3.5 h-3.5" /> {e.demand > 0 ? `Pay ${e.demand}` : 'Pay'}
              </button>
            </div>
          ) : (
            <button type="button" className={`${btn} bg-slate-800 border-slate-600 text-slate-100`} onClick={onClose}>
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
