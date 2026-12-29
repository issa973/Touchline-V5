import type {
  Player,
  PlayerPersonality,
  PlayerTrait,
  Position,
} from '../types/game';

export interface TraitDef {
  id: PlayerTrait;
  category: 'Attacking' | 'Midfield' | 'Defensive' | 'Physical' | 'Mental' | 'Goalkeeping';
  allowedPositions: Position[];
  shortEffect: string;
  goalWeight?: number; // multiplier on share of goals
  assistWeight?: number; // multiplier on share of assists
  ratingBonus?: number;
  bigGameBonus?: number;
  cleanSheetBonus?: number;
  staminaMult?: number;
  pressBonus?: number;
  speedMult?: number;
}

const ALL_OUTFIELD: Position[] = ['LB', 'CB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];
const ALL_POSITIONS: Position[] = ['GK', ...ALL_OUTFIELD];
const ATTACKERS: Position[] = ['ST', 'LW', 'RW', 'AM'];
const CREATORS: Position[] = ['AM', 'CM', 'LW', 'RW', 'DM', 'LB', 'RB'];
const DEFENDERS: Position[] = ['CB', 'LB', 'RB', 'DM'];
const MIDFIELDERS: Position[] = ['DM', 'CM', 'AM'];

export const PLAYER_TRAITS: Record<PlayerTrait, TraitDef> = {
  'Clinical Finisher': {
    id: 'Clinical Finisher',
    category: 'Attacking',
    allowedPositions: ['ST', 'LW', 'RW', 'AM'],
    shortEffect: '+32% goal conversion inside the box & sharper finishing.',
    goalWeight: 1.32,
    ratingBonus: 0.14,
  },
  Poacher: {
    id: 'Poacher',
    category: 'Attacking',
    allowedPositions: ['ST'],
    shortEffect: '+38% tap-in & six-yard box goal share for central No.9s.',
    goalWeight: 1.38,
    ratingBonus: 0.12,
  },
  'Long-Shot Specialist': {
    id: 'Long-Shot Specialist',
    category: 'Attacking',
    allowedPositions: ['ST', 'LW', 'RW', 'AM', 'CM', 'DM'],
    shortEffect: 'Threat from outside the box (+16% goals, +0.08 shot threat).',
    goalWeight: 1.16,
    ratingBonus: 0.08,
  },
  'Target Man': {
    id: 'Target Man',
    category: 'Attacking',
    allowedPositions: ['ST'],
    shortEffect: 'Holds up long balls, wins flick-ons (+24% goals, +15% assists).',
    goalWeight: 1.24,
    assistWeight: 1.15,
  },
  'Cuts Inside': {
    id: 'Cuts Inside',
    category: 'Attacking',
    allowedPositions: ['LW', 'RW'],
    shortEffect: 'Drives into half-spaces to shoot (+25% goals from wide).',
    goalWeight: 1.25,
    ratingBonus: 0.08,
  },
  'Line-Breaker': {
    id: 'Line-Breaker',
    category: 'Attacking',
    allowedPositions: ['ST', 'LW', 'RW', 'AM', 'CM'],
    shortEffect: 'Splits deep lines with runs behind (+18% goals & assists).',
    goalWeight: 1.16,
    assistWeight: 1.18,
  },
  'Early Crosser': {
    id: 'Early Crosser',
    category: 'Midfield',
    allowedPositions: ['LB', 'RB', 'LW', 'RW'],
    shortEffect: 'Whips early deliveries into the box (+34% assist rate).',
    assistWeight: 1.34,
    ratingBonus: 0.08,
  },
  Playmaker: {
    id: 'Playmaker',
    category: 'Midfield',
    allowedPositions: CREATORS,
    shortEffect: 'Unlocks tight blocks (+38% assists & +0.16 match rating).',
    assistWeight: 1.38,
    ratingBonus: 0.16,
  },
  'Late Runner': {
    id: 'Late Runner',
    category: 'Midfield',
    allowedPositions: ['CM', 'AM'],
    shortEffect: 'Arrives late at the edge of the box (+28% midfielder goals).',
    goalWeight: 1.28,
    ratingBonus: 0.08,
  },
  'Press-Resistant': {
    id: 'Press-Resistant',
    category: 'Midfield',
    allowedPositions: ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM'],
    shortEffect: 'Retains ball under Gegenpress & boosts passing stability.',
    ratingBonus: 0.12,
    assistWeight: 1.08,
  },
  'Set-Piece Specialist': {
    id: 'Set-Piece Specialist',
    category: 'Midfield',
    allowedPositions: ALL_OUTFIELD,
    shortEffect: 'Boosts corner & free-kick goals (+10% goals, +22% assists).',
    goalWeight: 1.1,
    assistWeight: 1.22,
  },
  'Ball-Winning Mid': {
    id: 'Ball-Winning Mid',
    category: 'Defensive',
    allowedPositions: ['DM', 'CM'],
    shortEffect: 'Breaks up counters (+18% pressing & clean-sheet boost).',
    cleanSheetBonus: 0.12,
    pressBonus: 0.18,
    ratingBonus: 0.1,
  },
  'Tackle Master': {
    id: 'Tackle Master',
    category: 'Defensive',
    allowedPositions: DEFENDERS,
    shortEffect: 'Clean recoveries inside the box (+16% clean-sheet stability).',
    cleanSheetBonus: 0.16,
    ratingBonus: 0.12,
  },
  'Aerial Threat': {
    id: 'Aerial Threat',
    category: 'Physical',
    allowedPositions: ['ST', 'CB', 'DM', 'CM'],
    shortEffect: 'Dominates headers at both ends (+20% set-piece goals, +8% CS).',
    goalWeight: 1.2,
    cleanSheetBonus: 0.08,
  },
  'Speed Merchant': {
    id: 'Speed Merchant',
    category: 'Physical',
    allowedPositions: ALL_OUTFIELD,
    shortEffect: 'Explosive pace on transitions (+12% counter goals & assists).',
    goalWeight: 1.12,
    assistWeight: 1.12,
  },
  Engine: {
    id: 'Engine',
    category: 'Physical',
    allowedPositions: ALL_OUTFIELD,
    shortEffect: 'Relentless stamina (-22% match fatigue, +14% pressing).',
    staminaMult: 0.78,
    pressBonus: 0.14,
  },
  Versatile: {
    id: 'Versatile',
    category: 'Physical',
    allowedPositions: ALL_OUTFIELD,
    shortEffect: 'Adapts smoothly across secondary positions without penalty.',
    ratingBonus: 0.06,
  },
  'Big-Game Player': {
    id: 'Big-Game Player',
    category: 'Mental',
    allowedPositions: ALL_POSITIONS,
    shortEffect: 'Thrives in cups, derbies & top-table clashes (+0.28 big-match).',
    bigGameBonus: 0.28,
  },
  'Composure Under Pressure': {
    id: 'Composure Under Pressure',
    category: 'Mental',
    allowedPositions: ALL_POSITIONS,
    shortEffect: 'Steady decision-making in late-game & high-press moments.',
    ratingBonus: 0.1,
  },
  Leadership: {
    id: 'Leadership',
    category: 'Mental',
    allowedPositions: ALL_POSITIONS,
    shortEffect: 'Lifts teammate morale, chemistry & defensive organization.',
    cleanSheetBonus: 0.08,
    ratingBonus: 0.1,
  },
  'Sweeper Instincts': {
    id: 'Sweeper Instincts',
    category: 'Goalkeeping',
    allowedPositions: ['GK'],
    shortEffect: 'Commands space behind high lines (+18% CS on high press).',
    cleanSheetBonus: 0.18,
    ratingBonus: 0.12,
  },
  'Shot Stopper': {
    id: 'Shot Stopper',
    category: 'Goalkeeping',
    allowedPositions: ['GK'],
    shortEffect: 'Reflex saves vs high-xG shots (+22% clean-sheet chance).',
    cleanSheetBonus: 0.22,
    ratingBonus: 0.16,
  },
  'Finesse Shot': {
    id: 'Finesse Shot',
    category: 'Attacking',
    allowedPositions: ['ST', 'LW', 'RW', 'AM'],
    shortEffect: 'Curls shots into the far corner (+20% goal conversion).',
    goalWeight: 1.2,
    ratingBonus: 0.08,
  },
  'Fox in the Box': {
    id: 'Fox in the Box',
    category: 'Attacking',
    allowedPositions: ['ST'],
    shortEffect: 'Predatory movement inside the penalty box (+28% goals).',
    goalWeight: 1.28,
    ratingBonus: 0.1,
  },
  'Dribble Wizard': {
    id: 'Dribble Wizard',
    category: 'Attacking',
    allowedPositions: ['LW', 'RW', 'AM', 'CM', 'ST'],
    shortEffect: 'Glides past defenders 1v1 (+10% speed, +16% assists, +12% goals).',
    goalWeight: 1.12,
    assistWeight: 1.16,
    speedMult: 1.08,
    ratingBonus: 0.1,
  },
  'Through-Ball Master': {
    id: 'Through-Ball Master',
    category: 'Midfield',
    allowedPositions: ['CM', 'AM', 'DM'],
    shortEffect: 'Splits back lines with laser passes (+36% assist rate).',
    assistWeight: 1.36,
    ratingBonus: 0.14,
  },
  'Box-to-Box Engine': {
    id: 'Box-to-Box Engine',
    category: 'Midfield',
    allowedPositions: ['CM', 'DM'],
    shortEffect: 'Covers every blade (-24% fatigue, +14% pressing, +12% G/A).',
    staminaMult: 0.76,
    pressBonus: 0.14,
    goalWeight: 1.1,
    assistWeight: 1.1,
    ratingBonus: 0.1,
  },
  'Ball-Playing Defender': {
    id: 'Ball-Playing Defender',
    category: 'Defensive',
    allowedPositions: ['CB', 'DM'],
    shortEffect: 'Breaks the first press from defense (+18% buildup assists).',
    assistWeight: 1.18,
    cleanSheetBonus: 0.08,
    ratingBonus: 0.1,
  },
  Stopper: {
    id: 'Stopper',
    category: 'Defensive',
    allowedPositions: ['CB'],
    shortEffect: 'Dominant duels against strikers (+20% clean-sheet stability).',
    cleanSheetBonus: 0.2,
    pressBonus: 0.1,
    ratingBonus: 0.1,
  },
  'Overlapping Runner': {
    id: 'Overlapping Runner',
    category: 'Physical',
    allowedPositions: ['LB', 'RB'],
    shortEffect: 'Surges past wingers (+10% sprint speed, +24% crossing assists).',
    assistWeight: 1.24,
    speedMult: 1.09,
    staminaMult: 0.88,
  },
  'Long-Throw Distributor': {
    id: 'Long-Throw Distributor',
    category: 'Goalkeeping',
    allowedPositions: ['GK'],
    shortEffect: 'Launches rapid counter-attacks (+25% GK assist chance, +8% CS).',
    assistWeight: 1.25,
    cleanSheetBonus: 0.08,
    ratingBonus: 0.08,
  },
};

export const ALL_TRAIT_IDS = Object.keys(PLAYER_TRAITS) as PlayerTrait[];

export function getEligibleTraitsForPosition(position: Position): TraitDef[] {
  return ALL_TRAIT_IDS.map((id) => PLAYER_TRAITS[id]).filter((def) =>
    def.allowedPositions.includes(position),
  );
}

export function isTraitAllowedForPosition(trait: PlayerTrait, position: Position): boolean {
  const def = PLAYER_TRAITS[trait];
  return def ? def.allowedPositions.includes(position) : false;
}

export interface PersonalityDef {
  id: PlayerPersonality;
  category: 'Elite' | 'Steady' | 'Fiery' | 'Low-Drive';
  badge: string;
  description: string;
  trainingMult: number; // multiplier on weekly XP growth
  potentialCapDelta: number; // offset vs listed potential (-6 Lazy to +1 Model Citizen)
  unrestSensitivity: number; // >1 more sensitive to benching/rejected bids/lowball contracts
  contractDemandMult: number; // multiplier on expected wage
  falloutChance: number; // 0-1 likelihood to clash with manager when unhappy
  bigMatchDelta: number;
}

export const PLAYER_PERSONALITIES: Record<PlayerPersonality, PersonalityDef> = {
  'Model Citizen': {
    id: 'Model Citizen',
    category: 'Elite',
    badge: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
    description: 'Generational professionalism (+24% XP, reaches full potential & rarely causes friction).',
    trainingMult: 1.24,
    potentialCapDelta: 1,
    unrestSensitivity: 0.5,
    contractDemandMult: 0.96,
    falloutChance: 0.05,
    bigMatchDelta: 0.16,
  },
  'Model Professional': {
    id: 'Model Professional',
    category: 'Elite',
    badge: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
    description: 'Elite habits in training (+20% XP) and sets the tone in the dressing room.',
    trainingMult: 1.2,
    potentialCapDelta: 0,
    unrestSensitivity: 0.62,
    contractDemandMult: 1.0,
    falloutChance: 0.08,
    bigMatchDelta: 0.1,
  },
  Perfectionist: {
    id: 'Perfectionist',
    category: 'Elite',
    badge: 'border-lime-500/45 bg-lime-500/12 text-lime-300',
    description: 'Obsessive self-improver (+22% XP) with high standards for teammates and contracts.',
    trainingMult: 1.22,
    potentialCapDelta: 1,
    unrestSensitivity: 1.05,
    contractDemandMult: 1.06,
    falloutChance: 0.22,
    bigMatchDelta: 0.14,
  },
  Determined: {
    id: 'Determined',
    category: 'Elite',
    badge: 'border-sky-500/40 bg-sky-500/12 text-sky-300',
    description: 'Fights through adversity (+16% XP) and raises level when trailing.',
    trainingMult: 1.16,
    potentialCapDelta: 0,
    unrestSensitivity: 0.85,
    contractDemandMult: 1.0,
    falloutChance: 0.16,
    bigMatchDelta: 0.12,
  },
  Resolute: {
    id: 'Resolute',
    category: 'Elite',
    badge: 'border-blue-500/40 bg-blue-500/12 text-blue-300',
    description: 'Mentally tough competitor (+12% XP) who stays steady through setbacks.',
    trainingMult: 1.12,
    potentialCapDelta: 0,
    unrestSensitivity: 0.72,
    contractDemandMult: 1.0,
    falloutChance: 0.12,
    bigMatchDelta: 0.14,
  },
  Driven: {
    id: 'Driven',
    category: 'Elite',
    badge: 'border-cyan-500/45 bg-cyan-500/12 text-cyan-200',
    description: 'Relentless hunger to improve (+15% XP) — grows restless without clear progress.',
    trainingMult: 1.15,
    potentialCapDelta: 0,
    unrestSensitivity: 1.12,
    contractDemandMult: 1.05,
    falloutChance: 0.26,
    bigMatchDelta: 0.1,
  },
  Ambitious: {
    id: 'Ambitious',
    category: 'Elite',
    badge: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
    description: 'Driven to win trophies (+11% XP), but unsettled by bigger bids or lowball deals.',
    trainingMult: 1.11,
    potentialCapDelta: 0,
    unrestSensitivity: 1.45,
    contractDemandMult: 1.14,
    falloutChance: 0.42,
    bigMatchDelta: 0.1,
  },
  Leader: {
    id: 'Leader',
    category: 'Elite',
    badge: 'border-indigo-500/40 bg-indigo-500/12 text-indigo-300',
    description: 'Natural captain (+8% XP) who rallies teammates during tough spells.',
    trainingMult: 1.08,
    potentialCapDelta: 0,
    unrestSensitivity: 0.78,
    contractDemandMult: 1.04,
    falloutChance: 0.16,
    bigMatchDelta: 0.16,
  },
  'Iron Willed': {
    id: 'Iron Willed',
    category: 'Steady',
    badge: 'border-violet-500/40 bg-violet-500/12 text-violet-300',
    description: 'Unbreakable nerve in finals (+0.20 big-match rating, +9% XP).',
    trainingMult: 1.09,
    potentialCapDelta: 0,
    unrestSensitivity: 0.8,
    contractDemandMult: 1.02,
    falloutChance: 0.15,
    bigMatchDelta: 0.2,
  },
  Unflappable: {
    id: 'Unflappable',
    category: 'Steady',
    badge: 'border-cyan-500/40 bg-cyan-500/12 text-cyan-300',
    description: 'Ice-cold nerves in derbies, finals, and hostile away grounds.',
    trainingMult: 1.03,
    potentialCapDelta: 0,
    unrestSensitivity: 0.68,
    contractDemandMult: 1.0,
    falloutChance: 0.1,
    bigMatchDelta: 0.18,
  },
  'Fairly Professional': {
    id: 'Fairly Professional',
    category: 'Steady',
    badge: 'border-teal-500/35 bg-teal-500/10 text-teal-200',
    description: 'Reliable trainer (+6% XP) with balanced expectations on playing time.',
    trainingMult: 1.06,
    potentialCapDelta: 0,
    unrestSensitivity: 0.78,
    contractDemandMult: 1.0,
    falloutChance: 0.12,
    bigMatchDelta: 0.04,
  },
  'Team Player': {
    id: 'Team Player',
    category: 'Steady',
    badge: 'border-teal-500/40 bg-teal-500/12 text-teal-300',
    description: 'Accepts rotation gracefully and lifts squad chemistry and morale.',
    trainingMult: 1.05,
    potentialCapDelta: 0,
    unrestSensitivity: 0.58,
    contractDemandMult: 0.96,
    falloutChance: 0.08,
    bigMatchDelta: 0.04,
  },
  Loyal: {
    id: 'Loyal',
    category: 'Steady',
    badge: 'border-emerald-500/35 bg-emerald-950/50 text-emerald-200',
    description: 'Committed to the badge — accepts fair wages and resists outside interest.',
    trainingMult: 1.04,
    potentialCapDelta: 0,
    unrestSensitivity: 0.42,
    contractDemandMult: 0.92,
    falloutChance: 0.06,
    bigMatchDelta: 0.06,
  },
  Balanced: {
    id: 'Balanced',
    category: 'Steady',
    badge: 'border-slate-500/40 bg-slate-500/12 text-slate-300',
    description: 'Level-headed squad member with standard development and expectations.',
    trainingMult: 1.0,
    potentialCapDelta: 0,
    unrestSensitivity: 0.95,
    contractDemandMult: 1.0,
    falloutChance: 0.18,
    bigMatchDelta: 0,
  },
  Volatile: {
    id: 'Volatile',
    category: 'Fiery',
    badge: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
    description: 'Explosive temper — very prone to falling out over benching, rejected bids, or lowball contracts.',
    trainingMult: 0.94,
    potentialCapDelta: -1,
    unrestSensitivity: 1.75,
    contractDemandMult: 1.1,
    falloutChance: 0.72,
    bigMatchDelta: 0.04,
  },
  'Hot-Headed': {
    id: 'Hot-Headed',
    category: 'Fiery',
    badge: 'border-red-500/45 bg-red-500/15 text-red-300',
    description: 'Quick-tempered competitor — clashes loudly with managers when sidelined.',
    trainingMult: 0.95,
    potentialCapDelta: -1,
    unrestSensitivity: 1.65,
    contractDemandMult: 1.06,
    falloutChance: 0.65,
    bigMatchDelta: 0.06,
  },
  Temperamental: {
    id: 'Temperamental',
    category: 'Fiery',
    badge: 'border-orange-500/45 bg-orange-500/15 text-orange-300',
    description: 'Mood swings affect training (-8% XP) and easily triggered by tough man-management.',
    trainingMult: 0.92,
    potentialCapDelta: -2,
    unrestSensitivity: 1.6,
    contractDemandMult: 1.08,
    falloutChance: 0.6,
    bigMatchDelta: -0.04,
  },
  Diva: {
    id: 'Diva',
    category: 'Fiery',
    badge: 'border-pink-500/45 bg-pink-500/15 text-pink-300',
    description: 'Demands star wages (+22%) & guaranteed starts — falls out fast if disrespected (-12% XP).',
    trainingMult: 0.88,
    potentialCapDelta: -2,
    unrestSensitivity: 1.8,
    contractDemandMult: 1.22,
    falloutChance: 0.75,
    bigMatchDelta: 0.02,
  },
  Egoistic: {
    id: 'Egoistic',
    category: 'Fiery',
    badge: 'border-fuchsia-500/45 bg-fuchsia-500/15 text-fuchsia-300',
    description: 'Puts personal glory first (+18% wage demands) and resents being rotated.',
    trainingMult: 0.96,
    potentialCapDelta: -1,
    unrestSensitivity: 1.55,
    contractDemandMult: 1.18,
    falloutChance: 0.55,
    bigMatchDelta: 0.08,
  },
  Mercenary: {
    id: 'Mercenary',
    category: 'Fiery',
    badge: 'border-yellow-500/45 bg-yellow-500/15 text-yellow-300',
    description: 'Follows the money (+28% wage demands) — quickly pushes for moves if underpaid.',
    trainingMult: 0.98,
    potentialCapDelta: 0,
    unrestSensitivity: 1.4,
    contractDemandMult: 1.28,
    falloutChance: 0.45,
    bigMatchDelta: 0,
  },
  Mercurial: {
    id: 'Mercurial',
    category: 'Fiery',
    badge: 'border-purple-500/45 bg-purple-500/15 text-purple-300',
    description: 'Genius on his day (+0.12 big-match) but unpredictable in training and temperament.',
    trainingMult: 0.93,
    potentialCapDelta: -1,
    unrestSensitivity: 1.45,
    contractDemandMult: 1.08,
    falloutChance: 0.5,
    bigMatchDelta: 0.12,
  },
  Inconsistent: {
    id: 'Inconsistent',
    category: 'Low-Drive',
    badge: 'border-zinc-500/50 bg-zinc-700/40 text-zinc-300',
    description: 'Brilliance one week, quiet the next (-10% XP, may finish 2 OVR shy of potential).',
    trainingMult: 0.9,
    potentialCapDelta: -2,
    unrestSensitivity: 1.05,
    contractDemandMult: 1.0,
    falloutChance: 0.25,
    bigMatchDelta: -0.08,
  },
  Casual: {
    id: 'Casual',
    category: 'Low-Drive',
    badge: 'border-stone-500/45 bg-stone-700/35 text-stone-300',
    description: 'Relaxed attitude in training (-22% XP) — often stalls ~3 OVR below full potential.',
    trainingMult: 0.78,
    potentialCapDelta: -3,
    unrestSensitivity: 0.75,
    contractDemandMult: 0.98,
    falloutChance: 0.15,
    bigMatchDelta: -0.06,
  },
  Complacent: {
    id: 'Complacent',
    category: 'Low-Drive',
    badge: 'border-amber-700/50 bg-amber-950/40 text-amber-200/80',
    description: 'Coasts on natural talent (-26% XP) — rarely pushes to peak potential.',
    trainingMult: 0.74,
    potentialCapDelta: -4,
    unrestSensitivity: 0.85,
    contractDemandMult: 1.04,
    falloutChance: 0.22,
    bigMatchDelta: -0.08,
  },
  Unambitious: {
    id: 'Unambitious',
    category: 'Low-Drive',
    badge: 'border-neutral-600 bg-neutral-800/70 text-neutral-300',
    description: 'Content to stay comfortable (-24% XP, stalls ~4 OVR short of peak potential).',
    trainingMult: 0.76,
    potentialCapDelta: -4,
    unrestSensitivity: 0.6,
    contractDemandMult: 0.94,
    falloutChance: 0.12,
    bigMatchDelta: -0.06,
  },
  Lazy: {
    id: 'Lazy',
    category: 'Low-Drive',
    badge: 'border-rose-900/60 bg-rose-950/45 text-rose-300/80',
    description: 'Skips extra work in training (-34% XP) — severely risks stalling ~6 OVR below potential.',
    trainingMult: 0.66,
    potentialCapDelta: -6,
    unrestSensitivity: 1.15,
    contractDemandMult: 1.02,
    falloutChance: 0.34,
    bigMatchDelta: -0.1,
  },
};

export const ALL_PERSONALITIES = Object.keys(PLAYER_PERSONALITIES) as PlayerPersonality[];

/** Effective ceiling factoring in personality work ethic (e.g. Lazy/Unambitious may never reach full potential). */
export function getEffectivePotential(player: Player): number {
  const delta = player.personality ? (PLAYER_PERSONALITIES[player.personality]?.potentialCapDelta ?? 0) : 0;
  return Math.max(player.overall, Math.min(99, player.potential + delta));
}

export function getExpectedWageForPersonality(baseWage: number, personality?: PlayerPersonality): number {
  const mult = personality ? (PLAYER_PERSONALITIES[personality]?.contractDemandMult ?? 1) : 1;
  return Math.max(4, Math.round(baseWage * mult));
}

export function pickPersonalityForSeed(seedStr: string, traits: PlayerTrait[] = []): PlayerPersonality {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const roll = Math.abs(h) % 100;
  // Gentle trait nudge without forcing almost everyone into Leader/Unflappable
  if (traits.includes('Leadership') && roll < 38) return 'Leader';
  if (traits.includes('Big-Game Player') && roll < 22) return 'Iron Willed';
  if (traits.includes('Composure Under Pressure') && roll < 22) return 'Unflappable';

  // Weighted spread across all 26 personalities so every squad feels genuinely distinct
  if (roll < 3) return 'Model Citizen';
  if (roll < 7) return 'Model Professional';
  if (roll < 10) return 'Perfectionist';
  if (roll < 15) return 'Determined';
  if (roll < 20) return 'Resolute';
  if (roll < 25) return 'Driven';
  if (roll < 30) return 'Ambitious';
  if (roll < 34) return 'Leader';
  if (roll < 38) return 'Iron Willed';
  if (roll < 42) return 'Unflappable';
  if (roll < 48) return 'Fairly Professional';
  if (roll < 54) return 'Team Player';
  if (roll < 59) return 'Loyal';
  if (roll < 64) return 'Balanced';
  if (roll < 68) return 'Volatile';
  if (roll < 71) return 'Hot-Headed';
  if (roll < 74) return 'Temperamental';
  if (roll < 77) return 'Diva';
  if (roll < 80) return 'Egoistic';
  if (roll < 83) return 'Mercenary';
  if (roll < 86) return 'Mercurial';
  if (roll < 89) return 'Inconsistent';
  if (roll < 92) return 'Casual';
  if (roll < 95) return 'Complacent';
  if (roll < 98) return 'Unambitious';
  return 'Lazy';
}

export interface DetailedAttributeGroups {
  technical: Array<{ label: string; value: number }>;
  mental: Array<{ label: string; value: number }>;
  physical: Array<{ label: string; value: number }>;
  goalkeeping?: Array<{ label: string; value: number }>;
}

function hashOffset(seed: string, salt: number, spread = 5): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((Math.abs(h) % (spread * 2 + 1)) - spread);
}

function clampAttr(n: number): number {
  return Math.max(25, Math.min(99, Math.round(n)));
}

export interface DetailedAttributeMap {
  // Technical (11)
  finishing: number;
  longShots: number;
  freeKicks: number;
  penalties: number;
  passing: number;
  crossing: number;
  firstTouch: number;
  dribbling: number;
  tackling: number;
  marking: number;
  heading: number;
  // Mental (12)
  vision: number;
  decisions: number;
  composure: number;
  offTheBall: number;
  positioning: number;
  workRate: number;
  anticipation: number;
  flair: number;
  aggression: number;
  teamwork: number;
  determination: number;
  leadership: number;
  // Physical (8)
  pace: number;
  acceleration: number;
  stamina: number;
  strength: number;
  jumping: number;
  agility: number;
  balance: number;
  naturalFitness: number;
  // Goalkeeping (6, optional)
  reflexes?: number;
  handling?: number;
  oneOnOnes?: number;
  distribution?: number;
  commandOfArea?: number;
  kicking?: number;
}

function estimateHeightForSeed(player: Pick<Player, 'id' | 'name' | 'position' | 'heightCm'>): number {
  if (typeof player.heightCm === 'number' && player.heightCm > 150) return player.heightCm;
  let h = 2166136261;
  const s = `${player.id}${player.name ?? ''}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const ranges: Record<Position, [number, number]> = {
    GK: [186, 199],
    CB: [183, 196],
    LB: [173, 184],
    RB: [173, 184],
    DM: [175, 189],
    CM: [173, 187],
    AM: [168, 182],
    LW: [168, 182],
    RW: [168, 182],
    ST: [177, 194],
  };
  const [minH, maxH] = ranges[player.position] ?? [174, 186];
  return minH + ((Math.abs(h) >> 7) % (maxH - minH + 1));
}

/**
 * Computes deterministic, role- and body-profile-aware 31+ detailed attributes.
 * Shared across BOTH Player Profile UI and the match/development simulation engines
 * so every attribute shown on screen genuinely matches what drives gameplay.
 */
export function getPlayerDetailedAttributeMap(player: Player): DetailedAttributeMap {
  const a = player.attributes;
  const id = player.id;
  const pos = player.position;
  const isGK = pos === 'GK';
  const isCB = pos === 'CB';
  const isFB = pos === 'LB' || pos === 'RB';
  const isDM = pos === 'DM';
  const isCM = pos === 'CM';
  const isAM = pos === 'AM';
  const isWide = pos === 'LW' || pos === 'RW';
  const isST = pos === 'ST';
  const isDef = isCB || isFB || isDM;
  const isCreator = isAM || isCM || isWide;

  const hasClinical = player.traits.includes('Clinical Finisher') || player.traits.includes('Poacher') || player.traits.includes('Fox in the Box');
  const hasAerial = player.traits.includes('Aerial Threat') || player.traits.includes('Target Man');
  const hasEngine = player.traits.includes('Engine') || player.traits.includes('Box-to-Box Engine');
  const hasStopper = player.traits.includes('Stopper') || player.traits.includes('Ball-Winning Mid');
  const hasPlaymaker = player.traits.includes('Through-Ball Master') || player.traits.includes('Playmaker');
  const hasDribbler = player.traits.includes('Dribble Wizard');
  const hasSpeed = player.traits.includes('Speed Merchant') || player.traits.includes('Overlapping Runner');
  const hasSetPiece = player.traits.includes('Set-Piece Specialist');

  // Height & frame factor keeps slender 175cm playmakers from rolling CB-level Heading/Jumping/Strength
  const heightCm = estimateHeightForSeed(player);
  const heightBonus = (heightCm - 180) * 0.75; // ~-7 for 171cm, +10 for 193cm

  // Role/position physicality & defensive realism caps/offsets so 92-OVR playmakers stay realistic
  const strengthOffset =
    isCB ? 6 : isST ? (hasAerial ? 6 : 1) : isDM ? 2 : isFB ? -4 : isCM ? -6 : isGK ? 0 : isAM ? -18 : isWide ? -15 : -8;
  const strengthCap = isAM || isWide ? 74 : isCM ? 82 : isFB ? 84 : 96;

  const headingOffset =
    isCB ? 6 : isST ? (hasAerial ? 10 : 2) : isDM ? -4 : isFB ? -10 : isCM ? -14 : isAM ? -22 : isWide ? -20 : isGK ? -24 : -10;
  const headingCap = isAM || isWide ? 72 : isFB || isCM ? 79 : 96;

  const jumpingBase =
    isCB ? a.physical * 0.68 + a.pace * 0.22 + 6
    : isST ? a.physical * 0.62 + a.pace * 0.25 + (hasAerial ? 8 : 1)
    : isGK ? a.physical * 0.65 + player.overall * 0.25
    : isDM ? a.physical * 0.56 + a.pace * 0.22 + 2
    : isFB ? a.physical * 0.52 + a.pace * 0.28 + 1
    : isCM ? a.physical * 0.48 + a.pace * 0.22 - 2
    : a.physical * 0.42 + a.pace * 0.26 - 6; // AM / LW / RW realistic leaping
  const jumpingCap = isAM || isWide ? 76 : isCM ? 82 : 96;

  const aggressionBase =
    isCB ? a.defending * 0.5 + a.physical * 0.45 + 3
    : isDM ? a.defending * 0.5 + a.physical * 0.45 + 4
    : isFB ? a.defending * 0.45 + a.physical * 0.42 + 1
    : isCM ? a.defending * 0.42 + a.physical * 0.42
    : isST ? a.physical * 0.48 + a.shooting * 0.18 + 8
    : isGK ? a.composure * 0.35 + a.physical * 0.30 + 6
    : a.defending * 0.40 + a.physical * 0.34 + 6; // AM / LW / RW
  const aggressionCap = isAM || isWide ? 74 : isGK ? 76 : 96;

  const tackBase = a.defending + (isCB || isDM ? 4 : isFB ? 3 : isAM || isWide || isST ? -10 : -2);
  const markBase = a.defending * 0.85 + a.composure * 0.15 + (isCB ? 5 : isDM ? 2 : isAM || isWide || isST ? -12 : 0);
  const defPosBase =
    isDef ? a.defending * 0.62 + a.composure * 0.28 + a.vision * 0.10 + 4
    : isGK ? player.overall * 0.72 + a.composure * 0.28
    : isCM ? a.defending * 0.58 + a.composure * 0.24 + a.vision * 0.18 - 2
    : a.defending * 0.62 + a.composure * 0.18 + a.vision * 0.10 - 8;

  const clampRole = (n: number, maxCap = 99) => Math.max(25, Math.min(maxCap, Math.round(n)));

  // Technical (11)
  const finishing = clampAttr(a.shooting + (isST ? 4 : isAM || isWide ? 0 : -4) + (hasClinical ? 5 : 0) + hashOffset(id, 1, 3));
  const longShots = clampAttr(a.shooting + (player.traits.includes('Long-Shot Specialist') ? 7 : isAM || isCM ? 1 : -2) + hashOffset(id, 2, 4));
  const freeKicks = clampAttr(a.passing * 0.55 + a.shooting * 0.45 + (hasSetPiece ? 11 : -5) + hashOffset(id, 41, 6));
  const penalties = clampAttr(a.shooting * 0.55 + a.composure * 0.45 + (hasClinical ? 4 : -2) + hashOffset(id, 42, 6));
  const passing = clampAttr(a.passing + (hasPlaymaker ? 4 : 0) + hashOffset(id, 3, 2));
  const crossing = clampAttr(a.passing * 0.65 + a.dribbling * 0.35 + (isFB || isWide ? 5 : -5) + (player.traits.includes('Early Crosser') ? 6 : 0) + hashOffset(id, 4, 4));
  const firstTouch = clampAttr(a.dribbling * 0.62 + a.composure * 0.38 + (isAM || isWide ? 2 : 0) + hashOffset(id, 5, 3));
  const dribbling = clampAttr(a.dribbling + (hasDribbler ? 5 : 0) + hashOffset(id, 6, 2));
  const tackling = clampRole(tackBase + (player.traits.includes('Tackle Master') || player.traits.includes('Stopper') ? 5 : 0) + hashOffset(id, 7, 3), isAM || isWide || isST ? 66 : 98);
  const marking = clampRole(markBase + hashOffset(id, 8, 4), isAM || isWide || isST ? 64 : 98);
  const heading = clampRole(a.physical * 0.42 + a.defending * 0.28 + a.shooting * 0.18 + headingOffset + heightBonus + (hasAerial ? 9 : 0) + hashOffset(id, 9, 4), headingCap);

  // Mental (12)
  const vision = clampAttr(a.vision + (player.traits.includes('Through-Ball Master') ? 4 : 0) + hashOffset(id, 11, 2));
  const decisions = clampAttr(a.composure * 0.55 + a.vision * 0.45 + hashOffset(id, 12, 3));
  const composure = clampAttr(a.composure + (player.traits.includes('Composure Under Pressure') ? 4 : 0) + hashOffset(id, 13, 2));
  const offTheBall = clampAttr(a.vision * 0.46 + a.pace * 0.27 + a.shooting * 0.27 + (isST || isAM || isWide || player.traits.includes('Fox in the Box') ? 5 : -4) + hashOffset(id, 14, 4));
  const positioning = clampRole(defPosBase + hashOffset(id, 15, 3), isAM || isWide || isST ? 68 : 98);
  const workRate = clampAttr(a.physical * 0.52 + a.composure * 0.30 + (isCM || isDM || isFB ? 8 : isAM || isWide ? -2 : 0) + (hasEngine ? 9 : 0) + hashOffset(id, 16, 4));
  const anticipation = clampAttr(a.vision * 0.45 + a.defending * 0.25 + a.composure * 0.30 + hashOffset(id, 17, 4));
  const flair = clampAttr(a.dribbling * 0.58 + a.vision * 0.42 + (isCreator ? 3 : -8) + (hasDribbler || player.traits.includes('Finesse Shot') ? 7 : 0) + hashOffset(id, 43, 6));
  const aggression = clampRole(aggressionBase + (hasStopper ? 9 : 0) + (player.personality === 'Hot-Headed' || player.personality === 'Volatile' ? 8 : 0) + hashOffset(id, 44, 5), aggressionCap);
  const teamwork = clampAttr(a.passing * 0.40 + a.composure * 0.35 + a.vision * 0.25 + (player.personality === 'Team Player' || player.personality === 'Model Citizen' ? 8 : player.personality === 'Egoistic' || player.personality === 'Diva' ? -10 : 0) + hashOffset(id, 45, 5));
  const determination = clampAttr(
    (['Model Citizen', 'Perfectionist', 'Determined', 'Model Professional', 'Driven', 'Resolute'].includes(player.personality ?? '')
      ? 86
      : ['Leader', 'Iron Willed', 'Ambitious'].includes(player.personality ?? '')
        ? 79
        : ['Lazy', 'Unambitious', 'Complacent', 'Casual'].includes(player.personality ?? '')
          ? 42
          : 66) + hashOffset(id, 18, 7),
  );
  const leadership = clampAttr((player.traits.includes('Leadership') || player.personality === 'Leader' || player.personality === 'Model Citizen' ? 86 : 52 + player.age * 0.72) + hashOffset(id, 19, 6));

  // Physical (8)
  const pace = clampAttr(a.pace + (player.traits.includes('Speed Merchant') ? 4 : 0) + hashOffset(id, 21, 2));
  const acceleration = clampAttr(a.pace + (hasSpeed ? 5 : isAM || isWide ? 2 : 0) + hashOffset(id, 22, 3));
  const stamina = clampAttr(a.physical * 0.52 + a.pace * 0.30 + (isCM || isDM || isFB ? 8 : isAM || isWide ? 5 : 2) + (hasEngine ? 10 : 0) + hashOffset(id, 23, 3));
  const strength = clampRole(a.physical + strengthOffset + heightBonus * 0.65 + (player.traits.includes('Target Man') || player.traits.includes('Stopper') ? 5 : 0) + hashOffset(id, 24, 4), strengthCap);
  const jumping = clampRole(jumpingBase + heightBonus * 0.55 + (hasAerial ? 10 : 0) + hashOffset(id, 25, 4), jumpingCap);
  const agility = clampAttr(a.dribbling * 0.52 + a.pace * 0.48 + (isAM || isWide ? 3 : isCB ? -6 : 0) + (hasDribbler ? 4 : 0) + hashOffset(id, 26, 3));
  const balance = clampAttr(a.dribbling * 0.44 + a.composure * 0.24 + a.physical * 0.32 + (isAM || isWide ? 4 : 0) + (player.traits.includes('Press-Resistant') ? 6 : 0) + hashOffset(id, 46, 5));
  const naturalFitness = clampAttr(a.physical * 0.48 + (player.age <= 24 ? 34 : player.age <= 28 ? 30 : player.age <= 31 ? 24 : 18) + (hasEngine ? 7 : 0) + hashOffset(id, 47, 5));

  const map: DetailedAttributeMap = {
    finishing, longShots, freeKicks, penalties, passing, crossing, firstTouch, dribbling, tackling, marking, heading,
    vision, decisions, composure, offTheBall, positioning, workRate, anticipation, flair, aggression, teamwork, determination, leadership,
    pace, acceleration, stamina, strength, jumping, agility, balance, naturalFitness,
  };

  if (isGK) {
    const gkReflexAgeDip = player.age >= 39 ? 5 : player.age >= 37 ? 3 : player.age >= 35 ? 2 : 0;
    const gkHandlingAgeDip = player.age >= 39 ? 2 : player.age >= 37 ? 1 : 0;
    map.reflexes = clampAttr(player.overall + (player.traits.includes('Shot Stopper') ? 5 : 0) - gkReflexAgeDip + hashOffset(id, 31, 4));
    map.handling = clampAttr(player.overall * 0.85 + a.composure * 0.15 - gkHandlingAgeDip + hashOffset(id, 32, 4));
    map.oneOnOnes = clampAttr(player.overall * 0.7 + a.composure * 0.3 + (player.traits.includes('Sweeper Instincts') ? 5 : 0) - gkHandlingAgeDip + hashOffset(id, 33, 4));
    map.distribution = clampAttr(a.passing * 0.75 + a.vision * 0.25 + (player.traits.includes('Long-Throw Distributor') ? 7 : 0) + hashOffset(id, 34, 4));
    map.commandOfArea = clampAttr(a.physical * 0.5 + player.overall * 0.5 + hashOffset(id, 35, 4));
    map.kicking = clampAttr(a.passing * 0.6 + a.physical * 0.4 + hashOffset(id, 36, 4));
  }

  if (player.detailedAttributeOverrides) {
    for (const [k, v] of Object.entries(player.detailedAttributeOverrides)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        (map as unknown as Record<string, number>)[k] = Math.max(1, Math.min(99, Math.round(v)));
      }
    }
  }

  return map;
}

export type DetailedAttrKey = keyof DetailedAttributeMap;

export const DETAILED_ATTR_GROUP_DEFS: Record<
  'technical' | 'mental' | 'physical' | 'goalkeeping',
  Array<{ key: DetailedAttrKey; label: string }>
> = {
  technical: [
    { key: 'finishing', label: 'Finishing' },
    { key: 'longShots', label: 'Long Shots' },
    { key: 'freeKicks', label: 'Free Kicks' },
    { key: 'penalties', label: 'Penalties' },
    { key: 'passing', label: 'Passing' },
    { key: 'crossing', label: 'Crossing' },
    { key: 'firstTouch', label: 'First Touch' },
    { key: 'dribbling', label: 'Dribbling' },
    { key: 'tackling', label: 'Tackling' },
    { key: 'marking', label: 'Marking' },
    { key: 'heading', label: 'Heading' },
  ],
  mental: [
    { key: 'vision', label: 'Vision' },
    { key: 'decisions', label: 'Decisions' },
    { key: 'composure', label: 'Composure' },
    { key: 'offTheBall', label: 'Off the Ball' },
    { key: 'positioning', label: 'Positioning' },
    { key: 'workRate', label: 'Work Rate' },
    { key: 'anticipation', label: 'Anticipation' },
    { key: 'flair', label: 'Flair' },
    { key: 'aggression', label: 'Aggression' },
    { key: 'teamwork', label: 'Teamwork' },
    { key: 'determination', label: 'Determination' },
    { key: 'leadership', label: 'Leadership' },
  ],
  physical: [
    { key: 'pace', label: 'Pace' },
    { key: 'acceleration', label: 'Acceleration' },
    { key: 'stamina', label: 'Stamina' },
    { key: 'strength', label: 'Strength' },
    { key: 'jumping', label: 'Jumping' },
    { key: 'agility', label: 'Agility' },
    { key: 'balance', label: 'Balance' },
    { key: 'naturalFitness', label: 'Natural Fitness' },
  ],
  goalkeeping: [
    { key: 'reflexes', label: 'Reflexes' },
    { key: 'handling', label: 'Handling' },
    { key: 'oneOnOnes', label: 'One on Ones' },
    { key: 'distribution', label: 'Distribution' },
    { key: 'commandOfArea', label: 'Command of Area' },
    { key: 'kicking', label: 'Kicking' },
  ],
};

/** Computes a position-weighted OVR (40–99) cleanly from a player's 31+ detailed attributes. */
export function recalcOverallFromDetailed(player: Player, overrides?: Record<string, number>): number {
  const m = getPlayerDetailedAttributeMap(
    overrides ? { ...player, detailedAttributeOverrides: overrides } : player,
  );
  const wAvg = (pairs: Array<[number | undefined, number]>) => {
    let sum = 0;
    let w = 0;
    for (const [val, weight] of pairs) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        sum += val * weight;
        w += weight;
      }
    }
    return w > 0 ? sum / w : player.overall;
  };
  let raw: number;
  switch (player.position) {
    case 'GK':
      raw = wAvg([
        [m.reflexes, 0.24], [m.handling, 0.20], [m.oneOnOnes, 0.16],
        [m.commandOfArea, 0.14], [m.distribution, 0.10], [m.kicking, 0.06],
        [m.positioning, 0.05], [m.composure, 0.05],
      ]);
      break;
    case 'CB':
      raw = wAvg([
        [m.tackling, 0.16], [m.marking, 0.16], [m.positioning, 0.14],
        [m.heading, 0.12], [m.strength, 0.10], [m.jumping, 0.08],
        [m.anticipation, 0.08], [m.composure, 0.06], [m.pace, 0.05], [m.passing, 0.05],
      ]);
      break;
    case 'LB':
    case 'RB':
      raw = wAvg([
        [m.pace, 0.12], [m.acceleration, 0.10], [m.stamina, 0.12],
        [m.tackling, 0.12], [m.marking, 0.10], [m.positioning, 0.10],
        [m.crossing, 0.10], [m.passing, 0.08], [m.workRate, 0.08], [m.anticipation, 0.08],
      ]);
      break;
    case 'DM':
      raw = wAvg([
        [m.tackling, 0.14], [m.marking, 0.10], [m.positioning, 0.14],
        [m.passing, 0.14], [m.decisions, 0.10], [m.composure, 0.10],
        [m.anticipation, 0.08], [m.workRate, 0.08], [m.stamina, 0.06], [m.strength, 0.06],
      ]);
      break;
    case 'CM':
      raw = wAvg([
        [m.passing, 0.16], [m.vision, 0.14], [m.firstTouch, 0.12],
        [m.decisions, 0.10], [m.composure, 0.10], [m.stamina, 0.10],
        [m.workRate, 0.08], [m.dribbling, 0.08], [m.tackling, 0.06], [m.teamwork, 0.06],
      ]);
      break;
    case 'AM':
      raw = wAvg([
        [m.vision, 0.16], [m.passing, 0.14], [m.dribbling, 0.14],
        [m.firstTouch, 0.12], [m.decisions, 0.10], [m.composure, 0.08],
        [m.flair, 0.08], [m.finishing, 0.08], [m.offTheBall, 0.05], [m.acceleration, 0.05],
      ]);
      break;
    case 'LW':
    case 'RW':
      raw = wAvg([
        [m.pace, 0.14], [m.acceleration, 0.12], [m.dribbling, 0.16],
        [m.firstTouch, 0.10], [m.crossing, 0.10], [m.finishing, 0.10],
        [m.offTheBall, 0.08], [m.agility, 0.08], [m.passing, 0.06], [m.flair, 0.06],
      ]);
      break;
    case 'ST':
      raw = wAvg([
        [m.finishing, 0.22], [m.offTheBall, 0.14], [m.composure, 0.12],
        [m.firstTouch, 0.10], [m.acceleration, 0.08], [m.pace, 0.08],
        [m.heading, 0.08], [m.dribbling, 0.06], [m.strength, 0.06], [m.anticipation, 0.06],
      ]);
      break;
  }
  return Math.max(40, Math.min(99, Math.round(raw)));
}

/** Computes rich, deterministic 31+ attribute FM-style breakdown from shared getPlayerDetailedAttributeMap. */
export function getDetailedAttributeGroups(player: Player): DetailedAttributeGroups {
  const m = getPlayerDetailedAttributeMap(player);

  const technical = [
    { label: 'Finishing', value: m.finishing },
    { label: 'Long Shots', value: m.longShots },
    { label: 'Free Kicks', value: m.freeKicks },
    { label: 'Penalties', value: m.penalties },
    { label: 'Passing', value: m.passing },
    { label: 'Crossing', value: m.crossing },
    { label: 'First Touch', value: m.firstTouch },
    { label: 'Dribbling', value: m.dribbling },
    { label: 'Tackling', value: m.tackling },
    { label: 'Marking', value: m.marking },
    { label: 'Heading', value: m.heading },
  ];

  const mental = [
    { label: 'Vision', value: m.vision },
    { label: 'Decisions', value: m.decisions },
    { label: 'Composure', value: m.composure },
    { label: 'Off the Ball', value: m.offTheBall },
    { label: 'Positioning', value: m.positioning },
    { label: 'Work Rate', value: m.workRate },
    { label: 'Anticipation', value: m.anticipation },
    { label: 'Flair', value: m.flair },
    { label: 'Aggression', value: m.aggression },
    { label: 'Teamwork', value: m.teamwork },
    { label: 'Determination', value: m.determination },
    { label: 'Leadership', value: m.leadership },
  ];

  const physical = [
    { label: 'Pace', value: m.pace },
    { label: 'Acceleration', value: m.acceleration },
    { label: 'Stamina', value: m.stamina },
    { label: 'Strength', value: m.strength },
    { label: 'Jumping', value: m.jumping },
    { label: 'Agility', value: m.agility },
    { label: 'Balance', value: m.balance },
    { label: 'Natural Fitness', value: m.naturalFitness },
  ];

  const goalkeeping = player.position === 'GK' && m.reflexes !== undefined
    ? [
        { label: 'Reflexes', value: m.reflexes },
        { label: 'Handling', value: m.handling ?? player.overall },
        { label: 'One on Ones', value: m.oneOnOnes ?? player.overall },
        { label: 'Distribution', value: m.distribution ?? player.overall },
        { label: 'Command of Area', value: m.commandOfArea ?? player.overall },
        { label: 'Kicking', value: m.kicking ?? player.overall },
      ]
    : undefined;

  return { technical, mental, physical, goalkeeping };
}

/** Returns the 5–6 signature attribute labels highlighted for a player's tactical role. */
export function getRoleKeyAttributes(role?: string): string[] {
  switch (role) {
    // Goalkeepers
    case 'Sweeper Keeper': return ['Reflexes', 'One on Ones', 'Distribution', 'Anticipation', 'Decisions', 'Acceleration'];
    case 'Shot Stopper': return ['Reflexes', 'Handling', 'One on Ones', 'Command of Area', 'Positioning', 'Composure'];
    case 'Libero Keeper': return ['Distribution', 'Kicking', 'Passing', 'Vision', 'One on Ones', 'Composure'];
    // Centre-Backs
    case 'Central Defender': return ['Tackling', 'Marking', 'Heading', 'Positioning', 'Strength', 'Jumping'];
    case 'Ball-Playing Defender': return ['Passing', 'First Touch', 'Vision', 'Composure', 'Tackling', 'Positioning'];
    case 'Stopper': return ['Tackling', 'Aggression', 'Strength', 'Heading', 'Jumping', 'Anticipation'];
    case 'Cover Defender': return ['Positioning', 'Anticipation', 'Pace', 'Acceleration', 'Decisions', 'Marking'];
    case 'No-Nonsense Centre-Back': return ['Tackling', 'Heading', 'Strength', 'Jumping', 'Marking', 'Aggression'];
    case 'Libero': return ['Passing', 'Dribbling', 'Vision', 'Decisions', 'Tackling', 'Positioning'];
    // Full-Backs / Wing-Backs
    case 'Full-Back': return ['Tackling', 'Marking', 'Positioning', 'Pace', 'Stamina', 'Crossing'];
    case 'Wing-Back': return ['Crossing', 'Pace', 'Acceleration', 'Stamina', 'Dribbling', 'Work Rate'];
    case 'Complete Wing-Back': return ['Crossing', 'Dribbling', 'Pace', 'Stamina', 'Off the Ball', 'Tackling'];
    case 'Inverted Full-Back': return ['Tackling', 'Positioning', 'Passing', 'Decisions', 'Strength', 'Composure'];
    case 'Inverted Wing-Back': return ['Passing', 'Vision', 'First Touch', 'Decisions', 'Stamina', 'Tackling'];
    // Defensive Midfielders
    case 'Anchor': return ['Positioning', 'Tackling', 'Marking', 'Decisions', 'Composure', 'Strength'];
    case 'Half-Back': return ['Positioning', 'Tackling', 'Passing', 'Composure', 'Decisions', 'Heading'];
    case 'Deep-Lying Playmaker': return ['Passing', 'Vision', 'First Touch', 'Decisions', 'Composure', 'Teamwork'];
    case 'Regista': return ['Passing', 'Vision', 'Flair', 'First Touch', 'Decisions', 'Composure'];
    case 'Ball-Winning Midfielder': return ['Tackling', 'Aggression', 'Work Rate', 'Stamina', 'Anticipation', 'Strength'];
    case 'Segundo Volante': return ['Stamina', 'Work Rate', 'Long Shots', 'Off the Ball', 'Tackling', 'Pace'];
    // Central Midfielders
    case 'Box-to-Box': return ['Stamina', 'Work Rate', 'Passing', 'Tackling', 'Off the Ball', 'Decisions'];
    case 'Mezzala': return ['Dribbling', 'Passing', 'Vision', 'Off the Ball', 'Acceleration', 'Long Shots'];
    case 'Carrilero': return ['Stamina', 'Work Rate', 'Passing', 'Positioning', 'Teamwork', 'Decisions'];
    case 'Roaming Playmaker': return ['Passing', 'Vision', 'Dribbling', 'Stamina', 'Decisions', 'First Touch'];
    // Attacking Midfielders
    case 'Advanced Playmaker': return ['Passing', 'Vision', 'Decisions', 'First Touch', 'Flair', 'Dribbling'];
    case 'Shadow Striker': return ['Finishing', 'Off the Ball', 'Acceleration', 'Composure', 'First Touch', 'Anticipation'];
    case 'Trequartista': return ['Flair', 'Vision', 'Dribbling', 'First Touch', 'Passing', 'Off the Ball'];
    case 'Enganche': return ['Passing', 'Vision', 'First Touch', 'Composure', 'Decisions', 'Flair'];
    // Wingers / Wide Forwards
    case 'Winger': return ['Crossing', 'Dribbling', 'Pace', 'Acceleration', 'Agility', 'First Touch'];
    case 'Inverted Winger': return ['Dribbling', 'Passing', 'Acceleration', 'Agility', 'Finishing', 'Vision'];
    case 'Inside Forward': return ['Finishing', 'Dribbling', 'Acceleration', 'Off the Ball', 'Composure', 'Agility'];
    case 'Raumdeuter': return ['Off the Ball', 'Anticipation', 'Finishing', 'Composure', 'Decisions', 'Acceleration'];
    case 'Wide Playmaker': return ['Passing', 'Vision', 'Crossing', 'First Touch', 'Decisions', 'Flair'];
    case 'Defensive Winger': return ['Work Rate', 'Stamina', 'Crossing', 'Tackling', 'Pace', 'Teamwork'];
    case 'Wide Target Forward': return ['Heading', 'Jumping', 'Strength', 'Off the Ball', 'Finishing', 'Balance'];
    // Strikers
    case 'Complete Forward': return ['Finishing', 'First Touch', 'Dribbling', 'Off the Ball', 'Strength', 'Composure'];
    case 'Poacher': return ['Finishing', 'Off the Ball', 'Anticipation', 'Composure', 'Acceleration', 'First Touch'];
    case 'Target Forward': return ['Heading', 'Strength', 'Jumping', 'Balance', 'First Touch', 'Finishing'];
    case 'False 9': return ['Passing', 'Vision', 'First Touch', 'Dribbling', 'Decisions', 'Off the Ball'];
    case 'Deep-Lying Forward': return ['First Touch', 'Passing', 'Finishing', 'Composure', 'Vision', 'Strength'];
    case 'Pressing Forward': return ['Work Rate', 'Stamina', 'Aggression', 'Finishing', 'Pace', 'Anticipation'];
    default: return ['Passing', 'Vision', 'Decisions', 'First Touch', 'Composure'];
  }
}

export function getTraitGoalMultiplier(player: Player): number {
  let mult = 1.0;
  for (const t of player.traits) {
    const def = PLAYER_TRAITS[t];
    if (def?.goalWeight) mult *= def.goalWeight;
  }
  return mult;
}

export function getTraitAssistMultiplier(player: Player): number {
  let mult = 1.0;
  for (const t of player.traits) {
    const def = PLAYER_TRAITS[t];
    if (def?.assistWeight) mult *= def.assistWeight;
  }
  return mult;
}

export function getTraitRatingBonus(player: Player, isBigMatch = false): number {
  let bonus = 0;
  for (const t of player.traits) {
    const def = PLAYER_TRAITS[t];
    if (!def) continue;
    bonus += def.ratingBonus ?? 0;
    if (isBigMatch && def.bigGameBonus) bonus += def.bigGameBonus;
  }
  if (isBigMatch && player.personality) {
    bonus += PLAYER_PERSONALITIES[player.personality]?.bigMatchDelta ?? 0;
  }
  return bonus;
}

export function getTraitStaminaMultiplier(traits: PlayerTrait[] = []): number {
  let mult = 1.0;
  for (const t of traits) {
    const def = PLAYER_TRAITS[t];
    if (def?.staminaMult) mult = Math.min(mult, def.staminaMult);
  }
  return mult;
}

export function getTraitSpeedMultiplier(traits: PlayerTrait[] = []): number {
  let mult = 1.0;
  for (const t of traits) {
    const def = PLAYER_TRAITS[t];
    if (def?.speedMult) mult = Math.max(mult, def.speedMult);
  }
  if (traits.includes('Speed Merchant')) mult = Math.max(mult, 1.09);
  return mult;
}

export function getTraitPressBonus(traits: PlayerTrait[] = []): number {
  let bonus = 0;
  for (const t of traits) {
    const def = PLAYER_TRAITS[t];
    if (def?.pressBonus) bonus += def.pressBonus;
  }
  return bonus;
}

// Keep unused reference silenced cleanly
export const _ATTACKER_POSITIONS = ATTACKERS;
export const _MIDFIELDER_POSITIONS = MIDFIELDERS;
