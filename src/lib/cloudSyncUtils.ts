import { doc, getDoc, getDocFromServer, setDoc, DocumentSnapshot } from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirestoreQuotaError,
  isFirestoreQuotaExhausted,
  OperationType,
  SCHOOL_ID,
} from './firebase';
import { ModuleId } from '../types/erp';
import {
  isSupabaseEnabled,
  readModuleFromSupabase,
  writeModuleToSupabase,
} from './supabaseClient';

// Firestore hard limit is 1,048,576 bytes per document (including field names & overhead).
// Keep each UTF-8 chunk <= 650,000 bytes so Hindi Devanagari (3 bytes/char) + metadata NEVER exceed 1 MiB.
const MAX_CHUNK_UTF8_BYTES = 650_000;

const utf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

export function getUtf8ByteLength(str: string): number {
  if (utf8Encoder) {
    return utf8Encoder.encode(str).length;
  }
  return str.length * 3;
}

/**
 * Splits a JSON string into chunks where EVERY chunk is strictly <= MAX_CHUNK_UTF8_BYTES in UTF-8 bytes
 * and never splits surrogate pairs.
 */
export function splitJsonIntoByteChunks(serializedJson: string): string[] {
  if (getUtf8ByteLength(serializedJson) <= MAX_CHUNK_UTF8_BYTES) {
    return [serializedJson];
  }

  const chunks: string[] = [];
  let start = 0;
  const totalLen = serializedJson.length;

  while (start < totalLen) {
    // Estimate char count conservatively, then binary-refine if needed
    let end = Math.min(totalLen, start + Math.floor(MAX_CHUNK_UTF8_BYTES / 2));
    // Expand while under limit
    while (end < totalLen && getUtf8ByteLength(serializedJson.slice(start, end)) < MAX_CHUNK_UTF8_BYTES * 0.9) {
      const nextEnd = Math.min(totalLen, end + 60_000);
      if (getUtf8ByteLength(serializedJson.slice(start, nextEnd)) <= MAX_CHUNK_UTF8_BYTES) {
        end = nextEnd;
      } else {
        break;
      }
    }
    // Shrink if over limit
    while (end > start + 1 && getUtf8ByteLength(serializedJson.slice(start, end)) > MAX_CHUNK_UTF8_BYTES) {
      end = Math.max(start + 1, end - 20_000);
    }
    // Avoid splitting a UTF-16 surrogate pair
    if (end < totalLen) {
      const prevCode = serializedJson.charCodeAt(end - 1);
      if (prevCode >= 0xd800 && prevCode <= 0xdbff) {
        end -= 1;
      }
    }
    chunks.push(serializedJson.slice(start, end));
    start = end;
  }

  return chunks;
}

export function getWebCloudDocId(targetSchoolId: string, moduleId: ModuleId): string {
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleanSchool === SCHOOL_ID ? `web_${moduleId}` : `web_${cleanSchool}_${moduleId}`;
}

export interface FirestoreWriteResult {
  ok: boolean;
  updatedAtMs: number;
  chunkCount: number;
  provider?: 'supabase' | 'firestore' | 'firestore_failover';
  isQuotaError?: boolean;
  isOfflineError?: boolean;
  errorMessage?: string;
}

export interface FirestoreReadResult {
  reachable: boolean;
  exists: boolean;
  unchanged?: boolean;
  provider?: 'supabase' | 'firestore' | 'firestore_failover';
  data?: Record<string, unknown>;
  serializedJson?: string;
  updatedAtMs: number;
  errorMessage?: string;
  isQuotaError?: boolean;
}

const SUPABASE_CATCHUP_KEY = 'mmps_supabase_catchup_v1';

function readSupabaseCatchupMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SUPABASE_CATCHUP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeSupabaseCatchupMap(map: Record<string, number>): void {
  try {
    if (Object.keys(map).length === 0) {
      localStorage.removeItem(SUPABASE_CATCHUP_KEY);
    } else {
      localStorage.setItem(SUPABASE_CATCHUP_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota
  }
}

export function markSupabaseCatchupNeeded(
  targetSchoolId: string,
  moduleId: ModuleId,
  updatedAtMs: number
): void {
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const key = `${cleanSchool}__${moduleId}`;
  const map = readSupabaseCatchupMap();
  map[key] = Math.max(map[key] || 0, updatedAtMs);
  writeSupabaseCatchupMap(map);
}

export function clearSupabaseCatchupNeeded(targetSchoolId: string, moduleId: ModuleId): void {
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const key = `${cleanSchool}__${moduleId}`;
  const map = readSupabaseCatchupMap();
  if (key in map) {
    delete map[key];
    writeSupabaseCatchupMap(map);
  }
}

export function getSupabaseCatchupTs(targetSchoolId: string, moduleId: ModuleId): number {
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const map = readSupabaseCatchupMap();
  return Number(map[`${cleanSchool}__${moduleId}`] || 0);
}

export function getSupabaseCatchupModulesForSchool(targetSchoolId: string): ModuleId[] {
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const prefix = `${cleanSchool}__`;
  const map = readSupabaseCatchupMap();
  const valid: ModuleId[] = [
    'core_directory',
    'students_data',
    'finance_data',
    'academic_ops',
    'access_control',
  ];
  return valid.filter((mId) => Number(map[`${prefix}${mId}`] || 0) > 0);
}

export function isNetworkOfflineError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  const code = ((error as { code?: string } | null)?.code || '').toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('failed to get document because the client is offline') ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('cloud_write_timeout') ||
    msg.includes('timed out')
  );
}

/**
 * Awaited, byte-safe, multi-chunk Firestore write for a school module.
 * Never silently swallows errors; returns structured success/failure so UI stays 100% honest.
 */
function withWriteTimeout<T>(promise: Promise<T>, ms = 18000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('CLOUD_WRITE_TIMEOUT: Cloud write timed out on slow network.'));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function withReadTimeout<T>(promise: Promise<T>, ms = 8000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('READ_NETWORK_TIMEOUT: Cloud read timed out.'));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function writeModuleToFirestoreInternal(
  targetSchoolId: string,
  moduleId: ModuleId,
  serializedJson: string,
  updatedAtMs: number,
  providerTag: 'firestore' | 'firestore_failover' = 'firestore'
): Promise<FirestoreWriteResult> {
  const cloudDocId = getWebCloudDocId(targetSchoolId, moduleId);
  const basePath = `schools/${SCHOOL_ID}/sync_modules/${cloudDocId}`;
  const chunks = splitJsonIntoByteChunks(serializedJson);
  const revisionId = `${updatedAtMs}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    // Write tail chunks FIRST so listeners on the main doc never observe a partial write
    if (chunks.length > 1) {
      await withWriteTimeout(
        Promise.all(
          chunks.slice(1).map((chunkStr, idx) => {
            const chunkIndex = idx + 1;
            const chunkDocId = `${cloudDocId}__p${chunkIndex}`;
            return setDoc(
              doc(db, 'schools', SCHOOL_ID, 'sync_modules', chunkDocId),
              {
                schoolId: SCHOOL_ID,
                moduleId: chunkDocId,
                payloadJson: chunkStr,
                chunkIndex,
                chunkCount: chunks.length,
                revisionId,
                updatedAtMs,
                updatedByUid: targetSchoolId,
              },
              { merge: true }
            );
          })
        ),
        20_000
      );
    }

    // Write manifest + chunk 0 as the atomic commit point
    await withWriteTimeout(
      setDoc(
        doc(db, 'schools', SCHOOL_ID, 'sync_modules', cloudDocId),
        {
          schoolId: SCHOOL_ID,
          moduleId: cloudDocId,
          payloadJson: chunks[0],
          chunkIndex: 0,
          chunkCount: chunks.length,
          revisionId,
          updatedAtMs,
          updatedByUid: targetSchoolId,
        },
        { merge: true }
      ),
      18_000
    );

    return {
      ok: true,
      updatedAtMs,
      chunkCount: chunks.length,
      provider: providerTag,
    };
  } catch (err) {
    const info = handleFirestoreError(err, OperationType.WRITE, basePath, false);
    const quotaErr = Boolean(info.isQuotaError) || isFirestoreQuotaError(err);
    const offlineErr = isNetworkOfflineError(err) || (typeof navigator !== 'undefined' && !navigator.onLine);
    return {
      ok: false,
      updatedAtMs,
      chunkCount: chunks.length,
      provider: providerTag,
      isQuotaError: quotaErr,
      isOfflineError: offlineErr,
      errorMessage: info.error,
    };
  }
}

export async function writeModuleToFirestore(
  targetSchoolId: string,
  moduleId: ModuleId,
  serializedJson: string,
  updatedAtMs: number
): Promise<FirestoreWriteResult> {
  if (isSupabaseEnabled()) {
    const supaRes = await writeModuleToSupabase(targetSchoolId, moduleId, serializedJson, updatedAtMs);
    if (supaRes.ok) {
      clearSupabaseCatchupNeeded(targetSchoolId, moduleId);
      return {
        ok: true,
        updatedAtMs: supaRes.updatedAtMs,
        chunkCount: 1,
        provider: 'supabase',
      };
    }

    // DUAL-CLOUD AUTOMATIC FAILOVER (Quota-Safe):
    // Only fail over to Firebase Firestore for compact modules (<= 550 KB) when Firestore daily quota is healthy.
    // Multi-MB modules (e.g. 4 MB academic_ops) must NEVER dump 7+ chunks (4,000+ write units) into Firestore failover;
    // instead report a retryable network error so Supabase retries automatically without pausing cloud sync.
    const browserOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    const payloadBytes = getUtf8ByteLength(serializedJson);
    const allowFirestoreFailover =
      browserOnline && !isFirestoreQuotaExhausted() && payloadBytes <= 650_000;

    if (allowFirestoreFailover) {
      const fbRes = await writeModuleToFirestoreInternal(
        targetSchoolId,
        moduleId,
        serializedJson,
        updatedAtMs,
        'firestore_failover'
      );
      if (fbRes.ok) {
        markSupabaseCatchupNeeded(targetSchoolId, moduleId, updatedAtMs);
        return fbRes;
      }
      // Supabase is primary (no Firebase quota cap): never freeze Supabase retries with isQuotaError=true!
      return {
        ok: false,
        updatedAtMs: supaRes.updatedAtMs,
        chunkCount: fbRes.chunkCount,
        provider: 'supabase',
        isQuotaError: false,
        isOfflineError: Boolean(supaRes.isOfflineError || fbRes.isOfflineError || !browserOnline),
        errorMessage: supaRes.errorMessage || fbRes.errorMessage,
      };
    }

    return {
      ok: false,
      updatedAtMs: supaRes.updatedAtMs,
      chunkCount: 1,
      provider: 'supabase',
      isQuotaError: false,
      isOfflineError: Boolean(supaRes.isOfflineError || !browserOnline),
      errorMessage: supaRes.errorMessage || 'Network timeout while uploading to Cloud',
    };
  }

  return writeModuleToFirestoreInternal(targetSchoolId, moduleId, serializedJson, updatedAtMs, 'firestore');
}

/**
 * Reassembles a single or multi-chunk Firestore module document snapshot.
 */
export async function reassembleModuleSnapshot(
  snap: DocumentSnapshot,
  targetSchoolId: string,
  moduleId: ModuleId,
  preferServer = false
): Promise<{
  data: Record<string, unknown>;
  serializedJson: string;
  updatedAtMs: number;
} | null> {
  if (!snap.exists()) return null;
  const raw = snap.data() as {
    payloadJson?: string;
    chunkCount?: number;
    revisionId?: string;
    updatedAtMs?: number;
  };
  if (typeof raw?.payloadJson !== 'string' || !raw.payloadJson) {
    return null;
  }

  // Legacy cloud documents written before updatedAtMs existed get timestamp = 1 (older than any new edit, newer than empty = 0)
  const updatedAtMs =
    typeof raw.updatedAtMs === 'number' && Number.isFinite(raw.updatedAtMs) && raw.updatedAtMs > 0
      ? raw.updatedAtMs
      : 1;

  const chunkCount = typeof raw.chunkCount === 'number' && raw.chunkCount > 1 ? raw.chunkCount : 1;
  let fullJson = raw.payloadJson;

  if (chunkCount > 1) {
    const cloudDocId = getWebCloudDocId(targetSchoolId, moduleId);
    const parts: string[] = [raw.payloadJson];
    const chunkSnaps = await withReadTimeout(
      Promise.all(
        Array.from({ length: chunkCount - 1 }, (_, idx) => {
          const chunkRef = doc(db, 'schools', SCHOOL_ID, 'sync_modules', `${cloudDocId}__p${idx + 1}`);
          return preferServer
            ? withReadTimeout(getDocFromServer(chunkRef), 6000).catch(() =>
                withReadTimeout(getDoc(chunkRef), 5000)
              )
            : withReadTimeout(getDoc(chunkRef), 5000);
        })
      ),
      12_000
    );

    for (const cSnap of chunkSnaps) {
      if (!cSnap.exists()) return null;
      const cRaw = cSnap.data() as { payloadJson?: string; revisionId?: string };
      if (typeof cRaw?.payloadJson !== 'string') return null;
      if (raw.revisionId && cRaw.revisionId && cRaw.revisionId !== raw.revisionId) {
        // Concurrent write still finishing — wait for next snapshot rather than parsing mismatched chunks
        return null;
      }
      parts.push(cRaw.payloadJson);
    }
    fullJson = parts.join('');
  }

  try {
    const parsed = JSON.parse(fullJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      data: parsed,
      serializedJson: fullJson,
      updatedAtMs,
    };
  } catch {
    return null;
  }
}

/**
 * Reads the authoritative Cloud module document (Supabase primary with automatic Firebase Firestore failover).
 */
export async function readModuleFromFirestore(
  targetSchoolId: string,
  moduleId: ModuleId,
  preferServer = true,
  knownUpdatedAtMs = 0,
  fastMode = false
): Promise<FirestoreReadResult> {
  if (isSupabaseEnabled()) {
    const supaRes = await readModuleFromSupabase(
      targetSchoolId,
      moduleId,
      knownUpdatedAtMs,
      fastMode ? 1 : 2
    );

    if (supaRes.reachable && supaRes.exists) {
      // Cross-device Dual-Cloud Split-Brain Protection:
      // ONLY heal Supabase from Firestore failover when THIS device previously failed over to Firestore
      // (pendingCatchupTs > supaRes.updatedAtMs). NEVER let an unrelated stale Firestore doc blindly
      // overwrite Supabase! And even during catchup, union-merge every ID-keyed collection so zero
      // Supabase records can ever be dropped.
      const pendingCatchupTs = getSupabaseCatchupTs(targetSchoolId, moduleId);
      const shouldCheckFailoverCloud =
        pendingCatchupTs > 0 && supaRes.updatedAtMs < pendingCatchupTs;
      if (shouldCheckFailoverCloud) {
        const fbNewer = await readModuleFromFirestoreInternal(
          targetSchoolId,
          moduleId,
          true,
          supaRes.updatedAtMs,
          fastMode ? 3500 : 4500
        );
        if (
          fbNewer.exists &&
          !fbNewer.unchanged &&
          fbNewer.data &&
          fbNewer.updatedAtMs > supaRes.updatedAtMs
        ) {
          // Non-shrinking union merge between Supabase and Firestore failover doc
          const supaData = supaRes.data || {};
          const fbData = fbNewer.data;
          const mergedFailover: Record<string, unknown> = { ...supaData, ...fbData };
          for (const key of new Set([...Object.keys(supaData), ...Object.keys(fbData)])) {
            const sVal = supaData[key];
            const fVal = fbData[key];
            if (Array.isArray(sVal) && Array.isArray(fVal)) {
              const byKey = new Map<string, unknown>();
              const order: string[] = [];
              const getRecKey = (item: unknown, idx: number): string => {
                if (item && typeof item === 'object') {
                  const rec = item as Record<string, unknown>;
                  if (typeof rec.id === 'string' && rec.id.trim()) return rec.id.trim();
                  if (typeof rec.role === 'string' && rec.role.trim()) return rec.role.trim();
                  if (typeof rec.studentId === 'string' && typeof rec.date === 'string') {
                    return `${rec.studentId}__${rec.date}`;
                  }
                  if (typeof rec.teacherId === 'string' && typeof rec.date === 'string') {
                    return `${rec.teacherId}__${rec.date}`;
                  }
                }
                return `__idx_${idx}`;
              };
              sVal.forEach((item, idx) => {
                const k = getRecKey(item, idx);
                if (!byKey.has(k)) order.push(k);
                byKey.set(k, item);
              });
              fVal.forEach((item, idx) => {
                const k = getRecKey(item, idx);
                if (!byKey.has(k)) order.push(k);
                byKey.set(k, item);
              });
              mergedFailover[key] = order.map((k) => byKey.get(k));
            }
          }
          const mergedJson = JSON.stringify(mergedFailover);
          const mergedTs = Math.max(fbNewer.updatedAtMs, supaRes.updatedAtMs + 1);
          void writeModuleToSupabase(
            targetSchoolId,
            moduleId,
            mergedJson,
            mergedTs
          ).then((r) => {
            if (r.ok) clearSupabaseCatchupNeeded(targetSchoolId, moduleId);
          });
          return {
            reachable: true,
            exists: true,
            data: mergedFailover,
            serializedJson: mergedJson,
            updatedAtMs: mergedTs,
            provider: 'firestore_failover',
          };
        }
      }
      if (pendingCatchupTs > 0 && supaRes.updatedAtMs >= pendingCatchupTs) {
        clearSupabaseCatchupNeeded(targetSchoolId, moduleId);
      }

      return {
        reachable: true,
        exists: true,
        unchanged: supaRes.unchanged,
        provider: 'supabase',
        data: supaRes.data,
        serializedJson: supaRes.serializedJson,
        updatedAtMs: supaRes.updatedAtMs,
      };
    }

    // If Supabase is reachable and empty (first-time setup), automatically migrate existing data from Firebase Firestore once!
    if (supaRes.reachable && !supaRes.exists) {
      const fbFallback = await readModuleFromFirestoreInternal(
        targetSchoolId,
        moduleId,
        preferServer,
        0,
        fastMode ? 4000 : 6000
      );
      if (fbFallback.exists && fbFallback.serializedJson) {
        const migrateTs = Math.max(fbFallback.updatedAtMs, Date.now());
        void writeModuleToSupabase(targetSchoolId, moduleId, fbFallback.serializedJson, migrateTs);
        return {
          ...fbFallback,
          provider: 'firestore_failover',
          updatedAtMs: migrateTs,
        };
      }
      return {
        ...supaRes,
        provider: 'supabase',
      };
    }

    // DUAL-CLOUD READ FAILOVER:
    // Supabase timed out or was unreachable — automatically read from Firebase Firestore Backup Cloud
    // instead of declaring the entire app offline!
    const browserOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    if (browserOnline) {
      const fbBackup = await readModuleFromFirestoreInternal(
        targetSchoolId,
        moduleId,
        preferServer,
        knownUpdatedAtMs,
        fastMode ? 4500 : 7500
      );
      if (fbBackup.reachable) {
        return {
          ...fbBackup,
          provider: 'firestore_failover',
        };
      }
    }

    return {
      reachable: false,
      exists: false,
      provider: 'supabase',
      updatedAtMs: 0,
      errorMessage: supaRes.errorMessage,
    };
  }

  return readModuleFromFirestoreInternal(
    targetSchoolId,
    moduleId,
    preferServer,
    knownUpdatedAtMs,
    fastMode ? 4500 : 7500
  );
}

async function readModuleFromFirestoreInternal(
  targetSchoolId: string,
  moduleId: ModuleId,
  preferServer = true,
  knownUpdatedAtMs = 0,
  timeoutMs = 6000
): Promise<FirestoreReadResult> {
  const cloudDocId = getWebCloudDocId(targetSchoolId, moduleId);
  const path = `schools/${SCHOOL_ID}/sync_modules/${cloudDocId}`;
  const docRef = doc(db, 'schools', SCHOOL_ID, 'sync_modules', cloudDocId);

  try {
    let snap: DocumentSnapshot;
    if (preferServer) {
      try {
        snap = await withReadTimeout(getDocFromServer(docRef), timeoutMs);
      } catch (serverErr) {
        const errMsg = serverErr instanceof Error ? serverErr.message : String(serverErr);
        if (
          errMsg.includes('READ_NETWORK_TIMEOUT') ||
          isNetworkOfflineError(serverErr) ||
          isFirestoreQuotaError(serverErr)
        ) {
          return {
            reachable: false,
            exists: false,
            updatedAtMs: 0,
            errorMessage: errMsg,
            isQuotaError: isFirestoreQuotaError(serverErr),
          };
        }
        snap = await withReadTimeout(getDoc(docRef), 4000);
      }
    } else {
      snap = await withReadTimeout(getDoc(docRef), timeoutMs);
    }

    if (!snap.exists()) {
      return {
        reachable: true,
        exists: false,
        updatedAtMs: 0,
      };
    }

    // Quota-saver fast path: if multi-chunk manifest updatedAtMs already matches local IndexedDB,
    // skip reading all tail chunks (__p1..__pN), saving up to 7 Firestore reads per page load!
    const rawMeta = snap.data() as { chunkCount?: number; updatedAtMs?: number };
    const remoteTs =
      typeof rawMeta?.updatedAtMs === 'number' && Number.isFinite(rawMeta.updatedAtMs) && rawMeta.updatedAtMs > 0
        ? rawMeta.updatedAtMs
        : 1;
    if (
      knownUpdatedAtMs > 0 &&
      remoteTs === knownUpdatedAtMs &&
      typeof rawMeta?.chunkCount === 'number' &&
      rawMeta.chunkCount > 1
    ) {
      return {
        reachable: true,
        exists: true,
        unchanged: true,
        updatedAtMs: remoteTs,
      };
    }

    const assembled = await reassembleModuleSnapshot(snap, targetSchoolId, moduleId, preferServer);
    if (!assembled) {
      return {
        reachable: true,
        exists: false,
        updatedAtMs: 0,
      };
    }

    return {
      reachable: true,
      exists: true,
      data: assembled.data,
      serializedJson: assembled.serializedJson,
      updatedAtMs: assembled.updatedAtMs,
    };
  } catch (err) {
    const info = handleFirestoreError(err, OperationType.GET, path, false);
    return {
      reachable: false,
      exists: false,
      updatedAtMs: 0,
      errorMessage: info.error,
      isQuotaError: Boolean(info.isQuotaError) || isFirestoreQuotaError(err),
    };
  }
}
