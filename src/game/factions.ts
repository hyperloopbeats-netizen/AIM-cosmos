/**
 * Alien factions and civilisations (roadmap item 15, A3).
 *
 * Five factions hold territory across the galaxy. Each wants certain goods,
 * cares about how you treat its space, and sets trade terms at the terminals
 * in its territory. Standing runs from -100 to 100 and moves with what you do
 * in that faction's space: defeating or taming creatures, mining, scanning,
 * looting and trading. Each faction also offers a delivery contract.
 */
import { RESOURCES, type ResourceId } from './types';
import { hashCoords } from './universe';

export type FactionId = 'vael' | 'mycel' | 'rustborn' | 'archive' | 'helion';

export type StandingEvent = 'kill' | 'tame' | 'mine' | 'scan' | 'loot' | 'sell' | 'sellWanted';

export interface FactionSpec {
  id: FactionId;
  name: string;
  kind: string;
  blurb: string;
  color: string;
  /** Sells high in this faction's space. */
  wants: [ResourceId, ResourceId];
  /** Sells cheap in this faction's space. */
  offers: ResourceId;
  /** Standing change per event in this faction's territory. */
  reactions: Partial<Record<StandingEvent, number>>;
}

export const FACTIONS: FactionSpec[] = [
  {
    id: 'vael', name: 'Vael Lattice', kind: 'crystal hive', color: '#22d3ee',
    blurb: 'A singing crystal hive that grows across whole moons. It prizes order and living matter it cannot make.',
    wants: ['biopolymer', 'helium3'], offers: 'xenocrystal',
    reactions: { mine: -0.4, scan: 0.6, sell: 0.04, sellWanted: 0.15, kill: -0.5 },
  },
  {
    id: 'mycel', name: 'Mycelial Accord', kind: 'fungal network', color: '#e879f9',
    blurb: 'One mind spread through spores and roots. It mourns every creature killed and welcomes those who tame.',
    wants: ['aetherium', 'silicate'], offers: 'biopolymer',
    reactions: { kill: -2, tame: 3, scan: 0.8, sell: 0.03, sellWanted: 0.15 },
  },
  {
    id: 'rustborn', name: 'Rustborn Clans', kind: 'scavenger clans', color: '#f97316',
    blurb: 'Salvage crews who live in the wrecks of older fleets. Respect is earned in metal and in nerve.',
    wants: ['ferrite', 'helium3'], offers: 'silicate',
    reactions: { kill: 0.5, loot: 1, mine: 0.3, sell: 0.05, sellWanted: 0.2 },
  },
  {
    id: 'archive', name: 'Silent Archive', kind: 'lost precursor race', color: '#a78bfa',
    blurb: 'What is left of the precursors: patient machines guarding records of a galaxy before ours.',
    wants: ['voidshard', 'darkmatter'], offers: 'aetherium',
    reactions: { scan: 1.5, mine: -0.6, loot: -0.5, sell: 0.03, sellWanted: 0.25 },
  },
  {
    id: 'helion', name: 'Helion Compact', kind: 'merchant guild', color: '#facc15',
    blurb: 'Traders who run the fuel depots between the stars. They like a steady customer more than a hero.',
    wants: ['xenocrystal', 'aetherium'], offers: 'helium3',
    reactions: { sell: 0.08, sellWanted: 0.2, kill: -0.3, loot: -0.3 },
  },
];

const BY_ID = new Map(FACTIONS.map((f) => [f.id, f]));
export function factionById(id: FactionId): FactionSpec {
  return BY_ID.get(id) ?? FACTIONS[0];
}
export function isFactionId(v: unknown): v is FactionId {
  return typeof v === 'string' && BY_ID.has(v as FactionId);
}

/** Systems this close to home stay unclaimed, so the start of the game is unchanged. */
export const HOME_RADIUS = 6;
const CELL = 28;
const CLAIM_RADIUS = 17;

function cellSeat(cx: number, cy: number): { x: number; y: number; faction: FactionId | null } {
  const h1 = hashCoords(cx, cy, 51001) / 4294967296;
  const h2 = hashCoords(cx, cy, 51002) / 4294967296;
  const h3 = hashCoords(cx, cy, 51003) / 4294967296;
  // One cell in six has no faction seat.
  const idx = Math.floor(h3 * (FACTIONS.length + 1));
  return { x: (cx + h1) * CELL, y: (cy + h2) * CELL, faction: idx < FACTIONS.length ? FACTIONS[idx].id : null };
}

/** The faction that holds a star system, or null for unclaimed space. */
export function territoryOf(systemX: number, systemY: number): FactionId | null {
  if (Math.hypot(systemX, systemY) < HOME_RADIUS) return null;
  const cx = Math.floor(systemX / CELL);
  const cy = Math.floor(systemY / CELL);
  let best: { d: number; f: FactionId | null } = { d: Infinity, f: null };
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const seat = cellSeat(cx + dx, cy + dy);
      const d = Math.hypot(systemX - seat.x, systemY - seat.y);
      if (d < best.d) best = { d, f: seat.faction };
    }
  }
  return best.d <= CLAIM_RADIUS ? best.f : null;
}

export type Attitude = 'hostile' | 'wary' | 'neutral' | 'friendly' | 'allied';

export function attitudeOf(standing: number): Attitude {
  if (standing <= -40) return 'hostile';
  if (standing < -10) return 'wary';
  if (standing < 25) return 'neutral';
  if (standing < 60) return 'friendly';
  return 'allied';
}

export interface FactionContract {
  resourceId: ResourceId;
  target: number;
  progress: number;
  /** Credits paid when done. */
  reward: number;
}

export interface FactionState {
  standing: Record<FactionId, number>;
  contracts: Partial<Record<FactionId, FactionContract>>;
  contractsDone: Partial<Record<FactionId, number>>;
}

export function createFactionState(): FactionState {
  return {
    standing: Object.fromEntries(FACTIONS.map((f) => [f.id, 0])) as Record<FactionId, number>,
    contracts: {},
    contractsDone: {},
  };
}

function clampStanding(n: number): number {
  return Math.round(Math.max(-100, Math.min(100, n)) * 100) / 100;
}

/** Moves standing with the faction whose space you're in. Unclaimed space changes nothing. */
export function applyStanding(state: FactionState, where: FactionId | null, event: StandingEvent, times = 1): FactionState {
  if (!where) return state;
  const delta = (factionById(where).reactions[event] ?? 0) * times;
  if (!delta) return state;
  return { ...state, standing: { ...state.standing, [where]: clampStanding(state.standing[where] + delta) } };
}

export interface TradeTerms {
  refused: boolean;
  sellMult: number;
  buyMult: number;
}

/** Trade terms at a terminal in a faction's space, by attitude and by what it wants or offers. */
export function tradeTerms(where: FactionId | null, standing: number, id: ResourceId): TradeTerms {
  if (!where) return { refused: false, sellMult: 1, buyMult: 1 };
  const f = factionById(where);
  const att = attitudeOf(standing);
  if (att === 'hostile') return { refused: true, sellMult: 0, buyMult: 0 };
  let sellMult = att === 'allied' ? 1.1 : att === 'friendly' ? 1.05 : att === 'wary' ? 0.92 : 1;
  let buyMult = att === 'allied' ? 0.9 : att === 'friendly' ? 0.95 : att === 'wary' ? 1.08 : 1;
  if (f.wants.includes(id)) sellMult *= 1.25;
  if (f.offers === id) buyMult *= 0.85;
  return { refused: false, sellMult: Math.round(sellMult * 1000) / 1000, buyMult: Math.round(buyMult * 1000) / 1000 };
}

/** The next delivery contract a faction offers, from how many you've finished for it. */
export function nextContract(id: FactionId, done: number): FactionContract {
  const f = factionById(id);
  const resourceId = f.wants[done % 2];
  const value = RESOURCES.find((r) => r.id === resourceId)?.value ?? 10;
  const target = Math.min(120, 20 + done * 10);
  return { resourceId, target, progress: 0, reward: Math.round(target * value * 0.6) };
}

/** Contracts are offered to anyone who isn't hostile. */
export function contractFor(state: FactionState, id: FactionId): FactionContract | null {
  if (attitudeOf(state.standing[id]) === 'hostile') return null;
  return state.contracts[id] ?? nextContract(id, state.contractsDone[id] ?? 0);
}

/**
 * Counts units sold in a faction's space toward its contract. A finished
 * contract pays its reward, adds 10 standing and makes way for the next one.
 */
export function progressContract(
  state: FactionState,
  where: FactionId | null,
  id: ResourceId,
  units: number
): { state: FactionState; completed: FactionContract | null } {
  if (!where || units <= 0) return { state, completed: null };
  const c = contractFor(state, where);
  if (!c || c.resourceId !== id) return { state, completed: null };
  const progress = Math.min(c.target, c.progress + Math.floor(units));
  if (progress < c.target) {
    return { state: { ...state, contracts: { ...state.contracts, [where]: { ...c, progress } } }, completed: null };
  }
  const done = (state.contractsDone[where] ?? 0) + 1;
  const contracts = { ...state.contracts };
  delete contracts[where];
  return {
    state: {
      ...state,
      contracts,
      contractsDone: { ...state.contractsDone, [where]: done },
      standing: { ...state.standing, [where]: clampStanding(state.standing[where] + 10) },
    },
    completed: { ...c, progress },
  };
}

export function sanitizeFactionState(raw: unknown): FactionState {
  const out = createFactionState();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<Record<keyof FactionState, unknown>>;
  const ids = new Set<string>(RESOURCES.map((x) => x.id));
  if (r.standing && typeof r.standing === 'object') {
    for (const [k, v] of Object.entries(r.standing as Record<string, unknown>)) {
      if (isFactionId(k) && typeof v === 'number' && Number.isFinite(v)) out.standing[k] = clampStanding(v);
    }
  }
  if (r.contractsDone && typeof r.contractsDone === 'object') {
    for (const [k, v] of Object.entries(r.contractsDone as Record<string, unknown>)) {
      if (isFactionId(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) out.contractsDone[k] = Math.floor(Math.min(v, 1000));
    }
  }
  if (r.contracts && typeof r.contracts === 'object') {
    for (const [k, v] of Object.entries(r.contracts as Record<string, unknown>)) {
      const c = v as Partial<FactionContract> | null;
      if (!isFactionId(k) || !c || typeof c.resourceId !== 'string' || !ids.has(c.resourceId)) continue;
      const target = Number(c.target), progress = Number(c.progress), reward = Number(c.reward);
      if (![target, progress, reward].every(Number.isFinite)) continue;
      out.contracts[k] = {
        resourceId: c.resourceId as ResourceId,
        target: Math.max(1, Math.floor(target)),
        progress: Math.max(0, Math.min(Math.floor(target), Math.floor(progress))),
        reward: Math.max(0, Math.floor(reward)),
      };
    }
  }
  return out;
}

/** A line an envoy says when the AI is off, by faction and attitude. */
export function envoyFallback(id: FactionId, standing: number): { greeting: string; request: string; tip: string } {
  const f = factionById(id);
  const att = attitudeOf(standing);
  const wantName = (r: ResourceId) => RESOURCES.find((x) => x.id === r)?.name ?? r;
  const greet: Record<Attitude, string> = {
    hostile: `The ${f.name} will not trade with you. Leave our space.`,
    wary: `The ${f.name} are watching you, traveller. Tread carefully here.`,
    neutral: `The ${f.name} acknowledge your ship. State your business.`,
    friendly: `The ${f.name} welcome you back, friend of our worlds.`,
    allied: `Ally of the ${f.name}, our ports and records are open to you.`,
  };
  return {
    greeting: greet[att],
    request: `We are always short of ${wantName(f.wants[0])} and ${wantName(f.wants[1])}. Sell them at our terminals and we will remember it.`,
    tip:
      f.reactions.kill && f.reactions.kill < 0
        ? 'Spare the creatures of our worlds, or tame them. We notice.'
        : f.reactions.scan && f.reactions.scan > 0
        ? 'Study our worlds with care. Knowledge is the truest gift.'
        : 'Bring cargo and keep your word. That is all we ask.',
  };
}
