import { RealtimeChannel } from '@supabase/supabase-js';
import {
  AcademicOpsPayload,
  AttendanceStatus,
  ExamMark,
  ExpenseRecord,
  FeeRecord,
  FinanceDataPayload,
  SalaryRecord,
  SchoolIncomeRecord,
  Student,
  StudentAttendanceRecord,
  StudentsDataPayload,
} from '../types/erp';
import { SCHOOL_ID } from './firebase';
import { stripUndefinedDeep } from './normalizePayload';
import { getSupabaseClient, isSupabaseEnabled } from './supabaseClient';

export type RowTableName =
  | 'mmps_student_attendance'
  | 'mmps_exam_marks'
  | 'mmps_fee_records'
  | 'mmps_salary_records'
  | 'mmps_students'
  | 'mmps_expenses'
  | 'mmps_income_records';

export const ALL_ROW_TABLES: RowTableName[] = [
  'mmps_student_attendance',
  'mmps_exam_marks',
  'mmps_fee_records',
  'mmps_salary_records',
  'mmps_students',
  'mmps_expenses',
  'mmps_income_records',
];

export interface RowTablesStatus {
  checkedAtMs: number;
  allReady: boolean;
  needsGrant?: boolean;
  tables: Record<
    RowTableName,
    {
      exists: boolean;
      rowCount: number;
      error?: string;
    }
  >;
}

/**
 * 5-line Permission Grant SQL if tables already exist in Supabase but returned 42501 permission denied.
 */
export const ROW_TABLES_GRANT_SQL = `GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_student_attendance TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_exam_marks TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_fee_records TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_salary_records TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_students TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_expenses TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_income_records TO anon, authenticated;
NOTIFY pgrst, 'reload schema';`;

/**
 * 1-Time Idempotent SQL Script for Supabase SQL Editor.
 * Creates 4 true Row-Level PostgreSQL tables with primary keys, indexes, RLS policies,
 * and Realtime streaming for instant 0.2s multi-teacher zero-conflict saves.
 */
export const ROW_TABLES_SETUP_SQL = `-- =====================================================================
-- MMPS ERP: Instant 0.2s Row-Level Database Tables (Zero-Conflict Sync)
-- Paste & click RUN once in Supabase Dashboard -> SQL Editor
-- 100% Safe & Idempotent (Does NOT delete any existing data)
-- =====================================================================

-- 1. Student Attendance Table (1 row per student per date)
CREATE TABLE IF NOT EXISTS public.mmps_student_attendance (
  school_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  att_date TEXT NOT NULL,
  att_month TEXT NOT NULL DEFAULT '',
  record_id TEXT NOT NULL DEFAULT '',
  class_name TEXT NOT NULL DEFAULT '',
  section TEXT NOT NULL DEFAULT 'A',
  status TEXT NOT NULL DEFAULT 'PRESENT',
  marked_at TEXT NOT NULL DEFAULT '',
  marked_by TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL DEFAULT 'REGISTER',
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (school_id, student_id, att_date)
);
CREATE INDEX IF NOT EXISTS idx_mmps_stu_att_school_month
  ON public.mmps_student_attendance (school_id, att_month);
CREATE INDEX IF NOT EXISTS idx_mmps_stu_att_school_ts
  ON public.mmps_student_attendance (school_id, updated_at_ms);

-- 2. Exam Marks Table (1 row per mark entry)
CREATE TABLE IF NOT EXISTS public.mmps_exam_marks (
  school_id TEXT NOT NULL,
  record_id TEXT NOT NULL,
  exam_id TEXT NOT NULL DEFAULT '',
  student_id TEXT NOT NULL DEFAULT '',
  class_name TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (school_id, record_id)
);
CREATE INDEX IF NOT EXISTS idx_mmps_exam_marks_school_exam
  ON public.mmps_exam_marks (school_id, exam_id);
CREATE INDEX IF NOT EXISTS idx_mmps_exam_marks_school_ts
  ON public.mmps_exam_marks (school_id, updated_at_ms);

-- 3. Fee Receipts Table (1 row per fee receipt)
CREATE TABLE IF NOT EXISTS public.mmps_fee_records (
  school_id TEXT NOT NULL,
  record_id TEXT NOT NULL,
  student_id TEXT NOT NULL DEFAULT '',
  receipt_no TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  payment_date TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (school_id, record_id)
);
CREATE INDEX IF NOT EXISTS idx_mmps_fee_records_school_ts
  ON public.mmps_fee_records (school_id, updated_at_ms);

-- 4. Salary Slips Table (1 row per salary record)
CREATE TABLE IF NOT EXISTS public.mmps_salary_records (
  school_id TEXT NOT NULL,
  record_id TEXT NOT NULL,
  teacher_id TEXT NOT NULL DEFAULT '',
  salary_month TEXT NOT NULL DEFAULT '',
  salary_year TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (school_id, record_id)
);
CREATE INDEX IF NOT EXISTS idx_mmps_salary_records_school_ts
  ON public.mmps_salary_records (school_id, updated_at_ms);

-- 5. Students Master Table (1 row per student — 0.2s Add/Edit/Promote)
CREATE TABLE IF NOT EXISTS public.mmps_students (
  school_id TEXT NOT NULL,
  record_id TEXT NOT NULL,
  admission_no TEXT NOT NULL DEFAULT '',
  class_name TEXT NOT NULL DEFAULT '',
  section TEXT NOT NULL DEFAULT 'A',
  student_name TEXT NOT NULL DEFAULT '',
  guardian_phone TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (school_id, record_id)
);
CREATE INDEX IF NOT EXISTS idx_mmps_students_school_class
  ON public.mmps_students (school_id, class_name);
CREATE INDEX IF NOT EXISTS idx_mmps_students_school_ts
  ON public.mmps_students (school_id, updated_at_ms);

-- 6. School Expenses Table (1 row per expense voucher/entry)
CREATE TABLE IF NOT EXISTS public.mmps_expenses (
  school_id TEXT NOT NULL,
  record_id TEXT NOT NULL,
  expense_date TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  amount NUMERIC NOT NULL DEFAULT 0,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (school_id, record_id)
);
CREATE INDEX IF NOT EXISTS idx_mmps_expenses_school_date
  ON public.mmps_expenses (school_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_mmps_expenses_school_ts
  ON public.mmps_expenses (school_id, updated_at_ms);

-- 7. School Other Income Table (1 row per income voucher/entry)
CREATE TABLE IF NOT EXISTS public.mmps_income_records (
  school_id TEXT NOT NULL,
  record_id TEXT NOT NULL,
  income_date TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  voucher_no TEXT NOT NULL DEFAULT '',
  amount NUMERIC NOT NULL DEFAULT 0,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (school_id, record_id)
);
CREATE INDEX IF NOT EXISTS idx_mmps_income_records_school_date
  ON public.mmps_income_records (school_id, income_date);
CREATE INDEX IF NOT EXISTS idx_mmps_income_records_school_ts
  ON public.mmps_income_records (school_id, updated_at_ms);

-- 8. Enable Row Level Security + ERP Client Policies (all 7 Row-Level Tables)
ALTER TABLE public.mmps_student_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mmps_exam_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mmps_fee_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mmps_salary_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mmps_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mmps_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mmps_income_records ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mmps_student_attendance' AND policyname = 'mmps_stu_att_all') THEN
    CREATE POLICY mmps_stu_att_all ON public.mmps_student_attendance FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mmps_exam_marks' AND policyname = 'mmps_exam_marks_all') THEN
    CREATE POLICY mmps_exam_marks_all ON public.mmps_exam_marks FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mmps_fee_records' AND policyname = 'mmps_fee_records_all') THEN
    CREATE POLICY mmps_fee_records_all ON public.mmps_fee_records FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mmps_salary_records' AND policyname = 'mmps_salary_records_all') THEN
    CREATE POLICY mmps_salary_records_all ON public.mmps_salary_records FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mmps_students' AND policyname = 'mmps_students_all') THEN
    CREATE POLICY mmps_students_all ON public.mmps_students FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mmps_expenses' AND policyname = 'mmps_expenses_all') THEN
    CREATE POLICY mmps_expenses_all ON public.mmps_expenses FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mmps_income_records' AND policyname = 'mmps_income_records_all') THEN
    CREATE POLICY mmps_income_records_all ON public.mmps_income_records FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

-- 9. Grant Table Privileges to anon & authenticated roles (REQUIRED for PostgREST API access!)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_student_attendance TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_exam_marks TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_fee_records TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_salary_records TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_students TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_expenses TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mmps_income_records TO anon, authenticated;

-- 10. Enable Live Realtime Streaming on all 7 Row-Level Tables
DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.mmps_student_attendance; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.mmps_exam_marks; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.mmps_fee_records; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.mmps_salary_records; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.mmps_students; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.mmps_expenses; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.mmps_income_records; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;

-- 11. Reload Supabase API Schema Cache Immediately
NOTIFY pgrst, 'reload schema';
`;

function cleanSchoolId(targetSchoolId?: string): string {
  return (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
}

const VALID_ATT_STATUS = new Set<AttendanceStatus>([
  'PRESENT',
  'ABSENT',
  'HALF_DAY',
  'LATE',
  'LEAVE',
]);

function normalizeStatus(raw: unknown): AttendanceStatus {
  const s = String(raw || '').trim().toUpperCase() as AttendanceStatus;
  return VALID_ATT_STATUS.has(s) ? s : 'PRESENT';
}

// =========================================================================
// 1. TABLE PROBE (Auto-detects whether user has run the 1-time SQL)
// =========================================================================

let cachedStatus: RowTablesStatus | null = null;

export function getCachedRowTablesStatus(): RowTablesStatus | null {
  return cachedStatus;
}

export async function probeSupabaseRowTables(
  targetSchoolId: string,
  forceRefresh = false
): Promise<RowTablesStatus> {
  if (!forceRefresh && cachedStatus && Date.now() - cachedStatus.checkedAtMs < 30_000) {
    return cachedStatus;
  }

  const emptyStatus: RowTablesStatus = {
    checkedAtMs: Date.now(),
    allReady: false,
    tables: {
      mmps_student_attendance: { exists: false, rowCount: 0 },
      mmps_exam_marks: { exists: false, rowCount: 0 },
      mmps_fee_records: { exists: false, rowCount: 0 },
      mmps_salary_records: { exists: false, rowCount: 0 },
      mmps_students: { exists: false, rowCount: 0 },
      mmps_expenses: { exists: false, rowCount: 0 },
      mmps_income_records: { exists: false, rowCount: 0 },
    },
  };

  const client = getSupabaseClient();
  if (!client || !isSupabaseEnabled()) {
    return emptyStatus;
  }

  const schoolId = cleanSchoolId(targetSchoolId);

  const results = await Promise.all(
    ALL_ROW_TABLES.map(async (tableName) => {
      try {
        const { count, error } = await client
          .from(tableName)
          .select('school_id', { count: 'exact', head: true })
          .eq('school_id', schoolId)
          .eq('is_deleted', false);
        if (error) {
          return { tableName, exists: false, rowCount: 0, error: error.message };
        }
        return { tableName, exists: true, rowCount: count || 0 };
      } catch (err) {
        return {
          tableName,
          exists: false,
          rowCount: 0,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    })
  );

  let anyPermissionDenied = false;
  for (const r of results) {
    if (
      !r.exists &&
      r.error &&
      (r.error.toLowerCase().includes('permission denied') || r.error.includes('42501'))
    ) {
      anyPermissionDenied = true;
    }
    emptyStatus.tables[r.tableName] = {
      exists: r.exists,
      rowCount: r.rowCount,
      error: r.error,
    };
  }
  emptyStatus.allReady = ALL_ROW_TABLES.every((t) => emptyStatus.tables[t].exists);
  emptyStatus.needsGrant = !emptyStatus.allReady && anyPermissionDenied;
  cachedStatus = emptyStatus;
  return emptyStatus;
}

// =========================================================================
// 2. FAST DIFF HELPERS & MODULE FAST-PATH DETECTION
// =========================================================================

export interface AttendanceRowDiff {
  upserted: StudentAttendanceRecord[];
  deleted: Array<{ studentId: string; date: string }>;
}

export function diffStudentAttendance(
  prevArr: StudentAttendanceRecord[],
  nextArr: StudentAttendanceRecord[]
): AttendanceRowDiff {
  const prevMap = new Map<string, StudentAttendanceRecord>();
  for (const r of prevArr || []) {
    if (r?.studentId && r?.date) {
      prevMap.set(`${r.studentId}__${r.date}`, r);
    }
  }

  const nextMap = new Map<string, StudentAttendanceRecord>();
  const upserted: StudentAttendanceRecord[] = [];
  for (const r of nextArr || []) {
    if (!r?.studentId || !r?.date) continue;
    const k = `${r.studentId}__${r.date}`;
    nextMap.set(k, r);
    const old = prevMap.get(k);
    if (
      !old ||
      (old !== r &&
        (old.status !== r.status ||
          old.className !== r.className ||
          old.section !== r.section ||
          old.method !== r.method ||
          old.markedBy !== r.markedBy))
    ) {
      upserted.push(r);
    }
  }

  const deleted: Array<{ studentId: string; date: string }> = [];
  prevMap.forEach((oldRec, k) => {
    if (!nextMap.has(k)) {
      deleted.push({ studentId: oldRec.studentId, date: oldRec.date });
    }
  });

  return { upserted, deleted };
}

export interface GenericIdRowDiff<T extends { id: string }> {
  upserted: T[];
  deletedIds: string[];
}

export function diffRecordsById<T extends { id: string }>(
  prevArr: T[],
  nextArr: T[]
): GenericIdRowDiff<T> {
  const prevMap = new Map<string, T>();
  for (const item of prevArr || []) {
    if (item?.id) prevMap.set(item.id, item);
  }

  const nextMap = new Map<string, T>();
  const upserted: T[] = [];
  for (const item of nextArr || []) {
    if (!item?.id) continue;
    nextMap.set(item.id, item);
    const old = prevMap.get(item.id);
    if (!old || (old !== item && JSON.stringify(old) !== JSON.stringify(item))) {
      upserted.push(item);
    }
  }

  const deletedIds: string[] = [];
  prevMap.forEach((_val, id) => {
    if (!nextMap.has(id)) {
      deletedIds.push(id);
    }
  });

  return { upserted, deletedIds };
}

export function detectAcademicOpsRowFastPath(
  prev: AcademicOpsPayload,
  next: AcademicOpsPayload
): {
  attendanceChanged: boolean;
  marksChanged: boolean;
  otherFieldsChanged: boolean;
} {
  const attendanceChanged = prev.studentAttendance !== next.studentAttendance;
  const marksChanged = prev.examMarks !== next.examMarks;
  const otherFieldsChanged =
    prev.exams !== next.exams ||
    prev.examSchedules !== next.examSchedules ||
    prev.examAttendance !== next.examAttendance ||
    prev.teacherAttendance !== next.teacherAttendance ||
    prev.timetableEntries !== next.timetableEntries ||
    prev.combinedClassGroups !== next.combinedClassGroups ||
    prev.leaveRequests !== next.leaveRequests ||
    prev.libraryBooks !== next.libraryBooks ||
    prev.libraryIssues !== next.libraryIssues ||
    prev.holidays !== next.holidays ||
    prev.syllabusItems !== next.syllabusItems ||
    prev.ptmEvents !== next.ptmEvents ||
    prev.visitorGatePasses !== next.visitorGatePasses ||
    prev.inventoryAssets !== next.inventoryAssets ||
    prev.bellConfig !== next.bellConfig ||
    prev.onlineResultConfig !== next.onlineResultConfig;

  return { attendanceChanged, marksChanged, otherFieldsChanged };
}

export function detectFinanceRowFastPath(
  prev: FinanceDataPayload,
  next: FinanceDataPayload
): {
  feesChanged: boolean;
  salariesChanged: boolean;
  expensesChanged: boolean;
  incomeChanged: boolean;
  otherFieldsChanged: boolean;
} {
  const feesChanged = prev.feeRecords !== next.feeRecords;
  const salariesChanged = prev.salaries !== next.salaries;
  const expensesChanged = prev.expenses !== next.expenses;
  const incomeChanged = prev.incomeRecords !== next.incomeRecords;
  const otherFieldsChanged =
    prev.feeStructures !== next.feeStructures ||
    prev.cashbookExtras !== next.cashbookExtras ||
    prev.onlinePaymentRequests !== next.onlinePaymentRequests;

  return { feesChanged, salariesChanged, expensesChanged, incomeChanged, otherFieldsChanged };
}

export function detectStudentsRowFastPath(
  prev: StudentsDataPayload,
  next: StudentsDataPayload
): {
  studentsChanged: boolean;
  otherFieldsChanged: boolean;
} {
  const studentsChanged = prev.students !== next.students;
  const otherFieldsChanged =
    prev.studentRouteMap !== next.studentRouteMap ||
    prev.studentCustomFees !== next.studentCustomFees ||
    prev.studentPreviousDues !== next.studentPreviousDues ||
    prev.studentDiscounts !== next.studentDiscounts ||
    prev.admissionRequests !== next.admissionRequests;

  return { studentsChanged, otherFieldsChanged };
}

// =========================================================================
// 3. OFFLINE-SAFE PENDING ROW QUEUE (Survives 4G drops & Safari reloads)
// =========================================================================

const ROW_QUEUE_STORAGE_KEY = 'mmps_row_sync_queue_v1';

interface QueuedRowMutation {
  table: RowTableName;
  schoolId: string;
  onConflict: string;
  row: Record<string, unknown>;
  updatedAtMs: number;
}

function readPendingRowQueue(): Record<string, QueuedRowMutation> {
  try {
    const raw = localStorage.getItem(ROW_QUEUE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, QueuedRowMutation>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePendingRowQueue(queue: Record<string, QueuedRowMutation>): void {
  try {
    const keys = Object.keys(queue);
    if (keys.length === 0) {
      localStorage.removeItem(ROW_QUEUE_STORAGE_KEY);
    } else {
      localStorage.setItem(ROW_QUEUE_STORAGE_KEY, JSON.stringify(queue));
    }
  } catch {
    // Ignore quota error
  }
}

function getQueueItemKey(table: RowTableName, schoolId: string, row: Record<string, unknown>): string {
  if (table === 'mmps_student_attendance') {
    return `${table}::${schoolId}::${String(row.student_id || '')}__${String(row.att_date || '')}`;
  }
  return `${table}::${schoolId}::${String(row.record_id || '')}`;
}

export function getPendingRowQueueCount(targetSchoolId?: string): number {
  const queue = readPendingRowQueue();
  if (!targetSchoolId) return Object.keys(queue).length;
  const schoolId = cleanSchoolId(targetSchoolId);
  return Object.values(queue).filter((item) => item.schoolId === schoolId).length;
}

function enqueueFailedRowMutations(
  table: RowTableName,
  schoolId: string,
  onConflict: string,
  rows: Record<string, unknown>[],
  updatedAtMs: number
): void {
  if (rows.length === 0) return;
  const queue = readPendingRowQueue();
  for (const row of rows) {
    const key = getQueueItemKey(table, schoolId, row);
    const existing = queue[key];
    if (!existing || updatedAtMs >= existing.updatedAtMs) {
      queue[key] = { table, schoolId, onConflict, row, updatedAtMs };
    }
  }
  writePendingRowQueue(queue);
}

// =========================================================================
// 4. BATCHED ROW UPSERT ENGINE (~0.18s for normal saves, auto-chunked for migration)
// =========================================================================

const UPSERT_CHUNK_SIZE = 400;

async function upsertRowChunkWithRetry(
  table: RowTableName,
  onConflict: string,
  rows: Record<string, unknown>[],
  maxAttempts = 2
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, error: 'Offline' };
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const { error } = await client
        .from(table)
        .upsert(rows, { onConflict });
      if (!error) return { ok: true };
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        continue;
      }
      return { ok: false, error: error.message };
    } catch (err) {
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        continue;
      }
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
  return { ok: false, error: 'Retry exhausted' };
}

// Short-lived echo cache so own 0.2s row saves never cause redundant Realtime re-renders/flicker
const localRowEchoMap = new Map<string, number>();

function recordLocalRowEchoes(
  table: RowTableName,
  schoolId: string,
  rows: Record<string, unknown>[],
  updatedAtMs: number
): void {
  const now = Date.now();
  // Prune old entries occasionally to keep memory tiny
  if (localRowEchoMap.size > 2000) {
    for (const [k, ts] of localRowEchoMap.entries()) {
      if (now - ts > 8000) localRowEchoMap.delete(k);
    }
  }
  for (const row of rows) {
    const key = getQueueItemKey(table, schoolId, row);
    localRowEchoMap.set(key, updatedAtMs);
  }
}

function isOwnRecentRowEcho(
  table: RowTableName,
  schoolId: string,
  row: Record<string, unknown>,
  incomingUpdatedAtMs: number
): boolean {
  const key = getQueueItemKey(table, schoolId, row);
  const lastLocalTs = localRowEchoMap.get(key);
  if (!lastLocalTs) return false;
  if (incomingUpdatedAtMs <= lastLocalTs && Date.now() - lastLocalTs < 6000) {
    return true;
  }
  return false;
}

async function upsertTableRowsBatched(
  table: RowTableName,
  schoolId: string,
  onConflict: string,
  rows: Record<string, unknown>[],
  updatedAtMs: number,
  queueOnFailure = true
): Promise<{ ok: boolean; error?: string }> {
  if (rows.length === 0) return { ok: true };
  recordLocalRowEchoes(table, schoolId, rows, updatedAtMs);

  // Split into safe 400-row chunks and run up to 4 chunks in parallel
  const chunks: Record<string, unknown>[][] = [];
  for (let i = 0; i < rows.length; i += UPSERT_CHUNK_SIZE) {
    chunks.push(rows.slice(i, i + UPSERT_CHUNK_SIZE));
  }

  const failedRows: Record<string, unknown>[] = [];
  let lastError: string | undefined;

  const PARALLEL = 4;
  for (let i = 0; i < chunks.length; i += PARALLEL) {
    const batch = chunks.slice(i, i + PARALLEL);
    const results = await Promise.all(
      batch.map((chunk) => upsertRowChunkWithRetry(table, onConflict, chunk, 2))
    );
    results.forEach((res, idx) => {
      if (!res.ok) {
        lastError = res.error;
        failedRows.push(...batch[idx]);
      }
    });
  }

  if (failedRows.length > 0) {
    if (queueOnFailure) {
      enqueueFailedRowMutations(table, schoolId, onConflict, failedRows, updatedAtMs);
    }
    return { ok: false, error: lastError };
  }

  return { ok: true };
}

// =========================================================================
// 5. ROW MAPPERS & PUBLIC INSTANT-SAVE WRITERS
// =========================================================================

function toAttendanceDbRow(
  schoolId: string,
  rec: StudentAttendanceRecord,
  updatedAtMs: number,
  nowIso: string
): Record<string, unknown> {
  const cleanDate = String(rec.date || '').trim();
  return {
    school_id: schoolId,
    student_id: String(rec.studentId || '').trim(),
    att_date: cleanDate,
    att_month: cleanDate.length >= 7 ? cleanDate.slice(0, 7) : '',
    record_id: String(rec.id || `att_${rec.studentId}_${cleanDate}`),
    class_name: String(rec.className || ''),
    section: String(rec.section || 'A'),
    status: normalizeStatus(rec.status),
    marked_at: String(rec.markedAt || ''),
    marked_by: String(rec.markedBy || ''),
    method: rec.method === 'QR' ? 'QR' : 'REGISTER',
    is_deleted: false,
    updated_at_ms: updatedAtMs,
    updated_at: nowIso,
  };
}

export function fromAttendanceDbRow(row: Record<string, unknown>): StudentAttendanceRecord {
  const studentId = String(row.student_id || '').trim();
  const date = String(row.att_date || '').trim();
  return {
    id: String(row.record_id || `att_${studentId}_${date}`),
    studentId,
    className: String(row.class_name || ''),
    section: String(row.section || 'A'),
    date,
    status: normalizeStatus(row.status),
    markedAt: String(row.marked_at || ''),
    markedBy: String(row.marked_by || ''),
    method: row.method === 'QR' ? 'QR' : 'REGISTER',
  };
}

export async function saveStudentAttendanceDiffToRowTable(
  targetSchoolId: string,
  diff: AttendanceRowDiff,
  updatedAtMs: number
): Promise<{ ok: boolean; error?: string }> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const nowIso = new Date().toISOString();
  const rows: Record<string, unknown>[] = [];

  for (const rec of diff.upserted) {
    if (!rec?.studentId || !rec?.date) continue;
    rows.push(toAttendanceDbRow(schoolId, rec, updatedAtMs, nowIso));
  }
  for (const del of diff.deleted) {
    if (!del?.studentId || !del?.date) continue;
    const cleanDate = del.date.trim();
    rows.push({
      school_id: schoolId,
      student_id: del.studentId.trim(),
      att_date: cleanDate,
      att_month: cleanDate.length >= 7 ? cleanDate.slice(0, 7) : '',
      record_id: `att_${del.studentId}_${cleanDate}`,
      status: 'ABSENT',
      is_deleted: true,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }

  return upsertTableRowsBatched(
    'mmps_student_attendance',
    schoolId,
    'school_id,student_id,att_date',
    rows,
    updatedAtMs,
    true
  );
}

export async function saveExamMarksDiffToRowTable(
  targetSchoolId: string,
  diff: GenericIdRowDiff<ExamMark>,
  updatedAtMs: number
): Promise<{ ok: boolean; error?: string }> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const nowIso = new Date().toISOString();
  const rows: Record<string, unknown>[] = [];

  for (const rec of diff.upserted) {
    if (!rec?.id) continue;
    rows.push({
      school_id: schoolId,
      record_id: rec.id,
      exam_id: String(rec.examId || ''),
      student_id: String(rec.studentId || ''),
      class_name: String(rec.className || ''),
      subject: String(rec.subject || ''),
      payload: stripUndefinedDeep(rec as unknown as Record<string, unknown>),
      is_deleted: false,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }
  for (const id of diff.deletedIds) {
    if (!id) continue;
    rows.push({
      school_id: schoolId,
      record_id: id,
      payload: {},
      is_deleted: true,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }

  return upsertTableRowsBatched(
    'mmps_exam_marks',
    schoolId,
    'school_id,record_id',
    rows,
    updatedAtMs,
    true
  );
}

export async function saveFeeRecordsDiffToRowTable(
  targetSchoolId: string,
  diff: GenericIdRowDiff<FeeRecord>,
  updatedAtMs: number
): Promise<{ ok: boolean; error?: string }> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const nowIso = new Date().toISOString();
  const rows: Record<string, unknown>[] = [];

  for (const rec of diff.upserted) {
    if (!rec?.id) continue;
    rows.push({
      school_id: schoolId,
      record_id: rec.id,
      student_id: String(rec.studentId || ''),
      receipt_no: String(rec.receiptNo || ''),
      academic_year: String(rec.academicYear || ''),
      payment_date: String(rec.paymentDate || ''),
      payload: stripUndefinedDeep(rec as unknown as Record<string, unknown>),
      is_deleted: false,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }
  for (const id of diff.deletedIds) {
    if (!id) continue;
    rows.push({
      school_id: schoolId,
      record_id: id,
      payload: {},
      is_deleted: true,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }

  return upsertTableRowsBatched(
    'mmps_fee_records',
    schoolId,
    'school_id,record_id',
    rows,
    updatedAtMs,
    true
  );
}

export async function saveSalaryRecordsDiffToRowTable(
  targetSchoolId: string,
  diff: GenericIdRowDiff<SalaryRecord>,
  updatedAtMs: number
): Promise<{ ok: boolean; error?: string }> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const nowIso = new Date().toISOString();
  const rows: Record<string, unknown>[] = [];

  for (const rec of diff.upserted) {
    if (!rec?.id) continue;
    rows.push({
      school_id: schoolId,
      record_id: rec.id,
      teacher_id: String(rec.teacherId || ''),
      salary_month: String(rec.month || ''),
      salary_year: String(rec.year || ''),
      payload: stripUndefinedDeep(rec as unknown as Record<string, unknown>),
      is_deleted: false,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }
  for (const id of diff.deletedIds) {
    if (!id) continue;
    rows.push({
      school_id: schoolId,
      record_id: id,
      payload: {},
      is_deleted: true,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }

  return upsertTableRowsBatched(
    'mmps_salary_records',
    schoolId,
    'school_id,record_id',
    rows,
    updatedAtMs,
    true
  );
}

export async function saveStudentsDiffToRowTable(
  targetSchoolId: string,
  diff: GenericIdRowDiff<Student>,
  updatedAtMs: number
): Promise<{ ok: boolean; error?: string }> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const nowIso = new Date().toISOString();
  const rows: Record<string, unknown>[] = [];

  for (const rec of diff.upserted) {
    if (!rec?.id) continue;
    rows.push({
      school_id: schoolId,
      record_id: rec.id,
      admission_no: String(rec.admissionNo || ''),
      class_name: String(rec.className || ''),
      section: String(rec.section || 'A'),
      student_name: `${rec.firstName || ''} ${rec.lastName || ''}`.trim(),
      guardian_phone: String(rec.guardianPhone || ''),
      payload: stripUndefinedDeep(rec as unknown as Record<string, unknown>),
      is_deleted: false,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }
  for (const id of diff.deletedIds) {
    if (!id) continue;
    rows.push({
      school_id: schoolId,
      record_id: id,
      payload: {},
      is_deleted: true,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }

  return upsertTableRowsBatched(
    'mmps_students',
    schoolId,
    'school_id,record_id',
    rows,
    updatedAtMs,
    true
  );
}

export async function saveExpensesDiffToRowTable(
  targetSchoolId: string,
  diff: GenericIdRowDiff<ExpenseRecord>,
  updatedAtMs: number
): Promise<{ ok: boolean; error?: string }> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const nowIso = new Date().toISOString();
  const rows: Record<string, unknown>[] = [];

  for (const rec of diff.upserted) {
    if (!rec?.id) continue;
    rows.push({
      school_id: schoolId,
      record_id: rec.id,
      expense_date: String(rec.date || ''),
      category: String(rec.category || ''),
      amount: Number(rec.amount || 0),
      payload: stripUndefinedDeep(rec as unknown as Record<string, unknown>),
      is_deleted: false,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }
  for (const id of diff.deletedIds) {
    if (!id) continue;
    rows.push({
      school_id: schoolId,
      record_id: id,
      payload: {},
      is_deleted: true,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }

  return upsertTableRowsBatched(
    'mmps_expenses',
    schoolId,
    'school_id,record_id',
    rows,
    updatedAtMs,
    true
  );
}

export async function saveIncomeRecordsDiffToRowTable(
  targetSchoolId: string,
  diff: GenericIdRowDiff<SchoolIncomeRecord>,
  updatedAtMs: number
): Promise<{ ok: boolean; error?: string }> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const nowIso = new Date().toISOString();
  const rows: Record<string, unknown>[] = [];

  for (const rec of diff.upserted) {
    if (!rec?.id) continue;
    rows.push({
      school_id: schoolId,
      record_id: rec.id,
      income_date: String(rec.date || ''),
      category: String(rec.category || ''),
      voucher_no: String(rec.voucherNo || ''),
      amount: Number(rec.amount || 0),
      payload: stripUndefinedDeep(rec as unknown as Record<string, unknown>),
      is_deleted: false,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }
  for (const id of diff.deletedIds) {
    if (!id) continue;
    rows.push({
      school_id: schoolId,
      record_id: id,
      payload: {},
      is_deleted: true,
      updated_at_ms: updatedAtMs,
      updated_at: nowIso,
    });
  }

  return upsertTableRowsBatched(
    'mmps_income_records',
    schoolId,
    'school_id,record_id',
    rows,
    updatedAtMs,
    true
  );
}

export async function flushPendingRowQueue(targetSchoolId: string): Promise<{
  flushedCount: number;
  remainingCount: number;
}> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const queue = readPendingRowQueue();
  const entries = Object.entries(queue).filter(([, item]) => item.schoolId === schoolId);
  if (entries.length === 0) {
    return { flushedCount: 0, remainingCount: 0 };
  }

  // Group by table
  const byTable = new Map<
    RowTableName,
    { onConflict: string; keys: string[]; rows: Record<string, unknown>[] }
  >();
  for (const [k, item] of entries) {
    const existing = byTable.get(item.table) || {
      onConflict: item.onConflict,
      keys: [],
      rows: [],
    };
    existing.keys.push(k);
    existing.rows.push(item.row);
    byTable.set(item.table, existing);
  }

  let flushedCount = 0;
  const nextQueue = readPendingRowQueue();

  for (const [table, group] of byTable.entries()) {
    const res = await upsertTableRowsBatched(
      table,
      schoolId,
      group.onConflict,
      group.rows,
      Date.now(),
      false
    );
    if (res.ok) {
      for (const k of group.keys) {
        delete nextQueue[k];
        flushedCount += 1;
      }
    }
  }

  writePendingRowQueue(nextQueue);
  const remainingCount = Object.values(nextQueue).filter((i) => i.schoolId === schoolId).length;
  return { flushedCount, remainingCount };
}

// =========================================================================
// 6. FULL PAGINATED READERS (Never truncated by PostgREST 1,000-row limit!)
// =========================================================================

const PAGE_SIZE = 1000;

async function fetchAllRowsPaginated<T = Record<string, unknown>>(
  table: RowTableName,
  schoolId: string,
  selectColumns: string,
  orderColumn: string
): Promise<{ ok: boolean; rows: T[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, rows: [], error: 'Supabase not configured' };

  try {
    const { count, error: countErr } = await client
      .from(table)
      .select(orderColumn, { count: 'exact', head: true })
      .eq('school_id', schoolId);

    if (countErr) {
      return { ok: false, rows: [], error: countErr.message };
    }

    const total = count || 0;
    if (total === 0) {
      return { ok: true, rows: [] };
    }

    const totalPages = Math.ceil(total / PAGE_SIZE);
    const allRows: T[] = [];
    const PARALLEL = 6;

    for (let pageStart = 0; pageStart < totalPages; pageStart += PARALLEL) {
      const pageIndices: number[] = [];
      for (let p = pageStart; p < Math.min(totalPages, pageStart + PARALLEL); p += 1) {
        pageIndices.push(p);
      }

      const pageResults = await Promise.all(
        pageIndices.map(async (pageIdx) => {
          const from = pageIdx * PAGE_SIZE;
          const to = from + PAGE_SIZE - 1;
          return client
            .from(table)
            .select(selectColumns)
            .eq('school_id', schoolId)
            .order(orderColumn, { ascending: true })
            .range(from, to);
        })
      );

      for (const res of pageResults) {
        if (res.error) {
          return { ok: false, rows: [], error: res.error.message };
        }
        if (Array.isArray(res.data)) {
          for (const item of res.data) {
            allRows.push(item as unknown as T);
          }
        }
      }
    }

    return { ok: true, rows: allRows };
  } catch (err) {
    return {
      ok: false,
      rows: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function loadAllStudentAttendanceFromRowTable(targetSchoolId: string): Promise<{
  ok: boolean;
  active: StudentAttendanceRecord[];
  deletedKeys: Set<string>;
  maxUpdatedAtMs: number;
}> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const res = await fetchAllRowsPaginated<Record<string, unknown>>(
    'mmps_student_attendance',
    schoolId,
    'student_id,att_date,record_id,class_name,section,status,marked_at,marked_by,method,is_deleted,updated_at_ms',
    'att_date'
  );
  if (!res.ok) {
    return { ok: false, active: [], deletedKeys: new Set(), maxUpdatedAtMs: 0 };
  }

  const active: StudentAttendanceRecord[] = [];
  const deletedKeys = new Set<string>();
  let maxUpdatedAtMs = 0;

  for (const row of res.rows) {
    const ts = Number(row.updated_at_ms || 0);
    if (ts > maxUpdatedAtMs) maxUpdatedAtMs = ts;
    const key = `${String(row.student_id || '').trim()}__${String(row.att_date || '').trim()}`;
    if (row.is_deleted) {
      deletedKeys.add(key);
    } else if (row.student_id && row.att_date) {
      active.push(fromAttendanceDbRow(row));
    }
  }

  return { ok: true, active, deletedKeys, maxUpdatedAtMs };
}

async function loadGenericJsonbTable<T extends { id: string }>(
  table:
    | 'mmps_exam_marks'
    | 'mmps_fee_records'
    | 'mmps_salary_records'
    | 'mmps_students'
    | 'mmps_expenses'
    | 'mmps_income_records',
  targetSchoolId: string
): Promise<{
  ok: boolean;
  active: T[];
  deletedIds: Set<string>;
  maxUpdatedAtMs: number;
}> {
  const schoolId = cleanSchoolId(targetSchoolId);
  const res = await fetchAllRowsPaginated<Record<string, unknown>>(
    table,
    schoolId,
    'record_id,payload,is_deleted,updated_at_ms',
    'record_id'
  );
  if (!res.ok) {
    return { ok: false, active: [], deletedIds: new Set(), maxUpdatedAtMs: 0 };
  }

  const active: T[] = [];
  const deletedIds = new Set<string>();
  let maxUpdatedAtMs = 0;

  for (const row of res.rows) {
    const ts = Number(row.updated_at_ms || 0);
    if (ts > maxUpdatedAtMs) maxUpdatedAtMs = ts;
    const recId = String(row.record_id || '').trim();
    if (!recId) continue;
    if (row.is_deleted) {
      deletedIds.add(recId);
    } else if (row.payload && typeof row.payload === 'object') {
      active.push({ ...(row.payload as Record<string, unknown>), id: recId } as T);
    }
  }

  return { ok: true, active, deletedIds, maxUpdatedAtMs };
}

export function loadAllExamMarksFromRowTable(targetSchoolId: string) {
  return loadGenericJsonbTable<ExamMark>('mmps_exam_marks', targetSchoolId);
}

export function loadAllFeeRecordsFromRowTable(targetSchoolId: string) {
  return loadGenericJsonbTable<FeeRecord>('mmps_fee_records', targetSchoolId);
}

export function loadAllSalaryRecordsFromRowTable(targetSchoolId: string) {
  return loadGenericJsonbTable<SalaryRecord>('mmps_salary_records', targetSchoolId);
}

export function loadAllStudentsFromRowTable(targetSchoolId: string) {
  return loadGenericJsonbTable<Student>('mmps_students', targetSchoolId);
}

export function loadAllExpensesFromRowTable(targetSchoolId: string) {
  return loadGenericJsonbTable<ExpenseRecord>('mmps_expenses', targetSchoolId);
}

export function loadAllIncomeRecordsFromRowTable(targetSchoolId: string) {
  return loadGenericJsonbTable<SchoolIncomeRecord>('mmps_income_records', targetSchoolId);
}

// =========================================================================
// 7. ZERO-LOSS MERGE + AUTO-MIGRATION HELPERS
// =========================================================================

export function mergeAttendanceWithRowTable(
  legacyRows: StudentAttendanceRecord[],
  dbActive: StudentAttendanceRecord[],
  dbDeletedKeys: Set<string>
): {
  merged: StudentAttendanceRecord[];
  missingFromDb: StudentAttendanceRecord[];
} {
  const byKey = new Map<string, StudentAttendanceRecord>();
  const dbActiveKeys = new Set<string>();

  for (const rec of dbActive) {
    if (!rec?.studentId || !rec?.date) continue;
    const k = `${rec.studentId}__${rec.date}`;
    dbActiveKeys.add(k);
    byKey.set(k, rec);
  }

  const missingFromDb: StudentAttendanceRecord[] = [];
  for (const rec of legacyRows || []) {
    if (!rec?.studentId || !rec?.date) continue;
    const k = `${rec.studentId}__${rec.date}`;
    if (dbDeletedKeys.has(k) || dbActiveKeys.has(k)) continue;
    byKey.set(k, rec);
    missingFromDb.push(rec);
  }

  return {
    merged: Array.from(byKey.values()),
    missingFromDb,
  };
}

export function mergeIdRecordsWithRowTable<T extends { id: string }>(
  legacyRows: T[],
  dbActive: T[],
  dbDeletedIds: Set<string>
): {
  merged: T[];
  missingFromDb: T[];
} {
  const byId = new Map<string, T>();
  const dbActiveIds = new Set<string>();

  for (const rec of dbActive) {
    if (!rec?.id) continue;
    dbActiveIds.add(rec.id);
    byId.set(rec.id, rec);
  }

  const missingFromDb: T[] = [];
  for (const rec of legacyRows || []) {
    if (!rec?.id) continue;
    if (dbDeletedIds.has(rec.id) || dbActiveIds.has(rec.id)) continue;
    byId.set(rec.id, rec);
    missingFromDb.push(rec);
  }

  return {
    merged: Array.from(byId.values()),
    missingFromDb,
  };
}

// =========================================================================
// 8. LIVE ROW-LEVEL REALTIME SUBSCRIBER (Zero full-array resets!)
// =========================================================================

export interface RowTableRealtimeHandlers {
  onAttendanceRow: (event: {
    isDeleted: boolean;
    studentId: string;
    date: string;
    record?: StudentAttendanceRecord;
    updatedAtMs: number;
  }) => void;
  onExamMarkRow: (event: {
    isDeleted: boolean;
    recordId: string;
    record?: ExamMark;
    updatedAtMs: number;
  }) => void;
  onFeeRecordRow: (event: {
    isDeleted: boolean;
    recordId: string;
    record?: FeeRecord;
    updatedAtMs: number;
  }) => void;
  onSalaryRecordRow: (event: {
    isDeleted: boolean;
    recordId: string;
    record?: SalaryRecord;
    updatedAtMs: number;
  }) => void;
  onStudentRow?: (event: {
    isDeleted: boolean;
    recordId: string;
    record?: Student;
    updatedAtMs: number;
  }) => void;
  onExpenseRow?: (event: {
    isDeleted: boolean;
    recordId: string;
    record?: ExpenseRecord;
    updatedAtMs: number;
  }) => void;
  onIncomeRecordRow?: (event: {
    isDeleted: boolean;
    recordId: string;
    record?: SchoolIncomeRecord;
    updatedAtMs: number;
  }) => void;
}

export function subscribeSupabaseRowTables(
  targetSchoolId: string,
  handlers: RowTableRealtimeHandlers
): () => void {
  const client = getSupabaseClient();
  if (!client || !isSupabaseEnabled()) return () => {};

  const schoolId = cleanSchoolId(targetSchoolId);
  let channel: RealtimeChannel | null = null;

  try {
    channel = client
      .channel(`mmps_row_tables_${schoolId}_${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mmps_student_attendance',
          filter: `school_id=eq.${schoolId}`,
        },
        (change) => {
          const row = (change.new || change.old) as Record<string, unknown> | undefined;
          if (!row || !row.student_id || !row.att_date) return;
          const updatedAtMs = Number(row.updated_at_ms || Date.now());
          if (isOwnRecentRowEcho('mmps_student_attendance', schoolId, row, updatedAtMs)) return;
          const isDeleted = change.eventType === 'DELETE' || Boolean(row.is_deleted);
          handlers.onAttendanceRow({
            isDeleted,
            studentId: String(row.student_id).trim(),
            date: String(row.att_date).trim(),
            record: isDeleted ? undefined : fromAttendanceDbRow(row),
            updatedAtMs,
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mmps_exam_marks',
          filter: `school_id=eq.${schoolId}`,
        },
        (change) => {
          const row = (change.new || change.old) as Record<string, unknown> | undefined;
          if (!row || !row.record_id) return;
          const updatedAtMs = Number(row.updated_at_ms || Date.now());
          if (isOwnRecentRowEcho('mmps_exam_marks', schoolId, row, updatedAtMs)) return;
          const isDeleted = change.eventType === 'DELETE' || Boolean(row.is_deleted);
          const recId = String(row.record_id).trim();
          handlers.onExamMarkRow({
            isDeleted,
            recordId: recId,
            record:
              !isDeleted && row.payload && typeof row.payload === 'object'
                ? ({ ...(row.payload as Record<string, unknown>), id: recId } as ExamMark)
                : undefined,
            updatedAtMs,
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mmps_fee_records',
          filter: `school_id=eq.${schoolId}`,
        },
        (change) => {
          const row = (change.new || change.old) as Record<string, unknown> | undefined;
          if (!row || !row.record_id) return;
          const updatedAtMs = Number(row.updated_at_ms || Date.now());
          if (isOwnRecentRowEcho('mmps_fee_records', schoolId, row, updatedAtMs)) return;
          const isDeleted = change.eventType === 'DELETE' || Boolean(row.is_deleted);
          const recId = String(row.record_id).trim();
          handlers.onFeeRecordRow({
            isDeleted,
            recordId: recId,
            record:
              !isDeleted && row.payload && typeof row.payload === 'object'
                ? ({ ...(row.payload as Record<string, unknown>), id: recId } as FeeRecord)
                : undefined,
            updatedAtMs,
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mmps_salary_records',
          filter: `school_id=eq.${schoolId}`,
        },
        (change) => {
          const row = (change.new || change.old) as Record<string, unknown> | undefined;
          if (!row || !row.record_id) return;
          const updatedAtMs = Number(row.updated_at_ms || Date.now());
          if (isOwnRecentRowEcho('mmps_salary_records', schoolId, row, updatedAtMs)) return;
          const isDeleted = change.eventType === 'DELETE' || Boolean(row.is_deleted);
          const recId = String(row.record_id).trim();
          handlers.onSalaryRecordRow({
            isDeleted,
            recordId: recId,
            record:
              !isDeleted && row.payload && typeof row.payload === 'object'
                ? ({ ...(row.payload as Record<string, unknown>), id: recId } as SalaryRecord)
                : undefined,
            updatedAtMs,
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mmps_students',
          filter: `school_id=eq.${schoolId}`,
        },
        (change) => {
          if (!handlers.onStudentRow) return;
          const row = (change.new || change.old) as Record<string, unknown> | undefined;
          if (!row || !row.record_id) return;
          const updatedAtMs = Number(row.updated_at_ms || Date.now());
          if (isOwnRecentRowEcho('mmps_students', schoolId, row, updatedAtMs)) return;
          const isDeleted = change.eventType === 'DELETE' || Boolean(row.is_deleted);
          const recId = String(row.record_id).trim();
          handlers.onStudentRow({
            isDeleted,
            recordId: recId,
            record:
              !isDeleted && row.payload && typeof row.payload === 'object'
                ? ({ ...(row.payload as Record<string, unknown>), id: recId } as Student)
                : undefined,
            updatedAtMs,
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mmps_expenses',
          filter: `school_id=eq.${schoolId}`,
        },
        (change) => {
          if (!handlers.onExpenseRow) return;
          const row = (change.new || change.old) as Record<string, unknown> | undefined;
          if (!row || !row.record_id) return;
          const updatedAtMs = Number(row.updated_at_ms || Date.now());
          if (isOwnRecentRowEcho('mmps_expenses', schoolId, row, updatedAtMs)) return;
          const isDeleted = change.eventType === 'DELETE' || Boolean(row.is_deleted);
          const recId = String(row.record_id).trim();
          handlers.onExpenseRow({
            isDeleted,
            recordId: recId,
            record:
              !isDeleted && row.payload && typeof row.payload === 'object'
                ? ({ ...(row.payload as Record<string, unknown>), id: recId } as ExpenseRecord)
                : undefined,
            updatedAtMs,
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mmps_income_records',
          filter: `school_id=eq.${schoolId}`,
        },
        (change) => {
          if (!handlers.onIncomeRecordRow) return;
          const row = (change.new || change.old) as Record<string, unknown> | undefined;
          if (!row || !row.record_id) return;
          const updatedAtMs = Number(row.updated_at_ms || Date.now());
          if (isOwnRecentRowEcho('mmps_income_records', schoolId, row, updatedAtMs)) return;
          const isDeleted = change.eventType === 'DELETE' || Boolean(row.is_deleted);
          const recId = String(row.record_id).trim();
          handlers.onIncomeRecordRow({
            isDeleted,
            recordId: recId,
            record:
              !isDeleted && row.payload && typeof row.payload === 'object'
                ? ({ ...(row.payload as Record<string, unknown>), id: recId } as SchoolIncomeRecord)
                : undefined,
            updatedAtMs,
          });
        }
      )
      .subscribe();
  } catch {
    return () => {};
  }

  return () => {
    if (channel) {
      void client.removeChannel(channel);
    }
  };
}
