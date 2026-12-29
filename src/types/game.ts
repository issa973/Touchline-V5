export type PositionGroup = 'GK' | 'DEF' | 'MID' | 'FWD';

export type Position =
  | 'GK'
  | 'CB'
  | 'LB'
  | 'RB'
  | 'DM'
  | 'CM'
  | 'AM'
  | 'LW'
  | 'RW'
  | 'ST';

export type FormationId =
  | '4-3-3'
  | '4-3-3-dm'
  | '4-2-3-1'
  | '4-2-3-1-narrow'
  | '4-4-2'
  | '4-4-2-diamond'
  | '4-1-4-1'
  | '4-1-2-1-2'
  | '4-2-2-2'
  | '4-2-4'
  | '4-3-2-1'
  | '4-5-1'
  | '3-4-3'
  | '3-4-2-1'
  | '3-5-2'
  | '3-4-1-2'
  | '3-1-4-2'
  | '5-3-2'
  | '5-4-1'
  | '5-2-3';

export type PlayerRole =
  // Goalkeepers
  | 'Sweeper Keeper'
  | 'Shot Stopper'
  | 'Libero Keeper'
  // Centre-Backs
  | 'Central Defender'
  | 'Ball-Playing Defender'
  | 'Stopper'
  | 'Cover Defender'
  | 'No-Nonsense Centre-Back'
  | 'Libero'
  // Full-Backs & Wing-Backs
  | 'Full-Back'
  | 'Wing-Back'
  | 'Complete Wing-Back'
  | 'Inverted Full-Back'
  | 'Inverted Wing-Back'
  // Defensive Midfielders
  | 'Anchor'
  | 'Half-Back'
  | 'Deep-Lying Playmaker'
  | 'Regista'
  | 'Ball-Winning Midfielder'
  | 'Segundo Volante'
  // Central Midfielders
  | 'Box-to-Box'
  | 'Mezzala'
  | 'Carrilero'
  | 'Roaming Playmaker'
  // Attacking Midfielders
  | 'Advanced Playmaker'
  | 'Shadow Striker'
  | 'Trequartista'
  | 'Enganche'
  // Wingers / Wide Forwards
  | 'Winger'
  | 'Inverted Winger'
  | 'Inside Forward'
  | 'Raumdeuter'
  | 'Wide Playmaker'
  | 'Defensive Winger'
  | 'Wide Target Forward'
  // Strikers
  | 'Complete Forward'
  | 'Poacher'
  | 'Target Forward'
  | 'False 9'
  | 'Deep-Lying Forward'
  | 'Pressing Forward';

export type Mentality = 'Defensive' | 'Cautious' | 'Balanced' | 'Positive' | 'Attacking';
export type PassingStyle = 'Short' | 'Mixed' | 'Direct';
export type Tempo = 'Low' | 'Standard' | 'High';
export type Pressing = 'Low Block' | 'Mid Block' | 'High Press' | 'Gegenpress';
export type DefensiveLine = 'Deep' | 'Standard' | 'High';
export type TeamWidth = 'Narrow' | 'Balanced' | 'Wide';
export type TransitionStyle = 'Hold Shape' | 'Balanced' | 'Counter-Attack';
export type SetPieceFocus = 'Balanced' | 'Near Post' | 'Far Post' | 'Short Routines';

export type TacticalPresetId =
  | 'gegenpress'
  | 'tiki-taka'
  | 'vertical-tiki-taka'
  | 'control-possession'
  | 'wing-play'
  | 'route-one'
  | 'direct-counter'
  | 'fluid-counter'
  | 'catenaccio'
  | 'low-block'
  | 'total-attack';

export interface IndividualPlayerInstructions {
  shooting: 'shoot-more' | 'balanced' | 'work-ball';
  passingRisk: 'take-risks' | 'balanced' | 'play-safe';
  pressing: 'press-more' | 'balanced' | 'hold-shape';
  tackling: 'tackle-harder' | 'balanced' | 'stay-on-feet';
  movement: 'roam' | 'balanced' | 'hold-position';
  flankBehavior: 'cut-inside' | 'balanced' | 'stay-wider';
  forwardRuns: 'get-forward' | 'balanced' | 'stay-back';
}

export interface TacticalSliders {
  mentality: number; // 0 (Ultra-Defensive) - 100 (All-Out Attack)
  tempo: number; // 0 (Patient) - 100 (Frantic)
  passingDirectness: number; // 0 (Short Tiki-Taka) - 100 (Route One)
  pressing: number; // 0 (Deep Block) - 100 (Full Gegenpress)
  defensiveLine: number; // 0 (Very Deep) - 100 (High Offside Trap)
  width: number; // 0 (Compact Narrow) - 100 (Touchline Wide)
  creativeFreedom: number; // 0 (Rigid Discipline) - 100 (Expressive)
  timeWasting: number; // 0 (Never) - 100 (Heavy Game Management)
}

export interface TacticalProfile {
  attack: number;
  midfield: number;
  defense: number;
  overall: number;
  chemistry: number;
  suitability: number; // 0-100 how well current squad attributes fit the tactic
  styleErrorsRisk: number; // 0-100 likelihood of build-up/press/shape errors
  possessionControl: number; // 0-100
  counterThreat: number; // 0-100
  pressingEfficiency: number; // 0-100
  buildupSecurity: number; // 0-100
  setPieceThreat: number; // 0-100
  foulRisk: number; // 0-100
  staminaDrain: number; // ~0.7 to 1.6x
  synergyNotes: Array<{ label: string; detail: string; tone: 'emerald' | 'amber' | 'sky' }>;
}

export interface TacticalPhaseInstructions {
  // In Possession (Attacking Phase)
  approachPlay: 'Short Passing' | 'Mixed' | 'Direct' | 'Route One';
  attackingWidth: 'Fairly Narrow' | 'Balanced' | 'Wide' | 'Extremely Wide';
  focusPlay: 'Balanced' | 'Down Left' | 'Down Right' | 'Through Middle' | 'Both Flanks';
  crossingStyle: 'Balanced' | 'Low Crosses' | 'Whipped' | 'Floated' | 'Early Crosses';
  playOutOfDefence: boolean;
  passIntoSpace: boolean;
  workBallIntoBox: boolean;
  runAtDefence: boolean;
  shootOnSight: boolean;
  overlapLeft: boolean;
  overlapRight: boolean;
  underlapLeft: boolean;
  underlapRight: boolean;
  // In Transition
  whenPossessionLost: 'Counter-Press' | 'Standard' | 'Regroup';
  whenPossessionWon: 'Counter-Attack' | 'Balanced' | 'Hold Shape';
  gkDistributionMethod: 'Roll Out' | 'Short Kicks' | 'Mixed' | 'Long Kicks';
  gkDistributionTarget: 'Centre-Backs' | 'Full-Backs' | 'Flanks' | 'Over Top' | 'Balanced';
  gkDistributionTempo: 'Quickly' | 'Standard' | 'Slow Down';
  // Out of Possession (Defensive Phase)
  lineOfEngagement: 'High Press' | 'Mid Block' | 'Low Block';
  triggerPress: 'Much More Often' | 'More Often' | 'Standard' | 'Less Often';
  defensiveWidth: 'Force Outside' | 'Standard' | 'Trap Inside';
  tacklingStyle: 'Get Stuck In' | 'Balanced' | 'Stay On Feet';
  preventShortGkDist: boolean;
  offsideTrap: boolean;
  stepUpMore: boolean;
  // Set Pieces
  attackingCorners: 'Balanced' | 'Near Post' | 'Far Post' | 'Edge of Box' | 'Short';
  defendingCorners: 'Zonal' | 'Man Marking' | 'Mixed';
  freeKickRoutine: 'Balanced' | 'Direct Shot' | 'Whipped Delivery' | 'Short Routine';
  throwInRoutine: 'Balanced' | 'Long Into Box' | 'Short Quick';
}

export interface SavedCustomTactic {
  id: string;
  name: string;
  summary: string;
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
  phases?: TacticalPhaseInstructions;
  customSlotPositions?: Record<number, CustomSlotOverride>;
}

export type PlayerTrait =
  | 'Clinical Finisher'
  | 'Poacher'
  | 'Long-Shot Specialist'
  | 'Target Man'
  | 'Cuts Inside'
  | 'Line-Breaker'
  | 'Finesse Shot'
  | 'Fox in the Box'
  | 'Dribble Wizard'
  | 'Early Crosser'
  | 'Playmaker'
  | 'Through-Ball Master'
  | 'Late Runner'
  | 'Press-Resistant'
  | 'Set-Piece Specialist'
  | 'Box-to-Box Engine'
  | 'Ball-Winning Mid'
  | 'Tackle Master'
  | 'Ball-Playing Defender'
  | 'Stopper'
  | 'Overlapping Runner'
  | 'Aerial Threat'
  | 'Speed Merchant'
  | 'Engine'
  | 'Versatile'
  | 'Big-Game Player'
  | 'Composure Under Pressure'
  | 'Leadership'
  | 'Sweeper Instincts'
  | 'Shot Stopper'
  | 'Long-Throw Distributor';

export type PlayerPersonality =
  | 'Model Citizen'
  | 'Model Professional'
  | 'Perfectionist'
  | 'Determined'
  | 'Resolute'
  | 'Driven'
  | 'Ambitious'
  | 'Leader'
  | 'Iron Willed'
  | 'Unflappable'
  | 'Fairly Professional'
  | 'Team Player'
  | 'Loyal'
  | 'Balanced'
  | 'Volatile'
  | 'Hot-Headed'
  | 'Temperamental'
  | 'Diva'
  | 'Egoistic'
  | 'Mercenary'
  | 'Mercurial'
  | 'Inconsistent'
  | 'Casual'
  | 'Complacent'
  | 'Unambitious'
  | 'Lazy';

export interface PlayerCareerSeason {
  season: number;
  clubId: string;
  clubName: string;
  apps: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  avgRating: number;
  motm?: number;
  yellowCards?: number;
  redCards?: number;
  overall?: number;
}

export interface TransferUnrest {
  fromClubName: string;
  week: number;
  season: number;
  message: string;
}

export type DevelopmentFocus =
  | 'Balanced'
  | 'Physical'
  | 'Technical'
  | 'Tactical'
  | 'Finishing'
  | 'Playmaking'
  | 'Defending'
  | 'Goalkeeping';

export type ScoutRegion = 'UK & Ireland' | 'Mainland Europe' | 'South America & World' | 'Africa';

export interface PlayerAttributes {
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  vision: number;
  composure: number;
}

export interface PlayerSeasonStats {
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  ratingSum: number;
  ratingCount: number;
  minutesPlayed: number;
  motm: number;
}

export interface PlayerInjury {
  type: string;
  weeksRemaining: number;
  severity: 'Minor' | 'Moderate' | 'Major';
}

export interface ValuePoint {
  week: number;
  season: number;
  value: number;
}

export interface Player {
  id: string;
  name: string;
  age: number;
  nationality: string;
  region: ScoutRegion;
  clubId: string | null; // null = free agent
  position: Position;
  secondaryPositions: Position[];
  preferredRole: PlayerRole;
  overall: number;
  potential: number;
  attributes: PlayerAttributes;
  traits: PlayerTrait[];
  marketValue: number; // in millions EUR
  prevMarketValue: number;
  valueHistory: ValuePoint[];
  wage: number; // thousands EUR per week
  contractYears: number;
  preContractAgreement?: {
    toClubId: string;
    toClubName: string;
    wage: number; // thousands EUR per week
    years: number;
    signingBonus: number; // millions EUR
    effectiveSeason: number; // joins on July 1 / rollover to this season
  } | null;
  morale: number; // 0-100
  fitness: number; // 0-100
  sharpness: number; // 0-100
  form: number[]; // last 5 match ratings
  demandScore: number; // 0-100 dynamic transfer market demand
  transferListed: boolean;
  isBreakout: boolean;
  breakoutMomentum: number; // 0-100 toward breakout trigger
  breakoutSeason: number | null;
  injury: PlayerInjury | null;
  stats: PlayerSeasonStats;
  // Youth / Academy fields
  isYouthProspect?: boolean;
  isAcademyGraduate?: boolean;
  academyGraduateClubId?: string;
  academyPromotedSeason?: number;
  academySaleFee?: number; // millions EUR earned if later sold from user's club
  developmentFocus?: DevelopmentFocus;
  mentorId?: string | null;
  xpProgress?: number; // 0-100 toward next +1 OVR
  // Scouting visibility (for non-club players)
  scoutProgress: number; // 0-100 (100 = fully scouted)
  shortlisted: boolean;
  askingPriceMultiplier: number;
  customAskingPrice?: number;
  transferListedWeek?: number;
  lastOfferedToClubsAbsWeek?: number;
  // Individual Senior Training Focus
  trainingFocus?: TrainingFocus;
  // Position-appropriate Trait Training
  trainingTraitGoal?: PlayerTrait | null;
  trainingTraitProgress?: number; // 0-100
  // Personality & Locker Room
  personality?: PlayerPersonality;
  playingTimeHappiness?: 'Happy' | 'Concerned' | 'Unhappy';
  consecutiveBenched?: number;
  promisedMinutesWeeks?: number;
  transferUnrest?: TransferUnrest | null;
  // Discipline & Suspension tracking
  suspendedMatches?: number;
  yellowAccumulator?: number;
  suspensionReason?: 'red' | 'yellow' | null;
  // Conversation cooldown (absolute week = season * 100 + week)
  lastTalkWeek?: number;
  // Active transfer clauses (settled on match appearances/goals or future sale)
  addOnClause?: {
    sellerClubId: string;
    remainingAmount: number;
    appearancesNeeded: number;
    appearancesHit: number;
    goalsNeeded: number;
    goalsHit: number;
  } | null;
  sellOnClause?: {
    clubId: string;
    pct: number;
  } | null;
  // Physical & Footedness Bio
  preferredFoot?: 'Left' | 'Right' | 'Both';
  weakFoot?: 1 | 2 | 3 | 4 | 5;
  heightCm?: number;
  weightKg?: number;
  shirtNumber?: number;
  // Loan System
  loanedFromClubId?: string | null;
  loanedToClubId?: string | null;
  loanReturnSeason?: number | null;
  loanWagePct?: number; // % of wages paid by borrowing club
  loanBuyOption?: number | null; // millions EUR optional buyout
  loanStartOvr?: number;
  loanStartSeason?: number;
  loanStartWeek?: number;
  // Position Retraining & Versatility
  retrainingPosition?: Position | null;
  retrainingProgress?: number; // 0-100
  adaptability?: number; // 40-99 how quickly player adapts to a new logical position
  // Dynamic Club Legend / Icon Tracking
  clubCaps?: number;
  clubGoals?: number;
  clubSeasons?: number;
  clubTrophies?: number;
  clubLegendStatus?: 'None' | 'Favoured' | 'Icon' | 'Legend';
  // Live Editor per-player freeze & persisted 31+ attribute overrides
  freezeAttributes?: boolean;
  detailedAttributeOverrides?: Record<string, number>;
  // Classic Legend metadata (optional)
  isLegend?: boolean;
  legendEra?: string;
  legendClub?: string;
  // Multi-season career archive
  careerHistory?: PlayerCareerSeason[];
}

export type TrainingSessionId =
  | 'rest'
  | 'recovery'
  | 'match-prep'
  | 'tactical-brief'
  | 'gegenpress-drills'
  | 'rondos-possession'
  | 'attacking-shape'
  | 'defensive-block'
  | 'finishing'
  | 'set-pieces'
  | 'conditioning'
  | 'team-bonding';

export type TrainingIntensity = 'Light' | 'Normal' | 'Heavy' | 'Double';

export type TrainingFocus =
  | 'Balanced'
  | 'Finishing'
  | 'Passing & Vision'
  | 'Press Resistance'
  | 'Defending'
  | 'Pace & Power'
  | 'Goalkeeping'
  | 'Rest';

export type TrainingTemplateId =
  | 'balanced'
  | 'gegenpress'
  | 'possession'
  | 'defensive'
  | 'direct'
  | 'recovery'
  | 'match-week';

export interface TrainingDayPlan {
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  sessions: [TrainingSessionId, TrainingSessionId, TrainingSessionId];
}

export type StaffRole =
  | 'Assistant Manager'
  | 'Tactical Coach'
  | 'Set-Piece Coach'
  | 'GK Coach'
  | 'Fitness Coach'
  | 'Head Physio'
  | 'Sports Scientist'
  | 'Head of Youth Dev'
  | 'U21 Coach'
  | 'Chief Scout'
  | 'Performance Analyst';

export type StaffDepartment = 'Coaching' | 'Medical & Performance' | 'Youth' | 'Recruitment & Analysis';

export interface CoachStaff {
  id: string;
  name: string;
  role: StaffRole;
  department?: StaffDepartment;
  rating: number; // 55-95
  specialty: string;
  nationality?: string;
  age?: number;
  wage?: number; // €k/wk
  signingFee?: number; // €M one-off fee
  contractYears?: number;
  youthBoost?: number; // 0-15 bonus to youth intake & development
}

export interface TrainingReportItem {
  week: number;
  summary: string;
  improvedPlayers: Array<{ playerId: string; name: string; attr: string; delta: number }>;
  familiarityGain: number;
  injuryOccurred?: string;
}

export interface TrainingState {
  intensity: TrainingIntensity;
  template: TrainingTemplateId | 'custom';
  schedule: TrainingDayPlan[]; // 7 days Mon-Sun
  tacticalFamiliarity: number; // 0-100 (directly affects match errors & execution!)
  cohesion: number; // 0-100 (team bonding & shape sync)
  coaches: CoachStaff[];
  lastReport: TrainingReportItem | null;
  weeklyLoad: number; // 0-100 calculated workload
}

export type StaffDelegationMode = 'assisted' | 'manual';

export type AutoTrainingPresetId =
  | 'tactical-match'
  | 'balanced-fitness'
  | 'youth-accelerator'
  | 'press-engine'
  | 'defensive-solid';

export type AutoScoutingFocus = 'balanced' | 'wonderkids' | 'upgrades' | 'bargains';

export type AutoAcademyPolicy = 'balanced' | 'fast-track' | 'patient';

export interface ClubDelegation {
  trainingMode: StaffDelegationMode;
  trainingPreset: AutoTrainingPresetId;
  scoutingMode: StaffDelegationMode;
  scoutingFocus: AutoScoutingFocus;
  academyMode: StaffDelegationMode;
  academyPolicy: AutoAcademyPolicy;
  autoSubsEnabled?: boolean;
  autoSquadSelection?: boolean;
  assistantHandlesPress?: boolean;
  assistantHandlesPepTalks?: boolean;
}

export interface CustomSlotOverride {
  position: Position;
  x: number;
  y: number;
}

export interface TacticsConfig {
  formation: FormationId;
  activePreset: TacticalPresetId | 'custom';
  mentality: Mentality;
  passing: PassingStyle;
  tempo: Tempo;
  pressing: Pressing;
  defensiveLine: DefensiveLine;
  width: TeamWidth;
  transition: TransitionStyle;
  setPieceFocus: SetPieceFocus;
  sliders: TacticalSliders;
  phases?: TacticalPhaseInstructions;
  slotPlayerIds: string[]; // 11 player IDs matching formation slots
  slotRoles: PlayerRole[]; // 11 roles matching formation slots
  slotInstructions: Record<number, IndividualPlayerInstructions>; // per-slot individual instructions
  customSlotPositions?: Record<number, CustomSlotOverride>; // user-repositioned or reassigned slots
  benchPlayerIds: string[]; // up to 7 bench players
  customTacticName?: string;
}

export type CountryCode = 'ENG' | 'ESP' | 'GER' | 'ITA' | 'FRA' | 'POR' | 'NED';

export type LeagueId =
  | 'eng-1'
  | 'eng-2'
  | 'esp-1'
  | 'esp-2'
  | 'ger-1'
  | 'ger-2'
  | 'ita-1'
  | 'ita-2'
  | 'fra-1'
  | 'fra-2'
  | 'por-1'
  | 'por-2'
  | 'ned-1'
  | 'ned-2';

export type ManagerTier = 'novice' | 'established' | 'elite';

export interface LeagueDef {
  id: LeagueId;
  name: string;
  shortName: string;
  country: CountryCode;
  countryName: string;
  division: 1 | 2;
  promoteCount: number;
  relegateCount: number;
  prizePoolBase: number;
}

export interface ManagerHistoryEntry {
  season: number;
  clubId: string;
  clubName: string;
  leagueId: LeagueId;
  leagueName: string;
  division: 1 | 2;
  finish: number;
  points: number;
  outcome: 'Champion' | 'Promoted' | 'Relegated' | 'Stayed';
  repDelta: number;
  repAfter: number;
  // Optional deep progression fields (backwards-compatible with older saves)
  repBefore?: number;
  expectedFinish?: number;
  won?: number;
  drawn?: number;
  lost?: number;
  goalsFor?: number;
  goalsAgainst?: number;
  trophies?: string[];
  bestCupRound?: string;
  clubRepBefore?: number;
  clubRepAfter?: number;
  clubRepDelta?: number;
  clubRepTierBefore?: ClubReputationTier;
  clubRepTierAfter?: ClubReputationTier;
  euroSpot?: 'ucl' | 'uel' | 'uecl' | null;
  isSacked?: boolean;
}

export interface JobOffer {
  id: string;
  clubId: string;
  clubName: string;
  leagueId: LeagueId;
  division: 1 | 2;
  minReputation: number;
  budget: number;
  wageBudget: number;
  headline: string;
  isDirectOffer: boolean;
}

export interface SeasonRecap {
  season: number;
  clubName: string;
  leagueName: string;
  division: 1 | 2;
  finish: number;
  points: number;
  repBefore: number;
  repAfter: number;
  repDelta: number;
  clubRepBefore?: number;
  clubRepAfter?: number;
  clubRepDelta?: number;
  clubRepTierBefore?: ClubReputationTier;
  clubRepTierAfter?: ClubReputationTier;
  outcome: 'Champion' | 'Promoted' | 'Relegated' | 'Stayed';
  promoted: Array<{ clubName: string; countryName: string; toLeague: string }>;
  relegated: Array<{ clubName: string; countryName: string; toLeague: string }>;
}

export type ClubReputationTier = 'Worldwide' | 'Continental' | 'National' | 'Local';

export interface ClubLegendEntry {
  name: string;
  status: 'Legend' | 'Icon';
  era: string;
  role: string;
  dynamic?: boolean;
}

export interface ClubHistory {
  founded: number;
  trophiesCount: number;
  majorHonours: string[];
  legends: ClubLegendEntry[];
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  leagueId?: LeagueId;
  country?: CountryCode;
  primaryColor: string;
  secondaryColor: string;
  city: string;
  reputation: number; // 40-95
  reputationTier?: ClubReputationTier;
  isGuestEuroClub?: boolean;
  history?: ClubHistory;
  strength: number; // 54-90 base AI strength
  budget: number; // millions EUR
  wageBudget: number; // thousands EUR/week
  stadiumName: string;
  stadiumCapacity: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export type ManagerPhilosophy =
  | 'Gegenpress'
  | 'Tiki-Taka'
  | 'Counter-Attack'
  | 'Pragmatic Block'
  | 'Total Attack'
  | 'Youth Development'
  | 'Direct & Physical';

export type ManagerTrait =
  | 'Plays Youth'
  | 'Signs Youth'
  | 'Signs Established Stars'
  | 'Tactical Tinkerer'
  | 'High-Intensity Pressing'
  | 'Cup Specialist'
  | 'Bargain Hunter'
  | 'Possession Obsessive'
  | 'Media Friendly'
  | 'Strict Disciplinarian';

export type ManagerPersonality =
  | 'Charismatic'
  | 'Pragmatic'
  | 'Perfectionist'
  | 'Fiery'
  | 'Analytical'
  | 'Mentor';

export interface ManagerAttributes {
  attacking: number; // 1-99
  defending: number; // 1-99
  tactical: number; // 1-99
  youthDev: number; // 1-99
  manManagement: number; // 1-99
  negotiation: number; // 1-99
  scouting: number; // 1-99
  discipline: number; // 1-99
}

export interface ManagerPlaystyleStats {
  matchesPlayed: number;
  matchesWon: number;
  matchesDrawn?: number;
  matchesLost?: number;
  goalsScored: number;
  goalsConceded: number;
  cleanSheets: number;
  highPressMatches: number;
  possessionMatches: number;
  counterMatches: number;
  directMatches: number;
  wingPlayMatches: number;
  youthStarts: number;
  totalStarts: number;
  youthPromoted: number;
  youngSignings: number;
  starSignings: number;
  bargainSignings: number;
  tacticalChanges: number;
  cupWins: number;
  cupFinals: number;
  pressWarmAnswers: number;
  pressFieryAnswers: number;
  pepTalksPassionate: number;
  pepTalksStrict: number;
}

export interface ManagerProfile {
  id: string;
  name: string;
  clubId: string | null;
  nationality: string;
  age: number;
  reputation: number;
  favoredFormation: FormationId;
  philosophy: ManagerPhilosophy;
  traits: ManagerTrait[];
  personality: ManagerPersonality;
  attributes?: ManagerAttributes;
  seasonsAtClub?: number;
  trophiesWon?: number;
  careerWins?: number;
  isUser?: boolean;
}

export interface ManagerMovementLog {
  id: string;
  season: number;
  week: number;
  clubId: string;
  clubName: string;
  outManager?: string;
  inManager?: string;
  reason: 'Sacked' | 'Hired' | 'Resigned' | 'Poached';
}

export interface LiveEditorCheats {
  permanentFitness: boolean;
  injuryImmunity: boolean;
  freezeAttributes: boolean;
  frozenPlayerIds?: string[];
}

export interface FfpManualOverride {
  statusOverride?: 'Auto' | 'Compliant' | 'Warning' | 'Breach';
  embargoOverride?: 'Auto' | 'Force Clear' | 'Force Embargo';
  squadCostRatioCap?: number; // default 95
  revenueBonusM?: number; // extra annual revenue €M
  netSpendAdjustmentM?: number; // direct adjustment to net spend
}

export interface PreSeasonFriendly {
  id: string;
  opponentClubId: string;
  opponentName: string;
  opponentStrength?: number;
  venue: 'Home' | 'Away' | 'Neutral' | 'Tour';
  countryLabel?: string;
  played: boolean;
  score?: string;
  userGoals?: number;
  oppGoals?: number;
  fitnessBoost: number;
  revenueM: number;
  marketabilityGain?: number;
}

export interface PreSeasonTourOption {
  id: string;
  region: string;
  city: string;
  revenueM: number;
  minReputation: number;
  fitnessGain: number;
  marketabilityBoost: number;
}

export interface PreSeasonState {
  active: boolean;
  season: number;
  completed: boolean;
  friendlies: PreSeasonFriendly[];
  tour: PreSeasonTourOption | null;
}

export interface CompetitionHistoryEntry {
  season: number;
  competitionId: CupCompetitionId | LeagueId;
  competitionName: string;
  championClubId?: string;
  championName: string;
  runnerUpName?: string;
  scoreline?: string;
}

export interface AwardRecipient {
  title: string;
  scope: 'World' | 'Continental' | 'League';
  leagueId?: LeagueId;
  leagueName?: string;
  playerName: string;
  playerId?: string;
  clubName: string;
  statLine: string;
  isManager?: boolean;
}

export interface WorldAwardsSeason {
  season: number;
  awards: AwardRecipient[];
}

export interface InternationalBreakReport {
  id: string;
  season: number;
  week: number;
  label: string;
  calledUpPlayers: Array<{ playerId: string; name: string; nationality: string; rating: number; goals: number; assists?: number; injured?: boolean }>;
  summary: string;
}

export interface InternationalTournament {
  id: string;
  season: number;
  name: 'World Cup' | 'European Championship' | 'AFCON' | 'Copa América';
  host: string;
  winner: string;
  runnerUp: string;
  finalScore: string;
  goldenBoot: string;
  bestPlayer: string;
  highlights: string[];
}

export interface MatchEvent {
  minute: number;
  type: 'goal' | 'yellow' | 'red' | 'chance' | 'save' | 'injury' | 'sub' | 'woodwork' | 'tactic';
  teamId: string;
  playerId?: string;
  playerName?: string;
  assistId?: string;
  assistName?: string;
  description: string;
  zone: number; // 0 (away box) to 100 (home box)
}

export interface MatchStats {
  homePossession: number;
  awayPossession: number;
  homeShots: number;
  awayShots: number;
  homeOnTarget: number;
  awayOnTarget: number;
  homeXg: number;
  awayXg: number;
  homeCorners: number;
  awayCorners: number;
  homeFouls: number;
  awayFouls: number;
  homeYellow: number;
  awayYellow: number;
  homeRed: number;
  awayRed: number;
  homePasses: number;
  awayPasses: number;
}

export interface MatchResult {
  fixtureId: string;
  week: number;
  homeClubId: string;
  awayClubId: string;
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  stats: MatchStats;
  playerRatings: Record<string, number>;
  motmPlayerId?: string;
  motmName?: string;
  attendance: number;
  gateRevenue: number; // millions EUR
  tacticalSummary?: string;
  competitionType?: 'league' | 'cup';
  cupId?: string;
  cupTieId?: string;
  cupName?: string;
  roundName?: string;
  cupLeg?: 1 | 2;
  cupIsLeaguePhase?: boolean;
  cupIsNeutralVenue?: boolean;
  cupVenueName?: string;
  cupVenueCity?: string;
  cupPriorAggHome?: number;
  cupPriorAggAway?: number;
  cupAggregateHome?: number;
  cupAggregateAway?: number;
  penaltiesHome?: number;
  penaltiesAway?: number;
  penaltiesWinnerId?: string;
  wentToExtraTime?: boolean;
  etGoalsHome?: number;
  etGoalsAway?: number;
  penaltyShootoutDetails?: {
    homeTakers: Array<{ playerId?: string; name: string; scored: boolean }>;
    awayTakers: Array<{ playerId?: string; name: string; scored: boolean }>;
  };
  // Actual eligible XIs selected by simulateMatchFull (single source of truth for Instant Sim & AI vs AI appearance logging)
  homeLineupIds?: string[];
  awayLineupIds?: string[];
  // Live 2D match engine sync payload (single source of truth for subs, minutes & stamina)
  liveLineupIds?: string[];
  liveMinutesByPlayer?: Record<string, number>;
  liveStaminaByPlayer?: Record<string, number>;
}

export interface Fixture {
  id: string;
  leagueId?: LeagueId;
  week: number;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  result?: MatchResult;
  competitionType?: 'league' | 'cup';
  cupId?: string;
  cupTieId?: string;
  cupName?: string;
  roundName?: string;
  cupLeg?: 1 | 2;
  cupIsLeaguePhase?: boolean;
  cupIsNeutralVenue?: boolean;
  cupVenueName?: string;
  cupVenueCity?: string;
  cupPriorAggHome?: number;
  cupPriorAggAway?: number;
}

export interface Scout {
  id: string;
  name: string;
  region: ScoutRegion;
  judgingAbility: number; // 65-95
  judgingPotential: number; // 65-95
  assignedPlayerIds: string[]; // up to 3 players at a time
  completedReports: number;
  nationality?: string;
  age?: number;
  wage?: number; // €k/wk
  signingFee?: number; // €M one-off fee
  contractYears?: number;
}

export type SquadStance =
  | 'Untouchable'
  | 'Key Player'
  | 'First Team'
  | 'Rotation'
  | 'Surplus'
  | 'Free Agent';

export type SquadRolePromise = 'Star Player' | 'Important Player' | 'Rotation' | 'Prospect';

export interface TransferPackage {
  upfrontFee: number; // millions EUR paid immediately
  installments: number; // millions EUR deferred (reduces effective cash pressure now)
  addOns: number; // millions EUR conditional bonuses (total of breakdown if provided)
  sellOnPct: number; // 0-35% future sale clause
  appearanceAddOn?: number; // millions EUR after appearance milestone
  goalAddOn?: number; // millions EUR after goal/contribution milestone
  promotionAddOn?: number; // millions EUR after promotion / UCL / trophy milestone
  loanBack?: boolean; // leave player on loan at selling club for remainder of season
  wageSharePct?: number; // 0-50% of first-season wages covered by counterparty
}

export interface ContractOffer {
  wage: number; // thousands EUR per week
  signingBonus: number; // millions EUR
  years: number; // 2-5
  squadRole: SquadRolePromise;
}

export interface NegotiationRound {
  round: number;
  actor: 'user' | 'club' | 'agent';
  action: 'offer' | 'counter' | 'accept' | 'reject' | 'walk-away' | 'withdraw';
  pkg?: TransferPackage;
  contract?: ContractOffer;
  message: string;
  week: number;
}

export interface TransferNegotiation {
  id: string;
  playerId: string;
  playerName: string;
  sellerClubId: string | null;
  stage: 'club' | 'personal-terms' | 'completed' | 'collapsed';
  status: 'awaiting-user' | 'accepted' | 'rejected' | 'locked';
  stance: SquadStance;
  patience: number;
  maxPatience: number;
  rounds: NegotiationRound[];
  lastOffer?: TransferPackage;
  clubCounter?: TransferPackage;
  agreedPackage?: TransferPackage;
  agentDemand?: ContractOffer;
  lockedUntilWeek?: number;
  createdWeek: number;
  updatedWeek: number;
}

export interface IncomingBidRound {
  actor: 'user' | 'buyer';
  action: 'offer' | 'counter' | 'accept' | 'reject' | 'walk-away';
  amount: number;
  pkg?: TransferPackage;
  message: string;
  week: number;
}

export interface TransferBid {
  id: string;
  direction: 'incoming' | 'outgoing';
  playerId: string;
  playerName: string;
  fromClubId: string;
  toClubId: string;
  amount: number; // millions EUR (total upfront or headline)
  upfrontFee?: number;
  installments?: number;
  addOns?: number;
  sellOnPct?: number;
  appearanceAddOn?: number;
  goalAddOn?: number;
  promotionAddOn?: number;
  loanBack?: boolean;
  wageSharePct?: number;
  isLoanOffer?: boolean;
  loanBuyOption?: number;
  loanWagePct?: number;
  proposedWage?: number;
  contractYears?: number;
  status: 'pending' | 'accepted' | 'rejected' | 'countered' | 'expired';
  counterAmount?: number;
  initialAmount?: number;
  counterCount?: number;
  patience?: number;
  maxPatience?: number;
  rounds?: IncomingBidRound[];
  week: number;
  message: string;
}

export type NewsCategory =
  | 'Match'
  | 'Transfer'
  | 'Breakout'
  | 'Injury'
  | 'Board'
  | 'Media'
  | 'Youth'
  | 'Stadium';

export interface NewsItem {
  id: string;
  week: number;
  season: number;
  category: NewsCategory;
  title: string;
  body: string;
  read: boolean;
  playerId?: string;
  clubId?: string;
  impact?: string;
  // Rich editorial report fields
  headlineTag?: string;
  author?: string;
  priority?: 'high' | 'normal' | 'low';
  details?: string[];
  stats?: Array<{ label: string; value: string; tone?: 'emerald' | 'amber' | 'rose' | 'sky' }>;
  actionTab?: ActiveTab;
  actionLabel?: string;
  // Broadsheet newspaper match report fields
  isNewspaperReport?: boolean;
  standfirst?: string;
  dateline?: string;
  pullQuote?: { text: string; attribution: string };
  boxScore?: {
    homeName: string;
    awayName: string;
    homeGoals: number;
    awayGoals: number;
    venue: string;
    attendance: number;
    competition: string;
    goals: Array<{ minute: number; team: 'home' | 'away'; text: string }>;
    cards: Array<{ minute: number; team: 'home' | 'away'; type: 'yellow' | 'red'; text: string }>;
    motm?: string;
    statsRows: Array<{ label: string; home: string; away: string }>;
  };
}

export type PressTone =
  | 'Measured'
  | 'Assertive'
  | 'Protective'
  | 'Demanding'
  | 'Mind Games'
  | 'Confident'
  | 'Diplomatic'
  | 'Defiant';

export interface PressOption {
  id: string;
  tone: PressTone;
  label: string;
  moraleDelta: number;
  boardDelta: number;
  fanDelta: number;
  pressureDelta?: number;
  rivalryDelta?: number; // negative = more heated rivalry, positive = more respect
  mediaReaction: string;
  rivalReply?: string;
}

export interface PressConference {
  id: string;
  week: number;
  season: number;
  contextLabel: string;
  stage?: 'pre-match' | 'post-match' | 'crisis' | 'title-race';
  opponentClubId?: string;
  opponentManager?: string;
  journalist: string;
  outlet: string;
  question: string;
  options: PressOption[];
  answered: boolean;
  chosenOptionId?: string;
}

export interface ManagerRivalry {
  clubId: string;
  clubName: string;
  managerName: string;
  tension: number; // -100 (bitter enemies) to +100 (close mutual respect)
  clashes: number;
  lastQuote: string;
  lastReply?: string;
  lastWeek: number;
  lastSeason: number;
}

export type MindGameActionId =
  | 'dig-rival'
  | 'question-tactics'
  | 'guarantee-win'
  | 'praise-rival'
  | 'defend-squad';

export type FacilityKey = 'stadium' | 'training' | 'academy' | 'medical' | 'commercial';

export interface FacilityLevel {
  key: FacilityKey;
  name: string;
  level: number; // 1-5
  maxLevel: number;
  description: string;
  benefitLabel: string;
  upgradeCost: number; // millions EUR for next level
  upgradeWeeks: number;
  upkeepPerWeek: number; // thousands EUR
  techEra?: number; // 1 = Modern Baseline, 2 = Data & Biomechanics, 3 = AI Science, 4+ = Bio-Tech
  lastUpgradedSeason?: number; // season when last upgraded/modernized
  downgradedWarning?: boolean; // true after slipping due to tech/science advances
}

export interface ActiveConstruction {
  facilityKey: FacilityKey;
  targetLevel: number;
  targetTechEra?: number;
  weeksRemaining: number;
  totalWeeks: number;
  startedWeek: number;
}

export interface BoardObjective {
  id: string;
  title: string;
  targetLabel: string;
  currentLabel: string;
  progress: number; // 0-100
  status: 'On Track' | 'At Risk' | 'Achieved' | 'Failed';
  importance: 'High' | 'Medium';
}

export type DashboardWidgetId =
  | 'next-fixture'
  | 'mini-table'
  | 'financial-pulse'
  | 'squad-form'
  | 'board-expectations'
  | 'world-news'
  | 'breakout-watch'
  | 'injury-report'
  | 'market-movers'
  | 'stadium-status';

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  title: string;
  visible: boolean;
  span: 'half' | 'full';
}

export type ActiveTab =
  | 'dashboard'
  | 'tactics'
  | 'matchday'
  | 'league'
  | 'analysis'
  | 'scouting'
  | 'transfers'
  | 'academy'
  | 'press'
  | 'stadium'
  | 'news'
  | 'jobs'
  | 'training'
  | 'staff';

export interface SeasonAward {
  season: number;
  leagueId?: LeagueId;
  leagueName?: string;
  championName: string;
  userFinish: number;
  goldenBootName: string;
  goldenBootGoals: number;
  breakoutPlayerName: string;
  breakoutGain: string;
}

export interface FinancialLog {
  week: number;
  income: number; // millions
  expenses: number; // millions
  balance: number; // millions
  matchday?: number;
  sponsors?: number;
  broadcast?: number;
  cupPrize?: number;
  transfers?: number;
  wages?: number;
  upkeep?: number;
  opsOverhead?: number;
  installments?: number;
  addOns?: number;
  debtInterest?: number;
}

export type SponsorSlot = 'shirt' | 'sleeve' | 'stadium-partner' | 'training-kit';

export interface SponsorDeal {
  id: string;
  slot: SponsorSlot;
  brandName: string;
  tagline: string;
  weeklyValue: number; // millions EUR per week
  annualValue: number; // millions EUR per season
  yearsRemaining: number;
  minReputation: number;
  accentColor: string;
  industry?: string;
  dealType?: 'fixed' | 'performance' | 'upfront' | 'long-term' | 'short-term';
  signingBonus?: number; // millions EUR paid upfront when signed
  bonusSummary?: string; // concise performance incentive description
  tier?: 'global' | 'continental' | 'regional';
}

export interface FfpStatus {
  squadCostRatio: number; // % of revenue spent on wages + amortized net spend
  netSpendThisSeason: number; // millions EUR
  status: 'Compliant' | 'Warning' | 'Breach';
  embargoActive: boolean;
  reason: string;
}

export type CupCompetitionId = 'domestic-cup' | 'ucl' | 'uel' | 'uecl';

export interface CupLeagueStanding {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export interface CupLeaguePhase {
  totalMatchdays: number;
  currentMatchday: number; // 1-indexed active matchday
  matchdayWeeks: number[]; // game week when each matchday resolves
  directQualCount: number; // ranks 1..directQualCount straight to Quarter-Finals
  playoffQualCount: number; // next ranks enter Knockout Play-off
  teamIds: string[];
  standings: CupLeagueStanding[];
  completed: boolean;
}

export interface CupTie {
  id: string;
  roundName: string;
  roundIndex: number; // -1 for League Phase, 0..N for Knockout rounds
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeGoals?: number;
  awayGoals?: number;
  penaltiesWinnerId?: string;
  winnerId?: string;
  leg?: 1 | 2;
  pairId?: string;
  matchday?: number;
  isLeaguePhase?: boolean;
  isNeutralVenue?: boolean;
  venueName?: string;
  venueCity?: string;
  /** Prior Leg 1 goals scored by this tie's homeClubId (populated on Leg 2). */
  priorAggHome?: number;
  /** Prior Leg 1 goals scored by this tie's awayClubId (populated on Leg 2). */
  priorAggAway?: number;
  /** Final cumulative aggregate goals for this tie's homeClubId (populated on Leg 2 completion). */
  aggregateHome?: number;
  /** Final cumulative aggregate goals for this tie's awayClubId (populated on Leg 2 completion). */
  aggregateAway?: number;
}

export interface CupFinalVenue {
  name: string;
  city: string;
  country?: string;
  capacity?: number;
}

export interface CupCompetition {
  id: CupCompetitionId;
  name: string;
  shortName: string;
  season: number;
  format?: 'knockout' | 'ucl-league-phase';
  phase?: 'league' | 'knockout';
  twoLeggedKnockouts?: boolean;
  leaguePhase?: CupLeaguePhase;
  finalVenue?: CupFinalVenue;
  currentRoundIndex: number;
  roundNames: string[];
  roundWeeks: number[]; // game week when each round (or Leg 1) resolves
  roundLeg2Weeks?: number[]; // game week when Leg 2 resolves (0 for single-leg Final)
  ties: CupTie[];
  drawPending?: boolean;
  drawLabel?: string;
  championClubId?: string;
  runnerUpClubId?: string;
  userEliminated?: boolean;
  prizeMoney: number; // millions EUR to winner
}

export interface SeasonFinaleEvent {
  type: 'champion' | 'promoted' | 'european' | 'mid-table' | 'relegated' | 'sacked';
  season: number;
  clubId: string;
  clubName: string;
  leagueName: string;
  finalPosition: number;
  points: number;
  headline: string;
  mediaQuote: string;
  boardReaction: string;
  fanReaction: string;
  trophiesWon: string[];
  clubRepBefore?: number;
  clubRepAfter?: number;
  clubRepDelta?: number;
  clubRepTierAfter?: ClubReputationTier;
}

export interface SackedState {
  reason: string;
  clubId: string;
  clubName: string;
  season: number;
  week: number;
  finalPosition: number;
}

export type ManagerOutfitId = 'suit-tie' | 'casual-suit' | 'tracksuit' | 'turtleneck' | 'overcoat';
export type ManagerHairStyle = 'short' | 'fade' | 'slick' | 'curly' | 'buzz' | 'bald' | 'long';
export type ManagerFacialHair = 'none' | 'stubble' | 'beard' | 'goatee' | 'mustache';

export interface ManagerAppearance {
  outfit: ManagerOutfitId;
  suitColor: string;
  accentColor: string;
  skinTone: string;
  hairStyle: ManagerHairStyle;
  hairColor: string;
  facialHair: ManagerFacialHair;
  glasses: boolean;
  background?: 'Former Pro' | 'Tactical Analyst' | 'Youth Coach' | 'Club Legend' | 'Grassroots Climber';
  accessory?: 'none' | 'cap' | 'headset' | 'whistle' | 'scarf';
}

export interface GameState {
  version: number;
  careerStarted: boolean;
  managerName: string;
  managerNationality?: string;
  managerAppearance?: ManagerAppearance;
  managerTier: ManagerTier;
  managerReputation: number; // 0-100
  managerHistory: ManagerHistoryEntry[];
  jobOffers: JobOffer[];
  lastSeasonRecap: SeasonRecap | null;
  userClubId: string;
  userLeagueId: LeagueId;
  season: number;
  week: number; // 1 to totalWeeks
  totalWeeks: number;
  phase: 'pre-match' | 'post-match' | 'season-end';
  transferBudget: number; // millions EUR
  wageBudget: number; // thousands EUR/week
  cashBalance: number; // millions EUR
  boardConfidence: number; // 0-100
  fanSupport: number; // 0-100
  squadMorale: number; // 0-100
  transferWindowOpen: boolean;
  clubs: Club[];
  players: Player[];
  fixtures: Fixture[];
  tactics: TacticsConfig;
  scouts: Scout[];
  bids: TransferBid[];
  news: NewsItem[];
  pressConferences: PressConference[];
  facilities: Record<FacilityKey, FacilityLevel>;
  facilityTechEra?: number; // global sports science/tech era (advances every 3 seasons)
  activeConstruction: ActiveConstruction | null;
  boardObjectives: BoardObjective[];
  dashboardWidgets: DashboardWidgetConfig[];
  financialHistory: FinancialLog[];
  seasonAwards: SeasonAward[];
  lastMatchResult: MatchResult | null;
  seasonStartOveralls: Record<string, number>;
  promotedYouthCount: number;
  savedTactics?: SavedCustomTactic[];
  training?: TrainingState;
  delegation?: ClubDelegation;
  negotiations?: TransferNegotiation[];
  deferredObligations?: number; // millions EUR owed from past installment transfers
  mediaPressure?: number; // 0-100 scrutiny level (rises on bad runs, drops on wins)
  managerRivalries?: Record<string, ManagerRivalry>;
  mindGameCooldowns?: Record<string, number>;
  // New v4 deep systems
  sponsors?: SponsorDeal[];
  seasonNetTransferSpend?: number; // millions EUR net spend this season (for FFP)
  debtInterestPaid?: number;
  ffpViolationWeeks?: number;
  cups?: CupCompetition[];
  trophiesWon?: Array<{ season: number; competition: string; clubName: string }>;
  seasonFinaleEvent?: SeasonFinaleEvent | null;
  sackedState?: SackedState | null;
  youthIntakePendingNotice?: boolean;
  pendingYouthIntake?: Player[];
  lastYouthIntakeSeason?: number;
  aiTransferCountThisSeason?: number;
  legendsEnabled?: boolean;
  // v6 comprehensive systems
  managers?: ManagerProfile[];
  aiManagerMovements?: ManagerMovementLog[];
  staffMarket?: CoachStaff[];
  scoutMarket?: Scout[];
  liveEditorCheats?: LiveEditorCheats;
  ffpManualOverride?: FfpManualOverride | null;
  preSeason?: PreSeasonState | null;
  competitionHistory?: CompetitionHistoryEntry[];
  awardsHistory?: WorldAwardsSeason[];
  internationalBreaks?: InternationalBreakReport[];
  internationalTournaments?: InternationalTournament[];
  deadlineDayActive?: boolean;
  transferWindowAlertsSent?: Record<string, boolean>;
  activeWindowAlert?: WindowAlert | null;
  dismissedWindowAlerts?: Record<string, boolean>;
  sponsorOffers?: SponsorDeal[];
  userManagerStats?: ManagerPlaystyleStats;
  managerAttributeOverrides?: Partial<ManagerAttributes>;
  seasonStartManagerAttrs?: ManagerAttributes;
  managerTenureStartSeason?: number;
  appliedPepTalkKeys?: string[];
  activeMatch?: ActiveMatchSnapshot | null;
  lastMindGameAbsWeek?: number;
  aiContractCatchUpDone?: boolean;
  aiYouthCatchUpDone?: boolean;
}

export type WindowAlertKind =
  | 'summer-open'
  | 'winter-open'
  | 'deadline-warning'
  | 'window-closed'
  | 'bosman-open';

export interface WindowAlert {
  key: string;
  kind: WindowAlertKind;
  season: number;
  week: number;
  title: string;
  body: string;
  ctaLabel: string;
  ctaTarget: 'market' | 'bosman';
  weeksRemaining?: number;
  atRiskCount?: number;
}

export interface ActiveMatchSnapshot {
  result: MatchResult;
  minute: number;
  speedMode: 'key' | '1x' | '2x' | '4x';
  liveLineupIds: string[];
  liveStamina: Record<string, number>;
  liveCards: Record<string, 'yellow' | 'red' | null>;
  extraEvents: MatchEvent[];
  subsUsed: number;
  subOutMin: Record<string, number>;
  subInMin: Record<string, number>;
  revealedKeys: string[];
  playedHighlightKeys: string[];
  halftimeTalkDone: boolean;
  pepTalkReaction: {
    title: string;
    body: string;
    tone: string;
    mood: PepTalkOption['reactionMood'];
  } | null;
  cupKey: string | null;
  clubId: string;
  season: number;
  week: number;
}

export type PepTalkTone =
  | 'Passionate'
  | 'Calm'
  | 'Assertive'
  | 'Inspiring'
  | 'No Pressure'
  | 'Hairdryer'
  | 'Praise'
  | 'Focus'
  | 'Cautious';

export interface PepTalkOption {
  id: string;
  tone: PepTalkTone;
  label: string;
  shortHint: string;
  moraleDelta: number; // post-match / immediate morale shift
  attackMult: number; // e.g. 1.12 = +12% attacking threat
  defenseMult: number; // e.g. 1.08 = +8% defensive solidity
  pressingBoost: number; // e.g. +10 pressing energy in 2D sim
  staminaLift: number; // instant adrenaline spark at HT
  reactionTitle: string;
  reactionBody: string;
  reactionMood: 'fired-up' | 'focused' | 'relieved' | 'tense' | 'complacent';
}

export interface PepTalkBundle {
  stage: 'pre-match' | 'halftime';
  headline: string;
  situation: string;
  options: PepTalkOption[];
}
