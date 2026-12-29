import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronDown, FastForward, SlidersHorizontal } from 'lucide-react';
import {
  FIXED_SIM_DT,
  GOAL_CENTER_Y,
  GOAL_HALF_H,
  PITCH_H,
  PITCH_W,
  applyPepTalkTo2DEngine,
  createMatchEngine2D,
  createSimSnapshot,
  dispatchHighlight,
  fillSimSnapshot,
  stepMatchEngine2D,
  syncEngineLineups,
  type MatchEngine2D,
  type MatchRenderSnapshot,
  type SimCameraMode,
  type SimTelemetry,
} from '../engine/matchSim2D';
import { playCrowdSwell, playKickSound } from '../utils/matchAudio';
import type { Club, MatchEvent, PepTalkOption, Player, TacticsConfig } from '../types/game';

export type MatchSpeedMode = 'key' | '1x' | '2x' | '4x';

export interface BroadcastBannerData {
  id: number;
  tag: string;
  title: string;
  subtitle?: string;
  tone: 'goal' | 'save' | 'woodwork' | 'red' | 'yellow' | 'chance' | 'penalty' | 'sub';
}

interface LivePitch2DProps {
  fixtureKey?: string;
  homeClub?: Club;
  awayClub?: Club;
  homePlayers: Player[];
  awayPlayers: Player[];
  userClubId: string;
  tactics: TacticsConfig;
  tacticalFamiliarity: number;
  minute: number;
  running: boolean;
  speedMode: MatchSpeedMode;
  playbackSpeed?: '1x' | '2x' | '4x';
  isFastForwarding?: boolean;
  broadcastBanner?: BroadcastBannerData | null;
  pendingHighlightEvent: MatchEvent | null;
  onHighlightConsumed: () => void;
  onHighlightFinished: () => void;
  onStepRevealEvent: (event: MatchEvent) => void;
  replayTrigger: number;
  onReplayDone: () => void;
  canReplay: boolean;
  onRequestReplay: () => void;
  isReplaying: boolean;
  fullTime: boolean;
  onTelemetryUpdate?: (telemetry: SimTelemetry) => void;
  pendingPepTalk?: { id: number; team: 'home' | 'away'; talk: PepTalkOption } | null;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [16, 185, 129];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}
function areColorsSimilar(a: string, b: string): boolean {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 115;
}
function getTextColorOnHex(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#0b0f14' : '#f8fafc';
}
function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function LivePitch2D({
  fixtureKey,
  homeClub,
  awayClub,
  homePlayers,
  awayPlayers,
  userClubId,
  tactics,
  tacticalFamiliarity,
  minute,
  running,
  speedMode,
  playbackSpeed = '1x',
  isFastForwarding = false,
  broadcastBanner = null,
  pendingHighlightEvent,
  onHighlightConsumed,
  onHighlightFinished,
  onStepRevealEvent,
  replayTrigger,
  onReplayDone,
  isReplaying,
  fullTime,
  onTelemetryUpdate,
  pendingPepTalk,
}: LivePitch2DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayMenuRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MatchEngine2D | null>(null);
  const snapshotRef = useRef<MatchRenderSnapshot | null>(null);
  const camRef = useRef<{ cx: number; cy: number; zoom: number }>({ cx: PITCH_W / 2, cy: GOAL_CENTER_Y, zoom: 1 });
  const lastReplayRef = useRef<number>(0);

  const accumulatorRef = useRef<number>(0);

  const [displayOpen, setDisplayOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<SimCameraMode>('tactical');
  const [showNames, setShowNames] = useState(true);
  const [showShape, setShowShape] = useState(true);
  const [showPress, setShowPress] = useState(true);
  const [showStamina, setShowStamina] = useState(true);
  const [showTrails, setShowTrails] = useState(true);
  const [showDebug, setShowDebug] = useState(false);

  // Close Display popover on outside click or Escape
  useEffect(() => {
    if (!displayOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (displayMenuRef.current && !displayMenuRef.current.contains(e.target as Node)) {
        setDisplayOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDisplayOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [displayOpen]);

  const [hud, setHud] = useState<SimTelemetry>({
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
    playerStamina: {},
    playerCards: {},
    counterPressActive: null,
    phaseLabel: 'Kick-Off',
    caption: 'Both teams take their tactical positions.',
    diagnostics: {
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
    },
  });

  const homeColor = homeClub?.primaryColor ?? '#10b981';
  const rawAwayColor = awayClub?.primaryColor ?? '#38bdf8';
  const awayColor = useMemo(() => {
    if (!areColorsSimilar(homeColor, rawAwayColor)) return rawAwayColor;
    return areColorsSimilar(homeColor, '#f8fafc') ? '#38bdf8' : '#f8fafc';
  }, [homeColor, rawAwayColor]);
  const homeText = getTextColorOnHex(homeColor);
  const awayText = getTextColorOnHex(awayColor);

  // Refs synced cleanly so RAF never tears down
  const propsRef = useRef({
    running,
    speedMode,
    playbackSpeed,
    minute,
    fullTime,
    isReplaying,
    cameraMode,
    showNames,
    showShape,
    showPress,
    showStamina,
    showTrails,
    showDebug,
    homeColor,
    awayColor,
    homeText,
    awayText,
    onStepRevealEvent,
    onHighlightFinished,
    onReplayDone,
    onTelemetryUpdate,
  });
  propsRef.current = {
    running,
    speedMode,
    playbackSpeed,
    minute,
    fullTime,
    isReplaying,
    cameraMode,
    showNames,
    showShape,
    showPress,
    showStamina,
    showTrails,
    showDebug,
    homeColor,
    awayColor,
    homeText,
    awayText,
    onStepRevealEvent,
    onHighlightFinished,
    onReplayDone,
    onTelemetryUpdate,
  };

  // Initialize continuous physics engine once per fixture
  useEffect(() => {
    const engine = createMatchEngine2D({
      homeClub,
      awayClub,
      homePlayers,
      awayPlayers,
      userClubId,
      tactics,
      familiarity: tacticalFamiliarity,
    });
    engine.onRevealEvent = (ev) => propsRef.current.onStepRevealEvent(ev);
    engine.onHighlightEnd = () => {
      if (engine.isReplaying) {
        engine.isReplaying = false;
        propsRef.current.onReplayDone();
      } else {
        propsRef.current.onHighlightFinished();
      }
    };
    engine.onKick = (power) => {
      if (propsRef.current.running && !propsRef.current.fullTime) {
        playKickSound(power);
      }
    };
    engine.onCrowdSwell = (intensity) => {
      if (propsRef.current.running && !propsRef.current.fullTime) {
        playCrowdSwell(intensity);
      }
    };
    engineRef.current = engine;
    snapshotRef.current = createSimSnapshot(engine);
    accumulatorRef.current = 0;
    camRef.current = { cx: PITCH_W / 2, cy: GOAL_CENTER_Y, zoom: 1 };
    const snap = {
      ...engine.telemetry,
      playerStamina: { ...engine.telemetry.playerStamina },
      playerCards: { ...engine.telemetry.playerCards },
      diagnostics: { ...engine.diagnostics },
    };
    setHud(snap);
    propsRef.current.onTelemetryUpdate?.(snap);
  }, [fixtureKey, homeClub?.id, awayClub?.id]);

  // Live-sync touchline tactical sliders, formations, and substitutions into the running physics world!
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    syncEngineLineups(eng, homePlayers, awayPlayers, userClubId, tactics, tacticalFamiliarity);
  }, [tactics, homePlayers, awayPlayers, userClubId, tacticalFamiliarity]);

  // Apply pre-match or halftime dressing-room pep talk directly into the 2D engine
  const lastPepTalkIdRef = useRef<number>(0);
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !pendingPepTalk || pendingPepTalk.id === lastPepTalkIdRef.current) return;
    lastPepTalkIdRef.current = pendingPepTalk.id;
    applyPepTalkTo2DEngine(eng, pendingPepTalk.team, pendingPepTalk.talk);
  }, [pendingPepTalk]);

  // Dispatch highlight smoothly when parent signals an upcoming match event
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !pendingHighlightEvent) return;
    dispatchHighlight(eng, pendingHighlightEvent, userClubId, false);
    onHighlightConsumed();
  }, [pendingHighlightEvent]);

  // Replay last highlight cleanly
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || replayTrigger === 0 || replayTrigger === lastReplayRef.current) return;
    lastReplayRef.current = replayTrigger;
    const replaySource = eng.lastGoalDirector ?? eng.lastDirector;
    if (replaySource) {
      dispatchHighlight(eng, replaySource.event, userClubId, true);
    } else {
      onReplayDone();
    }
  }, [replayTrigger]);

  // Main 60fps Canvas Render & Fixed-Timestep Physics Loop
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let hudTimer = 0;

    const renderFrame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const p = propsRef.current;
      const eng = engineRef.current;
      const canvas = canvasRef.current;

      if (eng && canvas) {
        const active = (p.running || p.isReplaying) && (!p.fullTime || p.isReplaying);
        if (active) {
          const effSpeed = p.speedMode === 'key' ? p.playbackSpeed : p.speedMode;
          const speedMult = eng.director
            ? p.isReplaying
              ? 0.9
              : effSpeed === '4x'
                ? 1.55
                : effSpeed === '2x'
                  ? 1.25
                  : 1.05
            : p.speedMode === 'key'
              ? 4.2
              : effSpeed === '1x'
                ? 1.1
                : effSpeed === '2x'
                  ? 2.1
                  : 3.8;
          // True deterministic fixed-timestep accumulator (speed scales time fed, never dt stability!)
          accumulatorRef.current = Math.min(accumulatorRef.current + rawDt * speedMult, FIXED_SIM_DT * 12);
          while (accumulatorRef.current >= FIXED_SIM_DT) {
            stepMatchEngine2D(eng, FIXED_SIM_DT, p.minute);
            accumulatorRef.current -= FIXED_SIM_DT;
          }
        }

        // Resize canvas sharply to DPR
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const targetW = Math.max(300, Math.round(rect.width * dpr));
        const targetH = Math.max(200, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        // Render strictly from a reused read-only tick snapshot (zero 60fps GC churn, zero mutation inside draw call!)
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const snapshot = snapshotRef.current
            ? fillSimSnapshot(eng, snapshotRef.current)
            : (snapshotRef.current = createSimSnapshot(eng));
          drawPitchScene(ctx, targetW, targetH, snapshot, camRef.current, p, rawDt);
        }

        // Throttle React HUD telemetry updates to ~6Hz for zero frame drops
        hudTimer += rawDt;
        if (hudTimer >= 0.16) {
          hudTimer = 0;
          const snap: SimTelemetry = {
            ...eng.telemetry,
            playerStamina: { ...eng.telemetry.playerStamina },
            playerCards: { ...eng.telemetry.playerCards },
            diagnostics: { ...eng.diagnostics },
          };
          setHud(snap);
          p.onTelemetryUpdate?.(snap);
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const homeDNA = engineRef.current?.homeDNA;
  const awayDNA = engineRef.current?.awayDNA;

  return (
    <div className="space-y-2.5">
      {/* Clean Pitch Header Bar */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full border border-white/40" style={{ backgroundColor: homeColor }} />
            <span className="text-zinc-100 font-semibold">{homeClub?.shortName ?? 'HOME'}</span>
            {homeDNA && <span className="font-mono text-[9px] text-zinc-400 hidden sm:inline">({homeDNA.styleName})</span>}
          </div>
          <span className="text-zinc-700">vs</span>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full border border-white/40" style={{ backgroundColor: awayColor }} />
            <span className="text-zinc-100 font-semibold">{awayClub?.shortName ?? 'AWAY'}</span>
            {awayDNA && <span className="font-mono text-[9px] text-zinc-400 hidden sm:inline">({awayDNA.styleName})</span>}
          </div>
          <span className="text-zinc-700 hidden sm:inline">·</span>
          <span className="font-mono text-[10px] text-emerald-400 truncate">
            {isReplaying ? `REPLAY · ${hud.phaseLabel}` : fullTime ? 'Full Time' : `${minute}' · ${hud.phaseLabel}`}
          </span>
        </div>

        {/* Single Compact Display Popover */}
        <div className="relative shrink-0" ref={displayMenuRef}>
          <button
            type="button"
            onClick={() => setDisplayOpen((o) => !o)}
            className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
              displayOpen
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                : 'border-zinc-700 bg-[#0b0f14] text-zinc-300 hover:border-zinc-500 hover:text-zinc-100'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>Display</span>
            <ChevronDown className={`h-3 w-3 transition-transform ${displayOpen ? 'rotate-180' : ''}`} />
          </button>

          {displayOpen && (
            <div className="absolute right-0 top-full z-30 mt-1.5 w-56 rounded-lg border border-zinc-700/90 bg-[#0b1017]/98 p-3 shadow-2xl backdrop-blur-md space-y-3">
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Camera className="h-3 w-3" />
                  Camera Angle
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-md border border-zinc-800 bg-[#070b10] p-0.5">
                  {([
                    { id: 'tactical' as const, label: 'Full' },
                    { id: 'broadcast' as const, label: 'TV' },
                    { id: 'follow' as const, label: 'Ball' },
                  ]).map((cm) => (
                    <button
                      key={cm.id}
                      type="button"
                      onClick={() => setCameraMode(cm.id)}
                      className={`rounded py-1 text-[10px] font-semibold transition-colors ${
                        cameraMode === cm.id ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {cm.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-zinc-800 pt-2.5 space-y-1">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Overlays</div>
                {[
                  { label: 'Formation Lines', short: 'Shape', active: showShape, toggle: () => setShowShape((v) => !v) },
                  { label: 'Pressing Halo', short: 'Press', active: showPress, toggle: () => setShowPress((v) => !v) },
                  { label: 'Stamina Bars', short: 'Stamina', active: showStamina, toggle: () => setShowStamina((v) => !v) },
                  { label: 'Player Names', short: 'Names', active: showNames, toggle: () => setShowNames((v) => !v) },
                  { label: 'Ball Motion Trail', short: 'Trail', active: showTrails, toggle: () => setShowTrails((v) => !v) },
                  { label: 'Debug Telemetry', short: 'Debug', active: showDebug, toggle: () => setShowDebug((v) => !v), warn: true },
                ].map((item) => (
                  <button
                    key={item.short}
                    type="button"
                    onClick={item.toggle}
                    className="flex w-full items-center justify-between rounded px-2 py-1.5 text-[11px] text-zinc-200 hover:bg-zinc-800/70 transition-colors"
                  >
                    <span className={item.warn && item.active ? 'text-amber-300 font-medium' : ''}>{item.label}</span>
                    <span
                      className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                        item.active ? (item.warn ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`h-3 w-3 rounded-full bg-white shadow transition-transform ${
                          item.active ? 'translate-x-3' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* High-DPI 60fps Continuous Canvas Pitch */}
      <div className="relative aspect-[112/74] w-full overflow-hidden rounded-lg border border-zinc-800 bg-[#08150f] shadow-inner">
        <canvas
          ref={canvasRef}
          className={`block h-full w-full transition-[filter] duration-300 ${isFastForwarding ? 'brightness-[0.82]' : 'brightness-100'}`}
        />

        {/* Broadcast Event Banner (Goals, Saves, Woodwork, Penalties, Cards, Chances) */}
        {broadcastBanner && (
          <div
            key={broadcastBanner.id}
            className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-3"
          >
            <div
              className={`flex items-center gap-3 overflow-hidden rounded-lg border px-4 py-2 shadow-2xl backdrop-blur-md transition-all duration-300 ${
                broadcastBanner.tone === 'goal'
                  ? 'border-emerald-300/80 bg-[#042318]/92 text-white shadow-emerald-950/70'
                  : broadcastBanner.tone === 'penalty'
                    ? 'border-amber-300/80 bg-[#271a04]/92 text-amber-50 shadow-amber-950/70'
                    : broadcastBanner.tone === 'red'
                      ? 'border-rose-400/85 bg-[#2a070d]/92 text-rose-50 shadow-rose-950/70'
                      : broadcastBanner.tone === 'woodwork' || broadcastBanner.tone === 'yellow'
                        ? 'border-amber-400/75 bg-[#211504]/92 text-amber-50 shadow-amber-950/60'
                        : broadcastBanner.tone === 'sub'
                          ? 'border-cyan-400/80 bg-[#052026]/92 text-cyan-50 shadow-cyan-950/70'
                          : 'border-sky-400/75 bg-[#061c2c]/92 text-sky-50 shadow-sky-950/60'
              }`}
            >
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                  broadcastBanner.tone === 'goal'
                    ? 'bg-emerald-400 text-[#052e1e]'
                    : broadcastBanner.tone === 'penalty'
                      ? 'bg-amber-400 text-[#241502]'
                      : broadcastBanner.tone === 'red'
                        ? 'bg-rose-500 text-white'
                        : broadcastBanner.tone === 'woodwork' || broadcastBanner.tone === 'yellow'
                          ? 'bg-amber-400 text-[#1d1302]'
                          : broadcastBanner.tone === 'sub'
                            ? 'bg-cyan-400 text-[#041f25]'
                            : 'bg-sky-400 text-[#041827]'
                }`}
              >
                {broadcastBanner.tag}
              </span>
              <div className="min-w-0 leading-tight">
                <div className="font-display text-base sm:text-lg font-bold tracking-wide truncate">
                  {broadcastBanner.title}
                </div>
                {broadcastBanner.subtitle && (
                  <div className="text-[10px] opacity-85 truncate">{broadcastBanner.subtitle}</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Key Highlights Fast-Forward Indicator */}
        {isFastForwarding && !broadcastBanner && !fullTime && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-[#07110d]/88 px-3.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-emerald-200 shadow-lg backdrop-blur-sm">
              <FastForward className="h-3 w-3 text-emerald-400 animate-pulse" />
              <span>FAST-FORWARD · {minute}&apos;</span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-300 font-sans font-normal tracking-normal">Skipping quiet play</span>
            </div>
          </div>
        )}

        {hud.counterPressActive && !fullTime && !isFastForwarding && (
          <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded border border-amber-500/60 bg-amber-950/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-amber-300 backdrop-blur-sm">
            Counter-Press · {hud.counterPressActive === 'home' ? homeClub?.shortName : awayClub?.shortName}
          </div>
        )}

        {showDebug && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 rounded border border-amber-500/50 bg-[#090d12]/90 px-2.5 py-1.5 font-mono text-[9px] leading-relaxed text-zinc-200 backdrop-blur-sm">
            <div className="font-bold text-amber-300">
              STATE: {hud.diagnostics.matchState} · TICK #{hud.diagnostics.tickCount}
            </div>
            <div>
              Offsides: <span className="text-amber-300">{hud.diagnostics.offsideFlags}</span> ({hud.diagnostics.homeOffsides}/{hud.diagnostics.awayOffsides}) · Recovering: <span className="text-sky-300">{hud.diagnostics.recoverOnsideCount}</span>
            </div>
            <div>
              Shots &gt;Box: {hud.diagnostics.shotsOutsideBox} · &lt;Half: <span className={hud.diagnostics.shotsBehindHalfway > 0 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>{hud.diagnostics.shotsBehindHalfway}</span> · Blocked: {hud.diagnostics.blockedShotAttempts}
            </div>
            <div>
              Compact: {hud.diagnostics.avgHomeCompactness}m / {hud.diagnostics.avgAwayCompactness}m · Max Clump: {hud.diagnostics.maxClumpingNearBall}
            </div>
            <div>
              Saves: {hud.diagnostics.openPlaySaves} · Wood: {hud.diagnostics.openPlayWoodwork} · Guards NaN/OOB/Goal: <span className="text-emerald-400">{hud.diagnostics.nanGuardFixes}/{hud.diagnostics.oobGuardFixes}/{hud.diagnostics.invalidGoalCreditsBlocked}</span>
            </div>
          </div>
        )}
      </div>

      {/* Live Action Caption Bar */}
      <div className="flex items-center justify-between gap-3 rounded-md border border-zinc-800 bg-[#0e141b] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 whitespace-nowrap shrink-0">
            {isReplaying ? 'Replay' : hud.phaseLabel}
          </span>
          <span className="text-zinc-700">·</span>
          <span className="truncate text-zinc-200">{hud.caption}</span>
        </div>
        <span className="font-mono text-[10px] text-zinc-500 whitespace-nowrap shrink-0">
          {homeClub?.shortName} FIT {hud.homeAvgStamina}% · {awayClub?.shortName} FIT {hud.awayAvgStamina}%
        </span>
      </div>

      {/* Live On-Pitch Tactical Telemetry Strip */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 text-center font-mono text-[10px]">
        <TelemetryBox label="Short Pass" home={hud.homeShortPasses} away={hud.awayShortPasses} />
        <TelemetryBox label="Long Balls" home={hud.homeLongBalls} away={hud.awayLongBalls} />
        <TelemetryBox label="Crosses" home={hud.homeCrosses} away={hud.awayCrosses} />
        <TelemetryBox label="Press Wins" home={hud.homePressWins} away={hud.awayPressWins} />
        <TelemetryBox label="Intercept" home={hud.homeInterceptions} away={hud.awayInterceptions} />
        <TelemetryBox label="Errors" home={hud.homeErrors} away={hud.awayErrors} danger />
      </div>
    </div>
  );
}

function TelemetryBox({ label, home, away, danger }: { label: string; home: number; away: number; danger?: boolean }) {
  return (
    <div className="rounded border border-zinc-800/80 bg-[#0c1219] px-2 py-1.5">
      <div className="text-[9px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className={`mt-0.5 text-xs font-bold tabular-nums ${danger && (home > 0 || away > 0) ? 'text-rose-400' : 'text-zinc-100'}`}>
        {home} <span className="text-zinc-600">–</span> {away}
      </div>
    </div>
  );
}

function drawPitchScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  eng: MatchRenderSnapshot,
  cam: { cx: number; cy: number; zoom: number },
  opts: {
    cameraMode: SimCameraMode;
    showNames: boolean;
    showShape: boolean;
    showPress: boolean;
    showStamina: boolean;
    showTrails: boolean;
    showDebug: boolean;
    homeColor: string;
    awayColor: string;
    homeText: string;
    awayText: string;
  },
  dt: number,
) {
  // Smooth broadcast camera tracking
  const targetZoom = opts.cameraMode === 'tactical' ? 1.0 : opts.cameraMode === 'broadcast' ? 1.24 : 1.54;
  const targetCx = opts.cameraMode === 'tactical' ? PITCH_W / 2 : lerp(PITCH_W / 2, eng.ball.x, opts.cameraMode === 'broadcast' ? 0.55 : 0.85);
  const targetCy = opts.cameraMode === 'tactical' ? GOAL_CENTER_Y : lerp(GOAL_CENTER_Y, eng.ball.y, opts.cameraMode === 'broadcast' ? 0.48 : 0.8);

  cam.zoom = lerp(cam.zoom, targetZoom, Math.min(1, dt * 4.5));
  cam.cx = lerp(cam.cx, targetCx, Math.min(1, dt * 5.2));
  cam.cy = lerp(cam.cy, targetCy, Math.min(1, dt * 5.2));

  // Apron margins in meters
  const padX = 5.0;
  const padY = 4.2;
  const viewW = PITCH_W + padX * 2;
  const viewH = PITCH_H + padY * 2;
  const baseScale = Math.min(w / viewW, h / viewH);
  const scale = baseScale * cam.zoom;

  ctx.save();
  // Stadium apron
  ctx.fillStyle = '#07140e';
  ctx.fillRect(0, 0, w, h);

  // Transform to world pitch coordinates (meters)
  ctx.translate(w / 2, h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cam.cx, -cam.cy);

  // 1. Mowed grass stripes with subtle stadium vignette
  const stripeCount = 12;
  const sw = PITCH_W / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#113325' : '#143c2c';
    ctx.fillRect(i * sw, 0, sw + 0.05, PITCH_H);
  }
  const grad = ctx.createRadialGradient(PITCH_W / 2, GOAL_CENTER_Y, 12, PITCH_W / 2, GOAL_CENTER_Y, 68);
  grad.addColorStop(0, 'rgba(255,255,255,0.045)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, PITCH_W, PITCH_H);

  // 2. Crisp FIFA Pitch Markings
  ctx.strokeStyle = 'rgba(232,250,242,0.52)';
  ctx.lineWidth = 0.28;
  ctx.strokeRect(0, 0, PITCH_W, PITCH_H);
  ctx.beginPath();
  ctx.moveTo(PITCH_W / 2, 0);
  ctx.lineTo(PITCH_W / 2, PITCH_H);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(PITCH_W / 2, GOAL_CENTER_Y, 9.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232,250,242,0.75)';
  ctx.beginPath();
  ctx.arc(PITCH_W / 2, GOAL_CENTER_Y, 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & 6-yard boxes
  ctx.strokeRect(0, GOAL_CENTER_Y - 20.16, 16.5, 40.32);
  ctx.strokeRect(0, GOAL_CENTER_Y - 9.16, 5.5, 18.32);
  ctx.strokeRect(PITCH_W - 16.5, GOAL_CENTER_Y - 20.16, 16.5, 40.32);
  ctx.strokeRect(PITCH_W - 5.5, GOAL_CENTER_Y - 9.16, 5.5, 18.32);

  // Penalty spots & arcs
  ctx.beginPath();
  ctx.arc(11, GOAL_CENTER_Y, 0.38, 0, Math.PI * 2);
  ctx.arc(PITCH_W - 11, GOAL_CENTER_Y, 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(11, GOAL_CENTER_Y, 9.15, -0.92, 0.92);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_W - 11, GOAL_CENTER_Y, 9.15, Math.PI - 0.92, Math.PI + 0.92);
  ctx.stroke();

  // Goals with animated net ripple
  const drawNet = (x: number, wNet: number, ripple: number) => {
    const shift = Math.sin(eng.clockSec * 36) * ripple * 0.8;
    ctx.fillStyle = `rgba(255,255,255,${0.08 + ripple * 0.25})`;
    ctx.strokeStyle = 'rgba(232,250,242,0.75)';
    ctx.lineWidth = 0.26;
    ctx.fillRect(x + shift, GOAL_CENTER_Y - GOAL_HALF_H, wNet, GOAL_HALF_H * 2);
    ctx.strokeRect(x + shift, GOAL_CENTER_Y - GOAL_HALF_H, wNet, GOAL_HALF_H * 2);
  };
  drawNet(-2.4, 2.4, eng.leftNetRipple);
  drawNet(PITCH_W, 2.4, eng.rightNetRipple);

  // Dugouts
  ctx.fillStyle = opts.homeColor;
  ctx.globalAlpha = 0.6;
  ctx.fillRect(40, PITCH_H + 1.0, 9, 1.3);
  ctx.fillStyle = opts.awayColor;
  ctx.fillRect(56, PITCH_H + 1.0, 9, 1.3);
  ctx.globalAlpha = 1;

  // 3. Tactical Shape Lines (Back Line + Midfield Block)
  if (opts.showShape) {
    const drawUnitLine = (players: MatchRenderSnapshot['players'], color: string, alpha: number, dash: number[]) => {
      if (players.length < 2) return;
      const sorted = [...players].sort((a, b) => a.y - b.y);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 0.26;
      ctx.setLineDash(dash);
      ctx.beginPath();
      sorted.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
    };
    const isDef = (p: MatchRenderSnapshot['players'][number]) => ['LB', 'CB', 'RB'].includes(p.position);
    const isMid = (p: MatchRenderSnapshot['players'][number]) => ['DM', 'CM', 'AM', 'LW', 'RW'].includes(p.position);
    drawUnitLine(eng.players.filter((p) => p.team === 'home' && isDef(p)), opts.homeColor, 0.36, [1.1, 1.0]);
    drawUnitLine(eng.players.filter((p) => p.team === 'home' && isMid(p)), opts.homeColor, 0.24, [0.9, 1.2]);
    drawUnitLine(eng.players.filter((p) => p.team === 'away' && isDef(p)), opts.awayColor, 0.36, [1.1, 1.0]);
    drawUnitLine(eng.players.filter((p) => p.team === 'away' && isMid(p)), opts.awayColor, 0.24, [0.9, 1.2]);
  }

  // 3b. Dev-Only Debug Overlays: Law 11 Offside Lines + Anchor Tethers
  if (opts.showDebug) {
    const drawOffsideLine = (x: number, color: string) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.28;
      ctx.setLineDash([1.6, 1.1]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, PITCH_H);
      ctx.stroke();
      ctx.restore();
    };
    drawOffsideLine(eng.homeOffsideLineWorldX, 'rgba(52, 211, 153, 0.6)');
    drawOffsideLine(eng.awayOffsideLineWorldX, 'rgba(251, 191, 36, 0.6)');
    ctx.save();
    for (const p of eng.players) {
      if (p.isGK) continue;
      ctx.strokeStyle = p.team === 'home' ? 'rgba(52,211,153,0.22)' : 'rgba(56,189,248,0.22)';
      ctx.lineWidth = 0.14;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.anchorX, p.anchorY);
      ctx.stroke();
      ctx.fillStyle = p.team === 'home' ? 'rgba(52,211,153,0.45)' : 'rgba(56,189,248,0.45)';
      ctx.beginPath();
      ctx.arc(p.anchorX, p.anchorY, 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Counter-Press Swarm Halo around the ball
  if (opts.showPress && eng.counterPressTeam) {
    const pulse = 0.5 + 0.5 * Math.sin(eng.clockSec * 9);
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
    ctx.lineWidth = 0.25;
    ctx.setLineDash([1.2, 0.9]);
    ctx.beginPath();
    ctx.arc(eng.ball.x, eng.ball.y, 8 + pulse * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 5. Crisp High-Contrast Curved Ball Motion Trail
  if (opts.showTrails && eng.ball.trail.length > 2) {
    ctx.save();
    ctx.lineCap = 'round';
    const len = eng.ball.trail.length;
    for (let i = 1; i < len; i++) {
      const prev = eng.ball.trail[i - 1];
      const curr = eng.ball.trail[i];
      if (Math.hypot(curr.x - prev.x, curr.y - prev.y) < 0.08) continue;
      const t = i / len;
      const pt = eng.ball.flightPassType;
      // Soft outer glow
      ctx.strokeStyle = pt === 'error'
        ? `rgba(244, 63, 94, ${t * 0.28})`
        : pt === 'shot'
          ? `rgba(250, 204, 21, ${t * 0.42})`
          : pt === 'cross' || pt === 'through'
            ? `rgba(56, 189, 248, ${t * 0.36})`
            : `rgba(254, 240, 138, ${t * 0.26})`;
      ctx.lineWidth = 0.5 + t * 0.95;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y - prev.z * 0.72);
      ctx.lineTo(curr.x, curr.y - curr.z * 0.72);
      ctx.stroke();

      // Crisp inner core streak
      ctx.strokeStyle = pt === 'error'
        ? `rgba(253, 164, 175, ${t * 0.78})`
        : pt === 'shot'
          ? `rgba(255, 255, 255, ${t * 0.92})`
          : `rgba(254, 249, 195, ${t * 0.65})`;
      ctx.lineWidth = 0.16 + t * 0.44;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y - prev.z * 0.72);
      ctx.lineTo(curr.x, curr.y - curr.z * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. All 22 Players with Directional Shoulders, Stride, Stamina Ring & Cards
  for (const p of eng.players) {
    const fill = p.team === 'home' ? opts.homeColor : opts.awayColor;
    const textCol = p.team === 'home' ? opts.homeText : opts.awayText;
    const isCarrier = eng.ball.ownerId === p.id;
    const radius = p.isGK ? 1.56 : 1.48;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Pressing ring when aggressively hunting ball!
    if (opts.showPress && p.pressTimer > 0) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Pulsing high-visibility glowing possession ring around current ball carrier
    if (isCarrier) {
      const pulse = 0.5 + 0.5 * Math.sin(eng.clockSec * 7.5);
      // Soft ambient golden-lime aura
      ctx.fillStyle = `rgba(250, 204, 21, ${0.14 + pulse * 0.14})`;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 1.35 + pulse * 0.32, 0, Math.PI * 2);
      ctx.fill();
      // Crisp bright outer ring
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.8 + pulse * 0.2})`;
      ctx.lineWidth = 0.34;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 0.72 + pulse * 0.16, 0, Math.PI * 2);
      ctx.stroke();
      // Inner pure-white keyline
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 0.16;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 0.42, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.arc(0.28, 0.38, radius + 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Animated directional shoulders & stride boots
    ctx.save();
    ctx.rotate(p.angle);
    const spd = Math.hypot(p.vx, p.vy);
    const legSwing = spd > 0.7 ? Math.sin(p.stride) * 0.65 : 0;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(legSwing + 0.35, -0.72, 0.42, 0, Math.PI * 2);
    ctx.arc(-legSwing + 0.35, 0.72, 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Facing pointer chevron
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(radius + 0.95, 0);
    ctx.lineTo(radius - 0.1, -0.7);
    ctx.lineTo(radius - 0.1, 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Jersey disc
    ctx.fillStyle = fill;
    ctx.strokeStyle = p.isGK ? '#facc15' : '#0b0f14';
    ctx.lineWidth = p.isGK ? 0.38 : 0.3;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Shirt number
    ctx.fillStyle = textCol;
    ctx.font = 'bold 1.38px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), 0, 0.06);

    // Clear pulsing low-stamina alert ring when player needs a substitution (< 52%)
    if (opts.showStamina && p.stamina < 52 && !p.isGK) {
      const pulse = 0.55 + 0.45 * Math.sin(eng.clockSec * 7.5);
      const critical = p.stamina < 38;
      ctx.strokeStyle = critical
        ? `rgba(244, 63, 94, ${0.5 + pulse * 0.5})`
        : `rgba(245, 158, 11, ${0.42 + pulse * 0.45})`;
      ctx.lineWidth = critical ? 0.36 : 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 0.58 + pulse * 0.22, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny unmistakable "!" fatigue badge at top-left shoulder
      ctx.fillStyle = critical ? '#e11d48' : '#d97706';
      ctx.strokeStyle = '#0b0f14';
      ctx.lineWidth = 0.16;
      ctx.beginPath();
      ctx.arc(-radius - 0.15, -radius + 0.05, 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 1.0px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', -radius - 0.15, -radius + 0.08);
    }

    // Yellow/Red Card badge
    if (p.card) {
      ctx.fillStyle = p.card === 'red' ? '#ef4444' : '#facc15';
      ctx.strokeStyle = '#0b0f14';
      ctx.lineWidth = 0.14;
      ctx.fillRect(radius - 0.4, -radius - 0.4, 0.9, 1.25);
      ctx.strokeRect(radius - 0.4, -radius - 0.4, 0.9, 1.25);
    }

    // Debug Offside / RECOVER_ONSIDE indicator
    if (opts.showDebug && (p.offsidePending || p.behaviorState === 'RECOVER_ONSIDE')) {
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#0b0f14';
      ctx.lineWidth = 0.14;
      roundRect(ctx, -1.25, -radius - 1.55, 2.5, 1.15, 0.25);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0b0f14';
      ctx.font = 'bold 0.78px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.offsidePending ? 'OS!' : 'REC', 0, -radius - 0.96);
    }

    // High-contrast horizontal Stamina Bar right beneath player disc
    if (opts.showStamina) {
      const barW = 4.0;
      const barH = 0.62;
      const barX = -barW / 2;
      const barY = radius + 0.35;
      const frac = clamp(p.stamina / 100, 0, 1);
      ctx.fillStyle = 'rgba(7, 15, 22, 0.9)';
      roundRect(ctx, barX - 0.12, barY - 0.1, barW + 0.24, barH + 0.2, 0.25);
      ctx.fill();
      ctx.fillStyle = 'rgba(63, 63, 70, 0.85)';
      roundRect(ctx, barX, barY, barW, barH, 0.2);
      ctx.fill();
      ctx.fillStyle = p.stamina >= 68 ? '#10b981' : p.stamina >= 48 ? '#f59e0b' : '#f43f5e';
      if (frac > 0.04) {
        roundRect(ctx, barX, barY, Math.max(0.35, barW * frac), barH, 0.2);
        ctx.fill();
      }
    }

    // Crisp Last Name positioned cleanly below the stamina bar
    if (opts.showNames) {
      const nameY = opts.showStamina ? radius + 1.85 : radius + 1.35;
      ctx.font = '600 1.2px "Plus Jakarta Sans", sans-serif';
      ctx.strokeStyle = 'rgba(7,20,14,0.92)';
      ctx.lineWidth = 0.45;
      ctx.strokeText(p.shortName, 0, nameY);
      ctx.fillStyle = p.stamina < 45 && !p.isGK ? '#fda4af' : '#e5edf3';
      ctx.fillText(p.shortName, 0, nameY);
    }

    ctx.restore();
  }

  // 7. High-Visibility Match Ball (Neon-Yellow/White with Dark Outline & Realistic Loft Shadow)
  const b = eng.ball;
  const lift = b.z * 0.88;
  const ballScale = 1 + Math.min(0.8, b.z * 0.13);
  ctx.save();
  // Ground drop shadow
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.22, 0.58 - b.z * 0.05)})`;
  ctx.beginPath();
  ctx.ellipse(b.x + 0.24 + b.z * 0.36, b.y + 0.32 + b.z * 0.42, 1.05 + b.z * 0.12, 0.86 + b.z * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  // Translate to lifted ball position
  ctx.translate(b.x, b.y - lift);
  ctx.scale(ballScale, ballScale);
  // Subtle halo so ball pops clearly against white, yellow, or dark kits alike
  ctx.fillStyle = 'rgba(250, 255, 80, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, 1.42, 0, Math.PI * 2);
  ctx.fill();
  // Radial neon-yellow/white ball core
  const bGrad = ctx.createRadialGradient(-0.3, -0.32, 0.12, 0, 0, 1.05);
  bGrad.addColorStop(0, '#ffffff');
  bGrad.addColorStop(0.55, '#fef9c3');
  bGrad.addColorStop(1, '#f0ff26');
  ctx.fillStyle = bGrad;
  ctx.strokeStyle = '#070a0f';
  ctx.lineWidth = 0.32;
  ctx.beginPath();
  ctx.arc(0, 0, 1.02, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Classic subtle dark panel marks for spin readability
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-0.28, -0.26, 0.24, 0, Math.PI * 2);
  ctx.arc(0.32, 0.28, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 8. Transient FM-style Floating Callouts (Misplaced Pass, Press Win, Heavy Touch, Goal!)
  for (const c of eng.callouts) {
    const t = clamp(c.ttl / c.maxTtl, 0, 1);
    const rise = (1 - t) * 2.2;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 2.4);
    ctx.font = 'bold 1.28px "JetBrains Mono", monospace';
    const tw = ctx.measureText(c.text).width + 1.5;
    const x = c.x - tw / 2;
    const y = c.y - rise - 0.9;
    ctx.fillStyle =
      c.tone === 'emerald'
        ? 'rgba(6, 78, 59, 0.92)'
        : c.tone === 'rose'
          ? 'rgba(136, 19, 55, 0.92)'
          : c.tone === 'amber'
            ? 'rgba(120, 53, 15, 0.92)'
            : 'rgba(12, 74, 110, 0.92)';
    ctx.strokeStyle =
      c.tone === 'emerald'
        ? '#34d399'
        : c.tone === 'rose'
          ? '#fb7185'
          : c.tone === 'amber'
            ? '#fbbf24'
            : '#38bdf8';
    ctx.lineWidth = 0.16;
    roundRect(ctx, x, y, tw, 1.95, 0.38);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.text, c.x, y + 1.0);
    ctx.restore();
  }

  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
