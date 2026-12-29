import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowRight,
  ArrowUpCircle,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Flame,
  Globe,
  Medal,
  ShieldAlert,
  Sparkles,
  Star,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { calculateFfpStatus, computeCupLeagueStandings, isClubInCompetition } from '../../data/competitions';
import { LEAGUES } from '../../data/leagues';
import { computeClubReputationDelta, computeRepDelta, getSortedStandings, ordinal } from '../../engine/simulation';
import type { ActiveTab, Club, CupCompetition, FfpStatus, GameState, Player } from '../../types/game';
import { formatCurrency, getAvgRating, getSeasonLabel } from '../../utils/format';
import { ClubCrest } from './ClubCrest';
import { PlayerAvatar } from './PlayerAvatar';

export type SeasonOutcomeKind = 'champions' | 'promoted' | 'ucl' | 'uel' | 'uecl' | 'mid-table' | 'relegated';

export type BoardGrade = 'A+' | 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'D' | 'F';

export interface CupSummary {
  cupId: CupCompetition['id'];
  name: string;
  shortName: string;
  stageLabel: string;
  isWinner: boolean;
  isRunnerUp: boolean;
  prizeM: number;
  matchesWon: number;
  matchesPlayed: number;
}

export interface AwardWinnerCardData {
  player: Player;
  avgRating: number | null;
  appearances: number;
  goals: number;
  assists: number;
  motm: number;
  ovrGrowth: number;
  isBreakout: boolean;
  statLabel: string;
  statValue: string;
}

export interface BiggestWinInfo {
  scoreText: string;
  opponentName: string;
  venue: 'H' | 'A';
  week: number;
  goalDiff: number;
}

export interface SeasonReviewData {
  season: number;
  nextSeason: number;
  seasonLabel: string;
  nextSeasonLabel: string;
  userClub: Club;
  leagueName: string;
  division: 1 | 2;
  rank: number;
  totalClubs: number;
  expectedRank: number;
  record: {
    played: number;
    won: number;
    drawn: number;
    lost: number;
    points: number;
    goalsFor: number;
    goalsAgainst: number;
    gd: number;
  };
  outcome: SeasonOutcomeKind;
  headline: string;
  subheadline: string;
  badgeLabel: string;
  euroSpot: 'ucl' | 'uel' | 'uecl' | null;
  trophiesThisSeason: string[];
  domesticCupSummary: CupSummary | null;
  euroCupSummary: CupSummary | null;
  boardVerdict: {
    grade: BoardGrade;
    summary: string;
    expectedLabel: string;
    boardConfidence: number;
    isAtRisk: boolean;
    managerRepBefore: number;
    managerRepDelta: number;
    managerRepAfter: number;
    clubRepBefore: number;
    clubRepDelta: number;
    clubRepAfter: number;
  };
  awards: {
    playerOfTheSeason: AwardWinnerCardData | null;
    topScorer: AwardWinnerCardData | null;
    topPlaymaker: AwardWinnerCardData | null;
    youngPlayer: AwardWinnerCardData | null;
  };
  highlights: {
    goalsFor: number;
    goalsAgainst: number;
    cleanSheets: number;
    winPct: number;
    homeRecord: { won: number; drawn: number; lost: number };
    awayRecord: { won: number; drawn: number; lost: number };
    biggestWin: BiggestWinInfo | null;
    bestUnbeatenRun: number;
  };
  rolloverPreview: {
    leaguePrizeM: number;
    promotionBonusM: number;
    cupPayoutsM: number;
    totalIncomingRolloverM: number;
    cashBalanceM: number;
    ffp: FfpStatus;
    expiringContractsCount: number;
    preContractLeavingCount: number;
    expiringNames: string[];
    youthIntakeReady: boolean;
  };
  jobOffersCount: number;
}

function clampSafe(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function computeBoardGrade(input: {
  outcome: SeasonOutcomeKind;
  division: 1 | 2;
  rank: number;
  expectedRank: number;
  totalClubs: number;
  trophiesCount: number;
  boardConfidence: number;
}): { grade: BoardGrade; summary: string } {
  const { outcome, division, rank, expectedRank, totalClubs, trophiesCount, boardConfidence } = input;
  const diff = expectedRank - rank; // positive = exceeded expectations

  if (outcome === 'champions') {
    if (division === 1 && (trophiesCount >= 2 || diff >= 2)) {
      return { grade: 'A+', summary: 'Historic, unforgettable campaign that surpassed every board ambition.' };
    }
    if (division === 1) {
      return { grade: 'A+', summary: 'Champions of the division — the board is ecstatic with the title triumph.' };
    }
    return { grade: 'A+', summary: 'Title-winning promotion back to the top flight exceeded all targets.' };
  }
  if (outcome === 'promoted') {
    return diff >= 2
      ? { grade: 'A+', summary: 'Surprise promotion ahead of schedule — tremendous work in the dugout.' }
      : { grade: 'A', summary: 'Promotion secured. The board applauds a decisive campaign.' };
  }
  if (outcome === 'relegated') {
    if (expectedRank <= Math.ceil(totalClubs * 0.65)) {
      return { grade: 'F', summary: 'Catastrophic relegation well below pre-season expectations.' };
    }
    return { grade: 'D', summary: 'Relegation hurts, though survival was always going to be a tough fight.' };
  }

  let score = 72 + diff * 4.5 + trophiesCount * 8 + (boardConfidence - 60) * 0.2;
  if (outcome === 'ucl') score += 9;
  else if (outcome === 'uel') score += 4;
  else if (outcome === 'uecl') score += 1.5;

  if (score >= 95) return { grade: 'A+', summary: 'Sensational overachievement across the campaign.' };
  if (score >= 88) return { grade: 'A', summary: 'Strong season well ahead of pre-season targets.' };
  if (score >= 82) return { grade: 'A-', summary: 'Very impressive campaign that kept the board delighted.' };
  if (score >= 76) return { grade: 'B+', summary: 'Exceeded expectations with consistent performances.' };
  if (score >= 70) return { grade: 'B', summary: 'Solid campaign that met the club’s core objectives.' };
  if (score >= 64) return { grade: 'B-', summary: 'Acceptable finish with clear room to push higher next year.' };
  if (score >= 56) return { grade: 'C+', summary: 'Mixed campaign slightly shy of the board’s ideal target.' };
  if (score >= 48) return { grade: 'C', summary: 'Underwhelming finish; the board expects improvement next season.' };
  if (score >= 38) return { grade: 'D', summary: 'Disappointing season that tested board patience.' };
  return { grade: 'F', summary: 'Well below expectations — serious pressure entering next campaign.' };
}

function summarizeCupForClub(cup: CupCompetition, clubId: string, clubs: Club[]): CupSummary | null {
  if (!isClubInCompetition(cup, clubId)) return null;

  const clubTies = cup.ties.filter((t) => t.homeClubId === clubId || t.awayClubId === clubId);
  const playedTies = clubTies.filter((t) => t.played);
  const isWinner = cup.championClubId === clubId;
  const isRunnerUp = !isWinner && cup.runnerUpClubId === clubId;

  let matchesWon = 0;
  let prizeM = 0;

  for (const t of playedTies) {
    const isHome = t.homeClubId === clubId;
    const myGoals = Number(isHome ? (t.homeGoals ?? 0) : (t.awayGoals ?? 0));
    const oppGoals = Number(isHome ? (t.awayGoals ?? 0) : (t.homeGoals ?? 0));
    const wonMatch = myGoals > oppGoals || t.penaltiesWinnerId === clubId || (!t.isLeaguePhase && t.winnerId === clubId && myGoals >= oppGoals);
    if (wonMatch) {
      matchesWon += 1;
      if (!t.isLeaguePhase && t.roundIndex >= 0 && t.winnerId === clubId) {
        prizeM += Number(((cup.prizeMoney * (t.roundIndex + 1)) / 18).toFixed(1));
      }
    }
  }
  if (isWinner) {
    prizeM += cup.prizeMoney;
  } else if (isRunnerUp) {
    prizeM += Number((cup.prizeMoney * 0.25).toFixed(1));
  }

  let stageLabel = 'Entered';
  if (isWinner) {
    stageLabel = 'Winners';
  } else if (isRunnerUp) {
    stageLabel = 'Runners-Up';
  } else {
    const koTies = clubTies.filter((t) => !t.isLeaguePhase && t.roundIndex >= 0);
    if (koTies.length > 0) {
      const highestRound = Math.max(...koTies.map((t) => t.roundIndex));
      const latestTies = koTies.filter((t) => t.roundIndex === highestRound);
      const decidingTie = latestTies.find((t) => t.leg === 2) ?? latestTies[0];
      const roundName = decidingTie?.roundName || cup.roundNames[highestRound] || 'Knockout';
      if (decidingTie?.played) {
        const lostTie = decidingTie.winnerId ? decidingTie.winnerId !== clubId : false;
        if (lostTie) {
          stageLabel = `Out · ${roundName}`;
        } else {
          stageLabel = cup.roundNames[highestRound + 1] ?? roundName;
        }
      } else {
        stageLabel = roundName;
      }
    } else if (cup.leaguePhase) {
      const standings = computeCupLeagueStandings(cup, clubs);
      const idx = standings.findIndex((s) => s.clubId === clubId);
      stageLabel = idx >= 0 ? `League Phase (#${idx + 1})` : 'League Phase';
    }
  }

  return {
    cupId: cup.id,
    name: cup.name,
    shortName: cup.shortName,
    stageLabel,
    isWinner,
    isRunnerUp,
    prizeM: Number(prizeM.toFixed(1)),
    matchesWon,
    matchesPlayed: playedTies.length,
  };
}

function buildAwardCard(
  player: Player | undefined,
  seasonStartOveralls: Record<string, number>,
  statLabel: string,
  statValue: string,
): AwardWinnerCardData | null {
  if (!player) return null;
  const startOvr = seasonStartOveralls[player.id] ?? player.overall;
  const rawGrowth = player.overall - startOvr;
  return {
    player,
    avgRating: getAvgRating(player),
    appearances: Number.isFinite(player.stats?.appearances) ? player.stats.appearances : 0,
    goals: Number.isFinite(player.stats?.goals) ? player.stats.goals : 0,
    assists: Number.isFinite(player.stats?.assists) ? player.stats.assists : 0,
    motm: Number.isFinite(player.stats?.motm) ? player.stats.motm : 0,
    ovrGrowth: Number.isFinite(rawGrowth) ? rawGrowth : 0,
    isBreakout: Boolean(player.isBreakout),
    statLabel,
    statValue,
  };
}

export function computeSeasonReviewData(state: GameState): SeasonReviewData {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const leagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';
  const leagueDef = LEAGUES[leagueId] ?? LEAGUES['eng-1'];
  const leagueClubs = state.clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === leagueId);
  const table = getSortedStandings(leagueClubs.length > 0 ? leagueClubs : [userClub]);
  const totalClubs = Math.max(1, table.length);
  const rank = Math.max(1, table.findIndex((c) => c.id === userClub.id) + 1);
  const strengthOrder = [...(leagueClubs.length > 0 ? leagueClubs : [userClub])].sort((a, b) => b.strength - a.strength);
  const expectedRank = Math.max(1, strengthOrder.findIndex((c) => c.id === userClub.id) + 1);

  const won = Number.isFinite(userClub.won) ? userClub.won : 0;
  const drawn = Number.isFinite(userClub.drawn) ? userClub.drawn : 0;
  const lost = Number.isFinite(userClub.lost) ? userClub.lost : 0;
  const played = Number.isFinite(userClub.played) && userClub.played > 0 ? userClub.played : won + drawn + lost;
  const goalsFor = Number.isFinite(userClub.goalsFor) ? userClub.goalsFor : 0;
  const goalsAgainst = Number.isFinite(userClub.goalsAgainst) ? userClub.goalsAgainst : 0;
  const points = Number.isFinite(userClub.points) ? userClub.points : won * 3 + drawn;
  const gd = goalsFor - goalsAgainst;

  const relCount = leagueDef.relegateCount ?? 2;
  const proCount = leagueDef.promoteCount ?? 2;
  const division: 1 | 2 = leagueDef.division === 2 ? 2 : 1;

  const isChampion = rank === 1;
  const isPromoted = division === 2 && rank <= proCount;
  const isRelegated = division === 1 && totalClubs > relCount && rank > totalClubs - relCount;

  const euroSpot: 'ucl' | 'uel' | 'uecl' | null =
    division === 1 && !isRelegated
      ? rank <= 4
        ? 'ucl'
        : rank <= 6
          ? 'uel'
          : rank === 7
            ? 'uecl'
            : null
      : null;

  let outcome: SeasonOutcomeKind = 'mid-table';
  if (isChampion) outcome = 'champions';
  else if (isPromoted) outcome = 'promoted';
  else if (isRelegated) outcome = 'relegated';
  else if (euroSpot === 'ucl') outcome = 'ucl';
  else if (euroSpot === 'uel') outcome = 'uel';
  else if (euroSpot === 'uecl') outcome = 'uecl';

  const seasonLabel = getSeasonLabel(state.season);
  const nextSeason = state.season + 1;
  const nextSeasonLabel = getSeasonLabel(nextSeason);

  const cupSummaries = (state.cups ?? [])
    .map((cup) => summarizeCupForClub(cup, userClub.id, state.clubs))
    .filter((s): s is CupSummary => s !== null);

  const domesticCupSummary = cupSummaries.find((s) => s.cupId === 'domestic-cup') ?? null;
  const euroPriority: CupCompetition['id'][] = ['ucl', 'uel', 'uecl'];
  const euroCupSummary =
    euroPriority.map((id) => cupSummaries.find((s) => s.cupId === id)).find((s): s is CupSummary => Boolean(s)) ?? null;

  const trophiesSet = new Set<string>();
  for (const t of state.trophiesWon ?? []) {
    if (t.season === state.season && t.clubName === userClub.name) {
      trophiesSet.add(t.competition);
    }
  }
  if (isChampion) trophiesSet.add(leagueDef.name);
  for (const cs of cupSummaries) {
    if (cs.isWinner) trophiesSet.add(cs.name);
  }
  const trophiesThisSeason = Array.from(trophiesSet);

  let headline = `${ordinal(rank)} Place in ${leagueDef.name}`;
  let subheadline = `${userClub.name} wrapped up the ${seasonLabel} campaign with ${points} points.`;
  let badgeLabel = 'Season Complete';

  if (outcome === 'champions') {
    headline = division === 1 ? `${leagueDef.name} Champions!` : `${leagueDef.name} Winners & Promoted!`;
    subheadline =
      trophiesThisSeason.length > 1
        ? `${userClub.name} lifted ${trophiesThisSeason.length} major trophies in an unforgettable ${seasonLabel} season.`
        : `${userClub.name} ruled the table from the summit with ${points} points in ${seasonLabel}.`;
    badgeLabel = division === 1 ? 'Champions' : 'Champions · Promoted';
  } else if (outcome === 'promoted') {
    headline = `Promoted to the Top Flight!`;
    subheadline = `${userClub.name} finished ${ordinal(rank)} in ${leagueDef.name} to seal promotion for ${nextSeasonLabel}.`;
    badgeLabel = 'Promoted';
  } else if (outcome === 'ucl') {
    headline = `Champions League Qualification!`;
    subheadline = `${userClub.name} locked in a top-four finish (${ordinal(rank)}) and earned a place at Europe’s top table.`;
    badgeLabel = 'UCL Qualified';
  } else if (outcome === 'uel') {
    headline = `Europa League Qualification`;
    subheadline = `${userClub.name} finished ${ordinal(rank)} in ${leagueDef.name} to book European nights for ${nextSeasonLabel}.`;
    badgeLabel = 'UEL Qualified';
  } else if (outcome === 'uecl') {
    headline = `Conference League Qualification`;
    subheadline = `${userClub.name} secured ${ordinal(rank)} place and a European berth for ${nextSeasonLabel}.`;
    badgeLabel = 'UECL Qualified';
  } else if (outcome === 'relegated') {
    headline = `Relegated from ${leagueDef.name}`;
    subheadline = `A bruising ${seasonLabel} ended in ${ordinal(rank)} place. Regroup, rebuild the squad, and fight back next year.`;
    badgeLabel = 'Relegated';
  } else {
    headline = `${ordinal(rank)} Place Finish`;
    subheadline = `${userClub.name} consolidated in ${leagueDef.name} with ${points} points. Smart recruitment can bridge the gap next season.`;
    badgeLabel = 'Season Complete';
  }

  const boardConfidence = clampSafe(state.boardConfidence ?? 65, 0, 100);
  const { grade, summary } = computeBoardGrade({
    outcome,
    division,
    rank,
    expectedRank,
    totalClubs,
    trophiesCount: trophiesThisSeason.length,
    boardConfidence,
  });

  const managerRepBefore = clampSafe(state.managerReputation ?? 34, 15, 99);
  const managerRepDelta = computeRepDelta(division, rank, expectedRank, totalClubs);
  const managerRepAfter = clampSafe(managerRepBefore + managerRepDelta, 15, 99);

  const clubRepRes = computeClubReputationDelta({
    reputation: clampSafe(userClub.reputation ?? 50, 30, 99),
    division,
    finish: rank,
    expectedRank,
    promoted: isPromoted || (isChampion && division === 2),
    relegated: isRelegated,
    isLeagueChampion: isChampion,
    trophies: trophiesThisSeason,
    euroSpot,
  });

  // Squad awards & leaders (exclude youth prospects & loaned-out players so stats belong to first-team squad)
  const seniorSquad = (state.players ?? []).filter(
    (p) => p.clubId === userClub.id && !p.isYouthProspect && !p.loanedToClubId,
  );
  const seasonStartOveralls = state.seasonStartOveralls ?? {};

  const maxApps = seniorSquad.reduce((m, p) => Math.max(m, p.stats?.appearances ?? 0), 0);
  const minAppsForPots = maxApps > 0 ? Math.min(10, Math.max(1, Math.floor(maxApps * 0.45))) : 1;

  const ratedPool = seniorSquad.filter((p) => (p.stats?.ratingCount ?? 0) > 0 && (p.stats?.appearances ?? 0) >= minAppsForPots);
  const fallbackRatedPool = ratedPool.length > 0 ? ratedPool : seniorSquad.filter((p) => (p.stats?.ratingCount ?? 0) > 0);
  const potsWinner = [...fallbackRatedPool].sort((a, b) => {
    const ar = getAvgRating(a) ?? 0;
    const br = getAvgRating(b) ?? 0;
    if (br !== ar) return br - ar;
    return (b.stats?.appearances ?? 0) - (a.stats?.appearances ?? 0);
  })[0];

  const scorerWinner = [...seniorSquad]
    .filter((p) => (p.stats?.goals ?? 0) > 0)
    .sort((a, b) => {
      if ((b.stats?.goals ?? 0) !== (a.stats?.goals ?? 0)) return (b.stats?.goals ?? 0) - (a.stats?.goals ?? 0);
      return (b.stats?.assists ?? 0) - (a.stats?.assists ?? 0);
    })[0];

  const playmakerWinner = [...seniorSquad]
    .filter((p) => (p.stats?.assists ?? 0) > 0)
    .sort((a, b) => {
      if ((b.stats?.assists ?? 0) !== (a.stats?.assists ?? 0)) return (b.stats?.assists ?? 0) - (a.stats?.assists ?? 0);
      return (b.stats?.goals ?? 0) - (a.stats?.goals ?? 0);
    })[0];

  const u23Pool = seniorSquad.filter((p) => p.age <= 23 && ((p.stats?.appearances ?? 0) > 0 || (p.overall - (seasonStartOveralls[p.id] ?? p.overall)) > 0));
  const youngWinner = [...u23Pool].sort((a, b) => {
    const aGain = a.overall - (seasonStartOveralls[a.id] ?? a.overall);
    const bGain = b.overall - (seasonStartOveralls[b.id] ?? b.overall);
    const aScore = aGain * 3.5 + (getAvgRating(a) ?? 6.2) * 2 + (a.stats?.appearances ?? 0) * 0.12 + (a.isBreakout ? 5 : 0);
    const bScore = bGain * 3.5 + (getAvgRating(b) ?? 6.2) * 2 + (b.stats?.appearances ?? 0) * 0.12 + (b.isBreakout ? 5 : 0);
    return bScore - aScore;
  })[0];

  const youngGrowth = youngWinner ? youngWinner.overall - (seasonStartOveralls[youngWinner.id] ?? youngWinner.overall) : 0;
  const youngAvg = youngWinner ? getAvgRating(youngWinner) : null;

  // Campaign highlights from league fixtures
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const playedUserFixtures = (state.fixtures ?? [])
    .filter(
      (f) =>
        f.played &&
        f.result &&
        f.competitionType !== 'cup' &&
        (f.homeClubId === userClub.id || f.awayClubId === userClub.id),
    )
    .sort((a, b) => a.week - b.week);

  const homeRecord = { won: 0, drawn: 0, lost: 0 };
  const awayRecord = { won: 0, drawn: 0, lost: 0 };
  let fixtureCleanSheets = 0;
  let currentUnbeaten = 0;
  let bestUnbeatenRun = 0;
  let biggestWin: BiggestWinInfo | null = null;

  for (const f of playedUserFixtures) {
    const res = f.result!;
    const isHome = f.homeClubId === userClub.id;
    const myGoals = Number(isHome ? res.homeGoals : res.awayGoals);
    const oppGoals = Number(isHome ? res.awayGoals : res.homeGoals);
    const oppId = isHome ? f.awayClubId : f.homeClubId;
    const oppName = clubMap.get(oppId)?.name ?? 'Opponent';

    if (oppGoals === 0) fixtureCleanSheets += 1;

    if (myGoals > oppGoals) {
      if (isHome) homeRecord.won += 1;
      else awayRecord.won += 1;
      currentUnbeaten += 1;
      const diff = myGoals - oppGoals;
      if (
        !biggestWin ||
        diff > biggestWin.goalDiff ||
        (diff === biggestWin.goalDiff && myGoals > Number(biggestWin.scoreText.split('–')[0] || 0))
      ) {
        biggestWin = {
          scoreText: `${myGoals}–${oppGoals}`,
          opponentName: oppName,
          venue: isHome ? 'H' : 'A',
          week: f.week,
          goalDiff: diff,
        };
      }
    } else if (myGoals === oppGoals) {
      if (isHome) homeRecord.drawn += 1;
      else awayRecord.drawn += 1;
      currentUnbeaten += 1;
    } else {
      if (isHome) homeRecord.lost += 1;
      else awayRecord.lost += 1;
      currentUnbeaten = 0;
    }
    if (currentUnbeaten > bestUnbeatenRun) bestUnbeatenRun = currentUnbeaten;
  }

  // Fallback to GK/defender max clean sheets if fixture logs weren't populated
  const fallbackCleanSheets = seniorSquad
    .filter((p) => p.position === 'GK')
    .reduce((m, p) => Math.max(m, p.stats?.cleanSheets ?? 0), 0);
  const cleanSheets = playedUserFixtures.length > 0 ? fixtureCleanSheets : fallbackCleanSheets;
  const winPct = played > 0 ? Math.round((won / played) * 100) : 0;

  // Rollover preview — match exact formula from rolloverToNextSeason
  const prizeBase = leagueDef.prizePoolBase;
  const leaguePrizeM = Number(
    Math.max(prizeBase * 0.45, prizeBase + (totalClubs - rank) * (division === 1 ? 1.5 : 0.6)).toFixed(1),
  );
  const promotionBonusM = isPromoted || (isChampion && division === 2) ? 8 : 0;
  const cupPayoutsM = Number(cupSummaries.reduce((sum, cs) => sum + cs.prizeM, 0).toFixed(1));
  const totalIncomingRolloverM = Number((leaguePrizeM + promotionBonusM).toFixed(1));

  const cashBalanceM = Number.isFinite(state.cashBalance) ? state.cashBalance : 0;
  const ffp = calculateFfpStatus(state, userClub, seniorSquad);

  const expiringPlayers = seniorSquad.filter((p) => (p.contractYears ?? 0) <= 1);
  const preContractLeaving = expiringPlayers.filter(
    (p) => p.preContractAgreement && p.preContractAgreement.toClubId !== userClub.id,
  );
  const expiringFree = expiringPlayers.filter(
    (p) => !p.preContractAgreement || p.preContractAgreement.toClubId === userClub.id,
  );

  return {
    season: state.season,
    nextSeason,
    seasonLabel,
    nextSeasonLabel,
    userClub,
    leagueName: leagueDef.name,
    division,
    rank,
    totalClubs,
    expectedRank,
    record: { played, won, drawn, lost, points, goalsFor, goalsAgainst, gd },
    outcome,
    headline,
    subheadline,
    badgeLabel,
    euroSpot,
    trophiesThisSeason,
    domesticCupSummary,
    euroCupSummary,
    boardVerdict: {
      grade,
      summary,
      expectedLabel: `Expected ~${ordinal(expectedRank)}`,
      boardConfidence,
      isAtRisk: boardConfidence < 25 || (isRelegated && expectedRank <= Math.ceil(totalClubs * 0.65)),
      managerRepBefore,
      managerRepDelta,
      managerRepAfter,
      clubRepBefore: clampSafe(userClub.reputation ?? 50, 30, 99),
      clubRepDelta: clubRepRes.delta,
      clubRepAfter: clubRepRes.nextReputation,
    },
    awards: {
      playerOfTheSeason: buildAwardCard(
        potsWinner,
        seasonStartOveralls,
        'Avg Rating',
        potsWinner ? (getAvgRating(potsWinner)?.toFixed(2) ?? '—') : '—',
      ),
      topScorer: buildAwardCard(
        scorerWinner,
        seasonStartOveralls,
        'Goals',
        String(scorerWinner?.stats?.goals ?? 0),
      ),
      topPlaymaker: buildAwardCard(
        playmakerWinner,
        seasonStartOveralls,
        'Assists',
        String(playmakerWinner?.stats?.assists ?? 0),
      ),
      youngPlayer: buildAwardCard(
        youngWinner,
        seasonStartOveralls,
        youngGrowth > 0 ? 'OVR Growth' : 'Avg Rating',
        youngGrowth > 0 ? `+${youngGrowth}` : youngAvg !== null ? youngAvg.toFixed(2) : '—',
      ),
    },
    highlights: {
      goalsFor,
      goalsAgainst,
      cleanSheets,
      winPct,
      homeRecord,
      awayRecord,
      biggestWin,
      bestUnbeatenRun,
    },
    rolloverPreview: {
      leaguePrizeM,
      promotionBonusM,
      cupPayoutsM,
      totalIncomingRolloverM,
      cashBalanceM,
      ffp,
      expiringContractsCount: expiringFree.length,
      preContractLeavingCount: preContractLeaving.length,
      expiringNames: expiringPlayers.slice(0, 4).map((p) => p.name),
      youthIntakeReady: true,
    },
    jobOffersCount: state.jobOffers?.length ?? 0,
  };
}

interface SeasonReviewViewProps {
  state: GameState;
  onNavigate: (tab: ActiveTab) => void;
  onAdvanceNextSeason: () => void;
}

const OUTCOME_THEME: Record<
  SeasonOutcomeKind,
  {
    border: string;
    bg: string;
    badge: string;
    accentText: string;
    iconBg: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  champions: {
    border: 'border-amber-500/45',
    bg: 'from-amber-500/20 via-[#111720] to-[#0e141b]',
    badge: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    accentText: 'text-amber-300',
    iconBg: 'border-amber-400/35 bg-amber-500/15',
    Icon: Trophy,
  },
  promoted: {
    border: 'border-emerald-500/45',
    bg: 'from-emerald-500/20 via-[#111720] to-[#0e141b]',
    badge: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
    accentText: 'text-emerald-300',
    iconBg: 'border-emerald-400/35 bg-emerald-500/15',
    Icon: ArrowUpCircle,
  },
  ucl: {
    border: 'border-sky-500/45',
    bg: 'from-sky-500/20 via-[#111720] to-[#0e141b]',
    badge: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    accentText: 'text-sky-300',
    iconBg: 'border-sky-400/35 bg-sky-500/15',
    Icon: Globe,
  },
  uel: {
    border: 'border-orange-500/40',
    bg: 'from-orange-500/15 via-[#111720] to-[#0e141b]',
    badge: 'border-orange-400/40 bg-orange-500/15 text-orange-300',
    accentText: 'text-orange-300',
    iconBg: 'border-orange-400/35 bg-orange-500/15',
    Icon: Medal,
  },
  uecl: {
    border: 'border-emerald-500/35',
    bg: 'from-emerald-500/12 via-[#111720] to-[#0e141b]',
    badge: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
    accentText: 'text-emerald-300',
    iconBg: 'border-emerald-400/30 bg-emerald-500/15',
    Icon: Medal,
  },
  relegated: {
    border: 'border-rose-500/45',
    bg: 'from-rose-500/20 via-[#111720] to-[#0e141b]',
    badge: 'border-rose-400/40 bg-rose-500/15 text-rose-300',
    accentText: 'text-rose-300',
    iconBg: 'border-rose-400/35 bg-rose-500/15',
    Icon: ArrowDownCircle,
  },
  'mid-table': {
    border: 'border-zinc-700',
    bg: 'from-zinc-800/40 via-[#111720] to-[#0e141b]',
    badge: 'border-zinc-600 bg-zinc-800/80 text-zinc-200',
    accentText: 'text-emerald-400',
    iconBg: 'border-zinc-700 bg-zinc-800/70',
    Icon: Award,
  },
};

function getGradeTone(grade: BoardGrade): string {
  if (grade.startsWith('A')) return 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300';
  if (grade.startsWith('B')) return 'border-sky-500/45 bg-sky-500/15 text-sky-300';
  if (grade.startsWith('C')) return 'border-amber-500/45 bg-amber-500/15 text-amber-300';
  return 'border-rose-500/50 bg-rose-500/15 text-rose-300';
}

function formatSigned(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

interface AwardCardProps {
  title: string;
  subtitle: string;
  accentClass: string;
  iconBgClass: string;
  Icon: React.ComponentType<{ className?: string }>;
  winner: AwardWinnerCardData | null;
  club: Club;
  footerMode: 'pots' | 'scorer' | 'playmaker' | 'young';
}

const AwardCard: React.FC<AwardCardProps> = ({
  title,
  subtitle,
  accentClass,
  iconBgClass,
  Icon,
  winner,
  club,
  footerMode,
}) => {
  return (
    <div className="flex flex-col rounded-xl border border-zinc-800 bg-[#111720] p-4 transition-colors hover:border-zinc-700">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={`text-[11px] font-semibold uppercase tracking-wider ${accentClass}`}>{title}</div>
          <div className="text-[11px] text-zinc-500">{subtitle}</div>
        </div>
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${iconBgClass}`}>
          <Icon className={`h-4 w-4 ${accentClass}`} />
        </div>
      </div>

      {winner ? (
        <>
          <div className="mt-4 flex items-center gap-3">
            <PlayerAvatar player={winner.player} club={club} size="md" showBadge={false} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-base font-bold text-zinc-100">{winner.player.name}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
                  {winner.player.position}
                </span>
                <span>Age {winner.player.age}</span>
                <span>·</span>
                <span className="font-mono text-zinc-300">{winner.player.overall} OVR</span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between border-t border-zinc-800/80 pt-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">{winner.statLabel}</div>
              <div className={`font-mono text-2xl font-bold tabular-nums leading-none mt-0.5 ${accentClass}`}>
                {winner.statValue}
              </div>
            </div>
            <div className="text-right font-mono text-[11px] tabular-nums text-zinc-400 space-y-0.5">
              {footerMode === 'pots' && (
                <>
                  <div>
                    <span className="text-zinc-200">{winner.appearances}</span> apps ·{' '}
                    <span className="text-zinc-200">{winner.motm}</span> MOTM
                  </div>
                  <div>
                    <span className="text-zinc-200">{winner.goals}G</span> ·{' '}
                    <span className="text-zinc-200">{winner.assists}A</span>
                  </div>
                </>
              )}
              {footerMode === 'scorer' && (
                <>
                  <div>
                    <span className="text-zinc-200">{winner.appearances}</span> apps
                  </div>
                  <div>
                    <span className="text-zinc-200">{winner.assists}</span> assists ·{' '}
                    <span className="text-zinc-200">{winner.avgRating !== null ? winner.avgRating.toFixed(2) : '—'}</span> rtg
                  </div>
                </>
              )}
              {footerMode === 'playmaker' && (
                <>
                  <div>
                    <span className="text-zinc-200">{winner.appearances}</span> apps
                  </div>
                  <div>
                    <span className="text-zinc-200">{winner.goals}</span> goals ·{' '}
                    <span className="text-zinc-200">{winner.avgRating !== null ? winner.avgRating.toFixed(2) : '—'}</span> rtg
                  </div>
                </>
              )}
              {footerMode === 'young' && (
                <>
                  <div>
                    <span className="text-zinc-200">{winner.appearances}</span> apps ·{' '}
                    <span className="text-zinc-200">{winner.goals}G/{winner.assists}A</span>
                  </div>
                  <div className={winner.isBreakout ? 'text-emerald-400' : 'text-zinc-400'}>
                    {winner.isBreakout
                      ? 'Breakout Star'
                      : winner.ovrGrowth > 0
                        ? `Peak growth (+${winner.ovrGrowth} OVR)`
                        : `Avg ${winner.avgRating !== null ? winner.avgRating.toFixed(2) : '—'}`}
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="mt-4 flex flex-1 items-center justify-center rounded-lg border border-dashed border-zinc-800 bg-zinc-900/40 px-3 py-6 text-center text-xs text-zinc-500">
          No eligible player stats recorded this season.
        </div>
      )}
    </div>
  );
};

export const SeasonReviewView: React.FC<SeasonReviewViewProps> = ({ state, onNavigate, onAdvanceNextSeason }) => {
  const data = useMemo(() => computeSeasonReviewData(state), [state]);
  const theme = OUTCOME_THEME[data.outcome];
  const HeroIcon = theme.Icon;
  const totalExpiringAlert = data.rolloverPreview.expiringContractsCount;

  const ffpBadgeClass =
    data.rolloverPreview.ffp.status === 'Compliant'
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
      : data.rolloverPreview.ffp.status === 'Warning'
        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
        : 'border-rose-500/40 bg-rose-500/15 text-rose-300';

  return (
    <div className="space-y-5 pb-24">
      {/* 1. Championship & Honours Hero Banner */}
      <section className={`relative overflow-hidden rounded-2xl border ${theme.border} bg-gradient-to-br ${theme.bg} p-5 sm:p-7 shadow-xl`}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          {/* Left: Crest, season & headline */}
          <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0 flex-1">
            <div className="flex items-center gap-3 shrink-0">
              <div className="rounded-2xl border border-white/10 bg-black/30 p-2 shadow-lg">
                <ClubCrest club={data.userClub} size="xl" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${theme.badge}`}>
                  <HeroIcon className="h-3.5 w-3.5" />
                  {data.badgeLabel}
                </span>
                <span className="text-xs font-medium text-zinc-400">
                  {data.seasonLabel} Season Complete · Season {data.season}
                </span>
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl lg:text-4xl">
                {data.headline}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-zinc-300">{data.subheadline}</p>

              {data.trophiesThisSeason.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {data.trophiesThisSeason.map((trophyName) => (
                    <span
                      key={trophyName}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200"
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-300" />
                      {trophyName}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Board Verdict & Reputation Impact */}
          <div className="w-full shrink-0 rounded-xl border border-zinc-800/90 bg-black/35 p-4 lg:w-80">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Board Verdict</div>
                <div className="mt-0.5 text-xs text-zinc-500">
                  {data.boardVerdict.expectedLabel} · Finished {ordinal(data.rank)}
                </div>
              </div>
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border font-display text-xl font-bold ${getGradeTone(data.boardVerdict.grade)}`}
              >
                {data.boardVerdict.grade}
              </div>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">{data.boardVerdict.summary}</p>

            {data.boardVerdict.isAtRisk && (
              <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-300">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                Board review triggered on rollover — job security is critical.
              </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-800/80 pt-3">
              <div className="rounded-lg bg-zinc-900/70 px-2.5 py-2">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Manager Rep</div>
                <div className="mt-0.5 flex items-baseline gap-1.5 font-mono text-sm font-bold tabular-nums text-zinc-100">
                  <span>{data.boardVerdict.managerRepAfter}</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      data.boardVerdict.managerRepDelta > 0
                        ? 'text-emerald-400'
                        : data.boardVerdict.managerRepDelta < 0
                          ? 'text-rose-400'
                          : 'text-zinc-400'
                    }`}
                  >
                    ({formatSigned(data.boardVerdict.managerRepDelta)})
                  </span>
                </div>
              </div>
              <div className="rounded-lg bg-zinc-900/70 px-2.5 py-2">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Club Rep</div>
                <div className="mt-0.5 flex items-baseline gap-1.5 font-mono text-sm font-bold tabular-nums text-zinc-100">
                  <span>{data.boardVerdict.clubRepAfter}</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      data.boardVerdict.clubRepDelta > 0
                        ? 'text-emerald-400'
                        : data.boardVerdict.clubRepDelta < 0
                          ? 'text-rose-400'
                          : 'text-zinc-400'
                    }`}
                  >
                    ({formatSigned(data.boardVerdict.clubRepDelta)})
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full Competition Summary Strip */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-white/10 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/90 bg-black/30 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-zinc-400">{data.leagueName}</div>
              <div className="mt-0.5 font-mono text-xs tabular-nums text-zinc-200">
                {data.record.won}W · {data.record.drawn}D · {data.record.lost}L ·{' '}
                <span className="font-semibold text-white">{data.record.points} pts</span> · GD {formatSigned(data.record.gd)}
              </div>
            </div>
            <div className={`shrink-0 font-display text-xl font-bold tabular-nums ${theme.accentText}`}>{ordinal(data.rank)}</div>
          </div>

          {data.domesticCupSummary && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/90 bg-black/30 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {data.domesticCupSummary.name}
                </div>
                <div className="mt-0.5 text-xs font-medium text-zinc-200">{data.domesticCupSummary.stageLabel}</div>
              </div>
              {data.domesticCupSummary.isWinner ? (
                <Trophy className="h-5 w-5 shrink-0 text-amber-300" />
              ) : (
                <Medal className="h-4 w-4 shrink-0 text-zinc-500" />
              )}
            </div>
          )}

          {data.euroCupSummary && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/90 bg-black/30 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {data.euroCupSummary.name}
                </div>
                <div className="mt-0.5 text-xs font-medium text-zinc-200">{data.euroCupSummary.stageLabel}</div>
              </div>
              {data.euroCupSummary.isWinner ? (
                <Trophy className="h-5 w-5 shrink-0 text-amber-300" />
              ) : (
                <Globe className="h-4 w-4 shrink-0 text-sky-400" />
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2. Season Awards & Squad Leaders (4-Card Row) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-zinc-100">Season Awards & Squad Leaders</h2>
            <p className="text-xs text-zinc-400">Standout performers from {data.userClub.name} across the {data.seasonLabel} campaign</p>
          </div>
          <Award className="h-5 w-5 text-amber-400/80" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <AwardCard
            title="Player of the Season"
            subtitle="Highest average rating"
            accentClass="text-amber-300"
            iconBgClass="border-amber-400/30 bg-amber-500/15"
            Icon={Star}
            winner={data.awards.playerOfTheSeason}
            club={data.userClub}
            footerMode="pots"
          />
          <AwardCard
            title="Golden Boot"
            subtitle="Top scorer (all comps)"
            accentClass="text-emerald-400"
            iconBgClass="border-emerald-400/30 bg-emerald-500/15"
            Icon={Target}
            winner={data.awards.topScorer}
            club={data.userClub}
            footerMode="scorer"
          />
          <AwardCard
            title="Top Playmaker"
            subtitle="Most assists (all comps)"
            accentClass="text-sky-400"
            iconBgClass="border-sky-400/30 bg-sky-500/15"
            Icon={Sparkles}
            winner={data.awards.topPlaymaker}
            club={data.userClub}
            footerMode="playmaker"
          />
          <AwardCard
            title="Young Player"
            subtitle="Best U23 breakout star"
            accentClass="text-violet-300"
            iconBgClass="border-violet-400/30 bg-violet-500/15"
            Icon={Flame}
            winner={data.awards.youngPlayer}
            club={data.userClub}
            footerMode="young"
          />
        </div>
      </section>

      {/* 3. Campaign Highlights & Rollover Preview (2-Column Grid) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left — Season Snapshot & Best Moments */}
        <div className="rounded-xl border border-zinc-800 bg-[#111720] p-5">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
            <div>
              <h3 className="font-display text-base font-bold tracking-wide text-zinc-100">Season Snapshot & Best Moments</h3>
              <p className="text-xs text-zinc-400">{data.leagueName} campaign record and highlights</p>
            </div>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-zinc-800/80 bg-[#0e141b] p-3">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">Goals For</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-400">{data.highlights.goalsFor}</div>
            </div>
            <div className="rounded-lg border border-zinc-800/80 bg-[#0e141b] p-3">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">Conceded</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-rose-400">{data.highlights.goalsAgainst}</div>
            </div>
            <div className="rounded-lg border border-zinc-800/80 bg-[#0e141b] p-3">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">Clean Sheets</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-sky-400">{data.highlights.cleanSheets}</div>
            </div>
            <div className="rounded-lg border border-zinc-800/80 bg-[#0e141b] p-3">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">Win Rate</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-zinc-100">{data.highlights.winPct}%</div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-zinc-800/80 bg-[#0e141b] p-3">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">Home Record</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-zinc-100">
                {data.highlights.homeRecord.won}W · {data.highlights.homeRecord.drawn}D · {data.highlights.homeRecord.lost}L
              </div>
            </div>
            <div className="rounded-lg border border-zinc-800/80 bg-[#0e141b] p-3">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">Away Record</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-zinc-100">
                {data.highlights.awayRecord.won}W · {data.highlights.awayRecord.drawn}D · {data.highlights.awayRecord.lost}L
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/80 bg-[#0e141b] px-3.5 py-2.5">
              <span className="text-xs text-zinc-400">Biggest Win</span>
              <span className="font-mono text-xs font-semibold text-emerald-300 text-right">
                {data.highlights.biggestWin
                  ? `${data.highlights.biggestWin.scoreText} vs ${data.highlights.biggestWin.opponentName} (${data.highlights.biggestWin.venue})`
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/80 bg-[#0e141b] px-3.5 py-2.5">
              <span className="text-xs text-zinc-400">Best Unbeaten Run</span>
              <span className="font-mono text-xs font-semibold text-zinc-100 tabular-nums">
                {data.highlights.bestUnbeatenRun}{' '}
                {data.highlights.bestUnbeatenRun === 1 ? 'match' : 'matches'}
              </span>
            </div>
          </div>
        </div>

        {/* Right — Rollover & Financial Preview */}
        <div className="flex flex-col rounded-xl border border-zinc-800 bg-[#111720] p-5">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
            <div>
              <h3 className="font-display text-base font-bold tracking-wide text-zinc-100">Rollover & Financial Preview</h3>
              <p className="text-xs text-zinc-400">What awaits as you step into {data.nextSeasonLabel}</p>
            </div>
            <Wallet className="h-4 w-4 text-sky-400" />
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5">
              <div>
                <div className="text-xs font-medium text-emerald-200">League Prize Money</div>
                <div className="text-[11px] text-emerald-300/75">Paid automatically on rollover</div>
              </div>
              <div className="font-mono text-base font-bold tabular-nums text-emerald-300">
                +{formatCurrency(data.rolloverPreview.leaguePrizeM)}
              </div>
            </div>

            {data.rolloverPreview.promotionBonusM > 0 && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2">
                <span className="text-xs text-emerald-200">Promotion Windfall</span>
                <span className="font-mono text-sm font-bold tabular-nums text-emerald-300">
                  +{formatCurrency(data.rolloverPreview.promotionBonusM)}
                </span>
              </div>
            )}

            {data.rolloverPreview.cupPayoutsM > 0 && (
              <div className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-[#0e141b] px-3.5 py-2">
                <span className="text-xs text-zinc-400">Cup & European Payouts (Season Total)</span>
                <span className="font-mono text-sm font-semibold tabular-nums text-amber-300">
                  {formatCurrency(data.rolloverPreview.cupPayoutsM)}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="rounded-lg border border-zinc-800/80 bg-[#0e141b] p-3">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Current Club Cash</div>
                <div
                  className={`mt-1 font-mono text-base font-bold tabular-nums ${
                    data.rolloverPreview.cashBalanceM >= 0 ? 'text-zinc-100' : 'text-rose-400'
                  }`}
                >
                  {formatCurrency(data.rolloverPreview.cashBalanceM)}
                </div>
              </div>
              <div className="rounded-lg border border-zinc-800/80 bg-[#0e141b] p-3">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">FFP / SCR% Status</div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-base font-bold tabular-nums text-zinc-100">
                    {data.rolloverPreview.ffp.squadCostRatio}%
                  </span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${ffpBadgeClass}`}>
                    {data.rolloverPreview.ffp.status}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2.5 pt-1">
            {totalExpiringAlert > 0 ? (
              <div className="flex flex-col gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-amber-200">
                      {totalExpiringAlert}{' '}
                      {totalExpiringAlert === 1 ? 'player has a contract' : 'players have contracts'} expiring on rollover
                    </div>
                    {data.rolloverPreview.preContractLeavingCount > 0 ? (
                      <div className="text-[11px] text-amber-200/75">
                        Plus {data.rolloverPreview.preContractLeavingCount} leaving on Bosman pre-contract.
                      </div>
                    ) : (
                      <div className="truncate text-[11px] text-amber-200/75">
                        {data.rolloverPreview.expiringNames.join(', ')}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => onNavigate('tactics')}
                  className="inline-flex shrink-0 items-center justify-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30"
                >
                  Squad & Contracts
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-lg border border-zinc-800/80 bg-[#0e141b] px-3.5 py-2.5 text-xs text-zinc-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  No senior contracts expiring on rollover
                  {data.rolloverPreview.preContractLeavingCount > 0
                    ? ` (${data.rolloverPreview.preContractLeavingCount} pre-contract departure scheduled).`
                    : '.'}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2.5 rounded-lg border border-sky-500/25 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
              <Users className="h-4 w-4 shrink-0 text-sky-300" />
              <span>
                <span className="font-semibold text-white">Annual Youth Intake:</span> A fresh crop of academy prospects arrives in{' '}
                {data.nextSeasonLabel}.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Pinned Action Footer */}
      <footer className="sticky bottom-0 z-20 -mx-1 rounded-xl border border-zinc-800 bg-[#0e141b]/95 px-4 py-3 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="hidden text-xs text-zinc-400 md:flex md:items-center md:gap-2">
            {data.boardVerdict.clubRepDelta < 0 ? (
              <TrendingDown className="h-4 w-4 text-rose-400" />
            ) : (
              <Trophy className="h-4 w-4 text-emerald-400" />
            )}
            <span>
              Ready to wrap up <span className="font-semibold text-zinc-200">{data.seasonLabel}</span> and begin{' '}
              <span className="font-semibold text-zinc-200">{data.nextSeasonLabel}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full md:w-auto">
            <button
              onClick={() => onNavigate('league')}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800"
            >
              Review Final Table
            </button>
            <button
              onClick={() => onNavigate('jobs')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
                data.jobOffersCount > 0
                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                  : 'border-zinc-700 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              Explore Job Offers{data.jobOffersCount > 0 ? ` (${data.jobOffersCount})` : ''}
            </button>
            <button
              onClick={onAdvanceNextSeason}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-950/50 transition-colors hover:bg-emerald-500"
            >
              Roll Over to Season {data.nextSeason}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
