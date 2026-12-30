import type { PlanetInfo } from './types';

/**
 * Some worlds are too harsh to land on until the Atmos Shield is upgraded
 * past tier 5. Orbiting and scanning them is always allowed.
 */
export type LandingClass = 'normal' | 'extreme' | 'severe';

export const SHIELD_TIER_FOR: Record<LandingClass, number> = {
  normal: 0,
  extreme: 6,
  severe: 7,
};

type LandingInput = Pick<PlanetInfo, 'tempC' | 'gravityG' | 'atmosphere'> & { radiationLevel?: number };

export function landingClass(planet: LandingInput): LandingClass {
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
