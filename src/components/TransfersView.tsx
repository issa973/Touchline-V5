import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Search,
  Globe2,
  Eye,
  Star,
  Handshake,
  ChevronLeft,
  AlertTriangle,
  LayoutGrid,
  Crown,
  Bell,
  Clock,
  Lock,
  Compass,
  RotateCcw,
  Megaphone,
} from 'lucide-react';
import { calculateFfpStatus, getClubWeeklyWageK } from '../data/competitions';
import { COUNTRIES, LEAGUES } from '../data/leagues';
import { estimateWage } from '../data/seed';
import { getTransferWindowSchedule, isBosmanWindowOpen } from '../engine/simulation';
import { assessPlayerMarketStance, getPackageHeadlineTotal } from '../engine/transfers';
import type { ActiveTab, Club, CountryCode, GameState, LeagueId, SquadStance, TransferPackage } from '../types/game';
import { IncomingBidModal } from './IncomingBidModal';
import {
  formatCurrency,
  formatDeltaPercent,
  formatWage,
  getScoutedOverallRange,
  getSeasonLabel,
} from '../utils/format';
import { buildClubMap, getPlayerScoutingRegion, getRecommendedScoutForPlayer } from '../utils/scouting';
import { ClubCrest } from './shared/ClubCrest';
import { SquadSortBar, comparePositions, type SortDir } from './shared/SquadSortBar';

type TransfersSubTab = 'world' | 'market' | 'talks' | 'incoming' | 'free' | 'bosman' | 'squad' | 'history';
type ClubChipFilter = 'all' | 'europe' | 'elite' | 'bargains';
type EuroTier = 'UCL' | 'UEL' | 'UECL';
type ClubTransferStance = 'Buying' | 'Balanced' | 'Selling';

interface TransfersViewProps {
  state: GameState;
  initialBrowseClubId?: string | null;
  onClearBrowseClub?: () => void;
  initialSubTab?: TransfersSubTab | null;
  onClearInitialSubTab?: () => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenNegotiation: (playerId: string) => void;
  onRespondIncomingBid: (bidId: string, action: 'accept' | 'reject') => void;
  onCounterIncomingBid: (bidId: string, counterFee: number | TransferPackage) => void;
  onToggleTransferList: (playerId: string) => void;
  onSetAskingPrice?: (playerId: string, price: number | null) => void;
  onOfferToClubs?: (playerId: string) => void;
  onToggleShortlist: (playerId: string) => void;
  onAssignScout: (scoutId: string, playerId: string) => void;
  onOpenClub?: (clubId: string) => void;
  onProposeLoanIn?: (playerId: string, wagePct?: number, loanFee?: number, buyOption?: number) => { ok: boolean; message: string } | void;
  onTerminateLoanIn?: (playerId: string) => void;
  onSignBosman?: (playerId: string, wage: number, years: number, signingBonus: number) => void;
  onNavigate?: (tab: ActiveTab) => void;
}

const STANCE_BADGE: Record<SquadStance, string> = {
  Untouchable: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  'Key Player': 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  'First Team': 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  Rotation: 'border-zinc-700 bg-zinc-800/70 text-zinc-300',
  Surplus: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
  'Free Agent': 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
};

const EURO_TIER_BADGE: Record<EuroTier, string> = {
  UCL: 'border-sky-400/45 bg-sky-500/15 text-sky-300',
  UEL: 'border-amber-400/45 bg-amber-500/15 text-amber-300',
  UECL: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300',
};

const CLUB_STANCE_BADGE: Record<ClubTransferStance, string> = {
  Buying: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  Balanced: 'border-zinc-700 bg-zinc-800/70 text-zinc-300',
  Selling: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
};

const BID_STATUS_BADGE: Record<string, string> = {
  accepted: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
  countered: 'border-sky-500/40 bg-sky-500/12 text-sky-300',
  rejected: 'border-rose-500/40 bg-rose-500/12 text-rose-300',
  expired: 'border-zinc-700 bg-zinc-800/80 text-zinc-400',
  pending: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
};

export function TransfersView({
  state,
  initialBrowseClubId,
  onClearBrowseClub,
  initialSubTab,
  onClearInitialSubTab,
  onOpenPlayer,
  onOpenNegotiation,
  onRespondIncomingBid,
  onCounterIncomingBid,
  onToggleTransferList,
  onSetAskingPrice,
  onOfferToClubs,
  onToggleShortlist,
  onAssignScout,
  onOpenClub,
  onProposeLoanIn,
  onTerminateLoanIn,
  onSignBosman,
  onNavigate,
}: TransfersViewProps) {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const userLeague = LEAGUES[state.userLeagueId ?? userClub.leagueId ?? 'eng-1'];
  const totalLeaguesCount = Object.values(LEAGUES).length;

  const [subTab, setSubTab] = useState<TransfersSubTab>('world');
  const [bosmanTargetId, setBosmanTargetId] = useState<string | null>(null);
  const [bosmanWage, setBosmanWage] = useState<number>(40);
  const [bosmanYears, setBosmanYears] = useState<number>(3);
  const [bosmanBonus, setBosmanBonus] = useState<number>(1.0);

  // World Browser state
  const [browseCountry, setBrowseCountry] = useState<CountryCode>(userLeague.country);
  const [browseDivision, setBrowseDivision] = useState<1 | 2>(1);
  const [clubSearch, setClubSearch] = useState('');
  const [clubChip, setClubChip] = useState<ClubChipFilter>('all');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);

  // Market Search filters
  const [searchQuery, setSearchQuery] = useState('');
  const [posFilter, setPosFilter] = useState<string>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [stanceFilter, setStanceFilter] = useState<string>('ALL');
  const [maxValueFilter, setMaxValueFilter] = useState<number>(300);

  // Free Agent filters (for browsing Classic Legends cleanly)
  const [freeSearch, setFreeSearch] = useState('');
  const [freePosFilter, setFreePosFilter] = useState<string>('ALL');
  const [freeTypeFilter, setFreeTypeFilter] = useState<'all' | 'legends' | 'current'>('all');

  // Incoming counter fee draft
  const [activeIncomingBidId, setActiveIncomingBidId] = useState<string | null>(null);

  // Sort states for every squad / player table in TransfersView
  const [mySquadSort, setMySquadSort] = useState<'value' | 'ovr' | 'age' | 'pos' | 'wage' | 'contract' | 'morale' | 'fitness' | 'name'>('value');
  const [mySquadDir, setMySquadDir] = useState<SortDir>('desc');
  const [clubSquadSort, setClubSquadSort] = useState<'ovr' | 'value' | 'age' | 'pos' | 'contract' | 'scout' | 'name'>('ovr');
  const [clubSquadDir, setClubSquadDir] = useState<SortDir>('desc');
  const [marketSort, setMarketSort] = useState<'ovr' | 'value' | 'age' | 'pos' | 'name' | 'trend'>('ovr');
  const [marketDir, setMarketDir] = useState<SortDir>('desc');
  const [freeSort, setFreeSort] = useState<'ovr' | 'age' | 'wage' | 'pos' | 'name'>('ovr');
  const [freeDir, setFreeDir] = useState<SortDir>('desc');

  useEffect(() => {
    if (initialBrowseClubId) {
      const target = state.clubs.find((c) => c.id === initialBrowseClubId);
      if (target) {
        if (target.isGuestEuroClub) {
          setSelectedClubId(target.id);
          setSubTab('world');
        } else {
          const lg = LEAGUES[target.leagueId ?? 'eng-1'];
          setBrowseCountry(lg.country);
          setBrowseDivision(lg.division);
          setSelectedClubId(target.id);
          setSubTab('world');
        }
      }
      onClearBrowseClub?.();
    }
  }, [initialBrowseClubId, state.clubs, onClearBrowseClub]);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      onClearInitialSubTab?.();
    }
  }, [initialSubTab, onClearInitialSubTab]);

  // Financial & window schedule metrics
  const windowSchedule = useMemo(
    () => getTransferWindowSchedule(state.totalWeeks || 38),
    [state.totalWeeks],
  );
  const windowMeta = useMemo(() => {
    if (state.deadlineDayActive) {
      return {
        label: 'Deadline Week',
        subLabel: 'Closes this week',
        badgeClass: 'border-amber-400/55 bg-amber-500/20 text-amber-200',
        dotClass: 'bg-amber-400 animate-pulse',
      };
    }
    if (state.transferWindowOpen) {
      const inSummer = state.week <= windowSchedule.sumEnd;
      const inWinter = state.week >= windowSchedule.winStart && state.week <= windowSchedule.winEnd;
      const endWeek = inSummer ? windowSchedule.sumEnd : inWinter ? windowSchedule.winEnd : null;
      const weeksLeft = endWeek !== null ? Math.max(1, endWeek - state.week + 1) : null;
      const phaseName = inSummer ? 'Summer Window' : inWinter ? 'Winter Window' : 'Window Open';
      return {
        label: weeksLeft !== null ? `${phaseName} · ${weeksLeft}w left` : phaseName,
        subLabel: endWeek !== null ? `Closes Wk ${endWeek}` : 'Permanent & loan deals active',
        badgeClass: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300',
        dotClass: 'bg-emerald-400',
      };
    }
    const beforeWinter = state.week < windowSchedule.winStart;
    return {
      label: beforeWinter ? `Closed · Opens Wk ${windowSchedule.winStart}` : 'Closed · Free Agents Only',
      subLabel: beforeWinter
        ? `Winter window in ${Math.max(1, windowSchedule.winStart - state.week)}w`
        : 'Reopens next season',
      badgeClass: 'border-zinc-700 bg-zinc-800/80 text-amber-300',
      dotClass: 'bg-amber-400/80',
    };
  }, [state.deadlineDayActive, state.transferWindowOpen, state.week, windowSchedule]);

  const weeklyWageUsedK = useMemo(
    () => getClubWeeklyWageK(state.players, userClub.id, state.training?.coaches ?? []),
    [state.players, userClub.id, state.training?.coaches],
  );
  const weeklyWageBudgetK = state.wageBudget ?? userClub.wageBudget ?? 0;
  const remainingWageK = Math.round((weeklyWageBudgetK - weeklyWageUsedK) * 10) / 10;

  const unreadTransferAlerts = useMemo(
    () => state.news.filter((n) => !n.read && n.category === 'Transfer').length,
    [state.news],
  );
  const visibleWindowAlert =
    state.activeWindowAlert && !state.dismissedWindowAlerts?.[state.activeWindowAlert.key]
      ? state.activeWindowAlert
      : null;

  // Fast lookups for clubs, European competitions, and tracked/shortlisted players
  const scoutClubMap = useMemo(() => buildClubMap(state.clubs), [state.clubs]);

  const squadMap = useMemo(() => {
    const map = new Map<string, typeof state.players>();
    for (const p of state.players) {
      if (!p.clubId) continue;
      const arr = map.get(p.clubId);
      if (arr) arr.push(p);
      else map.set(p.clubId, [p]);
    }
    return map;
  }, [state.players]);

  const euroCompByClubId = useMemo(() => {
    const map = new Map<string, EuroTier>();
    const order: Array<{ id: 'ucl' | 'uel' | 'uecl'; tier: EuroTier }> = [
      { id: 'uecl', tier: 'UECL' },
      { id: 'uel', tier: 'UEL' },
      { id: 'ucl', tier: 'UCL' },
    ];
    for (const entry of order) {
      const cup = (state.cups ?? []).find((c) => c.id === entry.id);
      if (!cup) continue;
      for (const tid of cup.leaguePhase?.teamIds ?? []) {
        map.set(tid, entry.tier);
      }
      for (const tie of cup.ties ?? []) {
        if (tie.homeClubId) map.set(tie.homeClubId, entry.tier);
        if (tie.awayClubId) map.set(tie.awayClubId, entry.tier);
      }
    }
    return map;
  }, [state.cups]);

  const assignedPlayerIdsSet = useMemo(
    () => new Set(state.scouts.flatMap((s) => s.assignedPlayerIds)),
    [state.scouts],
  );

  const trackedCountByClubId = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of state.players) {
      if (!p.clubId || p.clubId === state.userClubId) continue;
      if (p.shortlisted || assignedPlayerIdsSet.has(p.id)) {
        map.set(p.clubId, (map.get(p.clubId) ?? 0) + 1);
      }
    }
    return map;
  }, [state.players, state.userClubId, assignedPlayerIdsSet]);

  const getClubTransferStance = (club: Club, squad: typeof state.players): ClubTransferStance => {
    const listedCount = squad.filter((p) => p.transferListed).length;
    if (club.budget >= 45 || (club.reputation >= 84 && club.budget >= 32)) return 'Buying';
    if (club.budget <= 14 || listedCount >= 2) return 'Selling';
    return 'Balanced';
  };

  const countryDef = COUNTRIES.find((c) => c.code === browseCountry) ?? COUNTRIES[0];
  const browseLeagueId: LeagueId = browseDivision === 1 ? countryDef.d1 : countryDef.d2;
  const browseLeagueDef = LEAGUES[browseLeagueId];

  const clubsInBrowseView = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    const useGlobalPool = q.length > 0 || clubChip !== 'all';

    let pool = useGlobalPool
      ? state.clubs.filter((c) => !c.isGuestEuroClub)
      : state.clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === browseLeagueId);

    if (clubChip === 'europe') {
      pool = pool.filter((c) => euroCompByClubId.has(c.id));
    } else if (clubChip === 'elite') {
      pool = pool.filter((c) => c.reputation >= 85);
    } else if (clubChip === 'bargains') {
      pool = pool.filter((c) => {
        const sq = squadMap.get(c.id) ?? [];
        const stance = getClubTransferStance(c, sq);
        return stance === 'Selling' || sq.some((p) => p.transferListed || p.contractYears <= 1);
      });
    }

    if (q) {
      pool = pool.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q),
      );
    }

    return [...pool].sort((a, b) => b.reputation - a.reputation || b.strength - a.strength);
  }, [state.clubs, browseLeagueId, clubSearch, clubChip, euroCompByClubId, squadMap]);

  const selectedClub = selectedClubId ? state.clubs.find((c) => c.id === selectedClubId) ?? null : null;

  const selectedClubSquad = useMemo(() => {
    if (!selectedClub) return [];
    const mult = clubSquadDir === 'asc' ? 1 : -1;
    return [...(squadMap.get(selectedClub.id) ?? [])].sort((a, b) => {
      if (clubSquadSort === 'name') return a.name.localeCompare(b.name) * mult;
      if (clubSquadSort === 'pos') return comparePositions(a.position, b.position) * mult;
      if (clubSquadSort === 'age') return (a.age - b.age) * mult;
      if (clubSquadSort === 'value') return (a.marketValue - b.marketValue) * mult;
      if (clubSquadSort === 'contract') return (a.contractYears - b.contractYears) * mult;
      if (clubSquadSort === 'scout') return (a.scoutProgress - b.scoutProgress) * mult;
      return (a.overall - b.overall) * mult;
    });
  }, [selectedClub, squadMap, clubSquadSort, clubSquadDir]);

  const marketPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const mult = marketDir === 'asc' ? 1 : -1;
    return state.players
      .filter((p) => p.clubId !== state.userClubId && p.clubId !== null)
      .filter((p) => {
        const club = p.clubId ? scoutClubMap.get(p.clubId) : undefined;
        if (q) {
          const hit = p.name.toLowerCase().includes(q) || (club?.name.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        if (posFilter !== 'ALL' && p.position !== posFilter) return false;
        if (leagueFilter !== 'ALL' && (club?.isGuestEuroClub || (club?.leagueId ?? 'eng-1') !== leagueFilter)) return false;
        if (p.marketValue > maxValueFilter) return false;
        if (stanceFilter !== 'ALL') {
          const st = assessPlayerMarketStance(p, club, club ? squadMap.get(club.id) ?? [] : [], userClub).stance;
          if (stanceFilter === 'AVAILABLE' && st !== 'Surplus' && st !== 'Rotation') return false;
          if (stanceFilter === 'LISTED' && !p.transferListed) return false;
          if (stanceFilter === 'UNTOUCHABLE' && st !== 'Untouchable') return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (marketSort === 'name') return a.name.localeCompare(b.name) * mult;
        if (marketSort === 'pos') return comparePositions(a.position, b.position) * mult;
        if (marketSort === 'age') return (a.age - b.age) * mult;
        if (marketSort === 'value') return (a.marketValue - b.marketValue) * mult;
        if (marketSort === 'trend') return (a.marketValue - a.prevMarketValue - (b.marketValue - b.prevMarketValue)) * mult;
        return (a.overall - b.overall || a.marketValue - b.marketValue) * mult;
      });
  }, [state.players, scoutClubMap, state.userClubId, searchQuery, posFilter, leagueFilter, maxValueFilter, stanceFilter, squadMap, userClub, marketSort, marketDir]);

  const freeAgents = useMemo(() => state.players.filter((p) => p.clubId === null), [state.players]);
  const legendsFreeCount = freeAgents.filter((p) => p.isLegend).length;
  const filteredFreeAgents = useMemo(() => {
    const q = freeSearch.trim().toLowerCase();
    const mult = freeDir === 'asc' ? 1 : -1;
    return freeAgents
      .filter((p) => {
        if (freeTypeFilter === 'legends' && !p.isLegend) return false;
        if (freeTypeFilter === 'current' && p.isLegend) return false;
        if (freePosFilter !== 'ALL' && p.position !== freePosFilter) return false;
        if (q) {
          const hit =
            p.name.toLowerCase().includes(q) ||
            p.nationality.toLowerCase().includes(q) ||
            (p.legendClub?.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (freeSort === 'name') return a.name.localeCompare(b.name) * mult;
        if (freeSort === 'pos') return comparePositions(a.position, b.position) * mult;
        if (freeSort === 'age') return (a.age - b.age) * mult;
        if (freeSort === 'wage') return (a.wage - b.wage) * mult;
        return (a.overall - b.overall) * mult;
      });
  }, [freeAgents, freeSearch, freePosFilter, freeTypeFilter, freeSort, freeDir]);

  const bosmanOpen = isBosmanWindowOpen(state);
  const bosmanHalfWeek = windowSchedule.bosmanOpenWeek;
  const bosmanTargets = useMemo(() => {
    return state.players
      .filter(
        (p) =>
          p.clubId !== null &&
          p.clubId !== state.userClubId &&
          !p.isYouthProspect &&
          !p.loanedFromClubId &&
          p.contractYears <= 1 &&
          !p.preContractAgreement,
      )
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 60);
  }, [state.players, state.userClubId]);
  const bosmanAgreedIncoming = useMemo(
    () =>
      state.players.filter(
        (p) => p.preContractAgreement && p.preContractAgreement.toClubId === state.userClubId,
      ),
    [state.players, state.userClubId],
  );

  const incomingBids = state.transferWindowOpen
    ? state.bids.filter((b) => b.direction === 'incoming' && b.status === 'pending')
    : [];
  const expiredIncomingCount = useMemo(
    () => state.bids.filter((b) => b.direction === 'incoming' && b.status === 'expired').length,
    [state.bids],
  );

  const userSquad = useMemo(() => {
    const mult = mySquadDir === 'asc' ? 1 : -1;
    return state.players
      .filter((p) => p.clubId === state.userClubId && !p.isYouthProspect)
      .sort((a, b) => {
        if (mySquadSort === 'name') return a.name.localeCompare(b.name) * mult;
        if (mySquadSort === 'pos') return comparePositions(a.position, b.position) * mult;
        if (mySquadSort === 'ovr') return (a.overall - b.overall) * mult;
        if (mySquadSort === 'age') return (a.age - b.age) * mult;
        if (mySquadSort === 'wage') return (a.wage - b.wage) * mult;
        if (mySquadSort === 'contract') return (a.contractYears - b.contractYears) * mult;
        if (mySquadSort === 'morale') return (a.morale - b.morale) * mult;
        if (mySquadSort === 'fitness') return (a.fitness - b.fitness) * mult;
        return (a.marketValue - b.marketValue) * mult;
      });
  }, [state.players, state.userClubId, mySquadSort, mySquadDir]);

  const ffp = calculateFfpStatus(state, userClub, userSquad);
  const negotiations = [...(state.negotiations ?? [])].sort((a, b) => b.updatedWeek - a.updatedWeek);
  const activeTalksCount = negotiations.filter((n) => n.stage === 'club' || n.stage === 'personal-terms').length;

  const hasMarketFilters =
    searchQuery.trim() !== '' ||
    posFilter !== 'ALL' ||
    leagueFilter !== 'ALL' ||
    stanceFilter !== 'ALL' ||
    maxValueFilter < 300;

  const resetMarketFilters = () => {
    setSearchQuery('');
    setPosFilter('ALL');
    setLeagueFilter('ALL');
    setStanceFilter('ALL');
    setMaxValueFilter(300);
  };

  const renderPlayerActionCell = (player: (typeof state.players)[number], clubId: string | null) => {
    const isMine = clubId === state.userClubId;
    const isFree = clubId === null;
    const assigned = assignedPlayerIdsSet.has(player.id);
    const scoutRegion = getPlayerScoutingRegion(player, scoutClubMap);
    const scout = getRecommendedScoutForPlayer(state.scouts, scoutRegion);
    const windowBlocked = !isFree && !state.transferWindowOpen;

    if (isMine) {
      return <span className="text-[11px] text-zinc-500">Your Club</span>;
    }

    return (
      <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
        {player.scoutProgress < 95 && !assigned && scout && (
          <button
            type="button"
            onClick={() => onAssignScout(scout.id, player.id)}
            title={`Assign ${scout.name} (${scout.region})`}
            className="rounded border border-zinc-700 bg-[#0e141b] p-1.5 text-zinc-300 hover:border-sky-500 hover:text-sky-300"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onToggleShortlist(player.id)}
          title={player.shortlisted ? 'Remove from shortlist' : 'Shortlist'}
          className={`rounded border p-1.5 ${
            player.shortlisted
              ? 'border-amber-500/40 bg-amber-500/12 text-amber-300'
              : 'border-zinc-700 bg-[#0e141b] text-zinc-400 hover:text-amber-300'
          }`}
        >
          <Star className={`h-3.5 w-3.5 ${player.shortlisted ? 'fill-amber-400' : ''}`} />
        </button>
        {!isFree && onProposeLoanIn && state.transferWindowOpen && (
          <button
            type="button"
            onClick={() => onOpenPlayer(player.id)}
            title="Open player card to negotiate realistic loan terms"
            className="rounded border border-sky-500/45 bg-sky-500/12 px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 whitespace-nowrap shrink-0"
          >
            Loan
          </button>
        )}
        <button
          type="button"
          disabled={windowBlocked}
          onClick={() => onOpenNegotiation(player.id)}
          title={
            windowBlocked
              ? 'Transfer window is closed — free agents remain available'
              : isFree
                ? 'Open free agent contract talks'
                : 'Open transfer negotiation'
          }
          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
            windowBlocked
              ? 'border-zinc-800 bg-zinc-900/70 text-zinc-500 cursor-not-allowed'
              : 'border-emerald-500/50 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
          }`}
        >
          {windowBlocked ? <Lock className="h-3 w-3" /> : <Handshake className="h-3 w-3" />}
          {windowBlocked ? 'Closed' : isFree ? 'Offer' : 'Negotiate'}
        </button>
      </div>
    );
  };

  const tabItems: Array<{
    id: TransfersSubTab;
    label: string;
    count?: number;
    accent?: 'amber' | 'sky' | 'emerald' | 'neutral';
  }> = [
    { id: 'world', label: 'World Clubs' },
    { id: 'market', label: 'Player Search' },
    { id: 'talks', label: 'Active Talks', count: activeTalksCount, accent: 'sky' },
    { id: 'incoming', label: 'Incoming', count: incomingBids.length, accent: 'amber' },
    { id: 'free', label: 'Free Agents', count: freeAgents.length, accent: 'neutral' },
    { id: 'bosman', label: 'Bosman', count: bosmanTargets.length, accent: bosmanOpen ? 'emerald' : 'neutral' },
    { id: 'squad', label: 'My Squad' },
    { id: 'history', label: 'Activity' },
  ];

  const getTabBadgeClass = (count: number, accent: 'amber' | 'sky' | 'emerald' | 'neutral', active: boolean) => {
    if (count === 0) return 'bg-zinc-900/80 text-zinc-500';
    if (accent === 'amber') return active ? 'bg-amber-500/25 text-amber-200' : 'bg-amber-500/18 text-amber-300';
    if (accent === 'sky') return active ? 'bg-sky-500/25 text-sky-200' : 'bg-sky-500/18 text-sky-300';
    if (accent === 'emerald') return active ? 'bg-emerald-500/25 text-emerald-200' : 'bg-emerald-500/18 text-emerald-300';
    return 'bg-zinc-700/80 text-zinc-200';
  };

  return (
    <div className="space-y-4">
      {/* Compact Sticky Header & Financial Strip */}
      <div className="sticky top-0 z-10 -mx-3 border-b border-zinc-800/80 bg-[#0b0f14]/95 px-3 pb-3 pt-1 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-7 lg:px-7 space-y-2.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
              <span>{getSeasonLabel(state.season)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Wk {state.week}/{state.totalWeeks || 38}</span>
              <span
                className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${windowMeta.badgeClass}`}
                title={windowMeta.subLabel}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${windowMeta.dotClass}`} />
                {windowMeta.label}
              </span>
            </div>
            <h1 className="mt-0.5 font-display text-2xl font-bold tracking-wide text-zinc-100 sm:text-3xl">
              Transfers &amp; World Browser
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-800 bg-[#111720] p-1">
            {tabItems.map((t) => {
              const active = subTab === t.id;
              const isZero = t.count === 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-zinc-800 text-zinc-100'
                      : isZero
                        ? 'text-zinc-500 hover:text-zinc-300'
                        : 'text-zinc-300 hover:text-zinc-100'
                  }`}
                >
                  <span>{t.label}</span>
                  {typeof t.count === 'number' && (
                    <span
                      className={`rounded px-1.5 py-px font-mono text-[10px] font-semibold tabular-nums ${getTabBadgeClass(
                        t.count,
                        t.accent ?? 'neutral',
                        active,
                      )}`}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Financial & Alerts Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/90 bg-[#111720] px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <div className="flex items-center gap-1.5 font-mono tabular-nums">
              <span className="font-sans text-[11px] text-zinc-400">Transfer Budget</span>
              <strong className="text-emerald-400">{formatCurrency(state.transferBudget)}</strong>
            </div>
            <span className="hidden h-3.5 w-px bg-zinc-800 sm:inline-block" aria-hidden="true" />
            <div className="flex items-center gap-1.5 font-mono tabular-nums" title={`Used ${formatWage(weeklyWageUsedK)} of ${formatWage(weeklyWageBudgetK)}`}>
              <span className="font-sans text-[11px] text-zinc-400">Wage Room</span>
              <strong className={remainingWageK >= 0 ? 'text-zinc-100' : 'text-rose-400'}>
                {remainingWageK >= 0 ? formatWage(remainingWageK) : `-${formatWage(Math.abs(remainingWageK))}`}
              </strong>
            </div>
            {(state.deferredObligations ?? 0) > 0 && (
              <>
                <span className="hidden h-3.5 w-px bg-zinc-800 sm:inline-block" aria-hidden="true" />
                <div className="flex items-center gap-1.5 font-mono tabular-nums">
                  <span className="font-sans text-[11px] text-zinc-400">Deferred Due</span>
                  <strong className="text-amber-300">{formatCurrency(state.deferredObligations ?? 0)}</strong>
                </div>
              </>
            )}
            <span className="hidden h-3.5 w-px bg-zinc-800 md:inline-block" aria-hidden="true" />
            <div className="hidden items-center gap-1.5 text-[11px] text-zinc-400 md:flex">
              <Clock className="h-3 w-3 text-zinc-500" />
              <span>{windowMeta.subLabel}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(visibleWindowAlert || unreadTransferAlerts > 0) && onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate(visibleWindowAlert ? 'dashboard' : 'news')}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  visibleWindowAlert?.kind === 'summer-open' || visibleWindowAlert?.kind === 'winter-open'
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20'
                    : visibleWindowAlert?.kind === 'bosman-open'
                      ? 'border-cyan-500/40 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/20'
                      : visibleWindowAlert?.kind === 'window-closed'
                        ? 'border-zinc-700 bg-zinc-800/80 text-zinc-200 hover:bg-zinc-700/80'
                        : 'border-amber-500/40 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20'
                }`}
              >
                <Bell className="h-3 w-3" />
                {visibleWindowAlert
                  ? visibleWindowAlert.title
                  : `${unreadTransferAlerts} Transfer Alert${unreadTransferAlerts === 1 ? '' : 's'}`}
              </button>
            )}
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('scouting')}
                className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#0b0f14] px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-emerald-500/50 hover:text-emerald-300 whitespace-nowrap"
              >
                <Compass className="h-3 w-3" />
                Scouting Hub
              </button>
            )}
          </div>
        </div>
      </div>

      {/* FFP Transfer Embargo Warning Banner */}
      {ffp.embargoActive && (
        <div className="flex items-start gap-3 rounded-lg border border-rose-500/50 bg-rose-950/35 px-4 py-3 text-xs text-rose-100">
          <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-rose-300">FFP Transfer Embargo Active</div>
            <p className="mt-0.5 text-rose-100/85">{ffp.reason}</p>
          </div>
        </div>
      )}

      {/* ================= WORLD BROWSER ================= */}
      {subTab === 'world' && (
        <div className="space-y-3.5">
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300 mr-0.5">
                  <Globe2 className="h-4 w-4 text-emerald-400" />
                  Browse:
                </div>
                <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                  {COUNTRIES.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setBrowseCountry(c.code);
                        setClubChip('all');
                        setClubSearch('');
                        setSelectedClubId(null);
                      }}
                      className={`rounded px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        browseCountry === c.code && clubChip === 'all' && !clubSearch.trim()
                          ? 'bg-emerald-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
                <div className="flex items-center rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                  {([1, 2] as const).map((div) => (
                    <button
                      key={div}
                      type="button"
                      onClick={() => {
                        setBrowseDivision(div);
                        setClubChip('all');
                        setClubSearch('');
                        setSelectedClubId(null);
                      }}
                      className={`rounded px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        browseDivision === div && clubChip === 'all' && !clubSearch.trim()
                          ? 'bg-sky-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {div === 1 ? 'Division 1' : 'Division 2'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                {clubSearch.trim() || clubChip !== 'all' ? 'Filtered Europe' : browseLeagueDef.name} ·{' '}
                <span className="text-zinc-200">{clubsInBrowseView.length} clubs</span>
              </div>
            </div>

            {!selectedClub && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5 border-t border-zinc-800/70">
                <div className="relative flex-1 min-w-[190px] max-w-sm">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={clubSearch}
                    onChange={(e) => setClubSearch(e.target.value)}
                    placeholder="Search any club or city across Europe..."
                    className="w-full rounded-md border border-zinc-700 bg-[#0b0f14] py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'europe', label: 'Europe (UCL/UEL/UECL)' },
                    { id: 'elite', label: 'Top Rep 85+' },
                    { id: 'bargains', label: 'Bargains' },
                  ].map((chip) => {
                    const active = clubChip === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setClubChip(chip.id as ClubChipFilter)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                            : 'border-zinc-700 bg-[#0b0f14] text-zinc-300 hover:border-zinc-500'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
                {(clubSearch.trim() || clubChip !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setClubSearch('');
                      setClubChip('all');
                    }}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-500/10"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>

          {!selectedClub ? (
            clubsInBrowseView.length === 0 ? (
              <div className="rounded-lg border border-zinc-800 bg-[#111720] py-12 px-4 text-center space-y-2.5">
                <div className="text-sm font-medium text-zinc-300">No clubs match your filter</div>
                <p className="text-xs text-zinc-500">
                  Try another club name, city, or reset the Europe / Top Rep / Bargains chip.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setClubSearch('');
                    setClubChip('all');
                  }}
                  className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  Reset Club Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {clubsInBrowseView.map((club) => {
                  const squad = squadMap.get(club.id) ?? [];
                  const isMine = club.id === state.userClubId;
                  const euroTier = euroCompByClubId.get(club.id);
                  const stance = getClubTransferStance(club, squad);
                  const trackedCount = trackedCountByClubId.get(club.id) ?? 0;
                  const clubLeague = club.leagueId ? LEAGUES[club.leagueId] : undefined;

                  return (
                    <button
                      key={club.id}
                      type="button"
                      onClick={() => setSelectedClubId(club.id)}
                      className={`group flex flex-col justify-between gap-2.5 rounded-lg border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 ${
                        isMine
                          ? 'border-emerald-500/45 bg-emerald-500/8'
                          : 'border-zinc-800 bg-[#111720] hover:border-emerald-500/50 hover:bg-[#151d29]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 w-full">
                        <div className="flex items-center gap-3 min-w-0">
                          <ClubCrest club={club} size="md" />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-zinc-100 group-hover:text-emerald-300">
                              {club.name}
                              {isMine && (
                                <span className="ml-2 text-[10px] font-semibold uppercase text-emerald-400">
                                  Yours
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-zinc-400 truncate">
                              {club.city}
                              {clubLeague && (clubSearch.trim() || clubChip !== 'all') ? ` · ${clubLeague.shortName}` : ''}
                              {' · '}
                              <span className="font-mono tabular-nums">Rep {club.reputation}</span>
                              {' · '}
                              <span className="font-mono tabular-nums">Str {club.strength}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-xs font-semibold tabular-nums text-zinc-200">
                            {squad.length} players
                          </div>
                          <div className="text-[10px] font-medium text-emerald-400/90 group-hover:text-emerald-300">
                            View Squad →
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-zinc-800/70 pt-2 w-full">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {euroTier && (
                            <span
                              className={`rounded border px-1.5 py-px text-[9px] font-bold uppercase tracking-wider ${EURO_TIER_BADGE[euroTier]}`}
                            >
                              {euroTier}
                            </span>
                          )}
                          <span
                            className={`rounded border px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide ${CLUB_STANCE_BADGE[stance]}`}
                          >
                            {stance}
                          </span>
                          {trackedCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-px text-[9px] font-semibold text-amber-300">
                              <Star className="h-2.5 w-2.5 fill-amber-400" />
                              {trackedCount} Tracked
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                          {formatCurrency(club.budget)} budget
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-[#111720] px-4 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedClubId(null)}
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800 shrink-0"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    All Clubs
                  </button>
                  <ClubCrest club={selectedClub} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-2xl font-bold text-zinc-100 truncate">
                        {selectedClub.name}
                      </span>
                      {euroCompByClubId.get(selectedClub.id) && (
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            EURO_TIER_BADGE[euroCompByClubId.get(selectedClub.id)!]
                          }`}
                        >
                          {euroCompByClubId.get(selectedClub.id)}
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          CLUB_STANCE_BADGE[getClubTransferStance(selectedClub, selectedClubSquad)]
                        }`}
                      >
                        {getClubTransferStance(selectedClub, selectedClubSquad)}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400">
                      {selectedClub.stadiumName} · Rep {selectedClub.reputation} · Budget{' '}
                      <span className="font-mono text-zinc-200">{formatCurrency(selectedClub.budget)}</span> ·{' '}
                      {selectedClubSquad.length} registered players
                    </div>
                  </div>
                </div>
                {onOpenClub && (
                  <button
                    type="button"
                    onClick={() => onOpenClub(selectedClub.id)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/50 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    View Formation &amp; XI
                  </button>
                )}
              </div>

              <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2.5">
                  <span className="text-[11px] font-medium text-zinc-400">
                    {selectedClub.name} Squad ({selectedClubSquad.length} players)
                  </span>
                  <SquadSortBar
                    value={clubSquadSort}
                    dir={clubSquadDir}
                    onChangeValue={(v) => setClubSquadSort(v as typeof clubSquadSort)}
                    onToggleDir={() => setClubSquadDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                    options={[
                      { value: 'ovr', label: 'OVR' },
                      { value: 'pos', label: 'Position' },
                      { value: 'age', label: 'Age' },
                      { value: 'value', label: 'Value' },
                      { value: 'contract', label: 'Contract' },
                      { value: 'scout', label: 'Scout %' },
                      { value: 'name', label: 'Name' },
                    ]}
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
                        <th className="px-3.5 py-2.5 text-left font-medium">Player</th>
                        <th className="px-2 py-2.5 text-left font-medium">Pos</th>
                        <th className="px-2 py-2.5 text-right font-medium">Age</th>
                        <th className="px-2 py-2.5 text-right font-medium">OVR</th>
                        <th className="px-2 py-2.5 text-left font-medium">Club Stance</th>
                        <th className="px-2 py-2.5 text-right font-medium">Contract</th>
                        <th className="px-2 py-2.5 text-right font-medium">Est. Value</th>
                        <th className="px-2 py-2.5 text-right font-medium">Intel</th>
                        <th className="px-3.5 py-2.5 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedClubSquad.map((p) => {
                        const isMine = p.clubId === state.userClubId;
                        const stance = assessPlayerMarketStance(p, selectedClub, selectedClubSquad, userClub);
                        return (
                          <tr
                            key={p.id}
                            onClick={() => onOpenPlayer(p.id)}
                            className="h-12 cursor-pointer border-b border-zinc-800/45 last:border-0 hover:bg-zinc-800/35"
                          >
                            <td className="px-3.5 py-1.5">
                              <div className="font-semibold text-zinc-100">
                                {p.name}
                                {p.isBreakout && <span className="ml-2 text-[10px] text-sky-400 font-normal">Breakout</span>}
                              </div>
                              <div className="text-[10px] text-zinc-500">{p.nationality}</div>
                            </td>
                            <td className="px-2">
                              <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
                                {p.position}
                              </span>
                            </td>
                            <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{p.age}</td>
                            <td className="px-2 text-right font-mono font-semibold tabular-nums text-zinc-100">
                              {getScoutedOverallRange(p, isMine)}
                            </td>
                            <td className="px-2">
                              <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${STANCE_BADGE[stance.stance]}`}>
                                {p.transferListed ? 'Listed' : stance.stance}
                              </span>
                            </td>
                            <td className="px-2 text-right font-mono tabular-nums text-zinc-400">
                              <span className={p.contractYears <= 1 ? 'text-amber-300' : ''}>{p.contractYears}y</span>
                            </td>
                            <td className="px-2 text-right font-mono font-semibold tabular-nums text-zinc-100">
                              {formatCurrency(p.marketValue)}
                            </td>
                            <td className="px-2 text-right font-mono text-[11px] tabular-nums text-zinc-400">
                              {isMine ? '100%' : `${p.scoutProgress}%`}
                            </td>
                            <td className="px-3.5 text-right">
                              {renderPlayerActionCell(p, selectedClub.id)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= GLOBAL PLAYER SEARCH ================= */}
      {subTab === 'market' && (
        <div className="space-y-3.5">
          {!state.transferWindowOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-950/20 px-4 py-2.5 text-xs text-amber-200">
              <span>
                Transfer window is closed — browse and scout targets now; permanent bids unlock when the window reopens.
              </span>
              <button
                type="button"
                onClick={() => setSubTab('free')}
                className="rounded border border-amber-500/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
              >
                View Free Agents ({freeAgents.length})
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-[#111720] p-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any player or club in Europe (e.g. Haaland, Chelsea, Yamal)..."
                className="w-full rounded-md border border-zinc-700 bg-[#0b0f14] pl-9 pr-3 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <select
              value={leagueFilter}
              onChange={(e) => setLeagueFilter(e.target.value)}
              className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
            >
              <option value="ALL">All {totalLeaguesCount} Leagues</option>
              {Object.values(LEAGUES).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <select
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value)}
              className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
            >
              <option value="ALL">All Positions</option>
              {['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'].map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
            <select
              value={stanceFilter}
              onChange={(e) => setStanceFilter(e.target.value)}
              className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
            >
              <option value="ALL">Any Availability</option>
              <option value="AVAILABLE">Rotation / Surplus</option>
              <option value="LISTED">Transfer Listed</option>
              <option value="UNTOUCHABLE">Untouchable Stars</option>
            </select>
            <select
              value={maxValueFilter}
              onChange={(e) => setMaxValueFilter(Number(e.target.value))}
              className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
            >
              <option value={300}>Any Value</option>
              <option value={15}>≤ €15M</option>
              <option value={35}>≤ €35M</option>
              <option value={75}>≤ €75M</option>
              <option value={120}>≤ €120M</option>
            </select>
            {hasMarketFilters && (
              <button
                type="button"
                onClick={resetMarketFilters}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-500/10"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
            <SquadSortBar
              value={marketSort}
              dir={marketDir}
              onChangeValue={(v) => setMarketSort(v as typeof marketSort)}
              onToggleDir={() => setMarketDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              options={[
                { value: 'ovr', label: 'OVR' },
                { value: 'value', label: 'Value' },
                { value: 'age', label: 'Age' },
                { value: 'pos', label: 'Position' },
                { value: 'trend', label: 'Wk Trend' },
                { value: 'name', label: 'Name' },
              ]}
            />
          </div>

          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            {marketPlayers.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2.5">
                <div className="text-sm font-medium text-zinc-300">No players match your search filters</div>
                <p className="text-xs text-zinc-500">
                  Widen your league, value, or availability filters, or explore unattached players in Free Agents.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={resetMarketFilters}
                    className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                  >
                    Reset Filters
                  </button>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('scouting')}
                      className="rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/50"
                    >
                      Open Scouting Hub
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
                        <th className="px-3.5 py-2.5 text-left font-medium">Player</th>
                        <th className="px-2 py-2.5 text-left font-medium">Club</th>
                        <th className="px-2 py-2.5 text-left font-medium">Pos</th>
                        <th className="px-2 py-2.5 text-right font-medium">Age</th>
                        <th className="px-2 py-2.5 text-right font-medium">OVR</th>
                        <th className="px-2 py-2.5 text-left font-medium">Stance</th>
                        <th className="px-2 py-2.5 text-right font-medium">Value</th>
                        <th className="px-2 py-2.5 text-right font-medium">Wk Trend</th>
                        <th className="px-3.5 py-2.5 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {marketPlayers.slice(0, 60).map((p) => {
                        const club = p.clubId ? scoutClubMap.get(p.clubId) : undefined;
                        const delta = formatDeltaPercent(p.marketValue, p.prevMarketValue);
                        const st = assessPlayerMarketStance(p, club, club ? squadMap.get(club.id) ?? [] : [], userClub);
                        return (
                          <tr
                            key={p.id}
                            onClick={() => onOpenPlayer(p.id)}
                            className="h-12 cursor-pointer border-b border-zinc-800/45 last:border-0 hover:bg-zinc-800/35"
                          >
                            <td className="px-3.5 py-1.5">
                              <div className="font-semibold text-zinc-100">{p.name}</div>
                              <div className="text-[10px] text-zinc-500">{p.nationality}</div>
                            </td>
                            <td className="px-2" onClick={(e) => e.stopPropagation()}>
                              {club && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (club.isGuestEuroClub || !club.leagueId) return;
                                    const lg = LEAGUES[club.leagueId];
                                    setBrowseCountry(lg.country);
                                    setBrowseDivision(lg.division);
                                    setSelectedClubId(club.id);
                                    setSubTab('world');
                                  }}
                                  className={
                                    club.isGuestEuroClub || !club.leagueId
                                      ? 'text-zinc-400 cursor-default'
                                      : 'text-zinc-400 hover:text-emerald-300'
                                  }
                                  title={club.isGuestEuroClub ? 'European guest club' : undefined}
                                >
                                  {club.name}
                                </button>
                              )}
                            </td>
                            <td className="px-2">
                              <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
                                {p.position}
                              </span>
                            </td>
                            <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{p.age}</td>
                            <td className="px-2 text-right font-mono font-semibold tabular-nums text-zinc-100">
                              {getScoutedOverallRange(p, false)}
                            </td>
                            <td className="px-2">
                              <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${STANCE_BADGE[st.stance]}`}>
                                {p.transferListed ? 'Listed' : st.stance}
                              </span>
                            </td>
                            <td className="px-2 text-right font-mono font-semibold tabular-nums text-zinc-100">
                              {formatCurrency(p.marketValue)}
                            </td>
                            <td className="px-2 text-right">
                              <span
                                className={`inline-flex items-center gap-0.5 font-mono text-[11px] tabular-nums ${
                                  delta.dir === 'up' ? 'text-emerald-400' : delta.dir === 'down' ? 'text-rose-400' : 'text-zinc-500'
                                }`}
                              >
                                {delta.dir === 'up' && <ArrowUpRight className="h-3 w-3" />}
                                {delta.dir === 'down' && <ArrowDownRight className="h-3 w-3" />}
                                {delta.text}
                              </span>
                            </td>
                            <td className="px-3.5 text-right">{renderPlayerActionCell(p, p.clubId)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-zinc-800 bg-[#0d131a] px-4 py-2 text-[11px] text-zinc-500">
                  Showing {Math.min(60, marketPlayers.length)} of {marketPlayers.length} matching players across Europe.
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= ACTIVE NEGOTIATIONS ================= */}
      {subTab === 'talks' && (
        <div className="space-y-3">
          {negotiations.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] py-12 px-4 text-center space-y-2.5">
              <Handshake className="mx-auto h-6 w-6 text-zinc-600" />
              <div className="text-sm font-medium text-zinc-300">No active negotiations yet</div>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                Start multi-round club fee or personal-terms talks from World Clubs, Player Search, or your Scouting shortlist.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSubTab('market')}
                  className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  Open Player Search
                </button>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('scouting')}
                    className="rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/50"
                  >
                    Go to Scouting
                  </button>
                )}
              </div>
            </div>
          ) : (
            negotiations.map((neg) => {
              const seller = neg.sellerClubId ? scoutClubMap.get(neg.sellerClubId) : undefined;
              const lastMsg = neg.rounds[neg.rounds.length - 1]?.message ?? '';
              const isOpenTalk = neg.stage === 'club' || neg.stage === 'personal-terms';
              const blockedByWindow = isOpenTalk && neg.sellerClubId !== null && !state.transferWindowOpen;
              return (
                <div
                  key={neg.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-[#111720] px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenPlayer(neg.playerId)}
                        className="text-sm font-semibold text-zinc-100 hover:text-emerald-300"
                      >
                        {neg.playerName}
                      </button>
                      <span className="text-xs text-zinc-400">· {seller?.name ?? 'Free Agent'}</span>
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${STANCE_BADGE[neg.stance]}`}>
                        {neg.stance}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          neg.stage === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : neg.stage === 'collapsed'
                              ? 'bg-rose-500/15 text-rose-300'
                              : neg.stage === 'personal-terms'
                                ? 'bg-sky-500/15 text-sky-300'
                                : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {neg.stage === 'personal-terms' ? 'Personal Terms' : neg.stage}
                      </span>
                      {blockedByWindow && (
                        <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                          Window Closed
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs text-zinc-400">{lastMsg}</p>
                    {neg.clubCounter && (
                      <div className="mt-1 font-mono text-[11px] text-sky-300">
                        Counter ask: {formatCurrency(getPackageHeadlineTotal(neg.clubCounter))} (
                        {formatCurrency(neg.clubCounter.upfrontFee)} upfront)
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex gap-1" title={`Patience ${neg.patience}/${neg.maxPatience}`}>
                      {Array.from({ length: neg.maxPatience }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-2 w-4 rounded-sm ${i < neg.patience ? 'bg-emerald-500' : 'bg-zinc-800'}`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenNegotiation(neg.playerId)}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        blockedByWindow || !isOpenTalk
                          ? 'border border-zinc-700 bg-[#0b0f14] text-zinc-200 hover:bg-zinc-800'
                          : 'bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      {!isOpenTalk || blockedByWindow ? 'View Log' : 'Resume Talks'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ================= FREE AGENTS ================= */}
      {subTab === 'free' && (
        <div className="space-y-3.5">
          {freeAgents.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={freeSearch}
                    onChange={(e) => setFreeSearch(e.target.value)}
                    placeholder="Search name, nation, club..."
                    className="w-52 rounded-md border border-zinc-700 bg-[#0b0f14] py-1.5 pl-8 pr-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <select
                  value={freePosFilter}
                  onChange={(e) => setFreePosFilter(e.target.value)}
                  className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
                >
                  {['ALL', 'GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'].map((pos) => (
                    <option key={pos} value={pos}>
                      {pos === 'ALL' ? 'All Positions' : pos}
                    </option>
                  ))}
                </select>
                {legendsFreeCount > 0 && (
                  <div className="flex items-center rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                    <button
                      type="button"
                      onClick={() => setFreeTypeFilter('all')}
                      className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        freeTypeFilter === 'all' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      All ({freeAgents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFreeTypeFilter('legends')}
                      className={`flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        freeTypeFilter === 'legends' ? 'bg-amber-500 text-zinc-950' : 'text-amber-300 hover:text-amber-200'
                      }`}
                    >
                      <Crown className="h-3 w-3" />
                      Legends ({legendsFreeCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFreeTypeFilter('current')}
                      className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        freeTypeFilter === 'current' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      Current ({freeAgents.length - legendsFreeCount})
                    </button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SquadSortBar
                  value={freeSort}
                  dir={freeDir}
                  onChangeValue={(v) => setFreeSort(v as typeof freeSort)}
                  onToggleDir={() => setFreeDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  options={[
                    { value: 'ovr', label: 'OVR' },
                    { value: 'age', label: 'Age' },
                    { value: 'wage', label: 'Wage' },
                    { value: 'pos', label: 'Position' },
                    { value: 'name', label: 'Name' },
                  ]}
                />
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {filteredFreeAgents.length} of {freeAgents.length}
                </span>
              </div>
            </div>
          )}

          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            {filteredFreeAgents.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2.5">
                <div className="text-sm font-medium text-zinc-300">
                  {freeAgents.length === 0
                    ? 'All notable free agents have been signed'
                    : 'No free agents match your current filters'}
                </div>
                <p className="text-xs text-zinc-500">
                  {freeAgents.length === 0
                    ? 'Check expiring contracts in Bosman or explore clubs in Player Search.'
                    : 'Clear your search or position filter to view all unattached players.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {freeAgents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setFreeSearch('');
                        setFreePosFilter('ALL');
                        setFreeTypeFilter('all');
                      }}
                      className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      Reset Filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSubTab('market')}
                    className="rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/50"
                  >
                    Open Player Search
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
                      <th className="px-3.5 py-2.5 text-left font-medium">Player</th>
                      <th className="px-2 py-2.5 text-left font-medium">Pos</th>
                      <th className="px-2 py-2.5 text-right font-medium">Age</th>
                      <th className="px-2 py-2.5 text-right font-medium">OVR</th>
                      <th className="px-2 py-2.5 text-right font-medium">Est. Wage</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredFreeAgents.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => onOpenPlayer(p.id)}
                        className={`h-12 cursor-pointer border-b border-zinc-800/45 last:border-0 hover:bg-zinc-800/35 ${
                          p.isLegend ? 'bg-amber-500/[0.03]' : ''
                        }`}
                      >
                        <td className="px-3.5 py-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-zinc-100">{p.name}</span>
                            {p.isLegend && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-300">
                                <Crown className="h-2.5 w-2.5" />
                                Legend
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-500">
                            {p.nationality}
                            {p.isLegend && p.legendClub ? ` · ${p.legendClub}` : ''}
                            {p.isLegend && p.legendEra ? ` (${p.legendEra})` : ''}
                          </div>
                        </td>
                        <td className="px-2">
                          <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
                            {p.position}
                          </span>
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{p.age}</td>
                        <td className="px-2 text-right font-mono font-semibold tabular-nums text-zinc-100">
                          {getScoutedOverallRange(p, false)}
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{formatWage(p.wage)}</td>
                        <td className="px-3.5 text-right">{renderPlayerActionCell(p, null)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= INCOMING OFFERS ================= */}
      {subTab === 'incoming' && (
        <div className="space-y-3">
          {!state.transferWindowOpen ? (
            <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 py-10 px-6 text-center text-xs space-y-2.5">
              <Lock className="mx-auto h-5 w-5 text-amber-400" />
              <div className="text-sm font-semibold text-amber-300">Window Closed</div>
              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-zinc-400">
                <span className="rounded border border-zinc-800 bg-[#0b0f14] px-2.5 py-0.5">Pending bids expired</span>
                {expiredIncomingCount > 0 && (
                  <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-amber-300">
                    {expiredIncomingCount} logged
                  </span>
                )}
                <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-300">
                  Free agents open
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSubTab('history')}
                  className="rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500/50"
                >
                  Activity Log
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('free')}
                  className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  Free Agents
                </button>
              </div>
            </div>
          ) : incomingBids.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] py-12 px-4 text-center space-y-2.5">
              <div className="text-sm font-medium text-zinc-300">No incoming offers</div>
              <div className="text-xs text-zinc-500">Transfer-list surplus players to attract bids</div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSubTab('squad')}
                  className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  My Squad
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('market')}
                  className="rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/50"
                >
                  Player Search
                </button>
              </div>
            </div>
          ) : (
            incomingBids.map((bid) => {
              const buyer = scoutClubMap.get(bid.fromClubId);
              const player = state.players.find((p) => p.id === bid.playerId);
              const maxP = bid.maxPatience ?? 3;
              const curP = bid.patience ?? maxP;
              return (
                <div
                  key={bid.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-[#111720] p-4 hover:border-zinc-700 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <ClubCrest club={buyer} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenPlayer(bid.playerId)}
                          className="text-base font-semibold text-zinc-100 hover:text-emerald-400"
                        >
                          {bid.playerName}
                        </button>
                        {bid.isLoanOffer ? (
                          <>
                            <span className="rounded border border-sky-500/45 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-200 uppercase tracking-wide">
                              Loan-to-Buy
                            </span>
                            <span className="font-mono text-base font-bold text-sky-300 tabular-nums">
                              {bid.amount > 0 ? `${formatCurrency(bid.amount)} fee` : 'Free Loan'}
                            </span>
                            {bid.loanWagePct !== undefined && (
                              <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-200">
                                {bid.loanWagePct}% wages
                              </span>
                            )}
                            {bid.loanBuyOption && bid.loanBuyOption > 0 ? (
                              <span className="rounded border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                                Opt {formatCurrency(bid.loanBuyOption)}
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <>
                            <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                              {formatCurrency(bid.amount)}
                            </span>
                            {bid.sellOnPct && bid.sellOnPct > 0 ? (
                              <span className="rounded border border-sky-500/35 bg-sky-500/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                                {bid.sellOnPct}% SO
                              </span>
                            ) : null}
                            {bid.loanBack && (
                              <span className="rounded border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Loan-Back
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                        <span>{buyer?.name ?? 'Rival Club'} · Wk {bid.week}</span>
                        <span className="text-zinc-600">|</span>
                        <span className="font-mono tabular-nums">
                          Val {player ? formatCurrency(player.marketValue) : '—'}
                        </span>
                        {!bid.isLoanOffer && (
                          <>
                            <span className="text-zinc-600">|</span>
                            <span className="inline-flex items-center gap-1">
                              <span className="text-[10px] text-zinc-500">Patience</span>
                              {Array.from({ length: maxP }).map((_, i) => (
                                <span
                                  key={i}
                                  className={`h-1.5 w-3 rounded-sm ${
                                    i < curP ? (curP === 1 ? 'bg-rose-500' : 'bg-sky-500') : 'bg-zinc-800'
                                  }`}
                                />
                              ))}
                            </span>
                          </>
                        )}
                      </div>
                      {bid.message && (
                        <div className="mt-1 text-[11px] text-zinc-500 line-clamp-1">{bid.message}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!bid.isLoanOffer && (
                      <button
                        type="button"
                        onClick={() => setActiveIncomingBidId(bid.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/45 bg-sky-500/12 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
                      >
                        <Handshake className="h-3.5 w-3.5" />
                        Counter Terms
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRespondIncomingBid(bid.id, 'reject')}
                      className="rounded-md border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondIncomingBid(bid.id, 'accept')}
                      className="rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      {bid.isLoanOffer ? 'Accept Loan' : 'Accept'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ================= MY SQUAD ================= */}
      {subTab === 'squad' && (
        <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2.5">
            <span className="text-xs font-medium text-zinc-300">
              My Senior Squad ({userSquad.length} players) · Weekly Wages{' '}
              <span className="font-mono text-zinc-100">{formatWage(weeklyWageUsedK)}</span>
            </span>
            <SquadSortBar
              value={mySquadSort}
              dir={mySquadDir}
              onChangeValue={(v) => setMySquadSort(v as typeof mySquadSort)}
              onToggleDir={() => setMySquadDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              options={[
                { value: 'value', label: 'Value' },
                { value: 'ovr', label: 'OVR' },
                { value: 'pos', label: 'Position' },
                { value: 'age', label: 'Age' },
                { value: 'wage', label: 'Wage' },
                { value: 'contract', label: 'Contract' },
                { value: 'morale', label: 'Morale' },
                { value: 'fitness', label: 'Fitness' },
                { value: 'name', label: 'Name' },
              ]}
            />
          </div>
          {userSquad.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No senior players registered in your squad yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
                    <th className="px-3.5 py-2.5 text-left font-medium">Player</th>
                    <th className="px-2 py-2.5 text-left font-medium">Pos</th>
                    <th className="px-2 py-2.5 text-right font-medium">Age</th>
                    <th className="px-2 py-2.5 text-right font-medium">OVR</th>
                    <th className="px-2 py-2.5 text-right font-medium">Value</th>
                    <th className="px-2 py-2.5 text-right font-medium">Contract</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {userSquad.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => onOpenPlayer(p.id)}
                      className="h-12 cursor-pointer border-b border-zinc-800/45 last:border-0 hover:bg-zinc-800/35"
                    >
                      <td className="px-3.5 py-1.5">
                        <div className="font-semibold text-zinc-100">{p.name}</div>
                        <div className="text-[10px] text-zinc-500">{p.nationality}</div>
                      </td>
                      <td className="px-2">
                        <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
                          {p.position}
                        </span>
                      </td>
                      <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{p.age}</td>
                      <td className="px-2 text-right font-mono font-semibold tabular-nums text-zinc-100">{p.overall}</td>
                      <td className="px-2 text-right font-mono tabular-nums text-zinc-100">{formatCurrency(p.marketValue)}</td>
                      <td className="px-2 text-right font-mono tabular-nums text-zinc-400">
                        <span className={p.contractYears <= 1 ? 'text-amber-300' : ''}>{p.contractYears}y</span> · {formatWage(p.wage)}
                      </td>
                      <td className="px-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        {p.loanedFromClubId && p.clubId === state.userClubId ? (
                          <div className="flex items-center justify-end gap-2">
                            <span className="rounded border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                              On Loan In
                            </span>
                            {onTerminateLoanIn && (
                              <button
                                type="button"
                                onClick={() => onTerminateLoanIn(p.id)}
                                className="rounded border border-rose-500/40 bg-rose-500/12 px-2 py-1 text-[10px] font-medium text-rose-300 hover:bg-rose-500/20"
                              >
                                End Loan
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {p.transferListed && onSetAskingPrice && (
                              <div className="inline-flex items-center gap-1 rounded border border-zinc-700/80 bg-[#0d131a] px-1.5 py-0.5">
                                <span className="text-[10px] text-zinc-500">Ask €</span>
                                <input
                                  type="number"
                                  min={0.2}
                                  step={0.5}
                                  aria-label={`Asking price in millions for ${p.name}`}
                                  value={Number((p.customAskingPrice ?? p.marketValue).toFixed(1))}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    if (Number.isFinite(val) && val >= 0.2) {
                                      onSetAskingPrice(p.id, val);
                                    }
                                  }}
                                  className="w-12 bg-transparent text-right font-mono text-[11px] font-semibold text-amber-300 tabular-nums focus:outline-none"
                                />
                                <span className="text-[10px] text-zinc-500">M</span>
                                <button
                                  type="button"
                                  title="Set quick-sale price (70% of Market Value)"
                                  onClick={() => onSetAskingPrice(p.id, Math.max(0.2, Number((p.marketValue * 0.7).toFixed(1))))}
                                  className="rounded bg-zinc-800 px-1 py-0.5 text-[9px] font-medium text-zinc-300 hover:bg-zinc-700"
                                >
                                  70%
                                </button>
                                <button
                                  type="button"
                                  title="Reset to Market Value"
                                  onClick={() => onSetAskingPrice(p.id, p.marketValue)}
                                  className="rounded bg-zinc-800 px-1 py-0.5 text-[9px] font-medium text-zinc-300 hover:bg-zinc-700"
                                >
                                  MV
                                </button>
                              </div>
                            )}
                            {p.transferListed && onOfferToClubs && (() => {
                              const currentAbsWeek = state.season * 100 + state.week;
                              const cooldownLeft =
                                p.lastOfferedToClubsAbsWeek !== undefined
                                  ? Math.max(0, p.lastOfferedToClubsAbsWeek + 2 - currentAbsWeek)
                                  : 0;
                              const disabled = !state.transferWindowOpen || cooldownLeft > 0;
                              return (
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => onOfferToClubs(p.id)}
                                  title={
                                    !state.transferWindowOpen
                                      ? 'Transfer window is closed'
                                      : cooldownLeft > 0
                                        ? `Already offered recently — wait ${cooldownLeft}w`
                                        : 'Poll suitable AI clubs for concrete bids'
                                  }
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                    disabled
                                      ? 'border-zinc-800 bg-zinc-900/70 text-zinc-500 cursor-not-allowed'
                                      : 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
                                  }`}
                                >
                                  <Megaphone className="h-3 w-3" />
                                  {cooldownLeft > 0 ? `Wait ${cooldownLeft}w` : 'Offer to Clubs'}
                                </button>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => onToggleTransferList(p.id)}
                              className={`rounded border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                                p.transferListed
                                  ? 'border-amber-500/50 bg-amber-500/12 text-amber-300'
                                  : 'border-zinc-700 bg-[#0e141b] text-zinc-300 hover:bg-zinc-800'
                              }`}
                            >
                              {p.transferListed ? 'Listed' : 'List Player'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================= BOSMAN PRE-CONTRACTS ================= */}
      {subTab === 'bosman' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#111720] px-4 py-3 text-xs">
            <div>
              <div className="font-semibold text-zinc-100">Bosman Pre-Contract Market</div>
              <div className="mt-0.5 text-[11px] text-zinc-400">
                {bosmanOpen
                  ? 'Final 6 months open — agree free summer moves (joining July 1) for a signing bonus + wages.'
                  : `Preview mode: Bosman pre-contracts unlock at Week ${bosmanHalfWeek} (final 6 months of contract).`}
              </div>
            </div>
            {bosmanAgreedIncoming.length > 0 && (
              <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                {bosmanAgreedIncoming.length} pre-contract{bosmanAgreedIncoming.length === 1 ? '' : 's'} joining Jul 1
              </div>
            )}
          </div>

          {bosmanAgreedIncoming.length > 0 && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 px-4 py-2.5 text-xs">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                Agreed Summer Arrivals (July 1)
              </div>
              <div className="flex flex-wrap gap-2">
                {bosmanAgreedIncoming.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenPlayer(p.id)}
                    className="rounded border border-emerald-500/40 bg-[#0d141c] px-2.5 py-1 text-[11px] text-emerald-100 hover:border-emerald-400"
                  >
                    {p.name} ({p.position}, {p.overall}) · {formatWage(p.preContractAgreement?.wage ?? p.wage)} ·{' '}
                    {p.preContractAgreement?.years}y
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            {bosmanTargets.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2.5">
                <Clock className="mx-auto h-6 w-6 text-zinc-600" />
                <div className="text-sm font-medium text-zinc-300">No expiring Bosman targets right now</div>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  {bosmanOpen
                    ? 'No rival senior players are currently in the final year of their contract without a pre-contract agreement.'
                    : `Pre-contracts open at Week ${bosmanHalfWeek} for players entering the final 6 months of their deal.`}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSubTab('market')}
                    className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                  >
                    Open Player Search
                  </button>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('scouting')}
                      className="rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/50"
                    >
                      Go to Scouting
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
                      <th className="px-3.5 py-2.5 text-left font-medium">Player</th>
                      <th className="px-2 py-2.5 text-left font-medium">Club</th>
                      <th className="px-2 py-2.5 text-left font-medium">Pos</th>
                      <th className="px-2 py-2.5 text-right font-medium">OVR</th>
                      <th className="px-2 py-2.5 text-right font-medium">Age</th>
                      <th className="px-2 py-2.5 text-right font-medium">Est. Bonus</th>
                      <th className="px-2 py-2.5 text-right font-medium">Est. Wage</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bosmanTargets.map((p) => {
                      const club = p.clubId ? scoutClubMap.get(p.clubId) : undefined;
                      const estBonus = Number(Math.max(0.4, p.marketValue * 0.1).toFixed(1));
                      const estWage = Math.max(p.wage + 4, Math.round(estimateWage(p.overall, p.age) * 1.05));
                      const editing = bosmanTargetId === p.id;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => onOpenPlayer(p.id)}
                          className="h-12 cursor-pointer border-b border-zinc-800/45 last:border-0 hover:bg-zinc-800/35"
                        >
                          <td className="px-3.5 py-1.5">
                            <div className="font-semibold text-zinc-100">{p.name}</div>
                            <div className="text-[10px] text-zinc-500">{p.nationality}</div>
                          </td>
                          <td className="px-2 text-zinc-400">{club?.name ?? 'Unknown'}</td>
                          <td className="px-2">
                            <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
                              {p.position}
                            </span>
                          </td>
                          <td className="px-2 text-right font-mono font-semibold tabular-nums text-emerald-300">
                            {getScoutedOverallRange(p, false)}
                          </td>
                          <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{p.age}</td>
                          <td className="px-2 text-right font-mono tabular-nums text-amber-300">
                            {formatCurrency(estBonus)}
                          </td>
                          <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{formatWage(estWage)}</td>
                          <td className="px-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                            {editing && onSignBosman ? (
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                <input
                                  type="number"
                                  min={4}
                                  value={bosmanWage}
                                  onChange={(e) => setBosmanWage(Number(e.target.value))}
                                  className="w-16 rounded border border-zinc-700 bg-[#0b0f14] px-1.5 py-1 text-[11px] text-zinc-100 font-mono"
                                  title="Weekly wage (€k/wk)"
                                />
                                <select
                                  value={bosmanYears}
                                  onChange={(e) => setBosmanYears(Number(e.target.value))}
                                  className="rounded border border-zinc-700 bg-[#0b0f14] px-1.5 py-1 text-[11px] text-zinc-100"
                                >
                                  {[2, 3, 4, 5].map((y) => (
                                    <option key={y} value={y}>
                                      {y}y
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  step={0.1}
                                  min={0.2}
                                  value={bosmanBonus}
                                  onChange={(e) => setBosmanBonus(Number(e.target.value))}
                                  className="w-16 rounded border border-zinc-700 bg-[#0b0f14] px-1.5 py-1 text-[11px] text-amber-200 font-mono"
                                  title="Signing bonus (€M)"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSignBosman(p.id, bosmanWage, bosmanYears, bosmanBonus);
                                    setBosmanTargetId(null);
                                  }}
                                  className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                                >
                                  Sign
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setBosmanTargetId(null)}
                                  className="rounded border border-zinc-700 px-1.5 py-1 text-[11px] text-zinc-400 hover:text-zinc-200"
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={!bosmanOpen || !onSignBosman}
                                onClick={() => {
                                  setBosmanTargetId(p.id);
                                  setBosmanWage(estWage);
                                  setBosmanYears(p.age >= 31 ? 2 : 3);
                                  setBosmanBonus(estBonus);
                                }}
                                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                  bosmanOpen && onSignBosman
                                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                                    : 'border-zinc-800 bg-zinc-900/50 text-zinc-500 cursor-not-allowed'
                                }`}
                              >
                                {!bosmanOpen && <Lock className="h-3 w-3" />}
                                {bosmanOpen ? 'Pre-Contract' : `Opens Wk ${bosmanHalfWeek}`}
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
        </div>
      )}

      {/* ================= ACTIVITY LOG ================= */}
      {subTab === 'history' && (
        <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
          {state.bids.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2.5">
              <div className="text-sm font-medium text-zinc-300">No transfer activity recorded yet</div>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                Incoming offers, completed signings, rejected bids, and expired window offers will appear here.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('market')}
                className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                Explore Transfer Market
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/60">
              {state.bids.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-100">{b.message}</div>
                    <div className="mt-0.5 text-[11px] text-zinc-500">
                      Week {b.week} · {b.direction === 'incoming' ? 'Incoming Offer' : 'Outgoing Transfer'} ·{' '}
                      <span className="font-mono text-zinc-400">{formatCurrency(b.amount)}</span>
                    </div>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide shrink-0 ${
                      BID_STATUS_BADGE[b.status] ?? 'border-zinc-700 bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <IncomingBidModal
        open={Boolean(activeIncomingBidId)}
        bid={activeIncomingBidId ? state.bids.find((b) => b.id === activeIncomingBidId && b.status === 'pending') ?? null : null}
        player={
          activeIncomingBidId
            ? (() => {
                const b = state.bids.find((x) => x.id === activeIncomingBidId);
                return b ? state.players.find((p) => p.id === b.playerId) ?? null : null;
              })()
            : null
        }
        buyerClub={
          activeIncomingBidId
            ? (() => {
                const b = state.bids.find((x) => x.id === activeIncomingBidId);
                return b ? scoutClubMap.get(b.fromClubId) : undefined;
              })()
            : undefined
        }
        onClose={() => setActiveIncomingBidId(null)}
        onCounter={onCounterIncomingBid}
        onAccept={(id) => onRespondIncomingBid(id, 'accept')}
        onReject={(id) => onRespondIncomingBid(id, 'reject')}
      />
    </div>
  );
}
