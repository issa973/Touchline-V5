import type {
  Club,
  CountryCode,
  CupCompetition,
  CupCompetitionId,
  CupFinalVenue,
  CupTie,
  FfpStatus,
  FacilityLevel,
  FacilityKey,
  GameState,
  LeagueId,
  NewsItem,
  Player,
  SponsorDeal,
  SponsorSlot,
  WindowAlert,
} from '../types/game';

type SponsorDealType = 'fixed' | 'performance' | 'upfront' | 'long-term' | 'short-term';
type SponsorTier = 'global' | 'continental' | 'regional';

interface SponsorBrandDef {
  name: string;
  tagline: string;
  industry: string;
  color: string;
  minRep: number;
  mult: number;
  tier: SponsorTier;
  dealType: SponsorDealType;
  years: number;
  signingBonusShare?: number; // multiplier on annualValue paid upfront
  bonusSummary?: string;
}

/** 40 unique multi-industry sponsor brands across 4 commercial slots (10 per slot). */
const SPONSOR_BRANDS: Record<SponsorSlot, SponsorBrandDef[]> = {
  shirt: [
    { name: 'AeroVantage Airlines', tagline: 'Global Flag Carrier', industry: 'Airline', color: '#38bdf8', minRep: 85, mult: 1.52, tier: 'global', dealType: 'fixed', years: 4 },
    { name: 'Solara Airways', tagline: 'Intercontinental Aviation', industry: 'Airline', color: '#fbbf24', minRep: 82, mult: 1.44, tier: 'global', dealType: 'performance', years: 3, bonusSummary: 'UCL +€4.0M · Title +€5.5M' },
    { name: 'Aurelia Global Bank', tagline: 'Private Wealth & Capital', industry: 'Banking', color: '#60a5fa', minRep: 80, mult: 1.38, tier: 'global', dealType: 'upfront', years: 4, signingBonusShare: 0.22 },
    { name: 'Kurogane Motors', tagline: 'Electric Hypercar Division', industry: 'Automotive', color: '#f87171', minRep: 76, mult: 1.28, tier: 'global', dealType: 'long-term', years: 5 },
    { name: 'ApexCloud Systems', tagline: 'Enterprise Cloud & AI', industry: 'Cloud Tech', color: '#10b981', minRep: 72, mult: 1.18, tier: 'continental', dealType: 'performance', years: 3, bonusSummary: 'Europe +€2.5M · Cup +€1.5M' },
    { name: 'Veloce Telecom', tagline: '5G European Connectivity', industry: 'Telecom', color: '#22d3ee', minRep: 66, mult: 1.04, tier: 'continental', dealType: 'fixed', years: 3 },
    { name: 'Helios Clean Energy', tagline: 'Grid & Renewable Power', industry: 'Energy', color: '#f59e0b', minRep: 60, mult: 0.94, tier: 'continental', dealType: 'long-term', years: 4 },
    { name: 'Cobalt Gaming', tagline: 'Interactive Esports Studio', industry: 'Gaming', color: '#a78bfa', minRep: 54, mult: 0.84, tier: 'regional', dealType: 'short-term', years: 2 },
    { name: 'Crownline Freight', tagline: 'Pan-European Logistics', industry: 'Logistics', color: '#818cf8', minRep: 46, mult: 0.72, tier: 'regional', dealType: 'upfront', years: 2, signingBonusShare: 0.16 },
    { name: 'Northport Mutual', tagline: 'Regional Retail Banking', industry: 'Insurance', color: '#94a3b8', minRep: 0, mult: 0.56, tier: 'regional', dealType: 'fixed', years: 2 },
  ],
  sleeve: [
    { name: 'VaultPay Global', tagline: 'Borderless Fintech Rails', industry: 'Fintech', color: '#22d3ee', minRep: 84, mult: 1.46, tier: 'global', dealType: 'upfront', years: 3, signingBonusShare: 0.2 },
    { name: 'Chronos Geneva', tagline: 'Haute Horlogerie Timekeeper', industry: 'Luxury', color: '#fbbf24', minRep: 80, mult: 1.38, tier: 'global', dealType: 'fixed', years: 4 },
    { name: 'Hyperion AI', tagline: 'Consumer Intelligence Tech', industry: 'Consumer Tech', color: '#38bdf8', minRep: 76, mult: 1.28, tier: 'global', dealType: 'performance', years: 3, bonusSummary: 'Top 4 +€1.8M · Trophy +€2.2M' },
    { name: 'Maison Delacroix', tagline: 'Heritage Fashion House', industry: 'Fashion', color: '#f472b6', minRep: 72, mult: 1.18, tier: 'continental', dealType: 'short-term', years: 2 },
    { name: 'NexusBit Esports', tagline: 'Competitive Gaming Network', industry: 'Esports', color: '#a78bfa', minRep: 66, mult: 1.08, tier: 'continental', dealType: 'performance', years: 2, bonusSummary: 'Cup Run +€0.9M · Goal Bonus' },
    { name: 'Zentriq Payments', tagline: 'Instant Checkout Platform', industry: 'Fintech', color: '#34d399', minRep: 60, mult: 0.96, tier: 'continental', dealType: 'fixed', years: 3 },
    { name: 'Kinetix Audio', tagline: 'Studio Sound & Acoustics', industry: 'Consumer Tech', color: '#2dd4bf', minRep: 54, mult: 0.86, tier: 'regional', dealType: 'long-term', years: 4 },
    { name: 'Riviera Roasters', tagline: 'Artisan Coffee Collective', industry: 'Beverages', color: '#fb923c', minRep: 46, mult: 0.74, tier: 'regional', dealType: 'short-term', years: 1 },
    { name: 'Harbor EV Mobility', tagline: 'Urban Electric Transit', industry: 'Automotive', color: '#cbd5e1', minRep: 36, mult: 0.64, tier: 'regional', dealType: 'upfront', years: 2, signingBonusShare: 0.15 },
    { name: 'Crestline Insurance', tagline: 'Community Cover Group', industry: 'Insurance', color: '#94a3b8', minRep: 0, mult: 0.54, tier: 'regional', dealType: 'fixed', years: 2 },
  ],
  'stadium-partner': [
    { name: 'Elysium Resorts', tagline: 'Global Luxury Hospitality', industry: 'Hospitality', color: '#fbbf24', minRep: 85, mult: 1.5, tier: 'global', dealType: 'long-term', years: 5 },
    { name: 'Titan Financial Group', tagline: 'Institutional Capital Arena', industry: 'Banking', color: '#60a5fa', minRep: 80, mult: 1.4, tier: 'global', dealType: 'upfront', years: 4, signingBonusShare: 0.25 },
    { name: 'Voltaic Mobility', tagline: 'EV Infrastructure Partner', industry: 'Automotive', color: '#34d399', minRep: 76, mult: 1.3, tier: 'global', dealType: 'performance', years: 4, bonusSummary: 'UCL Sellout +€2.8M · Title +€3.5M' },
    { name: 'Atlas Fiber Telecom', tagline: 'Connected Stadium Network', industry: 'Telecom', color: '#38bdf8', minRep: 70, mult: 1.16, tier: 'continental', dealType: 'fixed', years: 4 },
    { name: 'Sovereign Beverages', tagline: 'Premium Matchday Pouring', industry: 'Beverages', color: '#f59e0b', minRep: 64, mult: 1.04, tier: 'continental', dealType: 'long-term', years: 5 },
    { name: 'Orbis Solar Grid', tagline: 'Zero-Carbon Venue Power', industry: 'Energy', color: '#10b981', minRep: 58, mult: 0.92, tier: 'continental', dealType: 'fixed', years: 3 },
    { name: 'Belvedere Hotels', tagline: 'Matchday Suites & Travel', industry: 'Hospitality', color: '#c084fc', minRep: 52, mult: 0.82, tier: 'regional', dealType: 'short-term', years: 2 },
    { name: 'Vanguard Steelworks', tagline: 'Regional Infrastructure', industry: 'Energy', color: '#f97316', minRep: 44, mult: 0.72, tier: 'regional', dealType: 'upfront', years: 3, signingBonusShare: 0.18 },
    { name: 'Alpine Mineral Co.', tagline: 'Stadium Hydration Partner', industry: 'Beverages', color: '#67e8f9', minRep: 32, mult: 0.62, tier: 'regional', dealType: 'fixed', years: 2 },
    { name: 'Civic Heritage Brew', tagline: 'Local Matchday Partner', industry: 'Hospitality', color: '#eab308', minRep: 0, mult: 0.54, tier: 'regional', dealType: 'short-term', years: 1 },
  ],
  'training-kit': [
    { name: 'BioCore Elite Labs', tagline: 'Genomic Recovery Science', industry: 'Sports Science', color: '#10b981', minRep: 84, mult: 1.44, tier: 'global', dealType: 'performance', years: 3, bonusSummary: 'Fitness Target +€1.2M · Trophy +€1.8M' },
    { name: 'Quantix Analytics', tagline: 'Performance Telemetry AI', industry: 'Consumer Tech', color: '#38bdf8', minRep: 78, mult: 1.32, tier: 'global', dealType: 'fixed', years: 4 },
    { name: 'Aegis Sports Med', tagline: 'Orthopedic Care Partner', industry: 'Sports Science', color: '#34d399', minRep: 72, mult: 1.18, tier: 'continental', dealType: 'long-term', years: 4 },
    { name: 'PulseHydrate Pro', tagline: 'Electrolyte Fuel Systems', industry: 'Nutrition', color: '#fbbf24', minRep: 66, mult: 1.06, tier: 'continental', dealType: 'upfront', years: 2, signingBonusShare: 0.18 },
    { name: 'Kinetic Wear', tagline: 'Technical Training Apparel', industry: 'Fashion', color: '#f472b6', minRep: 60, mult: 0.96, tier: 'continental', dealType: 'fixed', years: 3 },
    { name: 'NovaTrack Optics', tagline: 'Vision & Reaction Systems', industry: 'Cloud Tech', color: '#818cf8', minRep: 54, mult: 0.86, tier: 'regional', dealType: 'performance', years: 2, bonusSummary: 'Clean Sheet +€0.6M Bonus' },
    { name: 'OptiFuel Nutrition', tagline: 'Daily Performance Fuel', industry: 'Nutrition', color: '#fb923c', minRep: 46, mult: 0.76, tier: 'regional', dealType: 'short-term', years: 2 },
    { name: 'TerraFit Clinics', tagline: 'Physiotherapy Network', industry: 'Sports Science', color: '#2dd4bf', minRep: 36, mult: 0.66, tier: 'regional', dealType: 'fixed', years: 2 },
    { name: 'IronPeak Athletics', tagline: 'Strength & Gym Systems', industry: 'Nutrition', color: '#e2e8f0', minRep: 24, mult: 0.58, tier: 'regional', dealType: 'upfront', years: 2, signingBonusShare: 0.14 },
    { name: 'Metro Active Co.', tagline: 'Local Training Kit Supplier', industry: 'Fashion', color: '#94a3b8', minRep: 0, mult: 0.5, tier: 'regional', dealType: 'short-term', years: 1 },
  ],
};

export function getSponsorCatalogSummary(): { totalBrands: number; industries: string[]; bySlot: Record<SponsorSlot, number> } {
  const slots: SponsorSlot[] = ['shirt', 'sleeve', 'stadium-partner', 'training-kit'];
  const industrySet = new Set<string>();
  let totalBrands = 0;
  const bySlot = {} as Record<SponsorSlot, number>;
  for (const s of slots) {
    bySlot[s] = SPONSOR_BRANDS[s].length;
    totalBrands += SPONSOR_BRANDS[s].length;
    for (const b of SPONSOR_BRANDS[s]) industrySet.add(b.industry);
  }
  return { totalBrands, industries: [...industrySet].sort(), bySlot };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildDealFromBrand(
  slot: SponsorSlot,
  b: SponsorBrandDef,
  club: Club,
  commercialLevel: number,
  idPrefix: string,
  valueMult = 1.0,
  extraTaglineSuffix = '',
): SponsorDeal {
  // Subtle deal-structure adjustment so terms feel meaningfully different
  const typeMult =
    b.dealType === 'long-term'
      ? 1.05
      : b.dealType === 'short-term'
        ? 0.96
        : b.dealType === 'performance'
          ? 0.94
          : b.dealType === 'upfront'
            ? 0.93
            : 1.0;
  const weeklyValue = round2(getSponsorBaseWeekly(club, commercialLevel, slot) * b.mult * valueMult * typeMult);
  const annualValue = Number((weeklyValue * 38).toFixed(1));
  const signingBonus =
    b.signingBonusShare && b.signingBonusShare > 0
      ? Number(Math.max(0.2, annualValue * b.signingBonusShare).toFixed(1))
      : undefined;
  return {
    id: `${idPrefix}-${slot}-${b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    slot,
    brandName: b.name,
    tagline: `${b.tagline}${extraTaglineSuffix}`,
    weeklyValue,
    annualValue,
    yearsRemaining: b.years,
    minReputation: b.minRep,
    accentColor: b.color,
    industry: b.industry,
    dealType: b.dealType,
    signingBonus,
    bonusSummary: b.bonusSummary,
    tier: b.tier,
  };
}

function round2(n: number): number {
  return Number(Math.max(0.05, n).toFixed(2));
}

const LEAGUE_WEEKLY_TV_BASE_M: Record<LeagueId, number> = {
  'eng-1': 1.65,
  'esp-1': 1.2,
  'ger-1': 1.05,
  'ita-1': 0.95,
  'fra-1': 0.68,
  'ned-1': 0.42,
  'por-1': 0.38,
  'eng-2': 0.38,
  'esp-2': 0.24,
  'ger-2': 0.22,
  'ita-2': 0.2,
  'fra-2': 0.15,
  'ned-2': 0.1,
  'por-2': 0.09,
};

/** Single source of truth for country- and division-scaled weekly TV/broadcast income (€M). */
export function getLeagueWeeklyBroadcastM(club: Pick<Club, 'leagueId' | 'reputation'>, leagueId?: LeagueId): number {
  const lid = leagueId ?? club.leagueId ?? 'eng-1';
  const base = LEAGUE_WEEKLY_TV_BASE_M[lid] ?? (lid.endsWith('-1') ? 0.65 : 0.16);
  const repMult = 0.72 + Math.max(40, club.reputation) / 180;
  return Number(Math.max(0.06, base * repMult).toFixed(2));
}

export function getSponsorBaseWeekly(club: Club, commercialLevel: number, slot: SponsorSlot): number {
  const repFactor = Math.pow(Math.max(40, club.reputation) / 72, 2.2);
  const commMult = 0.72 + commercialLevel * 0.16;
  const slotShare = slot === 'shirt' ? 0.32 : slot === 'stadium-partner' ? 0.2 : slot === 'sleeve' ? 0.11 : 0.08;
  return round2(slotShare * repFactor * commMult);
}

export function buildDefaultSponsors(club: Club, commercialLevel = 2, season = 1): SponsorDeal[] {
  const slots: SponsorSlot[] = ['shirt', 'sleeve', 'stadium-partner', 'training-kit'];
  const usedNames = new Set<string>();
  return slots.map((slot, idx) => {
    const pool = SPONSOR_BRANDS[slot];
    const eligible = pool.filter((b) => club.reputation >= b.minRep && !usedNames.has(b.name));
    const candidates = eligible.length > 0 ? eligible : pool.filter((b) => !usedNames.has(b.name));
    const pickIdx = hashSeed(`${club.id}-${slot}-s${season}`) % Math.min(3, Math.max(1, candidates.length));
    const chosen = candidates[pickIdx] ?? pool[pool.length - 1];
    usedNames.add(chosen.name);
    const deal = buildDealFromBrand(slot, chosen, club, commercialLevel, `sp-${club.id}`, 0.88);
    return {
      ...deal,
      id: `sp-${slot}-${club.id}`,
      yearsRemaining: Math.max(1, 2 + (idx % 2)),
    };
  });
}

export interface SponsorOfferOptions {
  /** Exclude these brand names (e.g., active sponsors in other slots) so clubs never sign duplicate partners. */
  excludeBrandNames?: string[];
  /** Seed/salt for deterministic rotation (e.g., season + refresh count). */
  seed?: number;
  /** Number of competing offers to return (default 5). */
  limit?: number;
  /** Return every eligible brand without slicing (used for server/handler validation). */
  includeAllEligible?: boolean;
}

export function getAvailableSponsorOffers(
  slot: SponsorSlot,
  club: Club,
  commercialLevel: number,
  options?: SponsorOfferOptions,
): SponsorDeal[] {
  const excluded = new Set((options?.excludeBrandNames ?? []).map((n) => n.toLowerCase()));
  const pool = SPONSOR_BRANDS[slot];
  // Never force a brand whose name duplicates the club's stadium naming rights on another club or active slot
  const eligible = pool.filter(
    (b) => club.reputation >= b.minRep - 8 && !excluded.has(b.name.toLowerCase()),
  );
  const basePool = eligible.length >= 3 ? eligible : pool.filter((b) => !excluded.has(b.name.toLowerCase()));

  if (options?.includeAllEligible) {
    return basePool.map((b) => buildDealFromBrand(slot, b, club, commercialLevel, 'offer', 0.98));
  }

  const limit = Math.min(Math.max(3, options?.limit ?? 5), basePool.length);
  const salt = options?.seed ?? 0;

  // Favor brands close to the club's rep tier while rotating deterministically so Browse Offers always feels varied
  const ranked = [...basePool].sort((a, b) => {
    const aFit = Math.abs(club.reputation - Math.max(45, a.minRep));
    const bFit = Math.abs(club.reputation - Math.max(45, b.minRep));
    const aJitter = (hashSeed(`${club.id}-${slot}-${a.name}-${salt}`) % 24) - 12;
    const bJitter = (hashSeed(`${club.id}-${slot}-${b.name}-${salt}`) % 24) - 12;
    return aFit + aJitter - (bFit + bJitter);
  });

  // Guarantee variety in deal types when possible
  const selected: SponsorBrandDef[] = [];
  const usedDealTypes = new Set<SponsorDealType>();
  for (const cand of ranked) {
    if (selected.length >= limit) break;
    if (!usedDealTypes.has(cand.dealType)) {
      selected.push(cand);
      usedDealTypes.add(cand.dealType);
    }
  }
  for (const cand of ranked) {
    if (selected.length >= limit) break;
    if (!selected.includes(cand)) selected.push(cand);
  }

  return selected
    .sort((a, b) => b.mult - a.mult)
    .map((b) => buildDealFromBrand(slot, b, club, commercialLevel, 'offer', 0.98));
}

export function getTotalWeeklySponsorIncome(sponsors: SponsorDeal[] | undefined): number {
  if (!sponsors || sponsors.length === 0) return 0;
  return Number(sponsors.reduce((s, d) => s + d.weeklyValue, 0).toFixed(2));
}

const TECH_ERA_NAMES: Record<number, { label: string; shortLabel: string }> = {
  1: { label: 'Modern Standard', shortLabel: 'Gen 1' },
  2: { label: 'Data & Biomechanics Era', shortLabel: 'Gen 2' },
  3: { label: 'AI Performance Science', shortLabel: 'Gen 3' },
  4: { label: 'Bio-Tech & Neural Era', shortLabel: 'Gen 4' },
};

/** Global sports science & technology era advances every 3 seasons. */
export function getWorldTechEra(season: number): number {
  return 1 + Math.floor(Math.max(0, season - 1) / 3);
}

export function getFacilityBoostMult(techEra?: number): number {
  const e = Math.max(1, Math.round(techEra ?? 1));
  if (e === 1) return 1.0;
  // Progressive compounding advantage for modernizing to newer science eras
  return Number((1 + (e - 1) * 0.18 + Math.max(0, e - 2) * 0.04).toFixed(2));
}

export function getTechEraMeta(era: number): { era: number; label: string; shortLabel: string; boostMult: number } {
  const e = Math.max(1, Math.round(era));
  const named = TECH_ERA_NAMES[e];
  return {
    era: e,
    label: named ? named.label : `Next-Horizon Science Era ${e}`,
    shortLabel: named ? named.shortLabel : `Gen ${e}`,
    boostMult: getFacilityBoostMult(e),
  };
}

export function formatFacilityBenefitLabel(fac: FacilityLevel, stadiumCapacity?: number): string {
  const era = Math.max(1, fac.techEra ?? 1);
  const boost = getFacilityBoostMult(era);
  const eraBonusPct = Math.round((boost - 1) * 100);
  const eraSuffix = era > 1 ? ` · +${eraBonusPct}% Gen ${era} tech boost` : '';
  if (fac.key === 'stadium') {
    const capText = stadiumCapacity ? `${stadiumCapacity.toLocaleString('en-US')} capacity` : fac.benefitLabel.split('·')[0].trim();
    return `${capText}${eraSuffix}`;
  }
  if (fac.key === 'training') {
    const pct = Math.round(fac.level * 12 * boost);
    return `+${pct}% squad growth speed${eraSuffix}`;
  }
  if (fac.key === 'academy') {
    const pct = Math.round(fac.level * 14 * boost);
    return `+${pct}% youth XP & intake quality${eraSuffix}`;
  }
  if (fac.key === 'medical') {
    const pct = Math.min(68, Math.round(fac.level * 11 * boost));
    return `-${pct}% injury risk · faster rehab${eraSuffix}`;
  }
  const weekly = (0.11 + fac.level * 0.08) * boost;
  return `+€${weekly.toFixed(2)}M weekly sponsor income${eraSuffix}`;
}

export function getFacilityImpactSummary(facilities: Record<FacilityKey, FacilityLevel>) {
  const tr = facilities.training?.level ?? 2;
  const ac = facilities.academy?.level ?? 2;
  const md = facilities.medical?.level ?? 2;
  const st = facilities.stadium?.level ?? 2;
  const cm = facilities.commercial?.level ?? 2;

  const trBoost = getFacilityBoostMult(facilities.training?.techEra);
  const acBoost = getFacilityBoostMult(facilities.academy?.techEra);
  const mdBoost = getFacilityBoostMult(facilities.medical?.techEra);
  const stBoost = getFacilityBoostMult(facilities.stadium?.techEra);
  const cmBoost = getFacilityBoostMult(facilities.commercial?.techEra);

  return {
    trainingXpMult: Number(((0.72 + tr * 0.14) * trBoost).toFixed(2)), // Gen1 Lv1: 0.86x -> Gen1 Lv5: 1.42x -> Gen2 Lv5: 1.68x
    trainingFamBonus: Number(((tr - 2) * 0.35 + (trBoost - 1) * 1.4).toFixed(2)),
    youthIntakeOvrBonus: Number(((ac - 2) * 2.5 + (acBoost - 1) * 6.5).toFixed(1)),
    youthIntakePotBonus: Number(((ac - 2) * 3.0 + (acBoost - 1) * 8.0).toFixed(1)),
    youthGrowthMult: Number(((0.7 + ac * 0.16) * acBoost).toFixed(2)),
    injuryRiskMult: Number(Math.max(0.38, (1.36 - md * 0.14) / Math.pow(mdBoost, 0.72)).toFixed(2)),
    fitnessRecoveryBonus: Number(((md - 2) * 1.4 + (mdBoost - 1) * 4.5).toFixed(1)),
    stadiumRevenueMult: Number(((0.76 + st * 0.12) * stBoost).toFixed(2)),
    commercialRevenueMult: Number(((0.72 + cm * 0.16) * cmBoost).toFixed(2)),
  };
}

export function getClubWeeklyWageK(
  players: Player[],
  userClubId: string,
  coaches: Array<{ wage?: number }> = [],
): number {
  const playerWagesK = players
    .filter((p) => p.clubId === userClubId && !p.isYouthProspect)
    .reduce((s, p) => {
      if (p.loanedToClubId) {
        const pct = Math.max(0, Math.min(100, p.loanWagePct ?? 70));
        return s + (p.wage * (100 - pct)) / 100;
      }
      if (p.loanedFromClubId && p.loanedFromClubId !== userClubId) {
        const pct = Math.max(0, Math.min(100, p.loanWagePct ?? 70));
        return s + (p.wage * pct) / 100;
      }
      return s + p.wage;
    }, 0);
  const staffWagesK = coaches.reduce((s, c) => s + Math.max(0, c.wage ?? 0), 0);
  return Math.round((playerWagesK + staffWagesK) * 10) / 10;
}

export function calculateFfpStatus(
  state: GameState,
  userClub: Club,
  userSquad: Player[],
): FfpStatus {
  const ov = state.ffpManualOverride;
  const userLeagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';
  const isD1 = userLeagueId.endsWith('-1');
  const commLevel = state.facilities?.commercial?.level ?? 2;
  const weeklyWagesM = getClubWeeklyWageK(userSquad, userClub.id, state.training?.coaches ?? []) / 1000;
  const sponsorWeekly =
    getTotalWeeklySponsorIncome(state.sponsors) ||
    (isD1 ? 0.14 : 0.06) + commLevel * (isD1 ? 0.08 : 0.03);
  const broadcastWeekly = getLeagueWeeklyBroadcastM(userClub, userLeagueId);
  const facImpact = state.facilities ? getFacilityImpactSummary(state.facilities) : null;
  const capacity = userClub.stadiumCapacity || 32000;
  const matchdayEst = ((capacity * 0.84 * (isD1 ? 52 : 34)) / 1_000_000) * 0.5 * (facImpact?.stadiumRevenueMult ?? 1);
  const seasonWeeks = Math.max(30, state.totalWeeks || 38);
  const annualRevenueM = Math.max(10, (sponsorWeekly + broadcastWeekly + matchdayEst) * seasonWeeks + (ov?.revenueBonusM ?? 0));
  const annualWagesM = weeklyWagesM * seasonWeeks;
  const netSpend = Math.max(0, (state.seasonNetTransferSpend ?? 0) + (ov?.netSpendAdjustmentM ?? 0));
  const amortizedSpend = netSpend * 0.35;
  const squadCostRatio = Math.round(((annualWagesM + amortizedSpend) / annualRevenueM) * 100);
  const cap = ov?.squadCostRatioCap ?? 95;
  const heavyDebt = state.cashBalance < -18;
  const ffpBreach = squadCostRatio > cap || state.cashBalance < -30;

  let status: FfpStatus['status'] =
    ffpBreach || heavyDebt ? 'Breach' : squadCostRatio >= Math.max(50, cap - 17) || state.cashBalance < -6 ? 'Warning' : 'Compliant';
  if (ov?.statusOverride && ov.statusOverride !== 'Auto') {
    status = ov.statusOverride;
  }

  let embargoActive = status === 'Breach';
  if (ov?.embargoOverride === 'Force Clear') embargoActive = false;
  else if (ov?.embargoOverride === 'Force Embargo') embargoActive = true;

  if (status === 'Breach') {
    return {
      squadCostRatio,
      netSpendThisSeason: Number(netSpend.toFixed(1)),
      status,
      embargoActive,
      reason:
        ov?.statusOverride === 'Breach'
          ? 'Manual Live Editor FFP breach override active.'
          : state.cashBalance < -18
            ? `Club debt critically deep (${state.cashBalance.toFixed(1)}M). Transfer embargo active until cash balance recovers above -€18M.`
            : `Squad cost ratio at ${squadCostRatio}% exceeds ${cap}% FFP ceiling. New signings blocked until you cut wages or sell players.`,
    };
  }
  if (status === 'Warning') {
    return {
      squadCostRatio,
      netSpendThisSeason: Number(netSpend.toFixed(1)),
      status,
      embargoActive,
      reason: `Financial watch: squad cost ratio is ${squadCostRatio}% (limit ${cap}%). Consider player sales or sponsor upgrades.`,
    };
  }
  return {
    squadCostRatio,
    netSpendThisSeason: Number(netSpend.toFixed(1)),
    status,
    embargoActive,
    reason: `Healthy books (${squadCostRatio}% squad cost ratio vs ${cap}% limit). Full transfer freedom available.`,
  };
}

/** Generates upgraded sponsor offers scaled by club reputation, trophies won, and UCL presence. */
export function buildDynamicSponsorOffers(
  club: Club,
  commercialLevel: number,
  trophiesCount: number,
  inChampionsLeague: boolean,
  activeBrandNames: string[] = [],
): SponsorDeal[] {
  const successMult = 1 + Math.min(0.65, trophiesCount * 0.12) + (inChampionsLeague ? 0.22 : 0);
  const slots: SponsorSlot[] = ['shirt', 'sleeve', 'stadium-partner', 'training-kit'];
  const excluded = new Set(activeBrandNames.map((n) => n.toLowerCase()));
  const offers: SponsorDeal[] = [];
  for (const slot of slots) {
    const eligible = SPONSOR_BRANDS[slot].filter(
      (b) => club.reputation >= b.minRep - 8 && !excluded.has(b.name.toLowerCase()),
    );
    const pool = eligible.length > 0 ? eligible : SPONSOR_BRANDS[slot];
    const pickIdx = hashSeed(`${club.id}-${slot}-dyn-${trophiesCount}-${inChampionsLeague ? 1 : 0}`) % Math.min(3, pool.length);
    const chosen = pool[pickIdx] ?? pool[0];
    excluded.add(chosen.name.toLowerCase());
    const suffix = inChampionsLeague ? ' · UCL Bonus' : trophiesCount > 0 ? ' · Winner Bonus' : '';
    const deal = buildDealFromBrand(
      slot,
      chosen,
      club,
      commercialLevel,
      `dyn-offer-${club.id}-${trophiesCount}`,
      successMult * 1.08,
      suffix,
    );
    offers.push(deal);
  }
  return offers;
}

const DOMESTIC_CUP_NAMES: Record<CountryCode, { name: string; short: string }> = {
  ENG: { name: 'FA Challenge Cup', short: 'FA Cup' },
  ESP: { name: 'Copa del Rey', short: 'Copa' },
  GER: { name: 'DFB-Pokal', short: 'Pokal' },
  ITA: { name: 'Coppa Italia', short: 'Coppa' },
  FRA: { name: 'Coupe de France', short: 'Coupe' },
  POR: { name: 'Taça de Portugal', short: 'Taça' },
  NED: { name: 'KNVB Cup', short: 'KNVB' },
};

function makePairings(ids: string[], roundName: string, roundIndex: number, prefix: string): CupTie[] {
  const ties: CupTie[] = [];
  for (let i = 0; i + 1 < ids.length; i += 2) {
    ties.push({
      id: `${prefix}-r${roundIndex}-${i / 2}`,
      roundName,
      roundIndex,
      homeClubId: ids[i],
      awayClubId: ids[i + 1],
      played: false,
    });
  }
  return ties;
}

/** Creates two-legged knockout ties (Leg 1: home=first, away=second; Leg 2: reversed venues). */
function makeTwoLegPairings(
  matchups: Array<[string, string]>,
  roundName: string,
  roundIndex: number,
  prefix: string,
): CupTie[] {
  const ties: CupTie[] = [];
  matchups.forEach(([leg1Home, leg1Away], idx) => {
    const pairId = `${prefix}-r${roundIndex}-p${idx}`;
    ties.push(
      {
        id: `${pairId}-l1`,
        pairId,
        leg: 1,
        roundName,
        roundIndex,
        homeClubId: leg1Home,
        awayClubId: leg1Away,
        played: false,
      },
      {
        id: `${pairId}-l2`,
        pairId,
        leg: 2,
        roundName,
        roundIndex,
        homeClubId: leg1Away,
        awayClubId: leg1Home,
        played: false,
      },
    );
  });
  return ties;
}

/** Iconic UEFA Champions League Final host stadiums rotated deterministically by season. */
export const UCL_FINAL_VENUES: CupFinalVenue[] = [
  { name: 'Wembley Stadium', city: 'London', country: 'England', capacity: 90000 },
  { name: 'Allianz Arena', city: 'Munich', country: 'Germany', capacity: 75024 },
  { name: 'Santiago Bernabéu', city: 'Madrid', country: 'Spain', capacity: 81044 },
  { name: 'San Siro', city: 'Milan', country: 'Italy', capacity: 75817 },
  { name: 'Stade de France', city: 'Paris', country: 'France', capacity: 80698 },
  { name: 'Spotify Camp Nou', city: 'Barcelona', country: 'Spain', capacity: 99354 },
  { name: 'Puskás Aréna', city: 'Budapest', country: 'Hungary', capacity: 67215 },
  { name: 'Riyadh Air Metropolitano', city: 'Madrid', country: 'Spain', capacity: 70460 },
  { name: 'Signal Iduna Park', city: 'Dortmund', country: 'Germany', capacity: 81365 },
  { name: 'Estádio da Luz', city: 'Lisbon', country: 'Portugal', capacity: 64642 },
  { name: 'Johan Cruyff Arena', city: 'Amsterdam', country: 'Netherlands', capacity: 55865 },
  { name: 'Stadio Olimpico', city: 'Rome', country: 'Italy', capacity: 70634 },
];

/** Iconic UEFA Europa League Final host stadiums rotated deterministically by season. */
export const UEL_FINAL_VENUES: CupFinalVenue[] = [
  { name: 'San Mamés', city: 'Bilbao', country: 'Spain', capacity: 53289 },
  { name: 'Beşiktaş Stadium', city: 'Istanbul', country: 'Turkey', capacity: 42590 },
  { name: 'Aviva Stadium', city: 'Dublin', country: 'Ireland', capacity: 51700 },
  { name: 'Ramón Sánchez-Pizjuán', city: 'Seville', country: 'Spain', capacity: 43883 },
  { name: 'Deutsche Bank Park', city: 'Frankfurt', country: 'Germany', capacity: 58000 },
  { name: 'Groupama Stadium', city: 'Lyon', country: 'France', capacity: 59186 },
  { name: 'Red Bull Arena', city: 'Leipzig', country: 'Germany', capacity: 47069 },
  { name: 'Estádio do Dragão', city: 'Porto', country: 'Portugal', capacity: 50033 },
  { name: 'Friends Arena', city: 'Stockholm', country: 'Sweden', capacity: 50653 },
  { name: 'Allianz Stadium', city: 'Turin', country: 'Italy', capacity: 41507 },
  { name: 'Stadio Diego Armando Maradona', city: 'Naples', country: 'Italy', capacity: 54726 },
  { name: 'De Kuip', city: 'Rotterdam', country: 'Netherlands', capacity: 51117 },
];

/** Iconic UEFA Conference League Final host stadiums rotated deterministically by season. */
export const UECL_FINAL_VENUES: CupFinalVenue[] = [
  { name: 'Wrocław Stadium', city: 'Wrocław', country: 'Poland', capacity: 45105 },
  { name: 'Agia Sophia Stadium', city: 'Athens', country: 'Greece', capacity: 32500 },
  { name: 'Stadion Salzburg', city: 'Salzburg', country: 'Austria', capacity: 30188 },
  { name: 'Fortuna Arena', city: 'Prague', country: 'Czechia', capacity: 19370 },
  { name: 'Arena Națională', city: 'Bucharest', country: 'Romania', capacity: 55634 },
  { name: 'Stadion Letzigrund', city: 'Zurich', country: 'Switzerland', capacity: 26104 },
  { name: 'Parken Stadium', city: 'Copenhagen', country: 'Denmark', capacity: 38065 },
  { name: 'Hampden Park', city: 'Glasgow', country: 'Scotland', capacity: 51866 },
  { name: 'Stade de Genève', city: 'Geneva', country: 'Switzerland', capacity: 30084 },
  { name: 'Stadio Artemio Franchi', city: 'Florence', country: 'Italy', capacity: 43147 },
  { name: 'St. Jakob-Park', city: 'Basel', country: 'Switzerland', capacity: 38512 },
  { name: 'Polsat Plus Arena', city: 'Gdańsk', country: 'Poland', capacity: 41620 },
];

/** Returns true if a venue string is empty or a literal placeholder like "neutral" / "Neutral Venue". */
export function isPlaceholderNeutralVenue(venue?: string): boolean {
  if (!venue) return true;
  const norm = venue.trim().toLowerCase();
  return norm === '' || norm === 'neutral' || norm === 'neutral venue' || norm === 'tbd';
}

/** Deterministic Champions League Final host stadium for a given season number (1-indexed). */
export function getUclFinalVenue(season: number): CupFinalVenue {
  const safeIdx = Math.abs((Math.max(1, Math.round(season)) - 1) % UCL_FINAL_VENUES.length);
  return { ...UCL_FINAL_VENUES[safeIdx] };
}

/** Deterministic Europa League Final host stadium for a given season number (1-indexed). */
export function getUelFinalVenue(season: number): CupFinalVenue {
  const safeIdx = Math.abs((Math.max(1, Math.round(season)) - 1) % UEL_FINAL_VENUES.length);
  return { ...UEL_FINAL_VENUES[safeIdx] };
}

/** Deterministic Conference League Final host stadium for a given season number (1-indexed). */
export function getUeclFinalVenue(season: number): CupFinalVenue {
  const safeIdx = Math.abs((Math.max(1, Math.round(season)) - 1) % UECL_FINAL_VENUES.length);
  return { ...UECL_FINAL_VENUES[safeIdx] };
}

/** Deterministic European Final host stadium for UCL, UEL, or UECL. */
export function getEuroFinalVenue(cupId: CupCompetitionId, season: number): CupFinalVenue | undefined {
  if (cupId === 'ucl') return getUclFinalVenue(season);
  if (cupId === 'uel') return getUelFinalVenue(season);
  if (cupId === 'uecl') return getUeclFinalVenue(season);
  return undefined;
}

/** Formats a real venue display string ("Stadium, City") for a cup tie or competition Final. */
export function formatCupVenueLabel(tie?: Pick<CupTie, 'venueName' | 'venueCity' | 'isNeutralVenue'>, cup?: Pick<CupCompetition, 'id' | 'season' | 'finalVenue'>): string | undefined {
  if (tie?.venueName && !isPlaceholderNeutralVenue(tie.venueName)) {
    return tie.venueCity ? `${tie.venueName}, ${tie.venueCity}` : tie.venueName;
  }
  if (cup?.finalVenue?.name && !isPlaceholderNeutralVenue(cup.finalVenue.name)) {
    return cup.finalVenue.city ? `${cup.finalVenue.name}, ${cup.finalVenue.city}` : cup.finalVenue.name;
  }
  if (cup?.id === 'ucl' || cup?.id === 'uel' || cup?.id === 'uecl') {
    const v = getEuroFinalVenue(cup.id, cup.season ?? 1);
    if (v) return `${v.name}, ${v.city}`;
  }
  return undefined;
}

/** Creates a single-leg Final tie hosted at a named neutral-ground iconic venue. */
function makeFinalTie(
  homeClubId: string,
  awayClubId: string,
  roundName: string,
  roundIndex: number,
  prefix: string,
  finalVenue?: CupFinalVenue,
): CupTie {
  return {
    id: `${prefix}-r${roundIndex}-final`,
    roundName,
    roundIndex,
    homeClubId,
    awayClubId,
    played: false,
    isNeutralVenue: true,
    venueName: finalVenue?.name,
    venueCity: finalVenue?.city,
  };
}

/** Balanced round-robin (circle method) generator for UCL League Phase — 1 match per club per matchday, no duplicate opponents. */
function generateLeaguePhaseFixtures(teamIds: string[], totalMatchdays: number, prefix: string): CupTie[] {
  const teams = [...teamIds];
  if (teams.length % 2 === 1) teams.push('BYE');
  const n = teams.length;
  const fixed = teams[0];
  const rotating = teams.slice(1);
  const ties: CupTie[] = [];
  const homeCount = new Map<string, number>();
  for (const id of teamIds) homeCount.set(id, 0);

  for (let md = 1; md <= Math.min(totalMatchdays, n - 1); md++) {
    const order = [fixed, ...rotating];
    for (let i = 0; i < n / 2; i++) {
      const a = order[i];
      const b = order[n - 1 - i];
      if (a === 'BYE' || b === 'BYE') continue;
      const aH = homeCount.get(a) ?? 0;
      const bH = homeCount.get(b) ?? 0;
      const flip = aH > bH ? true : bH > aH ? false : (md + i) % 2 === 1;
      const homeClubId = flip ? b : a;
      const awayClubId = flip ? a : b;
      homeCount.set(homeClubId, (homeCount.get(homeClubId) ?? 0) + 1);
      ties.push({
        id: `${prefix}-lp-md${md}-${i}`,
        roundName: 'League Phase',
        roundIndex: -1,
        matchday: md,
        isLeaguePhase: true,
        homeClubId,
        awayClubId,
        played: false,
      });
    }
    // Rotate clockwise
    const last = rotating.pop();
    if (last !== undefined) rotating.unshift(last);
  }
  return ties;
}

function buildEmptyStandings(teamIds: string[]) {
  return teamIds.map((clubId) => ({
    clubId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    points: 0,
  }));
}

/** Recomputes League Phase standings from played league-phase fixtures using UEFA tiebreakers (Pts → GD → GF → strength/rep). */
export function computeCupLeagueStandings(cup: CupCompetition, clubs: Club[]) {
  const lp = cup.leaguePhase;
  if (!lp) return [];
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const rows = new Map(buildEmptyStandings(lp.teamIds).map((r) => [r.clubId, r]));

  for (const t of cup.ties) {
    if (!t.isLeaguePhase || !t.played) continue;
    const h = rows.get(t.homeClubId);
    const a = rows.get(t.awayClubId);
    if (!h || !a) continue;
    const hg = t.homeGoals ?? 0;
    const ag = t.awayGoals ?? 0;
    h.played += 1;
    a.played += 1;
    h.goalsFor += hg;
    h.goalsAgainst += ag;
    a.goalsFor += ag;
    a.goalsAgainst += hg;
    if (hg > ag) {
      h.won += 1;
      h.points += 3;
      a.lost += 1;
    } else if (ag > hg) {
      a.won += 1;
      a.points += 3;
      h.lost += 1;
    } else {
      h.drawn += 1;
      a.drawn += 1;
      h.points += 1;
      a.points += 1;
    }
  }

  const list = [...rows.values()].map((r) => ({ ...r, goalDiff: r.goalsFor - r.goalsAgainst }));
  list.sort((x, y) => {
    if (y.points !== x.points) return y.points - x.points;
    if (y.goalDiff !== x.goalDiff) return y.goalDiff - x.goalDiff;
    if (y.goalsFor !== x.goalsFor) return y.goalsFor - x.goalsFor;
    const cx = clubMap.get(x.clubId);
    const cy = clubMap.get(y.clubId);
    const sx = (cx?.reputation ?? 70) + (cx?.strength ?? 70);
    const sy = (cy?.reputation ?? 70) + (cy?.strength ?? 70);
    if (sy !== sx) return sy - sx;
    return x.clubId.localeCompare(y.clubId);
  });
  return list;
}

/** Returns true if the given club is participating in this competition (League Phase OR Knockout). */
export function isClubInCompetition(cup: CupCompetition, clubId: string): boolean {
  if (cup.leaguePhase?.teamIds.includes(clubId)) return true;
  return cup.ties.some((t) => t.homeClubId === clubId || t.awayClubId === clubId);
}

/** Returns the scheduled game week for any CupTie (League Phase matchday, Leg 1, Leg 2, or Final). */
export function getCupTieScheduleWeek(cup: CupCompetition, tie: CupTie): number {
  if (tie.isLeaguePhase && tie.matchday && cup.leaguePhase) {
    return cup.leaguePhase.matchdayWeeks[tie.matchday - 1] ?? 1;
  }
  if (tie.leg === 2 && cup.roundLeg2Weeks && cup.roundLeg2Weeks[tie.roundIndex] !== undefined && cup.roundLeg2Weeks[tie.roundIndex] > 0) {
    return cup.roundLeg2Weeks[tie.roundIndex];
  }
  return cup.roundWeeks[tie.roundIndex] ?? 1;
}

/** Human-readable label for a cup tie stage (e.g. "League Phase · MD 3", "Quarter-Final · Leg 2", "Final · Wembley Stadium"). */
export function getCupTieStageLabel(tie: CupTie, cup?: Pick<CupCompetition, 'id' | 'season' | 'finalVenue'>): string {
  if (tie.isLeaguePhase) return `League Phase · MD ${tie.matchday ?? 1}`;
  if (tie.isNeutralVenue) {
    const venue = formatCupVenueLabel(tie, cup);
    return venue ? `${tie.roundName} · ${venue}` : tie.roundName;
  }
  if (tie.leg === 1) return `${tie.roundName} · Leg 1`;
  if (tie.leg === 2) return `${tie.roundName} · Leg 2`;
  return tie.roundName;
}

export interface TwoLegAggregateSummary {
  pairId: string;
  roundName: string;
  roundIndex: number;
  leg1: CupTie;
  leg2?: CupTie;
  /** Club hosting Leg 1 (visits Leg 2) */
  teamAId: string;
  /** Club visiting Leg 1 (hosts Leg 2) */
  teamBId: string;
  teamAAgg: number;
  teamBAgg: number;
  leg1Done: boolean;
  leg2Done: boolean;
  winnerId?: string;
  penaltiesWinnerId?: string;
}

/** Pairs Leg 1 and Leg 2 ties into unified aggregate summaries for Bracket, News, and Matchday views. */
export function groupTwoLegTies(ties: CupTie[]): TwoLegAggregateSummary[] {
  const byPair = new Map<string, { leg1?: CupTie; leg2?: CupTie }>();
  for (const t of ties) {
    if (!t.pairId) continue;
    const entry = byPair.get(t.pairId) ?? {};
    if (t.leg === 1) entry.leg1 = t;
    else if (t.leg === 2) entry.leg2 = t;
    byPair.set(t.pairId, entry);
  }
  const out: TwoLegAggregateSummary[] = [];
  for (const [pairId, entry] of byPair.entries()) {
    const leg1 = entry.leg1;
    if (!leg1) continue;
    const leg2 = entry.leg2;
    const l1A = leg1.played ? (leg1.homeGoals ?? 0) : 0;
    const l1B = leg1.played ? (leg1.awayGoals ?? 0) : 0;
    const l2B = leg2?.played ? (leg2.homeGoals ?? 0) : 0;
    const l2A = leg2?.played ? (leg2.awayGoals ?? 0) : 0;
    out.push({
      pairId,
      roundName: leg1.roundName,
      roundIndex: leg1.roundIndex,
      leg1,
      leg2,
      teamAId: leg1.homeClubId,
      teamBId: leg1.awayClubId,
      teamAAgg: l1A + l2A,
      teamBAgg: l1B + l2B,
      leg1Done: Boolean(leg1.played),
      leg2Done: Boolean(leg2?.played),
      winnerId: leg2?.winnerId,
      penaltiesWinnerId: leg2?.penaltiesWinnerId,
    });
  }
  return out;
}

function isRoundFinal(cup: CupCompetition, roundIndex: number): boolean {
  return roundIndex >= cup.roundNames.length - 1;
}

function pickSeeded(pool: Club[], count: number): Club[] {
  return [...pool].sort((a, b) => b.reputation + b.strength - (a.reputation + a.strength)).slice(0, count);
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Builds a strictly increasing UCL calendar: 6 League Phase matchdays + 2-leg Play-off/QF/SF + single-leg Final. */
function buildUclSchedule(totalWeeks: number) {
  const safeTotal = Math.max(22, totalWeeks || 38);
  const maxWeek = Math.max(18, safeTotal - 1);
  const rawMd = [0.08, 0.14, 0.2, 0.26, 0.32, 0.38].map((f) => Math.max(2, Math.round(safeTotal * f)));
  const rawKo = [
    Math.round(safeTotal * 0.45), // PO Leg 1
    Math.round(safeTotal * 0.50), // PO Leg 2
    Math.round(safeTotal * 0.59), // QF Leg 1
    Math.round(safeTotal * 0.64), // QF Leg 2
    Math.round(safeTotal * 0.74), // SF Leg 1
    Math.round(safeTotal * 0.79), // SF Leg 2
    Math.round(safeTotal * 0.91), // Final
  ];
  const all = [...rawMd, ...rawKo];
  for (let i = 1; i < all.length; i++) {
    if (all[i] <= all[i - 1]) all[i] = all[i - 1] + 1;
  }
  if (all[all.length - 1] > maxWeek) {
    // Compress backward if needed for unusually short schedules
    all[all.length - 1] = maxWeek;
    for (let i = all.length - 2; i >= 0; i--) {
      if (all[i] >= all[i + 1]) all[i] = Math.max(1, all[i + 1] - 1);
    }
  }
  return {
    matchdayWeeks: all.slice(0, 6),
    roundWeeks: [all[6], all[8], all[10], all[12]], // Leg 1 / Final
    roundLeg2Weeks: [all[7], all[9], all[11], 0],   // Leg 2 (0 for single-leg Final)
  };
}

/** Builds a strictly increasing 2-legged European knockout calendar: R16 (2L) → QF (2L) → SF (2L) → Final (1L). */
function buildEuroKnockoutSchedule(totalWeeks: number, finalFracOffset = 0) {
  const safeTotal = Math.max(22, totalWeeks || 38);
  const maxWeek = Math.max(16, safeTotal - 1);
  const all = [
    Math.max(3, Math.round(safeTotal * (0.25 + finalFracOffset))), // R16 Leg 1
    Math.round(safeTotal * (0.31 + finalFracOffset)),              // R16 Leg 2
    Math.round(safeTotal * (0.46 + finalFracOffset)),              // QF Leg 1
    Math.round(safeTotal * (0.52 + finalFracOffset)),              // QF Leg 2
    Math.round(safeTotal * (0.67 + finalFracOffset)),              // SF Leg 1
    Math.round(safeTotal * (0.73 + finalFracOffset)),              // SF Leg 2
    Math.round(safeTotal * (0.89 + finalFracOffset)),              // Final
  ];
  for (let i = 1; i < all.length; i++) {
    if (all[i] <= all[i - 1]) all[i] = all[i - 1] + 1;
  }
  if (all[all.length - 1] > maxWeek) {
    all[all.length - 1] = maxWeek;
    for (let i = all.length - 2; i >= 0; i--) {
      if (all[i] >= all[i + 1]) all[i] = Math.max(2, all[i + 1] - 1);
    }
  }
  return {
    roundWeeks: [all[0], all[2], all[4], all[6]],     // Leg 1 / Final
    roundLeg2Weeks: [all[1], all[3], all[5], 0],      // Leg 2 (0 for single-leg Final)
  };
}

/** Creates the modern UEFA Champions League competition: League Phase (6 MD) → 2-leg Play-off → 2-leg QF → 2-leg SF → single-leg Final. */
function buildUclLeaguePhaseCompetition(
  uclIds: string[],
  season: number,
  totalWeeks: number,
): CupCompetition {
  const sched = buildUclSchedule(totalWeeks);
  const totalMatchdays = 6;
  const roundNames = ['Knockout Play-off', 'Quarter-Final', 'Semi-Final', 'Final'];
  const lpTies = generateLeaguePhaseFixtures(uclIds, totalMatchdays, `ucl-s${season}`);
  return {
    id: 'ucl',
    name: 'Champions League',
    shortName: 'UCL',
    season,
    format: 'ucl-league-phase',
    phase: 'league',
    twoLeggedKnockouts: true,
    leaguePhase: {
      totalMatchdays,
      currentMatchday: 1,
      matchdayWeeks: sched.matchdayWeeks,
      directQualCount: 4,
      playoffQualCount: 8,
      teamIds: [...uclIds],
      standings: buildEmptyStandings(uclIds),
      completed: false,
    },
    finalVenue: getUclFinalVenue(season),
    currentRoundIndex: 0,
    roundNames,
    roundWeeks: sched.roundWeeks,
    roundLeg2Weeks: sched.roundLeg2Weeks,
    ties: lpTies,
    drawPending: false,
    drawLabel: `League Phase · Matchday 1 of ${totalMatchdays}`,
    prizeMoney: 48,
  };
}

/** Shuffles and redraws ties for the current knockout round (preserving two-legged format when enabled). */
export function performCompetitionDraw(cup: CupCompetition): CupCompetition {
  if (cup.phase === 'league') {
    return { ...cup, drawPending: false };
  }
  const ri = cup.currentRoundIndex;
  if (isRoundFinal(cup, ri)) {
    return { ...cup, drawPending: false };
  }
  const roundTies = cup.ties.filter((t) => t.roundIndex === ri);
  if (roundTies.some((t) => t.played)) {
    return { ...cup, drawPending: false };
  }
  if (cup.twoLeggedKnockouts) {
    const leg1Ties = roundTies.filter((t) => t.leg === 1);
    if (leg1Ties.length < 2) return { ...cup, drawPending: false };
    const participants = shuffleArray(leg1Ties.flatMap((t) => [t.homeClubId, t.awayClubId]));
    const matchups: Array<[string, string]> = [];
    for (let i = 0; i + 1 < participants.length; i += 2) {
      matchups.push([participants[i], participants[i + 1]]);
    }
    const newRoundTies = makeTwoLegPairings(matchups, cup.roundNames[ri] ?? 'Knockout Round', ri, `${cup.id}-s${cup.season}-d${Date.now() % 999}`);
    const otherTies = cup.ties.filter((t) => t.roundIndex !== ri);
    return {
      ...cup,
      ties: [...otherTies, ...newRoundTies],
      drawPending: false,
      drawLabel: `${cup.roundNames[ri]} Draw Complete (Two-Legged)`,
    };
  }
  if (roundTies.length < 2) {
    return { ...cup, drawPending: false };
  }
  const participants = roundTies.flatMap((t) => [t.homeClubId, t.awayClubId]);
  const shuffled = shuffleArray(participants);
  const newRoundTies = makePairings(shuffled, cup.roundNames[ri] ?? 'Knockout Round', ri, `${cup.id}-s${cup.season}-d${Date.now() % 999}`);
  const otherTies = cup.ties.filter((t) => !(t.roundIndex === ri && !t.played));
  return {
    ...cup,
    ties: [...otherTies, ...newRoundTies],
    drawPending: false,
    drawLabel: `${cup.roundNames[ri]} Draw Complete`,
  };
}

/** Computes ranked European clubs eligible for UCL/UEL/UECL seeding. */
function getRankedEuroClubIds(clubs: Club[], seasonFinishScores?: Record<string, number>): string[] {
  const euroEligible = clubs.filter((c) => c.leagueId?.endsWith('-1') || c.isGuestEuroClub);
  return [...euroEligible]
    .sort((a, b) => {
      const scoreA = seasonFinishScores?.[a.id] ?? (a.points || 0) * 1.4 + a.reputation * 0.95 + a.strength * 0.7;
      const scoreB = seasonFinishScores?.[b.id] ?? (b.points || 0) * 1.4 + b.reputation * 0.95 + b.strength * 0.7;
      return scoreB - scoreA;
    })
    .map((c) => c.id);
}

/** Builds all 4 major competitions for a season: Domestic Cup, UCL (League Phase + Two-Legged Knockouts), UEL, and UECL. */
export function buildSeasonCups(
  clubs: Club[],
  season: number,
  userCountry: CountryCode,
  totalWeeks: number,
  seasonFinishScores?: Record<string, number>,
): CupCompetition[] {
  const wScale = (frac: number) => Math.max(3, Math.min(totalWeeks - 1, Math.round(totalWeeks * frac)));
  const roundWeeks4 = [wScale(0.22), wScale(0.45), wScale(0.68), wScale(0.88)];
  const roundNames4 = ['Round of 16', 'Quarter-Final', 'Semi-Final', 'Final'];

  // 1. Domestic Cup (top 16 from user's country — mix of D1 & D2 clubs, excluding guest foreign clubs)
  const countryClubs = clubs.filter((c) => c.country === userCountry && !c.isGuestEuroClub);
  const d1 = pickSeeded(countryClubs.filter((c) => c.leagueId?.endsWith('-1')), 12);
  const d2 = pickSeeded(countryClubs.filter((c) => c.leagueId?.endsWith('-2')), 4);
  const domEntrants = [...d1, ...d2].slice(0, 16);
  const domIds = shuffleArray(domEntrants.map((c) => c.id));
  const domMeta = DOMESTIC_CUP_NAMES[userCountry] ?? { name: 'National Cup', short: 'Cup' };

  // 2. European Competitions (top-flight clubs across all leagues + guest Euro giants)
  const rankedEuroIds = getRankedEuroClubIds(clubs, seasonFinishScores);
  const uclIds = rankedEuroIds.slice(0, 16);
  const uelIds = rankedEuroIds.slice(16, 32);
  const ueclIds = rankedEuroIds.slice(32, 48);

  // Pair seeds 1v16, 2v15, etc. for realistic brackets
  const seedBracket = (ids: string[]) => {
    const out: string[] = [];
    let l = 0, r = ids.length - 1;
    while (l < r) {
      out.push(ids[l], ids[r]);
      l++;
      r--;
    }
    return out;
  };

  const makeComp = (
    id: CupCompetitionId,
    name: string,
    shortName: string,
    ids: string[],
    roundWeeks: number[],
    prizeMoney: number,
  ): CupCompetition => ({
    id,
    name,
    shortName,
    season,
    format: 'knockout',
    phase: 'knockout',
    twoLeggedKnockouts: false,
    currentRoundIndex: 0,
    roundNames: roundNames4,
    roundWeeks,
    ties: makePairings(ids, roundNames4[0], 0, `${id}-s${season}`),
    drawPending: true,
    drawLabel: 'Round of 16 Draw Ready',
    prizeMoney,
  });

  const buildTwoLegEuroComp = (
    id: 'uel' | 'uecl',
    name: string,
    shortName: string,
    seededIds: string[],
    schedOffset: number,
    prizeMoney: number,
  ): CupCompetition => {
    const sched = buildEuroKnockoutSchedule(totalWeeks, schedOffset);
    // Higher seed hosts Leg 2: seedBracket produces [s1, s16, s2, s15, ...] so flip to [lowerSeed, higherSeed]
    const matchups: Array<[string, string]> = [];
    for (let i = 0; i + 1 < seededIds.length; i += 2) {
      matchups.push([seededIds[i + 1], seededIds[i]]);
    }
    return {
      id,
      name,
      shortName,
      season,
      format: 'knockout',
      phase: 'knockout',
      twoLeggedKnockouts: true,
      finalVenue: getEuroFinalVenue(id, season),
      currentRoundIndex: 0,
      roundNames: roundNames4,
      roundWeeks: sched.roundWeeks,
      roundLeg2Weeks: sched.roundLeg2Weeks,
      ties: makeTwoLegPairings(matchups, roundNames4[0], 0, `${id}-s${season}`),
      drawPending: true,
      drawLabel: 'Round of 16 Draw Ready (Two-Legged)',
      prizeMoney,
    };
  };

  const list: CupCompetition[] = [
    makeComp('domestic-cup', domMeta.name, domMeta.short, domIds, roundWeeks4, 12),
  ];

  if (uclIds.length >= 8) {
    // Ensure even team count for balanced League Phase schedule
    const evenUclIds = uclIds.length % 2 === 0 ? uclIds : uclIds.slice(0, uclIds.length - 1);
    list.push(buildUclLeaguePhaseCompetition(evenUclIds, season, totalWeeks));
  }
  list.push(
    buildTwoLegEuroComp('uel', 'Europa League', 'UEL', seedBracket(uelIds), 0.01, 22),
    buildTwoLegEuroComp('uecl', 'Conference League', 'UECL', seedBracket(ueclIds), 0, 12),
  );

  return list.filter((c) => c.ties.length >= 4);
}

/** Ensures Leg 2 ties inherit priorAggHome/priorAggAway if their matching Leg 1 was already played. */
function backfillMissingLeg2Aggregates(ties: CupTie[]): CupTie[] {
  const leg1ByPair = new Map<string, CupTie>();
  for (const t of ties) {
    if (t.pairId && t.leg === 1 && t.played) {
      leg1ByPair.set(t.pairId, t);
    }
  }
  if (leg1ByPair.size === 0) return ties;
  return ties.map((t) => {
    if (t.leg !== 2 || !t.pairId) return t;
    const leg1 = leg1ByPair.get(t.pairId);
    if (!leg1) return t;
    const needsPrior = t.priorAggHome === undefined || t.priorAggAway === undefined;
    if (!needsPrior) return t;
    return {
      ...t,
      priorAggHome: t.priorAggHome ?? (leg1.awayGoals ?? 0),
      priorAggAway: t.priorAggAway ?? (leg1.homeGoals ?? 0),
    };
  });
}

/**
 * Safely migrates loaded saves for all European competitions (UCL, UEL, UECL):
 * - Always backfills named iconic Final venues (replacing empty or literal "neutral" strings)
 *   and cleans "(neutral venue)" text in drawLabel.
 * - If a legacy save has a single-leg knockout UCL with zero played matches, upgrades it cleanly to the
 *   League Phase + two-legged knockout format.
 * - If a legacy save has a single-leg knockout UEL/UECL with zero played matches and no champion, upgrades it
 *   cleanly in-place to the two-legged knockout format (preserving participating clubs).
 * - If a legacy save already has played matches or a champion, preserves that in-progress/completed season
 *   intact (next season rollover automatically starts the two-legged format).
 */
export function ensureUclStructure(
  cups: CupCompetition[] | undefined,
  clubs: Club[],
  season: number,
  userCountry: CountryCode,
  totalWeeks: number,
): CupCompetition[] {
  if (!cups || cups.length === 0) {
    return buildSeasonCups(clubs, season, userCountry, totalWeeks);
  }
  return cups.map((cup) => {
    if (cup.id !== 'ucl' && cup.id !== 'uel' && cup.id !== 'uecl') return cup;
    const validVenue =
      cup.finalVenue && !isPlaceholderNeutralVenue(cup.finalVenue.name)
        ? cup.finalVenue
        : getEuroFinalVenue(cup.id, cup.season ?? season)!;
    const backfillFinalTies = (ties: CupTie[]) =>
      backfillMissingLeg2Aggregates(
        ties.map((t) =>
          t.isNeutralVenue && isPlaceholderNeutralVenue(t.venueName)
            ? { ...t, venueName: validVenue.name, venueCity: validVenue.city }
            : t,
        ),
      );
    const cleanDrawLabel =
      cup.drawLabel && /\(neutral venue\)/i.test(cup.drawLabel)
        ? cup.drawLabel.replace(/\(neutral venue\)/i, `at ${validVenue.name}, ${validVenue.city}`)
        : cup.drawLabel;

    if (cup.id === 'ucl') {
      if (cup.format === 'ucl-league-phase' && cup.leaguePhase) {
        // Keep standings synchronized with played ties and backfill real Final venue
        const synced = computeCupLeagueStandings(cup, clubs);
        return {
          ...cup,
          finalVenue: validVenue,
          drawLabel: cleanDrawLabel,
          ties: backfillFinalTies(cup.ties),
          leaguePhase: { ...cup.leaguePhase, standings: synced },
        };
      }
      const anyPlayed = cup.ties.some((t) => t.played);
      if (!cup.championClubId && !anyPlayed) {
        const existingTeamIds = Array.from(new Set(cup.ties.flatMap((t) => [t.homeClubId, t.awayClubId])));
        const uclIds = existingTeamIds.length >= 8
          ? (existingTeamIds.length % 2 === 0 ? existingTeamIds : existingTeamIds.slice(0, existingTeamIds.length - 1))
          : getRankedEuroClubIds(clubs).slice(0, 16);
        if (uclIds.length >= 8) {
          return buildUclLeaguePhaseCompetition(uclIds, cup.season ?? season, totalWeeks);
        }
      }
      return {
        ...cup,
        finalVenue: validVenue,
        drawLabel: cleanDrawLabel,
        ties: backfillFinalTies(cup.ties),
        format: cup.format ?? 'knockout',
        phase: cup.phase ?? 'knockout',
      };
    }

    // UEL & UECL legacy migration
    const sched = buildEuroKnockoutSchedule(totalWeeks, cup.id === 'uel' ? 0.01 : 0);
    const anyPlayed = cup.ties.some((t) => t.played);
    if (!cup.championClubId && !anyPlayed && !cup.twoLeggedKnockouts) {
      const roundIdx = Math.max(0, cup.currentRoundIndex ?? 0);
      const roundName = cup.roundNames?.[roundIdx] ?? 'Round of 16';
      const existingRoundTies = cup.ties.filter((t) => !t.isLeaguePhase && t.roundIndex === roundIdx);
      const sourceTies = existingRoundTies.length > 0 ? existingRoundTies : cup.ties;
      const matchups: Array<[string, string]> = sourceTies.map((t) => [t.awayClubId, t.homeClubId]);
      if (matchups.length >= 2) {
        return {
          ...cup,
          format: 'knockout',
          phase: 'knockout',
          twoLeggedKnockouts: true,
          finalVenue: validVenue,
          roundWeeks: sched.roundWeeks,
          roundLeg2Weeks: sched.roundLeg2Weeks,
          ties: makeTwoLegPairings(matchups, roundName, roundIdx, `${cup.id}-s${cup.season ?? season}`),
          drawLabel: `${roundName} Draw Ready (Two-Legged)`,
        };
      }
    }

    return {
      ...cup,
      finalVenue: validVenue,
      drawLabel: cleanDrawLabel,
      roundLeg2Weeks:
        cup.twoLeggedKnockouts && (!cup.roundLeg2Weeks || cup.roundLeg2Weeks.length === 0)
          ? sched.roundLeg2Weeks
          : cup.roundLeg2Weeks,
      ties: backfillFinalTies(cup.ties),
      format: cup.format ?? 'knockout',
      phase: cup.phase ?? 'knockout',
    };
  });
}

export interface PendingUserCupTie {
  cup: CupCompetition;
  tie: CupTie;
  scheduledWeek: number;
}

function collectPendingUserCupTies(
  cups: CupCompetition[] | undefined,
  week: number,
  userClubId: string,
): PendingUserCupTie[] {
  if (!cups || cups.length === 0) return [];
  const due: PendingUserCupTie[] = [];
  for (const cup of cups) {
    if (cup.championClubId) continue;

    // 1. League Phase active matchday
    if (cup.phase === 'league' && cup.leaguePhase && !cup.leaguePhase.completed) {
      const md = cup.leaguePhase.currentMatchday;
      const scheduledWeek = cup.leaguePhase.matchdayWeeks[md - 1];
      if (scheduledWeek !== undefined && week >= scheduledWeek) {
        const userTie = cup.ties.find(
          (t) => t.isLeaguePhase && t.matchday === md && !t.played && (t.homeClubId === userClubId || t.awayClubId === userClubId),
        );
        if (userTie) due.push({ cup, tie: userTie, scheduledWeek });
      }
      continue;
    }

    // 2. Knockout stage (supports single-leg and two-legged ties; Leg 2 waits for Leg 1!)
    const ri = cup.currentRoundIndex;
    const userTies = cup.ties.filter(
      (t) => !t.isLeaguePhase && t.roundIndex === ri && !t.played && (t.homeClubId === userClubId || t.awayClubId === userClubId),
    );
    if (userTies.length === 0) continue;

    const leg1Tie = userTies.find((t) => t.leg === 1);
    const leg2Tie = userTies.find((t) => t.leg === 2);
    if (leg1Tie) {
      const scheduledWeek = getCupTieScheduleWeek(cup, leg1Tie);
      if (week >= scheduledWeek) {
        due.push({ cup, tie: leg1Tie, scheduledWeek });
      }
    } else if (leg2Tie) {
      const leg1Done = !leg2Tie.pairId || cup.ties.some((t) => t.pairId === leg2Tie.pairId && t.leg === 1 && t.played);
      const scheduledWeek = getCupTieScheduleWeek(cup, leg2Tie);
      if (leg1Done && week >= scheduledWeek) {
        due.push({ cup, tie: leg2Tie, scheduledWeek });
      }
    } else {
      const singleTie = userTies[0];
      const scheduledWeek = getCupTieScheduleWeek(cup, singleTie);
      if (week >= scheduledWeek) {
        due.push({ cup, tie: singleTie, scheduledWeek });
      }
    }
  }
  return due.sort((a, b) => a.scheduledWeek - b.scheduledWeek || (a.cup.id === 'ucl' ? -1 : 1));
}

/** Finds any unplayed Champions League, European, or Domestic Cup tie involving the user that is due this week (or overdue). */
export function getPendingUserCupTie(
  cups: CupCompetition[] | undefined,
  week: number,
  userClubId: string,
): PendingUserCupTie | null {
  return collectPendingUserCupTies(cups, week, userClubId)[0] ?? null;
}

/** Returns ALL unplayed cup/European ties due for the user this week. */
export function getAllPendingUserCupTies(
  cups: CupCompetition[] | undefined,
  week: number,
  userClubId: string,
): PendingUserCupTie[] {
  return collectPendingUserCupTies(cups, week, userClubId);
}

/** Copies Leg 1 goals onto the matching Leg 2 tie so aggregate tracking & Matchday context stay exact. */
function syncLeg1ScoreOntoLeg2(ties: CupTie[], leg1Tie: CupTie, leg1HomeGoals: number, leg1AwayGoals: number): CupTie[] {
  if (leg1Tie.leg !== 1 || !leg1Tie.pairId) return ties;
  return ties.map((t) => {
    if (t.pairId === leg1Tie.pairId && t.leg === 2) {
      // Leg 2 has reversed venues: Leg 2's home club was Leg 1's away club!
      return {
        ...t,
        priorAggHome: leg1AwayGoals,
        priorAggAway: leg1HomeGoals,
      };
    }
    return t;
  });
}

function resolveMatchWinner(
  tie: CupTie,
  allTies: CupTie[],
  homeGoals: number,
  awayGoals: number,
  providedPenWinnerId: string | undefined,
  clubMap: Map<string, Club>,
): {
  winnerId?: string;
  penaltiesWinnerId?: string;
  priorAggHome?: number;
  priorAggAway?: number;
  aggregateHome?: number;
  aggregateAway?: number;
} {
  // League Phase matches can end in draws — no winner needed
  if (tie.isLeaguePhase) {
    return {};
  }
  // Leg 1 of a two-legged tie can end in a draw — tie is decided in Leg 2!
  if (tie.leg === 1) {
    return {};
  }
  // Leg 2 of a two-legged tie: aggregate score (modern UEFA rules: NO away goals rule!)
  if (tie.leg === 2) {
    const leg1 = tie.pairId ? allTies.find((t) => t.pairId === tie.pairId && t.leg === 1) : undefined;
    const priorAggHome = tie.priorAggHome ?? (leg1?.played ? (leg1.awayGoals ?? 0) : 0);
    const priorAggAway = tie.priorAggAway ?? (leg1?.played ? (leg1.homeGoals ?? 0) : 0);
    const aggregateHome = priorAggHome + homeGoals;
    const aggregateAway = priorAggAway + awayGoals;
    if (aggregateHome > aggregateAway) {
      return { winnerId: tie.homeClubId, priorAggHome, priorAggAway, aggregateHome, aggregateAway };
    }
    if (aggregateAway > aggregateHome) {
      return { winnerId: tie.awayClubId, priorAggHome, priorAggAway, aggregateHome, aggregateAway };
    }
    const hStr = clubMap.get(tie.homeClubId)?.strength ?? 70;
    const aStr = clubMap.get(tie.awayClubId)?.strength ?? 70;
    const penWinner = providedPenWinnerId ?? (Math.random() < 0.5 + (hStr - aStr) * 0.008 ? tie.homeClubId : tie.awayClubId);
    return {
      winnerId: penWinner,
      penaltiesWinnerId: penWinner,
      priorAggHome,
      priorAggAway,
      aggregateHome,
      aggregateAway,
    };
  }
  // Single-leg tie or Final
  if (homeGoals > awayGoals) return { winnerId: tie.homeClubId };
  if (awayGoals > homeGoals) return { winnerId: tie.awayClubId };
  const hStr = clubMap.get(tie.homeClubId)?.strength ?? 70;
  const aStr = clubMap.get(tie.awayClubId)?.strength ?? 70;
  const penWinner = providedPenWinnerId ?? (Math.random() < 0.5 + (hStr - aStr) * 0.008 ? tie.homeClubId : tie.awayClubId);
  return { winnerId: penWinner, penaltiesWinnerId: penWinner };
}

function finalizeLeaguePhaseIfComplete(
  cup: CupCompetition,
  nextTies: CupTie[],
  clubMap: Map<string, Club>,
  userClubId: string,
): {
  cup: CupCompetition;
  userPrizeM: number;
  newsItems: Array<{ title: string; body: string; impact?: string }>;
} {
  const lp = cup.leaguePhase;
  if (!lp) return { cup: { ...cup, ties: nextTies }, userPrizeM: 0, newsItems: [] };
  const clubs = [...clubMap.values()];
  const updatedStandings = computeCupLeagueStandings({ ...cup, ties: nextTies }, clubs);
  const nextLp = { ...lp, standings: updatedStandings };

  const currentMd = lp.currentMatchday;
  const mdTies = nextTies.filter((t) => t.isLeaguePhase && t.matchday === currentMd);
  if (mdTies.some((t) => !t.played)) {
    return { cup: { ...cup, leaguePhase: nextLp, ties: nextTies }, userPrizeM: 0, newsItems: [] };
  }

  const newsItems: Array<{ title: string; body: string; impact?: string }> = [];
  let userPrizeM = 0;

  if (currentMd < lp.totalMatchdays) {
    const nextMd = currentMd + 1;
    return {
      cup: {
        ...cup,
        leaguePhase: { ...nextLp, currentMatchday: nextMd },
        ties: nextTies,
        drawLabel: `League Phase · Matchday ${nextMd} of ${lp.totalMatchdays}`,
      },
      userPrizeM,
      newsItems,
    };
  }

  // League Phase complete! Determine Direct QF qualifiers (1..4) and Playoff teams (5..12)
  const directSeeds = updatedStandings.slice(0, lp.directQualCount);
  const playoffSeeds = updatedStandings.slice(lp.directQualCount, lp.directQualCount + lp.playoffQualCount);
  const userRank = updatedStandings.findIndex((r) => r.clubId === userClubId) + 1;
  const userEliminated = userRank > lp.directQualCount + lp.playoffQualCount;

  // Higher seed hosts Leg 2: (12 vs 5), (11 vs 6), (10 vs 7), (9 vs 8)
  const matchups: Array<[string, string]> = [];
  let l = 0;
  let r = playoffSeeds.length - 1;
  while (l < r) {
    // playoffSeeds[r] is lower seed (hosts Leg 1), playoffSeeds[l] is higher seed (hosts Leg 2)
    matchups.push([playoffSeeds[r].clubId, playoffSeeds[l].clubId]);
    l++;
    r--;
  }
  const playoffTies = makeTwoLegPairings(matchups, cup.roundNames[0], 0, `${cup.id}-s${cup.season}`);

  if (userRank > 0) {
    if (userRank <= lp.directQualCount) {
      userPrizeM += 4.5;
      newsItems.push({
        title: `${cup.shortName}: Direct Quarter-Final Spot Secured!`,
        body: `Finished ${userRank}th in the League Phase (${updatedStandings[userRank - 1].points} pts) to skip the play-offs and host Leg 2 of the Quarter-Finals.`,
        impact: '+€4.5M Qualification Bonus',
      });
    } else if (!userEliminated) {
      userPrizeM += 2.0;
      newsItems.push({
        title: `${cup.shortName}: Knockout Play-offs Reached`,
        body: `Finished ${userRank}th in the League Phase (${updatedStandings[userRank - 1].points} pts) and entered the two-legged Knockout Play-offs.`,
        impact: '+€2.0M Play-off Bonus',
      });
    } else {
      newsItems.push({
        title: `${cup.shortName}: Eliminated in League Phase`,
        body: `Finished ${userRank}th (${updatedStandings[userRank - 1].points} pts), outside the top ${lp.directQualCount + lp.playoffQualCount} qualification cutoff.`,
      });
    }
  }

  return {
    cup: {
      ...cup,
      phase: 'knockout',
      currentRoundIndex: 0,
      leaguePhase: { ...nextLp, completed: true },
      ties: [...nextTies, ...playoffTies],
      drawPending: false,
      drawLabel: `${cup.roundNames[0]} Ready (Two-Legged · Top ${directSeeds.length} bye to QF)`,
      userEliminated: cup.userEliminated || userEliminated,
    },
    userPrizeM,
    newsItems,
  };
}

function finalizeCupRoundIfComplete(
  cup: CupCompetition,
  nextTies: CupTie[],
  ri: number,
  clubMap: Map<string, Club>,
  userClubId: string,
): {
  cup: CupCompetition;
  userPrizeM: number;
  newsItems: Array<{ title: string; body: string; impact?: string }>;
  trophiesWon: Array<{ competition: string; clubName: string }>;
} {
  const roundTies = nextTies.filter((t) => !t.isLeaguePhase && t.roundIndex === ri);
  const stillOpen = roundTies.some((t) => !t.played);
  if (stillOpen) {
    return { cup: { ...cup, ties: nextTies }, userPrizeM: 0, newsItems: [], trophiesWon: [] };
  }

  let userPrizeM = 0;
  const newsItems: Array<{ title: string; body: string; impact?: string }> = [];
  const trophiesWon: Array<{ competition: string; clubName: string }> = [];
  const isFinal = isRoundFinal(cup, ri);

  // For two-legged rounds, deciding ties are Leg 2 ties; for single-leg/Final, all round ties
  const decidingTies = cup.twoLeggedKnockouts && !isFinal
    ? roundTies.filter((t) => t.leg === 2)
    : roundTies;
  const winners = decidingTies.map((t) => t.winnerId).filter((w): w is string => Boolean(w));
  const userLostNow = decidingTies.some(
    (t) => (t.homeClubId === userClubId || t.awayClubId === userClubId) && t.winnerId !== userClubId,
  );

  if (isFinal || winners.length <= 1) {
    const champId = winners[0];
    const finalTie = decidingTies[0];
    const runnerUpClubId = finalTie
      ? finalTie.homeClubId === champId
        ? finalTie.awayClubId
        : finalTie.homeClubId
      : undefined;
    const champ = clubMap.get(champId);
    const finalVenueText = formatCupVenueLabel(roundTies[0], cup);
    if (champ) {
      trophiesWon.push({ competition: cup.name, clubName: champ.name });
      if (champId === userClubId) {
        userPrizeM += cup.prizeMoney;
        newsItems.push({
          title: `CHAMPIONS! ${champ.name} lift the ${cup.name}!`,
          body: `Unforgettable night${finalVenueText ? ` at ${finalVenueText}` : ''}! Your club defeated all comers to win the ${cup.name} trophy and collect a €${cup.prizeMoney}M windfall.`,
          impact: `+€${cup.prizeMoney}M Trophy Bonus`,
        });
      } else {
        newsItems.push({
          title: `${cup.name}: ${champ.name} crowned winners`,
          body: `${champ.name} claimed the ${cup.name} trophy in the Season ${cup.season} final${finalVenueText ? ` at ${finalVenueText}` : ''}.`,
        });
      }
    }
    return {
      cup: {
        ...cup,
        ties: nextTies,
        championClubId: champId,
        runnerUpClubId,
        drawPending: false,
        userEliminated: cup.userEliminated || userLostNow,
      },
      userPrizeM,
      newsItems,
      trophiesWon,
    };
  }

  const nextRoundIdx = ri + 1;
  const nextRoundName = cup.roundNames[nextRoundIdx];
  const nextIsFinal = isRoundFinal(cup, nextRoundIdx);
  let newTies: CupTie[] = [];

  const resolvedFinalVenue =
    cup.finalVenue && !isPlaceholderNeutralVenue(cup.finalVenue.name)
      ? cup.finalVenue
      : getEuroFinalVenue(cup.id, cup.season);

  if (cup.twoLeggedKnockouts) {
    if (nextIsFinal) {
      // Single-leg Final at a named neutral-ground iconic venue
      newTies = [makeFinalTie(winners[0], winners[1], nextRoundName, nextRoundIdx, `${cup.id}-s${cup.season}`, resolvedFinalVenue)];
    } else if (cup.format === 'ucl-league-phase' && ri === 0 && cup.leaguePhase) {
      // Play-off winners join Top 4 direct qualifiers in Quarter-Finals (Top 4 host Leg 2!)
      const directSeeds = cup.leaguePhase.standings.slice(0, cup.leaguePhase.directQualCount).map((s) => s.clubId);
      const matchups: Array<[string, string]> = [];
      const count = Math.min(directSeeds.length, winners.length);
      for (let i = 0; i < count; i++) {
        // Play-off winner hosts Leg 1, Direct Top-4 seed hosts Leg 2
        matchups.push([winners[count - 1 - i], directSeeds[i]]);
      }
      newTies = makeTwoLegPairings(matchups, nextRoundName, nextRoundIdx, `${cup.id}-s${cup.season}`);
    } else {
      const matchups: Array<[string, string]> = [];
      for (let i = 0; i + 1 < winners.length; i += 2) {
        matchups.push([winners[i], winners[i + 1]]);
      }
      newTies = makeTwoLegPairings(matchups, nextRoundName, nextRoundIdx, `${cup.id}-s${cup.season}`);
    }
  } else {
    newTies = makePairings(winners, nextRoundName, nextRoundIdx, `${cup.id}-s${cup.season}`);
  }

  const nextVenueLabel = resolvedFinalVenue ? `${resolvedFinalVenue.name}, ${resolvedFinalVenue.city}` : undefined;
  return {
    cup: {
      ...cup,
      finalVenue: resolvedFinalVenue ?? cup.finalVenue,
      currentRoundIndex: nextRoundIdx,
      ties: [...nextTies, ...newTies],
      drawPending: !nextIsFinal,
      drawLabel: nextIsFinal
        ? nextVenueLabel
          ? `${nextRoundName} at ${nextVenueLabel}`
          : `${nextRoundName} Ready`
        : `${nextRoundName} Draw Ready${cup.twoLeggedKnockouts ? ' (Two-Legged)' : ''}`,
      userEliminated: cup.userEliminated || userLostNow,
    },
    userPrizeM,
    newsItems,
    trophiesWon,
  };
}

/** Records a user-played Cup or European match result and advances League Phase or Knockout ties cleanly. */
export function recordUserCupResult(
  cups: CupCompetition[],
  clubs: Club[],
  params: {
    cupId: string;
    tieId: string;
    homeGoals: number;
    awayGoals: number;
    penaltiesWinnerId?: string;
    userClubId: string;
  },
): {
  cups: CupCompetition[];
  userPrizeM: number;
  newsItems: Array<{ title: string; body: string; impact?: string }>;
  trophiesWon: Array<{ competition: string; clubName: string }>;
  userWon: boolean;
  isFinal: boolean;
  isLeg1?: boolean;
  isLeaguePhase?: boolean;
  aggHome?: number;
  aggAway?: number;
  userClubAdvanced?: boolean;
} {
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  let userPrizeM = 0;
  const newsItems: Array<{ title: string; body: string; impact?: string }> = [];
  const trophiesWon: Array<{ competition: string; clubName: string }> = [];
  let userWon = false;
  let isFinal = false;
  let isLeg1 = false;
  let isLeaguePhase = false;
  let aggHome: number | undefined;
  let aggAway: number | undefined;
  let userClubAdvanced: boolean | undefined;

  const updatedCups = cups.map((cup) => {
    if (cup.id !== params.cupId) return cup;
    const targetTie = cup.ties.find((t) => t.id === params.tieId);
    if (!targetTie) return cup;

    const home = clubMap.get(targetTie.homeClubId);
    const away = clubMap.get(targetTie.awayClubId);
    const opp = targetTie.homeClubId === params.userClubId ? away : home;
    const userHome = targetTie.homeClubId === params.userClubId;
    const outcome = resolveMatchWinner(
      targetTie,
      cup.ties,
      params.homeGoals,
      params.awayGoals,
      params.penaltiesWinnerId,
      clubMap,
    );

    isLeaguePhase = Boolean(targetTie.isLeaguePhase);
    isLeg1 = targetTie.leg === 1;
    isFinal = !isLeaguePhase && isRoundFinal(cup, targetTie.roundIndex);
    aggHome = outcome.aggregateHome;
    aggAway = outcome.aggregateAway;

    let nextTies = cup.ties.map((tie) =>
      tie.id === params.tieId
        ? {
            ...tie,
            played: true,
            homeGoals: params.homeGoals,
            awayGoals: params.awayGoals,
            penaltiesWinnerId: outcome.penaltiesWinnerId,
            winnerId: outcome.winnerId,
            priorAggHome: outcome.priorAggHome ?? tie.priorAggHome,
            priorAggAway: outcome.priorAggAway ?? tie.priorAggAway,
            aggregateHome: outcome.aggregateHome,
            aggregateAway: outcome.aggregateAway,
          }
        : tie,
    );

    if (targetTie.leg === 1) {
      nextTies = syncLeg1ScoreOntoLeg2(nextTies, targetTie, params.homeGoals, params.awayGoals);
    }

    const scoreLine = `${home?.name ?? 'Home'} ${params.homeGoals}–${params.awayGoals} ${away?.name ?? 'Away'}${outcome.penaltiesWinnerId ? ' (pens)' : ''}`;
    if (isLeaguePhase) {
      const ug = userHome ? params.homeGoals : params.awayGoals;
      const og = userHome ? params.awayGoals : params.homeGoals;
      userWon = ug > og;
      const pts = ug > og ? 3 : ug === og ? 1 : 0;
      const bonus = pts === 3 ? 1.8 : pts === 1 ? 0.6 : 0;
      userPrizeM += bonus;
      newsItems.push({
        title: `${cup.shortName} MD${targetTie.matchday}: ${ug > og ? 'Victory' : ug === og ? 'Draw' : 'Defeat'} vs ${opp?.name ?? 'rivals'}`,
        body: `League Phase result: ${scoreLine} (${pts === 3 ? '+3 pts' : pts === 1 ? '+1 pt' : '0 pts'}).`,
        impact: bonus > 0 ? `+€${bonus.toFixed(1)}M match bonus` : undefined,
      });
      const fin = finalizeLeaguePhaseIfComplete(cup, nextTies, clubMap, params.userClubId);
      userPrizeM += fin.userPrizeM;
      newsItems.push(...fin.newsItems);
      return fin.cup;
    }

    if (isLeg1) {
      const ug = userHome ? params.homeGoals : params.awayGoals;
      const og = userHome ? params.awayGoals : params.homeGoals;
      userWon = ug > og;
      newsItems.push({
        title: `${cup.shortName} ${targetTie.roundName} Leg 1: ${scoreLine}`,
        body: `All to play for in the second leg${opp ? ` against ${opp.name}` : ''}! Away-goals rule is not in effect.`,
      });
      return { ...cup, ties: nextTies };
    }

    userWon = outcome.winnerId === params.userClubId;
    userClubAdvanced = userWon;
    const aggNote =
      targetTie.leg === 2 && aggHome !== undefined && aggAway !== undefined
        ? ` (${aggHome}–${aggAway} agg)`
        : '';
    if (userWon) {
      const roundBonus = Number(((cup.prizeMoney * (targetTie.roundIndex + 1)) / 18).toFixed(1));
      userPrizeM += roundBonus;
      newsItems.push({
        title: `${cup.shortName}: ${clubMap.get(params.userClubId)?.name} advance!`,
        body: `Progressed through the ${targetTie.roundName} (${scoreLine}${aggNote}) against ${opp?.name ?? 'rivals'}.`,
        impact: `+€${roundBonus}M prize money`,
      });
    } else {
      newsItems.push({
        title: `${cup.shortName}: Eliminated in ${targetTie.roundName}`,
        body: `Fell short in ${scoreLine}${aggNote} against ${opp?.name ?? 'rivals'}.`,
      });
    }

    const fin = finalizeCupRoundIfComplete(cup, nextTies, cup.currentRoundIndex, clubMap, params.userClubId);
    userPrizeM += fin.userPrizeM;
    newsItems.push(...fin.newsItems);
    trophiesWon.push(...fin.trophiesWon);
    return fin.cup;
  });

  return { cups: updatedCups, userPrizeM, newsItems, trophiesWon, userWon, isFinal, isLeg1, isLeaguePhase, aggHome, aggAway, userClubAdvanced };
}

function samplePoisson(lam: number): number {
  const L = Math.exp(-lam);
  let k = 0, p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L && k < 8);
  return Math.max(0, k - 1);
}

/** Resolves any Cup / European League Phase matchday or Knockout leg scheduled for the given week.
 * When skipUserTie is true, AI ties resolve normally while the user's tie waits to be played on Matchday!
 */
export function resolveCupRoundsForWeek(
  cups: CupCompetition[],
  clubs: Club[],
  week: number,
  userClubId: string,
  skipUserTie = true,
): {
  cups: CupCompetition[];
  userPrizeM: number;
  newsItems: Array<{ title: string; body: string; impact?: string }>;
  trophiesWon: Array<{ competition: string; clubName: string }>;
} {
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  let userPrizeM = 0;
  const newsItems: Array<{ title: string; body: string; impact?: string }> = [];
  const trophiesWon: Array<{ competition: string; clubName: string }> = [];

  const updatedCups = cups.map((cup) => {
    if (cup.championClubId) return cup;

    // 1. League Phase Resolution
    if (cup.phase === 'league' && cup.leaguePhase && !cup.leaguePhase.completed) {
      const md = cup.leaguePhase.currentMatchday;
      const scheduledWeek = cup.leaguePhase.matchdayWeeks[md - 1];
      if (scheduledWeek === undefined || week < scheduledWeek) return cup;

      const mdTies = cup.ties.filter((t) => t.isLeaguePhase && t.matchday === md && !t.played);
      if (mdTies.length === 0) return cup;

      const nextTies = cup.ties.map((tie) => {
        if (!tie.isLeaguePhase || tie.matchday !== md || tie.played) return tie;
        const isUserTie = tie.homeClubId === userClubId || tie.awayClubId === userClubId;
        if (skipUserTie && isUserTie) return tie;

        const home = clubMap.get(tie.homeClubId);
        const away = clubMap.get(tie.awayClubId);
        const hStr = (home?.strength ?? 70) + 3.2;
        const aStr = away?.strength ?? 70;
        const hg = samplePoisson(Math.max(0.4, 1.35 + (hStr - aStr) * 0.045));
        const ag = samplePoisson(Math.max(0.35, 1.2 + (aStr - hStr) * 0.045));

        if (isUserTie) {
          const userHome = tie.homeClubId === userClubId;
          const ug = userHome ? hg : ag;
          const og = userHome ? ag : hg;
          const pts = ug > og ? 3 : ug === og ? 1 : 0;
          const bonus = pts === 3 ? 1.8 : pts === 1 ? 0.6 : 0;
          userPrizeM += bonus;
          newsItems.push({
            title: `${cup.shortName} MD${md}: ${home?.name ?? 'Home'} ${hg}–${ag} ${away?.name ?? 'Away'}`,
            body: `League Phase matchday ${md} concluded (${pts === 3 ? 'Win +3 pts' : pts === 1 ? 'Draw +1 pt' : 'Loss'}).`,
            impact: bonus > 0 ? `+€${bonus.toFixed(1)}M match bonus` : undefined,
          });
        }
        return { ...tie, played: true, homeGoals: hg, awayGoals: ag };
      });

      const fin = finalizeLeaguePhaseIfComplete(cup, nextTies, clubMap, userClubId);
      userPrizeM += fin.userPrizeM;
      newsItems.push(...fin.newsItems);
      return fin.cup;
    }

    // 2. Knockout Round Resolution (handles both single-leg and two-legged Leg 1 / Leg 2!)
    const ri = cup.currentRoundIndex;
    const roundTies = cup.ties.filter((t) => !t.isLeaguePhase && t.roundIndex === ri && !t.played);
    if (roundTies.length === 0) return cup;

    let workingTies = [...cup.ties];
    let anyChanged = false;

    const processTie = (tieId: string) => {
      const tie = workingTies.find((t) => t.id === tieId);
      if (!tie || tie.played) return;
      const schedWeek = getCupTieScheduleWeek(cup, tie);
      if (week < schedWeek) return;
      // Ensure Leg 1 finishes before Leg 2
      if (tie.leg === 2 && tie.pairId) {
        const leg1 = workingTies.find((t) => t.pairId === tie.pairId && t.leg === 1);
        if (leg1 && !leg1.played) return;
      }
      const isUserTie = tie.homeClubId === userClubId || tie.awayClubId === userClubId;
      if (skipUserTie && isUserTie) return;

      const home = clubMap.get(tie.homeClubId);
      const away = clubMap.get(tie.awayClubId);
      const homeBoost = tie.isNeutralVenue ? 0 : 3.2;
      const hStr = (home?.strength ?? 70) + homeBoost;
      const aStr = away?.strength ?? 70;
      const hg = samplePoisson(Math.max(0.4, 1.35 + (hStr - aStr) * 0.045));
      const ag = samplePoisson(Math.max(0.35, 1.2 + (aStr - hStr) * 0.045));
      const outcome = resolveMatchWinner(tie, workingTies, hg, ag, undefined, clubMap);

      workingTies = workingTies.map((t) =>
        t.id === tie.id
          ? {
              ...t,
              played: true,
              homeGoals: hg,
              awayGoals: ag,
              penaltiesWinnerId: outcome.penaltiesWinnerId,
              winnerId: outcome.winnerId,
              priorAggHome: outcome.priorAggHome ?? t.priorAggHome,
              priorAggAway: outcome.priorAggAway ?? t.priorAggAway,
              aggregateHome: outcome.aggregateHome,
              aggregateAway: outcome.aggregateAway,
            }
          : t,
      );
      if (tie.leg === 1) {
        workingTies = syncLeg1ScoreOntoLeg2(workingTies, tie, hg, ag);
      }
      anyChanged = true;

      if (isUserTie) {
        const opp = tie.homeClubId === userClubId ? away : home;
        const scoreLine = `${home?.name ?? 'Home'} ${hg}–${ag} ${away?.name ?? 'Away'}${outcome.penaltiesWinnerId ? ' (pens)' : ''}`;
        if (tie.leg === 1) {
          newsItems.push({
            title: `${cup.shortName} ${tie.roundName} Leg 1: ${scoreLine}`,
            body: `Leg 1 complete against ${opp?.name ?? 'rivals'}. Decider comes in the second leg.`,
          });
        } else {
          const userWon = outcome.winnerId === userClubId;
          const aggNote =
            tie.leg === 2 && outcome.aggregateHome !== undefined && outcome.aggregateAway !== undefined
              ? ` (${outcome.aggregateHome}–${outcome.aggregateAway} agg)`
              : '';
          if (userWon) {
            const roundBonus = Number(((cup.prizeMoney * (ri + 1)) / 18).toFixed(1));
            userPrizeM += roundBonus;
            newsItems.push({
              title: `${cup.shortName}: ${clubMap.get(userClubId)?.name} advance!`,
              body: `Won the ${tie.roundName} tie (${scoreLine}${aggNote}) against ${opp?.name ?? 'rivals'}.`,
              impact: `+€${roundBonus}M prize money`,
            });
          } else {
            newsItems.push({
              title: `${cup.shortName}: Eliminated in ${tie.roundName}`,
              body: `Fell short in ${scoreLine}${aggNote} against ${opp?.name ?? 'rivals'}. Focus returns to the league campaign.`,
            });
          }
        }
      }
    };

    // Process Leg 1 / single ties first, then Leg 2 ties
    for (const t of roundTies.filter((x) => x.leg !== 2)) processTie(t.id);
    for (const t of roundTies.filter((x) => x.leg === 2)) processTie(t.id);

    if (!anyChanged) return cup;

    const fin = finalizeCupRoundIfComplete(cup, workingTies, ri, clubMap, userClubId);
    userPrizeM += fin.userPrizeM;
    newsItems.push(...fin.newsItems);
    trophiesWon.push(...fin.trophiesWon);
    return fin.cup;
  });

  return { cups: updatedCups, userPrizeM, newsItems, trophiesWon };
}

export interface TransferWindowSchedule {
  totalWeeks: number;
  sumStart: number;
  sumEnd: number;
  bosmanOpenWeek: number;
  winStart: number;
  winEnd: number;
}

/** Single source of truth for proportional Summer, Bosman, and Winter window weeks. */
export function getTransferWindowSchedule(totalWeeks: number): TransferWindowSchedule {
  const safeTotal = Math.max(22, totalWeeks || 38);
  const sumEnd = Math.round(safeTotal * 0.34);
  const bosmanOpenWeek = Math.max(10, Math.floor(safeTotal * 0.5));
  const winStart = Math.round(safeTotal * 0.56);
  const winEnd = Math.round(safeTotal * 0.72);
  return { totalWeeks: safeTotal, sumStart: 1, sumEnd, bosmanOpenWeek, winStart, winEnd };
}

/** Builds the WindowAlert and matching Inbox/News item when Summer or Winter window opens. */
export function buildWindowOpenAlert(
  windowType: 'summer' | 'winter',
  season: number,
  totalWeeks: number,
): { alert: WindowAlert; news: NewsItem } {
  const sched = getTransferWindowSchedule(totalWeeks);
  const isSummer = windowType === 'summer';
  const week = isSummer ? sched.sumStart : sched.winStart;
  const endWeek = isSummer ? sched.sumEnd : sched.winEnd;
  const weeksRemaining = Math.max(1, endWeek - week + 1);
  const key = `S${season}-${windowType}-open`;
  const title = isSummer ? 'Summer Transfer Window is OPEN' : 'Winter Transfer Window is OPEN';
  const body = isSummer
    ? `The transfer market is open for ${weeksRemaining} weeks (through Week ${endWeek}). Strengthen your squad, finalize loans, and monitor scouting reports.`
    : `The mid-season transfer market is open for ${weeksRemaining} weeks (through Week ${endWeek}). Complete permanent deals and loans before it shuts.`;
  return {
    alert: {
      key,
      kind: isSummer ? 'summer-open' : 'winter-open',
      season,
      week,
      title,
      body,
      ctaLabel: 'Open Transfer Market',
      ctaTarget: 'market',
      weeksRemaining,
    },
    news: {
      id: `news-win-${key}`,
      week,
      season,
      category: 'Transfer',
      title,
      body,
      read: false,
      impact: `${weeksRemaining}w Left`,
    },
  };
}
