import {
  CoreDirectoryPayload,
  Exam,
  ExamMark,
  FinanceDataPayload,
  OnlineResultConfig,
  RouteFeeGroup,
  Student,
  StudentsDataPayload,
} from '../types/erp';

export const DEFAULT_ONLINE_RESULT_CONFIG: OnlineResultConfig = {
  isPortalEnabled: true,
  requireFeesClear: true,
  requireIdentityCheck: true,
  publishedExamIds: [],
  allowStudentIds: [],
  blockStudentIds: [],
  studentRemarks: {},
  portalHeadingHi: 'आधिकारिक ऑनलाइन परीक्षा परिणाम पोर्टल',
  portalHeadingEn: 'Official Online Examination Result Portal',
  releaseDateLabel: '',
  customNoticeHi:
    'ऑनलाइन परिणाम देखने एवं डाउनलोड करने के लिए विद्यालय की संपूर्ण फीस जमा (Clear) होना अनिवार्य है। किसी विशेष परिस्थिति में विद्यालय कार्यालय (Admin) से संपर्क करें।',
  customNoticeEn:
    'School fees must be cleared to view and download the official online marksheet. For special approval, please contact the school office.',
};

export function normalizeOnlineResultConfig(raw: unknown): OnlineResultConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_ONLINE_RESULT_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const strArr = (val: unknown): string[] =>
    Array.isArray(val)
      ? Array.from(new Set(val.map((x) => String(x || '').trim()).filter(Boolean)))
      : [];

  const studentRemarks: Record<string, string> = {};
  if (obj.studentRemarks && typeof obj.studentRemarks === 'object' && !Array.isArray(obj.studentRemarks)) {
    Object.entries(obj.studentRemarks as Record<string, unknown>).forEach(([k, v]) => {
      if (k && typeof v === 'string' && v.trim()) {
        studentRemarks[k] = v.trim().slice(0, 180);
      }
    });
  }

  return {
    isPortalEnabled:
      typeof obj.isPortalEnabled === 'boolean'
        ? obj.isPortalEnabled
        : DEFAULT_ONLINE_RESULT_CONFIG.isPortalEnabled,
    requireFeesClear:
      typeof obj.requireFeesClear === 'boolean'
        ? obj.requireFeesClear
        : DEFAULT_ONLINE_RESULT_CONFIG.requireFeesClear,
    requireIdentityCheck:
      typeof obj.requireIdentityCheck === 'boolean'
        ? obj.requireIdentityCheck
        : DEFAULT_ONLINE_RESULT_CONFIG.requireIdentityCheck,
    publishedExamIds: strArr(obj.publishedExamIds),
    allowStudentIds: strArr(obj.allowStudentIds),
    blockStudentIds: strArr(obj.blockStudentIds),
    studentRemarks,
    portalHeadingHi:
      typeof obj.portalHeadingHi === 'string' && obj.portalHeadingHi.trim()
        ? obj.portalHeadingHi.trim().slice(0, 120)
        : DEFAULT_ONLINE_RESULT_CONFIG.portalHeadingHi,
    portalHeadingEn:
      typeof obj.portalHeadingEn === 'string' && obj.portalHeadingEn.trim()
        ? obj.portalHeadingEn.trim().slice(0, 120)
        : DEFAULT_ONLINE_RESULT_CONFIG.portalHeadingEn,
    releaseDateLabel:
      typeof obj.releaseDateLabel === 'string' ? obj.releaseDateLabel.trim().slice(0, 80) : '',
    customNoticeHi:
      typeof obj.customNoticeHi === 'string' && obj.customNoticeHi.trim()
        ? obj.customNoticeHi.trim().slice(0, 320)
        : DEFAULT_ONLINE_RESULT_CONFIG.customNoticeHi,
    customNoticeEn:
      typeof obj.customNoticeEn === 'string' && obj.customNoticeEn.trim()
        ? obj.customNoticeEn.trim().slice(0, 320)
        : DEFAULT_ONLINE_RESULT_CONFIG.customNoticeEn,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

export interface StudentFeeClearanceSummary {
  classAnnualFee: number;
  lastDues: number;
  otherChargesBilled: number;
  totalDiscount: number;
  netAnnualPayable: number;
  totalPaid: number;
  pendingTotal: number;
  isFeeCleared: boolean;
}

/**
 * Computes the student's live pending dues using the exact same formula as FinanceView.
 */
export function computeStudentFeeSummary(
  student: Student,
  coreDirectory: CoreDirectoryPayload,
  studentsData: StudentsDataPayload,
  financeData: FinanceDataPayload
): StudentFeeClearanceSummary {
  const villageCategories: RouteFeeGroup[] =
    Array.isArray(coreDirectory.routeFeeGroups) && coreDirectory.routeFeeGroups.length > 0
      ? coreDirectory.routeFeeGroups
      : [];

  const assignedVillageName = String(
    studentsData.studentRouteMap?.[student.id] || student.busRouteId || ''
  ).toLowerCase();

  const villageGroup =
    villageCategories.find((g) => g.name.toLowerCase() === assignedVillageName) ||
    villageCategories[0];

  const structureFee = financeData.feeStructures?.find(
    (fs) => fs.className.toLowerCase() === student.className.toLowerCase()
  );

  const categoryClassFee = Number(
    villageGroup?.classFees?.[student.className] ??
      structureFee?.tuitionFee ??
      0
  );

  const customFee = studentsData.studentCustomFees?.[student.id];
  const classAnnualFee =
    customFee !== undefined && Number(customFee) >= 0
      ? Number(customFee)
      : categoryClassFee;

  const lastDues = Number(studentsData.studentPreviousDues?.[student.id] ?? 0);
  const concessionDiscount =
    student.isFeeConcession && Number(student.concessionPercent) > 0
      ? Math.round((classAnnualFee * Number(student.concessionPercent)) / 100)
      : 0;
  const fixedDiscount = Number(studentsData.studentDiscounts?.[student.id] ?? 0);

  const studentRecords = (financeData.feeRecords || []).filter(
    (r) => r.studentId === student.id
  );
  const totalPaid = studentRecords.reduce(
    (acc, r) => acc + Number(r.amount || 0),
    0
  );
  const receiptDiscountsTotal = studentRecords.reduce(
    (acc, r) => acc + Number(r.discountAmount || 0),
    0
  );
  const otherChargesBilled = studentRecords.reduce(
    (acc, r) => acc + Number(r.otherAmount || 0),
    0
  );

  const grossAnnualPayable = classAnnualFee + lastDues + otherChargesBilled;
  const totalDiscount = concessionDiscount + fixedDiscount + receiptDiscountsTotal;
  const netAnnualPayable = Math.max(0, grossAnnualPayable - totalDiscount);
  const pendingTotal = Math.max(0, netAnnualPayable - totalPaid);

  return {
    classAnnualFee,
    lastDues,
    otherChargesBilled,
    totalDiscount,
    netAnnualPayable,
    totalPaid,
    pendingTotal,
    isFeeCleared: pendingTotal <= 0,
  };
}

export type ResultAccessReason =
  | 'FEE_CLEAR'
  | 'ADMIN_ALLOWED'
  | 'FEE_GATE_OFF'
  | 'FEE_DUE'
  | 'ADMIN_BLOCKED';

export function evaluateStudentResultAccess(
  studentId: string,
  feePending: number,
  config: OnlineResultConfig
): { canView: boolean; reason: ResultAccessReason } {
  const isBlocked = (config.blockStudentIds || []).includes(studentId);
  if (isBlocked) {
    return { canView: false, reason: 'ADMIN_BLOCKED' };
  }
  const isAllowed = (config.allowStudentIds || []).includes(studentId);
  if (isAllowed) {
    return { canView: true, reason: 'ADMIN_ALLOWED' };
  }
  if (!config.requireFeesClear) {
    return { canView: true, reason: 'FEE_GATE_OFF' };
  }
  if (feePending <= 0) {
    return { canView: true, reason: 'FEE_CLEAR' };
  }
  return { canView: false, reason: 'FEE_DUE' };
}

export function isExamPublishedOnline(
  exam: Exam,
  config: OnlineResultConfig
): boolean {
  if ((config.publishedExamIds || []).includes(exam.id)) return true;
  if (exam.status === 'RESULT_PUBLISHED') return true;
  return false;
}

export function getGradeFromPercent(pct: number): string {
  if (pct >= 91) return 'A1';
  if (pct >= 81) return 'A2';
  if (pct >= 71) return 'B1';
  if (pct >= 61) return 'B2';
  if (pct >= 51) return 'C1';
  if (pct >= 41) return 'C2';
  if (pct >= 33) return 'D';
  return 'E';
}

export interface MarksheetSubjectRow {
  subject: string;
  maxTheory: number;
  theory: number;
  maxPractical: number;
  practical: number;
  maxMarks: number;
  obtainedMarks: number;
  isAbsent: boolean;
  percent: number;
  grade: string;
  passed: boolean;
}

export interface ExamMarksheetSummary {
  rows: MarksheetSubjectRow[];
  totalMax: number;
  totalObtained: number;
  percentage: number;
  divisionEn: string;
  divisionHi: string;
  overallStatus: 'PASS' | 'SUPPLEMENTARY' | 'FAIL' | 'AWAITING_MARKS';
  overallGrade: string;
  failedCount: number;
  verificationCode: string;
}

export function computeExamMarksheetSummary(
  student: Student,
  exam: Exam,
  allMarks: ExamMark[]
): ExamMarksheetSummary {
  const passingPct = Number(exam.passingPercent || 33);
  const marks = (allMarks || []).filter(
    (m) => m.examId === exam.id && m.studentId === student.id
  );

  const rows: MarksheetSubjectRow[] = marks.map((m) => {
    const maxMarks = Math.max(1, Number(m.maxMarks || 100));
    const isAbsent = Boolean(m.isAbsent);
    const obtainedMarks = isAbsent ? 0 : Math.max(0, Number(m.obtainedMarks || 0));
    const maxTheory = Number(m.maxTheoryMarks ?? maxMarks);
    const maxPractical = Number(m.maxPracticalMarks ?? 0);
    const theory = isAbsent
      ? 0
      : m.theoryMarks !== undefined
      ? Number(m.theoryMarks)
      : obtainedMarks;
    const practical = isAbsent ? 0 : Number(m.practicalMarks ?? 0);
    const percent = Math.round((obtainedMarks / maxMarks) * 1000) / 10;
    const passed = !isAbsent && percent >= passingPct;
    return {
      subject: m.subject,
      maxTheory,
      theory,
      maxPractical,
      practical,
      maxMarks,
      obtainedMarks,
      isAbsent,
      percent,
      grade: m.grade || (isAbsent ? 'AB' : getGradeFromPercent(percent)),
      passed,
    };
  });

  const totalMax = rows.reduce((sum, r) => sum + r.maxMarks, 0);
  const totalObtained = rows.reduce((sum, r) => sum + r.obtainedMarks, 0);
  const percentage =
    totalMax > 0 ? Math.round((totalObtained / totalMax) * 10000) / 100 : 0;
  const failedCount = rows.filter((r) => !r.passed).length;

  let overallStatus: ExamMarksheetSummary['overallStatus'] = 'AWAITING_MARKS';
  if (rows.length > 0) {
    if (failedCount === 0 && percentage >= passingPct) overallStatus = 'PASS';
    else if (failedCount <= 2) overallStatus = 'SUPPLEMENTARY';
    else overallStatus = 'FAIL';
  }

  let divisionEn = '—';
  let divisionHi = '—';
  if (overallStatus === 'PASS') {
    if (percentage >= 75) {
      divisionEn = 'First Division (Distinction)';
      divisionHi = 'प्रथम श्रेणी (विशेष योग्यता सहित)';
    } else if (percentage >= 60) {
      divisionEn = 'First Division';
      divisionHi = 'प्रथम श्रेणी';
    } else if (percentage >= 45) {
      divisionEn = 'Second Division';
      divisionHi = 'द्वितीय श्रेणी';
    } else {
      divisionEn = 'Third Division';
      divisionHi = 'तृतीय श्रेणी';
    }
  } else if (overallStatus === 'SUPPLEMENTARY') {
    divisionEn = 'Supplementary';
    divisionHi = 'पूरक (सप्लीमेंट्री)';
  } else if (overallStatus === 'FAIL') {
    divisionEn = 'Needs Improvement';
    divisionHi = 'अनुत्तीर्ण';
  }

  // Deterministic lightweight verification reference (non-cryptographic display ID)
  const seed = `${exam.id}|${student.id}|${student.rollNo}|${totalObtained}|${totalMax}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const verificationCode = `MMPS-R${String(hash % 900000 + 100000)}-${(
    student.admissionNo || 'STU'
  )
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(-4)
    .toUpperCase()}`;

  return {
    rows,
    totalMax,
    totalObtained,
    percentage,
    divisionEn,
    divisionHi,
    overallStatus,
    overallGrade: rows.length > 0 ? getGradeFromPercent(percentage) : '—',
    failedCount,
    verificationCode,
  };
}

/**
 * Normalizes flexible DOB formats (YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY) to YYYY-MM-DD for matching.
 */
export function normalizeDobForMatch(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return '';
}

export function getOfficialOnlineResultUrl(): string {
  return 'https://www.mmpsnagora.in/?portal=result';
}

export function getLiveOnlineResultUrl(): string {
  if (typeof window === 'undefined') return getOfficialOnlineResultUrl();
  return `${window.location.origin}/?portal=result`;
}
