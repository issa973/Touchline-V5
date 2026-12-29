import { useMemo, useState } from 'react';
import { Award, Calendar, Globe2, Shuffle, Trophy, UserCog } from 'lucide-react';
import { getReputationTier, getReputationTierColor } from '../data/clubHistory';
import {
  computeCupLeagueStandings,
  formatCupVenueLabel,
  groupTwoLegTies,
  isClubInCompetition,
} from '../data/competitions';
import { COUNTRIES, LEAGUES } from '../data/leagues';
import { getClubManagerProfile } from '../data/managers';
import { getSortedStandings } from '../engine/simulation';
import type {
  ClubReputationTier,
  CountryCode,
  CupCompetitionId,
  GameState,
  LeagueId,
} from '../types/game';
import { formatCurrency, getAvgRating, getWeekDateLabel } from '../utils/format';
import { ClubCrest } from './shared/ClubCrest';

interface LeagueViewProps {
  state: GameState;
  onOpenPlayer: (playerId: string) => void;
  onBrowseClub?: (clubId: string) => void;
  onOpenClub?: (clubId: string) => void;
  onRunDraw?: (cupId: string) => void;
}

type LeaderStatKey = 'goals' | 'assists' | 'cleanSheets' | 'motm' | 'rating' | 'cards';

export function LeagueView({ state, onOpenPlayer, onBrowseClub, onOpenClub, onRunDraw }: LeagueViewProps) {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const defaultLeagueId: LeagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';
  const defaultLeagueDef = LEAGUES[defaultLeagueId];

  const [country, setCountry] = useState<CountryCode>(defaultLeagueDef.country);
  const [division, setDivision] = useState<1 | 2>(defaultLeagueDef.division);
  const [subTab, setSubTab] = useState<
    'table' | 'fixtures' | 'scorers' | 'cups' | 'managers' | 'awards' | 'international' | 'history'
  >('table');
  const [selectedWeek, setSelectedWeek] = useState<number>(state.week);
  const [fixtureView, setFixtureView] = useState<'list' | 'calendar'>('list');
  const [repFilter, setRepFilter] = useState<'ALL' | ClubReputationTier>('ALL');
  const [managerScope, setManagerScope] = useState<'league' | 'all'>('league');
  const [scorerScope, setScorerScope] = useState<'league' | 'europe'>('league');
  const [leaderStat, setLeaderStat] = useState<LeaderStatKey>('goals');
  const [activeCupId, setActiveCupId] = useState<CupCompetitionId>('ucl');
  const [selectedLpMd, setSelectedLpMd] = useState<number>(0);

  const countryDef = COUNTRIES.find((c) => c.code === country) ?? COUNTRIES[0];
  const viewLeagueId: LeagueId = division === 1 ? countryDef.d1 : countryDef.d2;
  const viewLeagueDef = LEAGUES[viewLeagueId];

  const leagueClubs = useMemo(
    () => state.clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === viewLeagueId),
    [state.clubs, viewLeagueId],
  );
  const leagueClubIds = useMemo(() => new Set(leagueClubs.map((c) => c.id)), [leagueClubs]);
  const guestClubIds = useMemo(
    () => new Set(state.clubs.filter((c) => c.isGuestEuroClub).map((c) => c.id)),
    [state.clubs],
  );

  const table = getSortedStandings(leagueClubs);
  const weekFixtures = state.fixtures.filter(
    (f) =>
      f.week === selectedWeek &&
      (f.leagueId ?? 'eng-1') === viewLeagueId &&
      !guestClubIds.has(f.homeClubId) &&
      !guestClubIds.has(f.awayClubId),
  );

  const leaders = useMemo(() => {
    const pool = state.players.filter((p) => {
      if (scorerScope === 'league' && (!p.clubId || !leagueClubIds.has(p.clubId))) return false;
      if (leaderStat === 'goals') return p.stats.goals > 0;
      if (leaderStat === 'assists') return p.stats.assists > 0;
      if (leaderStat === 'cleanSheets') return p.stats.cleanSheets > 0;
      if (leaderStat === 'motm') return p.stats.motm > 0;
      if (leaderStat === 'rating') return p.stats.appearances >= 3 && getAvgRating(p) !== null;
      return p.stats.yellowCards + p.stats.redCards > 0;
    });
    return [...pool]
      .sort((a, b) => {
        if (leaderStat === 'goals') return b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists;
        if (leaderStat === 'assists') return b.stats.assists - a.stats.assists || b.stats.goals - a.stats.goals;
        if (leaderStat === 'cleanSheets') return b.stats.cleanSheets - a.stats.cleanSheets || b.overall - a.overall;
        if (leaderStat === 'motm') return b.stats.motm - a.stats.motm || b.stats.goals - a.stats.goals;
        if (leaderStat === 'rating') return (getAvgRating(b) ?? 0) - (getAvgRating(a) ?? 0);
        const ac = a.stats.redCards * 3 + a.stats.yellowCards;
        const bc = b.stats.redCards * 3 + b.stats.yellowCards;
        return bc - ac || b.stats.redCards - a.stats.redCards;
      })
      .slice(0, 20);
  }, [state.players, scorerScope, leagueClubIds, leaderStat]);

  const cups = state.cups ?? [];
  const selectedCup = cups.find((c) => c.id === activeCupId) ?? cups[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs text-zinc-400">
            {viewLeagueDef.countryName} · Division {viewLeagueDef.division} · Season {state.season}
          </div>
          <h1 className="mt-0.5 font-display text-3xl font-bold tracking-wide text-zinc-100">
            {viewLeagueDef.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-800 bg-[#111720] p-1">
          {[
            { id: 'table', label: 'Standings' },
            { id: 'fixtures', label: 'Fixtures' },
            { id: 'scorers', label: 'Leaders' },
            { id: 'cups', label: 'Competitions' },
            { id: 'managers', label: 'Managers' },
            { id: 'awards', label: 'Awards' },
            { id: 'international', label: 'International' },
            { id: 'history', label: 'Archive' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                subTab === t.id ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Country & Division Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#111720] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
            {COUNTRIES.map((c) => (
              <button
                key={c.code}
                onClick={() => setCountry(c.code)}
                className={`rounded px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  country === c.code ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          <div className="flex items-center rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
            <button
              onClick={() => setDivision(1)}
              className={`rounded px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                division === 1 ? 'bg-sky-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Division 1
            </button>
            <button
              onClick={() => setDivision(2)}
              className={`rounded px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                division === 2 ? 'bg-sky-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Division 2
            </button>
          </div>
        </div>
        {viewLeagueId !== defaultLeagueId && (
          <button
            onClick={() => {
              setCountry(defaultLeagueDef.country);
              setDivision(defaultLeagueDef.division);
            }}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            Jump to My League ({defaultLeagueDef.name})
          </button>
        )}
      </div>

      {subTab === 'table' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-zinc-400">Club Reputation Tier Filter:</span>
            <div className="flex flex-wrap items-center gap-1">
              {(['ALL', 'Worldwide', 'Continental', 'National', 'Local'] as const).map((tier) => (
                <button
                  key={tier}
                  onClick={() => setRepFilter(tier)}
                  className={`rounded border px-2.5 py-1 font-medium transition-colors ${
                    repFilter === tier
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-800 bg-[#111720] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tier === 'ALL' ? 'All Tiers' : tier}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] text-zinc-500">
                  <th className="px-4 py-3 text-left font-medium w-10">#</th>
                  <th className="px-2 py-3 text-left font-medium">Club</th>
                  <th className="px-2 py-3 text-right font-medium w-12">P</th>
                  <th className="px-2 py-3 text-right font-medium w-12">W</th>
                  <th className="px-2 py-3 text-right font-medium w-12">D</th>
                  <th className="px-2 py-3 text-right font-medium w-12">L</th>
                  <th className="px-2 py-3 text-right font-medium w-12">GF</th>
                  <th className="px-2 py-3 text-right font-medium w-12">GA</th>
                  <th className="px-2 py-3 text-right font-medium w-14">GD</th>
                  <th className="px-2 py-3 text-right font-medium w-14">Pts</th>
                  <th className="px-4 py-3 text-right font-medium w-28">Form</th>
                </tr>
              </thead>
              <tbody>
                {table
                  .map((c, idx) => ({ c, idx, tier: c.reputationTier ?? getReputationTier(c.reputation) }))
                  .filter((row) => repFilter === 'ALL' || row.tier === repFilter)
                  .map(({ c, idx, tier }) => {
                  const isMe = c.id === state.userClubId;
                  const gd = c.goalsFor - c.goalsAgainst;
                  const isPromo = viewLeagueDef.division === 2 && idx < viewLeagueDef.promoteCount;
                  const isReleg = viewLeagueDef.division === 1 && idx >= table.length - viewLeagueDef.relegateCount;
                  const isTop = viewLeagueDef.division === 1 && idx < 4;
                  return (
                    <tr
                      key={c.id}
                      className={`h-11 border-b border-zinc-800/40 last:border-0 transition-colors ${
                        isMe ? 'bg-emerald-500/10 text-zinc-100 font-semibold' : 'hover:bg-zinc-800/30 text-zinc-300'
                      }`}
                    >
                      <td
                        className={`px-4 font-mono tabular-nums ${
                          isPromo || isTop ? 'text-emerald-400 font-bold' : isReleg ? 'text-rose-400 font-bold' : 'text-zinc-400'
                        }`}
                      >
                        {idx + 1}
                      </td>
                      <td className="px-2">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <ClubCrest club={c} size="sm" />
                          {onOpenClub ? (
                            <button
                              onClick={() => onOpenClub(c.id)}
                              className="text-left hover:text-emerald-400 transition-colors"
                              title={`View ${c.name} formation, manager & history`}
                            >
                              {c.name}
                            </button>
                          ) : onBrowseClub && !isMe ? (
                            <button
                              onClick={() => onBrowseClub(c.id)}
                              className="text-left hover:text-emerald-400 transition-colors"
                              title={`Inspect ${c.name} squad in Transfers`}
                            >
                              {c.name}
                            </button>
                          ) : (
                            <span>{c.name}</span>
                          )}
                          <span className={`rounded border px-1.5 py-0.5 text-[9px] font-medium ${getReputationTierColor(tier)}`}>
                            {tier}
                          </span>
                          {isPromo && (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                              PROMO
                            </span>
                          )}
                          {isReleg && (
                            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-300">
                              REL
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-2 text-right font-mono tabular-nums">{c.played}</td>
                      <td className="px-2 text-right font-mono tabular-nums">{c.won}</td>
                      <td className="px-2 text-right font-mono tabular-nums">{c.drawn}</td>
                      <td className="px-2 text-right font-mono tabular-nums">{c.lost}</td>
                      <td className="px-2 text-right font-mono tabular-nums text-zinc-400">{c.goalsFor}</td>
                      <td className="px-2 text-right font-mono tabular-nums text-zinc-400">{c.goalsAgainst}</td>
                      <td className="px-2 text-right font-mono tabular-nums">{gd >= 0 ? `+${gd}` : gd}</td>
                      <td className="px-2 text-right font-mono font-bold tabular-nums text-zinc-100">{c.points}</td>
                      <td className="px-4 text-right font-mono text-[11px]">
                        {c.form.length > 0 ? (
                          c.form.map((r, i) => (
                            <span key={i} className={`ml-1.5 ${r === 'W' ? 'text-emerald-400' : r === 'D' ? 'text-zinc-400' : 'text-rose-400'}`}>
                              {r}
                            </span>
                          ))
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
          <div className="flex flex-wrap items-center gap-4 border-t border-zinc-800 px-4 py-2.5 text-[11px] text-zinc-500">
            {viewLeagueDef.division === 1 ? (
              <>
                <span className="text-emerald-400/90">Positions 1–4: European qualification</span>
                <span aria-hidden="true">·</span>
                <span className="text-rose-400/90">
                  Positions {Math.max(1, table.length - 1)}–{table.length}: Automatic relegation to {LEAGUES[countryDef.d2].name}
                </span>
              </>
            ) : (
              <span className="text-emerald-400/90">
                Positions 1–2: Automatic promotion to {LEAGUES[countryDef.d1].name}
              </span>
            )}
          </div>
        </div>
        </div>
      )}

      {subTab === 'fixtures' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#111720] px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded border border-zinc-800 bg-[#0b0f14] p-0.5 text-[11px]">
                <button
                  onClick={() => setFixtureView('list')}
                  className={`rounded px-2.5 py-1 font-medium ${fixtureView === 'list' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'}`}
                >
                  Week List
                </button>
                <button
                  onClick={() => setFixtureView('calendar')}
                  className={`flex items-center gap-1 rounded px-2.5 py-1 font-medium ${fixtureView === 'calendar' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'}`}
                >
                  <Calendar className="h-3 w-3" />
                  Calendar
                </button>
              </div>
              {fixtureView === 'list' && (
                <>
                  <button
                    onClick={() => setSelectedWeek((w) => Math.max(1, w - 1))}
                    className="rounded border border-zinc-700 px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
                  >
                    Prev Week
                  </button>
                  <div className="text-xs font-medium text-zinc-100">
                    Matchweek {selectedWeek} · <span className="text-zinc-400">{getWeekDateLabel(state.season, selectedWeek)}</span>
                  </div>
                  <button
                    onClick={() => setSelectedWeek((w) => Math.min(state.totalWeeks, w + 1))}
                    className="rounded border border-zinc-700 px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
                  >
                    Next Week
                  </button>
                </>
              )}
            </div>
            <button
              onClick={() => {
                setSelectedWeek(state.week);
                setFixtureView('list');
              }}
              className="text-xs text-emerald-400 hover:text-emerald-300"
            >
              Jump to current (Wk {state.week})
            </button>
          </div>

          {fixtureView === 'calendar' ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: state.totalWeeks }, (_, i) => i + 1).map((wk) => {
                const wkFix = state.fixtures.filter(
                  (f) =>
                    f.week === wk &&
                    (f.leagueId ?? 'eng-1') === viewLeagueId &&
                    !guestClubIds.has(f.homeClubId) &&
                    !guestClubIds.has(f.awayClubId),
                );
                const myFix = wkFix.find((f) => f.homeClubId === state.userClubId || f.awayClubId === state.userClubId);
                const isCurrent = wk === state.week;
                const oppId = myFix ? (myFix.homeClubId === state.userClubId ? myFix.awayClubId : myFix.homeClubId) : null;
                const opp = oppId ? state.clubs.find((c) => c.id === oppId) : undefined;
                const isHome = myFix?.homeClubId === state.userClubId;
                return (
                  <button
                    key={wk}
                    onClick={() => {
                      setSelectedWeek(wk);
                      setFixtureView('list');
                    }}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      isCurrent
                        ? 'border-emerald-500/70 bg-emerald-500/10'
                        : 'border-zinc-800 bg-[#111720] hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className={isCurrent ? 'font-bold text-emerald-300' : 'text-zinc-400'}>WK {wk}</span>
                      <span className="text-zinc-500">{getWeekDateLabel(state.season, wk)}</span>
                    </div>
                    {myFix && opp ? (
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ClubCrest club={opp} size="sm" />
                          <span className="truncate font-medium text-zinc-100">
                            {isHome ? 'vs' : '@'} {opp.shortName}
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-emerald-400 shrink-0">
                          {myFix.played && myFix.result
                            ? `${isHome ? myFix.result.homeGoals : myFix.result.awayGoals}-${isHome ? myFix.result.awayGoals : myFix.result.homeGoals}`
                            : isHome
                              ? 'H'
                              : 'A'}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-2 text-[11px] text-zinc-500">
                        {wkFix.length} league match{wkFix.length === 1 ? '' : 'es'}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {weekFixtures.map((fix) => {
                const h = state.clubs.find((c) => c.id === fix.homeClubId);
                const a = state.clubs.find((c) => c.id === fix.awayClubId);
                if (!h || !a) return null;
                const involvesUser = h.id === state.userClubId || a.id === state.userClubId;
                return (
                  <div
                    key={fix.id}
                    className={`flex items-center justify-between rounded-lg border px-4 py-3.5 ${
                      involvesUser ? 'border-emerald-500/40 bg-emerald-500/6' : 'border-zinc-800 bg-[#111720]'
                    }`}
                  >
                    <button
                      onClick={() => onOpenClub?.(h.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left hover:text-emerald-400"
                    >
                      <ClubCrest club={h} size="sm" />
                      <span className="truncate text-xs font-medium text-zinc-100">{h.name}</span>
                    </button>
                    <div className="px-4 font-mono text-sm font-semibold tabular-nums text-zinc-200 shrink-0">
                      {fix.played && fix.result ? `${fix.result.homeGoals} – ${fix.result.awayGoals}` : 'vs'}
                    </div>
                    <button
                      onClick={() => onOpenClub?.(a.id)}
                      className="flex items-center justify-end gap-2.5 min-w-0 flex-1 text-right hover:text-emerald-400"
                    >
                      <span className="truncate text-xs font-medium text-zinc-100">{a.name}</span>
                      <ClubCrest club={a} size="sm" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'scorers' && (
        <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'goals', label: 'Top Scorers' },
                { id: 'assists', label: 'Top Assists' },
                { id: 'cleanSheets', label: 'Clean Sheets' },
                { id: 'motm', label: 'Most MOTMs' },
                { id: 'rating', label: 'Avg Rating' },
                { id: 'cards', label: 'Cards' },
              ].map((stat) => (
                <button
                  key={stat.id}
                  onClick={() => setLeaderStat(stat.id as LeaderStatKey)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    leaderStat === stat.id
                      ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                      : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
                  }`}
                >
                  {stat.label}
                </button>
              ))}
            </div>
            <div className="flex items-center rounded border border-zinc-800 bg-[#0b0f14] p-0.5 text-[11px]">
              <button
                onClick={() => setScorerScope('league')}
                className={`rounded px-2.5 py-0.5 ${scorerScope === 'league' ? 'bg-emerald-600 text-white' : 'text-zinc-400'}`}
              >
                {viewLeagueDef.name}
              </button>
              <button
                onClick={() => setScorerScope('europe')}
                className={`rounded px-2.5 py-0.5 ${scorerScope === 'europe' ? 'bg-emerald-600 text-white' : 'text-zinc-400'}`}
              >
                All Europe
              </button>
            </div>
          </div>
          {leaders.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No records yet for this stat. Play more matches to populate the leaderboards.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-[11px] text-zinc-500">
                    <th className="px-4 py-3 text-left font-medium w-10">#</th>
                    <th className="px-2 py-3 text-left font-medium">Player</th>
                    <th className="px-2 py-3 text-left font-medium">Pos</th>
                    <th className="px-2 py-3 text-left font-medium">Club</th>
                    <th className="px-2 py-3 text-right font-medium">Apps</th>
                    <th className="px-2 py-3 text-right font-medium">
                      {leaderStat === 'goals'
                        ? 'Goals'
                        : leaderStat === 'assists'
                          ? 'Assists'
                          : leaderStat === 'cleanSheets'
                            ? 'CS'
                            : leaderStat === 'motm'
                              ? 'MOTM'
                              : leaderStat === 'rating'
                                ? 'Avg'
                                : 'YC / RC'}
                    </th>
                    <th className="px-2 py-3 text-right font-medium">G / A</th>
                    <th className="px-4 py-3 text-right font-medium">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {leaders.map((p, idx) => {
                    const club = state.clubs.find((c) => c.id === p.clubId);
                    const avg = getAvgRating(p);
                    const primaryVal =
                      leaderStat === 'goals'
                        ? String(p.stats.goals)
                        : leaderStat === 'assists'
                          ? String(p.stats.assists)
                          : leaderStat === 'cleanSheets'
                            ? String(p.stats.cleanSheets)
                            : leaderStat === 'motm'
                              ? String(p.stats.motm)
                              : leaderStat === 'rating'
                                ? (avg !== null ? avg.toFixed(2) : '—')
                                : `${p.stats.yellowCards} / ${p.stats.redCards}`;
                    return (
                      <tr key={p.id} className="h-10 border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/30">
                        <td className="px-4 font-mono text-zinc-500 tabular-nums">{idx + 1}</td>
                        <td className="px-2">
                          <button onClick={() => onOpenPlayer(p.id)} className="font-medium text-zinc-100 hover:text-emerald-400">
                            {p.name}
                          </button>
                        </td>
                        <td className="px-2 font-mono text-[11px] text-zinc-400">{p.position}</td>
                        <td className="px-2 text-zinc-400">
                          {club && onOpenClub ? (
                            <button onClick={() => onOpenClub(club.id)} className="hover:text-emerald-400">
                              {club.name}
                            </button>
                          ) : (
                            club?.name ?? 'Free Agent'
                          )}
                        </td>
                        <td className="px-2 text-right font-mono text-zinc-400 tabular-nums">{p.stats.appearances}</td>
                        <td className="px-2 text-right font-mono font-semibold text-emerald-400 tabular-nums">{primaryVal}</td>
                        <td className="px-2 text-right font-mono text-zinc-300 tabular-nums">{p.stats.goals} / {p.stats.assists}</td>
                        <td className="px-4 text-right font-mono text-zinc-300 tabular-nums">{formatCurrency(p.marketValue)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'cups' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {cups.map((cup) => (
              <button
                key={cup.id}
                onClick={() => setActiveCupId(cup.id)}
                className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                  selectedCup?.id === cup.id
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-[#111720] text-zinc-300 hover:border-zinc-600'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                {cup.name}
              </button>
            ))}
          </div>

          {!selectedCup ? (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-10 text-center text-xs text-zinc-500">
              Cup brackets will be drawn at the start of the campaign.
            </div>
          ) : (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                <div>
                  <div className="font-display text-xl font-bold text-zinc-100">{selectedCup.name}</div>
                  <div className="text-xs text-zinc-400">
                    Season {selectedCup.season} · Champion Prize: <span className="font-mono text-emerald-400">€{selectedCup.prizeMoney}M</span>
                    {selectedCup.drawLabel && (
                      <span className="ml-2 text-sky-300">· {selectedCup.drawLabel}</span>
                    )}
                    {selectedCup.championClubId && (
                      <span className="ml-2 font-semibold text-amber-300">
                        · Winner: {state.clubs.find((c) => c.id === selectedCup.championClubId)?.name}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {onRunDraw &&
                    !selectedCup.championClubId &&
                    selectedCup.phase !== 'league' &&
                    selectedCup.currentRoundIndex < selectedCup.roundNames.length - 1 && (
                    <button
                      onClick={() => onRunDraw(selectedCup.id)}
                      className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        selectedCup.drawPending
                          ? 'border-amber-500 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 animate-pulse'
                          : 'border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
                      }`}
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      {selectedCup.drawPending ? 'Run Official Draw' : 'Redraw Round'}
                    </button>
                  )}
                  {(selectedCup.format === 'ucl-league-phase' || selectedCup.twoLeggedKnockouts) && (
                    <span className="rounded border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-300">
                      {selectedCup.format === 'ucl-league-phase' && selectedCup.phase === 'league'
                        ? `League Phase · MD ${selectedCup.leaguePhase?.currentMatchday ?? 1}/${selectedCup.leaguePhase?.totalMatchdays ?? 6}`
                        : 'Two-Legged Knockouts'}
                    </span>
                  )}
                  {selectedCup.userEliminated && (
                    <span className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300">
                      Eliminated
                    </span>
                  )}
                </div>
              </div>

              {/* League Phase Standings + Matchday Fixtures (UCL Modern Format) */}
              {selectedCup.leaguePhase && (() => {
                const lp = selectedCup.leaguePhase;
                const standings = computeCupLeagueStandings(selectedCup, state.clubs);
                const activeMd =
                  selectedLpMd >= 1 && selectedLpMd <= lp.totalMatchdays
                    ? selectedLpMd
                    : lp.currentMatchday;
                const mdTies = selectedCup.ties.filter((t) => t.isLeaguePhase && t.matchday === activeMd);
                const userInComp = isClubInCompetition(selectedCup, state.userClubId);
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        League Phase Standings
                        {lp.completed && <span className="ml-2 text-emerald-400">· Completed</span>}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[10px]">
                        <span className="flex items-center gap-1 text-emerald-300">
                          <span className="h-2 w-2 rounded-sm bg-emerald-500" /> 1–{lp.directQualCount} Direct QF
                        </span>
                        <span className="flex items-center gap-1 text-sky-300">
                          <span className="h-2 w-2 rounded-sm bg-sky-500" /> {lp.directQualCount + 1}–{lp.directQualCount + lp.playoffQualCount} Play-offs (2 Legs)
                        </span>
                        <span className="flex items-center gap-1 text-rose-300">
                          <span className="h-2 w-2 rounded-sm bg-rose-500" /> {lp.directQualCount + lp.playoffQualCount + 1}–{lp.teamIds.length} Eliminated
                        </span>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-[#0d131a]">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-zinc-800 text-[11px] text-zinc-500">
                            <th className="px-3 py-2 text-left font-medium w-9">#</th>
                            <th className="px-2 py-2 text-left font-medium">Club</th>
                            <th className="px-2 py-2 text-right font-medium">P</th>
                            <th className="px-2 py-2 text-right font-medium">W</th>
                            <th className="px-2 py-2 text-right font-medium">D</th>
                            <th className="px-2 py-2 text-right font-medium">L</th>
                            <th className="px-2 py-2 text-right font-medium">GF</th>
                            <th className="px-2 py-2 text-right font-medium">GA</th>
                            <th className="px-2 py-2 text-right font-medium">GD</th>
                            <th className="px-3 py-2 text-right font-medium">Pts</th>
                          </tr>
                        </thead>
                        <tbody>
                          {standings.map((row, idx) => {
                            const rank = idx + 1;
                            const club = state.clubs.find((c) => c.id === row.clubId);
                            const isUser = row.clubId === state.userClubId;
                            const zoneBorder =
                              rank <= lp.directQualCount
                                ? 'border-l-2 border-l-emerald-500'
                                : rank <= lp.directQualCount + lp.playoffQualCount
                                  ? 'border-l-2 border-l-sky-500'
                                  : 'border-l-2 border-l-rose-500/70';
                            const cutoffSep =
                              rank === lp.directQualCount || rank === lp.directQualCount + lp.playoffQualCount
                                ? 'border-b-2 border-b-zinc-700'
                                : 'border-b border-b-zinc-800/40';
                            return (
                              <tr
                                key={row.clubId}
                                className={`h-8 ${zoneBorder} ${cutoffSep} ${isUser ? 'bg-emerald-500/10' : 'hover:bg-zinc-800/30'}`}
                              >
                                <td className="px-3 font-mono text-[11px] text-zinc-400 tabular-nums">{rank}</td>
                                <td className="px-2">
                                  <button
                                    onClick={() => club && onOpenClub?.(club.id)}
                                    className={`flex items-center gap-2 text-left hover:text-emerald-400 ${isUser ? 'font-semibold text-emerald-300' : 'text-zinc-200'}`}
                                  >
                                    <ClubCrest club={club} size="sm" />
                                    <span className="truncate">{club?.name ?? row.clubId}</span>
                                  </button>
                                </td>
                                <td className="px-2 text-right font-mono text-zinc-400 tabular-nums">{row.played}</td>
                                <td className="px-2 text-right font-mono text-zinc-300 tabular-nums">{row.won}</td>
                                <td className="px-2 text-right font-mono text-zinc-400 tabular-nums">{row.drawn}</td>
                                <td className="px-2 text-right font-mono text-zinc-400 tabular-nums">{row.lost}</td>
                                <td className="px-2 text-right font-mono text-zinc-400 tabular-nums">{row.goalsFor}</td>
                                <td className="px-2 text-right font-mono text-zinc-400 tabular-nums">{row.goalsAgainst}</td>
                                <td className="px-2 text-right font-mono text-zinc-300 tabular-nums">
                                  {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                                </td>
                                <td className="px-3 text-right font-mono font-bold text-zinc-100 tabular-nums">{row.points}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* League Phase Matchdays */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1">
                          {Array.from({ length: lp.totalMatchdays }).map((_, i) => {
                            const md = i + 1;
                            const isActive = md === activeMd;
                            const wk = lp.matchdayWeeks[i];
                            return (
                              <button
                                key={md}
                                onClick={() => setSelectedLpMd(md)}
                                className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                  isActive
                                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                                    : 'border-zinc-800 bg-[#0d131a] text-zinc-400 hover:border-zinc-600'
                                }`}
                              >
                                MD {md} <span className="font-mono text-[10px] opacity-70">Wk {wk}</span>
                              </button>
                            );
                          })}
                        </div>
                        {!userInComp && (
                          <span className="text-[11px] text-zinc-500">Your club is not in this season&apos;s {selectedCup.shortName}</span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        {mdTies.map((tie) => {
                          const h = state.clubs.find((c) => c.id === tie.homeClubId);
                          const a = state.clubs.find((c) => c.id === tie.awayClubId);
                          const isUser = tie.homeClubId === state.userClubId || tie.awayClubId === state.userClubId;
                          return (
                            <div
                              key={tie.id}
                              className={`flex items-center justify-between rounded-md border px-3.5 py-2 text-xs ${
                                isUser ? 'border-emerald-500/50 bg-emerald-500/8' : 'border-zinc-800 bg-[#0d131a]'
                              }`}
                            >
                              <button
                                onClick={() => h && onOpenClub?.(h.id)}
                                className={`flex items-center gap-2 min-w-0 flex-1 text-left ${tie.played && (tie.homeGoals ?? 0) > (tie.awayGoals ?? 0) ? 'font-semibold text-emerald-300' : 'text-zinc-300 hover:text-emerald-400'}`}
                              >
                                <ClubCrest club={h} size="sm" />
                                <span className="truncate">{h?.name ?? tie.homeClubId}</span>
                              </button>
                              <div className="px-3 font-mono text-xs font-semibold text-zinc-200 shrink-0 tabular-nums">
                                {tie.played ? `${tie.homeGoals}–${tie.awayGoals}` : 'vs'}
                              </div>
                              <button
                                onClick={() => a && onOpenClub?.(a.id)}
                                className={`flex items-center justify-end gap-2 min-w-0 flex-1 text-right ${tie.played && (tie.awayGoals ?? 0) > (tie.homeGoals ?? 0) ? 'font-semibold text-emerald-300' : 'text-zinc-300 hover:text-emerald-400'}`}
                              >
                                <span className="truncate">{a?.name ?? tie.awayClubId}</span>
                                <ClubCrest club={a} size="sm" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Knockout Bracket (Supports Two-Legged Aggregate Ties + Single-Leg Neutral Final) */}
              <div className="space-y-4">
                {selectedCup.leaguePhase && !selectedCup.leaguePhase.completed && (
                  <div className="rounded-md border border-zinc-800 bg-[#0d131a] px-4 py-3 text-xs text-zinc-400">
                    Knockout bracket ({selectedCup.roundNames.join(' → ')}) will be seeded automatically after League Phase Matchday {selectedCup.leaguePhase.totalMatchdays}. Knockout ties are played over two legs (home &amp; away, no away-goals rule); the Final is a single match
                    {formatCupVenueLabel(undefined, selectedCup) ? ` at ${formatCupVenueLabel(undefined, selectedCup)}.` : '.'}
                  </div>
                )}
                {!selectedCup.leaguePhase && selectedCup.twoLeggedKnockouts && !selectedCup.championClubId && (
                  <div className="rounded-md border border-zinc-800 bg-[#0d131a] px-4 py-2.5 text-xs text-zinc-400">
                    Pre-final knockout rounds ({selectedCup.roundNames.slice(0, -1).join(' → ')}) are played over two legs (home &amp; away, decided on aggregate with extra time &amp; penalties if level — no away-goals rule); the Final is a single match
                    {formatCupVenueLabel(undefined, selectedCup) ? ` at ${formatCupVenueLabel(undefined, selectedCup)}.` : '.'}
                  </div>
                )}
                {selectedCup.roundNames.map((roundName, rIdx) => {
                  const roundTies = selectedCup.ties.filter((t) => !t.isLeaguePhase && t.roundIndex === rIdx);
                  if (roundTies.length === 0) return null;
                  const leg1Week = selectedCup.roundWeeks[rIdx];
                  const leg2Week = selectedCup.roundLeg2Weeks?.[rIdx];
                  const isTwoLegRound = roundTies.some((t) => Boolean(t.pairId));
                  const isFinalRound = rIdx >= selectedCup.roundNames.length - 1;
                  const grouped = isTwoLegRound ? groupTwoLegTies(roundTies) : [];
                  return (
                    <div key={roundName} className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        <span>
                          {roundName}
                          {isTwoLegRound && <span className="ml-2 text-sky-400 normal-case font-medium">· Two-Legged (Aggregate)</span>}
                          {isFinalRound && roundTies[0]?.isNeutralVenue && (
                            <span className="ml-2 text-amber-300 normal-case font-medium">
                              · {formatCupVenueLabel(roundTies[0], selectedCup) ?? 'Host Stadium'} · Single Match
                            </span>
                          )}
                        </span>
                        <span className="font-mono text-zinc-500">
                          {isTwoLegRound && leg2Week
                            ? `Leg 1: Wk ${leg1Week} · Leg 2: Wk ${leg2Week}`
                            : `Week ${leg1Week}`}
                        </span>
                      </div>

                      {isTwoLegRound ? (
                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {grouped.map((g) => {
                            const teamA = state.clubs.find((c) => c.id === g.teamAId);
                            const teamB = state.clubs.find((c) => c.id === g.teamBId);
                            const isUser = g.teamAId === state.userClubId || g.teamBId === state.userClubId;
                            return (
                              <div
                                key={g.pairId}
                                className={`rounded-md border px-3.5 py-2.5 text-xs space-y-1.5 ${
                                  isUser ? 'border-emerald-500/50 bg-emerald-500/8' : 'border-zinc-800 bg-[#0d131a]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    onClick={() => teamA && onOpenClub?.(teamA.id)}
                                    className={`flex items-center gap-2 min-w-0 flex-1 text-left ${g.winnerId === g.teamAId ? 'font-semibold text-emerald-300' : 'text-zinc-200 hover:text-emerald-400'}`}
                                  >
                                    <ClubCrest club={teamA} size="sm" />
                                    <span className="truncate">{teamA?.name ?? g.teamAId}</span>
                                  </button>
                                  <div className="px-2.5 text-center shrink-0">
                                    <div className="font-mono text-xs font-bold text-zinc-100 tabular-nums">
                                      {g.leg1Done || g.leg2Done
                                        ? `${g.teamAAgg}–${g.teamBAgg}${g.penaltiesWinnerId ? ' (P)' : ''}`
                                        : 'vs'}
                                    </div>
                                    {(g.leg1Done || g.leg2Done) && (
                                      <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                                        {g.leg2Done ? 'Final Agg' : 'After L1'}
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    onClick={() => teamB && onOpenClub?.(teamB.id)}
                                    className={`flex items-center justify-end gap-2 min-w-0 flex-1 text-right ${g.winnerId === g.teamBId ? 'font-semibold text-emerald-300' : 'text-zinc-200 hover:text-emerald-400'}`}
                                  >
                                    <span className="truncate">{teamB?.name ?? g.teamBId}</span>
                                    <ClubCrest club={teamB} size="sm" />
                                  </button>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-1.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                                  <span>
                                    L1 ({teamA?.shortName ?? 'A'} H):{' '}
                                    {g.leg1Done ? `${g.leg1.homeGoals}–${g.leg1.awayGoals}` : `Wk ${leg1Week}`}
                                  </span>
                                  <span>
                                    L2 ({teamB?.shortName ?? 'B'} H):{' '}
                                    {g.leg2Done ? `${g.leg2?.homeGoals}–${g.leg2?.awayGoals}` : `Wk ${leg2Week ?? leg1Week + 1}`}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                          {roundTies.map((tie) => {
                            const h = state.clubs.find((c) => c.id === tie.homeClubId);
                            const a = state.clubs.find((c) => c.id === tie.awayClubId);
                            const isUser = tie.homeClubId === state.userClubId || tie.awayClubId === state.userClubId;
                            const tieVenue = tie.isNeutralVenue ? formatCupVenueLabel(tie, selectedCup) : undefined;
                            return (
                              <div
                                key={tie.id}
                                className={`rounded-md border px-3.5 py-2.5 text-xs ${
                                  isUser ? 'border-emerald-500/50 bg-emerald-500/8' : 'border-zinc-800 bg-[#0d131a]'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <button
                                    onClick={() => h && onOpenClub?.(h.id)}
                                    className={`flex items-center gap-2 min-w-0 flex-1 text-left ${tie.winnerId === tie.homeClubId ? 'font-semibold text-emerald-300' : 'text-zinc-300 hover:text-emerald-400'}`}
                                  >
                                    <ClubCrest club={h} size="sm" />
                                    <span className="truncate">{h?.name ?? tie.homeClubId}</span>
                                  </button>
                                  <div className="px-3 font-mono text-xs font-semibold text-zinc-200 shrink-0 tabular-nums">
                                    {tie.played
                                      ? `${tie.homeGoals}–${tie.awayGoals}${tie.penaltiesWinnerId ? ' (P)' : ''}`
                                      : 'vs'}
                                  </div>
                                  <button
                                    onClick={() => a && onOpenClub?.(a.id)}
                                    className={`flex items-center justify-end gap-2 min-w-0 flex-1 text-right ${tie.winnerId === tie.awayClubId ? 'font-semibold text-emerald-300' : 'text-zinc-300 hover:text-emerald-400'}`}
                                  >
                                    <span className="truncate">{a?.name ?? tie.awayClubId}</span>
                                    <ClubCrest club={a} size="sm" />
                                  </button>
                                </div>
                                {tieVenue && (
                                  <div className="mt-1.5 text-center text-[10px] font-medium text-amber-300/85">
                                    {tieVenue}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Past Champions History Table */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="flex items-center gap-2 border-b border-zinc-800 px-5 py-3 text-sm font-semibold text-zinc-100">
              <Trophy className="h-4 w-4 text-amber-400" />
              Competition Past Champions
            </div>
            {(state.competitionHistory ?? []).length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">
                Complete competitions to record past winners and runners-up here.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[11px] text-zinc-500">
                      <th className="px-4 py-2.5 text-left font-medium">Season</th>
                      <th className="px-2 py-2.5 text-left font-medium">Competition</th>
                      <th className="px-2 py-2.5 text-left font-medium">Champion</th>
                      <th className="px-2 py-2.5 text-left font-medium">Runner-Up</th>
                      <th className="px-4 py-2.5 text-right font-medium">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...(state.competitionHistory ?? [])]
                      .filter((h) => !selectedCup || h.competitionId === selectedCup.id || h.competitionId === viewLeagueId)
                      .slice(0, 30)
                      .map((entry, idx) => (
                        <tr key={`${entry.competitionId}-${entry.season}-${idx}`} className="border-b border-zinc-800/40 last:border-0">
                          <td className="px-4 py-2.5 font-mono text-zinc-400">S{entry.season}</td>
                          <td className="px-2 py-2.5 text-zinc-300">{entry.competitionName}</td>
                          <td className="px-2 py-2.5 font-semibold text-amber-300">{entry.championName}</td>
                          <td className="px-2 py-2.5 text-zinc-400">{entry.runnerUpName ?? '—'}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-zinc-300">{entry.scoreline ?? '—'}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'managers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <UserCog className="h-4 w-4 text-sky-400" />
              Managers Directory
            </div>
            <div className="flex items-center rounded border border-zinc-800 bg-[#0b0f14] p-0.5 text-[11px]">
              <button
                onClick={() => setManagerScope('league')}
                className={`rounded px-2.5 py-1 ${managerScope === 'league' ? 'bg-emerald-600 text-white' : 'text-zinc-400'}`}
              >
                {viewLeagueDef.name}
              </button>
              <button
                onClick={() => setManagerScope('all')}
                className={`rounded px-2.5 py-1 ${managerScope === 'all' ? 'bg-emerald-600 text-white' : 'text-zinc-400'}`}
              >
                All Clubs
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(managerScope === 'league' ? leagueClubs : state.clubs.slice(0, 60)).map((club) => {
              const mgr = getClubManagerProfile(club, state.managers, {
                userClubId: state.userClubId,
                managerName: state.managerName,
                nationality: state.managerNationality,
                reputation: state.managerReputation,
                formation: state.tactics.formation,
                mentality: state.tactics.mentality,
                playstyleStats: state.userManagerStats,
              });
              const isUserClub = club.id === state.userClubId;
              return (
                <div
                  key={club.id}
                  onClick={() => onOpenClub?.(club.id)}
                  className={`cursor-pointer rounded-lg border p-4 space-y-2.5 transition-colors hover:border-emerald-500/60 ${
                    isUserClub ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-zinc-800 bg-[#111720]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ClubCrest club={club} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-zinc-100">
                          {isUserClub ? state.managerName : mgr.name}
                        </div>
                        <div className="truncate text-[11px] text-zinc-400">{club.name}</div>
                      </div>
                    </div>
                    <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 shrink-0">
                      {isUserClub ? state.tactics.formation : mgr.favoredFormation}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-300">
                      {mgr.philosophy}
                    </span>
                    <span className="rounded border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                      {mgr.personality}
                    </span>
                    {mgr.attributes && (
                      <span className="font-mono text-emerald-400/90">
                        TAC {mgr.attributes.tactical}
                      </span>
                    )}
                    <span className="font-mono text-zinc-500 ml-auto">Rep {mgr.reputation}</span>
                  </div>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {mgr.traits.map((tr) => (
                      <span key={tr} className="rounded bg-[#0b0f14] border border-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                        {tr}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {(state.aiManagerMovements ?? []).length > 0 && (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Recent Managerial Carousel &amp; Sackings
              </div>
              <div className="divide-y divide-zinc-800/60">
                {[...(state.aiManagerMovements ?? [])].slice(0, 12).map((mv) => (
                  <div key={mv.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <div>
                      <span className="font-semibold text-zinc-100">{mv.clubName}</span>
                      <span className="mx-1.5 text-zinc-500">·</span>
                      <span className={mv.reason === 'Sacked' ? 'text-rose-400' : 'text-emerald-400'}>{mv.reason}</span>
                      {mv.outManager && <span className="ml-2 text-zinc-400">Out: {mv.outManager}</span>}
                      {mv.inManager && <span className="ml-2 text-emerald-300">In: {mv.inManager}</span>}
                    </div>
                    <span className="font-mono text-[10px] text-zinc-500">S{mv.season} · Wk {mv.week}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'awards' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Award className="h-4 w-4 text-amber-400" />
            World, Continental &amp; League Awards
          </div>
          {(state.awardsHistory ?? []).length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-10 text-center text-xs text-zinc-500">
              Complete Season {state.season} to crown the Ballon d&apos;Or, Golden Boy, Yashin Trophy, European Player of the Year, and League Awards.
            </div>
          ) : (
            <div className="space-y-5">
              {[...(state.awardsHistory ?? [])].reverse().map((ws) => (
                <div key={ws.season} className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
                  <div className="font-display text-xl font-bold text-zinc-100">Season {ws.season} Honours</div>
                  {(['World', 'Continental', 'League'] as const).map((scope) => {
                    const list = ws.awards.filter((a) => a.scope === scope);
                    if (list.length === 0) return null;
                    return (
                      <div key={scope} className="space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          {scope} Awards
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                          {list.map((rec, i) => (
                            <div
                              key={`${rec.title}-${rec.leagueId ?? 'g'}-${i}`}
                              className={`rounded-md border p-3.5 text-xs space-y-1 ${
                                scope === 'World'
                                  ? 'border-amber-500/40 bg-amber-500/5'
                                  : scope === 'Continental'
                                    ? 'border-sky-500/35 bg-sky-500/5'
                                    : 'border-zinc-800 bg-[#0d131a]'
                              }`}
                            >
                              <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                                {rec.title}{rec.leagueName ? ` · ${rec.leagueName}` : ''}
                              </div>
                              <div className="text-sm font-bold text-zinc-100">
                                {rec.playerId ? (
                                  <button onClick={() => onOpenPlayer(rec.playerId!)} className="hover:text-emerald-400 text-left">
                                    {rec.playerName}
                                  </button>
                                ) : (
                                  rec.playerName
                                )}
                              </div>
                              <div className="text-[11px] text-zinc-400">{rec.clubName}</div>
                              <div className="font-mono text-[10px] text-emerald-400">{rec.statLine}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'international' && (
        <div className="space-y-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Globe2 className="h-4 w-4 text-emerald-400" />
            International Football — Breaks &amp; Major Tournaments
          </div>

          {/* Major Tournaments */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Major International Tournaments
            </div>
            {(state.internationalTournaments ?? []).length === 0 ? (
              <div className="text-xs text-zinc-500 py-4">
                Major tournaments (World Cup, Euros, AFCON, Copa América) run during the off-season and are archived here.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {[...(state.internationalTournaments ?? [])].reverse().map((t) => (
                  <div key={t.id} className="rounded-md border border-amber-500/30 bg-[#0d131a] p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-bold text-amber-300">{t.name}</span>
                      <span className="font-mono text-[10px] text-zinc-400">S{t.season} · {t.host}</span>
                    </div>
                    <div className="text-zinc-200">
                      Winner: <strong className="text-emerald-400">{t.winner}</strong> def. {t.runnerUp} ({t.finalScore})
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Best Player: {t.bestPlayer} · Golden Boot: {t.goldenBoot}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* International Break Reports */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              Recent International Break Call-Ups
            </div>
            {(state.internationalBreaks ?? []).length === 0 ? (
              <div className="text-xs text-zinc-500 py-4">
                International breaks take place in Weeks 6, 16, and 28. Squad call-up reports will appear here.
              </div>
            ) : (
              <div className="space-y-3">
                {[...(state.internationalBreaks ?? [])].reverse().map((rep) => (
                  <div key={rep.id} className="rounded-md border border-zinc-800 bg-[#0d131a] p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-100">{rep.label}</span>
                      <span className="font-mono text-[10px] text-zinc-500">S{rep.season} · Wk {rep.week}</span>
                    </div>
                    <p className="text-[11px] text-zinc-400">{rep.summary}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {rep.calledUpPlayers.map((cp) => (
                        <button
                          key={cp.playerId}
                          onClick={() => onOpenPlayer(cp.playerId)}
                          className={`rounded border px-2 py-1 text-[10px] ${
                            cp.injured
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                              : 'border-zinc-700 bg-[#111720] text-zinc-200 hover:border-emerald-500'
                          }`}
                        >
                          {cp.name} ({cp.nationality}) · {cp.rating.toFixed(1)}{cp.goals > 0 ? ` · ${cp.goals}G` : ''}{cp.injured ? ' · INJ' : ''}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'history' && (
        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-6">
          {state.seasonAwards.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              Complete Season {state.season} to record champions, Golden Boot winners, and breakout players here.
            </div>
          ) : (
            <div className="space-y-3">
              {state.seasonAwards.map((a) => (
                <div key={a.season} className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/60 pb-3 last:border-0 text-xs">
                  <div>
                    <div className="font-semibold text-zinc-100">
                      Season {a.season}{a.leagueName ? ` · ${a.leagueName}` : ''} — Champion: {a.championName}
                    </div>
                    <div className="text-zinc-400 mt-0.5">
                      Your Finish: #{a.userFinish} · Golden Boot: {a.goldenBootName} ({a.goldenBootGoals} goals) · Breakout: {a.breakoutPlayerName} ({a.breakoutGain})
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
