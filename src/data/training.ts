import type {
  CoachStaff,
  Player,
  TrainingDayPlan,
  TrainingFocus,
  TrainingIntensity,
  TrainingSessionId,
  TrainingState,
  TrainingTemplateId,
} from '../types/game';
import { buildFullClubStaff, computeClubStaffEffects } from './staff';

export interface TrainingSessionDef {
  id: TrainingSessionId;
  label: string;
  shortLabel: string;
  category: 'Tactical' | 'Technical' | 'Physical' | 'Recovery' | 'Mental';
  load: number; // 0-10 fatigue impact
  fitnessDelta: number;
  sharpnessDelta: number;
  familiarityDelta: number;
  cohesionDelta: number;
  moraleDelta: number;
  injuryRisk: number;
  attrs: Partial<Record<keyof Player['attributes'], number>>; // relative XP weight
  description: string;
  color: string; // Tailwind badge class
}

export const TRAINING_SESSIONS: Record<TrainingSessionId, TrainingSessionDef> = {
  rest: {
    id: 'rest',
    label: 'Rest Day',
    shortLabel: 'REST',
    category: 'Recovery',
    load: 0,
    fitnessDelta: 3.5,
    sharpnessDelta: -1.1,
    familiarityDelta: 0,
    cohesionDelta: 0,
    moraleDelta: 0.4,
    injuryRisk: 0,
    attrs: {},
    description: 'Full rest off the grass to replenish legs and cut injury risk.',
    color: 'border-zinc-700 bg-zinc-900 text-zinc-400',
  },
  recovery: {
    id: 'recovery',
    label: 'Active Recovery',
    shortLabel: 'RECV',
    category: 'Recovery',
    load: 1,
    fitnessDelta: 2.8,
    sharpnessDelta: 0.2,
    familiarityDelta: 0,
    cohesionDelta: 0.2,
    moraleDelta: 0.3,
    injuryRisk: 0.05,
    attrs: {},
    description: 'Pool work, light stretching, and massage after intense fixtures.',
    color: 'border-teal-500/40 bg-teal-950/50 text-teal-300',
  },
  'match-prep': {
    id: 'match-prep',
    label: 'Match Prep / Walk-Through',
    shortLabel: 'PREP',
    category: 'Tactical',
    load: 2,
    fitnessDelta: 0.4,
    sharpnessDelta: 2.1,
    familiarityDelta: 1.5,
    cohesionDelta: 0.5,
    moraleDelta: 0.2,
    injuryRisk: 0.1,
    attrs: { vision: 0.5, composure: 0.5 },
    description: 'Opponent video analysis & 11v0 positional walk-through.',
    color: 'border-sky-500/40 bg-sky-950/50 text-sky-300',
  },
  'tactical-brief': {
    id: 'tactical-brief',
    label: 'Tactical Shape Session',
    shortLabel: 'TACT',
    category: 'Tactical',
    load: 3,
    fitnessDelta: -0.4,
    sharpnessDelta: 1.2,
    familiarityDelta: 2.6,
    cohesionDelta: 0.8,
    moraleDelta: 0,
    injuryRisk: 0.25,
    attrs: { vision: 1.0, defending: 0.5, passing: 0.5 },
    description: 'Rehearsing pressing triggers, line height, and formation shifts.',
    color: 'border-sky-500/40 bg-sky-950/60 text-sky-200',
  },
  'gegenpress-drills': {
    id: 'gegenpress-drills',
    label: 'Counter-Press Drills',
    shortLabel: 'GPRE',
    category: 'Tactical',
    load: 7,
    fitnessDelta: -2.2,
    sharpnessDelta: 2.2,
    familiarityDelta: 2.2,
    cohesionDelta: 0.4,
    moraleDelta: -0.1,
    injuryRisk: 0.9,
    attrs: { physical: 1.2, pace: 0.8, defending: 0.8 },
    description: 'High-intensity 5-second swarm traps & sprint recoveries.',
    color: 'border-amber-500/45 bg-amber-950/50 text-amber-300',
  },
  'rondos-possession': {
    id: 'rondos-possession',
    label: 'Rondos & Possession',
    shortLabel: 'ROND',
    category: 'Technical',
    load: 4,
    fitnessDelta: -0.9,
    sharpnessDelta: 1.6,
    familiarityDelta: 1.8,
    cohesionDelta: 0.9,
    moraleDelta: 0.4,
    injuryRisk: 0.35,
    attrs: { passing: 1.4, composure: 1.2, vision: 0.9, dribbling: 0.6 },
    description: 'One-touch triangles under tight pressure to cut build-up errors.',
    color: 'border-emerald-500/45 bg-emerald-950/55 text-emerald-300',
  },
  'attacking-shape': {
    id: 'attacking-shape',
    label: 'Attacking Patterns',
    shortLabel: 'ATTK',
    category: 'Tactical',
    load: 5,
    fitnessDelta: -1.1,
    sharpnessDelta: 1.8,
    familiarityDelta: 1.7,
    cohesionDelta: 0.5,
    moraleDelta: 0.2,
    injuryRisk: 0.5,
    attrs: { dribbling: 1.0, passing: 0.8, vision: 0.8, shooting: 0.6 },
    description: 'Third-man runs, wing overlaps, and final-third box combinations.',
    color: 'border-emerald-500/40 bg-emerald-950/45 text-emerald-200',
  },
  'defensive-block': {
    id: 'defensive-block',
    label: 'Defensive Block & Pressing',
    shortLabel: 'DEFB',
    category: 'Tactical',
    load: 4,
    fitnessDelta: -1.0,
    sharpnessDelta: 1.3,
    familiarityDelta: 2.0,
    cohesionDelta: 0.7,
    moraleDelta: 0,
    injuryRisk: 0.45,
    attrs: { defending: 1.5, composure: 0.8, physical: 0.5 },
    description: 'Compact twin banks, marking switches, and aerial box clearances.',
    color: 'border-indigo-500/45 bg-indigo-950/55 text-indigo-300',
  },
  finishing: {
    id: 'finishing',
    label: 'Chance Conversion',
    shortLabel: 'FIN',
    category: 'Technical',
    load: 4,
    fitnessDelta: -0.7,
    sharpnessDelta: 1.9,
    familiarityDelta: 0.3,
    cohesionDelta: 0.1,
    moraleDelta: 0.3,
    injuryRisk: 0.35,
    attrs: { shooting: 1.8, composure: 1.0 },
    description: '1v1 composure, first-time volleys, and edge-of-box drives.',
    color: 'border-emerald-500/50 bg-emerald-950/60 text-emerald-300',
  },
  'set-pieces': {
    id: 'set-pieces',
    label: 'Set-Piece Routines',
    shortLabel: 'SETP',
    category: 'Tactical',
    load: 2,
    fitnessDelta: -0.2,
    sharpnessDelta: 1.0,
    familiarityDelta: 0.8,
    cohesionDelta: 0.4,
    moraleDelta: 0.1,
    injuryRisk: 0.15,
    attrs: { shooting: 0.5, defending: 0.6, vision: 0.4 },
    description: 'Near/far-post corners, free-kick walls, and defensive zoning.',
    color: 'border-sky-500/40 bg-sky-950/45 text-sky-300',
  },
  conditioning: {
    id: 'conditioning',
    label: 'Endurance & Sprints',
    shortLabel: 'COND',
    category: 'Physical',
    load: 8,
    fitnessDelta: -2.8,
    sharpnessDelta: 0.8,
    familiarityDelta: 0,
    cohesionDelta: 0.1,
    moraleDelta: -0.4,
    injuryRisk: 1.15,
    attrs: { physical: 1.8, pace: 1.4 },
    description: 'Heavy aerobic intervals and repeated sprint speed building.',
    color: 'border-rose-500/45 bg-rose-950/50 text-rose-300',
  },
  'team-bonding': {
    id: 'team-bonding',
    label: 'Team Bonding',
    shortLabel: 'BOND',
    category: 'Mental',
    load: 1,
    fitnessDelta: 1.0,
    sharpnessDelta: 0,
    familiarityDelta: 0.5,
    cohesionDelta: 2.8,
    moraleDelta: 1.6,
    injuryRisk: 0,
    attrs: { composure: 0.4 },
    description: 'Leadership groups and morale sessions uniting dressing room.',
    color: 'border-violet-500/45 bg-violet-950/50 text-violet-300',
  },
};

export const TRAINING_SESSION_LIST = Object.values(TRAINING_SESSIONS);

export const TRAINING_FOCUSES: Array<{
  id: TrainingFocus;
  label: string;
  attrs: Array<keyof Player['attributes']>;
  desc: string;
}> = [
  { id: 'Balanced', label: 'Balanced All-Round', attrs: ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'vision', 'composure'], desc: 'Steady overall progression.' },
  { id: 'Finishing', label: 'Finishing & Box Play', attrs: ['shooting', 'composure'], desc: 'Sharper 1v1s and shot placement.' },
  { id: 'Passing & Vision', label: 'Passing & Vision', attrs: ['passing', 'vision'], desc: 'Line-breaking balls & fewer errors.' },
  { id: 'Press Resistance', label: 'Press Resistance', attrs: ['dribbling', 'composure', 'passing'], desc: 'Stay calm when swarmed high.' },
  { id: 'Defending', label: 'Defensive Craft', attrs: ['defending', 'physical'], desc: 'Interceptions, tackling & blocks.' },
  { id: 'Pace & Power', label: 'Pace & Stamina', attrs: ['pace', 'physical'], desc: 'Sprint bursts & late-game engine.' },
  { id: 'Goalkeeping', label: 'Shot Stopping & Sweeping', attrs: ['defending', 'composure', 'passing'], desc: 'Reflexes, positioning & distribution.' },
  { id: 'Rest', label: 'Light / Rest', attrs: [], desc: 'Recovers extra fitness, pauses XP.' },
];

export const INTENSITY_MULTIPLIER: Record<TrainingIntensity, { xp: number; drain: number; injury: number; fam: number }> = {
  Light: { xp: 0.72, drain: 0.65, injury: 0.55, fam: 0.85 },
  Normal: { xp: 1.0, drain: 1.0, injury: 1.0, fam: 1.0 },
  Heavy: { xp: 1.32, drain: 1.35, injury: 1.55, fam: 1.18 },
  Double: { xp: 1.62, drain: 1.75, injury: 2.25, fam: 1.34 },
};

const DAYS: TrainingDayPlan['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function buildSchedule(
  matrix: Array<[TrainingSessionId, TrainingSessionId, TrainingSessionId]>,
): TrainingDayPlan[] {
  return DAYS.map((day, idx) => ({ day, sessions: matrix[idx] }));
}

export const TRAINING_TEMPLATES: Record<
  TrainingTemplateId,
  { name: string; summary: string; intensity: TrainingIntensity; schedule: TrainingDayPlan[] }
> = {
  balanced: {
    name: 'Balanced Week',
    summary: 'Mixes tactical shape, rondos, conditioning, and match recovery cleanly.',
    intensity: 'Normal',
    schedule: buildSchedule([
      ['recovery', 'rondos-possession', 'team-bonding'],
      ['conditioning', 'tactical-brief', 'attacking-shape'],
      ['rondos-possession', 'defensive-block', 'rest'],
      ['attacking-shape', 'finishing', 'set-pieces'],
      ['match-prep', 'set-pieces', 'recovery'],
      ['rest', 'rest', 'rest'],
      ['recovery', 'rest', 'rest'],
    ]),
  },
  gegenpress: {
    name: 'Gegenpress Blitz',
    summary: 'Maximizes pressing traps, fitness engine, and high-tempo shape familiarity.',
    intensity: 'Heavy',
    schedule: buildSchedule([
      ['recovery', 'gegenpress-drills', 'tactical-brief'],
      ['conditioning', 'gegenpress-drills', 'attacking-shape'],
      ['gegenpress-drills', 'rondos-possession', 'recovery'],
      ['tactical-brief', 'finishing', 'set-pieces'],
      ['match-prep', 'set-pieces', 'recovery'],
      ['rest', 'rest', 'rest'],
      ['recovery', 'rest', 'rest'],
    ]),
  },
  possession: {
    name: 'Tiki-Taka Lab',
    summary: 'Heavy rondos & positional shape drills to slash misplaced pass errors.',
    intensity: 'Normal',
    schedule: buildSchedule([
      ['recovery', 'rondos-possession', 'tactical-brief'],
      ['rondos-possession', 'attacking-shape', 'tactical-brief'],
      ['rondos-possession', 'finishing', 'team-bonding'],
      ['tactical-brief', 'rondos-possession', 'set-pieces'],
      ['match-prep', 'rondos-possession', 'recovery'],
      ['rest', 'rest', 'rest'],
      ['recovery', 'rest', 'rest'],
    ]),
  },
  defensive: {
    name: 'Defensive Fortress',
    summary: 'Solidify twin banks, set-piece marking, and disciplined positional play.',
    intensity: 'Normal',
    schedule: buildSchedule([
      ['recovery', 'defensive-block', 'tactical-brief'],
      ['conditioning', 'defensive-block', 'set-pieces'],
      ['tactical-brief', 'defensive-block', 'team-bonding'],
      ['defensive-block', 'set-pieces', 'attacking-shape'],
      ['match-prep', 'defensive-block', 'recovery'],
      ['rest', 'rest', 'rest'],
      ['recovery', 'rest', 'rest'],
    ]),
  },
  direct: {
    name: 'Direct & Physical',
    summary: 'Aerial threat, set-pieces, sprint power, and rapid vertical transitions.',
    intensity: 'Heavy',
    schedule: buildSchedule([
      ['recovery', 'conditioning', 'set-pieces'],
      ['conditioning', 'attacking-shape', 'finishing'],
      ['defensive-block', 'set-pieces', 'finishing'],
      ['tactical-brief', 'attacking-shape', 'team-bonding'],
      ['match-prep', 'set-pieces', 'recovery'],
      ['rest', 'rest', 'rest'],
      ['recovery', 'rest', 'rest'],
    ]),
  },
  recovery: {
    name: 'Recovery & Fresh Legs',
    summary: 'Light workload restoring exhausted starters & boosting dressing-room morale.',
    intensity: 'Light',
    schedule: buildSchedule([
      ['recovery', 'rest', 'team-bonding'],
      ['recovery', 'rondos-possession', 'rest'],
      ['recovery', 'tactical-brief', 'rest'],
      ['match-prep', 'set-pieces', 'rest'],
      ['recovery', 'rest', 'rest'],
      ['rest', 'rest', 'rest'],
      ['rest', 'rest', 'rest'],
    ]),
  },
  'match-week': {
    name: 'Big-Match Prep',
    summary: 'Laser focus on opponent prep, tactical familiarity, and peak sharpness.',
    intensity: 'Normal',
    schedule: buildSchedule([
      ['recovery', 'tactical-brief', 'team-bonding'],
      ['tactical-brief', 'attacking-shape', 'defensive-block'],
      ['rondos-possession', 'set-pieces', 'recovery'],
      ['match-prep', 'finishing', 'set-pieces'],
      ['match-prep', 'recovery', 'rest'],
      ['rest', 'rest', 'rest'],
      ['recovery', 'rest', 'rest'],
    ]),
  },
};

export function computeWeeklyTrainingLoad(schedule: TrainingDayPlan[], intensity: TrainingIntensity): number {
  const mult = INTENSITY_MULTIPLIER[intensity].drain;
  let total = 0;
  for (const day of schedule) {
    for (const sid of day.sessions) {
      total += TRAINING_SESSIONS[sid]?.load ?? 0;
    }
  }
  return Math.round(Math.max(0, Math.min(100, (total / 84) * 100 * mult)));
}

export function buildDefaultCoaches(clubReputation: number): CoachStaff[] {
  return buildFullClubStaff(clubReputation);
}

export interface TrainingQualitySummary {
  stars: number; // 1.0 - 5.0 (0.5 steps)
  label: 'World-Class' | 'Elite' | 'Strong' | 'Average' | 'Basic' | 'Poor';
  coachAvg: number;
  facilityLevel: number;
  xpMultiplier: number; // ~0.52 to 1.72
  familiarityMultiplier: number; // ~0.62 to 1.48
  injuryRiskMultiplier: number; // ~0.52 to 1.40
  summary: string;
}

export function computeTrainingQuality(
  trainingFacilityLevel: number,
  medicalFacilityLevel: number,
  coaches: CoachStaff[],
  trainingTechEra = 1,
  medicalTechEra = 1,
): TrainingQualitySummary {
  const coachAvg = coaches.length
    ? Math.round(coaches.reduce((s, c) => s + c.rating, 0) / coaches.length)
    : 65;
  const staffFx = computeClubStaffEffects(coaches);
  const effectiveCoachAvg = coaches.length ? staffFx.coachingCoreAvg : 65;
  const facScore = Math.max(1, Math.min(5, trainingFacilityLevel));
  const medScore = Math.max(1, Math.min(5, medicalFacilityLevel));
  const trEra = Math.max(1, trainingTechEra);
  const mdEra = Math.max(1, medicalTechEra);
  const trBoost = trEra === 1 ? 1 : 1 + (trEra - 1) * 0.18 + Math.max(0, trEra - 2) * 0.04;
  const mdBoost = mdEra === 1 ? 1 : 1 + (mdEra - 1) * 0.18 + Math.max(0, mdEra - 2) * 0.04;

  // Combined 0-100 index weighted 55% coaching core (AM/TAC/GK/FIT) + 45% training ground facilities
  const coachNorm = Math.max(0, Math.min(100, ((effectiveCoachAvg - 42) / 52) * 100));
  const facNorm = ((facScore - 1) / 4) * 100;
  const composite = coachNorm * 0.55 + facNorm * 0.45;

  const stars = Math.max(1, Math.min(5, Math.round((1 + (composite / 100) * 4) * 2) / 2));
  const label: TrainingQualitySummary['label'] =
    composite >= 84
      ? 'World-Class'
      : composite >= 68
        ? 'Elite'
        : composite >= 52
          ? 'Strong'
          : composite >= 36
            ? 'Average'
            : composite >= 20
              ? 'Basic'
              : 'Poor';

  // Significant real gameplay impact! Tactical Coach drives familiarity; Sports Scientist + Head Physio drive injury prevention.
  const xpMultiplier = Number(((0.52 + (composite / 100) * 1.18) * trBoost).toFixed(2));
  const tacBase = ((Math.max(0, Math.min(100, ((staffFx.tacticalRating - 42) / 52) * 100)) * 0.65) + facNorm * 0.35);
  const familiarityMultiplier = Number(
    ((0.62 + (tacBase / 100) * 0.72) * staffFx.familiarityMult * (1 + (trBoost - 1) * 0.6)).toFixed(2),
  );
  const injuryRiskMultiplier = Number(
    Math.max(
      0.34,
      ((1.28 - (medScore - 1) * 0.13) * staffFx.trainingInjuryRiskMult * (0.94 + (staffFx.physioMatchInjuryMult - 0.94) * 0.4)) /
        Math.pow(mdBoost, 0.7),
    ).toFixed(2),
  );

  const summary =
    label === 'World-Class' || label === 'Elite'
      ? 'Top coaches & pitches maximize weekly attribute jumps and keep knocks rare.'
      : label === 'Strong' || label === 'Average'
        ? 'Solid environment for steady progression; upgrading facilities unlocks faster growth.'
        : 'Limited facilities & staff slow player development and raise fatigue/injury risk.';

  return {
    stars,
    label,
    coachAvg,
    facilityLevel: facScore,
    xpMultiplier,
    familiarityMultiplier,
    injuryRiskMultiplier,
    summary,
  };
}

export const TRAINING_AUTO_PRESETS: Array<{
  id: 'tactical-match' | 'balanced-fitness' | 'youth-accelerator' | 'press-engine' | 'defensive-solid';
  name: string;
  tagline: string;
  description: string;
  template: TrainingTemplateId;
  intensity: TrainingIntensity;
}> = [
  {
    id: 'balanced-fitness',
    name: 'Smart Balanced',
    tagline: 'Auto-rest tired players · steady growth',
    description: 'Assistant balances fitness, sharpness, and attribute work while resting fatigued starters automatically.',
    template: 'balanced',
    intensity: 'Normal',
  },
  {
    id: 'tactical-match',
    name: 'Match Tactics Sync',
    tagline: 'Mirrors your playing style',
    description: 'Staff automatically align weekly drills with your active formation & pressing style to boost familiarity fast.',
    template: 'match-week',
    intensity: 'Normal',
  },
  {
    id: 'youth-accelerator',
    name: 'Youth Development',
    tagline: 'Fast-track U23 potential',
    description: 'Shifts coaching focus onto technical and position-specific growth for players under 24 with headroom.',
    template: 'possession',
    intensity: 'Normal',
  },
  {
    id: 'press-engine',
    name: 'High-Press Intensity',
    tagline: 'Stamina & counter-pressing',
    description: 'Heavy aerobic and pressing drills. Staff automatically dial back to Light when average fitness drops below 76%.',
    template: 'gegenpress',
    intensity: 'Heavy',
  },
  {
    id: 'defensive-solid',
    name: 'Defensive Solidity',
    tagline: 'Low errors · set-piece steel',
    description: 'Compact block work, marking drills, and recovery sessions to protect clean sheets and cut mistakes.',
    template: 'defensive',
    intensity: 'Normal',
  },
];

export function resolveAssistedTrainingPlan(
  presetId: 'tactical-match' | 'balanced-fitness' | 'youth-accelerator' | 'press-engine' | 'defensive-solid',
  avgSquadFitness: number,
  tacticPressing: string,
  tacticPassing: string,
): { template: TrainingTemplateId; intensity: TrainingIntensity } {
  // Always protect exhausted squads!
  if (avgSquadFitness < 74) {
    return { template: 'recovery', intensity: 'Light' };
  }
  if (presetId === 'tactical-match') {
    if (tacticPressing === 'Gegenpress' || tacticPressing === 'High Press') {
      return { template: 'gegenpress', intensity: avgSquadFitness >= 84 ? 'Heavy' : 'Normal' };
    }
    if (tacticPassing === 'Short') {
      return { template: 'possession', intensity: 'Normal' };
    }
    if (tacticPressing === 'Low Block') {
      return { template: 'defensive', intensity: 'Normal' };
    }
    if (tacticPassing === 'Direct') {
      return { template: 'direct', intensity: avgSquadFitness >= 82 ? 'Heavy' : 'Normal' };
    }
    return { template: 'match-week', intensity: 'Normal' };
  }
  const found = TRAINING_AUTO_PRESETS.find((p) => p.id === presetId) ?? TRAINING_AUTO_PRESETS[0];
  if (found.intensity === 'Heavy' && avgSquadFitness < 79) {
    return { template: found.template, intensity: 'Normal' };
  }
  return { template: found.template, intensity: found.intensity };
}

export function recommendPlayerTrainingFocus(player: Player): TrainingFocus {
  if (player.fitness < 72 || (player.injury && player.injury.weeksRemaining > 0)) return 'Rest';
  if (player.position === 'GK') return 'Goalkeeping';
  if (player.position === 'CB') return 'Defending';
  if (player.position === 'LB' || player.position === 'RB') {
    return player.attributes.pace < player.attributes.defending ? 'Pace & Power' : 'Defending';
  }
  if (player.position === 'DM') return 'Press Resistance';
  if (player.position === 'CM' || player.position === 'AM') return 'Passing & Vision';
  if (player.position === 'LW' || player.position === 'RW') {
    return player.attributes.pace < 82 ? 'Pace & Power' : 'Finishing';
  }
  return 'Finishing';
}

export function buildDefaultScoutsByReputation(clubReputation: number) {
  const base = Math.round(Math.max(52, Math.min(93, 40 + clubReputation * 0.56)));
  return [
    {
      id: 'scout-1',
      name: 'Martin Callaghan',
      region: 'UK & Ireland' as const,
      judgingAbility: Math.min(95, base),
      judgingPotential: Math.min(95, base + 2),
      assignedPlayerIds: [] as string[],
      completedReports: 0,
    },
    {
      id: 'scout-2',
      name: 'Elena Vargas',
      region: 'Mainland Europe' as const,
      judgingAbility: Math.min(95, base + 2),
      judgingPotential: Math.min(95, base + 4),
      assignedPlayerIds: [] as string[],
      completedReports: 0,
    },
    {
      id: 'scout-3',
      name: 'Rafael Mendes',
      region: 'South America & World' as const,
      judgingAbility: Math.min(95, Math.max(50, base - 2)),
      judgingPotential: Math.min(95, base + 5),
      assignedPlayerIds: [] as string[],
      completedReports: 0,
    },
    {
      id: 'scout-4',
      name: 'Amadou Diallo',
      region: 'Africa' as const,
      judgingAbility: Math.min(95, Math.max(50, base - 1)),
      judgingPotential: Math.min(95, base + 6),
      assignedPlayerIds: [] as string[],
      completedReports: 0,
    },
  ];
}

export function buildDefaultTrainingState(clubReputation: number): TrainingState {
  const tpl = TRAINING_TEMPLATES.balanced;
  const schedule = tpl.schedule.map((d) => ({ day: d.day, sessions: [...d.sessions] as [TrainingSessionId, TrainingSessionId, TrainingSessionId] }));
  return {
    intensity: tpl.intensity,
    template: 'balanced',
    schedule,
    tacticalFamiliarity: Math.round(Math.max(46, Math.min(82, 28 + clubReputation * 0.58))),
    cohesion: Math.round(Math.max(52, Math.min(76, 40 + clubReputation * 0.36))),
    coaches: buildDefaultCoaches(clubReputation),
    lastReport: null,
    weeklyLoad: computeWeeklyTrainingLoad(schedule, tpl.intensity),
  };
}
