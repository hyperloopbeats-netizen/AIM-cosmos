import { useState } from 'react';
import {
  X,
  Heart,
  Shield,
  Wind,
  Droplets,
  Flame,
  Utensils,
  Hammer,
  Package,
  Zap,
  Moon,
  Radiation,
  Biohazard,
  Home,
  CloudLightning,
} from 'lucide-react';
import {
  CRAFTING_RECIPES,
  canCraftRecipe,
  getActiveAfflictions,
  type CraftedInventory,
  type CraftedItemId,
  type CraftingRecipe,
  type SurvivalState,
  type WeatherState,
} from '../game/survival';
import type { BaseProtectionReport } from '../game/baseBuilding';
import { RESOURCES, type ResourceBag } from '../game/types';

export interface BioForgeCausalSummary {
  chunkKey: string;
  causalBiomeLabel: string;
  biomeReason: string;
  moisturePct: number;
  rainShadowPct: number;
  isRiver: boolean;
  isLake: boolean;
  floraLabel: string;
  floraStyle: string;
  floraReason: string;
  floraArmored: boolean;
  floraCrystalline: boolean;
  calorieDensity: number;
  faunaSummary: string;
  habitatTags: string[];
  deltaCount: number;
  generatorVersion: string;
}

interface SurvivalCraftingModalProps {
  survival: SurvivalState;
  crafted: CraftedInventory;
  resources: ResourceBag;
  inSafeZone: boolean;
  planetHazard: number;
  weather?: WeatherState;
  shelter?: BaseProtectionReport;
  causalEcology?: BioForgeCausalSummary;
  onRest?: () => void;
  onCraft: (recipe: CraftingRecipe) => void;
  onUseItem: (id: CraftedItemId) => void;
  onClose: () => void;
}

export function SurvivalCraftingModal({
  survival,
  crafted,
  resources,
  inSafeZone,
  planetHazard,
  weather,
  shelter,
  causalEcology,
  onRest,
  onCraft,
  onUseItem,
  onClose,
}: SurvivalCraftingModalProps) {
  const [filter, setFilter] = useState<'all' | 'survival' | 'combat' | 'material' | 'ship'>('all');

  const vitals = [
    { label: 'Health', value: survival.health, max: survival.maxHealth, color: 'bg-emerald-400', icon: Heart, invert: false },
    { label: 'Shield', value: survival.shield, max: survival.maxShield, color: 'bg-sky-400', icon: Shield, invert: false },
    { label: 'Oxygen O₂', value: survival.oxygen, max: 100, color: 'bg-cyan-300', icon: Wind, invert: false },
    { label: 'Hydration', value: survival.hydration, max: 100, color: 'bg-blue-400', icon: Droplets, invert: false },
    { label: 'Nutrition', value: survival.nutrition, max: 100, color: 'bg-amber-400', icon: Utensils, invert: false },
    { label: 'Thermal', value: survival.thermal, max: 100, color: 'bg-orange-400', icon: Flame, invert: false },
    { label: 'Stamina', value: survival.stamina ?? 100, max: 100, color: 'bg-lime-400', icon: Zap, invert: false },
    { label: 'Rest / Sleep', value: survival.fatigue ?? 100, max: 100, color: 'bg-indigo-400', icon: Moon, invert: false },
    { label: 'Radiation', value: survival.radiation ?? 0, max: 100, color: 'bg-yellow-400', icon: Radiation, invert: true },
    { label: 'Toxins', value: survival.toxicity ?? 0, max: 100, color: 'bg-fuchsia-400', icon: Biohazard, invert: true },
  ];

  const afflictions = getActiveAfflictions(survival, inSafeZone || Boolean(shelter?.isEnclosed));
  const recipes = filter === 'all' ? CRAFTING_RECIPES : CRAFTING_RECIPES.filter((r) => r.category === filter);
  const canRestNow = inSafeZone || Boolean(shelter?.hasBedNearby || shelter?.isEnclosed);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">BIO-FORGE · Full Survival & Crafting</h2>
            <p className="text-xs text-slate-400">
              {inSafeZone || shelter?.isEnclosed
                ? `Protected (${shelter?.shelterStatus ?? 'Pressurized Home'}) — recovering vitals`
                : `Atmosphere hazard ${(planetHazard * 100).toFixed(0)}%`}
              {' · '}Suit Defense Lv.{survival.defenseLevel} (Armor Mk.{survival.armorLevel})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Bio-Forge"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto cosmos-scroll flex flex-col gap-4">
          {/* Shelter Protection + Weather + Rest bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="bg-slate-950/80 border border-slate-700/60 rounded p-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-num uppercase text-slate-400 flex items-center gap-1">
                  <Home className="w-3 h-3 text-sky-400" /> Base Protection
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {shelter?.shelterStatus ?? (inSafeZone ? 'Pressurized Home' : 'Exposed')} ({shelter?.protectionPct ?? (inSafeZone ? 100 : 0)}%)
                </div>
                <div className="text-[10px] text-emerald-300 mt-0.5">
                  {shelter?.gearProtected ? 'Gear & Cargo Protected' : 'Build walls, roof or locker'}
                </div>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-700/60 rounded p-3">
              <div className="text-[10px] font-mono-num uppercase text-slate-400 flex items-center gap-1">
                <CloudLightning className="w-3 h-3 text-amber-400" /> Planet Weather
              </div>
              <div className="text-sm font-semibold text-white mt-0.5">{weather?.label ?? 'Clear Skies'}</div>
              <div className="text-[10px] font-mono-num text-slate-400 mt-0.5">
                Severity {Math.round((weather?.severity ?? 0) * 100)}% · Next shift {Math.round(weather?.timeRemainingSec ?? 0)}s
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-700/60 rounded p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono-num uppercase text-slate-400">Status Effects</div>
                <div className="flex flex-wrap gap-1 mt-1">
                  {afflictions.length === 0 ? (
                    <span className="text-[11px] text-emerald-300">Nominal</span>
                  ) : (
                    afflictions.slice(0, 3).map((af) => (
                      <span
                        key={af.id}
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                          af.severity === 'good'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : af.severity === 'critical'
                            ? 'bg-rose-500/25 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {af.label}
                      </span>
                    ))
                  )}
                </div>
              </div>
              {onRest && (
                <button
                  type="button"
                  disabled={!canRestNow}
                  onClick={onRest}
                  className={`px-3 py-1.5 rounded text-xs font-semibold shrink-0 cursor-pointer ${
                    canRestNow ? 'bg-indigo-500 text-white hover:bg-indigo-400' : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  Rest
                </button>
              )}
            </div>
          </div>

          {causalEcology && (
            <div
              data-testid="bioforge-causal-panel"
              className="bg-slate-950/80 border border-cyan-400/30 rounded p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
            >
              <div>
                <div className="text-[10px] font-mono-num uppercase text-cyan-300">
                  Biome · Chunk [{causalEcology.chunkKey}]
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">{causalEcology.causalBiomeLabel}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{causalEcology.biomeReason}</div>
                <div className="text-[10px] font-mono-num text-cyan-200/85 mt-1">
                  {causalEcology.moisturePct}% H₂O · Shadow {causalEcology.rainShadowPct}%
                  {causalEcology.isRiver ? ' · River' : causalEcology.isLake ? ' · Lake' : ''}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono-num uppercase text-emerald-300">
                  Flora Physics Rules
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">{causalEcology.floraLabel}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{causalEcology.floraReason}</div>
                <div className="text-[10px] font-mono-num text-emerald-300 mt-1">
                  {Math.round(causalEcology.calorieDensity * 100)}% kcal
                  {causalEcology.floraArmored ? ' · Armored' : ''}
                  {causalEcology.floraCrystalline ? ' · Crystalline' : ''}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono-num uppercase text-amber-300">
                  Fauna Habitats · v{causalEcology.generatorVersion}
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">{causalEcology.faunaSummary}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Zones: {causalEcology.habitatTags.slice(0, 3).map((t) => t.replace(/_/g, ' ')).join(', ')}
                </div>
                <div className="text-[10px] font-mono-num text-amber-300/90 mt-1">
                  Saved Deltas: {causalEcology.deltaCount} (sparse overlay)
                </div>
              </div>
            </div>
          )}

          {/* 10 Vitals grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {vitals.map((v) => {
              const Icon = v.icon;
              const pct = Math.max(0, Math.min(100, (v.value / v.max) * 100));
              const warn = v.invert ? pct > 50 : pct < 25;
              return (
                <div
                  key={v.label}
                  className={`bg-slate-950/75 border rounded p-2 ${warn ? 'border-rose-500/60' : 'border-slate-700/60'}`}
                >
                  <div className="flex items-center justify-between text-[10px] text-slate-300 mb-1">
                    <span className="flex items-center gap-1 font-medium"><Icon className="w-3 h-3" />{v.label}</span>
                  </div>
                  <div className={`font-mono-num text-sm font-semibold mb-1 ${warn ? 'text-rose-300' : 'text-white'}`}>
                    {Math.round(v.value)}<span className="text-[10px] text-slate-500">/{Math.round(v.max)}</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                    <div className={`h-full ${v.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Resource strip */}
          <div className="flex flex-wrap gap-2 text-[11px] font-mono-num bg-slate-950/60 border border-slate-800 rounded px-3 py-2">
            {RESOURCES.map((r) => (
              <span key={r.id} className="flex items-center gap-1.5 px-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: r.color }} />
                <span className="text-slate-400">{r.symbol}</span>
                <span className="text-white font-semibold">{Math.floor(resources[r.id] ?? 0)}</span>
              </span>
            ))}
          </div>

          {/* Category filter tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'survival', 'combat', 'material', 'ship'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 rounded text-xs font-medium capitalize cursor-pointer ${
                  filter === cat ? 'bg-[#f59e0b] text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {cat === 'all' ? `All Recipes (${CRAFTING_RECIPES.length})` : cat}
              </button>
            ))}
          </div>

          {/* Crafting recipes grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recipes.map((recipe) => {
              const owned = crafted[recipe.id] ?? 0;
              const affordable = canCraftRecipe(recipe, resources, crafted);
              const costText = [
                ...Object.entries(recipe.cost).map(([k, v]) => `${RESOURCES.find((r) => r.id === k)?.symbol ?? k} ${v}`),
                ...Object.entries(recipe.craftedCost ?? {}).map(([k, v]) => `${CRAFTING_RECIPES.find((r) => r.id === k)?.name.split(' ')[0] ?? k} ×${v}`),
              ].join(' · ');

              return (
                <div
                  key={recipe.id}
                  className="bg-slate-950/70 border border-slate-700/60 rounded p-3 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: recipe.color }} />
                          {recipe.name}
                        </div>
                        <div className="text-[11px] font-mono-num text-emerald-300 mt-0.5">{recipe.effectLabel}</div>
                      </div>
                      <span className="text-[11px] font-mono-num text-slate-300 bg-slate-900 px-2 py-0.5 rounded flex items-center gap-1">
                        <Package className="w-3 h-3" /> {owned}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">{recipe.description}</p>
                    <div className="text-[10px] font-mono-num text-slate-300 mt-2">
                      Cost: <span className={affordable ? 'text-amber-300' : 'text-rose-400'}>{costText}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => onCraft(recipe)}
                      className={`flex-1 py-1.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        affordable
                          ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f]'
                          : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      <Hammer className="w-3.5 h-3.5" /> Craft
                    </button>
                    {recipe.usable && (
                      <button
                        type="button"
                        disabled={owned <= 0}
                        onClick={() => onUseItem(recipe.id)}
                        className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                          owned > 0
                            ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/30'
                            : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        Use
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
