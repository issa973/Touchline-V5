import { useMemo, useState } from 'react';
import { BarChart3, Shield, Trophy, Users } from 'lucide-react';
import {
  computeCupLeagueStandings,
  getCupTieScheduleWeek,
  getCupTieStageLabel,
  groupTwoLegTies,
  isClubInCompetition,
} from '../data/competitions';
import { LEAGUES } from '../data/leagues';
import { getTacticalMatchSignature } from '../data/tacticsEngine';
import { calculateTeamTacticalRatings, getSortedStandings } from '../engine/simulation';
import type { GameState, LeagueId, Player, PlayerAttributes, Position } from '../types/game';
import { formatCurrency, getAvgRating, getOverallToneClass, getRatingToneClass } from '../utils/format';
import { ClubCrest } from './shared/ClubCrest';
import {
  AttackDefenseQuadrantSvg,
  GoalTimingChartSvg,
  PlayerRadarComparisonSvg,
  XgTrendChartSvg,
  type GoalPeriodBucket,
  type XgTrendPoint,
} from './shared/AnalysisCharts';

interface AnalysisViewProps {
  state: GameState;
  onOpenPlayer: (playerId: string) => void;
  onOpenClub: (clubId: string) => void;
}

type AnalysisTab = 'team' | 'players' | 'leagues' | 'cups';
type PlayerScope = 'club' | 'world';
type PosGroup = 'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD';
type PlayerSort = 'goals' | 'assists' | 'ga' | 'g90' | 'a90' | 'ga90' | 'rating' | 'apps' | 'cs' | 'motm' | 'value' | 'ovr';

const POS_AVG_KEY = '__POS_AVG__';

function getPosGroup(pos: Position): Exclude<PosGroup, 'ALL'> {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 'DEF';
  if (pos === 'DM' || pos === 'CM' || pos === 'AM') return 'MID';
  return 'FWD';
}

function getEffectiveMinutes(p: Player): number {
  return p.stats.minutesPlayed > 0 ? p.stats.minutesPlayed : p.stats.appearances * 90;
}

function getPer90(stat: number, p: Player): number | null {
  const mins = getEffectiveMinutes(p);
  if (mins < 90) return null;
  return (stat / mins) * 90;
}

function rankInList<T extends { id: string }>(items: T[], targetId: string): number | null {
  const idx = items.findIndex((x) => x.id === targetId);
  return idx >= 0 ? idx + 1 : null;
}

function ordinalShort(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `#${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export function AnalysisView({ state, onOpenPlayer, onOpenClub }: AnalysisViewProps) {
  const [tab, setTab] = useState<AnalysisTab>('team');
  const [xgMode, setXgMode] = useState<'attack' | 'defense'>('attack');
  const [playerScope, setPlayerScope] = useState<PlayerScope>('club');
  const [posFilter, setPosFilter] = useState<PosGroup>('ALL');
  const [playerSort, setPlayerSort] = useState<PlayerSort>('rating');
  const [selectedLeague, setSelectedLeague] = useState<LeagueId>(() => state.userLeagueId ?? 'eng-1');
  const [radarPlayerAId, setRadarPlayerAId] = useState<string>('');
  const [radarPlayerBId, setRadarPlayerBId] = useState<string>(POS_AVG_KEY);

  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const userLeagueId: LeagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';
  const userLeagueDef = LEAGUES[userLeagueId];

  const userSquad = useMemo(
    () => state.players.filter((p) => p.clubId === userClub.id && !p.isYouthProspect),
    [state.players, userClub.id],
  );

  const tacticalRatings = useMemo(
    () => calculateTeamTacticalRatings(userSquad, state.tactics, state.training?.tacticalFamiliarity ?? 72),
    [userSquad, state.tactics, state.training?.tacticalFamiliarity],
  );
  const sig = useMemo(() => getTacticalMatchSignature(state.tactics), [state.tactics]);

  // All clubs in the user's league (for real league ranks & quadrant scatter)
  const userLeagueClubs = useMemo(
    () => state.clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === userLeagueId),
    [state.clubs, userLeagueId],
  );

  const nextOpponentId = useMemo(() => {
    const nextFix = state.fixtures
      .filter(
        (f) =>
          !f.played &&
          (!f.leagueId || f.leagueId === userLeagueId) &&
          (f.homeClubId === userClub.id || f.awayClubId === userClub.id),
      )
      .sort((a, b) => a.week - b.week)[0];
    if (!nextFix) return null;
    return nextFix.homeClubId === userClub.id ? nextFix.awayClubId : nextFix.homeClubId;
  }, [state.fixtures, userLeagueId, userClub.id]);

  // Real league ranks (only computed when clubs have played matches)
  const leagueRanks = useMemo(() => {
    const playedClubs = userLeagueClubs.filter((c) => c.played > 0);
    if (playedClubs.length === 0) {
      return {
        total: userLeagueClubs.length,
        ppg: null as number | null,
        gfpg: null as number | null,
        gapg: null as number | null,
        ageYoungest: null as number | null,
      };
    }
    const byPpg = [...playedClubs].sort((a, b) => b.points / b.played - a.points / a.played || b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst));
    const byGf = [...playedClubs].sort((a, b) => b.goalsFor / b.played - a.goalsFor / a.played);
    const byGa = [...playedClubs].sort((a, b) => a.goalsAgainst / a.played - b.goalsAgainst / b.played);

    const avgAges = userLeagueClubs
      .map((c) => {
        const sq = state.players.filter((p) => p.clubId === c.id && !p.isYouthProspect);
        return { id: c.id, age: sq.length ? sq.reduce((s, p) => s + p.age, 0) / sq.length : 99 };
      })
      .sort((a, b) => a.age - b.age);

    return {
      total: userLeagueClubs.length,
      ppg: rankInList(byPpg, userClub.id),
      gfpg: rankInList(byGf, userClub.id),
      gapg: rankInList(byGa, userClub.id),
      ageYoungest: rankInList(avgAges, userClub.id),
    };
  }, [userLeagueClubs, state.players, userClub.id]);

  // Recent user played fixtures (league + domestic & European cups)
  const userPlayedFixtures = useMemo(() => {
    const leagueEntries = state.fixtures
      .filter((f) => f.played && f.result && (f.homeClubId === userClub.id || f.awayClubId === userClub.id))
      .map((f) => ({
        id: f.id,
        week: f.week,
        homeClubId: f.homeClubId,
        awayClubId: f.awayClubId,
        cupLabel: undefined as string | undefined,
        result: f.result!,
      }));

    const cupEntries = (state.cups ?? []).flatMap((cup) =>
      cup.ties
        .filter((t) => t.played && (t.homeClubId === userClub.id || t.awayClubId === userClub.id))
        .map((t) => {
          const stageLabel = t.isLeaguePhase
            ? `MD${t.matchday ?? 1}`
            : t.leg === 1
              ? 'L1'
              : t.leg === 2
                ? t.aggregateHome !== undefined && t.aggregateAway !== undefined
                  ? `L2 (${t.aggregateHome}–${t.aggregateAway} agg)`
                  : 'L2'
                : t.isNeutralVenue
                  ? 'Final'
                  : '';
          return {
            id: `cup-${cup.id}-${t.id}`,
            week: getCupTieScheduleWeek(cup, t),
            homeClubId: t.homeClubId,
            awayClubId: t.awayClubId,
            cupLabel: stageLabel ? `${cup.shortName} ${stageLabel}` : cup.shortName,
            result: {
              homeGoals: t.homeGoals ?? 0,
              awayGoals: t.awayGoals ?? 0,
              penaltiesWinnerId: t.penaltiesWinnerId,
              events: undefined as (typeof leagueEntries)[number]['result']['events'] | undefined,
              stats: undefined as (typeof leagueEntries)[number]['result']['stats'] | undefined,
            },
          };
        }),
    );

    return [...leagueEntries, ...cupEntries].sort((a, b) => b.week - a.week);
  }, [state.fixtures, state.cups, state.week, userClub.id]);

  // Matches with real populated MatchStats (excludes EMPTY_MATCH_STATS)
  const trackedStatsMatches = useMemo(() => {
    return [...userPlayedFixtures]
      .reverse()
      .filter((f) => {
        const st = f.result?.stats;
        if (!st) return false;
        return st.homeShots > 0 || st.awayShots > 0 || st.homeXg > 0 || st.awayXg > 0;
      });
  }, [userPlayedFixtures]);

  const xgTrendPoints: XgTrendPoint[] = useMemo(() => {
    return trackedStatsMatches.map((f) => {
      const isHome = f.homeClubId === userClub.id;
      const st = f.result.stats!;
      const opp = state.clubs.find((c) => c.id === (isHome ? f.awayClubId : f.homeClubId));
      return {
        id: f.id,
        week: f.week,
        label: `W${f.week}`,
        opponent: opp?.shortName ?? 'OPP',
        venue: isHome ? 'H' : 'A',
        goalsFor: isHome ? f.result.homeGoals : f.result.awayGoals,
        goalsAgainst: isHome ? f.result.awayGoals : f.result.homeGoals,
        xgFor: isHome ? st.homeXg : st.awayXg,
        xgAgainst: isHome ? st.awayXg : st.homeXg,
      };
    });
  }, [trackedStatsMatches, userClub.id, state.clubs]);

  const matchAnalytics = useMemo(() => {
    let totalXgFor = 0;
    let totalXgAgainst = 0;
    let totalGoalsForTracked = 0;
    let totalGoalsAgainstTracked = 0;
    let totalShotsFor = 0;
    let totalOnTargetFor = 0;
    let totalShotsAgainst = 0;
    let possSum = 0;

    for (const f of trackedStatsMatches) {
      const isHome = f.homeClubId === userClub.id;
      const st = f.result.stats!;
      totalXgFor += isHome ? st.homeXg : st.awayXg;
      totalXgAgainst += isHome ? st.awayXg : st.homeXg;
      totalGoalsForTracked += isHome ? f.result.homeGoals : f.result.awayGoals;
      totalGoalsAgainstTracked += isHome ? f.result.awayGoals : f.result.homeGoals;
      totalShotsFor += isHome ? st.homeShots : st.awayShots;
      totalOnTargetFor += isHome ? st.homeOnTarget : st.awayOnTarget;
      totalShotsAgainst += isHome ? st.awayShots : st.homeShots;
      possSum += isHome ? st.homePossession : st.awayPossession;
    }

    const n = trackedStatsMatches.length;
    const cleanSheets = userPlayedFixtures.filter((f) => {
      const isHome = f.homeClubId === userClub.id;
      return (isHome ? f.result.awayGoals : f.result.homeGoals) === 0;
    }).length;

    const finishingDiff = n > 0 ? totalGoalsForTracked - totalXgFor : null;
    const preventionDiff = n > 0 ? totalXgAgainst - totalGoalsAgainstTracked : null;

    return {
      trackedCount: n,
      avgXgFor: n > 0 ? totalXgFor / n : null,
      avgXgAgainst: n > 0 ? totalXgAgainst / n : null,
      avgPoss: n > 0 ? Math.round(possSum / n) : null,
      finishingDiff,
      preventionDiff,
      shotConversion: totalShotsFor > 0 ? (totalGoalsForTracked / totalShotsFor) * 100 : null,
      shotAccuracy: totalShotsFor > 0 ? (totalOnTargetFor / totalShotsFor) * 100 : null,
      xgPerShot: totalShotsFor > 0 ? totalXgFor / totalShotsFor : null,
      avgShotsFaced: n > 0 ? totalShotsAgainst / n : null,
      cleanSheetPct: userPlayedFixtures.length > 0 ? (cleanSheets / userPlayedFixtures.length) * 100 : null,
      cleanSheets,
      totalMatches: userPlayedFixtures.length,
    };
  }, [trackedStatsMatches, userPlayedFixtures, userClub.id]);

  // Goal timing breakdown from real MatchEvent logs
  const goalTiming = useMemo(() => {
    const periods: GoalPeriodBucket[] = [
      { label: "1–15'", scored: 0, conceded: 0 },
      { label: "16–30'", scored: 0, conceded: 0 },
      { label: "31–45'", scored: 0, conceded: 0 },
      { label: "46–60'", scored: 0, conceded: 0 },
      { label: "61–75'", scored: 0, conceded: 0 },
      { label: "76–90+'", scored: 0, conceded: 0 },
    ];
    let total = 0;
    let scoredTotal = 0;
    let concededTotal = 0;
    for (const f of userPlayedFixtures) {
      const evs = f.result.events;
      if (!evs || evs.length === 0) continue;
      for (const ev of evs) {
        if (ev.type !== 'goal') continue;
        const m = ev.minute ?? 0;
        const idx = m <= 15 ? 0 : m <= 30 ? 1 : m <= 45 ? 2 : m <= 60 ? 3 : m <= 75 ? 4 : 5;
        if (ev.teamId === userClub.id) {
          periods[idx].scored++;
          scoredTotal++;
        } else {
          periods[idx].conceded++;
          concededTotal++;
        }
        total++;
      }
    }
    return { periods, total, scoredTotal, concededTotal };
  }, [userPlayedFixtures, userClub.id]);

  const homeSplit = useMemo(() => {
    let w = 0, d = 0, l = 0, gf = 0, ga = 0;
    userPlayedFixtures.forEach((f) => {
      if (!f.result || f.homeClubId !== userClub.id) return;
      gf += f.result.homeGoals; ga += f.result.awayGoals;
      if (f.result.homeGoals > f.result.awayGoals) w++;
      else if (f.result.homeGoals === f.result.awayGoals) d++;
      else l++;
    });
    return { p: w + d + l, w, d, l, gf, ga };
  }, [userPlayedFixtures, userClub.id]);

  const awaySplit = useMemo(() => {
    let w = 0, d = 0, l = 0, gf = 0, ga = 0;
    userPlayedFixtures.forEach((f) => {
      if (!f.result || f.awayClubId !== userClub.id) return;
      gf += f.result.awayGoals; ga += f.result.homeGoals;
      if (f.result.awayGoals > f.result.homeGoals) w++;
      else if (f.result.awayGoals === f.result.homeGoals) d++;
      else l++;
    });
    return { p: w + d + l, w, d, l, gf, ga };
  }, [userPlayedFixtures, userClub.id]);

  // Automated Performance Analyst Insights (strictly real data)
  const analystInsights = useMemo(() => {
    const out: Array<{ tone: 'emerald' | 'sky' | 'amber' | 'rose'; text: string }> = [];
    if (userClub.played === 0 && matchAnalytics.trackedCount === 0) {
      return out;
    }

    if (matchAnalytics.finishingDiff !== null && matchAnalytics.trackedCount > 0) {
      const perGm = matchAnalytics.finishingDiff / matchAnalytics.trackedCount;
      if (perGm >= 0.25) {
        out.push({
          tone: 'emerald',
          text: `Overperforming xG by +${matchAnalytics.finishingDiff.toFixed(2)} goals (+${perGm.toFixed(2)}/gm) — clinical finishing in the box.`,
        });
      } else if (perGm <= -0.25) {
        out.push({
          tone: 'amber',
          text: `Underperforming xG by ${matchAnalytics.finishingDiff.toFixed(2)} goals (${perGm.toFixed(2)}/gm) — creating looks without converting.`,
        });
      } else {
        out.push({
          tone: 'sky',
          text: `Finishing tracks expected output closely (${matchAnalytics.finishingDiff >= 0 ? '+' : ''}${matchAnalytics.finishingDiff.toFixed(2)} vs xG across ${matchAnalytics.trackedCount} tracked matches).`,
        });
      }
    }

    if (leagueRanks.gfpg !== null && leagueRanks.gapg !== null && leagueRanks.total > 0) {
      if (leagueRanks.gfpg <= 3 && leagueRanks.gapg <= 4) {
        out.push({
          tone: 'emerald',
          text: `Complete profile in ${userLeagueDef.shortName}: ${ordinalShort(leagueRanks.gfpg)} attack (${(userClub.goalsFor / userClub.played).toFixed(2)} GF/g) paired with ${ordinalShort(leagueRanks.gapg)} defense (${(userClub.goalsAgainst / userClub.played).toFixed(2)} GA/g).`,
        });
      } else if (leagueRanks.gfpg <= 4) {
        out.push({
          tone: 'sky',
          text: `Top-tier attacking output: ${ordinalShort(leagueRanks.gfpg)} of ${leagueRanks.total} in ${userLeagueDef.shortName} (${(userClub.goalsFor / userClub.played).toFixed(2)} GF/g), defense sits ${ordinalShort(leagueRanks.gapg)}.`,
        });
      } else if (leagueRanks.gapg <= 4) {
        out.push({
          tone: 'sky',
          text: `Built on defensive discipline: ${ordinalShort(leagueRanks.gapg)} tightest backline (${(userClub.goalsAgainst / userClub.played).toFixed(2)} GA/g) while attack ranks ${ordinalShort(leagueRanks.gfpg)}.`,
        });
      } else {
        out.push({
          tone: 'amber',
          text: `Room to climb in ${userLeagueDef.shortName}: attack ranks ${ordinalShort(leagueRanks.gfpg)} and defense ranks ${ordinalShort(leagueRanks.gapg)} of ${leagueRanks.total}.`,
        });
      }
    }

    if (matchAnalytics.avgPoss !== null && matchAnalytics.xgPerShot !== null) {
      if (matchAnalytics.avgPoss >= 57) {
        out.push({
          tone: 'emerald',
          text: `Territorial control: ${matchAnalytics.avgPoss}% average possession with ${matchAnalytics.xgPerShot.toFixed(2)} xG per shot across ${matchAnalytics.trackedCount} tracked matches.`,
        });
      } else if (matchAnalytics.avgPoss <= 44) {
        out.push({
          tone: 'sky',
          text: `Direct transition profile: ${matchAnalytics.avgPoss}% average possession, averaging ${matchAnalytics.xgPerShot.toFixed(2)} xG per shot.`,
        });
      } else if (matchAnalytics.shotConversion !== null) {
        out.push({
          tone: 'sky',
          text: `Balanced ball share (${matchAnalytics.avgPoss}% avg) converting ${matchAnalytics.shotConversion.toFixed(1)}% of shots (${matchAnalytics.shotAccuracy?.toFixed(1) ?? '0.0'}% on target).`,
        });
      }
    }

    if (goalTiming.concededTotal >= 3) {
      const lateConceded = goalTiming.periods[5].conceded;
      const lateShare = Math.round((lateConceded / goalTiming.concededTotal) * 100);
      if (lateShare >= 35) {
        out.push({
          tone: 'rose',
          text: `Late-game vulnerability: ${lateShare}% of goals conceded (${lateConceded}/${goalTiming.concededTotal}) arrived after the 75th minute.`,
        });
      }
    } else if (goalTiming.scoredTotal >= 3) {
      const earlyScored = goalTiming.periods[0].scored;
      const earlyShare = Math.round((earlyScored / goalTiming.scoredTotal) * 100);
      if (earlyShare >= 30) {
        out.push({
          tone: 'emerald',
          text: `Fast starters: ${earlyShare}% of goals scored (${earlyScored}/${goalTiming.scoredTotal}) came inside the opening 15 minutes.`,
        });
      }
    }

    if (out.length < 3 && homeSplit.p >= 2 && awaySplit.p >= 2) {
      const hPpg = (homeSplit.w * 3 + homeSplit.d) / homeSplit.p;
      const aPpg = (awaySplit.w * 3 + awaySplit.d) / awaySplit.p;
      if (hPpg - aPpg >= 0.7) {
        out.push({
          tone: 'amber',
          text: `Stark venue split: averaging ${hPpg.toFixed(2)} PPG at home vs ${aPpg.toFixed(2)} PPG away.`,
        });
      }
    }

    return out.slice(0, 4);
  }, [userClub, matchAnalytics, leagueRanks, userLeagueDef.shortName, goalTiming, homeSplit, awaySplit]);

  const quadrantClubs = useMemo(
    () =>
      userLeagueClubs.map((c) => ({
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        gfpg: c.played > 0 ? c.goalsFor / c.played : 0,
        gapg: c.played > 0 ? c.goalsAgainst / c.played : 0,
        played: c.played,
        points: c.points,
        isUser: c.id === userClub.id,
        isNextOpp: c.id === nextOpponentId,
      })),
    [userLeagueClubs, userClub.id, nextOpponentId],
  );

  const nextOppClub = nextOpponentId ? state.clubs.find((c) => c.id === nextOpponentId) ?? null : null;

  const lineAverages = useMemo(() => {
    const avg = (list: Player[]) =>
      list.length ? Math.round(list.reduce((s, p) => s + p.overall, 0) / list.length) : 0;
    return [
      { label: 'Goalkeepers', val: avg(userSquad.filter((p) => p.position === 'GK')), count: userSquad.filter((p) => p.position === 'GK').length, tone: 'bg-amber-400' },
      { label: 'Defenders', val: avg(userSquad.filter((p) => ['CB', 'LB', 'RB'].includes(p.position))), count: userSquad.filter((p) => ['CB', 'LB', 'RB'].includes(p.position)).length, tone: 'bg-sky-400' },
      { label: 'Midfielders', val: avg(userSquad.filter((p) => ['DM', 'CM', 'AM'].includes(p.position))), count: userSquad.filter((p) => ['DM', 'CM', 'AM'].includes(p.position)).length, tone: 'bg-emerald-400' },
      { label: 'Forwards', val: avg(userSquad.filter((p) => ['LW', 'RW', 'ST'].includes(p.position))), count: userSquad.filter((p) => ['LW', 'RW', 'ST'].includes(p.position)).length, tone: 'bg-rose-400' },
    ];
  }, [userSquad]);

  // Player analysis pool with position filter & per-90 sorting
  const playerRows = useMemo(() => {
    const base =
      playerScope === 'club'
        ? userSquad
        : state.players.filter((p) => p.clubId && !p.isYouthProspect && p.stats.appearances > 0);
    const filtered = posFilter === 'ALL' ? base : base.filter((p) => getPosGroup(p.position) === posFilter);

    return [...filtered]
      .sort((a, b) => {
        if (playerSort === 'goals') return b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists;
        if (playerSort === 'assists') return b.stats.assists - a.stats.assists || b.stats.goals - a.stats.goals;
        if (playerSort === 'ga') return b.stats.goals + b.stats.assists - (a.stats.goals + a.stats.assists);
        if (playerSort === 'g90') return (getPer90(b.stats.goals, b) ?? -1) - (getPer90(a.stats.goals, a) ?? -1);
        if (playerSort === 'a90') return (getPer90(b.stats.assists, b) ?? -1) - (getPer90(a.stats.assists, a) ?? -1);
        if (playerSort === 'ga90')
          return (getPer90(b.stats.goals + b.stats.assists, b) ?? -1) - (getPer90(a.stats.goals + a.stats.assists, a) ?? -1);
        if (playerSort === 'apps') return b.stats.appearances - a.stats.appearances;
        if (playerSort === 'cs') return b.stats.cleanSheets - a.stats.cleanSheets;
        if (playerSort === 'motm') return b.stats.motm - a.stats.motm;
        if (playerSort === 'value') return b.marketValue - a.marketValue;
        if (playerSort === 'ovr') return b.overall - a.overall;
        return (getAvgRating(b) ?? 0) - (getAvgRating(a) ?? 0);
      })
      .slice(0, playerScope === 'club' ? 40 : 35);
  }, [playerScope, posFilter, userSquad, state.players, playerSort]);

  // Radar comparison defaults (first outfield starter vs squad position average)
  const sortedSquadForRadar = useMemo(
    () => [...userSquad].sort((a, b) => b.overall - a.overall),
    [userSquad],
  );
  const playerA = useMemo(() => {
    return (
      sortedSquadForRadar.find((p) => p.id === radarPlayerAId) ??
      sortedSquadForRadar.find((p) => p.position !== 'GK') ??
      sortedSquadForRadar[0] ??
      null
    );
  }, [sortedSquadForRadar, radarPlayerAId]);

  const radarComparisonB = useMemo(() => {
    if (!playerA) return null;
    if (radarPlayerBId === POS_AVG_KEY) {
      const grp = getPosGroup(playerA.position);
      const peers = userSquad.filter((p) => getPosGroup(p.position) === grp);
      const avgOf = (k: keyof PlayerAttributes) =>
        peers.length ? Math.round(peers.reduce((s, p) => s + (p.attributes[k] ?? 50), 0) / peers.length) : 50;
      return {
        label: `Squad ${grp} Avg (${peers.length})`,
        attrs: {
          pace: avgOf('pace'),
          shooting: avgOf('shooting'),
          passing: avgOf('passing'),
          dribbling: avgOf('dribbling'),
          defending: avgOf('defending'),
          physical: avgOf('physical'),
          vision: avgOf('vision'),
          composure: avgOf('composure'),
        },
      };
    }
    const found = sortedSquadForRadar.find((p) => p.id === radarPlayerBId) ?? sortedSquadForRadar.find((p) => p.id !== playerA.id);
    if (!found) return null;
    return { label: found.name, attrs: found.attributes };
  }, [playerA, radarPlayerBId, userSquad, sortedSquadForRadar]);

  const topScorerClub = [...userSquad].sort((a, b) => b.stats.goals - a.stats.goals)[0];
  const topAssistClub = [...userSquad].sort((a, b) => b.stats.assists - a.stats.assists)[0];
  const topRatedClub = [...userSquad].filter((p) => p.stats.appearances >= 1).sort((a, b) => (getAvgRating(b) ?? 0) - (getAvgRating(a) ?? 0))[0];
  const mostValuableClub = [...userSquad].sort((a, b) => b.marketValue - a.marketValue)[0];

  // League analysis tab
  const leagueClubs = useMemo(
    () => state.clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === selectedLeague),
    [state.clubs, selectedLeague],
  );
  const leagueTable = useMemo(() => getSortedStandings(leagueClubs), [leagueClubs]);
  const leagueClubIds = useMemo(() => new Set(leagueClubs.map((c) => c.id)), [leagueClubs]);
  const leagueTopScorers = useMemo(
    () => state.players.filter((p) => p.clubId && leagueClubIds.has(p.clubId) && p.stats.goals > 0).sort((a, b) => b.stats.goals - a.stats.goals).slice(0, 6),
    [state.players, leagueClubIds],
  );
  const leagueTopAssists = useMemo(
    () => state.players.filter((p) => p.clubId && leagueClubIds.has(p.clubId) && p.stats.assists > 0).sort((a, b) => b.stats.assists - a.stats.assists).slice(0, 6),
    [state.players, leagueClubIds],
  );
  const leagueBestAttack = [...leagueClubs].sort((a, b) => b.goalsFor - a.goalsFor).slice(0, 5);
  const leagueBestDefense = [...leagueClubs].filter((c) => c.played > 0).sort((a, b) => a.goalsAgainst / a.played - b.goalsAgainst / b.played).slice(0, 5);

  const ppg = userClub.played > 0 ? (userClub.points / userClub.played).toFixed(2) : '0.00';
  const gfpg = userClub.played > 0 ? (userClub.goalsFor / userClub.played).toFixed(2) : '0.00';
  const gapg = userClub.played > 0 ? (userClub.goalsAgainst / userClub.played).toFixed(2) : '0.00';
  const clubAvgAge = userSquad.length ? (userSquad.reduce((s, p) => s + p.age, 0) / userSquad.length).toFixed(1) : '—';
  const clubAvgFit = userSquad.length ? Math.round(userSquad.reduce((s, p) => s + p.fitness, 0) / userSquad.length) : 0;

  const finDiff = matchAnalytics.finishingDiff;
  const prevDiff = matchAnalytics.preventionDiff;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs text-zinc-400">
            Performance Intelligence · Season {state.season} · Week {state.week} · {userLeagueDef.name}
          </div>
          <h1 className="mt-0.5 font-display text-3xl font-bold tracking-wide text-zinc-100">
            Analysis Hub
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-[#0e141b] p-1">
          {(
            [
              { id: 'team', label: 'Team', icon: Shield },
              { id: 'players', label: 'Players', icon: Users },
              { id: 'leagues', label: 'Leagues', icon: BarChart3 },
              { id: 'cups', label: 'Cups & Europe', icon: Trophy },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TEAM ANALYSIS */}
      {tab === 'team' && (
        <div className="space-y-5">
          {/* KPI Strip with real League Rank context */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              {
                label: 'Points / Game',
                val: ppg,
                meta: leagueRanks.ppg ? `${ordinalShort(leagueRanks.ppg)} in League` : 'Pre-season',
                tone: 'text-emerald-400',
              },
              {
                label: 'Goals / Game',
                val: gfpg,
                meta: leagueRanks.gfpg ? `${ordinalShort(leagueRanks.gfpg)} in League` : 'Pre-season',
                tone: 'text-sky-300',
              },
              {
                label: 'Conceded / Game',
                val: gapg,
                meta: leagueRanks.gapg ? `${ordinalShort(leagueRanks.gapg)} in League` : 'Pre-season',
                tone: userClub.played > 0 && Number(gapg) <= 1.1 ? 'text-emerald-400' : 'text-amber-300',
              },
              {
                label: 'Avg xG / Match',
                val: matchAnalytics.avgXgFor !== null ? matchAnalytics.avgXgFor.toFixed(2) : '—',
                meta:
                  matchAnalytics.avgXgAgainst !== null
                    ? `vs ${matchAnalytics.avgXgAgainst.toFixed(2)} xGA`
                    : 'No tracked games',
                tone: 'text-emerald-300',
              },
              {
                label: 'Avg Possession',
                val: matchAnalytics.avgPoss !== null ? `${matchAnalytics.avgPoss}%` : '—',
                meta:
                  matchAnalytics.trackedCount > 0
                    ? `${matchAnalytics.trackedCount} tracked ${matchAnalytics.trackedCount === 1 ? 'match' : 'matches'}`
                    : 'No tracked games',
                tone: 'text-sky-300',
              },
              {
                label: 'Avg Age / FIT',
                val: `${clubAvgAge}y · ${clubAvgFit}%`,
                meta: leagueRanks.ageYoungest ? `${ordinalShort(leagueRanks.ageYoungest)} youngest` : '—',
                tone: 'text-zinc-100',
              },
            ].map((k) => (
              <div key={k.label} className="rounded-lg border border-zinc-800 bg-[#111720] p-3.5">
                <div className="text-[11px] text-zinc-500">{k.label}</div>
                <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${k.tone}`}>{k.val}</div>
                <div className="mt-0.5 text-[11px] text-zinc-400">{k.meta}</div>
              </div>
            ))}
          </div>

          {/* Primary Analytics Row: xG Trend + Attack vs Defense Quadrant */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">xG Performance &amp; Match Trend</h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {matchAnalytics.trackedCount > 0
                      ? `Real match-by-match expected vs actual output (${matchAnalytics.trackedCount} tracked)`
                      : 'Tracks real xG vs actual goals from every completed match'}
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-md border border-zinc-800 bg-[#0b1016] p-0.5">
                  <button
                    onClick={() => setXgMode('attack')}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                      xgMode === 'attack' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Attack (xG)
                  </button>
                  <button
                    onClick={() => setXgMode('defense')}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                      xgMode === 'defense' ? 'bg-rose-600/90 text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Defense (xGA)
                  </button>
                </div>
              </div>

              {/* Finishing & Prevention summary line */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-y border-zinc-800/70 py-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-400">Finishing (Goals − xG)</span>
                  {finDiff !== null ? (
                    <span className={`font-mono font-bold tabular-nums ${finDiff >= 1 ? 'text-emerald-400' : finDiff <= -1 ? 'text-amber-300' : 'text-zinc-200'}`}>
                      {finDiff >= 0 ? '+' : ''}{finDiff.toFixed(2)}{' '}
                      <span className="font-sans text-[11px] font-medium">
                        {finDiff >= 1 ? 'Clinical' : finDiff <= -1 ? 'Wasteful' : 'On Par'}
                      </span>
                    </span>
                  ) : (
                    <span className="font-mono text-zinc-500">—</span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-400">GK / Def (xGA − Conceded)</span>
                  {prevDiff !== null ? (
                    <span className={`font-mono font-bold tabular-nums ${prevDiff >= 1 ? 'text-emerald-400' : prevDiff <= -1 ? 'text-rose-400' : 'text-zinc-200'}`}>
                      {prevDiff >= 0 ? '+' : ''}{prevDiff.toFixed(2)}{' '}
                      <span className="font-sans text-[11px] font-medium">
                        {prevDiff >= 1 ? 'Resilient' : prevDiff <= -1 ? 'Leaky' : 'Expected'}
                      </span>
                    </span>
                  ) : (
                    <span className="font-mono text-zinc-500">—</span>
                  )}
                </div>
              </div>

              <XgTrendChartSvg points={xgTrendPoints} mode={xgMode} />
            </div>

            <div className="lg:col-span-5 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">Attack vs. Defense Quadrant</h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {userLeagueDef.name} · Goals scored vs conceded per game
                  </p>
                </div>
              </div>

              <AttackDefenseQuadrantSvg clubs={quadrantClubs} leagueName={userLeagueDef.name} />

              {nextOppClub && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-2.5 text-[11px]">
                  <span className="text-zinc-400">
                    Next opponent:{' '}
                    <button onClick={() => onOpenClub(nextOppClub.id)} className="font-semibold text-sky-300 hover:text-sky-200">
                      {nextOppClub.name}
                    </button>
                  </span>
                  <span className="font-mono text-zinc-300 tabular-nums">
                    {nextOppClub.played > 0
                      ? `${(nextOppClub.goalsFor / nextOppClub.played).toFixed(2)} GF/g · ${(nextOppClub.goalsAgainst / nextOppClub.played).toFixed(2)} GA/g`
                      : '0 matches played'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Shot Quality + Goal Timing + Automated Analyst Brief */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Shot Quality &amp; Goal Timing</h2>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Conversion, shot accuracy, and 15-minute goal period distribution from live match logs
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 border-y border-zinc-800/70 py-3">
                {[
                  {
                    label: 'Shot Conv.',
                    val: matchAnalytics.shotConversion !== null ? `${matchAnalytics.shotConversion.toFixed(1)}%` : '—',
                    tone: 'text-emerald-400',
                  },
                  {
                    label: 'On Target',
                    val: matchAnalytics.shotAccuracy !== null ? `${matchAnalytics.shotAccuracy.toFixed(1)}%` : '—',
                    tone: 'text-sky-300',
                  },
                  {
                    label: 'xG / Shot',
                    val: matchAnalytics.xgPerShot !== null ? matchAnalytics.xgPerShot.toFixed(2) : '—',
                    tone: 'text-cyan-300',
                  },
                  {
                    label: 'Clean Sheet',
                    val: matchAnalytics.cleanSheetPct !== null ? `${matchAnalytics.cleanSheetPct.toFixed(0)}%` : '—',
                    tone: 'text-zinc-100',
                  },
                  {
                    label: 'Shots Faced',
                    val: matchAnalytics.avgShotsFaced !== null ? `${matchAnalytics.avgShotsFaced.toFixed(1)}/g` : '—',
                    tone: 'text-amber-300',
                  },
                ].map((m) => (
                  <div key={m.label}>
                    <div className="text-[11px] text-zinc-500">{m.label}</div>
                    <div className={`mt-0.5 font-mono text-base font-bold tabular-nums ${m.tone}`}>{m.val}</div>
                  </div>
                ))}
              </div>

              <GoalTimingChartSvg periods={goalTiming.periods} totalGoalsEvents={goalTiming.total} />
            </div>

            <div className="lg:col-span-5 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Performance Analyst Brief</h2>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Automated takeaways from live season results &amp; match events
                </p>
              </div>
              {analystInsights.length === 0 ? (
                <div className="flex h-[200px] items-center justify-center rounded-md border border-dashed border-zinc-800 bg-[#0b1016] px-4 text-center text-xs text-zinc-500">
                  Complete your opening match to generate live tactical and finishing takeaways.
                </div>
              ) : (
                <ul className="divide-y divide-zinc-800/70">
                  {analystInsights.map((ins, i) => (
                    <li key={i} className="py-3 first:pt-1 last:pb-0 text-xs leading-relaxed text-zinc-200 flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 font-mono text-[11px] font-bold shrink-0 ${
                          ins.tone === 'emerald'
                            ? 'text-emerald-400'
                            : ins.tone === 'sky'
                              ? 'text-sky-400'
                              : ins.tone === 'rose'
                                ? 'text-rose-400'
                                : 'text-amber-400'
                        }`}
                      >
                        0{i + 1}
                      </span>
                      <span>{ins.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Tactical Profile + Squad Lines & Home/Away Splits */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">Tactical Output Profile</h2>
                  <p className="text-[11px] text-zinc-400">{sig.name} · {state.tactics.formation} · {sig.shortTag}</p>
                </div>
              </div>
              {[
                { label: 'Possession Control', val: tacticalRatings.possessionControl, color: 'bg-emerald-500' },
                { label: 'Build-Up Security', val: tacticalRatings.buildupSecurity, color: 'bg-sky-500' },
                { label: 'Pressing Efficiency', val: tacticalRatings.pressingEfficiency, color: 'bg-amber-400' },
                { label: 'Counter-Attack Threat', val: tacticalRatings.counterThreat, color: 'bg-cyan-400' },
                { label: 'Set-Piece Threat', val: tacticalRatings.setPieceThreat, color: 'bg-indigo-400' },
                { label: 'Style Error Risk', val: tacticalRatings.styleErrorsRisk, color: 'bg-rose-500' },
                { label: 'Foul Risk', val: tacticalRatings.foulRisk, color: 'bg-orange-400' },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300">{row.label}</span>
                    <span className="font-mono font-semibold text-zinc-100 tabular-nums">{row.val}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${Math.min(100, Math.max(4, row.val))}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-3">
                <h2 className="text-sm font-semibold text-zinc-100">Squad Line Strength</h2>
                {lineAverages.map((ln) => (
                  <div key={ln.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">
                        {ln.label} <span className="text-zinc-500">({ln.count})</span>
                      </span>
                      <span className={`font-mono font-bold tabular-nums ${getOverallToneClass(ln.val)}`}>{ln.val} OVR</span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                      <div className={`h-full rounded-full ${ln.tone}`} style={{ width: `${Math.min(100, ln.val)}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { title: 'Home Record', s: homeSplit },
                  { title: 'Away Record', s: awaySplit },
                ].map(({ title, s }) => (
                  <div key={title} className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-1.5">
                    <div className="text-xs font-semibold text-zinc-300">{title}</div>
                    <div className="font-mono text-base font-bold text-zinc-100 tabular-nums">
                      {s.w}W – {s.d}D – {s.l}L
                    </div>
                    <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                      GF {s.gf} · GA {s.ga} · GD {s.gf - s.ga >= 0 ? `+${s.gf - s.ga}` : s.gf - s.ga}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Results Table */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="border-b border-zinc-800 px-5 py-3">
              <h2 className="text-xs font-semibold text-zinc-200">
                Recent Match Log · {userPlayedFixtures.length} played
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-[11px] text-zinc-500">
                    <th className="px-4 py-2 text-left font-medium">Wk</th>
                    <th className="px-2 py-2 text-left font-medium">Venue</th>
                    <th className="px-2 py-2 text-left font-medium">Opponent</th>
                    <th className="px-2 py-2 text-center font-medium">Score</th>
                    <th className="px-2 py-2 text-right font-medium">xG</th>
                    <th className="px-2 py-2 text-right font-medium">Poss</th>
                    <th className="px-4 py-2 text-right font-medium">Shots (OT)</th>
                  </tr>
                </thead>
                <tbody>
                  {userPlayedFixtures.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-zinc-500">
                        No completed matches yet this season.
                      </td>
                    </tr>
                  ) : (
                    userPlayedFixtures.slice(0, 12).map((f) => {
                      const isHome = f.homeClubId === userClub.id;
                      const opp = state.clubs.find((c) => c.id === (isHome ? f.awayClubId : f.homeClubId));
                      const res = f.result!;
                      const ug = isHome ? res.homeGoals : res.awayGoals;
                      const og = isHome ? res.awayGoals : res.homeGoals;
                      const penWon = Boolean(res.penaltiesWinnerId && res.penaltiesWinnerId === userClub.id && ug === og);
                      const penLost = Boolean(res.penaltiesWinnerId && res.penaltiesWinnerId !== userClub.id && ug === og);
                      const hasStats = res.stats && (res.stats.homeShots > 0 || res.stats.awayShots > 0 || res.stats.homeXg > 0);
                      const xg = hasStats ? `${(isHome ? res.stats!.homeXg : res.stats!.awayXg).toFixed(2)} – ${(isHome ? res.stats!.awayXg : res.stats!.homeXg).toFixed(2)}` : '—';
                      const poss = hasStats ? `${isHome ? res.stats!.homePossession : res.stats!.awayPossession}%` : '—';
                      const shots = hasStats ? `${isHome ? res.stats!.homeShots : res.stats!.awayShots} (${isHome ? res.stats!.homeOnTarget : res.stats!.awayOnTarget})` : '—';
                      return (
                        <tr key={f.id} className="border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/30">
                          <td className="px-4 py-2 font-mono text-zinc-400">
                            W{f.week}
                            {f.cupLabel && <span className="ml-1.5 text-sky-400">· {f.cupLabel}</span>}
                          </td>
                          <td className="px-2 py-2 font-mono text-zinc-400">{isHome ? 'H' : 'A'}</td>
                          <td className="px-2 py-2 font-medium text-zinc-100">
                            {opp ? (
                              <button onClick={() => onOpenClub(opp.id)} className="hover:text-emerald-400">
                                {opp.name}
                              </button>
                            ) : 'Opponent'}
                          </td>
                          <td className="px-2 py-2 text-center font-mono font-bold tabular-nums">
                            <span className={ug > og || penWon ? 'text-emerald-400' : ug === og && !penLost ? 'text-zinc-200' : 'text-rose-400'}>
                              {ug} – {og}{res.penaltiesWinnerId && ug === og ? ' (P)' : ''}
                            </span>
                          </td>
                          <td className="px-2 py-2 text-right font-mono text-zinc-300 tabular-nums">{xg}</td>
                          <td className="px-2 py-2 text-right font-mono text-zinc-300 tabular-nums">{poss}</td>
                          <td className="px-4 py-2 text-right font-mono text-zinc-300 tabular-nums">{shots}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PLAYERS ANALYSIS */}
      {tab === 'players' && (
        <div className="space-y-4">
          {/* Top Club Performers */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Top Scorer', p: topScorerClub, stat: topScorerClub ? `${topScorerClub.stats.goals} goals` : '—', tone: 'text-emerald-400' },
              { label: 'Top Creator', p: topAssistClub, stat: topAssistClub ? `${topAssistClub.stats.assists} assists` : '—', tone: 'text-sky-300' },
              { label: 'Highest Rated', p: topRatedClub, stat: topRatedClub && getAvgRating(topRatedClub) !== null ? `${getAvgRating(topRatedClub)!.toFixed(2)} avg` : '—', tone: 'text-amber-300' },
              { label: 'Most Valuable', p: mostValuableClub, stat: mostValuableClub ? formatCurrency(mostValuableClub.marketValue) : '—', tone: 'text-zinc-100' },
            ].map((card) => (
              <button
                key={card.label}
                disabled={!card.p}
                onClick={() => card.p && onOpenPlayer(card.p.id)}
                className="text-left rounded-lg border border-zinc-800 bg-[#111720] p-4 hover:border-emerald-500/45 transition-colors disabled:opacity-60"
              >
                <div className="text-[11px] text-zinc-500">{card.label}</div>
                <div className="mt-1 truncate text-sm font-semibold text-zinc-100">{card.p?.name ?? '—'}</div>
                <div className={`mt-0.5 font-mono text-xs font-bold tabular-nums ${card.tone}`}>{card.stat}</div>
              </button>
            ))}
          </div>

          {/* 2-Player Radar Comparison (SVG) */}
          {playerA && radarComparisonB && (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">Player Radar Comparison</h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Compare any two squad players or benchmark against the squad position average
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={playerA.id}
                    onChange={(e) => setRadarPlayerAId(e.target.value)}
                    aria-label="Select first player"
                    className="rounded-md border border-emerald-500/40 bg-[#0b1016] px-2.5 py-1.5 text-xs text-zinc-100"
                  >
                    {sortedSquadForRadar.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.position} · {p.overall})
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-zinc-500">vs</span>
                  <select
                    value={radarPlayerBId}
                    onChange={(e) => setRadarPlayerBId(e.target.value)}
                    aria-label="Select comparison player or position average"
                    className="rounded-md border border-sky-500/40 bg-[#0b1016] px-2.5 py-1.5 text-xs text-zinc-100"
                  >
                    <option value={POS_AVG_KEY}>Squad {getPosGroup(playerA.position)} Average</option>
                    {sortedSquadForRadar
                      .filter((p) => p.id !== playerA.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.position} · {p.overall})
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <PlayerRadarComparisonSvg
                nameA={playerA.name}
                attrsA={playerA.attributes}
                nameB={radarComparisonB.label}
                attrsB={radarComparisonB.attrs}
              />
            </div>
          )}

          {/* Controls: Scope + Position Filter + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#111720] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                <button
                  onClick={() => setPlayerScope('club')}
                  className={`rounded px-3 py-1 text-xs font-semibold whitespace-nowrap ${playerScope === 'club' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}
                >
                  My Club
                </button>
                <button
                  onClick={() => setPlayerScope('world')}
                  className={`rounded px-3 py-1 text-xs font-semibold whitespace-nowrap ${playerScope === 'world' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}
                >
                  World Leaders
                </button>
              </div>
              <div className="flex items-center gap-1 rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as PosGroup[]).map((g) => (
                  <button
                    key={g}
                    onClick={() => setPosFilter(g)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                      posFilter === g ? 'bg-sky-600/90 text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <select
              value={playerSort}
              onChange={(e) => setPlayerSort(e.target.value as PlayerSort)}
              className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-200"
            >
              <option value="rating">Sort: Average Rating</option>
              <option value="ga90">Sort: G+A / 90</option>
              <option value="g90">Sort: Goals / 90</option>
              <option value="a90">Sort: Assists / 90</option>
              <option value="goals">Sort: Goals</option>
              <option value="assists">Sort: Assists</option>
              <option value="ga">Sort: Goals + Assists</option>
              <option value="cs">Sort: Clean Sheets</option>
              <option value="motm">Sort: MOTM</option>
              <option value="apps">Sort: Appearances</option>
              <option value="ovr">Sort: Overall</option>
              <option value="value">Sort: Market Value</option>
            </select>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-[11px] text-zinc-500">
                    <th className="px-4 py-2.5 text-left font-medium">Player</th>
                    <th className="px-2 py-2.5 text-left font-medium">Pos</th>
                    {playerScope === 'world' && <th className="px-2 py-2.5 text-left font-medium">Club</th>}
                    <th className="px-2 py-2.5 text-right font-medium">OVR</th>
                    <th className="px-2 py-2.5 text-right font-medium">Apps</th>
                    <th className="px-2 py-2.5 text-right font-medium">G</th>
                    <th className="px-2 py-2.5 text-right font-medium">A</th>
                    <th className="px-2 py-2.5 text-right font-medium">G/90</th>
                    <th className="px-2 py-2.5 text-right font-medium">A/90</th>
                    <th className="px-2 py-2.5 text-right font-medium">G+A/90</th>
                    <th className="px-2 py-2.5 text-right font-medium">CS</th>
                    <th className="px-2 py-2.5 text-center font-medium">Form</th>
                    <th className="px-4 py-2.5 text-right font-medium">Avg</th>
                  </tr>
                </thead>
                <tbody>
                  {playerRows.length === 0 ? (
                    <tr>
                      <td colSpan={playerScope === 'world' ? 13 : 12} className="py-8 text-center text-zinc-500">
                        No matching players with data for this filter yet.
                      </td>
                    </tr>
                  ) : (
                    playerRows.map((p) => {
                      const avg = getAvgRating(p);
                      const pClub = state.clubs.find((c) => c.id === p.clubId);
                      const g90 = getPer90(p.stats.goals, p);
                      const a90 = getPer90(p.stats.assists, p);
                      const ga90 = getPer90(p.stats.goals + p.stats.assists, p);
                      const recentForm = (p.form ?? []).slice(-5);
                      return (
                        <tr key={p.id} className="border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/30">
                          <td className="px-4 py-2">
                            <button onClick={() => onOpenPlayer(p.id)} className="font-medium text-zinc-100 hover:text-emerald-400 whitespace-nowrap">
                              {p.name}
                            </button>
                          </td>
                          <td className="px-2 py-2 font-mono text-zinc-400">{p.position}</td>
                          {playerScope === 'world' && (
                            <td className="px-2 py-2 text-zinc-400 truncate max-w-[120px]">{pClub?.shortName ?? '—'}</td>
                          )}
                          <td className={`px-2 py-2 text-right font-mono font-semibold tabular-nums ${getOverallToneClass(p.overall)}`}>{p.overall}</td>
                          <td className="px-2 py-2 text-right font-mono text-zinc-300 tabular-nums">{p.stats.appearances}</td>
                          <td className="px-2 py-2 text-right font-mono text-emerald-400 font-semibold tabular-nums">{p.stats.goals}</td>
                          <td className="px-2 py-2 text-right font-mono text-sky-300 tabular-nums">{p.stats.assists}</td>
                          <td className="px-2 py-2 text-right font-mono text-zinc-200 tabular-nums">
                            {g90 !== null ? g90.toFixed(2) : '—'}
                          </td>
                          <td className="px-2 py-2 text-right font-mono text-zinc-300 tabular-nums">
                            {a90 !== null ? a90.toFixed(2) : '—'}
                          </td>
                          <td className="px-2 py-2 text-right font-mono font-semibold text-cyan-300 tabular-nums">
                            {ga90 !== null ? ga90.toFixed(2) : '—'}
                          </td>
                          <td className="px-2 py-2 text-right font-mono text-zinc-300 tabular-nums">{p.stats.cleanSheets}</td>
                          <td className="px-2 py-2">
                            {recentForm.length === 0 ? (
                              <div className="text-center text-zinc-600">—</div>
                            ) : (
                              <div className="flex items-end justify-center gap-0.5 h-4" title={`Recent ratings: ${recentForm.map((r) => r.toFixed(1)).join(', ')}`}>
                                {recentForm.map((r, idx) => {
                                  const hPct = Math.max(20, Math.min(100, Math.round(((r - 5.2) / 3.8) * 100)));
                                  const col = r >= 7.4 ? 'bg-emerald-400' : r >= 6.6 ? 'bg-sky-400' : 'bg-amber-400';
                                  return <span key={idx} className={`w-1.5 rounded-[1px] ${col}`} style={{ height: `${hPct}%` }} />;
                                })}
                              </div>
                            )}
                          </td>
                          <td className={`px-4 py-2 text-right font-mono font-semibold tabular-nums ${avg ? getRatingToneClass(avg) : 'text-zinc-500'}`}>
                            {avg !== null ? avg.toFixed(2) : '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* LEAGUES ANALYSIS */}
      {tab === 'leagues' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#111720] p-2.5">
            {(Object.keys(LEAGUES) as LeagueId[]).map((lid) => (
              <button
                key={lid}
                onClick={() => setSelectedLeague(lid)}
                className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  selectedLeague === lid ? 'bg-emerald-600 text-white' : 'bg-[#0b0f14] text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {LEAGUES[lid].name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Best Attacks & Defenses */}
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
              <h3 className="text-xs font-semibold text-emerald-400">Most Prolific Attacks</h3>
              {leagueBestAttack.map((c, idx) => (
                <button key={c.id} onClick={() => onOpenClub(c.id)} className="flex w-full items-center justify-between text-xs py-1 hover:bg-zinc-800/30 px-2 rounded">
                  <span className="flex items-center gap-2.5">
                    <span className="w-4 font-mono text-zinc-500">{idx + 1}</span>
                    <ClubCrest club={c} size="sm" />
                    <span className="font-medium text-zinc-100">{c.name}</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">{c.goalsFor} GF</span>
                </button>
              ))}
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
              <h3 className="text-xs font-semibold text-sky-400">Tightest Defenses</h3>
              {leagueBestDefense.length === 0 ? (
                <div className="text-xs text-zinc-500 py-4">No matches completed in this league yet.</div>
              ) : (
                leagueBestDefense.map((c, idx) => (
                  <button key={c.id} onClick={() => onOpenClub(c.id)} className="flex w-full items-center justify-between text-xs py-1 hover:bg-zinc-800/30 px-2 rounded">
                    <span className="flex items-center gap-2.5">
                      <span className="w-4 font-mono text-zinc-500">{idx + 1}</span>
                      <ClubCrest club={c} size="sm" />
                      <span className="font-medium text-zinc-100">{c.name}</span>
                    </span>
                    <span className="font-mono font-bold text-sky-300 tabular-nums">
                      {c.goalsAgainst} GA ({(c.goalsAgainst / Math.max(1, c.played)).toFixed(2)}/g)
                    </span>
                  </button>
                ))
              )}
            </div>

            {/* Golden Boot & Playmaker Race */}
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-amber-300">Golden Boot Race</h3>
              {leagueTopScorers.length === 0 ? (
                <div className="text-xs text-zinc-500 py-4">No goals logged yet.</div>
              ) : (
                leagueTopScorers.map((p, idx) => (
                  <button key={p.id} onClick={() => onOpenPlayer(p.id)} className="flex w-full items-center justify-between text-xs py-1 px-2 rounded hover:bg-zinc-800/30">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-4 font-mono text-zinc-500">{idx + 1}</span>
                      <span className="font-medium text-zinc-100 truncate">{p.name}</span>
                      <span className="text-[10px] text-zinc-500">{state.clubs.find((c) => c.id === p.clubId)?.shortName}</span>
                    </span>
                    <span className="font-mono font-bold text-emerald-400 tabular-nums">{p.stats.goals}G</span>
                  </button>
                ))
              )}
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-cyan-300">Top Playmakers</h3>
              {leagueTopAssists.length === 0 ? (
                <div className="text-xs text-zinc-500 py-4">No assists logged yet.</div>
              ) : (
                leagueTopAssists.map((p, idx) => (
                  <button key={p.id} onClick={() => onOpenPlayer(p.id)} className="flex w-full items-center justify-between text-xs py-1 px-2 rounded hover:bg-zinc-800/30">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-4 font-mono text-zinc-500">{idx + 1}</span>
                      <span className="font-medium text-zinc-100 truncate">{p.name}</span>
                      <span className="text-[10px] text-zinc-500">{state.clubs.find((c) => c.id === p.clubId)?.shortName}</span>
                    </span>
                    <span className="font-mono font-bold text-sky-300 tabular-nums">{p.stats.assists}A</span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Compact Table Snapshot */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4">
            <h3 className="text-xs font-semibold text-zinc-300 mb-3">
              {LEAGUES[selectedLeague].name} Top 6 Snapshot
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {leagueTable.slice(0, 6).map((c, idx) => (
                <button key={c.id} onClick={() => onOpenClub(c.id)} className="flex items-center justify-between rounded-md border border-zinc-800/80 bg-[#0b1118] px-3 py-2 text-xs hover:border-emerald-500/40">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="w-4 font-mono font-bold text-zinc-400">{idx + 1}</span>
                    <ClubCrest club={c} size="sm" />
                    <span className="truncate font-medium text-zinc-100">{c.shortName}</span>
                  </span>
                  <span className="font-mono text-zinc-300 tabular-nums">
                    <strong className="text-emerald-400">{c.points}</strong> pts ({c.played}P)
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CUPS & EUROPE ANALYSIS */}
      {tab === 'cups' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(state.cups ?? []).length === 0 ? (
              <div className="md:col-span-2 rounded-lg border border-zinc-800 bg-[#111720] p-8 text-center text-xs text-zinc-500">
                No active cup competitions generated yet.
              </div>
            ) : (
              (state.cups ?? []).map((cup) => {
                const ties = cup.ties ?? [];
                const lp = cup.leaguePhase;
                const isLeaguePhaseActive = cup.phase === 'league' && !!lp;
                const lpStandings = isLeaguePhaseActive ? computeCupLeagueStandings(cup, state.clubs) : [];
                const userLpRank = lpStandings.findIndex((r) => r.clubId === userClub.id);
                const lpCurrentMd = lp
                  ? Math.min(lp.totalMatchdays, Math.max(1, lp.currentMatchday))
                  : 1;
                const activeRoundName = isLeaguePhaseActive
                  ? `League Phase · MD ${lpCurrentMd}/${lp!.totalMatchdays}`
                  : (cup.roundNames?.[cup.currentRoundIndex] ?? 'Active');
                const activeLpTies = isLeaguePhaseActive
                  ? ties.filter((t) => t.isLeaguePhase && t.matchday === lpCurrentMd)
                  : [];
                const activeKoTies = !isLeaguePhaseActive
                  ? ties.filter((t) => !t.isLeaguePhase && t.roundIndex === cup.currentRoundIndex)
                  : [];
                const groupedKoTies = groupTwoLegTies(activeKoTies);
                const userInComp = isClubInCompetition(cup, userClub.id);
                const champ = cup.championClubId ? state.clubs.find((c) => c.id === cup.championClubId) : null;
                const statusLabel = cup.userEliminated
                  ? 'Eliminated'
                  : !userInComp
                    ? 'Not In'
                    : isLeaguePhaseActive && userLpRank >= 0
                      ? `#${userLpRank + 1} / ${lp!.teamIds.length}`
                      : champ?.id === userClub.id
                        ? 'Champion'
                        : 'In Draw';
                const stageCountLabel = lp ? 'Stages' : 'Rounds';
                const stageCountValue = lp
                  ? `LP + ${cup.roundNames?.length ?? 0} KO`
                  : `${cup.roundNames?.length ?? 0}`;
                return (
                  <div key={cup.id} className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-sky-400 font-semibold">
                          {cup.id === 'ucl' || cup.id === 'uel' || cup.id === 'uecl' ? 'European Competition' : 'Domestic Cup'}
                          {cup.twoLeggedKnockouts ? ' · 2-Leg KO' : ''}
                        </div>
                        <h3 className="text-base font-bold text-zinc-100">{cup.name}</h3>
                      </div>
                      <span className={`text-[11px] font-semibold text-right ${champ ? 'text-amber-300' : 'text-emerald-300'}`}>
                        {champ ? `Winner: ${champ.shortName}` : activeRoundName}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                      <div className="rounded border border-zinc-800 bg-[#0b1118] py-2">
                        <div className="text-[10px] text-zinc-500">{stageCountLabel}</div>
                        <div className="font-mono font-bold text-zinc-100 tabular-nums">{stageCountValue}</div>
                      </div>
                      <div className="rounded border border-zinc-800 bg-[#0b1118] py-2">
                        <div className="text-[10px] text-zinc-500">Current</div>
                        <div className="font-mono font-bold text-sky-300 truncate px-1">
                          {champ ? 'Done' : isLeaguePhaseActive ? `MD ${lpCurrentMd}/${lp!.totalMatchdays}` : activeRoundName}
                        </div>
                      </div>
                      <div className="rounded border border-zinc-800 bg-[#0b1118] py-2">
                        <div className="text-[10px] text-zinc-500">Your Status</div>
                        <div className={`font-mono font-bold ${cup.userEliminated ? 'text-rose-400' : userInComp ? 'text-emerald-400' : 'text-zinc-500'}`}>
                          {statusLabel}
                        </div>
                      </div>
                    </div>
                    {isLeaguePhaseActive && activeLpTies.length > 0 && (
                      <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                        {activeLpTies.slice(0, 6).map((tie) => {
                          const h = state.clubs.find((c) => c.id === tie.homeClubId);
                          const a = state.clubs.find((c) => c.id === tie.awayClubId);
                          return (
                            <div key={tie.id} className="flex items-center justify-between rounded bg-[#0b1118] px-2.5 py-1.5 text-[11px]">
                              <span className={`truncate ${tie.played && (tie.homeGoals ?? 0) > (tie.awayGoals ?? 0) ? 'font-semibold text-emerald-300' : 'text-zinc-200'}`}>
                                {h?.shortName ?? tie.homeClubId}
                              </span>
                              <span className="font-mono font-bold text-zinc-300 px-2 tabular-nums">
                                {tie.played ? `${tie.homeGoals ?? 0}–${tie.awayGoals ?? 0}` : getCupTieStageLabel(tie)}
                              </span>
                              <span className={`truncate text-right ${tie.played && (tie.awayGoals ?? 0) > (tie.homeGoals ?? 0) ? 'font-semibold text-emerald-300' : 'text-zinc-200'}`}>
                                {a?.shortName ?? tie.awayClubId}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {!isLeaguePhaseActive && activeKoTies.length > 0 && (
                      <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                        {groupedKoTies.length > 0
                          ? groupedKoTies.slice(0, 6).map((pair) => {
                              const h = state.clubs.find((c) => c.id === pair.teamAId);
                              const a = state.clubs.find((c) => c.id === pair.teamBId);
                              const leg1 = pair.leg1;
                              const leg2 = pair.leg2;
                              const scoreText = pair.leg1Done || pair.leg2Done
                                ? `${pair.teamAAgg}–${pair.teamBAgg} agg`
                                : 'vs (2L)';
                              return (
                                <div key={pair.pairId} className="rounded bg-[#0b1118] px-2.5 py-1.5 text-[11px] space-y-0.5">
                                  <div className="flex items-center justify-between">
                                    <span className={`truncate ${pair.winnerId === pair.teamAId ? 'font-semibold text-emerald-300' : 'text-zinc-200'}`}>
                                      {h?.shortName ?? pair.teamAId}{pair.penaltiesWinnerId === pair.teamAId ? ' (P)' : ''}
                                    </span>
                                    <span className="font-mono font-bold text-zinc-300 px-2 tabular-nums">
                                      {scoreText}
                                    </span>
                                    <span className={`truncate text-right ${pair.winnerId === pair.teamBId ? 'font-semibold text-emerald-300' : 'text-zinc-200'}`}>
                                      {pair.penaltiesWinnerId === pair.teamBId ? '(P) ' : ''}{a?.shortName ?? pair.teamBId}
                                    </span>
                                  </div>
                                  {(pair.leg1Done || pair.leg2Done) && (
                                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 tabular-nums">
                                      <span>L1: {pair.leg1Done ? `${leg1.homeGoals ?? 0}–${leg1.awayGoals ?? 0}` : '—'}</span>
                                      <span>L2: {pair.leg2Done && leg2 ? `${leg2.awayGoals ?? 0}–${leg2.homeGoals ?? 0}` : '—'}</span>
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          : activeKoTies.slice(0, 6).map((tie) => {
                              const h = state.clubs.find((c) => c.id === tie.homeClubId);
                              const a = state.clubs.find((c) => c.id === tie.awayClubId);
                              return (
                                <div key={tie.id} className="flex items-center justify-between rounded bg-[#0b1118] px-2.5 py-1.5 text-[11px]">
                                  <span className={`truncate ${tie.played && tie.winnerId === tie.homeClubId ? 'font-semibold text-emerald-300' : 'text-zinc-200'}`}>
                                    {h?.shortName ?? tie.homeClubId}{tie.played && tie.penaltiesWinnerId === tie.homeClubId ? ' (P)' : ''}
                                  </span>
                                  <span className="font-mono font-bold text-zinc-300 px-2 tabular-nums">
                                    {tie.played ? `${tie.homeGoals ?? 0}–${tie.awayGoals ?? 0}` : tie.isNeutralVenue ? 'Final' : 'vs'}
                                  </span>
                                  <span className={`truncate text-right ${tie.played && tie.winnerId === tie.awayClubId ? 'font-semibold text-emerald-300' : 'text-zinc-200'}`}>
                                    {tie.played && tie.penaltiesWinnerId === tie.awayClubId ? '(P) ' : ''}{a?.shortName ?? tie.awayClubId}
                                  </span>
                                </div>
                              );
                            })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Competition Winners History */}
          {(state.competitionHistory ?? []).length > 0 && (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-zinc-300">Past Champions Archive</h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(state.competitionHistory ?? []).slice(0, 12).map((ch, i) => (
                  <div key={i} className="rounded border border-zinc-800/80 bg-[#0b1118] px-3 py-2 text-xs">
                    <div className="text-[10px] text-zinc-500 font-mono">S{ch.season} · {ch.competitionName}</div>
                    <div className="font-semibold text-amber-300">{ch.championName}</div>
                    {ch.runnerUpName && <div className="text-[10px] text-zinc-500">Runner-up: {ch.runnerUpName}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
