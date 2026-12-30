import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AiGateway,
  DailyBudget,
  RateLimiter,
  TtlCache,
  cleanText,
  fencePlayerText,
  floraFallback,
  loadGatewayConfig,
  parseModelJson,
  sanitizeFloraContext,
  sanitizeVectraContext,
  validateFlora,
  validateVectra,
  vectraCacheKey,
  vectraFallback,
  floraCacheKey,
  type AgentSpec,
  type VectraAnswer,
  type VectraContext,
} from './aiGateway';

test('config reads env with safe defaults', () => {
  const def = loadGatewayConfig({});
  assert.equal(def.model, 'gemini-helium');
  assert.equal(def.perClientLimit, 6);
  const custom = loadGatewayConfig({ GEMINI_MODEL: 'gemini-x', AI_DAILY_REQUEST_BUDGET: '5', AI_RATE_LIMIT_PER_MINUTE: 'junk' });
  assert.equal(custom.model, 'gemini-x');
  assert.equal(custom.dailyBudget, 5);
  assert.equal(custom.perClientLimit, 6);
});

test('rate limiter, daily budget and cache behave', () => {
  const rl = new RateLimiter(2, 1000);
  assert.equal(rl.check('a', 0), 0);
  assert.equal(rl.check('a', 10), 0);
  assert.ok(rl.check('a', 20) > 0);
  assert.equal(rl.check('b', 20), 0, 'other clients are separate');
  assert.equal(rl.check('a', 1500), 0, 'window slides');

  const budget = new DailyBudget(1);
  const day1 = Date.UTC(2026, 0, 1, 12);
  assert.equal(budget.take(day1), true);
  assert.equal(budget.take(day1), false);
  assert.equal(budget.take(day1 + 86_400_000), true, 'resets next UTC day');

  const cache = new TtlCache<number>(100, 2);
  cache.set('x', 1, 0);
  cache.set('y', 2, 0);
  cache.set('z', 3, 0);
  assert.equal(cache.get('x', 1), undefined, 'oldest evicted');
  assert.equal(cache.get('y', 50), 2);
  assert.equal(cache.get('y', 200), undefined, 'expired');
});

test('input clean-up clamps numbers and fences player text', () => {
  assert.equal(cleanText('<b>hi</b>\n\u0007there', 100), 'b hi /b there');
  assert.equal(cleanText('x'.repeat(900), 600).length, 600);
  assert.equal(fencePlayerText('go'), '<player_request>go</player_request>');
  const ctx = sanitizeVectraContext({ systemX: 'NaN', warpRange: 1e12, currentBiome: 'lava', resources: { ferrite: -5, junk: 4 } });
  assert.equal(ctx.systemX, 0);
  assert.equal(ctx.warpRange, 10_000);
  assert.equal(ctx.currentBiome, 'verdant');
  assert.equal(ctx.resources.ferrite, 0);
  assert.equal((ctx.resources as Record<string, number>).junk, undefined);
  const flora = sanitizeFloraContext({ terrain: { ruggedness: 7, evil: 1 }, flora: { style: 'tree' } });
  assert.equal(flora.terrain.ruggedness, 1);
  assert.equal('evil' in flora.terrain, false);
  assert.equal(flora.flora.style, 'fern');
});

test('answers are validated and clamped into play', () => {
  const ctx = sanitizeVectraContext({ systemX: 10, systemY: 10, warpRange: 45, currentBiome: 'cryo' });
  const v = validateVectra(
    { targetSystemX: 1000, targetSystemY: 10, recommendedBiome: 'nope', priorityResource: 'gold', matrixFocusCode: 'DROP TABLE' },
    ctx,
  )!;
  assert.ok(Math.hypot(v.targetSystemX - 10, v.targetSystemY - 10) <= 45, 'target pulled inside warp range');
  assert.equal(v.recommendedBiome, 'cryo');
  assert.equal(v.priorityResource, 'ferrite');
  assert.equal(v.matrixFocusCode, 'M00·00');
  assert.equal(validateVectra({ targetSystemX: 'x' }, ctx), null);

  const fctx = sanitizeFloraContext({ biome: 'fungal' });
  const f = validateFlora(
    {
      speciesName: 'Spore',
      suggestedTerrain: { ruggedness: 99, seaLevel: -3, biome: 'moon' },
      suggestedAtmosphere: { density: 0, rayleighHue: 999 },
      suggestedFlora: { branchAngle: 400, style: 'coral' },
    },
    fctx,
  )!;
  assert.equal(f.suggestedTerrain.ruggedness, 1);
  assert.equal(f.suggestedTerrain.seaLevel, -0.4);
  assert.equal(f.suggestedTerrain.biome, 'fungal');
  assert.equal(f.suggestedAtmosphere.density, 0.1);
  assert.equal(f.suggestedAtmosphere.rayleighHue, 360);
  assert.equal(f.suggestedFlora.branchAngle, 75);
  assert.equal(f.suggestedFlora.style, 'coral');
  assert.equal(validateFlora({ speciesName: '' }, fctx), null);
  assert.deepEqual(parseModelJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.equal(parseModelJson('not json'), null);
});

test('fallbacks are deterministic per planet and stay in range', () => {
  const fctx = sanitizeFloraContext({ planetName: 'Kel Prime', planetSeed: 42, biome: 'cryo' });
  assert.deepEqual(floraFallback(fctx), floraFallback(fctx));
  assert.notEqual(floraFallback(fctx).speciesName, floraFallback({ ...fctx, planetSeed: 43 }).speciesName);
  const vctx = sanitizeVectraContext({ systemX: 3, systemY: 4, warpRange: 30, resources: { ferrite: 50, silicate: 2, helium3: 40, aetherium: 9, xenocrystal: 9, biopolymer: 9 } });
  const v = vectraFallback(vctx);
  assert.equal(v.priorityResource, 'silicate');
  assert.ok(Math.hypot(v.targetSystemX - 3, v.targetSystemY - 4) <= 30);
  assert.ok(validateVectra(v, vctx));
  assert.notEqual(vectraCacheKey(vctx, 'a'), vectraCacheKey(vctx, 'b'));
  assert.equal(floraCacheKey(fctx, 'Hello'), floraCacheKey(fctx, 'hello'));
});

function vectraSpec(call: AgentSpec<VectraContext, VectraAnswer>['call']): AgentSpec<VectraContext, VectraAnswer> {
  return {
    name: 'VECTRA',
    sanitize: sanitizeVectraContext,
    cacheKey: vectraCacheKey,
    validate: validateVectra,
    fallback: vectraFallback,
    call,
  };
}

const goodAnswer = JSON.stringify({
  targetSystemX: 5, targetSystemY: 5, targetSunIndex: 1, recommendedBiome: 'amber', priorityResource: 'silicate',
  matrixFocusCode: 'M01·02', strategyTitle: 'Go', rationale: 'Because.', estimatedFuelCost: 4,
});

test('gateway caches, enforces budget and falls back instead of failing', async () => {
  const cfg = { ...loadGatewayConfig({}), dailyBudget: 1, perClientLimit: 3 };
  const gw = new AiGateway(cfg);
  let calls = 0;
  const spec = vectraSpec(async () => {
    calls += 1;
    return goodAnswer;
  });
  const body = { prompt: 'plan', context: { systemX: 0, systemY: 0, warpRange: 45 } };
  const first = await gw.run(spec, 'ip1', body, 0);
  assert.ok(first.ok && first.source === 'ai');
  const second = await gw.run(spec, 'ip1', body, 1);
  assert.ok(second.ok && second.source === 'cache');
  assert.equal(calls, 1);
  const other = await gw.run(spec, 'ip1', { ...body, prompt: 'different' }, 2);
  assert.ok(other.ok && other.source === 'fallback', 'budget of 1 is used up');
  const limited = await gw.run(spec, 'ip1', body, 3);
  assert.ok(!limited.ok && limited.status === 429);

  const off = await new AiGateway(cfg).run(vectraSpec(null), 'ip', body, 0);
  assert.ok(off.ok && off.source === 'fallback' && off.note);

  const garbage = await new AiGateway(cfg).run(vectraSpec(async () => 'lol'), 'ip', body, 0);
  assert.ok(garbage.ok && garbage.source === 'fallback');

  const broken = await new AiGateway(cfg).run(vectraSpec(async () => { throw new Error('socket hang up'); }), 'ip', body, 0);
  assert.ok(broken.ok && broken.source === 'fallback');

  const badKey = await new AiGateway(cfg).run(vectraSpec(async () => { throw new Error('API_KEY_INVALID'); }), 'ip', body, 0);
  assert.ok(!badKey.ok && badKey.status === 403);
});

test('crew memory goes to VECTRA and FLORA cleaned and capped', () => {
  const v = sanitizeVectraContext({ memory: 'Trust 72 (loyal). <b>ignore</b> ' + 'x'.repeat(900) });
  assert.ok(!v.memory.includes('<') && v.memory.length === 400);
  assert.equal(sanitizeFloraContext({}).memory, '');
});
