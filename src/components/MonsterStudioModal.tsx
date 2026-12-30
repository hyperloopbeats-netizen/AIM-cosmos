import { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Download,
  FileJson,
  Play,
  Pause,
  RotateCw,
  Shuffle,
  Bookmark,
  Trash2,
} from 'lucide-react';
import {
  ANIMATION_FRAMES,
  MONSTER_TYPES,
  MOVEMENT_AXES_12,
  SPRITE_PALETTES,
  buildSpriteSheetAtlas,
  renderMonsterFrame,
  type MonsterTypeId,
  type SpritePaletteId,
} from '../game/monsterSprites';
import type { PlanetInfo } from '../game/types';

export interface SavedMonsterPreset {
  id: string;
  name: string;
  type: MonsterTypeId;
  seed: number;
  size: number;
  bodyColor: string;
  accentColor: string;
  glowColor: string;
  outline: boolean;
  glow: boolean;
}

const CODEX_KEY = 'aim_cosmos_monster_codex_v1';

function loadCodex(): SavedMonsterPreset[] {
  try {
    const raw = localStorage.getItem(CODEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface MonsterStudioModalProps {
  planet: PlanetInfo;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function MonsterStudioModal({ planet, onClose, onNotify }: MonsterStudioModalProps) {
  const [monsterType, setMonsterType] = useState<MonsterTypeId>('stalker');
  const [axisIndex, setAxisIndex] = useState<number>(11); // ESE 3/4 view reads cleanly on boot
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(true);
  const [autoRotateAxes, setAutoRotateAxes] = useState<boolean>(false);
  const [fps, setFps] = useState<number>(6);
  const [size, setSize] = useState<number>(32);
  const [seed, setSeed] = useState<number>(planet.seed % 9999);
  const [paletteId, setPaletteId] = useState<SpritePaletteId>('void');
  const [bodyColor, setBodyColor] = useState<string>('#3b2f63');
  const [accentColor, setAccentColor] = useState<string>('#a78bfa');
  const [glowColor, setGlowColor] = useState<string>('#38bdf8');
  const [outline, setOutline] = useState<boolean>(true);
  const [glow, setGlow] = useState<boolean>(true);
  const [codex, setCodex] = useState<SavedMonsterPreset[]>(() => loadCodex());

  const previewRef = useRef<HTMLCanvasElement>(null);
  const sheetRef = useRef<HTMLCanvasElement>(null);

  const activeSpec = useMemo(
    () => MONSTER_TYPES.find((m) => m.id === monsterType) ?? MONSTER_TYPES[0],
    [monsterType]
  );
  const activeAxis = MOVEMENT_AXES_12[axisIndex];

  // Animation loop
  useEffect(() => {
    if (!playing && !autoRotateAxes) return;
    const ms = Math.max(80, Math.round(1000 / fps));
    const id = window.setInterval(() => {
      if (playing) setFrameIndex((f) => (f + 1) % ANIMATION_FRAMES.length);
      if (autoRotateAxes) setAxisIndex((a) => (a + 1) % MOVEMENT_AXES_12.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, autoRotateAxes, fps]);

  // Draw crisp single-axis animated preview
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = size;
    canvas.height = size;
    const pixels = renderMonsterFrame({
      type: monsterType,
      axisIndex,
      frameIndex,
      size,
      seed,
      bodyColor,
      accentColor,
      glowColor,
      outline,
      glow,
    });
    const img = new ImageData(new Uint8ClampedArray(pixels), size, size);
    ctx.putImageData(img, 0, 0);
  }, [monsterType, axisIndex, frameIndex, size, seed, bodyColor, accentColor, glowColor, outline, glow]);

  // Build and draw full 12-axis × 4-frame sprite sheet
  const sheetBundle = useMemo(
    () =>
      buildSpriteSheetAtlas({
        type: monsterType,
        size,
        seed,
        bodyColor,
        accentColor,
        glowColor,
        outline,
        glow,
      }),
    [monsterType, size, seed, bodyColor, accentColor, glowColor, outline, glow]
  );

  useEffect(() => {
    const canvas = sheetRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = sheetBundle.atlas.sheetWidth;
    canvas.height = sheetBundle.atlas.sheetHeight;
    const img = new ImageData(
      new Uint8ClampedArray(sheetBundle.pixels),
      sheetBundle.atlas.sheetWidth,
      sheetBundle.atlas.sheetHeight
    );
    ctx.putImageData(img, 0, 0);
  }, [sheetBundle]);

  const applyMonsterType = (id: MonsterTypeId) => {
    const spec = MONSTER_TYPES.find((m) => m.id === id);
    setMonsterType(id);
    if (spec) {
      setBodyColor(spec.defaultBody);
      setAccentColor(spec.defaultAccent);
      setGlowColor(spec.defaultGlow);
    }
  };

  const applyPalette = (pid: SpritePaletteId) => {
    setPaletteId(pid);
    if (pid === 'biome') {
      const biomeColors: Record<string, { body: string; accent: string; glow: string }> = {
        obsidian: { body: '#242936', accent: '#64748b', glow: '#38bdf8' },
        verdant: { body: '#26473a', accent: '#4ade80', glow: '#fde047' },
        cryo: { body: '#1e3a5f', accent: '#67e8f9', glow: '#f0f9ff' },
        amber: { body: '#5c3416', accent: '#f59e0b', glow: '#fef08a' },
        pelagic: { body: '#16384c', accent: '#2dd4bf', glow: '#a5f3fc' },
        volcanic: { body: '#4a1d1f', accent: '#f97316', glow: '#fde047' },
        crystalline: { body: '#312e81', accent: '#a78bfa', glow: '#67e8f9' },
        fungal: { body: '#3b244e', accent: '#e879f9', glow: '#86efac' },
      };
      const pick = biomeColors[planet.biome] ?? SPRITE_PALETTES.biome;
      setBodyColor(pick.body);
      setAccentColor(pick.accent);
      setGlowColor(pick.glow);
    } else {
      const pal = SPRITE_PALETTES[pid];
      setBodyColor(pal.body);
      setAccentColor(pal.accent);
      setGlowColor(pal.glow);
    }
  };

  const handleExportPng = () => {
    const canvas = sheetRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${monsterType}_12axis_${size}px_seed${seed}.png`;
    a.click();
    onNotify(`Exported ${activeSpec.name} 12-axis PNG sprite sheet`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(sheetBundle.atlas, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${monsterType}_12axis_atlas.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${activeSpec.name} atlas JSON metadata`);
  };

  const handleSaveToCodex = () => {
    const entry: SavedMonsterPreset = {
      id: `${monsterType}_${seed}_${Date.now()}`,
      name: `${activeSpec.name} #${seed % 1000}`,
      type: monsterType,
      seed,
      size,
      bodyColor,
      accentColor,
      glowColor,
      outline,
      glow,
    };
    const next = [entry, ...codex].slice(0, 12);
    setCodex(next);
    try {
      localStorage.setItem(CODEX_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    onNotify(`Saved ${entry.name} to Sprite Codex`);
  };

  const handleDeletePreset = (id: string) => {
    const next = codex.filter((c) => c.id !== id);
    setCodex(next);
    try {
      localStorage.setItem(CODEX_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/75">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Monster Sprite Studio
            </h2>
            <p className="text-xs text-slate-400">
              5 monster types · 12 movement axes · 4 animation frames · {sheetBundle.atlas.sheetWidth}×{sheetBundle.atlas.sheetHeight}px sheet
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportPng}
              className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-[#05080f] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download PNG
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5" /> Atlas JSON
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Monster Sprite Studio"
              className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Monster type selector strip */}
        <div className="px-5 py-2.5 border-b hud-divider flex items-center gap-1.5 overflow-x-auto cosmos-scroll">
          {MONSTER_TYPES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => applyMonsterType(m.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                monsterType === m.id
                  ? 'bg-sky-500 text-[#05080f] font-semibold'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto cosmos-scroll grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left column: Live preview + 12-axis compass wheel */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="relative bg-slate-950 rounded-lg border border-slate-700/80 p-4 flex flex-col items-center">
              <div className="w-full flex items-center justify-between text-[11px] text-slate-400 mb-2">
                <span>{activeSpec.name} · {activeSpec.archetype}</span>
                <span className="font-mono-num text-sky-300">
                  {activeAxis.code} ({activeAxis.angleDeg}°) · {ANIMATION_FRAMES[frameIndex]}
                </span>
              </div>
              <div className="w-48 h-48 flex items-center justify-center bg-[radial-gradient(circle_at_50%_60%,rgba(56,189,248,0.12),transparent_68%)] rounded">
                <canvas
                  ref={previewRef}
                  style={{ imageRendering: 'pixelated' }}
                  className="w-44 h-44"
                />
              </div>
              <p className="text-[11px] text-slate-400 text-center mt-1">{activeSpec.summary}</p>
              <div className="mt-3 flex items-center gap-2 flex-wrap justify-center">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotateAxes((r) => !r)}
                  className={`px-3 py-1 rounded text-xs font-medium flex items-center gap-1 cursor-pointer ${
                    autoRotateAxes
                      ? 'bg-emerald-500 text-[#05080f] font-semibold'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" /> Cycle 12 Axes
                </button>
                <button
                  type="button"
                  onClick={() => setSeed(Math.floor(Math.random() * 99999))}
                  className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Seed
                </button>
              </div>
            </div>

            {/* Interactive 12-axis movement compass wheel */}
            <div className="bg-slate-950 rounded-lg border border-slate-700/80 p-3">
              <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                <span className="font-semibold">12 Movement Axes</span>
                <span className="text-[11px] font-mono-num text-slate-400">30° spacing</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {MOVEMENT_AXES_12.map((ax) => (
                  <button
                    key={ax.index}
                    type="button"
                    onClick={() => {
                      setAutoRotateAxes(false);
                      setAxisIndex(ax.index);
                    }}
                    className={`py-1.5 rounded text-[11px] font-mono-num font-semibold cursor-pointer transition-colors ${
                      axisIndex === ax.index
                        ? 'bg-amber-500 text-[#05080f]'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                    title={`${ax.label} (${ax.angleDeg}°)`}
                  >
                    {ax.code}
                  </button>
                ))}
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                {ANIMATION_FRAMES.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setFrameIndex(idx);
                    }}
                    className={`flex-1 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      frameIndex === idx
                        ? 'bg-sky-500 text-[#05080f] font-semibold'
                        : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right column: Settings + full 12×4 sprite sheet + saved codex */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-950 rounded-lg border border-slate-700/80 p-3 flex flex-col gap-2">
                <div className="text-slate-300 font-semibold">Palette & Colors</div>
                <div className="grid grid-cols-3 gap-1">
                  {(Object.keys(SPRITE_PALETTES) as SpritePaletteId[]).map((pid) => (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => applyPalette(pid)}
                      className={`py-1 rounded text-[11px] cursor-pointer ${
                        paletteId === pid
                          ? 'bg-slate-700 text-white font-semibold'
                          : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      {SPRITE_PALETTES[pid].label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-1.5 text-slate-400">
                    Body <input type="color" value={bodyColor} onChange={(e) => setBodyColor(e.target.value)} className="w-6 h-5 bg-transparent cursor-pointer" />
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-400">
                    Accent <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="w-6 h-5 bg-transparent cursor-pointer" />
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-400">
                    Glow <input type="color" value={glowColor} onChange={(e) => setGlowColor(e.target.value)} className="w-6 h-5 bg-transparent cursor-pointer" />
                  </label>
                </div>
              </div>

              <div className="bg-slate-950 rounded-lg border border-slate-700/80 p-3 flex flex-col gap-2">
                <div className="text-slate-300 font-semibold">Sheet & Rendering</div>
                <div className="flex items-center gap-1.5">
                  {[24, 32, 48].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSize(sz)}
                      className={`flex-1 py-1 rounded text-[11px] font-mono-num cursor-pointer ${
                        size === sz ? 'bg-amber-500 text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between text-slate-400">
                  <span>Speed ({fps} FPS)</span>
                  <input
                    type="range"
                    min={2}
                    max={14}
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    className="w-28 accent-sky-400"
                  />
                </label>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={outline} onChange={(e) => setOutline(e.target.checked)} className="accent-amber-400" />
                    Outline
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={glow} onChange={(e) => setGlow(e.target.checked)} className="accent-sky-400" />
                    Glow
                  </label>
                  <button
                    type="button"
                    onClick={handleSaveToCodex}
                    className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-medium flex items-center gap-1 hover:bg-emerald-500/30 cursor-pointer"
                  >
                    <Bookmark className="w-3 h-3" /> Save
                  </button>
                </div>
              </div>
            </div>

            {/* Full 12-axis × 4-frame sprite sheet */}
            <div className="bg-slate-950 rounded-lg border border-slate-700/80 p-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300 mb-2">
                <span className="font-semibold whitespace-nowrap">12×4 Sprite Sheet</span>
                <span className="text-[11px] font-mono-num text-slate-400 whitespace-nowrap">
                  E–ESE · Idle / Stride / Peak / Strike
                </span>
              </div>
              <div className="max-h-72 overflow-auto cosmos-scroll bg-[#060912] rounded p-2 flex justify-center">
                <div className="flex items-start gap-2">
                  <div className="flex flex-col text-[10px] font-mono-num text-slate-400 select-none">
                    {MOVEMENT_AXES_12.map((ax) => (
                      <div
                        key={ax.index}
                        style={{ height: size * 1.5 }}
                        className={`flex items-center pr-1 ${axisIndex === ax.index ? 'text-amber-300 font-bold' : ''}`}
                      >
                        {ax.code}
                      </div>
                    ))}
                  </div>
                  <canvas
                    ref={sheetRef}
                    style={{
                      imageRendering: 'pixelated',
                      width: sheetBundle.atlas.sheetWidth * 1.5,
                      height: sheetBundle.atlas.sheetHeight * 1.5,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Saved Sprite Codex */}
            {codex.length > 0 && (
              <div className="bg-slate-950 rounded-lg border border-slate-700/80 p-3">
                <div className="text-xs font-semibold text-slate-300 mb-2">Saved Codex ({codex.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {codex.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-1.5 bg-slate-900 rounded px-2 py-1 text-[11px] text-slate-200"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMonsterType(c.type);
                          setSeed(c.seed);
                          setSize(c.size);
                          setBodyColor(c.bodyColor);
                          setAccentColor(c.accentColor);
                          setGlowColor(c.glowColor);
                          setOutline(c.outline);
                          setGlow(c.glow);
                        }}
                        className="hover:text-sky-300 cursor-pointer"
                      >
                        {c.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePreset(c.id)}
                        aria-label={`Remove ${c.name}`}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
