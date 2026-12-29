import type {
  DefensiveLine,
  Mentality,
  PassingStyle,
  Pressing,
  TacticsConfig,
  Tempo,
  TransitionStyle,
} from '../../types/game';

interface TacticalQuickBarProps {
  tactics: TacticsConfig;
  onChange: <K extends keyof TacticsConfig>(key: K, value: TacticsConfig[K]) => void;
  compact?: boolean;
  includeMentality?: boolean;
}

const MENTALITIES: Mentality[] = ['Defensive', 'Cautious', 'Balanced', 'Positive', 'Attacking'];
const BUILD_UP: PassingStyle[] = ['Short', 'Mixed', 'Direct'];
const DEF_LINES: DefensiveLine[] = ['Deep', 'Standard', 'High'];
const PRESSING: Pressing[] = ['Low Block', 'Mid Block', 'High Press', 'Gegenpress'];
const WIDTHS: Array<TacticsConfig['width']> = ['Narrow', 'Balanced', 'Wide'];
const TEMPOS: Tempo[] = ['Low', 'Standard', 'High'];
const TRANSITIONS: TransitionStyle[] = ['Hold Shape', 'Balanced', 'Counter-Attack'];

/**
 * Unified, engine-synced tactical control strip shared across TacticsView,
 * Matchday pre-match prep, and live touchline adjustments.
 */
export function TacticalQuickBar({
  tactics,
  onChange,
  compact = false,
  includeMentality = true,
}: TacticalQuickBarProps) {
  return (
    <div className={`grid ${compact ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5'}`}>
      {includeMentality && (
        <TacticSelect
          label="Mentality"
          value={tactics.mentality}
          options={MENTALITIES}
          onChange={(v) => onChange('mentality', v)}
          compact={compact}
        />
      )}
      <TacticSelect
        label="Build-Up"
        value={tactics.passing}
        options={BUILD_UP}
        onChange={(v) => onChange('passing', v)}
        compact={compact}
      />
      <TacticSelect
        label="Def. Line"
        value={tactics.defensiveLine}
        options={DEF_LINES}
        onChange={(v) => onChange('defensiveLine', v)}
        compact={compact}
      />
      <TacticSelect
        label="Pressing"
        value={tactics.pressing}
        options={PRESSING}
        onChange={(v) => onChange('pressing', v)}
        compact={compact}
      />
      <TacticSelect
        label="Width"
        value={tactics.width}
        options={WIDTHS}
        onChange={(v) => onChange('width', v)}
        compact={compact}
      />
      <TacticSelect
        label="Tempo"
        value={tactics.tempo}
        options={TEMPOS}
        onChange={(v) => onChange('tempo', v)}
        compact={compact}
      />
      <TacticSelect
        label="Transition"
        value={tactics.transition}
        options={TRANSITIONS}
        onChange={(v) => onChange('transition', v)}
        compact={compact}
      />
    </div>
  );
}

function TacticSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  compact,
}: {
  label: string;
  value: T;
  options: T[];
  onChange: (v: T) => void;
  compact: boolean;
}) {
  return (
    <label className="block space-y-1">
      <span className={`block font-medium uppercase tracking-wider text-zinc-500 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={`w-full rounded-md border border-zinc-700/80 bg-[#0b1016] text-zinc-100 font-medium focus:border-emerald-500 focus:outline-none ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        }`}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </label>
  );
}
