import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANTER_GAP_MS,
  START_TRUST,
  addBanter,
  banterDue,
  createCrew,
  crewMemoryLine,
  crewPerks,
  memberOf,
  recordCrewEvent,
  sanitizeCrew,
  trustLevel,
} from './crew';

const T = 1_800_000_000_000;

test('crew remember the events they care about, and trust moves', () => {
  const { state } = recordCrewEvent(createCrew(), { kind: 'new_system', detail: 'Kepler-9' }, T);
  assert.equal(memberOf(state, 'vectra').trust, START_TRUST + 3);
  assert.equal(memberOf(state, 'vectra').memories[0].text, 'charted Kepler-9');
  assert.equal(memberOf(state, 'lead_navigation').trust, START_TRUST + 1);
  assert.equal(memberOf(state, 'flora').memories.length, 0, 'FLORA does not care about charting');
});

test('the same kind of event counts once per cooldown', () => {
  let s = createCrew();
  s = recordCrewEvent(s, { kind: 'scan', detail: 'Terra' }, T).state;
  s = recordCrewEvent(s, { kind: 'scan', detail: 'Terra' }, T + 10_000).state;
  assert.equal(memberOf(s, 'flora').trust, START_TRUST + 2);
  s = recordCrewEvent(s, { kind: 'scan', detail: 'Mars' }, T + 70_000).state;
  assert.equal(memberOf(s, 'flora').trust, START_TRUST + 4);
});

test('squad events only reach that squad lead', () => {
  const { state } = recordCrewEvent(createCrew(), { kind: 'daemon_level', detail: 'Crust Drill', squad: 'Extraction' }, T);
  assert.equal(memberOf(state, 'lead_extraction').trust, START_TRUST + 3);
  assert.equal(memberOf(state, 'lead_aegis').trust, START_TRUST);
  assert.equal(memberOf(state, 'vectra').trust, START_TRUST);
});

test('trust levels change perks and are reported when crossed', () => {
  let s = createCrew();
  let crossed = false;
  for (let i = 0; i < 8; i++) {
    const r = recordCrewEvent(s, { kind: 'new_system', detail: `S${i}` }, T + i * 61_000);
    s = r.state;
    if (r.changes.some((c) => c.id === 'vectra' && c.to === 'loyal')) crossed = true;
  }
  assert.ok(crossed);
  assert.equal(trustLevel(memberOf(s, 'vectra').trust), 'loyal');
  assert.equal(crewPerks(s).flightFuelMult, 0.92);
  for (let i = 0; i < 12; i++) s = recordCrewEvent(s, { kind: 'near_death', detail: 'Terra' }, T + 1e6 + i * 61_000).state;
  assert.equal(trustLevel(memberOf(s, 'lead_aegis').trust), 'wary');
  assert.equal(crewPerks(s).squadSpeed.Aegis, 0.9);
  assert.deepEqual(crewPerks(createCrew()), { flightFuelMult: 1, scanXpMult: 1, squadSpeed: {} });
});

test('banter draws on what a crew member remembers, on a timer', () => {
  let s = createCrew();
  assert.equal(addBanter(s, T).banter.length, 0, 'nothing to talk about yet');
  s = recordCrewEvent(s, { kind: 'tame', detail: 'Verdis' }, T).state;
  assert.ok(banterDue(s, T));
  s = addBanter(s, T);
  assert.equal(s.banter.length, 2);
  assert.notEqual(s.banter[0].speaker, s.banter[1].speaker);
  assert.ok(s.banter[0].text.includes('Verdis'), s.banter[0].text);
  assert.ok(!banterDue(s, T + BANTER_GAP_MS - 1));
  assert.ok(banterDue(s, T + BANTER_GAP_MS));
});

test('the AI prompt line carries trust and recent memories', () => {
  const s = recordCrewEvent(createCrew(), { kind: 'landing', detail: 'Terra' }, T).state;
  assert.equal(crewMemoryLine(s, 'flora'), 'Trust in the commander 51/100 (steady). Recently: landed on Terra.');
});

test('crew survive a save round trip, and junk is dropped', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  let s = recordCrewEvent(createCrew(), { kind: 'tame', detail: 'Verdis' }, T).state;
  s = addBanter(s, T);
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), crew: s }))).crew, s);
  const junk = sanitizeCrew({ members: { vectra: { trust: 400, memories: [{ t: 1, kind: 'evil', text: 'x' }] }, bob: { trust: 3 } }, banter: [{ t: 1, speaker: 'bob', text: 'hi' }] });
  assert.deepEqual(junk, { members: { vectra: { trust: 100, memories: [] } }, banter: [], lastBanterAt: 0 });
});
