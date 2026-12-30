import { X, PawPrint, Shield, Package, ArrowUpCircle, Trash2, Sparkles } from 'lucide-react';
import {
  ANIMAL_PART_META,
  ANIMAL_SKILLS,
  computeRanchBonuses,
  getAnimalUpgradeCost,
  type AnimalPartBag,
  type AnimalPartId,
  type AnimalRole,
  type TamedAnimal,
} from '../game/domestication';
import { RESOURCES } from '../game/types';

interface RanchDomesticationModalProps {
  animals: TamedAnimal[];
  animalParts: AnimalPartBag;
  credits: number;
  subspaceBonus: number;
  onSetRole: (animalId: string, role: AnimalRole) => void;
  onCollectAnimal: (animalId: string) => void;
  onCollectAll: () => void;
  onUpgradeAnimal: (animalId: string) => void;
  onReleaseAnimal: (animalId: string) => void;
  onSellParts: (partId: AnimalPartId) => void;
  onClose: () => void;
}

const ROLES: Array<{ id: AnimalRole; label: string }> = [
  { id: 'extract', label: 'Extract' },
  { id: 'produce', label: 'Produce' },
  { id: 'guard', label: 'Guard' },
  { id: 'rest', label: 'Rest' },
];

export function RanchDomesticationModal({
  animals,
  animalParts,
  credits,
  subspaceBonus,
  onSetRole,
  onCollectAnimal,
  onCollectAll,
  onUpgradeAnimal,
  onReleaseAnimal,
  onSellParts,
  onClose,
}: RanchDomesticationModalProps) {
  const bonuses = computeRanchBonuses(animals);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <PawPrint className="w-5 h-5 text-emerald-400" />
              BIO-RANCH · Domestication & Production
            </h2>
            <p className="text-xs text-slate-400">
              Companions: <span className="text-emerald-300">{animals.length}</span>
              {' · '}Defense: <span className="text-sky-300">+{bonuses.defenseBonus}</span>
              {' · '}Cargo: <span className="text-amber-300">+{bonuses.cargoBonus}</span>
              {' · '}Subspace Link: <span className="text-purple-300">{subspaceBonus.toFixed(2)}×</span>
              {' · '}Credits: <span className="text-amber-200">{Math.round(credits)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ranch"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-4">
          {/* Quick Guide + Collect All */}
          <div className="flex items-center justify-between gap-3 flex-wrap bg-slate-900/70 border border-slate-700/70 rounded p-3">
            <div className="text-xs text-slate-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                On planet surface, aim at any wild creature and <strong className="text-emerald-300">hold [T]</strong> to tame it (duration scales with size &amp; aggression), or fire to hunt for parts.
              </span>
            </div>
            {(bonuses.totalPendingResources > 0 || bonuses.totalPendingParts > 0) && (
              <button
                type="button"
                onClick={onCollectAll}
                className="px-3.5 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-[#05080f] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Package className="w-3.5 h-3.5" />
                Collect All ({bonuses.totalPendingResources} ore · {bonuses.totalPendingParts} parts)
              </button>
            )}
          </div>

          {/* Animal Parts Inventory */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2">
              Animal Parts & Bio-Harvest Inventory
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {(Object.keys(ANIMAL_PART_META) as AnimalPartId[]).map((pid) => {
                const meta = ANIMAL_PART_META[pid];
                const qty = animalParts[pid] ?? 0;
                return (
                  <div
                    key={pid}
                    className="bg-slate-900/80 border border-slate-700/60 rounded p-2 flex flex-col justify-between gap-1.5"
                  >
                    <div>
                      <div className="text-[11px] font-semibold" style={{ color: meta.color }}>
                        {meta.name}
                      </div>
                      <div className="text-lg font-mono-num font-bold text-white leading-tight">{qty}</div>
                    </div>
                    <button
                      type="button"
                      disabled={qty <= 0}
                      onClick={() => onSellParts(pid)}
                      className={`text-[10px] py-1 rounded font-semibold cursor-pointer ${
                        qty > 0
                          ? 'bg-slate-800 hover:bg-amber-500 hover:text-[#05080f] text-amber-300'
                          : 'bg-slate-950 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      Sell ({meta.value}cr)
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tamed Roster */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2">
              Domesticated Companions ({animals.length})
            </div>
            {animals.length === 0 ? (
              <div className="text-center py-8 bg-slate-900/50 border border-dashed border-slate-700 rounded text-sm text-slate-400">
                No animals tamed yet. Step onto any planet surface, aim at a creature, and hold <strong className="text-emerald-300">[T]</strong> to tame it!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {animals.map((a) => {
                  const skill = ANIMAL_SKILLS[a.skillId];
                  const partMeta = ANIMAL_PART_META[skill.primaryPart];
                  const resMeta = RESOURCES.find((r) => r.id === skill.primaryResource);
                  const upg = getAnimalUpgradeCost(a);
                  const canUpg = credits >= upg.credits && (animalParts[upg.partId] ?? 0) >= upg.parts && a.level < 5;
                  const readyRes = Math.floor(a.resourceBuffer);
                  const readyParts = Math.floor(a.partBuffer);

                  return (
                    <div
                      key={a.id}
                      className="bg-slate-900/85 border border-slate-700/70 rounded-lg p-3.5 flex flex-col gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-white flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full inline-block"
                              style={{ backgroundColor: a.bodyColor }}
                            />
                            {a.name}
                            <span className="text-[10px] font-mono-num text-amber-300">Lv.{a.level}</span>
                            <span className="text-[10px] font-mono-num uppercase text-slate-400">{a.tier}</span>
                          </div>
                          <div className="text-[11px] text-emerald-300">
                            {skill.name} · <span className="text-slate-400">{a.planetName}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onReleaseAnimal(a.id)}
                          title="Release companion"
                          className="p-1.5 rounded bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-[11px] text-slate-300 flex items-center justify-between">
                        <span>
                          Produces <strong className="text-sky-300">{resMeta?.name ?? skill.primaryResource}</strong> &amp;{' '}
                          <strong style={{ color: partMeta.color }}>{partMeta.name}</strong>
                        </span>
                        <span className="font-mono-num text-emerald-300">Bond {Math.round(a.bond)}%</span>
                      </div>

                      {/* Role Selector */}
                      <div className="flex items-center gap-1">
                        {ROLES.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => onSetRole(a.id, r.id)}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                              a.role === r.id
                                ? 'bg-amber-500 text-[#05080f]'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {r.id === 'guard' && <Shield className="w-2.5 h-2.5 inline mr-0.5" />}
                            {r.label}
                          </button>
                        ))}
                      </div>

                      {/* Hopper Readout & Actions */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={readyRes <= 0 && readyParts <= 0}
                          onClick={() => onCollectAnimal(a.id)}
                          className={`flex-1 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                            readyRes > 0 || readyParts > 0
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-[#05080f]'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          Collect ({readyRes} {resMeta?.symbol ?? ''} · {readyParts} part)
                        </button>
                        <button
                          type="button"
                          disabled={!canUpg}
                          onClick={() => onUpgradeAnimal(a.id)}
                          title={`Upgrade to Lv.${a.level + 1}: ${upg.credits}cr + ${upg.parts} ${ANIMAL_PART_META[upg.partId].name}`}
                          className={`px-2.5 py-1.5 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                            canUpg
                              ? 'bg-sky-500 hover:bg-sky-400 text-[#05080f]'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          {a.level >= 5 ? 'MAX' : `Lv.${a.level + 1}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
