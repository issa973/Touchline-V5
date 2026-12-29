import React from 'react';
import { Trophy, TrendingUp, AlertTriangle, ShieldAlert, Newspaper, Briefcase, Sparkles, ArrowRight } from 'lucide-react';
import type { SeasonFinaleEvent, JobOffer, SackedState } from '../../types/game';

interface SeasonFinaleModalProps {
  event: SeasonFinaleEvent | null | undefined;
  sackedState?: SackedState | null;
  jobOffers?: JobOffer[];
  onDismiss: () => void;
  onViewJobs: () => void;
  onAcceptJob: (clubId: string) => void;
  onStartNewCareer?: () => void;
}

export const SeasonFinaleModal: React.FC<SeasonFinaleModalProps> = ({
  event,
  sackedState,
  jobOffers = [],
  onDismiss,
  onViewJobs,
  onAcceptJob,
  onStartNewCareer,
}) => {
  if (!event) return null;

  const isChampion = event.type === 'champion';
  const isPromoted = event.type === 'promoted';
  const isEuro = event.type === 'european';
  const isRelegated = event.type === 'relegated';
  const isSacked = event.type === 'sacked';

  const palette = isChampion
    ? {
        border: 'border-amber-500/50',
        glow: 'from-amber-500/25 via-emerald-500/10 to-zinc-950',
        badge: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
        icon: Trophy,
        iconClass: 'text-amber-300',
        label: 'League Champions',
      }
    : isPromoted
      ? {
          border: 'border-emerald-500/50',
          glow: 'from-emerald-500/25 via-teal-500/10 to-zinc-950',
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
          icon: TrendingUp,
          iconClass: 'text-emerald-300',
          label: 'Promoted',
        }
      : isEuro
        ? {
            border: 'border-sky-500/45',
            glow: 'from-sky-500/20 via-indigo-500/10 to-zinc-950',
            badge: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
            icon: Sparkles,
            iconClass: 'text-sky-300',
            label: 'European Qualification',
          }
        : isSacked
          ? {
              border: 'border-rose-600/60',
              glow: 'from-rose-600/25 via-red-950/20 to-zinc-950',
              badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
              icon: ShieldAlert,
              iconClass: 'text-rose-400',
              label: 'Relieved of Duty',
            }
          : isRelegated
            ? {
                border: 'border-rose-500/50',
                glow: 'from-rose-500/20 via-zinc-900 to-zinc-950',
                badge: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
                icon: AlertTriangle,
                iconClass: 'text-rose-400',
                label: 'Relegated',
              }
            : {
                border: 'border-zinc-700',
                glow: 'from-zinc-800/60 via-zinc-900 to-zinc-950',
                badge: 'bg-zinc-800 text-zinc-200 border-zinc-600',
                icon: Newspaper,
                iconClass: 'text-emerald-400',
                label: 'Season Complete',
              };

  const Icon = palette.icon;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div
        className={`max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border ${palette.border} bg-gradient-to-b ${palette.glow} shadow-2xl`}
      >
        <div className="p-7 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-black/40 shadow-lg">
            <Icon className={`h-9 w-9 ${palette.iconClass}`} />
          </div>
          <div className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${palette.badge}`}>
            Season {event.season} · {palette.label}
          </div>
          <h2 className="mt-4 text-2xl font-black tracking-tight text-white sm:text-3xl">
            {event.headline}
          </h2>
          <p className="mt-2 text-sm text-zinc-300">
            Finished <span className="font-bold text-white">#{event.finalPosition}</span> in {event.leagueName} with{' '}
            <span className="font-bold text-white">{event.points} pts</span>
          </p>

          {event.trophiesWon.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {event.trophiesWon.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-200"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  {t}
                </span>
              ))}
            </div>
          )}

          {typeof event.clubRepBefore === 'number' && typeof event.clubRepAfter === 'number' && (
            <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2 rounded-lg border border-zinc-700/80 bg-black/40 px-4 py-2 text-xs">
              <span className="uppercase tracking-wider text-zinc-400 font-semibold">Club Reputation</span>
              <span
                className={`font-mono text-sm font-bold tabular-nums ${
                  (event.clubRepDelta ?? 0) > 0
                    ? 'text-emerald-400'
                    : (event.clubRepDelta ?? 0) < 0
                      ? 'text-rose-400'
                      : 'text-zinc-200'
                }`}
              >
                {event.clubRepBefore} → {event.clubRepAfter} ({(event.clubRepDelta ?? 0) >= 0 ? '+' : ''}
                {event.clubRepDelta ?? 0})
              </span>
              {event.clubRepTierAfter && (
                <span className="rounded border border-zinc-600/80 bg-zinc-800/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-200">
                  {event.clubRepTierAfter}
                </span>
              )}
            </div>
          )}

          {/* Media Quote */}
          <div className="mt-5 rounded-xl border border-white/10 bg-black/35 p-4 text-left">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <Newspaper className="h-3.5 w-3.5 text-emerald-400" />
              Press & Media Reaction
            </div>
            <p className="text-sm italic text-zinc-200">{event.mediaQuote}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5 text-xs">
                <div className="font-semibold text-zinc-300">Board Statement</div>
                <p className="mt-0.5 text-zinc-400">{event.boardReaction}</p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5 text-xs">
                <div className="font-semibold text-zinc-300">Fan Reaction</div>
                <p className="mt-0.5 text-zinc-400">{event.fanReaction}</p>
              </div>
            </div>
          </div>

          {isSacked && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 p-4 text-left">
              <div className="text-xs font-bold uppercase tracking-wider text-rose-300">
                {sackedState?.reason ?? 'The board terminated your contract.'}
              </div>
              {jobOffers.length > 0 && (
                <div className="mt-3 space-y-2">
                  <div className="text-[11px] font-semibold text-zinc-300">Available Managerial Offers:</div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {jobOffers.slice(0, 4).map((offer) => (
                      <button
                        key={offer.id}
                        type="button"
                        onClick={() => {
                          onAcceptJob(offer.clubId);
                          onDismiss();
                        }}
                        className="flex items-center justify-between rounded-lg border border-zinc-700 bg-zinc-900/90 px-3 py-2 text-left text-xs transition hover:border-emerald-500 hover:bg-zinc-800"
                      >
                        <div>
                          <div className="font-bold text-white">{offer.clubName}</div>
                          <div className="text-[10px] text-zinc-400">
                            €{offer.budget.toFixed(0)}M budget · Div {offer.division}
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-emerald-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {isSacked ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onDismiss();
                    onViewJobs();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
                >
                  <Briefcase className="h-4 w-4" />
                  Browse All Jobs
                </button>
                {onStartNewCareer && (
                  <button
                    type="button"
                    onClick={() => {
                      onDismiss();
                      onStartNewCareer();
                    }}
                    className="rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:border-zinc-500 hover:text-white"
                  >
                    Start New Career
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onDismiss}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
                >
                  Begin Season {event.season + 1}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDismiss();
                    onViewJobs();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:border-zinc-500 hover:text-white"
                >
                  <Briefcase className="h-4 w-4" />
                  Explore Job Offers
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
