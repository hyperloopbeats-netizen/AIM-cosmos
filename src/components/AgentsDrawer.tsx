import { useState } from 'react';
import { X, Compass, Sprout, Loader2 } from 'lucide-react';
import type {
  AtmosphereConfig,
  FloraAnalysis,
  FloraConfig,
  PlanetInfo,
  ResourceBag,
  ShipStats,
  TerrainConfig,
  VectraRecommendation,
} from '../game/types';

interface AgentsDrawerProps {
  systemX: number;
  systemY: number;
  sunIndex: number;
  planet: PlanetInfo;
  terrain: TerrainConfig;
  atmosphere: AtmosphereConfig;
  flora: FloraConfig;
  resources: ResourceBag;
  stats: ShipStats;
  unlockedCount: number;
  /** Crew memory and trust lines sent with each question (roadmap item 21). */
  vectraMemory?: string;
  floraMemory?: string;
  onPlotCourse: (x: number, y: number, sunIdx: number) => void;
  onApplyFloraPreset: (analysis: FloraAnalysis) => void;
  onClose: () => void;
}

export function AgentsDrawer({
  systemX,
  systemY,
  sunIndex,
  planet,
  terrain,
  atmosphere,
  flora,
  resources,
  stats,
  unlockedCount,
  vectraMemory = '',
  floraMemory = '',
  onPlotCourse,
  onApplyFloraPreset,
  onClose,
}: AgentsDrawerProps) {
  const [activeAgent, setActiveAgent] = useState<'vectra' | 'flora'>('vectra');
  const [vectraPrompt, setVectraPrompt] = useState('');
  const [vectraResult, setVectraResult] = useState<VectraRecommendation | null>(null);
  const [vectraLoading, setVectraLoading] = useState(false);
  const [vectraError, setVectraError] = useState<string | null>(null);

  const [vectraNote, setVectraNote] = useState<string | null>(null);

  const [floraPrompt, setFloraPrompt] = useState('');
  const [floraNote, setFloraNote] = useState<string | null>(null);
  const [floraResult, setFloraResult] = useState<FloraAnalysis | null>(null);
  const [floraLoading, setFloraLoading] = useState(false);
  const [floraError, setFloraError] = useState<string | null>(null);

  const runVectra = async () => {
    setVectraLoading(true);
    setVectraError(null);
    try {
      const resp = await fetch('/api/agents/vectra', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: vectraPrompt,
          context: {
            systemX,
            systemY,
            sunIndex,
            resources,
            fuel: Math.round(stats.fuel),
            warpRange: stats.warpRange,
            unlockedCount,
            memory: vectraMemory,
            currentBiome: terrain.biome,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setVectraError(data?.error || 'VECTRA request failed.');
      } else {
        setVectraResult(data as VectraRecommendation);
        setVectraNote(typeof data?.note === 'string' ? data.note : null);
      }
    } catch {
      setVectraError('Unable to reach VECTRA server route.');
    } finally {
      setVectraLoading(false);
    }
  };

  const runFlora = async () => {
    setFloraLoading(true);
    setFloraError(null);
    try {
      const resp = await fetch('/api/agents/flora', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: floraPrompt,
          context: {
            planetName: planet.name,
            planetSeed: planet.seed,
            biome: terrain.biome,
            tempC: planet.tempC,
            gravityG: planet.gravityG,
            terrain,
            atmosphere,
            memory: floraMemory,
            flora,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setFloraError(data?.error || 'FLORA request failed.');
      } else {
        setFloraResult(data as FloraAnalysis);
        setFloraNote(typeof data?.note === 'string' ? data.note : null);
      }
    } catch {
      setFloraError('Unable to reach FLORA server route.');
    } finally {
      setFloraLoading(false);
    }
  };

  return (
    <section
      aria-label="Shipboard AI Agents"
      className="fixed top-16 right-4 bottom-24 w-96 max-w-[calc(100vw-2rem)] hud-surface-strong rounded z-20 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b hud-divider">
        <div>
          <h2 className="font-display text-sm font-semibold text-white tracking-wide">AI Agents</h2>
          <div className="text-[11px] text-slate-400">VECTRA Astrogation · FLORA Xenobiology</div>
        </div>
        <button
          type="button"
          aria-label="Close AI agents panel"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1 p-2 bg-slate-950/60 border-b hud-divider">
        <button
          type="button"
          onClick={() => setActiveAgent('vectra')}
          className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
            activeAgent === 'vectra' ? 'bg-[#38bdf8] text-[#05080f] font-semibold' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Compass className="w-3.5 h-3.5" /> VECTRA
        </button>
        <button
          type="button"
          onClick={() => setActiveAgent('flora')}
          className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
            activeAgent === 'flora' ? 'bg-[#4ade80] text-[#05080f] font-semibold' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Sprout className="w-3.5 h-3.5" /> FLORA
        </button>
      </div>

      <div className="flex-1 overflow-y-auto cosmos-scroll p-4 space-y-4">
        {activeAgent === 'vectra' ? (
          <>
            <p className="text-xs text-slate-300 leading-relaxed">
              VECTRA evaluates your star coordinates, fuel, cargo, and 100×100 matrix progress to chart your next expedition.
            </p>
            <label className="block space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">Navigation Goal (optional)</span>
              <textarea
                rows={2}
                value={vectraPrompt}
                onChange={(e) => setVectraPrompt(e.target.value)}
                placeholder="e.g. Find rare xenocrystal within jump range to unlock Mining Laser T2"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-xs text-white resize-none focus:outline-none focus:border-sky-400"
              />
            </label>
            <button
              type="button"
              disabled={vectraLoading}
              onClick={runVectra}
              className="w-full py-2 text-xs font-semibold rounded bg-[#38bdf8] hover:bg-[#7dd3fc] disabled:bg-slate-800 disabled:text-slate-400 text-[#05080f] flex items-center justify-center gap-2 cursor-pointer"
            >
              {vectraLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {vectraLoading ? 'Consulting VECTRA…' : 'Consult VECTRA'}
            </button>

            {vectraError && (
              <div role="alert" className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800/70 rounded p-3">
                {vectraError}
              </div>
            )}

            {vectraResult && (
              <div className="bg-slate-950/80 border border-slate-800 rounded p-3 space-y-2.5 text-xs">
                <div className="font-display font-semibold text-white text-sm">{vectraResult.strategyTitle}</div>
                <p className="text-slate-300 leading-relaxed">{vectraResult.rationale}</p>
                {vectraNote && <p className="text-[11px] text-slate-500">{vectraNote}</p>}
                <div className="grid grid-cols-2 gap-2 font-mono-num text-[11px] border-t hud-divider pt-2">
                  <div>
                    <span className="text-slate-400">Target Pixel</span>
                    <div className="text-sky-300">({vectraResult.targetSystemX}, {vectraResult.targetSystemY})</div>
                  </div>
                  <div>
                    <span className="text-slate-400">Priority Ore</span>
                    <div className="text-amber-400 capitalize">{vectraResult.priorityResource}</div>
                  </div>
                  <div>
                    <span className="text-slate-400">Biome</span>
                    <div className="text-slate-200 capitalize">{vectraResult.recommendedBiome}</div>
                  </div>
                  <div>
                    <span className="text-slate-400">Matrix Focus</span>
                    <div className="text-slate-200">{vectraResult.matrixFocusCode}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onPlotCourse(
                      vectraResult.targetSystemX,
                      vectraResult.targetSystemY,
                      Math.abs(vectraResult.targetSunIndex)
                    )
                  }
                  className="w-full py-2 text-xs font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f] cursor-pointer"
                >
                  Plot Course &amp; Warp
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="text-xs text-slate-300 leading-relaxed">
              FLORA studies the active planet to author alien species taxonomy and synthesize a matching 3D Terrain, Atmosphere, and Plant Life preset.
            </p>
            <label className="block space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">Biome Directive (optional)</span>
              <textarea
                rows={2}
                value={floraPrompt}
                onChange={(e) => setFloraPrompt(e.target.value)}
                placeholder="e.g. Bioluminescent twilight archipelago with tall crystalline spires"
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-xs text-white resize-none focus:outline-none focus:border-emerald-400"
              />
            </label>
            <button
              type="button"
              disabled={floraLoading}
              onClick={runFlora}
              className="w-full py-2 text-xs font-semibold rounded bg-[#4ade80] hover:bg-[#86efac] disabled:bg-slate-800 disabled:text-slate-400 text-[#05080f] flex items-center justify-center gap-2 cursor-pointer"
            >
              {floraLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {floraLoading ? 'Synthesizing Ecology…' : 'Consult FLORA'}
            </button>

            {floraError && (
              <div role="alert" className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800/70 rounded p-3">
                {floraError}
              </div>
            )}

            {floraResult && (
              <div className="bg-slate-950/80 border border-slate-800 rounded p-3 space-y-2.5 text-xs">
                <div>
                  <div className="text-[11px] text-emerald-400">{floraResult.taxonomy}</div>
                  <div className="font-display font-semibold text-white text-sm">{floraResult.speciesName}</div>
                </div>
                <p className="text-slate-300 leading-relaxed">{floraResult.fieldLog}</p>
                <p className="text-slate-400 text-[11px] border-t hud-divider pt-2">{floraResult.symbiosisNote}</p>
                {floraNote && <p className="text-[11px] text-slate-500">{floraNote}</p>}
                <button
                  type="button"
                  onClick={() => onApplyFloraPreset(floraResult)}
                  className="w-full py-2 text-xs font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f] cursor-pointer"
                >
                  Apply 3D World Preset
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
