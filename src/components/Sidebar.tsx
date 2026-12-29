import {
  LayoutDashboard,
  ClipboardList,
  Play,
  Trophy,
  Search,
  ArrowLeftRight,
  GraduationCap,
  Mic,
  Building2,
  Newspaper,
  Menu,
  X,
  Wrench,
  Briefcase,
  Dumbbell,
  Volume2,
  VolumeX,
  Palette,
  UsersRound,
  BarChart3,
  Save,
  HardDrive,
} from 'lucide-react';
import { useState } from 'react';
import type { ActiveTab, Club, ManagerAppearance } from '../types/game';
import { getSeasonLabel } from '../utils/format';
import { isSoundMuted, playUiClickSound, toggleSoundMuted, unlockMatchAudio } from '../utils/matchAudio';
import { ClubCrest } from './shared/ClubCrest';
import { ManagerAvatar } from './shared/ManagerAvatar';
import { PWAInstallButton } from './shared/PWAInstallButton';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  userClub: Club;
  leagueName: string;
  managerName: string;
  managerNationality?: string;
  managerAppearance?: ManagerAppearance;
  managerReputation: number;
  season: number;
  week: number;
  totalWeeks: number;
  unreadNews: number;
  pendingBids: number;
  pendingPress: number;
  jobOfferCount: number;
  liveMatchStatus?: { inProgress: boolean; minute: number; paused: boolean } | null;
  onOpenNewCareer: () => void;
  onOpenLiveEditor: () => void;
  onOpenThemeStudio: () => void;
  onSaveGame: () => void;
  onOpenSaveSlots: () => void;
  lastSavedAt: number | null;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tactics', label: 'Squad & Tactics', icon: ClipboardList },
  { id: 'training', label: 'Training Ground', icon: Dumbbell },
  { id: 'staff', label: 'Staff & Duties', icon: UsersRound },
  { id: 'matchday', label: 'Matchday', icon: Play },
  { id: 'league', label: 'League & Fixtures', icon: Trophy },
  { id: 'analysis', label: 'Analysis', icon: BarChart3 },
  { id: 'scouting', label: 'Scouting', icon: Search },
  { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
  { id: 'academy', label: 'Youth Academy', icon: GraduationCap },
  { id: 'press', label: 'Press Room', icon: Mic },
  { id: 'stadium', label: 'Stadium & Club', icon: Building2 },
  { id: 'jobs', label: 'Career & Jobs', icon: Briefcase },
  { id: 'news', label: 'Inbox & News', icon: Newspaper },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  userClub,
  leagueName,
  managerName,
  managerNationality,
  managerAppearance,
  managerReputation,
  season,
  week,
  totalWeeks,
  unreadNews,
  pendingBids,
  pendingPress,
  jobOfferCount,
  liveMatchStatus,
  onOpenNewCareer,
  onOpenLiveEditor,
  onOpenThemeStudio,
  onSaveGame,
  onOpenSaveSlots,
  lastSavedAt,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const savedLabel = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  const getCount = (id: ActiveTab): number => {
    if (id === 'news') return unreadNews;
    if (id === 'transfers') return pendingBids;
    if (id === 'press') return pendingPress;
    if (id === 'jobs') return jobOfferCount;
    return 0;
  };

  const navContent = (
    <div className="flex h-full max-h-[100dvh] flex-col justify-between overflow-y-auto overscroll-contain bg-[#0e141b] border-r border-zinc-800/90">
      <div>
        {/* Club header inside sidebar */}
        <div className="px-4 pt-4 pb-3 border-b border-zinc-800/80">
          <div className="flex items-center justify-between pr-11 lg:pr-0">
            <div className="font-display text-2xl font-bold tracking-wider bg-gradient-to-r from-[var(--tl-accent)] to-[var(--tl-accent-2)] bg-clip-text text-transparent">
              Touchline
            </div>
            <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 tabular-nums">
              REP {managerReputation}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <ClubCrest club={userClub} size="md" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-zinc-100">{userClub.name}</div>
              <div className="truncate text-[11px] text-emerald-400/90">{leagueName}</div>
              <div className="font-mono text-[10px] text-zinc-400 tabular-nums">
                {getSeasonLabel(season)} · Wk {week}/{totalWeeks}
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2.5 rounded-lg border tl-club-card px-2.5 py-2.5">
            <ManagerAvatar appearance={managerAppearance} clubColor={userClub.primaryColor} size="sm" />
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-zinc-100">{managerName}</div>
              <div className="truncate text-[10px] text-zinc-400">{managerNationality ?? 'Manager'}</div>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="px-3 py-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const count = getCount(item.id);
            return (
              <button
                key={item.id}
                onClick={() => {
                  unlockMatchAudio();
                  playUiClickSound('nav');
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'tl-nav-active'
                    : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'matchday' && liveMatchStatus?.inProgress ? (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                      liveMatchStatus.minute >= 90
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {liveMatchStatus.minute >= 90 ? 'FT' : `${liveMatchStatus.minute}'`}
                  </span>
                ) : (
                  count > 0 && (
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-400">
                      {count}
                    </span>
                  )
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom tools */}
      <div className="border-t border-zinc-800/80 px-4 py-3 space-y-1.5 shrink-0">
        <button
          onClick={() => {
            playUiClickSound('confirm');
            onSaveGame();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-sky-500/45 bg-sky-500/12 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Game{savedLabel ? ` · ${savedLabel}` : ''}</span>
        </button>
        <button
          onClick={() => {
            playUiClickSound('soft');
            setMobileOpen(false);
            onOpenSaveSlots();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700/80 bg-zinc-900/70 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
        >
          <HardDrive className="h-3.5 w-3.5 text-sky-300" />
          <span>Saves &amp; Backups</span>
        </button>
        <PWAInstallButton />
        <button
          onClick={() => {
            playUiClickSound('soft');
            setMobileOpen(false);
            onOpenThemeStudio();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0"
        >
          <Palette className="h-3.5 w-3.5" />
          Skins &amp; Custom UI
        </button>
        <button
          onClick={() => {
            const next = toggleSoundMuted();
            setMuted(next);
            if (!next) {
              unlockMatchAudio();
              playUiClickSound('confirm');
            }
          }}
          className={`flex w-full items-center justify-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            muted
              ? 'border-zinc-700/80 bg-zinc-900/50 text-zinc-500 hover:text-zinc-200'
              : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
          }`}
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          {muted ? 'Sound: Muted' : 'Sound: On'}
        </button>
        <button
          onClick={() => {
            playUiClickSound('soft');
            setMobileOpen(false);
            onOpenLiveEditor();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0"
        >
          <Wrench className="h-3.5 w-3.5" />
          Live Editor
        </button>
        <button
          onClick={() => {
            playUiClickSound('soft');
            setMobileOpen(false);
            onOpenNewCareer();
          }}
          className="w-full rounded-md border border-zinc-700/80 bg-zinc-900/70 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
        >
          New Career
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60">
        {navContent}
      </aside>

      {/* Compact Portrait / Mobile Top Bar */}
      <header className="lg:hidden shrink-0 sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-zinc-800/90 bg-[#0e141b]/95 px-3 py-2 backdrop-blur">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMobileOpen(true)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-700/80 bg-[#111720] text-zinc-100"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <ClubCrest club={userClub} size="sm" />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-zinc-100">{userClub.name}</div>
            <div className="truncate font-mono text-[10px] text-zinc-400 tabular-nums">
              {getSeasonLabel(season)} · Wk {week}/{totalWeeks}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => {
              playUiClickSound('confirm');
              onSaveGame();
            }}
            className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/20"
            title={savedLabel ? `Last saved at ${savedLabel}` : 'Save game now'}
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{savedLabel ? `Saved ${savedLabel}` : 'Save'}</span>
          </button>
          <button
            onClick={() => {
              playUiClickSound('soft');
              onOpenSaveSlots();
            }}
            className="flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-[#111720] px-2 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-800"
            title="Save slots & JSON backups"
            aria-label="Open save slots and backups"
          >
            <HardDrive className="h-3.5 w-3.5 text-sky-300" />
          </button>
          {unreadNews > 0 && (
            <button
              onClick={() => {
                playUiClickSound('nav');
                onSelectTab('news');
              }}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-2 py-1.5 font-mono text-[10px] font-bold text-emerald-300"
            >
              {unreadNews} new
            </button>
          )}
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden bg-black/70 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)}>
          <div className="w-72 max-w-[84vw] h-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative h-full">
              <button
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700/80 bg-[#111720] text-zinc-300"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
              {navContent}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
