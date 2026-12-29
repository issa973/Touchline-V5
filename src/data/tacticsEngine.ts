import type { TacticalPresetId, TacticalSliders, TacticsConfig } from '../types/game';

/**
 * Ground-up Tactical Identity & Match-Engine Signature system.
 * Ensures every football philosophy (Gegenpress vs Tiki-Taka vs Route One vs Catenaccio vs Direct Counter...)
 * produces genuinely unmistakable behavior in BOTH the statistical match simulator and the 2D physics pitch.
 */
export interface TacticalIdentitySignature {
  id: TacticalPresetId | 'custom';
  name: string;
  shortTag: string;
  /** Target possession shift relative to an even 50/50 match (-18 to +18). */
  possessionShift: number;
  /** Expected total shot volume multiplier (0.76 to 1.34). */
  shotVolumeMult: number;
  /** xG quality per shot multiplier (0.86 to 1.24). */
  shotQualityMult: number;
  /** Defensive xG concession multiplier (<1 = tighter defense, >1 = more exposed). */
  oppXgMult: number;
  /** Counter-attack lethality boost when facing higher defensive lines. */
  counterBonus: number;
  /** Turnover/press-win rate multiplier in opponent half. */
  pressWinMult: number;
  /** Build-up error risk multiplier in own third (0.25 = ultra safe Route One, 1.75 = risky Tiki-Taka). */
  buildupErrorMult: number;
  /** Matchday stamina burn multiplier (0.76 to 1.32). */
  staminaDrainMult: number;
  /** Foul & card frequency multiplier (0.78 to 1.38). */
  foulMult: number;
  /** 2D pitch passing tendencies */
  shortPassBias: number; // 0-1 (1 = almost all triangles)
  longBallBias: number; // 0-1 (1 = skips midfield routinely)
  crossBias: number; // 0-1 (1 = heavy touchline crossing)
  dribbleBias: number; // 0-1 (1 = frequent carries)
  /** Pass speed multiplier (0.82 patient -> 1.24 vertical zip). */
  passSpeedMult: number;
  /** How many defenders swarm the ball out of possession (1..3). */
  maxPressers: number;
  /** Horizontal width multiplier during attacking phase (0.68..1.32). */
  attackWidthScale: number;
  /** Defensive block compactness multiplier (0.58 ultra compact..1.05 stretched). */
  defCompactScale: number;
  /** Build-up & identity labels for TacticsView */
  buildUpLabel: string;
  pressingLabel: string;
  transitionLabel: string;
  chanceProfile: string;
  beats: string[];
  vulnerableTo: string[];
  /** Pass-style counter matchups (RPS dynamics) */
  flavorTag: 'gegenpress' | 'tiki-taka' | 'counter' | 'wing-cross' | 'direct';
}

export const TACTICAL_SIGNATURES: Record<TacticalPresetId, TacticalIdentitySignature> = {
  gegenpress: {
    id: 'gegenpress',
    name: 'Gegenpress',
    shortTag: 'PRESS',
    possessionShift: 4,
    shotVolumeMult: 1.09,
    shotQualityMult: 1.02,
    oppXgMult: 1.08,
    counterBonus: 0.08,
    pressWinMult: 1.28,
    buildupErrorMult: 1.15,
    staminaDrainMult: 1.36,
    foulMult: 1.28,
    shortPassBias: 0.56,
    longBallBias: 0.24,
    crossBias: 0.25,
    dribbleBias: 0.28,
    passSpeedMult: 1.22,
    maxPressers: 3,
    attackWidthScale: 0.98,
    defCompactScale: 0.72,
    buildUpLabel: 'Vertical & Urgent',
    pressingLabel: '3-Man Counter-Press',
    transitionLabel: 'Instant Attack (5s Rule)',
    chanceProfile: 'High turnovers & close-range chaos',
    beats: ['Control Possession', 'Tiki-Taka (low composure)'],
    vulnerableTo: ['Route One', 'Direct Counter', 'Late-game fatigue'],
    flavorTag: 'gegenpress',
  },
  'tiki-taka': {
    id: 'tiki-taka',
    name: 'Tiki-Taka',
    shortTag: 'POSS',
    possessionShift: 12,
    shotVolumeMult: 0.92,
    shotQualityMult: 1.14,
    oppXgMult: 0.90,
    counterBonus: -0.05,
    pressWinMult: 1.08,
    buildupErrorMult: 1.55,
    staminaDrainMult: 0.90,
    foulMult: 0.82,
    shortPassBias: 0.95,
    longBallBias: 0.04,
    crossBias: 0.12,
    dribbleBias: 0.22,
    passSpeedMult: 0.86,
    maxPressers: 3,
    attackWidthScale: 0.76,
    defCompactScale: 0.74,
    buildUpLabel: 'Ultra-Short Triangles (7–14m)',
    pressingLabel: 'High Trap & Ball Hunger',
    transitionLabel: 'Recycle & Retain',
    chanceProfile: 'Walk-it-in cutbacks & killer through-balls',
    beats: ['Low Block', 'Wing Overload', 'Balanced Mid-Block'],
    vulnerableTo: ['Gegenpress (if low composure)', 'Direct Counter'],
    flavorTag: 'tiki-taka',
  },
  'vertical-tiki-taka': {
    id: 'vertical-tiki-taka',
    name: 'Vertical Tiki-Taka',
    shortTag: 'VERT',
    possessionShift: 8,
    shotVolumeMult: 1.1,
    shotQualityMult: 1.18,
    oppXgMult: 0.96,
    counterBonus: 0.16,
    pressWinMult: 1.26,
    buildupErrorMult: 1.32,
    staminaDrainMult: 1.08,
    foulMult: 0.96,
    shortPassBias: 0.82,
    longBallBias: 0.14,
    crossBias: 0.14,
    dribbleBias: 0.3,
    passSpeedMult: 1.16,
    maxPressers: 3,
    attackWidthScale: 0.74,
    defCompactScale: 0.76,
    buildUpLabel: 'Sharp Central Wall-Passes',
    pressingLabel: 'Proactive High Press',
    transitionLabel: 'Zip Through Half-Spaces',
    chanceProfile: 'Line-breaking passes & central runners',
    beats: ['Control Possession', 'Wing Overload'],
    vulnerableTo: ['Catenaccio', 'Low Block'],
    flavorTag: 'tiki-taka',
  },
  'control-possession': {
    id: 'control-possession',
    name: 'Control Possession',
    shortTag: 'CTRL',
    possessionShift: 11,
    shotVolumeMult: 0.96,
    shotQualityMult: 1.08,
    oppXgMult: 0.84,
    counterBonus: 0.02,
    pressWinMult: 1.05,
    buildupErrorMult: 0.92,
    staminaDrainMult: 0.86,
    foulMult: 0.86,
    shortPassBias: 0.78,
    longBallBias: 0.16,
    crossBias: 0.3,
    dribbleBias: 0.2,
    passSpeedMult: 0.96,
    maxPressers: 2,
    attackWidthScale: 1.04,
    defCompactScale: 0.76,
    buildUpLabel: 'Measured Positional Recycling',
    pressingLabel: 'Structured Mid-Block',
    transitionLabel: 'Hold Rest-Defense',
    chanceProfile: 'Balanced cutbacks & patient switches',
    beats: ['Direct Counter', 'Total Attack'],
    vulnerableTo: ['Gegenpress', 'Vertical Tiki-Taka'],
    flavorTag: 'tiki-taka',
  },
  'wing-play': {
    id: 'wing-play',
    name: 'Wing Overload',
    shortTag: 'WIDE',
    possessionShift: 1,
    shotVolumeMult: 1.12,
    shotQualityMult: 0.98,
    oppXgMult: 1.02,
    counterBonus: 0.12,
    pressWinMult: 1.0,
    buildupErrorMult: 0.78,
    staminaDrainMult: 1.06,
    foulMult: 0.98,
    shortPassBias: 0.44,
    longBallBias: 0.34,
    crossBias: 0.88,
    dribbleBias: 0.34,
    passSpeedMult: 1.08,
    maxPressers: 2,
    attackWidthScale: 1.32,
    defCompactScale: 0.84,
    buildUpLabel: 'Touchline Switches & Overlaps',
    pressingLabel: 'Wide Funneling Press',
    transitionLabel: 'Release Wingers Early',
    chanceProfile: 'Whipped crosses, cutbacks & back-post headers',
    beats: ['Catenaccio', 'Low Block (narrow)'],
    vulnerableTo: ['Vertical Tiki-Taka', 'Tiki-Taka'],
    flavorTag: 'wing-cross',
  },
  'route-one': {
    id: 'route-one',
    name: 'Route One',
    shortTag: 'LONG',
    possessionShift: -17,
    shotVolumeMult: 0.92,
    shotQualityMult: 1.02,
    oppXgMult: 0.95,
    counterBonus: 0.34,
    pressWinMult: 0.88,
    buildupErrorMult: 0.25,
    staminaDrainMult: 0.92,
    foulMult: 1.24,
    shortPassBias: 0.18,
    longBallBias: 0.88,
    crossBias: 0.56,
    dribbleBias: 0.1,
    passSpeedMult: 1.24,
    maxPressers: 2,
    attackWidthScale: 1.02,
    defCompactScale: 0.68,
    buildUpLabel: 'Direct Aerial Balls Over Press',
    pressingLabel: 'Mid-Block Second-Ball Trap',
    transitionLabel: 'Launch Straight to Target Man',
    chanceProfile: 'Knock-downs, flick-ons & balls in behind',
    beats: ['Gegenpress', 'Total Attack'],
    vulnerableTo: ['Control Possession', 'Tiki-Taka'],
    flavorTag: 'direct',
  },
  'direct-counter': {
    id: 'direct-counter',
    name: 'Direct Counter',
    shortTag: 'CNTR',
    possessionShift: -13,
    shotVolumeMult: 0.9,
    shotQualityMult: 1.24,
    oppXgMult: 0.84,
    counterBonus: 0.42,
    pressWinMult: 1.12,
    buildupErrorMult: 0.55,
    staminaDrainMult: 0.94,
    foulMult: 1.08,
    shortPassBias: 0.36,
    longBallBias: 0.62,
    crossBias: 0.32,
    dribbleBias: 0.32,
    passSpeedMult: 1.26,
    maxPressers: 2,
    attackWidthScale: 1.08,
    defCompactScale: 0.64,
    buildUpLabel: 'Absorb Deep → Rapid Release',
    pressingLabel: 'Disciplined Mid/Low Trap',
    transitionLabel: 'Explosive Sprint-in-Behind',
    chanceProfile: 'Few shots, lethal 1v1 fast breaks',
    beats: ['Tiki-Taka', 'Total Attack', 'Gegenpress'],
    vulnerableTo: ['Control Possession', 'Low Block'],
    flavorTag: 'counter',
  },
  'fluid-counter': {
    id: 'fluid-counter',
    name: 'Fluid Counter',
    shortTag: 'FLUD',
    possessionShift: -5,
    shotVolumeMult: 1.04,
    shotQualityMult: 1.14,
    oppXgMult: 0.94,
    counterBonus: 0.3,
    pressWinMult: 1.16,
    buildupErrorMult: 0.84,
    staminaDrainMult: 1.02,
    foulMult: 0.95,
    shortPassBias: 0.64,
    longBallBias: 0.32,
    crossBias: 0.28,
    dribbleBias: 0.42,
    passSpeedMult: 1.14,
    maxPressers: 2,
    attackWidthScale: 1.06,
    defCompactScale: 0.72,
    buildUpLabel: 'Interchanging Midfield Breaks',
    pressingLabel: 'Selective Trigger Press',
    transitionLabel: 'Creative Multi-Runner Counters',
    chanceProfile: 'Fluid combinations on the break',
    beats: ['Tiki-Taka', 'Wing Overload'],
    vulnerableTo: ['Catenaccio', 'Gegenpress'],
    flavorTag: 'counter',
  },
  catenaccio: {
    id: 'catenaccio',
    name: 'Catenaccio',
    shortTag: 'LOCK',
    possessionShift: -16,
    shotVolumeMult: 0.76,
    shotQualityMult: 1.14,
    oppXgMult: 0.74,
    counterBonus: 0.28,
    pressWinMult: 0.82,
    buildupErrorMult: 0.38,
    staminaDrainMult: 0.78,
    foulMult: 1.38,
    shortPassBias: 0.42,
    longBallBias: 0.56,
    crossBias: 0.22,
    dribbleBias: 0.14,
    passSpeedMult: 1.04,
    maxPressers: 1,
    attackWidthScale: 0.78,
    defCompactScale: 0.56,
    buildUpLabel: 'Ultra-Safe Sweep & Clear',
    pressingLabel: 'Sweeper Cover & Man-Marking',
    transitionLabel: 'Cynical Single-Pass Break',
    chanceProfile: 'Suck life out of games, win 1–0',
    beats: ['Total Attack', 'Vertical Tiki-Taka'],
    vulnerableTo: ['Wing Overload', 'Tiki-Taka'],
    flavorTag: 'direct',
  },
  'low-block': {
    id: 'low-block',
    name: 'Low Block',
    shortTag: 'BLCK',
    possessionShift: -15,
    shotVolumeMult: 0.78,
    shotQualityMult: 1.0,
    oppXgMult: 0.78,
    counterBonus: 0.24,
    pressWinMult: 0.74,
    buildupErrorMult: 0.42,
    staminaDrainMult: 0.76,
    foulMult: 1.16,
    shortPassBias: 0.44,
    longBallBias: 0.54,
    crossBias: 0.36,
    dribbleBias: 0.15,
    passSpeedMult: 0.98,
    maxPressers: 1,
    attackWidthScale: 0.82,
    defCompactScale: 0.58,
    buildUpLabel: 'Protect Box & Clear Flanks',
    pressingLabel: 'Two Rigid Banks of Four',
    transitionLabel: 'Safe Hold or Long Outlet',
    chanceProfile: 'Set-pieces & rare counter bursts',
    beats: ['Vertical Tiki-Taka', 'Direct Counter'],
    vulnerableTo: ['Tiki-Taka', 'Wing Overload'],
    flavorTag: 'direct',
  },
  'total-attack': {
    id: 'total-attack',
    name: 'Total Attack',
    shortTag: 'ALL-IN',
    possessionShift: 6,
    shotVolumeMult: 1.16,
    shotQualityMult: 1.03,
    oppXgMult: 1.38,
    counterBonus: 0.08,
    pressWinMult: 1.18,
    buildupErrorMult: 1.28,
    staminaDrainMult: 1.36,
    foulMult: 1.18,
    shortPassBias: 0.62,
    longBallBias: 0.22,
    crossBias: 0.44,
    dribbleBias: 0.44,
    passSpeedMult: 1.2,
    maxPressers: 3,
    attackWidthScale: 1.24,
    defCompactScale: 0.96,
    buildUpLabel: 'Overload Every Channel',
    pressingLabel: 'Relentless Front-Foot Swarm',
    transitionLabel: 'All-Out Forward Waves',
    chanceProfile: 'Huge xG chaos & 4–3 thrillers',
    beats: ['Low Block', 'Control Possession'],
    vulnerableTo: ['Direct Counter', 'Catenaccio', 'Route One'],
    flavorTag: 'gegenpress',
  },
};

function deriveCustomSignature(s: TacticalSliders, transition: TacticsConfig['transition']): TacticalIdentitySignature {
  const shortScore = Math.max(0, Math.min(1, (100 - s.passingDirectness) / 100));
  const longScore = Math.max(0, Math.min(1, s.passingDirectness / 100));
  const pressHigh = s.pressing / 100;
  const tempoHigh = s.tempo / 100;
  const wideHigh = s.width / 100;
  const mentHigh = s.mentality / 100;

  return {
    id: 'custom',
    name: 'Custom System',
    shortTag: 'CUST',
    possessionShift: Math.round((shortScore - 0.5) * 18 - (tempoHigh - 0.5) * 7 + (pressHigh - 0.5) * 5),
    shotVolumeMult: Number((0.88 + mentHigh * 0.18 + tempoHigh * 0.10).toFixed(2)),
    shotQualityMult: Number((0.94 + shortScore * 0.12 + (transition === 'Counter-Attack' ? 0.05 : 0)).toFixed(2)),
    oppXgMult: Number((0.80 + mentHigh * 0.22 + (s.defensiveLine / 100) * 0.14 + Math.max(0, pressHigh - 0.78) * 0.22).toFixed(2)),
    counterBonus: Number((transition === 'Counter-Attack' ? 0.14 : Math.max(0, (longScore - 0.5) * 0.14)).toFixed(2)),
    pressWinMult: Number((0.84 + pressHigh * 0.36).toFixed(2)),
    buildupErrorMult: Number((0.35 + shortScore * 1.15).toFixed(2)),
    staminaDrainMult: Number((0.74 + pressHigh * 0.42 + tempoHigh * 0.22 + Math.max(0, pressHigh - 0.78) * 0.36).toFixed(2)),
    foulMult: Number((0.82 + pressHigh * 0.38).toFixed(2)),
    shortPassBias: Number((0.2 + shortScore * 0.72).toFixed(2)),
    longBallBias: Number((0.06 + longScore * 0.78).toFixed(2)),
    crossBias: Number((0.12 + wideHigh * 0.68).toFixed(2)),
    dribbleBias: Number((0.14 + (s.creativeFreedom / 100) * 0.32).toFixed(2)),
    passSpeedMult: Number((0.86 + tempoHigh * 0.38).toFixed(2)),
    maxPressers: s.pressing >= 76 ? 3 : s.pressing >= 45 ? 2 : 1,
    attackWidthScale: Number((0.72 + wideHigh * 0.6).toFixed(2)),
    defCompactScale: Number((0.58 + pressHigh * 0.32).toFixed(2)),
    buildUpLabel: s.passingDirectness <= 28 ? 'Short Intricate Build-Up' : s.passingDirectness >= 68 ? 'Direct Vertical Balls' : 'Balanced Mixed Build-Up',
    pressingLabel: s.pressing >= 82 ? 'Aggressive High Swarm' : s.pressing >= 55 ? 'Mid-Block Press' : 'Deep Compact Shell',
    transitionLabel: transition === 'Counter-Attack' ? 'Fast Vertical Counters' : transition === 'Hold Shape' ? 'Patient Ball Retention' : 'Adaptive Transitions',
    chanceProfile: wideHigh >= 0.72 ? 'Crosses & wide overlaps' : shortScore >= 0.68 ? 'Central cutbacks & triangles' : 'Balanced shot creation',
    beats: s.passingDirectness >= 65 ? ['High Lines', 'Slow Build-Up'] : s.pressing >= 80 ? ['Low Composure Sides'] : ['Balanced Teams'],
    vulnerableTo: s.defensiveLine >= 76 ? ['Fast Counters', 'Long Balls'] : s.passingDirectness <= 25 ? ['Gegenpress'] : ['Specialist Systems'],
    flavorTag: s.pressing >= 84 ? 'gegenpress' : s.passingDirectness <= 30 ? 'tiki-taka' : s.width >= 72 ? 'wing-cross' : s.passingDirectness >= 66 ? 'direct' : 'counter',
  };
}

/** Resolves the exact active TacticalIdentitySignature for a TacticsConfig. */
export function getTacticalMatchSignature(tactics: TacticsConfig): TacticalIdentitySignature {
  if (tactics.activePreset && tactics.activePreset !== 'custom' && TACTICAL_SIGNATURES[tactics.activePreset]) {
    return TACTICAL_SIGNATURES[tactics.activePreset];
  }
  const s = tactics.sliders ?? ({} as Partial<TacticalSliders>);
  const safeSliders: TacticalSliders = {
    mentality: Number.isFinite(s.mentality) ? s.mentality! : 50,
    passingDirectness: Number.isFinite(s.passingDirectness) ? s.passingDirectness! : 50,
    pressing: Number.isFinite(s.pressing) ? s.pressing! : 50,
    defensiveLine: Number.isFinite(s.defensiveLine) ? s.defensiveLine! : 50,
    width: Number.isFinite(s.width) ? s.width! : 50,
    tempo: Number.isFinite(s.tempo) ? s.tempo! : 50,
    creativeFreedom: Number.isFinite(s.creativeFreedom) ? s.creativeFreedom! : 50,
    timeWasting: Number.isFinite(s.timeWasting) ? s.timeWasting! : 35,
  };
  return deriveCustomSignature(safeSliders, tactics.transition);
}

/** Style-vs-style tactical matchup multiplier (creates real rock-paper-scissors rewards for smart setup!). */
export function getStyleMatchupBonus(
  userSig: TacticalIdentitySignature,
  oppStyleHint: 'high-line' | 'possession' | 'low-block' | 'direct' | 'balanced',
): { atkDelta: number; defDelta: number; note: string | null } {
  if (userSig.flavorTag === 'direct' && oppStyleHint === 'high-line') {
    return { atkDelta: 0.16, defDelta: 0.06, note: `${userSig.name} punishes high defensive line directly over the top!` };
  }
  if (userSig.flavorTag === 'counter' && (oppStyleHint === 'possession' || oppStyleHint === 'high-line')) {
    return { atkDelta: 0.18, defDelta: 0.08, note: `${userSig.name} springs lethal breaks behind their high line!` };
  }
  if (userSig.flavorTag === 'gegenpress' && oppStyleHint === 'possession') {
    return { atkDelta: 0.14, defDelta: 0.02, note: `${userSig.name} pressures their patient build-up in their own third!` };
  }
  if (userSig.flavorTag === 'gegenpress' && (oppStyleHint === 'direct' || oppStyleHint === 'low-block')) {
    return {
      atkDelta: oppStyleHint === 'low-block' ? -0.04 : 0.02,
      defDelta: oppStyleHint === 'direct' ? -0.10 : -0.06,
      note: oppStyleHint === 'direct'
        ? `Their direct long balls bypass your press and attack space in behind!`
        : `Their compact low block denies pressing traps and breaks into open space!`,
    };
  }
  if (userSig.flavorTag === 'wing-cross' && oppStyleHint === 'low-block') {
    return { atkDelta: 0.12, defDelta: 0.0, note: `${userSig.name} stretches their compact block wide with crosses!` };
  }
  if (userSig.flavorTag === 'tiki-taka' && oppStyleHint === 'low-block') {
    return { atkDelta: 0.06, defDelta: 0.06, note: `${userSig.name} starves their block and probes patiently for openings.` };
  }
  if (userSig.flavorTag === 'tiki-taka' && oppStyleHint === 'high-line') {
    return { atkDelta: 0.04, defDelta: -0.10, note: `High-intensity transitions test your rest-defense in open space.` };
  }
  if (userSig.id === 'catenaccio' && oppStyleHint === 'high-line') {
    return { atkDelta: 0.08, defDelta: 0.12, note: `${userSig.name} frustrates attackers and breaks clinically!` };
  }
  return { atkDelta: 0, defDelta: 0, note: null };
}
