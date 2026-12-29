import { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Flame,
  MessageSquareQuote,
  Newspaper,
  Shield,
  Swords,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  MIND_GAME_ACTIONS,
  computeMediaPressure,
  getClubManagerName,
  getRivalryLabel,
} from '../data/managers';
import type { ActiveTab, GameState, MindGameActionId } from '../types/game';
import { getSeasonLabel } from '../utils/format';
import { ClubCrest } from './shared/ClubCrest';
import pressConferenceImg from '../assets/images/press_conference_room_1797992070711.jpg';
import { MediaFrame } from './shared/MediaFrame';

interface PressViewProps {
  state: GameState;
  onAnswer: (conferenceId: string, optionId: string) => void;
  onFireMindGame: (targetClubId: string, actionId: MindGameActionId) => void;
  onNavigate?: (tab: ActiveTab) => void;
  onToggleAssistantPress?: (enabled: boolean) => void;
}

export function PressView({ state, onAnswer, onFireMindGame, onNavigate, onToggleAssistantPress }: PressViewProps) {
  const assistantHandlesPress = Boolean(state.delegation?.assistantHandlesPress);
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const userLeagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';

  const nextFix = state.fixtures.find(
    (f) => f.week === state.week && !f.played && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId),
  );
  const nextOppId = nextFix
    ? nextFix.homeClubId === state.userClubId
      ? nextFix.awayClubId
      : nextFix.homeClubId
    : state.clubs.find((c) => !c.isGuestEuroClub && c.id !== state.userClubId && (c.leagueId ?? 'eng-1') === userLeagueId)?.id ?? '';

  const [tab, setTab] = useState<'briefings' | 'mind-games' | 'rivalries' | 'archive'>('briefings');
  const [selectedRivalId, setSelectedRivalId] = useState<string>(nextOppId);
  const [lastExchange, setLastExchange] = useState<{ clubName: string; managerName: string; quote: string; reply?: string; reaction: string } | null>(null);

  useEffect(() => {
    if (nextOppId) setSelectedRivalId(nextOppId);
  }, [state.week, nextOppId]);

  const leagueRivals = useMemo(
    () =>
      state.clubs
        .filter((c) => !c.isGuestEuroClub && c.id !== state.userClubId && (c.leagueId ?? 'eng-1') === userLeagueId)
        .sort((a, b) => b.reputation - a.reputation),
    [state.clubs, state.userClubId, userLeagueId],
  );

  const activeConf = state.pressConferences.find((c) => !c.answered);
  const answered = state.pressConferences.filter((c) => c.answered);
  const pressure = computeMediaPressure(userClub, state.mediaPressure, state.boardConfidence, state.fanSupport);
  const rivalriesMap = state.managerRivalries ?? {};
  const rivalryList = Object.values(rivalriesMap).sort((a, b) => a.tension - b.tension);

  const targetClub = state.clubs.find((c) => c.id === (selectedRivalId || nextOppId)) ?? leagueRivals[0];
  const targetManager = targetClub ? getClubManagerName(targetClub.id, targetClub.name) : '';
  const targetRel = targetClub ? rivalriesMap[targetClub.id] : undefined;
  const targetRelBadge = getRivalryLabel(targetRel?.tension ?? 0);

  const handleFire = (actionId: MindGameActionId) => {
    if (!targetClub) return;
    const def = MIND_GAME_ACTIONS.find((a) => a.id === actionId);
    if (!def) return;
    const quote = def.buildQuote(userClub, targetClub, targetManager);
    const outcome = def.buildOutcome(userClub, targetClub, targetManager);
    setLastExchange({
      clubName: targetClub.name,
      managerName: targetManager,
      quote,
      reply: outcome.rivalReply,
      reaction: outcome.mediaReaction,
    });
    onFireMindGame(targetClub.id, actionId);
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs text-zinc-400">
            Media Scrutiny · Board &amp; Fan Trust · Manager Mind Games &amp; Touchline Rivalries
          </div>
          <h1 className="mt-0.5 font-display text-3xl font-bold tracking-wide text-zinc-100">Press Room</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onToggleAssistantPress && (
            <button
              onClick={() => onToggleAssistantPress(!assistantHandlesPress)}
              className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                assistantHandlesPress
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-700 bg-[#111720] text-zinc-300 hover:border-zinc-500'
              }`}
              title="Let your assistant manager automatically answer scheduled pre- and post-match press conferences"
            >
              <Bot className="h-3.5 w-3.5" />
              Assistant Press: {assistantHandlesPress ? 'ON' : 'OFF'}
            </button>
          )}
          {onNavigate && (
            <button
              onClick={() => onNavigate('staff')}
              className="rounded-md border border-zinc-700 bg-[#111720] px-3 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/50 whitespace-nowrap"
            >
              Staff &amp; Duties
            </button>
          )}
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-md border border-zinc-800 bg-[#111720] p-1">
            {[
              { id: 'briefings', label: activeConf ? 'Briefings (1)' : 'Briefings' },
              { id: 'mind-games', label: 'Mind Games' },
              { id: 'rivalries', label: `Rivalries (${rivalryList.length})` },
              { id: 'archive', label: `Archive (${answered.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === t.id ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Media Pressure & Support Gauges */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Media Pressure</span>
            <Flame className={`h-3.5 w-3.5 ${pressure.toneClass}`} />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-zinc-100 tabular-nums">{pressure.score}/100</span>
            <span className={`text-[11px] font-semibold ${pressure.toneClass}`}>{pressure.label}</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-zinc-800">
            <div
              className={`h-full rounded-full ${pressure.score >= 70 ? 'bg-rose-500' : pressure.score >= 50 ? 'bg-amber-500' : 'bg-emerald-500'}`}
              style={{ width: `${pressure.score}%` }}
            />
          </div>
          <p className="text-[10px] text-zinc-500">{pressure.streakText}</p>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Board Confidence</span>
            <Shield className="h-3.5 w-3.5 text-sky-400" />
          </div>
          <div className="font-mono text-2xl font-bold text-zinc-100 tabular-nums">{state.boardConfidence}%</div>
          <div className="h-1.5 w-full rounded-full bg-zinc-800">
            <div className={`h-full rounded-full ${state.boardConfidence >= 65 ? 'bg-sky-500' : state.boardConfidence >= 45 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${state.boardConfidence}%` }} />
          </div>
          <p className="text-[10px] text-zinc-500">Accountability &amp; calm handling boost board backing.</p>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Fan Support</span>
            <Users className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="font-mono text-2xl font-bold text-zinc-100 tabular-nums">{state.fanSupport}%</div>
          <div className="h-1.5 w-full rounded-full bg-zinc-800">
            <div className={`h-full rounded-full ${state.fanSupport >= 65 ? 'bg-emerald-500' : state.fanSupport >= 45 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${state.fanSupport}%` }} />
          </div>
          <p className="text-[10px] text-zinc-500">Supporters love bold ambitions &amp; fiery rivalry digs.</p>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Dressing Room Morale</span>
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="font-mono text-2xl font-bold text-zinc-100 tabular-nums">{state.squadMorale}%</div>
          <div className="h-1.5 w-full rounded-full bg-zinc-800">
            <div className={`h-full rounded-full ${state.squadMorale >= 65 ? 'bg-emerald-500' : state.squadMorale >= 45 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${state.squadMorale}%` }} />
          </div>
          <p className="text-[10px] text-zinc-500">Shielding players during bad runs keeps morale steady.</p>
        </div>
      </div>

      {/* BRIEFINGS TAB */}
      {tab === 'briefings' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 rounded-xl border border-zinc-800 bg-[#111720] overflow-hidden">
          <div className="lg:col-span-5 flex flex-col">
            <MediaFrame
              src={pressConferenceImg}
              alt="Club press conference room"
              className="flex-1 min-h-[160px] max-h-[180px] lg:max-h-none"
            />
            <div className="border-t border-zinc-800 bg-[#0d131a] p-4 text-xs text-zinc-400 leading-relaxed">
              <div className={`font-semibold ${pressure.toneClass}`}>{pressure.label}</div>
              <p className="mt-1">{pressure.summary}</p>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 flex flex-col justify-center space-y-5">
            {!activeConf ? (
              <div className="space-y-4 py-6">
                <div className="text-lg font-semibold text-zinc-100">Press room quiet — briefing complete</div>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  You&apos;ve answered this week&apos;s scheduled briefing. Want to stir headlines anyway? Jump to <strong className="text-emerald-400">Mind Games</strong> to take a dig at an upcoming rival manager or build respect across the league.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {state.phase === 'pre-match' && onNavigate && (
                    <button
                      onClick={() => onNavigate('matchday')}
                      className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      Proceed to Matchday
                    </button>
                  )}
                  <button
                    onClick={() => setTab('mind-games')}
                    className="inline-flex items-center gap-2 rounded-md border border-zinc-700 bg-[#0e141b] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-emerald-500 hover:text-emerald-300"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    Launch Mind Games
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          activeConf.stage === 'crisis'
                            ? 'border-rose-500/40 bg-rose-500/12 text-rose-300'
                            : activeConf.stage === 'title-race'
                              ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                              : 'border-sky-500/40 bg-sky-500/12 text-sky-300'
                        }`}
                      >
                        {activeConf.contextLabel}
                      </span>
                      <span className="rounded border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                        {activeConf.stage === 'post-match' ? 'Required Post-Match' : 'Required Before Kick-Off'}
                      </span>
                    </div>
                    {activeConf.opponentManager && (
                      <span className="text-[11px] text-zinc-400">
                        Opposing Manager: <strong className="text-zinc-200">{activeConf.opponentManager}</strong>
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-500 pt-1">
                    {activeConf.journalist} · {activeConf.outlet}
                  </div>
                  <p className="pt-1 text-lg font-medium leading-snug text-zinc-100">
                    &ldquo;{activeConf.question}&rdquo;
                  </p>
                </div>

                <div className="space-y-2.5">
                  {activeConf.options.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onAnswer(activeConf.id, opt.id)}
                      className="w-full rounded-lg border border-zinc-700/90 bg-[#0e141b] p-4 text-left hover:border-emerald-500/70 hover:bg-emerald-500/6 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            opt.tone === 'Mind Games' || opt.tone === 'Defiant'
                              ? 'text-amber-300'
                              : opt.tone === 'Demanding'
                                ? 'text-rose-300'
                                : 'text-emerald-400'
                          }`}
                        >
                          {opt.tone} Response
                        </span>
                        <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                          Morale {opt.moraleDelta >= 0 ? `+${opt.moraleDelta}` : opt.moraleDelta} · Board {opt.boardDelta >= 0 ? `+${opt.boardDelta}` : opt.boardDelta} · Fans {opt.fanDelta >= 0 ? `+${opt.fanDelta}` : opt.fanDelta}
                          {typeof opt.rivalryDelta === 'number' && opt.rivalryDelta !== 0 && (
                            <span className={opt.rivalryDelta < 0 ? ' text-amber-300' : ' text-sky-300'}>
                              {' '}· Rivalry {opt.rivalryDelta < 0 ? '↑' : '↓'}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="mt-1.5 text-sm text-zinc-200">&ldquo;{opt.label}&rdquo;</div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MIND GAMES TAB */}
      {tab === 'mind-games' && targetClub && (
        <div className="space-y-5">
          <div className="rounded-xl border border-zinc-800 bg-[#111720] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <ClubCrest club={targetClub} size="md" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-2xl font-bold text-zinc-100">{targetManager}</span>
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${targetRelBadge.badge}`}>
                      {targetRelBadge.label}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400">
                    Manager of {targetClub.name}
                    {targetClub.id === nextOppId ? ' · Next Match Opponent' : ''} · Relationship Score:{' '}
                    <span className="font-mono text-zinc-200">{targetRel?.tension ?? 0}</span>
                  </div>
                </div>
              </div>
              <label className="text-[11px] text-zinc-400">
                Select Target Club
                <select
                  value={targetClub.id}
                  onChange={(e) => {
                    setSelectedRivalId(e.target.value);
                    setLastExchange(null);
                  }}
                  className="mt-1 block rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-1.5 text-xs text-zinc-100"
                >
                  {leagueRivals.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {getClubManagerName(c.id, c.name)} {c.id === nextOppId ? '(Next)' : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 pt-1">
              {MIND_GAME_ACTIONS.map((act) => (
                <button
                  key={act.id}
                  onClick={() => handleFire(act.id)}
                  className="flex flex-col items-start rounded-lg border border-zinc-800 bg-[#0c1219] p-4 text-left hover:border-emerald-500/70 hover:bg-emerald-500/6 transition-colors"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-100">{act.title}</span>
                    <MessageSquareQuote className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  </div>
                  <div className="mt-0.5 text-[10px] font-medium text-emerald-400/90">{act.tagline}</div>
                  <p className="mt-2 text-[11px] italic text-zinc-400 leading-relaxed line-clamp-3">
                    &ldquo;{act.buildQuote(userClub, targetClub, targetManager)}&rdquo;
                  </p>
                </button>
              ))}
            </div>
          </div>

          {lastExchange && (
            <div className="rounded-xl border border-amber-500/35 bg-[#161512] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <Newspaper className="h-3.5 w-3.5" />
                Breaking Press Exchange — {lastExchange.clubName}
              </div>
              <p className="text-sm text-zinc-100">&ldquo;{lastExchange.quote}&rdquo;</p>
              <p className="text-xs text-zinc-400">{lastExchange.reaction}</p>
              {lastExchange.reply && (
                <div className="rounded-md border border-zinc-700/80 bg-[#0e1116] px-3.5 py-2.5 text-xs text-amber-200">
                  {lastExchange.reply}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* RIVALRIES TAB */}
      {tab === 'rivalries' && (
        <div className="rounded-xl border border-zinc-800 bg-[#111720] overflow-hidden">
          {rivalryList.length === 0 ? (
            <div className="py-14 text-center text-xs text-zinc-500">
              No manager feuds or friendships yet. Answer press briefings or fire digs in <strong className="text-zinc-300">Mind Games</strong> to build rivalries across the league.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/70">
              {rivalryList.map((riv) => {
                const club = state.clubs.find((c) => c.id === riv.clubId);
                const badge = getRivalryLabel(riv.tension);
                const barPct = Math.round(((riv.tension + 100) / 200) * 100);
                return (
                  <div key={riv.clubId} className="p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <ClubCrest club={club} size="md" />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-zinc-100">{riv.managerName}</span>
                          <span className="text-xs text-zinc-400">({riv.clubName})</span>
                          <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${badge.badge}`}>
                            {badge.label}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-400 italic">&ldquo;{riv.lastQuote}&rdquo;</div>
                        {riv.lastReply && (
                          <div className="text-xs text-amber-200/90">{riv.lastReply}</div>
                        )}
                      </div>
                    </div>
                    <div className="w-44 space-y-1.5 shrink-0">
                      <div className="flex justify-between font-mono text-[10px] text-zinc-400">
                        <span>Hostile</span>
                        <span>{riv.tension}</span>
                        <span>Respect</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${riv.tension <= -25 ? 'bg-rose-500' : riv.tension >= 25 ? 'bg-emerald-500' : 'bg-zinc-400'}`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <button
                        onClick={() => {
                          setSelectedRivalId(riv.clubId);
                          setLastExchange(null);
                          setTab('mind-games');
                        }}
                        className="w-full rounded border border-zinc-700 bg-[#0b0f14] py-1 text-[11px] font-medium text-zinc-200 hover:border-emerald-500 hover:text-emerald-300"
                      >
                        Respond in Press
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ARCHIVE TAB */}
      {tab === 'archive' && (
        <div className="rounded-xl border border-zinc-800 bg-[#111720] overflow-hidden">
          {answered.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No archived press conferences yet.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/60">
              {answered.map((pc) => {
                const chosen = pc.options.find((o) => o.id === pc.chosenOptionId);
                return (
                  <div key={pc.id} className="p-5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-zinc-400">
                      <span>{pc.contextLabel} · {pc.outlet}</span>
                      <span className="font-mono tabular-nums">{getSeasonLabel(pc.season)} · Wk {pc.week}</span>
                    </div>
                    <div className="text-sm text-zinc-200">&ldquo;{pc.question}&rdquo;</div>
                    {chosen && (
                      <div className="pt-1 text-zinc-400 space-y-1">
                        <div>
                          <span className="text-emerald-400 font-medium">{chosen.tone}:</span> {chosen.mediaReaction}
                        </div>
                        {chosen.rivalReply && (
                          <div className="text-amber-200/85">{chosen.rivalReply}</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
