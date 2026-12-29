import {
  Teacher,
  TeacherClassAssignment,
  TimetableEntry,
} from '../types/erp';
import { sanitizeMobile10 } from './validationUtils';

export const SCHOOL_WEEKDAYS: Array<
  'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday'
> = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const WEEKDAY_HI_LABELS: Record<string, string> = {
  ALL_DAYS: 'सोम से शनि (Daily)',
  Monday: 'सोमवार (Mon)',
  Tuesday: 'मंगलवार (Tue)',
  Wednesday: 'बुधवार (Wed)',
  Thursday: 'गुरुवार (Thu)',
  Friday: 'शुक्रवार (Fri)',
  Saturday: 'शनिवार (Sat)',
};

const norm = (val?: string | null) => (val || '').trim().toLowerCase();

/**
 * Strictly resolves the logged-in Teacher profile from coreDirectory.teachers
 * using unique entityId, 10-digit mobile, loginUsername, employeeId, or email.
 */
export function resolveLoggedInTeacher(
  teachers: Teacher[],
  member: { entityId?: string; loginId?: string; authEmailKey?: string } | null | undefined
): Teacher | null {
  if (!member || teachers.length === 0) return null;
  const entityId = (member.entityId || '').trim();
  const loginId = (member.loginId || member.authEmailKey || '').trim().toLowerCase();
  const loginDigits = sanitizeMobile10(loginId);

  return (
    teachers.find((t) => entityId && t.id === entityId) ||
    teachers.find((t) => loginDigits.length === 10 && sanitizeMobile10(t.phone) === loginDigits) ||
    teachers.find((t) => loginId && norm(t.loginUsername) === loginId) ||
    teachers.find((t) => loginId && norm(t.employeeId) === loginId) ||
    teachers.find((t) => loginId && norm(t.email) === loginId) ||
    null
  );
}

/**
 * Returns the exact set of classes & sections a Teacher is authorized to take Attendance for.
 */
export function getTeacherAttendanceAccess(
  teacher: Teacher | null,
  allClassNames: string[],
  allSectionNames: string[]
): {
  hasAnyAssignment: boolean;
  allowedClassNames: string[];
  getAllowedSectionsForClass: (className: string) => string[];
} {
  const fallbackSections = allSectionNames.length > 0 ? allSectionNames : ['A'];
  if (!teacher) {
    return {
      hasAnyAssignment: false,
      allowedClassNames: [],
      getAllowedSectionsForClass: () => [],
    };
  }

  const allStructured = teacher.classSubjectAssignments || [];
  const hasStructuredAssignments = allStructured.length > 0;
  const structured = allStructured.filter(
    (a) => a.className && a.canTakeAttendance !== false
  );

  const classSet = new Set<string>();
  const sectionMap = new Map<string, Set<string>>();

  const addClassSec = (clsName: string, sec: string) => {
    // Match canonical class casing if present in school classes list
    const canonical =
      allClassNames.find((c) => norm(c) === norm(clsName)) || clsName.trim();
    if (!canonical) return;
    classSet.add(canonical);
    if (!sectionMap.has(canonical)) sectionMap.set(canonical, new Set<string>());
    const targetSet = sectionMap.get(canonical)!;
    if (!sec || sec.toUpperCase() === 'ALL') {
      fallbackSections.forEach((s) => targetSet.add(s));
    } else {
      targetSet.add(sec.trim());
    }
  };

  if (hasStructuredAssignments) {
    // Strictly obey per-slot canTakeAttendance permissions — never fall back to assignedClasses!
    structured.forEach((a) => {
      const targetClasses =
        a.combinedClasses && a.combinedClasses.length > 0 ? a.combinedClasses : [a.className];
      targetClasses.forEach((cls) => addClassSec(cls, a.section || 'ALL'));
    });
  } else {
    // Backward compatibility only when teacher has no structured classSubjectAssignments yet
    (teacher.assignedClasses || []).forEach((cls) => addClassSec(cls, 'ALL'));
  }

  const allowedClassNames = Array.from(classSet);
  return {
    hasAnyAssignment: allowedClassNames.length > 0,
    allowedClassNames,
    getAllowedSectionsForClass: (className: string) => {
      const canonical =
        allowedClassNames.find((c) => norm(c) === norm(className)) || className;
      const secs = sectionMap.get(canonical);
      if (!secs || secs.size === 0) return fallbackSections;
      return Array.from(secs);
    },
  };
}

/**
 * Returns the exact set of classes & per-class subjects a Teacher is authorized to enter Exam Marks for.
 */
export function getTeacherExamAccess(
  teacher: Teacher | null,
  allClassNames: string[],
  allSubjectNames: string[]
): {
  hasAnyAssignment: boolean;
  allowedClassNames: string[];
  getAllowedSubjectsForClass: (className: string) => string[];
  canAccessClass: (className: string) => boolean;
  canAccessClassSubject: (className: string, subjectName: string) => boolean;
} {
  if (!teacher) {
    return {
      hasAnyAssignment: false,
      allowedClassNames: [],
      getAllowedSubjectsForClass: () => [],
      canAccessClass: () => false,
      canAccessClassSubject: () => false,
    };
  }

  const allStructured = teacher.classSubjectAssignments || [];
  const hasStructuredAssignments = allStructured.length > 0;
  const structured = allStructured.filter(
    (a) => a.className && a.canEnterMarks !== false
  );

  const classSubjectsMap = new Map<string, Set<string>>();

  const addPair = (clsName: string, subjName: string) => {
    const canonicalCls =
      allClassNames.find((c) => norm(c) === norm(clsName)) || clsName.trim();
    if (!canonicalCls) return;
    if (!classSubjectsMap.has(canonicalCls)) {
      classSubjectsMap.set(canonicalCls, new Set<string>());
    }
    if (subjName && subjName.trim()) {
      const canonicalSub =
        allSubjectNames.find((s) => norm(s) === norm(subjName)) || subjName.trim();
      classSubjectsMap.get(canonicalCls)!.add(canonicalSub);
    }
  };

  if (hasStructuredAssignments) {
    // Strictly obey per-slot canEnterMarks permissions — never fall back to assignedClasses!
    structured.forEach((a) => {
      const targetClasses =
        a.combinedClasses && a.combinedClasses.length > 0 ? a.combinedClasses : [a.className];
      targetClasses.forEach((cls) => {
        if (a.subject && a.subject.toUpperCase() !== 'ALL') {
          addPair(cls, a.subject);
        } else {
          // Class teacher assigned 'ALL' subjects for that class
          allSubjectNames.forEach((sub) => addPair(cls, sub));
        }
      });
    });
  } else if ((teacher.assignedClasses || []).length > 0) {
    // Legacy fallback: assignedClasses × subjects (or all subjects if subjects[] empty)
    const legacySubs =
      (teacher.subjects || []).filter(Boolean).length > 0
        ? (teacher.subjects || []).filter(Boolean)
        : allSubjectNames;
    (teacher.assignedClasses || []).forEach((cls) => {
      legacySubs.forEach((sub) => addPair(cls, sub));
    });
  }

  const allowedClassNames = Array.from(classSubjectsMap.keys());

  const getAllowedSubjectsForClass = (className: string): string[] => {
    const canonicalCls = allowedClassNames.find((c) => norm(c) === norm(className));
    if (!canonicalCls) return [];
    const set = classSubjectsMap.get(canonicalCls);
    return set ? Array.from(set) : [];
  };

  return {
    hasAnyAssignment: allowedClassNames.length > 0,
    allowedClassNames,
    getAllowedSubjectsForClass,
    canAccessClass: (className: string) =>
      allowedClassNames.some((c) => norm(c) === norm(className)),
    canAccessClassSubject: (className: string, subjectName: string) =>
      getAllowedSubjectsForClass(className).some((s) => norm(s) === norm(subjectName)),
  };
}

/**
 * Returns the exact set of (className, subject) pairs assigned to a Teacher
 * for strictly scoping Homework and Syllabus views/forms.
 * NEVER leaks unassigned classes or unassigned subjects (including Admin-uploaded homework
 * for other classes/subjects).
 */
export function getTeacherAcademicScope(
  teacher: Teacher | null,
  timetableEntries: TimetableEntry[],
  allClassNames: string[],
  allSubjectNames: string[]
): {
  hasAnyAssignment: boolean;
  allowedClassNames: string[];
  allowedSubjectNames: string[];
  hasAllSubjectsForClass: (className: string) => boolean;
  getAllowedSubjectsForClass: (className: string) => string[];
  canAccessClassSubject: (className: string, subjectName: string) => boolean;
  canAccessHomework: (hw: { className?: string; subject?: string }) => boolean;
  canAccessSyllabus: (syl: { className?: string; subject?: string }) => boolean;
} {
  if (!teacher) {
    return {
      hasAnyAssignment: false,
      allowedClassNames: [],
      allowedSubjectNames: [],
      hasAllSubjectsForClass: () => false,
      getAllowedSubjectsForClass: () => [],
      canAccessClassSubject: () => false,
      canAccessHomework: () => false,
      canAccessSyllabus: () => false,
    };
  }

  const classSubjectsMap = new Map<string, Set<string>>();
  const allSubjectsClassSet = new Set<string>();
  const globalSubjectSet = new Set<string>();

  const addPair = (clsName: string, subjName?: string) => {
    const canonicalCls =
      allClassNames.find((c) => norm(c) === norm(clsName)) || (clsName || '').trim();
    if (!canonicalCls) return;
    if (!classSubjectsMap.has(canonicalCls)) {
      classSubjectsMap.set(canonicalCls, new Set<string>());
    }
    const cleanSub = (subjName || '').trim();
    if (!cleanSub || cleanSub.toUpperCase() === 'ALL' || norm(cleanSub) === 'all subjects') {
      allSubjectsClassSet.add(canonicalCls);
      allSubjectNames.forEach((sub) => {
        classSubjectsMap.get(canonicalCls)!.add(sub);
        globalSubjectSet.add(sub);
      });
    } else {
      const canonicalSub =
        allSubjectNames.find((s) => norm(s) === norm(cleanSub)) || cleanSub;
      classSubjectsMap.get(canonicalCls)!.add(canonicalSub);
      globalSubjectSet.add(canonicalSub);
    }
  };

  // 1. Primary source: Structured classSubjectAssignments from Admin -> Faculty -> Assign Class
  const structured = teacher.classSubjectAssignments || [];
  structured.forEach((asg) => {
    const targetClasses =
      asg.combinedClasses && asg.combinedClasses.length > 0
        ? asg.combinedClasses
        : [asg.className];
    targetClasses.forEach((cls) => {
      if (cls) addPair(cls, asg.subject);
    });
  });

  // 2. Secondary source: Manual timetable periods specifically assigned to this teacher
  const tNameNorm = norm(teacher.name);
  timetableEntries.forEach((tt) => {
    if (tt.assignmentId) return;
    const matchesTeacher =
      (tt.teacherId && tt.teacherId === teacher.id) ||
      (tNameNorm && norm(tt.teacherName) === tNameNorm);
    if (!matchesTeacher) return;
    const targetClasses =
      tt.combinedClasses && tt.combinedClasses.length > 0
        ? tt.combinedClasses
        : [tt.className];
    targetClasses.forEach((cls) => {
      if (cls) addPair(cls, tt.subject);
    });
  });

  // 3. Legacy fallback ONLY when teacher has neither structured assignments nor timetable slots
  if (classSubjectsMap.size === 0 && (teacher.assignedClasses || []).length > 0) {
    const legacySubs = (teacher.subjects || []).map((s) => s.trim()).filter(Boolean);
    (teacher.assignedClasses || []).forEach((cls) => {
      if (legacySubs.length > 0) {
        legacySubs.forEach((sub) => addPair(cls, sub));
      } else {
        addPair(cls, 'ALL');
      }
    });
  }

  const allowedClassNames = Array.from(classSubjectsMap.keys());
  const allowedSubjectNames = Array.from(globalSubjectSet);

  const findCanonicalClass = (className?: string) =>
    allowedClassNames.find((c) => norm(c) === norm(className));

  const hasAllSubjectsForClass = (className: string) => {
    const canonicalCls = findCanonicalClass(className);
    return Boolean(canonicalCls && allSubjectsClassSet.has(canonicalCls));
  };

  const getAllowedSubjectsForClass = (className: string): string[] => {
    const canonicalCls = findCanonicalClass(className);
    if (!canonicalCls) return [];
    return Array.from(classSubjectsMap.get(canonicalCls) || []);
  };

  const canAccessClassSubject = (className: string, subjectName: string): boolean => {
    const canonicalCls = findCanonicalClass(className);
    if (!canonicalCls) return false;
    const subNorm = norm(subjectName);
    if (!subNorm) return false;
    // 'All Subjects' homework is visible to teachers assigned to that class (e.g. class teachers / subject teachers of that class)
    // ONLY when the homework itself is explicitly marked 'All Subjects' / 'ALL', OR when the teacher has ALL subjects for that class
    if (allSubjectsClassSet.has(canonicalCls)) return true;
    const allowedSubs = classSubjectsMap.get(canonicalCls);
    if (!allowedSubs || allowedSubs.size === 0) return false;
    return Array.from(allowedSubs).some((s) => norm(s) === subNorm);
  };

  const canAccessHomework = (hw: { className?: string; subject?: string }): boolean => {
    if (!hw.className) return false;
    const canonicalCls = findCanonicalClass(hw.className);
    if (!canonicalCls) return false;
    const subNorm = norm(hw.subject);
    if (!subNorm) return allSubjectsClassSet.has(canonicalCls);
    if (subNorm === 'all subjects' || subNorm === 'all') {
      return allSubjectsClassSet.has(canonicalCls);
    }
    return canAccessClassSubject(canonicalCls, hw.subject || '');
  };

  return {
    hasAnyAssignment: allowedClassNames.length > 0,
    allowedClassNames,
    allowedSubjectNames,
    hasAllSubjectsForClass,
    getAllowedSubjectsForClass,
    canAccessClassSubject,
    canAccessHomework,
    canAccessSyllabus: canAccessHomework,
  };
}

/**
 * Synchronizes a Teacher's classSubjectAssignments into academicOps.timetableEntries
 * so the school timetable and teacher portal schedule stay 100% aligned.
 */
export function syncTeacherAssignmentsToTimetable(
  teacher: Pick<Teacher, 'id' | 'name'>,
  assignments: TeacherClassAssignment[],
  existingTimetable: TimetableEntry[]
): TimetableEntry[] {
  const prefix = `tt_asg_${teacher.id}_`;
  const retained = existingTimetable.filter(
    (entry) =>
      !entry.id.startsWith(prefix) &&
      !(entry.teacherId === teacher.id && Boolean(entry.assignmentId))
  );

  const generated: TimetableEntry[] = [];
  assignments.forEach((asg) => {
    if (!asg.className || !asg.subject) return;
    const daysToExpand = asg.day === 'ALL_DAYS' ? SCHOOL_WEEKDAYS : [asg.day];
    daysToExpand.forEach((dayName) => {
      generated.push({
        id: `${prefix}${asg.id}_${dayName}`,
        className: asg.className,
        section: asg.section === 'ALL' ? 'A' : asg.section || 'A',
        day: dayName,
        periodNo: Number(asg.periodNo) || 1,
        startTime: asg.startTime || '09:00',
        endTime: asg.endTime || '09:40',
        subject: asg.subject,
        teacherName: teacher.name,
        teacherId: teacher.id,
        assignmentId: asg.id,
        combinedGroupId: asg.combinedGroupId,
        combinedGroupLabel: asg.combinedGroupLabel,
        combinedClasses: asg.combinedClasses,
        combinedBatchId: asg.combinedBatchId ? `${asg.combinedBatchId}_${dayName}` : undefined,
      });
    });
  });

  return [...retained, ...generated];
}

export interface TeacherDisplaySlot {
  id: string;
  day: string;
  periodNo: number;
  startTime: string;
  endTime: string;
  className: string;
  section: string;
  subject: string;
  canTakeAttendance: boolean;
  canEnterMarks: boolean;
  source: 'ASSIGNMENT' | 'TIMETABLE';
  combinedGroupLabel?: string;
  combinedClasses?: string[];
}

/**
 * Builds the exact personal teaching timetable for a Teacher from their
 * classSubjectAssignments + any manual timetable entries matching this teacher.
 * NEVER falls back to showing other teachers' periods!
 */
export function buildTeacherPersonalSchedule(
  teacher: Teacher | null,
  timetableEntries: TimetableEntry[]
): TeacherDisplaySlot[] {
  if (!teacher) return [];

  const slots: TeacherDisplaySlot[] = [];
  const seen = new Set<string>();

  // 1. Structured Admin Class-Subject-Timing assignments first (collapse combined batch into 1 slot)
  (teacher.classSubjectAssignments || []).forEach((asg) => {
    const key = asg.combinedBatchId
      ? `${asg.day}__${asg.periodNo}__asg_batch__${asg.combinedBatchId}`
      : asg.combinedGroupId
      ? `${asg.day}__${asg.periodNo}__asg_grp__${asg.combinedGroupId}__${norm(asg.subject)}`
      : `${asg.day}__${asg.periodNo}__${norm(asg.className)}__${norm(asg.section)}__${norm(asg.subject)}`;
    if (seen.has(key)) return;
    seen.add(key);
    slots.push({
      id: asg.id,
      day: asg.day,
      periodNo: Number(asg.periodNo) || 1,
      startTime: asg.startTime || '09:00',
      endTime: asg.endTime || '09:40',
      className: asg.combinedGroupLabel || asg.className,
      section: asg.section || 'A',
      subject: asg.subject,
      canTakeAttendance: asg.canTakeAttendance !== false,
      canEnterMarks: asg.canEnterMarks !== false,
      source: 'ASSIGNMENT',
      combinedGroupLabel: asg.combinedGroupLabel,
      combinedClasses: asg.combinedClasses,
    });
  });

  // 2. Manual Timetable entries created in Academics -> Timetable for this teacher (skip auto-synced duplicates)
  const hasStructuredAsg = (teacher.classSubjectAssignments || []).length > 0;
  const asgAllowedAttClasses = new Set(
    (teacher.classSubjectAssignments || [])
      .filter((a) => a.canTakeAttendance !== false)
      .map((a) => norm(a.className))
  );
  const asgAllowedMarksClasses = new Set(
    (teacher.classSubjectAssignments || [])
      .filter((a) => a.canEnterMarks !== false)
      .map((a) => norm(a.className))
  );

  const tNameNorm = norm(teacher.name);
  timetableEntries.forEach((tt) => {
    if (tt.assignmentId) return; // Already represented cleanly above
    const matchesTeacher =
      (tt.teacherId && tt.teacherId === teacher.id) ||
      (tNameNorm && norm(tt.teacherName) === tNameNorm);
    if (!matchesTeacher) return;

    const batchKey = tt.combinedBatchId
      ? `${tt.day}__${tt.periodNo}__batch__${tt.combinedBatchId}`
      : tt.combinedGroupId
      ? `${tt.day}__${tt.periodNo}__grp__${tt.combinedGroupId}__${norm(tt.subject)}`
      : `${tt.day}__${tt.periodNo}__${norm(tt.className)}__${norm(tt.section)}__${norm(tt.subject)}`;
    if (seen.has(batchKey)) return;
    seen.add(batchKey);

    const linkedClasses =
      tt.combinedClasses && tt.combinedClasses.length > 0 ? tt.combinedClasses : [tt.className];
    const canAtt = hasStructuredAsg
      ? linkedClasses.some((c) => asgAllowedAttClasses.has(norm(c)))
      : true;
    const canMarks = hasStructuredAsg
      ? linkedClasses.some((c) => asgAllowedMarksClasses.has(norm(c)))
      : true;

    slots.push({
      id: tt.id,
      day: tt.day,
      periodNo: Number(tt.periodNo) || 1,
      startTime: tt.startTime || '09:00',
      endTime: tt.endTime || '09:40',
      className: tt.combinedGroupLabel || tt.className,
      section: tt.section || 'A',
      subject: tt.subject,
      canTakeAttendance: canAtt,
      canEnterMarks: canMarks,
      source: 'TIMETABLE',
      combinedGroupLabel: tt.combinedGroupLabel,
      combinedClasses: tt.combinedClasses,
    });
  });

  const dayRank = (d: string) => {
    if (d === 'ALL_DAYS') return 0;
    const idx = SCHOOL_WEEKDAYS.indexOf(d as (typeof SCHOOL_WEEKDAYS)[number]);
    return idx >= 0 ? idx + 1 : 99;
  };

  return slots.sort((a, b) => {
    const dr = dayRank(a.day) - dayRank(b.day);
    if (dr !== 0) return dr;
    if (a.periodNo !== b.periodNo) return a.periodNo - b.periodNo;
    return a.startTime.localeCompare(b.startTime);
  });
}

export function getTodayWeekdayName(): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[new Date().getDay()] || 'Monday';
}

export function formatTime12h(hhmm: string): string {
  const parts = (hhmm || '').split(':');
  if (parts.length < 2) return hhmm || '—';
  const h = Number(parts[0]);
  const m = parts[1];
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${m} ${suffix}`;
}
