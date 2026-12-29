import { LEAGUES } from '../data/leagues';
import type { GameState, MatchStats } from '../types/game';

export const EMPTY_MATCH_STATS: MatchStats = {
  homePossession: 50,
  awayPossession: 50,
  homeShots: 0,
  awayShots: 0,
  homeOnTarget: 0,
  awayOnTarget: 0,
  homeXg: 0,
  awayXg: 0,
  homeCorners: 0,
  awayCorners: 0,
  homeFouls: 0,
  awayFouls: 0,
  homeYellow: 0,
  awayYellow: 0,
  homeRed: 0,
  awayRed: 0,
  homePasses: 0,
  awayPasses: 0,
};

let idbWriteQueue: Promise<boolean> = Promise.resolve(true);

export const SAVE_STORAGE_KEY = 'touchline_manager_save_v3';
export const SAVE_META_KEY = 'touchline_manager_save_meta_v1';
export const SAVE_SLOTS_META_KEY = 'touchline_manager_slots_meta_v1';
export const SAVE_SLOT_STORAGE_PREFIX = 'touchline_manager_slot_v1_';
export const CURRENT_SAVE_SCHEMA_VERSION = 6;
export const MAX_SAVE_SLOTS = 5;
export type SaveSlotId = 1 | 2 | 3 | 4 | 5;
export const SAVE_SLOT_IDS: SaveSlotId[] = [1, 2, 3, 4, 5];

const IDB_NAME = 'touchline_manager_db';
const IDB_STORE = 'saves';
const IDB_KEY = 'active_career';

export interface SaveMeta {
  savedAt: number;
  season: number;
  week: number;
  clubId: string;
  careerStarted: boolean;
}

export interface SaveSlotMeta {
  slotId: SaveSlotId;
  label?: string;
  savedAt: number;
  clubId: string;
  clubName: string;
  managerName: string;
  leagueName: string;
  season: number;
  week: number;
  reputation: number;
}

export interface SaveWriteResult {
  ok: boolean;
  meta?: SaveSlotMeta;
  target: 'both' | 'idb' | 'local' | 'none';
  quotaExceeded?: boolean;
  error?: string;
}

function getSafeLocalStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number; message?: string };
  if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') return true;
  if (e.code === 22 || e.code === 1014) return true;
  if (typeof e.message === 'string' && /quota|storage.*full/i.test(e.message)) return true;
  return false;
}

export function buildSaveSlotMeta(
  slotId: SaveSlotId,
  state: GameState,
  savedAt: number = Date.now(),
  label?: string,
): SaveSlotMeta {
  const club = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const leagueId = state.userLeagueId ?? club?.leagueId ?? 'eng-1';
  const leagueName = LEAGUES[leagueId]?.name ?? 'League';
  return {
    slotId,
    label: label?.trim() || undefined,
    savedAt,
    clubId: state.userClubId,
    clubName: club?.name ?? state.userClubId,
    managerName: state.managerName || 'Manager',
    leagueName,
    season: state.season,
    week: state.week,
    reputation: state.managerReputation ?? 34,
  };
}

/**
 * Strips heavy, non-essential payload (empty match event arrays on AI fixtures,
 * overly long valueHistory arrays) so serialized JSON stays lean and reliable
 * on mobile browsers and Android WebViews.
 */
export function compactGameStateForStorage(state: GameState): GameState {
  return {
    ...state,
    fixtures: state.fixtures.map((f) => {
      if (!f.played || !f.result) return f;
      const isUserFixture = f.homeClubId === state.userClubId || f.awayClubId === state.userClubId;
      if (isUserFixture) return f;
      return {
        ...f,
        result: {
          fixtureId: f.result.fixtureId,
          week: f.result.week,
          homeClubId: f.result.homeClubId,
          awayClubId: f.result.awayClubId,
          homeGoals: f.result.homeGoals,
          awayGoals: f.result.awayGoals,
          events: [],
          stats:
            f.result.stats && typeof f.result.stats.homePossession === 'number'
              ? f.result.stats
              : { ...EMPTY_MATCH_STATS },
          playerRatings: {},
          attendance: 0,
          gateRevenue: 0,
        },
      };
    }),
    players: state.players.map((p) => ({
      ...p,
      valueHistory: p.valueHistory.length > 6 ? p.valueHistory.slice(-6) : p.valueHistory,
      form: p.form.length > 5 ? p.form.slice(-5) : p.form,
    })),
    news: state.news.slice(0, 60),
    financialHistory: state.financialHistory.slice(-24),
  };
}

function openSaveDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeSaveToIndexedDB(state: GameState, meta: SaveMeta): Promise<boolean> {
  const db = await openSaveDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({ state, meta }, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function readSaveFromIndexedDB(): Promise<{ state: GameState; meta: SaveMeta } | null> {
  const db = await openSaveDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        db.close();
        const val = req.result as { state?: GameState; meta?: SaveMeta } | undefined;
        if (val?.state && val.meta) resolve({ state: val.state, meta: val.meta });
        else resolve(null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export function readSaveMeta(): SaveMeta | null {
  const storage = getSafeLocalStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SaveMeta;
  } catch {
    return null;
  }
}

/**
 * Persists game state synchronously to localStorage (compacted so it rarely hits quota)
 * AND asynchronously to IndexedDB (100MB+ capacity so mobile/Android WebViews never drop saves).
 */
export function persistGameState(state: GameState): {
  ok: boolean;
  savedAt: number;
  target: 'both' | 'idb' | 'local' | 'none';
  quotaExceeded?: boolean;
  error?: string;
} {
  const savedAt = Date.now();
  const compact = compactGameStateForStorage(state);
  const meta: SaveMeta = {
    savedAt,
    season: state.season,
    week: state.week,
    clubId: state.userClubId,
    careerStarted: state.careerStarted,
  };

  let localOk = false;
  let quotaExceeded = false;
  let localError: string | undefined;
  const storage = getSafeLocalStorage();

  if (storage) {
    try {
      storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(compact));
      storage.setItem(SAVE_META_KEY, JSON.stringify(meta));
      localOk = true;
    } catch (err) {
      if (isQuotaExceededError(err)) quotaExceeded = true;
      // Extra-lean fallback for tight 5MB mobile localStorage limits
      try {
        const ultraLean: GameState = {
          ...compact,
          news: compact.news.slice(0, 25),
          competitionHistory: (compact.competitionHistory ?? []).slice(0, 40),
          awardsHistory: (compact.awardsHistory ?? []).slice(0, 8),
          aiManagerMovements: (compact.aiManagerMovements ?? []).slice(0, 10),
          players: compact.players.map((p) => ({
            ...p,
            valueHistory: p.valueHistory.slice(-3),
          })),
        };
        storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(ultraLean));
        storage.setItem(SAVE_META_KEY, JSON.stringify(meta));
        localOk = true;
        quotaExceeded = false;
      } catch (retryErr) {
        if (isQuotaExceededError(retryErr)) {
          quotaExceeded = true;
          localError = 'Device localStorage quota exceeded. Try clearing old browser data or exporting a JSON backup.';
        } else {
          localError = retryErr instanceof Error ? retryErr.message : 'Unable to write save to browser storage.';
        }
        localOk = false;
      }
    }
  }

  const hasIdb = typeof indexedDB !== 'undefined';
  if (hasIdb) {
    // Serialize IndexedDB writes so rapid saves never overwrite newer state with older snapshots
    idbWriteQueue = idbWriteQueue
      .catch(() => false)
      .then(() => writeSaveToIndexedDB(compact, meta));
  }

  const ok = localOk || hasIdb;
  return {
    ok,
    savedAt,
    target: localOk && hasIdb ? 'both' : localOk ? 'local' : hasIdb ? 'idb' : 'none',
    quotaExceeded: quotaExceeded || undefined,
    error: !ok ? localError : quotaExceeded ? localError : undefined,
  };
}

function slotIdbKey(slotId: SaveSlotId): string {
  return `slot_${slotId}`;
}

function slotLocalKey(slotId: SaveSlotId): string {
  return `${SAVE_SLOT_STORAGE_PREFIX}${slotId}`;
}

export function listSaveSlotsMeta(): SaveSlotMeta[] {
  const storage = getSafeLocalStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(SAVE_SLOTS_META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SaveSlotMeta =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.slotId === 'number' &&
          SAVE_SLOT_IDS.includes(item.slotId as SaveSlotId) &&
          typeof item.clubName === 'string' &&
          typeof item.season === 'number' &&
          typeof item.week === 'number',
      )
      .sort((a, b) => a.slotId - b.slotId);
  } catch {
    return [];
  }
}

function saveSlotsMetaIndex(metas: SaveSlotMeta[]): { ok: boolean; quotaExceeded?: boolean } {
  const storage = getSafeLocalStorage();
  if (!storage) return { ok: false };
  try {
    const sorted = [...metas].sort((a, b) => a.slotId - b.slotId);
    storage.setItem(SAVE_SLOTS_META_KEY, JSON.stringify(sorted));
    return { ok: true };
  } catch (err) {
    return { ok: false, quotaExceeded: isQuotaExceededError(err) };
  }
}

async function writeSlotToIndexedDB(slotId: SaveSlotId, state: GameState, meta: SaveSlotMeta): Promise<boolean> {
  const db = await openSaveDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ state, meta }, slotIdbKey(slotId));
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function readSlotFromIndexedDB(slotId: SaveSlotId): Promise<{ state: GameState; meta: SaveSlotMeta } | null> {
  const db = await openSaveDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(slotIdbKey(slotId));
      req.onsuccess = () => {
        db.close();
        const val = req.result as { state?: GameState; meta?: SaveSlotMeta } | undefined;
        if (val?.state && val.meta) resolve({ state: val.state, meta: val.meta });
        else resolve(null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function deleteSlotFromIndexedDB(slotId: SaveSlotId): Promise<boolean> {
  const db = await openSaveDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(slotIdbKey(slotId));
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function writeSaveSlot(
  slotId: SaveSlotId,
  state: GameState,
  label?: string,
): Promise<SaveWriteResult> {
  const compact = compactGameStateForStorage(state);
  const meta = buildSaveSlotMeta(slotId, compact, Date.now(), label);

  let idbOk = false;
  if (typeof indexedDB !== 'undefined') {
    idbOk = await writeSlotToIndexedDB(slotId, compact, meta);
  }

  let localOk = false;
  let quotaExceeded = false;
  let error: string | undefined;
  const storage = getSafeLocalStorage();

  // Only duplicate full slot payload into localStorage if IndexedDB is unavailable or failed,
  // preserving the 5MB localStorage quota for active career recovery and slot metadata.
  if (!idbOk && storage) {
    try {
      storage.setItem(slotLocalKey(slotId), JSON.stringify({ state: compact, meta }));
      localOk = true;
    } catch (err) {
      if (isQuotaExceededError(err)) {
        quotaExceeded = true;
        error = 'Storage quota exceeded. Export a JSON backup or delete an old save slot to free space.';
      } else {
        error = err instanceof Error ? err.message : 'Unable to save to this slot.';
      }
    }
  }

  if (!idbOk && !localOk) {
    return {
      ok: false,
      target: 'none',
      quotaExceeded: quotaExceeded || undefined,
      error: error ?? 'No persistent storage available on this device.',
    };
  }

  const existing = listSaveSlotsMeta().filter((m) => m.slotId !== slotId);
  const indexRes = saveSlotsMetaIndex([...existing, meta]);
  if (!indexRes.ok && indexRes.quotaExceeded) {
    return {
      ok: false,
      target: idbOk ? 'idb' : 'local',
      quotaExceeded: true,
      error: 'Storage quota exceeded while updating slot index. Delete an old slot or export a JSON backup.',
    };
  }

  return {
    ok: true,
    meta,
    target: idbOk && localOk ? 'both' : idbOk ? 'idb' : 'local',
  };
}

export async function readSaveSlot(slotId: SaveSlotId): Promise<{ state: GameState; meta: SaveSlotMeta } | null> {
  if (typeof indexedDB !== 'undefined') {
    const idbVal = await readSlotFromIndexedDB(slotId);
    if (idbVal?.state && idbVal.meta) return idbVal;
  }

  const storage = getSafeLocalStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(slotLocalKey(slotId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: GameState; meta?: SaveSlotMeta };
    if (parsed?.state && parsed.meta) return { state: parsed.state, meta: parsed.meta };
  } catch {
    return null;
  }
  return null;
}

export async function deleteSaveSlot(slotId: SaveSlotId): Promise<boolean> {
  if (typeof indexedDB !== 'undefined') {
    await deleteSlotFromIndexedDB(slotId);
  }
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(slotLocalKey(slotId));
    } catch {
      // ignore storage errors
    }
  }
  const remaining = listSaveSlotsMeta().filter((m) => m.slotId !== slotId);
  saveSlotsMetaIndex(remaining);
  return true;
}

