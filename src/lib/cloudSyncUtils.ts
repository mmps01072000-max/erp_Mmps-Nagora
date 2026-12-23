import { doc, getDoc, getDocFromServer, setDoc, DocumentSnapshot } from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirestoreQuotaError,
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
  isQuotaError?: boolean;
  isOfflineError?: boolean;
  errorMessage?: string;
}

export interface FirestoreReadResult {
  reachable: boolean;
  exists: boolean;
  unchanged?: boolean;
  data?: Record<string, unknown>;
  serializedJson?: string;
  updatedAtMs: number;
  errorMessage?: string;
  isQuotaError?: boolean;
}

export function isNetworkOfflineError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  const code = ((error as { code?: string } | null)?.code || '').toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('failed to get document because the client is offline') ||
    msg.includes('network') ||
    msg.includes('unavailable')
  );
}

/**
 * Awaited, byte-safe, multi-chunk Firestore write for a school module.
 * Never silently swallows errors; returns structured success/failure so UI stays 100% honest.
 */
function withWriteTimeout<T>(promise: Promise<T>, ms = 12000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('WRITE_QUOTA_BACKOFF_TIMEOUT: Cloud write timed out (likely daily write quota reached).'));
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

function withReadTimeout<T>(promise: Promise<T>, ms = 6000): Promise<T> {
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

export async function writeModuleToFirestore(
  targetSchoolId: string,
  moduleId: ModuleId,
  serializedJson: string,
  updatedAtMs: number
): Promise<FirestoreWriteResult> {
  if (isSupabaseEnabled()) {
    const supaRes = await writeModuleToSupabase(targetSchoolId, moduleId, serializedJson, updatedAtMs);
    return {
      ok: supaRes.ok,
      updatedAtMs: supaRes.updatedAtMs,
      chunkCount: 1,
      isQuotaError: false,
      isOfflineError: supaRes.isOfflineError,
      errorMessage: supaRes.errorMessage,
    };
  }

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
        15000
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
      12000
    );

    return {
      ok: true,
      updatedAtMs,
      chunkCount: chunks.length,
    };
  } catch (err) {
    const info = handleFirestoreError(err, OperationType.WRITE, basePath, false);
    const quotaErr = Boolean(info.isQuotaError) || isFirestoreQuotaError(err);
    const offlineErr = isNetworkOfflineError(err) || (typeof navigator !== 'undefined' && !navigator.onLine);
    return {
      ok: false,
      updatedAtMs,
      chunkCount: chunks.length,
      isQuotaError: quotaErr,
      isOfflineError: offlineErr,
      errorMessage: info.error,
    };
  }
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
            ? withReadTimeout(getDocFromServer(chunkRef), 5000).catch(() =>
                withReadTimeout(getDoc(chunkRef), 4000)
              )
            : withReadTimeout(getDoc(chunkRef), 4000);
        })
      ),
      8000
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
 * Reads the authoritative Cloud Firestore module document (preferring server fetch so stale SDK cache never wins).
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
      return {
        reachable: true,
        exists: true,
        unchanged: supaRes.unchanged,
        data: supaRes.data,
        serializedJson: supaRes.serializedJson,
        updatedAtMs: supaRes.updatedAtMs,
      };
    }
    // If Supabase is reachable and empty (first-time setup), automatically migrate existing data from Firebase Firestore once!
    // Bound this migration check tightly so Firestore quota/network stalls can never hang login or startup.
    if (supaRes.reachable && !supaRes.exists) {
      const fbFallback = await readModuleFromFirestoreInternal(
        targetSchoolId,
        moduleId,
        preferServer,
        0,
        fastMode ? 3500 : 5000
      );
      if (fbFallback.exists && fbFallback.serializedJson) {
        const migrateTs = Math.max(fbFallback.updatedAtMs, Date.now());
        void writeModuleToSupabase(targetSchoolId, moduleId, fbFallback.serializedJson, migrateTs);
        return {
          ...fbFallback,
          updatedAtMs: migrateTs,
        };
      }
      return supaRes;
    }
    return {
      reachable: false,
      exists: false,
      updatedAtMs: 0,
      errorMessage: supaRes.errorMessage,
    };
  }

  return readModuleFromFirestoreInternal(
    targetSchoolId,
    moduleId,
    preferServer,
    knownUpdatedAtMs,
    fastMode ? 4500 : 6500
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
