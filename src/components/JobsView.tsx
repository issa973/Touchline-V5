import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  History,
  Lock,
  Search,
  Shield,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { COUNTRIES, LEAGUES, getClubMinManagerRep } from '../data/leagues';
import { computeUserManagerIdentity, getManagerTraitProgress } from '../data/managers';
import type { CountryCode, GameState, LeagueId, ManagerAttributes } from '../types/game';
import {
  buildCareerMilestones,
  buildClubTenureTimeline,
  buildReputationTimeline,
  classifyJobMove,
  classifyTrophies,
  deriveCareerRecord,
  getBoardSecurityMeta,
  getClubBoardStanceNote,
  getManagerRepTierLabel,
} from '../utils/career';
import { formatCurrency, formatWage } from '../utils/format';
import { ClubCrest } from './shared/ClubCrest';
import { ReputationChart } from './shared/ReputationChart';

type JobsSubTab = 'profile' | 'history' | 'offers' | 'market';
type MarketSort = 'clubRep' | 'minRep' | 'budget' | 'fit';
type MarketStatusFilter = 'all' | 'eligible' | 'locked';

interface JobsViewProps {
  state: GameState;
  onAcceptJob: (clubId: string) => { ok: boolean; message: string };
  onAdvanceNextSeason: () => void;
}

const ATTR_META: Array<{ key: keyof ManagerAttributes; label: string }> = [
  { key: 'attacking', label: 'Attacking' },
  { key: 'defending', label: 'Defending' },
  { key: 'tactical', label: 'Tactical' },
  { key: 'youthDev', label: 'Youth Dev' },
  { key: 'manManagement', label: 'Man Mgmt' },
  { key: 'negotiation', label: 'Negotiation' },
  { key: 'scouting', label: 'Scouting' },
  { key: 'discipline', label: 'Discipline' },
];

export function JobsView({ state, onAcceptJob, onAdvanceNextSeason }: JobsViewProps) {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const userLeagueDef = LEAGUES[state.userLeagueId ?? userClub.leagueId ?? 'eng-1'];

  const [subTab, setSubTab] = useState<JobsSubTab>('profile');
  const [selectedRepSeason, setSelectedRepSeason] = useState<number | null>(null);

  // Market filters
  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState<'ALL' | CountryCode>(userLeagueDef.country);
  const [divisionFilter, setDivisionFilter] = useState<0 | 1 | 2>(userLeagueDef.division);
  const [statusFilter, setStatusFilter] = useState<MarketStatusFilter>('all');
  const [sortBy, setSortBy] = useState<MarketSort>('clubRep');
  const [confirmClubId, setConfirmClubId] = useState<string | null>(null);

  const rep = state.managerReputation ?? 34;
  const repLabel = getManagerRepTierLabel(rep);
  const security = getBoardSecurityMeta(state.boardConfidence);

  const record = useMemo(() => deriveCareerRecord(state), [state]);
  const repTimeline = useMemo(() => buildReputationTimeline(state), [state]);
  const tenures = useMemo(() => buildClubTenureTimeline(state), [state]);
  const trophies = useMemo(() => classifyTrophies(state), [state]);
  const milestones = useMemo(
    () => buildCareerMilestones(state, record, trophies),
    [state, record, trophies],
  );

  const totalTrophiesCount = trophies.all.length;
  const clubTrophiesCount = (state.trophiesWon ?? []).filter((t) => t.clubName === userClub.name).length;
  const identity = useMemo(() => {
    const base = computeUserManagerIdentity(state.userManagerStats, rep, clubTrophiesCount, state.tactics.mentality);
    if (!state.managerAttributeOverrides) return base;
    return {
      ...base,
      attributes: {
        ...base.attributes,
        ...state.managerAttributeOverrides,
      },
    };
  }, [state.userManagerStats, state.managerAttributeOverrides, rep, clubTrophiesCount, state.tactics.mentality]);
  const traitProgress = useMemo(
    () => getManagerTraitProgress(state.userManagerStats, totalTrophiesCount),
    [state.userManagerStats, totalTrophiesCount],
  );

  const top3Attrs = useMemo(() => {
    return [...ATTR_META]
      .map((a) => ({
        ...a,
        val: identity.attributes[a.key],
        startVal: state.seasonStartManagerAttrs?.[a.key],
      }))
      .sort((a, b) => b.val - a.val)
      .slice(0, 3);
  }, [identity.attributes, state.seasonStartManagerAttrs]);

  const directOfferCount = state.jobOffers?.length ?? 0;

  // Compute filtered market rows with Current Club pinned at top
  const marketRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const enriched = state.clubs
      .filter((c) => !c.isGuestEuroClub)
      .map((club) => {
        const lid: LeagueId = club.leagueId ?? 'eng-1';
        const ld = LEAGUES[lid];
        const minRep = getClubMinManagerRep(club);
        const unlocked = rep >= minRep;
        const move = classifyJobMove(userClub, club);
        const stance = getClubBoardStanceNote(club, state.clubs, state.week);
        const isCurrent = club.id === userClub.id;
        return { club, lid, ld, minRep, unlocked, move, stance, isCurrent };
      });

    const filtered = enriched.filter((row) => {
      if (row.isCurrent) return false; // Handle pinned separately
      if (countryFilter !== 'ALL' && row.ld.country !== countryFilter) return false;
      if (divisionFilter !== 0 && row.ld.division !== divisionFilter) return false;
      if (statusFilter === 'eligible' && !row.unlocked) return false;
      if (statusFilter === 'locked' && row.unlocked) return false;
      if (q) {
        const hay = `${row.club.name} ${row.ld.name} ${row.ld.countryName} ${row.move.moveType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const moveOrder: Record<string, number> = {
      'Step Up': 0,
      'Elite Peer': 1,
      Rebuild: 2,
      'Step Down': 3,
    };

    filtered.sort((a, b) => {
      if (sortBy === 'minRep') return b.minRep - a.minRep || b.club.reputation - a.club.reputation;
      if (sortBy === 'budget') return b.club.budget - a.club.budget;
      if (sortBy === 'fit') {
        const uDiff = (b.unlocked ? 1 : 0) - (a.unlocked ? 1 : 0);
        if (uDiff !== 0) return uDiff;
        return (moveOrder[a.move.moveType] ?? 9) - (moveOrder[b.move.moveType] ?? 9) || b.club.reputation - a.club.reputation;
      }
      return b.club.reputation - a.club.reputation;
    });

    const currentRow = enriched.find((r) => r.isCurrent) ?? null;
    const showCurrent =
      currentRow !== null &&
      (!q ||
        `${currentRow.club.name} ${currentRow.ld.name} ${currentRow.ld.countryName}`
          .toLowerCase()
          .includes(q));

    return { currentRow: showCurrent ? currentRow : null, rows: filtered };
  }, [state.clubs, state.week, userClub, rep, searchQuery, countryFilter, divisionFilter, statusFilter, sortBy]);

  const confirmClub = confirmClubId ? state.clubs.find((c) => c.id === confirmClubId) : null;
  const confirmMove = confirmClub ? classifyJobMove(userClub, confirmClub) : null;
  const confirmStance = confirmClub ? getClubBoardStanceNote(confirmClub, state.clubs, state.week) : null;
  const confirmLeague = confirmClub ? LEAGUES[confirmClub.leagueId ?? 'eng-1'] : null;

  const pendingNegotiationsCount = (state.negotiations ?? []).length;
  const pendingBidsCount = (state.bids ?? []).length;
  const unansweredPressCount = state.pressConferences.filter((p) => !p.answered).length;
  const historyDesc = useMemo(
    () => [...(state.managerHistory ?? [])].sort((a, b) => b.season - a.season),
    [state.managerHistory],
  );
  const achievedMilestonesCount = milestones.filter((m) => m.achieved).length;

  const navTabs: Array<{ id: JobsSubTab; label: string; count?: number; highlight?: boolean }> = [
    { id: 'profile', label: 'Career Profile & Progression' },
    { id: 'history', label: 'Trophy Cabinet & History', count: totalTrophiesCount + historyDesc.length },
    { id: 'offers', label: 'Direct Offers & Board', count: directOfferCount, highlight: directOfferCount > 0 },
    { id: 'market', label: 'European Job Market' },
  ];

  return (
    <div className="space-y-4">
      {/* Pinned Compact Header & Career Summary Strip */}
      <div className="sticky top-0 z-10 -mx-3 border-b border-zinc-800/80 bg-[#0b0f14]/95 px-3 pb-3 pt-1 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-7 lg:px-7 space-y-2.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400">
              <span className="font-semibold text-zinc-200">{state.managerName}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-medium">{repLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                {userClub.name} ({userLeagueDef.shortName})
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Season {state.season}</span>
            </div>
            <h1 className="mt-0.5 font-display text-2xl font-bold tracking-wide text-zinc-100 sm:text-3xl">
              Career &amp; Jobs
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Rep 88/99 chip */}
            <div className="flex items-center gap-2 rounded-md border border-zinc-800 bg-[#111720] px-2.5 py-1.5 text-[11px]">
              <span className="text-zinc-500">Rep</span>
              <div className="h-1.5 w-14 rounded-full bg-zinc-800 overflow-hidden">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, rep)}%` }} />
              </div>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">{rep}/99</span>
            </div>

            {/* Board Confidence pill */}
            <button
              onClick={() => setSubTab('offers')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${security.badgeClass}`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span className="font-mono font-bold tabular-nums">{state.boardConfidence}%</span>
              <span className="hidden sm:inline">· {security.label}</span>
            </button>

            {/* Career Win % pill */}
            <div className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#111720] px-2.5 py-1.5 text-[11px] text-zinc-300 whitespace-nowrap shrink-0">
              <span className="text-zinc-500">Win</span>
              <span className="font-mono font-bold text-zinc-100 tabular-nums">
                {record.played > 0 ? `${record.winPct}%` : '—'}
              </span>
              <span className="text-zinc-500 font-mono tabular-nums">({record.played} GP)</span>
            </div>

            {state.phase === 'season-end' && (
              <button
                onClick={onAdvanceNextSeason}
                className="rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
              >
                Start Season {state.season + 1}
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tab Bar */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {navTabs.map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#111720] text-zinc-400 border border-zinc-800 hover:text-zinc-100 hover:border-zinc-700'
                }`}
              >
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : t.highlight
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Season-End Banner */}
      {state.phase === 'season-end' && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/8 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-emerald-200">
            <Trophy className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              Season {state.season} is complete. Review your offers in{' '}
              <button onClick={() => setSubTab('offers')} className="font-semibold underline hover:text-white">
                Direct Offers &amp; Board
              </button>{' '}
              or stay at <strong>{userClub.name}</strong> for Season {state.season + 1}.
            </span>
          </div>
          <button
            onClick={onAdvanceNextSeason}
            className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
          >
            Stay at {userClub.name}
          </button>
        </div>
      )}

      {/* ==================== TAB 1: CAREER PROFILE & PROGRESSION ==================== */}
      {subTab === 'profile' && (
        <div className="space-y-4">
          {/* Career Record & Current Club Tenure */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">Career Record &amp; Form</h2>
                  <p className="text-[11px] text-zinc-500">
                    All competitive league &amp; cup matches managed
                    {record.recordIsEstimated ? ' · D/L partially reconstructed from legacy save' : ''}
                  </p>
                </div>
                <div className="text-xs font-mono tabular-nums text-zinc-400">
                  {record.played > 0 ? (
                    <>
                      <span className="text-emerald-400 font-semibold">{record.won}W</span> ·{' '}
                      <span className="text-zinc-300">{record.drawn}D</span> ·{' '}
                      <span className="text-rose-400">{record.lost}L</span>
                    </>
                  ) : (
                    'Awaiting Matchweek 1'
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono tabular-nums">
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] p-3">
                  <div className="font-sans text-[11px] text-zinc-500">Matches / Win %</div>
                  <div className="mt-1 text-xl font-bold text-zinc-100">{record.played}</div>
                  <div className="text-[11px] text-emerald-400">
                    {record.played > 0 ? `${record.winPct}% win rate` : '0% — debut pending'}
                  </div>
                </div>
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] p-3">
                  <div className="font-sans text-[11px] text-zinc-500">Goals For / Against</div>
                  <div className="mt-1 text-xl font-bold text-zinc-100">
                    {record.goalsFor}<span className="text-zinc-600 mx-1">:</span>{record.goalsAgainst}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {record.played > 0 ? `${record.goalsPerGame} GF · ${record.concededPerGame} GA/g` : '—'}
                  </div>
                </div>
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] p-3">
                  <div className="font-sans text-[11px] text-zinc-500">Goal Difference</div>
                  <div className={`mt-1 text-xl font-bold ${record.goalDiff > 0 ? 'text-emerald-400' : record.goalDiff < 0 ? 'text-rose-400' : 'text-zinc-200'}`}>
                    {record.goalDiff > 0 ? '+' : ''}{record.goalDiff}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Clean sheets: {record.cleanSheets} ({record.played > 0 ? `${record.cleanSheetPct}%` : '0%'})
                  </div>
                </div>
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] p-3">
                  <div className="font-sans text-[11px] text-zinc-500">Silverware / Honors</div>
                  <div className="mt-1 text-xl font-bold text-amber-300">{trophies.all.length}</div>
                  <div className="text-[11px] text-zinc-400">
                    {trophies.promotions.length} promo · {trophies.relegations.length} releg
                  </div>
                </div>
              </div>

              {/* Best Runs */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 border-t border-zinc-800/80 pt-3 text-xs">
                <div>
                  <div className="text-[11px] text-zinc-500">Best League Finish</div>
                  <div className="mt-0.5 font-medium text-zinc-200">
                    {record.bestLeagueFinish
                      ? `#${record.bestLeagueFinish.finish} ${record.bestLeagueFinish.leagueName} (S${record.bestLeagueFinish.season})`
                      : 'Season 1 in progress'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-500">Best European Run</div>
                  <div className="mt-0.5 font-medium text-zinc-200">
                    {record.bestEuropeanRun ?? 'Not yet entered'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-500">Best Domestic Cup Run</div>
                  <div className="mt-0.5 font-medium text-zinc-200">
                    {record.bestDomesticCupRun ?? 'First tie pending'}
                  </div>
                </div>
              </div>
            </div>

            {/* Current Club Tenure */}
            <div className="lg:col-span-4 rounded-lg border border-zinc-800 bg-[#111720] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center gap-3">
                <ClubCrest club={userClub} size="md" />
                <div className="min-w-0">
                  <div className="text-[11px] text-zinc-500">Current Club Tenure</div>
                  <div className="truncate text-base font-semibold text-zinc-100">{record.currentTenure.clubName}</div>
                  <div className="text-[11px] text-zinc-400">
                    Since S{record.currentTenure.startSeason} · {record.currentTenure.seasonsCount} season{record.currentTenure.seasonsCount === 1 ? '' : 's'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center">
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] py-2">
                  <div className="text-base font-bold text-zinc-100">#{record.currentTenure.rank}</div>
                  <div className="font-sans text-[10px] text-zinc-500">of {record.currentTenure.leagueSize}</div>
                </div>
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] py-2">
                  <div className="text-base font-bold text-emerald-400">{record.currentTenure.points}</div>
                  <div className="font-sans text-[10px] text-zinc-500">Pts</div>
                </div>
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] py-2">
                  <div className="text-base font-bold text-zinc-200">
                    {record.currentTenure.played > 0 ? `${record.currentTenure.winPct}%` : '—'}
                  </div>
                  <div className="font-sans text-[10px] text-zinc-500">League Win</div>
                </div>
              </div>

              <div className="border-t border-zinc-800/80 pt-3 flex items-center justify-between text-xs">
                <span className="text-zinc-400">
                  {record.currentTenure.won}W · {record.currentTenure.drawn}D · {record.currentTenure.lost}L
                </span>
                <span className="font-mono tabular-nums text-zinc-300">
                  GD {record.currentTenure.goalDiff > 0 ? '+' : ''}{record.currentTenure.goalDiff}
                </span>
              </div>
            </div>
          </div>

          {/* Reputation Trajectory SVG + Expectation Ledger */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Reputation Trajectory &amp; Expectation Ledger</h2>
                <p className="text-[11px] text-zinc-500">
                  {repTimeline.points.length > 0
                    ? `Peak ${repTimeline.peakRep}/99 · Net career change ${repTimeline.netDelta >= 0 ? '+' : ''}${repTimeline.netDelta} rep across ${repTimeline.points.length} completed season${repTimeline.points.length === 1 ? '' : 's'}. Click any node to inspect.`
                    : `Starting baseline at ${repTimeline.startRep}/99. Complete Season ${state.season} to plot your first reputation shift against board expectations.`}
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
                <span className="text-zinc-400">Start <strong className="text-zinc-200">{repTimeline.startRep}</strong></span>
                <span className="text-zinc-400">Now <strong className="text-emerald-400">{repTimeline.currentRep}</strong></span>
                <span className="text-zinc-400">Peak <strong className="text-amber-300">{repTimeline.peakRep}</strong></span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
              <div className="lg:col-span-7 rounded-md border border-zinc-800/80 bg-[#0d131a] p-3">
                <ReputationChart
                  startRep={repTimeline.startRep}
                  currentRep={repTimeline.currentRep}
                  points={repTimeline.points}
                  season={state.season}
                  selectedSeason={selectedRepSeason}
                  onSelectSeason={setSelectedRepSeason}
                />
              </div>

              <div className="lg:col-span-5 space-y-2">
                {repTimeline.points.length === 0 ? (
                  <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] p-4 space-y-2 text-xs">
                    <div className="font-semibold text-zinc-200">Tier Unlock Ladder</div>
                    <div className="space-y-1.5 text-[11px]">
                      {[
                        { label: 'Division 2 Specialist', min: 38 },
                        { label: 'Rising Continental', min: 52 },
                        { label: 'Top-Flight Proven', min: 68 },
                        { label: 'World-Class Elite', min: 82 },
                      ].map((tier) => {
                        const reached = rep >= tier.min;
                        return (
                          <div key={tier.min} className="flex items-center justify-between">
                            <span className={reached ? 'text-emerald-300' : 'text-zinc-400'}>{tier.label}</span>
                            <span className="font-mono tabular-nums text-zinc-500">
                              {reached ? 'Unlocked' : `${tier.min} rep (+${tier.min - rep})`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-800/70 rounded-md border border-zinc-800/80 bg-[#0d131a] max-h-[214px] overflow-y-auto">
                    {[...repTimeline.points].reverse().map((p) => {
                      const active = selectedRepSeason === p.season;
                      return (
                        <button
                          key={p.season}
                          onClick={() => setSelectedRepSeason(active ? null : p.season)}
                          className={`w-full px-3.5 py-2.5 text-left transition-colors ${active ? 'bg-emerald-500/10' : 'hover:bg-zinc-800/40'}`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0 truncate">
                              <span className="font-mono text-zinc-500 mr-1.5">S{p.season}</span>
                              <span className="font-medium text-zinc-100">{p.clubName}</span>
                            </div>
                            <span className={`font-mono font-bold tabular-nums shrink-0 ${p.repDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {p.repBefore} → {p.repAfter} ({p.repDelta >= 0 ? '+' : ''}{p.repDelta})
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-zinc-400">
                            <span>
                              #{p.finish}{typeof p.expectedFinish === 'number' ? ` vs exp #${p.expectedFinish}` : ''} · {p.outcome}
                            </span>
                            {p.tierAfter !== p.tierBefore ? (
                              <span className="text-amber-300 font-medium">{p.tierBefore.split(' ')[0]} → {p.tierAfter}</span>
                            ) : (
                              <span className="text-zinc-500">{p.leagueName}</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Attribute Growth & Playstyle Mastery */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">Attribute Growth &amp; Identity</h2>
                  <p className="text-[11px] text-zinc-500">
                    Emergent coaching profile with Season {state.season} deltas
                  </p>
                </div>
                <div className="text-[11px] text-zinc-300">
                  <span className="text-sky-300 font-semibold">{identity.philosophy}</span>
                  <span className="mx-1.5 text-zinc-600">·</span>
                  <span className="text-emerald-300 font-semibold">{identity.personality}</span>
                </div>
              </div>

              {/* Top 3 Strengths */}
              <div className="grid grid-cols-3 gap-2">
                {top3Attrs.map((a, idx) => (
                  <div key={a.key} className="rounded-md border border-zinc-800/80 bg-[#0d131a] px-3 py-2">
                    <div className="text-[10px] text-zinc-500">Strength #{idx + 1}</div>
                    <div className="mt-0.5 flex items-baseline justify-between gap-1">
                      <span className="text-xs font-medium text-zinc-200 truncate">{a.label}</span>
                      <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">{a.val}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Full 8 Attributes */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                {ATTR_META.map((a) => {
                  const val = identity.attributes[a.key];
                  const startVal = state.seasonStartManagerAttrs?.[a.key];
                  const delta = typeof startVal === 'number' ? val - startVal : 0;
                  return (
                    <div key={a.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">{a.label}</span>
                        <div className="flex items-center gap-1.5 font-mono tabular-nums">
                          {delta !== 0 && (
                            <span className={`text-[10px] font-semibold ${delta > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {delta > 0 ? '+' : ''}{delta}
                            </span>
                          )}
                          <span className={`font-bold ${val >= 80 ? 'text-emerald-400' : val >= 65 ? 'text-sky-300' : 'text-zinc-200'}`}>
                            {val}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${val >= 80 ? 'bg-emerald-500' : val >= 65 ? 'bg-sky-400' : 'bg-amber-400'}`}
                          style={{ width: `${val}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Playstyle Trait Progress */}
            <div className="lg:col-span-6 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">Playstyle Trait Progress</h2>
                  <p className="text-[11px] text-zinc-500">
                    Active traits &amp; exact thresholds to unlock signature identities
                  </p>
                </div>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {traitProgress.filter((t) => t.unlocked).length}/{traitProgress.length} earned
                </span>
              </div>

              {/* Active traits summary */}
              <div className="space-y-1.5">
                {identity.traits.map((tr) => (
                  <div key={tr} className="rounded-md border border-emerald-500/30 bg-emerald-500/8 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-emerald-300">{tr}</span>
                      <span className="text-[10px] text-emerald-400/80">Active</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-300">{identity.traitReasons[tr]}</div>
                  </div>
                ))}
              </div>

              {/* All traits threshold bars */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[220px] overflow-y-auto pr-1 pt-1 border-t border-zinc-800/80">
                {traitProgress.map((item) => (
                  <div key={item.trait} className="rounded-md border border-zinc-800/70 bg-[#0d131a] p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className={`font-medium truncate ${item.unlocked ? 'text-emerald-300' : 'text-zinc-300'}`}>
                        {item.trait}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500 tabular-nums shrink-0">
                        {item.progressPct}%
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${item.unlocked ? 'bg-emerald-500' : 'bg-sky-500/80'}`}
                        style={{ width: `${item.progressPct}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-zinc-500 truncate">{item.currentLabel} · Goal: {item.thresholdLabel}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Career Milestones */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-100">Career Milestones</h2>
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                {achievedMilestonesCount}/{milestones.length} unlocked
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-md border p-3 space-y-1.5 ${
                    m.achieved
                      ? 'border-emerald-500/35 bg-emerald-500/8'
                      : 'border-zinc-800/80 bg-[#0d131a]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-semibold truncate ${m.achieved ? 'text-emerald-300' : 'text-zinc-300'}`}>
                      {m.title}
                    </span>
                    {m.achieved && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                  </div>
                  <div className="text-[11px] text-zinc-400 leading-snug">{m.detail}</div>
                  <div className="h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${m.achieved ? 'bg-emerald-500' : 'bg-zinc-600'}`}
                      style={{ width: `${m.progressPct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: TROPHY CABINET & HISTORY ==================== */}
      {subTab === 'history' && (
        <div className="space-y-4">
          {/* Honors Breakdown */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 font-mono tabular-nums">
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4">
              <div className="font-sans text-[11px] text-zinc-500">League Titles</div>
              <div className="mt-1 text-2xl font-bold text-amber-300">{trophies.league.length}</div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4">
              <div className="font-sans text-[11px] text-zinc-500">Domestic Cups</div>
              <div className="mt-1 text-2xl font-bold text-sky-300">{trophies.domesticCup.length}</div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4">
              <div className="font-sans text-[11px] text-zinc-500">European Honors</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">{trophies.european.length}</div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4">
              <div className="font-sans text-[11px] text-zinc-500">Promotions</div>
              <div className="mt-1 text-2xl font-bold text-emerald-300">{trophies.promotions.length}</div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 col-span-2 sm:col-span-1">
              <div className="font-sans text-[11px] text-zinc-500">Relegations</div>
              <div className="mt-1 text-2xl font-bold text-rose-400">{trophies.relegations.length}</div>
            </div>
          </div>

          {/* Trophy Shelf */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Trophy className="h-4 w-4 text-amber-300" />
                Trophy Cabinet
              </h2>
              <span className="font-mono text-xs text-zinc-500 tabular-nums">{trophies.all.length} total</span>
            </div>

            {trophies.all.length === 0 ? (
              <div className="rounded-md border border-dashed border-zinc-700/80 bg-[#0d131a] px-6 py-8 text-center space-y-2">
                <Award className="mx-auto h-7 w-7 text-zinc-600" />
                <div className="text-sm font-semibold text-zinc-200">Your cabinet is ready to fill</div>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  Every league championship, domestic cup, and European trophy you win across your career is permanently engraved here. Win your first honor with {userClub.name} to open your legacy.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {trophies.all.map((t, i) => (
                  <div
                    key={`${t.season}-${t.competition}-${i}`}
                    className={`rounded-md border p-3.5 flex items-center gap-3 ${
                      t.kind === 'european'
                        ? 'border-amber-400/40 bg-amber-500/8'
                        : t.kind === 'league'
                          ? 'border-emerald-500/35 bg-emerald-500/8'
                          : 'border-sky-500/35 bg-sky-500/8'
                    }`}
                  >
                    <Trophy
                      className={`h-5 w-5 shrink-0 ${
                        t.kind === 'european' ? 'text-amber-300' : t.kind === 'league' ? 'text-emerald-400' : 'text-sky-300'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-zinc-100">{t.competition}</div>
                      <div className="text-[11px] text-zinc-400">
                        Season {t.season} · {t.clubName}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Club Tenure Timeline */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <History className="h-4 w-4 text-sky-400" />
              Club Tenure Timeline
            </h2>
            <div className="divide-y divide-zinc-800/70">
              {tenures.map((stint, idx) => (
                <div key={`${stint.clubId}-${stint.startSeason}-${idx}`} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-zinc-100">{stint.clubName}</span>
                      {stint.isCurrent && (
                        <span className="text-[11px] font-medium text-emerald-400">Current Club</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      S{stint.startSeason}–{stint.isCurrent ? 'Present' : `S${stint.endSeason}`} ({stint.seasons} season{stint.seasons === 1 ? '' : 's'}) · {stint.leagueName}
                      {stint.bestFinish !== null ? ` · Best #${stint.bestFinish}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
                    {stint.hasFullRecord && (
                      <span className="text-zinc-300">{stint.won}W-{stint.drawn}D-{stint.lost}L</span>
                    )}
                    {stint.titles > 0 && <span className="text-amber-300">{stint.titles} title{stint.titles === 1 ? '' : 's'}</span>}
                    {stint.promotions > 0 && <span className="text-emerald-400">{stint.promotions} promo</span>}
                    {stint.relegations > 0 && <span className="text-rose-400">{stint.relegations} releg</span>}
                    {stint.repDelta !== 0 && (
                      <span className={stint.repDelta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        {stint.repDelta > 0 ? '+' : ''}{stint.repDelta} rep
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Season-by-Season Ledger */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="border-b border-zinc-800 px-5 py-3.5 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-100">Season-by-Season Ledger</h2>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                {historyDesc.length} completed season{historyDesc.length === 1 ? '' : 's'}
              </span>
            </div>

            {historyDesc.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-zinc-500">
                No completed seasons yet. Finish Season {state.season} with {userClub.name} to log your first ledger row here.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
                      <th className="px-4 py-2.5 text-left font-medium">Season</th>
                      <th className="px-2 py-2.5 text-left font-medium">Club &amp; League</th>
                      <th className="px-2 py-2.5 text-right font-medium">Finish</th>
                      <th className="px-2 py-2.5 text-right font-medium">Record</th>
                      <th className="px-2 py-2.5 text-left font-medium">Outcome &amp; Cup</th>
                      <th className="px-2 py-2.5 text-right font-medium">Club Rep</th>
                      <th className="px-4 py-2.5 text-right font-medium">Mgr Rep</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyDesc.map((h, i) => (
                      <tr key={`${h.season}-${h.clubId}-${i}`} className="border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/20">
                        <td className="px-4 py-2.5 font-mono tabular-nums text-zinc-300">S{h.season}</td>
                        <td className="px-2 py-2.5">
                          <div className="font-medium text-zinc-100">{h.clubName}</div>
                          <div className="text-[11px] text-zinc-500">{h.leagueName}</div>
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                          <div className="font-semibold text-zinc-100">#{h.finish}</div>
                          <div className="text-[10px] text-zinc-500">
                            {h.points} pts{typeof h.expectedFinish === 'number' ? ` · exp #${h.expectedFinish}` : ''}
                          </div>
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums text-zinc-300">
                          {typeof h.won === 'number' ? (
                            <>
                              <div>{h.won}-{h.drawn ?? 0}-{h.lost ?? 0}</div>
                              <div className="text-[10px] text-zinc-500">
                                {h.goalsFor ?? 0}:{h.goalsAgainst ?? 0}
                              </div>
                            </>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="px-2 py-2.5">
                          <div className={`font-semibold ${
                            h.outcome === 'Champion' || h.outcome === 'Promoted'
                              ? 'text-emerald-400'
                              : h.outcome === 'Relegated' || h.isSacked
                                ? 'text-rose-400'
                                : 'text-zinc-300'
                          }`}>
                            {h.isSacked ? 'Sacked' : h.outcome}
                          </div>
                          {h.bestCupRound && <div className="text-[10px] text-zinc-500">{h.bestCupRound}</div>}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                          {typeof h.clubRepBefore === 'number' && typeof h.clubRepAfter === 'number' ? (
                            <span className={(h.clubRepDelta ?? 0) > 0 ? 'text-emerald-400' : (h.clubRepDelta ?? 0) < 0 ? 'text-rose-400' : 'text-zinc-400'}>
                              {h.clubRepBefore}→{h.clubRepAfter} ({(h.clubRepDelta ?? 0) >= 0 ? '+' : ''}{h.clubRepDelta ?? 0})
                            </span>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          <span className={h.repDelta >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                            {typeof h.repBefore === 'number' ? `${h.repBefore}→` : ''}{h.repAfter} ({h.repDelta >= 0 ? '+' : ''}{h.repDelta})
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: DIRECT OFFERS & BOARD ==================== */}
      {subTab === 'offers' && (
        <div className="space-y-4">
          {/* Board Expectations & Job Security */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div title={security.summary}>
                  <h2 className="text-sm font-semibold text-zinc-100">Board Confidence</h2>
                  <span className={`mt-1 inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                    state.boardConfidence >= 68
                      ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                      : state.boardConfidence >= 40
                        ? 'border-amber-500/40 bg-amber-500/12 text-amber-300'
                        : 'border-rose-500/40 bg-rose-500/12 text-rose-300'
                  }`}>
                    {security.label}
                  </span>
                </div>
                <span className={`font-mono text-2xl font-bold tabular-nums ${security.textClass}`}>
                  {state.boardConfidence}%
                </span>
              </div>

              <div className="h-2.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    state.boardConfidence >= 68 ? 'bg-emerald-500' : state.boardConfidence >= 40 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${state.boardConfidence}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums text-xs">
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] py-2">
                  <div className="font-bold text-zinc-100">{state.fanSupport}%</div>
                  <div className="font-sans text-[10px] text-zinc-500">Fan Support</div>
                </div>
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] py-2">
                  <div className="font-bold text-zinc-100">{state.squadMorale}%</div>
                  <div className="font-sans text-[10px] text-zinc-500">Squad Morale</div>
                </div>
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] py-2">
                  <div className={`font-bold ${(state.mediaPressure ?? 30) >= 65 ? 'text-rose-400' : 'text-zinc-200'}`}>
                    {state.mediaPressure ?? 30}%
                  </div>
                  <div className="font-sans text-[10px] text-zinc-500">Media Scrutiny</div>
                </div>
              </div>

              <div className="border-t border-zinc-800/80 pt-3 text-xs text-zinc-400 flex items-center justify-between">
                <span>Tenure at {userClub.name}</span>
                <span className="font-mono tabular-nums text-zinc-200">
                  S{record.currentTenure.startSeason} · {security.label}
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Target className="h-4 w-4 text-emerald-400" />
                  Season {state.season} Board Objectives
                </h2>
                <span className="text-[11px] text-zinc-500">{userLeagueDef.name}</span>
              </div>

              {state.boardObjectives.length === 0 ? (
                <div className="rounded-md border border-zinc-800/80 bg-[#0d131a] p-5 text-center text-xs text-zinc-500">
                  No active board directives recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/70 rounded-md border border-zinc-800/80 bg-[#0d131a]">
                  {state.boardObjectives.map((obj) => (
                    <div key={obj.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-zinc-100">{obj.title}</div>
                        <div className="text-[11px] text-zinc-400">
                          Target: {obj.targetLabel} · Now: {obj.currentLabel} · Priority: {obj.importance}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold ${
                          obj.status === 'Achieved'
                            ? 'text-emerald-400'
                            : obj.status === 'Failed'
                              ? 'text-rose-400'
                              : obj.status === 'At Risk'
                                ? 'text-amber-300'
                                : 'text-sky-300'
                        }`}
                      >
                        {obj.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Direct Managerial Offers */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Briefcase className="h-4 w-4 text-emerald-400" />
                Direct Managerial Offers ({directOfferCount})
              </h2>
              <span className="text-[11px] text-zinc-500">
                Tailored to your {rep} reputation and recent league performance
              </span>
            </div>

            {directOfferCount === 0 ? (
              <div className="rounded-md border border-dashed border-zinc-700/80 bg-[#0d131a] px-4 py-7 text-center space-y-1.5">
                <div className="text-xs font-medium text-zinc-300">No direct approaches on your desk right now</div>
                <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
                  End-of-season offers arrive automatically once the campaign concludes, tailored to your reputation and results. You can also browse available clubs anytime in the European Job Market tab.
                </p>
                <button
                  onClick={() => setSubTab('market')}
                  className="mt-2 rounded-md border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                >
                  Open European Job Market
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {state.jobOffers.map((offer) => {
                  const c = state.clubs.find((x) => x.id === offer.clubId);
                  if (!c) return null;
                  const ld = LEAGUES[offer.leagueId];
                  const move = classifyJobMove(userClub, c);
                  const stance = getClubBoardStanceNote(c, state.clubs, state.week);
                  return (
                    <div
                      key={offer.id}
                      className="rounded-lg border border-emerald-500/35 bg-[#0e1718] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <ClubCrest club={c} size="md" />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-zinc-100">{c.name}</div>
                            <div className="text-[11px] text-zinc-400">
                              {ld.name} · {ld.countryName}
                            </div>
                          </div>
                        </div>
                        <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${move.badgeClass}`}>
                          {move.moveType}
                        </span>
                      </div>

                      <div className="text-xs text-emerald-300/90">{offer.headline}</div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-2.5 text-[11px]">
                        <div className="text-zinc-400 font-mono tabular-nums">
                          Budget <strong className="text-zinc-200">{formatCurrency(offer.budget)}</strong> · Wages <strong className="text-zinc-200">{formatWage(offer.wageBudget)}</strong>
                          <div className={`font-sans ${stance.toneClass}`}>{stance.note}</div>
                        </div>
                        <button
                          onClick={() => setConfirmClubId(c.id)}
                          className="rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
                        >
                          Review Offer
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Last Season Recap */}
          {state.lastSeasonRecap && (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">
                    Season {state.lastSeasonRecap.season} Review — {state.lastSeasonRecap.clubName}
                  </h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Finished #{state.lastSeasonRecap.finish} ({state.lastSeasonRecap.points} pts) in {state.lastSeasonRecap.leagueName} · Outcome:{' '}
                    <strong className="text-zinc-200">{state.lastSeasonRecap.outcome}</strong>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-0.5 font-mono tabular-nums">
                  {typeof state.lastSeasonRecap.clubRepBefore === 'number' &&
                    typeof state.lastSeasonRecap.clubRepAfter === 'number' && (
                      <div className={`text-xs font-bold ${(state.lastSeasonRecap.clubRepDelta ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        Club Rep: {state.lastSeasonRecap.clubRepBefore} → {state.lastSeasonRecap.clubRepAfter} ({(state.lastSeasonRecap.clubRepDelta ?? 0) >= 0 ? '+' : ''}{state.lastSeasonRecap.clubRepDelta ?? 0})
                        {state.lastSeasonRecap.clubRepTierAfter &&
                        state.lastSeasonRecap.clubRepTierBefore &&
                        state.lastSeasonRecap.clubRepTierAfter !== state.lastSeasonRecap.clubRepTierBefore
                          ? ` · ${state.lastSeasonRecap.clubRepTierBefore} → ${state.lastSeasonRecap.clubRepTierAfter}`
                          : ''}
                      </div>
                    )}
                  <div className={`text-[11px] font-semibold ${state.lastSeasonRecap.repDelta >= 0 ? 'text-emerald-400/90' : 'text-rose-400/90'}`}>
                    Manager Rep: {state.lastSeasonRecap.repBefore} → {state.lastSeasonRecap.repAfter} ({state.lastSeasonRecap.repDelta >= 0 ? '+' : ''}{state.lastSeasonRecap.repDelta})
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-md border border-emerald-500/25 bg-[#0c1613] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 mb-2">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Promoted to Division 1
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-zinc-300">
                    {state.lastSeasonRecap.promoted.map((item, i) => (
                      <div key={i} className="truncate">
                        {item.clubName} <span className="text-zinc-500">({item.countryName})</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-md border border-rose-500/25 bg-[#190e12] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-400 mb-2">
                    <ArrowDownRight className="h-3.5 w-3.5" />
                    Relegated to Division 2
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-zinc-300">
                    {state.lastSeasonRecap.relegated.map((item, i) => (
                      <div key={i} className="truncate">
                        {item.clubName} <span className="text-zinc-500">({item.countryName})</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: EUROPEAN JOB MARKET ==================== */}
      {subTab === 'market' && (
        <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
          {/* Filter Controls */}
          <div className="border-b border-zinc-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">European Clubs &amp; Reputation Thresholds</h2>
                <p className="text-[11px] text-zinc-500">
                  {marketRows.rows.filter((r) => r.unlocked).length} eligible of {marketRows.rows.length} matching clubs · Your reputation: <strong className="text-emerald-400 font-mono">{rep}/99</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search club or league…"
                    className="w-48 rounded-md border border-zinc-800 bg-[#0b0f14] pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as MarketSort)}
                  className="rounded-md border border-zinc-800 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
                  aria-label="Sort clubs"
                >
                  <option value="clubRep">Sort: Club Rep</option>
                  <option value="minRep">Sort: Required Rep</option>
                  <option value="budget">Sort: Budget</option>
                  <option value="fit">Sort: Best Fit</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                <button
                  onClick={() => setCountryFilter('ALL')}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    countryFilter === 'ALL' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  All Nations
                </button>
                {COUNTRIES.map((c) => (
                  <button
                    key={c.code}
                    onClick={() => setCountryFilter(c.code)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      countryFilter === c.code ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                {([
                  { id: 0, label: 'All Divs' },
                  { id: 1, label: 'Div 1' },
                  { id: 2, label: 'Div 2' },
                ] as const).map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setDivisionFilter(d.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      divisionFilter === d.id ? 'bg-sky-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                {([
                  { id: 'all', label: 'All' },
                  { id: 'eligible', label: 'Eligible' },
                  { id: 'locked', label: 'Locked' },
                ] as const).map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setStatusFilter(st.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === st.id ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
                  <th className="px-4 py-2.5 text-left font-medium">Club</th>
                  <th className="px-2 py-2.5 text-left font-medium">League</th>
                  <th className="px-2 py-2.5 text-left font-medium">Move / Fit</th>
                  <th className="px-2 py-2.5 text-left font-medium">Board Stance</th>
                  <th className="px-2 py-2.5 text-right font-medium">STR</th>
                  <th className="px-2 py-2.5 text-right font-medium">Club Rep</th>
                  <th className="px-2 py-2.5 text-right font-medium">Req</th>
                  <th className="px-2 py-2.5 text-right font-medium">Budget</th>
                  <th className="px-2 py-2.5 text-right font-medium">Wages</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {/* Pinned Current Club Row */}
                {marketRows.currentRow && (
                  <tr className="h-12 border-b border-emerald-500/25 bg-emerald-500/8">
                    <td className="px-4">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest club={marketRows.currentRow.club} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-zinc-100 truncate">{marketRows.currentRow.club.name}</div>
                          <div className="text-[10px] text-emerald-400">Pinned · Current Club</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 text-zinc-300 whitespace-nowrap">{marketRows.currentRow.ld.shortName} · D{marketRows.currentRow.ld.division}</td>
                    <td className="px-2 text-zinc-400 text-[11px]">Active Role</td>
                    <td className="px-2 text-[11px]">
                      <div className={`font-medium ${marketRows.currentRow.stance.toneClass}`}>{security.label}</div>
                      <div className="text-[10px] text-zinc-500 truncate max-w-[180px]">{state.boardConfidence}% board confidence</div>
                    </td>
                    <td className="px-2 text-right font-mono tabular-nums text-zinc-200">{marketRows.currentRow.club.strength}</td>
                    <td className="px-2 text-right font-mono tabular-nums text-zinc-200">
                      {marketRows.currentRow.club.reputation}
                      <span className="block text-[10px] font-sans text-zinc-500">{marketRows.currentRow.stance.repTier}</span>
                    </td>
                    <td className="px-2 text-right font-mono tabular-nums text-emerald-400">{marketRows.currentRow.minRep}+</td>
                    <td className="px-2 text-right font-mono tabular-nums text-zinc-200">{formatCurrency(state.transferBudget)}</td>
                    <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{formatWage(state.wageBudget)}</td>
                    <td className="px-4 text-right">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 whitespace-nowrap">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Current
                      </span>
                    </td>
                  </tr>
                )}

                {marketRows.rows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-xs text-zinc-500">
                      No other clubs match your current filters. Try switching to All Nations or clearing your search.
                    </td>
                  </tr>
                ) : (
                  marketRows.rows.map((row) => (
                    <tr
                      key={row.club.id}
                      className="h-12 border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/30 transition-colors"
                    >
                      <td className="px-4">
                        <div className="flex items-center gap-2.5">
                          <ClubCrest club={row.club} size="sm" />
                          <span className="font-medium text-zinc-100 truncate">{row.club.name}</span>
                        </div>
                      </td>
                      <td className="px-2 text-zinc-400 whitespace-nowrap">{row.ld.shortName} · D{row.ld.division}</td>
                      <td className="px-2 whitespace-nowrap">
                        <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${row.move.badgeClass}`}>
                          {row.move.moveType}
                        </span>
                      </td>
                      <td className="px-2 text-[11px]">
                        <div className={`font-medium ${row.stance.toneClass}`}>{row.stance.label}</div>
                        <div className="text-[10px] text-zinc-500 truncate max-w-[180px]">{row.stance.note}</div>
                      </td>
                      <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{row.club.strength}</td>
                      <td className="px-2 text-right font-mono tabular-nums text-zinc-300">
                        {row.club.reputation}
                        <span className="block text-[10px] font-sans text-zinc-500">{row.stance.repTier}</span>
                      </td>
                      <td className={`px-2 text-right font-mono font-semibold tabular-nums ${row.unlocked ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {row.minRep}+
                      </td>
                      <td className="px-2 text-right font-mono tabular-nums text-zinc-200">{formatCurrency(row.club.budget)}</td>
                      <td className="px-2 text-right font-mono tabular-nums text-zinc-400">{formatWage(row.club.wageBudget)}</td>
                      <td className="px-4 text-right whitespace-nowrap">
                        {row.unlocked ? (
                          <button
                            onClick={() => setConfirmClubId(row.club.id)}
                            className="rounded border border-emerald-500/45 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
                          >
                            {state.phase === 'season-end' ? 'Apply' : 'Take Job'}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 whitespace-nowrap">
                            <Lock className="h-3 w-3 text-amber-400/70" /> +{row.minRep - rep} rep
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Guarded Confirmation Modal */}
      {confirmClub && confirmMove && confirmStance && confirmLeague && (() => {
        const budgetDelta = confirmClub.budget - state.transferBudget;
        const wageDelta = confirmClub.wageBudget - state.wageBudget;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
            onClick={() => setConfirmClubId(null)}
          >
            <div
              className="w-full max-w-lg rounded-xl border border-zinc-700/80 bg-[#111720] p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ClubCrest club={confirmClub} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-zinc-100 truncate">Move to {confirmClub.name}?</h3>
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${confirmMove.badgeClass}`}>
                        {confirmMove.moveType}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      {confirmLeague.name} ({confirmLeague.countryName}) · {confirmStance.repTier} ({confirmClub.reputation} rep)
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setConfirmClubId(null)}
                  className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Financial Comparison */}
              <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                <div className="rounded-md border border-zinc-800 bg-[#0d131a] p-3 space-y-1">
                  <div className="font-sans text-[11px] text-zinc-500">Transfer Budget</div>
                  <div className="text-sm font-bold text-zinc-100">
                    {formatCurrency(state.transferBudget)} → {formatCurrency(confirmClub.budget)}
                  </div>
                  <div className={`inline-flex items-center gap-1 text-[11px] ${budgetDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {budgetDelta >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {budgetDelta >= 0 ? '+' : ''}{formatCurrency(budgetDelta)}
                  </div>
                </div>
                <div className="rounded-md border border-zinc-800 bg-[#0d131a] p-3 space-y-1">
                  <div className="font-sans text-[11px] text-zinc-500">Weekly Wage Cap</div>
                  <div className="text-sm font-bold text-zinc-100">
                    {formatWage(state.wageBudget)} → {formatWage(confirmClub.wageBudget)}
                  </div>
                  <div className={`inline-flex items-center gap-1 text-[11px] ${wageDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {wageDelta >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {wageDelta >= 0 ? '+' : ''}{formatWage(wageDelta)}
                  </div>
                </div>
              </div>

              {/* Board Expectations */}
              <div className="rounded-md border border-zinc-800 bg-[#0d131a] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-200">Board Stance: <span className={confirmStance.toneClass}>{confirmStance.label}</span></span>
                  <span className="font-mono text-[11px] text-zinc-500">Rank #{confirmStance.position}/{confirmStance.leagueSize}</span>
                </div>
                <div className="text-[11px] text-zinc-400">{confirmStance.note} · {confirmMove.summary}</div>
              </div>

              {/* Pending Project & Transition Impact */}
              <div className="rounded-md border border-amber-500/30 bg-amber-500/8 p-3 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Transition &amp; Project Impact
                </div>
                <ul className="space-y-1 text-[11px] text-zinc-300 list-disc pl-4">
                  <li>
                    {state.phase === 'season-end'
                      ? `Finalizes Season ${state.season} promotion/relegation across all 7 nations and opens Season ${state.season + 1} at ${confirmClub.name}.`
                      : `You resign from ${userClub.name} immediately and take charge of ${confirmClub.name} mid-season.`}
                  </li>
                  <li>
                    Your manager reputation ({rep}/99), career history, playstyle stats, and trophy cabinet move with you.
                  </li>
                  {state.activeConstruction && (
                    <li className="text-amber-200">
                      Active construction at {userClub.name} ({state.activeConstruction.facilityKey}) will be handed over and cleared from your queue.
                    </li>
                  )}
                  {(pendingNegotiationsCount > 0 || pendingBidsCount > 0) && (
                    <li className="text-amber-200">
                      {pendingNegotiationsCount} active negotiation{pendingNegotiationsCount === 1 ? '' : 's'} and {pendingBidsCount} open transfer bid{pendingBidsCount === 1 ? '' : 's'} will be cancelled.
                    </li>
                  )}
                  {unansweredPressCount > 0 && (
                    <li>{unansweredPressCount} unanswered press briefing{unansweredPressCount === 1 ? '' : 's'} from {userClub.name} will be cleared.</li>
                  )}
                </ul>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={() => setConfirmClubId(null)}
                  className="rounded-md px-4 py-2 text-xs text-zinc-400 hover:text-zinc-100"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    onAcceptJob(confirmClub.id);
                    setConfirmClubId(null);
                  }}
                  className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                >
                  Confirm Appointment
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
