import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  browserPopupRedirectResolver,
  getRedirectResult,
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestoreQuotaError,
  OperationType,
  SCHOOL_ID,
  SUPER_ADMIN_EMAIL,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  AcademicOpsPayload,
  AccessControlPayload,
  AuthorizedEmailDoc,
  CoreDirectoryPayload,
  DEFAULT_PORTAL_PASSWORD,
  DEFAULT_PORTAL_PERMISSIONS,
  FinanceDataPayload,
  HomeworkAttachment,
  Language,
  MediaDoc,
  MemberDoc,
  ModuleId,
  SchoolTenantDoc,
  StudentsDataPayload,
  UserRole,
} from '../types/erp';
import {
  compressDocumentImageToDataUri,
  compressImageToDataUri,
  detectHomeworkFileType,
  generateId,
  readFileAsDataUri,
  todayIso,
} from '../lib/mediaUtils';
import { getLinkedSiblingsForStudent, getPrimarySiblingMobile } from '../lib/siblingUtils';
import { DEFAULT_MP_SCHOOL_HOLIDAYS } from '../lib/academicAutoGenerators';
import { loadModuleFromIndexedDb, saveModuleToIndexedDb } from '../lib/unlimitedLocalDb';
import {
  clearSupabaseCatchupNeeded,
  getSupabaseCatchupModulesForSchool,
  getWebCloudDocId,
  readModuleFromFirestore,
  reassembleModuleSnapshot,
  writeModuleToFirestore,
} from '../lib/cloudSyncUtils';
import {
  deleteMediaFromSupabase,
  fetchMediaByIdFromSupabase,
  isSupabaseEnabled,
  loadMediaFromSupabase,
  readModuleFromSupabase,
  readModuleTimestampFromSupabase,
  saveMediaToSupabase,
  subscribeSupabaseModules,
  writeModuleToSupabase,
} from '../lib/supabaseClient';
import {
  detectAcademicOpsRowFastPath,
  detectFinanceRowFastPath,
  detectStudentsRowFastPath,
  diffRecordsById,
  diffStudentAttendance,
  flushPendingRowQueue,
  loadAllExamMarksFromRowTable,
  loadAllExpensesFromRowTable,
  loadAllFeeRecordsFromRowTable,
  loadAllIncomeRecordsFromRowTable,
  loadAllSalaryRecordsFromRowTable,
  loadAllStudentAttendanceFromRowTable,
  loadAllStudentsFromRowTable,
  mergeAttendanceWithRowTable,
  mergeIdRecordsWithRowTable,
  probeSupabaseRowTables,
  RowTablesStatus,
  saveExamMarksDiffToRowTable,
  saveExpensesDiffToRowTable,
  saveFeeRecordsDiffToRowTable,
  saveIncomeRecordsDiffToRowTable,
  saveSalaryRecordsDiffToRowTable,
  saveStudentAttendanceDiffToRowTable,
  saveStudentsDiffToRowTable,
  subscribeSupabaseRowTables,
} from '../lib/supabaseRowTables';
import {
  CloudDailyBackupMeta,
  diffAndUpdateFeeLedger,
  diffAndUpdateGenericLedger,
  diffAndUpdateNoticeLedger,
  diffAndUpdateStudentLedger,
  ExamLedgerMap,
  ExamMarkLedgerMap,
  ExamScheduleLedgerMap,
  ExpenseLedgerMap,
  FeeLedgerMap,
  HolidayLedgerMap,
  IncomeLedgerMap,
  listCloudDailyBackups,
  loadAtomicLedgerFromCloud,
  loadCloudDailyBackupSnapshot,
  loadLocalLedgerSync,
  mergeLedgers,
  mergeRecordsWithLedger,
  NoticeLedgerMap,
  SalaryLedgerMap,
  saveAtomicLedgerToCloud,
  saveCloudDailyBackupSnapshot,
  saveLocalLedgerSync,
  StudentLedgerMap,
} from '../lib/atomicLedger';
import {
  absorbLegacyCollectionLedger,
  applyUniversalLedgerToModule,
  buildUniversalLedgerFromModule,
  diffAndUpdateUniversalLedger,
  loadBestLocalUniversalLedger,
  loadLocalUniversalLedgerSync,
  loadUniversalLedgerFromCloud,
  mergeUniversalLedgers,
  ModuleUniversalLedger,
  persistLocalUniversalLedger,
  saveUniversalLedgerToCloud,
  seedMissingBaselineIntoUniversalLedger,
} from '../lib/universalLedger';
import {
  CoreDirectoryFormatMeta,
  normalizeAcademicOps,
  normalizeAccessControl,
  normalizeCoreDirectory,
  normalizeFinanceData,
  normalizeStudentsData,
  serializeCoreDirectoryForFirestore,
  stripUndefinedDeep,
} from '../lib/normalizePayload';

export const DEFAULT_CORE_DIRECTORY: CoreDirectoryPayload = {
  settings: {
    schoolName: 'Madani Memorial Public School',
    tagLine: 'Knowledge · Character · Excellence',
    address: 'Nagora, Tehsil Badnawar',
    district: 'Dhar',
    state: 'Madhya Pradesh',
    pinCode: '454001',
    phone: '',
    email: SUPER_ADMIN_EMAIL,
    affiliationBoard: 'MPBSE / CBSE',
    affiliationNo: '',
    uDiseCode: '',
    activeAcademicYear: '2026-27',
    principalName: '',
    logoPath: '',
  },
  sessions: [
    { id: 'sess_2024_25', name: '2024-25', startDate: '2024-04-01', endDate: '2025-03-31', isActive: false },
    { id: 'sess_2025_26', name: '2025-26', startDate: '2025-04-01', endDate: '2026-03-31', isActive: false },
    { id: 'sess_2026_27', name: '2026-27', startDate: '2026-04-01', endDate: '2027-03-31', isActive: true },
    { id: 'sess_2027_28', name: '2027-28', startDate: '2027-04-01', endDate: '2028-03-31', isActive: false },
  ],
  classes: [
    { id: 'cls_nur', name: 'Nursery', order: 1, sections: ['A'] },
    { id: 'cls_lkg', name: 'LKG', order: 2, sections: ['A'] },
    { id: 'cls_ukg', name: 'UKG', order: 3, sections: ['A'] },
    { id: 'cls_1', name: 'Class 1', order: 4, sections: ['A', 'B'] },
    { id: 'cls_2', name: 'Class 2', order: 5, sections: ['A', 'B'] },
    { id: 'cls_3', name: 'Class 3', order: 6, sections: ['A', 'B'] },
    { id: 'cls_4', name: 'Class 4', order: 7, sections: ['A', 'B'] },
    { id: 'cls_5', name: 'Class 5', order: 8, sections: ['A', 'B'] },
    { id: 'cls_6', name: 'Class 6', order: 9, sections: ['A', 'B'] },
    { id: 'cls_7', name: 'Class 7', order: 10, sections: ['A', 'B'] },
    { id: 'cls_8', name: 'Class 8', order: 11, sections: ['A', 'B'] },
    { id: 'cls_9', name: 'Class 9', order: 12, sections: ['A'] },
    { id: 'cls_10', name: 'Class 10', order: 13, sections: ['A'] },
  ],
  sections: [
    { id: 'sec_a', name: 'A' },
    { id: 'sec_b', name: 'B' },
    { id: 'sec_c', name: 'C' },
  ],
  subjects: [
    { id: 'sub_hin', name: 'Hindi', code: 'HIN', maxMarks: 100 },
    { id: 'sub_eng', name: 'English', code: 'ENG', maxMarks: 100 },
    { id: 'sub_math', name: 'Mathematics', code: 'MAT', maxMarks: 100 },
    { id: 'sub_sci', name: 'Science', code: 'SCI', maxMarks: 100 },
    { id: 'sub_sst', name: 'Social Science', code: 'SST', maxMarks: 100 },
    { id: 'sub_san', name: 'Sanskrit', code: 'SAN', maxMarks: 100 },
    { id: 'sub_comp', name: 'Computer', code: 'CMP', maxMarks: 100 },
  ],
  teachers: [],
  notices: [],
  homework: [],
  transportRoutes: [
    { id: 'rte_nagora', routeName: 'Nagora (Local)', vehicleNo: 'Local / Self', stops: ['Nagora'], monthlyFee: 0 },
    { id: 'rte_palwada', routeName: 'Palwada', vehicleNo: 'MP-11-BUS-01', stops: ['Palwada'], monthlyFee: 200 },
    { id: 'rte_badagara', routeName: 'Badagara', vehicleNo: 'MP-11-BUS-01', stops: ['Badagara'], monthlyFee: 250 },
    { id: 'rte_nogawa', routeName: 'Nogawa', vehicleNo: 'MP-11-BUS-02', stops: ['Nogawa'], monthlyFee: 300 },
    { id: 'rte_babarda', routeName: 'Babarda', vehicleNo: 'MP-11-BUS-02', stops: ['Babarda'], monthlyFee: 350 },
  ],
  routeFeeGroups: [
    {
      id: 'cat_nagora',
      name: 'Nagora',
      monthlyFee: 0,
      description: 'नागोरा (Local Village Category)',
      classFees: {
        Nursery: 5500,
        LKG: 5800,
        UKG: 6000,
        'Class 1': 6500,
        'Class 2': 6800,
        'Class 3': 7000,
        'Class 4': 7200,
        'Class 5': 7500,
        'Class 6': 8000,
        'Class 7': 8500,
        'Class 8': 9000,
        'Class 9': 10500,
        'Class 10': 11500,
      },
    },
    {
      id: 'cat_palwada',
      name: 'Palwada',
      monthlyFee: 200,
      description: 'पलवाड़ा (Palwada Village Category)',
      classFees: {
        Nursery: 7500,
        LKG: 7800,
        UKG: 8000,
        'Class 1': 8500,
        'Class 2': 8800,
        'Class 3': 9000,
        'Class 4': 9200,
        'Class 5': 9500,
        'Class 6': 10000,
        'Class 7': 10500,
        'Class 8': 11000,
        'Class 9': 12500,
        'Class 10': 13500,
      },
    },
    {
      id: 'cat_badagara',
      name: 'Badagara',
      monthlyFee: 250,
      description: 'बड़ागरा (Badagara Village Category)',
      classFees: {
        Nursery: 8000,
        LKG: 8300,
        UKG: 8500,
        'Class 1': 9000,
        'Class 2': 9300,
        'Class 3': 9500,
        'Class 4': 9700,
        'Class 5': 10000,
        'Class 6': 10500,
        'Class 7': 11000,
        'Class 8': 11500,
        'Class 9': 13000,
        'Class 10': 14000,
      },
    },
    {
      id: 'cat_nogawa',
      name: 'Nogawa',
      monthlyFee: 300,
      description: 'नोगावा (Nogawa Village Category)',
      classFees: {
        Nursery: 8500,
        LKG: 8800,
        UKG: 9000,
        'Class 1': 9500,
        'Class 2': 9800,
        'Class 3': 10000,
        'Class 4': 10200,
        'Class 5': 10500,
        'Class 6': 11000,
        'Class 7': 11500,
        'Class 8': 12000,
        'Class 9': 13500,
        'Class 10': 14500,
      },
    },
    {
      id: 'cat_babarda',
      name: 'Babarda',
      monthlyFee: 350,
      description: 'बबरदा (Babarda Village Category)',
      classFees: {
        Nursery: 9000,
        LKG: 9300,
        UKG: 9500,
        'Class 1': 10000,
        'Class 2': 10300,
        'Class 3': 10500,
        'Class 4': 10700,
        'Class 5': 11000,
        'Class 6': 11500,
        'Class 7': 12000,
        'Class 8': 12500,
        'Class 9': 14000,
        'Class 10': 15000,
      },
    },
  ],
  customTemplateConfigs: {},
};

export const DEFAULT_STUDENTS_DATA: StudentsDataPayload = {
  students: [],
  studentRouteMap: {},
  studentCustomFees: {},
  studentPreviousDues: {},
  studentDiscounts: {},
  admissionRequests: [],
};

export const DEFAULT_FINANCE_DATA: FinanceDataPayload = {
  feeRecords: [],
  feeStructures: [],
  expenses: [],
  salaries: [],
  incomeRecords: [],
};

export const DEFAULT_ACADEMIC_OPS: AcademicOpsPayload = {
  exams: [],
  examSchedules: [],
  examAttendance: [],
  examMarks: [],
  studentAttendance: [],
  teacherAttendance: [],
  timetableEntries: [],
  leaveRequests: [],
  libraryBooks: [],
  libraryIssues: [],
  holidays: DEFAULT_MP_SCHOOL_HOLIDAYS,
};

export const DEFAULT_ACCESS_CONTROL: AccessControlPayload = {
  roles: [
    { role: 'SUPER_ADMIN', label: 'Super Admin', description: 'Full school ownership, security, & access control' },
    { role: 'ADMIN', label: 'Principal / Admin', description: 'All academic, student, finance, & staff operations' },
    { role: 'TEACHER', label: 'Faculty / Teacher', description: 'Teacher Portal, attendance, marks entry, homework, timetable & notices' },
    { role: 'STUDENT', label: 'Student / Parent', description: 'Student Portal: Profile, Attendance %, Fees, Admit Card & Report Card' },
    { role: 'ACCOUNTANT', label: 'Accountant', description: 'Fee collection, structures, expenses & staff salaries' },
    { role: 'CLERK', label: 'Office Clerk', description: 'Admissions, ID cards, certificates & student records' },
  ],
  permissions: {
    SUPER_ADMIN: ['dashboard', 'students', 'attendance', 'finance', 'accounts', 'exams', 'faculty', 'academics', 'operations', 'documents', 'udise_plus', 'mp_registers', 'reports', 'schools', 'settings', 'admin'],
    ADMIN: ['dashboard', 'students', 'attendance', 'finance', 'accounts', 'exams', 'faculty', 'academics', 'operations', 'documents', 'udise_plus', 'mp_registers', 'reports', 'settings', 'admin'],
    TEACHER: ['dashboard', 'attendance', 'exams', 'academics', 'operations'],
    STUDENT: [
      'student_overview',
      'student_attendance',
      'student_fees',
      'student_admit_card',
      'student_report_card',
      'student_homework',
      'student_bus_tracking',
    ],
    ACCOUNTANT: ['dashboard', 'students', 'finance', 'accounts', 'reports'],
    CLERK: ['dashboard', 'students', 'attendance', 'exams', 'operations', 'documents', 'udise_plus', 'mp_registers'],
  },
  credentials: [],
  portalPermissions: { ...DEFAULT_PORTAL_PERMISSIONS },
  superAdminConfigured: true,
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_PRIMARY_SCHOOL_TENANT: SchoolTenantDoc = {
  id: SCHOOL_ID,
  code: 'MMPS-01',
  schoolName: 'Madani Memorial Public School',
  tagLine: 'Knowledge · Character · Excellence',
  address: 'Nagora, Tehsil Badnawar',
  district: 'Dhar',
  state: 'Madhya Pradesh',
  pinCode: '454001',
  phone: '',
  email: SUPER_ADMIN_EMAIL,
  uDiseCode: '',
  affiliationBoard: 'MPBSE / CBSE',
  principalName: 'Master Super Admin',
  adminLoginId: SUPER_ADMIN_EMAIL,
  adminPassword: '1234',
  isPrimary: true,
  isActive: true,
  planName: 'Master Owner (Primary School)',
  validUntil: 'Lifetime',
  createdAt: '2026-01-01',
};

type PayloadFormat = 'payload_object' | 'payload_json' | 'top_level';
export type StorageQuotaMode = 'HYBRID_SAVER' | 'LOCAL_UNLIMITED';

export interface LiveSaveNotice {
  state: 'idle' | 'saving' | 'saved' | 'offline';
  moduleId?: ModuleId;
  labelHi?: string;
  updatedAtMs: number;
}

const MODULE_LABEL_HI: Record<ModuleId, string> = {
  core_directory: 'स्टाफ / स्कूल डेटा',
  students_data: 'विद्यार्थी रिकॉर्ड',
  finance_data: 'फीस / सैलरी / हिसाब',
  academic_ops: 'परीक्षा / हाजिरी डेटा',
  access_control: 'सेटिंग्स / लॉगिन',
};

interface ErpContextValue {
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  unauthorizedAccount: boolean;
  member: MemberDoc | null;
  userRole: UserRole;
  schoolMemberUids: string[];
  lang: Language;
  setLang: (lang: Language) => void;
  activeSession: string;
  setActiveSession: (session: string) => void;
  syncStatus: 'connected' | 'syncing' | 'error';
  lastSyncedAt: string | null;
  syncError: string | null;
  pendingSyncCount: number;
  liveSaveNotice: LiveSaveNotice;
  waitForCloudSave: (moduleId?: ModuleId) => Promise<boolean>;
  cloudBackups: CloudDailyBackupMeta[];
  cloudBackupLoading: boolean;
  atomicLedgerStats: {
    studentEntries: number;
    deletedStudents: number;
    feeEntries: number;
    deletedFees: number;
  };
  createCloudDailyBackupNow: (note?: string) => Promise<boolean>;
  restoreCloudDailyBackup: (dateKey: string) => Promise<boolean>;
  refreshCloudBackupsList: () => Promise<void>;
  rowTablesStatus: RowTablesStatus | null;
  rowTablesMigrating: boolean;
  refreshRowTablesStatus: (runAutoMigrate?: boolean) => Promise<RowTablesStatus>;
  storageMode: StorageQuotaMode;
  setStorageMode: (mode: StorageQuotaMode) => void;
  downloadFullPcBackup: () => void;
  restoreFullPcBackup: (file: File) => Promise<boolean>;

  // Multi-School SaaS Master Support
  activeSchoolId: string;
  schoolsRegistry: SchoolTenantDoc[];
  currentSchoolTenant: SchoolTenantDoc;
  isMasterOwner: boolean;
  switchActiveSchool: (schoolId: string) => Promise<void>;
  saveSchoolTenant: (tenant: SchoolTenantDoc, isNew?: boolean) => Promise<void>;
  deleteSchoolTenant: (schoolId: string) => Promise<void>;

  coreDirectory: CoreDirectoryPayload;
  studentsData: StudentsDataPayload;
  financeData: FinanceDataPayload;
  academicOps: AcademicOpsPayload;
  accessControl: AccessControlPayload;
  mediaCache: Record<string, MediaDoc>;
  authorizedEmails: AuthorizedEmailDoc[];

  signInWithIdPin: (
    loginId: string,
    pinInput: string,
    portalMode?: 'ADMIN' | 'TEACHER' | 'STUDENT',
    targetSchoolId?: string
  ) => Promise<void>;
  resetSuperAdminPin: (newPin: string) => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  updateCoreDirectory: (updater: (prev: CoreDirectoryPayload) => CoreDirectoryPayload) => void;
  updateStudentsData: (updater: (prev: StudentsDataPayload) => StudentsDataPayload) => void;
  updateFinanceData: (updater: (prev: FinanceDataPayload) => FinanceDataPayload) => void;
  updateAcademicOps: (updater: (prev: AcademicOpsPayload) => AcademicOpsPayload) => void;
  updateAccessControl: (updater: (prev: AccessControlPayload) => AccessControlPayload) => void;
  uploadMediaPhoto: (
    entityType: 'STUDENT' | 'TEACHER' | 'SCHOOL_LOGO',
    entityKey: string,
    file: File
  ) => Promise<string>;
  uploadHomeworkFile: (entityKey: string, file: File) => Promise<HomeworkAttachment>;
  resolveCloudAttachmentUri: (url: string) => Promise<string | null>;
  deleteCloudAttachment: (url: string) => Promise<void>;
  addAuthorizedEmail: (email: string, role: UserRole, displayName?: string) => Promise<void>;
  toggleAuthorizedEmail: (docId: string, isActive: boolean) => Promise<void>;
  updateAuthorizedEmailRole: (docId: string, role: UserRole) => Promise<void>;
  removeAuthorizedEmail: (docId: string) => Promise<void>;
  reconnectAndPullSync: () => Promise<void>;
  retryPendingCloudSync: () => Promise<void>;
  forceFullSync: () => Promise<void>;
}

const ErpContext = createContext<ErpContextValue | null>(null);

function decodeModuleDoc<T extends object>(raw: Record<string, unknown> | undefined, defaults: T): { data: T; format: PayloadFormat } {
  if (!raw) return { data: defaults, format: 'payload_object' };
  if (typeof raw.payload === 'string') {
    try {
      const parsed = JSON.parse(raw.payload);
      return { data: { ...defaults, ...parsed }, format: 'payload_json' };
    } catch {
      return { data: defaults, format: 'payload_json' };
    }
  }
  if (raw.payload && typeof raw.payload === 'object' && !Array.isArray(raw.payload)) {
    return { data: { ...defaults, ...(raw.payload as Partial<T>) }, format: 'payload_object' };
  }
  // Check if keys exist directly at top-level
  const keys = Object.keys(defaults);
  const hasTopLevelKey = keys.some((k) => k in raw);
  if (hasTopLevelKey) {
    const picked: Record<string, unknown> = {};
    for (const k of keys) {
      if (k in raw) picked[k] = raw[k];
    }
    return { data: { ...defaults, ...(picked as Partial<T>) }, format: 'top_level' };
  }
  return { data: defaults, format: 'payload_object' };
}

const KNOWN_SUPER_ADMIN_UIDS = ['2UaQrd198CWMecDGQftuFEVYcDW2', 'super_admin_mmps_nagora'];

interface LocalModuleBackup<T> {
  updatedAtMs: number;
  pendingCloudWrite: boolean;
  data?: T;
  storedInIndexedDbOnly?: boolean;
}

const LOCAL_STORAGE_MAX_MODULE_CHARS = 220_000;
const LOCAL_STORAGE_MAX_MEDIA_CACHE_CHARS = 250_000;
const DIRECT_SESSION_STORAGE_KEY = 'mmps_direct_erp_session';

function freeLocalStorageSpaceForCriticalKey(aggressive = false): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('mmps_media_cache_v1');
  } catch {
    // Ignore
  }
  try {
    const keysToCheck: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) keysToCheck.push(k);
    }
    for (const k of keysToCheck) {
      if (k === DIRECT_SESSION_STORAGE_KEY || k === 'mmps_admin_access_pin' || k === 'mmps_active_school_id') {
        continue;
      }
      const val = localStorage.getItem(k);
      if (!val) continue;
      if (k.startsWith('mmps_local_module_backup_') && val.length > 8_000) {
        try {
          const parsed = JSON.parse(val) as LocalModuleBackup<unknown>;
          if (parsed && typeof parsed === 'object' && typeof parsed.updatedAtMs === 'number') {
            const metaStub: LocalModuleBackup<unknown> = {
              updatedAtMs: parsed.updatedAtMs,
              pendingCloudWrite: Boolean(parsed.pendingCloudWrite),
              storedInIndexedDbOnly: true,
            };
            localStorage.setItem(k, JSON.stringify(metaStub));
          } else {
            localStorage.removeItem(k);
          }
        } catch {
          localStorage.removeItem(k);
        }
      } else if (
        k.startsWith('mmps_erp_cache_') ||
        k.startsWith('mmps_offline_snapshot') ||
        (aggressive &&
          (k.startsWith('mmps_atomic_ledger_') || k.startsWith('mmps_uledger_')) &&
          val.length > 80_000)
      ) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage enumeration failures
  }
}

function safeLocalStorageSetItem(key: string, value: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    freeLocalStorageSpaceForCriticalKey(false);
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      freeLocalStorageSpaceForCriticalKey(true);
      try {
        localStorage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    }
  }
}

function safePersistMediaCache(cacheObj: Record<string, MediaDoc>): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = JSON.stringify(cacheObj);
    if (raw.length <= LOCAL_STORAGE_MAX_MEDIA_CACHE_CHARS) {
      localStorage.setItem('mmps_media_cache_v1', raw);
    } else {
      // Keep heavy base64 photo caches in React memory + Cloud/Server DB instead of filling 5MB localStorage
      localStorage.removeItem('mmps_media_cache_v1');
    }
  } catch {
    try {
      localStorage.removeItem('mmps_media_cache_v1');
    } catch {
      // Ignore
    }
  }
}

function sanitizeSessionForStorage<T extends Record<string, unknown>>(sessionObj: T): T {
  if (!sessionObj || typeof sessionObj !== 'object') return sessionObj;
  const photo = sessionObj.photoUrl;
  if (typeof photo === 'string' && (photo.startsWith('data:') || photo.length > 300)) {
    return { ...sessionObj, photoUrl: '' };
  }
  return sessionObj;
}

function saveDirectErpSession<T extends Record<string, unknown>>(sessionObj: T): void {
  if (typeof window === 'undefined') return;
  const sanitized = sanitizeSessionForStorage(sessionObj);
  const raw = JSON.stringify(sanitized);
  const savedInLocal = safeLocalStorageSetItem(DIRECT_SESSION_STORAGE_KEY, raw);
  if (savedInLocal) {
    try {
      sessionStorage.removeItem(DIRECT_SESSION_STORAGE_KEY);
    } catch {
      // Ignore
    }
    return;
  }
  try {
    sessionStorage.setItem(DIRECT_SESSION_STORAGE_KEY, raw);
  } catch {
    // Login still proceeds cleanly in memory even if browser storage is locked
  }
}

function readDirectErpSessionRaw(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const fromLocal = localStorage.getItem(DIRECT_SESSION_STORAGE_KEY);
    if (fromLocal) return fromLocal;
  } catch {
    // Ignore
  }
  try {
    return sessionStorage.getItem(DIRECT_SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function clearDirectErpSession(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(DIRECT_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
  try {
    sessionStorage.removeItem(DIRECT_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

// Proactive self-healing on startup: clear bloated photo/module caches in localStorage
// (full module backups remain safe in IndexedDB + Cloud DB) so login never hits QuotaExceededError.
if (typeof window !== 'undefined') {
  try {
    const mediaRaw = localStorage.getItem('mmps_media_cache_v1');
    if (mediaRaw && mediaRaw.length > LOCAL_STORAGE_MAX_MEDIA_CACHE_CHARS) {
      localStorage.removeItem('mmps_media_cache_v1');
    }
    let totalChars = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k);
      if (v) totalChars += k.length + v.length;
    }
    if (totalChars > 2_200_000) {
      freeLocalStorageSpaceForCriticalKey(false);
    }
  } catch {
    // Ignore restricted storage environments
  }
}

function getLocalModuleBackupKey(moduleId: ModuleId, schoolId: string = SCHOOL_ID): string {
  const cleanId = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  return `mmps_local_module_backup_${cleanId}_${moduleId}`;
}

function readLocalModuleBackup<T>(
  moduleId: ModuleId,
  schoolId: string = SCHOOL_ID
): (LocalModuleBackup<T> & { data: T }) | null {
  try {
    const raw = localStorage.getItem(getLocalModuleBackupKey(moduleId, schoolId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalModuleBackup<T>;
    if (parsed && typeof parsed === 'object' && parsed.data) {
      return parsed as LocalModuleBackup<T> & { data: T };
    }
    return null;
  } catch {
    return null;
  }
}

function readLocalModuleMeta(
  moduleId: ModuleId,
  schoolId: string = SCHOOL_ID
): { updatedAtMs: number; pendingCloudWrite: boolean } | null {
  try {
    const raw = localStorage.getItem(getLocalModuleBackupKey(moduleId, schoolId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalModuleBackup<unknown>;
    if (parsed && typeof parsed === 'object' && typeof parsed.updatedAtMs === 'number') {
      return {
        updatedAtMs: parsed.updatedAtMs,
        pendingCloudWrite: Boolean(parsed.pendingCloudWrite),
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function readBestLocalModuleBackup<T>(
  moduleId: ModuleId,
  schoolId: string = SCHOOL_ID
): Promise<{ updatedAtMs: number; pendingCloudWrite: boolean; data: T } | null> {
  const cleanId = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const [idbRec, lsRec] = await Promise.all([
    loadModuleFromIndexedDb<T>(moduleId, cleanId),
    Promise.resolve(readLocalModuleBackup<T>(moduleId, cleanId)),
  ]);
  const lsMeta = readLocalModuleMeta(moduleId, cleanId);

  if (idbRec?.data && lsRec?.data) {
    if (idbRec.updatedAtMs >= lsRec.updatedAtMs) {
      return {
        updatedAtMs: idbRec.updatedAtMs,
        pendingCloudWrite:
          idbRec.pendingCloudWrite ||
          (idbRec.updatedAtMs === lsRec.updatedAtMs && lsRec.pendingCloudWrite),
        data: idbRec.data,
      };
    }
    return {
      updatedAtMs: lsRec.updatedAtMs,
      pendingCloudWrite: lsRec.pendingCloudWrite,
      data: lsRec.data,
    };
  }
  if (idbRec?.data) {
    // CRITICAL: Never stamp stale IndexedDB data with a newer localStorage metadata timestamp.
    // Only carry over lsMeta.pendingCloudWrite when timestamps actually match.
    const metaMatches = Boolean(lsMeta && lsMeta.updatedAtMs === idbRec.updatedAtMs);
    return {
      updatedAtMs: idbRec.updatedAtMs,
      pendingCloudWrite: Boolean(
        idbRec.pendingCloudWrite || (metaMatches && lsMeta?.pendingCloudWrite)
      ),
      data: idbRec.data,
    };
  }
  if (lsRec?.data) {
    return {
      updatedAtMs: lsRec.updatedAtMs,
      pendingCloudWrite: Boolean(lsRec.pendingCloudWrite),
      data: lsRec.data,
    };
  }
  return null;
}

const activeIdbWrites = new Set<Promise<unknown>>();

async function flushAllIndexedDbWrites(): Promise<void> {
  flushPendingLocalStorageMirrors();
  if (activeIdbWrites.size === 0) return;
  await Promise.allSettled(Array.from(activeIdbWrites));
}

const pendingLocalStorageMirrors = new Map<
  string,
  { data: unknown; updatedAtMs: number; pendingCloudWrite: boolean }
>();
let localStorageMirrorScheduled = false;

function writeSingleLocalStorageMirror(
  lsKey: string,
  payload: { data: unknown; updatedAtMs: number; pendingCloudWrite: boolean }
): void {
  try {
    const serializedData = JSON.stringify(payload.data);
    if (serializedData.length <= LOCAL_STORAGE_MAX_MODULE_CHARS) {
      // Single-pass serialization (eliminates expensive double JSON.stringify on multi-MB modules)
      const entryJson = `{"updatedAtMs":${payload.updatedAtMs},"pendingCloudWrite":${
        payload.pendingCloudWrite ? 'true' : 'false'
      },"data":${serializedData}}`;
      localStorage.setItem(lsKey, entryJson);
    } else {
      const metaStub: LocalModuleBackup<unknown> = {
        updatedAtMs: payload.updatedAtMs,
        pendingCloudWrite: payload.pendingCloudWrite,
        storedInIndexedDbOnly: true,
      };
      localStorage.setItem(lsKey, JSON.stringify(metaStub));
    }
  } catch {
    try {
      const metaStub: LocalModuleBackup<unknown> = {
        updatedAtMs: payload.updatedAtMs,
        pendingCloudWrite: payload.pendingCloudWrite,
        storedInIndexedDbOnly: true,
      };
      localStorage.setItem(lsKey, JSON.stringify(metaStub));
    } catch {
      // Ignore if browser storage is restricted
    }
  }
}

function flushPendingLocalStorageMirrors(): void {
  localStorageMirrorScheduled = false;
  if (pendingLocalStorageMirrors.size === 0) return;
  const entries = Array.from(pendingLocalStorageMirrors.entries());
  pendingLocalStorageMirrors.clear();
  for (const [lsKey, payload] of entries) {
    writeSingleLocalStorageMirror(lsKey, payload);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushPendingLocalStorageMirrors);
}

function saveLocalModuleBackup<T>(
  moduleId: ModuleId,
  data: T,
  pendingCloudWrite: boolean,
  schoolId: string = SCHOOL_ID,
  updatedAtMs: number = Date.now()
): void {
  const cleanId = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  // Always persist full payload to Unlimited IndexedDB immediately (async, zero main-thread UI freeze)
  const idbPromise = saveModuleToIndexedDb(
    moduleId,
    data,
    pendingCloudWrite,
    cleanId,
    updatedAtMs
  ).finally(() => {
    activeIdbWrites.delete(idbPromise);
  });
  activeIdbWrites.add(idbPromise);

  // Coalesce & defer localStorage mirror to browser idle frame so rapid saves feel instant (0ms UI jank)
  const lsKey = getLocalModuleBackupKey(moduleId, cleanId);
  pendingLocalStorageMirrors.set(lsKey, { data, updatedAtMs, pendingCloudWrite });
  if (!localStorageMirrorScheduled) {
    localStorageMirrorScheduled = true;
    const ric = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(() => flushPendingLocalStorageMirrors(), { timeout: 600 });
    } else {
      setTimeout(() => flushPendingLocalStorageMirrors(), 30);
    }
  }
}

const LAST_CLOUD_TS_STORAGE_KEY = 'mmps_last_known_cloud_ts_v1';

function readPersistedCloudTsMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LAST_CLOUD_TS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistCloudTsEntry(hashKey: string, ts: number): void {
  if (!hashKey || !Number.isFinite(ts) || ts <= 0) return;
  try {
    const map = readPersistedCloudTsMap();
    if ((map[hashKey] || 0) >= ts) return;
    map[hashKey] = ts;
    localStorage.setItem(LAST_CLOUD_TS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota
  }
}

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unauthorizedAccount, setUnauthorizedAccount] = useState(false);
  const [member, setMember] = useState<MemberDoc | null>(null);
  const [schoolMemberUids, setSchoolMemberUids] = useState<string[]>(KNOWN_SUPER_ADMIN_UIDS);

  const [activeSchoolId, setActiveSchoolIdState] = useState<string>(() => {
    const saved = localStorage.getItem('mmps_active_school_id');
    return saved && saved.trim() ? saved.trim() : SCHOOL_ID;
  });
  const activeSchoolIdRef = useRef<string>(activeSchoolId);
  useEffect(() => {
    activeSchoolIdRef.current = activeSchoolId;
  }, [activeSchoolId]);

  const [schoolsRegistry, setSchoolsRegistry] = useState<SchoolTenantDoc[]>(() => {
    try {
      const raw = localStorage.getItem('mmps_schools_registry_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as SchoolTenantDoc[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sanitized = parsed.map((s) => ({
            ...s,
            pinCode: s.pinCode ? s.pinCode.replace(/454660/g, '454001') : s.pinCode,
            address: s.address ? s.address.replace(/454660/g, '454001') : s.address,
          }));
          const hasPrimary = sanitized.some((s) => s.id === SCHOOL_ID);
          return hasPrimary ? sanitized : [DEFAULT_PRIMARY_SCHOOL_TENANT, ...sanitized];
        }
      }
    } catch {
      // ignore
    }
    return [DEFAULT_PRIMARY_SCHOOL_TENANT];
  });
  const schoolsRegistryRef = useRef<SchoolTenantDoc[]>(schoolsRegistry);
  useEffect(() => {
    schoolsRegistryRef.current = schoolsRegistry;
    try {
      localStorage.setItem('mmps_schools_registry_v1', JSON.stringify(schoolsRegistry));
    } catch {
      // ignore
    }
  }, [schoolsRegistry]);

  const [lang, setLang] = useState<Language>('en');
  const [activeSession, setActiveSessionState] = useState<string>('2026-27');
  const [syncStatus, setSyncStatus] = useState<'connected' | 'syncing' | 'error'>('connected');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [liveSaveNotice, setLiveSaveNotice] = useState<LiveSaveNotice>({
    state: 'idle',
    updatedAtMs: 0,
  });
  const liveSaveDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const markLiveSaveState = useCallback(
    (state: LiveSaveNotice['state'], moduleId?: ModuleId) => {
      if (liveSaveDismissTimerRef.current) {
        clearTimeout(liveSaveDismissTimerRef.current);
        liveSaveDismissTimerRef.current = null;
      }
      const now = Date.now();
      setLiveSaveNotice({
        state,
        moduleId,
        labelHi: moduleId ? MODULE_LABEL_HI[moduleId] : undefined,
        updatedAtMs: now,
      });
      if (state === 'saved') {
        liveSaveDismissTimerRef.current = setTimeout(() => {
          liveSaveDismissTimerRef.current = null;
          setLiveSaveNotice((prev) =>
            prev.state === 'saved' ? { state: 'idle', updatedAtMs: Date.now() } : prev
          );
        }, 2400);
      }
    },
    []
  );
  const [cloudBackups, setCloudBackups] = useState<CloudDailyBackupMeta[]>([]);
  const [cloudBackupLoading, setCloudBackupLoading] = useState<boolean>(false);
  const [atomicLedgerStats, setAtomicLedgerStats] = useState({
    studentEntries: 0,
    deletedStudents: 0,
    feeEntries: 0,
    deletedFees: 0,
  });
  const [rowTablesStatus, setRowTablesStatus] = useState<RowTablesStatus | null>(null);
  const rowTablesStatusRef = useRef<RowTablesStatus | null>(null);
  const [rowTablesMigrating, setRowTablesMigrating] = useState<boolean>(false);
  const [syncGeneration, setSyncGeneration] = useState<number>(0);
  const [storageMode, setStorageModeState] = useState<StorageQuotaMode>(() => {
    if (isSupabaseEnabled() && !localStorage.getItem('mmps_supabase_auto_enabled_v1')) {
      localStorage.setItem('mmps_supabase_auto_enabled_v1', '1');
      localStorage.setItem('mmps_erp_storage_quota_mode', 'HYBRID_SAVER');
      return 'HYBRID_SAVER';
    }
    const saved = localStorage.getItem('mmps_erp_storage_quota_mode');
    return saved === 'LOCAL_UNLIMITED' ? 'LOCAL_UNLIMITED' : 'HYBRID_SAVER';
  });

  const setStorageMode = useCallback((mode: StorageQuotaMode) => {
    setStorageModeState(mode);
    storageModeRef.current = mode;
    localStorage.setItem('mmps_erp_storage_quota_mode', mode);
    if (mode === 'HYBRID_SAVER') {
      quotaWritePausedRef.current = false;
      setSyncGeneration((g) => g + 1);
    }
  }, []);

  const [coreDirectory, setCoreDirectory] = useState<CoreDirectoryPayload>(() => {
    const cached = readLocalModuleBackup<CoreDirectoryPayload>('core_directory', activeSchoolId)?.data;
    return cached
      ? normalizeCoreDirectory(
          cached as Partial<CoreDirectoryPayload> & Record<string, unknown>,
          DEFAULT_CORE_DIRECTORY
        ).data
      : DEFAULT_CORE_DIRECTORY;
  });
  const [studentsData, setStudentsData] = useState<StudentsDataPayload>(
    () =>
      readLocalModuleBackup<StudentsDataPayload>('students_data', activeSchoolId)?.data ||
      DEFAULT_STUDENTS_DATA
  );
  const [financeData, setFinanceData] = useState<FinanceDataPayload>(
    () =>
      readLocalModuleBackup<FinanceDataPayload>('finance_data', activeSchoolId)?.data ||
      DEFAULT_FINANCE_DATA
  );
  const [academicOps, setAcademicOps] = useState<AcademicOpsPayload>(
    () =>
      readLocalModuleBackup<AcademicOpsPayload>('academic_ops', activeSchoolId)?.data ||
      DEFAULT_ACADEMIC_OPS
  );
  const [accessControl, setAccessControl] = useState<AccessControlPayload>(
    () =>
      readLocalModuleBackup<AccessControlPayload>('access_control', activeSchoolId)?.data ||
      DEFAULT_ACCESS_CONTROL
  );
  const [mediaCache, setMediaCache] = useState<Record<string, MediaDoc>>(() => {
    try {
      const saved = localStorage.getItem('mmps_media_cache_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed as Record<string, MediaDoc>;
      }
    } catch {
      // Ignore parse error
    }
    return {};
  });
  const [authorizedEmails, setAuthorizedEmails] = useState<AuthorizedEmailDoc[]>([]);

  const moduleFormatRef = useRef<Record<ModuleId, PayloadFormat>>({
    core_directory: 'payload_object',
    students_data: 'payload_object',
    finance_data: 'payload_object',
    academic_ops: 'payload_object',
    access_control: 'payload_object',
  });
  const coreFormatMetaRef = useRef<CoreDirectoryFormatMeta>({
    sessionsAsStrings: false,
    classesAsStrings: false,
    sectionsAsStrings: false,
    subjectsAsStrings: false,
  });
  const localWriteIdsRef = useRef<Set<string>>(new Set());
  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const fastRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const consecutiveCloudFailuresRef = useRef<Record<string, number>>({});
  const retryPendingCloudSyncRef = useRef<(() => Promise<void>) | null>(null);
  const lastPushedHashRef = useRef<Record<string, string>>({});
  const moduleTimestampsRef = useRef<Record<string, number>>({});
  const lastKnownCloudTsRef = useRef<Record<string, number>>(readPersistedCloudTsMap());
  const lastKnownCloudCountsRef = useRef<Record<string, Record<string, number>>>({});
  const dirtyLocalModulesRef = useRef<Set<string>>(new Set());
  const pendingPayloadsRef = useRef<
    Record<string, { moduleId: ModuleId; data: unknown; schoolId: string; updatedAtMs: number }>
  >({});
  // Strict per-module write serialization: only ONE cloud write per module can be in-flight at a time.
  // Any newer edit arriving mid-write is queued and pushed automatically the moment the current write finishes.
  const inFlightModuleKeysRef = useRef<Set<string>>(new Set());
  const queuedModulePayloadsRef = useRef<
    Record<
      string,
      {
        moduleId: ModuleId;
        payload: Record<string, unknown>;
        schoolId: string;
        updatedAtMs: number;
        forcePush: boolean;
        skipRemoteMerge: boolean;
      }
    >
  >({});
  const isRetryingSyncRef = useRef<boolean>(false);
  const initialCloudHydratedRef = useRef<boolean>(false);
  const lastAutoBackupRefreshAtRef = useRef<number>(0);
  const autoBackupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const studentLedgerRef = useRef<StudentLedgerMap>(loadLocalLedgerSync(activeSchoolId, 'students'));
  const feeLedgerRef = useRef<FeeLedgerMap>(loadLocalLedgerSync(activeSchoolId, 'finance'));
  const salaryLedgerRef = useRef<SalaryLedgerMap>(loadLocalLedgerSync(activeSchoolId, 'salaries'));
  const expenseLedgerRef = useRef<ExpenseLedgerMap>(loadLocalLedgerSync(activeSchoolId, 'expenses'));
  const incomeLedgerRef = useRef<IncomeLedgerMap>(
    loadLocalLedgerSync(activeSchoolId, 'income_records')
  );
  const noticeLedgerRef = useRef<NoticeLedgerMap>(loadLocalLedgerSync(activeSchoolId, 'notices'));
  const examLedgerRef = useRef<ExamLedgerMap>(loadLocalLedgerSync(activeSchoolId, 'exams'));
  const examScheduleLedgerRef = useRef<ExamScheduleLedgerMap>(
    loadLocalLedgerSync(activeSchoolId, 'exam_schedules')
  );
  const examMarkLedgerRef = useRef<ExamMarkLedgerMap>(
    loadLocalLedgerSync(activeSchoolId, 'exam_marks')
  );
  const holidayLedgerRef = useRef<HolidayLedgerMap>(
    loadLocalLedgerSync(activeSchoolId, 'holidays')
  );
  // UNIVERSAL MODULE CRDT LEDGERS: covers 100% of all 45 collections, maps, and config objects across all 5 ERP modules
  const universalLedgersRef = useRef<Record<ModuleId, ModuleUniversalLedger>>({
    core_directory: loadLocalUniversalLedgerSync(activeSchoolId, 'core_directory'),
    students_data: loadLocalUniversalLedgerSync(activeSchoolId, 'students_data'),
    finance_data: loadLocalUniversalLedgerSync(activeSchoolId, 'finance_data'),
    academic_ops: loadLocalUniversalLedgerSync(activeSchoolId, 'academic_ops'),
    access_control: loadLocalUniversalLedgerSync(activeSchoolId, 'access_control'),
  });
  const inFlightCloudWritesRef = useRef<Set<Promise<unknown>>>(new Set());
  const inFlightModulePromisesRef = useRef<Record<string, Promise<boolean>>>({});
  const latestLedgerSavePromisesRef = useRef<Record<string, Promise<boolean>>>({});
  const pendingUpdaterFlushRef = useRef<Partial<Record<ModuleId, number>>>({});
  const updaterFlushedResolversRef = useRef<Partial<Record<ModuleId, Array<() => void>>>>({});
  const markUpdaterScheduled = useCallback((moduleId: ModuleId) => {
    pendingUpdaterFlushRef.current[moduleId] = (pendingUpdaterFlushRef.current[moduleId] || 0) + 1;
  }, []);
  const markUpdaterExecuted = useCallback((moduleId: ModuleId) => {
    const prevCount = pendingUpdaterFlushRef.current[moduleId] || 0;
    pendingUpdaterFlushRef.current[moduleId] = Math.max(0, prevCount - 1);
    const waiters = updaterFlushedResolversRef.current[moduleId];
    if (waiters && waiters.length > 0) {
      updaterFlushedResolversRef.current[moduleId] = [];
      waiters.forEach((resolve) => resolve());
    }
  }, []);
  const trackCloudWrite = useCallback(<T,>(promise: Promise<T>): Promise<T> => {
    inFlightCloudWritesRef.current.add(promise);
    promise.finally(() => {
      inFlightCloudWritesRef.current.delete(promise);
    });
    return promise;
  }, []);
  const quotaWritePausedRef = useRef<boolean>(false);
  const expressApiAvailableRef = useRef<boolean | null>(
    typeof window !== 'undefined' &&
      /^(www\.)?mmpsnagora\.in$|\.netlify\.app$|\.pages\.dev$|\.vercel\.app$/i.test(
        window.location.hostname || ''
      )
      ? false
      : null
  );
  const storageModeRef = useRef<StorageQuotaMode>(storageMode);
  useEffect(() => {
    storageModeRef.current = storageMode;
  }, [storageMode]);

  const latestStateRef = useRef({
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    accessControl,
  });

  useEffect(() => {
    latestStateRef.current = {
      coreDirectory,
      studentsData,
      financeData,
      academicOps,
      accessControl,
    };
  }, [coreDirectory, studentsData, financeData, academicOps, accessControl]);

  // Hydrate from Unlimited IndexedDB on startup ONLY if IndexedDB is newer than in-memory state
  useEffect(() => {
    let mounted = true;
    const currentSchId = activeSchoolIdRef.current;
    (async () => {
      const hydrateOne = async <T extends object>(
        moduleId: ModuleId,
        setter: React.Dispatch<React.SetStateAction<T>>
      ) => {
        const hashKey = `${currentSchId}__${moduleId}`;
        if (dirtyLocalModulesRef.current.has(hashKey)) return;
        const idbRecord = await loadModuleFromIndexedDb<T>(moduleId, currentSchId);
        const lsRecord = readLocalModuleBackup<T>(moduleId, currentSchId);
        if (!mounted || !idbRecord?.data) return;
        const currentKnownTs = moduleTimestampsRef.current[hashKey] || 0;
        const lsTs = lsRecord?.updatedAtMs || 0;
        if (idbRecord.updatedAtMs >= lsTs && idbRecord.updatedAtMs > currentKnownTs) {
          moduleTimestampsRef.current[hashKey] = idbRecord.updatedAtMs;
          if (idbRecord.pendingCloudWrite) {
            dirtyLocalModulesRef.current.add(hashKey);
            pendingPayloadsRef.current[hashKey] = {
              moduleId,
              data: idbRecord.data,
              schoolId: currentSchId,
              updatedAtMs: idbRecord.updatedAtMs,
            };
            setPendingSyncCount(dirtyLocalModulesRef.current.size);
          } else {
            const nextKnownTs = Math.max(
              lastKnownCloudTsRef.current[hashKey] || 0,
              idbRecord.updatedAtMs
            );
            lastKnownCloudTsRef.current[hashKey] = nextKnownTs;
            persistCloudTsEntry(hashKey, nextKnownTs);
          }
          const localULedger = await loadBestLocalUniversalLedger(currentSchId, moduleId);
          universalLedgersRef.current[moduleId] = mergeUniversalLedgers(
            universalLedgersRef.current[moduleId],
            localULedger
          );
          if (!mounted) return;
          if (moduleId === 'core_directory') {
            const baseCore = normalizeCoreDirectory(
              idbRecord.data as Partial<CoreDirectoryPayload> & Record<string, unknown>,
              DEFAULT_CORE_DIRECTORY
            ).data;
            const protectedCore = applyUniversalLedgerToModule(
              'core_directory',
              baseCore as unknown as Record<string, unknown>,
              idbRecord.updatedAtMs,
              universalLedgersRef.current.core_directory
            );
            setter(protectedCore as unknown as T);
          } else if (moduleId === 'academic_ops') {
            const protectedAcad = applyUniversalLedgerToModule(
              'academic_ops',
              idbRecord.data as unknown as Record<string, unknown>,
              idbRecord.updatedAtMs,
              universalLedgersRef.current.academic_ops
            ) as unknown as AcademicOpsPayload;
            const mergedHolidays = mergeRecordsWithLedger(
              protectedAcad.holidays || [],
              idbRecord.updatedAtMs,
              holidayLedgerRef.current,
              true
            ).sort((a, b) => (a.fromDate || '').localeCompare(b.fromDate || ''));
            setter({ ...protectedAcad, holidays: mergedHolidays } as unknown as T);
          } else {
            const protectedMod = applyUniversalLedgerToModule(
              moduleId,
              idbRecord.data as unknown as Record<string, unknown>,
              idbRecord.updatedAtMs,
              universalLedgersRef.current[moduleId]
            );
            setter(protectedMod as unknown as T);
          }
        }
      };
      await Promise.all([
        hydrateOne('core_directory', setCoreDirectory),
        hydrateOne('students_data', setStudentsData),
        hydrateOne('finance_data', setFinanceData),
        hydrateOne('academic_ops', setAcademicOps),
        hydrateOne('access_control', setAccessControl),
      ]);
    })();
    return () => {
      mounted = false;
    };
  }, [activeSchoolId]);


  const verifyAndProvisionWorkspace = useCallback(async (firebaseUser: User) => {
    const email = (firebaseUser.email || '').trim().toLowerCase();
    const uid = firebaseUser.uid;
    const displayName = firebaseUser.displayName || email.split('@')[0] || 'Staff User';
    const now = new Date().toISOString();

    if (email === SUPER_ADMIN_EMAIL.toLowerCase()) {
      const emailKey = email.replace(/[^a-z0-9]/g, '_');
      const memberData: MemberDoc = {
        userId: uid,
        schoolId: SCHOOL_ID,
        email,
        displayName,
        role: 'SUPER_ADMIN',
        authEmailKey: emailKey,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      setMember(memberData);
      setUnauthorizedAccount(false);
      return true;
    }

    // Check authorized_emails from Website Server Database or local state
    const matchedLocal = latestAuthorizedEmailsRef.current.find(
      (item) => item.email.toLowerCase() === email && item.isActive
    );
    if (matchedLocal) {
      const emailKey = email.replace(/[^a-z0-9]/g, '_');
      const memberData: MemberDoc = {
        userId: uid,
        schoolId: SCHOOL_ID,
        email,
        displayName: matchedLocal.displayName || displayName,
        role: matchedLocal.role || 'TEACHER',
        authEmailKey: emailKey,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      setMember(memberData);
      setUnauthorizedAccount(false);
      return true;
    }

    // Fallback one-time check if user is in accessControl credentials
    setUnauthorizedAccount(true);
    setMember(null);
    return false;
  }, []);

  const latestAuthorizedEmailsRef = useRef<AuthorizedEmailDoc[]>(authorizedEmails);
  useEffect(() => {
    latestAuthorizedEmailsRef.current = authorizedEmails;
  }, [authorizedEmails]);

  useEffect(() => {
    const savedRaw = readDirectErpSessionRaw();
    if (savedRaw) {
      try {
        const saved = JSON.parse(savedRaw) as {
          uid: string;
          email: string;
          displayName: string;
          role: UserRole;
          loginId?: string;
          entityType?: 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'STUDENT' | 'STAFF';
          entityId?: string;
          photoUrl?: string;
          roleOrClass?: string;
        };
        if (saved && saved.uid && saved.email) {
          const effectiveUid =
            saved.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
              ? '2UaQrd198CWMecDGQftuFEVYcDW2'
              : saved.uid;

          // Migrate any legacy student session that was previously assigned CLERK
          let resolvedRole: UserRole = saved.role || 'SUPER_ADMIN';
          let resolvedEntityType = saved.entityType;
          let resolvedEntityId = saved.entityId;
          let resolvedLoginId = saved.loginId || saved.email.split('@')[0];
          let resolvedPhotoUrl = saved.photoUrl;
          let resolvedRoleOrClass = saved.roleOrClass;

          const matchedCred =
            latestStateRef.current.accessControl.credentials.find(
              (c) =>
                (saved.entityId && c.entityId === saved.entityId) ||
                `staff_${c.id}` === saved.uid ||
                `stu_${c.id}` === saved.uid
            ) ||
            latestStateRef.current.accessControl.credentials.find(
              (c) =>
                c.username.trim().toLowerCase() === (saved.loginId || '').toLowerCase() ||
                `${c.username.trim().toLowerCase()}@mmps.local` === saved.email.toLowerCase()
            );
          if (matchedCred) {
            resolvedLoginId = matchedCred.username;
            resolvedRoleOrClass = matchedCred.roleOrClass;
            if (matchedCred.entityType === 'STUDENT') {
              resolvedRole = 'STUDENT';
              resolvedEntityType = 'STUDENT';
              resolvedEntityId = matchedCred.entityId;
            } else if (matchedCred.entityType === 'TEACHER') {
              const upperRole = (matchedCred.roleOrClass || '').trim().toUpperCase();
              if (upperRole === 'ADMIN' || upperRole === 'ACCOUNTANT' || upperRole === 'CLERK') {
                resolvedRole = upperRole as UserRole;
              } else {
                resolvedRole = 'TEACHER';
              }
              resolvedEntityType = 'TEACHER';
              resolvedEntityId = matchedCred.entityId;
            }
          }

          const syntheticUser = {
            uid: effectiveUid,
            email: saved.email,
            displayName: saved.displayName,
            photoURL: resolvedPhotoUrl || null,
            emailVerified: true,
          } as unknown as User;
          setUser(syntheticUser);
          setMember({
            userId: effectiveUid,
            schoolId: SCHOOL_ID,
            email: saved.email,
            displayName: saved.displayName,
            role: resolvedRole,
            authEmailKey: saved.email.replace(/[^a-z0-9]/g, '_'),
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            loginId: resolvedLoginId,
            entityType: resolvedEntityType,
            entityId: resolvedEntityId,
            photoUrl: resolvedPhotoUrl,
            roleOrClass: resolvedRoleOrClass,
          });
          setUnauthorizedAccount(false);
          setAuthLoading(false);
        }
      } catch {
        clearDirectErpSession();
      }
    }

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthError(null);
      if (readDirectErpSessionRaw()) {
        setAuthLoading(false);
        return;
      }
      if (!firebaseUser) {
        setUser(null);
        setMember(null);
        setUnauthorizedAccount(false);
        setAuthLoading(false);
        return;
      }
      setUser(firebaseUser);
      try {
        await verifyAndProvisionWorkspace(firebaseUser);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Workspace verification failed');
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, [verifyAndProvisionWorkspace]);

  const updatePendingCounter = useCallback(() => {
    setPendingSyncCount(dirtyLocalModulesRef.current.size);
  }, []);

  const refreshLedgerStats = useCallback(() => {
    const stuVals = Object.values(studentLedgerRef.current);
    const feeVals = Object.values(feeLedgerRef.current);
    setAtomicLedgerStats({
      studentEntries: stuVals.filter((v) => !v.isDeleted).length,
      deletedStudents: stuVals.filter((v) => v.isDeleted).length,
      feeEntries: feeVals.filter((v) => !v.isDeleted).length,
      deletedFees: feeVals.filter((v) => v.isDeleted).length,
    });
  }, []);

  // Fetches and CRDT-merges the authoritative Universal + Legacy Cloud ledgers for a module BEFORE any conflict merge,
  // guaranteeing that a stale/offline device NEVER resurrects deleted records or wipes newer edits in ANY module!
  const syncModuleLedgersFromCloud = useCallback(
    async (targetSchoolId: string, moduleId: ModuleId) => {
      if (storageModeRef.current === 'LOCAL_UNLIMITED' || quotaWritePausedRef.current) return;
      try {
        const uLedgerPromise = loadUniversalLedgerFromCloud(targetSchoolId, moduleId);
        if (moduleId === 'students_data') {
          const [remUniversal, remote] = await Promise.all([
            uLedgerPromise,
            loadAtomicLedgerFromCloud<StudentsDataPayload['students'][number]>(
              targetSchoolId,
              'students'
            ),
          ]);
          studentLedgerRef.current = mergeLedgers(studentLedgerRef.current, remote);
          universalLedgersRef.current.students_data = persistLocalUniversalLedger(
            targetSchoolId,
            'students_data',
            absorbLegacyCollectionLedger(
              mergeUniversalLedgers(universalLedgersRef.current.students_data, remUniversal),
              'students',
              studentLedgerRef.current
            ),
            true
          );
        } else if (moduleId === 'finance_data') {
          const [remUniversal, remFees, remSalaries, remExpenses, remIncomes] = await Promise.all([
            uLedgerPromise,
            loadAtomicLedgerFromCloud<FinanceDataPayload['feeRecords'][number]>(
              targetSchoolId,
              'finance'
            ),
            loadAtomicLedgerFromCloud<FinanceDataPayload['salaries'][number]>(
              targetSchoolId,
              'salaries'
            ),
            loadAtomicLedgerFromCloud<FinanceDataPayload['expenses'][number]>(
              targetSchoolId,
              'expenses'
            ),
            loadAtomicLedgerFromCloud<NonNullable<FinanceDataPayload['incomeRecords']>[number]>(
              targetSchoolId,
              'income_records'
            ),
          ]);
          feeLedgerRef.current = mergeLedgers(feeLedgerRef.current, remFees);
          salaryLedgerRef.current = mergeLedgers(salaryLedgerRef.current, remSalaries);
          expenseLedgerRef.current = mergeLedgers(expenseLedgerRef.current, remExpenses);
          incomeLedgerRef.current = mergeLedgers(incomeLedgerRef.current, remIncomes);
          let nextFinU = mergeUniversalLedgers(universalLedgersRef.current.finance_data, remUniversal);
          nextFinU = absorbLegacyCollectionLedger(nextFinU, 'feeRecords', feeLedgerRef.current);
          nextFinU = absorbLegacyCollectionLedger(nextFinU, 'salaries', salaryLedgerRef.current);
          nextFinU = absorbLegacyCollectionLedger(nextFinU, 'expenses', expenseLedgerRef.current);
          nextFinU = absorbLegacyCollectionLedger(nextFinU, 'incomeRecords', incomeLedgerRef.current);
          universalLedgersRef.current.finance_data = persistLocalUniversalLedger(
            targetSchoolId,
            'finance_data',
            nextFinU,
            true
          );
        } else if (moduleId === 'core_directory') {
          const [remUniversal, remote] = await Promise.all([
            uLedgerPromise,
            loadAtomicLedgerFromCloud<CoreDirectoryPayload['notices'][number]>(
              targetSchoolId,
              'notices'
            ),
          ]);
          noticeLedgerRef.current = mergeLedgers(noticeLedgerRef.current, remote);
          universalLedgersRef.current.core_directory = persistLocalUniversalLedger(
            targetSchoolId,
            'core_directory',
            absorbLegacyCollectionLedger(
              mergeUniversalLedgers(universalLedgersRef.current.core_directory, remUniversal),
              'notices',
              noticeLedgerRef.current
            ),
            true
          );
        } else if (moduleId === 'academic_ops') {
          const [remUniversal, remExams, remSched, remMarks, remHolidays] = await Promise.all([
            uLedgerPromise,
            loadAtomicLedgerFromCloud<AcademicOpsPayload['exams'][number]>(targetSchoolId, 'exams'),
            loadAtomicLedgerFromCloud<NonNullable<AcademicOpsPayload['examSchedules']>[number]>(
              targetSchoolId,
              'exam_schedules'
            ),
            loadAtomicLedgerFromCloud<AcademicOpsPayload['examMarks'][number]>(
              targetSchoolId,
              'exam_marks'
            ),
            loadAtomicLedgerFromCloud<NonNullable<AcademicOpsPayload['holidays']>[number]>(
              targetSchoolId,
              'holidays'
            ),
          ]);
          examLedgerRef.current = mergeLedgers(examLedgerRef.current, remExams);
          examScheduleLedgerRef.current = mergeLedgers(examScheduleLedgerRef.current, remSched);
          examMarkLedgerRef.current = mergeLedgers(examMarkLedgerRef.current, remMarks);
          holidayLedgerRef.current = mergeLedgers(holidayLedgerRef.current, remHolidays);
          let nextAcadU = mergeUniversalLedgers(universalLedgersRef.current.academic_ops, remUniversal);
          nextAcadU = absorbLegacyCollectionLedger(nextAcadU, 'exams', examLedgerRef.current);
          nextAcadU = absorbLegacyCollectionLedger(
            nextAcadU,
            'examSchedules',
            examScheduleLedgerRef.current
          );
          nextAcadU = absorbLegacyCollectionLedger(nextAcadU, 'examMarks', examMarkLedgerRef.current);
          nextAcadU = absorbLegacyCollectionLedger(nextAcadU, 'holidays', holidayLedgerRef.current);
          universalLedgersRef.current.academic_ops = persistLocalUniversalLedger(
            targetSchoolId,
            'academic_ops',
            nextAcadU,
            true
          );
        } else if (moduleId === 'access_control') {
          const remUniversal = await uLedgerPromise;
          universalLedgersRef.current.access_control = persistLocalUniversalLedger(
            targetSchoolId,
            'access_control',
            mergeUniversalLedgers(universalLedgersRef.current.access_control, remUniversal),
            true
          );
        }
        refreshLedgerStats();
      } catch {
        // Keep local ledgers intact if offline
      }
    },
    [refreshLedgerStats]
  );

  // Helper to apply a single normalized module into React state + local IndexedDB/localStorage
  const applySingleModuleToState = useCallback(
    (
      moduleId: ModuleId,
      rawPayload: unknown,
      targetSchoolId: string,
      updatedAtMs: number,
      pendingCloudWrite: boolean
    ): { normalized: Record<string, unknown>; serialized: string } => {
      const hashKey = `${targetSchoolId}__${moduleId}`;
      let normalizedObj: unknown;

      if (moduleId === 'core_directory') {
        const { data: baseCore } = normalizeCoreDirectory(
          (rawPayload || {}) as Partial<CoreDirectoryPayload> & Record<string, unknown>,
          DEFAULT_CORE_DIRECTORY
        );
        const normCore = applyUniversalLedgerToModule(
          'core_directory',
          baseCore as unknown as Record<string, unknown>,
          updatedAtMs,
          universalLedgersRef.current.core_directory
        ) as unknown as CoreDirectoryPayload;
        if (!normCore.routeFeeGroups || normCore.routeFeeGroups.length === 0) {
          normCore.routeFeeGroups = DEFAULT_CORE_DIRECTORY.routeFeeGroups;
        }
        normCore.notices = mergeRecordsWithLedger(
          normCore.notices || [],
          updatedAtMs,
          noticeLedgerRef.current,
          true
        );
        setCoreDirectory(normCore);
        latestStateRef.current.coreDirectory = normCore;
        if (normCore.settings?.activeAcademicYear) {
          setActiveSessionState(normCore.settings.activeAcademicYear);
        }
        normalizedObj = normCore;
      } else if (moduleId === 'students_data') {
        const baseStu = normalizeStudentsData(
          (rawPayload || {}) as Partial<StudentsDataPayload> & Record<string, unknown>,
          DEFAULT_STUDENTS_DATA
        );
        const normStu = applyUniversalLedgerToModule(
          'students_data',
          baseStu as unknown as Record<string, unknown>,
          updatedAtMs,
          universalLedgersRef.current.students_data
        ) as unknown as StudentsDataPayload;
        normStu.students = mergeRecordsWithLedger(
          normStu.students,
          updatedAtMs,
          studentLedgerRef.current,
          true
        );
        setStudentsData(normStu);
        latestStateRef.current.studentsData = normStu;
        normalizedObj = normStu;
      } else if (moduleId === 'finance_data') {
        const baseFin = normalizeFinanceData(
          (rawPayload || {}) as Partial<FinanceDataPayload> & Record<string, unknown>
        );
        const normFin = applyUniversalLedgerToModule(
          'finance_data',
          baseFin as unknown as Record<string, unknown>,
          updatedAtMs,
          universalLedgersRef.current.finance_data
        ) as unknown as FinanceDataPayload;
        normFin.feeRecords = mergeRecordsWithLedger(
          normFin.feeRecords,
          updatedAtMs,
          feeLedgerRef.current,
          true
        );
        normFin.salaries = mergeRecordsWithLedger(
          normFin.salaries || [],
          updatedAtMs,
          salaryLedgerRef.current,
          true
        );
        normFin.expenses = mergeRecordsWithLedger(
          normFin.expenses || [],
          updatedAtMs,
          expenseLedgerRef.current,
          true
        );
        normFin.incomeRecords = mergeRecordsWithLedger(
          normFin.incomeRecords || [],
          updatedAtMs,
          incomeLedgerRef.current,
          true
        );
        setFinanceData(normFin);
        latestStateRef.current.financeData = normFin;
        normalizedObj = normFin;
      } else if (moduleId === 'academic_ops') {
        const baseAcad = normalizeAcademicOps(
          (rawPayload || {}) as Partial<AcademicOpsPayload> & Record<string, unknown>
        );
        const normAcad = applyUniversalLedgerToModule(
          'academic_ops',
          baseAcad as unknown as Record<string, unknown>,
          updatedAtMs,
          universalLedgersRef.current.academic_ops
        ) as unknown as AcademicOpsPayload;
        normAcad.exams = mergeRecordsWithLedger(
          normAcad.exams || [],
          updatedAtMs,
          examLedgerRef.current,
          true
        );
        normAcad.examSchedules = mergeRecordsWithLedger(
          normAcad.examSchedules || [],
          updatedAtMs,
          examScheduleLedgerRef.current,
          true
        );
        normAcad.examMarks = mergeRecordsWithLedger(
          normAcad.examMarks || [],
          updatedAtMs,
          examMarkLedgerRef.current,
          true
        );
        normAcad.holidays = mergeRecordsWithLedger(
          normAcad.holidays || [],
          updatedAtMs,
          holidayLedgerRef.current,
          true
        ).sort((a, b) => (a.fromDate || '').localeCompare(b.fromDate || ''));
        setAcademicOps(normAcad);
        latestStateRef.current.academicOps = normAcad;
        normalizedObj = normAcad;
      } else {
        const baseAcc = normalizeAccessControl(
          (rawPayload || {}) as Partial<AccessControlPayload> & Record<string, unknown>,
          DEFAULT_ACCESS_CONTROL
        );
        const normAcc = applyUniversalLedgerToModule(
          'access_control',
          baseAcc as unknown as Record<string, unknown>,
          updatedAtMs,
          universalLedgersRef.current.access_control
        ) as unknown as AccessControlPayload;
        setAccessControl(normAcc);
        latestStateRef.current.accessControl = normAcc;
        normalizedObj = normAcc;
      }

      const cleaned = stripUndefinedDeep(normalizedObj as Record<string, unknown>);
      const serialized = JSON.stringify(cleaned);
      moduleTimestampsRef.current[hashKey] = Math.max(
        moduleTimestampsRef.current[hashKey] || 0,
        updatedAtMs
      );
      if (!pendingCloudWrite) {
        lastPushedHashRef.current[hashKey] = serialized;
      }
      saveLocalModuleBackup(moduleId, normalizedObj, pendingCloudWrite, targetSchoolId, updatedAtMs);
      return { normalized: cleaned, serialized };
    },
    []
  );

  // Awaited, timestamp-protected, serialized Dual-Cloud (Supabase + Firestore failover) + Express DB save
  const pushModuleUpdate = useCallback(
    async <T extends object>(
      moduleId: ModuleId,
      payload: T,
      explicitSchoolId?: string,
      explicitUpdatedAtMs?: number,
      forcePush = false,
      skipRemoteMerge = false,
      skipInitialLocalBackup = false
    ): Promise<boolean> => {
      const targetSchoolId = (explicitSchoolId || activeSchoolIdRef.current || SCHOOL_ID).trim();
      const hashKey = `${targetSchoolId}__${moduleId}`;
      const outgoingPayload = stripUndefinedDeep(payload as unknown as Record<string, unknown>);
      const updatedAtMs =
        typeof explicitUpdatedAtMs === 'number' && explicitUpdatedAtMs > 0
          ? explicitUpdatedAtMs
          : Math.max(Date.now(), (moduleTimestampsRef.current[hashKey] || 0) + 1);

      moduleTimestampsRef.current[hashKey] = Math.max(
        moduleTimestampsRef.current[hashKey] || 0,
        updatedAtMs
      );

      // If user selected 100% Local Unlimited mode, save locally + Express only (keep pendingCloudWrite=true so switching back to Cloud never wipes local edits!)
      if (storageModeRef.current === 'LOCAL_UNLIMITED') {
        const serializedHash = JSON.stringify(outgoingPayload);
        if (!skipInitialLocalBackup) {
          saveLocalModuleBackup(moduleId, payload, true, targetSchoolId, updatedAtMs);
        }
        pendingPayloadsRef.current[hashKey] = {
          moduleId,
          data: payload,
          schoolId: targetSchoolId,
          updatedAtMs,
        };
        dirtyLocalModulesRef.current.delete(hashKey);
        lastPushedHashRef.current[hashKey] = serializedHash;
        updatePendingCounter();
        fetch('/api/web-erp-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schoolId: targetSchoolId,
            moduleId,
            data: outgoingPayload,
            updatedAtMs,
          }),
        }).catch(() => {});
        setSyncStatus('connected');
        setSyncError(null);
        setLastSyncedAt(
          `Local Unlimited DB Saved · ${new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}`
        );
        markLiveSaveState('saved', moduleId);
        return true;
      }

      // 1) Mark pendingCloudWrite = true in Unlimited IndexedDB & localStorage IMMEDIATELY
      dirtyLocalModulesRef.current.add(hashKey);
      pendingPayloadsRef.current[hashKey] = {
        moduleId,
        data: payload,
        schoolId: targetSchoolId,
        updatedAtMs,
      };
      if (!skipInitialLocalBackup) {
        saveLocalModuleBackup(moduleId, payload, true, targetSchoolId, updatedAtMs);
      }
      updatePendingCounter();

      // SERIALIZED PER-MODULE LOCK:
      // If a write for this exact module is already in-flight, coalesce this newer snapshot into
      // queuedModulePayloadsRef so two writes NEVER race or overwrite each other out of order,
      // and return the active in-flight promise so waitForCloudSave() waits until the queued edit also finishes!
      if (inFlightModuleKeysRef.current.has(hashKey)) {
        const existingQueued = queuedModulePayloadsRef.current[hashKey];
        if (!existingQueued || updatedAtMs >= existingQueued.updatedAtMs) {
          queuedModulePayloadsRef.current[hashKey] = {
            moduleId,
            payload: outgoingPayload,
            schoolId: targetSchoolId,
            updatedAtMs,
            forcePush: Boolean(forcePush || existingQueued?.forcePush),
            skipRemoteMerge: Boolean(skipRemoteMerge && (existingQueued?.skipRemoteMerge ?? true)),
          };
        }
        setSyncStatus('syncing');
        return inFlightModulePromisesRef.current[hashKey] || Promise.resolve(true);
      }

      inFlightModuleKeysRef.current.add(hashKey);
      let currentJob: {
        moduleId: ModuleId;
        payload: Record<string, unknown>;
        schoolId: string;
        updatedAtMs: number;
        forcePush: boolean;
        skipRemoteMerge: boolean;
      } | null = {
        moduleId,
        payload: outgoingPayload,
        schoolId: targetSchoolId,
        updatedAtMs,
        forcePush,
        skipRemoteMerge,
      };
      let lastOk = false;

      let runPromise: Promise<boolean> | null = null;
      runPromise = (async (): Promise<boolean> => {
      try {
        while (currentJob) {
          const job = currentJob;
          currentJob = null;

          const serializedHash = JSON.stringify(job.payload);
          if (
            !job.forcePush &&
            lastPushedHashRef.current[hashKey] === serializedHash &&
            !dirtyLocalModulesRef.current.has(hashKey)
          ) {
            lastOk = true;
            setSyncStatus(dirtyLocalModulesRef.current.size > 0 ? 'error' : 'connected');
          } else {
            setSyncStatus('syncing');

            // 2) Push to Express server DB in background ONLY when Node/Express API is available
            // (Skip on static hosting like mmpsnagora.in so we NEVER waste 4+ MB cellular upload to a 404 endpoint!)
            if (expressApiAvailableRef.current === true) {
              fetch('/api/web-erp-db', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  schoolId: job.schoolId,
                  moduleId: job.moduleId,
                  data: job.payload,
                  updatedAtMs: job.updatedAtMs,
                }),
              })
                .then((res) => {
                  if (res.status === 404 || res.status === 405) {
                    expressApiAvailableRef.current = false;
                  }
                })
                .catch(() => {
                  // Ignore network error on optional Express mirror
                });
            }

            // 2.5) UNCONDITIONAL OPTIMISTIC CONCURRENCY + ANTI-SHRINK SAFETY GUARD:
            // Runs on EVERY normal write, retry, forceFullSync, and fresh device.
            // Only explicit user backup restores pass skipRemoteMerge = true.
            const countCriticalArrays = (obj: Record<string, unknown>): Record<string, number> => {
              const counts: Record<string, number> = {};
              for (const [k, v] of Object.entries(obj)) {
                if (Array.isArray(v)) counts[k] = v.length;
              }
              return counts;
            };

            const hasUnexplainedShrink = (
              moduleIdToCheck: ModuleId,
              outgoingObj: Record<string, unknown>,
              baselineCounts?: Record<string, number>
            ): boolean => {
              if (!baselineCounts) return false;
              const uLedger = universalLedgersRef.current[moduleIdToCheck];
              for (const [field, prevCount] of Object.entries(baselineCounts)) {
                if (prevCount <= 0) continue;
                const nextArr = outgoingObj[field];
                const nextCount = Array.isArray(nextArr) ? nextArr.length : 0;
                if (nextCount < prevCount) {
                  const drop = prevCount - nextCount;
                  const fieldLedger = uLedger?.collections?.[field] || {};
                  const tombstoneCount = Object.values(fieldLedger).filter(
                    (e) => e && e.isDeleted
                  ).length;
                  // If more items disappeared than we have explicit deletion tombstones for, force a live Cloud merge!
                  if (drop > tombstoneCount) {
                    return true;
                  }
                }
              }
              return false;
            };

            let payloadToSave: Record<string, unknown> = job.payload;
            let finalSerializedHash = serializedHash;
            let finalUpdatedAtMs = job.updatedAtMs;

            if (!job.skipRemoteMerge && isSupabaseEnabled()) {
              const knownRemoteTs = lastKnownCloudTsRef.current[hashKey] || 0;
              const latestRemoteTs = await readModuleTimestampFromSupabase(
                job.schoolId,
                job.moduleId
              );
              const shrinkDetected = hasUnexplainedShrink(
                job.moduleId,
                job.payload,
                lastKnownCloudCountsRef.current[hashKey]
              );
              const remoteChangedSinceBaseline =
                latestRemoteTs !== null && latestRemoteTs > knownRemoteTs;
              // Skip redundant multi-MB downloads when Cloud timestamp has NOT moved ahead of our known baseline!
              const mustFetchAndMerge =
                remoteChangedSinceBaseline ||
                knownRemoteTs === 0 ||
                shrinkDetected;

              if (mustFetchAndMerge) {
                const freshCloud = await readModuleFromFirestore(job.schoolId, job.moduleId, true, 0);
                if (remoteChangedSinceBaseline || shrinkDetected) {
                  await syncModuleLedgersFromCloud(job.schoolId, job.moduleId);
                }
                if (freshCloud.exists && freshCloud.data && mergePayloadRef.current) {
                  const merged = mergePayloadRef.current(
                    job.moduleId,
                    freshCloud.data,
                    job.payload,
                    freshCloud.updatedAtMs,
                    job.updatedAtMs,
                    true
                  );
                  payloadToSave = stripUndefinedDeep(merged);
                  finalSerializedHash = JSON.stringify(payloadToSave);
                  finalUpdatedAtMs = Math.max(
                    Date.now(),
                    job.updatedAtMs,
                    freshCloud.updatedAtMs + 1
                  );
                  moduleTimestampsRef.current[hashKey] = Math.max(
                    moduleTimestampsRef.current[hashKey] || 0,
                    finalUpdatedAtMs
                  );
                  // Only push merged snapshot back into React state if user hasn't typed a newer edit mid-flight
                  if ((moduleTimestampsRef.current[hashKey] || 0) <= finalUpdatedAtMs) {
                    applySingleModuleToState(
                      job.moduleId,
                      payloadToSave,
                      job.schoolId,
                      finalUpdatedAtMs,
                      true
                    );
                  }
                }
              }

              // Always apply our Universal CRDT Ledger right before Cloud write so no ledger-protected
              // record (salary slip, fee receipt, attendance, notice, student) can ever be dropped.
              // Both payloadToSave and ledger entries are already undefined-stripped, avoiding a second O(N) deep-clone.
              const ledgerEnforced = applyUniversalLedgerToModule(
                job.moduleId,
                payloadToSave,
                finalUpdatedAtMs,
                universalLedgersRef.current[job.moduleId]
              );
              const ledgerEnforcedJson = JSON.stringify(ledgerEnforced);
              if (ledgerEnforcedJson !== finalSerializedHash) {
                payloadToSave = ledgerEnforced;
                finalSerializedHash = ledgerEnforcedJson;
              }
            }

            // 3) AWAIT real Dual-Cloud write (Supabase primary + automatic Firebase Firestore chunked failover)
            const cloudRes = await writeModuleToFirestore(
              job.schoolId,
              job.moduleId,
              finalSerializedHash,
              finalUpdatedAtMs
            );

            if (cloudRes.ok) {
              lastOk = true;
              quotaWritePausedRef.current = false;
              consecutiveCloudFailuresRef.current[hashKey] = 0;
              const nextKnownCloudTs = Math.max(
                lastKnownCloudTsRef.current[hashKey] || 0,
                finalUpdatedAtMs
              );
              lastKnownCloudTsRef.current[hashKey] = nextKnownCloudTs;
              lastKnownCloudCountsRef.current[hashKey] = countCriticalArrays(payloadToSave);
              persistCloudTsEntry(hashKey, nextKnownCloudTs);
              // Only clear pending flag if a newer edit hasn't arrived while this write was in flight
              const latestLocalTs = moduleTimestampsRef.current[hashKey] || 0;
              const hasQueuedFollowup = Boolean(queuedModulePayloadsRef.current[hashKey]);
              if (latestLocalTs <= finalUpdatedAtMs && !hasQueuedFollowup) {
                dirtyLocalModulesRef.current.delete(hashKey);
                delete pendingPayloadsRef.current[hashKey];
                lastPushedHashRef.current[hashKey] = finalSerializedHash;
                saveLocalModuleBackup(
                  job.moduleId,
                  payloadToSave,
                  false,
                  job.schoolId,
                  finalUpdatedAtMs
                );
              }
              updatePendingCounter();
              if (dirtyLocalModulesRef.current.size === 0 && !hasQueuedFollowup) {
                if (fastRetryTimerRef.current) {
                  clearTimeout(fastRetryTimerRef.current);
                  fastRetryTimerRef.current = null;
                }
                setSyncStatus('connected');
                setSyncError(null);
                const providerLabel =
                  cloudRes.provider === 'firestore_failover'
                    ? 'Cloud Saved (Backup Sync) ✓'
                    : isSupabaseEnabled()
                    ? 'Supabase 24×7 Saved ✓'
                    : 'Cloud Saved ✓';
                setLastSyncedAt(
                  `${providerLabel} · ${new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}`
                );
                markLiveSaveState('saved', job.moduleId);
              }
            } else {
              lastOk = false;
              const failCount = (consecutiveCloudFailuresRef.current[hashKey] || 0) + 1;
              consecutiveCloudFailuresRef.current[hashKey] = failCount;
              const browserIsOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
              const shortReason = (cloudRes.errorMessage || '').trim().slice(0, 90);

              // Cloud write FAILED — stay 100% HONEST, keep pendingCloudWrite=true in IndexedDB!
              // IMPORTANT: Only pause auto-retry for Firebase daily quota when NOT using Supabase primary!
              if (cloudRes.isQuotaError && !isSupabaseEnabled()) {
                quotaWritePausedRef.current = true;
                setSyncError(
                  '⚠️ Firebase फ्री कोटा आज के लिए भर गया है। आपका नया डेटा अभी इस डिवाइस में सुरक्षित है (Cloud पर सेव बाकी है) — कृपया तुरंत "PC बैकअप" डाउनलोड करें और बाद में "अभी Cloud पर सेव करें" दबाएँ।'
                );
                setSyncStatus('error');
                markLiveSaveState('offline', job.moduleId);
              } else if (browserIsOnline && failCount === 1 && !job.forcePush) {
                // Silent fast auto-recovery on first transient network hiccup (3.5s) before alarming the user!
                setSyncStatus('syncing');
                markLiveSaveState('saving', job.moduleId);
                if (fastRetryTimerRef.current) {
                  clearTimeout(fastRetryTimerRef.current);
                }
                fastRetryTimerRef.current = setTimeout(() => {
                  fastRetryTimerRef.current = null;
                  if (
                    dirtyLocalModulesRef.current.size > 0 &&
                    !quotaWritePausedRef.current &&
                    (typeof navigator === 'undefined' || navigator.onLine !== false)
                  ) {
                    void retryPendingCloudSyncRef.current?.();
                  }
                }, 3_500);
              } else if (cloudRes.isOfflineError || !browserIsOnline) {
                setSyncError(
                  `⚠️ इंटरनेट धीमा या डिस्कनेक्ट होने से Cloud सेव पूरा नहीं हो पाया${shortReason ? ` (${shortReason})` : ''}। आपका डेटा इस डिवाइस में सुरक्षित है — बेहतर नेटवर्क आते ही अपने-आप Cloud पर सेव हो जाएगा (या "Sync & Merge" दबाएँ)।`
                );
                setSyncStatus('error');
                markLiveSaveState('offline', job.moduleId);
              } else {
                setSyncError(
                  `⚠️ Cloud पर सेव करने में अस्थायी त्रुटि आई (${shortReason || 'Server busy'})। आपका डेटा इस डिवाइस में सुरक्षित है — कृपया "Sync & Merge with Cloud Now" दबाएँ।`
                );
                setSyncStatus('error');
                markLiveSaveState('offline', job.moduleId);
              }
              updatePendingCounter();
              // Stop draining queue while offline so we don't spam failed retries; retryPendingCloudSync will resume automatically
              break;
            }
          }

          // Check if a newer edit arrived for this module while we were writing — if so, push it immediately next!
          const nextQueued = queuedModulePayloadsRef.current[hashKey];
          if (nextQueued) {
            delete queuedModulePayloadsRef.current[hashKey];
            currentJob = nextQueued;
          }
        }
      } finally {
        inFlightModuleKeysRef.current.delete(hashKey);
        if (inFlightModulePromisesRef.current[hashKey] === runPromise) {
          delete inFlightModulePromisesRef.current[hashKey];
        }
      }

      return lastOk;
      })();

      inFlightModulePromisesRef.current[hashKey] = runPromise;
      return runPromise;
    },
    [applySingleModuleToState, markLiveSaveState, syncModuleLedgersFromCloud, updatePendingCounter]
  );

  // Safe record-level union merge between Cloud and Local payloads so an offline device
  // with fewer cached records (e.g. 364 students) NEVER overwrites Cloud's full dataset (368 students)
  const mergeCloudAndLocalPayload = useCallback(
    (
      moduleId: ModuleId,
      cloudData: Record<string, unknown>,
      localData: Record<string, unknown>,
      cloudTs: number,
      localTs: number,
      preferLocal = false
    ): Record<string, unknown> => {
      const localWins = preferLocal || localTs >= cloudTs;
      const unionById = <T extends { id?: string }>(cloudArr: T[] = [], localArr: T[] = []): T[] => {
        const map = new Map<string, T>();
        const order: string[] = [];
        for (const item of cloudArr) {
          if (!item?.id) continue;
          map.set(item.id, item);
          order.push(item.id);
        }
        for (const item of localArr) {
          if (!item?.id) continue;
          if (!map.has(item.id)) {
            order.push(item.id);
            map.set(item.id, item);
          } else if (localWins) {
            map.set(item.id, item);
          }
        }
        return order.map((id) => map.get(id)!).filter(Boolean);
      };

      const maxTs = Math.max(cloudTs, localTs);

      if (moduleId === 'students_data') {
        const c = cloudData as Partial<StudentsDataPayload>;
        const l = localData as Partial<StudentsDataPayload>;
        const combinedStudents = mergeRecordsWithLedger(
          unionById(c.students || [], l.students || []),
          maxTs,
          studentLedgerRef.current,
          true
        );
        const mergedStu: Record<string, unknown> = {
          ...cloudData,
          ...localData,
          students: combinedStudents,
          studentRouteMap: { ...(c.studentRouteMap || {}), ...(l.studentRouteMap || {}) },
          studentCustomFees: { ...(c.studentCustomFees || {}), ...(l.studentCustomFees || {}) },
          studentPreviousDues: { ...(c.studentPreviousDues || {}), ...(l.studentPreviousDues || {}) },
          studentDiscounts: { ...(c.studentDiscounts || {}), ...(l.studentDiscounts || {}) },
          admissionRequests: unionById(c.admissionRequests || [], l.admissionRequests || []),
        };
        return applyUniversalLedgerToModule(
          'students_data',
          mergedStu,
          maxTs,
          universalLedgersRef.current.students_data
        );
      }

      if (moduleId === 'finance_data') {
        const c = cloudData as Partial<FinanceDataPayload>;
        const l = localData as Partial<FinanceDataPayload>;
        const combinedFees = mergeRecordsWithLedger(
          unionById(c.feeRecords || [], l.feeRecords || []),
          maxTs,
          feeLedgerRef.current,
          true
        );
        const combinedSalaries = mergeRecordsWithLedger(
          unionById(c.salaries || [], l.salaries || []),
          maxTs,
          salaryLedgerRef.current,
          true
        );
        const combinedExpenses = mergeRecordsWithLedger(
          unionById(c.expenses || [], l.expenses || []),
          maxTs,
          expenseLedgerRef.current,
          true
        );
        const combinedIncomes = mergeRecordsWithLedger(
          unionById(c.incomeRecords || [], l.incomeRecords || []),
          maxTs,
          incomeLedgerRef.current,
          true
        );
        const mergedFin: Record<string, unknown> = {
          ...cloudData,
          ...localData,
          feeRecords: combinedFees,
          feeStructures: unionById(c.feeStructures || [], l.feeStructures || []),
          expenses: combinedExpenses,
          salaries: combinedSalaries,
          incomeRecords: combinedIncomes,
          onlinePaymentRequests: unionById(
            c.onlinePaymentRequests || [],
            l.onlinePaymentRequests || []
          ),
        };
        return applyUniversalLedgerToModule(
          'finance_data',
          mergedFin,
          maxTs,
          universalLedgersRef.current.finance_data
        );
      }

      if (moduleId === 'core_directory') {
        const c = cloudData as Partial<CoreDirectoryPayload>;
        const l = localData as Partial<CoreDirectoryPayload>;
        const combinedNotices = mergeRecordsWithLedger(
          unionById(c.notices || [], l.notices || []),
          maxTs,
          noticeLedgerRef.current,
          true
        );
        const mergedCore: Record<string, unknown> = {
          ...cloudData,
          ...localData,
          settings: (() => {
            const mergedSettings = localWins
              ? { ...(c.settings || {}), ...(l.settings || {}) }
              : { ...(l.settings || {}), ...(c.settings || {}) };
            const resolvedOnlinePay = localWins
              ? l.settings?.onlinePaymentConfig ?? c.settings?.onlinePaymentConfig
              : c.settings?.onlinePaymentConfig ?? l.settings?.onlinePaymentConfig;
            if (resolvedOnlinePay) {
              mergedSettings.onlinePaymentConfig = resolvedOnlinePay;
            }
            return mergedSettings;
          })(),
          notices: combinedNotices,
          teachers: unionById(c.teachers || [], l.teachers || []),
          homework: unionById(c.homework || [], l.homework || []),
          classes: unionById(c.classes || [], l.classes || []),
          sections: unionById(c.sections || [], l.sections || []),
          subjects: unionById(c.subjects || [], l.subjects || []),
          sessions: unionById(c.sessions || [], l.sessions || []),
          transportRoutes: unionById(c.transportRoutes || [], l.transportRoutes || []),
          routeFeeGroups: unionById(c.routeFeeGroups || [], l.routeFeeGroups || []),
          customTemplateConfigs: localWins
            ? { ...(c.customTemplateConfigs || {}), ...(l.customTemplateConfigs || {}) }
            : { ...(l.customTemplateConfigs || {}), ...(c.customTemplateConfigs || {}) },
        };
        return applyUniversalLedgerToModule(
          'core_directory',
          mergedCore,
          maxTs,
          universalLedgersRef.current.core_directory
        );
      }

      if (moduleId === 'academic_ops') {
        const c = cloudData as Partial<AcademicOpsPayload>;
        const l = localData as Partial<AcademicOpsPayload>;
        const mergedAcad: Record<string, unknown> = {
          ...cloudData,
          ...localData,
          exams: mergeRecordsWithLedger(
            unionById(c.exams || [], l.exams || []),
            maxTs,
            examLedgerRef.current,
            true
          ),
          examSchedules: mergeRecordsWithLedger(
            unionById(c.examSchedules || [], l.examSchedules || []),
            maxTs,
            examScheduleLedgerRef.current,
            true
          ),
          examMarks: mergeRecordsWithLedger(
            unionById(c.examMarks || [], l.examMarks || []),
            maxTs,
            examMarkLedgerRef.current,
            true
          ),
          examAttendance: unionById(c.examAttendance || [], l.examAttendance || []),
          studentAttendance: (() => {
            const map = new Map<string, AcademicOpsPayload['studentAttendance'][number]>();
            const order: string[] = [];
            const put = (
              rec: AcademicOpsPayload['studentAttendance'][number],
              allowOverwrite: boolean
            ) => {
              if (!rec?.studentId || !rec?.date) return;
              const k = `${rec.studentId}__${rec.date}`;
              if (!map.has(k)) {
                order.push(k);
                map.set(k, rec);
              } else if (allowOverwrite) {
                map.set(k, rec);
              }
            };
            (c.studentAttendance || []).forEach((r) => put(r, true));
            (l.studentAttendance || []).forEach((r) => put(r, localWins));
            return order.map((k) => map.get(k)!).filter(Boolean);
          })(),
          teacherAttendance: (() => {
            const map = new Map<string, AcademicOpsPayload['teacherAttendance'][number]>();
            const order: string[] = [];
            const put = (
              rec: AcademicOpsPayload['teacherAttendance'][number],
              allowOverwrite: boolean
            ) => {
              if (!rec?.teacherId || !rec?.date) return;
              const k = `${rec.teacherId}__${rec.date}`;
              if (!map.has(k)) {
                order.push(k);
                map.set(k, rec);
              } else if (allowOverwrite) {
                map.set(k, rec);
              }
            };
            (c.teacherAttendance || []).forEach((r) => put(r, true));
            (l.teacherAttendance || []).forEach((r) => put(r, localWins));
            return order.map((k) => map.get(k)!).filter(Boolean);
          })(),
          leaveRequests: unionById(c.leaveRequests || [], l.leaveRequests || []),
          holidays: mergeRecordsWithLedger(
            unionById(c.holidays || [], l.holidays || []),
            maxTs,
            holidayLedgerRef.current,
            true
          ).sort((a, b) => (a.fromDate || '').localeCompare(b.fromDate || '')),
          timetableEntries: unionById(c.timetableEntries || [], l.timetableEntries || []),
          combinedClassGroups: unionById(c.combinedClassGroups || [], l.combinedClassGroups || []),
          syllabusItems: unionById(c.syllabusItems || [], l.syllabusItems || []),
          libraryBooks: unionById(c.libraryBooks || [], l.libraryBooks || []),
          libraryIssues: unionById(c.libraryIssues || [], l.libraryIssues || []),
          inventoryAssets: unionById(c.inventoryAssets || [], l.inventoryAssets || []),
          ptmEvents: unionById(c.ptmEvents || [], l.ptmEvents || []),
          visitorGatePasses: unionById(c.visitorGatePasses || [], l.visitorGatePasses || []),
        };
        return applyUniversalLedgerToModule(
          'academic_ops',
          mergedAcad,
          maxTs,
          universalLedgersRef.current.academic_ops
        );
      }

      if (moduleId === 'access_control') {
        const c = cloudData as Partial<AccessControlPayload>;
        const l = localData as Partial<AccessControlPayload>;
        const roleMap = new Map<string, AccessControlPayload['roles'][number]>();
        (c.roles || []).forEach((r) => {
          if (r?.role) roleMap.set(r.role, r);
        });
        (l.roles || []).forEach((r) => {
          if (r?.role && (!roleMap.has(r.role) || localWins)) {
            roleMap.set(r.role, r);
          }
        });
        const mergedAcc: Record<string, unknown> = {
          ...cloudData,
          ...localData,
          roles: Array.from(roleMap.values()),
          permissions: localWins
            ? { ...(c.permissions || {}), ...(l.permissions || {}) }
            : { ...(l.permissions || {}), ...(c.permissions || {}) },
          credentials: unionById(c.credentials || [], l.credentials || []),
          portalPermissions: localWins
            ? {
                ...DEFAULT_PORTAL_PERMISSIONS,
                ...(c.portalPermissions || {}),
                ...(l.portalPermissions || {}),
              }
            : {
                ...DEFAULT_PORTAL_PERMISSIONS,
                ...(l.portalPermissions || {}),
                ...(c.portalPermissions || {}),
              },
        };
        return applyUniversalLedgerToModule(
          'access_control',
          mergedAcc,
          maxTs,
          universalLedgersRef.current.access_control
        );
      }

      return localWins ? localData : cloudData;
    },
    []
  );

  const mergePayloadRef = useRef<typeof mergeCloudAndLocalPayload | null>(null);
  mergePayloadRef.current = mergeCloudAndLocalPayload;

  // Retry all pending local changes (with strict concurrency lock so intervals never overlap!)
  const retryPendingCloudSync = useCallback(async () => {
    if (isRetryingSyncRef.current) return;
    isRetryingSyncRef.current = true;
    try {
      quotaWritePausedRef.current = false;
      if (storageModeRef.current === 'LOCAL_UNLIMITED') {
        setStorageModeState('HYBRID_SAVER');
        storageModeRef.current = 'HYBRID_SAVER';
        localStorage.setItem('mmps_erp_storage_quota_mode', 'HYBRID_SAVER');
      }
      const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
      // Flush any offline-queued row-level Attendance / Marks / Fee / Salary mutations first!
      if (isSupabaseEnabled() && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        await flushPendingRowQueue(targetSchoolId).catch(() => {});
      }
      const moduleIds: ModuleId[] = [
        'core_directory',
        'students_data',
        'finance_data',
        'academic_ops',
        'access_control',
      ];

      // Inspect IndexedDB for any pending edits surviving a browser refresh
      for (const mId of moduleIds) {
        const hashKey = `${targetSchoolId}__${mId}`;
        if (!pendingPayloadsRef.current[hashKey]) {
          const localRec = await readBestLocalModuleBackup<Record<string, unknown>>(
            mId,
            targetSchoolId
          );
          if (localRec?.pendingCloudWrite && localRec.data) {
            pendingPayloadsRef.current[hashKey] = {
              moduleId: mId,
              data: localRec.data,
              schoolId: targetSchoolId,
              updatedAtMs: localRec.updatedAtMs,
            };
            dirtyLocalModulesRef.current.add(hashKey);
          }
        }
      }
      updatePendingCounter();

      const pendingEntries = Object.values(pendingPayloadsRef.current);
      if (pendingEntries.length === 0) {
        // Quietly mirror any modules that previously used Firestore failover back to Supabase once Supabase is reachable
        if (isSupabaseEnabled() && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
          const catchupModules = getSupabaseCatchupModulesForSchool(targetSchoolId);
          for (const mId of catchupModules) {
            const hashKey = `${targetSchoolId}__${mId}`;
            if (inFlightModuleKeysRef.current.has(hashKey) || dirtyLocalModulesRef.current.has(hashKey)) {
              continue;
            }
            const stateByModule: Record<ModuleId, unknown> = {
              core_directory: latestStateRef.current.coreDirectory,
              students_data: latestStateRef.current.studentsData,
              finance_data: latestStateRef.current.financeData,
              academic_ops: latestStateRef.current.academicOps,
              access_control: latestStateRef.current.accessControl,
            };
            const ts = Math.max(moduleTimestampsRef.current[hashKey] || Date.now(), 1);
            const cleaned = stripUndefinedDeep(stateByModule[mId] as Record<string, unknown>);
            const res = await writeModuleToSupabase(
              targetSchoolId,
              mId,
              JSON.stringify(cleaned),
              ts
            );
            if (res.ok) {
              clearSupabaseCatchupNeeded(targetSchoolId, mId);
            } else {
              break;
            }
          }
          if (dirtyLocalModulesRef.current.size === 0) {
            setSyncError(null);
            setSyncStatus('connected');
          }
        }
        return;
      }

      setSyncStatus('syncing');
      for (const item of pendingEntries) {
        const hashKey = `${item.schoolId}__${item.moduleId}`;
        if (inFlightModuleKeysRef.current.has(hashKey)) continue;

        // Ultra-fast 40-byte timestamp check first: ONLY download & merge if another device
        // actually wrote a strictly newer revision since our baseline (eliminates 10 MB double-downloads on retry!)
        let payloadToPush = item.data as Record<string, unknown>;
        const knownBaseTs = lastKnownCloudTsRef.current[hashKey] || 0;
        let cloudUpdatedAtMs = knownBaseTs;

        const remoteTsProbe = isSupabaseEnabled()
          ? await readModuleTimestampFromSupabase(item.schoolId, item.moduleId)
          : null;
        const needsCloudMerge =
          knownBaseTs === 0 ||
          remoteTsProbe === null ||
          remoteTsProbe > knownBaseTs;

        if (needsCloudMerge) {
          const [cloudCheck] = await Promise.all([
            readModuleFromFirestore(item.schoolId, item.moduleId, true, 0, true),
            syncModuleLedgersFromCloud(item.schoolId, item.moduleId),
          ]);
          if (cloudCheck.exists && cloudCheck.data) {
            cloudUpdatedAtMs = cloudCheck.updatedAtMs || 0;
            if (knownBaseTs === 0 || cloudUpdatedAtMs > knownBaseTs) {
              payloadToPush = mergeCloudAndLocalPayload(
                item.moduleId,
                cloudCheck.data,
                payloadToPush,
                cloudUpdatedAtMs,
                item.updatedAtMs,
                true
              );
              lastKnownCloudTsRef.current[hashKey] = Math.max(
                lastKnownCloudTsRef.current[hashKey] || 0,
                cloudUpdatedAtMs
              );
            }
          }
        }
        const nextTs = Math.max(Date.now(), item.updatedAtMs, cloudUpdatedAtMs + 1);
        const ok = await pushModuleUpdate(
          item.moduleId,
          payloadToPush,
          item.schoolId,
          nextTs,
          true,
          false
        );
        if (!ok && typeof navigator !== 'undefined' && navigator.onLine === false) {
          break;
        }
      }
    } finally {
      isRetryingSyncRef.current = false;
    }
  }, [mergeCloudAndLocalPayload, pushModuleUpdate, syncModuleLedgersFromCloud, updatePendingCounter]);
  retryPendingCloudSyncRef.current = retryPendingCloudSync;

  // Authoritative Cloud-First Startup & Sync Loader with Strict Monotonic Timestamp Protection
  // GUARANTEES: Older Express JSON or static index.html snapshots can NEVER overwrite newer Cloud or Local edits!
  const loadFromWebsiteServerDb = useCallback(
    async (explicitSchoolId?: string) => {
      const targetSchoolId = (explicitSchoolId || activeSchoolIdRef.current || SCHOOL_ID).trim();
      const isPrimarySchool = targetSchoolId === SCHOOL_ID;
      const moduleIds: ModuleId[] = [
        'core_directory',
        'students_data',
        'finance_data',
        'academic_ops',
        'access_control',
      ];
      setSyncStatus('syncing');

      // Step 1: Read Local Best (IndexedDB + localStorage) for all 5 modules
      const localMap: Partial<
        Record<ModuleId, { updatedAtMs: number; pendingCloudWrite: boolean; data: Record<string, unknown> }>
      > = {};
      await Promise.all(
        moduleIds.map(async (mId) => {
          const rec = await readBestLocalModuleBackup<Record<string, unknown>>(mId, targetSchoolId);
          if (rec?.data) {
            localMap[mId] = rec;
          }
        })
      );

      // Step 2: Read Cloud Firestore FIRST (unless in LOCAL_UNLIMITED mode or quota is paused)
      const cloudResults: Record<
        ModuleId,
        Awaited<ReturnType<typeof readModuleFromFirestore>>
      > = {} as Record<ModuleId, Awaited<ReturnType<typeof readModuleFromFirestore>>>;

      // Always load local atomic + universal ledgers (IndexedDB + localStorage) first so offline edits are protected immediately
      studentLedgerRef.current = mergeLedgers(
        studentLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'students')
      );
      feeLedgerRef.current = mergeLedgers(
        feeLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'finance')
      );
      salaryLedgerRef.current = mergeLedgers(
        salaryLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'salaries')
      );
      expenseLedgerRef.current = mergeLedgers(
        expenseLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'expenses')
      );
      incomeLedgerRef.current = mergeLedgers(
        incomeLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'income_records')
      );
      noticeLedgerRef.current = mergeLedgers(
        noticeLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'notices')
      );
      examLedgerRef.current = mergeLedgers(
        examLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'exams')
      );
      examScheduleLedgerRef.current = mergeLedgers(
        examScheduleLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'exam_schedules')
      );
      examMarkLedgerRef.current = mergeLedgers(
        examMarkLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'exam_marks')
      );
      holidayLedgerRef.current = mergeLedgers(
        holidayLedgerRef.current,
        loadLocalLedgerSync(targetSchoolId, 'holidays')
      );

      await Promise.all(
        moduleIds.map(async (mId) => {
          const bestLocalU = await loadBestLocalUniversalLedger(targetSchoolId, mId);
          universalLedgersRef.current[mId] = mergeUniversalLedgers(
            universalLedgersRef.current[mId],
            bestLocalU
          );
        })
      );

      const isLocalOnlyMode = storageModeRef.current === 'LOCAL_UNLIMITED';
      if (!isLocalOnlyMode && !quotaWritePausedRef.current) {
        const [
          ,
          loadedStuLedger,
          loadedFeeLedger,
          loadedSalaryLedger,
          loadedExpenseLedger,
          loadedIncomeLedger,
          loadedNoticeLedger,
          loadedExamLedger,
          loadedExamSchedLedger,
          loadedExamMarkLedger,
          loadedHolidayLedger,
          loadedUCore,
          loadedUStu,
          loadedUFin,
          loadedUAcad,
          loadedUAcc,
        ] = await Promise.all([
          Promise.all(
            moduleIds.map(async (mId) => {
              // Always pass knownLocalTs=0 for academic_ops so monthly attendance shards (web_att_*)
              // always hydrate completely and instantly self-heal any stale/partial IndexedDB cache!
              const knownLocalTs = mId === 'academic_ops' ? 0 : localMap[mId]?.updatedAtMs || 0;
              cloudResults[mId] = await readModuleFromFirestore(
                targetSchoolId,
                mId,
                true,
                knownLocalTs
              );
            })
          ),
          loadAtomicLedgerFromCloud<StudentsDataPayload['students'][number]>(
            targetSchoolId,
            'students'
          ),
          loadAtomicLedgerFromCloud<FinanceDataPayload['feeRecords'][number]>(
            targetSchoolId,
            'finance'
          ),
          loadAtomicLedgerFromCloud<FinanceDataPayload['salaries'][number]>(
            targetSchoolId,
            'salaries'
          ),
          loadAtomicLedgerFromCloud<FinanceDataPayload['expenses'][number]>(
            targetSchoolId,
            'expenses'
          ),
          loadAtomicLedgerFromCloud<NonNullable<FinanceDataPayload['incomeRecords']>[number]>(
            targetSchoolId,
            'income_records'
          ),
          loadAtomicLedgerFromCloud<CoreDirectoryPayload['notices'][number]>(
            targetSchoolId,
            'notices'
          ),
          loadAtomicLedgerFromCloud<AcademicOpsPayload['exams'][number]>(
            targetSchoolId,
            'exams'
          ),
          loadAtomicLedgerFromCloud<NonNullable<AcademicOpsPayload['examSchedules']>[number]>(
            targetSchoolId,
            'exam_schedules'
          ),
          loadAtomicLedgerFromCloud<AcademicOpsPayload['examMarks'][number]>(
            targetSchoolId,
            'exam_marks'
          ),
          loadAtomicLedgerFromCloud<NonNullable<AcademicOpsPayload['holidays']>[number]>(
            targetSchoolId,
            'holidays'
          ),
          loadUniversalLedgerFromCloud(targetSchoolId, 'core_directory'),
          loadUniversalLedgerFromCloud(targetSchoolId, 'students_data'),
          loadUniversalLedgerFromCloud(targetSchoolId, 'finance_data'),
          loadUniversalLedgerFromCloud(targetSchoolId, 'academic_ops'),
          loadUniversalLedgerFromCloud(targetSchoolId, 'access_control'),
        ]);

        studentLedgerRef.current = mergeLedgers(studentLedgerRef.current, loadedStuLedger);
        feeLedgerRef.current = mergeLedgers(feeLedgerRef.current, loadedFeeLedger);
        salaryLedgerRef.current = mergeLedgers(salaryLedgerRef.current, loadedSalaryLedger);
        expenseLedgerRef.current = mergeLedgers(expenseLedgerRef.current, loadedExpenseLedger);
        incomeLedgerRef.current = mergeLedgers(incomeLedgerRef.current, loadedIncomeLedger);
        noticeLedgerRef.current = mergeLedgers(noticeLedgerRef.current, loadedNoticeLedger);
        examLedgerRef.current = mergeLedgers(examLedgerRef.current, loadedExamLedger);
        examScheduleLedgerRef.current = mergeLedgers(
          examScheduleLedgerRef.current,
          loadedExamSchedLedger
        );
        examMarkLedgerRef.current = mergeLedgers(examMarkLedgerRef.current, loadedExamMarkLedger);
        holidayLedgerRef.current = mergeLedgers(holidayLedgerRef.current, loadedHolidayLedger);

        // Merge Cloud Universal Ledgers + absorb all legacy ledgers into the Universal Ledger
        universalLedgersRef.current.core_directory = persistLocalUniversalLedger(
          targetSchoolId,
          'core_directory',
          absorbLegacyCollectionLedger(
            mergeUniversalLedgers(universalLedgersRef.current.core_directory, loadedUCore),
            'notices',
            noticeLedgerRef.current
          ),
          true
        );
        universalLedgersRef.current.students_data = persistLocalUniversalLedger(
          targetSchoolId,
          'students_data',
          absorbLegacyCollectionLedger(
            mergeUniversalLedgers(universalLedgersRef.current.students_data, loadedUStu),
            'students',
            studentLedgerRef.current
          ),
          true
        );
        let mergedUFin = mergeUniversalLedgers(universalLedgersRef.current.finance_data, loadedUFin);
        mergedUFin = absorbLegacyCollectionLedger(mergedUFin, 'feeRecords', feeLedgerRef.current);
        mergedUFin = absorbLegacyCollectionLedger(mergedUFin, 'salaries', salaryLedgerRef.current);
        mergedUFin = absorbLegacyCollectionLedger(mergedUFin, 'expenses', expenseLedgerRef.current);
        mergedUFin = absorbLegacyCollectionLedger(mergedUFin, 'incomeRecords', incomeLedgerRef.current);
        universalLedgersRef.current.finance_data = persistLocalUniversalLedger(
          targetSchoolId,
          'finance_data',
          mergedUFin,
          true
        );
        let mergedUAcad = mergeUniversalLedgers(universalLedgersRef.current.academic_ops, loadedUAcad);
        mergedUAcad = absorbLegacyCollectionLedger(mergedUAcad, 'exams', examLedgerRef.current);
        mergedUAcad = absorbLegacyCollectionLedger(
          mergedUAcad,
          'examSchedules',
          examScheduleLedgerRef.current
        );
        mergedUAcad = absorbLegacyCollectionLedger(mergedUAcad, 'examMarks', examMarkLedgerRef.current);
        mergedUAcad = absorbLegacyCollectionLedger(mergedUAcad, 'holidays', holidayLedgerRef.current);
        universalLedgersRef.current.academic_ops = persistLocalUniversalLedger(
          targetSchoolId,
          'academic_ops',
          mergedUAcad,
          true
        );
        universalLedgersRef.current.access_control = persistLocalUniversalLedger(
          targetSchoolId,
          'access_control',
          mergeUniversalLedgers(universalLedgersRef.current.access_control, loadedUAcc),
          true
        );
        refreshLedgerStats();
      }

      const anyCloudReachable = moduleIds.some((mId) => cloudResults[mId]?.reachable);
      const anyCloudQuotaError = moduleIds.some((mId) => cloudResults[mId]?.isQuotaError);
      if (anyCloudQuotaError && !isSupabaseEnabled()) {
        quotaWritePausedRef.current = true;
      }

      // Step 3: Read Express Server DB (/api/web-erp-db) with a strict 2.5s timeout ONLY if not known static host
      let expressModules: Record<string, unknown> = {};
      let expressTimestamps: Record<string, number> = {};
      let expressAvailable = false;
      if (expressApiAvailableRef.current !== false) {
      try {
        const expressController = new AbortController();
        const expressTimer = setTimeout(() => expressController.abort(), 2500);
        try {
          const resp = await fetch(`/api/web-erp-db?schoolId=${encodeURIComponent(targetSchoolId)}`, {
            signal: expressController.signal,
          });
          const contentType = resp.headers.get('content-type') || '';
          if (resp.ok && contentType.includes('application/json')) {
            const json = (await resp.json()) as {
              ok?: boolean;
              modules?: Record<string, unknown>;
              moduleTimestamps?: Record<string, number>;
              media?: Record<string, MediaDoc>;
              authorizedEmails?: AuthorizedEmailDoc[];
              schoolsRegistry?: SchoolTenantDoc[];
            };
            expressAvailable = true;
            expressApiAvailableRef.current = true;
            expressModules = json.modules || {};
            expressTimestamps = json.moduleTimestamps || {};

            if (Array.isArray(json.schoolsRegistry) && json.schoolsRegistry.length > 0) {
              setSchoolsRegistry(json.schoolsRegistry);
            }
            if (json.media && typeof json.media === 'object') {
              setMediaCache((prev) => {
                const merged = { ...prev, ...json.media };
                safePersistMediaCache(merged);
                return merged;
              });
            } else if (!isPrimarySchool) {
              setMediaCache({});
            }
            if (Array.isArray(json.authorizedEmails)) {
              setAuthorizedEmails(json.authorizedEmails);
            } else if (!isPrimarySchool) {
              setAuthorizedEmails([]);
            }
          } else {
            expressApiAvailableRef.current = false;
          }
        } finally {
          clearTimeout(expressTimer);
        }
      } catch {
        // Expected on static hosting (https://mmpsnagora.in)
        expressApiAvailableRef.current = false;
      }
      }

      // Step 4: Read static embedded snapshot from index.html (ONLY read-only emergency fallback if both Cloud & Local are empty)
      let embeddedModules: Record<string, unknown> = {};
      let embeddedTimestamps: Record<string, number> = {};
      if (typeof window !== 'undefined') {
        const w = window as unknown as {
          __MMPS_EMBEDDED_DB__?: {
            modules?: Record<string, unknown>;
            moduleTimestamps?: Record<string, number>;
            media?: Record<string, MediaDoc>;
            authorizedEmails?: AuthorizedEmailDoc[];
            schoolsRegistry?: SchoolTenantDoc[];
          };
        };
        if (w.__MMPS_EMBEDDED_DB__?.modules) {
          embeddedModules = w.__MMPS_EMBEDDED_DB__.modules;
          embeddedTimestamps = w.__MMPS_EMBEDDED_DB__.moduleTimestamps || {};
          if (
            !expressAvailable &&
            Array.isArray(w.__MMPS_EMBEDDED_DB__.schoolsRegistry) &&
            w.__MMPS_EMBEDDED_DB__.schoolsRegistry.length > 0
          ) {
            setSchoolsRegistry(w.__MMPS_EMBEDDED_DB__.schoolsRegistry);
          }
          if (!expressAvailable && w.__MMPS_EMBEDDED_DB__.media) {
            setMediaCache((prev) => ({ ...w.__MMPS_EMBEDDED_DB__!.media, ...prev }));
          }
          if (!expressAvailable && Array.isArray(w.__MMPS_EMBEDDED_DB__.authorizedEmails)) {
            setAuthorizedEmails(w.__MMPS_EMBEDDED_DB__.authorizedEmails);
          }
        }
      }

      // Step 5: Per-module authoritative conflict resolution (Monotonic updatedAtMs)
      const expressBackfillModules: Record<string, unknown> = {};
      const expressBackfillTimestamps: Record<string, number> = {};
      const pendingPushes: Array<{ moduleId: ModuleId; data: Record<string, unknown>; updatedAtMs: number }> = [];

      for (const mId of moduleIds) {
        const hashKey = `${targetSchoolId}__${mId}`;
        const localRec = localMap[mId];
        const cloudRec = cloudResults[mId];
        const expressData = expressModules[mId] as Record<string, unknown> | undefined;
        // Legacy Express JSON files without moduleTimestamps get ts = 1 so they NEVER beat newer Cloud edits
        const expressTs =
          expressData && typeof expressTimestamps[mId] === 'number' && expressTimestamps[mId] > 0
            ? expressTimestamps[mId]
            : expressData
            ? 1
            : 0;
        const embeddedData = embeddedModules[mId] as Record<string, unknown> | undefined;
        const embeddedTs =
          embeddedData && typeof embeddedTimestamps[mId] === 'number' && embeddedTimestamps[mId] > 0
            ? embeddedTimestamps[mId]
            : embeddedData
            ? 1
            : 0;

        // Track authoritative Cloud version timestamp & collection counts so anti-shrink guard knows exact baseline
        if (cloudRec?.exists && cloudRec.updatedAtMs > 0) {
          const nextKnown = Math.max(
            lastKnownCloudTsRef.current[hashKey] || 0,
            cloudRec.updatedAtMs
          );
          lastKnownCloudTsRef.current[hashKey] = nextKnown;
          persistCloudTsEntry(hashKey, nextKnown);
          if (cloudRec.data && typeof cloudRec.data === 'object') {
            const counts: Record<string, number> = {};
            for (const [k, v] of Object.entries(cloudRec.data)) {
              if (Array.isArray(v)) counts[k] = v.length;
            }
            lastKnownCloudCountsRef.current[hashKey] = counts;
          }
        }

        // GOLDEN ZERO-DATA-LOSS GUARD:
        // If user made an edit in memory WHILE loadFromWebsiteServerDb was in-flight, ALWAYS CRDT-merge
        // it with fresh Cloud data before queueing push so neither device can ever overwrite the other!
        if (dirtyLocalModulesRef.current.has(hashKey) && pendingPayloadsRef.current[hashKey]?.data) {
          const livePending = pendingPayloadsRef.current[hashKey];
          const pendingDataObj = livePending.data as Record<string, unknown>;
          const mergedPendingData =
            cloudRec?.exists && cloudRec.data
              ? mergeCloudAndLocalPayload(
                  mId,
                  cloudRec.data,
                  pendingDataObj,
                  cloudRec.updatedAtMs,
                  livePending.updatedAtMs,
                  true
                )
              : pendingDataObj;
          const nextPendingTs = Math.max(
            Date.now(),
            livePending.updatedAtMs,
            (cloudRec?.updatedAtMs || 0) + 1
          );
          const { normalized } = applySingleModuleToState(
            mId,
            mergedPendingData,
            targetSchoolId,
            nextPendingTs,
            true
          );
          pendingPayloadsRef.current[hashKey] = {
            moduleId: mId,
            data: normalized,
            schoolId: targetSchoolId,
            updatedAtMs: nextPendingTs,
          };
          pendingPushes.push({
            moduleId: mId,
            data: normalized,
            updatedAtMs: nextPendingTs,
          });
          continue;
        }

        // RULE 0: Multi-chunk Cloud module unchanged — reuse local IndexedDB directly ONLY when there is NO pending local edit!
        if (cloudRec?.exists && cloudRec.unchanged && localRec?.data && !localRec.pendingCloudWrite) {
          const hadLegacyPin =
            mId === 'core_directory' && JSON.stringify(localRec.data).includes('454660');
          const { normalized } = applySingleModuleToState(
            mId,
            localRec.data,
            targetSchoolId,
            hadLegacyPin ? Math.max(Date.now(), cloudRec.updatedAtMs + 1) : cloudRec.updatedAtMs,
            hadLegacyPin
          );
          if (hadLegacyPin) {
            const healedTs = Math.max(Date.now(), cloudRec.updatedAtMs + 1);
            pendingPushes.push({ moduleId: mId, data: normalized, updatedAtMs: healedTs });
          } else {
            dirtyLocalModulesRef.current.delete(hashKey);
            delete pendingPayloadsRef.current[hashKey];
          }
          continue;
        }

        // RULE 1: Unsynced local edit (pendingCloudWrite === true — EVEN under clock skew!) OR strictly newer local data
        // ALWAYS CRDT-merge with Cloud whenever Cloud exists so neither device can ever wipe the other's records!
        if (
          localRec?.data &&
          (localRec.pendingCloudWrite ||
            (localRec.updatedAtMs > (cloudRec?.updatedAtMs || 0) &&
              localRec.updatedAtMs > expressTs))
        ) {
          const mergedPayload =
            cloudRec?.exists && cloudRec.data
              ? mergeCloudAndLocalPayload(
                  mId,
                  cloudRec.data,
                  localRec.data,
                  cloudRec.updatedAtMs,
                  localRec.updatedAtMs,
                  true
                )
              : localRec.data;
          const mergedTs = Math.max(Date.now(), localRec.updatedAtMs, (cloudRec?.updatedAtMs || 0) + 1);
          const { normalized } = applySingleModuleToState(
            mId,
            mergedPayload,
            targetSchoolId,
            mergedTs,
            true
          );
          dirtyLocalModulesRef.current.add(hashKey);
          pendingPayloadsRef.current[hashKey] = {
            moduleId: mId,
            data: normalized,
            schoolId: targetSchoolId,
            updatedAtMs: mergedTs,
          };
          pendingPushes.push({
            moduleId: mId,
            data: normalized,
            updatedAtMs: mergedTs,
          });
          continue;
        }

        // RULE 2: Cloud Firestore document EXISTS — Cloud is authoritative unless Express is strictly newer
        if (cloudRec?.exists && cloudRec.data) {
          if (expressData && expressTs > cloudRec.updatedAtMs && expressTs >= (localRec?.updatedAtMs || 0)) {
            // NEVER blindly overwrite Cloud with Express JSON — always CRDT-merge both!
            const mergedExpress = mergeCloudAndLocalPayload(
              mId,
              cloudRec.data,
              expressData,
              cloudRec.updatedAtMs,
              expressTs,
              true
            );
            const mergedExpressTs = Math.max(Date.now(), expressTs, cloudRec.updatedAtMs + 1);
            const { normalized } = applySingleModuleToState(
              mId,
              mergedExpress,
              targetSchoolId,
              mergedExpressTs,
              true
            );
            pendingPushes.push({
              moduleId: mId,
              data: normalized,
              updatedAtMs: mergedExpressTs,
            });
          } else {
            const hadLegacyPin =
              mId === 'core_directory' && JSON.stringify(cloudRec.data).includes('454660');
            const effectiveTs = hadLegacyPin
              ? Math.max(Date.now(), cloudRec.updatedAtMs + 1)
              : cloudRec.updatedAtMs;
            const { normalized } = applySingleModuleToState(
              mId,
              cloudRec.data,
              targetSchoolId,
              effectiveTs,
              hadLegacyPin
            );

            // Auto-anchor any historical Cloud records into the Universal CRDT Ledger once
            // so even records created before the Universal Ledger existed are 100% protected!
            const baselineSeed = seedMissingBaselineIntoUniversalLedger(
              mId,
              normalized,
              universalLedgersRef.current[mId],
              effectiveTs
            );
            if (baselineSeed.changed) {
              universalLedgersRef.current[mId] = persistLocalUniversalLedger(
                targetSchoolId,
                mId,
                baselineSeed.nextLedger,
                true
              );
              if (!isLocalOnlyMode && !quotaWritePausedRef.current) {
                void saveUniversalLedgerToCloud(
                  targetSchoolId,
                  mId,
                  universalLedgersRef.current[mId],
                  Math.max(Date.now(), effectiveTs)
                );
              }
            }

            if (hadLegacyPin) {
              pendingPushes.push({
                moduleId: mId,
                data: normalized,
                updatedAtMs: effectiveTs,
              });
            } else {
              dirtyLocalModulesRef.current.delete(hashKey);
              delete pendingPayloadsRef.current[hashKey];
            }
            // Keep Express JSON updated with latest Cloud data when running in AI Studio
            if (expressAvailable && effectiveTs >= expressTs) {
              expressBackfillModules[mId] = normalized;
              expressBackfillTimestamps[mId] = effectiveTs;
            }
          }
          continue;
        }

        // RULE 3: Cloud Firestore is reachable, and this module doc genuinely does NOT exist yet in Cloud
        if (cloudRec?.reachable && !cloudRec.exists) {
          let seedData: Record<string, unknown> | undefined;
          let seedTs = Date.now();

          if (localRec?.data && localRec.updatedAtMs >= expressTs && localRec.updatedAtMs >= embeddedTs) {
            seedData = localRec.data;
            seedTs = Math.max(localRec.updatedAtMs, Date.now());
          } else if (expressData && expressTs >= embeddedTs) {
            seedData = expressData;
            seedTs = Math.max(expressTs, Date.now());
          } else if (embeddedData) {
            seedData = embeddedData;
            seedTs = Math.max(embeddedTs, Date.now());
          } else if (isPrimarySchool && (mId === 'students_data' || mId === 'finance_data' || mId === 'academic_ops')) {
            // One-time legacy collection migration check (non-web_ doc)
            try {
              const legacySnap = await getDoc(doc(db, 'schools', SCHOOL_ID, 'sync_modules', mId));
              if (legacySnap.exists()) {
                const defaults =
                  mId === 'students_data'
                    ? DEFAULT_STUDENTS_DATA
                    : mId === 'finance_data'
                    ? DEFAULT_FINANCE_DATA
                    : DEFAULT_ACADEMIC_OPS;
                const { data: legacyDecoded } = decodeModuleDoc(
                  legacySnap.data() as Record<string, unknown>,
                  defaults
                );
                seedData = legacyDecoded as unknown as Record<string, unknown>;
              }
            } catch {
              // Ignore legacy fallback error
            }
          }

          if (seedData) {
            const { normalized } = applySingleModuleToState(mId, seedData, targetSchoolId, seedTs, true);
            pendingPushes.push({
              moduleId: mId,
              data: normalized,
              updatedAtMs: seedTs,
            });
          } else if (!isPrimarySchool) {
            if (mId === 'students_data') setStudentsData(DEFAULT_STUDENTS_DATA);
            if (mId === 'finance_data') setFinanceData(DEFAULT_FINANCE_DATA);
            if (mId === 'academic_ops') setAcademicOps(DEFAULT_ACADEMIC_OPS);
            if (mId === 'access_control') setAccessControl(DEFAULT_ACCESS_CONTROL);
          }
          continue;
        }

        // RULE 4: Cloud Firestore is UNREACHABLE (offline / error)
        // NEVER push to Cloud and NEVER let older embedded HTML overwrite newer IndexedDB!
        if (localRec?.data && localRec.updatedAtMs >= expressTs) {
          applySingleModuleToState(
            mId,
            localRec.data,
            targetSchoolId,
            localRec.updatedAtMs,
            Boolean(localRec.pendingCloudWrite)
          );
          if (localRec.pendingCloudWrite) {
            dirtyLocalModulesRef.current.add(hashKey);
            pendingPayloadsRef.current[hashKey] = {
              moduleId: mId,
              data: localRec.data,
              schoolId: targetSchoolId,
              updatedAtMs: localRec.updatedAtMs,
            };
          }
        } else if (expressData) {
          applySingleModuleToState(mId, expressData, targetSchoolId, expressTs, false);
        } else if (embeddedData) {
          // Only use embedded snapshot if BOTH local IndexedDB and Express had nothing!
          applySingleModuleToState(mId, embeddedData, targetSchoolId, embeddedTs, false);
        }
      }

      // Sync latest Cloud data back into local Express JSON file (when running inside AI Studio)
      if (expressAvailable && Object.keys(expressBackfillModules).length > 0) {
        fetch('/api/web-erp-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schoolId: targetSchoolId,
            modules: expressBackfillModules,
            moduleTimestamps: expressBackfillTimestamps,
          }),
        }).catch(() => {});
      }

      // Pull uploaded photos from Cloud media store ASYNCHRONOUSLY in background so startup & login NEVER block on bulk base64 photos!
      const hasCachedMedia = Boolean(localStorage.getItem('mmps_media_cache_v1'));
      if (anyCloudReachable && !hasCachedMedia) {
        void (async () => {
          try {
            let cloudMedia: Record<string, MediaDoc> = {};
            if (isSupabaseEnabled()) {
              cloudMedia = await loadMediaFromSupabase(targetSchoolId);
            } else {
              const mediaSnap = await Promise.race([
                getDocs(collection(db, 'schools', SCHOOL_ID, 'media')),
                new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000)),
              ]);
              if (mediaSnap && !mediaSnap.empty) {
                mediaSnap.forEach((mDoc) => {
                  const rawMedia = mDoc.data() as MediaDoc;
                  if (rawMedia && rawMedia.dataUri) {
                    cloudMedia[mDoc.id] = { ...rawMedia, mediaId: rawMedia.mediaId || mDoc.id };
                  }
                });
              }
            }
            if (Object.keys(cloudMedia).length > 0) {
              setMediaCache((prev) => {
                const merged = { ...prev, ...cloudMedia };
                safePersistMediaCache(merged);
                return merged;
              });
            }
          } catch {
            // Ignore media fetch error if offline
          }
        })();
      }

      // Flush any unsynced local edits / first-time Cloud seeds in background (only if Cloud is reachable)
      if (anyCloudReachable && !isLocalOnlyMode && pendingPushes.length > 0) {
        void (async () => {
          for (const p of pendingPushes) {
            await pushModuleUpdate(p.moduleId, p.data, targetSchoolId, p.updatedAtMs, true);
          }
        })();
      }

      // Probe & hydrate true Row-Level PostgreSQL tables (0.2s zero-conflict Attendance/Marks/Fees/Salaries)
      // plus automatic zero-loss migration of any legacy records not yet in the row tables!
      if (anyCloudReachable && !isLocalOnlyMode && isSupabaseEnabled()) {
        void refreshRowTablesStatusRef.current?.(true, targetSchoolId);
      }

      initialCloudHydratedRef.current = true;
      updatePendingCounter();

      const hasSafeLocalOrServerData =
        expressAvailable ||
        Object.keys(localMap).length > 0 ||
        Object.keys(embeddedModules).length > 0;

      if (isLocalOnlyMode) {
        setSyncStatus('connected');
        setSyncError(null);
        setLastSyncedAt(
          `Local Unlimited DB Active ✓ · ${new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}`
        );
      } else if (!anyCloudReachable && hasSafeLocalOrServerData) {
        setSyncStatus('connected');
        setSyncError(null);
        setLastSyncedAt(
          anyCloudQuotaError
            ? 'Safe Local DB Active ✓ (Cloud Daily Quota Full)'
            : 'Safe Local DB Active ✓ (Offline Mode)'
        );
      } else if (!anyCloudReachable) {
        setSyncStatus('error');
        setSyncError(
          anyCloudQuotaError
            ? '⚠️ Firebase का दैनिक फ्री कोटा भर गया है। अभी आपके डिवाइस का सुरक्षित लोकल डेटा दिख रहा है।'
            : '⚠️ अभी Cloud Database से संपर्क नहीं हो पाया (Offline / Network issue)। आपके डिवाइस में सेव लोकल डेटा दिख रहा है।'
        );
      } else if (dirtyLocalModulesRef.current.size === 0) {
        setSyncStatus('connected');
        setSyncError(null);
        const providerLabel = isSupabaseEnabled() ? 'Supabase 24×7 Synced ✓' : 'Cloud Synced ✓';
        setLastSyncedAt(
          `${providerLabel} · ${new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}`
        );
      }
    },
    [
      applySingleModuleToState,
      mergeCloudAndLocalPayload,
      pushModuleUpdate,
      refreshLedgerStats,
      updatePendingCounter,
    ]
  );

  useEffect(() => {
    void loadFromWebsiteServerDb(activeSchoolId);
  }, [loadFromWebsiteServerDb, activeSchoolId, syncGeneration]);

  // Real-time Live Cloud Listener — Supabase 24x7 Realtime (preferred) or Firestore onSnapshot fallback
  useEffect(() => {
    if (storageMode === 'LOCAL_UNLIMITED' || quotaWritePausedRef.current) {
      return;
    }
    const targetSchoolId = (activeSchoolId || SCHOOL_ID).trim();

    if (isSupabaseEnabled()) {
      return subscribeSupabaseModules(targetSchoolId, ({ moduleId: mId, payload, updatedAtMs }) => {
        const hashKey = `${targetSchoolId}__${mId}`;
        if (dirtyLocalModulesRef.current.has(hashKey) || inFlightModuleKeysRef.current.has(hashKey)) {
          return;
        }

        // STRICT MONOTONIC ECHO GUARD: Ignore <= currentTs because Postgres JSONB reorders object keys
        // alphabetically, so comparing JSON.stringify on our own echo always differed and caused unnecessary full re-renders!
        const currentTs = moduleTimestampsRef.current[hashKey] || 0;
        if (updatedAtMs <= currentTs) return;

        void (async () => {
          let finalPayload = payload;
          let finalTs = updatedAtMs;

          // CRITICAL SHARD REHYDRATION GUARD FOR academic_ops:
          // web_academic_ops stores studentAttendance: [] + _attendanceSharded: true while the real
          // attendance rows live in compact monthly shards (web_att_YYYY-MM). NEVER apply the raw
          // Realtime row directly or back-month attendance will instantly disappear!
          const isShardedAcademicOps =
            mId === 'academic_ops' &&
            (Boolean(payload._attendanceSharded) ||
              !Array.isArray(payload.studentAttendance) ||
              payload.studentAttendance.length === 0);

          if (isShardedAcademicOps) {
            const hydrated = await readModuleFromSupabase(targetSchoolId, 'academic_ops', 0, 1);
            if (!hydrated.reachable || !hydrated.exists || !hydrated.data) {
              return;
            }
            const localAttCount = latestStateRef.current.academicOps?.studentAttendance?.length || 0;
            const remoteAttCount = Array.isArray(hydrated.data.studentAttendance)
              ? hydrated.data.studentAttendance.length
              : 0;
            if (localAttCount > 0 && remoteAttCount === 0) {
              // Never wipe existing local attendance with an unexpectedly empty shard hydration
              return;
            }
            finalPayload = hydrated.data;
            finalTs = Math.max(updatedAtMs, hydrated.updatedAtMs || updatedAtMs);
          } else {
            await syncModuleLedgersFromCloud(targetSchoolId, mId);
          }

          // When true Row-Level PostgreSQL tables are active, preserve live row-table collections
          // so a legacy module blob Realtime event can NEVER overwrite instant row-level edits!
          const rtStatus = rowTablesStatusRef.current;
          if (mId === 'academic_ops' && rtStatus) {
            const patched = { ...finalPayload };
            if (rtStatus.tables.mmps_student_attendance.exists) {
              patched.studentAttendance = latestStateRef.current.academicOps.studentAttendance;
            }
            if (rtStatus.tables.mmps_exam_marks.exists) {
              patched.examMarks = latestStateRef.current.academicOps.examMarks;
            }
            finalPayload = patched;
          } else if (mId === 'finance_data' && rtStatus) {
            const patched = { ...finalPayload };
            if (rtStatus.tables.mmps_fee_records.exists) {
              patched.feeRecords = latestStateRef.current.financeData.feeRecords;
            }
            if (rtStatus.tables.mmps_salary_records.exists) {
              patched.salaries = latestStateRef.current.financeData.salaries;
            }
            if (rtStatus.tables.mmps_expenses.exists) {
              patched.expenses = latestStateRef.current.financeData.expenses;
            }
            if (rtStatus.tables.mmps_income_records.exists) {
              patched.incomeRecords = latestStateRef.current.financeData.incomeRecords;
            }
            finalPayload = patched;
          } else if (mId === 'students_data' && rtStatus) {
            const patched = { ...finalPayload };
            if (rtStatus.tables.mmps_students.exists) {
              patched.students = latestStateRef.current.studentsData.students;
            }
            finalPayload = patched;
          }

          if (dirtyLocalModulesRef.current.has(hashKey) || inFlightModuleKeysRef.current.has(hashKey)) {
            return;
          }
          const latestCurrentTs = moduleTimestampsRef.current[hashKey] || 0;
          if (finalTs <= latestCurrentTs) return;

          const nextKnown = Math.max(
            lastKnownCloudTsRef.current[hashKey] || 0,
            finalTs
          );
          lastKnownCloudTsRef.current[hashKey] = nextKnown;
          persistCloudTsEntry(hashKey, nextKnown);
          applySingleModuleToState(mId, finalPayload, targetSchoolId, finalTs, false);
          if (dirtyLocalModulesRef.current.size === 0) {
            setSyncStatus('connected');
            setSyncError(null);
            setLastSyncedAt(
              `Supabase 24×7 Live ✓ · ${new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}`
            );
          }
        })();
      });
    }

    const moduleIds: ModuleId[] = [
      'core_directory',
      'students_data',
      'finance_data',
      'academic_ops',
      'access_control',
    ];

    const unsubs = moduleIds.map((mId) => {
      const cloudDocId = getWebCloudDocId(targetSchoolId, mId);
      const hashKey = `${targetSchoolId}__${mId}`;
      return onSnapshot(
        doc(db, 'schools', SCHOOL_ID, 'sync_modules', cloudDocId),
        async (snap) => {
          if (!snap.exists()) return;
          // Never let our own optimistic echo or stale SDK cache overwrite newer state
          if (snap.metadata.hasPendingWrites) return;
          if (dirtyLocalModulesRef.current.has(hashKey)) return;
          if (snap.metadata.fromCache && (moduleTimestampsRef.current[hashKey] || 0) > 0) return;

          const assembled = await reassembleModuleSnapshot(snap, targetSchoolId, mId, false);
          if (!assembled) return;

          // Re-check after async chunk reassembly so an edit made mid-fetch is never reverted
          if (dirtyLocalModulesRef.current.has(hashKey)) return;

          const currentTs = moduleTimestampsRef.current[hashKey] || 0;
          // STRICT MONOTONIC GUARD: Reject any remote document older than what we already hold!
          if (assembled.updatedAtMs < currentTs) {
            return;
          }
          if (
            assembled.updatedAtMs === currentTs &&
            lastPushedHashRef.current[hashKey] === assembled.serializedJson
          ) {
            return;
          }

          applySingleModuleToState(mId, assembled.data, targetSchoolId, assembled.updatedAtMs, false);
          if (dirtyLocalModulesRef.current.size === 0) {
            setSyncStatus('connected');
            setSyncError(null);
            setLastSyncedAt(
              `Live Synced ✓ · ${new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}`
            );
          }
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.GET,
            `schools/${SCHOOL_ID}/sync_modules/${cloudDocId}`,
            false
          );
        }
      );
    });

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [activeSchoolId, applySingleModuleToState, storageMode, syncModuleLedgersFromCloud]);

  const scheduleModulePush = useCallback(
    <T extends object>(moduleId: ModuleId, nextData: T) => {
      const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
      const hashKey = `${targetSchoolId}__${moduleId}`;
      const nextTs = Math.max(Date.now(), (moduleTimestampsRef.current[hashKey] || 0) + 1);
      moduleTimestampsRef.current[hashKey] = nextTs;

      // Mark pendingCloudWrite = true immediately so an incoming snapshot or page refresh NEVER wipes this edit!
      const shouldQueueCloud = storageModeRef.current !== 'LOCAL_UNLIMITED';
      if (shouldQueueCloud) {
        dirtyLocalModulesRef.current.add(hashKey);
        pendingPayloadsRef.current[hashKey] = {
          moduleId,
          data: nextData,
          schoolId: targetSchoolId,
          updatedAtMs: nextTs,
        };
        updatePendingCounter();
      }

      // Save immediately (0ms) to Unlimited IndexedDB + localStorage with pendingCloudWrite flag
      saveLocalModuleBackup(moduleId, nextData, shouldQueueCloud, targetSchoolId, nextTs);

      if (debounceTimersRef.current[hashKey]) {
        clearTimeout(debounceTimersRef.current[hashKey]);
        delete debounceTimersRef.current[hashKey];
      }
      setSyncStatus('syncing');
      if (shouldQueueCloud) {
        markLiveSaveState('saving', moduleId);
      }
      // Smart 350ms micro-coalesce: local IndexedDB is ALREADY saved at 0ms above;
      // coalescing rapid bursts (e.g. multi-field / bulk loops) into ONE clean Cloud upload
      // prevents overlapping Supabase requests while still feeling instant!
      // (Tab close/hide and waitForCloudSave flush immediately at 0ms.)
      debounceTimersRef.current[hashKey] = setTimeout(() => {
        delete debounceTimersRef.current[hashKey];
        void trackCloudWrite(
          pushModuleUpdate(moduleId, nextData, targetSchoolId, nextTs, false, false, true)
        );
      }, 350);
    },
    [markLiveSaveState, pushModuleUpdate, trackCloudWrite, updatePendingCounter]
  );

  // Flush debounced saves immediately on tab hide/close, warn on beforeunload if unsaved, and auto-retry when online/focused
  useEffect(() => {
    const flushAllDebouncedNow = () => {
      Object.keys(debounceTimersRef.current).forEach((k) => {
        clearTimeout(debounceTimersRef.current[k]);
        delete debounceTimersRef.current[k];
      });
      const pending = Object.values(pendingPayloadsRef.current);
      pending.forEach((item) => {
        const hashKey = `${item.schoolId}__${item.moduleId}`;
        if (inFlightModuleKeysRef.current.has(hashKey)) return;
        void trackCloudWrite(
          pushModuleUpdate(
            item.moduleId,
            item.data as Record<string, unknown>,
            item.schoolId,
            item.updatedAtMs,
            true
          )
        );
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && dirtyLocalModulesRef.current.size > 0) {
        flushAllDebouncedNow();
      } else if (
        document.visibilityState === 'visible' &&
        (dirtyLocalModulesRef.current.size > 0 ||
          getSupabaseCatchupModulesForSchool(activeSchoolIdRef.current || SCHOOL_ID).length > 0) &&
        !quotaWritePausedRef.current &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        void retryPendingCloudSync();
      }
    };

    const handlePageHide = () => {
      if (dirtyLocalModulesRef.current.size > 0) {
        flushAllDebouncedNow();
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyLocalModulesRef.current.size > 0 || inFlightModuleKeysRef.current.size > 0) {
        flushAllDebouncedNow();
        e.preventDefault();
        e.returnValue =
          'कुछ बदलाव अभी Cloud पर सेव हो रहे हैं। कृपया 2 सेकंड रुकें ताकि आपका डेटा सुरक्षित सेव हो सके।';
      }
    };

    const handleOnlineOrFocus = () => {
      if (
        (dirtyLocalModulesRef.current.size > 0 ||
          getSupabaseCatchupModulesForSchool(activeSchoolIdRef.current || SCHOOL_ID).length > 0) &&
        !quotaWritePausedRef.current &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        void retryPendingCloudSync();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('online', handleOnlineOrFocus);
    window.addEventListener('focus', handleOnlineOrFocus);

    const retryInterval = setInterval(() => {
      const hasCatchup =
        getSupabaseCatchupModulesForSchool(activeSchoolIdRef.current || SCHOOL_ID).length > 0;
      if (
        (dirtyLocalModulesRef.current.size > 0 || hasCatchup) &&
        !quotaWritePausedRef.current &&
        !isRetryingSyncRef.current &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        void retryPendingCloudSync();
      }
    }, 15_000);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('online', handleOnlineOrFocus);
      window.removeEventListener('focus', handleOnlineOrFocus);
      clearInterval(retryInterval);
      if (fastRetryTimerRef.current) {
        clearTimeout(fastRetryTimerRef.current);
        fastRetryTimerRef.current = null;
      }
    };
  }, [pushModuleUpdate, retryPendingCloudSync, trackCloudWrite]);

  // Silent rolling Cloud Backup Vault refresh (throttled every 30 mins & only when network is idle)
  // so today's Cloud Restore Point stays up-to-date WITHOUT competing with live mobile attendance/marks saves!
  const scheduleRollingAutoBackup = useCallback((nowMs: number) => {
    const canPushCloud =
      storageModeRef.current !== 'LOCAL_UNLIMITED' && !quotaWritePausedRef.current;
    if (!canPushCloud) return;
    const elapsed = nowMs - lastAutoBackupRefreshAtRef.current;
    if (elapsed < 30 * 60 * 1000) return;

    if (autoBackupTimerRef.current) clearTimeout(autoBackupTimerRef.current);
    autoBackupTimerRef.current = setTimeout(() => {
      autoBackupTimerRef.current = null;
      // Never compete with active module writes on slow mobile connections
      if (inFlightModuleKeysRef.current.size > 0 || dirtyLocalModulesRef.current.size > 0) {
        return;
      }
      lastAutoBackupRefreshAtRef.current = Date.now();
      const snap = latestStateRef.current;
      const schId = activeSchoolIdRef.current || SCHOOL_ID;
      if (
        snap.studentsData.students.length === 0 &&
        snap.financeData.salaries.length === 0 &&
        snap.coreDirectory.teachers.length === 0
      ) {
        return;
      }
      void saveCloudDailyBackupSnapshot(
        schId,
        {
          dateKey: todayIso(),
          createdAtMs: Date.now(),
          schoolId: schId,
          core_directory: snap.coreDirectory,
          students_data: snap.studentsData,
          finance_data: snap.financeData,
          access_control: snap.accessControl,
          academic_ops_exams: {
            exams: snap.academicOps.exams || [],
            examSchedules: snap.academicOps.examSchedules || [],
            examMarks: snap.academicOps.examMarks || [],
            examAttendance: snap.academicOps.examAttendance || [],
            studentAttendance: snap.academicOps.studentAttendance || [],
            teacherAttendance: snap.academicOps.teacherAttendance || [],
            timetableEntries: snap.academicOps.timetableEntries || [],
            combinedClassGroups: snap.academicOps.combinedClassGroups || [],
            holidays: snap.academicOps.holidays || [],
            leaveRequests: snap.academicOps.leaveRequests || [],
            libraryBooks: snap.academicOps.libraryBooks || [],
            libraryIssues: snap.academicOps.libraryIssues || [],
            syllabusItems: snap.academicOps.syllabusItems || [],
            ptmEvents: snap.academicOps.ptmEvents || [],
            visitorGatePasses: snap.academicOps.visitorGatePasses || [],
            inventoryAssets: snap.academicOps.inventoryAssets || [],
            bellConfig: snap.academicOps.bellConfig,
            onlineResultConfig: snap.academicOps.onlineResultConfig,
          },
        },
        'Auto-Synced Full ERP Snapshot'
      );
    }, 20_000);
  }, []);

  // Records EVERY add/edit/delete across ALL 45 fields into the Universal CRDT Ledger (IndexedDB + Dual-Cloud)
  const recordUniversalMutation = useCallback(
    (
      moduleId: ModuleId,
      prevObj: Record<string, unknown>,
      nextObj: Record<string, unknown>,
      nowMs: number
    ) => {
      const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
      const canPushCloud =
        storageModeRef.current !== 'LOCAL_UNLIMITED' && !quotaWritePausedRef.current;
      const diff = diffAndUpdateUniversalLedger(
        moduleId,
        prevObj,
        nextObj,
        universalLedgersRef.current[moduleId],
        nowMs
      );
      if (diff.changed) {
        universalLedgersRef.current[moduleId] = persistLocalUniversalLedger(
          targetSchoolId,
          moduleId,
          diff.nextLedger
        );
        if (canPushCloud) {
          const hashKey = `${targetSchoolId}__${moduleId}`;
          // Wait for the primary module write to settle first so mobile bandwidth is NOT split in half!
          const ledgerPromise = trackCloudWrite(
            (async () => {
              await new Promise((r) => setTimeout(r, 150));
              const activePrimary = inFlightModulePromisesRef.current[hashKey];
              if (activePrimary) {
                try {
                  await activePrimary;
                } catch {
                  // Continue with ledger push attempt regardless
                }
              }
              return saveUniversalLedgerToCloud(
                targetSchoolId,
                moduleId,
                universalLedgersRef.current[moduleId],
                nowMs
              );
            })()
          );
          latestLedgerSavePromisesRef.current[hashKey] = ledgerPromise;
          void ledgerPromise.finally(() => {
            if (latestLedgerSavePromisesRef.current[hashKey] === ledgerPromise) {
              delete latestLedgerSavePromisesRef.current[hashKey];
            }
          });
        }
        scheduleRollingAutoBackup(nowMs);
      }
    },
    [scheduleRollingAutoBackup, trackCloudWrite]
  );

  // Awaits real Dual-Cloud confirmation (both Universal Ledger + Module Snapshot) for an edit just triggered,
  // including safely waiting if React 18 has not yet flushed the functional state updater callback.
  const waitForCloudSave = useCallback(async (moduleId?: ModuleId): Promise<boolean> => {
    if (storageModeRef.current === 'LOCAL_UNLIMITED') return true;
    const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
    const targetModules: ModuleId[] = moduleId
      ? [moduleId]
      : ['core_directory', 'students_data', 'finance_data', 'academic_ops', 'access_control'];

    // 1) If an update*Data() call was just invoked synchronously on the previous line, wait for React to run its updater
    await Promise.all(
      targetModules.map((mod) => {
        if ((pendingUpdaterFlushRef.current[mod] || 0) <= 0) return Promise.resolve();
        return new Promise<void>((resolve) => {
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(done, 250);
          if (!updaterFlushedResolversRef.current[mod]) {
            updaterFlushedResolversRef.current[mod] = [];
          }
          updaterFlushedResolversRef.current[mod]!.push(done);
        });
      })
    );

    // 1.5) Immediately flush any micro-debounced writes for targetModules so callers never wait extra 350ms
    for (const mod of targetModules) {
      const hashKey = `${targetSchoolId}__${mod}`;
      if (debounceTimersRef.current[hashKey]) {
        clearTimeout(debounceTimersRef.current[hashKey]);
        delete debounceTimersRef.current[hashKey];
        const pendingItem = pendingPayloadsRef.current[hashKey];
        if (pendingItem && !inFlightModuleKeysRef.current.has(hashKey)) {
          void trackCloudWrite(
            pushModuleUpdate(
              pendingItem.moduleId,
              pendingItem.data as Record<string, unknown>,
              pendingItem.schoolId,
              pendingItem.updatedAtMs,
              false,
              false,
              true
            )
          );
        }
      }
    }

    // 2) Await the authoritative primary module Cloud commit (including attendance monthly shards).
    // Secondary universal ledger sync completes silently in the background without blocking UI confirmation.
    let allConfirmed = true;
    for (let pass = 0; pass < 3; pass++) {
      const activeTasks: Array<Promise<boolean>> = [];
      for (const mod of targetModules) {
        const hashKey = `${targetSchoolId}__${mod}`;
        const modPromise = inFlightModulePromisesRef.current[hashKey];
        if (modPromise) activeTasks.push(modPromise);
      }
      if (activeTasks.length === 0) break;
      const results = await Promise.allSettled(activeTasks);
      for (const r of results) {
        if (r.status === 'rejected' || r.value === false) {
          allConfirmed = false;
        }
      }
    }

    for (const mod of targetModules) {
      const hashKey = `${targetSchoolId}__${mod}`;
      if (dirtyLocalModulesRef.current.has(hashKey)) {
        allConfirmed = false;
      }
    }
    return allConfirmed;
  }, [pushModuleUpdate, trackCloudWrite]);

  const updateCoreDirectory = useCallback(
    (updater: (prev: CoreDirectoryPayload) => CoreDirectoryPayload) => {
      markUpdaterScheduled('core_directory');
      setCoreDirectory((prev) => {
        const next = updater(prev);
        const nowMs = Date.now();
        const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
        const { nextLedger, changed } = diffAndUpdateNoticeLedger(
          prev.notices || [],
          next.notices || [],
          noticeLedgerRef.current,
          nowMs
        );
        if (changed) {
          noticeLedgerRef.current = saveLocalLedgerSync(targetSchoolId, 'notices', nextLedger);
        }
        latestStateRef.current.coreDirectory = next;
        recordUniversalMutation(
          'core_directory',
          prev as unknown as Record<string, unknown>,
          next as unknown as Record<string, unknown>,
          nowMs
        );
        scheduleModulePush('core_directory', next);
        markUpdaterExecuted('core_directory');
        return next;
      });
    },
    [markUpdaterExecuted, markUpdaterScheduled, recordUniversalMutation, scheduleModulePush]
  );

  const updateStudentsData = useCallback(
    (updater: (prev: StudentsDataPayload) => StudentsDataPayload) => {
      markUpdaterScheduled('students_data');
      setStudentsData((prev) => {
        const next = updater(prev);
        const nowMs = Date.now();
        const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
        const hashKey = `${targetSchoolId}__students_data`;

        const fastPath = detectStudentsRowFastPath(prev, next);
        const rtStatus = rowTablesStatusRef.current;
        const studentsRowReady = Boolean(rtStatus?.tables.mmps_students.exists);
        const studentsDiff =
          fastPath.studentsChanged && studentsRowReady
            ? diffRecordsById(prev.students || [], next.students || [])
            : null;

        const canUseInstantRowOnly =
          storageModeRef.current !== 'LOCAL_UNLIMITED' &&
          !fastPath.otherFieldsChanged &&
          fastPath.studentsChanged &&
          studentsRowReady;

        if (canUseInstantRowOnly) {
          latestStateRef.current.studentsData = next;
          moduleTimestampsRef.current[hashKey] = Math.max(
            nowMs,
            (moduleTimestampsRef.current[hashKey] || 0) + 1
          );
          setSyncStatus('syncing');
          markLiveSaveState('saving', 'students_data');

          const rowCommitPromise = (async (): Promise<boolean> => {
            if (
              !studentsDiff ||
              (studentsDiff.upserted.length === 0 && studentsDiff.deletedIds.length === 0)
            ) {
              markLiveSaveState('saved', 'students_data');
              setSyncStatus('connected');
              return true;
            }
            const res = await saveStudentsDiffToRowTable(targetSchoolId, studentsDiff, nowMs);
            if (res.ok) {
              setSyncStatus('connected');
              setSyncError(null);
              setLastSyncedAt(
                `⚡ Instant Row-DB Saved ✓ · ${new Date().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}`
              );
              markLiveSaveState('saved', 'students_data');
            } else {
              markLiveSaveState('offline', 'students_data');
            }
            return res.ok;
          })();

          inFlightModulePromisesRef.current[hashKey] = rowCommitPromise;
          void trackCloudWrite(rowCommitPromise).finally(() => {
            if (inFlightModulePromisesRef.current[hashKey] === rowCommitPromise) {
              delete inFlightModulePromisesRef.current[hashKey];
            }
          });
          setTimeout(() => {
            saveLocalModuleBackup('students_data', next, false, targetSchoolId, nowMs);
          }, 40);
          markUpdaterExecuted('students_data');
          return next;
        }

        // Standard module path + mirror changed student rows to row table if active
        if (
          studentsDiff &&
          (studentsDiff.upserted.length > 0 || studentsDiff.deletedIds.length > 0)
        ) {
          void trackCloudWrite(saveStudentsDiffToRowTable(targetSchoolId, studentsDiff, nowMs));
        }

        const { nextLedger, changed } = diffAndUpdateStudentLedger(
          prev.students,
          next.students,
          studentLedgerRef.current,
          nowMs
        );
        if (changed) {
          studentLedgerRef.current = saveLocalLedgerSync(targetSchoolId, 'students', nextLedger);
          refreshLedgerStats();
        }
        latestStateRef.current.studentsData = next;
        recordUniversalMutation(
          'students_data',
          prev as unknown as Record<string, unknown>,
          next as unknown as Record<string, unknown>,
          nowMs
        );
        scheduleModulePush('students_data', next);
        markUpdaterExecuted('students_data');
        return next;
      });
    },
    [
      markLiveSaveState,
      markUpdaterExecuted,
      markUpdaterScheduled,
      recordUniversalMutation,
      scheduleModulePush,
      refreshLedgerStats,
      trackCloudWrite,
    ]
  );

  // =========================================================================
  // INSTANT ROW-LEVEL POSTGRESQL ENGINE (Hydration, Auto-Migration & Realtime)
  // =========================================================================
  const refreshRowTablesStatusRef = useRef<
    ((runAutoMigrate?: boolean, explicitSchoolId?: string) => Promise<RowTablesStatus>) | null
  >(null);

  const refreshRowTablesStatus = useCallback(
    async (runAutoMigrate = false, explicitSchoolId?: string): Promise<RowTablesStatus> => {
      const targetSchoolId = (explicitSchoolId || activeSchoolIdRef.current || SCHOOL_ID).trim();
      const status = await probeSupabaseRowTables(targetSchoolId, true);
      rowTablesStatusRef.current = status;
      setRowTablesStatus(status);

      const anyTableReady =
        status.tables.mmps_student_attendance.exists ||
        status.tables.mmps_exam_marks.exists ||
        status.tables.mmps_fee_records.exists ||
        status.tables.mmps_salary_records.exists ||
        status.tables.mmps_students.exists ||
        status.tables.mmps_expenses.exists ||
        status.tables.mmps_income_records.exists;

      if (!anyTableReady || storageModeRef.current === 'LOCAL_UNLIMITED') {
        return status;
      }

      // 1) Flush any offline-queued row mutations first
      await flushPendingRowQueue(targetSchoolId).catch(() => {});

      // 2) Load ALL rows from active row-level tables in parallel (paginated — never capped at 1,000!)
      const [
        attRes,
        marksRes,
        feesRes,
        salRes,
        stuRes,
        expRes,
        incRes,
        freshLegacyAcad,
        freshLegacyFin,
        freshLegacyStu,
      ] = await Promise.all([
        status.tables.mmps_student_attendance.exists
          ? loadAllStudentAttendanceFromRowTable(targetSchoolId)
          : Promise.resolve(null),
        status.tables.mmps_exam_marks.exists
          ? loadAllExamMarksFromRowTable(targetSchoolId)
          : Promise.resolve(null),
        status.tables.mmps_fee_records.exists
          ? loadAllFeeRecordsFromRowTable(targetSchoolId)
          : Promise.resolve(null),
        status.tables.mmps_salary_records.exists
          ? loadAllSalaryRecordsFromRowTable(targetSchoolId)
          : Promise.resolve(null),
        status.tables.mmps_students.exists
          ? loadAllStudentsFromRowTable(targetSchoolId)
          : Promise.resolve(null),
        status.tables.mmps_expenses.exists
          ? loadAllExpensesFromRowTable(targetSchoolId)
          : Promise.resolve(null),
        status.tables.mmps_income_records.exists
          ? loadAllIncomeRecordsFromRowTable(targetSchoolId)
          : Promise.resolve(null),
        runAutoMigrate
          ? readModuleFromSupabase(targetSchoolId, 'academic_ops', 0, 2)
          : Promise.resolve(null),
        runAutoMigrate
          ? readModuleFromSupabase(targetSchoolId, 'finance_data', 0, 2)
          : Promise.resolve(null),
        runAutoMigrate
          ? readModuleFromSupabase(targetSchoolId, 'students_data', 0, 2)
          : Promise.resolve(null),
      ]);

      const migrationTasks: Array<Promise<unknown>> = [];
      let needsMigration = false;

      // 3) Merge Academic Ops row tables (Student Attendance + Exam Marks)
      if ((attRes && attRes.ok) || (marksRes && marksRes.ok)) {
        const curAcad = latestStateRef.current.academicOps;
        const legacyCloudAtt =
          freshLegacyAcad?.exists &&
          freshLegacyAcad.data &&
          Array.isArray(freshLegacyAcad.data.studentAttendance)
            ? (freshLegacyAcad.data.studentAttendance as AcademicOpsPayload['studentAttendance'])
            : [];
        const legacyCloudMarks =
          freshLegacyAcad?.exists &&
          freshLegacyAcad.data &&
          Array.isArray(freshLegacyAcad.data.examMarks)
            ? (freshLegacyAcad.data.examMarks as AcademicOpsPayload['examMarks'])
            : [];
        const combinedLegacyAtt = [...legacyCloudAtt, ...(curAcad.studentAttendance || [])];
        const combinedLegacyMarks = [...legacyCloudMarks, ...(curAcad.examMarks || [])];

        let nextAtt = curAcad.studentAttendance;
        let nextMarks = curAcad.examMarks;
        let acadChanged = false;

        if (attRes && attRes.ok) {
          const { merged, missingFromDb } = mergeAttendanceWithRowTable(
            combinedLegacyAtt,
            attRes.active,
            attRes.deletedKeys
          );
          if (merged.length !== curAcad.studentAttendance.length || attRes.active.length > 0) {
            nextAtt = merged;
            acadChanged = true;
          }
          if (runAutoMigrate && missingFromDb.length > 0) {
            needsMigration = true;
            migrationTasks.push(
              saveStudentAttendanceDiffToRowTable(
                targetSchoolId,
                { upserted: missingFromDb, deleted: [] },
                Date.now()
              )
            );
          }
        }

        if (marksRes && marksRes.ok) {
          const { merged, missingFromDb } = mergeIdRecordsWithRowTable(
            combinedLegacyMarks,
            marksRes.active,
            marksRes.deletedIds
          );
          if (merged.length !== (curAcad.examMarks || []).length || marksRes.active.length > 0) {
            nextMarks = merged;
            acadChanged = true;
          }
          if (runAutoMigrate && missingFromDb.length > 0) {
            needsMigration = true;
            migrationTasks.push(
              saveExamMarksDiffToRowTable(
                targetSchoolId,
                { upserted: missingFromDb, deletedIds: [] },
                Date.now()
              )
            );
          }
        }

        if (acadChanged) {
          const updatedAcad: AcademicOpsPayload = {
            ...curAcad,
            studentAttendance: nextAtt,
            examMarks: nextMarks,
          };
          latestStateRef.current.academicOps = updatedAcad;
          setAcademicOps(updatedAcad);
          setTimeout(() => {
            saveLocalModuleBackup('academic_ops', updatedAcad, false, targetSchoolId, Date.now());
          }, 80);
        }
      }

      // 4) Merge Finance row tables (Fee Receipts + Salary Slips + Expenses + Other Income)
      if (
        (feesRes && feesRes.ok) ||
        (salRes && salRes.ok) ||
        (expRes && expRes.ok) ||
        (incRes && incRes.ok)
      ) {
        const curFin = latestStateRef.current.financeData;
        const legacyCloudFees =
          freshLegacyFin?.exists &&
          freshLegacyFin.data &&
          Array.isArray(freshLegacyFin.data.feeRecords)
            ? (freshLegacyFin.data.feeRecords as FinanceDataPayload['feeRecords'])
            : [];
        const legacyCloudSalaries =
          freshLegacyFin?.exists &&
          freshLegacyFin.data &&
          Array.isArray(freshLegacyFin.data.salaries)
            ? (freshLegacyFin.data.salaries as FinanceDataPayload['salaries'])
            : [];
        const legacyCloudExpenses =
          freshLegacyFin?.exists &&
          freshLegacyFin.data &&
          Array.isArray(freshLegacyFin.data.expenses)
            ? (freshLegacyFin.data.expenses as FinanceDataPayload['expenses'])
            : [];
        const legacyCloudIncome =
          freshLegacyFin?.exists &&
          freshLegacyFin.data &&
          Array.isArray(freshLegacyFin.data.incomeRecords)
            ? (freshLegacyFin.data.incomeRecords as NonNullable<FinanceDataPayload['incomeRecords']>)
            : [];
        const combinedLegacyFees = [...legacyCloudFees, ...(curFin.feeRecords || [])];
        const combinedLegacySalaries = [...legacyCloudSalaries, ...(curFin.salaries || [])];
        const combinedLegacyExpenses = [...legacyCloudExpenses, ...(curFin.expenses || [])];
        const combinedLegacyIncome = [...legacyCloudIncome, ...(curFin.incomeRecords || [])];

        let nextFees = curFin.feeRecords;
        let nextSalaries = curFin.salaries;
        let nextExpenses = curFin.expenses;
        let nextIncome = curFin.incomeRecords || [];
        let finChanged = false;

        if (feesRes && feesRes.ok) {
          const { merged, missingFromDb } = mergeIdRecordsWithRowTable(
            combinedLegacyFees,
            feesRes.active,
            feesRes.deletedIds
          );
          if (merged.length !== (curFin.feeRecords || []).length || feesRes.active.length > 0) {
            nextFees = merged;
            finChanged = true;
          }
          if (runAutoMigrate && missingFromDb.length > 0) {
            needsMigration = true;
            migrationTasks.push(
              saveFeeRecordsDiffToRowTable(
                targetSchoolId,
                { upserted: missingFromDb, deletedIds: [] },
                Date.now()
              )
            );
          }
        }

        if (salRes && salRes.ok) {
          const { merged, missingFromDb } = mergeIdRecordsWithRowTable(
            combinedLegacySalaries,
            salRes.active,
            salRes.deletedIds
          );
          if (merged.length !== (curFin.salaries || []).length || salRes.active.length > 0) {
            nextSalaries = merged;
            finChanged = true;
          }
          if (runAutoMigrate && missingFromDb.length > 0) {
            needsMigration = true;
            migrationTasks.push(
              saveSalaryRecordsDiffToRowTable(
                targetSchoolId,
                { upserted: missingFromDb, deletedIds: [] },
                Date.now()
              )
            );
          }
        }

        if (expRes && expRes.ok) {
          const { merged, missingFromDb } = mergeIdRecordsWithRowTable(
            combinedLegacyExpenses,
            expRes.active,
            expRes.deletedIds
          );
          if (merged.length !== (curFin.expenses || []).length || expRes.active.length > 0) {
            nextExpenses = merged;
            finChanged = true;
          }
          if (runAutoMigrate && missingFromDb.length > 0) {
            needsMigration = true;
            migrationTasks.push(
              saveExpensesDiffToRowTable(
                targetSchoolId,
                { upserted: missingFromDb, deletedIds: [] },
                Date.now()
              )
            );
          }
        }

        if (incRes && incRes.ok) {
          const { merged, missingFromDb } = mergeIdRecordsWithRowTable(
            combinedLegacyIncome,
            incRes.active,
            incRes.deletedIds
          );
          if (merged.length !== (curFin.incomeRecords || []).length || incRes.active.length > 0) {
            nextIncome = merged;
            finChanged = true;
          }
          if (runAutoMigrate && missingFromDb.length > 0) {
            needsMigration = true;
            migrationTasks.push(
              saveIncomeRecordsDiffToRowTable(
                targetSchoolId,
                { upserted: missingFromDb, deletedIds: [] },
                Date.now()
              )
            );
          }
        }

        if (finChanged) {
          const updatedFin: FinanceDataPayload = {
            ...curFin,
            feeRecords: nextFees,
            salaries: nextSalaries,
            expenses: nextExpenses,
            incomeRecords: nextIncome,
          };
          latestStateRef.current.financeData = updatedFin;
          setFinanceData(updatedFin);
          setTimeout(() => {
            saveLocalModuleBackup('finance_data', updatedFin, false, targetSchoolId, Date.now());
          }, 80);
        }
      }

      // 5) Merge Students row table (mmps_students)
      if (stuRes && stuRes.ok) {
        const curStu = latestStateRef.current.studentsData;
        const legacyCloudStudents =
          freshLegacyStu?.exists &&
          freshLegacyStu.data &&
          Array.isArray(freshLegacyStu.data.students)
            ? (freshLegacyStu.data.students as StudentsDataPayload['students'])
            : [];
        const combinedLegacyStudents = [...legacyCloudStudents, ...(curStu.students || [])];

        const { merged, missingFromDb } = mergeIdRecordsWithRowTable(
          combinedLegacyStudents,
          stuRes.active,
          stuRes.deletedIds
        );

        if (merged.length !== (curStu.students || []).length || stuRes.active.length > 0) {
          const updatedStu: StudentsDataPayload = {
            ...curStu,
            students: merged,
          };
          latestStateRef.current.studentsData = updatedStu;
          setStudentsData(updatedStu);
          setTimeout(() => {
            saveLocalModuleBackup('students_data', updatedStu, false, targetSchoolId, Date.now());
          }, 80);
        }

        if (runAutoMigrate && missingFromDb.length > 0) {
          needsMigration = true;
          migrationTasks.push(
            saveStudentsDiffToRowTable(
              targetSchoolId,
              { upserted: missingFromDb, deletedIds: [] },
              Date.now()
            )
          );
        }
      }

      if (needsMigration && migrationTasks.length > 0) {
        setRowTablesMigrating(true);
        try {
          await Promise.allSettled(migrationTasks);
          const refreshed = await probeSupabaseRowTables(targetSchoolId, true);
          rowTablesStatusRef.current = refreshed;
          setRowTablesStatus(refreshed);
          return refreshed;
        } finally {
          setRowTablesMigrating(false);
        }
      }

      return status;
    },
    []
  );
  refreshRowTablesStatusRef.current = refreshRowTablesStatus;

  // Live Row-Level Realtime Streaming: patches ONLY individual changed rows across teachers' devices!
  useEffect(() => {
    if (storageMode === 'LOCAL_UNLIMITED' || !isSupabaseEnabled()) return;
    if (!rowTablesStatus) return;
    const anyReady =
      rowTablesStatus.tables.mmps_student_attendance.exists ||
      rowTablesStatus.tables.mmps_exam_marks.exists ||
      rowTablesStatus.tables.mmps_fee_records.exists ||
      rowTablesStatus.tables.mmps_salary_records.exists ||
      rowTablesStatus.tables.mmps_students.exists ||
      rowTablesStatus.tables.mmps_expenses.exists ||
      rowTablesStatus.tables.mmps_income_records.exists;
    if (!anyReady) return;

    const targetSchoolId = (activeSchoolId || SCHOOL_ID).trim();
    return subscribeSupabaseRowTables(targetSchoolId, {
      onAttendanceRow: ({ isDeleted, studentId, date, record }) => {
        setAcademicOps((prev) => {
          const idx = prev.studentAttendance.findIndex(
            (r) => r.studentId === studentId && r.date === date
          );
          if (isDeleted) {
            if (idx < 0) return prev;
            const nextAtt = prev.studentAttendance.filter((_, i) => i !== idx);
            const next = { ...prev, studentAttendance: nextAtt };
            latestStateRef.current.academicOps = next;
            return next;
          }
          if (!record) return prev;
          if (idx >= 0) {
            const cur = prev.studentAttendance[idx];
            if (
              cur.status === record.status &&
              cur.className === record.className &&
              cur.section === record.section
            ) {
              return prev;
            }
            const nextAtt = [...prev.studentAttendance];
            nextAtt[idx] = record;
            const next = { ...prev, studentAttendance: nextAtt };
            latestStateRef.current.academicOps = next;
            return next;
          }
          const next = { ...prev, studentAttendance: [record, ...prev.studentAttendance] };
          latestStateRef.current.academicOps = next;
          return next;
        });
      },
      onExamMarkRow: ({ isDeleted, recordId, record }) => {
        setAcademicOps((prev) => {
          const list = prev.examMarks || [];
          const idx = list.findIndex((m) => m.id === recordId);
          if (isDeleted) {
            if (idx < 0) return prev;
            const next = { ...prev, examMarks: list.filter((_, i) => i !== idx) };
            latestStateRef.current.academicOps = next;
            return next;
          }
          if (!record) return prev;
          const nextList = idx >= 0 ? list.map((m, i) => (i === idx ? record : m)) : [record, ...list];
          const next = { ...prev, examMarks: nextList };
          latestStateRef.current.academicOps = next;
          return next;
        });
      },
      onFeeRecordRow: ({ isDeleted, recordId, record }) => {
        setFinanceData((prev) => {
          const list = prev.feeRecords || [];
          const idx = list.findIndex((f) => f.id === recordId);
          if (isDeleted) {
            if (idx < 0) return prev;
            const next = { ...prev, feeRecords: list.filter((_, i) => i !== idx) };
            latestStateRef.current.financeData = next;
            return next;
          }
          if (!record) return prev;
          const nextList = idx >= 0 ? list.map((f, i) => (i === idx ? record : f)) : [record, ...list];
          const next = { ...prev, feeRecords: nextList };
          latestStateRef.current.financeData = next;
          return next;
        });
      },
      onSalaryRecordRow: ({ isDeleted, recordId, record }) => {
        setFinanceData((prev) => {
          const list = prev.salaries || [];
          const idx = list.findIndex((s) => s.id === recordId);
          if (isDeleted) {
            if (idx < 0) return prev;
            const next = { ...prev, salaries: list.filter((_, i) => i !== idx) };
            latestStateRef.current.financeData = next;
            return next;
          }
          if (!record) return prev;
          const nextList = idx >= 0 ? list.map((s, i) => (i === idx ? record : s)) : [record, ...list];
          const next = { ...prev, salaries: nextList };
          latestStateRef.current.financeData = next;
          return next;
        });
      },
      onStudentRow: ({ isDeleted, recordId, record }) => {
        setStudentsData((prev) => {
          const list = prev.students || [];
          const idx = list.findIndex((s) => s.id === recordId);
          if (isDeleted) {
            if (idx < 0) return prev;
            const next = { ...prev, students: list.filter((_, i) => i !== idx) };
            latestStateRef.current.studentsData = next;
            return next;
          }
          if (!record) return prev;
          const nextList = idx >= 0 ? list.map((s, i) => (i === idx ? record : s)) : [record, ...list];
          const next = { ...prev, students: nextList };
          latestStateRef.current.studentsData = next;
          return next;
        });
      },
      onExpenseRow: ({ isDeleted, recordId, record }) => {
        setFinanceData((prev) => {
          const list = prev.expenses || [];
          const idx = list.findIndex((e) => e.id === recordId);
          if (isDeleted) {
            if (idx < 0) return prev;
            const next = { ...prev, expenses: list.filter((_, i) => i !== idx) };
            latestStateRef.current.financeData = next;
            return next;
          }
          if (!record) return prev;
          const nextList = idx >= 0 ? list.map((e, i) => (i === idx ? record : e)) : [record, ...list];
          const next = { ...prev, expenses: nextList };
          latestStateRef.current.financeData = next;
          return next;
        });
      },
      onIncomeRecordRow: ({ isDeleted, recordId, record }) => {
        setFinanceData((prev) => {
          const list = prev.incomeRecords || [];
          const idx = list.findIndex((inc) => inc.id === recordId);
          if (isDeleted) {
            if (idx < 0) return prev;
            const next = { ...prev, incomeRecords: list.filter((_, i) => i !== idx) };
            latestStateRef.current.financeData = next;
            return next;
          }
          if (!record) return prev;
          const nextList = idx >= 0 ? list.map((inc, i) => (i === idx ? record : inc)) : [record, ...list];
          const next = { ...prev, incomeRecords: nextList };
          latestStateRef.current.financeData = next;
          return next;
        });
      },
    });
  }, [activeSchoolId, storageMode, rowTablesStatus]);

  const updateFinanceData = useCallback(
    (updater: (prev: FinanceDataPayload) => FinanceDataPayload) => {
      markUpdaterScheduled('finance_data');
      setFinanceData((prev) => {
        const next = updater(prev);
        const nowMs = Date.now();
        const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
        const hashKey = `${targetSchoolId}__finance_data`;

        const fastPath = detectFinanceRowFastPath(prev, next);
        const rtStatus = rowTablesStatusRef.current;
        const feesRowReady = Boolean(rtStatus?.tables.mmps_fee_records.exists);
        const salariesRowReady = Boolean(rtStatus?.tables.mmps_salary_records.exists);
        const expensesRowReady = Boolean(rtStatus?.tables.mmps_expenses.exists);
        const incomeRowReady = Boolean(rtStatus?.tables.mmps_income_records.exists);
        const canUseInstantRowOnly =
          storageModeRef.current !== 'LOCAL_UNLIMITED' &&
          !fastPath.otherFieldsChanged &&
          (fastPath.feesChanged ||
            fastPath.salariesChanged ||
            fastPath.expensesChanged ||
            fastPath.incomeChanged) &&
          (!fastPath.feesChanged || feesRowReady) &&
          (!fastPath.salariesChanged || salariesRowReady) &&
          (!fastPath.expensesChanged || expensesRowReady) &&
          (!fastPath.incomeChanged || incomeRowReady);

        // Compute exact changed rows for any active row table
        const feesDiff =
          fastPath.feesChanged && feesRowReady
            ? diffRecordsById(prev.feeRecords || [], next.feeRecords || [])
            : null;
        const salariesDiff =
          fastPath.salariesChanged && salariesRowReady
            ? diffRecordsById(prev.salaries || [], next.salaries || [])
            : null;
        const expensesDiff =
          fastPath.expensesChanged && expensesRowReady
            ? diffRecordsById(prev.expenses || [], next.expenses || [])
            : null;
        const incomeRowDiff =
          fastPath.incomeChanged && incomeRowReady
            ? diffRecordsById(prev.incomeRecords || [], next.incomeRecords || [])
            : null;

        if (canUseInstantRowOnly) {
          latestStateRef.current.financeData = next;
          moduleTimestampsRef.current[hashKey] = Math.max(
            nowMs,
            (moduleTimestampsRef.current[hashKey] || 0) + 1
          );
          setSyncStatus('syncing');
          markLiveSaveState('saving', 'finance_data');

          const rowCommitPromise = (async (): Promise<boolean> => {
            const tasks: Array<Promise<{ ok: boolean; error?: string }>> = [];
            if (feesDiff && (feesDiff.upserted.length > 0 || feesDiff.deletedIds.length > 0)) {
              tasks.push(saveFeeRecordsDiffToRowTable(targetSchoolId, feesDiff, nowMs));
            }
            if (
              salariesDiff &&
              (salariesDiff.upserted.length > 0 || salariesDiff.deletedIds.length > 0)
            ) {
              tasks.push(saveSalaryRecordsDiffToRowTable(targetSchoolId, salariesDiff, nowMs));
            }
            if (
              expensesDiff &&
              (expensesDiff.upserted.length > 0 || expensesDiff.deletedIds.length > 0)
            ) {
              tasks.push(saveExpensesDiffToRowTable(targetSchoolId, expensesDiff, nowMs));
            }
            if (
              incomeRowDiff &&
              (incomeRowDiff.upserted.length > 0 || incomeRowDiff.deletedIds.length > 0)
            ) {
              tasks.push(saveIncomeRecordsDiffToRowTable(targetSchoolId, incomeRowDiff, nowMs));
            }
            if (tasks.length === 0) {
              markLiveSaveState('saved', 'finance_data');
              setSyncStatus('connected');
              return true;
            }
            const results = await Promise.all(tasks);
            const ok = results.every((r) => r.ok);
            if (ok) {
              setSyncStatus('connected');
              setSyncError(null);
              setLastSyncedAt(
                `⚡ Instant Row-DB Saved ✓ · ${new Date().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}`
              );
              markLiveSaveState('saved', 'finance_data');
            } else {
              markLiveSaveState('offline', 'finance_data');
            }
            return ok;
          })();

          inFlightModulePromisesRef.current[hashKey] = rowCommitPromise;
          void trackCloudWrite(rowCommitPromise).finally(() => {
            if (inFlightModulePromisesRef.current[hashKey] === rowCommitPromise) {
              delete inFlightModulePromisesRef.current[hashKey];
            }
          });
          setTimeout(() => {
            saveLocalModuleBackup('finance_data', next, false, targetSchoolId, nowMs);
          }, 40);
          markUpdaterExecuted('finance_data');
          return next;
        }

        // Standard module path + mirror changed fee/salary/expense/income rows to row tables if active
        if (feesDiff && (feesDiff.upserted.length > 0 || feesDiff.deletedIds.length > 0)) {
          void trackCloudWrite(saveFeeRecordsDiffToRowTable(targetSchoolId, feesDiff, nowMs));
        }
        if (
          salariesDiff &&
          (salariesDiff.upserted.length > 0 || salariesDiff.deletedIds.length > 0)
        ) {
          void trackCloudWrite(saveSalaryRecordsDiffToRowTable(targetSchoolId, salariesDiff, nowMs));
        }
        if (
          expensesDiff &&
          (expensesDiff.upserted.length > 0 || expensesDiff.deletedIds.length > 0)
        ) {
          void trackCloudWrite(saveExpensesDiffToRowTable(targetSchoolId, expensesDiff, nowMs));
        }
        if (
          incomeRowDiff &&
          (incomeRowDiff.upserted.length > 0 || incomeRowDiff.deletedIds.length > 0)
        ) {
          void trackCloudWrite(
            saveIncomeRecordsDiffToRowTable(targetSchoolId, incomeRowDiff, nowMs)
          );
        }

        const { nextLedger, changed } = diffAndUpdateFeeLedger(
          prev.feeRecords,
          next.feeRecords,
          feeLedgerRef.current,
          nowMs
        );
        if (changed) {
          feeLedgerRef.current = saveLocalLedgerSync(targetSchoolId, 'finance', nextLedger);
          refreshLedgerStats();
        }

        const salaryDiff = diffAndUpdateGenericLedger(
          prev.salaries || [],
          next.salaries || [],
          salaryLedgerRef.current,
          nowMs
        );
        if (salaryDiff.changed) {
          salaryLedgerRef.current = saveLocalLedgerSync(
            targetSchoolId,
            'salaries',
            salaryDiff.nextLedger
          );
        }

        const expenseDiff = diffAndUpdateGenericLedger(
          prev.expenses || [],
          next.expenses || [],
          expenseLedgerRef.current,
          nowMs
        );
        if (expenseDiff.changed) {
          expenseLedgerRef.current = saveLocalLedgerSync(
            targetSchoolId,
            'expenses',
            expenseDiff.nextLedger
          );
        }

        const incomeDiff = diffAndUpdateGenericLedger(
          prev.incomeRecords || [],
          next.incomeRecords || [],
          incomeLedgerRef.current,
          nowMs
        );
        if (incomeDiff.changed) {
          incomeLedgerRef.current = saveLocalLedgerSync(
            targetSchoolId,
            'income_records',
            incomeDiff.nextLedger
          );
        }

        latestStateRef.current.financeData = next;
        recordUniversalMutation(
          'finance_data',
          prev as unknown as Record<string, unknown>,
          next as unknown as Record<string, unknown>,
          nowMs
        );
        scheduleModulePush('finance_data', next);
        markUpdaterExecuted('finance_data');
        return next;
      });
    },
    [
      markLiveSaveState,
      markUpdaterExecuted,
      markUpdaterScheduled,
      recordUniversalMutation,
      scheduleModulePush,
      refreshLedgerStats,
      trackCloudWrite,
    ]
  );

  const updateAcademicOps = useCallback(
    (updater: (prev: AcademicOpsPayload) => AcademicOpsPayload) => {
      markUpdaterScheduled('academic_ops');
      setAcademicOps((prev) => {
        const next = updater(prev);
        const nowMs = Date.now();
        const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
        const hashKey = `${targetSchoolId}__academic_ops`;

        const fastPath = detectAcademicOpsRowFastPath(prev, next);
        const rtStatus = rowTablesStatusRef.current;
        const attRowReady = Boolean(rtStatus?.tables.mmps_student_attendance.exists);
        const marksRowReady = Boolean(rtStatus?.tables.mmps_exam_marks.exists);
        const canUseInstantRowOnly =
          storageModeRef.current !== 'LOCAL_UNLIMITED' &&
          !fastPath.otherFieldsChanged &&
          (fastPath.attendanceChanged || fastPath.marksChanged) &&
          (!fastPath.attendanceChanged || attRowReady) &&
          (!fastPath.marksChanged || marksRowReady);

        const attDiff =
          fastPath.attendanceChanged && attRowReady
            ? diffStudentAttendance(prev.studentAttendance || [], next.studentAttendance || [])
            : null;
        const marksDiff =
          fastPath.marksChanged && marksRowReady
            ? diffRecordsById(prev.examMarks || [], next.examMarks || [])
            : null;

        // ⚡ ULTRA-FAST 0.2s INSTANT ROW-LEVEL SAVE PATH:
        // Sends ONLY the exact 1–40 changed Attendance or Exam Mark rows (~2 KB!) directly to PostgreSQL!
        // ZERO 4.5 MB blob upload, ZERO multi-teacher conflict, ZERO waiting, ZERO disappearing rows!
        if (canUseInstantRowOnly) {
          latestStateRef.current.academicOps = next;
          moduleTimestampsRef.current[hashKey] = Math.max(
            nowMs,
            (moduleTimestampsRef.current[hashKey] || 0) + 1
          );
          setSyncStatus('syncing');
          markLiveSaveState('saving', 'academic_ops');

          const rowCommitPromise = (async (): Promise<boolean> => {
            const tasks: Array<Promise<{ ok: boolean; error?: string }>> = [];
            if (attDiff && (attDiff.upserted.length > 0 || attDiff.deleted.length > 0)) {
              tasks.push(saveStudentAttendanceDiffToRowTable(targetSchoolId, attDiff, nowMs));
            }
            if (marksDiff && (marksDiff.upserted.length > 0 || marksDiff.deletedIds.length > 0)) {
              tasks.push(saveExamMarksDiffToRowTable(targetSchoolId, marksDiff, nowMs));
            }
            if (tasks.length === 0) {
              markLiveSaveState('saved', 'academic_ops');
              setSyncStatus('connected');
              return true;
            }
            const results = await Promise.all(tasks);
            const ok = results.every((r) => r.ok);
            if (ok) {
              setSyncStatus('connected');
              setSyncError(null);
              setLastSyncedAt(
                `⚡ Instant Row-DB Saved ✓ · ${new Date().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}`
              );
              markLiveSaveState('saved', 'academic_ops');
            } else {
              markLiveSaveState('offline', 'academic_ops');
            }
            return ok;
          })();

          inFlightModulePromisesRef.current[hashKey] = rowCommitPromise;
          void trackCloudWrite(rowCommitPromise).finally(() => {
            if (inFlightModulePromisesRef.current[hashKey] === rowCommitPromise) {
              delete inFlightModulePromisesRef.current[hashKey];
            }
          });
          // Non-blocking IndexedDB local backup so offline reloads stay up to date without freezing UI
          setTimeout(() => {
            saveLocalModuleBackup('academic_ops', next, false, targetSchoolId, nowMs);
          }, 50);
          markUpdaterExecuted('academic_ops');
          return next;
        }

        // Standard module path + mirror changed attendance/marks rows into row tables when active
        if (attDiff && (attDiff.upserted.length > 0 || attDiff.deleted.length > 0)) {
          void trackCloudWrite(saveStudentAttendanceDiffToRowTable(targetSchoolId, attDiff, nowMs));
        }
        if (marksDiff && (marksDiff.upserted.length > 0 || marksDiff.deletedIds.length > 0)) {
          void trackCloudWrite(saveExamMarksDiffToRowTable(targetSchoolId, marksDiff, nowMs));
        }

        const examDiff = diffAndUpdateGenericLedger(
          prev.exams || [],
          next.exams || [],
          examLedgerRef.current,
          nowMs
        );
        if (examDiff.changed) {
          examLedgerRef.current = saveLocalLedgerSync(targetSchoolId, 'exams', examDiff.nextLedger);
        }

        const schedDiff = diffAndUpdateGenericLedger(
          prev.examSchedules || [],
          next.examSchedules || [],
          examScheduleLedgerRef.current,
          nowMs
        );
        if (schedDiff.changed) {
          examScheduleLedgerRef.current = saveLocalLedgerSync(
            targetSchoolId,
            'exam_schedules',
            schedDiff.nextLedger
          );
        }

        const markDiff = diffAndUpdateGenericLedger(
          prev.examMarks || [],
          next.examMarks || [],
          examMarkLedgerRef.current,
          nowMs
        );
        if (markDiff.changed) {
          examMarkLedgerRef.current = saveLocalLedgerSync(
            targetSchoolId,
            'exam_marks',
            markDiff.nextLedger
          );
        }

        const holidayDiff = diffAndUpdateGenericLedger(
          prev.holidays || [],
          next.holidays || [],
          holidayLedgerRef.current,
          nowMs
        );
        if (holidayDiff.changed) {
          holidayLedgerRef.current = saveLocalLedgerSync(
            targetSchoolId,
            'holidays',
            holidayDiff.nextLedger
          );
        }

        latestStateRef.current.academicOps = next;
        recordUniversalMutation(
          'academic_ops',
          prev as unknown as Record<string, unknown>,
          next as unknown as Record<string, unknown>,
          nowMs
        );
        scheduleModulePush('academic_ops', next);
        markUpdaterExecuted('academic_ops');
        return next;
      });
    },
    [
      markLiveSaveState,
      markUpdaterExecuted,
      markUpdaterScheduled,
      recordUniversalMutation,
      scheduleModulePush,
      trackCloudWrite,
    ]
  );

  // NOTE: Automatic background attendance/marks seeding was removed because it wrote ~5 MB (5,000+ Firestore write units)
  // on every new device/browser load, exhausting the daily free-tier write quota. Admins can generate them manually from Attendance/Exams.

  const updateAccessControl = useCallback(
    (updater: (prev: AccessControlPayload) => AccessControlPayload) => {
      markUpdaterScheduled('access_control');
      setAccessControl((prev) => {
        const next = { ...updater(prev), updatedAt: new Date().toISOString() };
        const nowMs = Date.now();
        latestStateRef.current.accessControl = next;
        recordUniversalMutation(
          'access_control',
          prev as unknown as Record<string, unknown>,
          next as unknown as Record<string, unknown>,
          nowMs
        );
        scheduleModulePush('access_control', next);
        markUpdaterExecuted('access_control');
        return next;
      });
    },
    [markUpdaterExecuted, markUpdaterScheduled, recordUniversalMutation, scheduleModulePush]
  );

  const setActiveSession = useCallback(
    (session: string) => {
      const clean = session.trim();
      if (!clean) return;
      setActiveSessionState(clean);
      updateCoreDirectory((prev) => {
        const exists = (prev.sessions || []).some(
          (s) => s.name.trim().toLowerCase() === clean.toLowerCase()
        );
        const baseList = exists
          ? prev.sessions
          : [
              ...(prev.sessions || []),
              {
                id: `sess_${clean.replace(/[^a-zA-Z0-9]/g, '_')}`,
                name: clean,
                isActive: true,
              },
            ];
        return {
          ...prev,
          settings: { ...prev.settings, activeAcademicYear: clean },
          sessions: baseList.map((s) => ({
            ...s,
            isActive: s.name.trim().toLowerCase() === clean.toLowerCase(),
          })),
        };
      });
    },
    [updateCoreDirectory]
  );

  const uploadMediaPhoto = useCallback(
    async (entityType: 'STUDENT' | 'TEACHER' | 'SCHOOL_LOGO', entityKey: string, file: File): Promise<string> => {
      if (!user) throw new Error('Not authenticated');
      const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
      // Compress to crisp passport size (~28-40KB) so it embeds directly in student/teacher records AND syncs in 1 second via web_students_data / web_core_directory
      const dataUri = await compressImageToDataUri(file, 42 * 1024);
      const mediaId = generateId('med');
      const now = new Date().toISOString();
      const memberUids = Array.from(new Set([...schoolMemberUids, user.uid]));

      const docData: MediaDoc = {
        schoolId: targetSchoolId,
        mediaId,
        entityType,
        entityKey,
        dataUri,
        memberUids,
        updatedByUid: user.uid,
        createdAt: now,
        updatedAt: now,
      };

      setMediaCache((prev) => {
        const next = { ...prev, [mediaId]: docData };
        safePersistMediaCache(next);
        return next;
      });

      // 1) Save photo directly to Cloud DB (Supabase 24x7 when enabled, else Firestore)
      if (isSupabaseEnabled()) {
        void saveMediaToSupabase(docData);
      } else {
        setDoc(doc(db, 'schools', SCHOOL_ID, 'media', mediaId), docData, { merge: true }).catch(
          () => {}
        );
      }

      // 2) Save to Express Server DB when running in AI Studio
      try {
        await fetch('/api/web-erp-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schoolId: targetSchoolId,
            mediaItem: { mediaId, doc: docData },
          }),
        });
      } catch {
        // Ignore if offline
      }

      // Return the self-contained data:image/jpeg;base64,... URI directly so student.photoUrl & teacher.photoUrl NEVER break on any device or domain
      return dataUri;
    },
    [user, schoolMemberUids]
  );

  const uploadHomeworkFile = useCallback(
    async (entityKey: string, file: File): Promise<HomeworkAttachment> => {
      if (!user) throw new Error('Not authenticated');
      const detected = detectHomeworkFileType(file);
      if (!detected) {
        throw new Error('केवल PDF, Word (.doc/.docx) या JPG/PNG इमेज फाइल ही अपलोड की जा सकती है।');
      }

      const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB limit for PDF / Word
      if (detected.fileType !== 'IMAGE' && file.size > MAX_DOC_BYTES) {
        throw new Error('फाइल 5 MB से बड़ी है। कृपया 5 MB से छोटी PDF या Word फाइल चुनें।');
      }

      const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
      let dataUri: string;
      let finalMime = detected.mimeType;
      let finalSize = file.size;

      if (detected.fileType === 'IMAGE') {
        dataUri = await compressDocumentImageToDataUri(file, 280 * 1024, 1400);
        finalMime = 'image/jpeg';
        const commaIdx = dataUri.indexOf(',');
        finalSize = commaIdx >= 0 ? Math.ceil(((dataUri.length - commaIdx - 1) * 3) / 4) : file.size;
      } else {
        dataUri = await readFileAsDataUri(file);
        if (!dataUri.startsWith('data:')) {
          throw new Error('फाइल पढ़ने में समस्या आई। कृपया पुनः प्रयास करें।');
        }
      }

      const mediaId = generateId('hwf');
      const now = new Date().toISOString();
      const memberUids = Array.from(new Set([...schoolMemberUids, user.uid]));

      const docData: MediaDoc = {
        schoolId: targetSchoolId,
        mediaId,
        entityType: 'HOMEWORK_FILE',
        entityKey: entityKey || mediaId,
        dataUri,
        memberUids,
        updatedByUid: user.uid,
        createdAt: now,
        updatedAt: now,
      };

      // Cache in memory immediately so preview/download works instantaneously on uploader's device
      setMediaCache((prev) => ({ ...prev, [mediaId]: docData }));

      let savedToCloud = false;
      if (isSupabaseEnabled()) {
        savedToCloud = await saveMediaToSupabase(docData);
      } else if (dataUri.length <= 850000) {
        try {
          await setDoc(doc(db, 'schools', SCHOOL_ID, 'media', mediaId), docData, { merge: true });
          savedToCloud = true;
        } catch {
          savedToCloud = false;
        }
      }

      // Also save to Express Server DB when running in AI Studio dev environment
      try {
        await fetch('/api/web-erp-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schoolId: targetSchoolId,
            mediaItem: { mediaId, doc: docData },
          }),
        });
      } catch {
        // Ignore if offline or static hosting
      }

      if (!savedToCloud && dataUri.length > 220000) {
        throw new Error(
          'क्लाउड पर फाइल अपलोड नहीं हो सकी। कृपया इंटरनेट कनेक्शन जांचकर पुनः प्रयास करें।'
        );
      }

      return {
        id: mediaId,
        name: file.name,
        fileType: detected.fileType,
        mimeType: finalMime,
        sizeBytes: finalSize,
        url: savedToCloud ? `cloud_media:${mediaId}` : dataUri,
      };
    },
    [user, schoolMemberUids]
  );

  const resolveCloudAttachmentUri = useCallback(
    async (url: string): Promise<string | null> => {
      if (!url) return null;
      if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
        return url;
      }
      if (!url.startsWith('cloud_media:')) return null;
      const mediaId = url.slice('cloud_media:'.length).trim();
      if (!mediaId) return null;

      // 1) Check in-memory mediaCache first
      const cached = mediaCache[mediaId];
      if (cached?.dataUri) return cached.dataUri;

      // 2) Fetch on-demand from Supabase mmps_erp_media
      if (isSupabaseEnabled()) {
        const fetched = await fetchMediaByIdFromSupabase(mediaId);
        if (fetched?.dataUri) {
          setMediaCache((prev) => ({ ...prev, [mediaId]: fetched }));
          return fetched.dataUri;
        }
      }

      // 3) Fallback: Firestore media subcollection
      try {
        const snap = await getDoc(doc(db, 'schools', SCHOOL_ID, 'media', mediaId));
        if (snap.exists()) {
          const data = snap.data() as MediaDoc;
          if (data?.dataUri) {
            setMediaCache((prev) => ({ ...prev, [mediaId]: data }));
            return data.dataUri;
          }
        }
      } catch {
        // Ignore fallback failure
      }

      return null;
    },
    [mediaCache]
  );

  const deleteCloudAttachment = useCallback(async (url: string): Promise<void> => {
    if (!url || !url.startsWith('cloud_media:')) return;
    const mediaId = url.slice('cloud_media:'.length).trim();
    if (!mediaId) return;

    setMediaCache((prev) => {
      if (!(mediaId in prev)) return prev;
      const next = { ...prev };
      delete next[mediaId];
      return next;
    });

    if (isSupabaseEnabled()) {
      await deleteMediaFromSupabase(mediaId);
    } else {
      try {
        await deleteDoc(doc(db, 'schools', SCHOOL_ID, 'media', mediaId));
      } catch {
        // Ignore cleanup failure
      }
    }
  }, []);

  // Auto-hydrate any legacy cloud_media:* or entityKey-matched photos directly into studentsData and coreDirectory.teachers
  useEffect(() => {
    const mediaValues = Object.values(mediaCache || {});
    if (mediaValues.length === 0) return;

    const lookupDataUri = (currentUrl: string | undefined, keys: Array<string | undefined>): string | null => {
      if (currentUrl && currentUrl.startsWith('data:image/')) return null;
      if (currentUrl && currentUrl.startsWith('cloud_media:')) {
        const mId = currentUrl.slice('cloud_media:'.length).trim();
        if (mediaCache[mId]?.dataUri) return mediaCache[mId].dataUri;
      }
      const cleanKeys = keys
        .map((k) => (k || '').trim().toLowerCase())
        .filter(Boolean);
      if (cleanKeys.length === 0) return null;
      for (let i = mediaValues.length - 1; i >= 0; i--) {
        const d = mediaValues[i];
        const ek = (d?.entityKey || '').trim().toLowerCase();
        if (d?.dataUri && ek && cleanKeys.includes(ek)) {
          return d.dataUri;
        }
      }
      return null;
    };

    // 1. Check students
    let stuChanged = false;
    const nextStudents = studentsData.students.map((st) => {
      const resolved = lookupDataUri(st.photoUrl, [
        st.id,
        st.admissionNo,
        `${st.firstName} ${st.lastName}`.trim(),
      ]);
      if (resolved && resolved !== st.photoUrl) {
        stuChanged = true;
        return { ...st, photoUrl: resolved };
      }
      return st;
    });
    if (stuChanged) {
      updateStudentsData((prev) => ({
        ...prev,
        students: nextStudents,
      }));
    }

    // 2. Check teachers
    let tchChanged = false;
    const nextTeachers = coreDirectory.teachers.map((tch) => {
      const resolved = lookupDataUri(tch.photoUrl, [
        tch.id,
        tch.loginUsername,
        tch.employeeId,
        tch.name,
      ]);
      if (resolved && resolved !== tch.photoUrl) {
        tchChanged = true;
        return { ...tch, photoUrl: resolved };
      }
      return tch;
    });
    if (tchChanged) {
      updateCoreDirectory((prev) => ({
        ...prev,
        teachers: nextTeachers,
      }));
    }
  }, [mediaCache, studentsData.students, coreDirectory.teachers, updateStudentsData, updateCoreDirectory]);

  const persistAuthorizedEmailsToServer = useCallback(async (nextList: AuthorizedEmailDoc[]) => {
    const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
    setAuthorizedEmails(nextList);
    try {
      await fetch('/api/web-erp-db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schoolId: targetSchoolId, authorizedEmails: nextList }),
      });
    } catch {
      // Ignore if offline
    }
  }, []);

  // Multi-School SaaS Tenant Methods
  const currentSchoolTenant = useMemo<SchoolTenantDoc>(() => {
    return (
      schoolsRegistry.find((s) => s.id === activeSchoolId) ||
      schoolsRegistry[0] ||
      DEFAULT_PRIMARY_SCHOOL_TENANT
    );
  }, [schoolsRegistry, activeSchoolId]);

  const isMasterOwner = useMemo<boolean>(() => {
    const email = (user?.email || member?.email || '').toLowerCase();
    const loginId = (member?.loginId || '').toLowerCase();
    return (
      email === SUPER_ADMIN_EMAIL.toLowerCase() ||
      loginId === SUPER_ADMIN_EMAIL.toLowerCase() ||
      loginId === 'admin' ||
      (member?.role === 'SUPER_ADMIN' && (!member?.schoolId || member.schoolId === SCHOOL_ID))
    );
  }, [user, member]);

  const switchActiveSchool = useCallback(
    async (nextSchoolId: string) => {
      const targetId = (nextSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
      activeSchoolIdRef.current = targetId;
      setActiveSchoolIdState(targetId);
      safeLocalStorageSetItem('mmps_active_school_id', targetId);

      // Reload isolated local atomic ledgers for targetId so ledgers never bleed across schools
      studentLedgerRef.current = loadLocalLedgerSync(targetId, 'students');
      feeLedgerRef.current = loadLocalLedgerSync(targetId, 'finance');
      salaryLedgerRef.current = loadLocalLedgerSync(targetId, 'salaries');
      expenseLedgerRef.current = loadLocalLedgerSync(targetId, 'expenses');
      incomeLedgerRef.current = loadLocalLedgerSync(targetId, 'income_records');
      noticeLedgerRef.current = loadLocalLedgerSync(targetId, 'notices');
      examLedgerRef.current = loadLocalLedgerSync(targetId, 'exams');
      examScheduleLedgerRef.current = loadLocalLedgerSync(targetId, 'exam_schedules');
      examMarkLedgerRef.current = loadLocalLedgerSync(targetId, 'exam_marks');
      holidayLedgerRef.current = loadLocalLedgerSync(targetId, 'holidays');
      universalLedgersRef.current = {
        core_directory: loadLocalUniversalLedgerSync(targetId, 'core_directory'),
        students_data: loadLocalUniversalLedgerSync(targetId, 'students_data'),
        finance_data: loadLocalUniversalLedgerSync(targetId, 'finance_data'),
        academic_ops: loadLocalUniversalLedgerSync(targetId, 'academic_ops'),
        access_control: loadLocalUniversalLedgerSync(targetId, 'access_control'),
      };

      // Load local cache for targetId immediately before pulling from server
      const localCore = readLocalModuleBackup<CoreDirectoryPayload>('core_directory', targetId)?.data;
      const localStu = readLocalModuleBackup<StudentsDataPayload>('students_data', targetId)?.data;
      const localFin = readLocalModuleBackup<FinanceDataPayload>('finance_data', targetId)?.data;
      const localAcad = readLocalModuleBackup<AcademicOpsPayload>('academic_ops', targetId)?.data;
      const localAcc = readLocalModuleBackup<AccessControlPayload>('access_control', targetId)?.data;

      if (localCore) {
        setCoreDirectory(
          normalizeCoreDirectory(
            localCore as Partial<CoreDirectoryPayload> & Record<string, unknown>,
            DEFAULT_CORE_DIRECTORY
          ).data
        );
      }
      if (localStu) setStudentsData(localStu);
      if (localFin) setFinanceData(localFin);
      if (localAcad) setAcademicOps(localAcad);
      if (localAcc) setAccessControl(localAcc);

      await loadFromWebsiteServerDb(targetId);
    },
    [loadFromWebsiteServerDb]
  );

  const saveSchoolTenant = useCallback(
    async (tenant: SchoolTenantDoc, isNew?: boolean) => {
      const nextRegistry = (() => {
        const current = schoolsRegistryRef.current;
        const exists = current.some((s) => s.id === tenant.id);
        if (exists) {
          return current.map((s) => (s.id === tenant.id ? tenant : s));
        }
        return [...current, tenant];
      })();

      setSchoolsRegistry(nextRegistry);
      schoolsRegistryRef.current = nextRegistry;

      try {
        await fetch('/api/web-erp-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schoolId: SCHOOL_ID,
            schoolsRegistry: nextRegistry,
          }),
        });

        // If this is a new school or its basic settings changed, also update its own isolated core_directory settings
        if (tenant.id !== SCHOOL_ID && isNew) {
          const newSchoolCore: CoreDirectoryPayload = {
            ...DEFAULT_CORE_DIRECTORY,
            settings: {
              ...DEFAULT_CORE_DIRECTORY.settings,
              schoolName: tenant.schoolName,
              tagLine: tenant.tagLine || 'Knowledge · Character · Excellence',
              address: tenant.address,
              district: tenant.district,
              state: tenant.state || 'Madhya Pradesh',
              pinCode: tenant.pinCode || '',
              phone: tenant.phone,
              email: tenant.email || '',
              uDiseCode: tenant.uDiseCode || '',
              affiliationBoard: tenant.affiliationBoard || 'MPBSE / CBSE',
              principalName: tenant.principalName,
              logoPath: '',
            },
            teachers: [],
            notices: [],
            homework: [],
          };
          saveLocalModuleBackup('core_directory', newSchoolCore, false, tenant.id);
          await fetch('/api/web-erp-db', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              schoolId: tenant.id,
              modules: {
                core_directory: newSchoolCore,
                students_data: DEFAULT_STUDENTS_DATA,
                finance_data: DEFAULT_FINANCE_DATA,
                academic_ops: DEFAULT_ACADEMIC_OPS,
                access_control: DEFAULT_ACCESS_CONTROL,
              },
            }),
          });
        }
      } catch {
        // Offline fallback already saved in localStorage
      }
    },
    []
  );

  const deleteSchoolTenant = useCallback(
    async (schoolIdToRemove: string) => {
      if (!schoolIdToRemove || schoolIdToRemove === SCHOOL_ID) return;
      const nextRegistry = schoolsRegistryRef.current.filter((s) => s.id !== schoolIdToRemove);
      setSchoolsRegistry(nextRegistry);
      schoolsRegistryRef.current = nextRegistry;

      try {
        await fetch('/api/web-erp-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schoolId: SCHOOL_ID,
            schoolsRegistry: nextRegistry,
          }),
        });
      } catch {
        // Ignore offline error
      }

      if (activeSchoolIdRef.current === schoolIdToRemove) {
        await switchActiveSchool(SCHOOL_ID);
      }
    },
    [switchActiveSchool]
  );

  const addAuthorizedEmail = useCallback(
    async (emailInput: string, role: UserRole, displayName?: string) => {
      if (!user) return;
      const email = emailInput.trim().toLowerCase();
      if (!email) return;
      const docId = email.replace(/[^a-z0-9]/g, '_');
      const now = new Date().toISOString();
      const newDoc: AuthorizedEmailDoc = {
        id: docId,
        email,
        displayName: displayName?.trim() || email.split('@')[0],
        role,
        isActive: true,
        addedBy: user.email || user.uid,
        createdAt: now,
        updatedAt: now,
      };
      const next = [...latestAuthorizedEmailsRef.current.filter((e) => e.id !== docId), newDoc].sort(
        (a, b) => a.email.localeCompare(b.email)
      );
      await persistAuthorizedEmailsToServer(next);
    },
    [user, persistAuthorizedEmailsToServer]
  );

  const toggleAuthorizedEmail = useCallback(
    async (docId: string, isActive: boolean) => {
      const next = latestAuthorizedEmailsRef.current.map((e) =>
        e.id === docId ? { ...e, isActive, updatedAt: new Date().toISOString() } : e
      );
      await persistAuthorizedEmailsToServer(next);
    },
    [persistAuthorizedEmailsToServer]
  );

  const updateAuthorizedEmailRole = useCallback(
    async (docId: string, role: UserRole) => {
      const next = latestAuthorizedEmailsRef.current.map((e) =>
        e.id === docId ? { ...e, role, updatedAt: new Date().toISOString() } : e
      );
      await persistAuthorizedEmailsToServer(next);
    },
    [persistAuthorizedEmailsToServer]
  );

  const removeAuthorizedEmail = useCallback(
    async (docId: string) => {
      const next = latestAuthorizedEmailsRef.current.filter((e) => e.id !== docId);
      await persistAuthorizedEmailsToServer(next);
    },
    [persistAuthorizedEmailsToServer]
  );

  const reconnectAndPullSync = useCallback(async () => {
    quotaWritePausedRef.current = false;
    if (storageModeRef.current === 'LOCAL_UNLIMITED') {
      setStorageMode('HYBRID_SAVER');
      storageModeRef.current = 'HYBRID_SAVER';
    }
    // Always push unsynced local edits FIRST so pulling fresh Cloud data never loses local changes!
    await retryPendingCloudSync();
    await loadFromWebsiteServerDb();
  }, [loadFromWebsiteServerDb, retryPendingCloudSync, setStorageMode]);

  const forceFullSync = useCallback(async () => {
    const s = latestStateRef.current;
    const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
    const nowTs = Date.now();
    await Promise.all([
      pushModuleUpdate('core_directory', s.coreDirectory, targetSchoolId, nowTs, true),
      pushModuleUpdate('students_data', s.studentsData, targetSchoolId, nowTs, true),
      pushModuleUpdate('finance_data', s.financeData, targetSchoolId, nowTs, true),
      pushModuleUpdate('academic_ops', s.academicOps, targetSchoolId, nowTs, true),
      pushModuleUpdate('access_control', s.accessControl, targetSchoolId, nowTs, true),
      saveAtomicLedgerToCloud(targetSchoolId, 'students', studentLedgerRef.current, nowTs),
      saveAtomicLedgerToCloud(targetSchoolId, 'finance', feeLedgerRef.current, nowTs),
      saveAtomicLedgerToCloud(targetSchoolId, 'salaries', salaryLedgerRef.current, nowTs),
      saveAtomicLedgerToCloud(targetSchoolId, 'expenses', expenseLedgerRef.current, nowTs),
      saveAtomicLedgerToCloud(targetSchoolId, 'income_records', incomeLedgerRef.current, nowTs),
      saveAtomicLedgerToCloud(targetSchoolId, 'notices', noticeLedgerRef.current, nowTs),
      saveUniversalLedgerToCloud(
        targetSchoolId,
        'core_directory',
        universalLedgersRef.current.core_directory,
        nowTs
      ),
      saveUniversalLedgerToCloud(
        targetSchoolId,
        'students_data',
        universalLedgersRef.current.students_data,
        nowTs
      ),
      saveUniversalLedgerToCloud(
        targetSchoolId,
        'finance_data',
        universalLedgersRef.current.finance_data,
        nowTs
      ),
      saveUniversalLedgerToCloud(
        targetSchoolId,
        'academic_ops',
        universalLedgersRef.current.academic_ops,
        nowTs
      ),
      saveUniversalLedgerToCloud(
        targetSchoolId,
        'access_control',
        universalLedgersRef.current.access_control,
        nowTs
      ),
    ]);
  }, [pushModuleUpdate]);

  const refreshCloudBackupsList = useCallback(async () => {
    const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
    setCloudBackupLoading(true);
    try {
      const list = await listCloudDailyBackups(targetSchoolId);
      setCloudBackups(list);
    } finally {
      setCloudBackupLoading(false);
    }
  }, []);

  const createCloudDailyBackupNow = useCallback(async (note?: string): Promise<boolean> => {
    const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
    const s = latestStateRef.current;
    setCloudBackupLoading(true);
    try {
      const dateKey = todayIso();
      const res = await saveCloudDailyBackupSnapshot(
        targetSchoolId,
        {
          dateKey,
          createdAtMs: Date.now(),
          schoolId: targetSchoolId,
          core_directory: s.coreDirectory,
          students_data: s.studentsData,
          finance_data: s.financeData,
          access_control: s.accessControl,
          academic_ops_exams: {
            exams: s.academicOps.exams || [],
            examSchedules: s.academicOps.examSchedules || [],
            examMarks: s.academicOps.examMarks || [],
            examAttendance: s.academicOps.examAttendance || [],
            studentAttendance: s.academicOps.studentAttendance || [],
            teacherAttendance: s.academicOps.teacherAttendance || [],
            timetableEntries: s.academicOps.timetableEntries || [],
            combinedClassGroups: s.academicOps.combinedClassGroups || [],
            holidays: s.academicOps.holidays || [],
            leaveRequests: s.academicOps.leaveRequests || [],
            libraryBooks: s.academicOps.libraryBooks || [],
            libraryIssues: s.academicOps.libraryIssues || [],
            syllabusItems: s.academicOps.syllabusItems || [],
            ptmEvents: s.academicOps.ptmEvents || [],
            visitorGatePasses: s.academicOps.visitorGatePasses || [],
            inventoryAssets: s.academicOps.inventoryAssets || [],
            bellConfig: s.academicOps.bellConfig,
            onlineResultConfig: s.academicOps.onlineResultConfig,
          },
        },
        note || 'Manual / Auto Daily Cloud Backup'
      );
      if (res.ok) {
        const list = await listCloudDailyBackups(targetSchoolId);
        setCloudBackups(list);
      }
      return res.ok;
    } finally {
      setCloudBackupLoading(false);
    }
  }, []);

  const restoreCloudDailyBackup = useCallback(
    async (dateKey: string): Promise<boolean> => {
      const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
      setCloudBackupLoading(true);
      try {
        const bundle = await loadCloudDailyBackupSnapshot(targetSchoolId, dateKey);
        if (!bundle) return false;
        const nowMs = Date.now();
        // Reset atomic ledgers to match the restored snapshot cleanly
        const restoredStuLedger: StudentLedgerMap = {};
        (bundle.students_data?.students || []).forEach((st) => {
          if (st?.id) {
            restoredStuLedger[st.id] = { updatedAtMs: nowMs, isDeleted: false, record: st };
          }
        });
        const restoredFeeLedger: FeeLedgerMap = {};
        (bundle.finance_data?.feeRecords || []).forEach((fr) => {
          if (fr?.id) {
            restoredFeeLedger[fr.id] = { updatedAtMs: nowMs, isDeleted: false, record: fr };
          }
        });
        const restoredSalaryLedger: SalaryLedgerMap = {};
        (bundle.finance_data?.salaries || []).forEach((sal) => {
          if (sal?.id) {
            restoredSalaryLedger[sal.id] = { updatedAtMs: nowMs, isDeleted: false, record: sal };
          }
        });
        const restoredExpenseLedger: ExpenseLedgerMap = {};
        (bundle.finance_data?.expenses || []).forEach((ex) => {
          if (ex?.id) {
            restoredExpenseLedger[ex.id] = { updatedAtMs: nowMs, isDeleted: false, record: ex };
          }
        });
        const restoredIncomeLedger: IncomeLedgerMap = {};
        (bundle.finance_data?.incomeRecords || []).forEach((inc) => {
          if (inc?.id) {
            restoredIncomeLedger[inc.id] = { updatedAtMs: nowMs, isDeleted: false, record: inc };
          }
        });
        studentLedgerRef.current = restoredStuLedger;
        feeLedgerRef.current = restoredFeeLedger;
        salaryLedgerRef.current = restoredSalaryLedger;
        expenseLedgerRef.current = restoredExpenseLedger;
        incomeLedgerRef.current = restoredIncomeLedger;
        refreshLedgerStats();

        const { data: normCore } = normalizeCoreDirectory(
          bundle.core_directory as Partial<CoreDirectoryPayload> & Record<string, unknown>,
          DEFAULT_CORE_DIRECTORY
        );
        const normStu = normalizeStudentsData(
          bundle.students_data as Partial<StudentsDataPayload> & Record<string, unknown>,
          DEFAULT_STUDENTS_DATA
        );
        const normFin = normalizeFinanceData(
          bundle.finance_data as Partial<FinanceDataPayload> & Record<string, unknown>
        );
        const normAcc = normalizeAccessControl(
          bundle.access_control as Partial<AccessControlPayload> & Record<string, unknown>,
          DEFAULT_ACCESS_CONTROL
        );

        const uCore = buildUniversalLedgerFromModule(
          'core_directory',
          normCore as unknown as Record<string, unknown>,
          nowMs
        );
        const uStu = buildUniversalLedgerFromModule(
          'students_data',
          normStu as unknown as Record<string, unknown>,
          nowMs
        );
        const uFin = buildUniversalLedgerFromModule(
          'finance_data',
          normFin as unknown as Record<string, unknown>,
          nowMs
        );
        const uAcc = buildUniversalLedgerFromModule(
          'access_control',
          normAcc as unknown as Record<string, unknown>,
          nowMs
        );
        universalLedgersRef.current.core_directory = persistLocalUniversalLedger(
          targetSchoolId,
          'core_directory',
          uCore,
          true
        );
        universalLedgersRef.current.students_data = persistLocalUniversalLedger(
          targetSchoolId,
          'students_data',
          uStu,
          true
        );
        universalLedgersRef.current.finance_data = persistLocalUniversalLedger(
          targetSchoolId,
          'finance_data',
          uFin,
          true
        );
        universalLedgersRef.current.access_control = persistLocalUniversalLedger(
          targetSchoolId,
          'access_control',
          uAcc,
          true
        );

        setCoreDirectory(normCore);
        setStudentsData(normStu);
        setFinanceData(normFin);
        setAccessControl(normAcc);

        const pushTasks: Promise<unknown>[] = [
          pushModuleUpdate('core_directory', normCore, targetSchoolId, nowMs, true, true),
          pushModuleUpdate('students_data', normStu, targetSchoolId, nowMs, true, true),
          pushModuleUpdate('finance_data', normFin, targetSchoolId, nowMs, true, true),
          pushModuleUpdate('access_control', normAcc, targetSchoolId, nowMs, true, true),
          saveAtomicLedgerToCloud(targetSchoolId, 'students', restoredStuLedger, nowMs, true),
          saveAtomicLedgerToCloud(targetSchoolId, 'finance', restoredFeeLedger, nowMs, true),
          saveAtomicLedgerToCloud(targetSchoolId, 'salaries', restoredSalaryLedger, nowMs, true),
          saveAtomicLedgerToCloud(targetSchoolId, 'expenses', restoredExpenseLedger, nowMs, true),
          saveAtomicLedgerToCloud(targetSchoolId, 'income_records', restoredIncomeLedger, nowMs, true),
          saveUniversalLedgerToCloud(targetSchoolId, 'core_directory', uCore, nowMs, true),
          saveUniversalLedgerToCloud(targetSchoolId, 'students_data', uStu, nowMs, true),
          saveUniversalLedgerToCloud(targetSchoolId, 'finance_data', uFin, nowMs, true),
          saveUniversalLedgerToCloud(targetSchoolId, 'access_control', uAcc, nowMs, true),
        ];

        if (bundle.academic_ops_exams) {
          const prevAcad = latestStateRef.current.academicOps;
          const bAcad = bundle.academic_ops_exams;
          const mergedAcad: AcademicOpsPayload = {
            ...prevAcad,
            exams: bAcad.exams || [],
            examSchedules: bAcad.examSchedules || [],
            examMarks: bAcad.examMarks || [],
            examAttendance: bAcad.examAttendance || [],
            studentAttendance: bAcad.studentAttendance || prevAcad.studentAttendance,
            teacherAttendance: bAcad.teacherAttendance || prevAcad.teacherAttendance,
            timetableEntries: bAcad.timetableEntries || prevAcad.timetableEntries,
            combinedClassGroups: bAcad.combinedClassGroups || prevAcad.combinedClassGroups,
            holidays: bAcad.holidays || prevAcad.holidays,
            leaveRequests: bAcad.leaveRequests || prevAcad.leaveRequests,
            libraryBooks: bAcad.libraryBooks || prevAcad.libraryBooks,
            libraryIssues: bAcad.libraryIssues || prevAcad.libraryIssues,
            syllabusItems: bAcad.syllabusItems || prevAcad.syllabusItems,
            ptmEvents: bAcad.ptmEvents || prevAcad.ptmEvents,
            visitorGatePasses: bAcad.visitorGatePasses || prevAcad.visitorGatePasses,
            inventoryAssets: bAcad.inventoryAssets || prevAcad.inventoryAssets,
            bellConfig: bAcad.bellConfig || prevAcad.bellConfig,
            onlineResultConfig: bAcad.onlineResultConfig || prevAcad.onlineResultConfig,
          };
          const restoredExamLedger: ExamLedgerMap = {};
          mergedAcad.exams.forEach((ex) => {
            if (ex?.id) restoredExamLedger[ex.id] = { updatedAtMs: nowMs, isDeleted: false, record: ex };
          });
          const restoredSchedLedger: ExamScheduleLedgerMap = {};
          (mergedAcad.examSchedules || []).forEach((sc) => {
            if (sc?.id) restoredSchedLedger[sc.id] = { updatedAtMs: nowMs, isDeleted: false, record: sc };
          });
          const restoredMarkLedger: ExamMarkLedgerMap = {};
          mergedAcad.examMarks.forEach((mk) => {
            if (mk?.id) restoredMarkLedger[mk.id] = { updatedAtMs: nowMs, isDeleted: false, record: mk };
          });
          const restoredHolidayLedger: HolidayLedgerMap = {};
          (mergedAcad.holidays || []).forEach((hol) => {
            if (hol?.id) restoredHolidayLedger[hol.id] = { updatedAtMs: nowMs, isDeleted: false, record: hol };
          });
          examLedgerRef.current = restoredExamLedger;
          examScheduleLedgerRef.current = restoredSchedLedger;
          examMarkLedgerRef.current = restoredMarkLedger;
          holidayLedgerRef.current = restoredHolidayLedger;
          const uAcad = buildUniversalLedgerFromModule(
            'academic_ops',
            mergedAcad as unknown as Record<string, unknown>,
            nowMs
          );
          universalLedgersRef.current.academic_ops = persistLocalUniversalLedger(
            targetSchoolId,
            'academic_ops',
            uAcad,
            true
          );
          setAcademicOps(mergedAcad);
          pushTasks.push(
            pushModuleUpdate('academic_ops', mergedAcad, targetSchoolId, nowMs, true, true),
            saveAtomicLedgerToCloud(targetSchoolId, 'exams', restoredExamLedger, nowMs, true),
            saveAtomicLedgerToCloud(targetSchoolId, 'exam_schedules', restoredSchedLedger, nowMs, true),
            saveAtomicLedgerToCloud(targetSchoolId, 'exam_marks', restoredMarkLedger, nowMs, true),
            saveAtomicLedgerToCloud(targetSchoolId, 'holidays', restoredHolidayLedger, nowMs, true),
            saveUniversalLedgerToCloud(targetSchoolId, 'academic_ops', uAcad, nowMs, true)
          );
        }

        await Promise.all(pushTasks);
        return true;
      } finally {
        setCloudBackupLoading(false);
      }
    },
    [pushModuleUpdate, refreshLedgerStats]
  );

  // Automatic 1-per-day Cloud Auto-Backup Vault (runs silently in background for Admin / Super Admin)
  useEffect(() => {
    if (!initialCloudHydratedRef.current) return;
    if (!member || (member.role !== 'SUPER_ADMIN' && member.role !== 'ADMIN')) return;
    if (storageModeRef.current === 'LOCAL_UNLIMITED') return;
    if (studentsData.students.length === 0) return;

    const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
    const todayKey = todayIso();
    const autoFlagKey = `mmps_daily_cloud_backup_done_${targetSchoolId}_${todayKey}`;
    if (localStorage.getItem(autoFlagKey) === '1') return;

    const timer = setTimeout(() => {
      localStorage.setItem(autoFlagKey, '1');
      void createCloudDailyBackupNow('Automatic Daily Cloud Snapshot');
    }, 4500);
    return () => clearTimeout(timer);
  }, [member, activeSchoolId, studentsData.students.length, createCloudDailyBackupNow]);

  const downloadFullPcBackup = useCallback(() => {
    const s = latestStateRef.current;
    const backupBundle = {
      schoolId: SCHOOL_ID,
      schoolName: s.coreDirectory.settings.schoolName || 'Madani Memorial Public School',
      exportedAt: new Date().toISOString(),
      version: 2,
      modules: {
        core_directory: s.coreDirectory,
        students_data: s.studentsData,
        finance_data: s.financeData,
        academic_ops: s.academicOps,
        access_control: s.accessControl,
      },
    };
    const blob = new Blob([JSON.stringify(backupBundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `MMPS_School_ERP_Full_Backup_${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const restoreFullPcBackup = useCallback(
    async (file: File): Promise<boolean> => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as {
          modules?: {
            core_directory?: Partial<CoreDirectoryPayload> & Record<string, unknown>;
            students_data?: Partial<StudentsDataPayload> & Record<string, unknown>;
            finance_data?: Partial<FinanceDataPayload> & Record<string, unknown>;
            academic_ops?: Partial<AcademicOpsPayload> & Record<string, unknown>;
            access_control?: Partial<AccessControlPayload> & Record<string, unknown>;
          };
          coreDirectory?: Partial<CoreDirectoryPayload> & Record<string, unknown>;
          studentsData?: Partial<StudentsDataPayload> & Record<string, unknown>;
          financeData?: Partial<FinanceDataPayload> & Record<string, unknown>;
          academicOps?: Partial<AcademicOpsPayload> & Record<string, unknown>;
          accessControl?: Partial<AccessControlPayload> & Record<string, unknown>;
        };
        if (!parsed) return false;
        // Support BOTH official backup format (`modules.core_directory`) AND AdminCenter camelCase format (`coreDirectory`)
        const m = {
          core_directory: parsed.modules?.core_directory || parsed.coreDirectory,
          students_data: parsed.modules?.students_data || parsed.studentsData,
          finance_data: parsed.modules?.finance_data || parsed.financeData,
          academic_ops: parsed.modules?.academic_ops || parsed.academicOps,
          access_control: parsed.modules?.access_control || parsed.accessControl,
        };
        if (
          !m.core_directory &&
          !m.students_data &&
          !m.finance_data &&
          !m.academic_ops &&
          !m.access_control
        ) {
          return false;
        }
        const nowMs = Date.now();
        const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
        const canPushCloud =
          storageModeRef.current !== 'LOCAL_UNLIMITED' && !quotaWritePausedRef.current;
        const restoreTasks: Promise<unknown>[] = [];

        if (m.core_directory) {
          const { data: normCore } = normalizeCoreDirectory(m.core_directory, DEFAULT_CORE_DIRECTORY);
          const restoredNoticeLedger: NoticeLedgerMap = {};
          (normCore.notices || []).forEach((n) => {
            if (n?.id) restoredNoticeLedger[n.id] = { updatedAtMs: nowMs, isDeleted: false, record: n };
          });
          noticeLedgerRef.current = restoredNoticeLedger;
          const uCore = buildUniversalLedgerFromModule(
            'core_directory',
            normCore as unknown as Record<string, unknown>,
            nowMs
          );
          universalLedgersRef.current.core_directory = persistLocalUniversalLedger(
            targetSchoolId,
            'core_directory',
            uCore,
            true
          );
          setCoreDirectory(normCore);
          latestStateRef.current.coreDirectory = normCore;
          restoreTasks.push(pushModuleUpdate('core_directory', normCore, targetSchoolId, nowMs, true, true));
          if (canPushCloud) {
            restoreTasks.push(
              saveAtomicLedgerToCloud(targetSchoolId, 'notices', restoredNoticeLedger, nowMs, true),
              saveUniversalLedgerToCloud(targetSchoolId, 'core_directory', uCore, nowMs, true)
            );
          }
        }
        if (m.students_data) {
          const normStu = normalizeStudentsData(m.students_data, DEFAULT_STUDENTS_DATA);
          const restoredStuLedger: StudentLedgerMap = {};
          (normStu.students || []).forEach((st) => {
            if (st?.id) restoredStuLedger[st.id] = { updatedAtMs: nowMs, isDeleted: false, record: st };
          });
          studentLedgerRef.current = restoredStuLedger;
          const uStu = buildUniversalLedgerFromModule(
            'students_data',
            normStu as unknown as Record<string, unknown>,
            nowMs
          );
          universalLedgersRef.current.students_data = persistLocalUniversalLedger(
            targetSchoolId,
            'students_data',
            uStu,
            true
          );
          setStudentsData(normStu);
          latestStateRef.current.studentsData = normStu;
          restoreTasks.push(pushModuleUpdate('students_data', normStu, targetSchoolId, nowMs, true, true));
          if (canPushCloud) {
            restoreTasks.push(
              saveAtomicLedgerToCloud(targetSchoolId, 'students', restoredStuLedger, nowMs, true),
              saveUniversalLedgerToCloud(targetSchoolId, 'students_data', uStu, nowMs, true)
            );
          }
        }
        if (m.finance_data) {
          const normFin = normalizeFinanceData(m.finance_data);
          const restoredFeeLedger: FeeLedgerMap = {};
          (normFin.feeRecords || []).forEach((fr) => {
            if (fr?.id) restoredFeeLedger[fr.id] = { updatedAtMs: nowMs, isDeleted: false, record: fr };
          });
          const restoredSalaryLedger: SalaryLedgerMap = {};
          (normFin.salaries || []).forEach((sal) => {
            if (sal?.id) restoredSalaryLedger[sal.id] = { updatedAtMs: nowMs, isDeleted: false, record: sal };
          });
          const restoredExpenseLedger: ExpenseLedgerMap = {};
          (normFin.expenses || []).forEach((ex) => {
            if (ex?.id) restoredExpenseLedger[ex.id] = { updatedAtMs: nowMs, isDeleted: false, record: ex };
          });
          const restoredIncomeLedger: IncomeLedgerMap = {};
          (normFin.incomeRecords || []).forEach((inc) => {
            if (inc?.id) restoredIncomeLedger[inc.id] = { updatedAtMs: nowMs, isDeleted: false, record: inc };
          });
          feeLedgerRef.current = restoredFeeLedger;
          salaryLedgerRef.current = restoredSalaryLedger;
          expenseLedgerRef.current = restoredExpenseLedger;
          incomeLedgerRef.current = restoredIncomeLedger;
          const uFin = buildUniversalLedgerFromModule(
            'finance_data',
            normFin as unknown as Record<string, unknown>,
            nowMs
          );
          universalLedgersRef.current.finance_data = persistLocalUniversalLedger(
            targetSchoolId,
            'finance_data',
            uFin,
            true
          );
          setFinanceData(normFin);
          latestStateRef.current.financeData = normFin;
          restoreTasks.push(pushModuleUpdate('finance_data', normFin, targetSchoolId, nowMs, true, true));
          if (canPushCloud) {
            restoreTasks.push(
              saveAtomicLedgerToCloud(targetSchoolId, 'finance', restoredFeeLedger, nowMs, true),
              saveAtomicLedgerToCloud(targetSchoolId, 'salaries', restoredSalaryLedger, nowMs, true),
              saveAtomicLedgerToCloud(targetSchoolId, 'expenses', restoredExpenseLedger, nowMs, true),
              saveAtomicLedgerToCloud(targetSchoolId, 'income_records', restoredIncomeLedger, nowMs, true),
              saveUniversalLedgerToCloud(targetSchoolId, 'finance_data', uFin, nowMs, true)
            );
          }
        }
        if (m.academic_ops) {
          const normAcad = normalizeAcademicOps(m.academic_ops);
          const restoredExamLedger: ExamLedgerMap = {};
          (normAcad.exams || []).forEach((ex) => {
            if (ex?.id) restoredExamLedger[ex.id] = { updatedAtMs: nowMs, isDeleted: false, record: ex };
          });
          const restoredSchedLedger: ExamScheduleLedgerMap = {};
          (normAcad.examSchedules || []).forEach((sc) => {
            if (sc?.id) restoredSchedLedger[sc.id] = { updatedAtMs: nowMs, isDeleted: false, record: sc };
          });
          const restoredMarkLedger: ExamMarkLedgerMap = {};
          (normAcad.examMarks || []).forEach((mk) => {
            if (mk?.id) restoredMarkLedger[mk.id] = { updatedAtMs: nowMs, isDeleted: false, record: mk };
          });
          const restoredHolidayLedger: HolidayLedgerMap = {};
          (normAcad.holidays || []).forEach((hol) => {
            if (hol?.id) restoredHolidayLedger[hol.id] = { updatedAtMs: nowMs, isDeleted: false, record: hol };
          });
          examLedgerRef.current = restoredExamLedger;
          examScheduleLedgerRef.current = restoredSchedLedger;
          examMarkLedgerRef.current = restoredMarkLedger;
          holidayLedgerRef.current = restoredHolidayLedger;
          const uAcad = buildUniversalLedgerFromModule(
            'academic_ops',
            normAcad as unknown as Record<string, unknown>,
            nowMs
          );
          universalLedgersRef.current.academic_ops = persistLocalUniversalLedger(
            targetSchoolId,
            'academic_ops',
            uAcad,
            true
          );
          setAcademicOps(normAcad);
          latestStateRef.current.academicOps = normAcad;
          restoreTasks.push(pushModuleUpdate('academic_ops', normAcad, targetSchoolId, nowMs, true, true));
          if (canPushCloud) {
            restoreTasks.push(
              saveAtomicLedgerToCloud(targetSchoolId, 'exams', restoredExamLedger, nowMs, true),
              saveAtomicLedgerToCloud(targetSchoolId, 'exam_schedules', restoredSchedLedger, nowMs, true),
              saveAtomicLedgerToCloud(targetSchoolId, 'exam_marks', restoredMarkLedger, nowMs, true),
              saveAtomicLedgerToCloud(targetSchoolId, 'holidays', restoredHolidayLedger, nowMs, true),
              saveUniversalLedgerToCloud(targetSchoolId, 'academic_ops', uAcad, nowMs, true)
            );
          }
        }
        if (m.access_control) {
          const normAcc = normalizeAccessControl(m.access_control, DEFAULT_ACCESS_CONTROL);
          const uAcc = buildUniversalLedgerFromModule(
            'access_control',
            normAcc as unknown as Record<string, unknown>,
            nowMs
          );
          universalLedgersRef.current.access_control = persistLocalUniversalLedger(
            targetSchoolId,
            'access_control',
            uAcc,
            true
          );
          setAccessControl(normAcc);
          latestStateRef.current.accessControl = normAcc;
          restoreTasks.push(pushModuleUpdate('access_control', normAcc, targetSchoolId, nowMs, true, true));
          if (canPushCloud) {
            restoreTasks.push(
              saveUniversalLedgerToCloud(targetSchoolId, 'access_control', uAcc, nowMs, true)
            );
          }
        }
        refreshLedgerStats();
        await Promise.all(restoreTasks);
        return true;
      } catch {
        return false;
      }
    },
    [pushModuleUpdate, refreshLedgerStats]
  );

  // Keep logged-in member role, entityId, photoUrl & loginId enriched once server data loads
  // CRITICAL: Match strictly by unique entityId / credential ID / exact Admission No — NEVER by student/teacher name!
  useEffect(() => {
    if (!member || member.role === 'SUPER_ADMIN') return;
    const rawId = (member.loginId || member.authEmailKey || '').trim().toLowerCase();
    const matchedCred =
      accessControl.credentials.find(
        (c) =>
          (member.entityId && c.entityId === member.entityId) ||
          `staff_${c.id}` === member.userId ||
          `stu_${c.id}` === member.userId
      ) ||
      accessControl.credentials.find(
        (c) =>
          c.username.trim().toLowerCase() === rawId ||
          `${c.username.trim().toLowerCase()}@mmps.local` === (member.email || '').toLowerCase()
      );
    if (matchedCred) {
      let desiredRole: UserRole = member.role;
      let desiredEntityId = matchedCred.entityId;
      let desiredPhoto = member.photoUrl;
      let desiredRoleOrClass = matchedCred.roleOrClass;

      if (matchedCred.entityType === 'STUDENT') {
        desiredRole = 'STUDENT';
        const credUserLower = matchedCred.username.trim().toLowerCase();
        const stu =
          studentsData.students.find((s) => matchedCred.entityId && s.id === matchedCred.entityId) ||
          studentsData.students.find(
            (s) => credUserLower && s.admissionNo.trim().toLowerCase() === credUserLower
          );
        if (stu) {
          desiredEntityId = stu.id;
          desiredPhoto = stu.photoUrl || desiredPhoto;
          desiredRoleOrClass = `${stu.className}-${stu.section}`;
        }
      } else {
        const upper = (matchedCred.roleOrClass || '').trim().toUpperCase();
        if (upper === 'ADMIN' || upper === 'ACCOUNTANT' || upper === 'CLERK') {
          desiredRole = upper as UserRole;
        } else {
          desiredRole = 'TEACHER';
        }
        const credUserLower = matchedCred.username.trim().toLowerCase();
        const tch =
          coreDirectory.teachers.find((tItem) => matchedCred.entityId && tItem.id === matchedCred.entityId) ||
          coreDirectory.teachers.find(
            (tItem) =>
              credUserLower && (tItem.loginUsername || '').trim().toLowerCase() === credUserLower
          );
        if (tch) {
          desiredEntityId = tch.id;
          desiredPhoto = tch.photoUrl || desiredPhoto;
          desiredRoleOrClass = tch.designation || desiredRoleOrClass;
        }
      }

      if (
        member.role !== desiredRole ||
        member.entityId !== desiredEntityId ||
        member.photoUrl !== desiredPhoto ||
        member.loginId !== matchedCred.username
      ) {
        const updatedMember: MemberDoc = {
          ...member,
          role: desiredRole,
          entityType: matchedCred.entityType,
          entityId: desiredEntityId,
          loginId: matchedCred.username,
          photoUrl: desiredPhoto,
          roleOrClass: desiredRoleOrClass,
        };
        setMember(updatedMember);
        try {
          const savedRaw = readDirectErpSessionRaw();
          if (savedRaw) {
            const parsed = JSON.parse(savedRaw);
            saveDirectErpSession({
              ...parsed,
              role: desiredRole,
              entityType: matchedCred.entityType,
              entityId: desiredEntityId,
              loginId: matchedCred.username,
              photoUrl: desiredPhoto,
              roleOrClass: desiredRoleOrClass,
            });
          }
        } catch {
          // Ignore storage error
        }
      }
    }
  }, [member, accessControl.credentials, studentsData.students, coreDirectory.teachers]);

  // Ultra-fast, bounded-timeout auth credential loader for Teacher / Student Login.
  // Only fetches the minimal modules needed for sign-in (core_directory + access_control for Teacher,
  // students_data + access_control for Student) so mobile logins NEVER hang on finance/exams/ledgers/photos.
  const refreshAuthModulesForLogin = useCallback(
    async (
      explicitSchoolId?: string,
      portalMode?: 'ADMIN' | 'TEACHER' | 'STUDENT'
    ): Promise<{ cloudReachable: boolean }> => {
      const targetSchoolId = (explicitSchoolId || activeSchoolIdRef.current || SCHOOL_ID).trim();
      const targetModules: ModuleId[] =
        portalMode === 'TEACHER'
          ? ['core_directory', 'access_control']
          : portalMode === 'STUDENT'
          ? ['students_data', 'access_control']
          : ['core_directory', 'students_data', 'access_control'];

      let cloudReachable = false;
      const isLocalOnlyMode = storageModeRef.current === 'LOCAL_UNLIMITED';

      const fetchWork = async () => {
        await Promise.all(
          targetModules.map(async (mId) => {
            const localRec = await readBestLocalModuleBackup<Record<string, unknown>>(
              mId,
              targetSchoolId
            );
            let applied = false;

            if (!isLocalOnlyMode && !quotaWritePausedRef.current) {
              const cloudRec = await readModuleFromFirestore(targetSchoolId, mId, true, 0, true);
              if (cloudRec.reachable) {
                cloudReachable = true;
              }
              if (cloudRec.exists && cloudRec.data) {
                const hashKey = `${targetSchoolId}__${mId}`;
                if (
                  dirtyLocalModulesRef.current.has(hashKey) ||
                  (localRec?.data && localRec.pendingCloudWrite)
                ) {
                  if (localRec?.data && !dirtyLocalModulesRef.current.has(hashKey)) {
                    applySingleModuleToState(mId, localRec.data, targetSchoolId, localRec.updatedAtMs, true);
                  }
                } else {
                  applySingleModuleToState(mId, cloudRec.data, targetSchoolId, cloudRec.updatedAtMs, false);
                }
                applied = true;
              }
            }

            if (!applied && localRec?.data) {
              applySingleModuleToState(
                mId,
                localRec.data,
                targetSchoolId,
                localRec.updatedAtMs,
                Boolean(localRec.pendingCloudWrite)
              );
              applied = true;
            }

            if (!applied && typeof window !== 'undefined') {
              const w = window as unknown as {
                __MMPS_EMBEDDED_DB__?: {
                  modules?: Record<string, unknown>;
                  moduleTimestamps?: Record<string, number>;
                };
              };
              const embedded = w.__MMPS_EMBEDDED_DB__?.modules?.[mId] as
                | Record<string, unknown>
                | undefined;
              if (embedded) {
                const embeddedTs = w.__MMPS_EMBEDDED_DB__?.moduleTimestamps?.[mId] || 1;
                applySingleModuleToState(mId, embedded, targetSchoolId, embeddedTs, false);
              }
            }
          })
        );
      };

      // Strict 8-second hard cap so "Signing In..." can NEVER hang on slow/offline mobile networks
      await Promise.race([
        fetchWork().catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, 8000)),
      ]);

      return { cloudReachable };
    },
    [applySingleModuleToState]
  );

  const signInWithIdPin = useCallback(
    async (
      loginIdInput: string,
      pinInput: string,
      portalMode?: 'ADMIN' | 'TEACHER' | 'STUDENT',
      targetSchoolId?: string
    ) => {
      setAuthError(null);
      const cleanId = loginIdInput.trim().toLowerCase();
      const cleanPin = pinInput.trim();

      if (!cleanId || cleanPin.length < 4) {
        setAuthError('कृपया वैध Login ID / नाम और कम से कम 4 अंकों का पिन/पासवर्ड दर्ज करें।');
        return;
      }

      // If user explicitly chose a target school on Login screen, switch to it first (bounded)
      if (targetSchoolId && targetSchoolId !== activeSchoolIdRef.current) {
        await Promise.race([
          switchActiveSchool(targetSchoolId),
          new Promise<void>((resolve) => setTimeout(resolve, 6000)),
        ]);
      }

      // Check if Login ID matches any registered School Tenant Admin Login ID in schoolsRegistry
      const matchedTenantSchool = schoolsRegistryRef.current.find(
        (sch) =>
          !sch.isPrimary &&
          (sch.adminLoginId.trim().toLowerCase() === cleanId ||
            sch.code.trim().toLowerCase() === cleanId)
      );

      if (matchedTenantSchool && (!portalMode || portalMode === 'ADMIN')) {
        if (!matchedTenantSchool.isActive) {
          setAuthError(
            `विद्यालय "${matchedTenantSchool.schoolName}" का एक्सेस अभी मास्टर सुपर एडमिन द्वारा स्थगित (Inactive) किया गया है।`
          );
          return;
        }
        const expectedPass = matchedTenantSchool.adminPassword.trim().toLowerCase();
        if (cleanPin.toLowerCase() !== expectedPass) {
          setAuthError(
            `"${matchedTenantSchool.schoolName}" का स्कूल एडमिन पासवर्ड गलत है। कृपया मास्टर एडमिन द्वारा जारी सही पासवर्ड दर्ज करें।`
          );
          return;
        }

        if (activeSchoolIdRef.current !== matchedTenantSchool.id) {
          void switchActiveSchool(matchedTenantSchool.id);
        }

        const sessionObj = {
          uid: `school_admin_${matchedTenantSchool.id}`,
          email:
            matchedTenantSchool.email ||
            `${matchedTenantSchool.adminLoginId.toLowerCase()}@school.mmps.local`,
          displayName: `${matchedTenantSchool.principalName || 'Principal'} (${matchedTenantSchool.schoolName})`,
          role: 'ADMIN' as UserRole,
          loginId: matchedTenantSchool.adminLoginId,
          entityType: 'ADMIN' as const,
          entityId: matchedTenantSchool.id,
          roleOrClass: `School Admin · ${matchedTenantSchool.code}`,
        };
        saveDirectErpSession(sessionObj);
        const syntheticUser = {
          uid: sessionObj.uid,
          email: sessionObj.email,
          displayName: sessionObj.displayName,
          photoURL: null,
          emailVerified: true,
        } as unknown as User;
        setUser(syntheticUser);
        setMember({
          userId: sessionObj.uid,
          schoolId: matchedTenantSchool.id,
          email: sessionObj.email,
          displayName: sessionObj.displayName,
          role: 'ADMIN',
          authEmailKey: matchedTenantSchool.adminLoginId.toLowerCase(),
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          loginId: matchedTenantSchool.adminLoginId,
          entityType: 'ADMIN',
          entityId: matchedTenantSchool.id,
          roleOrClass: sessionObj.roleOrClass,
        });
        setUnauthorizedAccount(false);
        return;
      }

      // Fast check: only refresh minimal auth modules from Cloud if local memory does not yet contain this Student/Teacher
      const initialStudents = latestStateRef.current.studentsData.students;
      const initialTeachers = latestStateRef.current.coreDirectory.teachers;
      const initialCreds = latestStateRef.current.accessControl.credentials;
      const normalizeMobile10Pre = (raw?: string): string => {
        const digits = (raw || '').replace(/\D/g, '');
        return digits.length >= 10 ? digits.slice(-10) : digits;
      };
      const preDigits = normalizeMobile10Pre(loginIdInput);

      const hasMatchingLocalStudent =
        initialStudents.some((s) => {
          if (s.status === 'INACTIVE') return false;
          if (preDigits.length === 10 && normalizeMobile10Pre(s.guardianPhone) === preDigits) {
            return true;
          }
          return Boolean(s.admissionNo && s.admissionNo.trim().toLowerCase() === cleanId);
        }) ||
        initialCreds.some(
          (c) =>
            c.isActive &&
            c.entityType === 'STUDENT' &&
            ((preDigits.length === 10 && normalizeMobile10Pre(c.username) === preDigits) ||
              c.username.trim().toLowerCase() === cleanId)
        );

      const hasMatchingLocalTeacher =
        initialTeachers.some((t) => {
          if (t.isActive === false) return false;
          if (preDigits.length === 10 && normalizeMobile10Pre(t.phone) === preDigits) return true;
          if (t.loginUsername && t.loginUsername.trim().toLowerCase() === cleanId) return true;
          if (t.employeeId && t.employeeId.trim().toLowerCase() === cleanId) return true;
          return false;
        }) ||
        initialCreds.some(
          (c) =>
            c.isActive &&
            c.entityType === 'TEACHER' &&
            ((preDigits.length === 10 && normalizeMobile10Pre(c.username) === preDigits) ||
              c.username.trim().toLowerCase() === cleanId)
        );

      const needsCloudRefreshForStudent =
        portalMode === 'STUDENT' && (initialStudents.length === 0 || !hasMatchingLocalStudent);
      const needsCloudRefreshForTeacher =
        portalMode === 'TEACHER' && (initialTeachers.length === 0 || !hasMatchingLocalTeacher);

      let didFastAuthRefresh = false;
      if (
        (initialStudents.length === 0 && initialTeachers.length === 0) ||
        needsCloudRefreshForStudent ||
        needsCloudRefreshForTeacher
      ) {
        await refreshAuthModulesForLogin(activeSchoolIdRef.current, portalMode);
        didFastAuthRefresh = true;
      }

      let normAcc = latestStateRef.current.accessControl;
      let allStudents = latestStateRef.current.studentsData.students;
      let allTeachers = latestStateRef.current.coreDirectory.teachers;
      const storedAdminPin = localStorage.getItem('mmps_admin_access_pin');

      const normalizeMobile10 = (raw?: string): string => {
        const digits = (raw || '').replace(/\D/g, '');
        return digits.length >= 10 ? digits.slice(-10) : digits;
      };

      const isLegacyAutoPassword = (pwd?: string): boolean => {
        if (!pwd || !pwd.trim()) return true;
        const trimmed = pwd.trim();
        return trimmed === DEFAULT_PORTAL_PASSWORD || /^MMPS@\d{4}$/i.test(trimmed);
      };

      // Strictly validate Student / Teacher portal password:
      // Default password is Mmps@123 until a custom password is set.
      // Once a custom password is saved, only that exact password is accepted.
      const matchesPortalPassword = (enteredPin: string, savedPassword?: string): boolean => {
        const trimmed = enteredPin.trim();
        if (!trimmed || trimmed.length < 4) return false;
        const expected = (savedPassword || '').trim();
        if (expected && trimmed === expected) return true;
        if (isLegacyAutoPassword(expected) && trimmed === DEFAULT_PORTAL_PASSWORD) {
          return true;
        }
        return false;
      };

      const cleanDigits = normalizeMobile10(loginIdInput);

      // =========================================================================
      // MODE A: STUDENT PORTAL LOGIN (Registered 10-digit Mobile + Mmps@123)
      // =========================================================================
      if (portalMode === 'STUDENT') {
        const studentCreds = normAcc.credentials.filter(
          (c) => c.isActive && c.entityType === 'STUDENT'
        );

        // Find all active students matching registered 10-digit mobile number (primary)
        // or explicit credential username / admission number (fallback if mobile not recorded)
        const mobileMatchedStudents =
          cleanDigits.length === 10
            ? allStudents.filter(
                (s) =>
                  s.status !== 'INACTIVE' &&
                  normalizeMobile10(s.guardianPhone) === cleanDigits
              )
            : [];

        const matchedStuCreds = studentCreds.filter((c) => {
          const uLower = c.username.trim().toLowerCase();
          const uDigits = normalizeMobile10(c.username);
          return (
            (cleanDigits.length === 10 && uDigits === cleanDigits) ||
            uLower === cleanId ||
            mobileMatchedStudents.some((s) => s.id === c.entityId)
          );
        });

        let matchedStudent: (typeof allStudents)[number] | undefined =
          mobileMatchedStudents[0] ||
          allStudents.find((s) => {
            if (s.status === 'INACTIVE') return false;
            if (matchedStuCreds.some((c) => c.entityId === s.id)) return true;
            if (cleanDigits.length === 10) return false;
            const adm = (s.admissionNo || '').trim().toLowerCase();
            return Boolean(adm && adm === cleanId);
          });

        const matchedStuCred =
          matchedStuCreds.find((c) => matchedStudent && c.entityId === matchedStudent.id) ||
          matchedStuCreds[0];

        if (!matchedStudent && matchedStuCred) {
          matchedStudent = allStudents.find(
            (s) => s.status !== 'INACTIVE' && s.id === matchedStuCred.entityId
          );
        }

        if (matchedStudent || matchedStuCred) {
          // Resolve ALL transitively linked siblings (same 10-digit mobile OR manual sibling familyId)
          // so logging in with ANY sibling's mobile/ID shares the synced family password & dashboard!
          const familySiblings = matchedStudent
            ? getLinkedSiblingsForStudent(matchedStudent, allStudents)
            : [];
          const familySiblingIds = new Set(familySiblings.map((s) => s.id));
          if (matchedStudent) familySiblingIds.add(matchedStudent.id);

          const familyCreds = studentCreds.filter(
            (c) =>
              familySiblingIds.has(c.entityId) ||
              matchedStuCreds.some((mc) => mc.id === c.id)
          );

          // If any sibling in this family has a custom password, strictly validate against the latest custom password
          const customCreds = familyCreds
            .filter((c) => c.password && !isLegacyAutoPassword(c.password))
            .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
          const credForStu = customCreds[0] || matchedStuCred || familyCreds[0];

          let isValidPin = matchesPortalPassword(cleanPin, credForStu?.password);

          if (!isValidPin && !didFastAuthRefresh) {
            await refreshAuthModulesForLogin(activeSchoolIdRef.current, 'STUDENT');
            didFastAuthRefresh = true;
            normAcc = latestStateRef.current.accessControl;
            allStudents = latestStateRef.current.studentsData.students;
            const freshStuCreds = normAcc.credentials.filter(
              (c) => c.isActive && c.entityType === 'STUDENT'
            );
            const freshFamilyCreds = freshStuCreds.filter(
              (c) =>
                familySiblingIds.has(c.entityId) ||
                (cleanDigits.length === 10 && normalizeMobile10(c.username) === cleanDigits) ||
                c.username.trim().toLowerCase() === cleanId
            );
            const freshCustom = freshFamilyCreds
              .filter((c) => c.password && !isLegacyAutoPassword(c.password))
              .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
            const freshCredForStu = freshCustom[0] || freshFamilyCreds[0];
            isValidPin = matchesPortalPassword(cleanPin, freshCredForStu?.password);
          }

          if (!isValidPin) {
            setAuthError(
              `पासवर्ड गलत है। कृपया अपना पासवर्ड या डिफ़ॉल्ट पासवर्ड ${DEFAULT_PORTAL_PASSWORD} दर्ज करें।`
            );
            return;
          }

          const stuMobile10 =
            normalizeMobile10(matchedStudent?.guardianPhone) ||
            getPrimarySiblingMobile(matchedStudent, familySiblings);
          const loginHandle =
            (stuMobile10.length === 10 ? stuMobile10 : '') ||
            credForStu?.username ||
            matchedStudent?.admissionNo ||
            cleanId.toUpperCase();
          const fullName = matchedStudent
            ? `${matchedStudent.firstName} ${matchedStudent.lastName}`.trim()
            : credForStu?.name || 'Student';
          const entityId = matchedStudent?.id || credForStu?.entityId || 'stu_default';
          const photoUrl = matchedStudent?.photoUrl || '';
          const roleOrClass = matchedStudent
            ? `${matchedStudent.className}-${matchedStudent.section}`
            : credForStu?.roleOrClass || 'Student';

          const sessionObj = {
            uid: `stu_${entityId}`,
            email: `${loginHandle.toLowerCase().replace(/[^a-z0-9]/g, '_')}@student.mmps.local`,
            displayName: fullName,
            role: 'STUDENT' as UserRole,
            loginId: loginHandle,
            entityType: 'STUDENT' as const,
            entityId,
            photoUrl,
            roleOrClass,
          };
          saveDirectErpSession(sessionObj);
          const syntheticUser = {
            uid: sessionObj.uid,
            email: sessionObj.email,
            displayName: sessionObj.displayName,
            photoURL: photoUrl || null,
            emailVerified: true,
          } as unknown as User;
          setUser(syntheticUser);
          setMember({
            userId: sessionObj.uid,
            schoolId: SCHOOL_ID,
            email: sessionObj.email,
            displayName: sessionObj.displayName,
            role: 'STUDENT',
            authEmailKey: loginHandle.toLowerCase(),
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            loginId: loginHandle,
            entityType: 'STUDENT',
            entityId,
            photoUrl,
            roleOrClass,
          });
          setUnauthorizedAccount(false);
          if (!initialCloudHydratedRef.current) {
            void loadFromWebsiteServerDb(activeSchoolIdRef.current);
          }
          return;
        }

        setAuthError(
          'यह रजिस्टर्ड मोबाइल नंबर छात्र रिकॉर्ड में नहीं मिला। कृपया विद्यालय में दर्ज 10 अंकों का मोबाइल नंबर डालें।'
        );
        return;
      }

      // =========================================================================
      // MODE B: TEACHER PORTAL LOGIN (Registered 10-digit Mobile + Mmps@123)
      // =========================================================================
      if (portalMode === 'TEACHER') {
        const teacherCreds = normAcc.credentials.filter(
          (c) => c.isActive && c.entityType === 'TEACHER'
        );

        const matchedTchCred = teacherCreds.find((c) => {
          const uLower = c.username.trim().toLowerCase();
          const uDigits = normalizeMobile10(c.username);
          return (
            (cleanDigits.length === 10 && uDigits === cleanDigits) ||
            uLower === cleanId
          );
        });

        const matchedTeacher = allTeachers.find((tItem) => {
          if (tItem.isActive === false) return false;
          if (matchedTchCred && tItem.id === matchedTchCred.entityId) return true;
          const tDigits = normalizeMobile10(tItem.phone);
          const uname = (tItem.loginUsername || '').trim().toLowerCase();
          const empId = (tItem.employeeId || '').trim().toLowerCase();
          return (
            (cleanDigits.length === 10 && tDigits === cleanDigits) ||
            (uname && uname === cleanId) ||
            (empId && empId === cleanId)
          );
        });

        if (matchedTeacher || matchedTchCred) {
          const credForTch =
            matchedTchCred ||
            teacherCreds.find(
              (c) =>
                matchedTeacher &&
                (c.entityId === matchedTeacher.id ||
                  (cleanDigits.length === 10 && normalizeMobile10(c.username) === cleanDigits))
            );

          const effectivePassword = credForTch?.password || matchedTeacher?.loginPassword;
          let isValidPin = matchesPortalPassword(cleanPin, effectivePassword);

          // If cached password failed and we haven't pulled fresh cloud credentials yet, do ONE fast refresh
          // in case Admin recently updated/reset this teacher's password from another device.
          if (!isValidPin && !didFastAuthRefresh) {
            await refreshAuthModulesForLogin(activeSchoolIdRef.current, 'TEACHER');
            didFastAuthRefresh = true;
            normAcc = latestStateRef.current.accessControl;
            allTeachers = latestStateRef.current.coreDirectory.teachers;
            const freshTchCreds = normAcc.credentials.filter(
              (c) => c.isActive && c.entityType === 'TEACHER'
            );
            const freshTch = allTeachers.find((tItem) => {
              if (tItem.isActive === false) return false;
              const tDigits = normalizeMobile10(tItem.phone);
              const uname = (tItem.loginUsername || '').trim().toLowerCase();
              const empId = (tItem.employeeId || '').trim().toLowerCase();
              return (
                (matchedTeacher && tItem.id === matchedTeacher.id) ||
                (cleanDigits.length === 10 && tDigits === cleanDigits) ||
                (uname && uname === cleanId) ||
                (empId && empId === cleanId)
              );
            });
            const freshCred = freshTchCreds.find(
              (c) =>
                (freshTch && c.entityId === freshTch.id) ||
                (cleanDigits.length === 10 && normalizeMobile10(c.username) === cleanDigits) ||
                c.username.trim().toLowerCase() === cleanId
            );
            const freshPassword = freshCred?.password || freshTch?.loginPassword;
            isValidPin = matchesPortalPassword(cleanPin, freshPassword);
          }

          if (!isValidPin) {
            setAuthError(
              `शिक्षक पासवर्ड गलत है। कृपया अपना पासवर्ड या डिफ़ॉल्ट पासवर्ड ${DEFAULT_PORTAL_PASSWORD} दर्ज करें।`
            );
            return;
          }

          let assignedRole: UserRole = 'TEACHER';
          const upperRole = (credForTch?.roleOrClass || matchedTeacher?.designation || '')
            .trim()
            .toUpperCase();
          if (upperRole === 'ADMIN' || upperRole === 'ACCOUNTANT' || upperRole === 'CLERK') {
            assignedRole = upperRole as UserRole;
          }

          const tchMobile10 = normalizeMobile10(matchedTeacher?.phone);
          const loginHandle =
            (tchMobile10.length === 10 ? tchMobile10 : '') ||
            credForTch?.username ||
            matchedTeacher?.loginUsername ||
            matchedTeacher?.employeeId ||
            cleanId.toUpperCase();
          const fullName = matchedTeacher?.name || credForTch?.name || 'विद्यालय शिक्षक';
          const entityId = matchedTeacher?.id || credForTch?.entityId || 'tch_default';
          const photoUrl = matchedTeacher?.photoUrl || '';
          const roleOrClass =
            matchedTeacher?.designation || credForTch?.roleOrClass || 'Faculty / Teacher';

          const sessionObj = {
            uid: `tch_${entityId}`,
            email: `${loginHandle.toLowerCase().replace(/[^a-z0-9]/g, '_')}@teacher.mmps.local`,
            displayName: fullName,
            role: assignedRole,
            loginId: loginHandle,
            entityType: 'TEACHER' as const,
            entityId,
            photoUrl,
            roleOrClass,
          };
          saveDirectErpSession(sessionObj);
          const syntheticUser = {
            uid: sessionObj.uid,
            email: sessionObj.email,
            displayName: sessionObj.displayName,
            photoURL: photoUrl || null,
            emailVerified: true,
          } as unknown as User;
          setUser(syntheticUser);
          setMember({
            userId: sessionObj.uid,
            schoolId: SCHOOL_ID,
            email: sessionObj.email,
            displayName: sessionObj.displayName,
            role: assignedRole,
            authEmailKey: loginHandle.toLowerCase(),
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            loginId: loginHandle,
            entityType: 'TEACHER',
            entityId,
            photoUrl,
            roleOrClass,
          });
          setUnauthorizedAccount(false);
          if (!initialCloudHydratedRef.current) {
            void loadFromWebsiteServerDb(activeSchoolIdRef.current);
          }
          return;
        }

        setAuthError(
          'यह रजिस्टर्ड मोबाइल नंबर शिक्षक रिकॉर्ड में नहीं मिला। कृपया विद्यालय में दर्ज 10 अंकों का मोबाइल नंबर डालें।'
        );
        return;
      }

      // =========================================================================
      // MODE C: ADMIN PORTAL LOGIN (or general auto-detect login)
      // =========================================================================
      const isSuperAdminId =
        cleanId === SUPER_ADMIN_EMAIL.toLowerCase() ||
        cleanId === 'admin' ||
        cleanId === 'mmps55864';

      if (isSuperAdminId) {
        if (storedAdminPin && storedAdminPin !== cleanPin) {
          setAuthError('दर्ज किया गया सुपर एडमिन पिन/कोड सही नहीं है। कृपया सही पिन दर्ज करें।');
          return;
        }
        if (!storedAdminPin) {
          safeLocalStorageSetItem('mmps_admin_access_pin', cleanPin);
        }

        const sessionObj = {
          uid: '2UaQrd198CWMecDGQftuFEVYcDW2',
          email: SUPER_ADMIN_EMAIL,
          displayName: 'MMPS Super Admin',
          role: 'SUPER_ADMIN' as UserRole,
          loginId: SUPER_ADMIN_EMAIL,
          entityType: 'SUPER_ADMIN' as const,
          roleOrClass: 'Super Admin',
        };
        saveDirectErpSession(sessionObj);

        const syntheticUser = {
          uid: sessionObj.uid,
          email: sessionObj.email,
          displayName: sessionObj.displayName,
          photoURL: null,
          emailVerified: true,
        } as unknown as User;

        setUser(syntheticUser);
        await verifyAndProvisionWorkspace(syntheticUser);
        return;
      }

      // Also check explicit credentials if someone typed a Teacher or Student ID while on the Admin tab
      try {
        const matchedCred = normAcc.credentials.find(
          (c) =>
            c.isActive &&
            ((cleanDigits.length === 10 && normalizeMobile10(c.username) === cleanDigits) ||
              c.username.trim().toLowerCase() === cleanId) &&
            matchesPortalPassword(cleanPin, c.password)
        );
        if (matchedCred) {
          if (matchedCred.entityType === 'STUDENT') {
            await signInWithIdPin(matchedCred.username, cleanPin, 'STUDENT');
            return;
          } else {
            await signInWithIdPin(matchedCred.username, cleanPin, 'TEACHER');
            return;
          }
        }

        // Check authorized_emails
        const matchedAuth = latestAuthorizedEmailsRef.current.find(
          (item) => item.email.toLowerCase() === cleanId && item.isActive
        );
        if (matchedAuth) {
          const assignedRole = (matchedAuth.role as UserRole) || 'TEACHER';
          const sessionObj = {
            uid: `auth_${cleanId.replace(/[^a-z0-9]/g, '_')}`,
            email: cleanId,
            displayName: String(matchedAuth.displayName || cleanId.split('@')[0]),
            role: assignedRole,
            loginId: cleanId,
            entityType: assignedRole === 'STUDENT' ? ('STUDENT' as const) : ('TEACHER' as const),
            roleOrClass: assignedRole,
          };
          saveDirectErpSession(sessionObj);
          const syntheticUser = {
            uid: sessionObj.uid,
            email: sessionObj.email,
            displayName: sessionObj.displayName,
            photoURL: null,
            emailVerified: true,
          } as unknown as User;
          setUser(syntheticUser);
          setMember({
            userId: sessionObj.uid,
            schoolId: SCHOOL_ID,
            email: sessionObj.email,
            displayName: sessionObj.displayName,
            role: assignedRole,
            authEmailKey: sessionObj.uid,
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            loginId: cleanId,
            entityType: assignedRole === 'STUDENT' ? 'STUDENT' : 'TEACHER',
            roleOrClass: assignedRole,
          });
          setUnauthorizedAccount(false);
          return;
        }

        setAuthError(
          'यह Login ID अधिकृत नहीं है या पिन गलत है। छात्र लॉगिन के लिए "🎓 छात्र पोर्टल" और शिक्षक लॉगिन के लिए "👨‍🏫 शिक्षक" टैब चुनें।'
        );
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Login failed');
      }
    },
    [
      verifyAndProvisionWorkspace,
      loadFromWebsiteServerDb,
      refreshAuthModulesForLogin,
      switchActiveSchool,
    ]
  );

  const resetSuperAdminPin = useCallback((newPin: string) => {
    const clean = newPin.trim();
    if (clean.length >= 4) {
      safeLocalStorageSetItem('mmps_admin_access_pin', clean);
      setAuthError(null);
    } else {
      try {
        localStorage.removeItem('mmps_admin_access_pin');
      } catch {
        // Ignore
      }
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Google Sign-In failed';
      setAuthError(rawMsg);
    }
  }, []);

  const signOut = useCallback(async () => {
    // CRITICAL DATA SAFETY: Flush & await all debounced module saves, atomic CRDT ledgers,
    // and IndexedDB writes BEFORE clearing session so no recent edit (e.g. Holidays/Attendance/Fees)
    // can ever be lost on Logout -> Login!
    try {
      Object.keys(debounceTimersRef.current).forEach((k) => {
        clearTimeout(debounceTimersRef.current[k]);
        delete debounceTimersRef.current[k];
      });
      const pendingItems = Object.values(pendingPayloadsRef.current);
      const flushPromises: Promise<unknown>[] = pendingItems.map((item) =>
        pushModuleUpdate(
          item.moduleId,
          item.data as Record<string, unknown>,
          item.schoolId,
          item.updatedAtMs,
          true
        )
      );
      inFlightCloudWritesRef.current.forEach((p) => flushPromises.push(p));
      flushPromises.push(flushPendingRowQueue(activeSchoolIdRef.current || SCHOOL_ID));
      flushPromises.push(flushAllIndexedDbWrites());
      if (flushPromises.length > 0) {
        await Promise.race([
          Promise.allSettled(flushPromises),
          new Promise<void>((resolve) => setTimeout(resolve, 6000)),
        ]);
      }
    } catch {
      // Never block sign-out even if network is offline
    }
    clearDirectErpSession();
    try {
      localStorage.removeItem('mmps_google_oauth_cred');
    } catch {
      // Ignore
    }
    setUser(null);
    setMember(null);
    await firebaseSignOut(auth).catch(() => {});
  }, [pushModuleUpdate]);

  const userRole: UserRole = useMemo(() => {
    if (member?.role) return member.role;
    if (user?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) return 'SUPER_ADMIN';
    return 'TEACHER';
  }, [user, member]);

  return (
    <ErpContext.Provider
      value={{
        user,
        authLoading,
        authError,
        unauthorizedAccount,
        member,
        userRole,
        schoolMemberUids,
        lang,
        setLang,
        activeSession,
        setActiveSession,
        syncStatus,
        lastSyncedAt,
        syncError,
        pendingSyncCount,
        liveSaveNotice,
        waitForCloudSave,
        cloudBackups,
        cloudBackupLoading,
        atomicLedgerStats,
        createCloudDailyBackupNow,
        restoreCloudDailyBackup,
        refreshCloudBackupsList,
        rowTablesStatus,
        rowTablesMigrating,
        refreshRowTablesStatus,
        storageMode,
        setStorageMode,
        downloadFullPcBackup,
        restoreFullPcBackup,
        activeSchoolId,
        schoolsRegistry,
        currentSchoolTenant,
        isMasterOwner,
        switchActiveSchool,
        saveSchoolTenant,
        deleteSchoolTenant,
        coreDirectory,
        studentsData,
        financeData,
        academicOps,
        accessControl,
        mediaCache,
        authorizedEmails,
        signInWithIdPin,
        resetSuperAdminPin,
        signInWithGoogle,
        signOut,
        updateCoreDirectory,
        updateStudentsData,
        updateFinanceData,
        updateAcademicOps,
        updateAccessControl,
        uploadMediaPhoto,
        uploadHomeworkFile,
        resolveCloudAttachmentUri,
        deleteCloudAttachment,
        addAuthorizedEmail,
        toggleAuthorizedEmail,
        updateAuthorizedEmailRole,
        removeAuthorizedEmail,
        reconnectAndPullSync,
        retryPendingCloudSync,
        forceFullSync,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
};

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
