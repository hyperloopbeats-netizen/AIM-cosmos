import type { PlanetInfo } from './types';

/**
 * Orbital mechanics v2. Replaces the kernel's one-line helpers (a linear orbit
 * angle and an unused gravity function) with real two-body rules, scaled to
 * the game's world sizes:
 *  - each planet's gravitational parameter comes from its surface gravity and radius
 *  - leaving a surface costs fuel for the burn to low orbit, so heavy worlds cost more to leave
 *  - moving between planets is a Hohmann transfer, cheaper inside a transfer window
 *  - planets move on Kepler ellipses instead of at a constant angular rate
 */

export const G0 = 9.81;
/** Delta-v one unit of fuel buys, in m/s. */
export const DV_PER_FUEL = 25;
/** Low orbit sits this far above the surface, as a fraction of the radius. */
export const LOW_ORBIT_FRACTION = 0.15;
/** Fallback radius when a planet has no recipe radius (older generator). */
const DEFAULT_RADIUS_M = 1120;

type Body = Pick<PlanetInfo, 'gravityG'> & { surfaceRadiusM?: number; atmosphereDensity?: number };

export function bodyRadius(body: Body): number {
  return body.surfaceRadiusM ?? DEFAULT_RADIUS_M;
}

/** Gravitational parameter μ = g·R², in m³/s². */
export function gravitationalParameter(body: Body): number {
  const r = bodyRadius(body);
  return Math.max(0.05, body.gravityG) * G0 * r * r;
}

export function surfaceGravity(body: Body): number {
  return Math.max(0.05, body.gravityG) * G0;
}

export function circularVelocity(body: Body, altitudeM: number): number {
  return Math.sqrt(gravitationalParameter(body) / (bodyRadius(body) + Math.max(0, altitudeM)));
}

export function escapeVelocity(body: Body): number {
  return Math.sqrt((2 * gravitationalParameter(body)) / bodyRadius(body));
}

/**
 * Delta-v to climb from the surface to low orbit: orbital speed plus gravity
 * losses, plus drag that grows with air density.
 */
export function launchDeltaV(body: Body): number {
  const vOrbit = circularVelocity(body, bodyRadius(body) * LOW_ORBIT_FRACTION);
  const gravityLoss = 0.12 * vOrbit;
  const drag = vOrbit * 0.08 * Math.min(2.4, Math.max(0, body.atmosphereDensity ?? 0.6));
  return vOrbit + gravityLoss + drag;
}

export function fuelForDeltaV(dv: number, warpTier = 0): number {
  // Better drives are a little more efficient everywhere.
  const efficiency = 1 + Math.max(0, warpTier) * 0.04;
  return Number((Math.max(0, dv) / DV_PER_FUEL / efficiency).toFixed(1));
}

export function launchFuel(body: Body, warpTier = 0): number {
  return fuelForDeltaV(launchDeltaV(body), warpTier);
}

// ---------- star-centred transfers ----------

/**
 * Game orbits are in visual units (12..100). This scales the star's pull so a
 * hop between neighbouring planets costs a few fuel, more for distant ones.
 */
export const STAR_MU_PER_SOLAR_MASS = 1.5e7;

export function starMu(massSolar: number): number {
  return Math.max(0.2, massSolar) * STAR_MU_PER_SOLAR_MASS;
}

/** Total delta-v for a Hohmann transfer between circular orbits a1 and a2. */
export function hohmannDeltaV(mu: number, a1: number, a2: number): number {
  if (a1 <= 0 || a2 <= 0 || a1 === a2) return 0;
  const transfer = (a1 + a2) / 2;
  const dv1 = Math.abs(Math.sqrt(mu / a1) * (Math.sqrt(a2 / transfer) - 1));
  const dv2 = Math.abs(Math.sqrt(mu / a2) * (1 - Math.sqrt(a1 / transfer)));
  return dv1 + dv2;
}

/** Phase angle (target ahead of origin) that makes a Hohmann transfer arrive on time. */
export function hohmannPhaseAngle(a1: number, a2: number): number {
  return Math.PI * (1 - Math.pow((a1 + a2) / (2 * a2), 1.5));
}

function wrapAngle(a: number): number {
  const t = a % (Math.PI * 2);
  return t < -Math.PI ? t + Math.PI * 2 : t > Math.PI ? t - Math.PI * 2 : t;
}

// ---------- Kepler orbits ----------

/** Solves Kepler's equation M = E − e·sin E for the eccentric anomaly. */
export function solveKepler(meanAnomaly: number, e: number): number {
  let E = e < 0.8 ? meanAnomaly : Math.PI;
  for (let i = 0; i < 12; i++) {
    const f = E - e * Math.sin(E) - meanAnomaly;
    const step = f / (1 - e * Math.cos(E));
    E -= step;
    if (Math.abs(step) < 1e-10) break;
  }
  return E;
}

export function trueAnomaly(meanAnomaly: number, e: number): number {
  const E = solveKepler(meanAnomaly, e);
  return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
}

type Orbiting = Pick<PlanetInfo, 'initialAngle' | 'orbitSpeed' | 'eccentricity' | 'orbitDistance'>;

/**
 * Where a planet is on its ellipse at time t. orbitSpeed is the mean motion
 * (radians per second), so the average rate matches the old linear orbit while
 * planets now speed up near periapsis.
 */
export function orbitalState(p: Orbiting, timeSec: number): { angle: number; radius: number } {
  const e = Math.min(0.9, Math.max(0, p.eccentricity));
  const mean = p.initialAngle + p.orbitSpeed * timeSec;
  const nu = trueAnomaly(wrapAngle(mean), e);
  const radius = (p.orbitDistance * (1 - e * e)) / (1 + e * Math.cos(nu));
  return { angle: nu, radius };
}

export interface TransferQuote {
  deltaV: number;
  fuel: number;
  /** 1 inside the window, up to 1.6 when the planets are badly placed. */
  windowMultiplier: number;
  /** Seconds until the next ideal window (0 when inside it). */
  secondsToWindow: number;
  inWindow: boolean;
}

/** Fuel to move between two planets of the same star, given where they are now. */
export function quoteTransfer(
  from: Orbiting,
  to: Orbiting,
  massSolar: number,
  timeSec: number,
  warpTier = 0,
): TransferQuote {
  const mu = starMu(massSolar);
  const a1 = from.orbitDistance;
  const a2 = to.orbitDistance;
  const base = hohmannDeltaV(mu, a1, a2);
  const ideal = a2 >= a1 ? hohmannPhaseAngle(a1, a2) : -hohmannPhaseAngle(a2, a1);
  const phase = (t: number) => wrapAngle(orbitalState(to, t).angle - orbitalState(from, t).angle);
  const error = Math.abs(wrapAngle(phase(timeSec) - ideal));
  const inWindow = error < 0.35;
  const windowMultiplier = inWindow ? 1 : 1 + 0.6 * Math.min(1, error / Math.PI);
  const relRate = to.orbitSpeed - from.orbitSpeed;
  let secondsToWindow = 0;
  if (!inWindow && Math.abs(relRate) > 1e-6) {
    // Phase changes at the relative mean motion; step forward to the next crossing of the ideal angle.
    const needed = wrapAngle(ideal - phase(timeSec));
    let wait = needed / relRate;
    if (wait < 0) wait += (Math.PI * 2) / Math.abs(relRate);
    secondsToWindow = Math.round(wait);
  }
  const deltaV = base * windowMultiplier;
  return {
    deltaV,
    fuel: Math.max(1, fuelForDeltaV(deltaV, warpTier)),
    windowMultiplier: Number(windowMultiplier.toFixed(2)),
    secondsToWindow,
    inWindow,
  };
}
