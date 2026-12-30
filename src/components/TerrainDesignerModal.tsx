import { useEffect, useRef, useState } from 'react';
import { X, Shuffle, RotateCcw } from 'lucide-react';
import type { AtmosphereConfig, BiomeType, FloraConfig, FloraStyle, TerrainConfig } from '../game/types';
import {
  BIOME_PALETTES,
  SCULPT_GRID_SIZE,
  TERRAIN_PRESETS,
  applySculptBrush,
  createDefaultAtmosphere,
  createDefaultFlora,
  createDefaultTerrain,
  createEmptySculptGrid,
  sampleTerrainHeight,
  type SculptBrushMode,
} from '../game/generators';

interface TerrainDesignerModalProps {
  planetName: string;
  terrain: TerrainConfig;
  atmosphere: AtmosphereConfig;
  flora: FloraConfig;
  onChangeTerrain: (next: TerrainConfig) => void;
  onChangeAtmosphere: (next: AtmosphereConfig) => void;
  onChangeFlora: (next: FloraConfig) => void;
  onInspectSurface: () => void;
  onClose: () => void;
}

const BIOMES: BiomeType[] = [
  'obsidian', 'verdant', 'cryo', 'amber', 'pelagic', 'volcanic', 'crystalline', 'fungal',
];
const FLORA_STYLES: FloraStyle[] = ['spindle', 'fern', 'crystalline', 'canopy', 'bulb', 'coral'];
const BRUSHES: Array<{ id: SculptBrushMode; label: string }> = [
  { id: 'raise', label: 'Raise' },
  { id: 'lower', label: 'Lower' },
  { id: 'flatten', label: 'Flatten' },
  { id: 'ridge', label: 'Ridge' },
  { id: 'crater', label: 'Crater' },
  { id: 'smooth', label: 'Smooth' },
];

function Slider({
  label,
  value,
  min,
  max,
  step,
  suffix = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono-num text-amber-400">{value.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}{suffix}</span>
      </div>
      <input
        type="range"
        className="cosmos-range w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function TerrainDesignerModal({
  planetName,
  terrain,
  atmosphere,
  flora,
  onChangeTerrain,
  onChangeAtmosphere,
  onChangeFlora,
  onInspectSurface,
  onClose,
}: TerrainDesignerModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintingRef = useRef(false);
  const [tab, setTab] = useState<'sculpt' | 'atmosphere' | 'flora'>('sculpt');
  const [brush, setBrush] = useState<SculptBrushMode>('raise');
  const [radius, setRadius] = useState(3.4);
  const [strength, setStrength] = useState(2.2);

  // Render live top-down elevation + contour heightmap canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || tab !== 'sculpt') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 256;
    canvas.width = size;
    canvas.height = size;
    const img = ctx.createImageData(size, size);
    const pal = BIOME_PALETTES[terrain.biome];
    const cLow = hexToRgb(pal.groundLow);
    const cMid = hexToRgb(pal.groundMid);
    const cHigh = hexToRgb(pal.groundHigh);
    const cPeak = hexToRgb(pal.groundPeak);
    const cWater = hexToRgb(pal.waterHex);
    const seaY = terrain.seaLevel * terrain.heightScale - 0.9;

    const step = 2;
    for (let py = 0; py < size; py += step) {
      const wz = (py / (size - 1)) * 160 - 80;
      for (let px = 0; px < size; px += step) {
        const wx = (px / (size - 1)) * 160 - 80;
        const h = sampleTerrainHeight(wx, wz, terrain);
        let r = 0, g = 0, b = 0;
        if (h < seaY && seaY > -4.2) {
          [r, g, b] = cWater;
        } else {
          const t = Math.max(0, Math.min(1, (h + terrain.heightScale * 0.45) / (terrain.heightScale * 1.15)));
          if (t < 0.33) {
            const u = t / 0.33;
            r = cLow[0] + (cMid[0] - cLow[0]) * u;
            g = cLow[1] + (cMid[1] - cLow[1]) * u;
            b = cLow[2] + (cMid[2] - cLow[2]) * u;
          } else if (t < 0.72) {
            const u = (t - 0.33) / 0.39;
            r = cMid[0] + (cHigh[0] - cMid[0]) * u;
            g = cMid[1] + (cHigh[1] - cMid[1]) * u;
            b = cMid[2] + (cHigh[2] - cMid[2]) * u;
          } else {
            const u = (t - 0.72) / 0.28;
            r = cHigh[0] + (cPeak[0] - cHigh[0]) * u;
            g = cHigh[1] + (cPeak[1] - cHigh[1]) * u;
            b = cHigh[2] + (cPeak[2] - cHigh[2]) * u;
          }
          // Subtle topographic contour rings
          const contour = Math.abs((h / 2.2) - Math.round(h / 2.2));
          if (contour < 0.08) {
            r *= 0.72;
            g *= 0.72;
            b *= 0.72;
          }
        }
        for (let dy = 0; dy < step; dy++) {
          for (let dx = 0; dx < step; dx++) {
            const idx = ((py + dy) * size + (px + dx)) * 4;
            img.data[idx] = r;
            img.data[idx + 1] = g;
            img.data[idx + 2] = b;
            img.data[idx + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // Draw AETHER-01 landing clearing marker
    const shipX = (0.5) * size;
    const shipY = ((-4.5 + 80) / 160) * size;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(shipX, shipY, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AETHER-01', shipX, shipY + 24);
  }, [terrain, tab]);

  const paintAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const nz = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const nextGrid = applySculptBrush(terrain.sculptGrid, nx, nz, brush, radius, strength);
    onChangeTerrain({ ...terrain, sculptGrid: nextGrid });
  };

  return (
    <div
      role="dialog"
      aria-label="Terrain Designer"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-4xl max-h-[88vh] hud-surface-strong rounded flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Terrain Designer</h2>
            <div className="text-xs text-slate-400">
              {planetName} · Paint directly onto the {SCULPT_GRID_SIZE}×{SCULPT_GRID_SIZE} elevation map for live 3D terraforming
            </div>
          </div>
          <button
            type="button"
            aria-label="Close terrain designer"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex items-center gap-1.5 px-5 py-2 border-b hud-divider">
          {([
            ['sculpt', 'Terrain & Sculpt'],
            ['atmosphere', 'Atmosphere'],
            ['flora', 'Plant Life'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                tab === id ? 'bg-[#f59e0b] text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto cosmos-scroll p-5">
          {tab === 'sculpt' && (
            <div className="grid grid-cols-1 md:grid-cols-[310px_1fr] gap-5">
              {/* Interactive heightmap sculpting canvas */}
              <div className="flex flex-col gap-3">
                <canvas
                  ref={canvasRef}
                  data-testid="terrain-sculpt-canvas"
                  onPointerDown={(e) => {
                    paintingRef.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    paintAt(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (paintingRef.current) paintAt(e.clientX, e.clientY);
                  }}
                  onPointerUp={() => {
                    paintingRef.current = false;
                  }}
                  onPointerCancel={() => {
                    paintingRef.current = false;
                  }}
                  className="w-full max-w-[310px] aspect-square rounded border border-slate-600/60 cursor-crosshair touch-none"
                />

                <div className="grid grid-cols-3 gap-1.5">
                  {BRUSHES.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBrush(b.id)}
                      className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                        brush === b.id ? 'bg-[#38bdf8] text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5 bg-slate-950/60 border border-slate-800 rounded p-3">
                  <Slider label="Brush Radius" value={radius} min={1.2} max={7} step={0.2} onChange={setRadius} />
                  <Slider label="Brush Strength" value={strength} min={0.5} max={4.5} step={0.1} onChange={setStrength} />
                  <button
                    type="button"
                    onClick={() => onChangeTerrain({ ...terrain, sculptGrid: createEmptySculptGrid() })}
                    className="w-full py-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 rounded flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset Sculpt Layer
                  </button>
                </div>
              </div>

              {/* Procedural controls & preset templates */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-white">Landscape Presets</span>
                    <button
                      type="button"
                      onClick={() => onChangeTerrain(createDefaultTerrain(Math.floor(Math.random() * 999999), terrain.biome))}
                      className="flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" /> New Seed
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {TERRAIN_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onChangeTerrain({ ...terrain, ...p.patch })}
                        className="px-2.5 py-1.5 text-xs rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-white mb-2">Biome Palette</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {BIOMES.map((b) => {
                      const pal = BIOME_PALETTES[b];
                      return (
                        <button
                          key={b}
                          type="button"
                          onClick={() => onChangeTerrain({ ...terrain, biome: b })}
                          className={`px-2 py-1.5 rounded text-left text-[11px] border cursor-pointer flex items-center gap-1.5 ${
                            terrain.biome === b
                              ? 'border-amber-400 bg-slate-800 text-white font-semibold'
                              : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: pal.accentHex }} />
                          <span className="truncate">{pal.label.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3 border-t hud-divider pt-3">
                  <Slider label="Ruggedness" value={terrain.ruggedness} min={0.1} max={1} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, ruggedness: v })} />
                  <Slider label="Tectonic Ridge" value={terrain.tectonicRidge} min={0} max={1} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, tectonicRidge: v })} />
                  <Slider label="Crater Density" value={terrain.craterDensity} min={0} max={1} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, craterDensity: v })} />
                  <Slider label="Terrace Erosion" value={terrain.terraceStrength} min={0} max={1} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, terraceStrength: v })} />
                  <Slider label="Sea / Lava Level" value={terrain.seaLevel} min={-0.5} max={0.5} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, seaLevel: v })} />
                  <Slider label="Elevation Scale" value={terrain.heightScale} min={4} max={26} step={1} suffix="m" onChange={(v) => onChangeTerrain({ ...terrain, heightScale: v })} />
                </div>
              </div>
            </div>
          )}

          {tab === 'atmosphere' && (
            <div className="space-y-4 max-w-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono-num text-slate-400">Sky Seed #{atmosphere.seed}</span>
                <button
                  type="button"
                  onClick={() => onChangeAtmosphere(createDefaultAtmosphere(Math.floor(Math.random() * 999999), terrain.biome))}
                  className="flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Randomize Sky
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Slider label="Optical Density" value={atmosphere.density} min={0.1} max={1} step={0.01} onChange={(v) => onChangeAtmosphere({ ...atmosphere, density: v })} />
                <Slider label="Rayleigh Sky Hue" value={atmosphere.rayleighHue} min={0} max={360} step={1} suffix="°" onChange={(v) => onChangeAtmosphere({ ...atmosphere, rayleighHue: v })} />
                <Slider label="Mie Scatter Hue" value={atmosphere.mieTintHue} min={0} max={360} step={1} suffix="°" onChange={(v) => onChangeAtmosphere({ ...atmosphere, mieTintHue: v })} />
                <Slider label="Cloud Cover" value={atmosphere.cloudCover} min={0} max={1} step={0.01} onChange={(v) => onChangeAtmosphere({ ...atmosphere, cloudCover: v })} />
                <Slider label="Aurora Intensity" value={atmosphere.auroraIntensity} min={0} max={1} step={0.01} onChange={(v) => onChangeAtmosphere({ ...atmosphere, auroraIntensity: v })} />
                <Slider label="Wind Speed" value={atmosphere.windSpeed} min={0} max={1} step={0.01} onChange={(v) => onChangeAtmosphere({ ...atmosphere, windSpeed: v })} />
              </div>
            </div>
          )}

          {tab === 'flora' && (
            <div className="space-y-4 max-w-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono-num text-slate-400">Flora Seed #{flora.seed}</span>
                <button
                  type="button"
                  onClick={() => onChangeFlora(createDefaultFlora(Math.floor(Math.random() * 999999), terrain.biome))}
                  className="flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Randomize Flora
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FLORA_STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onChangeFlora({ ...flora, style: st })}
                    className={`px-3 py-1.5 text-xs rounded capitalize cursor-pointer ${
                      flora.style === st ? 'bg-[#4ade80] text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Slider label="Density" value={flora.density} min={0.05} max={1} step={0.01} onChange={(v) => onChangeFlora({ ...flora, density: v })} />
                <Slider label="Branch Angle" value={flora.branchAngle} min={15} max={75} step={1} suffix="°" onChange={(v) => onChangeFlora({ ...flora, branchAngle: v })} />
                <Slider label="Height Scale" value={flora.heightScale} min={0.4} max={2.2} step={0.02} suffix="×" onChange={(v) => onChangeFlora({ ...flora, heightScale: v })} />
                <Slider label="Bioluminescence" value={flora.bioluminescence} min={0} max={1} step={0.01} onChange={(v) => onChangeFlora({ ...flora, bioluminescence: v })} />
                <Slider label="Primary Hue" value={flora.hue} min={0} max={360} step={1} suffix="°" onChange={(v) => onChangeFlora({ ...flora, hue: v })} />
                <Slider label="Accent Hue" value={flora.accentHue} min={0} max={360} step={1} suffix="°" onChange={(v) => onChangeFlora({ ...flora, accentHue: v })} />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t hud-divider bg-slate-950/60">
          <div className="text-[11px] text-slate-400">
            Changes sync immediately to the live 3D planet, flora, ore nodes &amp; structures.
          </div>
          <button
            type="button"
            onClick={onInspectSurface}
            className="px-4 py-2 text-xs font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f] cursor-pointer"
          >
            Walk on Sculpted Surface
          </button>
        </div>
      </div>
    </div>
  );
}
