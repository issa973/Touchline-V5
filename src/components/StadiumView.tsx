import { useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Handshake,
  Receipt,
  Cpu,
  Building2,
  TrendingUp,
  X,
  RefreshCw,
  Award,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  calculateFfpStatus,
  getAvailableSponsorOffers,
  getClubWeeklyWageK,
  getFacilityBoostMult,
  getFacilityImpactSummary,
  getLeagueWeeklyBroadcastM,
  getSponsorCatalogSummary,
  getTechEraMeta,
  getTotalWeeklySponsorIncome,
  getWorldTechEra,
} from '../data/competitions';
import type { FacilityKey, GameState, SponsorDeal, SponsorSlot } from '../types/game';
import { formatCurrency, formatNumber, formatWage } from '../utils/format';
import clubBoardroomImg from '../assets/images/club_boardroom_tactics_1797992072555.jpg';
import { MediaFrame } from './shared/MediaFrame';

type StadiumSubTab = 'overview' | 'facilities' | 'sponsors' | 'ledger';

interface StadiumViewProps {
  state: GameState;
  onStartUpgrade: (key: FacilityKey) => void;
  onRenewSponsor?: (slot: SponsorSlot, deal: SponsorDeal) => void;
}

const SLOT_LABELS: Record<SponsorSlot, string> = {
  shirt: 'Front-of-Shirt Sponsor',
  sleeve: 'Sleeve Partner',
  'stadium-partner': 'Stadium Naming & Hospitality',
  'training-kit': 'Training Kit & Science Partner',
};

const DEAL_TYPE_META: Record<
  NonNullable<SponsorDeal['dealType']>,
  { label: string; badgeClass: string }
> = {
  fixed: { label: 'Fixed Fee', badgeClass: 'border-zinc-600/80 bg-zinc-800/80 text-zinc-200' },
  performance: { label: 'Performance Bonus', badgeClass: 'border-sky-500/45 bg-sky-500/12 text-sky-300' },
  upfront: { label: 'Upfront Bonus', badgeClass: 'border-amber-500/45 bg-amber-500/12 text-amber-300' },
  'long-term': { label: 'Long-Term (4–5y)', badgeClass: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300' },
  'short-term': { label: 'Short-Term (1–2y)', badgeClass: 'border-violet-500/45 bg-violet-500/12 text-violet-300' },
};

const TIER_BADGE: Record<NonNullable<SponsorDeal['tier']>, string> = {
  global: 'border-amber-400/45 bg-amber-500/12 text-amber-300',
  continental: 'border-sky-400/45 bg-sky-500/12 text-sky-300',
  regional: 'border-zinc-700 bg-zinc-800/70 text-zinc-300',
};

export function StadiumView({ state, onStartUpgrade, onRenewSponsor }: StadiumViewProps) {
  const [subTab, setSubTab] = useState<StadiumSubTab>('overview');
  const [modalSlot, setModalSlot] = useState<SponsorSlot | null>(null);
  const [refreshSeed, setRefreshSeed] = useState<number>(0);
  const [lastRefreshWeek, setLastRefreshWeek] = useState<number>(-1);

  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const userSquad = state.players.filter((p) => p.clubId === userClub.id && !p.isYouthProspect);
  const stLevel = state.facilities.stadium.level;
  const commLevel = state.facilities.commercial?.level ?? 2;
  const totalUpkeepK = Object.values(state.facilities).reduce((s, f) => s + f.upkeepPerWeek, 0);
  const totalUpkeepM = totalUpkeepK / 1000;
  const impact = getFacilityImpactSummary(state.facilities);
  const ffp = calculateFfpStatus(state, userClub, userSquad);
  const sponsors = state.sponsors ?? [];
  const sponsorWeekly = getTotalWeeklySponsorIncome(sponsors);
  const sponsorOffers = state.sponsorOffers ?? [];
  const catalogSummary = useMemo(() => getSponsorCatalogSummary(), []);

  const rawLedger = state.financialHistory ?? [];
  // Filter out placeholder Week 0 rows if real matchweeks exist; label cleanly otherwise
  const settledLedger = [...rawLedger.filter((r) => r.week > 0)].slice(-12).reverse();
  const hasRealWeeks = settledLedger.length > 0;
  const worldTechEra = state.facilityTechEra ?? getWorldTechEra(state.season);
  const worldEraMeta = getTechEraMeta(worldTechEra);
  const nextEraSeason = worldTechEra * 3 + 1;
  const anySlip = Object.values(state.facilities).some((f) => f.downgradedWarning || (f.techEra ?? 1) < worldTechEra);

  const actualWageK = getClubWeeklyWageK(userSquad, userClub.id, state.training?.coaches ?? []);
  const actualWageM = actualWageK / 1000;
  const estBroadcastWeeklyM = getLeagueWeeklyBroadcastM(userClub, state.userLeagueId ?? userClub.leagueId);
  const isD1 = (state.userLeagueId ?? userClub.leagueId ?? 'eng-1').endsWith('-1');
  const estMatchdayWeeklyM = Number(
    (((userClub.stadiumCapacity * 0.84 * (isD1 ? 52 : 34)) / 1_000_000) * 0.5 * impact.stadiumRevenueMult).toFixed(2),
  );
  const estWeeklyIncomeM = Number((estMatchdayWeeklyM + sponsorWeekly + estBroadcastWeeklyM).toFixed(2));
  const estWeeklyOpsM = Number((totalUpkeepM + (isD1 ? 0.14 : 0.05)).toFixed(2));
  const estWeeklyNetM = Number((estWeeklyIncomeM - actualWageM - estWeeklyOpsM).toFixed(2));
  const deferredObligations = state.deferredObligations ?? 0;

  // Clean impact formatting — never displays "+0.0" or "-0.0" sub-stats
  const facilityImpactText = (key: FacilityKey): string => {
    const parts: string[] = [];
    if (key === 'training') {
      parts.push(`XP ${impact.trainingXpMult.toFixed(2)}x`);
      if (Math.abs(impact.trainingFamBonus) >= 0.05) {
        parts.push(`Fam ${impact.trainingFamBonus > 0 ? '+' : ''}${impact.trainingFamBonus.toFixed(1)}`);
      }
      return parts.join(' · ');
    }
    if (key === 'academy') {
      if (Math.abs(impact.youthIntakeOvrBonus) >= 0.05) {
        parts.push(`Intake OVR ${impact.youthIntakeOvrBonus > 0 ? '+' : ''}${impact.youthIntakeOvrBonus.toFixed(1)}`);
      } else {
        parts.push('Standard Intake');
      }
      parts.push(`Growth ${impact.youthGrowthMult.toFixed(2)}x`);
      return parts.join(' · ');
    }
    if (key === 'medical') {
      parts.push(`Injury Risk ${impact.injuryRiskMult.toFixed(2)}x`);
      if (Math.abs(impact.fitnessRecoveryBonus) >= 0.05) {
        parts.push(
          `Recovery ${impact.fitnessRecoveryBonus > 0 ? '+' : ''}${impact.fitnessRecoveryBonus.toFixed(1)}`,
        );
      }
      return parts.join(' · ');
    }
    if (key === 'stadium') return `Gate Revenue ${impact.stadiumRevenueMult.toFixed(2)}x`;
    return `Sponsor Revenue ${impact.commercialRevenueMult.toFixed(2)}x`;
  };

  const activeModalSponsor = modalSlot ? sponsors.find((s) => s.slot === modalSlot) ?? null : null;
  const modalOffers = useMemo(() => {
    if (!modalSlot) return [];
    const otherActiveBrands = sponsors
      .filter((s) => s.slot !== modalSlot)
      .map((s) => s.brandName);
    return getAvailableSponsorOffers(modalSlot, userClub, commLevel, {
      excludeBrandNames: otherActiveBrands,
      seed: state.season * 17 + refreshSeed * 7 + (userClub.reputation >= 85 ? 3 : 0),
      limit: 5,
    });
  }, [modalSlot, sponsors, userClub, commLevel, state.season, refreshSeed]);

  const currentAbsWeek = state.season * 100 + state.week;
  const canRefreshOffers = lastRefreshWeek !== currentAbsWeek;

  const renderLedgerTable = (rows: typeof settledLedger, compact = false) => {
    if (!hasRealWeeks) {
      return (
        <div className="py-8 px-5 text-center space-y-1.5">
          <Receipt className="mx-auto h-5 w-5 text-zinc-600" />
          <div className="text-xs font-medium text-zinc-300">No settled matchweek ledger entries yet</div>
          <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
            Weekly matchday, sponsor, broadcast, wage, and upkeep settlements log here automatically after Matchweek 1 completes.
            Estimated weekly net:{' '}
            <span className={`font-mono font-semibold ${estWeeklyNetM >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {estWeeklyNetM >= 0 ? '+' : ''}€{estWeeklyNetM.toFixed(2)}M/wk
            </span>
          </p>
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
              <th className="px-4 py-2.5 text-left font-medium">Week</th>
              <th className="px-2 py-2.5 text-right font-medium">Matchday</th>
              <th className="px-2 py-2.5 text-right font-medium">Sponsors</th>
              <th className="px-2 py-2.5 text-right font-medium">Broadcast</th>
              <th className="px-2 py-2.5 text-right font-medium">Cup</th>
              <th className="px-2 py-2.5 text-right font-medium">Wages</th>
              <th className="px-2 py-2.5 text-right font-medium">Ops/Upkeep</th>
              <th className="px-2 py-2.5 text-right font-medium">Debt Int.</th>
              <th className="px-4 py-2.5 text-right font-medium">Net</th>
            </tr>
          </thead>
          <tbody>
            {(compact ? rows.slice(0, 5) : rows).map((row, i) => {
              const net = Number((row.income - row.expenses).toFixed(2));
              const otherOps = Number(
                ((row.upkeep ?? 0) + (row.opsOverhead ?? 0) + (row.installments ?? 0) + (row.addOns ?? 0)).toFixed(2),
              );
              return (
                <tr key={i} className="border-b border-zinc-800/40 last:border-0 font-mono tabular-nums hover:bg-zinc-800/20">
                  <td className="px-4 py-2.5 font-sans text-zinc-300">
                    Wk {row.week}
                  </td>
                  <td className="px-2 py-2.5 text-right text-emerald-400">+{(row.matchday ?? 0).toFixed(2)}</td>
                  <td className="px-2 py-2.5 text-right text-emerald-400">+{(row.sponsors ?? 0).toFixed(2)}</td>
                  <td className="px-2 py-2.5 text-right text-emerald-400">+{(row.broadcast ?? 0).toFixed(2)}</td>
                  <td className="px-2 py-2.5 text-right text-sky-400">+{(row.cupPrize ?? 0).toFixed(2)}</td>
                  <td className="px-2 py-2.5 text-right text-rose-400">-{(row.wages ?? 0).toFixed(2)}</td>
                  <td className="px-2 py-2.5 text-right text-rose-300/80">-{otherOps.toFixed(2)}</td>
                  <td className="px-2 py-2.5 text-right text-amber-300">-{(row.debtInterest ?? 0).toFixed(2)}</td>
                  <td className={`px-4 py-2.5 text-right font-semibold ${net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {net >= 0 ? '+' : ''}
                    {net.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Compact Sticky Header & Finance Strip */}
      <div className="sticky top-0 z-10 -mx-3 border-b border-zinc-800/80 bg-[#0b0f14]/95 px-3 pb-3 pt-1 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-7 lg:px-7 space-y-2.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] text-zinc-400">
              {userClub.stadiumName} · Tier {stLevel}/5 · {formatNumber(userClub.stadiumCapacity)} seats
            </div>
            <h1 className="mt-0.5 font-display text-2xl font-bold tracking-wide text-zinc-100 sm:text-3xl">
              Stadium, Finances &amp; FFP
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-800 bg-[#111720] p-1">
            {[
              { id: 'overview', label: 'Overview & FFP', icon: ShieldCheck },
              { id: 'facilities', label: 'Stadium & Facilities', icon: Building2 },
              {
                id: 'sponsors',
                label: 'Sponsors & Deals',
                icon: Handshake,
                count: sponsorOffers.length,
              },
              { id: 'ledger', label: 'Ledger & Projections', icon: TrendingUp },
            ].map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id as StadiumSubTab)}
                  className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                  {typeof t.count === 'number' && t.count > 0 && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-px font-mono text-[10px] font-semibold text-amber-300 tabular-nums">
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticky Finance Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/90 bg-[#111720] px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
            <div>
              <span className="font-sans text-[11px] text-zinc-400 mr-1.5">Cash</span>
              <strong className={state.cashBalance < 0 ? 'text-rose-400' : 'text-zinc-100'}>
                {formatCurrency(state.cashBalance)}
              </strong>
            </div>
            <span className="hidden h-3.5 w-px bg-zinc-800 sm:inline-block" aria-hidden="true" />
            <div>
              <span className="font-sans text-[11px] text-zinc-400 mr-1.5">Wages/Cap</span>
              <strong className={actualWageK > state.wageBudget ? 'text-rose-400' : 'text-zinc-100'}>
                €{Math.round(actualWageK)}k
              </strong>
              <span className="text-zinc-500"> / €{Math.round(state.wageBudget)}k/wk</span>
            </div>
            <span className="hidden h-3.5 w-px bg-zinc-800 sm:inline-block" aria-hidden="true" />
            <div>
              <span className="font-sans text-[11px] text-zinc-400 mr-1.5">Sponsors</span>
              <strong className="text-emerald-400">€{sponsorWeekly.toFixed(2)}M/wk</strong>
            </div>
            <span className="hidden h-3.5 w-px bg-zinc-800 sm:inline-block" aria-hidden="true" />
            <div>
              <span className="font-sans text-[11px] text-zinc-400 mr-1.5">Upkeep</span>
              <strong className="text-zinc-300">€{totalUpkeepK}k/wk</strong>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              ffp.status === 'Breach'
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                : ffp.status === 'Warning'
                  ? 'border-amber-500/45 bg-amber-500/12 text-amber-300'
                  : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
            }`}
          >
            {ffp.status === 'Compliant' ? <ShieldCheck className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
            FFP {ffp.status} · SCR {ffp.squadCostRatio}%
          </span>
        </div>
      </div>

      {/* ================= SUB-TAB 1: OVERVIEW & FFP ================= */}
      {subTab === 'overview' && (
        <div className="space-y-4">
          {/* FFP Compliance Card */}
          <div
            className={`rounded-lg border p-4 space-y-2.5 ${
              ffp.status === 'Breach'
                ? 'border-rose-500/50 bg-rose-950/30'
                : ffp.status === 'Warning'
                  ? 'border-amber-500/45 bg-amber-950/25'
                  : 'border-emerald-500/35 bg-[#111720]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold">
                {ffp.status === 'Compliant' ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className={`h-4 w-4 ${ffp.status === 'Breach' ? 'text-rose-400' : 'text-amber-400'}`} />
                )}
                <span className="text-zinc-100">Financial Fair Play (FFP):</span>
                <span
                  className={
                    ffp.status === 'Breach'
                      ? 'text-rose-300'
                      : ffp.status === 'Warning'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                  }
                >
                  {ffp.status}
                  {ffp.embargoActive ? ' — Transfer Embargo Active' : ''}
                </span>
              </div>
              <div className="font-mono text-[11px] text-zinc-300 tabular-nums">
                SCR: <strong>{ffp.squadCostRatio}%</strong> (UEFA 70% · PL 85% · Cap 95%) · Net Spend:{' '}
                {formatCurrency(ffp.netSpendThisSeason)}
              </div>
            </div>
            <div className="relative h-2.5 w-full rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  ffp.squadCostRatio >= 95
                    ? 'bg-rose-500'
                    : ffp.squadCostRatio >= 78
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(4, ffp.squadCostRatio))}%` }}
              />
              {/* Threshold markers */}
              <div className="absolute inset-y-0 left-[70%] w-px bg-zinc-200/40" title="UEFA 70% target" />
              <div className="absolute inset-y-0 left-[85%] w-px bg-amber-300/60" title="PL 85% guideline" />
              <div className="absolute inset-y-0 left-[95%] w-px bg-rose-400/80" title="95% breach cap" />
            </div>
            <p className="text-[11px] text-zinc-400 truncate" title={ffp.reason}>{ffp.reason}</p>
          </div>

          {/* Compact Stadium Hero */}
          <div className="grid grid-cols-1 gap-0 lg:grid-cols-12 rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="lg:col-span-5">
              <MediaFrame
                src={clubBoardroomImg}
                alt="Club executive suite overlooking stadium"
                className="h-full min-h-[150px] max-h-[190px] lg:max-h-[210px]"
              />
            </div>
            <div className="lg:col-span-7 p-5 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-zinc-400">{userClub.city} · Home Ground</div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-100">{userClub.stadiumName}</h2>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-2xl font-bold text-emerald-400">{formatNumber(userClub.stadiumCapacity)}</div>
                  <div className="text-[11px] text-zinc-400">Seats · Tier {stLevel}/5</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-md border border-zinc-800 bg-[#0b0f14] p-2.5">
                  <div className="text-[10px] text-zinc-500">Est. Weekly Net</div>
                  <div className={`mt-0.5 font-mono font-semibold tabular-nums ${estWeeklyNetM >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {estWeeklyNetM >= 0 ? '+' : ''}€{estWeeklyNetM.toFixed(2)}M
                  </div>
                </div>
                <div className="rounded-md border border-zinc-800 bg-[#0b0f14] p-2.5">
                  <div className="text-[10px] text-zinc-500">Active Sponsors</div>
                  <div className="mt-0.5 font-mono font-semibold tabular-nums text-sky-300">
                    {sponsors.length}/4 ({sponsorOffers.length} new)
                  </div>
                </div>
                <div className="rounded-md border border-zinc-800 bg-[#0b0f14] p-2.5">
                  <div className="text-[10px] text-zinc-500">Construction</div>
                  <div className={`mt-0.5 font-mono font-semibold truncate ${state.activeConstruction ? 'text-amber-300' : 'text-emerald-400'}`}>
                    {state.activeConstruction ? `${state.activeConstruction.weeksRemaining}w left` : 'Ready'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubTab('facilities')}
                  className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  Upgrade Facilities
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('sponsors')}
                  className="rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500/50 hover:text-amber-200"
                >
                  Manage Sponsors {sponsorOffers.length > 0 ? `(${sponsorOffers.length} offers)` : ''}
                </button>
              </div>
            </div>
          </div>

          {/* Recent Weekly Ledger Preview */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Receipt className="h-4 w-4 text-sky-400" />
                Recent Weekly Ledger (€M)
              </div>
              <button
                type="button"
                onClick={() => setSubTab('ledger')}
                className="text-[11px] font-medium text-emerald-300 hover:underline"
              >
                Full Cashflow &amp; Forecast →
              </button>
            </div>
            {renderLedgerTable(settledLedger, true)}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: STADIUM & FACILITIES ================= */}
      {subTab === 'facilities' && (
        <div className="space-y-4">
          {/* Architectural SVG Bowl Schematic + Active Queue */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  {userClub.stadiumName} — Expansion Schematic
                </div>
                <div className="text-[11px] text-zinc-400">
                  {formatNumber(userClub.stadiumCapacity)} capacity · Tier {stLevel}/5 · Gate Revenue {impact.stadiumRevenueMult.toFixed(2)}x
                </div>
              </div>
              {state.activeConstruction ? (
                <div className="rounded border border-amber-500/40 bg-amber-500/12 px-3 py-1 font-mono text-xs text-amber-300 tabular-nums">
                  Active build: {state.facilities[state.activeConstruction.facilityKey].name} ({state.activeConstruction.weeksRemaining}w left)
                </div>
              ) : (
                <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                  Build Queue Ready
                </span>
              )}
            </div>
            <div className="rounded-md border border-zinc-800 bg-[#0b0f14] p-3">
              <svg viewBox="0 0 360 110" className="w-full h-24">
                {stLevel >= 4 && (
                  <rect x="18" y="8" width="324" height="94" rx="26" fill="none" stroke="#334155" strokeWidth="2.5" strokeDasharray="6 3" />
                )}
                {stLevel >= 3 && (
                  <rect x="34" y="16" width="292" height="78" rx="20" fill="#111b27" stroke="#475569" strokeWidth="1.8" />
                )}
                {stLevel >= 2 && (
                  <rect x="52" y="24" width="256" height="62" rx="14" fill="#14222c" stroke="#10b981" strokeOpacity="0.45" strokeWidth="1.6" />
                )}
                <rect x="74" y="32" width="212" height="46" rx="8" fill="#0d241b" stroke="#34d399" strokeOpacity="0.65" strokeWidth="1.4" />
                <line x1="180" y1="32" x2="180" y2="78" stroke="#34d399" strokeOpacity="0.4" strokeWidth="1" />
                <circle cx="180" cy="55" r="9" fill="none" stroke="#34d399" strokeOpacity="0.4" strokeWidth="1" />
                <rect x="74" y="42" width="18" height="26" fill="none" stroke="#34d399" strokeOpacity="0.4" strokeWidth="1" />
                <rect x="268" y="42" width="18" height="26" fill="none" stroke="#34d399" strokeOpacity="0.4" strokeWidth="1" />
                {[
                  [26, 14], [334, 14], [26, 96], [334, 96],
                ].map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r={stLevel >= 3 ? 4 : 2.5} fill="#a7f3d0" fillOpacity={0.75} />
                ))}
              </svg>
            </div>
          </div>

          {/* Global Sports Science Standard Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
              anySlip ? 'border-amber-500/40 bg-amber-950/20' : 'border-sky-500/30 bg-[#111720]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Cpu className={`h-4 w-4 shrink-0 ${anySlip ? 'text-amber-400' : 'text-sky-400'}`} />
              <div>
                <div className="font-semibold text-zinc-100">
                  Global Sports Science Standard:{' '}
                  <span className="text-sky-300">
                    {worldEraMeta.shortLabel} — {worldEraMeta.label}
                  </span>
                  <span className="ml-2 font-mono text-[11px] text-emerald-400">
                    ({Math.round((worldEraMeta.boostMult - 1) * 100) > 0
                      ? `+${Math.round((worldEraMeta.boostMult - 1) * 100)}% era boost`
                      : 'Baseline 1.00x'})
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400">
                  Facilities age relative to elite science standards (next era in Season {nextEraSeason}). Upgrading unlocks {worldEraMeta.shortLabel} boosts.
                </div>
              </div>
            </div>
            {anySlip && (
              <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300 whitespace-nowrap">
                Modernization Recommended
              </span>
            )}
          </div>

          {/* 5 Facility Cards */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {Object.values(state.facilities).map((fac) => {
              const facEra = fac.techEra ?? 1;
              const isBehindEra = facEra < worldTechEra;
              const isMax = fac.level >= fac.maxLevel && !isBehindEra;
              const isModernizeOnly = fac.level >= fac.maxLevel && isBehindEra;
              const isBuilding = state.activeConstruction?.facilityKey === fac.key;
              const blocked = Boolean(state.activeConstruction) && !isBuilding;
              const canAfford = state.cashBalance >= fac.upgradeCost;
              const boostPct = Math.round((getFacilityBoostMult(facEra) - 1) * 100);
              const worldBoostPct = Math.round((worldEraMeta.boostMult - 1) * 100);

              return (
                <div
                  key={fac.key}
                  className={`flex flex-col justify-between rounded-lg border p-4 space-y-3 ${
                    fac.downgradedWarning
                      ? 'border-amber-500/45 bg-[#111720]'
                      : 'border-zinc-800 bg-[#111720]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-zinc-100">{fac.name}</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              isBehindEra
                                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                                : 'border-sky-500/35 bg-sky-500/10 text-sky-300'
                            }`}
                          >
                            Gen {facEra}
                            {boostPct > 0 ? ` +${boostPct}%` : ''}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-emerald-400">
                          {facilityImpactText(fac.key)}
                        </div>
                      </div>
                      <div className="font-mono text-xs font-semibold tabular-nums text-zinc-300 shrink-0">
                        Lv {fac.level}/{fac.maxLevel}
                      </div>
                    </div>
                    {fac.downgradedWarning && (
                      <div className="flex items-center gap-1.5 rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        Slipped 1 level — upgrade to unlock Gen {worldTechEra} (+{worldBoostPct}%) boosts.
                      </div>
                    )}
                    {!fac.downgradedWarning && isBehindEra && (
                      <div className="text-[11px] text-amber-300/90">
                        Behind Gen {worldTechEra} standard — upgrade for +{worldBoostPct - boostPct}% stronger boosts.
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-400" title={fac.description}>
                      <span className="rounded border border-zinc-800 bg-[#0b0f14] px-2 py-0.5 text-zinc-300">{fac.benefitLabel}</span>
                      <span className="font-mono tabular-nums text-zinc-500">€{fac.upkeepPerWeek}k/wk · S{fac.lastUpgradedSeason ?? state.season}</span>
                    </div>
                    <div className="flex gap-1.5 pt-0.5">
                      {Array.from({ length: fac.maxLevel }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-1.5 flex-1 rounded-full ${
                            i < fac.level
                              ? fac.downgradedWarning
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                              : 'bg-zinc-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-zinc-800/70 pt-3">
                    <div className="font-mono text-xs text-zinc-400 tabular-nums">
                      {isMax
                        ? `State-of-the-art (${worldEraMeta.shortLabel})`
                        : `Cost ${formatCurrency(fac.upgradeCost)} · ${fac.upgradeWeeks}w`}
                    </div>
                    {isBuilding ? (
                      <span className="font-mono text-xs text-amber-300 tabular-nums">
                        Building ({state.activeConstruction?.weeksRemaining}w left)
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onStartUpgrade(fac.key)}
                        disabled={isMax || blocked || !canAfford}
                        className={`rounded-md px-3.5 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 disabled:bg-zinc-800 disabled:text-zinc-500 ${
                          isModernizeOnly
                            ? 'bg-sky-600 hover:bg-sky-500'
                            : 'bg-emerald-600 hover:bg-emerald-500'
                        }`}
                      >
                        {isMax
                          ? 'State-of-the-Art'
                          : isModernizeOnly
                            ? `Modernize (Gen ${worldTechEra})`
                            : isBehindEra
                              ? `Upgrade (Gen ${worldTechEra})`
                              : 'Start Upgrade'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 3: SPONSORS & DEALS ================= */}
      {subTab === 'sponsors' && (
        <div className="space-y-4">
          {/* Incoming Performance Offers */}
          {sponsorOffers.length > 0 && onRenewSponsor && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                  <Sparkles className="h-4 w-4" />
                  New Performance-Based Sponsor Offers ({sponsorOffers.length})
                </div>
                <span className="text-[11px] text-zinc-400">
                  Scaled to club reputation ({userClub.reputation}), trophies &amp; European standing
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                {sponsorOffers.map((offer) => {
                  const dealMeta = offer.dealType ? DEAL_TYPE_META[offer.dealType] : DEAL_TYPE_META.fixed;
                  const alreadyActiveBrand = sponsors.some(
                    (s) => s.slot !== offer.slot && s.brandName.toLowerCase() === offer.brandName.toLowerCase(),
                  );
                  return (
                    <div
                      key={offer.id}
                      className="flex flex-col justify-between gap-3 rounded-md border border-amber-500/25 bg-[#0d131a] p-3.5 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 truncate">
                            {SLOT_LABELS[offer.slot]}
                          </span>
                          {offer.tier && (
                            <span className={`rounded border px-1 py-px text-[9px] font-bold uppercase ${TIER_BADGE[offer.tier]}`}>
                              {offer.tier}
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-semibold" style={{ color: offer.accentColor }}>
                          {offer.brandName}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {offer.industry ? `${offer.industry} · ` : ''}
                          {offer.yearsRemaining}y term
                        </div>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          <span className={`rounded border px-1.5 py-px text-[9px] font-semibold ${dealMeta.badgeClass}`}>
                            {dealMeta.label}
                          </span>
                          {offer.signingBonus && offer.signingBonus > 0 && (
                            <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-px font-mono text-[9px] font-semibold text-emerald-300">
                              +€{offer.signingBonus.toFixed(1)}M cash
                            </span>
                          )}
                        </div>
                        {offer.bonusSummary && (
                          <div className="text-[10px] text-sky-300/90">{offer.bonusSummary}</div>
                        )}
                      </div>
                      <div className="flex items-center justify-between border-t border-zinc-800 pt-2.5">
                        <div className="font-mono tabular-nums">
                          <div className="font-semibold text-emerald-400">€{offer.weeklyValue.toFixed(2)}M/wk</div>
                          <div className="text-[10px] text-zinc-500">€{offer.annualValue.toFixed(1)}M/yr</div>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyActiveBrand}
                          onClick={() => onRenewSponsor(offer.slot, offer)}
                          className="rounded bg-amber-500 px-2.5 py-1 text-[10px] font-semibold text-zinc-950 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-500 whitespace-nowrap"
                        >
                          {alreadyActiveBrand ? 'Active' : 'Accept'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Partnerships Grid */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Handshake className="h-4 w-4 text-emerald-400" />
                  Active Commercial Partnerships
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-400">
                  Catalog: {catalogSummary.totalBrands} brands across {catalogSummary.industries.length} industries · Duplicate brands blocked
                </div>
              </div>
              <div className="font-mono text-xs text-emerald-400 tabular-nums">
                Total: €{sponsorWeekly.toFixed(2)}M/wk (€{(sponsorWeekly * 38).toFixed(1)}M/season)
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {sponsors.map((sp) => {
                const dealMeta = sp.dealType ? DEAL_TYPE_META[sp.dealType] : DEAL_TYPE_META.fixed;
                return (
                  <div
                    key={sp.id}
                    className="flex flex-col justify-between gap-3 rounded-md border border-zinc-800 bg-[#0d131a] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            {SLOT_LABELS[sp.slot]}
                          </span>
                          {sp.tier && (
                            <span className={`rounded border px-1.5 py-px text-[9px] font-bold uppercase ${TIER_BADGE[sp.tier]}`}>
                              {sp.tier}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-base font-semibold" style={{ color: sp.accentColor }}>
                          {sp.brandName}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {sp.industry ? `${sp.industry} · ` : ''}
                          {sp.tagline} · {sp.yearsRemaining}y left
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <span className={`rounded border px-1.5 py-px text-[10px] font-medium ${dealMeta.badgeClass}`}>
                            {dealMeta.label}
                          </span>
                          {sp.bonusSummary && (
                            <span className="text-[10px] text-sky-300 self-center">{sp.bonusSummary}</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right font-mono text-xs tabular-nums shrink-0">
                        <div className="text-sm font-semibold text-emerald-400">€{sp.weeklyValue.toFixed(2)}M/wk</div>
                        <div className="text-[10px] text-zinc-500">€{sp.annualValue.toFixed(1)}M/yr</div>
                      </div>
                    </div>

                    {onRenewSponsor && (
                      <div className="flex items-center justify-between border-t border-zinc-800/70 pt-2.5">
                        <span className="text-[10px] text-zinc-500">
                          Commercial Wing Lv {commLevel} boosts deal values
                        </span>
                        <button
                          type="button"
                          onClick={() => setModalSlot(sp.slot)}
                          className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                        >
                          Browse Brand Offers
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 4: LEDGER & PROJECTIONS ================= */}
      {subTab === 'ledger' && (
        <div className="space-y-4">
          {/* Weekly Cashflow Breakdown */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[10px] text-zinc-400">Est. Matchday/wk</div>
              <div className="mt-1 font-mono text-base font-bold text-emerald-400 tabular-nums">
                +€{estMatchdayWeeklyM.toFixed(2)}M
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[10px] text-zinc-400">Sponsors/wk</div>
              <div className="mt-1 font-mono text-base font-bold text-emerald-400 tabular-nums">
                +€{sponsorWeekly.toFixed(2)}M
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[10px] text-zinc-400">Broadcast TV/wk</div>
              <div className="mt-1 font-mono text-base font-bold text-emerald-400 tabular-nums">
                +€{estBroadcastWeeklyM.toFixed(2)}M
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[10px] text-zinc-400">Payroll/wk</div>
              <div className="mt-1 font-mono text-base font-bold text-rose-400 tabular-nums">
                -€{actualWageM.toFixed(2)}M
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[10px] text-zinc-400">Upkeep &amp; Ops/wk</div>
              <div className="mt-1 font-mono text-base font-bold text-rose-300 tabular-nums">
                -€{estWeeklyOpsM.toFixed(2)}M
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[10px] text-zinc-400">Est. Net/wk</div>
              <div
                className={`mt-1 font-mono text-base font-bold tabular-nums ${
                  estWeeklyNetM >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {estWeeklyNetM >= 0 ? '+' : ''}€{estWeeklyNetM.toFixed(2)}M
              </div>
            </div>
          </div>

          {/* Debt & Season Run-Rate Forecast */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Wallet className="h-4 w-4 text-amber-400" />
                Cash, Debt &amp; Deferred Obligations
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded border border-zinc-800 bg-[#0b0f14] p-3">
                  <div className="text-[10px] text-zinc-500">Current Cash</div>
                  <div className={`mt-0.5 font-mono text-base font-bold ${state.cashBalance < 0 ? 'text-rose-400' : 'text-zinc-100'}`}>
                    {formatCurrency(state.cashBalance)}
                  </div>
                </div>
                <div className="rounded border border-zinc-800 bg-[#0b0f14] p-3">
                  <div className="text-[10px] text-zinc-500">Deferred Transfer Debt</div>
                  <div className={`mt-0.5 font-mono text-base font-bold ${deferredObligations > 0 ? 'text-amber-300' : 'text-zinc-300'}`}>
                    {formatCurrency(deferredObligations)}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-zinc-400">
                {state.cashBalance < 0
                  ? 'Overdraft active: weekly debt interest charges apply until your cash balance returns positive.'
                  : deferredObligations > 0
                    ? 'Installment fees settle gradually out of weekly cashflow across future matchweeks.'
                    : 'Zero transfer debt obligations recorded. Club balance sheet is clean.'}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <TrendingUp className="h-4 w-4 text-emerald-400" />
                38-Week Season Run-Rate Forecast
              </div>
              <div className="space-y-1.5 text-xs font-mono tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="font-sans text-zinc-400">Projected Operating Income</span>
                  <span className="text-emerald-400">+{formatCurrency(estWeeklyIncomeM * 38)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-sans text-zinc-400">Projected Wages &amp; Ops</span>
                  <span className="text-rose-400">-{formatCurrency((actualWageM + estWeeklyOpsM) * 38)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-800 pt-1.5">
                  <span className="font-sans font-semibold text-zinc-200">Projected Operating Balance</span>
                  <span className={`font-bold ${estWeeklyNetM >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {estWeeklyNetM >= 0 ? '+' : ''}
                    {formatCurrency(estWeeklyNetM * 38)}
                  </span>
                </div>
              </div>
              <p className="text-[10px] text-zinc-500">
                Excludes cup prize runs, player trading fees, facility construction, and season-end league payouts.
              </p>
            </div>
          </div>

          {/* Full Settled Weekly Ledger */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Receipt className="h-4 w-4 text-sky-400" />
                Weekly Financial Ledger (€M)
              </div>
              <span className="text-[11px] text-zinc-500 font-mono">
                {settledLedger.length} settled week{settledLedger.length === 1 ? '' : 's'}
              </span>
            </div>
            {renderLedgerTable(settledLedger, false)}
          </div>
        </div>
      )}

      {/* ================= BROWSE BRAND OFFERS MODAL ================= */}
      {modalSlot && onRenewSponsor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModalSlot(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl border border-zinc-800 bg-[#0e141b] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  {SLOT_LABELS[modalSlot]}
                </div>
                <h2 className="mt-0.5 font-display text-2xl font-bold text-zinc-100">
                  Competing Brand Offers
                </h2>
                {activeModalSponsor && (
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Current deal:{' '}
                    <span className="font-semibold" style={{ color: activeModalSponsor.accentColor }}>
                      {activeModalSponsor.brandName}
                    </span>{' '}
                    · €{activeModalSponsor.weeklyValue.toFixed(2)}M/wk (€{activeModalSponsor.annualValue.toFixed(1)}M/yr ·{' '}
                    {activeModalSponsor.yearsRemaining}y left)
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canRefreshOffers}
                  onClick={() => {
                    setRefreshSeed((n) => n + 1);
                    setLastRefreshWeek(currentAbsWeek);
                  }}
                  title={
                    canRefreshOffers
                      ? 'Solicit a fresh set of competing sponsors (once per matchweek)'
                      : 'Already refreshed this matchweek — advance a week to refresh again'
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#111720] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {canRefreshOffers ? 'Rotate Offers' : 'Refreshed (1w cooldown)'}
                </button>
                <button
                  type="button"
                  onClick={() => setModalSlot(null)}
                  className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  aria-label="Close brand offers"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-5 space-y-3">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {modalOffers.map((offer) => {
                  const dealMeta = offer.dealType ? DEAL_TYPE_META[offer.dealType] : DEAL_TYPE_META.fixed;
                  const deltaWk = activeModalSponsor
                    ? Number((offer.weeklyValue - activeModalSponsor.weeklyValue).toFixed(2))
                    : 0;
                  const isCurrentBrand = activeModalSponsor?.brandName === offer.brandName;
                  const totalContractVal = Number(
                    (offer.annualValue * offer.yearsRemaining + (offer.signingBonus ?? 0)).toFixed(1),
                  );

                  return (
                    <div
                      key={offer.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-800 bg-[#111720] p-4 hover:border-emerald-500/45 transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {offer.tier && (
                                <span className={`rounded border px-1.5 py-px text-[9px] font-bold uppercase ${TIER_BADGE[offer.tier]}`}>
                                  {offer.tier}
                                </span>
                              )}
                              {offer.industry && (
                                <span className="text-[10px] text-zinc-500">{offer.industry}</span>
                              )}
                            </div>
                            <div className="mt-1 text-base font-semibold truncate" style={{ color: offer.accentColor }}>
                              {offer.brandName}
                            </div>
                            <div className="text-[11px] text-zinc-400">{offer.tagline}</div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${dealMeta.badgeClass}`}>
                            {dealMeta.label}
                          </span>
                          <span className="rounded border border-zinc-700 bg-[#0b0f14] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                            {offer.yearsRemaining}y term
                          </span>
                        </div>

                        <div className="rounded-md border border-zinc-800/80 bg-[#0b0f14] p-2.5 space-y-1 font-mono text-xs tabular-nums">
                          <div className="flex items-center justify-between">
                            <span className="font-sans text-[11px] text-zinc-400">Weekly</span>
                            <span className="font-semibold text-emerald-400">€{offer.weeklyValue.toFixed(2)}M/wk</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="font-sans text-[11px] text-zinc-400">Annual</span>
                            <span className="text-zinc-200">€{offer.annualValue.toFixed(1)}M/yr</span>
                          </div>
                          {offer.signingBonus && offer.signingBonus > 0 && (
                            <div className="flex items-center justify-between">
                              <span className="font-sans text-[11px] text-amber-300">Signing Bonus</span>
                              <span className="font-semibold text-amber-300">+€{offer.signingBonus.toFixed(1)}M</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between border-t border-zinc-800 pt-1">
                            <span className="font-sans text-[10px] text-zinc-500">Total Value</span>
                            <span className="text-zinc-300">€{totalContractVal.toFixed(1)}M</span>
                          </div>
                        </div>

                        {offer.bonusSummary && (
                          <div className="flex items-center gap-1.5 text-[10px] text-sky-300">
                            <Award className="h-3.5 w-3.5 shrink-0" />
                            <span>{offer.bonusSummary}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-zinc-800 pt-3">
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums ${
                            deltaWk > 0 ? 'text-emerald-400' : deltaWk < 0 ? 'text-rose-400' : 'text-zinc-500'
                          }`}
                        >
                          {activeModalSponsor
                            ? `${deltaWk >= 0 ? '+' : ''}€${deltaWk.toFixed(2)}M/wk vs current`
                            : `Min rep ${offer.minReputation}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onRenewSponsor(modalSlot, offer);
                            setModalSlot(null);
                          }}
                          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                        >
                          {isCurrentBrand ? 'Renew' : 'Sign Deal'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="text-[11px] text-zinc-500 text-center">
                Showing {modalOffers.length} competing offers scaled to {userClub.name} (Rep {userClub.reputation}, Commercial Wing Lv {commLevel}).
                Upfront signing bonuses deposit directly into Club Cash upon signing.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
