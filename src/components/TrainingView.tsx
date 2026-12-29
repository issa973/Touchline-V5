import { useMemo, useState } from 'react';
import {
  Dumbbell,
  Flame,
  ShieldCheck,
  Sparkles,
  Users,
  AlertTriangle,
  SlidersHorizontal,
  UserCheck,
  Star,
  Wand2,
} from 'lucide-react';
import {
  INTENSITY_MULTIPLIER,
  TRAINING_AUTO_PRESETS,
  TRAINING_FOCUSES,
  TRAINING_SESSIONS,
  TRAINING_SESSION_LIST,
  TRAINING_TEMPLATES,
  buildDefaultTrainingState,
  computeTrainingQuality,
} from '../data/training';
import { getEligibleTraitsForPosition } from '../data/traits';
import { getRetrainablePositions } from '../data/formations';
import type {
  ActiveTab,
  AutoTrainingPresetId,
  GameState,
  PlayerTrait,
  Position,
  StaffDelegationMode,
  TrainingFocus,
  TrainingIntensity,
  TrainingSessionId,
  TrainingTemplateId,
} from '../types/game';
import { getOverallToneClass } from '../utils/format';
import { SquadSortBar, comparePositions, type SortDir } from './shared/SquadSortBar';

interface TrainingViewProps {
  state: GameState;
  onApplyTemplate: (templateId: TrainingTemplateId) => void;
  onSetIntensity: (intensity: TrainingIntensity) => void;
  onSetDaySession: (dayIdx: number, slotIdx: 0 | 1 | 2, sessionId: TrainingSessionId) => void;
  onSetPlayerFocus: (playerId: string, focus: TrainingFocus) => void;
  onSetDelegationMode: (mode: StaffDelegationMode) => void;
  onSetAutoPreset: (presetId: AutoTrainingPresetId) => void;
  onAutoFillFocuses: () => void;
  onOpenPlayer: (playerId: string) => void;
  onSetPlayerTraitGoal?: (playerId: string, trait: PlayerTrait | undefined) => void;
  onSetRetrainingPosition?: (playerId: string, position: Position | null) => void;
  onHireCoach?: (coachId: string) => void;
  onFireCoach?: (coachId: string) => void;
  onRefreshStaffMarket?: () => void;
  onNavigate?: (tab: ActiveTab) => void;
}

export function TrainingView({
  state,
  onApplyTemplate,
  onSetIntensity,
  onSetDaySession,
  onSetPlayerFocus,
  onSetDelegationMode,
  onSetAutoPreset,
  onAutoFillFocuses,
  onOpenPlayer,
  onSetPlayerTraitGoal,
  onSetRetrainingPosition,
  onHireCoach,
  onFireCoach,
  onRefreshStaffMarket,
  onNavigate,
}: TrainingViewProps) {
  const [editingCell, setEditingCell] = useState<{ dayIdx: number; slotIdx: 0 | 1 | 2 } | null>(null);
  const [focusSearch, setFocusSearch] = useState('');
  const [sortBy, setSortBy] = useState<'ovr' | 'age' | 'fitness' | 'sharpness' | 'xp' | 'pos' | 'name'>('ovr');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const training = state.training ?? buildDefaultTrainingState(userClub.reputation);
  const trainingMode: StaffDelegationMode = state.delegation?.trainingMode ?? 'assisted';
  const activePreset: AutoTrainingPresetId = state.delegation?.trainingPreset ?? 'balanced-fitness';
  const intMult = INTENSITY_MULTIPLIER[training.intensity];
  const quality = computeTrainingQuality(
    state.facilities.training.level,
    state.facilities.medical.level,
    training.coaches,
    state.facilities.training.techEra,
    state.facilities.medical.techEra,
  );

  const squad = useMemo(() => {
    const mult = sortDir === 'asc' ? 1 : -1;
    return state.players
      .filter((p) => p.clubId === state.userClubId && !p.isYouthProspect)
      .filter(
        (p) =>
          !focusSearch.trim() ||
          p.name.toLowerCase().includes(focusSearch.toLowerCase()) ||
          p.position.toLowerCase().includes(focusSearch.toLowerCase()),
      )
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name) * mult;
        if (sortBy === 'pos') return comparePositions(a.position, b.position) * mult;
        if (sortBy === 'age') return (a.age - b.age) * mult;
        if (sortBy === 'fitness') return (a.fitness - b.fitness) * mult;
        if (sortBy === 'sharpness') return (a.sharpness - b.sharpness) * mult;
        if (sortBy === 'xp') return ((a.xpProgress ?? 0) - (b.xpProgress ?? 0)) * mult;
        return (a.overall - b.overall) * mult;
      });
  }, [state.players, state.userClubId, focusSearch, sortBy, sortDir]);

  const avgFitness = useMemo(() => {
    const all = state.players.filter((p) => p.clubId === state.userClubId && !p.isYouthProspect);
    return all.length ? Math.round(all.reduce((s, p) => s + p.fitness, 0) / all.length) : 90;
  }, [state.players, state.userClubId]);

  const avgSharpness = useMemo(() => {
    const all = state.players.filter((p) => p.clubId === state.userClubId && !p.isYouthProspect);
    return all.length ? Math.round(all.reduce((s, p) => s + p.sharpness, 0) / all.length) : 80;
  }, [state.players, state.userClubId]);

  const riskLabel =
    training.weeklyLoad >= 82
      ? { text: 'Very High', tone: 'text-rose-400' }
      : training.weeklyLoad >= 60
        ? { text: 'Elevated', tone: 'text-amber-400' }
        : training.weeklyLoad >= 34
          ? { text: 'Balanced', tone: 'text-emerald-400' }
          : { text: 'Recovery', tone: 'text-sky-300' };

  const starCount = Math.round(quality.stars);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs text-zinc-400">
            Weekly Team Schedule · Staff &amp; Facility Quality · Individual Development
          </div>
          <h1 className="mt-0.5 font-display text-3xl font-bold tracking-wide text-zinc-100">
            Training Ground
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
          <div>
            <span className="text-zinc-400">FAMILIARITY </span>
            <span className={training.tacticalFamiliarity >= 80 ? 'font-bold text-emerald-400' : training.tacticalFamiliarity >= 62 ? 'font-bold text-sky-400' : 'font-bold text-amber-400'}>
              {training.tacticalFamiliarity}%
            </span>
          </div>
          <div>
            <span className="text-zinc-400">COHESION </span>
            <span className="font-bold text-zinc-100">{training.cohesion}%</span>
          </div>
          <div>
            <span className="text-zinc-400">FIT </span>
            <span className={avgFitness >= 80 ? 'font-bold text-emerald-400' : 'font-bold text-amber-400'}>{avgFitness}%</span>
          </div>
          <div>
            <span className="text-zinc-400">SHARP </span>
            <span className="font-bold text-sky-300">{avgSharpness}%</span>
          </div>
        </div>
      </div>

      {/* Control Mode Switch: Staff-Managed (Casual) vs Full Manual (Detailed) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-[#111720] px-5 py-4">
        <div>
          <div className="text-xs font-semibold text-zinc-100">
            Training Management Style
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {trainingMode === 'assisted'
              ? 'Your Assistant Manager handles weekly sessions, rests fatigued players, and tailors player focuses automatically.'
              : 'Full hands-on control: customize every morning/afternoon slot, team intensity, and player training focus.'}
          </p>
        </div>
        <div className="flex items-center rounded-lg border border-zinc-700 bg-[#0b0f14] p-1">
          <button
            onClick={() => onSetDelegationMode('assisted')}
            className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              trainingMode === 'assisted'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Staff Managed
          </button>
          <button
            onClick={() => onSetDelegationMode('manual')}
            className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              trainingMode === 'manual'
                ? 'bg-sky-600 text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Full Manual
          </button>
        </div>
      </div>

      {/* Top Impact Summary Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {/* Staff & Facility Quality Rating Card */}
        <div className="rounded-lg border border-emerald-500/25 bg-[#111720] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Training Quality</span>
            <Dumbbell className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xl font-bold text-zinc-100">{quality.label}</span>
          </div>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className={`h-3.5 w-3.5 ${
                  n <= starCount ? 'fill-amber-400 text-amber-400' : 'text-zinc-700'
                }`}
              />
            ))}
            <span className="ml-1 font-mono text-[11px] text-zinc-400">
              {quality.stars.toFixed(1)}★
            </span>
          </div>
          <div className="font-mono text-[10px] text-zinc-400 space-y-0.5 pt-0.5">
            <div>
              XP Speed: <strong className={quality.xpMultiplier >= 1.15 ? 'text-emerald-400' : quality.xpMultiplier < 0.85 ? 'text-rose-400' : 'text-zinc-200'}>{Math.round(quality.xpMultiplier * 100)}%</strong> · Fam: <strong className="text-sky-300">{Math.round(quality.familiarityMultiplier * 100)}%</strong>
            </div>
            <div>
              Staff Avg <strong className="text-zinc-200">{quality.coachAvg}</strong> · Pitch <strong className="text-zinc-200">Lv {quality.facilityLevel}/{state.facilities.training.maxLevel}</strong>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Tactical Familiarity</span>
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="font-mono text-2xl font-bold text-zinc-100 tabular-nums">{training.tacticalFamiliarity}%</div>
          <div className="h-1.5 w-full rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${training.tacticalFamiliarity}%` }} />
          </div>
          <p className="text-[10px] text-zinc-500">Directly cuts misplaced passes &amp; build-up errors in live matches.</p>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Weekly Workload</span>
            <Flame className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-zinc-100 tabular-nums">{training.weeklyLoad}%</span>
            <span className={`text-xs font-semibold ${riskLabel.tone}`}>{riskLabel.text}</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-zinc-800">
            <div
              className={`h-full rounded-full ${training.weeklyLoad >= 82 ? 'bg-rose-500' : training.weeklyLoad >= 60 ? 'bg-amber-500' : 'bg-emerald-500'}`}
              style={{ width: `${Math.min(100, training.weeklyLoad)}%` }}
            />
          </div>
          <p className="text-[10px] text-zinc-500">
            Injury Factor: {Math.round(intMult.injury * quality.injuryRiskMultiplier * 100)}% (Medical Lv {state.facilities.medical.level})
          </p>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Last Week Report</span>
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          {training.lastReport ? (
            <>
              <div className="text-xs font-medium text-zinc-100 leading-snug">{training.lastReport.summary}</div>
              {training.lastReport.improvedPlayers.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {training.lastReport.improvedPlayers.slice(0, 3).map((imp) => (
                    <span key={`${imp.playerId}-${imp.attr}`} className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                      {imp.name.split(' ').slice(-1)[0]} +1 {imp.attr.slice(0, 3)}
                    </span>
                  ))}
                </div>
              )}
              {training.lastReport.injuryOccurred && (
                <div className="flex items-center gap-1 text-[10px] text-rose-400">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span className="truncate">{training.lastReport.injuryOccurred}</span>
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-zinc-500 leading-snug">
              Play your next matchweek to run training and generate player XP reports.
            </div>
          )}
        </div>
      </div>

      {/* ASSISTED (Simplified Staff Presets) */}
      {trainingMode === 'assisted' ? (
        <div className="space-y-4 rounded-xl border border-zinc-800 bg-[#111720] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Choose Your Staff Training Focus</h2>
              <p className="text-xs text-zinc-400">
                Pick one preset below — your Assistant Manager automatically rotates rest days, updates sessions, and guides player growth each week.
              </p>
            </div>
            <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-300">
              {quality.summary.split(';')[0]}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {TRAINING_AUTO_PRESETS.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => onSetAutoPreset(preset.id)}
                  className={`flex flex-col items-start rounded-lg border p-4 text-left transition-all ${
                    active
                      ? 'border-emerald-500 bg-emerald-500/12'
                      : 'border-zinc-800 bg-[#0b1016] hover:border-zinc-600'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-zinc-100">{preset.name}</span>
                    {active && (
                      <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-emerald-400/90">{preset.tagline}</div>
                  <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">{preset.description}</p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-4 text-xs">
            <div className="text-zinc-400">
              Current staff schedule: <strong className="text-zinc-200">{training.template === 'custom' ? 'Custom' : TRAINING_TEMPLATES[training.template]?.name}</strong> · Intensity: <strong className="text-zinc-200">{training.intensity}</strong>
            </div>
            <button
              onClick={() => onSetDelegationMode('manual')}
              className="text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              Open Detailed Weekly Planner →
            </button>
          </div>
        </div>
      ) : (
        /* MANUAL (Full Detailed Weekly Blueprint + Individual Focuses) */
        <>
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xs font-semibold tracking-wide text-zinc-200">
                  Weekly Training Blueprint
                  <span className="ml-2 font-normal text-zinc-500">
                    Active: {training.template === 'custom' ? 'Custom Schedule' : TRAINING_TEMPLATES[training.template]?.name}
                  </span>
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-zinc-400 mr-1">Intensity:</span>
                {(['Light', 'Normal', 'Heavy', 'Double'] as TrainingIntensity[]).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => onSetIntensity(lvl)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      training.intensity === lvl
                        ? lvl === 'Double'
                          ? 'border-rose-500 bg-rose-500/20 text-rose-200'
                          : lvl === 'Heavy'
                            ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                            : 'border-emerald-500 bg-emerald-500/18 text-emerald-200'
                        : 'border-zinc-700 bg-[#0e141b] text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {(Object.entries(TRAINING_TEMPLATES) as Array<[TrainingTemplateId, (typeof TRAINING_TEMPLATES)[TrainingTemplateId]]>).map(([id, tpl]) => (
                <button
                  key={id}
                  onClick={() => onApplyTemplate(id)}
                  title={tpl.summary}
                  className={`rounded-md border px-3 py-1.5 text-left transition-colors ${
                    training.template === id
                      ? 'border-emerald-500 bg-emerald-500/12 text-emerald-300'
                      : 'border-zinc-700/80 bg-[#0e141b] text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  <div className="text-xs font-semibold">{tpl.name}</div>
                  <div className="text-[9px] text-zinc-500">{tpl.intensity} load</div>
                </button>
              ))}
            </div>

            {/* 7-Day × 3-Session Planner Grid */}
            <div className="overflow-x-auto pt-1">
              <div className="grid min-w-[700px] grid-cols-7 gap-2">
                {training.schedule.map((dayPlan, dayIdx) => (
                  <div key={dayPlan.day} className="rounded-md border border-zinc-800 bg-[#0b1016] p-2 space-y-1.5">
                    <div className="text-center font-mono text-[11px] font-bold text-zinc-300 pb-1 border-b border-zinc-800/70">
                      {dayPlan.day}
                    </div>
                    {([0, 1, 2] as const).map((slotIdx) => {
                      const sid = dayPlan.sessions[slotIdx];
                      const def = TRAINING_SESSIONS[sid];
                      const isEditing = editingCell?.dayIdx === dayIdx && editingCell?.slotIdx === slotIdx;
                      return (
                        <button
                          key={slotIdx}
                          onClick={() => setEditingCell(isEditing ? null : { dayIdx, slotIdx })}
                          className={`w-full rounded border px-1.5 py-2 text-left transition-all ${def.color} ${
                            isEditing ? 'ring-2 ring-emerald-400' : 'hover:brightness-115'
                          }`}
                        >
                          <div className="font-mono text-[9px] uppercase opacity-75">
                            {slotIdx === 0 ? 'AM' : slotIdx === 1 ? 'PM' : 'Extra'}
                          </div>
                          <div className="truncate text-[10px] font-semibold leading-tight mt-0.5">{def.shortLabel}</div>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Inline Drill Picker */}
            {editingCell && (
              <div className="rounded-md border border-emerald-500/40 bg-[#0d1715] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-300">
                    Assign Drill — {training.schedule[editingCell.dayIdx].day} ({editingCell.slotIdx === 0 ? 'Morning' : editingCell.slotIdx === 1 ? 'Afternoon' : 'Extra'})
                  </span>
                  <button onClick={() => setEditingCell(null)} className="text-zinc-400 hover:text-zinc-100 text-[11px]">
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {TRAINING_SESSION_LIST.map((sess) => {
                    const selected = training.schedule[editingCell.dayIdx].sessions[editingCell.slotIdx] === sess.id;
                    return (
                      <button
                        key={sess.id}
                        onClick={() => {
                          onSetDaySession(editingCell.dayIdx, editingCell.slotIdx, sess.id);
                          setEditingCell(null);
                        }}
                        className={`rounded-md border p-2 text-left transition-colors ${
                          selected ? 'border-emerald-400 bg-emerald-500/15' : 'border-zinc-800 bg-[#0b0f14] hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-zinc-100 truncate">{sess.label}</span>
                          <span className="font-mono text-[9px] text-zinc-400 shrink-0">L{sess.load}</span>
                        </div>
                        <div className="text-[10px] text-zinc-400 mt-0.5 line-clamp-2">{sess.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Individual Senior Player Training Focus Table */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-3.5">
              <div>
                <h2 className="text-xs font-semibold tracking-wide text-zinc-200">
                  Individual Training Focus ({squad.length} senior players)
                </h2>
                <p className="text-[11px] text-zinc-500">
                  Assign targeted attributes each player works on weekly. Set tired players to <strong className="text-sky-300">Rest</strong> before big games.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SquadSortBar
                  value={sortBy}
                  dir={sortDir}
                  onChangeValue={(v) => setSortBy(v as typeof sortBy)}
                  onToggleDir={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  options={[
                    { value: 'ovr', label: 'OVR' },
                    { value: 'pos', label: 'Position' },
                    { value: 'age', label: 'Age' },
                    { value: 'fitness', label: 'Fitness' },
                    { value: 'sharpness', label: 'Sharpness' },
                    { value: 'xp', label: 'XP' },
                    { value: 'name', label: 'Name' },
                  ]}
                />
                <button
                  onClick={onAutoFillFocuses}
                  className="flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                >
                  <Wand2 className="h-3 w-3" />
                  Auto-Assign Focuses
                </button>
                <input
                  type="text"
                  value={focusSearch}
                  onChange={(e) => setFocusSearch(e.target.value)}
                  placeholder="Filter player..."
                  className="w-36 rounded-md border border-zinc-700 bg-[#0e141b] px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-[11px] text-zinc-500">
                    <th className="px-4 py-2.5 text-left font-medium">Player</th>
                    <th className="px-2 py-2.5 text-center font-medium">Pos</th>
                    <th className="px-2 py-2.5 text-right font-medium">Age</th>
                    <th className="px-2 py-2.5 text-right font-medium">OVR / POT</th>
                    <th className="px-2 py-2.5 text-right font-medium">FIT</th>
                    <th className="px-2 py-2.5 text-right font-medium">SHARP</th>
                    <th className="px-3 py-2.5 text-left font-medium">XP to +1</th>
                    <th className="px-3 py-2.5 text-left font-medium">Trait Training</th>
                    <th className="px-4 py-2.5 text-right font-medium">Individual Focus</th>
                  </tr>
                </thead>
                <tbody>
                  {squad.map((p) => {
                    const xp = p.xpProgress ?? 0;
                    const focus = p.trainingFocus ?? 'Balanced';
                    return (
                      <tr key={p.id} className="h-11 border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/25">
                        <td className="px-4">
                          <button
                            onClick={() => onOpenPlayer(p.id)}
                            className="font-medium text-zinc-100 hover:text-emerald-400 text-left"
                          >
                            {p.name}
                            {p.injury && <span className="ml-2 text-[10px] text-rose-400">INJ {p.injury.weeksRemaining}w</span>}
                          </button>
                        </td>
                        <td className="px-2 text-center font-mono text-zinc-400">{p.position}</td>
                        <td className="px-2 text-right font-mono text-zinc-400 tabular-nums">{p.age}</td>
                        <td className="px-2 text-right font-mono tabular-nums">
                          <span className={`font-semibold ${getOverallToneClass(p.overall)}`}>{p.overall}</span>
                          <span className="text-zinc-600"> / {p.potential}</span>
                        </td>
                        <td className={`px-2 text-right font-mono tabular-nums ${p.fitness < 75 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {p.fitness}%
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums text-sky-300">{p.sharpness}%</td>
                        <td className="px-3 w-28">
                          <div className="flex items-center gap-1.5">
                            <div className="h-1.5 flex-1 rounded-full bg-zinc-800 overflow-hidden">
                              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, xp)}%` }} />
                            </div>
                            <span className="font-mono text-[9px] text-zinc-500 w-7 text-right">{xp}%</span>
                          </div>
                        </td>
                        <td className="px-3 min-w-[165px]">
                          {(() => {
                            const eligible = getEligibleTraitsForPosition(p.position).filter((t) => !p.traits.includes(t.id));
                            const pct = p.trainingTraitProgress ?? 0;
                            const retrainable = getRetrainablePositions(p.position, p.secondaryPositions);
                            const rPct = p.retrainingProgress ?? 0;
                            return (
                              <div className="space-y-1.5">
                                <select
                                  value={p.trainingTraitGoal ?? ''}
                                  onChange={(e) => onSetPlayerTraitGoal?.(p.id, (e.target.value || undefined) as PlayerTrait | undefined)}
                                  className="w-full rounded border border-zinc-700 bg-[#0e141b] px-2 py-0.5 text-[10px] text-zinc-200 focus:border-sky-500 focus:outline-none"
                                >
                                  <option value="">Trait: None</option>
                                  {eligible.map((t) => (
                                    <option key={t.id} value={t.id}>{t.id}</option>
                                  ))}
                                </select>
                                {p.trainingTraitGoal && (
                                  <div className="flex items-center gap-1">
                                    <div className="h-1 flex-1 rounded-full bg-zinc-800 overflow-hidden">
                                      <div className="h-full rounded-full bg-sky-400" style={{ width: `${Math.min(100, pct)}%` }} />
                                    </div>
                                    <span className="font-mono text-[9px] text-sky-400">{pct}%</span>
                                  </div>
                                )}
                                {onSetRetrainingPosition && retrainable.length > 0 && (
                                  <div className="space-y-0.5">
                                    <select
                                      value={p.retrainingPosition ?? ''}
                                      onChange={(e) => onSetRetrainingPosition(p.id, (e.target.value || null) as Position | null)}
                                      className="w-full rounded border border-zinc-700/80 bg-[#0e141b] px-2 py-0.5 text-[10px] text-amber-200 focus:border-amber-500 focus:outline-none"
                                      title={`Logical adjacent retraining (${p.adaptability ?? 65} adaptability)`}
                                    >
                                      <option value="">Retrain Pos: None</option>
                                      {retrainable.map((rp) => (
                                        <option key={rp} value={rp}>Learn {rp}</option>
                                      ))}
                                    </select>
                                    {p.retrainingPosition && (
                                      <div className="flex items-center gap-1">
                                        <div className="h-1 flex-1 rounded-full bg-zinc-800 overflow-hidden">
                                          <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, rPct)}%` }} />
                                        </div>
                                        <span className="font-mono text-[9px] text-amber-400">{rPct}%</span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-4 text-right">
                          <select
                            value={focus}
                            onChange={(e) => onSetPlayerFocus(p.id, e.target.value as TrainingFocus)}
                            className="rounded border border-zinc-700 bg-[#0e141b] px-2 py-1 text-[11px] text-zinc-100 focus:border-emerald-500 focus:outline-none"
                          >
                            {TRAINING_FOCUSES.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.label}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Backroom Staff Summary -> Link to dedicated Staff & Duties Hub */}
      <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/10 shrink-0">
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-100">
              Backroom Staff ({training.coaches.length} roles · Avg Rating {quality.coachAvg})
            </div>
            <div className="text-[11px] text-zinc-400 truncate">
              Hire or dismiss coaches, medical staff, youth staff, scouts, analysts, and delegate club duties in the Staff Hub.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onRefreshStaffMarket && !onNavigate && (
            <button
              type="button"
              onClick={onRefreshStaffMarket}
              className="rounded border border-zinc-700 bg-[#0e141b] px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-emerald-500"
            >
              Refresh Market
            </button>
          )}
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('staff')}
              className="rounded-md border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap"
            >
              Open Staff &amp; Duties
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
