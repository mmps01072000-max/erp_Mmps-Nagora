import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { MediaDoc, ModuleId } from '../types/erp';
import { SCHOOL_ID } from './firebase';
import {
  CompactAttendanceMonthShard,
  getAttendanceShardDocId,
  getAttendanceShardPrefix,
  isCompactAttendanceMonthShard,
  mergeShardedAndLegacyAttendance,
  packAttendanceByMonth,
  unpackAttendanceMonthShard,
} from './attendanceShardCodec';
import {
  INLINE_BLOB_ENTITY_TYPE,
  offloadInlineBlobsToSupabaseMedia,
  rehydrateInlineBlobsFromSupabaseMedia,
} from './mediaBlobSharding';

const SUPABASE_URL = String(
  import.meta.env.VITE_SUPABASE_URL || 'https://cflamomnpkulhwjzzlix.supabase.co'
).trim();
const SUPABASE_ANON_KEY = String(
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
    'sb_publishable_A0EB1BbuZgJQiywCCBxJ1g_epx9YWhE'
).trim();

let cachedClient: SupabaseClient | null = null;
const lastSyncedAttShardHashByKey = new Map<string, string>();
const knownRemoteAttMonthsBySchool = new Map<string, Set<string>>();

export function isSupabaseEnabled(): boolean {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      SUPABASE_URL.startsWith('https://') &&
      !SUPABASE_URL.includes('YOUR_SUPABASE') &&
      !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE')
  );
}

const SUPABASE_READ_TIMEOUT_MS = 28_000;
const SUPABASE_WRITE_TIMEOUT_MS = 45_000;
const SUPABASE_META_TIMEOUT_MS = 10_000;
const SUPABASE_MEDIA_TIMEOUT_MS = 35_000;

function createTimedSupabaseFetch(): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method || 'GET').toUpperCase();
    // Generous timeouts for large 2.5MB module upserts & reads, fast timeout for tiny timestamp metadata probes
    let timeoutMs = SUPABASE_READ_TIMEOUT_MS;
    if (urlStr.includes('mmps_erp_media')) {
      timeoutMs = SUPABASE_MEDIA_TIMEOUT_MS;
    } else if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
      timeoutMs = SUPABASE_WRITE_TIMEOUT_MS;
    } else if (urlStr.includes('select=updated_at_ms')) {
      timeoutMs = SUPABASE_META_TIMEOUT_MS;
    }
    const controller = new AbortController();
    const existingSignal = init?.signal;
    const onExternalAbort = () => controller.abort();
    if (existingSignal) {
      if (existingSignal.aborted) {
        controller.abort();
      } else {
        existingSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      if (existingSignal) {
        existingSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  };
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseEnabled()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        fetch: createTimedSupabaseFetch(),
      },
      realtime: {
        params: {
          eventsPerSecond: 5,
        },
      },
    });
  }
  return cachedClient;
}

export function getSupabaseModuleDocId(targetSchoolId: string, moduleId: string): string {
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleanSchool === SCHOOL_ID ? `web_${moduleId}` : `web_${cleanSchool}_${moduleId}`;
}

export interface SupabaseReadResult {
  reachable: boolean;
  exists: boolean;
  unchanged?: boolean;
  data?: Record<string, unknown>;
  serializedJson?: string;
  updatedAtMs: number;
  errorMessage?: string;
}

export interface SupabaseWriteResult {
  ok: boolean;
  updatedAtMs: number;
  isOfflineError?: boolean;
  errorMessage?: string;
}

function isTransientSupabaseNetworkError(msg?: string): boolean {
  const low = (msg || '').toLowerCase();
  return (
    low.includes('failed to fetch') ||
    low.includes('load failed') ||
    low.includes('network') ||
    low.includes('timeout') ||
    low.includes('timed out') ||
    low.includes('57014') ||
    low.includes('statement timeout') ||
    low.includes('408') ||
    low.includes('429') ||
    low.includes('500') ||
    low.includes('502') ||
    low.includes('503') ||
    low.includes('504') ||
    low.includes('upstream') ||
    low.includes('abort') ||
    low.includes('econnreset')
  );
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function readModuleFromSupabase(
  targetSchoolId: string,
  moduleId: ModuleId,
  knownUpdatedAtMs = 0,
  maxAttempts = 2
): Promise<SupabaseReadResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { reachable: false, exists: false, updatedAtMs: 0, errorMessage: 'Supabase not configured' };
  }

  const docId = getSupabaseModuleDocId(targetSchoolId, moduleId);
  const attempts = Math.max(1, maxAttempts);

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      // Fast metadata check for larger modules when local IndexedDB already has data
      if (
        knownUpdatedAtMs > 0 &&
        (moduleId === 'academic_ops' || moduleId === 'students_data' || moduleId === 'core_directory')
      ) {
        const metaRes = await client
          .from('mmps_erp_modules')
          .select('updated_at_ms')
          .eq('doc_id', docId)
          .maybeSingle();

        if (metaRes.error) {
          if (attempt < attempts && isTransientSupabaseNetworkError(metaRes.error.message)) {
            await waitMs(400 * attempt);
            continue;
          }
          return {
            reachable: false,
            exists: false,
            updatedAtMs: 0,
            errorMessage: metaRes.error.message,
          };
        }
        if (!metaRes.data) {
          return { reachable: true, exists: false, updatedAtMs: 0 };
        }
        const remoteTs = Number(metaRes.data.updated_at_ms || 0);
        if (remoteTs > 0 && remoteTs === knownUpdatedAtMs) {
          return {
            reachable: true,
            exists: true,
            unchanged: true,
            updatedAtMs: remoteTs,
          };
        }
      }

      const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
      const attPrefix = getAttendanceShardPrefix(cleanSchool, SCHOOL_ID);

      const mainQuery = client
        .from('mmps_erp_modules')
        .select('payload, updated_at_ms')
        .eq('doc_id', docId)
        .maybeSingle();

      const shardQuery =
        moduleId === 'academic_ops'
          ? client
              .from('mmps_erp_modules')
              .select('doc_id, payload, updated_at_ms')
              .like('doc_id', `${attPrefix}%`)
          : Promise.resolve({ data: null, error: null });

      const [{ data, error }, shardRes] = await Promise.all([mainQuery, shardQuery]);

      if (error) {
        if (attempt < attempts && isTransientSupabaseNetworkError(error.message)) {
          await waitMs(450 * attempt);
          continue;
        }
        return {
          reachable: false,
          exists: false,
          updatedAtMs: 0,
          errorMessage: error.message,
        };
      }

      if (!data || !data.payload || typeof data.payload !== 'object') {
        return { reachable: true, exists: false, updatedAtMs: 0 };
      }

      let payloadObj = data.payload as Record<string, unknown>;
      let updatedAtMs = Number(data.updated_at_ms || 1);

      if (moduleId === 'academic_ops') {
        if (shardRes.error && payloadObj._attendanceSharded) {
          if (attempt < attempts && isTransientSupabaseNetworkError(shardRes.error.message)) {
            await waitMs(450 * attempt);
            continue;
          }
          return {
            reachable: false,
            exists: false,
            updatedAtMs: 0,
            errorMessage: shardRes.error.message || 'Attendance shards failed to load',
          };
        }

        if (!shardRes.error && Array.isArray(shardRes.data)) {
          const unpackedShardRows = [];
          const remoteMonths = new Set<string>();
          for (const row of shardRes.data as Array<{
            doc_id?: string;
            payload?: unknown;
            updated_at_ms?: number;
          }>) {
            if (!row?.payload || !isCompactAttendanceMonthShard(row.payload)) continue;
            const monthKey = row.payload.month;
            remoteMonths.add(monthKey);
            lastSyncedAttShardHashByKey.set(
              `${cleanSchool}__${monthKey}`,
              JSON.stringify(row.payload)
            );
            const rowTs = Number(row.updated_at_ms || 0);
            if (rowTs > updatedAtMs) updatedAtMs = rowTs;
            const rows = unpackAttendanceMonthShard(row.payload);
            for (const rec of rows) unpackedShardRows.push(rec);
          }

          if (remoteMonths.size > 0) {
            knownRemoteAttMonthsBySchool.set(cleanSchool, remoteMonths);
          }

          const legacyAtt = Array.isArray(payloadObj.studentAttendance)
            ? payloadObj.studentAttendance
            : [];
          if (unpackedShardRows.length > 0 || payloadObj._attendanceSharded) {
            const mergedAtt = mergeShardedAndLegacyAttendance(unpackedShardRows, legacyAtt);
            const { _attendanceSharded: _s, _attendanceMonths: _m, ...restPayload } = payloadObj;
            payloadObj = {
              ...restPayload,
              studentAttendance: mergedAtt,
            };
          }
        }
      }

      // Transparently rehydrate any sharded inline photo blobs (`__mmps_blob__:...`) back to data URIs
      payloadObj = await rehydrateInlineBlobsFromSupabaseMedia(client, payloadObj);

      return {
        reachable: true,
        exists: true,
        data: payloadObj,
        serializedJson: JSON.stringify(payloadObj),
        updatedAtMs,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (attempt < attempts && isTransientSupabaseNetworkError(msg)) {
        await waitMs(450 * attempt);
        continue;
      }
      return {
        reachable: false,
        exists: false,
        updatedAtMs: 0,
        errorMessage: msg,
      };
    }
  }

  return { reachable: false, exists: false, updatedAtMs: 0, errorMessage: 'Network retry exhausted' };
}

/**
 * Ultra-fast (~40 byte) remote version check so a stale device NEVER overwrites
 * a newer Cloud write made by another computer, phone, or teacher portal.
 */
export async function readModuleTimestampFromSupabase(
  targetSchoolId: string,
  moduleId: ModuleId
): Promise<number | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const docId = getSupabaseModuleDocId(targetSchoolId, moduleId);
  try {
    const { data, error } = await client
      .from('mmps_erp_modules')
      .select('updated_at_ms')
      .eq('doc_id', docId)
      .maybeSingle();
    if (error || !data) return null;
    const ts = Number(data.updated_at_ms || 0);
    return Number.isFinite(ts) && ts > 0 ? ts : null;
  } catch {
    return null;
  }
}

const KEEPALIVE_MAX_UTF8_BYTES = 58_000;
const supabaseUtf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

function getBodyUtf8Bytes(str: string): number {
  return supabaseUtf8Encoder ? supabaseUtf8Encoder.encode(str).length : str.length * 3;
}

/**
 * Crash-proof keepalive REST upsert for compact rows (<= 58 KB).
 * Guarantees the browser / Android WebView OS delivers the write to Supabase even if the user
 * closes the tab or swipes away the mobile APK 50ms after clicking Save!
 */
async function tryKeepaliveModuleUpsert(row: {
  doc_id: string;
  school_id: string;
  module_id: string;
  payload: unknown;
  updated_at_ms: number;
  updated_at: string;
}): Promise<{ handled: boolean; ok: boolean; errorMessage?: string }> {
  if (typeof fetch === 'undefined') return { handled: false, ok: false };
  try {
    const body = JSON.stringify(row);
    if (getBodyUtf8Bytes(body) > KEEPALIVE_MAX_UTF8_BYTES) {
      return { handled: false, ok: false };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SUPABASE_WRITE_TIMEOUT_MS);
    try {
      const resp = await fetch(
        `${SUPABASE_URL}/rest/v1/mmps_erp_modules?on_conflict=doc_id`,
        {
          method: 'POST',
          keepalive: true,
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body,
        }
      );
      if (resp.ok) {
        return { handled: true, ok: true };
      }
      const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
      return { handled: true, ok: false, errorMessage: errText || `HTTP ${resp.status}` };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Fall back to standard Supabase client if browser rejects keepalive
    return { handled: false, ok: false };
  }
}

async function upsertModuleRowWithRetry(
  client: SupabaseClient,
  row: {
    doc_id: string;
    school_id: string;
    module_id: string;
    payload: unknown;
    updated_at_ms: number;
    updated_at: string;
  },
  maxAttempts = 3
): Promise<{ ok: boolean; isOfflineError?: boolean; errorMessage?: string }> {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const ka = await tryKeepaliveModuleUpsert(row);
      if (ka.handled) {
        if (ka.ok) return { ok: true };
        const isTransient = isTransientSupabaseNetworkError(ka.errorMessage);
        if (
          attempt < maxAttempts &&
          isTransient &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          await waitMs(800 * attempt + Math.floor(Math.random() * 250));
          continue;
        }
        return {
          ok: false,
          isOfflineError: (typeof navigator !== 'undefined' && !navigator.onLine) || isTransient,
          errorMessage: ka.errorMessage,
        };
      }

      const { error } = await client
        .from('mmps_erp_modules')
        .upsert(row, { onConflict: 'doc_id' });

      if (error) {
        const isTransient = isTransientSupabaseNetworkError(error.message);
        if (
          attempt < maxAttempts &&
          isTransient &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          await waitMs(1000 * attempt + Math.floor(Math.random() * 300));
          continue;
        }
        return {
          ok: false,
          isOfflineError: (typeof navigator !== 'undefined' && !navigator.onLine) || isTransient,
          errorMessage: error.message,
        };
      }

      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = isTransientSupabaseNetworkError(msg);
      if (
        attempt < maxAttempts &&
        isTransient &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        await waitMs(1000 * attempt + Math.floor(Math.random() * 300));
        continue;
      }
      return {
        ok: false,
        isOfflineError: (typeof navigator !== 'undefined' && !navigator.onLine) || isTransient,
        errorMessage: msg,
      };
    }
  }

  return {
    ok: false,
    isOfflineError: true,
    errorMessage: 'Network retry exhausted',
  };
}

export async function writeModuleToSupabase(
  targetSchoolId: string,
  moduleId: ModuleId,
  serializedJson: string,
  updatedAtMs: number
): Promise<SupabaseWriteResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, updatedAtMs, errorMessage: 'Supabase not configured' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      updatedAtMs,
      isOfflineError: true,
      errorMessage: 'Browser is offline',
    };
  }

  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const docId = getSupabaseModuleDocId(cleanSchool, moduleId);

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(serializedJson) as Record<string, unknown>;
  } catch (err) {
    return {
      ok: false,
      updatedAtMs,
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }

  // HIGH-SPEED DELTA SHARDING FOR academic_ops:
  // Separates huge studentAttendance (3.4+ MB raw) into compact monthly shards (~20-130 KB each).
  // Only the modified month shard(s) + slim ~290 KB web_academic_ops are uploaded -> <1s saves on mobile!
  let payloadToWrite: Record<string, unknown> = payload;
  if (moduleId === 'academic_ops' && Array.isArray(payload.studentAttendance)) {
    const shards = packAttendanceByMonth(payload.studentAttendance);
    const knownMonths = knownRemoteAttMonthsBySchool.get(cleanSchool) || new Set<string>();

    // ANTI-WIPE SAFETY GUARD:
    // If remote shards are known to exist (e.g., 6 historical months) but the outgoing payload
    // somehow has 0 attendance rows (e.g., race/stale state), NEVER overwrite existing remote shards with empty rows!
    const allMonthKeys =
      shards.size === 0 && knownMonths.size > 0
        ? new Set<string>()
        : new Set<string>(shards.keys());

    const dirtyShards: Array<{
      monthKey: string;
      shardDocId: string;
      shard: CompactAttendanceMonthShard;
      serialized: string;
    }> = [];

    for (const monthKey of allMonthKeys) {
      const shard = shards.get(monthKey);
      if (!shard) continue;
      const serialized = JSON.stringify(shard);
      const cacheKey = `${cleanSchool}__${monthKey}`;
      if (lastSyncedAttShardHashByKey.get(cacheKey) !== serialized) {
        dirtyShards.push({
          monthKey,
          shardDocId: getAttendanceShardDocId(cleanSchool, SCHOOL_ID, monthKey),
          shard,
          serialized,
        });
      }
    }

    // Write ALL changed monthly shards FIRST (atomic guarantee: never strip main doc unless shards succeeded!)
    if (dirtyShards.length > 0) {
      const nowIso = new Date().toISOString();
      const shardResults = await Promise.all(
        dirtyShards.map((item) =>
          upsertModuleRowWithRetry(
            client,
            {
              doc_id: item.shardDocId,
              school_id: cleanSchool,
              module_id: item.shardDocId,
              payload: item.shard,
              updated_at_ms: updatedAtMs,
              updated_at: nowIso,
            },
            2
          )
        )
      );

      const failedShard = shardResults.find((r) => !r.ok);
      if (failedShard) {
        return {
          ok: false,
          updatedAtMs,
          isOfflineError: failedShard.isOfflineError,
          errorMessage: failedShard.errorMessage || 'Attendance month shard upload failed',
        };
      }

      // Record successfully committed shard hashes
      const nextKnown = new Set<string>(knownMonths);
      for (const item of dirtyShards) {
        lastSyncedAttShardHashByKey.set(`${cleanSchool}__${item.monthKey}`, item.serialized);
        nextKnown.add(item.monthKey);
      }
      knownRemoteAttMonthsBySchool.set(cleanSchool, nextKnown);
    }

    const preservedMonths = Array.from(new Set([...knownMonths, ...shards.keys()])).sort();
    // Strip bulky studentAttendance from web_academic_ops (now ~290 KB instead of 4.03 MB!)
    payloadToWrite = {
      ...payload,
      studentAttendance: [],
      _attendanceSharded: true,
      _attendanceMonths: preservedMonths,
    };
  }

  // HIGH-SPEED INLINE PHOTO SHARDING:
  // Offloads bulky base64 photos (`data:image/...`) from `web_students_data` (1.74 MB -> ~340 KB)
  // and `web_core_directory` (532 KB -> ~95 KB) into `mmps_erp_media` ONCE per unique image hash,
  // eliminating Supabase Postgres 57014 statement timeouts & slashing cellular upload sizes by ~5x!
  payloadToWrite = await offloadInlineBlobsToSupabaseMedia(client, cleanSchool, payloadToWrite);

  const mainRes = await upsertModuleRowWithRetry(
    client,
    {
      doc_id: docId,
      school_id: cleanSchool,
      module_id: moduleId,
      payload: payloadToWrite,
      updated_at_ms: updatedAtMs,
      updated_at: new Date().toISOString(),
    },
    3
  );

  if (!mainRes.ok) {
    return {
      ok: false,
      updatedAtMs,
      isOfflineError: mainRes.isOfflineError,
      errorMessage: mainRes.errorMessage,
    };
  }

  return { ok: true, updatedAtMs };
}

export async function readAuxiliaryTimestampFromSupabase(docId: string): Promise<number | null> {
  const client = getSupabaseClient();
  if (!client || !docId) return null;
  try {
    const { data, error } = await client
      .from('mmps_erp_modules')
      .select('updated_at_ms')
      .eq('doc_id', docId)
      .maybeSingle();
    if (error || !data) return null;
    const ts = Number(data.updated_at_ms || 0);
    return Number.isFinite(ts) && ts > 0 ? ts : null;
  } catch {
    return null;
  }
}

export async function readAuxiliaryDocFromSupabaseWithStatus<T>(
  docId: string
): Promise<{ reachable: boolean; exists: boolean; data: T | null; updatedAtMs?: number }> {
  const client = getSupabaseClient();
  if (!client) return { reachable: false, exists: false, data: null };
  try {
    const { data, error } = await client
      .from('mmps_erp_modules')
      .select('payload, updated_at_ms')
      .eq('doc_id', docId)
      .maybeSingle();
    if (error) {
      return { reachable: false, exists: false, data: null };
    }
    if (!data || data.payload === undefined || data.payload === null) {
      return { reachable: true, exists: false, data: null };
    }
    const ts = Number(data.updated_at_ms || 0);
    const hydratedPayload = await rehydrateInlineBlobsFromSupabaseMedia(client, data.payload);
    return {
      reachable: true,
      exists: true,
      data: hydratedPayload as T,
      updatedAtMs: Number.isFinite(ts) && ts > 0 ? ts : undefined,
    };
  } catch {
    return { reachable: false, exists: false, data: null };
  }
}

export async function readAuxiliaryDocFromSupabase<T>(docId: string): Promise<T | null> {
  const res = await readAuxiliaryDocFromSupabaseWithStatus<T>(docId);
  return res.data;
}

export async function writeAuxiliaryDocToSupabase(
  docId: string,
  targetSchoolId: string,
  payload: unknown,
  updatedAtMs: number
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;

  // Offload duplicated inline base64 photos from universal/atomic ledgers & daily backups
  // (e.g. web_uledger_students_data 1.80 MB -> ~350 KB, web_ledger_students 1.65 MB -> ~340 KB)
  const compactPayload = await offloadInlineBlobsToSupabaseMedia(client, cleanSchool, payload);

  const row = {
    doc_id: docId,
    school_id: cleanSchool,
    module_id: docId,
    payload: compactPayload,
    updated_at_ms: updatedAtMs,
    updated_at: new Date().toISOString(),
  };

  const res = await upsertModuleRowWithRetry(client, row, 3);
  return res.ok;
}

export async function saveMediaToSupabase(mediaDoc: MediaDoc): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const { error } = await client.from('mmps_erp_media').upsert(
        {
          media_id: mediaDoc.mediaId,
          school_id: mediaDoc.schoolId || SCHOOL_ID,
          entity_type: mediaDoc.entityType || 'STUDENT',
          entity_key: mediaDoc.entityKey || '',
          data_uri: mediaDoc.dataUri,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'media_id' }
      );
      if (!error) return true;
      if (!isTransientSupabaseNetworkError(error.message) || attempt === maxAttempts) {
        return false;
      }
      await waitMs(attempt * 500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!isTransientSupabaseNetworkError(msg) || attempt === maxAttempts) {
        return false;
      }
      await waitMs(attempt * 500);
    }
  }
  return false;
}

export async function fetchMediaByIdFromSupabase(mediaId: string): Promise<MediaDoc | null> {
  const client = getSupabaseClient();
  if (!client || !mediaId) return null;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const { data, error } = await client
        .from('mmps_erp_media')
        .select('media_id, school_id, entity_type, entity_key, data_uri, updated_at')
        .eq('media_id', mediaId)
        .maybeSingle();

      if (error) {
        if (isTransientSupabaseNetworkError(error.message) && attempt < maxAttempts) {
          await waitMs(attempt * 400);
          continue;
        }
        return null;
      }
      if (!data?.media_id || !data?.data_uri) return null;
      return {
        mediaId: data.media_id,
        schoolId: data.school_id || SCHOOL_ID,
        entityType: (data.entity_type as MediaDoc['entityType']) || 'HOMEWORK_FILE',
        entityKey: data.entity_key || '',
        dataUri: data.data_uri,
        memberUids: [],
        updatedByUid: 'supabase',
        createdAt: data.updated_at || new Date().toISOString(),
        updatedAt: data.updated_at || new Date().toISOString(),
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (isTransientSupabaseNetworkError(msg) && attempt < maxAttempts) {
        await waitMs(attempt * 400);
        continue;
      }
      return null;
    }
  }
  return null;
}

export async function deleteMediaFromSupabase(mediaId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !mediaId) return false;
  try {
    const { error } = await client.from('mmps_erp_media').delete().eq('media_id', mediaId);
    return !error;
  } catch {
    return false;
  }
}

export async function loadMediaFromSupabase(
  targetSchoolId: string
): Promise<Record<string, MediaDoc>> {
  const client = getSupabaseClient();
  if (!client) return {};
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  try {
    const { data, error } = await client
      .from('mmps_erp_media')
      .select('media_id, school_id, entity_type, entity_key, data_uri, updated_at')
      .eq('school_id', cleanSchool)
      .neq('entity_type', 'HOMEWORK_FILE')
      .neq('entity_type', INLINE_BLOB_ENTITY_TYPE);

    if (error || !Array.isArray(data)) return {};
    const out: Record<string, MediaDoc> = {};
    for (const row of data) {
      if (!row?.media_id || !row?.data_uri) continue;
      out[row.media_id] = {
        mediaId: row.media_id,
        schoolId: row.school_id || cleanSchool,
        entityType: (row.entity_type as MediaDoc['entityType']) || 'STUDENT',
        entityKey: row.entity_key || '',
        dataUri: row.data_uri,
        memberUids: [],
        updatedByUid: 'supabase',
        createdAt: row.updated_at || new Date().toISOString(),
        updatedAt: row.updated_at || new Date().toISOString(),
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function subscribeSupabaseModules(
  targetSchoolId: string,
  onModuleRow: (row: {
    moduleId: ModuleId;
    payload: Record<string, unknown>;
    updatedAtMs: number;
  }) => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const validModuleIds = new Set<string>([
    'core_directory',
    'students_data',
    'finance_data',
    'academic_ops',
    'access_control',
  ]);

  const channel = client
    .channel(`mmps_erp_live_${cleanSchool}_${Math.random().toString(36).slice(2, 7)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'mmps_erp_modules',
        filter: `school_id=eq.${cleanSchool}`,
      },
      (change) => {
        const nextRow = change.new as {
          module_id?: string;
          payload?: Record<string, unknown>;
          updated_at_ms?: number | string;
        } | null;
        if (!nextRow?.module_id || !validModuleIds.has(nextRow.module_id)) return;
        if (!nextRow.payload || typeof nextRow.payload !== 'object') return;
        void rehydrateInlineBlobsFromSupabaseMedia(client, nextRow.payload)
          .then((hydrated) => {
            onModuleRow({
              moduleId: nextRow.module_id as ModuleId,
              payload: hydrated,
              updatedAtMs: Number(nextRow.updated_at_ms || Date.now()),
            });
          })
          .catch(() => {
            onModuleRow({
              moduleId: nextRow.module_id as ModuleId,
              payload: nextRow.payload!,
              updatedAtMs: Number(nextRow.updated_at_ms || Date.now()),
            });
          });
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
