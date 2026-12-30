/**
 * Faction envoy agent (roadmap item 15, A3). Context checking, answer checking,
 * cache key and written fallback for the /api/agents/envoy route.
 */
import { FACTIONS, attitudeOf, envoyFallback as writtenEnvoy, factionById, isFactionId, type FactionId } from '../game/factions.ts';
import { cleanText, clampNum, INJECTION_GUARD } from './aiGateway.ts';

export interface EnvoyContext {
  factionId: FactionId;
  standing: number;
  systemName: string;
  /** What the player has done lately, in a few plain words from the game. */
  recent: string;
}

export interface EnvoyAnswer {
  greeting: string;
  request: string;
  tip: string;
}

export function sanitizeEnvoyContext(raw: unknown): EnvoyContext {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    factionId: isFactionId(r.factionId) ? r.factionId : FACTIONS[0].id,
    standing: Math.round(clampNum(r.standing, -100, 100, 0)),
    systemName: cleanText(r.systemName, 60) || 'unknown space',
    recent: cleanText(r.recent, 160),
  };
}

export function validateEnvoy(raw: unknown): EnvoyAnswer | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const greeting = cleanText(r.greeting, 220);
  const request = cleanText(r.request, 220);
  const tip = cleanText(r.tip, 220);
  if (!greeting || !request || !tip) return null;
  return { greeting, request, tip };
}

export function envoyFallback(ctx: EnvoyContext): EnvoyAnswer {
  return writtenEnvoy(ctx.factionId, ctx.standing);
}

/** Same faction, attitude and question give the same cached answer. */
export function envoyCacheKey(ctx: EnvoyContext, prompt: string): string {
  return `envoy:${ctx.factionId}:${attitudeOf(ctx.standing)}:${prompt.toLowerCase().slice(0, 120)}`;
}

export function envoySystemPrompt(ctx: EnvoyContext): string {
  const f = factionById(ctx.factionId);
  return (
    `You are an envoy of the ${f.name}, a ${f.kind} in the space game AIM Cosmos. ${f.blurb} ` +
    `Your attitude to the player is ${attitudeOf(ctx.standing)} (standing ${ctx.standing} of 100). ` +
    `You want ${f.wants.join(' and ')}. Speak in character, in one or two short sentences per field. ` +
    'Return JSON with greeting, request (what your people want from the player) and tip (one practical hint). ' +
    'Never promise items, credits or standing; the game decides those. ' +
    INJECTION_GUARD
  );
}

export const ENVOY_RESPONSE_FORMAT = {
  type: 'text',
  mime_type: 'application/json',
  schema: {
    type: 'object',
    properties: {
      greeting: { type: 'string' },
      request: { type: 'string' },
      tip: { type: 'string' },
    },
    required: ['greeting', 'request', 'tip'],
  },
} as const;
