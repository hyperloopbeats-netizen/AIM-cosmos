import type { PlanetInfo } from './types';
import { bodyRadius, circularVelocity, fuelForDeltaV, launchDeltaV, surfaceGravity, LOW_ORBIT_FRACTION } from './orbitalMechanics';

/**
 * Flight physics for leaving and reaching a surface. The 3D cockpit that lets
 * you fly these profiles by hand comes later; for now the game uses them to
 * price burns, judge touchdowns and describe each descent.
 */

type Body = Pick<PlanetInfo, 'gravityG'> & { surfaceRadiusM?: number; atmosphereDensity?: number };

export interface FlightProfile {
  /** Delta-v of the burn, m/s. */
  deltaV: number;
  fuel: number;
  /** Rough time the manoeuvre takes, seconds. */
  durationSec: number;
  /** Peak acceleration felt, in G. */
  peakG: number;
  /** 0..1, how hot the hull gets from the air. */
  heating: number;
}

/** Thrust-to-weight ratio of AETHER-01 at a given drive tier, against 1 G. */
export function thrustToWeight(warpTier = 0): number {
  return 2.4 + Math.max(0, warpTier) * 0.15;
}

export function ascentProfile(body: Body, warpTier = 0): FlightProfile {
  const dv = launchDeltaV(body);
  const g = surfaceGravity(body);
  const accel = thrustToWeight(warpTier) * 9.81;
  const air = Math.min(2.4, Math.max(0, body.atmosphereDensity ?? 0.6));
  return {
    deltaV: dv,
    fuel: fuelForDeltaV(dv, warpTier),
    durationSec: Math.round(dv / Math.max(0.5, accel - g * 0.5)),
    peakG: Number((accel / 9.81).toFixed(2)),
    heating: Number(Math.min(1, air * 0.12).toFixed(2)),
  };
}

/**
 * Descent: a de-orbit burn, then a powered landing. Thick air brakes the ship
 * for free (aerobraking), so dense worlds are cheaper to land on but hotter.
 */
export function descentProfile(body: Body, warpTier = 0): FlightProfile {
  const vOrbit = circularVelocity(body, bodyRadius(body) * LOW_ORBIT_FRACTION);
  const air = Math.min(2.4, Math.max(0, body.atmosphereDensity ?? 0.6));
  const aerobrake = Math.min(0.7, air * 0.35);
  const deorbit = vOrbit * 0.08;
  const powered = vOrbit * (1 - aerobrake) * 0.55;
  const dv = deorbit + powered;
  const accel = thrustToWeight(warpTier) * 9.81;
  const g = surfaceGravity(body);
  return {
    deltaV: dv,
    fuel: fuelForDeltaV(dv, warpTier),
    durationSec: Math.round(30 + vOrbit / Math.max(0.5, accel - g)),
    peakG: Number(((accel + air * 4) / 9.81).toFixed(2)),
    heating: Number(Math.min(1, aerobrake * 1.25).toFixed(2)),
  };
}

export function landingFuel(body: Body, warpTier = 0): number {
  return descentProfile(body, warpTier).fuel;
}

/**
 * Hull damage from touching down on a slope. Under 8 degrees is safe; steeper
 * ground and stronger gravity make the landing rougher.
 */
export function touchdownDamage(slopeDeg: number, gravityG: number): number {
  const over = Math.max(0, slopeDeg - 8);
  return Math.round(over * 1.6 * Math.max(0.3, gravityG));
}
