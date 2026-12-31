/**
 * Navigation help (extra item I7).
 *
 * Pick a target, a world in this system or another star system, and the
 * ship tells you how far it is, what getting there costs now, and for a
 * world whether waiting for the transfer window is worth it and how long.
 */
import { quoteTransfer } from './orbitalMechanics';
import type { PlanetInfo } from './types';

export type NavTarget = { kind: 'planet'; planetId: string; name: string } | { kind: 'system'; systemX: number; systemY: number; sunIndex: number; name: string };

type Orbiting = Pick<PlanetInfo, 'id' | 'name' | 'initialAngle' | 'orbitSpeed' | 'eccentricity' | 'orbitDistance'>;

export interface PlanetNav {
  fuelNow: number;
  inWindow: boolean;
  /** Seconds until the next window, 0 when inside it. */
  waitSec: number;
  fuelInWindow: number;
  /** Fuel saved by waiting. */
  saves: number;
  /** Distance between the two orbits, in the game's orbit units. */
  orbitGap: number;
  advice: string;
}

const fmtWait = (s: number) => (s >= 90 ? `${Math.round(s / 60)} min` : `${Math.max(1, Math.round(s))} s`);

/** What flying from one world to another costs now, and whether to wait for the window. */
/** `extraFuel` is the descent on top of the transfer; `mult` is the ship's flight fuel multiplier. */
export function planetNav(from: Orbiting, to: Orbiting, massSolar: number, nowSec: number, warpTier: number, extraFuel = 0, mult = 1): PlanetNav {
  const r1 = (n: number) => Math.round(n * mult * 10) / 10;
  const now = quoteTransfer(from, to, massSolar, nowSec, warpTier);
  const fuelNow = r1(now.fuel + extraFuel);
  const later = now.inWindow ? now : quoteTransfer(from, to, massSolar, nowSec + now.secondsToWindow + 1, warpTier);
  const fuelInWindow = r1(later.fuel + extraFuel);
  const saves = Math.max(0, Math.round((fuelNow - fuelInWindow) * 10) / 10);
  let advice: string;
  if (now.inWindow) advice = `In the transfer window now: ${fuelNow} fuel.`;
  else if (saves >= 2 && now.secondsToWindow <= 180) advice = `Wait ${fmtWait(now.secondsToWindow)} for the window to save ${saves} fuel.`;
  else if (saves >= 2) advice = `The window opens in ${fmtWait(now.secondsToWindow)} and saves ${saves} fuel. Going now costs ${fuelNow}.`;
  else advice = `Going now costs ${fuelNow} fuel; waiting saves little.`;
  return {
    fuelNow, inWindow: now.inWindow, waitSec: now.inWindow ? 0 : now.secondsToWindow, fuelInWindow, saves,
    orbitGap: Math.round(Math.abs(to.orbitDistance - from.orbitDistance)), advice,
  };
}

export interface SystemNav {
  distance: number;
  reachable: boolean;
  fuel: number | null;
  jumps: number | null;
  advice: string;
}

/** A star system target: the route the warp planner would take. */
export function systemNav(
  here: { x: number; y: number },
  target: { systemX: number; systemY: number; name: string },
  route: { fuel: number; hops?: unknown[] } | null,
  fuel: number
): SystemNav {
  const distance = Math.round(Math.hypot(target.systemX - here.x, target.systemY - here.y) * 10) / 10;
  if (distance === 0) return { distance, reachable: true, fuel: 0, jumps: 0, advice: `You are in ${target.name}.` };
  if (!route) return { distance, reachable: false, fuel: null, jumps: null, advice: `${target.name} is out of warp range. Upgrade the warp drive or build gates.` };
  const jumps = Array.isArray(route.hops) ? Math.max(1, route.hops.length) : 1;
  const f = Math.round(route.fuel * 10) / 10;
  return {
    distance, reachable: true, fuel: f, jumps,
    advice: fuel >= f ? `Warp to ${target.name}: ${f} fuel${jumps > 1 ? ` over ${jumps} jumps` : ''}.` : `Warp to ${target.name} needs ${f} fuel; you have ${Math.floor(fuel)}.`,
  };
}

/** The one line the cockpit shows for the current target. */
export function navLine(target: NavTarget | null, p: PlanetNav | null, s: SystemNav | null): string | null {
  if (!target) return null;
  if (target.kind === 'planet' && p) return `→ ${target.name} · ${p.advice}`;
  if (target.kind === 'system' && s) return `→ ${target.name} · ${s.distance} away · ${s.advice}`;
  return `→ ${target.name}`;
}
