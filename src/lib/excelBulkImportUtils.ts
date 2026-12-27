import * as XLSX from 'xlsx';
import {
  AttendanceStatus,
  Exam,
  ExamAttendanceRecord,
  ExamMark,
  ExamScheduleItem,
  SchoolHoliday,
  Student,
  StudentAttendanceRecord,
} from '../types/erp';
import { generateId, todayIso } from './mediaUtils';
import { isSundayOrHoliday } from './academicAutoGenerators';
import { getMonthDayColumns, statusToShortCode } from './attendanceRegisterUtils';

// ============================================================================
// SHARED HELPERS
// ============================================================================

export function computeExamGrade(pct: number): string {
  if (pct >= 91) return 'A1';
  if (pct >= 81) return 'A2';
  if (pct >= 71) return 'B1';
  if (pct >= 61) return 'B2';
  if (pct >= 51) return 'C1';
  if (pct >= 41) return 'C2';
  if (pct >= 33) return 'D';
  return 'E';
}

function getStudentFullName(s: Student): string {
  return `${s.firstName || ''} ${s.lastName || ''}`.trim();
}

function normalizeStr(val: unknown): string {
  return String(val ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

function normalizeKey(val: unknown): string {
  return normalizeStr(val).toLowerCase();
}

function sanitizeSheetName(name: string, fallback: string, usedNames: Set<string>): string {
  const cleaned = (name || fallback)
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 28) || fallback;
  let candidate = cleaned;
  let idx = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = `_${idx}`;
    candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    idx += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function sanitizeFileSlug(val: string): string {
  return (val || 'export')
    .replace(/[^a-zA-Z0-9\u0900-\u097F_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'export';
}

function isInstructionSheet(sheetName: string): boolean {
  const k = normalizeKey(sheetName);
  return (
    k.includes('instruction') ||
    k.includes('guide') ||
    k.includes('निर्देश') ||
    k.includes('readme') ||
    k.includes('help')
  );
}

interface HeaderColumns {
  headerRowIdx: number;
  headers: string[];
  studentIdCol: number;
  admissionNoCol: number;
  rollNoCol: number;
  studentNameCol: number;
  fatherNameCol: number;
  classCol: number;
  sectionCol: number;
}

function detectHeaderRow(rows: unknown[][]): HeaderColumns | null {
  const maxScan = Math.min(rows.length, 10);
  for (let r = 0; r < maxScan; r += 1) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const headers = row.map((cell) => normalizeStr(cell));
    const lower = headers.map((h) => h.toLowerCase());

    const studentIdCol = lower.findIndex(
      (h) => h === 'student id' || h === 'studentid' || h === 'stu id' || h === 'id'
    );
    const admissionNoCol = lower.findIndex(
      (h) =>
        h.includes('admission') ||
        h.includes('adm no') ||
        h === 'adm' ||
        h.includes('प्रवेश')
    );
    const rollNoCol = lower.findIndex(
      (h) => h.includes('roll') || h === 'r.no' || h.includes('रोल')
    );
    const studentNameCol = lower.findIndex(
      (h) =>
        h.includes('student name') ||
        h.includes('candidate name') ||
        h === 'name' ||
        h.includes('छात्र का नाम') ||
        h.includes('विद्यार्थी')
    );
    const fatherNameCol = lower.findIndex(
      (h) => h.includes('father') || h.includes('पिता')
    );
    const classCol = lower.findIndex(
      (h) => h === 'class' || h === 'class name' || h.includes('कक्षा')
    );
    const sectionCol = lower.findIndex(
      (h) => h === 'section' || h === 'sec' || h.includes('सेक्शन')
    );

    const matchScore =
      (studentIdCol >= 0 ? 2 : 0) +
      (admissionNoCol >= 0 ? 2 : 0) +
      (studentNameCol >= 0 ? 2 : 0) +
      (rollNoCol >= 0 ? 1 : 0);

    if (matchScore >= 2) {
      return {
        headerRowIdx: r,
        headers,
        studentIdCol,
        admissionNoCol,
        rollNoCol,
        studentNameCol,
        fatherNameCol,
        classCol,
        sectionCol,
      };
    }
  }
  return null;
}

function buildStudentMatcher(students: Student[]) {
  const byId = new Map<string, Student>();
  const byAdm = new Map<string, Student>();
  const byRollAndClass = new Map<string, Student>();
  const byRoll = new Map<string, Student[]>();
  const byNameAndClass = new Map<string, Student[]>();
  const byName = new Map<string, Student[]>();

  students.forEach((s) => {
    if (s.id) byId.set(normalizeKey(s.id), s);
    if (s.admissionNo) {
      byAdm.set(normalizeKey(s.admissionNo).replace(/\s+/g, ''), s);
    }
    const rollKey = normalizeKey(s.rollNo);
    const clsKey = normalizeKey(s.className);
    if (rollKey) {
      byRollAndClass.set(`${clsKey}__${rollKey}`, s);
      const list = byRoll.get(rollKey) || [];
      list.push(s);
      byRoll.set(rollKey, list);
    }
    const nameKey = normalizeKey(getStudentFullName(s));
    if (nameKey) {
      const clsList = byNameAndClass.get(`${clsKey}__${nameKey}`) || [];
      clsList.push(s);
      byNameAndClass.set(`${clsKey}__${nameKey}`, clsList);

      const allList = byName.get(nameKey) || [];
      allList.push(s);
      byName.set(nameKey, allList);
    }
  });

  return (input: {
    studentId?: string;
    admissionNo?: string;
    rollNo?: string;
    studentName?: string;
    fatherName?: string;
    className?: string;
  }): Student | null => {
    const idKey = normalizeKey(input.studentId);
    if (idKey && byId.has(idKey)) return byId.get(idKey)!;

    const admKey = normalizeKey(input.admissionNo).replace(/\s+/g, '');
    if (admKey && byAdm.has(admKey)) return byAdm.get(admKey)!;

    const clsKey = normalizeKey(input.className);
    const rollKey = normalizeKey(input.rollNo);
    if (rollKey && clsKey && byRollAndClass.has(`${clsKey}__${rollKey}`)) {
      return byRollAndClass.get(`${clsKey}__${rollKey}`)!;
    }
    if (rollKey) {
      const sameRoll = byRoll.get(rollKey) || [];
      if (sameRoll.length === 1) return sameRoll[0];
    }

    const nameKey = normalizeKey(input.studentName);
    const fatherKey = normalizeKey(input.fatherName);
    if (nameKey) {
      const pool =
        (clsKey ? byNameAndClass.get(`${clsKey}__${nameKey}`) : undefined) ||
        byName.get(nameKey) ||
        [];
      if (pool.length === 1) return pool[0];
      if (pool.length > 1 && fatherKey) {
        const byFather = pool.find((s) => normalizeKey(s.fatherName) === fatherKey);
        if (byFather) return byFather;
      }
    }
    return null;
  };
}

function isAbsentToken(raw: unknown): boolean {
  const k = normalizeKey(raw);
  return (
    k === 'ab' ||
    k === 'a' ||
    k === 'abs' ||
    k === 'absent' ||
    k === 'अनुपस्थित'
  );
}

function parseExcelDateCell(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && raw > 25000 && raw < 70000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const s = normalizeStr(raw);
  // YYYY-MM-DD
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return null;
}

// ============================================================================
// 1. EXAM MARKS — EXCEL TEMPLATE DOWNLOAD & BULK PARSER
// ============================================================================

export interface ExamMarksTemplateSubjectSpec {
  subject: string;
  maxTheoryMarks: number;
  maxPracticalMarks: number;
}

export interface DownloadExamMarksTemplateParams {
  exam: Exam;
  mode: 'ALL_SUBJECTS' | 'SINGLE_SUBJECT';
  subjects: ExamMarksTemplateSubjectSpec[];
  singleSubject?: ExamMarksTemplateSubjectSpec;
  students: Student[];
  existingMarks: ExamMark[];
  existingExamAttendance: ExamAttendanceRecord[];
  schoolName?: string;
}

export function downloadExamMarksExcelTemplate(params: DownloadExamMarksTemplateParams): string {
  const {
    exam,
    mode,
    subjects,
    singleSubject,
    students,
    existingMarks,
    existingExamAttendance,
    schoolName = 'Madani Memorial Public School, Nagora',
  } = params;

  const wb = XLSX.utils.book_new();
  const usedSheetNames = new Set<string>();

  const marksMap = new Map<string, ExamMark>();
  existingMarks.forEach((m) => {
    if (m.examId === exam.id) {
      marksMap.set(`${m.studentId}__${normalizeKey(m.subject)}`, m);
    }
  });

  const attMap = new Map<string, ExamAttendanceRecord>();
  existingExamAttendance.forEach((a) => {
    if (a.examId === exam.id) {
      attMap.set(`${a.studentId}__${normalizeKey(a.subject)}`, a);
    }
  });

  const sortedStudents = [...students].sort((a, b) =>
    (a.rollNo || '').localeCompare(b.rollNo || '', undefined, { numeric: true })
  );

  if (mode === 'SINGLE_SUBJECT' && singleSubject) {
    const hasPrac = singleSubject.maxPracticalMarks > 0;
    const headers = [
      'Student ID',
      'Roll No',
      'Admission No',
      'Student Name',
      'Father Name',
      'Section',
      `Theory Marks [/${singleSubject.maxTheoryMarks}]`,
      ...(hasPrac ? [`Practical Marks [/${singleSubject.maxPracticalMarks}]`] : []),
      'Exam Attendance (P/A/L)',
      'Remarks',
    ];

    const dataRows = sortedStudents.map((stu) => {
      const mk = marksMap.get(`${stu.id}__${normalizeKey(singleSubject.subject)}`);
      const att = attMap.get(`${stu.id}__${normalizeKey(singleSubject.subject)}`);
      const isAbs = mk?.isAbsent || att?.status === 'ABSENT';
      const attCode =
        att?.status === 'ABSENT' || mk?.isAbsent
          ? 'A'
          : att?.status === 'LEAVE'
          ? 'L'
          : att?.status === 'UFM'
          ? 'UFM'
          : 'P';

      const theoryVal = isAbs
        ? 'AB'
        : mk !== undefined
        ? mk.theoryMarks ?? mk.obtainedMarks
        : '';
      const pracVal = isAbs ? 0 : mk !== undefined ? mk.practicalMarks ?? 0 : '';

      return [
        stu.id,
        stu.rollNo || '',
        stu.admissionNo || '',
        getStudentFullName(stu),
        stu.fatherName || '',
        stu.section || 'A',
        theoryVal,
        ...(hasPrac ? [pracVal] : []),
        attCode,
        mk?.remarks || '',
      ];
    });

    const aoa: (string | number)[][] = [
      [`${schoolName} — Exam Marks Entry Format (${exam.name} | ${exam.className} | ${singleSubject.subject})`],
      headers,
      ...dataRows,
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 16 },
      { wch: 10 },
      { wch: 14 },
      { wch: 24 },
      { wch: 22 },
      { wch: 9 },
      { wch: 22 },
      ...(hasPrac ? [{ wch: 24 }] : []),
      { wch: 22 },
      { wch: 24 },
    ];
    XLSX.utils.book_append_sheet(
      wb,
      ws,
      sanitizeSheetName(`${singleSubject.subject}_Marks`, 'Marks_Entry', usedSheetNames)
    );
  } else {
    // ALL_SUBJECTS master sheet
    const subjectCols: { subject: string; kind: 'TOTAL' | 'THEORY' | 'PRACTICAL'; max: number; header: string }[] = [];
    subjects.forEach((spec) => {
      if (spec.maxPracticalMarks > 0) {
        subjectCols.push({
          subject: spec.subject,
          kind: 'THEORY',
          max: spec.maxTheoryMarks,
          header: `${spec.subject} [Theory/${spec.maxTheoryMarks}]`,
        });
        subjectCols.push({
          subject: spec.subject,
          kind: 'PRACTICAL',
          max: spec.maxPracticalMarks,
          header: `${spec.subject} [Practical/${spec.maxPracticalMarks}]`,
        });
      } else {
        const totalMax = spec.maxTheoryMarks + spec.maxPracticalMarks || 100;
        subjectCols.push({
          subject: spec.subject,
          kind: 'TOTAL',
          max: totalMax,
          header: `${spec.subject} [/${totalMax}]`,
        });
      }
    });

    const headers = [
      'Student ID',
      'Roll No',
      'Admission No',
      'Student Name',
      'Father Name',
      'Section',
      ...subjectCols.map((c) => c.header),
    ];

    const dataRows = sortedStudents.map((stu) => {
      const cells: (string | number)[] = [
        stu.id,
        stu.rollNo || '',
        stu.admissionNo || '',
        getStudentFullName(stu),
        stu.fatherName || '',
        stu.section || 'A',
      ];
      subjectCols.forEach((col) => {
        const mk = marksMap.get(`${stu.id}__${normalizeKey(col.subject)}`);
        const att = attMap.get(`${stu.id}__${normalizeKey(col.subject)}`);
        const isAbs = mk?.isAbsent || att?.status === 'ABSENT';
        if (isAbs) {
          cells.push('AB');
        } else if (mk !== undefined) {
          if (col.kind === 'THEORY') {
            cells.push(mk.theoryMarks ?? mk.obtainedMarks);
          } else if (col.kind === 'PRACTICAL') {
            cells.push(mk.practicalMarks ?? 0);
          } else {
            cells.push(mk.obtainedMarks);
          }
        } else {
          cells.push('');
        }
      });
      return cells;
    });

    const aoa: (string | number)[][] = [
      [`${schoolName} — Master Exam Marks Format (${exam.name} | ${exam.className} | Session ${exam.academicYear})`],
      headers,
      ...dataRows,
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 16 },
      { wch: 10 },
      { wch: 14 },
      { wch: 24 },
      { wch: 22 },
      { wch: 9 },
      ...subjectCols.map((c) => ({ wch: Math.max(18, c.header.length + 2) })),
    ];
    XLSX.utils.book_append_sheet(
      wb,
      ws,
      sanitizeSheetName('Exam_Marks_Entry', 'Marks_Entry', usedSheetNames)
    );
  }

  // Sheet 2: Instructions (Hindi + English)
  const instAoa = [
    ['परीक्षा अंक एक्सेल अपलोड निर्देश / Exam Marks Excel Upload Instructions'],
    [''],
    ['1.', 'Student ID, Roll No, Admission No और Header Row के नाम न बदलें (Do not alter Student ID or header names).'],
    ['2.', 'प्रत्येक विषय के कॉलम में केवल प्राप्त अंक (जैसे 78, 85, 92) भरें।'],
    ['3.', 'यदि कोई छात्र परीक्षा में अनुपस्थित (Absent) है, तो उस विषय के सेल में AB लिखें — इससे परीक्षा उपस्थिति भी अपने आप ABSENT हो जाएगी।'],
    ['4.', 'खाली सेल (Blank Cell) को ERP सुरक्षित रूप से छोड़ देगा (पुराने सेव किए हुए अंक मिटेंगे नहीं)।'],
    ['5.', 'यदि अंक अधिकतम अंक (Max Marks) से अधिक भरे जाएंगे, तो ERP उन्हें अपने आप Max Marks पर सुरक्षित सीमित कर देगा।'],
    ['6.', 'फाइल सेव करने के बाद Exams → अंक प्रविष्टि (Marks Entry) → "Excel से अंक अपलोड करें" बटन पर क्लिक करके अपलोड करें।'],
    [''],
    ['Exam Name:', exam.name],
    ['Class:', exam.className],
    ['Academic Session:', exam.academicYear],
    ['Generated On:', todayIso()],
  ];
  const instWs = XLSX.utils.aoa_to_sheet(instAoa);
  instWs['!cols'] = [{ wch: 18 }, { wch: 95 }];
  XLSX.utils.book_append_sheet(wb, instWs, sanitizeSheetName('Instructions', 'Instructions', usedSheetNames));

  const fileName =
    mode === 'SINGLE_SUBJECT' && singleSubject
      ? `Exam_Marks_Format_${sanitizeFileSlug(exam.className)}_${sanitizeFileSlug(singleSubject.subject)}_${sanitizeFileSlug(exam.name)}.xlsx`
      : `Exam_Marks_Format_${sanitizeFileSlug(exam.className)}_AllSubjects_${sanitizeFileSlug(exam.name)}.xlsx`;

  XLSX.writeFile(wb, fileName);
  return fileName;
}

export interface ParsedExamMarkPreviewRow {
  studentId: string;
  rollNo: string;
  studentName: string;
  subject: string;
  theoryMarks: number;
  practicalMarks: number;
  obtainedMarks: number;
  maxMarks: number;
  isAbsent: boolean;
  grade: string;
}

export interface ParseExamMarksResult {
  fileName: string;
  studentsMatched: number;
  subjectsDetected: string[];
  marksToUpsert: ExamMark[];
  attendanceToUpsert: ExamAttendanceRecord[];
  absentCount: number;
  warnings: string[];
  unmatchedRows: string[];
  previewRows: ParsedExamMarkPreviewRow[];
}

export async function parseExamMarksExcelFile(params: {
  file: File;
  exam: Exam;
  students: Student[];
  subjects: ExamMarksTemplateSubjectSpec[];
  activeSingleSubject?: ExamMarksTemplateSubjectSpec;
  allowedSubjectNames?: string[]; // If Teacher RBAC restricts subjects
  existingMarks: ExamMark[];
  existingExamAttendance: ExamAttendanceRecord[];
  schedules: ExamScheduleItem[];
}): Promise<ParseExamMarksResult> {
  const {
    file,
    exam,
    students,
    subjects,
    activeSingleSubject,
    allowedSubjectNames,
    existingMarks,
    existingExamAttendance,
    schedules,
  } = params;

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const matchStudent = buildStudentMatcher(students);

  const existingMarkMap = new Map<string, ExamMark>();
  existingMarks.forEach((m) => {
    if (m.examId === exam.id) {
      existingMarkMap.set(`${m.studentId}__${normalizeKey(m.subject)}`, m);
    }
  });

  const existingAttMap = new Map<string, ExamAttendanceRecord>();
  existingExamAttendance.forEach((a) => {
    if (a.examId === exam.id) {
      existingAttMap.set(`${a.studentId}__${normalizeKey(a.subject)}`, a);
    }
  });

  const specByKey = new Map<string, ExamMarksTemplateSubjectSpec>();
  subjects.forEach((s) => specByKey.set(normalizeKey(s.subject), s));
  if (activeSingleSubject && !specByKey.has(normalizeKey(activeSingleSubject.subject))) {
    specByKey.set(normalizeKey(activeSingleSubject.subject), activeSingleSubject);
  }

  const allowedSet = allowedSubjectNames
    ? new Set(allowedSubjectNames.map((s) => normalizeKey(s)))
    : null;

  const warnings: string[] = [];
  const unmatchedRows: string[] = [];
  const matchedStudentIds = new Set<string>();
  const subjectsDetectedSet = new Set<string>();

  // Intermediate accumulator keyed by `${studentId}__${subjectKey}`
  interface AccMark {
    student: Student;
    spec: ExamMarksTemplateSubjectSpec;
    theory?: number;
    practical?: number;
    totalOnly?: number;
    isAbsent: boolean;
    attendanceStatus?: ExamAttendanceRecord['status'];
    remarks?: string;
  }
  const accMap = new Map<string, AccMark>();

  const getOrCreateAcc = (student: Student, spec: ExamMarksTemplateSubjectSpec): AccMark => {
    const key = `${student.id}__${normalizeKey(spec.subject)}`;
    let item = accMap.get(key);
    if (!item) {
      item = { student, spec, isAbsent: false };
      accMap.set(key, item);
    }
    return item;
  };

  for (const sheetName of wb.SheetNames) {
    if (isInstructionSheet(sheetName)) continue;
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (rows.length < 2) continue;

    const headerInfo = detectHeaderRow(rows);
    if (!headerInfo) {
      warnings.push(`शीट "${sheetName}" में Student ID / Student Name हेडर नहीं मिला, इसलिए इसे छोड़ा गया।`);
      continue;
    }

    const metaCols = new Set(
      [
        headerInfo.studentIdCol,
        headerInfo.admissionNoCol,
        headerInfo.rollNoCol,
        headerInfo.studentNameCol,
        headerInfo.fatherNameCol,
        headerInfo.classCol,
        headerInfo.sectionCol,
      ].filter((idx) => idx >= 0)
    );

    // Map each remaining column to either single-subject fields or a subject spec
    interface MappedCol {
      colIdx: number;
      spec: ExamMarksTemplateSubjectSpec;
      kind: 'THEORY' | 'PRACTICAL' | 'TOTAL' | 'ATTENDANCE' | 'REMARKS';
    }
    const mappedCols: MappedCol[] = [];

    headerInfo.headers.forEach((rawHeader, colIdx) => {
      if (metaCols.has(colIdx) || !rawHeader) return;
      const hLower = rawHeader.toLowerCase();

      // Check Single-Subject generic headers first (e.g., "Theory Marks [/80]", "Practical Marks [/20]", "Exam Attendance", "Remarks")
      if (
        activeSingleSubject &&
        (hLower.startsWith('theory') || hLower === 'marks' || hLower.startsWith('obtained'))
      ) {
        mappedCols.push({ colIdx, spec: activeSingleSubject, kind: 'THEORY' });
        return;
      }
      if (activeSingleSubject && (hLower.startsWith('practical') || hLower.startsWith('prac'))) {
        mappedCols.push({ colIdx, spec: activeSingleSubject, kind: 'PRACTICAL' });
        return;
      }
      if (activeSingleSubject && (hLower.includes('attendance') || hLower.includes('उपस्थिति') || hLower.startsWith('status'))) {
        mappedCols.push({ colIdx, spec: activeSingleSubject, kind: 'ATTENDANCE' });
        return;
      }
      if (activeSingleSubject && (hLower.includes('remark') || hLower.includes('टिप्पणी'))) {
        mappedCols.push({ colIdx, spec: activeSingleSubject, kind: 'REMARKS' });
        return;
      }

      // Parse Master Matrix headers like "Mathematics [Theory/80]", "Mathematics [Practical/20]", "Hindi [/100]", or "Hindi"
      const bracketMatch = rawHeader.match(/^(.+?)\s*\[([^\]]+)\]\s*$/);
      const baseSubjectRaw = bracketMatch ? bracketMatch[1].trim() : rawHeader.trim();
      const bracketInner = bracketMatch ? bracketMatch[2].toLowerCase() : '';
      const baseKey = normalizeKey(baseSubjectRaw);

      let matchedSpec = specByKey.get(baseKey);
      if (!matchedSpec) {
        // Soft match by prefix/containment
        for (const [k, sp] of specByKey.entries()) {
          if (k === baseKey || baseKey.startsWith(k) || k.startsWith(baseKey)) {
            matchedSpec = sp;
            break;
          }
        }
      }

      if (!matchedSpec) {
        // Ignore summary/computed columns like Total, Percentage, Grade, Rank
        if (
          hLower.includes('total') ||
          hLower.includes('percent') ||
          hLower === '%' ||
          hLower.includes('grade') ||
          hLower.includes('rank') ||
          hLower.includes('result') ||
          hLower.includes('division')
        ) {
          return;
        }
        return;
      }

      if (allowedSet && !allowedSet.has(normalizeKey(matchedSpec.subject))) {
        warnings.push(`विषय "${matchedSpec.subject}" आपके Teacher RBAC में आवंटित नहीं है — छोड़ा गया।`);
        return;
      }

      const kind: MappedCol['kind'] = bracketInner.includes('practical') || bracketInner.includes('prac')
        ? 'PRACTICAL'
        : bracketInner.includes('theory')
        ? 'THEORY'
        : 'TOTAL';

      mappedCols.push({ colIdx, spec: matchedSpec, kind });
    });

    if (mappedCols.length === 0) {
      warnings.push(`शीट "${sheetName}" में इस परीक्षा का कोई मान्य विषय कॉलम नहीं मिला।`);
      continue;
    }

    for (let r = headerInfo.headerRowIdx + 1; r < rows.length; r += 1) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      const nonEmpty = row.some((c) => normalizeStr(c) !== '');
      if (!nonEmpty) continue;

      const stuIdVal = headerInfo.studentIdCol >= 0 ? normalizeStr(row[headerInfo.studentIdCol]) : '';
      const admVal = headerInfo.admissionNoCol >= 0 ? normalizeStr(row[headerInfo.admissionNoCol]) : '';
      const rollVal = headerInfo.rollNoCol >= 0 ? normalizeStr(row[headerInfo.rollNoCol]) : '';
      const nameVal = headerInfo.studentNameCol >= 0 ? normalizeStr(row[headerInfo.studentNameCol]) : '';
      const fatherVal = headerInfo.fatherNameCol >= 0 ? normalizeStr(row[headerInfo.fatherNameCol]) : '';
      const clsVal = headerInfo.classCol >= 0 ? normalizeStr(row[headerInfo.classCol]) : exam.className;

      // Skip accidental summary/total footer rows
      if (
        normalizeKey(nameVal).startsWith('total') ||
        normalizeKey(rollVal).startsWith('total')
      ) {
        continue;
      }

      const student = matchStudent({
        studentId: stuIdVal,
        admissionNo: admVal,
        rollNo: rollVal,
        studentName: nameVal,
        fatherName: fatherVal,
        className: clsVal || exam.className,
      });

      if (!student) {
        if (nameVal || admVal || rollVal || stuIdVal) {
          unmatchedRows.push(
            `Row ${r + 1}: ${nameVal || '(No Name)'} (Roll: ${rollVal || '-'}, Adm: ${admVal || '-'})`
          );
        }
        continue;
      }

      matchedStudentIds.add(student.id);

      mappedCols.forEach((mc) => {
        const rawCell = row[mc.colIdx];
        const cellStr = normalizeStr(rawCell);
        if (!cellStr || cellStr === '-' || cellStr === '—') return;

        if (mc.kind === 'REMARKS') {
          const acc = getOrCreateAcc(student, mc.spec);
          acc.remarks = cellStr;
          return;
        }

        if (mc.kind === 'ATTENDANCE') {
          const acc = getOrCreateAcc(student, mc.spec);
          const k = cellStr.toLowerCase();
          if (k === 'a' || k === 'ab' || k === 'absent' || k === 'अनुपस्थित') {
            acc.isAbsent = true;
            acc.attendanceStatus = 'ABSENT';
          } else if (k === 'l' || k === 'leave' || k === 'medical' || k === 'अवकाश') {
            acc.attendanceStatus = 'LEAVE';
          } else if (k === 'ufm') {
            acc.attendanceStatus = 'UFM';
          } else if (k === 'p' || k === 'present' || k === 'उपस्थित') {
            acc.attendanceStatus = 'PRESENT';
          }
          return;
        }

        if (isAbsentToken(rawCell)) {
          const acc = getOrCreateAcc(student, mc.spec);
          acc.isAbsent = true;
          acc.attendanceStatus = 'ABSENT';
          subjectsDetectedSet.add(mc.spec.subject);
          return;
        }

        const num = Number(cellStr);
        if (Number.isNaN(num)) {
          warnings.push(
            `Row ${r + 1} (${getStudentFullName(student)} • ${mc.spec.subject}): "${cellStr}" मान्य संख्या नहीं है — छोड़ा गया।`
          );
          return;
        }

        const acc = getOrCreateAcc(student, mc.spec);
        subjectsDetectedSet.add(mc.spec.subject);

        if (mc.kind === 'THEORY') {
          if (num < 0 || num > mc.spec.maxTheoryMarks) {
            warnings.push(
              `${getStudentFullName(student)} • ${mc.spec.subject} Theory (${num}) को 0–${mc.spec.maxTheoryMarks} के बीच समायोजित किया गया।`
            );
          }
          acc.theory = Math.max(0, Math.min(mc.spec.maxTheoryMarks, num));
        } else if (mc.kind === 'PRACTICAL') {
          if (num < 0 || num > mc.spec.maxPracticalMarks) {
            warnings.push(
              `${getStudentFullName(student)} • ${mc.spec.subject} Practical (${num}) को 0–${mc.spec.maxPracticalMarks} के बीच समायोजित किया गया।`
            );
          }
          acc.practical = Math.max(0, Math.min(mc.spec.maxPracticalMarks, num));
        } else {
          const totalMax = mc.spec.maxTheoryMarks + mc.spec.maxPracticalMarks || 100;
          if (num < 0 || num > totalMax) {
            warnings.push(
              `${getStudentFullName(student)} • ${mc.spec.subject} (${num}) को 0–${totalMax} के बीच समायोजित किया गया।`
            );
          }
          acc.totalOnly = Math.max(0, Math.min(totalMax, num));
        }
      });
    }
  }

  const marksToUpsert: ExamMark[] = [];
  const attendanceToUpsert: ExamAttendanceRecord[] = [];
  const previewRows: ParsedExamMarkPreviewRow[] = [];
  let absentCount = 0;

  accMap.forEach((acc) => {
    const key = `${acc.student.id}__${normalizeKey(acc.spec.subject)}`;
    const prevMark = existingMarkMap.get(key);
    const prevAtt = existingAttMap.get(key);
    const sched = schedules.find(
      (s) => s.examId === exam.id && normalizeKey(s.subject) === normalizeKey(acc.spec.subject)
    );

    const maxTheory = acc.spec.maxTheoryMarks;
    const maxPrac = acc.spec.maxPracticalMarks;
    const totalMax = maxTheory + maxPrac || 100;

    let theoryVal = 0;
    let pracVal = 0;
    let totalObt = 0;
    let grade = 'E';

    if (acc.isAbsent) {
      absentCount += 1;
      theoryVal = 0;
      pracVal = 0;
      totalObt = 0;
      grade = 'AB';
    } else if (acc.totalOnly !== undefined) {
      totalObt = acc.totalOnly;
      if (maxPrac > 0) {
        theoryVal = Math.min(maxTheory, totalObt);
        pracVal = Math.max(0, Math.min(maxPrac, totalObt - theoryVal));
      } else {
        theoryVal = totalObt;
        pracVal = 0;
      }
      grade = computeExamGrade(totalMax > 0 ? (totalObt / totalMax) * 100 : 0);
    } else if (acc.theory !== undefined || acc.practical !== undefined) {
      theoryVal = acc.theory ?? prevMark?.theoryMarks ?? 0;
      pracVal = acc.practical ?? prevMark?.practicalMarks ?? 0;
      totalObt = Math.min(totalMax, theoryVal + pracVal);
      grade = computeExamGrade(totalMax > 0 ? (totalObt / totalMax) * 100 : 0);
    } else if (acc.attendanceStatus) {
      // Only attendance status was specified (e.g. P or L without marks)
      attendanceToUpsert.push({
        id: prevAtt?.id || generateId('eatt'),
        examId: exam.id,
        scheduleId: sched?.id || prevAtt?.scheduleId,
        className: exam.className,
        section: acc.student.section || 'A',
        subject: acc.spec.subject,
        examDate: sched?.examDate || exam.startDate || todayIso(),
        studentId: acc.student.id,
        status: acc.attendanceStatus,
        answerSheetNo: prevAtt?.answerSheetNo || '',
        seatNo: prevAtt?.seatNo || '',
        remarks: acc.remarks ?? prevAtt?.remarks ?? '',
        invigilatorName: sched?.invigilatorName || prevAtt?.invigilatorName || '',
      });
      return;
    } else {
      return;
    }

    const markRecord: ExamMark = {
      id: prevMark?.id || generateId('mrk'),
      examId: exam.id,
      studentId: acc.student.id,
      className: exam.className,
      subject: acc.spec.subject,
      maxMarks: totalMax,
      maxTheoryMarks: maxTheory,
      maxPracticalMarks: maxPrac,
      theoryMarks: theoryVal,
      practicalMarks: pracVal,
      obtainedMarks: totalObt,
      isAbsent: acc.isAbsent,
      grade,
      remarks:
        acc.remarks !== undefined
          ? acc.remarks
          : acc.isAbsent
          ? 'Absent in Exam'
          : prevMark?.remarks || '',
    };
    marksToUpsert.push(markRecord);

    if (acc.isAbsent || acc.attendanceStatus) {
      attendanceToUpsert.push({
        id: prevAtt?.id || generateId('eatt'),
        examId: exam.id,
        scheduleId: sched?.id || prevAtt?.scheduleId,
        className: exam.className,
        section: acc.student.section || 'A',
        subject: acc.spec.subject,
        examDate: sched?.examDate || exam.startDate || todayIso(),
        studentId: acc.student.id,
        status: acc.isAbsent ? 'ABSENT' : acc.attendanceStatus || 'PRESENT',
        answerSheetNo: prevAtt?.answerSheetNo || '',
        seatNo: prevAtt?.seatNo || '',
        remarks: acc.remarks ?? prevAtt?.remarks ?? '',
        invigilatorName: sched?.invigilatorName || prevAtt?.invigilatorName || '',
      });
    }

    previewRows.push({
      studentId: acc.student.id,
      rollNo: acc.student.rollNo || '—',
      studentName: getStudentFullName(acc.student),
      subject: acc.spec.subject,
      theoryMarks: theoryVal,
      practicalMarks: pracVal,
      obtainedMarks: totalObt,
      maxMarks: totalMax,
      isAbsent: acc.isAbsent,
      grade,
    });
  });

  return {
    fileName: file.name,
    studentsMatched: matchedStudentIds.size,
    subjectsDetected: Array.from(subjectsDetectedSet),
    marksToUpsert,
    attendanceToUpsert,
    absentCount,
    warnings,
    unmatchedRows,
    previewRows,
  };
}

// ============================================================================
// 2. EXAM HALL ATTENDANCE — EXCEL TEMPLATE DOWNLOAD & BULK PARSER
// ============================================================================

export function downloadExamAttendanceExcelTemplate(params: {
  exam: Exam;
  subject: string;
  examDate: string;
  students: Student[];
  existingExamAttendance: ExamAttendanceRecord[];
  schoolName?: string;
}): string {
  const {
    exam,
    subject,
    examDate,
    students,
    existingExamAttendance,
    schoolName = 'Madani Memorial Public School, Nagora',
  } = params;

  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  const attMap = new Map<string, ExamAttendanceRecord>();
  existingExamAttendance.forEach((a) => {
    if (a.examId === exam.id && normalizeKey(a.subject) === normalizeKey(subject)) {
      attMap.set(a.studentId, a);
    }
  });

  const sortedStudents = [...students].sort((a, b) =>
    (a.rollNo || '').localeCompare(b.rollNo || '', undefined, { numeric: true })
  );

  const headers = [
    'Student ID',
    'Roll No',
    'Admission No',
    'Student Name',
    'Father Name',
    'Section',
    'Status (P/A/L/UFM)',
    'Answer Sheet No',
    'Seat No',
    'Remarks',
  ];

  const dataRows = sortedStudents.map((stu, idx) => {
    const rec = attMap.get(stu.id);
    const code =
      rec?.status === 'ABSENT'
        ? 'A'
        : rec?.status === 'LEAVE'
        ? 'L'
        : rec?.status === 'UFM'
        ? 'UFM'
        : 'P';
    return [
      stu.id,
      stu.rollNo || '',
      stu.admissionNo || '',
      getStudentFullName(stu),
      stu.fatherName || '',
      stu.section || 'A',
      code,
      rec?.answerSheetNo || '',
      rec?.seatNo || `B-${idx + 1}`,
      rec?.remarks || '',
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([
    [`${schoolName} — Exam Hall Attendance (${exam.name} | ${exam.className} | ${subject} | ${examDate})`],
    headers,
    ...dataRows,
  ]);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 10 },
    { wch: 14 },
    { wch: 24 },
    { wch: 22 },
    { wch: 9 },
    { wch: 20 },
    { wch: 18 },
    { wch: 12 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName('Exam_Attendance', 'Exam_Attendance', usedNames));

  const instWs = XLSX.utils.aoa_to_sheet([
    ['परीक्षा उपस्थिति एक्सेल निर्देश / Exam Hall Attendance Excel Instructions'],
    ['Status कोड:', 'P = Present (उपस्थित), A = Absent (अनुपस्थित), L = Leave/Medical (अवकाश), UFM = Unfair Means'],
    ['नोट:', 'यदि किसी छात्र को A (Absent) किया जाता है, तो उसकी अंक तालिका (Marks) भी अपने आप AB (Absent) हो जाएगी।'],
  ]);
  instWs['!cols'] = [{ wch: 18 }, { wch: 90 }];
  XLSX.utils.book_append_sheet(wb, instWs, sanitizeSheetName('Instructions', 'Instructions', usedNames));

  const fileName = `Exam_Attendance_Format_${sanitizeFileSlug(exam.className)}_${sanitizeFileSlug(subject)}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export interface ParseExamAttendanceResult {
  fileName: string;
  studentsMatched: number;
  recordsToUpsert: ExamAttendanceRecord[];
  counts: { PRESENT: number; ABSENT: number; LEAVE: number; UFM: number };
  warnings: string[];
  unmatchedRows: string[];
  previewRows: {
    rollNo: string;
    studentName: string;
    status: ExamAttendanceRecord['status'];
    answerSheetNo: string;
    seatNo: string;
  }[];
}

export async function parseExamAttendanceExcelFile(params: {
  file: File;
  exam: Exam;
  subject: string;
  examDate: string;
  scheduleId?: string;
  invigilatorName?: string;
  students: Student[];
  existingExamAttendance: ExamAttendanceRecord[];
}): Promise<ParseExamAttendanceResult> {
  const {
    file,
    exam,
    subject,
    examDate,
    scheduleId,
    invigilatorName,
    students,
    existingExamAttendance,
  } = params;

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const matchStudent = buildStudentMatcher(students);

  const existingAttMap = new Map<string, ExamAttendanceRecord>();
  existingExamAttendance.forEach((a) => {
    if (a.examId === exam.id && normalizeKey(a.subject) === normalizeKey(subject)) {
      existingAttMap.set(a.studentId, a);
    }
  });

  const recordsMap = new Map<string, ExamAttendanceRecord>();
  const previewRows: ParseExamAttendanceResult['previewRows'] = [];
  const warnings: string[] = [];
  const unmatchedRows: string[] = [];

  for (const sheetName of wb.SheetNames) {
    if (isInstructionSheet(sheetName)) continue;
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (rows.length < 2) continue;

    const headerInfo = detectHeaderRow(rows);
    if (!headerInfo) continue;

    const lower = headerInfo.headers.map((h) => h.toLowerCase());
    const statusCol = lower.findIndex(
      (h) => h.includes('status') || h.includes('attendance') || h.includes('उपस्थिति')
    );
    const copyCol = lower.findIndex(
      (h) => h.includes('answer') || h.includes('copy') || h.includes('पुस्तिका')
    );
    const seatCol = lower.findIndex((h) => h.includes('seat') || h.includes('bench'));
    const remarkCol = lower.findIndex((h) => h.includes('remark') || h.includes('टिप्पणी'));

    if (statusCol < 0) {
      warnings.push(`शीट "${sheetName}" में Status (P/A/L/UFM) कॉलम नहीं मिला।`);
      continue;
    }

    for (let r = headerInfo.headerRowIdx + 1; r < rows.length; r += 1) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      if (!row.some((c) => normalizeStr(c) !== '')) continue;

      const stu = matchStudent({
        studentId: headerInfo.studentIdCol >= 0 ? normalizeStr(row[headerInfo.studentIdCol]) : '',
        admissionNo: headerInfo.admissionNoCol >= 0 ? normalizeStr(row[headerInfo.admissionNoCol]) : '',
        rollNo: headerInfo.rollNoCol >= 0 ? normalizeStr(row[headerInfo.rollNoCol]) : '',
        studentName: headerInfo.studentNameCol >= 0 ? normalizeStr(row[headerInfo.studentNameCol]) : '',
        fatherName: headerInfo.fatherNameCol >= 0 ? normalizeStr(row[headerInfo.fatherNameCol]) : '',
        className: exam.className,
      });

      if (!stu) {
        const nm = headerInfo.studentNameCol >= 0 ? normalizeStr(row[headerInfo.studentNameCol]) : '';
        if (nm) unmatchedRows.push(`Row ${r + 1}: ${nm}`);
        continue;
      }

      const rawSt = normalizeKey(row[statusCol]);
      if (!rawSt) continue;
      let status: ExamAttendanceRecord['status'] | null = null;
      if (rawSt === 'p' || rawSt === 'present' || rawSt === '1' || rawSt === 'उपस्थित') {
        status = 'PRESENT';
      } else if (rawSt === 'a' || rawSt === 'ab' || rawSt === 'absent' || rawSt === '0' || rawSt === 'अनुपस्थित') {
        status = 'ABSENT';
      } else if (rawSt === 'l' || rawSt === 'leave' || rawSt === 'medical' || rawSt === 'अवकाश') {
        status = 'LEAVE';
      } else if (rawSt === 'ufm') {
        status = 'UFM';
      }

      if (!status) {
        warnings.push(`Row ${r + 1} (${getStudentFullName(stu)}): अमान्य Status "${normalizeStr(row[statusCol])}" — छोड़ा गया।`);
        continue;
      }

      const prev = existingAttMap.get(stu.id);
      const answerSheetNo = copyCol >= 0 ? normalizeStr(row[copyCol]) : prev?.answerSheetNo || '';
      const seatNo = seatCol >= 0 ? normalizeStr(row[seatCol]) : prev?.seatNo || '';
      const remarks = remarkCol >= 0 ? normalizeStr(row[remarkCol]) : prev?.remarks || '';

      recordsMap.set(stu.id, {
        id: prev?.id || generateId('eatt'),
        examId: exam.id,
        scheduleId: scheduleId || prev?.scheduleId,
        className: exam.className,
        section: stu.section || 'A',
        subject,
        examDate: examDate || exam.startDate || todayIso(),
        studentId: stu.id,
        status,
        answerSheetNo,
        seatNo,
        remarks,
        invigilatorName: invigilatorName || prev?.invigilatorName || '',
      });

      previewRows.push({
        rollNo: stu.rollNo || '—',
        studentName: getStudentFullName(stu),
        status,
        answerSheetNo,
        seatNo,
      });
    }
  }

  const recordsToUpsert = Array.from(recordsMap.values());
  const counts = { PRESENT: 0, ABSENT: 0, LEAVE: 0, UFM: 0 };
  recordsToUpsert.forEach((r) => {
    counts[r.status] += 1;
  });

  return {
    fileName: file.name,
    studentsMatched: recordsToUpsert.length,
    recordsToUpsert,
    counts,
    warnings,
    unmatchedRows,
    previewRows,
  };
}

// ============================================================================
// 3. STUDENT ATTENDANCE — MONTHLY (1-31) & SINGLE-DAY EXCEL TEMPLATE + PARSER
// ============================================================================

export function parseAttendanceStatusCode(raw: unknown): AttendanceStatus | 'SKIP' | null {
  const s = normalizeStr(raw);
  if (!s) return 'SKIP';
  const k = s.toLowerCase();
  if (
    k === 'sun' ||
    k === 'sunday' ||
    k === 'hol' ||
    k === 'holiday' ||
    k === 'off' ||
    k === '-' ||
    k === '—' ||
    k === 'n/a' ||
    k === 'रविवार'
  ) {
    return 'SKIP';
  }
  if (k === 'p' || k === 'present' || k === '1' || k === '✓' || k === '✔' || k === 'उ' || k === 'उपस्थित') {
    return 'PRESENT';
  }
  if (k === 'a' || k === 'ab' || k === 'absent' || k === '0' || k === 'x' || k === 'अ' || k === 'अनुपस्थित') {
    return 'ABSENT';
  }
  if (k === 'l' || k === 'leave' || k === 'ml' || k === 'cl' || k === 'छुट्टी' || k === 'अवकाश') {
    return 'LEAVE';
  }
  if (k === 'hd' || k === 'h' || k === 'half' || k === 'half_day' || k === 'half day' || k === 'आधा') {
    return 'HALF_DAY';
  }
  if (k === 'lt' || k === 'late' || k === 'देरी') {
    return 'LATE';
  }
  return null;
}

export interface DownloadStudentAttendanceTemplateParams {
  mode: 'MONTHLY' | 'SINGLE_DAY';
  scope: 'SELECTED_CLASS' | 'ALL_CLASSES';
  selectedMonth: string; // YYYY-MM
  selectedDate: string; // YYYY-MM-DD
  selectedClass: string;
  selectedSection: string;
  students: Student[]; // Already filtered to eligible/active students
  existingAttendance: StudentAttendanceRecord[];
  holidays: SchoolHoliday[];
  schoolName?: string;
}

export function downloadStudentAttendanceExcelTemplate(
  params: DownloadStudentAttendanceTemplateParams
): string {
  const {
    mode,
    scope,
    selectedMonth,
    selectedDate,
    selectedClass,
    selectedSection,
    students,
    existingAttendance,
    holidays,
    schoolName = 'Madani Memorial Public School, Nagora',
  } = params;

  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  const attLookup = new Map<string, AttendanceStatus>();
  existingAttendance.forEach((rec) => {
    attLookup.set(`${rec.studentId}__${rec.date}`, rec.status);
  });

  // Group students by class if ALL_CLASSES, else single sheet for selected class
  const groups: { label: string; list: Student[] }[] = [];
  if (scope === 'ALL_CLASSES') {
    const byClass = new Map<string, Student[]>();
    students.forEach((s) => {
      const cls = s.className || 'Unassigned';
      const arr = byClass.get(cls) || [];
      arr.push(s);
      byClass.set(cls, arr);
    });
    byClass.forEach((list, cls) => {
      groups.push({ label: cls, list });
    });
  } else {
    groups.push({
      label: `${selectedClass || 'Class'}_${selectedSection || 'A'}`,
      list: students,
    });
  }

  const dayCols = getMonthDayColumns(selectedMonth, holidays);

  groups.forEach((grp) => {
    const sorted = [...grp.list].sort((a, b) => {
      const secCmp = (a.section || 'A').localeCompare(b.section || 'A');
      if (secCmp !== 0) return secCmp;
      return (a.rollNo || '').localeCompare(b.rollNo || '', undefined, { numeric: true });
    });

    if (mode === 'MONTHLY') {
      const headers = [
        'Student ID',
        'Roll No',
        'Admission No',
        'Student Name',
        'Father Name',
        'Class',
        'Section',
        ...dayCols.map((d) => `${String(d.day).padStart(2, '0')} (${d.weekdayShort})`),
      ];

      const dataRows = sorted.map((stu) => {
        const dayCells = dayCols.map((d) => {
          const saved = attLookup.get(`${stu.id}__${d.isoDate}`);
          if (saved) return statusToShortCode(saved);
          if (d.isSunday) return 'SUN';
          if (d.isHoliday) return 'HOL';
          return '';
        });
        return [
          stu.id,
          stu.rollNo || '',
          stu.admissionNo || '',
          getStudentFullName(stu),
          stu.fatherName || '',
          stu.className || '',
          stu.section || 'A',
          ...dayCells,
        ];
      });

      const ws = XLSX.utils.aoa_to_sheet([
        [`${schoolName} — Monthly Attendance Format (${grp.label} | Month: ${selectedMonth})`],
        headers,
        ...dataRows,
      ]);
      ws['!cols'] = [
        { wch: 16 },
        { wch: 9 },
        { wch: 14 },
        { wch: 24 },
        { wch: 22 },
        { wch: 12 },
        { wch: 8 },
        ...dayCols.map(() => ({ wch: 8 })),
      ];
      XLSX.utils.book_append_sheet(
        wb,
        ws,
        sanitizeSheetName(grp.label, 'Attendance', usedNames)
      );
    } else {
      // SINGLE_DAY mode
      const dayCheck = isSundayOrHoliday(selectedDate, holidays);
      const defaultNonWorking = dayCheck.isSunday ? 'SUN' : dayCheck.holiday ? 'HOL' : '';
      const headers = [
        'Student ID',
        'Roll No',
        'Admission No',
        'Student Name',
        'Father Name',
        'Class',
        'Section',
        'Date (YYYY-MM-DD)',
        'Status (P/A/L/HD/Lt)',
      ];
      const dataRows = sorted.map((stu) => {
        const saved = attLookup.get(`${stu.id}__${selectedDate}`);
        return [
          stu.id,
          stu.rollNo || '',
          stu.admissionNo || '',
          getStudentFullName(stu),
          stu.fatherName || '',
          stu.className || '',
          stu.section || 'A',
          selectedDate,
          saved ? statusToShortCode(saved) : defaultNonWorking,
        ];
      });

      const ws = XLSX.utils.aoa_to_sheet([
        [`${schoolName} — Daily Attendance Format (${grp.label} | Date: ${selectedDate})`],
        headers,
        ...dataRows,
      ]);
      ws['!cols'] = [
        { wch: 16 },
        { wch: 9 },
        { wch: 14 },
        { wch: 24 },
        { wch: 22 },
        { wch: 12 },
        { wch: 8 },
        { wch: 18 },
        { wch: 20 },
      ];
      XLSX.utils.book_append_sheet(
        wb,
        ws,
        sanitizeSheetName(grp.label, 'Daily_Att', usedNames)
      );
    }
  });

  // Instructions Sheet
  const instWs = XLSX.utils.aoa_to_sheet([
    ['छात्र उपस्थिति एक्सेल अपलोड निर्देश / Student Attendance Excel Upload Instructions'],
    [''],
    ['उपस्थिति कोड (Status Codes):', 'P = Present (उपस्थित) | A = Absent (अनुपस्थित) | L = Leave (अवकाश) | HD = Half Day (आधा दिन) | Lt = Late (देरी)'],
    ['रविवार / अवकाश:', 'SUN और HOL वाले सेल को खाली या जैसा का तैसा छोड़ दें — ERP उन्हें सुरक्षित रूप से छोड़ देगा।'],
    ['खाली सेल (Blank):', 'खाली छोड़े गए दिनों का पुराना डेटा नहीं मिटेगा (केवल भरे हुए सेल अपडेट होंगे)।'],
    ['मासिक या एक दिन:', 'आप 1–31 तारीख वाले पूरे महीने की शीट या एक दिन की शीट — दोनों सीधे अपलोड कर सकते हैं।'],
    ['सभी कक्षाएं:', 'यदि आपने "सभी कक्षाएं (All Classes)" फॉर्मेट डाउनलोड किया है, तो सभी शीट भरकर एक ही बार में अपलोड करें!'],
    [''],
    ['Month:', selectedMonth],
    ['Date:', selectedDate],
    ['Generated On:', todayIso()],
  ]);
  instWs['!cols'] = [{ wch: 26 }, { wch: 96 }];
  XLSX.utils.book_append_sheet(wb, instWs, sanitizeSheetName('Instructions', 'Instructions', usedNames));

  const scopeSlug =
    scope === 'ALL_CLASSES'
      ? 'All_Classes'
      : `${sanitizeFileSlug(selectedClass)}_${sanitizeFileSlug(selectedSection)}`;
  const timeSlug = mode === 'MONTHLY' ? selectedMonth : selectedDate;
  const fileName = `Attendance_Format_${scopeSlug}_${timeSlug}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export interface ParsedAttendancePreviewRow {
  studentName: string;
  className: string;
  section: string;
  rollNo: string;
  presentDays: number;
  absentDays: number;
  otherDays: number;
  totalUpdated: number;
}

export interface ParseStudentAttendanceResult {
  fileName: string;
  studentsMatched: number;
  recordsToUpsert: StudentAttendanceRecord[];
  datesCovered: string[];
  countsByStatus: Record<AttendanceStatus, number>;
  warnings: string[];
  unmatchedRows: string[];
  previewRows: ParsedAttendancePreviewRow[];
}

export async function parseStudentAttendanceExcelFile(params: {
  file: File;
  selectedMonth: string; // YYYY-MM
  selectedDate: string; // YYYY-MM-DD
  students: Student[]; // All active students (or teacher-allowed students)
  existingAttendance: StudentAttendanceRecord[];
  markedBy: string;
  canEditClassSection?: (className: string, section: string) => boolean;
}): Promise<ParseStudentAttendanceResult> {
  const {
    file,
    selectedMonth,
    selectedDate,
    students,
    existingAttendance,
    markedBy,
    canEditClassSection,
  } = params;

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const matchStudent = buildStudentMatcher(students);

  const existingIdMap = new Map<string, string>();
  existingAttendance.forEach((rec) => {
    existingIdMap.set(`${rec.studentId}__${rec.date}`, rec.id);
  });

  const [ymYearStr, ymMonthStr] = selectedMonth.split('-');
  const ymYear = Number(ymYearStr) || new Date().getFullYear();
  const ymMonth = Number(ymMonthStr) || new Date().getMonth() + 1;
  const maxDaysInSelectedMonth = new Date(ymYear, ymMonth, 0).getDate();

  const recordsMap = new Map<string, StudentAttendanceRecord>();
  const studentSummaryMap = new Map<string, ParsedAttendancePreviewRow>();
  const datesSet = new Set<string>();
  const warnings: string[] = [];
  const unmatchedRows: string[] = [];
  const markedAtIso = new Date().toISOString();

  for (const sheetName of wb.SheetNames) {
    if (isInstructionSheet(sheetName)) continue;
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (rows.length < 2) continue;

    // Try to detect month from banner row 0 if present (e.g. "Month: 2026-08")
    let sheetMonth = selectedMonth;
    let sheetMaxDays = maxDaysInSelectedMonth;
    const firstCellBanner = normalizeStr(rows[0]?.[0]);
    const bannerMonthMatch = firstCellBanner.match(/Month:\s*(\d{4}-\d{2})/i);
    if (bannerMonthMatch) {
      sheetMonth = bannerMonthMatch[1];
      const [by, bm] = sheetMonth.split('-').map(Number);
      if (by && bm) sheetMaxDays = new Date(by, bm, 0).getDate();
    }

    const headerInfo = detectHeaderRow(rows);
    if (!headerInfo) continue;

    const metaCols = new Set(
      [
        headerInfo.studentIdCol,
        headerInfo.admissionNoCol,
        headerInfo.rollNoCol,
        headerInfo.studentNameCol,
        headerInfo.fatherNameCol,
        headerInfo.classCol,
        headerInfo.sectionCol,
      ].filter((idx) => idx >= 0)
    );

    // Detect day columns (monthly matrix) OR single-day Status + Date columns
    const dayColMappings: { colIdx: number; isoDate: string }[] = [];
    let singleDateCol = -1;
    let singleStatusCol = -1;

    headerInfo.headers.forEach((rawH, colIdx) => {
      if (metaCols.has(colIdx) || !rawH) return;
      const hLower = rawH.toLowerCase();

      if (hLower.includes('date') || hLower.includes('तारीख') || hLower.includes('दिनांक')) {
        singleDateCol = colIdx;
        return;
      }
      if (hLower.includes('status') || hLower.includes('attendance') || hLower.includes('उपस्थिति')) {
        singleStatusCol = colIdx;
        return;
      }

      // Check full date in header (YYYY-MM-DD or DD/MM/YYYY)
      const fullDate = parseExcelDateCell(rawH);
      if (fullDate) {
        dayColMappings.push({ colIdx, isoDate: fullDate });
        return;
      }

      // Check day number header: "01 (Mo)", "1", "15", "05-Wed"
      const dayMatch = rawH.match(/^0?([1-9]|[12]\d|3[01])(?:\s*\(|\s+-|\s*$)/);
      if (dayMatch) {
        const dayNum = Number(dayMatch[1]);
        if (dayNum >= 1 && dayNum <= sheetMaxDays) {
          dayColMappings.push({
            colIdx,
            isoDate: `${sheetMonth}-${String(dayNum).padStart(2, '0')}`,
          });
        }
      }
    });

    if (dayColMappings.length === 0 && singleStatusCol < 0) {
      warnings.push(
        `शीट "${sheetName}" में तारीख (01–31) या Status कॉलम नहीं मिला — छोड़ा गया।`
      );
      continue;
    }

    for (let r = headerInfo.headerRowIdx + 1; r < rows.length; r += 1) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      if (!row.some((c) => normalizeStr(c) !== '')) continue;

      const stuIdVal = headerInfo.studentIdCol >= 0 ? normalizeStr(row[headerInfo.studentIdCol]) : '';
      const admVal = headerInfo.admissionNoCol >= 0 ? normalizeStr(row[headerInfo.admissionNoCol]) : '';
      const rollVal = headerInfo.rollNoCol >= 0 ? normalizeStr(row[headerInfo.rollNoCol]) : '';
      const nameVal = headerInfo.studentNameCol >= 0 ? normalizeStr(row[headerInfo.studentNameCol]) : '';
      const fatherVal = headerInfo.fatherNameCol >= 0 ? normalizeStr(row[headerInfo.fatherNameCol]) : '';
      const clsVal = headerInfo.classCol >= 0 ? normalizeStr(row[headerInfo.classCol]) : '';

      if (normalizeKey(nameVal).startsWith('total') || normalizeKey(rollVal).startsWith('total')) {
        continue;
      }

      const student = matchStudent({
        studentId: stuIdVal,
        admissionNo: admVal,
        rollNo: rollVal,
        studentName: nameVal,
        fatherName: fatherVal,
        className: clsVal,
      });

      if (!student) {
        if (nameVal || admVal || rollVal || stuIdVal) {
          unmatchedRows.push(
            `${sheetName} Row ${r + 1}: ${nameVal || '(No Name)'} (Roll: ${rollVal || '-'}, Adm: ${admVal || '-'})`
          );
        }
        continue;
      }

      if (canEditClassSection && !canEditClassSection(student.className, student.section || 'A')) {
        warnings.push(
          `${getStudentFullName(student)} (${student.className}-${student.section || 'A'}) आपकी आवंटित कक्षा में नहीं है — छोड़ा गया।`
        );
        continue;
      }

      const addRecord = (isoDate: string, rawCell: unknown) => {
        const parsedStatus = parseAttendanceStatusCode(rawCell);
        if (parsedStatus === 'SKIP') return;
        if (!parsedStatus) {
          warnings.push(
            `${getStudentFullName(student)} (${isoDate}): अमान्य कोड "${normalizeStr(rawCell)}" — छोड़ा गया (मान्य: P, A, L, HD, Lt)।`
          );
          return;
        }
        const key = `${student.id}__${isoDate}`;
        recordsMap.set(key, {
          id: existingIdMap.get(key) || generateId('satt'),
          studentId: student.id,
          className: student.className,
          section: student.section || 'A',
          date: isoDate,
          status: parsedStatus,
          markedAt: markedAtIso,
          markedBy,
          method: 'REGISTER',
        });
        datesSet.add(isoDate);

        let summary = studentSummaryMap.get(student.id);
        if (!summary) {
          summary = {
            studentName: getStudentFullName(student),
            className: student.className,
            section: student.section || 'A',
            rollNo: student.rollNo || '—',
            presentDays: 0,
            absentDays: 0,
            otherDays: 0,
            totalUpdated: 0,
          };
          studentSummaryMap.set(student.id, summary);
        }
        summary.totalUpdated += 1;
        if (parsedStatus === 'PRESENT') summary.presentDays += 1;
        else if (parsedStatus === 'ABSENT') summary.absentDays += 1;
        else summary.otherDays += 1;
      };

      if (dayColMappings.length > 0) {
        dayColMappings.forEach((dc) => {
          addRecord(dc.isoDate, row[dc.colIdx]);
        });
      } else if (singleStatusCol >= 0) {
        const rowDate =
          singleDateCol >= 0 ? parseExcelDateCell(row[singleDateCol]) || selectedDate : selectedDate;
        addRecord(rowDate, row[singleStatusCol]);
      }
    }
  }

  const recordsToUpsert = Array.from(recordsMap.values());
  const countsByStatus: Record<AttendanceStatus, number> = {
    PRESENT: 0,
    ABSENT: 0,
    LEAVE: 0,
    HALF_DAY: 0,
    LATE: 0,
  };
  recordsToUpsert.forEach((rec) => {
    countsByStatus[rec.status] += 1;
  });

  return {
    fileName: file.name,
    studentsMatched: studentSummaryMap.size,
    recordsToUpsert,
    datesCovered: Array.from(datesSet).sort(),
    countsByStatus,
    warnings,
    unmatchedRows,
    previewRows: Array.from(studentSummaryMap.values()),
  };
}
