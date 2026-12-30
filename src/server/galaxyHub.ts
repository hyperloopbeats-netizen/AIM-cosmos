/**
 * Shared galaxy, async multiplayer (roadmap item 23, E5).
 *
 * Players who choose to join get a callsign and a secret token. They can share
 * their bases so others see them on the map, post offers on a shared trade
 * board, and take each other's offers. A sell offer gives resources for
 * credits; a contract gives credits for resources. The server checks every
 * rule it can: who you are, sizes and limits, that an offer is still open
 * and is taken only once, and that you can't take your own. Goods and credits
 * move through deliveries that each player collects on their next visit.
 *
 * Saves live on the player's device, so the server cannot see what a player
 * really holds. It holds what an offer puts up (escrow) until the offer is
 * taken, cancelled or expires.
 */
import { createHash, randomBytes } from 'node:crypto';
import { RESOURCES, cleanText, type Resource } from './aiGateway.ts';

export type HubItem = { kind: 'resource'; id: Resource; amount: number } | { kind: 'credits'; amount: number };

export interface HubBase {
  systemX: number;
  systemY: number;
  systemName: string;
  planetName: string;
  name: string;
  structureCount: number;
  hasWarpGate: boolean;
  hasColonyNexus: boolean;
}

export interface HubPlayer {
  id: string;
  tokenHash: string;
  callsign: string;
  createdAt: number;
  lastSeen: number;
  bases: HubBase[];
}

export type OfferStatus = 'open' | 'taken' | 'cancelled' | 'expired';

export interface HubOffer {
  id: string;
  ownerId: string;
  give: HubItem;
  want: HubItem;
  note: string;
  createdAt: number;
  expiresAt: number;
  status: OfferStatus;
  takerId?: string;
}

export interface HubDelivery {
  id: string;
  playerId: string;
  item: HubItem;
  reason: string;
  createdAt: number;
}

export interface HubState {
  players: Record<string, HubPlayer>;
  offers: HubOffer[];
  deliveries: HubDelivery[];
}

export const HUB_LIMITS = {
  maxPlayers: 20_000,
  maxBasesPerPlayer: 40,
  maxOpenOffersPerPlayer: 5,
  maxOpenOffers: 2_000,
  maxResourceAmount: 500,
  maxCredits: 50_000,
  offerLifetimeMs: 3 * 24 * 3_600_000,
  maxDeliveriesPerPlayer: 200,
  coordLimit: 1e7,
} as const;

export const createHubState = (): HubState => ({ players: {}, offers: [], deliveries: [] });

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const newId = (prefix: string) => `${prefix}_${randomBytes(9).toString('base64url')}`;

const CALLSIGN_A = ['Amber', 'Cinder', 'Drift', 'Ember', 'Frost', 'Halcyon', 'Ion', 'Juniper', 'Kestrel', 'Lumen', 'Nova', 'Onyx', 'Quill', 'Rook', 'Sable', 'Tern', 'Vesper', 'Wren'];
const CALLSIGN_B = ['Runner', 'Wayfarer', 'Pilot', 'Drifter', 'Surveyor', 'Trader', 'Nomad', 'Voyager', 'Courier', 'Ranger'];

/** Signs a new player up. The token is returned once; the server keeps only its hash. */
export function registerPlayer(state: HubState, now: number): { state: HubState; player: HubPlayer; token: string } | { error: string } {
  if (Object.keys(state.players).length >= HUB_LIMITS.maxPlayers) return { error: 'The shared galaxy is full right now.' };
  const token = randomBytes(24).toString('base64url');
  const b = randomBytes(3);
  const callsign = `${CALLSIGN_A[b[0] % CALLSIGN_A.length]} ${CALLSIGN_B[b[1] % CALLSIGN_B.length]} ${100 + (b[2] % 900)}`;
  const player: HubPlayer = { id: newId('p'), tokenHash: hashToken(token), callsign, createdAt: now, lastSeen: now, bases: [] };
  return { state: { ...state, players: { ...state.players, [player.id]: player } }, player, token };
}

export function authPlayer(state: HubState, token: unknown): HubPlayer | null {
  if (typeof token !== 'string' || token.length < 16 || token.length > 100) return null;
  const h = hashToken(token);
  for (const p of Object.values(state.players)) if (p.tokenHash === h) return p;
  return null;
}

const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);

/** Replaces a player's shared bases with a checked copy. */
export function updateBases(state: HubState, playerId: string, raw: unknown, now: number): { state: HubState; count: number } | { error: string } {
  const p = state.players[playerId];
  if (!p) return { error: 'Unknown player.' };
  if (!Array.isArray(raw)) return { error: 'Bases must be a list.' };
  const bases: HubBase[] = [];
  for (const r of raw.slice(0, HUB_LIMITS.maxBasesPerPlayer)) {
    if (!r || typeof r !== 'object') continue;
    const b = r as Record<string, unknown>;
    const x = num(b.systemX, -HUB_LIMITS.coordLimit, HUB_LIMITS.coordLimit);
    const y = num(b.systemY, -HUB_LIMITS.coordLimit, HUB_LIMITS.coordLimit);
    if (x === null || y === null) continue;
    bases.push({
      systemX: Math.round(x),
      systemY: Math.round(y),
      systemName: cleanText(b.systemName, 40) || 'Unknown system',
      planetName: cleanText(b.planetName, 40) || 'Unknown world',
      name: cleanText(b.name, 40) || 'Outpost',
      structureCount: Math.round(num(b.structureCount, 0, 10_000) ?? 0),
      hasWarpGate: b.hasWarpGate === true,
      hasColonyNexus: b.hasColonyNexus === true,
    });
  }
  return { state: { ...state, players: { ...state.players, [playerId]: { ...p, bases, lastSeen: now } } }, count: bases.length };
}

export interface MapBase extends HubBase {
  callsign: string;
  distance: number;
}

/** Other players' bases near a point, nearest first. */
export function mapNear(state: HubState, playerId: string, x: number, y: number, radius: number, limit = 150): MapBase[] {
  const r = Math.max(1, Math.min(2_000, radius));
  const out: MapBase[] = [];
  for (const p of Object.values(state.players)) {
    if (p.id === playerId) continue;
    for (const b of p.bases) {
      const d = Math.hypot(b.systemX - x, b.systemY - y);
      if (d <= r) out.push({ ...b, callsign: p.callsign, distance: Math.round(d * 10) / 10 });
    }
  }
  return out.sort((a, b) => a.distance - b.distance).slice(0, limit);
}

function parseItem(raw: unknown): HubItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.kind === 'credits') {
    const a = num(r.amount, 0, HUB_LIMITS.maxCredits);
    return a !== null && a >= 1 ? { kind: 'credits', amount: Math.floor(a) } : null;
  }
  if (r.kind === 'resource' && typeof r.id === 'string' && (RESOURCES as readonly string[]).includes(r.id)) {
    const a = num(r.amount, 0, HUB_LIMITS.maxResourceAmount);
    return a !== null && a >= 1 ? { kind: 'resource', id: r.id as Resource, amount: Math.floor(a) } : null;
  }
  return null;
}

/** Posts an offer. One side must be credits and the other a resource. What it gives is held until it ends. */
export function postOffer(state: HubState, playerId: string, raw: unknown, now: number): { state: HubState; offer: HubOffer } | { error: string } {
  if (!state.players[playerId]) return { error: 'Unknown player.' };
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const give = parseItem(r.give);
  const want = parseItem(r.want);
  if (!give || !want) return { error: 'An offer needs one resource and an amount of credits, each 1 or more.' };
  if (give.kind === want.kind) return { error: 'Trade a resource for credits, or credits for a resource.' };
  const open = state.offers.filter((o) => o.status === 'open');
  if (open.length >= HUB_LIMITS.maxOpenOffers) return { error: 'The trade board is full right now.' };
  if (open.filter((o) => o.ownerId === playerId).length >= HUB_LIMITS.maxOpenOffersPerPlayer) {
    return { error: `You can have ${HUB_LIMITS.maxOpenOffersPerPlayer} open offers at once.` };
  }
  const offer: HubOffer = {
    id: newId('o'), ownerId: playerId, give, want, note: cleanText(r.note, 80), createdAt: now,
    expiresAt: now + HUB_LIMITS.offerLifetimeMs, status: 'open',
  };
  return { state: { ...state, offers: [...state.offers, offer] }, offer };
}

function deliver(state: HubState, playerId: string, item: HubItem, reason: string, now: number): HubState {
  const d: HubDelivery = { id: newId('d'), playerId, item, reason, createdAt: now };
  const mine = state.deliveries.filter((x) => x.playerId === playerId);
  // Keep the newest if someone never collects.
  const drop = mine.length >= HUB_LIMITS.maxDeliveriesPerPlayer ? new Set([mine[0].id]) : null;
  return { ...state, deliveries: [...(drop ? state.deliveries.filter((x) => !drop.has(x.id)) : state.deliveries), d] };
}

const describe = (i: HubItem) => (i.kind === 'credits' ? `${i.amount} credits` : `${i.amount} ${i.id}`);

/** Takes an open offer. The taker gets what it gives; the owner gets what it wants, as a delivery. */
export function acceptOffer(state: HubState, playerId: string, offerId: unknown, now: number): { state: HubState; receive: HubItem; pay: HubItem } | { error: string } {
  const taker = state.players[playerId];
  if (!taker) return { error: 'Unknown player.' };
  const idx = state.offers.findIndex((o) => o.id === offerId);
  const o = state.offers[idx];
  if (!o) return { error: 'That offer is gone.' };
  if (o.status !== 'open' || o.expiresAt <= now) return { error: 'That offer is no longer open.' };
  if (o.ownerId === playerId) return { error: 'You cannot take your own offer.' };
  const offers = state.offers.slice();
  offers[idx] = { ...o, status: 'taken', takerId: playerId };
  const next = deliver({ ...state, offers }, o.ownerId, o.want, `${taker.callsign} took your offer of ${describe(o.give)}`, now);
  return { state: next, receive: o.give, pay: o.want };
}

export function cancelOffer(state: HubState, playerId: string, offerId: unknown, now: number): { state: HubState } | { error: string } {
  const idx = state.offers.findIndex((o) => o.id === offerId);
  const o = state.offers[idx];
  if (!o || o.ownerId !== playerId) return { error: 'That offer is not yours.' };
  if (o.status !== 'open') return { error: 'That offer is no longer open.' };
  const offers = state.offers.slice();
  offers[idx] = { ...o, status: 'cancelled' };
  return { state: deliver({ ...state, offers }, playerId, o.give, `Cancelled offer returned: ${describe(o.give)}`, now) };
}

/** Ends offers past their time and returns what they held. Old closed offers are dropped. */
export function expireOffers(state: HubState, now: number): HubState {
  let next = state;
  let changed = false;
  const offers = state.offers.map((o) => {
    if (o.status === 'open' && o.expiresAt <= now) {
      changed = true;
      next = deliver(next, o.ownerId, o.give, `Expired offer returned: ${describe(o.give)}`, now);
      return { ...o, status: 'expired' as const };
    }
    return o;
  });
  const keep = offers.filter((o) => o.status === 'open' || now - o.createdAt < HUB_LIMITS.offerLifetimeMs * 2);
  if (!changed && keep.length === state.offers.length) return state;
  return { ...next, offers: keep };
}

export interface BoardOffer {
  id: string;
  callsign: string;
  give: HubItem;
  want: HubItem;
  note: string;
  expiresAt: number;
  mine: boolean;
}

export function board(state: HubState, playerId: string, now: number): BoardOffer[] {
  return state.offers
    .filter((o) => o.status === 'open' && o.expiresAt > now)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 200)
    .map((o) => ({
      id: o.id, callsign: state.players[o.ownerId]?.callsign ?? 'Unknown', give: o.give, want: o.want, note: o.note,
      expiresAt: o.expiresAt, mine: o.ownerId === playerId,
    }));
}

/** Hands a player their waiting deliveries and removes them from the server. */
export function takeDeliveries(state: HubState, playerId: string): { state: HubState; deliveries: HubDelivery[] } {
  const mine = state.deliveries.filter((d) => d.playerId === playerId);
  if (!mine.length) return { state, deliveries: [] };
  return { state: { ...state, deliveries: state.deliveries.filter((d) => d.playerId !== playerId) }, deliveries: mine };
}

/** Reads a stored hub file, dropping anything malformed. */
export function loadHubState(raw: unknown): HubState {
  const s = createHubState();
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Partial<HubState>;
  if (r.players && typeof r.players === 'object') {
    for (const [id, p] of Object.entries(r.players)) {
      if (p && typeof p.tokenHash === 'string' && typeof p.callsign === 'string' && Array.isArray(p.bases)) s.players[id] = p as HubPlayer;
    }
  }
  if (Array.isArray(r.offers)) s.offers = r.offers.filter((o) => o && typeof o.id === 'string' && s.players[o.ownerId]);
  if (Array.isArray(r.deliveries)) s.deliveries = r.deliveries.filter((d) => d && typeof d.id === 'string' && s.players[d.playerId]);
  return s;
}

/** A small per-key rate limiter: `limit` calls per `windowMs`. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private limit: number;
  private windowMs: number;
  constructor(limit: number, windowMs: number) {
    this.limit = limit;
    this.windowMs = windowMs;
  }
  allow(key: string, now: number): boolean {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.limit) {
      this.hits.set(key, list);
      return false;
    }
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > 50_000) this.hits.clear();
    return true;
  }
}

/** Removes a player who leaves: their bases, open offers and waiting deliveries go with them. */
export function removePlayer(state: HubState, playerId: string): HubState {
  if (!state.players[playerId]) return state;
  const players = { ...state.players };
  delete players[playerId];
  return {
    players,
    offers: state.offers.filter((o) => o.ownerId !== playerId),
    deliveries: state.deliveries.filter((d) => d.playerId !== playerId),
  };
}
