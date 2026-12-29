import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Crown,
  Eye,
  FileSignature,
  Handshake,
  Megaphone,
  MessageSquare,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import {
  PLAYER_PERSONALITIES,
  PLAYER_TRAITS,
  getDetailedAttributeGroups,
  getExpectedWageForPersonality,
  getRoleKeyAttributes,
} from '../../data/traits';
import { estimateWage } from '../../data/seed';
import { assessPlayerMarketStance } from '../../engine/transfers';
import type { Club, Player, Scout, SquadStance, TransferNegotiation } from '../../types/game';
import {
  formatCurrency,
  formatDeltaPercent,
  formatWage,
  getAvgRating,
  getPlayerBio,
  getRatingToneClass,
  getScoutedOverallRange,
  getScoutedPotentialRange,
} from '../../utils/format';
import {
  getIntelTier,
  getPlayerScoutingRegion,
  getRecommendedScoutForPlayer,
} from '../../utils/scouting';
import { ClubCrest } from './ClubCrest';
import { PlayerAvatar } from './PlayerAvatar';
import { Sparkline } from './Sparkline';

type ProfileTab = 'attributes' | 'stats' | 'contract';

interface PlayerDrawerProps {
  player: Player | null;
  onClose: () => void;
  clubs: Club[];
  allPlayers: Player[];
  userClubId: string;
  transferBudget: number;
  cashBalance?: number;
  transferWindowOpen: boolean;
  scouts: Scout[];
  activeNegotiation?: TransferNegotiation | null;
  onToggleShortlist: (playerId: string) => void;
  onAssignScout: (scoutId: string, playerId: string) => void;
  onToggleTransferList: (playerId: string) => void;
  onSetAskingPrice?: (playerId: string, price: number | null) => void;
  onOfferToClubs?: (playerId: string) => void;
  onRenewContract: (playerId: string, wage: number, years: number) => void;
  onOpenNegotiation: (playerId: string) => void;
  onEditPlayer?: (playerId: string) => void;
  onTalkToPlayer?: (playerId: string, kind: 'promise-minutes' | 'explain-role' | 'reassure') => void;
  onProposeLoanOut?: (playerId: string, targetClubId: string) => void;
  onProposeLoanIn?: (
    playerId: string,
    wagePct?: number,
    loanFee?: number,
    buyOption?: number,
  ) =>
    | {
        ok: boolean;
        message: string;
        counterWagePct?: number;
        counterLoanFee?: number;
        suggestedBuyOption?: number;
      }
    | void;
  onExerciseBuyOption?: (playerId: string) => void;
  onRecallLoan?: (playerId: string) => void;
  onTerminateLoanIn?: (playerId: string) => void;
  onReleasePlayer?: (playerId: string) => void;
  currentSeason?: number;
  currentWeek?: number;
}

const STANCE_STYLES: Record<SquadStance, string> = {
  Untouchable: 'border-rose-500/40 bg-rose-500/12 text-rose-300',
  'Key Player': 'border-amber-500/40 bg-amber-500/12 text-amber-300',
  'First Team': 'border-sky-500/40 bg-sky-500/12 text-sky-300',
  Rotation: 'border-zinc-600/70 bg-zinc-800/80 text-zinc-200',
  Surplus: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
  'Free Agent': 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
};

function getAttrValueClass(val: number): string {
  if (val >= 86) return 'text-emerald-400';
  if (val >= 76) return 'text-sky-300';
  if (val >= 64) return 'text-amber-300';
  return 'text-zinc-400';
}

function getAttrBarClass(val: number): string {
  if (val >= 86) return 'bg-emerald-400';
  if (val >= 76) return 'bg-sky-400';
  if (val >= 64) return 'bg-amber-400';
  return 'bg-zinc-500';
}

function hasValidLegendStatus(status?: string): boolean {
  if (!status) return false;
  const trimmed = status.trim().toLowerCase();
  return trimmed.length > 0 && trimmed !== 'none' && trimmed !== 'n/a';
}

export function PlayerDrawer({
  player,
  onClose,
  clubs,
  allPlayers,
  userClubId,
  transferBudget,
  cashBalance,
  transferWindowOpen,
  scouts,
  activeNegotiation,
  onToggleShortlist,
  onAssignScout,
  onToggleTransferList,
  onSetAskingPrice,
  onOfferToClubs,
  onRenewContract,
  onOpenNegotiation,
  onEditPlayer,
  onTalkToPlayer,
  onProposeLoanOut,
  onProposeLoanIn,
  onExerciseBuyOption,
  onRecallLoan,
  onTerminateLoanIn,
  onReleasePlayer,
  currentSeason,
  currentWeek,
}: PlayerDrawerProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('attributes');
  const [showRenew, setShowRenew] = useState(false);
  const [renewWage, setRenewWage] = useState<number>(0);
  const [renewYears, setRenewYears] = useState<number>(4);
  const [attrMode, setAttrMode] = useState<'radar' | 'detailed'>('detailed');
  const [loanClubId, setLoanClubId] = useState<string>('');
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [showLoanNeg, setShowLoanNeg] = useState(false);
  const [loanWagePct, setLoanWagePct] = useState<number>(80);
  const [loanFee, setLoanFee] = useState<number>(0);
  const [loanBuyOpt, setLoanBuyOpt] = useState<string>('');
  const [loanFeedback, setLoanFeedback] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab('attributes');
    setShowRenew(false);
    setConfirmRelease(false);
    setShowLoanNeg(false);
    setLoanFeedback(null);
    setLoanClubId('');
  }, [player?.id]);

  if (!player) return null;

  const isUserPlayer = player.clubId === userClubId;
  const isFreeAgent = player.clubId === null;
  const club = clubs.find((c) => c.id === player.clubId);
  const avgRating = getAvgRating(player);
  const delta = formatDeltaPercent(player.marketValue, player.prevMarketValue);
  const assignedScout = scouts.find((s) => s.assignedPlayerIds.includes(player.id));
  const scoutingRegion = getPlayerScoutingRegion(player, clubs);
  const regionalScout = getRecommendedScoutForPlayer(scouts, scoutingRegion);
  const fullIntel = isUserPlayer || player.scoutProgress >= 90;
  const intelTier = getIntelTier(player.scoutProgress);
  const bio = getPlayerBio(player);
  const roleKeySet = new Set(getRoleKeyAttributes(player.preferredRole));
  const pDef = player.personality ? PLAYER_PERSONALITIES[player.personality] : undefined;

  const sellerSquad = club ? allPlayers.filter((p) => p.clubId === club.id) : [];
  const userClub = clubs.find((c) => c.id === userClubId);
  const stanceInfo = !isUserPlayer
    ? assessPlayerMarketStance(player, club, sellerSquad, userClub)
    : null;

  const attrs = [
    { label: 'Pace', value: player.attributes.pace },
    { label: 'Shooting', value: player.attributes.shooting },
    { label: 'Passing', value: player.attributes.passing },
    { label: 'Dribbling', value: player.attributes.dribbling },
    { label: 'Defending', value: player.attributes.defending },
    { label: 'Physical', value: player.attributes.physical },
    { label: 'Vision', value: player.attributes.vision },
    { label: 'Composure', value: player.attributes.composure },
  ];

  // Radar SVG points
  const cx = 100;
  const cy = 100;
  const radius = 70;
  const radarPoly = attrs
    .map((a, i) => {
      const angle = (Math.PI * 2 * i) / attrs.length - Math.PI / 2;
      const r = ((fullIntel ? a.value : Math.min(82, Math.max(55, a.value))) / 100) * radius;
      return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
    })
    .join(' ');

  const minutes = player.stats.minutesPlayed ?? 0;
  const nineties = minutes > 0 ? minutes / 90 : player.stats.appearances > 0 ? player.stats.appearances : 0;
  const goalsPer90 = nineties > 0 ? (player.stats.goals / nineties).toFixed(2) : '0.00';
  const assistsPer90 = nineties > 0 ? (player.stats.assists / nineties).toFixed(2) : '0.00';
  const gaPer90 = nineties > 0 ? ((player.stats.goals + player.stats.assists) / nineties).toFixed(2) : '0.00';

  const validLegend = hasValidLegendStatus(player.clubLegendStatus);
  const showClubRecordBadge = validLegend || (player.clubCaps ?? 0) > 0;
  const needsAttention = Boolean(
    isUserPlayer && (player.transferUnrest || (player.playingTimeHappiness && player.playingTimeHappiness !== 'Happy')),
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-3xl flex-col border-l border-zinc-800 bg-[#0d131a] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* COMPACT PINNED HEADER */}
        <div className="shrink-0 border-b border-zinc-800 bg-[#0d131a]/98 backdrop-blur">
          <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="shrink-0">
                <PlayerAvatar player={player} club={club} size="lg" showBadge />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                    <ClubCrest club={club} size="sm" />
                    {club ? club.name : 'Free Agent'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{player.nationality}</span>
                  <span aria-hidden="true">·</span>
                  <span>{player.age} yrs</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-zinc-300">{bio.heightCm}cm</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-zinc-300">#{bio.shirtNumber}</span>
                  {player.isLegend && player.legendClub && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300">
                        {player.legendClub}
                        {player.legendEra ? ` (${player.legendEra})` : ''}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100 leading-tight">
                    {player.name}
                  </h2>
                  {player.isLegend && (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 shrink-0">
                      <Crown className="h-3 w-3" />
                      Classic Legend
                    </span>
                  )}
                  {stanceInfo && (
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shrink-0 ${STANCE_STYLES[stanceInfo.stance]}`}
                    >
                      {stanceInfo.stance}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
                  <span className="font-mono font-semibold text-zinc-100">
                    {player.position}
                    {player.secondaryPositions.length > 0 && (
                      <span className="font-normal text-zinc-500">/{player.secondaryPositions.slice(0, 2).join('/')}</span>
                    )}
                  </span>
                  <span className="rounded border border-zinc-700/80 bg-[#141c26] px-2 py-0.5 text-[11px] font-medium text-emerald-300 whitespace-nowrap">
                    {player.preferredRole}
                  </span>
                  <span className="text-zinc-400 whitespace-nowrap">
                    Foot: <strong className="text-zinc-200">{bio.preferredFoot}</strong>{' '}
                    <span className="font-mono text-amber-300 tracking-tighter" title={`Weak Foot: ${bio.weakFoot}/5`}>
                      {'★'.repeat(bio.weakFoot)}
                      <span className="text-zinc-700">{'★'.repeat(5 - bio.weakFoot)}</span>
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onEditPlayer && (
                <button
                  onClick={() => onEditPlayer(player.id)}
                  className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
                  title="Edit player in Live Editor"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
              {!isUserPlayer && (
                <button
                  onClick={() => onToggleShortlist(player.id)}
                  className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    player.shortlisted
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${player.shortlisted ? 'fill-amber-400 text-amber-400' : ''}`} />
                  {player.shortlisted ? 'Saved' : 'Shortlist'}
                </button>
              )}
              <button
                onClick={onClose}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors"
                aria-label="Close player profile"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Pinned Compact KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-5 pb-3">
            <div className="rounded-lg border border-zinc-800/80 bg-[#121923] px-3 py-2 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">OVR / POT</div>
                <div className="font-mono text-base font-bold tabular-nums text-emerald-400">
                  {getScoutedOverallRange(player, isUserPlayer)}
                  <span className="ml-1 text-xs font-normal text-zinc-400">/ {getScoutedPotentialRange(player, isUserPlayer)}</span>
                </div>
              </div>
              <div className="text-[10px] text-zinc-500 text-right leading-tight">
                {player.isBreakout ? 'Breakout' : fullIntel ? 'Verified' : `${player.scoutProgress}%`}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800/80 bg-[#121923] px-3 py-2 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Market Value</div>
                <div className="font-mono text-base font-bold tabular-nums text-zinc-100">
                  {formatCurrency(player.marketValue)}
                </div>
              </div>
              <div
                className={`flex items-center gap-0.5 font-mono text-[10px] tabular-nums ${
                  delta.dir === 'up' ? 'text-emerald-400' : delta.dir === 'down' ? 'text-rose-400' : 'text-zinc-500'
                }`}
              >
                {delta.dir === 'up' && <ArrowUpRight className="h-3 w-3" />}
                {delta.dir === 'down' && <ArrowDownRight className="h-3 w-3" />}
                <span>{delta.text}</span>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800/80 bg-[#121923] px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">Contract</div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-base font-bold tabular-nums text-zinc-100">
                  {isFreeAgent ? 'Free' : `${player.contractYears}y`}
                </span>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">{formatWage(player.wage)}</span>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800/80 bg-[#121923] px-3 py-2 flex items-center justify-between text-[11px]">
              <div className="text-center">
                <div className="text-[9px] uppercase tracking-wider text-zinc-500">FIT</div>
                <div className={`font-mono font-bold tabular-nums ${player.fitness >= 80 ? 'text-emerald-400' : player.fitness >= 65 ? 'text-amber-300' : 'text-rose-400'}`}>
                  {player.fitness}%
                </div>
              </div>
              <div className="text-center">
                <div className="text-[9px] uppercase tracking-wider text-zinc-500">SHARP</div>
                <div className="font-mono font-bold tabular-nums text-sky-300">{player.sharpness}%</div>
              </div>
              <div className="text-center">
                <div className="text-[9px] uppercase tracking-wider text-zinc-500">MOR</div>
                <div className={`font-mono font-bold tabular-nums ${player.morale >= 70 ? 'text-zinc-100' : player.morale >= 50 ? 'text-amber-300' : 'text-rose-400'}`}>
                  {player.morale}%
                </div>
              </div>
            </div>
          </div>

          {/* 3-Tab Navigation Bar */}
          <div className="flex items-center gap-1 px-5 border-t border-zinc-800/80 bg-[#0a0f15]/70">
            {[
              { id: 'attributes' as const, label: 'Attributes & Traits', icon: SlidersHorizontal },
              { id: 'stats' as const, label: 'Stats & History', icon: BarChart3 },
              {
                id: 'contract' as const,
                label: isUserPlayer ? 'Contract & Talk' : 'Scout & Transfer',
                icon: FileSignature,
                badge: needsAttention ? '!' : undefined,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active ? 'text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" style={active ? { color: 'var(--tl-accent)' } : undefined} />
                  {tab.label}
                  {tab.badge && (
                    <span className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500/25 text-[10px] font-bold text-amber-300">
                      {tab.badge}
                    </span>
                  )}
                  {active && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--tl-accent)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Critical Status Banners (compact, visible on any tab) */}
          {(player.injury || (player.suspendedMatches ?? 0) > 0 || (player.yellowAccumulator ?? 0) >= 4 || player.isBreakout) && (
            <div className="flex flex-wrap gap-2">
              {player.injury && (
                <div className="flex-1 min-w-[220px] rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  <strong className="font-semibold">Injured:</strong> {player.injury.type} ({player.injury.severity} · {player.injury.weeksRemaining}w out)
                </div>
              )}
              {(player.suspendedMatches ?? 0) > 0 && (
                <div className="flex-1 min-w-[200px] rounded-lg border border-amber-500/40 bg-amber-500/12 px-3 py-2 text-xs text-amber-200">
                  <strong className="font-semibold">Suspended:</strong> {player.suspendedMatches} match{(player.suspendedMatches ?? 0) > 1 ? 'es' : ''} remaining
                </div>
              )}
              {!(player.suspendedMatches && player.suspendedMatches > 0) && (player.yellowAccumulator ?? 0) >= 4 && (
                <div className="flex-1 min-w-[200px] rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  <strong className="font-semibold">Ban Risk:</strong> {player.yellowAccumulator}/5 yellows
                </div>
              )}
              {player.isBreakout && (
                <div className="flex-1 min-w-[220px] rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-100">
                  <strong className="font-semibold">Breakout Season:</strong> Surging form & demand ({player.demandScore}/100)
                </div>
              )}
            </div>
          )}

          {/* TAB 1: ATTRIBUTES & TRAITS */}
          {activeTab === 'attributes' && (
            <div className="space-y-4">
              {/* Role Highlight Legend + Personality + Mode Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-zinc-800/80 bg-[#111720] px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-zinc-300">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--tl-accent)' }}
                    />
                    Key attributes for <strong className="text-zinc-100">{player.preferredRole}</strong>
                  </span>
                  {player.personality && pDef && (
                    <span
                      title={pDef.description}
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${pDef.badge}`}
                    >
                      {player.personality}
                      <span className="ml-1 font-mono opacity-80">
                        XP {Math.round((pDef.trainingMult - 1) * 100) >= 0 ? `+${Math.round((pDef.trainingMult - 1) * 100)}%` : `${Math.round((pDef.trainingMult - 1) * 100)}%`}
                      </span>
                    </span>
                  )}
                </div>

                <div className="flex items-center rounded border border-zinc-800 bg-[#0b0f14] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setAttrMode('detailed')}
                    className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                      attrMode === 'detailed' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    style={attrMode === 'detailed' ? { backgroundColor: 'var(--tl-accent)' } : undefined}
                  >
                    Detailed (31+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttrMode('radar')}
                    className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                      attrMode === 'radar' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    style={attrMode === 'radar' ? { backgroundColor: 'var(--tl-accent)' } : undefined}
                  >
                    Radar
                  </button>
                </div>
              </div>

              {attrMode === 'radar' ? (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 rounded-xl border border-zinc-800 bg-[#111720] p-4">
                  <div className="flex flex-col items-center justify-center">
                    <svg viewBox="0 0 200 200" className="h-52 w-52">
                      {[0.33, 0.66, 1].map((scale) => {
                        const ring = attrs
                          .map((_, i) => {
                            const angle = (Math.PI * 2 * i) / attrs.length - Math.PI / 2;
                            return `${(cx + Math.cos(angle) * radius * scale).toFixed(1)},${(cy + Math.sin(angle) * radius * scale).toFixed(1)}`;
                          })
                          .join(' ');
                        return <polygon key={scale} points={ring} fill="none" stroke="#273244" strokeWidth="1" />;
                      })}
                      {attrs.map((a, i) => {
                        const angle = (Math.PI * 2 * i) / attrs.length - Math.PI / 2;
                        const lx = cx + Math.cos(angle) * (radius + 17);
                        const ly = cy + Math.sin(angle) * (radius + 14);
                        return (
                          <g key={a.label}>
                            <line
                              x1={cx}
                              y1={cy}
                              x2={cx + Math.cos(angle) * radius}
                              y2={cy + Math.sin(angle) * radius}
                              stroke="#1f2937"
                              strokeWidth="1"
                            />
                            <text
                              x={lx}
                              y={ly + 3}
                              textAnchor="middle"
                              fill="#94a3b8"
                              fontSize="9.5"
                              fontFamily="Plus Jakarta Sans, sans-serif"
                            >
                              {a.label.slice(0, 3)}
                            </text>
                          </g>
                        );
                      })}
                      <polygon
                        points={radarPoly}
                        fill="var(--tl-accent)"
                        fillOpacity="0.22"
                        stroke="var(--tl-accent)"
                        strokeWidth="1.8"
                      />
                    </svg>
                    {!fullIntel && (
                      <div className="mt-1 text-[11px] text-amber-300/90">Partial report — scout to unlock exact stats</div>
                    )}
                  </div>
                  <div className="flex flex-col justify-center space-y-2.5">
                    {attrs.map((a) => (
                      <div key={a.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-300 font-medium">{a.label}</span>
                          <span className={`font-mono font-semibold tabular-nums ${fullIntel ? getAttrValueClass(a.value) : 'text-zinc-500'}`}>
                            {fullIntel ? a.value : '??'}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${fullIntel ? getAttrBarClass(a.value) : 'bg-zinc-600'}`}
                            style={{ width: `${fullIntel ? a.value : 52}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (() => {
                const groups = getDetailedAttributeGroups(player);
                const renderGroup = (title: string, items: Array<{ label: string; value: number }>, gridCols = false) => (
                  <div key={title} className="rounded-xl border border-zinc-800 bg-[#111720] p-3 space-y-1.5">
                    <div className="flex items-center justify-between border-b border-zinc-800/80 pb-1.5 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">{title}</span>
                      <span className="font-mono text-[10px] text-zinc-500">{items.length}</span>
                    </div>
                    <div className={gridCols ? 'grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5' : 'space-y-1.5'}>
                      {items.map((item) => {
                        const isKey = roleKeySet.has(item.label);
                        return (
                          <div
                            key={item.label}
                            className={`rounded px-1.5 py-0.5 transition-colors ${
                              isKey ? 'bg-emerald-500/[0.08] ring-1 ring-emerald-500/25' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] gap-1">
                              <span
                                className={`flex items-center gap-1 min-w-0 truncate ${
                                  isKey ? 'font-semibold text-zinc-100' : 'text-zinc-300'
                                }`}
                              >
                                {isKey && (
                                  <span
                                    className="h-1.5 w-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: 'var(--tl-accent)' }}
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="truncate">{item.label}</span>
                              </span>
                              <span
                                className={`font-mono font-semibold tabular-nums shrink-0 ${
                                  !fullIntel ? 'text-zinc-500' : getAttrValueClass(item.value)
                                }`}
                              >
                                {fullIntel ? item.value : '??'}
                              </span>
                            </div>
                            <div className="mt-0.5 h-1 w-full rounded-full bg-zinc-800/90 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${!fullIntel ? 'bg-zinc-600' : getAttrBarClass(item.value)}`}
                                style={{ width: `${fullIntel ? item.value : 45}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );

                return (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {renderGroup('Technical', groups.technical)}
                    {renderGroup('Mental', groups.mental)}
                    {renderGroup('Physical', groups.physical)}
                    {groups.goalkeeping && (
                      <div className="sm:col-span-3">{renderGroup('Goalkeeping', groups.goalkeeping, true)}</div>
                    )}
                  </div>
                );
              })()}

              {/* Active Player Traits right below Attributes */}
              <div className="rounded-xl border border-zinc-800 bg-[#111720] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    Active Player Traits ({player.traits.length})
                  </span>
                  <span className="text-[10px] text-zinc-500">Live match-engine effects</span>
                </div>
                {player.traits.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {player.traits.map((t) => {
                      const def = PLAYER_TRAITS[t];
                      return (
                        <div
                          key={t}
                          className="flex flex-col justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/[0.08] px-3 py-2 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-emerald-300">{t}</span>
                            {def?.category && (
                              <span className="shrink-0 rounded bg-zinc-900/70 px-1.5 py-0.5 text-[9px] font-medium text-zinc-400">
                                {def.category}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-300 leading-snug mt-1">
                            {def?.shortEffect ?? 'Special playing style tendency.'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-lg border border-zinc-800/80 bg-[#0d131a] px-3 py-2.5 text-xs text-zinc-500">
                    No traits unlocked yet — assign a Trait Training goal in Training Ground to develop position traits.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: STATS & HISTORY */}
          {activeTab === 'stats' && (
            <div className="space-y-4">
              {/* Season KPI Strip */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                {[
                  { label: 'Apps', val: player.stats.appearances },
                  { label: 'Goals', val: player.stats.goals, tone: 'text-emerald-400' },
                  { label: 'Assists', val: player.stats.assists, tone: 'text-sky-300' },
                  { label: 'Clean Sheets', val: player.stats.cleanSheets },
                  { label: 'MOTM', val: player.stats.motm, tone: 'text-amber-300' },
                  {
                    label: 'Avg Rating',
                    val: avgRating !== null ? avgRating.toFixed(2) : '—',
                    tone: avgRating ? getRatingToneClass(avgRating) : 'text-zinc-500',
                  },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg border border-zinc-800/80 bg-[#111720] py-2.5 px-2">
                    <div className="text-[10px] text-zinc-400">{s.label}</div>
                    <div className={`mt-1 font-mono text-base font-bold tabular-nums ${s.tone ?? 'text-zinc-100'}`}>
                      {s.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Per-90 Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: 'Goals / 90', val: goalsPer90, accent: 'text-emerald-400' },
                  { label: 'Assists / 90', val: assistsPer90, accent: 'text-sky-300' },
                  { label: 'G + A / 90', val: gaPer90, accent: 'text-zinc-100' },
                  { label: 'Minutes Played', val: minutes.toLocaleString('en-US'), accent: 'text-zinc-300' },
                ].map((m) => (
                  <div key={m.label} className="rounded-lg border border-zinc-800/70 bg-[#121923] px-3 py-2.5 flex items-center justify-between">
                    <span className="text-[11px] text-zinc-400">{m.label}</span>
                    <span className={`font-mono text-sm font-bold tabular-nums ${m.accent}`}>{m.val}</span>
                  </div>
                ))}
              </div>

              {/* Dynamic Value Trajectory */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-[#111720] p-4">
                <div>
                  <div className="text-xs font-semibold text-zinc-200">Dynamic Value Trajectory</div>
                  <div className="mt-1 text-xs text-zinc-400">
                    Current value: <strong className="font-mono text-zinc-100">{formatCurrency(player.marketValue)}</strong>
                    <span aria-hidden="true"> · </span>
                    Demand: <strong className="font-mono text-zinc-100">{player.demandScore}/100</strong>
                    <span aria-hidden="true"> · </span>
                    Breakout: <strong className="font-mono text-zinc-100">{Math.round(player.breakoutMomentum)}%</strong>
                  </div>
                </div>
                <Sparkline
                  values={player.valueHistory.map((v) => v.value)}
                  width={180}
                  height={44}
                  positive={player.marketValue >= player.prevMarketValue}
                />
              </div>

              {/* Club Legend / Record Badge (fixed: never outputs "Club None") */}
              {showClubRecordBadge && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {validLegend ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 font-semibold text-amber-300">
                      <Crown className="h-3.5 w-3.5" />
                      Club {player.clubLegendStatus} ({player.clubCaps ?? 0} apps · {player.clubGoals ?? 0}G)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#121923] px-3 py-1.5 font-medium text-zinc-300">
                      <Shield className="h-3.5 w-3.5 text-zinc-400" />
                      {club ? club.name : 'Club'} Record · <strong className="font-mono text-zinc-100">{player.clubCaps ?? 0}</strong> apps ·{' '}
                      <strong className="font-mono text-emerald-400">{player.clubGoals ?? 0}G</strong>
                    </span>
                  )}
                </div>
              )}

              {/* Career History Table */}
              {(() => {
                const archived = [...(player.careerHistory ?? [])].sort((a, b) => a.season - b.season);
                const liveSeasonNum = currentSeason ?? (archived.length > 0 ? Math.max(...archived.map((h) => h.season)) + 1 : 1);
                const alreadyArchivedLive = archived.some((h) => h.season === liveSeasonNum);
                const hasLiveStats =
                  !alreadyArchivedLive &&
                  (player.stats.appearances > 0 ||
                    player.stats.goals > 0 ||
                    player.stats.assists > 0 ||
                    player.stats.cleanSheets > 0);
                const rows = [
                  ...archived.map((h) => ({ ...h, isLive: false })),
                  ...(hasLiveStats
                    ? [
                        {
                          season: liveSeasonNum,
                          clubId: player.clubId ?? 'free',
                          clubName: club?.name ?? (player.clubId ? 'Club' : 'Free Agent'),
                          apps: player.stats.appearances,
                          goals: player.stats.goals,
                          assists: player.stats.assists,
                          cleanSheets: player.stats.cleanSheets,
                          avgRating: avgRating ?? 6.5,
                          motm: player.stats.motm,
                          overall: player.overall,
                          isLive: true,
                        },
                      ]
                    : []),
                ];
                if (rows.length === 0) {
                  return (
                    <div className="rounded-xl border border-zinc-800 bg-[#111720] px-4 py-6 text-center text-xs text-zinc-500">
                      No recorded competitive appearances yet this career.
                    </div>
                  );
                }
                const totApps = rows.reduce((s, r) => s + r.apps, 0);
                const totGoals = rows.reduce((s, r) => s + r.goals, 0);
                const totAssists = rows.reduce((s, r) => s + r.assists, 0);
                const totCS = rows.reduce((s, r) => s + (r.cleanSheets ?? 0), 0);
                const totMotm = rows.reduce((s, r) => s + (r.motm ?? 0), 0);
                const weightedRatingDenom = rows.reduce((s, r) => s + (r.apps > 0 ? r.apps : 0), 0);
                const weightedAvg =
                  weightedRatingDenom > 0
                    ? rows.reduce((s, r) => s + r.avgRating * (r.apps > 0 ? r.apps : 0), 0) / weightedRatingDenom
                    : null;
                return (
                  <div className="rounded-xl border border-zinc-800 bg-[#111720] overflow-hidden">
                    <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-zinc-800">
                      <span className="text-xs font-semibold text-zinc-200">
                        Career History ({rows.length} {rows.length === 1 ? 'season' : 'seasons'})
                      </span>
                      <span className="text-[11px] text-zinc-400 font-mono">
                        {totApps} apps · {totGoals}G {totAssists}A
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-zinc-800 text-[11px] text-zinc-500">
                            <th className="px-3 py-2 text-left font-medium">Season</th>
                            <th className="px-2 py-2 text-left font-medium">Club</th>
                            <th className="px-2 py-2 text-right font-medium">Apps</th>
                            <th className="px-2 py-2 text-right font-medium">G</th>
                            <th className="px-2 py-2 text-right font-medium">A</th>
                            <th className="px-2 py-2 text-right font-medium">CS</th>
                            <th className="px-2 py-2 text-right font-medium">MOTM</th>
                            <th className="px-3 py-2 text-right font-medium">Avg</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((h) => (
                            <tr
                              key={`${h.season}-${h.isLive ? 'live' : 'arch'}`}
                              className={`border-b border-zinc-800/40 last:border-0 ${
                                h.isLive ? 'bg-emerald-500/[0.06] text-zinc-100' : 'text-zinc-300'
                              }`}
                            >
                              <td className="px-3 py-2 font-mono whitespace-nowrap">
                                S{h.season}
                                {h.isLive && (
                                  <span className="ml-1.5 rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-semibold text-emerald-300">
                                    Live
                                  </span>
                                )}
                              </td>
                              <td className="px-2 py-2 truncate max-w-[160px]">{h.clubName}</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums">{h.apps}</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums text-emerald-400">{h.goals}</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums">{h.assists}</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums text-sky-300">{h.cleanSheets ?? 0}</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums text-amber-300">{h.motm ?? 0}</td>
                              <td className={`px-3 py-2 text-right font-mono tabular-nums ${getRatingToneClass(h.avgRating)}`}>
                                {h.avgRating.toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        {rows.length > 1 && (
                          <tfoot>
                            <tr className="border-t border-zinc-700 bg-[#0a0f15] font-semibold text-zinc-100">
                              <td className="px-3 py-2" colSpan={2}>Career Totals</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums">{totApps}</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums text-emerald-400">{totGoals}</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums">{totAssists}</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums text-sky-300">{totCS}</td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums text-amber-300">{totMotm}</td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">
                                {weightedAvg !== null ? weightedAvg.toFixed(2) : '—'}
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB 3: CONTRACT & TALK (or SCOUT & TRANSFER for non-user players) */}
          {activeTab === 'contract' && (
            isUserPlayer ? (
              <div className="space-y-4">
                {/* Transfer Unrest Alert */}
                {player.transferUnrest && (
                  <div className="rounded-xl border border-amber-500/45 bg-amber-950/35 px-4 py-3 text-xs text-amber-100">
                    <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Transfer Unrest ({player.transferUnrest.fromClubName})
                    </div>
                    <p className="mt-1 text-amber-100/85">{player.transferUnrest.message}</p>
                  </div>
                )}

                {/* Playing Time Status & Locker Room Talk */}
                <div className="rounded-xl border border-zinc-800 bg-[#111720] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                      <MessageSquare className="h-3.5 w-3.5 text-sky-400" />
                      Playing Time & Locker Room Talk
                    </div>
                    {player.playingTimeHappiness && (
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                          player.playingTimeHappiness === 'Happy'
                            ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                            : player.playingTimeHappiness === 'Concerned'
                              ? 'border-amber-500/40 bg-amber-500/12 text-amber-300'
                              : 'border-rose-500/40 bg-rose-500/12 text-rose-300'
                        }`}
                      >
                        {player.playingTimeHappiness}
                        {player.promisedMinutesWeeks ? ` · Promised (${player.promisedMinutesWeeks}w)` : ''}
                      </span>
                    )}
                  </div>

                  {onTalkToPlayer ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => onTalkToPlayer(player.id, 'promise-minutes')}
                        className="rounded-lg border border-zinc-700 bg-[#0d131a] px-3 py-2 text-xs font-semibold text-emerald-300 hover:border-emerald-500 transition-colors"
                      >
                        Promise Minutes
                      </button>
                      <button
                        type="button"
                        onClick={() => onTalkToPlayer(player.id, 'explain-role')}
                        className="rounded-lg border border-zinc-700 bg-[#0d131a] px-3 py-2 text-xs font-semibold text-sky-300 hover:border-sky-500 transition-colors"
                      >
                        Explain Role
                      </button>
                      <button
                        type="button"
                        onClick={() => onTalkToPlayer(player.id, 'reassure')}
                        className="rounded-lg border border-zinc-700 bg-[#0d131a] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-500 transition-colors"
                      >
                        Reassure
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">Locker room talks are currently unavailable.</p>
                  )}

                  {player.retrainingPosition && (
                    <div className="rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs text-sky-300">
                      Retraining position → <strong>{player.retrainingPosition}</strong> ({player.retrainingProgress ?? 0}%)
                    </div>
                  )}
                </div>

                {/* Contract Renewal & Squad Status */}
                <div className="rounded-xl border border-zinc-800 bg-[#111720] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">Contract & Market Listing</div>
                      <div className="mt-0.5 text-[11px] text-zinc-400">
                        {player.contractYears} year{player.contractYears === 1 ? '' : 's'} remaining · {formatWage(player.wage)}
                        {pDef ? ` · ${player.personality}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleTransferList(player.id)}
                        className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                          player.transferListed
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                            : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                        }`}
                      >
                        {player.transferListed ? 'Remove from Transfer List' : 'List for Transfer'}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(player.preContractAgreement && player.preContractAgreement.toClubId !== userClubId)}
                        onClick={() => {
                          setRenewWage(Math.round(player.wage * 1.12));
                          setRenewYears(Math.min(5, player.contractYears + 2));
                          setShowRenew((v) => !v);
                        }}
                        className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                          player.preContractAgreement && player.preContractAgreement.toClubId !== userClubId
                            ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                            : 'bg-emerald-600 text-white hover:bg-emerald-500'
                        }`}
                      >
                        {player.preContractAgreement && player.preContractAgreement.toClubId !== userClubId
                          ? `Leaving Jul 1 → ${player.preContractAgreement.toClubName}`
                          : showRenew
                            ? 'Hide Renewal'
                            : 'Renew Contract'}
                      </button>
                    </div>
                  </div>

                  {player.transferListed && (onSetAskingPrice || onOfferToClubs) && (() => {
                    const mv = Math.max(0.4, player.marketValue);
                    const minAsk = Number(Math.max(0.2, mv * 0.5).toFixed(1));
                    const maxAsk = Number(Math.max(minAsk + 1, mv * 1.5).toFixed(1));
                    const asking = Number((player.customAskingPrice ?? mv).toFixed(1));
                    const ratioPct = Math.round((asking / mv) * 100);
                    const quickSale = Number(Math.max(0.2, mv * 0.65).toFixed(1));
                    const currentAbsWeek = (currentSeason ?? 1) * 100 + (currentWeek ?? 1);
                    const cooldownLeft =
                      player.lastOfferedToClubsAbsWeek !== undefined
                        ? Math.max(0, player.lastOfferedToClubsAbsWeek + 2 - currentAbsWeek)
                        : 0;
                    const offerDisabled = !transferWindowOpen || cooldownLeft > 0;
                    return (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-950/12 p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-amber-200">Asking Price & Market Outreach</div>
                            <div className="text-[11px] text-zinc-400">
                              Lower your price for faster offers · {ratioPct}% of Market Value ({formatCurrency(mv)})
                            </div>
                          </div>
                          <div className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                            {formatCurrency(asking)}
                          </div>
                        </div>

                        {onSetAskingPrice && (
                          <div className="space-y-2">
                            <input
                              type="range"
                              min={minAsk}
                              max={maxAsk}
                              step={0.5}
                              aria-label="Custom asking price"
                              value={Math.min(maxAsk, Math.max(minAsk, asking))}
                              onChange={(e) => onSetAskingPrice(player.id, Number(parseFloat(e.target.value).toFixed(1)))}
                              className="w-full accent-amber-500 h-1.5 cursor-pointer"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onSetAskingPrice(player.id, quickSale)}
                                  className="rounded border border-zinc-700 bg-[#0d131a] px-2 py-1 text-[10px] font-medium text-zinc-200 hover:border-amber-500/50"
                                >
                                  65% Quick Sale ({formatCurrency(quickSale)})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSetAskingPrice(player.id, Number((mv * 0.8).toFixed(1)))}
                                  className="rounded border border-zinc-700 bg-[#0d131a] px-2 py-1 text-[10px] font-medium text-zinc-200 hover:border-amber-500/50"
                                >
                                  80% ({formatCurrency(mv * 0.8)})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSetAskingPrice(player.id, mv)}
                                  className="rounded border border-zinc-700 bg-[#0d131a] px-2 py-1 text-[10px] font-medium text-zinc-200 hover:border-zinc-500"
                                >
                                  Market Value
                                </button>
                              </div>
                              <div className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#0d131a] px-2 py-0.5">
                                <span className="text-[10px] text-zinc-500">€</span>
                                <input
                                  type="number"
                                  min={0.2}
                                  step={0.5}
                                  value={asking}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    if (Number.isFinite(val) && val >= 0.2) onSetAskingPrice(player.id, val);
                                  }}
                                  className="w-14 bg-transparent text-right font-mono text-xs font-semibold text-amber-300 tabular-nums focus:outline-none"
                                />
                                <span className="text-[10px] text-zinc-500">M</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {onOfferToClubs && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-500/20 pt-2.5">
                            <span className="text-[10px] text-zinc-400">
                              {!transferWindowOpen
                                ? 'Available while the Summer or Winter transfer window is open.'
                                : cooldownLeft > 0
                                  ? `Clubs polled recently — cooldown clears in ${cooldownLeft} week${cooldownLeft === 1 ? '' : 's'}.`
                                  : 'Proactively pitch to tier-matched AI clubs for concrete bids or loan-to-buy offers.'}
                            </span>
                            <button
                              type="button"
                              disabled={offerDisabled}
                              onClick={() => onOfferToClubs(player.id)}
                              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                                offerDisabled
                                  ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                                  : 'bg-emerald-600 text-white hover:bg-emerald-500'
                              }`}
                            >
                              <Megaphone className="h-3.5 w-3.5" />
                              {cooldownLeft > 0 ? `Wait ${cooldownLeft}w` : 'Offer to Clubs'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {showRenew && (() => {
                    const expectedWage = getExpectedWageForPersonality(estimateWage(player.overall, player.age), player.personality);
                    const isFiery = (pDef?.unrestSensitivity ?? 1) >= 1.35 || (pDef?.falloutChance ?? 0) >= 0.42;
                    const minWage = Math.ceil(expectedWage * (isFiery ? 0.85 : 0.78));
                    const meetsExpected = renewWage >= expectedWage;
                    const aboveFloor = renewWage >= minWage;
                    return (
                      <div className="rounded-lg border border-zinc-800 bg-[#0d131a] p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-zinc-200">Contract Extension Proposal</span>
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                              meetsExpected
                                ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                                : aboveFloor
                                  ? 'border-amber-500/40 bg-amber-500/12 text-amber-300'
                                  : 'border-rose-500/40 bg-rose-500/12 text-rose-300'
                            }`}
                          >
                            {meetsExpected
                              ? `Meets expected (~€${expectedWage}k/wk)`
                              : aboveFloor
                                ? `Reluctant (expects ~€${expectedWage}k/wk)`
                                : `Will reject (min €${minWage}k/wk)`}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="text-xs text-zinc-400">
                            Wage (€k/wk)
                            <input
                              type="number"
                              value={renewWage === 0 ? '' : renewWage}
                              min={5}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === '') {
                                  setRenewWage(0);
                                  return;
                                }
                                const parsed = parseInt(raw, 10);
                                if (Number.isFinite(parsed)) setRenewWage(parsed);
                              }}
                              onBlur={() => setRenewWage((w) => Math.max(5, w || 5))}
                              className="mt-1 w-full rounded-md border border-zinc-700 bg-[#121923] px-3 py-1.5 font-mono text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                            />
                          </label>
                          <label className="text-xs text-zinc-400">
                            Length (years)
                            <select
                              value={renewYears}
                              onChange={(e) => setRenewYears(parseInt(e.target.value, 10))}
                              className="mt-1 w-full rounded-md border border-zinc-700 bg-[#121923] px-3 py-1.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                            >
                              <option value={2}>2 Years</option>
                              <option value={3}>3 Years</option>
                              <option value={4}>4 Years</option>
                              <option value={5}>5 Years</option>
                            </select>
                          </label>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowRenew(false)}
                            className="px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const finalWage = Math.max(5, renewWage || 5);
                              onRenewContract(player.id, finalWage, renewYears);
                              setShowRenew(false);
                            }}
                            className="rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            Confirm Deal
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Loan Out / Recall Loan Controls */}
                {(player.loanedToClubId || player.loanedFromClubId) && onRecallLoan && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-500/35 bg-sky-950/25 px-4 py-3 text-xs">
                    <span className="text-sky-200">
                      {player.loanedToClubId
                        ? `Loaned out to ${clubs.find((c) => c.id === player.loanedToClubId)?.name ?? 'club'} (${player.loanWagePct ?? 70}% wages covered)`
                        : `On loan from ${clubs.find((c) => c.id === player.loanedFromClubId)?.name ?? 'parent club'}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRecallLoan(player.id)}
                      className="rounded border border-sky-400/50 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-100 hover:bg-sky-500/30 shrink-0"
                    >
                      {player.loanedToClubId ? 'Recall Player' : 'Terminate Loan'}
                    </button>
                  </div>
                )}

                {!player.loanedToClubId && !player.loanedFromClubId && onProposeLoanOut && transferWindowOpen && (
                  <div className="rounded-xl border border-zinc-800 bg-[#111720] p-4 space-y-2.5">
                    <div className="text-xs font-semibold text-zinc-200">Loan Out Player</div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={loanClubId}
                        onChange={(e) => setLoanClubId(e.target.value)}
                        className="flex-1 min-w-[200px] rounded-md border border-zinc-700 bg-[#0d131a] px-3 py-2 text-xs text-zinc-100"
                      >
                        <option value="">Select destination club...</option>
                        {clubs
                          .filter((c) => c.id !== userClubId && !c.isGuestEuroClub)
                          .sort((a, b) => Math.abs(a.strength - (player.overall - 4)) - Math.abs(b.strength - (player.overall - 4)))
                          .slice(0, 24)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} (STR {c.strength})
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={!loanClubId}
                        onClick={() => {
                          if (!loanClubId) return;
                          onProposeLoanOut(player.id, loanClubId);
                          setLoanClubId('');
                        }}
                        className="rounded-md border border-sky-500/50 bg-sky-600/20 px-4 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-600/35 disabled:opacity-40"
                      >
                        Confirm Loan Out
                      </button>
                    </div>
                  </div>
                )}

                {/* Loaned-In Protection OR Release Contract */}
                {player.loanedFromClubId && player.clubId === userClubId ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs">
                    <span className="text-amber-200">
                      On loan from <strong>{clubs.find((c) => c.id === player.loanedFromClubId)?.name ?? 'parent club'}</strong>
                      {player.loanBuyOption ? ` · Buy option: €${player.loanBuyOption.toFixed(1)}M` : ' — cannot be sold or transfer-listed.'}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {player.loanBuyOption && onExerciseBuyOption && (
                        <button
                          type="button"
                          disabled={transferBudget < player.loanBuyOption || (cashBalance !== undefined && cashBalance < player.loanBuyOption)}
                          onClick={() => onExerciseBuyOption(player.id)}
                          className="rounded border border-emerald-500/50 bg-emerald-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          Buy €{player.loanBuyOption.toFixed(1)}M
                        </button>
                      )}
                      {onTerminateLoanIn && (
                        <button
                          type="button"
                          onClick={() => {
                            onTerminateLoanIn(player.id);
                            onClose();
                          }}
                          className="rounded border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
                        >
                          Terminate Loan
                        </button>
                      )}
                    </div>
                  </div>
                ) : onReleasePlayer ? (
                  <div className="rounded-xl border border-zinc-800/80 bg-[#111720] px-4 py-3">
                    {!confirmRelease ? (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-zinc-400">
                          Permanently terminate contract and make player a Free Agent.
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmRelease(true)}
                          className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 shrink-0"
                        >
                          Release Player
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-rose-200">
                          Severance fee: <strong>€{Math.max(0.1, (player.wage * 18 * Math.max(1, player.contractYears)) / 1000).toFixed(2)}M</strong>. Confirm release?
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmRelease(false)}
                            className="rounded border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onReleasePlayer(player.id);
                              setConfirmRelease(false);
                              onClose();
                            }}
                            className="rounded bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500"
                          >
                            Confirm Release
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Scout Button */}
                {!fullIntel && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#111720] px-4 py-3.5">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-200">
                          Scouting Progress ({player.scoutProgress}%)
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${intelTier.badgeClass}`}>
                          {intelTier.label}
                        </span>
                      </div>
                      <div className="h-1.5 w-full max-w-[260px] rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${intelTier.barClass}`}
                          style={{ width: `${player.scoutProgress}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {assignedScout
                          ? `Tracked by ${assignedScout.name} (${assignedScout.region})`
                          : `Region: ${scoutingRegion}${club ? '' : ' (nationality fallback)'}`}
                      </div>
                    </div>
                    {!assignedScout && regionalScout && (
                      <button
                        type="button"
                        onClick={() => onAssignScout(regionalScout.id, player.id)}
                        className="flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap shrink-0"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Assign {regionalScout.name.split(' ')[0]}
                      </button>
                    )}
                  </div>
                )}

                {/* Transfer Negotiation Launcher */}
                <div className="rounded-xl border border-zinc-800 bg-[#111720] p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">
                        {isFreeAgent ? 'Free Agent Contract Talks' : `${club?.name ?? 'Club'} Transfer Talks`}
                      </div>
                      <div className="mt-0.5 text-xs text-zinc-400">
                        {stanceInfo?.reason ?? 'Open multi-round fee & personal terms negotiation.'}
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums shrink-0">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500">Budget</div>
                      <div className="text-emerald-400 font-bold">{formatCurrency(transferBudget)}</div>
                    </div>
                  </div>

                  {!transferWindowOpen && !isFreeAgent ? (
                    <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-300">
                      Transfer window is currently closed. Reopens Week 15 or next season (free agents remain available).
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenNegotiation(player.id)}
                          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
                        >
                          <Handshake className="h-4 w-4" />
                          {activeNegotiation && (activeNegotiation.stage === 'club' || activeNegotiation.stage === 'personal-terms')
                            ? 'Resume Transfer Talks'
                            : isFreeAgent
                              ? 'Open Contract Talks'
                              : 'Start Transfer Talks'}
                        </button>
                        {!isFreeAgent && onProposeLoanIn && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowLoanNeg((v) => !v);
                              setLoanFeedback(null);
                            }}
                            className="rounded-lg border border-sky-500/50 bg-sky-600/20 px-4 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-600/35 whitespace-nowrap"
                          >
                            {showLoanNeg ? 'Close Loan Terms' : 'Negotiate Loan'}
                          </button>
                        )}
                      </div>

                      {showLoanNeg && !isFreeAgent && onProposeLoanIn && (
                        <div className="rounded-lg border border-sky-500/30 bg-[#0d131a] p-3.5 space-y-3 text-xs">
                          <div className="font-semibold text-sky-300">Loan Proposal to {club?.name ?? 'Parent Club'}</div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <label className="text-[11px] text-zinc-400">
                              Wage Contribution ({loanWagePct}%)
                              <input
                                type="range"
                                min={20}
                                max={100}
                                step={5}
                                value={loanWagePct}
                                onChange={(e) => setLoanWagePct(Number(e.target.value))}
                                className="mt-1.5 w-full accent-sky-400"
                              />
                            </label>
                            <label className="text-[11px] text-zinc-400">
                              Loan Fee (€M)
                              <input
                                type="number"
                                min={0}
                                step={0.5}
                                value={loanFee}
                                onChange={(e) => setLoanFee(Math.max(0, Number(e.target.value) || 0))}
                                className="mt-1 w-full rounded border border-zinc-700 bg-[#121923] px-2.5 py-1.5 font-mono text-zinc-100"
                              />
                            </label>
                            <label className="text-[11px] text-zinc-400">
                              Optional Buy Clause (€M)
                              <input
                                type="number"
                                min={0}
                                step={1}
                                value={loanBuyOpt}
                                onChange={(e) => setLoanBuyOpt(e.target.value)}
                                placeholder="None"
                                className="mt-1 w-full rounded border border-zinc-700 bg-[#121923] px-2.5 py-1.5 font-mono text-zinc-100"
                              />
                            </label>
                          </div>
                          {loanFeedback && (
                            <div className="rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                              {loanFeedback}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const buyNum = loanBuyOpt.trim() ? Number(loanBuyOpt) : undefined;
                              const res = onProposeLoanIn(
                                player.id,
                                loanWagePct,
                                loanFee,
                                buyNum && buyNum > 0 ? buyNum : undefined,
                              );
                              if (res && !res.ok) {
                                setLoanFeedback(res.message);
                                if (typeof res.counterWagePct === 'number') setLoanWagePct(res.counterWagePct);
                                if (typeof res.counterLoanFee === 'number') setLoanFee(res.counterLoanFee);
                                if (typeof res.suggestedBuyOption === 'number') setLoanBuyOpt(String(res.suggestedBuyOption));
                              } else if (res?.ok) {
                                setShowLoanNeg(false);
                                setLoanFeedback(null);
                                onClose();
                              }
                            }}
                            className="w-full rounded-lg bg-sky-600 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                          >
                            Submit Loan Offer
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
