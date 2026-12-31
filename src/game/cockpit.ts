/**
 * A cockpit that reacts (extra item E10).
 *
 * Gauges read the ship's real numbers, and alarms go off for low fuel, a
 * damaged hull, a full hold, heavy radiation, an anomaly storm and a hostile
 * ship. Critical alarms also sound.
 */
export type AlarmLevel = 'warning' | 'critical';

export interface Alarm {
  id: string;
  level: AlarmLevel;
  text: string;
}

export interface CockpitInput {
  fuel: number;
  maxFuel: number;
  hull: number;
  maxHull: number;
  cargoUsed: number;
  cargoCapacity: number;
  radiationPerMin: number;
  stormActive: boolean;
  hostileNearby: boolean;
  powerUsed: number;
  powerCap: number;
}

export interface Gauge {
  id: string;
  label: string;
  value: number;
  max: number;
  /** Text shown beside the bar. */
  readout: string;
  level: AlarmLevel | 'ok';
}

const frac = (v: number, m: number) => (m > 0 ? v / m : 0);

export function cockpitAlarms(i: CockpitInput): Alarm[] {
  const out: Alarm[] = [];
  const fuel = frac(i.fuel, i.maxFuel);
  if (fuel < 0.08) out.push({ id: 'fuel', level: 'critical', text: 'FUEL CRITICAL' });
  else if (fuel < 0.2) out.push({ id: 'fuel', level: 'warning', text: 'Fuel low' });
  const hull = frac(i.hull, i.maxHull);
  if (hull < 0.2) out.push({ id: 'hull', level: 'critical', text: 'HULL BREACH RISK' });
  else if (hull < 0.4) out.push({ id: 'hull', level: 'warning', text: 'Hull damaged' });
  if (i.hostileNearby) out.push({ id: 'hostile', level: 'critical', text: 'HOSTILE SHIP' });
  if (i.stormActive) out.push({ id: 'storm', level: 'warning', text: 'Anomaly storm' });
  if (i.radiationPerMin >= 4) out.push({ id: 'rad', level: 'warning', text: 'Radiation high' });
  if (i.cargoCapacity > 0 && i.cargoUsed >= i.cargoCapacity) out.push({ id: 'cargo', level: 'warning', text: 'Hold full' });
  if (i.powerCap > 0 && i.powerUsed >= i.powerCap - 0.05) out.push({ id: 'power', level: 'warning', text: 'Daemon power maxed' });
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'critical' ? -1 : 1));
}

export function cockpitGauges(i: CockpitInput): Gauge[] {
  const lvl = (f: number, crit: number, warn: number): Gauge['level'] => (f < crit ? 'critical' : f < warn ? 'warning' : 'ok');
  return [
    { id: 'fuel', label: 'Fuel', value: i.fuel, max: i.maxFuel, readout: `${Math.round(i.fuel)} / ${Math.round(i.maxFuel)}`, level: lvl(frac(i.fuel, i.maxFuel), 0.08, 0.2) },
    { id: 'hull', label: 'Hull', value: i.hull, max: i.maxHull, readout: `${Math.round(i.hull)} / ${Math.round(i.maxHull)}`, level: lvl(frac(i.hull, i.maxHull), 0.2, 0.4) },
    {
      id: 'cargo', label: 'Hold', value: i.cargoUsed, max: i.cargoCapacity, readout: `${Math.round(i.cargoUsed)} / ${Math.round(i.cargoCapacity)}`,
      level: i.cargoUsed >= i.cargoCapacity ? 'warning' : 'ok',
    },
    {
      id: 'power', label: 'Daemon power', value: i.powerUsed, max: i.powerCap, readout: `${i.powerUsed.toFixed(1)} / ${i.powerCap.toFixed(1)} kW`,
      level: i.powerUsed >= i.powerCap - 0.05 ? 'warning' : 'ok',
    },
    {
      id: 'rad', label: 'Radiation', value: Math.min(i.radiationPerMin, 10), max: 10, readout: `${i.radiationPerMin} hull/min`,
      level: i.radiationPerMin >= 8 ? 'critical' : i.radiationPerMin >= 4 ? 'warning' : 'ok',
    },
  ];
}

/** Whether to sound the alarm now: on a new critical alarm, then every 8 seconds while one lasts. */
export function shouldSound(alarms: Alarm[], lastSoundAt: number, lastIds: string, now: number): { sound: boolean; ids: string } {
  const ids = alarms.filter((a) => a.level === 'critical').map((a) => a.id).join(',');
  if (!ids) return { sound: false, ids };
  return { sound: ids !== lastIds || now - lastSoundAt >= 8000, ids };
}
