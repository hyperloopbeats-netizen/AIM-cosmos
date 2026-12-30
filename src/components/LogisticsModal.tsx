import { useState } from 'react';
import { Truck, X } from 'lucide-react';
import { RESOURCES, type PlacedStructure, type ResourceBag, type ResourceId } from '../game/types';
import type { GalacticBaseRecord, GalacticLinkEdge } from '../game/galacticMap';
import type { OffPlanetMiningOp } from '../game/miningOps';
import {
  MAX_ROUTES,
  ROUTE_RATE,
  linkBetween,
  servingBase,
  storageCapacity,
  storedTotal,
  type FreightRoute,
  type LogisticsState,
} from '../game/logistics';

interface LogisticsModalProps {
  bases: GalacticBaseRecord[];
  logistics: LogisticsState;
  structures: PlacedStructure[];
  edges: GalacticLinkEdge[];
  miningOps: OffPlanetMiningOp[];
  herePlanetId: string;
  cargo: ResourceBag;
  cargoFree: number;
  onDeposit: (baseId: string, id: ResourceId, units: number) => void;
  onWithdraw: (baseId: string, id: ResourceId, units: number) => void;
  onAddRoute: (fromBaseId: string, toBaseId: string, resourceId: FreightRoute['resourceId']) => void;
  onRemoveRoute: (routeId: string) => void;
  onClose: () => void;
}

const LINK_NAME: Record<GalacticLinkEdge['kind'], string> = { nexus: 'Nexus link', warp_gate: 'Gate pair', subspace: 'Subspace relay' };

export function LogisticsModal({
  bases,
  logistics,
  structures,
  edges,
  miningOps,
  herePlanetId,
  cargo,
  cargoFree,
  onDeposit,
  onWithdraw,
  onAddRoute,
  onRemoveRoute,
  onClose,
}: LogisticsModalProps) {
  const [from, setFrom] = useState(bases[0]?.id ?? '');
  const [to, setTo] = useState(bases[1]?.id ?? '');
  const [res, setRes] = useState<FreightRoute['resourceId']>('any');
  const here = bases.find((b) => b.planetId === herePlanetId);
  const nameOf = (id: string) => bases.find((b) => b.id === id)?.name ?? 'Lost base';
  const waiting = miningOps.filter((o) => o.buffer >= 1);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-emerald-300" />
              FREIGHT · Base storage and routes
            </h2>
            <p className="text-xs text-slate-400">
              Bases: <span className="text-sky-300">{bases.length}</span>
              {' · '}Routes: <span className="text-emerald-300">{logistics.routes.length} / {MAX_ROUTES}</span>
              {' · '}Cargo free: <span className="text-amber-200">{Math.floor(cargoFree)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close freight"
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-4 text-xs">
          <p className="text-slate-300 bg-slate-900/70 border border-slate-700/70 rounded p-3">
            Rig ore stays at the rig until you collect it on that planet. A base in the same system sends haulers that move it into
            the base's storage. Routes carry stored goods between bases joined by a nexus, a gate pair or a subspace relay.
          </p>

          {bases.length === 0 && <p className="text-slate-400">Place a Base Beacon on a planet to start a base and its storage.</p>}

          {here && (
            <section className="bg-slate-900/60 border border-emerald-700/50 rounded p-3">
              <div className="text-slate-100 font-semibold mb-2">You're at {here.name}</div>
              <div className="grid grid-cols-1 gap-1">
                {RESOURCES.map((r) => {
                  const stored = Math.floor(logistics.storage[here.id]?.[r.id] ?? 0);
                  const held = Math.floor(cargo[r.id] ?? 0);
                  if (stored === 0 && held === 0) return null;
                  return (
                    <div key={r.id} className="flex items-center gap-2">
                      <span className="w-24" style={{ color: r.color }}>{r.name}</span>
                      <span className="w-28 text-slate-400">Ship {held} · Base {stored}</span>
                      <button type="button" disabled={held === 0} onClick={() => onDeposit(here.id, r.id, held)}
                        className="px-2 py-0.5 rounded border border-sky-500/50 text-sky-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">
                        Store all
                      </button>
                      <button type="button" disabled={stored === 0 || cargoFree < 1} onClick={() => onWithdraw(here.id, r.id, stored)}
                        className="px-2 py-0.5 rounded border border-emerald-500/50 text-emerald-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">
                        Load all
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {bases.length > 0 && (
            <section>
              <div className="text-slate-400 uppercase text-[10px] tracking-wide mb-1">Storage at each base</div>
              <div className="grid grid-cols-1 gap-1">
                {bases.map((b) => {
                  const cap = storageCapacity(b, structures);
                  const used = storedTotal(logistics.storage[b.id]);
                  const items = Object.entries(logistics.storage[b.id] ?? {})
                    .filter(([, v]) => Math.floor(v ?? 0) > 0)
                    .map(([k, v]) => `${RESOURCES.find((r) => r.id === k)?.symbol ?? k} ${Math.floor(v ?? 0)}`)
                    .join(' · ');
                  return (
                    <div key={b.id} className="bg-slate-900/50 border border-slate-800 rounded px-3 py-1.5 flex justify-between gap-2">
                      <span className="text-slate-200">{b.name} <span className="text-slate-500">({b.systemName})</span></span>
                      <span className="text-slate-400 text-right">{items || 'Empty'} · {Math.floor(used)} / {cap}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {waiting.length > 0 && (
            <section>
              <div className="text-slate-400 uppercase text-[10px] tracking-wide mb-1">Rigs holding ore</div>
              {waiting.map((o) => {
                const sb = servingBase(o, bases);
                return (
                  <div key={o.id} className="flex justify-between border-b border-slate-800/70 py-1">
                    <span className="text-slate-200">{o.planetName}: {Math.floor(o.buffer)} {o.resourceId}</span>
                    <span className={sb ? 'text-emerald-300' : 'text-slate-500'}>{sb ? `Haulers to ${sb.name}` : 'No base in its system'}</span>
                  </div>
                );
              })}
            </section>
          )}

          {bases.length >= 2 && (
            <section>
              <div className="text-slate-400 uppercase text-[10px] tracking-wide mb-1">Freight routes</div>
              {logistics.routes.map((rt) => {
                const link = linkBetween(edges, rt.fromBaseId, rt.toBaseId);
                return (
                  <div key={rt.id} className="flex items-center justify-between gap-2 border-b border-slate-800/70 py-1">
                    <span className="text-slate-200">
                      {nameOf(rt.fromBaseId)} to {nameOf(rt.toBaseId)} · {rt.resourceId === 'any' ? 'largest stock' : rt.resourceId}
                    </span>
                    <span className={link ? 'text-emerald-300' : 'text-amber-300'}>
                      {link ? `${LINK_NAME[link.kind]}, ${Math.round(ROUTE_RATE[link.kind] * 60)} a minute` : 'Waiting for a link'}
                    </span>
                    <button type="button" onClick={() => onRemoveRoute(rt.id)} className="px-2 py-0.5 rounded border border-rose-500/50 text-rose-200 cursor-pointer">
                      Remove
                    </button>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <select value={from} onChange={(e) => setFrom(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200">
                  {bases.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <span className="text-slate-400">to</span>
                <select value={to} onChange={(e) => setTo(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200">
                  {bases.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <select value={res} onChange={(e) => setRes(e.target.value as FreightRoute['resourceId'])} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200">
                  <option value="any">Largest stock</option>
                  {RESOURCES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <button
                  type="button"
                  disabled={!from || !to || from === to || logistics.routes.length >= MAX_ROUTES}
                  onClick={() => onAddRoute(from, to, res)}
                  className="px-3 py-1 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Add route
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
