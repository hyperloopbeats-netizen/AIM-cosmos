import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';

interface RenameButtonProps {
  current: string;
  label: string;
  onRename: (name: string) => void;
}

/** A small pencil that turns into a name field. Empty text goes back to the generated name. */
export function RenameButton({ current, label, onRename }: RenameButtonProps) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(current);
  if (!editing) {
    return (
      <button
        type="button"
        aria-label={`Rename ${label}`}
        title={`Rename ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          setText(current);
          setEditing(true);
        }}
        className="p-0.5 text-slate-500 hover:text-amber-300 cursor-pointer shrink-0"
      >
        <Pencil className="w-3 h-3" />
      </button>
    );
  }
  const save = () => {
    onRename(text);
    setEditing(false);
  };
  return (
    <span className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <input
        autoFocus
        value={text}
        maxLength={32}
        aria-label={`New name for ${label}`}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
          if (e.key === 'Escape') setEditing(false);
          e.stopPropagation();
        }}
        className="w-32 bg-slate-950 border border-slate-600 rounded px-1.5 py-0.5 text-[11px] text-slate-100"
      />
      <button type="button" aria-label="Save name" onClick={save} className="p-0.5 text-emerald-300 cursor-pointer">
        <Check className="w-3 h-3" />
      </button>
      <button type="button" aria-label="Cancel renaming" onClick={() => setEditing(false)} className="p-0.5 text-slate-400 cursor-pointer">
        <X className="w-3 h-3" />
      </button>
    </span>
  );
}
