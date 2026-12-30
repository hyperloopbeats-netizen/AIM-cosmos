import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVADE_FUEL,
  beltStrike,
  cargoTaken,
  combatRound,
  hazardLine,
  radiationPerMinute,
  rollEncounter,
  shipCombatStats,
  standingAfter,
  stormState,
  systemHazards,
  type ShipEncounter,
} from './spaceHazards';
import { createInitialResources } from './persistence';

const far = (extra: Partial<Parameters<typeof systemHazards>[0]> = {}) =>
  systemHazards({ systemX: 140, systemY: -90, spectralClass: 'B', hasBelt: true, faction: null, ...extra });

test('hazards come from the star, the belt and distance from home', () => {
  const home = systemHazards({ systemX: 1, systemY: 2, spectralClass: 'G', hasBelt: false, faction: null });
  assert.equal(home.pirateRisk, 0);
  assert.equal(home.storm, null);
  assert.equal(home.beltDensity, 0);
  const h = far();
  assert.ok(h.radiation > home.radiation);
  assert.ok(h.beltDensity >= 0.3 && h.beltDensity <= 1);
  assert.ok(h.pirateRisk > 0.2);
  assert.ok(far({ faction: 'vael' }).pirateRisk < h.pirateRisk, 'faction space is safer');
});

test('storms come and go on a cycle, and make radiation worse', () => {
  let h = far();
  for (let x = 20; !h.storm; x++) h = systemHazards({ systemX: x, systemY: 40, spectralClass: 'F', hasBelt: false, faction: null });
  const states = Array.from({ length: 2000 }, (_, t) => stormState(h, t)!);
  assert.ok(states.some((s) => s.active) && states.some((s) => !s.active));
  const t = states.findIndex((s) => s.active);
  const calm = states.findIndex((s) => !s.active);
  assert.ok(radiationPerMinute(h, t, 0) > radiationPerMinute(h, calm, 0));
  assert.ok(radiationPerMinute(h, t, 5) < radiationPerMinute(h, t, 0), 'shielding blocks some');
  assert.ok(hazardLine(h, t, 0).includes('Anomaly storm'));
});

test('a dense belt can strike while prospecting', () => {
  const h = { ...far(), beltDensity: 1 };
  assert.ok(beltStrike(h, 0.1, 0.5) > 0);
  assert.equal(beltStrike(h, 0.9, 0.5), 0);
  assert.equal(beltStrike({ ...h, beltDensity: 0 }, 0, 0), 0);
});

test('pirates show up in lawless space, and hostile factions send patrols', () => {
  const h = far();
  const pirate = rollEncounter({ systemX: 140, systemY: -90, hazards: h, faction: null, standing: 0, roll: 0.01, roll2: 0.3, now: 1 });
  assert.equal(pirate?.kind, 'pirate');
  assert.equal(rollEncounter({ systemX: 140, systemY: -90, hazards: h, faction: null, standing: 0, roll: 0.99, roll2: 0.3, now: 1 }), null);
  const patrol = rollEncounter({ systemX: 140, systemY: -90, hazards: h, faction: 'rustborn', standing: -60, roll: 0.99, roll2: 0.1, now: 1 });
  assert.equal(patrol?.kind, 'patrol');
  assert.ok(patrol!.hostile && patrol!.demand > 0);
  assert.equal(rollEncounter({ systemX: 140, systemY: -90, hazards: h, faction: 'rustborn', standing: 30, roll: 0.99, roll2: 0.01, now: 1 }), null);
});

const pirate = (): ShipEncounter => ({
  id: 'e', kind: 'pirate', factionId: null, name: 'Pirate cutter', hull: 20, maxHull: 20, attack: 10, demand: 50, bounty: 100,
  loot: { ferrite: 6 }, hostile: true, round: 0, log: [],
});
const me = (over: Partial<Parameters<typeof combatRound>[2]> = {}) => ({
  hull: 100, maxHull: 100, fuel: 50, credits: 200, ship: shipCombatStats({ miningLaser: 2 }), rolls: [0.5, 0.9, 0.5] as [number, number, number], ...over,
});

test('firing wins a fight, and the enemy shoots back while it lasts', () => {
  const r1 = combatRound(pirate(), 'fire', me({ ship: { attack: 10, armor: 0, evasion: 0 } }));
  assert.equal(r1.encounter.hull, 10);
  assert.ok(r1.hullDamage > 0);
  const r2 = combatRound(r1.encounter, 'fire', me({ ship: { attack: 10, armor: 0, evasion: 0 } }));
  assert.equal(r2.encounter.over, 'won');
  assert.equal(r2.hullDamage, 0);
  assert.deepEqual(combatRound(r2.encounter, 'fire', me()).hullDamage, 0, 'nothing happens after the end');
});

test('evading costs fuel and can fail, paying ends it, and patrols that are not hostile let you pass', () => {
  const ok = combatRound(pirate(), 'evade', me({ rolls: [0.01, 0.9, 0.5] }));
  assert.equal(ok.encounter.over, 'fled');
  assert.equal(ok.fuelUsed, EVADE_FUEL);
  const fail = combatRound(pirate(), 'evade', me({ rolls: [0.99, 0.9, 0.5] }));
  assert.equal(fail.encounter.over, undefined);
  assert.ok(fail.hullDamage > 0);
  assert.equal(combatRound(pirate(), 'pay', me()).encounter.over, 'paid');
  assert.equal(combatRound(pirate(), 'pay', me({ credits: 10 })).encounter.over, undefined);
  const inspect = { ...pirate(), kind: 'patrol' as const, factionId: 'vael' as const, hostile: false, demand: 0 };
  assert.equal(combatRound(inspect, 'hail', me()).encounter.over, 'passed');
});

test('losing leaves the ship at 10% hull with part of the cargo taken', () => {
  const r = combatRound({ ...pirate(), attack: 500 }, 'hail', me({ hull: 30, rolls: [0.5, 0.9, 0.5] }));
  // A hail to pirates gets their demand, not a shot.
  assert.equal(r.hullDamage, 0);
  const hit = combatRound({ ...pirate(), attack: 500, hull: 500 }, 'fire', me({ hull: 30 }));
  assert.equal(hit.encounter.over, 'lost');
  assert.equal(hit.hullDamage, 20);
  const taken = cargoTaken({ ...createInitialResources(), ferrite: 10, silicate: 2 });
  assert.equal(taken.ferrite, 3);
  assert.equal(taken.silicate, undefined);
});

test('standing moves after an encounter', () => {
  assert.deepEqual(standingAfter({ ...pirate(), over: 'won' }, 'vael'), { faction: 'vael', delta: 4 });
  assert.equal(standingAfter({ ...pirate(), over: 'won' }, null), null);
  const patrol = { ...pirate(), kind: 'patrol' as const, factionId: 'mycel' as const };
  assert.deepEqual(standingAfter({ ...patrol, over: 'won' }, 'mycel'), { faction: 'mycel', delta: -25 });
  assert.deepEqual(standingAfter({ ...patrol, over: 'paid' }, 'mycel'), { faction: 'mycel', delta: 2 });
});
