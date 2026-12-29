import { useEffect, useState } from 'react';
import { X, CalendarClock, Percent, Wallet, ShieldCheck } from 'lucide-react';
import type { Club, Player, TransferBid, TransferPackage } from '../types/game';
import {
  computeIncomingBuyerAcceptancePct,
  getPackageAnnualWageShareM,
  getPackageHeadlineTotal,
  normalizeTransferPackage,
  roundFee,
} from '../engine/transfers';
import { formatCurrency } from '../utils/format';
import { ClubCrest } from './shared/ClubCrest';
import { PlayerAvatar } from './shared/PlayerAvatar';

interface IncomingBidModalProps {
  open: boolean;
  bid: TransferBid | null;
  player: Player | null;
  buyerClub: Club | undefined;
  onClose: () => void;
  onCounter: (bidId: string, pkg: TransferPackage) => void;
  onAccept: (bidId: string) => void;
  onReject: (bidId: string) => void;
}

const LIKELIHOOD_STYLES = {
  emerald: { text: 'text-emerald-300', bar: 'bg-emerald-500', pill: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300' },
  sky: { text: 'text-sky-300', bar: 'bg-sky-500', pill: 'border-sky-500/40 bg-sky-500/12 text-sky-300' },
  amber: { text: 'text-amber-300', bar: 'bg-amber-500', pill: 'border-amber-500/40 bg-amber-500/12 text-amber-300' },
  rose: { text: 'text-rose-300', bar: 'bg-rose-500', pill: 'border-rose-500/40 bg-rose-500/12 text-rose-300' },
} as const;

export function IncomingBidModal({
  open,
  bid,
  player,
  buyerClub,
  onClose,
  onCounter,
  onAccept,
  onReject,
}: IncomingBidModalProps) {
  const [upfront, setUpfront] = useState(0);
  const [installments, setInstallments] = useState(0);
  const [appAddOn, setAppAddOn] = useState(0);
  const [goalAddOn, setGoalAddOn] = useState(0);
  const [promoAddOn, setPromoAddOn] = useState(0);
  const [sellOnPct, setSellOnPct] = useState(10);
  const [loanBack, setLoanBack] = useState(false);
  const [wageSharePct, setWageSharePct] = useState(0);

  useEffect(() => {
    if (!bid || !player) return;
    const base = bid.amount;
    setUpfront(bid.upfrontFee ?? roundFee(base * 0.92));
    setInstallments(bid.installments ?? roundFee(base * 0.16));
    setAppAddOn(bid.appearanceAddOn ?? roundFee(base * 0.08));
    setGoalAddOn(bid.goalAddOn ?? roundFee(base * 0.06));
    setPromoAddOn(bid.promotionAddOn ?? 0);
    setSellOnPct(bid.sellOnPct ?? (player.age <= 24 ? 15 : 5));
    setLoanBack(Boolean(bid.loanBack));
    setWageSharePct(bid.wageSharePct ?? 0);
  }, [bid?.id, bid?.counterCount]);

  if (!open || !bid || !player || !buyerClub) return null;

  const initialAmount = bid.initialAmount ?? bid.amount;
  const maxPatience = bid.maxPatience ?? 3;
  const curPatience = bid.patience ?? maxPatience;
  const locked = curPatience <= 0 || (bid.counterCount ?? 0) >= 3;

  const totalAddOns = roundFee(appAddOn + goalAddOn + promoAddOn);
  const currentPkg = normalizeTransferPackage({
    upfrontFee: upfront,
    installments,
    addOns: totalAddOns,
    appearanceAddOn: appAddOn,
    goalAddOn: goalAddOn,
    promotionAddOn: promoAddOn,
    sellOnPct,
    loanBack,
    wageSharePct,
  });
  const headline = getPackageHeadlineTotal(currentPkg);
  const evalRes = computeIncomingBuyerAcceptancePct({
    counterPkg: currentPkg,
    initialAmount,
    buyer: buyerClub,
    player,
  });
  const tone = LIKELIHOOD_STYLES[evalRes.tone];
  const wageCostM = getPackageAnnualWageShareM(player, wageSharePct);
  const sliderMax = Math.max(20, Math.ceil(Math.max(player.marketValue * 1.8, initialAmount * 1.8)));
  const addOnMax = Math.max(5, Math.ceil(Math.max(player.marketValue, initialAmount) * 0.4));

  const rounds = bid.rounds ?? [
    {
      actor: 'buyer' as const,
      action: 'offer' as const,
      amount: bid.amount,
      message: bid.message || `${buyerClub.name} submitted €${bid.amount.toFixed(1)}M.`,
      week: bid.week,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-700/80 bg-[#0d121a] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 bg-[#111722] px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <PlayerAvatar player={player} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-display text-xl font-bold text-zinc-100">
                  Incoming · {player.name}
                </h2>
                <span className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#0b1017] px-2 py-0.5 text-[11px] text-zinc-200">
                  <ClubCrest club={buyerClub} size="sm" />
                  {buyerClub.name}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400 tabular-nums">
                <span>Bid <strong className="text-emerald-400">{formatCurrency(bid.amount)}</strong></span>
                <span>·</span>
                <span>Value {formatCurrency(player.marketValue)}</span>
                <span>·</span>
                <span>{player.position} · {player.age}y · {player.overall} OVR</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Close incoming offer modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 bg-[#0b1017] px-5 py-2 text-xs">
          <span className="text-zinc-400">
            85% of net cash reinvested into transfer budget
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-zinc-500">Buyer Patience</span>
            <div className="flex gap-1">
              {Array.from({ length: maxPatience }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2 w-4 rounded-sm ${
                    i < curPatience ? (curPatience === 1 ? 'bg-rose-500' : 'bg-sky-500') : 'bg-zinc-800'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono text-[10px] text-zinc-400 tabular-nums">{curPatience}/{maxPatience}</span>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          <div className="space-y-3 border-b border-zinc-800 p-5 lg:col-span-8 lg:border-b-0 lg:border-r">
            {/* Buyer Acceptance Likelihood */}
            <div className="rounded-lg border border-zinc-800 bg-[#121926] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-sky-400" />
                  <span className="text-xs font-semibold text-zinc-100">Buyer Acceptance</span>
                  <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tone.pill}`}>
                    {evalRes.label}
                  </span>
                </div>
                <span className={`font-mono text-lg font-bold tabular-nums ${tone.text}`}>{evalRes.pct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                <div className={`h-full rounded-full transition-all duration-200 ${tone.bar}`} style={{ width: `${evalRes.pct}%` }} />
              </div>
              <div className="flex flex-wrap gap-2 font-mono text-[10px] text-zinc-400 tabular-nums">
                <span>Counter <strong className="text-zinc-100">{formatCurrency(headline)}</strong></span>
                <span>·</span>
                <span>Est. Ceiling <strong className="text-sky-300">~{formatCurrency(evalRes.buyerMaxWilling)}</strong></span>
                <span>·</span>
                <span>Load <strong className="text-zinc-200">{formatCurrency(evalRes.buyerEffectiveDemand)}</strong></span>
              </div>
            </div>

            {bid.isLoanOffer ? (
              <div className="rounded-lg border border-sky-500/35 bg-sky-950/20 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sky-200 uppercase tracking-wide text-[11px]">Loan-to-Buy Proposal</span>
                  <span className="font-mono text-sm font-bold text-sky-300">
                    {bid.amount > 0 ? `${formatCurrency(bid.amount)} fee` : 'Free Loan'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="rounded border border-zinc-800 bg-[#0b0f14] px-3 py-2">
                    <div className="text-[10px] text-zinc-500">Wage Coverage</div>
                    <div className="font-mono font-semibold text-zinc-100">{bid.loanWagePct ?? 100}%</div>
                  </div>
                  <div className="rounded border border-zinc-800 bg-[#0b0f14] px-3 py-2">
                    <div className="text-[10px] text-zinc-500">Buy Option</div>
                    <div className="font-mono font-semibold text-emerald-300">
                      {bid.loanBuyOption ? formatCurrency(bid.loanBuyOption) : 'None'}
                    </div>
                  </div>
                  <div className="rounded border border-zinc-800 bg-[#0b0f14] px-3 py-2">
                    <div className="text-[10px] text-zinc-500">Duration</div>
                    <div className="font-mono font-semibold text-zinc-100">End of Season</div>
                  </div>
                </div>
              </div>
            ) : locked ? (
              <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
                Final round reached — accept or reject {buyerClub.name}&apos;s {formatCurrency(bid.amount)} offer.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <CounterSlider label="Upfront Fee" value={upfront} max={sliderMax} onChange={setUpfront} tone="text-emerald-400" />
                  <CounterSlider label="Installments" value={installments} max={sliderMax} onChange={setInstallments} tone="text-sky-300" />
                </div>

                <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-zinc-200">Add-On Clauses</span>
                    <span className="font-mono text-zinc-300 tabular-nums">{formatCurrency(totalAddOns)}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <CounterSlider label="Apps" value={appAddOn} max={addOnMax} onChange={setAppAddOn} compact />
                    <CounterSlider label="Goals" value={goalAddOn} max={addOnMax} onChange={setGoalAddOn} compact />
                    <CounterSlider label="Trophy/Promo" value={promoAddOn} max={addOnMax} onChange={setPromoAddOn} compact />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] px-3 py-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 text-zinc-300"><Percent className="h-3 w-3 text-sky-400" /> Sell-On</span>
                      <span className="font-mono font-bold text-sky-300 tabular-nums">{sellOnPct}%</span>
                    </div>
                    <input type="range" min={0} max={35} step={5} value={sellOnPct} onChange={(e) => setSellOnPct(parseInt(e.target.value, 10))} className="w-full accent-sky-500 h-1.5 cursor-pointer" />
                  </div>

                  <button
                    type="button"
                    onClick={() => setLoanBack((v) => !v)}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${loanBack ? 'border-emerald-500/60 bg-emerald-500/12' : 'border-zinc-800/80 bg-[#0b0f14] hover:border-zinc-600'}`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 text-zinc-300"><CalendarClock className="h-3 w-3 text-emerald-400" /> Loan-Back</span>
                      <span className={`font-mono text-[10px] font-bold ${loanBack ? 'text-emerald-400' : 'text-zinc-500'}`}>{loanBack ? 'ON' : 'OFF'}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-zinc-500">Keep for rest of season</div>
                  </button>

                  <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] px-3 py-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 text-zinc-300"><Wallet className="h-3 w-3 text-amber-400" /> Wage Cover</span>
                      <span className="font-mono font-bold text-amber-300 tabular-nums">{wageSharePct}%{wageCostM > 0 ? ` (€${wageCostM.toFixed(1)}M)` : ''}</span>
                    </div>
                    <input type="range" min={0} max={50} step={5} value={wageSharePct} onChange={(e) => setWageSharePct(parseInt(e.target.value, 10))} className="w-full accent-amber-500 h-1.5 cursor-pointer" />
                  </div>
                </div>
              </>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!locked && !bid.isLoanOffer && (
                <button
                  type="button"
                  disabled={headline <= 0}
                  onClick={() => onCounter(bid.id, currentPkg)}
                  className="flex-1 rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
                >
                  Send Counter ({formatCurrency(headline)})
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onAccept(bid.id);
                  onClose();
                }}
                className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {bid.isLoanOffer ? 'Accept Loan' : `Accept ${formatCurrency(bid.amount)}`}
              </button>
              <button
                type="button"
                onClick={() => {
                  onReject(bid.id);
                  onClose();
                }}
                className="rounded-md border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Reject
              </button>
            </div>
          </div>

          <div className="flex flex-col bg-[#0a0f16] p-4 lg:col-span-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Talk Log</div>
            <div className="space-y-2 overflow-y-auto max-h-[340px] pr-1">
              {rounds.map((r, i) => (
                <div
                  key={i}
                  className={`rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                    r.actor === 'user'
                      ? 'border-sky-500/30 bg-sky-500/8 text-sky-100 ml-2'
                      : r.action === 'walk-away'
                        ? 'border-rose-500/35 bg-rose-500/10 text-rose-200 mr-2'
                        : r.action === 'accept'
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 mr-2'
                          : 'border-zinc-800 bg-[#121926] text-zinc-200 mr-2'
                  }`}
                >
                  <div className="mb-0.5 flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider opacity-70">
                    <span>{r.actor === 'user' ? 'You' : buyerClub.name}</span>
                    <span className="font-mono">Wk {r.week}</span>
                  </div>
                  {r.message}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CounterSlider({
  label,
  value,
  max,
  onChange,
  tone = 'text-zinc-100',
  compact = false,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (v: number) => void;
  tone?: string;
  compact?: boolean;
}) {
  return (
    <div className={`rounded-lg border border-zinc-800/80 bg-[#0b0f14] ${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} space-y-1`}>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-zinc-300 font-medium truncate">{label}</span>
        <div className="flex items-center gap-0.5 shrink-0">
          <span className="text-[10px] text-zinc-500">€</span>
          <input
            type="number"
            step="0.5"
            min={0}
            value={value}
            onChange={(e) => onChange(roundFee(parseFloat(e.target.value) || 0))}
            className={`w-14 bg-transparent text-right font-mono font-bold tabular-nums focus:outline-none ${compact ? 'text-[11px]' : 'text-xs'} ${tone}`}
          />
          <span className="text-[10px] text-zinc-500">M</span>
        </div>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        step={0.5}
        value={Math.min(max, value)}
        onChange={(e) => onChange(roundFee(parseFloat(e.target.value) || 0))}
        className="w-full accent-sky-500 h-1.5 cursor-pointer"
      />
    </div>
  );
}
