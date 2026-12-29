import {
  DEFAULT_INDIVIDUAL_INSTRUCTIONS,
  DEFAULT_TACTICAL_SLIDERS,
  ROLE_MODIFIERS,
  assignPlayersToSlots,
  getEffectiveFormationSlots,
  getPositionFitMultiplier,
} from '../data/formations';
import { COUNTRIES, LEAGUES, getClubMinManagerRep, getCountryNationality, getCountryRegion } from '../data/leagues';
import {
  buildDefaultSponsors,
  buildDynamicSponsorOffers,
  buildSeasonCups,
  buildWindowOpenAlert,
  calculateFfpStatus,
  formatFacilityBenefitLabel,
  getCupTieScheduleWeek,
  getFacilityImpactSummary,
  getLeagueWeeklyBroadcastM,
  getTechEraMeta,
  getTotalWeeklySponsorIncome,
  getTransferWindowSchedule,
  getWorldTechEra,
  isClubInCompetition,
  isPlaceholderNeutralVenue,
  recordUserCupResult,
  resolveCupRoundsForWeek,
  getClubWeeklyWageK,
} from '../data/competitions';
import { getClubDerby } from '../data/rivalries';
import { getStyleMatchupBonus, getTacticalMatchSignature } from '../data/tacticsEngine';
import { EMPTY_MATCH_STATS } from '../utils/saveStorage';
import { getPlayerBio } from '../utils/format';
import {
  PLAYER_PERSONALITIES,
  getEffectivePotential,
  getEligibleTraitsForPosition,
  getExpectedWageForPersonality,
  getPlayerDetailedAttributeMap,
  getTraitAssistMultiplier,
  getTraitGoalMultiplier,
  getTraitRatingBonus,
  getTraitStaminaMultiplier,
  isTraitAllowedForPosition,
} from '../data/traits';
import {
  INTENSITY_MULTIPLIER,
  TRAINING_FOCUSES,
  TRAINING_SESSIONS,
  TRAINING_TEMPLATES,
  buildDefaultScoutsByReputation,
  buildDefaultTrainingState,
  computeTrainingQuality,
  computeWeeklyTrainingLoad,
  recommendPlayerTrainingFocus,
  resolveAssistedTrainingPlan,
} from '../data/training';
import {
  buildDynamicStoryPressConference,
  buildInitialManagers,
  buildSeasonEndMediaReaction,
  buildUserManagerProfile,
  computeUserManagerIdentity,
  createDefaultManagerPlaystyleStats,
  simulateAiManagerMovements,
} from '../data/managers';
import { computeWorldSeasonAwards } from '../data/awards';
import { simulateInternationalBreak, simulateOffSeasonInternationalTournament } from '../data/international';
import { computeClubStaffEffects, generateScoutMarket, generateStaffMarket } from '../data/staff';
import { getClubHistory, getReputationTier } from '../data/clubHistory';
import { buildClubMap, fillScoutAutoAssignments } from '../utils/scouting';
import {
  buildAutoTactics,
  buildBoardObjectives,
  buildFacilities,
  createPlayer,
  ensureClubPlayableSquad,
  estimateBaseValue,
  estimateWage,
  generateFixtures,
  syncUsedPlayerNames,
} from '../data/seed';
import type {
  BoardObjective,
  Club,
  ClubDelegation,
  CoachStaff,
  CompetitionHistoryEntry,
  DevelopmentFocus,
  FacilityKey,
  FacilityLevel,
  Fixture,
  GameState,
  MatchEvent,
  MatchResult,
  MatchStats,
  NewsItem,
  PepTalkOption,
  Player,
  PlayerRole,
  PlayerTrait,
  Position,
  ScoutRegion,
  PressConference,
  SackedState,
  SeasonAward,
  SeasonFinaleEvent,
  StaffRole,
  TacticalProfile,
  TacticsConfig,
  TrainingState,
  TransferBid,
  WindowAlert,
} from '../types/game';

export { getTransferWindowSchedule };

const INJURIES = [
  { type: 'Tight Hamstring', weeks: [1, 2], severity: 'Minor' as const },
  { type: 'Ankle Knock', weeks: [1, 2], severity: 'Minor' as const },
  { type: 'Calf Strain', weeks: [2, 3], severity: 'Moderate' as const },
  { type: 'Groin Pull', weeks: [2, 4], severity: 'Moderate' as const },
  { type: 'Hamstring Tear', weeks: [4, 6], severity: 'Major' as const },
  { type: 'Knee Ligament Sprain', weeks: [5, 8], severity: 'Major' as const },
];

// Breakout traits are now pulled dynamically by position via getEligibleTraitsForPosition()

function rand(min = 0, max = 1): number {
  return min + Math.random() * (max - min);
}
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

const POSITION_OVR_WEIGHTS: Record<Position, Record<keyof Player['attributes'], number>> = {
  GK: { pace: 0.08, shooting: 0.02, passing: 0.14, dribbling: 0.04, defending: 0.34, physical: 0.16, vision: 0.08, composure: 0.14 },
  CB: { pace: 0.18, shooting: 0.01, passing: 0.08, dribbling: 0.03, defending: 0.34, physical: 0.22, vision: 0.04, composure: 0.10 },
  LB: { pace: 0.28, shooting: 0.02, passing: 0.14, dribbling: 0.10, defending: 0.22, physical: 0.16, vision: 0.04, composure: 0.04 },
  RB: { pace: 0.28, shooting: 0.02, passing: 0.14, dribbling: 0.10, defending: 0.22, physical: 0.16, vision: 0.04, composure: 0.04 },
  DM: { pace: 0.14, shooting: 0.02, passing: 0.20, dribbling: 0.06, defending: 0.24, physical: 0.16, vision: 0.08, composure: 0.10 },
  CM: { pace: 0.12, shooting: 0.05, passing: 0.24, dribbling: 0.15, defending: 0.07, physical: 0.13, vision: 0.14, composure: 0.10 },
  AM: { pace: 0.16, shooting: 0.11, passing: 0.22, dribbling: 0.22, defending: 0.01, physical: 0.08, vision: 0.14, composure: 0.06 },
  LW: { pace: 0.30, shooting: 0.16, passing: 0.08, dribbling: 0.24, defending: 0.01, physical: 0.12, vision: 0.05, composure: 0.04 },
  RW: { pace: 0.30, shooting: 0.16, passing: 0.08, dribbling: 0.24, defending: 0.01, physical: 0.12, vision: 0.05, composure: 0.04 },
  ST: { pace: 0.22, shooting: 0.26, passing: 0.04, dribbling: 0.14, defending: 0.01, physical: 0.19, vision: 0.05, composure: 0.09 },
};

function stochasticRound(val: number): number {
  if (val >= 0) {
    const floor = Math.floor(val);
    return floor + (Math.random() < val - floor ? 1 : 0);
  }
  const ceil = Math.ceil(val);
  return ceil - (Math.random() < ceil - val ? 1 : 0);
}

/**
 * Intrinsic longevity rating (45–99) derived from Natural Fitness normalized to prime age
 * so repeated annual physical declines don't create a runaway feedback loop.
 */
export function computeNaturalFitnessLongevity(player: Player): number {
  const rawNatFit = getPlayerDetailedAttributeMap(player).naturalFitness;
  const ageOffset = player.age <= 24 ? 0 : player.age <= 28 ? 4 : player.age <= 31 ? 10 : 16;
  const persBonus = ['Model Citizen', 'Model Professional', 'Perfectionist', 'Driven', 'Determined', 'Resolute'].includes(
    player.personality ?? '',
  )
    ? 4
    : ['Lazy', 'Casual', 'Complacent'].includes(player.personality ?? '')
      ? -5
      : 0;
  return clamp(Math.round(rawNatFit + ageOffset + persBonus), 45, 99);
}

/**
 * Position-aware annual aging decline:
 * - Outfielders start gently at 31–32 (physicals first, technicals slower, mentals hold near peak) and accelerate at 34+.
 * - Goalkeepers peak later and taper gradually starting at 35–36.
 * - High Natural Fitness (85+) noticeably slows decline.
 * - OVR is recalculated from the actual weighted attribute changes.
 */
export function applyAgingDecline(
  player: Player,
  nextAge: number,
): { overall: number; attributes: Player['attributes']; paceDelta: number; ovrDelta: number } {
  const isGK = player.position === 'GK';
  const declineStartAge = isGK ? 35 : 31;
  if (nextAge < declineStartAge) {
    return { overall: player.overall, attributes: player.attributes, paceDelta: 0, ovrDelta: 0 };
  }

  const natFit = computeNaturalFitnessLongevity(player);
  const natFitMult =
    natFit >= 85
      ? 0.58 + (99 - natFit) * 0.008
      : natFit >= 72
        ? 0.78 + (85 - natFit) * 0.017
        : 1.0 + (72 - natFit) * 0.014;
  const jitter = rand(0.82, 1.18);
  const scale = natFitMult * jitter;
  const attrFloor = 28;
  const cap = (v: number) => clamp(Math.round(v), attrFloor, 99);

  if (isGK) {
    const curve =
      nextAge === 35
        ? { phys: 1.0, tech: 0.25, ment: 0.0, ovrBase: 0.55 }
        : nextAge === 36
          ? { phys: 1.6, tech: 0.55, ment: 0.1, ovrBase: 0.9 }
          : nextAge === 37
            ? { phys: 2.3, tech: 0.95, ment: 0.25, ovrBase: 1.35 }
            : nextAge === 38
              ? { phys: 3.1, tech: 1.35, ment: 0.45, ovrBase: 1.85 }
              : { phys: 4.0, tech: 1.85, ment: 0.7, ovrBase: 2.4 };

    const a = player.attributes;
    const nextAttrs: Player['attributes'] = {
      pace: cap(a.pace - stochasticRound(curve.phys * 1.05 * scale)),
      physical: cap(a.physical - stochasticRound(curve.phys * 0.9 * scale)),
      shooting: cap(a.shooting - stochasticRound(curve.tech * 0.5 * scale)),
      passing: cap(a.passing - stochasticRound(curve.tech * 0.55 * scale)),
      dribbling: cap(a.dribbling - stochasticRound(curve.tech * 0.85 * scale)),
      defending: cap(a.defending - stochasticRound(curve.tech * 0.95 * scale)),
      vision: cap(a.vision - stochasticRound(curve.ment * 0.55 * scale)),
      composure: cap(a.composure - stochasticRound(curve.ment * 0.5 * scale)),
    };
    const gkOvrDrop = Math.max(0, stochasticRound(curve.ovrBase * scale));
    const nextOvr = Math.max(48, player.overall - gkOvrDrop);
    return {
      overall: nextOvr,
      attributes: nextAttrs,
      paceDelta: nextAttrs.pace - a.pace,
      ovrDelta: nextOvr - player.overall,
    };
  }

  // Outfield aging curves: physicals drop first & fastest, technicals slower, mentals hold near peak into mid-30s
  const curve =
    nextAge === 31
      ? { phys: 1.0, tech: 0.12, ment: -0.15 }
      : nextAge === 32
        ? { phys: 1.7, tech: 0.35, ment: 0.0 }
        : nextAge === 33
          ? { phys: 2.5, tech: 0.65, ment: 0.15 }
          : nextAge === 34
            ? { phys: 3.4, tech: 1.05, ment: 0.3 }
            : nextAge === 35
              ? { phys: 4.3, tech: 1.45, ment: 0.45 }
              : nextAge === 36
                ? { phys: 5.1, tech: 1.9, ment: 0.65 }
                : nextAge === 37
                  ? { phys: 5.8, tech: 2.35, ment: 0.85 }
                  : { phys: 6.4, tech: 2.8, ment: 1.1 };

  const a = player.attributes;
  const mentDelta = (mult: number) =>
    curve.ment < 0 ? -stochasticRound(curve.ment * mult) : -stochasticRound(curve.ment * mult * scale);
  const nextAttrs: Player['attributes'] = {
    pace: cap(a.pace - stochasticRound(curve.phys * 1.15 * scale)),
    physical: cap(a.physical - stochasticRound(curve.phys * 0.88 * scale)),
    dribbling: cap(a.dribbling - stochasticRound(curve.tech * 1.05 * scale)),
    shooting: cap(a.shooting - stochasticRound(curve.tech * 0.85 * scale)),
    defending: cap(a.defending - stochasticRound(curve.tech * 0.72 * scale)),
    passing: cap(a.passing - stochasticRound(curve.tech * 0.65 * scale)),
    vision: cap(a.vision + mentDelta(0.65)),
    composure: cap(a.composure + mentDelta(0.55)),
  };

  // Recalculate OVR cleanly from position-weighted attribute changes
  const w = POSITION_OVR_WEIGHTS[player.position];
  const weightedDelta =
    (nextAttrs.pace - a.pace) * w.pace +
    (nextAttrs.shooting - a.shooting) * w.shooting +
    (nextAttrs.passing - a.passing) * w.passing +
    (nextAttrs.dribbling - a.dribbling) * w.dribbling +
    (nextAttrs.defending - a.defending) * w.defending +
    (nextAttrs.physical - a.physical) * w.physical +
    (nextAttrs.vision - a.vision) * w.vision +
    (nextAttrs.composure - a.composure) * w.composure;

  // Never let aging decline raise OVR; round negative weighted delta stochastically for smooth year-over-year taper
  const ovrDrop = weightedDelta < 0 ? stochasticRound(Math.abs(weightedDelta)) : 0;
  const nextOvr = Math.max(45, player.overall - ovrDrop);
  return {
    overall: nextOvr,
    attributes: nextAttrs,
    paceDelta: nextAttrs.pace - a.pace,
    ovrDelta: nextOvr - player.overall,
  };
}

/**
 * Computes annual retirement probability at season rollover (after incrementing age).
 * - Outfielders: small chance at 34–35, rising steeply 36–38, guaranteed by 40.
 * - Goalkeepers: small chance at 37–38, rising steeply 39–41, guaranteed by 43.
 */
export function computeRetirementChance(
  player: Player,
  options: { isFreeAgent: boolean; wasInjured: boolean },
): number {
  if (player.isYouthProspect || player.freezeAttributes) return 0;
  const isGK = player.position === 'GK';
  const age = player.age;

  let base = 0;
  if (isGK) {
    if (age >= 43) return 1.0;
    if (age === 42) base = 0.94;
    else if (age === 41) base = 0.86;
    else if (age === 40) base = 0.68;
    else if (age === 39) base = 0.42;
    else if (age === 38) base = 0.18;
    else if (age === 37) base = 0.07;
    else return 0;
  } else {
    if (age >= 40) return 1.0;
    if (age === 39) base = 0.92;
    else if (age === 38) base = 0.8;
    else if (age === 37) base = 0.58;
    else if (age === 36) base = 0.34;
    else if (age === 35) base = 0.15;
    else if (age === 34) base = 0.06;
    else return 0;
  }

  let chance = base;
  if (player.overall < 70) chance += 0.16;
  else if (player.overall >= 83) chance -= 0.08;
  if (options.wasInjured) chance += 0.15;
  if (options.isFreeAgent) chance += 0.22;
  if (computeNaturalFitnessLongevity(player) >= 85) chance -= 0.06;
  return clamp(chance, 0.02, 0.98);
}

/** Position-weighted attribute scaling so elite playmakers/wingers don't inflate Strength/Defending/Heading to 90+. */
function nudgeAttributes(attrs: Player['attributes'], delta: number, position?: Position): Player['attributes'] {
  const c = (v: number, maxCap = 99) => clamp(Math.round(v), 1, maxCap);
  if (delta <= 0) {
    // Decline hits physical/pace slightly harder than composure/vision/passing
    return {
      pace: c(attrs.pace + Math.round(delta * 1.15)),
      shooting: c(attrs.shooting + delta),
      passing: c(attrs.passing + Math.round(delta * 0.85)),
      dribbling: c(attrs.dribbling + delta),
      defending: c(attrs.defending + Math.round(delta * 0.9)),
      physical: c(attrs.physical + Math.round(delta * 1.1)),
      vision: c(attrs.vision + Math.round(delta * 0.8)),
      composure: c(attrs.composure + Math.round(delta * 0.75)),
    };
  }
  // Growth weights per position prevent non-core stats from inflating uniformly with OVR
  const weights: Record<Position, Record<keyof Player['attributes'], number>> = {
    GK: { pace: 0.35, shooting: 0.20, passing: 0.80, dribbling: 0.35, defending: 0.95, physical: 0.75, vision: 0.75, composure: 0.95 },
    CB: { pace: 0.70, shooting: 0.25, passing: 0.70, dribbling: 0.45, defending: 1.00, physical: 0.95, vision: 0.55, composure: 0.85 },
    LB: { pace: 0.95, shooting: 0.45, passing: 0.85, dribbling: 0.80, defending: 0.90, physical: 0.75, vision: 0.70, composure: 0.75 },
    RB: { pace: 0.95, shooting: 0.45, passing: 0.85, dribbling: 0.80, defending: 0.90, physical: 0.75, vision: 0.70, composure: 0.75 },
    DM: { pace: 0.70, shooting: 0.55, passing: 0.95, dribbling: 0.75, defending: 0.95, physical: 0.85, vision: 0.85, composure: 0.90 },
    CM: { pace: 0.75, shooting: 0.70, passing: 1.00, dribbling: 0.90, defending: 0.65, physical: 0.60, vision: 0.95, composure: 0.90 },
    AM: { pace: 0.85, shooting: 0.90, passing: 1.00, dribbling: 1.00, defending: 0.20, physical: 0.28, vision: 1.00, composure: 0.95 },
    LW: { pace: 0.95, shooting: 0.90, passing: 0.85, dribbling: 1.00, defending: 0.20, physical: 0.32, vision: 0.85, composure: 0.85 },
    RW: { pace: 0.95, shooting: 0.90, passing: 0.85, dribbling: 1.00, defending: 0.20, physical: 0.32, vision: 0.85, composure: 0.85 },
    ST: { pace: 0.85, shooting: 1.00, passing: 0.55, dribbling: 0.85, defending: 0.15, physical: 0.80, vision: 0.60, composure: 0.95 },
  };
  const w = position ? weights[position] : { pace: 0.85, shooting: 0.85, passing: 0.85, dribbling: 0.85, defending: 0.85, physical: 0.85, vision: 0.85, composure: 0.85 };
  const grow = (val: number, mult: number, cap = 99) => {
    const raw = delta * mult;
    const whole = Math.floor(raw);
    const frac = raw - whole;
    const inc = whole + (Math.random() < frac ? 1 : 0);
    return c(val + inc, cap);
  };
  const isAttCreator = position === 'AM' || position === 'LW' || position === 'RW';
  const defCap = isAttCreator ? 62 : position === 'ST' ? 58 : 98;
  const phyCap = isAttCreator ? 74 : position === 'CM' ? 84 : 98;
  let shootNext = grow(attrs.shooting, w.shooting);
  // Taper high-end ST finishing growth so multi-season saves don't drift into 95–99 finishing robots
  if (position === 'ST' && attrs.shooting >= 86) {
    shootNext = Math.min(94, attrs.shooting + Math.max(0, Math.round(delta * 0.55)));
  } else if (attrs.shooting >= 91) {
    shootNext = Math.min(95, attrs.shooting + Math.max(0, Math.round(delta * 0.5)));
  }
  return {
    pace: grow(attrs.pace, w.pace),
    shooting: c(shootNext),
    passing: grow(attrs.passing, w.passing),
    dribbling: grow(attrs.dribbling, w.dribbling),
    defending: grow(attrs.defending, w.defending, defCap),
    physical: grow(attrs.physical, w.physical, phyCap),
    vision: grow(attrs.vision, w.vision),
    composure: grow(attrs.composure, w.composure),
  };
}

export const MAX_ACADEMY_SIZE = 12;

export function getDevelopmentFocusHint(focus?: DevelopmentFocus): string {
  switch (focus) {
    case 'Finishing': return 'SHO + COM';
    case 'Playmaking': return 'PAS + VIS';
    case 'Defending': return 'DEF + PHY';
    case 'Physical': return 'PAC + PHY';
    case 'Technical': return 'DRI + PAS';
    case 'Tactical': return 'VIS + COM';
    case 'Goalkeeping': return 'PHY + COM';
    case 'Balanced':
    default: return 'All-round';
  }
}

export type MiniAttrKey = 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical';

/** Returns the mini-grid attributes currently boosted by a youth prospect's Development Focus. */
export function getDevelopmentFocusBoostedAttrs(focus?: DevelopmentFocus): MiniAttrKey[] {
  switch (focus) {
    case 'Finishing': return ['shooting'];
    case 'Playmaking': return ['passing'];
    case 'Defending': return ['defending', 'physical'];
    case 'Physical': return ['pace', 'physical'];
    case 'Technical': return ['dribbling', 'passing'];
    case 'Tactical': return ['passing', 'dribbling'];
    case 'Goalkeeping': return ['physical'];
    case 'Balanced':
    default: return [];
  }
}

/** Returns realistic borrowing clubs sorted best-fit first for an outgoing youth/senior loan. */
export function getSuitableLoanClubs(
  player: Pick<Player, 'overall' | 'age' | 'position' | 'clubId'>,
  clubs: Club[],
  userClubId: string,
): Club[] {
  const idealStrength = player.age <= 20 ? player.overall + 2 : player.overall + 1;
  return clubs
    .filter((c) => {
      if (c.id === userClubId || c.isGuestEuroClub) return false;
      if (c.strength >= player.overall + 12 && player.age >= 20) return false;
      if (c.strength < player.overall - 16) return false;
      return true;
    })
    .sort((a, b) => {
      const diffA = Math.abs(a.strength - idealStrength);
      const diffB = Math.abs(b.strength - idealStrength);
      return diffA - diffB || b.reputation - a.reputation;
    });
}

/** Applies a +delta OVR bump with +1 targeted growth matching the youth prospect's Development Focus. */
export function nudgeAttributesForYouthFocus(
  attrs: Player['attributes'],
  delta: number,
  position?: Position,
  focus?: DevelopmentFocus,
): Player['attributes'] {
  const next = nudgeAttributes(attrs, delta, position);
  if (delta <= 0 || !focus || focus === 'Balanced') return next;
  const bump = (val: number, isStShoot = false) =>
    clamp(val + 1, 1, isStShoot ? 94 : 95);
  switch (focus) {
    case 'Finishing':
      if (Math.random() < 0.72) next.shooting = bump(next.shooting, position === 'ST');
      else next.composure = bump(next.composure);
      break;
    case 'Playmaking':
      if (Math.random() < 0.55) next.passing = bump(next.passing);
      else next.vision = bump(next.vision);
      break;
    case 'Defending':
      if (Math.random() < 0.65) next.defending = bump(next.defending);
      else next.physical = bump(next.physical);
      break;
    case 'Physical':
      if (Math.random() < 0.55) next.pace = bump(next.pace);
      else next.physical = bump(next.physical);
      break;
    case 'Technical':
      if (Math.random() < 0.6) next.dribbling = bump(next.dribbling);
      else next.passing = bump(next.passing);
      break;
    case 'Tactical':
      if (Math.random() < 0.55) next.vision = bump(next.vision);
      else next.composure = bump(next.composure);
      break;
    case 'Goalkeeping':
      if (Math.random() < 0.55) next.composure = bump(next.composure);
      else next.physical = bump(next.physical);
      break;
  }
  return next;
}

export interface YouthPotentialMeta {
  label: 'Generational Talent' | 'Top Prospect' | 'First-Team Prospect' | 'Squad Depth' | 'Academy Project';
  rangeLabel: string;
  tone: 'amber' | 'emerald' | 'sky' | 'zinc';
}

export function getYouthPotentialTag(player: Pick<Player, 'potential' | 'overall'>): YouthPotentialMeta {
  const pot = player.potential;
  const low = Math.max(player.overall + 1, pot - 3);
  const high = Math.min(97, pot + 2);
  const rangeLabel = `${low}–${high}`;
  if (pot >= 90) return { label: 'Generational Talent', rangeLabel, tone: 'amber' };
  if (pot >= 84) return { label: 'Top Prospect', rangeLabel, tone: 'emerald' };
  if (pot >= 78) return { label: 'First-Team Prospect', rangeLabel, tone: 'sky' };
  if (pot >= 72) return { label: 'Squad Depth', rangeLabel, tone: 'zinc' };
  return { label: 'Academy Project', rangeLabel, tone: 'zinc' };
}

export interface YouthReadinessMeta {
  label: 'On Loan' | 'Ready for First Team' | 'Ready for Loan' | 'Aging Out (21+)' | 'Developing';
  tone: 'emerald' | 'sky' | 'rose' | 'zinc';
  hint: string;
}

export function getYouthReadinessStatus(
  player: Pick<Player, 'overall' | 'age' | 'potential' | 'loanedToClubId'>,
  clubStrength: number,
  loanClubName?: string,
): YouthReadinessMeta {
  if (player.loanedToClubId) {
    return {
      label: 'On Loan',
      tone: 'sky',
      hint: loanClubName
        ? `Developing on loan at ${loanClubName} (+32% XP).`
        : 'Developing on loan (+32% XP).',
    };
  }
  if (player.age >= 21) {
    return {
      label: 'Aging Out (21+)',
      tone: 'rose',
      hint: 'Promote to the senior squad, loan out, or release before next rollover.',
    };
  }
  if (player.overall >= Math.max(66, clubStrength - 9)) {
    return {
      label: 'Ready for First Team',
      tone: 'emerald',
      hint: 'Strong enough for cup minutes and senior bench rotation.',
    };
  }
  if (player.age >= 17 && player.overall >= Math.max(58, clubStrength - 17)) {
    return {
      label: 'Ready for Loan',
      tone: 'sky',
      hint: 'Promote & loan out for faster match-minutes growth (+32% XP).',
    };
  }
  return {
    label: 'Developing',
    tone: 'zinc',
    hint: 'Keep progressing in the academy with a mentor & targeted focus.',
  };
}

/** Single source of truth for Youth Academy facility XP speed, intake bonuses, and wonderkid odds. */
export function getAcademyFacilityMetrics(
  facilities: Record<FacilityKey, FacilityLevel>,
  coaches: Array<{ role?: StaffRole; rating?: number; specialty?: string; youthBoost?: number }> = [],
  clubReputation = 70,
  scouts: Array<{ judgingAbility?: number }> = [],
) {
  const facImpact = getFacilityImpactSummary(facilities);
  const fullCoaches = coaches.filter((c): c is CoachStaff => Boolean(c.role && typeof c.rating === 'number'));
  const hasRoles = fullCoaches.length > 0;
  const fx = hasRoles ? computeClubStaffEffects(fullCoaches) : null;
  const avgYouthFallback = coaches.length > 0
    ? coaches.reduce((s, c) => s + (c.youthBoost ?? Math.max(0, Math.round(((c.rating ?? 60) - 60) * 0.35))), 0) / coaches.length
    : 0;
  const avgScoutJudging = scouts.length > 0
    ? scouts.reduce((s, sc) => s + (sc.judgingAbility ?? 65), 0) / scouts.length
    : 65;
  // U21 Coach drives youth weekly XP directly (no longer diluted across all 11 roles!)
  const u21XpMult = fx ? fx.youthXpMult : (0.74 + ((coaches[0]?.rating ?? 65) / 100) * 0.44);
  const xpMultiplier = Number(Math.max(0.55, facImpact.youthGrowthMult * u21XpMult).toFixed(2));
  const academyLvl = facilities.academy?.level ?? 2;
  // Head of Youth Dev drives intake OVR/POT & wonderkid odds directly!
  const hoydWkBonus = fx ? fx.wonderkidOddsBonus : Math.max(0, avgYouthFallback) * 0.003;
  const wonderkidOdds = clamp(
    0.03 +
      (clubReputation >= 82 ? 0.12 : clubReputation >= 70 ? 0.06 : 0.02) +
      (academyLvl - 1) * 0.032 +
      hoydWkBonus,
    0.03,
    0.36,
  );
  const staffOvrBonus = fx ? fx.youthIntakeOvrBonus : 0;
  const staffPotBonus = fx
    ? Math.round(fx.youthIntakePotBonus + fx.scoutIntelBonus * 0.25 + (avgScoutJudging - 65) * 0.12)
    : Math.round(avgYouthFallback * 0.45 + (avgScoutJudging - 65) * 0.15);
  return {
    xpMultiplier,
    youthGrowthMult: facImpact.youthGrowthMult,
    intakeOvrBonus: facImpact.youthIntakeOvrBonus,
    intakePotBonus: facImpact.youthIntakePotBonus,
    staffOvrBonus,
    wonderkidOdds,
    wonderkidOddsPct: Math.round(wonderkidOdds * 100),
    repOvrBonus: Math.round((clubReputation - 60) * 0.14),
    repPotBonus: Math.round((clubReputation - 60) * 0.22),
    staffPotBonus,
    maxAcademySize: MAX_ACADEMY_SIZE,
  };
}

/** Generates a club's annual 3–5 player 16–18yo Youth Intake Class scaled by Academy facilities, coaches, scouts, and reputation. */
export function generateYouthIntakeClass(params: {
  existingPlayers: Player[];
  userClub: Club;
  facilities: Record<FacilityKey, FacilityLevel>;
  coaches?: Array<{ role?: StaffRole; rating?: number; specialty?: string; youthBoost?: number }>;
  scouts?: Array<{ judgingAbility?: number }>;
  season: number;
  count?: number;
}): Player[] {
  const { existingPlayers, userClub, facilities, coaches = [], scouts = [], season } = params;
  syncUsedPlayerNames(existingPlayers);
  const metrics = getAcademyFacilityMetrics(facilities, coaches, userClub.reputation, scouts);
  const intakePositions: Position[] = ['ST', 'CM', 'CB', 'LW', 'AM', 'GK', 'RB', 'LB', 'RW', 'DM'];
  const classSize = params.count ?? Math.min(5, Math.max(3, 3 + ((facilities.academy?.level ?? 2) >= 4 ? 2 : (facilities.academy?.level ?? 2) >= 2 ? 1 : 0)));
  const out: Player[] = [];
  const usedPosCount = new Map<Position, number>();

  for (let i = 0; i < classSize; i++) {
    // Guarantee variety (at least one GK or forward/defender mix when generating 4–5 prospects)
    let pos: Position = pick(intakePositions);
    if (i === 0 && !usedPosCount.has('ST') && Math.random() < 0.45) pos = 'ST';
    else if (i === 1 && !usedPosCount.has('GK') && Math.random() < 0.35) pos = 'GK';
    else if ((usedPosCount.get(pos) ?? 0) >= (pos === 'GK' ? 1 : 2)) {
      const alt = intakePositions.find((p) => (usedPosCount.get(p) ?? 0) === 0);
      if (alt) pos = alt;
    }
    usedPosCount.set(pos, (usedPosCount.get(pos) ?? 0) + 1);

    const isWonderkidRoll = Math.random() < metrics.wonderkidOdds;
    const ovr = Math.round(
      clamp(
        randInt(49, 57) + metrics.intakeOvrBonus * 0.7 + metrics.repOvrBonus * 0.75 + metrics.staffOvrBonus * 0.7 + (isWonderkidRoll ? 5 : 0),
        46,
        74,
      ),
    );
    const pot = Math.round(
      clamp(
        randInt(62, 74) + metrics.intakePotBonus * 0.65 + metrics.repPotBonus * 0.65 + metrics.staffPotBonus * 0.75 + (isWonderkidRoll ? randInt(10, 15) : 0),
        60,
        96,
      ),
    );
    const prospect = createPlayer({
      id: `youth-s${season}-${i}-${randInt(100, 999)}`,
      clubId: userClub.id,
      position: pos,
      overall: ovr,
      age: randInt(16, 18),
      potential: Math.max(ovr + 8, pot),
      isYouthProspect: true,
      scoutProgress: 100,
      season,
    });
    // Guarantee every intake prospect has at least one visible scouting trait tag
    if (prospect.traits.length === 0) {
      const elig = getEligibleTraitsForPosition(pos).map((t) => t.id);
      if (elig.length > 0) prospect.traits = [pick(elig)];
    }
    out.push(prospect);
  }
  return out;
}

/** Threshold below which Season 2+ saves trigger a one-time AI newgen catch-up wave. */
export const AI_U21_SHORTAGE_THRESHOLD = 2.0;

const TALENT_FACTORY_LEAGUES = new Set(['por-1', 'ned-1', 'fra-1', 'esp-1', 'ger-1']);

const TALENT_FACTORY_CLUBS = new Set([
  'barcelona', 'ajax', 'benfica', 'sporting', 'porto', 'dortmund', 'lyon', 'monaco',
  'psg', 'realmadrid', 'atletico', 'realsociedad', 'bilbao', 'psv', 'feyenoord',
  'leipzig', 'arsenal', 'chelsea', 'mancity', 'liverpool', 'brighton', 'atalanta',
  'milan', 'inter', 'juventus', 'roma', 'rennes', 'lille', 'az', 'leverkusen',
  'stuttgart', 'southampton', 'westham', 'tottenham', 'manutd', 'sevilla', 'valencia',
  'villarreal', 'braga', 'guimaraes', 'twente', 'schalke', 'frankfurt', 'nice',
  'toulouse', 'lens', 'torino', 'fiorentina', 'bologna', 'empoli',
]);

const INTERNATIONAL_NEWGEN_POOL: Array<{ region: ScoutRegion; nationalities: string[]; weight: number }> = [
  { region: 'South America & World', nationalities: ['Brazil', 'Argentina', 'Uruguay', 'Colombia', 'Chile', 'Ecuador', 'Japan', 'USA', 'Mexico'], weight: 0.34 },
  { region: 'Africa', nationalities: ['Nigeria', 'Senegal', 'Morocco', 'Ivory Coast', 'Ghana', 'Cameroon', 'Egypt', 'Algeria'], weight: 0.28 },
  { region: 'Mainland Europe', nationalities: ['France', 'Spain', 'Portugal', 'Netherlands', 'Croatia', 'Belgium', 'Serbia', 'Denmark', 'Sweden', 'Poland', 'Norway', 'Austria', 'Switzerland', 'Italy', 'Germany'], weight: 0.28 },
  { region: 'UK & Ireland', nationalities: ['England', 'Scotland', 'Ireland', 'Wales', 'Northern Ireland'], weight: 0.10 },
];

const AI_NEWGEN_POS_POOL: Position[] = ['GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST'];

function pickInternationalOrigin(): { region: ScoutRegion; nationality: string } {
  let r = Math.random();
  for (const bucket of INTERNATIONAL_NEWGEN_POOL) {
    r -= bucket.weight;
    if (r <= 0) {
      return { region: bucket.region, nationality: pick(bucket.nationalities) };
    }
  }
  const fallback = INTERNATIONAL_NEWGEN_POOL[0];
  return { region: fallback.region, nationality: pick(fallback.nationalities) };
}

/** Computes the average number of U21 (age <= 21) senior players per playable AI club. */
export function computeAiAvgU21PerClub(players: Player[], clubs: Club[], userClubId: string): number {
  const aiClubIds = new Set(clubs.filter((c) => !c.isGuestEuroClub && c.id !== userClubId).map((c) => c.id));
  if (aiClubIds.size === 0) return 0;
  let u21Count = 0;
  for (const p of players) {
    if (p.clubId && aiClubIds.has(p.clubId) && !p.isYouthProspect && p.age <= 21) {
      u21Count++;
    }
  }
  return u21Count / aiClubIds.size;
}

/**
 * Global AI Youth Intake Pipeline across all 14 playable leagues:
 * - Spawns 2–3 newgen prospects per AI club (aged 16–18 on rollover, 17–20 on catch-up wave).
 * - Scales OVR/POT & wonderkid odds by club reputation, division, and talent-factory status.
 * - ~80% domestic / ~20% international origins feeding all 4 scouting regions.
 * - Keeps positional balance (GK/DEF/MID/FWD) and trims surplus aging reserves to keep AI rosters at ~22–28.
 */
export function runGlobalAiYouthIntake(params: {
  players: Player[];
  clubs: Club[];
  userClubId: string;
  season: number;
  mode: 'rollover' | 'catch-up';
}): {
  players: Player[];
  spawnedCount: number;
  wonderkidCount: number;
  trimmedCount: number;
  topWonderkids: Array<{ player: Player; clubName: string; clubShort: string }>;
  newsItems: NewsItem[];
} {
  const { clubs, userClubId, season, mode } = params;
  const nextPlayers = [...params.players];
  syncUsedPlayerNames(nextPlayers);

  // Build club player index once for O(N) performance across all 14 leagues
  const byClub = new Map<string, Player[]>();
  for (const p of nextPlayers) {
    if (!p.clubId || p.isYouthProspect) continue;
    let list = byClub.get(p.clubId);
    if (!list) {
      list = [];
      byClub.set(p.clubId, list);
    }
    list.push(p);
  }

  let spawnedCount = 0;
  let wonderkidCount = 0;
  let trimmedCount = 0;
  const spawnedWonderkids: Array<{ player: Player; clubName: string; clubShort: string }> = [];
  const MAX_AI_ROSTER = 25;
  const MIN_AI_ROSTER = 20;

  for (const c of clubs) {
    if (c.isGuestEuroClub || c.id === userClubId) continue;

    const squad = byClub.get(c.id) ?? [];
    const leagueDef = LEAGUES[c.leagueId ?? 'eng-1'];
    const isDiv1 = (leagueDef?.division ?? 1) === 1;
    const isFactoryLeague = TALENT_FACTORY_LEAGUES.has(c.leagueId ?? '');
    const isFactoryClub = TALENT_FACTORY_CLUBS.has(c.id);

    // Count positional groups & current U21s
    let gkCount = 0;
    let defCount = 0;
    let midCount = 0;
    let fwdCount = 0;
    let u21Count = 0;
    for (const p of squad) {
      if (p.position === 'GK') gkCount++;
      else if (p.position === 'CB' || p.position === 'LB' || p.position === 'RB') defCount++;
      else if (p.position === 'DM' || p.position === 'CM' || p.position === 'AM') midCount++;
      else fwdCount++;
      if (p.age <= 21) u21Count++;
    }

    // Decide how many prospects to spawn
    let intakeCount = 0;
    if (mode === 'catch-up') {
      intakeCount = u21Count < 3 ? Math.min(3, 3 - u21Count) : 0;
      if (gkCount < 2) intakeCount = Math.max(intakeCount, 2 - gkCount);
    } else {
      const shortage = Math.max(0, MIN_AI_ROSTER - squad.length);
      const baseCount = c.reputation >= 80 || isFactoryClub ? (Math.random() < 0.45 ? 3 : 2) : Math.random() < 0.25 ? 3 : 2;
      intakeCount = Math.min(4, Math.max(baseCount, Math.min(4, shortage)));
    }
    if (intakeCount <= 0) continue;

    // Priority positional replenishment so no line goes extinct
    const priorityPositions: Position[] = [];
    if (gkCount < 2) priorityPositions.push('GK');
    if (gkCount < 1) priorityPositions.push('GK');
    if (defCount < 5) priorityPositions.push(pick(['CB', 'CB', 'LB', 'RB']));
    if (midCount < 5) priorityPositions.push(pick(['CM', 'DM', 'AM']));
    if (fwdCount < 4) priorityPositions.push(pick(['ST', 'LW', 'RW']));

    // Wonderkid probability scales by reputation, division & talent-factory heritage
    // Target: ~25–45 new 85+ POT AI wonderkids per season globally across ~269 AI clubs
    const repNorm = clamp((c.reputation - 45) / 50, 0, 1);
    const wonderkidChance = clamp(
      0.015 + repNorm * 0.05 + (isDiv1 ? 0.012 : 0) + (isFactoryLeague ? 0.012 : 0) + (isFactoryClub ? 0.032 : 0),
      0.012,
      0.13,
    );

    const domesticRegion = getCountryRegion(c.country ?? 'ENG');
    const domesticNat = getCountryNationality(c.country ?? 'ENG');
    const divBonus = isDiv1 ? 2 : 0;

    for (let k = 0; k < intakeCount; k++) {
      const pos: Position = priorityPositions[k] ?? pick(AI_NEWGEN_POS_POOL);
      const isInternational = Math.random() < 0.2;
      const origin = isInternational
        ? pickInternationalOrigin()
        : { region: domesticRegion, nationality: domesticNat };

      const isWonderkid = Math.random() < wonderkidChance;
      const age = mode === 'catch-up' ? randInt(17, 20) : randInt(16, 18);

      const ovrBase =
        mode === 'catch-up'
          ? randInt(52, 61) + (c.reputation - 52) * 0.29 + divBonus + (age - 17) * 2
          : randInt(48, 56) + (c.reputation - 50) * 0.27 + divBonus;
      const ovr = Math.round(clamp(ovrBase + (isWonderkid ? randInt(4, 7) : 0), 46, mode === 'catch-up' ? 76 : 72));

      let pot: number;
      if (isWonderkid) {
        const minWk = c.reputation >= 82 || isFactoryClub ? 87 : 85;
        const maxWk = c.reputation >= 86 || isFactoryClub ? 95 : 91;
        pot = Math.round(clamp(randInt(minWk, maxWk), ovr + 12, 95));
      } else {
        const potBase = randInt(60, 74) + (c.reputation - 50) * 0.29 + divBonus;
        pot = Math.round(clamp(potBase, ovr + 8, 84));
      }

      const newgen = createPlayer({
        id: `ai-ng-${c.id}-s${season}-${mode === 'catch-up' ? 'c' : 'r'}${k}-${randInt(10, 99)}`,
        clubId: c.id,
        position: pos,
        overall: ovr,
        age,
        potential: pot,
        region: origin.region,
        nationality: origin.nationality,
        isYouthProspect: false,
        scoutProgress: mode === 'catch-up' ? randInt(10, 35) : randInt(8, 28),
        season,
      });
      // Authentic rookie profile (no fake 60 senior caps at age 16)
      newgen.contractYears = randInt(3, 5);
      newgen.clubCaps = 0;
      newgen.clubGoals = 0;
      newgen.clubSeasons = 1;
      newgen.clubTrophies = 0;
      if (isWonderkid) {
        newgen.breakoutMomentum = Math.max(newgen.breakoutMomentum, randInt(48, 68));
      }

      nextPlayers.push(newgen);
      squad.push(newgen);
      spawnedCount++;
      if (pos === 'GK') gkCount++;
      else if (pos === 'CB' || pos === 'LB' || pos === 'RB') defCount++;
      else if (pos === 'DM' || pos === 'CM' || pos === 'AM') midCount++;
      else fwdCount++;

      if (pot >= 85) {
        wonderkidCount++;
        spawnedWonderkids.push({ player: newgen, clubName: c.name, clubShort: c.shortName });
      }
    }

    // Squad-size discipline: keep AI rosters ~22–25 by releasing low-POT youth busts & surplus low-OVR reserves
    if (squad.length > MAX_AI_ROSTER) {
      let currentGks = gkCount;
      const trimCandidates = [...squad]
        .filter((p) => !p.loanedFromClubId && !p.loanedToClubId && !p.preContractAgreement && p.age >= 19)
        .sort((a, b) => {
          // Prioritize releasing low-POT academy graduates (19–22) who won't break through, then lowest-OVR reserves
          const aBust = a.age >= 19 && a.age <= 22 && a.potential < c.strength - 2 && a.overall < c.strength - 10 ? 0 : 1;
          const bBust = b.age >= 19 && b.age <= 22 && b.potential < c.strength - 2 && b.overall < c.strength - 10 ? 0 : 1;
          if (aBust !== bBust) return aBust - bBust;
          return a.overall - b.overall || a.potential - b.potential || b.age - a.age;
        });

      let excess = squad.length - MAX_AI_ROSTER;
      for (const cand of trimCandidates) {
        if (excess <= 0) break;
        if (cand.position === 'GK' && currentGks <= 2) continue;
        if (cand.potential >= 85) continue;
        const idx = nextPlayers.findIndex((x) => x.id === cand.id);
        if (idx >= 0) {
          nextPlayers[idx] = {
            ...nextPlayers[idx],
            clubId: null,
            wage: 0,
            contractYears: 0,
            transferListed: false,
            playingTimeHappiness: 'Happy',
          };
          if (cand.position === 'GK') currentGks--;
          excess--;
          trimmedCount++;
        }
      }
    }
  }

  const topWonderkids = [...spawnedWonderkids]
    .sort((a, b) => b.player.potential - a.player.potential || b.player.overall - a.player.overall)
    .slice(0, 6);

  const newsItems: NewsItem[] = [];
  if (topWonderkids.length > 0 && (mode === 'rollover' || spawnedCount > 0)) {
    const headlineList = topWonderkids
      .slice(0, 4)
      .map((w) => `${w.player.name} (${w.clubShort}, ${w.player.position}, ${w.player.age}y, ${w.player.potential} POT)`)
      .join(' · ');
    newsItems.push({
      id: `news-ai-intake-${mode}-s${season}`,
      week: 1,
      season,
      category: 'Youth',
      headlineTag: mode === 'catch-up' ? 'Global Scouting Catch-Up' : 'Global Intake Roundup',
      author: 'Global Scouting Network',
      title:
        mode === 'catch-up'
          ? `Global Youth Wave: ${wonderkidCount} wonderkids emerge across Europe`
          : `Top Global Wonderkids of the Season ${season} Intake`,
      body: `${spawnedCount} new academy prospects entered squads across all 14 leagues (${wonderkidCount} rated 85+ POT). Standout talents include ${headlineList}. Dispatch scouts to uncover their full reports.`,
      read: false,
      impact: `${wonderkidCount} Wonderkids`,
      stats: [
        { label: 'Newgens Spawned', value: String(spawnedCount), tone: 'sky' },
        { label: '85+ POT Gems', value: String(wonderkidCount), tone: 'emerald' },
        { label: 'Top Ceiling', value: `${topWonderkids[0].player.potential} POT`, tone: 'amber' },
        { label: 'Leagues Covered', value: '14 Leagues', tone: 'sky' },
      ],
      details: topWonderkids.map(
        (w) =>
          `${w.player.name} (${w.player.age} yrs, ${w.player.nationality}, ${w.player.position}) — ${w.clubName} · ${w.player.overall} OVR / ${w.player.potential} POT. Currently lightly scouted (${w.player.scoutProgress}%).`,
      ),
      actionTab: 'scouting',
      actionLabel: 'Scout New Intake',
    });
  }

  return {
    players: nextPlayers,
    spawnedCount,
    wonderkidCount,
    trimmedCount,
    topWonderkids,
    newsItems,
  };
}

export function getSortedStandings(clubs: Club[]): Club[] {
  return [...clubs].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.goalsFor - a.goalsAgainst;
    const gdB = b.goalsFor - b.goalsAgainst;
    if (gdB !== gdA) return gdB - gdA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.name.localeCompare(b.name);
  });
}

/** Selects a club's strongest starting XI (respecting injuries & optional fitness weight). */
export function selectStrongestXI(pool: Player[], maxCount = 11, preferFresh = false): Player[] {
  const healthy = pool.filter((p) => !p.isYouthProspect && !p.injury && !p.loanedToClubId && !(p.suspendedMatches && p.suspendedMatches > 0));
  const src = healthy.length >= 7 ? healthy : pool.filter((p) => !p.isYouthProspect && !p.loanedToClubId && !(p.suspendedMatches && p.suspendedMatches > 0));
  const score = (p: Player) => p.overall * (preferFresh ? 0.8 + (p.fitness / 100) * 0.28 : 1.0);
  const sorted = [...src].sort((a, b) => score(b) - score(a));
  const out: Player[] = [];
  const used = new Set<string>();
  const want: Position[][] = [
    ['GK'],
    ['CB'], ['CB'],
    ['LB', 'CB'], ['RB', 'CB'],
    ['DM', 'CM'], ['CM', 'DM'],
    ['AM', 'CM'],
    ['LW', 'RW', 'AM'], ['RW', 'LW', 'AM'],
    ['ST'],
  ];
  for (const posPrefs of want) {
    if (out.length >= maxCount) break;
    const found = sorted.find((p) => !used.has(p.id) && posPrefs.includes(p.position));
    if (found) {
      used.add(found.id);
      out.push(found);
    }
  }
  for (const p of sorted) {
    if (out.length >= maxCount) break;
    if (!used.has(p.id)) {
      used.add(p.id);
      out.push(p);
    }
  }
  return out;
}

/** Auto-picks the user's best starting XI + 9-player bench strictly respecting natural positions, injuries, suspensions, and fitness. Falls back to eligible academy cover if fewer than 11 seniors are fit. */
export function buildAutoSquadLineup(players: Player[], tactics: TacticsConfig): TacticsConfig {
  const rankPool = (pool: Player[]) =>
    [...pool].sort((a, b) => {
      const aScore = a.overall * (0.82 + (a.fitness / 100) * 0.2 + (a.sharpness / 100) * 0.06) + (a.fitness < 68 ? -10 : 0);
      const bScore = b.overall * (0.82 + (b.fitness / 100) * 0.2 + (b.sharpness / 100) * 0.06) + (b.fitness < 68 ? -10 : 0);
      return bScore - aScore;
    });
  const isAvailable = (p: Player) => !p.injury && !p.loanedToClubId && !(p.suspendedMatches && p.suspendedMatches > 0);
  const seniors = rankPool(players.filter((p) => !p.isYouthProspect && isAvailable(p)));
  const youthCover = seniors.length < 11 ? rankPool(players.filter((p) => p.isYouthProspect && isAvailable(p))) : [];
  const available = [...seniors, ...youthCover];
  const slots = getEffectiveFormationSlots(tactics);
  const slotPlayerIds = assignPlayersToSlots(available, slots, { preferHealthy: true });
  const chosen = new Set(slotPlayerIds.filter(Boolean));
  const benchPlayerIds = available
    .filter((p) => !chosen.has(p.id))
    .slice(0, 9)
    .map((p) => p.id);
  return { ...tactics, slotPlayerIds, benchPlayerIds };
}

/** Keeps state.tactics synced with the Assistant Manager's best eligible XI/Bench strictly when Auto Squad is ON. */
export function syncAutoSquadLineupIfEnabled(
  players: Player[],
  userClubId: string,
  tactics: TacticsConfig,
  delegation?: ClubDelegation,
): TacticsConfig {
  if (!delegation?.autoSquadSelection) return tactics;
  return buildAutoSquadLineup(
    players.filter((p) => p.clubId === userClubId),
    tactics,
  );
}

export type LineupIssueReason = 'injured' | 'suspended' | 'loaned-out' | 'missing' | 'duplicate';

export interface LineupEligibilityIssue {
  slot: 'starter' | 'bench';
  slotIndex: number;
  positionLabel: string;
  playerId: string;
  playerName: string;
  reason: LineupIssueReason;
  detail: string;
}

export interface LineupEligibilityReport {
  ok: boolean;
  canForceProceed: boolean;
  hasBlockingStarterIssues: boolean;
  hasBenchIssues: boolean;
  issues: LineupEligibilityIssue[];
  starterIssues: LineupEligibilityIssue[];
  benchIssues: LineupEligibilityIssue[];
  eligibleSeniorCount: number;
  eligibleYouthCount: number;
  totalEligibleCount: number;
}

function formatSuspensionDetail(player: Player): string {
  const m = Math.max(1, player.suspendedMatches ?? 1);
  const mLabel = `${m} match${m === 1 ? '' : 'es'}`;
  if (player.suspensionReason === 'red') return `Suspended (Red Card · ${mLabel})`;
  if (player.suspensionReason === 'yellow') return `Suspended (5 Yellows · ${mLabel})`;
  return `Suspended (${mLabel})`;
}

/** Validates both Starting XI and bench eligibility before entering or simulating a match. */
export function validateMatchdayLineup(
  players: Player[],
  userClubId: string,
  tactics: TacticsConfig,
): LineupEligibilityReport {
  const slots = getEffectiveFormationSlots(tactics);
  const byId = new Map(players.map((p) => [p.id, p]));
  const isPlayerFitForClub = (p: Player) =>
    p.clubId === userClubId && !p.loanedToClubId && !p.injury && (p.suspendedMatches ?? 0) === 0;

  const eligibleSeniorCount = players.filter((p) => !p.isYouthProspect && isPlayerFitForClub(p)).length;
  const eligibleYouthCount = players.filter((p) => p.isYouthProspect && isPlayerFitForClub(p)).length;
  const totalEligibleCount = eligibleSeniorCount + eligibleYouthCount;

  const starterIssues: LineupEligibilityIssue[] = [];
  const benchIssues: LineupEligibilityIssue[] = [];
  const seenStarters = new Set<string>();
  const seenBench = new Set<string>();

  const checkPlayerEligibility = (
    slot: 'starter' | 'bench',
    slotIndex: number,
    positionLabel: string,
    playerId: string,
    seenSet: Set<string>,
    crossSet?: Set<string>,
  ): LineupEligibilityIssue | null => {
    if (!playerId) {
      return slot === 'starter'
        ? { slot, slotIndex, positionLabel, playerId: '', playerName: 'Empty Slot', reason: 'missing', detail: `No player assigned to ${positionLabel}` }
        : null;
    }
    const p = byId.get(playerId);
    if (!p || p.clubId !== userClubId) {
      return {
        slot,
        slotIndex,
        positionLabel,
        playerId,
        playerName: p?.name ?? 'Unknown Player',
        reason: 'missing',
        detail: 'No longer in club squad',
      };
    }
    if (p.loanedToClubId) {
      return {
        slot,
        slotIndex,
        positionLabel,
        playerId: p.id,
        playerName: p.name,
        reason: 'loaned-out',
        detail: 'Currently out on loan',
      };
    }
    if (p.injury) {
      const wks = Math.max(1, p.injury.weeksRemaining ?? 1);
      return {
        slot,
        slotIndex,
        positionLabel,
        playerId: p.id,
        playerName: p.name,
        reason: 'injured',
        detail: `Injured (${p.injury.type} · ${wks} week${wks === 1 ? '' : 's'})`,
      };
    }
    if ((p.suspendedMatches ?? 0) > 0) {
      return {
        slot,
        slotIndex,
        positionLabel,
        playerId: p.id,
        playerName: p.name,
        reason: 'suspended',
        detail: formatSuspensionDetail(p),
      };
    }
    if (crossSet?.has(p.id)) {
      return {
        slot,
        slotIndex,
        positionLabel,
        playerId: p.id,
        playerName: p.name,
        reason: 'duplicate',
        detail: 'Already selected in Starting XI',
      };
    }
    if (seenSet.has(p.id)) {
      return {
        slot,
        slotIndex,
        positionLabel,
        playerId: p.id,
        playerName: p.name,
        reason: 'duplicate',
        detail: slot === 'starter' ? 'Selected in multiple starting slots' : 'Listed twice on the bench',
      };
    }
    seenSet.add(p.id);
    return null;
  };

  for (let i = 0; i < slots.length; i++) {
    const pid = tactics.slotPlayerIds[i] ?? '';
    const issue = checkPlayerEligibility('starter', i, slots[i].position, pid, seenStarters);
    if (issue) starterIssues.push(issue);
  }

  for (let i = 0; i < (tactics.benchPlayerIds ?? []).length; i++) {
    const pid = tactics.benchPlayerIds[i] ?? '';
    if (!pid) continue;
    const issue = checkPlayerEligibility('bench', i, 'SUB', pid, seenBench, seenStarters);
    if (issue) benchIssues.push(issue);
  }

  const issues = [...starterIssues, ...benchIssues];
  const hasBlockingStarterIssues = starterIssues.length > 0;
  const hasBenchIssues = benchIssues.length > 0;

  return {
    ok: !hasBlockingStarterIssues && !hasBenchIssues,
    canForceProceed: totalEligibleCount < 11,
    hasBlockingStarterIssues,
    hasBenchIssues,
    issues,
    starterIssues,
    benchIssues,
    eligibleSeniorCount,
    eligibleYouthCount,
    totalEligibleCount,
  };
}

/**
 * Replaces only unavailable/empty/duplicate Starting XI slots with the highest-rated
 * eligible players in natural positions (preserving GK and healthy starters), and clears/refills
 * unavailable bench slots. Pulls academy cover automatically if fewer than 11 seniors are fit.
 */
export function autoFixLineupEligibility(
  players: Player[],
  userClubId: string,
  tactics: TacticsConfig,
): { tactics: TacticsConfig; replacedStarters: number; clearedBench: number; pulledYouthCount: number } {
  const slots = getEffectiveFormationSlots(tactics);
  const byId = new Map(players.map((p) => [p.id, p]));
  const isEligible = (p: Player | undefined): p is Player =>
    Boolean(p && p.clubId === userClubId && !p.loanedToClubId && !p.injury && (p.suspendedMatches ?? 0) === 0);

  const fitSeniors = players.filter((p) => !p.isYouthProspect && isEligible(p));
  const fitYouths = players.filter((p) => p.isYouthProspect && isEligible(p));

  const newSlotIds: string[] = new Array(slots.length).fill('');
  const used = new Set<string>();
  let replacedStarters = 0;
  let pulledYouthCount = 0;

  // 1) Preserve every valid unique starter already in place
  for (let i = 0; i < slots.length; i++) {
    const pid = tactics.slotPlayerIds[i] ?? '';
    const p = pid ? byId.get(pid) : undefined;
    if (isEligible(p) && !used.has(p.id)) {
      newSlotIds[i] = p.id;
      used.add(p.id);
    }
  }

  // Helper to score a candidate for a target formation slot
  const pickBestForSlot = (targetPos: Position): Player | undefined => {
    const seniorCands = fitSeniors.filter((p) => !used.has(p.id));
    const youthCands = fitYouths.filter((p) => !used.has(p.id));
    const rank = (pool: Player[]) => {
      if (pool.length === 0) return undefined;
      return [...pool]
        .map((p) => {
          const isGkSlot = targetPos === 'GK';
          const isGkPlayer = p.position === 'GK';
          let posScore = 0;
          if (isGkSlot) {
            posScore = isGkPlayer ? 60 : -60;
          } else if (isGkPlayer) {
            posScore = -60;
          } else if (p.position === targetPos) {
            posScore = 24;
          } else if ((p.secondaryPositions ?? []).includes(targetPos)) {
            posScore = 13;
          } else {
            const lineGroup = (pos: Position) =>
              pos === 'CB' || pos === 'LB' || pos === 'RB' ? 0 : pos === 'DM' || pos === 'CM' || pos === 'AM' ? 1 : 2;
            posScore = lineGroup(p.position) === lineGroup(targetPos) ? 4 : -6;
          }
          const fitAdj = p.fitness >= 78 ? 1.5 : p.fitness < 60 ? -6 : p.fitness < 70 ? -2.5 : 0;
          return { p, score: p.overall + posScore + fitAdj };
        })
        .sort((a, b) => b.score - a.score)[0]?.p;
    };

    // Strict GK preservation across both seniors and academy before outfield makeshift GK
    if (targetPos === 'GK') {
      const seniorGk = rank(seniorCands.filter((p) => p.position === 'GK'));
      if (seniorGk) return seniorGk;
      const youthGk = rank(youthCands.filter((p) => p.position === 'GK'));
      if (youthGk) return youthGk;
    }
    return rank(seniorCands) ?? rank(youthCands);
  };

  // 2) Fill every invalid/empty/duplicate slot (prioritizing GK first)
  const invalidIndices = slots
    .map((s, i) => ({ pos: s.position, i }))
    .filter(({ i }) => !newSlotIds[i])
    .sort((a, b) => (a.pos === 'GK' ? -1 : b.pos === 'GK' ? 1 : a.i - b.i));

  for (const { pos, i } of invalidIndices) {
    const pick = pickBestForSlot(pos);
    if (pick) {
      newSlotIds[i] = pick.id;
      used.add(pick.id);
      if (pick.isYouthProspect) pulledYouthCount++;
    }
    replacedStarters++;
  }

  // 3) Clean unavailable/duplicate bench entries and top up up to 9 eligible players
  const nextBench: string[] = [];
  const prevBench = tactics.benchPlayerIds ?? [];
  let clearedBench = 0;

  for (const pid of prevBench) {
    if (!pid) continue;
    const p = byId.get(pid);
    if (isEligible(p) && !used.has(p.id) && nextBench.length < 9) {
      nextBench.push(p.id);
      used.add(p.id);
    } else {
      clearedBench++;
    }
  }

  const remainingSeniors = fitSeniors
    .filter((p) => !used.has(p.id))
    .sort((a, b) => (b.overall * 0.8 + b.fitness * 0.2) - (a.overall * 0.8 + a.fitness * 0.2));
  for (const p of remainingSeniors) {
    if (nextBench.length >= 9) break;
    nextBench.push(p.id);
    used.add(p.id);
  }
  if (nextBench.length < 5) {
    const remainingYouth = fitYouths
      .filter((p) => !used.has(p.id))
      .sort((a, b) => b.overall - a.overall);
    for (const p of remainingYouth) {
      if (nextBench.length >= 9) break;
      nextBench.push(p.id);
      used.add(p.id);
      pulledYouthCount++;
    }
  }

  return {
    tactics: {
      ...tactics,
      slotPlayerIds: newSlotIds,
      benchPlayerIds: nextBench,
    },
    replacedStarters,
    clearedBench,
    pulledYouthCount,
  };
}

/** Checks whether the club is inside the final 6 months of the season (Bosman pre-contract window). */
export function isBosmanWindowOpen(state: Pick<GameState, 'week' | 'totalWeeks'>): boolean {
  const { bosmanOpenWeek } = getTransferWindowSchedule(state.totalWeeks || 38);
  return state.week >= bosmanOpenWeek;
}

/** True when a contracted player can be approached for a free summer Bosman pre-contract. */
export function isPlayerBosmanEligible(
  player: Player,
  state: Pick<GameState, 'week' | 'totalWeeks' | 'userClubId'>,
  includeUserClub = false,
): boolean {
  if (!isBosmanWindowOpen(state)) return false;
  if (player.isYouthProspect || player.loanedFromClubId || player.clubId === null) return false;
  if (!includeUserClub && player.clubId === state.userClubId) return false;
  if (player.contractYears > 1) return false;
  if (player.preContractAgreement) return false;
  return true;
}

/** Deterministic 0–99 hash so per-season AI contract stances stay consistent across weekly ticks. */
function contractHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0) % 100;
}

/** Backlog threshold used to trigger one-time AI contract renewal catch-up on legacy saves. */
export const AI_CONTRACT_BACKLOG_THRESHOLD = 0.45;

/** Fraction of non-youth, non-loaned-in AI club players currently at <= 1 contract year remaining. */
export function computeAiOneYearRatio(players: Player[], userClubId: string): number {
  let total = 0;
  let expiring = 0;
  for (const p of players) {
    if (!p.clubId || p.clubId === userClubId || p.isYouthProspect || p.loanedFromClubId) continue;
    total++;
    if (p.contractYears <= 1) expiring++;
  }
  return total === 0 ? 0 : expiring / total;
}

/** Computes realistic AI contract renewal wage and length based on player age, OVR, and personality. */
export function computeAiRenewalTerms(player: Player): { wage: number; years: number } {
  const baseMarketWage = estimateWage(player.overall, player.age);
  const personalityWage = getExpectedWageForPersonality(baseMarketWage, player.personality);
  const jitter = 0.94 + (contractHash(`${player.id}-wage-${player.age}`) / 100) * 0.14;
  const targetMarket = Math.max(8, Math.round(personalityWage * jitter));
  let newWage: number;
  if (player.age >= 32) {
    // Veterans settle around current wage or modestly lower market rate
    newWage = Math.max(8, Math.round(Math.min(player.wage * 1.04, Math.max(player.wage * 0.85, targetMarket))));
  } else {
    // Prime/young stars command at least near their existing wage and realistic market bump
    newWage = Math.max(Math.round(player.wage * 0.98), Math.min(Math.round(baseMarketWage * 1.22), targetMarket));
  }

  const lenRoll = contractHash(`${player.id}-len-${player.age}`);
  let years: number;
  if (player.age <= 29) {
    if (player.age <= 24) years = lenRoll < 45 ? 5 : lenRoll < 85 ? 4 : 3;
    else years = lenRoll < 28 ? 5 : lenRoll < 70 ? 4 : 3;
  } else if (player.age <= 32) {
    years = lenRoll < 55 ? 2 : 3;
  } else {
    years = lenRoll < 55 ? 1 : 2;
  }
  return { wage: newWage, years };
}

export interface AiContractRenewalResult {
  players: Player[];
  renewedCount: number;
  refusedCount: number;
  unaffordableCount: number;
  starRenewals: Array<{ playerId: string; playerName: string; clubId: string; clubName: string; overall: number; wage: number; years: number }>;
  newsItems: NewsItem[];
}

/**
 * Proactive AI club contract management pass.
 * - 'mid-season': spreads renewals across weeks before Bosman opens (+ light maintenance after),
 *   protecting core starters, top-rated stars, top-2 GKs, and high-potential U23s.
 * - 'pre-rollover': final sweep before contract years decrement on season rollover.
 * - 'catch-up': one-time backlog repair for legacy multi-season saves where most AI players sit at 1 yr left.
 */
export function runAiContractRenewals(params: {
  players: Player[];
  clubs: Club[];
  userClubId: string;
  season: number;
  week: number;
  totalWeeks: number;
  mode: 'mid-season' | 'pre-rollover' | 'catch-up';
  existingNewsIds?: Set<string>;
  maxNewsItems?: number;
}): AiContractRenewalResult {
  const { clubs, userClubId, season, week, totalWeeks, mode, existingNewsIds } = params;
  const maxNewsItems = params.maxNewsItems ?? (mode === 'mid-season' ? 2 : mode === 'catch-up' ? 1 : 0);
  const { bosmanOpenWeek } = getTransferWindowSchedule(totalWeeks || 38);

  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const squadByClub = new Map<string, Player[]>();
  const nextPlayers = params.players.map((p) => p);

  // Build club squads & live weekly wage payrolls (non-youth, owned or loaned-in share)
  const payrollByClub = new Map<string, number>();
  for (const p of nextPlayers) {
    if (!p.clubId || p.clubId === userClubId || p.isYouthProspect) continue;
    let list = squadByClub.get(p.clubId);
    if (!list) {
      list = [];
      squadByClub.set(p.clubId, list);
    }
    list.push(p);
    let share = p.wage;
    if (p.loanedToClubId) {
      const pct = Math.max(0, Math.min(100, p.loanWagePct ?? 70));
      share = (p.wage * (100 - pct)) / 100;
    } else if (p.loanedFromClubId && p.loanedFromClubId !== p.clubId) {
      const pct = Math.max(0, Math.min(100, p.loanWagePct ?? 70));
      share = (p.wage * pct) / 100;
    }
    payrollByClub.set(p.clubId, (payrollByClub.get(p.clubId) ?? 0) + share);
  }

  let renewedCount = 0;
  let refusedCount = 0;
  let unaffordableCount = 0;
  const starRenewals: AiContractRenewalResult['starRenewals'] = [];
  const newsItems: NewsItem[] = [];

  for (const [clubId, squad] of squadByClub.entries()) {
    const club = clubMap.get(clubId);
    if (!club) continue;

    // Rank club's own contracted senior players (exclude loan-ins owned by parent clubs)
    const owned = squad.filter((p) => !p.loanedFromClubId);
    if (owned.length === 0) continue;

    const sortedByOvr = [...owned].sort((a, b) => b.overall - a.overall || a.age - b.age);
    const rankMap = new Map<string, number>();
    sortedByOvr.forEach((p, idx) => rankMap.set(p.id, idx + 1));

    const top11 = sortedByOvr.slice(0, Math.min(11, sortedByOvr.length));
    const avgTopOvr = top11.reduce((s, p) => s + p.overall, 0) / Math.max(1, top11.length);
    const starterSet = new Set(selectStrongestXI(owned, 11).map((p) => p.id));
    const topGkIds = new Set(
      sortedByOvr
        .filter((p) => p.position === 'GK')
        .slice(0, 2)
        .map((p) => p.id),
    );
    const gkCount = sortedByOvr.filter((p) => p.position === 'GK').length;

    let currentWageK = payrollByClub.get(clubId) ?? 0;
    // Allow modest flexibility above static wageBudget for wealthy clubs protecting core stars
    const effectiveWageCapK =
      club.wageBudget > 0
        ? club.wageBudget * (club.budget >= 25 ? 1.08 : club.budget >= 8 ? 1.02 : 0.96)
        : Math.max(250, currentWageK * 1.1);
    const tightFinances = club.budget < 4 && club.wageBudget > 0 && currentWageK > club.wageBudget * 0.92;

    // Prioritize expiring (1 yr) players first, then highest OVR
    const candidates = sortedByOvr
      .filter((p) => p.contractYears <= 2 && !p.preContractAgreement)
      .sort((a, b) => a.contractYears - b.contractYears || b.overall - a.overall);

    for (const p of candidates) {
      if (p.preContractAgreement || p.loanedFromClubId || p.isYouthProspect) continue;
      const isExpiring = p.contractYears <= 1;
      const rank = rankMap.get(p.id) ?? 99;
      const isStarter = starterSet.has(p.id);
      const isTopRated = rank <= 5 || p.overall >= avgTopOvr + 1;
      const isTopTwoGk = p.position === 'GK' && topGkIds.has(p.id);
      const isHighPotU23 =
        p.age <= 23 && p.potential >= Math.max(club.strength - 1, p.overall + 5);
      const isCore = isStarter || isTopRated || isTopTwoGk || isHighPotU23;
      const isAgingBackup = p.age >= 31 && !isTopRated && !isTopTwoGk && !isStarter;
      const isSurplus = rank > 16 || p.overall < avgTopOvr - 5 || Boolean(p.transferListed);
      const isRotation = !isCore && !isAgingBackup && !isSurplus;

      // Decide if club even WANTS to renew this player
      if (mode === 'mid-season') {
        if (!isExpiring) {
          // Proactively lock down elite stars & core players with 2 yrs left (keeps steady ~15–22% 1-yr pool)
          const isCrownJewel =
            (rank <= 4 && p.overall >= Math.max(76, avgTopOvr)) ||
            (p.age <= 22 && p.potential >= Math.max(club.strength + 2, p.overall + 5));
          if (!isCore && !isCrownJewel) continue;
          const earlyThreshold = isCrownJewel ? 62 : 34;
          const earlyRoll = contractHash(`${p.id}-early2y-s${season}`);
          if (earlyRoll >= earlyThreshold) continue;
          const maxEarlyWeek = Math.max(2, bosmanOpenWeek - 1);
          const targetWeek = 2 + (contractHash(`${p.id}-tw2y-s${season}`) % Math.max(1, maxEarlyWeek - 1));
          if (week < targetWeek) continue;
        } else {
          // Expiring (1 yr left)
          if (isAgingBackup || isSurplus) continue;
          if (isRotation) {
            // Keep ~35% of rotation players proactively; rest form the Bosman/FA market
            const rotThreshold = p.age <= 28 ? 42 : 20;
            if (contractHash(`${p.id}-rot-s${season}`) >= rotThreshold) continue;
          }
          // Spread renewals across weeks before Bosman opens; post-Bosman renew newly eligible/promoted players
          const preBosmanSpan = Math.max(2, bosmanOpenWeek - 2);
          const targetWeek = 2 + (contractHash(`${p.id}-tw1y-s${season}`) % preBosmanSpan);
          if (week < bosmanOpenWeek && week < targetWeek) continue;
        }
      } else if (mode === 'pre-rollover') {
        if (!isExpiring) continue;
        if (isAgingBackup || isSurplus) continue;
        // Final sweep protects core/U23/top-2 GK (plus small emergency guard if squad is very thin)
        if (!isCore && owned.length > 19) continue;
      } else {
        // 'catch-up' mode for legacy saves with a backlog stuck at 1 yr left
        if (!isExpiring) continue;
        if (isAgingBackup || isSurplus) continue;
        if (isRotation) {
          // Retain realistic slice of younger rotation players so ~15–25% overall remain at 1 yr
          const keepRot = owned.length <= 20 ? 55 : 32;
          if (p.age > 30 || contractHash(`${p.id}-cu-rot-s${season}`) >= keepRot) continue;
        }
      }

      // Deterministic star/player refusal so occasional stars genuinely test the Bosman/FA market
      let refuseChance = 7;
      if (p.overall >= 82 && club.reputation < 82) refuseChance += 5;
      if (p.overall >= 86 && club.reputation < 86) refuseChance += 4;
      if (p.morale < 65) refuseChance += 8;
      if (p.age <= 25 && p.potential >= p.overall + 5 && club.reputation < 75) refuseChance += 4;
      if (p.age >= 30 && club.reputation >= 80) refuseChance -= 3;
      if (isTopTwoGk && gkCount <= 2) refuseChance = Math.min(refuseChance, 4);
      refuseChance = clamp(refuseChance, 2, 24);
      if (contractHash(`${p.id}-refuse-s${season}`) < refuseChance) {
        refusedCount++;
        continue;
      }

      // Affordability & FFP wage-cap check (flat/reduced wage renewals always allowed, matching user club rule)
      const terms = computeAiRenewalTerms(p);
      const wageDelta = Math.max(0, terms.wage - p.wage);
      if (tightFinances && !isTopRated && !isTopTwoGk && wageDelta > 0) {
        unaffordableCount++;
        continue;
      }
      const isEssentialGk = isTopTwoGk && gkCount <= 2;
      const canAfford =
        wageDelta <= 0 ||
        currentWageK + wageDelta <= effectiveWageCapK ||
        (isEssentialGk && wageDelta <= Math.max(12, Math.round(p.wage * 0.15))) ||
        (isCore && mode !== 'mid-season' && currentWageK + wageDelta <= effectiveWageCapK * 1.12);

      if (!canAfford) {
        unaffordableCount++;
        continue;
      }

      // Execute renewal (never mutate original reference if caller expects immutability)
      const pIdx = nextPlayers.indexOf(p);
      if (pIdx >= 0) {
        const updated: Player = {
          ...p,
          wage: terms.wage,
          contractYears: mode === 'catch-up' && p.age <= 29 ? Math.max(2, terms.years) : terms.years,
          morale: clamp(p.morale + 3, 30, 100),
          transferListed: isCore ? false : p.transferListed,
        };
        nextPlayers[pIdx] = updated;
        currentWageK += terms.wage - p.wage;
        renewedCount++;

        if (p.overall >= 85) {
          starRenewals.push({
            playerId: updated.id,
            playerName: updated.name,
            clubId: club.id,
            clubName: club.name,
            overall: updated.overall,
            wage: updated.wage,
            years: updated.contractYears,
          });
          if (mode === 'mid-season' && newsItems.length < maxNewsItems) {
            const nid = `news-ai-ren-${updated.id}-s${season}`;
            if (!existingNewsIds?.has(nid)) {
              existingNewsIds?.add(nid);
              newsItems.push({
                id: nid,
                week,
                season,
                category: 'Transfer',
                title: `Contract Extended: ${updated.name} commits to ${club.name}`,
                body: `${club.name} locked down star ${updated.position} ${updated.name} (${updated.overall} OVR) on a new ${updated.contractYears}-year deal worth €${updated.wage}k/wk.`,
                read: false,
                playerId: updated.id,
                clubId: club.id,
                impact: `${updated.contractYears} yrs`,
              });
            }
          }
        }
      }
    }
  }

  if (mode === 'catch-up' && renewedCount > 0 && maxNewsItems > 0) {
    const nid = `news-ai-ren-catchup-s${season}`;
    if (!existingNewsIds?.has(nid)) {
      newsItems.push({
        id: nid,
        week,
        season,
        category: 'Transfer',
        title: `Contract Market Update: ${renewedCount} AI extensions finalized`,
        body: `Clubs across Europe moved to secure key first-team players and prospects on longer contracts ahead of the transfer window, leaving expiring squad players and select holdouts on the Bosman market.`,
        read: false,
        impact: `${renewedCount} Renewed`,
      });
    }
  }

  return {
    players: nextPlayers,
    renewedCount,
    refusedCount,
    unaffordableCount,
    starRenewals,
    newsItems,
  };
}

/** Returns fixture congestion severity and tired starters (<78 fitness) for the user's current week. */
export function getFixtureCongestionInfo(state: GameState): {
  isCongested: boolean;
  level: 'none' | 'moderate' | 'high';
  matchesThisWeek: number;
  matchesNextWeek: number;
  hasCupThisWeek: boolean;
  hasLeagueThisWeek: boolean;
  label: string;
  fatigueRiskPlayers: Player[];
} {
  const userClubId = state.userClubId;
  const leagueThis = state.fixtures.some(
    (f) => !f.played && f.week === state.week && (f.homeClubId === userClubId || f.awayClubId === userClubId),
  );
  const leagueNext = state.fixtures.some(
    (f) => !f.played && f.week === state.week + 1 && (f.homeClubId === userClubId || f.awayClubId === userClubId),
  );
  const cupsThis = (state.cups ?? []).reduce((acc, cup) => {
    const hasTie = cup.ties.some(
      (t) =>
        !t.played &&
        getCupTieScheduleWeek(cup, t) === state.week &&
        (t.homeClubId === userClubId || t.awayClubId === userClubId),
    );
    return acc + (hasTie ? 1 : 0);
  }, 0);
  const cupsNext = (state.cups ?? []).reduce((acc, cup) => {
    const hasTie = cup.ties.some(
      (t) =>
        !t.played &&
        getCupTieScheduleWeek(cup, t) === state.week + 1 &&
        (t.homeClubId === userClubId || t.awayClubId === userClubId),
    );
    return acc + (hasTie ? 1 : 0);
  }, 0);
  const matchesThisWeek = (leagueThis ? 1 : 0) + cupsThis;
  const matchesNextWeek = (leagueNext ? 1 : 0) + cupsNext;
  const hasCupThisWeek = cupsThis > 0;
  const hasLeagueThisWeek = leagueThis;

  const starterIds = new Set(state.tactics.slotPlayerIds.filter(Boolean));
  const fatigueRiskPlayers = state.players
    .filter(
      (p) =>
        p.clubId === userClubId &&
        !p.isYouthProspect &&
        !p.loanedToClubId &&
        starterIds.has(p.id) &&
        p.fitness < 78,
    )
    .sort((a, b) => a.fitness - b.fitness);

  const level: 'none' | 'moderate' | 'high' =
    matchesThisWeek >= 2 && fatigueRiskPlayers.length >= 2
      ? 'high'
      : matchesThisWeek >= 2 || (hasCupThisWeek && matchesNextWeek >= 1) || fatigueRiskPlayers.length >= 3
        ? 'moderate'
        : 'none';
  const isCongested = level !== 'none';
  const label =
    matchesThisWeek >= 2
      ? `Congested: ${matchesThisWeek} matches this week (Cup + League)`
      : hasCupThisWeek && matchesNextWeek >= 1
        ? 'Midweek Cup followed by weekend league match'
        : fatigueRiskPlayers.length >= 3
          ? `${fatigueRiskPlayers.length} starters showing fatigue risk`
          : '';

  return {
    isCongested,
    level,
    matchesThisWeek,
    matchesNextWeek,
    hasCupThisWeek,
    hasLeagueThisWeek,
    label,
    fatigueRiskPlayers,
  };
}

/**
 * One-click Squad Rotation Planner: swaps fatigued starters for fresh players in natural/secondary
 * positions, preserving the starting GK (unless unavailable or critically exhausted <65) and
 * strictly honoring injuries, suspensions, and loans.
 */
export function buildRotatedSquadLineup(
  players: Player[],
  tactics: TacticsConfig,
): { tactics: TacticsConfig; swappedCount: number } {
  const prevSlots = [...tactics.slotPlayerIds];
  const slots = getEffectiveFormationSlots(tactics);
  const available = players.filter(
    (p) => !p.isYouthProspect && !p.injury && !p.loanedToClubId && !(p.suspendedMatches && p.suspendedMatches > 0),
  );
  if (available.length === 0) return { tactics, swappedCount: 0 };

  const used = new Set<string>();
  const newSlotIds: string[] = new Array(slots.length).fill('');

  // 1) Preserve starting GK if eligible and not critically exhausted (<65)
  const gkSlotIdx = slots.findIndex((s) => s.position === 'GK');
  if (gkSlotIdx >= 0) {
    const prevGkId = prevSlots[gkSlotIdx];
    const prevGk = prevGkId ? available.find((p) => p.id === prevGkId && p.position === 'GK') : undefined;
    if (prevGk && prevGk.fitness >= 65) {
      newSlotIds[gkSlotIdx] = prevGk.id;
      used.add(prevGk.id);
    } else {
      const bestFreshGk = available
        .filter((p) => p.position === 'GK')
        .sort((a, b) => (b.fitness * 0.65 + b.overall * 0.35) - (a.fitness * 0.65 + a.overall * 0.35))[0];
      if (bestFreshGk) {
        newSlotIds[gkSlotIdx] = bestFreshGk.id;
        used.add(bestFreshGk.id);
      }
    }
  }

  // 2) Fill outfield slots strongly favoring freshness & natural positions while keeping quality competitive
  const prevStarterSet = new Set(prevSlots.filter(Boolean));
  for (let i = 0; i < slots.length; i++) {
    if (newSlotIds[i]) continue;
    const targetPos = slots[i].position;
    const candidates = available.filter((p) => !used.has(p.id) && p.position !== 'GK');
    const pool = candidates.length > 0 ? candidates : available.filter((p) => !used.has(p.id));
    if (pool.length === 0) continue;

    const scored = pool.map((p) => {
      const exactPos = p.position === targetPos ? 16 : 0;
      const secondaryPos = !exactPos && (p.secondaryPositions ?? []).includes(targetPos) ? 9 : 0;
      const posBonus = exactPos || secondaryPos;
      // Heavy fitness preference so starters below 82 get rotated to the bench
      const fatiguePenalty = p.fitness < 68 ? -38 : p.fitness < 78 ? -24 : p.fitness < 84 ? -11 : 0;
      const freshBonus = p.fitness >= 90 ? 10 : p.fitness >= 85 ? 5 : 0;
      const restRotationBonus = !prevStarterSet.has(p.id) && p.fitness >= 86 ? 4.5 : 0;
      return {
        p,
        score: p.overall * 0.62 + p.fitness * 0.42 + posBonus + freshBonus + restRotationBonus + fatiguePenalty,
      };
    });
    scored.sort((a, b) => b.score - a.score);
    const chosen = scored[0].p;
    newSlotIds[i] = chosen.id;
    used.add(chosen.id);
  }

  const benchPlayerIds = available
    .filter((p) => !used.has(p.id))
    .sort((a, b) => (b.overall * 0.72 + b.fitness * 0.28) - (a.overall * 0.72 + a.fitness * 0.28))
    .slice(0, 9)
    .map((p) => p.id);

  let swappedCount = 0;
  for (let i = 0; i < newSlotIds.length; i++) {
    if (newSlotIds[i] && newSlotIds[i] !== prevSlots[i]) swappedCount++;
  }

  return {
    tactics: { ...tactics, slotPlayerIds: newSlotIds, benchPlayerIds },
    swappedCount,
  };
}

function weightedPick<T>(items: T[], weightFn: (item: T) => number): T | undefined {
  if (items.length === 0) return undefined;
  let total = 0;
  const weights = items.map((item) => {
    const w = Math.max(0.001, weightFn(item));
    total += w;
    return w;
  });
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function calculateTeamTacticalRatings(
  players: Player[],
  tactics: TacticsConfig,
  tacticalFamiliarity = 75,
): TacticalProfile {
  const slots = getEffectiveFormationSlots(tactics);
  const s = tactics.sliders ?? DEFAULT_TACTICAL_SLIDERS;
  let atk = 0, mid = 0, def = 0, count = 0, fitSum = 0, drain = 0;
  let paceSum = 0, passingSum = 0, visionSum = 0, physicalSum = 0, composureSum = 0;
  let aerialAttrSum = 0, fkSum = 0, leaderTeamSum = 0, workRateSum = 0;
  let hardTacklers = 0, roamers = 0, shooters = 0, workBallers = 0, pressMore = 0, forwardRunners = 0, stayBackCount = 0;
  let aerialCount = 0, setPieceCount = 0;

  let atkWeight = 0, midWeight = 0, defWeight = 0;

  slots.forEach((slot, i) => {
    const pid = tactics.slotPlayerIds[i];
    const p = players.find((x) => x.id === pid);
    if (!p) return;
    const fit = getPositionFitMultiplier(p.position, p.secondaryPositions, slot.position);
    // Realistic fatigue curve: below 75% fitness, effective match performance drops sharply
    const fitnessFactor = 0.84 + (clamp(p.fitness, 20, 100) / 100) * 0.16;
    // Cap combined morale + position-relative recent form swing strictly to ±4% (prevents runaway win-streak inflation)
    const moraleTerm = ((p.morale - 68) / 32) * 0.022;
    const avgRecent = p.form && p.form.length > 0
      ? p.form.reduce((acc, v) => acc + v, 0) / p.form.length
      : getPositionRatingBaseline(p.position);
    const formTerm = clamp((avgRecent - getPositionRatingBaseline(p.position)) * 0.018, -0.02, 0.02);
    const moraleFactor = clamp(1.0 + moraleTerm + formTerm, 0.96, 1.04);
    const eff = p.overall * fit * fitnessFactor * moraleFactor;
    const roleMod = ROLE_MODIFIERS[tactics.slotRoles[i] ?? slot.defaultRole];
    const ins = tactics.slotInstructions?.[i] ?? DEFAULT_INDIVIDUAL_INSTRUCTIONS;

    // Individual instruction adjustments on effective phase contribution
    const fwdRunAtk = ins.forwardRuns === 'get-forward' ? 1.06 : ins.forwardRuns === 'stay-back' ? 0.94 : 1.0;
    const fwdRunDef = ins.forwardRuns === 'stay-back' ? 1.06 : ins.forwardRuns === 'get-forward' ? 0.94 : 1.0;
    const pressBonus = ins.pressing === 'press-more' ? 1.04 : ins.pressing === 'hold-shape' ? 0.97 : 1.0;
    const passRiskBonus = ins.passingRisk === 'take-risks' ? 1.03 : ins.passingRisk === 'play-safe' ? 0.98 : 1.0;

    if (ins.tackling === 'tackle-harder') hardTacklers++;
    if (ins.movement === 'roam') roamers++;
    if (ins.shooting === 'shoot-more') shooters++;
    if (ins.shooting === 'work-ball') workBallers++;
    if (ins.pressing === 'press-more') pressMore++;
    if (ins.forwardRuns === 'get-forward') forwardRunners++;
    if (ins.forwardRuns === 'stay-back') stayBackCount++;
    if (p.traits.includes('Aerial Threat')) aerialCount++;
    if (p.traits.includes('Set-Piece Specialist')) setPieceCount++;

    if (slot.group === 'GK') {
      const wd = 1.05 + roleMod.defense * 0.22;
      const wm = roleMod.midfield * 0.24;
      const wa = roleMod.attack * 0.08;
      def += eff * wd;
      defWeight += wd;
      if (wm > 0) {
        mid += eff * wm;
        midWeight += wm;
      }
      if (wa > 0) {
        atk += eff * wa;
        atkWeight += wa;
      }
    } else if (slot.group === 'DEF') {
      const wd = (0.9 + roleMod.defense * 0.15) * fwdRunDef;
      const wm = (0.2 + roleMod.midfield * 0.2) * passRiskBonus;
      const wa = roleMod.attack * 0.14 * fwdRunAtk;
      def += eff * wd;
      mid += eff * wm;
      atk += eff * wa;
      defWeight += wd;
      midWeight += wm;
      atkWeight += wa;
    } else if (slot.group === 'MID') {
      const wm = (0.85 + roleMod.midfield * 0.25) * pressBonus;
      const wa = (0.2 + roleMod.attack * 0.25) * fwdRunAtk * passRiskBonus;
      const wd = (0.2 + roleMod.defense * 0.25) * fwdRunDef;
      mid += eff * wm;
      atk += eff * wa;
      def += eff * wd;
      midWeight += wm;
      atkWeight += wa;
      defWeight += wd;
    } else {
      const wa = (0.95 + roleMod.attack * 0.22) * fwdRunAtk;
      const wm = (0.12 + roleMod.midfield * 0.18) * pressBonus;
      const wd = roleMod.defense * 0.16 * pressBonus;
      atk += eff * wa;
      mid += eff * wm;
      atkWeight += wa;
      midWeight += wm;
      if (wd > 0) {
        def += eff * wd;
        defWeight += wd;
      }
    }

    const det = getPlayerDetailedAttributeMap(p);
    paceSum += det.pace;
    passingSum += det.passing;
    visionSum += det.vision;
    physicalSum += det.strength;
    composureSum += (det.composure * 0.6 + det.decisions * 0.4);
    aerialAttrSum += (det.heading * 0.55 + det.jumping * 0.45);
    fkSum += det.freeKicks;
    leaderTeamSum += (det.leadership * 0.45 + det.teamwork * 0.55);
    workRateSum += det.workRate;
    fitSum += fit;
    drain += roleMod.stamina + (ins.pressing === 'press-more' ? 0.18 : ins.pressing === 'hold-shape' ? -0.1 : 0) + (ins.forwardRuns === 'get-forward' ? 0.12 : 0);
    count++;
  });

  if (count === 0) {
    return {
      attack: 65,
      midfield: 65,
      defense: 65,
      overall: 65,
      chemistry: 60,
      suitability: 60,
      styleErrorsRisk: 30,
      possessionControl: 55,
      counterThreat: 55,
      pressingEfficiency: 55,
      buildupSecurity: 55,
      setPieceThreat: 50,
      foulRisk: 45,
      staminaDrain: 1,
      synergyNotes: [],
    };
  }

  const avgPace = paceSum / count;
  const avgPassing = passingSum / count;
  const avgVision = visionSum / count;
  const avgPhysical = physicalSum / count;
  const avgComposure = composureSum / count;

  // Continuous slider effects centered at 50
  const mentDelta = (s.mentality - 50) / 50; // -1 to +1
  const directDelta = (s.passingDirectness - 50) / 50; // -1 short to +1 direct
  const pressDelta = (s.pressing - 50) / 50;
  const lineDelta = (s.defensiveLine - 50) / 50;
  const widthDelta = (s.width - 50) / 50;
  const tempoDelta = (s.tempo - 50) / 50;
  const freedomDelta = (s.creativeFreedom - 50) / 50;

  // Squad-to-tactic attribute synergy bonuses!
  const shortPassSynergy = directDelta < -0.25 && avgPassing >= 72 ? 2.4 : directDelta < -0.3 && avgPassing < 65 ? -1.8 : 0;
  const counterSynergy = (directDelta > 0.2 || tactics.transition === 'Counter-Attack') && avgPace >= 72 ? 2.4 : 0;
  const pressSynergy = pressDelta > 0.3 && avgPhysical >= 71 ? 2.2 : pressDelta > 0.35 && avgPhysical < 64 ? -2.0 : 0;
  const creativeSynergy = freedomDelta > 0.25 && avgVision >= 72 ? 1.8 : 0;

  // Squad-to-tactic suitability & REAL execution error risk (lower-league squads suffer playing complex styles!)
  const passNeed = s.passingDirectness <= 28 ? 78 : s.passingDirectness <= 45 ? 72 : 58;
  const compNeed = s.passingDirectness <= 28 ? 77 : s.pressing >= 80 ? 72 : 60;
  const physNeed = s.pressing >= 82 ? 77 : s.pressing >= 68 ? 71 : 62;
  const paceNeed = tactics.transition === 'Counter-Attack' || s.defensiveLine >= 78 ? 74 : 64;
  const deficit =
    Math.max(0, passNeed - avgPassing) +
    Math.max(0, compNeed - avgComposure) +
    Math.max(0, physNeed - avgPhysical) +
    Math.max(0, paceNeed - avgPace);
  const famBonus = (tacticalFamiliarity - 65) * 0.28;
  const suitability = Math.round(clamp(88 - deficit * 1.45 + famBonus, 34, 99));
  const complexStyleRisk =
    (s.passingDirectness <= 28 ? 22 : s.passingDirectness <= 42 ? 12 : 4) +
    (s.pressing >= 80 ? 14 : 0) +
    (s.defensiveLine >= 80 ? 12 : 0) +
    (s.creativeFreedom >= 76 ? 8 : 0);
  const styleErrorsRisk = Math.round(
    clamp(10 + complexStyleRisk + deficit * 1.25 - Math.max(0, tacticalFamiliarity - 55) * 0.38, 6, 94),
  );

  const normAtk = atkWeight > 0 ? atk / atkWeight : 65;
  const normMid = midWeight > 0 ? mid / midWeight : 65;
  const normDef = defWeight > 0 ? def / defWeight : 65;

  // Build-up risk penalty slightly softens effective midfield/defense if team forces unsuitable elite system
  const errorPenalty = styleErrorsRisk >= 58 ? (styleErrorsRisk - 52) * 0.08 : 0;

  const ph = tactics.phases;
  const phasePossBonus = ph
    ? (ph.approachPlay === 'Short Passing' ? 6 : ph.approachPlay === 'Route One' ? -8 : ph.approachPlay === 'Direct' ? -4 : 0) +
      (ph.playOutOfDefence ? 4 : 0) +
      (ph.workBallIntoBox ? 4 : 0) +
      (ph.whenPossessionWon === 'Hold Shape' ? 5 : ph.whenPossessionWon === 'Counter-Attack' ? -4 : 0) +
      (ph.gkDistributionMethod === 'Roll Out' ? 3 : ph.gkDistributionMethod === 'Long Kicks' ? -4 : 0)
    : 0;
  const phaseCounterBonus = ph
    ? (ph.passIntoSpace ? 6 : 0) +
      (ph.whenPossessionWon === 'Counter-Attack' ? 8 : 0) +
      (ph.gkDistributionTempo === 'Quickly' ? 4 : ph.gkDistributionTempo === 'Slow Down' ? -4 : 0) +
      (ph.crossingStyle === 'Early Crosses' ? 4 : 0)
    : 0;
  const phasePressBonus = ph
    ? (ph.whenPossessionLost === 'Counter-Press' ? 8 : ph.whenPossessionLost === 'Regroup' ? -6 : 0) +
      (ph.lineOfEngagement === 'High Press' ? 7 : ph.lineOfEngagement === 'Low Block' ? -6 : 0) +
      (ph.triggerPress === 'Much More Often' ? 8 : ph.triggerPress === 'More Often' ? 4 : ph.triggerPress === 'Less Often' ? -6 : 0) +
      (ph.preventShortGkDist ? 4 : 0)
    : 0;
  const phaseDefBonus = ph
    ? (ph.lineOfEngagement === 'Low Block' ? 2.4 : 0) +
      (ph.whenPossessionLost === 'Regroup' ? 1.8 : 0) +
      (ph.defendingCorners === 'Zonal' || ph.defendingCorners === 'Man Marking' ? 0.6 : 0) +
      (ph.offsideTrap ? 0.8 : 0)
    : 0;
  const phaseAtkBonus = ph
    ? (ph.overlapLeft ? 0.5 : 0) +
      (ph.overlapRight ? 0.5 : 0) +
      (ph.underlapLeft ? 0.4 : 0) +
      (ph.underlapRight ? 0.4 : 0) +
      (ph.runAtDefence ? 0.7 : 0) +
      (ph.shootOnSight ? 0.5 : 0)
    : 0;
  const phaseSetPieceBonus = ph
    ? (ph.attackingCorners !== 'Balanced' ? 5 : 0) +
      (ph.freeKickRoutine !== 'Balanced' ? 4 : 0) +
      (ph.throwInRoutine === 'Long Into Box' ? 4 : ph.throwInRoutine === 'Short Quick' ? 2 : 0)
    : 0;
  const phaseFoulBonus = ph
    ? (ph.tacklingStyle === 'Get Stuck In' ? 12 : ph.tacklingStyle === 'Stay On Feet' ? -9 : 0) +
      (ph.whenPossessionLost === 'Counter-Press' ? 4 : 0)
    : 0;
  const phaseDrainMult = ph
    ? (ph.whenPossessionLost === 'Counter-Press' ? 1.09 : ph.whenPossessionLost === 'Regroup' ? 0.94 : 1) *
      (ph.triggerPress === 'Much More Often' ? 1.08 : ph.triggerPress === 'Less Often' ? 0.92 : 1)
    : 1;

  const attack = Math.round(clamp(
    normAtk + mentDelta * 4.2 + widthDelta * 1.3 + creativeSynergy * 0.8 + (forwardRunners - stayBackCount) * 0.4 + (shooters * 0.22) + phaseAtkBonus,
    48,
    97,
  ));
  const midfield = Math.round(clamp(
    normMid - directDelta * 1.9 + shortPassSynergy * 0.8 + pressSynergy * 0.5 + (roamers * 0.2) - errorPenalty * 0.65 + (phasePossBonus * 0.08),
    46,
    97,
  ));
  const defense = Math.round(clamp(
    normDef - mentDelta * 3.5 - lineDelta * 1.2 + (stayBackCount * 0.55) - (Math.max(0, forwardRunners - 3) * 0.5) - errorPenalty * 0.75 + phaseDefBonus,
    46,
    97,
  ));
  const overall = Math.round((attack + midfield + defense) / 3);
  const chemistry = Math.round(clamp((fitSum / count) * 100, 40, 100));

  const possessionControl = Math.round(clamp(50 - directDelta * 31 - tempoDelta * 14 + (avgPassing - 68) * 1.1 + shortPassSynergy * 3 - (directDelta > 0.3 ? 8 : 0) + famBonus * 0.2 + phasePossBonus, 16, 97));
  const counterThreat = Math.round(clamp(48 + directDelta * 20 + tempoDelta * 18 + (tactics.transition === 'Counter-Attack' ? 16 : 0) + (avgPace - 68) * 1.3 + counterSynergy * 2 + phaseCounterBonus, 18, 97));
  const avgAerial = aerialAttrSum / count;
  const avgFk = fkSum / count;
  const avgLeaderTeam = leaderTeamSum / count;
  const avgWorkRate = workRateSum / count;
  const pressingEfficiency = Math.round(clamp(s.pressing * 0.72 + (avgPhysical - 65) * 0.6 + (avgWorkRate - 68) * 0.65 + pressMore * 3.5 + pressSynergy * 2.5 + famBonus * 0.25 + phasePressBonus, 16, 98));
  const buildupSecurity = Math.round(clamp(68 + (avgPassing - 68) * 0.9 + (avgComposure - 68) * 0.65 + (avgLeaderTeam - 68) * 0.28 - styleErrorsRisk * 0.45 - (roamers * 2) + (workBallers * 2.5) + (ph?.playOutOfDefence ? 3 : 0), 18, 96));
  const setPieceThreat = Math.round(clamp(44 + aerialCount * 8 + setPieceCount * 10 + (avgAerial - 62) * 0.35 + (avgFk - 60) * 0.22 + (tactics.setPieceFocus !== 'Balanced' ? 7 : 0) + phaseSetPieceBonus, 25, 97));
  const foulRisk = Math.round(clamp(24 + s.pressing * 0.36 + hardTacklers * 9 - (s.timeWasting > 65 ? 4 : 0) + phaseFoulBonus, 10, 96));

  const roleLoad = 0.72 + (drain / count) * 0.44;
  const pressDrain = 0.80 + (s.pressing / 100) * 0.56 + Math.max(0, (s.pressing - 78) / 22) * 0.20;
  const tempoDrain = 0.84 + (s.tempo / 100) * 0.34 + Math.max(0, (s.tempo - 80) / 20) * 0.10;
  const staminaDrain = Number(clamp(roleLoad * pressDrain * tempoDrain * phaseDrainMult, 0.72, 1.78).toFixed(2));

  const synergyNotes: TacticalProfile['synergyNotes'] = [];
  if (styleErrorsRisk >= 56) {
    synergyNotes.push({
      label: 'High Tactical Error Risk',
      detail: s.passingDirectness <= 30
        ? 'Squad lacks passing/composure for Tiki-Taka — expect pressed own-third turnovers.'
        : 'Squad attributes or familiarity trail this system — train shape or simplify.',
      tone: 'amber',
    });
  }
  if (shortPassSynergy > 0 && styleErrorsRisk < 50) {
    synergyNotes.push({ label: 'Passing Synergy', detail: 'Technical midfielders amplify short build-up control.', tone: 'emerald' });
  } else if (shortPassSynergy < 0 && styleErrorsRisk < 56) {
    synergyNotes.push({ label: 'Build-Up Risk', detail: 'Squad passing average is low for ultra-short combinations.', tone: 'amber' });
  }
  if (counterSynergy > 0) {
    synergyNotes.push({ label: 'Transition Speed', detail: 'High squad pace supercharges direct counter-attacks.', tone: 'emerald' });
  }
  if (s.defensiveLine > 72 && s.pressing < 50) {
    synergyNotes.push({ label: 'Tactical Gap', detail: 'High defensive line without heavy pressing leaves space in behind.', tone: 'amber' });
  }
  if (staminaDrain >= 1.28) {
    synergyNotes.push({ label: 'Heavy Load', detail: 'High tempo & pressing will fatigue starters sharply after 65\'.', tone: 'amber' });
  }
  if (tacticalFamiliarity < 60) {
    synergyNotes.push({ label: 'Low Familiarity', detail: `Only ${tacticalFamiliarity}% familiar — add Tactical Shape sessions in Training.`, tone: 'amber' });
  }
  if (aerialCount >= 2 && (tactics.setPieceFocus === 'Near Post' || tactics.setPieceFocus === 'Far Post')) {
    synergyNotes.push({ label: 'Set-Piece Edge', detail: 'Aerial threats give strong conversion upside on corners.', tone: 'sky' });
  }
  if (synergyNotes.length === 0) {
    synergyNotes.push({ label: 'Balanced Blueprint', detail: 'Squad attributes & familiarity align cleanly with this tactic.', tone: 'sky' });
  }

  return {
    attack,
    midfield,
    defense,
    overall,
    chemistry,
    suitability,
    styleErrorsRisk,
    possessionControl,
    counterThreat,
    pressingEfficiency,
    buildupSecurity,
    setPieceThreat,
    foulRisk,
    staminaDrain,
    synergyNotes: synergyNotes.slice(0, 3),
  };
}

const FOUL_POS_WEIGHT: Record<Position, number> = {
  DM: 1.9,
  CB: 1.75,
  LB: 1.45,
  RB: 1.45,
  CM: 1.35,
  AM: 0.9,
  LW: 0.85,
  RW: 0.85,
  ST: 0.72,
  GK: 0.08,
};

/** Exhaustive goal-share multiplier covering all 41 PlayerRoles. */
function getRoleGoalMult(role?: PlayerRole): number {
  switch (role) {
    // Goalkeepers
    case 'Sweeper Keeper':
    case 'Shot Stopper':
    case 'Libero Keeper':
      return 0.001;
    // Centre-Backs
    case 'Libero':
      return 1.28;
    case 'Ball-Playing Defender':
      return 1.08;
    case 'Central Defender':
    case 'Stopper':
      return 1.0;
    case 'Cover Defender':
      return 0.78;
    case 'No-Nonsense Centre-Back':
      return 0.68;
    // Full-Backs & Wing-Backs
    case 'Complete Wing-Back':
      return 1.38;
    case 'Wing-Back':
      return 1.24;
    case 'Inverted Wing-Back':
      return 1.08;
    case 'Full-Back':
      return 0.92;
    case 'Inverted Full-Back':
      return 0.62;
    // Defensive Midfielders
    case 'Segundo Volante':
      return 1.28;
    case 'Deep-Lying Playmaker':
      return 0.85;
    case 'Ball-Winning Midfielder':
      return 0.72;
    case 'Regista':
      return 0.76;
    case 'Half-Back':
    case 'Anchor':
      return 0.62;
    // Central Midfielders
    case 'Mezzala':
      return 1.18;
    case 'Box-to-Box':
      return 1.08;
    case 'Roaming Playmaker':
      return 0.94;
    case 'Carrilero':
      return 0.78;
    // Attacking Midfielders
    case 'Shadow Striker':
      return 1.38;
    case 'Advanced Playmaker':
      return 0.94;
    case 'Trequartista':
      return 0.92;
    case 'Enganche':
      return 0.74;
    // Wingers / Wide Forwards
    case 'Raumdeuter':
      return 1.38;
    case 'Inside Forward':
      return 1.26;
    case 'Wide Target Forward':
      return 1.20;
    case 'Inverted Winger':
      return 1.14;
    case 'Winger':
      return 0.96;
    case 'Wide Playmaker':
      return 0.86;
    case 'Defensive Winger':
      return 0.68;
    // Strikers
    case 'Poacher':
      return 1.38;
    case 'Complete Forward':
      return 1.24;
    case 'Target Forward':
    case 'Pressing Forward':
      return 1.12;
    case 'Deep-Lying Forward':
      return 0.88;
    case 'False 9':
      return 0.82;
    default:
      return 1.0;
  }
}

/** Exhaustive assist/chance-creation multiplier covering all 41 PlayerRoles. */
function getRoleAssistMult(role?: PlayerRole): number {
  switch (role) {
    // Goalkeepers (rare direct long-ball assists for proactive sweepers/liberos)
    case 'Libero Keeper':
      return 1.65;
    case 'Sweeper Keeper':
      return 1.25;
    case 'Shot Stopper':
      return 0.7;
    // Centre-Backs
    case 'Libero':
      return 1.42;
    case 'Ball-Playing Defender':
      return 1.30;
    case 'Central Defender':
      return 0.95;
    case 'Cover Defender':
      return 0.86;
    case 'Stopper':
      return 0.78;
    case 'No-Nonsense Centre-Back':
      return 0.62;
    // Full-Backs & Wing-Backs
    case 'Complete Wing-Back':
      return 1.38;
    case 'Wing-Back':
      return 1.26;
    case 'Inverted Wing-Back':
      return 1.22;
    case 'Full-Back':
      return 0.98;
    case 'Inverted Full-Back':
      return 0.72;
    // Defensive Midfielders
    case 'Regista':
      return 1.38;
    case 'Deep-Lying Playmaker':
      return 1.32;
    case 'Segundo Volante':
      return 1.06;
    case 'Ball-Winning Midfielder':
      return 0.74;
    case 'Half-Back':
      return 0.76;
    case 'Anchor':
      return 0.68;
    // Central Midfielders
    case 'Roaming Playmaker':
      return 1.30;
    case 'Mezzala':
      return 1.14;
    case 'Box-to-Box':
      return 1.02;
    case 'Carrilero':
      return 0.92;
    // Attacking Midfielders
    case 'Trequartista':
    case 'Advanced Playmaker':
    case 'Enganche':
      return 1.38;
    case 'Shadow Striker':
      return 0.86;
    // Wingers / Wide Forwards
    case 'Wide Playmaker':
      return 1.38;
    case 'Winger':
      return 1.20;
    case 'Inverted Winger':
      return 1.14;
    case 'Defensive Winger':
      return 0.92;
    case 'Inside Forward':
      return 0.86;
    case 'Wide Target Forward':
      return 0.80;
    case 'Raumdeuter':
      return 0.65;
    // Strikers
    case 'False 9':
      return 1.36;
    case 'Deep-Lying Forward':
      return 1.24;
    case 'Complete Forward':
      return 1.06;
    case 'Target Forward':
      return 0.96;
    case 'Pressing Forward':
      return 0.88;
    case 'Poacher':
      return 0.64;
    default:
      return 1.0;
  }
}

/** Disciplinary/tactical-foul propensity multiplier wired into pickFouler for all 41 PlayerRoles. */
function getRoleFoulMult(role?: PlayerRole): number {
  switch (role) {
    case 'Ball-Winning Midfielder':
      return 1.52;
    case 'Stopper':
      return 1.42;
    case 'Pressing Forward':
      return 1.38;
    case 'Defensive Winger':
      return 1.30;
    case 'No-Nonsense Centre-Back':
      return 1.28;
    case 'Segundo Volante':
      return 1.18;
    case 'Box-to-Box':
      return 1.16;
    case 'Complete Wing-Back':
      return 1.14;
    case 'Libero Keeper':
      return 1.15;
    case 'Mezzala':
    case 'Carrilero':
    case 'Wing-Back':
    case 'Wide Target Forward':
      return 1.08;
    case 'Sweeper Keeper':
    case 'Central Defender':
    case 'Full-Back':
    case 'Inverted Full-Back':
    case 'Inverted Wing-Back':
    case 'Ball-Playing Defender':
    case 'Libero':
    case 'Half-Back':
    case 'Roaming Playmaker':
    case 'Complete Forward':
    case 'Target Forward':
    case 'Winger':
    case 'Inverted Winger':
    case 'Inside Forward':
    case 'Shadow Striker':
    case 'Raumdeuter':
      return 1.0;
    case 'Anchor':
      return 0.86;
    case 'Shot Stopper':
      return 0.85;
    case 'Cover Defender':
      return 0.78;
    case 'Regista':
    case 'Wide Playmaker':
    case 'Deep-Lying Forward':
      return 0.78;
    case 'Deep-Lying Playmaker':
    case 'Advanced Playmaker':
      return 0.74;
    case 'False 9':
      return 0.72;
    case 'Poacher':
    case 'Enganche':
      return 0.70;
    case 'Trequartista':
      return 0.64;
    default:
      return 1.0;
  }
}

/** Per-player passing-circulation delta wired into computeMatchPasses for all 41 PlayerRoles. */
function getRolePassBonus(role?: PlayerRole): number {
  switch (role) {
    case 'Regista':
      return 26;
    case 'Deep-Lying Playmaker':
      return 24;
    case 'Libero Keeper':
    case 'Roaming Playmaker':
      return 22;
    case 'Libero':
      return 20;
    case 'Inverted Wing-Back':
    case 'Enganche':
    case 'Advanced Playmaker':
    case 'False 9':
      return 18;
    case 'Ball-Playing Defender':
    case 'Wide Playmaker':
      return 16;
    case 'Trequartista':
      return 14;
    case 'Sweeper Keeper':
    case 'Half-Back':
    case 'Deep-Lying Forward':
      return 12;
    case 'Anchor':
    case 'Carrilero':
      return 8;
    case 'Inverted Full-Back':
    case 'Complete Wing-Back':
    case 'Inverted Winger':
      return 6;
    case 'Wing-Back':
    case 'Box-to-Box':
    case 'Mezzala':
    case 'Complete Forward':
    case 'Cover Defender':
      return 4;
    case 'Central Defender':
    case 'Full-Back':
    case 'Segundo Volante':
      return 2;
    case 'Stopper':
    case 'Winger':
    case 'Inside Forward':
    case 'Shadow Striker':
      return -4;
    case 'Ball-Winning Midfielder':
    case 'Pressing Forward':
    case 'Defensive Winger':
      return -6;
    case 'Raumdeuter':
    case 'Wide Target Forward':
      return -8;
    case 'Target Forward':
      return -10;
    case 'Shot Stopper':
    case 'Poacher':
      return -12;
    case 'No-Nonsense Centre-Back':
      return -16;
    default:
      return 0;
  }
}

/** Goalkeeper role trade-off inside computeShotGoalProb (pure shot-stopping vs sweeping/distribution). */
function getRoleGkSaveEdge(role?: PlayerRole): number {
  switch (role) {
    case 'Shot Stopper':
      return 4.5;
    case 'Sweeper Keeper':
      return -1.0;
    case 'Libero Keeper':
      return -2.2;
    default:
      return 0;
  }
}

/** Extracts active user role map, GK role, and clamped team pass bonus directly from tactics. */
function extractUserRoleContext(
  tactics: TacticsConfig,
  overrideLineupIds?: string[],
): { roleByPlayerId: Record<string, PlayerRole>; gkRole: PlayerRole | undefined; passDelta: number } {
  const roleByPlayerId: Record<string, PlayerRole> = {};
  const ids = overrideLineupIds && overrideLineupIds.length > 0 ? overrideLineupIds : tactics.slotPlayerIds;
  let gkRole: PlayerRole | undefined;
  let passSum = 0;
  const slots = getEffectiveFormationSlots(tactics);
  ids.forEach((pid, idx) => {
    const role = tactics.slotRoles[idx] ?? slots[idx]?.defaultRole;
    if (!pid || !role) return;
    roleByPlayerId[pid] = role;
    if (slots[idx]?.group === 'GK' || role === 'Shot Stopper' || role === 'Sweeper Keeper' || role === 'Libero Keeper') {
      gkRole = role;
    }
    passSum += getRolePassBonus(role);
  });
  return {
    roleByPlayerId,
    gkRole,
    passDelta: clamp(passSum, -65, 65),
  };
}

function pickFouler(
  pool: Player[],
  yellowCounts?: Map<string, number>,
  roleByPlayerId?: Record<string, PlayerRole>,
): Player | undefined {
  if (!pool.length) return undefined;
  return weightedPick(pool, (p) => {
    const posW = FOUL_POS_WEIGHT[p.position] ?? 1.0;
    const det = getPlayerDetailedAttributeMap(p);
    // Aggression directly drives foul & yellow-card risk (bounded 0.58x–1.38x)
    const aggroFactor = 0.58 + (Math.max(30, det.aggression) / 100) * 0.80;
    const cardAggro = p.traits.includes('Ball-Winning Mid') || p.traits.includes('Tackle Master') ? 1.22 : 1.0;
    const roleMult = roleByPlayerId ? getRoleFoulMult(roleByPlayerId[p.id]) : 1.0;
    // Players already on a yellow play noticeably more cautiously to avoid a second booking
    const cautionFactor = yellowCounts && (yellowCounts.get(p.id) ?? 0) >= 1 ? 0.25 : 1.0;
    return posW * aggroFactor * cardAggro * roleMult * cautionFactor;
  });
}

/** Realistic match-pacing curve: tighter early, more open late as legs tire & teams chase results. */
function getMinuteIntensityMult(min: number): number {
  if (min <= 15) return 0.86;
  if (min <= 30) return 0.96;
  if (min <= 45) return 1.01;
  if (min <= 60) return 1.01;
  if (min <= 75) return 1.06;
  return 1.15;
}

/** Right-skewed per-shot xG sampler (~0.112 mean, matching real European football shot profiles). */
function sampleShotXg(qualityBias = 0): number {
  const skew = Math.pow(Math.random(), 2.35);
  return Number(clamp(0.025 + skew * 0.30 + qualityBias * 0.42, 0.02, 0.44).toFixed(2));
}

/** Calibrated positional match rating baselines matching finalizePlayerRatings output (avoids penalizing defenders for solid 6.5s). */
function getPositionRatingBaseline(pos: Position): number {
  if (pos === 'GK') return 6.80;
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 6.52;
  if (pos === 'DM' || pos === 'CM' || pos === 'AM') return 6.56;
  return 6.90;
}

/** Expectation-adjusted morale/board shift comparing actual result against strength + home advantage expectation. */
function computeExpectationAdjustedShifts(params: {
  userGoals: number;
  oppGoals: number;
  userStrength: number;
  oppStrength: number;
  userHome: boolean;
  isCupWinOverride?: boolean;
}): { moraleShift: number; boardShift: number; fanShift: number; pressureShift: number } {
  const { userGoals, oppGoals, userStrength, oppStrength, userHome, isCupWinOverride } = params;
  const effDiff = (userStrength + (userHome ? 1.9 : -1.9)) - oppStrength; // positive = favored
  const won = typeof isCupWinOverride === 'boolean' ? isCupWinOverride : userGoals > oppGoals;
  const drew = typeof isCupWinOverride === 'boolean' ? false : userGoals === oppGoals;
  const gd = userGoals - oppGoals;

  if (won) {
    const upsetBonus = effDiff <= -10 ? 2 : effDiff <= -4 ? 1 : 0;
    const bigWinBonus = gd >= 3 ? 1 : 0;
    return {
      moraleShift: clamp(4 + upsetBonus + bigWinBonus, 3, 7),
      boardShift: clamp(3 + upsetBonus, 2, 5),
      fanShift: clamp(4 + upsetBonus + bigWinBonus, 3, 6),
      pressureShift: clamp(-9 - upsetBonus * 2, -14, -7),
    };
  }
  if (drew) {
    if (effDiff <= -10) return { moraleShift: 3, boardShift: 2, fanShift: 3, pressureShift: -5 };
    if (effDiff <= -5) return { moraleShift: 2, boardShift: 1, fanShift: 2, pressureShift: -2 };
    if (effDiff >= 10) return { moraleShift: -2, boardShift: -2, fanShift: -2, pressureShift: 6 };
    if (effDiff >= 5) return { moraleShift: -1, boardShift: -1, fanShift: -1, pressureShift: 4 };
    return { moraleShift: 0, boardShift: 0, fanShift: 0, pressureShift: 1 };
  }
  // Loss: soften blow for narrow underdog defeats; sharpen for heavy home upsets
  if (effDiff <= -12 && gd >= -1) return { moraleShift: -1, boardShift: -1, fanShift: -1, pressureShift: 3 };
  if (effDiff <= -8) return { moraleShift: -2, boardShift: -1, fanShift: -2, pressureShift: 6 };
  if (effDiff >= 8) return { moraleShift: -5, boardShift: -4, fanShift: -4, pressureShift: 15 };
  return { moraleShift: -4, boardShift: -3, fanShift: -3, pressureShift: 12 };
}

/** Attribute-linked goal conversion: Finishing / Long Shots / Heading / Free Kicks / Composure / Weak Foot vs opposing GK. */
function computeShotGoalProb(
  xg: number,
  shooter: Player | undefined,
  oppGk: Player | undefined,
  extraBonus = 0,
  oppGkRole?: PlayerRole,
  oppGkCoachEdge = 0,
  isSetPieceShot = false,
): number {
  const det = shooter ? getPlayerDetailedAttributeMap(shooter) : null;
  const wfBonus = shooter ? (getPlayerBio(shooter).weakFoot - 3) * 0.45 : 0; // -0.9 to +0.9
  const shotSkill = det
    ? isSetPieceShot
      ? det.heading * 0.35 + det.jumping * 0.20 + det.freeKicks * 0.20 + det.finishing * 0.15 + det.composure * 0.10
      : det.finishing * 0.52 + det.longShots * 0.14 + det.composure * 0.34 + wfBonus
    : 70;
  // Prevent asymmetric specialist training from infinitely drifting ahead of GK overall
  const finAttr = shooter ? clamp(shotSkill, shooter.overall - 6, shooter.overall + 5) : 70;
  const gkAttr = (oppGk ? oppGk.overall : 70) + (oppGk ? getRoleGkSaveEdge(oppGkRole) : 0) + oppGkCoachEdge;
  const skillEdge = clamp((finAttr - gkAttr) * 0.0046, -0.075, 0.075);
  // Bounded morale + position-relative form multiplier (strictly ±5%)
  const shooterMorale = shooter ? ((shooter.morale - 68) / 32) * 0.025 : 0;
  const shooterAvgForm = shooter && shooter.form && shooter.form.length > 0
    ? shooter.form.reduce((a, b) => a + b, 0) / shooter.form.length
    : (shooter ? getPositionRatingBaseline(shooter.position) : 6.7);
  const shooterForm = shooter ? (shooterAvgForm - getPositionRatingBaseline(shooter.position)) * 0.025 : 0;
  const moraleFormMult = clamp(1.0 + shooterMorale + shooterForm, 0.95, 1.05);
  return clamp(xg * (1.03 + skillEdge * 1.05) * moraleFormMult + extraBonus, 0.02, 0.46);
}

/**
 * Resolves Cup Knockout Extra Time (91–120') with a soft fatigue floor so ET plays tense & scrappy
 * rather than chaotic, then runs a composure/finishing vs GK penalty shootout strictly excluding
 * sent-off and injured players if still level after 120'.
 */
function shouldTriggerCupExtraTime(params: {
  competitionType?: 'league' | 'cup';
  cupLeg?: 1 | 2;
  cupIsLeaguePhase?: boolean;
  homeGoals: number;
  awayGoals: number;
  cupPriorAggHome?: number;
  cupPriorAggAway?: number;
}): boolean {
  if (params.competitionType !== 'cup') return false;
  if (params.cupIsLeaguePhase) return false;
  if (params.cupLeg === 1) return false;
  if (params.cupLeg === 2) {
    return (params.cupPriorAggHome ?? 0) + params.homeGoals === (params.cupPriorAggAway ?? 0) + params.awayGoals;
  }
  return params.homeGoals === params.awayGoals;
}

export function getPosGroup(pos: string): 'GK' | 'DEF' | 'MID' | 'FWD' {
  if (pos === 'GK') return 'GK';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'DEF';
  if (['DM', 'CM', 'AM', 'LM', 'RM'].includes(pos)) return 'MID';
  return 'FWD';
}

export function getMaxSubsAllowed(isExtraTime: boolean): number {
  return isExtraTime ? 6 : 5;
}

/**
 * Crossed-threshold substitution window targets so fast-forwarding or Key Highlights
 * never skips a window. Aims for 3–5 subs in 90' and up to a 6th sub in Extra Time.
 */
export function getAutoSubTargetForMinute(minute: number, wentToExtraTime: boolean): number {
  if (wentToExtraTime && minute >= 100) return 6;
  if (minute >= 82) return 5;
  if (minute >= 72) return 3;
  if (minute >= 60) return 1;
  return 0;
}

export interface AutoSubPick {
  outPlayer: Player;
  inPlayer: Player;
  reason: string;
  priority: 'injury' | 'card' | 'tactical' | 'fatigue';
}

export function pickSmartAutoSub(params: {
  starters: Player[];
  bench: Player[];
  minute: number;
  staminaById: Record<string, number>;
  cardsById: Record<string, 'yellow' | 'red' | null | undefined>;
  injuredIds: Set<string>;
  ratingsById?: Record<string, number>;
  scoreDiff: number;
  subsUsed: number;
  maxSubs: number;
  forceWindowSub?: boolean;
}): AutoSubPick | null {
  const {
    starters,
    bench,
    minute,
    staminaById,
    cardsById,
    injuredIds,
    ratingsById = {},
    scoreDiff,
    subsUsed,
    maxSubs,
    forceWindowSub = false,
  } = params;

  if (subsUsed >= maxSubs || bench.length === 0 || starters.length === 0) return null;

  const usableBench = bench.filter((b) => !b.injury && (b.suspendedMatches ?? 0) === 0);
  if (usableBench.length === 0) return null;

  const matchBenchPlayer = (
    outPlayer: Player,
    allowFallback: boolean,
    preferAttacking = false,
    preferDefensive = false,
  ): Player | null => {
    const outGroup = getPosGroup(outPlayer.position);
    const pool = outGroup === 'GK'
      ? usableBench
      : usableBench.filter((b) => b.position !== 'GK');
    if (pool.length === 0) return null;

    let best: Player | null = null;
    let bestScore = -Infinity;
    for (const cand of pool) {
      const candGroup = getPosGroup(cand.position);
      const candStam = staminaById[cand.id] ?? cand.fitness ?? 90;
      const outStam = staminaById[outPlayer.id] ?? outPlayer.fitness ?? 75;
      let compat = -10;
      if (cand.position === outPlayer.position) compat = 34;
      else if (cand.secondaryPositions?.includes(outPlayer.position)) compat = 28;
      else if (candGroup === outGroup) compat = 22;
      else if (preferAttacking && (candGroup === 'FWD' || cand.position === 'AM')) compat = 24;
      else if (preferDefensive && (candGroup === 'DEF' || cand.position === 'DM' || cand.position === 'CM')) compat = 22;
      else if (!allowFallback) continue;

      const qualityScore = (cand.overall - outPlayer.overall) * 0.85;
      const freshBonus = (candStam - outStam) * 0.45;
      const score = compat + qualityScore + freshBonus;
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    return best;
  };

  // Priority 1: Immediate injury cover at ANY minute
  const injuredStarter = starters.find((p) => injuredIds.has(p.id) && cardsById[p.id] !== 'red');
  if (injuredStarter) {
    const replacement = matchBenchPlayer(injuredStarter, true);
    if (replacement) {
      return {
        outPlayer: injuredStarter,
        inPlayer: replacement,
        reason: 'injury cover',
        priority: 'injury',
      };
    }
  }

  // Priority 2: Yellow-card protection (60'+) for booked defenders / midfielders
  const outfieldOnPitch = starters.filter(
    (p) => p.position !== 'GK' && cardsById[p.id] !== 'red' && !injuredIds.has(p.id),
  );
  if (outfieldOnPitch.length === 0) return null;

  if (minute >= 60) {
    const bookedAtRisk = outfieldOnPitch
      .filter((p) => {
        const grp = getPosGroup(p.position);
        const st = staminaById[p.id] ?? p.fitness ?? 78;
        const r = ratingsById[p.id];
        return (
          cardsById[p.id] === 'yellow' &&
          (grp === 'DEF' || grp === 'MID') &&
          (forceWindowSub || st < 84 || (typeof r === 'number' && r < 6.8))
        );
      })
      .sort((a, b) => (staminaById[a.id] ?? a.fitness) - (staminaById[b.id] ?? b.fitness));

    for (const p of bookedAtRisk) {
      const replacement = matchBenchPlayer(p, false, scoreDiff < 0, scoreDiff > 0);
      if (replacement && replacement.overall >= p.overall - 16) {
        return {
          outPlayer: p,
          inPlayer: replacement,
          reason: `booked ${p.position} protection`,
          priority: 'card',
        };
      }
    }
  }

  // Priority 3: Critical fatigue before 58'
  const criticalTired = outfieldOnPitch
    .filter((p) => (staminaById[p.id] ?? p.fitness) < (minute >= 55 ? 50 : 42))
    .sort((a, b) => (staminaById[a.id] ?? a.fitness) - (staminaById[b.id] ?? b.fitness))[0];
  if (criticalTired && minute >= 35) {
    const replacement = matchBenchPlayer(criticalTired, true, scoreDiff < 0, scoreDiff > 0);
    if (replacement) {
      const st = Math.round(staminaById[criticalTired.id] ?? criticalTired.fitness);
      return {
        outPlayer: criticalTired,
        inPlayer: replacement,
        reason: `exhausted (${st}% stamina)`,
        priority: 'fatigue',
      };
    }
  }

  // Priority 4: Fatigue, performance & tactical game-state (58'+ or forced crossed window)
  if (!forceWindowSub && minute < 58) return null;

  const chasingGoal = scoreDiff < 0;
  const protectingLead = scoreDiff > 0;
  const scoredCandidates = outfieldOnPitch
    .map((p) => {
      const st = staminaById[p.id] ?? p.fitness ?? 75;
      const r = ratingsById[p.id];
      const grp = getPosGroup(p.position);
      const isBooked = cardsById[p.id] === 'yellow';
      const fatigueScore = Math.max(0, (94 - st) * 1.45);
      const perfScore = typeof r === 'number' ? Math.max(0, (6.85 - r) * 28) : 0;
      const cardBonus = isBooked && minute >= 60 ? 12 : 0;
      const tacticalOutBonus =
        chasingGoal && (p.position === 'DM' || grp === 'DEF' || p.position === 'CM')
          ? 14
          : protectingLead && (grp === 'FWD' || p.position === 'AM')
            ? 14
            : 0;
      const replacement = matchBenchPlayer(p, true, chasingGoal, protectingLead);
      if (!replacement) return null;
      const repGrp = getPosGroup(replacement.position);
      const exactBonus = replacement.position === p.position ? 16 : repGrp === grp ? 10 : 0;
      const qualityPenalty = Math.max(0, p.overall - replacement.overall) * 0.7;
      const total = fatigueScore + perfScore + cardBonus + tacticalOutBonus + exactBonus - qualityPenalty;
      const isTactical =
        (chasingGoal && (repGrp === 'FWD' || replacement.position === 'AM') && grp !== 'FWD') ||
        (protectingLead && (repGrp === 'DEF' || replacement.position === 'DM') && grp === 'FWD');
      return {
        outPlayer: p,
        inPlayer: replacement,
        st,
        rating: r,
        isTactical,
        total,
      };
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .sort((a, b) => b.total - a.total);

  const best = scoredCandidates[0];
  if (!best) return null;

  if (!forceWindowSub) {
    const deservesSub = best.st < 78 || (typeof best.rating === 'number' && best.rating < 6.45) || best.isTactical;
    if (!deservesSub) return null;
  }

  const stRounded = Math.round(best.st);
  const reason = best.isTactical
    ? chasingGoal
      ? `attacking spark (${stRounded}% stam)`
      : `fresh legs to hold lead (${stRounded}% stam)`
    : typeof best.rating === 'number' && best.rating < 6.35
      ? `tactical change (${best.rating.toFixed(1)} rtg)`
      : `fresh legs (${stRounded}% stamina)`;

  return {
    outPlayer: best.outPlayer,
    inPlayer: best.inPlayer,
    reason,
    priority: best.isTactical ? 'tactical' : 'fatigue',
  };
}

function getStaminaDrainPerMinute(pos: Position, pressMult: number, coachScale: number): number {
  const base =
    pos === 'GK' ? 0.08 :
    pos === 'CB' ? 0.24 :
    pos === 'DM' ? 0.34 :
    pos === 'ST' ? 0.31 :
    0.38;
  return base * pressMult * coachScale;
}

function resolveCupExtraTimeAndPenalties(params: {
  homeClub: Club;
  awayClub: Club;
  homeStarters: Player[];
  awayStarters: Player[];
  homeGoals: number;
  awayGoals: number;
  homeLambda: number;
  awayLambda: number;
  homeRed: number;
  awayRed: number;
  homeYellow: number;
  awayYellow: number;
  sentOffIds: Set<string>;
  injuredIds: Set<string>;
  yellowCounts: Map<string, number>;
  events: MatchEvent[];
  ratingMap: Record<string, number>;
  userClubId: string;
  medicalLevel: number;
  skipExtraTime?: boolean;
  priorAggHome?: number;
  priorAggAway?: number;
  roleByPlayerId?: Record<string, PlayerRole>;
  homeGkRole?: PlayerRole;
  awayGkRole?: PlayerRole;
  homeGkPenaltyEdge?: number;
  awayGkPenaltyEdge?: number;
  userBench?: Player[];
  autoSubsEnabled?: boolean;
  userSubsUsed?: number;
  userSubOutMin?: Record<string, number>;
  userSubInMin?: Record<string, number>;
  userLiveStamina?: Record<string, number>;
  userCardsMap?: Record<string, 'yellow' | 'red' | null | undefined>;
  userPressMult?: number;
  userLateFatigueScale?: number;
  onUserParticipantsUpdate?: (allParticipants: Player[], subsUsed: number) => void;
}): {
  homeGoals: number;
  awayGoals: number;
  homeShotsAdd: number;
  awayShotsAdd: number;
  homeOnAdd: number;
  awayOnAdd: number;
  homeSavesAdd: number;
  awaySavesAdd: number;
  homeXgAdd: number;
  awayXgAdd: number;
  homeCornersAdd: number;
  awayCornersAdd: number;
  homeFoulsAdd: number;
  awayFoulsAdd: number;
  homeYellowAdd: number;
  awayYellowAdd: number;
  homeRedAdd: number;
  awayRedAdd: number;
  wentToExtraTime: boolean;
  etGoalsHome: number;
  etGoalsAway: number;
  penaltiesHome?: number;
  penaltiesAway?: number;
  penaltiesWinnerId?: string;
  penaltyShootoutDetails?: {
    homeTakers: Array<{ playerId?: string; name: string; scored: boolean }>;
    awayTakers: Array<{ playerId?: string; name: string; scored: boolean }>;
  };
} {
  let { homeGoals, awayGoals } = params;
  const {
    homeClub,
    awayClub,
    homeStarters,
    awayStarters,
    homeLambda,
    awayLambda,
    sentOffIds,
    injuredIds,
    yellowCounts,
    events,
    ratingMap,
    userClubId,
    medicalLevel,
    skipExtraTime = false,
    homeGkPenaltyEdge = 0,
    awayGkPenaltyEdge = 0,
  } = params;

  let curHomeRed = params.homeRed;
  let curAwayRed = params.awayRed;
  let curHomeYel = params.homeYellow;
  let curAwayYel = params.awayYellow;
  let homeShotsAdd = 0, awayShotsAdd = 0, homeOnAdd = 0, awayOnAdd = 0;
  let homeSavesAdd = 0, awaySavesAdd = 0, homeXgAdd = 0, awayXgAdd = 0;
  let homeCornersAdd = 0, awayCornersAdd = 0, homeFoulsAdd = 0, awayFoulsAdd = 0;
  let homeYellowAdd = 0, awayYellowAdd = 0, homeRedAdd = 0, awayRedAdd = 0;
  let etGoalsHome = 0, etGoalsAway = 0;
  let wentToExtraTime = false;

  const homeGk = homeStarters.find((p) => p.position === 'GK' && !sentOffIds.has(p.id) && !injuredIds.has(p.id));
  const awayGk = awayStarters.find((p) => p.position === 'GK' && !sentOffIds.has(p.id) && !injuredIds.has(p.id));
  const homeAvgFit = homeStarters.length ? homeStarters.reduce((s, p) => s + clamp(p.fitness, 20, 100), 0) / homeStarters.length : 90;
  const awayAvgFit = awayStarters.length ? awayStarters.reduce((s, p) => s + clamp(p.fitness, 20, 100), 0) / awayStarters.length : 90;
  // Soft fatigue floor (0.84 minimum) so Extra Time plays tense & scrappy rather than chaotic collapse
  const homeEtFit = Math.max(0.84, 0.86 + (homeAvgFit / 100) * 0.14);
  const awayEtFit = Math.max(0.84, 0.86 + (awayAvgFit / 100) * 0.14);

  const { roleByPlayerId, homeGkRole, awayGkRole } = params;
  const pickEtAttacker = (pool: Player[]) => {
    const out = pool.filter((p) => p.position !== 'GK');
    return out.length
      ? weightedPick(out, (p) => (p.position === 'ST' ? 1.28 : ['LW', 'RW'].includes(p.position) ? 1.02 : p.position === 'AM' ? 0.90 : p.position === 'CM' ? 0.52 : 0.18) * Math.pow(Math.max(40, p.overall) / 72, 0.65) * getTraitGoalMultiplier(p) * (roleByPlayerId ? getRoleGoalMult(roleByPlayerId[p.id]) : 1.0))
      : pool[0];
  };
  const pickEtCreator = (pool: Player[], excl?: string) => {
    const others = pool.filter((p) => p.id !== excl && p.position !== 'GK');
    return others.length && Math.random() < 0.72
      ? weightedPick(others, (p) => Math.pow(Math.max(40, (p.attributes.passing + p.attributes.vision) / 2) / 72, 0.80) * (['AM', 'LW', 'RW', 'CM'].includes(p.position) ? 1.25 : 0.75) * getTraitAssistMultiplier(p) * (roleByPlayerId ? getRoleAssistMult(roleByPlayerId[p.id]) : 1.0))
      : undefined;
  };

  const priorAggHome = params.priorAggHome ?? 0;
  const priorAggAway = params.priorAggAway ?? 0;
  const hasPriorAgg = priorAggHome > 0 || priorAggAway > 0 || params.priorAggHome !== undefined;

  if (!skipExtraTime && (priorAggHome + homeGoals) === (priorAggAway + awayGoals)) {
    wentToExtraTime = true;
    const SHOTS_PER_XG_ET = 8.75 * 0.78; // Cagey, lower-event knockout Extra Time
    let etInjuryHappened = false;

    for (let min = 91; min <= 120; min++) {
      const userIsHomeEt = homeClub.id === userClubId;
      const userIsAwayEt = awayClub.id === userClubId;
      if ((userIsHomeEt || userIsAwayEt) && params.userLiveStamina) {
        const userPool = userIsHomeEt ? homeStarters : awayStarters;
        for (const p of userPool) {
          if (sentOffIds.has(p.id) || injuredIds.has(p.id)) continue;
          const drain = getStaminaDrainPerMinute(p.position, params.userPressMult ?? 1, params.userLateFatigueScale ?? 1);
          params.userLiveStamina[p.id] = Math.max(22, (params.userLiveStamina[p.id] ?? p.fitness) - drain);
        }
      }

      if (params.autoSubsEnabled && params.userBench && params.userSubOutMin && params.userSubInMin && params.userLiveStamina && params.userCardsMap && (userIsHomeEt || userIsAwayEt)) {
        const target = getAutoSubTargetForMinute(min, true);
        const curUsed = params.userSubsUsed ?? 0;
        const userPool = userIsHomeEt ? homeStarters : awayStarters;
        const hasInjuredOnPitch = userPool.some((p) => injuredIds.has(p.id) && !sentOffIds.has(p.id));
        if (curUsed < 6 && (hasInjuredOnPitch || curUsed < target)) {
          const scoreDiff = userIsHomeEt ? homeGoals - awayGoals : awayGoals - homeGoals;
          const pick = pickSmartAutoSub({
            starters: userPool.filter((p) => !sentOffIds.has(p.id)),
            bench: params.userBench,
            minute: min,
            staminaById: params.userLiveStamina,
            cardsById: params.userCardsMap,
            injuredIds,
            ratingsById: ratingMap,
            scoreDiff,
            subsUsed: curUsed,
            maxSubs: 6,
            forceWindowSub: curUsed < target,
          });
          if (pick) {
            const outIdx = userPool.findIndex((p) => p.id === pick.outPlayer.id);
            if (outIdx !== -1) {
              userPool[outIdx] = pick.inPlayer;
              const bIdx = params.userBench.findIndex((b) => b.id === pick.inPlayer.id);
              if (bIdx !== -1) params.userBench.splice(bIdx, 1);
              params.userSubOutMin[pick.outPlayer.id] = min;
              params.userSubInMin[pick.inPlayer.id] = min;
              params.userLiveStamina[pick.inPlayer.id] = Math.max(58, Math.min(100, Math.round(pick.inPlayer.fitness)));
              if (ratingMap[pick.inPlayer.id] === undefined) {
                ratingMap[pick.inPlayer.id] = Number((6.45 + rand(-0.18, 0.25)).toFixed(2));
              }
              params.userSubsUsed = curUsed + 1;
              events.push({
                minute: min,
                type: 'sub',
                teamId: userClubId,
                playerId: pick.inPlayer.id,
                playerName: pick.inPlayer.name,
                description: `Auto-Sub (${min}' ET): ${pick.inPlayer.name} ON for ${pick.outPlayer.name} — ${pick.reason}.`,
                zone: 50,
              });
              params.onUserParticipantsUpdate?.([...userPool], params.userSubsUsed);
            }
          }
        }
      }

      const activeHome = homeStarters.filter((p) => !sentOffIds.has(p.id) && !injuredIds.has(p.id));
      const activeAway = awayStarters.filter((p) => !sentOffIds.has(p.id) && !injuredIds.has(p.id));
      const homeManAtk = Math.pow(0.68, curHomeRed) * Math.pow(1.22, curAwayRed);
      const awayManAtk = Math.pow(0.68, curAwayRed) * Math.pow(1.22, curHomeRed);
      const hRate = (homeLambda / 90) * SHOTS_PER_XG_ET * homeEtFit * homeManAtk;
      const aRate = (awayLambda / 90) * SHOTS_PER_XG_ET * awayEtFit * awayManAtk;

      if (Math.random() < hRate && activeHome.length > 0) {
        homeShotsAdd++;
        const xg = sampleShotXg();
        homeXgAdd += xg;
        const shooter = pickEtAttacker(activeHome);
        const creator = pickEtCreator(activeHome, shooter?.id);
        if (Math.random() < computeShotGoalProb(xg, shooter, awayGk, 0, awayGkRole)) {
          homeGoals++;
          etGoalsHome++;
          homeOnAdd++;
          if (shooter) ratingMap[shooter.id] = clamp((ratingMap[shooter.id] ?? 6.4) + 0.92, 4.5, 10);
          if (creator) ratingMap[creator.id] = clamp((ratingMap[creator.id] ?? 6.4) + 0.52, 4.5, 10);
          events.push({
            minute: min,
            type: 'goal',
            teamId: homeClub.id,
            playerId: shooter?.id,
            playerName: shooter?.name ?? homeClub.shortName,
            assistId: creator?.id,
            assistName: creator?.name,
            description: `GOAL (ET)! ${shooter?.name ?? homeClub.name} strikes in extra time${creator ? ` from ${creator.name}'s pass` : ''}!`,
            zone: 8,
          });
        } else if (Math.random() < 0.30) {
          homeOnAdd++;
          awaySavesAdd++;
          events.push({ minute: min, type: 'save', teamId: homeClub.id, playerId: shooter?.id, playerName: shooter?.name, description: `Crucial extra-time stop denies ${shooter?.name ?? homeClub.name}!`, zone: 14 });
        } else if (Math.random() < 0.45) {
          homeCornersAdd++;
        }
      }

      if (Math.random() < aRate && activeAway.length > 0) {
        awayShotsAdd++;
        const xg = sampleShotXg();
        awayXgAdd += xg;
        const shooter = pickEtAttacker(activeAway);
        const creator = pickEtCreator(activeAway, shooter?.id);
        if (Math.random() < computeShotGoalProb(xg, shooter, homeGk, 0, homeGkRole)) {
          awayGoals++;
          etGoalsAway++;
          awayOnAdd++;
          if (shooter) ratingMap[shooter.id] = clamp((ratingMap[shooter.id] ?? 6.4) + 0.92, 4.5, 10);
          if (creator) ratingMap[creator.id] = clamp((ratingMap[creator.id] ?? 6.4) + 0.52, 4.5, 10);
          events.push({
            minute: min,
            type: 'goal',
            teamId: awayClub.id,
            playerId: shooter?.id,
            playerName: shooter?.name ?? awayClub.shortName,
            assistId: creator?.id,
            assistName: creator?.name,
            description: `GOAL (ET)! ${shooter?.name ?? awayClub.name} finds a dramatic extra-time breakthrough${creator ? ` assisted by ${creator.name}` : ''}!`,
            zone: 92,
          });
        } else if (Math.random() < 0.29) {
          awayOnAdd++;
          homeSavesAdd++;
          events.push({ minute: min, type: 'save', teamId: awayClub.id, playerId: shooter?.id, playerName: shooter?.name, description: `Heroic extra-time save keeps ${homeClub.shortName} alive!`, zone: 86 });
        } else if (Math.random() < 0.45) {
          awayCornersAdd++;
        }
      }

      // Scrappy fouls, modest card rate & soft injury cap (max 1 ET injury total)
      if (Math.random() < 0.20) {
        const isHomeFoul = Math.random() < 0.5;
        if (isHomeFoul) {
          homeFoulsAdd++;
          if (Math.random() < 0.095 && curHomeYel < 7) {
            const off = pickFouler(activeHome, yellowCounts, roleByPlayerId);
            if (off) {
              homeYellowAdd++;
              curHomeYel++;
              const prevYel = yellowCounts.get(off.id) ?? 0;
              yellowCounts.set(off.id, prevYel + 1);
              ratingMap[off.id] = clamp((ratingMap[off.id] ?? 6.4) - 0.3, 4.2, 10);
              if (prevYel >= 1 && curHomeRed < 2) {
                homeRedAdd++;
                curHomeRed++;
                sentOffIds.add(off.id);
                ratingMap[off.id] = clamp((ratingMap[off.id] ?? 6.4) - 1.15, 3.6, 10);
                events.push({ minute: min, type: 'yellow', teamId: homeClub.id, playerId: off.id, playerName: off.name, description: `${off.name} receives a second yellow in extra time!`, zone: 50 });
                events.push({ minute: min, type: 'red', teamId: homeClub.id, playerId: off.id, playerName: off.name, description: `RED CARD (ET)! ${off.name} sent off after a second booking!`, zone: 50 });
                if (homeClub.id === userClubId && params.userCardsMap) params.userCardsMap[off.id] = 'red';
              } else {
                events.push({ minute: min, type: 'yellow', teamId: homeClub.id, playerId: off.id, playerName: off.name, description: `${off.name} booked for a tired extra-time foul.`, zone: 50 });
                if (homeClub.id === userClubId && params.userCardsMap) params.userCardsMap[off.id] = 'yellow';
              }
            }
          }
        } else {
          awayFoulsAdd++;
          if (Math.random() < 0.095 && curAwayYel < 7) {
            const off = pickFouler(activeAway, yellowCounts, roleByPlayerId);
            if (off) {
              awayYellowAdd++;
              curAwayYel++;
              const prevYel = yellowCounts.get(off.id) ?? 0;
              yellowCounts.set(off.id, prevYel + 1);
              ratingMap[off.id] = clamp((ratingMap[off.id] ?? 6.4) - 0.3, 4.2, 10);
              if (prevYel >= 1 && curAwayRed < 2) {
                awayRedAdd++;
                curAwayRed++;
                sentOffIds.add(off.id);
                ratingMap[off.id] = clamp((ratingMap[off.id] ?? 6.4) - 1.15, 3.6, 10);
                events.push({ minute: min, type: 'yellow', teamId: awayClub.id, playerId: off.id, playerName: off.name, description: `${off.name} receives a second yellow in extra time!`, zone: 50 });
                events.push({ minute: min, type: 'red', teamId: awayClub.id, playerId: off.id, playerName: off.name, description: `RED CARD (ET)! ${off.name} sent off after a second booking!`, zone: 50 });
                if (awayClub.id === userClubId && params.userCardsMap) params.userCardsMap[off.id] = 'red';
              } else {
                events.push({ minute: min, type: 'yellow', teamId: awayClub.id, playerId: off.id, playerName: off.name, description: `${off.name} booked for a cynical extra-time challenge.`, zone: 50 });
                if (awayClub.id === userClubId && params.userCardsMap) params.userCardsMap[off.id] = 'yellow';
              }
            }
          }
        }
      }

      // Softened extra-time injury check (user team only, max 1 ET injury, ignores runaway fatigue)
      if (!etInjuryHappened && !events.some((e) => e.type === 'injury') && (homeClub.id === userClubId || awayClub.id === userClubId)) {
        const userActive = homeClub.id === userClubId ? activeHome : activeAway;
        const medMult = Math.max(0.42, 1 - (medicalLevel - 1) * 0.12);
        if (Math.random() < 0.0011 * medMult) {
          const victim = userActive.length ? weightedPick(userActive, (p) => Math.max(0.5, 1.5 - p.fitness / 85)) : undefined;
          if (victim) {
            etInjuryHappened = true;
            injuredIds.add(victim.id);
            events.push({
              minute: min,
              type: 'injury',
              teamId: userClubId,
              playerId: victim.id,
              playerName: victim.name,
              description: `${victim.name} pulls up with cramp/strain in extra time and cannot continue.`,
              zone: 50,
            });
          }
        }
      }
    }
  }

  // Penalty Shootout strictly if still level after Extra Time
  let penaltiesHome: number | undefined;
  let penaltiesAway: number | undefined;
  let penaltiesWinnerId: string | undefined;
  let penaltyShootoutDetails: {
    homeTakers: Array<{ playerId?: string; name: string; scored: boolean }>;
    awayTakers: Array<{ playerId?: string; name: string; scored: boolean }>;
  } | undefined;

  if ((priorAggHome + homeGoals) === (priorAggAway + awayGoals)) {
    const buildTakers = (starters: Player[]) => {
      const eligible = starters.filter((p) => !sentOffIds.has(p.id) && !injuredIds.has(p.id));
      const outfield = eligible.filter((p) => p.position !== 'GK');
      const gks = eligible.filter((p) => p.position === 'GK');
      const sortedOut = [...outfield].sort((a, b) => {
        const da = getPlayerDetailedAttributeMap(a);
        const db = getPlayerDetailedAttributeMap(b);
        return (db.penalties * 0.55 + db.composure * 0.45) - (da.penalties * 0.55 + da.composure * 0.45);
      });
      return sortedOut.length >= 5 ? [...sortedOut, ...gks] : [...sortedOut, ...gks, ...eligible];
    };
    const hTakers = buildTakers(homeStarters);
    const aTakers = buildTakers(awayStarters);
    const activeHomeGk = homeStarters.find((p) => p.position === 'GK' && !sentOffIds.has(p.id) && !injuredIds.has(p.id));
    const activeAwayGk = awayStarters.find((p) => p.position === 'GK' && !sentOffIds.has(p.id) && !injuredIds.has(p.id));
    // If team's GK was sent off/injured, an outfielder goes in goal (much lower save rating!)
    const hGkRating = activeHomeGk ? activeHomeGk.overall : 46;
    const aGkRating = activeAwayGk ? activeAwayGk.overall : 46;

    const kickProb = (taker: Player | undefined, oppGkRating: number, suddenDeath: boolean, oppGkPenEdge = 0) => {
      const det = taker ? getPlayerDetailedAttributeMap(taker) : null;
      const pen = det ? det.penalties : 64;
      const comp = det ? det.composure : 66;
      const wfEdge = taker ? (getPlayerBio(taker).weakFoot - 3) * 0.006 : 0;
      const skill = pen * 0.55 + comp * 0.45;
      const base = 0.76 + (skill - oppGkRating) * 0.0044 + wfEdge - (suddenDeath ? 0.025 : 0) - oppGkPenEdge;
      return clamp(base, 0.54, 0.92);
    };

    const homeTakersLog: Array<{ playerId?: string; name: string; scored: boolean }> = [];
    const awayTakersLog: Array<{ playerId?: string; name: string; scored: boolean }> = [];
    let ph = 0;
    let pa = 0;
    for (let i = 0; i < 5; i++) {
      const ht = hTakers[i % Math.max(1, hTakers.length)];
      const at = aTakers[i % Math.max(1, aTakers.length)];
      const hScored = Math.random() < kickProb(ht, aGkRating, false, awayGkPenaltyEdge);
      const aScored = Math.random() < kickProb(at, hGkRating, false, homeGkPenaltyEdge);
      if (hScored) ph++;
      if (aScored) pa++;
      homeTakersLog.push({ playerId: ht?.id, name: ht?.name ?? `${homeClub.shortName} Taker`, scored: hScored });
      awayTakersLog.push({ playerId: at?.id, name: at?.name ?? `${awayClub.shortName} Taker`, scored: aScored });
      // Early mathematical clinch
      const rem = 4 - i;
      if (Math.abs(ph - pa) > rem) break;
    }
    let sdRound = 5;
    while (ph === pa && sdRound < 20) {
      const ht = hTakers[sdRound % Math.max(1, hTakers.length)];
      const at = aTakers[sdRound % Math.max(1, aTakers.length)];
      const hScored = Math.random() < kickProb(ht, aGkRating, true, awayGkPenaltyEdge);
      const aScored = Math.random() < kickProb(at, hGkRating, true, homeGkPenaltyEdge);
      if (hScored) ph++;
      if (aScored) pa++;
      homeTakersLog.push({ playerId: ht?.id, name: ht?.name ?? `${homeClub.shortName} Taker`, scored: hScored });
      awayTakersLog.push({ playerId: at?.id, name: at?.name ?? `${awayClub.shortName} Taker`, scored: aScored });
      sdRound++;
    }
    if (ph === pa) {
      ph += Math.random() < 0.5 ? 1 : 0;
      if (ph === pa) pa++;
    }

    penaltiesHome = ph;
    penaltiesAway = pa;
    penaltiesWinnerId = ph > pa ? homeClub.id : awayClub.id;
    penaltyShootoutDetails = { homeTakers: homeTakersLog, awayTakers: awayTakersLog };
    const winnerName = ph > pa ? homeClub.name : awayClub.name;
    const scoreDesc = hasPriorAgg
      ? `${homeGoals}–${awayGoals} (${priorAggHome + homeGoals}–${priorAggAway + awayGoals} agg${wentToExtraTime ? ' AET' : ''})`
      : `${homeGoals}–${awayGoals}${wentToExtraTime ? ' AET' : ''}`;
    events.push({
      minute: wentToExtraTime ? 120 : 90,
      type: 'save',
      teamId: penaltiesWinnerId,
      description: `PENALTY SHOOTOUT! ${winnerName} triumph ${ph}–${pa} on spot-kicks after ${scoreDesc}!`,
      zone: 50,
    });
  }

  return {
    homeGoals,
    awayGoals,
    homeShotsAdd,
    awayShotsAdd,
    homeOnAdd,
    awayOnAdd,
    homeSavesAdd,
    awaySavesAdd,
    homeXgAdd,
    awayXgAdd,
    homeCornersAdd,
    awayCornersAdd,
    homeFoulsAdd,
    awayFoulsAdd,
    homeYellowAdd,
    awayYellowAdd,
    homeRedAdd,
    awayRedAdd,
    wentToExtraTime,
    etGoalsHome,
    etGoalsAway,
    penaltiesHome,
    penaltiesAway,
    penaltiesWinnerId,
    penaltyShootoutDetails,
  };
}

/** Passes reflect possession share, red-card manpower loss, and active passing style/tempo. */
function computeMatchPasses(
  poss: number,
  redCount: number,
  sig: { shortPassBias: number; longBallBias: number; passSpeedMult: number } | null,
  rolePassBonus = 0,
): number {
  const basePerPct = sig
    ? 8.2 + (sig.shortPassBias - sig.longBallBias) * 2.1 + (sig.passSpeedMult - 1.0) * 1.2
    : rand(7.6, 8.9);
  const manFactor = Math.max(0.65, 1 - redCount * 0.14);
  return Math.round(clamp(poss * basePerPct * manFactor + rolePassBonus + rand(-18, 18), 110, 880));
}

/** Shared fair rating engine accounting for result, clean sheets, GK saves, goals conceded, possession, traits, and red-card floors. */
function finalizePlayerRatings(params: {
  lineup: Player[];
  ratingMap: Record<string, number>;
  goalsFor: number;
  goalsAgainst: number;
  teamPoss: number;
  teamSaves: number;
  sentOffIds: Set<string>;
  isBigMatch: boolean;
}) {
  const { lineup, ratingMap, goalsFor, goalsAgainst, teamPoss, teamSaves, sentOffIds, isBigMatch } = params;
  const resultBonus = goalsFor > goalsAgainst ? 0.32 : goalsFor === goalsAgainst ? 0.04 : -0.26;
  const possMidBonus = clamp((teamPoss - 50) * 0.009, -0.18, 0.18);

  for (const p of lineup) {
    const traitBonus = getTraitRatingBonus(p, isBigMatch);
    let posAdj = 0;
    if (p.position === 'GK') {
      const saveBonus = Math.min(1.05, teamSaves * 0.125);
      const concededPen = goalsAgainst === 0 ? 0.48 : Math.max(-0.95, -0.19 * Math.max(0, goalsAgainst - 1));
      posAdj = saveBonus + concededPen;
    } else if (['CB', 'LB', 'RB'].includes(p.position)) {
      posAdj = goalsAgainst === 0 ? 0.44 : goalsAgainst === 1 ? 0.08 : Math.max(-0.55, -0.12 * (goalsAgainst - 1));
    } else if (['DM', 'CM', 'AM'].includes(p.position)) {
      posAdj = possMidBonus;
    }
    const isRed = sentOffIds.has(p.id);
    const floor = isRed ? 3.5 : 4.8;
    const raw = (ratingMap[p.id] ?? 6.4) + resultBonus + posAdj + traitBonus;
    ratingMap[p.id] = Number(clamp(raw, floor, 9.8).toFixed(1));
  }
}

export function simulateMatchFull(params: {
  fixture: Fixture;
  homeClub: Club;
  awayClub: Club;
  players: Player[];
  userClubId: string;
  tactics: TacticsConfig;
  stadiumCapacity: number;
  medicalLevel: number;
  tacticalFamiliarity?: number;
  preMatchTalk?: PepTalkOption;
  staff?: CoachStaff[];
  autoSubsEnabled?: boolean;
}): MatchResult {
  const {
    fixture,
    homeClub,
    awayClub,
    players,
    userClubId,
    tactics,
    stadiumCapacity,
    medicalLevel,
    tacticalFamiliarity = 75,
    preMatchTalk,
    staff = [],
    autoSubsEnabled = false,
  } = params;
  const homeIsUser = homeClub.id === userClubId;
  const awayIsUser = awayClub.id === userClubId;
  const userInvolved = homeIsUser || awayIsUser;
  const s = tactics.sliders ?? DEFAULT_TACTICAL_SLIDERS;

  const userStaffFx = computeClubStaffEffects(staff);
  const makeAiStaffBaseline = (rep: number) => {
    const r = Math.round(clamp(34 + rep * 0.6, 50, 92));
    return {
      setPieceAttackBonus: Math.max(0, r - 58) * 0.0010,
      setPieceDefenseReduction: Math.max(0, r - 58) * 0.0009,
      gkSaveEdge: Math.max(0, r - 58) * 0.055,
      gkPenaltyEdge: Math.max(0, r - 58) * 0.0013,
      oppPrepDefenseEdge: Math.max(0, r - 58) * 0.00045,
    };
  };
  const homeAiBase = makeAiStaffBaseline(homeClub.reputation);
  const awayAiBase = makeAiStaffBaseline(awayClub.reputation);
  const homeSpAtk = homeIsUser ? userStaffFx.setPieceAttackBonus : homeAiBase.setPieceAttackBonus;
  const homeSpDef = homeIsUser ? userStaffFx.setPieceDefenseReduction : homeAiBase.setPieceDefenseReduction;
  const awaySpAtk = awayIsUser ? userStaffFx.setPieceAttackBonus : awayAiBase.setPieceAttackBonus;
  const awaySpDef = awayIsUser ? userStaffFx.setPieceDefenseReduction : awayAiBase.setPieceDefenseReduction;
  // Centered GK Coach edge (vs 74 baseline) preserves ~2.74 goals/gm across leagues while making GK Coach upgrades real
  const homeGkCoachEdge = (homeIsUser ? userStaffFx.gkSaveEdge : homeAiBase.gkSaveEdge) - 0.88;
  const awayGkCoachEdge = (awayIsUser ? userStaffFx.gkSaveEdge : awayAiBase.gkSaveEdge) - 0.88;
  const homeGkPenEdge = homeIsUser ? userStaffFx.gkPenaltyEdge : homeAiBase.gkPenaltyEdge;
  const awayGkPenEdge = awayIsUser ? userStaffFx.gkPenaltyEdge : awayAiBase.gkPenaltyEdge;
  const analystErrReduction = userStaffFx.buildupErrorReduction;
  const medicalStaffFactor = userStaffFx.combinedMatchInjuryMult;
  const userLateFatigueScale = userStaffFx.matchStaminaDrainMult;

  const talkAtkMult = preMatchTalk ? preMatchTalk.attackMult : 1.0;
  const talkDefMult = preMatchTalk ? preMatchTalk.defenseMult : 1.0;

  const userProfile = calculateTeamTacticalRatings(
    players.filter((p) => p.clubId === userClubId && !p.isYouthProspect),
    tactics,
    tacticalFamiliarity,
  );

  const userClub = homeIsUser ? homeClub : awayClub;
  const oppClub = homeIsUser ? awayClub : homeClub;

  // Fair AI baseline parity (represents AI club's own coaching, chemistry, tactical familiarity & roles)
  const aiParityBoost = oppClub.strength >= 81 ? 1.4 : oppClub.strength >= 73 ? 0.9 : 0.5;

  const homeAtk = homeIsUser ? userProfile.attack : homeClub.strength + (awayIsUser ? aiParityBoost : 0) + rand(-2, 3);
  const homeMid = homeIsUser ? userProfile.midfield : homeClub.strength + (awayIsUser ? aiParityBoost : 0) + rand(-2, 2);
  const homeDef = homeIsUser ? userProfile.defense : homeClub.strength + (awayIsUser ? aiParityBoost : 0) + rand(-2, 2);

  const awayAtk = awayIsUser ? userProfile.attack : awayClub.strength + (homeIsUser ? aiParityBoost : 0) + rand(-2, 3);
  const awayMid = awayIsUser ? userProfile.midfield : awayClub.strength + (homeIsUser ? aiParityBoost : 0) + rand(-2, 2);
  const awayDef = awayIsUser ? userProfile.defense : awayClub.strength + (homeIsUser ? aiParityBoost : 0) + rand(-2, 2);

  // Calibrated home field advantage (~+0.25–0.32 xG edge, ~42–46% home win / ~26% draw / ~28–31% away win for even teams)
  const homeAdvantage = fixture.cupIsNeutralVenue ? 0 : 1.9;

  // Ground-up Tactical Identity Signature + Realistic AI Adaptation (USER TEAM ONLY — never leaks into AI-vs-AI!)
  const userSig = userInvolved ? getTacticalMatchSignature(tactics) : null;
  const oppHash = oppClub.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % 10;
  const strengthGap = userClub.strength - oppClub.strength;
  let oppStyleHint: 'high-line' | 'possession' | 'low-block' | 'direct' | 'balanced';
  if (oppClub.strength >= 81 || strengthGap <= 4) {
    oppStyleHint = oppHash < 4 ? 'possession' : oppHash < 7 ? 'high-line' : 'balanced';
  } else if (strengthGap >= 10) {
    // Underdogs realistically park compact low blocks or look for direct breaks against elite clubs
    oppStyleHint = oppHash < 7 ? 'low-block' : 'direct';
  } else {
    oppStyleHint = oppHash < 5 ? 'low-block' : oppHash < 8 ? 'direct' : 'balanced';
  }
  const matchup = userSig ? getStyleMatchupBonus(userSig, oppStyleHint) : { atkDelta: 0, defDelta: 0, note: null };

  // Compact AI low blocks absorb shots and compress central lanes against superior teams
  const aiLowBlockSuppress = userInvolved && oppStyleHint === 'low-block' && strengthGap >= 5 ? 0.93 : 1.0;

  // Dampened possession modifier so elite possession teams sit realistically around ~60–68%, not 77%+
  const userPossMod = userSig ? userSig.possessionShift * 0.56 + (userProfile.possessionControl - 52) * 0.08 : 0;
  const homeMidAdv = (homeMid + homeAdvantage - awayMid) / 26;
  const baseHomePoss = Math.round(
    clamp(50 + homeMidAdv * 15 + (homeIsUser ? userPossMod : awayIsUser ? -userPossMod : 0), 28, 72),
  );

  // Extreme high-line + high-press punishment (balls in behind & fatigued pressing traps — applied cleanly once)
  const highLineRisk = userInvolved ? Math.max(0, (s.defensiveLine - 74) / 26) * 0.12 : 0;
  const highPressRisk = userInvolved ? Math.max(0, (s.pressing - 80) / 20) * 0.10 : 0;
  const counterThreatFactor = oppStyleHint === 'direct' ? 1.28 : oppStyleHint === 'low-block' ? 1.08 : 1.0;
  const extremeExposure = userInvolved ? (highLineRisk + highPressRisk) * counterThreatFactor : 0;

  // Shot volume, xG quality, counter lethality, pressing turnovers & buildup risk driven by active signature (with diminishing returns)
  const rawSigShotVol = userSig ? userSig.shotVolumeMult : 1.0;
  const sigShotVol = userInvolved ? clamp(1 + (rawSigShotVol - 1) * 0.78, 0.82, 1.15) : 1.0;
  const sigOppXg = userSig ? clamp(userSig.oppXgMult * (1 - matchup.defDelta) + extremeExposure * 0.55, 0.78, 1.38) : 1.0;
  const sigPressAtk = userSig ? clamp((userSig.pressWinMult - 1) * 0.15 + matchup.atkDelta * 0.65, -0.10, 0.14) : 0;
  const sigCounterAtk = userSig
    ? clamp(userSig.counterBonus * (oppStyleHint === 'high-line' || oppStyleHint === 'possession' ? 0.65 : 0.25), -0.05, 0.14)
    : 0;
  const errExposure = userSig ? Math.max(0, (userSig.buildupErrorMult - 1.0) * 0.14 * analystErrReduction) : 0;
  const timeWasteMult = userInvolved ? 1.0 - Math.max(0, (s.timeWasting - 45) / 360) : 1.0;

  // Count individual instruction modifiers across user slots
  const userSlotList = userInvolved ? Object.values(tactics.slotInstructions ?? {}) : [];
  const shootMoreCount = userSlotList.filter((i) => i.shooting === 'shoot-more').length;
  const workBallCount = userSlotList.filter((i) => i.shooting === 'work-ball').length;
  const shotQualityBias = clamp(
    workBallCount * 0.02 - shootMoreCount * 0.015 + (userSig ? (userSig.shotQualityMult - 1) * 0.22 : 0),
    -0.08,
    0.09,
  );
  const shotVolumeBias = clamp(1 + shootMoreCount * 0.03 - workBallCount * 0.025, 0.90, 1.12);
  const combinedUserOffMult = clamp(sigShotVol * timeWasteMult * shotVolumeBias * aiLowBlockSuppress, 0.74, 1.18);

  const homeTalkMult = homeIsUser ? talkAtkMult : awayIsUser ? 1 / Math.max(0.75, talkDefMult) : 1.0;
  const awayTalkMult = awayIsUser ? talkAtkMult : homeIsUser ? 1 / Math.max(0.75, talkDefMult) : 1.0;

  // Soft-scaled strength differential so elite clubs still dominate (~2.1–2.5 GF/g, ~1.8–2.2 xG/g) without 4+ goal blowouts every week
  const homeDiff = (homeAtk + homeAdvantage - awayDef) * 0.038;
  const awayDiff = (awayAtk - homeDef - homeAdvantage * 0.35) * 0.038;

  // Subtle Performance Analyst opposition prep edge (symmetric vs AI baseline to keep ~2.74 goals/gm parity)
  const homePrepEdge = (homeIsUser ? userStaffFx.oppPrepDefenseEdge : homeAiBase.oppPrepDefenseEdge) - 0.007;
  const awayPrepEdge = (awayIsUser ? userStaffFx.oppPrepDefenseEdge : awayAiBase.oppPrepDefenseEdge) - 0.007;

  const homeLambda = clamp(
    (1.42 + homeDiff + (homeIsUser ? sigPressAtk + sigCounterAtk : awayIsUser ? errExposure : 0) - awayPrepEdge) *
      (homeIsUser ? combinedUserOffMult : awayIsUser ? sigOppXg : 1.0) *
      homeTalkMult,
    0.42,
    3.05,
  );
  const awayLambda = clamp(
    (1.28 + awayDiff + (awayIsUser ? sigPressAtk + sigCounterAtk : homeIsUser ? errExposure : 0) - homePrepEdge) *
      (awayIsUser ? combinedUserOffMult : homeIsUser ? sigOppXg : 1.0) *
      awayTalkMult,
    0.38,
    2.80,
  );

  const homeClubAll = players.filter((p) => p.clubId === homeClub.id && !p.loanedToClubId);
  const awayClubAll = players.filter((p) => p.clubId === awayClub.id && !p.loanedToClubId);

  const buildEligibleLineup = (club: Club, clubPlayers: Player[], preferredIds?: string[]): Player[] => {
    const isAvail = (p: Player) => !p.injury && (p.suspendedMatches ?? 0) === 0;
    const seniors = clubPlayers.filter((p) => !p.isYouthProspect && isAvail(p));
    const youths = clubPlayers.filter((p) => p.isYouthProspect && isAvail(p)).sort((a, b) => b.overall - a.overall);
    const chosen: Player[] = [];
    const used = new Set<string>();

    if (preferredIds && preferredIds.length > 0) {
      for (const pid of preferredIds) {
        if (chosen.length >= 11) break;
        const found = clubPlayers.find((p) => p.id === pid && isAvail(p));
        if (found && !used.has(found.id)) {
          chosen.push(found);
          used.add(found.id);
        }
      }
    }

    const addFromPool = (pool: Player[]) => {
      if (chosen.length >= 11) return;
      const hasGk = chosen.some((p) => p.position === 'GK');
      if (!hasGk) {
        const gk = pool.filter((p) => !used.has(p.id) && p.position === 'GK').sort((a, b) => b.overall - a.overall)[0];
        if (gk) {
          chosen.push(gk);
          used.add(gk.id);
        }
      }
      const rest = pool.filter((p) => !used.has(p.id)).sort((a, b) => b.overall - a.overall);
      for (const p of rest) {
        if (chosen.length >= 11) break;
        chosen.push(p);
        used.add(p.id);
      }
    };

    if (!preferredIds || preferredIds.length === 0) {
      const strong = selectStrongestXI(seniors, 11);
      for (const p of strong) {
        if (chosen.length >= 11) break;
        if (!used.has(p.id)) {
          chosen.push(p);
          used.add(p.id);
        }
      }
    }
    addFromPool(seniors);
    addFromPool(youths);

    // Emergency academy/trialist cover so a match can never soft-lock with fewer than 11 players
    let emergIdx = 1;
    while (chosen.length < 11) {
      const needGk = !chosen.some((p) => p.position === 'GK');
      const pos: Position = needGk ? 'GK' : (emergIdx % 3 === 0 ? 'CB' : emergIdx % 3 === 1 ? 'CM' : 'ST');
      const baseOvr = Math.max(46, Math.min(72, Math.round(club.strength - 16)));
      chosen.push({
        id: `emergency-${club.id}-${emergIdx}`,
        name: needGk ? `Youth GK #${emergIdx}` : `Emergency Cover #${emergIdx}`,
        clubId: club.id,
        age: 18,
        nationality: club.country ?? 'ENG',
        region: (club.country ?? 'ENG') === 'ENG' ? 'UK & Ireland' : 'Mainland Europe',
        position: pos,
        secondaryPositions: [],
        preferredRole: pos === 'GK' ? 'Shot Stopper' : pos === 'CB' ? 'Central Defender' : pos === 'CM' ? 'Box-to-Box' : 'Poacher',
        overall: baseOvr,
        potential: baseOvr + 6,
        attributes: {
          pace: baseOvr,
          shooting: baseOvr - 4,
          passing: baseOvr - 2,
          dribbling: baseOvr - 3,
          defending: baseOvr - 2,
          physical: baseOvr,
          vision: baseOvr - 4,
          composure: baseOvr - 5,
        },
        traits: [],
        marketValue: 0.2,
        prevMarketValue: 0.2,
        wage: 1,
        contractYears: 1,
        morale: 68,
        fitness: 90,
        sharpness: 70,
        injury: null,
        form: [],
        stats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, ratingSum: 0, ratingCount: 0, minutesPlayed: 0, motm: 0 },
        valueHistory: [],
        scoutProgress: 100,
        shortlisted: false,
        transferListed: false,
        demandScore: 10,
        breakoutMomentum: 0,
        isBreakout: false,
        breakoutSeason: null,
        askingPriceMultiplier: 1,
        isYouthProspect: true,
      });
      emergIdx++;
    }
    return chosen;
  };

  const homeLineup = buildEligibleLineup(homeClub, homeClubAll, homeIsUser ? tactics.slotPlayerIds : undefined);
  const awayLineup = buildEligibleLineup(awayClub, awayClubAll, awayIsUser ? tactics.slotPlayerIds : undefined);

  // Balanced positional sharing (real football: top ST gets ~28–38% of team goals, wingers/mids share the rest)
  const GOAL_POS_WEIGHT: Record<Position, number> = {
    ST: 1.28,
    LW: 1.02,
    RW: 1.02,
    AM: 0.90,
    CM: 0.52,
    DM: 0.22,
    CB: 0.18,
    LB: 0.12,
    RB: 0.12,
    GK: 0.001,
  };
  const ASSIST_POS_WEIGHT: Record<Position, number> = {
    AM: 1.45,
    LW: 1.25,
    RW: 1.25,
    CM: 1.15,
    LB: 0.9,
    RB: 0.9,
    ST: 0.72,
    DM: 0.55,
    CB: 0.18,
    GK: 0.03,
  };

  const roleCtx = userInvolved
    ? extractUserRoleContext(tactics)
    : { roleByPlayerId: {} as Record<string, PlayerRole>, gkRole: undefined, passDelta: 0 };
  const userRoleByPlayerId = roleCtx.roleByPlayerId;
  const userHomeGkRole = homeIsUser ? roleCtx.gkRole : undefined;
  const userAwayGkRole = awayIsUser ? roleCtx.gkRole : undefined;

  const pickAttacker = (pool: Player[]) => {
    const outfield = pool.filter((p) => p.position !== 'GK');
    return weightedPick(outfield.length ? outfield : pool, (p) => {
      const posW = GOAL_POS_WEIGHT[p.position] ?? 0.2;
      const det = getPlayerDetailedAttributeMap(p);
      const shootFactor = Math.pow(Math.max(40, det.finishing * 0.65 + det.offTheBall * 0.35) / 68, 0.80);
      const ovrFactor = Math.pow(Math.max(52, p.overall) / 72, 0.65);
      const traitMult = getTraitGoalMultiplier(p);
      const roleMult = p.clubId === userClubId ? getRoleGoalMult(userRoleByPlayerId[p.id]) : 1.0;
      return posW * shootFactor * ovrFactor * traitMult * roleMult;
    });
  };
  const pickCreator = (pool: Player[], excludeId?: string) => {
    const others = pool.filter((p) => p.id !== excludeId && p.position !== 'GK');
    return weightedPick(others, (p) => {
      const posW = ASSIST_POS_WEIGHT[p.position] ?? 0.3;
      const det = getPlayerDetailedAttributeMap(p);
      const createSkill = det.passing * 0.38 + det.vision * 0.36 + det.crossing * 0.14 + det.flair * 0.12;
      const createFactor = Math.pow(Math.max(40, createSkill) / 68, 0.80);
      const traitMult = getTraitAssistMultiplier(p);
      const roleMult = p.clubId === userClubId ? getRoleAssistMult(userRoleByPlayerId[p.id]) : 1.0;
      return posW * createFactor * traitMult * roleMult;
    });
  };

  let homeGoals = 0;
  let awayGoals = 0;
  let homeShots = 0, awayShots = 0;
  let homeOnTarget = 0, awayOnTarget = 0;
  let homeSaves = 0, awaySaves = 0;
  let homeXg = 0, awayXg = 0;
  let homeCorners = 0, awayCorners = 0;
  let homeFouls = 0, awayFouls = 0;
  let homeYellow = 0, awayYellow = 0;
  let homeRed = 0, awayRed = 0;
  let homeRedMinutes = 0, awayRedMinutes = 0;

  const sentOffIds = new Set<string>();
  const yellowCounts = new Map<string, number>();
  const injuredIds = new Set<string>();

  // Keep immutable references to starting XI (for homeLineupIds/awayLineupIds) AND mutable on-pitch arrays
  // so auto-subs dynamically swap players in for remaining minutes, events, Extra Time, and penalties.
  const homeStarters = [...homeLineup];
  const awayStarters = [...awayLineup];
  const homeOnPitch = [...homeLineup];
  const awayOnPitch = [...awayLineup];
  const homeGk = homeStarters.find((p) => p.position === 'GK');
  const awayGk = awayStarters.find((p) => p.position === 'GK');

  const homeAvgFit = homeStarters.length ? homeStarters.reduce((acc, p) => acc + clamp(p.fitness, 20, 100), 0) / homeStarters.length : 90;
  const awayAvgFit = awayStarters.length ? awayStarters.reduce((acc, p) => acc + clamp(p.fitness, 20, 100), 0) / awayStarters.length : 90;

  // Track user bench & live substitution state when autoSubsEnabled is ON
  const userStarterIds = new Set((homeIsUser ? homeStarters : awayStarters).map((p) => p.id));
  const userClubSeniors = userInvolved
    ? (homeIsUser ? homeClubAll : awayClubAll).filter(
        (p) => !p.isYouthProspect && !p.injury && (p.suspendedMatches ?? 0) === 0 && !userStarterIds.has(p.id),
      )
    : [];
  const preferredBenchOrdered: Player[] = [];
  const seenBench = new Set<string>();
  for (const bid of tactics.benchPlayerIds ?? []) {
    const found = userClubSeniors.find((p) => p.id === bid);
    if (found && !seenBench.has(found.id)) {
      preferredBenchOrdered.push(found);
      seenBench.add(found.id);
    }
  }
  for (const p of [...userClubSeniors].sort((a, b) => b.overall - a.overall)) {
    if (preferredBenchOrdered.length >= 9) break;
    if (!seenBench.has(p.id)) {
      preferredBenchOrdered.push(p);
      seenBench.add(p.id);
    }
  }
  const userBench: Player[] = preferredBenchOrdered.slice(0, 9);
  const userLiveStamina: Record<string, number> = {};
  for (const p of [...(homeIsUser ? homeStarters : awayStarters), ...userBench]) {
    userLiveStamina[p.id] = clamp(p.fitness, 30, 100);
  }
  const userCardsMap: Record<string, 'yellow' | 'red' | null | undefined> = {};
  const userSubOutMin: Record<string, number> = {};
  const userSubInMin: Record<string, number> = {};
  const userAllParticipants = new Map<string, Player>();
  for (const p of homeIsUser ? homeStarters : awayStarters) {
    userAllParticipants.set(p.id, p);
  }
  let userSubsUsed = 0;
  let userLastAutoSubMin = -10;
  const userPressMult = userSig ? clamp(userSig.staminaDrainMult, 0.85, 1.35) : 1.0;

  const events: MatchEvent[] = [];
  const ratingMap: Record<string, number> = {};
  for (const p of [...homeStarters, ...awayStarters]) {
    ratingMap[p.id] = Number((6.4 + rand(-0.22, 0.3)).toFixed(2));
  }

  const tryExecuteUserAutoSub = (min: number, forceInjury = false) => {
    if (!autoSubsEnabled || !userInvolved || userSubsUsed >= 5) return;
    const onPitch = homeIsUser ? homeOnPitch : awayOnPitch;
    const target = getAutoSubTargetForMinute(min, false);
    const hasInjuredOnPitch = onPitch.some((p) => injuredIds.has(p.id) && !sentOffIds.has(p.id));
    if (!forceInjury && !hasInjuredOnPitch) {
      if (userSubsUsed >= target) return;
      if (min - userLastAutoSubMin < 2) return;
    }
    const scoreDiff = homeIsUser ? homeGoals - awayGoals : awayGoals - homeGoals;
    const pick = pickSmartAutoSub({
      starters: onPitch.filter((p) => !sentOffIds.has(p.id)),
      bench: userBench,
      minute: min,
      staminaById: userLiveStamina,
      cardsById: userCardsMap,
      injuredIds,
      ratingsById: ratingMap,
      scoreDiff,
      subsUsed: userSubsUsed,
      maxSubs: 5,
      forceWindowSub: userSubsUsed < target,
    });
    if (!pick) return;
    const outIdx = onPitch.findIndex((p) => p.id === pick.outPlayer.id);
    if (outIdx === -1) return;
    onPitch[outIdx] = pick.inPlayer;
    const bIdx = userBench.findIndex((b) => b.id === pick.inPlayer.id);
    if (bIdx !== -1) userBench.splice(bIdx, 1);
    userSubOutMin[pick.outPlayer.id] = min;
    userSubInMin[pick.inPlayer.id] = min;
    userAllParticipants.set(pick.inPlayer.id, pick.inPlayer);
    userLiveStamina[pick.inPlayer.id] = Math.max(58, Math.min(100, Math.round(pick.inPlayer.fitness)));
    if (ratingMap[pick.inPlayer.id] === undefined) {
      ratingMap[pick.inPlayer.id] = Number((6.45 + rand(-0.18, 0.25)).toFixed(2));
    }
    userSubsUsed++;
    userLastAutoSubMin = min;
    events.push({
      minute: min,
      type: 'sub',
      teamId: userClubId,
      playerId: pick.inPlayer.id,
      playerName: pick.inPlayer.name,
      description: `Auto-Sub (${min}'): ${pick.inPlayer.name} ON for ${pick.outPlayer.name} — ${pick.reason}.`,
      zone: 50,
    });
  };

  const derby = getClubDerby(homeClub.id, awayClub.id);
  const foulRateBase = (userSig ? (0.16 + (userProfile.foulRisk / 100) * 0.16) * userSig.foulMult : 0.24) * (derby?.foulMult ?? 1.0);

  const getUserGoalFlavor = (creatorName?: string, shooterName?: string) => {
    if (userSig?.flavorTag === 'gegenpress' && Math.random() < 0.55) {
      return `GOAL! Relentless Gegenpress turnover! ${shooterName} pounces inside the box to finish clinical work.`;
    }
    if (userSig?.flavorTag === 'tiki-taka' && Math.random() < 0.55) {
      return `GOAL! Intricate ${userSig.name} passing triangles! ${creatorName ? `${creatorName} cuts back for ` : ''}${shooterName} to slot it home.`;
    }
    if (userSig?.flavorTag === 'counter' && Math.random() < 0.58) {
      return `GOAL! Lightning counter-attack! ${creatorName ? `${creatorName} releases ` : ''}${shooterName} into open space to bury it.`;
    }
    if (userSig?.flavorTag === 'direct' && Math.random() < 0.52) {
      return `GOAL! Direct Route One vertical ball catches them sleeping — ${shooterName} finishes ruthlessly!`;
    }
    if (userSig?.flavorTag === 'wing-cross' && Math.random() < 0.55) {
      return `GOAL! Whipped delivery from wide overload finds ${shooterName} arriving on cue!`;
    }
    if (tactics.setPieceFocus !== 'Balanced' && Math.random() < 0.22) {
      return `GOAL! ${tactics.setPieceFocus} corner routine pays off as ${shooterName} powers it home!`;
    }
    return creatorName
      ? `GOAL! ${shooterName} finishes sharply after a clever ball from ${creatorName}.`
      : `GOAL! ${shooterName} buries a ruthless strike into the corner.`;
  };

  // Helper to remove a dismissed player from the active attacking/booking pool and track card time
  const issueRedCard = (isHome: boolean, offender: Player | undefined, min: number, secondYellow: boolean) => {
    if (isHome) homeRed++;
    else awayRed++;
    if (offender) {
      sentOffIds.add(offender.id);
      if (offender.clubId === userClubId) userCardsMap[offender.id] = 'red';
      ratingMap[offender.id] = clamp((ratingMap[offender.id] ?? 6.4) - (secondYellow ? 1.15 : 1.55), 3.6, 10);
    }
    events.push({
      minute: min,
      type: 'red',
      teamId: isHome ? homeClub.id : awayClub.id,
      playerId: offender?.id,
      playerName: offender?.name,
      description: secondYellow
        ? `RED CARD! Second booking for ${offender?.name ?? 'defender'} — sent off!`
        : `RED CARD! ${offender?.name ?? 'Defender'} is sent off for a reckless challenge.`,
      zone: 50,
    });
  };

  // Convert expected goals to realistic per-minute shot rate (avg shot xG ~0.122 → ~8.15 shots per 1.0 xG)
  const SHOTS_PER_XG = 8.15;

  for (let min = 1; min <= 90; min++) {
    // Per-minute stamina drain on user on-pitch players (drives smart fatigue-aware auto-subs)
    if (userInvolved) {
      const userPitch = homeIsUser ? homeOnPitch : awayOnPitch;
      for (const p of userPitch) {
        if (sentOffIds.has(p.id) || injuredIds.has(p.id)) continue;
        const drain = getStaminaDrainPerMinute(p.position, userPressMult, userLateFatigueScale);
        userLiveStamina[p.id] = Math.max(25, (userLiveStamina[p.id] ?? p.fitness) - drain);
      }
      if (autoSubsEnabled) {
        tryExecuteUserAutoSub(min, false);
      }
    }

    const activeHome = homeOnPitch.filter((p) => !sentOffIds.has(p.id) && !injuredIds.has(p.id));
    const activeAway = awayOnPitch.filter((p) => !sentOffIds.has(p.id) && !injuredIds.has(p.id));
    if (homeRed > 0) homeRedMinutes += homeRed;
    if (awayRed > 0) awayRedMinutes += awayRed;

    // Minute intensity + true fatigue curve for both user & AI based on lineup fitness and pressing load
    const pacing = getMinuteIntensityMult(min);
    const drainHeavy = Boolean(
      userInvolved && ((userSig && userSig.staminaDrainMult >= 1.18) || (s.pressing >= 82 && s.tempo >= 78)),
    );
    const homeLateDip = homeIsUser && drainHeavy ? clamp(0.92 + (1 - userLateFatigueScale) * 0.25, 0.89, 0.96) : 1.0;
    const awayLateDip = awayIsUser && drainHeavy ? clamp(0.92 + (1 - userLateFatigueScale) * 0.25, 0.89, 0.96) : 1.0;
    const homeFitFactor = min >= 62
      ? clamp((0.85 + (homeAvgFit / 100) * 0.15) * (homeIsUser ? clamp(1.0 + (1 - userLateFatigueScale) * 0.12, 0.98, 1.03) : 1.0), 0.85, 1.02) * homeLateDip
      : 1.0;
    const awayFitFactor = min >= 62
      ? clamp((0.85 + (awayAvgFit / 100) * 0.15) * (awayIsUser ? clamp(1.0 + (1 - userLateFatigueScale) * 0.12, 0.98, 1.03) : 1.0), 0.85, 1.02) * awayLateDip
      : 1.0;

    // True 10-man / 9-man red card penalties on attack and defensive solidity
    const homeManAtk = Math.pow(0.68, homeRed) * Math.pow(1.22, awayRed);
    const awayManAtk = Math.pow(0.68, awayRed) * Math.pow(1.22, homeRed);

    const homeMinRate = ((homeLambda / 90) * SHOTS_PER_XG) * pacing * homeFitFactor * (awayIsUser && drainHeavy && min >= 66 ? 1.09 : 1.0) * homeManAtk;
    const awayMinRate = ((awayLambda / 90) * SHOTS_PER_XG) * pacing * awayFitFactor * (homeIsUser && drainHeavy && min >= 66 ? 1.09 : 1.0) * awayManAtk;

    // Resolve home and away attack windows independently so high-tempo games can produce true shot volume
    if (Math.random() < homeMinRate) {
      homeShots++;
      const xg = sampleShotXg(homeIsUser ? shotQualityBias : 0);
      homeXg += xg;
      const shooter = pickAttacker(activeHome.length ? activeHome : homeStarters);
      // ~28% of real football goals are unassisted (penalties, rebounds, deflections, solo runs, direct free kicks)
      const creator = Math.random() < 0.72 ? pickCreator(activeHome.length ? activeHome : homeStarters, shooter?.id) : undefined;
      const isSetPieceShot = Math.random() < 0.26;
      const setPieceEdge = isSetPieceShot ? clamp(homeSpAtk - awaySpDef, -0.028, 0.032) : 0;
      const extraBonus = (homeIsUser && userProfile.setPieceThreat > 72 && isSetPieceShot ? 0.016 : 0) + setPieceEdge;
      const goalProb = computeShotGoalProb(xg, shooter, awayGk, extraBonus, userAwayGkRole, awayGkCoachEdge, isSetPieceShot);
      if (Math.random() < goalProb) {
        homeGoals++;
        homeOnTarget++;
        if (shooter) ratingMap[shooter.id] = clamp((ratingMap[shooter.id] ?? 6.4) + 0.92, 4.5, 10);
        if (creator) ratingMap[creator.id] = clamp((ratingMap[creator.id] ?? 6.4) + 0.52, 4.5, 10);
        events.push({
          minute: min,
          type: 'goal',
          teamId: homeClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name ?? `${homeClub.shortName} Forward`,
          assistId: creator?.id,
          assistName: creator?.name,
          description: homeIsUser
            ? getUserGoalFlavor(creator?.name, shooter?.name ?? homeClub.name)
            : creator
              ? `GOAL! ${shooter?.name ?? homeClub.name} finishes sharply after a clever ball from ${creator.name}.`
              : `GOAL! ${shooter?.name ?? homeClub.name} buries a ruthless strike into the corner.`,
          zone: 8,
        });
      } else if (Math.random() < 0.075) {
        events.push({
          minute: min,
          type: 'woodwork',
          teamId: homeClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name,
          description: `${shooter?.name ?? homeClub.name} rattles the crossbar from the edge of the box!`,
          zone: 12,
        });
      } else if (Math.random() < 0.30) {
        homeOnTarget++;
        awaySaves++;
        if (min % 3 === 0 || events.length < 18) {
          events.push({
            minute: min,
            type: 'save',
            teamId: homeClub.id,
            playerId: shooter?.id,
            playerName: shooter?.name,
            description: `${shooter?.name ?? homeClub.name} forces a diving stop from the ${awayClub.shortName} keeper.`,
            zone: 14,
          });
        }
      } else if (Math.random() < 0.48) {
        homeCorners++;
      } else if (
        events.filter((e) => e.type === 'chance').length < 4 &&
        Math.random() < 0.22
      ) {
        events.push({
          minute: min,
          type: 'chance',
          teamId: homeClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name,
          description:
            Math.random() < 0.45
              ? `Dangerous counter-attack! ${shooter?.name ?? homeClub.name} lashes a shot just wide of the post.`
              : `${shooter?.name ?? homeClub.name} curls a fierce effort narrowly over the crossbar!`,
          zone: 15,
        });
      }
    }

    if (Math.random() < awayMinRate) {
      awayShots++;
      const xg = sampleShotXg(awayIsUser ? shotQualityBias : 0);
      awayXg += xg;
      const shooter = pickAttacker(activeAway.length ? activeAway : awayStarters);
      // ~28% of real football goals are unassisted (penalties, rebounds, deflections, solo runs, direct free kicks)
      const creator = Math.random() < 0.72 ? pickCreator(activeAway.length ? activeAway : awayStarters, shooter?.id) : undefined;
      const isSetPieceShot = Math.random() < 0.26;
      const setPieceEdge = isSetPieceShot ? clamp(awaySpAtk - homeSpDef, -0.028, 0.032) : 0;
      const extraBonus = (awayIsUser && userProfile.setPieceThreat > 72 && isSetPieceShot ? 0.016 : 0) + setPieceEdge;
      const goalProb = computeShotGoalProb(xg, shooter, homeGk, extraBonus, userHomeGkRole, homeGkCoachEdge, isSetPieceShot);
      if (Math.random() < goalProb) {
        awayGoals++;
        awayOnTarget++;
        if (shooter) ratingMap[shooter.id] = clamp((ratingMap[shooter.id] ?? 6.4) + 0.92, 4.5, 10);
        if (creator) ratingMap[creator.id] = clamp((ratingMap[creator.id] ?? 6.4) + 0.52, 4.5, 10);
        events.push({
          minute: min,
          type: 'goal',
          teamId: awayClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name ?? `${awayClub.shortName} Forward`,
          assistId: creator?.id,
          assistName: creator?.name,
          description: awayIsUser
            ? getUserGoalFlavor(creator?.name, shooter?.name ?? awayClub.name)
            : creator
              ? `GOAL! ${shooter?.name ?? awayClub.name} strikes on the move, assisted by ${creator.name}.`
              : `GOAL! ${shooter?.name ?? awayClub.name} silences the crowd with a crisp finish.`,
          zone: 92,
        });
      } else if (Math.random() < 0.075) {
        events.push({
          minute: min,
          type: 'woodwork',
          teamId: awayClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name,
          description: `${shooter?.name ?? awayClub.name} clips the outside of the post!`,
          zone: 88,
        });
      } else if (Math.random() < 0.29) {
        awayOnTarget++;
        homeSaves++;
        if (min % 3 === 0 || events.length < 18) {
          events.push({
            minute: min,
            type: 'save',
            teamId: awayClub.id,
            playerId: shooter?.id,
            playerName: shooter?.name,
            description: `Smart low save denies ${shooter?.name ?? awayClub.name} from close range.`,
            zone: 86,
          });
        }
      } else if (Math.random() < 0.48) {
        awayCorners++;
      } else if (
        events.filter((e) => e.type === 'chance').length < 4 &&
        Math.random() < 0.22
      ) {
        events.push({
          minute: min,
          type: 'chance',
          teamId: awayClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name,
          description:
            Math.random() < 0.45
              ? `Dangerous counter-attack! ${shooter?.name ?? awayClub.name} drills a shot inches wide.`
              : `${shooter?.name ?? awayClub.name} strikes from the edge of the box — flashes just past the upright!`,
          zone: 85,
        });
      }
    }

    // Fouls & Cards directly influenced by Tackling instructions, Pressing intensity & position weighting
    if (Math.random() < foulRateBase) {
      const userSideHome = homeIsUser && Math.random() < (userProfile.foulRisk / 100 + 0.1);
      const isHomeFoul = userSideHome || (!homeIsUser && Math.random() < 0.5);
      if (isHomeFoul) {
        homeFouls++;
        const baseAiCard = derby ? 0.146 : 0.114;
        const cardChance = homeIsUser ? (derby ? 0.106 : 0.088) + (userProfile.foulRisk / 100) * 0.092 : baseAiCard;
        if (Math.random() < cardChance && homeYellow < 6) {
          const offender = pickFouler(activeHome, yellowCounts, userRoleByPlayerId);
          homeYellow++;
          if (offender) {
            const prevYel = yellowCounts.get(offender.id) ?? 0;
            yellowCounts.set(offender.id, prevYel + 1);
            ratingMap[offender.id] = clamp((ratingMap[offender.id] ?? 6.4) - 0.3, 4.2, 10);
            if (prevYel >= 1 && homeRed < 2) {
              events.push({
                minute: min,
                type: 'yellow',
                teamId: homeClub.id,
                playerId: offender.id,
                playerName: offender.name,
                description: `${offender.name} receives a second yellow card!`,
                zone: randInt(35, 65),
              });
              issueRedCard(true, offender, min, true);
            } else {
              if (homeIsUser) userCardsMap[offender.id] = 'yellow';
              events.push({
                minute: min,
                type: 'yellow',
                teamId: homeClub.id,
                playerId: offender.id,
                playerName: offender.name,
                description: `${offender.name} is booked for an aggressive challenge.`,
                zone: randInt(35, 65),
              });
            }
          }
        }
      } else {
        awayFouls++;
        const baseAiCard = derby ? 0.150 : 0.118;
        const cardChance = awayIsUser ? (derby ? 0.106 : 0.088) + (userProfile.foulRisk / 100) * 0.092 : baseAiCard;
        if (Math.random() < cardChance && awayYellow < 6) {
          const offender = pickFouler(activeAway, yellowCounts, userRoleByPlayerId);
          awayYellow++;
          if (offender) {
            const prevYel = yellowCounts.get(offender.id) ?? 0;
            yellowCounts.set(offender.id, prevYel + 1);
            ratingMap[offender.id] = clamp((ratingMap[offender.id] ?? 6.4) - 0.3, 4.2, 10);
            if (prevYel >= 1 && awayRed < 2) {
              events.push({
                minute: min,
                type: 'yellow',
                teamId: awayClub.id,
                playerId: offender.id,
                playerName: offender.name,
                description: `${offender.name} receives a second yellow card!`,
                zone: randInt(35, 65),
              });
              issueRedCard(false, offender, min, true);
            } else {
              if (awayIsUser) userCardsMap[offender.id] = 'yellow';
              events.push({
                minute: min,
                type: 'yellow',
                teamId: awayClub.id,
                playerId: offender.id,
                playerName: offender.name,
                description: `${offender.name} picks up a yellow card after a late challenge.`,
                zone: randInt(35, 65),
              });
            }
          }
        }
      }
    }

    // Rare straight red card (calm non-derby ~0.10–0.12 reds/gm total, while derbies keep real edge)
    const straightRedChance = 0.00018 * (derby ? 2.4 : 1.0) * (userSig ? Math.max(0.85, userSig.foulMult) : 1.0);
    if (min >= 8 && Math.random() < straightRedChance && homeRed + awayRed < 3) {
      const isHomeRed = Math.random() < 0.5;
      if ((isHomeRed && homeRed < 2) || (!isHomeRed && awayRed < 2)) {
        const pool = isHomeRed ? activeHome : activeAway;
        const offender = pickFouler(pool.filter((p) => p.position !== 'GK'), undefined, userRoleByPlayerId);
        if (offender) issueRedCard(isHomeRed, offender, min, false);
      }
    }

    // In-match injury risk scales late in matches, with low player fitness & heavy pressing load
    const lateInjMult = min >= 65 ? 1.85 : min >= 45 ? 1.25 : 0.75;
    const drainInjMult = userSig && userSig.staminaDrainMult >= 1.2 ? 1.28 : 1.0;
    const userMedMult = Math.max(0.42, 1 - (medicalLevel - 1) * 0.12) * medicalStaffFactor;
    if ((homeIsUser || awayIsUser) && !events.some((e) => e.type === 'injury')) {
      const userLineupActive = homeIsUser ? activeHome : activeAway;
      const userAvgFit = homeIsUser ? homeAvgFit : awayAvgFit;
      const fatigueInjMult = userAvgFit < 70 ? 2.1 : userAvgFit < 82 ? 1.45 : 1.0;
      if (Math.random() < 0.0018 * lateInjMult * drainInjMult * fatigueInjMult * userMedMult) {
        const victim = weightedPick(userLineupActive, (p) => Math.max(0.4, 1.8 - p.fitness / 65));
        if (victim) {
          injuredIds.add(victim.id);
          events.push({
            minute: min,
            type: 'injury',
            teamId: userClubId,
            playerId: victim.id,
            playerName: victim.name,
            description: `${victim.name} goes down holding their leg and signals to the medical team.`,
            zone: 50,
          });
          if (autoSubsEnabled) {
            tryExecuteUserAutoSub(min, true);
          }
        }
      }
    }
  }

  // Apply cumulative red-card possession shift based on total minutes spent down a man
  const netRedPossShift = Math.round(((awayRedMinutes - homeRedMinutes) / 90) * 10);
  const homePoss = Math.round(clamp(baseHomePoss + netRedPossShift, 20, 80));
  const awayPoss = 100 - homePoss;

  // Fair final ratings reflecting result, clean sheets, GK saves, goals conceded, possession, traits, and red-card floors
  const isBigMatch = Boolean(derby) || (Math.abs(homeClub.reputation - awayClub.reputation) <= 8 && Math.min(homeClub.reputation, awayClub.reputation) >= 80);
  const homeFinalParticipants = homeIsUser ? Array.from(userAllParticipants.values()) : homeStarters;
  const awayFinalParticipants = awayIsUser ? Array.from(userAllParticipants.values()) : awayStarters;
  finalizePlayerRatings({
    lineup: homeFinalParticipants,
    ratingMap,
    goalsFor: homeGoals,
    goalsAgainst: awayGoals,
    teamPoss: homePoss,
    teamSaves: homeSaves,
    sentOffIds,
    isBigMatch,
  });
  finalizePlayerRatings({
    lineup: awayFinalParticipants,
    ratingMap,
    goalsFor: awayGoals,
    goalsAgainst: homeGoals,
    teamPoss: awayPoss,
    teamSaves: awaySaves,
    sentOffIds,
    isBigMatch,
  });

  // Find MOTM (exclude sent-off players)
  let motmId: string | undefined;
  let motmRating = -1;
  for (const [pid, r] of Object.entries(ratingMap)) {
    if (!sentOffIds.has(pid) && r > motmRating) {
      motmRating = r;
      motmId = pid;
    }
  }
  const motmPlayer = players.find((p) => p.id === motmId);

  const occupancy = clamp(0.76 + ((homeClub.reputation - 60) / 100) + (derby?.occupancyBoost ?? 0) + rand(-0.06, 0.1), 0.65, 1.0);
  const safeCap = Number.isFinite(stadiumCapacity) && stadiumCapacity > 0 ? stadiumCapacity : (homeClub.stadiumCapacity || 32000);
  const attendance = Math.round(safeCap * occupancy);
  const gateRevenue = Number(((attendance * 52) / 1_000_000).toFixed(2)); // ~€52 avg ticket + hospitality

  const stats: MatchStats = {
    homePossession: homePoss,
    awayPossession: awayPoss,
    homeShots: Math.max(homeShots, homeOnTarget),
    awayShots: Math.max(awayShots, awayOnTarget),
    homeOnTarget,
    awayOnTarget,
    homeXg: Number(homeXg.toFixed(2)),
    awayXg: Number(awayXg.toFixed(2)),
    homeCorners,
    awayCorners,
    homeFouls,
    awayFouls,
    homeYellow,
    awayYellow,
    homeRed,
    awayRed,
    homePasses: computeMatchPasses(homePoss, homeRed, homeIsUser ? userSig : null, homeIsUser ? roleCtx.passDelta : 0),
    awayPasses: computeMatchPasses(awayPoss, awayRed, awayIsUser ? userSig : null, awayIsUser ? roleCtx.passDelta : 0),
  };

  // Cup Knockout Extra Time (91–120') & realistic composure/finishing vs GK penalty shootout
  let wentToExtraTime = false;
  let etGoalsHome = 0;
  let etGoalsAway = 0;
  let penaltiesHome: number | undefined;
  let penaltiesAway: number | undefined;
  let penaltiesWinnerId: string | undefined;
  let penaltyShootoutDetails: MatchResult['penaltyShootoutDetails'];

  if (
    shouldTriggerCupExtraTime({
      competitionType: fixture.competitionType,
      cupLeg: fixture.cupLeg,
      cupIsLeaguePhase: fixture.cupIsLeaguePhase,
      homeGoals,
      awayGoals,
      cupPriorAggHome: fixture.cupPriorAggHome,
      cupPriorAggAway: fixture.cupPriorAggAway,
    })
  ) {
    const etRes = resolveCupExtraTimeAndPenalties({
      homeClub,
      awayClub,
      homeStarters: homeIsUser ? homeOnPitch : homeStarters,
      awayStarters: awayIsUser ? awayOnPitch : awayStarters,
      homeGoals,
      awayGoals,
      homeLambda,
      awayLambda,
      homeRed,
      awayRed,
      homeYellow,
      awayYellow,
      sentOffIds,
      injuredIds,
      yellowCounts,
      events,
      ratingMap,
      userClubId,
      medicalLevel,
      priorAggHome: fixture.cupLeg === 2 ? (fixture.cupPriorAggHome ?? 0) : undefined,
      priorAggAway: fixture.cupLeg === 2 ? (fixture.cupPriorAggAway ?? 0) : undefined,
      roleByPlayerId: userRoleByPlayerId,
      homeGkRole: userHomeGkRole,
      awayGkRole: userAwayGkRole,
      homeGkPenaltyEdge: homeGkPenEdge,
      awayGkPenaltyEdge: awayGkPenEdge,
      userBench: userInvolved ? userBench : undefined,
      autoSubsEnabled: userInvolved ? autoSubsEnabled : false,
      userSubsUsed,
      userSubOutMin,
      userSubInMin,
      userLiveStamina,
      userCardsMap,
      userPressMult,
      userLateFatigueScale,
      onUserParticipantsUpdate: (currentPitch, subsCount) => {
        userSubsUsed = subsCount;
        for (const p of currentPitch) userAllParticipants.set(p.id, p);
      },
    });
    homeGoals = etRes.homeGoals;
    awayGoals = etRes.awayGoals;
    stats.homeShots = Math.max(stats.homeOnTarget + etRes.homeOnAdd, stats.homeShots + etRes.homeShotsAdd);
    stats.awayShots = Math.max(stats.awayOnTarget + etRes.awayOnAdd, stats.awayShots + etRes.awayShotsAdd);
    stats.homeOnTarget += etRes.homeOnAdd;
    stats.awayOnTarget += etRes.awayOnAdd;
    stats.homeXg = Number((stats.homeXg + etRes.homeXgAdd).toFixed(2));
    stats.awayXg = Number((stats.awayXg + etRes.awayXgAdd).toFixed(2));
    stats.homeCorners += etRes.homeCornersAdd;
    stats.awayCorners += etRes.awayCornersAdd;
    stats.homeFouls += etRes.homeFoulsAdd;
    stats.awayFouls += etRes.awayFoulsAdd;
    stats.homeYellow += etRes.homeYellowAdd;
    stats.awayYellow += etRes.awayYellowAdd;
    stats.homeRed += etRes.homeRedAdd;
    stats.awayRed += etRes.awayRedAdd;
    wentToExtraTime = etRes.wentToExtraTime;
    etGoalsHome = etRes.etGoalsHome;
    etGoalsAway = etRes.etGoalsAway;
    penaltiesHome = etRes.penaltiesHome;
    penaltiesAway = etRes.penaltiesAway;
    penaltiesWinnerId = etRes.penaltiesWinnerId;
    penaltyShootoutDetails = etRes.penaltyShootoutDetails;
    if (wentToExtraTime) {
      finalizePlayerRatings({
        lineup: homeIsUser ? Array.from(userAllParticipants.values()) : homeStarters,
        ratingMap,
        goalsFor: homeGoals,
        goalsAgainst: awayGoals,
        teamPoss: homePoss,
        teamSaves: homeSaves + etRes.homeSavesAdd,
        sentOffIds,
        isBigMatch,
      });
      finalizePlayerRatings({
        lineup: awayIsUser ? Array.from(userAllParticipants.values()) : awayStarters,
        ratingMap,
        goalsFor: awayGoals,
        goalsAgainst: homeGoals,
        teamPoss: awayPoss,
        teamSaves: awaySaves + etRes.awaySavesAdd,
        sentOffIds,
        isBigMatch,
      });
      motmId = undefined;
      motmRating = -1;
      for (const [pid, r] of Object.entries(ratingMap)) {
        if (!sentOffIds.has(pid) && r > motmRating) {
          motmRating = r;
          motmId = pid;
        }
      }
    }
  }

  const finalMotmPlayer = motmId ? players.find((p) => p.id === motmId) : motmPlayer;
  const maxMatchMinutes = wentToExtraTime ? 120 : 90;
  let simLiveLineupIds: string[] | undefined;
  let simLiveMinutesByPlayer: Record<string, number> | undefined;
  let simLiveStaminaByPlayer: Record<string, number> | undefined;

  if (userInvolved && autoSubsEnabled && userSubsUsed > 0) {
    const participantIds = Array.from(userAllParticipants.keys());
    simLiveLineupIds = participantIds;
    simLiveMinutesByPlayer = {};
    simLiveStaminaByPlayer = {};
    for (const pid of participantIds) {
      const enterMin = userSubInMin[pid] ?? 0;
      const exitMin = userSubOutMin[pid] ?? maxMatchMinutes;
      simLiveMinutesByPlayer[pid] = Math.max(1, Math.min(maxMatchMinutes, exitMin - enterMin));
      if (typeof userLiveStamina[pid] === 'number') {
        simLiveStaminaByPlayer[pid] = Math.round(clamp(userLiveStamina[pid], 35, 100));
      }
    }
  }

  return {
    fixtureId: fixture.id,
    week: fixture.week,
    homeClubId: homeClub.id,
    awayClubId: awayClub.id,
    homeGoals,
    awayGoals,
    events: events.sort((a, b) => a.minute - b.minute),
    stats,
    playerRatings: ratingMap,
    motmPlayerId: motmId,
    motmName: finalMotmPlayer?.name,
    attendance,
    gateRevenue,
    competitionType: fixture.competitionType,
    cupId: fixture.cupId,
    cupTieId: fixture.cupTieId,
    cupName: fixture.cupName,
    roundName: fixture.roundName,
    cupLeg: fixture.cupLeg,
    cupIsLeaguePhase: fixture.cupIsLeaguePhase,
    cupIsNeutralVenue: fixture.cupIsNeutralVenue,
    cupVenueName: fixture.cupVenueName,
    cupVenueCity: fixture.cupVenueCity,
    cupPriorAggHome: fixture.cupPriorAggHome,
    cupPriorAggAway: fixture.cupPriorAggAway,
    cupAggregateHome: fixture.cupLeg === 2 ? (fixture.cupPriorAggHome ?? 0) + homeGoals : undefined,
    cupAggregateAway: fixture.cupLeg === 2 ? (fixture.cupPriorAggAway ?? 0) + awayGoals : undefined,
    penaltiesHome,
    penaltiesAway,
    penaltiesWinnerId,
    wentToExtraTime: wentToExtraTime || undefined,
    etGoalsHome: wentToExtraTime ? etGoalsHome : undefined,
    etGoalsAway: wentToExtraTime ? etGoalsAway : undefined,
    penaltyShootoutDetails,
    homeLineupIds: homeStarters.map((p) => p.id),
    awayLineupIds: awayStarters.map((p) => p.id),
    liveLineupIds: simLiveLineupIds,
    liveMinutesByPlayer: simLiveMinutesByPlayer,
    liveStaminaByPlayer: simLiveStaminaByPlayer,
  };
}

/**
 * Authoritative set of player IDs who actually took the pitch for `clubId` in a match.
 * Prevents injured/suspended starters from getting ghost appearances and guarantees every
 * starter, manual/auto substitute, and event participant (goal, assist, card, injury, sub)
 * gets logged with exactly one appearance per match.
 */
function collectMatchParticipants(
  result: MatchResult,
  clubId: string,
  players: Player[],
  fallbackSlotIds: string[] = [],
  includeLiveOverlay = false,
): { playedIds: Set<string>; startersIds: Set<string> } {
  const clubPlayerIds = new Set(players.filter((p) => p.clubId === clubId).map((p) => p.id));
  const simLineup = clubId === result.homeClubId ? result.homeLineupIds : result.awayLineupIds;
  const starterList =
    simLineup && simLineup.length > 0
      ? simLineup.filter((id) => clubPlayerIds.has(id))
      : fallbackSlotIds.filter((id) => id && clubPlayerIds.has(id));
  const startersIds = new Set(starterList);
  const playedIds = new Set<string>(startersIds);

  if (includeLiveOverlay) {
    for (const id of result.liveLineupIds ?? []) {
      if (id && clubPlayerIds.has(id)) playedIds.add(id);
    }
    for (const id of Object.keys(result.liveMinutesByPlayer ?? {})) {
      if (id && clubPlayerIds.has(id)) playedIds.add(id);
    }
  }

  for (const id of Object.keys(result.playerRatings ?? {})) {
    if (id && clubPlayerIds.has(id)) playedIds.add(id);
  }

  for (const ev of result.events ?? []) {
    if (ev.teamId !== clubId) continue;
    if (
      (ev.type === 'goal' ||
        ev.type === 'yellow' ||
        ev.type === 'red' ||
        ev.type === 'injury' ||
        ev.type === 'sub') &&
      ev.playerId &&
      clubPlayerIds.has(ev.playerId)
    ) {
      playedIds.add(ev.playerId);
    }
    if (ev.type === 'goal') {
      if (ev.assistId && clubPlayerIds.has(ev.assistId)) {
        playedIds.add(ev.assistId);
      } else if (ev.assistName) {
        const assister = players.find((p) => p.clubId === clubId && p.name === ev.assistName);
        if (assister) playedIds.add(assister.id);
      }
    }
  }

  return { playedIds, startersIds };
}

/**
 * Re-simulates the second half (minutes 46–90) after a halftime pep talk so
 * comebacks, collapses, and game-management speeches genuinely shift the scoreline.
 */
export function applyHalftimePepTalkToResult(params: {
  currentResult: MatchResult;
  homeClub: Club;
  awayClub: Club;
  players: Player[];
  userClubId: string;
  tactics: TacticsConfig;
  tacticalFamiliarity?: number;
  talk: PepTalkOption;
  activeLineupIds?: string[];
}): MatchResult {
  const {
    currentResult,
    homeClub,
    awayClub,
    players,
    userClubId,
    tactics,
    tacticalFamiliarity = 75,
    talk,
    activeLineupIds,
  } = params;

  const homeIsUser = homeClub.id === userClubId;
  const awayIsUser = awayClub.id === userClubId;

  const firstHalfEvents = currentResult.events.filter((e) => e.minute <= 45);
  let homeGoals = firstHalfEvents.filter((e) => e.type === 'goal' && e.teamId === homeClub.id).length;
  let awayGoals = firstHalfEvents.filter((e) => e.type === 'goal' && e.teamId === awayClub.id).length;

  const firstHalfSavesHome = firstHalfEvents.filter((e) => e.type === 'save' && e.teamId === homeClub.id).length;
  const firstHalfSavesAway = firstHalfEvents.filter((e) => e.type === 'save' && e.teamId === awayClub.id).length;
  const firstHalfYellowHome = firstHalfEvents.filter((e) => e.type === 'yellow' && e.teamId === homeClub.id).length;
  const firstHalfYellowAway = firstHalfEvents.filter((e) => e.type === 'yellow' && e.teamId === awayClub.id).length;
  const firstHalfRedHome = firstHalfEvents.filter((e) => e.type === 'red' && e.teamId === homeClub.id).length;
  const firstHalfRedAway = firstHalfEvents.filter((e) => e.type === 'red' && e.teamId === awayClub.id).length;

  const userProfile = calculateTeamTacticalRatings(
    players.filter((p) => p.clubId === userClubId && !p.isYouthProspect),
    tactics,
    tacticalFamiliarity,
  );
  const homeAtk = homeIsUser ? userProfile.attack : homeClub.strength + rand(-2, 2);
  const homeDef = homeIsUser ? userProfile.defense : homeClub.strength + rand(-2, 2);
  const awayAtk = awayIsUser ? userProfile.attack : awayClub.strength + rand(-2, 2);
  const awayDef = awayIsUser ? userProfile.defense : awayClub.strength + rand(-2, 2);
  const homeAdvantage = currentResult.cupIsNeutralVenue ? 0 : 1.9;

  const userAtkMult = talk.attackMult;
  const userDefMult = Math.max(0.75, talk.defenseMult);

  const homeLambda = clamp(
    (1.41 + (homeAtk + homeAdvantage - awayDef) * 0.043) *
      (homeIsUser ? userAtkMult : awayIsUser ? 1 / userDefMult : 1.0),
    0.45,
    3.6,
  );
  const awayLambda = clamp(
    (1.27 + (awayAtk - homeDef - homeAdvantage * 0.35) * 0.043) *
      (awayIsUser ? userAtkMult : homeIsUser ? 1 / userDefMult : 1.0),
    0.4,
    3.3,
  );

  const sentOffIds = new Set(
    firstHalfEvents.filter((e) => e.type === 'red' && e.playerId).map((e) => e.playerId!),
  );
  const firstHalfInjuredIds = new Set(
    firstHalfEvents.filter((e) => e.type === 'injury' && e.playerId).map((e) => e.playerId!),
  );
  const yellowCounts = new Map<string, number>();
  for (const ev of firstHalfEvents) {
    if (ev.type === 'yellow' && ev.playerId) {
      yellowCounts.set(ev.playerId, (yellowCounts.get(ev.playerId) ?? 0) + 1);
    }
  }
  const userLineupIds = activeLineupIds && activeLineupIds.length > 0 ? activeLineupIds : tactics.slotPlayerIds;
  const homePlayers = players.filter((p) => p.clubId === homeClub.id && !p.isYouthProspect && !p.loanedToClubId);
  const awayPlayers = players.filter((p) => p.clubId === awayClub.id && !p.isYouthProspect && !p.loanedToClubId);
  const homeStarters = homeIsUser
    ? userLineupIds.map((id) => homePlayers.find((p) => p.id === id)).filter((x): x is Player => Boolean(x))
    : selectStrongestXI(homePlayers, 11);
  const awayStarters = awayIsUser
    ? userLineupIds.map((id) => awayPlayers.find((p) => p.id === id)).filter((x): x is Player => Boolean(x))
    : selectStrongestXI(awayPlayers, 11);
  const homeGk = homeStarters.find((p) => p.position === 'GK' && !sentOffIds.has(p.id) && !firstHalfInjuredIds.has(p.id));
  const awayGk = awayStarters.find((p) => p.position === 'GK' && !sentOffIds.has(p.id) && !firstHalfInjuredIds.has(p.id));

  const htRoleCtx = extractUserRoleContext(tactics, activeLineupIds);
  const htHomeGkRole = homeIsUser ? htRoleCtx.gkRole : undefined;
  const htAwayGkRole = awayIsUser ? htRoleCtx.gkRole : undefined;
  const pickOutfield = (pool: Player[]) => {
    const out = pool.filter((p) => p.position !== 'GK');
    const goalWeight = (pos: string) =>
      pos === 'ST' ? 1.28 : pos === 'LW' || pos === 'RW' ? 1.02 : pos === 'AM' ? 0.90 : pos === 'CM' ? 0.52 : pos === 'DM' ? 0.22 : pos === 'CB' ? 0.18 : 0.12;
    return out.length ? weightedPick(out, (p) => goalWeight(p.position) * Math.pow(Math.max(40, p.overall) / 72, 0.65) * getTraitGoalMultiplier(p) * getRoleGoalMult(htRoleCtx.roleByPlayerId[p.id])) : pool[0];
  };
  const pickAssist = (pool: Player[], excl?: string) => {
    if (Math.random() >= 0.72) return undefined;
    const others = pool.filter((p) => p.id !== excl && p.position !== 'GK');
    const astWeight = (pos: string) =>
      pos === 'AM' ? 1.45 : pos === 'LW' || pos === 'RW' ? 1.25 : pos === 'CM' ? 1.15 : pos === 'LB' || pos === 'RB' ? 0.9 : pos === 'ST' ? 0.72 : pos === 'DM' ? 0.55 : 0.18;
    return others.length ? weightedPick(others, (p) => Math.pow(Math.max(40, (p.attributes.passing + p.attributes.vision) / 2) / 72, 0.80) * astWeight(p.position) * getTraitAssistMultiplier(p) * getRoleAssistMult(htRoleCtx.roleByPlayerId[p.id])) : undefined;
  };

  const secondHalfEvents: MatchEvent[] = [];
  let hShots2 = 0, aShots2 = 0, hOn2 = 0, aOn2 = 0, hSaves2Home = 0, hSaves2Away = 0, hXg2 = 0, aXg2 = 0, hCor2 = 0, aCor2 = 0, hFoul2 = 0, aFoul2 = 0, hYel2 = 0, aYel2 = 0;
  let hRed2 = 0, aRed2 = 0;

  // Dramatic surge bonus on fired-up / passionate halftime talks when trailing
  const userTrailing = (homeIsUser && homeGoals < awayGoals) || (awayIsUser && awayGoals < homeGoals);
  const comebackSurge = userTrailing && talk.attackMult >= 1.12 ? 1.12 : 1.0;
  const SHOTS_PER_XG = 8.75;

  for (let min = 46; min <= 90; min++) {
    const activeHome = homeStarters.filter((p) => !sentOffIds.has(p.id) && !firstHalfInjuredIds.has(p.id));
    const activeAway = awayStarters.filter((p) => !sentOffIds.has(p.id) && !firstHalfInjuredIds.has(p.id));
    const curHomeRed = firstHalfRedHome + hRed2;
    const curAwayRed = firstHalfRedAway + aRed2;
    const homeManAtk = Math.pow(0.68, curHomeRed) * Math.pow(1.22, curAwayRed);
    const awayManAtk = Math.pow(0.68, curAwayRed) * Math.pow(1.22, curHomeRed);
    const pacing = getMinuteIntensityMult(min);

    const hRate = (homeLambda / 90) * SHOTS_PER_XG * pacing * (homeIsUser ? comebackSurge : 1.0) * homeManAtk;
    const aRate = (awayLambda / 90) * SHOTS_PER_XG * pacing * (awayIsUser ? comebackSurge : 1.0) * awayManAtk;

    if (Math.random() < hRate) {
      hShots2++;
      const xg = sampleShotXg();
      hXg2 += xg;
      const shooter = pickOutfield(activeHome.length ? activeHome : homeStarters);
      const creator = pickAssist(activeHome.length ? activeHome : homeStarters, shooter?.id);
      const prob = computeShotGoalProb(xg, shooter, awayGk, homeIsUser && talk.attackMult >= 1.12 ? 0.015 : 0, htAwayGkRole);
      if (Math.random() < prob) {
        homeGoals++;
        hOn2++;
        secondHalfEvents.push({
          minute: min,
          type: 'goal',
          teamId: homeClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name ?? homeClub.shortName,
          assistId: creator?.id,
          assistName: creator?.name,
          description: homeIsUser && talk.attackMult >= 1.12
            ? `GOAL! Inspired response after the halftime talk! ${shooter?.name ?? homeClub.name} lashes it home!`
            : creator
              ? `GOAL! ${shooter?.name ?? homeClub.name} converts from ${creator.name}'s sharp pass.`
              : `GOAL! ${shooter?.name ?? homeClub.name} scores a crisp second-half strike!`,
          zone: 8,
        });
      } else if (Math.random() < 0.30) {
        hOn2++;
        hSaves2Away++;
        if (secondHalfEvents.length < 14) {
          secondHalfEvents.push({
            minute: min,
            type: 'save',
            teamId: homeClub.id,
            playerId: shooter?.id,
            playerName: shooter?.name,
            description: `${shooter?.name ?? homeClub.name} forces a big second-half save!`,
            zone: 14,
          });
        }
      } else if (Math.random() < 0.48) hCor2++;
    }

    if (Math.random() < aRate) {
      aShots2++;
      const xg = sampleShotXg();
      aXg2 += xg;
      const shooter = pickOutfield(activeAway.length ? activeAway : awayStarters);
      const creator = pickAssist(activeAway.length ? activeAway : awayStarters, shooter?.id);
      const prob = computeShotGoalProb(xg, shooter, homeGk, awayIsUser && talk.attackMult >= 1.12 ? 0.015 : 0, htHomeGkRole);
      if (Math.random() < prob) {
        awayGoals++;
        aOn2++;
        secondHalfEvents.push({
          minute: min,
          type: 'goal',
          teamId: awayClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name ?? awayClub.shortName,
          assistId: creator?.id,
          assistName: creator?.name,
          description: awayIsUser && talk.attackMult >= 1.12
            ? `GOAL! Fired-up response after the break! ${shooter?.name ?? awayClub.name} buries it!`
            : creator
              ? `GOAL! ${shooter?.name ?? awayClub.name} finishes neatly after ${creator.name}'s cut-back.`
              : `GOAL! ${shooter?.name ?? awayClub.name} strikes in the second half!`,
          zone: 92,
        });
      } else if (Math.random() < 0.29) {
        aOn2++;
        hSaves2Home++;
        if (secondHalfEvents.length < 14) {
          secondHalfEvents.push({
            minute: min,
            type: 'save',
            teamId: awayClub.id,
            playerId: shooter?.id,
            playerName: shooter?.name,
            description: `Big second-half stop denies ${shooter?.name ?? awayClub.name}!`,
            zone: 86,
          });
        }
      } else if (Math.random() < 0.48) aCor2++;
    }

    if (Math.random() < 0.22) {
      const hF = Math.random() < 0.5;
      if (hF) {
        hFoul2++;
        if (Math.random() < 0.12 && firstHalfYellowHome + hYel2 < 6) {
          const off = pickFouler(activeHome, yellowCounts, htRoleCtx.roleByPlayerId);
          hYel2++;
          if (off) {
            const prevYel = yellowCounts.get(off.id) ?? 0;
            yellowCounts.set(off.id, prevYel + 1);
            if (prevYel >= 1 && firstHalfRedHome + hRed2 < 2) {
              hRed2++;
              sentOffIds.add(off.id);
              secondHalfEvents.push({ minute: min, type: 'yellow', teamId: homeClub.id, playerId: off.id, playerName: off.name, description: `${off.name} receives a second yellow card!`, zone: 50 });
              secondHalfEvents.push({ minute: min, type: 'red', teamId: homeClub.id, playerId: off.id, playerName: off.name, description: `RED CARD! Second booking for ${off.name} — sent off!`, zone: 50 });
            } else {
              secondHalfEvents.push({ minute: min, type: 'yellow', teamId: homeClub.id, playerId: off.id, playerName: off.name, description: `${off.name} booked for a fiery second-half tackle.`, zone: 50 });
            }
          }
        }
      } else {
        aFoul2++;
        if (Math.random() < 0.12 && firstHalfYellowAway + aYel2 < 6) {
          const off = pickFouler(activeAway, yellowCounts, htRoleCtx.roleByPlayerId);
          aYel2++;
          if (off) {
            const prevYel = yellowCounts.get(off.id) ?? 0;
            yellowCounts.set(off.id, prevYel + 1);
            if (prevYel >= 1 && firstHalfRedAway + aRed2 < 2) {
              aRed2++;
              sentOffIds.add(off.id);
              secondHalfEvents.push({ minute: min, type: 'yellow', teamId: awayClub.id, playerId: off.id, playerName: off.name, description: `${off.name} receives a second yellow card!`, zone: 50 });
              secondHalfEvents.push({ minute: min, type: 'red', teamId: awayClub.id, playerId: off.id, playerName: off.name, description: `RED CARD! Second booking for ${off.name} — sent off!`, zone: 50 });
            } else {
              secondHalfEvents.push({ minute: min, type: 'yellow', teamId: awayClub.id, playerId: off.id, playerName: off.name, description: `${off.name} booked for a late challenge.`, zone: 50 });
            }
          }
        }
      }
    }
  }

  const allEvents = [...firstHalfEvents, ...secondHalfEvents].sort((a, b) => a.minute - b.minute);

  // Recompute ratings cleanly using the shared fair rating engine
  const ratingMap: Record<string, number> = { ...currentResult.playerRatings };
  for (const p of [...homeStarters, ...awayStarters]) {
    ratingMap[p.id] = 6.4 + rand(-0.2, 0.3);
  }
  for (const ev of allEvents) {
    if (ev.type === 'goal' && ev.playerId) {
      ratingMap[ev.playerId] = clamp((ratingMap[ev.playerId] ?? 6.4) + 0.92, 4.5, 10);
    }
    if (ev.type === 'goal' && (ev.assistId || ev.assistName)) {
      const assisterId =
        ev.assistId ??
        [...homeStarters, ...awayStarters].find((p) => p.name === ev.assistName && p.clubId === ev.teamId)?.id;
      if (assisterId) {
        ratingMap[assisterId] = clamp((ratingMap[assisterId] ?? 6.4) + 0.52, 4.5, 10);
      }
    }
    if (ev.type === 'yellow' && ev.playerId) {
      ratingMap[ev.playerId] = clamp((ratingMap[ev.playerId] ?? 6.4) - 0.3, 4.2, 10);
    }
    if (ev.type === 'red' && ev.playerId) {
      ratingMap[ev.playerId] = clamp((ratingMap[ev.playerId] ?? 6.4) - 1.35, 3.6, 10);
    }
  }
  const htDerby = getClubDerby(homeClub.id, awayClub.id);
  const htIsBigMatch = Boolean(htDerby) || (Math.abs(homeClub.reputation - awayClub.reputation) <= 8 && Math.min(homeClub.reputation, awayClub.reputation) >= 80);
  const homePoss = clamp(currentResult.stats.homePossession + Math.round(((aRed2 - hRed2) * 5)), 20, 80);
  const awayPoss = 100 - homePoss;
  finalizePlayerRatings({
    lineup: homeStarters,
    ratingMap,
    goalsFor: homeGoals,
    goalsAgainst: awayGoals,
    teamPoss: homePoss,
    teamSaves: firstHalfSavesAway + hSaves2Home,
    sentOffIds,
    isBigMatch: htIsBigMatch,
  });
  finalizePlayerRatings({
    lineup: awayStarters,
    ratingMap,
    goalsFor: awayGoals,
    goalsAgainst: homeGoals,
    teamPoss: awayPoss,
    teamSaves: firstHalfSavesHome + hSaves2Away,
    sentOffIds,
    isBigMatch: htIsBigMatch,
  });

  let motmId: string | undefined;
  let motmRating = -1;
  for (const [pid, r] of Object.entries(ratingMap)) {
    if (!sentOffIds.has(pid) && r > motmRating) {
      motmRating = r;
      motmId = pid;
    }
  }
  const motmPlayer = players.find((p) => p.id === motmId);

  const halfHShots = Math.round(currentResult.stats.homeShots * 0.48);
  const halfAShots = Math.round(currentResult.stats.awayShots * 0.48);
  const firstHalfGoalsHome = firstHalfEvents.filter((e) => e.type === 'goal' && e.teamId === homeClub.id).length;
  const firstHalfGoalsAway = firstHalfEvents.filter((e) => e.type === 'goal' && e.teamId === awayClub.id).length;

  // Recompute cup knockout Extra Time (91–120') & shootout cleanly whenever a cup tie finishes level after 90'.
  const injuredIds = new Set(
    allEvents.filter((e) => e.type === 'injury' && e.playerId).map((e) => e.playerId!),
  );
  let wentToExtraTime = false;
  let etGoalsHome = 0;
  let etGoalsAway = 0;
  let penaltiesHome: number | undefined;
  let penaltiesAway: number | undefined;
  let penaltiesWinnerId: string | undefined;
  let penaltyShootoutDetails: MatchResult['penaltyShootoutDetails'];

  if (
    shouldTriggerCupExtraTime({
      competitionType: currentResult.competitionType,
      cupLeg: currentResult.cupLeg,
      cupIsLeaguePhase: currentResult.cupIsLeaguePhase,
      homeGoals,
      awayGoals,
      cupPriorAggHome: currentResult.cupPriorAggHome,
      cupPriorAggAway: currentResult.cupPriorAggAway,
    })
  ) {
    const etRes = resolveCupExtraTimeAndPenalties({
      homeClub,
      awayClub,
      homeStarters,
      awayStarters,
      homeGoals,
      awayGoals,
      homeLambda,
      awayLambda,
      homeRed: firstHalfRedHome + hRed2,
      awayRed: firstHalfRedAway + aRed2,
      homeYellow: firstHalfYellowHome + hYel2,
      awayYellow: firstHalfYellowAway + aYel2,
      sentOffIds,
      injuredIds,
      yellowCounts,
      events: allEvents,
      ratingMap,
      userClubId,
      medicalLevel: 2,
      priorAggHome: currentResult.cupLeg === 2 ? (currentResult.cupPriorAggHome ?? 0) : undefined,
      priorAggAway: currentResult.cupLeg === 2 ? (currentResult.cupPriorAggAway ?? 0) : undefined,
      roleByPlayerId: htRoleCtx.roleByPlayerId,
      homeGkRole: htHomeGkRole,
      awayGkRole: htAwayGkRole,
    });
    homeGoals = etRes.homeGoals;
    awayGoals = etRes.awayGoals;
    wentToExtraTime = etRes.wentToExtraTime;
    etGoalsHome = etRes.etGoalsHome;
    etGoalsAway = etRes.etGoalsAway;
    penaltiesHome = etRes.penaltiesHome;
    penaltiesAway = etRes.penaltiesAway;
    penaltiesWinnerId = etRes.penaltiesWinnerId;
    penaltyShootoutDetails = etRes.penaltyShootoutDetails;
    hShots2 += etRes.homeShotsAdd;
    aShots2 += etRes.awayShotsAdd;
    hOn2 += etRes.homeOnAdd;
    aOn2 += etRes.awayOnAdd;
    hXg2 += etRes.homeXgAdd;
    aXg2 += etRes.awayXgAdd;
    hCor2 += etRes.homeCornersAdd;
    aCor2 += etRes.awayCornersAdd;
    hFoul2 += etRes.homeFoulsAdd;
    aFoul2 += etRes.awayFoulsAdd;
    hYel2 += etRes.homeYellowAdd;
    aYel2 += etRes.awayYellowAdd;
    hRed2 += etRes.homeRedAdd;
    aRed2 += etRes.awayRedAdd;
    if (wentToExtraTime) {
      finalizePlayerRatings({
        lineup: homeStarters,
        ratingMap,
        goalsFor: homeGoals,
        goalsAgainst: awayGoals,
        teamPoss: homePoss,
        teamSaves: firstHalfSavesAway + hSaves2Home + etRes.homeSavesAdd,
        sentOffIds,
        isBigMatch: htIsBigMatch,
      });
      finalizePlayerRatings({
        lineup: awayStarters,
        ratingMap,
        goalsFor: awayGoals,
        goalsAgainst: homeGoals,
        teamPoss: awayPoss,
        teamSaves: firstHalfSavesHome + hSaves2Away + etRes.awaySavesAdd,
        sentOffIds,
        isBigMatch: htIsBigMatch,
      });
      motmId = undefined;
      motmRating = -1;
      for (const [pid, r] of Object.entries(ratingMap)) {
        if (!sentOffIds.has(pid) && r > motmRating) {
          motmRating = r;
          motmId = pid;
        }
      }
    }
  }

  const finalMotmPlayer = motmId ? players.find((p) => p.id === motmId) : motmPlayer;
  const hOnTotFinal = firstHalfGoalsHome + firstHalfSavesHome + hOn2;
  const aOnTotFinal = firstHalfGoalsAway + firstHalfSavesAway + aOn2;

  return {
    ...currentResult,
    homeGoals,
    awayGoals,
    events: allEvents.sort((a, b) => a.minute - b.minute),
    playerRatings: ratingMap,
    motmPlayerId: motmId,
    motmName: finalMotmPlayer?.name,
    cupAggregateHome: currentResult.cupLeg === 2 ? (currentResult.cupPriorAggHome ?? 0) + homeGoals : undefined,
    cupAggregateAway: currentResult.cupLeg === 2 ? (currentResult.cupPriorAggAway ?? 0) + awayGoals : undefined,
    penaltiesHome,
    penaltiesAway,
    penaltiesWinnerId,
    wentToExtraTime: wentToExtraTime || undefined,
    etGoalsHome: wentToExtraTime ? etGoalsHome : undefined,
    etGoalsAway: wentToExtraTime ? etGoalsAway : undefined,
    penaltyShootoutDetails,
    stats: {
      ...currentResult.stats,
      homePossession: homePoss,
      awayPossession: awayPoss,
      homeShots: Math.max(hOnTotFinal, halfHShots + hShots2),
      awayShots: Math.max(aOnTotFinal, halfAShots + aShots2),
      homeOnTarget: hOnTotFinal,
      awayOnTarget: aOnTotFinal,
      homeXg: Number((currentResult.stats.homeXg * 0.48 + hXg2).toFixed(2)),
      awayXg: Number((currentResult.stats.awayXg * 0.48 + aXg2).toFixed(2)),
      homeCorners: Math.round(currentResult.stats.homeCorners * 0.48) + hCor2,
      awayCorners: Math.round(currentResult.stats.awayCorners * 0.48) + aCor2,
      homeFouls: Math.round(currentResult.stats.homeFouls * 0.48) + hFoul2,
      awayFouls: Math.round(currentResult.stats.awayFouls * 0.48) + aFoul2,
      homeYellow: firstHalfYellowHome + hYel2,
      awayYellow: firstHalfYellowAway + aYel2,
      homeRed: firstHalfRedHome + hRed2,
      awayRed: firstHalfRedAway + aRed2,
      homePasses: computeMatchPasses(homePoss, firstHalfRedHome + hRed2, null, homeIsUser ? htRoleCtx.passDelta : 0),
      awayPasses: computeMatchPasses(awayPoss, firstHalfRedAway + aRed2, null, awayIsUser ? htRoleCtx.passDelta : 0),
    },
  };
}

/**
 * Genuinely applies a live Touchline Shout by re-simulating the remaining minutes (currentMinute+1..90)
 * with the shout's real tactical modifiers while preserving all events up to currentMinute, live subs,
 * sent-off exclusions, assistId attribution, trait ratings, and knockout penalty shootout consistency.
 */
export function applyTouchlineShoutToResult(params: {
  currentResult: MatchResult;
  currentMinute: number;
  homeClub: Club;
  awayClub: Club;
  players: Player[];
  userClubId: string;
  tactics: TacticsConfig;
  tacticalFamiliarity?: number;
  activeLineupIds?: string[];
  shout: {
    id: string;
    label: string;
    attackMult: number;
    defenseMult: number;
    foulMult: number;
    possShift: number;
  };
}): MatchResult {
  const {
    currentResult,
    currentMinute,
    homeClub,
    awayClub,
    players,
    userClubId,
    tactics,
    tacticalFamiliarity = 75,
    activeLineupIds,
    shout,
  } = params;

  const maxCutoff = currentResult.competitionType === 'cup' && currentResult.wentToExtraTime ? 119 : 89;
  const cutoff = clamp(Math.floor(currentMinute), 1, maxCutoff);
  const endMinute = cutoff >= 90 ? 120 : 90;
  const homeIsUser = homeClub.id === userClubId;
  const awayIsUser = awayClub.id === userClubId;

  const lockedEvents = currentResult.events.filter((e) => e.minute <= cutoff && !e.description.startsWith('PENALTY SHOOTOUT!'));
  let homeGoals = lockedEvents.filter((e) => e.type === 'goal' && e.teamId === homeClub.id).length;
  let awayGoals = lockedEvents.filter((e) => e.type === 'goal' && e.teamId === awayClub.id).length;

  const lockedSavesHome = lockedEvents.filter((e) => e.type === 'save' && e.teamId === homeClub.id).length;
  const lockedSavesAway = lockedEvents.filter((e) => e.type === 'save' && e.teamId === awayClub.id).length;
  const lockedYellowHome = lockedEvents.filter((e) => e.type === 'yellow' && e.teamId === homeClub.id).length;
  const lockedYellowAway = lockedEvents.filter((e) => e.type === 'yellow' && e.teamId === awayClub.id).length;
  const lockedRedHome = lockedEvents.filter((e) => e.type === 'red' && e.teamId === homeClub.id).length;
  const lockedRedAway = lockedEvents.filter((e) => e.type === 'red' && e.teamId === awayClub.id).length;
  const sentOffIds = new Set(lockedEvents.filter((e) => e.type === 'red' && e.playerId).map((e) => e.playerId!));
  const lockedInjuredIds = new Set(lockedEvents.filter((e) => e.type === 'injury' && e.playerId).map((e) => e.playerId!));

  const userProfile = calculateTeamTacticalRatings(
    players.filter((p) => p.clubId === userClubId && !p.isYouthProspect && !p.loanedToClubId),
    tactics,
    tacticalFamiliarity,
  );
  const homeAtk = homeIsUser ? userProfile.attack : homeClub.strength + rand(-2, 2);
  const homeDef = homeIsUser ? userProfile.defense : homeClub.strength + rand(-2, 2);
  const awayAtk = awayIsUser ? userProfile.attack : awayClub.strength + rand(-2, 2);
  const awayDef = awayIsUser ? userProfile.defense : awayClub.strength + rand(-2, 2);
  const homeAdvantage = currentResult.cupIsNeutralVenue ? 0 : 1.9;

  const atkMult = shout.attackMult;
  const defMult = Math.max(0.78, shout.defenseMult);
  const homeLambda = clamp(
    (1.41 + (homeAtk + homeAdvantage - awayDef) * 0.043) *
      (homeIsUser ? atkMult : awayIsUser ? 1 / defMult : 1.0),
    0.45,
    3.6,
  );
  const awayLambda = clamp(
    (1.27 + (awayAtk - homeDef - homeAdvantage * 0.35) * 0.043) *
      (awayIsUser ? atkMult : homeIsUser ? 1 / defMult : 1.0),
    0.4,
    3.3,
  );

  const yellowCounts = new Map<string, number>();
  for (const ev of lockedEvents) {
    if (ev.type === 'yellow' && ev.playerId) {
      yellowCounts.set(ev.playerId, (yellowCounts.get(ev.playerId) ?? 0) + 1);
    }
  }
  const userLineupIds = activeLineupIds && activeLineupIds.length > 0 ? activeLineupIds : tactics.slotPlayerIds;
  const homePlayers = players.filter((p) => p.clubId === homeClub.id && !p.isYouthProspect && !p.loanedToClubId);
  const awayPlayers = players.filter((p) => p.clubId === awayClub.id && !p.isYouthProspect && !p.loanedToClubId);
  const homeStarters = homeIsUser
    ? userLineupIds.map((id) => homePlayers.find((p) => p.id === id)).filter((x): x is Player => Boolean(x))
    : selectStrongestXI(homePlayers, 11);
  const awayStarters = awayIsUser
    ? userLineupIds.map((id) => awayPlayers.find((p) => p.id === id)).filter((x): x is Player => Boolean(x))
    : selectStrongestXI(awayPlayers, 11);
  const homeGk = homeStarters.find((p) => p.position === 'GK' && !sentOffIds.has(p.id) && !lockedInjuredIds.has(p.id));
  const awayGk = awayStarters.find((p) => p.position === 'GK' && !sentOffIds.has(p.id) && !lockedInjuredIds.has(p.id));

  const shRoleCtx = extractUserRoleContext(tactics, activeLineupIds);
  const shHomeGkRole = homeIsUser ? shRoleCtx.gkRole : undefined;
  const shAwayGkRole = awayIsUser ? shRoleCtx.gkRole : undefined;

  const pickOutfield = (pool: Player[]) => {
    const out = pool.filter((p) => p.position !== 'GK');
    const goalWeight = (pos: string) =>
      pos === 'ST' ? 1.28 : pos === 'LW' || pos === 'RW' ? 1.02 : pos === 'AM' ? 0.90 : pos === 'CM' ? 0.52 : pos === 'DM' ? 0.22 : pos === 'CB' ? 0.18 : 0.12;
    return out.length ? weightedPick(out, (p) => goalWeight(p.position) * Math.pow(Math.max(40, p.overall) / 72, 0.65) * getTraitGoalMultiplier(p) * getRoleGoalMult(shRoleCtx.roleByPlayerId[p.id])) : pool[0];
  };
  const pickAssist = (pool: Player[], excl?: string) => {
    if (Math.random() >= 0.72) return undefined;
    const others = pool.filter((p) => p.id !== excl && p.position !== 'GK');
    const astWeight = (pos: string) =>
      pos === 'AM' ? 1.45 : pos === 'LW' || pos === 'RW' ? 1.25 : pos === 'CM' ? 1.15 : pos === 'LB' || pos === 'RB' ? 0.9 : pos === 'ST' ? 0.72 : pos === 'DM' ? 0.55 : 0.18;
    return others.length ? weightedPick(others, (p) => Math.pow(Math.max(40, (p.attributes.passing + p.attributes.vision) / 2) / 72, 0.80) * astWeight(p.position) * getTraitAssistMultiplier(p) * getRoleAssistMult(shRoleCtx.roleByPlayerId[p.id])) : undefined;
  };

  const derby = getClubDerby(homeClub.id, awayClub.id);
  const remEvents: MatchEvent[] = [];
  let hShotsR = 0, aShotsR = 0, hOnR = 0, aOnR = 0, hSavesRHome = 0, hSavesRAway = 0, hXgR = 0, aXgR = 0, hCorR = 0, aCorR = 0, hFoulR = 0, aFoulR = 0, hYelR = 0, aYelR = 0;
  let hRedR = 0, aRedR = 0;
  const SHOTS_PER_XG = cutoff >= 90 ? 8.75 * 0.78 : 8.75;

  for (let min = cutoff + 1; min <= endMinute; min++) {
    const activeHome = homeStarters.filter((p) => !sentOffIds.has(p.id) && !lockedInjuredIds.has(p.id));
    const activeAway = awayStarters.filter((p) => !sentOffIds.has(p.id) && !lockedInjuredIds.has(p.id));
    const curHomeRed = lockedRedHome + hRedR;
    const curAwayRed = lockedRedAway + aRedR;
    const homeManAtk = Math.pow(0.68, curHomeRed) * Math.pow(1.22, curAwayRed);
    const awayManAtk = Math.pow(0.68, curAwayRed) * Math.pow(1.22, curHomeRed);
    const pacing = getMinuteIntensityMult(min);
    // Peak tactical shout surge for the first 12 minutes after shouting, settling gently afterward
    const surgeActive = min <= cutoff + 12;
    const hRate = (homeLambda / 90) * SHOTS_PER_XG * pacing * (homeIsUser && surgeActive ? 1.06 : 1.0) * homeManAtk;
    const aRate = (awayLambda / 90) * SHOTS_PER_XG * pacing * (awayIsUser && surgeActive ? 1.06 : 1.0) * awayManAtk;

    if (Math.random() < hRate) {
      hShotsR++;
      const xg = sampleShotXg();
      hXgR += xg;
      const shooter = pickOutfield(activeHome.length ? activeHome : homeStarters);
      const creator = pickAssist(activeHome.length ? activeHome : homeStarters, shooter?.id);
      const prob = computeShotGoalProb(xg, shooter, awayGk, homeIsUser && surgeActive && atkMult >= 1.1 ? 0.014 : 0, shAwayGkRole);
      if (Math.random() < prob) {
        homeGoals++;
        hOnR++;
        remEvents.push({
          minute: min,
          type: 'goal',
          teamId: homeClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name ?? homeClub.shortName,
          assistId: creator?.id,
          assistName: creator?.name,
          description: homeIsUser && surgeActive
            ? `GOAL! Paying off after "${shout.label}"! ${shooter?.name ?? homeClub.name} finishes clinically!`
            : creator
              ? `GOAL! ${shooter?.name ?? homeClub.name} converts from ${creator.name}'s pass.`
              : `GOAL! ${shooter?.name ?? homeClub.name} slots it home!`,
          zone: 8,
        });
      } else if (Math.random() < 0.30) {
        hOnR++;
        hSavesRAway++;
        if (remEvents.length < 14) {
          remEvents.push({
            minute: min,
            type: 'save',
            teamId: homeClub.id,
            playerId: shooter?.id,
            playerName: shooter?.name,
            description: `${shooter?.name ?? homeClub.name} forces a sharp save!`,
            zone: 14,
          });
        }
      } else if (Math.random() < 0.48) hCorR++;
    }

    if (Math.random() < aRate) {
      aShotsR++;
      const xg = sampleShotXg();
      aXgR += xg;
      const shooter = pickOutfield(activeAway.length ? activeAway : awayStarters);
      const creator = pickAssist(activeAway.length ? activeAway : awayStarters, shooter?.id);
      const prob = computeShotGoalProb(xg, shooter, homeGk, awayIsUser && surgeActive && atkMult >= 1.1 ? 0.014 : 0, shHomeGkRole);
      if (Math.random() < prob) {
        awayGoals++;
        aOnR++;
        remEvents.push({
          minute: min,
          type: 'goal',
          teamId: awayClub.id,
          playerId: shooter?.id,
          playerName: shooter?.name ?? awayClub.shortName,
          assistId: creator?.id,
          assistName: creator?.name,
          description: awayIsUser && surgeActive
            ? `GOAL! Instant spark from "${shout.label}"! ${shooter?.name ?? awayClub.name} buries it!`
            : creator
              ? `GOAL! ${shooter?.name ?? awayClub.name} finishes neatly after ${creator.name}'s assist.`
              : `GOAL! ${shooter?.name ?? awayClub.name} strikes decisively!`,
          zone: 92,
        });
      } else if (Math.random() < 0.29) {
        aOnR++;
        hSavesRHome++;
        if (remEvents.length < 14) {
          remEvents.push({
            minute: min,
            type: 'save',
            teamId: awayClub.id,
            playerId: shooter?.id,
            playerName: shooter?.name,
            description: `Keeper denies ${shooter?.name ?? awayClub.name} with a diving stop!`,
            zone: 86,
          });
        }
      } else if (Math.random() < 0.48) aCorR++;
    }

    const foulRate = 0.22 * (derby?.foulMult ?? 1.0) * (surgeActive ? shout.foulMult : 1.0);
    if (Math.random() < foulRate) {
      const hF = Math.random() < (homeIsUser ? 0.5 * shout.foulMult : awayIsUser ? 0.5 / Math.max(0.8, shout.foulMult) : 0.5);
      if (hF) {
        hFoulR++;
        if (Math.random() < 0.12 && lockedYellowHome + hYelR < 6) {
          const off = pickFouler(activeHome, yellowCounts, shRoleCtx.roleByPlayerId);
          hYelR++;
          if (off) {
            const prevYel = yellowCounts.get(off.id) ?? 0;
            yellowCounts.set(off.id, prevYel + 1);
            if (prevYel >= 1 && lockedRedHome + hRedR < 2) {
              hRedR++;
              sentOffIds.add(off.id);
              remEvents.push({ minute: min, type: 'yellow', teamId: homeClub.id, playerId: off.id, playerName: off.name, description: `${off.name} receives a second yellow card!`, zone: 50 });
              remEvents.push({ minute: min, type: 'red', teamId: homeClub.id, playerId: off.id, playerName: off.name, description: `RED CARD! Second booking for ${off.name} — sent off!`, zone: 50 });
            } else {
              remEvents.push({ minute: min, type: 'yellow', teamId: homeClub.id, playerId: off.id, playerName: off.name, description: `${off.name} picks up a yellow card in the heat of play.`, zone: 50 });
            }
          }
        }
      } else {
        aFoulR++;
        if (Math.random() < 0.12 && lockedYellowAway + aYelR < 6) {
          const off = pickFouler(activeAway, yellowCounts, shRoleCtx.roleByPlayerId);
          aYelR++;
          if (off) {
            const prevYel = yellowCounts.get(off.id) ?? 0;
            yellowCounts.set(off.id, prevYel + 1);
            if (prevYel >= 1 && lockedRedAway + aRedR < 2) {
              aRedR++;
              sentOffIds.add(off.id);
              remEvents.push({ minute: min, type: 'yellow', teamId: awayClub.id, playerId: off.id, playerName: off.name, description: `${off.name} receives a second yellow card!`, zone: 50 });
              remEvents.push({ minute: min, type: 'red', teamId: awayClub.id, playerId: off.id, playerName: off.name, description: `RED CARD! Second booking for ${off.name} — sent off!`, zone: 50 });
            } else {
              remEvents.push({ minute: min, type: 'yellow', teamId: awayClub.id, playerId: off.id, playerName: off.name, description: `${off.name} booked for a late challenge.`, zone: 50 });
            }
          }
        }
      }
    }
  }

  const allEvents = [...lockedEvents, ...remEvents].sort((a, b) => a.minute - b.minute);

  // Recompute ratings cleanly preserving goals, assists, cards, saves, clean sheets, and big-match/derby traits
  const ratingMap: Record<string, number> = { ...currentResult.playerRatings };
  for (const p of [...homeStarters, ...awayStarters]) {
    ratingMap[p.id] = 6.4 + rand(-0.2, 0.3);
  }
  for (const ev of allEvents) {
    if (ev.type === 'goal' && ev.playerId) {
      ratingMap[ev.playerId] = clamp((ratingMap[ev.playerId] ?? 6.4) + 0.92, 4.5, 10);
    }
    if (ev.type === 'goal' && (ev.assistId || ev.assistName)) {
      const assisterId =
        ev.assistId ??
        [...homeStarters, ...awayStarters].find((p) => p.name === ev.assistName && p.clubId === ev.teamId)?.id;
      if (assisterId) {
        ratingMap[assisterId] = clamp((ratingMap[assisterId] ?? 6.4) + 0.52, 4.5, 10);
      }
    }
    if (ev.type === 'yellow' && ev.playerId) {
      ratingMap[ev.playerId] = clamp((ratingMap[ev.playerId] ?? 6.4) - 0.3, 4.2, 10);
    }
    if (ev.type === 'red' && ev.playerId) {
      ratingMap[ev.playerId] = clamp((ratingMap[ev.playerId] ?? 6.4) - 1.35, 3.6, 10);
    }
  }
  const elapsedFrac = clamp(cutoff / endMinute, 0.05, 0.98);
  const possDelta = Math.round((homeIsUser ? shout.possShift : awayIsUser ? -shout.possShift : 0) * (1 - elapsedFrac));
  const homePoss = clamp(currentResult.stats.homePossession + possDelta + Math.round((aRedR - hRedR) * 5), 20, 80);
  const awayPoss = 100 - homePoss;

  const isBigMatch = Boolean(derby) || (Math.abs(homeClub.reputation - awayClub.reputation) <= 8 && Math.min(homeClub.reputation, awayClub.reputation) >= 80);
  finalizePlayerRatings({
    lineup: homeStarters,
    ratingMap,
    goalsFor: homeGoals,
    goalsAgainst: awayGoals,
    teamPoss: homePoss,
    teamSaves: lockedSavesAway + hSavesRHome,
    sentOffIds,
    isBigMatch,
  });
  finalizePlayerRatings({
    lineup: awayStarters,
    ratingMap,
    goalsFor: awayGoals,
    goalsAgainst: homeGoals,
    teamPoss: awayPoss,
    teamSaves: lockedSavesHome + hSavesRAway,
    sentOffIds,
    isBigMatch,
  });

  let motmId: string | undefined;
  let motmRating = -1;
  for (const [pid, r] of Object.entries(ratingMap)) {
    if (!sentOffIds.has(pid) && r > motmRating) {
      motmRating = r;
      motmId = pid;
    }
  }
  const motmPlayer = players.find((p) => p.id === motmId);

  const hOnTot = lockedEvents.filter((e) => e.type === 'goal' && e.teamId === homeClub.id).length + lockedSavesHome + hOnR;
  const aOnTot = lockedEvents.filter((e) => e.type === 'goal' && e.teamId === awayClub.id).length + lockedSavesAway + aOnR;

  const injuredIds = new Set(
    allEvents.filter((e) => e.type === 'injury' && e.playerId).map((e) => e.playerId!),
  );
  let wentToExtraTime = Boolean(currentResult.wentToExtraTime && cutoff >= 90);
  let etGoalsHome = cutoff >= 90 ? allEvents.filter((e) => e.type === 'goal' && e.teamId === homeClub.id && e.minute > 90).length : 0;
  let etGoalsAway = cutoff >= 90 ? allEvents.filter((e) => e.type === 'goal' && e.teamId === awayClub.id && e.minute > 90).length : 0;
  let penaltiesHome: number | undefined;
  let penaltiesAway: number | undefined;
  let penaltiesWinnerId: string | undefined;
  let penaltyShootoutDetails: MatchResult['penaltyShootoutDetails'];

  if (
    shouldTriggerCupExtraTime({
      competitionType: currentResult.competitionType,
      cupLeg: currentResult.cupLeg,
      cupIsLeaguePhase: currentResult.cupIsLeaguePhase,
      homeGoals,
      awayGoals,
      cupPriorAggHome: currentResult.cupPriorAggHome,
      cupPriorAggAway: currentResult.cupPriorAggAway,
    })
  ) {
    const etRes = resolveCupExtraTimeAndPenalties({
      homeClub,
      awayClub,
      homeStarters,
      awayStarters,
      homeGoals,
      awayGoals,
      homeLambda,
      awayLambda,
      homeRed: lockedRedHome + hRedR,
      awayRed: lockedRedAway + aRedR,
      homeYellow: lockedYellowHome + hYelR,
      awayYellow: lockedYellowAway + aYelR,
      sentOffIds,
      injuredIds,
      yellowCounts,
      events: allEvents,
      ratingMap,
      userClubId,
      medicalLevel: 2,
      skipExtraTime: cutoff >= 90,
      priorAggHome: currentResult.cupLeg === 2 ? (currentResult.cupPriorAggHome ?? 0) : undefined,
      priorAggAway: currentResult.cupLeg === 2 ? (currentResult.cupPriorAggAway ?? 0) : undefined,
      roleByPlayerId: shRoleCtx.roleByPlayerId,
      homeGkRole: shHomeGkRole,
      awayGkRole: shAwayGkRole,
    });
    homeGoals = etRes.homeGoals;
    awayGoals = etRes.awayGoals;
    wentToExtraTime = wentToExtraTime || etRes.wentToExtraTime;
    etGoalsHome += etRes.etGoalsHome;
    etGoalsAway += etRes.etGoalsAway;
    penaltiesHome = etRes.penaltiesHome;
    penaltiesAway = etRes.penaltiesAway;
    penaltiesWinnerId = etRes.penaltiesWinnerId;
    penaltyShootoutDetails = etRes.penaltyShootoutDetails;
    hShotsR += etRes.homeShotsAdd;
    aShotsR += etRes.awayShotsAdd;
    hOnR += etRes.homeOnAdd;
    aOnR += etRes.awayOnAdd;
    hXgR += etRes.homeXgAdd;
    aXgR += etRes.awayXgAdd;
    hCorR += etRes.homeCornersAdd;
    aCorR += etRes.awayCornersAdd;
    hFoulR += etRes.homeFoulsAdd;
    aFoulR += etRes.awayFoulsAdd;
    hYelR += etRes.homeYellowAdd;
    aYelR += etRes.awayYellowAdd;
    hRedR += etRes.homeRedAdd;
    aRedR += etRes.awayRedAdd;
    if (etRes.wentToExtraTime) {
      finalizePlayerRatings({
        lineup: homeStarters,
        ratingMap,
        goalsFor: homeGoals,
        goalsAgainst: awayGoals,
        teamPoss: homePoss,
        teamSaves: lockedSavesAway + hSavesRHome + etRes.homeSavesAdd,
        sentOffIds,
        isBigMatch,
      });
      finalizePlayerRatings({
        lineup: awayStarters,
        ratingMap,
        goalsFor: awayGoals,
        goalsAgainst: homeGoals,
        teamPoss: awayPoss,
        teamSaves: lockedSavesHome + hSavesRAway + etRes.awaySavesAdd,
        sentOffIds,
        isBigMatch,
      });
      motmId = undefined;
      motmRating = -1;
      for (const [pid, r] of Object.entries(ratingMap)) {
        if (!sentOffIds.has(pid) && r > motmRating) {
          motmRating = r;
          motmId = pid;
        }
      }
    }
  }

  const finalMotmPlayer = motmId ? players.find((p) => p.id === motmId) : motmPlayer;
  const hOnFinal = hOnTot;
  const aOnFinal = aOnTot;

  return {
    ...currentResult,
    homeGoals,
    awayGoals,
    events: allEvents.sort((a, b) => a.minute - b.minute),
    playerRatings: ratingMap,
    motmPlayerId: motmId,
    motmName: finalMotmPlayer?.name,
    cupAggregateHome: currentResult.cupLeg === 2 ? (currentResult.cupPriorAggHome ?? 0) + homeGoals : undefined,
    cupAggregateAway: currentResult.cupLeg === 2 ? (currentResult.cupPriorAggAway ?? 0) + awayGoals : undefined,
    penaltiesHome,
    penaltiesAway,
    penaltiesWinnerId,
    wentToExtraTime: wentToExtraTime || undefined,
    etGoalsHome: wentToExtraTime ? etGoalsHome : undefined,
    etGoalsAway: wentToExtraTime ? etGoalsAway : undefined,
    penaltyShootoutDetails,
    stats: {
      ...currentResult.stats,
      homePossession: homePoss,
      awayPossession: awayPoss,
      homeShots: Math.max(lockedEvents.filter((e) => e.type === 'goal' && e.teamId === homeClub.id).length + lockedSavesHome + hOnR, Math.round(currentResult.stats.homeShots * elapsedFrac) + hShotsR),
      awayShots: Math.max(lockedEvents.filter((e) => e.type === 'goal' && e.teamId === awayClub.id).length + lockedSavesAway + aOnR, Math.round(currentResult.stats.awayShots * elapsedFrac) + aShotsR),
      homeOnTarget: Math.max(hOnFinal, lockedEvents.filter((e) => e.type === 'goal' && e.teamId === homeClub.id).length + lockedSavesHome + hOnR),
      awayOnTarget: Math.max(aOnFinal, lockedEvents.filter((e) => e.type === 'goal' && e.teamId === awayClub.id).length + lockedSavesAway + aOnR),
      homeXg: Number((currentResult.stats.homeXg * elapsedFrac + hXgR).toFixed(2)),
      awayXg: Number((currentResult.stats.awayXg * elapsedFrac + aXgR).toFixed(2)),
      homeCorners: Math.round(currentResult.stats.homeCorners * elapsedFrac) + hCorR,
      awayCorners: Math.round(currentResult.stats.awayCorners * elapsedFrac) + aCorR,
      homeFouls: Math.round(currentResult.stats.homeFouls * elapsedFrac) + hFoulR,
      awayFouls: Math.round(currentResult.stats.awayFouls * elapsedFrac) + aFoulR,
      homeYellow: lockedYellowHome + hYelR,
      awayYellow: lockedYellowAway + aYelR,
      homeRed: lockedRedHome + hRedR,
      awayRed: lockedRedAway + aRedR,
      homePasses: computeMatchPasses(homePoss, lockedRedHome + hRedR, null, homeIsUser ? shRoleCtx.passDelta : 0),
      awayPasses: computeMatchPasses(awayPoss, lockedRedAway + aRedR, null, awayIsUser ? shRoleCtx.passDelta : 0),
    },
  };
}

function buildBroadsheetMatchReport(params: {
  id: string;
  season: number;
  week: number;
  userClub: Club;
  oppClub: Club;
  userHome: boolean;
  competitionTitle: string;
  result: MatchResult;
  managerName: string;
}): NewsItem {
  const { id, season, week, userClub, oppClub, userHome, competitionTitle, result, managerName } = params;
  const userGoals = userHome ? result.homeGoals : result.awayGoals;
  const oppGoals = userHome ? result.awayGoals : result.homeGoals;
  const homeClubObj = userHome ? userClub : oppClub;
  const awayClubObj = userHome ? oppClub : userClub;
  const userPoss = userHome ? result.stats.homePossession : result.stats.awayPossession;
  const userShots = userHome ? result.stats.homeShots : result.stats.awayShots;
  const oppShots = userHome ? result.stats.awayShots : result.stats.homeShots;
  const userOnT = userHome ? result.stats.homeOnTarget : result.stats.awayOnTarget;
  const oppOnT = userHome ? result.stats.awayOnTarget : result.stats.homeOnTarget;
  const userXg = userHome ? result.stats.homeXg : result.stats.awayXg;
  const oppXg = userHome ? result.stats.awayXg : result.stats.homeXg;
  const neutralVenueName =
    result.cupIsNeutralVenue && result.cupVenueName && !isPlaceholderNeutralVenue(result.cupVenueName)
      ? result.cupVenueName
      : undefined;
  const venueName = neutralVenueName ?? homeClubObj.stadiumName;
  const venueCity = neutralVenueName ? (result.cupVenueCity || venueName) : (homeClubObj.city || venueName);
  const goalEvents = result.events.filter((e) => e.type === 'goal').sort((a, b) => a.minute - b.minute);
  const cardEvents = result.events.filter((e) => e.type === 'yellow' || e.type === 'red').sort((a, b) => a.minute - b.minute);
  const lateGoal = goalEvents.find((g) => g.minute >= 85);
  const totalGoals = userGoals + oppGoals;
  const margin = userGoals - oppGoals;
  const journalists = [
    'Martin Halewood',
    'Clara Lindholm',
    'David Osei-Tutu',
    'Sophie Marchetti',
    'Callum MacIntyre',
    'Elena Kovacs',
  ];
  const writer = journalists[(week + season * 7) % journalists.length];
  const isTwoLegSecond =
    result.cupLeg === 2 &&
    result.cupAggregateHome !== undefined &&
    result.cupAggregateAway !== undefined;
  const userAggGoals = isTwoLegSecond
    ? userHome
      ? result.cupAggregateHome!
      : result.cupAggregateAway!
    : undefined;
  const oppAggGoals = isTwoLegSecond
    ? userHome
      ? result.cupAggregateAway!
      : result.cupAggregateHome!
    : undefined;
  const aggNote = isTwoLegSecond ? ` (${userAggGoals}–${oppAggGoals} agg)` : '';
  const levelForPens = isTwoLegSecond ? userAggGoals === oppAggGoals : userGoals === oppGoals;
  const hasPens =
    result.penaltiesHome !== undefined &&
    result.penaltiesAway !== undefined &&
    levelForPens;
  const userWonPens = hasPens && result.penaltiesWinnerId === userClub.id;
  const penScoreText = hasPens
    ? ` (${userHome ? result.penaltiesHome : result.penaltiesAway}–${userHome ? result.penaltiesAway : result.penaltiesHome} on pens)`
    : '';
  const derbyMeta = getClubDerby(userClub.id, oppClub.id);
  const headlinePrefix = derbyMeta ? `${derbyMeta.name}: ` : '';
  const headline = `${headlinePrefix}${(() => {
    if (hasPens) {
      return userWonPens
        ? `Shootout nerve! ${userClub.name} hold firm to beat ${oppClub.name}${aggNote}${penScoreText}`
        : `Penalty heartbreak as ${oppClub.name} knock out ${userClub.name}${aggNote}${penScoreText}`;
    }
    if (totalGoals === 0) return `Stalemate at ${venueName} as ${userClub.shortName} and ${oppClub.shortName} cancel each other out${aggNote}`;
    if (margin >= 4) return `Dominant ${userClub.name} dismantle ${oppClub.name} in ${userGoals}–${oppGoals} statement${aggNote}`;
    if (margin === 3) return `${userClub.name} cruise past ${oppClub.name} ${userGoals}–${oppGoals} at ${venueName}${aggNote}`;
    if (margin === 2 && lateGoal && lateGoal.teamId === userClub.id) return `${lateGoal.playerName ?? userClub.shortName} seals ${userGoals}–${oppGoals} victory over ${oppClub.name}${aggNote}`;
    if (margin === 2) return `${userClub.name} dispatch ${oppClub.name} ${userGoals}–${oppGoals} in ${userHome ? 'controlled home win' : 'assured away display'}${aggNote}`;
    if (margin === 1 && lateGoal && lateGoal.teamId === userClub.id) return `Late drama! ${lateGoal.playerName ?? userClub.shortName} snatches ${userGoals}–${oppGoals} winner at ${venueName}${aggNote}`;
    if (margin === 1 && userGoals >= 3 && oppGoals >= 2) return `${userClub.name} outlast ${oppClub.name} in ${userGoals}–${oppGoals} classic${aggNote}`;
    if (margin === 1) return `${userClub.name} edge ${oppClub.name} ${userGoals}–${oppGoals} in ${userHome ? 'front of home crowd' : 'disciplined away display'}${aggNote}`;
    if (margin === 0 && totalGoals >= 4) return `Thrilling ${userGoals}–${oppGoals} draw leaves ${venueName} breathless${aggNote}`;
    if (margin === 0 && lateGoal) return `Last-gasp ${lateGoal.playerName ?? 'strike'} rescues point in ${userGoals}–${oppGoals} draw${aggNote}`;
    if (margin === 0) return `Honours even as ${userClub.name} and ${oppClub.name} share spoils${aggNote}`;
    if (margin <= -3) return `Tough afternoon at ${venueName} as ${oppClub.name} cruise past ${userClub.name} ${oppGoals}–${userGoals}${aggNote}`;
    if (margin === -2) return `${oppClub.name} dispatch ${userClub.name} ${oppGoals}–${userGoals} at ${venueName}${aggNote}`;
    if (margin === -1 && lateGoal && lateGoal.teamId === oppClub.id) return `Heartbreak late on as ${oppClub.name} edge ${userClub.name} ${oppGoals}–${userGoals}${aggNote}`;
    return `${oppClub.name} leave ${userClub.name} ruing missed chances in ${oppGoals}–${userGoals} defeat${aggNote}`;
  })()}`;
  const standfirst = userGoals > oppGoals || userWonPens
    ? `${userClub.name} prevail${aggNote}${penScoreText} (${userXg.toFixed(2)}–${oppXg.toFixed(2)} xG)${result.motmName ? ` with ${result.motmName} leading the charge` : ''} before ${result.attendance.toLocaleString('en-US')} spectators.`
    : userGoals === oppGoals && !hasPens
      ? `Both sides traded blows across 90 absorbing minutes at ${venueName}, finishing level on the night${aggNote} as ${userClub.shortName} posted ${userXg.toFixed(2)} xG to ${oppClub.shortName}'s ${oppXg.toFixed(2)}.`
      : `A clinical display from ${oppClub.name} condemned ${userClub.name} to defeat${aggNote}${penScoreText} despite ${userPoss}% possession and ${userShots} attempt${userShots === 1 ? '' : 's'} on goal.`;
  const firstHalfGoals = goalEvents.filter((g) => g.minute <= 45);
  const secondHalfGoals = goalEvents.filter((g) => g.minute > 45);
  const formatGoalSentence = (g: MatchEvent, idx: number) => {
    const scorer = g.playerName ?? 'A forward';
    const side = g.teamId === homeClubObj.id ? homeClubObj.shortName : awayClubObj.shortName;
    const minOrd = ordinal(g.minute);
    const seed = (idx + week * 3 + g.minute) % 8;
    if (g.assistName) {
      const ast = g.assistName;
      switch (seed) {
        case 0: return `${scorer} struck in the ${minOrd} minute after fine work from ${ast} (${side})`;
        case 1: return `${ast} picked out ${scorer} in the ${minOrd} minute to fire ${side} past the keeper`;
        case 2: return `In the ${minOrd} minute, ${scorer} latched onto ${ast}'s pass and finished cleanly (${side})`;
        case 3: return `${scorer} applied a composed ${minOrd}-minute finish, teed up by ${ast} (${side})`;
        case 4: return `A crisp move in the ${minOrd} minute saw ${ast} slip in ${scorer} to convert (${side})`;
        case 5: return `${side} celebrated in the ${minOrd} minute when ${scorer} tucked away ${ast}'s delivery`;
        case 6: return `${scorer} timed his run to meet ${ast}'s ball and beat the goalkeeper (${minOrd}', ${side})`;
        default: return `${ast} unlocked the back line in the ${minOrd} minute for ${scorer} to slot home (${side})`;
      }
    }
    switch (seed) {
      case 0: return `${scorer} broke through in the ${minOrd} minute with a crisp finish (${side})`;
      case 1: return `In the ${minOrd} minute, ${scorer} capitalized on a loose ball to score (${side})`;
      case 2: return `${scorer} produced a decisive solo effort in the ${minOrd} minute (${side})`;
      case 3: return `${side} found the net in the ${minOrd} minute through ${scorer}`;
      case 4: return `${scorer} drilled an unassisted strike past the keeper in the ${minOrd} minute (${side})`;
      case 5: return `A clinical ${minOrd}-minute moment saw ${scorer} fire home (${side})`;
      case 6: return `${scorer} punished a defensive lapse to score in the ${minOrd} minute (${side})`;
      default: return `${scorer} stepped up in the ${minOrd} minute with an assured finish (${side})`;
    }
  };
  const leadParagraph = hasPens
    ? `${userClub.name} and ${oppClub.name} could not be separated across 90 tense minutes at ${venueName}, ending ${userGoals}–${oppGoals} before ${userWonPens ? userClub.name : oppClub.name} triumphed from the spot${penScoreText} in front of ${result.attendance.toLocaleString('en-US')} supporters.`
    : totalGoals === 0
      ? `Defences ruled the day inside ${venueName}, where ${userClub.name} and ${oppClub.name} fought to a gritty goalless draw that left little margin for error. Both goalkeepers earned their keep while midfielders contested every second ball.`
      : margin > 0
        ? `${userClub.name} delivered when it mattered most at ${venueName}, overcoming ${oppClub.name} ${userGoals}–${oppGoals} in a ${competitionTitle} fixture watched by ${result.attendance.toLocaleString('en-US')} fans. From the opening whistle the tempo belonged to ${userClub.shortName}, who turned pressure into decisive moments.`
        : margin === 0
          ? `Neither ${userClub.name} nor ${oppClub.name} could land a decisive knockout blow at ${venueName}, leaving the ${result.attendance.toLocaleString('en-US')} supporters to digest a hard-fought ${userGoals}–${oppGoals} draw.`
          : `${oppClub.name} came away with the spoils after beating ${userClub.name} ${oppGoals}–${userGoals} at ${venueName}. In front of ${result.attendance.toLocaleString('en-US')} spectators, moments of slack concentration proved costly in a tightly contested ${competitionTitle} encounter.`;
  const narrativeFirstHalf =
    firstHalfGoals.length > 0
      ? `The opening half burst into life early. ${firstHalfGoals.map((g, i) => formatGoalSentence(g, i)).join('. ')}. By the interval the shape of the contest had firmly taken hold, with both managers furiously scribbling adjustments on the touchline.`
      : `The first 45 minutes unfolded like a chess match: disciplined defensive lines squeezed space between the halves and restricted clear sights of goal, keeping the tie locked at 0–0 at halftime.`;
  const narrativeSecondHalf =
    secondHalfGoals.length > 0
      ? `After the restart the match cracked wide open. ${secondHalfGoals.map((g, i) => formatGoalSentence(g, firstHalfGoals.length + i)).join('. ')}. ${lateGoal ? `The closing stages brought deafening noise from the stands as both benches gambled for a final twist.` : `Game management took over during the final quarter-hour as legs grew heavy.`}`
      : `Despite growing urgency after the break, neither side found a cutting edge in the final third during the second half, turning the last 15 minutes into a battle of nerve and compact defending.`;
  const tacticalParagraph = `Underneath the scoreline, the underlying numbers painted a revealing picture: ${userClub.name} carved out ${userXg.toFixed(2)} expected goals from ${userShots} shot${userShots === 1 ? '' : 's'} (${userOnT} on target) while controlling ${userPoss}% of the ball, compared to ${oppXg.toFixed(2)} xG from ${oppShots} attempt${oppShots === 1 ? '' : 's'} (${oppOnT} on target) for ${oppClub.name}. ${
    Math.abs(userXg - oppXg) < 0.35
      ? `The fine xG margin underlined how evenly matched the two sides were over the full 90 minutes.`
      : userXg > oppXg && margin < 0
        ? `${userClub.shortName} can feel aggrieved having created the superior chances on balance of play.`
        : userXg > oppXg
          ? `The chance-quality differential backed up ${userClub.shortName}'s superiority across both halves.`
          : `${oppClub.shortName}'s sharper transition play repeatedly stretched the back line.`
  }`;
  const disciplineParagraph =
    cardEvents.length > 0
      ? `The referee was called into action ${cardEvents.length} time${cardEvents.length === 1 ? '' : 's'}, booking ${cardEvents.map((c) => `${c.playerName ?? 'a player'} (${c.minute}'${c.type === 'red' ? ', RED' : ''})`).join(', ')}.${result.motmName ? ` Player of the Match honours rightly went to ${result.motmName}, whose poise and decision-making stood out above the rest.` : ''}`
      : `It was a remarkably clean contest without a single card shown.${result.motmName ? ` Player of the Match ${result.motmName} set the tone throughout with a commanding performance.` : ''}`;
  const mgrDisplay = managerName || 'The Manager';
  const pullQuote =
    margin > 0 || userWonPens
      ? {
          text: `We trusted our structure, stayed brave in the decisive moments, and the players gave the supporters a performance to be proud of.`,
          attribution: `${mgrDisplay}, ${userClub.name} post-match`,
        }
      : margin === 0 && !hasPens
        ? {
            text: `We had spells where we deserved to go in front, and there is plenty to take forward as long as we sharpen our final ball next week.`,
            attribution: `${mgrDisplay}, ${userClub.name} post-match`,
          }
        : {
            text: `Margins at this level are unforgiving. We'll analyse the tape honestly, dust ourselves off, and come back with a stronger response.`,
            attribution: `${mgrDisplay}, ${userClub.name} post-match`,
          };
  return {
    id,
    week,
    season,
    category: 'Match',
    isNewspaperReport: true,
    headlineTag: `${competitionTitle} · Full-Time`,
    author: `${writer} · Chief Football Correspondent`,
    dateline: `${venueCity} — ${venueName} · Matchweek ${week}`,
    priority: 'high',
    title: headline,
    standfirst,
    body: leadParagraph,
    details: [narrativeFirstHalf, narrativeSecondHalf, tacticalParagraph, disciplineParagraph],
    pullQuote,
    boxScore: {
      homeName: homeClubObj.name,
      awayName: awayClubObj.name,
      homeGoals: result.homeGoals,
      awayGoals: result.awayGoals,
      venue: venueName,
      attendance: result.attendance,
      competition: competitionTitle,
      goals: goalEvents.map((g) => ({
        minute: g.minute,
        team: g.teamId === homeClubObj.id ? 'home' : 'away',
        text: `${g.playerName ?? 'Goal'}${g.assistName ? ` (ast. ${g.assistName})` : ''}`,
      })),
      cards: cardEvents.map((c) => ({
        minute: c.minute,
        team: c.teamId === homeClubObj.id ? 'home' : 'away',
        type: c.type === 'red' ? 'red' : 'yellow',
        text: c.playerName ?? 'Player',
      })),
      motm: result.motmName,
      statsRows: [
        { label: 'Possession', home: `${result.stats.homePossession}%`, away: `${result.stats.awayPossession}%` },
        { label: 'Expected Goals', home: result.stats.homeXg.toFixed(2), away: result.stats.awayXg.toFixed(2) },
        { label: 'Shots (On Target)', home: `${result.stats.homeShots} (${result.stats.homeOnTarget})`, away: `${result.stats.awayShots} (${result.stats.awayOnTarget})` },
        { label: 'Passes', home: String(result.stats.homePasses), away: String(result.stats.awayPasses) },
        { label: 'Corners', home: String(result.stats.homeCorners), away: String(result.stats.awayCorners) },
        { label: 'Fouls', home: String(result.stats.homeFouls), away: String(result.stats.awayFouls) },
      ],
    },
    stats: [
      { label: 'Score', value: `${userGoals}–${oppGoals}${hasPens ? ' (P)' : ''}`, tone: userGoals > oppGoals || userWonPens ? 'emerald' : userGoals === oppGoals && !hasPens ? 'sky' : 'rose' },
      { label: 'xG', value: `${userXg.toFixed(2)} – ${oppXg.toFixed(2)}`, tone: userXg >= oppXg ? 'emerald' : 'amber' },
      { label: 'Possession', value: `${userPoss}%`, tone: userPoss >= 52 ? 'emerald' : 'sky' },
      { label: 'Shots (OT)', value: `${userShots} (${userOnT})`, tone: 'sky' },
    ],
    actionTab: 'analysis',
    actionLabel: 'Open Match Analysis',
    read: false,
    clubId: oppClub.id,
    impact: `${userGoals}–${oppGoals}${hasPens ? ' (P)' : ''}`,
  };
}

function generatePressConference(state: GameState, lastResult: MatchResult | null): PressConference | null {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  if (!userClub) return null;
  const nextFix = state.fixtures.find((f) => f.week === state.week && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId));
  const opp = nextFix
    ? state.clubs.find((c) => c.id === (nextFix.homeClubId === state.userClubId ? nextFix.awayClubId : nextFix.homeClubId))
    : undefined;

  const isWin = lastResult
    ? (lastResult.homeClubId === userClub.id ? lastResult.homeGoals > lastResult.awayGoals : lastResult.awayGoals > lastResult.homeGoals)
    : false;
  const isLoss = lastResult
    ? (lastResult.homeClubId === userClub.id ? lastResult.homeGoals < lastResult.awayGoals : lastResult.awayGoals < lastResult.homeGoals)
    : false;

  const injuredStarter = state.players.find((p) => p.clubId === userClub.id && !p.isYouthProspect && p.injury);
  const breakout = state.players.find((p) => p.clubId === userClub.id && p.isBreakout);

  const journalists = [
    { name: 'David Kowal', outlet: 'The Touchline Herald' },
    { name: 'Claire Thornton', outlet: 'Weekend Football Weekly' },
    { name: 'Samuel Boateng', outlet: 'Midlands Sport Radio' },
    { name: 'Sofia Lind', outlet: 'Continental Press' },
  ];
  const j = pick(journalists);

  if (isLoss && Math.random() < 0.85) {
    return {
      id: `pc-s${state.season}-w${state.week}`,
      week: state.week,
      season: state.season,
      contextLabel: `Post-Match Fallout · Week ${state.week}`,
      journalist: j.name,
      outlet: j.outlet,
      question: `Disappointing result last weekend. Critics are questioning whether ${userClub.name}'s tactical shape left you too open. How do you respond?`,
      answered: false,
      options: [
        {
          id: 'demanding',
          tone: 'Demanding',
          label: 'The standards weren’t good enough. Training this week will be sharp and accountable.',
          moraleDelta: -2,
          boardDelta: 5,
          fanDelta: 4,
          mediaReaction: 'Board members welcomed the accountability; the dressing room knows places are up for grabs.',
        },
        {
          id: 'protective',
          tone: 'Protective',
          label: 'I take full responsibility. The players fought hard and I back them to bounce back.',
          moraleDelta: 6,
          boardDelta: -1,
          fanDelta: 2,
          mediaReaction: 'A classic shield-the-squad response that steadied morale ahead of the next game.',
        },
        {
          id: 'measured',
          tone: 'Measured',
          label: 'The underlying numbers show fine margins. Small adjustments will turn those chances into points.',
          moraleDelta: 2,
          boardDelta: 2,
          fanDelta: 0,
          mediaReaction: 'Analysts nodded at the data-led explanation, though fans want points on the board.',
        },
      ],
    };
  }

  if (breakout && Math.random() < 0.6) {
    return {
      id: `pc-s${state.season}-w${state.week}`,
      week: state.week,
      season: state.season,
      contextLabel: `Breakout Watch · ${breakout.name}`,
      journalist: j.name,
      outlet: j.outlet,
      question: `${breakout.name} is having a sensational breakout season and bigger clubs are circling. Can ${userClub.name} keep hold of them?`,
      answered: false,
      options: [
        {
          id: 'assertive',
          tone: 'Assertive',
          label: `${breakout.name} is not for sale. We are building the future of this club around them.`,
          moraleDelta: 5,
          boardDelta: 4,
          fanDelta: 8,
          mediaReaction: 'Supporters erupted in approval; rivals now know it will take a massive bid.',
        },
        {
          id: 'measured',
          tone: 'Measured',
          label: 'Every player develops faster when calm and focused on the next match. Noise doesn’t help.',
          moraleDelta: 3,
          boardDelta: 2,
          fanDelta: 1,
          mediaReaction: 'Measured handling kept contract expectations grounded.',
        },
        {
          id: 'demanding',
          tone: 'Demanding',
          label: 'The headlines are nice, but consistency over thirty weeks is what defines a top player.',
          moraleDelta: 1,
          boardDelta: 3,
          fanDelta: 3,
          mediaReaction: 'Experienced pundits praised the manager for keeping feet on the ground.',
        },
      ],
    };
  }

  if (injuredStarter && Math.random() < 0.5) {
    return {
      id: `pc-s${state.season}-w${state.week}`,
      week: state.week,
      season: state.season,
      contextLabel: `Injury Update · ${injuredStarter.name}`,
      journalist: j.name,
      outlet: j.outlet,
      question: `With ${injuredStarter.name} sidelined for ${injuredStarter.injury?.weeksRemaining} week(s), will you trust squad depth or look to the transfer market?`,
      answered: false,
      options: [
        {
          id: 'protective',
          tone: 'Protective',
          label: 'This is a huge opportunity for the next player in line and our academy youngsters.',
          moraleDelta: 5,
          boardDelta: 3,
          fanDelta: 3,
          mediaReaction: 'Squad harmony rose as fringe players sensed real trust.',
        },
        {
          id: 'measured',
          tone: 'Measured',
          label: 'We monitor the market constantly, but only move if the right value appears.',
          moraleDelta: 1,
          boardDelta: 4,
          fanDelta: 2,
          mediaReaction: 'The board appreciated the financial discipline.',
        },
        {
          id: 'assertive',
          tone: 'Assertive',
          label: 'If the medical report worsens, we will be aggressive in strengthening the group.',
          moraleDelta: 0,
          boardDelta: -2,
          fanDelta: 5,
          mediaReaction: 'Transfer speculation lit up social media immediately after the briefing.',
        },
      ],
    };
  }

  if (isWin || opp) {
    return {
      id: `pc-s${state.season}-w${state.week}`,
      week: state.week,
      season: state.season,
      contextLabel: opp ? `Pre-Match · vs ${opp.name}` : `Weekly Briefing · Week ${state.week}`,
      journalist: j.name,
      outlet: j.outlet,
      question: isWin
        ? `Strong momentum after the victory. Do you expect to keep the same attacking blueprint against ${opp?.name ?? 'your next opponent'}?`
        : `Fans are watching your midfield balance closely heading into ${opp?.name ?? 'the weekend'}. Will we see tactical tweaks?`,
      answered: false,
      options: [
        {
          id: 'assertive',
          tone: 'Assertive',
          label: 'We play on our terms. Opponents have to adapt to our pressing and tempo.',
          moraleDelta: 4,
          boardDelta: 1,
          fanDelta: 5,
          mediaReaction: 'Supporters love the front-foot identity taking shape.',
        },
        {
          id: 'measured',
          tone: 'Measured',
          label: 'We respect every opponent and prepare specific tactical wrinkles each week.',
          moraleDelta: 2,
          boardDelta: 3,
          fanDelta: 1,
          mediaReaction: 'A pragmatic briefing that kept the opposition guessing.',
        },
        {
          id: 'demanding',
          tone: 'Demanding',
          label: 'Last week is history. I expect sharper decision-making in both boxes this weekend.',
          moraleDelta: 0,
          boardDelta: 4,
          fanDelta: 2,
          mediaReaction: 'No complacency allowed in the manager’s camp.',
        },
      ],
    };
  }

  return null;
}

export function applyMatchResultToStandings(clubs: Club[], res: MatchResult): Club[] {
  return clubs.map((c) => {
    if (c.id !== res.homeClubId && c.id !== res.awayClubId) return c;
    const isHome = c.id === res.homeClubId;
    const gf = isHome ? res.homeGoals : res.awayGoals;
    const ga = isHome ? res.awayGoals : res.homeGoals;
    const won = gf > ga ? 1 : 0;
    const drawn = gf === ga ? 1 : 0;
    const lost = gf < ga ? 1 : 0;
    const outcome: 'W' | 'D' | 'L' = won ? 'W' : drawn ? 'D' : 'L';
    return {
      ...c,
      played: c.played + 1,
      won: c.won + won,
      drawn: c.drawn + drawn,
      lost: c.lost + lost,
      goalsFor: c.goalsFor + gf,
      goalsAgainst: c.goalsAgainst + ga,
      points: c.points + won * 3 + drawn,
      form: [...c.form, outcome].slice(-5),
    };
  });
}

/**
 * Expires all pending incoming transfer offers for the user's players when a transfer window closes.
 * Returns updated bids, count expired, and a concise Inbox/News notification if any lapsed.
 */
export function expirePendingIncomingBids(
  bids: TransferBid[],
  season: number,
  week: number,
): { bids: TransferBid[]; expiredCount: number; newsItem: NewsItem | null } {
  const lapsedNames: string[] = [];
  const nextBids = bids.map((b) => {
    if (b.direction === 'incoming' && b.status === 'pending') {
      lapsedNames.push(b.playerName);
      return {
        ...b,
        status: 'expired' as const,
        message: `${b.message} (Expired — transfer window closed in Week ${week}.)`,
      };
    }
    return b;
  });
  const expiredCount = lapsedNames.length;
  if (expiredCount === 0) {
    return { bids, expiredCount: 0, newsItem: null };
  }
  const uniqueNames = Array.from(new Set(lapsedNames));
  const summaryNames =
    uniqueNames.slice(0, 3).join(', ') + (uniqueNames.length > 3 ? ` +${uniqueNames.length - 3} more` : '');
  const newsItem: NewsItem = {
    id: `news-bids-expired-s${season}-w${week}-${expiredCount}`,
    week,
    season,
    category: 'Transfer',
    title: `Transfer window closed — ${expiredCount} pending offer${expiredCount === 1 ? '' : 's'} lapsed`,
    body: `With the transfer window shut, ${expiredCount} unanswered incoming offer${expiredCount === 1 ? '' : 's'} (${summaryNames}) automatically expired and can no longer be accepted or negotiated.`,
    read: false,
    impact: `${expiredCount} Expired`,
  };
  return { bids: nextBids, expiredCount, newsItem };
}

export function advanceWeekAfterUserMatch(state: GameState, userMatchResult: MatchResult): GameState {
  const weekFixtures = state.fixtures.filter((f) => f.week === state.week);
  const newNews: NewsItem[] = [];
  let clubs = [...state.clubs];
  let players = state.players.map((p) => ({
    ...p,
    stats: { ...p.stats },
    attributes: { ...p.attributes },
    traits: [...p.traits],
    valueHistory: [...p.valueHistory],
    form: [...p.form],
    injury: p.injury ? { ...p.injury } : null,
  }));
  let fixtures = state.fixtures.map((f) => ({ ...f }));
  let bids = [...state.bids];
  let scouts = state.scouts.map((s) => ({ ...s, assignedPlayerIds: [...s.assignedPlayerIds] }));
  let facilities = { ...state.facilities };
  let activeConstruction = state.activeConstruction ? { ...state.activeConstruction } : null;

  const userClub = clubs.find((c) => c.id === state.userClubId) ?? clubs[0];
  if (!userClub) return state;
  const userHome = userMatchResult.homeClubId === userClub.id;
  const oppClub = clubs.find((c) => c.id === (userHome ? userMatchResult.awayClubId : userMatchResult.homeClubId)) ?? userClub;
  const userGoals = userHome ? userMatchResult.homeGoals : userMatchResult.awayGoals;
  const oppGoals = userHome ? userMatchResult.awayGoals : userMatchResult.homeGoals;

  // Apply user match result
  fixtures = fixtures.map((f) => (f.id === userMatchResult.fixtureId ? { ...f, played: true, result: userMatchResult } : f));
  clubs = applyMatchResultToStandings(clubs, userMatchResult);

  // Record user player stats, ratings, fitness drain, injuries
  const userRatings = calculateTeamTacticalRatings(
    players.filter((p) => p.clubId === userClub.id && !p.isYouthProspect),
    state.tactics,
  );
  const { playedIds: playedIdsSet, startersIds: startersSet } = collectMatchParticipants(
    userMatchResult,
    userClub.id,
    players,
    state.tactics.slotPlayerIds,
    true,
  );
  const userMaxMins = userMatchResult.wentToExtraTime ? 120 : 90;
  const liveMins = userMatchResult.liveMinutesByPlayer ?? {};
  const liveStam = userMatchResult.liveStaminaByPlayer ?? {};
  let addOnPayoutTotal = 0;

  const facImpact = getFacilityImpactSummary(facilities);
  const cheats = state.liveEditorCheats ?? { permanentFitness: false, injuryImmunity: false, freezeAttributes: false };

  for (const p of players) {
    // Live Editor: instant injury immunity clears existing injuries
    if (cheats.injuryImmunity && p.clubId === userClub.id && p.injury) {
      p.injury = null;
    }
    // Loaned-out players still develop, gain stats & experience each week!
    if (p.loanedToClubId && p.loanedFromClubId === userClub.id) {
      if (Math.random() < 0.72) {
        p.stats.appearances++;
        p.stats.minutesPlayed += randInt(60, 90);
        const r = Number(clamp(6.45 + rand(-0.4, 0.95), 5.6, 8.8).toFixed(1));
        p.stats.ratingSum += r;
        p.stats.ratingCount++;
        p.form = [...p.form, r].slice(-5);
        if (['ST', 'LW', 'RW', 'AM'].includes(p.position) && Math.random() < (p.position === 'ST' ? 0.36 : 0.16)) p.stats.goals++;
        if (['AM', 'LW', 'RW', 'CM', 'LB', 'RB'].includes(p.position) && Math.random() < 0.18) p.stats.assists++;
      }
      const effPot = getEffectivePotential(p);
      if (p.overall < effPot) {
        const persMult = p.personality ? (PLAYER_PERSONALITIES[p.personality]?.trainingMult ?? 1) : 1;
        // Loaned-out players earn strong real-match minutes XP (1.32x baseline vs unused academy 0.95x)
        const youthAgeBonus = p.age <= 21 ? 1.18 : 1.0;
        p.xpProgress = (p.xpProgress ?? 0) + randInt(7, 13) * 1.12 * persMult * youthAgeBonus;
        if (p.xpProgress >= 100) {
          p.xpProgress -= 100;
          p.overall = Math.min(effPot, p.overall + 1);
          p.attributes = nudgeAttributesForYouthFocus(p.attributes, 1, p.position, p.developmentFocus);
        }
      }
      p.playingTimeHappiness = 'Happy';
      continue;
    }

    if (p.clubId !== userClub.id) continue;
    // Tick down existing suspension bans for players who sat out this fixture
    if ((p.suspendedMatches ?? 0) > 0 && !playedIdsSet.has(p.id)) {
      p.suspendedMatches = Math.max(0, (p.suspendedMatches ?? 0) - 1);
      if (p.suspendedMatches === 0) {
        p.suspensionReason = null;
        newNews.push({
          id: `news-ban-done-${p.id}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Board',
          title: `${p.name} returns from suspension`,
          body: `${p.name} has completed his suspension and is available for selection next matchweek.`,
          read: false,
          playerId: p.id,
          impact: 'Available',
        });
      }
    }
    const minsPlayed = playedIdsSet.has(p.id)
      ? Math.max(1, Math.min(userMaxMins, Math.round(liveMins[p.id] ?? (startersSet.has(p.id) ? userMaxMins : 18))))
      : 0;
    if (playedIdsSet.has(p.id) && minsPlayed > 0) {
      const r = userMatchResult.playerRatings[p.id];
      p.stats.appearances++;
      p.clubCaps = (p.clubCaps ?? 0) + 1;
      p.stats.minutesPlayed += minsPlayed;
      p.consecutiveBenched = 0;
      if ((p.promisedMinutesWeeks ?? 0) > 0 && startersSet.has(p.id)) {
        p.promisedMinutesWeeks = Math.max(0, (p.promisedMinutesWeeks ?? 0) - 1);
        p.morale = clamp(p.morale + 2, 30, 100);
      }
      p.playingTimeHappiness = 'Happy';
      if (typeof r === 'number') {
        p.stats.ratingSum += r;
        p.stats.ratingCount++;
        p.form = [...p.form, r].slice(-5);
      }
      if (oppGoals === 0 && ['GK', 'CB', 'LB', 'RB'].includes(p.position) && minsPlayed >= 30) {
        p.stats.cleanSheets++;
      }
      const engineMult = getTraitStaminaMultiplier(p.traits);
      const pDet = getPlayerDetailedAttributeMap(p);
      const staminaAttrMult = 1.24 - (clamp(pDet.stamina, 35, 99) / 100) * 0.48; // 0.76 (99 STA) to 1.07 (35 STA)
      if (cheats.permanentFitness) {
        p.fitness = 100;
        p.sharpness = 100;
      } else if (typeof liveStam[p.id] === 'number' && Number.isFinite(liveStam[p.id])) {
        p.fitness = Math.round(clamp(liveStam[p.id], 46, 100));
        p.sharpness = Math.round(clamp(p.sharpness + (minsPlayed >= 45 ? randInt(3, 6) : 2), 50, 100));
      } else {
        const minFrac = minsPlayed / 90;
        const wkFitStaff = computeClubStaffEffects(state.training?.coaches ?? []).matchStaminaDrainMult;
        p.fitness = Math.round(clamp(p.fitness - randInt(7, 13) * minFrac * userRatings.staminaDrain * engineMult * staminaAttrMult * wkFitStaff, 50, 100));
        p.sharpness = Math.round(clamp(p.sharpness + randInt(3, 6), 50, 100));
      }
      if (userMatchResult.motmPlayerId === p.id) p.stats.motm++;

      // Settle appearance add-on clause when triggered
      if (p.addOnClause && p.addOnClause.remainingAmount > 0) {
        p.addOnClause = {
          ...p.addOnClause,
          appearancesHit: p.addOnClause.appearancesHit + 1,
        };
        if (p.addOnClause.appearancesHit >= p.addOnClause.appearancesNeeded) {
          const appearancesNeeded = p.addOnClause.appearancesNeeded;
          const payout = Number(p.addOnClause.remainingAmount.toFixed(2));
          const sellerClub = clubs.find((c) => c.id === p.addOnClause!.sellerClubId);
          addOnPayoutTotal += payout;
          if (sellerClub) {
            clubs = clubs.map((c) =>
              c.id === sellerClub.id ? { ...c, budget: Number((c.budget + payout).toFixed(1)) } : c,
            );
          }
          p.addOnClause = null;
          newNews.push({
            id: `news-addon-app-${p.id}-s${state.season}-w${state.week}`,
            week: state.week,
            season: state.season,
            category: 'Transfer',
            title: `Transfer Clause Triggered: ${p.name} (€${payout.toFixed(1)}M)`,
            body: `${p.name} reached ${appearancesNeeded} appearances for ${userClub.name}, triggering the conditional add-on payment of €${payout.toFixed(1)}M to ${sellerClub?.name ?? 'his former club'}.`,
            read: false,
            playerId: p.id,
            impact: `-€${payout.toFixed(1)}M`,
          });
        }
      }

      // Breakout momentum from strong performances
      if (r && r >= 7.6 && p.age <= 24) {
        p.breakoutMomentum = clamp(p.breakoutMomentum + randInt(7, 14), 0, 100);
      } else if (r && r >= 7.0 && p.age <= 23) {
        p.breakoutMomentum = clamp(p.breakoutMomentum + randInt(3, 6), 0, 100);
      }
    } else if (!p.injury) {
      // Recovery for non-starters (enhanced by Medical facility + Fitness Coach + Natural Fitness)
      const restFitBonus = computeClubStaffEffects(state.training?.coaches ?? []).fitnessRecoveryBonus;
      const natFitBonus = Math.round((getPlayerDetailedAttributeMap(p).naturalFitness - 68) * 0.08);
      p.fitness = Math.round(clamp(p.fitness + randInt(8, 13) + facImpact.fitnessRecoveryBonus + restFitBonus + natFitBonus, 60, 100));
      // Locker room playing-time tracking for healthy, eligible senior players (never penalize banned or loaned players)
      if (!p.isYouthProspect && !p.loanedToClubId && (p.suspendedMatches ?? 0) === 0) {
        p.consecutiveBenched = (p.consecutiveBenched ?? 0) + 1;
        const pDef = p.personality ? PLAYER_PERSONALITIES[p.personality] : undefined;
        const sens = pDef?.unrestSensitivity ?? 1;
        const falloutChance = pDef?.falloutChance ?? 0.15;
        const isStarterQuality = p.overall >= userClub.strength - 5;
        const wasUnhappy = p.playingTimeHappiness === 'Unhappy';
        if ((p.promisedMinutesWeeks ?? 0) > 0) {
          p.promisedMinutesWeeks = Math.max(0, (p.promisedMinutesWeeks ?? 0) - 1);
          p.morale = clamp(p.morale - Math.round(5 * sens), 18, 100);
          p.playingTimeHappiness = 'Unhappy';
          if (!p.transferUnrest && Math.random() < falloutChance) {
            p.morale = clamp(p.morale - 6, 15, 100);
            p.transferUnrest = {
              fromClubName: 'Broken Promise',
              week: state.week,
              season: state.season,
              message: `Fell out with the manager after being left out despite a promise of regular starts (${p.personality ?? 'Squad'}).`,
            };
            newNews.push({
              id: `news-fallout-${p.id}-s${state.season}-w${state.week}`,
              week: state.week,
              season: state.season,
              category: 'Board',
              title: `Manager Fallout: ${p.name} confronts gaffer!`,
              body: `${p.name} (${p.personality ?? 'Player'}) reportedly clashed behind closed doors after being benched despite receiving a playing-time promise. His morale has plummeted.`,
              read: false,
              playerId: p.id,
              impact: 'Dressing-room rift',
            });
          }
        } else if (isStarterQuality && p.consecutiveBenched >= Math.max(3, Math.round(5 / sens))) {
          p.playingTimeHappiness = 'Unhappy';
          p.morale = clamp(p.morale - Math.round(3 * sens), 20, 100);
          if (!wasUnhappy && !p.transferUnrest && falloutChance >= 0.42 && Math.random() < falloutChance * 0.7) {
            p.morale = clamp(p.morale - 5, 15, 100);
            p.transferUnrest = {
              fromClubName: 'Lack of Minutes',
              week: state.week,
              season: state.season,
              message: `Frustrated by prolonged benching (${p.consecutiveBenched} matches) — demanding a start or a move.`,
            };
            newNews.push({
              id: `news-fallout-min-${p.id}-s${state.season}-w${state.week}`,
              week: state.week,
              season: state.season,
              category: 'Board',
              title: `Rift brewing: ${p.name} unhappy with manager`,
              body: `${p.personality} ${p.position} ${p.name} has voiced frustration after ${p.consecutiveBenched} straight matches on the bench.`,
              read: false,
              playerId: p.id,
              impact: 'Unhappy',
            });
          }
        } else if (isStarterQuality && p.consecutiveBenched >= Math.max(2, Math.round(3 / sens))) {
          p.playingTimeHappiness = 'Concerned';
        }
      }
    }

    // Recover existing injury faster with medical center + Head Physio
    if (p.injury) {
      const physioChance = computeClubStaffEffects(state.training?.coaches ?? []).rehabExtraWeekChance;
      const facChance = state.facilities.medical.level >= 4 ? 0.25 + (state.facilities.medical.level - 4) * 0.16 : 0;
      const natFitRehab = clamp((getPlayerDetailedAttributeMap(p).naturalFitness - 68) * 0.0045, -0.09, 0.14);
      const rehabSpeed = Math.random() < clamp(facChance + physioChance + natFitRehab, 0, 0.78) ? 2 : 1;
      p.injury.weeksRemaining -= rehabSpeed;
      if (p.injury.weeksRemaining <= 0) {
        newNews.push({
          id: `news-fit-${p.id}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Injury',
          title: `${p.name} returns to full training`,
          body: `The medical department has cleared ${p.name} after recovering from ${p.injury.type.toLowerCase()}.`,
          read: false,
          playerId: p.id,
          impact: 'Available',
        });
        p.injury = null;
        p.fitness = Math.max(p.fitness, 80);
      }
    }
  }

  // Log opponent appearances, minutes, clean sheets, ratings, form & MOTM so opponent goals/assists/cards never show 0 apps
  const { playedIds: oppPlayedIds } = collectMatchParticipants(userMatchResult, oppClub.id, players);
  for (const pid of oppPlayedIds) {
    const op = players.find((x) => x.id === pid);
    if (!op) continue;
    op.stats.appearances++;
    op.stats.minutesPlayed += userMaxMins;
    if (userGoals === 0 && ['GK', 'CB', 'LB', 'RB'].includes(op.position)) {
      op.stats.cleanSheets++;
    }
    const r = userMatchResult.playerRatings[op.id];
    if (typeof r === 'number') {
      op.stats.ratingSum += r;
      op.stats.ratingCount++;
      op.form = [...op.form, r].slice(-5);
    }
    if (userMatchResult.motmPlayerId === op.id) op.stats.motm++;
  }

  // Record goals, assists, cards, suspensions, goal add-ons, and injuries from user match events
  for (const ev of userMatchResult.events) {
    if (ev.type === 'goal' && ev.playerId) {
      const scorer = players.find((p) => p.id === ev.playerId);
      if (scorer) {
        scorer.stats.goals++;
        if (scorer.clubId === userClub.id) {
          scorer.clubGoals = (scorer.clubGoals ?? 0) + 1;
          if (scorer.addOnClause && scorer.addOnClause.remainingAmount > 0 && scorer.addOnClause.goalsNeeded < 100) {
            scorer.addOnClause = {
              ...scorer.addOnClause,
              goalsHit: scorer.addOnClause.goalsHit + 1,
            };
            if (scorer.addOnClause.goalsHit >= scorer.addOnClause.goalsNeeded) {
              const payout = Number(scorer.addOnClause.remainingAmount.toFixed(2));
              const sellerClub = clubs.find((c) => c.id === scorer.addOnClause!.sellerClubId);
              addOnPayoutTotal += payout;
              if (sellerClub) {
                clubs = clubs.map((c) =>
                  c.id === sellerClub.id ? { ...c, budget: Number((c.budget + payout).toFixed(1)) } : c,
                );
              }
              scorer.addOnClause = null;
              newNews.push({
                id: `news-addon-goal-${scorer.id}-s${state.season}-w${state.week}`,
                week: state.week,
                season: state.season,
                category: 'Transfer',
                title: `Goal Bonus Triggered: ${scorer.name} (€${payout.toFixed(1)}M)`,
                body: `${scorer.name} hit his goal milestone for ${userClub.name}, activating a €${payout.toFixed(1)}M transfer add-on payable to ${sellerClub?.name ?? 'his former club'}.`,
                read: false,
                playerId: scorer.id,
                impact: `-€${payout.toFixed(1)}M`,
              });
            }
          }
        }
        if (scorer.age <= 23) scorer.breakoutMomentum = clamp(scorer.breakoutMomentum + 8, 0, 100);
      }
      if (ev.assistId || ev.assistName) {
        const assister = ev.assistId
          ? players.find((p) => p.id === ev.assistId)
          : players.find((p) => p.name === ev.assistName && p.clubId === ev.teamId);
        if (assister) assister.stats.assists++;
      }
    } else if (ev.type === 'yellow' && ev.playerId) {
      const p = players.find((x) => x.id === ev.playerId);
      if (p) {
        p.stats.yellowCards++;
        p.yellowAccumulator = (p.yellowAccumulator ?? 0) + 1;
        if (p.yellowAccumulator >= 5) {
          p.yellowAccumulator = 0;
          p.suspendedMatches = (p.suspendedMatches ?? 0) + 1;
          if (p.suspensionReason !== 'red') p.suspensionReason = 'yellow';
          if (p.clubId === userClub.id) {
            newNews.push({
              id: `news-yban-${p.id}-s${state.season}-w${state.week}`,
              week: state.week,
              season: state.season,
              category: 'Board',
              title: `Suspension: ${p.name} banned 1 match (5 yellows)`,
              body: `Accumulating five yellow cards means ${p.name} will serve an automatic one-match suspension next fixture.`,
              read: false,
              playerId: p.id,
              impact: '1m ban',
            });
          }
        }
      }
    } else if (ev.type === 'red' && ev.playerId) {
      const p = players.find((x) => x.id === ev.playerId);
      if (p) {
        p.stats.redCards++;
        p.suspendedMatches = (p.suspendedMatches ?? 0) + 2;
        p.suspensionReason = 'red';
        if (p.clubId === userClub.id) {
          newNews.push({
            id: `news-rban-${p.id}-s${state.season}-w${state.week}`,
            week: state.week,
            season: state.season,
            category: 'Board',
            title: `Red Card Ban: ${p.name} suspended 2 matches`,
            body: `Following his dismissal against ${oppClub.name}, ${p.name} has received a two-match suspension.`,
            read: false,
            playerId: p.id,
            impact: '2m ban',
          });
        }
      }
    } else if (ev.type === 'injury' && ev.playerId && ev.teamId === userClub.id && !cheats.injuryImmunity) {
      const p = players.find((x) => x.id === ev.playerId);
      if (p && !p.injury) {
        const inj = pick(INJURIES);
        const weeks = Math.max(1, randInt(inj.weeks[0], inj.weeks[1]) - (state.facilities.medical.level >= 4 ? 1 : 0));
        p.injury = { type: inj.type, weeksRemaining: weeks, severity: inj.severity };
        newNews.push({
          id: `news-inj-${p.id}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Injury',
          title: `${p.name} ruled out for ${weeks} week${weeks > 1 ? 's' : ''}`,
          body: `Scans confirmed a ${inj.type.toLowerCase()} suffered against ${oppClub.name}. ${state.facilities.medical.name} has begun rehabilitation.`,
          read: false,
          playerId: p.id,
          impact: `${weeks}w out`,
        });
      }
    }
  }

  // Broadsheet Newspaper Match Report (#22)
  const userLeagueTitle = LEAGUES[state.userLeagueId ?? userClub.leagueId ?? 'eng-1']?.name ?? 'League';
  newNews.push(
    buildBroadsheetMatchReport({
      id: `news-match-s${state.season}-w${state.week}`,
      season: state.season,
      week: state.week,
      userClub,
      oppClub,
      userHome,
      competitionTitle: userMatchResult.cupName ?? userLeagueTitle,
      result: userMatchResult,
      managerName: state.managerName,
    }),
  );

  // Simulate all other league fixtures
  for (const fix of weekFixtures) {
    if (fix.id === userMatchResult.fixtureId || fix.played) continue;
    const h = clubs.find((c) => c.id === fix.homeClubId);
    const a = clubs.find((c) => c.id === fix.awayClubId);
    if (!h || !a) continue;
    const res = simulateMatchFull({
      fixture: fix,
      homeClub: h,
      awayClub: a,
      players,
      userClubId: state.userClubId,
      tactics: state.tactics,
      stadiumCapacity: h.stadiumCapacity,
      medicalLevel: h.strength >= 84 ? 4 : h.strength >= 76 ? 3 : 2,
    });
    fixtures = fixtures.map((f) =>
      f.id === fix.id
        ? {
            ...f,
            played: true,
            result: {
              fixtureId: res.fixtureId,
              week: res.week,
              homeClubId: res.homeClubId,
              awayClubId: res.awayClubId,
              homeGoals: res.homeGoals,
              awayGoals: res.awayGoals,
              events: [],
              stats: { ...EMPTY_MATCH_STATS },
              playerRatings: {},
              attendance: 0,
              gateRevenue: 0,
            },
          }
        : f,
    );
    clubs = applyMatchResultToStandings(clubs, res);

    // Update AI players' stats using the actual eligible lineups & event participants (never unfiltered strongest XI)
    const { playedIds: hPlayedIds } = collectMatchParticipants(res, h.id, players);
    const { playedIds: aPlayedIds } = collectMatchParticipants(res, a.id, players);
    const aiMatchMins = res.wentToExtraTime ? 120 : 90;
    for (const ev of res.events) {
      if (ev.type === 'goal' && ev.playerId) {
        const scorer = players.find((p) => p.id === ev.playerId);
        if (scorer) {
          scorer.stats.goals++;
          scorer.breakoutMomentum = clamp(scorer.breakoutMomentum + 6, 0, 100);
        }
        if (ev.assistId || ev.assistName) {
          const as = ev.assistId
            ? players.find((p) => p.id === ev.assistId)
            : players.find((p) => p.name === ev.assistName && p.clubId === ev.teamId);
          if (as) as.stats.assists++;
        }
      } else if (ev.type === 'yellow' && ev.playerId) {
        const yp = players.find((x) => x.id === ev.playerId);
        if (yp) yp.stats.yellowCards++;
      } else if (ev.type === 'red' && ev.playerId) {
        const rp = players.find((x) => x.id === ev.playerId);
        if (rp) rp.stats.redCards++;
      }
    }
    const aiMotm = res.motmPlayerId ? players.find((p) => p.id === res.motmPlayerId) : undefined;
    if (aiMotm) aiMotm.stats.motm++;

    const applyAiAppearance = (playedIds: Set<string>, oppGoalsAllowed: number) => {
      for (const pid of playedIds) {
        const p = players.find((x) => x.id === pid);
        if (!p) continue;
        p.stats.appearances++;
        p.stats.minutesPlayed += aiMatchMins;
        if (oppGoalsAllowed === 0 && ['GK', 'CB', 'LB', 'RB'].includes(p.position)) {
          p.stats.cleanSheets++;
        }
        const r = typeof res.playerRatings[p.id] === 'number'
          ? res.playerRatings[p.id]
          : Number(clamp(6.55 + rand(-0.55, 1.05), 5.4, 9.2).toFixed(1));
        p.stats.ratingSum += r;
        p.stats.ratingCount++;
        p.form = [...p.form, r].slice(-5);
      }
    };
    applyAiAppearance(hPlayedIds, res.awayGoals);
    applyAiAppearance(aPlayedIds, res.homeGoals);
  }

  // Dynamic player development & Breakout Seasons (scaled meaningfully by facility level + coaching staff!)
  const preTraining = state.training ?? buildDefaultTrainingState(userClub.reputation);
  const preQuality = computeTrainingQuality(
    facilities.training.level,
    facilities.medical.level,
    preTraining.coaches,
    facilities.training.techEra,
    facilities.medical.techEra,
  );
  const trainingBonus = Math.max(0.55, preQuality.xpMultiplier);
  const academyMetrics = getAcademyFacilityMetrics(facilities, preTraining.coaches, userClub.reputation, state.scouts);
  const academyBonus = academyMetrics.xpMultiplier;
  const wkStaffFx = computeClubStaffEffects(preTraining.coaches);
  const delegation: ClubDelegation = state.delegation ?? {
    trainingMode: 'assisted',
    trainingPreset: 'balanced-fitness',
    scoutingMode: 'assisted',
    scoutingFocus: 'balanced',
    academyMode: 'assisted',
    academyPolicy: 'balanced',
  };

  // Head of Youth Development auto-management when academyMode === 'assisted'
  let autoPromotedCount = 0;
  if (delegation.academyMode === 'assisted') {
    const seniorMentors = players
      .filter((x) => x.clubId === userClub.id && !x.isYouthProspect && !x.loanedToClubId && x.age >= 24)
      .sort((a, b) => b.overall - a.overall);
    const posToDevFocus = (pos: Position): DevelopmentFocus => {
      if (pos === 'GK') return 'Goalkeeping';
      if (pos === 'CB') return 'Defending';
      if (pos === 'LB' || pos === 'RB') return 'Physical';
      if (pos === 'DM' || pos === 'CM') return 'Tactical';
      if (pos === 'AM') return 'Playmaking';
      if (pos === 'LW' || pos === 'RW') return 'Technical';
      return 'Finishing';
    };
    const promoThreshold =
      delegation.academyPolicy === 'fast-track'
        ? Math.max(60, userClub.strength - 13)
        : delegation.academyPolicy === 'patient'
          ? Math.max(66, userClub.strength - 6)
          : Math.max(63, userClub.strength - 10);

    for (const p of players) {
      if (p.clubId !== userClub.id || !p.isYouthProspect) continue;
      if (!p.developmentFocus || p.developmentFocus === 'Balanced') {
        p.developmentFocus = posToDevFocus(p.position);
      }
      if (!p.mentorId && seniorMentors.length > 0) {
        const samePos = seniorMentors.find((m) => m.position === p.position);
        const mentor = samePos ?? seniorMentors[0];
        if (mentor) p.mentorId = mentor.id;
      }
      if (p.overall >= promoThreshold && p.age >= (delegation.academyPolicy === 'fast-track' ? 17 : 18) && autoPromotedCount < 1) {
        const seniorCount = players.filter((x) => x.clubId === userClub.id && !x.isYouthProspect).length;
        if (seniorCount < 28) {
          p.isYouthProspect = false;
          p.isAcademyGraduate = true;
          p.academyGraduateClubId = userClub.id;
          p.academyPromotedSeason = state.season;
          p.wage = Math.max(8, p.wage + 4);
          autoPromotedCount++;
          newNews.push({
            id: `news-autopromo-${p.id}-s${state.season}-w${state.week}`,
            week: state.week,
            season: state.season,
            category: 'Youth',
            title: `HoYD promoted ${p.name} to the first team`,
            body: `Under your ${delegation.academyPolicy} academy policy, staff promoted ${p.name} (${p.overall} OVR, ${p.position}) into senior training.`,
            read: false,
            playerId: p.id,
            impact: 'Promoted',
          });
        }
      }
    }
  }

  for (const p of players) {
    if (p.clubId === null) continue;
    const isUser = p.clubId === userClub.id;
    const effPot = getEffectivePotential(p);
    const canGrow = p.overall < effPot && !cheats.freezeAttributes && !p.freezeAttributes;

    // Weekly XP progression here is strictly for Youth Academy prospects; senior players receive scaled training XP in the training tick below (prevents double-XP!).
    if (isUser && p.isYouthProspect && canGrow) {
      const mentorBonus = p.mentorId ? 1.35 : 1.0;
      const focusBonus = p.developmentFocus && p.developmentFocus !== 'Balanced' ? 1.15 : 1.0;
      // Clear pathway contrast: real match minutes (1.50x) > loan football (handled above ~1.32x) > unused academy (0.95x)
      const minutesBonus = playedIdsSet.has(p.id) || startersSet.has(p.id) ? 1.50 : 0.95;
      const facilityMult = academyBonus;
      const posCoachBonus = p.position === 'GK' ? wkStaffFx.gkXpMult : 1.0;
      const detMult = clamp(1 + (getPlayerDetailedAttributeMap(p).determination - 66) * 0.0032, 0.88, 1.12);
      const xpGain = randInt(5, 11) * mentorBonus * focusBonus * minutesBonus * facilityMult * posCoachBonus * detMult;
      p.xpProgress = (p.xpProgress ?? 0) + xpGain;

      // Youth academy standouts also build breakout momentum via U21 Coach training & mentoring
      if (p.age <= 20) {
        p.breakoutMomentum = clamp(p.breakoutMomentum + randInt(2, 5) * (p.mentorId ? 1.3 : 1) * wkStaffFx.youthBreakoutMult, 0, 100);
      }

      if (p.xpProgress >= 100) {
        p.xpProgress -= 100;
        const prevOvr = p.overall;
        p.overall = Math.min(effPot, p.overall + 1);
        const delta = p.overall - prevOvr;
        if (delta > 0) {
          p.attributes = nudgeAttributesForYouthFocus(p.attributes, delta, p.position, p.developmentFocus);
        }
        if (p.isYouthProspect && delta > 0) {
          const focusLabel = p.developmentFocus && p.developmentFocus !== 'Balanced' ? `${p.developmentFocus} (${getDevelopmentFocusHint(p.developmentFocus)})` : 'Balanced';
          newNews.push({
            id: `news-youth-up-${p.id}-s${state.season}-w${state.week}`,
            week: state.week,
            season: state.season,
            category: 'Youth',
            title: `Academy rise: ${p.name} climbs to ${p.overall} OVR`,
            body: `${p.name} (${p.age}, ${p.position}) responded strongly to ${focusLabel} training${p.mentorId ? ' and senior mentoring' : ''}.`,
            read: false,
            playerId: p.id,
            impact: `+1 OVR`,
          });
        }
      }
    }

    // Trigger Breakout Season event!
    if (!p.isBreakout && p.age <= 24 && p.breakoutMomentum >= 82 && Math.random() < (isUser ? 0.52 : 0.28)) {
      p.isBreakout = true;
      p.breakoutSeason = state.season;
      const boost = randInt(2, 3);
      p.potential = Math.min(97, Math.max(p.potential, p.overall + boost) + randInt(1, 3));
      p.overall = Math.min(p.potential, p.overall + boost);
      p.attributes = nudgeAttributes(p.attributes, boost, p.position);
      p.demandScore = clamp(p.demandScore + randInt(16, 26), 0, 100);
      const eligibleNew = getEligibleTraitsForPosition(p.position)
        .map((d) => d.id)
        .filter((t) => !p.traits.includes(t));
      const newTrait = eligibleNew.length > 0 ? pick(eligibleNew) : null;
      if (newTrait) p.traits.push(newTrait);

      const clubName = clubs.find((c) => c.id === p.clubId)?.name ?? 'Free Agent';
      newNews.push({
        id: `news-breakout-${p.id}-s${state.season}`,
        week: state.week,
        season: state.season,
        category: 'Breakout',
        title: `Breakout season: ${p.name} surges to ${p.overall} OVR`,
        body: `${p.name} (${clubName}) has exploded onto the scene, gaining +${boost} OVR${newTrait ? `, unlocking the ${newTrait} trait` : ''}, and driving a sharp spike in market demand.`,
        read: false,
        playerId: p.id,
        clubId: p.clubId ?? undefined,
        impact: `+${boost} OVR`,
        stats: [
          { label: 'Player OVR', value: `${p.overall} (${p.position})`, tone: 'emerald' },
          { label: 'Growth Surge', value: `+${boost} OVR`, tone: 'emerald' },
          { label: 'Potential', value: `${p.potential} POT`, tone: 'sky' },
          { label: 'Club', value: clubs.find((c) => c.id === p.clubId)?.shortName ?? 'Free', tone: 'amber' },
        ],
        actionTab: isUser ? 'tactics' : 'scouting',
        actionLabel: isUser ? 'Review Squad & XI' : 'Open Scouting Hub',
      });
    }

    // Dynamic Market Value Update
    p.prevMarketValue = p.marketValue;
    const posBaseline = getPositionRatingBaseline(p.position);
    const avgForm = p.form.length > 0 ? p.form.reduce((a, b) => a + b, 0) / p.form.length : posBaseline;
    const relForm = avgForm - posBaseline;
    const demandShift = relForm * 9 + (p.isBreakout ? 4 : 0) + rand(-3, 3);
    p.demandScore = Math.round(clamp(p.demandScore + demandShift * 0.45, 20, 99));
    const formMultiplier = clamp(0.95 + relForm * 0.14, 0.80, 1.28);
    const goalBonus = p.stats.goals * 0.015;
    const baseVal = estimateBaseValue(p.overall, p.age, p.potential, p.demandScore, p.isBreakout);
    const newVal = Number(Math.max(0.4, baseVal * formMultiplier * (1 + goalBonus)).toFixed(1));
    p.marketValue = newVal;
    p.valueHistory = [...p.valueHistory.slice(-7), { week: state.week, season: state.season, value: newVal }];
  }

  // Regional Scout Progress (scaled meaningfully by scout judging ability!)
  for (const sc of scouts) {
    const stillAssigned: string[] = [];
    for (const pid of sc.assignedPlayerIds) {
      const target = players.find((p) => p.id === pid);
      if (!target) continue;
      const gain = Math.max(
        10,
        Math.round((rand(16, 26) + (sc.judgingAbility - 65) * 0.55 + wkStaffFx.scoutIntelBonus * 0.4) * wkStaffFx.scoutSpeedMult),
      );
      target.scoutProgress = Math.min(100, target.scoutProgress + gain);
      if (target.scoutProgress >= 100) {
        sc.completedReports++;
        newNews.push({
          id: `news-scout-${target.id}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Transfer',
          title: `Scout report completed: ${target.name}`,
          body: `${sc.name} finalized the dossier on ${target.name} (${target.overall} OVR, ${target.potential} POT). Exact attributes and valuation are now unlocked.`,
          read: false,
          playerId: target.id,
          impact: `${target.overall} OVR`,
        });
      } else {
        stillAssigned.push(pid);
      }
    }
    sc.assignedPlayerIds = stillAssigned;
  }

  // Auto-fill idle scout assignments when Chief Scout delegation is active (overseas diaspora + zero-idle overflow)
  if (delegation.scoutingMode === 'assisted') {
    const clubMap = buildClubMap(clubs);
    const alreadyTracked = new Set(scouts.flatMap((s) => s.assignedPlayerIds));
    for (const sc of scouts) {
      fillScoutAutoAssignments(
        sc,
        players,
        userClub.id,
        clubMap,
        delegation.scoutingFocus,
        alreadyTracked,
      );
    }
  }

  // Incoming AI transfer bids:
  // 1. Strongly prioritize transfer-listed players with tier-matched buyers, wage/value flexibility & loan-to-buy fallbacks!
  const listedPool = players.filter(
    (p) =>
      p.clubId === userClub.id &&
      !p.isYouthProspect &&
      !p.loanedToClubId &&
      !p.loanedFromClubId &&
      p.transferListed &&
      !bids.some((b) => b.playerId === p.id && b.status === 'pending'),
  );
  const curSchedule = getTransferWindowSchedule(state.totalWeeks);
  const inFinalTwoWeeks =
    state.transferWindowOpen &&
    ((state.week >= Math.max(1, curSchedule.sumEnd - 1) && state.week <= curSchedule.sumEnd) ||
      (state.week >= Math.max(curSchedule.winStart, curSchedule.winEnd - 1) && state.week <= curSchedule.winEnd));

  if (state.transferWindowOpen && listedPool.length > 0) {
    const listedToPoll = [...listedPool]
      .sort((a, b) => {
        const aWeeks = state.week - (a.transferListedWeek ?? state.week);
        const bWeeks = state.week - (b.transferListedWeek ?? state.week);
        return bWeeks - aWeeks || Math.random() - 0.5;
      })
      .slice(0, 2);
    let listedBidsAdded = 0;
    for (const target of listedToPoll) {
      if (listedBidsAdded >= 2) break;
      const askRatio = (target.customAskingPrice ?? target.marketValue) / Math.max(0.5, target.marketValue);
      const weeksListed = Math.max(0, state.week - (target.transferListedWeek ?? state.week));
      const baseChance = clamp(0.68 + (weeksListed >= 3 ? 0.14 : 0) + (askRatio < 0.85 ? 0.16 : 0) - (askRatio > 1.2 ? 0.35 : 0), 0.25, 0.94);
      if (Math.random() > baseChance) continue;

      const generated = generateIncomingListedBid({
        player: target,
        userClub,
        clubs,
        existingBids: bids,
        season: state.season,
        week: state.week,
        allowLoanFallback: inFinalTwoWeeks,
        weeksListed,
      });
      if (generated) {
        bids = [generated.bid, ...bids];
        newNews.push(generated.news);
        listedBidsAdded++;
      }
    }
  }

  // 2. Organic incoming bids for standout, breakout, or high-potential non-listed players
  const eligibleOrganic = players.filter(
    (p) =>
      p.clubId === userClub.id &&
      !p.isYouthProspect &&
      !p.loanedToClubId &&
      !p.loanedFromClubId &&
      !p.transferListed &&
      (p.isBreakout || p.demandScore >= 64 || (p.age <= 24 && p.potential >= userClub.strength + 4) || p.overall >= userClub.strength + 1) &&
      !bids.some((b) => b.playerId === p.id && b.status === 'pending'),
  );
  if (state.transferWindowOpen && eligibleOrganic.length > 0 && Math.random() < 0.45) {
    const target = weightedPick(eligibleOrganic, (p) => (p.isBreakout ? 2.6 : p.overall / 40)) ?? eligibleOrganic[0];
    const buyers = clubs.filter(
      (c) => c.id !== userClub.id && !c.isGuestEuroClub && c.reputation >= userClub.reputation - 12 && c.budget >= Math.max(4, target.marketValue * 0.78),
    );
    if (buyers.length > 0) {
      const buyer = weightedPick(buyers, (c) => c.reputation + (c.reputation > userClub.reputation ? 24 : 0)) ?? pick(buyers);
      const offer = Number((target.marketValue * rand(1.02, 1.28)).toFixed(1));
      const newBid: TransferBid = {
        id: `bid-in-${target.id}-s${state.season}-w${state.week}`,
        direction: 'incoming',
        playerId: target.id,
        playerName: target.name,
        fromClubId: buyer.id,
        toClubId: userClub.id,
        amount: offer,
        status: 'pending',
        week: state.week,
        message: `${buyer.name} submitted a formal €${offer.toFixed(1)}M offer for ${target.name}${buyer.reputation > userClub.reputation ? ' (higher-reputation club).' : '.'}`,
      };
      bids = [newBid, ...bids];
      newNews.push({
        id: `news-bid-${newBid.id}`,
        week: state.week,
        season: state.season,
        category: 'Transfer',
        title: `Incoming bid: ${buyer.name} offers €${offer.toFixed(1)}M for ${target.name}`,
        body: `${buyer.name} are pushing to sign ${target.name}. Review the offer in Transfers to accept, counter, or reject${buyer.reputation > userClub.reputation ? ' (rejecting may unsettle the player).' : '.'}`,
        read: false,
        playerId: target.id,
        clubId: buyer.id,
        impact: `€${offer.toFixed(1)}M`,
        stats: [
          { label: 'Offer Fee', value: `€${offer.toFixed(1)}M`, tone: 'emerald' },
          { label: 'Market Value', value: `€${target.marketValue.toFixed(1)}M`, tone: 'sky' },
          { label: 'Wage', value: `€${target.wage}k/wk`, tone: 'amber' },
          { label: 'Buyer', value: buyer.shortName, tone: 'sky' },
        ],
      });
    }
  }

  // ACTIVE AI-TO-AI TRANSFER MARKET (keeps leagues evolving across seasons!)
  let aiTransfersDone = 0;
  if (state.transferWindowOpen) {
    const aiBuyers = clubs
      .filter((c) => c.id !== userClub.id && c.budget >= 8 && Math.random() < 0.34)
      .sort((a, b) => b.budget - a.budget)
      .slice(0, 6);
    for (const buyer of aiBuyers) {
      if (aiTransfersDone >= 3) break;
      const buyerSquad = players.filter((p) => p.clubId === buyer.id && !p.isYouthProspect);
      if (buyerSquad.length >= 22) continue;
      // Build live seller counts so AI-to-AI transfers never strip an AI club below 18 seniors / 2 GKs
      const sellerSeniorCount = new Map<string, number>();
      const sellerGkCount = new Map<string, number>();
      for (const pl of players) {
        if (!pl.clubId || pl.isYouthProspect) continue;
        sellerSeniorCount.set(pl.clubId, (sellerSeniorCount.get(pl.clubId) ?? 0) + 1);
        if (pl.position === 'GK') sellerGkCount.set(pl.clubId, (sellerGkCount.get(pl.clubId) ?? 0) + 1);
      }
      // Find a position where buyer is thin or wants an upgrade (never poach players with a Bosman pre-contract!)
      const targetPool = players.filter((p) => {
        if (
          p.clubId === buyer.id ||
          p.clubId === userClub.id ||
          p.isYouthProspect ||
          p.loanedToClubId ||
          p.loanedFromClubId ||
          p.preContractAgreement
        ) {
          return false;
        }
        if (p.clubId !== null) {
          if ((sellerSeniorCount.get(p.clubId) ?? 0) <= 18) return false;
          if (p.position === 'GK' && (sellerGkCount.get(p.clubId) ?? 0) <= 2) return false;
        }
        return (
          p.overall >= Math.max(60, buyer.strength - 6) &&
          p.overall <= buyer.strength + 8 &&
          p.marketValue <= buyer.budget * 0.85 &&
          (p.clubId === null || p.marketValue >= 2.5)
        );
      });
      if (targetPool.length === 0) continue;
      const sellerPick = weightedPick(targetPool, (p) => (p.clubId === null ? 2.5 : p.age <= 26 ? 1.8 : 0.9) * (p.overall >= buyer.strength ? 2.0 : 1.0));
      if (!sellerPick) continue;
      const wasFreeAgent = sellerPick.clubId === null;
      const fee = wasFreeAgent ? 0 : Number((sellerPick.marketValue * rand(0.92, 1.15)).toFixed(1));
      if (buyer.budget < fee) continue;
      const oldClub = sellerPick.clubId ? clubs.find((c) => c.id === sellerPick.clubId) : undefined;
      // Execute transfer and clear old club clauses/unrest flags
      sellerPick.clubId = buyer.id;
      sellerPick.contractYears = randInt(3, 5);
      sellerPick.preContractAgreement = null;
      if (wasFreeAgent || sellerPick.marketValue <= 0) {
        sellerPick.marketValue = estimateBaseValue(
          sellerPick.overall,
          sellerPick.age,
          sellerPick.potential,
          sellerPick.demandScore,
          sellerPick.isBreakout,
        );
        sellerPick.wage = Math.max(8, Math.round(estimateWage(sellerPick.overall, sellerPick.age)));
      }
      sellerPick.transferListed = false;
      sellerPick.shortlisted = false;
      sellerPick.transferUnrest = undefined;
      sellerPick.addOnClause = null;
      sellerPick.sellOnClause = null;
      sellerPick.playingTimeHappiness = 'Happy';
      clubs = clubs.map((c) => {
        if (c.id === buyer.id) {
          const boost = sellerPick.overall > c.strength ? 0.45 : 0.15;
          return { ...c, budget: Number(Math.max(0, c.budget - fee).toFixed(1)), strength: Math.min(93, Number((c.strength + boost).toFixed(1))) };
        }
        if (oldClub && c.id === oldClub.id) {
          return { ...c, budget: Number((c.budget + fee).toFixed(1)) };
        }
        return c;
      });
      aiTransfersDone++;
      if (fee >= 22 || sellerPick.overall >= 81) {
        newNews.push({
          id: `news-ai-tr-${sellerPick.id}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Transfer',
          title: `Done Deal: ${sellerPick.name} joins ${buyer.name}${fee > 0 ? ` (€${fee.toFixed(1)}M)` : ' (Free)'}`,
          body: `${buyer.name} strengthened their squad by signing ${sellerPick.age}-year-old ${sellerPick.position} ${sellerPick.name} (${sellerPick.overall} OVR)${oldClub ? ` from ${oldClub.name}` : ' on a free transfer'}.`,
          read: false,
          playerId: sellerPick.id,
          clubId: buyer.id,
          impact: fee > 0 ? `€${fee.toFixed(1)}M` : 'FREE',
          stats: [
            { label: 'Transfer Fee', value: fee > 0 ? `€${fee.toFixed(1)}M` : 'Free', tone: fee > 0 ? 'amber' : 'emerald' },
            { label: 'Wage', value: `€${sellerPick.wage}k/wk`, tone: 'sky' },
            { label: 'Player OVR', value: `${sellerPick.overall} (${sellerPick.position})`, tone: 'emerald' },
            { label: 'Route', value: `${oldClub ? oldClub.shortName : 'Free'} → ${buyer.shortName}`, tone: 'sky' },
          ],
          details: [
            `Deal Summary: ${buyer.name} completed the ${fee > 0 ? `€${fee.toFixed(1)}M` : 'free'} acquisition of ${sellerPick.name} (${sellerPick.age} yrs, ${sellerPick.position}, ${sellerPick.overall} OVR)${oldClub ? ` from ${oldClub.name}` : ' from Free Agency'}.`,
            `Wage Commitment: New contract estimated at €${sellerPick.wage}k/wk on the buyer's payroll${oldClub ? `, freeing space at ${oldClub.name}` : ''}.`,
            `Buyer & Seller: ${oldClub?.name ?? 'Free Agency'} → ${buyer.name}.`,
          ],
        });
      }
    }
  }

  // PROACTIVE AI CONTRACT RENEWALS: Lock down core stars, top-2 GKs & high-potential U23s before Bosman opens
  let aiContractCatchUpDone = Boolean(state.aiContractCatchUpDone);
  const existingNewsIds = new Set([...state.news, ...newNews].map((n) => n.id));
  const needsCatchUp = !aiContractCatchUpDone && computeAiOneYearRatio(players, userClub.id) >= AI_CONTRACT_BACKLOG_THRESHOLD;
  if (needsCatchUp) {
    const catchUpRes = runAiContractRenewals({
      players,
      clubs,
      userClubId: userClub.id,
      season: state.season,
      week: state.week,
      totalWeeks: state.totalWeeks,
      mode: 'catch-up',
      existingNewsIds,
      maxNewsItems: 1,
    });
    players = catchUpRes.players;
    newNews.push(...catchUpRes.newsItems);
    aiContractCatchUpDone = true;
  } else {
    aiContractCatchUpDone = true;
    const midRes = runAiContractRenewals({
      players,
      clubs,
      userClubId: userClub.id,
      season: state.season,
      week: state.week,
      totalWeeks: state.totalWeeks,
      mode: 'mid-season',
      existingNewsIds,
      maxNewsItems: 2,
    });
    players = midRes.players;
    newNews.push(...midRes.newsItems);
  }

  // BOSMAN PRE-CONTRACT PRESSURE: During the final 6 months, AI clubs approach unrenewed expiring user stars!
  if (isBosmanWindowOpen({ week: state.week, totalWeeks: state.totalWeeks })) {
    const expiringUserStars = players.filter(
      (p) =>
        p.clubId === userClub.id &&
        !p.isYouthProspect &&
        !p.loanedFromClubId &&
        p.contractYears <= 1 &&
        !p.preContractAgreement &&
        p.overall >= 74,
    );
    let bosmanApproaches = 0;
    for (const star of expiringUserStars) {
      if (bosmanApproaches >= 1) break;
      const chance = star.morale >= 85 ? 0.022 : star.morale >= 72 ? 0.048 : 0.075;
      if (Math.random() >= chance) continue;
      const suitors = clubs
        .filter(
          (c) =>
            c.id !== userClub.id &&
            c.reputation >= Math.max(60, userClub.reputation - 8) &&
            c.budget >= Math.max(2.0, star.marketValue * 0.12),
        )
        .sort((a, b) => b.reputation - a.reputation);
      const suitor = suitors.length > 0 ? pick(suitors.slice(0, 8)) : undefined;
      if (!suitor) continue;
      const bonus = Number(Math.max(0.5, star.marketValue * 0.1).toFixed(1));
      const newWage = Math.max(star.wage + 8, Math.round(estimateWage(star.overall, star.age) * 1.1));
      const years = star.age >= 31 ? 2 : 4;
      star.preContractAgreement = {
        toClubId: suitor.id,
        toClubName: suitor.name,
        wage: newWage,
        years,
        signingBonus: bonus,
        effectiveSeason: state.season + 1,
      };
      clubs = clubs.map((c) =>
        c.id === suitor.id ? { ...c, budget: Number(Math.max(0, c.budget - bonus).toFixed(1)) } : c,
      );
      bosmanApproaches++;
      newNews.push({
        id: `news-bosman-out-${star.id}-s${state.season}-w${state.week}`,
        week: state.week,
        season: state.season,
        category: 'Transfer',
        title: `Bosman Blow: ${star.name} agrees pre-contract with ${suitor.name}!`,
        body: `With his contract entering its final months, ${star.name} (${star.overall} OVR) signed a free pre-contract with ${suitor.name} (€${newWage}k/wk) and will depart on July 1 at season's end.`,
        read: false,
        playerId: star.id,
        clubId: suitor.id,
        impact: 'Leaves Jul 1',
      });
    }
  }

  // Stadium & Facility Construction Queue
  if (activeConstruction) {
    activeConstruction.weeksRemaining -= 1;
    if (activeConstruction.weeksRemaining <= 0) {
      const key = activeConstruction.facilityKey;
      const fac = { ...facilities[key] };
      const worldEra = getWorldTechEra(state.season);
      const isModernizeOnly = activeConstruction.targetLevel === fac.level && (activeConstruction.targetTechEra ?? worldEra) > (fac.techEra ?? 1);
      fac.level = activeConstruction.targetLevel;
      fac.techEra = Math.max(fac.techEra ?? 1, activeConstruction.targetTechEra ?? worldEra);
      fac.lastUpgradedSeason = state.season;
      fac.downgradedWarning = false;
      fac.upgradeCost = Math.round(fac.upgradeCost * (isModernizeOnly ? 1.18 : 1.52));
      fac.upgradeWeeks = Math.min(7, fac.upgradeWeeks + (isModernizeOnly ? 0 : 1));
      fac.upkeepPerWeek = Math.round(fac.upkeepPerWeek * (isModernizeOnly ? 1.14 : 1.28));

      let updatedCap = userClub.stadiumCapacity;
      if (key === 'stadium' && !isModernizeOnly) {
        const capacityGain = [0, 0, 8000, 10000, 12000, 13000][fac.level] ?? 9000;
        clubs = clubs.map((c) => (c.id === userClub.id ? { ...c, stadiumCapacity: c.stadiumCapacity + capacityGain } : c));
        updatedCap = (clubs.find((c) => c.id === userClub.id)?.stadiumCapacity ?? userClub.stadiumCapacity);
      }
      fac.benefitLabel = formatFacilityBenefitLabel(fac, key === 'stadium' ? updatedCap : undefined);
      facilities[key] = fac;
      const eraMeta = getTechEraMeta(fac.techEra);
      newNews.push({
        id: `news-fac-${key}-s${state.season}-w${state.week}`,
        week: state.week,
        season: state.season,
        category: 'Stadium',
        title: isModernizeOnly
          ? `${fac.name} modernized to ${eraMeta.shortLabel} (${eraMeta.label})`
          : `${fac.name} upgraded to Level ${fac.level} (${eraMeta.shortLabel})`,
        body: `Construction is complete. Club infrastructure now delivers: ${fac.benefitLabel}.`,
        read: false,
        impact: isModernizeOnly ? eraMeta.shortLabel : `Lv ${fac.level} · ${eraMeta.shortLabel}`,
      });
      activeConstruction = null;
    }
  }

  // Resolve scheduled AI Domestic Cup & European Competition rounds (leave user's tie playable on Matchday!)
  const cupResolution = resolveCupRoundsForWeek(state.cups ?? [], clubs, state.week, userClub.id, true);
  const updatedCups = cupResolution.cups;
  const nextTrophiesWon = [
    ...(state.trophiesWon ?? []),
    ...cupResolution.trophiesWon.map((tw) => ({ season: state.season, ...tw })),
  ];
  for (const cn of cupResolution.newsItems) {
    newNews.push({
      id: `news-cup-s${state.season}-w${state.week}-${Math.floor(Math.random() * 99999)}`,
      week: state.week,
      season: state.season,
      category: 'Match',
      title: cn.title,
      body: cn.body,
      read: false,
      impact: cn.impact,
    });
  }

  // Weekly Financial Tick with Sponsors, Country-Scaled Broadcast, Matchday, Wages, Ops Overhead, Debt Interest & FFP
  const userLeagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';
  const userLeagueDef = LEAGUES[userLeagueId];
  const isD1 = userLeagueDef.division === 1;
  const sponsorIncome = Number((
    getTotalWeeklySponsorIncome(state.sponsors) ||
    (isD1 ? 0.14 : 0.06) + facilities.commercial.level * (isD1 ? 0.08 : 0.03)
  ).toFixed(2));
  const tvIncome = getLeagueWeeklyBroadcastM(userClub, userLeagueId);
  const gateIncome = Number((userHome ? userMatchResult.gateRevenue * facImpact.stadiumRevenueMult : 0).toFixed(2));
  const cupPrize = Number(cupResolution.userPrizeM.toFixed(2));
  const weeklyIncome = Number((sponsorIncome + tvIncome + gateIncome + cupPrize).toFixed(2));

  // Match getClubWeeklyWageK exactly (excludes youth prospects, respects loaned-in/out split, includes coaching staff wages)
  const wageTotal = Number((getClubWeeklyWageK(players, userClub.id, state.training?.coaches ?? []) / 1000).toFixed(2));
  const upkeepTotal = Number((Object.values(facilities).reduce((sum, f) => sum + f.upkeepPerWeek, 0) / 1000).toFixed(2));
  // Non-player club operating overhead (matchday staffing, travel, admin, youth ops, taxes)
  const opsOverhead = Number(((sponsorIncome + tvIncome + gateIncome) * 0.14).toFixed(2));
  const prevDeferred = Math.max(0, state.deferredObligations ?? 0);
  const installmentPayment = prevDeferred > 0 ? Number(Math.min(prevDeferred, Math.max(0.25, prevDeferred * 0.08)).toFixed(2)) : 0;
  const nextDeferredObligations = Number(Math.max(0, prevDeferred - installmentPayment).toFixed(2));
  const debtInterest = state.cashBalance < 0 ? Number((Math.abs(state.cashBalance) * 0.012).toFixed(2)) : 0;
  const weeklyExpenses = Number((wageTotal + upkeepTotal + opsOverhead + installmentPayment + debtInterest + addOnPayoutTotal).toFixed(2));

  const cashBalance = Number((state.cashBalance + weeklyIncome - weeklyExpenses).toFixed(2));
  const rawTransferBudget = state.transferBudget + (weeklyIncome - weeklyExpenses) * 0.35;
  const budgetCapWeekly = Math.max(0, cashBalance + 18);
  const transferBudget = Number(clamp(rawTransferBudget, 0, budgetCapWeekly).toFixed(2));

  const ffpCheck = calculateFfpStatus(
    { ...state, cashBalance },
    userClub,
    players.filter((p) => p.clubId === userClub.id && !p.isYouthProspect),
  );
  const nextFfpWeeks = ffpCheck.embargoActive ? (state.ffpViolationWeeks ?? 0) + 1 : 0;
  if (ffpCheck.embargoActive && (state.ffpViolationWeeks ?? 0) === 0) {
    newNews.push({
      id: `news-ffp-s${state.season}-w${state.week}`,
      week: state.week,
      season: state.season,
      category: 'Board',
      title: 'TRANSFER EMBARGO: FFP / Debt Alert',
      body: ffpCheck.reason,
      read: false,
      impact: 'Embargo',
    });
  }

  // Expectation-adjusted Morale, Board Confidence, Fan Support & Dynamic Media Pressure
  const expShifts = computeExpectationAdjustedShifts({
    userGoals,
    oppGoals,
    userStrength: userClub.strength,
    oppStrength: oppClub.strength,
    userHome,
  });
  const moraleShift = expShifts.moraleShift;
  const boardShift = expShifts.boardShift - (userGoals < oppGoals && ffpCheck.embargoActive ? 1 : 0);
  const fanShift = expShifts.fanShift;
  const pressureShift = expShifts.pressureShift;

  const squadMorale = clamp(state.squadMorale + moraleShift, 25, 100);
  const boardConfidence = clamp(state.boardConfidence + boardShift, 5, 100);
  const fanSupport = clamp(state.fanSupport + fanShift, 20, 100);
  const mediaPressure = clamp(Math.round((state.mediaPressure ?? 38) + pressureShift), 5, 98);

  // Sync user players morale slightly
  players = players.map((p) =>
    p.clubId === userClub.id ? { ...p, morale: clamp(p.morale + Math.round(moraleShift * 0.7), 35, 100) } : p,
  );

  // Update Board Objectives strictly within user's own division
  const leagueClubs = clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === userLeagueId);
  const table = getSortedStandings(leagueClubs);
  const userRank = table.findIndex((c) => c.id === userClub.id) + 1;
  const leagueSize = table.length || 12;
  const updatedUserClub = table.find((c) => c.id === userClub.id) ?? userClub;
  const userGD = updatedUserClub.goalsFor - updatedUserClub.goalsAgainst;

  const boardObjectives: BoardObjective[] = state.boardObjectives.map((obj) => {
    if (obj.id === 'obj-league') {
      const targetNum = parseInt(obj.targetLabel.replace(/\D/g, ''), 10) || 6;
      const onTrack = userRank <= targetNum;
      return {
        ...obj,
        currentLabel: `${ordinal(userRank)} / ${leagueSize}`,
        progress: clamp(Math.round(((leagueSize - userRank) / Math.max(1, leagueSize - targetNum)) * 100), 10, 100),
        status: state.week >= state.totalWeeks ? (onTrack ? 'Achieved' : 'Failed') : onTrack ? 'On Track' : 'At Risk',
      };
    }
    if (obj.id === 'obj-gd') {
      const targetGD = parseInt(obj.targetLabel.replace(/[^\d-]/g, ''), 10) || 0;
      const ok = userGD >= targetGD;
      return {
        ...obj,
        currentLabel: `${userGD >= 0 ? '+' : ''}${userGD} GD`,
        progress: clamp(Math.round(((userGD + 20) / Math.max(1, targetGD + 20)) * 100), 5, 100),
        status: state.week >= state.totalWeeks ? (ok ? 'Achieved' : 'Failed') : ok ? 'On Track' : 'At Risk',
      };
    }
    if (obj.id === 'obj-youth') {
      const promoted = state.promotedYouthCount + autoPromotedCount;
      const ok = promoted >= 2;
      return {
        ...obj,
        currentLabel: `${promoted} promoted`,
        progress: clamp(promoted * 50, 0, 100),
        status: ok ? 'Achieved' : state.week >= state.totalWeeks ? 'Failed' : 'On Track',
      };
    }
    if (obj.id === 'obj-finance') {
      const ok = cashBalance >= 0;
      return {
        ...obj,
        currentLabel: `€${cashBalance.toFixed(1)}M`,
        progress: ok ? 100 : 20,
        status: ok ? 'On Track' : 'At Risk',
      };
    }
    return obj;
  });

  // Advance week or end season (proportional transfer & Bosman windows via single source of truth)
  const isSeasonEnd = state.week >= state.totalWeeks;
  const nextWeek = isSeasonEnd ? state.totalWeeks : state.week + 1;
  const windowSchedule = getTransferWindowSchedule(state.totalWeeks);
  const { sumEnd, bosmanOpenWeek, winStart, winEnd } = windowSchedule;
  const transferWindowOpen = nextWeek <= sumEnd || (nextWeek >= winStart && nextWeek <= winEnd);
  const deadlineDayActive = !isSeasonEnd && (nextWeek === sumEnd || nextWeek === winEnd);

  // Expire all pending incoming offers whenever the transfer window is closed
  if (!transferWindowOpen) {
    const expiry = expirePendingIncomingBids(bids, state.season, nextWeek);
    if (expiry.expiredCount > 0) {
      bids = expiry.bids;
      if (expiry.newsItem) newNews.push(expiry.newsItem);
    }
  }

  // Transfer & Bosman window alerts (fires ONCE per transition key as both Inbox/News and Dashboard banner)
  const alertsSent = { ...(state.transferWindowAlertsSent ?? {}) };
  let activeWindowAlert: WindowAlert | null = null;
  if (!isSeasonEnd) {
    const pushAlert = (alert: WindowAlert, newsItem: NewsItem) => {
      if (alertsSent[alert.key]) return;
      alertsSent[alert.key] = true;
      activeWindowAlert = alert;
      newNews.push(newsItem);
    };

    if (nextWeek === 1) {
      const openPack = buildWindowOpenAlert('summer', state.season, state.totalWeeks);
      pushAlert(openPack.alert, openPack.news);
    }
    if (nextWeek === sumEnd) {
      const key = `S${state.season}-summer-deadline`;
      const title = 'Deadline Week — Final Week of Summer Window';
      const body = `Final Week — Pending offers expire when the window shuts after Week ${sumEnd}. Complete outgoing sales, bids, and loan deals now.`;
      pushAlert(
        {
          key,
          kind: 'deadline-warning',
          season: state.season,
          week: nextWeek,
          title,
          body,
          ctaLabel: 'Open Transfers',
          ctaTarget: 'market',
          weeksRemaining: 1,
        },
        {
          id: `news-win-${key}`,
          week: nextWeek,
          season: state.season,
          category: 'Transfer',
          title,
          body,
          read: false,
          impact: '1 Week Left',
        },
      );
    }
    if (nextWeek === sumEnd + 1) {
      const key = `S${state.season}-summer-closed`;
      const title = 'Summer Transfer Window Closed';
      const body = `Permanent transfers and club-to-club loans are now paused until the Winter window opens in Week ${winStart}. Free agents remain available to sign.`;
      pushAlert(
        {
          key,
          kind: 'window-closed',
          season: state.season,
          week: nextWeek,
          title,
          body,
          ctaLabel: 'Open Transfer Market',
          ctaTarget: 'market',
        },
        {
          id: `news-win-${key}`,
          week: nextWeek,
          season: state.season,
          category: 'Transfer',
          title,
          body,
          read: false,
          impact: 'Window Closed',
        },
      );
    }
    if (nextWeek === bosmanOpenWeek) {
      const key = `S${state.season}-bosman-open`;
      const bosmanCtx = { week: nextWeek, totalWeeks: state.totalWeeks, userClubId: userClub.id };
      const atRiskPlayers = players
        .filter((p) => p.clubId === userClub.id && isPlayerBosmanEligible(p, bosmanCtx, true))
        .sort((a, b) => b.overall - a.overall);
      const atRiskCount = atRiskPlayers.length;
      const topNames = atRiskPlayers.slice(0, 3).map((p) => p.name).join(', ');
      const title = 'Bosman Pre-Contract Window Open';
      const riskNote =
        atRiskCount > 0
          ? ` ${atRiskCount} of your players ${atRiskCount === 1 ? 'is' : 'are'} unprotected — renew soon (${topNames}${atRiskCount > 3 ? ` +${atRiskCount - 3} more` : ''}).`
          : ' None of your current senior players are unprotected.';
      const body = `Players in the final 6 months of their contracts are now eligible for free summer pre-contract agreements.${riskNote}`;
      pushAlert(
        {
          key,
          kind: 'bosman-open',
          season: state.season,
          week: nextWeek,
          title,
          body,
          ctaLabel: 'Browse Bosman Targets',
          ctaTarget: 'bosman',
          atRiskCount,
        },
        {
          id: `news-win-${key}`,
          week: nextWeek,
          season: state.season,
          category: 'Transfer',
          title,
          body,
          read: false,
          impact: atRiskCount > 0 ? `${atRiskCount} At Risk` : 'Bosman Open',
        },
      );
    }
    if (nextWeek === winStart) {
      const openPack = buildWindowOpenAlert('winter', state.season, state.totalWeeks);
      pushAlert(openPack.alert, openPack.news);
    }
    if (nextWeek === winEnd) {
      const key = `S${state.season}-winter-deadline`;
      const title = 'Deadline Week — Final Week of Winter Window';
      const body = `Final Week — Pending offers expire when the window shuts after Week ${winEnd}. Complete late signings, bids, and loan deals now.`;
      pushAlert(
        {
          key,
          kind: 'deadline-warning',
          season: state.season,
          week: nextWeek,
          title,
          body,
          ctaLabel: 'Open Transfers',
          ctaTarget: 'market',
          weeksRemaining: 1,
        },
        {
          id: `news-win-${key}`,
          week: nextWeek,
          season: state.season,
          category: 'Transfer',
          title,
          body,
          read: false,
          impact: '1 Week Left',
        },
      );
    }
    if (nextWeek === winEnd + 1) {
      const key = `S${state.season}-winter-closed`;
      const title = 'Winter Transfer Window Closed';
      const body = `The mid-season transfer window has shut. Permanent transfers and loans resume in Week 1 of Season ${state.season + 1} (Summer window). Free agents and Bosman talks remain available.`;
      pushAlert(
        {
          key,
          kind: 'window-closed',
          season: state.season,
          week: nextWeek,
          title,
          body,
          ctaLabel: 'Browse Bosman Targets',
          ctaTarget: 'bosman',
        },
        {
          id: `news-win-${key}`,
          week: nextWeek,
          season: state.season,
          category: 'Transfer',
          title,
          body,
          read: false,
          impact: 'Window Closed',
        },
      );
    }
  }

  // International Break Simulation (weeks 6, 16, 28)
  let nextIntlBreaks = [...(state.internationalBreaks ?? [])];
  if (!isSeasonEnd && (nextWeek === 6 || nextWeek === 16 || nextWeek === 28) && nextWeek < state.totalWeeks) {
    const report = simulateInternationalBreak(state.season, nextWeek, userClub.id, players, cheats.injuryImmunity);
    nextIntlBreaks = [report, ...nextIntlBreaks].slice(0, 12);
    for (const callup of report.calledUpPlayers) {
      if (callup.injured) {
        const target = players.find((x) => x.id === callup.playerId);
        if (target && !target.injury) {
          target.injury = { type: 'International Duty Knock', weeksRemaining: 1, severity: 'Minor' };
        }
      }
    }
    const goalsTotal = report.calledUpPlayers.reduce((s, x) => s + x.goals, 0);
    const assistsTotal = report.calledUpPlayers.reduce((s, x) => s + (x.assists ?? 0), 0);
    const nationsSet = new Set(report.calledUpPlayers.map((x) => x.nationality));
    const callupDetails =
      report.calledUpPlayers.length === 0
        ? ['No senior players received national-team call-ups during this window.']
        : report.calledUpPlayers.map((c) => {
            const parts: string[] = [];
            if (c.goals > 0) parts.push(`${c.goals} goal${c.goals === 1 ? '' : 's'}`);
            if ((c.assists ?? 0) > 0) parts.push(`${c.assists} assist${c.assists === 1 ? '' : 's'}`);
            const contrib = parts.length > 0 ? ` · ${parts.join(', ')}` : ' · No goal contributions';
            return `${c.name} (${c.nationality}) — Rating ${c.rating.toFixed(1)}${contrib}${c.injured ? ' · Returned with a minor knock' : ''}`;
          });
    const injTotal = report.calledUpPlayers.filter((x) => x.injured).length;
    newNews.push({
      id: `news-intl-s${state.season}-w${nextWeek}`,
      week: nextWeek,
      season: state.season,
      category: 'Match',
      headlineTag: 'International Duty',
      author: 'Club Performance & Medical Desk',
      title: `${report.label}: ${report.calledUpPlayers.length} called up`,
      body: report.summary,
      read: false,
      clubId: userClub.id,
      impact: 'Intl Break',
      stats: [
        { label: 'Called Up', value: `${report.calledUpPlayers.length} player${report.calledUpPlayers.length === 1 ? '' : 's'}`, tone: 'sky' },
        { label: 'Nations', value: String(nationsSet.size), tone: 'sky' },
        { label: 'Goals / Assists', value: `${goalsTotal}G · ${assistsTotal}A`, tone: goalsTotal + assistsTotal > 0 ? 'emerald' : 'amber' },
        { label: 'Knocks', value: injTotal > 0 ? `${injTotal} reported` : 'None', tone: injTotal > 0 ? 'rose' : 'emerald' },
      ],
      details: callupDetails,
      actionTab: 'tactics',
      actionLabel: 'Check Squad Fitness',
    });
  }

  // Mid-season AI Manager Movements (sackings & hires based on PPG deficit)
  let nextManagers = state.managers ? [...state.managers] : buildInitialManagers(clubs, userClub.id);
  let nextAiManagerMovements = [...(state.aiManagerMovements ?? [])];
  if (!isSeasonEnd && (nextWeek === 14 || nextWeek === 24)) {
    const moved = simulateAiManagerMovements({
      clubs,
      managers: nextManagers,
      userClubId: userClub.id,
      season: state.season,
      week: nextWeek,
      maxMoves: 2,
    });
    nextManagers = moved.managers;
    nextAiManagerMovements = [...moved.movements, ...nextAiManagerMovements].slice(0, 30);
    for (const mv of moved.movements) {
      newNews.push({
        id: `news-mgr-${mv.id}`,
        week: nextWeek,
        season: state.season,
        category: 'Board',
        title: `Managerial Change: ${mv.clubName} appoint ${mv.inManager}`,
        body: `${mv.clubName} parted ways with ${mv.outManager ?? 'their previous boss'} after disappointing league form and hired ${mv.inManager}.`,
        read: false,
        clubId: mv.clubId,
        impact: 'Sacked',
      });
    }
  }

  // Dynamic Press Conferences (+ Assistant Manager auto-handling when enabled)
  const nextPress = [...state.pressConferences];
  let adjMorale = squadMorale;
  let adjBoard = boardConfidence;
  let adjFan = fanSupport;
  let adjPressure = mediaPressure;
  if (!isSeasonEnd) {
    const nextFix = fixtures.find(
      (f) => f.week === nextWeek && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId),
    );
    const nextOppClub = nextFix
      ? clubs.find((c) => c.id === (nextFix.homeClubId === state.userClubId ? nextFix.awayClubId : nextFix.homeClubId))
      : oppClub;
    if (nextOppClub && !nextPress.some((x) => x.week === nextWeek && x.season === state.season)) {
      const injuredCount = players.filter((p) => p.clubId === userClub.id && !p.isYouthProspect && p.injury).length;
      const hotBreakout = players.find((p) => p.clubId === userClub.id && p.isBreakout);
      const topScorerUser = [...players].filter((p) => p.clubId === userClub.id && !p.isYouthProspect).sort((a, b) => b.stats.goals - a.stats.goals)[0];
      const pc = buildDynamicStoryPressConference({
        season: state.season,
        week: nextWeek,
        userClub: updatedUserClub,
        oppClub: nextOppClub,
        leagueRank: userRank,
        totalTeams: leagueSize,
        recentForm: updatedUserClub.form,
        injuredCount,
        topScorerName: topScorerUser && topScorerUser.stats.goals >= 2 ? topScorerUser.name : undefined,
        breakoutName: hotBreakout?.name,
        deadlineDay: deadlineDayActive,
      });

      if (delegation.assistantHandlesPress && pc.options.length > 0) {
        const balancedOpt = pc.options.find((o) => o.tone === 'Measured' || o.tone === 'Protective' || o.tone === 'Diplomatic') ?? pc.options[0];
        const pressEff = wkStaffFx.pressEffectiveness;
        pc.answered = true;
        pc.chosenOptionId = balancedOpt.id;
        adjMorale = clamp(adjMorale + Math.round(balancedOpt.moraleDelta * pressEff), 25, 100);
        adjBoard = clamp(adjBoard + Math.round(balancedOpt.boardDelta * pressEff), 5, 100);
        adjFan = clamp(adjFan + Math.round(balancedOpt.fanDelta * pressEff), 20, 100);
        adjPressure = clamp(adjPressure + Math.round((balancedOpt.pressureDelta ?? 0) * pressEff), 5, 98);
        newNews.push({
          id: `news-asst-pc-s${state.season}-w${nextWeek}`,
          week: nextWeek,
          season: state.season,
          category: 'Media',
          title: `Assistant handled press briefing (${pc.contextLabel})`,
          body: `Your Assistant Manager spoke calmly to ${pc.journalist} (${pc.outlet}): "${balancedOpt.label}" ${balancedOpt.mediaReaction}`,
          read: false,
          impact: 'Delegated',
        });
      }
      nextPress.unshift(pc);
    }
  }

  // When season ends, preview realistic job offers immediately based on projected reputation!
  const jobOffers = isSeasonEnd
    ? (() => {
        const expectedRank = [...leagueClubs].sort((a, b) => b.strength - a.strength).findIndex((c) => c.id === userClub.id) + 1;
        const projDelta = computeRepDelta(userLeagueDef.division, userRank, expectedRank, leagueSize);
        const projRep = clamp((state.managerReputation ?? 34) + projDelta, 15, 99);
        return buildJobOffers(clubs, userClub.id, projRep, state.season);
      })()
    : state.jobOffers ?? [];

  // Execute Weekly Team & Individual Training (real attribute XP, familiarity, cohesion, fitness, sharpness & injury risk!)
  let training: TrainingState = state.training ?? buildDefaultTrainingState(userClub.reputation);

  // Assistant Manager auto-management when trainingMode === 'assisted'
  if (delegation.trainingMode === 'assisted') {
    const userSeniors = players.filter((p) => p.clubId === userClub.id && !p.isYouthProspect);
    const avgFit = userSeniors.length ? userSeniors.reduce((s, p) => s + p.fitness, 0) / userSeniors.length : 85;
    const plan = resolveAssistedTrainingPlan(
      delegation.trainingPreset,
      avgFit,
      state.tactics.pressing,
      state.tactics.passing,
    );
    const tpl = TRAINING_TEMPLATES[plan.template];
    const autoSched = tpl.schedule.map((d) => ({
      day: d.day,
      sessions: [...d.sessions] as [typeof d.sessions[0], typeof d.sessions[1], typeof d.sessions[2]],
    }));
    training = {
      ...training,
      template: plan.template,
      intensity: plan.intensity,
      schedule: autoSched,
      weeklyLoad: computeWeeklyTrainingLoad(autoSched, plan.intensity),
    };
  }

  const intMult = INTENSITY_MULTIPLIER[training.intensity];
  const trQuality = computeTrainingQuality(
    facilities.training.level,
    facilities.medical.level,
    training.coaches,
    facilities.training.techEra,
    facilities.medical.techEra,
  );
  const xpEnvMult = trQuality.xpMultiplier;
  const famEnvMult = trQuality.familiarityMultiplier;

  let sessFit = 0;
  let sessSharp = 0;
  let sessFam = 0;
  let sessCoh = 0;
  let sessMorale = 0;
  let sessRisk = 0;
  const attrPool: Partial<Record<keyof Player['attributes'], number>> = {};

  for (const day of training.schedule) {
    for (const sid of day.sessions) {
      const def = TRAINING_SESSIONS[sid];
      if (!def) continue;
      sessFit += def.fitnessDelta;
      sessSharp += def.sharpnessDelta;
      sessFam += def.familiarityDelta;
      sessCoh += def.cohesionDelta;
      sessMorale += def.moraleDelta;
      sessRisk += def.injuryRisk;
      for (const [ak, w] of Object.entries(def.attrs)) {
        const key = ak as keyof Player['attributes'];
        attrPool[key] = (attrPool[key] ?? 0) + (w ?? 0);
      }
    }
  }

  const nextFam = clamp(
    Math.round(training.tacticalFamiliarity + Math.min(8, Math.max(0, sessFam * 0.19 * intMult.fam * famEnvMult + wkStaffFx.familiarityBonusPerWk))),
    25,
    100,
  );
  const famGain = nextFam - training.tacticalFamiliarity;
  const nextCohesion = clamp(
    Math.round(training.cohesion + Math.min(4, sessCoh * 0.18 * (0.78 + trQuality.stars * 0.08) * wkStaffFx.trainingCohesionMult)),
    30,
    100,
  );
  const improvedPlayers: Array<{ playerId: string; name: string; attr: string; delta: number }> = [];
  let trainingInjuryText: string | undefined;

  players = players.map((p) => {
    if (p.clubId !== userClub.id || p.isYouthProspect) return p;
    const assignedFocus =
      delegation.trainingMode === 'assisted'
        ? recommendPlayerTrainingFocus(p)
        : (p.trainingFocus ?? 'Balanced');
    const focusDef = TRAINING_FOCUSES.find((f) => f.id === assignedFocus) ?? TRAINING_FOCUSES[0];
    const isRestFocus = focusDef.id === 'Rest';

    const fitAdj = cheats.permanentFitness
      ? 100
      : Math.round(clamp(p.fitness + (isRestFocus ? 6 : sessFit * 0.35 * intMult.drain), 45, 100));
    const sharpAdj = cheats.permanentFitness
      ? 100
      : Math.round(clamp(p.sharpness + (isRestFocus ? -2 : sessSharp * 0.35 * intMult.xp), 42, 100));
    const morAdj = Math.round(clamp(p.morale + sessMorale * 0.35, 35, 100));

    let nextInjury = cheats.injuryImmunity ? null : p.injury;
    // Heavy double workloads + poor medical/coaching staff raise training-ground injury risk
    const injChance = (sessRisk / 620) * intMult.injury * trQuality.injuryRiskMultiplier;
    if (!cheats.injuryImmunity && !nextInjury && !isRestFocus && !trainingInjuryText && Math.random() < injChance) {
      const inj = pick(INJURIES.slice(0, 3));
      const wks = randInt(inj.weeks[0], inj.weeks[1]);
      nextInjury = { type: `${inj.type} (Training)`, weeksRemaining: wks, severity: inj.severity };
      trainingInjuryText = `${p.name} picked up a ${inj.type.toLowerCase()} during ${training.intensity.toLowerCase()} training (${wks}w).`;
      newNews.push({
        id: `news-tr-inj-${state.season}-${state.week}-${p.id}`,
        week: state.week,
        season: state.season,
        category: 'Injury',
        title: `Training Ground Injury: ${p.name}`,
        body: `${p.name} suffered a ${inj.type.toLowerCase()} in session under ${training.intensity} workload and will miss roughly ${wks} week(s).`,
        read: false,
        playerId: p.id,
        impact: `${wks}w out`,
      });
    }

    // Attribute XP progression scaled sharply by staff quality, facility level, personality, age, potential & intensity!
    let nextAttrs = p.attributes;
    let nextOvr = p.overall;
    let nextXp = p.xpProgress ?? 0;
    let nextTraits = p.traits;
    let nextTraitGoal = p.trainingTraitGoal;
    let nextTraitProg = p.trainingTraitProgress ?? 0;
    let nextRetrainPos = p.retrainingPosition;
    let nextRetrainProg = p.retrainingProgress ?? 0;
    let nextSecondary = p.secondaryPositions ? [...p.secondaryPositions] : [];
    const frozenAttrs = Boolean(cheats.freezeAttributes || p.freezeAttributes);

    const effPot = getEffectivePotential(p);
    const isPastPeakGrowth = p.position === 'GK' ? p.age >= 35 : p.age >= 31;
    if (!frozenAttrs && !nextInjury && !isRestFocus && !isPastPeakGrowth && p.overall < effPot) {
      const ageMult =
        p.position === 'GK'
          ? p.age <= 23
            ? 1.35
            : p.age <= 27
              ? 1.05
              : p.age <= 31
                ? 0.6
                : p.age <= 34
                  ? 0.22
                  : 0
          : p.age <= 21
            ? 1.45
            : p.age <= 25
              ? 1.1
              : p.age <= 29
                ? 0.65
                : p.age === 30
                  ? 0.22
                  : 0;
      const persMult = p.personality ? (PLAYER_PERSONALITIES[p.personality]?.trainingMult ?? 1) : 1;
      const youthPresetBoost = delegation.trainingMode === 'assisted' && delegation.trainingPreset === 'youth-accelerator' && p.age <= 23 ? 1.24 : 1.0;
      const roleXpMult = p.position === 'GK' ? wkStaffFx.gkXpMult : assignedFocus === 'Pace & Power' ? wkStaffFx.physicalXpMult : 1.0;
      const detMult = clamp(1 + (getPlayerDetailedAttributeMap(p).determination - 66) * 0.0032, 0.88, 1.12);
      if (ageMult > 0) {
        nextXp += 16 * ageMult * xpEnvMult * intMult.xp * youthPresetBoost * persMult * facImpact.trainingXpMult * roleXpMult * detMult * 0.92;
      }
      if (nextXp >= 100) {
        nextXp -= 100;
        const candidateKeys: Array<keyof Player['attributes']> =
          focusDef.attrs.length > 0 ? focusDef.attrs : (Object.keys(attrPool) as Array<keyof Player['attributes']>);
        // Aging veterans (30 outfield / 33+ GK) can hone craft/mental sharpness, never regrow raw pace/physical peak
        const allowedKeys =
          (p.position === 'GK' ? p.age >= 33 : p.age >= 30)
            ? candidateKeys.filter((k) => k !== 'pace' && k !== 'physical')
            : candidateKeys;
        const chosenAttr = allowedKeys.length > 0 ? pick(allowedKeys) : null;
        if (chosenAttr) {
          // Soft cap specialist attribute drift relative to player overall (+6) so attack doesn't outpace GK overall
          const attrCap = Math.min(99, p.overall + 6);
          if (p.attributes[chosenAttr] < attrCap) {
            nextAttrs = { ...p.attributes, [chosenAttr]: clamp(p.attributes[chosenAttr] + 1, 1, attrCap) };
            if (Math.random() < 0.50 && p.overall < effPot) {
              nextOvr = p.overall + 1;
            }
            if (improvedPlayers.length < 6) {
              improvedPlayers.push({ playerId: p.id, name: p.name, attr: chosenAttr.charAt(0).toUpperCase() + chosenAttr.slice(1), delta: 1 });
            }
          }
        }
      }
    }

    // Logical Position Retraining progression (scaled by player adaptability & coaching staff)
    if (!nextInjury && nextRetrainPos && !nextSecondary.includes(nextRetrainPos) && nextRetrainPos !== p.position) {
      const adaptMult = 0.6 + ((p.adaptability ?? 65) / 100) * 0.9;
      nextRetrainProg += Math.round(rand(7, 12) * adaptMult * (0.85 + trQuality.coachAvg / 140));
      if (nextRetrainProg >= 100) {
        nextSecondary = [...nextSecondary, nextRetrainPos];
        newNews.push({
          id: `news-retrain-${p.id}-${nextRetrainPos}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Youth',
          title: `Position Learned: ${p.name} can now play ${nextRetrainPos}!`,
          body: `${p.name} successfully completed position retraining drills and added ${nextRetrainPos} to his secondary positions.`,
          read: false,
          playerId: p.id,
          impact: `+${nextRetrainPos}`,
        });
        nextRetrainPos = undefined;
        nextRetrainProg = 0;
      }
    }

    // Position-appropriate Playstyle Trait Training progression
    if (!nextInjury && nextTraitGoal && !nextTraits.includes(nextTraitGoal) && isTraitAllowedForPosition(nextTraitGoal, p.position)) {
      const persMult = p.personality ? (PLAYER_PERSONALITIES[p.personality]?.trainingMult ?? 1) : 1;
      nextTraitProg += Math.round(rand(7, 11) * xpEnvMult * persMult);
      if (nextTraitProg >= 100) {
        nextTraits = [...nextTraits, nextTraitGoal];
        newNews.push({
          id: `news-trait-${p.id}-${nextTraitGoal}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Youth',
          title: `Trait Unlocked: ${p.name} mastered ${nextTraitGoal}!`,
          body: `After focused tactical drills under ${trQuality.label} staff, ${p.name} unlocked the ${nextTraitGoal} playstyle trait.`,
          read: false,
          playerId: p.id,
          impact: nextTraitGoal,
        });
        nextTraitGoal = undefined;
        nextTraitProg = 0;
      }
    }

    return {
      ...p,
      trainingFocus: assignedFocus,
      fitness: fitAdj,
      sharpness: sharpAdj,
      morale: morAdj,
      injury: nextInjury,
      attributes: nextAttrs,
      overall: nextOvr,
      xpProgress: Math.round(nextXp),
      traits: nextTraits,
      secondaryPositions: nextSecondary,
      retrainingPosition: nextRetrainPos,
      retrainingProgress: nextRetrainProg,
      trainingTraitGoal: nextTraitGoal,
      trainingTraitProgress: nextTraitProg,
    };
  });

  training = {
    ...training,
    tacticalFamiliarity: nextFam,
    cohesion: nextCohesion,
    weeklyLoad: computeWeeklyTrainingLoad(training.schedule, training.intensity),
    lastReport: {
      week: state.week,
      summary: improvedPlayers.length
        ? `${improvedPlayers.length} player(s) gained +1 attribute point (${trQuality.label} staff & facilities, ${training.intensity} load).`
        : trainingInjuryText
          ? trainingInjuryText
          : `${delegation.trainingMode === 'assisted' ? 'Staff-managed week: ' : ''}sharpness & familiarity (+${famGain}%) progressed under ${trQuality.label} coaching.`,
      improvedPlayers,
      familiarityGain: famGain,
      injuryOccurred: trainingInjuryText,
    },
  };

  const nextTactics = syncAutoSquadLineupIfEnabled(players, userClub.id, state.tactics, delegation);

  return {
    ...state,
    week: nextWeek,
    phase: isSeasonEnd ? 'season-end' : 'pre-match',
    clubs,
    players,
    tactics: nextTactics,
    fixtures,
    scouts,
    bids,
    jobOffers,
    facilities,
    activeConstruction,
    training,
    delegation,
    promotedYouthCount: state.promotedYouthCount + autoPromotedCount,
    deferredObligations: nextDeferredObligations,
    transferBudget,
    cashBalance,
    squadMorale: adjMorale,
    boardConfidence: adjBoard,
    fanSupport: adjFan,
    mediaPressure: adjPressure,
    transferWindowOpen,
    deadlineDayActive,
    transferWindowAlertsSent: alertsSent,
    activeWindowAlert,
    internationalBreaks: nextIntlBreaks,
    managers: nextManagers,
    aiManagerMovements: nextAiManagerMovements,
    boardObjectives,
    pressConferences: nextPress.slice(0, 18),
    news: [...newNews, ...state.news].slice(0, 60),
    financialHistory: [
      ...state.financialHistory.slice(-24),
      {
        week: state.week,
        income: weeklyIncome,
        expenses: weeklyExpenses,
        balance: cashBalance,
        matchday: gateIncome,
        sponsors: sponsorIncome,
        broadcast: tvIncome,
        cupPrize,
        wages: wageTotal,
        upkeep: upkeepTotal,
        opsOverhead,
        installments: installmentPayment,
        addOns: Number(addOnPayoutTotal.toFixed(2)),
        debtInterest,
      },
    ],
    debtInterestPaid: Number(((state.debtInterestPaid ?? 0) + debtInterest).toFixed(2)),
    ffpViolationWeeks: nextFfpWeeks,
    cups: updatedCups,
    trophiesWon: nextTrophiesWon,
    aiTransferCountThisSeason: (state.aiTransferCountThisSeason ?? 0) + aiTransfersDone,
    aiContractCatchUpDone,
    lastMatchResult: userMatchResult,
    userManagerStats: (() => {
      const prev = state.userManagerStats ?? createDefaultManagerPlaystyleStats();
      const sig = getTacticalMatchSignature(state.tactics);
      const userLineupIds = new Set(state.tactics.slotPlayerIds.filter(Boolean));
      const starters = players.filter((p) => userLineupIds.has(p.id));
      const youthStartsNow = starters.filter((p) => p.age <= 21).length;
      return {
        ...prev,
        matchesPlayed: prev.matchesPlayed + 1,
        matchesWon: prev.matchesWon + (userGoals > oppGoals ? 1 : 0),
        matchesDrawn: (prev.matchesDrawn ?? 0) + (userGoals === oppGoals ? 1 : 0),
        matchesLost: (prev.matchesLost ?? 0) + (userGoals < oppGoals ? 1 : 0),
        goalsScored: prev.goalsScored + userGoals,
        goalsConceded: prev.goalsConceded + oppGoals,
        cleanSheets: prev.cleanSheets + (oppGoals === 0 ? 1 : 0),
        highPressMatches: prev.highPressMatches + (sig.flavorTag === 'gegenpress' ? 1 : 0),
        possessionMatches: prev.possessionMatches + (sig.flavorTag === 'tiki-taka' ? 1 : 0),
        counterMatches: prev.counterMatches + (sig.flavorTag === 'counter' ? 1 : 0),
        directMatches: prev.directMatches + (sig.flavorTag === 'direct' ? 1 : 0),
        wingPlayMatches: prev.wingPlayMatches + (sig.flavorTag === 'wing-cross' ? 1 : 0),
        youthStarts: prev.youthStarts + youthStartsNow,
        totalStarts: prev.totalStarts + Math.max(1, starters.length),
      };
    })(),
  };
}

/**
 * Commits a user-played Champions League, European, or Domestic Cup tie cleanly
 * WITHOUT advancing the league week or skipping the weekend fixture.
 */
export function advanceAfterUserCupMatch(state: GameState, result: MatchResult): GameState {
  if (!result.cupId || !result.cupTieId) return state;
  let clubs = state.clubs.map((c) => ({ ...c }));
  const userClub = clubs.find((c) => c.id === state.userClubId);
  if (!userClub) return state;

  const userHome = result.homeClubId === userClub.id;
  const oppClub = clubs.find((c) => c.id === (userHome ? result.awayClubId : result.homeClubId)) ?? userClub;
  const userGoals = userHome ? result.homeGoals : result.awayGoals;
  const oppGoals = userHome ? result.awayGoals : result.homeGoals;
  const liveEd = state.liveEditorCheats;
  const cheats = liveEd ?? { permanentFitness: false, injuryImmunity: false, freezeAttributes: false };

  // Record cup result & advance bracket if round is complete
  const cupRes = recordUserCupResult(state.cups ?? [], clubs, {
    cupId: result.cupId,
    tieId: result.cupTieId,
    homeGoals: result.homeGoals,
    awayGoals: result.awayGoals,
    penaltiesWinnerId: result.penaltiesWinnerId,
    userClubId: userClub.id,
  });

  const { playedIds, startersIds: startersSet } = collectMatchParticipants(
    result,
    userClub.id,
    state.players,
    state.tactics.slotPlayerIds,
    true,
  );
  const liveMins = result.liveMinutesByPlayer ?? {};
  const liveStam = result.liveStaminaByPlayer ?? {};
  let addOnPayoutTotal = 0;
  const extraCupNews: NewsItem[] = [];

  // Update user player match stats, real minutes/stamina, suspension tick-downs & add-ons
  const players = state.players.map((orig) => {
    const p: Player = {
      ...orig,
      stats: { ...orig.stats },
      form: [...orig.form],
      injury: orig.injury ? { ...orig.injury } : null,
      addOnClause: orig.addOnClause ? { ...orig.addOnClause } : null,
    };
    if (p.clubId !== userClub.id) return p;

    // Tick down existing suspension bans for players who sat out this cup fixture
    if ((p.suspendedMatches ?? 0) > 0 && !playedIds.has(p.id)) {
      p.suspendedMatches = Math.max(0, (p.suspendedMatches ?? 0) - 1);
      if (p.suspendedMatches === 0) {
        p.suspensionReason = null;
        extraCupNews.push({
          id: `news-cup-ban-done-${p.id}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Board',
          title: `${p.name} returns from suspension`,
          body: `${p.name} has completed his suspension and is available for selection next match.`,
          read: false,
          playerId: p.id,
          impact: 'Available',
        });
      }
    }

    if (!playedIds.has(p.id)) return p;

    const maxMins = result.wentToExtraTime ? 120 : 90;
    const minsPlayed = Math.max(1, Math.min(maxMins, Math.round(liveMins[p.id] ?? (startersSet.has(p.id) ? maxMins : 18))));
    const rating = result.playerRatings[p.id] ?? getPositionRatingBaseline(p.position);
    const minFrac = minsPlayed / 90;
    const fitDrop = cheats.permanentFitness ? 0 : Math.round(Math.min(18, randInt(6, 12) * minFrac));
    const nextFitness = cheats.permanentFitness
      ? 100
      : typeof liveStam[p.id] === 'number' && Number.isFinite(liveStam[p.id])
        ? Math.round(clamp(liveStam[p.id], 45, 100))
        : clamp(p.fitness - fitDrop, 45, 100);

    const cupMoraleShift = computeExpectationAdjustedShifts({
      userGoals,
      oppGoals,
      userStrength: userClub.strength,
      oppStrength: oppClub.strength,
      userHome,
      isCupWinOverride: cupRes.userWon,
    }).moraleShift;
    p.fitness = nextFitness;
    p.sharpness = clamp((p.sharpness ?? 80) + (minsPlayed >= 45 ? 4 : 2), 40, 100);
    p.morale = clamp(p.morale + cupMoraleShift, 20, 100);
    p.clubCaps = (p.clubCaps ?? 0) + 1;
    p.form = [...p.form.slice(-4), rating];
    p.stats.appearances += 1;
    if (oppGoals === 0 && minsPlayed >= 30 && (p.position === 'GK' || p.position === 'CB' || p.position === 'LB' || p.position === 'RB')) {
      p.stats.cleanSheets += 1;
    }
    p.stats.ratingSum = Number((p.stats.ratingSum + rating).toFixed(2));
    p.stats.ratingCount += 1;
    p.stats.minutesPlayed += minsPlayed;
    if (result.motmPlayerId === p.id) p.stats.motm += 1;

    // Appearance add-on clause
    if (p.addOnClause && p.addOnClause.remainingAmount > 0) {
      p.addOnClause.appearancesHit += 1;
      if (p.addOnClause.appearancesHit >= p.addOnClause.appearancesNeeded) {
        const payout = Number(p.addOnClause.remainingAmount.toFixed(2));
        const sellerClub = clubs.find((c) => c.id === p.addOnClause!.sellerClubId);
        addOnPayoutTotal += payout;
        if (sellerClub) {
          clubs = clubs.map((c) =>
            c.id === sellerClub.id ? { ...c, budget: Number((c.budget + payout).toFixed(1)) } : c,
          );
        }
        p.addOnClause = null;
        extraCupNews.push({
          id: `news-cup-addon-app-${p.id}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Transfer',
          title: `Transfer Clause Triggered: ${p.name} (€${payout.toFixed(1)}M)`,
          body: `${p.name} hit his appearance milestone in ${result.cupName ?? 'cup action'}, triggering a €${payout.toFixed(1)}M payment to ${sellerClub?.name ?? 'his former club'}.`,
          read: false,
          playerId: p.id,
          impact: `-€${payout.toFixed(1)}M`,
        });
      }
    }

    return p;
  });

  // Record goals, assists, goal add-ons, yellow/red bans, and in-match injuries from cup match events
  for (const ev of result.events) {
    if (ev.type === 'goal' && ev.playerId) {
      const scorer = players.find((p) => p.id === ev.playerId);
      if (scorer && scorer.clubId === userClub.id) {
        scorer.stats.goals += 1;
        scorer.clubGoals = (scorer.clubGoals ?? 0) + 1;
        if (scorer.addOnClause && scorer.addOnClause.remainingAmount > 0 && scorer.addOnClause.goalsNeeded < 100) {
          scorer.addOnClause.goalsHit += 1;
          if (scorer.addOnClause.goalsHit >= scorer.addOnClause.goalsNeeded) {
            const payout = Number(scorer.addOnClause.remainingAmount.toFixed(2));
            const sellerClub = clubs.find((c) => c.id === scorer.addOnClause!.sellerClubId);
            addOnPayoutTotal += payout;
            if (sellerClub) {
              clubs = clubs.map((c) =>
                c.id === sellerClub.id ? { ...c, budget: Number((c.budget + payout).toFixed(1)) } : c,
              );
            }
            scorer.addOnClause = null;
            extraCupNews.push({
              id: `news-cup-addon-goal-${scorer.id}-s${state.season}-w${state.week}`,
              week: state.week,
              season: state.season,
              category: 'Transfer',
              title: `Goal Bonus Triggered: ${scorer.name} (€${payout.toFixed(1)}M)`,
              body: `${scorer.name} hit his goal milestone for ${userClub.name}, activating a €${payout.toFixed(1)}M transfer add-on payable to ${sellerClub?.name ?? 'his former club'}.`,
              read: false,
              playerId: scorer.id,
              impact: `-€${payout.toFixed(1)}M`,
            });
          }
        }
      }
      if (ev.assistId || ev.assistName) {
        const assister = ev.assistId
          ? players.find((p) => p.id === ev.assistId && p.clubId === userClub.id)
          : players.find((p) => p.name === ev.assistName && p.clubId === userClub.id);
        if (assister) assister.stats.assists += 1;
      }
    } else if (ev.type === 'yellow' && ev.playerId) {
      const p = players.find((x) => x.id === ev.playerId && x.clubId === userClub.id);
      if (p) {
        p.stats.yellowCards += 1;
        p.yellowAccumulator = (p.yellowAccumulator ?? 0) + 1;
        if (p.yellowAccumulator >= 5) {
          p.yellowAccumulator = 0;
          p.suspendedMatches = (p.suspendedMatches ?? 0) + 1;
          if (p.suspensionReason !== 'red') p.suspensionReason = 'yellow';
          extraCupNews.push({
            id: `news-cup-yban-${p.id}-s${state.season}-w${state.week}`,
            week: state.week,
            season: state.season,
            category: 'Board',
            title: `Suspension: ${p.name} banned 1 match (5 yellows)`,
            body: `Accumulating five yellow cards means ${p.name} will serve an automatic one-match suspension next fixture.`,
            read: false,
            playerId: p.id,
            impact: '1m ban',
          });
        }
      }
    } else if (ev.type === 'red' && ev.playerId) {
      const p = players.find((x) => x.id === ev.playerId && x.clubId === userClub.id);
      if (p) {
        p.stats.redCards += 1;
        p.suspendedMatches = (p.suspendedMatches ?? 0) + 2;
        p.suspensionReason = 'red';
        extraCupNews.push({
          id: `news-cup-rban-${p.id}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Board',
          title: `Red Card Ban: ${p.name} suspended 2 matches`,
          body: `Following his dismissal against ${oppClub.name} in ${result.cupName ?? 'cup action'}, ${p.name} has received a two-match suspension.`,
          read: false,
          playerId: p.id,
          impact: '2m ban',
        });
      }
    } else if (ev.type === 'injury' && ev.playerId && ev.teamId === userClub.id && !cheats.injuryImmunity) {
      const p = players.find((x) => x.id === ev.playerId && x.clubId === userClub.id);
      if (p && !p.injury) {
        const inj = pick(INJURIES);
        const weeks = Math.max(1, randInt(inj.weeks[0], inj.weeks[1]) - (state.facilities.medical.level >= 4 ? 1 : 0));
        p.injury = { type: inj.type, weeksRemaining: weeks, severity: inj.severity };
        extraCupNews.push({
          id: `news-cup-inj-${p.id}-s${state.season}-w${state.week}`,
          week: state.week,
          season: state.season,
          category: 'Injury',
          title: `${p.name} ruled out for ${weeks} week${weeks > 1 ? 's' : ''}`,
          body: `Scans confirmed a ${inj.type.toLowerCase()} suffered against ${oppClub.name} in ${result.cupName ?? 'cup play'}. ${state.facilities.medical.name} has begun rehabilitation.`,
          read: false,
          playerId: p.id,
          impact: `${weeks}w out`,
        });
      }
    }
  }

  const prizeM = Number(cupRes.userPrizeM.toFixed(2));
  const cupFacImpact = getFacilityImpactSummary(state.facilities);
  const gateM = Number((userHome ? result.gateRevenue * cupFacImpact.stadiumRevenueMult : 0).toFixed(2));
  const cashGain = Number((prizeM + gateM - addOnPayoutTotal).toFixed(2));
  const nextCash = Number((state.cashBalance + cashGain).toFixed(2));
  const nextBudget = Number(clamp(state.transferBudget + prizeM * 0.45, 0, Math.max(0, nextCash + 18)).toFixed(2));

  const finalVenueLabel =
    result.cupIsNeutralVenue && result.cupVenueName && !isPlaceholderNeutralVenue(result.cupVenueName)
      ? result.cupVenueCity
        ? `${result.cupVenueName}, ${result.cupVenueCity}`
        : result.cupVenueName
      : undefined;
  const competitionTitle = result.cupIsLeaguePhase
    ? `${result.cupName ?? 'Cup'} · League Phase`
    : result.cupIsNeutralVenue
      ? `${result.cupName ?? 'Cup'} · ${result.roundName ?? 'Final'}${finalVenueLabel ? ` · ${finalVenueLabel}` : ''}`
      : result.cupLeg
        ? `${result.cupName ?? 'Cup'} · ${result.roundName ?? 'Knockout'} · Leg ${result.cupLeg}`
        : `${result.cupName ?? 'Cup'} · ${result.roundName ?? 'Knockout'}`;

  const cupReportNews = buildBroadsheetMatchReport({
    id: `news-cup-report-${result.cupId}-${result.cupTieId}-s${state.season}-w${state.week}`,
    season: state.season,
    week: state.week,
    userClub,
    oppClub,
    userHome,
    competitionTitle,
    result,
    managerName: state.managerName,
  });

  const cupNews: NewsItem[] = [
    cupReportNews,
    ...extraCupNews,
    ...cupRes.newsItems.slice(1).map((cn, idx) => ({
      id: `news-usercup-${result.cupId}-${state.season}-w${state.week}-${idx}-${Date.now() % 9999}`,
      week: state.week,
      season: state.season,
      category: 'Match' as const,
      title: cn.title,
      body: cn.body,
      read: false,
      impact: cn.impact,
    })),
  ];

  const prevStats = state.userManagerStats ?? createDefaultManagerPlaystyleStats();
  const sig = getTacticalMatchSignature(state.tactics);
  const userLineupIds = new Set(state.tactics.slotPlayerIds.filter(Boolean));
  const starters = players.filter((p) => userLineupIds.has(p.id));
  const youthStartsNow = starters.filter((p) => p.age <= 21).length;

  const nextTactics = syncAutoSquadLineupIfEnabled(players, userClub.id, state.tactics, state.delegation);

  return {
    ...state,
    clubs,
    players,
    tactics: nextTactics,
    cups: cupRes.cups,
    trophiesWon: [
      ...(state.trophiesWon ?? []),
      ...cupRes.trophiesWon.map((tw) => ({ season: state.season, ...tw })),
    ],
    cashBalance: nextCash,
    transferBudget: nextBudget,
    squadMorale: clamp(state.squadMorale + (cupRes.userWon ? 5 : -4), 25, 100),
    boardConfidence: clamp(state.boardConfidence + (cupRes.userWon ? 4 : -2), 10, 100),
    fanSupport: clamp(state.fanSupport + (cupRes.userWon ? 5 : -3), 15, 100),
    news: [...cupNews, ...state.news].slice(0, 60),
    lastMatchResult: result,
    userManagerStats: {
      ...prevStats,
      matchesPlayed: prevStats.matchesPlayed + 1,
      matchesWon: prevStats.matchesWon + (cupRes.userWon ? 1 : 0),
      matchesDrawn:
        (prevStats.matchesDrawn ?? 0) +
        (!result.penaltiesWinnerId && userGoals === oppGoals ? 1 : 0),
      matchesLost:
        (prevStats.matchesLost ?? 0) +
        (!cupRes.userWon && (Boolean(result.penaltiesWinnerId) || userGoals < oppGoals) ? 1 : 0),
      goalsScored: prevStats.goalsScored + userGoals,
      goalsConceded: prevStats.goalsConceded + oppGoals,
      cleanSheets: prevStats.cleanSheets + (oppGoals === 0 ? 1 : 0),
      highPressMatches: prevStats.highPressMatches + (sig.flavorTag === 'gegenpress' ? 1 : 0),
      possessionMatches: prevStats.possessionMatches + (sig.flavorTag === 'tiki-taka' ? 1 : 0),
      counterMatches: prevStats.counterMatches + (sig.flavorTag === 'counter' ? 1 : 0),
      directMatches: prevStats.directMatches + (sig.flavorTag === 'direct' ? 1 : 0),
      wingPlayMatches: prevStats.wingPlayMatches + (sig.flavorTag === 'wing-cross' ? 1 : 0),
      youthStarts: prevStats.youthStarts + youthStartsNow,
      totalStarts: prevStats.totalStarts + Math.max(1, starters.length),
      cupFinals: prevStats.cupFinals + (cupRes.isFinal ? 1 : 0),
      cupWins: prevStats.cupWins + (cupRes.isFinal && cupRes.userWon ? 1 : 0),
    },
  };
}

export function computeRepDelta(division: 1 | 2, finish: number, expectedFinish: number, leagueSize: number): number {
  let delta = (expectedFinish - finish) * (division === 1 ? 2.8 : 2.1);
  if (finish === 1) delta += division === 1 ? 10 : 9;
  else if (division === 2 && finish <= 2) delta += 6;
  else if (division === 1 && finish > leagueSize - 2) delta -= 11;
  // Soften gains slightly if finishing way below expectation with a giant club
  if (expectedFinish <= 3 && finish > leagueSize / 2) delta -= 4;
  return Math.round(clamp(delta, -24, 18));
}

export function buildJobOffers(
  clubs: Club[],
  currentClubId: string,
  managerReputation: number,
  season: number,
): GameState['jobOffers'] {
  const candidates = clubs.filter((c) => !c.isGuestEuroClub && c.id !== currentClubId);
  const eligible = candidates
    .filter((c) => managerReputation >= getClubMinManagerRep(c))
    .sort((a, b) => Math.abs(b.reputation - (managerReputation + 4)) - Math.abs(a.reputation - (managerReputation + 4)));

  // Pick up to 4 realistic direct offers spread across countries and divisions near your reputation level
  const picked: Club[] = [];
  const usedLeagues = new Set<string>();
  const sortedByFit = [...eligible].sort(
    (a, b) => Math.abs(getClubMinManagerRep(a) - (managerReputation - 4)) - Math.abs(getClubMinManagerRep(b) - (managerReputation - 4)),
  );
  for (const c of sortedByFit) {
    if (picked.length >= 4) break;
    const lid = c.leagueId ?? 'eng-1';
    if (!usedLeagues.has(lid) || picked.length >= 2) {
      picked.push(c);
      usedLeagues.add(lid);
    }
  }

  return picked.map((c, idx) => {
    const lid = c.leagueId ?? 'eng-1';
    const def = LEAGUES[lid];
    const minRep = getClubMinManagerRep(c);
    const headline =
      c.reputation >= 85
        ? 'Board seeks elite tactician for title push'
        : def.division === 2
          ? 'Promotion ambition — fresh leadership wanted'
          : 'Long-term European project with backing';
    return {
      id: `job-s${season}-${c.id}-${idx}`,
      clubId: c.id,
      clubName: c.name,
      leagueId: lid,
      division: def.division,
      minReputation: minRep,
      budget: c.budget,
      wageBudget: c.wageBudget,
      headline,
      isDirectOffer: true,
    };
  });
}

export function switchUserClub(state: GameState, targetClubId: string): GameState {
  const targetClub = state.clubs.find((c) => c.id === targetClubId);
  if (!targetClub || targetClub.id === state.userClubId) return state;

  const targetLeagueId = targetClub.leagueId ?? 'eng-1';
  const leagueDef = LEAGUES[targetLeagueId];

  // Expand destination club to a full 20-man senior + 5-man youth squad
  const additions = ensureClubPlayableSquad(targetClub, state.players, state.season);
  const nextPlayers = [...state.players, ...additions].map((p) =>
    p.clubId === targetClub.id ? { ...p, scoutProgress: 100 } : p,
  );
  const targetSquad = nextPlayers.filter((p) => p.clubId === targetClub.id && !p.isYouthProspect);
  const nextTactics = buildAutoTactics(targetSquad, state.tactics.formation);
  const currentTechEra = getWorldTechEra(state.season);
  const nextFacilities = buildFacilities(targetClub, currentTechEra, state.season);
  const nextCash = Number((targetClub.budget + Math.max(4, targetClub.budget * 0.25)).toFixed(1));
  const targetLeagueCount = state.clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === targetLeagueId).length;
  const nextTotalWeeks = Math.max(22, (targetLeagueCount - 1) * 2);

  // Sync manager roster: move old target manager to free agents, hire AI boss for club we left, move user to targetClub
  const prevClubId = state.userClubId;
  const nextManagersBase = (state.managers ? [...state.managers] : buildInitialManagers(state.clubs, prevClubId)).map((m) => ({ ...m }));
  const displacedTargetMgr = nextManagersBase.find((m) => m.clubId === targetClub.id && !m.isUser && m.id !== 'mgr-user');
  if (displacedTargetMgr) {
    displacedTargetMgr.clubId = null;
    displacedTargetMgr.seasonsAtClub = 0;
  }
  const existingUserIdx = nextManagersBase.findIndex((m) => m.isUser || m.id === 'mgr-user');
  const updatedUserMgr = buildUserManagerProfile(targetClub, {
    userClubId: targetClub.id,
    managerName: state.managerName,
    nationality: state.managerNationality,
    reputation: state.managerReputation,
    formation: nextTactics.formation,
    mentality: nextTactics.mentality,
    trophiesWon: (state.trophiesWon ?? []).length,
    seasonsAtClub: 1,
    playstyleStats: state.userManagerStats,
  });
  if (existingUserIdx >= 0) nextManagersBase[existingUserIdx] = updatedUserMgr;
  else nextManagersBase.push(updatedUserMgr);

  const prevClubObj = state.clubs.find((c) => c.id === prevClubId);
  if (prevClubObj) {
    const freeAi = nextManagersBase
      .filter((m) => m.clubId === null && !m.isUser && m.id !== 'mgr-user')
      .sort((a, b) => Math.abs(a.reputation - prevClubObj.reputation) - Math.abs(b.reputation - prevClubObj.reputation))[0];
    if (freeAi) {
      freeAi.clubId = prevClubId;
      freeAi.seasonsAtClub = 1;
    }
  }

  const moveNews: NewsItem = {
    id: `news-move-${targetClub.id}-s${state.season}-w${state.week}`,
    week: state.week,
    season: state.season,
    category: 'Board',
    title: `${state.managerName} appointed manager of ${targetClub.name}`,
    body: `Leaving for a new challenge in ${leagueDef.name} (${leagueDef.countryName}) with a €${targetClub.budget.toFixed(1)}M transfer budget.`,
    read: false,
    clubId: targetClub.id,
    impact: leagueDef.shortName,
  };

  const nextTraining = buildDefaultTrainingState(targetClub.reputation);
  const nextWkWageK = getClubWeeklyWageK(nextPlayers, targetClub.id, nextTraining.coaches);
  const nextWageBudget = Math.max(targetClub.wageBudget, Math.ceil((nextWkWageK * 1.12) / 10) * 10);
  const nextSponsors = buildDefaultSponsors(targetClub, nextFacilities.commercial.level);
  const inUclTarget = (state.cups ?? []).some(
    (cup) => cup.id === 'ucl' && isClubInCompetition(cup, targetClub.id),
  );
  const nextSponsorOffers = buildDynamicSponsorOffers(
    targetClub,
    nextFacilities.commercial.level,
    targetClub.history?.trophiesCount ?? 0,
    inUclTarget,
  );

  return {
    ...state,
    userClubId: targetClub.id,
    userLeagueId: targetLeagueId,
    managerTenureStartSeason: state.season,
    totalWeeks: nextTotalWeeks,
    players: nextPlayers,
    tactics: nextTactics,
    facilities: nextFacilities,
    facilityTechEra: currentTechEra,
    managers: nextManagersBase,
    activeConstruction: null,
    transferBudget: targetClub.budget,
    wageBudget: nextWageBudget,
    cashBalance: nextCash,
    boardConfidence: 74,
    fanSupport: 72,
    squadMorale: 76,
    boardObjectives: buildBoardObjectives(targetClub, state.clubs),
    training: nextTraining,
    scouts: buildDefaultScoutsByReputation(targetClub.reputation),
    negotiations: [],
    deferredObligations: 0,
    seasonNetTransferSpend: 0,
    sackedState: null,
    seasonFinaleEvent: null,
    jobOffers: [],
    bids: [],
    promotedYouthCount: 0,
    activeMatch: null,
    // Rebuild club-scoped sponsors & reset FFP/rivalry/pep-talk state when taking a new job
    sponsors: nextSponsors,
    sponsorOffers: nextSponsorOffers,
    ffpViolationWeeks: 0,
    debtInterestPaid: 0,
    managerRivalries: {},
    mindGameCooldowns: {},
    lastMindGameAbsWeek: undefined,
    appliedPepTalkKeys: [],
    youthIntakePendingNotice: undefined,
    pendingYouthIntake: [],
    transferWindowAlertsSent: {},
    activeWindowAlert: null,
    dismissedWindowAlerts: {},
    // Drop unanswered press conferences from the previous club so matchday isn't blocked after switching jobs
    pressConferences: state.pressConferences.filter((pc) => pc.answered),
    financialHistory: [{ week: 0, income: 0, expenses: 0, balance: nextCash }],
    news: [moveNews, ...state.news].slice(0, 60),
  };
}

export interface ClubReputationDeltaInput {
  reputation: number;
  division: 1 | 2;
  finish: number; // 1-indexed league table finish; ignored for guest Euro clubs
  expectedRank: number; // 1-indexed pre-season strength rank within division
  promoted: boolean;
  relegated: boolean;
  isLeagueChampion: boolean;
  isGuestEuroClub?: boolean;
  trophies: string[]; // competition names won this season
  euroSpot: 'ucl' | 'uel' | 'uecl' | null;
}

/**
 * Computes a realistic single-season club reputation change (integer delta, clamped to [-8, +9],
 * resulting reputation clamped to [30, 99]) for both user and AI clubs.
 * Uses diminishing returns near the top so underdogs rise noticeably after shocks while
 * elite giants climb slowly and take meaningful hits on relegation or missing Europe.
 */
export function computeClubReputationDelta(input: ClubReputationDeltaInput): {
  delta: number;
  nextReputation: number;
} {
  const {
    reputation,
    division,
    finish,
    expectedRank,
    promoted,
    relegated,
    isLeagueChampion,
    isGuestEuroClub,
    trophies,
    euroSpot,
  } = input;

  let raw = 0;

  // 1. Trophy honours (UCL > UEL > UECL > Div 1 Title > Domestic Cup > Div 2 Title)
  let wonEuroTrophy = false;
  let countedLeagueTrophy = false;
  for (const name of trophies) {
    const low = name.toLowerCase();
    if (low.includes('champions league')) {
      raw += 7.0;
      wonEuroTrophy = true;
    } else if (low.includes('europa league')) {
      raw += 4.5;
      wonEuroTrophy = true;
    } else if (low.includes('conference league')) {
      raw += 3.0;
      wonEuroTrophy = true;
    } else if (
      low.includes('premier league') ||
      low.includes('la liga') ||
      low.includes('bundesliga') ||
      low.includes('serie a') ||
      low.includes('ligue 1') ||
      low.includes('primeira liga') ||
      low.includes('eredivisie') ||
      low.includes('championship') ||
      low.includes('laliga 2') ||
      low.includes('2. bundesliga') ||
      low.includes('serie b') ||
      low.includes('ligue 2') ||
      low.includes('liga portugal 2') ||
      low.includes('eerste divisie')
    ) {
      if (!countedLeagueTrophy) {
        raw += division === 1 ? 4.0 : 2.5;
        countedLeagueTrophy = true;
      }
    } else {
      // Domestic Cup (FA Cup, Copa del Rey, DFB-Pokal, Coppa Italia, Coupe de France, etc.)
      raw += 3.0;
    }
  }
  if (isLeagueChampion && !countedLeagueTrophy) {
    raw += division === 1 ? 4.0 : 2.5;
  }

  // 2. League outcome, promotion/relegation, European qualification & expectations
  if (!isGuestEuroClub) {
    if (promoted) {
      raw += reputation < 62 ? 4.5 : 3.5;
    }
    if (relegated) {
      raw -= reputation >= 85 ? 6.5 : reputation >= 78 ? 6.0 : 4.5;
    }

    if (division === 1 && !relegated) {
      if (euroSpot === 'ucl') {
        raw += 1.8 + (reputation < 74 ? 1.5 : reputation < 80 ? 0.8 : 0);
      } else if (euroSpot === 'uel') {
        raw += 0.9 + (reputation < 70 ? 1.0 : 0);
      } else if (euroSpot === 'uecl') {
        raw += 0.4 + (reputation < 66 ? 0.6 : 0);
      } else if (!wonEuroTrophy) {
        if (reputation >= 84) raw -= 2.2;
        else if (reputation >= 80) raw -= 1.2;
      }
    }

    const rankDiff = expectedRank - finish; // positive = outperformed pre-season strength rank
    if (rankDiff >= 3) {
      raw += Math.min(3.5, rankDiff * 0.42);
    } else if (rankDiff <= -3) {
      raw += Math.max(-3.0, rankDiff * 0.36);
    }
  }

  // 3. Diminishing returns near the top & slight floor cushioning for small clubs
  let scaled = raw;
  if (raw > 0) {
    if (reputation >= 94) scaled = raw * 0.25;
    else if (reputation >= 90) scaled = raw * 0.38;
    else if (reputation >= 85) scaled = raw * 0.55;
    else if (reputation >= 78) scaled = raw * 0.72;
    else if (reputation >= 68) scaled = raw * 0.88;
    else scaled = raw * 1.15;
  } else if (raw < 0) {
    if (reputation >= 88) scaled = raw * 1.1;
    else if (reputation < 48) scaled = raw * 0.65;
  }

  const delta = Math.round(clamp(scaled, -8, 9));
  const nextReputation = clamp(reputation + delta, 30, 99);
  return {
    delta: nextReputation - reputation,
    nextReputation,
  };
}

export function rolloverToNextSeason(state: GameState): GameState {
  // Fast-simulate any remaining unfinished league fixtures (e.g., 38-wk PL when user is in 22-wk Championship!)
  let clubs = state.clubs.map((c) => ({ ...c, form: [...c.form] }));
  let players: Player[] = state.players.map((p) => ({
    ...p,
    stats: { ...p.stats },
    attributes: { ...p.attributes },
    traits: [...p.traits],
    valueHistory: [...p.valueHistory],
    form: [...p.form],
    careerHistory: [...(p.careerHistory ?? [])],
    injury: p.injury ? { ...p.injury } : null,
  }));

  const remainingFixtures = state.fixtures.filter((f) => !f.played);
  for (const fix of remainingFixtures) {
    const h = clubs.find((c) => c.id === fix.homeClubId);
    const a = clubs.find((c) => c.id === fix.awayClubId);
    if (!h || !a) continue;
    const hStr = h.strength + 1.9;
    const aStr = a.strength;
    const hg = Math.max(0, Math.round(clamp(1.38 + (hStr - aStr) * 0.043 + rand(-1.3, 1.5), 0, 6)));
    const ag = Math.max(0, Math.round(clamp(1.25 + (aStr - hStr) * 0.043 + rand(-1.2, 1.4), 0, 5)));
    clubs = clubs.map((c) => {
      if (c.id === h.id) {
        return { ...c, played: c.played + 1, won: c.won + (hg > ag ? 1 : 0), drawn: c.drawn + (hg === ag ? 1 : 0), lost: c.lost + (hg < ag ? 1 : 0), goalsFor: c.goalsFor + hg, goalsAgainst: c.goalsAgainst + ag, points: c.points + (hg > ag ? 3 : hg === ag ? 1 : 0) };
      }
      if (c.id === a.id) {
        return { ...c, played: c.played + 1, won: c.won + (ag > hg ? 1 : 0), drawn: c.drawn + (ag === hg ? 1 : 0), lost: c.lost + (ag < hg ? 1 : 0), goalsFor: c.goalsFor + ag, goalsAgainst: c.goalsAgainst + hg, points: c.points + (ag > hg ? 3 : ag === hg ? 1 : 0) };
      }
      return c;
    });
    // Distribute fast-sim appearances, ratings, clean sheets & goals matching calibrated positional baselines
    const addTeamStats = (clubId: string, goalsFor: number, goalsAgainst: number) => {
      const eligible = players.filter(
        (p) =>
          p.clubId === clubId &&
          !p.isYouthProspect &&
          !p.loanedToClubId &&
          !p.injury &&
          (p.suspendedMatches ?? 0) === 0,
      );
      const pool = eligible.length >= 11 ? eligible : players.filter((p) => p.clubId === clubId && !p.loanedToClubId);
      const line = selectStrongestXI(pool, 11);
      for (const p of line) {
        p.stats.appearances++;
        p.stats.minutesPlayed += 90;
        if (goalsAgainst === 0 && (p.position === 'GK' || p.position === 'CB' || p.position === 'LB' || p.position === 'RB')) {
          p.stats.cleanSheets++;
        }
        const base = getPositionRatingBaseline(p.position);
        const r = Number(clamp(base + (goalsFor - goalsAgainst) * 0.12 + rand(-0.55, 0.75), 5.0, 9.1).toFixed(1));
        p.stats.ratingSum += r;
        p.stats.ratingCount++;
        p.form = [...p.form, r].slice(-5);
      }
      if (goalsFor <= 0) return;
      for (let g = 0; g < goalsFor; g++) {
        const scorer = weightedPick(line.filter((p) => p.position !== 'GK'), (p) => (p.position === 'ST' ? 1.28 : ['LW', 'RW'].includes(p.position) ? 1.02 : p.position === 'AM' ? 0.90 : p.position === 'CM' ? 0.52 : 0.18) * getTraitGoalMultiplier(p));
        if (scorer) scorer.stats.goals++;
        if (Math.random() < 0.72) {
          const creator = weightedPick(line.filter((p) => p.id !== scorer?.id && p.position !== 'GK'), (p) => (['AM', 'LW', 'RW', 'CM'].includes(p.position) ? 1.25 : 0.55) * getTraitAssistMultiplier(p));
          if (creator) creator.stats.assists++;
        }
      }
    };
    addTeamStats(h.id, hg, ag);
    addTeamStats(a.id, ag, hg);
  }

  // Finish any pending cup rounds cleanly before building next season's brackets
  let endingCups = state.cups ?? [];
  const endTrophiesWon = [...(state.trophiesWon ?? [])];
  for (let w = 1; w <= state.totalWeeks + 12; w++) {
    const res = resolveCupRoundsForWeek(endingCups, clubs, w, state.userClubId, false);
    endingCups = res.cups;
    for (const tw of res.trophiesWon) {
      endTrophiesWon.push({ season: state.season, ...tw });
    }
    if (endingCups.every((c) => Boolean(c.championClubId))) break;
  }

  const userClubBefore = clubs.find((c) => c.id === state.userClubId) ?? clubs[0];
  const userLeagueIdBefore = state.userLeagueId ?? userClubBefore.leagueId ?? 'eng-1';
  const userLeagueDefBefore = LEAGUES[userLeagueIdBefore];
  const userLeagueClubs = clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === userLeagueIdBefore);
  const table = getSortedStandings(userLeagueClubs);
  const champion = table[0] ?? userClubBefore;
  const userFinish = Math.max(1, table.findIndex((c) => c.id === state.userClubId) + 1);
  const userPoints = table.find((c) => c.id === state.userClubId)?.points ?? 0;
  const leagueSize = table.length || 12;

  const leagueClubIds = new Set(userLeagueClubs.map((c) => c.id));
  const topScorer = [...players]
    .filter((p) => p.clubId && leagueClubIds.has(p.clubId))
    .sort((a, b) => b.stats.goals - a.stats.goals)[0];

  let breakoutName = '—';
  let breakoutGain = 0;
  for (const p of players) {
    const startOvr = state.seasonStartOveralls[p.id] ?? p.overall;
    const gain = p.overall - startOvr;
    if (gain > breakoutGain) {
      breakoutGain = gain;
      breakoutName = p.name;
    }
  }

  const expectedRank = [...userLeagueClubs].sort((a, b) => b.strength - a.strength).findIndex((c) => c.id === userClubBefore.id) + 1;
  const repBefore = state.managerReputation ?? 34;
  const repDelta = computeRepDelta(userLeagueDefBefore.division, userFinish, expectedRank, leagueSize);
  const repAfter = clamp(repBefore + repDelta, 15, 99);

  const relCount = userLeagueDefBefore.relegateCount ?? 2;
  const proCount = userLeagueDefBefore.promoteCount ?? 2;
  let outcome: 'Champion' | 'Promoted' | 'Relegated' | 'Stayed' = 'Stayed';
  if (userFinish === 1) outcome = 'Champion';
  else if (userLeagueDefBefore.division === 2 && userFinish <= proCount) outcome = 'Promoted';
  else if (userLeagueDefBefore.division === 1 && userFinish > leagueSize - relCount) outcome = 'Relegated';

  if (outcome === 'Champion') {
    endTrophiesWon.push({ season: state.season, competition: userLeagueDefBefore.name, clubName: champion.name });
  }

  const seasonTrophiesUser = endTrophiesWon
    .filter((t) => t.season === state.season && t.clubName === userClubBefore.name)
    .map((t) => t.competition);

  // Determine Board Sacking check!
  const isSacked =
    state.boardConfidence < 20 ||
    (outcome === 'Relegated' && expectedRank <= Math.ceil(leagueSize * 0.65));

  const finaleType: SeasonFinaleEvent['type'] = isSacked
    ? 'sacked'
    : outcome === 'Champion'
      ? 'champion'
      : outcome === 'Promoted'
        ? 'promoted'
        : outcome === 'Relegated'
          ? 'relegated'
          : userLeagueDefBefore.division === 1 && userFinish <= 6
            ? 'european'
            : 'mid-table';

  const mediaPack = buildSeasonEndMediaReaction({
    type: finaleType,
    clubName: userClubBefore.name,
    leagueName: userLeagueDefBefore.name,
    finalPosition: userFinish,
    points: userPoints,
    season: state.season,
    trophiesWon: seasonTrophiesUser,
  });

  const seasonFinaleEvent: SeasonFinaleEvent = {
    type: finaleType,
    season: state.season,
    clubId: userClubBefore.id,
    clubName: userClubBefore.name,
    leagueName: userLeagueDefBefore.name,
    finalPosition: userFinish,
    points: userPoints,
    ...mediaPack,
    trophiesWon: seasonTrophiesUser,
  };

  const sackedState: SackedState | null = isSacked
    ? {
        reason:
          outcome === 'Relegated'
            ? `Relegated from ${userLeagueDefBefore.name} despite expectations of a comfortable finish.`
            : `Board confidence collapsed to ${state.boardConfidence}% after a disappointing ${ordinal(userFinish)} place finish.`,
        clubId: userClubBefore.id,
        clubName: userClubBefore.name,
        season: state.season,
        week: state.totalWeeks,
        finalPosition: userFinish,
      }
    : null;

  const award: SeasonAward = {
    season: state.season,
    leagueId: userLeagueIdBefore,
    leagueName: userLeagueDefBefore.name,
    championName: champion.name,
    userFinish,
    goldenBootName: topScorer?.name ?? '—',
    goldenBootGoals: topScorer?.stats.goals ?? 0,
    breakoutPlayerName: breakoutName,
    breakoutGain: breakoutGain > 0 ? `+${breakoutGain} OVR` : '—',
  };

  // Process PROMOTION & RELEGATION across ALL 7 countries (3 for ENG/ESP/ITA/FRA/POR/NED, 2 for GER)
  const promoted: Array<{ clubName: string; countryName: string; toLeague: string }> = [];
  const relegated: Array<{ clubName: string; countryName: string; toLeague: string }> = [];
  const leagueMoves = new Map<string, { newLeagueId: typeof userLeagueIdBefore; budgetBonus: number }>();

  for (const country of COUNTRIES) {
    const d1Def = LEAGUES[country.d1];
    const d1Clubs = getSortedStandings(clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === country.d1));
    const d2Clubs = getSortedStandings(clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === country.d2));
    const moveCount = Math.min(d1Def.relegateCount ?? 2, d1Clubs.length, d2Clubs.length);

    for (let i = 0; i < moveCount; i++) {
      const goingDown = d1Clubs[d1Clubs.length - 1 - i];
      const goingUp = d2Clubs[i];
      if (goingDown) {
        leagueMoves.set(goingDown.id, { newLeagueId: country.d2, budgetBonus: -Math.round(Math.max(2, goingDown.budget * 0.25)) });
        relegated.push({ clubName: goingDown.name, countryName: country.name, toLeague: LEAGUES[country.d2].name });
      }
      if (goingUp) {
        leagueMoves.set(goingUp.id, { newLeagueId: country.d1, budgetBonus: 8 });
        promoted.push({ clubName: goingUp.name, countryName: country.name, toLeague: LEAGUES[country.d1].name });
      }
    }
  }

  const prizeBase = userLeagueDefBefore.prizePoolBase;
  const prizeMoney = Number(Math.max(prizeBase * 0.45, prizeBase + (leagueSize - userFinish) * (userLeagueDefBefore.division === 1 ? 1.5 : 0.6)).toFixed(1));
  const newSeason = state.season + 1;

  // Real-World Individual Awards (Ballon d'Or, Golden Boy, Yashin, European, All Leagues)
  const worldAwards = computeWorldSeasonAwards(
    state.season,
    clubs,
    players,
    endingCups,
    state.managers,
    { userClubId: state.userClubId, managerName: state.managerName },
  );

  // Archive Competition History (all 14 league champions + all cup champions & runners-up)
  const newCompHistory: CompetitionHistoryEntry[] = [];
  const clubNameLookup = new Map(clubs.map((c) => [c.id, c.name]));
  for (const country of COUNTRIES) {
    for (const lid of [country.d1, country.d2]) {
      const lTable = getSortedStandings(clubs.filter((c) => (c.leagueId ?? 'eng-1') === lid && !c.isGuestEuroClub));
      if (lTable[0]) {
        newCompHistory.push({
          season: state.season,
          competitionId: lid,
          competitionName: LEAGUES[lid].name,
          championClubId: lTable[0].id,
          championName: lTable[0].name,
          runnerUpName: lTable[1]?.name,
        });
      }
    }
  }
  for (const cup of endingCups) {
    if (cup.championClubId) {
      newCompHistory.push({
        season: state.season,
        competitionId: cup.id,
        competitionName: cup.name,
        championClubId: cup.championClubId,
        championName: clubNameLookup.get(cup.championClubId) ?? cup.championClubId,
        runnerUpName: cup.runnerUpClubId ? (clubNameLookup.get(cup.runnerUpClubId) ?? cup.runnerUpClubId) : undefined,
      });
    }
  }

  // Off-Season International Tournament (Euros / World Cup / AFCON / Copa América)
  const summerTournament = simulateOffSeasonInternationalTournament(state.season, players);

  // End-of-season AI Manager Movements
  const mgrBase = (state.managers ? [...state.managers] : buildInitialManagers(clubs, state.userClubId))
    .map((m) => ({ ...m }))
    .filter((m) => m.clubId !== state.userClubId || m.isUser || m.id === 'mgr-user');
  const existingUserMgr = mgrBase.find((m) => m.isUser || m.id === 'mgr-user');
  if (existingUserMgr) {
    existingUserMgr.name = state.managerName;
    existingUserMgr.clubId = state.userClubId;
    existingUserMgr.nationality = state.managerNationality ?? existingUserMgr.nationality;
    existingUserMgr.reputation = repAfter;
    existingUserMgr.favoredFormation = state.tactics.formation;
    existingUserMgr.seasonsAtClub = (existingUserMgr.seasonsAtClub ?? 1) + 1;
    existingUserMgr.trophiesWon = endTrophiesWon.filter((t) => t.clubName === userClubBefore.name).length;
  } else {
    mgrBase.push(
      buildUserManagerProfile(userClubBefore, {
        userClubId: state.userClubId,
        managerName: state.managerName,
        nationality: state.managerNationality,
        reputation: repAfter,
        formation: state.tactics.formation,
        mentality: state.tactics.mentality,
        seasonsAtClub: 2,
        trophiesWon: endTrophiesWon.filter((t) => t.clubName === userClubBefore.name).length,
      }),
    );
  }
  const seasonMgrMoves = simulateAiManagerMovements({
    clubs,
    managers: mgrBase,
    userClubId: state.userClubId,
    season: state.season,
    week: state.totalWeeks,
    maxMoves: 5,
  });

  // Capture pre-reset league champion IDs, standings ranks, expected ranks & European qualification scores
  const allLeagueChampionIds = new Set<string>();
  const seasonFinishScores: Record<string, number> = {};
  const finishByClubId = new Map<string, { division: 1 | 2; finish: number; expectedRank: number; euroSpot: 'ucl' | 'uel' | 'uecl' | null }>();
  for (const country of COUNTRIES) {
    for (const lid of [country.d1, country.d2]) {
      const leagueClubsRaw = clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === lid);
      const lStandings = getSortedStandings(leagueClubsRaw);
      const strengthOrder = [...leagueClubsRaw].sort((a, b) => b.strength - a.strength);
      const div: 1 | 2 = lid === country.d1 ? 1 : 2;
      if (lStandings[0]) allLeagueChampionIds.add(lStandings[0].id);
      lStandings.forEach((c, idx) => {
        const finish = idx + 1;
        const expectedRank = Math.max(1, strengthOrder.findIndex((s) => s.id === c.id) + 1);
        const euroSpot: 'ucl' | 'uel' | 'uecl' | null =
          div === 1
            ? finish <= 4
              ? 'ucl'
              : finish <= 6
                ? 'uel'
                : finish === 7
                  ? 'uecl'
                  : null
            : null;
        finishByClubId.set(c.id, { division: div, finish, expectedRank, euroSpot });
        if (div === 1) {
          // Strong reward for actual final league position (top-4 heavily weighted for UCL) + reputation/strength tiebreak
          seasonFinishScores[c.id] = (lStandings.length - idx) * 18 + (c.points || 0) * 1.1 + c.reputation * 0.4 + c.strength * 0.35;
        }
      });
    }
  }
  for (const c of clubs) {
    if (c.isGuestEuroClub) {
      seasonFinishScores[c.id] = c.reputation * 1.9 + c.strength * 1.7 + 120;
    }
  }

  const userClubRepBefore = userClubBefore.reputation;
  const userClubTierBefore = userClubBefore.reputationTier ?? getReputationTier(userClubRepBefore);

  const resetClubs = clubs.map((c) => {
    const move = leagueMoves.get(c.id);
    const nextLeagueId = c.isGuestEuroClub ? undefined : (move ? move.newLeagueId : (c.leagueId ?? 'eng-1'));
    const divBump = move ? move.budgetBonus : 0;
    const preDiv: 1 | 2 = c.isGuestEuroClub ? 1 : (LEAGUES[c.leagueId ?? 'eng-1']?.division ?? 1);
    const nextDiv: 1 | 2 = nextLeagueId ? LEAGUES[nextLeagueId].division : 1;
    const isNextD1 = nextDiv === 1;
    const baseAdd = isNextD1 ? rand(3, 8) : rand(1.5, 4.5);
    const nextBudget = Number(clamp(c.budget + baseAdd + divBump, 1, isNextD1 ? 260 : 75).toFixed(1));
    const isLeagueChampion = allLeagueChampionIds.has(c.id);
    const clubSeasonTrophies = endTrophiesWon
      .filter((t) => t.season === state.season && t.clubName === c.name)
      .map((t) => t.competition);
    const wonCount = clubSeasonTrophies.length;
    const preLeagueName = LEAGUES[c.leagueId ?? 'eng-1']?.name;
    const alreadyCountedLeague = preLeagueName ? clubSeasonTrophies.includes(preLeagueName) : false;
    const extraLeagueTrophy = isLeagueChampion && !alreadyCountedLeague ? 1 : 0;
    const fin = finishByClubId.get(c.id);
    const promotedClub = Boolean(move && preDiv === 2 && nextDiv === 1);
    const relegatedClub = Boolean(move && preDiv === 1 && nextDiv === 2);
    const repOutcome = computeClubReputationDelta({
      reputation: c.reputation,
      division: fin?.division ?? preDiv,
      finish: fin?.finish ?? 1,
      expectedRank: fin?.expectedRank ?? 1,
      promoted: promotedClub,
      relegated: relegatedClub,
      isLeagueChampion,
      isGuestEuroClub: c.isGuestEuroClub,
      trophies: clubSeasonTrophies,
      euroSpot: fin?.euroSpot ?? null,
    });
    const baseHistory = c.history ?? getClubHistory(c);
    return {
      ...c,
      leagueId: nextLeagueId,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      form: [],
      budget: nextBudget,
      reputation: repOutcome.nextReputation,
      reputationTier: getReputationTier(repOutcome.nextReputation),
      history: {
        ...baseHistory,
        trophiesCount: baseHistory.trophiesCount + wonCount + extraLeagueTrophy,
        majorHonours: isLeagueChampion
          ? [`S${state.season} League Champion`, ...baseHistory.majorHonours].slice(0, 6)
          : [...baseHistory.majorHonours],
        legends: [...baseHistory.legends],
      },
    };
  });

  const clubNameMap = new Map(clubs.map((c) => [c.id, c.name]));

  // Final Pre-Rollover AI Sweep: give AI clubs one last chance to lock down essential expiring players
  const preRolloverRenewal = runAiContractRenewals({
    players,
    clubs,
    userClubId: state.userClubId,
    season: state.season,
    week: state.totalWeeks,
    totalWeeks: state.totalWeeks,
    mode: 'pre-rollover',
    maxNewsItems: 0,
  });
  players = preRolloverRenewal.players;

  const completedBosmanMoves: Array<{
    playerId: string;
    name: string;
    overall: number;
    fromClubId: string | null;
    fromClubName: string;
    toClubId: string;
    toClubName: string;
    wage: number;
    years: number;
  }> = [];
  const departedUserPlayerIds = new Set<string>();

  // Capture pre-rollover injury status, clubs, and Ballon d'Or winners before aging/Bosman/reset
  const preRolloverInjuryIds = new Set<string>();
  const preRolloverClubById = new Map<string, string | null>();
  for (const p of players) {
    if (p.injury) preRolloverInjuryIds.add(p.id);
    preRolloverClubById.set(p.id, p.loanedFromClubId ? p.loanedFromClubId : p.clubId);
  }
  const formerBallonDorIds = new Set<string>();
  for (const awSeason of state.awardsHistory ?? []) {
    for (const aw of awSeason.awards ?? []) {
      if (aw.playerId && aw.title.toLowerCase().includes("ballon d'or")) {
        formerBallonDorIds.add(aw.playerId);
      }
    }
  }

  // Record career history, return loaned players, honor Bosman moves, age everyone, decrement contracts & reset stats
  players = players.map((p) => {
    const returnedClubId = p.loanedFromClubId ? p.loanedFromClubId : p.clubId;
    const prevClubName = p.loanedToClubId ? `${clubNameMap.get(p.loanedToClubId) ?? 'Loan'} (Loan)` : (p.clubId ? clubNameMap.get(p.clubId) ?? 'Club' : 'Free Agent');
    const hasSeasonActivity =
      p.stats.appearances > 0 ||
      p.stats.goals > 0 ||
      p.stats.assists > 0 ||
      p.stats.cleanSheets > 0 ||
      p.stats.minutesPlayed > 0;
    const prevHistoryClean = (p.careerHistory ?? []).filter((h) => h.season !== state.season);
    const newCareer = hasSeasonActivity
      ? [
          ...prevHistoryClean.slice(-19),
          {
            season: state.season,
            clubId: p.loanedToClubId ?? p.clubId ?? 'free',
            clubName: prevClubName,
            apps: p.stats.appearances,
            goals: p.stats.goals,
            assists: p.stats.assists,
            cleanSheets: p.stats.cleanSheets,
            avgRating: p.stats.ratingCount > 0 ? Number((p.stats.ratingSum / p.stats.ratingCount).toFixed(2)) : 6.5,
            motm: p.stats.motm,
            yellowCards: p.stats.yellowCards,
            redCards: p.stats.redCards,
            overall: p.overall,
          },
        ].sort((a, b) => a.season - b.season)
      : [...(p.careerHistory ?? [])].sort((a, b) => a.season - b.season);

    const isFrozen = Boolean(state.liveEditorCheats?.freezeAttributes || p.freezeAttributes);
    const age = p.age + 1;
    let overall = p.overall;
    let nextAttrs = p.attributes;
    let nextPotential = p.potential;
    const declineStartAge = p.position === 'GK' ? 35 : 31;
    if (!isFrozen) {
      if (age >= declineStartAge) {
        const declined = applyAgingDecline(p, age);
        overall = declined.overall;
        nextAttrs = declined.attributes;
        nextPotential = Math.min(p.potential, overall);
      } else if (age <= 22 && overall < p.potential) {
        overall = Math.min(p.potential, overall + randInt(1, 2));
        const delta = overall - p.overall;
        if (delta > 0) nextAttrs = nudgeAttributes(p.attributes, delta, p.position);
      } else if (age <= 29 && p.position === 'GK' && overall < p.potential && Math.random() < 0.72) {
        overall = Math.min(p.potential, overall + 1);
        const delta = overall - p.overall;
        if (delta > 0) nextAttrs = nudgeAttributes(p.attributes, delta, p.position);
      }
    }
    // 1) Honor pending Bosman pre-contract transfers FIRST (effective July 1 / start of newSeason)
    const bosman = p.preContractAgreement && p.preContractAgreement.effectiveSeason <= newSeason
      ? p.preContractAgreement
      : null;
    if (bosman) {
      if (returnedClubId === state.userClubId && bosman.toClubId !== state.userClubId) {
        departedUserPlayerIds.add(p.id);
      }
      completedBosmanMoves.push({
        playerId: p.id,
        name: p.name,
        overall,
        fromClubId: returnedClubId,
        fromClubName: returnedClubId ? (clubNameMap.get(returnedClubId) ?? 'Club') : 'Free Agent',
        toClubId: bosman.toClubId,
        toClubName: bosman.toClubName || clubNameMap.get(bosman.toClubId) || 'Club',
        wage: bosman.wage,
        years: bosman.years,
      });
    }
    const effectiveClubId = bosman ? bosman.toClubId : returnedClubId;
    // 2) Decrement contractYears by 1 across ALL User and AI senior players (no Math.max(1,...) clamp!)
    const contractYears = bosman
      ? bosman.years
      : effectiveClubId
        ? p.isYouthProspect
          ? Math.max(1, p.contractYears)
          : p.contractYears - 1
        : 0;
    const effectiveWage = bosman ? bosman.wage : p.wage;
    const marketValue = effectiveClubId === null
      ? (p.clubId === null ? p.marketValue : 0)
      : estimateBaseValue(overall, age, p.potential, p.demandScore, p.isBreakout);

    // Dynamic Club Legend / Icon progression for players thriving at user's club
    const stayedAtUser = !bosman && returnedClubId === state.userClubId && p.clubId === state.userClubId && !p.isYouthProspect;
    const nextClubSeasons = stayedAtUser ? (p.clubSeasons ?? 0) + 1 : (p.clubSeasons ?? 0);
    const nextClubTrophies = stayedAtUser ? (p.clubTrophies ?? 0) + seasonTrophiesUser.length : (p.clubTrophies ?? 0);
    const nextClubCaps = p.clubCaps ?? 0;
    let nextLegendStatus = p.clubLegendStatus;
    if (stayedAtUser) {
      const goals = p.clubGoals ?? p.stats.goals;
      const score = nextClubSeasons * 12 + nextClubCaps * 0.45 + goals * 0.7 + nextClubTrophies * 18;
      if (score >= 120 || (nextClubSeasons >= 5 && nextClubTrophies >= 2)) nextLegendStatus = 'Legend';
      else if (score >= 72 || (nextClubSeasons >= 3 && nextClubTrophies >= 1)) nextLegendStatus = 'Icon';
      else if (score >= 38) nextLegendStatus = 'Favoured';
    }

    return {
      ...p,
      clubId: effectiveClubId,
      preContractAgreement: bosman ? null : p.preContractAgreement,
      transferListed: bosman ? false : p.transferListed,
      wage: effectiveWage,
      loanedFromClubId: undefined,
      loanedToClubId: undefined,
      loanReturnSeason: undefined,
      loanWagePct: undefined,
      loanBuyOption: undefined,
      loanStartOvr: undefined,
      loanStartSeason: undefined,
      loanStartWeek: undefined,
      transferUnrest: undefined,
      consecutiveBenched: 0,
      clubSeasons: bosman ? 0 : nextClubSeasons,
      clubTrophies: bosman ? 0 : nextClubTrophies,
      clubCaps: bosman ? 0 : nextClubCaps,
      clubLegendStatus: bosman ? undefined : nextLegendStatus,
      addOnClause: bosman ? null : p.addOnClause,
      sellOnClause: bosman ? null : p.sellOnClause,
      playingTimeHappiness: bosman ? 'Happy' : p.playingTimeHappiness,
      age,
      overall,
      potential: Math.max(overall, nextPotential),
      attributes: nextAttrs,
      contractYears,
      marketValue,
      prevMarketValue: p.marketValue,
      fitness: 98,
      sharpness: 75,
      injury: null as Player['injury'],
      yellowAccumulator: 0,
      suspendedMatches: p.suspendedMatches ?? 0,
      isBreakout: false,
      breakoutMomentum: age <= 23 && p.potential > overall + 3 ? randInt(38, 66) : randInt(10, 28),
      careerHistory: newCareer,
      stats: {
        appearances: 0,
        goals: 0,
        assists: 0,
        cleanSheets: 0,
        yellowCards: 0,
        redCards: 0,
        ratingSum: 0,
        ratingCount: 0,
        minutesPlayed: 0,
        motm: 0,
      },
      valueHistory: [...p.valueHistory.slice(-2), { week: 0, season: newSeason, value: marketValue }],
    };
  });

  // 2b) RETIREMENTS (User, AI Clubs & Free Agents) — evaluated before Free Agent contract release
  // so retiring players on expiring deals are announced as retiring rather than released.
  const retiredPlayerIds = new Set<string>();
  const retiredUserPlayers: Array<{ id: string; name: string; age: number; position: Position; overall: number; isLegend: boolean }> = [];
  const retiredIconPlayers: Array<{ id: string; name: string; age: number; position: Position; overall: number; clubName: string; isBallonDor: boolean }> = [];
  let retiredAiCount = 0;
  let retiredFreeAgentCount = 0;

  players = players.filter((p) => {
    const preClubId = preRolloverClubById.get(p.id) ?? p.clubId;
    const isFreeAgent = preClubId === null;
    const isUser = preClubId === state.userClubId;
    const wasInjured = preRolloverInjuryIds.has(p.id);
    const chance = computeRetirementChance(p, { isFreeAgent, wasInjured });
    if (chance <= 0 || Math.random() >= chance) return true;

    retiredPlayerIds.add(p.id);
    const preClubName = preClubId ? (clubNameMap.get(preClubId) ?? 'Club') : 'Free Agent';
    const isBallonDor = formerBallonDorIds.has(p.id);
    const isClubLegend = p.clubLegendStatus === 'Legend' || p.clubLegendStatus === 'Icon' || Boolean(p.isLegend);
    const isIcon = p.overall >= 84 || isBallonDor || isClubLegend;

    if (isUser) {
      departedUserPlayerIds.add(p.id);
      retiredUserPlayers.push({
        id: p.id,
        name: p.name,
        age: p.age,
        position: p.position,
        overall: p.overall,
        isLegend: isClubLegend,
      });
    } else if (isFreeAgent) {
      retiredFreeAgentCount++;
    } else {
      retiredAiCount++;
    }

    if (isIcon && !isUser) {
      retiredIconPlayers.push({
        id: p.id,
        name: p.name,
        age: p.age,
        position: p.position,
        overall: p.overall,
        clubName: preClubName,
        isBallonDor,
      });
    }
    return false;
  });

  // Clear retired players from ALL mentor links (User & AI)
  if (retiredPlayerIds.size > 0) {
    players = players.map((p) =>
      p.mentorId && retiredPlayerIds.has(p.mentorId) ? { ...p, mentorId: null } : p,
    );
  }

  // 3) RELEASE EXPIRED PLAYERS (contractYears <= 0) TO FREE AGENTS
  const releasedUserPlayers: Array<{ id: string; name: string; position: Position; overall: number }> = [];
  const releasedAiPlayers: Array<{ id: string; name: string; position: Position; overall: number; fromClubName: string }> = [];
  let guardrailKeptAiCount = 0;

  // User Club: every unrenewed expired senior player becomes a Free Agent (€0 value, 0 yrs)
  players = players.map((p) => {
    if (p.clubId !== state.userClubId || p.isYouthProspect || p.contractYears > 0) return p;
    departedUserPlayerIds.add(p.id);
    releasedUserPlayers.push({ id: p.id, name: p.name, position: p.position, overall: p.overall });
    return {
      ...p,
      clubId: null,
      contractYears: 0,
      marketValue: 0,
      prevMarketValue: p.marketValue,
      wage: Math.max(5, Math.round(p.wage * 0.8)),
      transferListed: false,
      transferUnrest: undefined,
      playingTimeHappiness: 'Happy',
      preContractAgreement: null,
      addOnClause: null,
      sellOnClause: null,
      clubSeasons: 0,
      clubTrophies: 0,
      clubCaps: 0,
      clubLegendStatus: undefined,
      valueHistory: [...p.valueHistory.slice(-2), { week: 0, season: newSeason, value: 0 }],
    };
  });

  // AI Clubs: release expired senior players to Free Agents while enforcing >= 18 seniors & >= 2 GKs
  const aiSeniorCounts = new Map<string, number>();
  const aiGkCounts = new Map<string, number>();
  const aiExpiredByClub = new Map<string, Player[]>();
  for (const p of players) {
    if (!p.clubId || p.clubId === state.userClubId || p.isYouthProspect) continue;
    aiSeniorCounts.set(p.clubId, (aiSeniorCounts.get(p.clubId) ?? 0) + 1);
    if (p.position === 'GK') {
      aiGkCounts.set(p.clubId, (aiGkCounts.get(p.clubId) ?? 0) + 1);
    }
    if (p.contractYears <= 0) {
      let list = aiExpiredByClub.get(p.clubId);
      if (!list) {
        list = [];
        aiExpiredByClub.set(p.clubId, list);
      }
      list.push(p);
    }
  }

  const aiReleaseIds = new Set<string>();
  const aiEmergencyExtendIds = new Set<string>();
  for (const [clubId, expiredList] of aiExpiredByClub.entries()) {
    let remainingCount = aiSeniorCounts.get(clubId) ?? 0;
    let remainingGks = aiGkCounts.get(clubId) ?? 0;
    // Release lowest-rated / oldest expiring players first; protect higher-rated core & GKs if near floor
    const ordered = [...expiredList].sort((a, b) => a.overall - b.overall || b.age - a.age);
    for (const p of ordered) {
      const canReleaseCount = remainingCount > 18;
      const canReleaseGk = p.position !== 'GK' || remainingGks > 2;
      if (canReleaseCount && canReleaseGk) {
        aiReleaseIds.add(p.id);
        remainingCount--;
        if (p.position === 'GK') remainingGks--;
        releasedAiPlayers.push({
          id: p.id,
          name: p.name,
          position: p.position,
          overall: p.overall,
          fromClubName: clubNameMap.get(clubId) ?? 'Club',
        });
      } else {
        aiEmergencyExtendIds.add(p.id);
        guardrailKeptAiCount++;
      }
    }
  }

  if (aiReleaseIds.size > 0 || aiEmergencyExtendIds.size > 0) {
    players = players.map((p) => {
      if (aiReleaseIds.has(p.id)) {
        return {
          ...p,
          clubId: null,
          contractYears: 0,
          marketValue: 0,
          prevMarketValue: p.marketValue,
          wage: Math.max(5, Math.round(p.wage * 0.8)),
          transferListed: false,
          transferUnrest: undefined,
          playingTimeHappiness: 'Happy',
          preContractAgreement: null,
          addOnClause: null,
          sellOnClause: null,
          clubSeasons: 0,
          clubTrophies: 0,
          clubCaps: 0,
          clubLegendStatus: undefined,
          valueHistory: [...p.valueHistory.slice(-2), { week: 0, season: newSeason, value: 0 }],
        };
      }
      if (aiEmergencyExtendIds.has(p.id)) {
        return {
          ...p,
          contractYears: 1,
          wage: Math.max(8, Math.min(p.wage, estimateWage(p.overall, p.age))),
        };
      }
      return p;
    });
  }

  // Clear departed players from user youth mentor links
  if (departedUserPlayerIds.size > 0) {
    players = players.map((p) =>
      p.mentorId && departedUserPlayerIds.has(p.mentorId) ? { ...p, mentorId: null } : p,
    );
  }

  const contractRolloverNews: NewsItem[] = [];
  if (retiredUserPlayers.length > 0) {
    const primary = retiredUserPlayers[0];
    const headline =
      retiredUserPlayers.length === 1
        ? `${primary.isLegend ? 'End of an Era: ' : 'Retirement: '}${primary.name} hangs up his boots at ${primary.age}`
        : `Squad Retirements: ${retiredUserPlayers.length} players retire at ${userClubBefore.name}`;
    const summaryList = retiredUserPlayers
      .map((p) => `${p.name} (${p.position}, age ${p.age}, ${p.overall} OVR${p.isLegend ? ', Club Legend' : ''})`)
      .join(', ');
    contractRolloverNews.push({
      id: `news-user-retire-s${newSeason}`,
      week: 1,
      season: newSeason,
      category: 'Board',
      title: headline,
      body: `${summaryList} announced their retirement from professional football following the ${state.season} campaign and were honored by ${userClubBefore.name}.`,
      read: false,
      clubId: userClubBefore.id,
      playerId: primary.id,
      impact: `${retiredUserPlayers.length} Retired`,
    });
  }
  if (retiredIconPlayers.length > 0) {
    const topIcons = [...retiredIconPlayers]
      .sort((a, b) => (b.isBallonDor ? 200 : 0) + b.overall - ((a.isBallonDor ? 200 : 0) + a.overall))
      .slice(0, 6);
    const totalGlobalRetired = retiredUserPlayers.length + retiredAiCount + retiredFreeAgentCount;
    contractRolloverNews.push({
      id: `news-world-retire-s${newSeason}`,
      week: 1,
      season: newSeason,
      category: 'Media',
      title: `World Football Farewells: ${topIcons[0].name}${topIcons.length > 1 ? ` & ${topIcons.length - 1} more icons retire` : ' retires'}`,
      body: `${topIcons.map((p) => `${p.name} (${p.age}, ${p.position}, ${p.clubName}${p.isBallonDor ? ", Ballon d'Or winner" : ''})`).join(', ')} called time on their careers. Across the football world, ${totalGlobalRetired} players retired this summer.`,
      read: false,
      impact: `${totalGlobalRetired} Retired`,
    });
  }
  if (releasedUserPlayers.length > 0) {
    const names = releasedUserPlayers
      .slice(0, 6)
      .map((p) => `${p.name} (${p.position} ${p.overall})`)
      .join(', ');
    const extra = releasedUserPlayers.length > 6 ? ` +${releasedUserPlayers.length - 6} more` : '';
    contractRolloverNews.push({
      id: `news-user-expired-s${newSeason}`,
      week: 1,
      season: newSeason,
      category: 'Transfer',
      title: `Contracts Expired: ${releasedUserPlayers.length} player${releasedUserPlayers.length === 1 ? '' : 's'} departed as Free Agent${releasedUserPlayers.length === 1 ? '' : 's'}`,
      body: `${names}${extra} left ${userClubBefore.name} after reaching the end of their contracts and entered the Free Agent pool.`,
      read: false,
      clubId: userClubBefore.id,
      impact: `${releasedUserPlayers.length} Released`,
    });
  }
  const userBosmanIn = completedBosmanMoves.filter((m) => m.toClubId === state.userClubId);
  const userBosmanOut = completedBosmanMoves.filter((m) => m.fromClubId === state.userClubId && m.toClubId !== state.userClubId);
  if (userBosmanIn.length > 0 || userBosmanOut.length > 0) {
    const parts: string[] = [];
    if (userBosmanIn.length > 0) {
      parts.push(`Arrivals: ${userBosmanIn.map((m) => `${m.name} (${m.overall}) from ${m.fromClubName}`).join(', ')}.`);
    }
    if (userBosmanOut.length > 0) {
      parts.push(`Departures: ${userBosmanOut.map((m) => `${m.name} (${m.overall}) to ${m.toClubName}`).join(', ')}.`);
    }
    contractRolloverNews.push({
      id: `news-user-bosman-s${newSeason}`,
      week: 1,
      season: newSeason,
      category: 'Transfer',
      title: `July 1 Bosman Moves: ${userBosmanIn.length} in, ${userBosmanOut.length} out`,
      body: parts.join(' '),
      read: false,
      clubId: userClubBefore.id,
      impact: 'Bosman',
    });
  }
  if (releasedAiPlayers.length > 0) {
    const topReleased = [...releasedAiPlayers].sort((a, b) => b.overall - a.overall).slice(0, 5);
    contractRolloverNews.push({
      id: `news-fa-wave-s${newSeason}`,
      week: 1,
      season: newSeason,
      category: 'Transfer',
      title: `Free Agent Market Refresh: ${releasedAiPlayers.length} players released`,
      body: `${releasedAiPlayers.length} out-of-contract players entered the Free Agent pool on July 1${topReleased.length > 0 ? `, headlined by ${topReleased.map((p) => `${p.name} (${p.overall})`).join(', ')}` : ''}.${guardrailKeptAiCount > 0 ? ` (${guardrailKeptAiCount} squad-depth extensions kept clubs above minimum size.)` : ''}`,
      read: false,
      impact: `${releasedAiPlayers.length} Free Agents`,
    });
  }

  // Keep user tactics clean of departed / expired / Bosman-out players before Auto Squad sync
  const cleanedUserTactics: TacticsConfig =
    departedUserPlayerIds.size > 0
      ? {
          ...state.tactics,
          slotPlayerIds: state.tactics.slotPlayerIds.map((pid) => (pid && departedUserPlayerIds.has(pid) ? '' : pid)),
          benchPlayerIds: (state.tactics.benchPlayerIds ?? []).filter((pid) => pid && !departedUserPlayerIds.has(pid)),
        }
      : state.tactics;

  // Sync dynamic user club legends/icons into club history
  const userResetClub = resetClubs.find((c) => c.id === state.userClubId);
  if (userResetClub && userResetClub.history) {
    const dynamicLegends = players
      .filter((p) => p.clubId === state.userClubId && p.clubLegendStatus)
      .sort((a, b) => (b.clubLegendStatus === 'Legend' ? 3 : b.clubLegendStatus === 'Icon' ? 2 : 1) - (a.clubLegendStatus === 'Legend' ? 3 : a.clubLegendStatus === 'Icon' ? 2 : 1));
    for (const dl of dynamicLegends) {
      if (!userResetClub.history.legends.some((l) => l.name === dl.name)) {
        userResetClub.history.legends.unshift({
          name: dl.name,
          status: dl.clubLegendStatus === 'Legend' ? 'Legend' : 'Icon',
          era: `S${Math.max(1, state.season - (dl.clubSeasons ?? 1) + 1)}–S${state.season}`,
          role: `${dl.position} · ${dl.clubCaps ?? 0} caps · ${dl.clubGoals ?? 0} goals · ${dl.clubTrophies ?? 0} trophies`,
          dynamic: true,
        });
      }
    }
    userResetClub.history.legends = userResetClub.history.legends.slice(0, 10);
  }

  // Global AI Youth Intake Pipeline: 2–3 newgens (16–18yo) per AI club across all 14 leagues + squad-cap trimming (22–28)
  const intakeMode: 'rollover' | 'catch-up' =
    !state.aiYouthCatchUpDone && newSeason >= 2 && computeAiAvgU21PerClub(players, resetClubs, state.userClubId) < AI_U21_SHORTAGE_THRESHOLD
      ? 'catch-up'
      : 'rollover';
  const aiIntakeRes = runGlobalAiYouthIntake({
    players,
    clubs: resetClubs,
    userClubId: state.userClubId,
    season: newSeason,
    mode: intakeMode,
  });
  players = aiIntakeRes.players;
  const aiPromotedNews: NewsItem[] = [...aiIntakeRes.newsItems];

  // Facility Tech Era advancement & multi-year science obsolescence check
  const prevTechEra = state.facilityTechEra ?? getWorldTechEra(state.season);
  const nextTechEra = getWorldTechEra(newSeason);
  const nextEraMeta = getTechEraMeta(nextTechEra);
  const nextFacilities: Record<FacilityKey, FacilityLevel> = {
    stadium: { ...state.facilities.stadium },
    training: { ...state.facilities.training },
    academy: { ...state.facilities.academy },
    medical: { ...state.facilities.medical },
    commercial: { ...state.facilities.commercial },
  };
  const facilityAgingNews: NewsItem[] = [];
  if (nextTechEra > prevTechEra) {
    facilityAgingNews.push({
      id: `news-tech-era-s${newSeason}`,
      week: 1,
      season: newSeason,
      category: 'Stadium',
      title: `Global Football Science reaches ${nextEraMeta.shortLabel}: ${nextEraMeta.label}`,
      body: `New sports science, recovery, and analytics breakthroughs have raised world standards. Upgrading or modernizing facilities now unlocks stronger ${nextEraMeta.shortLabel} (+${Math.round((nextEraMeta.boostMult - 1) * 100)}%) boosts.`,
      read: false,
      clubId: userClubBefore.id,
      impact: nextEraMeta.shortLabel,
    });
  }
  const downgradedNames: string[] = [];
  (Object.keys(nextFacilities) as FacilityKey[]).forEach((key) => {
    const fac = nextFacilities[key];
    const lastSeason = fac.lastUpgradedSeason ?? state.season;
    const facEra = fac.techEra ?? 1;
    const yearsSince = newSeason - lastSeason;
    const minYearsForEraSlip = key === 'stadium' ? 3 : 2;
    const minYearsForAgeSlip = key === 'stadium' ? 5 : 4;
    const shouldSlip =
      fac.level > 1 &&
      ((nextTechEra > facEra && yearsSince >= minYearsForEraSlip) || yearsSince >= minYearsForAgeSlip);

    if (shouldSlip) {
      fac.level = Math.max(1, fac.level - 1);
      fac.downgradedWarning = true;
      fac.lastUpgradedSeason = newSeason - 1;
      const baseCost = key === 'stadium' ? 14 : key === 'training' ? 12 : key === 'academy' ? 11 : key === 'medical' ? 10 : 11;
      fac.upgradeCost = Math.round(baseCost * (0.95 + (fac.level - 1) * 0.25 + (nextTechEra - 1) * 0.14));
      fac.benefitLabel = formatFacilityBenefitLabel(fac, key === 'stadium' ? userClubBefore.stadiumCapacity : undefined);
      downgradedNames.push(`${fac.name} (Lv ${fac.level})`);
    } else {
      fac.techEra = facEra;
      fac.lastUpgradedSeason = lastSeason;
      fac.benefitLabel = formatFacilityBenefitLabel(fac, key === 'stadium' ? userClubBefore.stadiumCapacity : undefined);
    }
  });
  if (downgradedNames.length > 0) {
    facilityAgingNews.push({
      id: `news-fac-slip-s${newSeason}`,
      week: 1,
      season: newSeason,
      category: 'Stadium',
      title: `Facilities lagging behind modern science (${downgradedNames.length} slipped)`,
      body: `Due to rapid advancements in sports science and technology, ${downgradedNames.join(', ')} dropped a tier relative to elite standards. Upgrade them to regain level and unlock ${nextEraMeta.shortLabel} boosts.`,
      read: false,
      clubId: userClubBefore.id,
      impact: 'Action Needed',
    });
  }

  // Prevent academy prospects from staying stuck past age 21+: auto-graduate ready 21+ players & release 22+ overflow
  const agedOutNews: NewsItem[] = [];
  const nextSeniorUserCountStart = players.filter((p) => p.clubId === state.userClubId && !p.isYouthProspect).length;
  let extraPromotedAtRollover = 0;
  players = players.filter((p) => {
    if (p.clubId !== state.userClubId || !p.isYouthProspect || p.age < 21) return true;
    const readyForSenior = p.overall >= Math.max(60, userClubBefore.strength - 14);
    if (readyForSenior && nextSeniorUserCountStart + extraPromotedAtRollover < 30) {
      p.isYouthProspect = false;
      p.wage = Math.max(8, p.wage + 4);
      extraPromotedAtRollover++;
      agedOutNews.push({
        id: `news-grad-${p.id}-s${newSeason}`,
        week: 1,
        season: newSeason,
        category: 'Youth',
        title: `Academy Graduate: ${p.name} joins the senior squad`,
        body: `${p.name} (${p.age}, ${p.position}, ${p.overall} OVR) aged out of the academy and graduated into first-team football for Season ${newSeason}.`,
        read: false,
        playerId: p.id,
        clubId: userClubBefore.id,
        impact: 'Graduated',
      });
      return true;
    }
    if (p.age >= 22) {
      agedOutNews.push({
        id: `news-agedout-${p.id}-s${newSeason}`,
        week: 1,
        season: newSeason,
        category: 'Youth',
        title: `${p.name} departs academy at 22`,
        body: `${p.name} (${p.position}, ${p.overall} OVR) reached the upper academy age limit without earning a senior contract and was released.`,
        read: false,
        clubId: userClubBefore.id,
        impact: 'Released',
      });
      return false;
    }
    return true;
  });

  // Annual Interactive Youth Intake Day: generate 3–5 prospects held in pendingYouthIntake for manager review!
  const facImpact = getFacilityImpactSummary(nextFacilities);
  const newYouth = generateYouthIntakeClass({
    existingPlayers: players,
    userClub: userClubBefore,
    facilities: nextFacilities,
    coaches: state.training?.coaches ?? [],
    scouts: state.scouts,
    season: newSeason,
  });

  const nextScouts = state.scouts.map((sc) => ({
    ...sc,
    assignedPlayerIds: sc.assignedPlayerIds.filter((pid) => {
      const target = players.find((p) => p.id === pid);
      return Boolean(target && target.scoutProgress < 100);
    }),
  }));

  const userClub = resetClubs.find((c) => c.id === state.userClubId)!;
  const newUserLeagueId = userClub.leagueId ?? 'eng-1';
  const newUserLeagueDef = LEAGUES[newUserLeagueId];
  const newLeagueSize = resetClubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === newUserLeagueId).length;
  const newTotalWeeks = Math.max(22, (newLeagueSize - 1) * 2);

  const seasonStartOveralls: Record<string, number> = {};
  for (const p of players) seasonStartOveralls[p.id] = p.overall;

  const newFixtures = generateFixtures(resetClubs);
  const newCups = buildSeasonCups(resetClubs, newSeason, userClub.country ?? 'ENG', newTotalWeeks, seasonFinishScores);

  const promoBonus = outcome === 'Promoted' || (outcome === 'Champion' && userLeagueDefBefore.division === 2) ? 8 : 0;
  const newCash = Number((state.cashBalance + prizeMoney + promoBonus).toFixed(1));
  const budgetCap = Math.max(0, newCash + 15);
  const minBudget = newCash < -18 || budgetCap < 2 ? 0 : 2;
  const newBudget = Number(clamp(state.transferBudget + (prizeMoney + promoBonus) * 0.55, minBudget, budgetCap).toFixed(1));

  // Refresh sponsor deals: decrement remaining years and renew expired slots at current club standing
  const freshDefaults = buildDefaultSponsors(userClub, state.facilities.commercial.level, newSeason);
  const nextSponsors = (state.sponsors && state.sponsors.length > 0 ? state.sponsors : freshDefaults).map((sp) => {
    const nextYears = sp.yearsRemaining - 1;
    if (nextYears <= 0) {
      const replacement = freshDefaults.find((d) => d.slot === sp.slot);
      return replacement ? { ...replacement, id: `sp-${sp.slot}-${userClub.id}-s${newSeason}`, yearsRemaining: replacement.yearsRemaining } : { ...sp, yearsRemaining: 1 };
    }
    return { ...sp, yearsRemaining: nextYears };
  });

  // Dynamically update wage budget for the new season (promotion boost / gentle relegation drop / current payroll sync)
  const nextSquadWkWageK = getClubWeeklyWageK(players, userClub.id, state.training?.coaches ?? []);
  const nextTvWeeklyM = getLeagueWeeklyBroadcastM(userClub, newUserLeagueId);
  const nextSponsorWeeklyM = getTotalWeeklySponsorIncome(nextSponsors);
  const nextGateWeeklyEstM = ((userClub.stadiumCapacity * 0.84 * (newUserLeagueDef.division === 1 ? 52 : 34)) / 1_000_000) * 0.5 * facImpact.stadiumRevenueMult;
  const revBasedWageCapK = Math.round(((nextTvWeeklyM + nextSponsorWeeklyM + nextGateWeeklyEstM) * 0.72) * 1000);
  const divAdj =
    outcome === 'Promoted' || (outcome === 'Champion' && userLeagueDefBefore.division === 2)
      ? 1.28
      : outcome === 'Relegated'
        ? 0.82
        : 1.0;
  const targetWageCap = Math.round(Math.max(revBasedWageCapK, state.wageBudget * divAdj, nextSquadWkWageK * 1.08) / 10) * 10;
  const newWageBudget = Math.max(150, targetWageCap);

  const inUclNext = newCups.some((cup) => cup.id === 'ucl' && isClubInCompetition(cup, userClub.id));
  const dynamicSponsorOffers = buildDynamicSponsorOffers(
    userClub,
    state.facilities.commercial.level,
    endTrophiesWon.filter((t) => t.clubName === userClub.name).length,
    inUclNext,
    nextSponsors.map((s) => s.brandName),
  );
  const refreshedStaffMarket = generateStaffMarket(userClub.reputation, newSeason);
  const refreshedScoutMarket = generateScoutMarket(userClub.reputation, newSeason);

  const youthIntakeNews: NewsItem[] = newYouth.length > 0
    ? [
        {
          id: `news-youth-intake-s${newSeason}`,
          week: 1,
          season: newSeason,
          category: 'Youth',
          title: `Annual Youth Intake Ready! (${newYouth.length} prospects)`,
          body: `${newYouth.length} trialists (${newYouth.map((y) => `${y.name} ${y.position} ${y.overall}`).join(', ')}) are awaiting your decision in the Youth Academy. Sign or release each prospect.`,
          read: false,
          clubId: userClub.id,
          impact: `${newYouth.length} Trialists`,
        },
      ]
    : [];

  const outcomeLine = isSacked
    ? `SACKED by ${userClubBefore.name}`
    : outcome === 'Promoted' || (outcome === 'Champion' && userLeagueDefBefore.division === 2)
      ? `PROMOTED to ${newUserLeagueDef.name}!`
      : outcome === 'Relegated'
        ? `RELEGATED to ${newUserLeagueDef.name}.`
        : outcome === 'Champion'
          ? `CHAMPIONS of ${userLeagueDefBefore.name}!`
          : `Finished ${ordinal(userFinish)} in ${userLeagueDefBefore.name}.`;

  const userClubRepAfter = userClub.reputation;
  const userClubRepDelta = userClubRepAfter - userClubRepBefore;
  const userClubTierAfter = userClub.reputationTier ?? getReputationTier(userClubRepAfter);
  const clubRepSummary = `Club Reputation: ${userClubRepBefore} → ${userClubRepAfter} (${userClubRepDelta >= 0 ? '+' : ''}${userClubRepDelta})${userClubTierAfter !== userClubTierBefore ? ` · Tier: ${userClubTierBefore} → ${userClubTierAfter}` : ''}.`;

  const updatedSeasonFinaleEvent: SeasonFinaleEvent = {
    ...seasonFinaleEvent,
    clubRepBefore: userClubRepBefore,
    clubRepAfter: userClubRepAfter,
    clubRepDelta: userClubRepDelta,
    clubRepTierAfter: userClubTierAfter,
  };

  const rolloverNews: NewsItem = {
    id: `news-season-${newSeason}`,
    week: 1,
    season: newSeason,
    category: 'Board',
    title: `Season ${newSeason}: ${outcomeLine} (Club Rep ${userClubRepDelta >= 0 ? '+' : ''}${userClubRepDelta})`,
    body: `${mediaPack.mediaQuote} Received €${(prizeMoney + promoBonus).toFixed(1)}M payout. ${clubRepSummary} Manager reputation is now ${repAfter}/99 (${repDelta >= 0 ? '+' : ''}${repDelta}).`,
    read: false,
    impact: isSacked ? 'Sacked' : outcome,
  };

  const userFin = finishByClubId.get(userClubBefore.id);
  const cupRoundOrder = (roundName: string) => {
    const low = roundName.toLowerCase();
    if (low.includes('final') && !low.includes('semi') && !low.includes('quarter')) return 5;
    if (low.includes('semi')) return 4;
    if (low.includes('quarter')) return 3;
    if (low.includes('16') || low.includes('play-off') || low.includes('playoff')) return 2;
    if (low.includes('league phase')) return 1;
    return 1;
  };
  let bestCupScore = -1;
  let bestCupRound: string | undefined;
  for (const cup of endingCups) {
    if (cup.championClubId === userClubBefore.id) {
      bestCupScore = 100;
      bestCupRound = `${cup.shortName} Champion`;
      break;
    }
    const userTies = cup.ties.filter(
      (t) => t.played && (t.homeClubId === userClubBefore.id || t.awayClubId === userClubBefore.id),
    );
    for (const t of userTies) {
      const sc = cupRoundOrder(t.roundName) + (cup.id === 'ucl' ? 2 : cup.id === 'uel' ? 1 : 0);
      if (sc > bestCupScore) {
        bestCupScore = sc;
        bestCupRound = `${cup.shortName} ${t.roundName}`;
      }
    }
  }

  const nextSeasonAttrsSnapshot = computeUserManagerIdentity(
    state.userManagerStats,
    repAfter,
    endTrophiesWon.length,
    state.tactics.mentality,
  ).attributes;

  const historyEntry = {
    season: state.season,
    clubId: userClubBefore.id,
    clubName: userClubBefore.name,
    leagueId: userLeagueIdBefore,
    leagueName: userLeagueDefBefore.name,
    division: userLeagueDefBefore.division,
    finish: userFinish,
    points: userPoints,
    outcome,
    repDelta,
    repAfter,
    repBefore,
    expectedFinish: expectedRank,
    won: userClubBefore.won,
    drawn: userClubBefore.drawn,
    lost: userClubBefore.lost,
    goalsFor: userClubBefore.goalsFor,
    goalsAgainst: userClubBefore.goalsAgainst,
    trophies: seasonTrophiesUser,
    bestCupRound,
    clubRepBefore: userClubRepBefore,
    clubRepAfter: userClubRepAfter,
    clubRepDelta: userClubRepDelta,
    clubRepTierBefore: userClubTierBefore,
    clubRepTierAfter: userClubTierAfter,
    euroSpot: userFin?.euroSpot ?? null,
    isSacked,
  };

  const nextJobOffers = buildJobOffers(resetClubs, userClub.id, isSacked ? Math.max(20, repAfter - 8) : repAfter, newSeason);
  const nextSummerOpen = buildWindowOpenAlert('summer', newSeason, newTotalWeeks);

  return {
    ...state,
    season: newSeason,
    week: 1,
    totalWeeks: newTotalWeeks,
    phase: 'pre-match',
    userLeagueId: newUserLeagueId,
    managerReputation: repAfter,
    managerHistory: [historyEntry, ...(state.managerHistory ?? [])],
    seasonStartManagerAttrs: nextSeasonAttrsSnapshot,
    managerTenureStartSeason: state.managerTenureStartSeason ?? state.season,
    jobOffers: nextJobOffers,
    lastSeasonRecap: {
      season: state.season,
      clubName: userClubBefore.name,
      leagueName: userLeagueDefBefore.name,
      division: userLeagueDefBefore.division,
      finish: userFinish,
      points: userPoints,
      repBefore,
      repAfter,
      repDelta,
      clubRepBefore: userClubRepBefore,
      clubRepAfter: userClubRepAfter,
      clubRepDelta: userClubRepDelta,
      clubRepTierBefore: userClubTierBefore,
      clubRepTierAfter: userClubTierAfter,
      outcome,
      promoted,
      relegated,
    },
    clubs: resetClubs,
    players,
    tactics: syncAutoSquadLineupIfEnabled(players, userClub.id, cleanedUserTactics, state.delegation),
    fixtures: newFixtures,
    scouts: nextScouts,
    facilities: nextFacilities,
    facilityTechEra: nextTechEra,
    cashBalance: newCash,
    transferBudget: newBudget,
    wageBudget: newWageBudget,
    transferWindowOpen: true,
    boardObjectives: buildBoardObjectives(userClub, resetClubs),
    seasonAwards: [award, ...state.seasonAwards],
    seasonStartOveralls,
    promotedYouthCount: 0,
    lastMatchResult: null,
    activeMatch: null,
    bids: [],
    negotiations: (state.negotiations ?? []).filter((n) => !retiredPlayerIds.has(n.playerId)),
    sponsors: nextSponsors,
    sponsorOffers: dynamicSponsorOffers,
    staffMarket: refreshedStaffMarket,
    scoutMarket: refreshedScoutMarket,
    managers: seasonMgrMoves.managers,
    aiManagerMovements: [...seasonMgrMoves.movements, ...(state.aiManagerMovements ?? [])].slice(0, 30),
    competitionHistory: [...newCompHistory, ...(state.competitionHistory ?? [])].slice(0, 120),
    awardsHistory: [worldAwards, ...(state.awardsHistory ?? [])].slice(0, 20),
    internationalTournaments: [summerTournament, ...(state.internationalTournaments ?? [])].slice(0, 15),
    preSeason: {
      active: !isSacked,
      season: newSeason,
      friendlies: [],
      tour: null,
      completed: false,
    },
    deadlineDayActive: false,
    transferWindowAlertsSent: { [nextSummerOpen.alert.key]: true },
    activeWindowAlert: nextSummerOpen.alert,
    dismissedWindowAlerts: {},
    seasonNetTransferSpend: 0,
    cups: newCups,
    trophiesWon: endTrophiesWon,
    seasonFinaleEvent: updatedSeasonFinaleEvent,
    sackedState,
    youthIntakePendingNotice: newYouth.length > 0,
    pendingYouthIntake: newYouth,
    lastYouthIntakeSeason: newSeason,
    aiTransferCountThisSeason: 0,
    aiContractCatchUpDone: true,
    aiYouthCatchUpDone: true,
    news: [nextSummerOpen.news, ...contractRolloverNews, ...facilityAgingNews, ...youthIntakeNews, ...agedOutNews, rolloverNews, ...aiPromotedNews, ...state.news].slice(0, 60),
    financialHistory: [{ week: 0, income: prizeMoney + promoBonus, expenses: 0, balance: newCash }],
  };
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function evaluateTransferBid(player: Player, offerMillions: number, sellerClub?: Club): { accepted: boolean; counterAmount?: number; reason: string } {
  const fairValue = player.marketValue * (player.clubId === null ? 0 : player.askingPriceMultiplier);
  const breakoutPremium = player.isBreakout ? 1.15 : 1.0;
  const target = Number((fairValue * breakoutPremium).toFixed(1));

  if (player.clubId === null) {
    return { accepted: true, reason: 'Free agent — negotiate contract terms directly.' };
  }
  if (offerMillions >= target * 0.96) {
    return { accepted: true, reason: `${sellerClub?.name ?? 'Club'} accepted your offer of €${offerMillions.toFixed(1)}M.` };
  }
  if (offerMillions >= target * 0.72) {
    const counter = Number((target * rand(1.02, 1.1)).toFixed(1));
    return {
      accepted: false,
      counterAmount: counter,
      reason: `${sellerClub?.name ?? 'Club'} rejected €${offerMillions.toFixed(1)}M and countered at €${counter.toFixed(1)}M due to player demand.`,
    };
  }
  return {
    accepted: false,
    reason: `${sellerClub?.name ?? 'Club'} dismissed your offer as well below their valuation (~€${target.toFixed(1)}M).`,
  };
}

/** Filters AI buyers realistically by player tier (82+ elite, 72–81 mid/2nd tier, <72 or 32+ lower-div/smaller clubs). */
function getTierMatchedBuyersForPlayer(params: {
  player: Player;
  userClub: Club;
  clubs: Club[];
  excludeClubIds: Set<string>;
  minBudget: number;
}): Club[] {
  const { player, userClub, clubs, excludeClubIds, minBudget } = params;
  return clubs.filter((c) => {
    if (c.id === userClub.id || c.isGuestEuroClub || excludeClubIds.has(c.id)) return false;
    if (c.budget < minBudget) return false;
    if (player.overall >= 82) return c.reputation >= 74 || c.strength >= 78;
    if (player.overall >= 72) return (c.reputation >= 56 && c.reputation <= 88) || c.strength >= 64;
    return c.reputation <= 76;
  });
}

function generateIncomingListedBid(params: {
  player: Player;
  userClub: Club;
  clubs: Club[];
  existingBids: TransferBid[];
  season: number;
  week: number;
  allowLoanFallback: boolean;
  weeksListed: number;
  excludeBuyerIds?: Set<string>;
  forceLoanIfNoPerm?: boolean;
}): { bid: TransferBid; news: NewsItem } | null {
  const { player, userClub, clubs, existingBids, season, week, allowLoanFallback, weeksListed, forceLoanIfNoPerm } = params;
  const exclude = new Set<string>(params.excludeBuyerIds ?? []);
  for (const b of existingBids) {
    if (b.playerId === player.id && b.status === 'pending') exclude.add(b.fromClubId);
  }

  const baseVal = Math.max(0.4, player.marketValue);
  const askingPrice = player.customAskingPrice !== undefined && player.customAskingPrice > 0
    ? player.customAskingPrice
    : baseVal;
  const askRatio = askingPrice / baseVal;
  const discountFloor = weeksListed >= 4 || player.playingTimeHappiness === 'Unhappy' ? 0.65 : 0.72;
  const minOfferFactor = Math.min(discountFloor, askRatio * 0.88);
  const minBudget = Math.max(0.3, Math.min(baseVal * minOfferFactor, askingPrice * 0.92));

  let permBuyers = getTierMatchedBuyersForPlayer({ player, userClub, clubs, excludeClubIds: exclude, minBudget });
  if (permBuyers.length === 0 && (player.age >= 31 || player.overall < 74 || askingPrice <= baseVal * 0.85)) {
    permBuyers = clubs.filter((c) => c.id !== userClub.id && !c.isGuestEuroClub && !exclude.has(c.id) && c.budget >= Math.max(0.3, minBudget * 0.8));
  }

  const preferFinalWeekLoan =
    allowLoanFallback &&
    !forceLoanIfNoPerm &&
    (weeksListed >= 4 || player.age <= 22 || player.wage >= 100) &&
    Math.random() < 0.38;
  const wantsPermanent = permBuyers.length > 0 && !forceLoanIfNoPerm && !preferFinalWeekLoan && askRatio <= 1.3;
  if (wantsPermanent) {
    const buyer = weightedPick(permBuyers, (c) => {
      const fitBonus = Math.abs(c.strength - player.overall) <= 8 ? 30 : 12;
      return Math.max(5, fitBonus + c.budget * 0.25 + (player.overall >= 82 ? c.reputation * 0.4 : 15));
    }) ?? pick(permBuyers);
    const lowPct = Math.max(0.5, Math.min(discountFloor, askRatio * 0.86));
    const highPct = Math.min(1.06, Math.max(lowPct + 0.08, Math.min(0.92, askRatio * 1.02)));
    const rawOffer = Math.min(buyer.budget, Math.max(0.3, baseVal * rand(lowPct, highPct)));
    const offer = Number(rawOffer.toFixed(1));
    const wageNote = player.wage >= 100 && buyer.reputation < userClub.reputation
      ? ` ${player.name} is open to a modest wage adjustment for regular minutes.`
      : '';
    const bid: TransferBid = {
      id: `bid-list-${player.id}-${buyer.id}-s${season}-w${week}-${randInt(10, 99)}`,
      direction: 'incoming',
      playerId: player.id,
      playerName: player.name,
      fromClubId: buyer.id,
      toClubId: userClub.id,
      amount: offer,
      upfrontFee: Number((offer * 0.85).toFixed(1)),
      installments: Number((offer * 0.15).toFixed(1)),
      status: 'pending',
      week,
      message: `${buyer.name} made a €${offer.toFixed(1)}M offer for transfer-listed ${player.name}.${wageNote}`,
    };
    const news: NewsItem = {
      id: `news-bid-${bid.id}`,
      week,
      season,
      category: 'Transfer',
      title: `Listed bid: ${buyer.name} offers €${offer.toFixed(1)}M for ${player.name}`,
      body: `${buyer.name} stepped forward with a €${offer.toFixed(1)}M permanent offer for ${player.name} (Market Value €${baseVal.toFixed(1)}M, Asking €${askingPrice.toFixed(1)}M).${wageNote}`,
      read: false,
      playerId: player.id,
      clubId: buyer.id,
      impact: `€${offer.toFixed(1)}M`,
      stats: [
        { label: 'Offer Fee', value: `€${offer.toFixed(1)}M`, tone: 'emerald' },
        { label: 'Asking Price', value: `€${askingPrice.toFixed(1)}M`, tone: 'sky' },
        { label: 'Wage Freed', value: `-€${player.wage}k/wk`, tone: 'sky' },
        { label: 'Buyer', value: buyer.shortName, tone: 'amber' },
      ],
    };
    return { bid, news };
  }

  if (allowLoanFallback) {
    const loanClubs = getTierMatchedBuyersForPlayer({ player, userClub, clubs, excludeClubIds: exclude, minBudget: 0 });
    const pool = loanClubs.length > 0 ? loanClubs : clubs.filter((c) => c.id !== userClub.id && !c.isGuestEuroClub && !exclude.has(c.id));
    if (pool.length > 0) {
      const buyer = weightedPick(pool, (c) => Math.max(5, 35 - Math.abs(c.strength - player.overall) * 1.6)) ?? pick(pool);
      const loanWagePct = player.age <= 22 ? randInt(70, 100) : randInt(55, 85);
      const buyOpt = Number(Math.max(0.5, Math.min(askingPrice, baseVal * rand(0.75, 0.95))).toFixed(1));
      const loanFee = buyer.budget >= 2 && player.overall >= 74 ? Number(rand(0.5, Math.min(3.0, buyer.budget * 0.2)).toFixed(1)) : 0;
      const bid: TransferBid = {
        id: `bid-loan-${player.id}-${buyer.id}-s${season}-w${week}-${randInt(10, 99)}`,
        direction: 'incoming',
        playerId: player.id,
        playerName: player.name,
        fromClubId: buyer.id,
        toClubId: userClub.id,
        amount: loanFee,
        isLoanOffer: true,
        loanWagePct,
        loanBuyOption: buyOpt,
        status: 'pending',
        week,
        message: `${buyer.name} offered a Loan-to-Buy (${loanWagePct}% wages covered${loanFee > 0 ? `, €${loanFee.toFixed(1)}M fee` : ''}, €${buyOpt.toFixed(1)}M option to buy).`,
      };
      const news: NewsItem = {
        id: `news-bid-${bid.id}`,
        week,
        season,
        category: 'Transfer',
        title: `Loan-to-Buy offer: ${buyer.name} wants ${player.name}`,
        body: `${buyer.name} proposed a season-long loan for ${player.name} covering ${loanWagePct}% of wages${loanFee > 0 ? ` with a €${loanFee.toFixed(1)}M loan fee` : ''} and a €${buyOpt.toFixed(1)}M option to buy.`,
        read: false,
        playerId: player.id,
        clubId: buyer.id,
        impact: `Loan (${loanWagePct}%W)`,
        stats: [
          { label: 'Deal Type', value: 'Loan-to-Buy', tone: 'sky' },
          { label: 'Wage Covered', value: `${loanWagePct}%`, tone: 'emerald' },
          { label: 'Buy Option', value: `€${buyOpt.toFixed(1)}M`, tone: 'amber' },
          { label: 'Club', value: buyer.shortName, tone: 'sky' },
        ],
      };
      return { bid, news };
    }
  }

  return null;
}

/**
 * One-click "Offer to Clubs" outreach for a transfer-listed user player.
 * Polls tier-matched AI clubs immediately (2-week cooldown) and returns 1–3 concrete bids
 * (permanent and/or loan-to-buy) or clear pricing feedback when Asking Price is too high.
 */
export function offerPlayerToClubs(state: GameState, playerId: string): {
  ok: boolean;
  bids: TransferBid[];
  news: NewsItem[];
  message: string;
  cooldownAbsWeek?: number;
} {
  if (!state.transferWindowOpen) {
    return { ok: false, bids: [], news: [], message: 'Transfer window is closed — wait until the next window opens.' };
  }
  const player = state.players.find((p) => p.id === playerId && p.clubId === state.userClubId);
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  if (!player || !userClub) {
    return { ok: false, bids: [], news: [], message: 'Player is not available in your squad.' };
  }
  if (!player.transferListed) {
    return { ok: false, bids: [], news: [], message: 'List this player for transfer before offering them to clubs.' };
  }
  if (player.loanedFromClubId || player.loanedToClubId) {
    return { ok: false, bids: [], news: [], message: 'Players currently on loan cannot be offered to clubs.' };
  }

  const absWeek = state.season * 100 + state.week;
  if (player.lastOfferedToClubsAbsWeek !== undefined && absWeek - player.lastOfferedToClubsAbsWeek < 2) {
    const waitWks = 2 - (absWeek - player.lastOfferedToClubsAbsWeek);
    return {
      ok: false,
      bids: [],
      news: [],
      message: `${player.name} was recently offered to clubs — wait ${waitWks} week${waitWks === 1 ? '' : 's'} before polling again.`,
    };
  }

  const baseVal = Math.max(0.4, player.marketValue);
  const askPrice = player.customAskingPrice !== undefined && player.customAskingPrice > 0 ? player.customAskingPrice : baseVal;
  const askRatio = askPrice / baseVal;
  const suggestedPrice = Number(Math.max(0.3, baseVal * 0.72).toFixed(1));

  if (askRatio > 1.28) {
    return {
      ok: true,
      bids: [],
      news: [],
      cooldownAbsWeek: absWeek,
      message: `No clubs met your €${askPrice.toFixed(1)}M asking price for ${player.name} — try lowering to ~€${suggestedPrice.toFixed(1)}M.`,
    };
  }

  const targetBidCount = askRatio <= 0.75 ? 3 : askRatio <= 0.95 ? 2 : 1;
  const newBids: TransferBid[] = [];
  const newNews: NewsItem[] = [];
  const excludeIds = new Set<string>();
  const weeksListed = Math.max(0, state.week - (player.transferListedWeek ?? state.week));

  for (let i = 0; i < targetBidCount; i++) {
    const forceLoan = i === targetBidCount - 1 && targetBidCount >= 2 && (player.age <= 22 || player.wage >= 120);
    const res = generateIncomingListedBid({
      player,
      userClub,
      clubs: state.clubs,
      existingBids: [...state.bids, ...newBids],
      season: state.season,
      week: state.week,
      allowLoanFallback: true,
      weeksListed: Math.max(weeksListed, 4),
      excludeBuyerIds: excludeIds,
      forceLoanIfNoPerm: forceLoan,
    });
    if (res) {
      excludeIds.add(res.bid.fromClubId);
      newBids.push(res.bid);
      newNews.push(res.news);
    }
  }

  if (newBids.length === 0) {
    return {
      ok: true,
      bids: [],
      news: [],
      cooldownAbsWeek: absWeek,
      message: `No clubs met your €${askPrice.toFixed(1)}M asking price for ${player.name} — try lowering to ~€${suggestedPrice.toFixed(1)}M.`,
    };
  }

  return {
    ok: true,
    bids: newBids,
    news: newNews,
    cooldownAbsWeek: absWeek,
    message: `Received ${newBids.length} concrete offer${newBids.length === 1 ? '' : 's'} for ${player.name}! Check Incoming Bids.`,
  };
}
