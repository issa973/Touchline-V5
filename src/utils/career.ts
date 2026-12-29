import { getReputationTier } from '../data/clubHistory';
import { LEAGUES } from '../data/leagues';
import { createDefaultManagerPlaystyleStats } from '../data/managers';
import type { Club, ClubReputationTier, GameState, ManagerHistoryEntry } from '../types/game';

export type JobMoveType = 'Elite Peer' | 'Step Up' | 'Rebuild' | 'Step Down';

export function getManagerRepTierLabel(rep: number): string {
  if (rep >= 82) return 'World-Class Elite';
  if (rep >= 68) return 'Top-Flight Proven';
  if (rep >= 52) return 'Rising Continental';
  if (rep >= 38) return 'Division 2 Specialist';
  return 'Novice / Unproven';
}

export function getBoardSecurityMeta(confidence: number): {
  label: string;
  textClass: string;
  badgeClass: string;
  summary: string;
} {
  if (confidence >= 85) {
    return {
      label: 'Untouchable',
      textClass: 'text-emerald-400',
      badgeClass: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
      summary: 'Full board backing and strong long-term mandate.',
    };
  }
  if (confidence >= 68) {
    return {
      label: 'Secure',
      textClass: 'text-emerald-300',
      badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
      summary: 'On track with expectations. Job status is comfortable.',
    };
  }
  if (confidence >= 50) {
    return {
      label: 'Stable',
      textClass: 'text-sky-300',
      badgeClass: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
      summary: 'Board is watching results closely for steady momentum.',
    };
  }
  if (confidence >= 32) {
    return {
      label: 'Under Review',
      textClass: 'text-amber-300',
      badgeClass: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
      summary: 'Results need to improve soon to restore board trust.',
    };
  }
  return {
    label: 'Hot Seat',
    textClass: 'text-rose-400',
    badgeClass: 'border-rose-500/45 bg-rose-500/12 text-rose-300',
    summary: 'Position is at serious risk — immediate turnaround required.',
  };
}

function sortedStandings(clubs: Club[]): Club[] {
  return [...clubs].sort(
    (a, b) =>
      b.points - a.points ||
      b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
      b.goalsFor - a.goalsFor ||
      b.reputation - a.reputation,
  );
}

function cupRoundScore(label: string): number {
  const low = label.toLowerCase();
  if (low.includes('champion') || low.includes('winner')) return 100;
  if (low.includes('final') && !low.includes('semi') && !low.includes('quarter')) return 80;
  if (low.includes('semi')) return 65;
  if (low.includes('quarter')) return 50;
  if (low.includes('16')) return 38;
  if (low.includes('play-off') || low.includes('playoff')) return 28;
  if (low.includes('round 3') || low.includes('r3')) return 24;
  if (low.includes('round 2') || low.includes('r2')) return 18;
  if (low.includes('league phase')) return 15;
  return 10;
}

export interface CareerRecordSummary {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  winPct: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  goalsPerGame: number;
  concededPerGame: number;
  cleanSheets: number;
  cleanSheetPct: number;
  recordIsEstimated: boolean;
  bestLeagueFinish: { finish: number; leagueName: string; division: 1 | 2; season: number } | null;
  bestEuropeanRun: string | null;
  bestDomesticCupRun: string | null;
  currentTenure: {
    clubId: string;
    clubName: string;
    startSeason: number;
    seasonsCount: number;
    leagueName: string;
    rank: number;
    leagueSize: number;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    points: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDiff: number;
    winPct: number;
  };
}

export function deriveCareerRecord(state: GameState): CareerRecordSummary {
  const s = state.userManagerStats ?? createDefaultManagerPlaystyleStats();
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const userLeagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';
  const leagueDef = LEAGUES[userLeagueId];
  const leagueClubs = state.clubs.filter(
    (c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === userLeagueId,
  );
  const standings = sortedStandings(leagueClubs);
  const rank = Math.max(1, standings.findIndex((c) => c.id === userClub.id) + 1);
  const history = state.managerHistory ?? [];

  const hasExactDL =
    typeof s.matchesDrawn === 'number' || typeof s.matchesLost === 'number';
  const played = s.matchesPlayed;
  const won = s.matchesWon;
  let drawn = 0;
  let lost = 0;
  let recordIsEstimated = false;

  if (hasExactDL) {
    drawn = Math.max(0, s.matchesDrawn ?? 0);
    lost = Math.max(0, s.matchesLost ?? 0);
  } else if (played > 0) {
    recordIsEstimated = true;
    const histDrawn = history.reduce((acc, h) => acc + (h.drawn ?? 0), 0);
    const histLost = history.reduce((acc, h) => acc + (h.lost ?? 0), 0);
    const unwon = Math.max(0, played - won);
    if (histDrawn + histLost > 0) {
      drawn = Math.min(unwon, histDrawn + userClub.drawn);
      lost = Math.max(0, unwon - drawn);
    } else {
      drawn = Math.min(unwon, userClub.drawn);
      lost = Math.max(0, unwon - drawn);
    }
  }

  const goalsFor = s.goalsScored;
  const goalsAgainst = s.goalsConceded;
  const goalDiff = goalsFor - goalsAgainst;
  const winPct = played > 0 ? Math.round((won / played) * 100) : 0;
  const goalsPerGame = played > 0 ? Number((goalsFor / played).toFixed(2)) : 0;
  const concededPerGame = played > 0 ? Number((goalsAgainst / played).toFixed(2)) : 0;
  const cleanSheets = s.cleanSheets;
  const cleanSheetPct = played > 0 ? Math.round((cleanSheets / played) * 100) : 0;

  // Best league finish (favor Division 1 over Division 2 when tied)
  let bestLeagueFinish: CareerRecordSummary['bestLeagueFinish'] = null;
  for (const h of history) {
    if (
      !bestLeagueFinish ||
      h.division < bestLeagueFinish.division ||
      (h.division === bestLeagueFinish.division && h.finish < bestLeagueFinish.finish)
    ) {
      bestLeagueFinish = {
        finish: h.finish,
        leagueName: h.leagueName,
        division: h.division,
        season: h.season,
      };
    }
  }

  // Best European & Domestic Cup runs (combines archived history + trophies + active season cups)
  let bestEuro: { label: string; score: number } | null = null;
  let bestDom: { label: string; score: number } | null = null;
  const considerEuro = (label: string, score: number) => {
    if (!bestEuro || score > bestEuro.score) bestEuro = { label, score };
  };
  const considerDom = (label: string, score: number) => {
    if (!bestDom || score > bestDom.score) bestDom = { label, score };
  };

  for (const t of state.trophiesWon ?? []) {
    const low = t.competition.toLowerCase();
    if (low.includes('champions league')) considerEuro(`UCL Champion (S${t.season})`, 130);
    else if (low.includes('europa league')) considerEuro(`UEL Champion (S${t.season})`, 115);
    else if (low.includes('conference league')) considerEuro(`UECL Champion (S${t.season})`, 105);
    else if (
      low.includes('cup') ||
      low.includes('copa') ||
      low.includes('pokal') ||
      low.includes('coppa') ||
      low.includes('coupe') ||
      low.includes('taça') ||
      low.includes('beker')
    ) {
      considerDom(`${t.competition} Winner (S${t.season})`, 110);
    }
  }

  for (const h of history) {
    if (!h.bestCupRound) continue;
    const low = h.bestCupRound.toLowerCase();
    const sc = cupRoundScore(h.bestCupRound);
    if (low.includes('ucl') || low.includes('uel') || low.includes('uecl')) {
      considerEuro(`${h.bestCupRound} (S${h.season})`, sc + (low.includes('ucl') ? 20 : low.includes('uel') ? 10 : 0));
    } else {
      considerDom(`${h.bestCupRound} (S${h.season})`, sc);
    }
  }

  for (const cup of state.cups ?? []) {
    const inCup =
      cup.championClubId === userClub.id ||
      cup.ties.some((t) => t.homeClubId === userClub.id || t.awayClubId === userClub.id) ||
      Boolean(cup.leaguePhase?.teamIds.includes(userClub.id));
    if (!inCup) continue;
    if (cup.championClubId === userClub.id) {
      if (cup.id === 'domestic-cup') considerDom(`${cup.shortName} Champion (S${cup.season})`, 110);
      else considerEuro(`${cup.shortName} Champion (S${cup.season})`, cup.id === 'ucl' ? 130 : cup.id === 'uel' ? 115 : 105);
      continue;
    }
    const userTies = cup.ties.filter(
      (t) => t.homeClubId === userClub.id || t.awayClubId === userClub.id,
    );
    const highestTie = userTies.reduce<string | null>((best, t) => {
      if (!best || cupRoundScore(t.roundName) > cupRoundScore(best)) return t.roundName;
      return best;
    }, null);
    const roundLabel = highestTie ?? (cup.phase === 'league' ? 'League Phase' : null);
    if (!roundLabel) continue;
    const sc = cupRoundScore(roundLabel);
    if (cup.id === 'domestic-cup') considerDom(`${cup.shortName} ${roundLabel} (S${cup.season})`, sc);
    else considerEuro(`${cup.shortName} ${roundLabel} (S${cup.season})`, sc + (cup.id === 'ucl' ? 20 : cup.id === 'uel' ? 10 : 0));
  }

  // Derive current tenure start safely for legacy saves
  let startSeason = state.managerTenureStartSeason ?? state.season;
  if (typeof state.managerTenureStartSeason !== 'number') {
    const sortedHistDesc = [...history].sort((a, b) => b.season - a.season);
    startSeason = state.season;
    for (const h of sortedHistDesc) {
      if (h.clubId === userClub.id) startSeason = Math.min(startSeason, h.season);
      else break;
    }
  }
  const seasonsCount = Math.max(1, state.season - startSeason + 1);
  const clubPlayed = userClub.played;

  return {
    played,
    won,
    drawn,
    lost,
    winPct,
    goalsFor,
    goalsAgainst,
    goalDiff,
    goalsPerGame,
    concededPerGame,
    cleanSheets,
    cleanSheetPct,
    recordIsEstimated,
    bestLeagueFinish,
    bestEuropeanRun: bestEuro ? (bestEuro as { label: string }).label : null,
    bestDomesticCupRun: bestDom ? (bestDom as { label: string }).label : null,
    currentTenure: {
      clubId: userClub.id,
      clubName: userClub.name,
      startSeason,
      seasonsCount,
      leagueName: leagueDef.name,
      rank,
      leagueSize: Math.max(1, leagueClubs.length),
      played: clubPlayed,
      won: userClub.won,
      drawn: userClub.drawn,
      lost: userClub.lost,
      points: userClub.points,
      goalsFor: userClub.goalsFor,
      goalsAgainst: userClub.goalsAgainst,
      goalDiff: userClub.goalsFor - userClub.goalsAgainst,
      winPct: clubPlayed > 0 ? Math.round((userClub.won / clubPlayed) * 100) : 0,
    },
  };
}

export interface ReputationPoint {
  season: number;
  clubName: string;
  leagueName: string;
  finish: number;
  expectedFinish?: number;
  outcome: ManagerHistoryEntry['outcome'];
  repBefore: number;
  repAfter: number;
  repDelta: number;
  tierBefore: string;
  tierAfter: string;
  clubRepBefore?: number;
  clubRepAfter?: number;
  clubRepDelta?: number;
  clubRepTierBefore?: ClubReputationTier;
  clubRepTierAfter?: ClubReputationTier;
}

export function buildReputationTimeline(state: GameState): {
  startRep: number;
  currentRep: number;
  peakRep: number;
  lowestRep: number;
  netDelta: number;
  points: ReputationPoint[];
} {
  const currentRep = state.managerReputation ?? 34;
  const sorted = [...(state.managerHistory ?? [])].sort((a, b) => a.season - b.season);

  const points: ReputationPoint[] = sorted.map((h) => {
    const repBefore = typeof h.repBefore === 'number' ? h.repBefore : Math.max(15, Math.min(99, h.repAfter - h.repDelta));
    return {
      season: h.season,
      clubName: h.clubName,
      leagueName: h.leagueName,
      finish: h.finish,
      expectedFinish: h.expectedFinish,
      outcome: h.outcome,
      repBefore,
      repAfter: h.repAfter,
      repDelta: h.repDelta,
      tierBefore: getManagerRepTierLabel(repBefore),
      tierAfter: getManagerRepTierLabel(h.repAfter),
      clubRepBefore: h.clubRepBefore,
      clubRepAfter: h.clubRepAfter,
      clubRepDelta: h.clubRepDelta,
      clubRepTierBefore: h.clubRepTierBefore,
      clubRepTierAfter: h.clubRepTierAfter,
    };
  });

  const startRep = points.length > 0 ? points[0].repBefore : currentRep;
  const allVals = [startRep, currentRep, ...points.map((p) => p.repAfter)];
  return {
    startRep,
    currentRep,
    peakRep: Math.max(...allVals),
    lowestRep: Math.min(...allVals),
    netDelta: currentRep - startRep,
    points,
  };
}

export interface ClubTenureStint {
  clubId: string;
  clubName: string;
  leagueName: string;
  startSeason: number;
  endSeason: number;
  seasons: number;
  isCurrent: boolean;
  bestFinish: number | null;
  titles: number;
  promotions: number;
  relegations: number;
  repDelta: number;
  points: number;
  won: number;
  drawn: number;
  lost: number;
  hasFullRecord: boolean;
}

export function buildClubTenureTimeline(state: GameState): ClubTenureStint[] {
  const sorted = [...(state.managerHistory ?? [])].sort((a, b) => a.season - b.season);
  const stints: ClubTenureStint[] = [];

  for (const h of sorted) {
    const prev = stints[stints.length - 1];
    const hasRec = typeof h.won === 'number';
    if (prev && prev.clubId === h.clubId) {
      prev.endSeason = h.season;
      prev.seasons += 1;
      prev.leagueName = h.leagueName;
      prev.bestFinish = prev.bestFinish === null ? h.finish : Math.min(prev.bestFinish, h.finish);
      prev.titles += h.outcome === 'Champion' ? 1 : 0;
      prev.promotions += h.outcome === 'Promoted' || (h.outcome === 'Champion' && h.division === 2) ? 1 : 0;
      prev.relegations += h.outcome === 'Relegated' ? 1 : 0;
      prev.repDelta += h.repDelta;
      prev.points += h.points;
      if (hasRec) {
        prev.won += h.won ?? 0;
        prev.drawn += h.drawn ?? 0;
        prev.lost += h.lost ?? 0;
        prev.hasFullRecord = true;
      }
    } else {
      stints.push({
        clubId: h.clubId,
        clubName: h.clubName,
        leagueName: h.leagueName,
        startSeason: h.season,
        endSeason: h.season,
        seasons: 1,
        isCurrent: false,
        bestFinish: h.finish,
        titles: h.outcome === 'Champion' ? 1 : 0,
        promotions: h.outcome === 'Promoted' || (h.outcome === 'Champion' && h.division === 2) ? 1 : 0,
        relegations: h.outcome === 'Relegated' ? 1 : 0,
        repDelta: h.repDelta,
        points: h.points,
        won: h.won ?? 0,
        drawn: h.drawn ?? 0,
        lost: h.lost ?? 0,
        hasFullRecord: hasRec,
      });
    }
  }

  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const currentLeague = LEAGUES[state.userLeagueId ?? userClub.leagueId ?? 'eng-1'].name;
  const last = stints[stints.length - 1];
  const alreadyIncludedCurrentSeason = sorted.some((h) => h.season === state.season);

  if (last && last.clubId === userClub.id) {
    last.isCurrent = true;
    last.leagueName = currentLeague;
    if (!alreadyIncludedCurrentSeason) {
      last.endSeason = state.season;
      last.seasons += 1;
      last.points += userClub.points;
      last.won += userClub.won;
      last.drawn += userClub.drawn;
      last.lost += userClub.lost;
      if (userClub.played > 0) last.hasFullRecord = true;
    }
  } else {
    stints.push({
      clubId: userClub.id,
      clubName: userClub.name,
      leagueName: currentLeague,
      startSeason: state.season,
      endSeason: state.season,
      seasons: 1,
      isCurrent: true,
      bestFinish: null,
      titles: 0,
      promotions: 0,
      relegations: 0,
      repDelta: 0,
      points: userClub.points,
      won: userClub.won,
      drawn: userClub.drawn,
      lost: userClub.lost,
      hasFullRecord: userClub.played > 0,
    });
  }

  return stints.reverse();
}

export interface TrophyCabinetSummary {
  all: Array<{ season: number; competition: string; clubName: string; kind: 'european' | 'league' | 'cup' }>;
  european: Array<{ season: number; competition: string; clubName: string }>;
  league: Array<{ season: number; competition: string; clubName: string }>;
  domesticCup: Array<{ season: number; competition: string; clubName: string }>;
  promotions: ManagerHistoryEntry[];
  relegations: ManagerHistoryEntry[];
}

export function classifyTrophies(state: GameState): TrophyCabinetSummary {
  const raw = [...(state.trophiesWon ?? [])].sort((a, b) => b.season - a.season);
  const european: TrophyCabinetSummary['european'] = [];
  const league: TrophyCabinetSummary['league'] = [];
  const domesticCup: TrophyCabinetSummary['domesticCup'] = [];
  const all: TrophyCabinetSummary['all'] = [];

  for (const t of raw) {
    const low = t.competition.toLowerCase();
    if (
      low.includes('champions league') ||
      low.includes('europa league') ||
      low.includes('conference league')
    ) {
      european.push(t);
      all.push({ ...t, kind: 'european' });
    } else if (
      low.includes('cup') ||
      low.includes('copa') ||
      low.includes('pokal') ||
      low.includes('coppa') ||
      low.includes('coupe') ||
      low.includes('taça') ||
      low.includes('beker')
    ) {
      domesticCup.push(t);
      all.push({ ...t, kind: 'cup' });
    } else {
      league.push(t);
      all.push({ ...t, kind: 'league' });
    }
  }

  const history = state.managerHistory ?? [];
  const promotions = history.filter(
    (h) => h.outcome === 'Promoted' || (h.outcome === 'Champion' && h.division === 2),
  );
  const relegations = history.filter((h) => h.outcome === 'Relegated');

  return { all, european, league, domesticCup, promotions, relegations };
}

export interface CareerMilestone {
  id: string;
  title: string;
  detail: string;
  achieved: boolean;
  progressPct: number;
}

export function buildCareerMilestones(
  state: GameState,
  record: CareerRecordSummary,
  trophies: TrophyCabinetSummary,
): CareerMilestone[] {
  const rep = state.managerReputation ?? 34;
  const s = state.userManagerStats ?? createDefaultManagerPlaystyleStats();
  const hasEuroSpot = (state.managerHistory ?? []).some((h) => Boolean(h.euroSpot)) || trophies.european.length > 0;
  const hasClubRepBoost = (state.managerHistory ?? []).some((h) => (h.clubRepDelta ?? 0) >= 3);
  const pct = (v: number, t: number) => Math.max(0, Math.min(100, Math.round((v / t) * 100)));

  return [
    {
      id: 'first-win',
      title: 'First Victory',
      detail: record.won >= 1 ? `${record.won} career win${record.won === 1 ? '' : 's'} logged` : 'Win your first competitive match',
      achieved: record.won >= 1,
      progressPct: pct(record.won, 1),
    },
    {
      id: 'ten-matches',
      title: 'Touchline Regular',
      detail: `${record.played}/10 competitive matches managed`,
      achieved: record.played >= 10,
      progressPct: pct(record.played, 10),
    },
    {
      id: 'five-cs',
      title: 'Defensive Drill',
      detail: `${record.cleanSheets}/5 clean sheets kept`,
      achieved: record.cleanSheets >= 5,
      progressPct: pct(record.cleanSheets, 5),
    },
    {
      id: 'tactical-flex',
      title: 'Tactical Architect',
      detail: `${s.tacticalChanges}/5 tactical adaptations made`,
      achieved: s.tacticalChanges >= 5,
      progressPct: pct(s.tacticalChanges, 5),
    },
    {
      id: 'first-trophy',
      title: 'Silverware Breakthrough',
      detail: trophies.all.length > 0 ? `${trophies.all.length} trophy won` : 'Lift a league or cup trophy',
      achieved: trophies.all.length >= 1,
      progressPct: pct(trophies.all.length, 1),
    },
    {
      id: 'promotion-hero',
      title: 'Promotion Hero',
      detail: trophies.promotions.length > 0 ? `${trophies.promotions.length} promotion earned` : 'Earn promotion to Division 1',
      achieved: trophies.promotions.length >= 1,
      progressPct: pct(trophies.promotions.length, 1),
    },
    {
      id: 'euro-nights',
      title: 'European Nights',
      detail: hasEuroSpot ? 'Qualified for or lifted a European honor' : 'Finish in a top-flight European place',
      achieved: hasEuroSpot,
      progressPct: hasEuroSpot ? 100 : 0,
    },
    {
      id: 'club-builder',
      title: 'Club Builder',
      detail: hasClubRepBoost ? 'Boosted a club’s reputation by +3 or more' : 'Raise a club’s reputation by +3 in one season',
      achieved: hasClubRepBoost,
      progressPct: hasClubRepBoost ? 100 : 0,
    },
    {
      id: 'top-flight-rep',
      title: 'Top-Flight Proven',
      detail: `${Math.min(rep, 68)}/68 manager reputation`,
      achieved: rep >= 68,
      progressPct: pct(rep, 68),
    },
    {
      id: 'world-class-rep',
      title: 'World-Class Elite',
      detail: `${Math.min(rep, 82)}/82 manager reputation`,
      achieved: rep >= 82,
      progressPct: pct(rep, 82),
    },
  ];
}

export function classifyJobMove(
  userClub: Club,
  targetClub: Club,
): {
  moveType: JobMoveType;
  badgeClass: string;
  summary: string;
} {
  const userDiv = LEAGUES[userClub.leagueId ?? 'eng-1']?.division ?? 1;
  const targetDiv = LEAGUES[targetClub.leagueId ?? 'eng-1']?.division ?? 1;
  const repDiff = targetClub.reputation - userClub.reputation;

  if (targetDiv === 1 && userDiv === 2 && repDiff >= 4) {
    return {
      moveType: 'Step Up',
      badgeClass: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
      summary: 'Promotion jump straight into top-flight management.',
    };
  }
  if (targetClub.reputation >= 84 && userClub.reputation >= 80 && Math.abs(repDiff) <= 8) {
    return {
      moveType: 'Elite Peer',
      badgeClass: 'border-amber-400/40 bg-amber-500/12 text-amber-300',
      summary: 'Lateral move between European heavyweights.',
    };
  }
  if (repDiff >= 6) {
    return {
      moveType: 'Step Up',
      badgeClass: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
      summary: `Higher club stature (+${repDiff} rep) and greater scrutiny.`,
    };
  }
  if (userDiv === 1 && targetDiv === 2) {
    return {
      moveType: 'Rebuild',
      badgeClass: 'border-sky-500/40 bg-sky-500/12 text-sky-300',
      summary: 'Drop a division to reshape a promotion contender.',
    };
  }
  if (repDiff <= -10) {
    return {
      moveType: 'Step Down',
      badgeClass: 'border-zinc-600/80 bg-zinc-800/80 text-zinc-300',
      summary: `Lower-profile club (${repDiff} rep) with room to overperform.`,
    };
  }
  if (Math.abs(repDiff) <= 5 && targetClub.reputation >= 74) {
    return {
      moveType: 'Elite Peer',
      badgeClass: 'border-amber-400/35 bg-amber-500/10 text-amber-200',
      summary: 'Comparable project in a different environment.',
    };
  }
  return {
    moveType: 'Rebuild',
    badgeClass: 'border-sky-500/40 bg-sky-500/12 text-sky-300',
    summary: 'Fresh tactical project with scope to lift club stature.',
  };
}

export function getClubBoardStanceNote(
  club: Club,
  allClubs: Club[],
  seasonWeek: number,
): {
  label: string;
  toneClass: string;
  note: string;
  position: number;
  expectedRank: number;
  leagueSize: number;
  repTier: ClubReputationTier;
} {
  const lid = club.leagueId ?? 'eng-1';
  const def = LEAGUES[lid];
  const leagueClubs = allClubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === lid);
  const standings = sortedStandings(leagueClubs);
  const byStr = [...leagueClubs].sort((a, b) => b.strength - a.strength);
  const position = Math.max(1, standings.findIndex((c) => c.id === club.id) + 1);
  const expectedRank = Math.max(1, byStr.findIndex((c) => c.id === club.id) + 1);
  const leagueSize = Math.max(1, leagueClubs.length);
  const relCount = def?.relegateCount ?? 2;
  const repTier = club.reputationTier ?? getReputationTier(club.reputation);

  if (club.played < 3 || seasonWeek <= 2) {
    const target =
      expectedRank <= 2
        ? 'Title contention expected'
        : def?.division === 2 && expectedRank <= 4
          ? 'Promotion push targeted'
          : expectedRank <= 6
            ? 'European / upper-half mandate'
            : 'Mid-table stability sought';
    return {
      label: 'Patient',
      toneClass: 'text-zinc-300',
      note: target,
      position,
      expectedRank,
      leagueSize,
      repTier,
    };
  }

  const gap = position - expectedRank; // positive = underperforming
  if (def?.division === 1 && position > leagueSize - relCount) {
    return {
      label: 'Relegation Alarm',
      toneClass: 'text-rose-400',
      note: `#${position} in danger zone (expected #${expectedRank})`,
      position,
      expectedRank,
      leagueSize,
      repTier,
    };
  }
  if (gap >= 4) {
    return {
      label: 'Mid-Season Friction',
      toneClass: 'text-amber-300',
      note: `Pressure on — #${position} vs expected #${expectedRank}`,
      position,
      expectedRank,
      leagueSize,
      repTier,
    };
  }
  if (gap <= -3) {
    return {
      label: 'Overachieving',
      toneClass: 'text-emerald-400',
      note: `Flying high — #${position} (expected #${expectedRank})`,
      position,
      expectedRank,
      leagueSize,
      repTier,
    };
  }
  if (position <= 2) {
    return {
      label: 'Ambitious',
      toneClass: 'text-emerald-300',
      note: `Contending at #${position} — board expects finish`,
      position,
      expectedRank,
      leagueSize,
      repTier,
    };
  }
  return {
    label: 'Steady',
    toneClass: 'text-sky-300',
    note: `Tracking #${position} (expected #${expectedRank})`,
    position,
    expectedRank,
    leagueSize,
    repTier,
  };
}
