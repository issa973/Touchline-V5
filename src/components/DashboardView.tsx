import { useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  RotateCcw,
  ArrowUpRight,
  ArrowDownRight,
  Play,
  Globe2,
  Plane,
  AlertCircle,
  Trophy,
  Flame,
  FileWarning,
  RefreshCw,
  ArrowLeftRight,
  FileSignature,
  Lock,
  X,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  HeartPulse,
  Inbox,
} from 'lucide-react';
import { getCupTieStageLabel, getPendingUserCupTie } from '../data/competitions';
import { MiniPitchDiagram } from './shared/MiniPitchDiagram';
import { LEAGUES } from '../data/leagues';
import { getClubDerby } from '../data/rivalries';
import { DEFAULT_DASHBOARD_WIDGETS } from '../data/seed';
import {
  calculateTeamTacticalRatings,
  getFixtureCongestionInfo,
  getSortedStandings,
  isBosmanWindowOpen,
  ordinal,
} from '../engine/simulation';
import { PRE_SEASON_TOURS } from '../hooks/useGameState';
import type {
  ActiveTab,
  DashboardWidgetConfig,
  DashboardWidgetId,
  FacilityKey,
  GameState,
} from '../types/game';
import {
  formatCurrency,
  formatDeltaPercent,
  formatNumber,
  getWeekDateLabel,
} from '../utils/format';
import { ClubCrest } from './shared/ClubCrest';
import stadiumNightHeroImg from '../assets/images/stadium_night_hero_1797992071038.jpg';
import { MediaFrame } from './shared/MediaFrame';
import { Sparkline } from './shared/Sparkline';

interface DashboardViewProps {
  state: GameState;
  onNavigate: (tab: ActiveTab) => void;
  onOpenPlayer: (playerId: string) => void;
  onToggleWidgetVisibility: (id: DashboardWidgetId) => void;
  onToggleWidgetSpan: (id: DashboardWidgetId) => void;
  onMoveWidget: (id: DashboardWidgetId, dir: 'up' | 'down') => void;
  onResetWidgets: (widgets: DashboardWidgetConfig[]) => void;
  onAdvanceNextSeason: () => void;
  onScheduleFriendly?: (opponentClubId: string, venue?: 'Home' | 'Away' | 'Neutral') => void;
  onStartTour?: (tourId: string) => void;
  onPlayFriendly?: (friendlyId: string) => void;
  onFinishPreSeason?: () => void;
  onRotateXI?: () => void;
  onOpenTransfers?: (tab?: 'market' | 'bosman') => void;
  onDismissWindowAlert?: (key: string) => void;
}

const FACILITY_SHORT_NAME: Record<FacilityKey, string> = {
  stadium: 'Stadium',
  training: 'Training Ground',
  academy: 'Youth Academy',
  medical: 'Medical Center',
  commercial: 'Commercial Hub',
};

type WatchlistMode = 'split' | 'breakout' | 'movers';

export function DashboardView({
  state,
  onNavigate,
  onOpenPlayer,
  onToggleWidgetVisibility,
  onToggleWidgetSpan,
  onMoveWidget,
  onResetWidgets,
  onAdvanceNextSeason,
  onScheduleFriendly,
  onStartTour,
  onPlayFriendly,
  onFinishPreSeason,
  onRotateXI,
  onOpenTransfers,
  onDismissWindowAlert,
}: DashboardViewProps) {
  const [customizing, setCustomizing] = useState(false);
  const [friendlyOppId, setFriendlyOppId] = useState<string>('');
  const [watchlistMode, setWatchlistMode] = useState<WatchlistMode>('split');
  const [watchlistCollapsed, setWatchlistCollapsed] = useState(false);

  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const userLeagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';
  const userLeagueName = LEAGUES[userLeagueId]?.name ?? 'League';
  const table = useMemo(
    () =>
      getSortedStandings(
        state.clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === userLeagueId),
      ),
    [state.clubs, userLeagueId],
  );
  const userRank = table.findIndex((c) => c.id === userClub.id) + 1;

  const pendingCupTie = getPendingUserCupTie(state.cups, state.week, userClub.id);
  const nextFixture = state.fixtures.find(
    (f) =>
      f.week === state.week &&
      !f.played &&
      (f.homeClubId === userClub.id || f.awayClubId === userClub.id),
  );
  const showCupAsHero = !nextFixture && Boolean(pendingCupTie);
  const oppClub = nextFixture
    ? state.clubs.find(
        (c) => c.id === (nextFixture.homeClubId === userClub.id ? nextFixture.awayClubId : nextFixture.homeClubId),
      )
    : pendingCupTie
      ? state.clubs.find(
          (c) =>
            c.id ===
            (pendingCupTie.tie.homeClubId === userClub.id
              ? pendingCupTie.tie.awayClubId
              : pendingCupTie.tie.homeClubId),
        )
      : undefined;
  const isHome = nextFixture
    ? nextFixture.homeClubId === userClub.id
    : pendingCupTie
      ? pendingCupTie.tie.homeClubId === userClub.id
      : true;

  const nextDerby = getClubDerby(userClub.id, oppClub?.id);
  const userSquad = state.players.filter(
    (p) => p.clubId === userClub.id && !p.isYouthProspect && !p.loanedToClubId,
  );
  const userRatings = calculateTeamTacticalRatings(userSquad, state.tactics);
  const injuredPlayers = state.players.filter((p) => p.clubId === userClub.id && p.injury);
  const suspendedPlayers = state.players.filter(
    (p) => p.clubId === userClub.id && !p.isYouthProspect && (p.suspendedMatches ?? 0) > 0,
  );
  const expiringContracts = userSquad
    .filter((p) => !p.loanedFromClubId && p.contractYears <= 1)
    .sort((a, b) => b.overall - a.overall);
  const loanBuyOptions = userSquad
    .filter((p) => Boolean(p.loanedFromClubId && p.loanBuyOption && p.loanBuyOption > 0))
    .sort((a, b) => b.overall - a.overall);

  const wageBill = state.players
    .filter((p) => p.clubId === userClub.id && !p.isYouthProspect)
    .reduce(
      (acc, p) => acc + (p.loanedToClubId ? (p.wage * (100 - (p.loanWagePct ?? 70))) / 100 : p.wage),
      0,
    );
  const wageCapPct = state.wageBudget > 0 ? Math.round((wageBill / state.wageBudget) * 100) : 0;

  const breakoutWatch = useMemo(
    () =>
      [...state.players]
        .filter((p) => p.clubId === userClub.id && (p.isBreakout || p.breakoutMomentum >= 40))
        .sort((a, b) => Number(b.isBreakout) - Number(a.isBreakout) || b.breakoutMomentum - a.breakoutMomentum)
        .slice(0, 5),
    [state.players, userClub.id],
  );

  const marketMovers = useMemo(
    () =>
      [...state.players]
        .filter((p) => p.clubId !== null)
        .map((p) => ({ player: p, diff: p.marketValue - p.prevMarketValue }))
        .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff) || b.player.marketValue - a.player.marketValue)
        .slice(0, 5),
    [state.players],
  );
  const anyMarketMovement = marketMovers.some((m) => Math.abs(m.diff) >= 0.05);

  const unreadNewsCount = state.news.filter((n) => !n.read).length;

  // Widget visibility lookup (safe fallback if an older save misses a key)
  const widgetMap = useMemo(() => {
    const map = new Map<DashboardWidgetId, DashboardWidgetConfig>();
    for (const def of DEFAULT_DASHBOARD_WIDGETS) map.set(def.id, def);
    for (const w of state.dashboardWidgets) map.set(w.id, w);
    return map;
  }, [state.dashboardWidgets]);

  const isVis = (id: DashboardWidgetId) => widgetMap.get(id)?.visible ?? true;
  const widgetOrder = (id: DashboardWidgetId) => {
    const idx = state.dashboardWidgets.findIndex((w) => w.id === id);
    return idx >= 0 ? idx : 99;
  };

  const congestion = getFixtureCongestionInfo(state);
  const bosmanOpen = isBosmanWindowOpen(state);
  const bosmanDeparting = expiringContracts.filter(
    (p) => p.preContractAgreement && p.preContractAgreement.toClubId !== state.userClubId,
  );

  // League standings slice: guarantee top club + surrounding clubs + user row
  const standingsDisplay = useMemo(() => {
    const idx = table.findIndex((c) => c.id === userClub.id);
    if (table.length <= 7 || idx <= 4) {
      return { showLeaderGap: false, leader: null, rows: table.slice(0, Math.min(7, table.length)) };
    }
    const start = Math.max(1, Math.min(idx - 2, table.length - 6));
    return {
      showLeaderGap: start > 1,
      leader: table[0] ?? null,
      rows: table.slice(start, start + 6),
    };
  }, [table, userClub.id]);

  // Visibility flags for each Bento row
  const showNextFixture = isVis('next-fixture');
  const showFinancial = isVis('financial-pulse');
  const row1Visible = showNextFixture || showFinancial;

  const showTable = isVis('mini-table');
  const showBoard = isVis('board-expectations');
  const row2Visible = showTable || showBoard;

  const showNews = isVis('world-news');
  const showSquadForm = isVis('squad-form');
  const showInjuries = isVis('injury-report');
  const showStadium = isVis('stadium-status');
  const showReadinessCard = showSquadForm || showInjuries || showStadium;
  const row3Visible = showNews || showReadinessCard;

  const showBreakout = isVis('breakout-watch');
  const showMovers = isVis('market-movers');
  const row4Visible = showBreakout || showMovers;

  // Dynamic row ordering respects Customize Widgets Move Up/Down without breaking default Bento structure
  const rowEntries = useMemo(() => {
    const entries: Array<{ id: 'r1' | 'r2' | 'r3' | 'r4'; order: number }> = [
      { id: 'r1', order: Math.min(widgetOrder('next-fixture'), widgetOrder('financial-pulse')) },
      { id: 'r2', order: Math.min(widgetOrder('mini-table'), widgetOrder('board-expectations')) },
      {
        id: 'r3',
        order: Math.min(
          widgetOrder('world-news'),
          widgetOrder('squad-form'),
          widgetOrder('injury-report'),
          widgetOrder('stadium-status'),
        ),
      },
      { id: 'r4', order: Math.min(widgetOrder('breakout-watch'), widgetOrder('market-movers')) },
    ];
    return entries.sort((a, b) => a.order - b.order);
  }, [state.dashboardWidgets]);

  const anyVisibleWidgets = row1Visible || row2Visible || row3Visible || row4Visible;

  const renderStatusPill = (status: 'On Track' | 'At Risk' | 'Achieved' | 'Failed') => {
    const cls =
      status === 'Achieved'
        ? 'tl-semantic-win border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
        : status === 'Failed'
          ? 'border-rose-500/40 bg-rose-500/12 text-rose-300'
          : status === 'At Risk'
            ? 'border-amber-500/40 bg-amber-500/12 text-amber-300'
            : 'border-sky-500/35 bg-sky-500/10 text-sky-300';
    return (
      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${cls}`}>
        {status}
      </span>
    );
  };

  const renderFormStrip = (form: Array<'W' | 'D' | 'L'>) => {
    if (!form || form.length === 0) return <span className="text-[10px] text-zinc-600">—</span>;
    return (
      <div className="inline-flex items-center justify-end gap-0.5 font-mono text-[10px] font-bold">
        {form.slice(-5).map((r, i) => (
          <span
            key={i}
            className={`inline-flex h-4 w-4 items-center justify-center rounded-sm ${
              r === 'W'
                ? 'tl-semantic-win bg-emerald-500/20 text-emerald-300'
                : r === 'D'
                  ? 'bg-zinc-700/60 text-zinc-300'
                  : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {r}
          </span>
        ))}
      </div>
    );
  };

  const renderTableRow = (c: (typeof table)[number]) => {
    const pos = table.findIndex((x) => x.id === c.id) + 1;
    const isMe = c.id === userClub.id;
    const gd = c.goalsFor - c.goalsAgainst;
    return (
      <tr
        key={c.id}
        className={`h-9 border-b border-zinc-800/45 last:border-0 transition-colors ${
          isMe
            ? 'bg-emerald-500/10 text-zinc-100 font-semibold shadow-[inset_3px_0_0_var(--tl-accent)]'
            : 'text-zinc-300 hover:bg-zinc-800/25'
        }`}
      >
        <td className="pl-3 pr-1 font-mono text-[11px] tabular-nums text-zinc-400">{pos}</td>
        <td className="pr-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <ClubCrest club={c} size="sm" />
            <span className="truncate">{c.name}</span>
          </div>
        </td>
        <td className="hidden sm:table-cell pr-2 text-right">{renderFormStrip(c.form)}</td>
        <td className="pr-2 text-right font-mono tabular-nums text-zinc-400">{c.played}</td>
        <td className={`pr-2 text-right font-mono tabular-nums ${gd > 0 ? 'tl-semantic-win text-emerald-400/90' : gd < 0 ? 'text-rose-400/90' : 'text-zinc-400'}`}>
          {gd > 0 ? `+${gd}` : gd}
        </td>
        <td className="pr-3 text-right font-mono font-bold tabular-nums text-zinc-100">{c.points}</td>
      </tr>
    );
  };

  const renderRow1 = () => {
    if (!row1Visible) return null;
    return (
      <div key="r1" className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-stretch">
        {showNextFixture && (
          <section
            className={`${
              showFinancial ? 'lg:col-span-8' : 'lg:col-span-12'
            } tl-hero-card flex flex-col rounded-lg border border-zinc-800/90 border-t-2 border-t-emerald-500/80 bg-[#111720] overflow-hidden shadow-lg shadow-black/25`}
          >
            <MediaFrame
              src={stadiumNightHeroImg}
              alt="Stadium under floodlights"
              className="flex-1 min-h-[168px]"
              overlayClassName="bg-gradient-to-r from-[#0b0f14]/94 via-[#0b0f14]/82 to-[#0b0f14]/45"
            >
              <div className="relative z-10 flex h-full flex-col justify-between gap-3.5 p-4 sm:p-5">
                {/* Top Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-300">
                    <span className="font-medium text-emerald-300">
                      {state.phase === 'season-end'
                        ? `Season ${state.season} Complete`
                        : showCupAsHero && pendingCupTie
                          ? `${pendingCupTie.cup.name} · ${getCupTieStageLabel(pendingCupTie.tie, pendingCupTie.cup)}${
                              pendingCupTie.tie.isNeutralVenue ? '' : ` · ${isHome ? 'Home' : 'Away'}`
                            }${
                              pendingCupTie.tie.leg === 2 &&
                              pendingCupTie.tie.priorAggHome !== undefined &&
                              pendingCupTie.tie.priorAggAway !== undefined
                                ? ` · Agg ${
                                    isHome
                                      ? `${pendingCupTie.tie.priorAggHome}–${pendingCupTie.tie.priorAggAway}`
                                      : `${pendingCupTie.tie.priorAggAway}–${pendingCupTie.tie.priorAggHome}`
                                  }`
                                : ''
                            }`
                          : `Matchweek ${state.week} · ${getWeekDateLabel(state.season, state.week)} · ${
                              isHome ? 'Home' : 'Away'
                            }`}
                    </span>
                    {nextDerby && state.phase !== 'season-end' && (
                      <span className="inline-flex items-center gap-1 rounded border border-rose-500/60 bg-rose-950/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-200">
                        <Flame className="h-3 w-3 text-rose-400" />
                        {nextDerby.name}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                    OVR {userRatings.overall} · Chem {userRatings.chemistry}%
                  </span>
                </div>

                {/* Main Matchup */}
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-1.5 min-w-0">
                    {state.phase === 'season-end' ? (
                      <>
                        <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100 sm:text-3xl">
                          Finished {ordinal(userRank)} in {userLeagueName}
                        </h2>
                        <p className="text-xs text-zinc-300">
                          Champions: {table[0]?.name} · <span className="font-mono tabular-nums">{userClub.points} pts</span> ({userClub.won}W {userClub.drawn}D {userClub.lost}L)
                        </p>
                      </>
                    ) : !oppClub ? (
                      <>
                        <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100">
                          No fixture scheduled
                        </h2>
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          <span className="rounded border border-zinc-700/80 bg-[#0b0f14]/80 px-2 py-0.5 text-zinc-300">Bye week</span>
                          <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">Prep shape &amp; fitness</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                        <div className="flex items-center gap-2.5">
                          <ClubCrest club={isHome ? userClub : oppClub} size="lg" />
                          <div>
                            <div className="font-display text-xl font-bold tracking-wide text-zinc-100 sm:text-2xl leading-tight">
                              {isHome ? userClub.name : oppClub.name}
                            </div>
                            <div className="font-mono text-[11px] tabular-nums text-zinc-400">
                              {isHome ? `${ordinal(userRank)} · ${userClub.points} pts` : `${oppClub.strength} rating`}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-xs uppercase text-zinc-500">vs</span>
                        <div className="flex items-center gap-2.5">
                          <ClubCrest club={isHome ? oppClub : userClub} size="lg" />
                          <div>
                            <div className="font-display text-xl font-bold tracking-wide text-zinc-100 sm:text-2xl leading-tight">
                              {isHome ? oppClub.name : userClub.name}
                            </div>
                            <div className="font-mono text-[11px] tabular-nums text-zinc-400">
                              {isHome ? `${oppClub.strength} rating` : `${ordinal(userRank)} · ${userClub.points} pts`}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {nextDerby && state.phase !== 'season-end' && (
                      <p className="text-[11px] text-rose-200/85 max-w-md">{nextDerby.tagline}</p>
                    )}
                  </div>

                  {/* Primary Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => onNavigate('tactics')}
                      className="rounded-md border border-zinc-600/80 bg-[#0b0f14]/85 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800/90 transition-colors whitespace-nowrap shrink-0"
                    >
                      Adjust Tactics
                    </button>
                    {state.phase === 'season-end' ? (
                      <>
                        <button
                          onClick={() => onNavigate('jobs')}
                          className="rounded-md border border-sky-500/50 bg-sky-500/15 px-3.5 py-2 text-xs font-medium text-sky-300 hover:bg-sky-500/25 transition-colors whitespace-nowrap shrink-0"
                        >
                          Career{(state.jobOffers?.length ?? 0) > 0 ? ` (${state.jobOffers!.length})` : ''}
                        </button>
                        <button
                          onClick={onAdvanceNextSeason}
                          className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
                        >
                          Start Season {state.season + 1}
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => onNavigate('matchday')}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Go to Matchday
                      </button>
                    )}
                  </div>
                </div>

                {/* Tactical Visual Strip */}
                <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded border border-white/15 bg-[#0b0f14]/75 px-2 py-0.5 font-mono font-semibold text-zinc-100">
                      {state.tactics.formation}
                    </span>
                    <span className="rounded border border-white/10 bg-[#0b0f14]/65 px-2 py-0.5 text-zinc-200">
                      {state.tactics.mentality}
                    </span>
                    <span className="rounded border border-white/10 bg-[#0b0f14]/65 px-2 py-0.5 text-zinc-200">
                      {state.tactics.passing}
                    </span>
                    <span className="rounded border border-white/10 bg-[#0b0f14]/65 px-2 py-0.5 text-zinc-200">
                      {state.tactics.defensiveLine} line
                    </span>
                    <span className="rounded border border-white/10 bg-[#0b0f14]/65 px-2 py-0.5 text-zinc-200">
                      {state.tactics.pressing}
                    </span>
                    <span className="rounded border border-white/10 bg-[#0b0f14]/65 px-2 py-0.5 text-zinc-200">
                      {state.tactics.transition}
                    </span>
                  </div>
                  <div className="hidden sm:block w-[78px] shrink-0">
                    <MiniPitchDiagram tactics={state.tactics} compact />
                  </div>
                </div>
              </div>
            </MediaFrame>
          </section>
        )}

        {showFinancial && (
          <section
            className={`${
              showNextFixture ? 'lg:col-span-4' : 'lg:col-span-12'
            } tl-kpi-card flex flex-col rounded-lg border border-zinc-800/90 bg-[#111720] shadow-lg shadow-black/20 overflow-hidden`}
          >
            <div className="flex items-center justify-between border-b border-zinc-800/70 px-4 py-2.5 bg-[#0f151d]">
              <h2 className="text-xs font-semibold tracking-wide text-zinc-200">
                Club Pulse · Finances &amp; Trust
              </h2>
              <button
                onClick={() => onNavigate('stadium')}
                className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
              >
                Finances →
              </button>
            </div>

            <div className="flex-1 p-4 flex flex-col justify-between gap-3">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 font-mono tabular-nums">
                <div>
                  <div className="font-sans text-[11px] text-zinc-500">Transfer Budget</div>
                  <div className="mt-0.5 text-lg font-bold text-emerald-400">
                    {formatCurrency(state.transferBudget)}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-zinc-500">Cash Balance</div>
                  <div className={`mt-0.5 text-lg font-bold ${state.cashBalance >= 0 ? 'text-zinc-100' : 'text-rose-400'}`}>
                    {formatCurrency(state.cashBalance)}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-zinc-500">Board Trust</div>
                  <div className={`mt-0.5 text-base font-bold ${state.boardConfidence >= 65 ? 'text-sky-400' : state.boardConfidence >= 40 ? 'text-amber-300' : 'text-rose-400'}`}>
                    {state.boardConfidence}%
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-zinc-500">Squad Morale</div>
                  <div className={`mt-0.5 text-base font-bold ${state.squadMorale >= 70 ? 'text-emerald-400' : state.squadMorale >= 50 ? 'text-amber-300' : 'text-rose-400'}`}>
                    {state.squadMorale}%
                  </div>
                </div>
              </div>

              {/* Wage / Cap Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">Wages / Cap</span>
                  <span className={`font-mono font-semibold tabular-nums ${wageCapPct >= 100 ? 'text-rose-400' : wageCapPct >= 88 ? 'text-amber-300' : 'text-zinc-200'}`}>
                    €{Math.round(wageBill)}k / €{state.wageBudget}k · {wageCapPct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${wageCapPct >= 100 ? 'bg-rose-500' : wageCapPct >= 88 ? 'bg-amber-400' : 'tl-semantic-win bg-emerald-500'}`}
                    style={{ width: `${Math.min(100, Math.max(4, wageCapPct))}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-zinc-800/70 pt-2.5">
                <div className="text-[11px] text-zinc-400">
                  Window:{' '}
                  <span className={state.transferWindowOpen ? 'text-emerald-400 font-semibold' : 'text-zinc-300'}>
                    {state.transferWindowOpen ? 'Open' : 'Closed'}
                  </span>
                  <span aria-hidden="true"> · </span>
                  Fans <span className="font-mono text-zinc-200 tabular-nums">{state.fanSupport}%</span>
                </div>
                <Sparkline
                  values={state.financialHistory.map((h) => h.balance)}
                  width={92}
                  height={22}
                  positive={state.cashBalance >= 20}
                />
              </div>
            </div>
          </section>
        )}
      </div>
    );
  };

  const renderRow2 = () => {
    if (!row2Visible) return null;
    return (
      <div key="r2" className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-stretch">
        {showTable && (
          <section
            className={`${
              showBoard ? 'lg:col-span-7' : 'lg:col-span-12'
            } flex flex-col rounded-lg border border-zinc-800/90 bg-[#111720] overflow-hidden`}
          >
            <div className="flex items-center justify-between border-b border-zinc-800/70 px-4 py-2.5 bg-[#0f151d]">
              <h2 className="text-xs font-semibold tracking-wide text-zinc-200">
                {userLeagueName} Standings
              </h2>
              <button
                onClick={() => onNavigate('league')}
                className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
              >
                Full Table →
              </button>
            </div>
            <div className="flex-1 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-800/80 text-[10px] uppercase tracking-wider text-zinc-500">
                    <th className="pl-3 pr-1 py-2 text-left font-medium w-8">#</th>
                    <th className="pr-2 py-2 text-left font-medium">Club</th>
                    <th className="hidden sm:table-cell pr-2 py-2 text-right font-medium w-24">Form</th>
                    <th className="pr-2 py-2 text-right font-medium w-9">P</th>
                    <th className="pr-2 py-2 text-right font-medium w-11">GD</th>
                    <th className="pr-3 py-2 text-right font-medium w-11">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {standingsDisplay.leader && renderTableRow(standingsDisplay.leader)}
                  {standingsDisplay.showLeaderGap && (
                    <tr className="border-b border-zinc-800/40 bg-[#0d131a]/60">
                      <td colSpan={6} className="px-3 py-1 text-[10px] text-zinc-600 font-mono">
                        ···
                      </td>
                    </tr>
                  )}
                  {standingsDisplay.rows.map(renderTableRow)}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {showBoard && (
          <section
            className={`${
              showTable ? 'lg:col-span-5' : 'lg:col-span-12'
            } flex flex-col rounded-lg border border-zinc-800/90 bg-[#111720] overflow-hidden`}
          >
            <div className="flex items-center justify-between border-b border-zinc-800/70 px-4 py-2.5 bg-[#0f151d]">
              <h2 className="text-xs font-semibold tracking-wide text-zinc-200">
                Board Expectations
              </h2>
              <button
                onClick={() => onNavigate('jobs')}
                className="text-[11px] font-medium text-zinc-400 hover:text-zinc-200 whitespace-nowrap"
              >
                Board &amp; Career →
              </button>
            </div>
            <div className="flex-1 p-4 flex flex-col justify-center space-y-3">
              {state.boardObjectives.map((obj) => (
                <div key={obj.id} className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="text-zinc-200 font-medium truncate" title={obj.title}>
                        {obj.title}
                      </div>
                      <div className="font-mono text-[10px] text-zinc-500 tabular-nums">
                        {obj.currentLabel} · Target: {obj.targetLabel}
                      </div>
                    </div>
                    {renderStatusPill(obj.status)}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        obj.status === 'Achieved'
                          ? 'tl-semantic-win bg-emerald-500'
                          : obj.status === 'Failed'
                            ? 'bg-rose-500'
                            : obj.status === 'At Risk'
                              ? 'bg-amber-500'
                              : 'bg-sky-400'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, obj.progress))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  };

  const renderRow3 = () => {
    if (!row3Visible) return null;
    const facilities = Object.values(state.facilities);
    return (
      <div key="r3" className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-stretch">
        {showNews && (
          <section
            className={`${
              showReadinessCard ? 'lg:col-span-6' : 'lg:col-span-12'
            } flex flex-col rounded-lg border border-zinc-800/90 bg-[#111720] overflow-hidden`}
          >
            <div className="flex items-center justify-between border-b border-zinc-800/70 px-4 py-2.5 bg-[#0f151d]">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-semibold tracking-wide text-zinc-200">
                  World &amp; Club News
                </h2>
                {unreadNewsCount > 0 && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 tabular-nums">
                    {unreadNewsCount} unread
                  </span>
                )}
              </div>
              <button
                onClick={() => onNavigate('news')}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
              >
                Open Inbox →
              </button>
            </div>
            <div className="flex-1 divide-y divide-zinc-800/55 px-4">
              {state.news.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.playerId) onOpenPlayer(item.playerId);
                    else onNavigate('news');
                  }}
                  className="flex w-full items-start justify-between gap-3 py-2.5 text-left hover:bg-zinc-800/20 -mx-2 px-2 rounded transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Wk {item.week}</span>
                      {!item.read && (
                        <span className="ml-1 rounded bg-emerald-500/15 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-emerald-300">
                          New
                        </span>
                      )}
                    </div>
                    <div className={`mt-0.5 truncate text-xs ${!item.read ? 'font-semibold text-zinc-100' : 'font-medium text-zinc-300'}`}>
                      {item.title}
                    </div>
                  </div>
                  {item.impact && (
                    <span className="font-mono text-[10px] text-zinc-400 whitespace-nowrap shrink-0 tabular-nums mt-0.5">
                      {item.impact}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        {showReadinessCard && (
          <section
            className={`${
              showNews ? 'lg:col-span-6' : 'lg:col-span-12'
            } flex flex-col rounded-lg border border-zinc-800/90 bg-[#111720] overflow-hidden`}
          >
            <div className="flex items-center justify-between border-b border-zinc-800/70 px-4 py-2.5 bg-[#0f151d]">
              <h2 className="text-xs font-semibold tracking-wide text-zinc-200">
                Squad Readiness &amp; Facilities
              </h2>
              {showStadium && (
                <button
                  onClick={() => onNavigate('stadium')}
                  className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
                >
                  Manage Upgrades →
                </button>
              )}
            </div>

            <div className="flex-1 p-4 flex flex-col justify-between gap-3.5">
              {/* Attack / Mid / Def / Chemistry */}
              {showSquadForm && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-4 gap-2 text-center font-mono tabular-nums">
                    {[
                      { label: 'Attack', val: userRatings.attack, tone: 'text-zinc-100' },
                      { label: 'Midfield', val: userRatings.midfield, tone: 'text-zinc-100' },
                      { label: 'Defense', val: userRatings.defense, tone: 'text-zinc-100' },
                      { label: 'Chemistry', val: `${userRatings.chemistry}%`, tone: userRatings.chemistry >= 75 ? 'text-emerald-400' : 'text-sky-300' },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-md border border-zinc-800/70 bg-[#0d131a] py-2">
                        <div className="font-sans text-[10px] text-zinc-500">{stat.label}</div>
                        <div className={`mt-0.5 text-base font-bold ${stat.tone}`}>{stat.val}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <span>Form:</span>
                      {renderFormStrip(userClub.form)}
                    </div>
                    <span className="font-mono tabular-nums text-zinc-500">
                      Team OVR <strong className="text-zinc-200">{userRatings.overall}</strong>
                    </span>
                  </div>
                </div>
              )}

              {/* Injury & Suspension Report */}
              {showInjuries && (
                <div className="rounded-md border border-zinc-800/70 bg-[#0d131a] px-3 py-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      <span className={`inline-flex items-center gap-1 font-medium ${injuredPlayers.length > 0 ? 'text-rose-300' : 'text-emerald-400'}`}>
                        <HeartPulse className="h-3.5 w-3.5" />
                        <span className="font-mono tabular-nums">{injuredPlayers.length}</span> injured
                      </span>
                      <span className={`inline-flex items-center gap-1 font-medium ${suspendedPlayers.length > 0 ? 'text-amber-300' : 'text-zinc-400'}`}>
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span className="font-mono tabular-nums">{suspendedPlayers.length}</span> suspended
                      </span>
                    </div>
                    {injuredPlayers.length === 0 && suspendedPlayers.length === 0 && (
                      <span className="text-[11px] text-zinc-500">Full squad available</span>
                    )}
                  </div>
                  {(injuredPlayers.length > 0 || suspendedPlayers.length > 0) && (
                    <div className="flex flex-wrap gap-1.5">
                      {injuredPlayers.slice(0, 4).map((p) => (
                        <button
                          key={p.id}
                          onClick={() => onOpenPlayer(p.id)}
                          className="rounded border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-200 hover:bg-rose-500/20"
                        >
                          {p.name.split(' ').slice(-1)[0]} · {p.injury?.weeksRemaining}w out
                        </button>
                      ))}
                      {suspendedPlayers.slice(0, 3).map((p) => (
                        <button
                          key={`susp-${p.id}`}
                          onClick={() => onOpenPlayer(p.id)}
                          className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-200 hover:bg-amber-500/20"
                        >
                          {p.name.split(' ').slice(-1)[0]} · {p.suspendedMatches}m ban
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Compact 5-Facility Strip (clean 2-line labels + tooltips — zero "..." truncation) */}
              {showStadium && (
                <div className="space-y-2 border-t border-zinc-800/70 pt-3">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {facilities.map((f) => {
                      const label = FACILITY_SHORT_NAME[f.key] ?? f.name;
                      const detail =
                        f.key === 'stadium'
                          ? `${formatNumber(userClub.stadiumCapacity)} seats`
                          : f.benefitLabel.split('·')[0].trim();
                      const isBuilding = state.activeConstruction?.facilityKey === f.key;
                      return (
                        <div
                          key={f.key}
                          title={`${f.name} — Lv ${f.level}/${f.maxLevel}\n${f.benefitLabel}`}
                          className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
                            isBuilding
                              ? 'border-amber-500/45 bg-amber-500/8'
                              : 'border-zinc-800/70 bg-[#0d131a]'
                          }`}
                        >
                          <div className="text-[10px] leading-tight text-zinc-400 font-medium min-h-[24px] flex items-start">
                            {label}
                          </div>
                          <div className="mt-1 font-mono text-xs font-bold tabular-nums text-zinc-100">
                            Lv {f.level}/{f.maxLevel}
                          </div>
                          <div className="text-[10px] leading-snug text-zinc-500 mt-0.5">
                            {isBuilding ? `${state.activeConstruction!.weeksRemaining}w left` : detail}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    );
  };

  const renderRow4 = () => {
    if (!row4Visible) return null;
    const effectiveMode: WatchlistMode =
      showBreakout && showMovers ? watchlistMode : showBreakout ? 'breakout' : 'movers';

    return (
      <section
        key="r4"
        className="rounded-lg border border-zinc-800/90 bg-[#111720] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/70 px-4 py-2.5 bg-[#0f151d]">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xs font-semibold tracking-wide text-zinc-200">
              Market &amp; Watchlists
            </h2>
            {!watchlistCollapsed && showBreakout && showMovers && (
              <div className="flex items-center rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                {(
                  [
                    { id: 'split', label: 'Side by Side' },
                    { id: 'breakout', label: 'Breakout' },
                    { id: 'movers', label: 'Movers' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setWatchlistMode(m.id)}
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                      watchlistMode === m.id
                        ? 'bg-emerald-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => (onOpenTransfers ? onOpenTransfers('market') : onNavigate('transfers'))}
              className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
            >
              Transfers →
            </button>
            <button
              onClick={() => setWatchlistCollapsed((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-zinc-700/80 bg-[#0b0f14] px-2 py-1 text-[10px] font-medium text-zinc-300 hover:bg-zinc-800 whitespace-nowrap"
            >
              {watchlistCollapsed ? (
                <>
                  Expand <ChevronDown className="h-3 w-3" />
                </>
              ) : (
                <>
                  Collapse <ChevronUp className="h-3 w-3" />
                </>
              )}
            </button>
          </div>
        </div>

        {!watchlistCollapsed && (
          <div
            className={`grid grid-cols-1 divide-y divide-zinc-800/70 lg:divide-y-0 ${
              effectiveMode === 'split' ? 'lg:grid-cols-2 lg:divide-x' : ''
            }`}
          >
            {(effectiveMode === 'split' || effectiveMode === 'breakout') && showBreakout && (
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-zinc-300">Breakout Season Watch</span>
                  <span className="text-zinc-500">{breakoutWatch.length} tracked</span>
                </div>
                {breakoutWatch.length === 0 ? (
                  <div className="py-5 text-center text-xs text-zinc-500">
                    Give young prospects minutes and academy training to ignite breakout seasons.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-800/40">
                    {breakoutWatch.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => onOpenPlayer(p.id)}
                        className="flex w-full items-center justify-between py-2 hover:bg-zinc-800/30 -mx-2 px-2 rounded transition-colors text-left"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-zinc-100 truncate">{p.name}</div>
                          <div className="text-[10px] text-zinc-400">
                            {p.position} · {p.age}y ·{' '}
                            {p.isBreakout
                              ? 'Breakout active'
                              : `Momentum ${Math.round(p.breakoutMomentum)}%`}
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-3 font-mono tabular-nums">
                          <div className="text-xs font-semibold text-emerald-400">
                            {p.overall} → {p.potential}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {formatCurrency(p.marketValue)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(effectiveMode === 'split' || effectiveMode === 'movers') && showMovers && (
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-zinc-300">Transfer Market Movers</span>
                  {!anyMarketMovement && (
                    <span className="text-zinc-500">No valuation shifts yet</span>
                  )}
                </div>
                <div className="divide-y divide-zinc-800/40">
                  {marketMovers.map(({ player: p, diff }) => {
                    const delta = formatDeltaPercent(p.marketValue, p.prevMarketValue);
                    const isFlat = Math.abs(diff) < 0.05 || delta.dir === 'flat';
                    return (
                      <button
                        key={p.id}
                        onClick={() => onOpenPlayer(p.id)}
                        className="flex w-full items-center justify-between py-2 hover:bg-zinc-800/30 -mx-2 px-2 rounded transition-colors text-left"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-zinc-100 truncate">{p.name}</div>
                          <div className="text-[10px] text-zinc-400">
                            {p.position} · Demand {p.demandScore}/100
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-3 font-mono tabular-nums">
                          <div className="text-xs font-semibold text-zinc-100">
                            {formatCurrency(p.marketValue)}
                          </div>
                          {isFlat ? (
                            <div className="text-[10px] text-zinc-500">—</div>
                          ) : (
                            <div
                              className={`flex items-center justify-end gap-0.5 text-[10px] ${
                                delta.dir === 'up' ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {delta.dir === 'up' && <ArrowUpRight className="h-3 w-3" />}
                              {delta.dir === 'down' && <ArrowDownRight className="h-3 w-3" />}
                              {delta.text}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] text-zinc-400">
            {state.managerName} · {userClub.name} · {getWeekDateLabel(state.season, state.week)}
          </div>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-wide text-zinc-100 sm:text-3xl">
            Club Dashboard
          </h1>
        </div>
        <button
          onClick={() => setCustomizing((v) => !v)}
          className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            customizing
              ? 'border-emerald-500/60 bg-emerald-500/12 text-emerald-300'
              : 'border-zinc-700 bg-[#111720] text-zinc-200 hover:bg-zinc-800'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {customizing ? 'Done Customizing' : 'Customize Widgets'}
        </button>
      </div>

      {/* Compact Dismissible Transfer & Bosman Window Alert Banner (Preserves Dedup Keys) */}
      {(() => {
        const rawAlert = state.activeWindowAlert;
        const legacyKey = `S${state.season}-deadline-w${state.week}`;
        const activeAlert =
          rawAlert && !state.dismissedWindowAlerts?.[rawAlert.key]
            ? rawAlert
            : !rawAlert && state.deadlineDayActive && !state.dismissedWindowAlerts?.[legacyKey]
              ? {
                  key: legacyKey,
                  kind: 'deadline-warning' as const,
                  season: state.season,
                  week: state.week,
                  title: 'Deadline Week — Final Week of Window',
                  body: 'Final week to complete signings and loans before the transfer window closes.',
                  ctaLabel: 'Open Market',
                  ctaTarget: 'market' as const,
                  weeksRemaining: 1,
                }
              : null;

        if (!activeAlert) return null;

        const isOpen = activeAlert.kind === 'summer-open' || activeAlert.kind === 'winter-open';
        const isDeadline = activeAlert.kind === 'deadline-warning';
        const isBosman = activeAlert.kind === 'bosman-open';

        const frameClass = isOpen
          ? 'border-emerald-500/40 bg-emerald-500/8'
          : isDeadline
            ? 'border-amber-500/50 bg-amber-500/10'
            : isBosman
              ? 'border-cyan-500/40 bg-cyan-500/8'
              : 'border-zinc-700 bg-zinc-900/75';
        const titleClass = isOpen
          ? 'text-emerald-200'
          : isDeadline
            ? 'text-amber-200'
            : isBosman
              ? 'text-cyan-200'
              : 'text-zinc-200';
        const iconClass = isOpen
          ? 'text-emerald-400'
          : isDeadline
            ? 'text-amber-400'
            : isBosman
              ? 'text-cyan-400'
              : 'text-zinc-400';
        const ctaClass = isOpen
          ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
          : isDeadline
            ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
            : isBosman
              ? 'bg-cyan-500 text-zinc-950 hover:bg-cyan-400'
              : 'bg-zinc-200 text-zinc-950 hover:bg-white';
        const badgeClass = isOpen
          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
          : isDeadline
            ? 'border-amber-500/45 bg-amber-500/20 text-amber-300'
            : isBosman
              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
              : 'border-zinc-700 bg-zinc-800 text-zinc-300';

        const Icon = isOpen
          ? ArrowLeftRight
          : isDeadline
            ? AlertCircle
            : isBosman
              ? FileSignature
              : Lock;

        return (
          <div className={`flex flex-wrap items-center justify-between gap-2.5 rounded-lg border px-3.5 py-2 text-xs ${frameClass}`}>
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Icon className={`h-3.5 w-3.5 shrink-0 ${iconClass}`} />
              <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className={`font-semibold whitespace-nowrap ${titleClass}`}>{activeAlert.title}</span>
                {typeof activeAlert.weeksRemaining === 'number' && (
                  <span className={`rounded border px-1.5 py-px font-mono text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${badgeClass}`}>
                    {activeAlert.weeksRemaining === 1 ? 'Final Week' : `${activeAlert.weeksRemaining}w Left`}
                  </span>
                )}
                {isBosman && (activeAlert.atRiskCount ?? 0) > 0 && (
                  <span className="rounded border border-rose-500/45 bg-rose-500/15 px-1.5 py-px font-mono text-[10px] font-semibold uppercase tracking-wide text-rose-300 whitespace-nowrap">
                    {activeAlert.atRiskCount} At Risk
                  </span>
                )}
                <span className="text-[11px] text-zinc-300 truncate max-w-xl hidden md:inline">
                  {activeAlert.body}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => onNavigate('news')}
                className="inline-flex items-center gap-1 rounded border border-zinc-700/80 bg-[#0b0f14]/80 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
              >
                <Inbox className="h-3 w-3" />
                Inbox
              </button>
              <button
                onClick={() => {
                  if (onOpenTransfers) onOpenTransfers(activeAlert.ctaTarget);
                  else onNavigate('transfers');
                }}
                className={`rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${ctaClass}`}
              >
                {activeAlert.ctaLabel}
              </button>
              {onDismissWindowAlert && (
                <button
                  onClick={() => onDismissWindowAlert(activeAlert.key)}
                  aria-label="Dismiss window alert"
                  className="rounded border border-zinc-700/80 bg-zinc-900/60 p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Compact Action Alerts Strip (Squad Decisions / Congestion / Cup Tie) */}
      {(expiringContracts.length > 0 || loanBuyOptions.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-950/15 px-3.5 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5 text-amber-200 min-w-0">
            <FileWarning className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="font-semibold">Squad Decisions:</span>
            {expiringContracts.length > 0 && (
              <span className="text-zinc-200">
                {expiringContracts.length} expiring{bosmanOpen ? ' · Bosman Open' : ''}
              </span>
            )}
            {bosmanDeparting.length > 0 && (
              <span className="font-semibold text-rose-300">
                · {bosmanDeparting.length} leaving free Jul 1
              </span>
            )}
            {loanBuyOptions.length > 0 && (
              <span className="text-sky-200">
                · {loanBuyOptions.length} loan buy-option{loanBuyOptions.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {expiringContracts.slice(0, 3).map((p) => {
              const leaving = p.preContractAgreement && p.preContractAgreement.toClubId !== state.userClubId;
              return (
                <button
                  key={p.id}
                  onClick={() => onOpenPlayer(p.id)}
                  className={`rounded border bg-[#10151d] px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                    leaving
                      ? 'border-rose-500/50 text-rose-200 hover:border-rose-400'
                      : 'border-amber-500/40 text-amber-100 hover:border-amber-400'
                  }`}
                >
                  {p.name.split(' ').slice(-1)[0]} ({p.overall}) · {leaving ? 'Jul 1' : '1y'}
                </button>
              );
            })}
            {loanBuyOptions.slice(0, 2).map((p) => (
              <button
                key={p.id}
                onClick={() => onOpenPlayer(p.id)}
                className="rounded border border-sky-500/40 bg-[#10151d] px-2 py-0.5 text-[10px] font-medium text-sky-200 hover:border-sky-400 transition-colors whitespace-nowrap"
              >
                {p.name.split(' ').slice(-1)[0]} · €{p.loanBuyOption?.toFixed(1)}M
              </button>
            ))}
          </div>
        </div>
      )}

      {congestion.isCongested && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-[11px] ${
            congestion.level === 'high'
              ? 'border-rose-500/45 bg-rose-950/25'
              : 'border-amber-500/35 bg-amber-950/15'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <AlertCircle
              className={`h-3.5 w-3.5 shrink-0 ${congestion.level === 'high' ? 'text-rose-400' : 'text-amber-400'}`}
            />
            <span className="font-semibold text-zinc-100">{congestion.label}</span>
            {congestion.fatigueRiskPlayers.length > 0 && (
              <span className="text-zinc-300">
                · {congestion.fatigueRiskPlayers.length} tired ({congestion.fatigueRiskPlayers[0].name.split(' ').slice(-1)[0]} {Math.round(congestion.fatigueRiskPlayers[0].fitness)}%)
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {onRotateXI && (
              <button
                onClick={onRotateXI}
                className="flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
              >
                <RefreshCw className="h-3 w-3" />
                Rotate XI
              </button>
            )}
            <button
              onClick={() => onNavigate('tactics')}
              className="rounded border border-zinc-700 bg-[#10151d] px-2.5 py-1 text-[10px] font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
            >
              View Squad
            </button>
          </div>
        </div>
      )}

      {pendingCupTie && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/45 bg-amber-500/10 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2 text-amber-100 font-semibold">
            <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>
              {pendingCupTie.cup.name} · {pendingCupTie.tie.roundName} vs{' '}
              {state.clubs.find(
                (c) =>
                  c.id ===
                  (pendingCupTie.tie.homeClubId === userClub.id
                    ? pendingCupTie.tie.awayClubId
                    : pendingCupTie.tie.homeClubId),
              )?.name ?? 'Opponent'}
            </span>
          </div>
          <button
            onClick={() => onNavigate('matchday')}
            className="rounded bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-zinc-950 hover:bg-amber-400 whitespace-nowrap"
          >
            Play Cup Tie
          </button>
        </div>
      )}

      {/* Widget Customization Panel */}
      {customizing && (
        <div className="rounded-lg border border-emerald-500/35 bg-[#111720] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-medium text-zinc-200">
              Show, hide, or reorder Bento modules. Hidden widgets collapse automatically with zero layout gaps.
            </div>
            <button
              onClick={() => onResetWidgets(DEFAULT_DASHBOARD_WIDGETS)}
              className="flex items-center gap-1.5 rounded border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Layout
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {state.dashboardWidgets.map((w, idx) => (
              <div
                key={w.id}
                className={`flex items-center justify-between gap-1.5 rounded-md border px-2.5 py-2 text-[11px] ${
                  w.visible
                    ? 'border-zinc-700 bg-[#0d131a] text-zinc-100'
                    : 'border-zinc-800/60 bg-[#0b0f14] text-zinc-500'
                }`}
              >
                <span className="truncate font-medium" title={w.title}>
                  {w.title}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    onClick={() => onMoveWidget(w.id, 'up')}
                    disabled={idx === 0}
                    className="rounded p-1 hover:bg-zinc-800 disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => onMoveWidget(w.id, 'down')}
                    disabled={idx === state.dashboardWidgets.length - 1}
                    className="rounded p-1 hover:bg-zinc-800 disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => onToggleWidgetSpan(w.id)}
                    className="rounded p-1 hover:bg-zinc-800"
                    title={`Toggle preferred span (${w.span})`}
                  >
                    <span className="font-mono text-[9px] uppercase text-zinc-400">
                      {w.span === 'full' ? 'W' : 'C'}
                    </span>
                  </button>
                  <button
                    onClick={() => onToggleWidgetVisibility(w.id)}
                    className="rounded p-1 hover:bg-zinc-800"
                    title={w.visible ? 'Hide widget' : 'Show widget'}
                  >
                    {w.visible ? (
                      <Eye className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pre-Season Planner Panel */}
      {state.preSeason?.active && (
        <div className="rounded-lg border border-emerald-500/40 bg-[#111720] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <Plane className="h-4 w-4" />
                Pre-Season Preparation — Season {state.season}
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Schedule up to 4 friendlies and book a foreign tour to boost fitness, revenue, and marketability.
              </p>
            </div>
            {onFinishPreSeason && (
              <button
                onClick={onFinishPreSeason}
                className="rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
              >
                Begin Competitive Season
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="rounded-md border border-zinc-800 bg-[#0d131a] p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-zinc-200">
                Pre-Season Friendlies ({state.preSeason.friendlies.length}/4)
              </div>
              {onScheduleFriendly && state.preSeason.friendlies.length < 4 && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={friendlyOppId}
                    onChange={(e) => setFriendlyOppId(e.target.value)}
                    className="flex-1 min-w-[160px] rounded border border-zinc-700 bg-[#111720] px-2.5 py-1.5 text-xs text-zinc-100"
                  >
                    <option value="">Choose opponent...</option>
                    {state.clubs
                      .filter((c) => c.id !== userClub.id && c.reputation <= userClub.reputation + 12)
                      .sort((a, b) => b.reputation - a.reputation)
                      .slice(0, 35)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} (Rep {c.reputation})
                        </option>
                      ))}
                  </select>
                  <button
                    onClick={() => {
                      if (friendlyOppId) {
                        onScheduleFriendly(friendlyOppId, 'Home');
                        setFriendlyOppId('');
                      }
                    }}
                    disabled={!friendlyOppId}
                    className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    Schedule
                  </button>
                </div>
              )}
              <div className="space-y-1.5">
                {state.preSeason.friendlies.length === 0 ? (
                  <div className="text-[11px] text-zinc-500">No friendlies scheduled yet.</div>
                ) : (
                  state.preSeason.friendlies.map((fr) => (
                    <div
                      key={fr.id}
                      className="flex items-center justify-between rounded border border-zinc-800 bg-[#111720] px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium text-zinc-100">vs {fr.opponentName}</span>
                        <span className="ml-2 text-[10px] text-zinc-400">
                          {fr.venue} · +€{fr.revenueM.toFixed(2)}M · +{fr.fitnessBoost} Fit
                        </span>
                      </div>
                      {fr.played ? (
                        <span className="font-mono font-semibold text-emerald-400">{fr.score}</span>
                      ) : (
                        onPlayFriendly && (
                          <button
                            onClick={() => onPlayFriendly(fr.id)}
                            className="rounded bg-sky-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-sky-500"
                          >
                            Play
                          </button>
                        )
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-md border border-zinc-800 bg-[#0d131a] p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-zinc-200">
                Global Pre-Season Tour{' '}
                {state.preSeason.tour ? `— Completed: ${state.preSeason.tour.region}` : ''}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PRE_SEASON_TOURS.map((tour) => {
                  const locked = userClub.reputation < tour.minReputation;
                  const done = state.preSeason?.tour?.id === tour.id;
                  return (
                    <div
                      key={tour.id}
                      className="flex flex-col justify-between gap-2 rounded border border-zinc-800 bg-[#111720] p-2.5 text-[11px]"
                    >
                      <div>
                        <div className="font-semibold text-zinc-100">{tour.region}</div>
                        <div className="text-[10px] text-zinc-400">{tour.city}</div>
                        <div className="mt-1 font-mono text-[10px] text-emerald-400">
                          +€{tour.revenueM.toFixed(1)}M · +{tour.fitnessGain} Fit · +
                          {tour.marketabilityBoost} Mkt
                        </div>
                      </div>
                      <button
                        disabled={locked || Boolean(state.preSeason?.tour)}
                        onClick={() => onStartTour?.(tour.id)}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-500"
                      >
                        {done ? 'Tour Complete' : locked ? `Needs Rep ${tour.minReputation}` : 'Book Tour'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Latest International Break Call-Up Summary */}
      {(state.internationalBreaks ?? []).length > 0 &&
        (() => {
          const latest = state.internationalBreaks![state.internationalBreaks!.length - 1];
          return (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/35 bg-sky-500/5 px-3.5 py-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Globe2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <div className="min-w-0 truncate">
                  <span className="font-semibold text-sky-300">
                    {latest.label} (Wk {latest.week}):{' '}
                  </span>
                  <span className="text-zinc-300">
                    {latest.calledUpPlayers.length} called up. {latest.summary}
                  </span>
                </div>
              </div>
              <button
                onClick={() => onNavigate('league')}
                className="text-[11px] font-medium text-sky-300 hover:text-sky-200 whitespace-nowrap"
              >
                View Report →
              </button>
            </div>
          );
        })()}

      {/* 12-Column Bento Command Grid */}
      {!anyVisibleWidgets ? (
        <div className="rounded-lg border border-dashed border-zinc-700 bg-[#111720] p-10 text-center space-y-2">
          <div className="text-sm font-semibold text-zinc-200">All dashboard widgets are hidden</div>
          <p className="text-xs text-zinc-500">
            Re-enable individual widgets or reset back to the default 12-column Bento layout.
          </p>
          <button
            onClick={() => onResetWidgets(DEFAULT_DASHBOARD_WIDGETS)}
            className="mt-2 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Reset Layout
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {rowEntries.map((r) => {
            if (r.id === 'r1') return renderRow1();
            if (r.id === 'r2') return renderRow2();
            if (r.id === 'r3') return renderRow3();
            return renderRow4();
          })}
        </div>
      )}
    </div>
  );
}
