import type { AwardRecipient, Club, CupCompetition, LeagueId, Player, WorldAwardsSeason } from '../types/game';
import { LEAGUES } from './leagues';
import { getClubManagerName } from './managers';

function playerScore(p: Player): number {
  const apps = p.stats.appearances;
  if (apps < 3) return -1;
  const avg = p.stats.ratingCount > 0 ? p.stats.ratingSum / p.stats.ratingCount : 6.4;
  return p.stats.goals * 2.2 + p.stats.assists * 1.4 + (avg - 6.0) * 18 + p.stats.motm * 3.2 + (p.position === 'GK' || p.position === 'CB' ? p.stats.cleanSheets * 1.5 : 0);
}

/** Computes real-world individual awards across leagues, Europe, and World Stage (Ballon d'Or, Golden Boy). */
export function computeWorldSeasonAwards(
  season: number,
  clubs: Club[],
  players: Player[],
  cups: CupCompetition[],
  managers?: Array<{ clubId: string | null; name: string; isUser?: boolean }>,
  userContext?: { userClubId: string; managerName: string },
): WorldAwardsSeason {
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const awards: AwardRecipient[] = [];

  const getMgrName = (club: Club) => {
    if (userContext && club.id === userContext.userClubId) {
      return userContext.managerName;
    }
    return (
      managers?.find((m) => m.clubId === club.id && !m.isUser)?.name ??
      getClubManagerName(club.id, club.name)
    );
  };

  const activePlayers = players.filter((p) => p.clubId && !p.isYouthProspect && p.stats.appearances >= 3);
  const scoredAll = [...activePlayers].sort((a, b) => playerScore(b) - playerScore(a));
  const uclChampId = cups.find((c) => c.id === 'ucl')?.championClubId;

  // 1. World Stage — Ballon d'Or & Golden Boy
  const ballonPool = [...activePlayers].sort((a, b) => {
    const bonusA = a.clubId === uclChampId ? 14 : 0;
    const bonusB = b.clubId === uclChampId ? 14 : 0;
    return (playerScore(b) + bonusB + (b.overall - 75) * 1.3) - (playerScore(a) + bonusA + (a.overall - 75) * 1.3);
  });
  const ballonWinner = ballonPool[0];
  if (ballonWinner) {
    const c = clubMap.get(ballonWinner.clubId!);
    const avg = ballonWinner.stats.ratingCount ? (ballonWinner.stats.ratingSum / ballonWinner.stats.ratingCount).toFixed(2) : '7.10';
    awards.push({
      title: "Ballon d'Or",
      scope: 'World',
      playerId: ballonWinner.id,
      playerName: ballonWinner.name,
      clubName: c?.name ?? 'Unknown',
      statLine: `${ballonWinner.stats.goals}G · ${ballonWinner.stats.assists}A · ${avg} avg`,
    });
  }

  const goldenBoy = [...activePlayers]
    .filter((p) => p.age <= 21)
    .sort((a, b) => (playerScore(b) + b.potential * 0.4) - (playerScore(a) + a.potential * 0.4))[0];
  if (goldenBoy) {
    const c = clubMap.get(goldenBoy.clubId!);
    awards.push({
      title: 'Golden Boy Award',
      scope: 'World',
      playerId: goldenBoy.id,
      playerName: goldenBoy.name,
      clubName: c?.name ?? 'Unknown',
      statLine: `Age ${goldenBoy.age} · ${goldenBoy.stats.goals}G ${goldenBoy.stats.assists}A`,
    });
  }

  // World Best Goalkeeper (Yashin Trophy)
  const bestGk = [...activePlayers]
    .filter((p) => p.position === 'GK')
    .sort((a, b) => (b.stats.cleanSheets * 4 + playerScore(b)) - (a.stats.cleanSheets * 4 + playerScore(a)))[0];
  if (bestGk) {
    const c = clubMap.get(bestGk.clubId!);
    awards.push({
      title: 'Yashin Trophy (Best GK)',
      scope: 'World',
      playerId: bestGk.id,
      playerName: bestGk.name,
      clubName: c?.name ?? 'Unknown',
      statLine: `${bestGk.stats.cleanSheets} clean sheets · ${bestGk.stats.appearances} apps`,
    });
  }

  // 2. Continental Awards (Europe)
  const uclWinner = uclChampId ? clubMap.get(uclChampId) : undefined;
  const euroBest = (uclWinner
    ? activePlayers.filter((p) => p.clubId === uclWinner.id).sort((a, b) => playerScore(b) - playerScore(a))[0]
    : undefined) ?? scoredAll[0];
  if (euroBest) {
    const c = clubMap.get(euroBest.clubId!);
    awards.push({
      title: 'European Player of the Year',
      scope: 'Continental',
      playerId: euroBest.id,
      playerName: euroBest.name,
      clubName: c?.name ?? 'Unknown',
      statLine: `${euroBest.stats.goals}G · ${euroBest.stats.assists}A · ${euroBest.stats.motm} MOTM`,
    });
  }
  const euroScorer = [...activePlayers].sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists)[0];
  if (euroScorer) {
    const c = clubMap.get(euroScorer.clubId!);
    awards.push({
      title: 'European Golden Shoe',
      scope: 'Continental',
      playerId: euroScorer.id,
      playerName: euroScorer.name,
      clubName: c?.name ?? 'Unknown',
      statLine: `${euroScorer.stats.goals} goals in ${euroScorer.stats.appearances} apps`,
    });
  }

  // 3. League Awards for all 14 divisions
  const leagueIds = Object.keys(LEAGUES) as LeagueId[];
  for (const lid of leagueIds) {
    const lDef = LEAGUES[lid];
    const lClubs = clubs.filter((c) => (c.leagueId ?? 'eng-1') === lid && !c.isGuestEuroClub);
    if (lClubs.length === 0) continue;
    const lClubIds = new Set(lClubs.map((c) => c.id));
    const lPlayers = activePlayers.filter((p) => lClubIds.has(p.clubId!));
    if (lPlayers.length === 0) continue;

    const champ = [...lClubs].sort((a, b) => b.points - a.points || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst))[0];
    const pots = [...lPlayers].sort((a, b) => playerScore(b) - playerScore(a))[0];
    const boot = [...lPlayers].sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists)[0];
    const young = [...lPlayers].filter((p) => p.age <= 22).sort((a, b) => playerScore(b) - playerScore(a))[0];

    if (pots) {
      const c = clubMap.get(pots.clubId!);
      awards.push({
        title: 'Player of the Season',
        scope: 'League',
        leagueId: lid,
        leagueName: lDef.name,
        playerId: pots.id,
        playerName: pots.name,
        clubName: c?.name ?? '',
        statLine: `${pots.stats.goals}G · ${pots.stats.assists}A`,
      });
    }
    if (boot) {
      const c = clubMap.get(boot.clubId!);
      awards.push({
        title: 'Golden Boot',
        scope: 'League',
        leagueId: lid,
        leagueName: lDef.name,
        playerId: boot.id,
        playerName: boot.name,
        clubName: c?.name ?? '',
        statLine: `${boot.stats.goals} goals`,
      });
    }
    if (young) {
      const c = clubMap.get(young.clubId!);
      awards.push({
        title: 'Young Player of the Season',
        scope: 'League',
        leagueId: lid,
        leagueName: lDef.name,
        playerId: young.id,
        playerName: young.name,
        clubName: c?.name ?? '',
        statLine: `Age ${young.age} · ${young.stats.goals}G ${young.stats.assists}A`,
      });
    }
    if (champ) {
      awards.push({
        title: 'Manager of the Season',
        scope: 'League',
        leagueId: lid,
        leagueName: lDef.name,
        playerName: getMgrName(champ),
        clubName: champ.name,
        statLine: `${champ.points} pts · Champions`,
        isManager: true,
      });
    }
  }

  return { season, awards };
}
