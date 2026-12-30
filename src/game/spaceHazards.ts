/**
 * Space hazards and ship-to-ship combat (roadmap item 22, S5).
 *
 * Every system has hazards for a ship in space: radiation from its star,
 * an asteroid belt that can hit you while you prospect, and in some systems
 * anomaly storms that come and go on a cycle. Far from home and outside
 * friendly space, pirates find you, and factions that hate you send patrols.
 * Ship combat is a few rounds of choices: fire, evade, hail or pay.
 */
import { hashCoords } from './universe';
import { attitudeOf, factionById, type Attitude, type FactionId } from './factions';
import { RESOURCES, type ResourceBag, type ResourceId, type SpectralClass, type UpgradeId } from './types';

const STAR_RADIATION: Record<SpectralClass, number> = { O: 0.9, B: 0.7, A: 0.45, F: 0.25, G: 0.15, K: 0.1, M: 0.3 };

export interface StormCycle {
  /** Seconds between storm starts. */
  period: number;
  /** Seconds a storm lasts. */
  duration: number;
  offset: number;
}

export interface SystemHazards {
  /** 0..1 from the star. M dwarfs flare, so they score above K. */
  radiation: number;
  /** 0..1 when the system has a belt. */
  beltDensity: number;
  storm: StormCycle | null;
  /** Chance of a pirate encounter on arrival, 0..0.5. */
  pirateRisk: number;
}

const rand = (x: number, y: number, salt: number) => (hashCoords(x, y, salt) % 10_000) / 10_000;

export function systemHazards(p: {
  systemX: number;
  systemY: number;
  spectralClass: SpectralClass;
  hasBelt: boolean;
  faction: FactionId | null;
}): SystemHazards {
  const dist = Math.hypot(p.systemX, p.systemY);
  const r = (salt: number) => rand(p.systemX, p.systemY, salt);
  const storm =
    dist > 8 && r(0x5703) < 0.4
      ? { period: Math.round(360 + r(0x5704) * 540), duration: Math.round(60 + r(0x5705) * 60), offset: Math.round(r(0x5706) * 900) }
      : null;
  // Pirates prefer the far, lawless reaches. Home space has none.
  const base = dist < 6 ? 0 : Math.min(0.5, 0.04 + Math.log2(1 + dist / 25) * 0.1);
  return {
    radiation: STAR_RADIATION[p.spectralClass],
    beltDensity: p.hasBelt ? Math.round((0.3 + r(0x5707) * 0.7) * 100) / 100 : 0,
    storm,
    pirateRisk: Math.round(base * (p.faction ? 0.6 : 1.4) * 1000) / 1000,
  };
}

export interface StormState {
  active: boolean;
  /** Seconds until the next storm, when none is active. */
  startsIn: number;
  /** Seconds left of the active storm. */
  endsIn: number;
}

export function stormState(h: SystemHazards, tSec: number): StormState | null {
  if (!h.storm) return null;
  const { period, duration, offset } = h.storm;
  const phase = (((tSec + offset) % period) + period) % period;
  if (phase < duration) return { active: true, startsIn: 0, endsIn: Math.ceil(duration - phase) };
  return { active: false, startsIn: Math.ceil(period - phase), endsIn: 0 };
}

/** Hull damage per minute from radiation while the ship is in space. Atmos Shield levels block 15% each. */
export function radiationPerMinute(h: SystemHazards, tSec: number, atmosShield: number): number {
  const storm = stormState(h, tSec)?.active ? 2.5 : 1;
  const block = Math.max(0, 1 - 0.15 * atmosShield);
  return Math.round(6 * h.radiation * storm * block * 100) / 100;
}

/** A belt can hit the ship while you prospect: chance and damage grow with its density. */
export function beltStrike(h: SystemHazards, roll: number, roll2: number): number {
  if (h.beltDensity <= 0 || roll >= 0.35 * h.beltDensity) return 0;
  return Math.round(4 + roll2 * 6 * h.beltDensity);
}

/** One plain line for the HUD while in space. */
export function hazardLine(h: SystemHazards, tSec: number, atmosShield: number): string {
  const parts: string[] = [];
  const rad = radiationPerMinute(h, tSec, atmosShield);
  parts.push(rad >= 4 ? `Radiation high (${rad} hull/min)` : rad >= 1.5 ? `Radiation ${rad} hull/min` : 'Radiation low');
  const st = stormState(h, tSec);
  if (st?.active) parts.push(`Anomaly storm, ${st.endsIn}s left`);
  else if (st && st.startsIn <= 90) parts.push(`Storm in ${st.startsIn}s`);
  if (h.beltDensity >= 0.6) parts.push('Dense belt');
  if (h.pirateRisk >= 0.2) parts.push('Pirate space');
  return parts.join(' · ');
}

// ---------- ship combat ----------

export type EncounterKind = 'pirate' | 'patrol';
export type EncounterEnd = 'won' | 'fled' | 'paid' | 'lost' | 'passed';

export interface ShipEncounter {
  id: string;
  kind: EncounterKind;
  factionId: FactionId | null;
  name: string;
  hull: number;
  maxHull: number;
  attack: number;
  /** Credits they ask for to let you go. */
  demand: number;
  bounty: number;
  loot: Partial<ResourceBag>;
  /** A patrol that isn't hostile lets you go if you hail it. */
  hostile: boolean;
  round: number;
  log: string[];
  over?: EncounterEnd;
}

const PIRATE_NAMES = ['Rust Jackal', 'Hollow Saint', 'Ninth Fang', 'Grey Debt', 'Last Ember', 'Crooked Halo'];

/**
 * Rolls for an encounter as the ship arrives in a system or idles in orbit. Pirates first,
 * then a patrol from the faction whose space it is, if that faction dislikes you.
 */
export function rollEncounter(p: {
  systemX: number;
  systemY: number;
  hazards: SystemHazards;
  faction: FactionId | null;
  standing: number;
  roll: number;
  roll2: number;
  now: number;
}): ShipEncounter | null {
  const dist = Math.hypot(p.systemX, p.systemY);
  const tier = Math.min(5, 1 + Math.floor(Math.log2(1 + dist / 25)));
  const id = `enc-${p.now}`;
  if (p.roll < p.hazards.pirateRisk) {
    const hull = 30 + tier * 22;
    const lootIds = RESOURCES.map((r) => r.id);
    const pick = lootIds[Math.floor(p.roll2 * lootIds.length) % lootIds.length];
    return {
      id, kind: 'pirate', factionId: null, name: `Pirate cutter ${PIRATE_NAMES[Math.floor(p.roll2 * 97) % PIRATE_NAMES.length]}`,
      hull, maxHull: hull, attack: 6 + tier * 4, demand: 40 + tier * 35, bounty: 60 + tier * 50,
      loot: { [pick]: 6 + tier * 4 } as Partial<ResourceBag>, hostile: true, round: 0,
      log: ['A pirate cutter drops out of the dark and locks weapons.'],
    };
  }
  if (!p.faction) return null;
  const att: Attitude = attitudeOf(p.standing);
  const chance = att === 'hostile' ? 0.5 : att === 'wary' ? 0.15 : 0;
  if (p.roll2 >= chance) return null;
  const f = factionById(p.faction);
  const hull = 50 + tier * 26;
  return {
    id, kind: 'patrol', factionId: p.faction, name: `${f.name} patrol`, hull, maxHull: hull, attack: 7 + tier * 4,
    demand: att === 'hostile' ? 80 + tier * 40 : 0, bounty: 0, loot: { [f.offers]: 4 + tier * 3 } as Partial<ResourceBag>,
    hostile: att === 'hostile', round: 0,
    log: [att === 'hostile' ? `A ${f.name} patrol moves to intercept. They want you gone.` : `A ${f.name} patrol hails you for inspection.`],
  };
}

export interface ShipCombatStats {
  attack: number;
  /** Fraction of incoming damage blocked. */
  armor: number;
  /** Chance an enemy shot misses, and part of the chance to escape. */
  evasion: number;
}

export function shipCombatStats(upgrades: Partial<Record<UpgradeId, number>>): ShipCombatStats {
  return {
    attack: 10 + 5 * (upgrades.miningLaser ?? 0),
    armor: Math.min(0.5, 0.08 * (upgrades.hullPlating ?? 0)),
    evasion: Math.min(0.45, 0.1 + 0.06 * (upgrades.warpDrive ?? 0)),
  };
}

export type CombatAction = 'fire' | 'evade' | 'hail' | 'pay';
export const EVADE_FUEL = 6;

export interface RoundInput {
  hull: number;
  maxHull: number;
  fuel: number;
  credits: number;
  ship: ShipCombatStats;
  /** Two random numbers for this round, 0..1. */
  rolls: [number, number, number];
}

export interface RoundResult {
  encounter: ShipEncounter;
  hullDamage: number;
  fuelUsed: number;
  creditsPaid: number;
}

/** One round of ship combat. Losing never destroys the ship: it ends at 10% hull with cargo taken. */
export function combatRound(enc: ShipEncounter, action: CombatAction, p: RoundInput): RoundResult {
  if (enc.over) return { encounter: enc, hullDamage: 0, fuelUsed: 0, creditsPaid: 0 };
  const e: ShipEncounter = { ...enc, round: enc.round + 1, log: [...enc.log] };
  let fuelUsed = 0;
  let creditsPaid = 0;
  let enemyFires = true;
  const [r1, r2, r3] = p.rolls;

  if (action === 'fire') {
    const dmg = Math.round(p.ship.attack * (0.8 + r1 * 0.4));
    e.hull = Math.max(0, e.hull - dmg);
    e.hostile = true;
    e.log.push(`You hit the ${e.name} for ${dmg}.`);
    if (e.hull <= 0) {
      e.over = 'won';
      e.log.push(`The ${e.name} breaks apart.`);
      enemyFires = false;
    }
  } else if (action === 'evade') {
    if (p.fuel < EVADE_FUEL) {
      e.log.push('Not enough fuel to break away.');
    } else {
      fuelUsed = EVADE_FUEL;
      if (r1 < Math.min(0.85, 0.25 + p.ship.evasion * 2)) {
        e.over = 'fled';
        e.log.push('You burn hard and lose them.');
        enemyFires = false;
      } else e.log.push('They stay on your tail.');
    }
  } else if (action === 'hail') {
    if (e.kind === 'patrol' && !e.hostile) {
      e.over = 'passed';
      e.log.push('The patrol scans your hold and waves you on.');
      enemyFires = false;
    } else if (e.demand > 0) {
      e.log.push(`They answer: ${e.demand} credits and you can go.`);
      enemyFires = false;
    } else e.log.push('No answer.');
  } else if (action === 'pay') {
    if (e.demand <= 0) e.log.push('They are not asking for anything.');
    else if (p.credits < e.demand) e.log.push(`You don't have ${e.demand} credits.`);
    else {
      creditsPaid = e.demand;
      e.over = 'paid';
      e.log.push(`You pay ${e.demand} credits. They let you go.`);
      enemyFires = false;
    }
  }

  let hullDamage = 0;
  if (enemyFires && e.hostile && !e.over) {
    if (r2 < p.ship.evasion) e.log.push('Their shot goes wide.');
    else {
      hullDamage = Math.max(1, Math.round(e.attack * (0.8 + r3 * 0.4) * (1 - p.ship.armor)));
      e.log.push(`They hit you for ${hullDamage}.`);
    }
    if (p.hull - hullDamage <= p.maxHull * 0.1) {
      hullDamage = Math.max(0, Math.floor(p.hull - p.maxHull * 0.1));
      e.over = 'lost';
      e.log.push('Your ship is disabled. They strip part of your cargo and leave you drifting.');
    }
  }
  e.log = e.log.slice(-10);
  return { encounter: e, hullDamage, fuelUsed, creditsPaid };
}

/** Part of the hold taken when you lose: 30% of each resource, rounded down. */
export function cargoTaken(resources: ResourceBag): Partial<ResourceBag> {
  const out: Partial<ResourceBag> = {};
  for (const r of RESOURCES) {
    const n = Math.floor((resources[r.id as ResourceId] ?? 0) * 0.3);
    if (n > 0) out[r.id as ResourceId] = n;
  }
  return out;
}

/** Standing change with a faction after an encounter in its space or with its patrol. */
export function standingAfter(enc: ShipEncounter, spaceFaction: FactionId | null): { faction: FactionId; delta: number } | null {
  if (!enc.over) return null;
  if (enc.kind === 'pirate') return enc.over === 'won' && spaceFaction ? { faction: spaceFaction, delta: 4 } : null;
  if (!enc.factionId) return null;
  if (enc.over === 'won') return { faction: enc.factionId, delta: -25 };
  if (enc.over === 'paid' || enc.over === 'passed') return { faction: enc.factionId, delta: 2 };
  if (enc.over === 'fled') return { faction: enc.factionId, delta: -3 };
  return null;
}
