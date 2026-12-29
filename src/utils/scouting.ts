import { LEAGUES, getCountryRegion } from '../data/leagues';
import type { AutoScoutingFocus, Club, Player, Scout, ScoutRegion } from '../types/game';

export const SCOUT_REGIONS: ScoutRegion[] = [
  'UK & Ireland',
  'Mainland Europe',
  'South America & World',
  'Africa',
];

export const MAX_SCOUT_ASSIGNMENTS = 3;

const AFRICAN_NATIONALITIES = new Set([
  'algeria',
  'angola',
  'benin',
  'burkina faso',
  'burundi',
  'cameroon',
  'cape verde',
  'cabo verde',
  'central african republic',
  'chad',
  'comoros',
  'congo',
  'dr congo',
  'democratic republic of the congo',
  'ivory coast',
  "cote d'ivoire",
  "côte d'ivoire",
  'egypt',
  'equatorial guinea',
  'ethiopia',
  'gabon',
  'gambia',
  'ghana',
  'guinea',
  'guinea-bissau',
  'kenya',
  'liberia',
  'libya',
  'madagascar',
  'malawi',
  'mali',
  'mauritania',
  'morocco',
  'mozambique',
  'namibia',
  'niger',
  'nigeria',
  'rwanda',
  'senegal',
  'sierra leone',
  'somalia',
  'south africa',
  'south sudan',
  'sudan',
  'tanzania',
  'togo',
  'tunisia',
  'uganda',
  'zambia',
  'zimbabwe',
]);

const SOUTH_AMERICA_WORLD_NATIONALITIES = new Set([
  // South America
  'argentina',
  'bolivia',
  'brazil',
  'chile',
  'colombia',
  'ecuador',
  'paraguay',
  'peru',
  'uruguay',
  'venezuela',
  // North & Central America / Caribbean
  'canada',
  'costa rica',
  'cuba',
  'dominican republic',
  'el salvador',
  'guatemala',
  'haiti',
  'honduras',
  'jamaica',
  'mexico',
  'panama',
  'trinidad and tobago',
  'usa',
  'united states',
  // Asia & Middle East & Oceania
  'australia',
  'china',
  'india',
  'indonesia',
  'iran',
  'iraq',
  'israel',
  'japan',
  'jordan',
  'kazakhstan',
  'korea republic',
  'lebanon',
  'new zealand',
  'oman',
  'palestine',
  'qatar',
  'saudi arabia',
  'south korea',
  'syria',
  'thailand',
  'uae',
  'united arab emirates',
  'uzbekistan',
  'vietnam',
]);

export function isOverseasScoutRegion(region: ScoutRegion): boolean {
  return region === 'Africa' || region === 'South America & World';
}

export function getNationalityScoutingRegion(nationality?: string): ScoutRegion | null {
  if (!nationality) return null;
  const key = nationality.trim().toLowerCase();
  if (AFRICAN_NATIONALITIES.has(key)) return 'Africa';
  if (SOUTH_AMERICA_WORLD_NATIONALITIES.has(key)) return 'South America & World';
  return null;
}

export function buildClubMap(clubs: Club[]): Map<string, Club> {
  const map = new Map<string, Club>();
  for (const club of clubs) {
    map.set(club.id, club);
  }
  return map;
}

/**
 * Resolves a player's club-based scouting region from their current club's league/country.
 * Falls back to nationality/stored region for free agents (no club).
 */
export function getPlayerScoutingRegion(
  player: Pick<Player, 'clubId' | 'region' | 'nationality'>,
  clubs: Club[] | Map<string, Club>,
): ScoutRegion {
  if (player.clubId) {
    const club = clubs instanceof Map ? clubs.get(player.clubId) : clubs.find((c) => c.id === player.clubId);
    if (club?.country) {
      return getCountryRegion(club.country);
    }
    if (club?.leagueId && LEAGUES[club.leagueId]?.country) {
      return getCountryRegion(LEAGUES[club.leagueId].country);
    }
  }
  return getNationalityScoutingRegion(player.nationality) ?? player.region;
}

/**
 * Region matching rule:
 * - Loaded European regions (UK & Ireland, Mainland Europe): club-based matching.
 * - Non-loaded overseas regions (Africa, South America & World): acts as a diaspora/overseas
 *   talent network matching BOTH free agents from that region AND contracted players of African /
 *   South American / Rest-of-World nationality anywhere in the database.
 */
export function playerMatchesScoutRegion(
  player: Pick<Player, 'clubId' | 'region' | 'nationality'>,
  targetRegion: ScoutRegion,
  clubs: Club[] | Map<string, Club>,
): boolean {
  if (isOverseasScoutRegion(targetRegion)) {
    const natRegion = getNationalityScoutingRegion(player.nationality);
    if (natRegion === targetRegion) return true;
    if (!player.clubId && player.region === targetRegion) return true;
    return false;
  }
  return getPlayerScoutingRegion(player, clubs) === targetRegion;
}

/**
 * Returns true when an assigned player falls outside the scout's primary region
 * (i.e., assigned via Chief Scout overflow fallback or manual cross-region scouting).
 */
export function isPlayerOverflowForScout(
  player: Pick<Player, 'clubId' | 'region' | 'nationality'>,
  scoutRegion: ScoutRegion,
  clubs: Club[] | Map<string, Club>,
): boolean {
  return !playerMatchesScoutRegion(player, scoutRegion, clubs);
}

/**
 * Returns live counts of remaining unscouted external players (< 100% intel)
 * matching each scouting region (note: overseas diaspora players match both their
 * European club region and their overseas nationality network).
 */
export function countUnscoutedPlayersByRegion(
  players: Player[],
  userClubId: string,
  clubs: Club[] | Map<string, Club>,
): Record<ScoutRegion, number> {
  const counts: Record<ScoutRegion, number> = {
    'UK & Ireland': 0,
    'Mainland Europe': 0,
    'South America & World': 0,
    Africa: 0,
  };
  for (const p of players) {
    if (p.clubId === userClubId || p.scoutProgress >= 100) continue;
    for (const region of SCOUT_REGIONS) {
      if (playerMatchesScoutRegion(p, region, clubs)) {
        counts[region] += 1;
      }
    }
  }
  return counts;
}

function compareScoutingCandidates(
  a: Player,
  b: Player,
  focus: AutoScoutingFocus,
  isOverseas: boolean,
  clubMap: Map<string, Club>,
): number {
  if (isOverseas) {
    // Overseas scouts gently prioritize unscouted gems, free agents, lower-division finds, & expiring deals
    const overseasBonus = (p: Player): number => {
      let bonus = 0;
      if (p.clubId === null) bonus += 16;
      else {
        const club = clubMap.get(p.clubId);
        if (club && (club.strength <= 74 || club.reputation <= 72)) bonus += 8;
        if (p.contractYears <= 1) bonus += 9;
      }
      if (p.scoutProgress < 40) bonus += 10;
      if (p.age <= 23) bonus += 6;
      return bonus;
    };
    const score = (p: Player): number => {
      const base =
        focus === 'wonderkids'
          ? (p.age <= 22 ? 40 : 0) + p.potential * 1.1 - p.age * 0.6
          : focus === 'upgrades'
            ? p.overall * 1.2 + p.potential * 0.2
            : focus === 'bargains'
              ? (p.clubId === null ? 35 : 0) + (p.contractYears <= 1 ? 18 : 0) + p.overall * 0.8 - p.marketValue * 0.8
              : p.overall * 0.8 + p.potential * 0.9;
      return base + overseasBonus(p);
    };
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
  }

  if (focus === 'wonderkids') {
    return Number(a.age <= 22) === Number(b.age <= 22) ? b.potential - a.potential : a.age - b.age;
  }
  if (focus === 'upgrades') {
    return b.overall - a.overall;
  }
  if (focus === 'bargains') {
    const af = a.clubId === null ? 1 : 0;
    const bf = b.clubId === null ? 1 : 0;
    if (af !== bf) return bf - af;
    const aExp = a.clubId !== null && a.contractYears <= 1 ? 1 : 0;
    const bExp = b.clubId !== null && b.contractYears <= 1 ? 1 : 0;
    if (aExp !== bExp) return bExp - aExp;
    return a.marketValue - b.marketValue || b.overall - a.overall;
  }
  return b.overall + b.potential - (a.overall + a.potential);
}

/**
 * Shared Chief Scout Auto slot filler with zero-idle overflow fallback.
 * Mutates `scout.assignedPlayerIds` and updates `alreadyTracked` in place.
 * Returns how many primary and overflow assignments were added.
 */
export function fillScoutAutoAssignments(
  scout: Scout,
  players: Player[],
  userClubId: string,
  clubMap: Map<string, Club>,
  focus: AutoScoutingFocus,
  alreadyTracked: Set<string>,
): { primaryAdded: number; overflowAdded: number } {
  let primaryAdded = 0;
  let overflowAdded = 0;

  while (scout.assignedPlayerIds.length < MAX_SCOUT_ASSIGNMENTS) {
    const available = players.filter(
      (p) => p.clubId !== userClubId && p.scoutProgress < 100 && !alreadyTracked.has(p.id),
    );
    if (available.length === 0) break;

    const primaryCandidates = available.filter((p) =>
      playerMatchesScoutRegion(p, scout.region, clubMap),
    );

    let chosenPool = primaryCandidates;
    let isOverflow = false;
    let poolIsOverseas = isOverseasScoutRegion(scout.region);

    if (chosenPool.length === 0) {
      // Zero-idle overflow: pick the next best region with the largest remaining unscouted pool
      const otherRegions = SCOUT_REGIONS.filter((r) => r !== scout.region)
        .map((region) => ({
          region,
          candidates: available.filter((p) => playerMatchesScoutRegion(p, region, clubMap)),
        }))
        .filter((entry) => entry.candidates.length > 0)
        .sort((a, b) => b.candidates.length - a.candidates.length);

      if (otherRegions.length > 0) {
        chosenPool = otherRegions[0].candidates;
        poolIsOverseas = isOverseasScoutRegion(otherRegions[0].region);
        isOverflow = true;
      } else {
        chosenPool = available;
        poolIsOverseas = false;
        isOverflow = true;
      }
    }

    const sorted = [...chosenPool].sort((a, b) =>
      compareScoutingCandidates(a, b, focus, poolIsOverseas, clubMap),
    );
    const pickTarget = sorted[0];
    if (!pickTarget) break;

    scout.assignedPlayerIds.push(pickTarget.id);
    alreadyTracked.add(pickTarget.id);
    if (isOverflow) overflowAdded += 1;
    else primaryAdded += 1;
  }

  return { primaryAdded, overflowAdded };
}

/**
 * Picks the best scout to recommend for a player:
 * 1) Matching regional scout with an open slot (< 3 assignments), highest JA+JP
 * 2) Any scout with an open slot, highest JA+JP
 * 3) Matching regional scout even if full, highest JA+JP
 * 4) First available scout (highest JA+JP)
 */
export function getRecommendedScoutForPlayer(
  scouts: Scout[],
  targetRegion: ScoutRegion,
): Scout | undefined {
  if (scouts.length === 0) return undefined;

  const byQuality = (a: Scout, b: Scout) =>
    b.judgingAbility + b.judgingPotential - (a.judgingAbility + a.judgingPotential);

  const regionalOpen = scouts
    .filter((s) => s.region === targetRegion && s.assignedPlayerIds.length < MAX_SCOUT_ASSIGNMENTS)
    .sort(byQuality);
  if (regionalOpen.length > 0) return regionalOpen[0];

  const anyOpen = scouts
    .filter((s) => s.assignedPlayerIds.length < MAX_SCOUT_ASSIGNMENTS)
    .sort(byQuality);
  if (anyOpen.length > 0) return anyOpen[0];

  const regionalAny = scouts
    .filter((s) => s.region === targetRegion)
    .sort(byQuality);
  if (regionalAny.length > 0) return regionalAny[0];

  return [...scouts].sort(byQuality)[0];
}

export interface IntelTier {
  id: 'low' | 'medium' | 'high' | 'complete';
  label: 'Low' | 'Medium' | 'High' | 'Complete';
  barClass: string;
  badgeClass: string;
  textClass: string;
}

export function getIntelTier(progress: number): IntelTier {
  if (progress >= 90) {
    return {
      id: 'complete',
      label: 'Complete',
      barClass: 'bg-emerald-400',
      badgeClass: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
      textClass: 'text-emerald-300',
    };
  }
  if (progress >= 70) {
    return {
      id: 'high',
      label: 'High',
      barClass: 'bg-sky-400',
      badgeClass: 'border-sky-500/40 bg-sky-500/12 text-sky-300',
      textClass: 'text-sky-300',
    };
  }
  if (progress >= 40) {
    return {
      id: 'medium',
      label: 'Medium',
      barClass: 'bg-amber-400',
      badgeClass: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
      textClass: 'text-amber-300',
    };
  }
  return {
    id: 'low',
    label: 'Low',
    barClass: 'bg-rose-400/85',
    badgeClass: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
    textClass: 'text-rose-300',
  };
}

/**
 * Mirrors Touchline's loan evaluation rules so the Loan filter only shows
 * realistically loanable prospects and surplus players (excludes free agents & already-loaned players).
 */
export function isPlayerLoanAvailable(player: Player, club: Club | undefined): boolean {
  if (!player.clubId || !club) return false;
  if (player.loanedFromClubId || player.loanedToClubId) return false;
  if (player.age <= 22 && player.overall <= club.strength) return true;
  if (player.transferListed) return true;
  if (player.overall <= club.strength - 2) return true;
  return false;
}
