// Client side of the shared galaxy (roadmap item 23): the token lives in this browser only,
// never in the save file, so an exported save can't be used to sign in as you.
import type { GalacticBaseRecord } from './galacticMap';
import { RESOURCES, type ResourceBag, type ResourceId } from './types';

export type HubItem = { kind: 'resource'; id: ResourceId; amount: number } | { kind: 'credits'; amount: number };

export interface HubOfferView {
  id: string;
  callsign: string;
  give: HubItem;
  want: HubItem;
  note: string;
  expiresAt: number;
  mine: boolean;
}

export interface HubMapBase {
  systemX: number;
  systemY: number;
  systemName: string;
  planetName: string;
  name: string;
  structureCount: number;
  hasWarpGate: boolean;
  hasColonyNexus: boolean;
  callsign: string;
  distance: number;
}

export interface HubDelivery {
  id: string;
  item: HubItem;
  reason: string;
  createdAt: number;
}

export interface HubIdentity {
  token: string;
  callsign: string;
}

const KEY = 'aim-cosmos-hub';

export function loadIdentity(): HubIdentity | null {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<HubIdentity>;
    return typeof v.token === 'string' && typeof v.callsign === 'string' ? { token: v.token, callsign: v.callsign } : null;
  } catch {
    return null;
  }
}

export function saveIdentity(id: HubIdentity | null) {
  try {
    if (id) globalThis.localStorage?.setItem(KEY, JSON.stringify(id));
    else globalThis.localStorage?.removeItem(KEY);
  } catch {
    /* storage may be unavailable */
  }
}

/** The plain-words name of an item, for the trade board. */
export function itemLabel(i: HubItem): string {
  if (i.kind === 'credits') return `${i.amount} credits`;
  const meta = RESOURCES.find((r) => r.id === i.id);
  return `${i.amount} ${meta?.name ?? i.id}`;
}

/** Whether you hold enough to pay for an item. */
export function canPay(i: HubItem, resources: ResourceBag, credits: number): boolean {
  return i.kind === 'credits' ? credits >= i.amount : (resources[i.id] ?? 0) >= i.amount;
}

/** Adds (sign 1) or removes (sign -1) an item. Resources ignore cargo space when added, like a delivery to the hold. */
export function applyItem(i: HubItem, sign: 1 | -1, resources: ResourceBag, credits: number): { resources: ResourceBag; credits: number } {
  if (i.kind === 'credits') return { resources, credits: Math.max(0, credits + sign * i.amount) };
  return { resources: { ...resources, [i.id]: Math.max(0, (resources[i.id] ?? 0) + sign * i.amount) }, credits };
}

/** What a player shares about their bases: where they are and what they are, nothing else. */
export function shareableBases(bases: GalacticBaseRecord[]) {
  return bases.slice(0, 40).map((b) => ({
    systemX: b.systemX, systemY: b.systemY, systemName: b.systemName, planetName: b.planetName, name: b.name,
    structureCount: b.structureCount, hasWarpGate: b.hasWarpGate, hasColonyNexus: b.hasColonyNexus,
  }));
}

type Json = Record<string, unknown>;

async function call<T>(method: string, url: string, token: string | null, body?: Json): Promise<T> {
  const resp = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await resp.json().catch(() => ({}))) as Json;
  if (!resp.ok) throw new Error(typeof data.error === 'string' ? data.error : `The shared galaxy did not answer (${resp.status}).`);
  return data as T;
}

export const hubApi = {
  register: () => call<HubIdentity>('POST', '/api/hub/register', null),
  shareBases: (t: string, bases: ReturnType<typeof shareableBases>) => call<{ count: number }>('PUT', '/api/hub/bases', t, { bases }),
  map: (t: string, x: number, y: number, r = 300) => call<{ bases: HubMapBase[] }>('GET', `/api/hub/map?x=${x}&y=${y}&r=${r}`, t),
  board: (t: string) => call<{ offers: HubOfferView[] }>('GET', '/api/hub/board', t),
  post: (t: string, give: HubItem, want: HubItem, note: string) => call<{ offer: { id: string } }>('POST', '/api/hub/offers', t, { give, want, note }),
  accept: (t: string, id: string) => call<{ receive: HubItem; pay: HubItem }>('POST', `/api/hub/offers/${encodeURIComponent(id)}/accept`, t),
  cancel: (t: string, id: string) => call<{ ok: true }>('POST', `/api/hub/offers/${encodeURIComponent(id)}/cancel`, t),
  leave: (t: string) => call<{ ok: true }>('DELETE', '/api/hub/me', t),
  deliveries: (t: string) => call<{ deliveries: HubDelivery[] }>('POST', '/api/hub/deliveries/take', t),
};
