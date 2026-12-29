import { useMemo, useState } from 'react';
import {
  Search,
  Star,
  Eye,
  X,
  UserCheck,
  SlidersHorizontal,
  UsersRound,
  Compass,
  Target,
  Bookmark,
  RefreshCw,
  Handshake,
  RotateCcw,
  Globe2,
  Plus,
  ChevronRight,
} from 'lucide-react';
import type {
  ActiveTab,
  AutoScoutingFocus,
  GameState,
  Player,
  Position,
  ScoutRegion,
  StaffDelegationMode,
} from '../types/game';
import {
  formatCurrency,
  formatWage,
  getScoutedOverallRange,
  getScoutedPotentialRange,
} from '../utils/format';
import {
  MAX_SCOUT_ASSIGNMENTS,
  SCOUT_REGIONS,
  buildClubMap,
  countUnscoutedPlayersByRegion,
  getIntelTier,
  getNationalityScoutingRegion,
  getPlayerScoutingRegion,
  getRecommendedScoutForPlayer,
  isPlayerLoanAvailable,
  isPlayerOverflowForScout,
  playerMatchesScoutRegion,
} from '../utils/scouting';
import { SquadSortBar, comparePositions, type SortDir } from './shared/SquadSortBar';

type ScoutingSubTab = 'database' | 'scouts' | 'focus' | 'shortlist';
type ContractFilter = 'ALL' | 'free' | 'expiring' | 'listed' | 'loan';
type IntelFilter = 'ALL' | 'unscouted' | 'in_progress' | 'high';

interface ScoutingViewProps {
  state: GameState;
  onOpenPlayer: (playerId: string) => void;
  onToggleShortlist: (playerId: string) => void;
  onAssignScout: (scoutId: string, playerId: string) => void;
  onUnassignScout: (scoutId: string, playerId: string) => void;
  onSetDelegationMode: (mode: StaffDelegationMode) => void;
  onSetAutoFocus: (focus: AutoScoutingFocus) => void;
  onUpdateScoutRegion?: (scoutId: string, region: ScoutRegion) => void;
  onClearScoutAssignments?: (scoutId: string) => void;
  onFireScout?: (scoutId: string) => void;
  onHireScout?: (scoutId: string) => void;
  onRefreshStaffMarket?: () => void;
  onOpenNegotiation?: (playerId: string) => void;
  onNavigate?: (tab: ActiveTab) => void;
}

const SCOUT_PRESETS: Array<{
  id: AutoScoutingFocus;
  label: string;
  tag: string;
  desc: string;
  priority: string;
}> = [
  {
    id: 'balanced',
    label: 'Balanced Network',
    tag: 'All-Round',
    desc: 'Blend of high-ability first-team targets and emerging youngsters across each scout region.',
    priority: 'OVR + Potential blend',
  },
  {
    id: 'wonderkids',
    label: 'Wonderkids (U22)',
    tag: 'Future Stars',
    desc: 'Hunt high-potential young talent aged 22 or under before their market values escalate.',
    priority: 'Age ≤ 22 · Peak Potential',
  },
  {
    id: 'upgrades',
    label: 'Immediate Upgrades',
    tag: 'Win Now',
    desc: 'Prioritize the highest-rated proven players ready to improve your starting XI immediately.',
    priority: 'Highest Overall',
  },
  {
    id: 'bargains',
    label: 'Free Agents & Bargains',
    tag: 'Smart Value',
    desc: 'Focus on unattached free agents and undervalued players offering strong output per euro.',
    priority: 'Free Agents · Lowest Value',
  },
];

const MAX_VALUE_OPTIONS = [
  { value: 0, label: 'Any Value' },
  { value: 5, label: '≤ €5M' },
  { value: 15, label: '≤ €15M' },
  { value: 30, label: '≤ €30M' },
  { value: 60, label: '≤ €60M' },
  { value: 100, label: '≤ €100M' },
];

export function ScoutingView({
  state,
  onOpenPlayer,
  onToggleShortlist,
  onAssignScout,
  onUnassignScout,
  onSetDelegationMode,
  onSetAutoFocus,
  onUpdateScoutRegion,
  onClearScoutAssignments,
  onFireScout,
  onHireScout,
  onRefreshStaffMarket,
  onOpenNegotiation,
  onNavigate,
}: ScoutingViewProps) {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];

  const [subTab, setSubTab] = useState<ScoutingSubTab>('database');
  const [query, setQuery] = useState('');
  const [posFilter, setPosFilter] = useState<string>('ALL');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [contractFilter, setContractFilter] = useState<ContractFilter>('ALL');
  const [intelFilter, setIntelFilter] = useState<IntelFilter>('ALL');
  const [maxValue, setMaxValue] = useState<number>(0);
  const [withinBudget, setWithinBudget] = useState<boolean>(false);
  const [maxAge, setMaxAge] = useState<number>(34);
  const [realisticOnly, setRealisticOnly] = useState<boolean>((userClub?.reputation ?? 70) < 78);
  const [sortBy, setSortBy] = useState<'intel' | 'ovr' | 'pot' | 'age' | 'value' | 'pos' | 'name'>('intel');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [pickedScoutId, setPickedScoutId] = useState<Record<string, string>>({});
  const [displayLimit, setDisplayLimit] = useState<number>(40);
  const [marketRegionFilter, setMarketRegionFilter] = useState<'ALL' | ScoutRegion>('ALL');

  const scoutingMode: StaffDelegationMode = state.delegation?.scoutingMode ?? 'assisted';
  const scoutingFocus: AutoScoutingFocus = state.delegation?.scoutingFocus ?? 'balanced';
  const activePreset = SCOUT_PRESETS.find((p) => p.id === scoutingFocus) ?? SCOUT_PRESETS[0];

  const clubMap = useMemo(() => buildClubMap(state.clubs), [state.clubs]);

  const scoutByPlayerId = useMemo(() => {
    const map = new Map<string, (typeof state.scouts)[number]>();
    for (const sc of state.scouts) {
      for (const pid of sc.assignedPlayerIds) {
        map.set(pid, sc);
      }
    }
    return map;
  }, [state.scouts]);

  const avgScoutRating = state.scouts.length
    ? Math.round(state.scouts.reduce((s, sc) => s + sc.judgingAbility, 0) / state.scouts.length)
    : 65;

  const totalSlots = state.scouts.length * MAX_SCOUT_ASSIGNMENTS;
  const usedSlots = state.scouts.reduce((sum, sc) => sum + sc.assignedPlayerIds.length, 0);
  const activeScoutsCount = state.scouts.filter((sc) => sc.assignedPlayerIds.length > 0).length;

  const isTargetRealistic = (p: Player) => {
    const clubRep = userClub?.reputation ?? 70;
    const clubStr = userClub?.strength ?? 70;
    if (p.clubId === null) return p.overall <= clubStr + 8;
    const maxOvr = clubRep >= 86 ? 99 : clubStr + (clubRep >= 75 ? 9 : 6);
    return p.overall <= maxOvr && p.marketValue <= Math.max(8, state.transferBudget * 1.65);
  };

  const allExternalPlayers = useMemo(
    () => state.players.filter((p) => p.clubId !== state.userClubId),
    [state.players, state.userClubId],
  );

  const shortlistedPlayers = useMemo(
    () =>
      allExternalPlayers
        .filter((p) => p.shortlisted)
        .sort((a, b) => b.overall - a.overall || b.potential - a.potential),
    [allExternalPlayers],
  );

  const unscoutedCountsByRegion = useMemo(
    () => countUnscoutedPlayersByRegion(state.players, state.userClubId, clubMap),
    [state.players, state.userClubId, clubMap],
  );

  const regionCoverageStats = useMemo(() => {
    const counts = new Map<ScoutRegion, number>();
    for (const r of SCOUT_REGIONS) counts.set(r, 0);
    for (const p of allExternalPlayers) {
      for (const r of SCOUT_REGIONS) {
        if (playerMatchesScoutRegion(p, r, clubMap)) {
          counts.set(r, (counts.get(r) ?? 0) + 1);
        }
      }
    }
    return SCOUT_REGIONS.map((region) => {
      const scoutsInRegion = state.scouts.filter((s) => s.region === region);
      const openSlots = scoutsInRegion.reduce(
        (sum, s) => sum + Math.max(0, MAX_SCOUT_ASSIGNMENTS - s.assignedPlayerIds.length),
        0,
      );
      return {
        region,
        scoutCount: scoutsInRegion.length,
        openSlots,
        playerCount: counts.get(region) ?? 0,
        unscoutedCount: unscoutedCountsByRegion[region] ?? 0,
      };
    });
  }, [allExternalPlayers, clubMap, state.scouts, unscoutedCountsByRegion]);

  const worldPlayers = useMemo(() => {
    const mult = sortDir === 'asc' ? 1 : -1;
    const q = query.trim().toLowerCase();

    return allExternalPlayers
      .filter((p) => (realisticOnly ? isTargetRealistic(p) : true))
      .filter((p) => (posFilter === 'ALL' ? true : p.position === posFilter))
      .filter((p) => {
        if (regionFilter === 'ALL') return true;
        return playerMatchesScoutRegion(p, regionFilter as ScoutRegion, clubMap);
      })
      .filter((p) => p.age <= maxAge)
      .filter((p) => {
        if (contractFilter === 'free') return p.clubId === null;
        if (contractFilter === 'expiring') return p.clubId !== null && p.contractYears <= 1;
        if (contractFilter === 'listed') return p.transferListed;
        if (contractFilter === 'loan') return isPlayerLoanAvailable(p, p.clubId ? clubMap.get(p.clubId) : undefined);
        return true;
      })
      .filter((p) => {
        if (intelFilter === 'unscouted') return p.scoutProgress < 35 && !scoutByPlayerId.has(p.id);
        if (intelFilter === 'in_progress') return scoutByPlayerId.has(p.id) || (p.scoutProgress >= 35 && p.scoutProgress < 80);
        if (intelFilter === 'high') return p.scoutProgress >= 80;
        return true;
      })
      .filter((p) => {
        if (maxValue > 0 && p.marketValue > maxValue) return false;
        if (withinBudget && p.clubId !== null && p.marketValue > state.transferBudget) return false;
        return true;
      })
      .filter((p) => {
        if (!q) return true;
        const clubName = p.clubId ? clubMap.get(p.clubId)?.name.toLowerCase() ?? '' : 'free agent';
        const region = getPlayerScoutingRegion(p, clubMap).toLowerCase();
        const natRegion = (getNationalityScoutingRegion(p.nationality) ?? '').toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.nationality.toLowerCase().includes(q) ||
          clubName.includes(q) ||
          region.includes(q) ||
          natRegion.includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name) * mult;
        if (sortBy === 'pos') return comparePositions(a.position, b.position) * mult;
        if (sortBy === 'age') return (a.age - b.age) * mult;
        if (sortBy === 'ovr') return (a.overall - b.overall) * mult;
        if (sortBy === 'pot') return (a.potential - b.potential) * mult;
        if (sortBy === 'value') return (a.marketValue - b.marketValue) * mult;
        return (a.scoutProgress - b.scoutProgress || a.overall - b.overall) * mult;
      });
  }, [
    allExternalPlayers,
    clubMap,
    scoutByPlayerId,
    state.transferBudget,
    realisticOnly,
    posFilter,
    regionFilter,
    maxAge,
    contractFilter,
    intelFilter,
    maxValue,
    withinBudget,
    query,
    sortBy,
    sortDir,
    userClub,
  ]);

  const hasActiveFilters =
    query.trim() !== '' ||
    posFilter !== 'ALL' ||
    regionFilter !== 'ALL' ||
    contractFilter !== 'ALL' ||
    intelFilter !== 'ALL' ||
    maxValue > 0 ||
    withinBudget ||
    maxAge < 34;

  const resetFilters = () => {
    setQuery('');
    setPosFilter('ALL');
    setRegionFilter('ALL');
    setContractFilter('ALL');
    setIntelFilter('ALL');
    setMaxValue(0);
    setWithinBudget(false);
    setMaxAge(34);
    setDisplayLimit(40);
  };

  const filteredScoutMarket = useMemo(() => {
    const market = state.scoutMarket ?? [];
    if (marketRegionFilter === 'ALL') return market;
    return market.filter((sm) => sm.region === marketRegionFilter);
  }, [state.scoutMarket, marketRegionFilter]);

  const renderIntelCell = (progress: number) => {
    const tier = getIntelTier(progress);
    return (
      <div className="flex flex-col items-end gap-1 min-w-[92px]">
        <div className="flex items-center gap-1.5">
          <span className={`rounded border px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide ${tier.badgeClass}`}>
            {tier.label}
          </span>
          <span className={`font-mono text-[11px] font-semibold tabular-nums ${tier.textClass}`}>
            {progress}%
          </span>
        </div>
        <div className="h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
          <div className={`h-full rounded-full transition-all ${tier.barClass}`} style={{ width: `${progress}%` }} />
        </div>
      </div>
    );
  };

  const renderScoutAction = (p: Player, scoutingRegion: ScoutRegion) => {
    const assigned = scoutByPlayerId.get(p.id);
    if (assigned) {
      return (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenPlayer(p.id);
            }}
            className="flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/12 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap shrink-0"
            title={`Tracked by ${assigned.name} (${assigned.region})`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>{assigned.name.split(' ')[0]} · {p.scoutProgress}%</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUnassignScout(assigned.id, p.id);
            }}
            className="rounded border border-zinc-700 bg-[#0b0f14] p-1 text-zinc-400 hover:border-rose-500/50 hover:text-rose-300 shrink-0"
            title={`Cancel ${assigned.name}'s assignment`}
            aria-label="Cancel scout assignment"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      );
    }

    if (p.scoutProgress >= 90) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenPlayer(p.id);
          }}
          className="rounded border border-zinc-700 bg-[#0e141b] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300 whitespace-nowrap shrink-0"
        >
          View
        </button>
      );
    }

    const recommended = getRecommendedScoutForPlayer(state.scouts, scoutingRegion);
    if (!recommended) {
      return (
        <button
          disabled
          title="Hire a scout to assign reports"
          className="flex items-center gap-1 rounded border border-zinc-800 bg-[#0e141b] px-2 py-1 text-[11px] font-medium text-zinc-600 cursor-not-allowed whitespace-nowrap shrink-0"
        >
          <Eye className="h-3 w-3" />
          No Scout
        </button>
      );
    }

    const selectedScoutId = pickedScoutId[p.id] ?? recommended.id;
    const selectedScout = state.scouts.find((s) => s.id === selectedScoutId) ?? recommended;
    const isFull = selectedScout.assignedPlayerIds.length >= MAX_SCOUT_ASSIGNMENTS;

    return (
      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <select
          value={selectedScout.id}
          onChange={(e) => setPickedScoutId((m) => ({ ...m, [p.id]: e.target.value }))}
          className="max-w-[116px] rounded border border-zinc-700 bg-[#0b0f14] px-1.5 py-1 text-[10px] text-zinc-300 focus:border-emerald-500 focus:outline-none"
          title="Select scout (regional open-slot match defaulted)"
        >
          {state.scouts.map((sc) => {
            const match = sc.region === scoutingRegion;
            return (
              <option key={sc.id} value={sc.id}>
                {match ? '★ ' : ''}
                {sc.name.split(' ')[0]} ({sc.assignedPlayerIds.length}/{MAX_SCOUT_ASSIGNMENTS})
              </option>
            );
          })}
        </select>
        <button
          type="button"
          onClick={() => onAssignScout(selectedScout.id, p.id)}
          className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
            isFull
              ? 'border-zinc-700 bg-[#0e141b] text-zinc-500 hover:border-amber-500/40 hover:text-amber-300'
              : 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
          }`}
        >
          <Eye className="h-3 w-3" />
          Scout
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Pinned Header + Sub-tabs */}
      <div className="sticky top-0 z-10 -mx-3 border-b border-zinc-800/80 bg-[#0b0f14]/95 px-3 pb-3 pt-1 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-7 lg:px-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] text-zinc-400">
              Global Network · Club-Region Assignments · Budget{' '}
              <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                {formatCurrency(state.transferBudget)}
              </span>
            </div>
            <h1 className="mt-0.5 font-display text-2xl font-bold tracking-wide text-zinc-100 sm:text-3xl">
              Player Scouting
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-800 bg-[#111720] p-1">
            {[
              { id: 'database', label: 'Scouting Database', icon: Compass },
              {
                id: 'scouts',
                label: `Scouts & Assignments (${activeScoutsCount}/${state.scouts.length})`,
                icon: UsersRound,
              },
              { id: 'focus', label: 'Recruitment Focus', icon: Target },
              { id: 'shortlist', label: `Shortlist (${shortlistedPlayers.length})`, icon: Bookmark },
            ].map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id as ScoutingSubTab)}
                  className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================= SUB-TAB 1: SCOUTING DATABASE ================= */}
      {subTab === 'database' && (
        <div className="space-y-3">
          {/* Compact Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-zinc-800 bg-[#111720] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5 font-mono tabular-nums text-zinc-400">
                <span>Network Quality</span>
                <strong
                  className={
                    avgScoutRating >= 82
                      ? 'text-emerald-400'
                      : avgScoutRating >= 68
                        ? 'text-sky-400'
                        : 'text-amber-400'
                  }
                >
                  {avgScoutRating}/99
                </strong>
              </div>
              <span className="hidden h-3.5 w-px bg-zinc-800 sm:inline-block" aria-hidden="true" />
              <div className="flex items-center gap-1.5 font-mono tabular-nums text-zinc-400">
                <span>Active</span>
                <strong className="text-zinc-100">
                  {activeScoutsCount}/{state.scouts.length}
                </strong>
                <span className="text-[11px] text-zinc-500">({usedSlots}/{totalSlots} slots)</span>
              </div>
              <span className="hidden h-3.5 w-px bg-zinc-800 sm:inline-block" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setSubTab('focus')}
                className="flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                title="Change recruitment focus preset"
              >
                <Target className="h-3 w-3" />
                {activePreset.label}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-md border border-zinc-700 bg-[#0b0f14] p-0.5">
                <button
                  type="button"
                  onClick={() => onSetDelegationMode('assisted')}
                  className={`flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    scoutingMode === 'assisted' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  <UserCheck className="h-3 w-3" />
                  Chief Scout Auto
                </button>
                <button
                  type="button"
                  onClick={() => onSetDelegationMode('manual')}
                  className={`flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    scoutingMode === 'manual' ? 'bg-sky-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Full Manual
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('scouts')}
                className="flex items-center gap-1 rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300 whitespace-nowrap"
              >
                <UsersRound className="h-3 w-3" />
                Manage Scouts
              </button>
            </div>
          </div>

          {/* Upgraded Compact Filter Bar */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[190px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search player, club, or nationality..."
                  className="w-full rounded-md border border-zinc-700 bg-[#0b0f14] py-1.5 pl-8 pr-3 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <select
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value)}
                className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="ALL">All Positions</option>
                {(['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'] as Position[]).map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                title="European regions match clubs; Africa & South America match free agents + players of those nationalities anywhere"
              >
                <option value="ALL">All Regions</option>
                {SCOUT_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r} ({unscoutedCountsByRegion[r].toLocaleString()})
                  </option>
                ))}
              </select>
              <select
                value={contractFilter}
                onChange={(e) => setContractFilter(e.target.value as ContractFilter)}
                className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="ALL">Any Contract</option>
                <option value="free">Free Agent</option>
                <option value="expiring">Expiring (≤12m)</option>
                <option value="listed">Transfer Listed</option>
                <option value="loan">Loan Listed / Available</option>
              </select>
              <select
                value={intelFilter}
                onChange={(e) => setIntelFilter(e.target.value as IntelFilter)}
                className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="ALL">All Intel</option>
                <option value="unscouted">Unscouted</option>
                <option value="in_progress">In Progress</option>
                <option value="high">High Intel (80%+)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={maxValue}
                  onChange={(e) => setMaxValue(Number(e.target.value))}
                  className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1 text-[11px] text-zinc-100 focus:border-emerald-500 focus:outline-none"
                >
                  {MAX_VALUE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      Max Value: {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setWithinBudget((v) => !v)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    withinBudget
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-700 bg-[#0b0f14] text-zinc-300 hover:border-zinc-500'
                  }`}
                  title={`Filter to free agents or players valued within your ${formatCurrency(state.transferBudget)} transfer budget`}
                >
                  Within Budget ({formatCurrency(state.transferBudget)})
                </button>
                <button
                  type="button"
                  onClick={() => setRealisticOnly((v) => !v)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    realisticOnly
                      ? 'border-sky-500/50 bg-sky-500/12 text-sky-300'
                      : 'border-zinc-700 bg-[#0b0f14] text-zinc-300 hover:border-zinc-500'
                  }`}
                  title="Limit targets to reputation & budget levels realistic for your club"
                >
                  Realistic: {realisticOnly ? 'ON' : 'OFF'}
                </button>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <span>Age ≤ {maxAge}</span>
                  <input
                    type="range"
                    min={18}
                    max={34}
                    value={maxAge}
                    onChange={(e) => setMaxAge(parseInt(e.target.value, 10))}
                    className="w-20 accent-emerald-500"
                  />
                </label>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-500/10"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                  {worldPlayers.length} found
                </span>
                <SquadSortBar
                  value={sortBy}
                  dir={sortDir}
                  onChangeValue={(v) => setSortBy(v as typeof sortBy)}
                  onToggleDir={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  options={[
                    { value: 'intel', label: 'Intel %' },
                    { value: 'ovr', label: 'OVR' },
                    { value: 'pot', label: 'Potential' },
                    { value: 'age', label: 'Age' },
                    { value: 'value', label: 'Value' },
                    { value: 'pos', label: 'Position' },
                    { value: 'name', label: 'Name' },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Scoutable Players Table */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
                    <th className="px-3.5 py-2.5 text-left font-medium">Player · Club Region</th>
                    <th className="px-2 py-2.5 text-left font-medium">Pos</th>
                    <th className="px-2 py-2.5 text-right font-medium">Age</th>
                    <th className="px-2 py-2.5 text-right font-medium">OVR</th>
                    <th className="px-2 py-2.5 text-right font-medium">Potential</th>
                    <th className="px-2 py-2.5 text-right font-medium">Est. Value</th>
                    <th className="px-2 py-2.5 text-right font-medium">Intel</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {worldPlayers.slice(0, displayLimit).map((p) => {
                    const club = p.clubId ? clubMap.get(p.clubId) : undefined;
                    const scoutingRegion = getPlayerScoutingRegion(p, clubMap);
                    const isFree = p.clubId === null;
                    const isExpiring = !isFree && p.contractYears <= 1;
                    const isLoanable = isPlayerLoanAvailable(p, club);

                    return (
                      <tr
                        key={p.id}
                        onClick={() => onOpenPlayer(p.id)}
                        className="h-12 cursor-pointer border-b border-zinc-800/45 last:border-0 hover:bg-zinc-800/35 transition-colors"
                      >
                        <td className="px-3.5 py-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-zinc-100">{p.name}</span>
                            {p.transferListed && (
                              <span className="rounded border border-emerald-500/35 bg-emerald-500/12 px-1 py-px text-[9px] font-semibold uppercase text-emerald-300">
                                Listed
                              </span>
                            )}
                            {isFree && (
                              <span className="rounded border border-sky-500/35 bg-sky-500/12 px-1 py-px text-[9px] font-semibold uppercase text-sky-300">
                                Free
                              </span>
                            )}
                            {isExpiring && (
                              <span className="rounded border border-amber-500/35 bg-amber-500/12 px-1 py-px text-[9px] font-semibold uppercase text-amber-300">
                                ≤1y
                              </span>
                            )}
                            {isLoanable && !p.transferListed && (
                              <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1 py-px text-[9px] font-medium text-zinc-300">
                                Loan
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            <span>{club ? club.name : 'Free Agent'}</span>
                            <span className="text-zinc-600"> · </span>
                            <span className="text-zinc-300">{scoutingRegion}</span>
                            <span className="text-zinc-600"> · </span>
                            <span className="text-zinc-500">{p.nationality}</span>
                          </div>
                        </td>
                        <td className="px-2">
                          <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-200">
                            {p.position}
                          </span>
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{p.age}</td>
                        <td className="px-2 text-right font-mono font-semibold tabular-nums text-zinc-100">
                          {getScoutedOverallRange(p, false)}
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums text-sky-400">
                          {getScoutedPotentialRange(p, false)}
                        </td>
                        <td className="px-2 text-right">
                          <div className="font-mono tabular-nums text-zinc-200">
                            {isFree ? 'Free' : formatCurrency(p.marketValue)}
                          </div>
                          <div className="text-[10px] text-zinc-500 font-mono tabular-nums">
                            {isFree ? formatWage(p.wage) : `${p.contractYears}y left`}
                          </div>
                        </td>
                        <td className="px-2">{renderIntelCell(p.scoutProgress)}</td>
                        <td className="px-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleShortlist(p.id);
                              }}
                              className={`rounded p-1.5 hover:bg-zinc-800 ${p.shortlisted ? 'text-amber-400' : 'text-zinc-500'}`}
                              title={p.shortlisted ? 'Remove from shortlist' : 'Add to shortlist'}
                            >
                              <Star className={`h-3.5 w-3.5 ${p.shortlisted ? 'fill-amber-400' : ''}`} />
                            </button>
                            {renderScoutAction(p, scoutingRegion)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {worldPlayers.length === 0 && (
                <div className="py-12 text-center space-y-2">
                  <div className="text-xs text-zinc-400">No players match your current scouting filters.</div>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-1.5 text-xs text-emerald-300 hover:border-emerald-500/50"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              )}

              {worldPlayers.length > displayLimit && (
                <div className="flex items-center justify-between border-t border-zinc-800 bg-[#0d131a] px-4 py-2.5 text-xs text-zinc-400">
                  <span>
                    Showing <strong className="text-zinc-200">{displayLimit}</strong> of{' '}
                    <strong className="text-zinc-200">{worldPlayers.length}</strong> players
                  </span>
                  <button
                    type="button"
                    onClick={() => setDisplayLimit((n) => n + 40)}
                    className="rounded border border-zinc-700 bg-[#111720] px-3 py-1 text-xs font-medium text-emerald-300 hover:border-emerald-500/50"
                  >
                    Show 40 More
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: SCOUTS & ASSIGNMENTS ================= */}
      {subTab === 'scouts' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Active Scouting Roster ({state.scouts.length}/10 max)
              </h2>
              <p className="text-[11px] text-zinc-400">
                {usedSlots}/{totalSlots} assignment slots filled · Network Quality{' '}
                <span className="font-mono text-emerald-400">{avgScoutRating}/99</span>
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('staff')}
                className="flex items-center gap-1 rounded-md border border-zinc-700 bg-[#111720] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300"
              >
                Open Full Staff Hub
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
            {state.scouts.map((sc) => {
              const slotCount = sc.assignedPlayerIds.length;
              return (
                <div key={sc.id} className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-100 truncate">{sc.name}</div>
                      <div className="text-[10px] text-zinc-500">
                        {sc.nationality ? `${sc.nationality} · ` : ''}
                        €{sc.wage ?? 6}k/wk · {sc.completedReports} reports
                      </div>
                      {onUpdateScoutRegion ? (
                        <select
                          value={sc.region}
                          onChange={(e) => onUpdateScoutRegion(sc.id, e.target.value as ScoutRegion)}
                          className="mt-1.5 rounded border border-zinc-700 bg-[#0b0f14] px-2 py-0.5 text-[10px] text-emerald-300 focus:border-emerald-500 focus:outline-none"
                          title="Count shows remaining unscouted players matching this region"
                        >
                          {SCOUT_REGIONS.map((r) => (
                            <option key={r} value={r}>
                              {r} ({unscoutedCountsByRegion[r].toLocaleString()})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="mt-1 text-[11px] text-emerald-400">{sc.region}</div>
                      )}
                    </div>
                    <div className="text-right font-mono text-[11px] tabular-nums shrink-0 space-y-0.5">
                      <div className="rounded border border-zinc-700 bg-[#0b0f14] px-1.5 py-0.5 text-sky-300">
                        JA {sc.judgingAbility}
                      </div>
                      <div className="rounded border border-zinc-700 bg-[#0b0f14] px-1.5 py-0.5 text-emerald-300">
                        JP {sc.judgingPotential}
                      </div>
                    </div>
                  </div>

                  {/* Slot capacity bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>
                        Slots <strong className="font-mono text-zinc-200">{slotCount}/{MAX_SCOUT_ASSIGNMENTS}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        {slotCount > 0 && onClearScoutAssignments && (
                          <button
                            type="button"
                            onClick={() => onClearScoutAssignments(sc.id)}
                            className="text-[10px] text-amber-400 hover:text-amber-300"
                          >
                            Clear
                          </button>
                        )}
                        {onFireScout && (
                          <button
                            type="button"
                            onClick={() => onFireScout(sc.id)}
                            className="text-[10px] text-rose-400 hover:text-rose-300"
                          >
                            Dismiss
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className={`h-1.5 rounded-full ${i < slotCount ? 'bg-emerald-500' : 'bg-zinc-800'}`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Assigned Players */}
                  <div className="space-y-2 border-t border-zinc-800/80 pt-2.5">
                    {slotCount === 0 ? (
                      <div className="py-1 text-[11px] text-zinc-500">
                        {scoutingMode === 'assisted'
                          ? 'Idle — Chief Scout will assign next matchweek.'
                          : 'Idle — assign players from the Scouting Database.'}
                      </div>
                    ) : (
                      sc.assignedPlayerIds.map((pid) => {
                        const target = state.players.find((p) => p.id === pid);
                        if (!target) return null;
                        const tier = getIntelTier(target.scoutProgress);
                        const club = target.clubId ? clubMap.get(target.clubId) : undefined;
                        const isOverflow = isPlayerOverflowForScout(target, sc.region, clubMap);
                        return (
                          <div key={pid} className="rounded-md border border-zinc-800/80 bg-[#0b0f14] px-2.5 py-2 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => onOpenPlayer(pid)}
                                className="truncate font-medium text-zinc-100 hover:text-emerald-400 text-left"
                              >
                                {target.name}
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {isOverflow && (
                                  <span
                                    className="rounded border border-amber-500/35 bg-amber-500/10 px-1 py-px text-[9px] font-semibold uppercase tracking-wide text-amber-300"
                                    title="Assigned outside scout's primary region to prevent idle capacity"
                                  >
                                    Overflow
                                  </span>
                                )}
                                <span className={`font-mono text-[10px] font-semibold tabular-nums ${tier.textClass}`}>
                                  {target.scoutProgress}%
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUnassignScout(sc.id, pid)}
                                  className="text-zinc-500 hover:text-rose-400"
                                  aria-label="Cancel assignment"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <div className="text-[10px] text-zinc-500 truncate">
                              {club ? club.name : 'Free Agent'} · {getPlayerScoutingRegion(target, clubMap)}
                              {isOverflow ? ' · Cross-region' : ''}
                            </div>
                            <div className="h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
                              <div className={`h-full rounded-full ${tier.barClass}`} style={{ width: `${target.scoutProgress}%` }} />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Manage / Hire Scouts Panel */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
                  <Plus className="h-4 w-4 text-emerald-400" />
                  Hire Scouts ({state.scouts.length}/10 capacity)
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Cash Balance: <span className="font-mono text-zinc-200">€{state.cashBalance.toFixed(2)}M</span>
                  {state.scouts.length >= 10 && ' · Dismiss a scout before hiring another.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={marketRegionFilter}
                  onChange={(e) => setMarketRegionFilter(e.target.value as 'ALL' | ScoutRegion)}
                  className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-100"
                >
                  <option value="ALL">All Regions</option>
                  {SCOUT_REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r} ({unscoutedCountsByRegion[r].toLocaleString()})
                    </option>
                  ))}
                </select>
                {onRefreshStaffMarket && (
                  <button
                    type="button"
                    onClick={onRefreshStaffMarket}
                    className="flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh Market
                  </button>
                )}
              </div>
            </div>

            {filteredScoutMarket.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {filteredScoutMarket.map((sm) => (
                  <div
                    key={sm.id}
                    className="flex flex-col justify-between gap-2.5 rounded-md border border-zinc-800 bg-[#0b0f14] p-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-zinc-100">{sm.name}</div>
                          <div className="truncate text-[11px] text-emerald-400">{sm.region}</div>
                        </div>
                        <div className="text-right font-mono text-[10px] tabular-nums shrink-0">
                          <div className="text-sky-300">JA {sm.judgingAbility}</div>
                          <div className="text-emerald-300">JP {sm.judgingPotential}</div>
                        </div>
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {sm.nationality} · {sm.age}y
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-zinc-800/80 pt-2 text-[10px]">
                      <span className="font-mono text-zinc-400 tabular-nums">
                        €{(sm.signingFee ?? 0.25).toFixed(2)}M · €{sm.wage ?? 6}k/w
                      </span>
                      {onHireScout ? (
                        <button
                          type="button"
                          onClick={() => onHireScout(sm.id)}
                          disabled={state.scouts.length >= 10}
                          className="rounded border border-sky-500/45 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          Hire
                        </button>
                      ) : (
                        onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate('staff')}
                            className="rounded border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-800"
                          >
                            Staff Hub
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-zinc-500">
                No scout candidates available in this region. Refresh the market for new options.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 3: RECRUITMENT FOCUS ================= */}
      {subTab === 'focus' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-[#111720] px-5 py-4">
            <div title={scoutingMode === 'assisted' ? 'Chief Scout automatically fills idle scout slots every week using your active recruitment preset and club-region mapping.' : 'Full manual control: hand-pick every target player each regional scout tracks.'}>
              <div className="text-sm font-semibold text-zinc-100">Scouting Mode</div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className={`rounded border px-2 py-0.5 font-medium ${scoutingMode === 'assisted' ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300' : 'border-sky-500/40 bg-sky-500/12 text-sky-300'}`}>
                  {scoutingMode === 'assisted' ? 'Auto-assign weekly' : 'Manual slot picks'}
                </span>
                <span className="rounded border border-zinc-700/80 bg-[#0b0f14] px-2 py-0.5 text-zinc-400">
                  Club-region routing
                </span>
              </div>
            </div>
            <div className="flex items-center rounded-lg border border-zinc-700 bg-[#0b0f14] p-1">
              <button
                type="button"
                onClick={() => onSetDelegationMode('assisted')}
                className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  scoutingMode === 'assisted' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Chief Scout Auto
              </button>
              <button
                type="button"
                onClick={() => onSetDelegationMode('manual')}
                className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  scoutingMode === 'manual' ? 'bg-sky-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Full Manual
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {SCOUT_PRESETS.map((preset) => {
              const active = scoutingFocus === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSetAutoFocus(preset.id)}
                  className={`flex flex-col justify-between rounded-lg border p-4 text-left transition-colors ${
                    active
                      ? 'border-emerald-500 bg-emerald-500/12'
                      : 'border-zinc-800 bg-[#111720] hover:border-zinc-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        {preset.tag}
                      </span>
                      {active && (
                        <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-sm font-semibold text-zinc-100">{preset.label}</div>
                    <p className="mt-1 text-[11px] text-zinc-400 line-clamp-1" title={preset.desc}>{preset.desc}</p>
                  </div>
                  <div className="mt-2.5 border-t border-zinc-800/80 pt-2 text-[10px] font-mono text-emerald-300">
                    {preset.priority}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Regional Coverage Overview */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Globe2 className="h-4 w-4 text-emerald-400" />
                Regional Network Coverage (by Club Region)
              </div>
              <button
                type="button"
                onClick={() => setSubTab('scouts')}
                className="text-[11px] font-medium text-emerald-300 hover:underline"
              >
                Reassign Scouts
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {regionCoverageStats.map((stat) => (
                <button
                  key={stat.region}
                  type="button"
                  onClick={() => {
                    setRegionFilter(stat.region);
                    setSubTab('database');
                  }}
                  className="rounded-md border border-zinc-800 bg-[#0b0f14] p-3 text-left hover:border-emerald-500/50 transition-colors"
                >
                  <div className="text-xs font-semibold text-zinc-100">{stat.region}</div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400 font-mono tabular-nums">
                    <span>{stat.scoutCount} scouts</span>
                    <span className={stat.openSlots > 0 ? 'text-emerald-400' : 'text-zinc-500'}>
                      {stat.openSlots} open
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] text-zinc-500 font-mono tabular-nums">
                    {stat.unscoutedCount.toLocaleString()} unscouted / {stat.playerCount.toLocaleString()} total
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 4: SHORTLIST ================= */}
      {subTab === 'shortlist' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[11px] text-zinc-400">Shortlisted</div>
              <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-amber-300">
                {shortlistedPlayers.length}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[11px] text-zinc-400">High Intel (80%+)</div>
              <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-emerald-400">
                {shortlistedPlayers.filter((p) => p.scoutProgress >= 80).length}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[11px] text-zinc-400">Free / Expiring (≤1y)</div>
              <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-sky-400">
                {shortlistedPlayers.filter((p) => p.clubId === null || p.contractYears <= 1).length}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
              <div className="text-[11px] text-zinc-400">Within Budget</div>
              <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-zinc-100">
                {shortlistedPlayers.filter((p) => p.clubId === null || p.marketValue <= state.transferBudget).length}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            {shortlistedPlayers.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2.5">
                <Star className="mx-auto h-6 w-6 text-zinc-600" />
                <div className="text-sm font-medium text-zinc-300">Your shortlist is empty</div>
                <p className="text-xs text-zinc-500">
                  Star players in the Scouting Database to compare metrics and launch offers directly here.
                </p>
                <button
                  type="button"
                  onClick={() => setSubTab('database')}
                  className="mt-1 rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  Browse Scouting Database
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 bg-[#0d131a] text-[11px] text-zinc-500">
                      <th className="px-3.5 py-2.5 text-left font-medium">Player · Club Region</th>
                      <th className="px-2 py-2.5 text-left font-medium">Pos</th>
                      <th className="px-2 py-2.5 text-right font-medium">Age</th>
                      <th className="px-2 py-2.5 text-right font-medium">OVR</th>
                      <th className="px-2 py-2.5 text-right font-medium">Potential</th>
                      <th className="px-2 py-2.5 text-right font-medium">Est. Value</th>
                      <th className="px-2 py-2.5 text-right font-medium">Wage</th>
                      <th className="px-2 py-2.5 text-right font-medium">Contract</th>
                      <th className="px-2 py-2.5 text-right font-medium">Intel</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shortlistedPlayers.map((p) => {
                      const club = p.clubId ? clubMap.get(p.clubId) : undefined;
                      const scoutingRegion = getPlayerScoutingRegion(p, clubMap);
                      const isFree = p.clubId === null;
                      const canNegotiate = isFree || state.transferWindowOpen;
                      const affordable = isFree || p.marketValue <= state.transferBudget;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => onOpenPlayer(p.id)}
                          className="h-12 cursor-pointer border-b border-zinc-800/45 last:border-0 hover:bg-zinc-800/35"
                        >
                          <td className="px-3.5 py-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-zinc-100">{p.name}</span>
                              {!affordable && (
                                <span className="rounded border border-rose-500/35 bg-rose-500/10 px-1 py-px text-[9px] font-semibold text-rose-300">
                                  Over Budget
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              {club ? club.name : 'Free Agent'} · {scoutingRegion} ·{' '}
                              <span className="text-zinc-500">{p.nationality}</span>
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
                          <td className="px-2 text-right font-mono tabular-nums text-sky-400">
                            {getScoutedPotentialRange(p, false)}
                          </td>
                          <td className="px-2 text-right font-mono tabular-nums text-zinc-200">
                            {isFree ? 'Free' : formatCurrency(p.marketValue)}
                          </td>
                          <td className="px-2 text-right font-mono tabular-nums text-zinc-400">
                            {formatWage(p.wage)}
                          </td>
                          <td className="px-2 text-right font-mono tabular-nums">
                            {isFree ? (
                              <span className="text-emerald-400">Unattached</span>
                            ) : (
                              <span className={p.contractYears <= 1 ? 'text-amber-300' : 'text-zinc-300'}>
                                {p.contractYears}y left
                              </span>
                            )}
                          </td>
                          <td className="px-2">{renderIntelCell(p.scoutProgress)}</td>
                          <td className="px-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                              {onOpenNegotiation && (
                                <button
                                  type="button"
                                  disabled={!canNegotiate}
                                  onClick={() => onOpenNegotiation(p.id)}
                                  title={
                                    canNegotiate
                                      ? isFree
                                        ? 'Open contract negotiation'
                                        : 'Make transfer offer'
                                      : 'Transfer window is closed (free agents remain open)'
                                  }
                                  className="flex items-center gap-1 rounded border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                                >
                                  <Handshake className="h-3 w-3" />
                                  {isFree ? 'Approach to Sign' : 'Make Offer'}
                                </button>
                              )}
                              {renderScoutAction(p, scoutingRegion)}
                              <button
                                type="button"
                                onClick={() => onToggleShortlist(p.id)}
                                className="rounded p-1.5 text-amber-400 hover:bg-zinc-800"
                                title="Remove from shortlist"
                              >
                                <Star className="h-3.5 w-3.5 fill-amber-400" />
                              </button>
                            </div>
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
    </div>
  );
}
