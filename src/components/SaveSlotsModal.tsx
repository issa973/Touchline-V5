import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderOpen,
  HardDrive,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { GameState } from '../types/game';
import { getSeasonLabel } from '../utils/format';
import {
  parseAndValidateSaveJson,
  type SaveImportValidationResult,
} from '../utils/saveExport';
import {
  SAVE_SLOT_IDS,
  type SaveSlotId,
  type SaveSlotMeta,
} from '../utils/saveStorage';

interface SaveSlotsModalProps {
  open: boolean;
  onClose: () => void;
  careerStarted: boolean;
  activeSummary: {
    clubName: string;
    leagueName: string;
    managerName: string;
    season: number;
    week: number;
    reputation: number;
  };
  slots: SaveSlotMeta[];
  lastSavedAt: number | null;
  onRefreshSlots: () => void;
  onSaveToSlot: (slotId: SaveSlotId) => Promise<boolean>;
  onLoadFromSlot: (slotId: SaveSlotId) => Promise<boolean>;
  onDeleteSlot: (slotId: SaveSlotId) => Promise<boolean>;
  onExportActive: () => { ok: boolean; filename: string };
  onExportSlot: (slotId: SaveSlotId) => Promise<boolean>;
  onImportToSlot: (rawState: GameState, slotId: SaveSlotId) => Promise<{ ok: boolean; error?: string }>;
  onImportAndLoad: (rawState: GameState) => { ok: boolean; error?: string };
  onNotify?: (text: string, tone: 'emerald' | 'amber' | 'rose') => void;
  onLoadedCareer?: () => void;
}

type ValidImport = Extract<SaveImportValidationResult, { ok: true }>;

function formatTimestamp(value: number | string | null): string {
  if (!value) return 'Not recorded';
  const d = typeof value === 'number' ? new Date(value) : new Date(value);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  return d.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SaveSlotsModal({
  open,
  onClose,
  careerStarted,
  activeSummary,
  slots,
  lastSavedAt,
  onRefreshSlots,
  onSaveToSlot,
  onLoadFromSlot,
  onDeleteSlot,
  onExportActive,
  onExportSlot,
  onImportToSlot,
  onImportAndLoad,
  onNotify,
  onLoadedCareer,
}: SaveSlotsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{ fileName: string; data: ValidImport } | null>(null);
  const [targetSlot, setTargetSlot] = useState<SaveSlotId>(1);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);
  const [confirmOverwriteSlot, setConfirmOverwriteSlot] = useState<SaveSlotId | null>(null);

  useEffect(() => {
    if (open) {
      onRefreshSlots();
      setImportError(null);
      setPendingImport(null);
      setConfirmDeleteSlot(null);
      setConfirmOverwriteSlot(null);
    }
  }, [open, onRefreshSlots]);

  if (!open) return null;

  const slotMap = new Map<SaveSlotId, SaveSlotMeta>(slots.map((s) => [s.slotId, s]));

  const chooseDefaultImportSlot = (): SaveSlotId => {
    const firstEmpty = SAVE_SLOT_IDS.find((id) => !slotMap.has(id));
    return firstEmpty ?? 1;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    const reader = new FileReader();
    reader.onerror = () => {
      const msg = 'Could not read the selected file. Please try again.';
      setImportError(msg);
      onNotify?.(msg, 'rose');
    };
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseAndValidateSaveJson(text);
      if (!result.ok) {
        setPendingImport(null);
        setImportError(result.error);
        onNotify?.(result.error, 'rose');
        return;
      }
      setTargetSlot(chooseDefaultImportSlot());
      setPendingImport({ fileName: file.name, data: result });
    };
    reader.readAsText(file);
  };

  const handleConfirmImportToSlot = async () => {
    if (!pendingImport) return;
    setBusyKey(`import-slot-${targetSlot}`);
    const res = await onImportToSlot(pendingImport.data.rawState, targetSlot);
    setBusyKey(null);
    if (res.ok) {
      setPendingImport(null);
      setImportError(null);
    } else if (res.error) {
      setImportError(res.error);
    }
  };

  const handleConfirmImportAndLoad = () => {
    if (!pendingImport) return;
    setBusyKey('import-load');
    const res = onImportAndLoad(pendingImport.data.rawState);
    setBusyKey(null);
    if (res.ok) {
      setPendingImport(null);
      setImportError(null);
      onLoadedCareer?.();
      onClose();
    } else if (res.error) {
      setImportError(res.error);
    }
  };

  const handleSaveSlot = async (slotId: SaveSlotId) => {
    const occupied = slotMap.has(slotId);
    if (occupied && confirmOverwriteSlot !== slotId) {
      setConfirmOverwriteSlot(slotId);
      setConfirmDeleteSlot(null);
      return;
    }
    setConfirmOverwriteSlot(null);
    setBusyKey(`save-${slotId}`);
    await onSaveToSlot(slotId);
    setBusyKey(null);
  };

  const handleLoadSlot = async (slotId: SaveSlotId) => {
    setBusyKey(`load-${slotId}`);
    const ok = await onLoadFromSlot(slotId);
    setBusyKey(null);
    if (ok) {
      onLoadedCareer?.();
      onClose();
    }
  };

  const handleExportSlot = async (slotId: SaveSlotId) => {
    setBusyKey(`export-${slotId}`);
    await onExportSlot(slotId);
    setBusyKey(null);
  };

  const handleDeleteSlot = async (slotId: SaveSlotId) => {
    if (confirmDeleteSlot !== slotId) {
      setConfirmDeleteSlot(slotId);
      setConfirmOverwriteSlot(null);
      return;
    }
    setConfirmDeleteSlot(null);
    setBusyKey(`delete-${slotId}`);
    await onDeleteSlot(slotId);
    setBusyKey(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-700/90 bg-[#0e141b] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 bg-[#111720] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/12 text-sky-300">
              <HardDrive className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-zinc-100">Save Slots &amp; JSON Backups</h2>
              <p className="text-xs text-zinc-400">
                Manage career slots, download versioned `.json` backups, or safely restore a saved career.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-700/80 bg-[#0e141b] text-zinc-400 hover:text-zinc-100"
            aria-label="Close save slots modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
          {/* Active Career & Top Actions */}
          <div className="rounded-lg border border-zinc-800 bg-[#111720] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {careerStarted ? 'Currently Active Career' : 'No Active Career Loaded'}
                </div>
                {careerStarted ? (
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="text-sm font-bold text-zinc-100">{activeSummary.clubName}</span>
                    <span className="text-xs text-emerald-400">{activeSummary.leagueName}</span>
                    <span className="font-mono text-xs text-zinc-400 tabular-nums">
                      {getSeasonLabel(activeSummary.season)} · Wk {activeSummary.week}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {activeSummary.managerName} · REP {activeSummary.reputation}
                    </span>
                  </div>
                ) : (
                  <div className="mt-1 text-xs text-zinc-400">
                    Load an existing slot below or import a Touchline `.json` backup to resume right away.
                  </div>
                )}
                {careerStarted && lastSavedAt && (
                  <div className="mt-1 text-[11px] text-zinc-500">
                    Last auto-save: {formatTimestamp(lastSavedAt)}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {careerStarted && (
                  <button
                    type="button"
                    onClick={() => onExportActive()}
                    className="flex items-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-500/12 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Active JSON
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Backup (.json)
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>
            </div>
          </div>

          {/* Validation Error Banner */}
          {importError && (
            <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/45 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-rose-300">Backup Import Rejected</div>
                <div className="mt-0.5 text-rose-200/90">{importError}</div>
                <div className="mt-1 text-[11px] text-rose-300/75">
                  All existing save slots and your active career remain untouched.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setImportError(null)}
                className="text-rose-300/75 hover:text-rose-100"
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Import Preview & Slot Picker */}
          {pendingImport && (
            <div className="rounded-lg border border-emerald-500/45 bg-[#0c1a17] p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-zinc-100">Confirm Backup Import</div>
                    <div className="text-[11px] text-zinc-400 truncate max-w-md">{pendingImport.fileName}</div>
                  </div>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    pendingImport.data.source === 'envelope'
                      ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                      : 'border-amber-500/40 bg-amber-500/12 text-amber-300'
                  }`}
                >
                  {pendingImport.data.source === 'envelope'
                    ? `Touchline v${pendingImport.data.schemaVersion}`
                    : `Legacy Backup v${pendingImport.data.schemaVersion}`}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-lg border border-zinc-800/80 bg-[#0b1118] p-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Club</div>
                  <div className="mt-0.5 truncate text-xs font-semibold text-zinc-100">
                    {pendingImport.data.meta.clubName}
                  </div>
                  <div className="truncate text-[10px] text-emerald-400/90">
                    {pendingImport.data.meta.leagueName}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Manager</div>
                  <div className="mt-0.5 truncate text-xs font-semibold text-zinc-100">
                    {pendingImport.data.meta.managerName}
                  </div>
                  <div className="text-[10px] text-zinc-400">REP {pendingImport.data.meta.reputation}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Progress</div>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-zinc-100 tabular-nums">
                    {getSeasonLabel(pendingImport.data.meta.season)} · Wk {pendingImport.data.meta.week}
                  </div>
                  <div className="text-[10px] text-zinc-400">Season {pendingImport.data.meta.season}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Exported</div>
                  <div className="mt-0.5 text-xs font-medium text-zinc-200">
                    {pendingImport.data.exportedAt
                      ? formatTimestamp(pendingImport.data.exportedAt)
                      : 'Not recorded'}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Choose Target Save Slot
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {SAVE_SLOT_IDS.map((slotId) => {
                    const existing = slotMap.get(slotId);
                    const selected = targetSlot === slotId;
                    return (
                      <button
                        key={slotId}
                        type="button"
                        onClick={() => setTargetSlot(slotId)}
                        className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'border-emerald-400 bg-emerald-500/15 text-zinc-100'
                            : 'border-zinc-800 bg-[#0e141b] text-zinc-400 hover:border-zinc-600'
                        }`}
                      >
                        <div className="font-mono text-[10px] font-semibold text-zinc-300">Slot {slotId}</div>
                        {existing ? (
                          <>
                            <div className="mt-0.5 truncate text-[11px] font-semibold text-zinc-100">
                              {existing.clubName}
                            </div>
                            <div className="font-mono text-[10px] text-amber-300/90">
                              S{existing.season} Wk {existing.week} · Replace
                            </div>
                          </>
                        ) : (
                          <div className="mt-0.5 text-[11px] text-zinc-500">Empty</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => void handleConfirmImportToSlot()}
                  className="flex items-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {busyKey === `import-slot-${targetSlot}` ? 'Importing...' : `Save to Slot ${targetSlot}`}
                </button>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={handleConfirmImportAndLoad}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  {busyKey === 'import-load' ? 'Loading...' : 'Load Immediately'}
                </button>
              </div>
            </div>
          )}

          {/* Save Slots List */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Career Save Slots ({slots.length}/{SAVE_SLOT_IDS.length} Used)
            </div>
            {SAVE_SLOT_IDS.map((slotId) => {
              const meta = slotMap.get(slotId);
              const isBusy = busyKey?.endsWith(`-${slotId}`);

              if (!meta) {
                return (
                  <div
                    key={slotId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-zinc-800 bg-[#0b1016] px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-[#111720] font-mono text-xs font-semibold text-zinc-500">
                        {slotId}
                      </span>
                      <div>
                        <div className="text-xs font-medium text-zinc-400">Empty Slot</div>
                        <div className="text-[11px] text-zinc-600">
                          {careerStarted
                            ? 'Save your current career here or import a backup.'
                            : 'Import a JSON backup to fill this slot.'}
                        </div>
                      </div>
                    </div>
                    {careerStarted && (
                      <button
                        type="button"
                        disabled={Boolean(isBusy)}
                        onClick={() => void handleSaveSlot(slotId)}
                        className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save Here
                      </button>
                    )}
                  </div>
                );
              }

              const awaitingOverwrite = confirmOverwriteSlot === slotId;
              const awaitingDelete = confirmDeleteSlot === slotId;

              return (
                <div
                  key={slotId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#111720] px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-emerald-500/35 bg-emerald-500/10 font-mono text-xs font-bold text-emerald-300">
                      {slotId}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="truncate text-sm font-semibold text-zinc-100">{meta.clubName}</span>
                        <span className="truncate text-[11px] text-emerald-400/90">{meta.leagueName}</span>
                        <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
                          {getSeasonLabel(meta.season)} · Wk {meta.week}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-400">
                        <span className="truncate">{meta.managerName}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">REP {meta.reputation}</span>
                        <span>·</span>
                        <span className="text-zinc-500">{formatTimestamp(meta.savedAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {careerStarted && (
                      <button
                        type="button"
                        disabled={Boolean(isBusy)}
                        onClick={() => void handleSaveSlot(slotId)}
                        className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                          awaitingOverwrite
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-zinc-700 bg-[#0e141b] text-zinc-300 hover:bg-zinc-800'
                        }`}
                      >
                        <Save className="h-3 w-3" />
                        {awaitingOverwrite ? 'Confirm Overwrite' : 'Save Here'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={Boolean(isBusy)}
                      onClick={() => void handleLoadSlot(slotId)}
                      className="flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                    >
                      <FolderOpen className="h-3 w-3" />
                      Load
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(isBusy)}
                      onClick={() => void handleExportSlot(slotId)}
                      className="flex items-center gap-1 rounded-md border border-sky-500/45 bg-sky-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/20 disabled:opacity-50"
                    >
                      <Download className="h-3 w-3" />
                      Export JSON
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(isBusy)}
                      onClick={() => void handleDeleteSlot(slotId)}
                      className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                        awaitingDelete
                          ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                          : 'border-zinc-700/80 bg-[#0e141b] text-zinc-400 hover:border-rose-500/45 hover:text-rose-300'
                      }`}
                    >
                      <Trash2 className="h-3 w-3" />
                      {awaitingDelete ? 'Confirm' : 'Delete'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
