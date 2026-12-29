import { useEffect, useMemo, useState } from 'react';
import { Flag, Layers, Shield, Shuffle, Sparkles, Swords, X } from 'lucide-react';
import { FORMATIONS } from '../data/formations';
import type {
  FormationId,
  Player,
  SetPieceFocus,
  TacticalPhaseInstructions,
  TacticalSliders,
  TacticsConfig,
  TransitionStyle,
} from '../types/game';
import { calculateTeamTacticalRatings } from '../engine/simulation';

export const DEFAULT_PHASES: TacticalPhaseInstructions = {
  approachPlay: 'Mixed',
  attackingWidth: 'Balanced',
  focusPlay: 'Balanced',
  crossingStyle: 'Balanced',
  playOutOfDefence: true,
  passIntoSpace: false,
  workBallIntoBox: false,
  runAtDefence: false,
  shootOnSight: false,
  overlapLeft: false,
  overlapRight: false,
  underlapLeft: false,
  underlapRight: false,
  whenPossessionLost: 'Standard',
  whenPossessionWon: 'Balanced',
  gkDistributionMethod: 'Mixed',
  gkDistributionTarget: 'Balanced',
  gkDistributionTempo: 'Standard',
  lineOfEngagement: 'Mid Block',
  triggerPress: 'Standard',
  defensiveWidth: 'Standard',
  tacklingStyle: 'Balanced',
  preventShortGkDist: false,
  offsideTrap: false,
  stepUpMore: false,
  attackingCorners: 'Balanced',
  defendingCorners: 'Mixed',
  freeKickRoutine: 'Balanced',
  throwInRoutine: 'Balanced',
};

const SLIDER_META: Array<{ key: keyof TacticalSliders; label: string; low: string; high: string }> = [
  { key: 'mentality', label: 'Mentality', low: 'Ultra Defensive', high: 'All-Out Attack' },
  { key: 'tempo', label: 'Match Tempo', low: 'Patient', high: 'Relentless' },
  { key: 'passingDirectness', label: 'Passing Directness', low: 'Ultra Short', high: 'Long & Direct' },
  { key: 'pressing', label: 'Pressing Intensity', low: 'Stand Off', high: 'Gegenpress' },
  { key: 'defensiveLine', label: 'Defensive Line', low: 'Deep Block', high: 'Very High' },
  { key: 'width', label: 'Team Width', low: 'Narrow', high: 'Touchline Wide' },
  { key: 'creativeFreedom', label: 'Creative Freedom', low: 'Disciplined', high: 'Expressive' },
  { key: 'timeWasting', label: 'Time Management', low: 'Urgent', high: 'Slow Down' },
];

type BuilderTab = 'identity' | 'possession' | 'transition' | 'defence' | 'setpieces';

interface TacticBuilderModalProps {
  open: boolean;
  currentTactics: TacticsConfig;
  squad: Player[];
  tacticalFamiliarity: number;
  onClose: () => void;
  onSave: (name: string, summary: string, override: Partial<TacticsConfig>) => void;
}

export function TacticBuilderModal({
  open,
  currentTactics,
  squad,
  tacticalFamiliarity,
  onClose,
  onSave,
}: TacticBuilderModalProps) {
  const [tab, setTab] = useState<BuilderTab>('identity');
  const [name, setName] = useState(currentTactics.customTacticName ?? '');
  const [summary, setSummary] = useState('');
  const [formation, setFormation] = useState<FormationId>(currentTactics.formation);
  const [sliders, setSliders] = useState<TacticalSliders>({ ...currentTactics.sliders });
  const [phases, setPhases] = useState<TacticalPhaseInstructions>({
    ...DEFAULT_PHASES,
    ...(currentTactics.phases ?? {}),
    whenPossessionWon: currentTactics.transition ?? 'Balanced',
  });

  useEffect(() => {
    if (!open) return;
    setTab('identity');
    setName(currentTactics.customTacticName ?? '');
    setSummary('');
    setFormation(currentTactics.formation);
    setSliders({ ...currentTactics.sliders });
    setPhases({
      ...DEFAULT_PHASES,
      ...(currentTactics.phases ?? {}),
      whenPossessionWon: currentTactics.transition ?? 'Balanced',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const derivedTransition: TransitionStyle = phases.whenPossessionWon;
  const derivedSetPiece: SetPieceFocus =
    phases.attackingCorners === 'Near Post'
      ? 'Near Post'
      : phases.attackingCorners === 'Far Post'
        ? 'Far Post'
        : phases.attackingCorners === 'Short'
          ? 'Short Routines'
          : 'Balanced';

  const previewTactics: TacticsConfig = useMemo(
    () => ({
      ...currentTactics,
      formation,
      sliders,
      phases,
      transition: derivedTransition,
      setPieceFocus: derivedSetPiece,
    }),
    [currentTactics, formation, sliders, phases, derivedTransition, derivedSetPiece],
  );

  const previewProfile = useMemo(
    () => calculateTeamTacticalRatings(squad, previewTactics, tacticalFamiliarity),
    [squad, previewTactics, tacticalFamiliarity],
  );

  if (!open) return null;

  const setPhase = <K extends keyof TacticalPhaseInstructions>(key: K, val: TacticalPhaseInstructions[K]) => {
    setPhases((prev) => ({ ...prev, [key]: val }));
  };

  const applyBlueprint = (id: 'gegenpress' | 'tikitaka' | 'lowblock' | 'wingplay') => {
    if (id === 'gegenpress') {
      setFormation('4-2-3-1');
      setSliders({ mentality: 74, tempo: 84, passingDirectness: 46, pressing: 92, defensiveLine: 82, width: 60, creativeFreedom: 64, timeWasting: 10 });
      setPhases({ ...DEFAULT_PHASES, approachPlay: 'Direct', attackingWidth: 'Balanced', passIntoSpace: true, runAtDefence: true, whenPossessionLost: 'Counter-Press', whenPossessionWon: 'Counter-Attack', gkDistributionMethod: 'Short Kicks', gkDistributionTempo: 'Quickly', lineOfEngagement: 'High Press', triggerPress: 'Much More Often', preventShortGkDist: true, tacklingStyle: 'Get Stuck In', offsideTrap: true, stepUpMore: true, attackingCorners: 'Near Post', defendingCorners: 'Zonal' });
      if (!name.trim()) setName('Relentless Gegenpress');
    } else if (id === 'tikitaka') {
      setFormation('4-3-3');
      setSliders({ mentality: 68, tempo: 44, passingDirectness: 20, pressing: 74, defensiveLine: 76, width: 48, creativeFreedom: 76, timeWasting: 16 });
      setPhases({ ...DEFAULT_PHASES, approachPlay: 'Short Passing', attackingWidth: 'Fairly Narrow', focusPlay: 'Through Middle', crossingStyle: 'Low Crosses', playOutOfDefence: true, workBallIntoBox: true, underlapLeft: true, underlapRight: true, whenPossessionLost: 'Counter-Press', whenPossessionWon: 'Hold Shape', gkDistributionMethod: 'Roll Out', gkDistributionTarget: 'Centre-Backs', lineOfEngagement: 'High Press', triggerPress: 'More Often', preventShortGkDist: true, defensiveWidth: 'Trap Inside', tacklingStyle: 'Stay On Feet', attackingCorners: 'Short', defendingCorners: 'Zonal' });
      if (!name.trim()) setName('Total Control Tiki-Taka');
    } else if (id === 'lowblock') {
      setFormation('5-3-2');
      setSliders({ mentality: 34, tempo: 66, passingDirectness: 76, pressing: 32, defensiveLine: 26, width: 44, creativeFreedom: 36, timeWasting: 54 });
      setPhases({ ...DEFAULT_PHASES, approachPlay: 'Route One', attackingWidth: 'Fairly Narrow', crossingStyle: 'Early Crosses', passIntoSpace: true, playOutOfDefence: false, whenPossessionLost: 'Regroup', whenPossessionWon: 'Counter-Attack', gkDistributionMethod: 'Long Kicks', gkDistributionTarget: 'Over Top', gkDistributionTempo: 'Quickly', lineOfEngagement: 'Low Block', triggerPress: 'Less Often', defensiveWidth: 'Force Outside', tacklingStyle: 'Get Stuck In', offsideTrap: false, attackingCorners: 'Far Post', defendingCorners: 'Man Marking', throwInRoutine: 'Long Into Box' });
      if (!name.trim()) setName('Steel Block Counter');
    } else {
      setFormation('4-4-2');
      setSliders({ mentality: 62, tempo: 68, passingDirectness: 56, pressing: 58, defensiveLine: 56, width: 86, creativeFreedom: 54, timeWasting: 22 });
      setPhases({ ...DEFAULT_PHASES, approachPlay: 'Mixed', attackingWidth: 'Extremely Wide', focusPlay: 'Both Flanks', crossingStyle: 'Whipped', overlapLeft: true, overlapRight: true, runAtDefence: true, whenPossessionLost: 'Standard', whenPossessionWon: 'Counter-Attack', gkDistributionTarget: 'Flanks', lineOfEngagement: 'Mid Block', triggerPress: 'Standard', defensiveWidth: 'Force Outside', attackingCorners: 'Far Post', freeKickRoutine: 'Whipped Delivery' });
      if (!name.trim()) setName('Touchline Wing Overload');
    }
  };

  const TABS: Array<{ id: BuilderTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'identity', label: 'Shape & DNA', icon: Layers },
    { id: 'possession', label: 'In Possession', icon: Swords },
    { id: 'transition', label: 'In Transition', icon: Shuffle },
    { id: 'defence', label: 'Out of Possession', icon: Shield },
    { id: 'setpieces', label: 'Set Pieces', icon: Flag },
  ];

  const formDef = FORMATIONS[formation];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-5xl rounded-2xl border border-zinc-700/80 bg-[#0f151e] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-5 py-3.5 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100 truncate">
              Custom Tactic Studio
            </h2>
            <p className="text-[11px] text-zinc-400 truncate">
              Configure every phase — Possession, Transition, Defence, Set Pieces &amp; DNA — with live match-engine impact.
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 shrink-0">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Phase Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-zinc-800 bg-[#0b1017] px-4 py-2 shrink-0">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body + Live Preview Sidebar */}
        <div className="flex-1 overflow-y-auto overscroll-contain grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-8 p-4 sm:p-5 space-y-5">
            {tab === 'identity' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="text-xs text-zinc-300 space-y-1">
                    <span className="font-medium">Tactic Name</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Heavy Metal 4-2-3-1"
                      className="w-full rounded-lg border border-zinc-700 bg-[#0b1017] px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </label>
                  <label className="text-xs text-zinc-300 space-y-1">
                    <span className="font-medium">Base Formation (20 options)</span>
                    <select
                      value={formation}
                      onChange={(e) => setFormation(e.target.value as FormationId)}
                      className="w-full rounded-lg border border-zinc-700 bg-[#0b1017] px-3 py-2 text-xs font-mono text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    >
                      {Object.values(FORMATIONS).map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label} ({f.category})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block text-xs text-zinc-300 space-y-1">
                  <span className="font-medium">Philosophy Notes</span>
                  <input
                    type="text"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="How does this system build up, press, and defend transitions?"
                    className="w-full rounded-lg border border-zinc-700 bg-[#0b1017] px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  />
                </label>

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    Quick Tactical Starting Templates
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'gegenpress' as const, label: 'Gegenpress', sub: '4-2-3-1 High Press' },
                      { id: 'tikitaka' as const, label: 'Tiki-Taka', sub: '4-3-3 Short Control' },
                      { id: 'lowblock' as const, label: 'Low Block', sub: '5-3-2 Steel Counter' },
                      { id: 'wingplay' as const, label: 'Wing Overload', sub: '4-4-2 Touchline' },
                    ].map((bp) => (
                      <button
                        key={bp.id}
                        onClick={() => applyBlueprint(bp.id)}
                        className="rounded-lg border border-zinc-700/80 bg-[#0b1017] px-3 py-2 text-left hover:border-emerald-500/60 transition-colors"
                      >
                        <div className="text-xs font-semibold text-zinc-100">{bp.label}</div>
                        <div className="text-[10px] text-zinc-400">{bp.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 border-t border-zinc-800 pt-4">
                  {SLIDER_META.map((m) => (
                    <div key={m.key} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-medium text-zinc-200">{m.label}</span>
                        <span className="font-mono font-bold text-emerald-400">{sliders[m.key]}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={sliders[m.key]}
                        onChange={(e) => setSliders((prev) => ({ ...prev, [m.key]: parseInt(e.target.value, 10) }))}
                        className="w-full accent-emerald-500 h-1.5 bg-zinc-800 rounded cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] text-zinc-500">
                        <span>{m.low}</span>
                        <span>{m.high}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === 'possession' && (
              <div className="space-y-4">
                <ChoiceRow
                  label="Approach Play (Build-Up Style)"
                  value={phases.approachPlay}
                  options={['Short Passing', 'Mixed', 'Direct', 'Route One']}
                  onChange={(v) => setPhase('approachPlay', v)}
                />
                <ChoiceRow
                  label="Attacking Width"
                  value={phases.attackingWidth}
                  options={['Fairly Narrow', 'Balanced', 'Wide', 'Extremely Wide']}
                  onChange={(v) => setPhase('attackingWidth', v)}
                />
                <ChoiceRow
                  label="Focus Play Area"
                  value={phases.focusPlay}
                  options={['Balanced', 'Down Left', 'Down Right', 'Through Middle', 'Both Flanks']}
                  onChange={(v) => setPhase('focusPlay', v)}
                />
                <ChoiceRow
                  label="Crossing Style"
                  value={phases.crossingStyle}
                  options={['Balanced', 'Low Crosses', 'Whipped', 'Floated', 'Early Crosses']}
                  onChange={(v) => setPhase('crossingStyle', v)}
                />
                <div className="space-y-2 pt-2 border-t border-zinc-800">
                  <div className="text-xs font-semibold text-zinc-300">Final Third &amp; Flank Instructions</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <ToggleChip label="Play Out of Defence" active={phases.playOutOfDefence} onToggle={() => setPhase('playOutOfDefence', !phases.playOutOfDefence)} />
                    <ToggleChip label="Pass Into Space" active={phases.passIntoSpace} onToggle={() => setPhase('passIntoSpace', !phases.passIntoSpace)} />
                    <ToggleChip label="Work Ball Into Box" active={phases.workBallIntoBox} onToggle={() => setPhase('workBallIntoBox', !phases.workBallIntoBox)} />
                    <ToggleChip label="Run At Defence" active={phases.runAtDefence} onToggle={() => setPhase('runAtDefence', !phases.runAtDefence)} />
                    <ToggleChip label="Shoot On Sight" active={phases.shootOnSight} onToggle={() => setPhase('shootOnSight', !phases.shootOnSight)} />
                    <ToggleChip label="Overlap Left" active={phases.overlapLeft} onToggle={() => setPhase('overlapLeft', !phases.overlapLeft)} />
                    <ToggleChip label="Overlap Right" active={phases.overlapRight} onToggle={() => setPhase('overlapRight', !phases.overlapRight)} />
                    <ToggleChip label="Underlap Left" active={phases.underlapLeft} onToggle={() => setPhase('underlapLeft', !phases.underlapLeft)} />
                    <ToggleChip label="Underlap Right" active={phases.underlapRight} onToggle={() => setPhase('underlapRight', !phases.underlapRight)} />
                  </div>
                </div>
              </div>
            )}

            {tab === 'transition' && (
              <div className="space-y-4">
                <ChoiceRow
                  label="When Possession Is Lost"
                  value={phases.whenPossessionLost}
                  options={['Counter-Press', 'Standard', 'Regroup']}
                  onChange={(v) => setPhase('whenPossessionLost', v)}
                />
                <ChoiceRow
                  label="When Possession Is Won"
                  value={phases.whenPossessionWon}
                  options={['Counter-Attack', 'Balanced', 'Hold Shape']}
                  onChange={(v) => setPhase('whenPossessionWon', v)}
                />
                <ChoiceRow
                  label="GK Distribution Method"
                  value={phases.gkDistributionMethod}
                  options={['Roll Out', 'Short Kicks', 'Mixed', 'Long Kicks']}
                  onChange={(v) => setPhase('gkDistributionMethod', v)}
                />
                <ChoiceRow
                  label="GK Distribution Target"
                  value={phases.gkDistributionTarget}
                  options={['Centre-Backs', 'Full-Backs', 'Flanks', 'Over Top', 'Balanced']}
                  onChange={(v) => setPhase('gkDistributionTarget', v)}
                />
                <ChoiceRow
                  label="GK Distribution Tempo"
                  value={phases.gkDistributionTempo}
                  options={['Quickly', 'Standard', 'Slow Down']}
                  onChange={(v) => setPhase('gkDistributionTempo', v)}
                />
              </div>
            )}

            {tab === 'defence' && (
              <div className="space-y-4">
                <ChoiceRow
                  label="Line of Engagement"
                  value={phases.lineOfEngagement}
                  options={['High Press', 'Mid Block', 'Low Block']}
                  onChange={(v) => setPhase('lineOfEngagement', v)}
                />
                <ChoiceRow
                  label="Trigger Press Frequency"
                  value={phases.triggerPress}
                  options={['Much More Often', 'More Often', 'Standard', 'Less Often']}
                  onChange={(v) => setPhase('triggerPress', v)}
                />
                <ChoiceRow
                  label="Pressing Trap / Defensive Shape"
                  value={phases.defensiveWidth}
                  options={['Force Outside', 'Standard', 'Trap Inside']}
                  onChange={(v) => setPhase('defensiveWidth', v)}
                />
                <ChoiceRow
                  label="Tackling Aggression"
                  value={phases.tacklingStyle}
                  options={['Get Stuck In', 'Balanced', 'Stay On Feet']}
                  onChange={(v) => setPhase('tacklingStyle', v)}
                />
                <div className="space-y-2 pt-2 border-t border-zinc-800">
                  <div className="text-xs font-semibold text-zinc-300">Defensive Line Rules</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <ToggleChip label="Prevent Short GK Dist." active={phases.preventShortGkDist} onToggle={() => setPhase('preventShortGkDist', !phases.preventShortGkDist)} />
                    <ToggleChip label="Use Offside Trap" active={phases.offsideTrap} onToggle={() => setPhase('offsideTrap', !phases.offsideTrap)} />
                    <ToggleChip label="Step Up More" active={phases.stepUpMore} onToggle={() => setPhase('stepUpMore', !phases.stepUpMore)} />
                  </div>
                </div>
              </div>
            )}

            {tab === 'setpieces' && (
              <div className="space-y-4">
                <ChoiceRow
                  label="Attacking Corners Routine"
                  value={phases.attackingCorners}
                  options={['Balanced', 'Near Post', 'Far Post', 'Edge of Box', 'Short']}
                  onChange={(v) => setPhase('attackingCorners', v)}
                />
                <ChoiceRow
                  label="Defending Corners Marking"
                  value={phases.defendingCorners}
                  options={['Zonal', 'Man Marking', 'Mixed']}
                  onChange={(v) => setPhase('defendingCorners', v)}
                />
                <ChoiceRow
                  label="Free-Kick Routine"
                  value={phases.freeKickRoutine}
                  options={['Balanced', 'Direct Shot', 'Whipped Delivery', 'Short Routine']}
                  onChange={(v) => setPhase('freeKickRoutine', v)}
                />
                <ChoiceRow
                  label="Throw-In Routine"
                  value={phases.throwInRoutine}
                  options={['Balanced', 'Long Into Box', 'Short Quick']}
                  onChange={(v) => setPhase('throwInRoutine', v)}
                />
              </div>
            )}
          </div>

          {/* Right Live Preview Column */}
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-zinc-800 bg-[#0b1017] p-4 sm:p-5 space-y-4">
            <div>
              <div className="text-[11px] font-semibold text-zinc-400 mb-2">
                Formation Shape · <span className="font-mono text-zinc-100">{formDef.label}</span>
              </div>
              <div className="relative h-40 w-full rounded-xl border border-emerald-500/25 bg-gradient-to-b from-[#0b2a1e] via-[#0e3525] to-[#0b2a1e] overflow-hidden">
                <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
                <div className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
                <div className="absolute left-1/2 top-0 h-6 w-20 -translate-x-1/2 border-x border-b border-white/15" />
                <div className="absolute left-1/2 bottom-0 h-6 w-20 -translate-x-1/2 border-x border-t border-white/15" />
                {formDef.slots.map((s, idx) => (
                  <div
                    key={idx}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full border border-white/80 bg-emerald-500 text-[8px] font-bold text-white shadow"
                    style={{ left: `${s.x}%`, top: `${s.y}%` }}
                  >
                    {s.position}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-zinc-400">Live Tactical Impact Preview</div>
              <div className="grid grid-cols-2 gap-2 text-center">
                {[
                  { label: 'Possession', value: `${previewProfile.possessionControl}%` },
                  { label: 'Counter Threat', value: `${previewProfile.counterThreat}%` },
                  { label: 'Pressing Power', value: `${previewProfile.pressingEfficiency}%` },
                  { label: 'Buildup Safety', value: `${previewProfile.buildupSecurity}%` },
                  { label: 'Set-Piece xG', value: `${previewProfile.setPieceThreat}%` },
                  { label: 'Stamina Drain', value: `${previewProfile.staminaDrain}×` },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-zinc-800 bg-[#111720] px-2.5 py-2">
                    <div className="text-[10px] text-zinc-400">{stat.label}</div>
                    <div className="font-mono text-sm font-bold text-emerald-400 tabular-nums">{stat.value}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-[#111720] p-3 text-[11px] space-y-1">
              <div className="font-semibold text-zinc-200">Active Phase Summary</div>
              <div className="text-zinc-400">
                Attack: <strong className="text-zinc-100">{phases.approachPlay}</strong> · {phases.attackingWidth}
              </div>
              <div className="text-zinc-400">
                Lost: <strong className="text-zinc-100">{phases.whenPossessionLost}</strong> · Won: <strong className="text-zinc-100">{phases.whenPossessionWon}</strong>
              </div>
              <div className="text-zinc-400">
                Press: <strong className="text-zinc-100">{phases.lineOfEngagement}</strong> · {phases.tacklingStyle}
              </div>
              <div className="text-zinc-400">
                Corners: <strong className="text-zinc-100">{phases.attackingCorners}</strong> / {phases.defendingCorners}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-zinc-800 px-5 py-3.5 bg-[#0b1017] shrink-0">
          <div className="text-[11px] text-zinc-400 hidden sm:block">
            Squad Suitability: <strong className="font-mono text-emerald-400">{previewProfile.suitability}%</strong> · Error Risk: <strong className="font-mono text-amber-300">{previewProfile.styleErrorsRisk}%</strong>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button onClick={onClose} className="rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300 hover:bg-zinc-800">
              Cancel
            </button>
            <button
              disabled={!name.trim()}
              onClick={() => {
                onSave(name.trim(), summary.trim(), {
                  formation,
                  transition: derivedTransition,
                  setPieceFocus: derivedSetPiece,
                  sliders,
                  phases,
                });
                onClose();
              }}
              className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 transition-colors"
            >
              Save &amp; Apply Tactic
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChoiceRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: T[];
  onChange: (val: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold text-zinc-200">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              value === opt
                ? 'border-emerald-400 bg-emerald-600 text-white shadow-sm'
                : 'border-zinc-700/80 bg-[#0b1017] text-zinc-300 hover:border-zinc-500 hover:text-zinc-100'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

function ToggleChip({ label, active, onToggle }: { label: string; active: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
        active
          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
          : 'border-zinc-700/80 bg-[#0b1017] text-zinc-400 hover:text-zinc-200'
      }`}
    >
      <span className="truncate">{label}</span>
      <span className={`h-2 w-2 rounded-full shrink-0 ${active ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
    </button>
  );
}
