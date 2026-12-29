import { LEAGUES } from '../data/leagues';
import type { GameState } from '../types/game';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  compactGameStateForStorage,
} from './saveStorage';

export const SAVE_EXPORT_APP = 'Touchline';

export interface SaveExportMeta {
  clubName: string;
  managerName: string;
  leagueName: string;
  season: number;
  week: number;
  reputation: number;
}

export interface SaveExportEnvelope {
  app: typeof SAVE_EXPORT_APP;
  schemaVersion: number;
  exportedAt: string;
  meta: SaveExportMeta;
  state: GameState;
}

export type SaveImportValidationResult =
  | {
      ok: true;
      source: 'envelope' | 'legacy';
      schemaVersion: number;
      exportedAt: string | null;
      meta: SaveExportMeta;
      rawState: GameState;
    }
  | {
      ok: false;
      error: string;
    };

export function buildSaveExportMeta(state: GameState): SaveExportMeta {
  const club = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const leagueId = state.userLeagueId ?? club?.leagueId ?? 'eng-1';
  const leagueName = LEAGUES[leagueId]?.name ?? 'League';
  return {
    clubName: club?.name ?? state.userClubId,
    managerName: state.managerName || 'Manager',
    leagueName,
    season: state.season,
    week: state.week,
    reputation: typeof state.managerReputation === 'number' ? state.managerReputation : 34,
  };
}

export function buildSaveExportEnvelope(
  state: GameState,
  exportedAt: string = new Date().toISOString(),
): SaveExportEnvelope {
  const compact = compactGameStateForStorage(state);
  return {
    app: SAVE_EXPORT_APP,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    exportedAt,
    meta: buildSaveExportMeta(compact),
    state: compact,
  };
}

function slugifyClubName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'club';
}

export function buildExportFilename(state: GameState, date: Date = new Date()): string {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  const clubSlug = slugifyClubName(club?.name ?? state.userClubId ?? 'club');
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `touchline-${clubSlug}-s${state.season}-w${state.week}-${yyyy}-${mm}-${dd}.json`;
}

export function downloadSaveJson(state: GameState): { ok: boolean; filename: string; error?: string } {
  const filename = buildExportFilename(state);
  try {
    const envelope = buildSaveExportEnvelope(state);
    const json = JSON.stringify(envelope, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return { ok: true, filename };
  } catch (err) {
    return {
      ok: false,
      filename,
      error: err instanceof Error ? err.message : 'Failed to generate backup file.',
    };
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validateGameStateCore(candidate: unknown): { ok: true; state: GameState } | { ok: false; error: string } {
  if (!isPlainObject(candidate)) {
    return { ok: false, error: 'Backup state is missing or not a valid JSON object.' };
  }

  if (!Array.isArray(candidate.clubs) || candidate.clubs.length === 0) {
    return { ok: false, error: 'Backup is missing valid club data ("clubs" must be a non-empty array).' };
  }

  const invalidClub = candidate.clubs.find(
    (c) => !isPlainObject(c) || typeof c.id !== 'string' || !c.id.trim() || typeof c.name !== 'string',
  );
  if (invalidClub) {
    return { ok: false, error: 'Backup contains malformed club entries.' };
  }

  if (typeof candidate.userClubId !== 'string' || !candidate.userClubId.trim()) {
    return { ok: false, error: 'Backup is missing "userClubId".' };
  }

  const clubs = candidate.clubs as Array<{ id: string; name: string }>;
  const userClubExists = clubs.some((c) => c.id === candidate.userClubId);
  if (!userClubExists) {
    return {
      ok: false,
      error: `Backup references unknown club "${candidate.userClubId}" that does not exist in its club list.`,
    };
  }

  if (!Array.isArray(candidate.players) || candidate.players.length === 0) {
    return { ok: false, error: 'Backup is missing valid player data ("players" must be a non-empty array).' };
  }

  if (!Array.isArray(candidate.fixtures)) {
    return { ok: false, error: 'Backup is missing valid fixture data ("fixtures" must be an array).' };
  }

  if (typeof candidate.season !== 'number' || !Number.isFinite(candidate.season) || candidate.season < 1) {
    return { ok: false, error: 'Backup has an invalid "season" value.' };
  }

  if (typeof candidate.week !== 'number' || !Number.isFinite(candidate.week) || candidate.week < 0) {
    return { ok: false, error: 'Backup has an invalid "week" value.' };
  }

  if (!isPlainObject(candidate.tactics) || !Array.isArray(candidate.tactics.slotPlayerIds)) {
    return { ok: false, error: 'Backup is missing valid tactical lineup data ("tactics.slotPlayerIds").' };
  }

  if (!isPlainObject(candidate.facilities)) {
    return { ok: false, error: 'Backup is missing club facility data ("facilities").' };
  }

  const hasManagerName =
    (typeof candidate.managerName === 'string' && candidate.managerName.trim().length > 0) ||
    (isPlainObject(candidate.manager) &&
      typeof candidate.manager.name === 'string' &&
      candidate.manager.name.trim().length > 0);
  if (!hasManagerName) {
    return { ok: false, error: 'Backup is missing valid manager information ("managerName").' };
  }

  // Normalize legacy nested manager object if ever present
  const normalizedState = { ...(candidate as unknown as GameState) };
  if (
    (!normalizedState.managerName || !normalizedState.managerName.trim()) &&
    isPlainObject(candidate.manager) &&
    typeof candidate.manager.name === 'string'
  ) {
    normalizedState.managerName = candidate.manager.name.trim();
  }

  return { ok: true, state: normalizedState };
}

export function parseAndValidateSaveJson(rawText: string): SaveImportValidationResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'The selected file is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Could not parse file: invalid or corrupted JSON syntax.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Backup file root must be a JSON object.' };
  }

  // Reject files explicitly tagged for another app
  if ('app' in parsed && parsed.app !== SAVE_EXPORT_APP) {
    const appLabel = typeof parsed.app === 'string' ? `"${parsed.app}"` : 'another app';
    return {
      ok: false,
      error: `Wrong backup format: file is tagged for ${appLabel}, not "${SAVE_EXPORT_APP}".`,
    };
  }

  // Touchline versioned envelope
  if (parsed.app === SAVE_EXPORT_APP) {
    if (!isPlainObject(parsed.state)) {
      return {
        ok: false,
        error: 'Touchline backup envelope is missing its "state" payload.',
      };
    }

    const core = validateGameStateCore(parsed.state);
    if (!core.ok) return core;

    const schemaVersion =
      typeof parsed.schemaVersion === 'number' && Number.isFinite(parsed.schemaVersion)
        ? parsed.schemaVersion
        : typeof core.state.version === 'number'
          ? core.state.version
          : CURRENT_SAVE_SCHEMA_VERSION;

    const exportedAt =
      typeof parsed.exportedAt === 'string' && !Number.isNaN(Date.parse(parsed.exportedAt))
        ? parsed.exportedAt
        : null;

    const fallbackMeta = buildSaveExportMeta(core.state);
    const metaObj = isPlainObject(parsed.meta) ? parsed.meta : null;
    const meta: SaveExportMeta = {
      clubName: typeof metaObj?.clubName === 'string' && metaObj.clubName.trim() ? metaObj.clubName : fallbackMeta.clubName,
      managerName:
        typeof metaObj?.managerName === 'string' && metaObj.managerName.trim()
          ? metaObj.managerName
          : fallbackMeta.managerName,
      leagueName:
        typeof metaObj?.leagueName === 'string' && metaObj.leagueName.trim()
          ? metaObj.leagueName
          : fallbackMeta.leagueName,
      season: typeof metaObj?.season === 'number' && Number.isFinite(metaObj.season) ? metaObj.season : fallbackMeta.season,
      week: typeof metaObj?.week === 'number' && Number.isFinite(metaObj.week) ? metaObj.week : fallbackMeta.week,
      reputation:
        typeof metaObj?.reputation === 'number' && Number.isFinite(metaObj.reputation)
          ? metaObj.reputation
          : fallbackMeta.reputation,
    };

    return {
      ok: true,
      source: 'envelope',
      schemaVersion,
      exportedAt,
      meta,
      rawState: core.state,
    };
  }

  // Legacy raw GameState fallback (no envelope)
  const core = validateGameStateCore(parsed);
  if (!core.ok) {
    return {
      ok: false,
      error: `Unrecognized Touchline backup file. ${core.error}`,
    };
  }

  const schemaVersion =
    typeof core.state.version === 'number' && Number.isFinite(core.state.version) ? core.state.version : 1;

  return {
    ok: true,
    source: 'legacy',
    schemaVersion,
    exportedAt: null,
    meta: buildSaveExportMeta(core.state),
    rawState: core.state,
  };
}
