import { doc, getDoc, getDocFromServer, setDoc } from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirestoreQuotaExhausted,
  OperationType,
  SCHOOL_ID,
} from './firebase';
import {
  AcademicOpsPayload,
  AccessControlPayload,
  CoreDirectoryPayload,
  Exam,
  ExamMark,
  ExamScheduleItem,
  ExpenseRecord,
  FeeRecord,
  FinanceDataPayload,
  SalaryRecord,
  SchoolHoliday,
  SchoolIncomeRecord,
  Student,
  StudentsDataPayload,
} from '../types/erp';
import { getUtf8ByteLength, splitJsonIntoByteChunks } from './cloudSyncUtils';
import { stripUndefinedDeep } from './normalizePayload';
import {
  isSupabaseEnabled,
  readAuxiliaryDocFromSupabaseWithStatus,
  writeAuxiliaryDocToSupabase,
} from './supabaseClient';
import { loadAuxiliaryFromIndexedDb, saveAuxiliaryToIndexedDb } from './unlimitedLocalDb';

export type NoticeItem = CoreDirectoryPayload['notices'][number];

export interface AtomicRecordEntry<T> {
  updatedAtMs: number;
  isDeleted: boolean;
  record?: T;
}

export type LedgerKind =
  | 'students'
  | 'finance'
  | 'salaries'
  | 'expenses'
  | 'income_records'
  | 'notices'
  | 'exams'
  | 'exam_schedules'
  | 'exam_marks'
  | 'holidays';
export type StudentLedgerMap = Record<string, AtomicRecordEntry<Student>>;
export type FeeLedgerMap = Record<string, AtomicRecordEntry<FeeRecord>>;
export type SalaryLedgerMap = Record<string, AtomicRecordEntry<SalaryRecord>>;
export type ExpenseLedgerMap = Record<string, AtomicRecordEntry<ExpenseRecord>>;
export type IncomeLedgerMap = Record<string, AtomicRecordEntry<SchoolIncomeRecord>>;
export type NoticeLedgerMap = Record<string, AtomicRecordEntry<NoticeItem>>;
export type ExamLedgerMap = Record<string, AtomicRecordEntry<Exam>>;
export type ExamScheduleLedgerMap = Record<string, AtomicRecordEntry<ExamScheduleItem>>;
export type ExamMarkLedgerMap = Record<string, AtomicRecordEntry<ExamMark>>;
export type HolidayLedgerMap = Record<string, AtomicRecordEntry<SchoolHoliday>>;

export interface CloudDailyBackupMeta {
  dateKey: string; // YYYY-MM-DD
  createdAtMs: number;
  createdAtIso: string;
  studentCount: number;
  feeReceiptCount: number;
  totalFeeCollected: number;
  examCount?: number;
  note?: string;
}

export interface CloudDailyBackupBundle {
  dateKey: string;
  createdAtMs: number;
  schoolId: string;
  core_directory: CoreDirectoryPayload;
  students_data: StudentsDataPayload;
  finance_data: FinanceDataPayload;
  access_control: AccessControlPayload;
  academic_ops_exams?: Partial<AcademicOpsPayload>;
}

function cleanSchoolPrefix(targetSchoolId: string): string {
  const clean = (targetSchoolId || SCHOOL_ID).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return clean === SCHOOL_ID ? 'web' : `web_${clean}`;
}

function getLedgerDocId(targetSchoolId: string, kind: LedgerKind): string {
  return `${cleanSchoolPrefix(targetSchoolId)}_ledger_${kind}`;
}

function getLocalLedgerKey(targetSchoolId: string, kind: LedgerKind): string {
  return `mmps_atomic_ledger_${targetSchoolId}_${kind}`;
}

const memoryAtomicLedgers = new Map<string, Record<string, AtomicRecordEntry<unknown>>>();

export function loadLocalLedgerSync<T>(
  targetSchoolId: string,
  kind: LedgerKind
): Record<string, AtomicRecordEntry<T>> {
  const storageKey = getLocalLedgerKey(targetSchoolId, kind);
  const cached = memoryAtomicLedgers.get(storageKey);
  if (cached) {
    return cached as Record<string, AtomicRecordEntry<T>>;
  }
  // One-time legacy read if an older session still has a localStorage copy before migration finishes
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const typed = parsed as Record<string, AtomicRecordEntry<T>>;
        memoryAtomicLedgers.set(storageKey, typed as Record<string, AtomicRecordEntry<unknown>>);
        void saveAuxiliaryToIndexedDb(storageKey, typed, Date.now()).finally(() => {
          try {
            localStorage.removeItem(storageKey);
          } catch {
            // Ignore
          }
        });
        return typed;
      }
    }
  } catch {
    // Ignore parse errors
  }
  return {};
}

export async function loadBestLocalLedger<T>(
  targetSchoolId: string,
  kind: LedgerKind
): Promise<Record<string, AtomicRecordEntry<T>>> {
  const storageKey = getLocalLedgerKey(targetSchoolId, kind);
  const memOrLegacy = loadLocalLedgerSync<T>(targetSchoolId, kind);
  const idbRec = await loadAuxiliaryFromIndexedDb<Record<string, AtomicRecordEntry<T>>>(storageKey);
  const merged =
    idbRec?.data && typeof idbRec.data === 'object'
      ? mergeLedgers(memOrLegacy, idbRec.data)
      : memOrLegacy;
  memoryAtomicLedgers.set(storageKey, merged as Record<string, AtomicRecordEntry<unknown>>);
  return merged;
}

export function saveLocalLedgerSync<T>(
  targetSchoolId: string,
  kind: LedgerKind,
  ledger: Record<string, AtomicRecordEntry<T>>,
  forceReplace = false
): Record<string, AtomicRecordEntry<T>> {
  const storageKey = getLocalLedgerKey(targetSchoolId, kind);
  const merged = forceReplace
    ? { ...ledger }
    : mergeLedgers(loadLocalLedgerSync<T>(targetSchoolId, kind), ledger);
  memoryAtomicLedgers.set(storageKey, merged as Record<string, AtomicRecordEntry<unknown>>);
  // Persist exclusively to Unlimited IndexedDB (never bloat 5 MB localStorage)
  void saveAuxiliaryToIndexedDb(storageKey, merged, Date.now());
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // Ignore
  }
  return merged;
}

function getBackupIndexDocId(targetSchoolId: string): string {
  return `${cleanSchoolPrefix(targetSchoolId)}_backup_index`;
}

function getBackupSnapshotDocId(targetSchoolId: string, dateKey: string): string {
  const safeDate = dateKey.replace(/[^0-9_-]/g, '_');
  return `${cleanSchoolPrefix(targetSchoolId)}_backup_${safeDate}`;
}

function stableJson(val: unknown): string {
  try {
    return JSON.stringify(stripUndefinedDeep(val));
  } catch {
    return '';
  }
}

/**
 * Compares previous vs next student lists and records ONLY added, edited, or deleted student IDs
 * into the atomic per-student ledger with monotonic timestamps.
 */
export function diffAndUpdateStudentLedger(
  prevStudents: Student[],
  nextStudents: Student[],
  currentLedger: StudentLedgerMap,
  nowMs: number
): { nextLedger: StudentLedgerMap; changed: boolean } {
  const prevMap = new Map<string, Student>();
  prevStudents.forEach((s) => {
    if (s?.id) prevMap.set(s.id, s);
  });

  const nextMap = new Map<string, Student>();
  nextStudents.forEach((s) => {
    if (s?.id) nextMap.set(s.id, s);
  });

  const nextLedger: StudentLedgerMap = { ...currentLedger };
  let changed = false;

  // Added or updated students
  nextMap.forEach((stu, id) => {
    const prevStu = prevMap.get(id);
    if (!prevStu || stableJson(prevStu) !== stableJson(stu)) {
      const prevTs = nextLedger[id]?.updatedAtMs || 0;
      nextLedger[id] = {
        updatedAtMs: Math.max(nowMs, prevTs + 1),
        isDeleted: false,
        record: stripUndefinedDeep(stu),
      };
      changed = true;
    }
  });

  // Deleted students — record permanent tombstone so deleted students can NEVER come back
  prevMap.forEach((_prevStu, id) => {
    if (!nextMap.has(id)) {
      const prevTs = nextLedger[id]?.updatedAtMs || 0;
      nextLedger[id] = {
        updatedAtMs: Math.max(nowMs, prevTs + 1),
        isDeleted: true,
      };
      changed = true;
    }
  });

  return { nextLedger, changed };
}

/**
 * Compares previous vs next fee receipts and records ONLY added, edited, or deleted receipt IDs
 * into the atomic per-receipt ledger with monotonic timestamps.
 */
export function diffAndUpdateFeeLedger(
  prevFees: FeeRecord[],
  nextFees: FeeRecord[],
  currentLedger: FeeLedgerMap,
  nowMs: number
): { nextLedger: FeeLedgerMap; changed: boolean } {
  const prevMap = new Map<string, FeeRecord>();
  prevFees.forEach((f) => {
    if (f?.id) prevMap.set(f.id, f);
  });

  const nextMap = new Map<string, FeeRecord>();
  nextFees.forEach((f) => {
    if (f?.id) nextMap.set(f.id, f);
  });

  const nextLedger: FeeLedgerMap = { ...currentLedger };
  let changed = false;

  // Added or updated receipts
  nextMap.forEach((rec, id) => {
    const prevRec = prevMap.get(id);
    if (!prevRec || stableJson(prevRec) !== stableJson(rec)) {
      const prevTs = nextLedger[id]?.updatedAtMs || 0;
      nextLedger[id] = {
        updatedAtMs: Math.max(nowMs, prevTs + 1),
        isDeleted: false,
        record: stripUndefinedDeep(rec),
      };
      changed = true;
    }
  });

  // Deleted receipts — record permanent tombstone
  prevMap.forEach((_prevRec, id) => {
    if (!nextMap.has(id)) {
      const prevTs = nextLedger[id]?.updatedAtMs || 0;
      nextLedger[id] = {
        updatedAtMs: Math.max(nowMs, prevTs + 1),
        isDeleted: true,
      };
      changed = true;
    }
  });

  return { nextLedger, changed };
}

/**
 * Compares previous vs next notices and records ONLY added, edited, or deleted notice IDs
 * into the atomic per-notice ledger with monotonic timestamps so notices NEVER vanish.
 */
export function diffAndUpdateNoticeLedger(
  prevNotices: NoticeItem[],
  nextNotices: NoticeItem[],
  currentLedger: NoticeLedgerMap,
  nowMs: number
): { nextLedger: NoticeLedgerMap; changed: boolean } {
  const prevMap = new Map<string, NoticeItem>();
  (prevNotices || []).forEach((n) => {
    if (n?.id) prevMap.set(n.id, n);
  });

  const nextMap = new Map<string, NoticeItem>();
  (nextNotices || []).forEach((n) => {
    if (n?.id) nextMap.set(n.id, n);
  });

  const nextLedger: NoticeLedgerMap = { ...currentLedger };
  let changed = false;

  nextMap.forEach((notice, id) => {
    const prevNotice = prevMap.get(id);
    if (!prevNotice || stableJson(prevNotice) !== stableJson(notice)) {
      const prevTs = nextLedger[id]?.updatedAtMs || 0;
      nextLedger[id] = {
        updatedAtMs: Math.max(nowMs, prevTs + 1),
        isDeleted: false,
        record: stripUndefinedDeep(notice),
      };
      changed = true;
    }
  });

  prevMap.forEach((_prevNotice, id) => {
    if (!nextMap.has(id)) {
      const prevTs = nextLedger[id]?.updatedAtMs || 0;
      nextLedger[id] = {
        updatedAtMs: Math.max(nowMs, prevTs + 1),
        isDeleted: true,
      };
      changed = true;
    }
  });

  return { nextLedger, changed };
}

/**
 * Generic atomic record ledger differ for exams, date sheets, and exam marks so
 * stale teacher/attendance devices can NEVER wipe out created exams or entered marks.
 */
export function diffAndUpdateGenericLedger<T extends { id: string }>(
  prevItems: T[],
  nextItems: T[],
  currentLedger: Record<string, AtomicRecordEntry<T>>,
  nowMs: number
): { nextLedger: Record<string, AtomicRecordEntry<T>>; changed: boolean } {
  const prevMap = new Map<string, T>();
  (prevItems || []).forEach((item) => {
    if (item?.id) prevMap.set(item.id, item);
  });

  const nextMap = new Map<string, T>();
  (nextItems || []).forEach((item) => {
    if (item?.id) nextMap.set(item.id, item);
  });

  const nextLedger: Record<string, AtomicRecordEntry<T>> = { ...currentLedger };
  let changed = false;

  nextMap.forEach((item, id) => {
    const prevItem = prevMap.get(id);
    if (!prevItem || stableJson(prevItem) !== stableJson(item)) {
      const prevTs = nextLedger[id]?.updatedAtMs || 0;
      nextLedger[id] = {
        updatedAtMs: Math.max(nowMs, prevTs + 1),
        isDeleted: false,
        record: stripUndefinedDeep(item),
      };
      changed = true;
    }
  });

  prevMap.forEach((_prevItem, id) => {
    if (!nextMap.has(id)) {
      const prevTs = nextLedger[id]?.updatedAtMs || 0;
      nextLedger[id] = {
        updatedAtMs: Math.max(nowMs, prevTs + 1),
        isDeleted: true,
      };
      changed = true;
    }
  });

  return { nextLedger, changed };
}

/**
 * Merges two ledgers taking the strictly newer entry per record ID.
 */
export function mergeLedgers<T>(
  a: Record<string, AtomicRecordEntry<T>>,
  b: Record<string, AtomicRecordEntry<T>>
): Record<string, AtomicRecordEntry<T>> {
  const merged: Record<string, AtomicRecordEntry<T>> = { ...a };
  for (const [id, entry] of Object.entries(b)) {
    if (!entry || typeof entry.updatedAtMs !== 'number') continue;
    const existing = merged[id];
    if (!existing || entry.updatedAtMs > existing.updatedAtMs) {
      merged[id] = entry;
    }
  }
  return merged;
}

/**
 * Applies the authoritative per-record ledger onto a base array of students or fee receipts.
 * Guarantees:
 * - Newer per-record edits ALWAYS win over older module snapshots.
 * - Newly created records (e.g. a fee receipt) NEVER disappear.
 * - Deleted records (tombstone isDeleted: true) NEVER reappear from stale snapshots.
 */
export function mergeRecordsWithLedger<T extends { id: string }>(
  baseRecords: T[],
  baseTimestampMs: number,
  ledger: Record<string, AtomicRecordEntry<T>>,
  preferLedgerOverModuleSnapshot = false
): T[] {
  if (!ledger || Object.keys(ledger).length === 0) {
    return baseRecords;
  }

  const byId = new Map<string, T>();
  const order: string[] = [];

  for (const rec of baseRecords) {
    if (!rec?.id) continue;
    byId.set(rec.id, rec);
    order.push(rec.id);
  }

  for (const [id, entry] of Object.entries(ledger)) {
    if (!entry || typeof entry.updatedAtMs !== 'number') continue;

    // CRITICAL PERMANENT TOMBSTONE RULE:
    // Because `ledger` is already CRDT-merged per record ID (only a strictly newer per-record write
    // can flip isDeleted back to false), a module-level baseTimestampMs (which changes on unrelated
    // edits like attendance/leave) MUST NEVER override an explicit isDeleted: true tombstone!
    if (entry.isDeleted) {
      byId.delete(id);
      continue;
    }

    // Apply active ledger record if it is newer than or equal to the module snapshot, missing from base,
    // or when this ledger is authoritative for a sub-collection inside a multi-purpose module (e.g. academic_ops)
    // where unrelated edits (like daily attendance) bump baseTimestampMs independently.
    const entryBeatsBase =
      preferLedgerOverModuleSnapshot || entry.updatedAtMs >= baseTimestampMs || !byId.has(id);
    if (!entryBeatsBase) continue;

    if (entry.record) {
      if (!byId.has(id)) {
        order.push(id);
      }
      byId.set(id, entry.record);
    }
  }

  const result: T[] = [];
  for (const id of order) {
    const rec = byId.get(id);
    if (rec) {
      result.push(rec);
      byId.delete(id);
    }
  }
  byId.forEach((rec) => result.push(rec));
  return result;
}

/**
 * Byte-safe chunked writer for arbitrary docId inside schools/{SCHOOL_ID}/sync_modules
 */
export async function writeChunkedSyncDoc(
  docId: string,
  serializedJson: string,
  updatedAtMs: number,
  targetSchoolId: string
): Promise<boolean> {
  if (isSupabaseEnabled()) {
    try {
      const parsed = JSON.parse(serializedJson);
      const supaOk = await writeAuxiliaryDocToSupabase(docId, targetSchoolId, parsed, updatedAtMs);
      if (supaOk) return true;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return false;
      }
      // Quota-Safe Guard: Never fail over huge backup snapshots or >500 KB ledgers to Firebase Firestore!
      // A single 6 MB daily backup snapshot costs ~6,000 Firestore write units and exhausts daily free quota.
      const isBackupDoc = docId.includes('backup');
      const payloadBytes = getUtf8ByteLength(serializedJson);
      if (isBackupDoc || payloadBytes > 500_000 || isFirestoreQuotaExhausted()) {
        return false;
      }
    } catch {
      return false;
    }
  }

  const path = `schools/${SCHOOL_ID}/sync_modules/${docId}`;
  const chunks = splitJsonIntoByteChunks(serializedJson);
  const revisionId = `${updatedAtMs}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    if (chunks.length > 1) {
      await Promise.all(
        chunks.slice(1).map((chunkStr, idx) => {
          const chunkIndex = idx + 1;
          const chunkDocId = `${docId}__p${chunkIndex}`;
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
      );
    }

    await setDoc(
      doc(db, 'schools', SCHOOL_ID, 'sync_modules', docId),
      {
        schoolId: SCHOOL_ID,
        moduleId: docId,
        payloadJson: chunks[0],
        chunkIndex: 0,
        chunkCount: chunks.length,
        revisionId,
        updatedAtMs,
        updatedByUid: targetSchoolId,
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path, false);
    return false;
  }
}

const checkedMissingFirestoreLedgers = new Set<string>();

function withLedgerReadTimeout<T>(promise: Promise<T>, ms = 4000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('LEDGER_READ_TIMEOUT'));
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

export async function readChunkedSyncDoc<T>(docId: string, preferServer = false): Promise<T | null> {
  if (isSupabaseEnabled()) {
    const supaRes = await readAuxiliaryDocFromSupabaseWithStatus<T>(docId);
    if (supaRes.reachable && supaRes.exists && supaRes.data !== null) {
      return supaRes.data;
    }
    // If Supabase is reachable and this ledger has already been checked once against legacy Firestore,
    // skip repeated Firestore fallbacks so page load & login stay instant.
    if (supaRes.reachable && !supaRes.exists && checkedMissingFirestoreLedgers.has(docId)) {
      return null;
    }
    if (supaRes.reachable && !supaRes.exists) {
      checkedMissingFirestoreLedgers.add(docId);
    }
  }

  const path = `schools/${SCHOOL_ID}/sync_modules/${docId}`;
  const ref = doc(db, 'schools', SCHOOL_ID, 'sync_modules', docId);
  try {
    const snap = preferServer
      ? await withLedgerReadTimeout(getDocFromServer(ref), 3500)
      : await withLedgerReadTimeout(getDoc(ref), 3500);
    if (!snap.exists()) return null;

    const raw = snap.data() as {
      payloadJson?: string;
      chunkCount?: number;
      revisionId?: string;
    };
    if (typeof raw?.payloadJson !== 'string' || !raw.payloadJson) return null;

    const chunkCount = typeof raw.chunkCount === 'number' && raw.chunkCount > 1 ? raw.chunkCount : 1;
    let fullJson = raw.payloadJson;

    if (chunkCount > 1) {
      const parts: string[] = [raw.payloadJson];
      const chunkSnaps = await withLedgerReadTimeout(
        Promise.all(
          Array.from({ length: chunkCount - 1 }, (_, idx) => {
            const cRef = doc(db, 'schools', SCHOOL_ID, 'sync_modules', `${docId}__p${idx + 1}`);
            return preferServer
              ? withLedgerReadTimeout(getDocFromServer(cRef), 3500)
              : withLedgerReadTimeout(getDoc(cRef), 3500);
          })
        ),
        5000
      );
      for (const cSnap of chunkSnaps) {
        if (!cSnap.exists()) return null;
        const cRaw = cSnap.data() as { payloadJson?: string; revisionId?: string };
        if (typeof cRaw?.payloadJson !== 'string') return null;
        if (raw.revisionId && cRaw.revisionId && cRaw.revisionId !== raw.revisionId) return null;
        parts.push(cRaw.payloadJson);
      }
      fullJson = parts.join('');
    }

    return JSON.parse(fullJson) as T;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    if (!msg.includes('LEDGER_READ_TIMEOUT')) {
      handleFirestoreError(err, OperationType.GET, path, false);
    }
    return null;
  }
}

export async function saveAtomicLedgerToCloud<T>(
  targetSchoolId: string,
  kind: LedgerKind,
  ledger: Record<string, AtomicRecordEntry<T>>,
  updatedAtMs: number,
  forceReplace = false
): Promise<boolean> {
  const docId = getLedgerDocId(targetSchoolId, kind);
  const localBest = forceReplace ? {} : await loadBestLocalLedger<T>(targetSchoolId, kind);
  let finalLedger = forceReplace
    ? saveLocalLedgerSync<T>(targetSchoolId, kind, ledger, true)
    : saveLocalLedgerSync<T>(targetSchoolId, kind, mergeLedgers(localBest, ledger), false);

  if (!forceReplace) {
    // CRDT merge with latest Cloud ledger so concurrent edits from another device are NEVER lost
    const remoteLedger = await readChunkedSyncDoc<Record<string, AtomicRecordEntry<T>>>(docId, true);
    if (remoteLedger && typeof remoteLedger === 'object') {
      finalLedger = saveLocalLedgerSync<T>(
        targetSchoolId,
        kind,
        mergeLedgers(remoteLedger, finalLedger),
        true
      );
    }
  }

  return writeChunkedSyncDoc(docId, JSON.stringify(finalLedger), updatedAtMs, targetSchoolId);
}

export async function loadAtomicLedgerFromCloud<T>(
  targetSchoolId: string,
  kind: LedgerKind
): Promise<Record<string, AtomicRecordEntry<T>>> {
  const localLedger = await loadBestLocalLedger<T>(targetSchoolId, kind);

  const docId = getLedgerDocId(targetSchoolId, kind);
  const cloudLedger = await readChunkedSyncDoc<Record<string, AtomicRecordEntry<T>>>(docId, true);
  if (!cloudLedger || typeof cloudLedger !== 'object') {
    return localLedger;
  }
  return saveLocalLedgerSync<T>(targetSchoolId, kind, mergeLedgers(localLedger, cloudLedger), true);
}

export async function listCloudDailyBackups(targetSchoolId: string): Promise<CloudDailyBackupMeta[]> {
  const indexDocId = getBackupIndexDocId(targetSchoolId);
  const list = await readChunkedSyncDoc<CloudDailyBackupMeta[]>(indexDocId, true);
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item.dateKey === 'string')
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function saveCloudDailyBackupSnapshot(
  targetSchoolId: string,
  bundle: CloudDailyBackupBundle,
  note?: string
): Promise<{ ok: boolean; meta?: CloudDailyBackupMeta }> {
  const snapshotDocId = getBackupSnapshotDocId(targetSchoolId, bundle.dateKey);
  const cleanedBundle = stripUndefinedDeep(bundle);
  const ok = await writeChunkedSyncDoc(
    snapshotDocId,
    JSON.stringify(cleanedBundle),
    bundle.createdAtMs,
    targetSchoolId
  );
  if (!ok) return { ok: false };

  const totalFeeCollected = (bundle.finance_data?.feeRecords || []).reduce(
    (sum, r) => sum + (Number(r.amount) || 0),
    0
  );
  const meta: CloudDailyBackupMeta = {
    dateKey: bundle.dateKey,
    createdAtMs: bundle.createdAtMs,
    createdAtIso: new Date(bundle.createdAtMs).toISOString(),
    studentCount: (bundle.students_data?.students || []).length,
    feeReceiptCount: (bundle.finance_data?.feeRecords || []).length,
    totalFeeCollected,
    examCount: (bundle.academic_ops_exams?.exams || []).length,
    note,
  };

  const existing = await listCloudDailyBackups(targetSchoolId);
  // Keep latest 14 distinct daily restore points
  const nextIndex = [meta, ...existing.filter((x) => x.dateKey !== meta.dateKey)]
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 14);

  const indexOk = await writeChunkedSyncDoc(
    getBackupIndexDocId(targetSchoolId),
    JSON.stringify(nextIndex),
    bundle.createdAtMs,
    targetSchoolId
  );
  return { ok: indexOk, meta };
}

export async function loadCloudDailyBackupSnapshot(
  targetSchoolId: string,
  dateKey: string
): Promise<CloudDailyBackupBundle | null> {
  const snapshotDocId = getBackupSnapshotDocId(targetSchoolId, dateKey);
  return readChunkedSyncDoc<CloudDailyBackupBundle>(snapshotDocId, true);
}
