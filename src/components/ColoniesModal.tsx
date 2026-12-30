import { Users, X } from 'lucide-react';
import type { GalacticBaseRecord } from '../game/galacticMap';
import type { PlacedStructure } from '../game/types';
import { getRecipe } from '../game/survival';
import {
  SPECIALTY_POPULATION,
  colonyNeeds,
  createColony,
  type ColonySpecialty,
  type ColonyState,
} from '../game/colonies';

interface ColoniesModalProps {
  bases: GalacticBaseRecord[];
  colonies: ColonyState;
  structures: PlacedStructure[];
  storedFood: (baseId: string) => number;
  herePlanetId: string;
  onCollect: (baseId: string) => void;
  onSetSpecialty: (baseId: string, s: ColonySpecialty) => void;
  onClose: () => void;
}

const SPECIALTY_LABEL: Record<ColonySpecialty, string> = {
  none: 'None',
  farming: 'Farming (+50% planter food)',
  refining: 'Refining (+60% refinery work)',
  research: 'Research (research XP)',
  trade: 'Trade (credits)',
};

const pct = (n: number) => `${Math.round(Math.min(n, 9.99) * 100)}%`;

export function ColoniesModal({ bases, colonies, structures, storedFood, herePlanetId, onCollect, onSetSpecialty, onClose }: ColoniesModalProps) {
  const colonyBases = bases.filter((b) => b.hasColonyNexus);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-teal-300" />
              COLONIES
            </h2>
            <p className="text-xs text-slate-400">
              Colonists need food, oxygen and power. Fed and housed, they grow, staff refineries and take up a specialty.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close colonies"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-3 text-xs">
          {colonyBases.length === 0 && (
            <p className="text-slate-400">
              Build a Colony Nexus at a base to found a colony. Hab domes add housing, O2 scrubbers add air, and bio planters grow food.
              Refineries use ore from the base's storage.
            </p>
          )}
          {colonyBases.map((b) => {
            const c = colonies[b.id] ?? createColony(Date.now());
            const needs = colonyNeeds(c, b, structures, 0);
            const food = storedFood(b.id);
            const goods = Object.entries(c.output).filter(([, n]) => (n ?? 0) > 0);
            const here = b.planetId === herePlanetId;
            return (
              <div key={b.id} className="bg-slate-900/60 border border-slate-700/60 rounded p-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-slate-100 font-semibold">
                    {b.name} <span className="text-slate-500 font-normal">({b.planetName})</span>
                  </div>
                  <div className="text-teal-200">
                    {Math.floor(c.population)} / {needs.housing} colonists · morale {Math.round(c.morale * 100)}%
                  </div>
                </div>
                <div className="text-slate-300">
                  Food {pct(needs.food)} from planters{food > 0 ? `, plus ${Math.floor(food)} biopolymer stored` : ''} · Air {pct(needs.oxygen)} · Power {pct(needs.power)}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-slate-400">Specialty</span>
                  <select
                    value={c.specialty}
                    onChange={(e) => onSetSpecialty(b.id, e.target.value as ColonySpecialty)}
                    disabled={c.population < SPECIALTY_POPULATION}
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 disabled:opacity-50"
                  >
                    {(Object.keys(SPECIALTY_LABEL) as ColonySpecialty[]).map((k) => (
                      <option key={k} value={k}>{SPECIALTY_LABEL[k]}</option>
                    ))}
                  </select>
                  {c.population < SPECIALTY_POPULATION && <span className="text-slate-500">Opens at {SPECIALTY_POPULATION} colonists</span>}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300">
                    {goods.length ? `Ready: ${goods.map(([id, n]) => `${n} ${getRecipe(id as Parameters<typeof getRecipe>[0]).name}`).join(', ')}` : 'Refineries are idle or still working'}
                  </span>
                  <button
                    type="button"
                    disabled={!goods.length || !here}
                    onClick={() => onCollect(b.id)}
                    title={here ? undefined : 'Collect at the colony'}
                    className="px-3 py-1 rounded bg-teal-500/20 border border-teal-400/60 text-teal-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {here ? 'Collect' : 'Collect at colony'}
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
