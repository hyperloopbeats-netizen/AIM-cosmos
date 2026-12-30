import type { AtmosphereConfig, BiomeType } from './types';
import type { CreatureSpec } from './combat';

// Planetary Sound Propagation & Creature Acoustic Reactivity Engine.
// Each planet amplifies or dampens footsteps, mining, thrusters, and weapon fire
// differently based on atmospheric pressure, density, wind speed, and biome resonance.

export interface PlanetAcousticProfile {
  multiplier: number; // 0.45 .. 2.15
  label: string;
  ambientDb: number; // 12 .. 42
  propagationRange: number; // max meters loud gunfire carries
  windMaskingDb: number; // high wind masks quiet footsteps
  summary: string;
}

export type CreatureSoundReaction = 'calm' | 'curious' | 'flee_to_nest' | 'defend_habitat';

export function computePlanetAcousticProfile(
  atmo: AtmosphereConfig,
  biome: BiomeType
): PlanetAcousticProfile {
  const pressureFactor = 0.52 + Math.min(1.8, atmo.pressureAtm * 0.48);
  const densityFactor = 0.78 + atmo.density * 0.55;
  const biomeMod =
    biome === 'fungal'
      ? 1.18
      : biome === 'crystalline'
      ? 1.24
      : biome === 'cavern' as BiomeType
      ? 1.32
      : biome === 'volcanic'
      ? 1.12
      : biome === 'obsidian'
      ? 0.88
      : biome === 'cryo'
      ? 1.08
      : 1.0;

  const multiplier = Number(Math.max(0.45, Math.min(2.15, pressureFactor * densityFactor * biomeMod)).toFixed(2));
  const ambientDb = Math.round(12 + atmo.windSpeed * 26 + atmo.density * 6);
  const windMaskingDb = Math.round(atmo.windSpeed * 18);
  const propagationRange = Math.round(45 + multiplier * 75);

  const label =
    multiplier >= 1.65
      ? 'Resonant Dense Air'
      : multiplier >= 1.25
      ? 'Echo-Rich Air'
      : multiplier >= 0.85
      ? 'Standard Acoustics'
      : 'Muffled Thin Air';

  const summary =
    multiplier >= 1.65
      ? 'Sound travels far; stay slow & quiet near nests or predators.'
      : multiplier >= 1.25
      ? 'Caverns & ridges carry footsteps clearly across living zones.'
      : multiplier >= 0.85
      ? 'Balanced sound propagation across terrain.'
      : 'Thin atmosphere dampens gunfire & footsteps for easier stealth.';

  return { multiplier, label, ambientDb, propagationRange, windMaskingDb, summary };
}

export interface PlayerNoiseInput {
  moving: boolean;
  sprinting: boolean;
  flying: boolean;
  mining: boolean;
  firing: boolean;
  building: boolean;
}

export function computePlayerNoiseDb(
  input: PlayerNoiseInput,
  profile: PlanetAcousticProfile
): number {
  let raw = 8;
  if (input.moving) raw = Math.max(raw, 34);
  if (input.sprinting) raw = Math.max(raw, 58);
  if (input.building) raw = Math.max(raw, 52);
  if (input.flying) raw = Math.max(raw, 68);
  if (input.mining) raw = Math.max(raw, 76);
  if (input.firing) raw = Math.max(raw, 96);

  const effective = Math.max(
    profile.ambientDb * 0.45,
    raw * (0.65 + profile.multiplier * 0.45) - profile.windMaskingDb * 0.35
  );
  return Math.round(Math.max(0, Math.min(100, effective)));
}

export function evaluateCreatureSoundReaction(
  spec: CreatureSpec,
  noiseDb: number,
  distMeters: number,
  profile: PlanetAcousticProfile
): {
  reaction: CreatureSoundReaction;
  hearingRadius: number;
  speedMult: number;
  perceivedDb: number;
} {
  // Larger creatures hear lower frequencies farther; apex/hostile predators react aggressively.
  const tierHearing = spec.tier === 'large' ? 1.25 : spec.tier === 'medium' ? 1.0 : 0.85;
  const hearingRadius = Math.round(profile.propagationRange * tierHearing * (0.55 + spec.aggressionLevel * 0.05));
  const atten = Math.max(0, 1 - distMeters / Math.max(10, hearingRadius));
  const perceivedDb = noiseDb * atten;

  if (perceivedDb < 18) {
    return { reaction: 'calm', hearingRadius, speedMult: 1.0, perceivedDb: Math.round(perceivedDb) };
  }
  if (perceivedDb < 38) {
    return { reaction: 'curious', hearingRadius, speedMult: 0.72, perceivedDb: Math.round(perceivedDb) };
  }
  if (spec.aggression === 'passive' || spec.aggression === 'defensive') {
    return { reaction: 'flee_to_nest', hearingRadius, speedMult: 1.65, perceivedDb: Math.round(perceivedDb) };
  }
  return { reaction: 'defend_habitat', hearingRadius, speedMult: 1.38, perceivedDb: Math.round(perceivedDb) };
}
