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
  strictAdminAllowOnly: true,
  allowStudentPortalResult: false,
  studentPortalAllowIds: [],
  requireFeesClear: true,
  requireIdentityCheck: true,
  publishedExamIds: [],
  allowStudentIds: [],
  blockStudentIds: [],
  studentRemarks: {},
  portalHeadingHi: 'आधिकारिक ऑनलाइन परीक्षा परिणाम पोर्टल',
  portalHeadingEn: 'Official Online Examination Result Portal',
  releaseDateLabel: '',
  scheduledReleaseAt: '',
  showCountdown: true,
  showStatsRibbon: true,
  showToppersPreview: false,
  showGradingScale: true,
  showFaqHelp: true,
  tickerTextHi:
    '📢 आधिकारिक परीक्षा परिणाम लिंक पर अपना रोल नंबर व जन्म तिथि दर्ज कर ऑनलाइन मार्कशीट देखें व PDF डाउनलोड करें। किसी सहायता हेतु विद्यालय कार्यालय से संपर्क करें।',
  tickerTextEn:
    '📢 Enter your Roll Number and Date of Birth on this official portal to view & download your provisional marksheet PDF. Contact the school office for help.',
  helplineHours: '9:00 AM – 2:30 PM (Mon–Sat)',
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
    strictAdminAllowOnly:
      typeof obj.strictAdminAllowOnly === 'boolean'
        ? obj.strictAdminAllowOnly
        : DEFAULT_ONLINE_RESULT_CONFIG.strictAdminAllowOnly,
    allowStudentPortalResult:
      typeof obj.allowStudentPortalResult === 'boolean'
        ? obj.allowStudentPortalResult
        : DEFAULT_ONLINE_RESULT_CONFIG.allowStudentPortalResult,
    studentPortalAllowIds: strArr(obj.studentPortalAllowIds),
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
    scheduledReleaseAt:
      typeof obj.scheduledReleaseAt === 'string' &&
      obj.scheduledReleaseAt.trim() &&
      Number.isFinite(Date.parse(obj.scheduledReleaseAt.trim()))
        ? obj.scheduledReleaseAt.trim()
        : '',
    showCountdown:
      typeof obj.showCountdown === 'boolean'
        ? obj.showCountdown
        : DEFAULT_ONLINE_RESULT_CONFIG.showCountdown,
    showStatsRibbon:
      typeof obj.showStatsRibbon === 'boolean'
        ? obj.showStatsRibbon
        : DEFAULT_ONLINE_RESULT_CONFIG.showStatsRibbon,
    showToppersPreview:
      typeof obj.showToppersPreview === 'boolean'
        ? obj.showToppersPreview
        : DEFAULT_ONLINE_RESULT_CONFIG.showToppersPreview,
    showGradingScale:
      typeof obj.showGradingScale === 'boolean'
        ? obj.showGradingScale
        : DEFAULT_ONLINE_RESULT_CONFIG.showGradingScale,
    showFaqHelp:
      typeof obj.showFaqHelp === 'boolean'
        ? obj.showFaqHelp
        : DEFAULT_ONLINE_RESULT_CONFIG.showFaqHelp,
    tickerTextHi:
      typeof obj.tickerTextHi === 'string' && obj.tickerTextHi.trim()
        ? obj.tickerTextHi.trim().slice(0, 260)
        : DEFAULT_ONLINE_RESULT_CONFIG.tickerTextHi,
    tickerTextEn:
      typeof obj.tickerTextEn === 'string' && obj.tickerTextEn.trim()
        ? obj.tickerTextEn.trim().slice(0, 260)
        : DEFAULT_ONLINE_RESULT_CONFIG.tickerTextEn,
    helplineHours:
      typeof obj.helplineHours === 'string' && obj.helplineHours.trim()
        ? obj.helplineHours.trim().slice(0, 80)
        : DEFAULT_ONLINE_RESULT_CONFIG.helplineHours,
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

export interface CountdownParts {
  isScheduled: boolean;
  isLive: boolean;
  totalMsRemaining: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function getCountdownParts(
  scheduledReleaseAt?: string,
  nowMs = Date.now()
): CountdownParts {
  if (!scheduledReleaseAt) {
    return { isScheduled: false, isLive: true, totalMsRemaining: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const targetMs = Date.parse(scheduledReleaseAt);
  if (!Number.isFinite(targetMs)) {
    return { isScheduled: false, isLive: true, totalMsRemaining: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { isScheduled: true, isLive: true, totalMsRemaining: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { isScheduled: true, isLive: false, totalMsRemaining: diff, days, hours, minutes, seconds };
}

export function formatScheduledDateTime(
  scheduledReleaseAt?: string,
  lang: 'hi' | 'en' = 'hi'
): string {
  if (!scheduledReleaseAt) return '';
  const dt = new Date(scheduledReleaseAt);
  if (!Number.isFinite(dt.getTime())) return '';
  try {
    return dt.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return dt.toLocaleString();
  }
}

export const GRADING_SCALE_ROWS = [
  { range: '91% – 100%', grade: 'A1', labelHi: 'उत्कृष्ट (Outstanding)', labelEn: 'Outstanding' },
  { range: '81% – 90%', grade: 'A2', labelHi: 'अति उत्तम (Excellent)', labelEn: 'Excellent' },
  { range: '71% – 80%', grade: 'B1', labelHi: 'बहुत अच्छा (Very Good)', labelEn: 'Very Good' },
  { range: '61% – 70%', grade: 'B2', labelHi: 'अच्छा (Good)', labelEn: 'Good' },
  { range: '51% – 60%', grade: 'C1', labelHi: 'संतोषजनक (Above Avg)', labelEn: 'Above Average' },
  { range: '41% – 50%', grade: 'C2', labelHi: 'औसत (Average)', labelEn: 'Average' },
  { range: '33% – 40%', grade: 'D', labelHi: 'उत्तीर्ण (Pass)', labelEn: 'Pass' },
  { range: 'Below 33%', grade: 'E', labelHi: 'सुधार आवश्यक', labelEn: 'Needs Improvement' },
];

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
  | 'ADMIN_BLOCKED'
  | 'ADMIN_APPROVAL_REQUIRED';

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
  // Strict Admin Allow-Only Mode (default true): ONLY explicitly Admin-allowed students can view results online
  if (config.strictAdminAllowOnly !== false) {
    return { canView: false, reason: 'ADMIN_APPROVAL_REQUIRED' };
  }
  if (!config.requireFeesClear) {
    return { canView: true, reason: 'FEE_GATE_OFF' };
  }
  if (feePending <= 0) {
    return { canView: true, reason: 'FEE_CLEAR' };
  }
  return { canView: false, reason: 'FEE_DUE' };
}

export type StudentPortalResultReason =
  | 'PORTAL_ADMIN_ALLOWED'
  | 'PORTAL_GLOBAL_ALLOWED'
  | 'ADMIN_BLOCKED'
  | 'PORTAL_RESTRICTED';

/**
 * Evaluates whether a student is allowed to see Result & Marksheet / Report Card
 * directly inside the Student Portal (and Combined Siblings Dashboard).
 * Default is FALSE (restricted — students are directed to Online Result Portal).
 */
export function evaluateStudentPortalResultAccess(
  studentId: string,
  feePending: number,
  config: OnlineResultConfig
): { canViewOnPortal: boolean; reason: StudentPortalResultReason } {
  const isBlocked = (config.blockStudentIds || []).includes(studentId);
  if (isBlocked) {
    return { canViewOnPortal: false, reason: 'ADMIN_BLOCKED' };
  }
  const isExplicitlyPortalAllowed = (config.studentPortalAllowIds || []).includes(studentId);
  if (isExplicitlyPortalAllowed) {
    return { canViewOnPortal: true, reason: 'PORTAL_ADMIN_ALLOWED' };
  }
  if (config.allowStudentPortalResult === true) {
    const onlineAccess = evaluateStudentResultAccess(studentId, feePending, config);
    if (onlineAccess.canView) {
      return { canViewOnPortal: true, reason: 'PORTAL_GLOBAL_ALLOWED' };
    }
  }
  return { canViewOnPortal: false, reason: 'PORTAL_RESTRICTED' };
}

export function isExamPublishedOnline(
  exam: Exam,
  config: OnlineResultConfig
): boolean {
  if ((config.publishedExamIds || []).includes(exam.id)) return true;
  if (exam.status === 'RESULT_PUBLISHED') return true;
  return false;
}

/**
 * Returns exams that should be live on the Online Result Portal.
 * - If Admin explicitly published one or more exams, returns those exact exams.
 * - If Admin enabled the portal and the scheduled release time is already LIVE (e.g. 28 Dec passed)
 *   but no individual exam checkboxes were clicked yet, automatically surfaces exams that have
 *   marks entered (falling back to all configured exams) so the live portal NEVER shows a dead empty screen.
 */
export function getEffectivePublishedExams(
  allExams: Exam[],
  allMarks: ExamMark[],
  config: OnlineResultConfig,
  isReleaseTimeLive: boolean
): { exams: Exam[]; isAutoFallback: boolean } {
  const safeExams = Array.isArray(allExams) ? allExams : [];
  if (safeExams.length === 0) {
    return { exams: [], isAutoFallback: false };
  }

  const explicit = safeExams.filter((ex) => isExamPublishedOnline(ex, config));
  if (explicit.length > 0) {
    return { exams: explicit, isAutoFallback: false };
  }

  if (config.isPortalEnabled && isReleaseTimeLive) {
    const examIdsWithMarks = new Set((allMarks || []).map((m) => m.examId));
    const withMarks = safeExams.filter((ex) => examIdsWithMarks.has(ex.id));
    if (withMarks.length > 0) {
      return { exams: withMarks, isAutoFallback: true };
    }
    return { exams: safeExams, isAutoFallback: true };
  }

  return { exams: [], isAutoFallback: false };
}

export interface GroupedOnlineExam {
  groupKey: string;
  name: string;
  academicYear: string;
  examIds: string[];
  classNames: string[];
  exams: Exam[];
}

/**
 * Groups per-class exam records that share the same exam name & academic session
 * (e.g., "Half Yearly Exam 2026" across Nursery..Class 8) into clean selectable exam groups.
 */
export function groupPublishedExams(exams: Exam[]): GroupedOnlineExam[] {
  const map = new Map<string, GroupedOnlineExam>();
  (exams || []).forEach((ex) => {
    const cleanName = (ex.name || '').trim();
    const cleanYear = (ex.academicYear || '').trim();
    const key = `${cleanName.toLowerCase()}|||${cleanYear.toLowerCase()}`;
    const existing = map.get(key);
    if (existing) {
      existing.examIds.push(ex.id);
      if (ex.className && !existing.classNames.includes(ex.className)) {
        existing.classNames.push(ex.className);
      }
      existing.exams.push(ex);
    } else {
      map.set(key, {
        groupKey: key,
        name: cleanName || 'Examination',
        academicYear: cleanYear,
        examIds: [ex.id],
        classNames: ex.className ? [ex.className] : [],
        exams: [ex],
      });
    }
  });
  return Array.from(map.values());
}

/**
 * Normalizes a roll number or admission number for forgiving exact matching
 * (e.g., "01" matches "1", "ADM-005" matches "adm005", trims whitespace).
 */
export function isRollOrAdmMatch(student: Student, rawQuery: string): boolean {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return false;
  const qCompact = q.replace(/[\s-]+/g, '');
  const qNumeric = /^\d+$/.test(q) ? String(Number(q)) : null;

  const roll = String(student.rollNo || '').trim().toLowerCase();
  const rollCompact = roll.replace(/[\s-]+/g, '');
  const rollNumeric = /^\d+$/.test(roll) ? String(Number(roll)) : null;

  const adm = String(student.admissionNo || '').trim().toLowerCase();
  const admCompact = adm.replace(/[\s-]+/g, '');

  if (roll && (roll === q || rollCompact === qCompact)) return true;
  if (qNumeric !== null && rollNumeric !== null && qNumeric === rollNumeric) return true;
  if (adm && (adm === q || admCompact === qCompact)) return true;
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
  const rawMarks = (allMarks || []).filter(
    (m) => m.examId === exam.id && m.studentId === student.id
  );
  // Deduplicate by normalized subject name (keep latest entry) for 100% accurate totals
  const bySubject = new Map<string, ExamMark>();
  rawMarks.forEach((m) => {
    const key = String(m.subject || '').trim().toLowerCase();
    if (key) bySubject.set(key, m);
  });
  const marks = Array.from(bySubject.values());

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
