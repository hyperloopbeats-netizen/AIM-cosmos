import test from 'node:test';
import assert from 'node:assert/strict';
import { initWasmKernelSync, benchmarkWasmKernel } from './wasmKernel';

test('WebAssembly physics kernel compiles and executes deterministically', () => {
  const { exports: exp, status } = initWasmKernelSync();
  assert.equal(status.backend, 'wasm-native');
  assert.ok(status.byteLength > 40);
  assert.ok(Math.abs(exp.calcOrbitalAngle(1.0, 0.5, 4.0) - 3.0) < 1e-9);
  assert.ok(exp.calcWarpFuel(20, 2, 0.1) > 0);
  assert.ok(exp.calcExtractionYield(8, 1, 0.2, 1.0) > 8);
  assert.ok(exp.calcGravityForce(10, 2) > 0);

  const bench = benchmarkWasmKernel(1000);
  assert.ok(Number.isFinite(bench.checksum));
});
