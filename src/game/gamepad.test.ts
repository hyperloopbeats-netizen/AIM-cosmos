import test from 'node:test';
import assert from 'node:assert/strict';
import { DEAD_ZONE, deadZone, heldChanges, readPad } from './gamepad';

const pad = (axes: number[], pressed: number[] = []) => ({ axes, buttons: Array.from({ length: 17 }, (_, i) => (pressed.includes(i) ? 1 : 0)) });

test('a resting stick does not drift, and a full push reaches 1', () => {
  assert.deepEqual(deadZone(0.1, -0.1), [0, 0]);
  const [x] = deadZone(1, 0);
  assert.ok(Math.abs(x - 1) < 1e-9);
  const [sx] = deadZone(DEAD_ZONE + 0.01, 0);
  assert.ok(sx > 0 && sx < 0.05, 'movement starts smoothly at the dead zone edge');
});

test('sticks map to move and look, with up as positive', () => {
  const f = readPad(pad([0, -1, 1, 0]), null);
  assert.deepEqual(f.move, [0, 1]);
  assert.deepEqual(f.look, [1, 0]);
});

test('presses count once, holds last while held', () => {
  const first = readPad(pad([0, 0, 0, 0], [0, 7]), null);
  assert.deepEqual(first.pressed, ['jump']);
  assert.ok(first.held.has('fire'));
  const again = readPad(pad([0, 0, 0, 0], [0, 7]), pad([], [0, 7]).buttons);
  assert.deepEqual(again.pressed, [], 'still holding A is not a new jump');
  assert.ok(again.held.has('fire'));
  const analogueTrigger = readPad({ axes: [0, 0, 0, 0], buttons: [0, 0, 0, 0, 0, 0, 0.3, 0.9] }, null);
  assert.ok(analogueTrigger.held.has('fire') && !analogueTrigger.held.has('tame'));
});

test('only changes in held controls are reported', () => {
  const c = heldChanges(new Set(['mine', 'fire']), new Set(['fire', 'sprint']));
  assert.deepEqual(c, { on: ['sprint'], off: ['mine'] });
});
