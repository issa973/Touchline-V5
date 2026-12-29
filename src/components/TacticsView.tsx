import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  GripHorizontal,
  LayoutGrid,
  List,
  Move,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  ALL_POSITIONS,
  DEFAULT_INDIVIDUAL_INSTRUCTIONS,
  DEFAULT_TACTICAL_SLIDERS,
  FORMATIONS,
  POSITION_GROUP,
  ROLE_MODIFIERS,
  TACTICAL_PRESETS,
  evaluatePresetFit,
  getEffectiveFormationSlots,
  getPositionFitInfo,
  inferPositionFromCoords,
} from '../data/formations';
import { getTacticalMatchSignature } from '../data/tacticsEngine';
import { calculateTeamTacticalRatings, getFixtureCongestionInfo } from '../engine/simulation';
import { TacticBuilderModal } from './TacticBuilderModal';
import { MiniPitchDiagram } from './shared/MiniPitchDiagram';
import { TacticalQuickBar } from './shared/TacticalQuickBar';
import type {
  FormationId,
  GameState,
  IndividualPlayerInstructions,
  Player,
  PlayerRole,
  Position,
  PositionGroup,
  SetPieceFocus,
  TacticalPresetId,
  TacticalSliders,
  TacticsConfig,
  TransitionStyle,
} from '../types/game';
import { formatCurrency, formatWage, getAvgRating, getOverallToneClass } from '../utils/format';

interface TacticsViewProps {
  state: GameState;
  onSetFormation: (f: FormationId) => void;
  onApplyPreset: (presetId: TacticalPresetId) => void;
  onSetSlider: <K extends keyof TacticalSliders>(key: K, value: number) => void;
  onSetSlotInstruction: <K extends keyof IndividualPlayerInstructions>(
    slotIndex: number,
    key: K,
    value: IndividualPlayerInstructions[K],
  ) => void;
  onResetSlotInstructions: (slotIndex: number) => void;
  onUpdateField: <K extends keyof TacticsConfig>(key: K, value: TacticsConfig[K]) => void;
  onSetSlotRole: (slotIndex: number, role: PlayerRole) => void;
  onSwapPlayer: (slotIndex: number, targetPlayerId: string) => void;
  onSwapTwoSlots: (slotA: number, slotB: number) => void;
  onAutoFitCurrentXI: () => void;
  onAutoPickBestXI: () => void;
  onRotateXI?: () => void;
  onSetSlotPosition: (slotIndex: number, position: Position) => void;
  onMoveSlotCoords: (slotIndex: number, x: number, y: number, autoUpdatePosition?: boolean) => void;
  onResetFormationShape: () => void;
  onSaveCustomTactic: (name: string, summary: string, customOverride?: Partial<TacticsConfig>) => void;
  onLoadCustomTactic: (id: string) => void;
  onDeleteCustomTactic: (id: string) => void;
  onOpenPlayer: (playerId: string) => void;
  onToggleAutoSubs?: (enabled: boolean) => void;
  onToggleAutoSquad?: (enabled: boolean) => void;
  onMoveToBench?: (playerId: string) => void;
  onMoveToReserves?: (playerId: string) => void;
}

const SLIDER_META: Array<{
  key: keyof TacticalSliders;
  label: string;
  leftLabel: string;
  rightLabel: string;
  effectHint: string;
}> = [
  { key: 'mentality', label: 'Team Mentality', leftLabel: 'Ultra-Defensive', rightLabel: 'All-Out Attack', effectHint: 'Risk balance between ATK & DEF' },
  { key: 'tempo', label: 'Match Tempo', leftLabel: 'Patient', rightLabel: 'Frantic', effectHint: 'Raises shot volume and fatigue' },
  { key: 'passingDirectness', label: 'Passing Directness', leftLabel: 'Short Tiki-Taka', rightLabel: 'Direct Vertical', effectHint: 'Possession control vs counter speed' },
  { key: 'pressing', label: 'Pressing Trigger', leftLabel: 'Low Block', rightLabel: 'Full Gegenpress', effectHint: 'High turnovers vs fouls & drain' },
  { key: 'defensiveLine', label: 'Defensive Line', leftLabel: 'Deep Drop', rightLabel: 'High Offside Trap', effectHint: 'Squeezes space; risks balls behind' },
  { key: 'width', label: 'Attacking Width', leftLabel: 'Compact Narrow', rightLabel: 'Touchline Wide', effectHint: 'Stretches back fours for wide lanes' },
  { key: 'creativeFreedom', label: 'Creative Freedom', leftLabel: 'Rigid Discipline', rightLabel: 'Expressive', effectHint: 'Unlocks flair & attacking upside' },
  { key: 'timeWasting', label: 'Game Management', leftLabel: 'Always Play On', rightLabel: 'Run Down Clock', effectHint: 'Slows rhythm to protect narrow leads' },
];

type MainTab = 'lineup' | 'style' | 'squad';
type PitchMode = 'swap' | 'shape';
type PickerFilter = 'BENCH' | 'RES' | 'ALL';
type SquadFilter = 'ALL' | PositionGroup | 'XI' | 'BENCH' | 'RESERVES' | 'LOAN';
type SquadSort = 'lineup' | 'fit' | 'position' | 'ovr' | 'age' | 'value' | 'wage' | 'morale' | 'fitness' | 'name';

const POS_ORDER: Record<Position, number> = {
  GK: 0, CB: 1, LB: 2, RB: 3, DM: 4, CM: 5, AM: 6, LW: 7, RW: 8, ST: 9,
};

function getUnavailableReason(p: Player): string | null {
  const parts: string[] = [];
  if (p.injury) {
    parts.push(`Injured (${p.injury.weeksRemaining}w remaining)`);
  }
  if ((p.suspendedMatches ?? 0) > 0) {
    parts.push(`Suspended (${p.suspendedMatches}m ban)`);
  }
  if (p.loanedToClubId) {
    parts.push('Currently loaned out');
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function TacticsView({
  state,
  onSetFormation,
  onApplyPreset,
  onSetSlider,
  onSetSlotInstruction,
  onResetSlotInstructions,
  onUpdateField,
  onSetSlotRole,
  onSwapPlayer,
  onSwapTwoSlots,
  onAutoFitCurrentXI,
  onAutoPickBestXI,
  onRotateXI,
  onSetSlotPosition,
  onMoveSlotCoords,
  onResetFormationShape,
  onSaveCustomTactic,
  onLoadCustomTactic,
  onDeleteCustomTactic,
  onOpenPlayer,
  onToggleAutoSubs,
  onToggleAutoSquad,
  onMoveToBench,
  onMoveToReserves,
}: TacticsViewProps) {
  const [mainTab, setMainTab] = useState<MainTab>('lineup');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [rightMode, setRightMode] = useState<'slot' | 'picker'>('picker');
  const [pickerFilter, setPickerFilter] = useState<PickerFilter>('ALL');
  const [pickerSearch, setPickerSearch] = useState<string>('');
  const [presetsExpanded, setPresetsExpanded] = useState<boolean>(false);

  const [pitchMode, setPitchMode] = useState<PitchMode>('swap');
  const [swapArmedSlot, setSwapArmedSlot] = useState<number | null>(null);
  const [autoSnapPosition, setAutoSnapPosition] = useState<boolean>(true);
  const [builderOpen, setBuilderOpen] = useState(false);

  // Drag & drop states (player swapping + freeform shape dragging)
  const [dragPlayerId, setDragPlayerId] = useState<string | null>(null);
  const [dragFromSlot, setDragFromSlot] = useState<number | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);

  const [movingSlot, setMovingSlot] = useState<number | null>(null);
  const [liveShapePos, setLiveShapePos] = useState<{ x: number; y: number; inferredPos: Position } | null>(null);
  const pitchRef = useRef<HTMLDivElement | null>(null);

  // Squad table filters (default sort: XI -> Bench -> Res, no fake Fit (GK) default!)
  const [squadSearch, setSquadSearch] = useState<string>('');
  const [squadFilter, setSquadFilter] = useState<SquadFilter>('ALL');
  const [squadSort, setSquadSort] = useState<SquadSort>('lineup');
  const [squadSortDir, setSquadSortDir] = useState<'asc' | 'desc'>('desc');

  const formation = FORMATIONS[state.tactics.formation];
  const effectiveSlots = useMemo(
    () => getEffectiveFormationSlots(state.tactics),
    [state.tactics.formation, state.tactics.customSlotPositions],
  );
  const hasCustomShape = Boolean(
    state.tactics.customSlotPositions && Object.keys(state.tactics.customSlotPositions).length > 0,
  );

  const squad = useMemo(
    () => state.players.filter((p) => p.clubId === state.userClubId && !p.isYouthProspect),
    [state.players, state.userClubId],
  );
  const tacticalFamiliarity = state.training?.tacticalFamiliarity ?? 72;
  const profile = calculateTeamTacticalRatings(squad, state.tactics, tacticalFamiliarity);
  const sliders = state.tactics.sliders ?? DEFAULT_TACTICAL_SLIDERS;
  const savedTactics = state.savedTactics ?? [];
  const sig = useMemo(() => getTacticalMatchSignature(state.tactics), [state.tactics]);
  const congestion = useMemo(() => getFixtureCongestionInfo(state), [state]);

  const selectedDef = selectedSlot !== null ? (effectiveSlots[selectedSlot] ?? effectiveSlots[0]) : effectiveSlots[0];
  const selectedPlayer = selectedSlot !== null ? squad.find((p) => p.id === state.tactics.slotPlayerIds[selectedSlot]) : undefined;
  const selectedRole = selectedSlot !== null ? (state.tactics.slotRoles[selectedSlot] ?? selectedDef.defaultRole) : selectedDef.defaultRole;
  const selectedIns = selectedSlot !== null ? (state.tactics.slotInstructions?.[selectedSlot] ?? DEFAULT_INDIVIDUAL_INSTRUCTIONS) : DEFAULT_INDIVIDUAL_INSTRUCTIONS;
  const selectedFit = selectedPlayer && selectedSlot !== null
    ? getPositionFitInfo(selectedPlayer.position, selectedPlayer.secondaryPositions, selectedDef.position)
    : null;

  const findBestTargetSlot = (p: Player): number => {
    if (selectedSlot !== null) return selectedSlot;
    const emptyIdx = state.tactics.slotPlayerIds.findIndex((id) => !id);
    if (emptyIdx !== -1) return emptyIdx;
    let bestIdx = 0;
    let bestScore = -1;
    effectiveSlots.forEach((slot, idx) => {
      const fit = getPositionFitInfo(p.position, p.secondaryPositions, slot.position);
      const score = fit.multiplier * 100 + (p.position === slot.position ? 25 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    return bestIdx;
  };

  const startersSet = useMemo(() => new Set(state.tactics.slotPlayerIds), [state.tactics.slotPlayerIds]);
  const benchSet = useMemo(() => new Set(state.tactics.benchPlayerIds), [state.tactics.benchPlayerIds]);

  const benchPlayers = useMemo(
    () =>
      state.tactics.benchPlayerIds
        .map((id) => squad.find((p) => p.id === id))
        .filter((p): p is Player => Boolean(p) && !startersSet.has(p!.id)),
    [state.tactics.benchPlayerIds, squad, startersSet],
  );

  const reservePlayers = useMemo(
    () =>
      squad
        .filter((p) => !startersSet.has(p.id) && !benchSet.has(p.id))
        .sort((a, b) => b.overall - a.overall),
    [squad, startersSet, benchSet],
  );

  // Quick Squad Picker list (Bench + Reserves)
  const quickPickerList = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const base =
      pickerFilter === 'BENCH'
        ? benchPlayers
        : pickerFilter === 'RES'
          ? reservePlayers
          : [...benchPlayers, ...reservePlayers];

    return base
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.position.toLowerCase().includes(q))
      .sort((a, b) => {
        if (selectedSlot !== null) {
          const fa = getPositionFitInfo(a.position, a.secondaryPositions, selectedDef.position).multiplier;
          const fb = getPositionFitInfo(b.position, b.secondaryPositions, selectedDef.position).multiplier;
          const aUn = getUnavailableReason(a) ? -25 : 0;
          const bUn = getUnavailableReason(b) ? -25 : 0;
          return (b.overall * fb + bUn) - (a.overall * fa + aUn);
        }
        const aUn = getUnavailableReason(a) ? -25 : 0;
        const bUn = getUnavailableReason(b) ? -25 : 0;
        return (b.overall + bUn) - (a.overall + aUn);
      });
  }, [benchPlayers, reservePlayers, pickerFilter, pickerSearch, selectedSlot, selectedDef.position]);

  // Count out-of-position, injured, or suspended starters
  const lineupIssues = useMemo(() => {
    let outOfPos = 0;
    let injured = 0;
    let suspended = 0;
    effectiveSlots.forEach((slot, idx) => {
      const p = squad.find((x) => x.id === state.tactics.slotPlayerIds[idx]);
      if (!p) return;
      if (p.injury) injured++;
      if ((p.suspendedMatches ?? 0) > 0) suspended++;
      const fit = getPositionFitInfo(p.position, p.secondaryPositions, slot.position);
      if (fit.tier === 'awkward') outOfPos++;
    });
    return { outOfPos, injured, suspended };
  }, [effectiveSlots, squad, state.tactics.slotPlayerIds]);

  const activePresetDef = TACTICAL_PRESETS.find((p) => p.id === state.tactics.activePreset);

  // Filtered & sorted squad table (with fixed assigned-slot fit when no slot selected!)
  const filteredSquad = useMemo(() => {
    const q = squadSearch.trim().toLowerCase();
    return [...squad]
      .filter((p) => {
        if (q && !p.name.toLowerCase().includes(q) && !p.position.toLowerCase().includes(q)) return false;
        if (squadFilter === 'XI') return startersSet.has(p.id);
        if (squadFilter === 'BENCH') return benchSet.has(p.id) && !startersSet.has(p.id);
        if (squadFilter === 'RESERVES') return !startersSet.has(p.id) && !benchSet.has(p.id);
        if (squadFilter === 'LOAN') return Boolean(p.loanedFromClubId || p.loanedToClubId);
        if (squadFilter !== 'ALL' && POSITION_GROUP[p.position] !== squadFilter) return false;
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (squadSort === 'fit') {
          if (selectedSlot !== null) {
            const fa = getPositionFitInfo(a.position, a.secondaryPositions, selectedDef.position).multiplier;
            const fb = getPositionFitInfo(b.position, b.secondaryPositions, selectedDef.position).multiplier;
            cmp = (b.overall * fb) - (a.overall * fa) || b.overall - a.overall;
          } else {
            // Assigned XI slot fit when no slot is selected; non-starters sort by OVR below starters
            const sa = state.tactics.slotPlayerIds.indexOf(a.id);
            const sb = state.tactics.slotPlayerIds.indexOf(b.id);
            const fa = sa !== -1 ? a.overall * getPositionFitInfo(a.position, a.secondaryPositions, effectiveSlots[sa].position).multiplier : -1;
            const fb = sb !== -1 ? b.overall * getPositionFitInfo(b.position, b.secondaryPositions, effectiveSlots[sb].position).multiplier : -1;
            cmp = fb - fa || b.overall - a.overall;
          }
        } else if (squadSort === 'position') {
          cmp = (POS_ORDER[a.position] ?? 99) - (POS_ORDER[b.position] ?? 99) || b.overall - a.overall;
        } else if (squadSort === 'age') {
          cmp = a.age - b.age || b.overall - a.overall;
        } else if (squadSort === 'value') {
          cmp = b.marketValue - a.marketValue;
        } else if (squadSort === 'wage') {
          cmp = b.wage - a.wage;
        } else if (squadSort === 'morale') {
          cmp = b.morale - a.morale || b.overall - a.overall;
        } else if (squadSort === 'fitness') {
          cmp = b.fitness - a.fitness || b.overall - a.overall;
        } else if (squadSort === 'name') {
          cmp = a.name.localeCompare(b.name);
        } else if (squadSort === 'ovr') {
          cmp = b.overall - a.overall;
        } else {
          cmp = Number(startersSet.has(b.id)) - Number(startersSet.has(a.id)) || Number(benchSet.has(b.id)) - Number(benchSet.has(a.id)) || b.overall - a.overall;
        }
        return squadSortDir === 'asc' ? -cmp : cmp;
      });
  }, [squad, squadSearch, squadFilter, squadSort, squadSortDir, selectedSlot, selectedDef.position, effectiveSlots, startersSet, benchSet, state.tactics.slotPlayerIds]);

  // Quick replacements sorted by fit for the right-hand slot editor
  const slotCandidates = useMemo(() => {
    return [...squad]
      .map((p) => {
        const fit = getPositionFitInfo(p.position, p.secondaryPositions, selectedDef.position);
        const eff = Math.round(p.overall * fit.multiplier);
        const inSlotIdx = state.tactics.slotPlayerIds.indexOf(p.id);
        const unavail = getUnavailableReason(p);
        return { p, fit, eff, inSlotIdx, unavail };
      })
      .filter((x) => x.p.id !== selectedPlayer?.id)
      .sort((a, b) => {
        const aUn = a.unavail ? -20 : 0;
        const bUn = b.unavail ? -20 : 0;
        return (b.eff + bUn) - (a.eff + aUn) || b.fit.multiplier - a.fit.multiplier;
      });
  }, [squad, selectedDef.position, selectedPlayer?.id, state.tactics.slotPlayerIds]);

  // Displayed pitch coordinates (width & mentality offsets apply visually in swap mode; raw in shape mode)
  const getVisualCoords = (slot: (typeof effectiveSlots)[number]) => {
    if (pitchMode === 'shape') {
      if (movingSlot === slot.index && liveShapePos) {
        return { x: liveShapePos.x, y: liveShapePos.y };
      }
      return { x: slot.x, y: slot.y };
    }
    const widthSpread = 0.84 + (sliders.width / 100) * 0.3;
    const adjX = slot.position === 'GK' ? 50 : Math.max(8, Math.min(92, 50 + (slot.x - 50) * widthSpread));
    const mentShift = slot.position === 'GK' ? 0 : ((50 - sliders.mentality) / 50) * 6;
    const adjY = Math.max(10, Math.min(91, slot.y + mentShift));
    return { x: adjX, y: adjY };
  };

  // HTML5 Drag & Drop handlers for player swapping
  const handleSlotDragStart = (e: React.DragEvent, slotIdx: number, playerId?: string) => {
    if (pitchMode !== 'swap' || !playerId) {
      e.preventDefault();
      return;
    }
    setDragFromSlot(slotIdx);
    setDragPlayerId(playerId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ playerId, fromSlot: slotIdx }));
  };

  const handleExternalDragStart = (e: React.DragEvent, playerId: string) => {
    setDragFromSlot(null);
    setDragPlayerId(playerId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ playerId, fromSlot: null }));
  };

  const handleSlotDrop = (e: React.DragEvent, targetSlotIdx: number) => {
    e.preventDefault();
    setHoverSlot(null);
    let payload: { playerId: string; fromSlot: number | null } | null = null;
    try {
      const raw = e.dataTransfer.getData('text/plain');
      if (raw) payload = JSON.parse(raw);
    } catch {
      payload = null;
    }
    const pid = payload?.playerId ?? dragPlayerId;
    const fromSlot = payload?.fromSlot ?? dragFromSlot;

    if (fromSlot !== null && fromSlot !== undefined && fromSlot !== targetSlotIdx) {
      onSwapTwoSlots(fromSlot, targetSlotIdx);
      setSelectedSlot(targetSlotIdx);
      setRightMode('slot');
    } else if (pid) {
      onSwapPlayer(targetSlotIdx, pid);
      setSelectedSlot(targetSlotIdx);
      setRightMode('slot');
    }
    setDragPlayerId(null);
    setDragFromSlot(null);
    setSwapArmedSlot(null);
  };

  // Pointer drag handlers for freeform Shape Editor
  const pointerToPitchPercent = (clientX: number, clientY: number) => {
    const el = pitchRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(11, Math.min(91, ((clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handleShapePointerDown = (e: React.PointerEvent, slotIdx: number) => {
    if (pitchMode !== 'shape') return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const pt = pointerToPitchPercent(e.clientX, e.clientY);
    const slot = effectiveSlots[slotIdx];
    setMovingSlot(slotIdx);
    setSelectedSlot(slotIdx);
    setRightMode('slot');
    if (pt && slot) {
      setLiveShapePos({ x: pt.x, y: pt.y, inferredPos: autoSnapPosition ? inferPositionFromCoords(pt.x, pt.y) : slot.position });
    }
  };

  const handleShapePointerMove = (e: React.PointerEvent, slotIdx: number) => {
    if (movingSlot !== slotIdx) return;
    const pt = pointerToPitchPercent(e.clientX, e.clientY);
    const slot = effectiveSlots[slotIdx];
    if (!pt || !slot) return;
    setLiveShapePos({
      x: pt.x,
      y: pt.y,
      inferredPos: autoSnapPosition ? inferPositionFromCoords(pt.x, pt.y) : slot.position,
    });
  };

  const handleShapePointerUp = (e: React.PointerEvent, slotIdx: number) => {
    if (movingSlot !== slotIdx) return;
    const pt = pointerToPitchPercent(e.clientX, e.clientY);
    if (pt) {
      onMoveSlotCoords(slotIdx, pt.x, pt.y, autoSnapPosition);
    }
    setMovingSlot(null);
    setLiveShapePos(null);
  };

  // Click handler on pitch player nodes
  const handleSlotClick = (idx: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (pitchMode === 'swap' && swapArmedSlot !== null && swapArmedSlot !== idx) {
      onSwapTwoSlots(swapArmedSlot, idx);
      setSwapArmedSlot(null);
      setSelectedSlot(idx);
      setRightMode('slot');
      return;
    }
    if (selectedSlot === idx && swapArmedSlot === null) {
      setSelectedSlot(null);
      setRightMode('picker');
      return;
    }
    setSelectedSlot(idx);
    setRightMode('slot');
  };

  const fitRingClass = (tier: string, isSelected: boolean, isUnavailable: boolean, isHoverTarget: boolean, isArmed: boolean) => {
    if (isHoverTarget) return 'scale-115 border-white bg-emerald-500 text-white shadow-lg shadow-emerald-500/40';
    if (isArmed) return 'scale-110 border-amber-300 bg-amber-600 text-white ring-2 ring-amber-300/60';
    if (isSelected) return 'scale-110 border-emerald-300 bg-emerald-600 text-white ring-2 ring-emerald-400/50';
    if (isUnavailable) return 'border-rose-500 bg-rose-950/95 text-rose-200';
    if (tier === 'awkward') return 'border-rose-500 bg-[#231015]/95 text-rose-200';
    if (tier === 'partial') return 'border-amber-400 bg-[#1f190d]/95 text-amber-200';
    if (tier === 'accomplished') return 'border-sky-400 bg-[#0d1c26]/95 text-sky-100';
    return 'border-emerald-400/85 bg-[#0b0f14]/92 text-zinc-100 group-hover:scale-105 group-hover:border-emerald-300';
  };

  const fitBadgeTone = (tier: string) => {
    if (tier === 'natural') return 'text-emerald-400 bg-emerald-500/12 border-emerald-500/30';
    if (tier === 'accomplished') return 'text-sky-300 bg-sky-500/12 border-sky-500/30';
    if (tier === 'partial') return 'text-amber-300 bg-amber-500/12 border-amber-500/30';
    return 'text-rose-300 bg-rose-500/15 border-rose-500/40';
  };

  const formationsByCategory = useMemo(() => {
    const all = Object.values(FORMATIONS);
    return {
      '4-Back': all.filter((f) => f.category === '4-Back'),
      '3-Back': all.filter((f) => f.category === '3-Back'),
      '5-Back': all.filter((f) => f.category === '5-Back'),
    };
  }, []);

  const totalLineupAlerts = lineupIssues.outOfPos + lineupIssues.injured + lineupIssues.suspended;

  return (
    <div className="space-y-5">
      {/* Pinned Compact Header + Metrics Strip + 3 Sub-Tabs (desktop sticky; normal scroll on mobile) */}
      <div className="lg:sticky lg:top-0 lg:z-20 lg:-mx-7 lg:px-7 lg:pt-2 lg:pb-3 lg:bg-[var(--tl-bg)]/92 lg:backdrop-blur-md lg:border-b lg:border-zinc-800/70 space-y-2.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs text-zinc-400">
              {formation.shortLabel} · {activePresetDef ? activePresetDef.name : state.tactics.customTacticName ?? 'Custom Blueprint'}
              {selectedSlot !== null && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-emerald-400 font-medium">
                    Editing {selectedDef.position} ({selectedPlayer?.name.split(' ').slice(-1)[0] ?? 'Empty'})
                  </span>
                </>
              )}
            </div>
            <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold tracking-wide text-zinc-100">
              Squad &amp; Tactics
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-[#0e141b] p-1">
            {(
              [
                { id: 'lineup', label: 'Lineup & Pitch', icon: LayoutGrid },
                { id: 'style', label: 'Tactics & Style', icon: SlidersHorizontal },
                { id: 'squad', label: 'Squad List', icon: List },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMainTab(item.id)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    mainTab === item.id ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                  {item.id === 'lineup' && totalLineupAlerts > 0 && (
                    <span className={`ml-0.5 font-mono text-[10px] font-bold ${mainTab === 'lineup' ? 'text-amber-200' : 'text-rose-400'}`}>
                      {totalLineupAlerts}
                    </span>
                  )}
                  {item.id === 'squad' && (
                    <span className={`ml-0.5 font-mono text-[10px] ${mainTab === 'squad' ? 'text-emerald-100' : 'text-zinc-500'}`}>
                      {squad.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Telemetry Metric Strip */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-md border border-zinc-800/80 bg-[#0e141b] px-3.5 py-2 font-mono text-xs tabular-nums">
          <div>
            <span className="text-zinc-500">ATK </span>
            <span className="font-semibold text-zinc-100">{profile.attack}</span>
          </div>
          <div>
            <span className="text-zinc-500">MID </span>
            <span className="font-semibold text-zinc-100">{profile.midfield}</span>
          </div>
          <div>
            <span className="text-zinc-500">DEF </span>
            <span className="font-semibold text-zinc-100">{profile.defense}</span>
          </div>
          <span className="hidden sm:inline h-3.5 w-px bg-zinc-800" aria-hidden="true" />
          <div>
            <span className="text-zinc-500">FIT </span>
            <span className={`font-semibold ${profile.suitability >= 78 ? 'text-emerald-400' : profile.suitability >= 60 ? 'text-sky-400' : 'text-amber-400'}`}>
              {profile.suitability}%
            </span>
          </div>
          <div>
            <span className="text-zinc-500">ERR RISK </span>
            <span className={`font-semibold ${profile.styleErrorsRisk >= 56 ? 'text-rose-400' : profile.styleErrorsRisk >= 38 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {profile.styleErrorsRisk}%
            </span>
          </div>
          <div>
            <span className="text-zinc-500">FAM </span>
            <span className={`font-semibold ${tacticalFamiliarity >= 80 ? 'text-emerald-400' : tacticalFamiliarity >= 62 ? 'text-sky-400' : 'text-amber-400'}`}>
              {tacticalFamiliarity}%
            </span>
          </div>
          <div>
            <span className="text-zinc-500">CHEM </span>
            <span className={`font-semibold ${profile.chemistry >= 90 ? 'text-emerald-400' : profile.chemistry >= 80 ? 'text-amber-400' : 'text-rose-400'}`}>
              {profile.chemistry}%
            </span>
          </div>
          <div>
            <span className="text-zinc-500">LOAD </span>
            <span className={`font-semibold ${profile.staminaDrain >= 1.28 ? 'text-amber-400' : 'text-zinc-200'}`}>
              {profile.staminaDrain}x
            </span>
          </div>
        </div>
      </div>

      {/* ==================== TAB 1: LINEUP & PITCH ==================== */}
      {mainTab === 'lineup' && (
        <div className="space-y-4">
          {/* Compact Formation & Quick Actions Bar */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="formation-select" className="text-[11px] font-medium text-zinc-400 whitespace-nowrap">
                Formation
              </label>
              <select
                id="formation-select"
                value={state.tactics.formation}
                onChange={(e) => {
                  setSwapArmedSlot(null);
                  onSetFormation(e.target.value as FormationId);
                }}
                title={formation.summary}
                className="rounded-md border border-zinc-700 bg-[#0b1016] px-2.5 py-1.5 font-mono text-xs font-semibold text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                {(['4-Back', '3-Back', '5-Back'] as const).map((cat) => (
                  <optgroup key={cat} label={cat}>
                    {formationsByCategory[cat].map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.shortLabel}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <span className="hidden md:inline h-5 w-px bg-zinc-800" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSwapArmedSlot(null);
                    onAutoPickBestXI();
                  }}
                  title="Pick the strongest healthy XI from your full squad"
                  className="flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#0e141b] px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                  Best XI
                </button>
                {onRotateXI && (
                  <button
                    type="button"
                    onClick={onRotateXI}
                    title="Swap tired starters (<82 fitness) for fresh players in natural positions (preserves GK)"
                    className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      congestion.isCongested || congestion.fatigueRiskPlayers.length > 0
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        : 'border-zinc-700 bg-[#0e141b] text-zinc-200 hover:bg-zinc-800'
                    }`}
                  >
                    <RefreshCw className="h-3 w-3 text-emerald-400" />
                    Rotate XI
                    {congestion.fatigueRiskPlayers.length > 0 && (
                      <span className="ml-0.5 font-mono text-[10px] font-bold text-amber-300">
                        {congestion.fatigueRiskPlayers.length}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSwapArmedSlot(null);
                    onAutoFitCurrentXI();
                  }}
                  title="Rearrange your current 11 starters into their best natural positions"
                  className="flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#0e141b] px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-emerald-500 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
                >
                  <Wand2 className="h-3.5 w-3.5 text-emerald-400" />
                  Fix Positions
                </button>
                {hasCustomShape && (
                  <button
                    type="button"
                    onClick={onResetFormationShape}
                    title="Reset dragged slot positions back to template"
                    className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset Shape
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {onToggleAutoSubs && (
                <button
                  type="button"
                  onClick={() => onToggleAutoSubs(!state.delegation?.autoSubsEnabled)}
                  title="Let your assistant coach automatically substitute exhausted players during live matches"
                  className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    state.delegation?.autoSubsEnabled
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-700 bg-[#0e141b] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Auto-Subs: {state.delegation?.autoSubsEnabled ? 'ON' : 'OFF'}
                </button>
              )}
              {onToggleAutoSquad && (
                <button
                  type="button"
                  onClick={() => onToggleAutoSquad(!state.delegation?.autoSquadSelection)}
                  title="Let your assistant coach automatically rotate in your healthiest Best XI before each match"
                  className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    state.delegation?.autoSquadSelection
                      ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                      : 'border-zinc-700 bg-[#0e141b] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Auto Squad: {state.delegation?.autoSquadSelection ? 'ON' : 'OFF'}
                </button>
              )}
            </div>
          </div>

          {/* Balanced 2-Column Layout: Pitch + 3x3 Bench (Left) | Role & Instructions or Quick Picker (Right) */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
            {/* Left Column: Pitch + 3x3 Substitutes Bench */}
            <div className="xl:col-span-7 rounded-lg border border-zinc-800 bg-[#111720] p-4 sm:p-5 space-y-3.5">
              {state.delegation?.autoSquadSelection && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sky-500/35 bg-sky-500/10 px-3 py-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-sky-300">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    Managed by Assistant · Auto-synced
                  </span>
                  <span className="text-[10px] text-sky-200/75">
                    Updated after matches &amp; recoveries · Manual edits turn Auto Squad off
                  </span>
                </div>
              )}
              {/* Mode Switcher Bar: Swap Players vs Move Positions */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-800/90 bg-[#0c1219] px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPitchMode('swap');
                      setMovingSlot(null);
                      setLiveShapePos(null);
                    }}
                    className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      pitchMode === 'swap'
                        ? 'bg-emerald-600 text-white'
                        : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                    }`}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    Swap Players
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPitchMode('shape');
                      setSwapArmedSlot(null);
                    }}
                    className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      pitchMode === 'shape'
                        ? 'bg-sky-600 text-white'
                        : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                    }`}
                  >
                    <Move className="h-3.5 w-3.5" />
                    Move Positions
                  </button>
                </div>

                {pitchMode === 'swap' ? (
                  <div className="text-[11px] text-zinc-400">
                    {swapArmedSlot !== null ? (
                      <span className="text-amber-300 font-medium">
                        Click teammate to swap with {squad.find((p) => p.id === state.tactics.slotPlayerIds[swapArmedSlot])?.name.split(' ').slice(-1)[0]} ({effectiveSlots[swapArmedSlot]?.position})
                        <button
                          type="button"
                          onClick={() => setSwapArmedSlot(null)}
                          className="ml-2 underline text-zinc-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <span>Drag between slots, or click a slot to edit role</span>
                    )}
                  </div>
                ) : (
                  <label className="flex items-center gap-2 text-[11px] text-sky-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoSnapPosition}
                      onChange={(e) => setAutoSnapPosition(e.target.checked)}
                      className="accent-sky-500"
                    />
                    Auto-update slot position when dragged
                  </label>
                )}
              </div>

              {/* Lineup Alert Strip (Out of position / Injured / Suspended) */}
              {totalLineupAlerts > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rose-500/35 bg-rose-950/30 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 text-rose-200">
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    <span>
                      {[
                        lineupIssues.outOfPos > 0 ? `${lineupIssues.outOfPos} out of position` : null,
                        lineupIssues.injured > 0 ? `${lineupIssues.injured} injured` : null,
                        lineupIssues.suspended > 0 ? `${lineupIssues.suspended} suspended` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {lineupIssues.outOfPos > 0 && (
                      <button
                        type="button"
                        onClick={onAutoFitCurrentXI}
                        className="rounded border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 text-[11px] font-medium text-rose-100 hover:bg-rose-500/30 whitespace-nowrap"
                      >
                        Fix Positions
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onAutoPickBestXI}
                      className="rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
                    >
                      Best Healthy XI
                    </button>
                  </div>
                </div>
              )}

              {/* SVG Football Pitch */}
              <div
                ref={pitchRef}
                onClick={() => {
                  setSelectedSlot(null);
                  setSwapArmedSlot(null);
                  setRightMode('picker');
                }}
                className={`relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-lg border bg-[#0d1f18] select-none ${
                  pitchMode === 'shape' ? 'border-sky-500/50' : 'border-zinc-800'
                }`}
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full pointer-events-none">
                  {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((y, i) => (
                    <rect key={y} x="0" y={y} width="100" height="10" fill={i % 2 === 0 ? '#0e241b' : '#10291f'} />
                  ))}

                  {pitchMode === 'shape' && (
                    <g stroke="#38bdf8" strokeOpacity="0.22" strokeWidth="0.35" strokeDasharray="1.5 1.5">
                      <line x1="25" y1="3" x2="25" y2="82" />
                      <line x1="75" y1="3" x2="75" y2="82" />
                      <line x1="3" y1="26" x2="97" y2="26" />
                      <line x1="3" y1="39" x2="97" y2="39" />
                      <line x1="3" y1="52" x2="97" y2="52" />
                      <line x1="3" y1="64" x2="97" y2="64" />
                      <line x1="3" y1="82" x2="97" y2="82" />
                    </g>
                  )}

                  {/* Defensive line indicator driven by slider */}
                  <line
                    x1="3"
                    y1={84 - (sliders.defensiveLine / 100) * 26}
                    x2="97"
                    y2={84 - (sliders.defensiveLine / 100) * 26}
                    stroke="#38bdf8"
                    strokeOpacity="0.3"
                    strokeWidth="0.45"
                    strokeDasharray="2 2"
                  />

                  {/* Pitch markings */}
                  <rect x="3" y="3" width="94" height="94" fill="none" stroke="#34d399" strokeOpacity="0.32" strokeWidth="0.45" />
                  <line x1="3" y1="50" x2="97" y2="50" stroke="#34d399" strokeOpacity="0.32" strokeWidth="0.45" />
                  <circle cx="50" cy="50" r="10.5" fill="none" stroke="#34d399" strokeOpacity="0.32" strokeWidth="0.45" />
                  <circle cx="50" cy="50" r="0.7" fill="#34d399" fillOpacity="0.5" />
                  <rect x="24" y="3" width="52" height="17" fill="none" stroke="#34d399" strokeOpacity="0.32" strokeWidth="0.45" />
                  <rect x="36" y="3" width="28" height="6.5" fill="none" stroke="#34d399" strokeOpacity="0.32" strokeWidth="0.45" />
                  <rect x="24" y="80" width="52" height="17" fill="none" stroke="#34d399" strokeOpacity="0.32" strokeWidth="0.45" />
                  <rect x="36" y="90.5" width="28" height="6.5" fill="none" stroke="#34d399" strokeOpacity="0.32" strokeWidth="0.45" />

                  {/* Individual Instruction Vectors */}
                  {pitchMode === 'swap' &&
                    effectiveSlots.map((slot, idx) => {
                      const ins = state.tactics.slotInstructions?.[idx] ?? DEFAULT_INDIVIDUAL_INSTRUCTIONS;
                      const vis = getVisualCoords(slot);
                      let dx = 0;
                      let dy = 0;
                      if (ins.forwardRuns === 'get-forward') dy -= 11;
                      if (ins.forwardRuns === 'stay-back') dy += 9;
                      if (ins.flankBehavior === 'cut-inside') dx = vis.x < 50 ? 9 : vis.x > 50 ? -9 : 0;
                      if (ins.flankBehavior === 'stay-wider') dx = vis.x < 50 ? -7 : vis.x > 50 ? 7 : 0;
                      if (dx === 0 && dy === 0) return null;
                      const x2 = Math.max(5, Math.min(95, vis.x + dx));
                      const y2 = Math.max(5, Math.min(95, vis.y + dy));
                      const color = ins.forwardRuns === 'stay-back' ? '#38bdf8' : '#34d399';
                      return (
                        <g key={`vec-${idx}`} opacity="0.82">
                          <line
                            x1={vis.x}
                            y1={vis.y}
                            x2={x2}
                            y2={y2}
                            stroke={color}
                            strokeWidth="0.7"
                            strokeDasharray={ins.movement === 'roam' ? '1.5 1.2' : undefined}
                          />
                          <circle cx={x2} cy={y2} r="1.2" fill={color} />
                        </g>
                      );
                    })}
                </svg>

                {pitchMode === 'shape' && (
                  <div className="pointer-events-none absolute inset-0 font-mono text-[9px] font-semibold tracking-wider text-sky-300/35">
                    <span className="absolute left-[10%] top-[10%]">LW</span>
                    <span className="absolute left-[48%] top-[10%]">ST</span>
                    <span className="absolute right-[10%] top-[10%]">RW</span>
                    <span className="absolute left-[48%] top-[30%]">AM</span>
                    <span className="absolute left-[48%] top-[43%]">CM</span>
                    <span className="absolute left-[48%] top-[55%]">DM</span>
                    <span className="absolute left-[10%] top-[71%]">LB</span>
                    <span className="absolute left-[48%] top-[71%]">CB</span>
                    <span className="absolute right-[10%] top-[71%]">RB</span>
                    <span className="absolute left-[48%] top-[87%]">GK</span>
                  </div>
                )}

                {/* Draggable Player Nodes */}
                {effectiveSlots.map((slot, idx) => {
                  const player = squad.find((p) => p.id === state.tactics.slotPlayerIds[idx]);
                  const isSelected = selectedSlot === idx;
                  const isArmed = swapArmedSlot === idx;
                  const isHover = hoverSlot === idx;
                  const isMoving = movingSlot === idx;
                  const fit = player
                    ? getPositionFitInfo(player.position, player.secondaryPositions, slot.position)
                    : { multiplier: 0, tier: 'awkward' as const, label: 'Empty', shortLabel: 'EMPTY' };
                  const effOvr = player ? Math.round(player.overall * fit.multiplier) : 0;
                  const isInjured = Boolean(player?.injury);
                  const isSuspended = Boolean(player && (player.suspendedMatches ?? 0) > 0);
                  const role = state.tactics.slotRoles[idx] ?? slot.defaultRole;
                  const coords = getVisualCoords(slot);
                  const displayedSlotPos = isMoving && liveShapePos ? liveShapePos.inferredPos : slot.position;
                  const isCustomPos = Boolean(state.tactics.customSlotPositions?.[idx]);

                  return (
                    <button
                      key={slot.index}
                      type="button"
                      draggable={pitchMode === 'swap' && Boolean(player)}
                      onDragStart={(e) => handleSlotDragStart(e, idx, player?.id)}
                      onDragEnd={() => {
                        setDragPlayerId(null);
                        setDragFromSlot(null);
                        setHoverSlot(null);
                      }}
                      onDragOver={(e) => {
                        if (pitchMode === 'swap') {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (hoverSlot !== idx) setHoverSlot(idx);
                        }
                      }}
                      onDragLeave={() => {
                        if (hoverSlot === idx) setHoverSlot(null);
                      }}
                      onDrop={(e) => handleSlotDrop(e, idx)}
                      onPointerDown={(e) => handleShapePointerDown(e, idx)}
                      onPointerMove={(e) => handleShapePointerMove(e, idx)}
                      onPointerUp={(e) => handleShapePointerUp(e, idx)}
                      onClick={(e) => handleSlotClick(idx, e)}
                      style={{ left: `${coords.x}%`, top: `${coords.y}%`, touchAction: pitchMode === 'shape' ? 'none' : undefined }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group focus:outline-none ${
                        isMoving ? 'z-30 cursor-grabbing transition-none' : pitchMode === 'shape' ? 'z-20 cursor-move transition-all duration-75' : 'z-10 cursor-grab active:cursor-grabbing transition-all duration-150'
                      }`}
                    >
                      <div className="relative">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-full border-2 font-mono text-xs font-bold tabular-nums shadow-md transition-transform ${fitRingClass(
                            fit.tier,
                            isSelected,
                            isInjured || isSuspended,
                            isHover,
                            isArmed,
                          )}`}
                        >
                          {player ? (
                            fit.tier === 'awkward' ? (
                              <span className="leading-none flex flex-col items-center">
                                <span className="text-[11px]">{effOvr}</span>
                                <span className="text-[8px] opacity-75 line-through">{player.overall}</span>
                              </span>
                            ) : (
                              player.overall
                            )
                          ) : (
                            displayedSlotPos
                          )}
                        </div>
                        {player && (
                          <span
                            className={`absolute -right-1.5 -top-1 rounded border px-1 py-0 font-mono text-[8px] font-bold leading-[13px] ${
                              isInjured
                                ? 'border-rose-400 bg-rose-700 text-white'
                                : isSuspended
                                  ? 'border-amber-400 bg-amber-600 text-white'
                                  : fit.tier === 'natural'
                                    ? 'border-emerald-400/70 bg-[#0b2319] text-emerald-300'
                                    : fit.tier === 'accomplished'
                                      ? 'border-sky-400/70 bg-[#0c2130] text-sky-300'
                                      : fit.tier === 'partial'
                                        ? 'border-amber-400/70 bg-[#2b1f09] text-amber-300'
                                        : 'border-rose-400 bg-rose-900 text-rose-100'
                            }`}
                          >
                            {isInjured ? 'INJ' : isSuspended ? 'SUS' : player.position}
                          </span>
                        )}
                        {pitchMode === 'shape' && (
                          <span className="absolute -left-1.5 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-sky-600 text-white shadow">
                            <GripHorizontal className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>

                      <div
                        className={`mt-1 rounded px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap leading-none shadow-sm ${
                          isHover
                            ? 'bg-emerald-600 text-white'
                            : isCustomPos && pitchMode === 'shape'
                              ? 'bg-sky-950/95 text-sky-200 border border-sky-500/40'
                              : 'bg-[#0b0f14]/92 text-zinc-100'
                        }`}
                      >
                        {player ? player.name.split(' ').slice(-1)[0] : 'Empty'}
                        <span className={`ml-1 font-mono ${fit.tier === 'awkward' ? 'text-rose-400' : 'text-zinc-400'}`}>
                          {displayedSlotPos}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[9px] text-zinc-300/80 whitespace-nowrap leading-none">
                        {pitchMode === 'shape' && isMoving ? `Drop → ${displayedSlotPos}` : role.split(' ')[0]}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Fit Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" /> Natural
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-sky-400" /> Secondary
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-400" /> Same Line
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-500" /> Out of Position
                  </span>
                </div>
                <span className="text-zinc-500 truncate max-w-[260px]" title={formation.summary}>
                  {formation.summary}
                </span>
              </div>

              {/* Substitutes Bench — Clean 3x3 Grid */}
              <div className="border-t border-zinc-800/80 pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-zinc-400" />
                    Substitutes Bench ({benchPlayers.length})
                  </span>
                  <span className="text-zinc-500">
                    {selectedSlot !== null ? (
                      <>
                        Click or drag to place at <strong className="text-emerald-400">{selectedDef.position}</strong>
                      </>
                    ) : (
                      'Drag onto pitch or click to swap into best XI slot'
                    )}
                  </span>
                </div>

                {benchPlayers.length === 0 ? (
                  <div className="rounded-md border border-dashed border-zinc-800 bg-[#0b1016] px-3 py-4 text-center text-[11px] text-zinc-500">
                    All available squad players are in the Starting XI.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {benchPlayers.map((bp) => {
                      const unavail = getUnavailableReason(bp);
                      const bpFit = selectedSlot !== null
                        ? getPositionFitInfo(bp.position, bp.secondaryPositions, selectedDef.position)
                        : null;
                      return (
                        <button
                          key={bp.id}
                          type="button"
                          draggable
                          onDragStart={(e) => handleExternalDragStart(e, bp.id)}
                          onDragEnd={() => {
                            setDragPlayerId(null);
                            setDragFromSlot(null);
                            setHoverSlot(null);
                          }}
                          onClick={() => {
                            if (unavail) return;
                            onSwapPlayer(findBestTargetSlot(bp), bp.id);
                          }}
                          title={unavail ? `Unavailable: ${unavail}` : `Click to swap ${bp.name} into ${selectedSlot !== null ? selectedDef.position : 'best XI slot'}, or drag onto pitch`}
                          className={`group flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left transition-colors ${
                            bp.injury
                              ? 'border-rose-500/35 bg-rose-950/20 text-rose-300 opacity-75 cursor-not-allowed'
                              : (bp.suspendedMatches ?? 0) > 0
                                ? 'border-amber-500/35 bg-amber-950/20 text-amber-200 opacity-75 cursor-not-allowed'
                                : bpFit?.tier === 'natural'
                                  ? 'border-emerald-500/45 bg-[#0d1915] hover:border-emerald-400 text-zinc-100 cursor-grab active:cursor-grabbing'
                                  : 'border-zinc-800 bg-[#0e141b] hover:border-emerald-500/60 text-zinc-200 cursor-grab active:cursor-grabbing'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`font-mono text-xs font-bold tabular-nums shrink-0 ${getOverallToneClass(bp.overall)}`}>
                              {bp.overall}
                            </span>
                            <div className="min-w-0 leading-tight">
                              <div className="text-[11px] font-medium truncate">
                                {bp.name.split(' ').slice(-1)[0]}
                              </div>
                              <div className="font-mono text-[10px] text-zinc-400 whitespace-nowrap">
                                {bp.position} · {bp.fitness}%
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0 font-mono text-[9px] font-semibold">
                            {bp.injury ? (
                              <span className="text-rose-400">INJ {bp.injury.weeksRemaining}w</span>
                            ) : (bp.suspendedMatches ?? 0) > 0 ? (
                              <span className="text-amber-400">SUS {bp.suspendedMatches}m</span>
                            ) : bpFit ? (
                              <span
                                className={
                                  bpFit.tier === 'natural'
                                    ? 'text-emerald-400'
                                    : bpFit.tier === 'accomplished'
                                      ? 'text-sky-400'
                                      : bpFit.tier === 'partial'
                                        ? 'text-amber-400'
                                        : 'text-rose-400'
                                }
                              >
                                {bpFit.shortLabel}
                              </span>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Selected Slot Role & Instructions OR Quick Squad Picker */}
            <div className="xl:col-span-5 rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden flex flex-col">
              {/* Right Panel Mode Switcher */}
              <div className="flex border-b border-zinc-800">
                <button
                  type="button"
                  onClick={() => setRightMode('picker')}
                  className={`flex-1 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    rightMode === 'picker'
                      ? 'border-b-2 border-emerald-500 text-zinc-100 bg-[#141c27]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Quick Squad Picker ({benchPlayers.length + reservePlayers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRightMode('slot')}
                  className={`flex-1 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    rightMode === 'slot'
                      ? 'border-b-2 border-emerald-500 text-zinc-100 bg-[#141c27]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Role &amp; Instructions {selectedSlot !== null ? `(${selectedDef.position})` : ''}
                </button>
              </div>

              {rightMode === 'picker' ? (
                <div className="p-4 space-y-3">
                  <div className="text-[11px] text-zinc-400">
                    {selectedSlot !== null ? (
                      <>
                        Swapping into <strong className="text-emerald-400">{selectedDef.position}</strong> ({selectedPlayer?.name ?? 'Empty'})
                      </>
                    ) : (
                      'One-click swap Bench or Reserve players into their best XI slot, or drag onto the pitch.'
                    )}
                  </div>

                  {/* Filter + Search */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-0.5 rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                      {(
                        [
                          { id: 'ALL', label: `All (${benchPlayers.length + reservePlayers.length})` },
                          { id: 'BENCH', label: `Bench (${benchPlayers.length})` },
                          { id: 'RES', label: `Res (${reservePlayers.length})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setPickerFilter(f.id)}
                          className={`rounded px-2 py-1 text-[10px] font-semibold whitespace-nowrap ${
                            pickerFilter === f.id ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <div className="relative flex-1 min-w-[120px]">
                      <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-500" />
                      <input
                        type="text"
                        value={pickerSearch}
                        onChange={(e) => setPickerSearch(e.target.value)}
                        placeholder="Filter name / pos..."
                        className="w-full rounded-md border border-zinc-800 bg-[#0b0f14] pl-7 pr-2 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Scrollable Picker List */}
                  <div className="max-h-[540px] overflow-y-auto divide-y divide-zinc-800/60 rounded-md border border-zinc-800 bg-[#0b1016]">
                    {quickPickerList.length === 0 ? (
                      <div className="px-3 py-8 text-center text-xs text-zinc-500">
                        No bench or reserve players match this filter.
                      </div>
                    ) : (
                      quickPickerList.map((p) => {
                        const isBench = benchSet.has(p.id);
                        const unavail = getUnavailableReason(p);
                        const targetIdx = findBestTargetSlot(p);
                        const targetPos = selectedSlot !== null ? selectedDef.position : (effectiveSlots[targetIdx]?.position ?? p.position);
                        const fit = selectedSlot !== null ? getPositionFitInfo(p.position, p.secondaryPositions, selectedDef.position) : null;
                        return (
                          <div
                            key={p.id}
                            draggable
                            onDragStart={(e) => handleExternalDragStart(e, p.id)}
                            onDragEnd={() => {
                              setDragPlayerId(null);
                              setDragFromSlot(null);
                              setHoverSlot(null);
                            }}
                            className={`flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-zinc-800/35 transition-colors cursor-grab active:cursor-grabbing ${
                              unavail ? 'opacity-65' : ''
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onOpenPlayer(p.id)}
                              className="flex items-center gap-2.5 min-w-0 text-left group"
                            >
                              <span className={`w-6 font-mono text-xs font-bold tabular-nums shrink-0 ${getOverallToneClass(p.overall)}`}>
                                {p.overall}
                              </span>
                              <div className="min-w-0">
                                <div className="font-medium text-zinc-100 group-hover:text-emerald-400 truncate">
                                  {p.name}
                                </div>
                                <div className="font-mono text-[10px] text-zinc-500 whitespace-nowrap">
                                  <span className={isBench ? 'text-sky-400' : 'text-zinc-500'}>
                                    {isBench ? 'BENCH' : 'RES'}
                                  </span>
                                  {' · '}
                                  <span className="text-zinc-300">{p.position}</span>
                                  {' · '}
                                  <span className={p.fitness < 75 ? 'text-amber-400' : 'text-zinc-400'}>{p.fitness}% FIT</span>
                                  {p.injury && <span className="text-rose-400"> · INJ {p.injury.weeksRemaining}w</span>}
                                  {(p.suspendedMatches ?? 0) > 0 && <span className="text-amber-400"> · SUS {p.suspendedMatches}m</span>}
                                </div>
                              </div>
                            </button>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {fit && (
                                <span
                                  className={`font-mono text-[10px] font-semibold tabular-nums ${
                                    fit.tier === 'natural'
                                      ? 'text-emerald-400'
                                      : fit.tier === 'accomplished'
                                        ? 'text-sky-400'
                                        : fit.tier === 'partial'
                                          ? 'text-amber-400'
                                          : 'text-rose-400'
                                  }`}
                                >
                                  {fit.shortLabel}
                                </span>
                              )}
                              <button
                                type="button"
                                disabled={Boolean(unavail)}
                                onClick={() => onSwapPlayer(targetIdx, p.id)}
                                title={unavail ? `Unavailable: ${unavail}` : `Swap ${p.name} into ${targetPos}`}
                                className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:border-zinc-800 disabled:bg-zinc-900 disabled:text-zinc-500 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                              >
                                {selectedSlot !== null ? `Put ${targetPos}` : `To ${targetPos}`}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : selectedSlot === null ? (
                <div className="p-8 text-center space-y-3">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-zinc-700 bg-[#0b1118] text-zinc-400">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="text-sm font-semibold text-zinc-200">Select a Pitch Slot</div>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                    Click any player on the pitch to customize their slot position, role, and individual instructions.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRightMode('picker')}
                    className="rounded-md border border-emerald-500/45 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                  >
                    Back to Quick Picker
                  </button>
                </div>
              ) : (
                <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[760px]">
                  {/* Selected player summary */}
                  <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                        <span>Slot {selectedSlot + 1} · {selectedDef.position}</span>
                        {selectedFit && (
                          <span className={`font-mono text-[10px] font-semibold ${
                            selectedFit.tier === 'natural'
                              ? 'text-emerald-400'
                              : selectedFit.tier === 'accomplished'
                                ? 'text-sky-400'
                                : selectedFit.tier === 'partial'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                          }`}>
                            · {selectedFit.label} ({Math.round(selectedFit.multiplier * 100)}%)
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-base font-semibold text-zinc-100 truncate">
                          {selectedPlayer ? selectedPlayer.name : 'Unassigned'}
                        </span>
                        {selectedPlayer && selectedFit && (
                          <span className="font-mono text-xs tabular-nums text-zinc-400">
                            <strong className={getOverallToneClass(selectedPlayer.overall)}>{selectedPlayer.overall}</strong>
                            {selectedFit.multiplier < 1 && (
                              <span className={selectedFit.tier === 'awkward' ? ' text-rose-400' : ' text-amber-300'}>
                                {' '}→ {Math.round(selectedPlayer.overall * selectedFit.multiplier)}
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                      {selectedPlayer && (
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px]">
                          <span className="text-zinc-400">
                            Plays: <strong className="font-mono text-zinc-200">{selectedPlayer.position}</strong>
                            {selectedPlayer.secondaryPositions.length > 0 && (
                              <span className="font-mono text-zinc-400"> / {selectedPlayer.secondaryPositions.join(', ')}</span>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenPlayer(selectedPlayer.id)}
                            className="font-medium text-emerald-400 hover:text-emerald-300"
                          >
                            Full profile →
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setPitchMode('swap');
                          setSwapArmedSlot((prev) => (prev === selectedSlot ? null : selectedSlot));
                        }}
                        className={`flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          swapArmedSlot === selectedSlot
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-zinc-700 bg-[#0e141b] text-zinc-200 hover:border-emerald-500 hover:text-emerald-300'
                        }`}
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        {swapArmedSlot === selectedSlot ? 'Click Teammate' : 'Swap on Pitch'}
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onResetSlotInstructions(selectedSlot)}
                          className="flex items-center gap-1 text-[10px] text-zinc-400 hover:text-zinc-100 whitespace-nowrap"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSlot(null);
                            setSwapArmedSlot(null);
                            setRightMode('picker');
                          }}
                          className="flex items-center gap-1 rounded border border-zinc-700 bg-[#0b1118] px-1.5 py-0.5 text-[10px] text-zinc-300 hover:border-zinc-500 hover:text-white"
                        >
                          <X className="h-3 w-3" />
                          Done
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Slot Position Changer */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-300">Slot Position Type</span>
                      <span className="text-[10px] text-zinc-500">Reassign freely</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {ALL_POSITIONS.map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => onSetSlotPosition(selectedSlot, pos)}
                          className={`rounded border py-1 font-mono text-[11px] font-semibold transition-colors ${
                            selectedDef.position === pos
                              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                              : selectedPlayer?.position === pos
                                ? 'border-emerald-500/40 bg-emerald-500/8 text-emerald-300 hover:border-emerald-400'
                                : 'border-zinc-800 bg-[#0e141b] text-zinc-400 hover:border-zinc-600 hover:text-zinc-100'
                          }`}
                          title={selectedPlayer?.position === pos ? `${selectedPlayer.name}'s natural position` : `Set slot to ${pos}`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Candidate Swap List */}
                  <div className="space-y-1.5 border-t border-zinc-800 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-300">Best Replacements for {selectedDef.position}</span>
                      <span className="text-[10px] text-zinc-500">By fit</span>
                    </div>
                    <div className="max-h-36 overflow-y-auto rounded-md border border-zinc-800 bg-[#0c1118] divide-y divide-zinc-800/60">
                      {slotCandidates.slice(0, 10).map(({ p, fit, eff, inSlotIdx, unavail }) => (
                        <button
                          key={p.id}
                          type="button"
                          disabled={Boolean(unavail)}
                          onClick={() => onSwapPlayer(selectedSlot, p.id)}
                          title={unavail ? `Unavailable: ${unavail}` : `Put ${p.name} at ${selectedDef.position}`}
                          className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-zinc-800/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="w-7 font-mono text-[10px] font-semibold text-zinc-400">{p.position}</span>
                            <span className="truncate text-xs text-zinc-200">{p.name}</span>
                            {inSlotIdx !== -1 && (
                              <span className="font-mono text-[9px] text-zinc-500">
                                ↔ {effectiveSlots[inSlotIdx]?.position}
                              </span>
                            )}
                            {p.injury && <span className="font-mono text-[9px] text-rose-400">INJ</span>}
                            {(p.suspendedMatches ?? 0) > 0 && <span className="font-mono text-[9px] text-amber-400">SUS</span>}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] tabular-nums">
                            <span className={`text-[9px] font-semibold ${
                              fit.tier === 'natural' ? 'text-emerald-400' : fit.tier === 'accomplished' ? 'text-sky-400' : fit.tier === 'partial' ? 'text-amber-400' : 'text-rose-400'
                            }`}>
                              {fit.shortLabel}
                            </span>
                            <span className="text-zinc-200 font-semibold">{eff}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Player Role Assignment */}
                  <div className="space-y-2 border-t border-zinc-800 pt-3">
                    <div className="text-xs font-medium text-zinc-300">Role Assignment</div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDef.allowedRoles.map((role) => (
                        <button
                          key={role}
                          type="button"
                          onClick={() => onSetSlotRole(selectedSlot, role)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            selectedRole === role
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                              : 'border-zinc-700 bg-[#0e141b] text-zinc-400 hover:text-zinc-100'
                          }`}
                        >
                          {role}
                        </button>
                      ))}
                    </div>
                    <div className="rounded-md bg-[#0d131a] px-3 py-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-emerald-300">{selectedRole}</span>
                        <span className="font-mono text-[10px] font-bold text-emerald-400">
                          {ROLE_MODIFIERS[selectedRole].shortTag}
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-300 leading-snug">{ROLE_MODIFIERS[selectedRole].label}</div>
                      <div className="text-[10px] text-zinc-400 leading-snug pt-1">
                        <strong className="text-sky-400">In poss:</strong> {ROLE_MODIFIERS[selectedRole].inPossession}
                      </div>
                      <div className="text-[10px] text-zinc-400 leading-snug">
                        <strong className="text-amber-400">Out of poss:</strong> {ROLE_MODIFIERS[selectedRole].outOfPossession}
                      </div>
                    </div>
                  </div>

                  {/* Individual Instructions */}
                  <div className="space-y-2.5 border-t border-zinc-800 pt-3">
                    <div className="text-xs font-medium text-zinc-300">Individual Instructions</div>
                    <InstructionSegmented
                      label="Forward Runs"
                      value={selectedIns.forwardRuns}
                      options={[
                        { id: 'stay-back', label: 'Stay Back' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'get-forward', label: 'Get Forward' },
                      ]}
                      onChange={(v) => onSetSlotInstruction(selectedSlot, 'forwardRuns', v)}
                    />
                    <InstructionSegmented
                      label="Shooting Bias"
                      value={selectedIns.shooting}
                      options={[
                        { id: 'work-ball', label: 'Work Into Box' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'shoot-more', label: 'Shoot More' },
                      ]}
                      onChange={(v) => onSetSlotInstruction(selectedSlot, 'shooting', v)}
                    />
                    <InstructionSegmented
                      label="Passing Risk"
                      value={selectedIns.passingRisk}
                      options={[
                        { id: 'play-safe', label: 'Play Safe' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'take-risks', label: 'Take Risks' },
                      ]}
                      onChange={(v) => onSetSlotInstruction(selectedSlot, 'passingRisk', v)}
                    />
                    <InstructionSegmented
                      label="Pressing Duty"
                      value={selectedIns.pressing}
                      options={[
                        { id: 'hold-shape', label: 'Hold Shape' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'press-more', label: 'Press More' },
                      ]}
                      onChange={(v) => onSetSlotInstruction(selectedSlot, 'pressing', v)}
                    />
                    <InstructionSegmented
                      label="Tackling Intensity"
                      value={selectedIns.tackling}
                      options={[
                        { id: 'stay-on-feet', label: 'Stay On Feet' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'tackle-harder', label: 'Tackle Harder' },
                      ]}
                      onChange={(v) => onSetSlotInstruction(selectedSlot, 'tackling', v)}
                    />
                    <InstructionSegmented
                      label="Positioning"
                      value={selectedIns.movement}
                      options={[
                        { id: 'hold-position', label: 'Hold Position' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'roam', label: 'Roam Free' },
                      ]}
                      onChange={(v) => onSetSlotInstruction(selectedSlot, 'movement', v)}
                    />
                    <InstructionSegmented
                      label="Channel Width"
                      value={selectedIns.flankBehavior}
                      options={[
                        { id: 'cut-inside', label: 'Cut Inside' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'stay-wider', label: 'Stay Wider' },
                      ]}
                      onChange={(v) => onSetSlotInstruction(selectedSlot, 'flankBehavior', v)}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: TACTICS & STYLE ==================== */}
      {mainTab === 'style' && (
        <div className="space-y-5">
          {/* Compact Preset Selector Bar (horizontal scrollable strip + optional expand) */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-zinc-300">
                <strong className="text-zinc-100">
                  {activePresetDef
                    ? activePresetDef.name
                    : state.tactics.customTacticName ?? (hasCustomShape ? 'Custom Shape & Blueprint' : 'Custom Blueprint')}
                </strong>
                {activePresetDef && (
                  <span className="ml-2 hidden md:inline text-[11px] text-zinc-400">
                    <span className="text-emerald-400">{activePresetDef.strengths}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="text-amber-300/90">{activePresetDef.risks}</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPresetsExpanded((v) => !v)}
                  className="flex items-center gap-1 rounded-md border border-zinc-700 bg-[#0e141b] px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:border-zinc-500 hover:text-zinc-100 whitespace-nowrap"
                >
                  {presetsExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {presetsExpanded ? 'Compact Strip' : `All ${TACTICAL_PRESETS.length} Styles`}
                </button>
                <button
                  type="button"
                  onClick={() => setBuilderOpen(true)}
                  className="flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/12 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Build Custom Tactic
                </button>
              </div>
            </div>

            {/* Compact horizontal strip by default, or grid when expanded */}
            <div
              className={
                presetsExpanded
                  ? 'grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'
                  : 'flex gap-2 overflow-x-auto pb-1.5'
              }
            >
              {TACTICAL_PRESETS.map((preset) => {
                const active = state.tactics.activePreset === preset.id;
                const fit = evaluatePresetFit(squad, preset);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSwapArmedSlot(null);
                      onApplyPreset(preset.id);
                    }}
                    title={`${preset.summary}\nIdeal for: ${preset.idealFor}${fit.weakestTrait !== 'None' ? `\nWarning: Low squad ${fit.weakestTrait}` : ''}`}
                    className={`rounded-md border px-3 py-2 text-left transition-colors ${
                      presetsExpanded ? 'w-full' : 'shrink-0 min-w-[148px]'
                    } ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/14 text-emerald-200'
                        : 'border-zinc-800 bg-[#0e141b] text-zinc-300 hover:border-zinc-600 hover:text-zinc-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold truncate">{preset.name}</span>
                      <span
                        className={`font-mono text-[10px] font-bold shrink-0 tabular-nums ${
                          fit.fitPct >= 78 ? 'text-emerald-400' : fit.fitPct >= 60 ? 'text-sky-400' : 'text-rose-400'
                        }`}
                      >
                        {fit.fitPct}%
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] text-zinc-500">
                      <span>{preset.formation}</span>
                      <span className={fit.errorRisk >= 56 ? 'text-amber-400' : 'text-zinc-500'}>
                        {fit.errorRisk >= 56 ? 'High Err' : preset.shortTag}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Saved Custom Tactics Library */}
            {savedTactics.length > 0 && (
              <div className="border-t border-zinc-800/80 pt-2.5 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-zinc-500 mr-1">My Tactics:</span>
                {savedTactics.map((ct) => {
                  const isCurr = state.tactics.customTacticName === ct.name && state.tactics.activePreset === 'custom';
                  return (
                    <div
                      key={ct.id}
                      className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] ${
                        isCurr ? 'border-sky-500/60 bg-sky-500/15 text-sky-200' : 'border-zinc-700 bg-[#0d131a] text-zinc-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onLoadCustomTactic(ct.id)}
                        className="font-medium hover:text-white whitespace-nowrap"
                        title={ct.summary}
                      >
                        {ct.name} <span className="font-mono text-[10px] text-zinc-400">{ct.formation}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomTactic(ct.id)}
                        className="text-zinc-500 hover:text-rose-400"
                        title="Delete custom tactic"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Unified Quick Tactical Instructions Strip (synced with Matchday) */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-100">Core Tactical Shape</span>
              <span className="font-mono text-[10px] text-emerald-400">Synced with Pre-Match &amp; Live Touchline</span>
            </div>
            <TacticalQuickBar tactics={state.tactics} onChange={onUpdateField} />
          </div>

          {/* Live Side-by-Side Tuning: Team Sliders (Left) | Match Engine Tactical Impact (Right) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            {/* Left: Team Sliders */}
            <div className="lg:col-span-6 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-4">
              <div className="border-b border-zinc-800/80 pb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">Fine-Tune Sliders</h2>
                </div>
                <span className="font-mono text-[11px] text-emerald-400 font-semibold">{formation.shortLabel}</span>
              </div>

              <div className="space-y-4">
                {SLIDER_META.map((meta) => {
                  const val = sliders[meta.key];
                  return (
                    <div key={meta.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-200">{meta.label}</span>
                        <span className="font-mono text-emerald-400 font-bold tabular-nums">{val}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={val}
                        onChange={(e) => onSetSlider(meta.key, parseInt(e.target.value, 10))}
                        className="w-full accent-emerald-500 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                      />
                      <div className="flex items-center justify-between text-[10px] text-zinc-500 gap-2">
                        <span>{meta.leftLabel}</span>
                        <span className="hidden sm:inline text-zinc-600 truncate">{meta.effectHint}</span>
                        <span>{meta.rightLabel}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Live Match Engine Tactical Impact + Transition / Set Pieces + Identity */}
            <div className="lg:col-span-6 rounded-lg border border-zinc-800 bg-[#111720] p-5 space-y-5">
              <div className="border-b border-zinc-800/80 pb-3 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-zinc-100">Match Engine Impact</h2>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono font-bold text-emerald-300">
                      {sig.shortTag}
                    </span>
                    <span className="text-zinc-400">{sig.name}</span>
                  </div>
                  <div className="text-[11px] text-zinc-500">{sig.chanceProfile}</div>
                </div>
                <div className="w-[116px] shrink-0">
                  <MiniPitchDiagram tactics={state.tactics} compact />
                </div>
              </div>

              {/* Transition & Set Pieces Dropdowns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-zinc-400">Transition Focus</span>
                  <select
                    value={state.tactics.transition}
                    onChange={(e) => onUpdateField('transition', e.target.value as TransitionStyle)}
                    className="w-full rounded-md border border-zinc-700 bg-[#0b1016] px-2.5 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="Hold Shape">Hold Shape</option>
                    <option value="Balanced">Balanced</option>
                    <option value="Counter-Attack">Counter-Attack</option>
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-zinc-400">Set-Piece Focus</span>
                  <select
                    value={state.tactics.setPieceFocus}
                    onChange={(e) => onUpdateField('setPieceFocus', e.target.value as SetPieceFocus)}
                    className="w-full rounded-md border border-zinc-700 bg-[#0b1016] px-2.5 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="Balanced">Balanced</option>
                    <option value="Near Post">Near Post</option>
                    <option value="Far Post">Far Post</option>
                    <option value="Short Routines">Short Routines</option>
                  </select>
                </label>
              </div>

              {/* 6 Live Impact Bars */}
              <div className="space-y-3">
                {[
                  { label: 'Possession Control', val: profile.possessionControl, tone: 'bg-emerald-500' },
                  { label: 'Counter Threat', val: profile.counterThreat, tone: 'bg-sky-400' },
                  { label: 'Pressing Efficiency', val: profile.pressingEfficiency, tone: 'bg-emerald-500' },
                  { label: 'Build-Up Security', val: profile.buildupSecurity, tone: 'bg-sky-400' },
                  { label: 'Set-Piece Threat', val: profile.setPieceThreat, tone: 'bg-cyan-400' },
                  { label: 'Foul & Card Risk', val: profile.foulRisk, tone: profile.foulRisk >= 68 ? 'bg-amber-500' : 'bg-zinc-500' },
                ].map((m) => (
                  <div key={m.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-300">{m.label}</span>
                      <span className="font-mono font-bold tabular-nums text-zinc-100">{m.val}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-150 ${m.tone}`} style={{ width: `${m.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Compact Tactical Identity Readout */}
              <div className="border-t border-zinc-800/80 pt-3.5 space-y-2.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-zinc-400">
                  <span>
                    Poss{' '}
                    <strong className={sig.possessionShift >= 0 ? 'text-emerald-300' : 'text-amber-300'}>
                      {sig.possessionShift >= 0 ? `+${sig.possessionShift}%` : `${sig.possessionShift}%`}
                    </strong>
                  </span>
                  <span>
                    Press <strong className="text-sky-300">{sig.maxPressers}-man</strong>
                  </span>
                  <span>
                    Stamina{' '}
                    <strong className={sig.staminaDrainMult >= 1.18 ? 'text-rose-300' : 'text-emerald-300'}>
                      {sig.staminaDrainMult.toFixed(2)}x
                    </strong>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="rounded-md bg-[#0b1016] px-2.5 py-2">
                    <div className="text-[10px] text-zinc-500">Build-Up</div>
                    <div className="font-medium text-zinc-200 mt-0.5">{sig.buildUpLabel}</div>
                  </div>
                  <div className="rounded-md bg-[#0b1016] px-2.5 py-2">
                    <div className="text-[10px] text-zinc-500">Pressing</div>
                    <div className="font-medium text-zinc-200 mt-0.5">{sig.pressingLabel}</div>
                  </div>
                  <div className="rounded-md bg-[#0b1016] px-2.5 py-2">
                    <div className="text-[10px] text-zinc-500">Transitions</div>
                    <div className="font-medium text-zinc-200 mt-0.5">{sig.transitionLabel}</div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                  <span className="text-emerald-400">
                    Beats: <span className="text-zinc-300">{sig.beats.join(', ')}</span>
                  </span>
                  <span className="text-amber-300">
                    Vulnerable to: <span className="text-zinc-300">{sig.vulnerableTo.join(', ')}</span>
                  </span>
                </div>
              </div>

              {/* Dynamic Synergy Diagnostics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-zinc-800/80 pt-3.5">
                {profile.synergyNotes.map((n) => (
                  <div key={n.label} className="rounded-md bg-[#0b1016] px-3 py-2">
                    <div
                      className={`text-[11px] font-semibold ${
                        n.tone === 'emerald' ? 'text-emerald-400' : n.tone === 'amber' ? 'text-amber-400' : 'text-sky-400'
                      }`}
                    >
                      {n.label}
                    </div>
                    <div className="mt-0.5 text-[10px] leading-snug text-zinc-400">{n.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SQUAD LIST ==================== */}
      {mainTab === 'squad' && (
        <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                First-Team Squad ({filteredSquad.length}/{squad.length})
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                {selectedSlot !== null ? (
                  <>
                    Evaluating fit for pitch slot <strong className="text-emerald-400">{selectedDef.position}</strong> ({selectedPlayer?.name ?? 'Empty'})
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSlot(null);
                        setSwapArmedSlot(null);
                        setRightMode('picker');
                      }}
                      className="ml-2 text-zinc-300 underline hover:text-white"
                    >
                      Clear slot
                    </button>
                  </>
                ) : (
                  'Showing each XI starter’s fit in their assigned slot. Click a player on Lineup & Pitch to compare replacements.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={squadSearch}
                  onChange={(e) => setSquadSearch(e.target.value)}
                  placeholder="Search player..."
                  className="w-40 rounded-md border border-zinc-700 bg-[#0e141b] pl-8 pr-2.5 py-1 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                {(['ALL', 'XI', 'BENCH', 'RESERVES', 'LOAN', 'GK', 'DEF', 'MID', 'FWD'] as SquadFilter[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSquadFilter(g)}
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                      squadFilter === g ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {g === 'RESERVES' ? 'RES' : g}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <select
                  value={squadSort}
                  onChange={(e) => setSquadSort(e.target.value as SquadSort)}
                  className="rounded-md border border-zinc-700 bg-[#0e141b] px-2 py-1 text-[11px] text-zinc-200"
                >
                  <option value="lineup">Sort: XI → Bench → Res</option>
                  <option value="ovr">Sort: Overall Rating</option>
                  <option value="fit">
                    {selectedSlot !== null ? `Sort: Best Fit (${selectedDef.position})` : 'Sort: Assigned Slot Fit'}
                  </option>
                  <option value="position">Sort: Position</option>
                  <option value="age">Sort: Age</option>
                  <option value="value">Sort: Market Value</option>
                  <option value="wage">Sort: Wage</option>
                  <option value="morale">Sort: Morale</option>
                  <option value="fitness">Sort: Fitness</option>
                  <option value="name">Sort: Name</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSquadSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  className="rounded-md border border-zinc-700 bg-[#0e141b] px-2 py-1 font-mono text-[11px] text-zinc-300 hover:border-emerald-500 hover:text-emerald-300"
                  title={squadSortDir === 'asc' ? 'Ascending — click to reverse' : 'Descending — click to reverse'}
                >
                  {squadSortDir === 'asc' ? '↑' : '↓'}
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] text-zinc-500">
                  <th className="px-4 py-2.5 text-left font-medium">Player</th>
                  <th className="px-2 py-2.5 text-left font-medium">Positions</th>
                  <th className="px-2 py-2.5 text-center font-medium">
                    {selectedSlot !== null ? `Fit (${selectedDef.position})` : 'Slot Fit'}
                  </th>
                  <th className="px-2 py-2.5 text-right font-medium">Age</th>
                  <th className="px-2 py-2.5 text-right font-medium">OVR</th>
                  <th className="px-2 py-2.5 text-right font-medium">FIT</th>
                  <th className="px-2 py-2.5 text-right font-medium">MOR</th>
                  <th className="px-2 py-2.5 text-right font-medium">G / A</th>
                  <th className="px-2 py-2.5 text-right font-medium">Avg</th>
                  <th className="px-2 py-2.5 text-right font-medium">Value</th>
                  <th className="px-2 py-2.5 text-right font-medium">Wage</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredSquad.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-8 text-center text-zinc-500">
                      No squad players match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredSquad.map((p) => {
                    const slotIdx = state.tactics.slotPlayerIds.indexOf(p.id);
                    const isStarter = slotIdx !== -1;
                    const isBench = benchSet.has(p.id) && !isStarter;
                    const isCurrentSelected = selectedSlot !== null && slotIdx === selectedSlot;
                    const unavailReason = getUnavailableReason(p);
                    const isBlockedFromXI = Boolean(unavailReason);

                    // Fixed Fit column logic:
                    // - When a pitch slot is selected, compare every player against selectedDef.position.
                    // - When no slot is selected, show starters' fit for their ACTUAL assigned XI slot, and '—' for Bench/Reserves.
                    const fitTargetPos = selectedSlot !== null
                      ? selectedDef.position
                      : isStarter
                        ? effectiveSlots[slotIdx]?.position
                        : null;
                    const fitInfo = fitTargetPos
                      ? getPositionFitInfo(p.position, p.secondaryPositions, fitTargetPos)
                      : null;
                    const effAtTarget = fitInfo ? Math.round(p.overall * fitInfo.multiplier) : null;
                    const avg = getAvgRating(p);
                    const targetSlotIdx = findBestTargetSlot(p);

                    return (
                      <tr
                        key={p.id}
                        draggable
                        onDragStart={(e) => handleExternalDragStart(e, p.id)}
                        onDragEnd={() => {
                          setDragPlayerId(null);
                          setDragFromSlot(null);
                          setHoverSlot(null);
                        }}
                        className={`h-10 border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/30 transition-colors cursor-grab active:cursor-grabbing ${
                          isCurrentSelected ? 'bg-emerald-500/8' : ''
                        }`}
                      >
                        <td className="px-4">
                          <button
                            type="button"
                            onClick={() => onOpenPlayer(p.id)}
                            className="flex flex-wrap items-center gap-1.5 text-left font-medium text-zinc-100 hover:text-emerald-400"
                          >
                            <span>{p.name}</span>
                            <span aria-hidden="true" className="text-zinc-600">·</span>
                            {isStarter ? (
                              <span className="font-mono text-[10px] font-semibold text-emerald-400">
                                XI {effectiveSlots[slotIdx]?.position}
                              </span>
                            ) : isBench ? (
                              <span className="font-mono text-[10px] font-semibold text-sky-400">
                                BENCH
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] text-zinc-500">
                                RES
                              </span>
                            )}
                            {p.injury && (
                              <span className="font-mono text-[10px] font-semibold text-rose-400">
                                INJ {p.injury.weeksRemaining}w
                              </span>
                            )}
                            {(p.suspendedMatches ?? 0) > 0 && (
                              <span className="font-mono text-[10px] font-semibold text-amber-400">
                                SUS {p.suspendedMatches}m
                              </span>
                            )}
                            {p.loanedToClubId && (
                              <span className="font-mono text-[10px] text-zinc-400">LOAN</span>
                            )}
                            {p.isBreakout && (
                              <span className="text-[10px] text-sky-400 font-normal">Breakout</span>
                            )}
                          </button>
                        </td>
                        <td className="px-2 font-mono text-zinc-300 whitespace-nowrap">
                          <span>{p.position}</span>
                          {p.secondaryPositions.length > 0 && (
                            <span className="ml-1 text-[10px] text-zinc-500">{p.secondaryPositions.join(', ')}</span>
                          )}
                        </td>
                        <td className="px-2 text-center">
                          {fitInfo && effAtTarget !== null ? (
                            <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${fitBadgeTone(fitInfo.tier)}`}>
                              {fitInfo.shortLabel} {effAtTarget}
                            </span>
                          ) : (
                            <span className="font-mono text-zinc-600" title="Bench/Reserve — select a pitch slot to evaluate positional fit">
                              —
                            </span>
                          )}
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums text-zinc-400">{p.age}</td>
                        <td className={`px-2 text-right font-mono font-semibold tabular-nums ${getOverallToneClass(p.overall)}`}>
                          {p.overall}
                        </td>
                        <td className={`px-2 text-right font-mono tabular-nums ${p.fitness < 75 ? 'text-amber-400' : 'text-zinc-300'}`}>
                          {p.fitness}%
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums text-zinc-300">{p.morale}%</td>
                        <td className="px-2 text-right font-mono tabular-nums text-zinc-300">
                          {p.stats.goals}/{p.stats.assists}
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums text-zinc-300">
                          {avg !== null ? avg.toFixed(1) : '—'}
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums text-zinc-200">{formatCurrency(p.marketValue)}</td>
                        <td className="px-2 text-right font-mono tabular-nums text-zinc-400">{formatWage(p.wage)}</td>
                        <td className="px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!isBench && onMoveToBench && (
                              <button
                                type="button"
                                onClick={() => onMoveToBench(p.id)}
                                className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-1 text-[10px] font-medium text-sky-300 hover:bg-sky-500/20 whitespace-nowrap"
                                title="Move player to Substitutes Bench"
                              >
                                Bench
                              </button>
                            )}
                            {(isStarter || isBench) && onMoveToReserves && (
                              <button
                                type="button"
                                onClick={() => onMoveToReserves(p.id)}
                                className="rounded border border-zinc-700 bg-[#0e141b] px-2 py-1 text-[10px] font-medium text-zinc-400 hover:border-amber-500/50 hover:text-amber-300 whitespace-nowrap"
                                title="Move player to Reserves"
                              >
                                Res
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSwapPlayer(targetSlotIdx, p.id)}
                              disabled={isCurrentSelected || (selectedSlot === null && isStarter) || isBlockedFromXI}
                              title={
                                isBlockedFromXI
                                  ? `Unavailable for XI: ${unavailReason}`
                                  : isCurrentSelected
                                    ? 'Already in this slot'
                                    : selectedSlot === null && isStarter
                                      ? 'Already in Starting XI'
                                      : undefined
                              }
                              className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:border-zinc-800 disabled:bg-zinc-900 disabled:text-zinc-500 disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                            >
                              {isCurrentSelected
                                ? 'In Slot'
                                : selectedSlot === null
                                  ? isStarter
                                    ? 'In XI'
                                    : `To XI (${effectiveSlots[targetSlotIdx]?.position ?? p.position})`
                                  : isStarter
                                    ? `Swap ${effectiveSlots[slotIdx]?.position}`
                                    : `Put ${selectedDef.position}`}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Custom Tactic Studio Modal */}
      <TacticBuilderModal
        open={builderOpen}
        currentTactics={state.tactics}
        squad={squad}
        tacticalFamiliarity={tacticalFamiliarity}
        onClose={() => setBuilderOpen(false)}
        onSave={(name, summary, override) => {
          onSaveCustomTactic(name, summary, override);
          setBuilderOpen(false);
        }}
      />
    </div>
  );
}

function InstructionSegmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="text-[11px] text-zinc-400">{label}</div>
      <div className="grid grid-cols-3 gap-1 rounded-md bg-[#0b0f14] p-1 border border-zinc-800/80">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`rounded py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              value === opt.id
                ? 'bg-emerald-600/90 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
