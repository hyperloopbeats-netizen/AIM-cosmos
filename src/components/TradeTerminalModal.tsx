import { useState } from 'react';
import { Coins, Store, TrendingDown, TrendingUp, X } from 'lucide-react';
import { RESOURCES, type ResourceBag, type ResourceId } from '../game/types';
import type { MarketQuote, SupplyLevel } from '../game/market';

interface TradeTerminalModalProps {
  systemLabel: string;
  /** Faction terms here, in one line, if a faction holds this system. */
  factionNote?: string;
  quotes: MarketQuote[];
  cargo: ResourceBag;
  credits: number;
  cargoFree: number;
  onSell: (id: ResourceId, units: number) => void;
  onBuy: (id: ResourceId, units: number) => void;
  onSellAll: () => void;
  onClose: () => void;
}

const SUPPLY_LABEL: Record<SupplyLevel, { text: string; className: string }> = {
  abundant: { text: 'Mined here', className: 'text-emerald-300' },
  common: { text: 'Common', className: 'text-sky-300' },
  scarce: { text: 'Scarce', className: 'text-amber-300' },
  absent: { text: 'Not mined here', className: 'text-rose-300' },
};

const LOTS = [1, 10, 50];

export function TradeTerminalModal({
  systemLabel,
  factionNote,
  quotes,
  cargo,
  credits,
  cargoFree,
  onSell,
  onBuy,
  onSellAll,
  onClose,
}: TradeTerminalModalProps) {
  const [lot, setLot] = useState(10);
  const held = Object.values(cargo).reduce((a, v) => a + Math.max(0, Math.floor(v)), 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Store className="w-5 h-5 text-amber-300" />
              TRADE TERMINAL · {systemLabel}
            </h2>
            <p className="text-xs text-slate-400">
              Credits: <span className="text-amber-200">{Math.round(credits)}</span>
              {' · '}Cargo free: <span className="text-sky-300">{Math.floor(cargoFree)}</span>
            </p>
            {factionNote && <p className="text-xs text-fuchsia-300">{factionNote}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trade terminal"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-3">
          <p className="text-xs text-slate-300 bg-slate-900/70 border border-slate-700/70 rounded p-3">
            Each system prices goods by what its worlds mine. Buy where a resource is mined, sell where it isn't.
            Selling a lot here lowers the price for a few hours, and buying raises it.
          </p>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 text-xs text-slate-400">
              Lot size
              {LOTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setLot(n)}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    lot === n ? 'border-amber-400 text-amber-200 bg-amber-500/10' : 'border-slate-600 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={held === 0}
              onClick={onSellAll}
              className="px-3 py-1 rounded bg-amber-500/20 border border-amber-400/60 text-amber-100 text-xs flex items-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <Coins className="w-3.5 h-3.5" /> Sell all cargo
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {quotes.map((q) => {
              const meta = RESOURCES.find((r) => r.id === q.id)!;
              const have = Math.floor(cargo[q.id] ?? 0);
              const supply = SUPPLY_LABEL[q.supply];
              const pct = Math.round((q.vsBase - 1) * 100);
              return (
                <div key={q.id} className="flex items-center gap-3 bg-slate-900/60 border border-slate-700/60 rounded px-3 py-2 text-xs">
                  <span className="w-8 font-mono font-semibold" style={{ color: meta.color }}>
                    {meta.symbol}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-slate-100">{meta.name}</div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <span className={supply.className}>{supply.text}</span>
                      <span>·</span>
                      {pct >= 0 ? <TrendingUp className="w-3 h-3 text-rose-300" /> : <TrendingDown className="w-3 h-3 text-emerald-300" />}
                      <span>{pct >= 0 ? `${pct}% over` : `${-pct}% under`} galaxy value</span>
                    </div>
                  </div>
                  <span className="w-12 text-right text-slate-300">x{have}</span>
                  <button
                    type="button"
                    disabled={have === 0 || q.refused}
                    onClick={() => onSell(q.id, lot)}
                    className="w-24 py-1 rounded border border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Sell {q.sell.toFixed(1)}
                  </button>
                  <button
                    type="button"
                    disabled={cargoFree < 1 || credits < q.buy || q.refused}
                    onClick={() => onBuy(q.id, lot)}
                    className="w-24 py-1 rounded border border-sky-500/50 text-sky-200 hover:bg-sky-500/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Buy {q.buy.toFixed(1)}
                  </button>
                </div>
              );
            })}
          </div>
          <p className="text-[10px] text-slate-500">Prices are per unit. A lot of 10 or 50 gets a little worse with each unit as the price moves.</p>
        </div>
      </div>
    </div>
  );
}
