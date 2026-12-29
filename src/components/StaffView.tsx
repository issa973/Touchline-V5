import { useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Mic,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  STAFF_ROLE_META,
  computeClubStaffEffects,
  getStaffDepartment,
  getStaffRoleLiveBonusLabel,
} from '../data/staff';
import { TRAINING_AUTO_PRESETS } from '../data/training';
import {
  SCOUT_REGIONS,
  buildClubMap,
  countUnscoutedPlayersByRegion,
  isPlayerOverflowForScout,
} from '../utils/scouting';
import type {
  AutoAcademyPolicy,
  AutoScoutingFocus,
  AutoTrainingPresetId,
  CoachStaff,
  GameState,
  ScoutRegion,
  StaffDelegationMode,
  StaffDepartment,
} from '../types/game';

interface StaffViewProps {
  state: GameState;
  onHireCoach: (coachId: string) => void;
  onFireCoach: (coachId: string) => void;
  onRefreshStaffMarket: () => void;
  onHireScout: (scoutId: string) => void;
  onFireScout: (scoutId: string) => void;
  onUpdateScoutRegion: (scoutId: string, region: ScoutRegion) => void;
  onClearScoutAssignments: (scoutId: string) => void;
  onUnassignScout: (scoutId: string, playerId: string) => void;
  onSetDelegationMode: (dept: 'training' | 'scouting' | 'academy', mode: StaffDelegationMode) => void;
  onSetAutoTrainingPreset: (presetId: AutoTrainingPresetId) => void;
  onSetAutoScoutingFocus: (focus: AutoScoutingFocus) => void;
  onSetAutoAcademyPolicy: (policy: AutoAcademyPolicy) => void;
  onToggleAssistantPress: (enabled: boolean) => void;
  onToggleAssistantPepTalks: (enabled: boolean) => void;
  onToggleAutoSubs: (enabled: boolean) => void;
  onToggleAutoSquad: (enabled: boolean) => void;
  onOpenPlayer: (playerId: string) => void;
}

const DEPARTMENTS: StaffDepartment[] = [
  'Coaching',
  'Medical & Performance',
  'Youth',
  'Recruitment & Analysis',
];

const DEPT_ICON: Record<StaffDepartment, React.ComponentType<{ className?: string }>> = {
  Coaching: ClipboardCheck,
  'Medical & Performance': Activity,
  Youth: GraduationCap,
  'Recruitment & Analysis': Search,
};

const SCOUTING_FOCUSES: Array<{ id: AutoScoutingFocus; label: string; desc: string }> = [
  { id: 'balanced', label: 'Balanced Targets', desc: 'Mix of ready-now starters & value gems' },
  { id: 'wonderkids', label: 'Wonderkids', desc: 'Focus U21 high-potential prospects' },
  { id: 'bargains', label: 'Bargain Hunters', desc: 'Target undervalued & expiring deals' },
  { id: 'upgrades', label: 'Squad Gaps', desc: 'Reinforce your lowest-rated positions' },
];

const ACADEMY_POLICIES: Array<{ id: AutoAcademyPolicy; label: string; desc: string }> = [
  { id: 'balanced', label: 'Balanced Pathway', desc: 'Steady growth & smart mentoring' },
  { id: 'fast-track', label: 'Fast-Track Stars', desc: 'Promote ready breakouts early' },
  { id: 'patient', label: 'Patient Development', desc: 'Develop longer inside academy' },
];

function ratingTone(r: number): string {
  if (r >= 82) return 'text-emerald-400';
  if (r >= 68) return 'text-sky-400';
  return 'text-amber-400';
}

export function StaffView({
  state,
  onHireCoach,
  onFireCoach,
  onRefreshStaffMarket,
  onHireScout,
  onFireScout,
  onUpdateScoutRegion,
  onClearScoutAssignments,
  onUnassignScout,
  onSetDelegationMode,
  onSetAutoTrainingPreset,
  onSetAutoScoutingFocus,
  onSetAutoAcademyPolicy,
  onToggleAssistantPress,
  onToggleAssistantPepTalks,
  onToggleAutoSubs,
  onToggleAutoSquad,
  onOpenPlayer,
}: StaffViewProps) {
  const [subTab, setSubTab] = useState<'staff' | 'scouts' | 'market' | 'duties'>('staff');
  const [deptFilter, setDeptFilter] = useState<'All' | StaffDepartment | 'Scouts'>('All');
  const [marketSort, setMarketSort] = useState<'rating' | 'fee' | 'wage'>('rating');

  const coaches: CoachStaff[] = state.training?.coaches ?? [];
  const staffMarket: CoachStaff[] = state.staffMarket ?? [];
  const scoutMarket = state.scoutMarket ?? [];
  const delegation = state.delegation;

  const avgStaffRating = coaches.length
    ? Math.round(coaches.reduce((s, c) => s + c.rating, 0) / coaches.length)
    : 0;
  const totalWeeklyStaffWage =
    coaches.reduce((s, c) => s + (c.wage ?? 8), 0) +
    state.scouts.reduce((s, sc) => s + (sc.wage ?? 6), 0);

  const staffFx = useMemo(() => computeClubStaffEffects(coaches), [coaches]);
  const clubMap = useMemo(() => buildClubMap(state.clubs), [state.clubs]);
  const unscoutedCountsByRegion = useMemo(
    () => countUnscoutedPlayersByRegion(state.players, state.userClubId, clubMap),
    [state.players, state.userClubId, clubMap],
  );

  const coachesByDept = useMemo(() => {
    const map: Record<StaffDepartment, CoachStaff[]> = {
      Coaching: [],
      'Medical & Performance': [],
      Youth: [],
      'Recruitment & Analysis': [],
    };
    for (const c of coaches) {
      const dept = c.department ?? getStaffDepartment(c.role);
      map[dept].push(c);
    }
    return map;
  }, [coaches]);

  const filteredStaffMarket = useMemo(() => {
    if (deptFilter === 'Scouts') return [];
    const base =
      deptFilter === 'All'
        ? staffMarket
        : staffMarket.filter((c) => (c.department ?? getStaffDepartment(c.role)) === deptFilter);
    return [...base].sort((a, b) => {
      if (marketSort === 'fee') return (a.signingFee ?? 0.3) - (b.signingFee ?? 0.3);
      if (marketSort === 'wage') return (a.wage ?? 10) - (b.wage ?? 10);
      return b.rating - a.rating;
    });
  }, [staffMarket, deptFilter, marketSort]);

  const filteredScoutMarket = useMemo(() => {
    if (deptFilter !== 'All' && deptFilter !== 'Scouts') return [];
    return [...scoutMarket].sort((a, b) => {
      if (marketSort === 'fee') return (a.signingFee ?? 0.25) - (b.signingFee ?? 0.25);
      if (marketSort === 'wage') return (a.wage ?? 6) - (b.wage ?? 6);
      return b.judgingPotential + b.judgingAbility - (a.judgingPotential + a.judgingAbility);
    });
  }, [scoutMarket, deptFilter, marketSort]);

  const playerMap = useMemo(() => {
    const m = new Map<string, (typeof state.players)[number]>();
    for (const p of state.players) m.set(p.id, p);
    return m;
  }, [state.players]);

  const delegatedCount = [
    delegation?.assistantHandlesPress,
    delegation?.assistantHandlesPepTalks,
    delegation?.trainingMode === 'assisted',
    delegation?.scoutingMode === 'assisted',
    delegation?.academyMode === 'assisted',
    delegation?.autoSubsEnabled,
    delegation?.autoSquadSelection,
  ].filter(Boolean).length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs text-zinc-400">
            Coaching · Medical &amp; Sports Science · Youth · Scouts · Analysts · Delegation
          </div>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold tracking-wide text-zinc-100">
            Staff &amp; Responsibilities
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-[#111720] p-1 overflow-x-auto">
          {[
            { id: 'staff', label: `Club Staff (${coaches.length})`, icon: Users },
            { id: 'scouts', label: `Scouts (${state.scouts.length})`, icon: Search },
            { id: 'market', label: `Hire Market (${staffMarket.length + scoutMarket.length})`, icon: UserPlus },
            { id: 'duties', label: `Responsibilities (${delegatedCount}/7)`, icon: SlidersHorizontal },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  subTab === t.id
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                    : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
          <div className="text-[11px] text-zinc-400">Club Staff Quality</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`font-mono text-xl font-bold tabular-nums ${ratingTone(avgStaffRating)}`}>
              {avgStaffRating}
            </span>
            <span className="text-[10px] text-zinc-500">avg across {coaches.length} roles</span>
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
          <div className="text-[11px] text-zinc-400">Scouting Network</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold text-sky-400 tabular-nums">
              {state.scouts.length}/10
            </span>
            <span className="text-[10px] text-zinc-500">active scouts</span>
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
          <div className="text-[11px] text-zinc-400">Staff Wage Bill</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold text-zinc-100 tabular-nums">
              €{totalWeeklyStaffWage}k
            </span>
            <span className="text-[10px] text-zinc-500">/ week</span>
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3">
          <div className="text-[11px] text-zinc-400">Available Cash</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
              €{state.cashBalance.toFixed(1)}M
            </span>
            <span className="text-[10px] text-zinc-500">for hiring</span>
          </div>
        </div>
      </div>

      {/* Sub-tab: Club Staff */}
      {subTab === 'staff' && (
        <div className="space-y-4">
          {/* Active Staff Impact Summary strip */}
          <div className="rounded-lg border border-emerald-500/25 bg-[#0d151d] p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                Active Staff Impact Summary
              </div>
              <div className="text-[10px] text-zinc-400">
                Live combined bonuses across all {coaches.length} roles (specialties included)
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border border-zinc-800/90 bg-[#111720] px-3 py-2">
                <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Coaching</div>
                <div className="mt-0.5 font-mono text-xs font-semibold text-emerald-300 tabular-nums">
                  {staffFx.familiarityBonusPerWk >= 0 ? '+' : ''}{staffFx.familiarityBonusPerWk.toFixed(1)}/wk Fam · {staffFx.gkXpMult >= 1 ? '+' : ''}{Math.round((staffFx.gkXpMult - 1) * 100)}% GK XP
                </div>
                <div className="text-[10px] text-zinc-400 tabular-nums">
                  +{(staffFx.setPieceAttackBonus * 100).toFixed(1)}% SP Atk / -{(staffFx.setPieceDefenseReduction * 100).toFixed(1)}% Def · {Math.round(staffFx.pressEffectiveness * 100)}% Press
                </div>
              </div>
              <div className="rounded-md border border-zinc-800/90 bg-[#111720] px-3 py-2">
                <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Medical &amp; Fitness</div>
                <div className="mt-0.5 font-mono text-xs font-semibold text-sky-300 tabular-nums">
                  {Math.round((staffFx.trainingInjuryRiskMult - 1) * 100)}% Train Inj · {Math.round((staffFx.combinedMatchInjuryMult - 1) * 100)}% Match Inj
                </div>
                <div className="text-[10px] text-zinc-400 tabular-nums">
                  +{Math.round(staffFx.rehabExtraWeekChance * 100)}% Fast Rehab · +{staffFx.fitnessRecoveryBonus} Rest Fit
                </div>
              </div>
              <div className="rounded-md border border-zinc-800/90 bg-[#111720] px-3 py-2">
                <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Youth Academy</div>
                <div className="mt-0.5 font-mono text-xs font-semibold text-amber-300 tabular-nums">
                  {staffFx.youthXpMult >= 1 ? '+' : ''}{Math.round((staffFx.youthXpMult - 1) * 100)}% Youth XP · +{(staffFx.wonderkidOddsBonus * 100).toFixed(1)}% WK
                </div>
                <div className="text-[10px] text-zinc-400 tabular-nums">
                  +{staffFx.youthIntakeOvrBonus} OVR / +{staffFx.youthIntakePotBonus} POT Intake · {staffFx.youthBreakoutMult >= 1 ? '+' : ''}{Math.round((staffFx.youthBreakoutMult - 1) * 100)}% Breakout
                </div>
              </div>
              <div className="rounded-md border border-zinc-800/90 bg-[#111720] px-3 py-2">
                <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Recruitment &amp; Analysis</div>
                <div className="mt-0.5 font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                  {staffFx.scoutSpeedMult >= 1 ? '+' : ''}{Math.round((staffFx.scoutSpeedMult - 1) * 100)}% Scout Spd · {Math.round((staffFx.buildupErrorReduction - 1) * 100)}% Err Risk
                </div>
                <div className="text-[10px] text-zinc-400 tabular-nums">
                  +{staffFx.scoutIntelBonus} Intel · +{(staffFx.oppPrepDefenseEdge * 100).toFixed(1)}% Match Prep
                </div>
              </div>
            </div>
          </div>

          {DEPARTMENTS.map((dept) => {
            const Icon = DEPT_ICON[dept];
            const list = coachesByDept[dept];
            return (
              <div key={dept} className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <Icon className="h-4 w-4 text-emerald-400" />
                    {dept}
                    <span className="font-mono text-xs text-zinc-500">({list.length})</span>
                  </div>
                  <button
                    onClick={() => {
                      setDeptFilter(dept);
                      setSubTab('market');
                    }}
                    className="rounded border border-zinc-700 bg-[#0d131a] px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:border-sky-500/50 whitespace-nowrap"
                  >
                    Hire {dept.split(' ')[0]} Staff
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {list.map((c) => {
                    const meta = STAFF_ROLE_META[c.role];
                    return (
                      <div
                        key={c.id}
                        className="rounded-md border border-zinc-800 bg-[#0d131a] p-3 flex flex-col justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-zinc-100 truncate">{c.name}</div>
                              <div className="text-[11px] font-medium text-emerald-400 truncate">{c.role}</div>
                            </div>
                            <div className={`font-mono text-lg font-bold tabular-nums shrink-0 ${ratingTone(c.rating)}`}>
                              {c.rating}
                            </div>
                          </div>
                          <div className="text-[10px] text-zinc-400 truncate">{c.specialty}</div>
                          {meta && (
                            <div className="text-[10px] text-zinc-500 leading-snug">{meta.impact}</div>
                          )}
                          <div className="mt-1 inline-flex w-fit max-w-full items-center rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300 tabular-nums truncate">
                            {getStaffRoleLiveBonusLabel(c)}
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-zinc-400 border-t border-zinc-800/80 pt-2">
                          <span className="font-mono tabular-nums">
                            {c.nationality ? `${c.nationality} · ` : ''}€{c.wage ?? 10}k/w
                          </span>
                          <button
                            type="button"
                            onClick={() => onFireCoach(c.id)}
                            className="flex items-center gap-1 text-rose-400 hover:text-rose-300 font-medium whitespace-nowrap"
                          >
                            <Trash2 className="h-3 w-3" />
                            Dismiss
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sub-tab: Individual Scouts */}
      {subTab === 'scouts' && (
        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-zinc-100">Scouting Department ({state.scouts.length}/10)</div>
              <div className="text-[11px] text-zinc-400">
                Reassign regions individually, recall active assignments, or dismiss scouts to free budget.
              </div>
            </div>
            <button
              onClick={() => {
                setDeptFilter('Scouts');
                setSubTab('market');
              }}
              className="flex items-center gap-1.5 rounded-md border border-emerald-500/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Hire New Scout
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {state.scouts.map((sc) => (
              <div key={sc.id} className="rounded-md border border-zinc-800 bg-[#0d131a] p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-zinc-100 truncate">{sc.name}</div>
                    <div className="text-[11px] text-zinc-400">
                      {sc.nationality ? `${sc.nationality} · ` : ''}
                      {sc.age ? `${sc.age}y · ` : ''}
                      €{sc.wage ?? 6}k/wk · {sc.completedReports} reports filed
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono text-xs tabular-nums">
                    <span className="rounded border border-zinc-700 bg-[#111720] px-2 py-0.5 text-sky-300">
                      JA {sc.judgingAbility}
                    </span>
                    <span className="rounded border border-zinc-700 bg-[#111720] px-2 py-0.5 text-emerald-300">
                      JP {sc.judgingPotential}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-[11px] text-zinc-400">
                    <span>Region</span>
                    <select
                      value={sc.region}
                      onChange={(e) => onUpdateScoutRegion(sc.id, e.target.value as ScoutRegion)}
                      className="rounded border border-zinc-700 bg-[#111720] px-2 py-1 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    >
                      {SCOUT_REGIONS.map((r) => (
                        <option key={r} value={r}>
                          {r} ({unscoutedCountsByRegion[r].toLocaleString()})
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-center gap-2">
                    {sc.assignedPlayerIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onClearScoutAssignments(sc.id)}
                        className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                      >
                        Clear All ({sc.assignedPlayerIds.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onFireScout(sc.id)}
                      className="rounded border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[10px] font-medium text-rose-300 hover:bg-rose-500/20 whitespace-nowrap"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>

                {/* Active assignments */}
                <div className="border-t border-zinc-800/80 pt-2 space-y-1.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Active Assignments ({sc.assignedPlayerIds.length}/3)
                  </div>
                  {sc.assignedPlayerIds.length === 0 ? (
                    <div className="text-[11px] text-zinc-500">Idle — assign players in the Scouting tab.</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {sc.assignedPlayerIds.map((pid) => {
                        const pl = playerMap.get(pid);
                        if (!pl) return null;
                        const isOverflow = isPlayerOverflowForScout(pl, sc.region, clubMap);
                        return (
                          <div
                            key={pid}
                            className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#111720] px-2 py-0.5 text-[11px] text-zinc-200"
                          >
                            <button
                              type="button"
                              onClick={() => onOpenPlayer(pid)}
                              className="hover:text-emerald-300"
                            >
                              {pl.name} ({pl.scoutProgress}%)
                            </button>
                            {isOverflow && (
                              <span
                                className="rounded border border-amber-500/35 bg-amber-500/10 px-1 py-px text-[9px] font-semibold uppercase tracking-wide text-amber-300"
                                title="Assigned outside scout's primary region to prevent idle capacity"
                              >
                                Overflow
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => onUnassignScout(sc.id, pid)}
                              className="text-zinc-500 hover:text-rose-400"
                              title="Recall scout"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-tab: Hire Market */}
      {subTab === 'market' && (
        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
              {(['All', ...DEPARTMENTS, 'Scouts'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setDeptFilter(f)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    deptFilter === f
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-800 bg-[#0d131a] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={marketSort}
                onChange={(e) => setMarketSort(e.target.value as typeof marketSort)}
                className="rounded-md border border-zinc-700 bg-[#0d131a] px-2.5 py-1 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
              >
                <option value="rating">Sort: Rating</option>
                <option value="fee">Sort: Lowest Fee</option>
                <option value="wage">Sort: Lowest Wage</option>
              </select>
              <button
                type="button"
                onClick={onRefreshStaffMarket}
                className="flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#0d131a] px-3 py-1 text-xs font-medium text-zinc-200 hover:border-emerald-500 hover:text-emerald-300 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh Market
              </button>
            </div>
          </div>

          {filteredStaffMarket.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-zinc-300">
                Available Staff (Hiring replaces same role)
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {filteredStaffMarket.map((sc) => {
                  const currRole = coaches.find((c) => c.role === sc.role);
                  const diff = currRole ? sc.rating - currRole.rating : 0;
                  return (
                    <div
                      key={sc.id}
                      className="rounded-md border border-zinc-800 bg-[#0b1016] p-3 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-100 truncate">{sc.name}</div>
                            <div className="text-[11px] text-sky-400 truncate">{sc.role}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className={`font-mono text-base font-bold tabular-nums ${ratingTone(sc.rating)}`}>
                              {sc.rating}
                            </div>
                            {currRole && (
                              <div
                                className={`font-mono text-[10px] tabular-nums ${
                                  diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-rose-400' : 'text-zinc-500'
                                }`}
                              >
                                {diff > 0 ? `+${diff}` : diff} vs current
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          {sc.nationality} · {sc.age}y · {sc.specialty}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[10px] pt-2 border-t border-zinc-800/80">
                        <span className="font-mono text-zinc-400 tabular-nums">
                          €{(sc.signingFee ?? 0.3).toFixed(2)}M · €{sc.wage ?? 10}k/w
                        </span>
                        <button
                          type="button"
                          onClick={() => onHireCoach(sc.id)}
                          className="rounded border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap"
                        >
                          Hire
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {filteredScoutMarket.length > 0 && (
            <div className="space-y-2 border-t border-zinc-800/80 pt-3">
              <div className="text-xs font-semibold text-sky-300">
                Available Scouts (Adds to network, up to 10)
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {filteredScoutMarket.map((sm) => (
                  <div
                    key={sm.id}
                    className="rounded-md border border-zinc-800 bg-[#0b1016] p-3 flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-100 truncate">{sm.name}</div>
                          <div className="text-[11px] text-emerald-400 truncate">{sm.region}</div>
                        </div>
                        <div className="text-right font-mono text-[11px] tabular-nums shrink-0">
                          <div className="text-sky-300">JA {sm.judgingAbility}</div>
                          <div className="text-emerald-300">JP {sm.judgingPotential}</div>
                        </div>
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {sm.nationality} · {sm.age}y
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] pt-2 border-t border-zinc-800/80">
                      <span className="font-mono text-zinc-400 tabular-nums">
                        €{(sm.signingFee ?? 0.25).toFixed(2)}M · €{sm.wage ?? 6}k/w
                      </span>
                      <button
                        type="button"
                        onClick={() => onHireScout(sm.id)}
                        className="rounded border border-sky-500/45 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 whitespace-nowrap"
                      >
                        Hire Scout
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredStaffMarket.length === 0 && filteredScoutMarket.length === 0 && (
            <div className="rounded-md border border-zinc-800 bg-[#0d131a] p-6 text-center text-xs text-zinc-400">
              No candidates match this filter right now. Click Refresh Market to scout fresh staff.
            </div>
          )}
        </div>
      )}

      {/* Sub-tab: Responsibilities / Delegation Center */}
      {subTab === 'duties' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Quick Manager vs Assistant toggles */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Bot className="h-4 w-4 text-emerald-400" />
              Matchday &amp; Media Delegation
            </div>
            {[
              {
                label: 'Press Conferences (Pre & Post-Match)',
                desc: 'Assistant Manager automatically handles media briefings with calm, measured responses.',
                icon: Mic,
                enabled: Boolean(delegation?.assistantHandlesPress),
                toggle: onToggleAssistantPress,
              },
              {
                label: 'Pre-Match & Halftime Pep Talks',
                desc: 'Assistant delivers dressing-room speeches based on matchup & scoreline (you can still override).',
                icon: Sparkles,
                enabled: Boolean(delegation?.assistantHandlesPepTalks),
                toggle: onToggleAssistantPepTalks,
              },
              {
                label: 'In-Match Automatic Substitutions',
                desc: 'Staff automatically replace tired or injured players during live match simulation.',
                icon: ShieldCheck,
                enabled: Boolean(delegation?.autoSubsEnabled),
                toggle: onToggleAutoSubs,
              },
              {
                label: 'Automatic Best XI Selection',
                desc: 'Assistant selects your starting lineup before kickoff based on fit and form.',
                icon: Briefcase,
                enabled: Boolean(delegation?.autoSquadSelection),
                toggle: onToggleAutoSquad,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 rounded-md border border-zinc-800 bg-[#0d131a] p-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 text-sky-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100">{item.label}</div>
                      <div className="text-[11px] text-zinc-400 leading-snug">{item.desc}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => item.toggle(!item.enabled)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      item.enabled
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                        : 'border-zinc-700 bg-[#111720] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {item.enabled ? 'Assistant' : 'You'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Departmental Automation */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <CheckCircle2 className="h-4 w-4 text-sky-400" />
              Department Automation Policies
            </div>

            {/* Training */}
            <div className="rounded-md border border-zinc-800 bg-[#0d131a] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-zinc-100">Training Schedules</div>
                  <div className="text-[10px] text-zinc-400">Let staff pick weekly templates &amp; protect legs</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSetDelegationMode('training', delegation?.trainingMode === 'assisted' ? 'manual' : 'assisted')
                  }
                  className={`rounded-md border px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                    delegation?.trainingMode === 'assisted'
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-700 bg-[#111720] text-zinc-400'
                  }`}
                >
                  {delegation?.trainingMode === 'assisted' ? 'Assistant' : 'Manual'}
                </button>
              </div>
              <select
                value={delegation?.trainingPreset ?? 'balanced-fitness'}
                onChange={(e) => onSetAutoTrainingPreset(e.target.value as AutoTrainingPresetId)}
                className="w-full rounded border border-zinc-700 bg-[#111720] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                {TRAINING_AUTO_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.tagline}
                  </option>
                ))}
              </select>
            </div>

            {/* Scouting */}
            <div className="rounded-md border border-zinc-800 bg-[#0d131a] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-zinc-100">Scouting Assignments</div>
                  <div className="text-[10px] text-zinc-400">Chief Scout keeps your scouting team busy</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSetDelegationMode('scouting', delegation?.scoutingMode === 'assisted' ? 'manual' : 'assisted')
                  }
                  className={`rounded-md border px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                    delegation?.scoutingMode === 'assisted'
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-700 bg-[#111720] text-zinc-400'
                  }`}
                >
                  {delegation?.scoutingMode === 'assisted' ? 'Chief Scout' : 'Manual'}
                </button>
              </div>
              <select
                value={delegation?.scoutingFocus ?? 'balanced'}
                onChange={(e) => onSetAutoScoutingFocus(e.target.value as AutoScoutingFocus)}
                className="w-full rounded border border-zinc-700 bg-[#111720] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                {SCOUTING_FOCUSES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label} — {f.desc}
                  </option>
                ))}
              </select>
            </div>

            {/* Academy */}
            <div className="rounded-md border border-zinc-800 bg-[#0d131a] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-zinc-100">Youth Academy Pathway</div>
                  <div className="text-[10px] text-zinc-400">Head of Youth Dev manages focuses &amp; mentors</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSetDelegationMode('academy', delegation?.academyMode === 'assisted' ? 'manual' : 'assisted')
                  }
                  className={`rounded-md border px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                    delegation?.academyMode === 'assisted'
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-700 bg-[#111720] text-zinc-400'
                  }`}
                >
                  {delegation?.academyMode === 'assisted' ? 'HYD Auto' : 'Manual'}
                </button>
              </div>
              <select
                value={delegation?.academyPolicy ?? 'balanced'}
                onChange={(e) => onSetAutoAcademyPolicy(e.target.value as AutoAcademyPolicy)}
                className="w-full rounded border border-zinc-700 bg-[#111720] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                {ACADEMY_POLICIES.map((ap) => (
                  <option key={ap.id} value={ap.id}>
                    {ap.label} — {ap.desc}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
