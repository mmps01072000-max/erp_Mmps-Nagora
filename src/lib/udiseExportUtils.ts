import * as XLSX from 'xlsx';
import {
  ExamMark,
  SchoolClass,
  SchoolSettings,
  Student,
  StudentAttendanceRecord,
  Teacher,
  TransportRoute,
} from '../types/erp';
import { exportStyledExcelWorkbook } from './styledExcelUtils';

export type UdiseAuditStatus = 'READY' | 'WARNING' | 'INCOMPLETE';

export interface StudentUdiseAudit {
  student: Student;
  fullName: string;
  completenessPct: number;
  status: UdiseAuditStatus;
  missingKeys: string[];
  missingLabelsHi: string[];
  computedAttendanceDays: number;
  computedExamPct: number | null;
  ageOnMarch31: number | null;
  hasValidAadhar: boolean;
  hasValidSamagra: boolean;
  hasValidPen: boolean;
  hasValidApaar: boolean;
  hasValidMobile: boolean;
}

export interface UdiseClassMatrixRow {
  className: string;
  genB: number;
  genG: number;
  obcB: number;
  obcG: number;
  scB: number;
  scG: number;
  stB: number;
  stG: number;
  minB: number;
  minG: number;
  bplCount: number;
  cwsnCount: number;
  rteCount: number;
  totalB: number;
  totalG: number;
  total: number;
}

export const UDISE_AGE_BUCKETS = [
  '<5',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '11',
  '12',
  '13',
  '14',
  '15',
  '16+',
] as const;

export type UdiseAgeBucket = (typeof UDISE_AGE_BUCKETS)[number];

export interface UdiseAgeMatrixRow {
  className: string;
  counts: Record<UdiseAgeBucket, { boys: number; girls: number }>;
  unknownDob: number;
  totalBoys: number;
  totalGirls: number;
  total: number;
}

export function sanitizeDigits(val?: string | number | null, maxLen?: number): string {
  const digits = String(val ?? '').replace(/\D/g, '');
  return typeof maxLen === 'number' ? digits.slice(0, maxLen) : digits;
}

export function isFemaleGender(gender?: string): boolean {
  const g = (gender || '').trim().toUpperCase();
  return g === 'FEMALE' || g === 'F' || g === 'GIRL' || g.includes('बालिका') || g.includes('महिला');
}

export function formatUdiseGenderCode(gender?: string): string {
  if (isFemaleGender(gender)) return '2 - Female';
  const g = (gender || '').trim().toUpperCase();
  if (g === 'OTHER' || g === 'TRANSGENDER') return '3 - Transgender';
  return '1 - Male';
}

export function normalizeUdiseSocialCategory(caste?: string): 'General' | 'OBC' | 'SC' | 'ST' {
  const c = (caste || '').trim().toUpperCase();
  if (c.includes('ST') || c.includes('TRIBE') || c.includes('जनजाति')) return 'ST';
  if (c.includes('SC') || c.includes('SCHEDULED') || c.includes('अनुसूचित')) return 'SC';
  if (c.includes('OBC') || c.includes('पिछड़ा')) return 'OBC';
  return 'General';
}

export function inferMinorityGroup(student: Student): string {
  if (student.minorityGroup && student.minorityGroup.trim()) {
    return student.minorityGroup.trim();
  }
  const rel = (student.religion || '').trim().toLowerCase();
  const caste = (student.caste || '').trim().toLowerCase();
  if (rel.includes('muslim') || rel.includes('islam') || caste.includes('muslim')) return 'Muslim';
  if (rel.includes('christian')) return 'Christian';
  if (rel.includes('sikh')) return 'Sikh';
  if (rel.includes('jain')) return 'Jain';
  if (rel.includes('buddh')) return 'Buddhist';
  if (rel.includes('parsi')) return 'Parsi';
  if (caste.includes('min') || caste.includes('अल्पसंख्यक')) return 'Muslim';
  return 'NA (Not Applicable)';
}

export function isMinorityStudent(student: Student): boolean {
  const grp = inferMinorityGroup(student).toLowerCase();
  return Boolean(grp && !grp.startsWith('na') && grp !== 'none' && grp !== 'no');
}

export function formatDobForUdise(dob?: string): string {
  const raw = (dob || '').trim();
  if (!raw) return '';
  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[3].padStart(2, '0')}/${isoMatch[2].padStart(2, '0')}/${isoMatch[1]}`;
  }
  const dmyMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[1].padStart(2, '0')}/${dmyMatch[2].padStart(2, '0')}/${dmyMatch[3]}`;
  }
  return raw;
}

export function computeAgeOnMarch31(dob?: string, academicSession?: string): number | null {
  const raw = (dob || '').trim();
  if (!raw) return null;
  let y = 0;
  let m = 0;
  let d = 0;
  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dmyMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (isoMatch) {
    y = Number(isoMatch[1]);
    m = Number(isoMatch[2]);
    d = Number(isoMatch[3]);
  } else if (dmyMatch) {
    d = Number(dmyMatch[1]);
    m = Number(dmyMatch[2]);
    y = Number(dmyMatch[3]);
  } else {
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return null;
    y = dt.getFullYear();
    m = dt.getMonth() + 1;
    d = dt.getDate();
  }
  if (!y || !m || !d) return null;

  // UDISE+ cutoff: 31 March of the session start year (e.g., 2026-2027 -> 31 Mar 2026)
  const sessMatch = String(academicSession || '').match(/(\d{4})/);
  const refYear = sessMatch ? Number(sessMatch[1]) : new Date().getFullYear();
  let age = refYear - y;
  if (m > 3 || (m === 3 && d > 31)) {
    age -= 1;
  }
  return age >= 0 && age <= 25 ? age : null;
}

export function computeStudentAttendanceDays(
  studentId: string,
  records: StudentAttendanceRecord[]
): number {
  let total = 0;
  for (let i = 0; i < records.length; i += 1) {
    const r = records[i];
    if (r.studentId !== studentId) continue;
    if (r.status === 'PRESENT' || r.status === 'LATE') total += 1;
    else if (r.status === 'HALF_DAY') total += 0.5;
  }
  return Math.round(total);
}

export function computeStudentExamPercent(studentId: string, marks: ExamMark[]): number | null {
  let obtained = 0;
  let max = 0;
  for (let i = 0; i < marks.length; i += 1) {
    const m = marks[i];
    if (m.studentId !== studentId || m.isAbsent) continue;
    const mm = Number(m.maxMarks || 0);
    const om = Number(m.obtainedMarks || 0);
    if (mm > 0) {
      max += mm;
      obtained += om;
    }
  }
  if (max <= 0) return null;
  return Math.round((obtained / max) * 100);
}

export function auditStudentForUdise(
  student: Student,
  attendanceByStudent: Map<string, number>,
  examPctByStudent: Map<string, number>,
  academicSession?: string
): StudentUdiseAudit {
  const fullName = `${student.firstName || ''} ${student.lastName || ''}`.trim() || 'Student';
  const aadharDigits = sanitizeDigits(student.aadharNo);
  const samagraDigits = sanitizeDigits(student.sssmId);
  const penDigits = sanitizeDigits(student.penNumber);
  const apaarDigits = sanitizeDigits(student.apaarId);
  const mobileDigits = sanitizeDigits(student.guardianPhone);

  const hasValidAadhar = aadharDigits.length === 12;
  const hasValidSamagra = samagraDigits.length === 9;
  const hasValidPen = penDigits.length === 11;
  const hasValidApaar = apaarDigits.length === 12;
  const hasValidMobile = mobileDigits.length >= 10;

  const checks: Array<{ key: string; labelHi: string; ok: boolean; critical?: boolean }> = [
    { key: 'name', labelHi: 'छात्र का नाम', ok: fullName.length >= 2, critical: true },
    { key: 'fatherName', labelHi: 'पिता का नाम', ok: (student.fatherName || '').trim().length >= 2, critical: true },
    { key: 'motherName', labelHi: 'माता का नाम', ok: (student.motherName || '').trim().length >= 2, critical: true },
    { key: 'dob', labelHi: 'जन्म तिथि (DOB)', ok: Boolean((student.dob || '').trim()), critical: true },
    { key: 'gender', labelHi: 'लिंग (Gender)', ok: Boolean((student.gender || '').trim()), critical: true },
    { key: 'caste', labelHi: 'जाति वर्ग (Category)', ok: Boolean((student.caste || '').trim()), critical: true },
    { key: 'aadhar', labelHi: 'आधार (12 अंक)', ok: hasValidAadhar, critical: true },
    { key: 'samagra', labelHi: 'समग्र ID (9 अंक)', ok: hasValidSamagra },
    { key: 'pen', labelHi: 'UDISE PEN (11 अंक)', ok: hasValidPen },
    { key: 'apaar', labelHi: 'APAAR ID (12 अंक)', ok: hasValidApaar },
    { key: 'mobile', labelHi: 'मोबाइल (10 अंक)', ok: hasValidMobile, critical: true },
  ];

  const missingKeys: string[] = [];
  const missingLabelsHi: string[] = [];
  let passedCount = 0;
  let criticalMissing = 0;

  for (const c of checks) {
    if (c.ok) {
      passedCount += 1;
    } else {
      missingKeys.push(c.key);
      missingLabelsHi.push(c.labelHi);
      if (c.critical) criticalMissing += 1;
    }
  }

  const completenessPct = Math.round((passedCount / checks.length) * 100);
  const status: UdiseAuditStatus =
    criticalMissing > 0 ? 'INCOMPLETE' : missingKeys.length > 0 ? 'WARNING' : 'READY';

  const computedAttendanceDays =
    typeof student.previousYearAttendanceDays === 'number' && student.previousYearAttendanceDays > 0
      ? student.previousYearAttendanceDays
      : attendanceByStudent.get(student.id) || 0;

  const computedExamPct =
    typeof student.previousYearPercent === 'number' && student.previousYearPercent > 0
      ? student.previousYearPercent
      : examPctByStudent.has(student.id)
      ? examPctByStudent.get(student.id)!
      : null;

  return {
    student,
    fullName,
    completenessPct,
    status,
    missingKeys,
    missingLabelsHi,
    computedAttendanceDays,
    computedExamPct,
    ageOnMarch31: computeAgeOnMarch31(student.dob, academicSession),
    hasValidAadhar,
    hasValidSamagra,
    hasValidPen,
    hasValidApaar,
    hasValidMobile,
  };
}

export function buildUdiseClassCategoryMatrix(
  students: Student[],
  classes: SchoolClass[]
): { rows: UdiseClassMatrixRow[]; grand: UdiseClassMatrixRow } {
  const orderedNames = [
    ...classes.map((c) => c.name),
    ...Array.from(new Set(students.map((s) => s.className))).filter(
      (cn) => !classes.some((c) => c.name === cn)
    ),
  ].filter(Boolean);

  const emptyRow = (className: string): UdiseClassMatrixRow => ({
    className,
    genB: 0,
    genG: 0,
    obcB: 0,
    obcG: 0,
    scB: 0,
    scG: 0,
    stB: 0,
    stG: 0,
    minB: 0,
    minG: 0,
    bplCount: 0,
    cwsnCount: 0,
    rteCount: 0,
    totalB: 0,
    totalG: 0,
    total: 0,
  });

  const rows: UdiseClassMatrixRow[] = [];
  const grand = emptyRow('GRAND TOTAL');

  for (const cn of orderedNames) {
    const list = students.filter((s) => s.className === cn);
    if (list.length === 0) continue;
    const row = emptyRow(cn);
    for (const s of list) {
      const girl = isFemaleGender(s.gender);
      const cat = normalizeUdiseSocialCategory(s.caste);
      if (cat === 'ST') {
        if (girl) row.stG += 1;
        else row.stB += 1;
      } else if (cat === 'SC') {
        if (girl) row.scG += 1;
        else row.scB += 1;
      } else if (cat === 'OBC') {
        if (girl) row.obcG += 1;
        else row.obcB += 1;
      } else {
        if (girl) row.genG += 1;
        else row.genB += 1;
      }
      if (isMinorityStudent(s)) {
        if (girl) row.minG += 1;
        else row.minB += 1;
      }
      if (s.isBpl) row.bplCount += 1;
      if (s.isCwsn) row.cwsnCount += 1;
      if (s.isRteStudent || s.concessionPercent === 100) row.rteCount += 1;
      if (girl) row.totalG += 1;
      else row.totalB += 1;
      row.total += 1;
    }
    rows.push(row);
    grand.genB += row.genB;
    grand.genG += row.genG;
    grand.obcB += row.obcB;
    grand.obcG += row.obcG;
    grand.scB += row.scB;
    grand.scG += row.scG;
    grand.stB += row.stB;
    grand.stG += row.stG;
    grand.minB += row.minB;
    grand.minG += row.minG;
    grand.bplCount += row.bplCount;
    grand.cwsnCount += row.cwsnCount;
    grand.rteCount += row.rteCount;
    grand.totalB += row.totalB;
    grand.totalG += row.totalG;
    grand.total += row.total;
  }

  return { rows, grand };
}

export function buildUdiseAgeMatrix(
  students: Student[],
  classes: SchoolClass[],
  academicSession?: string
): { rows: UdiseAgeMatrixRow[]; grand: UdiseAgeMatrixRow } {
  const orderedNames = [
    ...classes.map((c) => c.name),
    ...Array.from(new Set(students.map((s) => s.className))).filter(
      (cn) => !classes.some((c) => c.name === cn)
    ),
  ].filter(Boolean);

  const createEmptyCounts = (): Record<UdiseAgeBucket, { boys: number; girls: number }> => {
    const out = {} as Record<UdiseAgeBucket, { boys: number; girls: number }>;
    for (const b of UDISE_AGE_BUCKETS) {
      out[b] = { boys: 0, girls: 0 };
    }
    return out;
  };

  const grand: UdiseAgeMatrixRow = {
    className: 'GRAND TOTAL',
    counts: createEmptyCounts(),
    unknownDob: 0,
    totalBoys: 0,
    totalGirls: 0,
    total: 0,
  };

  const rows: UdiseAgeMatrixRow[] = [];

  for (const cn of orderedNames) {
    const list = students.filter((s) => s.className === cn);
    if (list.length === 0) continue;
    const row: UdiseAgeMatrixRow = {
      className: cn,
      counts: createEmptyCounts(),
      unknownDob: 0,
      totalBoys: 0,
      totalGirls: 0,
      total: 0,
    };

    for (const s of list) {
      const girl = isFemaleGender(s.gender);
      const age = computeAgeOnMarch31(s.dob, academicSession);
      if (age === null) {
        row.unknownDob += 1;
        grand.unknownDob += 1;
      } else {
        const bucket: UdiseAgeBucket =
          age < 5 ? '<5' : age >= 16 ? '16+' : (String(age) as UdiseAgeBucket);
        if (girl) {
          row.counts[bucket].girls += 1;
          grand.counts[bucket].girls += 1;
        } else {
          row.counts[bucket].boys += 1;
          grand.counts[bucket].boys += 1;
        }
      }
      if (girl) {
        row.totalGirls += 1;
        grand.totalGirls += 1;
      } else {
        row.totalBoys += 1;
        grand.totalBoys += 1;
      }
      row.total += 1;
      grand.total += 1;
    }

    rows.push(row);
  }

  return { rows, grand };
}

function autoFitSheetCols(sheet: XLSX.WorkSheet, rows: Array<Record<string, string | number>>) {
  if (rows.length === 0) return;
  const keys = Object.keys(rows[0]);
  sheet['!cols'] = keys.map((k) => {
    let maxLen = k.length;
    for (let i = 0; i < Math.min(rows.length, 200); i += 1) {
      const len = String(rows[i][k] ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 36) };
  });
}

/**
 * Generates clean, official 3-Sheet UDISE+ SDMS Student Bulk Upload Workbook (.xlsx):
 * - Sheet 1: GP_General_Profile
 * - Sheet 2: EP_Enrollment_Profile
 * - Sheet 3: FP_Facility_Profile
 */
export function exportUdiseStudentBulkWorkbook(params: {
  audits: StudentUdiseAudit[];
  settings: SchoolSettings;
  academicSession: string;
  routes: TransportRoute[];
  studentRouteMap?: Record<string, string>;
}): void {
  const { audits, settings, academicSession, routes, studentRouteMap } = params;
  const udiseCode = (settings.uDiseCode || '').trim() || 'UDISE_CODE';

  const gpRows = audits.map((a, idx) => {
    const s = a.student;
    return {
      'S.No': idx + 1,
      'UDISE Code': udiseCode,
      'Academic Year': academicSession,
      Class: s.className,
      Section: s.section || 'A',
      'Admission No': s.admissionNo,
      'Roll No': s.rollNo || '',
      'Student Name (As per School Record)': a.fullName.toUpperCase(),
      'Gender Code': formatUdiseGenderCode(s.gender),
      'DOB (DD/MM/YYYY)': formatDobForUdise(s.dob),
      'Mother Name': (s.motherName || '').toUpperCase(),
      'Father Name': (s.fatherName || '').toUpperCase(),
      'Aadhaar Number (12 Digit)': sanitizeDigits(s.aadharNo, 12),
      'Name as per Aadhaar': a.fullName.toUpperCase(),
      'Samagra SSSM ID (9 Digit)': sanitizeDigits(s.sssmId, 9),
      'Samagra Family ID (8 Digit)': sanitizeDigits(s.familyId, 8),
      'UDISE PEN (11 Digit)': sanitizeDigits(s.penNumber, 11),
      'APAAR ID (12 Digit)': sanitizeDigits(s.apaarId, 12),
      Address: s.address || s.villageCategory || '',
      Pincode: settings.pinCode || '',
      'Guardian Mobile': sanitizeDigits(s.guardianPhone, 10),
      'Mother Tongue': s.motherTongue || 'Hindi',
      'Social Category': normalizeUdiseSocialCategory(s.caste),
      'Minority Group': inferMinorityGroup(s),
      'BPL Beneficiary (Y/N)': s.isBpl ? 'Yes' : 'No',
      'CWSN / Divyang (Y/N)': s.isCwsn ? 'Yes' : 'No',
      'CWSN Type': s.isCwsn ? s.cwsnType || 'Specified' : 'NA',
      'Blood Group': s.bloodGroup || '',
      'UDISE Ready %': `${a.completenessPct}%`,
    };
  });

  const epRows = audits.map((a, idx) => {
    const s = a.student;
    return {
      'S.No': idx + 1,
      'UDISE Code': udiseCode,
      'Admission No': s.admissionNo,
      'UDISE PEN (11 Digit)': sanitizeDigits(s.penNumber, 11),
      'Student Name': a.fullName.toUpperCase(),
      Class: s.className,
      Section: s.section || 'A',
      'Admission Date (DD/MM/YYYY)': formatDobForUdise(s.admissionDate),
      'Medium of Instruction': s.mediumOfInstruction || 'English',
      'Previous Year Status': s.previousYearStatus || 'PROMOTED',
      'No. of Days Attended': a.computedAttendanceDays,
      'Previous/Current Exam %': a.computedExamPct !== null ? `${a.computedExamPct}%` : '',
      'Admitted Under RTE 25% (Y/N)': s.isRteStudent || s.concessionPercent === 100 ? 'Yes' : 'No',
      'Age on 31 March': a.ageOnMarch31 !== null ? a.ageOnMarch31 : '',
      'Previous School': s.previousSchool || '',
    };
  });

  const fpRows = audits.map((a, idx) => {
    const s = a.student;
    const routeId = studentRouteMap?.[s.id] || s.busRouteId;
    const matchedRoute = routes.find((r) => r.id === routeId);
    const isRte = Boolean(s.isRteStudent || s.concessionPercent === 100);
    return {
      'S.No': idx + 1,
      'UDISE Code': udiseCode,
      'Admission No': s.admissionNo,
      'Student Name': a.fullName.toUpperCase(),
      Class: s.className,
      'Free Textbooks (Y/N)': isRte ? 'Yes' : 'No',
      'Free Uniform (Y/N)': isRte ? 'Yes' : 'No',
      'School Transport Facility (Y/N)': matchedRoute ? 'Yes' : 'No',
      'Bus Route / Vehicle': matchedRoute
        ? `${matchedRoute.routeName} (${matchedRoute.vehicleNo || ''})`
        : 'Self',
      'Fee Concession %': s.concessionPercent || 0,
      'Bank Account No (DBT/Scholarship)': s.bankAccountNo || '',
      'IFSC Code': (s.ifscCode || '').toUpperCase(),
      'UDISE Verified': s.udiseVerified ? 'Verified' : 'Pending',
    };
  });

  const wb = XLSX.utils.book_new();
  const wsGp = XLSX.utils.json_to_sheet(gpRows);
  const wsEp = XLSX.utils.json_to_sheet(epRows);
  const wsFp = XLSX.utils.json_to_sheet(fpRows);

  autoFitSheetCols(wsGp, gpRows);
  autoFitSheetCols(wsEp, epRows);
  autoFitSheetCols(wsFp, fpRows);

  XLSX.utils.book_append_sheet(wb, wsGp, 'GP_General_Profile');
  XLSX.utils.book_append_sheet(wb, wsEp, 'EP_Enrollment_Profile');
  XLSX.utils.book_append_sheet(wb, wsFp, 'FP_Facility_Profile');

  const safeSession = academicSession.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `UDISE_SDMS_Student_Bulk_${udiseCode}_${safeSession}.xlsx`);
}

export function exportUdiseTeacherWorkbook(params: {
  teachers: Teacher[];
  settings: SchoolSettings;
  academicSession: string;
}): void {
  const { teachers, settings, academicSession } = params;
  const udiseCode = (settings.uDiseCode || '').trim() || 'UDISE_CODE';

  const rows = teachers.map((t, idx) => ({
    'S.No': idx + 1,
    'UDISE Code': udiseCode,
    'National Teacher Code': t.udiseTeacherCode || '',
    'Employee ID': t.employeeId || `EMP-${idx + 1}`,
    'Teacher Name': (t.name || '').toUpperCase(),
    Gender: t.gender || '',
    'DOB (DD/MM/YYYY)': formatDobForUdise(t.dob),
    'Social Category': t.socialCategory || 'General',
    'Father / Husband Name': t.fatherOrHusbandName || '',
    'Aadhaar Number': sanitizeDigits(t.aadharNo, 12),
    'Samagra ID (9 Digit)': sanitizeDigits(t.samagraId, 9),
    Mobile: sanitizeDigits(t.phone, 10),
    Email: t.email || '',
    Designation: t.designation || 'Teacher',
    'Nature of Appointment': t.natureOfAppointment || 'Regular',
    'Date of Joining': formatDobForUdise(t.joiningDate),
    'Academic Qualification': t.qualification || '',
    'Professional Qualification (B.Ed/D.El.Ed)': t.professionalQualification || '',
    'Classes Taught': (t.assignedClasses || []).join(', '),
    'Subjects Taught': (t.subjects || []).join(', '),
    Status: t.isActive === false ? 'Inactive' : 'Active',
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  autoFitSheetCols(ws, rows);
  XLSX.utils.book_append_sheet(wb, ws, 'UDISE_Teacher_Profile');

  const safeSession = academicSession.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `UDISE_Teacher_Profile_${udiseCode}_${safeSession}.xlsx`);
}

export function exportUdiseSummaryWorkbook(params: {
  audits: StudentUdiseAudit[];
  classMatrix: { rows: UdiseClassMatrixRow[]; grand: UdiseClassMatrixRow };
  ageMatrix: { rows: UdiseAgeMatrixRow[]; grand: UdiseAgeMatrixRow };
  settings: SchoolSettings;
  academicSession: string;
}): void {
  const { audits, classMatrix, ageMatrix, settings, academicSession } = params;
  const udiseCode = (settings.uDiseCode || '').trim() || 'UDISE';

  const catHeaders = [
    'Class',
    'Gen Boys',
    'Gen Girls',
    'OBC Boys',
    'OBC Girls',
    'SC Boys',
    'SC Girls',
    'ST Boys',
    'ST Girls',
    'Minority Boys',
    'Minority Girls',
    'BPL',
    'CWSN',
    'RTE 25%',
    'Total Boys',
    'Total Girls',
    'Grand Total',
  ];
  const catRows = [
    ...classMatrix.rows.map((r) => [
      r.className,
      r.genB,
      r.genG,
      r.obcB,
      r.obcG,
      r.scB,
      r.scG,
      r.stB,
      r.stG,
      r.minB,
      r.minG,
      r.bplCount,
      r.cwsnCount,
      r.rteCount,
      r.totalB,
      r.totalG,
      r.total,
    ]),
    [
      'GRAND TOTAL',
      classMatrix.grand.genB,
      classMatrix.grand.genG,
      classMatrix.grand.obcB,
      classMatrix.grand.obcG,
      classMatrix.grand.scB,
      classMatrix.grand.scG,
      classMatrix.grand.stB,
      classMatrix.grand.stG,
      classMatrix.grand.minB,
      classMatrix.grand.minG,
      classMatrix.grand.bplCount,
      classMatrix.grand.cwsnCount,
      classMatrix.grand.rteCount,
      classMatrix.grand.totalB,
      classMatrix.grand.totalG,
      classMatrix.grand.total,
    ],
  ];

  const ageHeaders = [
    'Class',
    ...UDISE_AGE_BUCKETS.map((b) => `Age ${b} (B/G)`),
    'Missing DOB',
    'Total Boys',
    'Total Girls',
    'Total',
  ];
  const ageRows = [
    ...ageMatrix.rows.map((r) => [
      r.className,
      ...UDISE_AGE_BUCKETS.map((b) => `${r.counts[b].boys}/${r.counts[b].girls}`),
      r.unknownDob,
      r.totalBoys,
      r.totalGirls,
      r.total,
    ]),
    [
      'GRAND TOTAL',
      ...UDISE_AGE_BUCKETS.map(
        (b) => `${ageMatrix.grand.counts[b].boys}/${ageMatrix.grand.counts[b].girls}`
      ),
      ageMatrix.grand.unknownDob,
      ageMatrix.grand.totalBoys,
      ageMatrix.grand.totalGirls,
      ageMatrix.grand.total,
    ],
  ];

  const incompleteAudits = audits.filter((a) => a.missingKeys.length > 0);
  const auditHeaders = [
    'S.No',
    'Admission No',
    'Student Name',
    'Class',
    'Status',
    'Readiness %',
    'Missing / Incomplete UDISE+ Fields',
    'Guardian Mobile',
  ];
  const auditRows = incompleteAudits.map((a, idx) => [
    idx + 1,
    a.student.admissionNo,
    a.fullName,
    a.student.className,
    a.status,
    `${a.completenessPct}%`,
    a.missingLabelsHi.join(', '),
    a.student.guardianPhone || '',
  ]);

  exportStyledExcelWorkbook(`UDISE_DCF_Summary_${udiseCode}_${academicSession}`, [
    {
      sheetName: 'Class_Category_Matrix',
      reportTitle: `UDISE+ Class × Social Category × Gender Matrix (${academicSession})`,
      reportSubtitle: `UDISE Code: ${udiseCode} | Total Active Students: ${classMatrix.grand.total}`,
      schoolName: settings.schoolName,
      schoolAddress: settings.address,
      sessionLabel: academicSession,
      theme: 'MP_GOVT_OFFICIAL',
      orientation: 'landscape',
      headers: catHeaders,
      rows: catRows,
      totalRowIndices: [catRows.length - 1],
    },
    {
      sheetName: 'Age_Wise_31March',
      reportTitle: `UDISE+ DCF Table 4.2 — Age-Wise Enrollment (As on 31 March)`,
      reportSubtitle: `UDISE Code: ${udiseCode} | Boys/Girls per Age Group`,
      schoolName: settings.schoolName,
      schoolAddress: settings.address,
      sessionLabel: academicSession,
      theme: 'ROYAL_NAVY',
      orientation: 'landscape',
      headers: ageHeaders,
      rows: ageRows,
      totalRowIndices: [ageRows.length - 1],
    },
    {
      sheetName: 'Missing_Data_Audit',
      reportTitle: `UDISE+ Missing / Incomplete Fields Audit List (${incompleteAudits.length} Students)`,
      reportSubtitle: `Complete these fields before uploading to sdms.udiseplus.gov.in`,
      schoolName: settings.schoolName,
      schoolAddress: settings.address,
      sessionLabel: academicSession,
      theme: 'CRIMSON_DUES',
      orientation: 'landscape',
      headers: auditHeaders,
      rows: auditRows,
    },
  ]);
}

export function formatStudentForUdiseClipboard(
  audit: StudentUdiseAudit,
  settings: SchoolSettings,
  academicSession: string
): string {
  const s = audit.student;
  return [
    `UDISE+ SDMS Student Record (${academicSession})`,
    `School UDISE: ${settings.uDiseCode || '—'}`,
    `Name: ${audit.fullName.toUpperCase()}`,
    `Class / Section: ${s.className} - ${s.section || 'A'} | Adm No: ${s.admissionNo}`,
    `Gender: ${formatUdiseGenderCode(s.gender)} | DOB: ${formatDobForUdise(s.dob) || '—'}`,
    `Father: ${(s.fatherName || '—').toUpperCase()} | Mother: ${(s.motherName || '—').toUpperCase()}`,
    `Aadhaar: ${sanitizeDigits(s.aadharNo, 12) || '—'} | Samagra: ${sanitizeDigits(s.sssmId, 9) || '—'}`,
    `PEN (11-Digit): ${sanitizeDigits(s.penNumber, 11) || '—'} | APAAR (12-Digit): ${sanitizeDigits(s.apaarId, 12) || '—'}`,
    `Category: ${normalizeUdiseSocialCategory(s.caste)} | Minority: ${inferMinorityGroup(s)}`,
    `BPL: ${s.isBpl ? 'Yes' : 'No'} | CWSN: ${s.isCwsn ? 'Yes' : 'No'} | RTE: ${s.isRteStudent || s.concessionPercent === 100 ? 'Yes' : 'No'}`,
    `Attendance Days: ${audit.computedAttendanceDays} | Marks %: ${audit.computedExamPct !== null ? `${audit.computedExamPct}%` : '—'}`,
    `Mobile: ${sanitizeDigits(s.guardianPhone, 10) || '—'} | Bank: ${s.bankAccountNo || '—'} (${s.ifscCode || '—'})`,
  ].join('\n');
}
