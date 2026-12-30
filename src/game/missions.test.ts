import test from 'node:test';
import assert from 'node:assert/strict';
import { STORY, currentStoryBeat, generateSideMission, isSideMission, sideGoal, sideMissionsClaimed, storyGoal, storyTarget } from './missions';
import { createInitialStats } from './persistence';
import { warpRangeForTier } from './upgrades';

const ctx = (over: Partial<Parameters<typeof storyGoal>[0]> = {}) => ({
  stats: createInitialStats(),
  visitedSystems: new Set(['0:0']),
  scannedPlanets: new Set<string>(),
  builtPlanetIds: new Set<string>(),
  claimedGoals: new Set<string>(),
  ...over,
});

test('the story has three acts of three beats that move outward', () => {
  assert.equal(STORY.length, 9);
  for (const act of [1, 2, 3]) assert.equal(STORY.filter((b) => b.act === act).length, 3);
  const d = [1, 2, 3].map((a) => Math.hypot(storyTarget(STORY.find((b) => b.act === a)!).x, storyTarget(STORY.find((b) => b.act === a)!).y));
  assert.ok(d[0] < d[1] && d[1] < d[2]);
  // Act III needs the long-range rings: past tier 5 range, within tier 8.
  assert.ok(d[2] > warpRangeForTier(5) && d[2] < warpRangeForTier(8));
  assert.ok(STORY.slice(1).every((b, i) => b.rewardCredits >= STORY[i].rewardCredits), 'rewards grow');
});

test('story progress is read from real game state', () => {
  const first = STORY[0];
  const t = storyTarget(first);
  assert.equal(storyGoal(ctx())!.current, 0);
  assert.equal(storyGoal(ctx({ visitedSystems: new Set([`${t.x}:${t.y}`]) }))!.current, 1);
  const claimed1 = new Set([first.id]);
  assert.equal(currentStoryBeat(claimed1)!.id, 'story_1_2');
  const scan = storyGoal(ctx({ claimedGoals: claimed1, scannedPlanets: new Set([`${t.x}:${t.y}:0:2`]) }))!;
  assert.equal(scan.current, 1);
  const moon = storyGoal(ctx({ claimedGoals: new Set(['story_1_1', 'story_1_2']), stats: { ...createInitialStats(), moonLandings: 1 } }))!;
  assert.equal(moon.id, 'story_1_3');
  assert.equal(moon.current, 1);
  assert.equal(storyGoal(ctx({ claimedGoals: new Set(STORY.map((b) => b.id)) })), null, 'finished');
  assert.ok(storyGoal(ctx())!.recommendedSystem);
});

test('side missions measure progress from when they were given', () => {
  const stats = { ...createInitialStats(), nodesMined: 10, floraScanned: 4, creaturesDefeated: 3, cratesLooted: 1 };
  const m = generateSideMission(0, stats);
  assert.deepEqual(generateSideMission(0, stats), m, 'deterministic');
  assert.ok(isSideMission(m));
  assert.equal(sideGoal(m, stats).current, 0);
  const later = { ...stats, [m.counter]: (stats[m.counter] ?? 0) + m.target + 5 };
  assert.equal(sideGoal(m, later).current, m.target, 'capped at target');
  assert.ok(sideGoal(m, stats).rewardCredits > 0);
  assert.equal(sideMissionsClaimed(new Set(['side_0_mine', 'goal_x', 'side_1_scan'])), 2);
  const kinds = new Set(Array.from({ length: 30 }, (_, n) => generateSideMission(n, stats).kind));
  assert.ok(kinds.size >= 5, 'variety');
  assert.equal(isSideMission({ id: 'x' }), false);
});

test('a side mission survives a save round trip', async () => {
  const { normalizeSave, createDefaultSave } = await import('./persistence');
  const mission = generateSideMission(0, createInitialStats());
  const loaded = normalizeSave(JSON.parse(JSON.stringify({ ...createDefaultSave(), sideMission: mission })));
  assert.ok(isSideMission(loaded.sideMission));
  assert.deepEqual(loaded.sideMission, mission);
});
