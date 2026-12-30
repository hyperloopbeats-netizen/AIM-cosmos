import type { PlanetInfo } from './types';

/**
 * Some worlds are too harsh to land on until the Atmos Shield is upgraded
 * past tier 5. Orbiting and scanning them is always allowed.
 */
export type LandingClass = 'normal' | 'extreme' | 'severe' | 'gas_giant';

export const SHIELD_TIER_FOR: Record<LandingClass, number> = {
  normal: 0,
  extreme: 6,
  severe: 7,
  // No solid surface: skim it from orbit instead.
  gas_giant: Number.POSITIVE_INFINITY,
};

type LandingInput = Pick<PlanetInfo, 'tempC' | 'gravityG' | 'atmosphere'> & {
  radiationLevel?: number;
  worldType?: PlanetInfo['worldType'];
};

export function landingClass(planet: LandingInput): LandingClass {
  if (planet.worldType === 'gas_giant') return 'gas_giant';
  const hazard = planet.atmosphere.hazardLevel;
  const t = planet.tempC;
  const rad = planet.radiationLevel ?? 0;
  if (t >= 285 || t <= -180 || (hazard >= 0.98 && rad >= 0.95)) return 'severe';
  if (t >= 230 || t <= -150 || hazard >= 0.95 || planet.gravityG >= 1.8 || rad >= 0.98) return 'extreme';
  return 'normal';
}

export function landingCheck(
  planet: LandingInput,
  atmosShieldTier: number,
): { ok: true } | { ok: false; requiredTier: number; landingClass: LandingClass } {
  const cls = landingClass(planet);
  const requiredTier = SHIELD_TIER_FOR[cls];
  if (atmosShieldTier >= requiredTier) return { ok: true };
  return { ok: false, requiredTier, landingClass: cls };
}

/** What to tell the player when a landing is refused. */
export function landingRefusal(name: string, check: { requiredTier: number; landingClass: LandingClass }): string {
  if (check.landingClass === 'gas_giant') return `${name} is a gas giant with no surface. Skim it from orbit for helium-3.`;
  return `${name} is too ${check.landingClass} to land on. Needs Atmos Shield T${check.requiredTier}.`;
}
