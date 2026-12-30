/**
 * Climate, day and night, weather and soundscapes (roadmap item 17, W5).
 *
 * Each planet turns: a day lasts a few minutes of play, and worlds close to
 * their star are tidally locked into endless day. Axial tilt gives seasons over
 * a planet's year. Nights are colder where the air is thin. Weather now comes
 * from the planet and its star: cold worlds get blizzards, fungal worlds get
 * spore blooms, hot stars and flare stars send solar flares, and each storm is
 * forecast before it hits so you can reach shelter. Each atmosphere has its own
 * ambient sound.
 */
import type { AtmosphereConfig, BiomeType, PlanetInfo, SpectralClass } from './types';
import type { WeatherKind, WeatherState } from './survival';
import { rollWeatherOfKind } from './survival';

type ClimateBody = Pick<PlanetInfo, 'seed' | 'orbitDistance' | 'biome' | 'tempC'> &
  Partial<Pick<PlanetInfo, 'axialTiltDeg' | 'radiationLevel' | 'worldType'>>;

function unit(seed: number, salt: number): number {
  let h = (seed ^ (salt * 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Worlds this close to their star keep one face to it. */
export const TIDAL_LOCK_ORBIT = 16;

export function isTidallyLocked(p: ClimateBody): boolean {
  return p.orbitDistance < TIDAL_LOCK_ORBIT && p.worldType !== 'gas_giant';
}

/** Seconds of play for one full day, 6 to 20 minutes. */
export function dayLengthSec(p: ClimateBody): number {
  return Math.round(360 + unit(p.seed, 11) * 840);
}

/** Days in one year, longer for wider orbits. */
export function daysPerYear(p: ClimateBody): number {
  return Math.round(8 + p.orbitDistance / 4);
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export interface ClimateNow {
  /** 0 at midnight, 0.5 at noon. */
  timeOfDay: number;
  /** Sun height above the horizon in degrees, at the landing site. */
  sunElevationDeg: number;
  /** 0 in full night, 1 in full day, with dusk and dawn in between. */
  daylight: number;
  isNight: boolean;
  season: Season;
  /** Change to air temperature from day and season, in degrees C. */
  tempOffsetC: number;
  locked: boolean;
}

const DEG = Math.PI / 180;

/**
 * Where a planet's day and year stand after `elapsedSec` of play, for a site at
 * latitude `latDeg` (the default landing pad sits at 70 degrees north).
 */
export function climateAt(p: ClimateBody, atmo: Pick<AtmosphereConfig, 'density'>, elapsedSec: number, latDeg = 70): ClimateNow {
  const tilt = Math.max(0, Math.min(60, p.axialTiltDeg ?? 18));
  const yearSec = dayLengthSec(p) * daysPerYear(p);
  const yearFrac = (((elapsedSec + unit(p.seed, 13) * yearSec) % yearSec) + yearSec) % yearSec / yearSec;
  const declination = tilt * Math.sin(2 * Math.PI * yearFrac);
  const season: Season = yearFrac < 0.25 ? 'spring' : yearFrac < 0.5 ? 'summer' : yearFrac < 0.75 ? 'autumn' : 'winter';
  const locked = isTidallyLocked(p);
  const day = dayLengthSec(p);
  const timeOfDay = locked ? 0.5 : ((((elapsedSec + unit(p.seed, 17) * day) % day) + day) % day) / day;
  const hourAngle = (timeOfDay - 0.5) * 2 * Math.PI;
  const lat = latDeg * DEG;
  const dec = declination * DEG;
  const sinEl = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);
  const sunElevationDeg = locked ? 45 : Math.asin(Math.max(-1, Math.min(1, sinEl))) / DEG;
  // Civil twilight: full dark 8 degrees below the horizon, full light 6 above.
  const daylight = Math.max(0, Math.min(1, (sunElevationDeg + 8) / 14));
  // Thin air loses heat fast at night; thick air holds it.
  const swing = 6 + (1 - Math.max(0.1, Math.min(1, atmo.density))) * 22;
  const seasonal = (declination / Math.max(1, tilt || 1)) * Math.min(14, tilt * 0.45);
  const tempOffsetC = Math.round((daylight - 0.5) * swing + seasonal);
  return {
    timeOfDay: Number(timeOfDay.toFixed(4)),
    sunElevationDeg: Math.round(sunElevationDeg * 10) / 10,
    daylight: Number(daylight.toFixed(3)),
    isNight: daylight < 0.2,
    season,
    tempOffsetC,
    locked,
  };
}

/** Clock time on the planet as "HH:MM", on a 24-hour local day. */
export function localClock(c: Pick<ClimateNow, 'timeOfDay'>): string {
  const mins = Math.floor(c.timeOfDay * 24 * 60);
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

/** Extra suit cooling per second at night, as a thermal drain. */
export function nightThermalDrain(c: ClimateNow, atmo: Pick<AtmosphereConfig, 'density'>): number {
  if (!c.isNight) return 0;
  return Number((0.25 + (1 - Math.max(0.1, Math.min(1, atmo.density))) * 0.9).toFixed(3));
}

// ---------- weather ----------

const STAR_FLARE: Record<SpectralClass, number> = { O: 0.3, B: 0.24, A: 0.16, F: 0.1, G: 0.08, K: 0.1, M: 0.2 };

/** Odds of each kind of weather on a planet, from its biome, temperature, star and season. */
export function weatherOdds(p: ClimateBody, star: SpectralClass, c: Pick<ClimateNow, 'season' | 'isNight'>, hazard: number): Record<WeatherKind, number> {
  const cold = p.tempC < -20 || p.biome === 'cryo';
  const wet = p.biome === 'pelagic' || p.biome === 'verdant';
  const odds: Record<WeatherKind, number> = {
    calm: 0.5 - hazard * 0.2,
    dust_storm: p.biome === 'amber' || p.biome === 'volcanic' || p.biome === 'obsidian' ? 0.22 : 0.07,
    cryo_blizzard: cold ? (c.season === 'winter' ? 0.3 : 0.18) : c.season === 'winter' && c.isNight ? 0.04 : 0,
    acid_rain: wet || p.biome === 'volcanic' ? 0.12 : 0.04,
    solar_flare: STAR_FLARE[star] + Math.max(0, (p.radiationLevel ?? 0) - 0.4) * 0.2,
    spore_bloom: p.biome === 'fungal' ? (c.season === 'spring' ? 0.3 : 0.18) : p.biome === 'verdant' && c.season === 'spring' ? 0.08 : 0,
  };
  const total = Object.values(odds).reduce((a, v) => a + Math.max(0, v), 0);
  for (const k of Object.keys(odds) as WeatherKind[]) odds[k] = Math.max(0, odds[k]) / total;
  return odds;
}

export function pickWeather(odds: Record<WeatherKind, number>, roll: number): WeatherKind {
  let acc = 0;
  const r = ((roll % 1) + 1) % 1;
  for (const [k, v] of Object.entries(odds) as [WeatherKind, number][]) {
    acc += v;
    if (r < acc) return k;
  }
  return 'calm';
}

/** Seconds of warning before a forecast storm starts. */
export const FORECAST_LEAD_SEC = 20;

export interface ForecastWeather extends WeatherState {
  /** What comes after this, known in advance, so the HUD can warn you. */
  next?: WeatherKind;
}

/**
 * Steps the weather. When the current spell ends, the forecast one starts and a
 * new forecast is drawn from the planet's odds. Star flares hit harder from hot
 * stars, and storms last longer on harsher worlds.
 */
export function stepClimateWeather(
  prev: ForecastWeather,
  dt: number,
  p: ClimateBody,
  star: SpectralClass,
  c: Pick<ClimateNow, 'season' | 'isNight'>,
  hazard: number,
  roll: number
): ForecastWeather {
  const odds = weatherOdds(p, star, c, hazard);
  const t = prev.timeRemainingSec - dt;
  if (t > 0) return { ...prev, timeRemainingSec: t, next: prev.next ?? pickWeather(odds, roll) };
  const kind = prev.next ?? pickWeather(odds, roll);
  const base = rollWeatherOfKind(kind, Math.floor(roll * 1e6) + 7);
  const flareMult = kind === 'solar_flare' ? 0.7 + STAR_FLARE[star] * 3 : 1;
  return {
    ...base,
    radPenalty: Number((base.radPenalty * flareMult).toFixed(3)),
    timeRemainingSec: Math.round(base.timeRemainingSec * (1 + hazard * 0.5)),
    next: pickWeather(odds, (roll * 7.31) % 1),
  };
}

/** A warning line when a storm is about to start, or null. */
export function forecastWarning(w: ForecastWeather): string | null {
  if (!w.next || w.next === 'calm' || w.timeRemainingSec > FORECAST_LEAD_SEC) return null;
  const name: Record<WeatherKind, string> = {
    calm: 'Clear skies',
    dust_storm: 'Dust storm',
    cryo_blizzard: 'Cryo blizzard',
    acid_rain: 'Acid rain',
    solar_flare: 'Solar flare',
    spore_bloom: 'Spore bloom',
  };
  return `${name[w.next]} in ${Math.ceil(w.timeRemainingSec)}s. Get to shelter.`;
}

// ---------- soundscapes ----------

export interface Soundscape {
  /** Two drone pitches in Hz. */
  lowHz: number;
  highHz: number;
  /** Low-pass cutoff in Hz: thick air sounds muffled, thin air bright and quiet. */
  filterHz: number;
  /** Drone loudness, 0 to 0.06. */
  gain: number;
  /** 0 to 1, how much wind noise to mix in. */
  wind: number;
}

const BIOME_ROOT: Record<BiomeType, number> = {
  obsidian: 49, verdant: 55, cryo: 65.4, amber: 58.3, pelagic: 51.9, volcanic: 43.7, crystalline: 73.4, fungal: 61.7,
};

/** The ambient sound for a world, from its air, its biome and the weather now. */
export function soundscapeFor(atmo: Pick<AtmosphereConfig, 'density' | 'pressureAtm' | 'windSpeed'>, biome: BiomeType, weather?: WeatherKind, isNight = false): Soundscape {
  const root = BIOME_ROOT[biome] ?? 55;
  const thick = Math.max(0.1, Math.min(3.5, atmo.pressureAtm));
  const storm = weather && weather !== 'calm' ? 1 : 0;
  return {
    lowHz: Number((root * (isNight ? 0.94 : 1)).toFixed(2)),
    highHz: Number((root * (biome === 'crystalline' ? 2 : 1.5)).toFixed(2)),
    filterHz: Math.round(Math.max(120, Math.min(1400, 900 / Math.sqrt(thick)))),
    gain: Number(Math.min(0.06, 0.012 + atmo.density * 0.024 + storm * 0.012).toFixed(3)),
    wind: Number(Math.min(1, atmo.windSpeed * 0.7 + storm * 0.35).toFixed(2)),
  };
}
