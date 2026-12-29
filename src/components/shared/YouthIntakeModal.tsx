import { Check, Sparkles, Trash2, UserPlus, X } from 'lucide-react';
import { getAcademyFacilityMetrics, getYouthPotentialTag } from '../../engine/simulation';
import type { GameState, Player } from '../../types/game';

interface YouthIntakeModalProps {
  open: boolean;
  state: GameState;
  onClose: () => void;
  onSign: (playerId: string) => void;
  onRelease: (playerId: string) => void;
  onSignAll: () => void;
}

function getTagClasses(tone: 'amber' | 'emerald' | 'sky' | 'zinc'): string {
  switch (tone) {
    case 'amber':
      return 'border-amber-500/45 bg-amber-500/15 text-amber-300';
    case 'emerald':
      return 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300';
    case 'sky':
      return 'border-sky-500/45 bg-sky-500/15 text-sky-300';
    default:
      return 'border-zinc-600/60 bg-zinc-800/70 text-zinc-300';
  }
}

function topAttributes(p: Player): Array<{ label: string; value: number }> {
  return [
    { label: 'PAC', value: p.attributes.pace },
    { label: 'SHO', value: p.attributes.shooting },
    { label: 'PAS', value: p.attributes.passing },
    { label: 'DRI', value: p.attributes.dribbling },
    { label: 'DEF', value: p.attributes.defending },
    { label: 'PHY', value: p.attributes.physical },
    { label: 'VIS', value: p.attributes.vision },
    { label: 'COM', value: p.attributes.composure },
  ]
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);
}

export function YouthIntakeModal({
  open,
  state,
  onClose,
  onSign,
  onRelease,
  onSignAll,
}: YouthIntakeModalProps) {
  if (!open) return null;

  const pending = state.pendingYouthIntake ?? [];
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const academyCount = state.players.filter((p) => p.clubId === state.userClubId && p.isYouthProspect).length;
  const metrics = getAcademyFacilityMetrics(
    state.facilities,
    state.training?.coaches ?? [],
    userClub?.reputation ?? 70,
    state.scouts,
  );
  const slotsLeft = Math.max(0, metrics.maxAcademySize - academyCount);
  const academyFull = slotsLeft <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="youth-intake-title"
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-emerald-500/45 bg-[#0e141b] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-emerald-500/25 bg-emerald-950/30 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/45 bg-emerald-500/20 text-emerald-300">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 id="youth-intake-title" className="text-sm font-bold text-zinc-100">
                Season {state.season} Annual Youth Intake
              </h2>
              <p className="mt-0.5 text-[11px] text-emerald-100/80">
                Review your academy trialists below. Sign promising youngsters or release them to free up squad slots.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Close Youth Intake modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Facility Strip */}
        <div className="grid grid-cols-2 gap-3 border-b border-zinc-800 bg-[#0b1016] px-5 py-3 text-[11px] sm:grid-cols-4">
          <div>
            <div className="text-zinc-400">Academy Slots</div>
            <div className={`mt-0.5 font-mono font-semibold tabular-nums ${academyFull ? 'text-rose-400' : 'text-zinc-100'}`}>
              {academyCount} / {metrics.maxAcademySize}
            </div>
          </div>
          <div>
            <div className="text-zinc-400">Facility Level</div>
            <div className="mt-0.5 font-mono font-semibold text-zinc-100 tabular-nums">
              Lv {state.facilities.academy.level}/{state.facilities.academy.maxLevel}
            </div>
          </div>
          <div>
            <div className="text-zinc-400">Weekly XP Speed</div>
            <div className="mt-0.5 font-mono font-semibold text-emerald-400 tabular-nums">
              {metrics.xpMultiplier.toFixed(2)}×
            </div>
          </div>
          <div>
            <div className="text-zinc-400">Wonderkid Odds</div>
            <div className="mt-0.5 font-mono font-semibold text-amber-300 tabular-nums">
              {metrics.wonderkidOddsPct}%
            </div>
          </div>
        </div>

        {/* Prospect List */}
        <div className="max-h-[56vh] space-y-2.5 overflow-y-auto px-5 py-4">
          {pending.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              All trialists from the Season {state.season} intake have been reviewed.
            </div>
          ) : (
            pending.map((p) => {
              const tag = getYouthPotentialTag(p);
              const bestStats = topAttributes(p);
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#111720] px-4 py-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex w-9 items-center justify-center rounded border border-zinc-700 bg-zinc-900 py-0.5 font-mono text-[10px] font-bold text-zinc-200">
                        {p.position}
                      </span>
                      <span className="font-display text-lg font-bold tracking-wide text-zinc-100">
                        {p.name}
                      </span>
                      <span className="text-xs text-zinc-400">
                        {p.age} yrs · {p.nationality}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${getTagClasses(tag.tone)}`}
                      >
                        {tag.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-zinc-300">
                      <span>
                        OVR <strong className="text-zinc-100">{p.overall}</strong>
                      </span>
                      <span>
                        POT <strong className="text-sky-400">{tag.rangeLabel}</strong>
                      </span>
                      <span className="font-sans text-zinc-400">
                        Trait: <strong className="text-zinc-200 font-medium">{p.traits[0] ?? 'Raw Talent'}</strong>
                      </span>
                      <span className="text-zinc-500">
                        {bestStats.map((s) => `${s.label} ${s.value}`).join(' · ')}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRelease(p.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Release
                    </button>
                    <button
                      type="button"
                      onClick={() => onSign(p.id)}
                      disabled={academyFull}
                      title={academyFull ? 'Academy is full (12/12). Release or promote a prospect first.' : undefined}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Sign to Academy
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-[#0a0f15] px-5 py-3.5">
          <div className="text-[11px] text-zinc-400">
            {academyFull && pending.length > 0
              ? 'Academy full (12/12) — promote or release a current prospect to sign more.'
              : pending.length > 0
                ? `${pending.length} trialist${pending.length === 1 ? '' : 's'} remaining · ${slotsLeft} slot${slotsLeft === 1 ? '' : 's'} open`
                : 'Intake complete'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-zinc-700 px-3.5 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              {pending.length > 0 ? 'Review Later' : 'Close'}
            </button>
            {pending.length > 0 && (
              <button
                type="button"
                onClick={onSignAll}
                disabled={academyFull}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
                Sign All Available ({Math.min(pending.length, slotsLeft)})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
