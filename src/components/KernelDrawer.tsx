import { useState } from 'react';
import { X, Play } from 'lucide-react';
import { KERNEL_WAT_SOURCE, benchmarkWasmKernel, type WasmKernelStatus } from '../game/wasmKernel';
import { DEFAULT_SHIP_BLUEPRINT, parseShipBlueprint } from '../game/shipDsl';

interface KernelDrawerProps {
  blueprint: string;
  onApplyBlueprint: (next: string) => void;
  onClose: () => void;
}

export function KernelDrawer({ blueprint, onApplyBlueprint, onClose }: KernelDrawerProps) {
  const [tab, setTab] = useState<'wasm' | 'dsl' | 'glsl'>('wasm');
  const [draft, setDraft] = useState(blueprint);
  const [bench, setBench] = useState<{ status: WasmKernelStatus; checksum: number }>(() =>
    benchmarkWasmKernel(20000)
  );
  const parsed = parseShipBlueprint(draft);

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
              Edit declarative building-block lines to reshape the live 3D attachments mounted on AETHER-01.
            </p>
            <textarea
              rows={11}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck={false}
              className="w-full font-mono-num text-[11px] bg-slate-950 border border-slate-700 rounded p-2.5 text-amber-200 focus:outline-none focus:border-amber-400"
            />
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
