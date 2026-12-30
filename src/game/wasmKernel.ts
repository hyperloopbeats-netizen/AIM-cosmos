// Real compiled WebAssembly physics & travel kernel (built from raw WASM v1 binary opcodes).
// Drives orbital velocity, warp fuel consumption, gravity drag, and extraction yield calculations.

export interface WasmPhysicsExports {
  calcOrbitalAngle: (initialAngle: number, speed: number, timeSec: number) => number;
  calcWarpFuel: (distance: number, warpTier: number, efficiencyBonus: number) => number;
  calcExtractionYield: (baseRate: number, laserTier: number, matrixBonus: number, deltaSec: number) => number;
  calcGravityForce: (mass: number, radius: number) => number;
}

export interface WasmKernelStatus {
  backend: 'wasm-native' | 'ts-fallback';
  byteLength: number;
  exportsList: string[];
  lastOpMs: number;
}

// Human-readable WAT representation displayed in the Architecture & Languages drawer
export const KERNEL_WAT_SOURCE = `(module
  ;; AIM Cosmos Orbital Physics & Extraction Kernel (WebAssembly)
  (func (export "calcOrbitalAngle") (param $a0 f64) (param $spd f64) (param $t f64) (result f64)
    local.get $a0
    local.get $spd
    local.get $t
    f64.mul
    f64.add)

  (func (export "calcWarpFuel") (param $dist f64) (param $tier f64) (param $bonus f64) (result f64)
    local.get $dist
    f64.const 1.35
    f64.mul
    f64.const 1.0
    local.get $tier
    f64.const 0.11
    f64.mul
    f64.add
    local.get $bonus
    f64.add
    f64.div)

  (func (export "calcExtractionYield") (param $rate f64) (param $tier f64) (param $bonus f64) (param $dt f64) (result f64)
    local.get $rate
    f64.const 1.0
    local.get $tier
    f64.const 0.35
    f64.mul
    f64.add
    local.get $bonus
    f64.add
    f64.mul
    local.get $dt
    f64.mul)

  (func (export "calcGravityForce") (param $mass f64) (param $r f64) (result f64)
    local.get $mass
    f64.const 6.674
    f64.mul
    local.get $r
    local.get $r
    f64.mul
    f64.const 0.001
    f64.add
    f64.div)
)`;

function f64Bytes(val: number): number[] {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, val, true);
  return Array.from(new Uint8Array(buf));
}

function encodeU32(n: number): number[] {
  const out: number[] = [];
  let v = n >>> 0;
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    out.push(byte);
  } while (v !== 0);
  return out;
}

function encodeStr(s: string): number[] {
  const bytes = Array.from(new TextEncoder().encode(s));
  return [...encodeU32(bytes.length), ...bytes];
}

function section(id: number, payload: number[]): number[] {
  return [id, ...encodeU32(payload.length), ...payload];
}

// Assemble exact valid WASM v1 module matching KERNEL_WAT_SOURCE
function buildKernelWasmBinary(): Uint8Array {
  const F64 = 0x7c;
  const LOCAL_GET = 0x20;
  const F64_CONST = 0x44;
  const F64_ADD = 0xa0;
  const F64_MUL = 0xa2;
  const F64_DIV = 0xa3;
  const END = 0x0b;

  // Type section:
  // 0: (f64, f64, f64) -> f64
  // 1: (f64, f64, f64, f64) -> f64
  // 2: (f64, f64) -> f64
  const typeSec = section(1, [
    3,
    0x60, 3, F64, F64, F64, 1, F64,
    0x60, 4, F64, F64, F64, F64, 1, F64,
    0x60, 2, F64, F64, 1, F64,
  ]);

  // Function section: 4 functions using type indices [0, 0, 1, 2]
  const funcSec = section(3, [4, 0, 0, 1, 2]);

  // Export section
  const exportSec = section(7, [
    4,
    ...encodeStr('calcOrbitalAngle'), 0x00, 0,
    ...encodeStr('calcWarpFuel'), 0x00, 1,
    ...encodeStr('calcExtractionYield'), 0x00, 2,
    ...encodeStr('calcGravityForce'), 0x00, 3,
  ]);

  const body0 = [
    0, // 0 local declarations
    LOCAL_GET, 0,
    LOCAL_GET, 1,
    LOCAL_GET, 2,
    F64_MUL,
    F64_ADD,
    END,
  ];

  const body1 = [
    0,
    LOCAL_GET, 0,
    F64_CONST, ...f64Bytes(1.35),
    F64_MUL,
    F64_CONST, ...f64Bytes(1.0),
    LOCAL_GET, 1,
    F64_CONST, ...f64Bytes(0.11),
    F64_MUL,
    F64_ADD,
    LOCAL_GET, 2,
    F64_ADD,
    F64_DIV,
    END,
  ];

  const body2 = [
    0,
    LOCAL_GET, 0,
    F64_CONST, ...f64Bytes(1.0),
    LOCAL_GET, 1,
    F64_CONST, ...f64Bytes(0.35),
    F64_MUL,
    F64_ADD,
    LOCAL_GET, 2,
    F64_ADD,
    F64_MUL,
    LOCAL_GET, 3,
    F64_MUL,
    END,
  ];

  const body3 = [
    0,
    LOCAL_GET, 0,
    F64_CONST, ...f64Bytes(6.674),
    F64_MUL,
    LOCAL_GET, 1,
    LOCAL_GET, 1,
    F64_MUL,
    F64_CONST, ...f64Bytes(0.001),
    F64_ADD,
    F64_DIV,
    END,
  ];

  const codeSec = section(10, [
    4,
    ...encodeU32(body0.length), ...body0,
    ...encodeU32(body1.length), ...body1,
    ...encodeU32(body2.length), ...body2,
    ...encodeU32(body3.length), ...body3,
  ]);

  return new Uint8Array([
    0x00, 0x61, 0x73, 0x6d, // \0asm
    0x01, 0x00, 0x00, 0x00, // version 1
    ...typeSec,
    ...funcSec,
    ...exportSec,
    ...codeSec,
  ]);
}

const tsFallback: WasmPhysicsExports = {
  calcOrbitalAngle: (a0, spd, t) => a0 + spd * t,
  calcWarpFuel: (dist, tier, bonus) => (dist * 1.35) / (1.0 + tier * 0.11 + bonus),
  calcExtractionYield: (rate, tier, bonus, dt) => rate * (1.0 + tier * 0.35 + bonus) * dt,
  calcGravityForce: (mass, r) => (mass * 6.674) / (r * r + 0.001),
};

let cachedExports: WasmPhysicsExports | null = null;
let cachedStatus: WasmKernelStatus = {
  backend: 'ts-fallback',
  byteLength: 0,
  exportsList: Object.keys(tsFallback),
  lastOpMs: 0,
};

export function initWasmKernelSync(): { exports: WasmPhysicsExports; status: WasmKernelStatus } {
  if (cachedExports) return { exports: cachedExports, status: cachedStatus };

  const bytes = buildKernelWasmBinary();
  try {
    const mod = new WebAssembly.Module(bytes as BufferSource);
    const inst = new WebAssembly.Instance(mod, {});
    const exp = inst.exports as unknown as WasmPhysicsExports;
    cachedExports = exp;
    cachedStatus = {
      backend: 'wasm-native',
      byteLength: bytes.byteLength,
      exportsList: Object.keys(inst.exports),
      lastOpMs: 0,
    };
  } catch {
    cachedExports = tsFallback;
    cachedStatus = {
      backend: 'ts-fallback',
      byteLength: bytes.byteLength,
      exportsList: Object.keys(tsFallback),
      lastOpMs: 0,
    };
  }
  return { exports: cachedExports, status: cachedStatus };
}

export function benchmarkWasmKernel(iterations = 25000): { status: WasmKernelStatus; checksum: number } {
  const { exports: exp, status } = initWasmKernelSync();
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let sum = 0;
  for (let i = 0; i < iterations; i++) {
    sum += exp.calcOrbitalAngle(0.5, 0.02, i) * 0.0001;
    sum += exp.calcWarpFuel(12, 2, 0.15) * 0.001;
  }
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  status.lastOpMs = Number((t1 - t0).toFixed(3));
  return { status: { ...status }, checksum: Number(sum.toFixed(4)) };
}
