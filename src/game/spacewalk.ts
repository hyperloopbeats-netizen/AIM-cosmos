/**
 * Spacewalks (extra item E3).
 *
 * In orbit you can leave the ship on your jetpack. A repair walk patches the
 * hull, more if you bring an alloy plate. Boarding a wreck on foot finds more
 * than the salvage drones do. Either way the walk costs suit oxygen and
 * stamina, the star's radiation soaks into the suit, and a micrometeorite can
 * hit you. Walks are refused during an anomaly storm or with too little air.
 */
import type { SurvivalState } from './survival';

export const MIN_OXYGEN = 30;
export const REPAIR_BASE = 15;
export const PLATE_BONUS = 20;
export const BOARD_LOOT_MULT = 1.6;

export interface WalkOutcome {
  /** Changes to the suit and the pilot. */
  oxygen: number;
  stamina: number;
  radiation: number;
  health: number;
  shield: number;
  hullRepair: number;
  usedPlate: boolean;
  text: string;
}

/** Why a walk can't start, or null. */
export function walkRefusal(sv: Pick<SurvivalState, 'oxygen' | 'stamina'>, stormActive: boolean): string | null {
  if (stormActive) return 'An anomaly storm is passing. It is too dangerous to leave the ship.';
  if (sv.oxygen < MIN_OXYGEN) return `You need at least ${MIN_OXYGEN}% suit oxygen for a spacewalk.`;
  if (sv.stamina < 20) return 'You are too tired for a spacewalk. Rest first.';
  return null;
}

/**
 * One walk. `starRadiation` is 0..1 from the system's hazards; `rolls` are two numbers from 0 to 1.
 * Boarding a wreck takes longer than a repair, so it costs more air.
 */
export function spacewalk(p: {
  kind: 'repair' | 'board';
  hullMissing: number;
  hasPlate: boolean;
  starRadiation: number;
  armorLevel: number;
  rolls: [number, number];
}): WalkOutcome {
  const [r1, r2] = p.rolls;
  const long = p.kind === 'board';
  const usedPlate = p.kind === 'repair' && p.hasPlate && p.hullMissing > REPAIR_BASE;
  const hullRepair = p.kind === 'repair' ? Math.max(0, Math.min(p.hullMissing, REPAIR_BASE + (usedPlate ? PLATE_BONUS : 0))) : 0;
  const hitChance = 0.15 + p.starRadiation * 0.2 + (long ? 0.1 : 0);
  const hit = r1 < hitChance;
  const dmg = hit ? Math.round((10 + r2 * 15) * Math.max(0.4, 1 - p.armorLevel * 0.12)) : 0;
  const shield = hit ? -Math.min(dmg, 30) : 0;
  const health = hit ? -Math.max(0, dmg - 12) : 0;
  const radiation = Math.round(p.starRadiation * (long ? 14 : 9));
  const oxygen = -(long ? 24 : 16);
  const text = `${p.kind === 'repair' ? `You patch ${hullRepair} hull${usedPlate ? ' with an alloy plate' : ''}` : 'You board the wreck and search it by hand'}${
    hit ? `. A micrometeorite strikes your suit for ${dmg}` : ''
  }.`;
  return { oxygen, stamina: -(long ? 25 : 15), radiation, health, shield, hullRepair, usedPlate, text };
}

/** Applies a walk's changes to the survival state, within limits. */
export function applyWalk(sv: SurvivalState, w: WalkOutcome): SurvivalState {
  const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, v));
  return {
    ...sv,
    oxygen: clamp(sv.oxygen + w.oxygen, 100),
    stamina: clamp(sv.stamina + w.stamina, 100),
    radiation: clamp(sv.radiation + w.radiation, 100),
    shield: clamp(sv.shield + w.shield, sv.maxShield),
    health: Math.max(1, Math.min(sv.maxHealth, sv.health + w.health)),
  };
}
