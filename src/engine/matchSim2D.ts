import { DEFAULT_INDIVIDUAL_INSTRUCTIONS, DEFAULT_TACTICAL_SLIDERS, getEffectiveFormationSlots } from '../data/formations';
import { getTacticalMatchSignature, type TacticalIdentitySignature } from '../data/tacticsEngine';
import { getPlayerDetailedAttributeMap, getTraitPressBonus, getTraitSpeedMultiplier, getTraitStaminaMultiplier } from '../data/traits';
import type { Club, IndividualPlayerInstructions, MatchEvent, PepTalkOption, Player, PlayerTrait, TacticsConfig, TacticalSliders } from '../types/game';

export const PITCH_W = 105;
export const PITCH_H = 68;
export const GOAL_HALF_H = 3.66;
export const GOAL_HEIGHT_Z = 2.44;
export const GOAL_CENTER_Y = PITCH_H / 2;
export const FIXED_SIM_DT = 1 / 60;
export const HALFWAY_NORM_X = 50;
export const BOX_NORM_X = 100 - (16.5 / PITCH_W) * 100; // ~84.29 (attacking penalty area line)
export const MIN_NORMAL_SHOT_NORM_X = 68; // ~33.6m from goal; blocks midfield/own-half shooting

export type SimCameraMode = 'broadcast' | 'tactical' | 'follow';

export type MatchPlayState =
  | 'KICKOFF'
  | 'IN_PLAY_ATTACK'
  | 'IN_PLAY_DEFEND'
  | 'TRANSITION_TO_ATTACK'
  | 'TRANSITION_TO_DEFEND'
  | 'SET_PIECE'
  | 'DEAD_BALL';

export type SetPieceKind = 'none' | 'kickoff' | 'goal-kick' | 'throw-in' | 'offside-fk' | 'corner';

export type PlayerBehaviorState =
  | 'NORMAL'
  | 'RECOVER_ONSIDE'
  | 'PRESS'
  | 'SUPPORT'
  | 'RUN_IN_BEHIND'
  | 'GK_SAVE'
  | 'FIRST_TOUCH';

export interface SimCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  tone: 'emerald' | 'amber' | 'rose' | 'sky' | 'white';
  ttl: number;
  maxTtl: number;
}

export interface SimPlayer {
  id: string;
  team: 'home' | 'away';
  number: number;
  shortName: string;
  position: string;
  role: string;
  isGK: boolean;
  /** Normalized formation anchor (x: 0..100 attacking toward 100, y: 0..100). */
  anchorNormX: number;
  anchorNormY: number;
  /** World-space anchor computed from dynamic tactical shift each tick. */
  anchorX: number;
  anchorY: number;
  /** Legacy world-space base kept in sync with anchorNorm for compatibility. */
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  stride: number;
  stamina: number;
  pace: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  vision: number;
  composure: number;
  shooting: number;
  traits: PlayerTrait[];
  ins: IndividualPlayerInstructions;
  pressTimer: number;
  tackleCooldown: number;
  kickCooldown: number;
  firstTouchTimer: number;
  offsidePending: boolean;
  offsideLineAtPass: number | null;
  behaviorState: PlayerBehaviorState;
  card: 'yellow' | 'red' | null;
  targetX: number;
  targetY: number;
}

export interface SimBall {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  ownerId: string | null;
  lastTouchTeam: 'home' | 'away';
  lastTouchId: string | null;
  inFlightToId: string | null;
  flightPassType: 'short' | 'long' | 'cross' | 'through' | 'shot' | 'error' | 'clear';
  isRestartDelivery: boolean;
  shotOriginNormX: number | null;
  shotTargetY: number | null;
  shotTargetZ: number | null;
  spin: number;
  trail: Array<{ x: number; y: number; z: number }>;
}

export interface SimDiagnostics {
  matchState: MatchPlayState;
  setPieceType: SetPieceKind;
  offsideFlags: number;
  homeOffsides: number;
  awayOffsides: number;
  recoverOnsideCount: number;
  shotsOutsideBox: number;
  shotsBehindHalfway: number;
  blockedShotAttempts: number;
  openPlaySaves: number;
  openPlayWoodwork: number;
  avgHomeCompactness: number;
  avgAwayCompactness: number;
  maxClumpingNearBall: number;
  currentClumpingNearBall: number;
  stateTransitions: number;
  nanGuardFixes: number;
  oobGuardFixes: number;
  invalidGoalCreditsBlocked: number;
  homeOffsideLineNormX: number;
  awayOffsideLineNormX: number;
  homeSecondLastDefNormX: number;
  awaySecondLastDefNormX: number;
  tickCount: number;
}

export interface SimTelemetry {
  homeShortPasses: number;
  awayShortPasses: number;
  homeLongBalls: number;
  awayLongBalls: number;
  homeErrors: number;
  awayErrors: number;
  homePressWins: number;
  awayPressWins: number;
  homeCrosses: number;
  awayCrosses: number;
  homeInterceptions: number;
  awayInterceptions: number;
  homeAvgStamina: number;
  awayAvgStamina: number;
  playerStamina: Record<string, number>;
  playerCards: Record<string, 'yellow' | 'red' | null>;
  counterPressActive: 'home' | 'away' | null;
  phaseLabel: string;
  caption: string;
  diagnostics: SimDiagnostics;
}

/** Immutable render snapshot emitted by the simulation tick so Canvas never mutates state. */
export interface MatchRenderSnapshot {
  clockSec: number;
  matchState: MatchPlayState;
  counterPressTeam: 'home' | 'away' | null;
  leftNetRipple: number;
  rightNetRipple: number;
  players: ReadonlyArray<{
    id: string;
    team: 'home' | 'away';
    number: number;
    shortName: string;
    position: string;
    isGK: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    stride: number;
    stamina: number;
    pressTimer: number;
    card: 'yellow' | 'red' | null;
    offsidePending: boolean;
    behaviorState: PlayerBehaviorState;
    anchorX: number;
    anchorY: number;
  }>;
  ball: {
    x: number;
    y: number;
    z: number;
    ownerId: string | null;
    flightPassType: SimBall['flightPassType'];
    trail: ReadonlyArray<{ x: number; y: number; z: number }>;
  };
  callouts: ReadonlyArray<SimCallout>;
  homeOffsideLineWorldX: number;
  awayOffsideLineWorldX: number;
  diagnostics: SimDiagnostics;
}

export interface HighlightDirector {
  id: string;
  event: MatchEvent;
  team: 'home' | 'away';
  stage: 'build' | 'approach' | 'final-ball' | 'shot' | 'celebrate' | 'done';
  stageTimer: number;
  flavor: 'gegenpress' | 'tiki-taka' | 'counter' | 'wing-cross' | 'direct' | 'foul';
  actorId: string;
  assisterId: string;
  midId: string;
  passCount: number;
  revealed: boolean;
  shotTargetY: number;
  shotTargetZ: number;
  buildKicked: boolean;
  flankY: number;
  boxTargetY: number;
}

export interface TeamTacticalDNA {
  sliders: TacticalSliders;
  transition: TacticsConfig['transition'];
  passingStyle: TacticsConfig['passing'];
  styleName: string;
  familiarity: number;
  isUser: boolean;
  avgPassing: number;
  avgComposure: number;
  avgPhysical: number;
  sig?: TacticalIdentitySignature;
}

export interface MatchEngine2D {
  players: SimPlayer[];
  ball: SimBall;
  homeDNA: TeamTacticalDNA;
  awayDNA: TeamTacticalDNA;
  homeClub?: Club;
  awayClub?: Club;
  possessionTeam: 'home' | 'away';
  matchState: MatchPlayState;
  stateTimer: number;
  setPieceType: SetPieceKind;
  setPieceTeam: 'home' | 'away';
  setPieceSpot: { x: number; y: number };
  counterPressTeam: 'home' | 'away' | null;
  counterPressTimer: number;
  actionCooldown: number;
  clockSec: number;
  lastMinuteSeen: number;
  leftNetRipple: number;
  rightNetRipple: number;
  callouts: SimCallout[];
  nextCalloutId: number;
  rngState: number;
  diagnostics: SimDiagnostics;
  telemetry: SimTelemetry;
  director: HighlightDirector | null;
  lastDirector: HighlightDirector | null;
  lastGoalDirector: HighlightDirector | null;
  isReplaying: boolean;
  onRevealEvent?: (event: MatchEvent) => void;
  onHighlightEnd?: () => void;
  onKick?: (power: 'pass' | 'long' | 'shot') => void;
  onCrowdSwell?: (intensity: number) => void;
}

const DEFAULT_AI_SLOTS = [
  { x: 50, y: 92, pos: 'GK' },
  { x: 10, y: 72, pos: 'LB' },
  { x: 34, y: 76, pos: 'CB' },
  { x: 66, y: 76, pos: 'CB' },
  { x: 90, y: 72, pos: 'RB' },
  { x: 10, y: 38, pos: 'LW' },
  { x: 38, y: 52, pos: 'CM' },
  { x: 62, y: 52, pos: 'CM' },
  { x: 90, y: 38, pos: 'RW' },
  { x: 38, y: 19, pos: 'ST' },
  { x: 62, y: 19, pos: 'ST' },
];

const SHIRT_NUMBERS = [1, 3, 4, 5, 2, 6, 8, 10, 11, 9, 7];

// ---------------------------------------------------------------------------
// Math & Normalized Pitch Coordinate Helpers (Both teams attack toward x=100)
// ---------------------------------------------------------------------------
function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}
function isFiniteNum(n: number): boolean {
  return Number.isFinite(n) && !Number.isNaN(n);
}

/** Deterministic PRNG (Mulberry32 step) so match physics ticks are reproducible. */
function nextRand(engine: MatchEngine2D): number {
  engine.rngState = (engine.rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(engine.rngState ^ (engine.rngState >>> 15), 1 | engine.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Converts world X (0..105) into attacking team's normalized X (0=own goal, 100=opp goal). */
export function toNormX(worldX: number, team: 'home' | 'away'): number {
  return team === 'home' ? (worldX / PITCH_W) * 100 : ((PITCH_W - worldX) / PITCH_W) * 100;
}
/** Converts normalized X (0..100 attacking toward 100) back to world X (0..105). */
export function fromNormX(normX: number, team: 'home' | 'away'): number {
  return team === 'home' ? (normX / 100) * PITCH_W : PITCH_W - (normX / 100) * PITCH_W;
}
/** Converts world Y (0..68) into team-oriented normalized Y (0=left flank, 100=right flank). */
export function toNormY(worldY: number, team: 'home' | 'away'): number {
  return team === 'home' ? (worldY / PITCH_H) * 100 : ((PITCH_H - worldY) / PITCH_H) * 100;
}
/** Converts team-oriented normalized Y (0..100) back to world Y (0..68). */
export function fromNormY(normY: number, team: 'home' | 'away'): number {
  return team === 'home' ? (normY / 100) * PITCH_H : PITCH_H - (normY / 100) * PITCH_H;
}

function getLastName(name?: string, fallback?: string): string {
  if (!name) return fallback ?? '';
  const parts = name.trim().split(' ');
  return parts[parts.length - 1].slice(0, 11);
}

function createEmptyDiagnostics(): SimDiagnostics {
  return {
    matchState: 'KICKOFF',
    setPieceType: 'kickoff',
    offsideFlags: 0,
    homeOffsides: 0,
    awayOffsides: 0,
    recoverOnsideCount: 0,
    shotsOutsideBox: 0,
    shotsBehindHalfway: 0,
    blockedShotAttempts: 0,
    openPlaySaves: 0,
    openPlayWoodwork: 0,
    avgHomeCompactness: 20,
    avgAwayCompactness: 20,
    maxClumpingNearBall: 0,
    currentClumpingNearBall: 0,
    stateTransitions: 0,
    nanGuardFixes: 0,
    oobGuardFixes: 0,
    invalidGoalCreditsBlocked: 0,
    homeOffsideLineNormX: 50,
    awayOffsideLineNormX: 50,
    homeSecondLastDefNormX: 65,
    awaySecondLastDefNormX: 65,
    tickCount: 0,
  };
}

function setMatchState(engine: MatchEngine2D, next: MatchPlayState, label?: string) {
  if (engine.matchState !== next) {
    engine.matchState = next;
    engine.stateTimer = 0;
    engine.diagnostics.matchState = next;
    engine.diagnostics.stateTransitions++;
  }
  if (label) engine.telemetry.phaseLabel = label;
}

/**
 * Computes FIFA Law 11 offside line for `attTeam` in normalized attacking coords (0..100 toward 100):
 * - `secondLastDefenderNormX`: 2nd deepest defending player (includes GK accurately).
 * - `offsideLineNormX`: furthest legal onside X = max(50 halfway, secondLastDefender, ballX).
 *   (Equivalently, distance from defending goal = min(100 - secondLastDef, 50, 100 - ballX).)
 */
function computeOffsideLines(engine: MatchEngine2D, attTeam: 'home' | 'away') {
  const defTeam: 'home' | 'away' = attTeam === 'home' ? 'away' : 'home';
  const defNormXs = engine.players
    .filter((p) => p.team === defTeam && p.card !== 'red')
    .map((p) => toNormX(p.x, attTeam))
    .sort((a, b) => b - a);
  const secondLastDefNormX = defNormXs.length >= 2 ? defNormXs[1] : defNormXs[0] ?? 75;
  const ballNormX = toNormX(engine.ball.x, attTeam);
  const offsideLineNormX = Math.max(HALFWAY_NORM_X, secondLastDefNormX, ballNormX);
  return { secondLastDefNormX, offsideLineNormX, ballNormX };
}

function clearAllOffsideFlags(engine: MatchEngine2D, team?: 'home' | 'away') {
  for (const p of engine.players) {
    if (team && p.team !== team) continue;
    p.offsidePending = false;
    p.offsideLineAtPass = null;
    if (p.behaviorState === 'RECOVER_ONSIDE') p.behaviorState = 'NORMAL';
  }
}

export function createSimSnapshot(engine: MatchEngine2D): MatchRenderSnapshot {
  const homeOff = computeOffsideLines(engine, 'home');
  const awayOff = computeOffsideLines(engine, 'away');
  return {
    clockSec: engine.clockSec,
    matchState: engine.matchState,
    counterPressTeam: engine.counterPressTeam,
    leftNetRipple: engine.leftNetRipple,
    rightNetRipple: engine.rightNetRipple,
    players: engine.players.map((p) => ({
      id: p.id,
      team: p.team,
      number: p.number,
      shortName: p.shortName,
      position: p.position,
      isGK: p.isGK,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      angle: p.angle,
      stride: p.stride,
      stamina: p.stamina,
      pressTimer: p.pressTimer,
      card: p.card,
      offsidePending: p.offsidePending,
      behaviorState: p.behaviorState,
      anchorX: p.anchorX,
      anchorY: p.anchorY,
    })),
    ball: {
      x: engine.ball.x,
      y: engine.ball.y,
      z: engine.ball.z,
      ownerId: engine.ball.ownerId,
      flightPassType: engine.ball.flightPassType,
      trail: engine.ball.trail.map((pt) => ({ ...pt })),
    },
    callouts: engine.callouts.map((c) => ({ ...c })),
    homeOffsideLineWorldX: fromNormX(homeOff.offsideLineNormX, 'home'),
    awayOffsideLineWorldX: fromNormX(awayOff.offsideLineNormX, 'away'),
    diagnostics: { ...engine.diagnostics },
  };
}

/**
 * In-place snapshot fill to eliminate 60fps object/array GC allocations inside LivePitch2D.
 * Still enforces read-only separation between simulation state and renderer draw calls.
 */
export function fillSimSnapshot(engine: MatchEngine2D, target: MatchRenderSnapshot): MatchRenderSnapshot {
  const homeOff = computeOffsideLines(engine, 'home');
  const awayOff = computeOffsideLines(engine, 'away');
  target.clockSec = engine.clockSec;
  target.matchState = engine.matchState;
  target.counterPressTeam = engine.counterPressTeam;
  target.leftNetRipple = engine.leftNetRipple;
  target.rightNetRipple = engine.rightNetRipple;

  const ep = engine.players;
  const playersBuf = target.players as Array<{
    id: string; team: 'home' | 'away'; number: number; shortName: string;
    position: string; isGK: boolean; x: number; y: number; vx: number; vy: number;
    angle: number; stride: number; stamina: number; pressTimer: number;
    card: 'yellow' | 'red' | null; offsidePending: boolean;
    behaviorState: PlayerBehaviorState; anchorX: number; anchorY: number;
  }>;
  if (playersBuf.length !== ep.length) {
    playersBuf.length = ep.length;
  }
  for (let i = 0; i < ep.length; i++) {
    const p = ep[i];
    let dst = playersBuf[i];
    if (!dst) {
      dst = {
        id: p.id, team: p.team, number: p.number, shortName: p.shortName,
        position: p.position, isGK: p.isGK, x: p.x, y: p.y, vx: p.vx, vy: p.vy,
        angle: p.angle, stride: p.stride, stamina: p.stamina, pressTimer: p.pressTimer,
        card: p.card, offsidePending: p.offsidePending, behaviorState: p.behaviorState,
        anchorX: p.anchorX, anchorY: p.anchorY,
      };
      playersBuf[i] = dst;
    } else {
      dst.id = p.id;
      dst.team = p.team;
      dst.number = p.number;
      dst.shortName = p.shortName;
      dst.position = p.position;
      dst.isGK = p.isGK;
      dst.x = p.x;
      dst.y = p.y;
      dst.vx = p.vx;
      dst.vy = p.vy;
      dst.angle = p.angle;
      dst.stride = p.stride;
      dst.stamina = p.stamina;
      dst.pressTimer = p.pressTimer;
      dst.card = p.card;
      dst.offsidePending = p.offsidePending;
      dst.behaviorState = p.behaviorState;
      dst.anchorX = p.anchorX;
      dst.anchorY = p.anchorY;
    }
  }

  target.ball.x = engine.ball.x;
  target.ball.y = engine.ball.y;
  target.ball.z = engine.ball.z;
  target.ball.ownerId = engine.ball.ownerId;
  target.ball.flightPassType = engine.ball.flightPassType;
  const bt = engine.ball.trail;
  const trailBuf = target.ball.trail as Array<{ x: number; y: number; z: number }>;
  if (trailBuf.length !== bt.length) {
    trailBuf.length = bt.length;
  }
  for (let i = 0; i < bt.length; i++) {
    const srcPt = bt[i];
    if (!trailBuf[i]) {
      trailBuf[i] = { x: srcPt.x, y: srcPt.y, z: srcPt.z };
    } else {
      trailBuf[i].x = srcPt.x;
      trailBuf[i].y = srcPt.y;
      trailBuf[i].z = srcPt.z;
    }
  }

  const ec = engine.callouts;
  const calloutBuf = target.callouts as SimCallout[];
  if (calloutBuf.length !== ec.length) {
    calloutBuf.length = ec.length;
  }
  for (let i = 0; i < ec.length; i++) {
    const sc = ec[i];
    if (!calloutBuf[i]) {
      calloutBuf[i] = { ...sc };
    } else {
      calloutBuf[i].id = sc.id;
      calloutBuf[i].x = sc.x;
      calloutBuf[i].y = sc.y;
      calloutBuf[i].text = sc.text;
      calloutBuf[i].tone = sc.tone;
      calloutBuf[i].ttl = sc.ttl;
      calloutBuf[i].maxTtl = sc.maxTtl;
    }
  }

  target.homeOffsideLineWorldX = fromNormX(homeOff.offsideLineNormX, 'home');
  target.awayOffsideLineWorldX = fromNormX(awayOff.offsideLineNormX, 'away');
  Object.assign(target.diagnostics, engine.diagnostics);
  return target;
}

export function buildTeamDNA(
  isUser: boolean,
  tactics: TacticsConfig,
  players: Player[],
  familiarity: number,
  club?: Club,
): TeamTacticalDNA {
  const active = players.slice(0, 11);
  const avg = (k: keyof Player['attributes'], fb: number) =>
    active.length ? active.reduce((s, p) => s + p.attributes[k], 0) / active.length : fb;

  if (isUser) {
    const s = tactics.sliders ?? DEFAULT_TACTICAL_SLIDERS;
    const sig = getTacticalMatchSignature(tactics);
    return {
      sliders: { ...s },
      transition: tactics.transition,
      passingStyle: tactics.passing,
      styleName: sig.name,
      familiarity: clamp(familiarity, 20, 100),
      isUser: true,
      avgPassing: avg('passing', 70),
      avgComposure: avg('composure', 70),
      avgPhysical: avg('physical', 70),
      sig,
    };
  }

  const str = club?.strength ?? 70;
  const hash = (club?.id ?? 'ai').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const mode = hash % 4;
  const sliders: TacticalSliders =
    str >= 81
      ? mode === 0
        ? { mentality: 68, tempo: 42, passingDirectness: 24, pressing: 78, defensiveLine: 76, width: 46, creativeFreedom: 74, timeWasting: 14 }
        : { mentality: 72, tempo: 78, passingDirectness: 44, pressing: 86, defensiveLine: 80, width: 58, creativeFreedom: 64, timeWasting: 10 }
      : mode === 1
        ? { mentality: 40, tempo: 72, passingDirectness: 74, pressing: 44, defensiveLine: 32, width: 52, creativeFreedom: 40, timeWasting: 36 }
        : mode === 2
          ? { mentality: 54, tempo: 58, passingDirectness: 52, pressing: 58, defensiveLine: 52, width: 68, creativeFreedom: 50, timeWasting: 24 }
          : { mentality: 34, tempo: 44, passingDirectness: 68, pressing: 36, defensiveLine: 26, width: 42, creativeFreedom: 36, timeWasting: 44 };

  const aiTransition = sliders.passingDirectness >= 65 ? 'Counter-Attack' : 'Balanced';
  const aiPassing = sliders.passingDirectness < 36 ? 'Short' : sliders.passingDirectness > 66 ? 'Direct' : 'Mixed';
  const aiSig = getTacticalMatchSignature({
    ...tactics,
    activePreset: 'custom',
    sliders,
    transition: aiTransition,
    passing: aiPassing,
  });

  return {
    sliders,
    transition: aiTransition,
    passingStyle: aiPassing,
    styleName: str >= 81 ? (mode === 0 ? 'Tiki-Taka' : 'Gegenpress') : sliders.passingDirectness >= 68 ? 'Direct Counter' : mode === 2 ? 'Wing Overload' : 'Low Block',
    familiarity: clamp(Math.round(str * 0.94), 52, 88),
    isUser: false,
    avgPassing: avg('passing', str),
    avgComposure: avg('composure', str),
    avgPhysical: avg('physical', str),
    sig: aiSig,
  };
}

function createSimPlayers(params: {
  team: 'home' | 'away';
  isUser: boolean;
  tactics: TacticsConfig;
  players: Player[];
  club?: Club;
}): SimPlayer[] {
  const { team, isUser, tactics, players, club } = params;
  const list = isUser ? getEffectiveFormationSlots(tactics) : DEFAULT_AI_SLOTS;
  const fbRating = club?.strength ?? 68;

  return list.map((slot, idx) => {
    const p = players[idx];
    const pos = 'position' in slot ? slot.position : slot.pos;
    const isGK = pos === 'GK';
    const rawX = slot.x; // width 0..100
    const rawY = slot.y; // height 0..100 (90=GK, 21=ST)
    const ins = isUser ? (tactics.slotInstructions?.[idx] ?? DEFAULT_INDIVIDUAL_INSTRUCTIONS) : DEFAULT_INDIVIDUAL_INSTRUCTIONS;

    // Normalized attacking anchors (both teams attack toward normX = 100)
    const anchorNormX = isGK ? 4.2 : clamp((1 - rawY / 100) * 70 + 12, 14, 78);
    const anchorNormY = clamp(rawX, 5, 95);

    const baseX = fromNormX(anchorNormX, team);
    const baseY = fromNormY(anchorNormY, team);

    // Kick-off compact shape strictly inside own half (normX <= 48)
    const kickNormX = isGK ? 4.2 : Math.min(anchorNormX, 47.5);
    const kickX = fromNormX(kickNormX, team);

    return {
      id: p?.id ?? `${team}-${idx}`,
      team,
      number: SHIRT_NUMBERS[idx] ?? idx + 1,
      shortName: getLastName(p?.name, pos),
      position: pos,
      role: isUser ? (tactics.slotRoles[idx] ?? pos) : pos,
      isGK,
      anchorNormX,
      anchorNormY,
      anchorX: kickX,
      anchorY: baseY,
      baseX,
      baseY,
      x: kickX,
      y: baseY,
      vx: 0,
      vy: 0,
      angle: team === 'home' ? 0 : Math.PI,
      stride: (idx * 1.1) % (Math.PI * 2),
      stamina: p?.fitness ?? 95,
      ...(p
        ? (() => {
            const det = getPlayerDetailedAttributeMap(p);
            return {
              pace: Math.round(det.pace * 0.58 + det.acceleration * 0.42),
              passing: Math.round(det.passing * 0.72 + det.crossing * 0.16 + det.firstTouch * 0.12),
              dribbling: Math.round(det.dribbling * 0.52 + det.firstTouch * 0.24 + det.agility * 0.14 + det.balance * 0.10),
              defending: Math.round(det.tackling * 0.42 + det.marking * 0.30 + det.positioning * 0.16 + det.anticipation * 0.12),
              physical: Math.round(det.stamina * 0.55 + det.strength * 0.30 + det.balance * 0.15),
              vision: Math.round(det.vision * 0.62 + det.decisions * 0.22 + det.flair * 0.16),
              composure: Math.round(det.composure * 0.62 + det.decisions * 0.24 + det.anticipation * 0.14),
              shooting: Math.round(det.finishing * 0.62 + det.longShots * 0.22 + det.offTheBall * 0.16),
            };
          })()
        : {
            pace: fbRating,
            passing: fbRating,
            dribbling: fbRating,
            defending: fbRating,
            physical: fbRating,
            vision: fbRating,
            composure: fbRating,
            shooting: fbRating,
          }),
      traits: p?.traits ?? [],
      ins,
      pressTimer: 0,
      tackleCooldown: 0,
      kickCooldown: 0,
      firstTouchTimer: 0,
      offsidePending: false,
      offsideLineAtPass: null,
      behaviorState: 'NORMAL',
      card: null,
      targetX: kickX,
      targetY: baseY,
    };
  });
}

export function createMatchEngine2D(params: {
  homeClub?: Club;
  awayClub?: Club;
  homePlayers: Player[];
  awayPlayers: Player[];
  userClubId: string;
  tactics: TacticsConfig;
  familiarity: number;
  seed?: number;
}): MatchEngine2D {
  const { homeClub, awayClub, homePlayers, awayPlayers, userClubId, tactics, familiarity, seed } = params;
  const homeIsUser = homeClub?.id === userClubId;
  const awayIsUser = awayClub?.id === userClubId;

  const homeSim = createSimPlayers({ team: 'home', isUser: homeIsUser, tactics, players: homePlayers, club: homeClub });
  const awaySim = createSimPlayers({ team: 'away', isUser: awayIsUser, tactics, players: awayPlayers, club: awayClub });
  const players = [...homeSim, ...awaySim];

  const homeDNA = buildTeamDNA(homeIsUser, tactics, homePlayers, familiarity, homeClub);
  const awayDNA = buildTeamDNA(awayIsUser, tactics, awayPlayers, familiarity, awayClub);

  const kicker = homeSim.find((p) => !p.isGK && p.position === 'ST') ?? homeSim[9] ?? homeSim[0];
  kicker.x = PITCH_W / 2 - 0.6;
  kicker.y = GOAL_CENTER_Y;
  kicker.targetX = kicker.x;
  kicker.targetY = kicker.y;

  const seedStr = `${homeClub?.id ?? 'h'}-${awayClub?.id ?? 'a'}`;
  const computedSeed = seed ?? (seedStr.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 1337) || 42);
  const diagnostics = createEmptyDiagnostics();

  return {
    players,
    ball: {
      x: PITCH_W / 2,
      y: GOAL_CENTER_Y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ownerId: kicker.id,
      lastTouchTeam: 'home',
      lastTouchId: kicker.id,
      inFlightToId: null,
      flightPassType: 'short',
      isRestartDelivery: true,
      shotOriginNormX: null,
      shotTargetY: null,
      shotTargetZ: null,
      spin: 0,
      trail: [],
    },
    homeDNA,
    awayDNA,
    homeClub,
    awayClub,
    possessionTeam: 'home',
    matchState: 'KICKOFF',
    stateTimer: 0,
    setPieceType: 'kickoff',
    setPieceTeam: 'home',
    setPieceSpot: { x: PITCH_W / 2, y: GOAL_CENTER_Y },
    counterPressTeam: null,
    counterPressTimer: 0,
    actionCooldown: 0.45,
    clockSec: 0,
    lastMinuteSeen: 0,
    leftNetRipple: 0,
    rightNetRipple: 0,
    callouts: [],
    nextCalloutId: 1,
    rngState: computedSeed,
    diagnostics,
    telemetry: {
      homeShortPasses: 0,
      awayShortPasses: 0,
      homeLongBalls: 0,
      awayLongBalls: 0,
      homeErrors: 0,
      awayErrors: 0,
      homePressWins: 0,
      awayPressWins: 0,
      homeCrosses: 0,
      awayCrosses: 0,
      homeInterceptions: 0,
      awayInterceptions: 0,
      homeAvgStamina: 96,
      awayAvgStamina: 96,
      playerStamina: Object.fromEntries(players.map((p) => [p.id, Math.round(p.stamina)])),
      playerCards: Object.fromEntries(players.map((p) => [p.id, p.card])),
      counterPressActive: null,
      phaseLabel: 'Kick-Off',
      caption: `${homeClub?.name ?? 'Home'} (${homeDNA.styleName}) vs ${awayClub?.name ?? 'Away'} (${awayDNA.styleName})`,
      diagnostics: { ...diagnostics },
    },
    director: null,
    lastDirector: null,
    lastGoalDirector: null,
    isReplaying: false,
  };
}

export function syncEngineLineups(
  engine: MatchEngine2D,
  homePlayers: Player[],
  awayPlayers: Player[],
  userClubId: string,
  tactics: TacticsConfig,
  familiarity: number,
) {
  const homeIsUser = engine.homeClub?.id === userClubId;
  const awayIsUser = engine.awayClub?.id === userClubId;
  engine.homeDNA = buildTeamDNA(homeIsUser, tactics, homePlayers, familiarity, engine.homeClub);
  engine.awayDNA = buildTeamDNA(awayIsUser, tactics, awayPlayers, familiarity, engine.awayClub);

  const freshHome = createSimPlayers({ team: 'home', isUser: homeIsUser, tactics, players: homePlayers, club: engine.homeClub });
  const freshAway = createSimPlayers({ team: 'away', isUser: awayIsUser, tactics, players: awayPlayers, club: engine.awayClub });
  const freshAll = [...freshHome, ...freshAway];

  const byId = new Map(engine.players.map((p) => [p.id, p]));
  const updated: SimPlayer[] = [];
  for (let i = 0; i < freshAll.length; i++) {
    const f = freshAll[i];
    const existing = byId.get(f.id);
    if (existing) {
      existing.anchorNormX = f.anchorNormX;
      existing.anchorNormY = f.anchorNormY;
      existing.baseX = f.baseX;
      existing.baseY = f.baseY;
      existing.role = f.role;
      existing.position = f.position;
      existing.ins = f.ins;
      updated.push(existing);
    } else {
      f.x = f.team === 'home' ? 46 : 59;
      f.y = PITCH_H - 1.5;
      f.stamina = 99;
      updated.push(f);
    }
  }
  engine.players = updated;
}

function pushCallout(
  engine: MatchEngine2D,
  x: number,
  y: number,
  text: string,
  tone: SimCallout['tone'],
  ttl = 1.45,
) {
  const isMajor = text.includes('GOAL') || text.includes('CARD') || text.includes('POST') || text.includes('BAR') || text.includes('SAVE') || text.includes('OFFSIDE');
  if (!isMajor) {
    if (engine.callouts.length >= 2) return;
    if (engine.callouts.some((c) => c.text === text || Math.hypot(c.x - x, c.y - y) < 16)) return;
  } else {
    engine.callouts = engine.callouts.filter((c) => c.text.includes('GOAL'));
  }
  engine.callouts.push({
    id: engine.nextCalloutId++,
    x: clamp(x, 12, PITCH_W - 12),
    y: clamp(y, 8, PITCH_H - 8),
    text,
    tone,
    ttl,
    maxTtl: ttl,
  });
  if (engine.callouts.length > 2) engine.callouts.shift();
}

function getDNA(engine: MatchEngine2D, team: 'home' | 'away'): TeamTacticalDNA {
  return team === 'home' ? engine.homeDNA : engine.awayDNA;
}

function kickBallToward(
  engine: MatchEngine2D,
  from: SimPlayer,
  tx: number,
  ty: number,
  speed: number,
  loftVz: number,
  toId: string | null,
  type: SimBall['flightPassType'],
  spin = 0,
  opts?: { isRestart?: boolean; targetZ?: number },
) {
  const b = engine.ball;
  if (b.ownerId === from.id) {
    b.x = clamp(from.x + Math.cos(from.angle) * 0.85, 0.8, PITCH_W - 0.8);
    b.y = clamp(from.y + Math.sin(from.angle) * 0.85, 0.8, PITCH_H - 0.8);
  }
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.max(0.5, Math.hypot(dx, dy));

  const isPass = type === 'short' || type === 'long' || type === 'cross' || type === 'through';
  const isRestart = Boolean(opts?.isRestart);

  // Snapshot FIFA Law 11 offside status at the EXACT moment the pass is released!
  clearAllOffsideFlags(engine, from.team);
  if (isPass && !isRestart && !engine.director) {
    const { offsideLineNormX } = computeOffsideLines(engine, from.team);
    for (const mate of engine.players) {
      if (mate.team !== from.team || mate.id === from.id || mate.isGK || mate.card === 'red') continue;
      const mateNormX = toNormX(mate.x, from.team);
      if (mateNormX > offsideLineNormX + 0.35) {
        mate.offsidePending = true;
        mate.offsideLineAtPass = offsideLineNormX;
        mate.behaviorState = 'RECOVER_ONSIDE';
      }
    }
  }

  // Diagnostic shot-zone audit
  if (type === 'shot') {
    const shotNormX = toNormX(from.x, from.team);
    b.shotOriginNormX = shotNormX;
    b.shotTargetY = ty;
    b.shotTargetZ = opts?.targetZ ?? 1.2;
    if (!engine.director) {
      if (shotNormX < BOX_NORM_X) engine.diagnostics.shotsOutsideBox++;
      if (shotNormX < HALFWAY_NORM_X) {
        engine.diagnostics.shotsBehindHalfway++;
        console.warn(`[MatchSim2D] Rare halfway/own-half shot attempt by ${from.shortName} from normX=${shotNormX.toFixed(1)}`);
      }
    }
  } else {
    b.shotOriginNormX = null;
    b.shotTargetY = null;
    b.shotTargetZ = null;
  }

  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.vz = loftVz;
  b.ownerId = null;
  b.lastTouchTeam = from.team;
  b.lastTouchId = from.id;
  b.inFlightToId = toId;
  b.flightPassType = type;
  b.isRestartDelivery = isRestart;
  b.spin = spin;
  from.kickCooldown = 0.48;
  from.angle = Math.atan2(dy, dx);
  engine.onKick?.(type === 'shot' ? 'shot' : type === 'long' || type === 'cross' || type === 'clear' ? 'long' : 'pass');
}

function startSetPiece(
  engine: MatchEngine2D,
  kind: SetPieceKind,
  team: 'home' | 'away',
  spotX: number,
  spotY: number,
  caption: string,
) {
  clearAllOffsideFlags(engine);
  const b = engine.ball;
  b.x = clamp(spotX, 2.0, PITCH_W - 2.0);
  b.y = clamp(spotY, 2.0, PITCH_H - 2.0);
  b.z = 0;
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  b.ownerId = null;
  b.inFlightToId = null;
  b.isRestartDelivery = true;
  b.shotOriginNormX = null;
  b.trail = [];
  engine.possessionTeam = team;
  engine.setPieceType = kind;
  engine.setPieceTeam = team;
  engine.setPieceSpot = { x: b.x, y: b.y };
  engine.diagnostics.setPieceType = kind;
  engine.counterPressTeam = null;
  engine.counterPressTimer = 0;

  if (kind === 'kickoff') {
    setMatchState(engine, 'KICKOFF', 'Kick-Off');
  } else {
    setMatchState(
      engine,
      'SET_PIECE',
      kind === 'offside-fk'
        ? 'Offside · Free Kick'
        : kind === 'goal-kick'
          ? 'Goal Kick'
          : kind === 'corner'
            ? 'Corner Kick'
            : 'Throw-In',
    );
  }
  engine.telemetry.caption = caption;
}

function triggerCounterPress(engine: MatchEngine2D, newDefTeam: 'home' | 'away') {
  const dna = getDNA(engine, newDefTeam);
  const swarmCount = Math.min(3, dna.sig?.maxPressers ?? (dna.sliders.pressing >= 82 ? 3 : 2));
  if (dna.sliders.pressing >= 72 && nextRand(engine) < 0.55) {
    engine.counterPressTeam = newDefTeam;
    engine.counterPressTimer = dna.sliders.pressing >= 84 ? 3.2 : 2.3;
    const pressers = engine.players
      .filter((p) => p.team === newDefTeam && !p.isGK && p.card !== 'red')
      .sort((a, b) => dist(a.x, a.y, engine.ball.x, engine.ball.y) - dist(b.x, b.y, engine.ball.x, engine.ball.y))
      .slice(0, swarmCount);
    for (const p of pressers) {
      p.pressTimer = engine.counterPressTimer;
      p.behaviorState = 'PRESS';
    }
    engine.onCrowdSwell?.(0.24);
  } else {
    engine.counterPressTeam = null;
    engine.counterPressTimer = 0;
  }
}

export function dispatchHighlight(
  engine: MatchEngine2D,
  event: MatchEvent,
  userClubId: string,
  replay = false,
) {
  const team: 'home' | 'away' = event.teamId === engine.homeClub?.id ? 'home' : 'away';
  const att = engine.players.filter((p) => p.team === team && !p.isGK);
  const pickRole = (positions: string[], ex: string[] = []) => {
    const match = att.filter((p) => !ex.includes(p.id) && positions.includes(p.position));
    return match[Math.floor(nextRand(engine) * match.length)] ?? att.find((p) => !ex.includes(p.id)) ?? att[0];
  };

  let actor = att.find((p) => p.id === event.playerId);
  if (!actor && event.playerName) {
    const sn = getLastName(event.playerName).toLowerCase();
    actor = att.find((p) => p.shortName.toLowerCase() === sn);
  }
  if (!actor) actor = pickRole(['ST', 'LW', 'RW', 'AM']);

  let assister = event.assistName
    ? att.find((p) => p.id !== actor!.id && p.shortName.toLowerCase() === getLastName(event.assistName).toLowerCase())
    : undefined;
  if (!assister) assister = pickRole(['AM', 'LW', 'RW', 'CM', 'LB', 'RB'], [actor.id]);

  const mid = pickRole(['DM', 'CM', 'CB'], [actor.id, assister.id]);

  const dna = getDNA(engine, team);
  let flavor: HighlightDirector['flavor'] = dna.sig?.flavorTag ?? 'tiki-taka';
  if (event.type === 'yellow' || event.type === 'red') {
    flavor = 'foul';
    actor.card = event.type;
  } else if (dna.sig) {
    if (nextRand(engine) < 0.78) flavor = dna.sig.flavorTag;
    else if (dna.sig.crossBias >= 0.5 && nextRand(engine) < 0.5) flavor = 'wing-cross';
    else if (dna.sig.longBallBias >= 0.5) flavor = 'direct';
  } else if (dna.sliders.pressing >= 80 && nextRand(engine) < 0.45) {
    flavor = 'gegenpress';
  } else if (dna.sliders.passingDirectness >= 78) {
    flavor = 'direct';
  } else if (dna.transition === 'Counter-Attack' && dna.sliders.passingDirectness >= 50) {
    flavor = 'counter';
  } else if (dna.sliders.width >= 72) {
    flavor = 'wing-cross';
  } else if (dna.sliders.passingDirectness <= 32) {
    flavor = 'tiki-taka';
  } else {
    flavor = nextRand(engine) < 0.5 ? 'counter' : 'wing-cross';
  }

  const isPenalty = event.type === 'goal' && /penalt/i.test(event.description);
  const isCounterDesc = /counter/i.test(event.description);
  if (isCounterDesc && event.type !== 'yellow' && event.type !== 'red') {
    flavor = 'counter';
  }

  clearAllOffsideFlags(engine);
  const starter = mid;
  const defTeam: 'home' | 'away' = team === 'home' ? 'away' : 'home';
  const defGK = engine.players.find((p) => p.team === defTeam && p.isGK);

  // Stage an immediate, crisp attacking picture so highlights unfold dynamically across the pitch
  const flankSide = nextRand(engine) < 0.5 ? -1 : 1;
  const flankY = flavor === 'wing-cross' ? (flankSide < 0 ? 6.5 : PITCH_H - 6.5) : GOAL_CENTER_Y + flankSide * (12 + nextRand(engine) * 14);
  const boxTargetY = GOAL_CENTER_Y + (nextRand(engine) < 0.5 ? -3.6 : 3.6);

  if (flavor !== 'foul') {
    const startBallNormX = isPenalty ? 89.5 : flavor === 'counter' ? 42 : flavor === 'direct' ? 36 : 54;
    const startBallY = isPenalty ? GOAL_CENTER_Y : clamp(GOAL_CENTER_Y - flankSide * 10, 14, PITCH_H - 14);
    engine.ball.x = fromNormX(startBallNormX, team);
    engine.ball.y = startBallY;
    engine.ball.z = 0;
    engine.ball.vx = 0;
    engine.ball.vy = 0;
    engine.ball.vz = 0;

    if (isPenalty) {
      actor.x = fromNormX(88.2, team);
      actor.y = GOAL_CENTER_Y;
      actor.vx = 0; actor.vy = 0;
      if (defGK) {
        defGK.x = fromNormX(1.2, defTeam);
        defGK.y = GOAL_CENTER_Y;
        defGK.vx = 0; defGK.vy = 0;
      }
      // Pull everyone outside the 18-yard box for the spot kick
      for (const p of engine.players) {
        if (p.id === actor.id || p.isGK || p.card === 'red') continue;
        p.x = fromNormX(p.team === team ? 76 + nextRand(engine) * 4 : 21 + nextRand(engine) * 4, p.team);
        p.y = clamp(GOAL_CENTER_Y + (p.anchorNormY - 50) * 0.48, 12, PITCH_H - 12);
        p.vx = 0; p.vy = 0;
      }
    } else {
      // Position midfield launcher, wide/channel assister, and bursting finisher cleanly
      starter.x = fromNormX(startBallNormX - 1.5, team);
      starter.y = startBallY;
      assister.x = fromNormX(flavor === 'counter' ? 56 : flavor === 'direct' ? 58 : 66, team);
      assister.y = clamp(flankY, 7, PITCH_H - 7);
      actor.x = fromNormX(flavor === 'counter' ? 62 : 74, team);
      actor.y = clamp(GOAL_CENTER_Y + (nextRand(engine) - 0.5) * 16, 18, PITCH_H - 18);

      // Push attacking shape up & wide, pull defending line back compactly so box action is readable!
      for (const p of engine.players) {
        if (p.isGK || p.card === 'red' || p.id === starter.id || p.id === assister.id || p.id === actor.id) continue;
        if (p.team === team) {
          const pushX = ['CB'].includes(p.position) ? 44 : ['LB', 'RB'].includes(p.position) ? 58 : ['DM', 'CM'].includes(p.position) ? 56 : 70;
          p.x = fromNormX(clamp(pushX + (p.anchorNormX - 45) * 0.25, 34, 80), team);
          p.y = fromNormY(clamp(p.anchorNormY, 6, 94), team);
        } else {
          const dropX = ['CB', 'LB', 'RB'].includes(p.position) ? 24 : ['DM', 'CM'].includes(p.position) ? 35 : 54;
          p.x = fromNormX(clamp(dropX + (flavor === 'counter' ? 8 : 0), 14, 62), defTeam);
          p.y = fromNormY(clamp(50 + (p.anchorNormY - 50) * 0.72, 18, 82), defTeam);
        }
        p.vx = 0; p.vy = 0;
      }
    }
  }

  engine.ball.ownerId = isPenalty ? actor.id : null;
  engine.ball.inFlightToId = isPenalty ? null : starter.id;
  engine.ball.trail = [];
  engine.possessionTeam = team;
  engine.isReplaying = replay;
  setMatchState(engine, flavor === 'foul' ? 'DEAD_BALL' : isCounterDesc ? 'TRANSITION_TO_ATTACK' : 'IN_PLAY_ATTACK');

  const shotTargetY =
    event.type === 'goal'
      ? GOAL_CENTER_Y + (nextRand(engine) < 0.5 ? -2.5 : 2.5)
      : event.type === 'woodwork'
        ? GOAL_CENTER_Y + (nextRand(engine) < 0.5 ? -GOAL_HALF_H : GOAL_HALF_H)
        : event.type === 'chance'
          ? GOAL_CENTER_Y + (nextRand(engine) < 0.5 ? -(GOAL_HALF_H + 1.8) : GOAL_HALF_H + 1.8)
          : GOAL_CENTER_Y + (nextRand(engine) - 0.5) * 4.2;
  const shotTargetZ = event.type === 'goal' ? 0.45 + nextRand(engine) * 1.45 : event.type === 'chance' ? 1.8 + nextRand(engine) * 1.2 : 1.1;

  const dir: HighlightDirector = {
    id: `hl-${event.minute}-${event.type}-${engine.diagnostics.tickCount}-${Math.floor(nextRand(engine) * 10000)}`,
    event,
    team,
    stage: flavor === 'foul' ? 'celebrate' : isPenalty ? 'final-ball' : 'build',
    stageTimer: 0,
    flavor,
    actorId: actor.id,
    assisterId: assister.id,
    midId: starter.id,
    passCount: 0,
    revealed: false,
    shotTargetY,
    shotTargetZ,
    buildKicked: isPenalty,
    flankY,
    boxTargetY,
  };
  engine.director = dir;
  if (!replay) {
    const clonedDir: HighlightDirector = {
      ...dir,
      revealed: false,
      stage: flavor === 'foul' ? 'celebrate' : isPenalty ? 'final-ball' : 'build',
      stageTimer: 0,
      passCount: 0,
      buildKicked: isPenalty,
    };
    engine.lastDirector = clonedDir;
    if (event.type === 'goal') {
      engine.lastGoalDirector = { ...clonedDir };
    }
  }

  if (flavor === 'foul') {
    pushCallout(engine, actor.x, actor.y - 3, event.type === 'red' ? 'RED CARD!' : 'YELLOW CARD', event.type === 'red' ? 'rose' : 'amber', 2.4);
    engine.telemetry.phaseLabel = event.type === 'red' ? 'Sending Off' : 'Foul · Booking';
    engine.telemetry.caption = event.description;
    if (!replay) {
      dir.revealed = true;
      engine.onRevealEvent?.(event);
    }
  } else {
    const labelMap: Record<HighlightDirector['flavor'], string> = {
      gegenpress: 'High-Press Recovery',
      'tiki-taka': 'Passing Triangle',
      counter: 'Fast Break Counter',
      'wing-cross': 'Wide Overlap · Cross',
      direct: 'Direct Long Ball',
      foul: 'Foul',
    };
    engine.telemetry.phaseLabel = isPenalty ? 'Penalty Kick!' : labelMap[flavor];
    engine.telemetry.caption = isPenalty
      ? `${actor.shortName} steps up to take the penalty!`
      : `${team === 'home' ? engine.homeClub?.shortName : engine.awayClub?.shortName} driving into the final third (${userClubId ? dna.styleName : ''})…`;
  }
}

/**
 * Deterministic fixed-timestep simulation step.
 * Always pass a clamped fixed dt (e.g. FIXED_SIM_DT = 1/60s); speed scaling happens in the caller's accumulator.
 */
export function stepMatchEngine2D(
  engine: MatchEngine2D,
  fixedDt: number,
  matchMinute: number,
) {
  const dt = clamp(fixedDt, 0.001, 0.035);
  engine.clockSec += dt;
  engine.stateTimer += dt;
  engine.diagnostics.tickCount++;

  // Decay net ripples & callouts
  engine.leftNetRipple = Math.max(0, engine.leftNetRipple - dt * 1.4);
  engine.rightNetRipple = Math.max(0, engine.rightNetRipple - dt * 1.4);
  for (let i = engine.callouts.length - 1; i >= 0; i--) {
    engine.callouts[i].ttl -= dt;
    if (engine.callouts[i].ttl <= 0) engine.callouts.splice(i, 1);
  }

  // Decay counter-press timer
  if (engine.counterPressTimer > 0) {
    engine.counterPressTimer = Math.max(0, engine.counterPressTimer - dt);
    if (engine.counterPressTimer === 0) engine.counterPressTeam = null;
  }
  engine.telemetry.counterPressActive = engine.counterPressTeam;

  // Player cooldowns
  for (const p of engine.players) {
    if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    if (p.kickCooldown > 0) p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    if (p.firstTouchTimer > 0) {
      p.firstTouchTimer = Math.max(0, p.firstTouchTimer - dt);
      if (p.firstTouchTimer === 0 && p.behaviorState === 'FIRST_TOUCH') p.behaviorState = 'NORMAL';
    }
    if (p.pressTimer > 0) {
      p.pressTimer = Math.max(0, p.pressTimer - dt);
      if (p.pressTimer === 0 && p.behaviorState === 'PRESS') p.behaviorState = 'NORMAL';
    }
  }
  if (engine.actionCooldown > 0) engine.actionCooldown = Math.max(0, engine.actionCooldown - dt);

  // Update cached offside lines for diagnostics & AI before decisions
  const homeOff = computeOffsideLines(engine, 'home');
  const awayOff = computeOffsideLines(engine, 'away');
  engine.diagnostics.homeOffsideLineNormX = homeOff.offsideLineNormX;
  engine.diagnostics.awayOffsideLineNormX = awayOff.offsideLineNormX;
  engine.diagnostics.homeSecondLastDefNormX = homeOff.secondLastDefNormX;
  engine.diagnostics.awaySecondLastDefNormX = awayOff.secondLastDefNormX;

  // State machine / AI dispatch
  if (engine.director) {
    stepHighlightDirector(engine, dt);
  } else {
    stepMatchStateMachine(engine, dt, matchMinute);
  }

  // Update player steering, anchor shifts, offside recovery, separation & physics
  updatePlayersPhysics(engine, dt, matchMinute);

  // Update ball 3D flight, drag, bounce, post/bar deflections, GK saves & restarts
  updateBallPhysics(engine, dt);

  // Minute-linked realistic stamina decay
  if (matchMinute > engine.lastMinuteSeen && matchMinute <= 90) {
    const minsElapsed = matchMinute - engine.lastMinuteSeen;
    engine.lastMinuteSeen = matchMinute;
    for (const p of engine.players) {
      if (p.card === 'red') continue;
      const dna = getDNA(engine, p.team);
      const pressMult = dna.sig?.staminaDrainMult ?? (dna.sliders.pressing >= 82 ? 1.32 : dna.sliders.pressing >= 68 ? 1.14 : dna.sliders.pressing <= 34 ? 0.85 : 1.0);
      const posMult = p.isGK ? 0.22 : ['CM', 'DM', 'LW', 'RW'].includes(p.position) ? 1.18 : ['LB', 'RB'].includes(p.position) ? 1.12 : p.position === 'CB' ? 0.84 : 1.02;
      const roleStaminaMult =
        ['Complete Wing-Back', 'Pressing Forward', 'Box-to-Box', 'Segundo Volante', 'Roaming Playmaker', 'Defensive Winger', 'Ball-Winning Midfielder'].includes(p.role)
          ? 1.16
          : ['Poacher', 'Enganche', 'Trequartista', 'Anchor', 'Cover Defender', 'No-Nonsense Centre-Back'].includes(p.role)
            ? 0.82
            : 1.0;
      const physResist = 1.24 - (p.physical / 100) * 0.48;
      const insMult = p.ins.pressing === 'press-more' ? 1.18 : p.ins.pressing === 'hold-shape' ? 0.88 : 1.0;
      const traitStaminaMult = getTraitStaminaMultiplier(p.traits);
      const drain = minsElapsed * 0.52 * pressMult * posMult * roleStaminaMult * physResist * insMult * traitStaminaMult;
      p.stamina = clamp(p.stamina - drain, 20, 100);
    }
  }

  // Runtime NaN / OOB guards + compactness & clumping telemetry
  runSafetyGuardsAndDiagnostics(engine);

  // Sync stamina & card telemetry
  let hs = 0, hc = 0, as = 0, ac = 0;
  for (const p of engine.players) {
    if (p.team === 'home') { hs += p.stamina; hc++; }
    else { as += p.stamina; ac++; }
    engine.telemetry.playerStamina[p.id] = Math.round(p.stamina);
    engine.telemetry.playerCards[p.id] = p.card;
  }
  engine.telemetry.homeAvgStamina = Math.round(hc ? hs / hc : 90);
  engine.telemetry.awayAvgStamina = Math.round(ac ? as / ac : 90);
  engine.telemetry.diagnostics = { ...engine.diagnostics };
}

function stepMatchStateMachine(engine: MatchEngine2D, dt: number, matchMinute: number) {
  switch (engine.matchState) {
    case 'DEAD_BALL': {
      if (engine.stateTimer >= 1.1) {
        startSetPiece(engine, 'kickoff', engine.possessionTeam, PITCH_W / 2, GOAL_CENTER_Y, 'Players reset for kick-off.');
      }
      return;
    }

    case 'KICKOFF': {
      if (engine.stateTimer >= 0.7) {
        const kicker = engine.players.find((p) => p.team === engine.setPieceTeam && !p.isGK && p.position === 'ST')
          ?? engine.players.find((p) => p.team === engine.setPieceTeam && !p.isGK);
        const target = engine.players.find((p) => p.team === engine.setPieceTeam && !p.isGK && p.id !== kicker?.id && ['CM', 'DM'].includes(p.position))
          ?? engine.players.find((p) => p.team === engine.setPieceTeam && !p.isGK && p.id !== kicker?.id);
        if (kicker && target) {
          engine.ball.ownerId = kicker.id;
          kickBallToward(engine, kicker, target.x, target.y, 18, 0.1, target.id, 'short', 0, { isRestart: true });
        }
        engine.setPieceType = 'none';
        engine.diagnostics.setPieceType = 'none';
        setMatchState(engine, 'IN_PLAY_ATTACK', 'Kick-Off · Build-Up');
      }
      return;
    }

    case 'SET_PIECE': {
      if (engine.stateTimer < 0.75) return;
      const team = engine.setPieceTeam;
      const taker = engine.setPieceType === 'goal-kick'
        ? engine.players.find((p) => p.team === team && p.isGK)
        : engine.players
            .filter((p) => p.team === team && !p.isGK && p.card !== 'red')
            .sort((a, c) => dist(a.x, a.y, engine.setPieceSpot.x, engine.setPieceSpot.y) - dist(c.x, c.y, engine.setPieceSpot.x, engine.setPieceSpot.y))[0];
      if (!taker) {
        engine.setPieceType = 'none';
        setMatchState(engine, 'IN_PLAY_ATTACK');
        return;
      }
      engine.ball.x = engine.setPieceSpot.x;
      engine.ball.y = engine.setPieceSpot.y;
      engine.ball.ownerId = taker.id;
      taker.x = engine.setPieceSpot.x;
      taker.y = engine.setPieceSpot.y;
      taker.vx = 0;
      taker.vy = 0;
      taker.kickCooldown = 0;

      const mates = engine.players.filter((p) => p.team === team && p.id !== taker.id && !p.isGK && p.card !== 'red');
      const bestMate = mates.sort((a, c) => {
        const ad = dist(taker.x, taker.y, a.x, a.y);
        const cd = dist(taker.x, taker.y, c.x, c.y);
        return Math.abs(ad - 20) - Math.abs(cd - 20);
      })[0];
      if (bestMate) {
        const isLong = dist(taker.x, taker.y, bestMate.x, bestMate.y) > 25 || engine.setPieceType === 'goal-kick';
        kickBallToward(
          engine,
          taker,
          bestMate.x,
          bestMate.y,
          isLong ? 26 : 19,
          isLong ? 3.8 : 0.2,
          bestMate.id,
          engine.setPieceType === 'corner' ? 'cross' : isLong ? 'long' : 'short',
          0,
          { isRestart: engine.setPieceType !== 'offside-fk' },
        );
      }
      engine.setPieceType = 'none';
      engine.diagnostics.setPieceType = 'none';
      engine.actionCooldown = 0.6;
      setMatchState(engine, 'IN_PLAY_ATTACK', 'Restart · Open Play');
      return;
    }

    case 'TRANSITION_TO_ATTACK':
    case 'TRANSITION_TO_DEFEND': {
      if (engine.stateTimer >= 2.0) {
        const ballNorm = toNormX(engine.ball.x, engine.possessionTeam);
        setMatchState(engine, ballNorm < 32 ? 'IN_PLAY_DEFEND' : 'IN_PLAY_ATTACK');
      }
      stepAutonomousAI(engine, dt, matchMinute);
      return;
    }

    case 'IN_PLAY_ATTACK':
    case 'IN_PLAY_DEFEND': {
      const ballNorm = toNormX(engine.ball.x, engine.possessionTeam);
      const desired = ballNorm < 30 ? 'IN_PLAY_DEFEND' : 'IN_PLAY_ATTACK';
      if (desired !== engine.matchState && engine.stateTimer > 0.6) {
        setMatchState(engine, desired);
      }
      stepAutonomousAI(engine, dt, matchMinute);
      return;
    }
  }
}

function stepHighlightDirector(engine: MatchEngine2D, dt: number) {
  const dir = engine.director!;
  dir.stageTimer += dt;
  const attDir = dir.team === 'home' ? 1 : -1;
  const goalX = dir.team === 'home' ? PITCH_W : 0;
  const actor = engine.players.find((p) => p.id === dir.actorId) ?? engine.players.find((p) => p.team === dir.team && !p.isGK)!;
  const assister = engine.players.find((p) => p.id === dir.assisterId) ?? actor;
  const mid = engine.players.find((p) => p.id === dir.midId) ?? assister;
  const oppGK = engine.players.find((p) => p.team !== dir.team && p.isGK)!;

  if (dir.flavor === 'foul') {
    if (dir.stageTimer > 2.2) {
      engine.director = null;
      engine.isReplaying = false;
      startSetPiece(engine, 'kickoff', dir.team === 'home' ? 'away' : 'home', PITCH_W / 2, GOAL_CENTER_Y, 'Play resumes after booking.');
      engine.matchState = 'IN_PLAY_ATTACK';
      engine.setPieceType = 'none';
      engine.onHighlightEnd?.();
    }
    return;
  }

  const isPenalty = dir.event.type === 'goal' && /penalt/i.test(dir.event.description);

  // Subtle supporting choreography for non-featured teammates & scrambling defenders during live highlights
  if (dir.stage !== 'celebrate' && !isPenalty) {
    const defTeam: 'home' | 'away' = dir.team === 'home' ? 'away' : 'home';
    const stageAttackDepth = dir.stage === 'build' ? 0 : dir.stage === 'approach' ? 10 : 18;
    for (const p of engine.players) {
      if (p.isGK || p.card === 'red' || p.id === actor.id || p.id === assister.id || p.id === mid.id) continue;
      if (p.team === dir.team) {
        if (['ST', 'LW', 'RW'].includes(p.position)) {
          p.targetX = fromNormX(clamp(74 + stageAttackDepth, 68, 93), dir.team);
          p.targetY = fromNormY(clamp(50 + (p.anchorNormY - 50) * (dir.stage === 'final-ball' || dir.stage === 'shot' ? 0.42 : 0.78), 12, 88), dir.team);
        } else if (['AM', 'CM'].includes(p.position)) {
          p.targetX = fromNormX(clamp(62 + stageAttackDepth * 0.85, 58, 82), dir.team);
          p.targetY = fromNormY(clamp(50 + (p.anchorNormY - 50) * 0.65, 22, 78), dir.team);
        } else if (['LB', 'RB'].includes(p.position)) {
          p.targetX = fromNormX(clamp(58 + stageAttackDepth * 0.65, 54, 74), dir.team);
          p.targetY = fromNormY(p.anchorNormY < 50 ? 9 : 91, dir.team);
        } else {
          p.targetX = fromNormX(clamp(44 + stageAttackDepth * 0.35, 40, 56), dir.team);
          p.targetY = fromNormY(p.anchorNormY < 50 ? 33 : 67, dir.team);
        }
      } else {
        if (['CB', 'LB', 'RB'].includes(p.position)) {
          p.targetX = fromNormX(clamp(22 - stageAttackDepth * 0.55, 8, 26), defTeam);
          p.targetY = fromNormY(clamp(50 + (p.anchorNormY - 50) * 0.58, 22, 78), defTeam);
        } else if (['DM', 'CM'].includes(p.position)) {
          p.targetX = fromNormX(clamp(32 - stageAttackDepth * 0.5, 16, 36), defTeam);
          p.targetY = fromNormY(clamp(50 + (p.anchorNormY - 50) * 0.56, 24, 76), defTeam);
        } else {
          p.targetX = fromNormX(clamp(48 - stageAttackDepth * 0.4, 30, 54), defTeam);
          p.targetY = fromNormY(clamp(50 + (p.anchorNormY - 50) * 0.65, 20, 80), defTeam);
        }
      }
    }
  }

  if (dir.stage === 'build') {
    mid.targetX = lerp(mid.x, fromNormX(58, dir.team), 0.45);
    mid.targetY = mid.baseY;
    assister.targetX = fromNormX(dir.flavor === 'wing-cross' ? 76 : 71, dir.team);
    assister.targetY = dir.flankY;
    actor.targetX = fromNormX(82, dir.team);
    actor.targetY = dir.boxTargetY;
    actor.behaviorState = 'RUN_IN_BEHIND';

    if (!dir.buildKicked) {
      dir.buildKicked = true;
      const dToMid = dist(engine.ball.x, engine.ball.y, mid.x, mid.y);
      const passSpeed = clamp(dToMid * 1.65, 22, 34);
      kickBallToward(engine, mid, mid.x, mid.y, passSpeed, dir.flavor === 'direct' ? 3.8 : 0.35, mid.id, dir.flavor === 'direct' ? 'long' : 'short');
      if (dir.flavor === 'gegenpress') pushCallout(engine, mid.x, mid.y - 3.5, 'HIGH PRESS WIN!', 'amber', 1.6);
      else if (dir.flavor === 'counter') pushCallout(engine, mid.x, mid.y - 3.5, 'COUNTER-ATTACK!', 'sky', 1.6);
      else if (dir.flavor === 'direct') pushCallout(engine, mid.x, mid.y - 3.5, 'ROUTE ONE LAUNCH', 'sky', 1.6);
    }

    const ballAtMid = dist(engine.ball.x, engine.ball.y, mid.x, mid.y) < 3.6;
    if ((ballAtMid && dir.stageTimer > 0.5) || dir.stageTimer > 1.25) {
      dir.stage = 'approach';
      dir.stageTimer = 0;
      const targetX = fromNormX(dir.flavor === 'wing-cross' ? 84 : 76, dir.team);
      assister.targetX = targetX;
      assister.targetY = dir.flankY;
      const speed = dir.flavor === 'direct' || dir.flavor === 'counter' ? 29 : 23;
      const loft = dir.flavor === 'direct' ? 4.8 : dir.flavor === 'wing-cross' ? 2.1 : 0.3;
      kickBallToward(engine, mid, targetX, dir.flankY, speed, loft, assister.id, dir.flavor === 'wing-cross' ? 'cross' : dir.flavor === 'direct' ? 'long' : 'short');
      engine.telemetry.caption =
        dir.flavor === 'tiki-taka'
          ? `${mid.shortName} slips a crisp short pass into ${assister.shortName} between the lines.`
          : dir.flavor === 'direct'
            ? `${mid.shortName} drives a towering long ball into ${assister.shortName}'s path!`
            : dir.flavor === 'wing-cross'
              ? `${mid.shortName} switches wide — ${assister.shortName} bombs down the touchline!`
              : `${mid.shortName} springs ${assister.shortName} forward at blistering pace!`;
    }
  } else if (dir.stage === 'approach') {
    assister.targetX = fromNormX(dir.flavor === 'wing-cross' ? 90 : 81, dir.team);
    assister.targetY = dir.flankY;
    actor.targetX = fromNormX(dir.flavor === 'wing-cross' ? 91 : 88, dir.team);
    actor.targetY = dir.boxTargetY;
    actor.behaviorState = 'RUN_IN_BEHIND';

    const ballAtAssister = dist(engine.ball.x, engine.ball.y, assister.x, assister.y) < 3.8;
    if ((ballAtAssister && dir.stageTimer > 0.65) || dir.stageTimer > 1.35) {
      dir.stage = 'final-ball';
      dir.stageTimer = 0;
      const crossX = fromNormX(90.5, dir.team);
      const crossY = GOAL_CENTER_Y + (dir.shotTargetY - GOAL_CENTER_Y) * 0.92;
      actor.targetX = crossX;
      actor.targetY = crossY;
      const speed = dir.flavor === 'wing-cross' ? 24 : 26.5;
      const loft = dir.flavor === 'wing-cross' ? 4.2 : 0.6;
      kickBallToward(
        engine,
        assister,
        crossX,
        crossY,
        speed,
        loft,
        actor.id,
        dir.flavor === 'wing-cross' ? 'cross' : 'through',
        dir.flavor === 'wing-cross' ? (assister.y < PITCH_H / 2 ? 2.2 : -2.2) : 0,
      );
      pushCallout(engine, assister.x, assister.y - 3, dir.flavor === 'wing-cross' ? 'WHIPPED CROSS' : 'THROUGH BALL', dir.flavor === 'wing-cross' ? 'sky' : 'emerald', 1.35);
      engine.telemetry.caption =
        dir.flavor === 'wing-cross'
          ? `${assister.shortName} whips an inviting cross toward ${actor.shortName}!`
          : `${assister.shortName} threads ${actor.shortName} clean through on goal!`;
    }
  } else if (dir.stage === 'final-ball') {
    const dBall = dist(actor.x, actor.y, engine.ball.x, engine.ball.y);
    const waitReady = isPenalty ? dir.stageTimer > 0.85 : (dBall < 2.9 && dir.stageTimer > 0.42) || dir.stageTimer > 1.05;
    if (waitReady) {
      dir.stage = 'shot';
      dir.stageTimer = 0;
      const targetX = dir.event.type === 'goal' ? goalX + attDir * 1.9 : dir.event.type === 'chance' ? goalX + attDir * 2.1 : dir.event.type === 'woodwork' ? goalX : goalX - attDir * 1.8;
      kickBallToward(engine, actor, targetX, dir.shotTargetY, 35, dir.event.type === 'goal' ? 1.75 : dir.event.type === 'chance' ? 2.4 : 1.45, null, 'shot', 0, { targetZ: dir.shotTargetZ });
      engine.telemetry.phaseLabel = isPenalty ? 'Penalty!' : dir.event.type === 'goal' ? 'Strike!' : 'Shot!';
      engine.telemetry.caption = isPenalty ? `${actor.shortName} fires from the spot!` : `${actor.shortName} pulls the trigger!`;
    }
  } else if (dir.stage === 'shot') {
    oppGK.targetX = fromNormX(2.0, oppGK.team);
    oppGK.targetY = clamp(dir.shotTargetY, GOAL_CENTER_Y - GOAL_HALF_H, GOAL_CENTER_Y + GOAL_HALF_H);
    oppGK.behaviorState = 'GK_SAVE';

    const crossedLine = (dir.team === 'home' && engine.ball.x >= PITCH_W - 0.3) || (dir.team === 'away' && engine.ball.x <= 0.3);
    const nearGK = dist(engine.ball.x, engine.ball.y, oppGK.x, oppGK.y) < 3.0 && dir.stageTimer > 0.2;

    if (dir.event.type === 'goal' && (crossedLine || dir.stageTimer > 0.8)) {
      if (dir.team === 'home') engine.rightNetRipple = 1.0;
      else engine.leftNetRipple = 1.0;
      engine.ball.vx *= 0.14;
      engine.ball.vy *= 0.14;
      pushCallout(engine, actor.x, actor.y - 3.5, `GOAL · ${actor.shortName}!`, 'emerald', 2.4);
      engine.telemetry.phaseLabel = `GOAL · ${dir.event.minute}'`;
      engine.telemetry.caption = dir.event.description;
      setMatchState(engine, 'DEAD_BALL');
      if (!dir.revealed && !engine.isReplaying) {
        dir.revealed = true;
        engine.onRevealEvent?.(dir.event);
      }
      dir.stage = 'celebrate';
      dir.stageTimer = 0;
    } else if (dir.event.type === 'save' && (nearGK || dir.stageTimer > 0.72)) {
      engine.ball.vx = -attDir * 14;
      engine.ball.vy = (dir.shotTargetY < GOAL_CENTER_Y ? -1 : 1) * 12;
      engine.ball.vz = 3.0;
      pushCallout(engine, oppGK.x, oppGK.y - 3.5, 'GREAT SAVE!', 'sky', 1.9);
      engine.telemetry.phaseLabel = 'Great Save!';
      engine.telemetry.caption = dir.event.description;
      if (!dir.revealed && !engine.isReplaying) {
        dir.revealed = true;
        engine.onRevealEvent?.(dir.event);
      }
      dir.stage = 'celebrate';
      dir.stageTimer = 0;
    } else if (dir.event.type === 'woodwork' && (crossedLine || dir.stageTimer > 0.72)) {
      engine.ball.vx = -attDir * 12;
      engine.ball.vy = (dir.shotTargetY < GOAL_CENTER_Y ? 1 : -1) * 10;
      engine.ball.vz = 4.0;
      pushCallout(engine, goalX - attDir * 3, dir.shotTargetY - 3, 'OFF THE POST!', 'amber', 1.9);
      engine.telemetry.phaseLabel = 'Woodwork!';
      engine.telemetry.caption = dir.event.description;
      if (!dir.revealed && !engine.isReplaying) {
        dir.revealed = true;
        engine.onRevealEvent?.(dir.event);
      }
      dir.stage = 'celebrate';
      dir.stageTimer = 0;
    } else if (dir.event.type === 'chance' && (crossedLine || dir.stageTimer > 0.78)) {
      engine.ball.vx *= 0.28;
      engine.ball.vy *= 0.28;
      pushCallout(engine, actor.x, actor.y - 3.5, 'JUST WIDE!', 'sky', 1.7);
      engine.telemetry.phaseLabel = 'Close Effort';
      engine.telemetry.caption = dir.event.description;
      if (!dir.revealed && !engine.isReplaying) {
        dir.revealed = true;
        engine.onRevealEvent?.(dir.event);
      }
      dir.stage = 'celebrate';
      dir.stageTimer = 0;
    }
  } else if (dir.stage === 'celebrate') {
    const holdDur = dir.event.type === 'goal' ? 2.1 : 1.2;
    if (dir.stageTimer > holdDur) {
      if (dir.event.type === 'goal') {
        const oppTeam: 'home' | 'away' = dir.team === 'home' ? 'away' : 'home';
        const opp = engine.players.find((p) => p.team === oppTeam && p.position === 'ST') ?? engine.players.find((p) => p.team === oppTeam && !p.isGK)!;
        for (const p of engine.players) {
          if (p.id === opp.id || p.isGK) continue;
          const kickX = fromNormX(Math.min(p.anchorNormX, 47.5), p.team);
          p.x = lerp(p.x, kickX, 0.76);
          p.y = lerp(p.y, p.baseY, 0.76);
          p.vx = 0;
          p.vy = 0;
        }
        opp.x = PITCH_W / 2 + (opp.team === 'home' ? -0.6 : 0.6);
        opp.y = GOAL_CENTER_Y;
        opp.vx = 0;
        opp.vy = 0;
        startSetPiece(engine, 'kickoff', oppTeam, PITCH_W / 2, GOAL_CENTER_Y, `${opp.shortName} prepares kick-off.`);
      } else {
        setMatchState(engine, 'IN_PLAY_ATTACK');
      }
      engine.director = null;
      engine.isReplaying = false;
      engine.onHighlightEnd?.();
    }
  }
}

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function isInSafeAttackingZone(p: SimPlayer, underHeavyPressure: boolean): boolean {
  return p.isGK || (toNormX(p.x, p.team) >= 70 && !underHeavyPressure);
}

function stepAutonomousAI(engine: MatchEngine2D, dt: number, matchMinute: number) {
  const b = engine.ball;
  const owner = b.ownerId ? engine.players.find((p) => p.id === b.ownerId) : undefined;

  if (!owner) {
    let bestReceiver: SimPlayer | null = null;
    let bestD = 2.4;
    for (const p of engine.players) {
      if (p.kickCooldown > 0 || p.card === 'red') continue;
      if (b.z > (p.isGK ? 3.2 : 2.25)) continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) {
        bestD = d;
        bestReceiver = p;
      }
    }

    if (bestReceiver) {
      const prevTeam = b.lastTouchTeam;
      const isTurnover = prevTeam !== bestReceiver.team;

      // Enforce FIFA Law 11 Offside on ball reception!
      if (!isTurnover && bestReceiver.offsidePending && !b.isRestartDelivery && b.flightPassType !== 'shot') {
        engine.diagnostics.offsideFlags++;
        if (bestReceiver.team === 'home') engine.diagnostics.homeOffsides++;
        else engine.diagnostics.awayOffsides++;
        const defTeam: 'home' | 'away' = bestReceiver.team === 'home' ? 'away' : 'home';
        pushCallout(engine, bestReceiver.x, bestReceiver.y - 3.5, 'OFFSIDE!', 'amber', 1.85);
        startSetPiece(
          engine,
          'offside-fk',
          defTeam,
          bestReceiver.x,
          bestReceiver.y,
          `Offside flag raised against ${bestReceiver.shortName}! Indirect free kick awarded.`,
        );
        return;
      }

      // Clean reception & realistic first-touch control delay scaled by skill, ball speed, height & pressure
      const opponents = engine.players.filter((p) => p.team !== bestReceiver!.team && !p.isGK);
      const nearestOppDist = opponents.reduce((mn, o) => Math.min(mn, dist(o.x, o.y, bestReceiver!.x, bestReceiver!.y)), 99);
      const ballSpd = Math.hypot(b.vx, b.vy);
      const controlSkill = bestReceiver.dribbling * 0.45 + bestReceiver.composure * 0.35 + bestReceiver.passing * 0.2;
      const pressurePen = nearestOppDist < 4.5 ? 0.14 : 0;
      const delay = clamp(0.14 + (82 - controlSkill) * 0.004 + (ballSpd / 110) + b.z * 0.06 + pressurePen, 0.12, 0.58);

      b.ownerId = bestReceiver.id;
      b.inFlightToId = null;
      b.isRestartDelivery = false;
      bestReceiver.firstTouchTimer = delay;
      bestReceiver.behaviorState = 'FIRST_TOUCH';
      bestReceiver.kickCooldown = 0.24;
      engine.possessionTeam = bestReceiver.team;
      engine.actionCooldown = Math.max(delay, getDNA(engine, bestReceiver.team).sliders.tempo >= 75 ? 0.46 : 0.72);

      // Defender deliberately playing the ball clears opposing offside flags!
      if (isTurnover) {
        clearAllOffsideFlags(engine, prevTeam);
        const isPressWin = engine.counterPressTeam === bestReceiver.team;
        if (b.flightPassType === 'shot' && bestReceiver.isGK) {
          engine.diagnostics.openPlaySaves++;
          pushCallout(engine, bestReceiver.x, bestReceiver.y - 3.5, 'SAVED!', 'sky', 1.45);
          engine.telemetry.caption = `${bestReceiver.shortName} gathers the shot cleanly!`;
        } else if (isPressWin) {
          if (bestReceiver.team === 'home') engine.telemetry.homePressWins++;
          else engine.telemetry.awayPressWins++;
          pushCallout(engine, bestReceiver.x, bestReceiver.y - 3.5, 'PRESS WIN', 'emerald', 1.3);
        } else {
          if (bestReceiver.team === 'home') engine.telemetry.homeInterceptions++;
          else engine.telemetry.awayInterceptions++;
        }
        setMatchState(engine, 'TRANSITION_TO_ATTACK');
        triggerCounterPress(engine, prevTeam);
      } else {
        bestReceiver.offsidePending = false;
      }
    }
    return;
  }

  // Wait out first-touch control delay before passing/shooting
  if (owner.firstTouchTimer > 0) return;

  const dna = getDNA(engine, owner.team);
  const s = dna.sliders;
  const attNormX = toNormX(owner.x, owner.team);
  const oppGoalX = fromNormX(100, owner.team);
  const distToOppGoal = Math.hypot(oppGoalX - owner.x, GOAL_CENTER_Y - owner.y);

  const opponents = engine.players.filter((p) => p.team !== owner.team && !p.isGK && p.card !== 'red');
  const oppGK = engine.players.find((p) => p.team !== owner.team && p.isGK);
  const nearestOpp = opponents
    .map((p) => ({ p, d: dist(p.x, p.y, owner.x, owner.y) }))
    .sort((a, c) => a.d - c.d)[0];
  const oppDist = nearestOpp ? nearestOpp.d : 99;
  const underHeavyPressure = oppDist < 4.2;

  // Realistic heavy-touch turnover under pressure (never inside own 18m box!)
  if (!owner.isGK && attNormX > 18 && underHeavyPressure && owner.kickCooldown <= 0) {
    const skillErrorBase = clamp((76 - (owner.composure * 0.55 + owner.passing * 0.45)) / 100, 0.01, 0.14);
    const heavyTouchProb = skillErrorBase * (dna.sig?.buildupErrorMult ?? 1.0) * dt * 0.34;
    if (nextRand(engine) < heavyTouchProb) {
      if (owner.team === 'home') engine.telemetry.homeErrors++;
      else engine.telemetry.awayErrors++;
      const errAngle = owner.angle + (nextRand(engine) - 0.5) * 0.9;
      kickBallToward(
        engine,
        owner,
        owner.x + Math.cos(errAngle) * 11,
        owner.y + Math.sin(errAngle) * 11,
        15,
        0.45,
        null,
        'error',
      );
      pushCallout(engine, owner.x, owner.y - 3.5, 'HEAVY TOUCH', 'rose', 1.3);
      engine.telemetry.caption = `${owner.shortName} loses control under pressure.`;
      return;
    }
  }

  // Realistic defender tackle attempt
  if (nearestOpp && nearestOpp.d < 2.55 && nearestOpp.p.tackleCooldown <= 0 && !owner.isGK && owner.kickCooldown <= 0) {
    const defPower = nearestOpp.p.defending * 0.6 + nearestOpp.p.physical * 0.4 + (dna.sliders.pressing >= 76 ? 3 : 0);
    const attHold = owner.dribbling * 0.6 + owner.composure * 0.4;
    const winProb = clamp(0.18 + (defPower - attHold) * 0.01, 0.08, 0.36) * dt * 2.1;
    if (nextRand(engine) < winProb) {
      nearestOpp.p.tackleCooldown = 2.6;
      owner.kickCooldown = 1.3;
      const oldTeam = owner.team;
      clearAllOffsideFlags(engine);
      b.ownerId = nearestOpp.p.id;
      b.isRestartDelivery = false;
      nearestOpp.p.firstTouchTimer = 0.22;
      engine.possessionTeam = nearestOpp.p.team;
      engine.actionCooldown = 0.55;
      if (nearestOpp.p.team === 'home') engine.telemetry.homeInterceptions++;
      else engine.telemetry.awayInterceptions++;
      pushCallout(engine, nearestOpp.p.x, nearestOpp.p.y - 3.5, 'TACKLE', 'amber', 1.25);
      setMatchState(engine, 'TRANSITION_TO_ATTACK');
      triggerCounterPress(engine, oldTeam);
      return;
    }
  }

  if (engine.actionCooldown > 0 || owner.kickCooldown > 0) return;

  const teammates = engine.players.filter((p) => p.team === owner.team && p.id !== owner.id && p.card !== 'red');
  const inOwnThird = attNormX < 32;
  const inFinalThird = attNormX >= 68;
  const onFlank = owner.y < 15 || owner.y > PITCH_H - 15;
  const { offsideLineNormX } = computeOffsideLines(engine, owner.team);

  // -------------------------------------------------------------------------
  // 0) STRICT SHOT GATING (normX >= 68, maxShotDist, pressure & angle checks!)
  // -------------------------------------------------------------------------
  if (!owner.isGK) {
    const maxShotDistM = clamp(19 + owner.shooting * 0.07 + owner.composure * 0.04, 21, 30);
    const shotAngleHalf = Math.abs(Math.atan2(owner.y - GOAL_CENTER_Y, Math.max(1, Math.abs(oppGoalX - owner.x))));
    const blockPressure = opponents.filter((o) => {
      const dToLine = pointToSegmentDist(o.x, o.y, owner.x, owner.y, oppGoalX, GOAL_CENTER_Y);
      const ahead = (toNormX(o.x, owner.team) - attNormX) > 0;
      return ahead && dToLine < 3.0;
    }).length;

    const legalNormalShotZone = attNormX >= MIN_NORMAL_SHOT_NORM_X && distToOppGoal <= maxShotDistM && shotAngleHalf < 1.15;
    const ultraRareGkLob =
      attNormX >= 42 &&
      attNormX < HALFWAY_NORM_X &&
      oppGK &&
      toNormX(oppGK.x, owner.team) < 82 &&
      nextRand(engine) < 0.00015;

    if (legalNormalShotZone) {
      if (blockPressure >= 2 && distToOppGoal > 13.5) {
        engine.diagnostics.blockedShotAttempts++;
      } else {
        const angleFactor = clamp(1 - shotAngleHalf / 1.25, 0.25, 1.0);
        const shootProb = (distToOppGoal < 14 ? 0.82 : distToOppGoal < 20 ? 0.46 : 0.20) * angleFactor * (blockPressure > 0 ? 0.6 : 1.0);
        if (nextRand(engine) < shootProb) {
          const scatter = clamp((distToOppGoal - 10) * 0.14 + blockPressure * 0.8 + (85 - owner.shooting) * 0.045, 0.4, 3.8);
          const targetY = GOAL_CENTER_Y + (nextRand(engine) - 0.5) * (GOAL_HALF_H * 1.9 + scatter);
          const targetZ = clamp(0.45 + nextRand(engine) * (distToOppGoal > 19 ? 2.1 : 1.65), 0.2, 2.75);
          kickBallToward(engine, owner, oppGoalX, targetY, clamp(28 + owner.shooting * 0.08, 28, 36), clamp(1.1 + targetZ * 0.45, 1.0, 2.6), null, 'shot', 0, { targetZ });
          engine.actionCooldown = 0.95;
          engine.telemetry.phaseLabel = 'Open-Play Shot';
          engine.telemetry.caption = `${owner.shortName} strikes from ${Math.round(distToOppGoal)}m!`;
          return;
        }
      }
    } else if (ultraRareGkLob) {
      kickBallToward(engine, owner, oppGoalX, GOAL_CENTER_Y, 27, 7.2, null, 'shot', 0, { targetZ: 2.1 });
      engine.actionCooldown = 1.0;
      engine.telemetry.phaseLabel = 'Speculative Lob!';
      engine.telemetry.caption = `${owner.shortName} spots the keeper off the line and tries an ambitious lob!`;
      return;
    }
  }

  // 1) GK / DEF outlet clearance under pressure
  if (owner.isGK || (inOwnThird && underHeavyPressure)) {
    const upfieldTargets = teammates
      .filter((p) => !p.isGK && toNormX(p.x, owner.team) - attNormX > 15 && toNormX(p.x, owner.team) <= offsideLineNormX - 0.5)
      .sort((a, c) => {
        const aOpp = opponents.reduce((m, o) => Math.min(m, dist(o.x, o.y, a.x, a.y)), 99);
        const cOpp = opponents.reduce((m, o) => Math.min(m, dist(o.x, o.y, c.x, c.y)), 99);
        return cOpp - aOpp;
      });
    const bestOut = upfieldTargets[0];
    if (bestOut && (owner.isGK ? nextRand(engine) < 0.72 || underHeavyPressure : underHeavyPressure)) {
      const tx = clamp(fromNormX(Math.min(offsideLineNormX - 2, toNormX(bestOut.x, owner.team) + 4), owner.team), 16, PITCH_W - 16);
      const ty = clamp(bestOut.y + (nextRand(engine) - 0.5) * 5, 6, PITCH_H - 6);
      kickBallToward(engine, owner, tx, ty, 27, 4.6, bestOut.id, 'long');
      if (owner.team === 'home') engine.telemetry.homeLongBalls++;
      else engine.telemetry.awayLongBalls++;
      engine.telemetry.phaseLabel = `${dna.styleName} · Outlet Ball`;
      engine.telemetry.caption = `${owner.shortName} drives play forward toward ${bestOut.shortName}.`;
      engine.actionCooldown = 0.8;
      return;
    }
  }

  // 2) Wing cross from wide final-third
  const isCrossRole = ['Winger', 'Wing-Back', 'Complete Wing-Back', 'Defensive Winger'].includes(owner.role);
  const sigCrossBias = dna.sig?.crossBias ?? s.width / 100;
  if (inFinalThird && onFlank && (isCrossRole || nextRand(engine) < sigCrossBias * 0.72)) {
    const boxTarget =
      teammates.find((p) => (p.position === 'ST' || p.role === 'Inside Forward' || p.role === 'Shadow Striker') && toNormX(p.x, owner.team) <= offsideLineNormX + 0.2) ??
      teammates.find((p) => toNormX(p.x, owner.team) >= 75 && toNormX(p.x, owner.team) <= offsideLineNormX + 0.2);
    if (boxTarget) {
      const cx = fromNormX(clamp(91 - nextRand(engine) * 6, 82, 95), owner.team);
      const cy = GOAL_CENTER_Y + (nextRand(engine) - 0.5) * 11;
      kickBallToward(engine, owner, cx, cy, 22, 3.8, boxTarget.id, 'cross', owner.y < PITCH_H / 2 ? 1.8 : -1.8);
      if (owner.team === 'home') engine.telemetry.homeCrosses++;
      else engine.telemetry.awayCrosses++;
      engine.telemetry.phaseLabel = 'Wide Cross';
      engine.telemetry.caption = `${owner.shortName} whips a cross toward ${boxTarget.shortName}.`;
      engine.actionCooldown = 0.78;
      return;
    }
  }

  // 3) Smart offside-aware & lane-validated pass selection
  const candidates = teammates
    .filter((p) => !(owner.isGK && p.isGK) && !(p.isGK && attNormX > 36))
    .map((p) => {
      const d = dist(owner.x, owner.y, p.x, p.y);
      const recNormX = toNormX(p.x, owner.team);
      const forwardGain = recNormX - attNormX;
      const isWideTarget = p.y < 18 || p.y > PITCH_H - 18;
      const oppToRec = opponents.reduce((mn, o) => Math.min(mn, dist(o.x, o.y, p.x, p.y)), 99);
      const minLaneDist = opponents.reduce((mn, o) => Math.min(mn, pointToSegmentDist(o.x, o.y, owner.x, owner.y, p.x, p.y)), 99);
      const blockedPenalty = minLaneDist < 2.8 ? -38 : minLaneDist < 4.6 ? -14 : 0;

      // Strong penalty for passing to an offside teammate!
      const offsideMargin = recNormX - offsideLineNormX;
      const offsidePenalty = offsideMargin > 0.35 ? -130 : offsideMargin > -1.0 ? -10 : 0;

      let score = oppToRec * 1.9 + blockedPenalty + offsidePenalty;
      const shortBias = dna.sig?.shortPassBias ?? 0.5;
      const longBias = dna.sig?.longBallBias ?? 0.5;
      if (d < 5.5) score -= 24;
      if (shortBias >= 0.7) {
        score += d >= 8 && d <= 24 ? 16 : -Math.abs(d - 16) * 0.45;
        score += forwardGain > 2 ? 12 : forwardGain > -4 ? 6 : -4;
      } else if (longBias >= 0.55) {
        score += forwardGain * (1.2 + longBias * 0.45);
        if (d > 20) score += 14;
      } else {
        score += d >= 10 && d <= 34 ? 12 : 0;
        score += forwardGain * 1.1;
      }

      if (inOwnThird && forwardGain > 10) score += 20;
      if (isWideTarget && forwardGain >= 0) score += (dna.sig?.crossBias ?? 0.35) >= 0.45 ? 15 : 8;
      if (p.ins.forwardRuns === 'get-forward' && forwardGain > 4 && offsideMargin < -0.5) score += 9;
      if (owner.isGK && forwardGain < 10) score -= 24;

      return { p, d, score, offsideMargin, minLaneDist };
    })
    .sort((a, c) => c.score - a.score);

  const chosen = candidates[nextRand(engine) < 0.76 ? 0 : Math.min(1, candidates.length - 1)];
  if (!chosen || chosen.score < -95) {
    // No legal onside option — dribble into space briefly instead of forcing an offside ball
    engine.actionCooldown = 0.55;
    return;
  }

  // Dribble into open space when safe
  const dribbleBias = dna.sig?.dribbleBias ?? 0.25;
  if (!owner.isGK && oppDist > 6.0 && nextRand(engine) < dribbleBias && matchMinute < 90 && !inOwnThird) {
    engine.actionCooldown = 0.68;
    return;
  }

  const isLong = chosen.d > 24;
  const speedMult = dna.sig?.passSpeedMult ?? 1.0;
  const passSpeed = (isLong ? 27 : s.tempo >= 75 ? 22.5 : 19.5) * speedMult;
  const loft = isLong ? 3.8 : 0.15;

  const errRisk = clamp((75 - (owner.passing * 0.6 + owner.vision * 0.25 + owner.composure * 0.15)) * 0.005, 0.01, 0.11)
    + (underHeavyPressure && attNormX > 18 ? 0.055 : 0)
    + (isLong ? 0.035 : 0);

  if (!owner.isGK && nextRand(engine) < errRisk && !isInSafeAttackingZone(owner, underHeavyPressure)) {
    if (owner.team === 'home') engine.telemetry.homeErrors++;
    else engine.telemetry.awayErrors++;
    const missAngle = Math.atan2(chosen.p.y - owner.y, chosen.p.x - owner.x) + (nextRand(engine) < 0.5 ? 0.32 : -0.32);
    const tx = clamp(owner.x + Math.cos(missAngle) * Math.min(20, chosen.d), 8, PITCH_W - 8);
    const ty = clamp(owner.y + Math.sin(missAngle) * Math.min(20, chosen.d), 6, PITCH_H - 6);
    kickBallToward(engine, owner, tx, ty, passSpeed * 0.9, loft, null, 'error');
    engine.telemetry.phaseLabel = 'Misplaced Pass';
    engine.telemetry.caption = `${owner.shortName} overhits the pass toward ${chosen.p.shortName}.`;
    engine.actionCooldown = 0.7;
    return;
  }

  const leadT = Math.min(0.38, chosen.d / passSpeed);
  const tx = clamp(chosen.p.x + chosen.p.vx * leadT, 6, PITCH_W - 6);
  const ty = clamp(chosen.p.y + chosen.p.vy * leadT, 5, PITCH_H - 5);
  kickBallToward(engine, owner, tx, ty, passSpeed, loft, chosen.p.id, isLong ? 'long' : 'short');

  if (isLong) {
    if (owner.team === 'home') engine.telemetry.homeLongBalls++;
    else engine.telemetry.awayLongBalls++;
  } else {
    if (owner.team === 'home') engine.telemetry.homeShortPasses++;
    else engine.telemetry.awayShortPasses++;
  }

  engine.telemetry.phaseLabel = `${dna.styleName} · ${isLong ? 'Switch / Long' : 'Build-Up'}`;
  engine.telemetry.caption = `${owner.shortName} → ${chosen.p.shortName}`;
}

function updatePlayersPhysics(engine: MatchEngine2D, dt: number, matchMinute: number) {
  const b = engine.ball;
  const possTeam = engine.possessionTeam;
  const defTeam: 'home' | 'away' = possTeam === 'home' ? 'away' : 'home';
  const defDNA = getDNA(engine, defTeam);
  const attDNA = getDNA(engine, possTeam);
  const isTransition = engine.matchState === 'TRANSITION_TO_ATTACK' || engine.matchState === 'TRANSITION_TO_DEFEND';

  // Honour tactical signature maxPressers (clamped 1..3 so pitch stays structured and never clumps)
  const sigMax = Math.max(1, Math.min(3, defDNA.sig?.maxPressers ?? (defDNA.sliders.pressing >= 76 ? 3 : defDNA.sliders.pressing >= 45 ? 2 : 1)));
  const maxPressers = engine.counterPressTeam === defTeam ? Math.max(2, sigMax) : Math.min(2, sigMax);
  const defSorted = engine.players
    .filter((p) => p.team === defTeam && !p.isGK && p.card !== 'red')
    .map((p) => {
      const rolePressMod = ['Ball-Winning Midfielder', 'Pressing Forward', 'Defensive Winger', 'Stopper'].includes(p.role)
        ? -5
        : ['Trequartista', 'Poacher', 'Enganche', 'Regista'].includes(p.role)
          ? 6
          : 0;
      return {
        id: p.id,
        d: dist(p.x, p.y, b.x, b.y) + rolePressMod + (p.ins.pressing === 'press-more' ? -4 : p.ins.pressing === 'hold-shape' ? 5 : 0),
      };
    })
    .sort((a, c) => a.d - c.d);
  const presserSet = new Set(defSorted.slice(0, maxPressers).map((x) => x.id));

  // Support triangle players spaced cleanly around the ball carrier
  const attSupportIds = new Set(
    engine.players
      .filter((p) => p.team === possTeam && !p.isGK && p.id !== b.ownerId && !p.offsidePending && p.card !== 'red')
      .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y))
      .slice(0, attDNA.sliders.passingDirectness <= 34 ? 2 : 1)
      .map((p) => p.id),
  );

  // Guarantee loose / stalled balls are ALWAYS retrieved by nearest outfield player on each team (zero deadlock!)
  const ballSpeed = Math.hypot(b.vx, b.vy);
  const looseBallChasers = new Set<string>();
  if (!b.ownerId && !engine.director && engine.matchState !== 'KICKOFF' && engine.matchState !== 'SET_PIECE' && engine.matchState !== 'DEAD_BALL') {
    const isStalled = ballSpeed < 10.5 || !b.inFlightToId;
    if (isStalled) {
      for (const team of ['home', 'away'] as const) {
        const chaser = engine.players
          .filter((p) => p.team === team && !p.isGK && p.card !== 'red' && !p.offsidePending)
          .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y))[0];
        if (chaser) looseBallChasers.add(chaser.id);
      }
    }
  }

  let recoveringCount = 0;

  for (const p of engine.players) {
    const dna = getDNA(engine, p.team);
    const s = dna.sliders;
    const isAtt = p.team === possTeam;
    const dir = p.team === 'home' ? 1 : -1;
    const ballNormX = toNormX(b.x, p.team);
    const ballNormY = toNormY(b.y, p.team);
    const myOffsideLineNormX = p.team === 'home' ? engine.diagnostics.homeOffsideLineNormX : engine.diagnostics.awayOffsideLineNormX;
    const myNormX = toNormX(p.x, p.team);

    // 1. Dynamic phase-aware formation anchor (breaks midfield bunching!)
    const widthScale = dna.sig?.attackWidthScale ?? (0.95 + (s.width / 100) * 0.32);
    const defCompactY = !isAtt ? (dna.sig?.defCompactScale ?? 0.74) : 1.0;
    const lineShiftNorm = ((s.defensiveLine - 50) / 50) * 8.5;
    const mentShiftNorm = isAtt ? ((s.mentality - 45) / 55) * 9.0 : ((s.mentality - 50) / 50) * 3.5;
    const ballShiftNormX = clamp((ballNormX - 50) * (isAtt ? 0.42 : 0.48), -22, 22);
    const ballShiftNormY = clamp((ballNormY - 50) * (isAtt ? 0.28 : 0.38), -18, 18);

    const isBuildUp = isAtt && ballNormX < 60 && !isTransition;
    const isFinalThirdAtt = isAtt && ballNormX >= 60;
    const isDeepDefend = !isAtt && ballNormX <= 42;
    const isLeftSide = p.anchorNormY < 50;

    let anchorNormX = p.anchorNormX + lineShiftNorm * (['CB', 'LB', 'RB'].includes(p.position) ? 0.95 : 0.5) + mentShiftNorm + ballShiftNormX;
    let anchorNormY = 50 + (p.anchorNormY - 50) * widthScale * defCompactY + ballShiftNormY;

    if (!p.isGK) {
      if (isFinalThirdAtt) {
        // Attacking / Final Third: stretch vertically into the box, midfielders edge of box, CBs to halfway
        if (p.position === 'ST') {
          anchorNormX = Math.max(anchorNormX, 85 + (isLeftSide ? -2 : 2));
          anchorNormY = lerp(anchorNormY, isLeftSide ? 40 : 60, 0.55);
        } else if (['LW', 'RW'].includes(p.position)) {
          const isBallSide = (ballNormY < 50 && isLeftSide) || (ballNormY >= 50 && !isLeftSide);
          if (isBallSide) {
            anchorNormX = Math.max(anchorNormX, 80);
            anchorNormY = isLeftSide ? 11 : 89;
          } else {
            // Far-side winger makes diagonal dart into the penalty box!
            anchorNormX = Math.max(anchorNormX, 86);
            anchorNormY = lerp(anchorNormY, isLeftSide ? 32 : 68, 0.72);
          }
        } else if (['AM', 'CM'].includes(p.position)) {
          anchorNormX = clamp(Math.max(anchorNormX, 71), 66, 82);
          anchorNormY = clamp(50 + (p.anchorNormY - 50) * 0.72 + ballShiftNormY * 0.35, 22, 78);
        } else if (p.position === 'DM') {
          anchorNormX = clamp(anchorNormX, 58, 69);
        } else if (['LB', 'RB'].includes(p.position)) {
          anchorNormX = clamp(Math.max(anchorNormX, 62), 56, 74);
          anchorNormY = isLeftSide ? 8.5 : 91.5;
        } else if (p.position === 'CB') {
          anchorNormX = clamp(Math.max(anchorNormX, 46), 42, 56);
          anchorNormY = isLeftSide ? 32 : 68;
        }
      } else if (isBuildUp) {
        // Possession / Build-Up: CBs split wide, FBs & wingers hug touchlines, ST pins opponent back line!
        if (p.position === 'CB') {
          anchorNormX = clamp(anchorNormX, 20, 38);
          anchorNormY = isLeftSide ? 29 : 71;
        } else if (['LB', 'RB'].includes(p.position)) {
          anchorNormX = clamp(anchorNormX + 14, 44, 62);
          anchorNormY = isLeftSide ? 7.5 : 92.5;
        } else if (['LW', 'RW'].includes(p.position)) {
          anchorNormX = clamp(anchorNormX + 16, 62, 77);
          anchorNormY = isLeftSide ? 7 : 93;
        } else if (p.position === 'ST') {
          anchorNormX = Math.max(anchorNormX, 71);
          anchorNormY = lerp(anchorNormY, isLeftSide ? 40 : 60, 0.35);
        } else if (['CM', 'AM'].includes(p.position)) {
          anchorNormX = clamp(anchorNormX + 6, 44, 64);
        }
      } else if (isDeepDefend) {
        // Defending deep block: compress tightly inside/around own box!
        if (p.position === 'CB') {
          anchorNormX = clamp(Math.min(anchorNormX, 17), 9, 20);
          anchorNormY = clamp(50 + (p.anchorNormY - 50) * 0.45 + ballShiftNormY * 0.42, 26, 74);
        } else if (['LB', 'RB'].includes(p.position)) {
          anchorNormX = clamp(Math.min(anchorNormX, 20), 10, 23);
          anchorNormY = clamp(isLeftSide ? 21 : 79, 15, 85);
        } else if (['DM', 'CM', 'AM'].includes(p.position)) {
          anchorNormX = clamp(Math.min(anchorNormX, 30), 17, 34);
          anchorNormY = clamp(50 + (p.anchorNormY - 50) * 0.52 + ballShiftNormY * 0.45, 22, 78);
        } else if (['LW', 'RW'].includes(p.position)) {
          anchorNormX = clamp(Math.min(anchorNormX, 33), 20, 38);
          anchorNormY = clamp(isLeftSide ? 18 : 82, 12, 88);
        } else if (p.position === 'ST') {
          anchorNormX = clamp(Math.min(anchorNormX, 50), 36, 54);
        }
      } else if (!isAtt) {
        // Mid-block defensive compactness
        if (['CB', 'LB', 'RB'].includes(p.position)) {
          anchorNormX = clamp(anchorNormX, 20, 44);
        } else if (['ST'].includes(p.position)) {
          anchorNormX = clamp(anchorNormX, 46, 66);
        }
      }
    }

    p.anchorX = fromNormX(clamp(anchorNormX, 6, 94), p.team);
    p.anchorY = fromNormY(clamp(anchorNormY, 5, 95), p.team);

    if (p.isGK) {
      // Bisector positioning off the goal line between ball and goal center!
      if (!engine.director || engine.director.stage !== 'shot') {
        const incomingShot = b.flightPassType === 'shot' && b.lastTouchTeam !== p.team;
        if (incomingShot && b.shotTargetY !== null) {
          p.behaviorState = 'GK_SAVE';
          const gkGoalX = fromNormX(2.0, p.team);
          p.targetX = gkGoalX;
          p.targetY = clamp(b.shotTargetY, GOAL_CENTER_Y - GOAL_HALF_H, GOAL_CENTER_Y + GOAL_HALF_H);
        } else {
          p.behaviorState = 'NORMAL';
          const ownGoalX = fromNormX(0, p.team);
          const distBallGoal = dist(b.x, b.y, ownGoalX, GOAL_CENTER_Y);
          const rolePush = p.role === 'Libero Keeper' ? 4.5 : p.role === 'Sweeper Keeper' ? 2.8 : 0.8;
          const depth = isAtt ? clamp(3.0 + rolePush, 2.2, 9.5) : clamp(2.0 + (1 - Math.min(1, distBallGoal / 55)) * 3.8, 1.8, 6.2);
          p.targetX = fromNormX((depth / PITCH_W) * 100, p.team);
          p.targetY = clamp(GOAL_CENTER_Y + (b.y - GOAL_CENTER_Y) * clamp(14 / Math.max(18, distBallGoal), 0.14, 0.34), GOAL_CENTER_Y - 4.8, GOAL_CENTER_Y + 4.8);
        }
      }
    } else if (engine.matchState === 'KICKOFF') {
      const kickNormX = b.ownerId === p.id ? 49.4 : Math.min(p.anchorNormX, 47.5);
      p.targetX = fromNormX(kickNormX, p.team);
      p.targetY = b.ownerId === p.id ? GOAL_CENTER_Y : p.baseY;
    } else if (engine.matchState === 'SET_PIECE' && engine.setPieceType === 'offside-fk') {
      // Keep non-takers organized ~9.5m back from free-kick spot
      const dSpot = dist(p.x, p.y, engine.setPieceSpot.x, engine.setPieceSpot.y);
      if (p.team !== engine.setPieceTeam && dSpot < 9.5) {
        const ang = Math.atan2(p.y - engine.setPieceSpot.y, p.x - engine.setPieceSpot.x);
        p.targetX = clamp(engine.setPieceSpot.x + Math.cos(ang) * 10, 6, PITCH_W - 6);
        p.targetY = clamp(engine.setPieceSpot.y + Math.sin(ang) * 10, 5, PITCH_H - 5);
      } else {
        p.targetX = p.anchorX;
        p.targetY = p.anchorY;
      }
    } else if (engine.director && (p.id === engine.director.actorId || p.id === engine.director.assisterId || p.id === engine.director.midId)) {
      // Controlled by Highlight Director
    } else if (b.ownerId === p.id) {
      const nearest = engine.players
        .filter((o) => o.team !== p.team && !o.isGK && o.card !== 'red')
        .sort((a, c) => dist(a.x, a.y, p.x, p.y) - dist(c.x, c.y, p.x, p.y))[0];
      let avoidY = 0;
      if (nearest && dist(nearest.x, nearest.y, p.x, p.y) < 9) {
        avoidY = p.y >= nearest.y ? 6 : -6;
      }
      p.targetX = clamp(p.x + dir * (isAtt ? 11.5 : 4.0), 8, PITCH_W - 8);
      p.targetY = clamp(p.y + avoidY, 5, PITCH_H - 5);
    } else if (looseBallChasers.has(p.id)) {
      p.behaviorState = 'PRESS';
      p.targetX = clamp(b.x + b.vx * 0.16, 4, PITCH_W - 4);
      p.targetY = clamp(b.y + b.vy * 0.16, 4, PITCH_H - 4);
    } else if (b.inFlightToId === p.id && !p.offsidePending) {
      p.targetX = clamp(b.x + b.vx * 0.25, 6, PITCH_W - 6);
      p.targetY = clamp(b.y + b.vy * 0.25, 5, PITCH_H - 5);
    } else if (
      // Explicit RECOVER_ONSIDE steering whenever flagged offside or stranded past the line!
      !engine.director &&
      (p.offsidePending || (isAtt && myNormX > myOffsideLineNormX + 0.6 && ['ST', 'LW', 'RW', 'AM'].includes(p.position)))
    ) {
      p.behaviorState = 'RECOVER_ONSIDE';
      recoveringCount++;
      const safeOnsideNormX = clamp(myOffsideLineNormX - 2.4, 30, 90);
      p.targetX = fromNormX(safeOnsideNormX, p.team);
      p.targetY = lerp(p.y, p.anchorY, 0.35);
    } else {
      if (p.behaviorState === 'RECOVER_ONSIDE') p.behaviorState = 'NORMAL';

      let txNorm = anchorNormX;
      let tyNorm = anchorNormY;

      // Keep defenders & forwards inside realistic positional bands
      if (['CB', 'LB', 'RB'].includes(p.position)) {
        txNorm = isAtt ? clamp(txNorm, 18, 74) : clamp(txNorm, 8, 50);
      } else if (p.position === 'ST') {
        txNorm = clamp(txNorm, 36, myOffsideLineNormX - 0.6);
      }

      if (isTransition && isAtt && ['ST', 'LW', 'RW', 'AM', 'CM'].includes(p.position)) {
        const surge = ['ST', 'LW', 'RW'].includes(p.position) ? 16 : 11;
        txNorm = Math.min(txNorm + surge, myOffsideLineNormX - 0.5);
        p.behaviorState = 'RUN_IN_BEHIND';
      } else if (isTransition && !isAtt && ['CB', 'LB', 'RB', 'DM', 'CM'].includes(p.position)) {
        txNorm = Math.max(9, txNorm - 11);
      }

      if (isAtt && p.ins.forwardRuns === 'get-forward') txNorm += 6.0;
      if (p.ins.forwardRuns === 'stay-back') txNorm -= 5.5;
      if (p.ins.flankBehavior === 'cut-inside') tyNorm = lerp(tyNorm, 50, 0.28);
      if (p.ins.flankBehavior === 'stay-wider') tyNorm = tyNorm < 50 ? tyNorm - 7.5 : tyNorm + 7.5;

      // Modern Player Roles (in normalized attacking coordinates!)
      const isLeft = p.anchorNormY < 50;
      switch (p.role) {
        case 'Libero':
          if (isAtt) { txNorm += 11; tyNorm = lerp(tyNorm, 50, 0.55); }
          break;
        case 'Stopper':
          if (!isAtt) txNorm += 4.5;
          break;
        case 'Cover Defender':
          txNorm -= 5.0;
          break;
        case 'Inverted Full-Back':
          if (isAtt) { txNorm -= 3; tyNorm = lerp(tyNorm, 50, 0.45); }
          break;
        case 'Inverted Wing-Back':
          if (isAtt) { txNorm += 8; tyNorm = lerp(tyNorm, isLeft ? 38 : 62, 0.72); }
          break;
        case 'Wing-Back':
          if (isAtt) { txNorm += 10; tyNorm = isLeft ? 9 : 91; }
          break;
        case 'Complete Wing-Back':
          if (isAtt) { txNorm += 14; tyNorm = isLeft ? 7 : 93; }
          else txNorm += 3.5;
          break;
        case 'Half-Back':
          if (isAtt) { txNorm -= 10; tyNorm = 50; }
          break;
        case 'Anchor':
          if (isAtt) txNorm -= 4;
          tyNorm = lerp(tyNorm, 50, 0.35);
          break;
        case 'Segundo Volante':
          if (isAtt) txNorm += 12;
          break;
        case 'Regista':
          if (isAtt) { txNorm = lerp(txNorm, ballNormX - 10, 0.4); tyNorm = lerp(tyNorm, ballNormY, 0.35); }
          break;
        case 'Mezzala':
          if (isAtt) { txNorm += 7; tyNorm = lerp(tyNorm, isLeft ? 24 : 76, 0.55); }
          break;
        case 'Carrilero':
          tyNorm = lerp(tyNorm, ballNormY < 50 ? 28 : 72, 0.36);
          break;
        case 'Roaming Playmaker':
          if (isAtt) { txNorm = lerp(txNorm, ballNormX - 6, 0.45); tyNorm = lerp(tyNorm, ballNormY, 0.42); }
          break;
        case 'Shadow Striker':
          if (isAtt) txNorm = Math.min(txNorm + 12, myOffsideLineNormX - 1.0);
          break;
        case 'Trequartista':
          if (isAtt) { txNorm += 4; tyNorm = lerp(tyNorm, ballNormY, 0.45); }
          else txNorm += 7;
          break;
        case 'Enganche':
          txNorm += isAtt ? 2 : 4;
          tyNorm = lerp(tyNorm, 50, 0.6);
          break;
        case 'Winger':
          if (isAtt) { txNorm += 5; tyNorm = isLeft ? 7 : 93; }
          break;
        case 'Inverted Winger':
          if (isAtt) { txNorm += 5; tyNorm = lerp(tyNorm, isLeft ? 33 : 67, 0.52); }
          break;
        case 'Inside Forward':
          if (isAtt) { txNorm = Math.min(txNorm + 9, myOffsideLineNormX - 0.9); tyNorm = lerp(tyNorm, isLeft ? 38 : 62, 0.72); }
          else txNorm += 5;
          break;
        case 'Raumdeuter':
          if (isAtt) {
            const farSide = (ballNormY < 50 && !isLeft) || (ballNormY >= 50 && isLeft);
            txNorm = Math.min(txNorm + (farSide ? 12 : 7), myOffsideLineNormX - 0.8);
            tyNorm = lerp(tyNorm, isLeft ? 36 : 64, farSide ? 0.78 : 0.42);
          } else txNorm += 6;
          break;
        case 'Defensive Winger':
          if (!isAtt) { txNorm -= 6.5; tyNorm = isLeft ? 13 : 87; }
          break;
        case 'False 9':
          if (isAtt) { txNorm -= 10; tyNorm = lerp(tyNorm, 50, 0.45); }
          break;
        case 'Deep-Lying Forward':
          if (isAtt) txNorm -= 5.5;
          break;
        case 'Poacher':
          txNorm = isAtt ? Math.min(txNorm + 8, myOffsideLineNormX - 0.7) : txNorm + 9;
          tyNorm = lerp(tyNorm, 50, 0.5);
          break;
        case 'Pressing Forward':
          if (!isAtt) { txNorm += 4; tyNorm = lerp(tyNorm, ballNormY, 0.45); }
          break;
      }

      if (isAtt && s.width >= 72 && ['LB', 'RB'].includes(p.position) && !['Inverted Full-Back', 'Inverted Wing-Back'].includes(p.role)) {
        txNorm += 7;
        tyNorm = isLeft ? 10 : 90;
      }

      // Final attacking clamp guarantees forwards hold onside shoulder rather than camping behind defenders!
      if (isAtt && !engine.director && ['ST', 'LW', 'RW', 'AM'].includes(p.position)) {
        txNorm = Math.min(txNorm, myOffsideLineNormX - 0.7);
      }

      if (isAtt && attSupportIds.has(p.id) && s.passingDirectness <= 34) {
        const side = p.anchorNormY < 50 ? -1 : 1;
        txNorm = clamp(Math.min(ballNormX + 7.5, myOffsideLineNormX - 1.2), 12, 88);
        tyNorm = clamp(ballNormY + side * 19, 9, 91);
        p.behaviorState = 'SUPPORT';
      }

      if (!isAtt && (presserSet.has(p.id) || p.pressTimer > 0)) {
        const aggr = p.pressTimer > 0 ? 0.75 : s.pressing >= 76 ? 0.62 : 0.40;
        txNorm = lerp(txNorm, ballNormX - 2.5, aggr);
        tyNorm = lerp(tyNorm, ballNormY, aggr);
        p.behaviorState = 'PRESS';
      }

      if (!isAtt && p.stamina < 58 && matchMinute >= 65) txNorm -= 3.8;

      p.targetX = clamp(fromNormX(clamp(txNorm, 9, 92), p.team), 8, PITCH_W - 8);
      p.targetY = clamp(fromNormY(clamp(tyNorm, 7, 93), p.team), 5.5, PITCH_H - 5.5);
    }

    // Steering + acceleration + inertia
    const dx = p.targetX - p.x;
    const dy = p.targetY - p.y;
    const d = Math.hypot(dx, dy);

    const staminaSpeedMult = 0.74 + (p.stamina / 100) * 0.26;
    const traitSpeedMult = getTraitSpeedMultiplier(p.traits);
    const recoverBoost = p.behaviorState === 'RECOVER_ONSIDE' ? 1.16 : 1.0;
    const sprintBurst = p.behaviorState === 'RUN_IN_BEHIND' ? 1.24 : isTransition ? 1.15 : 1.0;
    const traitPressBoost = p.pressTimer > 0 ? 1 + getTraitPressBonus(p.traits) * 0.35 : 1.0;
    const baseMaxSpd = p.isGK ? 7.2 : 5.8 + (p.pace / 100) * 3.1;
    const maxSpd = baseMaxSpd * staminaSpeedMult * traitSpeedMult * traitPressBoost * recoverBoost * sprintBurst * (b.ownerId === p.id ? 0.90 : 1.0);
    const desiredSpeed = d < 0.85 ? 0 : Math.min(maxSpd, d * 2.8);
    const desiredVx = d > 0.01 ? (dx / d) * desiredSpeed : 0;
    const desiredVy = d > 0.01 ? (dy / d) * desiredSpeed : 0;

    // Anti-stacking separation forces (slightly tighter inside penalty boxes so attacking runs look authentic)
    const inPenaltyArea = p.x < 18 || p.x > PITCH_W - 18;
    let sepX = 0, sepY = 0;
    for (const other of engine.players) {
      if (other.id === p.id) continue;
      const ox = p.x - other.x;
      const oy = p.y - other.y;
      const od = Math.hypot(ox, oy);
      const minGap = inPenaltyArea
        ? (other.team === p.team ? 5.0 : 3.4)
        : (other.team === p.team ? 7.8 : 5.0);
      if (od > 0.01 && od < minGap) {
        const strength = other.team === p.team ? 3.2 : 2.6;
        const push = (minGap - od) * strength;
        sepX += (ox / od) * push;
        sepY += (oy / od) * push;
      }
    }

    const accel = p.isGK ? 11.2 : p.behaviorState === 'RUN_IN_BEHIND' || isTransition ? 9.8 : 8.0;
    p.vx = lerp(p.vx, desiredVx + sepX, Math.min(1, dt * accel));
    p.vy = lerp(p.vy, desiredVy + sepY, Math.min(1, dt * accel));

    const spd = Math.hypot(p.vx, p.vy);
    if (spd > maxSpd * 1.15) {
      p.vx = (p.vx / spd) * maxSpd * 1.15;
      p.vy = (p.vy / spd) * maxSpd * 1.15;
    }

    p.x = clamp(p.x + p.vx * dt, 1.5, PITCH_W - 1.5);
    p.y = clamp(p.y + p.vy * dt, 1.5, PITCH_H - 1.5);

    if (spd > 0.6) p.stride += spd * dt * 2.2;
    const targetAngle =
      spd > 1.8 ? Math.atan2(p.vy, p.vx) : spd < 0.85 ? Math.atan2(b.y - p.y, b.x - p.x) : p.angle;
    let diff = targetAngle - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.angle += diff * Math.min(1, dt * 8.5);
  }

  engine.diagnostics.recoverOnsideCount = recoveringCount;
}

function updateBallPhysics(engine: MatchEngine2D, dt: number) {
  const b = engine.ball;

  if (b.ownerId) {
    const owner = engine.players.find((p) => p.id === b.ownerId);
    if (owner) {
      const bob = Math.sin(owner.stride) * 0.25;
      const ahead = 1.15 + bob;
      const tx = clamp(owner.x + Math.cos(owner.angle) * ahead, 1.2, PITCH_W - 1.2);
      const ty = clamp(owner.y + Math.sin(owner.angle) * ahead, 1.2, PITCH_H - 1.2);
      b.x = lerp(b.x, tx, Math.min(1, dt * 16));
      b.y = lerp(b.y, ty, Math.min(1, dt * 16));
      b.z = Math.max(0, lerp(b.z, 0, Math.min(1, dt * 14)));
      b.vx = owner.vx;
      b.vy = owner.vy;
      b.vz = 0;
    } else {
      b.ownerId = null;
    }
  } else {
    // Magnus curve for lofted spinning crosses/shots
    if (Math.abs(b.spin) > 0.01 && b.z > 0.15) {
      const spd = Math.hypot(b.vx, b.vy);
      if (spd > 1) {
        b.vx += (-b.vy / spd) * b.spin * dt * 1.8;
        b.vy += (b.vx / spd) * b.spin * dt * 1.8;
      }
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.vz -= 12.2 * dt;

    if (b.z <= 0) {
      b.z = 0;
      if (Math.abs(b.vz) > 1.4) {
        b.vz = -b.vz * 0.50;
        b.vx *= 0.86;
        b.vy *= 0.86;
        b.spin *= 0.62;
      } else {
        b.vz = 0;
        const turfDrag = Math.exp(-1.65 * dt);
        b.vx *= turfDrag;
        b.vy *= turfDrag;
        // Once a pass slows almost to rest, clear target lock so nearest outfield player claims it!
        if (Math.hypot(b.vx, b.vy) < 4.0 && b.inFlightToId) {
          b.inFlightToId = null;
        }
      }
    } else {
      const airDrag = Math.exp(-0.32 * dt);
      b.vx *= airDrag;
      b.vy *= airDrag;
    }

    // Open-play shot collision: outfield block -> post/bar -> GK diving save -> goal/out-of-bounds
    if (!engine.director && b.flightPassType === 'shot') {
      const attTeam = b.lastTouchTeam;
      const defTeam: 'home' | 'away' = attTeam === 'home' ? 'away' : 'home';
      const attDir = attTeam === 'home' ? 1 : -1;

      // 1) Outfield block check
      if (b.z <= 1.9) {
        const blocker = engine.players.find(
          (p) => p.team === defTeam && !p.isGK && p.card !== 'red' && dist(p.x, p.y, b.x, b.y) < 0.95 && p.kickCooldown <= 0,
        );
        if (blocker) {
          b.vx = -attDir * Math.max(8, Math.abs(b.vx) * 0.35);
          b.vy = (nextRand(engine) - 0.5) * 14;
          b.vz = 2.0;
          b.flightPassType = 'clear';
          b.lastTouchTeam = defTeam;
          blocker.kickCooldown = 0.45;
          clearAllOffsideFlags(engine, attTeam);
          pushCallout(engine, blocker.x, blocker.y - 3, 'BLOCKED!', 'sky', 1.25);
        }
      }

      // 2) GK diving reach / parry / clean catch model
      const defGK = engine.players.find((p) => p.team === defTeam && p.isGK);
      if (defGK && b.flightPassType === 'shot') {
        const reach = 2.6 + (defGK.defending / 100) * 1.1;
        const dGK = dist(defGK.x, defGK.y, b.x, b.y);
        if (dGK <= reach && b.z <= 2.65) {
          engine.diagnostics.openPlaySaves++;
          clearAllOffsideFlags(engine, attTeam);
          const cleanCatch = Math.hypot(b.vx, b.vy) < 28 && dGK < reach * 0.55;
          if (cleanCatch) {
            b.ownerId = defGK.id;
            b.vx = 0; b.vy = 0; b.vz = 0;
            defGK.firstTouchTimer = 0.3;
            engine.possessionTeam = defTeam;
            setMatchState(engine, 'TRANSITION_TO_ATTACK', 'GK Claim');
            pushCallout(engine, defGK.x, defGK.y - 3.2, 'SAVED!', 'sky', 1.45);
          } else {
            b.vx = -attDir * (10 + nextRand(engine) * 6);
            b.vy = (b.y < GOAL_CENTER_Y ? -1 : 1) * (9 + nextRand(engine) * 6);
            b.vz = 2.4;
            b.flightPassType = 'clear';
            b.lastTouchTeam = defTeam;
            pushCallout(engine, defGK.x, defGK.y - 3.2, 'PARRIED SAVE!', 'sky', 1.45);
          }
          engine.telemetry.caption = `${defGK.shortName} denies the shot with a sharp stop!`;
        }
      }

      // 3) Post / Crossbar elastic deflection at goal line
      const nearGoalX = (attTeam === 'home' && b.x >= PITCH_W - 0.5) || (attTeam === 'away' && b.x <= 0.5);
      if (nearGoalX && b.flightPassType === 'shot') {
        const hitLeftPost = Math.abs(b.y - (GOAL_CENTER_Y - GOAL_HALF_H)) < 0.55 && b.z <= GOAL_HEIGHT_Z + 0.25;
        const hitRightPost = Math.abs(b.y - (GOAL_CENTER_Y + GOAL_HALF_H)) < 0.55 && b.z <= GOAL_HEIGHT_Z + 0.25;
        const hitCrossbar = Math.abs(b.y - GOAL_CENTER_Y) <= GOAL_HALF_H && Math.abs(b.z - GOAL_HEIGHT_Z) < 0.35;
        if (hitLeftPost || hitRightPost || hitCrossbar) {
          engine.diagnostics.openPlayWoodwork++;
          b.x = attTeam === 'home' ? PITCH_W - 0.9 : 0.9;
          b.vx = -attDir * Math.max(9, Math.abs(b.vx) * 0.55);
          b.vy += (hitLeftPost ? 4 : hitRightPost ? -4 : 0);
          b.vz = Math.max(1.8, Math.abs(b.vz) * 0.5);
          b.flightPassType = 'clear';
          pushCallout(engine, b.x, b.y - 3, hitCrossbar ? 'OFF THE BAR!' : 'OFF THE POST!', 'amber', 1.7);
          engine.telemetry.caption = hitCrossbar ? 'Rattles the crossbar and rebounds back into play!' : 'Strikes the upright and stays alive!';
        } else if (Math.abs(b.y - GOAL_CENTER_Y) < GOAL_HALF_H && b.z <= GOAL_HEIGHT_Z) {
          // Ambient open-play shot without official MatchEvent — GK athletic save keeps scoreboard authoritative
          const shooter = b.lastTouchId ? engine.players.find((p) => p.id === b.lastTouchId) : undefined;
          if (shooter?.offsidePending) {
            engine.diagnostics.invalidGoalCreditsBlocked++;
          }
          engine.diagnostics.openPlaySaves++;
          if (defGK) {
            b.vx = -attDir * 11;
            b.vy = (b.y < GOAL_CENTER_Y ? -1 : 1) * 11;
            b.vz = 2.6;
            b.flightPassType = 'clear';
            b.lastTouchTeam = defTeam;
            pushCallout(engine, defGK.x, defGK.y - 3.2, 'TIPPED WIDE!', 'sky', 1.5);
            engine.telemetry.caption = `${defGK.shortName} stretches to tip the shot away!`;
          }
        }
      }
    }

    // Out-of-bounds restarts (checked strictly AFTER goal/post/GK collision!)
    if (!engine.director && engine.matchState !== 'SET_PIECE' && engine.matchState !== 'DEAD_BALL') {
      if (b.x < 0.6 || b.x > PITCH_W - 0.6) {
        const endTeam: 'home' | 'away' = b.x < 0.6 ? 'home' : 'away';
        const isCorner = b.lastTouchTeam === endTeam;
        if (isCorner) {
          startSetPiece(
            engine,
            'corner',
            endTeam === 'home' ? 'away' : 'home',
            endTeam === 'home' ? 1.8 : PITCH_W - 1.8,
            b.y < GOAL_CENTER_Y ? 1.8 : PITCH_H - 1.8,
            'Corner kick awarded.',
          );
        } else {
          startSetPiece(
            engine,
            'goal-kick',
            endTeam,
            endTeam === 'home' ? 5.5 : PITCH_W - 5.5,
            GOAL_CENTER_Y,
            'Goal kick.',
          );
        }
      } else if (b.y < 0.8 || b.y > PITCH_H - 0.8) {
        const restartTeam: 'home' | 'away' = b.lastTouchTeam === 'home' ? 'away' : 'home';
        startSetPiece(
          engine,
          'throw-in',
          restartTeam,
          clamp(b.x, 6, PITCH_W - 6),
          b.y < 0.8 ? 2.2 : PITCH_H - 2.2,
          'Throw-in.',
        );
      }
    } else if (engine.director) {
      b.x = clamp(b.x, -2.5, PITCH_W + 2.5);
      b.y = clamp(b.y, 0.5, PITCH_H - 0.5);
    }
  }

  b.trail.push({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 20) b.trail.shift();
}

function runSafetyGuardsAndDiagnostics(engine: MatchEngine2D) {
  const b = engine.ball;
  if (!isFiniteNum(b.x) || !isFiniteNum(b.y) || !isFiniteNum(b.z) || !isFiniteNum(b.vx) || !isFiniteNum(b.vy) || !isFiniteNum(b.vz)) {
    engine.diagnostics.nanGuardFixes++;
    b.x = PITCH_W / 2; b.y = GOAL_CENTER_Y; b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
    b.ownerId = null;
  }

  let homeCx = 0, homeCy = 0, homeN = 0;
  let awayCx = 0, awayCy = 0, awayN = 0;
  let nearBall = 0;

  for (const p of engine.players) {
    if (!isFiniteNum(p.x) || !isFiniteNum(p.y) || !isFiniteNum(p.vx) || !isFiniteNum(p.vy)) {
      engine.diagnostics.nanGuardFixes++;
      p.x = clamp(p.baseX, 2, PITCH_W - 2);
      p.y = clamp(p.baseY, 2, PITCH_H - 2);
      p.vx = 0; p.vy = 0;
    }
    if (p.x < 0 || p.x > PITCH_W || p.y < 0 || p.y > PITCH_H) {
      engine.diagnostics.oobGuardFixes++;
      p.x = clamp(p.x, 1.5, PITCH_W - 1.5);
      p.y = clamp(p.y, 1.5, PITCH_H - 1.5);
    }
    if (!p.isGK) {
      if (dist(p.x, p.y, b.x, b.y) < 6.0) nearBall++;
      if (p.team === 'home') { homeCx += p.x; homeCy += p.y; homeN++; }
      else { awayCx += p.x; awayCy += p.y; awayN++; }
    }
  }

  engine.diagnostics.currentClumpingNearBall = nearBall;
  if (nearBall > engine.diagnostics.maxClumpingNearBall) {
    engine.diagnostics.maxClumpingNearBall = nearBall;
  }

  if (homeN > 0) {
    homeCx /= homeN; homeCy /= homeN;
    const spread = engine.players.filter((p) => p.team === 'home' && !p.isGK).reduce((s, p) => s + dist(p.x, p.y, homeCx, homeCy), 0) / homeN;
    engine.diagnostics.avgHomeCompactness = Number(spread.toFixed(1));
  }
  if (awayN > 0) {
    awayCx /= awayN; awayCy /= awayN;
    const spread = engine.players.filter((p) => p.team === 'away' && !p.isGK).reduce((s, p) => s + dist(p.x, p.y, awayCx, awayCy), 0) / awayN;
    engine.diagnostics.avgAwayCompactness = Number(spread.toFixed(1));
  }
}

export function applyPepTalkTo2DEngine(
  engine: MatchEngine2D,
  team: 'home' | 'away',
  talk: PepTalkOption,
) {
  const dna = getDNA(engine, team);
  dna.sliders.pressing = clamp(dna.sliders.pressing + talk.pressingBoost, 10, 100);
  if (talk.attackMult > 1.12) {
    dna.sliders.mentality = clamp(dna.sliders.mentality + 12, 15, 100);
  }
  for (const p of engine.players) {
    if (p.team !== team) continue;
    p.stamina = clamp(p.stamina + talk.staminaLift, 20, 100);
    if (talk.pressingBoost >= 10) {
      p.pressTimer = Math.max(p.pressTimer, 5.0);
    }
  }
  pushCallout(
    engine,
    PITCH_W / 2,
    GOAL_CENTER_Y - 8,
    talk.reactionMood === 'fired-up' ? `🔥 ${talk.reactionTitle.toUpperCase()}` : talk.reactionTitle.toUpperCase(),
    talk.reactionMood === 'fired-up' ? 'emerald' : talk.reactionMood === 'tense' ? 'amber' : 'sky',
    2.6,
  );
  engine.telemetry.phaseLabel = `${talk.tone} Team Talk`;
  engine.telemetry.caption = talk.reactionBody;
  if (talk.reactionMood === 'fired-up') engine.onCrowdSwell?.(0.55);
}
