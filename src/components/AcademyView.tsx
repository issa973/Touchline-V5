import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CalendarClock,
  GraduationCap,
  PlaneTakeoff,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { LEAGUES } from '../data/leagues';
import {
  getAcademyFacilityMetrics,
  getDevelopmentFocusBoostedAttrs,
  getDevelopmentFocusHint,
  getSuitableLoanClubs,
  getYouthPotentialTag,
  getYouthReadinessStatus,
  type MiniAttrKey,
} from '../engine/simulation';
import type {
  AutoAcademyPolicy,
  Club,
  DevelopmentFocus,
  GameState,
  Player,
  Position,
  StaffDelegationMode,
} from '../types/game';
import { formatCurrency } from '../utils/format';
import { ClubCrest } from './shared/ClubCrest';
import { SquadSortBar, comparePositions, type SortDir } from './shared/SquadSortBar';

type AcademySubTab = 'prospects' | 'loans' | 'graduates';

interface AcademyViewProps {
  state: GameState;
  onSetFocus: (playerId: string, focus: DevelopmentFocus) => void;
  onSetMentor: (playerId: string, mentorId: string | null) => void;
  onPromote: (playerId: string) => void;
  onRelease: (playerId: string) => void;
  onSetDelegationMode: (mode: StaffDelegationMode) => void;
  onSetAutoPolicy: (policy: AutoAcademyPolicy) => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenIntakeModal?: () => void;
  onProposeLoanOut?: (playerId: string, targetClubId: string, wagePct?: number) => void;
  onRecallLoan?: (playerId: string) => void;
}

const FOCUS_OPTIONS: DevelopmentFocus[] = [
  'Balanced',
  'Physical',
  'Technical',
  'Tactical',
  'Finishing',
  'Playmaking',
  'Defending',
  'Goalkeeping',
];

const ACADEMY_POLICIES: Array<{ id: AutoAcademyPolicy; short: string; desc: string }> = [
  { id: 'balanced', short: 'Balanced', desc: 'Staff assign position plans, pair mentors & promote ready U19s.' },
  { id: 'fast-track', short: 'Fast-Track', desc: 'Promote top prospects early to earn senior match minutes.' },
  { id: 'patient', short: 'Patient', desc: 'Keep talents in the academy until closer to first-team level.' },
];

const MINI_ATTRS: Array<{ key: MiniAttrKey; label: string }> = [
  { key: 'pace', label: 'PAC' },
  { key: 'shooting', label: 'SHO' },
  { key: 'passing', label: 'PAS' },
  { key: 'dribbling', label: 'DRI' },
  { key: 'defending', label: 'DEF' },
  { key: 'physical', label: 'PHY' },
];

const PRIORITY_POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];

function attrColorClass(value: number): string {
  if (value >= 80) return 'text-emerald-400';
  if (value >= 68) return 'text-sky-300';
  if (value >= 56) return 'text-zinc-200';
  return 'text-zinc-400';
}

function getLeagueNameForClub(club?: Club): string {
  if (!club?.leagueId) return 'European League';
  return LEAGUES[club.leagueId]?.name ?? 'League';
}

function getLoanDurationLabel(player: Player, currentSeason: number, currentWeek: number, totalWeeks: number): string {
  const retSeason = player.loanReturnSeason ?? currentSeason + 1;
  const seasonsLeft = Math.max(0, retSeason - currentSeason);
  if (seasonsLeft <= 0) return 'Returning now';
  const weeksRemaining = Math.max(1, (seasonsLeft - 1) * totalWeeks + (totalWeeks - currentWeek + 1));
  return `${weeksRemaining}w left · S${retSeason}`;
}

function getPlayerAvgRating(p: Player): number | null {
  if (p.stats.ratingCount > 0 && p.stats.ratingSum > 0) {
    return Number((p.stats.ratingSum / p.stats.ratingCount).toFixed(2));
  }
  if (p.form && p.form.length > 0) {
    return Number((p.form.reduce((a, b) => a + b, 0) / p.form.length).toFixed(2));
  }
  return null;
}

export function AcademyView({
  state,
  onSetFocus,
  onSetMentor,
  onPromote,
  onRelease,
  onSetDelegationMode,
  onSetAutoPolicy,
  onOpenPlayer,
  onOpenIntakeModal,
  onProposeLoanOut,
  onRecallLoan,
}: AcademyViewProps) {
  const [subTab, setSubTab] = useState<AcademySubTab>('prospects');
  const [sortBy, setSortBy] = useState<'pot' | 'ovr' | 'age' | 'value' | 'xp' | 'momentum' | 'pos' | 'name'>('pot');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [loanModalPlayerId, setLoanModalPlayerId] = useState<string | null>(null);
  const [loanWagePct, setLoanWagePct] = useState<number>(80);

  const clubMap = useMemo(() => {
    const map = new Map<string, Club>();
    for (const c of state.clubs) map.set(c.id, c);
    return map;
  }, [state.clubs]);

  const userClub = clubMap.get(state.userClubId) ?? state.clubs[0];

  const prospects = useMemo(() => {
    const mult = sortDir === 'asc' ? 1 : -1;
    return state.players
      .filter((p) => p.clubId === state.userClubId && p.isYouthProspect)
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name) * mult;
        if (sortBy === 'pos') return comparePositions(a.position, b.position) * mult;
        if (sortBy === 'age') return (a.age - b.age) * mult;
        if (sortBy === 'ovr') return (a.overall - b.overall) * mult;
        if (sortBy === 'value') return (a.marketValue - b.marketValue) * mult;
        if (sortBy === 'xp') return ((a.xpProgress ?? 0) - (b.xpProgress ?? 0)) * mult;
        if (sortBy === 'momentum') return (a.breakoutMomentum - b.breakoutMomentum) * mult;
        return (a.potential - b.potential || a.overall - b.overall) * mult;
      });
  }, [state.players, state.userClubId, sortBy, sortDir]);

  // Every academy prospect AND U23 / graduate player owned by the user currently out on loan
  const loanedOutWatch = useMemo(
    () =>
      state.players
        .filter(
          (p) =>
            p.loanedFromClubId === state.userClubId &&
            Boolean(p.loanedToClubId) &&
            (p.isYouthProspect || p.isAcademyGraduate || p.age <= 23),
        )
        .sort((a, b) => b.potential - a.potential || b.overall - a.overall),
    [state.players, state.userClubId],
  );

  // All academy graduates tracked from this club (still at club, on loan, or sold elsewhere)
  const graduates = useMemo(
    () =>
      state.players
        .filter(
          (p) =>
            !p.isYouthProspect &&
            (p.academyGraduateClubId === state.userClubId ||
              (p.isAcademyGraduate && (p.clubId === state.userClubId || p.loanedFromClubId === state.userClubId))),
        )
        .sort(
          (a, b) =>
            (b.academyPromotedSeason ?? 0) - (a.academyPromotedSeason ?? 0) ||
            b.overall - a.overall,
        ),
    [state.players, state.userClubId],
  );

  const seniorMentors = useMemo(
    () =>
      state.players
        .filter((p) => p.clubId === state.userClubId && !p.isYouthProspect && !p.loanedToClubId && p.age >= 24)
        .sort((a, b) => b.overall - a.overall),
    [state.players, state.userClubId],
  );

  const academyFac = state.facilities.academy;
  const coaches = state.training?.coaches ?? [];
  const hoyd = coaches.find((c) => c.role === 'Head of Youth Dev');
  const u21Coach = coaches.find((c) => c.role === 'U21 Coach');
  const academyMetrics = getAcademyFacilityMetrics(
    state.facilities,
    coaches,
    userClub?.reputation ?? 70,
    state.scouts,
  );
  const pendingIntake = state.pendingYouthIntake ?? [];
  const academyMode: StaffDelegationMode = state.delegation?.academyMode ?? 'assisted';
  const academyPolicy: AutoAcademyPolicy = state.delegation?.academyPolicy ?? 'balanced';
  const activePolicyMeta = ACADEMY_POLICIES.find((p) => p.id === academyPolicy) ?? ACADEMY_POLICIES[0];
  const weeksUntilIntake = Math.max(0, state.totalWeeks - state.week + 1);
  const expectedIntakeSize = academyFac.level >= 4 ? '4–5' : academyFac.level >= 2 ? '3–4' : '3';

  // Loan Watch summary metrics
  const loanSummary = useMemo(() => {
    const count = loanedOutWatch.length;
    if (count === 0) return { count: 0, avgOvrGain: 0, totalApps: 0, totalGa: 0 };
    const totalGain = loanedOutWatch.reduce((sum, p) => {
      const start = p.loanStartOvr ?? state.seasonStartOveralls?.[p.id] ?? p.overall;
      return sum + (p.overall - start);
    }, 0);
    const totalApps = loanedOutWatch.reduce((sum, p) => sum + p.stats.appearances, 0);
    const totalGa = loanedOutWatch.reduce((sum, p) => sum + p.stats.goals + p.stats.assists, 0);
    return {
      count,
      avgOvrGain: Number((totalGain / count).toFixed(1)),
      totalApps,
      totalGa,
    };
  }, [loanedOutWatch, state.seasonStartOveralls]);

  // Positional depth preview for next intake forecast
  const positionNeeds = useMemo(() => {
    const seniors = state.players.filter(
      (p) => p.clubId === state.userClubId && !p.isYouthProspect && !p.loanedToClubId,
    );
    return PRIORITY_POSITIONS.map((pos) => {
      const seniorCount = seniors.filter((p) => p.position === pos).length;
      const youthCount = prospects.filter((p) => p.position === pos).length;
      const avgAge =
        seniors.filter((p) => p.position === pos).reduce((s, p) => s + p.age, 0) /
        Math.max(1, seniorCount);
      return {
        pos,
        seniorCount,
        youthCount,
        needScore: (seniorCount === 0 ? 4 : seniorCount === 1 ? 2 : 0) + (youthCount === 0 ? 2 : 0) + (avgAge >= 29 ? 1.5 : 0),
      };
    }).sort((a, b) => b.needScore - a.needScore);
  }, [state.players, state.userClubId, prospects]);

  const loanModalPlayer = loanModalPlayerId
    ? state.players.find((p) => p.id === loanModalPlayerId) ?? null
    : null;
  const suitableLoanClubs = useMemo(() => {
    if (!loanModalPlayer) return [];
    return getSuitableLoanClubs(loanModalPlayer, state.clubs, state.userClubId).slice(0, 14);
  }, [loanModalPlayer, state.clubs, state.userClubId]);

  const totalFeesEarned = useMemo(
    () => graduates.reduce((sum, g) => sum + (g.academySaleFee ?? 0), 0),
    [graduates],
  );

  return (
    <div className="space-y-5">
      {/* ================= COMPACT PINNED HEADER + 3 SUB-TABS ================= */}
      <div className="sticky top-0 z-10 -mx-3 border-b border-zinc-800/80 bg-[#0b0f14]/95 px-3 pb-3 pt-1 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-7 lg:px-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div>
              <h1 className="font-display text-3xl font-bold tracking-wide text-zinc-100 leading-none">
                Youth Academy
              </h1>
              <div className="mt-1 text-[11px] text-zinc-400">
                {academyFac.name} · Lv {academyFac.level}/{academyFac.maxLevel} · {academyFac.benefitLabel}
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#111720] p-1">
              {(
                [
                  { id: 'prospects', label: `Prospects (${prospects.length})`, icon: Users },
                  { id: 'loans', label: `Loan Watch (${loanedOutWatch.length})`, icon: PlaneTakeoff },
                  { id: 'graduates', label: 'Graduates & Intake', icon: GraduationCap },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = subTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSubTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* HoYD Auto / Full Manual Toggle */}
          <div className="flex items-center rounded-lg border border-zinc-700 bg-[#111720] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onSetDelegationMode('assisted')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                academyMode === 'assisted' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              HoYD Auto
            </button>
            <button
              type="button"
              onClick={() => onSetDelegationMode('manual')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                academyMode === 'manual' ? 'bg-sky-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Full Manual
            </button>
          </div>
        </div>

        {/* Compact KPI Strip */}
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-zinc-800/80 bg-[#111720] px-4 py-2.5 text-xs font-mono tabular-nums">
          <div className="flex items-center gap-1.5">
            <span className="font-sans text-[11px] text-zinc-400">Academy</span>
            <span className="font-bold text-zinc-100">
              Lv {academyFac.level}/{academyFac.maxLevel}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-sans text-[11px] text-zinc-400">Slots</span>
            <span className={`font-bold ${prospects.length >= academyMetrics.maxAcademySize ? 'text-rose-400' : 'text-zinc-100'}`}>
              {prospects.length} / {academyMetrics.maxAcademySize}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-sans text-[11px] text-zinc-400">Weekly XP</span>
            <span className="font-bold text-emerald-400">{academyMetrics.xpMultiplier.toFixed(2)}×</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-sans text-[11px] text-zinc-400">Wonderkid Odds</span>
            <span className="font-bold text-amber-300">{academyMetrics.wonderkidOddsPct}%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-sans text-[11px] text-zinc-400">Intake Bonus</span>
            <span className="font-bold text-sky-300">
              {academyMetrics.intakeOvrBonus >= 0 ? '+' : ''}
              {academyMetrics.intakeOvrBonus.toFixed(1)} OVR /{' '}
              {academyMetrics.intakePotBonus >= 0 ? '+' : ''}
              {academyMetrics.intakePotBonus.toFixed(1)} POT
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {pendingIntake.length > 0 && onOpenIntakeModal ? (
              <button
                type="button"
                onClick={onOpenIntakeModal}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1 font-sans text-[11px] font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
              >
                <Sparkles className="h-3 w-3" />
                Intake Ready ({pendingIntake.length})
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded border border-zinc-700/80 bg-[#0b0f14] px-2.5 py-0.5 font-sans text-[11px] text-zinc-300 whitespace-nowrap">
                <CalendarClock className="h-3 w-3 text-sky-400" />
                Intake in {weeksUntilIntake}w
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Annual Youth Intake Day Alert Banner */}
      {pendingIntake.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/50 bg-emerald-950/35 px-4 py-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <div className="text-xs font-bold text-emerald-200">
                Season {state.season} Youth Intake Ready ({pendingIntake.length} Trialist{pendingIntake.length === 1 ? '' : 's'})
              </div>
              <p className="mt-0.5 text-[11px] text-emerald-100/80">
                Review potential ranges, traits, and attributes before signing youngsters ({prospects.length}/{academyMetrics.maxAcademySize} slots used).
              </p>
            </div>
          </div>
          {onOpenIntakeModal && (
            <button
              type="button"
              onClick={onOpenIntakeModal}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Open Intake Review ({pendingIntake.length})
            </button>
          )}
        </div>
      )}

      {/* ================= TAB 1: PROSPECTS ================= */}
      {subTab === 'prospects' && (
        <div className="space-y-4">
          {/* Compact Inline Pathway Selector + Sort Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#111720] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {academyMode === 'assisted' ? (
                <>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Pathway
                  </span>
                  <div className="flex items-center rounded-md border border-zinc-700 bg-[#0b0f14] p-0.5">
                    {ACADEMY_POLICIES.map((pol) => {
                      const active = academyPolicy === pol.id;
                      return (
                        <button
                          key={pol.id}
                          type="button"
                          onClick={() => onSetAutoPolicy(pol.id)}
                          title={pol.desc}
                          className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-emerald-600 text-white'
                              : 'text-zinc-400 hover:text-zinc-100'
                          }`}
                        >
                          {pol.short}
                        </button>
                      );
                    })}
                  </div>
                  <span className="hidden xl:inline text-[11px] text-zinc-500">
                    {activePolicyMeta.desc}
                  </span>
                </>
              ) : (
                <span className="text-xs text-zinc-400">
                  Full Manual mode · You manage every focus, mentor, loan, and promotion.
                </span>
              )}
            </div>

            <SquadSortBar
              value={sortBy}
              dir={sortDir}
              onChangeValue={(v) => setSortBy(v as typeof sortBy)}
              onToggleDir={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              options={[
                { value: 'pot', label: 'Potential' },
                { value: 'ovr', label: 'OVR' },
                { value: 'age', label: 'Age' },
                { value: 'value', label: 'Value' },
                { value: 'xp', label: 'XP' },
                { value: 'momentum', label: 'Momentum' },
                { value: 'pos', label: 'Position' },
                { value: 'name', label: 'Name' },
              ]}
            />
          </div>

          {prospects.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] py-14 text-center text-xs text-zinc-500">
              Your academy group is currently empty. New prospects arrive in the Season {state.season + 1} youth intake.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {prospects.map((p) => {
                const potTag = getYouthPotentialTag(p);
                const loanClub = p.loanedToClubId ? clubMap.get(p.loanedToClubId) : undefined;
                const isOnLoan = Boolean(p.loanedToClubId && loanClub);
                const readiness = getYouthReadinessStatus(p, userClub?.strength ?? 70, loanClub?.name);
                const seasonStartOvr = state.seasonStartOveralls?.[p.id] ?? p.overall;
                const seasonDelta = p.overall - seasonStartOvr;
                const boostedAttrs = new Set(getDevelopmentFocusBoostedAttrs(p.developmentFocus));

                const potToneCls =
                  potTag.tone === 'amber'
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                    : potTag.tone === 'emerald'
                      ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                      : potTag.tone === 'sky'
                        ? 'border-sky-500/45 bg-sky-500/15 text-sky-300'
                        : 'border-zinc-700 bg-zinc-800/70 text-zinc-300';
                const readyToneCls =
                  readiness.tone === 'emerald'
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                    : readiness.tone === 'sky'
                      ? 'border-sky-500/45 bg-sky-500/15 text-sky-300'
                      : readiness.tone === 'rose'
                        ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                        : 'border-zinc-700 bg-zinc-800/60 text-zinc-400';

                return (
                  <div
                    key={p.id}
                    className={`rounded-lg border bg-[#111720] p-4 space-y-3.5 transition-colors ${
                      isOnLoan ? 'border-sky-500/35' : 'border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenPlayer(p.id)}
                          className="font-display text-2xl font-bold tracking-wide text-zinc-100 hover:text-emerald-400 leading-none truncate block"
                        >
                          {p.name}
                        </button>
                        <div className="text-[11px] text-zinc-400">
                          {p.position} · {p.age}y · {p.nationality} · {formatCurrency(p.marketValue)}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${potToneCls}`}>
                            {potTag.label}
                          </span>
                          {isOnLoan && loanClub ? (
                            <span
                              className="inline-flex items-center gap-1 rounded border border-sky-500/50 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-300"
                              title={`${getLeagueNameForClub(loanClub)} · ${getLoanDurationLabel(p, state.season, state.week, state.totalWeeks)}`}
                            >
                              <PlaneTakeoff className="h-3 w-3 shrink-0" />
                              ON LOAN · {loanClub.name}
                            </span>
                          ) : (
                            <span
                              title={readiness.hint}
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${readyToneCls}`}
                            >
                              {readiness.label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="text-lg font-bold text-zinc-100 leading-tight">
                          {p.overall}{' '}
                          <span className="text-xs font-normal text-sky-400">→ {p.potential}</span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-end gap-1.5 text-[10px]">
                          <span
                            className={`rounded px-1.5 py-px font-semibold ${
                              seasonDelta > 0
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : seasonDelta < 0
                                  ? 'bg-rose-500/15 text-rose-300'
                                  : 'bg-zinc-800/80 text-zinc-400'
                            }`}
                          >
                            {seasonDelta > 0 ? `+${seasonDelta}` : seasonDelta} OVR this season
                          </span>
                        </div>
                        <div className="mt-1 text-[10px] text-zinc-500">
                          {p.traits.length > 0 ? p.traits.slice(0, 2).join(' · ') : 'Developing traits'}
                        </div>
                      </div>
                    </div>

                    {/* Active Loan Details Bar */}
                    {isOnLoan && loanClub && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sky-500/30 bg-sky-500/8 px-3 py-2 text-[11px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <ClubCrest club={loanClub} size="sm" />
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-sky-200">
                              {loanClub.name} · {getLeagueNameForClub(loanClub)}
                            </div>
                            <div className="font-mono text-[10px] text-zinc-400 tabular-nums">
                              {getLoanDurationLabel(p, state.season, state.week, state.totalWeeks)} ·{' '}
                              {p.loanWagePct ?? 80}% wages paid · {p.stats.appearances} apps
                            </div>
                          </div>
                        </div>
                        {onRecallLoan && (
                          <button
                            type="button"
                            onClick={() => onRecallLoan(p.id)}
                            disabled={!state.transferWindowOpen}
                            title={
                              state.transferWindowOpen
                                ? `Recall ${p.name} immediately`
                                : 'Recalls are only permitted when the transfer window is open'
                            }
                            className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/12 px-2.5 py-1 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Recall
                          </button>
                        )}
                      </div>
                    )}

                    {/* 6-Attribute Mini-Grid (with Development Focus highlight) */}
                    <div className="grid grid-cols-6 gap-1.5 font-mono tabular-nums">
                      {MINI_ATTRS.map(({ key, label }) => {
                        const val = p.attributes[key];
                        const isBoosted = boostedAttrs.has(key);
                        return (
                          <div
                            key={key}
                            title={
                              isBoosted
                                ? `${label} is boosted by ${p.developmentFocus} focus`
                                : label
                            }
                            className={`rounded-md border px-1.5 py-1.5 text-center transition-colors ${
                              isBoosted
                                ? 'border-emerald-500/50 bg-emerald-500/10'
                                : 'border-zinc-800/80 bg-[#0b0f14]'
                            }`}
                          >
                            <div
                              className={`text-[9px] font-sans font-semibold tracking-wider ${
                                isBoosted ? 'text-emerald-300' : 'text-zinc-500'
                              }`}
                            >
                              {label}
                            </div>
                            <div className={`text-xs font-bold leading-tight mt-0.5 ${attrColorClass(val)}`}>
                              {val}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* XP & Breakout Bars */}
                    <div className="grid grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-zinc-400">
                          <span>Next +1 OVR</span>
                          <span className="font-mono tabular-nums">{Math.round(p.xpProgress ?? 0)}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.min(100, p.xpProgress ?? 0)}%` }}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-zinc-400">
                          <span>Breakout Momentum</span>
                          <span className="font-mono tabular-nums">{Math.round(p.breakoutMomentum)}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-sky-400"
                            style={{ width: `${Math.min(100, p.breakoutMomentum)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Focus & Mentor Controls */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label className="text-[10px] text-zinc-400">
                        Development Focus (+15% XP · {getDevelopmentFocusHint(p.developmentFocus)})
                        <select
                          value={p.developmentFocus ?? 'Balanced'}
                          onChange={(e) => onSetFocus(p.id, e.target.value as DevelopmentFocus)}
                          className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0e141b] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                        >
                          {FOCUS_OPTIONS.map((f) => (
                            <option key={f} value={f}>
                              {f} ({getDevelopmentFocusHint(f)})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[10px] text-zinc-400">
                        Senior Mentor {isOnLoan ? '(paused while on loan)' : '(+35% XP)'}
                        <select
                          value={p.mentorId ?? ''}
                          disabled={isOnLoan}
                          onChange={(e) => onSetMentor(p.id, e.target.value || null)}
                          className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0e141b] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="">No mentor assigned</option>
                          {seniorMentors.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.position}, {m.overall})
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Action Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-3">
                      <span className="text-[10px] text-zinc-500">{readiness.hint}</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRelease(p.id)}
                          disabled={isOnLoan}
                          title={isOnLoan ? 'Recall from loan before releasing' : 'Release prospect'}
                          className="rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          Release
                        </button>
                        {onProposeLoanOut && (
                          <button
                            type="button"
                            disabled={isOnLoan || !state.transferWindowOpen}
                            onClick={() => {
                              setLoanWagePct(80);
                              setLoanModalPlayerId(p.id);
                            }}
                            title={
                              isOnLoan
                                ? `Already on loan at ${loanClub?.name}`
                                : !state.transferWindowOpen
                                  ? 'Transfer window closed — outgoing loans reopen next window'
                                  : 'Send this prospect out on loan for match minutes'
                            }
                            className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                              readiness.label === 'Ready for Loan' && !isOnLoan
                                ? 'border-sky-500/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                                : 'border-zinc-700 bg-[#0b0f14] text-zinc-200 hover:border-sky-500/50 hover:text-sky-300'
                            }`}
                          >
                            <PlaneTakeoff className="h-3.5 w-3.5" />
                            Loan Out
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isOnLoan}
                          onClick={() => onPromote(p.id)}
                          title={
                            isOnLoan
                              ? 'Recall from loan before promoting to first team'
                              : 'Promote to senior squad'
                          }
                          className="rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Promote to First Team
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: LOAN WATCH ================= */}
      {subTab === 'loans' && (
        <div className="space-y-4">
          {/* Loan Watch Summary KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3.5">
              <div className="text-[11px] text-zinc-400">Active Loans</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-sky-400">
                {loanSummary.count}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3.5">
              <div className="text-[11px] text-zinc-400">Avg OVR Gain on Loan</div>
              <div className={`mt-1 font-mono text-2xl font-bold tabular-nums ${loanSummary.avgOvrGain > 0 ? 'text-emerald-400' : 'text-zinc-100'}`}>
                {loanSummary.avgOvrGain > 0 ? `+${loanSummary.avgOvrGain}` : loanSummary.avgOvrGain}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3.5">
              <div className="text-[11px] text-zinc-400">Combined Apps</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-zinc-100">
                {loanSummary.totalApps}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3.5">
              <div className="text-[11px] text-zinc-400">Combined G+A</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
                {loanSummary.totalGa}
              </div>
            </div>
          </div>

          {loanedOutWatch.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] py-14 text-center space-y-2 px-4">
              <PlaneTakeoff className="mx-auto h-7 w-7 text-zinc-600" />
              <div className="text-sm font-semibold text-zinc-200">No youngsters currently out on loan</div>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Loan out academy prospects or U23 squad players for regular senior match minutes (<strong className="text-sky-300">1.32× XP</strong>) and track their progression here.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('prospects')}
                className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                Browse Prospects
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-500 bg-[#0f151d]">
                    <th className="px-4 py-2.5 text-left font-medium">Player</th>
                    <th className="px-3 py-2.5 text-left font-medium">Destination &amp; League</th>
                    <th className="px-3 py-2.5 text-right font-medium">OVR → POT</th>
                    <th className="px-3 py-2.5 text-right font-medium">Loan Growth</th>
                    <th className="px-3 py-2.5 text-right font-medium">Apps / G+A</th>
                    <th className="px-3 py-2.5 text-right font-medium">Avg Rtg</th>
                    <th className="px-3 py-2.5 text-right font-medium">Wage Split</th>
                    <th className="px-3 py-2.5 text-right font-medium">Duration</th>
                    <th className="px-4 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {loanedOutWatch.map((p) => {
                    const dest = p.loanedToClubId ? clubMap.get(p.loanedToClubId) : undefined;
                    const startOvr = p.loanStartOvr ?? state.seasonStartOveralls?.[p.id] ?? p.overall;
                    const gain = p.overall - startOvr;
                    const avgRtg = getPlayerAvgRating(p);
                    const tag = p.isYouthProspect
                      ? 'Academy'
                      : p.isAcademyGraduate
                        ? 'Graduate'
                        : 'U23';
                    return (
                      <tr key={p.id} className="hover:bg-zinc-800/25 transition-colors">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => onOpenPlayer(p.id)}
                            className="font-semibold text-zinc-100 hover:text-emerald-400 text-left"
                          >
                            {p.name}
                          </button>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-400">
                            <span>{p.position} · {p.age}y</span>
                            <span className="rounded border border-zinc-700 bg-zinc-800/70 px-1 py-px text-[9px] font-semibold uppercase text-zinc-300">
                              {tag}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {dest ? (
                            <div className="flex items-center gap-2 min-w-0">
                              <ClubCrest club={dest} size="sm" />
                              <div className="min-w-0">
                                <div className="truncate font-medium text-zinc-100">{dest.name}</div>
                                <div className="truncate text-[10px] text-zinc-500">
                                  {getLeagueNameForClub(dest)}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <span className="text-zinc-500">Unknown Club</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">
                          <span className="font-bold text-zinc-100">{p.overall}</span>{' '}
                          <span className="text-sky-400">→ {p.potential}</span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                              gain > 0
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : gain < 0
                                  ? 'bg-rose-500/15 text-rose-300'
                                  : 'bg-zinc-800/80 text-zinc-400'
                            }`}
                          >
                            {gain > 0 ? `+${gain}` : gain} OVR
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-zinc-200">
                          {p.stats.appearances} · {p.stats.goals + p.stats.assists}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">
                          {avgRtg !== null ? (
                            <span className={avgRtg >= 7.0 ? 'text-emerald-400 font-semibold' : avgRtg >= 6.5 ? 'text-sky-300' : 'text-zinc-400'}>
                              {avgRtg.toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-zinc-300">
                          {p.loanWagePct ?? 80}% paid
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                          {getLoanDurationLabel(p, state.season, state.week, state.totalWeeks)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {onRecallLoan && (
                            <button
                              type="button"
                              onClick={() => onRecallLoan(p.id)}
                              disabled={!state.transferWindowOpen}
                              title={
                                state.transferWindowOpen
                                  ? `Recall ${p.name}`
                                  : 'Transfer window closed — recalls allowed during windows'
                              }
                              className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Recall
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: GRADUATES & INTAKE ================= */}
      {subTab === 'graduates' && (
        <div className="space-y-5">
          {/* Next Intake Forecast Card */}
          <section className="rounded-xl border border-zinc-800 bg-[#111720] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <Sparkles className="h-4 w-4" />
                  Season {state.season + 1} Youth Intake Forecast
                </div>
                <h2 className="mt-0.5 font-display text-2xl font-bold text-zinc-100">
                  Next Annual Intake Class ({expectedIntakeSize} Trialists)
                </h2>
              </div>
              <div className="text-right font-mono text-xs tabular-nums">
                <div className="text-zinc-100 font-bold">
                  {pendingIntake.length > 0 ? 'Available Now' : `In ${weeksUntilIntake} weeks`}
                </div>
                <div className="text-[10px] text-zinc-500 font-sans">
                  Week 1 of Season {state.season + 1}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] p-3">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Head of Youth Dev</div>
                <div className="mt-1 text-sm font-semibold text-zinc-100 truncate">
                  {hoyd ? hoyd.name : 'Position Vacant'}
                </div>
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-emerald-400">
                  {hoyd ? `RTG ${hoyd.rating}${hoyd.specialty ? ` · ${hoyd.specialty}` : ''}` : 'Hire in Staff & Duties'}
                </div>
              </div>
              <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] p-3">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">U21 Development Coach</div>
                <div className="mt-1 text-sm font-semibold text-zinc-100 truncate">
                  {u21Coach ? u21Coach.name : 'Position Vacant'}
                </div>
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-sky-300">
                  {u21Coach ? `RTG ${u21Coach.rating} · ${academyMetrics.xpMultiplier.toFixed(2)}× XP` : 'Boosts weekly youth XP'}
                </div>
              </div>
              <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] p-3">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Facility Tier</div>
                <div className="mt-1 text-sm font-semibold font-mono text-zinc-100 tabular-nums">
                  Lv {academyFac.level} / {academyFac.maxLevel}
                </div>
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-sky-300">
                  {academyMetrics.intakeOvrBonus >= 0 ? '+' : ''}{academyMetrics.intakeOvrBonus.toFixed(1)} OVR / {academyMetrics.intakePotBonus >= 0 ? '+' : ''}{academyMetrics.intakePotBonus.toFixed(1)} POT
                </div>
              </div>
              <div className="rounded-lg border border-zinc-800/80 bg-[#0b0f14] p-3">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Wonderkid Odds</div>
                <div className="mt-1 text-sm font-bold font-mono text-amber-300 tabular-nums">
                  {academyMetrics.wonderkidOddsPct}% per intake
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-400">
                  {academyMetrics.maxAcademySize - prospects.length} open academy slot{academyMetrics.maxAcademySize - prospects.length === 1 ? '' : 's'}
                </div>
              </div>
            </div>

            {/* Positional Preview */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                <TrendingUp className="h-3.5 w-3.5 text-sky-400" />
                Positional Priority Preview (based on senior &amp; youth depth)
              </div>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                {positionNeeds.map((item) => {
                  const high = item.needScore >= 4;
                  const med = item.needScore >= 2 && !high;
                  return (
                    <div
                      key={item.pos}
                      title={`${item.pos}: ${item.seniorCount} senior, ${item.youthCount} academy`}
                      className={`rounded-md border px-2 py-1.5 text-center font-mono tabular-nums ${
                        high
                          ? 'border-amber-500/45 bg-amber-500/12 text-amber-200'
                          : med
                            ? 'border-sky-500/35 bg-sky-500/10 text-sky-300'
                            : 'border-zinc-800 bg-[#0b0f14] text-zinc-400'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{item.pos}</div>
                      <div className="text-[9px] opacity-80">
                        {item.seniorCount}S/{item.youthCount}Y
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Academy Graduates Hall */}
          <section className="rounded-xl border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-5 py-3.5 bg-[#0f151d]">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-amber-300" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Academy Graduates Hall ({graduates.length})
                </h2>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums text-zinc-400">
                <span>
                  Total Promoted: <strong className="text-zinc-100">{Math.max(state.promotedYouthCount, graduates.length)}</strong>
                </span>
                {totalFeesEarned > 0 && (
                  <span>
                    Sales Earned: <strong className="text-emerald-400">€{totalFeesEarned.toFixed(1)}M</strong>
                  </span>
                )}
              </div>
            </div>

            {graduates.length === 0 ? (
              <div className="py-12 px-5 text-center space-y-1.5">
                <GraduationCap className="mx-auto h-7 w-7 text-zinc-600" />
                <div className="text-xs font-semibold text-zinc-300">
                  {state.promotedYouthCount > 0
                    ? `${state.promotedYouthCount} graduate${state.promotedYouthCount === 1 ? '' : 's'} promoted earlier in this save`
                    : 'No academy graduates promoted yet'}
                </div>
                <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
                  Every prospect you promote from the academy (manually or via HoYD Auto) is tracked here—including their senior appearances, goals, current club, and any transfer fee earned if sold.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-500">
                      <th className="px-4 py-2.5 text-left font-medium">Graduate</th>
                      <th className="px-3 py-2.5 text-left font-medium">Status / Club</th>
                      <th className="px-3 py-2.5 text-right font-medium">Promoted</th>
                      <th className="px-3 py-2.5 text-right font-medium">OVR → POT</th>
                      <th className="px-3 py-2.5 text-right font-medium">Senior Apps / G</th>
                      <th className="px-4 py-2.5 text-right font-medium">Fee Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {graduates.map((g) => {
                      const currentClub = g.clubId ? clubMap.get(g.clubId) : undefined;
                      const loanDest = g.loanedToClubId ? clubMap.get(g.loanedToClubId) : undefined;
                      const sold = g.clubId !== state.userClubId && g.loanedFromClubId !== state.userClubId;
                      return (
                        <tr key={g.id} className="hover:bg-zinc-800/25 transition-colors">
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => onOpenPlayer(g.id)}
                              className="font-semibold text-zinc-100 hover:text-emerald-400 text-left"
                            >
                              {g.name}
                            </button>
                            <div className="text-[10px] text-zinc-400">
                              {g.position} · {g.age}y · {g.nationality}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            {sold ? (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                <ArrowLeftRight className="h-3 w-3" />
                                Sold · {currentClub?.name ?? 'Free Agent'}
                              </span>
                            ) : loanDest ? (
                              <span className="inline-flex items-center gap-1 rounded border border-sky-500/35 bg-sky-500/12 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                                <PlaneTakeoff className="h-3 w-3" />
                                On Loan · {loanDest.name}
                              </span>
                            ) : (
                              <span className="rounded border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                First Team
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-zinc-400">
                            {g.academyPromotedSeason ? `S${g.academyPromotedSeason}` : '—'}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums">
                            <span className="font-bold text-zinc-100">{g.overall}</span>{' '}
                            <span className="text-sky-400">→ {g.potential}</span>
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-zinc-200">
                            {g.clubCaps ?? g.stats.appearances} / {g.clubGoals ?? g.stats.goals}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {g.academySaleFee && g.academySaleFee > 0 ? (
                              <span className="font-semibold text-emerald-400">
                                €{g.academySaleFee.toFixed(1)}M
                              </span>
                            ) : (
                              <span className="text-zinc-600">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================= QUICK LOAN-OUT PICKER MODAL ================= */}
      {loanModalPlayer && onProposeLoanOut && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setLoanModalPlayerId(null)}
        >
          <div
            className="tl-modal-surface w-full max-w-xl max-h-[85dvh] flex flex-col overflow-hidden rounded-xl border border-zinc-700 bg-[#111720] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5 shrink-0">
              <div>
                <h2 className="font-display text-2xl font-bold text-zinc-100 leading-none">
                  Loan Out · {loanModalPlayer.name}
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  {loanModalPlayer.position} · {loanModalPlayer.age}y ·{' '}
                  <span className="font-mono text-zinc-200">
                    {loanModalPlayer.overall} OVR → {loanModalPlayer.potential} POT
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLoanModalPlayerId(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                aria-label="Close loan picker"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-zinc-800/80 bg-[#0d131a] px-5 py-3 flex items-center justify-between gap-4 shrink-0">
              <div className="text-xs text-zinc-300">
                Borrowing club wage contribution:{' '}
                <strong className="font-mono text-emerald-400 tabular-nums">{loanWagePct}%</strong>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                step={10}
                value={loanWagePct}
                onChange={(e) => setLoanWagePct(Number(e.target.value))}
                className="w-36 accent-emerald-500"
              />
            </div>

            <div className="overflow-y-auto overscroll-contain p-4 space-y-2">
              {suitableLoanClubs.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No suitable borrowing clubs found right now.
                </div>
              ) : (
                suitableLoanClubs.map((dest) => {
                  const league = getLeagueNameForClub(dest);
                  const fitLabel =
                    dest.strength <= loanModalPlayer.overall + 1
                      ? 'Key Starter'
                      : dest.strength <= loanModalPlayer.overall + 5
                        ? 'Regular Minutes'
                        : 'Rotation';
                  return (
                    <div
                      key={dest.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#0b0f14] px-3.5 py-2.5 hover:border-sky-500/40 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ClubCrest club={dest} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-zinc-100">{dest.name}</div>
                          <div className="truncate text-[10px] text-zinc-400">
                            {league} · STR <span className="font-mono tabular-nums text-zinc-300">{dest.strength}</span> · {fitLabel}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onProposeLoanOut(loanModalPlayer.id, dest.id, loanWagePct);
                          setLoanModalPlayerId(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
                      >
                        <PlaneTakeoff className="h-3 w-3" />
                        Send on Loan
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
