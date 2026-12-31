import test from 'node:test';
import assert from 'node:assert/strict';
import { autoLevel, resolveQuality, stepDown } from './graphics';

test('auto picks a level from the device', () => {
  assert.equal(autoLevel({ mobile: false, memoryGb: 16, cores: 8 }), 'high');
  assert.equal(autoLevel({ mobile: true, memoryGb: 6, cores: 8 }), 'medium');
  assert.equal(autoLevel({ mobile: false, memoryGb: 4 }), 'medium');
  assert.equal(autoLevel({ mobile: true, memoryGb: 2 }), 'low');
  assert.equal(autoLevel({ mobile: false, cores: 2 }), 'low');
  assert.equal(autoLevel({ mobile: false }), 'high', 'a desktop that says nothing gets the full setting');
});

test('levels set pixel ratio, shadows and antialiasing', () => {
  assert.deepEqual(resolveQuality('low', { mobile: false }), { level: 'low', maxPixelRatio: 1, shadows: false, antialias: false });
  assert.equal(resolveQuality('high', { mobile: true }).shadows, true, 'a chosen level wins over auto');
  assert.equal(resolveQuality('auto', { mobile: true }).level, 'medium');
});

test('losing the 3D view steps quality down', () => {
  assert.equal(stepDown('high'), 'medium');
  assert.equal(stepDown('medium'), 'low');
  assert.equal(stepDown('low'), 'low');
});
