import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Play,
  Puzzle,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { Student, Teacher } from '../../types/erp';
import {
  auditStudentForUdise,
  buildUdiseAgeMatrix,
  buildUdiseClassCategoryMatrix,
  computeStudentAttendanceDays,
  computeStudentExamPercent,
  exportUdiseStudentBulkWorkbook,
  exportUdiseSummaryWorkbook,
  exportUdiseTeacherWorkbook,
  formatStudentForUdiseClipboard,
  sanitizeDigits,
  StudentUdiseAudit,
  UDISE_AGE_BUCKETS,
} from '../../lib/udiseExportUtils';
import {
  buildUdiseExtensionSyncPayload,
  clearPulledDataInUdiseExtension,
  downloadUdiseChromeExtensionZip,
  downloadUdiseSyncJson,
  pingUdiseExtension,
  pushSyncDataToUdiseExtension,
  requestPulledDataFromUdiseExtension,
  UDISE_EXTENSION_VERSION,
  UDISE_PORTAL_URL,
} from '../../lib/udiseChromeExtensionBuilder';
import {
  matchPulledRecordsToErp,
  parseUdisePortalSpreadsheetWithReport,
  sanitizePulledRecord,
  UdisePulledRecord,
} from '../../lib/udiseReverseSyncUtils';

type HubTab =
  | 'dashboard'
  | 'fill_data'
  | 'pull_to_erp'
  | 'extension'
  | 'students'
  | 'duplicates'
  | 'dcf_reports'
  | 'staff'
  | 'logs';

interface UdiseLogItem {
  id: string;
  time: string;
  action: string;
  detail: string;
  type: 'info' | 'success' | 'warning';
}

interface DuplicateGroup {
  reasonHi: string;
  reasonEn: string;
  value: string;
  students: Student[];
}

const RELIGION_OPTIONS = ['Hindu', 'Muslim', 'Christian', 'Sikh', 'Buddhist', 'Jain', 'Parsi', 'Other'];
const MINORITY_OPTIONS = ['NA (Not Applicable)', 'Muslim', 'Christian', 'Sikh', 'Buddhist', 'Jain', 'Parsi'];
const MOTHER_TONGUE_OPTIONS = ['Hindi', 'Urdu', 'Malvi', 'Gujarati', 'Marathi', 'English', 'Punjabi', 'Other'];
const MEDIUM_OPTIONS = ['Hindi', 'English', 'Urdu', 'Bilingual (Hindi/English)'];
const PREV_YEAR_STATUS_OPTIONS: Array<{
  value: NonNullable<Student['previousYearStatus']>;
  label: string;
}> = [
  { value: 'PROMOTED', label: 'Promoted / Passed' },
  { value: 'NEW_ADMISSION', label: 'New Admission (Fresh)' },
  { value: 'REPEATER', label: 'Studying in Same Class (Repeater)' },
  { value: 'NOT_STUDIED', label: 'Not Studied Previous Year' },
];
const TEACHER_APPOINTMENT_OPTIONS: Array<NonNullable<Teacher['natureOfAppointment']>> = [
  'Regular',
  'Contract',
  'Guest',
];
const TEACHER_PROF_QUAL_OPTIONS = ['B.Ed', 'D.El.Ed / B.T.C.', 'M.Ed', 'B.P.Ed', 'Diploma in Nursery', 'None'];

export const UdisePlusAutoHub: React.FC = () => {
  const {
    lang,
    activeSession,
    coreDirectory,
    studentsData,
    academicOps,
    updateStudentsData,
    updateCoreDirectory,
  } = useErp();

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const updateStudent = (studentId: string, patch: Partial<Student>) => {
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((st) => (st.id === studentId ? { ...st, ...patch } : st)),
    }));
  };

  const updateTeacher = (teacherId: string, patch: Partial<Teacher>) => {
    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((tr) => (tr.id === teacherId ? { ...tr, ...patch } : tr)),
    }));
  };

  const [activeTab, setActiveTab] = useState<HubTab>('dashboard');

  useEffect(() => {
    const validTabs: HubTab[] = [
      'dashboard',
      'fill_data',
      'pull_to_erp',
      'extension',
      'students',
      'duplicates',
      'dcf_reports',
      'staff',
      'logs',
    ];
    try {
      const raw = sessionStorage.getItem('mmps_pending_subtab');
      if (raw) {
        const parsed = JSON.parse(raw) as { tab?: string; subTab?: string };
        if (parsed.tab === 'udise_plus' && parsed.subTab && validTabs.includes(parsed.subTab as HubTab)) {
          setActiveTab(parsed.subTab as HubTab);
          sessionStorage.removeItem('mmps_pending_subtab');
        }
      }
    } catch {
      // ignore
    }
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (
        custom.detail?.tab === 'udise_plus' &&
        custom.detail?.subTab &&
        validTabs.includes(custom.detail.subTab as HubTab)
      ) {
        setActiveTab(custom.detail.subTab as HubTab);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, []);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'FILLED' | 'WITH_PEN' | 'INCOMPLETE'>('ALL');
  const [missingFieldFilter, setMissingFieldFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isAutoFilling, setIsAutoFilling] = useState<boolean>(false);

  // Extension bridge detection state
  const [extDetected, setExtDetected] = useState<boolean>(false);
  const [extVersion, setExtVersion] = useState<string>(UDISE_EXTENSION_VERSION);
  const [extSyncedCount, setExtSyncedCount] = useState<number | null>(null);

  // Declaration consent modal for "Start filling"
  const [showDeclarationModal, setShowDeclarationModal] = useState<boolean>(false);
  const [declarationChecked, setDeclarationChecked] = useState<boolean>(false);
  const [declarationConfirmed, setDeclarationConfirmed] = useState<boolean>(false);

  // Activity logs (local session history)
  const [logs, setLogs] = useState<UdiseLogItem[]>(() => {
    try {
      const saved = localStorage.getItem('mmps_udise_logs_v1');
      if (saved) return JSON.parse(saved) as UdiseLogItem[];
    } catch {
      // ignore
    }
    return [];
  });

  const appendLog = (action: string, detail: string, type: UdiseLogItem['type'] = 'info') => {
    const entry: UdiseLogItem = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      time: new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      action,
      detail,
      type,
    };
    setLogs((prev) => {
      const next = [entry, ...prev].slice(0, 40);
      try {
        localStorage.setItem('mmps_udise_logs_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // 2-Way Reverse Sync (UDISE+ -> ERP Pull) State
  const [pulledRecords, setPulledRecords] = useState<UdisePulledRecord[]>([]);
  const [pullDiagnostics, setPullDiagnostics] = useState<{
    source: 'EXCEL' | 'EXTENSION';
    totalRows: number;
    penFound: number;
    apaarFound: number;
    maskedPenCount: number;
    detectedHeaders: string[];
  } | null>(null);
  const [overwriteExisting, setOverwriteExisting] = useState<boolean>(false);
  const [markVerifiedOnMatch, setMarkVerifiedOnMatch] = useState<boolean>(true);
  const [matchByNameParentFirst, setMatchByNameParentFirst] = useState<boolean>(true);
  const [updateAdmissionNo, setUpdateAdmissionNo] = useState<boolean>(true);
  const [protectClass678, setProtectClass678] = useState<boolean>(true);
  const [pullClassFilter, setPullClassFilter] = useState<string>('ALL');
  const [isParsingPullFile, setIsParsingPullFile] = useState<boolean>(false);

  // Listen for Chrome Extension presence, sync acknowledgements & 2-Way Pulled records
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.source !== window || !ev.data || typeof ev.data !== 'object') return;
      if (ev.data.type === 'MMPS_UDISE_EXT_READY') {
        setExtDetected(true);
        if (ev.data.version) setExtVersion(String(ev.data.version));
      }
      if (ev.data.type === 'MMPS_UDISE_SYNC_ACK') {
        setExtDetected(true);
        const cnt = Number(ev.data.count || 0);
        setExtSyncedCount(cnt);
        showToast(
          lang === 'hi'
            ? `${cnt} छात्रों व स्टाफ का डेटा Chrome Extension में सिंक हो गया!`
            : `Synced ${cnt} students & staff to Chrome Extension!`
        );
      }
      if (ev.data.type === 'MMPS_UDISE_PULLED_DATA') {
        const rawRecs = Array.isArray(ev.data.records) ? (ev.data.records as UdisePulledRecord[]) : [];
        const recs = rawRecs.map((r) => sanitizePulledRecord(r));
        const penFound = recs.filter((r) => /^\d{11}$/.test(String(r.penNumber || '').trim())).length;
        const apaarFound = recs.filter((r) => /^\d{12}$/.test(String(r.apaarId || '').trim())).length;
        setPulledRecords(recs);
        setPullDiagnostics(
          recs.length > 0
            ? {
                source: 'EXTENSION',
                totalRows: recs.length,
                penFound,
                apaarFound,
                maskedPenCount: 0,
                detectedHeaders: [],
              }
            : null
        );
        if (recs.length > 0) {
          showToast(
            lang === 'hi'
              ? `UDISE+ Extension से ${recs.length} छात्र प्राप्त हुए (${penFound} PEN • ${apaarFound} APAAR)! नीचे जाँचकर Apply करें।`
              : `Pulled ${recs.length} student(s) from Extension (${penFound} PEN • ${apaarFound} APAAR)! Review and Apply below.`
          );
        } else {
          showToast(
            lang === 'hi'
              ? 'एक्सटेंशन में अभी कोई कैप्चर डेटा नहीं है — पहले UDISE+ पोर्टल पर "Pull PEN & Data" बटन दबाएँ।'
              : 'No captured UDISE+ records in extension yet — click "Pull PEN & Data" on sdms.udiseplus.gov.in first.'
          );
        }
      }
    };
    window.addEventListener('message', onMessage);
    pingUdiseExtension();
    const timer = window.setTimeout(() => pingUdiseExtension(), 1000);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(timer);
    };
  }, [lang]);

  // Student Quick Inline Editor Modal
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editForm, setEditForm] = useState<{
    penNumber: string;
    apaarId: string;
    aadharNo: string;
    sssmId: string;
    dob: string;
    gender: string;
    caste: string;
    fatherName: string;
    motherName: string;
    guardianPhone: string;
    religion: string;
    minorityGroup: string;
    motherTongue: string;
    mediumOfInstruction: string;
    isBpl: boolean;
    isCwsn: boolean;
    cwsnType: string;
    isRteStudent: boolean;
    previousYearStatus: NonNullable<Student['previousYearStatus']>;
    previousYearAttendanceDays: string;
    previousYearPercent: string;
    udiseVerified: boolean;
  } | null>(null);

  // Teacher inline editor state
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [teacherDraft, setTeacherDraft] = useState<{
    udiseTeacherCode: string;
    gender: string;
    socialCategory: string;
    natureOfAppointment: NonNullable<Teacher['natureOfAppointment']>;
    professionalQualification: string;
    qualification: string;
    aadharNo: string;
  } | null>(null);

  const settings = coreDirectory.settings;

  const activeStudents = useMemo(
    () => studentsData.students.filter((s) => s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE'),
    [studentsData.students]
  );

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    coreDirectory.classes.forEach((c) => c.name && set.add(c.name));
    activeStudents.forEach((s) => s.className && set.add(s.className));
    return Array.from(set);
  }, [coreDirectory.classes, activeStudents]);

  const attendanceByStudent = useMemo(() => {
    const map = new Map<string, number>();
    activeStudents.forEach((s) => {
      map.set(s.id, computeStudentAttendanceDays(s.id, academicOps.studentAttendance));
    });
    return map;
  }, [activeStudents, academicOps.studentAttendance]);

  const examPctByStudent = useMemo(() => {
    const map = new Map<string, number>();
    activeStudents.forEach((s) => {
      const pct = computeStudentExamPercent(s.id, academicOps.examMarks);
      if (pct !== null) map.set(s.id, pct);
    });
    return map;
  }, [activeStudents, academicOps.examMarks]);

  const auditedAll = useMemo<StudentUdiseAudit[]>(
    () =>
      activeStudents.map((s) =>
        auditStudentForUdise(s, attendanceByStudent, examPctByStudent, activeSession)
      ),
    [activeStudents, attendanceByStudent, examPctByStudent, activeSession]
  );

  // Duplicate detection engine (Admission No, Aadhaar, Samagra ID, PEN)
  const duplicateGroups = useMemo<DuplicateGroup[]>(() => {
    const groups: DuplicateGroup[] = [];
    const checkMap = (
      reasonHi: string,
      reasonEn: string,
      extractor: (s: Student) => string
    ) => {
      const map = new Map<string, Student[]>();
      activeStudents.forEach((s) => {
        const key = extractor(s);
        if (!key) return;
        const arr = map.get(key) || [];
        arr.push(s);
        map.set(key, arr);
      });
      map.forEach((list, value) => {
        if (list.length > 1) {
          groups.push({ reasonHi, reasonEn, value, students: list });
        }
      });
    };

    checkMap('समान दाखिल-खारिज संख्या (Admission No.)', 'Same Admission Number', (s) =>
      (s.admissionNo || '').trim().toUpperCase()
    );
    checkMap('समान आधार नंबर (Aadhaar)', 'Same Aadhaar Number', (s) => {
      const d = sanitizeDigits(s.aadharNo);
      return d.length === 12 ? d : '';
    });
    checkMap('समान समग्र आईडी (Samagra ID)', 'Same Samagra ID', (s) => {
      const d = sanitizeDigits(s.sssmId);
      return d.length === 9 ? d : '';
    });
    checkMap('समान UDISE PEN नंबर', 'Same UDISE PEN', (s) => {
      const d = sanitizeDigits(s.penNumber);
      return d.length === 11 ? d : '';
    });

    return groups;
  }, [activeStudents]);

  // Dashboard At-a-Glance & 6-card metrics (exact mirror of video dashboard!)
  const metrics = useMemo(() => {
    const total = auditedAll.length;
    const filled = auditedAll.filter((a) => Boolean(a.student.udiseVerified)).length;
    const pending = Math.max(0, total - filled);
    const withPen = auditedAll.filter((a) => a.hasValidPen).length;
    const withApaar = auditedAll.filter((a) => a.hasValidApaar).length;
    const gpReady = auditedAll.filter(
      (a) =>
        !a.missingKeys.includes('name') &&
        !a.missingKeys.includes('dob') &&
        !a.missingKeys.includes('gender') &&
        !a.missingKeys.includes('fatherName') &&
        !a.missingKeys.includes('motherName') &&
        !a.missingKeys.includes('caste')
    ).length;
    const epReady = auditedAll.filter(
      (a) => Boolean((a.student.admissionNo || '').trim()) && Boolean((a.student.className || '').trim())
    ).length;
    const fpReady = auditedAll.filter(
      (a) => Boolean(a.student.mediumOfInstruction) && Boolean(a.student.motherTongue)
    ).length;

    const errors = auditedAll.filter((a) => a.status === 'INCOMPLETE').length;
    const mismatched = auditedAll.filter(
      (a) =>
        (Boolean(a.student.aadharNo) && !a.hasValidAadhar) ||
        (Boolean(a.student.penNumber) && !a.hasValidPen) ||
        (Boolean(a.student.sssmId) && !a.hasValidSamagra)
    ).length;

    // Missing field breakdown for "Data to complete in the ERP" panel
    const missingCounts = {
      dob: auditedAll.filter((a) => a.missingKeys.includes('dob')).length,
      gender: auditedAll.filter((a) => a.missingKeys.includes('gender')).length,
      motherName: auditedAll.filter((a) => a.missingKeys.includes('motherName')).length,
      fatherName: auditedAll.filter((a) => a.missingKeys.includes('fatherName')).length,
      aadhar: auditedAll.filter((a) => a.missingKeys.includes('aadhar')).length,
      caste: auditedAll.filter((a) => a.missingKeys.includes('caste')).length,
      admissionNo: activeStudents.filter((s) => !(s.admissionNo || '').trim()).length,
      pen: auditedAll.filter((a) => !a.hasValidPen).length,
      apaar: auditedAll.filter((a) => !a.hasValidApaar).length,
      mobile: auditedAll.filter((a) => a.missingKeys.includes('mobile')).length,
    };

    const filledPct = total > 0 ? Math.round((filled / total) * 100) : 0;

    return {
      total,
      filled,
      pending,
      withPen,
      withApaar,
      gpReady,
      epReady,
      fpReady,
      errors,
      mismatched,
      duplicatesCount: duplicateGroups.length,
      filledPct,
      missingCounts,
    };
  }, [auditedAll, activeStudents, duplicateGroups.length]);

  const filteredAudits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return auditedAll.filter((a) => {
      if (classFilter !== 'ALL' && a.student.className !== classFilter) return false;
      if (statusFilter === 'PENDING' && a.student.udiseVerified) return false;
      if (statusFilter === 'FILLED' && !a.student.udiseVerified) return false;
      if (statusFilter === 'WITH_PEN' && !a.hasValidPen) return false;
      if (statusFilter === 'INCOMPLETE' && a.status !== 'INCOMPLETE') return false;
      if (missingFieldFilter !== 'ALL') {
        if (missingFieldFilter === 'admissionNo') {
          if ((a.student.admissionNo || '').trim()) return false;
        } else if (!a.missingKeys.includes(missingFieldFilter)) {
          return false;
        }
      }
      if (!q) return true;
      const hay = `${a.fullName} ${a.student.admissionNo} ${a.student.fatherName} ${a.student.motherName} ${a.student.aadharNo} ${a.student.sssmId} ${a.student.penNumber || ''} ${a.student.apaarId || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [auditedAll, classFilter, statusFilter, missingFieldFilter, searchQuery]);

  const classCategoryMatrix = useMemo(
    () => buildUdiseClassCategoryMatrix(activeStudents, coreDirectory.classes),
    [activeStudents, coreDirectory.classes]
  );

  const ageMatrix = useMemo(
    () => buildUdiseAgeMatrix(activeStudents, coreDirectory.classes, activeSession),
    [activeStudents, coreDirectory.classes, activeSession]
  );

  const buildPayload = () =>
    buildUdiseExtensionSyncPayload({
      students: studentsData.students,
      teachers: coreDirectory.teachers,
      settings,
      session: activeSession,
      attendance: academicOps.studentAttendance,
      examMarks: academicOps.examMarks,
    });

  // Sync live ERP data straight into installed Chrome Extension
  const handleSyncToExtension = () => {
    const payload = buildPayload();
    pushSyncDataToUdiseExtension(payload);
    appendLog(
      lang === 'hi' ? 'Extension में डेटा सिंक' : 'Synced Data to Extension',
      `${payload.students.length} students & ${payload.staff.length} staff`,
      'success'
    );
    if (!extDetected) {
      showToast(
        lang === 'hi'
          ? 'डेटा तैयार है! यदि एक्सटेंशन अभी इंस्टॉल नहीं है तो "Download Extension" टैब से इंस्टॉल करें।'
          : 'Sync signal sent! If extension is not installed yet, install it from the Download Extension tab.'
      );
    }
  };

  // Download Chrome Extension ZIP
  const handleDownloadExtensionZip = () => {
    downloadUdiseChromeExtensionZip();
    appendLog(
      lang === 'hi' ? 'Chrome Extension डाउनलोड' : 'Downloaded Chrome Extension',
      `MMPS_UDISE_Plus_AutoFill_Extension_v${UDISE_EXTENSION_VERSION}.zip`,
      'success'
    );
    showToast(
      lang === 'hi'
        ? 'Chrome Extension ZIP डाउनलोड हो गई! इसे Unzip करके chrome://extensions में Load करें।'
        : 'Chrome Extension ZIP downloaded! Extract and load in chrome://extensions.'
    );
  };

  // Download JSON backup for Extension offline import
  const handleDownloadSyncJson = () => {
    const payload = buildPayload();
    downloadUdiseSyncJson(payload);
    appendLog(
      lang === 'hi' ? 'UDISE+ JSON एक्सपोर्ट' : 'Exported UDISE+ Sync JSON',
      `${payload.students.length} students, ${payload.staff.length} staff`,
      'info'
    );
    showToast(
      lang === 'hi'
        ? 'UDISE+ Auto-Fill JSON फ़ाइल डाउनलोड हो गई!'
        : 'UDISE+ Auto-Fill JSON file downloaded!'
    );
  };

  // 1-Click Smart Auto-Fill Defaults for all students (single atomic bulk write)
  const handleSmartAutoFillDefaults = () => {
    if (activeStudents.length === 0) return;
    setIsAutoFilling(true);
    const patchById = new Map<string, Partial<Student>>();

    activeStudents.forEach((student) => {
      const updates: Partial<Student> = {};
      if (!student.religion) {
        const c = `${student.caste || ''} ${student.firstName || ''} ${student.lastName || ''}`.toLowerCase();
        updates.religion =
          c.includes('muslim') ||
          c.includes('khan') ||
          c.includes('sheikh') ||
          c.includes('ansari') ||
          c.includes('mansuri') ||
          c.includes('patel')
            ? c.includes('muslim') || c.includes('khan') || c.includes('sheikh') || c.includes('ansari') || c.includes('mansuri')
              ? 'Muslim'
              : 'Hindu'
            : 'Hindu';
      }
      if (!student.minorityGroup) {
        const rel = (updates.religion || student.religion || '').toLowerCase();
        updates.minorityGroup = rel.includes('muslim') ? 'Muslim' : 'NA (Not Applicable)';
      }
      if (!student.motherTongue) updates.motherTongue = 'Hindi';
      if (!student.mediumOfInstruction) updates.mediumOfInstruction = 'Hindi';
      if (!student.previousYearStatus) updates.previousYearStatus = 'PROMOTED';
      if (student.isBpl === undefined) updates.isBpl = false;
      if (student.isCwsn === undefined) {
        updates.isCwsn = false;
        updates.cwsnType = 'Not Applicable';
      }
      if (student.isRteStudent === undefined) {
        updates.isRteStudent = student.concessionPercent === 100;
      }
      const days = attendanceByStudent.get(student.id) || 0;
      if (student.previousYearAttendanceDays === undefined && days > 0) {
        updates.previousYearAttendanceDays = days;
      }
      const pct = examPctByStudent.get(student.id);
      if (student.previousYearPercent === undefined && pct !== undefined) {
        updates.previousYearPercent = pct;
      }

      if (Object.keys(updates).length > 0) {
        patchById.set(student.id, updates);
      }
    });

    const updatedCount = patchById.size;
    if (updatedCount > 0) {
      updateStudentsData((prev) => ({
        ...prev,
        students: prev.students.map((st) => {
          const patch = patchById.get(st.id);
          return patch ? { ...st, ...patch } : st;
        }),
      }));
    }

    setIsAutoFilling(false);
    appendLog(
      lang === 'hi' ? 'स्मार्ट ऑटो-फिल पूर्ण' : 'Smart Auto-Fill Completed',
      `${updatedCount} students auto-populated with GP/EP/FP defaults`,
      'success'
    );
    showToast(
      lang === 'hi'
        ? `${updatedCount} छात्रों का UDISE+ डेटा (भाषा, माध्यम, उपस्थिति व परिणाम) ऑटो-फिल हो गया!`
        : `Auto-filled UDISE+ defaults for ${updatedCount} students!`
    );
  };

  // Export 3-sheet SDMS Bulk Excel
  const handleExportSdmsBulk = () => {
    const targetAudits =
      classFilter === 'ALL'
        ? auditedAll
        : auditedAll.filter((a) => a.student.className === classFilter);

    exportUdiseStudentBulkWorkbook({
      audits: targetAudits,
      settings,
      academicSession: activeSession,
      routes: coreDirectory.transportRoutes,
      studentRouteMap: studentsData.studentRouteMap,
    });
    appendLog(
      lang === 'hi' ? 'SDMS 3-शीट बल्क Excel डाउनलोड' : 'Exported SDMS 3-Sheet Bulk Excel',
      `${targetAudits.length} students (GP + EP + FP)`,
      'success'
    );
    showToast(
      lang === 'hi'
        ? `UDISE+ SDMS 3-शीट बल्क Excel (${targetAudits.length} छात्र) डाउनलोड हो गई!`
        : `Downloaded UDISE+ SDMS 3-Sheet Bulk Excel (${targetAudits.length} students)!`
    );
  };

  const handleExportTeacherExcel = () => {
    exportUdiseTeacherWorkbook({
      teachers: coreDirectory.teachers,
      settings,
      academicSession: activeSession,
    });
    appendLog(
      lang === 'hi' ? 'टीचर प्रोफाइल Excel डाउनलोड' : 'Exported Teacher Profile Excel',
      `${coreDirectory.teachers.length} teachers`,
      'success'
    );
    showToast(
      lang === 'hi'
        ? `UDISE+ टीचर प्रोफाइल Excel (${coreDirectory.teachers.length} शिक्षक) डाउनलोड हो गई!`
        : `Downloaded UDISE+ Teacher Profile Excel (${coreDirectory.teachers.length} staff)!`
    );
  };

  const handleExportSummaryDcf = () => {
    exportUdiseSummaryWorkbook({
      settings,
      academicSession: activeSession,
      classMatrix: classCategoryMatrix,
      ageMatrix,
      audits: auditedAll,
    });
    appendLog(
      lang === 'hi' ? 'DCF सारांश व आयुवार Excel डाउनलोड' : 'Exported DCF & Age-Wise Summary Excel',
      `Session ${activeSession}`,
      'info'
    );
    showToast(
      lang === 'hi'
        ? 'UDISE+ कक्षावार, आयुवार व ऑडिट सारांश Excel डाउनलोड हो गई!'
        : 'Downloaded UDISE+ DCF Class, Age & Audit Summary Excel!'
    );
  };

  const handleCopyStudent = (audit: StudentUdiseAudit) => {
    const text = formatStudentForUdiseClipboard(audit, settings, activeSession);
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(audit.student.id);
      showToast(
        lang === 'hi'
          ? `${audit.fullName} का UDISE+ डेटा कॉपी हो गया — पोर्टल पर पेस्ट करें।`
          : `Copied ${audit.fullName}'s UDISE+ profile to clipboard!`
      );
      window.setTimeout(() => setCopiedId((prev) => (prev === audit.student.id ? null : prev)), 2200);
    });
  };

  const openStudentEditor = (s: Student) => {
    setEditingStudent(s);
    setEditForm({
      penNumber: s.penNumber || '',
      apaarId: s.apaarId || '',
      aadharNo: s.aadharNo || '',
      sssmId: s.sssmId || '',
      dob: s.dob || '',
      gender: s.gender || 'Male',
      caste: s.caste || 'OBC',
      fatherName: s.fatherName || '',
      motherName: s.motherName || '',
      guardianPhone: s.guardianPhone || '',
      religion: s.religion || 'Hindu',
      minorityGroup: s.minorityGroup || 'NA (Not Applicable)',
      motherTongue: s.motherTongue || 'Hindi',
      mediumOfInstruction: s.mediumOfInstruction || 'Hindi',
      isBpl: Boolean(s.isBpl),
      isCwsn: Boolean(s.isCwsn),
      cwsnType: s.cwsnType || 'Not Applicable',
      isRteStudent: Boolean(s.isRteStudent || s.concessionPercent === 100),
      previousYearStatus: s.previousYearStatus || 'PROMOTED',
      previousYearAttendanceDays:
        s.previousYearAttendanceDays !== undefined
          ? String(s.previousYearAttendanceDays)
          : String(attendanceByStudent.get(s.id) || ''),
      previousYearPercent:
        s.previousYearPercent !== undefined
          ? String(s.previousYearPercent)
          : examPctByStudent.get(s.id) !== undefined
          ? String(examPctByStudent.get(s.id))
          : '',
      udiseVerified: Boolean(s.udiseVerified),
    });
  };

  const saveStudentEditor = () => {
    if (!editingStudent || !editForm) return;
    updateStudent(editingStudent.id, {
      penNumber: sanitizeDigits(editForm.penNumber, 11),
      apaarId: sanitizeDigits(editForm.apaarId, 12),
      aadharNo: sanitizeDigits(editForm.aadharNo, 12),
      sssmId: sanitizeDigits(editForm.sssmId, 9),
      dob: editForm.dob.trim(),
      gender: editForm.gender,
      caste: editForm.caste,
      fatherName: editForm.fatherName.trim(),
      motherName: editForm.motherName.trim(),
      guardianPhone: sanitizeDigits(editForm.guardianPhone, 10),
      religion: editForm.religion,
      minorityGroup: editForm.minorityGroup,
      motherTongue: editForm.motherTongue,
      mediumOfInstruction: editForm.mediumOfInstruction,
      isBpl: editForm.isBpl,
      isCwsn: editForm.isCwsn,
      cwsnType: editForm.isCwsn ? editForm.cwsnType || 'Other' : 'Not Applicable',
      isRteStudent: editForm.isRteStudent,
      previousYearStatus: editForm.previousYearStatus,
      previousYearAttendanceDays: editForm.previousYearAttendanceDays
        ? Number(editForm.previousYearAttendanceDays)
        : undefined,
      previousYearPercent: editForm.previousYearPercent ? Number(editForm.previousYearPercent) : undefined,
      udiseVerified: editForm.udiseVerified,
    });
    appendLog(
      lang === 'hi' ? 'छात्र UDISE+ प्रोफाइल अपडेट' : 'Updated Student UDISE+ Profile',
      `${editingStudent.firstName} ${editingStudent.lastName} (${editingStudent.admissionNo})`,
      'success'
    );
    showToast(
      lang === 'hi'
        ? `${editingStudent.firstName} का UDISE+ डेटा सेव हो गया!`
        : `Saved UDISE+ profile for ${editingStudent.firstName}!`
    );
    setEditingStudent(null);
    setEditForm(null);
  };

  const toggleStudentVerified = (s: Student) => {
    const nextVal = !s.udiseVerified;
    updateStudent(s.id, { udiseVerified: nextVal });
    appendLog(
      nextVal
        ? lang === 'hi'
          ? 'UDISE+ पूर्ण चिह्नित'
          : 'Marked Filled on UDISE+'
        : lang === 'hi'
        ? 'UDISE+ पेंडिंग किया गया'
        : 'Marked Pending',
      `${s.firstName} ${s.lastName} (${s.admissionNo})`,
      nextVal ? 'success' : 'warning'
    );
  };

  const startEditTeacher = (t: Teacher) => {
    setEditingTeacherId(t.id);
    setTeacherDraft({
      udiseTeacherCode: t.udiseTeacherCode || t.employeeId || '',
      gender: t.gender || 'Male',
      socialCategory: t.socialCategory || 'OBC',
      natureOfAppointment: t.natureOfAppointment || 'Regular',
      professionalQualification: t.professionalQualification || 'B.Ed',
      qualification: t.qualification || '',
      aadharNo: t.aadharNo || '',
    });
  };

  const saveEditTeacher = (teacherId: string) => {
    if (!teacherDraft) return;
    updateTeacher(teacherId, {
      udiseTeacherCode: teacherDraft.udiseTeacherCode.trim(),
      gender: teacherDraft.gender,
      socialCategory: teacherDraft.socialCategory,
      natureOfAppointment: teacherDraft.natureOfAppointment,
      professionalQualification: teacherDraft.professionalQualification,
      qualification: teacherDraft.qualification.trim(),
      aadharNo: sanitizeDigits(teacherDraft.aadharNo, 12),
    });
    showToast(lang === 'hi' ? 'शिक्षक का UDISE+ डेटा सेव हो गया!' : 'Teacher UDISE+ profile saved!');
    setEditingTeacherId(null);
    setTeacherDraft(null);
  };

  const jumpToMissingField = (fieldKey: string) => {
    setStatusFilter('ALL');
    setMissingFieldFilter(fieldKey);
    setActiveTab('students');
  };

  // Compute 2-Way Reverse Sync matches (UDISE+ -> ERP)
  const reverseMatchesAll = useMemo(
    () =>
      matchPulledRecordsToErp(pulledRecords, studentsData.students, {
        overwriteExisting,
        markVerifiedOnMatch,
        matchByNameParentFirst,
        updateAdmissionNo,
        protectedClassesForAdmNo: protectClass678 ? ['Class 6', 'Class 7', 'Class 8'] : [],
      }),
    [
      pulledRecords,
      studentsData.students,
      overwriteExisting,
      markVerifiedOnMatch,
      matchByNameParentFirst,
      updateAdmissionNo,
      protectClass678,
    ]
  );

  const reverseMatches = useMemo(() => {
    if (pullClassFilter === 'ALL') return reverseMatchesAll;
    return reverseMatchesAll.filter(
      (m) =>
        m.matchedStudent?.className === pullClassFilter ||
        (!m.matchedStudent && (m.pulled.className || '').toLowerCase().includes(pullClassFilter.toLowerCase()))
    );
  }, [reverseMatchesAll, pullClassFilter]);

  const reverseSummary = useMemo(() => {
    const matched = reverseMatches.filter((m) => m.matchedStudent !== null);
    const actionable = matched.filter((m) => m.changedFieldLabels.length > 0);
    const penUpdates = actionable.filter((m) => Boolean(m.patch.penNumber)).length;
    const apaarUpdates = actionable.filter((m) => Boolean(m.patch.apaarId)).length;
    const admNoUpdates = actionable.filter((m) => Boolean(m.patch.admissionNo)).length;
    return {
      total: reverseMatches.length,
      matchedCount: matched.length,
      actionableCount: actionable.length,
      unmatchedCount: reverseMatches.length - matched.length,
      penUpdates,
      apaarUpdates,
      admNoUpdates,
    };
  }, [reverseMatches]);

  const handleUploadUdiseExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsParsingPullFile(true);
    try {
      const report = await parseUdisePortalSpreadsheetWithReport(file, {
        schoolUdiseCode: coreDirectory.settings.uDiseCode,
      });
      setPulledRecords(report.records);
      setPullDiagnostics({
        source: 'EXCEL',
        totalRows: report.records.length,
        penFound: report.penCount,
        apaarFound: report.apaarCount,
        maskedPenCount: report.maskedPenCount,
        detectedHeaders: report.detectedHeaders,
      });
      setPullClassFilter('ALL');
      appendLog(
        lang === 'hi' ? 'UDISE+ Excel फ़ाइल पढ़ी गई' : 'Parsed UDISE+ Portal Spreadsheet',
        `${file.name} (${report.records.length} rows, ${report.penCount} PEN, ${report.apaarCount} APAAR)`,
        report.penCount > 0 ? 'success' : 'warning'
      );
      showToast(
        lang === 'hi'
          ? `${file.name} से ${report.records.length} छात्र लोड हुए (${report.penCount} PEN • ${report.apaarCount} APAAR) — नीचे प्रीव्यू देखें!`
          : `Loaded ${report.records.length} rows from ${file.name} (${report.penCount} PEN • ${report.apaarCount} APAAR) — preview below!`
      );
    } catch {
      showToast(
        lang === 'hi'
          ? 'फ़ाइल पढ़ने में त्रुटि आई — कृपया सही Excel (.xlsx/.xls) या CSV फ़ाइल चुनें।'
          : 'Could not read spreadsheet. Please select a valid .xlsx, .xls, or .csv file.'
      );
    } finally {
      setIsParsingPullFile(false);
    }
  };

  const handleApplyReverseSyncToErp = () => {
    const actionable = reverseMatches.filter(
      (m) => m.matchedStudent !== null && Object.keys(m.patch).length > 0
    );
    if (actionable.length === 0) return;

    const patchById = new Map<string, Partial<Student>>();
    actionable.forEach((m) => {
      if (m.matchedStudent) {
        patchById.set(m.matchedStudent.id, m.patch);
      }
    });

    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((st) => {
        const patch = patchById.get(st.id);
        return patch ? { ...st, ...patch } : st;
      }),
    }));

    if (pullClassFilter === 'ALL') {
      clearPulledDataInUdiseExtension();
      setPulledRecords([]);
      setPullDiagnostics(null);
    }
    appendLog(
      lang === 'hi' ? 'UDISE+ → ERP 2-Way सिंक पूर्ण' : 'Applied UDISE+ → ERP 2-Way Pull',
      `Updated ${actionable.length} students (${reverseSummary.admNoUpdates} Adm No., ${reverseSummary.penUpdates} PEN, ${reverseSummary.apaarUpdates} APAAR)`,
      'success'
    );
    showToast(
      lang === 'hi'
        ? `शानदार! ${actionable.length} छात्रों का डेटा (${reverseSummary.admNoUpdates} Admission No., ${reverseSummary.penUpdates} PEN, ${reverseSummary.apaarUpdates} APAAR) आपके ERP में सेव हो गया!`
        : `Success! Updated ${actionable.length} ERP students (${reverseSummary.admNoUpdates} Adm No., ${reverseSummary.penUpdates} PEN, ${reverseSummary.apaarUpdates} APAAR)!`
    );
  };

  // Ring geometry for circular progress gauge
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (metrics.filledPct / 100) * ringCircumference;

  const navItems: Array<{ id: HubTab; labelHi: string; labelEn: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'dashboard', labelHi: 'डैशबोर्ड', labelEn: 'Dashboard', icon: LayoutDashboard },
    { id: 'fill_data', labelHi: 'ERP → UDISE+ भरें', labelEn: 'Fill Data', icon: Play },
    {
      id: 'pull_to_erp',
      labelHi: 'UDISE+ → ERP (2-Way Pull)',
      labelEn: 'UDISE+ → ERP Pull',
      icon: ArrowLeftRight,
      badge: reverseSummary.actionableCount,
    },
    { id: 'extension', labelHi: 'एक्सटेंशन डाउनलोड', labelEn: 'Download Extension', icon: Puzzle },
    { id: 'students', labelHi: 'छात्र स्थिति व एडिट', labelEn: 'Student Status', icon: UserCheck, badge: metrics.pending },
    { id: 'duplicates', labelHi: 'डुप्लिकेट जाँच', labelEn: 'Duplicates Check', icon: Copy, badge: metrics.duplicatesCount },
    { id: 'dcf_reports', labelHi: 'DCF रिपोर्ट व Excel', labelEn: 'Reconciliation & DCF', icon: FileSpreadsheet },
    { id: 'staff', labelHi: 'स्टाफ / शिक्षक', labelEn: 'Staff', icon: Users, badge: coreDirectory.teachers.length },
    { id: 'logs', labelHi: 'लॉग्स', labelEn: 'Logs', icon: History },
  ];

  const erpDataChecklist: Array<{ key: string; labelHi: string; labelEn: string; missing: number }> = [
    { key: 'dob', labelHi: 'जन्म तिथि (Date of Birth)', labelEn: 'Date of birth', missing: metrics.missingCounts.dob },
    { key: 'gender', labelHi: 'लिंग (Gender)', labelEn: 'Gender', missing: metrics.missingCounts.gender },
    { key: 'motherName', labelHi: 'माता का नाम (Mother\'s name)', labelEn: "Mother's name", missing: metrics.missingCounts.motherName },
    { key: 'fatherName', labelHi: 'पिता का नाम (Father\'s name)', labelEn: "Father's name", missing: metrics.missingCounts.fatherName },
    { key: 'aadhar', labelHi: 'आधार संख्या (Aadhaar)', labelEn: 'Aadhaar', missing: metrics.missingCounts.aadhar },
    { key: 'caste', labelHi: 'जाति वर्ग (Social category)', labelEn: 'Social category', missing: metrics.missingCounts.caste },
    { key: 'admissionNo', labelHi: 'दाखिल-खारिज क्र. (Admission no.)', labelEn: 'Admission number', missing: metrics.missingCounts.admissionNo },
    { key: 'pen', labelHi: 'UDISE PEN (11 अंक)', labelEn: 'PEN Number (11-digit)', missing: metrics.missingCounts.pen },
    { key: 'apaar', labelHi: 'APAAR ID (12 अंक)', labelEn: 'APAAR ID (12-digit)', missing: metrics.missingCounts.apaar },
    { key: 'mobile', labelHi: 'मोबाइल नंबर (Mobile)', labelEn: 'Guardian mobile', missing: metrics.missingCounts.mobile },
  ];

  return (
    <div className="space-y-4">
      {toastMsg && (
        <div className="bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-extrabold shadow-md flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="p-0.5 rounded hover:bg-white/15 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {/* Top UDISE+ Brand Header Bar (matching clean video layout) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-900 to-blue-700 text-white flex items-center justify-center font-black text-base shadow-sm shrink-0">
              UD
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900">UDISE+</h1>
                <span className="text-xs font-semibold text-slate-500 border-l border-slate-300 pl-2">
                  Unified District Information System for Education Plus
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-0.5">
                <span className="font-semibold text-slate-700">
                  UDISE Code: <span className="font-mono text-indigo-700">{settings.uDiseCode || '23240100101'}</span>
                </span>
                <span>•</span>
                <span>{lang === 'hi' ? `सत्र: ${activeSession}` : `Session: ${activeSession}`}</span>
                <span>•</span>
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    extDetected ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${extDetected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  {extDetected
                    ? lang === 'hi'
                      ? `Chrome Extension जुड़ा है (v${extVersion})`
                      : `Extension found in this browser (v${extVersion})`
                    : lang === 'hi'
                    ? 'Chrome Extension इंस्टॉल नहीं है'
                    : 'Extension not detected yet'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportSdmsBulk}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? '3-शीट बल्क Excel' : 'SDMS 3-Sheet Excel'}</span>
            </button>
            <a
              href={UDISE_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold shadow-xs"
            >
              <span>{lang === 'hi' ? 'Open UDISE+' : 'Open UDISE+'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Sub-Navigation Bar */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    : 'text-slate-600 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? tab.labelHi : tab.labelEn}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold ${
                      tab.id === 'duplicates'
                        ? 'bg-rose-100 text-rose-700'
                        : active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: EXECUTIVE DASHBOARD (Matching Video Layout!)               */}
      {/* ================================================================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          {/* Top Split: Hero "At A Glance" Indigo Card + Notice Board */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Hero Indigo Card */}
            <div className="lg:col-span-8 bg-gradient-to-br from-[#131F4E] via-[#1C2F70] to-[#27408B] text-white rounded-2xl p-5 sm:p-6 shadow-md border border-indigo-900/60">
              <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                {/* Circular Progress Ring */}
                <div className="relative w-28 h-28 shrink-0 mx-auto sm:mx-0">
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 110 110">
                    <circle
                      cx="55"
                      cy="55"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth="9"
                    />
                    <circle
                      cx="55"
                      cy="55"
                      r={ringRadius}
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-700"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-black font-mono tabular-nums">{metrics.filledPct}%</span>
                    <span className="text-[10px] font-bold text-indigo-200 uppercase">
                      {lang === 'hi' ? 'पूर्ण' : 'filled'}
                    </span>
                  </div>
                </div>

                {/* Right Stats + GP / EP / FP Bars + CTA Buttons */}
                <div className="flex-1 space-y-3">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-200">
                      {lang === 'hi' ? 'एक नज़र में (AT A GLANCE)' : 'AT A GLANCE'}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black mt-0.5 tabular-nums">
                      {metrics.filled} of {metrics.total}{' '}
                      <span className="text-indigo-200 font-bold text-base sm:text-lg">
                        {lang === 'hi' ? 'छात्र UDISE+ पर सत्यापित' : 'students on UDISE+'}
                      </span>
                    </h2>
                  </div>

                  {/* GP / EP / FP Profile Bars */}
                  <div className="space-y-2">
                    {[
                      {
                        label: lang === 'hi' ? 'General Profile (GP — सामान्य प्रोफाइल)' : 'General Profile (GP)',
                        done: metrics.gpReady,
                        total: metrics.total,
                        color: 'bg-sky-400',
                      },
                      {
                        label: lang === 'hi' ? 'Enrolment Profile (EP — नामांकन प्रोफाइल)' : 'Enrolment Profile (EP)',
                        done: metrics.epReady,
                        total: metrics.total,
                        color: 'bg-emerald-400',
                      },
                      {
                        label: lang === 'hi' ? 'Facility Profile (FP — सुविधा प्रोफाइल)' : 'Facility Profile (FP)',
                        done: metrics.fpReady,
                        total: metrics.total,
                        color: 'bg-amber-400',
                      },
                    ].map((bar) => {
                      const pct = bar.total > 0 ? Math.round((bar.done / bar.total) * 100) : 0;
                      return (
                        <div key={bar.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                          <span className="col-span-5 text-indigo-100 font-semibold truncate">{bar.label}</span>
                          <div className="col-span-5 h-2 rounded-full bg-white/15 overflow-hidden">
                            <div
                              className={`h-full ${bar.color} rounded-full transition-all duration-500`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="col-span-2 text-right font-mono font-bold text-indigo-100 tabular-nums">
                            {bar.done} / {bar.total}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Primary Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('fill_data')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{lang === 'hi' ? 'डेटा भरना शुरू करें (Start filling)' : 'Start filling'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('pull_to_erp')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'UDISE+ → ERP (PEN खींचें)' : 'Pull PEN from UDISE+'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('extension')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-indigo-50 text-indigo-950 text-xs font-extrabold cursor-pointer shadow-sm"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'Chrome Extension' : 'Extension'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isAutoFilling}
                      onClick={handleSmartAutoFillDefaults}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-bold cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-amber-300" />
                      <span>{lang === 'hi' ? '1-क्लिक स्मार्ट ऑटो-फिल' : 'Smart Auto-Fill'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Card: Live Notice Board */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col">
              <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-indigo-600" />
                  <span>{lang === 'hi' ? 'नोटिस बोर्ड (Notice Board)' : 'Notice Board'}</span>
                </h3>
                <span className="text-[10px] font-bold text-slate-400">LIVE AUDIT</span>
              </div>

              <div className="space-y-2.5 flex-1 overflow-y-auto max-h-60 pr-1">
                {!extDetected && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('extension')}
                    className="w-full text-left p-2.5 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100/70 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-extrabold text-rose-700 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lang === 'hi'
                          ? `ध्यान दें: ऑटो-फिल एक्सटेंशन आवश्यक (v${UDISE_EXTENSION_VERSION})`
                          : `ATTENTION: Extension required (v${UDISE_EXTENSION_VERSION})`}
                      </span>
                    </div>
                    <p className="text-[11px] text-rose-600 mt-0.5">
                      {lang === 'hi'
                        ? 'पोर्टल पर सीधे ऑटो-फिल करने के लिए Chrome Extension डाउनलोड करें →'
                        : 'Download & load the Chrome Extension to auto-fill UDISE+ forms →'}
                    </p>
                  </button>
                )}

                {metrics.missingCounts.dob > 0 && (
                  <button
                    type="button"
                    onClick={() => jumpToMissingField('dob')}
                    className="w-full text-left p-2.5 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100/60 cursor-pointer"
                  >
                    <div className="text-[11px] font-extrabold text-amber-800">
                      {lang === 'hi'
                        ? `जन्म तिथि (DOB) ${metrics.missingCounts.dob} छात्रों में अधूरी है`
                        : `Date of birth missing for ${metrics.missingCounts.dob} students`}
                    </div>
                    <p className="text-[10.5px] text-amber-700 mt-0.5">
                      {lang === 'hi' ? 'फ़ॉर्म भरने से पहले ERP में पूरा करें →' : 'Complete in ERP before starting →'}
                    </p>
                  </button>
                )}

                {metrics.missingCounts.motherName > 0 && (
                  <button
                    type="button"
                    onClick={() => jumpToMissingField('motherName')}
                    className="w-full text-left p-2.5 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100/60 cursor-pointer"
                  >
                    <div className="text-[11px] font-extrabold text-amber-800">
                      {lang === 'hi'
                        ? `माता का नाम ${metrics.missingCounts.motherName} छात्रों में अधूरा है`
                        : `Mother's name missing for ${metrics.missingCounts.motherName} students`}
                    </div>
                    <p className="text-[10.5px] text-amber-700 mt-0.5">
                      {lang === 'hi' ? 'GP प्रोफाइल के लिए अनिवार्य →' : 'Required for General Profile (GP) →'}
                    </p>
                  </button>
                )}

                {metrics.missingCounts.aadhar > 0 && (
                  <button
                    type="button"
                    onClick={() => jumpToMissingField('aadhar')}
                    className="w-full text-left p-2.5 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100/60 cursor-pointer"
                  >
                    <div className="text-[11px] font-extrabold text-blue-800">
                      {lang === 'hi'
                        ? `आधार नंबर ${metrics.missingCounts.aadhar} छात्रों में अधूरा/अमान्य है`
                        : `Aadhaar missing/invalid for ${metrics.missingCounts.aadhar} students`}
                    </div>
                    <p className="text-[10.5px] text-blue-700 mt-0.5">
                      {lang === 'hi' ? '12 अंकों का आधार यहाँ ठीक करें →' : 'Fix 12-digit Aadhaar in ERP →'}
                    </p>
                  </button>
                )}

                {metrics.duplicatesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('duplicates')}
                    className="w-full text-left p-2.5 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100/60 cursor-pointer"
                  >
                    <div className="text-[11px] font-extrabold text-rose-800">
                      {lang === 'hi'
                        ? `${metrics.duplicatesCount} डुप्लिकेट एंट्री मिली हैं!`
                        : `${metrics.duplicatesCount} duplicate records detected!`}
                    </div>
                    <p className="text-[10.5px] text-rose-700 mt-0.5">
                      {lang === 'hi' ? 'Duplicates Check टैब में जाँचें →' : 'Review in Duplicates Check tab →'}
                    </p>
                  </button>
                )}

                {extDetected &&
                  metrics.missingCounts.dob === 0 &&
                  metrics.missingCounts.motherName === 0 &&
                  metrics.missingCounts.aadhar === 0 &&
                  metrics.duplicatesCount === 0 && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {lang === 'hi'
                          ? 'सभी अनिवार्य फ़ील्ड व एक्सटेंशन तैयार हैं! आप UDISE+ डेटा भरना शुरू कर सकते हैं।'
                          : 'All critical fields & extension are ready! You can start filling UDISE+.'}
                      </span>
                    </div>
                  )}
              </div>
            </div>
          </div>

          {/* 6 Status Metric Cards Grid (Pending, With PEN, Filled, Mismatched, Errors, Duplicates) */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {
                titleHi: 'पेंडिंग (Pending)',
                titleEn: 'Pending',
                descHi: 'पोर्टल पर भरने के लिए शेष छात्र',
                descEn: 'Students left to fill on the portal',
                value: metrics.pending,
                accent: 'border-l-amber-500',
                numColor: 'text-amber-600',
                onClick: () => {
                  setStatusFilter('PENDING');
                  setMissingFieldFilter('ALL');
                  setActiveTab('students');
                },
              },
              {
                titleHi: 'PEN उपलब्ध (With PEN)',
                titleEn: 'With PEN',
                descHi: 'जिन छात्रों का 11-अंकीय PEN दर्ज है',
                descEn: 'Students who already have an 11-digit PEN',
                value: metrics.withPen,
                accent: 'border-l-blue-600',
                numColor: 'text-blue-700',
                onClick: () => {
                  setStatusFilter('WITH_PEN');
                  setMissingFieldFilter('ALL');
                  setActiveTab('students');
                },
              },
              {
                titleHi: 'सत्यापित / पूर्ण (Filled)',
                titleEn: 'Filled',
                descHi: 'पोर्टल पर दर्ज व सत्यापित छात्र',
                descEn: 'Data is already registered & verified',
                value: metrics.filled,
                accent: 'border-l-emerald-600',
                numColor: 'text-emerald-700',
                onClick: () => {
                  setStatusFilter('FILLED');
                  setMissingFieldFilter('ALL');
                  setActiveTab('students');
                },
              },
              {
                titleHi: 'फ़ॉर्मेट असंगति (Mismatched)',
                titleEn: 'Mismatched',
                descHi: 'आधार / समग्र / PEN अंक संख्या में त्रुटि',
                descEn: 'Invalid digit length in Aadhaar / Samagra / PEN',
                value: metrics.mismatched,
                accent: 'border-l-purple-600',
                numColor: 'text-purple-700',
                onClick: () => {
                  setStatusFilter('INCOMPLETE');
                  setMissingFieldFilter('ALL');
                  setActiveTab('students');
                },
              },
              {
                titleHi: 'त्रुटि / अपूर्ण (Errors)',
                titleEn: 'Errors',
                descHi: 'अनिवार्य फ़ील्ड अधूरे होने से रुके छात्र',
                descEn: 'Stopped due to missing mandatory fields',
                value: metrics.errors,
                accent: 'border-l-rose-600',
                numColor: 'text-rose-700',
                onClick: () => {
                  setStatusFilter('INCOMPLETE');
                  setMissingFieldFilter('ALL');
                  setActiveTab('students');
                },
              },
              {
                titleHi: 'डुप्लिकेट (Duplicates)',
                titleEn: 'Duplicates',
                descHi: 'एक ही दाखिल क्र. / आधार / समग्र दो बार',
                descEn: 'Same admission no., Aadhaar or PEN twice',
                value: metrics.duplicatesCount,
                accent: 'border-l-slate-700',
                numColor: 'text-slate-800',
                onClick: () => setActiveTab('duplicates'),
              },
            ].map((card) => (
              <button
                key={card.titleEn}
                type="button"
                onClick={card.onClick}
                className={`bg-white border border-slate-200 border-l-4 ${card.accent} rounded-xl p-4 text-left hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-3`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900">
                    {lang === 'hi' ? card.titleHi : card.titleEn}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                    {lang === 'hi' ? card.descHi : card.descEn}
                  </div>
                </div>
                <div className={`text-2xl font-black font-mono tabular-nums shrink-0 ${card.numColor}`}>
                  {card.value}
                </div>
              </button>
            ))}
          </div>

          {/* Dark Navy "Data to complete in the ERP" Board (exact video feature!) */}
          <div className="bg-gradient-to-br from-[#0F3159] to-[#174A7A] text-white rounded-2xl p-5 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-white/15">
              <div>
                <h3 className="text-sm sm:text-base font-black">
                  {lang === 'hi' ? 'ERP में पूरा करने योग्य डेटा (Data to complete in the ERP)' : 'Data to complete in the ERP'}
                </h3>
                <p className="text-[11px] text-sky-200 mt-0.5">
                  {lang === 'hi'
                    ? 'किसी भी अधूरे फ़ील्ड पर क्लिक करें — तुरंत उन्हीं छात्रों की सूची खुल जाएगी जिन्हें अपडेट करना है।'
                    : 'Click any missing item below to jump straight to those students and complete their details.'}
                </p>
              </div>
              <span className="text-[11px] font-bold text-sky-200 shrink-0">
                {lang === 'hi' ? 'भरने से पहले इसे पूरा करें' : 'Fill these before the first run'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5">
              {erpDataChecklist.map((item) => {
                const ok = item.missing === 0;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => jumpToMissingField(item.key)}
                    className="flex items-center justify-between py-2 px-3 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-bold text-white">
                      {lang === 'hi' ? item.labelHi : item.labelEn}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded text-[11px] font-extrabold tabular-nums ${
                        ok
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {ok
                        ? lang === 'hi'
                          ? 'पूर्ण (Complete)'
                          : 'Complete'
                        : lang === 'hi'
                        ? `${item.missing} अधूरे (missing)`
                        : `${item.missing} missing`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: FILL DATA (5-Step Guided Auto-Fill + Declaration Modal!)   */}
      {/* ================================================================= */}
      {activeTab === 'fill_data' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                {lang === 'hi' ? 'UDISE+ ऑटो-फिल शुरू करें (Fill Data)' : 'Fill Data on UDISE+ Portal'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'hi'
                  ? 'ऑटो-फिल एक्सटेंशन सीधे ERP से छात्र व स्टाफ का डेटा उठाकर UDISE+ SDMS पोर्टल के GP, EP और FP फ़ॉर्म भरता है।'
                  : 'Syncs student & staff records from MMPS ERP to the Chrome Extension to auto-fill GP, EP & FP forms on sdms.udiseplus.gov.in.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border ${
                  extDetected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <Puzzle className="w-3.5 h-3.5" />
                {extDetected
                  ? lang === 'hi'
                    ? `Extension इस ब्राउज़र में मिला (v${extVersion})`
                    : `Extension found in this browser (v${extVersion})`
                  : lang === 'hi'
                  ? 'Extension इंस्टॉल नहीं मिला'
                  : 'Extension not found yet'}
              </span>
              <button
                type="button"
                onClick={() => pingUdiseExtension()}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                title="Recheck extension"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 5 Clear Numbered Steps (just like video 0:59!) */}
          <div className="space-y-3">
            {[
              {
                num: 1,
                hi: 'घोषणा पत्र (Declaration) स्वीकार करें और "Sync & Open Portal" दबाएँ।',
                en: 'Agree to the declaration and sync your live ERP records into the Chrome Extension.',
              },
              {
                num: 2,
                hi: 'UDISE+ पोर्टल (sdms.udiseplus.gov.in) नए टैब में खुलेगा — अपने स्कूल ID, Password, Captcha / OTP से खुद लॉगिन करें।',
                en: 'The UDISE+ login page opens in a new tab. Log in yourself (ID, password, captcha, OTP).',
              },
              {
                num: 3,
                hi: 'पोर्टल पर किसी भी छात्र (GP / EP / FP) या शिक्षक का फ़ॉर्म खोलें।',
                en: "Open a student's GP / EP / FP form or a staff form on the UDISE+ portal.",
              },
              {
                num: 4,
                hi: 'ऊपर Chrome में "MMPS UDISE+ Auto-Fill" एक्सटेंशन खोलें, छात्र चुनें और "Start with Selected" दबाएँ — सभी फ़ील्ड ऑटोमेटिक भर जाएँगे!',
                en: 'Open the MMPS UDISE+ Auto-Fill extension, select the student/staff and click "Start with Selected" to auto-fill.',
              },
              {
                num: 5,
                hi: 'भरा हुआ डेटा जाँचें और पोर्टल पर खुद Save / Submit बटन दबाएँ। (ERP कभी भी आपका पासवर्ड नहीं माँगता।)',
                en: 'Review every filled field and press Save / Submit on the UDISE+ portal yourself.',
              },
            ].map((step) => (
              <div key={step.num} className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-indigo-900 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                  {step.num}
                </div>
                <p className="text-xs sm:text-sm font-medium text-slate-700 leading-relaxed">
                  {lang === 'hi' ? step.hi : step.en}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            {!declarationConfirmed ? (
              <button
                type="button"
                onClick={() => {
                  setDeclarationChecked(false);
                  setShowDeclarationModal(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-extrabold cursor-pointer shadow-sm"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{lang === 'hi' ? 'पोर्टल खोलें और शुरू करें (Open portal and start)' : 'Open portal and start'}</span>
              </button>
            ) : (
              <a
                href={UDISE_PORTAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleSyncToExtension()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-extrabold shadow-sm"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{lang === 'hi' ? 'UDISE+ पोर्टल खोलें व सिंक करें' : 'Sync & Open UDISE+ Portal'}</span>
              </a>
            )}

            <button
              type="button"
              onClick={handleSyncToExtension}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-900 hover:bg-indigo-800 text-white text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {lang === 'hi'
                  ? `एक्सटेंशन में डेटा सिंक करें (${activeStudents.length} छात्र)`
                  : `Sync ${activeStudents.length} Students to Extension`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('extension')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'Extension डाउनलोड करें' : 'Get Chrome Extension'}</span>
            </button>

            <span className="text-[11px] text-slate-500 ml-auto">
              {lang === 'hi'
                ? 'सर्वोत्तम समय: सुबह 7–10 बजे या शाम को (पोर्टल तेज़ चलता है)'
                : 'Best time: early morning (7–10 AM) or late evening'}
            </span>
          </div>

          {extSyncedCount !== null && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {lang === 'hi'
                  ? `${extSyncedCount} छात्रों व ${coreDirectory.teachers.length} शिक्षकों का ताज़ा डेटा आपके Chrome Extension में लोड हो चुका है!`
                  : `Fresh data (${extSyncedCount} students & ${coreDirectory.teachers.length} staff) is now loaded in your Chrome Extension!`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2B: UDISE+ -> ERP 2-WAY REVERSE PULL (PEN, APAAR & MISSING)   */}
      {/* ================================================================= */}
      {activeTab === 'pull_to_erp' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-teal-900 via-slate-900 to-indigo-950 text-white rounded-2xl p-5 shadow-md">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-teal-400/20 text-teal-200 text-[10px] font-black uppercase border border-teal-400/30">
                  2-Way Reverse Sync • UDISE+ → MMPS ERP
                </span>
                <h2 className="text-base sm:text-lg font-black mt-1.5">
                  {lang === 'hi'
                    ? 'UDISE+ से PEN नंबर, APAAR ID व अधूरा डेटा वापस ERP में खींचें'
                    : 'Pull PEN Numbers, APAAR IDs & Missing Student Data from UDISE+ into ERP'}
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {lang === 'hi'
                    ? 'एक-एक छात्र का PEN नंबर या APAAR ID हाथ से टाइप करने की ज़रूरत नहीं! सीधे Chrome Extension से या UDISE+ पोर्टल की Excel/CSV फ़ाइल से सभी छात्रों का डेटा 1 क्लिक में ERP में अपडेट करें।'
                    : 'No need to type 11-digit PEN or APAAR numbers one by one — pull directly from the live UDISE+ portal via Chrome Extension OR upload the SDMS Student List Excel/CSV.'}
                </p>
              </div>
            </div>
          </div>

          {/* Two Intake Methods Side by Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Method 1: Live Chrome Extension Reverse Pull */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-teal-50 text-teal-800 text-[11px] font-extrabold border border-teal-200">
                    <Puzzle className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'तरीका 1: लाइव Chrome Extension से' : 'Method 1: Live via Chrome Extension'}</span>
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      extDetected && extVersion === UDISE_EXTENSION_VERSION
                        ? 'text-emerald-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {extDetected
                      ? extVersion === UDISE_EXTENSION_VERSION
                        ? `v${extVersion} Connected`
                        : `v${extVersion} (Update to v${UDISE_EXTENSION_VERSION})`
                      : `Extension v${UDISE_EXTENSION_VERSION}`}
                  </span>
                </div>
                <h3 className="text-sm font-black text-slate-900">
                  {lang === 'hi'
                    ? 'UDISE+ पोर्टल स्क्रीन से सीधे PEN व प्रोफ़ाइल कैप्चर करें'
                    : 'Capture Student List & PEN straight from sdms.udiseplus.gov.in'}
                </h3>
                <ol className="text-xs text-slate-600 space-y-1 list-decimal pl-4">
                  <li>
                    {lang === 'hi'
                      ? 'UDISE+ पोर्टल पर School Dashboard → List of All Students या कक्षा की Student List खोलें।'
                      : 'Open School Dashboard → List of All Students (or any Class List) on sdms.udiseplus.gov.in.'}
                  </li>
                  <li>
                    {lang === 'hi'
                      ? 'Chrome Extension खोलकर हरे बटन "⬇ Pull PEN & Data from UDISE+ Page" पर क्लिक करें।'
                      : 'Open the Chrome Extension popup and click "⬇ Pull PEN & Data from UDISE+ Page".'}
                  </li>
                  <li>
                    {lang === 'hi'
                      ? 'अब यहाँ आकर नीचे वाला बटन दबाएँ — सभी कैप्चर छात्र व 11-अंकीय PEN तुरंत मैच हो जाएँगे!'
                      : 'Return here and click the button below to load and match every captured student & 11-digit PEN!'}
                  </li>
                </ol>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => requestPulledDataFromUdiseExtension()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  <span>{lang === 'hi' ? 'Extension से कैप्चर डेटा लोड करें' : 'Pull Captured Data from Extension'}</span>
                </button>
                {(!extDetected || extVersion !== UDISE_EXTENSION_VERSION) && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('extension')}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-xs font-extrabold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'hi'
                        ? `v${UDISE_EXTENSION_VERSION} ${extDetected ? 'अपडेट करें' : 'डाउनलोड करें'}`
                        : `${extDetected ? 'Update to' : 'Get'} v${UDISE_EXTENSION_VERSION}`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Method 2: Official UDISE+ Excel / CSV Upload */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[11px] font-extrabold border border-indigo-200">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'तरीका 2: पूरे स्कूल का 1-क्लिक Excel / CSV' : 'Method 2: Full-School SDMS Excel / CSV'}</span>
                </span>
                <h3 className="text-sm font-black text-slate-900">
                  {lang === 'hi'
                    ? 'UDISE+ पोर्टल से डाउनलोड Student List Excel / CSV अपलोड करें'
                    : 'Upload Official UDISE+ SDMS Student List (.xlsx / .xls / .csv)'}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'hi'
                    ? 'sdms.udiseplus.gov.in से डाउनलोड की गई Student List / PEN List Excel फ़ाइल यहाँ चुनें। सिस्टम स्वतः Admission No., Aadhaar या छात्र+पिता के नाम से मिलान करके सभी खाली PEN, APAAR, DOB, माता का नाम व जाति ERP में भर देगा!'
                    : 'Upload the Student List / PEN Excel downloaded from sdms.udiseplus.gov.in. The matcher automatically pairs students by PEN, Admission No., Aadhaar, or Name + Father Name and fills all missing ERP fields safely.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-900 hover:bg-indigo-800 text-white text-xs font-extrabold cursor-pointer shadow-xs">
                  <Upload className="w-4 h-4 text-amber-300" />
                  <span>
                    {isParsingPullFile
                      ? lang === 'hi'
                        ? 'फ़ाइल पढ़ी जा रही है...'
                        : 'Reading file...'
                      : lang === 'hi'
                      ? 'UDISE+ Excel / CSV चुनें'
                      : 'Upload UDISE+ Excel / CSV'}
                  </span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleUploadUdiseExcel}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Smart Match Rules Bar (Always Visible before & after loading UDISE+ Excel/Extension!) */}
          <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 space-y-2.5">
            <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              <span>
                {lang === 'hi'
                  ? 'स्मार्ट मिलान व डमी Admission No. सुधार सेटिंग (Class + Name + Father + Mother)'
                  : 'Smart Matching & Dummy Admission No. Fix Settings (Class + Name + Father + Mother)'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <label className="inline-flex items-center gap-1.5 font-extrabold text-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={matchByNameParentFirst}
                  onChange={(e) => setMatchByNameParentFirst(e.target.checked)}
                  className="w-4 h-4 accent-indigo-700"
                />
                <span>
                  {lang === 'hi'
                    ? 'कक्षा + छात्र नाम + पिता/माता नाम से मिलान करें (डमी Admission No. अनदेखा करें)'
                    : 'Match by Class + Name + Father/Mother first (Ignore dummy Admission No.)'}
                </span>
              </label>

              <label className="inline-flex items-center gap-1.5 font-extrabold text-emerald-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateAdmissionNo}
                  onChange={(e) => setUpdateAdmissionNo(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span>
                  {lang === 'hi'
                    ? 'डमी Admission No. को UDISE+ के असली Admission No. से बदलें'
                    : 'Replace dummy Admission No. with real UDISE+ Admission No.'}
                </span>
              </label>

              {updateAdmissionNo && (
                <label className="inline-flex items-center gap-1.5 font-bold text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={protectClass678}
                    onChange={(e) => setProtectClass678(e.target.checked)}
                    className="w-4 h-4 accent-amber-600"
                  />
                  <span>
                    {lang === 'hi'
                      ? 'Class 6, 7, 8 के सही किए हुए Admission No. सुरक्षित रखें (न बदलें)'
                      : 'Keep Class 6, 7, 8 Admission No. protected (do not overwrite)'}
                  </span>
                </label>
              )}
            </div>
          </div>

          {/* Live Diff Preview & Safe Bulk Apply Panel */}
          {pulledRecords.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-black text-slate-900">
                      {lang === 'hi' ? 'मैच प्रीव्यू:' : 'Match Preview:'}
                    </span>
                    <select
                      value={pullClassFilter}
                      onChange={(e) => setPullClassFilter(e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-extrabold text-slate-800"
                    >
                      <option value="ALL">
                        {lang === 'hi' ? 'सभी कक्षाएँ (All Classes)' : 'All Classes'}
                      </option>
                      {allClasses.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                    <span className="px-2 py-1 rounded bg-slate-200 text-slate-800 font-bold">
                      {reverseSummary.total} {lang === 'hi' ? 'रो' : 'Rows'}
                    </span>
                    <span className="px-2 py-1 rounded bg-emerald-100 text-emerald-800 font-bold">
                      {reverseSummary.matchedCount} {lang === 'hi' ? 'मैच' : 'Matched'}
                    </span>
                    <span className="px-2 py-1 rounded bg-indigo-100 text-indigo-800 font-extrabold">
                      {reverseSummary.admNoUpdates} Adm No. • {reverseSummary.penUpdates} PEN • {reverseSummary.apaarUpdates} APAAR
                    </span>
                    {reverseSummary.unmatchedCount > 0 && (
                      <span className="px-2 py-1 rounded bg-amber-100 text-amber-800 font-bold">
                        {reverseSummary.unmatchedCount} {lang === 'hi' ? 'अमिलान' : 'Unmatched'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!overwriteExisting}
                        onChange={(e) => setOverwriteExisting(!e.target.checked)}
                        className="w-3.5 h-3.5 accent-emerald-600"
                      />
                      <span>{lang === 'hi' ? 'बाकी खाली फ़ील्ड ही भरें (Safe)' : 'Fill Other Missing Only'}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={markVerifiedOnMatch}
                        onChange={(e) => setMarkVerifiedOnMatch(e.target.checked)}
                        className="w-3.5 h-3.5 accent-indigo-700"
                      />
                      <span>{lang === 'hi' ? 'UDISE+ पूर्ण चिह्नित करें' : 'Mark Verified'}</span>
                    </label>
                    <button
                      type="button"
                      disabled={reverseSummary.actionableCount === 0}
                      onClick={handleApplyReverseSyncToErp}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'hi'
                          ? `✓ ${reverseSummary.actionableCount} छात्रों में सेव करें${pullClassFilter !== 'ALL' ? ` (${pullClassFilter})` : ''}`
                          : `✓ Apply to ${reverseSummary.actionableCount} Students`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPulledRecords([]);
                        setPullDiagnostics(null);
                      }}
                      className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                    >
                      {lang === 'hi' ? 'साफ़ करें' : 'Clear'}
                    </button>
                  </div>
                </div>

                {pullDiagnostics && pullDiagnostics.totalRows > 0 && pullDiagnostics.penFound === 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 space-y-1">
                    <div className="font-black flex items-center gap-1.5 text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        {pullDiagnostics.maskedPenCount > 0
                          ? lang === 'hi'
                            ? `इस फ़ाइल में ${pullDiagnostics.maskedPenCount} छात्रों का PEN नंबर "****" के रूप में मास्क्ड है — असली 11-अंकीय PEN नहीं मिला।`
                            : `${pullDiagnostics.maskedPenCount} rows have masked "****" PEN numbers — unmasked 11-digit PEN not found.`
                          : lang === 'hi'
                          ? `इस ${pullDiagnostics.source === 'EXCEL' ? 'Excel फ़ाइल' : 'UDISE+ स्क्रीन'} में 11-अंकीय Student PEN (National Code) नहीं मिला।`
                          : `No 11-digit Student PEN (National Code) was found in this ${pullDiagnostics.source === 'EXCEL' ? 'spreadsheet' : 'UDISE+ page'}.`}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-900/90 leading-relaxed">
                      {lang === 'hi'
                        ? `सही तरीका: UDISE+ SDMS पोर्टल पर "School Dashboard → List of All Students" खोलकर वहाँ से पूरा Excel डाउनलोड करें, या नया Extension v${UDISE_EXTENSION_VERSION} इंस्टॉल करके उसी पेज पर "⬇ Pull PEN & Data" दबाएँ (जहाँ 11-अंकीय Student PEN / National Code साफ दिखता है)।`
                        : `How to get PEN: Open "School Dashboard → List of All Students" on sdms.udiseplus.gov.in and download that Excel, or use Extension v${UDISE_EXTENSION_VERSION} on that screen where the 11-digit Student PEN / National Code is visible.`}
                    </p>
                    {pullDiagnostics.detectedHeaders.length > 0 && (
                      <div className="text-[10.5px] font-mono text-amber-800/90 pt-0.5">
                        {lang === 'hi' ? 'फ़ाइल में मिले कॉलम: ' : 'Detected columns: '}
                        {pullDiagnostics.detectedHeaders.slice(0, 14).join(' • ')}
                        {pullDiagnostics.detectedHeaders.length > 14 ? ' ...' : ''}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="overflow-x-auto max-h-[460px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-900 text-white">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'UDISE+ रिकॉर्ड (नाम / पिता / माता)' : 'UDISE+ Record (Name / Parents)'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'ERP छात्र मिलान' : 'Matched ERP Student'}</th>
                      <th className="py-2.5 px-3">{lang === 'hi' ? 'ERP में ऑटो-अपडेट होने वाले फ़ील्ड' : 'Fields Auto-Filled into ERP'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reverseMatches.map((row, idx) => (
                      <tr key={row.rowKey} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2 px-3">
                          <div className="font-extrabold text-slate-900">
                            {row.pulled.name || '—'}{' '}
                            {row.pulled.className && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 ml-1">
                                {row.pulled.className}
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            F: {row.pulled.fatherName || '—'} • M: {row.pulled.motherName || '—'}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            Adm: {row.pulled.admissionNo || '—'} | PEN: {row.pulled.penNumber || '—'}
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          {row.matchedStudent ? (
                            <div>
                              <div className="font-bold text-emerald-800">
                                {row.matchedStudent.firstName} {row.matchedStudent.lastName} ({row.matchedStudent.className})
                              </div>
                              <div className="text-[10.5px] text-slate-500">
                                F: {row.matchedStudent.fatherName || '—'} • M: {row.matchedStudent.motherName || '—'}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Old Adm: <span className="font-mono font-bold">{row.matchedStudent.admissionNo || '—'}</span> •{' '}
                                <span className="font-bold text-indigo-700">{row.matchReason.replace(/_/g, '+')}</span>
                              </div>
                            </div>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10.5px] font-bold">
                              {lang === 'hi' ? 'ERP में नहीं मिला' : 'No ERP match'}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          {row.changedFieldLabels.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {row.changedFieldLabels.map((lbl) => (
                                <span
                                  key={lbl}
                                  className={`px-2 py-0.5 rounded border text-[10.5px] font-bold ${
                                    lbl.startsWith('Adm No:')
                                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  }`}
                                >
                                  + {lbl}
                                </span>
                              ))}
                            </div>
                          ) : row.matchedStudent ? (
                            <span className="text-[11px] text-slate-400 font-semibold">
                              {lang === 'hi' ? 'पहले से पूर्ण है' : 'Already up to date'}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: DOWNLOAD CHROME EXTENSION (.zip) + 4-STEP HINDI GUIDE      */}
      {/* ================================================================= */}
      {activeTab === 'extension' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase">
                  Chrome Manifest V3 • v{UDISE_EXTENSION_VERSION}
                </span>
                <h2 className="text-base sm:text-lg font-black text-slate-900 mt-1.5">
                  {lang === 'hi'
                    ? 'MMPS UDISE+ Auto-Fill Chrome Extension डाउनलोड करें'
                    : 'Download MMPS UDISE+ Auto-Fill Chrome Extension'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {lang === 'hi'
                    ? 'यह हल्का Chrome एक्सटेंशन आपके स्कूल के कंप्यूटर पर 30 सेकंड में इंस्टॉल हो जाता है और UDISE+ (sdms.udiseplus.gov.in) पर छात्र (GP/EP/FP) व स्टाफ के फ़ॉर्म 1 क्लिक में ऑटो-फिल कर देता है।'
                    : 'Installs in 30 seconds on your school computer and auto-fills GP, EP, FP & Staff forms directly on sdms.udiseplus.gov.in.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadExtensionZip}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-900 hover:bg-indigo-800 text-white text-xs sm:text-sm font-extrabold cursor-pointer shadow-sm"
              >
                <Download className="w-4 h-4 text-amber-300" />
                <span>
                  {lang === 'hi'
                    ? `1-क्लिक Extension ZIP डाउनलोड करें (v${UDISE_EXTENSION_VERSION})`
                    : `Download Extension ZIP (v${UDISE_EXTENSION_VERSION})`}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadSyncJson}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold cursor-pointer"
              >
                <FileJson className="w-4 h-4" />
                <span>{lang === 'hi' ? 'ऑफ़लाइन Sync JSON डाउनलोड' : 'Download Offline Sync JSON'}</span>
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h3 className="text-xs font-black text-slate-800 uppercase">
                {lang === 'hi' ? 'Chrome में इंस्टॉल करने के 4 आसान स्टेप्स:' : '4-Step Chrome Installation Guide:'}
              </h3>
              <ol className="space-y-2 text-xs text-slate-700 list-decimal pl-4">
                <li>
                  {lang === 'hi' ? (
                    <>
                      ऊपर से <strong>ZIP फ़ाइल डाउनलोड</strong> करें, फिर उस पर Right-Click करके{' '}
                      <strong>Extract All (Unzip)</strong> करें।
                    </>
                  ) : (
                    <>
                      Download the <strong>Extension ZIP</strong> above, right-click it, and click{' '}
                      <strong>Extract All</strong>.
                    </>
                  )}
                </li>
                <li>
                  {lang === 'hi' ? (
                    <>
                      Google Chrome में नया टैब खोलें और ऊपर एड्रेस बार में{' '}
                      <code className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono font-bold text-indigo-700">
                        chrome://extensions
                      </code>{' '}
                      लिखकर Enter दबाएँ।
                    </>
                  ) : (
                    <>
                      Open a new Chrome tab and go to{' '}
                      <code className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono font-bold text-indigo-700">
                        chrome://extensions
                      </code>
                      .
                    </>
                  )}
                </li>
                <li>
                  {lang === 'hi' ? (
                    <>
                      ऊपर दाईं तरफ़ <strong>Developer mode</strong> स्विच को <strong>ON</strong> करें।
                    </>
                  ) : (
                    <>
                      Turn <strong>ON</strong> the <strong>Developer mode</strong> toggle in the top-right corner.
                    </>
                  )}
                </li>
                <li>
                  {lang === 'hi' ? (
                    <>
                      ऊपर बाईं तरफ़ <strong>Load unpacked</strong> बटन दबाएँ और Unzip किया हुआ{' '}
                      <strong>mmps-udise-autofill</strong> फ़ोल्डर चुन लें — बस हो गया! अब इस पेज को Refresh करें।
                    </>
                  ) : (
                    <>
                      Click <strong>Load unpacked</strong> and select the extracted{' '}
                      <strong>mmps-udise-autofill</strong> folder. Refresh this page and you will see "Extension found"!
                    </>
                  )}
                </li>
              </ol>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 text-white rounded-2xl p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-black flex items-center gap-2 text-amber-300">
              <ShieldCheck className="w-4 h-4" />
              <span>{lang === 'hi' ? '100% सुरक्षित व सरकारी नियम अनुकूल' : '100% Safe & Operator-Controlled'}</span>
            </h3>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'hi'
                    ? 'आपका UDISE+ पासवर्ड या OTP कभी भी ERP या किसी सर्वर पर नहीं जाता — लॉगिन आप खुद पोर्टल पर करते हैं।'
                    : 'Your UDISE+ password and OTP are never collected or sent anywhere — you log in directly on sdms.udiseplus.gov.in.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'hi'
                    ? 'एक्सटेंशन सिर्फ़ खुले हुए फ़ॉर्म के बॉक्स (GP, EP, FP, Staff) भरता है; अंतिम Save/Submit बटन हमेशा ऑपरेटर जाँचकर दबाता है।'
                    : 'The extension only fills open form fields (GP, EP, FP, Staff) and highlights them green — you always verify and click Save/Submit.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'hi'
                    ? 'सीधा Auto-Sync (mmpsnagora.in से 1 क्लिक में) और ऑफ़लाइन JSON लोड — दोनों विकल्प शामिल हैं।'
                    : 'Supports both 1-click live sync from mmpsnagora.in AND offline JSON file import.'}
                </span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: STUDENT STATUS, INLINE AUDIT & QUICK EDITOR                */}
      {/* ================================================================= */}
      {activeTab === 'students' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'नाम, दाखिल क्र., PEN, APAAR, आधार या समग्र ID खोजें...'
                    : 'Search name, admission no., PEN, APAAR, Aadhaar...'
                }
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
            >
              <option value="ALL">{lang === 'hi' ? 'सभी कक्षाएँ' : 'All Classes'}</option>
              {allClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
            >
              <option value="ALL">{lang === 'hi' ? 'सभी स्थिति' : 'All Status'}</option>
              <option value="PENDING">{lang === 'hi' ? 'पेंडिंग (Pending)' : 'Pending'}</option>
              <option value="FILLED">{lang === 'hi' ? 'सत्यापित / पूर्ण (Filled)' : 'Filled / Verified'}</option>
              <option value="WITH_PEN">{lang === 'hi' ? 'PEN उपलब्ध (With PEN)' : 'With PEN'}</option>
              <option value="INCOMPLETE">{lang === 'hi' ? 'अपूर्ण / त्रुटि (Errors)' : 'Incomplete / Errors'}</option>
            </select>

            <select
              value={missingFieldFilter}
              onChange={(e) => setMissingFieldFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
            >
              <option value="ALL">{lang === 'hi' ? 'सभी फ़ील्ड' : 'All Fields'}</option>
              <option value="dob">{lang === 'hi' ? 'अधूरी जन्म तिथि (DOB)' : 'Missing DOB'}</option>
              <option value="motherName">{lang === 'hi' ? 'अधूरा माता का नाम' : 'Missing Mother Name'}</option>
              <option value="fatherName">{lang === 'hi' ? 'अधूरा पिता का नाम' : 'Missing Father Name'}</option>
              <option value="aadhar">{lang === 'hi' ? 'अधूरा आधार' : 'Missing Aadhaar'}</option>
              <option value="caste">{lang === 'hi' ? 'अधूरी जाति' : 'Missing Category'}</option>
              <option value="pen">{lang === 'hi' ? 'अधूरा PEN' : 'Missing PEN'}</option>
              <option value="apaar">{lang === 'hi' ? 'अधूरा APAAR' : 'Missing APAAR'}</option>
              <option value="mobile">{lang === 'hi' ? 'अधूरा मोबाइल' : 'Missing Mobile'}</option>
            </select>

            <button
              type="button"
              disabled={isAutoFilling}
              onClick={handleSmartAutoFillDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer ml-auto"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'स्मार्ट ऑटो-फिल' : 'Smart Auto-Fill'}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="py-2.5 px-3 font-bold">#</th>
                  <th className="py-2.5 px-3 font-bold">{lang === 'hi' ? 'छात्र / कक्षा' : 'Student / Class'}</th>
                  <th className="py-2.5 px-3 font-bold">PEN / APAAR</th>
                  <th className="py-2.5 px-3 font-bold">{lang === 'hi' ? 'आधार / समग्र' : 'Aadhaar / Samagra'}</th>
                  <th className="py-2.5 px-3 font-bold">{lang === 'hi' ? 'तैयारी %' : 'Readiness'}</th>
                  <th className="py-2.5 px-3 font-bold">{lang === 'hi' ? 'अधूरे फ़ील्ड' : 'Missing Fields'}</th>
                  <th className="py-2.5 px-3 font-bold text-center">{lang === 'hi' ? 'UDISE+ स्थिति' : 'Portal Status'}</th>
                  <th className="py-2.5 px-3 font-bold text-right">{lang === 'hi' ? 'कार्रवाई' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAudits.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500 font-semibold">
                      {lang === 'hi' ? 'इस फ़िल्टर में कोई छात्र नहीं मिला।' : 'No matching students found.'}
                    </td>
                  </tr>
                ) : (
                  filteredAudits.map((a, idx) => (
                    <tr key={a.student.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-extrabold text-slate-900">{a.fullName}</div>
                        <div className="text-[10.5px] text-slate-500">
                          {a.student.className} • Adm: <span className="font-mono">{a.student.admissionNo || '—'}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        <div className={a.hasValidPen ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                          PEN: {a.student.penNumber || '—'}
                        </div>
                        <div className={a.hasValidApaar ? 'text-blue-700 font-bold' : 'text-slate-400'}>
                          APAAR: {a.student.apaarId || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        <div className={a.hasValidAadhar ? 'text-slate-800' : 'text-rose-600 font-bold'}>
                          UID: {a.student.aadharNo || 'Missing'}
                        </div>
                        <div className={a.hasValidSamagra ? 'text-slate-600' : 'text-amber-600'}>
                          SSSM: {a.student.sssmId || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <div className="w-16 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                a.completenessPct >= 90
                                  ? 'bg-emerald-500'
                                  : a.completenessPct >= 70
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${a.completenessPct}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold tabular-nums">{a.completenessPct}%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[200px]">
                        {a.missingLabelsHi.length === 0 ? (
                          <span className="text-emerald-700 font-bold text-[11px]">
                            ✓ {lang === 'hi' ? 'पूर्ण' : 'Complete'}
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {a.missingLabelsHi.slice(0, 3).map((lbl) => (
                              <span
                                key={lbl}
                                className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold"
                              >
                                {lbl}
                              </span>
                            ))}
                            {a.missingLabelsHi.length > 3 && (
                              <span className="text-[10px] font-bold text-slate-500">
                                +{a.missingLabelsHi.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleStudentVerified(a.student)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold cursor-pointer border ${
                            a.student.udiseVerified
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {a.student.udiseVerified ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{lang === 'hi' ? 'भरा हुआ' : 'Filled'}</span>
                            </>
                          ) : (
                            <span>{lang === 'hi' ? 'पेंडिंग' : 'Pending'}</span>
                          )}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openStudentEditor(a.student)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{lang === 'hi' ? 'एडिट' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyStudent(a)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            title="Copy student UDISE+ fields"
                          >
                            <ClipboardCopy className="w-3 h-3" />
                            <span>{copiedId === a.student.id ? '✓' : lang === 'hi' ? 'कॉपी' : 'Copy'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: DUPLICATES CHECK                                           */}
      {/* ================================================================= */}
      {activeTab === 'duplicates' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-black text-slate-900">
                {lang === 'hi' ? 'डुप्लिकेट छात्र जाँच (Duplicates Check)' : 'Duplicate Student Records Check'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'hi'
                  ? 'समान दाखिल-खारिज क्र., आधार, समग्र ID या PEN वाले छात्रों को UDISE+ पर भेजने से पहले पहचानें।'
                  : 'Detects duplicate Admission No., Aadhaar, Samagra ID, or PEN before uploading to UDISE+.'}
              </p>
            </div>
            <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-extrabold">
              {duplicateGroups.length} {lang === 'hi' ? 'समूह मिले' : 'groups found'}
            </span>
          </div>

          {duplicateGroups.length === 0 ? (
            <div className="p-8 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="text-sm font-black text-emerald-900">
                {lang === 'hi' ? 'कोई डुप्लिकेट छात्र नहीं मिला!' : 'Zero Duplicate Records Found!'}
              </div>
              <p className="text-xs text-emerald-700">
                {lang === 'hi'
                  ? 'सभी सक्रिय छात्रों के Admission No., Aadhaar, Samagra और PEN यूनिक हैं।'
                  : 'All active students have unique Admission Numbers, Aadhaar, Samagra ID, and PEN.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {duplicateGroups.map((grp, i) => (
                <div key={`${grp.value}_${i}`} className="border border-rose-200 rounded-xl overflow-hidden">
                  <div className="bg-rose-50 px-4 py-2.5 flex items-center justify-between">
                    <div className="text-xs font-extrabold text-rose-800 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{lang === 'hi' ? grp.reasonHi : grp.reasonEn}:</span>
                      <span className="font-mono px-2 py-0.5 bg-white rounded border border-rose-200">
                        {grp.value}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-rose-700">{grp.students.length} records</span>
                  </div>
                  <div className="divide-y divide-slate-100 bg-white">
                    {grp.students.map((st) => (
                      <div key={st.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-extrabold text-slate-900">
                            {st.firstName} {st.lastName}
                          </span>{' '}
                          <span className="text-slate-500">
                            ({st.className} • Father: {st.fatherName || '—'} • Adm: {st.admissionNo || '—'})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openStudentEditor(st)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{lang === 'hi' ? 'सुधारें' : 'Fix Now'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 6: DCF CLASS×CATEGORY & AGE-WISE 31 MARCH MATRICES + EXCEL    */}
      {/* ================================================================= */}
      {activeTab === 'dcf_reports' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-slate-900">
                {lang === 'hi'
                  ? 'UDISE+ आधिकारिक DCF मैट्रिक्स व 1-क्लिक Excel डाउनलोड'
                  : 'UDISE+ Official DCF Matrices & 1-Click Bulk Excel Exports'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'hi'
                  ? 'कक्षा × जाति × लिंग, 31 मार्च आयुवार (Table 4.2), तथा SDMS 3-शीट (GP + EP + FP) बल्क अपलोड फ़ाइल।'
                  : 'Class × Social Category × Gender, Age-Wise (31 March Cutoff), and SDMS 3-Sheet Bulk Upload workbook.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportSdmsBulk}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'SDMS 3-शीट छात्र Excel' : 'SDMS 3-Sheet Student Excel'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportSummaryDcf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-900 hover:bg-indigo-800 text-white text-xs font-extrabold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'DCF सारांश व आयुवार Excel' : 'DCF & Age-Wise Excel'}</span>
              </button>
            </div>
          </div>

          {/* Class × Category × Gender Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-black text-xs text-slate-800">
              {lang === 'hi'
                ? '1. कक्षावार सामाजिक वर्ग एवं लिंग नामांकन मैट्रिक्स (DCF Table 4.1)'
                : '1. Class × Social Category × Gender Enrollment Matrix (DCF Table 4.1)'}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-center border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="py-2 px-3 text-left">Class</th>
                    <th className="py-2 px-2">GEN (B/G)</th>
                    <th className="py-2 px-2">OBC (B/G)</th>
                    <th className="py-2 px-2">SC (B/G)</th>
                    <th className="py-2 px-2">ST (B/G)</th>
                    <th className="py-2 px-2">Minority</th>
                    <th className="py-2 px-2">BPL</th>
                    <th className="py-2 px-2">RTE</th>
                    <th className="py-2 px-2">CWSN</th>
                    <th className="py-2 px-2 bg-indigo-900">Boys</th>
                    <th className="py-2 px-2 bg-indigo-900">Girls</th>
                    <th className="py-2 px-3 bg-emerald-800">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {classCategoryMatrix.rows.map((r) => (
                    <tr key={r.className} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-left font-sans font-bold text-slate-900">{r.className}</td>
                      <td className="py-2 px-2">{r.genB}/{r.genG}</td>
                      <td className="py-2 px-2">{r.obcB}/{r.obcG}</td>
                      <td className="py-2 px-2">{r.scB}/{r.scG}</td>
                      <td className="py-2 px-2">{r.stB}/{r.stG}</td>
                      <td className="py-2 px-2">{r.minB + r.minG}</td>
                      <td className="py-2 px-2">{r.bplCount}</td>
                      <td className="py-2 px-2">{r.rteCount}</td>
                      <td className="py-2 px-2">{r.cwsnCount}</td>
                      <td className="py-2 px-2 font-bold text-blue-700">{r.totalB}</td>
                      <td className="py-2 px-2 font-bold text-pink-700">{r.totalG}</td>
                      <td className="py-2 px-3 font-black text-emerald-800 bg-emerald-50/50">{r.total}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100 font-black">
                    <td className="py-2.5 px-3 text-left font-sans">GRAND TOTAL</td>
                    <td className="py-2.5 px-2">{classCategoryMatrix.grand.genB}/{classCategoryMatrix.grand.genG}</td>
                    <td className="py-2.5 px-2">{classCategoryMatrix.grand.obcB}/{classCategoryMatrix.grand.obcG}</td>
                    <td className="py-2.5 px-2">{classCategoryMatrix.grand.scB}/{classCategoryMatrix.grand.scG}</td>
                    <td className="py-2.5 px-2">{classCategoryMatrix.grand.stB}/{classCategoryMatrix.grand.stG}</td>
                    <td className="py-2.5 px-2">{classCategoryMatrix.grand.minB + classCategoryMatrix.grand.minG}</td>
                    <td className="py-2.5 px-2">{classCategoryMatrix.grand.bplCount}</td>
                    <td className="py-2.5 px-2">{classCategoryMatrix.grand.rteCount}</td>
                    <td className="py-2.5 px-2">{classCategoryMatrix.grand.cwsnCount}</td>
                    <td className="py-2.5 px-2 text-blue-800">{classCategoryMatrix.grand.totalB}</td>
                    <td className="py-2.5 px-2 text-pink-800">{classCategoryMatrix.grand.totalG}</td>
                    <td className="py-2.5 px-3 text-emerald-900 bg-emerald-100">{classCategoryMatrix.grand.total}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Age-Wise 31 March Matrix */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-black text-xs text-slate-800">
              {lang === 'hi'
                ? '2. आयुवार नामांकन मैट्रिक्स — 31 मार्च कट-ऑफ़ (DCF Table 4.2)'
                : '2. Age-Wise Enrollment Matrix — 31 March Cutoff (DCF Table 4.2)'}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-center border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="py-2 px-3 text-left">Class</th>
                    {UDISE_AGE_BUCKETS.map((b) => (
                      <th key={b} className="py-2 px-1.5">{b}y</th>
                    ))}
                    <th className="py-2 px-2">No DOB</th>
                    <th className="py-2 px-3 bg-emerald-800">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {ageMatrix.rows.map((r) => (
                    <tr key={r.className} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-left font-sans font-bold text-slate-900">{r.className}</td>
                      {UDISE_AGE_BUCKETS.map((b) => {
                        const val = r.counts[b].boys + r.counts[b].girls;
                        return (
                          <td key={b} className={`py-2 px-1.5 ${val > 0 ? 'font-bold text-slate-900' : 'text-slate-300'}`}>
                            {val}
                          </td>
                        );
                      })}
                      <td className={`py-2 px-2 ${r.unknownDob > 0 ? 'text-rose-600 font-bold' : 'text-slate-300'}`}>
                        {r.unknownDob}
                      </td>
                      <td className="py-2 px-3 font-black text-emerald-800 bg-emerald-50/50">{r.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 7: STAFF / TEACHER UDISE+ PROFILE                             */}
      {/* ================================================================= */}
      {activeTab === 'staff' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
            <div>
              <h2 className="text-sm font-black text-slate-900">
                {lang === 'hi' ? 'UDISE+ शिक्षक एवं स्टाफ प्रोफाइल (Teacher Module)' : 'UDISE+ Staff & Teacher Profile'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'hi'
                  ? 'यहाँ से शिक्षक कोड, नियुक्ति प्रकार व B.Ed/D.El.Ed योग्यता अपडेट करें — Extension और Excel दोनों में ऑटो-सिंक होगा।'
                  : 'Update Teacher Code, Appointment Nature & Professional Qualification — syncs with Extension & Excel.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportTeacherExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-900 hover:bg-indigo-800 text-white text-xs font-extrabold cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'टीचर UDISE+ Excel डाउनलोड' : 'Export Teacher Excel'}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">{lang === 'hi' ? 'शिक्षक का नाम' : 'Teacher Name'}</th>
                  <th className="py-2.5 px-3">UDISE Code</th>
                  <th className="py-2.5 px-3">{lang === 'hi' ? 'लिंग / वर्ग' : 'Gender / Cat'}</th>
                  <th className="py-2.5 px-3">{lang === 'hi' ? 'नियुक्ति' : 'Appointment'}</th>
                  <th className="py-2.5 px-3">{lang === 'hi' ? 'योग्यता (Prof.)' : 'Qualification'}</th>
                  <th className="py-2.5 px-3">{lang === 'hi' ? 'आधार' : 'Aadhaar'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'hi' ? 'एडिट' : 'Edit'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {coreDirectory.teachers.map((t, idx) => {
                  const isEd = editingTeacherId === t.id && teacherDraft;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-extrabold text-slate-900">{t.name}</div>
                        <div className="text-[10.5px] text-slate-500">
                          {(Array.isArray(t.subjects) && t.subjects.length > 0 ? t.subjects.join(', ') : '') ||
                            t.designation ||
                            'Teacher'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {isEd ? (
                          <input
                            value={teacherDraft.udiseTeacherCode}
                            onChange={(e) => setTeacherDraft({ ...teacherDraft, udiseTeacherCode: e.target.value })}
                            className="w-28 px-2 py-1 border border-slate-300 rounded text-xs"
                          />
                        ) : (
                          t.udiseTeacherCode || t.employeeId || '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {isEd ? (
                          <div className="flex gap-1">
                            <select
                              value={teacherDraft.gender}
                              onChange={(e) => setTeacherDraft({ ...teacherDraft, gender: e.target.value })}
                              className="px-1.5 py-1 border border-slate-300 rounded text-xs"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                            </select>
                            <select
                              value={teacherDraft.socialCategory}
                              onChange={(e) => setTeacherDraft({ ...teacherDraft, socialCategory: e.target.value })}
                              className="px-1.5 py-1 border border-slate-300 rounded text-xs"
                            >
                              <option value="General">General</option>
                              <option value="OBC">OBC</option>
                              <option value="SC">SC</option>
                              <option value="ST">ST</option>
                            </select>
                          </div>
                        ) : (
                          `${t.gender || '—'} / ${t.socialCategory || '—'}`
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {isEd ? (
                          <select
                            value={teacherDraft.natureOfAppointment}
                            onChange={(e) =>
                              setTeacherDraft({
                                ...teacherDraft,
                                natureOfAppointment: e.target.value as NonNullable<Teacher['natureOfAppointment']>,
                              })
                            }
                            className="px-1.5 py-1 border border-slate-300 rounded text-xs"
                          >
                            {TEACHER_APPOINTMENT_OPTIONS.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        ) : (
                          t.natureOfAppointment || 'Regular'
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {isEd ? (
                          <select
                            value={teacherDraft.professionalQualification}
                            onChange={(e) =>
                              setTeacherDraft({ ...teacherDraft, professionalQualification: e.target.value })
                            }
                            className="px-1.5 py-1 border border-slate-300 rounded text-xs"
                          >
                            {TEACHER_PROF_QUAL_OPTIONS.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        ) : (
                          `${t.qualification || '—'} (${t.professionalQualification || 'B.Ed'})`
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {isEd ? (
                          <input
                            value={teacherDraft.aadharNo}
                            onChange={(e) => setTeacherDraft({ ...teacherDraft, aadharNo: e.target.value })}
                            className="w-28 px-2 py-1 border border-slate-300 rounded text-xs"
                            placeholder="12-digit"
                          />
                        ) : (
                          t.aadharNo || '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {isEd ? (
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => saveEditTeacher(t.id)}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTeacherId(null);
                                setTeacherDraft(null);
                              }}
                              className="px-2 py-1 rounded bg-slate-200 text-slate-700 font-bold cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditTeacher(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{lang === 'hi' ? 'एडिट' : 'Edit'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 8: ACTIVITY LOGS                                              */}
      {/* ================================================================= */}
      {activeTab === 'logs' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-black text-slate-900">
              {lang === 'hi' ? 'UDISE+ सिंक एवं गतिविधि लॉग्स (Activity Logs)' : 'UDISE+ Sync & Fill Activity Logs'}
            </h2>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLogs([]);
                  try {
                    localStorage.removeItem('mmps_udise_logs_v1');
                  } catch {
                    // ignore
                  }
                }}
                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
              >
                {lang === 'hi' ? 'लॉग साफ़ करें' : 'Clear Logs'}
              </button>
            )}
          </div>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              {lang === 'hi'
                ? 'अभी तक कोई UDISE+ गतिविधि दर्ज नहीं हुई है। जब आप डेटा सिंक, ऑटो-फिल या Excel डाउनलोड करेंगे तो यहाँ दिखेगा।'
                : 'No UDISE+ activity logged yet. Sync, auto-fill, and export actions will appear here.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {logs.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-extrabold text-slate-900">{item.action}</div>
                    <div className="text-slate-500 text-[11px]">{item.detail}</div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">{item.time}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* BILINGUAL DECLARATION / घोषणा CONSENT MODAL (like video 1:04!)    */}
      {/* ================================================================= */}
      {showDeclarationModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-black flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                <span>Declaration / घोषणा</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowDeclarationModal(false)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-700 leading-relaxed">
              <p>
                I confirm that I am an authorised user of this school&apos;s UDISE+ portal account and have the
                school&apos;s consent to fill student and staff records using this helper. I understand that{' '}
                <strong>I must log in myself</strong>, review every filled form, and press{' '}
                <strong>Save / Submit</strong> myself.
              </p>
              <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-medium">
                मैं पुष्टि करता/करती हूँ कि मैं इस विद्यालय के UDISE+ पोर्टल खाते का अधिकृत उपयोगकर्ता हूँ। मैं समझता/समझती हूँ
                कि पोर्टल पर लॉगिन (ID, Password, Captcha/OTP) मुझे स्वयं करना होगा तथा ऑटो-फिल हुए प्रत्येक छात्र/स्टाफ डेटा की
                जाँच करके अंतिम Save / Submit भी मैं स्वयं करूँगा/करूँगी।
              </p>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={declarationChecked}
                  onChange={(e) => setDeclarationChecked(e.target.checked)}
                  className="w-4 h-4 accent-orange-600"
                />
                <span className="font-extrabold text-slate-900">I agree / मैं सहमत हूँ</span>
              </label>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeclarationModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <a
                href={declarationChecked ? UDISE_PORTAL_URL : undefined}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (!declarationChecked) {
                    e.preventDefault();
                    return;
                  }
                  setDeclarationConfirmed(true);
                  setShowDeclarationModal(false);
                  handleSyncToExtension();
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold text-white transition-colors ${
                  declarationChecked
                    ? 'bg-orange-600 hover:bg-orange-700 cursor-pointer'
                    : 'bg-orange-300 pointer-events-none'
                }`}
              >
                <span>Proceed / आगे बढ़ें</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* QUICK INLINE STUDENT UDISE+ EDITOR MODAL                          */}
      {/* ================================================================= */}
      {editingStudent && editForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-indigo-950 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black">
                  {editingStudent.firstName} {editingStudent.lastName} — UDISE+ Profile
                </h3>
                <p className="text-[11px] text-indigo-200">
                  {editingStudent.className} • Admission No: {editingStudent.admissionNo || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingStudent(null);
                  setEditForm(null);
                }}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">UDISE+ PEN (11 Digits)</label>
                <input
                  value={editForm.penNumber}
                  onChange={(e) => setEditForm({ ...editForm, penNumber: e.target.value })}
                  maxLength={11}
                  placeholder="11-digit PEN"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">APAAR ID (12 Digits)</label>
                <input
                  value={editForm.apaarId}
                  onChange={(e) => setEditForm({ ...editForm, apaarId: e.target.value })}
                  maxLength={12}
                  placeholder="12-digit APAAR"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Aadhaar Number (12 Digits)</label>
                <input
                  value={editForm.aadharNo}
                  onChange={(e) => setEditForm({ ...editForm, aadharNo: e.target.value })}
                  maxLength={12}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Samagra ID (9 Digits)</label>
                <input
                  value={editForm.sssmId}
                  onChange={(e) => setEditForm({ ...editForm, sssmId: e.target.value })}
                  maxLength={9}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={editForm.dob}
                  onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Gender</label>
                <select
                  value={editForm.gender}
                  onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Father&apos;s Name</label>
                <input
                  value={editForm.fatherName}
                  onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Mother&apos;s Name</label>
                <input
                  value={editForm.motherName}
                  onChange={(e) => setEditForm({ ...editForm, motherName: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Social Category</label>
                <select
                  value={editForm.caste}
                  onChange={(e) => setEditForm({ ...editForm, caste: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="General">General</option>
                  <option value="OBC">OBC</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Guardian Mobile</label>
                <input
                  value={editForm.guardianPhone}
                  onChange={(e) => setEditForm({ ...editForm, guardianPhone: e.target.value })}
                  maxLength={10}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Religion</label>
                <select
                  value={editForm.religion}
                  onChange={(e) => setEditForm({ ...editForm, religion: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  {RELIGION_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Minority Group</label>
                <select
                  value={editForm.minorityGroup}
                  onChange={(e) => setEditForm({ ...editForm, minorityGroup: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  {MINORITY_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Mother Tongue</label>
                <select
                  value={editForm.motherTongue}
                  onChange={(e) => setEditForm({ ...editForm, motherTongue: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  {MOTHER_TONGUE_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Medium of Instruction</label>
                <select
                  value={editForm.mediumOfInstruction}
                  onChange={(e) => setEditForm({ ...editForm, mediumOfInstruction: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  {MEDIUM_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Previous Year Status</label>
                <select
                  value={editForm.previousYearStatus}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      previousYearStatus: e.target.value as NonNullable<Student['previousYearStatus']>,
                    })
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  {PREV_YEAR_STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Attendance Days</label>
                  <input
                    type="number"
                    value={editForm.previousYearAttendanceDays}
                    onChange={(e) => setEditForm({ ...editForm, previousYearAttendanceDays: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Marks %</label>
                  <input
                    type="number"
                    value={editForm.previousYearPercent}
                    onChange={(e) => setEditForm({ ...editForm, previousYearPercent: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100">
                <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.isBpl}
                    onChange={(e) => setEditForm({ ...editForm, isBpl: e.target.checked })}
                    className="w-4 h-4 accent-indigo-700"
                  />
                  <span>BPL Family</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.isRteStudent}
                    onChange={(e) => setEditForm({ ...editForm, isRteStudent: e.target.checked })}
                    className="w-4 h-4 accent-indigo-700"
                  />
                  <span>RTE 25% Quota</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.isCwsn}
                    onChange={(e) => setEditForm({ ...editForm, isCwsn: e.target.checked })}
                    className="w-4 h-4 accent-indigo-700"
                  />
                  <span>CWSN (Special Need)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700 cursor-pointer ml-auto">
                  <input
                    type="checkbox"
                    checked={editForm.udiseVerified}
                    onChange={(e) => setEditForm({ ...editForm, udiseVerified: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span>{lang === 'hi' ? 'UDISE+ पोर्टल पर भरा हुआ' : 'Filled on UDISE+ Portal'}</span>
                </label>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingStudent(null);
                  setEditForm(null);
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={saveStudentEditor}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-indigo-900 hover:bg-indigo-800 text-white text-xs font-extrabold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'सेव करें' : 'Save UDISE+ Profile'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
