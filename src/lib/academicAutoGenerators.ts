import {
  Exam,
  ExamMark,
  ExamScheduleItem,
  HolidayCategory,
  SchoolClass,
  SchoolHoliday,
  Student,
  StudentAttendanceRecord,
  SubjectItem,
} from '../types/erp';
import { generateId, todayIso } from './mediaUtils';

export const DEFAULT_MP_SCHOOL_HOLIDAYS: SchoolHoliday[] = [
  {
    id: 'hol_makar_sankranti',
    title: 'Makar Sankranti Holiday',
    titleHi: 'मकर संक्रांति अवकाश',
    fromDate: '2026-01-14',
    toDate: '2026-01-14',
    category: 'FESTIVAL',
    description: 'मकर संक्रांति पर्व अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_republic_day',
    title: 'Republic Day (Celebration & Flag Hoisting)',
    titleHi: 'गणतंत्र दिवस (ध्वजारोहण समारोह)',
    fromDate: '2026-01-26',
    toDate: '2026-01-26',
    category: 'NATIONAL',
    description: 'राष्ट्रीय पर्व — विद्यालय में ध्वजारोहण के पश्चात शैक्षणिक अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_maha_shivratri',
    title: 'Maha Shivratri',
    titleHi: 'महाशिवरात्रि अवकाश',
    fromDate: '2026-02-15',
    toDate: '2026-02-15',
    category: 'FESTIVAL',
    description: 'महाशिवरात्रि शासकीय अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_holi_dhulendi',
    title: 'Holi & Dhulendi Festival Break',
    titleHi: 'होली एवं धुलेंडी पर्व अवकाश',
    fromDate: '2026-03-03',
    toDate: '2026-03-05',
    category: 'FESTIVAL',
    description: 'होली एवं रंगपंचमी उत्सव अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_eid_ul_fitr',
    title: 'Eid-ul-Fitr (Meethi Eid)',
    titleHi: 'ईद-उल-फ़ित्र (मीठी ईद) अवकाश',
    fromDate: '2026-03-20',
    toDate: '2026-03-21',
    category: 'FESTIVAL',
    description: 'ईद-उल-फ़ित्र पर्व अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_ambedkar_jayanti',
    title: 'Dr. B.R. Ambedkar Jayanti',
    titleHi: 'डॉ. भीमराव अम्बेडकर जयंती',
    fromDate: '2026-04-14',
    toDate: '2026-04-14',
    category: 'NATIONAL',
    description: 'अम्बेडकर जयंती शासकीय अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_eid_ul_adha',
    title: 'Eid-ul-Adha (Bakrid)',
    titleHi: 'ईद-उल-अज़हा (बकरीद) अवकाश',
    fromDate: '2026-05-27',
    toDate: '2026-05-28',
    category: 'FESTIVAL',
    description: 'ईद-उल-अज़हा पर्व अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_muharram',
    title: 'Muharram (Youm-e-Ashura)',
    titleHi: 'मुहर्रम अवकाश',
    fromDate: '2026-06-26',
    toDate: '2026-06-26',
    category: 'FESTIVAL',
    description: 'मुहर्रम शासकीय अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_independence_day',
    title: 'Independence Day (Flag Hoisting)',
    titleHi: 'स्वतंत्रता दिवस (ध्वजारोहण समारोह)',
    fromDate: '2026-08-15',
    toDate: '2026-08-15',
    category: 'NATIONAL',
    description: 'राष्ट्रीय पर्व — ध्वजारोहण एवं सांस्कृतिक कार्यक्रम के पश्चात शैक्षणिक अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_milad_un_nabi',
    title: 'Milad-un-Nabi (Eid-e-Milad)',
    titleHi: 'मिलाद-उन-नबी (ईद-ए-मिलाद) अवकाश',
    fromDate: '2026-08-26',
    toDate: '2026-08-26',
    category: 'FESTIVAL',
    description: 'ईद-ए-मिलाद पर्व अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_rakshabandhan',
    title: 'Rakshabandhan Holiday',
    titleHi: 'रक्षाबंधन पर्व अवकाश',
    fromDate: '2026-08-28',
    toDate: '2026-08-28',
    category: 'FESTIVAL',
    description: 'रक्षाबंधन अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_janmashtami',
    title: 'Shri Krishna Janmashtami',
    titleHi: 'श्रीकृष्ण जन्माष्टमी अवकाश',
    fromDate: '2026-09-04',
    toDate: '2026-09-04',
    category: 'FESTIVAL',
    description: 'श्रीकृष्ण जन्माष्टमी शासकीय अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_gandhi_jayanti',
    title: 'Mahatma Gandhi Jayanti',
    titleHi: 'महात्मा गांधी जयंती',
    fromDate: '2026-10-02',
    toDate: '2026-10-02',
    category: 'NATIONAL',
    description: 'गांधी जयंती राष्ट्रीय अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_dussehra_break',
    title: 'Dussehra / Vijayadashami Holidays',
    titleHi: 'दशहरा (विजयादशमी) अवकाश',
    fromDate: '2026-10-19',
    toDate: '2026-10-21',
    category: 'VACATION',
    description: 'म.प्र. शासन दशहरा पर्व अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_diwali_vacation',
    title: 'Diwali & Govardhan Puja Vacation',
    titleHi: 'दीपावली एवं गोवर्धन पूजा विशेष अवकाश',
    fromDate: '2026-11-06',
    toDate: '2026-11-11',
    category: 'VACATION',
    description: 'म.प्र. शासन स्कूल शिक्षा विभाग दीपावली अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_bisen_birsa_jayanti',
    title: 'Birsa Munda Jayanti (Janjatiya Gaurav Divas)',
    titleHi: 'भगवान बिरसा मुंडा जयंती (जनजातीय गौरव दिवस)',
    fromDate: '2026-11-15',
    toDate: '2026-11-15',
    category: 'NATIONAL',
    description: 'म.प्र. शासकीय अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_guru_nanak_jayanti',
    title: 'Guru Nanak Jayanti',
    titleHi: 'गुरु नानक जयंती अवकाश',
    fromDate: '2026-11-24',
    toDate: '2026-11-24',
    category: 'FESTIVAL',
    description: 'गुरु नानक जयंती शासकीय अवकाश',
    academicYear: '2026-27',
  },
  {
    id: 'hol_winter_vacation',
    title: 'Christmas & Winter Vacation',
    titleHi: 'क्रिसमस एवं शीतकालीन अवकाश (Winter Break)',
    fromDate: '2026-12-25',
    toDate: '2026-12-31',
    category: 'VACATION',
    description: 'म.प्र. स्कूल शिक्षा विभाग शीतकालीन अवकाश',
    academicYear: '2026-27',
  },
];

function parseCalendarParts(dateIso: string): { y: number; mo: number; d: number } | null {
  if (!dateIso) return null;
  const m = String(dateIso).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, mo, d };
}

function formatUtcDateIso(d: Date): string {
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${day}`;
}

function parseLocalYmd(dateIso: string): Date | null {
  const parts = parseCalendarParts(dateIso);
  if (!parts) return null;
  return new Date(Date.UTC(parts.y, parts.mo - 1, parts.d));
}

export function formatLocalDateIso(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${day}`;
}

export function isSundayIso(dateIso: string): boolean {
  const d = parseLocalYmd(dateIso);
  if (!d) return false;
  return d.getUTCDay() === 0;
}

export function isSaturdayIso(dateIso: string): boolean {
  const d = parseLocalYmd(dateIso);
  if (!d) return false;
  return d.getUTCDay() === 6;
}

export function getHolidayForDate(
  dateIso: string,
  holidays: SchoolHoliday[] = []
): SchoolHoliday | undefined {
  if (!dateIso) return undefined;
  return holidays.find((h) => {
    const start = h.fromDate;
    const end = h.toDate || h.fromDate;
    return dateIso >= start && dateIso <= end;
  });
}

export function isSundayOrHoliday(
  dateIso: string,
  holidays: SchoolHoliday[] = []
): {
  isOff: boolean;
  isSunday: boolean;
  holiday?: SchoolHoliday;
} {
  const isSunday = isSundayIso(dateIso);
  const holiday = getHolidayForDate(dateIso, holidays);
  return {
    isOff: isSunday || Boolean(holiday),
    isSunday,
    holiday,
  };
}

export function getWorkingDaysInRange(
  fromDate: string,
  toDate: string,
  holidays: SchoolHoliday[] = []
): {
  totalCalendarDays: number;
  sundaysCount: number;
  saturdaysCount: number;
  holidaysCount: number;
  workingDates: string[];
  offDaysList: Array<{ date: string; label: string; type: 'SUNDAY' | HolidayCategory }>;
} {
  const start = parseLocalYmd(fromDate);
  const end = parseLocalYmd(toDate);
  if (!start || !end || start > end) {
    return {
      totalCalendarDays: 0,
      sundaysCount: 0,
      saturdaysCount: 0,
      holidaysCount: 0,
      workingDates: [],
      offDaysList: [],
    };
  }

  let totalCalendarDays = 0;
  let sundaysCount = 0;
  let saturdaysCount = 0;
  let holidaysCount = 0;
  const workingDates: string[] = [];
  const offDaysList: Array<{ date: string; label: string; type: 'SUNDAY' | HolidayCategory }> = [];

  // Iterate strictly in UTC calendar days so IST/UTC/DST offsets can NEVER skip Saturday or mark Sunday
  const cur = new Date(start.getTime());
  while (cur <= end) {
    totalCalendarDays += 1;
    const iso = formatUtcDateIso(cur);
    const dayOfWeek = cur.getUTCDay();
    const isSun = dayOfWeek === 0;
    const isSat = dayOfWeek === 6;
    const hol = getHolidayForDate(iso, holidays);

    if (isSun) {
      sundaysCount += 1;
      offDaysList.push({
        date: iso,
        label: hol ? `रविवार + ${hol.titleHi || hol.title}` : 'Sunday (रविवार साप्ताहिक अवकाश)',
        type: 'SUNDAY',
      });
    } else if (hol) {
      holidaysCount += 1;
      offDaysList.push({
        date: iso,
        label: `${hol.titleHi || hol.title} (${hol.title})`,
        type: hol.category,
      });
    } else {
      // Monday through Saturday (including ALL working Saturdays)
      if (isSat) {
        saturdaysCount += 1;
      }
      workingDates.push(iso);
    }

    cur.setUTCDate(cur.getUTCDate() + 1);
  }

  return {
    totalCalendarDays,
    sundaysCount,
    saturdaysCount,
    holidaysCount,
    workingDates,
    offDaysList,
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Generates automatic student attendance for all target students in [fromDate, toDate],
 * including Monday through Saturday (ALL working Saturdays included),
 * skipping ONLY Sundays and declared SchoolHolidays, ensuring each student's attendance
 * percentage across the working days in that range stays cleanly within [minPercent, maxPercent]
 * (default 76%–89%, strictly between 75% and 90%).
 */
export function generateAutoStudentAttendance(params: {
  students: Student[];
  fromDate: string;
  toDate: string;
  holidays: SchoolHoliday[];
  existingAttendance: StudentAttendanceRecord[];
  minPercent?: number;
  maxPercent?: number;
  markedBy?: string;
  variationSalt?: string;
}): {
  nextAttendance: StudentAttendanceRecord[];
  workingDaysCount: number;
  sundaysSkipped: number;
  saturdaysIncluded: number;
  holidaysSkipped: number;
  studentsUpdated: number;
  recordsGenerated: number;
  studentSummaries: Array<{
    studentId: string;
    studentName: string;
    className: string;
    presentDays: number;
    workingDays: number;
    percentage: number;
  }>;
} {
  const {
    students,
    fromDate,
    toDate,
    holidays,
    existingAttendance,
    minPercent = 76,
    maxPercent = 89,
    markedBy = 'Auto 75-90% Engine',
    variationSalt = '',
  } = params;

  const activeStudents = students.filter((s) => s.status !== 'TC_ISSUED');
  const rangeStats = getWorkingDaysInRange(fromDate, toDate, holidays);
  const { workingDates, sundaysCount, saturdaysCount, holidaysCount } = rangeStats;
  const W = workingDates.length;

  if (W === 0 || activeStudents.length === 0) {
    return {
      nextAttendance: existingAttendance,
      workingDaysCount: 0,
      sundaysSkipped: sundaysCount,
      saturdaysIncluded: saturdaysCount,
      holidaysSkipped: holidaysCount,
      studentsUpdated: 0,
      recordsGenerated: 0,
      studentSummaries: [],
    };
  }

  const targetStudentIds = new Set(activeStudents.map((s) => s.id));

  // Remove any old attendance records for these target students inside [fromDate, toDate]
  // AND remove any accidental records on Sundays or declared Holidays across the range
  const retainedAttendance = existingAttendance.filter((rec) => {
    if (rec.date >= fromDate && rec.date <= toDate) {
      if (targetStudentIds.has(rec.studentId)) {
        return false; // will be replaced with clean working-day records
      }
      const offCheck = isSundayOrHoliday(rec.date, holidays);
      if (offCheck.isOff) {
        return false;
      }
    }
    return true;
  });

  // Compute exact present-day bounds inside [safeMinPct, safeMaxPct] (supports 75% to 90%)
  const safeMinPct = Math.max(75, Math.min(90, minPercent));
  const safeMaxPct = Math.max(safeMinPct, Math.min(90, maxPercent));

  let minPresent = Math.ceil((W * safeMinPct) / 100);
  let maxPresent = Math.floor((W * safeMaxPct) / 100);

  if (minPresent > maxPresent) {
    // Only happens on very short ranges (e.g. 1–6 working days)
    const targetRatio = ((safeMinPct + safeMaxPct) / 2) / 100;
    const midP = Math.max(1, Math.min(W, Math.round(W * targetRatio)));
    minPresent = midP;
    maxPresent = midP;
  }

  const generatedRecords: StudentAttendanceRecord[] = [];
  const studentSummaries: Array<{
    studentId: string;
    studentName: string;
    className: string;
    presentDays: number;
    workingDays: number;
    percentage: number;
  }> = [];
  const span = Math.max(1, maxPresent - minPresent + 1);

  activeStudents.forEach((stu, stuIdx) => {
    const seed = hashSeed(`${stu.id}_${fromDate}_${toDate}_${variationSalt}`);
    const presentCount = minPresent + ((seed + stuIdx) % span);

    // Deterministically shuffle workingDates for this student to pick which days are PRESENT vs ABSENT
    const indexedDates = workingDates.map((d, dIdx) => ({
      date: d,
      weight: hashSeed(`${stu.id}_${d}_${dIdx}_${variationSalt}`),
    }));
    indexedDates.sort((a, b) => a.weight - b.weight);

    const presentDateSet = new Set(
      indexedDates.slice(0, presentCount).map((item) => item.date)
    );

    workingDates.forEach((dateIso) => {
      const isPres = presentDateSet.has(dateIso);
      generatedRecords.push({
        id: `satt_${stu.id}_${dateIso}`,
        studentId: stu.id,
        className: stu.className,
        section: stu.section || 'A',
        date: dateIso,
        status: isPres ? 'PRESENT' : 'ABSENT',
        markedBy,
        method: 'REGISTER',
      });
    });

    studentSummaries.push({
      studentId: stu.id,
      studentName: `${stu.firstName} ${stu.lastName || ''}`.trim(),
      className: stu.className,
      presentDays: presentCount,
      workingDays: W,
      percentage: Math.round((presentCount / W) * 1000) / 10,
    });
  });

  // Deduplicate by studentId + date, always preserving newly generated records first
  const dedupMap = new Map<string, StudentAttendanceRecord>();
  generatedRecords.forEach((r) => dedupMap.set(`${r.studentId}__${r.date}`, r));
  retainedAttendance.forEach((r) => {
    const k = `${r.studentId}__${r.date}`;
    if (!dedupMap.has(k)) dedupMap.set(k, r);
  });

  // Keep all newly generated records intact; only apply a very high safety ceiling (80,000) on legacy retained tail
  const combined = Array.from(dedupMap.values());
  const finalRecords =
    combined.length > 80000
      ? [
          ...generatedRecords,
          ...combined
            .filter((r) => !targetStudentIds.has(r.studentId) || r.date < fromDate || r.date > toDate)
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, Math.max(0, 80000 - generatedRecords.length)),
        ]
      : combined;

  return {
    nextAttendance: finalRecords,
    workingDaysCount: W,
    sundaysSkipped: sundaysCount,
    saturdaysIncluded: saturdaysCount,
    holidaysSkipped: holidaysCount,
    studentsUpdated: activeStudents.length,
    recordsGenerated: generatedRecords.length,
    studentSummaries,
  };
}

function computeGradeFromPct(pct: number): string {
  if (pct >= 91) return 'A1';
  if (pct >= 81) return 'A2';
  if (pct >= 71) return 'B1';
  if (pct >= 61) return 'B2';
  if (pct >= 51) return 'C1';
  if (pct >= 41) return 'C2';
  if (pct >= 33) return 'D';
  return 'E';
}

function addDaysSkippingSundaySimple(startIso: string, offsetAcademicDays: number): string {
  const base = parseLocalYmd(startIso || todayIso()) || parseLocalYmd(todayIso());
  if (!base) return todayIso();
  let added = 0;
  while (base.getUTCDay() === 0) {
    base.setUTCDate(base.getUTCDate() + 1);
  }
  while (added < offsetAcademicDays) {
    base.setUTCDate(base.getUTCDate() + 1);
    if (base.getUTCDay() !== 0) {
      added += 1;
    }
  }
  return formatUtcDateIso(base);
}

function getDayNameBilingualSimple(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  const days = [
    'Sunday (रविवार)',
    'Monday (सोमवार)',
    'Tuesday (मंगलवार)',
    'Wednesday (बुधवार)',
    'Thursday (गुरुवार)',
    'Friday (शुक्रवार)',
    'Saturday (शनिवार)',
  ];
  return days[d.getDay()] || '—';
}

/**
 * Automatically creates/updates Half-Yearly and Annual Examinations across all classes
 * (or a single selected exam) and populates marks strictly between [minMarks, maxMarks] (default 55 to 95)
 * for all active students and all subjects.
 */
export function generateAutoHalfYearlyAndAnnualMarks(params: {
  students: Student[];
  classes: SchoolClass[];
  subjects: SubjectItem[];
  activeSession: string;
  existingExams: Exam[];
  existingSchedules: ExamScheduleItem[];
  existingMarks: ExamMark[];
  minMarks?: number;
  maxMarks?: number;
  targetMode?: 'BOTH_HALF_AND_ANNUAL' | 'HALF_YEARLY_ONLY' | 'ANNUAL_ONLY' | 'SINGLE_EXAM';
  singleExamId?: string;
  variationSalt?: string;
  createMissingExamsAndSchedules?: boolean;
}): {
  nextExams: Exam[];
  nextSchedules: ExamScheduleItem[];
  nextMarks: ExamMark[];
  examsCreatedOrUpdated: number;
  studentsMarked: number;
  marksGenerated: number;
} {
  const {
    students,
    classes,
    subjects,
    activeSession,
    existingExams,
    existingSchedules,
    existingMarks,
    minMarks = 55,
    maxMarks = 95,
    targetMode = 'SINGLE_EXAM',
    singleExamId,
    variationSalt = '',
    createMissingExamsAndSchedules = false,
  } = params;

  const safeMin = Math.max(35, Math.min(94, Math.round(minMarks)));
  const safeMax = Math.max(safeMin + 1, Math.min(99, Math.round(maxMarks)));
  const activeStudents = students.filter((s) => s.status !== 'TC_ISSUED');

  // Collect distinct class names from both configured classes and enrolled students
  const classSet = new Set<string>();
  classes.forEach((c) => {
    if (c.name) classSet.add(c.name);
  });
  activeStudents.forEach((s) => {
    if (s.className) classSet.add(s.className);
  });
  const allClassNames = Array.from(classSet);

  const nextExams = existingExams.map((e) => ({ ...e }));
  const nextSchedules = [...existingSchedules];
  const marksMap = new Map<string, ExamMark>();
  existingMarks.forEach((m) => {
    marksMap.set(`${m.examId}:::${m.studentId}:::${m.subject}`, m);
  });

  const targetExamsToPopulate: Exam[] = [];

  if (targetMode === 'SINGLE_EXAM' && singleExamId) {
    const found = nextExams.find((e) => e.id === singleExamId);
    if (found) {
      targetExamsToPopulate.push(found);
    }
  } else {
    const termsToEnsure: Array<{
      examType: 'HALF_YEARLY' | 'ANNUAL';
      name: string;
      startDate: string;
    }> = [];

    if (targetMode === 'BOTH_HALF_AND_ANNUAL' || targetMode === 'HALF_YEARLY_ONLY') {
      termsToEnsure.push({
        examType: 'HALF_YEARLY',
        name: `Half Yearly Examination (अर्धवार्षिक परीक्षा) ${activeSession}`,
        startDate: '2026-11-16',
      });
    }
    if (targetMode === 'BOTH_HALF_AND_ANNUAL' || targetMode === 'ANNUAL_ONLY') {
      termsToEnsure.push({
        examType: 'ANNUAL',
        name: `Annual Examination (वार्षिक परीक्षा) ${activeSession}`,
        startDate: '2027-03-01',
      });
    }

    for (const term of termsToEnsure) {
      for (const clsName of allClassNames) {
        let ex = nextExams.find(
          (e) =>
            e.className === clsName &&
            (e.examType === term.examType ||
              (term.examType === 'HALF_YEARLY' &&
                /half|अर्धवार्षिक/i.test(e.name)) ||
              (term.examType === 'ANNUAL' && /annual|वार्षिक/i.test(e.name) && !/half|अर्ध/i.test(e.name)))
        );

        // SAFETY GUARD: Never silently create exams or alter date sheets unless explicitly allowed
        if (!ex) {
          if (!createMissingExamsAndSchedules) {
            continue;
          }
          const endIso = addDaysSkippingSundaySimple(
            term.startDate,
            Math.max(5, subjects.length - 1)
          );
          ex = {
            id: `exm_${term.examType.toLowerCase()}_${clsName.replace(/\s+/g, '_').toLowerCase()}`,
            name: term.name,
            academicYear: activeSession,
            className: clsName,
            startDate: term.startDate,
            endDate: endIso,
            examType: term.examType,
            shiftTime: '09:00 AM - 12:00 PM',
            roomNo: 'Hall-1',
            passingPercent: 33,
            status: 'RESULT_PUBLISHED',
          };
          nextExams.push(ex);
        }

        if (createMissingExamsAndSchedules) {
          subjects.forEach((sub, sIdx) => {
            const hasSched = nextSchedules.some(
              (sch) => sch.examId === ex!.id && sch.subject === sub.name
            );
            if (!hasSched) {
              const examDate = addDaysSkippingSundaySimple(ex!.startDate || term.startDate, sIdx);
              nextSchedules.push({
                id: generateId('esch'),
                examId: ex!.id,
                className: clsName,
                subject: sub.name,
                SubjectCode: sub.code || sub.name.slice(0, 3).toUpperCase(),
                examDate,
                dayName: getDayNameBilingualSimple(examDate),
                shift: 'MORNING',
                startTime: '09:00 AM',
                endTime: '12:00 PM',
                roomNo: ex!.roomNo || 'Hall-1',
                invigilatorName: 'Room Invigilator',
                maxTheoryMarks: 80,
                maxPracticalMarks: 20,
                passingMarks: 33,
                syllabusNotes: term.examType === 'HALF_YEARLY' ? 'Half-Yearly Syllabus' : 'Full Annual Syllabus',
              });
            }
          });
        }

        targetExamsToPopulate.push(ex);
      }
    }
  }

  const touchedStudents = new Set<string>();
  let marksGeneratedCount = 0;
  const span = Math.max(1, safeMax - safeMin + 1);

  for (const exam of targetExamsToPopulate) {
    const classStudents = activeStudents.filter((s) => s.className === exam.className);
    const examScheds = nextSchedules.filter((s) => s.examId === exam.id);
    // Respect the exam's own scheduled subjects if Date Sheet exists, instead of forcing all 10 school subjects
    const subjectsForExam: SubjectItem[] =
      examScheds.length > 0
        ? examScheds.map((sch) => {
            const matched = subjects.find((s) => s.name === sch.subject);
            return matched || { id: sch.id, name: sch.subject, code: sch.SubjectCode || sch.subject.slice(0, 3).toUpperCase() };
          })
        : subjects;
    const isAnnual = exam.examType === 'ANNUAL' || (/annual|वार्षिक/i.test(exam.name) && !/half|अर्ध/i.test(exam.name));

    for (const stu of classStudents) {
      touchedStudents.add(stu.id);
      // Student baseline ability between [safeMin + 6, safeMax - 6] so subject variations stay rich and realistic
      const studentBaseSeed = hashSeed(`${stu.id}_base_${variationSalt}`);
      const innerMin = Math.min(safeMax, safeMin + 5);
      const innerMax = Math.max(innerMin, safeMax - 5);
      const innerSpan = Math.max(1, innerMax - innerMin + 1);
      const studentBaseScore = innerMin + (studentBaseSeed % innerSpan);

      subjectsForExam.forEach((sub, subIdx) => {
        const sched = examScheds.find((s) => s.subject === sub.name);
        const mTheory = sched?.maxTheoryMarks ?? 80;
        const mPrac = sched?.maxPracticalMarks ?? 20;
        const totalMax = mTheory + mPrac > 0 ? mTheory + mPrac : 100;

        const subSeed = hashSeed(`${stu.id}_${exam.id}_${sub.name}_${subIdx}_${variationSalt}`);
        // Subject offset between -7 and +8, plus +2 boost on Annual exam
        const subjectOffset = (subSeed % 16) - 7 + (isAnnual ? 2 : 0);
        let rawTarget100 = studentBaseScore + subjectOffset;

        // If outside [safeMin, safeMax], wrap deterministically inside [safeMin, safeMax]
        if (rawTarget100 < safeMin || rawTarget100 > safeMax) {
          rawTarget100 = safeMin + (subSeed % span);
        }

        const obtainedMarks = Math.max(
          safeMin,
          Math.min(safeMax, Math.round((rawTarget100 * totalMax) / 100))
        );

        let practicalMarks = 0;
        let theoryMarks = obtainedMarks;

        if (mPrac > 0 && mTheory > 0) {
          const minPrac = Math.max(1, Math.round((safeMin / 100) * mPrac));
          const maxPrac = Math.min(mPrac, Math.round((safeMax / 100) * mPrac));
          const proportionalPrac = Math.round((obtainedMarks / totalMax) * mPrac);
          practicalMarks = Math.max(minPrac, Math.min(maxPrac, proportionalPrac));
          theoryMarks = Math.max(0, Math.min(mTheory, obtainedMarks - practicalMarks));
        }

        const finalObtained = theoryMarks + practicalMarks;
        const pct = totalMax > 0 ? (finalObtained / totalMax) * 100 : 0;
        const grade = computeGradeFromPct(pct);
        const remarks =
          pct >= 85
            ? 'Outstanding / अति उत्तम'
            : pct >= 75
            ? 'Very Good / बहुत अच्छा'
            : pct >= 65
            ? 'Good / अच्छा प्रदर्शन'
            : 'Satisfactory / संतोषजनक';

        const key = `${exam.id}:::${stu.id}:::${sub.name}`;
        const existing = marksMap.get(key);

        marksMap.set(key, {
          id: existing?.id || `mrk_${exam.id}_${stu.id}_${sub.code || subIdx}`,
          examId: exam.id,
          studentId: stu.id,
          className: exam.className,
          subject: sub.name,
          maxMarks: totalMax,
          maxTheoryMarks: mTheory,
          maxPracticalMarks: mPrac,
          theoryMarks,
          practicalMarks,
          obtainedMarks: finalObtained,
          isAbsent: false,
          grade,
          remarks,
        });
        marksGeneratedCount += 1;
      });
    }
  }

  return {
    nextExams,
    nextSchedules,
    nextMarks: Array.from(marksMap.values()),
    examsCreatedOrUpdated: targetExamsToPopulate.length,
    studentsMarked: touchedStudents.size,
    marksGenerated: marksGeneratedCount,
  };
}
