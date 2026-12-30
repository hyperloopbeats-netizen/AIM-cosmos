import type { SaveData } from './types';
import { stepOffPlanetMiningOps } from './miningOps';
import { stepTamedAnimals } from './domestication';

/** Production keeps running while the game is closed, up to this long. */
export const OFFLINE_CAP_SEC = 8 * 60 * 60;
/** Gaps shorter than this (a reload, a quick tab switch) are ignored. */
export const OFFLINE_MIN_SEC = 60;

export interface OfflineReport {
  elapsedSec: number;
  simulatedSec: number;
  capped: boolean;
  rigOreGained: number;
  ranchResourceGained: number;
}

function sum<T>(items: T[], pick: (item: T) => number): number {
  return items.reduce((acc, item) => acc + pick(item), 0);
}

/**
 * Advances what keeps producing while the player is away: off-planet rigs
 * fill their buffers and tamed animals fill their hoppers. Nothing is
 * collected automatically; buffers and hopper caps still apply. Overclocked
 * rigs burn fuel offline just as they do in play.
 *
 * Bonuses from relays and the colony nexus are left out on purpose, so the
 * offline rate is never higher than the live one.
 */
export function applyOfflineProgress(
  save: SaveData,
  now = Date.now(),
  capSec = OFFLINE_CAP_SEC,
): { save: SaveData; report: OfflineReport | null } {
  if (typeof save.savedAt !== 'number' || !Number.isFinite(save.savedAt)) {
    return { save, report: null };
  }
  const elapsedSec = Math.max(0, (now - save.savedAt) / 1000);
  if (elapsedSec < OFFLINE_MIN_SEC) return { save, report: null };
  const simulatedSec = Math.min(elapsedSec, capSec);

  const ops = save.miningOps ?? [];
  const animals = save.tamedAnimals ?? [];
  const steppedOps = stepOffPlanetMiningOps(ops, simulatedSec, 1);
  const steppedAnimals = stepTamedAnimals(animals, simulatedSec, 1);

  const rigOreGained = Math.max(0, sum(steppedOps.ops, (o) => o.buffer) - sum(ops, (o) => o.buffer));
  const ranchResourceGained = Math.max(
    0,
    sum(steppedAnimals, (a) => a.resourceBuffer) - sum(animals, (a) => a.resourceBuffer),
  );
  const fuel = Math.max(0, save.stats.fuel - steppedOps.fuelBurn);

  return {
    save: {
      ...save,
      miningOps: steppedOps.ops,
      tamedAnimals: steppedAnimals,
      stats: { ...save.stats, fuel },
    },
    report: {
      elapsedSec,
      simulatedSec,
      capped: elapsedSec > capSec,
      rigOreGained: Number(rigOreGained.toFixed(1)),
      ranchResourceGained: Number(ranchResourceGained.toFixed(1)),
    },
  };
}

export function formatOfflineReport(report: OfflineReport): string | null {
  const gained = report.rigOreGained + report.ranchResourceGained;
  if (gained < 1) return null;
  const hours = Math.floor(report.simulatedSec / 3600);
  const minutes = Math.floor((report.simulatedSec % 3600) / 60);
  const span = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  const parts: string[] = [];
  if (report.rigOreGained >= 1) parts.push(`rigs +${Math.round(report.rigOreGained)} ore`);
  if (report.ranchResourceGained >= 1) parts.push(`ranch +${Math.round(report.ranchResourceGained)}`);
  return `While you were away (${span}${report.capped ? ', capped' : ''}): ${parts.join(', ')}`;
}
