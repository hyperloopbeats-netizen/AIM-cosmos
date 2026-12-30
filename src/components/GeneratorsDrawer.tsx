import { useState } from 'react';
import { X, Shuffle } from 'lucide-react';
import type {
  AtmosphereConfig,
  BiomeType,
  FloraConfig,
  FloraStyle,
  TerrainConfig,
} from '../game/types';
import {
  BIOME_PALETTES,
  createDefaultAtmosphere,
  createDefaultFlora,
  createDefaultTerrain,
} from '../game/generators';

interface GeneratorsDrawerProps {
  terrain: TerrainConfig;
  atmosphere: AtmosphereConfig;
  flora: FloraConfig;
  onChangeTerrain: (next: TerrainConfig) => void;
  onChangeAtmosphere: (next: AtmosphereConfig) => void;
  onChangeFlora: (next: FloraConfig) => void;
  onSwitchToSurface: () => void;
  onClose: () => void;
}

const BIOMES: BiomeType[] = [
  'obsidian', 'verdant', 'cryo', 'amber', 'pelagic', 'volcanic', 'crystalline', 'fungal',
];
const FLORA_STYLES: FloraStyle[] = ['spindle', 'fern', 'crystalline', 'canopy', 'bulb', 'coral'];

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  suffix = '',
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  suffix?: string;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono-num text-amber-400">{value.toFixed(step < 0.1 ? 2 : 0)}{suffix}</span>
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

export function GeneratorsDrawer({
  terrain,
  atmosphere,
  flora,
  onChangeTerrain,
  onChangeAtmosphere,
  onChangeFlora,
  onSwitchToSurface,
  onClose,
}: GeneratorsDrawerProps) {
  const [tab, setTab] = useState<'terrain' | 'atmosphere' | 'flora'>('terrain');

  return (
    <section
      aria-label="Design Generators"
      className="fixed top-16 left-4 bottom-24 w-84 hud-surface-strong rounded z-20 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b hud-divider">
        <div>
          <h2 className="font-display text-sm font-semibold text-white tracking-wide">Planetary Generators</h2>
          <div className="text-[11px] text-slate-400">Live 3D Terrain, Atmosphere &amp; Flora</div>
        </div>
        <button
          type="button"
          aria-label="Close generators panel"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Interactive segmented tabs */}
      <div className="grid grid-cols-3 gap-1 p-2 bg-slate-950/60 border-b hud-divider">
        {(['terrain', 'atmosphere', 'flora'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer whitespace-nowrap ${
              tab === t ? 'bg-[#f59e0b] text-[#05080f] font-semibold' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {t === 'flora' ? 'Plant Life' : t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto cosmos-scroll p-4 space-y-4">
        {tab === 'terrain' && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-num text-slate-400">Seed #{terrain.seed}</span>
              <button
                type="button"
                onClick={() => onChangeTerrain(createDefaultTerrain(Math.floor(Math.random() * 999999), terrain.biome))}
                className="flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" /> Randomize Terrain
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Biome Palette</span>
              <select
                value={terrain.biome}
                onChange={(e) => onChangeTerrain({ ...terrain, biome: e.target.value as BiomeType })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
              >
                {BIOMES.map((b) => (
                  <option key={b} value={b}>{BIOME_PALETTES[b].label}</option>
                ))}
              </select>
            </label>
            <SliderRow label="Ruggedness" value={terrain.ruggedness} min={0.1} max={1} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, ruggedness: v })} />
            <SliderRow label="Tectonic Ridge" value={terrain.tectonicRidge} min={0} max={1} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, tectonicRidge: v })} />
            <SliderRow label="Crater Density" value={terrain.craterDensity} min={0} max={1} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, craterDensity: v })} />
            <SliderRow label="Terrace Erosion" value={terrain.terraceStrength} min={0} max={1} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, terraceStrength: v })} />
            <SliderRow label="Sea / Lava Level" value={terrain.seaLevel} min={-0.5} max={0.5} step={0.01} onChange={(v) => onChangeTerrain({ ...terrain, seaLevel: v })} />
            <SliderRow label="Elevation Scale" value={terrain.heightScale} min={4} max={26} step={1} suffix="m" onChange={(v) => onChangeTerrain({ ...terrain, heightScale: v })} />
          </>
        )}

        {tab === 'atmosphere' && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-num text-slate-400">Seed #{atmosphere.seed}</span>
              <button
                type="button"
                onClick={() => onChangeAtmosphere(createDefaultAtmosphere(Math.floor(Math.random() * 999999), terrain.biome))}
                className="flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" /> Randomize Sky
              </button>
            </div>
            <SliderRow label="Optical Density" value={atmosphere.density} min={0.1} max={1} step={0.01} onChange={(v) => onChangeAtmosphere({ ...atmosphere, density: v })} />
            <SliderRow label="Rayleigh Sky Hue" value={atmosphere.rayleighHue} min={0} max={360} step={1} suffix="°" onChange={(v) => onChangeAtmosphere({ ...atmosphere, rayleighHue: v })} />
            <SliderRow label="Mie Scatter Hue" value={atmosphere.mieTintHue} min={0} max={360} step={1} suffix="°" onChange={(v) => onChangeAtmosphere({ ...atmosphere, mieTintHue: v })} />
            <SliderRow label="Cloud Cover" value={atmosphere.cloudCover} min={0} max={1} step={0.01} onChange={(v) => onChangeAtmosphere({ ...atmosphere, cloudCover: v })} />
            <SliderRow label="Wind Speed" value={atmosphere.windSpeed} min={0} max={1} step={0.01} onChange={(v) => onChangeAtmosphere({ ...atmosphere, windSpeed: v })} />
            <SliderRow label="Aurora Intensity" value={atmosphere.auroraIntensity} min={0} max={1} step={0.01} onChange={(v) => onChangeAtmosphere({ ...atmosphere, auroraIntensity: v })} />
            <SliderRow label="Pressure" value={atmosphere.pressureAtm} min={0.1} max={3.5} step={0.05} suffix=" atm" onChange={(v) => onChangeAtmosphere({ ...atmosphere, pressureAtm: v })} />
          </>
        )}

        {tab === 'flora' && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-num text-slate-400">Seed #{flora.seed}</span>
              <button
                type="button"
                onClick={() => onChangeFlora(createDefaultFlora(Math.floor(Math.random() * 999999), terrain.biome))}
                className="flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" /> Randomize Flora
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Morphology Style</span>
              <select
                value={flora.style}
                onChange={(e) => onChangeFlora({ ...flora, style: e.target.value as FloraStyle })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white capitalize"
              >
                {FLORA_STYLES.map((st) => (
                  <option key={st} value={st} className="capitalize">{st}</option>
                ))}
              </select>
            </label>
            <SliderRow label="Density" value={flora.density} min={0.05} max={1} step={0.01} onChange={(v) => onChangeFlora({ ...flora, density: v })} />
            <SliderRow label="Branch Angle" value={flora.branchAngle} min={15} max={75} step={1} suffix="°" onChange={(v) => onChangeFlora({ ...flora, branchAngle: v })} />
            <SliderRow label="Height Scale" value={flora.heightScale} min={0.4} max={2.2} step={0.02} suffix="×" onChange={(v) => onChangeFlora({ ...flora, heightScale: v })} />
            <SliderRow label="Bioluminescence" value={flora.bioluminescence} min={0} max={1} step={0.01} onChange={(v) => onChangeFlora({ ...flora, bioluminescence: v })} />
            <SliderRow label="Primary Hue" value={flora.hue} min={0} max={360} step={1} suffix="°" onChange={(v) => onChangeFlora({ ...flora, hue: v })} />
            <SliderRow label="Accent Hue" value={flora.accentHue} min={0} max={360} step={1} suffix="°" onChange={(v) => onChangeFlora({ ...flora, accentHue: v })} />
            <SliderRow label="Spore Drift" value={flora.sporeDrift} min={0} max={1} step={0.01} onChange={(v) => onChangeFlora({ ...flora, sporeDrift: v })} />
          </>
        )}
      </div>

      <div className="p-3 border-t hud-divider">
        <button
          type="button"
          onClick={onSwitchToSurface}
          className="w-full py-2 text-xs font-semibold rounded bg-slate-800 hover:bg-[#f59e0b] hover:text-[#05080f] text-white transition-colors cursor-pointer"
        >
          Inspect on Planet Surface
        </button>
      </div>
    </section>
  );
}
