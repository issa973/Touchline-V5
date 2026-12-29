import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Wrench,
  Search,
  Sparkles,
  HeartPulse,
  Banknote,
  Building2,
  UserCog,
  Globe,
  ArrowLeftRight,
  Download,
  Upload,
  Lock,
  ShieldCheck,
  Briefcase,
  RotateCcw,
  Calculator,
  ChevronDown,
  ChevronUp,
  Palette,
  Compass,
  Award,
} from 'lucide-react';
import { getReputationTier } from '../data/clubHistory';
import { POSITION_ALLOWED_ROLES } from '../data/formations';
import {
  computeUserManagerIdentity,
  createDefaultManagerPlaystyleStats,
  getManagerTraitProgress,
} from '../data/managers';
import {
  ALL_STAFF_ROLES,
  SPECIALTIES_BY_ROLE,
  STAFF_ROLE_META,
  computeClubStaffEffects,
  computeStaffWeeklyWage,
  ensureCompleteClubStaff,
} from '../data/staff';
import {
  ALL_PERSONALITIES,
  ALL_TRAIT_IDS,
  DETAILED_ATTR_GROUP_DEFS,
  PLAYER_PERSONALITIES,
  PLAYER_TRAITS,
  getPlayerDetailedAttributeMap,
  recalcOverallFromDetailed,
  type DetailedAttrKey,
} from '../data/traits';
import type {
  Club,
  CoachStaff,
  DevelopmentFocus,
  FacilityKey,
  FfpManualOverride,
  GameState,
  LiveEditorCheats,
  ManagerAttributes,
  ManagerPlaystyleStats,
  ManagerTrait,
  Player,
  PlayerAttributes,
  PlayerPersonality,
  PlayerRole,
  PlayerTrait,
  Position,
  Scout,
  ScoutRegion,
} from '../types/game';
import { formatCurrency, formatWage } from '../utils/format';
import { downloadSaveJson, parseAndValidateSaveJson } from '../utils/saveExport';
import { ClubCrest } from './shared/ClubCrest';

export type LiveEditorTab = 'players' | 'clubs' | 'facilities' | 'staff' | 'world';
type AttrGroupKey = 'technical' | 'mental' | 'physical' | 'goalkeeping';

interface LiveEditorModalProps {
  open: boolean;
  initialTab?: LiveEditorTab;
  initialPlayerId?: string | null;
  state: GameState;
  onClose: () => void;
  onUpdatePlayer: (playerId: string, patch: Partial<Player>) => void;
  onUpdatePlayerAttributes: (playerId: string, patch: Partial<PlayerAttributes>) => void;
  onUpdatePlayerDetailedAttributes?: (
    playerId: string,
    overridesPatch: Record<string, number> | null,
    coreAttrPatch?: Partial<PlayerAttributes>,
    nextOverall?: number,
  ) => void;
  onMovePlayerToClub: (playerId: string, clubId: string | null) => void;
  onUpdateClub: (clubId: string, patch: Partial<Club>) => void;
  onUpdateCoach?: (coachId: string, patch: Partial<CoachStaff>) => void;
  onMaxAllStaff?: () => void;
  onUpdateScout?: (scoutId: string, patch: Partial<Scout>) => void;
  onMaxAllScouts?: () => void;
  onUpdateManagerProfile?: (patch: {
    managerName?: string;
    managerNationality?: string;
    managerReputation?: number;
    managerAttributeOverrides?: Partial<ManagerAttributes> | null;
    userManagerStatsPatch?: Partial<ManagerPlaystyleStats>;
  }) => void;
  onUpdateUserFinances: (patch: {
    cashBalance?: number;
    transferBudget?: number;
    wageBudget?: number;
    boardConfidence?: number;
    fanSupport?: number;
    squadMorale?: number;
    transferWindowOpen?: boolean;
  }) => void;
  onSetFacilityLevel: (key: FacilityKey, level: number) => void;
  onCompleteConstruction: () => void;
  onBulkAction: (
    action:
      | 'heal-user'
      | 'heal-world'
      | 'max-fitness-user'
      | 'max-morale-user'
      | 'reveal-scouts'
      | 'youth-boost'
      | 'clear-bids',
  ) => void;
  onCreateWonderkid: (opts: { position: Position; age: number; overall: number; potential: number; name?: string }) => void;
  onReplaceState: (next: GameState) => void;
  onUpdateCheats?: (patch: Partial<LiveEditorCheats>) => void;
  onUpdateFfp?: (patch: FfpManualOverride | undefined) => void;
  onTogglePlayerFreeze?: (playerId: string) => void;
  onShowToast?: (message: string, tone?: 'emerald' | 'amber' | 'rose') => void;
  onLockEditor?: () => void;
}

const ALL_POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];
const ALL_SCOUT_REGIONS: ScoutRegion[] = ['UK & Ireland', 'Mainland Europe', 'South America & World', 'Africa'];
const ALL_TRAITS: PlayerTrait[] = ALL_TRAIT_IDS;

const DEV_FOCUSES: DevelopmentFocus[] = [
  'Balanced',
  'Physical',
  'Technical',
  'Tactical',
  'Finishing',
  'Playmaking',
  'Defending',
  'Goalkeeping',
];

const MANAGER_ATTR_KEYS: Array<{ key: keyof ManagerAttributes; label: string }> = [
  { key: 'attacking', label: 'Attacking' },
  { key: 'defending', label: 'Defending' },
  { key: 'tactical', label: 'Tactical' },
  { key: 'youthDev', label: 'Youth Development' },
  { key: 'manManagement', label: 'Man Management' },
  { key: 'negotiation', label: 'Negotiation' },
  { key: 'scouting', label: 'Scouting' },
  { key: 'discipline', label: 'Discipline' },
];

const CORE_ATTR_SYNC_MAP: Partial<Record<DetailedAttrKey, keyof PlayerAttributes>> = {
  pace: 'pace',
  passing: 'passing',
  dribbling: 'dribbling',
  vision: 'vision',
  composure: 'composure',
  finishing: 'shooting',
  tackling: 'defending',
  strength: 'physical',
};

const INPUT_CLASS =
  'mt-1 w-full rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 text-[var(--tl-text)] focus:border-[var(--tl-accent-border)] focus:outline-none';
const CARD_CLASS =
  'rounded-md border border-[var(--tl-border)] bg-[var(--tl-card)] p-4';
const BTN_GHOST =
  'rounded border border-[var(--tl-border-strong)] bg-[var(--tl-elevated)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--tl-text-secondary)] hover:border-[var(--tl-accent-border)] hover:text-[var(--tl-text)] transition-colors';
const BTN_ACCENT_SOFT =
  'rounded border border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--tl-accent-text)] hover:brightness-110 transition';
const BTN_ACCENT_SOLID =
  'rounded bg-[var(--tl-accent)] px-3 py-2 text-xs font-semibold text-[var(--tl-accent-contrast)] hover:brightness-110 transition';

function getAttrValueClass(val: number): string {
  if (val >= 85) return 'text-[var(--tl-accent-text)]';
  if (val >= 72) return 'text-sky-400';
  return 'text-[var(--tl-text)]';
}

function getTraitUnlockPatch(
  trait: ManagerTrait,
  current: ManagerPlaystyleStats,
  unlocked: boolean,
): Partial<ManagerPlaystyleStats> {
  if (unlocked) {
    // Lock by lowering the specific counter below threshold
    switch (trait) {
      case 'High-Intensity Pressing': return { highPressMatches: 0 };
      case 'Possession Obsessive': return { possessionMatches: 0 };
      case 'Plays Youth': return { youthStarts: 0, youthPromoted: 0 };
      case 'Signs Youth': return { youngSignings: 0 };
      case 'Signs Established Stars': return { starSignings: 0 };
      case 'Bargain Hunter': return { bargainSignings: 0 };
      case 'Cup Specialist': return { cupWins: 0, cupFinals: 0 };
      case 'Tactical Tinkerer': return { tacticalChanges: 0 };
      case 'Media Friendly': return { pressWarmAnswers: 0 };
      case 'Strict Disciplinarian': return { pepTalksStrict: 0, pressFieryAnswers: 0 };
      default: return {};
    }
  }
  switch (trait) {
    case 'High-Intensity Pressing':
      return { matchesPlayed: Math.max(current.matchesPlayed, 4), highPressMatches: Math.max(current.highPressMatches, current.matchesPlayed, 4) };
    case 'Possession Obsessive':
      return { matchesPlayed: Math.max(current.matchesPlayed, 4), possessionMatches: Math.max(current.possessionMatches, current.matchesPlayed, 4) };
    case 'Plays Youth':
      return { youthPromoted: Math.max(current.youthPromoted, 2) };
    case 'Signs Youth':
      return { youngSignings: Math.max(current.youngSignings, 2) };
    case 'Signs Established Stars':
      return { starSignings: Math.max(current.starSignings, 2) };
    case 'Bargain Hunter':
      return { bargainSignings: Math.max(current.bargainSignings, 2) };
    case 'Cup Specialist':
      return { cupWins: Math.max(current.cupWins, 1), cupFinals: Math.max(current.cupFinals, 1) };
    case 'Tactical Tinkerer':
      return { tacticalChanges: Math.max(current.tacticalChanges, 4) };
    case 'Media Friendly':
      return { pressWarmAnswers: Math.max(current.pressWarmAnswers, current.pressFieryAnswers + 3, 4) };
    case 'Strict Disciplinarian':
      return { pepTalksStrict: Math.max(current.pepTalksStrict, 4) };
    default:
      return {};
  }
}

export function LiveEditorModal({
  open,
  initialTab = 'players',
  initialPlayerId = null,
  state,
  onClose,
  onUpdatePlayer,
  onUpdatePlayerAttributes,
  onUpdatePlayerDetailedAttributes,
  onMovePlayerToClub,
  onUpdateClub,
  onUpdateCoach,
  onMaxAllStaff,
  onUpdateScout,
  onMaxAllScouts,
  onUpdateManagerProfile,
  onUpdateUserFinances,
  onSetFacilityLevel,
  onCompleteConstruction,
  onBulkAction,
  onCreateWonderkid,
  onReplaceState,
  onUpdateCheats,
  onUpdateFfp,
  onTogglePlayerFreeze,
  onShowToast,
  onLockEditor,
}: LiveEditorModalProps) {
  const [tab, setTab] = useState<LiveEditorTab>(initialTab);
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState<string>(state.userClubId);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(initialPlayerId);
  const [selectedClubId, setSelectedClubId] = useState<string>(state.userClubId);

  // 31+ Attribute editor group & collapse state
  const [attrGroup, setAttrGroup] = useState<AttrGroupKey>('technical');
  const [attrsExpanded, setAttrsExpanded] = useState(true);

  // Wonderkid generator form
  const [wkName, setWkName] = useState('');
  const [wkPos, setWkPos] = useState<Position>('AM');
  const [wkAge, setWkAge] = useState(17);
  const [wkOvr, setWkOvr] = useState(72);
  const [wkPot, setWkPot] = useState(94);

  // Injury injector form
  const [injType, setInjType] = useState('Hamstring Strain');
  const [injWeeks, setInjWeeks] = useState(3);
  const [injSeverity, setInjSeverity] = useState<'Minor' | 'Moderate' | 'Major'>('Moderate');

  // Import/export status banner
  const [importStatus, setImportStatus] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    if (initialPlayerId) {
      const target = state.players.find((p) => p.id === initialPlayerId);
      setSelectedPlayerId(initialPlayerId);
      if (target) {
        setClubFilter(target.clubId ?? 'free-agent');
        setAttrGroup(target.position === 'GK' ? 'goalkeeping' : 'technical');
      }
    } else if (!selectedPlayerId) {
      const first = state.players.find((p) => p.clubId === state.userClubId);
      setSelectedPlayerId(first?.id ?? state.players[0]?.id ?? null);
    }
    setSelectedClubId(state.userClubId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab, initialPlayerId]);

  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const activeClub = state.clubs.find((c) => c.id === selectedClubId) ?? userClub;

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.players
      .filter((p) => {
        if (clubFilter === 'all') return true;
        if (clubFilter === 'free-agent') return p.clubId === null;
        if (clubFilter === 'academy') return p.clubId === state.userClubId && Boolean(p.isYouthProspect);
        return p.clubId === clubFilter;
      })
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.position.toLowerCase().includes(q) ||
          p.nationality.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 120);
  }, [state.players, clubFilter, search, state.userClubId]);

  const selectedPlayer = useMemo(
    () => state.players.find((p) => p.id === selectedPlayerId) ?? filteredPlayers[0] ?? null,
    [state.players, selectedPlayerId, filteredPlayers],
  );

  const selectedDetailedMap = useMemo(
    () => (selectedPlayer ? getPlayerDetailedAttributeMap(selectedPlayer) : null),
    [selectedPlayer],
  );

  const clubCoaches = useMemo(() => {
    const raw = state.training?.coaches ?? [];
    return ensureCompleteClubStaff(raw, userClub?.reputation ?? 60);
  }, [state.training?.coaches, userClub?.reputation]);

  const staffFx = useMemo(() => computeClubStaffEffects(clubCoaches), [clubCoaches]);

  const managerIdentity = useMemo(() => {
    const trophiesCount = (state.trophiesWon ?? []).filter((t) => t.clubName === userClub.name).length;
    const base = computeUserManagerIdentity(
      state.userManagerStats,
      state.managerReputation ?? 34,
      trophiesCount,
      state.tactics.mentality,
    );
    return {
      ...base,
      attributes: {
        ...base.attributes,
        ...(state.managerAttributeOverrides ?? {}),
      },
    };
  }, [state.userManagerStats, state.managerAttributeOverrides, state.managerReputation, state.trophiesWon, userClub.name, state.tactics.mentality]);

  const managerTraitProgress = useMemo(
    () => getManagerTraitProgress(state.userManagerStats, (state.trophiesWon ?? []).length),
    [state.userManagerStats, state.trophiesWon],
  );

  useEffect(() => {
    if (selectedPlayer && attrGroup === 'goalkeeping' && selectedPlayer.position !== 'GK') {
      setAttrGroup('technical');
    }
  }, [selectedPlayer, attrGroup]);

  if (!open) return null;

  const toggleTrait = (player: Player, trait: PlayerTrait) => {
    const exists = player.traits.includes(trait);
    const nextTraits = exists ? player.traits.filter((t) => t !== trait) : [...player.traits, trait];
    onUpdatePlayer(player.id, { traits: nextTraits });
  };

  const applyDetailedChange = (player: Player, key: DetailedAttrKey, rawVal: number) => {
    const val = Math.max(1, Math.min(99, Math.round(rawVal)));
    const coreKey = CORE_ATTR_SYNC_MAP[key];
    const corePatch = coreKey ? { [coreKey]: val } : undefined;
    if (onUpdatePlayerDetailedAttributes) {
      onUpdatePlayerDetailedAttributes(player.id, { [key]: val }, corePatch);
    } else {
      onUpdatePlayer(player.id, {
        detailedAttributeOverrides: { ...(player.detailedAttributeOverrides ?? {}), [key]: val },
        ...(corePatch ? { attributes: { ...player.attributes, ...corePatch } } : {}),
      });
    }
  };

  const adjustAttrGroup = (player: Player, group: AttrGroupKey, delta: number) => {
    if (!selectedDetailedMap) return;
    const defs = DETAILED_ATTR_GROUP_DEFS[group];
    const overridesPatch: Record<string, number> = {};
    const corePatch: Partial<PlayerAttributes> = {};
    for (const def of defs) {
      const current = Number((selectedDetailedMap as unknown as Record<string, number>)[def.key] ?? player.overall);
      const nextVal = Math.max(1, Math.min(99, Math.round(current + delta)));
      overridesPatch[def.key] = nextVal;
      const coreKey = CORE_ATTR_SYNC_MAP[def.key];
      if (coreKey) corePatch[coreKey] = nextVal;
    }
    if (onUpdatePlayerDetailedAttributes) {
      onUpdatePlayerDetailedAttributes(player.id, overridesPatch, Object.keys(corePatch).length > 0 ? corePatch : undefined);
    } else {
      onUpdatePlayer(player.id, {
        detailedAttributeOverrides: { ...(player.detailedAttributeOverrides ?? {}), ...overridesPatch },
        ...(Object.keys(corePatch).length > 0 ? { attributes: { ...player.attributes, ...corePatch } } : {}),
      });
    }
  };

  const handleRecalcOvr = (player: Player) => {
    const nextOvr = recalcOverallFromDetailed(player);
    onUpdatePlayer(player.id, { overall: nextOvr, potential: Math.max(player.potential, nextOvr) });
    onShowToast?.(`${player.name} OVR recalculated to ${nextOvr}`, 'emerald');
  };

  const handleExportSave = () => {
    const res = downloadSaveJson(state);
    if (!res.ok) {
      const err = res.error ?? 'Failed to export save file.';
      setImportStatus({ text: err, tone: 'error' });
      onShowToast?.(err, 'rose');
    } else {
      const okMsg = `Exported ${res.filename}`;
      setImportStatus({ text: okMsg, tone: 'ok' });
      onShowToast?.(okMsg, 'emerald');
    }
  };

  const handleImportSave = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      const err = 'Could not read the selected file.';
      setImportStatus({ text: err, tone: 'error' });
      onShowToast?.(err, 'rose');
    };
    reader.onload = () => {
      const result = parseAndValidateSaveJson(String(reader.result ?? ''));
      if (!result.ok) {
        setImportStatus({ text: result.error, tone: 'error' });
        onShowToast?.(`Invalid save file: ${result.error}`, 'rose');
        return;
      }
      onReplaceState(result.rawState);
      setImportStatus({
        text:
          result.source === 'envelope'
            ? `Imported ${result.meta.clubName} (Touchline v${result.schemaVersion}).`
            : `Imported legacy backup: ${result.meta.clubName} (v${result.schemaVersion}).`,
        tone: 'ok',
      });
    };
    reader.readAsText(file);
  };

  const mgrRepTier = getReputationTier(state.managerReputation ?? 34);
  const overrideCount = Object.keys(selectedPlayer?.detailedAttributeOverrides ?? {}).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-surface)] text-[var(--tl-text)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--tl-border)] bg-[var(--tl-card)] px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)] shrink-0">
              <Wrench className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold tracking-wide text-[var(--tl-text)]">In-Game Live Editor</h2>
              <p className="text-[11px] text-[var(--tl-text-muted)]">
                Modify players, clubs, facilities, staff, manager, and world state live · Season {state.season} · Wk {state.week}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'players' as const, label: 'Players', icon: UserCog },
              { id: 'clubs' as const, label: 'Finances & Clubs', icon: Banknote },
              { id: 'facilities' as const, label: 'Facilities & Squad', icon: Building2 },
              { id: 'staff' as const, label: 'Staff & Manager', icon: Briefcase },
              { id: 'world' as const, label: 'World & Tools', icon: Globe },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                      : 'border-[var(--tl-border)] bg-[var(--tl-elevated)] text-[var(--tl-text-secondary)] hover:text-[var(--tl-text)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{item.label}</span>
                </button>
              );
            })}
            {onLockEditor && (
              <button
                onClick={onLockEditor}
                className="flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/20 whitespace-nowrap shrink-0"
                title="Lock Live Editor (require passcode again)"
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Lock</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="ml-1 rounded-md p-1.5 text-[var(--tl-text-muted)] hover:bg-[var(--tl-elevated)] hover:text-[var(--tl-text)]"
              aria-label="Close live editor"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden">
          {tab === 'players' && (
            <div className="grid h-full grid-cols-1 lg:grid-cols-12">
              {/* Left Player List */}
              <div className="lg:col-span-4 flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--tl-border)] h-60 lg:h-full overflow-hidden bg-[var(--tl-bg)]">
                <div className="p-3 space-y-2 border-b border-[var(--tl-border)]">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tl-text-muted)]" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search player name, position..."
                      className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-surface)] pl-8 pr-3 py-1.5 text-xs text-[var(--tl-text)] focus:border-[var(--tl-accent-border)] focus:outline-none"
                    />
                  </div>
                  <select
                    value={clubFilter}
                    onChange={(e) => setClubFilter(e.target.value)}
                    className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-surface)] px-2.5 py-1.5 text-xs text-[var(--tl-text)] focus:border-[var(--tl-accent-border)] focus:outline-none"
                  >
                    <option value={state.userClubId}>My Club — {userClub.name}</option>
                    <option value="academy">My Youth Academy</option>
                    <option value="free-agent">Free Agents</option>
                    <option value="all">All Players (World)</option>
                    <optgroup label="All League Clubs">
                      {state.clubs.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-[var(--tl-border)]/60">
                  {filteredPlayers.map((p) => {
                    const active = selectedPlayer?.id === p.id;
                    const c = state.clubs.find((x) => x.id === p.clubId);
                    return (
                      <button
                        key={p.id}
                        onClick={() => setSelectedPlayerId(p.id)}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-text)]'
                            : 'hover:bg-[var(--tl-elevated)] text-[var(--tl-text-secondary)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium flex items-center gap-1.5">
                            <span>{p.name}</span>
                            {p.isYouthProspect && <span className="text-[10px] text-sky-400">U19</span>}
                            {p.injury && <span className="text-[10px] text-rose-400">INJ</span>}
                            {(p.suspendedMatches ?? 0) > 0 && <span className="text-[10px] text-amber-400">BAN</span>}
                          </div>
                          <div className="text-[10px] text-[var(--tl-text-muted)] truncate">
                            {p.position} · {p.age}y · {c ? c.shortName : 'FREE'}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-xs font-semibold text-[var(--tl-accent-text)]">{p.overall}</div>
                          <div className="text-[10px] text-[var(--tl-text-muted)]">/{p.potential}</div>
                        </div>
                      </button>
                    );
                  })}
                  {filteredPlayers.length === 0 && (
                    <div className="p-6 text-center text-xs text-[var(--tl-text-muted)]">No players match your filter.</div>
                  )}
                </div>
              </div>

              {/* Right Player Editor */}
              <div className="lg:col-span-8 h-full overflow-y-auto p-5 space-y-5">
                {selectedPlayer && selectedDetailedMap ? (
                  <>
                    {/* Header + Quick Presets */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--tl-border)] pb-4">
                      <div>
                        <div className="text-[11px] text-[var(--tl-text-muted)]">
                          ID <span className="font-mono">{selectedPlayer.id}</span> ·{' '}
                          {state.clubs.find((c) => c.id === selectedPlayer.clubId)?.name ?? 'Free Agent'}
                        </div>
                        <h3 className="font-display text-2xl font-bold text-[var(--tl-text)]">{selectedPlayer.name}</h3>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          onClick={() => {
                            onUpdatePlayer(selectedPlayer.id, {
                              overall: 95,
                              potential: 97,
                              marketValue: Math.max(selectedPlayer.marketValue, 120),
                              demandScore: 98,
                              isBreakout: true,
                              detailedAttributeOverrides: undefined,
                            });
                            onUpdatePlayerAttributes(selectedPlayer.id, {
                              pace: 94,
                              shooting: 93,
                              passing: 94,
                              dribbling: 95,
                              defending: selectedPlayer.position === 'CB' || selectedPlayer.position === 'DM' || selectedPlayer.position === 'GK' ? 95 : 82,
                              physical: 92,
                              vision: 94,
                              composure: 96,
                            });
                          }}
                          className={`flex items-center gap-1 ${BTN_ACCENT_SOFT}`}
                        >
                          <Sparkles className="h-3 w-3" />
                          World Class 95
                        </button>
                        <button
                          onClick={() => onUpdatePlayer(selectedPlayer.id, { injury: null, fitness: 100, sharpness: 100 })}
                          className="flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-400 hover:bg-sky-500/20"
                        >
                          <HeartPulse className="h-3 w-3" />
                          Heal & 100% Fit
                        </button>
                        <button
                          onClick={() => onUpdatePlayer(selectedPlayer.id, { morale: 100, potential: Math.min(99, selectedPlayer.potential + 10), breakoutMomentum: 95 })}
                          className="rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-400 hover:bg-amber-500/20"
                        >
                          +10 Pot & Morale
                        </button>
                        {selectedPlayer.clubId !== state.userClubId && (
                          <button
                            onClick={() => onMovePlayerToClub(selectedPlayer.id, state.userClubId)}
                            className={`flex items-center gap-1 ${BTN_GHOST}`}
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                            Move To My Club
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Core & Modern Fields */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <label className="text-[var(--tl-text-muted)] col-span-2">
                        Name
                        <input
                          value={selectedPlayer.name}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { name: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Position
                        <select
                          value={selectedPlayer.position}
                          onChange={(e) => {
                            const nextPos = e.target.value as Position;
                            const allowed = POSITION_ALLOWED_ROLES[nextPos] ?? [];
                            const nextRole = allowed.includes(selectedPlayer.preferredRole)
                              ? selectedPlayer.preferredRole
                              : (allowed[0] ?? selectedPlayer.preferredRole);
                            const nextSec = (selectedPlayer.secondaryPositions ?? []).filter((p) => p !== nextPos);
                            onUpdatePlayer(selectedPlayer.id, {
                              position: nextPos,
                              preferredRole: nextRole,
                              secondaryPositions: nextSec,
                            });
                          }}
                          className={INPUT_CLASS}
                        >
                          {ALL_POSITIONS.map((pos) => (
                            <option key={pos} value={pos}>{pos}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Secondary Position
                        <select
                          value={selectedPlayer.secondaryPositions?.[0] ?? ''}
                          onChange={(e) => {
                            const val = e.target.value as Position | '';
                            onUpdatePlayer(selectedPlayer.id, {
                              secondaryPositions: val ? [val] : [],
                            });
                          }}
                          className={INPUT_CLASS}
                        >
                          <option value="">None</option>
                          {ALL_POSITIONS.filter((pos) => pos !== selectedPlayer.position).map((pos) => (
                            <option key={pos} value={pos}>{pos}</option>
                          ))}
                        </select>
                      </label>

                      <label className="text-[var(--tl-text-muted)] col-span-2">
                        Role
                        <select
                          value={selectedPlayer.preferredRole}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { preferredRole: e.target.value as PlayerRole })}
                          className={INPUT_CLASS}
                        >
                          {(POSITION_ALLOWED_ROLES[selectedPlayer.position] ?? [selectedPlayer.preferredRole]).map((role) => (
                            <option key={role} value={role}>{role}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Preferred Foot
                        <select
                          value={selectedPlayer.preferredFoot ?? 'Right'}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { preferredFoot: e.target.value as 'Left' | 'Right' | 'Both' })}
                          className={INPUT_CLASS}
                        >
                          <option value="Right">Right</option>
                          <option value="Left">Left</option>
                          <option value="Both">Both (Two-Footed)</option>
                        </select>
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Weak Foot (1–5★)
                        <select
                          value={selectedPlayer.weakFoot ?? 3}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { weakFoot: clampInt(e.target.value, 1, 5) as 1 | 2 | 3 | 4 | 5 })}
                          className={INPUT_CLASS}
                        >
                          {[1, 2, 3, 4, 5].map((star) => (
                            <option key={star} value={star}>{'★'.repeat(star)} ({star})</option>
                          ))}
                        </select>
                      </label>

                      <label className="text-[var(--tl-text-muted)]">
                        Age
                        <input
                          type="number"
                          min={15}
                          max={45}
                          value={selectedPlayer.age}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { age: clampInt(e.target.value, 15, 45) })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Shirt #
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={selectedPlayer.shirtNumber ?? 0}
                          placeholder="Auto"
                          onChange={(e) => {
                            const raw = parseInt(e.target.value, 10);
                            onUpdatePlayer(selectedPlayer.id, {
                              shirtNumber: Number.isNaN(raw) || raw <= 0 ? undefined : Math.max(1, Math.min(99, raw)),
                            });
                          }}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Overall (40–99)
                        <input
                          type="number"
                          min={40}
                          max={99}
                          value={selectedPlayer.overall}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { overall: clampInt(e.target.value, 40, 99) })}
                          className={`${INPUT_CLASS} font-mono font-semibold text-[var(--tl-accent-text)]`}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Potential (40–99)
                        <input
                          type="number"
                          min={40}
                          max={99}
                          value={selectedPlayer.potential}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { potential: clampInt(e.target.value, 40, 99) })}
                          className={`${INPUT_CLASS} font-mono font-semibold text-sky-400`}
                        />
                      </label>

                      <label className="text-[var(--tl-text-muted)]">
                        Market Value (€M)
                        <input
                          type="number"
                          step="0.5"
                          min={0.1}
                          value={selectedPlayer.marketValue}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { marketValue: Math.max(0.1, parseFloat(e.target.value) || 0.1) })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Wage (€k/wk)
                        <input
                          type="number"
                          min={1}
                          value={selectedPlayer.wage}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { wage: clampInt(e.target.value, 1, 1000) })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Contract (Yrs)
                        <input
                          type="number"
                          min={0}
                          max={8}
                          value={selectedPlayer.contractYears}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { contractYears: clampInt(e.target.value, 0, 8) })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Scout Intel %
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={selectedPlayer.scoutProgress}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { scoutProgress: clampInt(e.target.value, 0, 100) })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>

                      <label className="text-[var(--tl-text-muted)]">
                        Morale (0–100)
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={selectedPlayer.morale}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { morale: clampInt(e.target.value, 0, 100) })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Fitness (0–100)
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={selectedPlayer.fitness}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { fitness: clampInt(e.target.value, 0, 100) })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Sharpness (0–100)
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={selectedPlayer.sharpness ?? 80}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { sharpness: clampInt(e.target.value, 0, 100) })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                      <label className="text-[var(--tl-text-muted)]">
                        Suspension (Matches)
                        <input
                          type="number"
                          min={0}
                          max={10}
                          value={selectedPlayer.suspendedMatches ?? 0}
                          onChange={(e) => onUpdatePlayer(selectedPlayer.id, { suspendedMatches: clampInt(e.target.value, 0, 10) })}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                    </div>

                    {/* Transfer Club Selector + Status Flags */}
                    <div className={`${CARD_CLASS} grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs`}>
                      <label className="text-[var(--tl-text-muted)]">
                        Instant Move Club (Free Transfer)
                        <select
                          value={selectedPlayer.clubId ?? 'free-agent'}
                          onChange={(e) => onMovePlayerToClub(selectedPlayer.id, e.target.value === 'free-agent' ? null : e.target.value)}
                          className={INPUT_CLASS}
                        >
                          <option value="free-agent">Free Agent</option>
                          {state.clubs.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </label>
                      <div className="flex flex-wrap items-end gap-4 pb-1">
                        <label className="flex items-center gap-2 text-[var(--tl-text-secondary)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedPlayer.isBreakout}
                            onChange={(e) => onUpdatePlayer(selectedPlayer.id, { isBreakout: e.target.checked, breakoutSeason: e.target.checked ? state.season : null })}
                            className="accent-[var(--tl-accent)]"
                          />
                          Breakout Status
                        </label>
                        <label className="flex items-center gap-2 text-[var(--tl-text-secondary)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedPlayer.transferListed}
                            onChange={(e) => onUpdatePlayer(selectedPlayer.id, { transferListed: e.target.checked })}
                            className="accent-amber-500"
                          />
                          Transfer Listed
                        </label>
                        {selectedPlayer.isYouthProspect && (
                          <button
                            onClick={() => onUpdatePlayer(selectedPlayer.id, { isYouthProspect: false })}
                            className="rounded border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[11px] text-sky-400 hover:bg-sky-500/20"
                          >
                            Promote to Senior
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Full 31+ Attribute Editor (Tabbed & Collapsible) */}
                    <div className={`${CARD_CLASS} space-y-3`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setAttrsExpanded((v) => !v)}
                          className="flex items-center gap-2 text-left"
                        >
                          <span className="text-xs font-semibold text-[var(--tl-text)]">
                            Full {selectedPlayer.position === 'GK' ? '37' : '31'} Attribute Editor
                          </span>
                          {overrideCount > 0 && (
                            <span className="rounded border border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--tl-accent-text)]">
                              {overrideCount} custom
                            </span>
                          )}
                          {attrsExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5 text-[var(--tl-text-muted)]" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-[var(--tl-text-muted)]" />
                          )}
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRecalcOvr(selectedPlayer)}
                            className={`flex items-center gap-1 ${BTN_ACCENT_SOFT}`}
                            title="Recalculate player OVR using position weights from the 31+ detailed attributes"
                          >
                            <Calculator className="h-3 w-3" />
                            Auto-Recalc OVR
                          </button>
                          {overrideCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onUpdatePlayerDetailedAttributes) {
                                  onUpdatePlayerDetailedAttributes(selectedPlayer.id, null);
                                } else {
                                  onUpdatePlayer(selectedPlayer.id, { detailedAttributeOverrides: undefined });
                                }
                              }}
                              className={`flex items-center gap-1 ${BTN_GHOST}`}
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reset Custom
                            </button>
                          )}
                        </div>
                      </div>

                      {attrsExpanded && (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tl-border)] pb-2.5">
                            <div className="flex flex-wrap gap-1.5">
                              {(
                                [
                                  { id: 'technical', label: `Technical (${DETAILED_ATTR_GROUP_DEFS.technical.length})` },
                                  { id: 'mental', label: `Mental (${DETAILED_ATTR_GROUP_DEFS.mental.length})` },
                                  { id: 'physical', label: `Physical (${DETAILED_ATTR_GROUP_DEFS.physical.length})` },
                                  ...(selectedPlayer.position === 'GK'
                                    ? [{ id: 'goalkeeping' as const, label: `Goalkeeping (${DETAILED_ATTR_GROUP_DEFS.goalkeeping.length})` }]
                                    : []),
                                ] as Array<{ id: AttrGroupKey; label: string }>
                              ).map((g) => (
                                <button
                                  key={g.id}
                                  type="button"
                                  onClick={() => setAttrGroup(g.id)}
                                  className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                    attrGroup === g.id
                                      ? 'border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                                      : 'border-[var(--tl-border)] bg-[var(--tl-elevated)] text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]'
                                  }`}
                                >
                                  {g.label}
                                </button>
                              ))}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => adjustAttrGroup(selectedPlayer, attrGroup, -5)}
                                className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-rose-400 hover:bg-rose-500/20"
                              >
                                -5 Group
                              </button>
                              <button
                                type="button"
                                onClick={() => adjustAttrGroup(selectedPlayer, attrGroup, 5)}
                                className={BTN_ACCENT_SOFT}
                              >
                                +5 Group
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-2.5">
                            {DETAILED_ATTR_GROUP_DEFS[attrGroup].map(({ key, label }) => {
                              const rawVal = (selectedDetailedMap as unknown as Record<string, number>)[key] ?? selectedPlayer.overall;
                              const isCustom = selectedPlayer.detailedAttributeOverrides?.[key] !== undefined;
                              return (
                                <div key={key} className="space-y-1">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className={isCustom ? 'font-medium text-[var(--tl-text)]' : 'text-[var(--tl-text-muted)]'}>
                                      {label}
                                      {isCustom && <span className="ml-1 text-[9px] text-[var(--tl-accent-text)]">•</span>}
                                    </span>
                                    <span className={`font-mono font-semibold tabular-nums ${getAttrValueClass(rawVal)}`}>
                                      {rawVal}
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={1}
                                    max={99}
                                    value={rawVal}
                                    onChange={(e) => applyDetailedChange(selectedPlayer, key, parseInt(e.target.value, 10))}
                                    className="w-full h-1.5 cursor-pointer accent-[var(--tl-accent)]"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Personality Editor (26 Personalities with live gameplay impact preview) */}
                    <div className={`${CARD_CLASS} space-y-2.5 text-xs`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--tl-text)]">
                          Personality ({ALL_PERSONALITIES.length} options)
                        </span>
                        {selectedPlayer.personality && PLAYER_PERSONALITIES[selectedPlayer.personality] && (
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                              PLAYER_PERSONALITIES[selectedPlayer.personality].badge
                            }`}
                          >
                            {PLAYER_PERSONALITIES[selectedPlayer.personality].category} · {selectedPlayer.personality}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                        <select
                          value={selectedPlayer.personality ?? 'Balanced'}
                          onChange={(e) =>
                            onUpdatePlayer(selectedPlayer.id, { personality: e.target.value as PlayerPersonality })
                          }
                          className={INPUT_CLASS}
                        >
                          {(['Elite', 'Steady', 'Fiery', 'Low-Drive'] as const).map((cat) => (
                            <optgroup key={cat} label={cat}>
                              {ALL_PERSONALITIES.filter((pid) => PLAYER_PERSONALITIES[pid].category === cat).map((pid) => (
                                <option key={pid} value={pid}>{pid}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                        {(() => {
                          const pDef =
                            PLAYER_PERSONALITIES[selectedPlayer.personality ?? 'Balanced'] ??
                            PLAYER_PERSONALITIES.Balanced;
                          const xpPct = Math.round((pDef.trainingMult - 1) * 100);
                          const wagePct = Math.round((pDef.contractDemandMult - 1) * 100);
                          return (
                            <div className="space-y-1 text-[11px] text-[var(--tl-text-muted)]">
                              <p className="leading-snug text-[var(--tl-text-secondary)]">{pDef.description}</p>
                              <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10px]">
                                <span className={xpPct >= 0 ? 'text-[var(--tl-accent-text)]' : 'text-rose-400'}>
                                  XP {xpPct >= 0 ? `+${xpPct}%` : `${xpPct}%`}
                                </span>
                                <span className={pDef.potentialCapDelta >= 0 ? 'text-sky-400' : 'text-amber-400'}>
                                  Pot Cap {pDef.potentialCapDelta >= 0 ? `+${pDef.potentialCapDelta}` : pDef.potentialCapDelta}
                                </span>
                                <span className={wagePct > 5 ? 'text-amber-400' : 'text-[var(--tl-text-secondary)]'}>
                                  Wage {wagePct >= 0 ? `+${wagePct}%` : `${wagePct}%`}
                                </span>
                                <span className={pDef.falloutChance >= 0.45 ? 'text-rose-400' : 'text-[var(--tl-text-muted)]'}>
                                  Fallout {Math.round(pDef.falloutChance * 100)}%
                                </span>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Traits (All 31) */}
                    <div className={`${CARD_CLASS} space-y-2.5`}>
                      <div className="text-xs font-semibold text-[var(--tl-text)]">
                        Player Traits ({ALL_TRAITS.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_TRAITS.map((trait) => {
                          const active = selectedPlayer.traits.includes(trait);
                          const def = PLAYER_TRAITS[trait];
                          return (
                            <button
                              key={trait}
                              title={def ? `${def.category}: ${def.shortEffect}` : trait}
                              onClick={() => toggleTrait(selectedPlayer, trait)}
                              className={`rounded border px-2.5 py-1 text-[11px] transition-colors ${
                                active
                                  ? 'border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                                  : 'border-[var(--tl-border)] bg-[var(--tl-elevated)] text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]'
                              }`}
                            >
                              {trait}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Injury & Suspension Control + Season Stats */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className={`${CARD_CLASS} space-y-3 text-xs`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--tl-text)]">Injury &amp; Discipline Control</span>
                          <div className="flex items-center gap-2">
                            {selectedPlayer.injury && (
                              <button
                                onClick={() => onUpdatePlayer(selectedPlayer.id, { injury: null })}
                                className="text-[var(--tl-accent-text)] hover:underline text-[11px]"
                              >
                                Heal Now
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onUpdatePlayer(selectedPlayer.id, { suspendedMatches: 0, yellowAccumulator: 0 });
                                onShowToast?.(`Cleared suspensions & yellow cards for ${selectedPlayer.name}`, 'emerald');
                              }}
                              className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
                                (selectedPlayer.suspendedMatches ?? 0) > 0 || (selectedPlayer.yellowAccumulator ?? 0) > 0
                                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-400 hover:bg-amber-500/25'
                                  : 'border-[var(--tl-border)] bg-[var(--tl-elevated)] text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]'
                              }`}
                            >
                              <ShieldCheck className="h-3 w-3" />
                              Clear Suspension / Ban
                            </button>
                          </div>
                        </div>
                        <div className="text-[11px] text-[var(--tl-text-muted)]">
                          Fitness:{' '}
                          {selectedPlayer.injury ? (
                            <span className="text-rose-400">
                              {selectedPlayer.injury.type} ({selectedPlayer.injury.weeksRemaining}w left)
                            </span>
                          ) : (
                            <span className="text-[var(--tl-accent-text)]">Fit &amp; Available</span>
                          )}
                          {' · '}
                          Discipline:{' '}
                          {(selectedPlayer.suspendedMatches ?? 0) > 0 ? (
                            <span className="text-amber-400">Banned {selectedPlayer.suspendedMatches}m</span>
                          ) : (
                            <span>{selectedPlayer.yellowAccumulator ?? 0} YC</span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={injType}
                            onChange={(e) => setInjType(e.target.value)}
                            className="rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2 py-1 text-[var(--tl-text)]"
                            placeholder="Injury type"
                          />
                          <div className="flex gap-1.5">
                            <input
                              type="number"
                              min={1}
                              max={30}
                              value={injWeeks}
                              onChange={(e) => setInjWeeks(clampInt(e.target.value, 1, 30))}
                              className="w-14 rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2 py-1 font-mono text-[var(--tl-text)]"
                            />
                            <select
                              value={injSeverity}
                              onChange={(e) => setInjSeverity(e.target.value as 'Minor' | 'Moderate' | 'Major')}
                              className="flex-1 rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-1.5 py-1 text-[var(--tl-text)]"
                            >
                              <option value="Minor">Minor</option>
                              <option value="Moderate">Mod</option>
                              <option value="Major">Major</option>
                            </select>
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            onUpdatePlayer(selectedPlayer.id, {
                              injury: { type: injType.trim() || 'Knock', weeksRemaining: injWeeks, severity: injSeverity },
                            })
                          }
                          className="w-full rounded border border-rose-500/40 bg-rose-500/10 py-1.5 text-[11px] font-medium text-rose-400 hover:bg-rose-500/20"
                        >
                          Apply Injury
                        </button>
                      </div>

                      <div className={`${CARD_CLASS} space-y-2.5 text-xs`}>
                        <div className="font-semibold text-[var(--tl-text)]">Season Stats</div>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              ['appearances', 'Apps'],
                              ['goals', 'Goals'],
                              ['assists', 'Assists'],
                              ['cleanSheets', 'CS'],
                              ['yellowCards', 'YC'],
                              ['redCards', 'RC'],
                            ] as const
                          ).map(([k, lbl]) => (
                            <label key={k} className="text-[var(--tl-text-muted)]">
                              {lbl}
                              <input
                                type="number"
                                min={0}
                                value={selectedPlayer.stats[k]}
                                onChange={(e) =>
                                  onUpdatePlayer(selectedPlayer.id, {
                                    stats: { ...selectedPlayer.stats, [k]: clampInt(e.target.value, 0, 500) },
                                  })
                                }
                                className="mt-0.5 w-full rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2 py-1 font-mono text-[var(--tl-text)]"
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Youth Dev Focus if academy prospect */}
                    {selectedPlayer.isYouthProspect && (
                      <div className="rounded-md border border-sky-500/30 bg-sky-500/5 p-3.5 grid grid-cols-2 gap-3 text-xs">
                        <label className="text-[var(--tl-text-secondary)]">
                          Development Focus
                          <select
                            value={selectedPlayer.developmentFocus ?? 'Balanced'}
                            onChange={(e) => onUpdatePlayer(selectedPlayer.id, { developmentFocus: e.target.value as DevelopmentFocus })}
                            className={INPUT_CLASS}
                          >
                            {DEV_FOCUSES.map((f) => (
                              <option key={f} value={f}>{f}</option>
                            ))}
                          </select>
                        </label>
                        <label className="text-[var(--tl-text-secondary)]">
                          XP Progress (0–100)
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={selectedPlayer.xpProgress ?? 0}
                            onChange={(e) => onUpdatePlayer(selectedPlayer.id, { xpProgress: clampInt(e.target.value, 0, 100) })}
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </label>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-20 text-center text-xs text-[var(--tl-text-muted)]">Select a player from the left to edit live.</div>
                )}
              </div>
            </div>
          )}

          {tab === 'clubs' && (
            <div className="h-full overflow-y-auto p-5 space-y-6">
              {/* Your Club Direct Financial Controls */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">My Club Finances &amp; Board ({userClub.name})</h3>
                    <p className="text-xs text-[var(--tl-text-muted)]">
                      Cash {formatCurrency(state.cashBalance)} · Transfer {formatCurrency(state.transferBudget)} · Wage Cap {formatWage(state.wageBudget)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() =>
                        onUpdateUserFinances({
                          cashBalance: Number((state.cashBalance + 250).toFixed(2)),
                          transferBudget: Number((state.transferBudget + 250).toFixed(2)),
                          wageBudget: state.wageBudget + 1500,
                        })
                      }
                      className={BTN_ACCENT_SOFT}
                    >
                      Sugar Daddy (+€250M)
                    </button>
                    <button
                      onClick={() =>
                        onUpdateUserFinances({
                          cashBalance: Number((state.cashBalance + 50).toFixed(2)),
                          transferBudget: Number((state.transferBudget + 50).toFixed(2)),
                        })
                      }
                      className={BTN_GHOST}
                    >
                      +€50M Cash &amp; Budget
                    </button>
                    <button
                      onClick={() => onUpdateUserFinances({ boardConfidence: 100, fanSupport: 100, squadMorale: 100 })}
                      className="rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-400 hover:bg-amber-500/20"
                    >
                      100% Board &amp; Fans
                    </button>
                    <button
                      onClick={() => onUpdateUserFinances({ transferWindowOpen: !state.transferWindowOpen })}
                      className="rounded border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-400 hover:bg-sky-500/20"
                    >
                      Window: {state.transferWindowOpen ? 'OPEN' : 'CLOSED'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                  <label className="text-[var(--tl-text-muted)]">
                    Cash Balance (€M)
                    <input
                      type="number"
                      step="1"
                      value={state.cashBalance}
                      onChange={(e) => onUpdateUserFinances({ cashBalance: parseFloat(e.target.value) || 0 })}
                      className={`${INPUT_CLASS} font-mono text-[var(--tl-accent-text)]`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Transfer Budget (€M)
                    <input
                      type="number"
                      step="1"
                      value={state.transferBudget}
                      onChange={(e) => onUpdateUserFinances({ transferBudget: parseFloat(e.target.value) || 0 })}
                      className={`${INPUT_CLASS} font-mono text-[var(--tl-accent-text)]`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Wage Budget (€k/wk)
                    <input
                      type="number"
                      step="25"
                      value={state.wageBudget}
                      onChange={(e) => onUpdateUserFinances({ wageBudget: Math.max(50, parseInt(e.target.value, 10) || 50) })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Board Confidence
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={state.boardConfidence}
                      onChange={(e) => onUpdateUserFinances({ boardConfidence: clampInt(e.target.value, 0, 100) })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Fan Support
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={state.fanSupport}
                      onChange={(e) => onUpdateUserFinances({ fanSupport: clampInt(e.target.value, 0, 100) })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Squad Morale
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={state.squadMorale}
                      onChange={(e) => onUpdateUserFinances({ squadMorale: clampInt(e.target.value, 0, 100) })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                </div>
              </div>

              {/* Edit Any Club in the League */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <ClubCrest club={activeClub} size="md" />
                    <div>
                      <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">Edit Any Club &amp; Standings</h3>
                      <p className="text-xs text-[var(--tl-text-muted)]">Inspect or alter reputation, kit colors, strength, stadium, and table points</p>
                    </div>
                  </div>
                  <select
                    value={selectedClubId}
                    onChange={(e) => setSelectedClubId(e.target.value)}
                    className="rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-3 py-1.5 text-xs text-[var(--tl-text)]"
                  >
                    {state.clubs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.points} pts)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <label className="text-[var(--tl-text-muted)] col-span-2">
                    Club Name
                    <input
                      value={activeClub.name}
                      onChange={(e) => onUpdateClub(activeClub.id, { name: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Reputation (40–99) · {getReputationTier(activeClub.reputation)}
                    <input
                      type="number"
                      min={40}
                      max={99}
                      value={activeClub.reputation}
                      onChange={(e) => onUpdateClub(activeClub.id, { reputation: clampInt(e.target.value, 40, 99) })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    AI Strength (50–95)
                    <input
                      type="number"
                      min={50}
                      max={95}
                      value={activeClub.strength}
                      onChange={(e) => onUpdateClub(activeClub.id, { strength: clampInt(e.target.value, 50, 95) })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>

                  <label className="text-[var(--tl-text-muted)] col-span-2">
                    Stadium Name
                    <input
                      value={activeClub.stadiumName}
                      onChange={(e) => onUpdateClub(activeClub.id, { stadiumName: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Capacity
                    <input
                      type="number"
                      step="1000"
                      min={5000}
                      max={120000}
                      value={activeClub.stadiumCapacity}
                      onChange={(e) => onUpdateClub(activeClub.id, { stadiumCapacity: clampInt(e.target.value, 5000, 120000) })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Club Budget (€M)
                    <input
                      type="number"
                      step="1"
                      value={activeClub.budget}
                      onChange={(e) => onUpdateClub(activeClub.id, { budget: Math.max(0, parseFloat(e.target.value) || 0) })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                </div>

                {/* Club Identity Colors */}
                <div className="border-t border-[var(--tl-border)] pt-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--tl-text-secondary)]">
                    <Palette className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />
                    Kit &amp; Identity Colors
                    {activeClub.id === state.userClubId && (
                      <span className="text-[10px] font-normal text-[var(--tl-text-muted)]">
                        (Immediately updates the Club Identity dynamic skin)
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="text-[var(--tl-text-muted)]">
                      Primary Color
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          type="color"
                          value={safeHex(activeClub.primaryColor, '#10b981')}
                          onChange={(e) => onUpdateClub(activeClub.id, { primaryColor: e.target.value })}
                          className="h-8 w-10 cursor-pointer rounded border border-[var(--tl-border-strong)] bg-transparent p-0.5"
                        />
                        <input
                          value={activeClub.primaryColor}
                          onChange={(e) => onUpdateClub(activeClub.id, { primaryColor: e.target.value })}
                          className="flex-1 rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 font-mono text-[var(--tl-text)]"
                          placeholder="#10b981"
                        />
                      </div>
                    </label>
                    <label className="text-[var(--tl-text-muted)]">
                      Secondary Color
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          type="color"
                          value={safeHex(activeClub.secondaryColor, '#0f172a')}
                          onChange={(e) => onUpdateClub(activeClub.id, { secondaryColor: e.target.value })}
                          className="h-8 w-10 cursor-pointer rounded border border-[var(--tl-border-strong)] bg-transparent p-0.5"
                        />
                        <input
                          value={activeClub.secondaryColor}
                          onChange={(e) => onUpdateClub(activeClub.id, { secondaryColor: e.target.value })}
                          className="flex-1 rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 font-mono text-[var(--tl-text)]"
                          placeholder="#0f172a"
                        />
                      </div>
                    </label>
                  </div>
                </div>

                {/* League Table Override */}
                <div className="border-t border-[var(--tl-border)] pt-4">
                  <div className="text-[11px] font-semibold text-[var(--tl-text-secondary)] mb-2">League Table Record</div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-xs">
                    {(
                      [
                        ['played', 'P'],
                        ['won', 'W'],
                        ['drawn', 'D'],
                        ['lost', 'L'],
                        ['goalsFor', 'GF'],
                        ['goalsAgainst', 'GA'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <label key={k} className="text-[var(--tl-text-muted)]">
                        {lbl}
                        <input
                          type="number"
                          min={0}
                          value={activeClub[k]}
                          onChange={(e) => {
                            const val = clampInt(e.target.value, 0, 200);
                            const next = { ...activeClub, [k]: val };
                            const nextPts = next.won * 3 + next.drawn;
                            onUpdateClub(activeClub.id, { [k]: val, points: nextPts });
                          }}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'facilities' && (
            <div className="h-full overflow-y-auto p-5 space-y-6">
              {/* Facilities */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">Club Facilities &amp; Construction</h3>
                    <p className="text-xs text-[var(--tl-text-muted)]">Instantly adjust training, academy, medical, stadium, or commercial tiers</p>
                  </div>
                  <div className="flex gap-2">
                    {state.activeConstruction && (
                      <button
                        onClick={onCompleteConstruction}
                        className="rounded border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs text-sky-400 hover:bg-sky-500/20"
                      >
                        Finish Active Build Now
                      </button>
                    )}
                    <button
                      onClick={() => (Object.keys(state.facilities) as FacilityKey[]).forEach((k) => onSetFacilityLevel(k, 5))}
                      className={BTN_ACCENT_SOFT}
                    >
                      Max All (Level 5)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(Object.keys(state.facilities) as FacilityKey[]).map((key) => {
                    const f = state.facilities[key];
                    return (
                      <div key={key} className="rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[var(--tl-text)]">{f.name}</span>
                          <span className="font-mono text-[var(--tl-accent-text)] tabular-nums">Lvl {f.level}/{f.maxLevel}</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={f.maxLevel}
                          value={f.level}
                          onChange={(e) => onSetFacilityLevel(key, parseInt(e.target.value, 10))}
                          className="w-full accent-[var(--tl-accent)] cursor-pointer"
                        />
                        <div className="text-[11px] text-[var(--tl-text-muted)]">{f.benefitLabel}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bulk Squad & Academy Shortcuts */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">Mass Squad &amp; Academy Actions</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
                  <button onClick={() => onBulkAction('heal-user')} className={`${BTN_GHOST} py-2.5`}>
                    Heal My Squad
                  </button>
                  <button onClick={() => onBulkAction('max-fitness-user')} className={`${BTN_GHOST} py-2.5`}>
                    100% Fitness &amp; Sharp
                  </button>
                  <button onClick={() => onBulkAction('max-morale-user')} className={`${BTN_GHOST} py-2.5`}>
                    100% Squad Morale
                  </button>
                  <button
                    onClick={() => onBulkAction('youth-boost')}
                    className="rounded border border-sky-500/40 bg-sky-500/10 px-3 py-2.5 text-sky-400 hover:bg-sky-500/20"
                  >
                    Boost Academy (+6)
                  </button>
                  <button onClick={() => onBulkAction('clear-bids')} className={`${BTN_GHOST} py-2.5`}>
                    Clear Pending Bids
                  </button>
                </div>
              </div>

              {/* Wonderkid Generator */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <div>
                  <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">Inject Youth Academy Wonderkid</h3>
                  <p className="text-xs text-[var(--tl-text-muted)]">Spawn a custom prospect straight into your academy pipeline</p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs items-end">
                  <label className="text-[var(--tl-text-muted)] col-span-2">
                    Name (optional)
                    <input
                      value={wkName}
                      onChange={(e) => setWkName(e.target.value)}
                      placeholder="Auto-generate if empty"
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Position
                    <select value={wkPos} onChange={(e) => setWkPos(e.target.value as Position)} className={INPUT_CLASS}>
                      {ALL_POSITIONS.map((pos) => (
                        <option key={pos} value={pos}>{pos}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Age
                    <input
                      type="number"
                      min={15}
                      max={20}
                      value={wkAge}
                      onChange={(e) => setWkAge(clampInt(e.target.value, 15, 20))}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    OVR / POT
                    <div className="mt-1 flex gap-1">
                      <input
                        type="number"
                        min={55}
                        max={88}
                        value={wkOvr}
                        onChange={(e) => setWkOvr(clampInt(e.target.value, 55, 88))}
                        className="w-1/2 rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2 py-1.5 font-mono text-[var(--tl-accent-text)]"
                      />
                      <input
                        type="number"
                        min={75}
                        max={99}
                        value={wkPot}
                        onChange={(e) => setWkPot(clampInt(e.target.value, 75, 99))}
                        className="w-1/2 rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2 py-1.5 font-mono text-sky-400"
                      />
                    </div>
                  </label>
                  <button
                    onClick={() => {
                      onCreateWonderkid({
                        name: wkName.trim() || undefined,
                        position: wkPos,
                        age: wkAge,
                        overall: wkOvr,
                        potential: Math.max(wkOvr, wkPot),
                      });
                      setWkName('');
                    }}
                    className={`${BTN_ACCENT_SOLID} whitespace-nowrap`}
                  >
                    + Add Prospect
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'staff' && (
            <div className="h-full overflow-y-auto p-5 space-y-6">
              {/* Club Staff (All 11 Roles) */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">
                      Club Staff ({ALL_STAFF_ROLES.length} Roles)
                    </h3>
                    <p className="text-xs text-[var(--tl-text-muted)]">
                      Changes recalculate live training, medical, fatigue, youth intake, and scouting bonuses instantly
                    </p>
                  </div>
                  <button type="button" onClick={() => onMaxAllStaff?.()} className={BTN_ACCENT_SOFT}>
                    Max All Staff (95)
                  </button>
                </div>

                {/* Live computeClubStaffEffects readout */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-[11px] font-mono tabular-nums">
                  <div className="rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2.5 py-2">
                    <div className="text-[10px] text-[var(--tl-text-muted)]">Cohesion</div>
                    <div className="font-semibold text-[var(--tl-accent-text)]">
                      {Math.round(staffFx.trainingCohesionMult * 100)}%
                    </div>
                  </div>
                  <div className="rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2.5 py-2">
                    <div className="text-[10px] text-[var(--tl-text-muted)]">GK XP</div>
                    <div className="font-semibold text-sky-400">{Math.round(staffFx.gkXpMult * 100)}%</div>
                  </div>
                  <div className="rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2.5 py-2">
                    <div className="text-[10px] text-[var(--tl-text-muted)]">Injury Risk</div>
                    <div className="font-semibold text-[var(--tl-text)]">{Math.round(staffFx.combinedMatchInjuryMult * 100)}%</div>
                  </div>
                  <div className="rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2.5 py-2">
                    <div className="text-[10px] text-[var(--tl-text-muted)]">Rehab Edge</div>
                    <div className="font-semibold text-[var(--tl-accent-text)]">
                      +{Math.round(staffFx.rehabExtraWeekChance * 100)}%
                    </div>
                  </div>
                  <div className="rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2.5 py-2">
                    <div className="text-[10px] text-[var(--tl-text-muted)]">Youth Intake</div>
                    <div className="font-semibold text-sky-400">+{staffFx.youthIntakeOvrBonus} OVR</div>
                  </div>
                  <div className="rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2.5 py-2">
                    <div className="text-[10px] text-[var(--tl-text-muted)]">Scout Speed</div>
                    <div className="font-semibold text-[var(--tl-text)]">
                      {Math.round(staffFx.scoutSpeedMult * 100)}%
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {clubCoaches.map((coach) => {
                    const meta = STAFF_ROLE_META[coach.role];
                    const specialties = SPECIALTIES_BY_ROLE[coach.role] ?? [coach.specialty];
                    return (
                      <div key={coach.id} className="rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] p-3 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--tl-text)] truncate">
                              {coach.name}
                            </div>
                            <div className="text-[10px] text-[var(--tl-text-muted)]">
                              {coach.role} · {meta?.department}
                            </div>
                          </div>
                          <span className="shrink-0 rounded border border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--tl-accent-text)]">
                            {coach.rating}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <div className="sm:col-span-5">
                            <div className="flex justify-between text-[10px] text-[var(--tl-text-muted)]">
                              <span>Rating (40–99)</span>
                              <span className="font-mono">{coach.rating}</span>
                            </div>
                            <input
                              type="range"
                              min={40}
                              max={99}
                              value={coach.rating}
                              onChange={(e) => {
                                const rating = clampInt(e.target.value, 40, 99);
                                onUpdateCoach?.(coach.id, {
                                  rating,
                                  youthBoost:
                                    coach.role === 'Head of Youth Dev' || coach.role === 'U21 Coach'
                                      ? Math.min(15, Math.max(0, Math.round((rating - 50) * 0.34)))
                                      : coach.youthBoost,
                                });
                              }}
                              className="w-full h-1.5 cursor-pointer accent-[var(--tl-accent)]"
                            />
                          </div>
                          <label className="sm:col-span-4 text-[10px] text-[var(--tl-text-muted)]">
                            Specialty
                            <select
                              value={coach.specialty}
                              onChange={(e) => onUpdateCoach?.(coach.id, { specialty: e.target.value })}
                              className="mt-0.5 w-full rounded border border-[var(--tl-border-strong)] bg-[var(--tl-surface)] px-1.5 py-1 text-[11px] text-[var(--tl-text)]"
                            >
                              {!specialties.includes(coach.specialty) && (
                                <option value={coach.specialty}>{coach.specialty}</option>
                              )}
                              {specialties.map((sp) => (
                                <option key={sp} value={sp}>{sp}</option>
                              ))}
                            </select>
                          </label>
                          <label className="sm:col-span-3 text-[10px] text-[var(--tl-text-muted)]">
                            Wage (€k/wk)
                            <input
                              type="number"
                              min={1}
                              max={250}
                              value={coach.wage ?? computeStaffWeeklyWage(coach.role, coach.rating)}
                              onChange={(e) => onUpdateCoach?.(coach.id, { wage: clampInt(e.target.value, 1, 250) })}
                              className="mt-0.5 w-full rounded border border-[var(--tl-border-strong)] bg-[var(--tl-surface)] px-2 py-1 font-mono text-[11px] text-[var(--tl-text)]"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Scouts */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Compass className="h-4 w-4 text-[var(--tl-accent-text)]" />
                    <div>
                      <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">
                        Active Scouts ({state.scouts.length})
                      </h3>
                      <p className="text-xs text-[var(--tl-text-muted)]">Edit Judging Ability (JA), Judging Potential (JP), and scouting region</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => onMaxAllScouts?.()} className={BTN_ACCENT_SOFT}>
                    Max All Scouts (95/95)
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {state.scouts.map((sc) => (
                    <div key={sc.id} className="rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-[var(--tl-text)] truncate">{sc.name}</div>
                        <span className="font-mono text-[11px] text-[var(--tl-accent-text)]">
                          {sc.judgingAbility}/{sc.judgingPotential}
                        </span>
                      </div>
                      <label className="block text-[10px] text-[var(--tl-text-muted)]">
                        Region
                        <select
                          value={sc.region}
                          onChange={(e) => onUpdateScout?.(sc.id, { region: e.target.value as ScoutRegion })}
                          className="mt-0.5 w-full rounded border border-[var(--tl-border-strong)] bg-[var(--tl-surface)] px-2 py-1 text-[11px] text-[var(--tl-text)]"
                        >
                          {ALL_SCOUT_REGIONS.map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[10px] text-[var(--tl-text-muted)]">
                            <span>JA</span>
                            <span className="font-mono">{sc.judgingAbility}</span>
                          </div>
                          <input
                            type="range"
                            min={40}
                            max={99}
                            value={sc.judgingAbility}
                            onChange={(e) => onUpdateScout?.(sc.id, { judgingAbility: clampInt(e.target.value, 40, 99) })}
                            className="w-full h-1.5 cursor-pointer accent-[var(--tl-accent)]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-[var(--tl-text-muted)]">
                            <span>JP</span>
                            <span className="font-mono">{sc.judgingPotential}</span>
                          </div>
                          <input
                            type="range"
                            min={40}
                            max={99}
                            value={sc.judgingPotential}
                            onChange={(e) => onUpdateScout?.(sc.id, { judgingPotential: clampInt(e.target.value, 40, 99) })}
                            className="w-full h-1.5 cursor-pointer accent-[var(--tl-accent)]"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Manager Profile */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-[var(--tl-accent-text)]" />
                    <div>
                      <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">Manager Profile &amp; Playstyles</h3>
                      <p className="text-xs text-[var(--tl-text-muted)]">
                        Reputation Tier auto-syncs live ({mgrRepTier})
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateManagerProfile?.({
                          managerAttributeOverrides: {
                            attacking: 95,
                            defending: 95,
                            tactical: 95,
                            youthDev: 95,
                            manManagement: 95,
                            negotiation: 95,
                            scouting: 95,
                            discipline: 95,
                          },
                        })
                      }
                      className={BTN_ACCENT_SOFT}
                    >
                      Max Attrs (95)
                    </button>
                    {state.managerAttributeOverrides && (
                      <button
                        type="button"
                        onClick={() => onUpdateManagerProfile?.({ managerAttributeOverrides: null })}
                        className={BTN_GHOST}
                      >
                        Reset Dynamic
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <label className="text-[var(--tl-text-muted)]">
                    Manager Name
                    <input
                      value={state.managerName}
                      onChange={(e) => onUpdateManagerProfile?.({ managerName: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Nationality
                    <input
                      value={state.managerNationality ?? ''}
                      placeholder="England"
                      onChange={(e) => onUpdateManagerProfile?.({ managerNationality: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Reputation (30–99) · <span className="text-[var(--tl-accent-text)] font-semibold">{mgrRepTier}</span>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        type="range"
                        min={30}
                        max={99}
                        value={state.managerReputation ?? 34}
                        onChange={(e) => onUpdateManagerProfile?.({ managerReputation: clampInt(e.target.value, 30, 99) })}
                        className="flex-1 h-1.5 cursor-pointer accent-[var(--tl-accent)]"
                      />
                      <span className="w-8 text-right font-mono font-semibold text-[var(--tl-text)]">
                        {state.managerReputation ?? 34}
                      </span>
                    </div>
                  </label>
                </div>

                {/* Manager Attributes */}
                <div className="border-t border-[var(--tl-border)] pt-4 space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--tl-text-secondary)]">Manager Attributes (1–99)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-2.5">
                    {MANAGER_ATTR_KEYS.map(({ key, label }) => {
                      const val = managerIdentity.attributes[key];
                      const isOver = state.managerAttributeOverrides?.[key] !== undefined;
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className={isOver ? 'text-[var(--tl-text)] font-medium' : 'text-[var(--tl-text-muted)]'}>
                              {label}
                            </span>
                            <span className={`font-mono font-semibold tabular-nums ${getAttrValueClass(val)}`}>{val}</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={99}
                            value={val}
                            onChange={(e) =>
                              onUpdateManagerProfile?.({
                                managerAttributeOverrides: { [key]: clampInt(e.target.value, 1, 99) },
                              })
                            }
                            className="w-full h-1.5 cursor-pointer accent-[var(--tl-accent)]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Playstyle Trait Unlocks */}
                <div className="border-t border-[var(--tl-border)] pt-4 space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--tl-text-secondary)]">
                    Playstyle Trait Unlocks (Click to toggle)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {managerTraitProgress.map((item) => (
                      <button
                        key={item.trait}
                        type="button"
                        title={item.triggerHint}
                        onClick={() => {
                          const baseStats = state.userManagerStats ?? createDefaultManagerPlaystyleStats();
                          onUpdateManagerProfile?.({
                            userManagerStatsPatch: getTraitUnlockPatch(item.trait, baseStats, item.unlocked),
                          });
                        }}
                        className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          item.unlocked
                            ? 'border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                            : 'border-[var(--tl-border)] bg-[var(--tl-elevated)] text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]'
                        }`}
                      >
                        {item.unlocked ? '✓ ' : ''}{item.trait}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'world' && (
            <div className="h-full overflow-y-auto p-5 space-y-6">
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">Global Testing Tools</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <button
                    onClick={() => onBulkAction('heal-world')}
                    className="rounded border border-[var(--tl-border-strong)] bg-[var(--tl-elevated)] px-4 py-3 text-left hover:border-[var(--tl-accent-border)] transition"
                  >
                    <div className="font-semibold text-[var(--tl-text)]">Heal All World Injuries</div>
                    <div className="mt-0.5 text-[var(--tl-text-muted)]">Clears injury status across every club</div>
                  </button>
                  <button
                    onClick={() => onBulkAction('reveal-scouts')}
                    className="rounded border border-[var(--tl-border-strong)] bg-[var(--tl-elevated)] px-4 py-3 text-left hover:border-[var(--tl-accent-border)] transition"
                  >
                    <div className="font-semibold text-[var(--tl-text)]">Reveal All Scouting Reports</div>
                    <div className="mt-0.5 text-[var(--tl-text-muted)]">Unlocks 100% intel on every player worldwide</div>
                  </button>
                  <button
                    onClick={() => onUpdateUserFinances({ transferWindowOpen: !state.transferWindowOpen })}
                    className="rounded border border-[var(--tl-border-strong)] bg-[var(--tl-elevated)] px-4 py-3 text-left hover:border-[var(--tl-accent-border)] transition"
                  >
                    <div className="font-semibold text-[var(--tl-text)]">
                      Toggle Transfer Window ({state.transferWindowOpen ? 'Open' : 'Closed'})
                    </div>
                    <div className="mt-0.5 text-[var(--tl-text-muted)]">Force open or close bids anytime</div>
                  </button>
                </div>
              </div>

              {/* Gameplay Cheats */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <div>
                  <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">Squad Cheats &amp; Protections</h3>
                  <p className="text-xs text-[var(--tl-text-muted)]">Always-active toggles enforced every matchday and training week</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => onUpdateCheats?.({ permanentFitness: !state.liveEditorCheats?.permanentFitness })}
                    className={`rounded border px-4 py-3 text-left transition ${
                      state.liveEditorCheats?.permanentFitness
                        ? 'border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                        : 'border-[var(--tl-border-strong)] bg-[var(--tl-elevated)] text-[var(--tl-text-secondary)] hover:text-[var(--tl-text)]'
                    }`}
                  >
                    <div className="font-semibold">
                      Permanent Match Fitness: {state.liveEditorCheats?.permanentFitness ? 'ON' : 'OFF'}
                    </div>
                    <div className="mt-0.5 text-[11px] opacity-75">Locks squad fitness &amp; sharpness at 100%</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateCheats?.({ injuryImmunity: !state.liveEditorCheats?.injuryImmunity })}
                    className={`rounded border px-4 py-3 text-left transition ${
                      state.liveEditorCheats?.injuryImmunity
                        ? 'border-[var(--tl-accent-border)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                        : 'border-[var(--tl-border-strong)] bg-[var(--tl-elevated)] text-[var(--tl-text-secondary)] hover:text-[var(--tl-text)]'
                    }`}
                  >
                    <div className="font-semibold">
                      Injury Immunity: {state.liveEditorCheats?.injuryImmunity ? 'ON' : 'OFF'}
                    </div>
                    <div className="mt-0.5 text-[11px] opacity-75">Prevents &amp; clears all user squad injuries</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateCheats?.({ freezeAttributes: !state.liveEditorCheats?.freezeAttributes })}
                    className={`rounded border px-4 py-3 text-left transition ${
                      state.liveEditorCheats?.freezeAttributes
                        ? 'border-sky-500/60 bg-sky-500/15 text-sky-400'
                        : 'border-[var(--tl-border-strong)] bg-[var(--tl-elevated)] text-[var(--tl-text-secondary)] hover:text-[var(--tl-text)]'
                    }`}
                  >
                    <div className="font-semibold">
                      Freeze All Attributes: {state.liveEditorCheats?.freezeAttributes ? 'ON' : 'OFF'}
                    </div>
                    <div className="mt-0.5 text-[11px] opacity-75">Stops attribute decline &amp; aging changes</div>
                  </button>
                </div>
                {selectedPlayerId && (
                  <div className="flex items-center justify-between rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-3 py-2 text-xs">
                    <span className="text-[var(--tl-text-secondary)]">
                      Selected player: <strong className="text-[var(--tl-text)]">{state.players.find((p) => p.id === selectedPlayerId)?.name ?? selectedPlayerId}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onTogglePlayerFreeze?.(selectedPlayerId)}
                      className="rounded border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-400 hover:bg-sky-500/20"
                    >
                      {state.players.find((p) => p.id === selectedPlayerId)?.freezeAttributes ? 'Unfreeze Player' : 'Freeze Player Attrs'}
                    </button>
                  </div>
                )}
              </div>

              {/* Financial Fair Play (FFP) Live Editor */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">Financial Fair Play (FFP) Editor</h3>
                    <p className="text-xs text-[var(--tl-text-muted)]">
                      Override FFP compliance status, transfer embargo, squad cost ratio cap, or revenue bonuses
                    </p>
                  </div>
                  <button type="button" onClick={() => onUpdateFfp?.(undefined)} className={BTN_GHOST}>
                    Reset FFP Overrides
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  <label className="text-[var(--tl-text-muted)]">
                    Status Override
                    <select
                      value={state.ffpManualOverride?.statusOverride ?? ''}
                      onChange={(e) => onUpdateFfp?.({ statusOverride: (e.target.value || undefined) as FfpManualOverride['statusOverride'] })}
                      className={INPUT_CLASS}
                    >
                      <option value="">Auto</option>
                      <option value="Compliant">Compliant</option>
                      <option value="Warning">Warning</option>
                      <option value="Breach">Breach</option>
                    </select>
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Embargo Override
                    <select
                      value={state.ffpManualOverride?.embargoOverride ?? 'Auto'}
                      onChange={(e) => onUpdateFfp?.({ embargoOverride: e.target.value as FfpManualOverride['embargoOverride'] })}
                      className={INPUT_CLASS}
                    >
                      <option value="Auto">Auto</option>
                      <option value="Force Clear">Force Clear (Allow Transfers)</option>
                      <option value="Force Embargo">Force Embargo Active</option>
                    </select>
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Cost Ratio Cap (%)
                    <input
                      type="number"
                      min={30}
                      max={200}
                      value={state.ffpManualOverride?.squadCostRatioCap ?? 70}
                      onChange={(e) => onUpdateFfp?.({ squadCostRatioCap: clampInt(e.target.value, 30, 200) })}
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Revenue Bonus (€M)
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={state.ffpManualOverride?.revenueBonusM ?? 0}
                      onChange={(e) => onUpdateFfp?.({ revenueBonusM: clampInt(e.target.value, 0, 500) })}
                      className={`${INPUT_CLASS} font-mono text-[var(--tl-accent-text)]`}
                    />
                  </label>
                  <label className="text-[var(--tl-text-muted)]">
                    Net Spend Adj (€M)
                    <input
                      type="number"
                      min={-500}
                      max={500}
                      value={state.ffpManualOverride?.netSpendAdjustmentM ?? 0}
                      onChange={(e) => onUpdateFfp?.({ netSpendAdjustmentM: clampInt(e.target.value, -500, 500) })}
                      className={`${INPUT_CLASS} font-mono text-sky-400`}
                    />
                  </label>
                </div>
              </div>

              {/* Save Export / Import with Strict Validation & Hydration */}
              <div className={`${CARD_CLASS} p-5 space-y-4`}>
                <h3 className="font-display text-lg font-bold text-[var(--tl-text)]">Save File Export &amp; Import</h3>
                <p className="text-xs text-[var(--tl-text-muted)]">
                  Snapshot your career state before testing extreme scenarios, or restore a validated Touchline JSON backup through the full hydration pipeline.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button onClick={handleExportSave} className={`flex items-center gap-2 ${BTN_GHOST} px-4 py-2`}>
                    <Download className="h-3.5 w-3.5" />
                    Export Save JSON
                  </button>
                  <label className={`flex items-center gap-2 ${BTN_GHOST} px-4 py-2 cursor-pointer`}>
                    <Upload className="h-3.5 w-3.5" />
                    Import Save JSON
                    <input type="file" accept="application/json,.json" onChange={handleImportSave} className="hidden" />
                  </label>
                  {importStatus && (
                    <span
                      className={`text-xs font-medium ${
                        importStatus.tone === 'ok' ? 'text-[var(--tl-accent-text)]' : 'text-rose-400'
                      }`}
                    >
                      {importStatus.text}
                    </span>
                  )}
                </div>
              </div>

              <div className={`${CARD_CLASS} p-5 text-xs text-[var(--tl-text-muted)] space-y-1.5`}>
                <div className="font-semibold text-[var(--tl-text)]">Live Diagnostics Summary</div>
                <div className="font-mono tabular-nums">
                  Clubs: {state.clubs.length} · Players: {state.players.length} (Free:{' '}
                  {state.players.filter((p) => p.clubId === null).length}, Academy:{' '}
                  {state.players.filter((p) => p.clubId === state.userClubId && p.isYouthProspect).length}) · Active Injuries:{' '}
                  {state.players.filter((p) => Boolean(p.injury)).length}
                </div>
                <div className="font-mono tabular-nums">
                  Fixtures Played: {state.fixtures.filter((f) => f.played).length}/{state.fixtures.length} · Completed Seasons:{' '}
                  {state.seasonAwards.length}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function clampInt(raw: string, min: number, max: number): number {
  const n = parseInt(raw, 10);
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function safeHex(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(raw.trim()) ? raw.trim() : fallback;
}
