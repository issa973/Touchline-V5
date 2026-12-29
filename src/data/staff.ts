import type { CoachStaff, Scout, ScoutRegion, StaffDepartment, StaffRole } from '../types/game';

const FIRST_NAMES = [
  'Carlos', 'Martin', 'Lukas', 'Jean', 'Marco', 'Henrik', 'David', 'Kofi',
  'Sami', 'Tomas', 'Diego', 'Youssef', 'Nuno', 'Andrei', 'Gareth', 'Patrick',
  'Rami', 'Sven', 'Alberto', 'Daniel', 'Amadou', 'Viktor', 'Jonas', 'Emilio',
  'Kwame', 'Mateo', 'Liam', 'Hector', 'Tariq', 'Stefan', 'Bruno', 'Ibrahim',
];
const LAST_NAMES = [
  'Ribeiro', 'Bauer', 'Callaghan', 'Moretti', 'Lindqvist', 'Mensah', 'Navarro',
  'Petrov', 'Boyle', 'Koulibaly', 'Vermeer', 'Alvarez', 'Hald', 'Conti', 'Okafor',
  'Serrano', 'Fletcher', 'Novak', 'Keller', 'Toure', 'Mendes', 'Salazar', 'Dubois',
  'Diallo', 'Bianchi', 'Kowalski', 'Silva', 'Haddad', 'Larsen', 'Osei', 'Costa',
];
const NATIONALITIES = [
  'England', 'Spain', 'Germany', 'Italy', 'France', 'Portugal', 'Netherlands',
  'Brazil', 'Argentina', 'Ghana', 'Nigeria', 'Morocco', 'Senegal', 'Croatia', 'Denmark', 'Sweden',
];

export const ALL_STAFF_ROLES: StaffRole[] = [
  'Assistant Manager',
  'Tactical Coach',
  'Set-Piece Coach',
  'GK Coach',
  'Fitness Coach',
  'Head Physio',
  'Sports Scientist',
  'Head of Youth Dev',
  'U21 Coach',
  'Chief Scout',
  'Performance Analyst',
];

export const STAFF_ROLE_META: Record<
  StaffRole,
  { department: StaffDepartment; impact: string; shortLabel: string }
> = {
  'Assistant Manager': {
    department: 'Coaching',
    shortLabel: 'AM',
    impact: 'Press handling, pep talks, match prep & tactical familiarity',
  },
  'Tactical Coach': {
    department: 'Coaching',
    shortLabel: 'TAC',
    impact: 'Faster tactical familiarity, passing & pressing drills',
  },
  'Set-Piece Coach': {
    department: 'Coaching',
    shortLabel: 'SPC',
    impact: 'Boosts corner & free-kick scoring threat and box marking',
  },
  'GK Coach': {
    department: 'Coaching',
    shortLabel: 'GK',
    impact: 'Accelerates goalkeeper reflexes, sweeping & distribution XP',
  },
  'Fitness Coach': {
    department: 'Medical & Performance',
    shortLabel: 'FIT',
    impact: 'Improves stamina recovery & slows late-match fatigue drain',
  },
  'Head Physio': {
    department: 'Medical & Performance',
    shortLabel: 'PHY',
    impact: 'Shortens injury recovery time & prevents recurring knocks',
  },
  'Sports Scientist': {
    department: 'Medical & Performance',
    shortLabel: 'SCI',
    impact: 'Lowers weekly training injury risk & optimizes workload',
  },
  'Head of Youth Dev': {
    department: 'Youth',
    shortLabel: 'HYD',
    impact: 'Raises seasonal youth intake quality & wonderkid chance',
  },
  'U21 Coach': {
    department: 'Youth',
    shortLabel: 'U21',
    impact: 'Speeds academy XP growth & breakout prospect momentum',
  },
  'Chief Scout': {
    department: 'Recruitment & Analysis',
    shortLabel: 'CS',
    impact: 'Speeds auto-scouting reports & widens intel accuracy',
  },
  'Performance Analyst': {
    department: 'Recruitment & Analysis',
    shortLabel: 'PA',
    impact: 'Cuts tactical errors & improves matchday scouting insights',
  },
};

export const SPECIALTIES_BY_ROLE: Record<StaffRole, string[]> = {
  'Assistant Manager': ['Match Preparation & Youth Pathways', 'In-Game Adjustments & Man Management', 'Press Handling & Morale Control', 'Tactical Mirroring & Pep Talks'],
  'Tactical Coach': ['Positional Play & High Pressing', 'Low Block & Defensive Transitions', 'Half-Space Overloads & Build-Up', 'Rest Defence & Pressing Traps'],
  'Set-Piece Coach': ['Near-Post Corner Routines', 'Far-Post Aerial Overloads', 'Zonal Set-Piece Marking', 'Direct Free-Kick Precision'],
  'GK Coach': ['Sweeper Distribution & Reflexes', 'Shot-Stopping & Box Command', '1v1 Timing & Penalty Prep', 'Aerial Claims & Ball Playing'],
  'Fitness Coach': ['Aerobic Conditioning & Recovery', 'Explosive Speed & Sprint Load', 'Endurance Engines & Double Weeks', 'Pre-Season Stamina Building'],
  'Head Physio': ['Soft-Tissue Rehabilitation', 'Joint Stability & Rapid Return', 'Matchday Recovery Therapy', 'Load-Based Injury Prevention'],
  'Sports Scientist': ['GPS Load Monitoring', 'Sleep & Recovery Analytics', 'Fatigue Threshold Modeling', 'Peak-Sharpness Periodization'],
  'Head of Youth Dev': ['Wonderkid Identification', 'Academy Technical Pathway', 'High-Potential Recruitment', 'Youth-to-First-Team Transition'],
  'U21 Coach': ['Individual Technical Growth', 'Position Retraining Drills', 'Tactical Education for Teens', 'Mental Resilience & Habits'],
  'Chief Scout': ['Global Network Coordination', 'Data-Driven Shortlists', 'Bargain & Free-Agent Gems', 'Hidden Potential Discovery'],
  'Performance Analyst': ['Opposition Pressing Reports', 'xG & Shot-Quality Audits', 'Build-Up Error Diagnostics', 'Set-Piece Video Briefings'],
};

function randPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getStaffDepartment(role: StaffRole): StaffDepartment {
  return STAFF_ROLE_META[role]?.department ?? 'Coaching';
}

export function computeStaffWeeklyWage(role: StaffRole, rating: number): number {
  const clamped = Math.max(40, Math.min(99, rating));
  // Role multiplier reflects real football backroom hierarchy (Assistant Mgr highest, U21/Analyst modest)
  const roleWeight: Record<StaffRole, number> = {
    'Assistant Manager': 1.25,
    'Head of Youth Dev': 1.1,
    'Chief Scout': 1.05,
    'Tactical Coach': 1.02,
    'Head Physio': 0.96,
    'Fitness Coach': 0.94,
    'Sports Scientist': 0.92,
    'Set-Piece Coach': 0.90,
    'GK Coach': 0.88,
    'Performance Analyst': 0.86,
    'U21 Coach': 0.82,
  };
  // Realistic football backroom scale: ~€2k–€5k/wk (50–65), €5k–€10k/wk (66–79), €10k–€16k/wk (80–87), €16k–€25k/wk (88–95)
  const base = 1.8 + Math.pow(Math.max(0, clamped - 44) / 51, 1.85) * 18.2;
  return Math.max(2, Math.min(25, Math.round(base * (roleWeight[role] ?? 1.0))));
}

export function computeScoutWeeklyWage(avgRating: number): number {
  const clamped = Math.max(40, Math.min(99, avgRating));
  // Realistic scouting network wages: ~€2k–€16k/wk across 50–95 JA/JP average
  const base = 1.6 + Math.pow(Math.max(0, clamped - 44) / 51, 1.8) * 14.4;
  return Math.max(2, Math.min(18, Math.round(base)));
}

function hasSpecialty(coach: CoachStaff | undefined, keywords: string[]): boolean {
  if (!coach?.specialty) return false;
  const spec = coach.specialty.toLowerCase();
  return keywords.some((k) => spec.includes(k));
}

function clampVal(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export interface ClubStaffEffects {
  // Assistant Manager
  assistantRating: number;
  pressEffectiveness: number; // ~0.65–1.02 (replaces flat 0.80)
  effectivePepTalkRating: number;
  trainingCohesionMult: number; // ~0.94–1.10

  // Tactical Coach
  tacticalRating: number;
  familiarityBonusPerWk: number; // ~-0.1–+1.1 /wk
  familiarityMult: number; // ~0.80–1.28

  // Set-Piece Coach
  setPieceRating: number;
  setPieceAttackBonus: number; // applied on set-piece chances (~0–0.042)
  setPieceDefenseReduction: number; // reduces opposing set-piece bonus (~0–0.038)

  // GK Coach
  gkRating: number;
  gkXpMult: number; // ~0.90–1.30 (for GKs)
  gkSaveEdge: number; // ~0–2.4 rating edge in shot-stopping
  gkPenaltyEdge: number; // ~0–0.065 penalty shootout save edge

  // Fitness Coach
  fitnessRating: number;
  physicalXpMult: number; // ~0.90–1.24 (for Physical focus / outfield stamina)
  fitnessRecoveryBonus: number; // 0–5 extra fitness recovered per rest week
  matchStaminaDrainMult: number; // ~0.84–1.08 (reduces match fatigue drain & late dip)

  // Head Physio
  physioRating: number;
  rehabExtraWeekChance: number; // 0–0.52 chance to shave an extra injury week
  physioMatchInjuryMult: number; // ~0.80–1.06

  // Sports Scientist
  scientistRating: number;
  trainingInjuryRiskMult: number; // ~0.68–1.08
  scientistMatchInjuryMult: number; // ~0.82–1.05

  // Combined Medical (no longer Math.max shadowing!)
  combinedMatchInjuryMult: number; // ~0.66–1.10

  // Head of Youth Dev
  hoydRating: number;
  youthIntakeOvrBonus: number; // 0–4
  youthIntakePotBonus: number; // 0–10
  wonderkidOddsBonus: number; // 0–0.145

  // U21 Coach
  u21Rating: number;
  youthXpMult: number; // ~0.88–1.28
  youthBreakoutMult: number; // ~0.90–1.36

  // Chief Scout
  chiefScoutRating: number;
  scoutSpeedMult: number; // ~0.88–1.33
  scoutIntelBonus: number; // 0–8 extra progress headroom / accuracy

  // Performance Analyst
  analystRating: number;
  buildupErrorReduction: number; // ~0.54–1.00 (lower = fewer buildup errors)
  oppPrepDefenseEdge: number; // ~0–0.020 subtle defensive stability

  // Department averages (for UI & coaching XP core)
  coachingCoreAvg: number;
  youthStaffAvg: number;
}

/** Single source of truth for all 11 club staff roles and their specialties. */
export function computeClubStaffEffects(coaches: CoachStaff[] = []): ClubStaffEffects {
  const byRole = new Map<StaffRole, CoachStaff>();
  for (const c of coaches) byRole.set(c.role, c);

  const rOf = (role: StaffRole, fallback = 62) => byRole.get(role)?.rating ?? fallback;
  const cOf = (role: StaffRole) => byRole.get(role);

  // 1. Assistant Manager
  const assistant = cOf('Assistant Manager');
  const assistantRating = rOf('Assistant Manager');
  const asstNorm = clampVal((assistantRating - 60) / 35, -0.45, 1.0);
  const pressSpec = hasSpecialty(assistant, ['press', 'morale']) ? 0.04 : 0;
  const talkSpec = hasSpecialty(assistant, ['pep', 'man management', 'mirroring']) ? 3 : 0;
  const prepSpec = hasSpecialty(assistant, ['match preparation', 'youth']) ? 0.03 : 0;
  const pressEffectiveness = Number(clampVal(0.72 + asstNorm * 0.26 + pressSpec, 0.65, 1.0).toFixed(2));
  const effectivePepTalkRating = clampVal(assistantRating + talkSpec, 40, 99);
  const trainingCohesionMult = Number(clampVal(0.95 + asstNorm * 0.12 + prepSpec, 0.90, 1.12).toFixed(2));

  // 2. Tactical Coach
  const tactical = cOf('Tactical Coach');
  const tacticalRating = rOf('Tactical Coach');
  const tacNorm = clampVal((tacticalRating - 60) / 35, -0.45, 1.0);
  const tacSpec = hasSpecialty(tactical, ['positional', 'half-space', 'pressing']) ? 0.16 : 0;
  const familiarityBonusPerWk = Number(clampVal(tacNorm * 0.85 + tacSpec, -0.15, 1.05).toFixed(2));
  const familiarityMult = Number(clampVal(0.84 + tacNorm * 0.36 + (tacSpec > 0 ? 0.05 : 0), 0.78, 1.28).toFixed(2));

  // 3. Set-Piece Coach
  const setPiece = cOf('Set-Piece Coach');
  const setPieceRating = rOf('Set-Piece Coach');
  const spAtkSpec = hasSpecialty(setPiece, ['corner', 'aerial', 'free-kick']) ? 0.004 : 0;
  const spDefSpec = hasSpecialty(setPiece, ['zonal', 'marking']) ? 0.005 : 0;
  const setPieceAttackBonus = Number(clampVal(Math.max(0, setPieceRating - 58) * 0.0010 + spAtkSpec, 0, 0.042).toFixed(4));
  const setPieceDefenseReduction = Number(clampVal(Math.max(0, setPieceRating - 58) * 0.0009 + spDefSpec, 0, 0.038).toFixed(4));

  // 4. GK Coach
  const gkCoach = cOf('GK Coach');
  const gkRating = rOf('GK Coach');
  const gkXpSpec = hasSpecialty(gkCoach, ['distribution', 'sweeper', 'ball playing']) ? 0.04 : 0;
  const gkSaveSpec = hasSpecialty(gkCoach, ['shot-stopping', 'box command', 'aerial']) ? 0.35 : 0;
  const gkPenSpec = hasSpecialty(gkCoach, ['penalty', '1v1']) ? 0.015 : 0;
  const gkXpMult = Number(clampVal(0.90 + (gkRating - 55) * 0.0085 + gkXpSpec, 0.88, 1.30).toFixed(2));
  const gkSaveEdge = Number(clampVal(Math.max(0, gkRating - 58) * 0.055 + gkSaveSpec, 0, 2.4).toFixed(2));
  const gkPenaltyEdge = Number(clampVal(Math.max(0, gkRating - 58) * 0.0013 + gkPenSpec, 0, 0.065).toFixed(3));

  // 5. Fitness Coach
  const fitness = cOf('Fitness Coach');
  const fitnessRating = rOf('Fitness Coach');
  const fitRecSpec = hasSpecialty(fitness, ['recovery', 'aerobic']) ? 1 : 0;
  const fitDrainSpec = hasSpecialty(fitness, ['endurance', 'stamina', 'sprint']) ? -0.03 : 0;
  const physicalXpMult = Number(clampVal(0.90 + (fitnessRating - 55) * 0.007 + (hasSpecialty(fitness, ['speed', 'sprint']) ? 0.04 : 0), 0.88, 1.24).toFixed(2));
  const fitnessRecoveryBonus = Math.round(clampVal((fitnessRating - 55) / 8 + fitRecSpec, 0, 5));
  const matchStaminaDrainMult = Number(clampVal(1.06 - (fitnessRating - 55) * 0.0046 + fitDrainSpec, 0.84, 1.08).toFixed(2));

  // 6. Head Physio
  const physio = cOf('Head Physio');
  const physioRating = rOf('Head Physio');
  const physioSpec = hasSpecialty(physio, ['rapid return', 'soft-tissue', 'recovery']) ? 0.07 : 0;
  const rehabExtraWeekChance = Number(clampVal(Math.max(0, physioRating - 58) * 0.012 + physioSpec, 0, 0.52).toFixed(3));
  const physioMatchInjuryMult = Number(clampVal(1.05 - (physioRating - 55) * 0.0052 - (hasSpecialty(physio, ['prevention', 'joint']) ? 0.03 : 0), 0.80, 1.06).toFixed(2));

  // 7. Sports Scientist
  const scientist = cOf('Sports Scientist');
  const scientistRating = rOf('Sports Scientist');
  const sciTrSpec = hasSpecialty(scientist, ['gps', 'fatigue', 'load']) ? -0.05 : 0;
  const sciRecSpec = hasSpecialty(scientist, ['sleep', 'periodization']) ? -0.03 : 0;
  const trainingInjuryRiskMult = Number(clampVal(1.08 - (scientistRating - 55) * 0.0076 + sciTrSpec, 0.68, 1.08).toFixed(2));
  const scientistMatchInjuryMult = Number(clampVal(1.04 - (scientistRating - 55) * 0.0045 + sciRecSpec, 0.82, 1.05).toFixed(2));

  const combinedMatchInjuryMult = Number(clampVal(physioMatchInjuryMult * scientistMatchInjuryMult, 0.66, 1.10).toFixed(2));

  // 8. Head of Youth Dev
  const hoyd = cOf('Head of Youth Dev');
  const hoydRating = rOf('Head of Youth Dev');
  const hoydWkSpec = hasSpecialty(hoyd, ['wonderkid', 'high-potential']) ? 0.025 : 0;
  const hoydPotSpec = hasSpecialty(hoyd, ['wonderkid', 'high-potential', 'pathway']) ? 2 : 0;
  const youthIntakeOvrBonus = Math.round(clampVal((hoydRating - 58) * 0.105, 0, 4));
  const youthIntakePotBonus = Math.round(clampVal((hoydRating - 55) * 0.20 + hoydPotSpec, 0, 10));
  const wonderkidOddsBonus = Number(clampVal(Math.max(0, hoydRating - 55) * 0.003 + hoydWkSpec, 0, 0.145).toFixed(3));

  // 9. U21 Coach
  const u21 = cOf('U21 Coach');
  const u21Rating = rOf('U21 Coach');
  const u21XpSpec = hasSpecialty(u21, ['technical', 'retraining']) ? 0.04 : 0;
  const u21BrkSpec = hasSpecialty(u21, ['resilience', 'tactical education']) ? 0.06 : 0;
  const youthXpMult = Number(clampVal(0.88 + (u21Rating - 55) * 0.0085 + u21XpSpec, 0.86, 1.28).toFixed(2));
  const youthBreakoutMult = Number(clampVal(0.90 + (u21Rating - 55) * 0.01 + u21BrkSpec, 0.88, 1.36).toFixed(2));

  // 10. Chief Scout
  const chiefScout = cOf('Chief Scout');
  const chiefScoutRating = rOf('Chief Scout');
  const csSpeedSpec = hasSpecialty(chiefScout, ['global network', 'shortlists']) ? 0.05 : 0;
  const csIntelSpec = hasSpecialty(chiefScout, ['hidden potential', 'bargain']) ? 2 : 0;
  const scoutSpeedMult = Number(clampVal(0.88 + (chiefScoutRating - 55) * 0.0095 + csSpeedSpec, 0.86, 1.33).toFixed(2));
  const scoutIntelBonus = Math.round(clampVal(Math.max(0, chiefScoutRating - 58) * 0.16 + csIntelSpec, 0, 8));

  // 11. Performance Analyst
  const analyst = cOf('Performance Analyst');
  const analystRating = rOf('Performance Analyst');
  const anErrSpec = hasSpecialty(analyst, ['error', 'pressing']) ? -0.04 : 0;
  const anDefSpec = hasSpecialty(analyst, ['xg', 'set-piece video']) ? 0.004 : 0;
  const buildupErrorReduction = Number(clampVal(1 - Math.max(0, analystRating - 55) * 0.009 + anErrSpec, 0.54, 1.0).toFixed(2));
  const oppPrepDefenseEdge = Number(clampVal(Math.max(0, analystRating - 58) * 0.00045 + anDefSpec, 0, 0.020).toFixed(4));

  const coachingCoreAvg = Math.round((assistantRating + tacticalRating + gkRating + fitnessRating) / 4);
  const youthStaffAvg = Math.round((hoydRating + u21Rating) / 2);

  return {
    assistantRating,
    pressEffectiveness,
    effectivePepTalkRating,
    trainingCohesionMult,
    tacticalRating,
    familiarityBonusPerWk,
    familiarityMult,
    setPieceRating,
    setPieceAttackBonus,
    setPieceDefenseReduction,
    gkRating,
    gkXpMult,
    gkSaveEdge,
    gkPenaltyEdge,
    fitnessRating,
    physicalXpMult,
    fitnessRecoveryBonus,
    matchStaminaDrainMult,
    physioRating,
    rehabExtraWeekChance,
    physioMatchInjuryMult,
    scientistRating,
    trainingInjuryRiskMult,
    scientistMatchInjuryMult,
    combinedMatchInjuryMult,
    hoydRating,
    youthIntakeOvrBonus,
    youthIntakePotBonus,
    wonderkidOddsBonus,
    u21Rating,
    youthXpMult,
    youthBreakoutMult,
    chiefScoutRating,
    scoutSpeedMult,
    scoutIntelBonus,
    analystRating,
    buildupErrorReduction,
    oppPrepDefenseEdge,
    coachingCoreAvg,
    youthStaffAvg,
  };
}

/** Concise live numeric bonus label displayed directly on each of the 11 Club Staff cards. */
export function getStaffRoleLiveBonusLabel(coach: CoachStaff): string {
  const fx = computeClubStaffEffects([coach]);
  const pct = (m: number) => `${m >= 1 ? '+' : ''}${Math.round((m - 1) * 100)}%`;
  switch (coach.role) {
    case 'Assistant Manager':
      return `${Math.round(fx.pressEffectiveness * 100)}% Press Eff · ${pct(fx.trainingCohesionMult)} Cohesion`;
    case 'Tactical Coach':
      return `${fx.familiarityBonusPerWk >= 0 ? '+' : ''}${fx.familiarityBonusPerWk.toFixed(1)}/wk Fam · ${pct(fx.familiarityMult)} Drill`;
    case 'Set-Piece Coach':
      return `+${(fx.setPieceAttackBonus * 100).toFixed(1)}% SP Atk · -${(fx.setPieceDefenseReduction * 100).toFixed(1)}% SP Def`;
    case 'GK Coach':
      return `${pct(fx.gkXpMult)} GK XP · +${(fx.gkPenaltyEdge * 100).toFixed(1)}% Pen Save`;
    case 'Fitness Coach':
      return `+${fx.fitnessRecoveryBonus} Rest Fit · ${pct(fx.matchStaminaDrainMult)} Drain`;
    case 'Head Physio':
      return `+${Math.round(fx.rehabExtraWeekChance * 100)}% Fast Rehab · ${pct(fx.physioMatchInjuryMult)} Match Inj`;
    case 'Sports Scientist':
      return `${pct(fx.trainingInjuryRiskMult)} Train Inj · ${pct(fx.scientistMatchInjuryMult)} Match Inj`;
    case 'Head of Youth Dev':
      return `+${fx.youthIntakeOvrBonus} OVR / +${fx.youthIntakePotBonus} POT · +${(fx.wonderkidOddsBonus * 100).toFixed(1)}% WK`;
    case 'U21 Coach':
      return `${pct(fx.youthXpMult)} Youth XP · ${pct(fx.youthBreakoutMult)} Breakout`;
    case 'Chief Scout':
      return `${pct(fx.scoutSpeedMult)} Report Speed · +${fx.scoutIntelBonus} Intel`;
    case 'Performance Analyst':
      return `${Math.round((fx.buildupErrorReduction - 1) * 100)}% Error Risk · +${(fx.oppPrepDefenseEdge * 100).toFixed(1)}% Prep`;
    default:
      return `${coach.rating} RTG`;
  }
}

export function buildFullClubStaff(clubReputation: number): CoachStaff[] {
  const base = Math.round(Math.max(46, Math.min(93, 34 + clubReputation * 0.6)));
  return ALL_STAFF_ROLES.map((role, idx) => {
    const variance = idx === 0 ? 1 : (idx % 3) - 1;
    const rating = Math.max(44, Math.min(94, base + variance));
    const wage = computeStaffWeeklyWage(role, rating);
    return {
      id: `staff-${role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: `${randPick(FIRST_NAMES)} ${randPick(LAST_NAMES)}`,
      role,
      department: getStaffDepartment(role),
      rating,
      specialty: randPick(SPECIALTIES_BY_ROLE[role]),
      nationality: randPick(NATIONALITIES),
      age: 34 + Math.floor(Math.random() * 24),
      wage,
      contractYears: 2 + (idx % 2),
      youthBoost:
        role === 'Head of Youth Dev'
          ? Math.max(2, Math.min(18, Math.round((rating - 48) * 0.36)))
          : role === 'U21 Coach'
            ? Math.max(2, Math.min(14, Math.round((rating - 50) * 0.3)))
            : 0,
    };
  });
}

/**
 * Ensures legacy saves receive all 11 department roles AND safely migrates inflated
 * legacy staff wages (previously €60k–€88k/wk) down to realistic football backroom levels.
 */
export function ensureCompleteClubStaff(existing: CoachStaff[], clubReputation: number): CoachStaff[] {
  const defaults = buildFullClubStaff(clubReputation);
  const byRole = new Map<StaffRole, CoachStaff>();
  for (const c of existing) {
    const realisticWage = computeStaffWeeklyWage(c.role, c.rating);
    const currentWage = c.wage ?? realisticWage;
    // Migrate inflated legacy wages (anything > 1.35x realistic or > 25k/wk) safely
    const migratedWage = currentWage > 25 || currentWage > realisticWage * 1.35 ? realisticWage : currentWage;
    byRole.set(c.role, {
      ...c,
      department: c.department ?? getStaffDepartment(c.role),
      wage: migratedWage,
      youthBoost:
        c.role === 'Head of Youth Dev'
          ? Math.max(2, Math.min(18, Math.round((c.rating - 48) * 0.36)))
          : c.role === 'U21 Coach'
            ? Math.max(2, Math.min(14, Math.round((c.rating - 50) * 0.3)))
            : 0,
    });
  }
  return ALL_STAFF_ROLES.map((role) => byRole.get(role) ?? defaults.find((d) => d.role === role)!);
}

/** Safely migrates inflated legacy scout wages (previously up to €60k/wk) on save load. */
export function migrateLegacyScoutWages(scouts: Scout[]): Scout[] {
  return scouts.map((sc) => {
    const avg = Math.round((sc.judgingAbility + sc.judgingPotential) / 2);
    const realistic = computeScoutWeeklyWage(avg);
    const curr = sc.wage ?? realistic;
    if (curr > 18 || curr > realistic * 1.35) {
      return { ...sc, wage: realistic };
    }
    return sc;
  });
}

export function generateStaffMarket(clubReputation: number, season = 1): CoachStaff[] {
  const market: CoachStaff[] = [];
  const baseCap = Math.min(95, Math.max(66, Math.round(clubReputation + 11)));
  const minFloor = Math.max(52, Math.round(clubReputation - 18));

  ALL_STAFF_ROLES.forEach((role, rIdx) => {
    for (let i = 0; i < 3; i++) {
      // Offer 1 budget/reachable, 1 mid-tier, 1 ambitious upgrade per department role
      const tierOffset = i === 0 ? -7 : i === 1 ? 2 : 10;
      const rating = Math.max(
        52,
        Math.min(95, Math.round(minFloor + (baseCap - minFloor) * 0.55 + tierOffset + (Math.random() * 6 - 3))),
      );
      const wage = computeStaffWeeklyWage(role, rating);
      const signingFee = Number(
        Math.max(
          0.08,
          (rating >= 86 ? 1.7 : rating >= 77 ? 0.72 : rating >= 68 ? 0.32 : 0.14) * (0.85 + Math.random() * 0.35),
        ).toFixed(2),
      );
      const name = `${randPick(FIRST_NAMES)} ${randPick(LAST_NAMES)}`;
      market.push({
        id: `staff-mkt-s${season}-${rIdx}-${i}-${Math.floor(Math.random() * 99999)}`,
        name,
        role,
        department: getStaffDepartment(role),
        rating,
        specialty: randPick(SPECIALTIES_BY_ROLE[role]),
        nationality: randPick(NATIONALITIES),
        age: 32 + Math.floor(Math.random() * 29),
        wage,
        signingFee,
        contractYears: 2 + (i % 3),
        youthBoost:
          role === 'Head of Youth Dev'
            ? Math.max(3, Math.min(18, Math.round((rating - 48) * 0.38)))
            : role === 'U21 Coach'
              ? Math.max(2, Math.min(15, Math.round((rating - 50) * 0.32)))
              : 0,
      });
    }
  });

  return market.sort((a, b) => b.rating - a.rating);
}

const SCOUT_REGIONS: ScoutRegion[] = ['UK & Ireland', 'Mainland Europe', 'South America & World', 'Africa'];

export function generateScoutMarket(clubReputation: number, season = 1): Scout[] {
  const list: Scout[] = [];
  const baseCap = Math.min(95, Math.max(66, Math.round(clubReputation + 10)));
  const minFloor = Math.max(52, Math.round(clubReputation - 18));

  SCOUT_REGIONS.forEach((region, rIdx) => {
    for (let i = 0; i < 2; i++) {
      const offset = i === 0 ? -4 : 8;
      const ja = Math.max(52, Math.min(95, Math.round(minFloor + (baseCap - minFloor) * 0.55 + offset + (Math.random() * 6 - 3))));
      const jp = Math.max(52, Math.min(96, Math.round(ja + (Math.random() * 8 - 2))));
      const avg = Math.round((ja + jp) / 2);
      const wage = computeScoutWeeklyWage(avg);
      const signingFee = Number(Math.max(0.08, (avg >= 85 ? 1.1 : avg >= 76 ? 0.52 : 0.2)).toFixed(2));
      list.push({
        id: `scout-mkt-s${season}-${rIdx}-${i}-${Math.floor(Math.random() * 99999)}`,
        name: `${randPick(FIRST_NAMES)} ${randPick(LAST_NAMES)}`,
        region,
        judgingAbility: ja,
        judgingPotential: jp,
        assignedPlayerIds: [],
        completedReports: 0,
        nationality: randPick(NATIONALITIES),
        age: 31 + Math.floor(Math.random() * 28),
        wage,
        signingFee,
        contractYears: 2 + (i % 3),
      });
    }
  });

  return list.sort((a, b) => (b.judgingAbility + b.judgingPotential) - (a.judgingAbility + a.judgingPotential));
}
