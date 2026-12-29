import type { InternationalBreakReport, InternationalTournament, Player } from '../types/game';

const NATIONS_TOP = ['France', 'Spain', 'England', 'Argentina', 'Brazil', 'Germany', 'Portugal', 'Netherlands', 'Italy', 'Belgium', 'Croatia', 'Uruguay', 'Colombia', 'Morocco', 'Nigeria', 'Senegal', 'Egypt', 'Ivory Coast', 'Japan'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function simulateInternationalBreak(
  season: number,
  week: number,
  userClubId: string,
  players: Player[],
  injuryImmunity = false,
): InternationalBreakReport {
  const label = week <= 10 ? 'Autumn International Break' : week <= 22 ? 'Winter Qualifiers Window' : 'Spring International Window';
  const eligible = players
    .filter((p) => p.clubId === userClubId && !p.isYouthProspect && !p.injury && p.overall >= 72)
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 7);

  const calledUpPlayers = eligible.map((p) => {
    const rating = Number((6.2 + Math.random() * 2.1).toFixed(1));
    const goals = ['ST', 'LW', 'RW', 'AM'].includes(p.position) && Math.random() < 0.35 ? 1 + (Math.random() < 0.25 ? 1 : 0) : 0;
    const assists =
      ['AM', 'CM', 'LW', 'RW', 'LM', 'RM', 'ST', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position) && Math.random() < 0.28
        ? 1 + (Math.random() < 0.2 ? 1 : 0)
        : 0;
    const injured = !injuryImmunity && Math.random() < 0.04;
    return {
      playerId: p.id,
      name: p.name,
      nationality: p.nationality,
      rating,
      goals,
      assists,
      injured,
    };
  });

  const goalsTotal = calledUpPlayers.reduce((s, x) => s + x.goals, 0);
  const assistsTotal = calledUpPlayers.reduce((s, x) => s + (x.assists ?? 0), 0);
  const injCount = calledUpPlayers.filter((x) => x.injured).length;
  const nationsCount = new Set(calledUpPlayers.map((x) => x.nationality)).size;
  const contributors = calledUpPlayers
    .filter((x) => x.goals > 0 || (x.assists ?? 0) > 0)
    .map((x) => {
      const parts: string[] = [];
      if (x.goals > 0) parts.push(`${x.goals} goal${x.goals === 1 ? '' : 's'}`);
      if ((x.assists ?? 0) > 0) parts.push(`${x.assists} assist${x.assists === 1 ? '' : 's'}`);
      return `${x.name} (${parts.join(', ')})`;
    });
  const contribText = contributors.length > 0 ? ` Standouts: ${contributors.join(', ')}.` : '';
  const summary =
    calledUpPlayers.length === 0
      ? `No first-team players were called up during the ${label}. The squad stayed sharp in club training.`
      : `${calledUpPlayers.length} club player${calledUpPlayers.length === 1 ? '' : 's'} represented ${nationsCount} nation${nationsCount === 1 ? '' : 's'} during the ${label}, recording ${goalsTotal} goal${goalsTotal === 1 ? '' : 's'} and ${assistsTotal} assist${assistsTotal === 1 ? '' : 's'}${injCount > 0 ? ` (${injCount} knock${injCount === 1 ? '' : 's'} reported)` : ''}.${contribText}`;

  return {
    id: `int-s${season}-w${week}`,
    season,
    week,
    label,
    calledUpPlayers,
    summary,
  };
}

export function simulateOffSeasonInternationalTournament(season: number, players: Player[]): InternationalTournament {
  // Rotate every season cleanly: S1 Euros, S2 World Cup, S3 AFCON, S4 Copa América...
  const cycle = (season - 1) % 4;
  let name: InternationalTournament['name'] = 'European Championship';
  let host = 'Germany';
  let pool = ['Spain', 'France', 'England', 'Germany', 'Portugal', 'Netherlands', 'Italy', 'Belgium', 'Croatia'];

  if (cycle === 1) {
    name = 'World Cup';
    host = season % 2 === 0 ? 'USA / Canada / Mexico' : 'Spain / Portugal / Morocco';
    pool = NATIONS_TOP;
  } else if (cycle === 2) {
    name = 'AFCON';
    host = 'Morocco';
    pool = ['Morocco', 'Senegal', 'Nigeria', 'Egypt', 'Ivory Coast', 'Cameroon', 'Algeria', 'Ghana'];
  } else if (cycle === 3) {
    name = 'Copa América';
    host = 'Brazil';
    pool = ['Argentina', 'Brazil', 'Uruguay', 'Colombia', 'Chile', 'Ecuador', 'Paraguay', 'USA'];
  }

  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const winner = shuffled[0];
  const runnerUp = shuffled[1];
  const wGoals = 1 + Math.floor(Math.random() * 3);
  const rGoals = Math.floor(Math.random() * wGoals);
  const finalScore = `${wGoals}–${rGoals}`;

  const matchingStars = players
    .filter((p) => p.nationality === winner && p.overall >= 78)
    .sort((a, b) => b.overall - a.overall);
  const runnerStars = players
    .filter((p) => p.nationality === runnerUp && p.overall >= 78)
    .sort((a, b) => b.overall - a.overall);

  const bestPlayer = matchingStars[0]?.name ?? `${winner} Captain`;
  const bootCandidate = [...matchingStars, ...runnerStars].find((p) => ['ST', 'LW', 'RW', 'AM'].includes(p.position)) ?? matchingStars[0];
  const goldenBoot = bootCandidate ? `${bootCandidate.name} (${4 + Math.floor(Math.random() * 4)} goals)` : `${winner} Striker (5 goals)`;

  const semiA = pick(shuffled.slice(2, 5));
  const semiB = pick(shuffled.slice(5));

  return {
    id: `tour-s${season}-${name.toLowerCase().replace(/\s+/g, '-')}`,
    season,
    name,
    host,
    winner,
    runnerUp,
    finalScore,
    goldenBoot,
    bestPlayer,
    highlights: [
      `${winner} defeated ${runnerUp} ${finalScore} in the ${name} Final hosted by ${host}.`,
      `Semi-finalists included ${semiA} and ${semiB}.`,
      `${bestPlayer} was named Player of the Tournament; Golden Boot went to ${goldenBoot}.`,
    ],
  };
}
