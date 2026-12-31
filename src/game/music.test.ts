import test from 'node:test';
import assert from 'node:assert/strict';
import { DISCOVERY_MS, MOODS, arpNoteAt, chordAt, pickMood, type MoodInput } from './music';

const base: MoodInput = { viewMode: 'orbit', inCombat: false, stormActive: false, healthPct: 1, now: 100_000, discoveryAt: 0, landedAt: 0 };

test('the mood follows what is happening, danger first', () => {
  assert.equal(pickMood(base), 'cruise');
  assert.equal(pickMood({ ...base, viewMode: 'surface' }), 'surface');
  assert.equal(pickMood({ ...base, viewMode: 'surface', landedAt: 90_000 }), 'landing');
  assert.equal(pickMood({ ...base, discoveryAt: 90_000 }), 'discovery');
  assert.equal(pickMood({ ...base, discoveryAt: 100_000 - DISCOVERY_MS - 1 }), 'cruise');
  assert.equal(pickMood({ ...base, inCombat: true, discoveryAt: 99_000 }), 'danger');
  assert.equal(pickMood({ ...base, healthPct: 0.1 }), 'danger');
  assert.equal(pickMood({ ...base, stormActive: true }), 'danger');
  assert.equal(pickMood({ ...base, stormActive: true, viewMode: 'surface' }), 'surface', 'a space storm is not a surface danger');
});

test('chords and arpeggios come from each mood scale', () => {
  for (const mood of Object.keys(MOODS) as (keyof typeof MOODS)[]) {
    const chord = chordAt(mood, 3);
    assert.ok(chord.length >= 2 && chord.every((f) => f >= MOODS[mood].root && f < MOODS[mood].root * 4));
    const notes = Array.from({ length: 30 }, (_, i) => arpNoteAt(mood, i));
    assert.ok(notes.some((n) => n === null), 'has rests');
    assert.ok(notes.filter((n): n is number => n !== null).every((f) => f >= MOODS[mood].root * 2 && f < MOODS[mood].root * 8));
  }
  assert.deepEqual(chordAt('cruise', 0), chordAt('cruise', 4), 'progressions loop');
});
