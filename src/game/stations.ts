/**
 * Space stations (extra item E1).
 *
 * Many systems have a station in orbit. Docking costs a little fuel and is
 * refused by a faction that is hostile to you. A docked ship can buy fuel and
 * hull repairs, and take station missions: carry cargo to another station,
 * destroy pirates, survey new worlds, or bring in supplies. The board changes
 * every 20 minutes.
 */
import { getStarSystem, hashCoords } from './universe';
import { attitudeOf, factionById, territoryOf, type FactionId } from './factions';
import { RESOURCES, type ResourceId } from './types';

export interface Station {
  key: string;
  systemX: number;
  systemY: number;
  name: string;
  faction: FactionId | null;
  /** Credits per unit of fuel. */
  fuelPrice: number;
  /** Credits per point of hull. */
  repairPrice: number;
}

export const DOCK_FUEL = 1;
export const BOARD_EPOCH_MS = 20 * 60_000;
export const MAX_ACTIVE = 3;

const r01 = (x: number, y: number, salt: number) => (hashCoords(x, y, salt) % 10_000) / 10_000;
const SUFFIX = ['Waystation', 'Dock', 'Ring', 'Exchange', 'Spindle', 'Harbour', 'Anchorage'];

export function stationAt(systemX: number, systemY: number): Station | null {
  const x = Math.trunc(systemX);
  const y = Math.trunc(systemY);
  const home = x === 0 && y === 0;
  if (!home && r01(x, y, 0x57a7) >= 0.55) return null;
  const sys = getStarSystem(x, y);
  const far = Math.log2(1 + Math.hypot(x, y) / 25);
  return {
    key: `${x}:${y}`,
    systemX: x,
    systemY: y,
    name: `${sys.name} ${SUFFIX[hashCoords(x, y, 0x57a8) % SUFFIX.length]}`,
    faction: territoryOf(x, y),
    fuelPrice: Math.round((2 + r01(x, y, 0x57a9) * 1.5 + far * 0.6) * 10) / 10,
    repairPrice: Math.round((3 + r01(x, y, 0x57aa) * 2 + far * 0.8) * 10) / 10,
  };
}

/** Whether a station's owners will let you dock, and why not. */
export function dockRefusal(st: Station, standing: (f: FactionId) => number): string | null {
  if (!st.faction) return null;
  return attitudeOf(standing(st.faction)) === 'hostile' ? `The ${factionById(st.faction).name} refuse you docking rights.` : null;
}

export type StationMissionKind = 'courier' | 'bounty' | 'survey' | 'supply';

export interface StationMission {
  id: string;
  kind: StationMissionKind;
  /** Where it was taken. */
  fromKey: string;
  fromName: string;
  title: string;
  reward: number;
  /** Courier: the station to reach. */
  toKey?: string;
  toName?: string;
  /** Bounty and survey: how many, counted from when it was taken. */
  target?: number;
  baseline?: number;
  /** Supply: what to bring to the station it came from. */
  resourceId?: ResourceId;
  amount?: number;
}

export interface StationsState {
  active: StationMission[];
  /** Ids of board missions already taken, so they leave the board. */
  taken: string[];
  done: number;
  /** Pirate ships destroyed, for bounty missions. */
  pirates: number;
}

export const createStations = (): StationsState => ({ active: [], taken: [], done: 0, pirates: 0 });

/** Another station 15 to 50 systems away, for courier runs. */
function courierTarget(st: Station, salt: number): Station | null {
  for (let i = 0; i < 40; i++) {
    const ang = r01(st.systemX, st.systemY, salt + i * 7) * Math.PI * 2;
    const d = 15 + r01(st.systemX, st.systemY, salt + i * 7 + 1) * 35;
    const t = stationAt(Math.round(st.systemX + Math.cos(ang) * d), Math.round(st.systemY + Math.sin(ang) * d));
    if (t && t.key !== st.key) return t;
  }
  return null;
}

/** The three missions on a station's board right now. */
export function stationBoard(st: Station, now: number, state: StationsState, floraScanned: number): StationMission[] {
  const epoch = Math.floor(now / BOARD_EPOCH_MS);
  const far = Math.log2(1 + Math.hypot(st.systemX, st.systemY) / 25);
  const out: StationMission[] = [];
  const kinds: StationMissionKind[] = ['courier', 'bounty', 'survey', 'supply'];
  for (let slot = 0; slot < 3; slot++) {
    const salt = epoch * 31 + slot * 977;
    const kind = kinds[hashCoords(st.systemX, st.systemY, salt) % kinds.length];
    const id = `${st.key}:${epoch}:${slot}`;
    if (state.taken.includes(id)) continue;
    const base = { id, kind, fromKey: st.key, fromName: st.name };
    if (kind === 'courier') {
      const to = courierTarget(st, salt);
      if (!to) continue;
      const dist = Math.hypot(to.systemX - st.systemX, to.systemY - st.systemY);
      out.push({ ...base, title: `Carry sealed cargo to ${to.name}`, toKey: to.key, toName: to.name, reward: Math.round(80 + dist * 4) });
    } else if (kind === 'bounty') {
      const target = 1 + (hashCoords(st.systemX, st.systemY, salt + 3) % 2);
      out.push({ ...base, title: `Destroy ${target} pirate ship${target > 1 ? 's' : ''}`, target, baseline: state.pirates, reward: Math.round(target * (150 + far * 60)) });
    } else if (kind === 'survey') {
      const target = 2 + (hashCoords(st.systemX, st.systemY, salt + 4) % 2);
      out.push({ ...base, title: `Scan flora on ${target} worlds`, target, baseline: floraScanned, reward: Math.round(target * (60 + far * 20)) });
    } else {
      const res = RESOURCES[hashCoords(st.systemX, st.systemY, salt + 5) % 6];
      const amount = 15 + (hashCoords(st.systemX, st.systemY, salt + 6) % 4) * 10;
      out.push({ ...base, title: `Bring ${amount} ${res.name} to ${st.name}`, resourceId: res.id, amount, reward: Math.round(amount * res.value * 1.6) });
    }
  }
  return out;
}

export function acceptMission(state: StationsState, m: StationMission): StationsState {
  if (state.active.length >= MAX_ACTIVE || state.active.some((a) => a.id === m.id) || state.taken.includes(m.id)) return state;
  return { ...state, active: [...state.active, m], taken: [...state.taken, m.id].slice(-200) };
}

export function abandonMission(state: StationsState, id: string): StationsState {
  return { ...state, active: state.active.filter((a) => a.id !== id) };
}

export interface MissionProgress {
  done: boolean;
  /** Plain words, such as "1 of 2 pirates". */
  line: string;
  /** Whether you can hand it in at this station. */
  canClaimHere: boolean;
}

export function missionProgress(
  m: StationMission,
  here: Station | null,
  ctx: { pirates: number; floraScanned: number; holdOf: (id: ResourceId) => number }
): MissionProgress {
  if (m.kind === 'courier') {
    const at = here?.key === m.toKey;
    return { done: at, line: at ? 'Delivered on docking' : `Dock at ${m.toName}`, canClaimHere: at };
  }
  if (m.kind === 'supply') {
    const have = ctx.holdOf(m.resourceId!);
    const done = have >= m.amount!;
    return { done, line: `${Math.min(have, m.amount!)} of ${m.amount} in the hold`, canClaimHere: done && here?.key === m.fromKey };
  }
  const now = (m.kind === 'bounty' ? ctx.pirates : ctx.floraScanned) - (m.baseline ?? 0);
  const done = now >= m.target!;
  const unit = m.kind === 'bounty' ? 'pirates' : 'scans';
  return { done, line: `${Math.min(now, m.target!)} of ${m.target} ${unit}`, canClaimHere: done && here !== null };
}

/** Hands in a finished mission. Supply missions also say what leaves the hold. */
export function claimMission(state: StationsState, id: string): { state: StationsState; mission: StationMission | null } {
  const m = state.active.find((a) => a.id === id) ?? null;
  if (!m) return { state, mission: null };
  return { state: { ...state, active: state.active.filter((a) => a.id !== id), done: state.done + 1 }, mission: m };
}

/** What a refuel or repair costs, filling up to `want` units with the credits you have. */
export function quoteService(price: number, want: number, credits: number): { units: number; cost: number } {
  const units = Math.max(0, Math.min(Math.floor(want), Math.floor(credits / Math.max(0.1, price))));
  return { units, cost: Math.ceil(units * price) };
}

export function sanitizeStations(raw: unknown): StationsState {
  const out = createStations();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<StationsState>;
  const kinds = new Set(['courier', 'bounty', 'survey', 'supply']);
  if (Array.isArray(r.active)) {
    out.active = r.active
      .filter((m) => m && typeof m.id === 'string' && kinds.has(m.kind) && typeof m.reward === 'number' && Number.isFinite(m.reward))
      .slice(0, MAX_ACTIVE);
  }
  if (Array.isArray(r.taken)) out.taken = r.taken.filter((x) => typeof x === 'string').slice(-200);
  if (typeof r.done === 'number' && Number.isFinite(r.done)) out.done = Math.max(0, Math.floor(r.done));
  if (typeof r.pirates === 'number' && Number.isFinite(r.pirates)) out.pirates = Math.max(0, Math.floor(r.pirates));
  return out;
}
