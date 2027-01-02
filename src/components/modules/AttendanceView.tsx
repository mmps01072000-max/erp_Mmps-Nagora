import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  QrCode,
  CheckCircle2,
  Printer,
  Users,
  Camera,
  X,
  Save,
  RotateCcw,
  Calendar,
  Wand2,
  Plus,
  Trash2,
  Sparkles,
  AlertTriangle,
  Download,
  FileDown,
  Table2,
  ListChecks,
  Pencil,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import { AttendanceStatus, HolidayCategory, SchoolHoliday } from '../../types/erp';
import { getStudentAddressLabel } from '../../lib/studentDisplayUtils';
import {
  DEFAULT_SCHOOL_CREST,
  generateId,
  resolveDocumentLogo,
  todayIso,
} from '../../lib/mediaUtils';
import {
  DEFAULT_MP_SCHOOL_HOLIDAYS,
  formatLocalDateIso,
  generateAutoStudentAttendance,
  getWorkingDaysInRange,
  isSundayOrHoliday,
} from '../../lib/academicAutoGenerators';
import {
  AttendanceRegisterRowItem,
  exportMonthlyRegisterToExcel,
  formatMonthLabel,
  getMonthDayColumns,
  nextCycleStatus,
} from '../../lib/attendanceRegisterUtils';
import { printElementWithStyles, saveElementToJpeg, saveElementToPdf } from '../../lib/printUtils';
import { t } from '../../lib/i18n';
import { PrintModal } from '../PrintModal';
import {
  MonthlyAttendanceRegisterTable,
  RegisterBrushMode,
} from '../MonthlyAttendanceRegisterTable';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import {
  getTeacherAttendanceAccess,
  resolveLoggedInTeacher,
} from '../../lib/teacherAssignmentUtils';
import { ExcelBulkImportModal } from '../ExcelBulkImportModal';
import {
  downloadStudentAttendanceExcelTemplate,
  parseStudentAttendanceExcelFile,
  ParseStudentAttendanceResult,
} from '../../lib/excelBulkImportUtils';

type AttendanceSubTab =
  | 'register'
  | 'qr'
  | 'teachers'
  | 'monthly'
  | 'holidays'
  | 'auto_generator';

export const AttendanceView: React.FC = () => {
  const {
    lang,
    userRole,
    member,
    accessControl,
    activeSession,
    coreDirectory,
    studentsData,
    academicOps,
    mediaCache,
    updateAcademicOps,
    waitForCloudSave,
    user,
    syncStatus,
    pendingSyncCount,
  } = useErp();

  const isTeacherUser = userRole === 'TEACHER';
  const loggedInTeacher = useMemo(
    () => (isTeacherUser ? resolveLoggedInTeacher(coreDirectory.teachers, member) : null),
    [isTeacherUser, coreDirectory.teachers, member]
  );
  const teacherAttendanceAccess = useMemo(
    () =>
      getTeacherAttendanceAccess(
        loggedInTeacher,
        coreDirectory.classes.map((c) => c.name),
        coreDirectory.sections.map((s) => s.name)
      ),
    [loggedInTeacher, coreDirectory.classes, coreDirectory.sections]
  );
  const isTeacherAttendanceLocked = isTeacherUser && !teacherAttendanceAccess.hasAnyAssignment;

  const visibleClasses = useMemo(() => {
    if (!isTeacherUser) return coreDirectory.classes;
    return coreDirectory.classes.filter((c) =>
      teacherAttendanceAccess.allowedClassNames.includes(c.name)
    );
  }, [isTeacherUser, coreDirectory.classes, teacherAttendanceAccess.allowedClassNames]);

  const allowedAttendanceSubTabs = useMemo<AttendanceSubTab[]>(() => {
    const all: AttendanceSubTab[] = [
      'register',
      'qr',
      'teachers',
      'monthly',
      'holidays',
      'auto_generator',
    ];
    return all.filter((id) => {
      if (isTeacherUser && id === 'teachers') return false;
      return isSubTabAllowedForRole(userRole, accessControl.permissions, 'attendance', id);
    });
  }, [isTeacherUser, userRole, accessControl.permissions]);

  const [subTab, setSubTab] = useState<AttendanceSubTab>(
    () => allowedAttendanceSubTabs[0] || 'register'
  );
  useReportActiveSubTab('attendance', subTab);

  useEffect(() => {
    if (allowedAttendanceSubTabs.length > 0 && !allowedAttendanceSubTabs.includes(subTab)) {
      setSubTab(allowedAttendanceSubTabs[0]);
    }
  }, [allowedAttendanceSubTabs, subTab]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{
        tab: string;
        subTab: string;
        className?: string;
        section?: string;
      }>;
      if (
        custom.detail?.tab === 'attendance' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'attendance', custom.detail.subTab)
      ) {
        setSubTab(custom.detail.subTab as AttendanceSubTab);
        if (custom.detail.className) {
          const canSelect =
            !isTeacherUser ||
            teacherAttendanceAccess.allowedClassNames.includes(custom.detail.className);
          if (canSelect) {
            setSelectedClass(custom.detail.className);
            if (custom.detail.section && custom.detail.section !== 'ALL') {
              setSelectedSection(custom.detail.section);
            }
          }
        }
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions, isTeacherUser, teacherAttendanceAccess]);

  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [selectedMonth, setSelectedMonth] = useState(todayIso().slice(0, 7));
  const [selectedClass, setSelectedClass] = useState(
    () =>
      (isTeacherUser
        ? teacherAttendanceAccess.allowedClassNames[0]
        : coreDirectory.classes[0]?.name) || ''
  );
  const [selectedSection, setSelectedSection] = useState('A');

  const visibleSections = useMemo(() => {
    if (!isTeacherUser) return coreDirectory.sections;
    const allowedSecs = teacherAttendanceAccess.getAllowedSectionsForClass(selectedClass);
    return coreDirectory.sections.filter((s) => allowedSecs.includes(s.name));
  }, [isTeacherUser, coreDirectory.sections, teacherAttendanceAccess, selectedClass]);

  useEffect(() => {
    if (!isTeacherUser) return;
    if (visibleClasses.length === 0) {
      if (selectedClass !== '') setSelectedClass('');
      return;
    }
    if (!visibleClasses.some((c) => c.name === selectedClass)) {
      setSelectedClass(visibleClasses[0].name);
    }
  }, [isTeacherUser, visibleClasses, selectedClass]);

  useEffect(() => {
    if (!isTeacherUser || !selectedClass) return;
    if (visibleSections.length > 0 && !visibleSections.some((s) => s.name === selectedSection)) {
      setSelectedSection(visibleSections[0].name);
    }
  }, [isTeacherUser, selectedClass, visibleSections, selectedSection]);

  // Register layout: Full-Month Day-by-Day (manual school register style) vs Single-Day quick list
  const [registerViewStyle, setRegisterViewStyle] = useState<'MONTH_GRID' | 'SINGLE_DAY'>('MONTH_GRID');
  const [brushMode, setBrushMode] = useState<RegisterBrushMode>('CYCLE');
  const [monthlyReportEntity, setMonthlyReportEntity] = useState<'STUDENT' | 'STAFF'>('STUDENT');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const printableMonthlyRef = useRef<HTMLDivElement | null>(null);
  const printableStaffRegisterRef = useRef<HTMLDivElement | null>(null);
  const printableStudentRegisterRef = useRef<HTMLDivElement | null>(null);

  // Unified multi-day draft maps keyed by `${entityId}__${isoDate}` so full-month register & single-day view stay 100% synced
  const [studentDrafts, setStudentDrafts] = useState<Record<string, AttendanceStatus | 'CLEAR'>>({});
  const [teacherDrafts, setTeacherDrafts] = useState<Record<string, AttendanceStatus | 'CLEAR'>>({});
  const [teacherReasonDrafts, setTeacherReasonDrafts] = useState<Record<string, string>>({});
  const [focusedTeacherCell, setFocusedTeacherCell] = useState<{
    teacherId: string;
    isoDate: string;
  } | null>(null);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  const handleDateChange = (nextIso: string) => {
    setSelectedDate(nextIso);
    if (nextIso && nextIso.length >= 7) {
      setSelectedMonth(nextIso.slice(0, 7));
    }
  };

  const handleMonthChange = (nextYm: string) => {
    setSelectedMonth(nextYm);
    if (nextYm && !selectedDate.startsWith(nextYm)) {
      const today = todayIso();
      setSelectedDate(today.startsWith(nextYm) ? today : `${nextYm}-01`);
    }
  };

  // Clear unsaved drafts when class, section, or month changes
  useEffect(() => {
    setStudentDrafts({});
    setSaveBanner(null);
  }, [selectedMonth, selectedClass, selectedSection]);

  useEffect(() => {
    setTeacherDrafts({});
    setTeacherReasonDrafts({});
    setFocusedTeacherCell(null);
    setSaveBanner(null);
  }, [selectedMonth]);

  const [qrInput, setQrInput] = useState('');
  const [qrMessage, setQrMessage] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [showMonthlyPrint, setShowMonthlyPrint] = useState(false);
  const [showHolidayPrint, setShowHolidayPrint] = useState(false);
  const [showAttendanceExcelModal, setShowAttendanceExcelModal] = useState(false);
  const [excelDownloadScope, setExcelDownloadScope] = useState<'SELECTED_CLASS' | 'ALL_CLASSES'>(
    'SELECTED_CLASS'
  );

  // 5. Holiday Management state
  const holidays = useMemo(
    () =>
      Array.isArray(academicOps.holidays)
        ? academicOps.holidays
        : DEFAULT_MP_SCHOOL_HOLIDAYS,
    [academicOps.holidays]
  );

  const [editingHolidayId, setEditingHolidayId] = useState<string | null>(null);
  const [holTitleHi, setHolTitleHi] = useState('');
  const [holTitleEn, setHolTitleEn] = useState('');
  const [holFromDate, setHolFromDate] = useState(todayIso());
  const [holToDate, setHolToDate] = useState(todayIso());
  const [holCategory, setHolCategory] = useState<HolidayCategory>('FESTIVAL');
  const [holDesc, setHolDesc] = useState('');

  // 6. Auto Attendance (75% - 90%) Generator state
  const defaultAutoStart = useMemo(() => {
    const endObj = new Date(`${todayIso()}T00:00:00`);
    endObj.setDate(endObj.getDate() - 34);
    return formatLocalDateIso(endObj);
  }, []);

  const [autoFromDate, setAutoFromDate] = useState(defaultAutoStart);
  const [autoToDate, setAutoToDate] = useState(todayIso());
  const [autoScope, setAutoScope] = useState<'ALL_STUDENTS' | 'SELECTED_CLASS'>('ALL_STUDENTS');
  const [autoTargetClass, setAutoTargetClass] = useState(
    coreDirectory.classes[0]?.name || 'Class 1'
  );
  const [autoTargetSection, setAutoTargetSection] = useState<string>('ALL');
  const [autoMinPct, setAutoMinPct] = useState(76);
  const [autoMaxPct, setAutoMaxPct] = useState(89);
  const [autoLastResult, setAutoLastResult] = useState<{
    fromDate: string;
    toDate: string;
    scopeLabel: string;
    minPct: number;
    maxPct: number;
    workingDaysCount: number;
    sundaysSkipped: number;
    saturdaysIncluded: number;
    holidaysSkipped: number;
    studentsUpdated: number;
    recordsGenerated: number;
    generatedAt: string;
    studentSummaries: Array<{
      studentId: string;
      studentName: string;
      className: string;
      presentDays: number;
      workingDays: number;
      percentage: number;
    }>;
  } | null>(null);
  const [autoErrorMsg, setAutoErrorMsg] = useState<string | null>(null);

  const selectedDateHolidayInfo = useMemo(
    () => isSundayOrHoliday(selectedDate, holidays),
    [selectedDate, holidays]
  );

  const autoRangePreview = useMemo(
    () => getWorkingDaysInRange(autoFromDate, autoToDate, holidays),
    [autoFromDate, autoToDate, holidays]
  );

  const activeStudentsAll = useMemo(
    () => studentsData.students.filter((s) => s.status !== 'TC_ISSUED'),
    [studentsData.students]
  );

  const classStudents = useMemo(() => {
    if (isTeacherAttendanceLocked || !selectedClass) return [];
    return studentsData.students.filter(
      (s) =>
        s.status !== 'TC_ISSUED' &&
        s.className === selectedClass &&
        ((s.section || 'A').trim() === selectedSection.trim())
    );
  }, [studentsData.students, selectedClass, selectedSection, isTeacherAttendanceLocked]);

  const autoTargetStudents = useMemo(() => {
    if (autoScope === 'ALL_STUDENTS') return activeStudentsAll;
    return activeStudentsAll.filter((s) => {
      if (s.className !== autoTargetClass) return false;
      if (autoTargetSection === 'ALL') return true;
      return (s.section || 'A').trim() === autoTargetSection.trim();
    });
  }, [activeStudentsAll, autoScope, autoTargetClass, autoTargetSection]);

  const studentMonthRecordsMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    academicOps.studentAttendance
      .filter((a) => a.date && a.date.startsWith(selectedMonth))
      .forEach((a) => map.set(`${a.studentId}__${a.date}`, a.status));
    return map;
  }, [academicOps.studentAttendance, selectedMonth]);

  const teacherMonthRecordsMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    academicOps.teacherAttendance
      .filter((a) => a.date && a.date.startsWith(selectedMonth))
      .forEach((a) => map.set(`${a.teacherId}__${a.date}`, a.status));
    return map;
  }, [academicOps.teacherAttendance, selectedMonth]);

  const studentStatusMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    academicOps.studentAttendance
      .filter((a) => a.date === selectedDate)
      .forEach((a) => map.set(a.studentId, a.status));
    return map;
  }, [academicOps.studentAttendance, selectedDate]);

  const teacherStatusMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    academicOps.teacherAttendance
      .filter((a) => a.date === selectedDate)
      .forEach((a) => map.set(a.teacherId, a.status));
    return map;
  }, [academicOps.teacherAttendance, selectedDate]);

  const teacherMonthReasonMap = useMemo(() => {
    const map = new Map<string, string>();
    academicOps.teacherAttendance.forEach((a) => {
      if (a.teacherId && a.date && a.reason) {
        map.set(`${a.teacherId}__${a.date}`, a.reason);
      }
    });
    return map;
  }, [academicOps.teacherAttendance]);

  const getTeacherLeaveReason = (teacherId: string, teacherName: string, isoDate: string): string => {
    const cleanName = teacherName.trim().toLowerCase();
    const match = (academicOps.leaveRequests || []).find((lr) => {
      if (lr.applicantType !== 'TEACHER') return false;
      const matchesTeacher =
        (teacherId && lr.applicantId === teacherId) ||
        (cleanName && lr.applicantName.trim().toLowerCase() === cleanName);
      if (!matchesTeacher) return false;
      return Boolean(lr.fromDate && lr.toDate && isoDate >= lr.fromDate && isoDate <= lr.toDate);
    });
    return match?.reason?.trim() || '';
  };

  const pendingStudentCount = Object.keys(studentDrafts).length;
  const pendingTeacherCount = new Set([
    ...Object.keys(teacherDrafts),
    ...Object.keys(teacherReasonDrafts),
  ]).size;

  // Stage student attendance in local multi-day draft
  const stageStudentAttendance = (
    studentId: string,
    status: AttendanceStatus | 'CLEAR',
    targetDate: string = selectedDate
  ) => {
    setSaveBanner(null);
    setStudentDrafts((prev) => ({
      ...prev,
      [`${studentId}__${targetDate}`]: status,
    }));
  };

  const handleStudentGridCellClick = (
    studentId: string,
    isoDate: string,
    effectiveStatus?: AttendanceStatus
  ) => {
    const nextVal: AttendanceStatus | 'CLEAR' =
      brushMode === 'CYCLE' ? nextCycleStatus(effectiveStatus) : brushMode;
    stageStudentAttendance(studentId, nextVal, isoDate);
  };

  const stageAllStudentsPresent = (targetDate: string = selectedDate) => {
    if (classStudents.length === 0) return;
    setSaveBanner(null);
    setStudentDrafts((prev) => {
      const nextDrafts = { ...prev };
      classStudents.forEach((s) => {
        nextDrafts[`${s.id}__${targetDate}`] = 'PRESENT';
      });
      return nextDrafts;
    });
  };

  const handleSaveStudentAttendanceChanges = () => {
    if (isTeacherAttendanceLocked) {
      setSaveBanner(
        '🔒 आपको अभी कोई कक्षा आवंटित नहीं है। कृपया एडमिन से अपनी कक्षा आवंटित करवाएं।'
      );
      return;
    }
    const entries = Object.entries(studentDrafts);
    if (entries.length === 0) {
      setSaveBanner(
        lang === 'hi'
          ? 'कोई नया बदलाव नहीं है। कृपया पहले रजिस्टर में उपस्थिति चुनें।'
          : 'No unsaved attendance changes selected.'
      );
      return;
    }
    const studentLookup = new Map(studentsData.students.map((s) => [s.id, s]));
    const touchedDates = new Set<string>();

    updateAcademicOps((prev) => {
      const next = [...prev.studentAttendance];
      const indexByKey = new Map<string, number>();
      for (let i = 0; i < next.length; i += 1) {
        const rec = next[i];
        if (rec?.studentId && rec?.date) {
          indexByKey.set(`${rec.studentId}__${rec.date}`, i);
        }
      }
      const deletedIndices = new Set<number>();
      const newlyAdded: typeof next = [];

      entries.forEach(([compositeKey, statusOrClear]) => {
        const sepIdx = compositeKey.lastIndexOf('__');
        if (sepIdx <= 0) return;
        const studentId = compositeKey.slice(0, sepIdx);
        const dateStr = compositeKey.slice(sepIdx + 2);
        const stu = studentLookup.get(studentId);
        if (isTeacherUser && stu) {
          const allowedCls = teacherAttendanceAccess.allowedClassNames.includes(stu.className);
          const allowedSec = teacherAttendanceAccess
            .getAllowedSectionsForClass(stu.className)
            .includes((stu.section || 'A').trim());
          if (!allowedCls || !allowedSec) return;
        }
        touchedDates.add(dateStr);

        const lookupKey = `${studentId}__${dateStr}`;
        const idx = indexByKey.get(lookupKey);
        if (statusOrClear === 'CLEAR') {
          if (idx !== undefined) {
            deletedIndices.add(idx);
            indexByKey.delete(lookupKey);
          }
          return;
        }
        const record = {
          id: idx !== undefined ? next[idx].id : `att_${studentId}_${dateStr}`,
          studentId,
          className: stu?.className || selectedClass,
          section: stu?.section || selectedSection,
          date: dateStr,
          status: statusOrClear,
          markedAt: new Date().toLocaleTimeString(),
          markedBy: user?.email || 'Desktop ERP',
          method: 'REGISTER' as const,
        };
        if (idx !== undefined) {
          deletedIndices.delete(idx);
          next[idx] = record;
        } else {
          newlyAdded.push(record);
        }
      });

      const compacted =
        deletedIndices.size > 0
          ? next.filter((_, i) => !deletedIndices.has(i))
          : next;
      return {
        ...prev,
        studentAttendance: newlyAdded.length > 0 ? [...newlyAdded, ...compacted] : compacted,
      };
    });
    setStudentDrafts({});
    setSaveBanner(
      lang === 'hi'
        ? `⏳ ${entries.length} छात्र उपस्थिति प्रविष्टियाँ (${touchedDates.size} दिन) Cloud पर सेव हो रही हैं... कृपया कुछ सेकंड प्रतीक्षा करें।`
        : `⏳ Saving ${entries.length} student attendance entries (${touchedDates.size} day(s)) to Cloud...`
    );
    void waitForCloudSave('academic_ops').then((synced) => {
      setSaveBanner(
        synced
          ? lang === 'hi'
            ? `✓ ${entries.length} छात्र उपस्थिति प्रविष्टियाँ (${touchedDates.size} दिन) सफलतापूर्वक Cloud पर सेव हो गई हैं!`
            : `✓ Saved ${entries.length} student attendance entries across ${touchedDates.size} day(s) to Cloud!`
          : lang === 'hi'
          ? `⚠️ ${entries.length} उपस्थिति प्रविष्टियाँ फोन में सुरक्षित हैं — नेटवर्क आते ही अपने-आप Cloud पर सेव हो जाएँगी।`
          : `⚠️ Saved ${entries.length} attendance entries on this device — will auto-sync to Cloud when network stabilizes.`
      );
    });
  };

  // Direct save for QR check-in form submission
  const markStudentAttendanceDirectQr = (
    studentId: string,
    className: string,
    section: string,
    status: AttendanceStatus
  ) => {
    updateAcademicOps((prev) => {
      const idx = prev.studentAttendance.findIndex(
        (a) => a.studentId === studentId && a.date === selectedDate
      );
      const record = {
        id: idx >= 0 ? prev.studentAttendance[idx].id : generateId('att'),
        studentId,
        className,
        section,
        date: selectedDate,
        status,
        markedAt: new Date().toLocaleTimeString(),
        markedBy: user?.email || 'Desktop ERP',
        method: 'QR' as const,
      };
      const next = [...prev.studentAttendance];
      if (idx >= 0) next[idx] = record;
      else next.unshift(record);
      return { ...prev, studentAttendance: next };
    });
  };

  // Stage teacher attendance in local multi-day draft
  const stageTeacherAttendance = (
    teacherId: string,
    status: AttendanceStatus | 'CLEAR',
    targetDate: string = selectedDate
  ) => {
    setSaveBanner(null);
    const key = `${teacherId}__${targetDate}`;
    setTeacherDrafts((prev) => ({
      ...prev,
      [key]: status,
    }));
    setFocusedTeacherCell({ teacherId, isoDate: targetDate });
    if (status === 'CLEAR') {
      setTeacherReasonDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } else if (status === 'ABSENT' || status === 'LEAVE' || status === 'HALF_DAY' || status === 'LATE') {
      const existingReason = teacherMonthReasonMap.get(key);
      const tch = coreDirectory.teachers.find((item) => item.id === teacherId);
      const leaveReason = tch ? getTeacherLeaveReason(teacherId, tch.name, targetDate) : '';
      if (!existingReason && leaveReason) {
        setTeacherReasonDrafts((prev) =>
          Object.prototype.hasOwnProperty.call(prev, key) ? prev : { ...prev, [key]: leaveReason }
        );
      }
    }
  };

  const stageTeacherReason = (
    teacherId: string,
    reason: string,
    targetDate: string = selectedDate
  ) => {
    setSaveBanner(null);
    const key = `${teacherId}__${targetDate}`;
    setTeacherReasonDrafts((prev) => ({
      ...prev,
      [key]: reason,
    }));
  };

  const handleTeacherGridCellClick = (
    teacherId: string,
    isoDate: string,
    effectiveStatus?: AttendanceStatus
  ) => {
    const nextVal: AttendanceStatus | 'CLEAR' =
      brushMode === 'CYCLE' ? nextCycleStatus(effectiveStatus, true) : brushMode;
    stageTeacherAttendance(teacherId, nextVal, isoDate);
  };

  const stageAllTeachersPresent = (targetDate: string = selectedDate) => {
    if (coreDirectory.teachers.length === 0) return;
    setSaveBanner(null);
    setTeacherDrafts((prev) => {
      const nextDrafts = { ...prev };
      coreDirectory.teachers.forEach((tch) => {
        nextDrafts[`${tch.id}__${targetDate}`] = 'PRESENT';
      });
      return nextDrafts;
    });
  };

  const handleSaveTeacherAttendanceChanges = () => {
    const allKeys = Array.from(
      new Set([...Object.keys(teacherDrafts), ...Object.keys(teacherReasonDrafts)])
    );
    if (allKeys.length === 0) {
      setSaveBanner(
        lang === 'hi'
          ? 'कोई नया बदलाव नहीं है। कृपया पहले स्टाफ रजिस्टर में उपस्थिति चुनें।'
          : 'No unsaved teacher attendance changes selected.'
      );
      return;
    }
    const teacherLookup = new Map(coreDirectory.teachers.map((tch) => [tch.id, tch]));
    const touchedDates = new Set<string>();

    updateAcademicOps((prev) => {
      const next = [...prev.teacherAttendance];
      allKeys.forEach((compositeKey) => {
        const sepIdx = compositeKey.lastIndexOf('__');
        if (sepIdx <= 0) return;
        const teacherId = compositeKey.slice(0, sepIdx);
        const dateStr = compositeKey.slice(sepIdx + 2);
        touchedDates.add(dateStr);

        const idx = next.findIndex((a) => a.teacherId === teacherId && a.date === dateStr);
        const hasStatusDraft = Object.prototype.hasOwnProperty.call(teacherDrafts, compositeKey);
        const statusOrClear = teacherDrafts[compositeKey];
        if (hasStatusDraft && statusOrClear === 'CLEAR') {
          if (idx >= 0) next.splice(idx, 1);
          return;
        }
        const resolvedStatus: AttendanceStatus =
          hasStatusDraft && statusOrClear && statusOrClear !== 'CLEAR'
            ? statusOrClear
            : idx >= 0
            ? next[idx].status
            : 'ABSENT';
        const hasReasonDraft = Object.prototype.hasOwnProperty.call(
          teacherReasonDrafts,
          compositeKey
        );
        const resolvedReason = hasReasonDraft
          ? teacherReasonDrafts[compositeKey].trim()
          : idx >= 0
          ? next[idx].reason || ''
          : '';
        const tch = teacherLookup.get(teacherId);
        const rec = {
          id: idx >= 0 ? next[idx].id : generateId('tatt'),
          teacherId,
          teacherName: tch?.name || (idx >= 0 ? next[idx].teacherName : 'Teacher'),
          date: dateStr,
          status: resolvedStatus,
          checkInTime:
            idx >= 0 && next[idx].checkInTime
              ? next[idx].checkInTime
              : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          reason: resolvedReason || undefined,
        };
        if (idx >= 0) next[idx] = rec;
        else next.unshift(rec);
      });
      return { ...prev, teacherAttendance: next };
    });
    setTeacherDrafts({});
    setTeacherReasonDrafts({});
    setSaveBanner(
      lang === 'hi'
        ? `⏳ ${allKeys.length} शिक्षक/स्टाफ उपस्थिति प्रविष्टियाँ (${touchedDates.size} दिन) Cloud पर सेव हो रही हैं...`
        : `⏳ Saving ${allKeys.length} staff attendance entries (${touchedDates.size} day(s)) to Cloud...`
    );
    void waitForCloudSave('academic_ops').then((synced) => {
      setSaveBanner(
        synced
          ? lang === 'hi'
            ? `✓ ${allKeys.length} शिक्षक/स्टाफ उपस्थिति प्रविष्टियाँ (${touchedDates.size} दिन) सफलतापूर्वक Cloud पर सेव हो गई हैं!`
            : `✓ Saved ${allKeys.length} staff attendance entries across ${touchedDates.size} day(s) to Cloud!`
          : lang === 'hi'
          ? `⚠️ ${allKeys.length} स्टाफ उपस्थिति प्रविष्टियाँ फोन में सुरक्षित हैं — नेटवर्क आते ही Cloud पर सेव हो जाएँगी।`
          : `⚠️ Saved ${allKeys.length} staff attendance entries locally — will auto-sync when online.`
      );
    });
  };

  // Holiday Management Handlers
  const handleStartEditHoliday = (hol: SchoolHoliday) => {
    setEditingHolidayId(hol.id);
    setHolTitleHi(hol.titleHi || hol.title || '');
    setHolTitleEn(hol.title || '');
    setHolFromDate(hol.fromDate || todayIso());
    setHolToDate(hol.toDate || hol.fromDate || todayIso());
    setHolCategory(hol.category || 'FESTIVAL');
    setHolDesc(hol.description || '');
    setSaveBanner(null);
  };

  const handleCancelEditHoliday = () => {
    setEditingHolidayId(null);
    setHolTitleHi('');
    setHolTitleEn('');
    setHolFromDate(todayIso());
    setHolToDate(todayIso());
    setHolCategory('FESTIVAL');
    setHolDesc('');
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    const titleHiClean = holTitleHi.trim() || holTitleEn.trim();
    const titleEnClean = holTitleEn.trim() || holTitleHi.trim();
    if (!titleHiClean || !holFromDate) return;

    const safeToDate = holToDate && holToDate >= holFromDate ? holToDate : holFromDate;
    const isEditing = Boolean(editingHolidayId);
    const savedHol: SchoolHoliday = {
      id: editingHolidayId || generateId('hol'),
      title: titleEnClean,
      titleHi: titleHiClean,
      fromDate: holFromDate,
      toDate: safeToDate,
      category: holCategory,
      description: holDesc.trim(),
      academicYear: activeSession,
    };

    updateAcademicOps((prev) => {
      const current = Array.isArray(prev.holidays) ? prev.holidays : DEFAULT_MP_SCHOOL_HOLIDAYS;
      const existsIdx = current.findIndex((h) => h.id === savedHol.id);
      const updatedList =
        existsIdx >= 0
          ? current.map((h) => (h.id === savedHol.id ? savedHol : h))
          : [...current, savedHol];
      const next = [...updatedList].sort((a, b) => a.fromDate.localeCompare(b.fromDate));
      return { ...prev, holidays: next };
    });

    setEditingHolidayId(null);
    setHolTitleHi('');
    setHolTitleEn('');
    setHolDesc('');
    setSaveBanner(
      isEditing
        ? `✓ अवकाश "${titleHiClean}" (${holFromDate} से ${safeToDate}) सफलतापूर्वक अपडेट होकर Cloud में स्थायी रूप से सेव हो गया है!`
        : `✓ नया विद्यालय अवकाश "${titleHiClean}" (${holFromDate} से ${safeToDate}) सफलतापूर्वक जोड़कर Cloud में सेव कर दिया गया है!`
    );
  };

  const handleDeleteHoliday = (holidayId: string) => {
    updateAcademicOps((prev) => {
      const current = Array.isArray(prev.holidays) ? prev.holidays : DEFAULT_MP_SCHOOL_HOLIDAYS;
      return {
        ...prev,
        holidays: current.filter((h) => h.id !== holidayId),
      };
    });
    if (editingHolidayId === holidayId) {
      handleCancelEditHoliday();
    }
    setSaveBanner('✓ अवकाश सूची से स्थायी रूप से हटा दिया गया है और Cloud पर सेव हो गया है।');
  };

  const handleLoadDefaultMpHolidays = () => {
    updateAcademicOps((prev) => {
      const existing = Array.isArray(prev.holidays) ? prev.holidays : [];
      const byId = new Map<string, SchoolHoliday>();
      existing.forEach((h) => byId.set(h.id, h));
      // Only add missing default holidays — NEVER overwrite dates already customized by the school!
      DEFAULT_MP_SCHOOL_HOLIDAYS.forEach((h) => {
        if (!byId.has(h.id)) {
          byId.set(h.id, h);
        }
      });
      const merged = Array.from(byId.values()).sort((a, b) =>
        a.fromDate.localeCompare(b.fromDate)
      );
      return { ...prev, holidays: merged };
    });
    setSaveBanner('✓ छूटे हुए म.प्र. शासकीय अवकाश जोड़ दिए गए हैं (आपके द्वारा बदली गई तारीखें सुरक्षित हैं)।');
  };

  // Automatic 75% - 90% Attendance Generator Handler
  const handleRunAutoAttendance = (customScope?: 'ALL_STUDENTS' | 'SELECTED_CLASS') => {
    setAutoErrorMsg(null);
    const scopeToUse = customScope || autoScope;
    const targetList =
      scopeToUse === 'ALL_STUDENTS'
        ? activeStudentsAll
        : activeStudentsAll.filter((s) => {
            if (s.className !== autoTargetClass) return false;
            if (autoTargetSection === 'ALL') return true;
            return (s.section || 'A').trim() === autoTargetSection.trim();
          });

    if (targetList.length === 0) {
      const msg =
        scopeToUse === 'ALL_STUDENTS'
          ? '⚠️ कोई सक्रिय छात्र नहीं मिला। कृपया पहले छात्र सूची जांचें।'
          : `⚠️ ${autoTargetClass}${autoTargetSection !== 'ALL' ? ` (Section ${autoTargetSection})` : ''} में कोई सक्रिय छात्र नहीं मिला। कृपया सही कक्षा/सेक्शन या "सभी छात्र" चुनें।`;
      setAutoErrorMsg(msg);
      setSaveBanner(msg);
      return;
    }

    if (!autoFromDate || !autoToDate) {
      const msg = '⚠️ कृपया सही Start Date और End Date चुनें।';
      setAutoErrorMsg(msg);
      setSaveBanner(msg);
      return;
    }

    const effectiveFrom = autoFromDate <= autoToDate ? autoFromDate : autoToDate;
    const effectiveTo = autoFromDate <= autoToDate ? autoToDate : autoFromDate;
    if (effectiveFrom !== autoFromDate || effectiveTo !== autoToDate) {
      setAutoFromDate(effectiveFrom);
      setAutoToDate(effectiveTo);
    }

    const rawMin = Number.isFinite(Number(autoMinPct)) ? Number(autoMinPct) : 76;
    const rawMax = Number.isFinite(Number(autoMaxPct)) ? Number(autoMaxPct) : 89;
    const safeMin = Math.max(75, Math.min(90, Math.round(rawMin)));
    const safeMax = Math.max(safeMin, Math.min(90, Math.round(rawMax)));
    if (safeMin !== autoMinPct) setAutoMinPct(safeMin);
    if (safeMax !== autoMaxPct) setAutoMaxPct(safeMax);

    const salt = String(Date.now()).slice(-5);
    const rangeCheck = getWorkingDaysInRange(effectiveFrom, effectiveTo, holidays);
    if (rangeCheck.workingDates.length === 0) {
      const msg =
        '⚠️ चुनी गई तारीखों के बीच कोई कार्य दिवस (Working Day) नहीं है (सभी दिन रविवार या घोषित अवकाश हैं)। कृपया दूसरी तारीख चुनें।';
      setAutoErrorMsg(msg);
      setSaveBanner(msg);
      return;
    }

    const previewResult = generateAutoStudentAttendance({
      students: targetList,
      fromDate: effectiveFrom,
      toDate: effectiveTo,
      holidays,
      existingAttendance: academicOps.studentAttendance,
      minPercent: safeMin,
      maxPercent: safeMax,
      markedBy: user?.email || 'Auto 75-90% Engine',
      variationSalt: salt,
    });

    updateAcademicOps((prev) => {
      const currentHolidays = Array.isArray(prev.holidays) ? prev.holidays : holidays;
      const freshResult = generateAutoStudentAttendance({
        students: targetList,
        fromDate: effectiveFrom,
        toDate: effectiveTo,
        holidays: currentHolidays,
        existingAttendance: prev.studentAttendance || [],
        minPercent: safeMin,
        maxPercent: safeMax,
        markedBy: user?.email || 'Auto 75-90% Engine',
        variationSalt: salt,
      });
      return {
        ...prev,
        holidays: currentHolidays,
        studentAttendance: freshResult.nextAttendance,
      };
    });

    // Clear any stale manual register drafts and align Register/Monthly view with the generated month
    setStudentDrafts({});
    const lastWorkDate = rangeCheck.workingDates[rangeCheck.workingDates.length - 1] || effectiveTo;
    setSelectedMonth(lastWorkDate.slice(0, 7));
    setSelectedDate(lastWorkDate);
    if (scopeToUse === 'SELECTED_CLASS') {
      setSelectedClass(autoTargetClass);
      if (autoTargetSection !== 'ALL') {
        setSelectedSection(autoTargetSection);
      } else if (targetList[0]?.section) {
        setSelectedSection(targetList[0].section);
      }
    }

    const scopeLabel =
      scopeToUse === 'ALL_STUDENTS'
        ? `सभी कक्षाएं (${previewResult.studentsUpdated} छात्र)`
        : `${autoTargetClass}${autoTargetSection !== 'ALL' ? ` - Section ${autoTargetSection}` : ' (सभी सेक्शन)'} (${previewResult.studentsUpdated} छात्र)`;

    setAutoLastResult({
      fromDate: effectiveFrom,
      toDate: effectiveTo,
      scopeLabel,
      minPct: safeMin,
      maxPct: safeMax,
      workingDaysCount: previewResult.workingDaysCount,
      sundaysSkipped: previewResult.sundaysSkipped,
      saturdaysIncluded: previewResult.saturdaysIncluded,
      holidaysSkipped: previewResult.holidaysSkipped,
      studentsUpdated: previewResult.studentsUpdated,
      recordsGenerated: previewResult.recordsGenerated,
      generatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      studentSummaries: previewResult.studentSummaries,
    });

    setSaveBanner(
      `✓ सफल! ${previewResult.studentsUpdated} छात्रों के लिए ${effectiveFrom} से ${effectiveTo} (${previewResult.workingDaysCount} कार्य दिवस — ${previewResult.saturdaysIncluded} शनिवार शामिल, केवल रविवार: ${previewResult.sundaysSkipped} व छुट्टियाँ: ${previewResult.holidaysSkipped} छोड़कर) की ${safeMin}%–${safeMax}% ऑटो उपस्थिति (${previewResult.recordsGenerated} रिकॉर्ड्स) सेव हो गई है!`
    );
  };

  const handleSaveImportedStudentAttendance = async (
    parsed: ParseStudentAttendanceResult
  ): Promise<{ ok: boolean; message: string }> => {
    if (isTeacherAttendanceLocked) {
      return { ok: false, message: 'आपको उपस्थिति दर्ज करने के लिए कोई कक्षा आवंटित नहीं है।' };
    }
    if (parsed.recordsToUpsert.length === 0) {
      return { ok: false, message: 'अपलोड करने के लिए कोई मान्य उपस्थिति प्रविष्टि नहीं मिली।' };
    }

    updateAcademicOps((prev) => {
      const mergedMap = new Map<string, (typeof prev.studentAttendance)[number]>();
      (prev.studentAttendance || []).forEach((rec) => {
        mergedMap.set(`${rec.studentId}__${rec.date}`, rec);
      });
      parsed.recordsToUpsert.forEach((rec) => {
        const key = `${rec.studentId}__${rec.date}`;
        const existing = mergedMap.get(key);
        mergedMap.set(key, existing ? { ...rec, id: existing.id } : rec);
      });
      return {
        ...prev,
        studentAttendance: Array.from(mergedMap.values()),
      };
    });

    const cloudSynced = await waitForCloudSave('academic_ops');
    setStudentDrafts({});

    if (parsed.datesCovered.length > 0) {
      const latestDate = parsed.datesCovered[parsed.datesCovered.length - 1];
      if (latestDate && latestDate.length >= 7) {
        setSelectedMonth(latestDate.slice(0, 7));
        setSelectedDate(latestDate);
      }
    }

    const msg = cloudSynced
      ? `✓ Excel से ${parsed.studentsMatched} छात्रों की ${parsed.recordsToUpsert.length} उपस्थिति प्रविष्टियाँ (P: ${parsed.countsByStatus.PRESENT}, A: ${parsed.countsByStatus.ABSENT}) सफलतापूर्वक Cloud पर सेव हो गई हैं!`
      : `⚠️ ${parsed.recordsToUpsert.length} उपस्थिति प्रविष्टियाँ लोकल सेव हो गई हैं, लेकिन Cloud Sync में देरी हुई — इंटरनेट आते ही ऑटो-सिंक होगा।`;
    setSaveBanner(msg);
    return { ok: true, message: msg };
  };

  const setAutoPresetMonth = (ym: string) => {
    const [yStr, mStr] = ym.split('-');
    const y = Number(yStr);
    const m = Number(mStr);
    if (!y || !m) return;
    const firstDay = `${ym}-01`;
    const lastDayNum = new Date(y, m, 0).getDate();
    const lastDay = `${ym}-${String(lastDayNum).padStart(2, '0')}`;
    const today = todayIso();
    setAutoFromDate(firstDay);
    setAutoToDate(lastDay > today && ym === today.slice(0, 7) ? today : lastDay);
    setAutoErrorMsg(null);
  };

  const setAutoPreviousMonth = () => {
    const today = todayIso();
    const [y, m] = today.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    setAutoPresetMonth(prevYm);
  };

  const handleQrTokenSubmit = (tokenOrQuery: string) => {
    const q = tokenOrQuery.trim().toLowerCase();
    if (!q) return;
    if (isTeacherAttendanceLocked) {
      setQrMessage('🔒 आपको अभी कोई कक्षा आवंटित नहीं की गई है। कृपया स्कूल एडमिन से संपर्क करें।');
      return;
    }
    const found = studentsData.students.find(
      (s) =>
        (s.qrCodeToken || '').toLowerCase() === q ||
        (s.admissionNo || '').toLowerCase() === q ||
        `${s.firstName} ${s.lastName}`.toLowerCase() === q
    );
    if (!found) {
      setQrMessage(`No student matched "${tokenOrQuery}".`);
      return;
    }
    if (isTeacherUser) {
      const allowedCls = teacherAttendanceAccess.allowedClassNames.includes(found.className);
      const allowedSec = teacherAttendanceAccess
        .getAllowedSectionsForClass(found.className)
        .includes((found.section || 'A').trim());
      if (!allowedCls || !allowedSec) {
        setQrMessage(
          `⛔ ${found.firstName} ${found.lastName} (${found.className}-${found.section}) आपकी आवंटित कक्षा में नहीं है। आप केवल अपनी आवंटित कक्षा की हाजिरी ले सकते हैं।`
        );
        return;
      }
    }
    markStudentAttendanceDirectQr(found.id, found.className, found.section, 'PRESENT');
    setQrMessage(`Marked PRESENT: ${found.firstName} ${found.lastName} (${found.className}-${found.section})`);
    setQrInput('');
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCameraScanner = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setQrMessage('Camera permission unavailable. Use USB QR scanner or type Admission No. below.');
    }
  };

  useEffect(() => {
    if (!cameraActive) return;
    let cancelled = false;
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
        };
      }
    ).BarcodeDetector;
    if (!BarcodeDetectorCtor) return;
    const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });

    const timer = setInterval(async () => {
      if (cancelled || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes.length > 0 && codes[0].rawValue) {
          handleQrTokenSubmit(codes[0].rawValue);
        }
      } catch {
        // ignore frame error
      }
    }, 900);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [cameraActive]);

  useEffect(() => () => stopCamera(), []);

  const monthCalendarStats = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split('-');
    const y = Number(yStr);
    const m = Number(mStr);
    if (!y || !m) {
      return {
        totalCalendarDays: 0,
        sundaysCount: 0,
        saturdaysCount: 0,
        holidaysCount: 0,
        workingDates: [],
        offDaysList: [],
      };
    }
    const firstIso = `${selectedMonth}-01`;
    const lastDayNum = new Date(y, m, 0).getDate();
    const lastIso = `${selectedMonth}-${String(lastDayNum).padStart(2, '0')}`;
    return getWorkingDaysInRange(firstIso, lastIso, holidays);
  }, [selectedMonth, holidays]);

  const monthDayCols = useMemo(
    () => getMonthDayColumns(selectedMonth, holidays),
    [selectedMonth, holidays]
  );

  const selectedMonthLabel = useMemo(() => formatMonthLabel(selectedMonth), [selectedMonth]);

  const studentRegisterRows = useMemo<AttendanceRegisterRowItem[]>(() => {
    return [...classStudents]
      .sort((a, b) =>
        String(a.rollNo || '').localeCompare(String(b.rollNo || ''), undefined, { numeric: true }) ||
        `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
      )
      .map((s, idx) => {
        const addr = getStudentAddressLabel(s);
        const subParts = [
          s.fatherName ? `पिता: ${s.fatherName}` : '',
          addr ? `📍 ${addr}` : '',
        ].filter(Boolean);
        return {
          id: s.id,
          code: String(s.rollNo || idx + 1),
          name: `${s.firstName} ${s.lastName}`.trim(),
          subLabel: subParts.length > 0 ? subParts.join(' · ') : undefined,
          extraLabel: s.admissionNo || undefined,
        };
      });
  }, [classStudents]);

  const staffRegisterRows = useMemo<AttendanceRegisterRowItem[]>(() => {
    return coreDirectory.teachers.map((tch, idx) => ({
      id: tch.id,
      code: tch.employeeId || `T-${idx + 1}`,
      name: tch.name,
      subLabel: tch.designation || 'Teacher',
      extraLabel: tch.phone || undefined,
    }));
  }, [coreDirectory.teachers]);

  const handleDownloadStudentRegisterExcel = () => {
    const mLbl = formatMonthLabel(selectedMonth);
    exportMonthlyRegisterToExcel({
      fileName: `MMPS_Student_Attendance_Register_${selectedClass.replace(/\s+/g, '_')}_${selectedSection}_${selectedMonth}`,
      sheetName: `${selectedClass}-${selectedSection}_${selectedMonth}`,
      mode: 'STUDENT',
      rows: studentRegisterRows,
      dayCols: monthDayCols,
      recordsMap: studentMonthRecordsMap,
      schoolName: coreDirectory.settings.schoolName,
      schoolAddress: coreDirectory.settings.address,
      sessionLabel: activeSession,
      monthLabel: `${selectedClass} (${selectedSection}) — ${mLbl.en} (${mLbl.hi})`,
    });
  };

  const handleDownloadStaffRegisterExcel = () => {
    const mLbl = formatMonthLabel(selectedMonth);
    exportMonthlyRegisterToExcel({
      fileName: `MMPS_Staff_Attendance_Register_${selectedMonth}`,
      sheetName: `Staff_Register_${selectedMonth}`,
      mode: 'STAFF',
      rows: staffRegisterRows,
      dayCols: monthDayCols,
      recordsMap: teacherMonthRecordsMap,
      schoolName: coreDirectory.settings.schoolName,
      schoolAddress: coreDirectory.settings.address,
      sessionLabel: activeSession,
      monthLabel: `${mLbl.en} (${mLbl.hi})`,
    });
  };

  const handlePrintRegisterElement = (el: HTMLElement | null, title: string) => {
    if (!el) return;
    printElementWithStyles(el, title, { orientation: 'LANDSCAPE', perPage: 1 });
  };

  const handleSaveRegisterPdf = async (el: HTMLElement | null, fileName: string) => {
    if (!el || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await saveElementToPdf(el, fileName, { orientation: 'LANDSCAPE', perPage: 1 });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSaveRegisterJpeg = async (el: HTMLElement | null, fileName: string) => {
    if (!el || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await saveElementToJpeg(el, fileName, { orientation: 'LANDSCAPE', perPage: 1 });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const schoolLogo = resolveDocumentLogo(coreDirectory.settings, mediaCache);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#0D9488] text-white rounded-2xl p-5 shadow-md border border-emerald-900/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-emerald-100 text-[10px] font-black uppercase tracking-wider mb-1">
            Smart Daily Register · Holiday Calendar · Auto 75%–90% Attendance Engine
          </span>
          <h1 className="text-xl font-extrabold text-white">{t(lang, 'navAttendance')}</h1>
          <p className="text-xs text-emerald-100 mt-0.5">
            {lang === 'hi'
              ? 'दैनिक उपस्थिति, विद्यालय अवकाश कैलेंडर एवं रविवार/छुट्टियाँ छोड़कर 75%–90% ऑटो उपस्थिति जनरेटर'
              : 'Daily Attendance Register, School Holiday Calendar & Auto 75%–90% Working-Day Attendance Generator'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white/95 border border-emerald-200 rounded-xl shadow-xs">
          {(
            [
              ['register', '1. Class Register (दैनिक)'],
              ['qr', '2. QR Check-in'],
              ['teachers', '3. Staff Attendance'],
              ['monthly', '4. Monthly Report (मासिक)'],
              ['holidays', '5. Holidays (अवकाश कैलेंडर)'],
              ['auto_generator', '⚡ 6. Auto 75%–90% Attendance'],
            ] as const
          )
            .filter(([id]) => allowedAttendanceSubTabs.includes(id))
            .map(([id, label], idx) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                playRoyalTabSound();
                setSubTab(id);
              }}
              className={`px-3.5 py-2 text-xs rounded-full transition-all cursor-pointer whitespace-nowrap ${getRoyalGlossyTabClass(idx, subTab === id)}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {saveBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-xs font-extrabold text-emerald-900 flex items-center justify-between gap-2 shadow-xs">
          <span>{saveBanner}</span>
          <button
            type="button"
            onClick={() => setSaveBanner(null)}
            className="px-2 py-0.5 rounded bg-emerald-200/70 text-emerald-950 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Sunday / Declared Holiday Warning Banner on Daily Register */}
      {(subTab === 'register' || subTab === 'teachers') && selectedDateHolidayInfo.isOff && (
        <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-amber-400 text-xs font-extrabold text-amber-950 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D90429] shrink-0" />
            <span>
              🎉 आज चुनी गई तारीख ({selectedDate}){' '}
              {selectedDateHolidayInfo.isSunday
                ? 'रविवार साप्ताहिक अवकाश (Sunday Weekly Off)'
                : `घोषित विद्यालय अवकाश — ${
                    selectedDateHolidayInfo.holiday?.titleHi || selectedDateHolidayInfo.holiday?.title
                  }`}{' '}
              है! ऑटो उपस्थिति जनरेटर में रविवार और छुट्टियों को स्वतः छोड़ दिया जाता है।
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('holidays')}
            className="px-3 py-1 rounded-lg bg-[#0B1D51] text-white text-[11px] font-bold cursor-pointer"
          >
            अवकाश कैलेंडर देखें ({holidays.length})
          </button>
        </div>
      )}

      {/* Teacher Assigned Class Restriction Banner */}
      {isTeacherUser && (subTab === 'register' || subTab === 'qr' || subTab === 'monthly') && (
        isTeacherAttendanceLocked ? (
          <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 flex items-start gap-3 text-amber-950 shadow-xs">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-extrabold text-sm">
                {(loggedInTeacher?.classSubjectAssignments || []).length > 0
                  ? '🔒 आपको छात्र उपस्थिति (Attendance) लेने की अनुमति नहीं दी गई है'
                  : '🔒 अभी आपको कोई कक्षा आवंटित नहीं की गई है (No Class Assigned for Attendance)'}
              </p>
              <p className="text-amber-900">
                {(loggedInTeacher?.classSubjectAssignments || []).length > 0
                  ? <>कृपया स्कूल एडमिन से <b>Faculty &amp; Staff → Assign Class</b> में जाकर आपकी कक्षा के लिए <b>✓ Att (Attendance)</b> अनुमति चालू करवाएं।</>
                  : <>कृपया स्कूल एडमिन से <b>Faculty → Assign Class</b> के माध्यम से अपनी कक्षा व विषय आवंटित करवाएं। कक्षा आवंटन के बाद आप यहाँ अपनी आवंटित कक्षा के विद्यार्थियों की हाजिरी ले सकेंगे।</>}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-indigo-50/90 border border-indigo-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-indigo-950">
                ✓ आपकी आवंटित हाजिरी कक्षाएं (Assigned Attendance Classes):
              </span>
              {teacherAttendanceAccess.allowedClassNames.map((cls) => (
                <span
                  key={cls}
                  className="px-2 py-0.5 rounded bg-white border border-indigo-300 text-indigo-900 font-bold text-[11px]"
                >
                  {cls}
                </span>
              ))}
            </div>
            <span className="text-[11px] font-semibold text-indigo-700">
              केवल आवंटित कक्षाओं की ही हाजिरी ली जा सकती है
            </span>
          </div>
        )
      )}

      {/* Filters for Register, QR, Teachers & Monthly */}
      {subTab !== 'holidays' && subTab !== 'auto_generator' && (
        <div className="bg-white/95 border-2 border-emerald-200/80 rounded-xl p-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-3">
            {(subTab === 'register' || subTab === 'teachers' || subTab === 'monthly') && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  माह (Month Register)
                </label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => handleMonthChange(e.target.value)}
                  className="h-9 px-3 text-xs font-mono font-bold border border-emerald-300 bg-emerald-50/40 rounded-lg"
                />
              </div>
            )}

            {subTab !== 'monthly' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  तारीख (Active Date)
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
            )}

            {(subTab === 'register' || (subTab === 'monthly' && monthlyReportEntity === 'STUDENT')) && (
              <>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Class {isTeacherUser ? '(आवंटित)' : ''}
                  </label>
                  <select
                    value={selectedClass}
                    disabled={isTeacherAttendanceLocked}
                    onChange={(e) => setSelectedClass(e.target.value)}
                    className="h-9 px-3 text-xs font-medium border border-slate-200 rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    {visibleClasses.length === 0 ? (
                      <option value="">No Assigned Class</option>
                    ) : (
                      visibleClasses.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Section</label>
                  <select
                    value={selectedSection}
                    disabled={isTeacherAttendanceLocked}
                    onChange={(e) => setSelectedSection(e.target.value)}
                    className="h-9 px-3 text-xs font-medium border border-slate-200 rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    {visibleSections.length === 0 ? (
                      <option value="A">Section A</option>
                    ) : (
                      visibleSections.map((sec) => (
                        <option key={sec.id} value={sec.name}>
                          Section {sec.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </>
            )}

            {/* Toggle Full-Month Register vs Single-Day List on Register & Staff tabs */}
            {(subTab === 'register' || subTab === 'teachers') && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  रजिस्टर व्यू (View Mode)
                </label>
                <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg h-9">
                  <button
                    type="button"
                    onClick={() => setRegisterViewStyle('MONTH_GRID')}
                    className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-md text-xs font-extrabold cursor-pointer ${
                      registerViewStyle === 'MONTH_GRID'
                        ? 'bg-[#0B1D51] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Table2 className="w-3.5 h-3.5" />
                    <span>पूरा माह रजिस्टर (1–31)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegisterViewStyle('SINGLE_DAY')}
                    className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-md text-xs font-extrabold cursor-pointer ${
                      registerViewStyle === 'SINGLE_DAY'
                        ? 'bg-[#0B1D51] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ListChecks className="w-3.5 h-3.5" />
                    <span>एक दिन (Single Day)</span>
                  </button>
                </div>
              </div>
            )}

            {subTab === 'register' && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {allowedAttendanceSubTabs.includes('auto_generator') && (
                  <button
                    type="button"
                    onClick={() => setSubTab('auto_generator')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-indigo-700 via-[#0018A8] to-[#D90429] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-xs"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>⚡ ऑटो 75%–90%</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isTeacherAttendanceLocked || classStudents.length === 0}
                  onClick={() => {
                    const fname = downloadStudentAttendanceExcelTemplate({
                      mode: registerViewStyle === 'SINGLE_DAY' ? 'SINGLE_DAY' : 'MONTHLY',
                      scope: 'SELECTED_CLASS',
                      selectedMonth,
                      selectedDate,
                      selectedClass,
                      selectedSection,
                      students: classStudents,
                      existingAttendance: academicOps.studentAttendance,
                      holidays,
                    });
                    setSaveBanner(
                      `✓ Excel उपस्थिति फॉर्मेट "${fname}" डाउनलोड हो गया है! इसमें P/A/L भरें और "Excel से अपलोड" बटन से अपलोड करें।`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-extrabold cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Excel फॉर्मेट</span>
                </button>
                <button
                  type="button"
                  disabled={isTeacherAttendanceLocked}
                  onClick={() => setShowAttendanceExcelModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-emerald-700 to-teal-700 hover:opacity-95 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Excel से अपलोड</span>
                </button>
                <button
                  type="button"
                  disabled={isTeacherAttendanceLocked}
                  onClick={() => stageAllStudentsPresent(selectedDate)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{selectedDate.slice(8)} तारीख सभी P</span>
                </button>
                {pendingStudentCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setStudentDrafts({})}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>रीसेट</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isTeacherAttendanceLocked}
                  onClick={handleSaveStudentAttendanceChanges}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                    pendingStudentCount > 0
                      ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] ring-2 ring-amber-300'
                      : 'bg-[#0018A8] hover:bg-[#0B1D51]'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'hi'
                      ? `उपस्थिति सहेजें${pendingStudentCount > 0 ? ` (${pendingStudentCount})` : ''}`
                      : `Save Attendance${pendingStudentCount > 0 ? ` (${pendingStudentCount})` : ''}`}
                  </span>
                </button>
              </div>
            )}

            {subTab === 'teachers' && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => stageAllTeachersPresent(selectedDate)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{selectedDate.slice(8)} तारीख सभी स्टाफ P</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadStaffRegisterExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMonthlyReportEntity('STAFF');
                    setShowMonthlyPrint(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1D51] hover:bg-slate-900 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                {pendingTeacherCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setTeacherDrafts({})}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>रीसेट</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveTeacherAttendanceChanges}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-sm transition-all ${
                    pendingTeacherCount > 0
                      ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] ring-2 ring-amber-300'
                      : 'bg-[#0018A8] hover:bg-[#0B1D51]'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'hi'
                      ? `स्टाफ उपस्थिति सहेजें${pendingTeacherCount > 0 ? ` (${pendingTeacherCount})` : ''}`
                      : `Save Staff Attendance${pendingTeacherCount > 0 ? ` (${pendingTeacherCount})` : ''}`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Fast Tap-to-Mark Paint Brush Bar when in Full-Month Register Grid mode */}
          {(subTab === 'register' || subTab === 'teachers') && registerViewStyle === 'MONTH_GRID' && (
            <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-extrabold text-[#0B1D51] mr-1">
                  क्लिक मोड (Click Brush):
                </span>
                {(
                  subTab === 'teachers'
                    ? ([
                        ['CYCLE', '🔄 क्रमशः बदलें (P→A→HD→L→Lt)', 'bg-[#0B1D51] text-white border-[#0B1D51]'],
                        ['PRESENT', '✅ P (उपस्थित)', 'bg-emerald-700 text-white border-emerald-700'],
                        ['ABSENT', '❌ A (अनुपस्थित)', 'bg-[#D90429] text-white border-[#D90429]'],
                        ['HALF_DAY', '🌗 HD (अर्ध दिवस / Half Day)', 'bg-purple-700 text-white border-purple-700'],
                        ['LEAVE', '📘 L (अवकाश)', 'bg-sky-700 text-white border-sky-700'],
                        ['LATE', '⏰ Lt (देरी / Late)', 'bg-amber-600 text-white border-amber-600'],
                        ['CLEAR', '🧹 हटाएं (Clear)', 'bg-slate-700 text-white border-slate-700'],
                      ] as const)
                    : ([
                        ['CYCLE', '🔄 क्रमशः बदलें (P→A→L→Lt)', 'bg-[#0B1D51] text-white border-[#0B1D51]'],
                        ['PRESENT', '✅ P (उपस्थित)', 'bg-emerald-700 text-white border-emerald-700'],
                        ['ABSENT', '❌ A (अनुपस्थित)', 'bg-[#D90429] text-white border-[#D90429]'],
                        ['LEAVE', '📘 L (अवकाश)', 'bg-sky-700 text-white border-sky-700'],
                        ['LATE', '⏰ Lt (देरी)', 'bg-amber-600 text-white border-amber-600'],
                        ['CLEAR', '🧹 हटाएं (Clear)', 'bg-slate-700 text-white border-slate-700'],
                      ] as const)
                ).map(([modeKey, label, activeCls]) => (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => setBrushMode(modeKey)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold cursor-pointer transition-all ${
                      brushMode === modeKey
                        ? activeCls
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-bold text-emerald-800">
                कार्य दिवस: {monthCalendarStats.workingDates.length} · रविवार: {monthCalendarStats.sundaysCount} · अवकाश: {monthCalendarStats.holidaysCount}
              </span>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          SUBTAB 5: SCHOOL HOLIDAY CALENDAR MODULE (अवकाश कैलेंडर)
         ===================================================================== */}
      {subTab === 'holidays' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Add / Edit Holiday Form */}
          <form
            onSubmit={handleAddHoliday}
            className={`lg:col-span-4 bg-white border-2 rounded-2xl p-5 space-y-3.5 shadow-xs ${
              editingHolidayId ? 'border-amber-400 ring-2 ring-amber-100' : 'border-rose-200'
            }`}
          >
            <div className="border-b border-slate-100 pb-2.5 flex items-center justify-between">
              <div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                    editingHolidayId
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-rose-100 text-[#D90429]'
                  }`}
                >
                  {editingHolidayId ? 'Editing Holiday · संपादन मोड' : 'Holiday Master'}
                </span>
                <h2 className="text-sm font-extrabold text-[#0B1D51] mt-1">
                  {editingHolidayId
                    ? 'अवकाश की तारीख/नाम बदलें (Edit School Holiday)'
                    : 'नया विद्यालय अवकाश जोड़ें (Add School Holiday)'}
                </h2>
              </div>
              <Calendar className={`w-5 h-5 ${editingHolidayId ? 'text-amber-600' : 'text-[#D90429]'}`} />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                अवकाश का नाम (हिंदी में / Holiday Title Hindi) *
              </label>
              <input
                required
                value={holTitleHi}
                onChange={(e) => setHolTitleHi(e.target.value)}
                placeholder="जैसे: दीपावली अवकाश / स्थानीय मेला अवकाश"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Holiday Title (English)
              </label>
              <input
                value={holTitleEn}
                onChange={(e) => setHolTitleEn(e.target.value)}
                placeholder="e.g. Diwali Vacation / Local Tehsil Holiday"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  कब से (From Date) *
                </label>
                <input
                  type="date"
                  required
                  value={holFromDate}
                  onChange={(e) => {
                    setHolFromDate(e.target.value);
                    if (holToDate < e.target.value) {
                      setHolToDate(e.target.value);
                    }
                  }}
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  कब तक (To Date) *
                </label>
                <input
                  type="date"
                  required
                  value={holToDate}
                  min={holFromDate}
                  onChange={(e) => setHolToDate(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                अवकाश श्रेणी (Holiday Category)
              </label>
              <select
                value={holCategory}
                onChange={(e) => setHolCategory(e.target.value as HolidayCategory)}
                className="w-full h-9 px-3 text-xs font-bold border border-slate-300 rounded-lg bg-white text-[#0B1D51]"
              >
                <option value="FESTIVAL">त्यौहार अवकाश (Festival Holiday)</option>
                <option value="NATIONAL">राष्ट्रीय पर्व (National Holiday)</option>
                <option value="VACATION">दीर्घकालीन अवकाश (Diwali / Winter / Summer Vacation)</option>
                <option value="LOCAL_ORDER">कलेक्टर / स्थानीय आदेश (Collector / Local Order)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                विवरण / आदेश नोट (Remarks)
              </label>
              <input
                value={holDesc}
                onChange={(e) => setHolDesc(e.target.value)}
                placeholder="म.प्र. शासन / प्राचार्य आदेशानुसार"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className={`flex-1 py-2.5 rounded-xl text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5 shadow-sm ${
                  editingHolidayId
                    ? 'bg-gradient-to-r from-amber-600 to-[#0018A8]'
                    : 'bg-gradient-to-r from-[#D90429] to-[#0018A8]'
                }`}
              >
                {editingHolidayId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>
                  {editingHolidayId
                    ? 'बदलाव सेव करें (Update Holiday)'
                    : 'अवकाश कैलेंडर में जोड़ें (Save Holiday)'}
                </span>
              </button>
              {editingHolidayId && (
                <button
                  type="button"
                  onClick={handleCancelEditHoliday}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold cursor-pointer"
                >
                  रद्द करें
                </button>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={handleLoadDefaultMpHolidays}
                className="w-full py-2 rounded-xl border-2 border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-extrabold cursor-pointer"
              >
                🔄 छूटे हुए म.प्र. शासकीय अवकाश जोड़ें (Load Missing M.P. Holidays)
              </button>
              <button
                type="button"
                onClick={() => setSubTab('auto_generator')}
                className="w-full py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-950 text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Wand2 className="w-3.5 h-3.5 text-indigo-700" />
                <span>⚡ छुट्टियाँ छोड़कर 75%–90% ऑटो उपस्थिति पर जाएं</span>
              </button>
            </div>
          </form>

          {/* Declared Holidays Directory Table */}
          <div className="lg:col-span-8 bg-white border-2 border-blue-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-blue-50 via-white to-rose-50 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-[#0B1D51]">
                  घोषित विद्यालय अवकाश कैलेंडर — Session {activeSession} ({holidays.length} Holidays)
                </h2>
                <p className="text-[11px] text-slate-600">
                  रविवार (Sundays) और नीचे सूचीबद्ध सभी छुट्टियों को ऑटो उपस्थिति (75%–90%) में स्वतः छोड़ दिया जाता है।
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border ${
                    syncStatus === 'syncing' || pendingSyncCount > 0
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : syncStatus === 'error'
                      ? 'bg-rose-50 text-rose-800 border-rose-300'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {syncStatus === 'syncing' || pendingSyncCount > 0
                      ? 'Cloud में सेव हो रहा है...'
                      : syncStatus === 'error'
                      ? 'डिवाइस में सेव (ऑनलाइन होते ही Cloud Sync होगा)'
                      : 'Cloud Database में स्थायी सेव ✓'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowHolidayPrint(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Holiday Calendar</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white text-[11px] uppercase">
                    <th className="py-3 px-3">क्र.</th>
                    <th className="py-3 px-3">अवकाश का नाम (Holiday Name)</th>
                    <th className="py-3 px-3">तारीख (From – To)</th>
                    <th className="py-3 px-3 text-center">दिन (Days)</th>
                    <th className="py-3 px-3">श्रेणी (Category)</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {holidays.map((hol, idx) => {
                    const d1 = new Date(`${hol.fromDate}T00:00:00`);
                    const d2 = new Date(`${(hol.toDate || hol.fromDate)}T00:00:00`);
                    const diffDays =
                      !Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime()) && d2 >= d1
                        ? Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1
                        : 1;
                    return (
                      <tr key={hol.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-extrabold text-[#0B1D51]">
                            {hol.titleHi || hol.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {hol.title} {hol.description ? `· ${hol.description}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#0018A8]">
                          {hol.fromDate === hol.toDate || !hol.toDate
                            ? hol.fromDate
                            : `${hol.fromDate} → ${hol.toDate}`}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-mono font-extrabold text-[11px]">
                            {diffDays} {diffDays === 1 ? 'Day' : 'Days'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                              hol.category === 'NATIONAL'
                                ? 'bg-orange-100 text-orange-900'
                                : hol.category === 'VACATION'
                                ? 'bg-purple-100 text-purple-900'
                                : hol.category === 'LOCAL_ORDER'
                                ? 'bg-blue-100 text-blue-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {hol.category}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditHoliday(hol)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                                editingHolidayId === hol.id
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : 'text-[#0018A8] hover:bg-blue-50'
                              }`}
                              title="Edit Holiday (तारीख/नाम बदलें)"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHoliday(hol.id)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Delete Holiday (हटाएँ)"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUBTAB 6: SMART AUTO 75% - 90% ATTENDANCE GENERATOR (SKIP SUNDAYS & HOLIDAYS)
         ===================================================================== */}
      {subTab === 'auto_generator' && (
        <div className="space-y-5">
          <div className="bg-white border-2 border-indigo-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-900 text-[11px] font-black uppercase">
                  <Sparkles className="w-3.5 h-3.5 text-[#D90429]" />
                  Smart Working-Day Attendance Engine (75% से ऊपर और 90% के अंदर)
                </span>
                <h2 className="text-lg font-extrabold text-[#0B1D51] mt-1">
                  ⚡ सोमवार–शनिवार (Saturday सहित) — केवल रविवार एवं अवकाश छोड़कर 75%–90% ऑटो उपस्थिति जनरेटर
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  यह टूल <strong>शनिवार (Saturday) को भी कार्य दिवस में शामिल</strong> करता है और केवल रविवार (Sunday) एवं घोषित छुट्टियों (Holidays) को छोड़कर प्रत्येक बच्चे की उपस्थिति 75% से 90% के बीच सेट करता है।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('holidays')}
                className="px-3.5 py-2 rounded-xl border-2 border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-900 text-xs font-extrabold cursor-pointer"
              >
                📅 छुट्टियाँ देखें / जोड़ें ({holidays.length} Holidays)
              </button>
            </div>

            {/* Quick Date Range Preset Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-slate-700">त्वरित अवधि चुनें (Quick Presets):</span>
              <button
                type="button"
                onClick={() => setAutoPresetMonth(todayIso().slice(0, 7))}
                className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#0018A8] cursor-pointer"
              >
                इस महीने (Current Month)
              </button>
              <button
                type="button"
                onClick={setAutoPreviousMonth}
                className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold text-indigo-900 cursor-pointer"
              >
                पिछला महीना (Previous Month)
              </button>
              <button
                type="button"
                onClick={() => {
                  const endIso = todayIso();
                  const startObj = new Date(`${endIso}T00:00:00`);
                  startObj.setDate(startObj.getDate() - 34);
                  setAutoFromDate(formatLocalDateIso(startObj));
                  setAutoToDate(endIso);
                  setAutoErrorMsg(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-emerald-900 cursor-pointer"
              >
                पिछले 35 दिन (~30 कार्य दिवस)
              </button>
              <button
                type="button"
                onClick={() => {
                  const endIso = todayIso();
                  const startObj = new Date(`${endIso}T00:00:00`);
                  startObj.setDate(startObj.getDate() - 59);
                  setAutoFromDate(formatLocalDateIso(startObj));
                  setAutoToDate(endIso);
                  setAutoErrorMsg(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-xs font-bold text-purple-900 cursor-pointer"
              >
                पिछले 60 दिन (~51 कार्य दिवस)
              </button>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-xs font-bold text-slate-700">
                <span>कोई भी माह:</span>
                <input
                  type="month"
                  value={autoToDate.slice(0, 7)}
                  onChange={(e) => {
                    if (e.target.value) setAutoPresetMonth(e.target.value);
                  }}
                  className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-xs font-mono text-[#0B1D51]"
                />
              </label>
            </div>

            {/* Controls Grid */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="block text-xs font-extrabold text-[#0B1D51] mb-1">
                  कब से (Start Date)
                </label>
                <input
                  type="date"
                  value={autoFromDate}
                  onChange={(e) => {
                    const nextFrom = e.target.value;
                    setAutoFromDate(nextFrom);
                    if (nextFrom && autoToDate && nextFrom > autoToDate) {
                      setAutoToDate(nextFrom);
                    }
                    setAutoErrorMsg(null);
                  }}
                  className="w-full h-10 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#0B1D51] mb-1">
                  कब तक (End Date)
                </label>
                <input
                  type="date"
                  value={autoToDate}
                  min={autoFromDate}
                  onChange={(e) => {
                    setAutoToDate(e.target.value);
                    setAutoErrorMsg(null);
                  }}
                  className="w-full h-10 px-3 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#0B1D51] mb-1">
                  किन छात्रों के लिए (Target Students)
                </label>
                <select
                  value={autoScope}
                  onChange={(e) => {
                    setAutoScope(e.target.value as 'ALL_STUDENTS' | 'SELECTED_CLASS');
                    setAutoErrorMsg(null);
                  }}
                  className="w-full h-10 px-3 text-xs font-bold border border-slate-300 rounded-lg bg-white text-[#0B1D51]"
                >
                  <option value="ALL_STUDENTS">
                    सभी कक्षाओं के सभी छात्र ({activeStudentsAll.length} Students)
                  </option>
                  <option value="SELECTED_CLASS">
                    किसी एक कक्षा के छात्र चुनें (Select Class)
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#0B1D51] mb-1">
                  न्यूनतम % (75%–90%)
                </label>
                <input
                  type="number"
                  min={75}
                  max={90}
                  value={autoMinPct}
                  onChange={(e) => setAutoMinPct(Number(e.target.value))}
                  className="w-full h-10 px-3 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white text-emerald-800"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#0B1D51] mb-1">
                  अधिकतम % (75%–90%)
                </label>
                <input
                  type="number"
                  min={75}
                  max={90}
                  value={autoMaxPct}
                  onChange={(e) => setAutoMaxPct(Number(e.target.value))}
                  className="w-full h-10 px-3 text-xs font-mono font-bold border border-slate-300 rounded-lg bg-white text-[#0018A8]"
                />
              </div>

              {autoScope === 'SELECTED_CLASS' && (
                <div className="md:col-span-5 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200">
                  <div>
                    <label className="block text-xs font-extrabold text-indigo-900 mb-1">
                      कक्षा चुनें (Class)
                    </label>
                    <select
                      value={autoTargetClass}
                      onChange={(e) => {
                        setAutoTargetClass(e.target.value);
                        setAutoErrorMsg(null);
                      }}
                      className="w-full h-10 px-3 text-xs font-bold border border-indigo-300 rounded-lg bg-white text-[#0B1D51]"
                    >
                      {coreDirectory.classes.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-indigo-900 mb-1">
                      सेक्शन चुनें (Section)
                    </label>
                    <select
                      value={autoTargetSection}
                      onChange={(e) => {
                        setAutoTargetSection(e.target.value);
                        setAutoErrorMsg(null);
                      }}
                      className="w-full h-10 px-3 text-xs font-bold border border-indigo-300 rounded-lg bg-white text-[#0B1D51]"
                    >
                      <option value="ALL">सभी सेक्शन (All Sections)</option>
                      {coreDirectory.sections.map((sec) => (
                        <option key={sec.id} value={sec.name}>
                          Section {sec.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <div className="w-full h-10 px-3 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-between text-xs font-extrabold text-indigo-950">
                      <span>चुने गए छात्र:</span>
                      <span className="font-mono text-sm text-[#0018A8]">
                        {autoTargetStudents.length} Students
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Working Days Breakdown Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-300 text-center">
                <div className="text-[11px] font-bold text-slate-600">कुल कैलेंडर दिन (Total Days)</div>
                <div className="text-2xl font-black font-mono text-slate-900 mt-0.5">
                  {autoRangePreview.totalCalendarDays}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-300 text-center">
                <div className="text-[11px] font-bold text-indigo-900">शनिवार शामिल (Saturdays Included)</div>
                <div className="text-2xl font-black font-mono text-[#0018A8] mt-0.5">
                  +{autoRangePreview.saturdaysCount}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-center">
                <div className="text-[11px] font-bold text-rose-800">रविवार अवकाश (Sundays Skipped)</div>
                <div className="text-2xl font-black font-mono text-[#D90429] mt-0.5">
                  -{autoRangePreview.sundaysCount}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-center">
                <div className="text-[11px] font-bold text-amber-900">त्यौहार/शासकीय अवकाश (Holidays Skipped)</div>
                <div className="text-2xl font-black font-mono text-amber-800 mt-0.5">
                  -{autoRangePreview.holidaysCount}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-center col-span-2 sm:col-span-1">
                <div className="text-[11px] font-extrabold text-emerald-900">
                  शुद्ध कार्य दिवस (Mon–Sat Working)
                </div>
                <div className="text-2xl font-black font-mono text-emerald-700 mt-0.5">
                  {autoRangePreview.workingDates.length}
                </div>
              </div>
            </div>

            {/* Skipped Off-Days Chips Preview */}
            {autoRangePreview.offDaysList.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                <div className="text-xs font-extrabold text-amber-950">
                  🚫 इस अवधि में छोड़े जाने वाले रविवार एवं विद्यालय अवकाश ({autoRangePreview.offDaysList.length} दिन):
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {autoRangePreview.offDaysList.map((off) => (
                    <span
                      key={off.date}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                        off.type === 'SUNDAY'
                          ? 'bg-rose-100/80 text-rose-900 border-rose-200'
                          : 'bg-amber-100 text-amber-950 border-amber-300'
                      }`}
                    >
                      {off.date}: {off.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Inline Error Alert if any */}
            {autoErrorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border-2 border-rose-300 text-xs font-extrabold text-rose-900 flex items-center justify-between gap-2">
                <span>{autoErrorMsg}</span>
                <button
                  type="button"
                  onClick={() => setAutoErrorMsg(null)}
                  className="px-2 py-0.5 rounded bg-rose-200 text-rose-950 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Action Buttons */}
            {(() => {
              const W = autoRangePreview.workingDates.length;
              const clampedMin = Math.max(75, Math.min(90, Number(autoMinPct) || 76));
              const clampedMax = Math.max(clampedMin, Math.min(90, Number(autoMaxPct) || 89));
              let estMinP = W > 0 ? Math.ceil((W * clampedMin) / 100) : 0;
              let estMaxP = W > 0 ? Math.floor((W * clampedMax) / 100) : 0;
              if (W > 0 && estMinP > estMaxP) {
                const mid = Math.max(1, Math.min(W, Math.round((W * ((clampedMin + clampedMax) / 2)) / 100)));
                estMinP = mid;
                estMaxP = mid;
              }
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="text-xs font-bold text-slate-600">
                    प्रत्येक छात्र की उपस्थिति <strong>{W} कार्य दिवसों</strong> में से{' '}
                    <strong className="text-emerald-700">
                      {estMinP === estMaxP ? `${estMinP} दिन` : `${estMinP} से ${estMaxP} दिन`} PRESENT
                    </strong>{' '}
                    (लक्ष्य: {clampedMin}%–{clampedMax}%) दर्ज की जाएगी।
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRunAutoAttendance()}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#D90429] via-[#9333EA] to-[#0018A8] text-white text-sm font-black cursor-pointer shadow-md hover:opacity-95"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>
                      ⚡ अभी 75%–90% ऑटो उपस्थिति जनरेट व सेव करें ({autoTargetStudents.length} Students)
                    </span>
                  </button>
                </div>
              );
            })()}

            {/* Live Verification Result Box right below button */}
            {autoLastResult && (
              <div className="mt-4 p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-black text-emerald-950">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>
                        ऑटो उपस्थिति सफलतापूर्वक सेव हो गई! ({autoLastResult.fromDate} से {autoLastResult.toDate})
                      </span>
                    </div>
                    <p className="text-xs font-bold text-emerald-900 mt-0.5">
                      {autoLastResult.scopeLabel} · {autoLastResult.workingDaysCount} कार्य दिवस ({autoLastResult.saturdaysIncluded} शनिवार शामिल) ·{' '}
                      {autoLastResult.recordsGenerated.toLocaleString('en-IN')} रिकॉर्ड्स सेव · रविवार छोड़े:{' '}
                      {autoLastResult.sundaysSkipped}, छुट्टियाँ छोड़ीं: {autoLastResult.holidaysSkipped} · समय:{' '}
                      {autoLastResult.generatedAt}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSubTab('register')}
                      className="px-3.5 py-2 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      📋 क्लास रजिस्टर में देखें ({autoLastResult.toDate.slice(0, 7)})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMonthlyReportEntity('STUDENT');
                        setSubTab('monthly');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#0018A8] hover:bg-[#0B1D51] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      📊 मासिक रिपोर्ट देखें
                    </button>
                  </div>
                </div>

                {autoLastResult.studentSummaries.length > 0 && (
                  <div className="bg-white rounded-xl border border-emerald-200 overflow-hidden">
                    <div className="px-3 py-1.5 bg-emerald-100/70 text-[11px] font-extrabold text-emerald-950 flex items-center justify-between">
                      <span>लाइव सत्यापन सैंपल (Generated Attendance Verification Preview)</span>
                      <span>
                        Showing {Math.min(8, autoLastResult.studentSummaries.length)} of{' '}
                        {autoLastResult.studentSummaries.length} Students
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px]">
                            <th className="text-left px-3 py-1.5 font-bold">छात्र का नाम (Student)</th>
                            <th className="text-left px-3 py-1.5 font-bold">कक्षा</th>
                            <th className="text-center px-3 py-1.5 font-bold">उपस्थित / कार्य दिवस</th>
                            <th className="text-center px-3 py-1.5 font-bold">प्रतिशत (%)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {autoLastResult.studentSummaries.slice(0, 8).map((row) => (
                            <tr key={row.studentId} className="hover:bg-emerald-50/40">
                              <td className="px-3 py-1.5 font-bold text-slate-900">{row.studentName}</td>
                              <td className="px-3 py-1.5 text-slate-600">{row.className}</td>
                              <td className="px-3 py-1.5 text-center font-mono font-bold text-slate-800">
                                {row.presentDays} / {row.workingDays}
                              </td>
                              <td className="px-3 py-1.5 text-center">
                                <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-mono font-black">
                                  {row.percentage}%
                                </span>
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
          </div>
        </div>
      )}

      {/* SubTab 1: Student Attendance Register (Full-Month Day-by-Day 1–31 + Single Day) */}
      {subTab === 'register' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          {classStudents.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No students enrolled in {selectedClass} - Section {selectedSection}.
            </div>
          ) : (
            <>
              {registerViewStyle === 'MONTH_GRID' ? (
                <div className="p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-600">
                      कक्षा <strong className="text-[#0B1D51]">{selectedClass} - {selectedSection}</strong> · माह{' '}
                      <strong className="text-[#0018A8]">{selectedMonthLabel.hi} ({selectedMonthLabel.en})</strong> · किसी भी तारीख के बॉक्स पर क्लिक कर मैन्युअल रजिस्टर की तरह उपस्थिति लगाएं।
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleDownloadStudentRegisterExcel}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-extrabold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Excel डाउनलोड</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handlePrintRegisterElement(
                            printableStudentRegisterRef.current,
                            `Student_Attendance_Register_${selectedClass}_${selectedMonth}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>प्रिंट (A4 Landscape)</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingPdf}
                        onClick={() =>
                          handleSaveRegisterPdf(
                            printableStudentRegisterRef.current,
                            `Student_Attendance_Register_${selectedClass}_${selectedMonth}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>{downloadingPdf ? '...' : 'PDF डाउनलोड'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingPdf}
                        onClick={() =>
                          handleSaveRegisterJpeg(
                            printableStudentRegisterRef.current,
                            `Student_Attendance_Register_${selectedClass}_${selectedMonth}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>HD JPEG</span>
                      </button>
                    </div>
                  </div>

                  <div ref={printableStudentRegisterRef} className="bg-white">
                    <MonthlyAttendanceRegisterTable
                      mode="STUDENT"
                      month={selectedMonth}
                      holidays={holidays}
                      rows={studentRegisterRows}
                      recordsMap={studentMonthRecordsMap}
                      draftsMap={studentDrafts}
                      interactive
                      activeDate={selectedDate}
                      brushMode={brushMode}
                      onCellClick={handleStudentGridCellClick}
                      onMarkColumnAllPresent={(iso) => stageAllStudentsPresent(iso)}
                      onSelectDateColumn={(iso) => setSelectedDate(iso)}
                      titleText={`छात्र मासिक उपस्थिति रजिस्टर — ${selectedClass} (${selectedSection}) · ${selectedMonthLabel.hi}`}
                      subtitleText="नीले बॉर्डर वाली तारीख वर्तमान चुनी हुई तारीख है · किसी भी दिन के ऊपर ✓P दबाकर पूरी कक्षा को एक साथ Present करें"
                    />
                  </div>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-4">Roll No</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Admission No</th>
                      <th className="py-3 px-4 text-right">Attendance Status ({selectedDate})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {classStudents.map((s) => {
                      const dKey = `${s.id}__${selectedDate}`;
                      const isDraftModified = Object.prototype.hasOwnProperty.call(studentDrafts, dKey);
                      const rawDraft = studentDrafts[dKey];
                      const status = isDraftModified
                        ? rawDraft === 'CLEAR'
                          ? undefined
                          : rawDraft
                        : studentStatusMap.get(s.id);
                      return (
                        <tr
                          key={s.id}
                          className={isDraftModified ? 'bg-amber-50/70' : 'hover:bg-slate-50/60'}
                        >
                          <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-semibold">
                            {s.rollNo || '—'}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-900">
                            <div>
                              {s.firstName} {s.lastName}
                              {isDraftModified && (
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-extrabold">
                                  {lang === 'hi' ? 'असहेजा (Unsaved)' : 'Unsaved'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-normal text-slate-600 mt-0.5">
                              पिता (F): <span className="font-semibold text-slate-800">{s.fatherName || '—'}</span>
                              {getStudentAddressLabel(s) && (
                                <span className="text-slate-500">
                                  {' '}· 📍 {getStudentAddressLabel(s)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-500">{s.admissionNo}</td>
                          <td className="py-2.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {(
                                [
                                  ['PRESENT', t(lang, 'present'), 'bg-emerald-700 text-white border-emerald-700'],
                                  ['ABSENT', t(lang, 'absent'), 'bg-red-600 text-white border-red-600'],
                                  ['LATE', t(lang, 'late'), 'bg-amber-600 text-white border-amber-600'],
                                  ['LEAVE', t(lang, 'leave'), 'bg-sky-700 text-white border-sky-700'],
                                ] as const
                              ).map(([st, lbl, activeCls]) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => stageStudentAttendance(s.id, st, selectedDate)}
                                  className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                                    status === st
                                      ? activeCls
                                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  {lbl}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {/* Bottom Sticky Save Bar for Student Attendance */}
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-700">
                  {pendingStudentCount > 0
                    ? lang === 'hi'
                      ? `⚠️ ${pendingStudentCount} उपस्थिति प्रविष्टियाँ बदली गई हैं — सेव करने के लिए "उपस्थिति सहेजें (Save Changes)" बटन दबाएं।`
                      : `⚠️ ${pendingStudentCount} student attendance changes staged — click "Save Attendance Changes" to confirm.`
                    : lang === 'hi'
                    ? 'रजिस्टर में किसी भी तारीख पर उपस्थिति दर्ज करने के बाद यहाँ से सहेजें (Save Changes)।'
                    : 'Mark any dates in the register above, then click Save Changes here.'}
                </span>
                <div className="flex items-center gap-2">
                  {pendingStudentCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setStudentDrafts({})}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      {lang === 'hi' ? 'रद्द करें (Cancel)' : 'Discard Changes'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveStudentAttendanceChanges}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {lang === 'hi'
                        ? `उपस्थिति सहेजें (Save Changes${pendingStudentCount > 0 ? ` • ${pendingStudentCount}` : ''})`
                        : `Save Attendance Changes${pendingStudentCount > 0 ? ` (${pendingStudentCount})` : ''}`}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SubTab 2: QR Scanner & Search Check-in */}
      {subTab === 'qr' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#0F2744]" />
                <span>QR Token / USB Scanner Check-in</span>
              </h2>
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCameraScanner}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Open Camera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-medium text-red-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Stop Camera</span>
                </button>
              )}
            </div>

            {cameraActive && (
              <div className="rounded-lg overflow-hidden border border-slate-200 bg-black aspect-video">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleQrTokenSubmit(qrInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Scan QR token or enter Admission No..."
                className="flex-1 h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F2744]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Check In
              </button>
            </form>

            {qrMessage && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800">
                {qrMessage}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              Recent QR / Daily Check-ins ({selectedDate})
            </h2>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {academicOps.studentAttendance
                .filter((a) => a.date === selectedDate)
                .slice(0, 20)
                .map((a) => {
                  const st = studentsData.students.find((s) => s.id === a.studentId);
                  return (
                    <div key={a.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {st ? `${st.firstName} ${st.lastName}` : a.studentId}
                        </p>
                        <p className="text-slate-500">
                          {a.className}-{a.section}
                          {st?.fatherName ? ` · पिता: ${st.fatherName}` : ''}
                          {st && getStudentAddressLabel(st) ? ` · 📍 ${getStudentAddressLabel(st)}` : ''}
                          {' '}· {a.method || 'REGISTER'}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-semibold text-emerald-700">{a.status}</span>
                        <div className="text-slate-400">{a.markedAt}</div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 3: Teacher / Staff Attendance Register (Full-Month 1–31 + Single Day) */}
      {subTab === 'teachers' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          {coreDirectory.teachers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <Users className="w-6 h-6 text-slate-400" />
              <span>No faculty added yet. Add teachers in Faculty &amp; Staff module.</span>
            </div>
          ) : (
            <>
              {registerViewStyle === 'MONTH_GRID' ? (
                <div className="p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-600">
                      स्टाफ / शिक्षक उपस्थिति रजिस्टर · माह{' '}
                      <strong className="text-[#0018A8]">{selectedMonthLabel.hi} ({selectedMonthLabel.en})</strong> · किसी भी तारीख के बॉक्स पर क्लिक कर उपस्थिति लगाएं।
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleDownloadStaffRegisterExcel}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-extrabold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>स्टाफ Excel डाउनलोड</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handlePrintRegisterElement(
                            printableStaffRegisterRef.current,
                            `Staff_Attendance_Register_${selectedMonth}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>स्टाफ प्रिंट (Landscape)</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingPdf}
                        onClick={() =>
                          handleSaveRegisterPdf(
                            printableStaffRegisterRef.current,
                            `Staff_Attendance_Register_${selectedMonth}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>{downloadingPdf ? '...' : 'स्टाफ PDF डाउनलोड'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingPdf}
                        onClick={() =>
                          handleSaveRegisterJpeg(
                            printableStaffRegisterRef.current,
                            `Staff_Attendance_Register_${selectedMonth}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>HD JPEG</span>
                      </button>
                    </div>
                  </div>

                  {focusedTeacherCell &&
                    (() => {
                      const focusedTch = coreDirectory.teachers.find(
                        (t) => t.id === focusedTeacherCell.teacherId
                      );
                      if (!focusedTch) return null;
                      const fKey = `${focusedTch.id}__${focusedTeacherCell.isoDate}`;
                      const fDraftStatus = Object.prototype.hasOwnProperty.call(teacherDrafts, fKey)
                        ? teacherDrafts[fKey]
                        : teacherMonthRecordsMap.get(fKey);
                      const leaveAppReason = getTeacherLeaveReason(
                        focusedTch.id,
                        focusedTch.name,
                        focusedTeacherCell.isoDate
                      );
                      const currentReasonVal = Object.prototype.hasOwnProperty.call(
                        teacherReasonDrafts,
                        fKey
                      )
                        ? teacherReasonDrafts[fKey]
                        : teacherMonthReasonMap.get(fKey) || leaveAppReason;
                      return (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center gap-2.5 text-xs no-print">
                          <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-[#0B1D51]">
                            <span>📝 कारण / रिमार्क (Edit Reason):</span>
                            <span className="px-2 py-0.5 rounded bg-white border border-amber-300">
                              {focusedTch.name}
                            </span>
                            <span className="font-mono text-amber-900">
                              {focusedTeacherCell.isoDate}
                            </span>
                            {fDraftStatus && fDraftStatus !== 'CLEAR' && (
                              <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-white text-[10px]">
                                {fDraftStatus === 'HALF_DAY' ? 'HALF DAY' : fDraftStatus}
                              </span>
                            )}
                          </div>
                          <input
                            type="text"
                            value={currentReasonVal}
                            onChange={(e) =>
                              stageTeacherReason(
                                focusedTch.id,
                                e.target.value,
                                focusedTeacherCell.isoDate
                              )
                            }
                            placeholder="अनुपस्थिति / अवकाश / अर्ध दिवस का कारण लिखें (जैसे: बुखार, पारिवारिक कार्य)..."
                            className="flex-1 min-w-[240px] px-3 py-1.5 rounded-lg border border-amber-400 bg-white text-slate-900 text-xs font-medium"
                          />
                          {leaveAppReason && currentReasonVal !== leaveAppReason && (
                            <button
                              type="button"
                              onClick={() =>
                                stageTeacherReason(
                                  focusedTch.id,
                                  leaveAppReason,
                                  focusedTeacherCell.isoDate
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-[11px] cursor-pointer"
                              title="Leave Application से कारण भरें"
                            >
                              आवेदन कारण भरें
                            </button>
                          )}
                        </div>
                      );
                    })()}

                  <div ref={printableStaffRegisterRef} className="bg-white">
                    <MonthlyAttendanceRegisterTable
                      mode="STAFF"
                      month={selectedMonth}
                      holidays={holidays}
                      rows={staffRegisterRows}
                      recordsMap={teacherMonthRecordsMap}
                      draftsMap={teacherDrafts}
                      interactive
                      activeDate={selectedDate}
                      brushMode={brushMode}
                      onCellClick={handleTeacherGridCellClick}
                      onMarkColumnAllPresent={(iso) => stageAllTeachersPresent(iso)}
                      onSelectDateColumn={(iso) => setSelectedDate(iso)}
                      titleText={`शिक्षक एवं स्टाफ मासिक उपस्थिति रजिस्टर — ${selectedMonthLabel.hi} (${selectedMonthLabel.en})`}
                      subtitleText="किसी भी दिन के बॉक्स पर क्लिक कर P / A / HD / L / Lt दर्ज करें · ✓P दबाकर पूरे स्टाफ को एक साथ Present करें"
                    />
                  </div>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-4">Faculty Name</th>
                      <th className="py-3 px-4">Designation</th>
                      <th className="py-3 px-4">Status ({selectedDate})</th>
                      <th className="py-3 px-4">
                        {lang === 'hi'
                          ? 'अनुपस्थिति / अवकाश कारण (Editable Reason)'
                          : 'Absent / Leave Reason (Editable)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {coreDirectory.teachers.map((tch) => {
                      const dKey = `${tch.id}__${selectedDate}`;
                      const isDraftModified =
                        Object.prototype.hasOwnProperty.call(teacherDrafts, dKey) ||
                        Object.prototype.hasOwnProperty.call(teacherReasonDrafts, dKey);
                      const rawDraft = teacherDrafts[dKey];
                      const st = Object.prototype.hasOwnProperty.call(teacherDrafts, dKey)
                        ? rawDraft === 'CLEAR'
                          ? undefined
                          : rawDraft
                        : teacherStatusMap.get(tch.id);
                      const leaveAppReason = getTeacherLeaveReason(tch.id, tch.name, selectedDate);
                      const savedReason = teacherMonthReasonMap.get(dKey) || '';
                      const reasonInputValue = Object.prototype.hasOwnProperty.call(
                        teacherReasonDrafts,
                        dKey
                      )
                        ? teacherReasonDrafts[dKey]
                        : savedReason || leaveAppReason;
                      const needsReasonHighlight =
                        st === 'ABSENT' || st === 'LEAVE' || st === 'HALF_DAY' || st === 'LATE';
                      return (
                        <tr
                          key={tch.id}
                          className={isDraftModified ? 'bg-amber-50/70' : 'hover:bg-slate-50/60'}
                        >
                          <td className="py-2.5 px-4 font-semibold text-slate-900">
                            <div>
                              {tch.name}
                              {isDraftModified && (
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-extrabold">
                                  {lang === 'hi' ? 'असहेजा (Unsaved)' : 'Unsaved'}
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">{tch.phone}</div>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600">
                            {tch.designation || 'Teacher'}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                              {(
                                [
                                  ['PRESENT', lang === 'hi' ? 'उपस्थित (P)' : 'Present', 'bg-emerald-700 text-white border-emerald-700'],
                                  ['ABSENT', lang === 'hi' ? 'अनुपस्थित (A)' : 'Absent', 'bg-[#D90429] text-white border-[#D90429]'],
                                  ['HALF_DAY', lang === 'hi' ? 'अर्ध दिवस (HD)' : 'Half Day', 'bg-purple-700 text-white border-purple-700'],
                                  ['LATE', lang === 'hi' ? 'देरी (Lt)' : 'Late', 'bg-amber-600 text-white border-amber-600'],
                                  ['LEAVE', lang === 'hi' ? 'अवकाश (L)' : 'Leave', 'bg-sky-700 text-white border-sky-700'],
                                ] as const
                              ).map(([status, label, activeCls]) => (
                                <button
                                  key={status}
                                  type="button"
                                  onClick={() => stageTeacherAttendance(tch.id, status, selectedDate)}
                                  className={`px-2.5 py-1 rounded-md border text-xs font-bold cursor-pointer transition-all ${
                                    st === status
                                      ? activeCls
                                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 min-w-[230px]">
                            <input
                              type="text"
                              value={reasonInputValue}
                              onChange={(e) =>
                                stageTeacherReason(tch.id, e.target.value, selectedDate)
                              }
                              placeholder={
                                needsReasonHighlight
                                  ? 'कारण लिखें (जैसे: बुखार, छुट्टी आवेदन)...'
                                  : 'वैकल्पिक रिमार्क (Optional note)'
                              }
                              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs ${
                                needsReasonHighlight
                                  ? 'border-rose-300 bg-rose-50/40 text-slate-900 font-semibold focus:border-rose-500'
                                  : 'border-slate-200 bg-white text-slate-700'
                              }`}
                            />
                            {leaveAppReason && (
                              <div className="mt-1 text-[10px] font-semibold text-sky-800 truncate max-w-[260px]" title={`Leave Application: ${leaveAppReason}`}>
                                📄 आवेदन कारण: {leaveAppReason}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {/* Bottom Sticky Save Bar for Teacher Attendance */}
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-700">
                  {pendingTeacherCount > 0
                    ? lang === 'hi'
                      ? `⚠️ ${pendingTeacherCount} स्टाफ उपस्थिति प्रविष्टियाँ बदली गई हैं — सेव करने के लिए "शिक्षक उपस्थिति सहेजें (Save Changes)" बटन दबाएं।`
                      : `⚠️ ${pendingTeacherCount} staff attendance changes staged — click "Save Staff Attendance" to confirm.`
                    : lang === 'hi'
                    ? 'स्टाफ रजिस्टर में उपस्थिति दर्ज करने के बाद यहाँ से सहेजें (Save Changes)।'
                    : 'Mark staff attendance above, then click Save Changes here.'}
                </span>
                <div className="flex items-center gap-2">
                  {pendingTeacherCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherDrafts({});
                        setTeacherReasonDrafts({});
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      {lang === 'hi' ? 'रद्द करें (Cancel)' : 'Discard Changes'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveTeacherAttendanceChanges}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {lang === 'hi'
                        ? `शिक्षक उपस्थिति सहेजें (Save Changes${pendingTeacherCount > 0 ? ` • ${pendingTeacherCount}` : ''})`
                        : `Save Staff Attendance${pendingTeacherCount > 0 ? ` (${pendingTeacherCount})` : ''}`}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SubTab 4: Monthly Report (Full Day-by-Day 1–31 Register for BOTH Students & Staff + Excel/PDF/Print) */}
      {subTab === 'monthly' && (
        <div className="bg-white border-2 border-purple-200 rounded-xl overflow-hidden space-y-3 shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-purple-50 via-white to-blue-50 flex flex-wrap items-center justify-between gap-3">
            {/* Switcher: Students Register vs Staff Register */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-300 rounded-xl">
                <button
                  type="button"
                  onClick={() => setMonthlyReportEntity('STUDENT')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                    monthlyReportEntity === 'STUDENT'
                      ? 'bg-[#0018A8] text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  🎓 छात्र मासिक रजिस्टर (Students)
                </button>
                {!isTeacherUser && (
                  <button
                    type="button"
                    onClick={() => setMonthlyReportEntity('STAFF')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                      monthlyReportEntity === 'STAFF'
                        ? 'bg-[#D90429] text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    👨‍🏫 स्टाफ / शिक्षक मासिक रजिस्टर (Staff)
                  </button>
                )}
              </div>

              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-extrabold">
                कार्य दिवस: {monthCalendarStats.workingDates.length} · रविवार: {monthCalendarStats.sundaysCount} · अवकाश: {monthCalendarStats.holidaysCount}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {monthlyReportEntity === 'STUDENT' && (
                <button
                  type="button"
                  onClick={() => {
                    setAutoPresetMonth(selectedMonth);
                    setSubTab('auto_generator');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-indigo-700 to-[#D90429] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>⚡ ऑटो 75%–90% भरें</span>
                </button>
              )}
              <button
                type="button"
                onClick={
                  monthlyReportEntity === 'STUDENT'
                    ? handleDownloadStudentRegisterExcel
                    : handleDownloadStaffRegisterExcel
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {monthlyReportEntity === 'STUDENT' ? 'छात्र Excel डाउनलोड' : 'स्टाफ Excel डाउनलोड'}
                </span>
              </button>
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={() =>
                  handleSaveRegisterPdf(
                    printableMonthlyRef.current,
                    monthlyReportEntity === 'STUDENT'
                      ? `Student_Monthly_Register_${selectedClass}_${selectedMonth}`
                      : `Staff_Monthly_Register_${selectedMonth}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer shadow-xs disabled:opacity-60"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>{downloadingPdf ? 'तैयार हो रहा है...' : 'PDF डाउनलोड (A4 Landscape)'}</span>
              </button>
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={() =>
                  handleSaveRegisterJpeg(
                    printableMonthlyRef.current,
                    monthlyReportEntity === 'STUDENT'
                      ? `Student_Monthly_Register_${selectedClass}_${selectedMonth}`
                      : `Staff_Monthly_Register_${selectedMonth}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer shadow-xs disabled:opacity-60"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>HD JPEG डाउनलोड</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handlePrintRegisterElement(
                    printableMonthlyRef.current,
                    monthlyReportEntity === 'STUDENT'
                      ? `Student_Monthly_Register_${selectedClass}_${selectedMonth}`
                      : `Staff_Monthly_Register_${selectedMonth}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F2744] hover:bg-slate-900 text-white text-xs font-extrabold cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>प्रिंट करें (Print Register)</span>
              </button>
            </div>
          </div>

          {/* Printable Official Register Container */}
          <div ref={printableMonthlyRef} className="p-4 bg-white space-y-3">
            <div className="flex flex-col items-center justify-center gap-1 border-b-2 border-[#0B1D51] pb-2.5">
              <div className="w-full flex items-center justify-center gap-3">
                <img
                  src={schoolLogo}
                  alt="School Crest"
                  className="w-12 h-12 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0"
                />
                <div className="text-center">
                  <h2 className="text-base sm:text-lg font-black text-[#0B1D51] uppercase tracking-tight">
                    {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                  </h2>
                  <p className="text-[11px] font-bold text-slate-600">
                    Nagora, Tehsil Badnawar, Dist. Dhar (M.P.) · Session {activeSession}
                  </p>
                  <p className="text-xs font-extrabold text-[#D90429]">
                    {monthlyReportEntity === 'STUDENT'
                      ? `मासिक छात्र उपस्थिति रजिस्टर (STUDENT ATTENDANCE REGISTER) — ${selectedClass} (${selectedSection}) · ${selectedMonthLabel.hi} (${selectedMonthLabel.en})`
                      : `मासिक शिक्षक एवं स्टाफ उपस्थिति रजिस्टर (STAFF ATTENDANCE REGISTER) · ${selectedMonthLabel.hi} (${selectedMonthLabel.en})`}
                  </p>
                </div>
              </div>
            </div>

            <MonthlyAttendanceRegisterTable
              mode={monthlyReportEntity}
              month={selectedMonth}
              holidays={holidays}
              rows={monthlyReportEntity === 'STUDENT' ? studentRegisterRows : staffRegisterRows}
              recordsMap={
                monthlyReportEntity === 'STUDENT' ? studentMonthRecordsMap : teacherMonthRecordsMap
              }
              titleText={
                monthlyReportEntity === 'STUDENT'
                  ? `कक्षा ${selectedClass} - ${selectedSection} (${studentRegisterRows.length} छात्र)`
                  : `कुल शिक्षक / स्टाफ (${staffRegisterRows.length} सदस्य)`
              }
              subtitleText={`कुल कार्य दिवस: ${monthCalendarStats.workingDates.length} · रविवार: ${monthCalendarStats.sundaysCount} · घोषित अवकाश: ${monthCalendarStats.holidaysCount}`}
            />

            <div className="pt-6 flex items-end justify-between text-[11px] text-slate-700 font-bold">
              <div>
                <p>कक्षा शिक्षक / प्रभारी हस्ताक्षर</p>
                <p className="text-[10px] text-slate-500">(Class Teacher / Incharge Sign)</p>
              </div>
              <div className="text-right">
                <p className="text-[#0B1D51] font-extrabold">प्राचार्य हस्ताक्षर एवं पदमुद्रा</p>
                <p className="text-[10px] text-[#D90429]">(Principal Signature &amp; Seal)</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {showMonthlyPrint && (
        <PrintModal
          title={
            monthlyReportEntity === 'STUDENT'
              ? `Monthly Student Attendance Register (${selectedClass}-${selectedSection} · ${selectedMonth})`
              : `Monthly Staff Attendance Register (${selectedMonth})`
          }
          onClose={() => setShowMonthlyPrint(false)}
        >
          <div className="relative overflow-hidden bg-white p-4 border-2 border-[#0B1D51] rounded-xl space-y-3">
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
              <img src={schoolLogo} alt="" className="w-64 h-64 rounded-full object-contain opacity-[0.07]" />
            </div>
            <div className="relative z-10 flex flex-col items-center justify-center gap-1.5 border-b-2 border-[#0B1D51] pb-2.5">
              <div className="w-full flex items-center justify-center gap-3">
                <img
                  src={schoolLogo}
                  alt="School Crest"
                  className="w-14 h-14 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0"
                />
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt="Madani Memorial Public School"
                  className="h-16 sm:h-20 w-[82%] max-w-[600px] object-fill"
                />
              </div>
              <p className="text-xs font-extrabold text-[#0018A8] text-center">
                {monthlyReportEntity === 'STUDENT'
                  ? `Monthly Attendance Register · ${selectedClass} - ${selectedSection} · ${selectedMonthLabel.en} (Working Days: ${monthCalendarStats.workingDates.length})`
                  : `Monthly Staff Attendance Register · ${selectedMonthLabel.en} (Working Days: ${monthCalendarStats.workingDates.length})`}
              </p>
            </div>
            <div className="relative z-10">
              <MonthlyAttendanceRegisterTable
                mode={monthlyReportEntity}
                month={selectedMonth}
                holidays={holidays}
                rows={monthlyReportEntity === 'STUDENT' ? studentRegisterRows : staffRegisterRows}
                recordsMap={
                  monthlyReportEntity === 'STUDENT' ? studentMonthRecordsMap : teacherMonthRecordsMap
                }
                compactPrint
              />
            </div>
          </div>
        </PrintModal>
      )}

      {showHolidayPrint && (
        <PrintModal
          title="Official School Holiday Calendar"
          onClose={() => setShowHolidayPrint(false)}
        >
          <div className="relative overflow-hidden bg-white p-6 border-2 border-[#0B1D51] rounded-xl">
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
              <img src={schoolLogo} alt="" className="w-72 h-72 rounded-full object-contain opacity-[0.08]" />
            </div>
            <div className="relative z-10 flex flex-col items-center justify-center gap-2 border-b-2 border-[#0B1D51] pb-3 mb-4">
              <div className="w-full flex items-center justify-center gap-3.5">
                <img
                  src={schoolLogo}
                  alt="School Crest"
                  className="w-18 h-18 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0"
                />
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt="Madani Memorial Public School"
                  className="h-22 sm:h-24 w-[84%] max-w-[640px] object-fill"
                />
              </div>
              <p className="text-xs font-extrabold text-[#0018A8] text-center">
                आधिकारिक विद्यालय अवकाश कैलेंडर (OFFICIAL SCHOOL HOLIDAY CALENDAR) — Session {activeSession}
              </p>
            </div>
            <table className="relative z-10 w-full border-collapse border border-slate-400 text-xs">
              <thead>
                <tr className="bg-[#0B1D51] text-white">
                  <th className="border border-slate-400 p-2 text-left">क्र.</th>
                  <th className="border border-slate-400 p-2 text-left">अवकाश का नाम (Holiday Name)</th>
                  <th className="border border-slate-400 p-2 text-left">तारीख (From – To)</th>
                  <th className="border border-slate-400 p-2 text-left">श्रेणी (Category)</th>
                </tr>
              </thead>
              <tbody>
                {holidays.map((h, i) => (
                  <tr key={h.id}>
                    <td className="border border-slate-400 p-2 font-mono">{i + 1}</td>
                    <td className="border border-slate-400 p-2 font-bold">
                      {h.titleHi || h.title} ({h.title})
                    </td>
                    <td className="border border-slate-400 p-2 font-mono font-bold">
                      {h.fromDate === h.toDate || !h.toDate ? h.fromDate : `${h.fromDate} → ${h.toDate}`}
                    </td>
                    <td className="border border-slate-400 p-2 font-mono">{h.category}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PrintModal>
      )}
      {showAttendanceExcelModal && (
        <ExcelBulkImportModal
          isOpen
          kind="STUDENT_ATTENDANCE"
          onClose={() => setShowAttendanceExcelModal(false)}
          titleHi="छात्र उपस्थिति Excel से अपलोड करें"
          titleEn="Bulk Upload Student Attendance via Excel (.xlsx / .csv)"
          contextSubtitle={`माह: ${formatMonthLabel(selectedMonth).hi} • तारीख: ${selectedDate} • कक्षा: ${selectedClass} (${selectedSection})`}
          extraHeaderControls={
            !isTeacherUser ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-emerald-950">फॉर्मेट दायरा (Scope):</span>
                <button
                  type="button"
                  onClick={() => setExcelDownloadScope('SELECTED_CLASS')}
                  className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer border ${
                    excelDownloadScope === 'SELECTED_CLASS'
                      ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  केवल {selectedClass} ({selectedSection}) — {classStudents.length} छात्र
                </button>
                <button
                  type="button"
                  onClick={() => setExcelDownloadScope('ALL_CLASSES')}
                  className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer border ${
                    excelDownloadScope === 'ALL_CLASSES'
                      ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  सभी कक्षाएं (पूरा स्कूल — {activeStudentsAll.length} छात्र)
                </button>
              </div>
            ) : undefined
          }
          templateActions={[
            {
              id: 'monthly-att',
              label: `पूरे महीने (${selectedMonth}) का Excel फॉर्मेट डाउनलोड करें`,
              sublabel: '1–31 Days Register',
              variant: 'primary',
              onClick: () => {
                const effScope = isTeacherUser ? 'SELECTED_CLASS' : excelDownloadScope;
                return downloadStudentAttendanceExcelTemplate({
                  mode: 'MONTHLY',
                  scope: effScope,
                  selectedMonth,
                  selectedDate,
                  selectedClass,
                  selectedSection,
                  students: effScope === 'ALL_CLASSES' ? activeStudentsAll : classStudents,
                  existingAttendance: academicOps.studentAttendance,
                  holidays,
                });
              },
            },
            {
              id: 'daily-att',
              label: `केवल एक दिन (${selectedDate}) का फॉर्मेट डाउनलोड करें`,
              sublabel: 'Single Day Sheet',
              variant: 'secondary',
              onClick: () => {
                const effScope = isTeacherUser ? 'SELECTED_CLASS' : excelDownloadScope;
                return downloadStudentAttendanceExcelTemplate({
                  mode: 'SINGLE_DAY',
                  scope: effScope,
                  selectedMonth,
                  selectedDate,
                  selectedClass,
                  selectedSection,
                  students: effScope === 'ALL_CLASSES' ? activeStudentsAll : classStudents,
                  existingAttendance: academicOps.studentAttendance,
                  holidays,
                });
              },
            },
          ]}
          onParseFile={(file) =>
            parseStudentAttendanceExcelFile({
              file,
              selectedMonth,
              selectedDate,
              students: isTeacherUser
                ? activeStudentsAll.filter(
                    (s) =>
                      teacherAttendanceAccess.allowedClassNames.includes(s.className) &&
                      teacherAttendanceAccess
                        .getAllowedSectionsForClass(s.className)
                        .includes((s.section || 'A').trim())
                  )
                : activeStudentsAll,
              existingAttendance: academicOps.studentAttendance,
              markedBy: user?.email || 'Excel Bulk Upload',
              canEditClassSection: isTeacherUser
                ? (cls, sec) =>
                    teacherAttendanceAccess.allowedClassNames.includes(cls) &&
                    teacherAttendanceAccess.getAllowedSectionsForClass(cls).includes((sec || 'A').trim())
                : undefined,
            })
          }
          onConfirmSave={handleSaveImportedStudentAttendance}
        />
      )}
    </div>
  );
};

