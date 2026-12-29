import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_INDIVIDUAL_INSTRUCTIONS,
  DEFAULT_TACTICAL_SLIDERS,
  FORMATIONS,
  POSITION_ALLOWED_ROLES,
  POSITION_DEFAULT_ROLE,
  TACTICAL_PRESETS,
  assignPlayersToSlots,
  deriveLabelsFromSliders,
  getEffectiveFormationSlots,
  inferPositionFromCoords,
} from '../data/formations';
import { getClubMinManagerRep } from '../data/leagues';
import { buildClubMap, fillScoutAutoAssignments } from '../utils/scouting';
import {
  buildDefaultSponsors,
  buildDynamicSponsorOffers,
  calculateFfpStatus,
  ensureUclStructure,
  formatFacilityBenefitLabel,
  getAvailableSponsorOffers,
  getClubWeeklyWageK,
  getTechEraMeta,
  getWorldTechEra,
  performCompetitionDraw,
} from '../data/competitions';
import {
  buildInitialManagers,
  buildPostMatchPressConference,
  buildUserManagerProfile,
  computeUserManagerIdentity,
  createDefaultManagerPlaystyleStats,
  getClubManagerName,
  MIND_GAME_ACTIONS,
} from '../data/managers';
import {
  computeClubStaffEffects,
  computeStaffWeeklyWage,
  ensureCompleteClubStaff,
  generateScoutMarket,
  generateStaffMarket,
  migrateLegacyScoutWages,
} from '../data/staff';
import { GUEST_EURO_CLUBS, getClubHistory, getReputationTier } from '../data/clubHistory';
import {
  ALL_PERSONALITIES,
  PLAYER_PERSONALITIES,
  getExpectedWageForPersonality,
  isTraitAllowedForPosition,
  pickPersonalityForSeed,
} from '../data/traits';
import {
  cleanNumericPlayerNames,
  cleanupDuplicateFreeAgents,
  createInitialGameState,
  estimateBaseValue,
  estimateWage,
  migrateSaveToFullEuropeanLeagues,
} from '../data/seed';
import {
  TRAINING_TEMPLATES,
  buildDefaultScoutsByReputation,
  buildDefaultTrainingState,
  computeWeeklyTrainingLoad,
  recommendPlayerTrainingFocus,
  resolveAssistedTrainingPlan,
} from '../data/training';
import {
  AI_CONTRACT_BACKLOG_THRESHOLD,
  AI_U21_SHORTAGE_THRESHOLD,
  advanceAfterUserCupMatch,
  advanceWeekAfterUserMatch,
  autoFixLineupEligibility,
  computeAiAvgU21PerClub,
  offerPlayerToClubs,
  runGlobalAiYouthIntake,
  buildAutoSquadLineup,
  buildRotatedSquadLineup,
  computeAiOneYearRatio,
  expirePendingIncomingBids,
  isPlayerBosmanEligible,
  MAX_ACADEMY_SIZE,
  rolloverToNextSeason,
  runAiContractRenewals,
  simulateMatchFull,
  switchUserClub,
  syncAutoSquadLineupIfEnabled,
  validateMatchdayLineup,
} from '../engine/simulation';
import {
  createNegotiation,
  evaluateClubOfferRound,
  evaluateIncomingCounterOffer,
  evaluateLoanProposal,
  evaluatePersonalTermsRound,
  formatPackageSummary,
  getPackageAnnualWageShareM,
  getPackageHeadlineTotal,
  normalizeContractOffer,
  normalizeTransferPackage,
} from '../engine/transfers';
import { getRetrainablePositions } from '../data/formations';
import {
  SAVE_STORAGE_KEY,
  deleteSaveSlot,
  listSaveSlotsMeta,
  persistGameState,
  readSaveFromIndexedDB,
  readSaveMeta,
  readSaveSlot,
  writeSaveSlot,
  type SaveSlotId,
  type SaveSlotMeta,
} from '../utils/saveStorage';
import { downloadSaveJson } from '../utils/saveExport';
import type {
  ActiveMatchSnapshot,
  AutoAcademyPolicy,
  AutoScoutingFocus,
  AutoTrainingPresetId,
  Club,
  ClubDelegation,
  ContractOffer,
  DashboardWidgetConfig,
  DashboardWidgetId,
  DevelopmentFocus,
  FacilityKey,
  FfpManualOverride,
  FormationId,
  GameState,
  IndividualPlayerInstructions,
  LiveEditorCheats,
  ManagerAppearance,
  ManagerRivalry,
  ManagerTier,
  MatchResult,
  MindGameActionId,
  PepTalkOption,
  Player,
  PlayerAttributes,
  PlayerRole,
  PlayerTrait,
  Position,
  PreSeasonTourOption,
  SavedCustomTactic,
  ScoutRegion,
  SponsorDeal,
  SponsorSlot,
  StaffDelegationMode,
  TacticalPresetId,
  TacticalSliders,
  TacticsConfig,
  TrainingFocus,
  TrainingIntensity,
  TrainingSessionId,
  TrainingTemplateId,
  TransferNegotiation,
  TransferPackage,
} from '../types/game';

export const PRE_SEASON_TOURS: PreSeasonTourOption[] = [
  { id: 'tour-usa', region: 'USA', city: 'New York & Los Angeles', revenueM: 6.5, minReputation: 68, fitnessGain: 12, marketabilityBoost: 3 },
  { id: 'tour-japan', region: 'Japan', city: 'Tokyo & Osaka', revenueM: 5.4, minReputation: 65, fitnessGain: 13, marketabilityBoost: 2 },
  { id: 'tour-middle-east', region: 'Middle East', city: 'Dubai & Riyadh', revenueM: 7.2, minReputation: 72, fitnessGain: 10, marketabilityBoost: 3 },
  { id: 'tour-australia', region: 'Australia', city: 'Melbourne & Sydney', revenueM: 4.8, minReputation: 60, fitnessGain: 14, marketabilityBoost: 2 },
  { id: 'tour-korea', region: 'South Korea', city: 'Seoul', revenueM: 4.5, minReputation: 58, fitnessGain: 13, marketabilityBoost: 2 },
  { id: 'tour-africa', region: 'Africa', city: 'Casablanca & Lagos', revenueM: 3.4, minReputation: 40, fitnessGain: 15, marketabilityBoost: 2 },
];

const STORAGE_KEY = SAVE_STORAGE_KEY;

export function hydrateSavedState(parsed: GameState): GameState {
  const userClub = parsed.clubs.find((c) => c.id === parsed.userClubId) ?? parsed.clubs[0];
        const defaultInstructions: Record<number, IndividualPlayerInstructions> = {};
        for (let i = 0; i < 11; i++) {
          defaultInstructions[i] = {
            ...DEFAULT_INDIVIDUAL_INSTRUCTIONS,
            ...(parsed.tactics?.slotInstructions?.[i] ?? {}),
          };
        }
        const needsPersonalityDiversify = (parsed.version ?? 0) < 5;
        const hydratedPlayers = parsed.players.map((p) => {
          const validPers = p.personality && ALL_PERSONALITIES.includes(p.personality) ? p.personality : undefined;
          const nextPers =
            !validPers || (needsPersonalityDiversify && (validPers === 'Determined' || validPers === 'Unflappable' || validPers === 'Leader'))
              ? pickPersonalityForSeed(`${p.id}-${p.name}`, p.traits ?? [])
              : validPers;
          return {
            ...p,
            personality: nextPers,
            playingTimeHappiness: p.playingTimeHappiness ?? 'Happy',
            consecutiveBenched: p.consecutiveBenched ?? 0,
            careerHistory: [...(p.careerHistory ?? [])].sort((a, b) => a.season - b.season),
          };
        });
        // Ensure guest clubs stay strictly out of domestic leagues (fix legacy migrated saves too)
        const guestEuroIdSet = new Set(GUEST_EURO_CLUBS.map((g) => g.club.id));
        const existingClubIds = new Set(parsed.clubs.map((c) => c.id));
        const normalizedExistingClubs: Club[] = parsed.clubs.map((c) => {
          const isGuest = Boolean(c.isGuestEuroClub || guestEuroIdSet.has(c.id));
          return {
            ...c,
            isGuestEuroClub: isGuest || undefined,
            leagueId: isGuest ? undefined : c.leagueId,
            reputationTier: c.reputationTier ?? getReputationTier(c.reputation),
            history: c.history ?? getClubHistory(c),
          };
        });
        const mergedClubs: Club[] = [
          ...normalizedExistingClubs,
          ...GUEST_EURO_CLUBS.filter((g) => !existingClubIds.has(g.club.id)).map((g) => ({
            ...g.club,
            leagueId: undefined,
            reputationTier: getReputationTier(g.club.reputation),
            played: 0,
            won: 0,
            drawn: 0,
            lost: 0,
            goalsFor: 0,
            goalsAgainst: 0,
            points: 0,
            form: [] as ('W' | 'D' | 'L')[],
            isGuestEuroClub: true,
            history: getClubHistory({
              ...g.club,
              leagueId: undefined,
              played: 0,
              won: 0,
              drawn: 0,
              lost: 0,
              goalsFor: 0,
              goalsAgainst: 0,
              points: 0,
              form: [],
            }),
          })),
        ];

        // Purge any corrupted domestic fixtures involving guest European clubs and rebuild standings cleanly if any existed
        const rawFixtures = parsed.fixtures ?? [];
        const cleanFixtures = rawFixtures.filter(
          (f) => !guestEuroIdSet.has(f.homeClubId) && !guestEuroIdSet.has(f.awayClubId),
        );
        const hadGuestFixtures = cleanFixtures.length !== rawFixtures.length;
        const repairedClubs: Club[] = hadGuestFixtures
          ? mergedClubs.map((c) => {
              if (c.isGuestEuroClub) {
                return { ...c, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0, form: [] };
              }
              const clubPlayed = cleanFixtures
                .filter((f) => f.played && f.result && (f.homeClubId === c.id || f.awayClubId === c.id))
                .sort((a, b) => a.week - b.week);
              let won = 0, drawn = 0, lost = 0, gf = 0, ga = 0;
              const form: ('W' | 'D' | 'L')[] = [];
              for (const f of clubPlayed) {
                const isHome = f.homeClubId === c.id;
                const gFor = isHome ? f.result!.homeGoals : f.result!.awayGoals;
                const gAg = isHome ? f.result!.awayGoals : f.result!.homeGoals;
                gf += gFor;
                ga += gAg;
                if (gFor > gAg) { won++; form.push('W'); }
                else if (gFor === gAg) { drawn++; form.push('D'); }
                else { lost++; form.push('L'); }
              }
              return {
                ...c,
                played: clubPlayed.length,
                won,
                drawn,
                lost,
                goalsFor: gf,
                goalsAgainst: ga,
                points: won * 3 + drawn,
                form: form.slice(-5),
              };
            })
          : mergedClubs;

        const targetLeagueId = parsed.userLeagueId ?? userClub?.leagueId ?? 'eng-1';
        const domesticClubCount = repairedClubs.filter(
          (c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === targetLeagueId,
        ).length;
        const totalWks = Math.max(22, (domesticClubCount - 1) * 2);

        const baseScouts = parsed.scouts ?? buildDefaultScoutsByReputation(userClub?.reputation ?? 72);
        const hasAfricaScout = baseScouts.some((s) => s.region === 'Africa');
        const hydratedScouts = hasAfricaScout
          ? baseScouts
          : [
              ...baseScouts,
              {
                id: 'scout-4',
                name: 'Amadou Diallo',
                region: 'Africa' as const,
                judgingAbility: Math.min(92, Math.max(58, Math.round((userClub?.reputation ?? 70) + 2))),
                judgingPotential: Math.min(94, Math.max(60, Math.round((userClub?.reputation ?? 70) + 4))),
                assignedPlayerIds: [],
                completedReports: 0,
              },
            ];

        const hydrated: GameState = {
          ...parsed,
          version: 6,
          clubs: repairedClubs,
          fixtures: cleanFixtures,
          scouts: migrateLegacyScoutWages(hydratedScouts),
          totalWeeks: totalWks,
          careerStarted: parsed.careerStarted ?? true,
          managerTier: parsed.managerTier ?? 'novice',
          managerReputation: parsed.managerReputation ?? 34,
          managerHistory: parsed.managerHistory ?? [],
          jobOffers: parsed.jobOffers ?? [],
          lastSeasonRecap: parsed.lastSeasonRecap ?? null,
          userLeagueId: targetLeagueId,
          players: hydratedPlayers,
          tactics: (() => {
            const baseTactics = {
              ...parsed.tactics,
              activePreset: parsed.tactics?.activePreset ?? 'custom',
              sliders: {
                ...DEFAULT_TACTICAL_SLIDERS,
                ...(parsed.tactics?.sliders ?? {}),
              },
              slotInstructions: defaultInstructions,
              customSlotPositions: parsed.tactics?.customSlotPositions ?? undefined,
            };
            if (parsed.delegation?.autoSquadSelection) {
              return buildAutoSquadLineup(
                hydratedPlayers.filter((p) => p.clubId === parsed.userClubId),
                baseTactics,
              );
            }
            return baseTactics;
          })(),
          savedTactics: parsed.savedTactics ?? [],
          training: (() => {
            const baseTr = parsed.training ?? buildDefaultTrainingState(userClub?.reputation ?? 72);
            return {
              ...baseTr,
              coaches: ensureCompleteClubStaff(baseTr.coaches ?? [], userClub?.reputation ?? 72),
            };
          })(),
          delegation: {
            trainingMode: parsed.delegation?.trainingMode ?? 'assisted',
            trainingPreset: parsed.delegation?.trainingPreset ?? 'balanced-fitness',
            scoutingMode: parsed.delegation?.scoutingMode ?? 'assisted',
            scoutingFocus: parsed.delegation?.scoutingFocus ?? 'balanced',
            academyMode: parsed.delegation?.academyMode ?? 'assisted',
            academyPolicy: parsed.delegation?.academyPolicy ?? 'balanced',
            autoSubsEnabled: parsed.delegation?.autoSubsEnabled ?? false,
            autoSquadSelection: parsed.delegation?.autoSquadSelection ?? false,
            assistantHandlesPress: parsed.delegation?.assistantHandlesPress ?? false,
            assistantHandlesPepTalks: parsed.delegation?.assistantHandlesPepTalks ?? false,
          },
          managerNationality: parsed.managerNationality ?? 'England',
          managerAppearance: parsed.managerAppearance ?? {
            outfit: 'suit-tie',
            suitColor: '#1e293b',
            accentColor: '#10b981',
            skinTone: '#d9a47a',
            hairStyle: 'short',
            hairColor: '#2c1e16',
            facialHair: 'stubble',
            glasses: false,
          },
          negotiations: parsed.negotiations ?? [],
          deferredObligations: parsed.deferredObligations ?? 0,
          mediaPressure: parsed.mediaPressure ?? 38,
          managerRivalries: parsed.managerRivalries ?? {},
          sponsors: parsed.sponsors ?? (userClub ? buildDefaultSponsors(userClub, parsed.facilities?.commercial?.level ?? 2) : []),
          sponsorOffers: parsed.sponsorOffers ?? (userClub ? buildDynamicSponsorOffers(userClub, parsed.facilities?.commercial?.level ?? 2, (parsed.trophiesWon ?? []).filter((t) => t.clubName === userClub.name).length, false) : []),
          seasonNetTransferSpend: parsed.seasonNetTransferSpend ?? 0,
          debtInterestPaid: parsed.debtInterestPaid ?? 0,
          ffpViolationWeeks: parsed.ffpViolationWeeks ?? 0,
          cups: ensureUclStructure(parsed.cups, repairedClubs, parsed.season ?? 1, userClub?.country ?? 'ENG', totalWks),
          trophiesWon: parsed.trophiesWon ?? [],
          seasonFinaleEvent: parsed.seasonFinaleEvent ?? null,
          sackedState: parsed.sackedState ?? null,
          youthIntakePendingNotice: parsed.youthIntakePendingNotice ?? false,
          pendingYouthIntake: Array.isArray(parsed.pendingYouthIntake) ? parsed.pendingYouthIntake : [],
          lastYouthIntakeSeason: parsed.lastYouthIntakeSeason ?? (parsed.season ?? 1),
          aiTransferCountThisSeason: parsed.aiTransferCountThisSeason ?? 0,
          legendsEnabled: parsed.legendsEnabled ?? hydratedPlayers.some((p) => p.isLegend),
          managers: (() => {
            const rawMgrs = parsed.managers ?? buildInitialManagers(repairedClubs, parsed.userClubId);
            const cleaned = rawMgrs.filter((m) => m.clubId !== parsed.userClubId || m.isUser || m.id === 'mgr-user');
            // Displace any predecessor AI manager who was occupying the user club
            const displaced = rawMgrs
              .filter((m) => m.clubId === parsed.userClubId && !m.isUser && m.id !== 'mgr-user')
              .map((m) => ({ ...m, clubId: null, seasonsAtClub: 0 }));
            const hasUser = cleaned.some((m) => m.isUser || m.id === 'mgr-user');
            const withUser = hasUser
              ? cleaned.map((m) =>
                  m.isUser || m.id === 'mgr-user'
                    ? { ...m, name: parsed.managerName, clubId: parsed.userClubId, isUser: true }
                    : m,
                )
              : userClub
                ? [
                    ...cleaned,
                    buildUserManagerProfile(userClub, {
                      userClubId: parsed.userClubId,
                      managerName: parsed.managerName,
                      nationality: parsed.managerNationality,
                      reputation: parsed.managerReputation,
                      formation: parsed.tactics?.formation,
                      mentality: parsed.tactics?.mentality,
                      trophiesWon: (parsed.trophiesWon ?? []).filter((t) => t.clubName === userClub.name).length,
                      seasonsAtClub: parsed.season ?? 1,
                      playstyleStats: parsed.userManagerStats,
                    }),
                  ]
                : cleaned;
            return [...withUser, ...displaced];
          })(),
          facilityTechEra: parsed.facilityTechEra ?? getWorldTechEra(parsed.season ?? 1),
          facilities: (() => {
            const facs = { ...parsed.facilities } as Record<FacilityKey, GameState['facilities'][FacilityKey]>;
            (Object.keys(facs) as FacilityKey[]).forEach((k) => {
              const f = facs[k];
              if (!f) return;
              const hydratedF = {
                ...f,
                techEra: f.techEra ?? 1,
                lastUpgradedSeason: f.lastUpgradedSeason ?? (parsed.season ?? 1),
                downgradedWarning: f.downgradedWarning ?? false,
              };
              hydratedF.benefitLabel = formatFacilityBenefitLabel(
                hydratedF,
                k === 'stadium' ? userClub?.stadiumCapacity : undefined,
              );
              facs[k] = hydratedF;
            });
            return facs;
          })(),
          aiManagerMovements: parsed.aiManagerMovements ?? [],
          staffMarket: parsed.staffMarket ?? generateStaffMarket(userClub?.reputation ?? 70, parsed.season ?? 1),
          scoutMarket: parsed.scoutMarket ?? generateScoutMarket(userClub?.reputation ?? 70, parsed.season ?? 1),
          liveEditorCheats: parsed.liveEditorCheats ?? { permanentFitness: false, injuryImmunity: false, freezeAttributes: false },
          userManagerStats: parsed.userManagerStats ?? createDefaultManagerPlaystyleStats(),
          seasonStartManagerAttrs:
            parsed.seasonStartManagerAttrs ??
            computeUserManagerIdentity(
              parsed.userManagerStats,
              parsed.managerReputation ?? 34,
              (parsed.trophiesWon ?? []).length,
              parsed.tactics?.mentality,
            ).attributes,
          managerTenureStartSeason: (() => {
            if (typeof parsed.managerTenureStartSeason === 'number' && parsed.managerTenureStartSeason >= 1) {
              return parsed.managerTenureStartSeason;
            }
            const hist = [...(parsed.managerHistory ?? [])].sort((a, b) => b.season - a.season);
            let start = parsed.season ?? 1;
            for (const h of hist) {
              if (h.clubId === parsed.userClubId) start = Math.min(start, h.season);
              else break;
            }
            return start;
          })(),
          ffpManualOverride: parsed.ffpManualOverride,
          preSeason: parsed.preSeason ?? { active: false, season: parsed.season ?? 1, friendlies: [], tour: null, completed: true },
          competitionHistory: parsed.competitionHistory ?? [],
          awardsHistory: (parsed.awardsHistory ?? []).map((seasonEntry) => {
            if (!userClub) return seasonEntry;
            const oldMgrName = getClubManagerName(userClub.id, userClub.name);
            return {
              ...seasonEntry,
              awards: seasonEntry.awards.map((a) =>
                a.isManager && a.clubName === userClub.name && a.playerName === oldMgrName
                  ? { ...a, playerName: parsed.managerName }
                  : a,
              ),
            };
          }),
          internationalBreaks: parsed.internationalBreaks ?? [],
          internationalTournaments: parsed.internationalTournaments ?? [],
          deadlineDayActive: parsed.deadlineDayActive ?? false,
          transferWindowAlertsSent: parsed.transferWindowAlertsSent ?? {},
          activeWindowAlert: parsed.activeWindowAlert ?? null,
          dismissedWindowAlerts: parsed.dismissedWindowAlerts ?? {},
          appliedPepTalkKeys: parsed.appliedPepTalkKeys ?? [],
          activeMatch: parsed.activeMatch ?? null,
        };
        let migrated = cleanNumericPlayerNames(cleanupDuplicateFreeAgents(migrateSaveToFullEuropeanLeagues(hydrated)));

        // Safe one-time AI contract renewal catch-up for legacy multi-season saves stuck at 1 yr left
        if (!migrated.aiContractCatchUpDone) {
          const oneYrRatio = computeAiOneYearRatio(migrated.players, migrated.userClubId);
          if (oneYrRatio >= AI_CONTRACT_BACKLOG_THRESHOLD) {
            const catchUp = runAiContractRenewals({
              players: migrated.players,
              clubs: migrated.clubs,
              userClubId: migrated.userClubId,
              season: migrated.season,
              week: migrated.week,
              totalWeeks: migrated.totalWeeks,
              mode: 'catch-up',
              existingNewsIds: new Set(migrated.news.map((n) => n.id)),
              maxNewsItems: 1,
            });
            migrated = {
              ...migrated,
              players: catchUp.players,
              aiContractCatchUpDone: true,
              news: catchUp.newsItems.length > 0 ? [...catchUp.newsItems, ...migrated.news].slice(0, 60) : migrated.news,
            };
          } else {
            migrated = { ...migrated, aiContractCatchUpDone: true };
          }
        }

        // Safe one-time AI newgen catch-up for existing Season 2+ saves lacking U21 prospects
        if (!migrated.aiYouthCatchUpDone) {
          if (migrated.season >= 2) {
            const avgU21 = computeAiAvgU21PerClub(migrated.players, migrated.clubs, migrated.userClubId);
            if (avgU21 < AI_U21_SHORTAGE_THRESHOLD) {
              const youthWave = runGlobalAiYouthIntake({
                players: migrated.players,
                clubs: migrated.clubs,
                userClubId: migrated.userClubId,
                season: migrated.season,
                mode: 'catch-up',
              });
              migrated = {
                ...migrated,
                players: youthWave.players,
                aiYouthCatchUpDone: true,
                news: youthWave.newsItems.length > 0 ? [...youthWave.newsItems, ...migrated.news].slice(0, 60) : migrated.news,
              };
            } else {
              migrated = { ...migrated, aiYouthCatchUpDone: true };
            }
          } else {
            migrated = { ...migrated, aiYouthCatchUpDone: true };
          }
        }

        if (!migrated.transferWindowOpen) {
          const exp = expirePendingIncomingBids(migrated.bids, migrated.season, migrated.week);
          if (exp.expiredCount > 0) {
            return {
              ...migrated,
              bids: exp.bids,
              news: exp.newsItem ? [exp.newsItem, ...migrated.news].slice(0, 60) : migrated.news,
            };
          }
        }
        return migrated;
}

function loadSavedState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GameState;
      if (parsed && parsed.version >= 3 && Array.isArray(parsed.clubs) && Array.isArray(parsed.players)) {
        return hydrateSavedState(parsed);
      }
    }
  } catch {
    // ignore corrupt save
  }
  // careerStarted: false ensures user chooses their own manager tier, league & club first!
  return createInitialGameState('leeds', { careerStarted: false, managerTier: 'novice' });
}

export function useGameState() {
  const [state, setState] = useState<GameState>(loadSavedState);
  const [toast, setToast] = useState<{ text: string; tone: 'emerald' | 'amber' | 'rose' } | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(() => readSaveMeta()?.savedAt ?? null);
  const [saveSlots, setSaveSlots] = useState<SaveSlotMeta[]>(() => listSaveSlotsMeta());
  const stateRef = useRef<GameState>(state);
  const skipFirstSaveRef = useRef(true);
  stateRef.current = state;

  const showToast = useCallback((text: string, tone: 'emerald' | 'amber' | 'rose' = 'emerald') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3400);
  }, []);

  // Recover newer / full save from IndexedDB if localStorage was empty or older
  useEffect(() => {
    let cancelled = false;
    void readSaveFromIndexedDB().then((idbSave) => {
      if (cancelled || !idbSave?.state) return;
      const localMeta = readSaveMeta();
      const idbNewer = !localMeta || idbSave.meta.savedAt > localMeta.savedAt + 500;
      const localNotStartedButIdbStarted = !stateRef.current.careerStarted && idbSave.state.careerStarted;
      if ((idbNewer || localNotStartedButIdbStarted) && Array.isArray(idbSave.state.clubs) && Array.isArray(idbSave.state.players)) {
        setState(hydrateSavedState(idbSave.state));
        setLastSavedAt(idbSave.meta.savedAt);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Automatic debounced persistence to both IndexedDB and compacted localStorage
  useEffect(() => {
    if (skipFirstSaveRef.current) {
      skipFirstSaveRef.current = false;
      return;
    }
    if (!state.careerStarted) return;
    const timer = window.setTimeout(() => {
      const res = persistGameState(stateRef.current);
      if (res.ok) setLastSavedAt(res.savedAt);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Guaranteed flush when app is backgrounded, closed, or switched on Android/iOS/Desktop
  useEffect(() => {
    const flushSave = () => {
      if (!stateRef.current.careerStarted) return;
      persistGameState(stateRef.current);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushSave();
    };
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushSave);
      window.removeEventListener('beforeunload', flushSave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const refreshSaveSlots = useCallback(() => {
    setSaveSlots(listSaveSlotsMeta());
  }, []);

  const saveGameNow = useCallback(() => {
    const res = persistGameState(stateRef.current);
    if (res.ok) {
      setLastSavedAt(res.savedAt);
      const t = new Date(res.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (res.quotaExceeded) {
        showToast(`Saved to IndexedDB (${t}) — localStorage quota full. Consider exporting a JSON backup.`, 'amber');
      } else {
        showToast(`Game saved (${t})`, 'emerald');
      }
    } else {
      showToast(res.error ?? 'Could not save game — check device storage', 'rose');
    }
    return res.ok;
  }, [showToast]);

  const saveToSlot = useCallback(
    async (slotId: SaveSlotId, customLabel?: string): Promise<boolean> => {
      const res = await writeSaveSlot(slotId, stateRef.current, customLabel);
      if (res.ok) {
        refreshSaveSlots();
        const clubName = res.meta?.clubName ?? 'Career';
        showToast(`Saved ${clubName} (S${stateRef.current.season} Wk ${stateRef.current.week}) to Slot ${slotId}`, 'emerald');
        return true;
      }
      showToast(res.error ?? `Could not save to Slot ${slotId}.`, 'rose');
      return false;
    },
    [refreshSaveSlots, showToast],
  );

  const loadFromSlot = useCallback(
    async (slotId: SaveSlotId): Promise<boolean> => {
      const slotData = await readSaveSlot(slotId);
      if (!slotData?.state) {
        showToast(`Slot ${slotId} is empty or could not be read.`, 'rose');
        return false;
      }
      try {
        const hydrated = hydrateSavedState({ ...slotData.state, careerStarted: true });
        setState(hydrated);
        const res = persistGameState(hydrated);
        if (res.ok) setLastSavedAt(res.savedAt);
        const clubName = hydrated.clubs.find((c) => c.id === hydrated.userClubId)?.name ?? 'Career';
        if (res.quotaExceeded && !res.ok) {
          showToast(`Loaded ${clubName}, but device storage quota is full. Export a JSON backup to keep progress safe.`, 'amber');
        } else {
          showToast(`Loaded ${clubName} (S${hydrated.season} Wk ${hydrated.week}) from Slot ${slotId}`, 'emerald');
        }
        return true;
      } catch (err) {
        showToast(
          err instanceof Error ? `Could not load Slot ${slotId}: ${err.message}` : `Could not load Slot ${slotId}.`,
          'rose',
        );
        return false;
      }
    },
    [showToast],
  );

  const deleteSlot = useCallback(
    async (slotId: SaveSlotId): Promise<boolean> => {
      await deleteSaveSlot(slotId);
      refreshSaveSlots();
      showToast(`Deleted Save Slot ${slotId}`, 'amber');
      return true;
    },
    [refreshSaveSlots, showToast],
  );

  const exportActiveCareer = useCallback((): { ok: boolean; filename: string } => {
    const res = downloadSaveJson(stateRef.current);
    if (res.ok) {
      showToast(`Exported backup: ${res.filename}`, 'emerald');
    } else {
      showToast(res.error ?? 'Failed to export backup file.', 'rose');
    }
    return { ok: res.ok, filename: res.filename };
  }, [showToast]);

  const exportSlot = useCallback(
    async (slotId: SaveSlotId): Promise<boolean> => {
      const slotData = await readSaveSlot(slotId);
      if (!slotData?.state) {
        showToast(`Slot ${slotId} is empty or could not be read.`, 'rose');
        return false;
      }
      const res = downloadSaveJson(slotData.state);
      if (res.ok) {
        showToast(`Exported Slot ${slotId}: ${res.filename}`, 'emerald');
        return true;
      }
      showToast(res.error ?? `Failed to export Slot ${slotId}.`, 'rose');
      return false;
    },
    [showToast],
  );

  const importSaveToSlot = useCallback(
    async (rawState: GameState, slotId: SaveSlotId, customLabel?: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const hydrated = hydrateSavedState({ ...rawState, careerStarted: true });
        const res = await writeSaveSlot(slotId, hydrated, customLabel);
        if (!res.ok) {
          const msg = res.error ?? `Could not import backup into Slot ${slotId}.`;
          showToast(msg, 'rose');
          return { ok: false, error: msg };
        }
        refreshSaveSlots();
        const clubName = res.meta?.clubName ?? 'Career';
        showToast(`Imported ${clubName} (S${hydrated.season} Wk ${hydrated.week}) into Slot ${slotId}`, 'emerald');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? `Backup hydration failed: ${err.message}` : 'Backup hydration failed.';
        showToast(msg, 'rose');
        return { ok: false, error: msg };
      }
    },
    [refreshSaveSlots, showToast],
  );

  const importSaveAndLoad = useCallback(
    (rawState: GameState): { ok: boolean; error?: string } => {
      try {
        const hydrated = hydrateSavedState({ ...rawState, careerStarted: true });
        setState(hydrated);
        const res = persistGameState(hydrated);
        if (res.ok) setLastSavedAt(res.savedAt);
        const clubName = hydrated.clubs.find((c) => c.id === hydrated.userClubId)?.name ?? 'Career';
        if (res.quotaExceeded) {
          showToast(
            res.ok
              ? `Loaded ${clubName} (localStorage quota full — saved to IndexedDB)`
              : `Loaded ${clubName}, but storage quota is full. Free browser storage to keep changes.`,
            'amber',
          );
        } else {
          showToast(`Loaded backup: ${clubName} (S${hydrated.season} Wk ${hydrated.week})`, 'emerald');
        }
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? `Backup hydration failed: ${err.message}` : 'Backup hydration failed.';
        showToast(msg, 'rose');
        return { ok: false, error: msg };
      }
    },
    [showToast],
  );

  const saveActiveMatch = useCallback((snapshot: ActiveMatchSnapshot | null) => {
    setState((prev) => {
      const next: GameState = { ...prev, activeMatch: snapshot };
      const res = persistGameState(next);
      if (res.ok) setLastSavedAt(res.savedAt);
      return next;
    });
  }, []);

  const startNewCareer = useCallback(
    (
      clubId: string,
      managerName: string,
      managerTier: ManagerTier = 'novice',
      managerNationality?: string,
      managerAppearance?: ManagerAppearance,
      includeLegends = false,
    ) => {
      const fresh = createInitialGameState(clubId, {
        managerName,
        managerNationality,
        managerAppearance,
        managerTier,
        careerStarted: true,
        includeLegends,
      });
      setState(fresh);
      showToast(
        includeLegends
          ? `Career started at ${fresh.clubs.find((c) => c.id === clubId)?.name} — Classic Legends unlocked as Free Agents!`
          : `Career started at ${fresh.clubs.find((c) => c.id === clubId)?.name}`,
        'emerald',
      );
    },
    [showToast],
  );

  const acceptJobOffer = useCallback(
    (targetClubId: string): { ok: boolean; message: string } => {
      const club = state.clubs.find((c) => c.id === targetClubId);
      if (!club) return { ok: false, message: 'Club not found.' };
      if (club.id === state.userClubId) return { ok: false, message: 'You already manage this club.' };
      const minRep = getClubMinManagerRep(club);
      if (state.managerReputation < minRep && state.phase !== 'season-end') {
        showToast(`${club.name} requires ${minRep}+ reputation (yours is ${state.managerReputation})`, 'rose');
        return { ok: false, message: `Requires ${minRep}+ manager reputation.` };
      }

      setState((prev) => {
        // If accepting at end of season, roll over promotion/relegation & update history/rep first!
        const base = prev.phase === 'season-end' ? rolloverToNextSeason(prev) : prev;
        const target = base.clubs.find((c) => c.id === targetClubId);
        if (!target) return base;
        const reqRep = getClubMinManagerRep(target);
        if (base.managerReputation < reqRep) {
          showToast(`${target.name} turned down your application (requires ${reqRep}+ rep)`, 'rose');
          return base;
        }
        const switched = switchUserClub(base, targetClubId);
        showToast(`Appointed manager of ${target.name}!`, 'emerald');
        return switched;
      });
      return { ok: true, message: `Move to ${club.name} confirmed.` };
    },
    [state.clubs, state.userClubId, state.managerReputation, state.phase, showToast],
  );

  // Tactics actions
  const setFormation = useCallback(
    (formation: FormationId) => {
      setState((prev) => {
        const f = FORMATIONS[formation];
        const seniorSquad = prev.players.filter((p) => p.clubId === prev.userClubId && !p.isYouthProspect);
        const currentXI = prev.tactics.slotPlayerIds
          .map((id) => seniorSquad.find((p) => p.id === id))
          .filter((p): p is Player => Boolean(p));
        const pool = currentXI.length === f.slots.length ? currentXI : seniorSquad;
        const remappedIds = assignPlayersToSlots(pool, f.slots, { preferHealthy: currentXI.length !== f.slots.length });
        const remappedSet = new Set(remappedIds);
        const nextBench = seniorSquad
          .filter((p) => !remappedSet.has(p.id))
          .sort((a, b) => Number(Boolean(a.injury)) - Number(Boolean(b.injury)) || b.overall - a.overall)
          .slice(0, 9)
          .map((p) => p.id);
        const prevMgrStats = prev.userManagerStats ?? createDefaultManagerPlaystyleStats();
        return {
          ...prev,
          userManagerStats: { ...prevMgrStats, tacticalChanges: prevMgrStats.tacticalChanges + 1 },
          tactics: {
            ...prev.tactics,
            formation,
            activePreset: 'custom',
            slotPlayerIds: remappedIds,
            slotRoles: f.slots.map((s) => s.defaultRole),
            customSlotPositions: undefined,
            benchPlayerIds: prev.tactics.benchPlayerIds.every((id) => !remappedSet.has(id) && seniorSquad.some((p) => p.id === id))
              ? prev.tactics.benchPlayerIds
              : nextBench,
          },
        };
      });
      showToast(`Formation changed to ${formation} — players auto-fitted to best positions`, 'emerald');
    },
    [showToast],
  );

  const applyTacticalPreset = useCallback(
    (presetId: TacticalPresetId) => {
      const preset = TACTICAL_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      const f = FORMATIONS[preset.formation];
      setState((prev) => {
        const seniorSquad = prev.players.filter((p) => p.clubId === prev.userClubId && !p.isYouthProspect);
        const currentXI = prev.tactics.slotPlayerIds
          .map((id) => seniorSquad.find((p) => p.id === id))
          .filter((p): p is Player => Boolean(p));
        const pool = currentXI.length === f.slots.length ? currentXI : seniorSquad;
        const remappedIds = assignPlayersToSlots(pool, f.slots, { preferHealthy: currentXI.length !== f.slots.length });
        const remappedSet = new Set(remappedIds);
        const safeBench = prev.tactics.benchPlayerIds.every((id) => !remappedSet.has(id) && seniorSquad.some((p) => p.id === id))
          ? prev.tactics.benchPlayerIds
          : seniorSquad
              .filter((p) => !remappedSet.has(p.id))
              .sort((a, b) => Number(Boolean(a.injury)) - Number(Boolean(b.injury)) || b.overall - a.overall)
              .slice(0, 9)
              .map((p) => p.id);
        const prevMgrStats = prev.userManagerStats ?? createDefaultManagerPlaystyleStats();
        return {
          ...prev,
          userManagerStats: { ...prevMgrStats, tacticalChanges: prevMgrStats.tacticalChanges + 1 },
          tactics: {
            ...prev.tactics,
            activePreset: presetId,
            formation: preset.formation,
            mentality: preset.mentality,
            passing: preset.passing,
            tempo: preset.tempo,
            pressing: preset.pressing,
            defensiveLine: preset.defensiveLine,
            width: preset.width,
            transition: preset.transition,
            setPieceFocus: preset.setPieceFocus,
            sliders: { ...preset.sliders },
            slotPlayerIds: remappedIds,
            slotRoles: f.slots.map((s) => s.defaultRole),
            customSlotPositions: undefined,
            benchPlayerIds: safeBench,
          },
        };
      });
      showToast(`Applied ${preset.name} (${preset.formation}) — XI auto-fitted`, 'emerald');
    },
    [showToast],
  );

  const setTacticalSlider = useCallback(<K extends keyof TacticalSliders>(key: K, value: number) => {
    setState((prev) => {
      const nextSliders: TacticalSliders = {
        ...prev.tactics.sliders,
        [key]: Math.max(0, Math.min(100, Math.round(value))),
      };
      const derived = deriveLabelsFromSliders(nextSliders);
      return {
        ...prev,
        tactics: {
          ...prev.tactics,
          activePreset: 'custom',
          sliders: nextSliders,
          ...derived,
        },
      };
    });
  }, []);

  const setSlotInstruction = useCallback(
    <K extends keyof IndividualPlayerInstructions>(
      slotIndex: number,
      key: K,
      value: IndividualPlayerInstructions[K],
    ) => {
      setState((prev) => {
        const current = prev.tactics.slotInstructions?.[slotIndex] ?? DEFAULT_INDIVIDUAL_INSTRUCTIONS;
        return {
          ...prev,
          tactics: {
            ...prev.tactics,
            activePreset: 'custom',
            slotInstructions: {
              ...prev.tactics.slotInstructions,
              [slotIndex]: {
                ...current,
                [key]: value,
              },
            },
          },
        };
      });
    },
    [],
  );

  const resetSlotInstructions = useCallback((slotIndex: number) => {
    setState((prev) => ({
      ...prev,
      tactics: {
        ...prev.tactics,
        slotInstructions: {
          ...prev.tactics.slotInstructions,
          [slotIndex]: { ...DEFAULT_INDIVIDUAL_INSTRUCTIONS },
        },
      },
    }));
  }, []);

  const updateTacticField = useCallback(<K extends keyof TacticsConfig>(key: K, value: TacticsConfig[K]) => {
    setState((prev) => {
      const nextSliders = { ...prev.tactics.sliders };
      if (key === 'mentality') {
        const map: Record<string, number> = { Defensive: 20, Cautious: 36, Balanced: 52, Positive: 70, Attacking: 88 };
        nextSliders.mentality = map[value as string] ?? nextSliders.mentality;
      } else if (key === 'pressing') {
        const map: Record<string, number> = { 'Low Block': 20, 'Mid Block': 46, 'High Press': 70, Gegenpress: 92 };
        nextSliders.pressing = map[value as string] ?? nextSliders.pressing;
      } else if (key === 'passing') {
        const map: Record<string, number> = { Short: 20, Mixed: 50, Direct: 82 };
        nextSliders.passingDirectness = map[value as string] ?? nextSliders.passingDirectness;
      } else if (key === 'tempo') {
        const map: Record<string, number> = { Low: 28, Standard: 52, High: 82 };
        nextSliders.tempo = map[value as string] ?? nextSliders.tempo;
      } else if (key === 'defensiveLine') {
        const map: Record<string, number> = { Deep: 22, Standard: 52, High: 82 };
        nextSliders.defensiveLine = map[value as string] ?? nextSliders.defensiveLine;
      } else if (key === 'width') {
        const map: Record<string, number> = { Narrow: 28, Balanced: 52, Wide: 82 };
        nextSliders.width = map[value as string] ?? nextSliders.width;
      }
      return {
        ...prev,
        tactics: {
          ...prev.tactics,
          activePreset: 'custom',
          [key]: value,
          sliders: nextSliders,
        },
      };
    });
  }, []);

  const setSlotRole = useCallback((slotIndex: number, role: PlayerRole) => {
    setState((prev) => {
      const nextRoles = [...prev.tactics.slotRoles];
      nextRoles[slotIndex] = role;
      return { ...prev, tactics: { ...prev.tactics, activePreset: 'custom', slotRoles: nextRoles } };
    });
  }, []);

  const swapPlayersInLineup = useCallback((slotIndex: number, targetPlayerId: string) => {
    setState((prev) => {
      const slots = [...prev.tactics.slotPlayerIds];
      const bench = prev.tactics.benchPlayerIds.filter(Boolean);
      const currentInSlot = slots[slotIndex] ?? '';
      if (currentInSlot === targetPlayerId) return prev;

      const otherSlotIdx = slots.indexOf(targetPlayerId);
      if (otherSlotIdx !== -1) {
        slots[otherSlotIdx] = currentInSlot;
        slots[slotIndex] = targetPlayerId;
      } else {
        const benchIdx = bench.indexOf(targetPlayerId);
        slots[slotIndex] = targetPlayerId;
        if (benchIdx !== -1) {
          if (currentInSlot) {
            bench[benchIdx] = currentInSlot;
          } else {
            bench.splice(benchIdx, 1);
          }
        } else if (currentInSlot && !bench.includes(currentInSlot) && bench.length < 9) {
          // Moving someone from Reserves into the XI puts the displaced starter onto the bench cleanly!
          bench.push(currentInSlot);
        }
      }
      const wasAuto = Boolean(prev.delegation?.autoSquadSelection);
      return {
        ...prev,
        tactics: { ...prev.tactics, slotPlayerIds: slots, benchPlayerIds: bench },
        delegation: wasAuto && prev.delegation
          ? { ...prev.delegation, autoSquadSelection: false }
          : prev.delegation,
      };
    });
    if (state.delegation?.autoSquadSelection) {
      showToast('Manual lineup change — Auto Squad switched OFF', 'amber');
    }
  }, [state.delegation?.autoSquadSelection, showToast]);

  const swapTwoSlots = useCallback((slotA: number, slotB: number) => {
    if (slotA === slotB || slotA < 0 || slotB < 0 || slotA > 10 || slotB > 10) return;
    setState((prev) => {
      const slots = [...prev.tactics.slotPlayerIds];
      [slots[slotA], slots[slotB]] = [slots[slotB], slots[slotA]];
      const wasAuto = Boolean(prev.delegation?.autoSquadSelection);
      return {
        ...prev,
        tactics: { ...prev.tactics, slotPlayerIds: slots },
        delegation: wasAuto && prev.delegation
          ? { ...prev.delegation, autoSquadSelection: false }
          : prev.delegation,
      };
    });
    if (state.delegation?.autoSquadSelection) {
      showToast('Manual lineup change — Auto Squad switched OFF', 'amber');
    }
  }, [state.delegation?.autoSquadSelection, showToast]);

  const autoFitCurrentXI = useCallback(() => {
    setState((prev) => {
      const slots = getEffectiveFormationSlots(prev.tactics);
      const seniorSquad = prev.players.filter((p) => p.clubId === prev.userClubId && !p.isYouthProspect);
      const currentXI = prev.tactics.slotPlayerIds
        .map((id) => seniorSquad.find((p) => p.id === id))
        .filter((p): p is Player => Boolean(p));
      if (currentXI.length < slots.length) {
        const picked = assignPlayersToSlots(seniorSquad, slots, { preferHealthy: true });
        return { ...prev, tactics: { ...prev.tactics, slotPlayerIds: picked } };
      }
      const nextSlots = assignPlayersToSlots(currentXI, slots, { preferHealthy: false, fitnessWeight: 0 });
      return {
        ...prev,
        tactics: { ...prev.tactics, slotPlayerIds: nextSlots },
      };
    });
    showToast('Rearranged starting XI into best natural positions', 'emerald');
  }, [showToast]);

  const autoPickBestXI = useCallback(() => {
    setState((prev) => {
      const seniorSquad = prev.players.filter((p) => p.clubId === prev.userClubId && !p.isYouthProspect);
      return {
        ...prev,
        tactics: buildAutoSquadLineup(seniorSquad, prev.tactics),
      };
    });
    showToast('Assistant picked fittest best XI & 9-player bench', 'emerald');
  }, [showToast]);

  const rotateSquadXI = useCallback(() => {
    setState((prev) => {
      const seniorSquad = prev.players.filter((p) => p.clubId === prev.userClubId && !p.isYouthProspect);
      const { tactics, swappedCount } = buildRotatedSquadLineup(seniorSquad, prev.tactics);
      if (swappedCount === 0) {
        showToast('Starting XI is already your freshest natural lineup', 'amber');
        return prev;
      }
      showToast(
        `Rotated ${swappedCount} tired starter${swappedCount === 1 ? '' : 's'} for fresh legs (GK preserved)`,
        'emerald',
      );
      return { ...prev, tactics };
    });
  }, [showToast]);

  const autoFixLineup = useCallback(() => {
    setState((prev) => {
      const { tactics, replacedStarters, clearedBench, pulledYouthCount } = autoFixLineupEligibility(
        prev.players,
        prev.userClubId,
        prev.tactics,
      );
      const parts: string[] = [];
      if (replacedStarters > 0) parts.push(`${replacedStarters} starter${replacedStarters === 1 ? '' : 's'} replaced`);
      if (clearedBench > 0) parts.push(`${clearedBench} bench spot${clearedBench === 1 ? '' : 's'} cleaned`);
      if (pulledYouthCount > 0) parts.push(`${pulledYouthCount} academy cover pulled`);
      showToast(
        parts.length > 0 ? `Lineup fixed: ${parts.join(', ')}` : 'Lineup is already fully eligible',
        parts.length > 0 ? 'emerald' : 'amber',
      );
      return { ...prev, tactics };
    });
  }, [showToast]);

  const clearUnavailableBench = useCallback(() => {
    setState((prev) => {
      const report = validateMatchdayLineup(prev.players, prev.userClubId, prev.tactics);
      if (report.benchIssues.length === 0) return prev;
      const badBenchIndices = new Set(report.benchIssues.map((i) => i.slotIndex));
      const nextBench = (prev.tactics.benchPlayerIds ?? []).filter((_, idx) => !badBenchIndices.has(idx));
      showToast(
        `Removed ${badBenchIndices.size} unavailable player${badBenchIndices.size === 1 ? '' : 's'} from bench`,
        'emerald',
      );
      return {
        ...prev,
        tactics: { ...prev.tactics, benchPlayerIds: nextBench },
      };
    });
  }, [showToast]);

  const setSlotPosition = useCallback((slotIndex: number, position: Position) => {
    setState((prev) => {
      const effective = getEffectiveFormationSlots(prev.tactics);
      const current = effective[slotIndex];
      if (!current) return prev;
      const nextCustom = { ...(prev.tactics.customSlotPositions ?? {}) };
      nextCustom[slotIndex] = { position, x: current.x, y: current.y };
      const nextRoles = [...prev.tactics.slotRoles];
      if (!POSITION_ALLOWED_ROLES[position].includes(nextRoles[slotIndex])) {
        nextRoles[slotIndex] = POSITION_DEFAULT_ROLE[position];
      }
      return {
        ...prev,
        tactics: {
          ...prev.tactics,
          activePreset: 'custom',
          customSlotPositions: nextCustom,
          slotRoles: nextRoles,
        },
      };
    });
  }, []);

  const moveSlotCoords = useCallback((slotIndex: number, x: number, y: number, autoUpdatePosition = true) => {
    const cx = Math.max(8, Math.min(92, Math.round(x)));
    const cy = Math.max(11, Math.min(91, Math.round(y)));
    setState((prev) => {
      const effective = getEffectiveFormationSlots(prev.tactics);
      const current = effective[slotIndex];
      if (!current) return prev;
      const nextPos = autoUpdatePosition ? inferPositionFromCoords(cx, cy) : current.position;
      const nextCustom = { ...(prev.tactics.customSlotPositions ?? {}) };
      nextCustom[slotIndex] = { position: nextPos, x: cx, y: cy };
      const nextRoles = [...prev.tactics.slotRoles];
      if (nextPos !== current.position && !POSITION_ALLOWED_ROLES[nextPos].includes(nextRoles[slotIndex])) {
        nextRoles[slotIndex] = POSITION_DEFAULT_ROLE[nextPos];
      }
      return {
        ...prev,
        tactics: {
          ...prev.tactics,
          activePreset: 'custom',
          customSlotPositions: nextCustom,
          slotRoles: nextRoles,
        },
      };
    });
  }, []);

  const resetFormationShape = useCallback(() => {
    setState((prev) => {
      const f = FORMATIONS[prev.tactics.formation];
      return {
        ...prev,
        tactics: {
          ...prev.tactics,
          customSlotPositions: undefined,
          slotRoles: f.slots.map((s) => s.defaultRole),
        },
      };
    });
    showToast('Reset slot positions back to formation template', 'emerald');
  }, [showToast]);

  // Custom Tactics Library (Build From Scratch & Save/Load/Delete)
  const saveCustomTactic = useCallback(
    (name: string, summary: string, customOverride?: Partial<TacticsConfig>) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      setState((prev) => {
        const baseT = { ...prev.tactics, ...(customOverride ?? {}) };
        const sliders = customOverride?.sliders ? { ...customOverride.sliders } : { ...baseT.sliders };
        const derived = deriveLabelsFromSliders(sliders);
        const item: SavedCustomTactic = {
          id: `ct-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          name: cleanName,
          summary: summary.trim() || 'Custom manager blueprint.',
          formation: baseT.formation,
          mentality: customOverride?.mentality ?? derived.mentality,
          passing: customOverride?.passing ?? derived.passing,
          tempo: customOverride?.tempo ?? derived.tempo,
          pressing: customOverride?.pressing ?? derived.pressing,
          defensiveLine: customOverride?.defensiveLine ?? derived.defensiveLine,
          width: customOverride?.width ?? derived.width,
          transition: baseT.transition,
          setPieceFocus: baseT.setPieceFocus,
          sliders,
          phases: baseT.phases ? { ...baseT.phases } : undefined,
          customSlotPositions: baseT.customSlotPositions ? { ...baseT.customSlotPositions } : undefined,
        };
        const seniorSquad = prev.players.filter((p) => p.clubId === prev.userClubId && !p.isYouthProspect);
        const slots = getEffectiveFormationSlots({ formation: item.formation, customSlotPositions: item.customSlotPositions });
        const remappedIds = assignPlayersToSlots(seniorSquad, slots, { preferHealthy: true });
        return {
          ...prev,
          savedTactics: [item, ...(prev.savedTactics ?? []).filter((t) => t.name !== cleanName)].slice(0, 12),
          tactics: {
            ...prev.tactics,
            activePreset: 'custom',
            customTacticName: item.name,
            formation: item.formation,
            mentality: item.mentality,
            passing: item.passing,
            tempo: item.tempo,
            pressing: item.pressing,
            defensiveLine: item.defensiveLine,
            width: item.width,
            transition: item.transition,
            setPieceFocus: item.setPieceFocus,
            sliders: { ...item.sliders },
            phases: item.phases ? { ...item.phases } : undefined,
            customSlotPositions: item.customSlotPositions ? { ...item.customSlotPositions } : undefined,
            slotPlayerIds: customOverride ? remappedIds : prev.tactics.slotPlayerIds,
            slotRoles: customOverride ? slots.map((s) => s.defaultRole) : prev.tactics.slotRoles,
          },
        };
      });
      showToast(`Saved & applied custom tactic "${cleanName}"`, 'emerald');
    },
    [showToast],
  );

  const loadCustomTactic = useCallback(
    (tacticId: string) => {
      setState((prev) => {
        const item = (prev.savedTactics ?? []).find((t) => t.id === tacticId);
        if (!item) return prev;
        const seniorSquad = prev.players.filter((p) => p.clubId === prev.userClubId && !p.isYouthProspect);
        const slots = getEffectiveFormationSlots({ formation: item.formation, customSlotPositions: item.customSlotPositions });
        const currentXI = prev.tactics.slotPlayerIds
          .map((id) => seniorSquad.find((p) => p.id === id))
          .filter((p): p is Player => Boolean(p));
        const remappedIds = assignPlayersToSlots(currentXI.length === 11 ? currentXI : seniorSquad, slots, { preferHealthy: true });
        showToast(`Loaded "${item.name}" (${item.formation})`, 'emerald');
        return {
          ...prev,
          tactics: {
            ...prev.tactics,
            activePreset: 'custom',
            customTacticName: item.name,
            formation: item.formation,
            mentality: item.mentality,
            passing: item.passing,
            tempo: item.tempo,
            pressing: item.pressing,
            defensiveLine: item.defensiveLine,
            width: item.width,
            transition: item.transition,
            setPieceFocus: item.setPieceFocus,
            sliders: { ...item.sliders },
            phases: item.phases ? { ...item.phases } : undefined,
            customSlotPositions: item.customSlotPositions ? { ...item.customSlotPositions } : undefined,
            slotPlayerIds: remappedIds,
            slotRoles: slots.map((s) => s.defaultRole),
          },
        };
      });
    },
    [showToast],
  );

  const deleteCustomTactic = useCallback(
    (tacticId: string) => {
      setState((prev) => ({
        ...prev,
        savedTactics: (prev.savedTactics ?? []).filter((t) => t.id !== tacticId),
      }));
      showToast('Deleted custom tactic', 'amber');
    },
    [showToast],
  );

  // Training Ground actions
  const applyTrainingTemplate = useCallback(
    (templateId: TrainingTemplateId) => {
      const tpl = TRAINING_TEMPLATES[templateId];
      if (!tpl) return;
      setState((prev) => {
        const clubRep = prev.clubs.find((c) => c.id === prev.userClubId)?.reputation ?? 70;
        const curr = prev.training ?? buildDefaultTrainingState(clubRep);
        const schedule = tpl.schedule.map((d) => ({ day: d.day, sessions: [...d.sessions] as [TrainingSessionId, TrainingSessionId, TrainingSessionId] }));
        return {
          ...prev,
          training: {
            ...curr,
            template: templateId,
            intensity: tpl.intensity,
            schedule,
            weeklyLoad: computeWeeklyTrainingLoad(schedule, tpl.intensity),
          },
        };
      });
      showToast(`Applied "${tpl.name}" training schedule`, 'emerald');
    },
    [showToast],
  );

  const setTrainingIntensity = useCallback(
    (intensity: TrainingIntensity) => {
      setState((prev) => {
        const clubRep = prev.clubs.find((c) => c.id === prev.userClubId)?.reputation ?? 70;
        const curr = prev.training ?? buildDefaultTrainingState(clubRep);
        return {
          ...prev,
          training: {
            ...curr,
            intensity,
            weeklyLoad: computeWeeklyTrainingLoad(curr.schedule, intensity),
          },
        };
      });
      showToast(`Training intensity set to ${intensity}`, intensity === 'Double' ? 'amber' : 'emerald');
    },
    [showToast],
  );

  const setTrainingDaySession = useCallback(
    (dayIdx: number, slotIdx: 0 | 1 | 2, sessionId: TrainingSessionId) => {
      setState((prev) => {
        const clubRep = prev.clubs.find((c) => c.id === prev.userClubId)?.reputation ?? 70;
        const curr = prev.training ?? buildDefaultTrainingState(clubRep);
        const schedule = curr.schedule.map((d, i) => {
          if (i !== dayIdx) return d;
          const nextSess = [...d.sessions] as [TrainingSessionId, TrainingSessionId, TrainingSessionId];
          nextSess[slotIdx] = sessionId;
          return { ...d, sessions: nextSess };
        });
        return {
          ...prev,
          training: {
            ...curr,
            template: 'custom',
            schedule,
            weeklyLoad: computeWeeklyTrainingLoad(schedule, curr.intensity),
          },
        };
      });
    },
    [],
  );

  const setPlayerTrainingFocus = useCallback((playerId: string, focus: TrainingFocus) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === playerId ? { ...p, trainingFocus: focus } : p)),
    }));
  }, []);

  // Staff Delegation (Assisted / Auto vs Full Manual Control)
  const setDelegationMode = useCallback(
    (dept: 'training' | 'scouting' | 'academy', mode: StaffDelegationMode) => {
      setState((prev) => {
        const curr: ClubDelegation = prev.delegation ?? {
          trainingMode: 'assisted',
          trainingPreset: 'balanced-fitness',
          scoutingMode: 'assisted',
          scoutingFocus: 'balanced',
          academyMode: 'assisted',
          academyPolicy: 'balanced',
        };
        const next: ClubDelegation =
          dept === 'training'
            ? { ...curr, trainingMode: mode }
            : dept === 'scouting'
              ? { ...curr, scoutingMode: mode }
              : { ...curr, academyMode: mode };
        if (dept === 'scouting' && mode === 'assisted') {
          const clubMap = buildClubMap(prev.clubs);
          const nextScouts = prev.scouts.map((s) => ({ ...s, assignedPlayerIds: [...s.assignedPlayerIds] }));
          const tracked = new Set(nextScouts.flatMap((s) => s.assignedPlayerIds));
          for (const sc of nextScouts) {
            fillScoutAutoAssignments(
              sc,
              prev.players,
              prev.userClubId,
              clubMap,
              next.scoutingFocus,
              tracked,
            );
          }
          return { ...prev, delegation: next, scouts: nextScouts };
        }
        return { ...prev, delegation: next };
      });
      const label = dept === 'training' ? 'Training' : dept === 'scouting' ? 'Scouting' : 'Youth Academy';
      showToast(
        mode === 'assisted'
          ? `${label} delegated to club staff (auto-managed weekly)`
          : `You now have full manual control over ${label}`,
        'emerald',
      );
    },
    [showToast],
  );

  const setAutoTrainingPreset = useCallback(
    (presetId: AutoTrainingPresetId) => {
      setState((prev) => {
        const curr: ClubDelegation = prev.delegation ?? {
          trainingMode: 'assisted',
          trainingPreset: 'balanced-fitness',
          scoutingMode: 'assisted',
          scoutingFocus: 'balanced',
          academyMode: 'assisted',
          academyPolicy: 'balanced',
        };
        const seniors = prev.players.filter((p) => p.clubId === prev.userClubId && !p.isYouthProspect);
        const avgFit = seniors.length ? seniors.reduce((s, p) => s + p.fitness, 0) / seniors.length : 85;
        const plan = resolveAssistedTrainingPlan(presetId, avgFit, prev.tactics.pressing, prev.tactics.passing);
        const tpl = TRAINING_TEMPLATES[plan.template];
        const schedule = tpl.schedule.map((d) => ({
          day: d.day,
          sessions: [...d.sessions] as [TrainingSessionId, TrainingSessionId, TrainingSessionId],
        }));
        const clubRep = prev.clubs.find((c) => c.id === prev.userClubId)?.reputation ?? 70;
        const currTr = prev.training ?? buildDefaultTrainingState(clubRep);
        return {
          ...prev,
          delegation: { ...curr, trainingMode: 'assisted', trainingPreset: presetId },
          training: {
            ...currTr,
            template: plan.template,
            intensity: plan.intensity,
            schedule,
            weeklyLoad: computeWeeklyTrainingLoad(schedule, plan.intensity),
          },
          players: prev.players.map((p) =>
            p.clubId === prev.userClubId && !p.isYouthProspect
              ? { ...p, trainingFocus: recommendPlayerTrainingFocus(p) }
              : p,
          ),
        };
      });
      showToast('Assistant Manager applied preset & updated player focuses', 'emerald');
    },
    [showToast],
  );

  const setAutoScoutingFocus = useCallback(
    (focus: AutoScoutingFocus) => {
      setState((prev) => {
        const curr: ClubDelegation = prev.delegation ?? {
          trainingMode: 'assisted',
          trainingPreset: 'balanced-fitness',
          scoutingMode: 'assisted',
          scoutingFocus: 'balanced',
          academyMode: 'assisted',
          academyPolicy: 'balanced',
        };
        const clubMap = buildClubMap(prev.clubs);
        const nextScouts = prev.scouts.map((s) => ({ ...s, assignedPlayerIds: [...s.assignedPlayerIds] }));
        const tracked = new Set(nextScouts.flatMap((s) => s.assignedPlayerIds));
        for (const sc of nextScouts) {
          fillScoutAutoAssignments(sc, prev.players, prev.userClubId, clubMap, focus, tracked);
        }
        return {
          ...prev,
          delegation: { ...curr, scoutingMode: 'assisted', scoutingFocus: focus },
          scouts: nextScouts,
        };
      });
      showToast(`Chief Scout focus set to ${focus} — idle slots assigned`, 'emerald');
    },
    [showToast],
  );

  const setAutoAcademyPolicy = useCallback(
    (policy: AutoAcademyPolicy) => {
      setState((prev) => {
        const curr: ClubDelegation = prev.delegation ?? {
          trainingMode: 'assisted',
          trainingPreset: 'balanced-fitness',
          scoutingMode: 'assisted',
          scoutingFocus: 'balanced',
          academyMode: 'assisted',
          academyPolicy: 'balanced',
        };
        const seniorMentors = prev.players
          .filter((x) => x.clubId === prev.userClubId && !x.isYouthProspect && !x.loanedToClubId && x.age >= 24)
          .sort((a, b) => b.overall - a.overall);
        const posToDev = (pos: Position): DevelopmentFocus => {
          if (pos === 'GK') return 'Goalkeeping';
          if (pos === 'CB') return 'Defending';
          if (pos === 'LB' || pos === 'RB') return 'Physical';
          if (pos === 'DM' || pos === 'CM') return 'Tactical';
          if (pos === 'AM') return 'Playmaking';
          if (pos === 'LW' || pos === 'RW') return 'Technical';
          return 'Finishing';
        };
        return {
          ...prev,
          delegation: { ...curr, academyMode: 'assisted', academyPolicy: policy },
          players: prev.players.map((p) => {
            if (p.clubId !== prev.userClubId || !p.isYouthProspect) return p;
            const mentor = p.mentorId ?? seniorMentors.find((m) => m.position === p.position)?.id ?? seniorMentors[0]?.id ?? null;
            return {
              ...p,
              developmentFocus: !p.developmentFocus || p.developmentFocus === 'Balanced' ? posToDev(p.position) : p.developmentFocus,
              mentorId: mentor,
            };
          }),
        };
      });
      showToast(`Head of Youth Development set to ${policy} policy`, 'emerald');
    },
    [showToast],
  );

  const autoFillTrainingFocusesNow = useCallback(() => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.clubId === prev.userClubId && !p.isYouthProspect
          ? { ...p, trainingFocus: recommendPlayerTrainingFocus(p) }
          : p,
      ),
    }));
    showToast('Staff recommended optimal focus for every senior player', 'emerald');
  }, [showToast]);

  // Match progression
  const generateNextUserMatch = useCallback((
    preMatchTalk?: PepTalkOption,
    allowEmergencyBypass = false,
    opts?: { autoSubsInSim?: boolean },
  ): MatchResult | null => {
    const fix = state.fixtures.find(
      (f) => f.week === state.week && !f.played && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId),
    );
    if (!fix) return null;
    const home = state.clubs.find((c) => c.id === fix.homeClubId);
    const away = state.clubs.find((c) => c.id === fix.awayClubId);
    if (!home || !away) return null;
    const userHome = home.id === state.userClubId;
    const tacticsToUse = state.delegation?.autoSquadSelection
      ? buildAutoSquadLineup(state.players.filter((p) => p.clubId === state.userClubId), state.tactics)
      : state.tactics;
    if (!state.delegation?.autoSquadSelection && !allowEmergencyBypass) {
      const check = validateMatchdayLineup(state.players, state.userClubId, tacticsToUse);
      if (check.hasBlockingStarterIssues && !check.canForceProceed) {
        showToast('Fix unavailable Starting XI players before kicking off.', 'rose');
        return null;
      }
    }
    if (state.delegation?.autoSquadSelection) {
      const changed =
        tacticsToUse.slotPlayerIds.some((id, idx) => id !== state.tactics.slotPlayerIds[idx]) ||
        tacticsToUse.benchPlayerIds.length !== state.tactics.benchPlayerIds.length ||
        tacticsToUse.benchPlayerIds.some((id, idx) => id !== state.tactics.benchPlayerIds[idx]);
      if (changed) {
        setState((prev) => ({
          ...prev,
          tactics: prev.delegation?.autoSquadSelection ? tacticsToUse : prev.tactics,
        }));
      }
    }
    return simulateMatchFull({
      fixture: fix,
      homeClub: home,
      awayClub: away,
      players: state.players,
      userClubId: state.userClubId,
      tactics: tacticsToUse,
      stadiumCapacity: home.stadiumCapacity,
      medicalLevel: state.facilities.medical.level,
      tacticalFamiliarity: state.training?.tacticalFamiliarity ?? 72,
      preMatchTalk,
      staff: state.training?.coaches ?? [],
      autoSubsEnabled: opts?.autoSubsInSim ?? Boolean(state.delegation?.autoSubsEnabled),
    });
  }, [state, showToast]);

  const generateUserCupMatch = useCallback((
    cupId: string,
    tieId: string,
    preMatchTalk?: PepTalkOption,
    allowEmergencyBypass = false,
    opts?: { autoSubsInSim?: boolean },
  ): MatchResult | null => {
    const cup = (state.cups ?? []).find((c) => c.id === cupId);
    const tie = cup?.ties.find((t) => t.id === tieId && !t.played);
    if (!cup || !tie) return null;
    const home = state.clubs.find((c) => c.id === tie.homeClubId);
    const away = state.clubs.find((c) => c.id === tie.awayClubId);
    if (!home || !away) return null;
    const userHome = home.id === state.userClubId;
    const tacticsToUse = state.delegation?.autoSquadSelection
      ? buildAutoSquadLineup(state.players.filter((p) => p.clubId === state.userClubId), state.tactics)
      : state.tactics;
    if (!state.delegation?.autoSquadSelection && !allowEmergencyBypass) {
      const check = validateMatchdayLineup(state.players, state.userClubId, tacticsToUse);
      if (check.hasBlockingStarterIssues && !check.canForceProceed) {
        showToast('Fix unavailable Starting XI players before kicking off.', 'rose');
        return null;
      }
    }
    const cupFixture = {
      id: `cup-fix-${cup.id}-${tie.id}`,
      week: state.week,
      homeClubId: home.id,
      awayClubId: away.id,
      played: false,
      competitionType: 'cup' as const,
      cupId: cup.id,
      cupTieId: tie.id,
      cupName: cup.name,
      roundName: tie.roundName,
      cupLeg: tie.leg,
      cupIsLeaguePhase: tie.isLeaguePhase,
      cupIsNeutralVenue: tie.isNeutralVenue,
      cupVenueName: tie.venueName ?? (tie.isNeutralVenue ? cup.finalVenue?.name : undefined),
      cupVenueCity: tie.venueCity ?? (tie.isNeutralVenue ? cup.finalVenue?.city : undefined),
      cupPriorAggHome: tie.priorAggHome,
      cupPriorAggAway: tie.priorAggAway,
    };
    const finalStadiumCap = tie.isNeutralVenue && cup.finalVenue?.capacity ? cup.finalVenue.capacity : undefined;
    if (state.delegation?.autoSquadSelection) {
      const changed =
        tacticsToUse.slotPlayerIds.some((id, idx) => id !== state.tactics.slotPlayerIds[idx]) ||
        tacticsToUse.benchPlayerIds.length !== state.tactics.benchPlayerIds.length ||
        tacticsToUse.benchPlayerIds.some((id, idx) => id !== state.tactics.benchPlayerIds[idx]);
      if (changed) {
        setState((prev) => ({
          ...prev,
          tactics: prev.delegation?.autoSquadSelection ? tacticsToUse : prev.tactics,
        }));
      }
    }
    return simulateMatchFull({
      fixture: cupFixture,
      homeClub: home,
      awayClub: away,
      players: state.players,
      userClubId: state.userClubId,
      tactics: tacticsToUse,
      stadiumCapacity: finalStadiumCap ?? home.stadiumCapacity,
      medicalLevel: state.facilities.medical.level,
      tacticalFamiliarity: state.training?.tacticalFamiliarity ?? 72,
      preMatchTalk,
      staff: state.training?.coaches ?? [],
      autoSubsEnabled: opts?.autoSubsInSim ?? Boolean(state.delegation?.autoSubsEnabled),
    });
  }, [state, showToast]);

  const applyPepTalkMorale = useCallback((moraleDelta: number, tone?: string, talkKey?: string) => {
    setState((prev) => {
      const applied = prev.appliedPepTalkKeys ?? [];
      if (talkKey && applied.includes(talkKey)) {
        return prev;
      }
      const prevStats = prev.userManagerStats ?? createDefaultManagerPlaystyleStats();
      const isPassionate = tone === 'Passionate' || tone === 'Inspirational' || tone === 'Praise';
      const isStrict = tone === 'Hairdryer' || tone === 'Demanding' || tone === 'Assertive' || tone === 'Urgent';
      return {
        ...prev,
        appliedPepTalkKeys: talkKey ? [...applied.slice(-120), talkKey] : applied,
        squadMorale: Math.max(25, Math.min(100, prev.squadMorale + moraleDelta)),
        userManagerStats: tone
          ? {
              ...prevStats,
              pepTalksPassionate: prevStats.pepTalksPassionate + (isPassionate ? 1 : 0),
              pepTalksStrict: prevStats.pepTalksStrict + (isStrict ? 1 : 0),
            }
          : prevStats,
        players: moraleDelta
          ? prev.players.map((p) =>
              p.clubId === prev.userClubId && !p.isYouthProspect
                ? { ...p, morale: Math.max(20, Math.min(100, p.morale + Math.round(moraleDelta * 0.85))) }
                : p,
            )
          : prev.players,
      };
    });
  }, []);

  const commitMatchAndAdvance = useCallback(
    (result: MatchResult) => {
      setState((prev) => {
        const next: GameState = { ...advanceWeekAfterUserMatch(prev, result), activeMatch: null };
        const res = persistGameState(next);
        if (res.ok) setLastSavedAt(res.savedAt);
        return next;
      });
      const userHome = result.homeClubId === state.userClubId;
      const ug = userHome ? result.homeGoals : result.awayGoals;
      const og = userHome ? result.awayGoals : result.homeGoals;
      showToast(
        ug > og ? `Full time: Victory ${ug}–${og} · Saved` : ug === og ? `Full time: Draw ${ug}–${og} · Saved` : `Full time: Defeat ${ug}–${og} · Saved`,
        ug > og ? 'emerald' : ug === og ? 'amber' : 'rose',
      );
    },
    [state.userClubId, showToast],
  );

  const commitCupMatch = useCallback(
    (result: MatchResult) => {
      setState((prev) => {
        const next: GameState = { ...advanceAfterUserCupMatch(prev, result), activeMatch: null };
        const res = persistGameState(next);
        if (res.ok) setLastSavedAt(res.savedAt);
        return next;
      });
      const userHome = result.homeClubId === state.userClubId;
      const ug = userHome ? result.homeGoals : result.awayGoals;
      const og = userHome ? result.awayGoals : result.homeGoals;
      if (result.cupIsLeaguePhase) {
        const resTxt = ug > og ? 'Victory (+3 pts)' : ug === og ? 'Draw (+1 pt)' : 'Defeat';
        showToast(`${result.cupName ?? 'UCL'} League Phase: ${resTxt} ${ug}–${og} · Saved`, ug > og ? 'emerald' : ug === og ? 'amber' : 'rose');
        return;
      }
      if (result.cupLeg === 1) {
        const legTxt = ug > og ? 'Leg 1 lead' : ug === og ? 'Leg 1 level' : 'Leg 1 deficit';
        showToast(`${result.cupName ?? 'Cup'} ${result.roundName ?? ''}: ${legTxt} ${ug}–${og} (Leg 2 to come) · Saved`, ug > og ? 'emerald' : ug === og ? 'amber' : 'rose');
        return;
      }
      const userAgg = result.cupLeg === 2 && result.cupAggregateHome !== undefined && result.cupAggregateAway !== undefined
        ? (userHome ? result.cupAggregateHome : result.cupAggregateAway)
        : ug;
      const oppAgg = result.cupLeg === 2 && result.cupAggregateHome !== undefined && result.cupAggregateAway !== undefined
        ? (userHome ? result.cupAggregateAway : result.cupAggregateHome)
        : og;
      const penWin = result.penaltiesWinnerId === state.userClubId;
      const won = userAgg > oppAgg || (userAgg === oppAgg && penWin);
      const aggTxt = result.cupLeg === 2 ? ` (${userAgg}–${oppAgg} agg)` : '';
      const penTxt =
        userAgg === oppAgg && result.penaltiesHome !== undefined && result.penaltiesAway !== undefined
          ? ` (${userHome ? result.penaltiesHome : result.penaltiesAway}–${userHome ? result.penaltiesAway : result.penaltiesHome} pens)`
          : '';
      showToast(
        won
          ? `${result.cupName ?? 'Cup'}: Through! ${ug}–${og}${aggTxt}${penTxt} · Saved`
          : `${result.cupName ?? 'Cup'}: Eliminated ${ug}–${og}${aggTxt}${penTxt} · Saved`,
        won ? 'emerald' : 'rose',
      );
    },
    [state.userClubId, showToast],
  );

  const advanceNextSeason = useCallback(() => {
    setState((prev) => {
      const next: GameState = { ...rolloverToNextSeason(prev), activeMatch: null };
      const res = persistGameState(next);
      if (res.ok) setLastSavedAt(res.savedAt);
      return next;
    });
    showToast('New season started & saved automatically', 'emerald');
  }, [showToast]);

  // Scouting actions
  const toggleShortlist = useCallback((playerId: string) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === playerId ? { ...p, shortlisted: !p.shortlisted } : p)),
    }));
  }, []);

  const assignScout = useCallback(
    (scoutId: string, playerId: string) => {
      setState((prev) => {
        const scout = prev.scouts.find((s) => s.id === scoutId);
        if (!scout) return prev;
        if (scout.assignedPlayerIds.includes(playerId)) return prev;
        if (scout.assignedPlayerIds.length >= 3) {
          showToast(`${scout.name} is already tracking 3 players`, 'amber');
          return prev;
        }
        const target = prev.players.find((p) => p.id === playerId);
        showToast(`${scout.name} assigned to scout ${target?.name ?? 'target'}`, 'emerald');
        return {
          ...prev,
          scouts: prev.scouts.map((s) =>
            s.id === scoutId ? { ...s, assignedPlayerIds: [...s.assignedPlayerIds, playerId] } : s,
          ),
        };
      });
    },
    [showToast],
  );

  const unassignScout = useCallback((scoutId: string, playerId: string) => {
    setState((prev) => ({
      ...prev,
      scouts: prev.scouts.map((s) =>
        s.id === scoutId ? { ...s, assignedPlayerIds: s.assignedPlayerIds.filter((id) => id !== playerId) } : s,
      ),
    }));
  }, []);

  // Transfer actions
  const toggleTransferList = useCallback(
    (playerId: string) => {
      setState((prev) => {
        const p = prev.players.find((x) => x.id === playerId);
        if (p && p.loanedFromClubId && p.clubId === prev.userClubId) {
          showToast(`${p.name} is on loan — cannot be transfer-listed or sold.`, 'rose');
          return prev;
        }
        const nextListed = !p?.transferListed;
        if (p) showToast(`${p.name} ${nextListed ? 'added to' : 'removed from'} transfer list`, 'emerald');
        return {
          ...prev,
          players: prev.players.map((x) =>
            x.id === playerId
              ? {
                  ...x,
                  transferListed: nextListed,
                  transferListedWeek: nextListed ? prev.week : undefined,
                  customAskingPrice: nextListed ? x.customAskingPrice : undefined,
                }
              : x,
          ),
        };
      });
    },
    [showToast],
  );

  const setPlayerAskingPrice = useCallback((playerId: string, price: number | null) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((x) => {
        if (x.id !== playerId) return x;
        if (price === null || !Number.isFinite(price)) {
          return { ...x, customAskingPrice: undefined };
        }
        return { ...x, customAskingPrice: Number(Math.max(0.2, price).toFixed(1)) };
      }),
    }));
  }, []);

  const offerToClubs = useCallback(
    (playerId: string) => {
      setState((prev) => {
        const res = offerPlayerToClubs(prev, playerId);
        if (!res.ok) {
          showToast(res.message, 'amber');
          return prev;
        }
        showToast(res.message, res.bids.length > 0 ? 'emerald' : 'amber');
        return {
          ...prev,
          players:
            res.cooldownAbsWeek !== undefined
              ? prev.players.map((p) =>
                  p.id === playerId ? { ...p, lastOfferedToClubsAbsWeek: res.cooldownAbsWeek } : p,
                )
              : prev.players,
          bids: res.bids.length > 0 ? [...res.bids, ...prev.bids] : prev.bids,
          news: res.news.length > 0 ? [...res.news, ...prev.news].slice(0, 60) : prev.news,
        };
      });
    },
    [showToast],
  );

  const renewContract = useCallback(
    (playerId: string, newWage: number, years: number) => {
      setState((prev) => {
        const p = prev.players.find((x) => x.id === playerId);
        if (!p) return prev;
        if (p.preContractAgreement && p.preContractAgreement.toClubId !== prev.userClubId) {
          showToast(`${p.name} already signed a pre-contract to join ${p.preContractAgreement.toClubName} on July 1.`, 'rose');
          return prev;
        }
        if (!Number.isFinite(newWage) || newWage < 4) {
          showToast('Minimum contract wage is €4k/wk.', 'rose');
          return prev;
        }
        const safeWage = Math.round(newWage);
        const safeYears = Math.max(1, Math.min(5, Math.round(Number.isFinite(years) ? years : p.contractYears)));
        const pDef = p.personality ? PLAYER_PERSONALITIES[p.personality] : undefined;
        const expectedWage = getExpectedWageForPersonality(estimateWage(p.overall, p.age), p.personality);
        const ratio = safeWage / Math.max(1, expectedWage);
        const isFiery = (pDef?.unrestSensitivity ?? 1) >= 1.35 || (pDef?.falloutChance ?? 0) >= 0.42;

        // Hard floor for everyone (< 78% of expected) plus stricter floor for fiery personalities (< 85%)
        if (ratio < 0.78 || (ratio < 0.85 && isFiery)) {
          const drop = Math.round((ratio < 0.78 ? 14 : 12) * (pDef?.unrestSensitivity ?? 1.1));
          showToast(`${p.name} rejected your offer and fell out over wages (wants ~€${expectedWage}k/wk)!`, 'rose');
          return {
            ...prev,
            players: prev.players.map((x) =>
              x.id === playerId
                ? {
                    ...x,
                    morale: Math.max(18, x.morale - Math.min(24, drop)),
                    playingTimeHappiness: 'Unhappy' as const,
                    transferUnrest: {
                      fromClubName: 'Contract Dispute',
                      week: prev.week,
                      season: prev.season,
                      message: `Insulted by €${safeWage}k/wk offer (expects ~€${expectedWage}k/wk as a ${p.personality}).`,
                    },
                  }
                : x,
            ),
            news: [
              {
                id: `news-ren-fail-${playerId}-w${prev.week}`,
                week: prev.week,
                season: prev.season,
                category: 'Board' as const,
                title: `Contract fallout: ${p.name} slams low offer`,
                body: `${p.personality} ${p.name} rejected €${safeWage}k/wk, feeling disrespected relative to his expected €${expectedWage}k/wk valuation.`,
                read: false,
                playerId,
                impact: 'Morale hit',
              },
              ...prev.news,
            ].slice(0, 60),
          };
        }

        // E4: Only block wage-cap breaches when the renewal INCREASES weekly wage (same/lower renewals remain allowed even if over cap)
        const wageDelta = safeWage - p.wage;
        if (wageDelta > 0) {
          const currentWageK = getClubWeeklyWageK(prev.players, prev.userClubId, prev.training?.coaches ?? []);
          if (currentWageK + wageDelta > prev.wageBudget + 0.01) {
            showToast(
              `Wage budget exceeded: €${Math.round(currentWageK + wageDelta)}k/wk vs €${Math.round(prev.wageBudget)}k/wk cap. Sell or reduce wages first.`,
              'rose',
            );
            return prev;
          }
        }

        const moraleGain = ratio >= 0.98 ? 10 : ratio >= 0.9 ? 4 : -4;
        showToast(
          ratio >= 0.9
            ? `${p.name} signed a ${safeYears}-year extension at €${safeWage}k/wk`
            : `${p.name} signed reluctantly at €${safeWage}k/wk (hoped for ~€${expectedWage}k/wk)`,
          ratio >= 0.9 ? 'emerald' : 'amber',
        );
        return {
          ...prev,
          players: prev.players.map((x) =>
            x.id === playerId
              ? {
                  ...x,
                  wage: newWage,
                  contractYears: safeYears,
                  morale: Math.max(20, Math.min(100, x.morale + moraleGain)),
                  ...(ratio >= 0.9 ? { transferUnrest: undefined, playingTimeHappiness: 'Happy' as const } : {}),
                }
              : x,
          ),
          news: [
            {
              id: `news-ren-${playerId}-w${prev.week}`,
              week: prev.week,
              season: prev.season,
              category: 'Transfer' as const,
              title: `${p.name} signs contract extension`,
              body: `The club secured ${p.name} on a ${safeYears}-year deal worth €${newWage}k/wk.`,
              read: false,
              playerId,
              impact: `${safeYears} yrs`,
            },
            ...prev.news,
          ].slice(0, 60),
        };
      });
    },
    [showToast],
  );

  // Multi-Round Transfer Negotiation Actions
  const finalizeSignedPlayer = (
    prev: GameState,
    neg: TransferNegotiation,
    offer: ContractOffer,
  ): GameState => {
    const target = prev.players.find((p) => p.id === neg.playerId);
    const userClub = prev.clubs.find((c) => c.id === prev.userClubId) ?? prev.clubs[0];
    if (!target || !userClub) return prev;
    const seller = neg.sellerClubId ? prev.clubs.find((c) => c.id === neg.sellerClubId) : undefined;
    const pkg: TransferPackage = neg.agreedPackage ?? { upfrontFee: 0, installments: 0, addOns: 0, sellOnPct: 0 };
    const immediateCost = Number((pkg.upfrontFee + offer.signingBonus).toFixed(2));
    const headlineTotal = getPackageHeadlineTotal(pkg);
    const wageShareRebate = !pkg.loanBack && pkg.wageSharePct && pkg.wageSharePct > 0
      ? getPackageAnnualWageShareM({ ...target, wage: offer.wage }, pkg.wageSharePct)
      : 0;
    const netCashHit = Number(Math.max(0, immediateCost - wageShareRebate).toFixed(2));
    const nextDeferred = Number(((prev.deferredObligations ?? 0) + pkg.installments).toFixed(2));
    const isLoanedBack = Boolean(pkg.loanBack && neg.sellerClubId);
    const canBench = !isLoanedBack && !target.injury && (target.suspendedMatches ?? 0) === 0;
    const nextBench =
      canBench && prev.tactics.benchPlayerIds.length < 9 && !prev.tactics.benchPlayerIds.includes(target.id)
        ? [...prev.tactics.benchPlayerIds, target.id]
        : prev.tactics.benchPlayerIds;

    const prevMgrStats = prev.userManagerStats ?? createDefaultManagerPlaystyleStats();
    const isYoung = target.age <= 22;
    const isStar = target.overall >= 80;
    const isBargain = headlineTotal === 0 || headlineTotal <= target.marketValue * 0.78;
    const nextClubs = seller && pkg.upfrontFee > 0
      ? prev.clubs.map((c) =>
          c.id === seller.id ? { ...c, budget: Number((c.budget + pkg.upfrontFee).toFixed(1)) } : c,
        )
      : prev.clubs;
    return {
      ...prev,
      clubs: nextClubs,
      userManagerStats: {
        ...prevMgrStats,
        youngSignings: prevMgrStats.youngSignings + (isYoung ? 1 : 0),
        starSignings: prevMgrStats.starSignings + (isStar ? 1 : 0),
        bargainSignings: prevMgrStats.bargainSignings + (isBargain ? 1 : 0),
      },
      transferBudget: Number(Math.max(0, prev.transferBudget - immediateCost).toFixed(2)),
      cashBalance: Number((prev.cashBalance - netCashHit).toFixed(2)),
      seasonNetTransferSpend: Number(((prev.seasonNetTransferSpend ?? 0) + netCashHit).toFixed(2)),
      deferredObligations: nextDeferred,
      players: prev.players.map((p) =>
        p.id === target.id
          ? {
              ...p,
              clubId: prev.userClubId,
              wage: offer.wage,
              contractYears: offer.years,
              marketValue:
                p.marketValue > 0
                  ? p.marketValue
                  : estimateBaseValue(p.overall, p.age, p.potential, p.demandScore, p.isBreakout),
              scoutProgress: 100,
              morale: 88,
              transferListed: false,
              shortlisted: false,
              isYouthProspect: false,
              loanedFromClubId: undefined,
              loanedToClubId: isLoanedBack ? neg.sellerClubId! : undefined,
              loanReturnSeason: isLoanedBack ? prev.season + 1 : undefined,
              loanWagePct: isLoanedBack ? Math.max(0, 100 - (pkg.wageSharePct ?? 0)) : undefined,
              loanBuyOption: undefined,
              transferUnrest: undefined,
              playingTimeHappiness: 'Happy',
              promisedMinutesWeeks: 0,
              consecutiveBenched: 0,
              yellowAccumulator: 0,
              suspendedMatches: 0,
              addOnClause:
                pkg.addOns > 0 && neg.sellerClubId
                  ? {
                      sellerClubId: neg.sellerClubId,
                      remainingAmount: Number(pkg.addOns.toFixed(2)),
                      appearancesNeeded: (pkg.appearanceAddOn ?? 0) > 0 ? 15 : 20,
                      appearancesHit: 0,
                      goalsNeeded: (pkg.goalAddOn ?? 0) > 0 ? (['ST', 'LW', 'RW', 'AM'].includes(target.position) ? 8 : 4) : ['ST', 'LW', 'RW', 'AM'].includes(target.position) ? 10 : 999,
                      goalsHit: 0,
                    }
                  : null,
              sellOnClause:
                pkg.sellOnPct > 0 && neg.sellerClubId
                  ? { clubId: neg.sellerClubId, pct: pkg.sellOnPct }
                  : null,
            }
          : p,
      ),
      tactics: { ...prev.tactics, benchPlayerIds: nextBench },
      negotiations: (prev.negotiations ?? []).map((n) => (n.id === neg.id ? neg : n)),
      bids: [
        {
          id: `bid-out-${target.id}-${Date.now()}`,
          direction: 'outgoing' as const,
          playerId: target.id,
          playerName: target.name,
          fromClubId: prev.userClubId,
          toClubId: neg.sellerClubId ?? 'free-agent',
          amount: headlineTotal,
          upfrontFee: pkg.upfrontFee,
          installments: pkg.installments,
          addOns: pkg.addOns,
          appearanceAddOn: pkg.appearanceAddOn,
          goalAddOn: pkg.goalAddOn,
          promotionAddOn: pkg.promotionAddOn,
          sellOnPct: pkg.sellOnPct,
          loanBack: pkg.loanBack,
          wageSharePct: pkg.wageSharePct,
          proposedWage: offer.wage,
          contractYears: offer.years,
          status: 'accepted' as const,
          week: prev.week,
          message:
            neg.sellerClubId === null
              ? `Free signing on €${offer.wage}k/wk (${offer.years} yrs, €${offer.signingBonus.toFixed(1)}M bonus).`
              : `Signed: ${formatPackageSummary(pkg)}.`,
        },
        ...prev.bids,
      ],
      news: [
        {
          id: `news-sign-${target.id}-${Date.now()}`,
          week: prev.week,
          season: prev.season,
          category: 'Transfer' as const,
          title: `Transfer complete: ${target.name} joins ${userClub.name}`,
          body: `${target.name} (${target.overall} OVR, ${target.position}) arrives ${seller ? `from ${seller.name} (${formatPackageSummary(pkg)})` : 'as a free agent'} on €${offer.wage}k/wk over ${offer.years} year${offer.years === 1 ? '' : 's'} (${offer.squadRole}).${isLoanedBack && seller ? ` Returns to ${seller.name} on loan until Season ${prev.season + 1}.` : ''}${wageShareRebate > 0 ? ` Seller contributes €${wageShareRebate.toFixed(1)}M toward Year-1 wages.` : ''}`,
          read: false,
          playerId: target.id,
          clubId: userClub.id,
          impact: headlineTotal > 0 ? `€${headlineTotal.toFixed(1)}M` : 'Free',
          stats: [
            { label: 'Transfer Fee', value: headlineTotal > 0 ? `€${headlineTotal.toFixed(1)}M` : 'Free', tone: (headlineTotal > 0 ? 'amber' : 'emerald') as 'amber' | 'emerald' },
            { label: 'Budget Impact', value: immediateCost > 0 ? `-€${immediateCost.toFixed(1)}M` : '€0.0M', tone: (immediateCost > 0 ? 'rose' : 'emerald') as 'rose' | 'emerald' },
            { label: 'Wage Added', value: `+€${offer.wage}k/wk`, tone: 'amber' as const },
            { label: 'Route', value: `${seller ? seller.shortName : 'Free'} → ${userClub.shortName}`, tone: 'sky' as const },
          ],
          details: [
            `Deal Structure: ${seller ? formatPackageSummary(pkg) : `Free agent signing (${offer.signingBonus > 0 ? `€${offer.signingBonus.toFixed(1)}M signing bonus` : 'no bonus'})`}. Immediate budget hit: €${immediateCost.toFixed(1)}M.`,
            `Contract Terms: ${offer.years}-year deal (${offer.squadRole}) worth €${offer.wage}k/wk.${wageShareRebate > 0 ? ` ${seller?.name ?? 'Seller'} contributes €${wageShareRebate.toFixed(1)}M toward Year-1 wages.` : ''}`,
            `Buyer & Seller: ${seller?.name ?? 'Free Agency'} → ${userClub.name}.${isLoanedBack && seller ? ` Player returns to ${seller.name} on loan until Season ${prev.season + 1}.` : ''}`,
          ],
        },
        ...prev.news,
      ].slice(0, 60),
    };
  };

  const openNegotiation = useCallback(
    (playerId: string): TransferNegotiation | null => {
      const target = state.players.find((p) => p.id === playerId);
      if (!target || target.clubId === state.userClubId) return null;
      const existing = (state.negotiations ?? []).find(
        (n) =>
          n.playerId === playerId &&
          (n.stage === 'club' ||
            n.stage === 'personal-terms' ||
            (n.stage === 'collapsed' && n.lockedUntilWeek && n.lockedUntilWeek > state.week)),
      );
      if (existing) return existing;

      if (!state.transferWindowOpen && target.clubId !== null) {
        showToast('Transfer window is closed (free agents remain available)', 'amber');
        return null;
      }

      if (target.clubId !== null) {
        const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
        if (!userClub) return null;
        const ffp = calculateFfpStatus(state, userClub, state.players.filter((p) => p.clubId === state.userClubId && !p.isYouthProspect));
        if (ffp.embargoActive) {
          showToast(`Transfer embargo active: ${ffp.status === 'Breach' ? 'resolve debt or FFP first' : ''}`, 'rose');
          return null;
        }
      }

      const sellerClub = target.clubId ? state.clubs.find((c) => c.id === target.clubId) : undefined;
      const sellerSquad = target.clubId ? state.players.filter((p) => p.clubId === target.clubId) : [];
      const buyerClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
      if (!buyerClub) return null;
      const created = createNegotiation({
        player: target,
        sellerClub,
        sellerSquad,
        buyerClub,
        week: state.week,
      });

      setState((prev) => ({
        ...prev,
        negotiations: [
          created,
          ...(prev.negotiations ?? []).filter((n) => n.playerId !== playerId || n.stage === 'completed'),
        ],
      }));
      return created;
    },
    [state, showToast],
  );

  const submitClubOffer = useCallback(
    (negotiationId: string, rawPkg: TransferPackage) => {
      setState((prev) => {
        const neg = (prev.negotiations ?? []).find((n) => n.id === negotiationId);
        if (!neg || neg.stage !== 'club' || !neg.sellerClubId) return prev;
        if (
          !Number.isFinite(rawPkg.upfrontFee) ||
          !Number.isFinite(rawPkg.installments) ||
          !Number.isFinite(rawPkg.addOns) ||
          !Number.isFinite(rawPkg.sellOnPct) ||
          rawPkg.upfrontFee < 0 ||
          rawPkg.installments < 0 ||
          rawPkg.addOns < 0 ||
          rawPkg.sellOnPct < 0 ||
          rawPkg.sellOnPct > 50
        ) {
          showToast('Invalid transfer offer figures.', 'rose');
          return prev;
        }
        const pkg = normalizeTransferPackage(rawPkg);
        if (pkg.upfrontFee > prev.transferBudget + 0.01) {
          showToast(`Insufficient budget (€${prev.transferBudget.toFixed(1)}M available upfront)`, 'rose');
          return prev;
        }
        if (prev.cashBalance + 0.01 < pkg.upfrontFee) {
          showToast(`Insufficient cash balance (€${prev.cashBalance.toFixed(1)}M) for €${pkg.upfrontFee.toFixed(1)}M upfront fee`, 'rose');
          return prev;
        }
        const player = prev.players.find((p) => p.id === neg.playerId);
        const sellerClub = prev.clubs.find((c) => c.id === neg.sellerClubId);
        const buyerClub = prev.clubs.find((c) => c.id === prev.userClubId);
        if (!player || !sellerClub || !buyerClub) return prev;
        const sellerSquad = prev.players.filter((p) => p.clubId === sellerClub.id);
        const updated = evaluateClubOfferRound({
          neg,
          offer: pkg,
          player,
          sellerClub,
          sellerSquad,
          buyerClub,
          week: prev.week,
        });
        const lastMsg = updated.rounds[updated.rounds.length - 1]?.message ?? '';
        const gapMatch = lastMsg.match(/\[Shortfall: ([^\]]+)\]/);
        if (updated.stage === 'personal-terms') {
          showToast(`${sellerClub.name} accepted! Negotiate personal terms with ${player.name}`, 'emerald');
        } else if (updated.stage === 'collapsed') {
          showToast(
            updated.status === 'locked'
              ? `${sellerClub.name} walked out of negotiations`
              : `${player.name}'s agent declined to talk`,
            'rose',
          );
        } else {
          showToast(
            gapMatch ? `${sellerClub.name} countered — ${gapMatch[1]}` : `${sellerClub.name} countered your offer`,
            'amber',
          );
        }
        return {
          ...prev,
          negotiations: (prev.negotiations ?? []).map((n) => (n.id === negotiationId ? updated : n)),
        };
      });
    },
    [showToast],
  );

  const acceptClubCounter = useCallback(
    (negotiationId: string) => {
      const neg = (state.negotiations ?? []).find((n) => n.id === negotiationId);
      if (!neg?.clubCounter) return;
      submitClubOffer(negotiationId, neg.clubCounter);
    },
    [state.negotiations, submitClubOffer],
  );

  const submitPersonalTerms = useCallback(
    (negotiationId: string, rawOffer: ContractOffer) => {
      setState((prev) => {
        const neg = (prev.negotiations ?? []).find((n) => n.id === negotiationId);
        if (!neg || neg.stage !== 'personal-terms') return prev;
        if (
          !Number.isFinite(rawOffer.wage) ||
          !Number.isFinite(rawOffer.signingBonus) ||
          !Number.isFinite(rawOffer.years) ||
          rawOffer.wage < 4 ||
          rawOffer.signingBonus < 0 ||
          rawOffer.years < 1
        ) {
          showToast('Invalid contract offer figures.', 'rose');
          return prev;
        }
        const offer = normalizeContractOffer(rawOffer);
        const upfront = neg.agreedPackage?.upfrontFee ?? 0;
        const immediateCost = Number((upfront + offer.signingBonus).toFixed(2));
        if (immediateCost > prev.transferBudget + 0.01) {
          showToast(`Insufficient budget for upfront fee + €${offer.signingBonus.toFixed(1)}M bonus`, 'rose');
          return prev;
        }
        if (immediateCost > 0 && prev.cashBalance + 0.01 < immediateCost) {
          showToast(`Insufficient cash (€${prev.cashBalance.toFixed(1)}M) for €${immediateCost.toFixed(1)}M fee & signing bonus`, 'rose');
          return prev;
        }
        const currentWageK = getClubWeeklyWageK(prev.players, prev.userClubId, prev.training?.coaches ?? []);
        if (offer.wage > 0 && currentWageK + offer.wage > prev.wageBudget + 0.01) {
          showToast(
            `Wage cap exceeded: €${Math.round(currentWageK + offer.wage)}k/wk vs €${Math.round(prev.wageBudget)}k/wk cap.`,
            'rose',
          );
          return prev;
        }
        const player = prev.players.find((p) => p.id === neg.playerId);
        const buyerClub = prev.clubs.find((c) => c.id === prev.userClubId);
        const sellerClub = neg.sellerClubId ? prev.clubs.find((c) => c.id === neg.sellerClubId) : undefined;
        if (!player || !buyerClub) return prev;
        const updated = evaluatePersonalTermsRound({
          neg,
          offer,
          player,
          buyerClub,
          sellerClub,
          week: prev.week,
        });
        const lastMsg = updated.rounds[updated.rounds.length - 1]?.message ?? '';
        const unmetMatch = lastMsg.match(/\[Unmet: ([^\]]+)\]/);
        if (updated.stage === 'completed') {
          showToast(`${player.name} agreed terms and signed for ${buyerClub.name}!`, 'emerald');
          return finalizeSignedPlayer(prev, updated, offer);
        }
        if (updated.stage === 'collapsed') {
          showToast(
            updated.status === 'rejected'
              ? lastMsg || `${player.name}'s agent declined personal terms`
              : `Personal terms collapsed with ${player.name}'s agent`,
            'rose',
          );
        } else {
          showToast(
            unmetMatch ? `Agent countered — ${unmetMatch[1]}` : `Agent countered contract terms`,
            'amber',
          );
        }
        return {
          ...prev,
          negotiations: (prev.negotiations ?? []).map((n) => (n.id === negotiationId ? updated : n)),
        };
      });
    },
    [showToast],
  );

  const acceptAgentDemand = useCallback(
    (negotiationId: string) => {
      const neg = (state.negotiations ?? []).find((n) => n.id === negotiationId);
      if (!neg?.agentDemand) return;
      submitPersonalTerms(negotiationId, neg.agentDemand);
    },
    [state.negotiations, submitPersonalTerms],
  );

  const withdrawNegotiation = useCallback(
    (negotiationId: string) => {
      setState((prev) => ({
        ...prev,
        negotiations: (prev.negotiations ?? []).filter((n) => n.id !== negotiationId),
      }));
      showToast('Withdrew from transfer negotiations', 'amber');
    },
    [showToast],
  );

  const respondIncomingBid = useCallback(
    (bidId: string, action: 'accept' | 'reject') => {
      setState((prev) => {
        const bid = prev.bids.find((b) => b.id === bidId);
        if (!bid || bid.status !== 'pending') return prev;
        if (!prev.transferWindowOpen) {
          const exp = expirePendingIncomingBids(prev.bids, prev.season, prev.week);
          showToast('Transfer window is closed — pending incoming offer has expired.', 'amber');
          return {
            ...prev,
            bids: exp.bids,
            news: exp.newsItem ? [exp.newsItem, ...prev.news].slice(0, 60) : prev.news,
          };
        }
        if (action === 'reject') {
          const buyer = prev.clubs.find((c) => c.id === bid.fromClubId);
          const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
          const targetP = prev.players.find((p) => p.id === bid.playerId);
          const biggerClub = buyer && userClub && buyer.reputation > userClub.reputation + 2;
          const sens = targetP?.personality ? (PLAYER_PERSONALITIES[targetP.personality]?.unrestSensitivity ?? 1) : 1;
          const willUnsettle = Boolean(biggerClub && targetP && sens >= 0.7);
          showToast(
            willUnsettle
              ? `Rejected ${buyer!.name}'s bid — ${bid.playerName} is frustrated!`
              : `Rejected bid for ${bid.playerName}`,
            'amber',
          );
          return {
            ...prev,
            bids: prev.bids.map((b) => (b.id === bidId ? { ...b, status: 'rejected' as const } : b)),
            players: willUnsettle
              ? prev.players.map((p) =>
                  p.id === bid.playerId
                    ? {
                        ...p,
                        morale: Math.max(25, p.morale - Math.round(12 * sens)),
                        playingTimeHappiness: 'Unhappy',
                        transferUnrest: {
                          fromClubName: buyer!.name,
                          week: prev.week,
                          season: prev.season,
                          message: `Wanted to speak with ${buyer!.name} after you turned down €${bid.amount.toFixed(1)}M.`,
                        },
                      }
                    : p,
                )
              : prev.players,
          };
        }
        const targetLoaned = prev.players.find((p) => p.id === bid.playerId);
        if (targetLoaned?.loanedFromClubId && targetLoaned.clubId === prev.userClubId) {
          showToast(`Cannot sell ${bid.playerName} — he belongs to another club on loan.`, 'rose');
          return {
            ...prev,
            bids: prev.bids.map((b) => (b.id === bidId ? { ...b, status: 'rejected' as const } : b)),
          };
        }
        const buyer = prev.clubs.find((c) => c.id === bid.fromClubId);
        const soldPlayer = prev.players.find((p) => p.id === bid.playerId);
        const remainingAll = prev.players.filter(
          (p) => p.clubId === prev.userClubId && !p.isYouthProspect && !p.loanedToClubId && p.id !== bid.playerId,
        );
        if (remainingAll.length < 11) {
          showToast(`Cannot sell ${bid.playerName} — squad must keep at least 11 senior players.`, 'rose');
          return prev;
        }
        // Handle incoming Loan / Loan-to-Buy offers cleanly!
        if (bid.isLoanOffer && buyer && soldPlayer) {
          const remainingLoan = remainingAll.filter((p) => !p.injury && !(p.suspendedMatches && p.suspendedMatches > 0));
          const soldPosLoan = soldPlayer.position;
          const repLoan = [...remainingLoan]
            .sort(
              (a, b) =>
                Number(b.position === soldPosLoan) - Number(a.position === soldPosLoan) ||
                Number(b.secondaryPositions?.includes(soldPosLoan)) - Number(a.secondaryPositions?.includes(soldPosLoan)) ||
                b.overall - a.overall,
            )
            .find((p) => !prev.tactics.slotPlayerIds.includes(p.id));
          const loanSlots = prev.tactics.slotPlayerIds.map((id) => (id === bid.playerId ? repLoan?.id ?? '' : id));
          const loanBench = prev.tactics.benchPlayerIds.filter((id) => id !== bid.playerId && id !== repLoan?.id);
          const loanFee = Number(Math.max(0, bid.amount).toFixed(2));
          const wagePct = bid.loanWagePct ?? 75;
          const buyOpt = bid.loanBuyOption;
          showToast(
            `${bid.playerName} loaned to ${buyer.name} (${wagePct}% wages${buyOpt ? `, €${buyOpt.toFixed(1)}M opt` : ''})`,
            'emerald',
          );
          return {
            ...prev,
            transferBudget: Number((prev.transferBudget + loanFee).toFixed(2)),
            cashBalance: Number((prev.cashBalance + loanFee).toFixed(2)),
            clubs: prev.clubs.map((c) =>
              c.id === buyer.id ? { ...c, budget: Number(Math.max(0, c.budget - loanFee).toFixed(1)) } : c,
            ),
            players: prev.players.map((p) =>
              p.id === bid.playerId
                ? {
                    ...p,
                    clubId: buyer.id,
                    loanedFromClubId: prev.userClubId,
                    loanedToClubId: buyer.id,
                    loanReturnSeason: prev.season + 1,
                    loanWagePct: wagePct,
                    loanBuyOption: buyOpt,
                    loanStartOvr: p.overall,
                    loanStartSeason: prev.season,
                    loanStartWeek: prev.week,
                    transferListed: false,
                    transferListedWeek: undefined,
                    customAskingPrice: undefined,
                    transferUnrest: undefined,
                    playingTimeHappiness: 'Happy',
                  }
                : p,
            ),
            tactics: { ...prev.tactics, slotPlayerIds: loanSlots, benchPlayerIds: loanBench },
            bids: prev.bids.map((b) => (b.id === bidId ? { ...b, status: 'accepted' as const } : b)),
            news: [
              {
                id: `news-loan-out-${bid.id}`,
                week: prev.week,
                season: prev.season,
                category: 'Transfer' as const,
                title: `Loan Out: ${bid.playerName} joins ${buyer.name}`,
                body: `${buyer.name} will cover ${wagePct}% of ${bid.playerName}'s wages${loanFee > 0 ? ` with a €${loanFee.toFixed(1)}M loan fee` : ''}${buyOpt ? ` and an optional €${buyOpt.toFixed(1)}M buy clause` : ''}.`,
                read: false,
                playerId: bid.playerId,
                clubId: prev.userClubId,
                impact: `Loan (${wagePct}%W)`,
                stats: [
                  { label: 'Loan Fee', value: loanFee > 0 ? `€${loanFee.toFixed(1)}M` : 'Free', tone: 'emerald' as const },
                  { label: 'Wage Covered', value: `${wagePct}%`, tone: 'emerald' as const },
                  { label: 'Buy Option', value: buyOpt ? `€${buyOpt.toFixed(1)}M` : 'None', tone: 'amber' as const },
                  { label: 'Destination', value: buyer.shortName, tone: 'sky' as const },
                ],
              },
              ...prev.news,
            ].slice(0, 60),
          };
        }
        const sellOn = soldPlayer?.sellOnClause;
        const sellOnFee = sellOn && sellOn.pct > 0 ? Number(((bid.amount * sellOn.pct) / 100).toFixed(2)) : 0;
        const sellOnClubName = sellOn ? prev.clubs.find((c) => c.id === sellOn.clubId)?.name ?? 'former club' : '';
        const netSaleProceeds = Number(Math.max(0, bid.amount - sellOnFee).toFixed(2));
        const budgetBoost = Number((netSaleProceeds * 0.85).toFixed(2));

        const remaining = remainingAll.filter((p) => !p.injury && !(p.suspendedMatches && p.suspendedMatches > 0));
        const soldPos = soldPlayer?.position;
        const replacement = [...remaining]
          .sort(
            (a, b) =>
              Number(b.position === soldPos) - Number(a.position === soldPos) ||
              Number(b.secondaryPositions?.includes(soldPos!)) - Number(a.secondaryPositions?.includes(soldPos!)) ||
              b.overall - a.overall,
          )
          .find((p) => !prev.tactics.slotPlayerIds.includes(p.id));
        const nextSlots = prev.tactics.slotPlayerIds.map((id) => (id === bid.playerId ? replacement?.id ?? '' : id));
        const nextBench = prev.tactics.benchPlayerIds.filter((id) => id !== bid.playerId && id !== replacement?.id);

        showToast(
          sellOnFee > 0
            ? `Sold ${bid.playerName} to ${buyer?.name ?? 'club'} for €${bid.amount.toFixed(1)}M (€${sellOnFee.toFixed(1)}M sell-on paid)`
            : `Sold ${bid.playerName} to ${buyer?.name ?? 'club'} for €${bid.amount.toFixed(1)}M`,
          'emerald',
        );
        return {
          ...prev,
          transferBudget: Number((prev.transferBudget + budgetBoost).toFixed(2)),
          cashBalance: Number((prev.cashBalance + netSaleProceeds).toFixed(2)),
          seasonNetTransferSpend: Number(((prev.seasonNetTransferSpend ?? 0) - netSaleProceeds).toFixed(2)),
          clubs: prev.clubs.map((c) => {
            if (buyer && c.id === buyer.id) {
              return { ...c, budget: Number(Math.max(0, c.budget - bid.amount).toFixed(1)) };
            }
            if (sellOn && sellOnFee > 0 && c.id === sellOn.clubId) {
              return { ...c, budget: Number((c.budget + sellOnFee).toFixed(1)) };
            }
            return c;
          }),
          players: prev.players.map((p) =>
            p.id === bid.playerId
              ? {
                  ...p,
                  clubId: bid.fromClubId,
                  transferListed: false,
                  transferListedWeek: undefined,
                  customAskingPrice: undefined,
                  shortlisted: false,
                  addOnClause: null,
                  sellOnClause: null,
                  transferUnrest: undefined,
                  ...(p.isAcademyGraduate || p.academyGraduateClubId === prev.userClubId
                    ? { academyGraduateClubId: prev.userClubId, academySaleFee: bid.amount }
                    : {}),
                }
              : p,
          ),
          tactics: { ...prev.tactics, slotPlayerIds: nextSlots, benchPlayerIds: nextBench },
          bids: prev.bids.map((b) => (b.id === bidId ? { ...b, status: 'accepted' as const } : b)),
          news: [
            {
              id: `news-sold-${bidId}`,
              week: prev.week,
              season: prev.season,
              category: 'Transfer' as const,
              title: `${bid.playerName} departs for ${buyer?.name ?? 'rival'} (€${bid.amount.toFixed(1)}M)`,
              body: `The club finalized the sale of ${bid.playerName}.${sellOnFee > 0 ? ` ${sellOn!.pct}% sell-on (€${sellOnFee.toFixed(1)}M) went to ${sellOnClubName}.` : ''} 85% of net proceeds (€${budgetBoost.toFixed(1)}M) have been reinvested into the transfer budget.`,
              read: false,
              playerId: bid.playerId,
              clubId: prev.userClubId,
              impact: `+€${netSaleProceeds.toFixed(1)}M`,
              stats: [
                { label: 'Sale Fee', value: `€${bid.amount.toFixed(1)}M`, tone: 'emerald' as const },
                { label: 'Budget Reinvested', value: `+€${budgetBoost.toFixed(1)}M`, tone: 'emerald' as const },
                { label: 'Wage Freed', value: `-€${soldPlayer?.wage ?? 0}k/wk`, tone: 'sky' as const },
                { label: 'Route', value: `${prev.clubs.find((c) => c.id === prev.userClubId)?.shortName ?? 'Club'} → ${buyer?.shortName ?? 'Rival'}`, tone: 'sky' as const },
              ],
              details: [
                `Financial Breakdown: Gross fee €${bid.amount.toFixed(1)}M${sellOnFee > 0 ? ` minus €${sellOnFee.toFixed(1)}M (${sellOn!.pct}%) sell-on to ${sellOnClubName}` : ''}. Net proceeds €${netSaleProceeds.toFixed(1)}M, with €${budgetBoost.toFixed(1)}M (85%) added to your transfer budget.`,
                `Wage Bill Relief: €${soldPlayer?.wage ?? 0}k/wk removed from the weekly payroll upon departure.`,
                `Buyer & Seller: ${prev.clubs.find((c) => c.id === prev.userClubId)?.name ?? 'Your Club'} → ${buyer?.name ?? 'Rival Club'}.`,
              ],
            },
            ...prev.news,
          ].slice(0, 60),
        };
      });
    },
    [showToast],
  );

  const counterIncomingBid = useCallback(
    (bidId: string, counterInput: number | TransferPackage) => {
      const isPkg = typeof counterInput === 'object' && counterInput !== null;
      const rawPkg: TransferPackage = isPkg
        ? normalizeTransferPackage(counterInput)
        : normalizeTransferPackage({
            upfrontFee: counterInput,
            installments: 0,
            addOns: 0,
            sellOnPct: 0,
          });
      const headline = getPackageHeadlineTotal(rawPkg);
      if (!Number.isFinite(headline) || headline <= 0) {
        showToast('Enter a valid positive counter-offer fee.', 'rose');
        return;
      }
      setState((prev) => {
        const bid = prev.bids.find((b) => b.id === bidId);
        if (!bid || bid.status !== 'pending') return prev;
        if (!prev.transferWindowOpen) {
          const exp = expirePendingIncomingBids(prev.bids, prev.season, prev.week);
          showToast('Transfer window is closed — cannot negotiate pending offers.', 'amber');
          return {
            ...prev,
            bids: exp.bids,
            news: exp.newsItem ? [exp.newsItem, ...prev.news].slice(0, 60) : prev.news,
          };
        }
        const player = prev.players.find((p) => p.id === bid.playerId);
        const buyer = prev.clubs.find((c) => c.id === bid.fromClubId);
        if (!player || !buyer) return prev;
        const initialAmount = bid.initialAmount ?? bid.amount;
        const counterCount = bid.counterCount ?? 0;
        const maxPatience = bid.maxPatience ?? 3;
        const curPatience = bid.patience ?? maxPatience;
        if (counterCount >= 3 || curPatience <= 0) {
          showToast(`${buyer.name} won't negotiate further — accept or reject their €${bid.amount.toFixed(1)}M offer.`, 'amber');
          return prev;
        }
        const evalRes = evaluateIncomingCounterOffer({
          counterPkg: rawPkg,
          initialAmount,
          buyer,
          player,
          patience: curPatience,
        });
        const priorRounds = bid.rounds ?? [
          {
            actor: 'buyer' as const,
            action: 'offer' as const,
            amount: initialAmount,
            message: `${buyer.name} opened at €${initialAmount.toFixed(1)}M.`,
            week: bid.week,
          },
        ];
        const userRound = {
          actor: 'user' as const,
          action: 'counter' as const,
          amount: headline,
          pkg: rawPkg,
          message: `Countered: ${formatPackageSummary(rawPkg)} (€${headline.toFixed(1)}M total).`,
          week: prev.week,
        };
        if (evalRes.outcome === 'accept') {
          showToast(`${buyer.name} matched your €${evalRes.finalAmount.toFixed(1)}M counter! Click Accept to finalize.`, 'emerald');
          return {
            ...prev,
            bids: prev.bids.map((b) =>
              b.id === bidId
                ? {
                    ...b,
                    amount: evalRes.finalAmount,
                    upfrontFee: evalRes.revisedPackage.upfrontFee,
                    installments: evalRes.revisedPackage.installments,
                    addOns: evalRes.revisedPackage.addOns,
                    appearanceAddOn: evalRes.revisedPackage.appearanceAddOn,
                    goalAddOn: evalRes.revisedPackage.goalAddOn,
                    promotionAddOn: evalRes.revisedPackage.promotionAddOn,
                    sellOnPct: evalRes.revisedPackage.sellOnPct,
                    loanBack: evalRes.revisedPackage.loanBack,
                    wageSharePct: evalRes.revisedPackage.wageSharePct,
                    counterAmount: evalRes.finalAmount,
                    initialAmount,
                    counterCount: counterCount + 1,
                    patience: evalRes.nextPatience,
                    maxPatience,
                    rounds: [
                      ...priorRounds,
                      userRound,
                      {
                        actor: 'buyer' as const,
                        action: 'accept' as const,
                        amount: evalRes.finalAmount,
                        pkg: evalRes.revisedPackage,
                        message: evalRes.message,
                        week: prev.week,
                      },
                    ],
                    message: evalRes.message,
                  }
                : b,
            ),
          };
        }
        if (evalRes.outcome === 'compromise') {
          showToast(`${buyer.name} countered with €${evalRes.finalAmount.toFixed(1)}M`, 'amber');
          return {
            ...prev,
            bids: prev.bids.map((b) =>
              b.id === bidId
                ? {
                    ...b,
                    amount: evalRes.finalAmount,
                    upfrontFee: evalRes.revisedPackage.upfrontFee,
                    installments: evalRes.revisedPackage.installments,
                    addOns: evalRes.revisedPackage.addOns,
                    appearanceAddOn: evalRes.revisedPackage.appearanceAddOn,
                    goalAddOn: evalRes.revisedPackage.goalAddOn,
                    promotionAddOn: evalRes.revisedPackage.promotionAddOn,
                    sellOnPct: evalRes.revisedPackage.sellOnPct,
                    loanBack: evalRes.revisedPackage.loanBack,
                    wageSharePct: evalRes.revisedPackage.wageSharePct,
                    counterAmount: evalRes.finalAmount,
                    initialAmount,
                    counterCount: counterCount + 1,
                    patience: evalRes.nextPatience,
                    maxPatience,
                    rounds: [
                      ...priorRounds,
                      userRound,
                      {
                        actor: 'buyer' as const,
                        action: 'counter' as const,
                        amount: evalRes.finalAmount,
                        pkg: evalRes.revisedPackage,
                        message: evalRes.message,
                        week: prev.week,
                      },
                    ],
                    message: evalRes.message,
                  }
                : b,
            ),
          };
        }
        showToast(`${buyer.name} withdrew their bid after your €${headline.toFixed(1)}M demand`, 'rose');
        return {
          ...prev,
          bids: prev.bids.map((b) =>
            b.id === bidId
              ? {
                  ...b,
                  status: 'rejected' as const,
                  initialAmount,
                  counterCount: counterCount + 1,
                  patience: 0,
                  maxPatience,
                  rounds: [
                    ...priorRounds,
                    userRound,
                    {
                      actor: 'buyer' as const,
                      action: 'walk-away' as const,
                      amount: headline,
                      message: evalRes.message,
                      week: prev.week,
                    },
                  ],
                  message: evalRes.message,
                }
              : b,
          ),
        };
      });
    },
    [showToast],
  );

  // Youth Academy actions
  const setYouthFocus = useCallback((playerId: string, focus: DevelopmentFocus) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === playerId ? { ...p, developmentFocus: focus } : p)),
    }));
  }, []);

  const setYouthMentor = useCallback((playerId: string, mentorId: string | null) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === playerId ? { ...p, mentorId } : p)),
    }));
  }, []);

  const promoteYouthPlayer = useCallback(
    (playerId: string) => {
      setState((prev) => {
        const p = prev.players.find((x) => x.id === playerId);
        if (!p || p.clubId !== prev.userClubId || !p.isYouthProspect) return prev;
        if (p.loanedToClubId) {
          showToast(`Cannot promote ${p.name} while out on loan — recall first.`, 'amber');
          return prev;
        }
        const alreadyInXi = prev.tactics.slotPlayerIds.includes(playerId);
        const alreadyOnBench = prev.tactics.benchPlayerIds.includes(playerId);
        const canAutoBench = !alreadyInXi && !alreadyOnBench && !p.injury && (p.suspendedMatches ?? 0) === 0 && !p.loanedToClubId;
        const nextBench = canAutoBench && prev.tactics.benchPlayerIds.length < 9
          ? [...prev.tactics.benchPlayerIds, playerId]
          : prev.tactics.benchPlayerIds;
        showToast(`${p.name} promoted to the first team`, 'emerald');
        const nextCount = prev.promotedYouthCount + 1;
        const prevMgrStats = prev.userManagerStats ?? createDefaultManagerPlaystyleStats();
        return {
          ...prev,
          promotedYouthCount: nextCount,
          userManagerStats: { ...prevMgrStats, youthPromoted: prevMgrStats.youthPromoted + 1 },
          players: prev.players.map((x) =>
            x.id === playerId
              ? {
                  ...x,
                  isYouthProspect: false,
                  isAcademyGraduate: true,
                  academyGraduateClubId: prev.userClubId,
                  academyPromotedSeason: prev.season,
                  wage: Math.max(8, x.wage + 4),
                }
              : x,
          ),
          tactics: { ...prev.tactics, benchPlayerIds: nextBench },
          boardObjectives: prev.boardObjectives.map((obj) =>
            obj.id === 'obj-youth'
              ? {
                  ...obj,
                  currentLabel: `${nextCount} promoted`,
                  progress: Math.min(100, nextCount * 50),
                  status: (nextCount >= 2 ? 'Achieved' : obj.status),
                }
              : obj,
          ),
          news: [
            {
              id: `news-promo-${playerId}-${Date.now()}`,
              week: prev.week,
              season: prev.season,
              category: 'Youth' as const,
              title: `${p.name} promoted to the first-team squad`,
              body: `Supporters welcomed another academy graduate stepping up into senior football.`,
              read: false,
              playerId,
              impact: 'Promoted',
            },
            ...prev.news,
          ].slice(0, 60),
        };
      });
    },
    [showToast],
  );

  const releaseYouthPlayer = useCallback(
    (playerId: string) => {
      setState((prev) => {
        const p = prev.players.find((x) => x.id === playerId);
        if (p) showToast(`${p.name} released from academy`, 'amber');
        return {
          ...prev,
          players: prev.players.filter((x) => x.id !== playerId),
          tactics: {
            ...prev.tactics,
            slotPlayerIds: prev.tactics.slotPlayerIds.map((id) => (id === playerId ? '' : id)),
            benchPlayerIds: prev.tactics.benchPlayerIds.filter((id) => id !== playerId),
          },
        };
      });
    },
    [showToast],
  );

  const signYouthIntakeProspect = useCallback(
    (playerId: string) => {
      setState((prev) => {
        const pending = prev.pendingYouthIntake ?? [];
        const target = pending.find((p) => p.id === playerId);
        if (!target) return prev;
        const academyCount = prev.players.filter((p) => p.clubId === prev.userClubId && p.isYouthProspect).length;
        if (academyCount >= MAX_ACADEMY_SIZE) {
          showToast(`Academy is full (${MAX_ACADEMY_SIZE}/${MAX_ACADEMY_SIZE}). Promote or release a prospect first.`, 'rose');
          return prev;
        }
        const remaining = pending.filter((p) => p.id !== playerId);
        showToast(`${target.name} (${target.position}, ${target.overall}) signed to the academy`, 'emerald');
        return {
          ...prev,
          players: [...prev.players, { ...target, clubId: prev.userClubId, isYouthProspect: true }],
          pendingYouthIntake: remaining,
          youthIntakePendingNotice: remaining.length > 0 ? prev.youthIntakePendingNotice : false,
        };
      });
    },
    [showToast],
  );

  const releaseYouthIntakeProspect = useCallback(
    (playerId: string) => {
      setState((prev) => {
        const pending = prev.pendingYouthIntake ?? [];
        const target = pending.find((p) => p.id === playerId);
        if (!target) return prev;
        const remaining = pending.filter((p) => p.id !== playerId);
        showToast(`${target.name} declined from intake trial`, 'amber');
        return {
          ...prev,
          pendingYouthIntake: remaining,
          youthIntakePendingNotice: remaining.length > 0 ? prev.youthIntakePendingNotice : false,
        };
      });
    },
    [showToast],
  );

  const signAllYouthIntake = useCallback(() => {
    setState((prev) => {
      const pending = prev.pendingYouthIntake ?? [];
      if (pending.length === 0) return prev;
      const academyCount = prev.players.filter((p) => p.clubId === prev.userClubId && p.isYouthProspect).length;
      const openSlots = Math.max(0, MAX_ACADEMY_SIZE - academyCount);
      if (openSlots <= 0) {
        showToast(`Academy is full (${MAX_ACADEMY_SIZE}/${MAX_ACADEMY_SIZE}). Promote or release a prospect first.`, 'rose');
        return prev;
      }
      const sorted = [...pending].sort((a, b) => b.potential - a.potential || b.overall - a.overall);
      const toSign = sorted.slice(0, openSlots).map((p) => ({ ...p, clubId: prev.userClubId, isYouthProspect: true }));
      const signedIds = new Set(toSign.map((p) => p.id));
      const remaining = pending.filter((p) => !signedIds.has(p.id));
      showToast(
        `Signed ${toSign.length} prospect${toSign.length === 1 ? '' : 's'} to the academy${remaining.length > 0 ? ` (${remaining.length} left — academy full)` : ''}`,
        'emerald',
      );
      return {
        ...prev,
        players: [...prev.players, ...toSign],
        pendingYouthIntake: remaining,
        youthIntakePendingNotice: remaining.length > 0 ? prev.youthIntakePendingNotice : false,
      };
    });
  }, [showToast]);

  // Press conference & Mind Games Rivalry actions
  const answerPressConference = useCallback(
    (conferenceId: string, optionId: string) => {
      setState((prev) => {
        const pc = prev.pressConferences.find((c) => c.id === conferenceId);
        if (!pc || pc.answered) return prev;
        const opt = pc.options.find((o) => o.id === optionId);
        if (!opt) return prev;
        const clamp = (n: number, min = 15, max = 100) => Math.max(min, Math.min(max, n));
        const nextPressure = clamp((prev.mediaPressure ?? 38) + (opt.pressureDelta ?? 0), 5, 98);
        const nextRivalries: Record<string, ManagerRivalry> = { ...(prev.managerRivalries ?? {}) };

        if (pc.opponentClubId && (opt.rivalryDelta || opt.rivalReply)) {
          const oppClub = prev.clubs.find((c) => c.id === pc.opponentClubId);
          const mgrName = pc.opponentManager ?? getClubManagerName(pc.opponentClubId, oppClub?.name);
          const existing = nextRivalries[pc.opponentClubId];
          nextRivalries[pc.opponentClubId] = {
            clubId: pc.opponentClubId,
            clubName: oppClub?.name ?? 'Rival Club',
            managerName: mgrName,
            tension: clamp((existing?.tension ?? 0) + (opt.rivalryDelta ?? 0), -100, 100),
            clashes: (existing?.clashes ?? 0) + 1,
            lastQuote: opt.label,
            lastReply: opt.rivalReply ?? existing?.lastReply,
            lastWeek: prev.week,
            lastSeason: prev.season,
          };
        }

        showToast(
          opt.rivalReply
            ? `Press statement made — ${pc.opponentManager ?? 'rival manager'} fired back!`
            : 'Press conference response delivered',
          opt.rivalryDelta && opt.rivalryDelta <= -15 ? 'amber' : 'emerald',
        );

        const prevMgrStats = prev.userManagerStats ?? createDefaultManagerPlaystyleStats();
        const isWarmTone = opt.tone === 'Protective' || opt.tone === 'Diplomatic' || opt.tone === 'Measured';
        const isFieryTone = opt.tone === 'Demanding' || opt.tone === 'Mind Games' || opt.tone === 'Defiant' || opt.tone === 'Assertive';
        return {
          ...prev,
          userManagerStats: {
            ...prevMgrStats,
            pressWarmAnswers: prevMgrStats.pressWarmAnswers + (isWarmTone ? 1 : 0),
            pressFieryAnswers: prevMgrStats.pressFieryAnswers + (isFieryTone ? 1 : 0),
          },
          squadMorale: clamp(prev.squadMorale + opt.moraleDelta),
          boardConfidence: clamp(prev.boardConfidence + opt.boardDelta),
          fanSupport: clamp(prev.fanSupport + opt.fanDelta),
          mediaPressure: nextPressure,
          managerRivalries: nextRivalries,
          pressConferences: prev.pressConferences.map((c) =>
            c.id === conferenceId ? { ...c, answered: true, chosenOptionId: optionId } : c,
          ),
          news: [
            {
              id: `news-pc-${conferenceId}`,
              week: prev.week,
              season: prev.season,
              category: 'Media' as const,
              title: `${opt.tone} press briefing${pc.opponentManager ? ` sparks reaction from ${pc.opponentManager}` : ''}`,
              body: opt.rivalReply ? `${opt.mediaReaction} ${opt.rivalReply}` : opt.mediaReaction,
              read: false,
              impact: `Fans ${opt.fanDelta >= 0 ? '+' : ''}${opt.fanDelta} · Board ${opt.boardDelta >= 0 ? '+' : ''}${opt.boardDelta}`,
            },
            ...prev.news,
          ].slice(0, 60),
        };
      });
    },
    [showToast],
  );

  const fireMindGame = useCallback(
    (targetClubId: string, actionId: MindGameActionId) => {
      const def = MIND_GAME_ACTIONS.find((a) => a.id === actionId);
      if (!def) return;
      setState((prev) => {
        const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
        const oppClub = prev.clubs.find((c) => c.id === targetClubId);
        if (!userClub || !oppClub) return prev;
        const absWeek = prev.season * 100 + prev.week;
        if (prev.lastMindGameAbsWeek === absWeek) {
          showToast('You already launched a mind game this week — save headlines for next week.', 'amber');
          return prev;
        }
        const prevCooldowns = prev.mindGameCooldowns ?? {};
        const lastUsed = prevCooldowns[oppClub.id];
        if (typeof lastUsed === 'number' && absWeek - lastUsed < 2) {
          const waitWeeks = 2 - (absWeek - lastUsed);
          showToast(`You already stirred headlines with ${oppClub.name} — wait ${waitWeeks} week${waitWeeks > 1 ? 's' : ''}.`, 'amber');
          return prev;
        }
        const oppManager = getClubManagerName(oppClub.id, oppClub.name);
        const quote = def.buildQuote(userClub, oppClub, oppManager);
        const outcome = def.buildOutcome(userClub, oppClub, oppManager);
        const clamp = (n: number, min = 15, max = 100) => Math.max(min, Math.min(max, n));
        const nextRivalries: Record<string, ManagerRivalry> = { ...(prev.managerRivalries ?? {}) };
        const existing = nextRivalries[oppClub.id];
        nextRivalries[oppClub.id] = {
          clubId: oppClub.id,
          clubName: oppClub.name,
          managerName: oppManager,
          tension: clamp((existing?.tension ?? 0) + outcome.rivalryDelta, -100, 100),
          clashes: (existing?.clashes ?? 0) + 1,
          lastQuote: quote,
          lastReply: outcome.rivalReply || existing?.lastReply,
          lastWeek: prev.week,
          lastSeason: prev.season,
        };
        showToast(outcome.headline, outcome.rivalryDelta <= -15 ? 'amber' : 'emerald');
        return {
          ...prev,
          squadMorale: clamp(prev.squadMorale + outcome.moraleDelta),
          boardConfidence: clamp(prev.boardConfidence + outcome.boardDelta),
          fanSupport: clamp(prev.fanSupport + outcome.fanDelta),
          mediaPressure: clamp((prev.mediaPressure ?? 38) + outcome.pressureDelta, 5, 98),
          managerRivalries: nextRivalries,
          mindGameCooldowns: { ...prevCooldowns, [oppClub.id]: absWeek },
          lastMindGameAbsWeek: absWeek,
          news: [
            {
              id: `news-mg-${Date.now()}`,
              week: prev.week,
              season: prev.season,
              category: 'Media' as const,
              title: outcome.headline,
              body: `"${quote}" — ${outcome.mediaReaction}${outcome.rivalReply ? ` ${outcome.rivalReply}` : ''}`,
              read: false,
              clubId: oppClub.id,
              impact: def.tone,
            },
            ...prev.news,
          ].slice(0, 60),
        };
      });
    },
    [showToast],
  );

  // Stadium & Facility Upgrades
  const startFacilityUpgrade = useCallback(
    (facilityKey: FacilityKey) => {
      setState((prev) => {
        const fac = prev.facilities[facilityKey];
        if (prev.activeConstruction) {
          showToast('Another construction project is currently active', 'amber');
          return prev;
        }
        const worldEra = getWorldTechEra(prev.season);
        const canLevelUp = fac.level < fac.maxLevel;
        const canModernize = (fac.techEra ?? 1) < worldEra;
        if (!canLevelUp && !canModernize) return prev;
        if (prev.cashBalance < fac.upgradeCost) {
          showToast(`Insufficient club cash (€${fac.upgradeCost}M needed)`, 'rose');
          return prev;
        }
        const targetLevel = canLevelUp ? fac.level + 1 : fac.level;
        const targetTechEra = Math.max(fac.techEra ?? 1, worldEra);
        const eraMeta = getTechEraMeta(targetTechEra);
        const isModernizeOnly = !canLevelUp && canModernize;
        showToast(
          isModernizeOnly
            ? `Modernization started on ${fac.name} (${eraMeta.shortLabel})`
            : `Construction started on ${fac.name}`,
          'emerald',
        );
        return {
          ...prev,
          cashBalance: Number((prev.cashBalance - fac.upgradeCost).toFixed(2)),
          activeConstruction: {
            facilityKey,
            targetLevel,
            targetTechEra,
            weeksRemaining: fac.upgradeWeeks,
            totalWeeks: fac.upgradeWeeks,
            startedWeek: prev.week,
          },
          news: [
            {
              id: `news-build-${facilityKey}-${Date.now()}`,
              week: prev.week,
              season: prev.season,
              category: 'Stadium' as const,
              title: isModernizeOnly
                ? `Modernizing ${fac.name} to ${eraMeta.shortLabel} (${eraMeta.label})`
                : `Ground broken on ${fac.name} Level ${targetLevel} (${eraMeta.shortLabel})`,
              body: `Approved €${fac.upgradeCost}M capital project. Estimated completion in ${fac.upgradeWeeks} weeks.`,
              read: false,
              impact: `${fac.upgradeWeeks}w build`,
            },
            ...prev.news,
          ].slice(0, 60),
        };
      });
    },
    [showToast],
  );

  // News actions
  const markNewsRead = useCallback((newsId: string) => {
    setState((prev) => ({
      ...prev,
      news: prev.news.map((n) => (n.id === newsId ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNewsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      news: prev.news.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const dismissWindowAlert = useCallback((key: string) => {
    setState((prev) => ({
      ...prev,
      dismissedWindowAlerts: {
        ...(prev.dismissedWindowAlerts ?? {}),
        [key]: true,
      },
    }));
  }, []);

  // Dashboard Widget Customization
  const updateDashboardWidgets = useCallback((widgets: DashboardWidgetConfig[]) => {
    setState((prev) => ({ ...prev, dashboardWidgets: widgets }));
  }, []);

  const toggleWidgetVisibility = useCallback((id: DashboardWidgetId) => {
    setState((prev) => ({
      ...prev,
      dashboardWidgets: prev.dashboardWidgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)),
    }));
  }, []);

  const toggleWidgetSpan = useCallback((id: DashboardWidgetId) => {
    setState((prev) => ({
      ...prev,
      dashboardWidgets: prev.dashboardWidgets.map((w) =>
        w.id === id ? { ...w, span: w.span === 'full' ? 'half' : 'full' } : w,
      ),
    }));
  }, []);

  const moveWidget = useCallback((id: DashboardWidgetId, dir: 'up' | 'down') => {
    setState((prev) => {
      const list = [...prev.dashboardWidgets];
      const idx = list.findIndex((w) => w.id === id);
      const target = dir === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, dashboardWidgets: list };
    });
  }, []);

  // Live Editor actions (FM In-Game Editor style)
  const editorUpdatePlayer = useCallback((playerId: string, patch: Partial<Player>) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => {
        if (p.id !== playerId) return p;
        const nextOvr = patch.overall ?? p.overall;
        const nextPot = Math.max(nextOvr, patch.potential ?? p.potential);
        return { ...p, ...patch, overall: nextOvr, potential: nextPot };
      }),
    }));
  }, []);

  const editorUpdatePlayerAttributes = useCallback((playerId: string, patch: Partial<PlayerAttributes>) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === playerId ? { ...p, attributes: { ...p.attributes, ...patch } } : p,
      ),
    }));
  }, []);

  const editorUpdatePlayerDetailedAttributes = useCallback(
    (
      playerId: string,
      overridesPatch: Record<string, number> | null,
      coreAttrPatch?: Partial<PlayerAttributes>,
      nextOverall?: number,
    ) => {
      setState((prev) => ({
        ...prev,
        players: prev.players.map((p) => {
          if (p.id !== playerId) return p;
          const nextOverrides =
            overridesPatch === null
              ? undefined
              : { ...(p.detailedAttributeOverrides ?? {}), ...overridesPatch };
          const nextAttrs = coreAttrPatch ? { ...p.attributes, ...coreAttrPatch } : p.attributes;
          const ovr = nextOverall !== undefined ? Math.max(40, Math.min(99, Math.round(nextOverall))) : p.overall;
          const pot = Math.max(ovr, p.potential);
          return {
            ...p,
            attributes: nextAttrs,
            overall: ovr,
            potential: pot,
            detailedAttributeOverrides: nextOverrides,
          };
        }),
      }));
    },
    [],
  );

  const editorMovePlayerToClub = useCallback(
    (playerId: string, targetClubId: string | null) => {
      setState((prev) => {
        const player = prev.players.find((p) => p.id === playerId);
        if (!player) return prev;
        const movingAwayFromUser = player.clubId === prev.userClubId && targetClubId !== prev.userClubId;
        const movingToUser = targetClubId === prev.userClubId;

        const nextPlayers = prev.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                clubId: targetClubId,
                isYouthProspect: targetClubId === prev.userClubId ? false : p.isYouthProspect,
                scoutProgress: movingToUser ? 100 : p.scoutProgress,
                transferListed: false,
              }
            : p,
        );

        let nextSlots = [...prev.tactics.slotPlayerIds];
        let nextBench = [...prev.tactics.benchPlayerIds];

        if (movingAwayFromUser) {
          if (prev.delegation?.autoSquadSelection) {
            nextSlots = nextSlots.map((id) => (id === playerId ? '' : id));
            nextBench = nextBench.filter((id) => id !== playerId);
          } else {
            const replacement = nextPlayers
              .filter((p) => p.clubId === prev.userClubId && !p.isYouthProspect && p.id !== playerId && !nextSlots.includes(p.id))
              .sort((a, b) => b.overall - a.overall)[0];
            nextSlots = nextSlots.map((id) => (id === playerId ? replacement?.id ?? '' : id));
            nextBench = nextBench.filter((id) => id !== playerId && id !== replacement?.id);
          }
        } else if (movingToUser && !nextSlots.includes(playerId) && !nextBench.includes(playerId) && nextBench.length < 9) {
          nextBench.push(playerId);
        }

        const baseTactics = { ...prev.tactics, slotPlayerIds: nextSlots, benchPlayerIds: nextBench };
        const syncedTactics = movingAwayFromUser
          ? syncAutoSquadLineupIfEnabled(nextPlayers, prev.userClubId, baseTactics, prev.delegation)
          : baseTactics;

        const destName = targetClubId ? prev.clubs.find((c) => c.id === targetClubId)?.name ?? 'club' : 'Free Agency';
        showToast(`Moved ${player.name} to ${destName}`, 'emerald');
        return {
          ...prev,
          players: nextPlayers,
          tactics: syncedTactics,
        };
      });
    },
    [showToast],
  );

  const editorUpdateClub = useCallback((clubId: string, patch: Partial<Club>) => {
    setState((prev) => ({
      ...prev,
      clubs: prev.clubs.map((c) => {
        if (c.id !== clubId) return c;
        const nextRep = patch.reputation ?? c.reputation;
        const nextTier = patch.reputation !== undefined ? getReputationTier(nextRep) : c.reputationTier;
        return { ...c, ...patch, reputation: nextRep, reputationTier: nextTier };
      }),
    }));
  }, []);

  const editorUpdateCoach = useCallback(
    (coachId: string, patch: Partial<import('../types/game').CoachStaff>) => {
      setState((prev) => {
        const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
        const training = prev.training ?? buildDefaultTrainingState(userClub?.reputation ?? 60);
        const fullCoaches = ensureCompleteClubStaff(training.coaches, userClub?.reputation ?? 60);
        const nextCoaches = fullCoaches.map((c) => (c.id === coachId ? { ...c, ...patch } : c));
        return {
          ...prev,
          training: { ...training, coaches: nextCoaches },
        };
      });
    },
    [],
  );

  const editorMaxAllStaff = useCallback(() => {
    setState((prev) => {
      const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
      const training = prev.training ?? buildDefaultTrainingState(userClub?.reputation ?? 60);
      const fullCoaches = ensureCompleteClubStaff(training.coaches, userClub?.reputation ?? 60);
      const nextCoaches = fullCoaches.map((c) => ({
        ...c,
        rating: 95,
        youthBoost: c.role === 'Head of Youth Dev' || c.role === 'U21 Coach' ? 15 : c.youthBoost,
        wage: computeStaffWeeklyWage(c.role, 95),
      }));
      showToast('All 11 club staff maxed to 95 rating', 'emerald');
      return {
        ...prev,
        training: { ...training, coaches: nextCoaches },
      };
    });
  }, [showToast]);

  const editorUpdateScout = useCallback(
    (scoutId: string, patch: Partial<import('../types/game').Scout>) => {
      setState((prev) => ({
        ...prev,
        scouts: prev.scouts.map((s) => (s.id === scoutId ? { ...s, ...patch } : s)),
      }));
    },
    [],
  );

  const editorMaxAllScouts = useCallback(() => {
    setState((prev) => {
      showToast('All active scouts maxed to 95/95', 'emerald');
      return {
        ...prev,
        scouts: prev.scouts.map((s) => ({ ...s, judgingAbility: 95, judgingPotential: 95 })),
      };
    });
  }, [showToast]);

  const editorUpdateManagerProfile = useCallback(
    (patch: {
      managerName?: string;
      managerNationality?: string;
      managerReputation?: number;
      managerAttributeOverrides?: Partial<import('../types/game').ManagerAttributes> | null;
      userManagerStatsPatch?: Partial<import('../types/game').ManagerPlaystyleStats>;
    }) => {
      setState((prev) => {
        const nextName = patch.managerName !== undefined ? patch.managerName : prev.managerName;
        const nextNat = patch.managerNationality !== undefined ? patch.managerNationality : prev.managerNationality;
        const nextRep =
          patch.managerReputation !== undefined
            ? Math.max(30, Math.min(99, Math.round(patch.managerReputation)))
            : prev.managerReputation;
        const nextOverrides =
          patch.managerAttributeOverrides === null
            ? undefined
            : patch.managerAttributeOverrides
              ? { ...(prev.managerAttributeOverrides ?? {}), ...patch.managerAttributeOverrides }
              : prev.managerAttributeOverrides;
        const nextStats = patch.userManagerStatsPatch
          ? { ...(prev.userManagerStats ?? createDefaultManagerPlaystyleStats()), ...patch.userManagerStatsPatch }
          : prev.userManagerStats;
        const nextManagers = prev.managers?.map((m) =>
          m.isUser || m.id === 'mgr-user'
            ? {
                ...m,
                name: nextName,
                nationality: nextNat ?? m.nationality,
                reputation: nextRep,
              }
            : m,
        );
        return {
          ...prev,
          managerName: nextName,
          managerNationality: nextNat,
          managerReputation: nextRep,
          managerAttributeOverrides: nextOverrides,
          userManagerStats: nextStats,
          managers: nextManagers,
        };
      });
    },
    [],
  );

  const editorUpdateUserFinances = useCallback(
    (patch: {
      cashBalance?: number;
      transferBudget?: number;
      wageBudget?: number;
      boardConfidence?: number;
      fanSupport?: number;
      squadMorale?: number;
      transferWindowOpen?: boolean;
    }) => {
      setState((prev) => {
        const next: GameState = { ...prev, ...patch };
        if (patch.transferWindowOpen === false) {
          const exp = expirePendingIncomingBids(next.bids, next.season, next.week);
          if (exp.expiredCount > 0) {
            return {
              ...next,
              bids: exp.bids,
              news: exp.newsItem ? [exp.newsItem, ...next.news].slice(0, 60) : next.news,
            };
          }
        }
        return next;
      });
    },
    [],
  );

  const editorSetFacilityLevel = useCallback((key: FacilityKey, level: number) => {
    setState((prev) => {
      const clamped = Math.max(1, Math.min(prev.facilities[key].maxLevel, Math.round(level)));
      const nextCap = 24000 + clamped * 10000;
      const nextClubs =
        key === 'stadium'
          ? prev.clubs.map((c) =>
              c.id === prev.userClubId
                ? { ...c, stadiumCapacity: nextCap }
                : c,
            )
          : prev.clubs;
      const updatedFac = {
        ...prev.facilities[key],
        level: clamped,
        downgradedWarning: false,
        lastUpgradedSeason: prev.season,
      };
      updatedFac.benefitLabel = formatFacilityBenefitLabel(
        updatedFac,
        key === 'stadium' ? nextCap : undefined,
      );
      return {
        ...prev,
        clubs: nextClubs,
        facilities: {
          ...prev.facilities,
          [key]: updatedFac,
        },
      };
    });
  }, []);

  const editorCompleteConstruction = useCallback(() => {
    setState((prev) => {
      if (!prev.activeConstruction) return prev;
      const { facilityKey, targetLevel, targetTechEra } = prev.activeConstruction;
      const prevFac = prev.facilities[facilityKey];
      const isModernizeOnly = targetLevel === prevFac.level && (targetTechEra ?? 1) > (prevFac.techEra ?? 1);
      const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
      const nextCap = (userClub?.stadiumCapacity ?? 32000) + (facilityKey === 'stadium' && !isModernizeOnly ? 8000 : 0);
      const nextClubs =
        facilityKey === 'stadium' && !isModernizeOnly
          ? prev.clubs.map((c) =>
              c.id === prev.userClubId
                ? { ...c, stadiumCapacity: nextCap }
                : c,
            )
          : prev.clubs;
      const updatedFac = {
        ...prevFac,
        level: targetLevel,
        techEra: Math.max(prevFac.techEra ?? 1, targetTechEra ?? getWorldTechEra(prev.season)),
        lastUpgradedSeason: prev.season,
        downgradedWarning: false,
      };
      updatedFac.benefitLabel = formatFacilityBenefitLabel(
        updatedFac,
        facilityKey === 'stadium' ? nextCap : undefined,
      );
      showToast(`Completed ${updatedFac.name} (Lv ${targetLevel} · Gen ${updatedFac.techEra})`, 'emerald');
      return {
        ...prev,
        clubs: nextClubs,
        facilities: {
          ...prev.facilities,
          [facilityKey]: updatedFac,
        },
        activeConstruction: null,
      };
    });
  }, [showToast]);

  const editorBulkAction = useCallback(
    (
      action:
        | 'heal-user'
        | 'heal-world'
        | 'max-fitness-user'
        | 'max-morale-user'
        | 'reveal-scouts'
        | 'youth-boost'
        | 'clear-bids',
    ) => {
      setState((prev) => {
        if (action === 'heal-user') {
          showToast('Healed all user squad injuries', 'emerald');
          return {
            ...prev,
            players: prev.players.map((p) => (p.clubId === prev.userClubId ? { ...p, injury: null } : p)),
          };
        }
        if (action === 'heal-world') {
          showToast('Cleared every injury worldwide', 'emerald');
          return { ...prev, players: prev.players.map((p) => ({ ...p, injury: null })) };
        }
        if (action === 'max-fitness-user') {
          showToast('Squad fitness & sharpness set to 100%', 'emerald');
          return {
            ...prev,
            players: prev.players.map((p) =>
              p.clubId === prev.userClubId ? { ...p, fitness: 100, sharpness: 100 } : p,
            ),
          };
        }
        if (action === 'max-morale-user') {
          showToast('Squad morale maxed at 100%', 'emerald');
          return {
            ...prev,
            squadMorale: 100,
            players: prev.players.map((p) => (p.clubId === prev.userClubId ? { ...p, morale: 100 } : p)),
          };
        }
        if (action === 'reveal-scouts') {
          showToast('All global scouting reports unlocked (100%)', 'emerald');
          return { ...prev, players: prev.players.map((p) => ({ ...p, scoutProgress: 100 })) };
        }
        if (action === 'youth-boost') {
          showToast('Boosted all academy prospects (+6 OVR, +4 POT)', 'emerald');
          return {
            ...prev,
            players: prev.players.map((p) =>
              p.clubId === prev.userClubId && p.isYouthProspect
                ? {
                    ...p,
                    overall: Math.min(96, p.overall + 6),
                    potential: Math.min(99, p.potential + 4),
                    attributes: {
                      pace: Math.min(99, p.attributes.pace + 5),
                      shooting: Math.min(99, p.attributes.shooting + 5),
                      passing: Math.min(99, p.attributes.passing + 5),
                      dribbling: Math.min(99, p.attributes.dribbling + 5),
                      defending: Math.min(99, p.attributes.defending + 5),
                      physical: Math.min(99, p.attributes.physical + 5),
                      vision: Math.min(99, p.attributes.vision + 5),
                      composure: Math.min(99, p.attributes.composure + 5),
                    },
                  }
                : p,
            ),
          };
        }
        showToast('Cleared all pending transfer bids', 'amber');
        return { ...prev, bids: prev.bids.filter((b) => b.status !== 'pending') };
      });
    },
    [showToast],
  );

  const editorCreateWonderkid = useCallback(
    (opts: { position: Position; age: number; overall: number; potential: number; name?: string }) => {
      const firstNames = ['Mateo', 'Luca', 'Enzo', 'Callum', 'Jude', 'Thiago', 'Sami', 'Kai', 'Noah', 'Rafael'];
      const lastNames = ['Moretti', 'Silva', 'Belling', 'Alvarez', 'Reyes', 'Okafor', 'Jensen', 'Kovacs', 'Delgado', 'Hayes'];
      const fullName =
        opts.name?.trim() ||
        `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;
      const base = opts.overall;
      const roleMap: Record<Position, PlayerRole> = {
        GK: 'Sweeper Keeper',
        CB: 'Ball-Playing Defender',
        LB: 'Wing-Back',
        RB: 'Wing-Back',
        DM: 'Deep-Lying Playmaker',
        CM: 'Mezzala',
        AM: 'Advanced Playmaker',
        LW: 'Inside Forward',
        RW: 'Inside Forward',
        ST: 'Complete Forward',
      };
      const val = Number(Math.max(4, ((opts.overall - 55) * 0.9) + ((opts.potential - 80) * 1.4)).toFixed(1));
      setState((prev) => {
        const wonderkid: Player = {
          id: `wk-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          name: fullName,
          age: opts.age,
          nationality: 'England',
          region: 'UK & Ireland',
          clubId: prev.userClubId,
          position: opts.position,
          secondaryPositions: [],
          preferredRole: roleMap[opts.position],
          overall: opts.overall,
          potential: opts.potential,
          attributes: {
            pace: Math.min(99, base + 8),
            shooting: Math.min(99, opts.position === 'ST' || opts.position === 'AM' ? base + 7 : base - 4),
            passing: Math.min(99, base + 5),
            dribbling: Math.min(99, base + 9),
            defending: Math.min(99, opts.position === 'CB' || opts.position === 'DM' ? base + 8 : base - 10),
            physical: Math.min(99, base + 2),
            vision: Math.min(99, base + 6),
            composure: Math.min(99, base + 4),
          },
          traits: ['Speed Merchant', 'Line-Breaker'],
          marketValue: val,
          prevMarketValue: val,
          valueHistory: [{ week: prev.week, season: prev.season, value: val }],
          wage: 8,
          contractYears: 4,
          morale: 92,
          fitness: 100,
          sharpness: 88,
          form: [7.4, 7.8],
          demandScore: 76,
          transferListed: false,
          isBreakout: false,
          breakoutMomentum: 55,
          breakoutSeason: null,
          injury: null,
          stats: {
            appearances: 0,
            goals: 0,
            assists: 0,
            cleanSheets: 0,
            yellowCards: 0,
            redCards: 0,
            ratingSum: 0,
            ratingCount: 0,
            minutesPlayed: 0,
            motm: 0,
          },
          isYouthProspect: true,
          developmentFocus: 'Balanced',
          mentorId: null,
          xpProgress: 35,
          scoutProgress: 100,
          shortlisted: false,
          askingPriceMultiplier: 1.5,
        };
        showToast(`Wonderkid ${fullName} (${opts.overall}/${opts.potential}) added to Academy`, 'emerald');
        return { ...prev, players: [wonderkid, ...prev.players] };
      });
    },
    [showToast],
  );

  const editorReplaceState = useCallback(
    (next: GameState) => {
      try {
        const hydrated = hydrateSavedState({ ...next, careerStarted: true });
        setState(hydrated);
        const persistRes = persistGameState(hydrated);
        const clubName = hydrated.clubs.find((c) => c.id === hydrated.userClubId)?.name ?? 'Career';
        if (persistRes.ok) {
          showToast(`Imported ${clubName} (S${hydrated.season} Wk ${hydrated.week})`, 'emerald');
        } else {
          showToast(`Loaded ${clubName}, but save failed: ${persistRes.error}`, 'rose');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Save file could not be hydrated.';
        showToast(`Invalid save backup: ${msg}`, 'rose');
      }
    },
    [showToast],
  );

  // v4 Deep System Actions
  const setAutoSubsEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      delegation: {
        trainingMode: prev.delegation?.trainingMode ?? 'assisted',
        trainingPreset: prev.delegation?.trainingPreset ?? 'balanced-fitness',
        scoutingMode: prev.delegation?.scoutingMode ?? 'assisted',
        scoutingFocus: prev.delegation?.scoutingFocus ?? 'balanced',
        academyMode: prev.delegation?.academyMode ?? 'assisted',
        academyPolicy: prev.delegation?.academyPolicy ?? 'balanced',
        ...prev.delegation,
        autoSubsEnabled: enabled,
      },
    }));
    showToast(enabled ? 'Assistant Auto-Subs enabled for live matches' : 'Manual substitutions restored', 'emerald');
  }, [showToast]);

  const setAutoSquadSelection = useCallback((enabled: boolean) => {
    setState((prev) => {
      const nextTactics = enabled
        ? buildAutoSquadLineup(prev.players.filter((p) => p.clubId === prev.userClubId), prev.tactics)
        : prev.tactics;
      return {
        ...prev,
        tactics: nextTactics,
        delegation: {
          trainingMode: prev.delegation?.trainingMode ?? 'assisted',
          trainingPreset: prev.delegation?.trainingPreset ?? 'balanced-fitness',
          scoutingMode: prev.delegation?.scoutingMode ?? 'assisted',
          scoutingFocus: prev.delegation?.scoutingFocus ?? 'balanced',
          academyMode: prev.delegation?.academyMode ?? 'assisted',
          academyPolicy: prev.delegation?.academyPolicy ?? 'balanced',
          ...prev.delegation,
          autoSquadSelection: enabled,
        },
      };
    });
    showToast(enabled ? 'Auto Squad Management ON — fittest XI selected' : 'Manual XI selection restored', 'emerald');
  }, [showToast]);

  const talkToPlayer = useCallback(
    (playerId: string, action: 'promise-minutes' | 'explain-role' | 'reassure') => {
      setState((prev) => {
        const p = prev.players.find((x) => x.id === playerId);
        if (!p) return prev;
        const absWeek = prev.season * 100 + prev.week;
        if (typeof p.lastTalkWeek === 'number' && absWeek - p.lastTalkWeek < 3) {
          const waitWeeks = 3 - (absWeek - p.lastTalkWeek);
          showToast(`${p.name} needs space after your last chat (wait ${waitWeeks} week${waitWeeks > 1 ? 's' : ''}).`, 'amber');
          return prev;
        }
        if (action === 'promise-minutes') {
          showToast(`Promised ${p.name} regular starts for 4 weeks (+14 morale)`, 'emerald');
          return {
            ...prev,
            players: prev.players.map((x) =>
              x.id === playerId
                ? { ...x, morale: Math.min(100, x.morale + 14), promisedMinutesWeeks: 4, playingTimeHappiness: 'Happy', transferUnrest: undefined, lastTalkWeek: absWeek }
                : x,
            ),
          };
        }
        if (action === 'explain-role') {
          const isTeam =
            p.personality === 'Team Player' ||
            p.personality === 'Model Citizen' ||
            p.personality === 'Model Professional' ||
            p.personality === 'Fairly Professional' ||
            p.personality === 'Resolute' ||
            p.personality === 'Loyal';
          showToast(isTeam ? `${p.name} respected your honesty (+8 morale)` : `${p.name} listened, but wants more minutes (+3 morale)`, isTeam ? 'emerald' : 'amber');
          return {
            ...prev,
            players: prev.players.map((x) =>
              x.id === playerId
                ? { ...x, morale: Math.min(100, x.morale + (isTeam ? 8 : 3)), playingTimeHappiness: isTeam ? 'Happy' : x.playingTimeHappiness, lastTalkWeek: absWeek }
                : x,
            ),
          };
        }
        showToast(`Reassured ${p.name} about the club's ambition (+10 morale)`, 'emerald');
        return {
          ...prev,
          players: prev.players.map((x) =>
            x.id === playerId
              ? { ...x, morale: Math.min(100, x.morale + 10), transferUnrest: undefined, playingTimeHappiness: 'Happy', lastTalkWeek: absWeek }
              : x,
          ),
        };
      });
    },
    [showToast],
  );

  const setTrainingTraitGoal = useCallback(
    (playerId: string, trait: PlayerTrait | undefined) => {
      setState((prev) => {
        const p = prev.players.find((x) => x.id === playerId);
        if (!p) return prev;
        if (trait && !isTraitAllowedForPosition(trait, p.position)) {
          showToast(`${trait} is not suited for ${p.position} position`, 'amber');
          return prev;
        }
        showToast(trait ? `${p.name} began training ${trait}` : `Cleared trait focus for ${p.name}`, 'emerald');
        return {
          ...prev,
          players: prev.players.map((x) =>
            x.id === playerId
              ? { ...x, trainingTraitGoal: trait, trainingTraitProgress: trait === x.trainingTraitGoal ? x.trainingTraitProgress ?? 0 : 0 }
              : x,
          ),
        };
      });
    },
    [showToast],
  );

  const proposeLoanOut = useCallback(
    (playerId: string, targetClubId: string, wagePct = 80, buyOption?: number) => {
      setState((prev) => {
        const p = prev.players.find((x) => x.id === playerId);
        const dest = prev.clubs.find((c) => c.id === targetClubId);
        if (!p || !dest || p.clubId !== prev.userClubId) return prev;
        if (dest.isGuestEuroClub) {
          showToast(`${dest.name} are not accepting domestic loan deals right now.`, 'amber');
          return prev;
        }
        if (!prev.transferWindowOpen) {
          showToast('Transfer window is closed — outgoing loans unavailable.', 'rose');
          return prev;
        }
        if (p.loanedToClubId || p.loanedFromClubId) {
          showToast(`${p.name} is already on a loan agreement.`, 'amber');
          return prev;
        }
        // Realism gate: prevent dumping players on much weaker/stronger clubs indiscriminately
        if (!p.transferListed && p.age >= 24 && p.overall >= dest.strength + 8) {
          showToast(`${p.name} declined a loan drop-down to ${dest.name}.`, 'amber');
          return prev;
        }
        if (dest.strength >= p.overall + 12 && p.age >= 20) {
          showToast(`${dest.name} have no space in their squad for ${p.name}.`, 'amber');
          return prev;
        }
        const availableSeniors = prev.players.filter(
          (x) => x.clubId === prev.userClubId && !x.isYouthProspect && !x.loanedToClubId && !x.injury && !(x.suspendedMatches && x.suspendedMatches > 0) && x.id !== playerId,
        );
        if (availableSeniors.length < 11) {
          showToast(`Cannot loan out ${p.name} — need at least 11 available senior players.`, 'rose');
          return prev;
        }
        const nextSlots = prev.tactics.slotPlayerIds.map((id) => {
          if (id !== playerId) return id;
          const rep = [...availableSeniors]
            .sort((a, b) => Number(b.position === p.position) - Number(a.position === p.position) || b.overall - a.overall)
            .find((x) => !prev.tactics.slotPlayerIds.includes(x.id));
          return rep?.id ?? id;
        });
        if (nextSlots.includes(playerId)) {
          showToast(`No eligible squad replacement found for ${p.name}.`, 'rose');
          return prev;
        }
        const nextBench = prev.tactics.benchPlayerIds.filter((id) => id !== playerId && !nextSlots.includes(id));
        const safeWagePct = Math.max(0, Math.min(100, Math.round(Number.isFinite(wagePct) ? wagePct : 80)));
        const safeBuyOption =
          buyOption !== undefined && Number.isFinite(buyOption) && buyOption > 0
            ? Number(buyOption.toFixed(2))
            : undefined;
        showToast(`Loaned ${p.name} to ${dest.name} (${safeWagePct}% wages paid)`, 'emerald');
        return {
          ...prev,
          tactics: { ...prev.tactics, slotPlayerIds: nextSlots, benchPlayerIds: nextBench },
          players: prev.players.map((x) =>
            x.id === playerId
              ? {
                  ...x,
                  loanedFromClubId: prev.userClubId,
                  loanedToClubId: targetClubId,
                  loanReturnSeason: prev.season + 1,
                  loanWagePct: safeWagePct,
                  loanBuyOption: safeBuyOption,
                  loanStartOvr: x.overall,
                  loanStartSeason: prev.season,
                  loanStartWeek: prev.week,
                  playingTimeHappiness: 'Happy',
                  transferUnrest: undefined,
                }
              : x,
          ),
          news: [
            {
              id: `news-loan-out-${playerId}-${Date.now()}`,
              week: prev.week,
              season: prev.season,
              category: 'Transfer' as const,
              title: `Loan Out: ${p.name} joins ${dest.name}`,
              body: `${dest.name} will cover ${safeWagePct}% of ${p.name}'s wages for the season${safeBuyOption ? ` with an optional €${safeBuyOption.toFixed(1)}M buy clause` : ''}.`,
              read: false,
              playerId,
              clubId: targetClubId,
              impact: 'Loan Out',
            },
            ...prev.news,
          ].slice(0, 60),
        };
      });
    },
    [showToast],
  );

  const evaluateLoanTerms = useCallback(
    (playerId: string, wagePct = 80, loanFee = 0, buyOption?: number) => {
      const p = state.players.find((x) => x.id === playerId);
      const userClub = state.clubs.find((c) => c.id === state.userClubId);
      const parent = p?.clubId ? state.clubs.find((c) => c.id === p.clubId) : undefined;
      if (!p || !userClub || !parent) {
        return {
          accepted: false,
          willing: false,
          reason: 'Player is not available for loan.',
          counterWagePct: wagePct,
          counterLoanFee: 0,
          minWagePct: wagePct,
          minLoanFee: 0,
        };
      }
      return evaluateLoanProposal({
        player: p,
        parentClub: parent,
        borrowerClub: userClub,
        proposedWagePct: wagePct,
        proposedLoanFee: loanFee,
        buyOption: buyOption ?? null,
      });
    },
    [state.clubs, state.players, state.userClubId],
  );

  const proposeLoanIn = useCallback(
    (playerId: string, wagePct = 80, loanFee = 0, buyOption?: number): { ok: boolean; message: string; counterWagePct?: number; counterLoanFee?: number; suggestedBuyOption?: number } => {
      const safeWagePct = Math.max(0, Math.min(100, Math.round(Number.isFinite(wagePct) ? wagePct : 80)));
      const safeLoanFee = Number.isFinite(loanFee) && loanFee >= 0 ? Number(loanFee.toFixed(2)) : -1;
      const safeBuyOption =
        buyOption !== undefined && Number.isFinite(buyOption) && buyOption > 0
          ? Number(buyOption.toFixed(2))
          : undefined;
      if (safeLoanFee < 0) {
        showToast('Invalid loan fee.', 'rose');
        return { ok: false, message: 'Invalid loan fee.' };
      }

      // Pre-evaluate for synchronous UI feedback, then re-validate atomically inside setState(prev => ...)
      const p = state.players.find((x) => x.id === playerId);
      const userClub = state.clubs.find((c) => c.id === state.userClubId);
      if (!p || !p.clubId || p.clubId === state.userClubId || !userClub) {
        return { ok: false, message: 'Invalid loan target.' };
      }
      if (!state.transferWindowOpen) {
        showToast('Transfer window is closed — loans cannot be registered now.', 'rose');
        return { ok: false, message: 'Transfer window is closed.' };
      }
      const ffp = calculateFfpStatus(state, userClub, state.players.filter((x) => x.clubId === state.userClubId && !x.isYouthProspect));
      if (ffp.embargoActive) {
        showToast('Transfer embargo active — incoming loans blocked until FFP/debt is resolved.', 'rose');
        return { ok: false, message: 'Transfer embargo active.' };
      }
      if (state.transferBudget < safeLoanFee) {
        showToast(`Insufficient budget for €${safeLoanFee.toFixed(1)}M loan fee`, 'rose');
        return { ok: false, message: `Need €${safeLoanFee.toFixed(1)}M budget for the loan fee.` };
      }
      if (safeLoanFee > 0 && state.cashBalance < safeLoanFee) {
        showToast(`Insufficient cash (€${state.cashBalance.toFixed(1)}M) for €${safeLoanFee.toFixed(1)}M loan fee`, 'rose');
        return { ok: false, message: `Need €${safeLoanFee.toFixed(1)}M cash for the loan fee.` };
      }
      const loanWageShareK = Math.round(((p.wage * safeWagePct) / 100) * 10) / 10;
      const currentWageK = getClubWeeklyWageK(state.players, state.userClubId, state.training?.coaches ?? []);
      if (loanWageShareK > 0 && currentWageK + loanWageShareK > state.wageBudget + 0.01) {
        showToast(
          `Wage cap exceeded: €${Math.round(currentWageK + loanWageShareK)}k/wk vs €${Math.round(state.wageBudget)}k/wk cap.`,
          'rose',
        );
        return { ok: false, message: 'Loan wage share would exceed your wage budget.' };
      }
      const parent = state.clubs.find((c) => c.id === p.clubId);
      if (!parent) return { ok: false, message: 'Parent club not found.' };

      const evalRes = evaluateLoanProposal({
        player: p,
        parentClub: parent,
        borrowerClub: userClub,
        proposedWagePct: safeWagePct,
        proposedLoanFee: safeLoanFee,
        buyOption: safeBuyOption ?? null,
      });

      if (!evalRes.accepted) {
        showToast(evalRes.reason, 'amber');
        return {
          ok: false,
          message: evalRes.reason,
          counterWagePct: evalRes.counterWagePct,
          counterLoanFee: evalRes.counterLoanFee,
          suggestedBuyOption: evalRes.suggestedBuyOption,
        };
      }

      setState((prev) => {
        // Atomic re-validation against latest state to eliminate stale-closure double-spends
        const lp = prev.players.find((x) => x.id === playerId);
        const lUser = prev.clubs.find((c) => c.id === prev.userClubId);
        const lParent = lp?.clubId ? prev.clubs.find((c) => c.id === lp.clubId) : undefined;
        if (!lp || !lUser || !lParent || lp.clubId === prev.userClubId) return prev;
        if (!prev.transferWindowOpen || prev.transferBudget < safeLoanFee) return prev;
        if (safeLoanFee > 0 && prev.cashBalance < safeLoanFee) return prev;
        const lFfp = calculateFfpStatus(prev, lUser, prev.players.filter((x) => x.clubId === prev.userClubId && !x.isYouthProspect));
        if (lFfp.embargoActive) return prev;
        const lWageShareK = Math.round(((lp.wage * safeWagePct) / 100) * 10) / 10;
        const lCurrentWageK = getClubWeeklyWageK(prev.players, prev.userClubId, prev.training?.coaches ?? []);
        if (lWageShareK > 0 && lCurrentWageK + lWageShareK > prev.wageBudget + 0.01) return prev;
        const lEval = evaluateLoanProposal({
          player: lp,
          parentClub: lParent,
          borrowerClub: lUser,
          proposedWagePct: safeWagePct,
          proposedLoanFee: safeLoanFee,
          buyOption: safeBuyOption ?? null,
        });
        if (!lEval.accepted) return prev;

        const nextBench = prev.tactics.benchPlayerIds.length < 9 && !prev.tactics.benchPlayerIds.includes(playerId)
          ? [...prev.tactics.benchPlayerIds, playerId]
          : prev.tactics.benchPlayerIds;
        return {
          ...prev,
          transferBudget: Number(Math.max(0, prev.transferBudget - safeLoanFee).toFixed(2)),
          cashBalance: Number((prev.cashBalance - safeLoanFee).toFixed(2)),
          seasonNetTransferSpend: Number(((prev.seasonNetTransferSpend ?? 0) + safeLoanFee).toFixed(2)),
          tactics: { ...prev.tactics, benchPlayerIds: nextBench },
          players: prev.players.map((x) =>
            x.id === playerId
              ? { ...x, clubId: prev.userClubId, loanedFromClubId: lParent.id, loanReturnSeason: prev.season + 1, loanWagePct: safeWagePct, loanBuyOption: safeBuyOption, scoutProgress: 100, isYouthProspect: false, transferListed: false }
              : x,
          ),
          clubs: prev.clubs.map((c) =>
            c.id === lParent.id ? { ...c, budget: Number((c.budget + safeLoanFee).toFixed(1)) } : c,
          ),
          news: [
            {
              id: `news-loan-in-${playerId}-${Date.now()}`,
              week: prev.week,
              season: prev.season,
              category: 'Transfer' as const,
              title: `Loan Signing: ${lp.name} arrives from ${lParent.name}`,
              body: `Agreement reached (${safeWagePct}% wage split${safeLoanFee > 0 ? `, €${safeLoanFee.toFixed(1)}M fee` : ''})${safeBuyOption ? ` with €${safeBuyOption.toFixed(1)}M option to buy.` : '.'}`,
              read: false,
              playerId,
              impact: 'Loan In',
            },
            ...prev.news,
          ].slice(0, 60),
        };
      });
      showToast(`Signed ${p.name} on loan from ${parent.name}!`, 'emerald');
      return { ok: true, message: evalRes.reason };
    },
    [showToast, state],
  );

  const exerciseLoanBuyOption = useCallback((playerId: string) => {
    setState((prev) => {
      const p = prev.players.find((x) => x.id === playerId);
      if (!p || !p.loanedFromClubId || p.clubId !== prev.userClubId || !p.loanBuyOption) return prev;
      const buyout = Number(p.loanBuyOption.toFixed(2));
      if (!Number.isFinite(buyout) || buyout <= 0) return prev;
      if (prev.transferBudget < buyout) {
        showToast(`Need €${buyout.toFixed(1)}M budget to trigger buy option for ${p.name}.`, 'rose');
        return prev;
      }
      if (prev.cashBalance < buyout) {
        showToast(`Insufficient cash (€${prev.cashBalance.toFixed(1)}M) to trigger €${buyout.toFixed(1)}M buyout.`, 'rose');
        return prev;
      }
      const coveredPct = Math.max(0, Math.min(100, p.loanWagePct ?? 70));
      const addedWageK = Math.round(((p.wage * (100 - coveredPct)) / 100) * 10) / 10;
      if (addedWageK > 0) {
        const currentWageK = getClubWeeklyWageK(prev.players, prev.userClubId, prev.training?.coaches ?? []);
        if (currentWageK + addedWageK > prev.wageBudget + 0.01) {
          showToast(
            `Wage cap exceeded: absorbing ${p.name}'s full wage pushes total to €${Math.round(currentWageK + addedWageK)}k/wk (cap €${Math.round(prev.wageBudget)}k/wk).`,
            'rose',
          );
          return prev;
        }
      }
      const parentId = p.loanedFromClubId;
      const parentName = prev.clubs.find((c) => c.id === parentId)?.name ?? 'parent club';
      showToast(`Triggered €${buyout.toFixed(1)}M option to buy ${p.name} permanently!`, 'emerald');
      return {
        ...prev,
        transferBudget: Number(Math.max(0, prev.transferBudget - buyout).toFixed(2)),
        cashBalance: Number((prev.cashBalance - buyout).toFixed(2)),
        seasonNetTransferSpend: Number(((prev.seasonNetTransferSpend ?? 0) + buyout).toFixed(2)),
        clubs: prev.clubs.map((c) =>
          c.id === parentId ? { ...c, budget: Number((c.budget + buyout).toFixed(1)) } : c,
        ),
        players: prev.players.map((x) =>
          x.id === playerId
            ? {
                ...x,
                loanedFromClubId: undefined,
                loanedToClubId: undefined,
                loanReturnSeason: undefined,
                loanWagePct: undefined,
                loanBuyOption: undefined,
                contractYears: Math.max(3, x.contractYears),
                morale: Math.min(100, x.morale + 10),
              }
            : x,
        ),
        news: [
          {
            id: `news-buyout-${playerId}-${Date.now()}`,
            week: prev.week,
            season: prev.season,
            category: 'Transfer' as const,
            title: `Option Exercised: ${p.name} signs permanently`,
            body: `The club activated the €${buyout.toFixed(1)}M buyout clause agreed with ${parentName}. ${p.name} joins on a permanent contract.`,
            read: false,
            playerId,
            impact: `€${buyout.toFixed(1)}M`,
          },
          ...prev.news,
        ].slice(0, 60),
      };
    });
  }, [showToast]);

  const terminateLoanIn = useCallback((playerId: string) => {
    setState((prev) => {
      const p = prev.players.find((x) => x.id === playerId);
      if (!p || !p.loanedFromClubId || p.clubId !== prev.userClubId) return prev;
      const parentId = p.loanedFromClubId;
      const parentName = prev.clubs.find((c) => c.id === parentId)?.name ?? 'parent club';
      const available = prev.players.filter(
        (x) => x.clubId === prev.userClubId && !x.isYouthProspect && !x.loanedToClubId && !x.injury && !(x.suspendedMatches && x.suspendedMatches > 0) && x.id !== playerId,
      );
      const nextSlots = prev.tactics.slotPlayerIds.map((id) => {
        if (id !== playerId) return id;
        const rep = [...available]
          .sort((a, b) => Number(b.position === p.position) - Number(a.position === p.position) || b.overall - a.overall)
          .find((x) => !prev.tactics.slotPlayerIds.includes(x.id));
        return rep?.id ?? '';
      });
      const nextBench = prev.tactics.benchPlayerIds.filter((id) => id !== playerId && !nextSlots.includes(id));
      showToast(`Returned ${p.name} to ${parentName}`, 'amber');
      return {
        ...prev,
        tactics: { ...prev.tactics, slotPlayerIds: nextSlots, benchPlayerIds: nextBench },
        players: prev.players.map((x) =>
          x.id === playerId
            ? { ...x, clubId: parentId, loanedFromClubId: undefined, loanedToClubId: undefined, loanReturnSeason: undefined, loanWagePct: undefined, loanBuyOption: undefined }
            : x,
        ),
      };
    });
  }, [showToast]);

  const recallLoan = useCallback((playerId: string) => {
    setState((prev) => {
      const p = prev.players.find((x) => x.id === playerId);
      if (!p || p.loanedFromClubId !== prev.userClubId || !p.loanedToClubId) return prev;
      if (!prev.transferWindowOpen) {
        showToast('Transfer window is closed — loaned players can only be recalled during a window.', 'amber');
        return prev;
      }
      showToast(`Recalled ${p.name} from loan`, 'emerald');
      return {
        ...prev,
        players: prev.players.map((x) =>
          x.id === playerId
            ? {
                ...x,
                loanedFromClubId: undefined,
                loanedToClubId: undefined,
                loanReturnSeason: undefined,
                loanWagePct: undefined,
                loanBuyOption: undefined,
                loanStartOvr: undefined,
                loanStartSeason: undefined,
                loanStartWeek: undefined,
              }
            : x,
        ),
      };
    });
  }, [showToast]);

  const renewSponsor = useCallback((slot: SponsorSlot, deal: SponsorDeal) => {
    setState((prev) => {
      const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
      if (!userClub) return prev;
      const otherActiveBrands = (prev.sponsors ?? [])
        .filter((s) => s.slot !== slot)
        .map((s) => s.brandName.toLowerCase());
      const dynamicMatch = (prev.sponsorOffers ?? []).find((o) => o.id === deal.id && o.slot === slot);
      const catalogMatch = getAvailableSponsorOffers(
        slot,
        userClub,
        prev.facilities?.commercial?.level ?? 2,
        { includeAllEligible: true },
      ).find((o) => o.id === deal.id);
      const verifiedDeal = dynamicMatch ?? catalogMatch;
      if (!verifiedDeal) {
        showToast('Sponsor offer is no longer available.', 'rose');
        return prev;
      }
      if (otherActiveBrands.includes(verifiedDeal.brandName.toLowerCase())) {
        showToast(`${verifiedDeal.brandName} is already sponsoring another club slot.`, 'amber');
        return prev;
      }
      const next = (prev.sponsors ?? []).filter((s) => s.slot !== slot);
      const nextOffers = dynamicMatch
        ? (prev.sponsorOffers ?? []).filter((o) => o.id !== dynamicMatch.id)
        : prev.sponsorOffers;
      const bonus = verifiedDeal.signingBonus ?? 0;
      const bonusLabel = bonus > 0 ? ` + €${bonus.toFixed(1)}M signing bonus` : '';
      showToast(
        `Signed ${verifiedDeal.brandName} (€${verifiedDeal.weeklyValue.toFixed(2)}M/wk${bonusLabel})`,
        'emerald',
      );
      return {
        ...prev,
        cashBalance: Number((prev.cashBalance + bonus).toFixed(2)),
        sponsors: [...next, verifiedDeal],
        sponsorOffers: nextOffers,
        news: [
          {
            id: `news-sponsor-${slot}-${Date.now()}`,
            week: prev.week,
            season: prev.season,
            category: 'Board' as const,
            title: `Commercial Deal: ${verifiedDeal.brandName} (${slot})`,
            body: `New €${verifiedDeal.annualValue.toFixed(1)}M/season sponsorship deal secured for ${verifiedDeal.yearsRemaining} years${bonusLabel}.`,
            read: false,
            impact: `+€${verifiedDeal.weeklyValue.toFixed(2)}M/wk`,
          },
          ...prev.news,
        ].slice(0, 60),
      };
    });
  }, [showToast]);

  const ensurePostMatchPressConference = useCallback((result: MatchResult) => {
    setState((prev) => {
      const id = `pc-post-${result.fixtureId}`;
      if (prev.pressConferences.some((p) => p.id === id)) return prev;
      const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
      const userHome = result.homeClubId === prev.userClubId;
      const oppClub = prev.clubs.find((c) => c.id === (userHome ? result.awayClubId : result.homeClubId));
      if (!userClub || !oppClub) return prev;
      const userGoals = userHome ? result.homeGoals : result.awayGoals;
      const oppGoals = userHome ? result.awayGoals : result.homeGoals;
      const pc = buildPostMatchPressConference({
        fixtureId: result.fixtureId,
        week: result.week,
        season: prev.season,
        userClub,
        oppClub,
        userGoals,
        oppGoals,
        motmName: result.motmName,
      });

      if (prev.delegation?.assistantHandlesPress && pc.options.length > 0) {
        const balancedOpt = pc.options.find((o) => o.tone === 'Measured' || o.tone === 'Protective' || o.tone === 'Diplomatic') ?? pc.options[0];
        const pressEff = computeClubStaffEffects(prev.training?.coaches ?? []).pressEffectiveness;
        pc.answered = true;
        pc.chosenOptionId = balancedOpt.id;
        return {
          ...prev,
          squadMorale: Math.max(25, Math.min(100, prev.squadMorale + Math.round(balancedOpt.moraleDelta * pressEff))),
          boardConfidence: Math.max(5, Math.min(100, prev.boardConfidence + Math.round(balancedOpt.boardDelta * pressEff))),
          fanSupport: Math.max(20, Math.min(100, prev.fanSupport + Math.round(balancedOpt.fanDelta * pressEff))),
          pressConferences: [pc, ...prev.pressConferences].slice(0, 22),
          news: [
            {
              id: `news-asst-postpc-${result.fixtureId}`,
              week: result.week,
              season: prev.season,
              category: 'Media' as const,
              title: `Assistant handled post-match press (${oppClub.shortName})`,
              body: `Your Assistant Manager faced ${pc.journalist} (${pc.outlet}): "${balancedOpt.label}" ${balancedOpt.mediaReaction}`,
              read: false,
              impact: 'Delegated',
            },
            ...prev.news,
          ].slice(0, 60),
        };
      }

      return {
        ...prev,
        pressConferences: [pc, ...prev.pressConferences].slice(0, 22),
      };
    });
  }, []);

  const dismissYouthIntakeNotice = useCallback(() => {
    setState((prev) => ({ ...prev, youthIntakePendingNotice: false }));
  }, []);

  const dismissSeasonFinale = useCallback(() => {
    setState((prev) => ({ ...prev, seasonFinaleEvent: null }));
  }, []);

  // ---- v6 FEATURE ACTIONS ----

  const setAssistantHandlesPress = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      delegation: {
        trainingMode: prev.delegation?.trainingMode ?? 'assisted',
        trainingPreset: prev.delegation?.trainingPreset ?? 'balanced-fitness',
        scoutingMode: prev.delegation?.scoutingMode ?? 'assisted',
        scoutingFocus: prev.delegation?.scoutingFocus ?? 'balanced',
        academyMode: prev.delegation?.academyMode ?? 'assisted',
        academyPolicy: prev.delegation?.academyPolicy ?? 'balanced',
        ...prev.delegation,
        assistantHandlesPress: enabled,
      },
    }));
    showToast(enabled ? 'Assistant Manager will now handle press conferences' : 'You are back handling press conferences', 'emerald');
  }, [showToast]);

  const setAssistantHandlesPepTalks = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      delegation: {
        trainingMode: prev.delegation?.trainingMode ?? 'assisted',
        trainingPreset: prev.delegation?.trainingPreset ?? 'balanced-fitness',
        scoutingMode: prev.delegation?.scoutingMode ?? 'assisted',
        scoutingFocus: prev.delegation?.scoutingFocus ?? 'balanced',
        academyMode: prev.delegation?.academyMode ?? 'assisted',
        academyPolicy: prev.delegation?.academyPolicy ?? 'balanced',
        ...prev.delegation,
        assistantHandlesPepTalks: enabled,
      },
    }));
    showToast(
      enabled
        ? 'Assistant Manager will deliver pre-match & halftime pep talks'
        : 'You are back delivering dressing-room pep talks',
      'emerald',
    );
  }, [showToast]);

  const movePlayerToBench = useCallback((playerId: string) => {
    setState((prev) => {
      const p = prev.players.find((x) => x.id === playerId && x.clubId === prev.userClubId && !x.isYouthProspect);
      if (!p) return prev;
      const cleanBench = prev.tactics.benchPlayerIds.filter((id) => Boolean(id) && id !== playerId);
      const nextSlots = prev.tactics.slotPlayerIds.map((id) => (id === playerId ? '' : id));
      const trimmedBench = cleanBench.slice(0, 8);
      showToast(
        prev.delegation?.autoSquadSelection
          ? `Moved ${p.name} to bench — Auto Squad switched OFF`
          : `Moved ${p.name} to the substitutes bench`,
        prev.delegation?.autoSquadSelection ? 'amber' : 'emerald',
      );
      return {
        ...prev,
        tactics: {
          ...prev.tactics,
          slotPlayerIds: nextSlots,
          benchPlayerIds: [...trimmedBench, playerId],
        },
        delegation: prev.delegation?.autoSquadSelection
          ? { ...prev.delegation, autoSquadSelection: false }
          : prev.delegation,
      };
    });
  }, [showToast]);

  const movePlayerToReserves = useCallback((playerId: string) => {
    setState((prev) => {
      const p = prev.players.find((x) => x.id === playerId && x.clubId === prev.userClubId);
      if (!p) return prev;
      const nextSlots = prev.tactics.slotPlayerIds.map((id) => (id === playerId ? '' : id));
      const nextBench = prev.tactics.benchPlayerIds.filter((id) => id !== playerId);
      showToast(
        prev.delegation?.autoSquadSelection
          ? `Moved ${p.name} to Reserves — Auto Squad switched OFF`
          : `Moved ${p.name} to Reserves`,
        'amber',
      );
      return {
        ...prev,
        tactics: { ...prev.tactics, slotPlayerIds: nextSlots, benchPlayerIds: nextBench },
        delegation: prev.delegation?.autoSquadSelection
          ? { ...prev.delegation, autoSquadSelection: false }
          : prev.delegation,
      };
    });
  }, [showToast]);

  const hireCoach = useCallback((coachId: string) => {
    setState((prev) => {
      const target = (prev.staffMarket ?? []).find((c) => c.id === coachId);
      if (!target) return prev;
      const fee = target.signingFee ?? 0.3;
      if (prev.cashBalance < fee) {
        showToast(`Need €${fee.toFixed(2)}M cash to sign ${target.name}`, 'rose');
        return prev;
      }
      const training = prev.training ?? buildDefaultTrainingState(prev.clubs.find((c) => c.id === prev.userClubId)?.reputation ?? 70);
      const replaced = training.coaches.find((c) => c.role === target.role);
      const wageDelta = (target.wage ?? 12) - (replaced?.wage ?? 0);
      if (wageDelta > 0) {
        const currentWageK = getClubWeeklyWageK(prev.players, prev.userClubId, training.coaches);
        if (currentWageK + wageDelta > prev.wageBudget + 0.01) {
          showToast(
            `Wage cap exceeded: hiring ${target.name} pushes total to €${Math.round(currentWageK + wageDelta)}k/wk (cap €${Math.round(prev.wageBudget)}k/wk).`,
            'rose',
          );
          return prev;
        }
      }
      // Replace existing coach with the same role
      const filtered = training.coaches.filter((c) => c.role !== target.role);
      const nextCoaches = [...filtered, { ...target, id: `coach-${target.role.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}` }];
      showToast(`Hired ${target.name} (${target.rating} RTG) as ${target.role}!`, 'emerald');
      return {
        ...prev,
        cashBalance: Number((prev.cashBalance - fee).toFixed(2)),
        training: { ...training, coaches: nextCoaches },
        staffMarket: (prev.staffMarket ?? []).filter((c) => c.id !== coachId),
        news: [
          {
            id: `news-staff-${coachId}`,
            week: prev.week,
            season: prev.season,
            category: 'Board' as const,
            title: `Staff Appointment: ${target.name} joins as ${target.role}`,
            body: `Signed on €${target.wage ?? 12}k/wk (€${fee.toFixed(2)}M compensation). Specialty: ${target.specialty}.`,
            read: false,
            impact: `${target.rating} RTG`,
          },
          ...prev.news,
        ].slice(0, 60),
      };
    });
  }, [showToast]);

  const fireCoach = useCallback((coachId: string) => {
    setState((prev) => {
      const training = prev.training ?? buildDefaultTrainingState(70);
      const target = training.coaches.find((c) => c.id === coachId);
      if (!target) return prev;
      const severance = Number(Math.max(0.05, ((target.wage ?? 10) * 10) / 1000).toFixed(2));
      const fallbackCoach = {
        id: `coach-temp-${Date.now()}`,
        name: 'Interim Club Staff',
        role: target.role,
        department: target.department,
        rating: 56,
        specialty: 'Interim Session Supervision',
        nationality: 'England',
        age: 42,
        wage: computeStaffWeeklyWage(target.role, 56),
        youthBoost: target.role === 'Head of Youth Dev' ? 3 : target.role === 'U21 Coach' ? 2 : 0,
      };
      showToast(`Dismissed ${target.name} (€${severance.toFixed(2)}M severance)`, 'amber');
      return {
        ...prev,
        cashBalance: Number((prev.cashBalance - severance).toFixed(2)),
        training: { ...training, coaches: training.coaches.map((c) => (c.id === coachId ? fallbackCoach : c)) },
      };
    });
  }, [showToast]);

  const refreshStaffMarket = useCallback(() => {
    setState((prev) => {
      const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
      const rep = userClub?.reputation ?? 70;
      return {
        ...prev,
        staffMarket: generateStaffMarket(rep, prev.season),
        scoutMarket: generateScoutMarket(rep, prev.season),
      };
    });
    showToast('Staff & scout markets refreshed with new candidates', 'emerald');
  }, [showToast]);

  const hireScout = useCallback((scoutId: string) => {
    setState((prev) => {
      const target = (prev.scoutMarket ?? []).find((s) => s.id === scoutId);
      if (!target) return prev;
      if (prev.scouts.length >= 10) {
        showToast('Maximum scouting department size (10 scouts) reached — dismiss a scout first.', 'amber');
        return prev;
      }
      const fee = target.signingFee ?? 0.25;
      if (prev.cashBalance < fee) {
        showToast(`Need €${fee.toFixed(2)}M cash to sign ${target.name}`, 'rose');
        return prev;
      }
      showToast(`Hired scout ${target.name} (${target.region})!`, 'emerald');
      return {
        ...prev,
        cashBalance: Number((prev.cashBalance - fee).toFixed(2)),
        scouts: [...prev.scouts, { ...target, id: `scout-${Date.now()}`, assignedPlayerIds: [], completedReports: 0 }],
        scoutMarket: (prev.scoutMarket ?? []).filter((s) => s.id !== scoutId),
        news: [
          {
            id: `news-scout-${scoutId}`,
            week: prev.week,
            season: prev.season,
            category: 'Board' as const,
            title: `Scout Hired: ${target.name} (${target.region})`,
            body: `Joined scouting network on €${target.wage ?? 6}k/wk. Ability ${target.judgingAbility} · Potential ${target.judgingPotential}.`,
            read: false,
            impact: `PA ${target.judgingPotential}`,
          },
          ...prev.news,
        ].slice(0, 60),
      };
    });
  }, [showToast]);

  const fireScout = useCallback((scoutId: string) => {
    setState((prev) => {
      if (prev.scouts.length <= 1) {
        showToast('You must retain at least 1 scout in the department.', 'rose');
        return prev;
      }
      const target = prev.scouts.find((s) => s.id === scoutId);
      if (!target) return prev;
      const severance = Number(Math.max(0.03, ((target.wage ?? 6) * 8) / 1000).toFixed(2));
      showToast(`Released scout ${target.name} (€${severance.toFixed(2)}M severance)`, 'amber');
      return {
        ...prev,
        cashBalance: Number((prev.cashBalance - severance).toFixed(2)),
        scouts: prev.scouts.filter((s) => s.id !== scoutId),
      };
    });
  }, [showToast]);

  const updateScoutRegion = useCallback((scoutId: string, region: ScoutRegion) => {
    setState((prev) => {
      const nextScouts = prev.scouts.map((s) =>
        s.id === scoutId ? { ...s, region, assignedPlayerIds: [...s.assignedPlayerIds] } : { ...s, assignedPlayerIds: [...s.assignedPlayerIds] },
      );
      if ((prev.delegation?.scoutingMode ?? 'assisted') === 'assisted') {
        const clubMap = buildClubMap(prev.clubs);
        const tracked = new Set(nextScouts.flatMap((s) => s.assignedPlayerIds));
        const target = nextScouts.find((s) => s.id === scoutId);
        if (target) {
          fillScoutAutoAssignments(
            target,
            prev.players,
            prev.userClubId,
            clubMap,
            prev.delegation?.scoutingFocus ?? 'balanced',
            tracked,
          );
        }
      }
      return { ...prev, scouts: nextScouts };
    });
    showToast(`Scout reassigned to ${region}`, 'emerald');
  }, [showToast]);

  const clearScoutAssignments = useCallback((scoutId: string) => {
    setState((prev) => ({
      ...prev,
      scouts: prev.scouts.map((s) => (s.id === scoutId ? { ...s, assignedPlayerIds: [] } : s)),
    }));
    showToast('Cleared active scout assignments', 'amber');
  }, [showToast]);

  const releasePlayerContract = useCallback((playerId: string) => {
    setState((prev) => {
      const p = prev.players.find((x) => x.id === playerId && x.clubId === prev.userClubId);
      if (!p) return prev;
      if (p.loanedFromClubId && p.clubId === prev.userClubId) {
        showToast(`${p.name} is on loan — terminate loan instead of releasing.`, 'rose');
        return prev;
      }
      const clubPlayers = prev.players.filter((x) => x.clubId === prev.userClubId && x.id !== playerId);
      if (clubPlayers.length < 11) {
        showToast('Cannot release player: squad would drop below 11 players.', 'rose');
        return prev;
      }
      const severance = Number(Math.max(0.1, (p.wage * 18 * Math.max(1, p.contractYears)) / 1000).toFixed(2));
      if (prev.cashBalance < severance) {
        showToast(`Insufficient cash (€${prev.cashBalance.toFixed(2)}M) to pay €${severance.toFixed(2)}M severance.`, 'rose');
        return prev;
      }
      const nextBench = prev.tactics.benchPlayerIds.filter((id) => id !== playerId);
      const nextSlots = [...prev.tactics.slotPlayerIds];
      const releasedSlotIdx = nextSlots.indexOf(playerId);
      if (releasedSlotIdx !== -1) {
        const usedIds = new Set(nextSlots.filter((id) => id && id !== playerId));
        const pool = clubPlayers
          .filter((x) => !usedIds.has(x.id))
          .sort((a, b) => {
            const aAvail = !a.injury && (a.suspendedMatches ?? 0) === 0 ? 1 : 0;
            const bAvail = !b.injury && (b.suspendedMatches ?? 0) === 0 ? 1 : 0;
            if (aAvail !== bAvail) return bAvail - aAvail;
            const aBench = nextBench.includes(a.id) ? 1 : 0;
            const bBench = nextBench.includes(b.id) ? 1 : 0;
            if (aBench !== bBench) return bBench - aBench;
            return b.overall - a.overall;
          });
        const replacement = pool[0];
        nextSlots[releasedSlotIdx] = replacement ? replacement.id : '';
        if (replacement) {
          const idx = nextBench.indexOf(replacement.id);
          if (idx !== -1) nextBench.splice(idx, 1);
        }
      }
      showToast(`Released ${p.name} (€${severance.toFixed(2)}M severance paid)`, 'amber');
      return {
        ...prev,
        cashBalance: Number((prev.cashBalance - severance).toFixed(2)),
        tactics: { ...prev.tactics, slotPlayerIds: nextSlots, benchPlayerIds: nextBench },
        players: prev.players.map((x) =>
          x.id === playerId
            ? { ...x, clubId: null, contractYears: 0, transferListed: false, wage: Math.max(5, Math.round(x.wage * 0.8)) }
            : x,
        ),
        news: [
          {
            id: `news-release-${playerId}-${Date.now()}`,
            week: prev.week,
            season: prev.season,
            category: 'Transfer' as const,
            title: `Contract Terminated: ${p.name} departs as free agent`,
            body: `The club mutually terminated ${p.name}'s contract with a €${severance.toFixed(2)}M severance payout.`,
            read: false,
            impact: 'Released',
          },
          ...prev.news,
        ].slice(0, 60),
      };
    });
  }, [showToast]);

  const setPlayerRetrainingPosition = useCallback((playerId: string, position: Position | null) => {
    setState((prev) => {
      const p = prev.players.find((x) => x.id === playerId);
      if (!p) return prev;
      if (position) {
        const allowed = getRetrainablePositions(p.position, p.secondaryPositions);
        if (!allowed.includes(position)) {
          showToast(`${p.name} cannot realistically retrain from ${p.position} to ${position}`, 'rose');
          return prev;
        }
        showToast(`${p.name} started retraining as ${position}`, 'emerald');
      } else {
        showToast(`Cleared position retraining for ${p.name}`, 'amber');
      }
      return {
        ...prev,
        players: prev.players.map((x) =>
          x.id === playerId
            ? { ...x, retrainingPosition: position ?? undefined, retrainingProgress: position && position === x.retrainingPosition ? (x.retrainingProgress ?? 0) : 0 }
            : x,
        ),
      };
    });
  }, [showToast]);

  const schedulePreSeasonFriendly = useCallback((opponentClubId: string, venue: 'Home' | 'Away' | 'Neutral' = 'Home') => {
    setState((prev) => {
      const opp = prev.clubs.find((c) => c.id === opponentClubId);
      const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
      if (!opp || !userClub || opp.id === userClub.id) return prev;
      const pre = prev.preSeason ?? { active: true, season: prev.season, friendlies: [], tour: null, completed: false };
      if (pre.friendlies.length >= 4) {
        showToast('Maximum 4 pre-season friendlies allowed', 'amber');
        return prev;
      }
      const gate = Number(Math.max(0.25, ((userClub.reputation + opp.reputation) / 140) * 1.4).toFixed(2));
      const newFriendly = {
        id: `fr-s${prev.season}-${opp.id}-${Date.now()}`,
        opponentClubId: opp.id,
        opponentName: opp.name,
        venue,
        played: false,
        fitnessBoost: 8,
        revenueM: gate,
      };
      showToast(`Scheduled friendly vs ${opp.name} (${venue})`, 'emerald');
      return {
        ...prev,
        preSeason: { ...pre, friendlies: [...pre.friendlies, newFriendly] },
      };
    });
  }, [showToast]);

  const startForeignTour = useCallback((tourId: string) => {
    setState((prev) => {
      const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
      const tour = PRE_SEASON_TOURS.find((t) => t.id === tourId);
      if (!userClub || !tour) return prev;
      if (userClub.reputation < tour.minReputation) {
        showToast(`Requires ${tour.minReputation}+ club reputation for ${tour.region} tour`, 'rose');
        return prev;
      }
      const pre = prev.preSeason ?? { active: true, season: prev.season, friendlies: [], tour: null, completed: false };
      if (pre.tour) {
        showToast('Pre-season tour already completed this summer.', 'amber');
        return prev;
      }
      showToast(`${tour.region} tour complete! +€${tour.revenueM.toFixed(1)}M & squad sharpness boosted`, 'emerald');
      return {
        ...prev,
        cashBalance: Number((prev.cashBalance + tour.revenueM).toFixed(2)),
        transferBudget: Number((prev.transferBudget + tour.revenueM * 0.5).toFixed(2)),
        clubs: prev.clubs.map((c) =>
          c.id === userClub.id ? { ...c, reputation: Math.min(99, c.reputation + 1) } : c,
        ),
        players: prev.players.map((p) =>
          p.clubId === userClub.id && !p.isYouthProspect
            ? { ...p, fitness: Math.min(100, p.fitness + tour.fitnessGain), sharpness: Math.min(100, p.sharpness + 12) }
            : p,
        ),
        preSeason: { ...pre, tour },
        news: [
          {
            id: `news-tour-${tour.id}-s${prev.season}`,
            week: 1,
            season: prev.season,
            category: 'Board' as const,
            title: `Foreign Tour Success: ${tour.region} (${tour.city})`,
            body: `Commercial tour boosted global marketability (+${tour.marketabilityBoost}), generated €${tour.revenueM.toFixed(1)}M, and lifted match fitness across the squad.`,
            read: false,
            impact: `+€${tour.revenueM.toFixed(1)}M`,
          },
          ...prev.news,
        ].slice(0, 60),
      };
    });
  }, [showToast]);

  const playPreSeasonFriendly = useCallback((friendlyId: string) => {
    setState((prev) => {
      const pre = prev.preSeason;
      if (!pre) return prev;
      const fr = pre.friendlies.find((f) => f.id === friendlyId);
      if (!fr || fr.played) return prev;
      const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
      const opp = prev.clubs.find((c) => c.id === fr.opponentClubId);
      if (!userClub || !opp) return prev;
      const hg = Math.max(0, Math.round(1.4 + (userClub.strength - opp.strength) * 0.05 + (Math.random() * 2.4 - 1.1)));
      const ag = Math.max(0, Math.round(1.1 + (opp.strength - userClub.strength) * 0.05 + (Math.random() * 2.2 - 1.0)));
      const score = `${hg}–${ag}`;
      showToast(`Friendly result: ${userClub.name} ${score} ${opp.name} (+€${fr.revenueM.toFixed(2)}M)`, 'emerald');
      return {
        ...prev,
        cashBalance: Number((prev.cashBalance + fr.revenueM).toFixed(2)),
        players: prev.players.map((p) =>
          p.clubId === userClub.id && !p.isYouthProspect
            ? { ...p, fitness: Math.min(100, p.fitness + fr.fitnessBoost), sharpness: Math.min(100, p.sharpness + 10) }
            : p,
        ),
        preSeason: {
          ...pre,
          friendlies: pre.friendlies.map((f) => (f.id === friendlyId ? { ...f, played: true, score } : f)),
        },
      };
    });
  }, [showToast]);

  const finishPreSeason = useCallback(() => {
    setState((prev) => ({
      ...prev,
      preSeason: {
        active: false,
        season: prev.season,
        friendlies: prev.preSeason?.friendlies ?? [],
        tour: prev.preSeason?.tour ?? null,
        completed: true,
      },
    }));
    showToast('Pre-season completed! Competitive season begins now.', 'emerald');
  }, [showToast]);

  const runCompetitionDraw = useCallback((cupId: string) => {
    setState((prev) => {
      const target = (prev.cups ?? []).find((c) => c.id === cupId);
      if (!target) return prev;
      const redrawn = performCompetitionDraw(target);
      showToast(`${target.name} ${redrawn.drawLabel ?? 'Draw Completed'}!`, 'emerald');
      return {
        ...prev,
        cups: (prev.cups ?? []).map((c) => (c.id === cupId ? redrawn : c)),
        news: [
          {
            id: `news-draw-${cupId}-${Date.now()}`,
            week: prev.week,
            season: prev.season,
            category: 'Match' as const,
            title: `${target.name} Draw Completed`,
            body: `The pairings for ${redrawn.roundNames[redrawn.currentRoundIndex] ?? 'the next round'} have been officially drawn! Check the Cups tab for fixtures.`,
            read: false,
            impact: 'Draw Done',
          },
          ...prev.news,
        ].slice(0, 60),
      };
    });
  }, [showToast]);

  const editorUpdateCheats = useCallback((patch: Partial<LiveEditorCheats>) => {
    setState((prev) => {
      const next: LiveEditorCheats = {
        permanentFitness: prev.liveEditorCheats?.permanentFitness ?? false,
        injuryImmunity: prev.liveEditorCheats?.injuryImmunity ?? false,
        freezeAttributes: prev.liveEditorCheats?.freezeAttributes ?? false,
        ...patch,
      };
      const players = prev.players.map((p) => {
        if (p.clubId !== prev.userClubId) return p;
        return {
          ...p,
          fitness: next.permanentFitness ? 100 : p.fitness,
          sharpness: next.permanentFitness ? 100 : p.sharpness,
          injury: next.injuryImmunity ? null : p.injury,
        };
      });
      showToast('Live Editor cheat toggles updated', 'emerald');
      return { ...prev, liveEditorCheats: next, players };
    });
  }, [showToast]);

  const editorUpdateFfp = useCallback((patch: FfpManualOverride | undefined) => {
    setState((prev) => {
      const next = patch === undefined ? undefined : { ...(prev.ffpManualOverride ?? {}), ...patch };
      showToast(patch === undefined ? 'FFP overrides cleared' : 'FFP rules updated in Live Editor', 'emerald');
      return { ...prev, ffpManualOverride: next };
    });
  }, [showToast]);

  const editorTogglePlayerFreeze = useCallback((playerId: string) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === playerId ? { ...p, freezeAttributes: !p.freezeAttributes } : p,
      ),
    }));
    showToast('Toggled attribute freeze for player', 'emerald');
  }, [showToast]);

  return {
    state,
    toast,
    showToast,
    lastSavedAt,
    saveSlots,
    refreshSaveSlots,
    saveGameNow,
    saveToSlot,
    loadFromSlot,
    deleteSlot,
    exportActiveCareer,
    exportSlot,
    importSaveToSlot,
    importSaveAndLoad,
    saveActiveMatch,
    startNewCareer,
    acceptJobOffer,
    setFormation,
    applyTacticalPreset,
    setTacticalSlider,
    setSlotInstruction,
    resetSlotInstructions,
    updateTacticField,
    setSlotRole,
    swapPlayersInLineup,
    swapTwoSlots,
    autoFitCurrentXI,
    autoPickBestXI,
    setSlotPosition,
    moveSlotCoords,
    resetFormationShape,
    saveCustomTactic,
    loadCustomTactic,
    deleteCustomTactic,
    applyTrainingTemplate,
    setTrainingIntensity,
    setTrainingDaySession,
    setPlayerTrainingFocus,
    setDelegationMode,
    setAutoTrainingPreset,
    setAutoScoutingFocus,
    setAutoAcademyPolicy,
    autoFillTrainingFocusesNow,
    setAutoSubsEnabled,
    setAutoSquadSelection,
    setAssistantHandlesPress,
    setAssistantHandlesPepTalks,
    applyPepTalkMorale,
    movePlayerToBench,
    movePlayerToReserves,
    talkToPlayer,
    setTrainingTraitGoal,
    setPlayerRetrainingPosition,
    hireCoach,
    fireCoach,
    refreshStaffMarket,
    hireScout,
    fireScout,
    updateScoutRegion,
    clearScoutAssignments,
    releasePlayerContract,
    proposeLoanOut,
    evaluateLoanTerms,
    proposeLoanIn,
    exerciseLoanBuyOption,
    terminateLoanIn,
    recallLoan,
    schedulePreSeasonFriendly,
    startForeignTour,
    playPreSeasonFriendly,
    finishPreSeason,
    runCompetitionDraw,
    renewSponsor,
    ensurePostMatchPressConference,
    dismissYouthIntakeNotice,
    signYouthIntakeProspect,
    releaseYouthIntakeProspect,
    signAllYouthIntake,
    dismissSeasonFinale,
    generateNextUserMatch,
    generateUserCupMatch,
    commitMatchAndAdvance,
    commitCupMatch,
    advanceNextSeason,
    toggleShortlist,
    assignScout,
    unassignScout,
    toggleTransferList,
    setPlayerAskingPrice,
    offerToClubs,
    renewContract,
    rotateSquadXI,
    autoFixLineup,
    clearUnavailableBench,
    signBosmanPreContract: (playerId: string, wage: number, years: number, signingBonus: number) => {
      setState((prev) => {
        const p = prev.players.find((x) => x.id === playerId);
        if (!p || !isPlayerBosmanEligible(p, prev)) {
          showToast('This player is not eligible for a Bosman pre-contract right now.', 'rose');
          return prev;
        }
        const userClub = prev.clubs.find((c) => c.id === prev.userClubId);
        if (!userClub) return prev;
        const ffp = calculateFfpStatus(
          prev,
          userClub,
          prev.players.filter((x) => x.clubId === prev.userClubId && !x.isYouthProspect),
        );
        if (ffp.embargoActive) {
          showToast('Transfer embargo active — Bosman pre-contracts blocked until FFP/debt is resolved.', 'rose');
          return prev;
        }
        const safeWage = Math.max(4, Math.round(Number.isFinite(wage) ? wage : estimateWage(p.overall, p.age)));
        const safeYears = Math.max(2, Math.min(5, Math.round(Number.isFinite(years) ? years : 3)));
        const safeBonus = Number(Math.max(0.2, Number.isFinite(signingBonus) ? signingBonus : 0.5).toFixed(2));
        if (prev.transferBudget + 0.01 < safeBonus) {
          showToast(`Insufficient transfer budget for €${safeBonus.toFixed(1)}M signing bonus.`, 'rose');
          return prev;
        }
        if (prev.cashBalance + 0.01 < safeBonus) {
          showToast(`Insufficient cash balance (€${prev.cashBalance.toFixed(1)}M) for €${safeBonus.toFixed(1)}M signing bonus.`, 'rose');
          return prev;
        }
        const expectedWage = getExpectedWageForPersonality(estimateWage(p.overall, p.age), p.personality);
        if (safeWage < expectedWage * 0.85) {
          showToast(`${p.name} declined — expects at least ~€${Math.ceil(expectedWage * 0.85)}k/wk plus bonus.`, 'rose');
          return prev;
        }
        const currentWageK = getClubWeeklyWageK(prev.players, prev.userClubId, prev.training?.coaches ?? []);
        if (currentWageK + safeWage > prev.wageBudget + 0.01) {
          showToast(`Wage budget cap exceeded (€${Math.round(currentWageK + safeWage)}k/wk vs €${Math.round(prev.wageBudget)}k/wk).`, 'rose');
          return prev;
        }
        const oldClub = p.clubId ? prev.clubs.find((c) => c.id === p.clubId) : undefined;
        showToast(
          `Bosman agreed! ${p.name} will join ${userClub.name} free on July 1 (€${safeBonus.toFixed(1)}M bonus).`,
          'emerald',
        );
        return {
          ...prev,
          transferBudget: Number(Math.max(0, prev.transferBudget - safeBonus).toFixed(2)),
          cashBalance: Number((prev.cashBalance - safeBonus).toFixed(2)),
          seasonNetTransferSpend: Number(((prev.seasonNetTransferSpend ?? 0) + safeBonus).toFixed(2)),
          players: prev.players.map((x) =>
            x.id === playerId
              ? {
                  ...x,
                  preContractAgreement: {
                    toClubId: userClub.id,
                    toClubName: userClub.name,
                    wage: safeWage,
                    years: safeYears,
                    signingBonus: safeBonus,
                    effectiveSeason: prev.season + 1,
                  },
                }
              : x,
          ),
          news: [
            {
              id: `news-bosman-in-${playerId}-s${prev.season}-w${prev.week}`,
              week: prev.week,
              season: prev.season,
              category: 'Transfer' as const,
              title: `Bosman Signing: ${p.name} agrees July 1 move to ${userClub.name}`,
              body: `${userClub.name} agreed a free summer pre-contract with ${p.name} (${p.overall} OVR)${oldClub ? ` of ${oldClub.name}` : ''} on a ${safeYears}-year deal (€${safeWage}k/wk, €${safeBonus.toFixed(1)}M signing bonus).`,
              read: false,
              playerId,
              clubId: userClub.id,
              impact: 'Joins Jul 1',
              stats: [
                { label: 'Transfer Fee', value: 'Free (Bosman)', tone: 'emerald' as const },
                { label: 'Signing Bonus', value: safeBonus > 0 ? `-€${safeBonus.toFixed(1)}M` : '€0.0M', tone: (safeBonus > 0 ? 'amber' : 'emerald') as 'amber' | 'emerald' },
                { label: 'Wage Committed', value: `+€${safeWage}k/wk`, tone: 'amber' as const },
                { label: 'Route', value: `${oldClub ? oldClub.shortName : 'Free'} → ${userClub.shortName}`, tone: 'sky' as const },
              ],
              details: [
                `Pre-Contract Terms: ${safeYears}-year agreement taking effect on July 1 (Season ${prev.season + 1}) with a €${safeBonus.toFixed(1)}M signing bonus.`,
                `Wage Impact: €${safeWage}k/wk will be added to the club payroll when ${p.name} officially arrives.`,
                `Buyer & Seller: ${oldClub?.name ?? 'Free Agency'} → ${userClub.name} (Bosman free transfer).`,
              ],
            },
            ...prev.news,
          ].slice(0, 60),
        };
      });
    },
    openNegotiation,
    submitClubOffer,
    acceptClubCounter,
    submitPersonalTerms,
    acceptAgentDemand,
    withdrawNegotiation,
    respondIncomingBid,
    counterIncomingBid,
    setYouthFocus,
    setYouthMentor,
    promoteYouthPlayer,
    releaseYouthPlayer,
    answerPressConference,
    fireMindGame,
    startFacilityUpgrade,
    markNewsRead,
    markAllNewsRead,
    dismissWindowAlert,
    updateDashboardWidgets,
    toggleWidgetVisibility,
    toggleWidgetSpan,
    moveWidget,
    editorUpdatePlayer,
    editorUpdatePlayerAttributes,
    editorUpdatePlayerDetailedAttributes,
    editorMovePlayerToClub,
    editorUpdateClub,
    editorUpdateCoach,
    editorMaxAllStaff,
    editorUpdateScout,
    editorMaxAllScouts,
    editorUpdateManagerProfile,
    editorUpdateUserFinances,
    editorSetFacilityLevel,
    editorCompleteConstruction,
    editorBulkAction,
    editorCreateWonderkid,
    editorReplaceState,
    editorUpdateCheats,
    editorUpdateFfp,
    editorTogglePlayerFreeze,
  };
}
