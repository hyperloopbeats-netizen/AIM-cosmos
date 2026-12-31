import { useRef } from 'react';
interface PauseModalProps {
  systemName: string;
  unlockedCount: number;
  systemsVisited: number;
  onResume: () => void;
  onReset: () => void;
  onTitle: () => void;
  onExportSave: () => void;
  onImportSave: (file: File) => void;
  /** Music on or off, apart from sound effects (extra item E8). */
  musicOn?: boolean;
  onToggleMusic?: () => void;
  /** Controller buttons, shown when one is connected (extra item E9). */
  controllerHelp?: [string, string][];
  /** Graphics quality (extra item I5). */
  quality?: 'auto' | 'low' | 'medium' | 'high';
  qualityNote?: string;
  onQuality?: (q: 'auto' | 'low' | 'medium' | 'high') => void;
}

export function PauseModal({
  systemName,
  unlockedCount,
  systemsVisited,
  onResume,
  onReset,
  onTitle,
  onExportSave,
  onImportSave,
  musicOn,
  onToggleMusic,
  controllerHelp,
  quality,
  qualityNote,
  onQuality,
}: PauseModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  return (
    <div
      role="dialog"
      aria-label="Game Paused"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-sm hud-surface-strong rounded p-6 space-y-5">
        <div>
          <div className="text-[11px] uppercase tracking-widest text-amber-400">Paused</div>
          <h2 className="font-display text-2xl font-semibold text-white mt-1">{systemName}</h2>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="bg-slate-950/80 border border-slate-800 rounded p-3">
            <div className="text-slate-400">Systems Visited</div>
            <div className="font-mono-num text-lg font-semibold text-white">{systemsVisited}</div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded p-3">
            <div className="text-slate-400">Matrix Progress</div>
            <div className="font-mono-num text-lg font-semibold text-amber-400">{unlockedCount}/10k</div>
          </div>
        </div>

        {controllerHelp && (
          <div className="bg-slate-950/80 border border-slate-800 rounded p-3 text-[11px]">
            <div className="text-slate-400 mb-1">Controller</div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
              {controllerHelp.map(([btn, what]) => (
                <div key={btn} className="contents">
                  <span className="text-slate-300">{btn}</span>
                  <span className="text-slate-400">{what}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 text-sm font-semibold rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f] cursor-pointer"
          >
            Resume
          </button>
          {onQuality && quality && (
            <div className="text-xs text-slate-300">
              <div className="flex items-center justify-between mb-1">
                <span>Graphics</span>
                {qualityNote && <span className="text-slate-500">{qualityNote}</span>}
              </div>
              <div className="grid grid-cols-4 gap-1" role="radiogroup" aria-label="Graphics quality">
                {(['auto', 'low', 'medium', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    role="radio"
                    aria-checked={quality === q}
                    onClick={() => onQuality(q)}
                    className={`py-1.5 rounded capitalize cursor-pointer ${quality === q ? 'bg-sky-500 text-[#05080f] font-semibold' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
          {onToggleMusic && (
            <button
              type="button"
              onClick={onToggleMusic}
              aria-pressed={musicOn}
              className="w-full py-2 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              Music: {musicOn ? 'On' : 'Off'}
            </button>
          )}
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            Return to Title
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportSave}
              className="py-2 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              Export Save
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="py-2 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              Import Save
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Import save file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                if (window.confirm('Importing replaces your current progress. Continue?')) onImportSave(file);
              }}
            />
          </div>
          <button
            type="button"
            onClick={onReset}
            className="w-full py-2 text-xs font-medium rounded border border-rose-900/70 hover:bg-rose-950/60 text-rose-300 cursor-pointer"
          >
            Reset Progress
          </button>
        </div>
      </div>
    </div>
  );
}
