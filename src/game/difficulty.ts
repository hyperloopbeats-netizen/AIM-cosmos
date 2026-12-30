import type { PlanetInfo, SpectralClass } from './types';
import type { AggressionKind, CreatureSpec } from './combat';

/**
 * Danger that grows with distance (roadmap item 9). Every planet gets a
 * threat tier from how far its system is from home, how hot its star is and
 * how hostile the world itself is. The tier scales creatures, survival drain,
 * weather and loot, so going further pays more and hurts more.
 */

export type ThreatTier = 1 | 2 | 3 | 4 | 5;

export interface ThreatProfile {
  tier: ThreatTier;
  label: string;
  /** Multiplies creature HP, attack and defence. */
  creatureMult: number;
  /** Chance that a calm creature turns aggressive. */
  aggressionShift: number;
  /** Added to the planet's hazard level for survival drain and weather. */
  hazardBonus: number;
  /** Multiplies loot, credits and XP from creatures and crates. */
  lootMult: number;
}

const STAR_HEAT: Record<SpectralClass, number> = { O: 1, B: 0.75, A: 0.45, F: 0.2, G: 0, K: 0, M: 0.1 };

const PROFILES: Record<ThreatTier, Omit<ThreatProfile, 'tier'>> = {
  1: { label: 'Calm', creatureMult: 1, aggressionShift: 0, hazardBonus: 0, lootMult: 1 },
  2: { label: 'Wary', creatureMult: 1.3, aggressionShift: 0.1, hazardBonus: 0.05, lootMult: 1.35 },
  3: { label: 'Dangerous', creatureMult: 1.7, aggressionShift: 0.22, hazardBonus: 0.1, lootMult: 1.8 },
  4: { label: 'Hostile', creatureMult: 2.3, aggressionShift: 0.35, hazardBonus: 0.16, lootMult: 2.5 },
  5: { label: 'Lethal', creatureMult: 3.1, aggressionShift: 0.5, hazardBonus: 0.24, lootMult: 3.4 },
};

type ThreatInput = Pick<PlanetInfo, 'systemX' | 'systemY' | 'atmosphere'> & { radiationLevel?: number };

/** A 0..~6 danger score: distance from home dominates, star heat and world hazard add to it. */
export function threatScore(planet: ThreatInput, starClass: SpectralClass = 'G'): number {
  const distance = Math.hypot(planet.systemX, planet.systemY);
  const distanceScore = Math.log2(1 + distance / 25); // 0 at home, ~2 at 75 px, ~3.6 at 290 px
  const world = planet.atmosphere.hazardLevel * 1.2 + (planet.radiationLevel ?? 0) * 0.6;
  return distanceScore + STAR_HEAT[starClass] + world;
}

export function threatTier(planet: ThreatInput, starClass: SpectralClass = 'G'): ThreatTier {
  const s = threatScore(planet, starClass);
  if (s < 1.2) return 1;
  if (s < 2.2) return 2;
  if (s < 3.2) return 3;
  if (s < 4.2) return 4;
  return 5;
}

export function threatProfile(planet: ThreatInput, starClass: SpectralClass = 'G'): ThreatProfile {
  const tier = threatTier(planet, starClass);
  return { tier, ...PROFILES[tier] };
}

const NEXT_AGGRESSION: Record<AggressionKind, AggressionKind> = {
  passive: 'defensive',
  defensive: 'territorial',
  territorial: 'hostile',
  hostile: 'hostile',
  apex: 'apex',
};

function hash01(id: number, salt: number): number {
  let h = (id * 2654435761 + salt * 40503) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Scales creature specs for a threat profile. Deterministic per creature id. */
export function applyThreatToCreatures(specs: CreatureSpec[], profile: ThreatProfile): CreatureSpec[] {
  if (profile.tier === 1) return specs;
  const m = profile.creatureMult;
  return specs.map((c) => {
    const shift = hash01(c.id, profile.tier) < profile.aggressionShift;
    return {
      ...c,
      maxHp: Math.round(c.maxHp * m),
      attackLevel: Math.min(10, Math.round(c.attackLevel * Math.sqrt(m))),
      defenseLevel: Math.min(10, Math.round(c.defenseLevel * Math.sqrt(m))),
      aggression: shift ? NEXT_AGGRESSION[c.aggression] : c.aggression,
      aggressionLevel: Math.min(10, c.aggressionLevel + (shift ? 2 : 0) + profile.tier - 1),
      xpReward: Math.round(c.xpReward * profile.lootMult),
      creditReward: Math.round(c.creditReward * profile.lootMult),
      lootAmount: Math.round(c.lootAmount * profile.lootMult),
    };
  });
}

/** The planet's hazard level as survival and weather should feel it. */
export function effectiveHazard(planet: Pick<PlanetInfo, 'atmosphere'>, profile: ThreatProfile): number {
  return Math.min(1, planet.atmosphere.hazardLevel + profile.hazardBonus);
}
