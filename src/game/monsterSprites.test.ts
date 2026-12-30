import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANIMATION_FRAMES,
  MONSTER_TYPES,
  MOVEMENT_AXES_12,
  buildSpriteSheetAtlas,
  renderMonsterFrame,
} from './monsterSprites.ts';

test('monster generator defines exactly 5 distinct monster types and 12 evenly spaced movement axes', () => {
  assert.equal(MONSTER_TYPES.length, 5);
  assert.equal(new Set(MONSTER_TYPES.map((m) => m.id)).size, 5);

  assert.equal(MOVEMENT_AXES_12.length, 12);
  for (let i = 0; i < 12; i++) {
    assert.equal(MOVEMENT_AXES_12[i].angleDeg, i * 30);
    const len = Math.hypot(MOVEMENT_AXES_12[i].dx, MOVEMENT_AXES_12[i].dy);
    assert.ok(Math.abs(len - 1) < 0.01, `Axis ${i} vector length should be unit`);
  }
});

test('renderMonsterFrame produces opaque pixel art for every monster type and varies across axes & frames', () => {
  for (const m of MONSTER_TYPES) {
    const east = renderMonsterFrame({
      type: m.id,
      axisIndex: 0,
      frameIndex: 0,
      size: 24,
      seed: 1234,
      bodyColor: m.defaultBody,
      accentColor: m.defaultAccent,
      glowColor: m.defaultGlow,
      outline: true,
      glow: true,
    });
    const north = renderMonsterFrame({
      type: m.id,
      axisIndex: 3,
      frameIndex: 0,
      size: 24,
      seed: 1234,
      bodyColor: m.defaultBody,
      accentColor: m.defaultAccent,
      glowColor: m.defaultGlow,
      outline: true,
      glow: true,
    });
    const stride = renderMonsterFrame({
      type: m.id,
      axisIndex: 0,
      frameIndex: 1,
      size: 24,
      seed: 1234,
      bodyColor: m.defaultBody,
      accentColor: m.defaultAccent,
      glowColor: m.defaultGlow,
      outline: true,
      glow: true,
    });

    assert.equal(east.length, 24 * 24 * 4);
    let opaqueCount = 0;
    let axisDiffs = 0;
    let frameDiffs = 0;
    for (let i = 0; i < east.length; i += 4) {
      if (east[i + 3] === 255) opaqueCount++;
      if (east[i] !== north[i] || east[i + 1] !== north[i + 1] || east[i + 3] !== north[i + 3]) axisDiffs++;
      if (east[i] !== stride[i] || east[i + 1] !== stride[i + 1] || east[i + 3] !== stride[i + 3]) frameDiffs++;
    }
    assert.ok(opaqueCount > 60, `Expected visible sprite pixels for ${m.id}, got ${opaqueCount}`);
    assert.ok(axisDiffs > 15, `Expected directional difference between E and N axes for ${m.id}`);
    assert.ok(frameDiffs > 4, `Expected gait animation difference between frames for ${m.id}`);
  }
});

test('buildSpriteSheetAtlas exports a complete 12x4 sprite sheet matching metadata coordinates', () => {
  const { pixels, atlas } = buildSpriteSheetAtlas({
    type: 'drake',
    size: 24,
    seed: 77,
    bodyColor: '#5c2418',
    accentColor: '#f59e0b',
    glowColor: '#fef08a',
    outline: true,
    glow: true,
  });

  assert.equal(atlas.frameSize, 24);
  assert.equal(atlas.framesPerAxis, ANIMATION_FRAMES.length);
  assert.equal(atlas.sheetWidth, 24 * 4);
  assert.equal(atlas.sheetHeight, 24 * 12);
  assert.equal(pixels.length, atlas.sheetWidth * atlas.sheetHeight * 4);
  assert.equal(atlas.cells.length, 48);
  assert.equal(atlas.cells[0].axisCode, 'E');
  assert.equal(atlas.cells[47].axisCode, 'ESE');
  assert.equal(atlas.cells[47].x, 24 * 3);
  assert.equal(atlas.cells[47].y, 24 * 11);
});
