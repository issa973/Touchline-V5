import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, FastForward, SkipForward, ArrowRight, Volume2, VolumeX, AlertTriangle, Mic, Sparkles, Trophy, Flame, Megaphone, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import { formatCupVenueLabel, getAllPendingUserCupTies, getCupTieStageLabel } from '../data/competitions';
import { getClubDerby } from '../data/rivalries';
import {
  calculateTeamTacticalRatings,
  ordinal,
  getSortedStandings,
  applyHalftimePepTalkToResult,
  applyTouchlineShoutToResult,
  selectStrongestXI,
  getFixtureCongestionInfo,
  validateMatchdayLineup,
  getAutoSubTargetForMinute,
  getMaxSubsAllowed,
  pickSmartAutoSub,
} from '../engine/simulation';
import { buildHalftimePepTalk, buildPreMatchPepTalk, pickAssistantPepTalk } from '../data/pepTalks';
import { computeClubStaffEffects } from '../data/staff';
import type { SimTelemetry } from '../engine/matchSim2D';
import type { ActiveMatchSnapshot, ActiveTab, GameState, MatchEvent, MatchResult, PepTalkOption, TacticsConfig } from '../types/game';
import { formatCurrency, formatNumber, getWeekDateLabel } from '../utils/format';
import {
  isSoundMuted,
  playGoalSound,
  playSaveSound,
  playStaminaAlertSound,
  playSubSound,
  playUiClickSound,
  playWhistleSound,
  playWoodworkSound,
  setStadiumAmbienceLevel,
  startStadiumAmbience,
  stopStadiumAmbience,
  toggleSoundMuted,
  unlockMatchAudio,
} from '../utils/matchAudio';
import { ClubCrest } from './shared/ClubCrest';
import { LineupEligibilityModal } from './shared/LineupEligibilityModal';
import { MiniPitchDiagram } from './shared/MiniPitchDiagram';
import { TacticalQuickBar } from './shared/TacticalQuickBar';
import stadiumNightHeroImg from '../assets/images/stadium_night_hero_1797992071038.jpg';
import { MediaFrame } from './shared/MediaFrame';
import { SeasonReviewView } from './shared/SeasonReviewView';
import { LivePitch2D, type BroadcastBannerData, type MatchSpeedMode } from './LivePitch2D';

interface MatchdayViewProps {
  state: GameState;
  isActive: boolean;
  onLiveStatusChange?: (status: { inProgress: boolean; minute: number; paused: boolean } | null) => void;
  onGenerateMatch: (preMatchTalk?: PepTalkOption, allowEmergencyBypass?: boolean, opts?: { autoSubsInSim?: boolean }) => MatchResult | null;
  onGenerateCupMatch?: (cupId: string, tieId: string, preMatchTalk?: PepTalkOption, allowEmergencyBypass?: boolean, opts?: { autoSubsInSim?: boolean }) => MatchResult | null;
  onCommitMatch: (result: MatchResult) => void;
  onCommitCupMatch?: (result: MatchResult) => void;
  onUpdateTacticField: <K extends keyof TacticsConfig>(key: K, value: TacticsConfig[K]) => void;
  onNavigate: (tab: ActiveTab) => void;
  onAdvanceNextSeason: () => void;
  onEnsurePostMatchPress?: (result: MatchResult) => void;
  onAnswerPress?: (conferenceId: string, optionId: string) => void;
  onToggleAutoSubs?: (enabled: boolean) => void;
  onToggleAssistantPepTalks?: (enabled: boolean) => void;
  onApplyPepTalkMorale?: (delta: number, tone?: string, talkKey?: string) => void;
  onSaveActiveMatch?: (snapshot: ActiveMatchSnapshot | null) => void;
  onRotateXI?: () => void;
  onAutoFixLineup?: () => void;
  onClearUnavailableBench?: () => void;
}

const HIGHLIGHT_TYPES = new Set<MatchEvent['type']>(['goal', 'save', 'woodwork', 'yellow', 'red', 'chance']);

function getEventKey(ev: MatchEvent): string {
  return `${ev.minute}-${ev.type}-${ev.playerId ?? ev.teamId}-${ev.description.slice(0, 28)}`;
}

function getMinuteDelayMs(mode: MatchSpeedMode): number {
  switch (mode) {
    case 'key':
      return 65;
    case '1x':
      return 1400;
    case '2x':
      return 700;
    case '4x':
      return 320;
  }
}

function getStaminaBarColor(val: number): string {
  if (val >= 68) return 'bg-emerald-500';
  if (val >= 48) return 'bg-amber-500';
  return 'bg-rose-500';
}

function getStaminaTextColor(val: number): string {
  if (val >= 68) return 'text-emerald-400';
  if (val >= 48) return 'text-amber-300';
  return 'text-rose-400';
}

interface TouchlineShout {
  id: 'demand-more' | 'get-creative' | 'tighten-up' | 'show-passion' | 'calm-down';
  label: string;
  hint: string;
  effectTag: string;
  attackMult: number;
  defenseMult: number;
  foulMult: number;
  possShift: number;
  momentumBoost: number;
  commentary: string;
  reactionTitle: string;
  reactionBody: string;
  mood: PepTalkOption['reactionMood'];
}

const TOUCHLINE_SHOUTS: TouchlineShout[] = [
  {
    id: 'demand-more',
    label: 'Demand More',
    hint: 'Lift intensity & tempo',
    effectTag: 'ATK +10%',
    attackMult: 1.1,
    defenseMult: 0.98,
    foulMult: 1.12,
    possShift: 3,
    momentumBoost: 14,
    commentary: 'Touchline Shout — Demand More: The manager urges the side to raise the tempo and win every second ball.',
    reactionTitle: 'Tempo Spikes',
    reactionBody: 'Players respond urgently, stepping up their off-ball runs and pressing traps.',
    mood: 'fired-up',
  },
  {
    id: 'get-creative',
    label: 'Get Creative',
    hint: 'Encourage daring passes',
    effectTag: 'ATK +8% · POSS +4%',
    attackMult: 1.08,
    defenseMult: 0.96,
    foulMult: 1.0,
    possShift: 4,
    momentumBoost: 12,
    commentary: 'Touchline Shout — Get Creative: Attackers are given licence to probe between the lines and attempt killer balls.',
    reactionTitle: 'Creative Spark',
    reactionBody: 'Wingers and midfielders start showing bravely for forward passes in the half-spaces.',
    mood: 'focused',
  },
  {
    id: 'tighten-up',
    label: 'Tighten Up',
    hint: 'Compact defensive shape',
    effectTag: 'DEF +14%',
    attackMult: 0.93,
    defenseMult: 1.14,
    foulMult: 0.95,
    possShift: -3,
    momentumBoost: 8,
    commentary: 'Touchline Shout — Tighten Up: The back line drops five yards and locks the central corridors.',
    reactionTitle: 'Defensive Shape Locked',
    reactionBody: 'The squad narrows the gaps between midfield and defence to absorb pressure.',
    mood: 'focused',
  },
  {
    id: 'show-passion',
    label: 'Show Passion',
    hint: 'Fire up derby duels',
    effectTag: 'ATK +12% · HIGH TENSION',
    attackMult: 1.12,
    defenseMult: 1.02,
    foulMult: 1.24,
    possShift: 2,
    momentumBoost: 16,
    commentary: 'Touchline Shout — Show Passion: A roar from the technical area rallies the squad and lifts the crowd!',
    reactionTitle: 'Crowd Ignited',
    reactionBody: 'The supporters answer the call and the players fly into their next challenges.',
    mood: 'fired-up',
  },
  {
    id: 'calm-down',
    label: 'Calm Down',
    hint: 'Compose on the ball',
    effectTag: 'DEF +8% · FOULS -22%',
    attackMult: 0.98,
    defenseMult: 1.08,
    foulMult: 0.78,
    possShift: 4,
    momentumBoost: 9,
    commentary: 'Touchline Shout — Calm Down: The manager gestures for cooler heads and crisp possession circulation.',
    reactionTitle: 'Composed Control',
    reactionBody: 'Booked players take a breath and the team slows down chaotic transitions.',
    mood: 'relieved',
  },
];

const SHOUT_COOLDOWN_MINS = 12;

export function MatchdayView({
  state,
  isActive,
  onLiveStatusChange,
  onGenerateMatch,
  onGenerateCupMatch,
  onCommitMatch,
  onCommitCupMatch,
  onUpdateTacticField,
  onNavigate,
  onAdvanceNextSeason,
  onEnsurePostMatchPress,
  onAnswerPress,
  onToggleAutoSubs,
  onToggleAssistantPepTalks,
  onApplyPepTalkMorale,
  onSaveActiveMatch,
  onRotateXI,
  onAutoFixLineup,
  onClearUnavailableBench,
}: MatchdayViewProps) {
  const [liveResult, setLiveResult] = useState<MatchResult | null>(null);
  const [lineupGateOpen, setLineupGateOpen] = useState<boolean>(false);
  const [pendingGateAction, setPendingGateAction] = useState<'live' | 'instant' | null>(null);
  const [minute, setMinute] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [speedMode, setSpeedMode] = useState<MatchSpeedMode>('key');
  const [playbackSpeed, setPlaybackSpeed] = useState<'1x' | '2x' | '4x'>('1x');
  const [committed, setCommitted] = useState<boolean>(false);
  const [extraEvents, setExtraEvents] = useState<MatchEvent[]>([]);
  const [subsUsed, setSubsUsed] = useState<number>(0);
  const [subOutId, setSubOutId] = useState<string>('');
  const [subInId, setSubInId] = useState<string>('');
  const [liveLineupIds, setLiveLineupIds] = useState<string[] | null>(null);
  const [liveStamina, setLiveStamina] = useState<Record<string, number>>({});
  const [liveCards, setLiveCards] = useState<Record<string, 'yellow' | 'red' | null>>({});
  const [soundMuted, setSoundMuted] = useState<boolean>(() => isSoundMuted());

  // Continuous 2D physics highlight director state
  const [pendingHighlightEvent, setPendingHighlightEvent] = useState<MatchEvent | null>(null);
  const [highlightActive, setHighlightActive] = useState<boolean>(false);
  const [hasHighlightToReplay, setHasHighlightToReplay] = useState<boolean>(false);
  const [hasGoalToReplay, setHasGoalToReplay] = useState<boolean>(false);
  const [replayTrigger, setReplayTrigger] = useState<number>(0);
  const [isReplaying, setIsReplaying] = useState<boolean>(false);
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(() => new Set());
  const [broadcastBanner, setBroadcastBanner] = useState<BroadcastBannerData | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const bannerSeqRef = useRef<number>(1);
  const playedHighlightKeysRef = useRef<Set<string>>(new Set());
  const alertedWarnIdsRef = useRef<Set<string>>(new Set());
  const alertedCritIdsRef = useRef<Set<string>>(new Set());
  const fullTimeWhistlePlayedRef = useRef<boolean>(false);
  const postMatchEnsuredForRef = useRef<string | null>(null);
  const lastAutoSubMinRef = useRef<number>(-1);
  const subOutMinRef = useRef<Record<string, number>>({});
  const subInMinRef = useRef<Record<string, number>>({});
  const liveLineupRef = useRef<string[] | null>(null);
  const preReplayRunningRef = useRef<boolean>(false);
  const timerRef = useRef<number | null>(null);
  const halftimeTalkDoneRef = useRef<boolean>(false);
  const [selectedPreTalkId, setSelectedPreTalkId] = useState<string>('');
  const [halftimeModalOpen, setHalftimeModalOpen] = useState<boolean>(false);
  const [pepTalkReaction, setPepTalkReaction] = useState<{ title: string; body: string; tone: string; mood: PepTalkOption['reactionMood'] } | null>(null);
  const [pendingPepTalk, setPendingPepTalk] = useState<{ id: number; team: 'home' | 'away'; talk: PepTalkOption } | null>(null);
  const pepTalkSeqRef = useRef<number>(1);
  const restoredFixtureRef = useRef<string | null>(null);
  const latestSnapshotRef = useRef<ActiveMatchSnapshot | null>(null);
  const [lastShoutMin, setLastShoutMin] = useState<number>(-99);
  const [activeShoutEffect, setActiveShoutEffect] = useState<{ minute: number; boost: number; label: string } | null>(null);

  const [selectedCupKey, setSelectedCupKey] = useState<string | null>(null);
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const pendingCupTies = useMemo(
    () => getAllPendingUserCupTies(state.cups, state.week, userClub.id),
    [state.cups, state.week, userClub.id],
  );
  const leagueFixture = state.fixtures.find(
    (f) => f.week === state.week && !f.played && (f.homeClubId === userClub.id || f.awayClubId === userClub.id),
  );
  // Default to the user's pending Champions League / Cup tie first if due so they never miss it!
  const activeCupSelection = useMemo(() => {
    if (selectedCupKey === 'league' && leagueFixture) return null;
    if (selectedCupKey) {
      return pendingCupTies.find((c) => `${c.cup.id}:${c.tie.id}` === selectedCupKey) ?? pendingCupTies[0] ?? null;
    }
    return pendingCupTies[0] ?? null;
  }, [selectedCupKey, pendingCupTies, leagueFixture]);

  const fixture = activeCupSelection
    ? {
        id: `cup-fix-${activeCupSelection.cup.id}-${activeCupSelection.tie.id}`,
        week: state.week,
        homeClubId: activeCupSelection.tie.homeClubId,
        awayClubId: activeCupSelection.tie.awayClubId,
        played: false,
        competitionType: 'cup' as const,
        cupId: activeCupSelection.cup.id,
        cupTieId: activeCupSelection.tie.id,
        cupName: activeCupSelection.cup.name,
        roundName: activeCupSelection.tie.roundName,
        cupLeg: activeCupSelection.tie.leg,
        cupIsLeaguePhase: activeCupSelection.tie.isLeaguePhase,
        cupIsNeutralVenue: activeCupSelection.tie.isNeutralVenue,
        cupVenueName: activeCupSelection.tie.venueName ?? (activeCupSelection.tie.isNeutralVenue ? activeCupSelection.cup.finalVenue?.name : undefined),
        cupVenueCity: activeCupSelection.tie.venueCity ?? (activeCupSelection.tie.isNeutralVenue ? activeCupSelection.cup.finalVenue?.city : undefined),
        cupPriorAggHome: activeCupSelection.tie.priorAggHome,
        cupPriorAggAway: activeCupSelection.tie.priorAggAway,
      }
    : leagueFixture;
  const isCupMatch = Boolean(activeCupSelection);
  const homeClub = fixture ? state.clubs.find((c) => c.id === fixture.homeClubId) : undefined;
  const awayClub = fixture ? state.clubs.find((c) => c.id === fixture.awayClubId) : undefined;
  const userHome = fixture?.homeClubId === userClub.id;
  const oppClub = userHome ? awayClub : homeClub;

  const activeDerby = useMemo(
    () => getClubDerby(homeClub?.id, awayClub?.id),
    [homeClub?.id, awayClub?.id],
  );

  const userSquad = state.players.filter((p) => p.clubId === userClub.id && !p.isYouthProspect && !p.loanedToClubId);
  const activeSlotIds = liveLineupIds ?? state.tactics.slotPlayerIds;
  const starters = activeSlotIds
    .map((id) => userSquad.find((p) => p.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const bench = useMemo(() => {
    const eligible = userSquad.filter(
      (p) =>
        !activeSlotIds.includes(p.id) &&
        !p.injury &&
        !(p.suspendedMatches && p.suspendedMatches > 0) &&
        !subOutMinRef.current[p.id] &&
        subInMinRef.current[p.id] === undefined,
    );
    const ordered: typeof eligible = [];
    const seen = new Set<string>();
    for (const bid of state.tactics.benchPlayerIds ?? []) {
      const found = eligible.find((p) => p.id === bid);
      if (found && !seen.has(found.id)) {
        ordered.push(found);
        seen.add(found.id);
      }
    }
    for (const p of [...eligible].sort((a, b) => b.overall - a.overall)) {
      if (ordered.length >= 9) break;
      if (!seen.has(p.id)) {
        ordered.push(p);
        seen.add(p.id);
      }
    }
    return ordered.slice(0, 9);
  }, [userSquad, activeSlotIds, state.tactics.benchPlayerIds]);
  const matchEndMin = liveResult?.wentToExtraTime ? 120 : 90;
  const maxSubsAllowed = getMaxSubsAllowed(Boolean(liveResult?.wentToExtraTime));
  const oppSquad = oppClub
    ? state.players.filter(
        (p) =>
          p.clubId === oppClub.id &&
          !p.isYouthProspect &&
          !p.loanedToClubId &&
          !p.injury &&
          !(p.suspendedMatches && p.suspendedMatches > 0),
      )
    : [];
  const oppXI = useMemo(() => selectStrongestXI(oppSquad, 11), [oppSquad]);
  const homeLineupPlayers = useMemo(
    () => (userHome ? starters : oppXI),
    [userHome, starters, oppXI],
  );
  const awayLineupPlayers = useMemo(
    () => (userHome ? oppXI : starters),
    [userHome, oppXI, starters],
  );

  const tacticalFamiliarity = state.training?.tacticalFamiliarity ?? 72;
  const userRatings = calculateTeamTacticalRatings(userSquad, state.tactics, tacticalFamiliarity);
  const userLeagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';
  const table = getSortedStandings(
    state.clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === userLeagueId),
  );
  const userRank = table.findIndex((c) => c.id === userClub.id) + 1;

  // Mandatory Pre-Match & Post-Match Press Conference Gates
  const preMatchPc = state.pressConferences.find(
    (p) => p.week === state.week && p.season === state.season && p.stage !== 'post-match',
  );
  const preMatchPressRequired = !isCupMatch && Boolean(preMatchPc && !preMatchPc.answered);

  const postMatchPc = liveResult
    ? state.pressConferences.find((p) => p.id === `pc-post-${liveResult.fixtureId}`)
    : undefined;
  const postMatchPressRequired = Boolean(liveResult && liveResult.competitionType !== 'cup' && minute >= matchEndMin && postMatchPc && !postMatchPc.answered);
  const autoSubsEnabled = Boolean(state.delegation?.autoSubsEnabled);
  const autoSquadSelection = Boolean(state.delegation?.autoSquadSelection);
  const lineupReport = useMemo(
    () => validateMatchdayLineup(state.players, state.userClubId, state.tactics),
    [state.players, state.userClubId, state.tactics],
  );
  const assistantHandlesPepTalks = Boolean(state.delegation?.assistantHandlesPepTalks);
  const assistantRating = useMemo(
    () => computeClubStaffEffects(state.training?.coaches ?? []).effectivePepTalkRating,
    [state.training?.coaches],
  );

  const preMatchBundle = useMemo(() => {
    if (!oppClub) return null;
    return buildPreMatchPepTalk({
      userClub,
      oppClub,
      userHome: Boolean(userHome),
      assistantRating,
    });
  }, [userClub, oppClub, userHome, assistantRating, state.week, state.season]);

  const effectivePreTalk: PepTalkOption | undefined = useMemo(() => {
    if (!preMatchBundle) return undefined;
    if (selectedPreTalkId) {
      return preMatchBundle.options.find((o) => o.id === selectedPreTalkId) ?? preMatchBundle.options[0];
    }
    if (assistantHandlesPepTalks) {
      return pickAssistantPepTalk(preMatchBundle, 0);
    }
    return preMatchBundle.options[0];
  }, [preMatchBundle, selectedPreTalkId, assistantHandlesPepTalks]);

  const halftimeBundle = useMemo(() => {
    if (!oppClub || !liveResult || !homeClub || !awayClub) return null;
    const uGoals = userHome
      ? liveResult.events.filter((e) => e.type === 'goal' && e.teamId === homeClub.id && e.minute <= 45).length
      : liveResult.events.filter((e) => e.type === 'goal' && e.teamId === awayClub.id && e.minute <= 45).length;
    const oGoals = userHome
      ? liveResult.events.filter((e) => e.type === 'goal' && e.teamId === awayClub.id && e.minute <= 45).length
      : liveResult.events.filter((e) => e.type === 'goal' && e.teamId === homeClub.id && e.minute <= 45).length;
    return buildHalftimePepTalk({
      userClub,
      oppClub,
      userGoals: uGoals,
      oppGoals: oGoals,
      assistantRating,
    });
  }, [oppClub, liveResult, homeClub, awayClub, userHome, userClub, assistantRating]);

  // Pause match clock whenever a highlight sequence (or Replay) is actively playing out!
  const clockPausedForHighlight = highlightActive || Boolean(pendingHighlightEvent) || isReplaying;

  // Auto-pause when user switches to another tab so the match is preserved cleanly!
  useEffect(() => {
    if (!isActive && running) {
      setRunning(false);
    }
  }, [isActive, running]);

  // Report live match progress to App/Sidebar so user sees their paused match badge from any screen
  useEffect(() => {
    if (!onLiveStatusChange) return;
    if (liveResult && minute < 90) {
      onLiveStatusChange({ inProgress: true, minute, paused: !running });
    } else if (liveResult && minute >= 90) {
      onLiveStatusChange({ inProgress: true, minute: 90, paused: true });
    } else {
      onLiveStatusChange(null);
    }
  }, [liveResult, minute, running, onLiveStatusChange]);

  // Reset any paused match only if the user switches clubs or starts a new career
  const mountedClubRef = useRef(state.userClubId);
  useEffect(() => {
    if (mountedClubRef.current !== state.userClubId) {
      mountedClubRef.current = state.userClubId;
      stopStadiumAmbience();
      setLiveResult(null);
      liveLineupRef.current = null;
      setLiveLineupIds(null);
      setMinute(0);
      setRunning(false);
      setExtraEvents([]);
      setSubsUsed(0);
      setPendingHighlightEvent(null);
      setHighlightActive(false);
      setHasHighlightToReplay(false);
      setIsReplaying(false);
      setRevealedKeys(new Set());
      playedHighlightKeysRef.current = new Set();
      alertedWarnIdsRef.current = new Set();
      alertedCritIdsRef.current = new Set();
      fullTimeWhistlePlayedRef.current = false;
      postMatchEnsuredForRef.current = null;
      lastAutoSubMinRef.current = -1;
      subOutMinRef.current = {};
      subInMinRef.current = {};
      halftimeTalkDoneRef.current = false;
      setHalftimeModalOpen(false);
      setPepTalkReaction(null);
      setLastShoutMin(-99);
      setActiveShoutEffect(null);
      restoredFixtureRef.current = null;
      latestSnapshotRef.current = null;
      onSaveActiveMatch?.(null);
    }
  }, [state.userClubId, onSaveActiveMatch]);

  // E3: Restore an in-progress saved match on reload/refresh (or after async IndexedDB hydration)
  useEffect(() => {
    const snap = state.activeMatch;
    if (!snap || liveResult) return;
    if (snap.clubId !== state.userClubId || snap.season !== state.season || snap.week !== state.week) {
      return;
    }
    if (restoredFixtureRef.current === snap.result.fixtureId) return;
    // Don't restore a league fixture that has already been committed
    if (snap.result.competitionType !== 'cup') {
      const fx = state.fixtures.find((f) => f.id === snap.result.fixtureId);
      if (fx?.played) {
        onSaveActiveMatch?.(null);
        return;
      }
    }
    restoredFixtureRef.current = snap.result.fixtureId;
    setLiveResult(snap.result);
    const snapEndMin = snap.result.wentToExtraTime ? 120 : 90;
    setMinute(Math.max(0, Math.min(snapEndMin, snap.minute)));
    setRunning(false); // resume paused so user is ready before clock continues
    setSpeedMode(snap.speedMode ?? 'key');
    if (snap.speedMode && snap.speedMode !== 'key') {
      setPlaybackSpeed(snap.speedMode);
    } else {
      setPlaybackSpeed('1x');
    }
    liveLineupRef.current = snap.liveLineupIds;
    setLiveLineupIds(snap.liveLineupIds);
    setLiveStamina(snap.liveStamina ?? {});
    setLiveCards(snap.liveCards ?? {});
    setExtraEvents(snap.extraEvents ?? []);
    setSubsUsed(snap.subsUsed ?? 0);
    subOutMinRef.current = { ...(snap.subOutMin ?? {}) };
    subInMinRef.current = { ...(snap.subInMin ?? {}) };
    setRevealedKeys(new Set(snap.revealedKeys ?? []));
    playedHighlightKeysRef.current = new Set(snap.playedHighlightKeys ?? []);
    halftimeTalkDoneRef.current = Boolean(snap.halftimeTalkDone);
    setPepTalkReaction(snap.pepTalkReaction ?? null);
    setSelectedCupKey(snap.cupKey ?? null);
    const lastShoutEv = [...(snap.extraEvents ?? [])]
      .filter((e) => e.description.startsWith('Touchline Shout'))
      .sort((a, b) => b.minute - a.minute)[0];
    setLastShoutMin(lastShoutEv ? lastShoutEv.minute : -99);
    setActiveShoutEffect(null);
    setCommitted(false);
    setPendingHighlightEvent(null);
    setHighlightActive(false);
    setIsReplaying(false);
    lastAutoSubMinRef.current = -1;
    fullTimeWhistlePlayedRef.current = snap.minute >= snapEndMin;
    latestSnapshotRef.current = snap;
  }, [state.activeMatch, state.userClubId, state.season, state.week, state.fixtures, liveResult, onSaveActiveMatch]);

  // Keep latestSnapshotRef synced so pagehide/visibilitychange flush exact match progress
  useEffect(() => {
    if (!liveResult) {
      latestSnapshotRef.current = null;
      return;
    }
    latestSnapshotRef.current = {
      result: liveResult,
      minute,
      speedMode,
      liveLineupIds: liveLineupIds ?? [...state.tactics.slotPlayerIds],
      liveStamina,
      liveCards,
      extraEvents,
      subsUsed,
      subOutMin: { ...subOutMinRef.current },
      subInMin: { ...subInMinRef.current },
      revealedKeys: Array.from(revealedKeys),
      playedHighlightKeys: Array.from(playedHighlightKeysRef.current),
      halftimeTalkDone: halftimeTalkDoneRef.current,
      pepTalkReaction,
      cupKey: selectedCupKey,
      clubId: state.userClubId,
      season: state.season,
      week: state.week,
    };
  }, [
    liveResult,
    minute,
    speedMode,
    liveLineupIds,
    state.tactics.slotPlayerIds,
    liveStamina,
    liveCards,
    extraEvents,
    subsUsed,
    revealedKeys,
    pepTalkReaction,
    selectedCupKey,
    state.userClubId,
    state.season,
    state.week,
  ]);

  // Periodically save active match progress every 2 match minutes and when tab is hidden/paused
  useEffect(() => {
    if (!liveResult || committed || !onSaveActiveMatch) return;
    if (minute > 1 && minute < 90 && (!running || minute % 2 === 0)) {
      const snap = latestSnapshotRef.current;
      if (snap) onSaveActiveMatch(snap);
    }
  }, [minute, running, liveResult, committed, onSaveActiveMatch]);

  useEffect(() => {
    if (!onSaveActiveMatch) return;
    const flushMatchSnapshot = () => {
      if (latestSnapshotRef.current && !committed) {
        onSaveActiveMatch(latestSnapshotRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushMatchSnapshot();
    };
    window.addEventListener('pagehide', flushMatchSnapshot);
    window.addEventListener('beforeunload', flushMatchSnapshot);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushMatchSnapshot);
      window.removeEventListener('beforeunload', flushMatchSnapshot);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [onSaveActiveMatch, committed]);

  // Keep local mute button synchronized if toggled from Sidebar
  useEffect(() => {
    if (isActive) {
      setSoundMuted(isSoundMuted());
    }
  }, [isActive]);

  // Manage live stadium crowd ambience across live match, pause, highlight, tab visibility, and unmount
  useEffect(() => {
    if (!liveResult || minute >= matchEndMin || soundMuted || !isActive) {
      if (!liveResult || minute >= matchEndMin) {
        stopStadiumAmbience();
      } else {
        setStadiumAmbienceLevel(0);
      }
      return;
    }
    if (running || isReplaying) {
      startStadiumAmbience(clockPausedForHighlight ? 0.3 : 0.22);
      setStadiumAmbienceLevel(clockPausedForHighlight ? 0.3 : 0.22);
    } else {
      setStadiumAmbienceLevel(0.06);
    }
  }, [liveResult, minute, matchEndMin, running, isReplaying, clockPausedForHighlight, soundMuted, isActive]);

  useEffect(() => {
    return () => {
      stopStadiumAmbience();
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const showBroadcastBanner = useCallback(
    (data: Omit<BroadcastBannerData, 'id'>, durationMs = 3200) => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      setBroadcastBanner({ ...data, id: bannerSeqRef.current++ });
      bannerTimerRef.current = window.setTimeout(() => {
        setBroadcastBanner(null);
      }, durationMs);
    },
    [],
  );

  // Full-time triple whistle once when clock hits full time + ensure post-match press conference exists
  useEffect(() => {
    if (liveResult && minute >= matchEndMin) {
      if (!fullTimeWhistlePlayedRef.current) {
        fullTimeWhistlePlayedRef.current = true;
        stopStadiumAmbience();
        playWhistleSound('fulltime');
      }
      if (onEnsurePostMatchPress && postMatchEnsuredForRef.current !== liveResult.fixtureId) {
        postMatchEnsuredForRef.current = liveResult.fixtureId;
        onEnsurePostMatchPress(liveResult);
      }
    }
  }, [liveResult, minute, matchEndMin, onEnsurePostMatchPress]);

  // Trigger halftime dressing-room pep talk once at minute 45
  useEffect(() => {
    if (!liveResult || !running || minute !== 45 || halftimeTalkDoneRef.current || !halftimeBundle || !homeClub || !awayClub) return;
    halftimeTalkDoneRef.current = true;
    const uGoals = userHome
      ? liveResult.events.filter((e) => e.type === 'goal' && e.teamId === homeClub.id && e.minute <= 45).length
      : liveResult.events.filter((e) => e.type === 'goal' && e.teamId === awayClub.id && e.minute <= 45).length;
    const oGoals = userHome
      ? liveResult.events.filter((e) => e.type === 'goal' && e.teamId === awayClub.id && e.minute <= 45).length
      : liveResult.events.filter((e) => e.type === 'goal' && e.teamId === homeClub.id && e.minute <= 45).length;

    if (assistantHandlesPepTalks) {
      const autoTalk = pickAssistantPepTalk(halftimeBundle, uGoals - oGoals);
      const updated = applyHalftimePepTalkToResult({
        currentResult: liveResult,
        homeClub,
        awayClub,
        players: state.players,
        userClubId: state.userClubId,
        tactics: state.tactics,
        tacticalFamiliarity,
        talk: autoTalk,
        activeLineupIds: liveLineupRef.current ?? liveLineupIds ?? state.tactics.slotPlayerIds,
      });
      setLiveResult(updated);
      setPendingPepTalk({ id: pepTalkSeqRef.current++, team: userHome ? 'home' : 'away', talk: autoTalk });
      onApplyPepTalkMorale?.(Math.round(autoTalk.moraleDelta * 0.8), autoTalk.tone, `ht-${liveResult.fixtureId}`);
      const nextReaction = {
        title: `Assistant HT Talk: ${autoTalk.reactionTitle}`,
        body: autoTalk.reactionBody,
        tone: autoTalk.tone,
        mood: autoTalk.reactionMood,
      };
      setPepTalkReaction(nextReaction);
      const htEv: MatchEvent = {
        minute: 45,
        type: 'tactic',
        teamId: userClub.id,
        description: `HT Talk (Assistant · ${autoTalk.tone}): "${autoTalk.label}" — ${autoTalk.reactionTitle}`,
        zone: 50,
      };
      const nextExtra = [...extraEvents, htEv];
      setExtraEvents(nextExtra);
      onSaveActiveMatch?.({
        result: updated,
        minute: 45,
        speedMode,
        liveLineupIds: liveLineupIds ?? [...state.tactics.slotPlayerIds],
        liveStamina,
        liveCards,
        extraEvents: nextExtra,
        subsUsed,
        subOutMin: { ...subOutMinRef.current },
        subInMin: { ...subInMinRef.current },
        revealedKeys: Array.from(revealedKeys),
        playedHighlightKeys: Array.from(playedHighlightKeysRef.current),
        halftimeTalkDone: true,
        pepTalkReaction: nextReaction,
        cupKey: selectedCupKey,
        clubId: state.userClubId,
        season: state.season,
        week: state.week,
      });
      return;
    }

    setRunning(false);
    setHalftimeModalOpen(true);
  }, [minute, running, liveResult, halftimeBundle, homeClub, awayClub, userHome, assistantHandlesPepTalks, state.players, state.userClubId, state.tactics, tacticalFamiliarity, userClub.id, onApplyPepTalkMorale]);

  // Match minute clock tick
  useEffect(() => {
    if (!running || !liveResult || clockPausedForHighlight || halftimeModalOpen) return;
    if (minute >= matchEndMin) {
      setRunning(false);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      setMinute((m) => Math.min(matchEndMin, m + 1));
    }, getMinuteDelayMs(speedMode));
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [running, minute, matchEndMin, speedMode, liveResult, clockPausedForHighlight, halftimeModalOpen]);

  // Dispatch highlight smoothly into continuous 2D physics engine whenever minute hits a key event
  useEffect(() => {
    if (!liveResult || minute >= matchEndMin || isReplaying || highlightActive || pendingHighlightEvent) return;

    const pending = liveResult.events.find(
      (ev) => ev.minute === minute && HIGHLIGHT_TYPES.has(ev.type) && !playedHighlightKeysRef.current.has(getEventKey(ev)),
    );

    if (pending) {
      const key = getEventKey(pending);
      playedHighlightKeysRef.current.add(key);
      setPendingHighlightEvent(pending);
      setHighlightActive(true);
      setHasHighlightToReplay(true);
      if (pending.type === 'goal') setHasGoalToReplay(true);
      // Pre-shot anticipation banner for penalties & counter-attacks
      if (pending.type === 'goal' && /penalt/i.test(pending.description)) {
        showBroadcastBanner(
          {
            tag: 'PENALTY',
            title: `${pending.playerName ?? 'Forward'} steps up (${pending.minute}')`,
            subtitle: pending.teamId === homeClub?.id ? homeClub?.name : awayClub?.name,
            tone: 'penalty',
          },
          2000,
        );
      } else if (/counter/i.test(pending.description)) {
        showBroadcastBanner(
          {
            tag: 'COUNTER',
            title: `Dangerous Counter-Attack (${pending.minute}')`,
            subtitle: pending.teamId === homeClub?.id ? homeClub?.name : awayClub?.name,
            tone: 'chance',
          },
          1800,
        );
      }
    }
  }, [minute, liveResult, isReplaying, highlightActive, pendingHighlightEvent, showBroadcastBanner, homeClub?.id, homeClub?.name, awayClub?.name]);

  // Called right as the decisive shot/foul lands inside the 2D animation (prevents spoilers & fires event audio + Broadcast Event Banner!)
  const handleStepRevealEvent = useCallback(
    (event: MatchEvent) => {
      const key = getEventKey(event);
      setRevealedKeys((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        const teamLabel = event.teamId === homeClub?.id ? homeClub?.name : awayClub?.name;
        if (event.type === 'goal') {
          playGoalSound(event.teamId === userClub.id);
          setHasGoalToReplay(true);
          showBroadcastBanner(
            {
              tag: /penalt/i.test(event.description) ? 'PENALTY GOAL' : 'GOAL!',
              title: `${event.playerName ?? teamLabel ?? 'Goal'} (${event.minute}')`,
              subtitle: event.assistName ? `Assisted by ${event.assistName} · ${teamLabel ?? ''}` : teamLabel,
              tone: 'goal',
            },
            3800,
          );
        } else if (event.type === 'save') {
          playSaveSound();
          showBroadcastBanner(
            {
              tag: 'GREAT SAVE!',
              title: `Denied ${event.playerName ?? 'strike'} (${event.minute}')`,
              subtitle: teamLabel,
              tone: 'save',
            },
            2600,
          );
        } else if (event.type === 'woodwork') {
          playWoodworkSound();
          showBroadcastBanner(
            {
              tag: 'WOODWORK!',
              title: `${event.playerName ?? teamLabel ?? 'Shot'} hits the frame (${event.minute}')`,
              subtitle: teamLabel,
              tone: 'woodwork',
            },
            2800,
          );
        } else if (event.type === 'yellow') {
          playWhistleSound('foul');
          showBroadcastBanner(
            {
              tag: 'YELLOW CARD',
              title: `${event.playerName ?? 'Player'} booked (${event.minute}')`,
              subtitle: teamLabel,
              tone: 'yellow',
            },
            2600,
          );
        } else if (event.type === 'red') {
          playWhistleSound('foul');
          showBroadcastBanner(
            {
              tag: 'RED CARD!',
              title: `${event.playerName ?? 'Player'} sent off (${event.minute}')`,
              subtitle: teamLabel,
              tone: 'red',
            },
            3600,
          );
        } else if (event.type === 'chance') {
          showBroadcastBanner(
            {
              tag: 'CLOSE!',
              title: `${event.playerName ?? teamLabel ?? 'Effort'} flashes just wide (${event.minute}')`,
              subtitle: teamLabel,
              tone: 'chance',
            },
            2300,
          );
        }
        return next;
      });
    },
    [userClub.id, homeClub?.id, homeClub?.name, awayClub?.name, showBroadcastBanner],
  );

  // Receive live per-player stamina & card telemetry from LivePitch2D and trigger low-stamina sound chime!
  const handleTelemetryUpdate = useCallback(
    (telemetry: SimTelemetry) => {
      setLiveStamina(telemetry.playerStamina);
      setLiveCards(telemetry.playerCards);

      if (!running || minute >= matchEndMin || subsUsed >= maxSubsAllowed) return;
      const activeIds = liveLineupRef.current ?? liveLineupIds ?? state.tactics.slotPlayerIds;
      let shouldWarn = false;
      let shouldCrit = false;
      for (const pid of activeIds) {
        const player = userSquad.find((p) => p.id === pid);
        if (!player || player.position === 'GK') continue;
        const st = telemetry.playerStamina[pid];
        if (typeof st !== 'number') continue;
        if (st < 38 && !alertedCritIdsRef.current.has(pid)) {
          alertedCritIdsRef.current.add(pid);
          shouldCrit = true;
        } else if (st < 54 && !alertedWarnIdsRef.current.has(pid)) {
          alertedWarnIdsRef.current.add(pid);
          shouldWarn = true;
        }
      }
      if (shouldCrit) playStaminaAlertSound(true);
      else if (shouldWarn) playStaminaAlertSound(false);
    },
    [running, minute, matchEndMin, subsUsed, maxSubsAllowed, liveLineupIds, state.tactics.slotPlayerIds, userSquad],
  );

  const handleToggleSound = () => {
    const nextMuted = toggleSoundMuted();
    setSoundMuted(nextMuted);
    if (!nextMuted) {
      unlockMatchAudio();
      playUiClickSound('confirm');
    }
  };

  const handleHighlightFinished = useCallback(() => {
    setHighlightActive(false);
  }, []);

  const handleReplayLast = useCallback(() => {
    if (!hasHighlightToReplay || isReplaying) return;
    playUiClickSound('soft');
    preReplayRunningRef.current = running;
    setIsReplaying(true);
    setReplayTrigger((n) => n + 1);
  }, [hasHighlightToReplay, isReplaying, running]);

  const handleReplayDone = useCallback(() => {
    setIsReplaying(false);
    setRunning(preReplayRunningRef.current);
  }, []);

  // Visible commentary & scoreboard strictly hide highlights until the animation delivers them (unless FT!)
  const visibleEvents = useMemo(() => {
    if (!liveResult) return [];
    const ft = minute >= matchEndMin;
    return [...liveResult.events, ...extraEvents]
      .filter((e) => {
        if (e.minute > minute) return false;
        if (ft) return true;
        if (HIGHLIGHT_TYPES.has(e.type)) {
          return revealedKeys.has(getEventKey(e));
        }
        return true;
      })
      .sort((a, b) => b.minute - a.minute);
  }, [liveResult, extraEvents, minute, matchEndMin, revealedKeys]);

  const currentHomeGoals = useMemo(() => {
    if (!liveResult || !homeClub) return 0;
    const ft = minute >= matchEndMin;
    return liveResult.events.filter(
      (e) =>
        e.type === 'goal' &&
        e.teamId === homeClub.id &&
        e.minute <= minute &&
        (ft || revealedKeys.has(getEventKey(e))),
    ).length;
  }, [liveResult, homeClub, minute, matchEndMin, revealedKeys]);

  const currentAwayGoals = useMemo(() => {
    if (!liveResult || !awayClub) return 0;
    const ft = minute >= matchEndMin;
    return liveResult.events.filter(
      (e) =>
        e.type === 'goal' &&
        e.teamId === awayClub.id &&
        e.minute <= minute &&
        (ft || revealedKeys.has(getEventKey(e))),
    ).length;
  }, [liveResult, awayClub, minute, matchEndMin, revealedKeys]);

  const progressRatio = minute / matchEndMin;

  // Live 30-bucket Attacking Momentum timeline (each bar spans 3 match minutes: positive = home, negative = away)
  const momentumBars = useMemo(() => {
    if (!liveResult || !homeClub || !awayClub) return [] as Array<{ bucket: number; val: number }>;
    const possBias = (liveResult.stats.homePossession - 50) * 0.4;
    const shoutSign = userHome ? 1 : -1;
    const ft = minute >= matchEndMin;
    const bars: Array<{ bucket: number; val: number }> = [];
    for (let b = 0; b < 30; b++) {
      const startMin = b * 3 + 1;
      const endMin = startMin + 2;
      if (startMin > minute) {
        bars.push({ bucket: b, val: 0 });
        continue;
      }
      let score = possBias + Math.sin(b * 0.85 + homeClub.strength) * 10;
      for (const ev of liveResult.events) {
        if (ev.minute < startMin || ev.minute > endMin) continue;
        if (!ft && HIGHLIGHT_TYPES.has(ev.type) && !revealedKeys.has(getEventKey(ev))) continue;
        const dir = ev.teamId === homeClub.id ? 1 : ev.teamId === awayClub.id ? -1 : 0;
        if (ev.type === 'goal') score += dir * 34;
        else if (ev.type === 'woodwork') score += dir * 24;
        else if (ev.type === 'save') score += dir * 18;
        else if (ev.type === 'chance') score += dir * 12;
        else if (ev.type === 'yellow') score -= dir * 8;
        else if (ev.type === 'red') score -= dir * 22;
      }
      if (activeShoutEffect && startMin >= activeShoutEffect.minute && startMin <= activeShoutEffect.minute + 10) {
        score += shoutSign * activeShoutEffect.boost;
      }
      bars.push({ bucket: b, val: Math.max(-42, Math.min(42, score)) });
    }
    return bars;
  }, [liveResult, homeClub, awayClub, minute, revealedKeys, userHome, activeShoutEffect]);

  // Assistant Coach Live Substitution Suggestions
  const assistantSuggestions = useMemo(() => {
    if (!liveResult || minute >= matchEndMin || subsUsed >= maxSubsAllowed || bench.length === 0) return [];
    const injuredSet = new Set<string>(
      liveResult.events
        .filter((e) => e.type === 'injury' && e.teamId === userClub.id && e.minute <= minute && e.playerId)
        .map((e) => e.playerId!),
    );
    const workingBench = [...bench];
    const workingStarters = [...starters];
    const picks: Array<{ outPlayer: (typeof starters)[number]; inPlayer: (typeof bench)[number]; reason: string; st: number }> = [];
    const scoreDiff = currentHomeGoals === currentAwayGoals ? 0 : userHome ? currentHomeGoals - currentAwayGoals : currentAwayGoals - currentHomeGoals;
    const cardsMap: Record<string, 'yellow' | 'red' | null | undefined> = { ...liveCards };
    for (const ev of liveResult.events) {
      if (ev.teamId === userClub.id && ev.minute <= minute && ev.playerId) {
        if (ev.type === 'red') cardsMap[ev.playerId] = 'red';
        else if (ev.type === 'yellow' && cardsMap[ev.playerId] !== 'red') cardsMap[ev.playerId] = 'yellow';
      }
    }

    for (let i = 0; i < 2 && subsUsed + i < maxSubsAllowed; i++) {
      const target = getAutoSubTargetForMinute(minute, Boolean(liveResult.wentToExtraTime));
      const pick = pickSmartAutoSub({
        starters: workingStarters,
        bench: workingBench,
        minute,
        staminaById: liveStamina,
        cardsById: cardsMap,
        injuredIds: injuredSet,
        ratingsById: liveResult.playerRatings,
        scoreDiff,
        subsUsed: subsUsed + i,
        maxSubs: maxSubsAllowed,
        forceWindowSub: i === 0 && subsUsed < target,
      });
      if (!pick) break;
      picks.push({
        outPlayer: pick.outPlayer,
        inPlayer: pick.inPlayer,
        reason: pick.reason,
        st: Math.round(liveStamina[pick.outPlayer.id] ?? pick.outPlayer.fitness),
      });
      const outIdx = workingStarters.findIndex((p) => p.id === pick.outPlayer.id);
      if (outIdx !== -1) workingStarters.splice(outIdx, 1);
      const bIdx = workingBench.findIndex((b) => b.id === pick.inPlayer.id);
      if (bIdx !== -1) workingBench.splice(bIdx, 1);
    }
    return picks;
  }, [liveResult, minute, matchEndMin, subsUsed, maxSubsAllowed, bench, starters, liveStamina, liveCards, userClub.id, currentHomeGoals, currentAwayGoals, userHome]);

  // Group goal scorers cleanly for FT scoreboard strip
  const goalScorerSummary = useMemo(() => {
    if (!liveResult || !homeClub || !awayClub) return { home: [] as string[], away: [] as string[] };
    const formatSide = (clubId: string) => {
      const goals = liveResult.events
        .filter((e) => e.type === 'goal' && e.teamId === clubId)
        .sort((a, b) => a.minute - b.minute);
      const grouped = new Map<string, string[]>();
      for (const g of goals) {
        const name = (g.playerName ?? 'Own Goal').split(' ').slice(-1)[0];
        const tag = /penalt/i.test(g.description) ? `${g.minute}' (P)` : `${g.minute}'`;
        const arr = grouped.get(name) ?? [];
        arr.push(tag);
        grouped.set(name, arr);
      }
      return Array.from(grouped.entries()).map(([name, mins]) => `${name} ${mins.join(', ')}`);
    };
    return {
      home: formatSide(homeClub.id),
      away: formatSide(awayClub.id),
    };
  }, [liveResult, homeClub, awayClub]);

  const handleStartLive = (options?: { bypassGate?: boolean }) => {
    if (!options?.bypassGate && !autoSquadSelection && !lineupReport.ok) {
      setPendingGateAction('live');
      setLineupGateOpen(true);
      return;
    }
    const chosenTalk = effectivePreTalk;
    const res = activeCupSelection && onGenerateCupMatch
      ? onGenerateCupMatch(activeCupSelection.cup.id, activeCupSelection.tie.id, chosenTalk, options?.bypassGate, { autoSubsInSim: false })
      : onGenerateMatch(chosenTalk, options?.bypassGate, { autoSubsInSim: false });
    if (!res) return;
    unlockMatchAudio();
    playWhistleSound('kickoff');
    halftimeTalkDoneRef.current = false;
    setHalftimeModalOpen(false);
    alertedWarnIdsRef.current = new Set();
    alertedCritIdsRef.current = new Set();
    lastAutoSubMinRef.current = -1;
    subOutMinRef.current = {};
    subInMinRef.current = {};
    setLastShoutMin(-99);
    setActiveShoutEffect(null);
    fullTimeWhistlePlayedRef.current = false;
    const initialStamina = Object.fromEntries(userSquad.map((p) => [p.id, p.fitness]));
    const simUserLineup = res.homeClubId === userClub.id ? res.homeLineupIds : res.awayLineupIds;
    const initialLineup = simUserLineup && simUserLineup.length > 0 ? [...simUserLineup] : [...state.tactics.slotPlayerIds];
    const initialExtra: MatchEvent[] = chosenTalk
      ? [
          {
            minute: 1,
            type: 'tactic',
            teamId: userClub.id,
            description: `Pre-Match Talk (${assistantHandlesPepTalks && !selectedPreTalkId ? 'Assistant · ' : ''}${chosenTalk.tone}): ${chosenTalk.reactionTitle} — ${chosenTalk.reactionBody}`,
            zone: 50,
          },
        ]
      : [];
    const initialReaction = chosenTalk
      ? {
          title: chosenTalk.reactionTitle,
          body: chosenTalk.reactionBody,
          tone: chosenTalk.tone,
          mood: chosenTalk.reactionMood,
        }
      : null;
    const cupKey = activeCupSelection ? `${activeCupSelection.cup.id}:${activeCupSelection.tie.id}` : null;
    setLiveStamina(initialStamina);
    setLiveCards({});
    setLiveResult(res);
    liveLineupRef.current = initialLineup;
    setLiveLineupIds(initialLineup);
    setExtraEvents(initialExtra);
    if (chosenTalk) {
      setPendingPepTalk({ id: pepTalkSeqRef.current++, team: userHome ? 'home' : 'away', talk: chosenTalk });
      onApplyPepTalkMorale?.(chosenTalk.moraleDelta, chosenTalk.tone, `pre-${res.fixtureId}`);
    }
    setPepTalkReaction(initialReaction);
    setSubsUsed(0);
    setMinute(1);
    setCommitted(false);
    setPendingHighlightEvent(null);
    setHighlightActive(false);
    setHasHighlightToReplay(false);
    setHasGoalToReplay(false);
    setBroadcastBanner(null);
    setIsReplaying(false);
    setRevealedKeys(new Set());
    playedHighlightKeysRef.current = new Set();
    restoredFixtureRef.current = res.fixtureId;
    const kickoffSnapshot: ActiveMatchSnapshot = {
      result: res,
      minute: 1,
      speedMode,
      liveLineupIds: initialLineup,
      liveStamina: initialStamina,
      liveCards: {},
      extraEvents: initialExtra,
      subsUsed: 0,
      subOutMin: {},
      subInMin: {},
      revealedKeys: [],
      playedHighlightKeys: [],
      halftimeTalkDone: false,
      pepTalkReaction: initialReaction,
      cupKey,
      clubId: state.userClubId,
      season: state.season,
      week: state.week,
    };
    latestSnapshotRef.current = kickoffSnapshot;
    onSaveActiveMatch?.(kickoffSnapshot);
    setRunning(true);
    startStadiumAmbience(0.22);
  };

  const handleDeliverHalftimeTalk = (talk: PepTalkOption) => {
    if (!liveResult || !homeClub || !awayClub) return;
    playUiClickSound('confirm');
    const updated = applyHalftimePepTalkToResult({
      currentResult: liveResult,
      homeClub,
      awayClub,
      players: state.players,
      userClubId: state.userClubId,
      tactics: state.tactics,
      tacticalFamiliarity,
      talk,
      activeLineupIds: liveLineupIds ?? state.tactics.slotPlayerIds,
    });
    const nextReaction = {
      title: `Halftime: ${talk.reactionTitle}`,
      body: talk.reactionBody,
      tone: talk.tone,
      mood: talk.reactionMood,
    };
    const htEvent: MatchEvent = {
      minute: 45,
      type: 'tactic',
      teamId: userClub.id,
      description: `HT Talk (${talk.tone}): "${talk.label}" — ${talk.reactionTitle}`,
      zone: 50,
    };
    const nextExtra = [...extraEvents, htEvent];
    setLiveResult(updated);
    setPendingPepTalk({ id: pepTalkSeqRef.current++, team: userHome ? 'home' : 'away', talk });
    onApplyPepTalkMorale?.(talk.moraleDelta, talk.tone, `ht-${liveResult.fixtureId}`);
    setPepTalkReaction(nextReaction);
    setExtraEvents(nextExtra);
    onSaveActiveMatch?.({
      result: updated,
      minute: 46,
      speedMode,
      liveLineupIds: liveLineupIds ?? [...state.tactics.slotPlayerIds],
      liveStamina,
      liveCards,
      extraEvents: nextExtra,
      subsUsed,
      subOutMin: { ...subOutMinRef.current },
      subInMin: { ...subInMinRef.current },
      revealedKeys: Array.from(revealedKeys),
      playedHighlightKeys: Array.from(playedHighlightKeysRef.current),
      halftimeTalkDone: true,
      pepTalkReaction: nextReaction,
      cupKey: selectedCupKey,
      clubId: state.userClubId,
      season: state.season,
      week: state.week,
    });
    setHalftimeModalOpen(false);
    setMinute(46);
    setRunning(true);
  };

  const executeRemainingAutoSubsToEnd = (
    res: MatchResult,
    startMinute: number,
    baseLineupIds: string[],
    baseExtra: MatchEvent[],
    baseSubsUsed: number,
    baseStamina: Record<string, number>,
  ) => {
    const endMin = res.wentToExtraTime ? 120 : 90;
    const maxSubs = getMaxSubsAllowed(Boolean(res.wentToExtraTime));
    if (!autoSubsEnabled || baseSubsUsed >= maxSubs) {
      return {
        lineupIds: baseLineupIds,
        extra: baseExtra,
        subsUsed: baseSubsUsed,
        stamina: baseStamina,
      };
    }

    const nextLineup = [...baseLineupIds];
    const nextExtra = [...baseExtra];
    const nextStamina = { ...baseStamina };
    let nextSubsUsed = baseSubsUsed;
    const nextOut = { ...subOutMinRef.current };
    const nextIn = { ...subInMinRef.current };
    const usedIds = new Set<string>([...nextLineup, ...Object.keys(nextOut), ...Object.keys(nextIn)]);
    const availablePool = userSquad.filter(
      (p) => !usedIds.has(p.id) && !p.injury && !(p.suspendedMatches && p.suspendedMatches > 0),
    );
    const workingBench: typeof availablePool = [];
    const seen = new Set<string>();
    for (const bid of state.tactics.benchPlayerIds ?? []) {
      const f = availablePool.find((p) => p.id === bid);
      if (f && !seen.has(f.id)) {
        workingBench.push(f);
        seen.add(f.id);
      }
    }
    for (const p of [...availablePool].sort((a, b) => b.overall - a.overall)) {
      if (workingBench.length >= 9) break;
      if (!seen.has(p.id)) {
        workingBench.push(p);
        seen.add(p.id);
      }
    }

    const cardsMap: Record<string, 'yellow' | 'red' | null | undefined> = { ...liveCards };
    for (const ev of res.events) {
      if (ev.teamId === userClub.id && ev.playerId) {
        if (ev.type === 'red') cardsMap[ev.playerId] = 'red';
        else if (ev.type === 'yellow' && cardsMap[ev.playerId] !== 'red') cardsMap[ev.playerId] = 'yellow';
      }
    }
    const injuredSet = new Set<string>(
      res.events
        .filter((e) => e.type === 'injury' && e.teamId === userClub.id && e.playerId)
        .map((e) => e.playerId!),
    );
    const windows = res.wentToExtraTime ? [60, 68, 74, 80, 84, 102] : [60, 68, 74, 80, 84];
    for (const wMin of windows) {
      if (nextSubsUsed >= maxSubs) break;
      const effMin = Math.max(startMinute, wMin);
      if (effMin >= endMin) continue;
      const target = getAutoSubTargetForMinute(effMin, Boolean(res.wentToExtraTime));
      if (nextSubsUsed >= target && !nextLineup.some((id) => injuredSet.has(id))) continue;
      const onPitchPlayers = nextLineup
        .map((id) => userSquad.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
      const userGoalsAt = res.events.filter((e) => e.type === 'goal' && e.teamId === userClub.id && e.minute <= effMin).length;
      const oppGoalsAt = res.events.filter((e) => e.type === 'goal' && e.teamId !== userClub.id && e.minute <= effMin).length;
      const pick = pickSmartAutoSub({
        starters: onPitchPlayers,
        bench: workingBench,
        minute: effMin,
        staminaById: nextStamina,
        cardsById: cardsMap,
        injuredIds: injuredSet,
        ratingsById: res.playerRatings,
        scoreDiff: userGoalsAt - oppGoalsAt,
        subsUsed: nextSubsUsed,
        maxSubs,
        forceWindowSub: true,
      });
      if (!pick) break;
      const outIdx = nextLineup.indexOf(pick.outPlayer.id);
      if (outIdx === -1) continue;
      nextLineup[outIdx] = pick.inPlayer.id;
      const bIdx = workingBench.findIndex((b) => b.id === pick.inPlayer.id);
      if (bIdx !== -1) workingBench.splice(bIdx, 1);
      nextOut[pick.outPlayer.id] = effMin;
      nextIn[pick.inPlayer.id] = effMin;
      nextStamina[pick.inPlayer.id] = Math.max(55, Math.min(100, Math.round(pick.inPlayer.fitness)));
      nextSubsUsed++;
      nextExtra.push({
        minute: effMin,
        type: 'sub',
        teamId: userClub.id,
        playerId: pick.inPlayer.id,
        playerName: pick.inPlayer.name,
        description: `Auto-Sub (${effMin}'): ${pick.inPlayer.name} ON for ${pick.outPlayer.name} — ${pick.reason}.`,
        zone: 50,
      });
    }

    subOutMinRef.current = nextOut;
    subInMinRef.current = nextIn;
    liveLineupRef.current = nextLineup;
    return { lineupIds: nextLineup, extra: nextExtra, subsUsed: nextSubsUsed, stamina: nextStamina };
  };

  const handleInstantSim = (options?: { bypassGate?: boolean }) => {
    if (!liveResult && !options?.bypassGate && !autoSquadSelection && !lineupReport.ok) {
      setPendingGateAction('instant');
      setLineupGateOpen(true);
      return;
    }
    const wasLive = Boolean(liveResult);
    const res = liveResult ?? (
      activeCupSelection && onGenerateCupMatch
        ? onGenerateCupMatch(activeCupSelection.cup.id, activeCupSelection.tie.id, effectivePreTalk, options?.bypassGate, { autoSubsInSim: autoSubsEnabled })
        : onGenerateMatch(effectivePreTalk, options?.bypassGate, { autoSubsInSim: autoSubsEnabled })
    );
    if (!res) return;
    if (effectivePreTalk && !wasLive) {
      onApplyPepTalkMorale?.(effectivePreTalk.moraleDelta, effectivePreTalk.tone, `pre-${res.fixtureId}`);
    }
    const endMin = res.wentToExtraTime ? 120 : 90;
    const simUserLineup = res.homeClubId === userClub.id ? res.homeLineupIds : res.awayLineupIds;
    let nextLineup = wasLive
      ? (liveLineupRef.current ?? liveLineupIds ?? [...state.tactics.slotPlayerIds])
      : simUserLineup && simUserLineup.length > 0
        ? [...simUserLineup]
        : [...state.tactics.slotPlayerIds];
    let nextExtra = extraEvents;
    let nextSubsUsed = subsUsed;
    let nextStamina = liveStamina;

    if (!wasLive) {
      subOutMinRef.current = {};
      subInMinRef.current = {};
      lastAutoSubMinRef.current = -1;
      const simSubs = res.events.filter((e) => e.teamId === userClub.id && e.type === 'sub');
      nextSubsUsed = simSubs.length;
      if (res.liveLineupIds && res.liveLineupIds.length > 0) {
        nextLineup = [...res.liveLineupIds];
      }
      if (res.liveStaminaByPlayer && Object.keys(res.liveStaminaByPlayer).length > 0) {
        nextStamina = { ...res.liveStaminaByPlayer };
      }
      liveLineupRef.current = nextLineup;
      setLiveLineupIds(nextLineup);
      setSubsUsed(nextSubsUsed);
      setLiveStamina(nextStamina);
      setLastShoutMin(-99);
      setActiveShoutEffect(null);
    } else {
      const done = executeRemainingAutoSubsToEnd(res, minute, nextLineup, nextExtra, nextSubsUsed, nextStamina);
      nextLineup = done.lineupIds;
      nextExtra = done.extra;
      nextSubsUsed = done.subsUsed;
      nextStamina = done.stamina;
      setLiveLineupIds(nextLineup);
      setExtraEvents(nextExtra);
      setSubsUsed(nextSubsUsed);
      setLiveStamina(nextStamina);
    }

    unlockMatchAudio();
    halftimeTalkDoneRef.current = true;
    setHalftimeModalOpen(false);
    fullTimeWhistlePlayedRef.current = true;
    stopStadiumAmbience();
    playWhistleSound('fulltime');
    setLiveResult(res);
    setMinute(endMin);
    setRunning(false);
    setPendingHighlightEvent(null);
    setHighlightActive(false);
    setIsReplaying(false);
    setCommitted(false);
    const allKeys = new Set(res.events.map(getEventKey));
    setRevealedKeys(allKeys);
    restoredFixtureRef.current = res.fixtureId;
    onSaveActiveMatch?.({
      result: res,
      minute: endMin,
      speedMode,
      liveLineupIds: nextLineup,
      liveStamina: nextStamina,
      liveCards,
      extraEvents: nextExtra,
      subsUsed: nextSubsUsed,
      subOutMin: { ...subOutMinRef.current },
      subInMin: { ...subInMinRef.current },
      revealedKeys: Array.from(allKeys),
      playedHighlightKeys: Array.from(playedHighlightKeysRef.current),
      halftimeTalkDone: true,
      pepTalkReaction,
      cupKey: activeCupSelection ? `${activeCupSelection.cup.id}:${activeCupSelection.tie.id}` : selectedCupKey,
      clubId: state.userClubId,
      season: state.season,
      week: state.week,
    });
  };

  const handleSkipToFT = () => {
    if (!liveResult) return;
    const endMin = liveResult.wentToExtraTime ? 120 : 90;
    const done = executeRemainingAutoSubsToEnd(
      liveResult,
      minute,
      liveLineupRef.current ?? liveLineupIds ?? [...state.tactics.slotPlayerIds],
      extraEvents,
      subsUsed,
      liveStamina,
    );
    halftimeTalkDoneRef.current = true;
    setHalftimeModalOpen(false);
    stopStadiumAmbience();
    const allKeys = new Set(liveResult.events.map(getEventKey));
    setLiveLineupIds(done.lineupIds);
    setExtraEvents(done.extra);
    setSubsUsed(done.subsUsed);
    setLiveStamina(done.stamina);
    setMinute(endMin);
    setRunning(false);
    setPendingHighlightEvent(null);
    setHighlightActive(false);
    setBroadcastBanner(null);
    setIsReplaying(false);
    setRevealedKeys(allKeys);
    onSaveActiveMatch?.({
      result: liveResult,
      minute: endMin,
      speedMode,
      liveLineupIds: done.lineupIds,
      liveStamina: done.stamina,
      liveCards,
      extraEvents: done.extra,
      subsUsed: done.subsUsed,
      subOutMin: { ...subOutMinRef.current },
      subInMin: { ...subInMinRef.current },
      revealedKeys: Array.from(allKeys),
      playedHighlightKeys: Array.from(playedHighlightKeysRef.current),
      halftimeTalkDone: true,
      pepTalkReaction,
      cupKey: selectedCupKey,
      clubId: state.userClubId,
      season: state.season,
      week: state.week,
    });
  };

  const handleFinishAndContinue = () => {
    if (!liveResult || committed) return;
    playUiClickSound('confirm');
    stopStadiumAmbience();
    setCommitted(true);
    const maxMins = liveResult.wentToExtraTime ? 120 : 90;
    const userClubIdsSet = new Set(state.players.filter((p) => p.clubId === userClub.id).map((p) => p.id));
    const simUserLineup = liveResult.homeClubId === userClub.id ? liveResult.homeLineupIds : liveResult.awayLineupIds;
    const baseStarters =
      simUserLineup && simUserLineup.length > 0 ? simUserLineup : state.tactics.slotPlayerIds;
    const liveMinutesByPlayer: Record<string, number> = {};
    const playedIds = new Set<string>(baseStarters.filter((id) => id && userClubIdsSet.has(id)));
    for (const id of liveLineupRef.current ?? liveLineupIds ?? []) {
      if (id && userClubIdsSet.has(id)) playedIds.add(id);
    }
    for (const pid of Object.keys(subInMinRef.current)) {
      if (userClubIdsSet.has(pid)) playedIds.add(pid);
    }
    for (const pid of Object.keys(subOutMinRef.current)) {
      if (userClubIdsSet.has(pid)) playedIds.add(pid);
    }
    for (const ev of extraEvents) {
      if (ev.teamId === userClub.id && ev.type === 'sub' && ev.playerId && userClubIdsSet.has(ev.playerId)) {
        playedIds.add(ev.playerId);
      }
    }
    for (const ev of liveResult.events) {
      if (ev.teamId !== userClub.id) continue;
      if (
        (ev.type === 'goal' || ev.type === 'yellow' || ev.type === 'red' || ev.type === 'injury' || ev.type === 'sub') &&
        ev.playerId &&
        userClubIdsSet.has(ev.playerId)
      ) {
        playedIds.add(ev.playerId);
      }
      if (ev.type === 'goal' && ev.assistId && userClubIdsSet.has(ev.assistId)) {
        playedIds.add(ev.assistId);
      }
    }
    for (const pid of Object.keys(liveResult.playerRatings ?? {})) {
      if (userClubIdsSet.has(pid)) playedIds.add(pid);
    }
    const hasLiveSubRecords =
      Object.keys(subOutMinRef.current).length > 0 || Object.keys(subInMinRef.current).length > 0;
    let finalLineupIds: string[];
    let finalMinutesByPlayer: Record<string, number>;

    if (!hasLiveSubRecords && liveResult.liveMinutesByPlayer && Object.keys(liveResult.liveMinutesByPlayer).length > 0) {
      // Preserve exact Instant Sim minutes & participants generated by simulateMatchFull
      finalMinutesByPlayer = { ...liveResult.liveMinutesByPlayer };
      const merged = new Set<string>([
        ...(liveResult.liveLineupIds ?? []),
        ...Object.keys(finalMinutesByPlayer),
      ]);
      for (const pid of playedIds) merged.add(pid);
      finalLineupIds = Array.from(merged);
    } else {
      for (const pid of playedIds) {
        const enterMin = subInMinRef.current[pid] ?? 0;
        const exitMin = subOutMinRef.current[pid] ?? maxMins;
        liveMinutesByPlayer[pid] = Math.max(1, Math.min(maxMins, exitMin - enterMin));
      }
      finalLineupIds = Array.from(playedIds);
      finalMinutesByPlayer = liveMinutesByPlayer;
    }
    const enrichedResult: MatchResult = {
      ...liveResult,
      events: [...liveResult.events, ...extraEvents.filter((e) => e.type === 'sub')].sort((a, b) => a.minute - b.minute),
      liveLineupIds: finalLineupIds,
      liveMinutesByPlayer: finalMinutesByPlayer,
      liveStaminaByPlayer: Object.keys(liveStamina).length > 0 ? { ...liveStamina } : liveResult.liveStaminaByPlayer,
    };
    if (enrichedResult.competitionType === 'cup' && onCommitCupMatch) {
      onCommitCupMatch(enrichedResult);
      setSelectedCupKey(null);
    } else {
      onCommitMatch(enrichedResult);
    }
    subOutMinRef.current = {};
    subInMinRef.current = {};
    liveLineupRef.current = null;
    restoredFixtureRef.current = null;
    latestSnapshotRef.current = null;
    onSaveActiveMatch?.(null);
    setLiveResult(null);
    setLiveLineupIds(null);
    setMinute(0);
    setExtraEvents([]);
    setPendingHighlightEvent(null);
    setHighlightActive(false);
    setHasHighlightToReplay(false);
    setHasGoalToReplay(false);
    setBroadcastBanner(null);
    setIsReplaying(false);
    setRevealedKeys(new Set());
    setSelectedPreTalkId('');
    setPepTalkReaction(null);
    setHalftimeModalOpen(false);
    halftimeTalkDoneRef.current = false;
    setLastShoutMin(-99);
    setActiveShoutEffect(null);
    playedHighlightKeysRef.current = new Set();
    alertedWarnIdsRef.current = new Set();
    alertedCritIdsRef.current = new Set();
    fullTimeWhistlePlayedRef.current = false;
  };

  const handleMakeSub = (
    overrideOutId?: string,
    overrideInId?: string,
    options?: { isAuto?: boolean; reason?: string; minuteOverride?: number },
  ) => {
    const outId = overrideOutId ?? subOutId;
    const inId = overrideInId ?? subInId;
    if (!outId || !inId || subsUsed >= maxSubsAllowed) return;
    if (liveCards[outId] === 'red' || subOutMinRef.current[inId] || subInMinRef.current[inId] !== undefined) return;
    const pOut = userSquad.find((p) => p.id === outId);
    const pIn = userSquad.find((p) => p.id === inId);
    if (!pOut || !pIn) return;
    playSubSound();
    const subMinute = Math.max(1, Math.min(matchEndMin - 1, options?.minuteOverride ?? minute));
    subOutMinRef.current[outId] = subMinute;
    if (subInMinRef.current[inId] === undefined) {
      subInMinRef.current[inId] = subMinute;
    }
    const nextSubsUsed = subsUsed + 1;
    const baseLineup = liveLineupRef.current ?? liveLineupIds ?? [...state.tactics.slotPlayerIds];
    const nextLineup = baseLineup.map((id) => (id === outId ? inId : id));
    liveLineupRef.current = nextLineup;
    const subFreshness = Math.max(55, Math.min(100, Math.round(pIn.fitness)));
    const nextStamina = { ...liveStamina, [inId]: subFreshness };
    const outStam = Math.round(liveStamina[outId] ?? pOut.fitness);
    const reasonText = options?.reason ?? `${outStam}% stamina`;
    const isAuto = Boolean(options?.isAuto);
    const outShort = pOut.name.split(' ').slice(-1)[0];
    const inShort = pIn.name.split(' ').slice(-1)[0];
    const subEv: MatchEvent = {
      minute: subMinute,
      type: 'sub',
      teamId: userClub.id,
      playerId: pIn.id,
      playerName: pIn.name,
      description: isAuto
        ? `Auto-Sub (${subMinute}'): ${pIn.name} ON for ${pOut.name} — ${reasonText}.`
        : `Substitution (${subMinute}'): ${pIn.name} replaces ${pOut.name} (${reasonText}).`,
      zone: 50,
    };
    showBroadcastBanner(
      {
        tag: isAuto ? 'AUTO-SUB' : 'SUB',
        title: `${inShort} ON for ${outShort} (${subMinute}')`,
        subtitle: isAuto ? `Assistant Manager · ${reasonText}` : `${pIn.position} replaces ${pOut.position}`,
        tone: 'sub',
      },
      3200,
    );
    const nextExtra = [...extraEvents, subEv];
    setSubsUsed(nextSubsUsed);
    setLiveLineupIds(nextLineup);
    setLiveStamina(nextStamina);
    alertedWarnIdsRef.current.delete(outId);
    alertedCritIdsRef.current.delete(outId);
    setExtraEvents(nextExtra);
    if (liveResult) {
      onSaveActiveMatch?.({
        result: liveResult,
        minute,
        speedMode,
        liveLineupIds: nextLineup,
        liveStamina: nextStamina,
        liveCards,
        extraEvents: nextExtra,
        subsUsed: nextSubsUsed,
        subOutMin: { ...subOutMinRef.current },
        subInMin: { ...subInMinRef.current },
        revealedKeys: Array.from(revealedKeys),
        playedHighlightKeys: Array.from(playedHighlightKeysRef.current),
        halftimeTalkDone: halftimeTalkDoneRef.current,
        pepTalkReaction,
        cupKey: selectedCupKey,
        clubId: state.userClubId,
        season: state.season,
        week: state.week,
      });
    }
    setSubOutId('');
    setSubInId('');
  };

  // Automatic Substitutions across Live 2D & Key Highlights using crossed-threshold windows
  // (never exact-minute equality!) plus immediate injury & booked-player protection.
  useEffect(() => {
    if (!autoSubsEnabled || !running || !liveResult || minute >= matchEndMin || subsUsed >= maxSubsAllowed) return;
    if (bench.length === 0) return;

    const activeIds = liveLineupRef.current ?? liveLineupIds ?? state.tactics.slotPlayerIds;
    const onPitchPlayers = activeIds
      .map((id) => userSquad.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    const injuredSet = new Set<string>(
      liveResult.events
        .filter((e) => e.type === 'injury' && e.teamId === userClub.id && e.minute <= minute && e.playerId)
        .map((e) => e.playerId!),
    );
    const hasInjuredOnPitch = onPitchPlayers.some((p) => injuredSet.has(p.id) && liveCards[p.id] !== 'red');
    const targetForMinute = getAutoSubTargetForMinute(minute, Boolean(liveResult.wentToExtraTime));
    const owedWindowSub = subsUsed < targetForMinute;

    // Allow immediate injury subs anytime; space routine window subs gently across playback
    if (!hasInjuredOnPitch) {
      if (lastAutoSubMinRef.current === minute) return;
      if (owedWindowSub && lastAutoSubMinRef.current > 0 && minute - lastAutoSubMinRef.current < 2) return;
      if (!owedWindowSub && lastAutoSubMinRef.current > 0 && minute - lastAutoSubMinRef.current < 3) return;
    }

    const cardsMap: Record<string, 'yellow' | 'red' | null | undefined> = { ...liveCards };
    for (const ev of liveResult.events) {
      if (ev.teamId === userClub.id && ev.minute <= minute && ev.playerId) {
        if (ev.type === 'red') cardsMap[ev.playerId] = 'red';
        else if (ev.type === 'yellow' && cardsMap[ev.playerId] !== 'red') cardsMap[ev.playerId] = 'yellow';
      }
    }
    const scoreDiff = currentHomeGoals === currentAwayGoals ? 0 : userHome ? currentHomeGoals - currentAwayGoals : currentAwayGoals - currentHomeGoals;

    const pick = pickSmartAutoSub({
      starters: onPitchPlayers,
      bench,
      minute,
      staminaById: liveStamina,
      cardsById: cardsMap,
      injuredIds: injuredSet,
      ratingsById: liveResult.playerRatings,
      scoreDiff,
      subsUsed,
      maxSubs: maxSubsAllowed,
      forceWindowSub: owedWindowSub,
    });
    if (!pick) return;

    lastAutoSubMinRef.current = minute;
    handleMakeSub(pick.outPlayer.id, pick.inPlayer.id, { isAuto: true, reason: pick.reason });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSubsEnabled, running, liveResult, minute, matchEndMin, subsUsed, maxSubsAllowed, bench, liveStamina, liveCards, liveLineupIds]);

  const handleTouchlineTactic = <K extends keyof TacticsConfig>(key: K, value: TacticsConfig[K]) => {
    onUpdateTacticField(key, value);
    if (liveResult && minute > 0 && minute < 90) {
      const labelMap: Record<string, string> = {
        mentality: 'mentality',
        passing: 'build-up',
        defensiveLine: 'defensive line',
        pressing: 'pressing',
        width: 'width',
        tempo: 'tempo',
        transition: 'transition',
      };
      setExtraEvents((prev) => [
        ...prev,
        {
          minute,
          type: 'tactic',
          teamId: userClub.id,
          description: `Touchline tweak: ${userClub.name} adjusts ${labelMap[String(key)] ?? String(key)} to ${String(value)}.`,
          zone: 50,
        },
      ]);
    }
  };

  const shoutCooldownRemaining = Math.max(0, lastShoutMin + SHOUT_COOLDOWN_MINS - minute);
  const handleTouchlineShout = (shout: TouchlineShout) => {
    if (!liveResult || !homeClub || !awayClub || minute <= 0 || minute >= 90 || shoutCooldownRemaining > 0) return;
    playUiClickSound('confirm');
    const updatedResult = applyTouchlineShoutToResult({
      currentResult: liveResult,
      currentMinute: minute,
      homeClub,
      awayClub,
      players: state.players,
      userClubId: state.userClubId,
      tactics: state.tactics,
      tacticalFamiliarity,
      activeLineupIds: liveLineupIds ?? state.tactics.slotPlayerIds,
      shout: {
        id: shout.id,
        label: shout.label,
        attackMult: shout.attackMult,
        defenseMult: shout.defenseMult,
        foulMult: shout.foulMult,
        possShift: shout.possShift,
      },
    });
    const nextReaction = {
      title: `Shout: ${shout.label} — ${shout.reactionTitle}`,
      body: `${shout.reactionBody} (${shout.effectTag})`,
      tone: 'Touchline',
      mood: shout.mood,
    };
    setLiveResult(updatedResult);
    setLastShoutMin(minute);
    setActiveShoutEffect({ minute, boost: shout.momentumBoost, label: shout.label });
    setPepTalkReaction(nextReaction);
    const ev: MatchEvent = {
      minute,
      type: 'tactic',
      teamId: userClub.id,
      description: shout.commentary,
      zone: 50,
    };
    const nextExtra = [...extraEvents, ev];
    setExtraEvents(nextExtra);
    onSaveActiveMatch?.({
      result: updatedResult,
      minute,
      speedMode,
      liveLineupIds: liveLineupIds ?? [...state.tactics.slotPlayerIds],
      liveStamina,
      liveCards,
      extraEvents: nextExtra,
      subsUsed,
      subOutMin: { ...subOutMinRef.current },
      subInMin: { ...subInMinRef.current },
      revealedKeys: Array.from(revealedKeys),
      playedHighlightKeys: Array.from(playedHighlightKeysRef.current),
      halftimeTalkDone: halftimeTalkDoneRef.current,
      pepTalkReaction: nextReaction,
      cupKey: selectedCupKey,
      clubId: state.userClubId,
      season: state.season,
      week: state.week,
    });
  };

  if (state.phase === 'season-end') {
    return (
      <SeasonReviewView
        state={state}
        onNavigate={onNavigate}
        onAdvanceNextSeason={onAdvanceNextSeason}
      />
    );
  }

  // Pre-match screen
  if (!liveResult) {
    return (
      <div className="space-y-6">
        <div>
          <div className="text-xs text-zinc-400">
            Matchweek {state.week} · {getWeekDateLabel(state.season, state.week)}
          </div>
          <h1 className="mt-0.5 font-display text-3xl font-bold tracking-wide text-zinc-100">Matchday</h1>
        </div>

        {/* Fixture Switcher when Champions League / European / Domestic Cup tie is due */}
        {pendingCupTies.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5">
            <span className="flex items-center gap-1.5 px-1.5 text-[11px] font-semibold text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
              Fixtures Ready:
            </span>
            {pendingCupTies.map((item) => {
              const key = `${item.cup.id}:${item.tie.id}`;
              const oppId = item.tie.homeClubId === userClub.id ? item.tie.awayClubId : item.tie.homeClubId;
              const oppName = state.clubs.find((c) => c.id === oppId)?.shortName ?? 'Opponent';
              const active = activeCupSelection?.tie.id === item.tie.id;
              return (
                <button
                  key={key}
                  onClick={() => setSelectedCupKey(key)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                      : 'border-zinc-700 bg-[#0d141c] text-zinc-300 hover:border-amber-500/50'
                  }`}
                >
                  {item.cup.shortName} · {getCupTieStageLabel(item.tie, item.cup)} vs {oppName}
                </button>
              );
            })}
            {leagueFixture && (
              <button
                onClick={() => setSelectedCupKey('league')}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  !activeCupSelection
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-zinc-700 bg-[#0d141c] text-zinc-300 hover:border-emerald-500/50'
                }`}
              >
                League · Week {state.week} vs{' '}
                {state.clubs.find((c) => c.id === (leagueFixture.homeClubId === userClub.id ? leagueFixture.awayClubId : leagueFixture.homeClubId))?.shortName ?? 'Opponent'}
              </button>
            )}
          </div>
        )}

        <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
          <MediaFrame
            src={stadiumNightHeroImg}
            alt="Matchday stadium"
            className="min-h-[188px]"
            overlayClassName="bg-gradient-to-t from-[#0b0f14]/95 via-[#0b0f14]/75 to-[#0b0f14]/45"
          >
            <div className="relative z-10 flex h-full flex-col items-center justify-center p-5 sm:p-6 text-center">
              {activeCupSelection && (
                <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                    <Trophy className="h-3 w-3" />
                    {activeCupSelection.cup.name} · {getCupTieStageLabel(activeCupSelection.tie, activeCupSelection.cup)}
                  </div>
                  {activeCupSelection.tie.leg === 2 &&
                    activeCupSelection.tie.priorAggHome !== undefined &&
                    activeCupSelection.tie.priorAggAway !== undefined && (
                      <div className="inline-flex items-center rounded border border-sky-400/50 bg-sky-950/75 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-200">
                        Entering Agg: {homeClub?.shortName ?? 'H'} {activeCupSelection.tie.priorAggHome}–{activeCupSelection.tie.priorAggAway} {awayClub?.shortName ?? 'A'} (No away goals)
                      </div>
                    )}
                </div>
              )}
              {activeDerby && (
                <div className="mb-2 inline-flex items-center gap-1.5 rounded border border-rose-500/60 bg-rose-950/70 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-200">
                  <Flame className="h-3 w-3 text-rose-400" />
                  {activeDerby.intensity} Derby · {activeDerby.name}
                </div>
              )}
              <div className="text-xs text-zinc-300">
                {activeCupSelection?.tie.isNeutralVenue
                  ? `${formatCupVenueLabel(activeCupSelection.tie, activeCupSelection.cup) ?? 'Final Host Stadium'} · Single-Match Final`
                  : `${userHome ? userClub.stadiumName : oppClub?.stadiumName} · ${userHome ? 'Home Fixture' : 'Away Fixture'}`}
              </div>
              {activeDerby && (
                <div className="mt-1 text-[11px] text-rose-200/85 max-w-md">{activeDerby.tagline}</div>
              )}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-6 md:gap-12">
                <div className="flex flex-col items-center gap-2">
                  <ClubCrest club={homeClub} size="xl" />
                  <div className="font-display text-2xl font-bold text-zinc-100">{homeClub?.name}</div>
                  <div className="font-mono text-xs text-zinc-400">
                    {homeClub?.id === userClub.id ? `OVR ${userRatings.overall}` : `STR ${homeClub?.strength}`}
                  </div>
                </div>
                <div className="font-display text-3xl font-bold text-zinc-500">VS</div>
                <div className="flex flex-col items-center gap-2">
                  <ClubCrest club={awayClub} size="xl" />
                  <div className="font-display text-2xl font-bold text-zinc-100">{awayClub?.name}</div>
                  <div className="font-mono text-xs text-zinc-400">
                    {awayClub?.id === userClub.id ? `OVR ${userRatings.overall}` : `STR ${awayClub?.strength}`}
                  </div>
                </div>
              </div>

              {preMatchPressRequired && (
                <div className="mt-6 max-w-lg rounded-lg border border-amber-500/45 bg-amber-950/60 px-4 py-3 text-xs text-amber-100 space-y-2">
                  <div className="flex items-center justify-center gap-2 font-semibold text-amber-300">
                    <Mic className="h-3.5 w-3.5" />
                    Pre-Match Press Conference Required
                  </div>
                  <p className="text-[11px] text-amber-100/85">
                    Journalists are waiting in the press room before kick-off against {oppClub?.name}. Complete your pre-match briefing to unlock this fixture.
                  </p>
                  <button
                    onClick={() => onNavigate('press')}
                    className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Go to Pre-Match Press Conference
                  </button>
                </div>
              )}

              {autoSquadSelection && (
                <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/12 px-3 py-1 text-[11px] font-medium text-sky-300">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Managed by Assistant · Auto-synced XI &amp; Bench
                </div>
              )}

              {!autoSquadSelection && !lineupReport.ok && (
                <div
                  className={`mt-5 max-w-xl rounded-lg border px-4 py-3 text-xs space-y-2 ${
                    lineupReport.hasBlockingStarterIssues
                      ? 'border-rose-500/50 bg-rose-950/60 text-rose-100'
                      : 'border-amber-500/50 bg-amber-950/55 text-amber-100'
                  }`}
                >
                  <div className="flex items-center justify-center gap-2 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {lineupReport.hasBlockingStarterIssues
                        ? `${lineupReport.starterIssues.length} ineligible player${lineupReport.starterIssues.length === 1 ? '' : 's'} in Starting XI`
                        : `${lineupReport.benchIssues.length} unavailable player${lineupReport.benchIssues.length === 1 ? '' : 's'} on Bench`}
                    </span>
                  </div>
                  <p className="text-[11px] opacity-90">
                    {lineupReport.issues
                      .slice(0, 3)
                      .map((i) => `${i.playerName} (${i.detail})`)
                      .join(' · ')}
                    {lineupReport.issues.length > 3 ? ` · +${lineupReport.issues.length - 3} more` : ''}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                    {onAutoFixLineup && (
                      <button
                        type="button"
                        onClick={onAutoFixLineup}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Auto-Fix Lineup
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate('tactics')}
                      className="rounded-md border border-zinc-500/60 bg-[#0b0f14]/85 px-3.5 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
                    >
                      Review in Tactics
                    </button>
                  </div>
                </div>
              )}

              {(() => {
                const cong = getFixtureCongestionInfo(state);
                if (!cong.isCongested && cong.fatigueRiskPlayers.length === 0) return null;
                return (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-md border border-amber-500/40 bg-amber-950/50 px-3 py-1.5 text-[11px] text-amber-100">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="font-semibold">
                      {cong.isCongested ? cong.label : `${cong.fatigueRiskPlayers.length} tired starter${cong.fatigueRiskPlayers.length === 1 ? '' : 's'}`}
                    </span>
                    {cong.fatigueRiskPlayers.length > 0 && (
                      <span className="text-amber-200/80">
                        ({cong.fatigueRiskPlayers.slice(0, 2).map((p) => `${p.name.split(' ').slice(-1)[0]} ${Math.round(p.fitness)}%`).join(', ')})
                      </span>
                    )}
                  </div>
                );
              })()}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {onRotateXI && (
                  <button
                    onClick={onRotateXI}
                    className="flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Rotate XI
                  </button>
                )}
                <button
                  onClick={() => onNavigate('tactics')}
                  className="rounded-md border border-zinc-600 bg-[#0b0f14]/80 px-5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
                >
                  Lineup & Tactics ({state.tactics.formation})
                </button>
                <button
                  onClick={() => handleInstantSim()}
                  disabled={preMatchPressRequired}
                  className="flex items-center gap-2 rounded-md border border-zinc-600 bg-[#0b0f14]/80 px-5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Instant Simulate
                </button>
                <button
                  onClick={() => handleStartLive()}
                  disabled={preMatchPressRequired}
                  className="flex items-center gap-2 rounded-md bg-emerald-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Kick Off Live Match
                </button>
              </div>
            </div>
          </MediaFrame>

          {/* Interactive Pre-Match Tactical Prep Strip */}
          <div className="border-t border-zinc-800 bg-[#0d131a] p-4 flex flex-col md:flex-row items-stretch md:items-center gap-4">
            <div className="w-full md:w-[132px] shrink-0 mx-auto md:mx-0">
              <MiniPitchDiagram tactics={state.tactics} compact />
            </div>
            <div className="flex-1 space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-zinc-200">Pre-Match Gameplan</span>
                <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-[10px]">
                  <span className="rounded border border-zinc-700/80 bg-[#0b0f14] px-2 py-0.5 text-zinc-300">
                    ATK <strong className="text-zinc-100">{userRatings.attack}</strong>
                  </span>
                  <span className="rounded border border-zinc-700/80 bg-[#0b0f14] px-2 py-0.5 text-zinc-300">
                    MID <strong className="text-zinc-100">{userRatings.midfield}</strong>
                  </span>
                  <span className="rounded border border-zinc-700/80 bg-[#0b0f14] px-2 py-0.5 text-zinc-300">
                    DEF <strong className="text-zinc-100">{userRatings.defense}</strong>
                  </span>
                  <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                    CHEM <strong>{userRatings.chemistry}%</strong>
                  </span>
                </div>
              </div>
              <TacticalQuickBar tactics={state.tactics} onChange={onUpdateTacticField} compact />
            </div>
          </div>
        </div>

        {/* Pre-Match Dressing-Room Pep Talk */}
        {preMatchBundle && (
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  {preMatchBundle.headline}
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-400">{preMatchBundle.situation}</p>
              </div>
              {onToggleAssistantPepTalks && (
                <button
                  type="button"
                  onClick={() => onToggleAssistantPepTalks(!assistantHandlesPepTalks)}
                  className={`rounded-md border px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    assistantHandlesPepTalks
                      ? 'border-emerald-500/55 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-700 bg-[#0d131a] text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  Assistant Pep Talks: {assistantHandlesPepTalks ? 'ON' : 'OFF'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {preMatchBundle.options.map((opt) => {
                const selected = effectivePreTalk?.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playUiClickSound('soft');
                      setSelectedPreTalkId(opt.id);
                    }}
                    className={`rounded-md border p-3 text-left transition-colors ${
                      selected
                        ? 'border-emerald-500/70 bg-emerald-500/12'
                        : 'border-zinc-800 bg-[#0d131a] hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={selected ? 'font-semibold text-emerald-300' : 'font-semibold text-sky-300'}>
                        {opt.tone}
                        {selected && assistantHandlesPepTalks && !selectedPreTalkId ? ' · Asst Pick' : ''}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                        ATK {opt.attackMult >= 1 ? '+' : ''}{Math.round((opt.attackMult - 1) * 100)}% · DEF {opt.defenseMult >= 1 ? '+' : ''}{Math.round((opt.defenseMult - 1) * 100)}%
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-zinc-100 leading-snug">&ldquo;{opt.label}&rdquo;</div>
                    <div className="mt-1 text-[10px] text-zinc-500">{opt.shortHint}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <LineupEligibilityModal
          open={lineupGateOpen}
          report={lineupReport}
          contextLabel={pendingGateAction === 'instant' ? 'Instant Simulate' : 'Kick Off'}
          onClose={() => {
            setLineupGateOpen(false);
            setPendingGateAction(null);
          }}
          onGoToTactics={() => {
            setLineupGateOpen(false);
            setPendingGateAction(null);
            onNavigate('tactics');
          }}
          onAutoFix={() => {
            onAutoFixLineup?.();
            setLineupGateOpen(false);
            setPendingGateAction(null);
          }}
          onClearBenchAndProceed={
            onClearUnavailableBench
              ? () => {
                  const act = pendingGateAction;
                  onClearUnavailableBench();
                  setLineupGateOpen(false);
                  setPendingGateAction(null);
                  if (act === 'instant') handleInstantSim({ bypassGate: true });
                  else if (act === 'live') handleStartLive({ bypassGate: true });
                }
              : undefined
          }
          onForceEmergencyProceed={() => {
            const act = pendingGateAction;
            setLineupGateOpen(false);
            setPendingGateAction(null);
            if (act === 'instant') handleInstantSim({ bypassGate: true });
            else if (act === 'live') handleStartLive({ bypassGate: true });
          }}
        />
      </div>
    );
  }

  const fullTime = minute >= matchEndMin;

  return (
    <div className="space-y-5">
      {/* Live Scoreboard */}
      <div className="relative rounded-lg border border-zinc-800 bg-[#111720] p-5">
        <button
          type="button"
          onClick={handleToggleSound}
          title={soundMuted ? 'Unmute stadium & UI sounds' : 'Mute stadium & UI sounds'}
          aria-label={soundMuted ? 'Unmute audio' : 'Mute audio'}
          className={`absolute top-3 right-3 rounded-md p-1.5 transition-colors ${
            soundMuted
              ? 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200'
              : 'text-emerald-400 hover:bg-emerald-500/15'
          }`}
        >
          {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
        <div className="flex flex-wrap items-center justify-between gap-4 pr-7">
          <div className="flex items-center gap-3 min-w-0">
            <ClubCrest club={homeClub} size="lg" />
            <div className="font-display text-2xl font-bold text-zinc-100 truncate">{homeClub?.name}</div>
          </div>

          <div className="flex flex-col items-center">
            {activeDerby && (
              <div className="mb-1 inline-flex items-center gap-1 rounded border border-rose-500/50 bg-rose-950/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-200">
                <Flame className="h-2.5 w-2.5 text-rose-400" />
                {activeDerby.name}
              </div>
            )}
            <div className="font-mono text-4xl font-bold tracking-tight tabular-nums text-zinc-100">
              {currentHomeGoals} <span className="text-zinc-500">–</span> {currentAwayGoals}
            </div>
            <div className="mt-0.5 font-mono text-xs tabular-nums text-emerald-400">
              {fullTime ? 'Full Time' : isReplaying ? `Replay · ${minute}'` : clockPausedForHighlight ? `Highlight · ${minute}'` : `${minute}'`}
            </div>
          </div>

          <div className="flex items-center gap-3 min-w-0">
            <div className="font-display text-2xl font-bold text-zinc-100 truncate">{awayClub?.name}</div>
            <ClubCrest club={awayClub} size="lg" />
          </div>
        </div>

        {/* Full-Time Goal Scorers Strip */}
        {fullTime && (goalScorerSummary.home.length > 0 || goalScorerSummary.away.length > 0) && (
          <div className="mt-3 grid grid-cols-2 gap-4 border-t border-zinc-800/70 pt-3 text-[11px] text-zinc-300">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {goalScorerSummary.home.length > 0 ? (
                goalScorerSummary.home.map((g, i) => (
                  <span key={i} className="font-mono text-emerald-300">⚽ {g}</span>
                ))
              ) : (
                <span className="text-zinc-600">No goals</span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1 text-right">
              {goalScorerSummary.away.length > 0 ? (
                goalScorerSummary.away.map((g, i) => (
                  <span key={i} className="font-mono text-zinc-200">⚽ {g}</span>
                ))
              ) : (
                <span className="text-zinc-600">No goals</span>
              )}
            </div>
          </div>
        )}

        {/* Essential Broadcast Controls Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-4">
          {!fullTime ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setRunning((r) => !r)}
                className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
              >
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {running ? 'Pause' : 'Play'}
              </button>

              <div className="flex items-center rounded-md border border-zinc-700 bg-[#0b1017] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSound('soft');
                    setSpeedMode('key');
                  }}
                  className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    speedMode === 'key'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Key Highlights
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSound('soft');
                    setSpeedMode(playbackSpeed);
                  }}
                  className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    speedMode !== 'key'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Full Match
                </button>
              </div>

              <div className="flex items-center rounded-md border border-zinc-700 bg-[#0b1017] p-0.5 font-mono text-xs">
                {(['1x', '2x', '4x'] as const).map((spd) => {
                  const active = playbackSpeed === spd;
                  return (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => {
                        playUiClickSound('soft');
                        setPlaybackSpeed(spd);
                        if (speedMode !== 'key') setSpeedMode(spd);
                      }}
                      className={`rounded px-2 py-1 whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-zinc-700 text-zinc-100 font-semibold'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {spd}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleReplayLast}
                disabled={!hasHighlightToReplay || isReplaying}
                className="flex items-center gap-1.5 rounded-md border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {hasGoalToReplay ? 'Replay Last Goal' : 'Replay Last Highlight'}
              </button>

              <button
                onClick={handleSkipToFT}
                className="flex items-center gap-1.5 rounded-md border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <FastForward className="h-3.5 w-3.5" />
                Skip to FT
              </button>
            </div>
          ) : (
            <div className="text-xs text-zinc-300">
              Attendance <span className="font-mono tabular-nums text-zinc-100">{formatNumber(liveResult.attendance)}</span>
              {userHome && (
                <>
                  <span aria-hidden="true"> · </span>
                  Gate Revenue <span className="font-mono tabular-nums text-emerald-400">{formatCurrency(liveResult.gateRevenue)}</span>
                </>
              )}
              {liveResult.motmName && (
                <>
                  <span aria-hidden="true"> · </span>
                  MOTM: <span className="text-zinc-100 font-medium">{liveResult.motmName}</span>
                </>
              )}
              {liveResult.cupLeg === 2 && liveResult.cupAggregateHome !== undefined && liveResult.cupAggregateAway !== undefined && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono font-semibold text-sky-300">
                    Agg {liveResult.cupAggregateHome}–{liveResult.cupAggregateAway}
                  </span>
                </>
              )}
              {liveResult.cupLeg === 1 && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold text-sky-300">Leg 1 Complete</span>
                </>
              )}
              {liveResult.penaltiesHome !== undefined && liveResult.penaltiesAway !== undefined && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold text-amber-300">
                    Pens {liveResult.penaltiesHome}–{liveResult.penaltiesAway} (
                    {state.clubs.find((c) => c.id === liveResult.penaltiesWinnerId)?.shortName ?? 'Winner'} advance)
                  </span>
                </>
              )}
            </div>
          )}

          {fullTime && (
            <button
              onClick={handleFinishAndContinue}
              disabled={postMatchPressRequired}
              className="flex items-center gap-2 rounded-md bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {postMatchPressRequired
                ? 'Complete Post-Match Press First'
                : liveResult.competitionType === 'cup'
                  ? `Record ${liveResult.cupName ?? 'Cup'} Result & Return`
                  : `Continue to Week ${Math.min(state.totalWeeks, state.week + 1)}`}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Active Dressing-Room Pep Talk Reaction Banner */}
      {pepTalkReaction && !fullTime && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs ${
            pepTalkReaction.mood === 'fired-up'
              ? 'border-emerald-500/45 bg-emerald-950/35 text-emerald-200'
              : pepTalkReaction.mood === 'tense' || pepTalkReaction.mood === 'complacent'
                ? 'border-amber-500/45 bg-amber-950/35 text-amber-200'
                : 'border-sky-500/45 bg-sky-950/35 text-sky-200'
          }`}
        >
          <div>
            <span className="font-semibold">{pepTalkReaction.tone}: {pepTalkReaction.title}</span>
            <span className="ml-2 text-zinc-300">{pepTalkReaction.body}</span>
          </div>
        </div>
      )}

      {/* Halftime Dressing-Room Pep Talk Panel / Modal */}
      {halftimeModalOpen && halftimeBundle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-xl border border-emerald-500/45 bg-[#0e141b] p-5 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  <Sparkles className="h-4 w-4" />
                  Half-Time Dressing Room
                </div>
                <h2 className="mt-1 font-display text-2xl font-bold text-zinc-100">{halftimeBundle.headline}</h2>
                <p className="mt-1 text-xs text-zinc-400">{halftimeBundle.situation}</p>
              </div>
              {onToggleAssistantPepTalks && (
                <button
                  type="button"
                  onClick={() => onToggleAssistantPepTalks(!assistantHandlesPepTalks)}
                  className={`rounded-md border px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap ${
                    assistantHandlesPepTalks
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-700 bg-[#111720] text-zinc-400'
                  }`}
                >
                  Auto-Delegate Future Talks: {assistantHandlesPepTalks ? 'ON' : 'OFF'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {halftimeBundle.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleDeliverHalftimeTalk(opt)}
                  className="rounded-lg border border-zinc-700 bg-[#111720] p-3.5 text-left transition-colors hover:border-emerald-500/75 hover:bg-emerald-500/12"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-emerald-400">{opt.tone}</span>
                    <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                      ATK {opt.attackMult >= 1 ? '+' : ''}{Math.round((opt.attackMult - 1) * 100)}% · DEF {opt.defenseMult >= 1 ? '+' : ''}{Math.round((opt.defenseMult - 1) * 100)}%
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-medium text-zinc-100 leading-snug">&ldquo;{opt.label}&rdquo;</div>
                  <div className="mt-1.5 text-[10px] text-zinc-400">{opt.shortHint}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Post-Match Press Conference Gate */}
      {postMatchPressRequired && postMatchPc && (
        <div className="rounded-lg border border-amber-500/45 bg-[#15130f] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Mic className="h-4 w-4" />
              Post-Match Press Conference (Required Before Continuing)
            </div>
            <span className="text-[11px] text-zinc-400">
              {postMatchPc.journalist} · {postMatchPc.outlet}
            </span>
          </div>
          <p className="text-sm font-medium text-zinc-100">&ldquo;{postMatchPc.question}&rdquo;</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {postMatchPc.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  if (onAnswerPress) {
                    playUiClickSound('confirm');
                    onAnswerPress(postMatchPc.id, opt.id);
                  } else {
                    onNavigate('press');
                  }
                }}
                className="rounded-md border border-zinc-700/90 bg-[#0d1218] p-3 text-left hover:border-emerald-500/70 hover:bg-emerald-500/10 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-emerald-400">{opt.tone}</span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    M{opt.moraleDelta >= 0 ? `+${opt.moraleDelta}` : opt.moraleDelta} · B{opt.boardDelta >= 0 ? `+${opt.boardDelta}` : opt.boardDelta} · F{opt.fanDelta >= 0 ? `+${opt.fanDelta}` : opt.fanDelta}
                  </span>
                </div>
                <div className="mt-1 text-xs text-zinc-200">&ldquo;{opt.label}&rdquo;</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Split: 2D Live Pitch & Stats + Live Commentary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4">
            <LivePitch2D
              fixtureKey={liveResult.fixtureId}
              homeClub={homeClub}
              awayClub={awayClub}
              homePlayers={homeLineupPlayers}
              awayPlayers={awayLineupPlayers}
              userClubId={state.userClubId}
              tactics={state.tactics}
              tacticalFamiliarity={tacticalFamiliarity}
              minute={minute}
              running={running}
              speedMode={speedMode}
              playbackSpeed={playbackSpeed}
              isFastForwarding={speedMode === 'key' && running && !clockPausedForHighlight && !fullTime && !halftimeModalOpen}
              broadcastBanner={broadcastBanner}
              pendingHighlightEvent={pendingHighlightEvent}
              onHighlightConsumed={() => setPendingHighlightEvent(null)}
              onHighlightFinished={handleHighlightFinished}
              onStepRevealEvent={handleStepRevealEvent}
              replayTrigger={replayTrigger}
              onReplayDone={handleReplayDone}
              canReplay={hasHighlightToReplay && !isReplaying}
              onRequestReplay={handleReplayLast}
              pendingPepTalk={pendingPepTalk}
              isReplaying={isReplaying}
              fullTime={fullTime}
              onTelemetryUpdate={handleTelemetryUpdate}
            />

            {/* Low-Stamina Substitution Alert Banner */}
            {!fullTime && subsUsed < maxSubsAllowed && (() => {
              const tired = starters
                .filter((p) => p.position !== 'GK')
                .map((p) => ({ p, st: liveStamina[p.id] ?? p.fitness }))
                .filter((x) => x.st < 54)
                .sort((a, b) => a.st - b.st);
              if (tired.length === 0) return null;
              const worst = tired[0];
              const isCritical = worst.st < 38;
              return (
                <div
                  className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
                    isCritical
                      ? 'border-rose-500/60 bg-rose-950/55 text-rose-200'
                      : 'border-amber-500/50 bg-amber-950/45 text-amber-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle className={`h-4 w-4 shrink-0 ${isCritical ? 'text-rose-400 animate-pulse' : 'text-amber-400'}`} />
                    <span className="truncate">
                      <span className="font-semibold">{isCritical ? 'Exhausted!' : 'Sub Suggested:'}</span>{' '}
                      {tired.slice(0, 3).map((x) => `${x.p.name} (${x.st}%)`).join(', ')}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      playUiClickSound('soft');
                      setSubOutId(worst.p.id);
                      if (!subInId && bench.length > 0) {
                        const bestMatch = bench.find((b) => b.position === worst.p.position) ?? bench[0];
                        setSubInId(bestMatch.id);
                      }
                    }}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      isCritical ? 'bg-rose-600 text-white hover:bg-rose-500' : 'bg-amber-600 text-white hover:bg-amber-500'
                    }`}
                  >
                    Select {worst.p.name.split(' ').slice(-1)[0]} to Sub
                  </button>
                </div>
              );
            })()}

            {/* Live Attacking Momentum Timeline */}
            {momentumBars.length > 0 && (
              <div className="mt-4 rounded-md border border-zinc-800/80 bg-[#0b1017] px-3 py-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <span className="text-emerald-400">{homeClub?.shortName} Pressure</span>
                  <span className="flex items-center gap-1.5">
                    <span>Match Momentum</span>
                    {activeShoutEffect && minute <= activeShoutEffect.minute + 12 && (
                      <span className="rounded border border-emerald-500/50 bg-emerald-500/15 px-1.5 py-0 text-[9px] text-emerald-300">
                        {activeShoutEffect.label} · {activeShoutEffect.minute + 12 - minute}&apos;
                      </span>
                    )}
                  </span>
                  <span className="text-sky-300">{awayClub?.shortName} Pressure</span>
                </div>
                <div className="relative flex h-12 items-center gap-[2px]">
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-zinc-700/70" />
                  {momentumBars.map((bar) => {
                    const pct = Math.min(100, (Math.abs(bar.val) / 42) * 100);
                    const isHomeEdge = bar.val >= 0;
                    const played = bar.bucket * 3 + 1 <= minute;
                    return (
                      <div key={bar.bucket} className="relative flex h-full flex-1 flex-col justify-center">
                        {played && Math.abs(bar.val) > 1 && (
                          <div
                            className={`absolute inset-x-0 rounded-[1px] transition-all duration-300 ${
                              isHomeEdge ? 'bottom-1/2 bg-emerald-500/85' : 'top-1/2 bg-sky-400/80'
                            }`}
                            style={{ height: `${Math.max(8, pct * 0.48)}%` }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live Stats Comparison */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
              <StatRow label="Possession" home={`${liveResult.stats.homePossession}%`} away={`${liveResult.stats.awayPossession}%`} homeRatio={liveResult.stats.homePossession / 100} />
              <StatRow label="Expected Goals (xG)" home={(liveResult.stats.homeXg * progressRatio).toFixed(2)} away={(liveResult.stats.awayXg * progressRatio).toFixed(2)} homeRatio={liveResult.stats.homeXg / Math.max(0.1, liveResult.stats.homeXg + liveResult.stats.awayXg)} />
              <StatRow label="Shots" home={String(Math.round(liveResult.stats.homeShots * progressRatio))} away={String(Math.round(liveResult.stats.awayShots * progressRatio))} homeRatio={liveResult.stats.homeShots / Math.max(1, liveResult.stats.homeShots + liveResult.stats.awayShots)} />
              <StatRow label="On Target" home={String(Math.round(liveResult.stats.homeOnTarget * progressRatio))} away={String(Math.round(liveResult.stats.awayOnTarget * progressRatio))} homeRatio={liveResult.stats.homeOnTarget / Math.max(1, liveResult.stats.homeOnTarget + liveResult.stats.awayOnTarget)} />
              <StatRow label="Corners" home={String(Math.round(liveResult.stats.homeCorners * progressRatio))} away={String(Math.round(liveResult.stats.awayCorners * progressRatio))} homeRatio={liveResult.stats.homeCorners / Math.max(1, liveResult.stats.homeCorners + liveResult.stats.awayCorners)} />
              <StatRow label="Passes" home={String(Math.round(liveResult.stats.homePasses * progressRatio))} away={String(Math.round(liveResult.stats.awayPasses * progressRatio))} homeRatio={liveResult.stats.homePasses / Math.max(1, liveResult.stats.homePasses + liveResult.stats.awayPasses)} />
            </div>
          </div>

          {/* In-Match Touchline Controls */}
          {!fullTime && (
            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-zinc-200">Touchline Adjustments</h3>
                <div className="flex items-center gap-2">
                  {onToggleAutoSubs && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiClickSound('soft');
                        onToggleAutoSubs(!autoSubsEnabled);
                      }}
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                        autoSubsEnabled
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                          : 'border-zinc-700 bg-[#0e141b] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Auto-Subs: {autoSubsEnabled ? 'ON' : 'OFF'}
                    </button>
                  )}
                  <span className="font-mono text-[11px] text-zinc-400 tabular-nums">Subs used: {subsUsed}/{maxSubsAllowed}</span>
                </div>
              </div>

              {/* Assistant Coach Suggested Substitutions */}
              {assistantSuggestions.length > 0 && subsUsed < maxSubsAllowed && (
                <div className="rounded-md border border-sky-500/35 bg-sky-950/25 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    Assistant Coach Suggests
                  </div>
                  <div className="space-y-1.5">
                    {assistantSuggestions.map((s) => (
                      <div key={s.outPlayer.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#0c1219] px-2.5 py-1.5 text-[11px]">
                        <div className="min-w-0">
                          <span className="text-rose-300 font-medium">{s.outPlayer.name.split(' ').slice(-1)[0]}</span>
                          <span className="text-zinc-500 mx-1.5">→</span>
                          <span className="text-emerald-300 font-medium">{s.inPlayer.name.split(' ').slice(-1)[0]}</span>
                          <span className="text-zinc-400 ml-2">({s.inPlayer.position}, {s.reason})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleMakeSub(s.outPlayer.id, s.inPlayer.id)}
                          className="rounded bg-sky-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-sky-500 whitespace-nowrap"
                        >
                          Apply Sub
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* Live Touchline Shouts */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
                    <Megaphone className="h-3.5 w-3.5 text-emerald-400" />
                    Touchline Shouts
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {shoutCooldownRemaining > 0 ? `Cooldown: ${shoutCooldownRemaining}'` : 'Ready'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TOUCHLINE_SHOUTS.map((shout) => (
                    <button
                      key={shout.id}
                      type="button"
                      disabled={shoutCooldownRemaining > 0}
                      title={`${shout.hint} (${shout.effectTag})`}
                      onClick={() => handleTouchlineShout(shout)}
                      className="flex flex-col items-start rounded-md border border-zinc-700 bg-[#0d131b] px-2.5 py-1.5 text-left transition-colors hover:border-emerald-500/70 hover:bg-emerald-500/15 hover:text-emerald-200 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <span className="text-[11px] font-semibold text-zinc-100 leading-tight">{shout.label}</span>
                      <span className="font-mono text-[9px] text-emerald-400/85 leading-tight mt-0.5">{shout.effectTag}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800/80 bg-[#0b1016] p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold uppercase tracking-wider text-zinc-400">Live Tactics</span>
                  <span className="font-mono text-emerald-400">{state.tactics.formation} · Synced</span>
                </div>
                <TacticalQuickBar tactics={state.tactics} onChange={handleTouchlineTactic} compact />
              </div>
              {/* Live On-Pitch Stamina Grid — click any starter to mark for substitution */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>On-Pitch Stamina (click player to sub off)</span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    <span className="text-emerald-400">●</span> Fresh &nbsp;
                    <span className="text-amber-400">●</span> Tiring &nbsp;
                    <span className="text-rose-400">●</span> Low
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {starters.map((p) => {
                    const st = liveStamina[p.id] ?? p.fitness;
                    const card = liveCards[p.id];
                    const selected = subOutId === p.id;
                    const low = p.position !== 'GK' && st < 54;
                    const critical = p.position !== 'GK' && st < 38;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          playUiClickSound('soft');
                          setSubOutId(p.id);
                          if (!subInId && bench.length > 0) {
                            const match = bench.find((b) => b.position === p.position) ?? bench[0];
                            setSubInId(match.id);
                          }
                        }}
                        className={`rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                          selected
                            ? 'border-emerald-500 bg-emerald-500/15'
                            : critical
                              ? 'border-rose-500/60 bg-rose-950/35 hover:border-rose-400'
                              : low
                                ? 'border-amber-500/50 bg-amber-950/25 hover:border-amber-400'
                                : 'border-zinc-800 bg-[#0e141b] hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="font-mono text-[9px] text-zinc-500 shrink-0">{p.position}</span>
                            <span className="truncate font-medium text-zinc-100">{p.name.split(' ').slice(-1)[0]}</span>
                            {card && (
                              <span className={`inline-block h-2.5 w-1.5 rounded-[1px] shrink-0 ${card === 'red' ? 'bg-red-500' : 'bg-yellow-400'}`} />
                            )}
                          </div>
                          <span className={`font-mono text-[10px] font-bold tabular-nums shrink-0 ${getStaminaTextColor(st)}`}>
                            {st}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className={`h-full transition-all duration-300 ${getStaminaBarColor(st)}`}
                            style={{ width: `${Math.max(4, Math.min(100, st))}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
                <select
                  value={subOutId}
                  onChange={(e) => setSubOutId(e.target.value)}
                  className="rounded border border-zinc-700 bg-[#0e141b] px-2 py-1.5 text-xs text-zinc-100"
                >
                  <option value="">Player off...</option>
                  {starters.map((p) => {
                    const st = liveStamina[p.id] ?? p.fitness;
                    const tag = p.position !== 'GK' && st < 38 ? ' ⚠ EXHAUSTED' : p.position !== 'GK' && st < 54 ? ' • LOW' : '';
                    return (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.position}) — {st}%{tag}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={subInId}
                  onChange={(e) => setSubInId(e.target.value)}
                  className="rounded border border-zinc-700 bg-[#0e141b] px-2 py-1.5 text-xs text-zinc-100"
                >
                  <option value="">Player on (fresh bench)...</option>
                  {bench.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.position}, OVR {p.overall}, {p.fitness}% FIT)
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => handleMakeSub()}
                  disabled={!subOutId || !subInId || subsUsed >= maxSubsAllowed}
                  className="rounded border border-emerald-500/60 bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/35 disabled:opacity-40 whitespace-nowrap"
                >
                  Make Sub ({maxSubsAllowed - subsUsed} left)
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Play-by-Play Commentary */}
        <div className="lg:col-span-5 flex flex-col rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden max-h-[580px]">
          <div className="border-b border-zinc-800 px-4 py-3 text-xs font-semibold text-zinc-200 flex items-center justify-between">
            <span>Live Commentary</span>
            <span className="font-mono text-[10px] text-zinc-500">
              {clockPausedForHighlight ? 'Playing Highlight' : running ? 'Live' : fullTime ? 'FT' : 'Paused'}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/50 px-4">
            {visibleEvents.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                Early exchanges in midfield as both teams settle into their tactical shape.
              </div>
            ) : (
              visibleEvents.map((ev, i) => (
                <div key={`${ev.minute}-${i}`} className="flex gap-3 py-3 text-xs">
                  <span className="font-mono text-zinc-500 tabular-nums w-8 shrink-0">{ev.minute}&apos;</span>
                  <div className="min-w-0">
                    <div
                      className={`font-medium ${
                        ev.type === 'goal'
                          ? 'text-emerald-400'
                          : ev.type === 'red'
                            ? 'text-rose-400'
                            : ev.type === 'yellow'
                              ? 'text-amber-400'
                              : ev.type === 'injury'
                                ? 'text-rose-300'
                                : ev.type === 'woodwork'
                                  ? 'text-sky-400'
                                  : 'text-zinc-300'
                      }`}
                    >
                      {ev.description}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, home, away, homeRatio }: { label: string; home: string; away: string; homeRatio: number }) {
  const pct = Math.max(8, Math.min(92, homeRatio * 100));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between font-mono tabular-nums text-[11px]">
        <span className="text-zinc-100">{home}</span>
        <span className="font-sans text-zinc-400">{label}</span>
        <span className="text-zinc-300">{away}</span>
      </div>
      <div className="flex h-1 w-full overflow-hidden rounded-full bg-zinc-800">
        <div className="bg-emerald-500" style={{ width: `${pct}%` }} />
        <div className="bg-zinc-600 flex-1" />
      </div>
    </div>
  );
}
