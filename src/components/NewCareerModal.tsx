import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  Globe2,
  Lock,
  Search,
  Shield,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import {
  COUNTRIES,
  LEAGUES,
  MANAGER_TIERS,
  getClubMinManagerRep,
  getTierForClubCheck,
} from '../data/leagues';
import { CLASSIC_LEGENDS } from '../data/legends';
import { createClubs } from '../data/seed';
import type {
  Club,
  CountryCode,
  LeagueId,
  ManagerAppearance,
  ManagerFacialHair,
  ManagerHairStyle,
  ManagerOutfitId,
  ManagerTier,
} from '../types/game';
import { formatCurrency, formatWage } from '../utils/format';
import { ClubCrest } from './shared/ClubCrest';
import { DEFAULT_MANAGER_APPEARANCE, ManagerAvatar } from './shared/ManagerAvatar';

interface NewCareerModalProps {
  open: boolean;
  onClose: () => void;
  clubs: Club[];
  onStart: (
    clubId: string,
    managerName: string,
    tier: ManagerTier,
    managerNationality: string,
    managerAppearance: ManagerAppearance,
    includeLegends: boolean,
  ) => void;
  fullScreen?: boolean;
}

type WizardStep = 1 | 2 | 3 | 4;
type LookTab = 'appearance' | 'wardrobe' | 'background';
type ClubSort = 'reputation' | 'strength' | 'budget';

const STEPS: Array<{ id: WizardStep; short: string; label: string }> = [
  { id: 1, short: 'Manager', label: 'Manager & Look' },
  { id: 2, short: 'Tier & DB', label: 'Reputation & Database' },
  { id: 3, short: 'Club', label: 'Club Selection' },
  { id: 4, short: 'Kickoff', label: 'Review & Kickoff' },
];

const TIER_ORDER: ManagerTier[] = ['novice', 'established', 'elite'];

const NATIONALITIES = [
  'England', 'Spain', 'Germany', 'Italy', 'France', 'Portugal', 'Netherlands',
  'Argentina', 'Brazil', 'Scotland', 'Ireland', 'Wales', 'Belgium', 'Croatia',
  'Denmark', 'Norway', 'Sweden', 'Switzerland', 'Austria', 'Uruguay', 'Colombia',
  'Chile', 'Mexico', 'United States', 'Canada', 'Japan', 'South Korea', 'Australia',
  'Nigeria', 'Ghana', 'Senegal', 'Morocco', 'Egypt', 'Ivory Coast', 'Cameroon',
  'Algeria', 'Tunisia', 'South Africa', 'Zimbabwe', 'Mali', 'DR Congo', 'Kenya', 'Jamaica',
];

const RANDOM_MANAGER_NAMES = [
  'Alex Mercer', 'Marco Bellini', 'Amadou Ndiaye', 'Sofia Navarro', 'Callum Reid',
  'Kwame Mensah', 'Lukas Weber', 'Tariq Hassan', 'Kenji Takahashi', 'Diego Morales',
  'Nadia Benali', 'Patrick O’Connor', 'Mateo Silva', 'Samuel Okafor', 'Henrik Lind',
  'Tomas Novak', 'Chidi Eze', 'Gabriel Costa', 'Daniela Rossi', 'Youssef Hakimi',
];

const BACKGROUND_OPTIONS: NonNullable<ManagerAppearance['background']>[] = [
  'Former Pro',
  'Tactical Analyst',
  'Youth Coach',
  'Club Legend',
  'Grassroots Climber',
];

const ACCESSORY_OPTIONS: Array<{ id: NonNullable<ManagerAppearance['accessory']>; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'scarf', label: 'Club Scarf' },
  { id: 'cap', label: 'Cap' },
  { id: 'headset', label: 'Touchline Headset' },
  { id: 'whistle', label: 'Coach Whistle' },
];

const OUTFIT_OPTIONS: Array<{ id: ManagerOutfitId; label: string; desc: string }> = [
  { id: 'suit-tie', label: 'Suit & Tie', desc: 'Classic matchday tailoring' },
  { id: 'casual-suit', label: 'Casual Blazer', desc: 'Open collar & sharp jacket' },
  { id: 'tracksuit', label: 'Club Tracksuit', desc: 'Touchline zip-top in club colors' },
  { id: 'turtleneck', label: 'Turtleneck', desc: 'Sleek continental tactician' },
  { id: 'overcoat', label: 'Touchline Overcoat', desc: 'Winter coat & club scarf' },
];

const SUIT_SWATCHES = ['#1e293b', '#0f172a', '#27272a', '#1e3a5f', '#3b2f2f', '#3f1d2e', '#1f3a34', '#475569'];
const ACCENT_SWATCHES = ['#10b981', '#0ea5e9', '#ef4444', '#f59e0b', '#a855f7', '#e2e8f0', '#ec4899', '#14b8a6'];
const SKIN_SWATCHES = ['#f2d2b6', '#e5b894', '#d8a47f', '#be845b', '#8d5a36', '#683f22', '#4a2b17', '#351d0e'];
const HAIR_SWATCHES = ['#181412', '#2c1e16', '#5c3c24', '#9c6e3b', '#c9a66b', '#6b7280', '#e5e7eb', '#7c2d12'];

const HAIR_STYLES: Array<{ id: ManagerHairStyle; label: string }> = [
  { id: 'short', label: 'Short' },
  { id: 'fade', label: 'Fade' },
  { id: 'slick', label: 'Slick' },
  { id: 'curly', label: 'Curly' },
  { id: 'buzz', label: 'Buzz' },
  { id: 'long', label: 'Long' },
  { id: 'bald', label: 'Bald' },
];

const FACIAL_HAIR: Array<{ id: ManagerFacialHair; label: string }> = [
  { id: 'none', label: 'Clean' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'beard', label: 'Beard' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'mustache', label: 'Mustache' },
];

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1 focus-visible:ring-offset-[#0b0f14]';

export function NewCareerModal({
  open,
  onClose,
  clubs,
  onStart,
  fullScreen = false,
}: NewCareerModalProps) {
  const [step, setStep] = useState<WizardStep>(1);
  const [lookTab, setLookTab] = useState<LookTab>('appearance');

  const [managerName, setManagerName] = useState<string>('Alex Mercer');
  const [nationality, setNationality] = useState<string>('England');
  const [appearance, setAppearance] = useState<ManagerAppearance>(DEFAULT_MANAGER_APPEARANCE);
  const [tier, setTier] = useState<ManagerTier>('novice');
  const [includeLegends, setIncludeLegends] = useState<boolean>(false);

  const [country, setCountry] = useState<CountryCode>('ENG');
  const [division, setDivision] = useState<1 | 2>(2);
  const [clubSearch, setClubSearch] = useState<string>('');
  const [clubSort, setClubSort] = useState<ClubSort>('reputation');
  const [eligibleOnly, setEligibleOnly] = useState<boolean>(true);
  const [selectedClubId, setSelectedClubId] = useState<string>('');

  // Reset to Step 1 cleanly when modal re-opens
  useEffect(() => {
    if (open) {
      setStep(1);
    }
  }, [open]);

  // Escape key closes modal mode
  useEffect(() => {
    if (!open || fullScreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, fullScreen, onClose]);

  // Always show the full canonical 270-club European pyramid (never a stale localStorage list)
  const canonicalClubs = useMemo(() => {
    const base = createClubs();
    return base.length >= clubs.length ? base : clubs;
  }, [clubs]);

  const playableClubs = useMemo(
    () => canonicalClubs.filter((c) => !c.isGuestEuroClub),
    [canonicalClubs],
  );

  // Eligible club counts per tier for Step 2 cards
  const eligibleCountByTier = useMemo(() => {
    const counts: Record<ManagerTier, number> = { novice: 0, established: 0, elite: 0 };
    for (const tid of TIER_ORDER) {
      counts[tid] = playableClubs.filter((c) => getTierForClubCheck(tid, c)).length;
    }
    return counts;
  }, [playableClubs]);

  const countryDef = COUNTRIES.find((c) => c.code === country) ?? COUNTRIES[0];
  const leagueId: LeagueId = division === 1 ? countryDef.d1 : countryDef.d2;
  const leagueDef = LEAGUES[leagueId];

  const leagueClubsAll = useMemo(
    () => playableClubs.filter((c) => (c.leagueId ?? 'eng-1') === leagueId),
    [playableClubs, leagueId],
  );

  const leagueUnlockedCount = useMemo(
    () => leagueClubsAll.filter((c) => getTierForClubCheck(tier, c)).length,
    [leagueClubsAll, tier],
  );
  const leagueLockedCount = leagueClubsAll.length - leagueUnlockedCount;

  const filteredLeagueClubs = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    const list = leagueClubsAll.filter((c) => {
      if (eligibleOnly && !getTierForClubCheck(tier, c)) return false;
      if (q) {
        const hay = `${c.name} ${c.stadiumName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (clubSort === 'strength') return b.strength - a.strength || b.reputation - a.reputation;
      if (clubSort === 'budget') return b.budget - a.budget || b.reputation - a.reputation;
      return b.reputation - a.reputation || b.strength - a.strength;
    });
  }, [leagueClubsAll, eligibleOnly, tier, clubSearch, clubSort]);

  const selectedClub = playableClubs.find((c) => c.id === selectedClubId) ?? null;
  const canTakeSelected = selectedClub ? getTierForClubCheck(tier, selectedClub) : false;

  const handleTierSelect = (nextTier: ManagerTier) => {
    setTier(nextTier);
    if (nextTier === 'novice' && division === 1) {
      setDivision(2);
    }
    if (selectedClub && !getTierForClubCheck(nextTier, selectedClub)) {
      setSelectedClubId('');
    }
  };

  const randomizeAppearance = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    setManagerName(pick(RANDOM_MANAGER_NAMES));
    setNationality(pick(NATIONALITIES));
    setAppearance({
      outfit: pick(OUTFIT_OPTIONS).id,
      suitColor: pick(SUIT_SWATCHES),
      accentColor: pick(ACCENT_SWATCHES),
      skinTone: pick(SKIN_SWATCHES),
      hairStyle: pick(HAIR_STYLES).id,
      hairColor: pick(HAIR_SWATCHES),
      facialHair: pick(FACIAL_HAIR).id,
      glasses: Math.random() < 0.35,
      background: pick(BACKGROUND_OPTIONS),
      accessory: pick(ACCESSORY_OPTIONS).id,
    });
  };

  const handleConfirmStart = () => {
    if (!selectedClub || !canTakeSelected) {
      setStep(3);
      return;
    }
    onStart(
      selectedClub.id,
      managerName.trim() || 'Alex Mercer',
      tier,
      nationality,
      appearance,
      includeLegends,
    );
    if (!fullScreen) onClose();
  };

  if (!open) return null;

  const outfitLabel = OUTFIT_OPTIONS.find((o) => o.id === appearance.outfit)?.label ?? 'Suit & Tie';
  const accessoryLabel =
    ACCESSORY_OPTIONS.find((a) => a.id === (appearance.accessory ?? 'none'))?.label ?? 'None';

  const cardShell = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={fullScreen ? 'Create Your Managerial Career' : 'Start New Career'}
      className={`flex w-full flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#111720] shadow-2xl ${
        fullScreen
          ? 'max-w-5xl h-[min(92dvh,760px)]'
          : 'max-w-5xl h-[min(90dvh,740px)]'
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Pinned Top Header & Stepper */}
      <div className="shrink-0 border-b border-zinc-800 bg-[#0d131a] px-4 py-3.5 sm:px-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-3 min-w-0">
            <span className="font-display text-2xl font-bold tracking-wider text-zinc-100 whitespace-nowrap shrink-0">
              Touchline
            </span>
            <span className="text-xs font-medium text-zinc-400 truncate">
              {fullScreen ? 'Create Your Managerial Career' : 'Start New Career'}
            </span>
          </div>
          {!fullScreen && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close new career setup"
              className={`rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors ${FOCUS_RING}`}
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Interactive 4-Step Tabs */}
        <nav aria-label="Career setup steps" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {STEPS.map((s) => {
            const active = step === s.id;
            const completed =
              (s.id === 1 && managerName.trim().length > 0 && step > 1) ||
              (s.id === 2 && step > 2) ||
              (s.id === 3 && Boolean(selectedClub && canTakeSelected));
            return (
              <button
                key={s.id}
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => setStep(s.id)}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${FOCUS_RING} ${
                  active
                    ? 'border-emerald-500/80 bg-emerald-500/12 text-zinc-100'
                    : completed
                      ? 'border-zinc-700/80 bg-[#111720] text-zinc-200 hover:border-zinc-600'
                      : 'border-zinc-800/80 bg-[#0b0f14] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold tabular-nums ${
                    active
                      ? 'bg-emerald-500 text-zinc-950'
                      : completed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {completed && !active ? <Check className="h-3 w-3" /> : s.id}
                </span>
                <span className="truncate text-xs font-semibold">
                  <span className="hidden md:inline">{s.label}</span>
                  <span className="md:hidden">{s.short}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Scrollable Step Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-6">
        {/* ==================== STEP 1: MANAGER & LOOK ==================== */}
        {step === 1 && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            {/* Pinned Left Avatar Preview */}
            <div className="lg:col-span-4 lg:sticky lg:top-0 flex flex-col items-center rounded-xl border border-zinc-800 bg-[#0b1017] p-5 text-center space-y-3">
              <ManagerAvatar
                appearance={appearance}
                clubColor={selectedClub?.primaryColor ?? '#10b981'}
                size="xl"
              />
              <div className="w-full space-y-1">
                <div className="truncate font-display text-xl font-bold text-zinc-100">
                  {managerName.trim() || 'Your Manager'}
                </div>
                <div className="text-xs text-zinc-400">
                  {nationality} · {appearance.background ?? BACKGROUND_OPTIONS[0]}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {outfitLabel}
                  {accessoryLabel !== 'None' ? ` · ${accessoryLabel}` : ''}
                </div>
                <div className="pt-1 font-mono text-[11px] font-semibold text-emerald-400 tabular-nums">
                  {MANAGER_TIERS[tier].label} · REP {MANAGER_TIERS[tier].startReputation}
                </div>
              </div>
              <button
                type="button"
                onClick={randomizeAppearance}
                className={`mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-700 bg-[#111720] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-emerald-500 hover:text-emerald-300 transition-colors ${FOCUS_RING}`}
              >
                <Shuffle className="h-3.5 w-3.5" />
                Randomize Look
              </button>
            </div>

            {/* Right Controls Pane */}
            <div className="lg:col-span-8 space-y-4">
              {/* Name & Nationality (Always visible on Step 1) */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-800 bg-[#0c1219] p-4 sm:grid-cols-2">
                <label className="text-[11px] text-zinc-400 block">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-300">Manager Name</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setManagerName(
                            RANDOM_MANAGER_NAMES[
                              Math.floor(Math.random() * RANDOM_MANAGER_NAMES.length)
                            ],
                          )
                        }
                        className={`text-[10px] text-emerald-400 hover:text-emerald-300 ${FOCUS_RING}`}
                      >
                        Random
                      </button>
                      <button
                        type="button"
                        onClick={() => setManagerName('')}
                        className={`text-[10px] text-zinc-500 hover:text-zinc-300 ${FOCUS_RING}`}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={managerName}
                    onChange={(e) => setManagerName(e.target.value)}
                    maxLength={32}
                    placeholder="Type your name..."
                    className={`mt-1 w-full rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${FOCUS_RING}`}
                  />
                </label>

                <label className="text-[11px] text-zinc-400 block">
                  <span className="font-medium text-zinc-300">Nationality</span>
                  <select
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    className={`mt-1 w-full rounded-md border border-zinc-700 bg-[#0b0f14] px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 ${FOCUS_RING}`}
                  >
                    {NATIONALITIES.map((nat) => (
                      <option key={nat} value={nat}>
                        {nat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Organized Sub-Tabs */}
              <div className="rounded-xl border border-zinc-800 bg-[#0c1219] overflow-hidden">
                <div className="flex items-center gap-1 border-b border-zinc-800 bg-[#090d13] p-1.5">
                  {(
                    [
                      { id: 'appearance', label: 'Appearance' },
                      { id: 'wardrobe', label: 'Wardrobe & Colors' },
                      { id: 'background', label: 'Background & Extras' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setLookTab(t.id)}
                      className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${FOCUS_RING} ${
                        lookTab === t.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="p-4 space-y-4">
                  {lookTab === 'appearance' && (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <div className="mb-2 text-[11px] font-medium text-zinc-300">Skin Tone</div>
                          <div className="flex flex-wrap gap-2">
                            {SKIN_SWATCHES.map((hex) => (
                              <button
                                type="button"
                                key={hex}
                                onClick={() => setAppearance((prev) => ({ ...prev, skinTone: hex }))}
                                aria-label={`Skin tone ${hex}`}
                                aria-pressed={appearance.skinTone === hex}
                                className={`h-7 w-7 rounded-full border-2 transition-transform ${FOCUS_RING} ${
                                  appearance.skinTone === hex
                                    ? 'border-emerald-400 scale-110'
                                    : 'border-zinc-700 hover:scale-105'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-2 text-[11px] font-medium text-zinc-300">Hair Color</div>
                          <div className="flex flex-wrap gap-2">
                            {HAIR_SWATCHES.map((hex) => (
                              <button
                                type="button"
                                key={hex}
                                onClick={() => setAppearance((prev) => ({ ...prev, hairColor: hex }))}
                                aria-label={`Hair color ${hex}`}
                                aria-pressed={appearance.hairColor === hex}
                                className={`h-7 w-7 rounded-full border-2 transition-transform ${FOCUS_RING} ${
                                  appearance.hairColor === hex
                                    ? 'border-emerald-400 scale-110'
                                    : 'border-zinc-700 hover:scale-105'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="mb-2 text-[11px] font-medium text-zinc-300">Hair Style</div>
                        <div className="flex flex-wrap gap-1.5">
                          {HAIR_STYLES.map((hs) => (
                            <button
                              type="button"
                              key={hs.id}
                              aria-pressed={appearance.hairStyle === hs.id}
                              onClick={() => setAppearance((prev) => ({ ...prev, hairStyle: hs.id }))}
                              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${FOCUS_RING} ${
                                appearance.hairStyle === hs.id
                                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                                  : 'border-zinc-800 bg-[#0b0f14] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                              }`}
                            >
                              {hs.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-end">
                        <div className="sm:col-span-8">
                          <div className="mb-2 text-[11px] font-medium text-zinc-300">Facial Hair</div>
                          <div className="flex flex-wrap gap-1.5">
                            {FACIAL_HAIR.map((fh) => (
                              <button
                                type="button"
                                key={fh.id}
                                aria-pressed={appearance.facialHair === fh.id}
                                onClick={() => setAppearance((prev) => ({ ...prev, facialHair: fh.id }))}
                                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${FOCUS_RING} ${
                                  appearance.facialHair === fh.id
                                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                                    : 'border-zinc-800 bg-[#0b0f14] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                                }`}
                              >
                                {fh.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="sm:col-span-4">
                          <button
                            type="button"
                            aria-pressed={appearance.glasses}
                            onClick={() => setAppearance((prev) => ({ ...prev, glasses: !prev.glasses }))}
                            className={`w-full rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${FOCUS_RING} ${
                              appearance.glasses
                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                                : 'border-zinc-700 bg-[#0b0f14] text-zinc-400 hover:text-zinc-100'
                            }`}
                          >
                            {appearance.glasses ? 'Glasses: On' : 'Glasses: Off'}
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {lookTab === 'wardrobe' && (
                    <>
                      <div>
                        <div className="mb-2 text-[11px] font-medium text-zinc-300">Touchline Outfit</div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                          {OUTFIT_OPTIONS.map((opt) => {
                            const active = appearance.outfit === opt.id;
                            return (
                              <button
                                type="button"
                                key={opt.id}
                                aria-pressed={active}
                                onClick={() => setAppearance((prev) => ({ ...prev, outfit: opt.id }))}
                                className={`rounded-lg border p-3 text-left transition-colors ${FOCUS_RING} ${
                                  active
                                    ? 'border-emerald-500 bg-emerald-500/12 text-emerald-200'
                                    : 'border-zinc-800 bg-[#0b0f14] text-zinc-300 hover:border-zinc-600'
                                }`}
                              >
                                <div className="text-xs font-semibold">{opt.label}</div>
                                <div className="mt-0.5 text-[10px] text-zinc-500">{opt.desc}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <div className="mb-2 text-[11px] font-medium text-zinc-300">Suit / Coat Color</div>
                          <div className="flex flex-wrap gap-2">
                            {SUIT_SWATCHES.map((hex) => (
                              <button
                                type="button"
                                key={hex}
                                onClick={() => setAppearance((prev) => ({ ...prev, suitColor: hex }))}
                                aria-label={`Suit color ${hex}`}
                                aria-pressed={appearance.suitColor === hex}
                                className={`h-7 w-7 rounded-full border-2 transition-transform ${FOCUS_RING} ${
                                  appearance.suitColor === hex
                                    ? 'border-emerald-400 scale-110'
                                    : 'border-zinc-700 hover:scale-105'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                        <div>
                          <div className="mb-2 text-[11px] font-medium text-zinc-300">Tie / Accent Color</div>
                          <div className="flex flex-wrap gap-2">
                            {ACCENT_SWATCHES.map((hex) => (
                              <button
                                type="button"
                                key={hex}
                                onClick={() => setAppearance((prev) => ({ ...prev, accentColor: hex }))}
                                aria-label={`Accent color ${hex}`}
                                aria-pressed={appearance.accentColor === hex}
                                className={`h-7 w-7 rounded-full border-2 transition-transform ${FOCUS_RING} ${
                                  appearance.accentColor === hex
                                    ? 'border-emerald-400 scale-110'
                                    : 'border-zinc-700 hover:scale-105'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {lookTab === 'background' && (
                    <div className="space-y-4">
                      <div>
                        <div className="mb-2 text-[11px] font-medium text-zinc-300">Coaching Background</div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                          {BACKGROUND_OPTIONS.map((bg) => {
                            const active = (appearance.background ?? BACKGROUND_OPTIONS[0]) === bg;
                            return (
                              <button
                                type="button"
                                key={bg}
                                aria-pressed={active}
                                onClick={() => setAppearance((prev) => ({ ...prev, background: bg }))}
                                className={`rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors ${FOCUS_RING} ${
                                  active
                                    ? 'border-emerald-500 bg-emerald-500/12 text-emerald-200'
                                    : 'border-zinc-800 bg-[#0b0f14] text-zinc-300 hover:border-zinc-600'
                                }`}
                              >
                                {bg}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="mb-2 text-[11px] font-medium text-zinc-300">Touchline Accessory</div>
                        <div className="flex flex-wrap gap-1.5">
                          {ACCESSORY_OPTIONS.map((acc) => {
                            const active = (appearance.accessory ?? 'none') === acc.id;
                            return (
                              <button
                                type="button"
                                key={acc.id}
                                aria-pressed={active}
                                onClick={() => setAppearance((prev) => ({ ...prev, accessory: acc.id }))}
                                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${FOCUS_RING} ${
                                  active
                                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                                    : 'border-zinc-800 bg-[#0b0f14] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                                }`}
                              >
                                {acc.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== STEP 2: REPUTATION & DATABASE ==================== */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  Starting Reputation Tier
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Your starting reputation determines which European clubs will offer you a contract on day one.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {TIER_ORDER.map((tid) => {
                  const t = MANAGER_TIERS[tid];
                  const active = tier === tid;
                  const unlockedTotal = eligibleCountByTier[tid];
                  return (
                    <button
                      type="button"
                      key={tid}
                      aria-pressed={active}
                      onClick={() => handleTierSelect(tid)}
                      className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${FOCUS_RING} ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/35'
                          : 'border-zinc-800 bg-[#0c1219] hover:border-zinc-600'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                            <Award className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-400' : 'text-zinc-500'}`} />
                            {t.label}
                          </span>
                          <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                            REP {t.startReputation}
                          </span>
                        </div>
                        <div className="mt-1.5 text-xs font-medium text-zinc-200">{t.tagline}</div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">{t.description}</p>
                      </div>
                      <div className="mt-3 border-t border-zinc-800/80 pt-2.5 flex items-center justify-between text-[11px]">
                        <span className="font-mono text-zinc-300 tabular-nums">
                          {unlockedTotal}/{playableClubs.length} clubs unlocked
                        </span>
                        {active && (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Selected
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-zinc-800 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <Crown className="h-4 w-4 text-amber-400" />
                    Player Database Mode
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Choose between the pure modern football world or adding prime-age legends as Free Agents.
                  </p>
                </div>
                <span className="font-mono text-[11px] text-amber-300/90 tabular-nums">
                  {CLASSIC_LEGENDS.length} classic legends available
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={!includeLegends}
                  onClick={() => setIncludeLegends(false)}
                  className={`rounded-xl border p-4 text-left transition-colors ${FOCUS_RING} ${
                    !includeLegends
                      ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/35'
                      : 'border-zinc-800 bg-[#0c1219] hover:border-zinc-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-zinc-100">Default Modern Database</span>
                    {!includeLegends && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    Play strictly with modern-day squads across all 14 divisions and {playableClubs.length} European clubs.
                  </p>
                </button>

                <button
                  type="button"
                  aria-pressed={includeLegends}
                  onClick={() => setIncludeLegends(true)}
                  className={`rounded-xl border p-4 text-left transition-colors ${FOCUS_RING} ${
                    includeLegends
                      ? 'border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/35'
                      : 'border-zinc-800 bg-[#0c1219] hover:border-amber-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-amber-200">
                      <Crown className="h-4 w-4 text-amber-400" />
                      Include Classic Legends
                    </span>
                    {includeLegends && <CheckCircle2 className="h-4 w-4 text-amber-400 shrink-0" />}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-300/90">
                    Unlocks {CLASSIC_LEGENDS.length} all-time greats in their prime as Free Agents — Pelé, Maradona, Cruyff, Zidane, Ronaldo Nazário, Ronaldinho, Henry, Maldini, Lev Yashin &amp; more.
                  </p>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== STEP 3: CLUB SELECTION ==================== */}
        {step === 3 && (
          <div className="space-y-4">
            {/* Country, Division, Search, Sort & Eligibility Toggle */}
            <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#0c1219] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                  {COUNTRIES.map((c) => (
                    <button
                      type="button"
                      key={c.code}
                      onClick={() => setCountry(c.code)}
                      className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${FOCUS_RING} ${
                        country === c.code
                          ? 'bg-emerald-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>

                <div className="flex items-center rounded-md border border-zinc-800 bg-[#0b0f14] p-0.5">
                  <button
                    type="button"
                    onClick={() => setDivision(1)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${FOCUS_RING} ${
                      division === 1 ? 'bg-sky-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    Div 1
                  </button>
                  <button
                    type="button"
                    onClick={() => setDivision(2)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${FOCUS_RING} ${
                      division === 2 ? 'bg-sky-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    Div 2
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={clubSearch}
                    onChange={(e) => setClubSearch(e.target.value)}
                    placeholder="Search club or stadium…"
                    aria-label="Search clubs"
                    className={`w-full rounded-md border border-zinc-800 bg-[#0b0f14] pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${FOCUS_RING}`}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={clubSort}
                    onChange={(e) => setClubSort(e.target.value as ClubSort)}
                    aria-label="Sort clubs"
                    className={`rounded-md border border-zinc-800 bg-[#0b0f14] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500 ${FOCUS_RING}`}
                  >
                    <option value="reputation">Sort: Reputation</option>
                    <option value="strength">Sort: Strength (STR)</option>
                    <option value="budget">Sort: Budget</option>
                  </select>

                  <button
                    type="button"
                    aria-pressed={eligibleOnly}
                    onClick={() => setEligibleOnly((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${FOCUS_RING} ${
                      eligibleOnly
                        ? 'border-emerald-500/55 bg-emerald-500/12 text-emerald-300'
                        : 'border-zinc-700 bg-[#0b0f14] text-zinc-300 hover:text-zinc-100'
                    }`}
                  >
                    {eligibleOnly ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {eligibleOnly ? 'Eligible Only' : 'Show Locked'}
                  </button>
                </div>
              </div>
            </div>

            {/* League Meta Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <div className="flex flex-wrap items-center gap-2">
                <Globe2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  <strong className="text-zinc-100">{leagueDef.name}</strong> ({leagueDef.countryName} · D{leagueDef.division})
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {leagueUnlockedCount} eligible
                </span>
                {leagueLockedCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-amber-300/90 tabular-nums">
                      {leagueLockedCount} locked
                    </span>
                  </>
                )}
              </div>
              <span className="text-[11px] text-zinc-500">
                {division === 2
                  ? `Top ${leagueDef.promoteCount} promoted automatically`
                  : `Bottom ${leagueDef.relegateCount} relegated automatically`}
              </span>
            </div>

            {/* Club Grid / Empty Eligible Fallback */}
            {filteredLeagueClubs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-700/80 bg-[#0c1219] px-6 py-10 text-center space-y-2.5">
                <Lock className="mx-auto h-6 w-6 text-amber-400/80" />
                <div className="text-sm font-semibold text-zinc-200">
                  {leagueUnlockedCount === 0
                    ? `No clubs unlocked in ${leagueDef.name} at ${MANAGER_TIERS[tier].label} (REP ${MANAGER_TIERS[tier].startReputation})`
                    : 'No clubs match your search filter'}
                </div>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  {leagueUnlockedCount === 0
                    ? 'Switch to Division 2, raise your starting reputation tier in Step 2, or reveal locked clubs to see their requirements.'
                    : 'Clear your search query or toggle Show Locked to inspect every club in this division.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {leagueUnlockedCount === 0 && division === 1 && (
                    <button
                      type="button"
                      onClick={() => setDivision(2)}
                      className={`rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 ${FOCUS_RING}`}
                    >
                      Switch to Div 2
                    </button>
                  )}
                  {eligibleOnly && leagueLockedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setEligibleOnly(false)}
                      className={`rounded-md border border-zinc-700 bg-[#111720] px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 ${FOCUS_RING}`}
                    >
                      Show Locked ({leagueLockedCount})
                    </button>
                  )}
                  {clubSearch.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => setClubSearch('')}
                      className={`rounded-md border border-zinc-700 bg-[#111720] px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 ${FOCUS_RING}`}
                    >
                      Clear Search
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredLeagueClubs.map((c) => {
                  const unlocked = getTierForClubCheck(tier, c);
                  const reqRep = getClubMinManagerRep(c);
                  const active = selectedClubId === c.id;
                  return (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => unlocked && setSelectedClubId(c.id)}
                      disabled={!unlocked}
                      aria-pressed={active}
                      className={`flex flex-col rounded-lg border p-3.5 text-left transition-all ${FOCUS_RING} ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/12 ring-1 ring-emerald-500/45 shadow-md shadow-emerald-950/30'
                          : unlocked
                            ? 'border-zinc-800 bg-[#0e141b] hover:border-zinc-600 hover:bg-[#121922]'
                            : 'border-zinc-800/60 bg-[#0b1016] opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <ClubCrest club={c} size="sm" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-zinc-100">{c.name}</div>
                            <div className="truncate text-[10px] text-zinc-400">{c.stadiumName}</div>
                          </div>
                        </div>
                        {unlocked ? (
                          active ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Shield className="h-3.5 w-3.5 text-zinc-600 shrink-0" />
                          )
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-amber-400/80 shrink-0" />
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-zinc-800/60 pt-2 font-mono text-[10px] tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-zinc-800/80 px-1.5 py-0.5 text-zinc-300">
                            STR <strong className="text-zinc-100">{c.strength}</strong>
                          </span>
                          <span className="rounded bg-zinc-800/80 px-1.5 py-0.5 text-zinc-300">
                            REP <strong className="text-zinc-100">{c.reputation}</strong>
                          </span>
                        </div>
                        {unlocked ? (
                          <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300 font-semibold">
                            {formatCurrency(c.budget)}
                          </span>
                        ) : (
                          <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-amber-300 font-semibold">
                            Requires Rep {reqRep}+
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== STEP 4: REVIEW & KICKOFF ==================== */}
        {step === 4 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-zinc-100">Ready for Kickoff</h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Review your managerial profile, database settings, and starting club before launching your career.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              {/* Manager Summary */}
              <div className="md:col-span-5 rounded-xl border border-zinc-800 bg-[#0c1219] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Manager Profile
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className={`text-[11px] font-medium text-emerald-400 hover:text-emerald-300 ${FOCUS_RING}`}
                  >
                    Edit Look
                  </button>
                </div>
                <div className="flex items-center gap-4">
                  <ManagerAvatar
                    appearance={appearance}
                    clubColor={selectedClub?.primaryColor ?? '#10b981'}
                    size="lg"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="truncate font-display text-xl font-bold text-zinc-100">
                      {managerName.trim() || 'Alex Mercer'}
                    </div>
                    <div className="text-xs text-zinc-400">{nationality}</div>
                    <div className="text-[11px] text-zinc-400">
                      {appearance.background ?? BACKGROUND_OPTIONS[0]}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-zinc-800/80 pt-3 text-[11px]">
                  <div>
                    <span className="text-zinc-500 block">Outfit</span>
                    <span className="text-zinc-200 font-medium">{outfitLabel}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Accessory</span>
                    <span className="text-zinc-200 font-medium">{accessoryLabel}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Glasses</span>
                    <span className="text-zinc-200 font-medium">{appearance.glasses ? 'On' : 'Off'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Starting Rep</span>
                    <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                      {MANAGER_TIERS[tier].startReputation}/99
                    </span>
                  </div>
                </div>
              </div>

              {/* Tier, Database & Club */}
              <div className="md:col-span-7 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-zinc-800 bg-[#0c1219] p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Reputation Tier
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className={`text-[11px] font-medium text-emerald-400 hover:text-emerald-300 ${FOCUS_RING}`}
                      >
                        Change
                      </button>
                    </div>
                    <div className="text-sm font-semibold text-zinc-100">{MANAGER_TIERS[tier].label}</div>
                    <div className="text-[11px] text-zinc-400">{MANAGER_TIERS[tier].tagline}</div>
                  </div>

                  <div className="rounded-xl border border-zinc-800 bg-[#0c1219] p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Database Mode
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className={`text-[11px] font-medium text-emerald-400 hover:text-emerald-300 ${FOCUS_RING}`}
                      >
                        Change
                      </button>
                    </div>
                    <div className={`flex items-center gap-1.5 text-sm font-semibold ${includeLegends ? 'text-amber-200' : 'text-zinc-100'}`}>
                      {includeLegends && <Crown className="h-4 w-4 text-amber-400" />}
                      {includeLegends ? 'Classic Legends' : 'Modern Database'}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {includeLegends
                        ? `+${CLASSIC_LEGENDS.length} prime legends as Free Agents`
                        : `${playableClubs.length} modern clubs across 14 divisions`}
                    </div>
                  </div>
                </div>

                {/* Selected Club Summary */}
                <div className="rounded-xl border border-zinc-800 bg-[#0c1219] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Starting Club
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className={`text-[11px] font-medium text-emerald-400 hover:text-emerald-300 ${FOCUS_RING}`}
                    >
                      {selectedClub ? 'Change Club' : 'Choose Club'}
                    </button>
                  </div>

                  {selectedClub && canTakeSelected ? (
                    <>
                      <div className="flex items-center gap-3">
                        <ClubCrest club={selectedClub} size="md" />
                        <div className="min-w-0">
                          <div className="truncate font-display text-xl font-bold text-zinc-100">
                            {selectedClub.name}
                          </div>
                          <div className="text-xs text-zinc-400">
                            {LEAGUES[selectedClub.leagueId ?? 'eng-1'].name} · {selectedClub.stadiumName}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 border-t border-zinc-800/80 pt-3 font-mono tabular-nums text-xs">
                        <div>
                          <span className="font-sans text-[10px] text-zinc-500 block">Strength</span>
                          <strong className="text-zinc-100">{selectedClub.strength}</strong>
                        </div>
                        <div>
                          <span className="font-sans text-[10px] text-zinc-500 block">Club Rep</span>
                          <strong className="text-zinc-100">{selectedClub.reputation}</strong>
                        </div>
                        <div>
                          <span className="font-sans text-[10px] text-zinc-500 block">Transfer Budget</span>
                          <strong className="text-emerald-400">{formatCurrency(selectedClub.budget)}</strong>
                        </div>
                        <div>
                          <span className="font-sans text-[10px] text-zinc-500 block">Wage Cap</span>
                          <strong className="text-zinc-200">{formatWage(selectedClub.wageBudget)}</strong>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="rounded-lg border border-dashed border-amber-500/40 bg-amber-500/8 p-4 text-center space-y-2">
                      <div className="text-xs font-medium text-amber-200">
                        You haven&apos;t selected a starting club yet.
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className={`rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 ${FOCUS_RING}`}
                      >
                        Go to Club Selection
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Always-Visible Pinned Setup Footer */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-[#0d131a] px-4 py-3 sm:px-6">
        {/* Compact Summary Pill */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {selectedClub && canTakeSelected ? (
            <button
              type="button"
              onClick={() => setStep(3)}
              className={`inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 pl-1.5 pr-3 py-1 text-xs text-zinc-100 hover:border-emerald-400 transition-colors ${FOCUS_RING}`}
            >
              <ClubCrest club={selectedClub} size="sm" />
              <span className="font-semibold truncate max-w-[140px]">{selectedClub.name}</span>
              <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                {formatCurrency(selectedClub.budget)}
              </span>
            </button>
          ) : (
            <span className="text-xs text-amber-300/90">
              {step === 3 ? 'Pick any unlocked club to continue' : 'No club selected yet'}
            </span>
          )}
          <span className="hidden md:inline text-[11px] text-zinc-500">
            {MANAGER_TIERS[tier].label} · {includeLegends ? 'Classic Legends' : 'Modern DB'}
          </span>
        </div>

        {/* Navigation & CTA */}
        <div className="flex items-center gap-2">
          {!fullScreen && (
            <button
              type="button"
              onClick={onClose}
              className={`rounded-md px-3 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors ${FOCUS_RING}`}
            >
              Cancel
            </button>
          )}
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as WizardStep)}
              className={`inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-[#111720] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors ${FOCUS_RING}`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          )}
          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as WizardStep)}
              className={`inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap ${FOCUS_RING}`}
            >
              {step === 3 ? 'Review & Kickoff' : 'Next'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!selectedClub || !canTakeSelected}
              onClick={handleConfirmStart}
              className={`rounded-md bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap ${FOCUS_RING}`}
            >
              {selectedClub ? 'Start Career' : 'Select a Club'}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center p-3 sm:p-5 overflow-hidden">
        {cardShell}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-[2px] overscroll-contain"
      onClick={onClose}
    >
      {cardShell}
    </div>
  );
}
