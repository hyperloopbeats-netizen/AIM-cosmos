import type { BiomeType, ResourceBag, ResourceId } from './types';

// System 2: AEGIS-COMBAT Weapons, Creature Tiers, Aggression/Defense/Attack Levels
export type CreatureTier = 'small' | 'medium' | 'large';
export type AggressionKind = 'passive' | 'defensive' | 'territorial' | 'hostile' | 'apex';
export type CreatureAttackStyle = 'bite' | 'spit' | 'charge' | 'slam' | 'plasma_arc';

export interface CreatureSpec {
  id: number;
  name: string;
  tier: CreatureTier;
  aggression: AggressionKind;
  aggressionLevel: number; // 1..10
  attackLevel: number; // 1..10
  defenseLevel: number; // 1..10
  attackStyle: CreatureAttackStyle;
  maxHp: number;
  speed: number;
  scale: number;
  bodyColor: string;
  accentColor: string;
  xpReward: number;
  creditReward: number;
  lootResource: ResourceId;
  lootAmount: number;
  spawnDir: [number, number, number]; // Unit sphere direction
}

export type WeaponFireMode = 'pulse' | 'scatter' | 'lance' | 'rail';

export interface WeaponTierSpec {
  tier: number;
  name: string;
  color: string;
  baseDamage: number;
  fireRate: number; // shots/sec
  range: number;
  ammoPerShot: number;
  armorPierce: number; // 0..0.85
  cost: Partial<ResourceBag>;
}

export const WEAPON_TIERS: WeaponTierSpec[] = [
  {
    tier: 1,
    name: 'AETHER Pulse Carbine',
    color: '#38bdf8',
    baseDamage: 18,
    fireRate: 3.4,
    range: 34,
    ammoPerShot: 1,
    armorPierce: 0.12,
    cost: {},
  },
  {
    tier: 2,
    name: 'Helios Arc Repeater',
    color: '#f59e0b',
    baseDamage: 28,
    fireRate: 4.1,
    range: 40,
    ammoPerShot: 1,
    armorPierce: 0.25,
    cost: { ferrite: 28, silicate: 18, helium3: 8 },
  },
  {
    tier: 3,
    name: 'Kryo Plasma Lance',
    color: '#22d3ee',
    baseDamage: 44,
    fireRate: 4.8,
    range: 48,
    ammoPerShot: 2,
    armorPierce: 0.42,
    cost: { ferrite: 45, xenocrystal: 18, aetherium: 12 },
  },
  {
    tier: 4,
    name: 'Valkyrie Rail Cannon',
    color: '#a78bfa',
    baseDamage: 68,
    fireRate: 5.5,
    range: 58,
    ammoPerShot: 2,
    armorPierce: 0.6,
    cost: { aetherium: 28, xenocrystal: 26, darkmatter: 8 },
  },
  {
    tier: 5,
    name: 'Singularity Rifle',
    color: '#f43f5e',
    baseDamage: 105,
    fireRate: 6.2,
    range: 68,
    ammoPerShot: 3,
    armorPierce: 0.82,
    cost: { darkmatter: 18, voidshard: 10, xenocrystal: 40 },
  },
];

export interface WeaponState {
  tier: number; // 1..5
  damageLevel: number; // 0..5
  fireRateLevel: number; // 0..5
  critLevel: number; // 0..5
  mode: WeaponFireMode;
}

export function createInitialWeapon(): WeaponState {
  return {
    tier: 1,
    damageLevel: 0,
    fireRateLevel: 0,
    critLevel: 0,
    mode: 'pulse',
  };
}

export interface ComputedWeaponStats {
  name: string;
  tier: number;
  color: string;
  attackLevel: number;
  damage: number;
  fireRate: number;
  range: number;
  critChance: number;
  armorPierce: number;
  ammoPerShot: number;
}

export function getWeaponStats(w: WeaponState): ComputedWeaponStats {
  const spec = WEAPON_TIERS[Math.max(0, Math.min(WEAPON_TIERS.length - 1, w.tier - 1))];
  const modeDamageMult = w.mode === 'rail' ? 1.55 : w.mode === 'lance' ? 1.25 : w.mode === 'scatter' ? 0.72 : 1.0;
  const modeRateMult = w.mode === 'rail' ? 0.62 : w.mode === 'lance' ? 0.9 : w.mode === 'scatter' ? 0.82 : 1.0;
  const damage = Math.round(spec.baseDamage * (1 + w.damageLevel * 0.24) * modeDamageMult);
  const fireRate = Number((spec.fireRate * (1 + w.fireRateLevel * 0.14) * modeRateMult).toFixed(2));
  const critChance = Math.min(0.65, 0.12 + w.critLevel * 0.08 + (w.mode === 'rail' ? 0.12 : 0));
  const attackLevel = Math.min(20, w.tier * 2 + w.damageLevel + Math.floor((w.fireRateLevel + w.critLevel) * 0.5));
  return {
    name: spec.name,
    tier: spec.tier,
    color: spec.color,
    attackLevel,
    damage,
    fireRate,
    range: spec.range + w.damageLevel * 2,
    critChance,
    armorPierce: Math.min(0.9, spec.armorPierce + w.critLevel * 0.04),
    ammoPerShot: spec.ammoPerShot,
  };
}

export function getWeaponStatUpgradeCost(stat: 'damage' | 'fireRate' | 'crit', level: number): Partial<ResourceBag> {
  const scale = level + 1;
  if (stat === 'damage') {
    return { ferrite: 14 * scale, xenocrystal: Math.max(2, 4 * level) };
  }
  if (stat === 'fireRate') {
    return { silicate: 12 * scale, helium3: 6 * scale };
  }
  return { aetherium: Math.max(2, 4 * scale), biopolymer: 6 * scale };
}

export function canAffordCost(cost: Partial<ResourceBag>, resources: ResourceBag): boolean {
  return Object.entries(cost).every(([k, v]) => (resources[k as ResourceId] ?? 0) >= (v ?? 0));
}

export function computeDamageAgainst(
  rawDamage: number,
  armorPierce: number,
  targetDefenseLevel: number,
  isCrit = false
): number {
  const effectiveDef = Math.max(0, targetDefenseLevel * (1 - armorPierce));
  const reduction = effectiveDef / (effectiveDef + 9);
  const mult = isCrit ? 1.75 : 1.0;
  return Math.max(2, Math.round(rawDamage * (1 - reduction) * mult));
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SMALL_NAMES = ['Glow-Mite', 'Pebble Skitter', 'Spore Hopper', 'Prism Beetle', 'Ash Cricket'];
const MEDIUM_NAMES = ['Dune Stalker', 'Carapace Hound', 'Ridge Strider', 'Volt Jackal', 'Moss Wyvern'];
const LARGE_NAMES = ['Iron Behemoth', 'Goliath Strider', 'Obsidian Titan', 'Void Colossus', 'Storm Leviathan'];

const BIOME_CREATURE_PALETTES: Record<BiomeType, { body: string[]; accent: string[] }> = {
  obsidian: { body: ['#334155', '#1e293b', '#475569'], accent: ['#a78bfa', '#38bdf8', '#f43f5e'] },
  verdant: { body: ['#166534', '#3f6212', '#14532d'], accent: ['#4ade80', '#facc15', '#fb923c'] },
  cryo: { body: ['#475569', '#64748b', '#93c5fd'], accent: ['#38bdf8', '#e0f2fe', '#c084fc'] },
  amber: { body: ['#92400e', '#78350f', '#b45309'], accent: ['#fbbf24', '#ef4444', '#fef08a'] },
  pelagic: { body: ['#0f766e', '#115e59', '#1d4ed8'], accent: ['#2dd4bf', '#38bdf8', '#f472b6'] },
  volcanic: { body: ['#451a03', '#7f1d1d', '#292524'], accent: ['#f97316', '#facc15', '#ef4444'] },
  crystalline: { body: ['#312e81', '#1e3a8a', '#3730a3'], accent: ['#22d3ee', '#e879f9', '#7dd3fc'] },
  fungal: { body: ['#581c87', '#4c1d95', '#3b0764'], accent: ['#e879f9', '#4ade80', '#f472b6'] },
};

// Spawns small, medium, and large alien creatures distributed around the round planetoid sphere.
export function generatePlanetCreatures(
  seed: number,
  biome: BiomeType,
  primaryResource: ResourceId,
  secondaryResource: ResourceId,
  smallCount = 12,
  mediumCount = 7,
  largeCount = 3
): CreatureSpec[] {
  const rng = seeded(seed ^ 0x9e3779b9);
  const pal = BIOME_CREATURE_PALETTES[biome];
  const out: CreatureSpec[] = [];
  let id = 1;

  const sampleDir = (minTheta: number, maxTheta: number): [number, number, number] => {
    const theta = minTheta + rng() * (maxTheta - minTheta); // polar angle from north pole (ship)
    const phi = rng() * Math.PI * 2;
    return [
      Math.sin(theta) * Math.cos(phi),
      Math.cos(theta),
      Math.sin(theta) * Math.sin(phi),
    ];
  };

  for (let i = 0; i < smallCount; i++) {
    const aggr: AggressionKind = rng() < 0.65 ? 'passive' : 'defensive';
    const aggrLvl = aggr === 'passive' ? 1 : 2 + Math.floor(rng() * 2);
    out.push({
      id: id++,
      name: SMALL_NAMES[Math.floor(rng() * SMALL_NAMES.length)],
      tier: 'small',
      aggression: aggr,
      aggressionLevel: aggrLvl,
      attackLevel: 1 + Math.floor(rng() * 2),
      defenseLevel: 1 + Math.floor(rng() * 2),
      attackStyle: rng() < 0.6 ? 'bite' : 'spit',
      maxHp: 28 + Math.floor(rng() * 24),
      speed: 3.4 + rng() * 1.4,
      scale: 0.72 + rng() * 0.35,
      bodyColor: pal.body[Math.floor(rng() * pal.body.length)],
      accentColor: pal.accent[Math.floor(rng() * pal.accent.length)],
      xpReward: 14,
      creditReward: 12,
      lootResource: i % 2 === 0 ? 'biopolymer' : primaryResource,
      lootAmount: 5 + Math.floor(rng() * 4),
      spawnDir: sampleDir(0.32, Math.PI - 0.25),
    });
  }

  for (let i = 0; i < mediumCount; i++) {
    const roll = rng();
    const aggr: AggressionKind = roll < 0.45 ? 'territorial' : roll < 0.8 ? 'hostile' : 'defensive';
    const aggrLvl = aggr === 'hostile' ? 6 + Math.floor(rng() * 2) : aggr === 'territorial' ? 4 + Math.floor(rng() * 2) : 3;
    out.push({
      id: id++,
      name: MEDIUM_NAMES[Math.floor(rng() * MEDIUM_NAMES.length)],
      tier: 'medium',
      aggression: aggr,
      aggressionLevel: aggrLvl,
      attackLevel: 4 + Math.floor(rng() * 3),
      defenseLevel: 3 + Math.floor(rng() * 3),
      attackStyle: rng() < 0.5 ? 'charge' : 'spit',
      maxHp: 90 + Math.floor(rng() * 55),
      speed: 4.5 + rng() * 1.2,
      scale: 1.0 + rng() * 0.32,
      bodyColor: pal.body[Math.floor(rng() * pal.body.length)],
      accentColor: pal.accent[Math.floor(rng() * pal.accent.length)],
      xpReward: 34,
      creditReward: 30,
      lootResource: i % 2 === 0 ? primaryResource : secondaryResource,
      lootAmount: 10 + Math.floor(rng() * 8),
      spawnDir: sampleDir(0.45, Math.PI - 0.2),
    });
  }

  for (let i = 0; i < largeCount; i++) {
    const isApex = i === 0;
    out.push({
      id: id++,
      name: LARGE_NAMES[Math.floor(rng() * LARGE_NAMES.length)],
      tier: 'large',
      aggression: isApex ? 'apex' : 'hostile',
      aggressionLevel: isApex ? 10 : 7 + Math.floor(rng() * 2),
      attackLevel: isApex ? 9 : 7 + Math.floor(rng() * 2),
      defenseLevel: isApex ? 8 : 6 + Math.floor(rng() * 2),
      attackStyle: isApex ? 'plasma_arc' : 'slam',
      maxHp: isApex ? 280 : 195 + Math.floor(rng() * 65),
      speed: 3.1 + rng() * 0.8,
      scale: 1.35 + rng() * 0.35,
      bodyColor: pal.body[Math.floor(rng() * pal.body.length)],
      accentColor: pal.accent[Math.floor(rng() * pal.accent.length)],
      xpReward: isApex ? 95 : 65,
      creditReward: isApex ? 85 : 55,
      lootResource: isApex ? secondaryResource : primaryResource,
      lootAmount: isApex ? 22 : 16,
      spawnDir: sampleDir(0.65, Math.PI - 0.3),
    });
  }

  return out;
}

export interface CombatTargetHUD {
  id: number;
  name: string;
  tier: CreatureTier;
  aggression: AggressionKind;
  aggressionLevel: number;
  attackLevel: number;
  defenseLevel: number;
  hp: number;
  maxHp: number;
  distance: number;
  proximityRadius?: number;
  inProximity?: boolean;
  tamePotentialPct?: number;
  canTame?: boolean;
  canTake?: boolean;
  takeLocked?: boolean;
  leadingToNest?: boolean;
  habitatName?: string;
  soundReaction?: 'calm' | 'curious' | 'flee_to_nest' | 'defend_habitat';
  broodRole?: 'parent' | 'baby';
  growthStage?: 'hatchling' | 'juvenile' | 'subadult' | 'adult';
  growthPct?: number;
  babyCount?: number;
}
