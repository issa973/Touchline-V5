import { useEffect, useState } from 'react';
import { HardDrive, Lock, Palette, X } from 'lucide-react';
import { AcademyView } from './components/AcademyView';
import { AnalysisView } from './components/AnalysisView';
import { DashboardView } from './components/DashboardView';
import { JobsView } from './components/JobsView';
import { LandscapeLockOverlay } from './components/LandscapeLockOverlay';
import { LeagueView } from './components/LeagueView';
import { LiveEditorModal, type LiveEditorTab } from './components/LiveEditorModal';
import { MatchdayView } from './components/MatchdayView';
import { NewCareerModal } from './components/NewCareerModal';
import { NewsView } from './components/NewsView';
import { PressView } from './components/PressView';
import { ScoutingView } from './components/ScoutingView';
import { ClubLineupModal } from './components/shared/ClubLineupModal';
import { LineupEligibilityModal } from './components/shared/LineupEligibilityModal';
import { OfflineIndicator } from './components/shared/OfflineIndicator';
import { PlayerDrawer } from './components/shared/PlayerDrawer';
import { PWAInstallButton } from './components/shared/PWAInstallButton';
import { SeasonFinaleModal } from './components/shared/SeasonFinaleModal';
import { YouthIntakeModal } from './components/shared/YouthIntakeModal';
import { SaveSlotsModal } from './components/SaveSlotsModal';
import { Sidebar } from './components/Sidebar';
import { StadiumView } from './components/StadiumView';
import { StaffView } from './components/StaffView';
import { TacticsView } from './components/TacticsView';
import { ThemeStudioModal } from './components/ThemeStudioModal';
import { TrainingView } from './components/TrainingView';
import { TransferNegotiationModal } from './components/TransferNegotiationModal';
import { TransfersView } from './components/TransfersView';
import { LEAGUES } from './data/leagues';
import { validateMatchdayLineup, type LineupEligibilityReport } from './engine/simulation';
import { useGameState } from './hooks/useGameState';
import {
  applyAppearancePrefs,
  loadAppearancePrefs,
  saveAppearancePrefs,
  type AppearancePrefs,
} from './utils/theme';
import type { ActiveTab } from './types/game';

export default function App() {
  const gm = useGameState();
  const { state } = gm;

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [drawerPlayerId, setDrawerPlayerId] = useState<string | null>(null);
  const [negotiationPlayerId, setNegotiationPlayerId] = useState<string | null>(null);
  const [browseClubId, setBrowseClubId] = useState<string | null>(null);
  const [initialTransfersTab, setInitialTransfersTab] = useState<'market' | 'bosman' | null>(null);
  const [inspectClubId, setInspectClubId] = useState<string | null>(null);
  const [newCareerOpen, setNewCareerOpen] = useState<boolean>(false);
  const [liveEditorOpen, setLiveEditorOpen] = useState<boolean>(false);
  const [liveEditorTab, setLiveEditorTab] = useState<LiveEditorTab>('players');
  const [liveEditorPlayerId, setLiveEditorPlayerId] = useState<string | null>(null);
  const [editorUnlocked, setEditorUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('touchline_editor_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [passcodeOpen, setPasscodeOpen] = useState<boolean>(false);
  const [passcodeInput, setPasscodeInput] = useState<string>('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [pendingEditorTarget, setPendingEditorTarget] = useState<{ tab: LiveEditorTab; playerId: string | null } | null>(null);
  const [liveMatchStatus, setLiveMatchStatus] = useState<{ inProgress: boolean; minute: number; paused: boolean } | null>(null);
  const [themeOpen, setThemeOpen] = useState<boolean>(false);
  const [appearancePrefs, setAppearancePrefs] = useState<AppearancePrefs>(() => loadAppearancePrefs());
  const [navGateReport, setNavGateReport] = useState<LineupEligibilityReport | null>(null);
  const [youthIntakeOpen, setYouthIntakeOpen] = useState<boolean>(false);
  const [saveSlotsOpen, setSaveSlotsOpen] = useState<boolean>(false);

  const handleSelectTab = (tab: ActiveTab) => {
    if (
      tab === 'matchday' &&
      state.phase !== 'season-end' &&
      !state.activeMatch &&
      !state.delegation?.autoSquadSelection
    ) {
      const report = validateMatchdayLineup(state.players, state.userClubId, state.tactics);
      if (!report.ok) {
        setNavGateReport(report);
        return;
      }
    }
    setActiveTab(tab);
  };

  const requestOpenLiveEditor = (tab: LiveEditorTab, playerId: string | null) => {
    if (editorUnlocked) {
      setLiveEditorTab(tab);
      setLiveEditorPlayerId(playerId);
      setLiveEditorOpen(true);
      return;
    }
    setPendingEditorTarget({ tab, playerId });
    setPasscodeInput('');
    setPasscodeError(null);
    setPasscodeOpen(true);
  };

  const handleUnlockSubmit = () => {
    if (passcodeInput.trim() === '0197') {
      setEditorUnlocked(true);
      try {
        sessionStorage.setItem('touchline_editor_unlocked', 'true');
      } catch {
        // ignore storage errors
      }
      setPasscodeOpen(false);
      setPasscodeError(null);
      setPasscodeInput('');
      setLiveEditorTab(pendingEditorTarget?.tab ?? 'players');
      setLiveEditorPlayerId(pendingEditorTarget?.playerId ?? null);
      setPendingEditorTarget(null);
      setLiveEditorOpen(true);
    } else {
      setPasscodeError('Incorrect admin code. Access denied.');
    }
  };

  const handleLockEditor = () => {
    setEditorUnlocked(false);
    setLiveEditorOpen(false);
    try {
      sessionStorage.removeItem('touchline_editor_unlocked');
    } catch {
      // ignore storage errors
    }
  };

  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];

  useEffect(() => {
    applyAppearancePrefs(appearancePrefs, {
      primaryColor: userClub.primaryColor,
      secondaryColor: userClub.secondaryColor,
    });
    saveAppearancePrefs(appearancePrefs);
  }, [appearancePrefs, userClub.primaryColor, userClub.secondaryColor]);

  const anyModalOpen = Boolean(
    drawerPlayerId ||
      negotiationPlayerId ||
      inspectClubId ||
      newCareerOpen ||
      liveEditorOpen ||
      passcodeOpen ||
      themeOpen ||
      Boolean(navGateReport) ||
      youthIntakeOpen ||
      saveSlotsOpen ||
      state.seasonFinaleEvent ||
      state.sackedState,
  );

  const drawerPlayer = drawerPlayerId ? state.players.find((p) => p.id === drawerPlayerId) ?? null : null;
  const activeDrawerNegotiation = drawerPlayer
    ? (state.negotiations ?? []).find(
        (n) => n.playerId === drawerPlayer.id && (n.stage === 'club' || n.stage === 'personal-terms'),
      ) ?? null
    : null;

  const unreadNews = state.news.filter((n) => !n.read).length;
  const pendingBids = state.transferWindowOpen
    ? state.bids.filter((b) => b.direction === 'incoming' && b.status === 'pending').length
    : 0;
  const pendingPress = state.pressConferences.filter((c) => !c.answered).length;

  const userLeagueId = state.userLeagueId ?? userClub.leagueId ?? 'eng-1';
  const leagueName = LEAGUES[userLeagueId]?.name ?? 'League';

  const activeSaveSummary = {
    clubName: userClub.name,
    leagueName,
    managerName: state.managerName,
    season: state.season,
    week: state.week,
    reputation: state.managerReputation ?? 34,
  };

  if (!state.careerStarted) {
    return (
      <div className="relative h-[100dvh] w-full overflow-hidden">
        <NewCareerModal
          open
          fullScreen
          onClose={() => {}}
          clubs={state.clubs}
          onStart={(clubId, managerName, tier, nat, appearance, includeLegends) => {
            gm.startNewCareer(clubId, managerName, tier, nat, appearance, includeLegends);
            setActiveTab('dashboard');
          }}
        />
        <div className="fixed top-3 right-3 z-50 flex items-center gap-2">
          <button
            onClick={() => setSaveSlotsOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/45 bg-[#111720]/90 px-3 py-2 text-xs font-semibold text-sky-200 shadow-lg backdrop-blur hover:bg-sky-500/20"
          >
            <HardDrive className="h-3.5 w-3.5" />
            Load / Import
          </button>
          <PWAInstallButton
            compact
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/45 bg-[#111720]/90 px-3 py-2 text-xs font-semibold text-sky-300 shadow-lg backdrop-blur hover:bg-sky-500/20"
          />
          <button
            onClick={() => setThemeOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-500/45 bg-[#111720]/90 px-3 py-2 text-xs font-semibold text-emerald-300 shadow-lg backdrop-blur hover:bg-emerald-500/20"
          >
            <Palette className="h-3.5 w-3.5" />
            Skins &amp; UI
          </button>
        </div>
        <SaveSlotsModal
          open={saveSlotsOpen}
          onClose={() => setSaveSlotsOpen(false)}
          careerStarted={false}
          activeSummary={activeSaveSummary}
          slots={gm.saveSlots}
          lastSavedAt={gm.lastSavedAt}
          onRefreshSlots={gm.refreshSaveSlots}
          onSaveToSlot={gm.saveToSlot}
          onLoadFromSlot={gm.loadFromSlot}
          onDeleteSlot={gm.deleteSlot}
          onExportActive={gm.exportActiveCareer}
          onExportSlot={gm.exportSlot}
          onImportToSlot={gm.importSaveToSlot}
          onImportAndLoad={gm.importSaveAndLoad}
          onNotify={gm.showToast}
          onLoadedCareer={() => setActiveTab('dashboard')}
        />
        <ThemeStudioModal
          open={themeOpen}
          prefs={appearancePrefs}
          userClub={userClub}
          onChange={setAppearancePrefs}
          onClose={() => setThemeOpen(false)}
        />
        <OfflineIndicator />
        <LandscapeLockOverlay />
        {gm.toast && (
          <div
            className={`fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-lg border px-4 py-2.5 text-xs font-medium shadow-xl ${
              gm.toast.tone === 'emerald'
                ? 'border-emerald-500/40 bg-[#0d1f19] text-emerald-300'
                : gm.toast.tone === 'amber'
                  ? 'border-amber-500/40 bg-[#1f190d] text-amber-300'
                  : 'border-rose-500/40 bg-[#1f0f12] text-rose-300'
            }`}
          >
            {gm.toast.text}
          </div>
        )}
      </div>
    );
  }

  const handleOpenNegotiation = (playerId: string) => {
    setNegotiationPlayerId(playerId);
    gm.openNegotiation(playerId);
  };

  return (
    <div className="relative flex flex-col lg:block h-[100dvh] w-full overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        userClub={userClub}
        leagueName={leagueName}
        managerName={state.managerName}
        managerNationality={state.managerNationality}
        managerAppearance={state.managerAppearance}
        managerReputation={state.managerReputation ?? 34}
        jobOfferCount={state.phase === 'season-end' ? (state.jobOffers?.length ?? 0) : 0}
        season={state.season}
        week={state.week}
        totalWeeks={state.totalWeeks}
        unreadNews={unreadNews}
        pendingBids={pendingBids}
        pendingPress={pendingPress}
        liveMatchStatus={liveMatchStatus}
        onOpenNewCareer={() => setNewCareerOpen(true)}
        onOpenThemeStudio={() => setThemeOpen(true)}
        onOpenLiveEditor={() => requestOpenLiveEditor('players', null)}
        onSaveGame={gm.saveGameNow}
        onOpenSaveSlots={() => setSaveSlotsOpen(true)}
        lastSavedAt={gm.lastSavedAt}
      />

      {/* Main Scrollable Viewport (locks scroll cleanly when any overlay is open) */}
      <main
        className={`relative flex-1 min-h-0 lg:h-full lg:pl-60 overscroll-contain ${
          anyModalOpen ? 'overflow-hidden' : 'overflow-y-auto'
        }`}
      >
        <div className="tl-ambient-header" aria-hidden="true" />
        <div className="relative z-10 mx-auto max-w-[1380px] px-3 py-3 sm:px-5 sm:py-5 lg:px-7 lg:py-7">
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              onNavigate={handleSelectTab}
              onOpenPlayer={setDrawerPlayerId}
              onToggleWidgetVisibility={gm.toggleWidgetVisibility}
              onToggleWidgetSpan={gm.toggleWidgetSpan}
              onMoveWidget={gm.moveWidget}
              onResetWidgets={gm.updateDashboardWidgets}
              onAdvanceNextSeason={gm.advanceNextSeason}
              onScheduleFriendly={gm.schedulePreSeasonFriendly}
              onStartTour={gm.startForeignTour}
              onPlayFriendly={gm.playPreSeasonFriendly}
              onFinishPreSeason={gm.finishPreSeason}
              onRotateXI={gm.rotateSquadXI}
              onOpenTransfers={(tab) => {
                setInitialTransfersTab(tab ?? 'market');
                setActiveTab('transfers');
              }}
              onDismissWindowAlert={gm.dismissWindowAlert}
            />
          )}

          {activeTab === 'tactics' && (
            <TacticsView
              state={state}
              onSetFormation={gm.setFormation}
              onApplyPreset={gm.applyTacticalPreset}
              onSetSlider={gm.setTacticalSlider}
              onSetSlotInstruction={gm.setSlotInstruction}
              onResetSlotInstructions={gm.resetSlotInstructions}
              onUpdateField={gm.updateTacticField}
              onSetSlotRole={gm.setSlotRole}
              onSwapPlayer={gm.swapPlayersInLineup}
              onSwapTwoSlots={gm.swapTwoSlots}
              onAutoFitCurrentXI={gm.autoFitCurrentXI}
              onAutoPickBestXI={gm.autoPickBestXI}
              onRotateXI={gm.rotateSquadXI}
              onSetSlotPosition={gm.setSlotPosition}
              onMoveSlotCoords={gm.moveSlotCoords}
              onResetFormationShape={gm.resetFormationShape}
              onSaveCustomTactic={gm.saveCustomTactic}
              onLoadCustomTactic={gm.loadCustomTactic}
              onDeleteCustomTactic={gm.deleteCustomTactic}
              onOpenPlayer={setDrawerPlayerId}
              onToggleAutoSubs={gm.setAutoSubsEnabled}
              onToggleAutoSquad={gm.setAutoSquadSelection}
              onMoveToBench={gm.movePlayerToBench}
              onMoveToReserves={gm.movePlayerToReserves}
            />
          )}

          {activeTab === 'training' && (
            <TrainingView
              state={state}
              onApplyTemplate={gm.applyTrainingTemplate}
              onSetIntensity={gm.setTrainingIntensity}
              onSetDaySession={gm.setTrainingDaySession}
              onSetPlayerFocus={gm.setPlayerTrainingFocus}
              onSetDelegationMode={(mode) => gm.setDelegationMode('training', mode)}
              onSetAutoPreset={gm.setAutoTrainingPreset}
              onAutoFillFocuses={gm.autoFillTrainingFocusesNow}
              onOpenPlayer={setDrawerPlayerId}
              onSetPlayerTraitGoal={gm.setTrainingTraitGoal}
              onSetRetrainingPosition={gm.setPlayerRetrainingPosition}
              onHireCoach={gm.hireCoach}
              onFireCoach={gm.fireCoach}
              onRefreshStaffMarket={gm.refreshStaffMarket}
              onNavigate={handleSelectTab}
            />
          )}

          {activeTab === 'staff' && (
            <StaffView
              state={state}
              onHireCoach={gm.hireCoach}
              onFireCoach={gm.fireCoach}
              onRefreshStaffMarket={gm.refreshStaffMarket}
              onHireScout={gm.hireScout}
              onFireScout={gm.fireScout}
              onUpdateScoutRegion={gm.updateScoutRegion}
              onClearScoutAssignments={gm.clearScoutAssignments}
              onUnassignScout={gm.unassignScout}
              onSetDelegationMode={gm.setDelegationMode}
              onSetAutoTrainingPreset={gm.setAutoTrainingPreset}
              onSetAutoScoutingFocus={gm.setAutoScoutingFocus}
              onSetAutoAcademyPolicy={gm.setAutoAcademyPolicy}
              onToggleAssistantPress={gm.setAssistantHandlesPress}
              onToggleAssistantPepTalks={gm.setAssistantHandlesPepTalks}
              onToggleAutoSubs={gm.setAutoSubsEnabled}
              onToggleAutoSquad={gm.setAutoSquadSelection}
              onOpenPlayer={setDrawerPlayerId}
            />
          )}

          <div className={activeTab === 'matchday' ? '' : 'hidden'}>
            <MatchdayView
              state={state}
              isActive={activeTab === 'matchday'}
              onLiveStatusChange={setLiveMatchStatus}
              onGenerateMatch={gm.generateNextUserMatch}
              onGenerateCupMatch={gm.generateUserCupMatch}
              onCommitMatch={gm.commitMatchAndAdvance}
              onCommitCupMatch={gm.commitCupMatch}
              onUpdateTacticField={gm.updateTacticField}
              onNavigate={setActiveTab}
              onAdvanceNextSeason={gm.advanceNextSeason}
              onEnsurePostMatchPress={gm.ensurePostMatchPressConference}
              onAnswerPress={gm.answerPressConference}
              onToggleAutoSubs={gm.setAutoSubsEnabled}
              onToggleAssistantPepTalks={gm.setAssistantHandlesPepTalks}
              onApplyPepTalkMorale={gm.applyPepTalkMorale}
              onSaveActiveMatch={gm.saveActiveMatch}
              onRotateXI={gm.rotateSquadXI}
              onAutoFixLineup={gm.autoFixLineup}
              onClearUnavailableBench={gm.clearUnavailableBench}
            />
          </div>

          {activeTab === 'league' && (
            <LeagueView
              state={state}
              onOpenPlayer={setDrawerPlayerId}
              onBrowseClub={(clubId) => {
                setBrowseClubId(clubId);
                setActiveTab('transfers');
              }}
              onOpenClub={setInspectClubId}
              onRunDraw={gm.runCompetitionDraw}
            />
          )}

          {activeTab === 'analysis' && (
            <AnalysisView
              state={state}
              onOpenPlayer={setDrawerPlayerId}
              onOpenClub={setInspectClubId}
            />
          )}

          {activeTab === 'jobs' && (
            <JobsView
              state={state}
              onAcceptJob={(targetClubId) => {
                const res = gm.acceptJobOffer(targetClubId);
                if (res.ok) setActiveTab('dashboard');
                return res;
              }}
              onAdvanceNextSeason={gm.advanceNextSeason}
            />
          )}

          {activeTab === 'scouting' && (
            <ScoutingView
              state={state}
              onOpenPlayer={setDrawerPlayerId}
              onToggleShortlist={gm.toggleShortlist}
              onAssignScout={gm.assignScout}
              onUnassignScout={gm.unassignScout}
              onSetDelegationMode={(mode) => gm.setDelegationMode('scouting', mode)}
              onSetAutoFocus={gm.setAutoScoutingFocus}
              onUpdateScoutRegion={gm.updateScoutRegion}
              onClearScoutAssignments={gm.clearScoutAssignments}
              onFireScout={gm.fireScout}
              onHireScout={gm.hireScout}
              onRefreshStaffMarket={gm.refreshStaffMarket}
              onOpenNegotiation={handleOpenNegotiation}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'transfers' && (
            <TransfersView
              state={state}
              initialBrowseClubId={browseClubId}
              onClearBrowseClub={() => setBrowseClubId(null)}
              initialSubTab={initialTransfersTab}
              onClearInitialSubTab={() => setInitialTransfersTab(null)}
              onOpenPlayer={setDrawerPlayerId}
              onOpenNegotiation={handleOpenNegotiation}
              onRespondIncomingBid={gm.respondIncomingBid}
              onCounterIncomingBid={gm.counterIncomingBid}
              onToggleTransferList={gm.toggleTransferList}
              onSetAskingPrice={gm.setPlayerAskingPrice}
              onOfferToClubs={gm.offerToClubs}
              onToggleShortlist={gm.toggleShortlist}
              onAssignScout={gm.assignScout}
              onOpenClub={setInspectClubId}
              onProposeLoanIn={(pid, wagePct, loanFee, buyOption) => gm.proposeLoanIn(pid, wagePct, loanFee, buyOption)}
              onTerminateLoanIn={gm.terminateLoanIn}
              onSignBosman={gm.signBosmanPreContract}
              onNavigate={handleSelectTab}
            />
          )}

          {activeTab === 'academy' && (
            <AcademyView
              state={state}
              onSetFocus={gm.setYouthFocus}
              onSetMentor={gm.setYouthMentor}
              onPromote={gm.promoteYouthPlayer}
              onRelease={gm.releaseYouthPlayer}
              onSetDelegationMode={(mode) => gm.setDelegationMode('academy', mode)}
              onSetAutoPolicy={gm.setAutoAcademyPolicy}
              onOpenPlayer={setDrawerPlayerId}
              onOpenIntakeModal={() => setYouthIntakeOpen(true)}
              onProposeLoanOut={(pid, cid, wagePct) => gm.proposeLoanOut(pid, cid, wagePct)}
              onRecallLoan={gm.recallLoan}
            />
          )}

          {activeTab === 'press' && (
            <PressView
              state={state}
              onAnswer={gm.answerPressConference}
              onFireMindGame={gm.fireMindGame}
              onNavigate={handleSelectTab}
              onToggleAssistantPress={gm.setAssistantHandlesPress}
            />
          )}

          {activeTab === 'stadium' && (
            <StadiumView
              state={state}
              onStartUpgrade={gm.startFacilityUpgrade}
              onRenewSponsor={gm.renewSponsor}
            />
          )}

          {activeTab === 'news' && (
            <NewsView
              state={state}
              onMarkRead={gm.markNewsRead}
              onMarkAllRead={gm.markAllNewsRead}
              onOpenPlayer={setDrawerPlayerId}
              onOpenAcademy={() => {
                setActiveTab('academy');
                if ((state.pendingYouthIntake?.length ?? 0) > 0) setYouthIntakeOpen(true);
              }}
              onDismissYouthIntakeNotice={gm.dismissYouthIntakeNotice}
              onNavigate={handleSelectTab}
              onToggleShortlist={gm.toggleShortlist}
              onAssignScout={gm.assignScout}
            />
          )}
        </div>
      </main>

      {/* Player Profile Slide-Over Drawer */}
      <PlayerDrawer
        player={drawerPlayer}
        onClose={() => setDrawerPlayerId(null)}
        clubs={state.clubs}
        allPlayers={state.players}
        userClubId={state.userClubId}
        currentSeason={state.season}
        currentWeek={state.week}
        transferBudget={state.transferBudget}
        cashBalance={state.cashBalance}
        transferWindowOpen={state.transferWindowOpen}
        scouts={state.scouts}
        activeNegotiation={activeDrawerNegotiation}
        onToggleShortlist={gm.toggleShortlist}
        onAssignScout={gm.assignScout}
        onToggleTransferList={gm.toggleTransferList}
        onSetAskingPrice={gm.setPlayerAskingPrice}
        onOfferToClubs={gm.offerToClubs}
        onRenewContract={gm.renewContract}
        onOpenNegotiation={handleOpenNegotiation}
        onEditPlayer={(pid) => requestOpenLiveEditor('players', pid)}
        onTalkToPlayer={gm.talkToPlayer}
        onProposeLoanOut={(pid, cid) => gm.proposeLoanOut(pid, cid)}
        onProposeLoanIn={(pid, wagePct, loanFee, buyOption) => gm.proposeLoanIn(pid, wagePct, loanFee, buyOption)}
        onExerciseBuyOption={gm.exerciseLoanBuyOption}
        onTerminateLoanIn={gm.terminateLoanIn}
        onReleasePlayer={gm.releasePlayerContract}
        onRecallLoan={gm.recallLoan}
      />

      {/* Read-only Club Formation & XI Viewer */}
      <ClubLineupModal
        club={inspectClubId ? state.clubs.find((c) => c.id === inspectClubId) ?? null : null}
        players={state.players}
        managers={state.managers}
        userManager={{
          userClubId: state.userClubId,
          managerName: state.managerName,
          nationality: state.managerNationality,
          reputation: state.managerReputation,
          formation: state.tactics.formation,
          mentality: state.tactics.mentality,
          trophiesWon: (state.trophiesWon ?? []).filter(
            (t) => t.clubName === state.clubs.find((c) => c.id === state.userClubId)?.name,
          ).length,
          seasonsAtClub: Math.max(
            1,
            state.managers?.find((m) => m.isUser || m.id === 'mgr-user')?.seasonsAtClub ?? state.season,
          ),
          playstyleStats: state.userManagerStats,
        }}
        onClose={() => setInspectClubId(null)}
        onSelectPlayer={(player) => {
          setInspectClubId(null);
          setDrawerPlayerId(player.id);
        }}
      />

      {/* Season Finale / Champion / Promotion / Relegation / Sacked Modal */}
      <SeasonFinaleModal
        event={state.seasonFinaleEvent}
        sackedState={state.sackedState}
        jobOffers={state.jobOffers}
        onDismiss={gm.dismissSeasonFinale}
        onViewJobs={() => {
          gm.dismissSeasonFinale();
          setActiveTab('jobs');
        }}
        onAcceptJob={(targetClubId) => {
          const res = gm.acceptJobOffer(targetClubId);
          if (res.ok) {
            gm.dismissSeasonFinale();
            setActiveTab('dashboard');
          }
        }}
        onStartNewCareer={() => {
          gm.dismissSeasonFinale();
          setNewCareerOpen(true);
        }}
      />

      {/* Multi-Round Transfer Negotiation Modal */}
      <TransferNegotiationModal
        open={Boolean(negotiationPlayerId)}
        playerId={negotiationPlayerId}
        state={state}
        onClose={() => setNegotiationPlayerId(null)}
        onOpenNegotiation={gm.openNegotiation}
        onSubmitClubOffer={gm.submitClubOffer}
        onAcceptClubCounter={gm.acceptClubCounter}
        onSubmitPersonalTerms={gm.submitPersonalTerms}
        onAcceptAgentDemand={gm.acceptAgentDemand}
        onWithdrawNegotiation={gm.withdrawNegotiation}
      />

      {/* New Career Club Picker & Manager Designer */}
      <NewCareerModal
        open={newCareerOpen}
        onClose={() => setNewCareerOpen(false)}
        clubs={state.clubs}
        onStart={gm.startNewCareer}
      />

      {/* FM-Style In-Game Live Editor */}
      <LiveEditorModal
        open={liveEditorOpen}
        initialTab={liveEditorTab}
        initialPlayerId={liveEditorPlayerId}
        state={state}
        onClose={() => setLiveEditorOpen(false)}
        onUpdatePlayer={gm.editorUpdatePlayer}
        onUpdatePlayerAttributes={gm.editorUpdatePlayerAttributes}
        onUpdatePlayerDetailedAttributes={gm.editorUpdatePlayerDetailedAttributes}
        onMovePlayerToClub={gm.editorMovePlayerToClub}
        onUpdateClub={gm.editorUpdateClub}
        onUpdateCoach={gm.editorUpdateCoach}
        onMaxAllStaff={gm.editorMaxAllStaff}
        onUpdateScout={gm.editorUpdateScout}
        onMaxAllScouts={gm.editorMaxAllScouts}
        onUpdateManagerProfile={gm.editorUpdateManagerProfile}
        onUpdateUserFinances={gm.editorUpdateUserFinances}
        onSetFacilityLevel={gm.editorSetFacilityLevel}
        onCompleteConstruction={gm.editorCompleteConstruction}
        onBulkAction={gm.editorBulkAction}
        onCreateWonderkid={gm.editorCreateWonderkid}
        onReplaceState={gm.editorReplaceState}
        onUpdateCheats={gm.editorUpdateCheats}
        onUpdateFfp={gm.editorUpdateFfp}
        onTogglePlayerFreeze={gm.editorTogglePlayerFreeze}
        onShowToast={gm.showToast}
        onLockEditor={handleLockEditor}
      />

      {/* Admin Access Passcode Gate for Live Editor */}
      {passcodeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPasscodeOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-amber-500/40 bg-[#0e141b] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-300">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-zinc-100">Admin Access Required</h2>
                  <p className="text-[11px] text-zinc-400">Enter the passcode to unlock the Live Editor</p>
                </div>
              </div>
              <button
                onClick={() => setPasscodeOpen(false)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                aria-label="Close admin passcode dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                placeholder="Enter admin code"
                value={passcodeInput}
                onChange={(e) => {
                  setPasscodeInput(e.target.value);
                  setPasscodeError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleUnlockSubmit();
                }}
                className="w-full rounded-lg border border-zinc-700 bg-[#090d12] px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.35em] text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
              {passcodeError && (
                <div className="text-center text-xs font-medium text-rose-400">{passcodeError}</div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasscodeOpen(false)}
                className="rounded-md border border-zinc-700 px-3.5 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUnlockSubmit}
                className="rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400"
              >
                Unlock Editor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Match Lineup Eligibility Gate Modal (blocks entry from Dashboard, Press, Sidebar) */}
      <LineupEligibilityModal
        open={Boolean(navGateReport)}
        report={navGateReport}
        contextLabel="Matchday"
        onClose={() => setNavGateReport(null)}
        onGoToTactics={() => {
          setNavGateReport(null);
          setActiveTab('tactics');
        }}
        onAutoFix={() => {
          gm.autoFixLineup();
          setNavGateReport(null);
          setActiveTab('matchday');
        }}
        onClearBenchAndProceed={() => {
          gm.clearUnavailableBench();
          setNavGateReport(null);
          setActiveTab('matchday');
        }}
        onForceEmergencyProceed={() => {
          setNavGateReport(null);
          setActiveTab('matchday');
        }}
      />

      {/* Interactive Annual Youth Intake Day Modal */}
      <YouthIntakeModal
        open={youthIntakeOpen}
        state={state}
        onClose={() => setYouthIntakeOpen(false)}
        onSign={gm.signYouthIntakeProspect}
        onRelease={gm.releaseYouthIntakeProspect}
        onSignAll={gm.signAllYouthIntake}
      />

      {/* Save Slots & Versioned JSON Backups */}
      <SaveSlotsModal
        open={saveSlotsOpen}
        onClose={() => setSaveSlotsOpen(false)}
        careerStarted
        activeSummary={activeSaveSummary}
        slots={gm.saveSlots}
        lastSavedAt={gm.lastSavedAt}
        onRefreshSlots={gm.refreshSaveSlots}
        onSaveToSlot={gm.saveToSlot}
        onLoadFromSlot={gm.loadFromSlot}
        onDeleteSlot={gm.deleteSlot}
        onExportActive={gm.exportActiveCareer}
        onExportSlot={gm.exportSlot}
        onImportToSlot={gm.importSaveToSlot}
        onImportAndLoad={gm.importSaveAndLoad}
        onNotify={gm.showToast}
        onLoadedCareer={() => setActiveTab('dashboard')}
      />

      {/* Skins & Custom UI Appearance Studio */}
      <ThemeStudioModal
        open={themeOpen}
        prefs={appearancePrefs}
        userClub={userClub}
        onChange={setAppearancePrefs}
        onClose={() => setThemeOpen(false)}
      />

      {/* Offline connectivity indicator for installed PWA */}
      <OfflineIndicator />

      {/* Landscape Orientation Guard for narrow portrait phones */}
      <LandscapeLockOverlay />

      {/* Transient Toast Notification */}
      {gm.toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg border px-4 py-2.5 text-xs font-medium shadow-xl ${
            gm.toast.tone === 'emerald'
              ? 'border-emerald-500/40 bg-[#0d1f19] text-emerald-300'
              : gm.toast.tone === 'amber'
                ? 'border-amber-500/40 bg-[#1f190d] text-amber-300'
                : 'border-rose-500/40 bg-[#1f0f12] text-rose-300'
          }`}
        >
          {gm.toast.text}
        </div>
      )}
    </div>
  );
}
