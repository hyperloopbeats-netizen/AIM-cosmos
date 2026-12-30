import { useCallback, useEffect, useState } from 'react';
import { Globe2, Loader2, X } from 'lucide-react';
import type { GalacticBaseRecord } from '../game/galacticMap';
import { RESOURCES, type ResourceBag, type ResourceId } from '../game/types';
import {
  canPay,
  hubApi,
  itemLabel,
  shareableBases,
  type HubIdentity,
  type HubItem,
  type HubMapBase,
  type HubOfferView,
} from '../game/hubClient';

interface HubModalProps {
  identity: HubIdentity | null;
  onIdentity: (id: HubIdentity | null) => void;
  bases: GalacticBaseRecord[];
  systemX: number;
  systemY: number;
  resources: ResourceBag;
  credits: number;
  /** Moves an item in (1) or out (-1) of your hold or credits. */
  onApplyItem: (item: HubItem, sign: 1 | -1, why: string) => void;
  onClose: () => void;
}

const btn = 'px-3 py-1.5 rounded border text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

export function HubModal({ identity, onIdentity, bases, systemX, systemY, resources, credits, onApplyItem, onClose }: HubModalProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offers, setOffers] = useState<HubOfferView[]>([]);
  const [nearby, setNearby] = useState<HubMapBase[]>([]);
  const [mode, setMode] = useState<'sell' | 'buy'>('sell');
  const [resId, setResId] = useState<ResourceId>('ferrite');
  const [amount, setAmount] = useState(20);
  const [price, setPrice] = useState(150);
  const [note, setNote] = useState('');

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }, []);

  const refresh = useCallback(
    (token: string) =>
      run(async () => {
        await hubApi.shareBases(token, shareableBases(bases));
        const [b, m] = await Promise.all([hubApi.board(token), hubApi.map(token, systemX, systemY)]);
        setOffers(b.offers);
        setNearby(m.bases);
      }),
    [run, bases, systemX, systemY]
  );

  useEffect(() => {
    if (identity) void refresh(identity.token);
    // Share and load once when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity?.token]);

  const give: HubItem = mode === 'sell' ? { kind: 'resource', id: resId, amount } : { kind: 'credits', amount: price };
  const want: HubItem = mode === 'sell' ? { kind: 'credits', amount: price } : { kind: 'resource', id: resId, amount };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/70">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col hud-surface rounded-lg border border-slate-600/50 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b hud-divider">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Globe2 className="w-5 h-5 text-indigo-300" />
              GALAXY HUB
            </h2>
            <p className="text-xs text-slate-400">
              {identity ? `You fly as ${identity.callsign}.` : 'Share the galaxy with other commanders: see their bases and trade with them.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {busy && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
            <button type="button" onClick={onClose} aria-label="Close galaxy hub" className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto cosmos-scroll flex flex-col gap-4 text-xs">
          {error && <p className="text-rose-300">{error}</p>}

          {!identity ? (
            <div className="flex flex-col gap-2 text-slate-300">
              <p>
                Joining gives you a callsign. Other commanders then see your bases' names, worlds and sizes on their map, and any offers you post.
                Nothing else from your save leaves this device.
              </p>
              <button
                type="button"
                disabled={busy}
                className={`${btn} self-start bg-indigo-500/20 border-indigo-400/60 text-indigo-100`}
                onClick={() => run(async () => onIdentity(await hubApi.register()))}
              >
                Join the shared galaxy
              </button>
            </div>
          ) : (
            <>
              <section className="grid gap-3 md:grid-cols-[14rem_1fr]">
                <svg viewBox="-100 -100 200 200" className="w-full aspect-square bg-slate-950/70 border border-slate-800 rounded" aria-label="Map of nearby commanders">
                  <circle cx={0} cy={0} r={95} fill="none" stroke="#1e293b" />
                  <circle cx={0} cy={0} r={48} fill="none" stroke="#1e293b" />
                  {bases.map((b) => (
                    <circle key={b.id} cx={((b.systemX - systemX) / 300) * 95} cy={((b.systemY - systemY) / 300) * 95} r={3} fill="#38bdf8" />
                  ))}
                  {nearby.map((b, i) => (
                    <circle key={i} cx={((b.systemX - systemX) / 300) * 95} cy={((b.systemY - systemY) / 300) * 95} r={3} fill="#f472b6">
                      <title>{`${b.name} on ${b.planetName}, ${b.callsign}`}</title>
                    </circle>
                  ))}
                  <circle cx={0} cy={0} r={2.5} fill="#f8fafc" />
                </svg>
                <div>
                  <h3 className="text-slate-200 font-semibold mb-1">Commanders nearby</h3>
                  <p className="text-slate-500 mb-1.5">Pink dots are other commanders' bases within 300 of you, blue dots are yours.</p>
                  {nearby.length === 0 && <p className="text-slate-500">No other bases nearby yet.</p>}
                  {nearby.slice(0, 8).map((b, i) => (
                    <p key={i} className="text-slate-300">
                      <span className="text-slate-100">{b.name}</span> on {b.planetName} ({b.systemName}) · {b.callsign} · {b.distance} away
                      {b.hasWarpGate ? ' · warp gate' : ''}
                    </p>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-slate-200 font-semibold">Trade board</h3>
                  <button type="button" disabled={busy} className={`${btn} bg-slate-800 border-slate-600 text-slate-200`} onClick={() => refresh(identity.token)}>
                    Refresh
                  </button>
                </div>
                {offers.length === 0 && <p className="text-slate-500">No open offers. Post the first one below.</p>}
                <div className="flex flex-col gap-1.5">
                  {offers.map((o) => {
                    const affordable = canPay(o.want, resources, credits);
                    return (
                      <div key={o.id} className="flex items-center justify-between gap-2 bg-slate-900/60 border border-slate-700/60 rounded px-3 py-2">
                        <div className="text-slate-300">
                          <span className="text-slate-100">{o.mine ? 'You' : o.callsign}</span> give {itemLabel(o.give)} for {itemLabel(o.want)}
                          {o.note ? <span className="text-slate-500"> · {o.note}</span> : null}
                        </div>
                        {o.mine ? (
                          <button
                            type="button"
                            disabled={busy}
                            className={`${btn} bg-slate-800 border-slate-600 text-slate-200`}
                            onClick={() =>
                              run(async () => {
                                await hubApi.cancel(identity.token, o.id);
                                setOffers((list) => list.filter((x) => x.id !== o.id));
                              })
                            }
                          >
                            Cancel
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || !affordable}
                            title={affordable ? undefined : `You need ${itemLabel(o.want)}`}
                            className={`${btn} bg-emerald-500/15 border-emerald-400/50 text-emerald-100`}
                            onClick={() =>
                              run(async () => {
                                const r = await hubApi.accept(identity.token, o.id);
                                onApplyItem(r.pay, -1, `Paid ${itemLabel(r.pay)} to ${o.callsign}`);
                                onApplyItem(r.receive, 1, `Got ${itemLabel(r.receive)} from ${o.callsign}`);
                                setOffers((list) => list.filter((x) => x.id !== o.id));
                              })
                            }
                          >
                            Take
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="text-slate-500 mt-1.5">Cancelled offers come back to you. Offers close after 3 days and return what they held.</p>
              </section>

              <section className="bg-slate-900/40 border border-slate-700/60 rounded p-3 flex flex-col gap-2">
                <h3 className="text-slate-200 font-semibold">Post an offer</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={mode} onChange={(e) => setMode(e.target.value as 'sell' | 'buy')} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200">
                    <option value="sell">Sell resources for credits</option>
                    <option value="buy">Post a contract: pay credits for resources</option>
                  </select>
                  <input type="number" min={1} max={500} value={amount} onChange={(e) => setAmount(Math.max(1, Math.min(500, Math.floor(Number(e.target.value) || 1))))} className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200" aria-label="Amount" />
                  <select value={resId} onChange={(e) => setResId(e.target.value as ResourceId)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200" aria-label="Resource">
                    {RESOURCES.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                  <span className="text-slate-400">for</span>
                  <input type="number" min={1} max={50000} value={price} onChange={(e) => setPrice(Math.max(1, Math.min(50000, Math.floor(Number(e.target.value) || 1))))} className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200" aria-label="Credits" />
                  <span className="text-slate-400">credits</span>
                </div>
                <input value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200" />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || !canPay(give, resources, credits)}
                    className={`${btn} bg-indigo-500/20 border-indigo-400/60 text-indigo-100`}
                    onClick={() =>
                      run(async () => {
                        await hubApi.post(identity.token, give, want, note);
                        onApplyItem(give, -1, `Put up ${itemLabel(give)} on the trade board`);
                        setNote('');
                        await refresh(identity.token);
                      })
                    }
                  >
                    Post offer
                  </button>
                  <span className="text-slate-500">
                    {canPay(give, resources, credits) ? `${itemLabel(give)} is held until someone takes it.` : `You need ${itemLabel(give)} to post this.`}
                  </span>
                </div>
              </section>

              <button
                type="button"
                disabled={busy}
                className={`${btn} self-start bg-slate-900 border-slate-700 text-slate-400`}
                onClick={() =>
                  run(async () => {
                    await hubApi.leave(identity.token);
                    onIdentity(null);
                  })
                }
              >
                Leave the shared galaxy (removes your bases and open offers)
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
