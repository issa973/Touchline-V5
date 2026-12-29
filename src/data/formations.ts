import type {
  DefensiveLine,
  FormationId,
  IndividualPlayerInstructions,
  Mentality,
  PassingStyle,
  Player,
  PlayerRole,
  Position,
  PositionGroup,
  Pressing,
  SetPieceFocus,
  TacticalPresetId,
  TacticalSliders,
  TeamWidth,
  Tempo,
  TransitionStyle,
} from '../types/game';

export interface FormationSlot {
  index: number;
  position: Position;
  group: PositionGroup;
  x: number; // 0-100 left-to-right on SVG pitch
  y: number; // 0-100 top (attack) to bottom (GK)
  defaultRole: PlayerRole;
  allowedRoles: PlayerRole[];
}

export interface FormationDef {
  id: FormationId;
  label: string;
  shortLabel: string;
  category: '4-Back' | '3-Back' | '5-Back';
  summary: string;
  slots: FormationSlot[];
}

export const DEFAULT_INDIVIDUAL_INSTRUCTIONS: IndividualPlayerInstructions = {
  shooting: 'balanced',
  passingRisk: 'balanced',
  pressing: 'balanced',
  tackling: 'balanced',
  movement: 'balanced',
  flankBehavior: 'balanced',
  forwardRuns: 'balanced',
};

export const DEFAULT_TACTICAL_SLIDERS: TacticalSliders = {
  mentality: 62,
  tempo: 58,
  passingDirectness: 44,
  pressing: 68,
  defensiveLine: 64,
  width: 55,
  creativeFreedom: 55,
  timeWasting: 22,
};

export interface TacticalPresetDef {
  id: TacticalPresetId;
  name: string;
  shortTag: string;
  summary: string;
  strengths: string;
  risks: string;
  idealFor: string;
  formation: FormationId;
  mentality: Mentality;
  passing: PassingStyle;
  tempo: Tempo;
  pressing: Pressing;
  defensiveLine: DefensiveLine;
  width: TeamWidth;
  transition: TransitionStyle;
  setPieceFocus: SetPieceFocus;
  sliders: TacticalSliders;
  requirements: {
    passing: number;
    composure: number;
    pace: number;
    physical: number;
    defending: number;
    vision: number;
  };
}

export const TACTICAL_PRESETS: TacticalPresetDef[] = [
  {
    id: 'gegenpress',
    name: 'Gegenpress',
    shortTag: 'PRESS',
    summary: 'Swarm the ball carrier for 5 seconds after losing possession with a fierce high line and rapid vertical breaks.',
    strengths: 'High turnovers · Box suffocation · Shot volume',
    risks: 'Brutal stamina drain · Vulnerable after 65\' · Fouls',
    idealFor: 'High-workrate, athletic squads',
    formation: '4-3-3',
    mentality: 'Positive',
    passing: 'Mixed',
    tempo: 'High',
    pressing: 'Gegenpress',
    defensiveLine: 'High',
    width: 'Balanced',
    transition: 'Counter-Attack',
    setPieceFocus: 'Near Post',
    sliders: {
      mentality: 74,
      tempo: 86,
      passingDirectness: 48,
      pressing: 96,
      defensiveLine: 86,
      width: 56,
      creativeFreedom: 58,
      timeWasting: 8,
    },
    requirements: { passing: 72, composure: 70, pace: 77, physical: 78, defending: 70, vision: 70 },
  },
  {
    id: 'tiki-taka',
    name: 'Tiki-Taka',
    shortTag: 'POSS',
    summary: 'Constant short passing triangles, sweeper-keeper build-up, patient probing, and immediate spatial compression.',
    strengths: 'Total ball control · Tireless opponents · Low shots conceded',
    risks: 'Severe error risk if squad lacks passing/composure',
    idealFor: 'Elite technical, press-resistant squads',
    formation: '4-3-3-dm',
    mentality: 'Positive',
    passing: 'Short',
    tempo: 'Low',
    pressing: 'High Press',
    defensiveLine: 'High',
    width: 'Narrow',
    transition: 'Hold Shape',
    setPieceFocus: 'Short Routines',
    sliders: {
      mentality: 66,
      tempo: 26,
      passingDirectness: 10,
      pressing: 74,
      defensiveLine: 82,
      width: 30,
      creativeFreedom: 82,
      timeWasting: 14,
    },
    requirements: { passing: 81, composure: 80, pace: 68, physical: 66, defending: 68, vision: 80 },
  },
  {
    id: 'vertical-tiki-taka',
    name: 'Vertical Tiki-Taka',
    shortTag: 'VERT',
    summary: 'Shorter combinations played faster through the central half-spaces with aggressive line-breaking passes.',
    strengths: 'Razor-sharp central progression · High xG quality',
    risks: 'Exposed central turnovers vs mid-blocks',
    idealFor: 'Technical midfielders with sharp runners',
    formation: '4-2-3-1-narrow',
    mentality: 'Positive',
    passing: 'Short',
    tempo: 'Standard',
    pressing: 'High Press',
    defensiveLine: 'High',
    width: 'Narrow',
    transition: 'Counter-Attack',
    setPieceFocus: 'Short Routines',
    sliders: {
      mentality: 70,
      tempo: 66,
      passingDirectness: 22,
      pressing: 78,
      defensiveLine: 76,
      width: 34,
      creativeFreedom: 74,
      timeWasting: 10,
    },
    requirements: { passing: 78, composure: 76, pace: 73, physical: 68, defending: 66, vision: 78 },
  },
  {
    id: 'control-possession',
    name: 'Control Possession',
    shortTag: 'CTRL',
    summary: 'Calm, structured positional play recycling possession into wide channels until a clean opening appears.',
    strengths: 'Reliable balance · Strong defensive rest-structure',
    risks: 'Can feel sterile against stubborn parked buses',
    idealFor: 'Balanced top-half sides',
    formation: '4-2-3-1',
    mentality: 'Balanced',
    passing: 'Short',
    tempo: 'Standard',
    pressing: 'Mid Block',
    defensiveLine: 'Standard',
    width: 'Balanced',
    transition: 'Hold Shape',
    setPieceFocus: 'Balanced',
    sliders: {
      mentality: 58,
      tempo: 46,
      passingDirectness: 30,
      pressing: 58,
      defensiveLine: 60,
      width: 58,
      creativeFreedom: 60,
      timeWasting: 24,
    },
    requirements: { passing: 74, composure: 72, pace: 68, physical: 67, defending: 68, vision: 72 },
  },
  {
    id: 'wing-play',
    name: 'Wing Overload',
    shortTag: 'WIDE',
    summary: 'Stretch defences touchline to touchline with overlapping wing-backs, diagonal switches, and whipped crosses.',
    strengths: 'Crossing volume · Flank 2v1s · Aerial box threat',
    risks: 'Exposed central channels on turnovers',
    idealFor: 'Rapid wingers, energetic fullbacks, target striker',
    formation: '3-5-2',
    mentality: 'Positive',
    passing: 'Direct',
    tempo: 'Standard',
    pressing: 'High Press',
    defensiveLine: 'Standard',
    width: 'Wide',
    transition: 'Balanced',
    setPieceFocus: 'Far Post',
    sliders: {
      mentality: 66,
      tempo: 64,
      passingDirectness: 60,
      pressing: 64,
      defensiveLine: 56,
      width: 94,
      creativeFreedom: 50,
      timeWasting: 16,
    },
    requirements: { passing: 67, composure: 65, pace: 74, physical: 73, defending: 66, vision: 65 },
  },
  {
    id: 'route-one',
    name: 'Route One',
    shortTag: 'LONG',
    summary: 'Skip the press completely with early lofted balls over the top, aerial flick-ons, and second-ball battles.',
    strengths: 'Zero own-third build-up errors · Punishes high lines',
    risks: 'Low possession · Heavy reliance on physical duels',
    idealFor: 'Lower-league & physical direct squads',
    formation: '4-4-2',
    mentality: 'Cautious',
    passing: 'Direct',
    tempo: 'High',
    pressing: 'Mid Block',
    defensiveLine: 'Deep',
    width: 'Balanced',
    transition: 'Counter-Attack',
    setPieceFocus: 'Far Post',
    sliders: {
      mentality: 40,
      tempo: 82,
      passingDirectness: 96,
      pressing: 40,
      defensiveLine: 28,
      width: 48,
      creativeFreedom: 24,
      timeWasting: 44,
    },
    requirements: { passing: 56, composure: 58, pace: 68, physical: 72, defending: 65, vision: 56 },
  },
  {
    id: 'direct-counter',
    name: 'Direct Counter',
    shortTag: 'CNTR',
    summary: 'Hold a tight mid-low block to lure the opponent forward, then trigger lethal vertical passes into space.',
    strengths: 'Devastating transitions · Very low stamina drain',
    risks: 'Surrenders territory and sustained pressure',
    idealFor: 'Underdogs with blistering pace up front',
    formation: '5-3-2',
    mentality: 'Cautious',
    passing: 'Direct',
    tempo: 'High',
    pressing: 'Mid Block',
    defensiveLine: 'Deep',
    width: 'Balanced',
    transition: 'Counter-Attack',
    setPieceFocus: 'Far Post',
    sliders: {
      mentality: 36,
      tempo: 80,
      passingDirectness: 84,
      pressing: 42,
      defensiveLine: 24,
      width: 52,
      creativeFreedom: 40,
      timeWasting: 42,
    },
    requirements: { passing: 62, composure: 64, pace: 75, physical: 70, defending: 68, vision: 62 },
  },
  {
    id: 'fluid-counter',
    name: 'Fluid Counter-Attack',
    shortTag: 'FLUID',
    summary: 'Structured mid-block trap springing fast, intricate 2-touch vertical combinations through wingers and ten.',
    strengths: 'High-quality counter xG · Unpredictable runs',
    risks: 'Needs composure and quick decision-makers',
    idealFor: 'Dynamic mid-table & top-tier transitional teams',
    formation: '3-4-2-1',
    mentality: 'Balanced',
    passing: 'Mixed',
    tempo: 'High',
    pressing: 'Mid Block',
    defensiveLine: 'Standard',
    width: 'Balanced',
    transition: 'Counter-Attack',
    setPieceFocus: 'Near Post',
    sliders: {
      mentality: 52,
      tempo: 78,
      passingDirectness: 58,
      pressing: 56,
      defensiveLine: 44,
      width: 62,
      creativeFreedom: 68,
      timeWasting: 24,
    },
    requirements: { passing: 70, composure: 70, pace: 76, physical: 70, defending: 68, vision: 70 },
  },
  {
    id: 'catenaccio',
    name: 'Catenaccio',
    shortTag: 'LOCK',
    summary: 'Italian steel: sweeping back-five protection, ultra-disciplined marking, and clinical isolated counter-punches.',
    strengths: 'Maximum defensive security · Minimal fouls',
    risks: 'Rarely dominates possession or shot count',
    idealFor: 'Resilient defenders facing superior rivals',
    formation: '5-4-1',
    mentality: 'Defensive',
    passing: 'Direct',
    tempo: 'Low',
    pressing: 'Low Block',
    defensiveLine: 'Deep',
    width: 'Narrow',
    transition: 'Counter-Attack',
    setPieceFocus: 'Near Post',
    sliders: {
      mentality: 20,
      tempo: 32,
      passingDirectness: 76,
      pressing: 22,
      defensiveLine: 14,
      width: 24,
      creativeFreedom: 20,
      timeWasting: 72,
    },
    requirements: { passing: 58, composure: 65, pace: 64, physical: 70, defending: 74, vision: 58 },
  },
  {
    id: 'low-block',
    name: 'Compact Low Block',
    shortTag: 'BUS',
    summary: 'Twin rigid banks of four and five sealing every central seam, killing match rhythm, and grinding results.',
    strengths: 'Suffocates space · Protects narrow leads',
    risks: 'Very low xG · Heavy territorial pressure',
    idealFor: 'Newly promoted or survival-battle clubs',
    formation: '4-1-4-1',
    mentality: 'Defensive',
    passing: 'Direct',
    tempo: 'Low',
    pressing: 'Low Block',
    defensiveLine: 'Deep',
    width: 'Narrow',
    transition: 'Hold Shape',
    setPieceFocus: 'Near Post',
    sliders: {
      mentality: 16,
      tempo: 28,
      passingDirectness: 80,
      pressing: 18,
      defensiveLine: 16,
      width: 26,
      creativeFreedom: 20,
      timeWasting: 82,
    },
    requirements: { passing: 56, composure: 60, pace: 62, physical: 69, defending: 70, vision: 56 },
  },
  {
    id: 'total-attack',
    name: 'Total Attack Blitz',
    shortTag: 'BLITZ',
    summary: 'Push 6–7 players into the opposition half with extreme tempo, offside-trap line, and relentless wave attacks.',
    strengths: 'Peak shots & xG · Overwhelms passive teams',
    risks: 'Huge spaces behind · Extreme fatigue & cards',
    idealFor: 'Superclubs chasing goals at all costs',
    formation: '4-2-4',
    mentality: 'Attacking',
    passing: 'Short',
    tempo: 'High',
    pressing: 'Gegenpress',
    defensiveLine: 'High',
    width: 'Wide',
    transition: 'Counter-Attack',
    setPieceFocus: 'Far Post',
    sliders: {
      mentality: 95,
      tempo: 92,
      passingDirectness: 38,
      pressing: 92,
      defensiveLine: 94,
      width: 88,
      creativeFreedom: 90,
      timeWasting: 4,
    },
    requirements: { passing: 77, composure: 74, pace: 78, physical: 77, defending: 72, vision: 75 },
  },
];

export function evaluatePresetFit(
  players: Player[],
  preset: TacticalPresetDef,
): { fitPct: number; errorRisk: number; weakestTrait: string } {
  const active = players.filter((p) => !p.isYouthProspect).sort((a, b) => b.overall - a.overall).slice(0, 14);
  if (active.length === 0) return { fitPct: 70, errorRisk: 25, weakestTrait: 'None' };
  const avg = (k: keyof Player['attributes']) => active.reduce((acc, p) => acc + p.attributes[k], 0) / active.length;
  const stats = {
    Passing: avg('passing') - preset.requirements.passing,
    Composure: avg('composure') - preset.requirements.composure,
    Pace: avg('pace') - preset.requirements.pace,
    Physical: avg('physical') - preset.requirements.physical,
    Defending: avg('defending') - preset.requirements.defending,
    Vision: avg('vision') - preset.requirements.vision,
  };
  let deficit = 0;
  let bonus = 0;
  let weakest = 'None';
  let worstDiff = 99;
  for (const [label, diff] of Object.entries(stats)) {
    if (diff < worstDiff) {
      worstDiff = diff;
      weakest = label;
    }
    if (diff < 0) deficit += Math.abs(diff);
    else bonus += Math.min(8, diff * 0.45);
  }
  const fitPct = Math.round(Math.max(38, Math.min(99, 86 - deficit * 1.15 + bonus * 0.35)));
  const tacticalDemand = (preset.sliders.pressing >= 78 ? 14 : 0) + (preset.sliders.passingDirectness <= 26 ? 18 : 0) + (preset.sliders.defensiveLine >= 78 ? 12 : 0);
  const errorRisk = Math.round(Math.max(8, Math.min(92, 16 + tacticalDemand + Math.max(0, deficit * 0.95) - bonus * 0.45)));
  return { fitPct, errorRisk, weakestTrait: worstDiff < -3 ? weakest : 'None' };
}

export function deriveLabelsFromSliders(sliders: TacticalSliders): {
  mentality: Mentality;
  tempo: Tempo;
  passing: PassingStyle;
  pressing: Pressing;
  defensiveLine: DefensiveLine;
  width: TeamWidth;
} {
  return {
    mentality:
      sliders.mentality < 22 ? 'Defensive' :
      sliders.mentality < 42 ? 'Cautious' :
      sliders.mentality < 60 ? 'Balanced' :
      sliders.mentality < 80 ? 'Positive' : 'Attacking',
    tempo:
      sliders.tempo < 36 ? 'Low' :
      sliders.tempo < 68 ? 'Standard' : 'High',
    passing:
      sliders.passingDirectness < 36 ? 'Short' :
      sliders.passingDirectness < 66 ? 'Mixed' : 'Direct',
    pressing:
      sliders.pressing < 28 ? 'Low Block' :
      sliders.pressing < 54 ? 'Mid Block' :
      sliders.pressing < 78 ? 'High Press' : 'Gegenpress',
    defensiveLine:
      sliders.defensiveLine < 35 ? 'Deep' :
      sliders.defensiveLine < 68 ? 'Standard' : 'High',
    width:
      sliders.width < 36 ? 'Narrow' :
      sliders.width < 68 ? 'Balanced' : 'Wide',
  };
}

export const POSITION_GROUP: Record<Position, PositionGroup> = {
  GK: 'GK',
  CB: 'DEF',
  LB: 'DEF',
  RB: 'DEF',
  DM: 'MID',
  CM: 'MID',
  AM: 'MID',
  LW: 'FWD',
  RW: 'FWD',
  ST: 'FWD',
};

export interface RoleModifierDef {
  attack: number;
  midfield: number;
  defense: number;
  stamina: number;
  label: string;
  inPossession: string;
  outOfPossession: string;
  shortTag: string;
}

export const ROLE_MODIFIERS: Record<PlayerRole, RoleModifierDef> = {
  // Goalkeepers
  'Sweeper Keeper': {
    attack: 0.4, midfield: 0.6, defense: 0.85, stamina: 0.2, shortTag: 'SK',
    label: 'High starting line, initiates build-up',
    inPossession: 'Acts as an extra short passing option outside the six-yard box.',
    outOfPossession: 'Rushes off the line to sweep through-balls behind high lines.',
  },
  'Shot Stopper': {
    attack: 0.0, midfield: 0.1, defense: 1.0, stamina: 0.0, shortTag: 'GK',
    label: 'Conservative positioning, focus on saves',
    inPossession: 'Plays safe, low-risk clearances or direct long kicks.',
    outOfPossession: 'Holds goal line tightly to prioritize reflex saves.',
  },
  'Libero Keeper': {
    attack: 0.5, midfield: 0.8, defense: 0.75, stamina: 0.3, shortTag: 'LK',
    label: 'Ultra-aggressive distributor & sweeper',
    inPossession: 'Pushes near edge of box to launch vertical switches & diagonals.',
    outOfPossession: 'Steps far upfield to break counter-attacks early.',
  },
  // Centre-Backs
  'Central Defender': {
    attack: 0.05, midfield: 0.35, defense: 0.98, stamina: 0.3, shortTag: 'CD',
    label: 'Balanced, disciplined central defending',
    inPossession: 'Plays simple, reliable passes to midfielders and full-backs.',
    outOfPossession: 'Holds a flat line, marks tightly, and clears cleanly.',
  },
  'Ball-Playing Defender': {
    attack: 0.3, midfield: 0.85, defense: 0.75, stamina: 0.3, shortTag: 'BPD',
    label: 'Breaks first press with forward passes',
    inPossession: 'Carries ball forward and hits line-breaking vertical balls.',
    outOfPossession: 'Maintains defensive shape and anticipates interceptions.',
  },
  'Stopper': {
    attack: 0.05, midfield: 0.25, defense: 1.0, stamina: 0.45, shortTag: 'STP',
    label: 'Aggressive stepping out into duels',
    inPossession: 'Recycles possession quickly after regaining the ball.',
    outOfPossession: 'Charges out to engage strikers early and win aerial duels.',
  },
  'Cover Defender': {
    attack: 0.0, midfield: 0.2, defense: 1.0, stamina: 0.25, shortTag: 'COV',
    label: 'Deep sweeper guarding space in behind',
    inPossession: 'Offers a calm safety-valve option behind the back line.',
    outOfPossession: 'Drops slightly deeper to mop up runs behind stoppers.',
  },
  'No-Nonsense Centre-Back': {
    attack: 0.0, midfield: 0.05, defense: 1.0, stamina: 0.35, shortTag: 'NCB',
    label: 'Zero-risk clearing, pure box defending',
    inPossession: 'Immediately clears danger long — never dribbles under pressure.',
    outOfPossession: 'Physical man-marking and aerial dominance in the box.',
  },
  'Libero': {
    attack: 0.45, midfield: 0.95, defense: 0.7, stamina: 0.65, shortTag: 'LIB',
    label: 'Steps into midfield pivot on the ball',
    inPossession: 'Advances into DM zone to form a box midfield overload.',
    outOfPossession: 'Drops back into the centre-back line to protect central space.',
  },
  // Full-Backs & Wing-Backs
  'Full-Back': {
    attack: 0.4, midfield: 0.4, defense: 0.9, stamina: 0.5, shortTag: 'FB',
    label: 'Balanced flank support and recovery',
    inPossession: 'Supports wingers cautiously with safe overlaps.',
    outOfPossession: 'Locks down the flank and tracks opposition wingers.',
  },
  'Wing-Back': {
    attack: 0.8, midfield: 0.6, defense: 0.5, stamina: 0.9, shortTag: 'WB',
    label: 'Overlaps high to stretch defensive block',
    inPossession: 'Bombs up the touchline to whip crosses and create 2v1s.',
    outOfPossession: 'Recovers fast to form a compact back four or five.',
  },
  'Complete Wing-Back': {
    attack: 0.95, midfield: 0.75, defense: 0.35, stamina: 1.0, shortTag: 'CWB',
    label: 'Relentless attacking touchline runner',
    inPossession: 'Dominates the entire flank, overlapping and cutting inside.',
    outOfPossession: 'Slower recovery — needs midfield cover during transitions.',
  },
  'Inverted Full-Back': {
    attack: 0.2, midfield: 0.55, defense: 0.95, stamina: 0.45, shortTag: 'IFB',
    label: 'Tucks inside to form a back three',
    inPossession: 'Moves narrow beside CBs to create a secure 3-2 rest defence.',
    outOfPossession: 'Widens back to traditional full-back marking position.',
  },
  'Inverted Wing-Back': {
    attack: 0.45, midfield: 0.98, defense: 0.6, stamina: 0.75, shortTag: 'IWB',
    label: 'Inverts into central midfield pivot',
    inPossession: 'Drifts inward next to DM to overload the centre and dictate play.',
    outOfPossession: 'Sprints back to defend the wide defensive channel.',
  },
  // Defensive Midfielders
  'Anchor': {
    attack: 0.0, midfield: 0.6, defense: 1.0, stamina: 0.4, shortTag: 'ANC',
    label: 'Screens center-backs and recycles',
    inPossession: 'Stays strictly central and keeps possession simple.',
    outOfPossession: 'Sits right in front of CBs plugging every passing lane.',
  },
  'Half-Back': {
    attack: 0.05, midfield: 0.55, defense: 1.0, stamina: 0.45, shortTag: 'HB',
    label: 'Drops between CBs in build-up phase',
    inPossession: 'Splits the two centre-backs so full-backs can push ultra-high.',
    outOfPossession: 'Steps back into holding midfield to screen counter-attacks.',
  },
  'Deep-Lying Playmaker': {
    attack: 0.5, midfield: 1.0, defense: 0.5, stamina: 0.4, shortTag: 'DLP',
    label: 'Dictates tempo from deep central pockets',
    inPossession: 'Pings long diagonal switches and incisive vertical passes.',
    outOfPossession: 'Holds central zone, relying on interceptions rather than chases.',
  },
  'Regista': {
    attack: 0.68, midfield: 1.0, defense: 0.3, stamina: 0.55, shortTag: 'REG',
    label: 'Aggressive free-roaming deep orchestrator',
    inPossession: 'Constantly demands the ball anywhere to unlock defences.',
    outOfPossession: 'Minimal tracking — needs disciplined partners alongside.',
  },
  'Ball-Winning Midfielder': {
    attack: 0.2, midfield: 0.75, defense: 0.98, stamina: 0.95, shortTag: 'BWM',
    label: 'Relentless presser & aggressive tackler',
    inPossession: 'Quick, safe lay-offs to nearby creative teammates.',
    outOfPossession: 'Hunts ball carriers across the pitch to force turnovers.',
  },
  'Segundo Volante': {
    attack: 0.82, midfield: 0.85, defense: 0.55, stamina: 0.98, shortTag: 'SV',
    label: 'Dynamic double-pivot late box runner',
    inPossession: 'Bursts past the midfield line into the penalty box to finish.',
    outOfPossession: 'Drops beside the anchor to shield the central seam.',
  },
  // Central Midfielders
  'Box-to-Box': {
    attack: 0.7, midfield: 0.9, defense: 0.7, stamina: 1.0, shortTag: 'BBM',
    label: 'Relentless vertical transitions both ways',
    inPossession: 'Arrives late on the edge of the box for cut-backs and shots.',
    outOfPossession: 'Tracks back deep to assist full-backs and centre-backs.',
  },
  'Mezzala': {
    attack: 0.82, midfield: 0.8, defense: 0.32, stamina: 0.82, shortTag: 'MEZ',
    label: 'Drifts into half-spaces to overload wings',
    inPossession: 'Pushes wide-left or wide-right into the channel to link wingers.',
    outOfPossession: 'Moderately tracks inside while staying ready to counter.',
  },
  'Carrilero': {
    attack: 0.35, midfield: 0.9, defense: 0.82, stamina: 0.88, shortTag: 'CAR',
    label: 'Lateral shuttler covering the flanks',
    inPossession: 'Links central play with wide channels to recycle smoothly.',
    outOfPossession: 'Shifts sideways toward the ball side to stop flank overloads.',
  },
  'Roaming Playmaker': {
    attack: 0.72, midfield: 1.0, defense: 0.48, stamina: 0.98, shortTag: 'RPM',
    label: 'Tireless creative engine across the pitch',
    inPossession: 'Floats horizontally and vertically demanding the ball constantly.',
    outOfPossession: 'Presses actively and works back to win second balls.',
  },
  // Attacking Midfielders
  'Advanced Playmaker': {
    attack: 0.9, midfield: 0.85, defense: 0.12, stamina: 0.5, shortTag: 'AP',
    label: 'Unlocks tight lines with final balls',
    inPossession: 'Operates between the lines threading killer through-balls.',
    outOfPossession: 'Screens the opposition pivot lightly while conserving energy.',
  },
  'Shadow Striker': {
    attack: 1.0, midfield: 0.48, defense: 0.2, stamina: 0.72, shortTag: 'SS',
    label: 'Makes late surges into the penalty box',
    inPossession: 'Crashes past the #9 to become the team’s primary box finisher.',
    outOfPossession: 'Presses opposition defensive midfielders aggressively.',
  },
  'Trequartista': {
    attack: 1.0, midfield: 0.78, defense: 0.0, stamina: 0.38, shortTag: 'TREQ',
    label: 'Luxury genius with total roaming freedom',
    inPossession: 'Drifts anywhere to find pockets, dribble, create, and strike.',
    outOfPossession: 'Stays high waiting for the counter — virtually no tracking.',
  },
  'Enganche': {
    attack: 0.88, midfield: 0.92, defense: 0.05, stamina: 0.32, shortTag: 'ENG',
    label: 'Stationary central #10 creative hub',
    inPossession: 'Anchors the hole, slows play, and feeds runners either side.',
    outOfPossession: 'Holds central high position as immediate outlet.',
  },
  // Wingers / Wide Attackers
  'Winger': {
    attack: 0.8, midfield: 0.6, defense: 0.2, stamina: 0.8, shortTag: 'W',
    label: 'Hugs touchline to deliver crosses',
    inPossession: 'Stays wide, beats full-back down the line, whips balls in.',
    outOfPossession: 'Drops moderately along the touchline to hold shape.',
  },
  'Inverted Winger': {
    attack: 0.88, midfield: 0.74, defense: 0.22, stamina: 0.76, shortTag: 'IW',
    label: 'Starts wide, cuts inside to pass or shoot',
    inPossession: 'Carries inside onto stronger foot to combine, slip passes, or curl shots.',
    outOfPossession: 'Tucks inward slightly to protect half-space.',
  },
  'Inside Forward': {
    attack: 1.0, midfield: 0.38, defense: 0.16, stamina: 0.72, shortTag: 'IF',
    label: 'Attacks box like a second striker',
    inPossession: 'Makes diagonal runs straight into penalty area ahead of the ball.',
    outOfPossession: 'Stays higher up the pitch ready to break on the counter.',
  },
  'Raumdeuter': {
    attack: 1.0, midfield: 0.28, defense: 0.08, stamina: 0.68, shortTag: 'RMD',
    label: 'Space investigator ghosting into blind spots',
    inPossession: 'Ignores touchline width to slip undetected to the far post & half-space.',
    outOfPossession: 'Saves stamina and floats free waiting to exploit defensive lapses.',
  },
  'Wide Playmaker': {
    attack: 0.76, midfield: 0.95, defense: 0.18, stamina: 0.56, shortTag: 'WP',
    label: 'Creative hub drifting inside from the wing',
    inPossession: 'Comes narrow into #10 zone to slow tempo and pick killer passes.',
    outOfPossession: 'Tucks into midfield band to block central channels.',
  },
  'Defensive Winger': {
    attack: 0.52, midfield: 0.78, defense: 0.78, stamina: 0.96, shortTag: 'DW',
    label: 'Pressing engine tracking opposition full-backs',
    inPossession: 'Direct workhorse runs and simple crosses when breaking.',
    outOfPossession: 'Relentlessly presses opposition full-backs and doubles defensively.',
  },
  'Wide Target Forward': {
    attack: 0.92, midfield: 0.42, defense: 0.25, stamina: 0.66, shortTag: 'WTF',
    label: 'Physical aerial outlet at the far post',
    inPossession: 'Pins smaller full-backs for diagonal hoofs and far-post headers.',
    outOfPossession: 'Battles aerial clearances and holds up direct transitions.',
  },
  // Strikers
  'Complete Forward': {
    attack: 1.0, midfield: 0.62, defense: 0.22, stamina: 0.74, shortTag: 'CF',
    label: 'Links play, presses, and finishes chances',
    inPossession: 'All-round focal point combining runs, hold-up, and lethal finishing.',
    outOfPossession: 'Active intelligent pressing from the front.',
  },
  'Poacher': {
    attack: 1.0, midfield: 0.1, defense: 0.0, stamina: 0.4, shortTag: 'P',
    label: 'Lives on shoulder of the last defender',
    inPossession: 'Saves energy for explosive six-yard box darts and tap-ins.',
    outOfPossession: 'Hangs on the halfway line stretching opponent centre-backs.',
  },
  'Target Forward': {
    attack: 0.9, midfield: 0.5, defense: 0.2, stamina: 0.6, shortTag: 'TF',
    label: 'Pins center-backs and brings runners in',
    inPossession: 'Wins long balls, flicks headers on, attacks whipped crosses.',
    outOfPossession: 'Contests direct clearances and disrupts build-up physically.',
  },
  'False 9': {
    attack: 0.8, midfield: 0.96, defense: 0.2, stamina: 0.68, shortTag: 'F9',
    label: 'Drops deep to overload midfield & free runners',
    inPossession: 'Vacates #9 spot into the hole, dragging CBs and feeding inside forwards.',
    outOfPossession: 'Screens the opposition’s deepest midfielder.',
  },
  'Deep-Lying Forward': {
    attack: 0.86, midfield: 0.8, defense: 0.22, stamina: 0.64, shortTag: 'DLF',
    label: 'Links midfield and attack with back to goal',
    inPossession: 'Checks short to hold up play before spinning into the box.',
    outOfPossession: 'Blocks central passing lanes out from opposition CBs.',
  },
  'Pressing Forward': {
    attack: 0.88, midfield: 0.52, defense: 0.66, stamina: 1.0, shortTag: 'PF',
    label: 'Hounds CBs & GK nonstop from the front',
    inPossession: 'Hard-working channel runs chasing long balls and turnovers.',
    outOfPossession: 'Relentless high press forcing rushed clearances and errors.',
  },
};

const GK_SLOT: FormationSlot = {
  index: 0,
  position: 'GK',
  group: 'GK',
  x: 50,
  y: 89,
  defaultRole: 'Sweeper Keeper',
  allowedRoles: ['Sweeper Keeper', 'Shot Stopper', 'Libero Keeper'],
};

function slot(
  index: number,
  position: Position,
  x: number,
  y: number,
  defaultRole: PlayerRole,
  allowedRoles?: PlayerRole[],
): FormationSlot {
  return {
    index,
    position,
    group: POSITION_GROUP[position],
    x,
    y,
    defaultRole,
    allowedRoles: allowedRoles ?? POSITION_ALLOWED_ROLES[position],
  };
}

export const POSITION_ALLOWED_ROLES: Record<Position, PlayerRole[]> = {
  GK: ['Sweeper Keeper', 'Shot Stopper', 'Libero Keeper'],
  CB: ['Ball-Playing Defender', 'Central Defender', 'Stopper', 'Cover Defender', 'No-Nonsense Centre-Back', 'Libero'],
  LB: ['Full-Back', 'Wing-Back', 'Complete Wing-Back', 'Inverted Full-Back', 'Inverted Wing-Back'],
  RB: ['Full-Back', 'Wing-Back', 'Complete Wing-Back', 'Inverted Full-Back', 'Inverted Wing-Back'],
  DM: ['Anchor', 'Half-Back', 'Deep-Lying Playmaker', 'Regista', 'Ball-Winning Midfielder', 'Segundo Volante'],
  CM: ['Box-to-Box', 'Mezzala', 'Carrilero', 'Roaming Playmaker', 'Ball-Winning Midfielder', 'Deep-Lying Playmaker', 'Advanced Playmaker', 'Anchor'],
  AM: ['Advanced Playmaker', 'Shadow Striker', 'Trequartista', 'Enganche', 'Mezzala'],
  LW: ['Winger', 'Inverted Winger', 'Inside Forward', 'Raumdeuter', 'Wide Playmaker', 'Defensive Winger', 'Wide Target Forward'],
  RW: ['Winger', 'Inverted Winger', 'Inside Forward', 'Raumdeuter', 'Wide Playmaker', 'Defensive Winger', 'Wide Target Forward'],
  ST: ['Complete Forward', 'Poacher', 'Target Forward', 'False 9', 'Deep-Lying Forward', 'Pressing Forward', 'Trequartista', 'Shadow Striker'],
};

export const POSITION_DEFAULT_ROLE: Record<Position, PlayerRole> = {
  GK: 'Sweeper Keeper',
  CB: 'Ball-Playing Defender',
  LB: 'Full-Back',
  RB: 'Full-Back',
  DM: 'Deep-Lying Playmaker',
  CM: 'Box-to-Box',
  AM: 'Advanced Playmaker',
  LW: 'Inside Forward',
  RW: 'Winger',
  ST: 'Complete Forward',
};

export const FORMATIONS: Record<FormationId, FormationDef> = {
  // ===== 4-BACK FORMATIONS =====
  '4-3-3': {
    id: '4-3-3',
    label: '4-3-3 High Press',
    shortLabel: '4-3-3',
    category: '4-Back',
    summary: 'Classic front three width with a dynamic midfield triangle.',
    slots: [
      GK_SLOT,
      slot(1, 'LB', 15, 71, 'Wing-Back'),
      slot(2, 'CB', 37, 74, 'Ball-Playing Defender'),
      slot(3, 'CB', 63, 74, 'Stopper'),
      slot(4, 'RB', 85, 71, 'Inverted Full-Back'),
      slot(5, 'DM', 50, 58, 'Deep-Lying Playmaker', ['Anchor', 'Deep-Lying Playmaker']),
      slot(6, 'CM', 30, 45, 'Box-to-Box'),
      slot(7, 'CM', 70, 45, 'Mezzala'),
      slot(8, 'LW', 18, 24, 'Inside Forward'),
      slot(9, 'ST', 50, 16, 'Complete Forward'),
      slot(10, 'RW', 82, 24, 'Winger'),
    ],
  },
  '4-3-3-dm': {
    id: '4-3-3-dm',
    label: '4-3-3 DM Holding',
    shortLabel: '4-3-3 DM',
    category: '4-Back',
    summary: 'Positional play blueprint with deep anchor feeding two interiors.',
    slots: [
      GK_SLOT,
      slot(1, 'LB', 14, 72, 'Inverted Full-Back'),
      slot(2, 'CB', 36, 75, 'Ball-Playing Defender'),
      slot(3, 'CB', 64, 75, 'Ball-Playing Defender'),
      slot(4, 'RB', 86, 72, 'Wing-Back'),
      slot(5, 'DM', 50, 61, 'Anchor'),
      slot(6, 'CM', 32, 46, 'Mezzala'),
      slot(7, 'CM', 68, 46, 'Advanced Playmaker'),
      slot(8, 'LW', 16, 26, 'Winger'),
      slot(9, 'ST', 50, 17, 'Complete Forward'),
      slot(10, 'RW', 84, 26, 'Inside Forward'),
    ],
  },
  '4-2-3-1': {
    id: '4-2-3-1',
    label: '4-2-3-1 Wide',
    shortLabel: '4-2-3-1',
    category: '4-Back',
    summary: 'Double pivot protection supporting a free #10 and wide wingers.',
    slots: [
      GK_SLOT,
      slot(1, 'LB', 15, 72, 'Full-Back'),
      slot(2, 'CB', 37, 74, 'Ball-Playing Defender'),
      slot(3, 'CB', 63, 74, 'Stopper'),
      slot(4, 'RB', 85, 72, 'Wing-Back'),
      slot(5, 'DM', 36, 56, 'Anchor'),
      slot(6, 'DM', 64, 56, 'Deep-Lying Playmaker'),
      slot(7, 'LW', 19, 34, 'Inside Forward'),
      slot(8, 'AM', 50, 35, 'Advanced Playmaker'),
      slot(9, 'RW', 81, 34, 'Winger'),
      slot(10, 'ST', 50, 16, 'Poacher'),
    ],
  },
  '4-2-3-1-narrow': {
    id: '4-2-3-1-narrow',
    label: '4-2-3-1 Narrow',
    shortLabel: '4-2-3-1 N',
    category: '4-Back',
    summary: 'Three attacking midfielders flooding central half-spaces behind the nine.',
    slots: [
      GK_SLOT,
      slot(1, 'LB', 14, 70, 'Wing-Back'),
      slot(2, 'CB', 36, 75, 'Ball-Playing Defender'),
      slot(3, 'CB', 64, 75, 'Stopper'),
      slot(4, 'RB', 86, 70, 'Wing-Back'),
      slot(5, 'DM', 36, 57, 'Anchor'),
      slot(6, 'DM', 64, 57, 'Deep-Lying Playmaker'),
      slot(7, 'AM', 28, 36, 'Shadow Striker'),
      slot(8, 'AM', 50, 34, 'Advanced Playmaker'),
      slot(9, 'AM', 72, 36, 'Mezzala'),
      slot(10, 'ST', 50, 16, 'Complete Forward'),
    ],
  },
  '4-4-2': {
    id: '4-4-2',
    label: '4-4-2 Classic',
    shortLabel: '4-4-2',
    category: '4-Back',
    summary: 'Two compact defensive banks of four and classic twin strikers.',
    slots: [
      { ...GK_SLOT, defaultRole: 'Shot Stopper' },
      slot(1, 'LB', 15, 72, 'Full-Back'),
      slot(2, 'CB', 37, 74, 'Stopper'),
      slot(3, 'CB', 63, 74, 'Ball-Playing Defender'),
      slot(4, 'RB', 85, 72, 'Full-Back'),
      slot(5, 'LW', 15, 47, 'Winger'),
      slot(6, 'CM', 37, 50, 'Box-to-Box'),
      slot(7, 'CM', 63, 50, 'Deep-Lying Playmaker'),
      slot(8, 'RW', 85, 47, 'Winger'),
      slot(9, 'ST', 36, 19, 'Target Forward'),
      slot(10, 'ST', 64, 19, 'Poacher'),
    ],
  },
  '4-4-2-diamond': {
    id: '4-4-2-diamond',
    label: '4-4-2 Diamond Narrow',
    shortLabel: '4-4-2 D',
    category: '4-Back',
    summary: '4v3 central midfield dominance with aggressive overlapping full-backs.',
    slots: [
      GK_SLOT,
      slot(1, 'LB', 14, 68, 'Wing-Back'),
      slot(2, 'CB', 37, 75, 'Ball-Playing Defender'),
      slot(3, 'CB', 63, 75, 'Stopper'),
      slot(4, 'RB', 86, 68, 'Wing-Back'),
      slot(5, 'DM', 50, 60, 'Anchor'),
      slot(6, 'CM', 30, 46, 'Mezzala'),
      slot(7, 'CM', 70, 46, 'Box-to-Box'),
      slot(8, 'AM', 50, 33, 'Advanced Playmaker'),
      slot(9, 'ST', 37, 17, 'Complete Forward'),
      slot(10, 'ST', 63, 17, 'Poacher'),
    ],
  },
  '4-1-4-1': {
    id: '4-1-4-1',
    label: '4-1-4-1 Block',
    shortLabel: '4-1-4-1',
    category: '4-Back',
    summary: 'Disciplined horizontal lines with single pivot shielding the back four.',
    slots: [
      { ...GK_SLOT, defaultRole: 'Shot Stopper' },
      slot(1, 'LB', 15, 72, 'Full-Back'),
      slot(2, 'CB', 37, 74, 'Ball-Playing Defender'),
      slot(3, 'CB', 63, 74, 'Stopper'),
      slot(4, 'RB', 85, 72, 'Full-Back'),
      slot(5, 'DM', 50, 59, 'Anchor'),
      slot(6, 'LW', 15, 39, 'Winger'),
      slot(7, 'CM', 38, 42, 'Box-to-Box'),
      slot(8, 'CM', 62, 42, 'Advanced Playmaker'),
      slot(9, 'RW', 85, 39, 'Winger'),
      slot(10, 'ST', 50, 17, 'Complete Forward'),
    ],
  },
  '4-1-2-1-2': {
    id: '4-1-2-1-2',
    label: '4-1-2-1-2 Wide Diamond',
    shortLabel: '4-1-2-1-2',
    category: '4-Back',
    summary: 'Anchor, wide shuttlers, creative #10, and twin strikers.',
    slots: [
      GK_SLOT,
      slot(1, 'LB', 14, 71, 'Full-Back'),
      slot(2, 'CB', 37, 75, 'Ball-Playing Defender'),
      slot(3, 'CB', 63, 75, 'Stopper'),
      slot(4, 'RB', 86, 71, 'Wing-Back'),
      slot(5, 'DM', 50, 60, 'Deep-Lying Playmaker'),
      slot(6, 'LW', 20, 44, 'Winger'),
      slot(7, 'RW', 80, 44, 'Winger'),
      slot(8, 'AM', 50, 32, 'Shadow Striker'),
      slot(9, 'ST', 36, 17, 'Target Forward'),
      slot(10, 'ST', 64, 17, 'Poacher'),
    ],
  },
  '4-2-2-2': {
    id: '4-2-2-2',
    label: '4-2-2-2 Box Press',
    shortLabel: '4-2-2-2',
    category: '4-Back',
    summary: 'RB-style narrow pressing box overloading the middle third vertically.',
    slots: [
      GK_SLOT,
      slot(1, 'LB', 15, 71, 'Wing-Back'),
      slot(2, 'CB', 36, 75, 'Ball-Playing Defender'),
      slot(3, 'CB', 64, 75, 'Stopper'),
      slot(4, 'RB', 85, 71, 'Wing-Back'),
      slot(5, 'DM', 36, 56, 'Anchor'),
      slot(6, 'DM', 64, 56, 'Box-to-Box'),
      slot(7, 'AM', 29, 36, 'Shadow Striker'),
      slot(8, 'AM', 71, 36, 'Advanced Playmaker'),
      slot(9, 'ST', 37, 17, 'Complete Forward'),
      slot(10, 'ST', 63, 17, 'Poacher'),
    ],
  },
  '4-2-4': {
    id: '4-2-4',
    label: '4-2-4 All-Out Attack',
    shortLabel: '4-2-4',
    category: '4-Back',
    summary: 'Relentless four-man front press pinning opponents deep inside their box.',
    slots: [
      GK_SLOT,
      slot(1, 'LB', 14, 72, 'Full-Back'),
      slot(2, 'CB', 36, 75, 'Ball-Playing Defender'),
      slot(3, 'CB', 64, 75, 'Stopper'),
      slot(4, 'RB', 86, 72, 'Full-Back'),
      slot(5, 'CM', 37, 53, 'Deep-Lying Playmaker'),
      slot(6, 'CM', 63, 53, 'Box-to-Box'),
      slot(7, 'LW', 15, 25, 'Inside Forward'),
      slot(8, 'ST', 38, 17, 'Complete Forward'),
      slot(9, 'ST', 62, 17, 'Poacher'),
      slot(10, 'RW', 85, 25, 'Winger'),
    ],
  },
  '4-3-2-1': {
    id: '4-3-2-1',
    label: '4-3-2-1 Christmas Tree',
    shortLabel: '4-3-2-1',
    category: '4-Back',
    summary: 'Narrow central creativity backed by a three-man engine room.',
    slots: [
      GK_SLOT,
      slot(1, 'LB', 14, 70, 'Wing-Back'),
      slot(2, 'CB', 36, 75, 'Ball-Playing Defender'),
      slot(3, 'CB', 64, 75, 'Stopper'),
      slot(4, 'RB', 86, 70, 'Wing-Back'),
      slot(5, 'CM', 28, 51, 'Box-to-Box'),
      slot(6, 'DM', 50, 56, 'Deep-Lying Playmaker'),
      slot(7, 'CM', 72, 51, 'Mezzala'),
      slot(8, 'AM', 34, 33, 'Shadow Striker'),
      slot(9, 'AM', 66, 33, 'Advanced Playmaker'),
      slot(10, 'ST', 50, 16, 'Complete Forward'),
    ],
  },
  '4-5-1': {
    id: '4-5-1',
    label: '4-5-1 Flat Midfield',
    shortLabel: '4-5-1',
    category: '4-Back',
    summary: 'Five-across midfield wall starving opponents of vertical passing lanes.',
    slots: [
      { ...GK_SLOT, defaultRole: 'Shot Stopper' },
      slot(1, 'LB', 15, 73, 'Full-Back'),
      slot(2, 'CB', 37, 75, 'Stopper'),
      slot(3, 'CB', 63, 75, 'Ball-Playing Defender'),
      slot(4, 'RB', 85, 73, 'Full-Back'),
      slot(5, 'LW', 14, 46, 'Winger'),
      slot(6, 'CM', 32, 49, 'Box-to-Box'),
      slot(7, 'DM', 50, 52, 'Anchor'),
      slot(8, 'CM', 68, 49, 'Deep-Lying Playmaker'),
      slot(9, 'RW', 86, 46, 'Winger'),
      slot(10, 'ST', 50, 19, 'Target Forward'),
    ],
  },

  // ===== 3-BACK FORMATIONS =====
  '3-4-3': {
    id: '3-4-3',
    label: '3-4-3 Dynamic Wide',
    shortLabel: '3-4-3',
    category: '3-Back',
    summary: 'Wide wing-backs paired with inside forwards hunting the half-spaces.',
    slots: [
      GK_SLOT,
      slot(1, 'CB', 28, 74, 'Ball-Playing Defender'),
      slot(2, 'CB', 50, 76, 'Stopper'),
      slot(3, 'CB', 72, 74, 'Ball-Playing Defender'),
      slot(4, 'LB', 12, 50, 'Wing-Back'),
      slot(5, 'CM', 37, 52, 'Box-to-Box'),
      slot(6, 'DM', 63, 52, 'Deep-Lying Playmaker'),
      slot(7, 'RB', 88, 50, 'Wing-Back'),
      slot(8, 'LW', 22, 26, 'Inside Forward'),
      slot(9, 'ST', 50, 16, 'Complete Forward'),
      slot(10, 'RW', 78, 26, 'Inside Forward'),
    ],
  },
  '3-4-2-1': {
    id: '3-4-2-1',
    label: '3-4-2-1 Double #10',
    shortLabel: '3-4-2-1',
    category: '3-Back',
    summary: 'Modern box-midfield shape dominating transitions through dual tens.',
    slots: [
      GK_SLOT,
      slot(1, 'CB', 27, 74, 'Ball-Playing Defender'),
      slot(2, 'CB', 50, 76, 'Stopper'),
      slot(3, 'CB', 73, 74, 'Ball-Playing Defender'),
      slot(4, 'LB', 12, 49, 'Wing-Back'),
      slot(5, 'DM', 37, 54, 'Anchor'),
      slot(6, 'DM', 63, 54, 'Deep-Lying Playmaker'),
      slot(7, 'RB', 88, 49, 'Wing-Back'),
      slot(8, 'AM', 33, 33, 'Shadow Striker'),
      slot(9, 'AM', 67, 33, 'Advanced Playmaker'),
      slot(10, 'ST', 50, 16, 'Complete Forward'),
    ],
  },
  '3-5-2': {
    id: '3-5-2',
    label: '3-5-2 Wing-Backs',
    shortLabel: '3-5-2',
    category: '3-Back',
    summary: 'Three-man central midfield overload fed by nonstop flank runners.',
    slots: [
      GK_SLOT,
      slot(1, 'CB', 28, 74, 'Ball-Playing Defender'),
      slot(2, 'CB', 50, 76, 'Stopper'),
      slot(3, 'CB', 72, 74, 'Ball-Playing Defender'),
      slot(4, 'LB', 12, 51, 'Wing-Back'),
      slot(5, 'DM', 50, 56, 'Deep-Lying Playmaker'),
      slot(6, 'CM', 32, 42, 'Box-to-Box'),
      slot(7, 'CM', 68, 42, 'Mezzala'),
      slot(8, 'RB', 88, 51, 'Wing-Back'),
      slot(9, 'ST', 36, 19, 'Complete Forward'),
      slot(10, 'ST', 64, 19, 'Poacher'),
    ],
  },
  '3-4-1-2': {
    id: '3-4-1-2',
    label: '3-4-1-2 Trequartista',
    shortLabel: '3-4-1-2',
    category: '3-Back',
    summary: 'Classic Serie A shape giving a pure #10 freedom behind twin forwards.',
    slots: [
      GK_SLOT,
      slot(1, 'CB', 28, 74, 'Ball-Playing Defender'),
      slot(2, 'CB', 50, 76, 'Stopper'),
      slot(3, 'CB', 72, 74, 'Ball-Playing Defender'),
      slot(4, 'LB', 12, 50, 'Wing-Back'),
      slot(5, 'CM', 37, 51, 'Box-to-Box'),
      slot(6, 'CM', 63, 51, 'Deep-Lying Playmaker'),
      slot(7, 'RB', 88, 50, 'Wing-Back'),
      slot(8, 'AM', 50, 34, 'Advanced Playmaker'),
      slot(9, 'ST', 36, 17, 'Target Forward'),
      slot(10, 'ST', 64, 17, 'Poacher'),
    ],
  },
  '3-1-4-2': {
    id: '3-1-4-2',
    label: '3-1-4-2 Pivot',
    shortLabel: '3-1-4-2',
    category: '3-Back',
    summary: 'Aggressive high-wing 3-back with single holding orchestrator.',
    slots: [
      GK_SLOT,
      slot(1, 'CB', 27, 74, 'Ball-Playing Defender'),
      slot(2, 'CB', 50, 76, 'Stopper'),
      slot(3, 'CB', 73, 74, 'Ball-Playing Defender'),
      slot(4, 'DM', 50, 59, 'Deep-Lying Playmaker'),
      slot(5, 'LW', 12, 42, 'Winger'),
      slot(6, 'CM', 33, 44, 'Mezzala'),
      slot(7, 'CM', 67, 44, 'Box-to-Box'),
      slot(8, 'RW', 88, 42, 'Winger'),
      slot(9, 'ST', 37, 18, 'Complete Forward'),
      slot(10, 'ST', 63, 18, 'Poacher'),
    ],
  },

  // ===== 5-BACK FORMATIONS =====
  '5-3-2': {
    id: '5-3-2',
    label: '5-3-2 Counter',
    shortLabel: '5-3-2',
    category: '5-Back',
    summary: 'Resilient back five built for lethal vertical counter-attacks.',
    slots: [
      { ...GK_SLOT, defaultRole: 'Shot Stopper' },
      slot(1, 'LB', 14, 67, 'Wing-Back'),
      slot(2, 'CB', 32, 75, 'Stopper'),
      slot(3, 'CB', 50, 77, 'Ball-Playing Defender'),
      slot(4, 'CB', 68, 75, 'Stopper'),
      slot(5, 'RB', 86, 67, 'Wing-Back'),
      slot(6, 'CM', 30, 49, 'Box-to-Box'),
      slot(7, 'DM', 50, 54, 'Anchor'),
      slot(8, 'CM', 70, 49, 'Mezzala'),
      slot(9, 'ST', 37, 20, 'Target Forward'),
      slot(10, 'ST', 63, 20, 'Poacher'),
    ],
  },
  '5-4-1': {
    id: '5-4-1',
    label: '5-4-1 Catenaccio',
    shortLabel: '5-4-1',
    category: '5-Back',
    summary: 'Fortress defense choking box access behind a hardworking midfield line.',
    slots: [
      { ...GK_SLOT, defaultRole: 'Shot Stopper' },
      slot(1, 'LB', 13, 68, 'Full-Back'),
      slot(2, 'CB', 31, 76, 'Stopper'),
      slot(3, 'CB', 50, 78, 'Ball-Playing Defender'),
      slot(4, 'CB', 69, 76, 'Stopper'),
      slot(5, 'RB', 87, 68, 'Full-Back'),
      slot(6, 'LW', 15, 45, 'Winger'),
      slot(7, 'CM', 38, 49, 'Anchor'),
      slot(8, 'CM', 62, 49, 'Deep-Lying Playmaker'),
      slot(9, 'RW', 85, 45, 'Winger'),
      slot(10, 'ST', 50, 19, 'Target Forward'),
    ],
  },
  '5-2-3': {
    id: '5-2-3',
    label: '5-2-3 Blitz Counter',
    shortLabel: '5-2-3',
    category: '5-Back',
    summary: 'Ultra-solid back five springing a blistering three-man counter attack.',
    slots: [
      { ...GK_SLOT, defaultRole: 'Shot Stopper' },
      slot(1, 'LB', 13, 66, 'Wing-Back'),
      slot(2, 'CB', 32, 75, 'Stopper'),
      slot(3, 'CB', 50, 77, 'Ball-Playing Defender'),
      slot(4, 'CB', 68, 75, 'Stopper'),
      slot(5, 'RB', 87, 66, 'Wing-Back'),
      slot(6, 'DM', 37, 52, 'Anchor'),
      slot(7, 'CM', 63, 52, 'Deep-Lying Playmaker'),
      slot(8, 'LW', 19, 24, 'Inside Forward'),
      slot(9, 'ST', 50, 17, 'Poacher'),
      slot(10, 'RW', 81, 24, 'Inside Forward'),
    ],
  },
};

export function getPositionFitMultiplier(playerPos: Position, secondary: Position[], targetPos: Position): number {
  if (playerPos === targetPos) return 1.0;
  if (secondary.includes(targetPos)) return 0.94;
  if (POSITION_GROUP[playerPos] === POSITION_GROUP[targetPos]) return 0.88;
  if (targetPos === 'GK' || playerPos === 'GK') return 0.45;
  return 0.74;
}

export type PositionFitTier = 'natural' | 'accomplished' | 'partial' | 'awkward';

export function getPositionFitInfo(
  playerPos: Position,
  secondary: Position[],
  targetPos: Position,
): { multiplier: number; tier: PositionFitTier; label: string; shortLabel: string } {
  if (playerPos === targetPos) {
    return { multiplier: 1.0, tier: 'natural', label: 'Natural Position', shortLabel: 'NAT' };
  }
  if (secondary.includes(targetPos)) {
    return { multiplier: 0.94, tier: 'accomplished', label: 'Accomplished (Secondary)', shortLabel: 'SEC' };
  }
  if (POSITION_GROUP[playerPos] === POSITION_GROUP[targetPos]) {
    return { multiplier: 0.88, tier: 'partial', label: 'Same Line (Unfamiliar)', shortLabel: 'ALT' };
  }
  if (targetPos === 'GK' || playerPos === 'GK') {
    return { multiplier: 0.45, tier: 'awkward', label: 'Wrong Position (GK mismatch)', shortLabel: 'OOP' };
  }
  return { multiplier: 0.74, tier: 'awkward', label: 'Out of Position', shortLabel: 'OOP' };
}

export const ALL_POSITIONS: Position[] = ['GK', 'LB', 'CB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];

export function inferPositionFromCoords(x: number, y: number): Position {
  if (y >= 82) return 'GK';
  if (y >= 64) {
    if (x < 26) return 'LB';
    if (x > 74) return 'RB';
    return 'CB';
  }
  if (y >= 52) {
    if (x < 23) return 'LB';
    if (x > 77) return 'RB';
    return 'DM';
  }
  if (y >= 39) {
    if (x < 24) return 'LW';
    if (x > 76) return 'RW';
    return 'CM';
  }
  if (y >= 26) {
    if (x < 26) return 'LW';
    if (x > 74) return 'RW';
    return 'AM';
  }
  if (x < 25) return 'LW';
  if (x > 75) return 'RW';
  return 'ST';
}

export function getEffectiveFormationSlots(tactics: {
  formation: FormationId;
  customSlotPositions?: Record<number, { position: Position; x: number; y: number }>;
}): FormationSlot[] {
  const def = FORMATIONS[tactics.formation] ?? FORMATIONS['4-3-3'];
  const base = def.slots;
  const overrides = tactics.customSlotPositions;
  if (!overrides) return base;
  return base.map((slotItem) => {
    const ov = overrides[slotItem.index];
    if (!ov) return slotItem;
    const posChanged = ov.position !== slotItem.position;
    return {
      ...slotItem,
      position: ov.position,
      group: POSITION_GROUP[ov.position],
      x: ov.x,
      y: ov.y,
      defaultRole: posChanged ? POSITION_DEFAULT_ROLE[ov.position] : slotItem.defaultRole,
      allowedRoles: posChanged ? POSITION_ALLOWED_ROLES[ov.position] : slotItem.allowedRoles,
    };
  });
}

/**
 * Optimally maps players from `pool` into `slots` to maximize natural position fit + rating.
 */
export function assignPlayersToSlots(
  pool: Array<{
    id: string;
    position: Position;
    secondaryPositions: Position[];
    overall: number;
    fitness: number;
    injury: unknown;
  }>,
  slots: FormationSlot[],
  options?: { preferHealthy?: boolean; fitnessWeight?: number },
): string[] {
  const preferHealthy = options?.preferHealthy ?? true;
  const fitnessWeight = options?.fitnessWeight ?? 0.08;

  const scoreFor = (
    p: (typeof pool)[number],
    slotItem: FormationSlot,
  ): number => {
    const fit = getPositionFitMultiplier(p.position, p.secondaryPositions, slotItem.position);
    const injuryPenalty = preferHealthy && p.injury ? 0.55 : 1.0;
    const fitnessMult = 1 - fitnessWeight + (p.fitness / 100) * fitnessWeight;
    const isGkSlot = slotItem.position === 'GK';
    const isGkPlayer = p.position === 'GK';
    // Never place outfielders in goal or GKs outfield unless literally no option exists
    if (isGkSlot !== isGkPlayer) {
      return -900 + p.overall * 0.2;
    }
    const pGrp = POSITION_GROUP[p.position];
    const sGrp = POSITION_GROUP[slotItem.position];
    const crossLinePenalty = pGrp === sGrp ? 0 : -14;
    const fitBonus = fit === 1 ? 30 : fit === 0.94 ? 18 : fit === 0.88 ? 2 : -34 + crossLinePenalty;
    return p.overall * fit * fitnessMult * injuryPenalty + fitBonus;
  };

  const slotOrder = slots
    .map((slotItem, idx) => ({
      idx,
      slot: slotItem,
      naturalCount: pool.filter((p) => p.position === slotItem.position && (!preferHealthy || !p.injury)).length,
    }))
    .sort((a, b) => {
      if (a.slot.position === 'GK' && b.slot.position !== 'GK') return -1;
      if (b.slot.position === 'GK' && a.slot.position !== 'GK') return 1;
      return a.naturalCount - b.naturalCount;
    });

  const assigned: string[] = new Array(slots.length).fill('');
  const used = new Set<string>();

  for (const { idx, slot: slotItem } of slotOrder) {
    let bestId = '';
    let bestScore = -Infinity;
    for (const p of pool) {
      if (used.has(p.id)) continue;
      const sc = scoreFor(p, slotItem);
      if (sc > bestScore) {
        bestScore = sc;
        bestId = p.id;
      }
    }
    if (bestId) {
      assigned[idx] = bestId;
      used.add(bestId);
    }
  }

  const byId = new Map(pool.map((p) => [p.id, p]));
  let improved = true;
  let guard = 0;
  while (improved && guard < 40) {
    improved = false;
    guard++;
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const pi = byId.get(assigned[i]);
        const pj = byId.get(assigned[j]);
        if (!pi || !pj) continue;
        const curr = scoreFor(pi, slots[i]) + scoreFor(pj, slots[j]);
        const swapped = scoreFor(pj, slots[i]) + scoreFor(pi, slots[j]);
        if (swapped > curr + 0.01) {
          assigned[i] = pj.id;
          assigned[j] = pi.id;
          improved = true;
        }
      }
    }
  }

  return assigned;
}

/** Strict logical adjacency map for position retraining (never allows DEF -> ST or GK outfield). */
export const LOGICAL_RETRAINING_MAP: Record<Position, Position[]> = {
  GK: [],
  CB: ['LB', 'RB', 'DM'],
  LB: ['CB', 'DM', 'LW'],
  RB: ['CB', 'DM', 'RW'],
  DM: ['CB', 'CM', 'LB', 'RB'],
  CM: ['DM', 'AM', 'LW', 'RW'],
  AM: ['CM', 'LW', 'RW', 'ST'],
  LW: ['RW', 'AM', 'ST', 'LB'],
  RW: ['LW', 'AM', 'ST', 'RB'],
  ST: ['LW', 'RW', 'AM'],
};

export function getRetrainablePositions(primary: Position, secondary: Position[] = []): Position[] {
  const existing = new Set<Position>([primary, ...secondary]);
  return (LOGICAL_RETRAINING_MAP[primary] ?? []).filter((pos) => !existing.has(pos));
}
