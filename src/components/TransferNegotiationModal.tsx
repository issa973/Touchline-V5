import { useEffect, useState } from 'react';
import {
  X,
  Handshake,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Ban,
  RotateCcw,
  Percent,
  CalendarClock,
  Wallet,
} from 'lucide-react';
import type {
  ContractOffer,
  GameState,
  SquadRolePromise,
  SquadStance,
  TransferNegotiation,
  TransferPackage,
} from '../types/game';
import {
  assessPlayerMarketStance,
  computeClubAcceptanceLikelihood,
  evaluateClubCounterMatch,
  evaluateContractDemands,
  getPackageAnnualWageShareM,
  getPackageHeadlineTotal,
  normalizeContractOffer,
  normalizeTransferPackage,
  roundFee,
} from '../engine/transfers';
import { formatCurrency, formatWage, getScoutedOverallRange, getScoutedPotentialRange } from '../utils/format';
import { ClubCrest } from './shared/ClubCrest';
import { PlayerAvatar } from './shared/PlayerAvatar';

interface TransferNegotiationModalProps {
  open: boolean;
  playerId: string | null;
  state: GameState;
  onClose: () => void;
  onOpenNegotiation: (playerId: string) => TransferNegotiation | null;
  onSubmitClubOffer: (negotiationId: string, pkg: TransferPackage) => void;
  onAcceptClubCounter: (negotiationId: string) => void;
  onSubmitPersonalTerms: (negotiationId: string, offer: ContractOffer) => void;
  onAcceptAgentDemand: (negotiationId: string) => void;
  onWithdrawNegotiation: (negotiationId: string) => void;
}

const STANCE_STYLES: Record<SquadStance, string> = {
  Untouchable: 'border-rose-500/40 bg-rose-500/12 text-rose-300',
  'Key Player': 'border-amber-500/40 bg-amber-500/12 text-amber-300',
  'First Team': 'border-sky-500/40 bg-sky-500/12 text-sky-300',
  Rotation: 'border-zinc-600/60 bg-zinc-800/70 text-zinc-200',
  Surplus: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
  'Free Agent': 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
};

const LIKELIHOOD_TONES = {
  emerald: { text: 'text-emerald-300', bar: 'bg-emerald-500', pill: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300' },
  sky: { text: 'text-sky-300', bar: 'bg-sky-500', pill: 'border-sky-500/40 bg-sky-500/12 text-sky-300' },
  amber: { text: 'text-amber-300', bar: 'bg-amber-500', pill: 'border-amber-500/40 bg-amber-500/12 text-amber-300' },
  rose: { text: 'text-rose-300', bar: 'bg-rose-500', pill: 'border-rose-500/40 bg-rose-500/12 text-rose-300' },
} as const;

export function TransferNegotiationModal({
  open,
  playerId,
  state,
  onClose,
  onOpenNegotiation,
  onSubmitClubOffer,
  onAcceptClubCounter,
  onSubmitPersonalTerms,
  onAcceptAgentDemand,
  onWithdrawNegotiation,
}: TransferNegotiationModalProps) {
  const [upfront, setUpfront] = useState(0);
  const [installments, setInstallments] = useState(0);
  const [appAddOn, setAppAddOn] = useState(0);
  const [goalAddOn, setGoalAddOn] = useState(0);
  const [promoAddOn, setPromoAddOn] = useState(0);
  const [sellOnPct, setSellOnPct] = useState(0);
  const [loanBack, setLoanBack] = useState(false);
  const [wageSharePct, setWageSharePct] = useState(0);

  const [wage, setWage] = useState(50);
  const [signingBonus, setSigningBonus] = useState(1);
  const [years, setYears] = useState(4);
  const [squadRole, setSquadRole] = useState<SquadRolePromise>('Important Player');

  const player = playerId ? state.players.find((p) => p.id === playerId) ?? null : null;
  const sellerClub = player?.clubId ? state.clubs.find((c) => c.id === player.clubId) : undefined;
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];

  const negotiations = state.negotiations ?? [];
  const existingNeg = player
    ? [...negotiations]
        .filter((n) => n.playerId === player.id)
        .sort((a, b) => b.updatedWeek - a.updatedWeek || b.id.localeCompare(a.id))[0] ?? null
    : null;

  const activeNeg = existingNeg;
  const isLockedOut = Boolean(
    activeNeg &&
      activeNeg.stage === 'collapsed' &&
      activeNeg.status === 'locked' &&
      activeNeg.lockedUntilWeek &&
      activeNeg.lockedUntilWeek > state.week,
  );

  useEffect(() => {
    if (!open || !player) return;
    if (!existingNeg || (existingNeg.stage === 'collapsed' && !isLockedOut)) {
      onOpenNegotiation(player.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, player?.id]);

  // Seed inputs intelligently whenever active negotiation changes stage or counter arrives
  useEffect(() => {
    if (!player) return;
    if (activeNeg?.clubCounter) {
      const c = activeNeg.clubCounter;
      const hasBreak =
        c.appearanceAddOn !== undefined || c.goalAddOn !== undefined || c.promotionAddOn !== undefined;
      setUpfront(c.upfrontFee);
      setInstallments(c.installments);
      setAppAddOn(hasBreak ? roundFee(c.appearanceAddOn ?? 0) : roundFee(c.addOns * 0.45));
      setGoalAddOn(hasBreak ? roundFee(c.goalAddOn ?? 0) : roundFee(c.addOns * 0.35));
      setPromoAddOn(
        hasBreak
          ? roundFee(c.promotionAddOn ?? 0)
          : roundFee(Math.max(0, c.addOns - roundFee(c.addOns * 0.45) - roundFee(c.addOns * 0.35))),
      );
      setSellOnPct(c.sellOnPct);
      setLoanBack(Boolean(c.loanBack));
      setWageSharePct(c.wageSharePct ?? 0);
    } else if (!activeNeg?.lastOffer) {
      const initUpfront = roundFee(Math.max(0.5, player.marketValue * 0.85));
      const initInst = roundFee(Math.max(0, player.marketValue * 0.15));
      const initApp = roundFee(Math.max(0, player.marketValue * 0.06));
      const initGoal = roundFee(Math.max(0, player.marketValue * 0.04));
      setUpfront(initUpfront);
      setInstallments(initInst);
      setAppAddOn(initApp);
      setGoalAddOn(initGoal);
      setPromoAddOn(0);
      setSellOnPct(player.age <= 23 ? 10 : 0);
      setLoanBack(false);
      setWageSharePct(0);
    }

    if (activeNeg?.agentDemand) {
      const normalized = normalizeContractOffer(activeNeg.agentDemand);
      setWage(normalized.wage);
      setSigningBonus(normalized.signingBonus);
      setYears(normalized.years);
      setSquadRole(normalized.squadRole);
    } else {
      setWage(Math.max(12, Math.round(player.wage * 1.15)));
      setSigningBonus(roundFee(Math.max(0.2, player.marketValue * 0.04)));
      setYears(player.age >= 30 ? 3 : 4);
      setSquadRole(player.overall >= userClub.strength ? 'Star Player' : 'Important Player');
    }
  }, [player?.id, activeNeg?.stage, activeNeg?.rounds.length]);

  if (!open || !player) return null;

  const isFree = player.clubId === null;
  const sellerSquad = sellerClub ? state.players.filter((p) => p.clubId === sellerClub.id) : [];
  const assessment = assessPlayerMarketStance(player, sellerClub, sellerSquad, userClub);

  const totalAddOns = roundFee(appAddOn + goalAddOn + promoAddOn);
  const currentPkg: TransferPackage = normalizeTransferPackage({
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
  const headlineTotal = getPackageHeadlineTotal(currentPkg);
  const acceptance = computeClubAcceptanceLikelihood(currentPkg, assessment, player);
  const tone = LIKELIHOOD_TONES[acceptance.tone];
  const wageReliefM = getPackageAnnualWageShareM(player, wageSharePct);

  const feeSliderMax = Math.max(20, Math.ceil((assessment.openingAsk || player.marketValue) * 1.35));
  const addOnSliderMax = Math.max(5, Math.ceil((assessment.reservePrice || player.marketValue) * 0.35));

  const currentContractOffer: ContractOffer = normalizeContractOffer({ wage, signingBonus, years, squadRole });
  const demandCheck = activeNeg?.agentDemand ? evaluateContractDemands(currentContractOffer, activeNeg.agentDemand) : null;
  const counterCheck = activeNeg?.clubCounter ? evaluateClubCounterMatch(currentPkg, activeNeg.clubCounter) : null;
  const agreedUpfront = activeNeg?.agreedPackage?.upfrontFee ?? 0;
  const totalImmediate = Number((agreedUpfront + currentContractOffer.signingBonus).toFixed(2));
  const canAffordUpfront =
    currentPkg.upfrontFee <= state.transferBudget + 0.01 && currentPkg.upfrontFee <= state.cashBalance + 0.01;
  const leavesTightBonusRoom =
    !isFree &&
    currentPkg.upfrontFee > 0 &&
    state.transferBudget - currentPkg.upfrontFee < Math.max(0.2, player.marketValue * 0.04);
  const canAffordBonus =
    totalImmediate <= state.transferBudget + 0.01 && totalImmediate <= state.cashBalance + 0.01;
  const windowBlocked = !state.transferWindowOpen && !isFree;
  const counterAffordable = activeNeg?.clubCounter
    ? activeNeg.clubCounter.upfrontFee <= state.transferBudget + 0.01 &&
      activeNeg.clubCounter.upfrontFee <= state.cashBalance + 0.01
    : false;

  const applySplitPreset = (mode: 'cash' | 'balanced' | 'deferred' | 'bonus') => {
    const anchor = activeNeg?.clubCounter
      ? getPackageHeadlineTotal(activeNeg.clubCounter)
      : Math.max(0.5, assessment.reservePrice);
    if (mode === 'cash') {
      setUpfront(roundFee(anchor * 0.92));
      setInstallments(roundFee(anchor * 0.08));
      setAppAddOn(0);
      setGoalAddOn(0);
      setPromoAddOn(0);
    } else if (mode === 'balanced') {
      setUpfront(roundFee(anchor * 0.65));
      setInstallments(roundFee(anchor * 0.2));
      setAppAddOn(roundFee(anchor * 0.09));
      setGoalAddOn(roundFee(anchor * 0.06));
      setPromoAddOn(0);
    } else if (mode === 'deferred') {
      setUpfront(roundFee(Math.max(assessment.reservePrice * assessment.upfrontMinRatio, anchor * 0.48)));
      setInstallments(roundFee(anchor * 0.36));
      setAppAddOn(roundFee(anchor * 0.1));
      setGoalAddOn(roundFee(anchor * 0.06));
      setPromoAddOn(0);
    } else {
      setUpfront(roundFee(Math.max(assessment.reservePrice * assessment.upfrontMinRatio, anchor * 0.52)));
      setInstallments(roundFee(anchor * 0.14));
      setAppAddOn(roundFee(anchor * 0.14));
      setGoalAddOn(roundFee(anchor * 0.12));
      setPromoAddOn(roundFee(anchor * 0.08));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-zinc-700/80 bg-[#0d121a] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 bg-[#111722] px-5 py-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <PlayerAvatar player={player} club={sellerClub} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-display text-xl sm:text-2xl font-bold tracking-wide text-zinc-100">
                  {player.name}
                </h2>
                <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${STANCE_STYLES[assessment.stance]}`}>
                  {assessment.stance}
                </span>
                {assessment.isRival && (
                  <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    Rival +20%
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <ClubCrest club={sellerClub} size="sm" />
                  {sellerClub ? sellerClub.name : 'Free Agent'}
                </span>
                <span>·</span>
                <span className="font-mono text-zinc-200">{player.position}</span>
                <span>·</span>
                <span className="tabular-nums">{player.age}y</span>
                <span>·</span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {getScoutedOverallRange(player, false)} / {getScoutedPotentialRange(player, false)}
                </span>
                <span>·</span>
                <span className="font-mono text-zinc-200 tabular-nums">{formatCurrency(player.marketValue)}</span>
                <span>·</span>
                <span className="font-mono tabular-nums">{player.contractYears}y left</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Close negotiation modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Stage Bar + Budget + Patience */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#0b1017] px-5 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className={`font-semibold ${activeNeg?.stage === 'club' ? 'text-emerald-400' : 'text-zinc-500'}`}>
              1. Fee
            </span>
            <ArrowRight className="h-3 w-3 text-zinc-600" />
            <span className={`font-semibold ${activeNeg?.stage === 'personal-terms' ? 'text-emerald-400' : activeNeg?.stage === 'completed' ? 'text-emerald-300' : 'text-zinc-500'}`}>
              2. Terms
            </span>
            <ArrowRight className="h-3 w-3 text-zinc-600" />
            <span className={`font-semibold ${activeNeg?.stage === 'completed' ? 'text-emerald-400' : 'text-zinc-500'}`}>
              3. Signed
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="font-mono text-[11px] tabular-nums text-zinc-400">
              Budget <span className="font-semibold text-zinc-100">{formatCurrency(state.transferBudget)}</span>
              <span className="mx-1.5 text-zinc-700">|</span>
              Wages <span className="text-zinc-200">{formatWage(state.wageBudget)}</span>
            </div>
            {activeNeg && (
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wider text-zinc-500">Patience</span>
                <div className="flex gap-1">
                  {Array.from({ length: activeNeg.maxPatience }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-2 w-4 rounded-sm transition-colors ${
                        i < activeNeg.patience
                          ? activeNeg.patience === 1
                            ? 'bg-rose-500'
                            : 'bg-emerald-500'
                          : 'bg-zinc-800'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                  {activeNeg.patience}/{activeNeg.maxPatience}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Main Body */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Left: Interactive Deal Builder (8 cols) */}
          <div className="space-y-3.5 border-b border-zinc-800 p-5 lg:col-span-8 lg:border-b-0 lg:border-r">
            {windowBlocked ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4" />
                  Window Closed · Free Agents Only
                </div>
              </div>
            ) : activeNeg?.stage === 'completed' ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center space-y-2.5">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                <div className="font-display text-2xl font-bold text-zinc-100">Signed · {player.name}</div>
                <div className="flex flex-wrap justify-center gap-2 text-[11px]">
                  <span className="rounded border border-emerald-500/35 bg-[#0b1017] px-2.5 py-1 font-mono text-emerald-300">
                    {userClub.name}
                  </span>
                  {activeNeg.agreedPackage?.loanBack && sellerClub && (
                    <span className="rounded border border-sky-500/35 bg-sky-500/12 px-2.5 py-1 text-sky-300">
                      Loaned back to {sellerClub.name}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-2 rounded-md bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Done
                </button>
              </div>
            ) : activeNeg?.stage === 'collapsed' ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
                  <Ban className="h-4 w-4" />
                  {isLockedOut ? `Locked · Reopens Wk ${activeNeg.lockedUntilWeek}` : 'Talks Ended'}
                </div>
                <p className="text-xs text-zinc-300">
                  {activeNeg.rounds[activeNeg.rounds.length - 1]?.message}
                </p>
                {!isLockedOut && (
                  <button
                    type="button"
                    onClick={() => onOpenNegotiation(player.id)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reopen Talks
                  </button>
                )}
              </div>
            ) : activeNeg?.stage === 'personal-terms' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <Handshake className="h-4 w-4 text-emerald-400" />
                    Personal Terms
                  </div>
                  {activeNeg.agreedPackage && (
                    <span className="rounded border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300 tabular-nums">
                      Fee {formatCurrency(getPackageHeadlineTotal(activeNeg.agreedPackage))}
                      {activeNeg.agreedPackage.loanBack ? ' · Loan-back' : ''}
                    </span>
                  )}
                </div>

                {activeNeg.agentDemand && demandCheck && (
                  <div className="rounded-lg border border-sky-500/30 bg-sky-500/8 px-3.5 py-2.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-sky-200">
                      <span className="font-mono font-semibold text-zinc-100">{formatWage(demandCheck.normalizedDemand.wage)}</span>
                      <span>·</span>
                      <span className="font-mono font-semibold text-zinc-100">{formatCurrency(demandCheck.normalizedDemand.signingBonus)} bonus</span>
                      <span>·</span>
                      <span className="font-semibold text-zinc-100">{demandCheck.normalizedDemand.squadRole}</span>
                      <span>·</span>
                      <span className="font-mono text-zinc-200">{demandCheck.normalizedDemand.years}y</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      <span className={`rounded border px-2 py-0.5 font-medium ${demandCheck.wageMet ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300' : 'border-amber-500/40 bg-amber-500/12 text-amber-300'}`}>
                        {demandCheck.wageMet ? '✓ Wage' : `Wage −€${demandCheck.wageShortfall}k`}
                      </span>
                      <span className={`rounded border px-2 py-0.5 font-medium ${demandCheck.bonusMet ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300' : 'border-amber-500/40 bg-amber-500/12 text-amber-300'}`}>
                        {demandCheck.bonusMet ? '✓ Bonus' : `Bonus −€${demandCheck.bonusShortfall.toFixed(1)}M`}
                      </span>
                      <span className={`rounded border px-2 py-0.5 font-medium ${demandCheck.roleMet ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300' : 'border-amber-500/40 bg-amber-500/12 text-amber-300'}`}>
                        {demandCheck.roleMet ? '✓ Role' : `Need ${demandCheck.normalizedDemand.squadRole}`}
                      </span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-zinc-400">
                    Weekly Wage (€k/wk)
                    <input
                      type="number"
                      value={wage === 0 ? '' : wage}
                      min={5}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') { setWage(0); return; }
                        const parsed = parseInt(raw, 10);
                        if (Number.isFinite(parsed)) setWage(parsed);
                      }}
                      onBlur={() => setWage((w) => Math.max(5, Math.round(w || 5)))}
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    Signing Bonus (€M)
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={signingBonus}
                      onChange={(e) => setSigningBonus(roundFee(parseFloat(e.target.value) || 0))}
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    Length
                    <select
                      value={years}
                      onChange={(e) => setYears(parseInt(e.target.value, 10))}
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value={2}>2 Years</option>
                      <option value={3}>3 Years</option>
                      <option value={4}>4 Years</option>
                      <option value={5}>5 Years</option>
                    </select>
                  </label>
                  <label className="text-xs text-zinc-400">
                    Squad Role
                    <select
                      value={squadRole}
                      onChange={(e) => setSquadRole(e.target.value as SquadRolePromise)}
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="Star Player">Star Player</option>
                      <option value="Important Player">Important Player</option>
                      <option value="Rotation">Rotation</option>
                      <option value="Prospect">Prospect</option>
                    </select>
                  </label>
                </div>

                {!canAffordBonus && (
                  <div className="rounded-md border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                    Immediate cost €{totalImmediate.toFixed(1)}M exceeds available{' '}
                    {totalImmediate > state.transferBudget + 0.01 ? 'transfer budget' : 'cash balance'}.
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {activeNeg.agentDemand && (
                    <button
                      type="button"
                      disabled={!canAffordBonus}
                      onClick={() => onAcceptAgentDemand(activeNeg.id)}
                      className="rounded-md border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40"
                    >
                      Match Demand
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!canAffordBonus}
                    onClick={() => onSubmitPersonalTerms(activeNeg.id, currentContractOffer)}
                    className="flex-1 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                  >
                    Submit Contract
                  </button>
                  <button
                    type="button"
                    onClick={() => onWithdrawNegotiation(activeNeg.id)}
                    className="rounded-md border border-zinc-700 px-3 py-2 text-xs text-zinc-400 hover:text-zinc-100"
                  >
                    Walk Away
                  </button>
                </div>
              </div>
            ) : (
              /* Stage 1: Structured Club-to-Club Deal Builder */
              <div className="space-y-3">
                {/* Acceptance Likelihood Meter + Seller Anchor Pills */}
                <div className="rounded-lg border border-zinc-800 bg-[#121926] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
                      <span className="text-xs font-semibold text-zinc-100">Club Acceptance</span>
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tone.pill}`}>
                        {acceptance.label}
                      </span>
                    </div>
                    <span className={`font-mono text-lg font-bold tabular-nums ${tone.text}`}>
                      {acceptance.pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${tone.bar}`}
                      style={{ width: `${acceptance.pct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono tabular-nums">
                    <span className="rounded border border-zinc-700/80 bg-[#0b1017] px-2 py-0.5 text-zinc-300">
                      Headline <strong className="text-zinc-100">{formatCurrency(headlineTotal)}</strong>
                    </span>
                    <span className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-300">
                      Perceived <strong>~{formatCurrency(acceptance.effective)}</strong>
                    </span>
                    <span className={`rounded border px-2 py-0.5 ${acceptance.upfrontGap <= 0 ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/35 bg-amber-500/10 text-amber-300'}`}>
                      {acceptance.upfrontGap <= 0 ? '✓ Upfront OK' : `Upfront −${formatCurrency(acceptance.upfrontGap)}`}
                    </span>
                    {acceptance.valueGap > 0 && (
                      <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                        Value −{formatCurrency(acceptance.valueGap)}
                      </span>
                    )}
                    {assessment.wantsSellOn && (
                      <span className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-sky-300">
                        Wants sell-on %
                      </span>
                    )}
                  </div>
                </div>

                {/* Seller Active Counter Strip */}
                {activeNeg?.clubCounter && counterCheck && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/35 bg-sky-500/10 px-3.5 py-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sky-200">Counter {formatCurrency(counterCheck.counterTotal)}</span>
                      <span className="text-sky-100/70 font-mono tabular-nums">
                        {formatCurrency(counterCheck.normalizedCounter.upfrontFee)} / {formatCurrency(counterCheck.normalizedCounter.installments)} / {formatCurrency(counterCheck.normalizedCounter.addOns)}
                        {counterCheck.normalizedCounter.sellOnPct > 0 ? ` · ${counterCheck.normalizedCounter.sellOnPct}%` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className={counterCheck.upfrontMet ? 'text-emerald-300' : 'text-amber-300'}>
                        {counterCheck.upfrontMet ? '✓ Upf' : `Upf −€${counterCheck.upfrontShortfall.toFixed(1)}M`}
                      </span>
                      <span className={counterCheck.totalMet ? 'text-emerald-300' : 'text-amber-300'}>
                        {counterCheck.totalMet ? '✓ Tot' : `Tot −€${counterCheck.totalShortfall.toFixed(1)}M`}
                      </span>
                      <span className={counterCheck.sellOnMet ? 'text-emerald-300' : 'text-amber-300'}>
                        {counterCheck.sellOnMet ? '✓ SO' : `SO −${counterCheck.sellOnShortfall}%`}
                      </span>
                    </div>
                  </div>
                )}

                {/* Quick Deal Split Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 mr-1">Structure</span>
                  {(
                    [
                      { id: 'cash', label: 'Cash Heavy' },
                      { id: 'balanced', label: 'Balanced' },
                      { id: 'deferred', label: 'Deferred' },
                      { id: 'bonus', label: 'Bonus Heavy' },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applySplitPreset(preset.id)}
                      className="rounded border border-zinc-700/80 bg-[#0b0f14] px-2.5 py-1 text-[10px] font-semibold text-zinc-300 hover:border-emerald-500/50 hover:text-emerald-300 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Core Fee Sliders (Upfront & Installments) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FeeLeverControl
                    label="Upfront Cash"
                    badge="100%"
                    value={upfront}
                    max={feeSliderMax}
                    onChange={setUpfront}
                    toneClass={canAffordUpfront ? 'text-emerald-400' : 'text-rose-400'}
                  />
                  <FeeLeverControl
                    label="Installments"
                    badge="90%"
                    value={installments}
                    max={feeSliderMax}
                    onChange={setInstallments}
                    toneClass="text-sky-300"
                  />
                </div>

                {/* Performance Add-Ons Breakdown */}
                <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-zinc-200">Performance Add-Ons</span>
                    <span className="font-mono text-zinc-300 tabular-nums">{formatCurrency(totalAddOns)} total</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <FeeLeverControl
                      label="Appearances"
                      badge="72%"
                      value={appAddOn}
                      max={addOnSliderMax}
                      onChange={setAppAddOn}
                      compact
                    />
                    <FeeLeverControl
                      label="Goals / G+A"
                      badge="58%"
                      value={goalAddOn}
                      max={addOnSliderMax}
                      onChange={setGoalAddOn}
                      compact
                    />
                    <FeeLeverControl
                      label="Promo / Trophy"
                      badge="48%"
                      value={promoAddOn}
                      max={addOnSliderMax}
                      onChange={setPromoAddOn}
                      compact
                    />
                  </div>
                </div>

                {/* Clauses Row: Sell-On %, Loan-Back Toggle, Wage Share % */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] px-3 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 text-zinc-300 font-medium">
                        <Percent className="h-3 w-3 text-sky-400" /> Sell-On
                      </span>
                      <span className="font-mono font-bold text-sky-300 tabular-nums">{sellOnPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={35}
                      step={5}
                      value={sellOnPct}
                      onChange={(e) => setSellOnPct(parseInt(e.target.value, 10))}
                      className="w-full accent-sky-500 h-1.5 cursor-pointer"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setLoanBack((v) => !v)}
                    title="Leave player at selling club on loan until next season (+3% to +11% perceived value)"
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      loanBack
                        ? 'border-emerald-500/60 bg-emerald-500/12'
                        : 'border-zinc-800/80 bg-[#0b0f14] hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={`flex items-center gap-1 font-medium ${loanBack ? 'text-emerald-200' : 'text-zinc-300'}`}>
                        <CalendarClock className="h-3 w-3 text-emerald-400" /> Loan-Back
                      </span>
                      <span className={`font-mono text-[10px] font-bold ${loanBack ? 'text-emerald-400' : 'text-zinc-500'}`}>
                        {loanBack ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-zinc-400">
                      +{player.age <= 24 ? '11' : player.age <= 28 ? '7' : '3'}% seller value
                    </div>
                  </button>

                  <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] px-3 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 text-zinc-300 font-medium">
                        <Wallet className="h-3 w-3 text-amber-400" /> Wage Share
                      </span>
                      <span className="font-mono font-bold text-amber-300 tabular-nums">
                        {wageSharePct}%{wageReliefM > 0 ? ` (−€${wageReliefM.toFixed(1)}M)` : ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      step={5}
                      value={wageSharePct}
                      onChange={(e) => setWageSharePct(parseInt(e.target.value, 10))}
                      className="w-full accent-amber-500 h-1.5 cursor-pointer"
                    />
                  </div>
                </div>

                {!canAffordUpfront && (
                  <div className="rounded-md border border-rose-500/35 bg-rose-950/25 px-3 py-1.5 text-[11px] text-rose-300">
                    Upfront exceeds {upfront > state.transferBudget + 0.01 ? 'transfer budget' : 'cash balance'} — shift funds into installments or add-ons.
                  </div>
                )}
                {leavesTightBonusRoom && canAffordUpfront && (
                  <div className="text-[10px] text-amber-300/90">
                    Tight signing-bonus headroom (&lt; €{Math.max(0.2, player.marketValue * 0.04).toFixed(1)}M remaining).
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {activeNeg?.clubCounter && (
                    <button
                      type="button"
                      disabled={!counterAffordable}
                      onClick={() => onAcceptClubCounter(activeNeg.id)}
                      className="rounded-md border border-sky-500/45 bg-sky-500/12 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 disabled:opacity-40"
                    >
                      Match Counter ({formatCurrency(activeNeg.clubCounter.upfrontFee)})
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!activeNeg || !canAffordUpfront || headlineTotal <= 0}
                    onClick={() => activeNeg && onSubmitClubOffer(activeNeg.id, currentPkg)}
                    className="flex-1 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                  >
                    Submit Offer ({formatCurrency(headlineTotal)})
                  </button>
                  {activeNeg && (
                    <button
                      type="button"
                      onClick={() => {
                        onWithdrawNegotiation(activeNeg.id);
                        onClose();
                      }}
                      className="rounded-md border border-zinc-700 px-3 py-2 text-xs text-zinc-400 hover:text-zinc-100"
                    >
                      Walk Away
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Transcript (4 cols) */}
          <div className="flex flex-col bg-[#0a0f16] p-4 lg:col-span-4">
            <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <span>Transcript</span>
              <span className="font-mono text-[10px] text-zinc-600">{(activeNeg?.rounds ?? []).length} msgs</span>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto max-h-[420px] pr-1">
              {(activeNeg?.rounds ?? []).length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  Opening talks...
                </div>
              ) : (
                (activeNeg?.rounds ?? []).map((r, i) => (
                  <div
                    key={i}
                    className={`rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                      r.actor === 'user'
                        ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-100 ml-2'
                        : r.action === 'walk-away' || r.action === 'reject'
                          ? 'border-rose-500/35 bg-rose-500/10 text-rose-200 mr-2'
                          : r.action === 'accept'
                            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 mr-2'
                            : 'border-zinc-800 bg-[#121926] text-zinc-200 mr-2'
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider opacity-70">
                      <span>{r.actor === 'user' ? 'You' : r.actor === 'club' ? sellerClub?.name ?? 'Club' : 'Agent'}</span>
                      <span className="font-mono">Wk {r.week}</span>
                    </div>
                    {r.message}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FeeLeverControl({
  label,
  badge,
  value,
  max,
  onChange,
  toneClass = 'text-zinc-100',
  compact = false,
}: {
  label: string;
  badge: string;
  value: number;
  max: number;
  onChange: (v: number) => void;
  toneClass?: string;
  compact?: boolean;
}) {
  return (
    <div className={`rounded-lg border border-zinc-800/80 bg-[#0b0f14] ${compact ? 'px-2.5 py-2' : 'px-3 py-2.5'} space-y-1.5`}>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-zinc-300 font-medium truncate">
          {label} <span className="font-mono text-[9px] text-zinc-500">{badge}</span>
        </span>
        <div className="flex items-center gap-0.5 shrink-0">
          <span className="text-[10px] text-zinc-500">€</span>
          <input
            type="number"
            step="0.5"
            min={0}
            value={value}
            onChange={(e) => onChange(roundFee(parseFloat(e.target.value) || 0))}
            className={`w-14 bg-transparent text-right font-mono font-bold tabular-nums focus:outline-none ${compact ? 'text-[11px]' : 'text-xs'} ${toneClass}`}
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
        className="w-full accent-emerald-500 h-1.5 cursor-pointer"
      />
    </div>
  );
}
