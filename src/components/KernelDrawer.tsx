import { useState } from 'react';
import { X, Play } from 'lucide-react';
import { KERNEL_WAT_SOURCE, benchmarkWasmKernel, type WasmKernelStatus } from '../game/wasmKernel';
import { DEFAULT_SHIP_BLUEPRINT, parseShipBlueprint } from '../game/shipDsl';
import { PART_SPECS, blueprintEffect, partUnlocked, unlockLabel } from '../game/shipParts';
import type { UpgradeId } from '../game/types';

interface KernelDrawerProps {
  blueprint: string;
  upgrades: Record<UpgradeId, number>;
  onApplyBlueprint: (next: string) => void;
  onClose: () => void;
}

export function KernelDrawer({ blueprint, upgrades, onApplyBlueprint, onClose }: KernelDrawerProps) {
  const [tab, setTab] = useState<'wasm' | 'dsl' | 'glsl'>('wasm');
  const [draft, setDraft] = useState(blueprint);
  const [bench, setBench] = useState<{ status: WasmKernelStatus; checksum: number }>(() =>
    benchmarkWasmKernel(20000)
  );
  const parsed = parseShipBlueprint(draft);
  const fx = blueprintEffect(parsed.blocks, upgrades);
  const t = fx.totals;
  const signed = (n: number, unit = '') => `${n > 0 ? '+' : ''}${n}${unit}`;
  const statRows: Array<[string, string]> = [
    ['Max hull', signed(fx.delta.maxHull)],
    ['Cargo', signed(fx.delta.cargoCapacity)],
    ['Max fuel', signed(fx.delta.maxFuel)],
    ['Shield', signed(Math.round(fx.delta.shieldRating * 100), '%')],
    ['Scan XP', signed(Math.round(fx.delta.scanMultiplier * 100), '%')],
    ['Warp range', signed(fx.delta.warpRange)],
    ['Mining', signed(Math.round(fx.delta.miningRate * 100), '%')],
    ['Flight fuel', `x${fx.flightFuelMult.toFixed(2)}`],
  ];

  return (
    <section
      aria-label="Multi-Language Kernel and Ship DSL"
      className="fixed top-16 left-4 bottom-24 w-[430px] max-w-[calc(100vw-2rem)] hud-surface-strong rounded z-20 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b hud-divider">
        <div>
          <h2 className="font-display text-sm font-semibold text-white tracking-wide">Multi-Language Core</h2>
          <div className="text-[11px] text-slate-400">WebAssembly · AetherScript DSL · GLSL Shaders</div>
        </div>
        <button
          type="button"
          aria-label="Close kernel panel"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 p-2 bg-slate-950/60 border-b hud-divider">
        {(['wasm', 'dsl', 'glsl'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`py-1.5 text-xs font-medium rounded uppercase cursor-pointer ${
              tab === t ? 'bg-[#f59e0b] text-[#05080f] font-semibold' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {t === 'wasm' ? 'WebAssembly' : t === 'dsl' ? 'Ship DSL' : 'GLSL'}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto cosmos-scroll p-4 space-y-3">
        {tab === 'wasm' && (
          <>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2.5">
                <div className="text-slate-400">Runtime</div>
                <div className="font-mono-num text-emerald-400 font-semibold">{bench.status.backend}</div>
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2.5">
                <div className="text-slate-400">Binary Size</div>
                <div className="font-mono-num text-white font-semibold">{bench.status.byteLength} bytes</div>
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2.5">
                <div className="text-slate-400">20k Physics Cycles</div>
                <div className="font-mono-num text-amber-400 font-semibold">{bench.status.lastOpMs} ms</div>
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2.5">
                <div className="text-slate-400">Checksum</div>
                <div className="font-mono-num text-sky-300 font-semibold">{bench.checksum}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBench(benchmarkWasmKernel(20000))}
              className="w-full py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-sky-300 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run WebAssembly Benchmark
            </button>
            <div className="text-[11px] text-slate-400">Compiled WAT Source (orbital travel, fuel &amp; yield):</div>
            <pre className="text-[10px] leading-relaxed font-mono-num bg-slate-950 border border-slate-800 rounded p-3 text-slate-300 overflow-x-auto">
              {KERNEL_WAT_SOURCE}
            </pre>
          </>
        )}

        {tab === 'dsl' && (
          <>
            <p className="text-xs text-slate-300">
              Each part has mass, power and a job, and together they set the ship's stats. Figures below are the change from the stock ship.
              Heavier ships burn more fuel to launch, land and transfer.
            </p>
            <textarea
              rows={11}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck={false}
              className="w-full font-mono-num text-[11px] bg-slate-950 border border-slate-700 rounded p-2.5 text-amber-200 focus:outline-none focus:border-amber-400"
            />
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2">
                <div className="text-slate-400">Mass</div>
                <div className="font-mono-num text-white">{t.mass} t</div>
              </div>
              <div className={`bg-slate-950/80 border rounded p-2 ${t.powerShare < 1 ? 'border-rose-700' : 'border-slate-800'}`}>
                <div className="text-slate-400">Power</div>
                <div className={`font-mono-num ${t.powerShare < 1 ? 'text-rose-300' : 'text-emerald-300'}`}>
                  {t.powerDrawn} / {t.powerMade}
                </div>
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded p-2">
                <div className="text-slate-400">Parts</div>
                <div className="font-mono-num text-white">{parsed.blocks.length} / 24</div>
              </div>
            </div>
            {t.powerShare < 1 && (
              <div className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-800 rounded p-2">
                Parts draw more power than the ship makes, so powered parts run at {Math.round(t.powerShare * 100)}%. Add solar vanes or a reactor.
              </div>
            )}
            {t.offline.length > 0 && (
              <div className="text-[11px] text-amber-200 bg-amber-950/40 border border-amber-800 rounded p-2">
                Offline until unlocked: {Array.from(new Set(t.offline.map((o) => `${PART_SPECS[o.kind].name} (${o.needs})`))).join(', ')}. They still add mass.
              </div>
            )}
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] bg-slate-950/60 border border-slate-800 rounded p-2">
              {statRows.map(([label, value]) => (
                <div key={label} className="flex justify-between">
                  <span className="text-slate-400">{label}</span>
                  <span className="font-mono-num text-slate-100">{value}</span>
                </div>
              ))}
            </div>
            <details className="text-[11px] text-slate-300">
              <summary className="cursor-pointer text-slate-400">Parts list</summary>
              <ul className="mt-1 space-y-0.5">
                {Object.values(PART_SPECS).map((p) => {
                  const lock = unlockLabel(p.kind);
                  const open = partUnlocked(p.kind, upgrades);
                  return (
                    <li key={p.kind} className="flex justify-between gap-2">
                      <code className="font-mono-num text-amber-200">{p.kind}</code>
                      <span className="text-right">
                        {p.effect}, {p.mass} t, {p.power > 0 ? `+${p.power}` : p.power} power
                        {lock && <span className={open ? ' text-emerald-300' : ' text-slate-500'}> · {open ? 'unlocked' : `needs ${lock}`}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </details>
            {parsed.errors.length > 0 && (
              <div className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-800 rounded p-2">
                {parsed.errors.join(' · ')}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onApplyBlueprint(draft)}
                className="flex-1 py-2 text-xs font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f] cursor-pointer"
              >
                Apply {parsed.blocks.length} Blocks to Ship
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(DEFAULT_SHIP_BLUEPRINT);
                  onApplyBlueprint(DEFAULT_SHIP_BLUEPRINT);
                }}
                className="px-3 py-2 text-xs rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                Reset
              </button>
            </div>
          </>
        )}

        {tab === 'glsl' && (
          <div className="space-y-2.5 text-xs text-slate-300">
            <div className="bg-slate-950/80 border border-slate-800 rounded p-3">
              <div className="font-semibold text-amber-400 mb-1">Star Surface Plasma (Fragment Shader)</div>
              <p className="text-[11px] text-slate-400">
                4-octave 3D fBM granulation driven by <code className="font-mono-num text-sky-300">uTime</code> with Fresnel limb brightening.
              </p>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded p-3">
              <div className="font-semibold text-sky-300 mb-1">Rayleigh &amp; Mie Atmospheric Dome</div>
              <p className="text-[11px] text-slate-400">
                Back-side spherical sky shader blending horizon/zenith scatter, solar disc, drifting cloud deck, stars, and aurora curtains.
              </p>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded p-3">
              <div className="font-semibold text-emerald-400 mb-1">Planetary Atmosphere Rim</div>
              <p className="text-[11px] text-slate-400">
                Additive Fresnel shell wrapping every orbiting 3D world in real time.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
