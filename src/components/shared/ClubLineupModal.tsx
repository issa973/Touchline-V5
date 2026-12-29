import React, { useMemo, useState } from 'react';
import { X, Shield, Users, Trophy, User, Award, Calendar, Star } from 'lucide-react';
import { ClubCrest } from './ClubCrest';
import { SquadSortBar, comparePositions, type SortDir } from './SquadSortBar';
import { LEAGUES } from '../../data/leagues';
import { FORMATIONS, assignPlayersToSlots } from '../../data/formations';
import { getClubManagerProfile, type UserManagerContext } from '../../data/managers';
import { getClubHistory, getReputationTier, getReputationTierColor } from '../../data/clubHistory';
import type { Club, ManagerProfile, Player, Position } from '../../types/game';

interface ClubLineupModalProps {
  club: Club | null;
  players: Player[];
  managers?: ManagerProfile[];
  userManager?: UserManagerContext;
  onClose: () => void;
  onSelectPlayer?: (player: Player) => void;
}

function positionDot(pos: Position): string {
  if (pos === 'GK') return 'bg-amber-500/20 text-amber-300 border-amber-400/50';
  if (['CB', 'LB', 'RB'].includes(pos)) return 'bg-sky-500/20 text-sky-300 border-sky-400/50';
  if (['DM', 'CM', 'AM'].includes(pos)) return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50';
  return 'bg-rose-500/20 text-rose-300 border-rose-400/50';
}

export const ClubLineupModal: React.FC<ClubLineupModalProps> = ({
  club,
  players,
  managers,
  userManager,
  onClose,
  onSelectPlayer,
}) => {
  const [listSort, setListSort] = useState<'pos' | 'ovr' | 'age' | 'value' | 'name'>('pos');
  const [listDir, setListDir] = useState<SortDir>('asc');

  const squad = useMemo(() => {
    if (!club) return [];
    return players
      .filter((p) => p.clubId === club.id && !p.isYouthProspect && !p.loanedToClubId)
      .sort((a, b) => b.overall - a.overall);
  }, [club, players]);

  const managerProfile = useMemo(() => {
    if (!club) return null;
    return getClubManagerProfile(club, managers, userManager);
  }, [club, managers, userManager]);

  const formationDef = useMemo(() => {
    const fId = managerProfile?.favoredFormation ?? '4-2-3-1';
    return FORMATIONS[fId] ?? FORMATIONS['4-2-3-1'];
  }, [managerProfile]);

  const assigned = useMemo(() => {
    const slotPlayerIds = assignPlayersToSlots(squad, formationDef.slots, { preferHealthy: false });
    const byId = new Map(squad.map((p) => [p.id, p]));
    const slotPlayers = slotPlayerIds.map((id) => (id ? byId.get(id) ?? null : null));
    const usedIds = new Set(slotPlayerIds.filter(Boolean));
    const xi = slotPlayers.filter((p): p is Player => Boolean(p));
    const bench = squad.filter((p) => !usedIds.has(p.id)).slice(0, 9);
    const mult = listDir === 'asc' ? 1 : -1;
    const sorter = (a: Player, b: Player) => {
      if (listSort === 'name') return a.name.localeCompare(b.name) * mult;
      if (listSort === 'ovr') return (a.overall - b.overall) * mult;
      if (listSort === 'age') return (a.age - b.age) * mult;
      if (listSort === 'value') return (a.marketValue - b.marketValue) * mult;
      return comparePositions(a.position, b.position) * mult;
    };
    return { slotPlayers, xi: [...xi].sort(sorter), bench: [...bench].sort(sorter) };
  }, [squad, formationDef, listSort, listDir]);

  if (!club || !managerProfile) return null;

  const league = club.leagueId ? LEAGUES[club.leagueId] : undefined;
  const repTier = club.reputationTier ?? getReputationTier(club.reputation);
  const history = club.history ?? getClubHistory(club);
  const avgOvr = assigned.xi.length
    ? Math.round(assigned.xi.reduce((s, p) => s + p.overall, 0) / assigned.xi.length)
    : club.strength;
  const totalValue = squad.reduce((s, p) => s + p.marketValue, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="relative flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/70 px-6 py-4">
          <div className="flex items-center gap-4">
            <ClubCrest club={club} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-white">{club.name}</h2>
                <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getReputationTierColor(repTier)}`}>
                  {repTier}
                </span>
                {club.isGuestEuroClub && (
                  <span className="rounded border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                    European Club
                  </span>
                )}
                {league && !club.isGuestEuroClub && (
                  <span className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                    {league.shortName} · {league.countryName}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                  Est. {history.founded}
                </span>
                <span className="flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5 text-sky-400" />
                  {managerProfile.favoredFormation} · {managerProfile.philosophy}
                </span>
                <span className="flex items-center gap-1">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  Rep {club.reputation} · XI Avg {avgOvr} · {history.trophiesCount} Trophies
                </span>
                <span>€{totalValue.toFixed(0)}M Squad Value</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-zinc-400 transition hover:border-zinc-500 hover:text-white"
            aria-label="Close lineup view"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-5 overflow-y-auto p-6 lg:grid-cols-12">
          {/* Left: Formation Pitch + Manager Profile */}
          <div className="space-y-4 lg:col-span-7">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
                <span className="font-semibold uppercase tracking-wider text-zinc-300">
                  Projected Starting XI ({managerProfile.favoredFormation})
                </span>
                <span>Matched to manager system &amp; natural positions</span>
              </div>
              <div className="relative aspect-[4/4.2] w-full overflow-hidden rounded-xl border border-emerald-900/60 bg-gradient-to-b from-emerald-950 via-emerald-900/75 to-emerald-950 shadow-inner">
                <div className="absolute inset-3 rounded-lg border border-emerald-400/25" />
                <div className="absolute left-3 right-3 top-1/2 h-px bg-emerald-400/25" />
                <div className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-400/25" />
                <div className="absolute left-1/2 top-3 h-16 w-40 -translate-x-1/2 border-b border-l border-r border-emerald-400/25" />
                <div className="absolute bottom-3 left-1/2 h-16 w-40 -translate-x-1/2 border-l border-r border-t border-emerald-400/25" />

                {formationDef.slots.map((slot, idx) => {
                  const p = assigned.slotPlayers[idx];
                  if (!p) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="absolute -translate-x-1/2 -translate-y-1/2 text-center opacity-50"
                        style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                      >
                        <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-zinc-500 text-[10px] font-bold text-zinc-400">
                          {slot.position}
                        </div>
                      </div>
                    );
                  }
                  const outOfPos = p.position !== slot.position && !(p.secondaryPositions ?? []).includes(slot.position);
                  return (
                    <button
                      key={`${slot.position}-${idx}-${p.id}`}
                      type="button"
                      onClick={() => onSelectPlayer?.(p)}
                      className="group absolute -translate-x-1/2 -translate-y-1/2 text-center transition hover:z-10 hover:scale-105"
                      style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                    >
                      <div
                        className={`mx-auto flex h-10 w-10 items-center justify-center rounded-full border-2 text-xs font-extrabold shadow-lg transition group-hover:ring-2 group-hover:ring-emerald-400 ${outOfPos ? 'ring-1 ring-amber-400/70' : ''}`}
                        style={{
                          backgroundColor: club.primaryColor || '#10b981',
                          borderColor: club.secondaryColor || '#ffffff',
                          color: '#ffffff',
                          textShadow: '0 1px 2px rgba(0,0,0,0.85)',
                        }}
                      >
                        {p.overall}
                      </div>
                      <div className="mt-1 max-w-[92px] truncate rounded bg-zinc-950/90 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                        {p.name.split(' ').slice(-1)[0]}
                      </div>
                      <div className={`text-[9px] font-bold uppercase tracking-wider ${outOfPos ? 'text-amber-300' : 'text-emerald-200/80'}`}>
                        {slot.position} {outOfPos ? `(${p.position})` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Manager Profile Card */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-emerald-400" />
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-zinc-100">
                      <span>{managerProfile.name}</span>
                      {managerProfile.isUser && (
                        <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                          You
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {managerProfile.nationality} · Age {managerProfile.age} · {managerProfile.seasonsAtClub} season{managerProfile.seasonsAtClub === 1 ? '' : 's'} at club
                    </div>
                  </div>
                </div>
                <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  {managerProfile.personality}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">Formation</div>
                  <div className="font-mono font-semibold text-zinc-100">{managerProfile.favoredFormation}</div>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">Philosophy</div>
                  <div className="font-semibold text-sky-300 truncate">{managerProfile.philosophy}</div>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">Trophies Won</div>
                  <div className="font-mono font-semibold text-amber-300">{managerProfile.trophiesWon}</div>
                </div>
              </div>
              {managerProfile.traits.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {managerProfile.traits.map((tr) => (
                    <span key={tr} className="rounded border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-[10px] text-zinc-200">
                      {tr}
                    </span>
                  ))}
                </div>
              )}
              {managerProfile.attributes && (
                <div className="grid grid-cols-4 gap-1.5 pt-1 text-[10px]">
                  {[
                    { label: 'ATK', val: managerProfile.attributes.attacking },
                    { label: 'DEF', val: managerProfile.attributes.defending },
                    { label: 'TAC', val: managerProfile.attributes.tactical },
                    { label: 'YTH', val: managerProfile.attributes.youthDev },
                    { label: 'MAN', val: managerProfile.attributes.manManagement },
                    { label: 'NEG', val: managerProfile.attributes.negotiation },
                    { label: 'SCT', val: managerProfile.attributes.scouting },
                    { label: 'DIS', val: managerProfile.attributes.discipline },
                  ].map((attr) => (
                    <div key={attr.label} className="flex items-center justify-between rounded border border-zinc-800/80 bg-zinc-950/70 px-2 py-1">
                      <span className="text-zinc-500">{attr.label}</span>
                      <span className={`font-mono font-semibold ${attr.val >= 80 ? 'text-emerald-300' : attr.val >= 65 ? 'text-sky-300' : 'text-zinc-300'}`}>
                        {attr.val}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Club History, Starting XI & Bench */}
          <div className="space-y-4 lg:col-span-5">
            {/* Club History */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <Award className="h-3.5 w-3.5" />
                  Club History &amp; Heritage
                </div>
                <span className="font-mono text-[11px] text-zinc-400">Est. {history.founded}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
                <div className="rounded border border-zinc-800 bg-zinc-950/70 py-1.5">
                  <div className="font-mono text-sm font-bold text-amber-300">{history.trophiesCount}</div>
                  <div className="text-[10px] text-zinc-500">Total Trophies</div>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-950/70 py-1.5 px-2">
                  <div className="text-[11px] font-semibold text-zinc-100 truncate">
                    {history.majorHonours[0] ?? 'Rising Club'}
                  </div>
                  <div className="text-[10px] text-zinc-500">Signature Honour</div>
                </div>
              </div>
              {history.majorHonours.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {history.majorHonours.slice(0, 4).map((h) => (
                    <span key={h} className="rounded border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-200">
                      {h}
                    </span>
                  ))}
                </div>
              )}
              {history.legends.length > 0 && (
                <div className="space-y-1 pt-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Legends &amp; Icons</div>
                  <div className="max-h-32 space-y-1 overflow-y-auto pr-1">
                    {history.legends.slice(0, 6).map((leg, idx) => (
                      <div key={`${leg.name}-${idx}`} className="flex items-center justify-between rounded border border-zinc-800/70 bg-zinc-950/60 px-2.5 py-1 text-[11px]">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 font-semibold text-zinc-100 truncate">
                            <Star className={`h-3 w-3 shrink-0 ${leg.status === 'Legend' ? 'text-amber-400' : 'text-sky-400'}`} />
                            {leg.name}
                          </div>
                          <div className="text-[10px] text-zinc-500 truncate">{leg.role} · {leg.era}</div>
                        </div>
                        <span className="ml-2 shrink-0 text-[10px] font-semibold text-zinc-400">{leg.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  <Users className="h-3.5 w-3.5 text-emerald-400" />
                  Starting XI ({assigned.xi.length})
                </div>
                <SquadSortBar
                  value={listSort}
                  dir={listDir}
                  onChangeValue={(v) => setListSort(v as typeof listSort)}
                  onToggleDir={() => setListDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  options={[
                    { value: 'pos', label: 'Position' },
                    { value: 'ovr', label: 'OVR' },
                    { value: 'age', label: 'Age' },
                    { value: 'value', label: 'Value' },
                    { value: 'name', label: 'Name' },
                  ]}
                />
              </div>
              <div className="max-h-60 divide-y divide-zinc-800/80 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900/40">
                {assigned.xi.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPlayer?.(p)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left transition hover:bg-zinc-800/60"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${positionDot(p.position)}`}>
                        {p.position}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-zinc-100">{p.name}</div>
                        <div className="text-[10px] text-zinc-500">
                          {p.age} yrs · {p.nationality} · €{p.marketValue.toFixed(1)}M
                        </div>
                      </div>
                    </div>
                    <div className="ml-2 text-right">
                      <div className="text-xs font-bold text-white">{p.overall}</div>
                      <div className="text-[10px] text-zinc-500">
                        {p.stats.goals > 0 ? `${p.stats.goals}G` : ''}{p.stats.goals > 0 && p.stats.assists > 0 ? ' · ' : ''}{p.stats.assists > 0 ? `${p.stats.assists}A` : ''}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {assigned.bench.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Substitutes / Rotation ({assigned.bench.length})
                </div>
                <div className="max-h-40 divide-y divide-zinc-800/70 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900/30">
                  {assigned.bench.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectPlayer?.(p)}
                      className="flex w-full items-center justify-between px-3 py-1.5 text-left transition hover:bg-zinc-800/60"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${positionDot(p.position)}`}>
                          {p.position}
                        </span>
                        <span className="truncate text-xs text-zinc-300">{p.name}</span>
                      </div>
                      <span className="text-xs font-semibold text-zinc-200">{p.overall}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {squad.length === 0 && (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-xs text-zinc-400">
                No detailed squad players loaded yet for this club.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
