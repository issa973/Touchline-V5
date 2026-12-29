import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCheck,
  Globe,
  Radar,
  Search,
  Shield,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { LEAGUES } from '../data/leagues';
import type {
  ActiveTab,
  GameState,
  InternationalBreakReport,
  NewsCategory,
  NewsItem,
  Player,
} from '../types/game';
import { formatCurrency, getAvgRating } from '../utils/format';

interface NewsViewProps {
  state: GameState;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenAcademy?: () => void;
  onDismissYouthIntakeNotice?: () => void;
  onNavigate?: (tab: ActiveTab) => void;
  onToggleShortlist?: (playerId: string) => void;
  onAssignScout?: (scoutId: string, playerId: string) => void;
}

type InboxScope = 'club' | 'world';

const CATEGORIES: Array<NewsCategory | 'All'> = [
  'All',
  'Match',
  'Transfer',
  'Breakout',
  'Youth',
  'Injury',
  'Board',
  'Media',
  'Stadium',
];

const CATEGORY_META: Record<
  NewsCategory,
  { author: string; tag: string; defaultTab: ActiveTab; defaultLabel: string }
> = {
  Match: { author: 'Matchday Desk & Tactical Analyst', tag: 'Match Report', defaultTab: 'analysis', defaultLabel: 'Open Analysis Hub' },
  Transfer: { author: 'Transfer Market Correspondent', tag: 'Market Wire', defaultTab: 'transfers', defaultLabel: 'Open Transfers' },
  Breakout: { author: 'Global Scouting Network', tag: 'Rising Star Brief', defaultTab: 'scouting', defaultLabel: 'Open Scouting' },
  Injury: { author: 'Club Medical Department', tag: 'Medical Bulletin', defaultTab: 'tactics', defaultLabel: 'Adjust Squad & XI' },
  Board: { author: 'Executive Boardroom Office', tag: 'Board Memo', defaultTab: 'dashboard', defaultLabel: 'View Club Hub' },
  Media: { author: 'Club Press & Communications', tag: 'Media Digest', defaultTab: 'press', defaultLabel: 'Open Press Room' },
  Youth: { author: 'Academy Head of Development', tag: 'Academy Report', defaultTab: 'academy', defaultLabel: 'Open Youth Academy' },
  Stadium: { author: 'Facilities & Commercial Desk', tag: 'Club Infrastructure', defaultTab: 'stadium', defaultLabel: 'Open Stadium & Club' },
};

const TONE_CLASS: Record<string, string> = {
  emerald: 'text-[var(--tl-accent-text)] border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)]',
  amber: 'text-amber-500 border-amber-500/40 bg-amber-500/10',
  rose: 'text-rose-500 border-rose-500/40 bg-rose-500/10',
  sky: 'text-sky-500 border-sky-500/40 bg-sky-500/10',
};

function plural(n: number, singular: string, pluralWord?: string): string {
  return `${n} ${n === 1 ? singular : (pluralWord ?? `${singular}s`)}`;
}

function isInternationalBreakStory(item: NewsItem): boolean {
  return item.id.startsWith('news-intl-') || item.impact === 'Intl Break';
}

function findMatchingIntlReport(item: NewsItem, state: GameState): InternationalBreakReport | null {
  if (!isInternationalBreakStory(item)) return null;
  const list = state.internationalBreaks ?? [];
  return list.find((r) => r.season === item.season && r.week === item.week) ?? null;
}

/** Classifies whether a news story directly concerns the user's club vs rival world news. */
function isUserClubStory(item: NewsItem, state: GameState): boolean {
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  if (item.clubId) return item.clubId === state.userClubId;
  if (item.playerId) {
    const p = state.players.find((x) => x.id === item.playerId);
    if (p) return p.clubId === state.userClubId;
  }
  if (
    item.id.startsWith('news-ai-tr-') ||
    item.id.startsWith('news-mgr-') ||
    item.id.startsWith('news-ai-ren-')
  ) {
    return false;
  }
  if (
    item.id.startsWith('news-match-') ||
    item.id.startsWith('news-intl-') ||
    item.id.startsWith('news-sign-') ||
    item.id.startsWith('news-sold-') ||
    item.id.startsWith('news-bosman-in-') ||
    item.id.startsWith('news-bosman-out-') ||
    item.id.startsWith('news-ren-') ||
    item.id.startsWith('news-loan-') ||
    item.id.startsWith('news-buyout-') ||
    item.id.startsWith('news-release-') ||
    item.id.startsWith('news-bid-') ||
    item.id.startsWith('news-bids-expired-') ||
    item.id.startsWith('news-addon-') ||
    item.id.startsWith('news-scout-') ||
    item.id.startsWith('news-fallout-') ||
    item.id.startsWith('news-fac-') ||
    item.id.startsWith('news-youth-') ||
    item.id.startsWith('news-win-')
  ) {
    return true;
  }
  if (userClub) {
    if (item.title.includes(userClub.name) || item.body.includes(userClub.name)) return true;
  }
  if (item.category === 'Youth' || item.category === 'Stadium' || item.category === 'Injury' || item.category === 'Media') {
    return true;
  }
  if (item.category === 'Board') return true;
  return false;
}

function buildLegacyTransferStats(
  item: NewsItem,
  player: Player | undefined,
  state: GameState,
): Array<{ label: string; value: string; tone?: 'emerald' | 'amber' | 'rose' | 'sky' }> {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const combined = `${item.title} ${item.body}`;
  const feeMatch = combined.match(/€([\d.]+)M/i);
  const feeLabel = feeMatch ? `€${feeMatch[1]}M` : /free/i.test(combined) ? 'Free' : item.impact ?? 'Undisclosed';
  const reinvestedMatch = item.body.match(/reinvested.*?€([\d.]+)M|€([\d.]+)M.*?(?:reinvested|added)/i);
  const reinvestedVal = reinvestedMatch ? reinvestedMatch[1] ?? reinvestedMatch[2] : null;
  const wageMatch = item.body.match(/€([\d.]+)k\/wk/i);
  const isSale = item.id.startsWith('news-sold-') || /departs for|sale of/i.test(combined);
  const isRenewal = item.id.startsWith('news-ren-') || /contract extension|extended/i.test(combined);
  const isBuy = item.id.startsWith('news-sign-') || item.id.startsWith('news-bosman-in-') || item.id.startsWith('news-buyout-');

  const routeFromJoin = item.title.match(/joins\s+([^€(]+)/i)?.[1]?.trim();
  const routeFromClub = item.body.match(/from\s+([^.,(]+)/i)?.[1]?.trim();
  const routeDepart = item.title.match(/departs for\s+([^€(]+)/i)?.[1]?.trim();

  if (isRenewal) {
    const yrsMatch = item.body.match(/(\d+)-year/i);
    return [
      { label: 'New Wage', value: wageMatch ? `€${wageMatch[1]}k/wk` : player ? `€${player.wage}k/wk` : '—', tone: 'amber' },
      { label: 'Contract Length', value: yrsMatch ? `${yrsMatch[1]} yrs` : player ? `${player.contractYears} yrs` : '—', tone: 'sky' },
      { label: 'Player OVR', value: player ? `${player.overall} (${player.position})` : '—', tone: 'emerald' },
      { label: 'Club', value: item.clubId ? state.clubs.find((c) => c.id === item.clubId)?.shortName ?? userClub.shortName : userClub.shortName, tone: 'sky' },
    ];
  }

  if (isSale) {
    return [
      { label: 'Sale Fee', value: feeLabel, tone: 'emerald' },
      { label: 'Budget Reinvested', value: reinvestedVal ? `+€${reinvestedVal}M` : feeLabel !== 'Undisclosed' ? feeLabel : '—', tone: 'emerald' },
      { label: 'Wage Freed', value: wageMatch ? `-€${wageMatch[1]}k/wk` : player ? `-€${player.wage}k/wk` : '—', tone: 'sky' },
      { label: 'Buyer', value: routeDepart ? routeDepart.slice(0, 18) : 'Rival Club', tone: 'sky' },
    ];
  }

  return [
    { label: 'Transfer Fee', value: feeLabel, tone: feeLabel === 'Free' ? 'emerald' : 'amber' },
    { label: isBuy ? 'Budget Impact' : 'Deal Value', value: feeLabel === 'Free' ? '€0.0M' : isBuy ? `-${feeLabel}` : feeLabel, tone: isBuy && feeLabel !== 'Free' ? 'rose' : 'emerald' },
    { label: isBuy ? 'Wage Added' : 'Wage', value: wageMatch ? `${isBuy ? '+' : ''}€${wageMatch[1]}k/wk` : player ? `€${player.wage}k/wk` : '—', tone: 'amber' },
    {
      label: 'Buyer / Seller',
      value: routeFromJoin
        ? `${routeFromClub ? routeFromClub.slice(0, 10) : 'Free'} → ${routeFromJoin.slice(0, 10)}`
        : routeFromClub
          ? `From ${routeFromClub.slice(0, 14)}`
          : userClub.shortName,
      tone: 'sky',
    },
  ];
}

function enrichNewsItem(item: NewsItem, state: GameState) {
  const meta = CATEGORY_META[item.category];
  const player = item.playerId ? state.players.find((p) => p.id === item.playerId) : undefined;
  const club = item.clubId ? state.clubs.find((c) => c.id === item.clubId) : undefined;
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const userLeagueName = LEAGUES[state.userLeagueId ?? userClub.leagueId ?? 'eng-1']?.name ?? 'League';
  const intlReport = findMatchingIntlReport(item, state);
  const isBreakout = item.category === 'Breakout';
  const isUserPlayer = player ? player.clubId === state.userClubId : item.clubId === state.userClubId;
  const isRivalBreakout = isBreakout && Boolean(player) && player!.clubId !== state.userClubId;

  let stats: Array<{ label: string; value: string; tone?: 'emerald' | 'amber' | 'rose' | 'sky' }> = item.stats?.length
    ? [...item.stats]
    : [];

  if (stats.length === 0) {
    if (intlReport) {
      const goalsTotal = intlReport.calledUpPlayers.reduce((s, x) => s + x.goals, 0);
      const assistsTotal = intlReport.calledUpPlayers.reduce((s, x) => s + (x.assists ?? 0), 0);
      const nationsCount = new Set(intlReport.calledUpPlayers.map((x) => x.nationality)).size;
      const injCount = intlReport.calledUpPlayers.filter((x) => x.injured).length;
      stats = [
        { label: 'Called Up', value: plural(intlReport.calledUpPlayers.length, 'player'), tone: 'sky' },
        { label: 'Nations', value: String(nationsCount), tone: 'sky' },
        { label: 'Goals / Assists', value: `${goalsTotal}G · ${assistsTotal}A`, tone: goalsTotal + assistsTotal > 0 ? 'emerald' : 'amber' },
        { label: 'Knocks', value: injCount > 0 ? `${injCount} reported` : 'None', tone: injCount > 0 ? 'rose' : 'emerald' },
      ];
    } else if (item.category === 'Transfer') {
      stats = buildLegacyTransferStats(item, player, state);
    } else if (player) {
      const avg = getAvgRating(player);
      stats = [
        { label: 'Player OVR', value: `${player.overall} (${player.position})`, tone: 'emerald' },
        { label: 'Market Value', value: formatCurrency(player.marketValue), tone: 'sky' },
        { label: 'Condition', value: `${player.fitness}% FIT · ${player.morale}% MOR`, tone: player.fitness >= 75 ? 'emerald' : 'amber' },
        {
          label: 'Season Form',
          value: avg !== null ? `${avg.toFixed(2)} Avg (${player.stats.goals}G/${player.stats.assists}A)` : plural(player.stats.appearances, 'App'),
          tone: 'sky',
        },
      ];
    } else if (club) {
      stats = [
        { label: 'Club', value: club.shortName, tone: 'sky' },
        { label: 'Strength', value: `${club.strength} OVR`, tone: 'emerald' },
        { label: 'Form', value: `${club.won}W–${club.drawn}D–${club.lost}L`, tone: 'sky' },
        { label: 'Points', value: `${club.points} pts`, tone: 'amber' },
      ];
    } else {
      stats = [
        { label: 'Board Trust', value: `${state.boardConfidence}%`, tone: state.boardConfidence >= 60 ? 'emerald' : 'amber' },
        { label: 'Squad Morale', value: `${state.squadMorale}%`, tone: state.squadMorale >= 65 ? 'emerald' : 'rose' },
        { label: 'Cash Balance', value: formatCurrency(state.cashBalance), tone: state.cashBalance >= 0 ? 'emerald' : 'rose' },
        { label: 'Fan Support', value: `${state.fanSupport}%`, tone: 'sky' },
      ];
    }
  }

  const details: string[] = item.details?.length
    ? item.details
    : (() => {
        const lines: string[] = [];
        if (intlReport) {
          if (intlReport.calledUpPlayers.length === 0) {
            lines.push('No senior squad members were called away during this international window.');
          } else {
            for (const c of intlReport.calledUpPlayers) {
              const parts: string[] = [];
              if (c.goals > 0) parts.push(plural(c.goals, 'goal'));
              if ((c.assists ?? 0) > 0) parts.push(plural(c.assists ?? 0, 'assist'));
              const contrib = parts.length > 0 ? ` · ${parts.join(', ')}` : ' · No goal contributions';
              lines.push(`${c.name} (${c.nationality}) — Rating ${c.rating.toFixed(1)}${contrib}${c.injured ? ' · Minor knock reported' : ''}`);
            }
          }
        } else if (player) {
          const playerClub = player.clubId ? state.clubs.find((c) => c.id === player.clubId) : undefined;
          lines.push(
            `Subject Profile: ${player.name} (${player.age} yrs, ${player.nationality}) currently plays as a ${player.position} (${player.preferredRole}) for ${playerClub?.name ?? 'Free Agency'}. Rated ${player.overall} OVR with an estimated potential ceiling of ${player.potential}.`,
          );
          if (player.injury) {
            lines.push(
              `Medical Prognosis: ${player.injury.type} (${player.injury.severity} severity) — projected recovery time is ${plural(player.injury.weeksRemaining, 'week')}. Upgrading Medical facilities accelerates rehab and reduces re-injury risk.`,
            );
          } else {
            lines.push(
              `Match & Season Output: ${plural(player.stats.appearances, 'appearance')}, ${plural(player.stats.goals, 'goal')}, ${plural(player.stats.assists, 'assist')}, and ${plural(player.stats.cleanSheets, 'clean sheet')} across all competitions this campaign.`,
            );
          }
          if (isUserPlayer) {
            lines.push(
              `Recommended Manager Action: Review ${player.name}'s attributes, preferred foot, career trajectory, and playing-time status inside the Player Report before selecting your next matchday XI.`,
            );
          } else {
            lines.push(
              `Scouting Recommendation: ${player.name} is starring at ${playerClub?.name ?? 'a rival club'}. Add them to your shortlist or assign a scout now to track their attributes, contract status, and asking price.`,
            );
          }
        } else if (club) {
          const gd = club.goalsFor - club.goalsAgainst;
          lines.push(
            `Club Intelligence: ${club.name} (${club.strength} squad rating, ${club.reputation} reputation) currently sit on ${plural(club.points, 'point')} with a ${gd >= 0 ? '+' : ''}${gd} goal difference.`,
          );
          lines.push(
            `Strategic Context: Compare squad depth, form trends, and expected goals in the Analysis hub as ${userClub.name} continues the ${userLeagueName} campaign.`,
          );
        } else {
          lines.push(
            `Club Context: ${userClub.name} are at Week ${state.week} of Season ${state.season} in ${userLeagueName}. Transfer budget stands at ${formatCurrency(state.transferBudget)} with ${formatCurrency(state.cashBalance)} in cash reserves.`,
          );
          lines.push(
            `Next Step: Open the linked department below to take action or monitor ongoing trends across the season.`,
          );
        }
        return lines;
      })();

  return {
    author: item.author ?? (intlReport ? 'Club Performance & Medical Desk' : meta.author),
    headlineTag: item.headlineTag ?? (intlReport ? 'International Duty' : meta.tag),
    priority: item.priority ?? (item.category === 'Match' || item.category === 'Injury' || item.category === 'Board' ? 'high' : 'normal'),
    stats,
    details,
    actionTab: item.actionTab ?? (intlReport ? 'tactics' : isRivalBreakout ? 'scouting' : meta.defaultTab),
    actionLabel: item.actionLabel ?? (intlReport ? 'Check Squad Fitness' : isRivalBreakout ? 'Open Scouting Hub' : meta.defaultLabel),
    player,
    intlReport,
    isRivalBreakout,
  };
}

export function NewsView({
  state,
  onMarkRead,
  onMarkAllRead,
  onOpenPlayer,
  onOpenAcademy,
  onDismissYouthIntakeNotice,
  onNavigate,
  onToggleShortlist,
  onAssignScout,
}: NewsViewProps) {
  const [scope, setScope] = useState<InboxScope>('club');
  const [filter, setFilter] = useState<NewsCategory | 'All'>('All');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileReading, setMobileReading] = useState(false);

  const clubStories = useMemo(
    () => state.news.filter((n) => isUserClubStory(n, state)),
    [state],
  );
  const scopedPool = scope === 'club' ? clubStories : state.news;

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedPool.filter((n) => {
      if (filter !== 'All' && n.category !== filter) return false;
      if (unreadOnly && n.read) return false;
      if (
        q &&
        !n.title.toLowerCase().includes(q) &&
        !n.body.toLowerCase().includes(q) &&
        !n.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [scopedPool, filter, unreadOnly, search]);

  const totalUnreadCount = useMemo(() => state.news.filter((n) => !n.read).length, [state.news]);
  const scopeUnreadCount = useMemo(() => scopedPool.filter((n) => !n.read).length, [scopedPool]);
  const clubUnreadCount = useMemo(() => clubStories.filter((n) => !n.read).length, [clubStories]);

  const activeItem = selectedId ? (items.find((i) => i.id === selectedId) ?? null) : null;
  const enriched = activeItem ? enrichNewsItem(activeItem, state) : null;

  const openStory = (item: NewsItem) => {
    setSelectedId(item.id);
    setMobileReading(true);
    if (!item.read) onMarkRead(item.id);
  };

  // Scouting state helper for rival player CTAs
  const targetPlayer = enriched?.player;
  const isRivalPlayer = Boolean(targetPlayer && targetPlayer.clubId !== state.userClubId);
  const assignedScout = targetPlayer
    ? state.scouts.find((s) => s.assignedPlayerIds.includes(targetPlayer.id))
    : undefined;
  const freeScout = state.scouts.find((s) => s.assignedPlayerIds.length < 3);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs text-[var(--tl-text-muted)]">
            Club Communications · {scopedPool.length} {scope === 'club' ? 'club' : 'world'} stories · {totalUnreadCount} unread
          </div>
          <h1 className="mt-0.5 font-display text-3xl font-bold tracking-wide text-[var(--tl-text)]">
            Inbox &amp; News
          </h1>
        </div>
        {totalUnreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="flex items-center gap-1.5 rounded-md border border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--tl-accent-text)] hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Read ({totalUnreadCount})
          </button>
        )}
      </div>

      {/* Annual Youth Intake Highlight Banner */}
      {state.youthIntakePendingNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] px-4 py-3.5">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-[var(--tl-accent-text)] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-[var(--tl-text)]">New Youth Intake Arrived!</div>
              <p className="text-xs text-[var(--tl-text-secondary)]">
                A fresh crop of academy youngsters has graduated into your Youth Academy for Season {state.season}. Review their potential and assign mentors.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onDismissYouthIntakeNotice && (
              <button
                type="button"
                onClick={onDismissYouthIntakeNotice}
                className="rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-3 py-1.5 text-xs text-[var(--tl-text-secondary)] hover:text-[var(--tl-text)] cursor-pointer"
              >
                Dismiss
              </button>
            )}
            {onOpenAcademy && (
              <button
                type="button"
                onClick={() => {
                  onDismissYouthIntakeNotice?.();
                  onOpenAcademy();
                }}
                className="rounded-md bg-[var(--tl-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--tl-accent-contrast)] hover:opacity-90 cursor-pointer"
              >
                Open Youth Academy →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search, Scope & Category Filter Bar */}
      <div className="space-y-2.5 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-card)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* My Club / All World Scope Toggle */}
          <div className="inline-flex rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setScope('club')}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'club'
                  ? 'bg-[var(--tl-accent)] text-[var(--tl-accent-contrast)]'
                  : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]'
              }`}
            >
              <Shield className="h-3 w-3" />
              <span>My Club</span>
              <span
                className={`rounded px-1 font-mono text-[10px] tabular-nums ${
                  scope === 'club'
                    ? 'bg-[var(--tl-accent-contrast)]/20 text-[var(--tl-accent-contrast)] font-bold'
                    : 'bg-[var(--tl-elevated)] text-[var(--tl-text-secondary)]'
                }`}
              >
                {clubStories.length}
              </span>
              {clubUnreadCount > 0 && scope !== 'club' && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--tl-accent)]" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setScope('world')}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'world'
                  ? 'bg-[var(--tl-accent)] text-[var(--tl-accent-contrast)]'
                  : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]'
              }`}
            >
              <Globe className="h-3 w-3" />
              <span>All World</span>
              <span
                className={`rounded px-1 font-mono text-[10px] tabular-nums ${
                  scope === 'world'
                    ? 'bg-[var(--tl-accent-contrast)]/20 text-[var(--tl-accent-contrast)] font-bold'
                    : 'bg-[var(--tl-elevated)] text-[var(--tl-text-secondary)]'
                }`}
              >
                {state.news.length}
              </span>
            </button>
          </div>

          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tl-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search headlines, match reports, players..."
              className="w-full rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] pl-8 pr-3 py-1.5 text-xs text-[var(--tl-text)] placeholder:text-[var(--tl-text-muted)] focus:border-[var(--tl-accent)] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              unreadOnly
                ? 'border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                : 'border-[var(--tl-border)] bg-[var(--tl-bg)] text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]'
            }`}
          >
            Unread Only ({scopeUnreadCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((c) => {
            const catUnread =
              c === 'All'
                ? scopeUnreadCount
                : scopedPool.filter((n) => n.category === c && !n.read).length;
            const isActive = filter === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setFilter(c)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer border ${
                  isActive
                    ? 'border-[var(--tl-accent)] bg-[var(--tl-accent)] text-[var(--tl-accent-contrast)]'
                    : 'border-[var(--tl-border)] bg-[var(--tl-bg)] text-[var(--tl-text-secondary)] hover:bg-[var(--tl-elevated)] hover:text-[var(--tl-text)]'
                }`}
              >
                <span>{c}</span>
                {catUnread > 0 && (
                  <span
                    className={`rounded px-1 font-mono text-[10px] tabular-nums font-bold ${
                      isActive
                        ? 'bg-[var(--tl-accent-contrast)]/20 text-[var(--tl-accent-contrast)]'
                        : 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                    }`}
                  >
                    {catUnread}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Master-Detail Two-Pane Reader */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Story List */}
        <div
          className={`lg:col-span-5 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-card)] overflow-hidden ${
            mobileReading && activeItem ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="max-h-[70vh] overflow-y-auto divide-y divide-[var(--tl-border)]">
            {items.length === 0 ? (
              <div className="py-14 px-4 text-center space-y-2 text-xs text-[var(--tl-text-muted)]">
                <div>No stories match your current filters.</div>
                {scope === 'club' && state.news.length > clubStories.length && (
                  <button
                    type="button"
                    onClick={() => setScope('world')}
                    className="rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--tl-accent-text)] hover:border-[var(--tl-accent)] cursor-pointer"
                  >
                    Show All World News ({state.news.length})
                  </button>
                )}
              </div>
            ) : (
              items.map((item) => {
                const isActive = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openStory(item)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--tl-accent-soft)] border-l-2 border-[var(--tl-accent)]'
                        : !item.read
                          ? 'bg-[var(--tl-elevated)]/60 hover:bg-[var(--tl-elevated)]'
                          : 'hover:bg-[var(--tl-elevated)]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <div className="flex items-center gap-1.5 text-[var(--tl-text-muted)]">
                        <span className="font-semibold text-[var(--tl-text-secondary)]">
                          {isInternationalBreakStory(item) ? 'Intl Break' : item.category}
                        </span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">S{item.season} W{item.week}</span>
                        {!item.read && (
                          <span className="rounded bg-[var(--tl-accent-soft)] border border-[var(--tl-accent-border)] px-1 py-0.5 font-semibold text-[var(--tl-accent-text)]">
                            New
                          </span>
                        )}
                      </div>
                      {item.impact && (
                        <span className="font-mono font-semibold text-[var(--tl-accent-text)] tabular-nums">
                          {item.impact}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[var(--tl-text)] leading-snug line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-[11px] text-[var(--tl-text-muted)] line-clamp-2 leading-relaxed">
                      {item.body}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Full Detailed Report Reader */}
        <div
          className={`lg:col-span-7 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-card)] p-5 space-y-5 ${
            !mobileReading && items.length > 0 ? 'hidden lg:block' : 'block'
          }`}
        >
          {activeItem && enriched ? (
            <>
              <div className="flex items-center justify-between gap-2 lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileReading(false)}
                  className="flex items-center gap-1.5 rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1 text-xs text-[var(--tl-text-secondary)] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Inbox
                </button>
              </div>

              {/* Broadsheet Newspaper Match Report (preserved!) */}
              {activeItem.category === 'Match' && activeItem.boxScore ? (
                <article className="space-y-4">
                  {/* Masthead */}
                  <div className="border-y-2 border-[var(--tl-border-strong)] py-2 text-center">
                    <div className="font-serif text-lg sm:text-xl font-bold tracking-[0.18em] uppercase text-[var(--tl-text)]">
                      The Touchline Gazette
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[10px] uppercase tracking-widest text-[var(--tl-text-muted)]">
                      <span>{activeItem.boxScore.competition}</span>
                      <span aria-hidden="true">·</span>
                      <span>Season {activeItem.season}, Matchweek {activeItem.week}</span>
                      <span aria-hidden="true">·</span>
                      <span>Sports Edition</span>
                    </div>
                  </div>

                  {/* Headline, Standfirst & Byline */}
                  <header className="space-y-2 border-b border-[var(--tl-border)] pb-3.5">
                    <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-tight text-[var(--tl-text)]">
                      {activeItem.title}
                    </h2>
                    {activeItem.standfirst && (
                      <p className="font-serif italic text-sm text-[var(--tl-text-secondary)] leading-snug">
                        {activeItem.standfirst}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--tl-text-muted)]">
                      <span>
                        By <strong className="text-[var(--tl-text-secondary)] font-semibold">{enriched.author}</strong>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--tl-text-muted)]">
                        {activeItem.dateline ?? `${activeItem.boxScore.venue} · Att. ${activeItem.boxScore.attendance.toLocaleString('en-US')}`}
                      </span>
                    </div>
                  </header>

                  {/* Story Columns + Sidebar Box Score */}
                  <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                    <div className="xl:col-span-7 space-y-3 font-serif text-[13.5px] leading-relaxed text-[var(--tl-text-secondary)]">
                      <p className="first-letter:float-left first-letter:mr-2 first-letter:mt-0.5 first-letter:font-serif first-letter:text-4xl first-letter:font-bold first-letter:leading-none first-letter:text-[var(--tl-accent-text)]">
                        {activeItem.body}
                      </p>
                      {enriched.details.map((para, idx) => (
                        <div key={idx} className="space-y-3">
                          <p>{para}</p>
                          {idx === 1 && activeItem.pullQuote && (
                            <blockquote className="my-3 border-y border-[var(--tl-accent-border)] py-2.5 px-3 bg-[var(--tl-accent-soft)]">
                              <p className="italic text-[14px] text-[var(--tl-text)] leading-snug">
                                &ldquo;{activeItem.pullQuote.text}&rdquo;
                              </p>
                              <footer className="mt-1 font-sans text-[10px] font-semibold uppercase tracking-wider text-[var(--tl-accent-text)]">
                                — {activeItem.pullQuote.attribution}
                              </footer>
                            </blockquote>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Newspaper Sidebar Box Score */}
                    <aside className="xl:col-span-5 rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] p-3.5 space-y-3 self-start">
                      <div className="border-b border-[var(--tl-border)] pb-2 text-center">
                        <div className="text-[10px] font-semibold uppercase tracking-widest text-[var(--tl-text-muted)]">
                          Full-Time Box Score
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex-1 text-right text-xs font-semibold text-[var(--tl-text)] leading-tight">
                            {activeItem.boxScore.homeName}
                          </div>
                          <div className="rounded border border-[var(--tl-border-strong)] bg-[var(--tl-elevated)] px-2.5 py-1 font-mono text-base font-bold text-[var(--tl-accent-text)] tabular-nums shrink-0">
                            {activeItem.boxScore.homeGoals} – {activeItem.boxScore.awayGoals}
                          </div>
                          <div className="flex-1 text-left text-xs font-semibold text-[var(--tl-text)] leading-tight">
                            {activeItem.boxScore.awayName}
                          </div>
                        </div>
                        <div className="mt-1.5 text-[10px] text-[var(--tl-text-muted)]">
                          {activeItem.boxScore.venue} · Att. {activeItem.boxScore.attendance.toLocaleString('en-US')}
                        </div>
                      </div>

                      {/* Scorers */}
                      <div className="space-y-1">
                        <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">Goals</div>
                        {activeItem.boxScore.goals.length === 0 ? (
                          <div className="text-[11px] text-[var(--tl-text-muted)] italic">No goals scored</div>
                        ) : (
                          <div className="space-y-1">
                            {activeItem.boxScore.goals.map((g, idx) => (
                              <div key={idx} className="flex items-start gap-2 text-[11px] text-[var(--tl-text-secondary)]">
                                <span className="font-mono text-[10px] text-[var(--tl-accent-text)] shrink-0">{g.minute}&apos;</span>
                                <span className="leading-snug">
                                  {g.text}{' '}
                                  <span className="text-[var(--tl-text-muted)]">
                                    ({g.team === 'home' ? activeItem.boxScore!.homeName : activeItem.boxScore!.awayName})
                                  </span>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Match Statistics */}
                      <div className="border-t border-[var(--tl-border)] pt-2.5 space-y-1.5">
                        <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">Match Figures</div>
                        {activeItem.boxScore.statsRows.map((row, idx) => (
                          <div key={idx} className="grid grid-cols-3 items-center text-[11px] font-mono tabular-nums">
                            <span className="text-left text-[var(--tl-text)] font-semibold">{row.home}</span>
                            <span className="text-center font-sans text-[10px] text-[var(--tl-text-muted)]">{row.label}</span>
                            <span className="text-right text-[var(--tl-text)] font-semibold">{row.away}</span>
                          </div>
                        ))}
                      </div>

                      {/* Discipline & MOTM */}
                      {activeItem.boxScore.cards.length > 0 && (
                        <div className="border-t border-[var(--tl-border)] pt-2 space-y-1">
                          <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">Bookings</div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeItem.boxScore.cards.map((c, idx) => (
                              <span
                                key={idx}
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-mono ${
                                  c.type === 'red'
                                    ? 'border-rose-500/45 bg-rose-500/15 text-rose-500'
                                    : 'border-amber-500/40 bg-amber-500/12 text-amber-500'
                                }`}
                              >
                                {c.minute}&apos; {c.text}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeItem.boxScore.motm && (
                        <div className="border-t border-[var(--tl-border)] pt-2 flex items-center justify-between text-[11px]">
                          <span className="text-[var(--tl-text-muted)] text-[10px] uppercase tracking-wider">Star Performer</span>
                          <span className="font-semibold text-[var(--tl-accent-text)]">{activeItem.boxScore.motm}</span>
                        </div>
                      )}
                    </aside>
                  </div>
                </article>
              ) : (
                <>
                  {/* Editorial Header */}
                  <div className="border-b border-[var(--tl-border)] pb-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] px-2 py-0.5 font-semibold text-[var(--tl-accent-text)]">
                          {enriched.headlineTag}
                        </span>
                        {enriched.priority === 'high' && (
                          <span className="rounded border border-amber-500/40 bg-amber-500/12 px-2 py-0.5 font-semibold text-amber-500">
                            Priority
                          </span>
                        )}
                        <span className="font-mono text-[var(--tl-text-muted)] tabular-nums">
                          Season {activeItem.season} · Week {activeItem.week}
                        </span>
                      </div>
                      {activeItem.impact && (
                        <span className="font-mono text-xs font-bold text-[var(--tl-accent-text)] tabular-nums">
                          {activeItem.impact}
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-2xl font-bold tracking-wide text-[var(--tl-text)] leading-tight">
                      {activeItem.title}
                    </h2>
                    <div className="text-[11px] text-[var(--tl-text-muted)]">
                      From: <span className="text-[var(--tl-text-secondary)] font-medium">{enriched.author}</span>
                    </div>
                  </div>

                  {/* Key Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {enriched.stats.map((st, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border px-3 py-2.5 ${TONE_CLASS[st.tone ?? 'sky']}`}
                      >
                        <div className="text-[10px] uppercase tracking-wider opacity-85">{st.label}</div>
                        <div className="mt-1 font-mono text-sm font-bold tabular-nums break-words">
                          {st.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Lead Summary */}
                  <p className="text-sm font-medium text-[var(--tl-text)] leading-relaxed border-l-2 border-[var(--tl-accent)] pl-3.5">
                    {activeItem.body}
                  </p>

                  {/* Story-specific International Break Call-Up Table */}
                  {enriched.intlReport && enriched.intlReport.calledUpPlayers.length > 0 ? (
                    <div className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg)] overflow-hidden">
                      <div className="border-b border-[var(--tl-border)] px-3.5 py-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">
                        <span>Called-Up Squad Report</span>
                        <span>{plural(enriched.intlReport.calledUpPlayers.length, 'player')}</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-[var(--tl-elevated)]/60 text-[10px] uppercase tracking-wider text-[var(--tl-text-muted)]">
                            <tr>
                              <th className="py-2 pl-3.5 pr-2 text-left font-semibold">Player</th>
                              <th className="py-2 px-2 text-left font-semibold">Nation</th>
                              <th className="py-2 px-2 text-center font-semibold">Rating</th>
                              <th className="py-2 pl-2 pr-3.5 text-right font-semibold">Output</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--tl-border)]">
                            {enriched.intlReport.calledUpPlayers.map((c) => {
                              const parts: string[] = [];
                              if (c.goals > 0) parts.push(plural(c.goals, 'goal'));
                              if ((c.assists ?? 0) > 0) parts.push(plural(c.assists ?? 0, 'assist'));
                              return (
                                <tr key={c.playerId} className="hover:bg-[var(--tl-elevated)]/40">
                                  <td className="py-2 pl-3.5 pr-2 font-semibold text-[var(--tl-text)]">
                                    <button
                                      type="button"
                                      onClick={() => onOpenPlayer(c.playerId)}
                                      className="hover:text-[var(--tl-accent-text)] hover:underline text-left cursor-pointer"
                                    >
                                      {c.name}
                                    </button>
                                    {c.injured && (
                                      <span className="ml-1.5 rounded border border-rose-500/40 bg-rose-500/15 px-1 py-0.5 text-[9px] font-semibold text-rose-500">
                                        Knock
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 px-2 text-[var(--tl-text-secondary)]">{c.nationality}</td>
                                  <td className="py-2 px-2 text-center font-mono tabular-nums font-bold text-[var(--tl-accent-text)]">
                                    {c.rating.toFixed(1)}
                                  </td>
                                  <td className="py-2 pl-2 pr-3.5 text-right font-mono tabular-nums text-[var(--tl-text-secondary)]">
                                    {parts.length > 0 ? parts.join(', ') : '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg)] p-4 space-y-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">
                        Detailed Report &amp; Tactical Briefing
                      </div>
                      {enriched.details.map((para, idx) => (
                        <p key={idx} className="text-xs leading-relaxed text-[var(--tl-text-secondary)]">
                          {para}
                        </p>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* Direct Contextual Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--tl-border)] pt-4">
                {activeItem.playerId && (
                  <button
                    type="button"
                    onClick={() => onOpenPlayer(activeItem.playerId!)}
                    className="flex items-center gap-1.5 rounded-md bg-[var(--tl-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--tl-accent-contrast)] hover:opacity-90 cursor-pointer"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Open Player Profile
                  </button>
                )}

                {/* Rival Player Scouting CTAs */}
                {isRivalPlayer && targetPlayer && onToggleShortlist && (
                  <button
                    type="button"
                    onClick={() => onToggleShortlist(targetPlayer.id)}
                    className={`flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      targetPlayer.shortlisted
                        ? 'border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                        : 'border-[var(--tl-border-strong)] bg-[var(--tl-bg)] text-[var(--tl-text-secondary)] hover:border-[var(--tl-accent)] hover:text-[var(--tl-accent-text)]'
                    }`}
                  >
                    {targetPlayer.shortlisted ? (
                      <BookmarkCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    {targetPlayer.shortlisted ? 'Shortlisted' : 'Add to Shortlist'}
                  </button>
                )}

                {isRivalPlayer && targetPlayer && onAssignScout && (
                  <button
                    type="button"
                    disabled={Boolean(assignedScout) || !freeScout}
                    onClick={() => {
                      if (!assignedScout && freeScout) {
                        onAssignScout(freeScout.id, targetPlayer.id);
                      }
                    }}
                    className={`flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      assignedScout
                        ? 'border-sky-500/40 bg-sky-500/10 text-sky-500 cursor-default'
                        : freeScout
                          ? 'border-[var(--tl-border-strong)] bg-[var(--tl-bg)] text-[var(--tl-text-secondary)] hover:border-sky-500/50 hover:text-sky-500 cursor-pointer'
                          : 'border-[var(--tl-border)] bg-[var(--tl-bg)] text-[var(--tl-text-muted)] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <Radar className="h-3.5 w-3.5" />
                    {assignedScout
                      ? `Scouted by ${assignedScout.name}`
                      : freeScout
                        ? `Assign Scout (${freeScout.name})`
                        : 'All Scouts Busy'}
                  </button>
                )}

                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(enriched.actionTab)}
                    className="flex items-center gap-1.5 rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--tl-text-secondary)] hover:border-[var(--tl-accent)] hover:text-[var(--tl-accent-text)] cursor-pointer"
                  >
                    <span>{enriched.actionLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="py-20 text-center text-xs text-[var(--tl-text-muted)]">
              Select a story from the inbox to read the full report.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
