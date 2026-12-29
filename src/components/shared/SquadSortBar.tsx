import { ArrowDown, ArrowUp } from 'lucide-react';

export type SortDir = 'asc' | 'desc';

export interface SortOption<K extends string> {
  value: K;
  label: string;
}

const POSITION_ORDER: Record<string, number> = {
  GK: 0,
  CB: 1,
  LB: 2,
  RB: 3,
  DM: 4,
  CM: 5,
  AM: 6,
  LW: 7,
  RW: 8,
  ST: 9,
};

export function comparePositions(a: string, b: string): number {
  const oa = POSITION_ORDER[a] ?? 99;
  const ob = POSITION_ORDER[b] ?? 99;
  return oa - ob || a.localeCompare(b);
}

interface SquadSortBarProps<K extends string> {
  value: K;
  dir: SortDir;
  options: SortOption<K>[];
  onChangeValue: (key: K) => void;
  onToggleDir: () => void;
  className?: string;
}

export function SquadSortBar<K extends string>({
  value,
  dir,
  options,
  onChangeValue,
  onToggleDir,
  className = '',
}: SquadSortBarProps<K>) {
  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <select
        value={value}
        onChange={(e) => onChangeValue(e.target.value as K)}
        aria-label="Sort players by"
        className="rounded-md border border-zinc-700 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            Sort: {opt.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onToggleDir}
        title={dir === 'desc' ? 'Descending (click for ascending)' : 'Ascending (click for descending)'}
        aria-label={dir === 'desc' ? 'Sort descending' : 'Sort ascending'}
        className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-md border border-zinc-700 bg-[#0b0f14] text-zinc-300 hover:border-emerald-500 hover:text-emerald-300 transition-colors shrink-0"
      >
        {dir === 'desc' ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowUp className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
