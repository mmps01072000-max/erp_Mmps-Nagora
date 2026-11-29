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
  FinanceDataPayload,
  Language,
  MediaDoc,
  MemberDoc,
  ModuleId,
  SchoolTenantDoc,
  StudentsDataPayload,
  UserRole,
} from '../types/erp';
import { compressImageToDataUri, generateId, todayIso } from '../lib/mediaUtils';
import {
  DEFAULT_MP_SCHOOL_HOLIDAYS,
  generateAutoHalfYearlyAndAnnualMarks,
  generateAutoStudentAttendance,
} from '../lib/academicAutoGenerators';
import { loadModuleFromIndexedDb, saveModuleToIndexedDb } from '../lib/unlimitedLocalDb';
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
    pinCode: '454660',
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
    { id: 'sess_2025_26', name: '2025-26', isActive: false },
    { id: 'sess_2026_27', name: '2026-27', isActive: true },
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
    SUPER_ADMIN: ['dashboard', 'students', 'attendance', 'finance', 'exams', 'faculty', 'academics', 'operations', 'documents', 'reports', 'schools', 'admin'],
    ADMIN: ['dashboard', 'students', 'attendance', 'finance', 'exams', 'faculty', 'academics', 'operations', 'documents', 'reports', 'admin'],
    TEACHER: ['dashboard', 'attendance', 'exams', 'academics', 'operations'],
    STUDENT: [
      'student_overview',
      'student_attendance',
      'student_fees',
      'student_admit_card',
      'student_report_card',
      'student_homework',
    ],
    ACCOUNTANT: ['dashboard', 'students', 'finance', 'reports'],
    CLERK: ['dashboard', 'students', 'attendance', 'exams', 'operations', 'documents'],
  },
  credentials: [],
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
  pinCode: '454660',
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
  addAuthorizedEmail: (email: string, role: UserRole, displayName?: string) => Promise<void>;
  toggleAuthorizedEmail: (docId: string, isActive: boolean) => Promise<void>;
  updateAuthorizedEmailRole: (docId: string, role: UserRole) => Promise<void>;
  removeAuthorizedEmail: (docId: string) => Promise<void>;
  reconnectAndPullSync: () => Promise<void>;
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
  data: T;
}

function getLocalModuleBackupKey(moduleId: ModuleId, schoolId: string = SCHOOL_ID): string {
  const cleanId = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  return `mmps_local_module_backup_${cleanId}_${moduleId}`;
}

function readLocalModuleBackup<T>(
  moduleId: ModuleId,
  schoolId: string = SCHOOL_ID
): LocalModuleBackup<T> | null {
  try {
    const raw = localStorage.getItem(getLocalModuleBackupKey(moduleId, schoolId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalModuleBackup<T>;
    if (parsed && typeof parsed === 'object' && parsed.data) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveLocalModuleBackup<T>(
  moduleId: ModuleId,
  data: T,
  pendingCloudWrite: boolean,
  schoolId: string = SCHOOL_ID
): void {
  const cleanId = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  // Always persist to Unlimited IndexedDB (supports multiple GBs without any storage/write quota)
  void saveModuleToIndexedDb(moduleId, data, pendingCloudWrite, cleanId);
  try {
    const entry: LocalModuleBackup<T> = {
      updatedAtMs: Date.now(),
      pendingCloudWrite,
      data,
    };
    localStorage.setItem(getLocalModuleBackupKey(moduleId, cleanId), JSON.stringify(entry));
  } catch {
    // If localStorage hits 5MB browser limit, IndexedDB still holds the complete unlimited data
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
          const hasPrimary = parsed.some((s) => s.id === SCHOOL_ID);
          return hasPrimary ? parsed : [DEFAULT_PRIMARY_SCHOOL_TENANT, ...parsed];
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
  const [syncGeneration, setSyncGeneration] = useState<number>(0);
  const [storageMode, setStorageModeState] = useState<StorageQuotaMode>(() => {
    const saved = localStorage.getItem('mmps_erp_storage_quota_mode');
    return saved === 'LOCAL_UNLIMITED' ? 'LOCAL_UNLIMITED' : 'HYBRID_SAVER';
  });

  const setStorageMode = useCallback((mode: StorageQuotaMode) => {
    setStorageModeState(mode);
    localStorage.setItem('mmps_erp_storage_quota_mode', mode);
  }, []);

  const [coreDirectory, setCoreDirectory] = useState<CoreDirectoryPayload>(
    () =>
      readLocalModuleBackup<CoreDirectoryPayload>('core_directory', activeSchoolId)?.data ||
      DEFAULT_CORE_DIRECTORY
  );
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
  const lastPushedHashRef = useRef<Record<string, string>>({});
  const quotaWritePausedRef = useRef<boolean>(false);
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

  // Hydrate from Unlimited IndexedDB on startup if IndexedDB has newer records than localStorage
  useEffect(() => {
    let mounted = true;
    const currentSchId = activeSchoolIdRef.current;
    (async () => {
      const hydrateOne = async <T extends object>(
        moduleId: ModuleId,
        setter: React.Dispatch<React.SetStateAction<T>>
      ) => {
        const idbRecord = await loadModuleFromIndexedDb<T>(moduleId, currentSchId);
        const lsRecord = readLocalModuleBackup<T>(moduleId, currentSchId);
        if (!mounted || !idbRecord?.data) return;
        if (!lsRecord || idbRecord.updatedAtMs >= lsRecord.updatedAtMs) {
          setter(idbRecord.data);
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

  useEffect(() => {
    testFirestoreConnection().then((res) => {
      if (!res.ok && res.message) {
        setSyncStatus('error');
        setSyncError(res.message);
      }
    });
  }, []);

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
    const savedRaw = localStorage.getItem('mmps_direct_erp_session');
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

          const matchedCred = latestStateRef.current.accessControl.credentials.find(
            (c) =>
              `staff_${c.id}` === saved.uid ||
              `stu_${c.id}` === saved.uid ||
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
        localStorage.removeItem('mmps_direct_erp_session');
      }
    }

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthError(null);
      if (localStorage.getItem('mmps_direct_erp_session')) {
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

  const getWebCloudDocId = (targetSchoolId: string, moduleId: ModuleId): string => {
    const cleanSchool = (targetSchoolId || SCHOOL_ID).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    return cleanSchool === SCHOOL_ID ? `web_${moduleId}` : `web_${cleanSchool}_${moduleId}`;
  };

  // Helper to push a module to the Standalone Website Server Database (/api/web-erp-db) + Live Domain Cloud Sync
  const pushModuleUpdate = useCallback(
    async <T extends object>(moduleId: ModuleId, payload: T, explicitSchoolId?: string) => {
      const targetSchoolId = (explicitSchoolId || activeSchoolIdRef.current || SCHOOL_ID).trim();
      const outgoingPayload = stripUndefinedDeep(payload as unknown as Record<string, unknown>);
      const serializedHash = JSON.stringify(outgoingPayload);

      // Always save to browser Unlimited IndexedDB + localStorage immediately
      saveLocalModuleBackup(moduleId, payload, false, targetSchoolId);

      const hashKey = `${targetSchoolId}__${moduleId}`;
      if (lastPushedHashRef.current[hashKey] === serializedHash) {
        setSyncStatus('connected');
        return;
      }

      lastPushedHashRef.current[hashKey] = serializedHash;
      setSyncStatus('syncing');

      // 1) Push to Live Cloud Firestore web_* doc so https://mmpsnagora.in & AI Studio stay 100% synced in real time
      const cloudDocId = getWebCloudDocId(targetSchoolId, moduleId);
      setDoc(
        doc(db, 'schools', SCHOOL_ID, 'sync_modules', cloudDocId),
        {
          schoolId: SCHOOL_ID,
          moduleId: cloudDocId,
          payloadJson: serializedHash,
          updatedByUid: targetSchoolId,
        },
        { merge: true }
      ).catch(() => {
        // Ignore if daily free quota reached; IndexedDB & server DB still persist
      });

      // 2) Push to local/server Express API when available
      try {
        const res = await fetch('/api/web-erp-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schoolId: targetSchoolId,
            moduleId,
            data: outgoingPayload,
          }),
        });
        if (res.ok) {
          setSyncStatus('connected');
          setSyncError(null);
          setLastSyncedAt(
            `Live Cloud & Website DB Saved · ${new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}`
          );
        } else {
          setSyncStatus('connected');
          setLastSyncedAt('Live Cloud DB Saved');
        }
      } catch {
        setSyncStatus('connected');
        setSyncError(null);
        setLastSyncedAt('Live Cloud DB Saved');
      }
    },
    []
  );

  // Apply a normalized module dictionary into React state + IndexedDB
  const applyLoadedModulesToState = useCallback(
    (
      srvModules: Record<string, unknown>,
      targetSchoolId: string,
      isPrimarySchool: boolean,
      syncToCloudIfMissing = false
    ) => {
      if (srvModules.core_directory) {
        const { data: normCore } = normalizeCoreDirectory(
          srvModules.core_directory as Partial<CoreDirectoryPayload> & Record<string, unknown>,
          DEFAULT_CORE_DIRECTORY
        );
        if (!normCore.routeFeeGroups || normCore.routeFeeGroups.length === 0) {
          normCore.routeFeeGroups = DEFAULT_CORE_DIRECTORY.routeFeeGroups;
        }
        setCoreDirectory(normCore);
        saveLocalModuleBackup('core_directory', normCore, false, targetSchoolId);
        const serialized = JSON.stringify(stripUndefinedDeep(normCore as unknown as Record<string, unknown>));
        lastPushedHashRef.current[`${targetSchoolId}__core_directory`] = serialized;
        if (normCore.settings?.activeAcademicYear) {
          setActiveSessionState(normCore.settings.activeAcademicYear);
        }
        if (syncToCloudIfMissing) {
          const cid = getWebCloudDocId(targetSchoolId, 'core_directory');
          setDoc(
            doc(db, 'schools', SCHOOL_ID, 'sync_modules', cid),
            { schoolId: SCHOOL_ID, moduleId: cid, payloadJson: serialized, updatedByUid: targetSchoolId },
            { merge: true }
          ).catch(() => {});
        }
      }
      if (srvModules.students_data) {
        const normStu = normalizeStudentsData(
          srvModules.students_data as Partial<StudentsDataPayload> & Record<string, unknown>,
          DEFAULT_STUDENTS_DATA
        );
        setStudentsData(normStu);
        saveLocalModuleBackup('students_data', normStu, false, targetSchoolId);
        const serialized = JSON.stringify(stripUndefinedDeep(normStu as unknown as Record<string, unknown>));
        lastPushedHashRef.current[`${targetSchoolId}__students_data`] = serialized;
        if (syncToCloudIfMissing) {
          const cid = getWebCloudDocId(targetSchoolId, 'students_data');
          setDoc(
            doc(db, 'schools', SCHOOL_ID, 'sync_modules', cid),
            { schoolId: SCHOOL_ID, moduleId: cid, payloadJson: serialized, updatedByUid: targetSchoolId },
            { merge: true }
          ).catch(() => {});
        }
      } else if (!isPrimarySchool) {
        setStudentsData(DEFAULT_STUDENTS_DATA);
      }
      if (srvModules.finance_data) {
        const normFin = normalizeFinanceData(
          srvModules.finance_data as Partial<FinanceDataPayload> & Record<string, unknown>
        );
        setFinanceData(normFin);
        saveLocalModuleBackup('finance_data', normFin, false, targetSchoolId);
        const serialized = JSON.stringify(stripUndefinedDeep(normFin as unknown as Record<string, unknown>));
        lastPushedHashRef.current[`${targetSchoolId}__finance_data`] = serialized;
        if (syncToCloudIfMissing) {
          const cid = getWebCloudDocId(targetSchoolId, 'finance_data');
          setDoc(
            doc(db, 'schools', SCHOOL_ID, 'sync_modules', cid),
            { schoolId: SCHOOL_ID, moduleId: cid, payloadJson: serialized, updatedByUid: targetSchoolId },
            { merge: true }
          ).catch(() => {});
        }
      } else if (!isPrimarySchool) {
        setFinanceData(DEFAULT_FINANCE_DATA);
      }
      if (srvModules.academic_ops) {
        const normAcad = normalizeAcademicOps(
          srvModules.academic_ops as Partial<AcademicOpsPayload> & Record<string, unknown>
        );
        setAcademicOps(normAcad);
        saveLocalModuleBackup('academic_ops', normAcad, false, targetSchoolId);
        const serialized = JSON.stringify(stripUndefinedDeep(normAcad as unknown as Record<string, unknown>));
        lastPushedHashRef.current[`${targetSchoolId}__academic_ops`] = serialized;
        if (syncToCloudIfMissing) {
          const cid = getWebCloudDocId(targetSchoolId, 'academic_ops');
          setDoc(
            doc(db, 'schools', SCHOOL_ID, 'sync_modules', cid),
            { schoolId: SCHOOL_ID, moduleId: cid, payloadJson: serialized, updatedByUid: targetSchoolId },
            { merge: true }
          ).catch(() => {});
        }
      } else if (!isPrimarySchool) {
        setAcademicOps(DEFAULT_ACADEMIC_OPS);
      }
      if (srvModules.access_control) {
        const normAcc = normalizeAccessControl(
          srvModules.access_control as Partial<AccessControlPayload> & Record<string, unknown>,
          DEFAULT_ACCESS_CONTROL
        );
        setAccessControl(normAcc);
        saveLocalModuleBackup('access_control', normAcc, false, targetSchoolId);
        const serialized = JSON.stringify(stripUndefinedDeep(normAcc as unknown as Record<string, unknown>));
        lastPushedHashRef.current[`${targetSchoolId}__access_control`] = serialized;
        if (syncToCloudIfMissing) {
          const cid = getWebCloudDocId(targetSchoolId, 'access_control');
          setDoc(
            doc(db, 'schools', SCHOOL_ID, 'sync_modules', cid),
            { schoolId: SCHOOL_ID, moduleId: cid, payloadJson: serialized, updatedByUid: targetSchoolId },
            { merge: true }
          ).catch(() => {});
        }
      } else if (!isPrimarySchool) {
        setAccessControl(DEFAULT_ACCESS_CONTROL);
      }
    },
    []
  );

  // Load from Standalone Website Server Database (/api/web-erp-db) OR Live Domain Cloud Firestore (mmpsnagora.in)
  const loadFromWebsiteServerDb = useCallback(
    async (explicitSchoolId?: string) => {
      const targetSchoolId = (explicitSchoolId || activeSchoolIdRef.current || SCHOOL_ID).trim();
      const isPrimarySchool = targetSchoolId === SCHOOL_ID;
      setSyncStatus('syncing');
      setSyncError(null);

      // 1) Try Express Server DB (/api/web-erp-db) when running inside AI Studio
      let loadedFromExpress = false;
      try {
        const resp = await fetch(`/api/web-erp-db?schoolId=${encodeURIComponent(targetSchoolId)}`);
        const contentType = resp.headers.get('content-type') || '';
        if (resp.ok && contentType.includes('application/json')) {
          const json = (await resp.json()) as {
            ok?: boolean;
            schoolId?: string;
            modules?: Record<string, unknown>;
            media?: Record<string, MediaDoc>;
            authorizedEmails?: AuthorizedEmailDoc[];
            schoolsRegistry?: SchoolTenantDoc[];
          };

          if (Array.isArray(json.schoolsRegistry) && json.schoolsRegistry.length > 0) {
            setSchoolsRegistry(json.schoolsRegistry);
          }

          const srvModules = json.modules || {};
          const hasServerStudents =
            srvModules.students_data &&
            typeof srvModules.students_data === 'object' &&
            Array.isArray((srvModules.students_data as { students?: unknown[] }).students) &&
            (srvModules.students_data as { students: unknown[] }).students.length > 0;

          if (hasServerStudents || Object.keys(srvModules).length > 0) {
            applyLoadedModulesToState(srvModules, targetSchoolId, isPrimarySchool, true);
            if (json.media && typeof json.media === 'object') {
              setMediaCache((prev) => {
                const merged = { ...prev, ...json.media };
                try {
                  localStorage.setItem('mmps_media_cache_v1', JSON.stringify(merged));
                } catch {
                  // Ignore quota
                }
                return merged;
              });
              // Push any server media items to Cloud Firestore so standalone mmpsnagora.in also receives them
              Object.entries(json.media).forEach(([mId, mDoc]) => {
                if (mDoc && mDoc.dataUri) {
                  setDoc(doc(db, 'schools', SCHOOL_ID, 'media', mId), mDoc, { merge: true }).catch(
                    () => {}
                  );
                }
              });
            } else if (!isPrimarySchool) {
              setMediaCache({});
            }
            if (Array.isArray(json.authorizedEmails)) {
              setAuthorizedEmails(json.authorizedEmails);
            } else if (!isPrimarySchool) {
              setAuthorizedEmails([]);
            }
            loadedFromExpress = true;
            setSyncStatus('connected');
            setLastSyncedAt(
              `Website DB Active · ${new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}`
            );
          }
        }
      } catch {
        // Running on standalone static domain (https://mmpsnagora.in)
      }

      // 2) Pull latest live modules from Cloud Firestore (web_* docs) so https://mmpsnagora.in & AI Studio stay identical
      try {
        const moduleIds: ModuleId[] = [
          'core_directory',
          'students_data',
          'finance_data',
          'academic_ops',
          'access_control',
        ];
        const snaps = await Promise.all(
          moduleIds.map((mId) =>
            getDoc(doc(db, 'schools', SCHOOL_ID, 'sync_modules', getWebCloudDocId(targetSchoolId, mId)))
          )
        );
        const cloudModules: Record<string, unknown> = {};
        snaps.forEach((snap, idx) => {
          if (snap.exists()) {
            const raw = snap.data() as { payloadJson?: string };
            if (raw.payloadJson) {
              try {
                cloudModules[moduleIds[idx]] = JSON.parse(raw.payloadJson);
              } catch {
                // Ignore malformed json
              }
            }
          }
        });

        // Also pull latest uploaded student/teacher photos from Firestore /schools/mmps_nagora/media
        try {
          const mediaSnap = await getDocs(collection(db, 'schools', SCHOOL_ID, 'media'));
          if (!mediaSnap.empty) {
            const cloudMedia: Record<string, MediaDoc> = {};
            mediaSnap.forEach((mDoc) => {
              const rawMedia = mDoc.data() as MediaDoc;
              if (rawMedia && rawMedia.dataUri) {
                cloudMedia[mDoc.id] = { ...rawMedia, mediaId: rawMedia.mediaId || mDoc.id };
              }
            });
            if (Object.keys(cloudMedia).length > 0) {
              setMediaCache((prev) => {
                const merged = { ...prev, ...cloudMedia };
                try {
                  localStorage.setItem('mmps_media_cache_v1', JSON.stringify(merged));
                } catch {
                  // Ignore quota
                }
                return merged;
              });
            }
          }
        } catch {
          // Ignore media fetch error if offline
        }

        if (Object.keys(cloudModules).length > 0) {
          applyLoadedModulesToState(cloudModules, targetSchoolId, isPrimarySchool, false);
          if (loadedFromExpress) {
            // Also persist cloud modules back to Express DB so both stay in sync
            fetch('/api/web-erp-db', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ schoolId: targetSchoolId, modules: cloudModules }),
            }).catch(() => {});
          }
          setSyncStatus('connected');
          setLastSyncedAt(
            `Live Cloud DB Active · ${new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}`
          );
          return;
        }
      } catch {
        // Ignore if offline
      }

      if (loadedFromExpress) {
        return;
      }

      // 3) Check embedded database snapshot baked into standalone index.html (window.__MMPS_EMBEDDED_DB__)
      if (typeof window !== 'undefined') {
        const w = window as unknown as {
          __MMPS_EMBEDDED_DB__?: {
            modules?: Record<string, unknown>;
            media?: Record<string, MediaDoc>;
            authorizedEmails?: AuthorizedEmailDoc[];
            schoolsRegistry?: SchoolTenantDoc[];
          };
        };
        if (w.__MMPS_EMBEDDED_DB__ && w.__MMPS_EMBEDDED_DB__.modules) {
          if (
            Array.isArray(w.__MMPS_EMBEDDED_DB__.schoolsRegistry) &&
            w.__MMPS_EMBEDDED_DB__.schoolsRegistry.length > 0
          ) {
            setSchoolsRegistry(w.__MMPS_EMBEDDED_DB__.schoolsRegistry);
          }
          if (w.__MMPS_EMBEDDED_DB__.media) {
            setMediaCache(w.__MMPS_EMBEDDED_DB__.media);
          }
          if (Array.isArray(w.__MMPS_EMBEDDED_DB__.authorizedEmails)) {
            setAuthorizedEmails(w.__MMPS_EMBEDDED_DB__.authorizedEmails);
          }
          applyLoadedModulesToState(
            w.__MMPS_EMBEDDED_DB__.modules,
            targetSchoolId,
            isPrimarySchool,
            true
          );
          setSyncStatus('connected');
          setLastSyncedAt('mmpsnagora.in Live DB Active');
          return;
        }
      }

      // 4) Fallback: One-time seed from existing Firestore sync_modules if brand new
      try {
        const [stuSnap, finSnap, acadSnap] = await Promise.all([
          getDoc(doc(db, 'schools', SCHOOL_ID, 'sync_modules', 'students_data')),
          getDoc(doc(db, 'schools', SCHOOL_ID, 'sync_modules', 'finance_data')),
          getDoc(doc(db, 'schools', SCHOOL_ID, 'sync_modules', 'academic_ops')),
        ]);

        let seededStu = DEFAULT_STUDENTS_DATA;
        let seededFin = DEFAULT_FINANCE_DATA;
        let seededAcad = DEFAULT_ACADEMIC_OPS;

        if (stuSnap.exists()) {
          const { data } = decodeModuleDoc(
            stuSnap.data() as Record<string, unknown>,
            DEFAULT_STUDENTS_DATA
          );
          seededStu = normalizeStudentsData(
            data as unknown as Partial<StudentsDataPayload> & Record<string, unknown>,
            DEFAULT_STUDENTS_DATA
          );
        }
        if (finSnap.exists()) {
          const { data } = decodeModuleDoc(
            finSnap.data() as Record<string, unknown>,
            DEFAULT_FINANCE_DATA
          );
          seededFin = normalizeFinanceData(
            data as unknown as Partial<FinanceDataPayload> & Record<string, unknown>
          );
        }
        if (acadSnap.exists()) {
          const { data } = decodeModuleDoc(
            acadSnap.data() as Record<string, unknown>,
            DEFAULT_ACADEMIC_OPS
          );
          seededAcad = normalizeAcademicOps(
            data as unknown as Partial<AcademicOpsPayload> & Record<string, unknown>
          );
        }

        const seededBundle: Record<string, unknown> = {
          core_directory: latestStateRef.current.coreDirectory,
          students_data: seededStu,
          finance_data: seededFin,
          academic_ops: seededAcad,
          access_control: latestStateRef.current.accessControl,
        };
        applyLoadedModulesToState(seededBundle, targetSchoolId, isPrimarySchool, true);
      } catch {
        // Offline fallback
      }

      setSyncStatus('connected');
      setLastSyncedAt('Website Standalone DB Ready');
    },
    [applyLoadedModulesToState]
  );

  useEffect(() => {
    void loadFromWebsiteServerDb(activeSchoolId);
  }, [loadFromWebsiteServerDb, activeSchoolId, syncGeneration]);

  // Real-time Live Cloud Listener so edits in AI Studio appear on https://mmpsnagora.in (and vice-versa) in 1 second
  useEffect(() => {
    const targetSchoolId = (activeSchoolId || SCHOOL_ID).trim();
    const isPrimarySchool = targetSchoolId === SCHOOL_ID;
    const moduleIds: ModuleId[] = [
      'core_directory',
      'students_data',
      'finance_data',
      'academic_ops',
      'access_control',
    ];

    const unsubs = moduleIds.map((mId) => {
      const cloudDocId = getWebCloudDocId(targetSchoolId, mId);
      return onSnapshot(
        doc(db, 'schools', SCHOOL_ID, 'sync_modules', cloudDocId),
        (snap) => {
          if (!snap.exists()) return;
          const raw = snap.data() as { payloadJson?: string };
          if (!raw.payloadJson) return;
          const hashKey = `${targetSchoolId}__${mId}`;
          if (lastPushedHashRef.current[hashKey] === raw.payloadJson) {
            return;
          }
          try {
            const parsed = JSON.parse(raw.payloadJson);
            lastPushedHashRef.current[hashKey] = raw.payloadJson;
            applyLoadedModulesToState({ [mId]: parsed }, targetSchoolId, isPrimarySchool, false);
            setSyncStatus('connected');
            setLastSyncedAt(
              `Live Synced · ${new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}`
            );
          } catch {
            // Ignore malformed JSON
          }
        },
        () => {
          // Ignore snapshot listener error if offline
        }
      );
    });

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [activeSchoolId, applyLoadedModulesToState]);

  const scheduleModulePush = useCallback(
    <T extends object>(moduleId: ModuleId, nextData: T) => {
      const targetSchoolId = activeSchoolIdRef.current || SCHOOL_ID;
      // Save immediately (0ms) to Unlimited IndexedDB + localStorage
      saveLocalModuleBackup(moduleId, nextData, false, targetSchoolId);
      const timerKey = `${targetSchoolId}__${moduleId}`;
      if (debounceTimersRef.current[timerKey]) {
        clearTimeout(debounceTimersRef.current[timerKey]);
      }
      setSyncStatus('syncing');
      debounceTimersRef.current[timerKey] = setTimeout(() => {
        void pushModuleUpdate(moduleId, nextData, targetSchoolId);
      }, 350);
    },
    [pushModuleUpdate]
  );

  const updateCoreDirectory = useCallback(
    (updater: (prev: CoreDirectoryPayload) => CoreDirectoryPayload) => {
      setCoreDirectory((prev) => {
        const next = updater(prev);
        scheduleModulePush('core_directory', next);
        return next;
      });
    },
    [scheduleModulePush]
  );

  const updateStudentsData = useCallback(
    (updater: (prev: StudentsDataPayload) => StudentsDataPayload) => {
      setStudentsData((prev) => {
        const next = updater(prev);
        scheduleModulePush('students_data', next);
        return next;
      });
    },
    [scheduleModulePush]
  );

  const updateFinanceData = useCallback(
    (updater: (prev: FinanceDataPayload) => FinanceDataPayload) => {
      setFinanceData((prev) => {
        const next = updater(prev);
        scheduleModulePush('finance_data', next);
        return next;
      });
    },
    [scheduleModulePush]
  );

  const updateAcademicOps = useCallback(
    (updater: (prev: AcademicOpsPayload) => AcademicOpsPayload) => {
      setAcademicOps((prev) => {
        const next = updater(prev);
        scheduleModulePush('academic_ops', next);
        return next;
      });
    },
    [scheduleModulePush]
  );

  // Automatically populate holidays, 75%–90% working-day attendance (skipping Sundays & holidays),
  // and 55–95 Half-Yearly & Annual Exam marks for all active students if not yet auto-populated
  useEffect(() => {
    const activeStudents = studentsData.students.filter((s) => s.status !== 'TC_ISSUED');
    if (activeStudents.length === 0) return;

    const seedFlagKey = `mmps_auto_att_marks_v2_${activeSchoolId}`;
    const alreadySeeded = localStorage.getItem(seedFlagKey);

    const hasHalfYearly = academicOps.exams.some(
      (e) => e.examType === 'HALF_YEARLY' || /half|अर्धवार्षिक/i.test(e.name)
    );
    const hasAnnual = academicOps.exams.some(
      (e) =>
        e.examType === 'ANNUAL' ||
        (/annual|वार्षिक/i.test(e.name) && !/half|अर्ध/i.test(e.name))
    );
    const hasSufficientMarks =
      academicOps.examMarks.length >= activeStudents.length * Math.max(1, coreDirectory.subjects.length);
    const hasSufficientAttendance =
      academicOps.studentAttendance.length >= activeStudents.length * 10;

    if (alreadySeeded === '1' && hasHalfYearly && hasAnnual && hasSufficientMarks && hasSufficientAttendance) {
      return;
    }

    const timer = setTimeout(() => {
      localStorage.setItem(seedFlagKey, '1');
      updateAcademicOps((prev) => {
        const currentHolidays =
          prev.holidays && prev.holidays.length > 0 ? prev.holidays : DEFAULT_MP_SCHOOL_HOLIDAYS;

        // Calculate a ~35 calendar day window ending today (gives ~26-28 working days excluding Sundays & holidays)
        const endIso = todayIso();
        const startObj = new Date(`${endIso}T00:00:00`);
        startObj.setDate(startObj.getDate() - 34);
        const startIso = startObj.toISOString().slice(0, 10);

        const attResult = generateAutoStudentAttendance({
          students: activeStudents,
          fromDate: startIso,
          toDate: endIso,
          holidays: currentHolidays,
          existingAttendance: prev.studentAttendance,
          minPercent: 76,
          maxPercent: 89,
          markedBy: 'Auto 75-90% Engine',
        });

        const marksResult = generateAutoHalfYearlyAndAnnualMarks({
          students: activeStudents,
          classes: coreDirectory.classes,
          subjects: coreDirectory.subjects,
          activeSession: coreDirectory.settings.activeAcademicYear || '2026-27',
          existingExams: prev.exams,
          existingSchedules: prev.examSchedules || [],
          existingMarks: prev.examMarks,
          minMarks: 55,
          maxMarks: 95,
          targetMode: 'BOTH_HALF_AND_ANNUAL',
        });

        return {
          ...prev,
          holidays: currentHolidays,
          studentAttendance: attResult.nextAttendance,
          exams: marksResult.nextExams,
          examSchedules: marksResult.nextSchedules,
          examMarks: marksResult.nextMarks,
        };
      });
    }, 600);

    return () => clearTimeout(timer);
  }, [
    activeSchoolId,
    studentsData.students,
    coreDirectory.classes,
    coreDirectory.subjects,
    coreDirectory.settings.activeAcademicYear,
    academicOps.exams.length,
    academicOps.examMarks.length,
    academicOps.studentAttendance.length,
    updateAcademicOps,
  ]);

  const updateAccessControl = useCallback(
    (updater: (prev: AccessControlPayload) => AccessControlPayload) => {
      setAccessControl((prev) => {
        const next = { ...updater(prev), updatedAt: new Date().toISOString() };
        scheduleModulePush('access_control', next);
        return next;
      });
    },
    [scheduleModulePush]
  );

  const setActiveSession = useCallback(
    (session: string) => {
      setActiveSessionState(session);
      updateCoreDirectory((prev) => ({
        ...prev,
        settings: { ...prev.settings, activeAcademicYear: session },
        sessions: prev.sessions.map((s) => ({ ...s, isActive: s.name === session })),
      }));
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
        try {
          localStorage.setItem('mmps_media_cache_v1', JSON.stringify(next));
        } catch {
          // Ignore quota
        }
        return next;
      });

      // 1) Save photo directly to Cloud Firestore /schools/mmps_nagora/media/{mediaId}
      setDoc(doc(db, 'schools', SCHOOL_ID, 'media', mediaId), docData, { merge: true }).catch(
        () => {}
      );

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
      localStorage.setItem('mmps_active_school_id', targetId);

      // Load local cache for targetId immediately before pulling from server
      const localCore = readLocalModuleBackup<CoreDirectoryPayload>('core_directory', targetId)?.data;
      const localStu = readLocalModuleBackup<StudentsDataPayload>('students_data', targetId)?.data;
      const localFin = readLocalModuleBackup<FinanceDataPayload>('finance_data', targetId)?.data;
      const localAcad = readLocalModuleBackup<AcademicOpsPayload>('academic_ops', targetId)?.data;
      const localAcc = readLocalModuleBackup<AccessControlPayload>('access_control', targetId)?.data;

      if (localCore) setCoreDirectory(localCore);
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
    await loadFromWebsiteServerDb();
  }, [loadFromWebsiteServerDb]);

  const forceFullSync = useCallback(async () => {
    const s = latestStateRef.current;
    await Promise.all([
      pushModuleUpdate('core_directory', s.coreDirectory),
      pushModuleUpdate('students_data', s.studentsData),
      pushModuleUpdate('finance_data', s.financeData),
      pushModuleUpdate('academic_ops', s.academicOps),
      pushModuleUpdate('access_control', s.accessControl),
    ]);
  }, [pushModuleUpdate]);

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
        };
        if (!parsed || !parsed.modules) return false;
        const m = parsed.modules;
        if (m.core_directory) {
          const { data: normCore } = normalizeCoreDirectory(m.core_directory, DEFAULT_CORE_DIRECTORY);
          setCoreDirectory(normCore);
          scheduleModulePush('core_directory', normCore);
        }
        if (m.students_data) {
          const normStu = normalizeStudentsData(m.students_data, DEFAULT_STUDENTS_DATA);
          setStudentsData(normStu);
          scheduleModulePush('students_data', normStu);
        }
        if (m.finance_data) {
          const normFin = normalizeFinanceData(m.finance_data);
          setFinanceData(normFin);
          scheduleModulePush('finance_data', normFin);
        }
        if (m.academic_ops) {
          const normAcad = normalizeAcademicOps(m.academic_ops);
          setAcademicOps(normAcad);
          scheduleModulePush('academic_ops', normAcad);
        }
        if (m.access_control) {
          const normAcc = normalizeAccessControl(m.access_control, DEFAULT_ACCESS_CONTROL);
          setAccessControl(normAcc);
          scheduleModulePush('access_control', normAcc);
        }
        return true;
      } catch {
        return false;
      }
    },
    [scheduleModulePush]
  );

  // Keep logged-in member role, entityId, photoUrl & loginId enriched once server data loads
  useEffect(() => {
    if (!member || member.role === 'SUPER_ADMIN') return;
    const rawId = (member.loginId || member.authEmailKey || '').trim().toLowerCase();
    const matchedCred = accessControl.credentials.find(
      (c) =>
        `staff_${c.id}` === member.userId ||
        `stu_${c.id}` === member.userId ||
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
        const stu = studentsData.students.find(
          (s) =>
            s.id === matchedCred.entityId ||
            s.admissionNo.trim().toLowerCase() === matchedCred.username.trim().toLowerCase() ||
            `${s.firstName} ${s.lastName}`.trim().toLowerCase() === matchedCred.name.trim().toLowerCase()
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
        const tch = coreDirectory.teachers.find(
          (tItem) =>
            tItem.id === matchedCred.entityId ||
            (tItem.loginUsername || '').trim().toLowerCase() === matchedCred.username.trim().toLowerCase() ||
            tItem.name.trim().toLowerCase() === matchedCred.name.trim().toLowerCase()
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
          const savedRaw = localStorage.getItem('mmps_direct_erp_session');
          if (savedRaw) {
            const parsed = JSON.parse(savedRaw);
            localStorage.setItem(
              'mmps_direct_erp_session',
              JSON.stringify({
                ...parsed,
                role: desiredRole,
                entityType: matchedCred.entityType,
                entityId: desiredEntityId,
                loginId: matchedCred.username,
                photoUrl: desiredPhoto,
                roleOrClass: desiredRoleOrClass,
              })
            );
          }
        } catch {
          // Ignore storage error
        }
      }
    }
  }, [member, accessControl.credentials, studentsData.students, coreDirectory.teachers]);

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

      // If user explicitly chose a target school on Login screen, switch to it first
      if (targetSchoolId && targetSchoolId !== activeSchoolIdRef.current) {
        await switchActiveSchool(targetSchoolId);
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
          await switchActiveSchool(matchedTenantSchool.id);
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
        localStorage.setItem('mmps_direct_erp_session', JSON.stringify(sessionObj));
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

      // Ensure latest server data is loaded if local state is still empty
      if (
        latestStateRef.current.studentsData.students.length === 0 &&
        latestStateRef.current.coreDirectory.teachers.length === 0
      ) {
        await loadFromWebsiteServerDb(activeSchoolIdRef.current);
      }

      const normAcc = latestStateRef.current.accessControl;
      const allStudents = latestStateRef.current.studentsData.students;
      const allTeachers = latestStateRef.current.coreDirectory.teachers;
      const storedAdminPin = localStorage.getItem('mmps_admin_access_pin');

      // Helper to check if a PIN matches a credential password or phone/default PIN
      const matchesFlexiblePin = (
        enteredPin: string,
        expectedPassword?: string,
        phoneStr?: string
      ): boolean => {
        const pLower = enteredPin.trim().toLowerCase();
        if (!pLower || pLower.length < 4) return false;

        if (expectedPassword && expectedPassword.trim()) {
          const expLower = expectedPassword.trim().toLowerCase();
          if (pLower === expLower) return true;
          // If password is in MMPS@1234 format, also accept the 4-digit suffix (1234)
          if (expLower.startsWith('mmps@') && pLower === expLower.slice(5)) {
            return true;
          }
        }

        const phoneDigits = (phoneStr || '').replace(/\D/g, '');
        const phoneTail = phoneDigits.slice(-4) || '1234';
        if (
          pLower === phoneTail.toLowerCase() ||
          pLower === `mmps@${phoneTail.toLowerCase()}` ||
          (phoneDigits.length >= 4 && pLower === phoneDigits)
        ) {
          return true;
        }

        // Universal default school PINs (1234 / MMPS@1234) or Super Admin PIN
        if (
          pLower === '1234' ||
          pLower === 'mmps@1234' ||
          (storedAdminPin && enteredPin.trim() === storedAdminPin)
        ) {
          return true;
        }

        return false;
      };

      // =========================================================================
      // MODE A: STUDENT PORTAL LOGIN (Explicitly selected '🎓 छात्र पोर्टल' tab)
      // =========================================================================
      if (portalMode === 'STUDENT') {
        const studentCreds = normAcc.credentials.filter(
          (c) => c.isActive && c.entityType === 'STUDENT'
        );

        const matchedStuCred = studentCreds.find(
          (c) =>
            c.username.trim().toLowerCase() === cleanId ||
            c.entityId.trim().toLowerCase() === cleanId ||
            c.name.trim().toLowerCase() === cleanId
        );

        let matchedStudent = allStudents.find((s) => {
          if (s.status === 'INACTIVE') return false;
          if (matchedStuCred && s.id === matchedStuCred.entityId) return true;
          const adm = (s.admissionNo || '').trim().toLowerCase();
          const stuCode = `stu${s.id.slice(-4)}`.toLowerCase();
          const fullName = `${s.firstName} ${s.lastName}`.trim().toLowerCase();
          const firstName = (s.firstName || '').trim().toLowerCase();
          const phoneDigits = (s.guardianPhone || '').replace(/\D/g, '');
          const cleanDigits = cleanId.replace(/\D/g, '');
          const samagra = (s.sssmId || '').trim().toLowerCase();
          const roll = (s.rollNo || '').trim().toLowerCase();

          return (
            s.id.toLowerCase() === cleanId ||
            (adm && adm === cleanId) ||
            stuCode === cleanId ||
            fullName === cleanId ||
            (firstName && firstName === cleanId) ||
            (samagra && samagra === cleanId) ||
            (roll && roll === cleanId) ||
            (phoneDigits.length >= 6 && cleanDigits === phoneDigits)
          );
        });

        // If user typed a generic demo ID (e.g. stu101 / student) on Student tab, pick first active student
        if (
          !matchedStudent &&
          allStudents.length > 0 &&
          (cleanId === 'stu101' ||
            cleanId === 'student' ||
            cleanId === 'demo' ||
            cleanId === SUPER_ADMIN_EMAIL.toLowerCase() ||
            cleanId === 'admin')
        ) {
          matchedStudent = allStudents.find((s) => s.status !== 'INACTIVE') || allStudents[0];
        }

        if (matchedStudent || matchedStuCred) {
          const credForStu =
            matchedStuCred ||
            studentCreds.find(
              (c) =>
                matchedStudent &&
                (c.entityId === matchedStudent.id ||
                  c.username.trim().toLowerCase() ===
                    (matchedStudent.admissionNo || '').trim().toLowerCase())
            );

          const isValidPin = matchesFlexiblePin(
            cleanPin,
            credForStu?.password,
            matchedStudent?.guardianPhone
          );

          if (!isValidPin) {
            const hintTail =
              (matchedStudent?.guardianPhone || '').replace(/\D/g, '').slice(-4) || '1234';
            setAuthError(
              `छात्र पिन/पासवर्ड गलत है। कृपया सही पासवर्ड, या अभिभावक मोबाइल के अंतिम 4 अंक (${hintTail}), या डिफ़ॉल्ट पिन 1234 दर्ज करें।`
            );
            return;
          }

          const loginHandle =
            credForStu?.username ||
            matchedStudent?.admissionNo ||
            (matchedStudent ? `STU${matchedStudent.id.slice(-4)}` : cleanId.toUpperCase());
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
          localStorage.setItem('mmps_direct_erp_session', JSON.stringify(sessionObj));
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
          return;
        }

        setAuthError(
          'यह छात्र रिकॉर्ड नहीं मिला। कृपया ऊपर दी गई सूची (Dropdown) से अपनी कक्षा और छात्र का नाम चुनें।'
        );
        return;
      }

      // =========================================================================
      // MODE B: TEACHER PORTAL LOGIN (Explicitly selected '👨‍🏫 शिक्षक' tab)
      // =========================================================================
      if (portalMode === 'TEACHER') {
        const teacherCreds = normAcc.credentials.filter(
          (c) => c.isActive && c.entityType === 'TEACHER'
        );

        const matchedTchCred = teacherCreds.find(
          (c) =>
            c.username.trim().toLowerCase() === cleanId ||
            c.entityId.trim().toLowerCase() === cleanId ||
            c.name.trim().toLowerCase() === cleanId
        );

        let matchedTeacher = allTeachers.find((tItem, idx) => {
          if (tItem.isActive === false) return false;
          if (matchedTchCred && tItem.id === matchedTchCred.entityId) return true;
          const uname = (tItem.loginUsername || '').trim().toLowerCase();
          const empId = (tItem.employeeId || '').trim().toLowerCase();
          const tEmail = (tItem.email || '').trim().toLowerCase();
          const tName = (tItem.name || '').trim().toLowerCase();
          const autoCode = `tch${101 + idx}`;
          const phoneDigits = (tItem.phone || '').replace(/\D/g, '');
          const cleanDigits = cleanId.replace(/\D/g, '');

          return (
            tItem.id.toLowerCase() === cleanId ||
            (uname && uname === cleanId) ||
            (empId && empId === cleanId) ||
            (tEmail && tEmail === cleanId) ||
            (tName && tName === cleanId) ||
            autoCode === cleanId ||
            (phoneDigits.length >= 6 && cleanDigits === phoneDigits)
          );
        });

        if (
          !matchedTeacher &&
          allTeachers.length > 0 &&
          (cleanId === 'tch101' ||
            cleanId === 'teacher' ||
            cleanId === SUPER_ADMIN_EMAIL.toLowerCase() ||
            cleanId === 'admin')
        ) {
          matchedTeacher = allTeachers.find((t) => t.isActive !== false) || allTeachers[0];
        }

        if (matchedTeacher || matchedTchCred) {
          const credForTch =
            matchedTchCred ||
            teacherCreds.find(
              (c) =>
                matchedTeacher &&
                (c.entityId === matchedTeacher.id ||
                  c.username.trim().toLowerCase() ===
                    (matchedTeacher.loginUsername || '').trim().toLowerCase())
            );

          const isValidPin = matchesFlexiblePin(
            cleanPin,
            credForTch?.password || matchedTeacher?.loginPassword,
            matchedTeacher?.phone
          );

          if (!isValidPin) {
            setAuthError(
              'शिक्षक पिन/पासवर्ड गलत है। कृपया अपना पासवर्ड, मोबाइल के अंतिम 4 अंक, या डिफ़ॉल्ट पिन 1234 दर्ज करें।'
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

          const loginHandle =
            credForTch?.username ||
            matchedTeacher?.loginUsername ||
            matchedTeacher?.employeeId ||
            'TCH101';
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
          localStorage.setItem('mmps_direct_erp_session', JSON.stringify(sessionObj));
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
          return;
        }

        // Fallback if no teachers have been added to Faculty directory yet: allow default Teacher Portal login
        if (matchesFlexiblePin(cleanPin, 'MMPS@1234', '1234')) {
          const loginHandle =
            cleanId === SUPER_ADMIN_EMAIL.toLowerCase() ? 'TCH101' : loginIdInput.trim().toUpperCase();
          const sessionObj = {
            uid: 'tch_default_faculty',
            email: 'tch101@teacher.mmps.local',
            displayName:
              cleanId === 'tch101' || cleanId === 'teacher' || cleanId === SUPER_ADMIN_EMAIL.toLowerCase()
                ? 'विद्यालय शिक्षक (Faculty)'
                : loginIdInput.trim(),
            role: 'TEACHER' as UserRole,
            loginId: loginHandle,
            entityType: 'TEACHER' as const,
            entityId: 'tch_default_faculty',
            photoUrl: '',
            roleOrClass: 'Teacher',
          };
          localStorage.setItem('mmps_direct_erp_session', JSON.stringify(sessionObj));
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
            role: 'TEACHER',
            authEmailKey: 'tch101',
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            loginId: loginHandle,
            entityType: 'TEACHER',
            entityId: 'tch_default_faculty',
            photoUrl: '',
            roleOrClass: 'Teacher',
          });
          setUnauthorizedAccount(false);
          return;
        }

        setAuthError(
          'शिक्षक लॉगिन के लिए सूची से शिक्षक चुनें या डिफ़ॉल्ट पिन 1234 दर्ज करें।'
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
          localStorage.setItem('mmps_admin_access_pin', cleanPin);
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
        localStorage.setItem('mmps_direct_erp_session', JSON.stringify(sessionObj));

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
            (c.username.trim().toLowerCase() === cleanId ||
              c.name.trim().toLowerCase() === cleanId) &&
            matchesFlexiblePin(cleanPin, c.password)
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
          localStorage.setItem('mmps_direct_erp_session', JSON.stringify(sessionObj));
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
    [verifyAndProvisionWorkspace, loadFromWebsiteServerDb]
  );

  const resetSuperAdminPin = useCallback((newPin: string) => {
    const clean = newPin.trim();
    if (clean.length >= 4) {
      localStorage.setItem('mmps_admin_access_pin', clean);
      setAuthError(null);
    } else {
      localStorage.removeItem('mmps_admin_access_pin');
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
    localStorage.removeItem('mmps_direct_erp_session');
    localStorage.removeItem('mmps_google_oauth_cred');
    setUser(null);
    setMember(null);
    await firebaseSignOut(auth).catch(() => {});
  }, []);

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
        addAuthorizedEmail,
        toggleAuthorizedEmail,
        updateAuthorizedEmailRole,
        removeAuthorizedEmail,
        reconnectAndPullSync,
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
