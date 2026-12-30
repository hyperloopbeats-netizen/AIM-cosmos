/**
 * Functional ship blueprints (roadmap item 11, S3).
 *
 * Every part in the Kernel blueprint has a mass, a power figure and a job, and
 * together they set the ship's stats. The stock blueprint gives the stock ship,
 * so the numbers you know stay the same until you change it. Adding parts adds
 * their job but costs mass (more fuel to launch, land and transfer) and power.
 * When the parts draw more power than the core and solar vanes give, every
 * powered part runs at the same reduced share. Some parts open up with upgrade
 * tiers, so ship progression and blueprints work together.
 */
import type { ShipStats, UpgradeId } from './types';
import { DEFAULT_SHIP_BLUEPRINT, parseShipBlueprint, type BlockKind, type ShipBlockNode } from './shipDsl';

export type PartJob =
  | 'hull'
  | 'cargo'
  | 'power'
  | 'shield'
  | 'scan'
  | 'warp'
  | 'fuel'
  | 'mining'
  | 'thrust';

export interface PartSpec {
  kind: BlockKind;
  name: string;
  /** Tonnes at scale 1. */
  mass: number;
  /** Power at scale 1: positive makes power, negative draws it. */
  power: number;
  job: PartJob;
  /** Size of the job at scale 1, in that job's unit. */
  amount: number;
  /** Words for the job, used by the Kernel panel. */
  effect: string;
  /** Upgrade and tier needed before the part does anything. */
  requires?: { upgrade: UpgradeId; tier: number };
}

export const PART_SPECS: Record<BlockKind, PartSpec> = {
  hull_fin: { kind: 'hull_fin', name: 'Hull fin', mass: 1.2, power: 0, job: 'hull', amount: 14, effect: '+14 max hull' },
  cargo_pod: { kind: 'cargo_pod', name: 'Cargo pod', mass: 1.5, power: 0, job: 'cargo', amount: 40, effect: '+40 cargo' },
  solar_vane: { kind: 'solar_vane', name: 'Solar vane', mass: 0.6, power: 3, job: 'power', amount: 0, effect: '+3 power' },
  shield_coil: { kind: 'shield_coil', name: 'Shield coil', mass: 0.9, power: -3, job: 'shield', amount: 0.06, effect: '+6% shield' },
  sensor_dish: { kind: 'sensor_dish', name: 'Sensor dish', mass: 0.5, power: -2, job: 'scan', amount: 0.12, effect: '+12% scan XP' },
  beacon: { kind: 'beacon', name: 'Nav beacon', mass: 0.3, power: -1, job: 'warp', amount: 6, effect: '+6 warp range' },
  reactor: {
    kind: 'reactor', name: 'Reactor', mass: 2.4, power: 8, job: 'power', amount: 0, effect: '+8 power',
    requires: { upgrade: 'warpDrive', tier: 3 },
  },
  fuel_tank: {
    kind: 'fuel_tank', name: 'Fuel tank', mass: 1.4, power: 0, job: 'fuel', amount: 25, effect: '+25 max fuel',
    requires: { upgrade: 'cargoHold', tier: 2 },
  },
  mining_rig: {
    kind: 'mining_rig', name: 'Mining rig', mass: 1.1, power: -3, job: 'mining', amount: 0.15, effect: '+15% mining',
    requires: { upgrade: 'miningLaser', tier: 2 },
  },
  thruster: {
    kind: 'thruster', name: 'Thruster', mass: 0.8, power: -2, job: 'thrust', amount: 0.08, effect: '-8% flight fuel',
    requires: { upgrade: 'warpDrive', tier: 2 },
  },
};

/** Mass of the bare frame, in tonnes. */
export const FRAME_MASS = 20;
/** Power the ship's core makes before any part. */
export const CORE_POWER = 8;

export interface BlueprintTotals {
  mass: number;
  powerMade: number;
  powerDrawn: number;
  /** Share of each powered part's job that runs: 1 when there's enough power. */
  powerShare: number;
  hull: number;
  cargo: number;
  shield: number;
  scan: number;
  warp: number;
  fuel: number;
  mining: number;
  thrust: number;
  /** Parts that need an upgrade tier you haven't reached; they add mass but no job. */
  offline: { kind: BlockKind; needs: string }[];
}

const UPGRADE_NAMES: Record<UpgradeId, string> = {
  miningLaser: 'Mining Laser',
  cargoHold: 'Cargo Hold',
  hullPlating: 'Hull Plating',
  warpDrive: 'Warp Drive',
  atmosShield: 'Atmos Shield',
  bioScanner: 'Bio-Scanner',
};

export function partUnlocked(kind: BlockKind, upgrades: Partial<Record<UpgradeId, number>>): boolean {
  const req = PART_SPECS[kind].requires;
  return !req || (upgrades[req.upgrade] ?? 0) >= req.tier;
}

export function unlockLabel(kind: BlockKind): string | null {
  const req = PART_SPECS[kind].requires;
  return req ? `${UPGRADE_NAMES[req.upgrade]} tier ${req.tier}` : null;
}

export function blueprintTotals(blocks: ShipBlockNode[], upgrades: Partial<Record<UpgradeId, number>>): BlueprintTotals {
  const t: BlueprintTotals = {
    mass: FRAME_MASS, powerMade: CORE_POWER, powerDrawn: 0, powerShare: 1,
    hull: 0, cargo: 0, shield: 0, scan: 0, warp: 0, fuel: 0, mining: 0, thrust: 0, offline: [],
  };
  const working: { spec: PartSpec; scale: number }[] = [];
  for (const b of blocks) {
    const spec = PART_SPECS[b.kind];
    t.mass += spec.mass * b.scale;
    if (!partUnlocked(b.kind, upgrades)) {
      t.offline.push({ kind: b.kind, needs: unlockLabel(b.kind) ?? '' });
      continue;
    }
    if (spec.power > 0) t.powerMade += spec.power * b.scale;
    else t.powerDrawn += -spec.power * b.scale;
    working.push({ spec, scale: b.scale });
  }
  t.powerShare = t.powerDrawn <= t.powerMade ? 1 : t.powerMade / t.powerDrawn;
  for (const { spec, scale } of working) {
    if (spec.job === 'power') continue;
    const share = spec.power < 0 ? t.powerShare : 1;
    t[spec.job] += spec.amount * scale * share;
  }
  t.mass = round(t.mass, 2);
  t.powerMade = round(t.powerMade, 2);
  t.powerDrawn = round(t.powerDrawn, 2);
  t.powerShare = round(t.powerShare, 3);
  return t;
}

function round(n: number, d: number): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

/** The stock ship. Stats are measured against it, so the stock blueprint changes nothing. */
const STOCK = blueprintTotals(parseShipBlueprint(DEFAULT_SHIP_BLUEPRINT).blocks, {});
export const STOCK_TOTALS: Readonly<BlueprintTotals> = STOCK;

/**
 * Multiplier on launch, landing and transfer fuel. Heavier than stock costs more,
 * lighter costs less, and thrusters cut it. Kept between 0.6 and 2.
 */
export function flightFuelMultiplier(t: BlueprintTotals): number {
  const massRatio = t.mass / STOCK.mass;
  const thrust = Math.min(0.4, t.thrust);
  return round(Math.max(0.6, Math.min(2, massRatio * (1 - thrust))), 3);
}

export interface BlueprintEffect {
  totals: BlueprintTotals;
  /** Change from the stock ship for each stat. */
  delta: { maxHull: number; cargoCapacity: number; shieldRating: number; scanMultiplier: number; warpRange: number; maxFuel: number; miningRate: number };
  flightFuelMult: number;
}

export function blueprintEffect(blocks: ShipBlockNode[], upgrades: Partial<Record<UpgradeId, number>>): BlueprintEffect {
  const t = blueprintTotals(blocks, upgrades);
  return {
    totals: t,
    delta: {
      maxHull: Math.round(t.hull - STOCK.hull),
      cargoCapacity: Math.round(t.cargo - STOCK.cargo),
      shieldRating: round(t.shield - STOCK.shield, 3),
      scanMultiplier: round(t.scan - STOCK.scan, 2),
      warpRange: Math.round(t.warp - STOCK.warp),
      maxFuel: Math.round(t.fuel - STOCK.fuel),
      miningRate: round(t.mining - STOCK.mining, 3),
    },
    flightFuelMult: flightFuelMultiplier(t),
  };
}

/** Floors so a stripped ship still flies. */
const FLOORS = { maxHull: 40, cargoCapacity: 60, shieldRating: 0.1, scanMultiplier: 0.5, warpRange: 30, maxFuel: 60 };

/** Applies the blueprint's change from stock on top of upgrade and matrix stats. */
export function applyBlueprint(stats: ShipStats, effect: BlueprintEffect): ShipStats {
  const d = effect.delta;
  const maxHull = Math.max(FLOORS.maxHull, stats.maxHull + d.maxHull);
  const maxFuel = Math.max(FLOORS.maxFuel, stats.maxFuel + d.maxFuel);
  return {
    ...stats,
    maxHull,
    hull: Math.min(maxHull, stats.hull),
    maxFuel,
    fuel: Math.min(maxFuel, stats.fuel),
    cargoCapacity: Math.max(FLOORS.cargoCapacity, stats.cargoCapacity + d.cargoCapacity),
    shieldRating: Math.min(1, Math.max(FLOORS.shieldRating, round(stats.shieldRating + d.shieldRating, 3))),
    scanMultiplier: Math.max(FLOORS.scanMultiplier, round(stats.scanMultiplier + d.scanMultiplier, 2)),
    warpRange: Math.max(FLOORS.warpRange, stats.warpRange + d.warpRange),
    miningRate: round(stats.miningRate * (1 + d.miningRate), 2),
  };
}

/** Applies the flight fuel multiplier to a fuel cost, to one decimal. */
export function scaleFlightFuel(fuel: number, mult: number): number {
  return Number((fuel * mult).toFixed(1));
}
