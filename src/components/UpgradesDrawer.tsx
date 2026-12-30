import { X } from 'lucide-react';
import { RESOURCES, type ResourceBag, type ResourceId, type ShipStats, type UpgradeId } from '../game/types';
import { UPGRADE_SPECS, canAffordUpgrade, sumCargo } from '../game/upgrades';

interface UpgradesDrawerProps {
  resources: ResourceBag;
  upgrades: Record<UpgradeId, number>;
  stats: ShipStats;
  onUpgrade: (id: UpgradeId) => void;
  onRefuelWithCredits: () => void;
  onClose: () => void;
}

export function UpgradesDrawer({
  resources,
  upgrades,
  stats,
  onUpgrade,
  onRefuelWithCredits,
  onClose,
}: UpgradesDrawerProps) {
  const cargoUsed = sumCargo(resources);

  return (
    <section
      aria-label="Modular Ship Upgrades"
      className="fixed top-16 right-4 bottom-24 w-88 hud-surface-strong rounded z-20 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b hud-divider">
        <div>
          <h2 className="font-display text-sm font-semibold text-white tracking-wide">AETHER-01 Upgrades</h2>
          <div className="text-[11px] text-slate-400 font-mono-num">
            Cargo {cargoUsed}/{stats.cargoCapacity} · Fuel {Math.round(stats.fuel)}/{stats.maxFuel}
          </div>
        </div>
        <button
          type="button"
          aria-label="Close upgrades panel"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto cosmos-scroll p-4 space-y-4">
        {/* Compact cargo readout grid */}
        <div className="grid grid-cols-2 gap-1.5 text-xs">
          {RESOURCES.map((r) => (
            <div key={r.id} className="flex items-center justify-between bg-slate-950/70 border border-slate-800 rounded px-2.5 py-1.5">
              <span className="text-slate-300 flex items-center gap-1.5">
                <span className="font-mono-num text-[10px] font-semibold" style={{ color: r.color }}>
                  {r.symbol}
                </span>
                {r.name}
              </span>
              <span className="font-mono-num text-white font-medium">{Math.floor(resources[r.id])}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={stats.credits < 25 || stats.fuel >= stats.maxFuel}
          onClick={onRefuelWithCredits}
          className="w-full py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 disabled:text-slate-500 text-sky-300 cursor-pointer"
        >
          Synthesize +40 Fuel (25 credits)
        </button>

        {/* Modular upgrade cards */}
        <div className="space-y-2.5 border-t hud-divider pt-3">
          {UPGRADE_SPECS.map((spec) => {
            const lvl = upgrades[spec.id] ?? 0;
            const maxed = lvl >= spec.maxLevel;
            const nextCost = spec.costsByLevel[lvl];
            const affordable = canAffordUpgrade(spec, lvl, resources);

            return (
              <div key={spec.id} className="bg-slate-950/70 border border-slate-800 rounded p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-white">{spec.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {spec.slotLabel} · {spec.baseEffect}
                    </div>
                  </div>
                  <div className="font-mono-num text-xs text-amber-400 font-semibold">
                    T{lvl}/{spec.maxLevel}
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{spec.description}</p>
                {!maxed && nextCost && (
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono-num">
                    {Object.entries(nextCost).map(([resId, amt]) => {
                      const have = resources[resId as ResourceId] ?? 0;
                      return (
                        <span key={resId} className={have >= (amt ?? 0) ? 'text-emerald-400' : 'text-rose-400'}>
                          {resId} {Math.floor(have)}/{amt}
                        </span>
                      );
                    })}
                  </div>
                )}
                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => onUpgrade(spec.id)}
                  className="w-full py-1.5 text-xs font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] disabled:bg-slate-800 disabled:text-slate-500 text-[#05080f] cursor-pointer"
                >
                  {maxed ? 'Max Tier Installed' : `Install Tier ${lvl + 1}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
