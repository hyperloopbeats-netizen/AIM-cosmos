import { useState } from 'react';
import { Maximize2, Minimize2, Navigation } from 'lucide-react';
import type { MinimapTelemetry } from '../game/swarmEcology';

interface MinimapProps {
  data?: MinimapTelemetry;
  shipLabel?: string;
  compact?: boolean;
}

export function Minimap({ data, shipLabel = 'AETHER-01', compact = false }: MinimapProps) {
  const [expanded, setExpanded] = useState(false);
  const size = expanded ? 148 : compact ? 74 : 88;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;

  const blips = data?.blips ?? [];
  const shipX = cx + Math.max(-0.92, Math.min(0.92, data?.shipRelX ?? 0)) * (r - 4);
  const shipY = cy + Math.max(-0.92, Math.min(0.92, data?.shipRelY ?? 0)) * (r - 4);

  return (
    <div
      data-testid="surface-minimap"
      className="pointer-events-auto hud-glass rounded-xl p-1.5 flex flex-col items-center gap-1 select-none"
    >
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
          {/* Concentric range rings */}
          <circle cx={cx} cy={cy} r={r} fill="rgba(6, 12, 24, 0.42)" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={r * 0.62} fill="none" stroke="rgba(255,255,255,0.08)" strokeDasharray="2 3" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={r * 0.3} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
          <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
          <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

          {/* Resource, habitat, and parent/baby swarm blips */}
          {blips.map((b, idx) => {
            const bx = cx + Math.max(-0.92, Math.min(0.92, b.x)) * (r - 4);
            const by = cy + Math.max(-0.92, Math.min(0.92, b.y)) * (r - 4);
            if (b.kind === 'resource') {
              return <circle key={idx} cx={bx} cy={by} r={2.2} fill="#fbbf24" opacity={0.92} />;
            }
            if (b.kind === 'resource_secondary') {
              return <circle key={idx} cx={bx} cy={by} r={2.0} fill="#38bdf8" opacity={0.9} />;
            }
            if (b.kind === 'habitat') {
              return <circle key={idx} cx={bx} cy={by} r={3.2} fill="none" stroke="#c084fc" strokeWidth={1.1} opacity={0.85} />;
            }
            if (b.kind === 'parent') {
              return <circle key={idx} cx={bx} cy={by} r={3.2} fill="#fb7185" stroke="#fff" strokeWidth={0.6} />;
            }
            if (b.kind === 'tamed') {
              return <circle key={idx} cx={bx} cy={by} r={2.8} fill="#34d399" stroke="#ecfdf5" strokeWidth={0.5} />;
            }
            // baby
            return <circle key={idx} cx={bx} cy={by} r={1.35} fill="#fda4af" opacity={0.85} />;
          })}

          {/* Ship diamond beacon */}
          <g transform={`translate(${shipX}, ${shipY})`}>
            <polygon points="0,-4.5 4,0 0,4.5 -4,0" fill="#f59e0b" stroke="#fef3c7" strokeWidth="0.8" />
          </g>

          {/* Center player indicator */}
          <circle cx={cx} cy={cy} r={2.6} fill="#ffffff" />
          <circle cx={cx} cy={cy} r={5} fill="none" stroke="rgba(56,189,248,0.55)" strokeWidth="0.8" />
        </svg>

        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-label={expanded ? 'Shrink minimap' : 'Expand minimap'}
          className="absolute top-0 right-0 w-4 h-4 rounded-full bg-slate-950/60 border border-white/15 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
        >
          {expanded ? <Minimize2 className="w-2.5 h-2.5" /> : <Maximize2 className="w-2.5 h-2.5" />}
        </button>
      </div>

      <div className="flex items-center justify-between w-full px-0.5 text-[9px] font-mono-num text-slate-200/90 leading-none">
        <span className="flex items-center gap-0.5 text-amber-300 truncate">
          <Navigation className="w-2.5 h-2.5" />
          {Math.round(data?.shipDistM ?? 0)}m
        </span>
        <span className="text-slate-400">
          ●{data?.resourceCount ?? 0}
        </span>
      </div>

      {expanded && (
        <div className="w-full flex items-center justify-between px-1 pt-0.5 border-t border-white/10 text-[9px] font-mono-num text-slate-300">
          <span className="text-amber-300">◆ {shipLabel}</span>
          <span className="text-rose-300">
            {data?.parentCount ?? 0}P · {data?.babyCount ?? 0}B
          </span>
        </div>
      )}
    </div>
  );
}
