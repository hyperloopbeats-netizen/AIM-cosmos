import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { keystoneAt } from '../game/keystones';
import {
  MATRIX_DISCIPLINES,
  MATRIX_SIZE,
  cellId,
  getCellStatus,
  getMatrixCell,
  meetsTask,
} from '../game/matrix';
import type { ResourceBag, ResourceId, ShipStats } from '../game/types';

interface MatrixModalProps {
  unlocked: Set<string>;
  resources: ResourceBag;
  stats: ShipStats;
  onUnlockCell: (row: number, col: number) => void;
  onClose: () => void;
}

export function MatrixModal({
  unlocked,
  resources,
  stats,
  onUnlockCell,
  onClose,
}: MatrixModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selected, setSelected] = useState<{ row: number; col: number }>({ row: 0, col: 0 });
  const [zoom, setZoom] = useState(1); // 1 = full 100x100 overview, 2..4 zoomed
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [filterDisc, setFilterDisc] = useState<string>('All');

  const cell = useMemo(() => getMatrixCell(selected.row, selected.col), [selected.row, selected.col]);
  const status = getCellStatus(selected.row, selected.col, unlocked, stats, resources);
  const taskMet = meetsTask(cell, stats, unlocked.size);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 500;
    canvas.width = size;
    canvas.height = size;
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, size, size);

    const visibleCells = Math.ceil(MATRIX_SIZE / zoom);
    const cellPx = size / visibleCells;

    for (let r = panY; r < Math.min(MATRIX_SIZE, panY + visibleCells); r++) {
      const disc = MATRIX_DISCIPLINES[Math.floor(r / 10) % 10];
      const muted = filterDisc !== 'All' && disc !== filterDisc;

      for (let c = panX; c < Math.min(MATRIX_SIZE, panX + visibleCells); c++) {
        const st = getCellStatus(r, c, unlocked, stats, resources);
        const x = (c - panX) * cellPx;
        const y = (r - panY) * cellPx;

        if (st === 'unlocked') {
          ctx.fillStyle = '#f59e0b';
        } else if (st === 'available') {
          ctx.fillStyle = '#38bdf8';
        } else {
          // Subtle tier gradient so 100x100 matrix structure is legible
          const band = Math.floor(r / 10) % 2;
          const tierTone = Math.floor(Math.hypot(r, c) / 14);
          ctx.fillStyle = band === 0
            ? `rgba(51, 65, 85, ${Math.min(0.65, 0.22 + tierTone * 0.04)})`
            : `rgba(30, 41, 59, ${Math.min(0.65, 0.25 + tierTone * 0.04)})`;
        }

        if (muted) ctx.globalAlpha = 0.2;
        ctx.fillRect(x, y, Math.max(1, cellPx - (cellPx > 4 ? 1 : 0)), Math.max(1, cellPx - (cellPx > 4 ? 1 : 0)));
        if (keystoneAt(r, c) && cellPx >= 4) {
          // Keystones get a ring so they stand out from the flat-bonus nodes.
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = Math.max(1, cellPx / 6);
          ctx.strokeRect(x + 0.5, y + 0.5, cellPx - 2, cellPx - 2);
        }
        ctx.globalAlpha = 1;
      }
    }

    // Selected cell highlight
    const sx = (selected.col - panX) * cellPx;
    const sy = (selected.row - panY) * cellPx;
    if (sx >= 0 && sy >= 0 && sx < size && sy < size) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, sy, Math.max(3, cellPx), Math.max(3, cellPx));
    }
  }, [unlocked, resources, stats, zoom, panX, panY, selected, filterDisc]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const visibleCells = Math.ceil(MATRIX_SIZE / zoom);
    const col = Math.min(99, Math.max(0, panX + Math.floor(((e.clientX - rect.left) / rect.width) * visibleCells)));
    const row = Math.min(99, Math.max(0, panY + Math.floor(((e.clientY - rect.top) / rect.height) * visibleCells)));
    setSelected({ row, col });
  };

  const jumpDiscipline = (disc: string) => {
    setFilterDisc(disc);
    const idx = MATRIX_DISCIPLINES.indexOf(disc as typeof MATRIX_DISCIPLINES[number]);
    if (idx >= 0) {
      setSelected({ row: idx * 10, col: 0 });
      setPanY(Math.min(MATRIX_SIZE - Math.ceil(MATRIX_SIZE / zoom), idx * 10));
      setPanX(0);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="100x100 Items Progression Matrix"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-5xl max-h-[88vh] hud-surface-strong rounded flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-base font-semibold text-white">100×100 Items Matrix</h2>
            <div className="text-xs text-slate-400 font-mono-num">
              {unlocked.size.toLocaleString()} / 10,000 items unlocked · Blue: ready · Amber: mastered
            </div>
          </div>
          <button
            type="button"
            aria-label="Close matrix"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Discipline filter row */}
        <div className="flex items-center gap-1.5 px-5 py-2 border-b hud-divider overflow-x-auto cosmos-scroll">
          <button
            type="button"
            onClick={() => setFilterDisc('All')}
            className={`px-2.5 py-1 text-xs rounded whitespace-nowrap cursor-pointer ${
              filterDisc === 'All' ? 'bg-[#f59e0b] text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            All (10k)
          </button>
          {MATRIX_DISCIPLINES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => jumpDiscipline(d)}
              className={`px-2.5 py-1 text-xs rounded whitespace-nowrap cursor-pointer ${
                filterDisc === d ? 'bg-[#38bdf8] text-[#05080f] font-semibold' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1fr_300px] gap-4 p-5 overflow-y-auto cosmos-scroll">
          <div className="flex flex-col items-center gap-3">
            <canvas
              ref={canvasRef}
              data-testid="matrix-canvas"
              onClick={handleCanvasClick}
              className="w-full max-w-[500px] aspect-square border border-slate-700 rounded cursor-pointer"
            />
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <span>Zoom</span>
              {[1, 2, 4].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => {
                    setZoom(z);
                    const vis = Math.ceil(MATRIX_SIZE / z);
                    setPanX(Math.max(0, Math.min(MATRIX_SIZE - vis, selected.col - Math.floor(vis / 2))));
                    setPanY(Math.max(0, Math.min(MATRIX_SIZE - vis, selected.row - Math.floor(vis / 2))));
                  }}
                  className={`px-2.5 py-1 rounded font-mono-num cursor-pointer ${
                    zoom === z ? 'bg-slate-200 text-slate-950 font-semibold' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {z}×
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setSelected({ row: 0, col: 0 });
                  setPanX(0);
                  setPanY(0);
                }}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer"
              >
                Origin (0,0)
              </button>
            </div>
          </div>

          <aside className="bg-slate-950/75 border border-slate-800 rounded p-4 flex flex-col gap-3">
            <div>
              <div className="text-[11px] font-mono-num text-amber-400">
                {cell.code} · Tier {cell.tier} · {cell.discipline}
              </div>
              <h3 className="font-display text-lg font-semibold text-white mt-0.5">{cell.name}</h3>
            </div>

            {cell.keystoneLabel && (
              <div className="text-xs text-fuchsia-300 font-medium border-t hud-divider pt-3">
                Keystone: {cell.keystoneLabel}
              </div>
            )}
            <div className="text-xs text-sky-300 font-medium border-t hud-divider pt-3">
              Bonus: {cell.bonusLabel}
            </div>

            <div className="text-xs space-y-1 border-t hud-divider pt-3">
              <div className="text-slate-400">Task Prerequisite</div>
              <div className={taskMet ? 'text-emerald-400' : 'text-amber-300'}>
                {cell.taskLabel} {taskMet ? '(Met)' : '(Pending)'}
              </div>
            </div>

            <div className="text-xs space-y-1.5 border-t hud-divider pt-3">
              <div className="text-slate-400">Cost</div>
              {cell.xpCost > 0 && (
                <div className="flex justify-between font-mono-num">
                  <span className="text-slate-300">Research XP</span>
                  <span className={(stats.researchXp ?? 0) >= cell.xpCost ? 'text-emerald-400' : 'text-rose-400'}>
                    {Math.floor(stats.researchXp ?? 0)} / {cell.xpCost}
                  </span>
                </div>
              )}
              {Object.entries(cell.cost).map(([resId, amt]) => {
                const have = resources[resId as ResourceId] ?? 0;
                const ok = have >= (amt ?? 0);
                return (
                  <div key={resId} className="flex justify-between font-mono-num">
                    <span className="capitalize text-slate-300">{resId}</span>
                    <span className={ok ? 'text-emerald-400' : 'text-rose-400'}>
                      {Math.floor(have)} / {amt}
                    </span>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={status !== 'available'}
              onClick={() => onUnlockCell(cell.row, cell.col)}
              className="mt-auto w-full py-2.5 text-xs font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] disabled:bg-slate-800 disabled:text-slate-500 text-[#05080f] transition-colors cursor-pointer"
            >
              {unlocked.has(cellId(cell.row, cell.col))
                ? 'Unlocked'
                : status === 'available'
                ? 'Unlock Item'
                : 'Requirements Locked'}
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}
