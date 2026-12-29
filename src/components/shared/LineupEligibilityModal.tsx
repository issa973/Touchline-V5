import { AlertTriangle, Bandage, ShieldAlert, Sparkles, UserX, Users, X } from 'lucide-react';
import type { LineupEligibilityIssue, LineupEligibilityReport } from '../../engine/simulation';

interface LineupEligibilityModalProps {
  open: boolean;
  report: LineupEligibilityReport | null;
  contextLabel?: string; // e.g., "Kick Off Live Match", "Instant Simulate", "Matchday"
  onClose: () => void;
  onGoToTactics: () => void;
  onAutoFix: () => void;
  onClearBenchAndProceed?: () => void;
  onForceEmergencyProceed?: () => void;
}

function getReasonStyle(reason: LineupEligibilityIssue['reason']): {
  badge: string;
  label: string;
} {
  switch (reason) {
    case 'injured':
      return { badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300', label: 'Injured' };
    case 'suspended':
      return { badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300', label: 'Suspended' };
    case 'loaned-out':
      return { badge: 'border-sky-500/40 bg-sky-500/15 text-sky-300', label: 'Loaned Out' };
    case 'duplicate':
      return { badge: 'border-violet-500/40 bg-violet-500/15 text-violet-300', label: 'Duplicate' };
    case 'missing':
    default:
      return { badge: 'border-zinc-500/40 bg-zinc-500/15 text-zinc-300', label: 'Unavailable' };
  }
}

function IssueRow({ issue }: { issue: LineupEligibilityIssue }) {
  const style = getReasonStyle(issue.reason);
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/90 bg-[#0b1016] px-3 py-2 text-xs">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="inline-flex w-9 shrink-0 items-center justify-center rounded border border-zinc-700 bg-zinc-900 py-0.5 font-mono text-[10px] font-bold text-zinc-300">
          {issue.positionLabel}
        </span>
        <div className="min-w-0">
          <div className="truncate font-semibold text-zinc-100">{issue.playerName}</div>
          <div className="truncate text-[11px] text-zinc-400">{issue.detail}</div>
        </div>
      </div>
      <span
        className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${style.badge}`}
      >
        {issue.reason === 'injured' && <Bandage className="h-3 w-3" />}
        {issue.reason === 'suspended' && <ShieldAlert className="h-3 w-3" />}
        {issue.reason === 'missing' && <UserX className="h-3 w-3" />}
        {style.label}
      </span>
    </div>
  );
}

export function LineupEligibilityModal({
  open,
  report,
  contextLabel = 'Matchday',
  onClose,
  onGoToTactics,
  onAutoFix,
  onClearBenchAndProceed,
  onForceEmergencyProceed,
}: LineupEligibilityModalProps) {
  if (!open || !report || report.ok) return null;

  const isBlockingXI = report.hasBlockingStarterIssues;
  const hasBenchOnly = !isBlockingXI && report.hasBenchIssues;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lineup-gate-title"
    >
      <div
        className={`w-full max-w-lg rounded-xl border bg-[#0e141b] shadow-2xl overflow-hidden ${
          isBlockingXI ? 'border-rose-500/45' : 'border-amber-500/45'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-start justify-between gap-3 border-b px-5 py-4 ${
            isBlockingXI
              ? 'border-rose-500/25 bg-rose-950/35'
              : 'border-amber-500/25 bg-amber-950/30'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                isBlockingXI
                  ? 'border-rose-500/45 bg-rose-500/20 text-rose-300'
                  : 'border-amber-500/45 bg-amber-500/20 text-amber-300'
              }`}
            >
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 id="lineup-gate-title" className="text-sm font-bold text-zinc-100">
                {isBlockingXI
                  ? 'Starting XI Not Eligible for ' + contextLabel
                  : 'Unavailable Players on Bench'}
              </h2>
              <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-300">
                {isBlockingXI
                  ? `${report.starterIssues.length} starting slot${report.starterIssues.length === 1 ? '' : 's'} must be replaced before you can kick off.`
                  : `${report.benchIssues.length} bench slot${report.benchIssues.length === 1 ? '' : 's'} contain injured, suspended, or unavailable players.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Close lineup warning"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[55vh] space-y-4 overflow-y-auto px-5 py-4">
          {report.eligibleSeniorCount < 11 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-amber-100">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <span className="font-semibold">Squad Shortage:</span> Only{' '}
                <strong className="font-mono">{report.eligibleSeniorCount}</strong> fit senior player
                {report.eligibleSeniorCount === 1 ? '' : 's'} available
                {report.eligibleYouthCount > 0
                  ? ` (+${report.eligibleYouthCount} academy player${report.eligibleYouthCount === 1 ? '' : 's'} ready as temporary cover).`
                  : '. Proceeding will assign emergency youth cover so your save cannot soft-lock.'}
              </div>
            </div>
          )}

          {report.starterIssues.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                <span>Starting XI (Blocking)</span>
                <span className="font-mono">{report.starterIssues.length}</span>
              </div>
              <div className="space-y-1.5">
                {report.starterIssues.map((issue, idx) => (
                  <IssueRow key={`xi-${issue.slotIndex}-${issue.playerId}-${idx}`} issue={issue} />
                ))}
              </div>
            </div>
          )}

          {report.benchIssues.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                <span>Bench</span>
                <span className="font-mono">{report.benchIssues.length}</span>
              </div>
              <div className="space-y-1.5">
                {report.benchIssues.map((issue, idx) => (
                  <IssueRow key={`bn-${issue.slotIndex}-${issue.playerId}-${idx}`} issue={issue} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-[#0a0f15] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onGoToTactics}
              className="rounded-md border border-zinc-600 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800 whitespace-nowrap"
            >
              Go to Tactics / Squad
            </button>
            {hasBenchOnly && onClearBenchAndProceed && (
              <button
                type="button"
                onClick={onClearBenchAndProceed}
                className="rounded-md border border-amber-500/45 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
              >
                Clear Bench &amp; Continue
              </button>
            )}
            {report.canForceProceed && onForceEmergencyProceed && (
              <button
                type="button"
                onClick={onForceEmergencyProceed}
                className="rounded-md border border-amber-500/45 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
              >
                Proceed with Emergency Cover
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onAutoFix}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Auto-Fix Lineup
          </button>
        </div>
      </div>
    </div>
  );
}
