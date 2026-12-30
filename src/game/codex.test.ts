import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOG_LIMIT,
  createCodex,
  recordBelt,
  recordEvent,
  recordHabitat,
  recordLanding,
  recordScan,
  recordSkim,
  recordSpecies,
  sanitizeCodex,
  systemCompletion,
  systemKeyOf,
} from './codex';
import { getBodiesForSun } from './worldTypes';
import type { PlanetInfo } from './types';

const T = 1_800_000_000_000;
const bodies = getBodiesForSun(0, 0, 0);
const rocky = bodies.find((b) => b.worldType !== 'gas_giant') as PlanetInfo;

test('meeting a species logs it once and counts each outcome', () => {
  let c = createCodex();
  c = recordSpecies(c, { name: 'Glimmerback', tier: 'small' }, { name: 'Vesta' }, 'defeated', T);
  c = recordSpecies(c, { name: 'Glimmerback', tier: 'small' }, { name: 'Ortus' }, 'tamed', T + 1);
  c = recordSpecies(c, { name: 'Glimmerback', tier: 'small' }, { name: 'Vesta' }, 'defeated', T + 2);
  const e = c.species['small:Glimmerback'];
  assert.equal(e.defeated, 2);
  assert.equal(e.tamed, 1);
  assert.deepEqual(e.worlds, ['Vesta', 'Ortus']);
  assert.equal(e.firstAt, T);
  assert.equal(c.log.length, 1);
});

test('first landing, first scan and first skim log once each', () => {
  let c = createCodex();
  c = recordLanding(c, rocky, T);
  c = recordLanding(c, rocky, T + 1);
  c = recordScan(c, rocky, T + 2);
  c = recordScan(c, rocky, T + 3);
  assert.equal(c.log.length, 2);
  assert.ok(c.worlds[rocky.id].landed && c.worlds[rocky.id].scanned);
  assert.equal(c.worlds[rocky.id].system, systemKeyOf(rocky));
  const giant = { ...rocky, id: 'gg', name: 'Big One', worldType: 'gas_giant' as const };
  c = recordSkim(c, giant, T);
  c = recordSkim(c, giant, T);
  assert.equal(c.log.length, 3);
});

test('system completion counts landings, scans, skims and the belt', () => {
  const sys = systemKeyOf(rocky);
  const empty = systemCompletion(createCodex(), bodies, sys, true);
  assert.equal(empty.done, 0);
  assert.ok(empty.total >= 3);
  assert.ok(empty.remaining.includes('Prospect the belt'));
  let c = recordLanding(createCodex(), rocky, T);
  c = recordScan(c, rocky, T);
  c = recordBelt(c, sys, 'Inner Belt', T);
  const some = systemCompletion(c, bodies, sys, true);
  assert.equal(some.done, 3);
  assert.ok(!some.remaining.includes(`Land on ${rocky.name}`));
  let all = createCodex();
  for (const b of bodies) {
    all = b.worldType === 'gas_giant' ? recordSkim(all, b, T) : recordScan(recordLanding(all, b, T), b, T);
  }
  all = recordBelt(all, sys, 'Inner Belt', T);
  const full = systemCompletion(all, bodies, sys, true);
  assert.equal(full.share, 1);
  assert.deepEqual(full.remaining, []);
});

test('habitats and belts are recorded once', () => {
  let c = recordHabitat(createCodex(), 'Ember Warren', rocky, T);
  c = recordHabitat(c, 'Ember Warren', rocky, T);
  c = recordBelt(c, '0:0:0', 'Inner Belt', T);
  c = recordBelt(c, '0:0:0', 'Inner Belt', T);
  assert.equal(Object.keys(c.finds).length, 2);
  assert.equal(c.log.length, 2);
});

test('the ship log keeps only the newest entries', () => {
  let c = createCodex();
  for (let i = 0; i < LOG_LIMIT + 20; i++) c = recordEvent(c, `Entry ${i}`, T + i);
  assert.equal(c.log.length, LOG_LIMIT);
  assert.equal(c.log[0].text, 'Entry 20');
});

test('a codex survives a save round trip, and junk is dropped', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  let c = recordSpecies(createCodex(), { name: 'Glimmerback', tier: 'small' }, { name: 'Vesta' }, 'tamed', T);
  c = recordLanding(c, rocky, T);
  c = recordBelt(c, '0:0:0', 'Inner Belt', T);
  const loaded = normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), codex: c })));
  assert.deepEqual(loaded.codex, c);
  assert.deepEqual(createDefaultSave().codex, createCodex());
  const junk = sanitizeCodex({ species: { a: 5, b: { name: 3 } }, log: [{ text: 'ok', at: 1 }, 7], belts: [1, 'x'] });
  assert.deepEqual(junk.species, {});
  assert.deepEqual(junk.log, [{ text: 'ok', at: 1 }]);
  assert.deepEqual(junk.belts, ['x']);
});
