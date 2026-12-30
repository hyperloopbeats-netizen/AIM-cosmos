/**
 * Living crew (roadmap item 21, A5).
 *
 * VECTRA, FLORA and the lead of each daemon squad remember what happens on the
 * voyage, trade remarks with each other, and keep a trust score in the
 * commander from 0 to 100. Each crew member cares about different things:
 * VECTRA about charting and fuel, FLORA about life on the worlds you visit,
 * each squad lead about its own daemons. Loyal crew work better, wary crew
 * work worse.
 */
import type { DaemonSquad } from './types';

export type CrewId =
  | 'vectra'
  | 'flora'
  | 'lead_extraction'
  | 'lead_navigation'
  | 'lead_ecology'
  | 'lead_shiphome'
  | 'lead_matrix'
  | 'lead_integrity'
  | 'lead_aegis';

export type CrewEventKind =
  | 'new_system'
  | 'landing'
  | 'scan'
  | 'tame'
  | 'hunt'
  | 'trade'
  | 'craft'
  | 'build'
  | 'low_fuel'
  | 'hull_damage'
  | 'near_death'
  | 'colony_growth'
  | 'colony_loss'
  | 'daemon_level'
  | 'no_power'
  | 'posted';

export interface CrewEvent {
  kind: CrewEventKind;
  /** Short plain-words detail, such as a planet or system name. */
  detail: string;
  /** For daemon events: whose squad it was. */
  squad?: DaemonSquad;
}

export interface CrewMemory {
  t: number;
  kind: CrewEventKind;
  text: string;
}

export interface CrewMember {
  trust: number;
  memories: CrewMemory[];
}

export interface BanterLine {
  t: number;
  speaker: CrewId;
  text: string;
}

export interface CrewState {
  members: Partial<Record<CrewId, CrewMember>>;
  banter: BanterLine[];
  lastBanterAt: number;
}

export interface CrewSpec {
  id: CrewId;
  name: string;
  role: string;
  squad?: DaemonSquad;
  /** Trust change per event. Squad events only count for that squad's lead. */
  weights: Partial<Record<CrewEventKind, number>>;
  /** What loyal or wary trust does, in plain words. */
  perk: { loyal: string; wary: string };
}

const SQUAD_EVENTS: Partial<Record<CrewEventKind, number>> = { daemon_level: 3, posted: 2, no_power: -2 };

export const CREW: CrewSpec[] = [
  {
    id: 'vectra', name: 'VECTRA', role: 'Astrogation',
    weights: { new_system: 3, landing: 1, trade: 1, low_fuel: -4, hull_damage: -1 },
    perk: { loyal: '8% less flight fuel', wary: '5% more flight fuel' },
  },
  {
    id: 'flora', name: 'FLORA', role: 'Xenobiology',
    weights: { scan: 2, tame: 3, landing: 1, hunt: -1, near_death: -2, colony_growth: 1 },
    perk: { loyal: '25% more scan XP', wary: '10% less scan XP' },
  },
  { id: 'lead_extraction', name: 'Ore Harvester', role: 'Extraction lead', squad: 'Extraction', weights: { ...SQUAD_EVENTS, trade: 1, craft: 1 }, perk: { loyal: 'Extraction daemons 10% faster', wary: 'Extraction daemons 10% slower' } },
  { id: 'lead_navigation', name: 'Ephemeris Solver', role: 'Navigation lead', squad: 'Navigation', weights: { ...SQUAD_EVENTS, new_system: 1, low_fuel: -2 }, perk: { loyal: 'Navigation daemons 10% faster', wary: 'Navigation daemons 10% slower' } },
  { id: 'lead_ecology', name: 'Tectonic Surveyor', role: 'Ecology lead', squad: 'Ecology', weights: { ...SQUAD_EVENTS, scan: 1, tame: 1 }, perk: { loyal: 'Ecology daemons 10% faster', wary: 'Ecology daemons 10% slower' } },
  { id: 'lead_shiphome', name: 'Thermal Regulator', role: 'Ship Home lead', squad: 'Ship Home', weights: { ...SQUAD_EVENTS, build: 1, hull_damage: -2, near_death: -3 }, perk: { loyal: 'Ship Home daemons 10% faster', wary: 'Ship Home daemons 10% slower' } },
  { id: 'lead_matrix', name: 'Recipe Indexer', role: 'Matrix lead', squad: 'Matrix', weights: { ...SQUAD_EVENTS, craft: 1, scan: 1 }, perk: { loyal: 'Matrix daemons 10% faster', wary: 'Matrix daemons 10% slower' } },
  { id: 'lead_integrity', name: 'Wasm Watchdog', role: 'Integrity lead', squad: 'Integrity', weights: { ...SQUAD_EVENTS, build: 1, colony_loss: -1 }, perk: { loyal: 'Integrity daemons 10% faster', wary: 'Integrity daemons 10% slower' } },
  { id: 'lead_aegis', name: 'VITAL-31 MedSync', role: 'Aegis lead', squad: 'Aegis', weights: { ...SQUAD_EVENTS, hunt: 1, near_death: -3, colony_growth: 1 }, perk: { loyal: 'Aegis daemons 10% faster', wary: 'Aegis daemons 10% slower' } },
];

export const crewSpec = (id: CrewId) => CREW.find((c) => c.id === id)!;

export const START_TRUST = 50;
const MAX_MEMORIES = 12;
const MAX_BANTER = 30;
/** Play time between two crew exchanges. */
export const BANTER_GAP_MS = 4 * 60_000;
/** The same kind of event counts again for a crew member only after this long. */
const COOLDOWN_MS: Partial<Record<CrewEventKind, number>> = { no_power: 10 * 60_000, trade: 2 * 60_000, hunt: 2 * 60_000, craft: 2 * 60_000, build: 90_000 };
const DEFAULT_COOLDOWN_MS = 60_000;

export const createCrew = (): CrewState => ({ members: {}, banter: [], lastBanterAt: 0 });

export const memberOf = (state: CrewState, id: CrewId): CrewMember => state.members[id] ?? { trust: START_TRUST, memories: [] };

export type TrustLevel = 'wary' | 'steady' | 'loyal';
export const trustLevel = (trust: number): TrustLevel => (trust >= 70 ? 'loyal' : trust < 30 ? 'wary' : 'steady');

const MEMORY_TEXT: Record<CrewEventKind, (d: string) => string> = {
  new_system: (d) => `charted ${d}`,
  landing: (d) => `landed on ${d}`,
  scan: (d) => `scanned the flora on ${d}`,
  tame: (d) => `tamed a creature on ${d}`,
  hunt: (d) => `hunted on ${d}`,
  trade: (d) => `traded at ${d}`,
  craft: (d) => `crafted ${d}`,
  build: (d) => `built a ${d}`,
  low_fuel: (d) => `ran the tanks low near ${d}`,
  hull_damage: (d) => `took heavy hull damage near ${d}`,
  near_death: (d) => `nearly lost the commander on ${d}`,
  colony_growth: (d) => `watched ${d} grow`,
  colony_loss: (d) => `saw colonists leave ${d}`,
  daemon_level: (d) => `saw ${d} level up`,
  no_power: (d) => `waited for power (${d})`,
  posted: (d) => `posted ${d}`,
};

function weightFor(spec: CrewSpec, ev: CrewEvent): number {
  const w = spec.weights[ev.kind] ?? 0;
  if (ev.kind in SQUAD_EVENTS) return ev.squad && ev.squad === spec.squad ? w : 0;
  return w;
}

export interface TrustChange {
  id: CrewId;
  from: TrustLevel;
  to: TrustLevel;
}

/** Records an event with every crew member who cares about it, moving their trust. */
export function recordCrewEvent(state: CrewState, ev: CrewEvent, now: number): { state: CrewState; changes: TrustChange[] } {
  const detail = ev.detail.slice(0, 60) || 'somewhere';
  let members = state.members;
  const changes: TrustChange[] = [];
  for (const spec of CREW) {
    const w = weightFor(spec, ev);
    if (!w) continue;
    const m = memberOf(state, spec.id);
    const last = m.memories.find((x) => x.kind === ev.kind);
    if (last && now - last.t < (COOLDOWN_MS[ev.kind] ?? DEFAULT_COOLDOWN_MS)) continue;
    const trust = Math.max(0, Math.min(100, m.trust + w));
    const memories = [{ t: now, kind: ev.kind, text: MEMORY_TEXT[ev.kind](detail) }, ...m.memories].slice(0, MAX_MEMORIES);
    if (trustLevel(trust) !== trustLevel(m.trust)) changes.push({ id: spec.id, from: trustLevel(m.trust), to: trustLevel(trust) });
    members = { ...members, [spec.id]: { trust, memories } };
  }
  return { state: members === state.members ? state : { ...state, members }, changes };
}

export interface CrewPerks {
  flightFuelMult: number;
  scanXpMult: number;
  squadSpeed: Partial<Record<DaemonSquad, number>>;
}

export function crewPerks(state: CrewState): CrewPerks {
  const lv = (id: CrewId) => trustLevel(memberOf(state, id).trust);
  const squadSpeed: Partial<Record<DaemonSquad, number>> = {};
  for (const spec of CREW) {
    if (!spec.squad) continue;
    const l = lv(spec.id);
    if (l !== 'steady') squadSpeed[spec.squad] = l === 'loyal' ? 1.1 : 0.9;
  }
  return {
    flightFuelMult: lv('vectra') === 'loyal' ? 0.92 : lv('vectra') === 'wary' ? 1.05 : 1,
    scanXpMult: lv('flora') === 'loyal' ? 1.25 : lv('flora') === 'wary' ? 0.9 : 1,
    squadSpeed,
  };
}

/** One line for the AI crew prompts: trust and what they remember most recently. */
export function crewMemoryLine(state: CrewState, id: CrewId): string {
  const m = memberOf(state, id);
  const recent = m.memories.slice(0, 3).map((x) => x.text);
  return `Trust in the commander ${Math.round(m.trust)}/100 (${trustLevel(m.trust)}).${recent.length ? ` Recently: ${recent.join('; ')}.` : ''}`;
}

// ---------- banter ----------

const OPENERS: Record<CrewEventKind, string[]> = {
  new_system: ['Still thinking about when we {m}. Clean star charts there.', 'I keep replaying the jump when we {m}.', 'Since we {m}, my maps feel less empty.'],
  landing: ['The day we {m}, the air smelled like ozone. Or the sensors did.', 'I logged every metre of the descent when we {m}.'],
  scan: ['When we {m}, I found three new leaf structures.', 'I have not stopped thinking about the time we {m}.'],
  tame: ['We {m}. It followed us for an hour afterwards.', 'Remember when we {m}? Patience works.'],
  hunt: ['We {m}. I logged it, but I did not enjoy it.', 'Since we {m}, the local fauna keep their distance.'],
  trade: ['When we {m}, the margins were good.', 'We {m}. The cargo bay is grateful.'],
  craft: ['We {m}. Neat work.', 'I indexed the recipe after we {m}.'],
  build: ['We {m}. One more wall between us and the dark.', 'Since we {m}, base power has been steady.'],
  low_fuel: ['We {m}. Let us not do that again.', 'I still have the readout from when we {m}.'],
  hull_damage: ['We {m}. I patched what I could.', 'The hull still remembers when we {m}.'],
  near_death: ['We {m}. My readings went flat for a moment.', 'I have not forgotten that we {m}.'],
  colony_growth: ['We {m}. Children were laughing on the comms.', 'Since we {m}, I count lights at night.'],
  colony_loss: ['We {m}. That one stays with me.', 'I keep checking the manifest since we {m}.'],
  daemon_level: ['We {m}. The squad is proud.', 'Since we {m}, the cycles run sharper.'],
  no_power: ['We {m}. A daemon without power is just a thought.', 'I logged every second we {m}.'],
  posted: ['We {m}. The work out there is good for them.', 'Since we {m}, the reports have been steady.'],
};

const REPLIES: Record<TrustLevel, string[]> = {
  loyal: ['The commander knows what they are doing.', 'Agreed. I would follow this course again.', 'We are in good hands.'],
  steady: ['Noted. Let us see where the next jump takes us.', 'Fair. Keep your sensors open.', 'Hm. Maybe.'],
  wary: ['If we live long enough to remember it.', 'I would feel better with a steadier hand at the helm.', 'Let us hope the next call is better.'],
};

const hash = (n: number) => {
  let x = Math.floor(n) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
};

export const banterDue = (state: CrewState, now: number) => now - state.lastBanterAt >= BANTER_GAP_MS;

/**
 * Two crew members talk about something one of them remembers. Returns the same state
 * when nobody remembers anything yet.
 */
export function addBanter(state: CrewState, now: number): CrewState {
  const withMemory = CREW.filter((c) => memberOf(state, c.id).memories.length > 0);
  if (withMemory.length === 0) return { ...state, lastBanterAt: now };
  const h = hash(now / 1000);
  const a = withMemory[h % withMemory.length];
  const others = CREW.filter((c) => c.id !== a.id);
  const b = others[(h >>> 8) % others.length];
  const mem = memberOf(state, a.id).memories[0];
  const openers = OPENERS[mem.kind];
  const opener = openers[(h >>> 4) % openers.length].replace('{m}', mem.text);
  const replies = REPLIES[trustLevel(memberOf(state, b.id).trust)];
  const reply = replies[(h >>> 12) % replies.length];
  const banter = [...state.banter, { t: now, speaker: a.id, text: opener }, { t: now, speaker: b.id, text: reply }].slice(-MAX_BANTER);
  return { ...state, banter, lastBanterAt: now };
}

const IDS = new Set<string>(CREW.map((c) => c.id));
const KINDS = new Set<string>(Object.keys(MEMORY_TEXT));

export function sanitizeCrew(raw: unknown): CrewState {
  const out = createCrew();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<CrewState>;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 200) : '');
  if (r.members && typeof r.members === 'object') {
    for (const [id, v] of Object.entries(r.members)) {
      const m = v as Partial<CrewMember> | null;
      if (!IDS.has(id) || !m || !num(m.trust)) continue;
      const memories = Array.isArray(m.memories)
        ? m.memories
            .filter((x) => x && num(x.t) && KINDS.has(x.kind as string) && typeof x.text === 'string')
            .slice(0, MAX_MEMORIES)
            .map((x) => ({ t: x.t, kind: x.kind, text: text(x.text) }))
        : [];
      out.members[id as CrewId] = { trust: Math.max(0, Math.min(100, m.trust as number)), memories };
    }
  }
  if (Array.isArray(r.banter)) {
    out.banter = r.banter
      .filter((x) => x && num(x.t) && IDS.has(x.speaker as string) && typeof x.text === 'string')
      .slice(-MAX_BANTER)
      .map((x) => ({ t: x.t, speaker: x.speaker, text: text(x.text) }));
  }
  if (num(r.lastBanterAt)) out.lastBanterAt = r.lastBanterAt as number;
  return out;
}
