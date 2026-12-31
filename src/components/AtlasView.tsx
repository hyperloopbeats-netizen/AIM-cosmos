import { RenameButton } from './RenameButton';
import { useEffect, useRef, useState } from 'react';
import {
  distanceBetweenSystems,
  formatBillions,
  getStarSystem,
  getSunInSystem,
} from '../game/universe';
import { GENERATOR_VERSION } from '../game/worldHierarchy';
import { countSectorDeltas, type WorldDeltaStore } from '../game/deltaStore';
import type { PlanetInfo, StarSystemInfo, SunInfo } from '../game/types';
import type { WarpRoute } from '../game/warpNetwork';
import type { LandingSite } from '../game/landingSites';

interface AtlasViewProps {
  systemX: number;
  systemY: number;
  sunIndex: number;
  planets: PlanetInfo[];
  planetIndex: number;
  fuel: number;
  warpRange: number;
  warpEfficiency: number;
  onJumpToSystem: (x: number, y: number, sunIdx: number) => void;
  /** The same route planner the jump uses, so the cost shown is the cost charged. */
  planRouteTo: (x: number, y: number) => WarpRoute | null;
  /** Transfer fuel to land on a planet in this system, or null for the ship's own planet. */
  transferLabelFor?: (planetIdx: number) => string | null;
  /** Places to set down on a planet; the first is always the home pad. */
  landingSitesFor?: (planetIdx: number) => LandingSite[];
  /** Skim a gas giant for helium-3. */
  onSkim?: (planetIdx: number) => void;
  /** The system's asteroid belt, if it has one. */
  belt?: { label: string; fuel: number; onProspect: () => void } | null;
  onSelectSun: (sunIdx: number) => void;
  onSelectPlanet: (pIdx: number) => void;
  onEnterOrbit: () => void;
  onLandPlanet: (pIdx: number, siteId?: string) => void;
  worldDeltas?: WorldDeltaStore;
  /** Naming discoveries (extra item E7): only worlds you've landed on, scanned or skimmed. */
  canName?: (planetIdx: number) => boolean;
  onRenamePlanet?: (planetIdx: number, name: string) => void;
  onRenameSite?: (planetIdx: number, siteId: string, name: string) => void;
  /** Open the orbital scan for a world (extra item E5). */
  onOrbitalScan?: (planetIdx: number) => void;
  /** Navigation targets (extra item I7). */
  targetKey?: string | null;
  onTargetPlanet?: (planetIdx: number) => void;
  onTargetSystem?: (x: number, y: number, sunIdx: number, name: string) => void;
}

export function AtlasView({
  systemX,
  systemY,
  sunIndex,
  planets,
  planetIndex,
  fuel,
  warpRange,
  warpEfficiency,
  onJumpToSystem,
  planRouteTo,
  transferLabelFor,
  landingSitesFor,
  onSkim,
  belt,
  onSelectSun,
  onSelectPlanet,
  onEnterOrbit,
  onLandPlanet,
  worldDeltas,
  canName,
  onRenamePlanet,
  onRenameSite,
  onOrbitalScan,
  targetKey,
  onTargetPlanet,
  onTargetSystem,
}: AtlasViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [centerX, setCenterX] = useState(systemX);
  const [centerY, setCenterY] = useState(systemY);
  const [pixelScale, setPixelScale] = useState(3); // CSS pixels per star-system pixel
  const [hovered, setHovered] = useState<StarSystemInfo | null>(null);
  const [selected, setSelected] = useState<StarSystemInfo>(() => getStarSystem(systemX, systemY));
  const [sunInput, setSunInput] = useState(String(sunIndex));
  const [sitesOpenFor, setSitesOpenFor] = useState<number | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number; cx: number; cy: number; moved: boolean }>({
    active: false,
    x: 0,
    y: 0,
    cx: 0,
    cy: 0,
    moved: false,
  });

  useEffect(() => {
    setSelected(getStarSystem(systemX, systemY));
    setCenterX(systemX);
    setCenterY(systemY);
  }, [systemX, systemY]);

  useEffect(() => {
    setSunInput(String(sunIndex));
  }, [sunIndex]);

  const currentSun: SunInfo = getSunInSystem(systemX, systemY, sunIndex);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.clientWidth || 1000;
    const h = canvas.clientHeight || 600;
    canvas.width = w;
    canvas.height = h;

    ctx.fillStyle = '#03060c';
    ctx.fillRect(0, 0, w, h);

    // Draw 1 pixel = 1 star system grid across viewport
    const cols = Math.ceil(w / pixelScale);
    const rows = Math.ceil(h / pixelScale);
    const halfC = Math.floor(cols / 2);
    const halfR = Math.floor(rows / 2);

    const step = pixelScale === 1 ? 1 : 1;
    const cellSize = Math.max(1, pixelScale);

    // Render using ImageData for blazing speed at true 1px = 1 system scale
    const img = ctx.createImageData(w, h);
    const buf = img.data;

    for (let gy = 0; gy < rows; gy += step) {
      const sy = Math.round(centerY) + (gy - halfR);
      for (let gx = 0; gx < cols; gx += step) {
        const sx = Math.round(centerX) + (gx - halfC);
        const sys = getStarSystem(sx, sy);

        // Keep deep dark cosmic void contrast with crisp luminous filament clusters
        const bright = sys.density;
        const hashSpark = ((sys.seed >>> 0) % 1000) / 1000;
        const isStarPixel =
          (bright > 0.42 && hashSpark > 0.58) ||
          (bright > 0.68 && hashSpark > 0.32) ||
          hashSpark > 0.965;
        if (!isStarPixel) continue;

        const rHex = parseInt(sys.colorHex.slice(1, 3), 16);
        const gHex = parseInt(sys.colorHex.slice(3, 5), 16);
        const bHex = parseInt(sys.colorHex.slice(5, 7), 16);
        const intensity = Math.min(1, Math.pow(bright, 1.35) * (0.45 + hashSpark * 0.72));
        const alpha = Math.min(255, Math.round(intensity * 255));

        const pyStart = gy * cellSize;
        const pxStart = gx * cellSize;
        const drawSize = cellSize >= 3 ? Math.max(1, cellSize - 1) : cellSize;

        for (let dy = 0; dy < drawSize && pyStart + dy < h; dy++) {
          const rowOff = (pyStart + dy) * w;
          for (let dx = 0; dx < drawSize && pxStart + dx < w; dx++) {
            const idx = (rowOff + pxStart + dx) * 4;
            buf[idx] = Math.round((rHex * alpha) / 255);
            buf[idx + 1] = Math.round((gHex * alpha) / 255);
            buf[idx + 2] = Math.round((bHex * alpha) / 255);
            buf[idx + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // Warp range ring around current player system
    const curPx = (systemX - Math.round(centerX) + halfC) * cellSize + cellSize / 2;
    const curPy = (systemY - Math.round(centerY) + halfR) * cellSize + cellSize / 2;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(curPx, curPy, warpRange * cellSize, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Current ship location reticle
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(curPx - 6, curPy - 6, 12, 12);

    // Selected system marker
    const selPx = (selected.cx - Math.round(centerX) + halfC) * cellSize + cellSize / 2;
    const selPy = (selected.cy - Math.round(centerY) + halfR) * cellSize + cellSize / 2;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(selPx, selPy, 9, 0, Math.PI * 2);
    ctx.stroke();
  }, [centerX, centerY, pixelScale, systemX, systemY, selected, warpRange]);

  const toSystemCoord = (clientX: number, clientY: number): [number, number] => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const cols = Math.ceil(rect.width / pixelScale);
    const rows = Math.ceil(rect.height / pixelScale);
    const gx = Math.floor((clientX - rect.left) / pixelScale);
    const gy = Math.floor((clientY - rect.top) / pixelScale);
    return [Math.round(centerX) + (gx - Math.floor(cols / 2)), Math.round(centerY) + (gy - Math.floor(rows / 2))];
  };

  const dist = distanceBetweenSystems(systemX, systemY, selected.cx, selected.cy);
  const isCurrent = selected.cx === systemX && selected.cy === systemY;
  const route = isCurrent ? null : planRouteTo(selected.cx, selected.cy);
  const estFuel = route?.fuel ?? 0;
  const hopCount = route?.hops.length ?? 0;
  const canWarp = !isCurrent && route !== null && fuel >= estFuel;
  void warpEfficiency;

  return (
    <div className="fixed inset-0 z-10 flex flex-col bg-[#03060c] pt-14 pb-20">
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          data-testid="atlas-canvas"
          className="w-full h-full cursor-crosshair block"
          onPointerDown={(e) => {
            dragRef.current = {
              active: true,
              x: e.clientX,
              y: e.clientY,
              cx: centerX,
              cy: centerY,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            if (dragRef.current.active) {
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
              setCenterX(dragRef.current.cx - dx / pixelScale);
              setCenterY(dragRef.current.cy - dy / pixelScale);
              return;
            }
            const [sx, sy] = toSystemCoord(e.clientX, e.clientY);
            setHovered(getStarSystem(sx, sy));
          }}
          onPointerUp={(e) => {
            const wasClick = !dragRef.current.moved;
            dragRef.current.active = false;
            if (wasClick) {
              const [sx, sy] = toSystemCoord(e.clientX, e.clientY);
              setSelected(getStarSystem(sx, sy));
            }
          }}
          onPointerLeave={() => {
            dragRef.current.active = false;
            setHovered(null);
          }}
          onWheel={(e) => {
            e.preventDefault();
            setPixelScale((s) => Math.max(1, Math.min(8, s + (e.deltaY < 0 ? 1 : -1))));
          }}
        />

        {/* Compact top-left scale readout */}
        <div className="absolute top-3 left-4 hud-surface px-3.5 py-2 rounded text-xs text-slate-300 flex items-center gap-3">
          <span className="font-display text-amber-400 font-semibold">1px = 1 Star System</span>
          <span className="text-slate-500">·</span>
          <span className="font-mono-num">
            {hovered ? `(${hovered.cx}, ${hovered.cy}) · ${formatBillions(hovered.sunCount)} suns` : `Center (${Math.round(centerX)}, ${Math.round(centerY)})`}
          </span>
          <span className="text-slate-500">·</span>
          <label className="flex items-center gap-1.5">
            <span>Scale</span>
            <select
              aria-label="Atlas pixel scale"
              value={pixelScale}
              onChange={(e) => setPixelScale(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-slate-100 font-mono-num"
            >
              <option value={1}>1:1</option>
              <option value={2}>2px</option>
              <option value={3}>3px</option>
              <option value={5}>5px</option>
              <option value={8}>8px</option>
            </select>
          </label>
        </div>

        {/* Right inspector panel (clean single-elevation surface) */}
        <aside className="absolute top-3 right-4 bottom-3 w-76 hud-surface-strong rounded p-4 flex flex-col gap-4 overflow-y-auto cosmos-scroll">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Selected Star System Pixel</div>
            <h2 className="font-display text-lg font-semibold text-white mt-0.5">{selected.name}</h2>
            <div className="text-xs text-slate-400 font-mono-num mt-1">
              ({selected.cx}, {selected.cy}) · Class {selected.dominantClass} · {selected.sectorLabel}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-900/80 border border-slate-800 rounded p-2">
                <div className="text-slate-400">Suns Inside</div>
                <div className="font-mono-num text-amber-400 font-semibold text-sm">{formatBillions(selected.sunCount)}</div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded p-2">
                <div className="text-slate-400">Jump Cost</div>
                <div className="font-mono-num text-sky-300 font-semibold text-sm">
                  {isCurrent ? 'Here' : route ? `${estFuel} fuel${hopCount > 1 ? ` · ${hopCount} hops` : ''}` : 'No route'}
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded p-2">
                <div className="text-slate-400">Age / Temp</div>
                <div className="font-mono-num text-slate-100 font-semibold text-[11px]">
                  {selected.ageGyr ?? '4.6'} Gyr · {selected.temperatureK ?? 5778}K
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded p-2">
                <div className="text-slate-400">Metallicity</div>
                <div className="font-mono-num text-emerald-300 font-semibold text-[11px]">
                  [Fe/H] {selected.metallicity !== undefined ? (selected.metallicity >= 0 ? `+${selected.metallicity}` : selected.metallicity) : '+0.00'} · v{GENERATOR_VERSION}
                </div>
              </div>
            </div>
            {!isCurrent && onTargetSystem && (
              <button
                type="button"
                onClick={() => onTargetSystem(selected.cx, selected.cy, Math.floor(selected.seed % selected.sunCount), selected.name)}
                className="mt-3 w-full py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                {targetKey === `system:${selected.cx}:${selected.cy}` ? 'Targeted' : 'Set as target'}
              </button>
            )}
            {!isCurrent && (
              <button
                type="button"
                disabled={!canWarp}
                onClick={() => onJumpToSystem(selected.cx, selected.cy, Math.floor(selected.seed % selected.sunCount))}
                className="mt-3 w-full py-2 text-xs font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] disabled:bg-slate-800 disabled:text-slate-500 text-[#05080f] transition-colors cursor-pointer"
              >
                {!route
                  ? `Out of Range (${Math.round(dist)}/${warpRange})`
                  : fuel < estFuel
                  ? 'Insufficient Fuel'
                  : hopCount > 1
                  ? `Warp via ${hopCount - 1} base${hopCount > 2 ? 's' : ''}`
                  : 'Warp to System'}
              </button>
            )}
          </div>

          <div className="border-t hud-divider pt-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
              Select Sun (0 – {formatBillions(getStarSystem(systemX, systemY).sunCount)})
            </div>
            <div className="flex gap-1.5">
              <input
                type="number"
                aria-label="Sun index"
                value={sunInput}
                onChange={(e) => setSunInput(e.target.value)}
                className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs font-mono-num text-white"
              />
              <button
                type="button"
                onClick={() => onSelectSun(Math.max(0, Math.trunc(Number(sunInput) || 0)))}
                className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded cursor-pointer whitespace-nowrap"
              >
                Focus
              </button>
              <button
                type="button"
                onClick={() => onSelectSun(Math.floor(Math.random() * getStarSystem(systemX, systemY).sunCount))}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-sky-300 rounded cursor-pointer whitespace-nowrap"
              >
                Rand
              </button>
            </div>
            <div className="mt-2 text-xs text-slate-300 font-mono-num">
              {currentSun.name} · Class {currentSun.spectralClass} · {currentSun.temperatureK}K · {currentSun.planetCount} planets
            </div>
          </div>

          <div className="border-t hud-divider pt-3 flex-1 min-h-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">Orbiting Planets</span>
              <button
                type="button"
                onClick={onEnterOrbit}
                className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                Open 3D Orbit
              </button>
            </div>
            <div className="space-y-1.5">
              {planets.map((p, idx) => (
                <div key={p.id}>
                <div
                  className={`flex items-center justify-between gap-2 p-2 rounded border text-xs ${
                    idx === planetIndex
                      ? 'bg-amber-500/12 border-amber-500/50 text-white'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlanet(idx)}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="font-medium truncate flex items-center gap-1">
                      <span className="truncate">{p.name}</span>
                      {onRenamePlanet && canName?.(idx) && <RenameButton current={p.name} label={p.name} onRename={(n) => onRenamePlanet(idx, n)} />}
                    </div>
                    <div className="text-[11px] text-slate-400 capitalize">
                      {p.worldType === 'gas_giant' ? 'gas giant' : p.worldType === 'moon' ? `moon · ${p.biome}` : p.worldType === 'ocean' ? 'ocean world' : p.biome}
                      {' · '}{p.tempC}°C · {p.worldType === 'gas_giant' ? 'helium3' : p.primaryResource}
                    </div>
                    <div className="text-[10px] font-mono-num text-cyan-300/85 mt-0.5">
                      Tilt {p.axialTiltDeg ?? 18}° · H₂O {(p.waterTableLevel ?? 0) >= 0 ? `+${p.waterTableLevel ?? 0}` : p.waterTableLevel} · {p.scaleMultiplier ?? 20}×
                      {countSectorDeltas(worldDeltas, p.id) > 0 ? ` · Δ${countSectorDeltas(worldDeltas, p.id)}` : ''}
                    </div>
                  </button>
                  {p.worldType === 'gas_giant' && onSkim ? (
                    <button
                      type="button"
                      onClick={() => onSkim(idx)}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-sky-400 hover:text-[#05080f] text-[11px] font-medium transition-colors cursor-pointer shrink-0"
                    >
                      Skim · 3 fuel
                    </button>
                  ) : (
                  <button
                    type="button"
                    onClick={() => onLandPlanet(idx)}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-[#f59e0b] hover:text-[#05080f] text-[11px] font-medium transition-colors cursor-pointer shrink-0"
                  >
                    {transferLabelFor?.(idx) ? `Land · ${transferLabelFor(idx)}` : 'Land'}
                  </button>
                  )}
                  {onTargetPlanet && idx !== planetIndex && (
                    <button
                      type="button"
                      onClick={() => onTargetPlanet(idx)}
                      aria-pressed={targetKey === `planet:${p.id}`}
                      className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer shrink-0 ${targetKey === `planet:${p.id}` ? 'bg-cyan-600 text-white' : 'bg-slate-800 hover:bg-slate-700'}`}
                    >
                      Target
                    </button>
                  )}
                  {onOrbitalScan && p.worldType !== 'gas_giant' && (
                    <button
                      type="button"
                      onClick={() => onOrbitalScan(idx)}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-emerald-700 text-[11px] font-medium cursor-pointer shrink-0"
                    >
                      Scan
                    </button>
                  )}
                  {landingSitesFor && p.worldType !== 'gas_giant' && (
                    <button
                      type="button"
                      onClick={() => setSitesOpenFor(sitesOpenFor === idx ? null : idx)}
                      aria-expanded={sitesOpenFor === idx}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-medium cursor-pointer shrink-0"
                    >
                      Sites
                    </button>
                  )}
                </div>
                {landingSitesFor && sitesOpenFor === idx && (
                  <div className="ml-2 mt-1 space-y-1" aria-label={`Landing sites on ${p.name}`}>
                    {landingSitesFor(idx).map((site) => (
                      <div key={site.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-950/70 border border-slate-800 text-[11px]">
                        <span className="text-slate-300 inline-flex items-center gap-1">
                          {site.label}
                          {onRenameSite && site.kind !== 'home' && canName?.(idx) && (
                            <RenameButton current={site.label} label={site.label} onRename={(n) => onRenameSite(idx, site.id, n)} />
                          )}
                          {site.dir ? ` · ${site.elevationM} m · ${site.slopeDeg}° slopes` : ' · your pad as generated'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSitesOpenFor(null);
                            onLandPlanet(idx, site.id);
                          }}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-[#f59e0b] hover:text-[#05080f] cursor-pointer"
                        >
                          Land here
                        </button>
                      </div>
                    ))}
                    {landingSitesFor(idx).length === 1 && (
                      <div className="text-[10px] text-slate-500 px-2">Your base is here, so you always land at your pad.</div>
                    )}
                  </div>
                )}
                </div>
              ))}
              {belt && (
                <div className="flex items-center justify-between gap-2 p-2 rounded border border-slate-800 bg-slate-900/60 text-xs text-slate-300">
                  <div>
                    <div className="font-medium">{belt.label}</div>
                    <div className="text-[11px] text-slate-400">Asteroid belt · ferrite, silicate, xenocrystal</div>
                  </div>
                  <button
                    type="button"
                    onClick={belt.onProspect}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-[#f59e0b] hover:text-[#05080f] text-[11px] font-medium cursor-pointer shrink-0"
                  >
                    Prospect · {belt.fuel} fuel
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
