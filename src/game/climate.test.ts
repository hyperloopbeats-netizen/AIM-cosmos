import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FORECAST_LEAD_SEC,
  climateAt,
  dayLengthSec,
  daysPerYear,
  forecastWarning,
  isTidallyLocked,
  localClock,
  nightThermalDrain,
  pickWeather,
  soundscapeFor,
  stepClimateWeather,
  weatherOdds,
  type ForecastWeather,
} from './climate';
import { createInitialWeather } from './survival';
import { getBodiesForSun } from './worldTypes';

const world = { seed: 1234, orbitDistance: 40, biome: 'verdant' as const, tempC: 15, axialTiltDeg: 23 };
const air = { density: 0.6 };

test('a day passes in a few minutes, and the sun rises and sets', () => {
  const day = dayLengthSec(world);
  assert.ok(day >= 360 && day <= 1200);
  const samples = Array.from({ length: 48 }, (_, i) => climateAt(world, air, (i / 48) * day, 30));
  assert.ok(samples.some((c) => c.isNight) && samples.some((c) => c.daylight === 1));
  assert.deepEqual(climateAt(world, air, 500), climateAt(world, air, 500 + day * daysPerYear(world)));
});

test('close-in worlds are tidally locked in endless day', () => {
  const hot = { ...world, orbitDistance: 12 };
  assert.equal(isTidallyLocked(hot), true);
  for (let t = 0; t < 2000; t += 97) assert.equal(climateAt(hot, air, t).isNight, false);
});

test('axial tilt brings seasons, and a flat world has none', () => {
  const year = dayLengthSec(world) * daysPerYear(world);
  const seasons = new Set(Array.from({ length: 8 }, (_, i) => climateAt(world, air, (i / 8) * year).season));
  assert.equal(seasons.size, 4);
  const flat = { ...world, axialTiltDeg: 0 };
  const noonish = (t: number) => climateAt(flat, air, t, 0).tempOffsetC;
  const day = dayLengthSec(flat);
  assert.equal(noonish(day * 2), noonish(day * 2 + year / 2), 'no seasonal swing without tilt');
});

test('nights are colder where the air is thin', () => {
  const day = dayLengthSec(world);
  const night = Array.from({ length: 48 }, (_, i) => (i / 48) * day).find((t) => climateAt(world, air, t, 30).isNight)!;
  const thin = climateAt(world, { density: 0.1 }, night, 30);
  const thick = climateAt(world, { density: 1 }, night, 30);
  assert.ok(thin.tempOffsetC < thick.tempOffsetC);
  assert.ok(nightThermalDrain(thin, { density: 0.1 }) > nightThermalDrain(thick, { density: 1 }));
  assert.equal(nightThermalDrain(climateAt(world, air, night + day / 2, 30), air), 0);
  assert.match(localClock({ timeOfDay: 0.5 }), /^12:00$/);
});

test('weather follows the world and its star', () => {
  const c = { season: 'winter' as const, isNight: true };
  const cryo = weatherOdds({ ...world, biome: 'cryo', tempC: -60 }, 'G', c, 0.3);
  const fungal = weatherOdds({ ...world, biome: 'fungal' }, 'G', { season: 'spring', isNight: false }, 0.3);
  assert.ok(cryo.cryo_blizzard > 0.2);
  assert.ok(fungal.spore_bloom > 0.2);
  assert.ok(weatherOdds(world, 'O', c, 0.3).solar_flare > weatherOdds(world, 'G', c, 0.3).solar_flare);
  assert.equal(weatherOdds({ ...world, biome: 'amber', tempC: 40 }, 'G', { season: 'summer', isNight: false }, 0.3).cryo_blizzard, 0);
  const sum = Object.values(cryo).reduce((a, v) => a + v, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
  assert.equal(pickWeather({ calm: 0, dust_storm: 1, cryo_blizzard: 0, acid_rain: 0, solar_flare: 0, spore_bloom: 0 }, 0.5), 'dust_storm');
});

test('storms are forecast before they start, and hot-star flares hit harder', () => {
  const c = { season: 'summer' as const, isNight: false };
  let w: ForecastWeather = { ...createInitialWeather(), next: 'solar_flare', timeRemainingSec: FORECAST_LEAD_SEC + 5 };
  assert.equal(forecastWarning(w), null);
  w = stepClimateWeather(w, 10, world, 'O', c, 0.3, 0.42);
  assert.match(forecastWarning(w)!, /Solar flare in \d+s/);
  const hot = stepClimateWeather({ ...w, timeRemainingSec: 0.1 }, 1, world, 'O', c, 0.3, 0.42);
  const mild = stepClimateWeather({ ...w, timeRemainingSec: 0.1 }, 1, world, 'G', c, 0.3, 0.42);
  assert.equal(hot.kind, 'solar_flare');
  assert.ok(hot.radPenalty > mild.radPenalty);
  assert.ok(hot.next);
});

test('each atmosphere sounds different, and storms are louder', () => {
  const a = soundscapeFor({ density: 0.9, pressureAtm: 3, windSpeed: 0.2 }, 'volcanic');
  const b = soundscapeFor({ density: 0.2, pressureAtm: 0.2, windSpeed: 0.2 }, 'crystalline');
  assert.notDeepEqual(a, b);
  assert.ok(a.filterHz < b.filterHz, 'thick air sounds muffled');
  const calm = soundscapeFor({ density: 0.5, pressureAtm: 1, windSpeed: 0.3 }, 'verdant', 'calm');
  const storm = soundscapeFor({ density: 0.5, pressureAtm: 1, windSpeed: 0.3 }, 'verdant', 'dust_storm');
  assert.ok(storm.gain > calm.gain && storm.wind > calm.wind);
  for (const s of [a, b, calm, storm]) assert.ok(s.gain <= 0.06 && s.filterHz >= 120);
});

test('real generated planets get sensible climates', () => {
  for (const p of getBodiesForSun(3, 4, 0)) {
    const c = climateAt(p, p.atmosphere, 1000);
    assert.ok(c.daylight >= 0 && c.daylight <= 1);
    assert.ok(Number.isFinite(c.tempOffsetC) && Math.abs(c.tempOffsetC) < 60);
  }
});
