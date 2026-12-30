import { useState } from 'react';
import { X, Crosshair, Shield, Swords, Zap, Skull } from 'lucide-react';
import {
  WEAPON_TIERS,
  canAffordCost,
  generatePlanetCreatures,
  getWeaponStatUpgradeCost,
  getWeaponStats,
  type WeaponFireMode,
  type WeaponState,
} from '../game/combat';
import type { SurvivalState } from '../game/survival';
import { RESOURCES, type PlanetInfo, type ResourceBag } from '../game/types';

interface CombatWeaponModalProps {
  planet: PlanetInfo;
  weapon: WeaponState;
  survival: SurvivalState;
  resources: ResourceBag;
  creaturesDefeated: number;
  onChangeWeaponMode: (mode: WeaponFireMode) => void;
  /** Fire modes that need a matrix keystone first. */
  lockedModes?: WeaponFireMode[];
  onUpgradeWeaponTier: () => void;
  onUpgradeWeaponStat: (stat: 'damage' | 'fireRate' | 'crit') => void;
  onBuildTurret: () => void;
  onClose: () => void;
}

const AGGR_COLOR: Record<string, string> = {
  passive: 'text-emerald-300',
  defensive: 'text-sky-300',
  territorial: 'text-amber-300',
  hostile: 'text-orange-400',
  apex: 'text-rose-400',
};

export function CombatWeaponModal({
  planet,
  weapon,
  survival,
  resources,
  creaturesDefeated,
  onChangeWeaponMode,
  lockedModes = [],
  onUpgradeWeaponTier,
  onUpgradeWeaponStat,
  onBuildTurret,
  onClose,
}: CombatWeaponModalProps) {
  const [tab, setTab] = useState<'weapon' | 'codex'>('weapon');
  const wStats = getWeaponStats(weapon);
  const nextTier = weapon.tier < WEAPON_TIERS.length ? WEAPON_TIERS[weapon.tier] : null;
  const canUpgradeTier = nextTier ? canAffordCost(nextTier.cost, resources) : false;

  const sampleCreatures = generatePlanetCreatures(
    planet.terrain.seed,
    planet.biome,
    planet.primaryResource,
    planet.secondaryResource,
    5,
    4,
    3
  );

  const fmtCost = (cost: Partial<ResourceBag>) =>
    Object.entries(cost)
      .map(([k, v]) => `${RESOURCES.find((r) => r.id === k)?.symbol ?? k} ${v}`)
      .join(' · ');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">AEGIS-COMBAT · Weapons & Xenobiology</h2>
            <p className="text-xs text-slate-400">
              Attack Lv.{wStats.attackLevel} · Defense Lv.{survival.defenseLevel} · Defeated: {creaturesDefeated} · Ammo {survival.ammo}/{survival.maxAmmo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AEGIS Combat"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3">
          <button
            type="button"
            onClick={() => setTab('weapon')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              tab === 'weapon' ? 'bg-[#f43f5e] text-white' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" /> Weapon Bench
          </button>
          <button
            type="button"
            onClick={() => setTab('codex')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              tab === 'codex' ? 'bg-[#f59e0b] text-[#05080f]' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Skull className="w-3.5 h-3.5" /> Planet Creatures & Aggression
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto cosmos-scroll flex flex-col gap-4">
          {tab === 'weapon' && (
            <>
              {/* Active Weapon Hero Card */}
              <div className="bg-slate-950/80 border border-slate-700/60 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                    Equipped Handheld Weapon · Tier {wStats.tier}/5
                  </div>
                  <div className="text-xl font-display font-semibold mt-0.5" style={{ color: wStats.color }}>
                    {wStats.name}
                  </div>
                  <div className="flex flex-wrap gap-3 mt-2 text-xs font-mono-num text-slate-300">
                    <span className="flex items-center gap-1"><Swords className="w-3.5 h-3.5 text-rose-400" /> DMG {wStats.damage}</span>
                    <span className="flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-amber-400" /> {wStats.fireRate}/s</span>
                    <span>Crit {Math.round(wStats.critChance * 100)}%</span>
                    <span>Pierce {Math.round(wStats.armorPierce * 100)}%</span>
                    <span>Range {wStats.range}m</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onBuildTurret}
                  className="px-3.5 py-2 rounded bg-rose-500/20 border border-rose-400/60 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Shield className="w-4 h-4" /> Deploy AEGIS Turret
                </button>
              </div>

              {/* Fire Mode Selector */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Fire Mode</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([
                    { id: 'pulse', label: 'Pulse', note: 'Balanced rapid bolts' },
                    { id: 'scatter', label: 'Scatter', note: '3-bolt close spread' },
                    { id: 'lance', label: 'Beam Lance', note: '+25% high velocity' },
                    { id: 'rail', label: 'Rail Slug', note: '+55% heavy armor pierce' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeWeaponMode(m.id)}
                      className={`p-2.5 rounded border text-left cursor-pointer ${
                        weapon.mode === m.id
                          ? 'bg-slate-800 border-sky-400 text-white'
                          : 'bg-slate-950/60 border-slate-700/60 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-semibold">{m.label}</div>
                      <div className="text-[10px] text-slate-400">
                        {lockedModes.includes(m.id) ? 'Locked: research its keystone in the matrix' : m.note}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tier Evolution Upgrade */}
              <div className="bg-slate-950/70 border border-slate-700/60 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-white">
                    {nextTier ? `Evolve to Tier ${nextTier.tier}: ${nextTier.name}` : 'Maximum Weapon Tier Unlocked'}
                  </div>
                  {nextTier && (
                    <div className="text-xs font-mono-num text-slate-300 mt-1">
                      Base DMG {nextTier.baseDamage} · Armor Pierce {Math.round(nextTier.armorPierce * 100)}% · Cost:{' '}
                      <span className={canUpgradeTier ? 'text-amber-300' : 'text-rose-400'}>{fmtCost(nextTier.cost)}</span>
                    </div>
                  )}
                </div>
                {nextTier && (
                  <button
                    type="button"
                    disabled={!canUpgradeTier}
                    onClick={onUpgradeWeaponTier}
                    className={`px-4 py-2 rounded text-xs font-semibold cursor-pointer shrink-0 ${
                      canUpgradeTier ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f]' : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    Upgrade Tier {nextTier.tier}
                  </button>
                )}
              </div>

              {/* Modular Weapon Stat Upgrades */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {([
                  { id: 'damage' as const, label: 'Barrel Amplifier', level: weapon.damageLevel, effect: '+24% damage / tier' },
                  { id: 'fireRate' as const, label: 'Cooling Capacitor', level: weapon.fireRateLevel, effect: '+14% fire rate / tier' },
                  { id: 'crit' as const, label: 'Optics & Pierce', level: weapon.critLevel, effect: '+8% crit & +4% pierce' },
                ]).map((st) => {
                  const max = st.level >= 5;
                  const cost = getWeaponStatUpgradeCost(st.id, st.level);
                  const ok = !max && canAffordCost(cost, resources);
                  return (
                    <div key={st.id} className="bg-slate-950/70 border border-slate-700/60 rounded p-3 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex justify-between text-xs font-semibold text-white">
                          <span>{st.label}</span>
                          <span className="font-mono-num text-amber-300">Lv.{st.level}/5</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{st.effect}</div>
                        {!max && (
                          <div className={`text-[10px] font-mono-num mt-2 ${ok ? 'text-sky-300' : 'text-rose-400'}`}>
                            {fmtCost(cost)}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!ok}
                        onClick={() => onUpgradeWeaponStat(st.id)}
                        className={`w-full py-1.5 rounded text-xs font-semibold cursor-pointer ${
                          ok ? 'bg-sky-500 hover:bg-sky-400 text-[#05080f]' : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {max ? 'Maxed' : 'Upgrade'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'codex' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {sampleCreatures.map((c) => (
                <div key={c.id} className="bg-slate-950/75 border border-slate-700/60 rounded p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{c.name}</span>
                    <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-slate-900 text-slate-300">
                      {c.tier}
                    </span>
                  </div>
                  <div className={`text-[11px] font-semibold capitalize ${AGGR_COLOR[c.aggression]}`}>
                    {c.aggression} · Style: {c.attackStyle.replace('_', ' ')}
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[10px] font-mono-num text-slate-300 pt-1">
                    <div className="bg-slate-900 rounded px-1.5 py-1 text-center">AGG <span className="text-white">{c.aggressionLevel}</span></div>
                    <div className="bg-slate-900 rounded px-1.5 py-1 text-center">ATK <span className="text-rose-300">{c.attackLevel}</span></div>
                    <div className="bg-slate-900 rounded px-1.5 py-1 text-center">DEF <span className="text-sky-300">{c.defenseLevel}</span></div>
                  </div>
                  <div className="text-[10px] font-mono-num text-slate-400 pt-1">
                    HP {c.maxHp} · Drops +{c.lootAmount} {c.lootResource} · +{c.creditReward} cr
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
