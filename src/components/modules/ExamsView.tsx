import React, { useMemo, useState } from 'react';
import {
  Award,
  Printer,
  Plus,
  FileText,
  Calendar,
  ClipboardCheck,
  Grid,
  Trophy,
  Trash2,
  Wand2,
  Download,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Users,
  Save,
  RotateCcw,
  MessageCircle,
  X,
  Globe,
  Upload,
  FileSpreadsheet,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import { Exam, ExamAttendanceRecord, ExamScheduleItem, Student } from '../../types/erp';
import { formatStudentOptionLabel, getStudentAddressLabel } from '../../lib/studentDisplayUtils';
import {
  DEFAULT_SCHOOL_CREST,
  formatDateDMY,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import { t } from '../../lib/i18n';
import { PrintModal } from '../PrintModal';
import { QRCodeSVG } from 'qrcode.react';
import { CornerOrnament, SchoolStampSvg } from '../DocumentPaperCanvas';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { generateAutoHalfYearlyAndAnnualMarks } from '../../lib/academicAutoGenerators';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { exportStyledExcelWorkbook } from '../../lib/styledExcelUtils';
import {
  getTeacherExamAccess,
  resolveLoggedInTeacher,
} from '../../lib/teacherAssignmentUtils';
import { OnlineResultAdminPanel } from '../OnlineResultAdminPanel';
import { ExcelBulkImportModal } from '../ExcelBulkImportModal';
import {
  downloadExamAttendanceExcelTemplate,
  downloadExamMarksExcelTemplate,
  ExamMarksTemplateSubjectSpec,
  parseExamAttendanceExcelFile,
  ParseExamAttendanceResult,
  parseExamMarksExcelFile,
  ParseExamMarksResult,
} from '../../lib/excelBulkImportUtils';

import {
  computeRskMpGrade,
  detectRskClassTier,
  RSK_MP_CO_SCHOLASTIC_AREAS,
} from '../../lib/rskMpBlueprintEngine';

function computeGrade(pct: number): string {
  return computeRskMpGrade(pct);
}

function computeDivision(pct: number, passedAll: boolean): string {
  if (!passedAll || pct < 33) return 'FAIL';
  if (pct >= 60) return '1st Division';
  if (pct >= 45) return '2nd Division';
  return '3rd Division';
}

function getDayNameBilingual(dateStr: string): string {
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

function addDaysSkippingSunday(startIso: string, offsetAcademicDays: number): string {
  const base = new Date(`${startIso || todayIso()}T00:00:00`);
  if (Number.isNaN(base.getTime())) return todayIso();
  let added = 0;
  while (base.getDay() === 0) {
    base.setDate(base.getDate() + 1);
  }
  while (added < offsetAcademicDays) {
    base.setDate(base.getDate() + 1);
    if (base.getDay() !== 0) {
      added += 1;
    }
  }
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

type ExamSubTab = 'exams' | 'datesheet' | 'attendance' | 'seating' | 'marks' | 'results' | 'tc' | 'online_portal';

export const ExamsView: React.FC = () => {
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
    updateStudentsData,
    waitForCloudSave,
  } = useErp();

  const isAdminUser = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN';
  const isTeacherUser = userRole === 'TEACHER';
  const loggedInTeacher = useMemo(
    () => (isTeacherUser ? resolveLoggedInTeacher(coreDirectory.teachers, member) : null),
    [isTeacherUser, coreDirectory.teachers, member]
  );
  const teacherExamAccess = useMemo(
    () =>
      getTeacherExamAccess(
        loggedInTeacher,
        coreDirectory.classes.map((c) => c.name),
        coreDirectory.subjects.map((s) => s.name)
      ),
    [loggedInTeacher, coreDirectory.classes, coreDirectory.subjects]
  );
  const isTeacherExamLocked = isTeacherUser && !teacherExamAccess.hasAnyAssignment;
  const visibleExams = useMemo(() => {
    if (!isTeacherUser) return academicOps.exams;
    return academicOps.exams.filter((ex) => teacherExamAccess.canAccessClass(ex.className));
  }, [isTeacherUser, academicOps.exams, teacherExamAccess]);
  const allowedExamSubTabs = useMemo<ExamSubTab[]>(() => {
    const all: ExamSubTab[] = [
      'exams',
      'datesheet',
      'attendance',
      'seating',
      'marks',
      'results',
      'tc',
      ...(isAdminUser ? (['online_portal'] as ExamSubTab[]) : []),
    ];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'exams', id)
    );
  }, [userRole, accessControl.permissions, isAdminUser]);

  const [subTab, setSubTab] = useState<ExamSubTab>(() => allowedExamSubTabs[0] || 'exams');
  useReportActiveSubTab('exams', subTab);

  React.useEffect(() => {
    if (allowedExamSubTabs.length > 0 && !allowedExamSubTabs.includes(subTab)) {
      setSubTab(allowedExamSubTabs[0]);
    }
  }, [allowedExamSubTabs, subTab]);

  React.useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{
        tab: string;
        subTab: string;
        className?: string;
        subject?: string;
      }>;
      if (
        custom.detail?.tab === 'exams' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'exams', custom.detail.subTab)
      ) {
        setSubTab(custom.detail.subTab as ExamSubTab);
        if (custom.detail.className) {
          const matchingExam = visibleExams.find(
            (ex) => ex.className.trim().toLowerCase() === custom.detail.className!.trim().toLowerCase()
          );
          if (matchingExam) {
            setSelectedExamId(matchingExam.id);
          }
        }
        if (custom.detail.subject && custom.detail.subject.toUpperCase() !== 'ALL') {
          setSelectedSubject(custom.detail.subject);
          setAttSubject(custom.detail.subject);
        }
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions, visibleExams]);

  // 1. Exam creation state (supports picking any exact set of classes, e.g. Class 3–8)
  const [examName, setExamName] = useState('Half Yearly Examination 2026');
  const [examClass, setExamClass] = useState(coreDirectory.classes[0]?.name || 'Class 3');
  const [selectedCreateClasses, setSelectedCreateClasses] = useState<string[]>(() => {
    const cls3To8 = coreDirectory.classes
      .map((c) => c.name)
      .filter((n) => /^Class\s*[3-8]$/i.test(n.trim()));
    return cls3To8.length > 0 ? cls3To8 : [coreDirectory.classes[0]?.name || 'Class 3'];
  });
  const [examType, setExamType] = useState<Exam['examType']>('HALF_YEARLY');
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(addDaysSkippingSunday(todayIso(), 6));
  const [examShiftTime, setExamShiftTime] = useState('10:30 AM - 12:30 PM');
  const [examRoomNo, setExamRoomNo] = useState('Hall-1');
  const [passingPercent, setPassingPercent] = useState(33);

  // Active selected exam across all tabs
  const [selectedExamId, setSelectedExamId] = useState('');

  // 2. Date Sheet addition state
  const [dsSubject, setDsSubject] = useState(coreDirectory.subjects[0]?.name || 'Hindi');
  const [dsDate, setDsDate] = useState(todayIso());
  const [dsShift, setDsShift] = useState<'MORNING' | 'AFTERNOON'>('MORNING');
  const [dsStartTime, setDsStartTime] = useState('09:00 AM');
  const [dsEndTime, setDsEndTime] = useState('12:00 PM');
  const [dsRoomNo, setDsRoomNo] = useState('Hall-1');
  const [dsInvigilator, setDsInvigilator] = useState('');
  const [dsMaxTheory, setDsMaxTheory] = useState(80);
  const [dsMaxPractical, setDsMaxPractical] = useState(20);
  const [dsPassing, setDsPassing] = useState(33);
  const [dsSyllabus, setDsSyllabus] = useState('');

  // 3. Exam Attendance state
  const [attSubject, setAttSubject] = useState(coreDirectory.subjects[0]?.name || 'Hindi');
  const [attSerialPrefix, setAttSerialPrefix] = useState('MMPS-26-');

  // 4. Seating Plan state
  const [seatingRoom, setSeatingRoom] = useState('Exam Hall - 1');
  const [seatingCols, setSeatingCols] = useState(4);
  const [studentsPerBench, setStudentsPerBench] = useState<1 | 2>(2);

  // 5. Marks Entry state
  const [marksEntryMode, setMarksEntryMode] = useState<'SINGLE_SUBJECT' | 'ALL_SUBJECTS_GRID'>('SINGLE_SUBJECT');
  const [selectedSubject, setSelectedSubject] = useState(coreDirectory.subjects[0]?.name || 'Hindi');
  const [maxTheoryMarks, setMaxTheoryMarks] = useState(80);
  const [maxPracticalMarks, setMaxPracticalMarks] = useState(20);

  // 6 & 7. Print modals
  const [printReport, setPrintReport] = useState<{
    mode:
      | 'PRAGATI_PATRA'
      | 'CBSE_CARD'
      | 'BULK_REPORT_CARDS'
      | 'ADMIT_CARD'
      | 'BULK_ADMIT_CARDS'
      | 'DATE_SHEET'
      | 'EXAM_ATTENDANCE_SHEET'
      | 'SEATING_PLAN'
      | 'INVIGILATION_CHART'
      | 'TABULATION_GAZETTE'
      | 'TC';
    student?: Student;
    tcReason?: string;
    tcCharacter?: string;
  } | null>(null);

  const [tcStudentId, setTcStudentId] = useState('');
  const [tcReason, setTcReason] = useState('Parent Transfer / Higher Studies');
  const [tcCharacter, setTcCharacter] = useState('Exemplary / उत्तम');
  const [examWaBulkMode, setExamWaBulkMode] = useState<'NONE' | 'RESULTS' | 'ADMIT_CARDS'>('NONE');
  const [examWaSentIds, setExamWaSentIds] = useState<Record<string, boolean>>({});
  const [selectedExamIdsForBulk, setSelectedExamIdsForBulk] = useState<string[]>([]);
  const [examListFilter, setExamListFilter] = useState<string>('ALL');
  const [showAdminAutoMarksTool, setShowAdminAutoMarksTool] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone?: 'danger' | 'primary';
    onConfirm: () => void;
  } | null>(null);
  const [excelModalMode, setExcelModalMode] = useState<'NONE' | 'EXAM_MARKS' | 'EXAM_ATTENDANCE'>('NONE');

  const schedules = useMemo(() => academicOps.examSchedules || [], [academicOps.examSchedules]);
  const examAttendances = useMemo(() => academicOps.examAttendance || [], [academicOps.examAttendance]);

  // Identify auto-generated exams (created by older auto-seed or Auto Marks tool) and duplicate exams per class
  const { autoGeneratedExamIds, duplicateExamIds, flaggedAutoOrDuplicateIds } = useMemo(() => {
    const autoSet = new Set<string>();
    const dupSet = new Set<string>();

    academicOps.exams.forEach((ex) => {
      if (
        ex.id.startsWith('exm_half_yearly_') ||
        ex.id.startsWith('exm_annual_') ||
        /अर्धवार्षिक परीक्षा\)|वार्षिक परीक्षा\)/i.test(ex.name)
      ) {
        autoSet.add(ex.id);
      }
    });

    // Group by className + normalized exam bucket (HALF_YEARLY / ANNUAL / exact name)
    const buckets = new Map<string, Exam[]>();
    academicOps.exams.forEach((ex) => {
      const clsKey = (ex.className || '').trim().toLowerCase();
      const nameNorm = (ex.name || '').trim().toLowerCase();
      const typeBucket = /half|अर्धवार्षिक/i.test(nameNorm) || ex.examType === 'HALF_YEARLY'
        ? 'HALF_YEARLY'
        : /annual|वार्षिक/i.test(nameNorm) || ex.examType === 'ANNUAL'
        ? 'ANNUAL'
        : nameNorm;
      const key = `${clsKey}:::${typeBucket}`;
      const list = buckets.get(key) || [];
      list.push(ex);
      buckets.set(key, list);
    });

    buckets.forEach((list) => {
      if (list.length <= 1) return;
      // Prefer keeping manually created exam (not in autoSet); flag extra/auto ones as duplicates
      const manualOnes = list.filter((e) => !autoSet.has(e.id));
      if (manualOnes.length > 0) {
        // Keep the first manual one; flag all auto ones and any extra manual duplicates
        list.forEach((e) => {
          if (e.id !== manualOnes[0].id) {
            dupSet.add(e.id);
          }
        });
      } else {
        // All are auto-generated; flag all except the first
        list.slice(1).forEach((e) => dupSet.add(e.id));
      }
    });

    const flagged = new Set<string>([...autoSet, ...dupSet]);
    return {
      autoGeneratedExamIds: autoSet,
      duplicateExamIds: dupSet,
      flaggedAutoOrDuplicateIds: flagged,
    };
  }, [academicOps.exams]);

  const filteredScheduledExams = useMemo(() => {
    if (examListFilter === 'ALL') return visibleExams;
    if (examListFilter === 'FLAGGED') {
      return visibleExams.filter((ex) => flaggedAutoOrDuplicateIds.has(ex.id));
    }
    return visibleExams.filter((ex) => ex.className === examListFilter);
  }, [visibleExams, examListFilter, flaggedAutoOrDuplicateIds]);

  const activeExam = useMemo(
    () => visibleExams.find((e) => e.id === selectedExamId) || visibleExams[0],
    [visibleExams, selectedExamId]
  );

  const visibleSubjectsForActiveExam = useMemo(() => {
    if (!isTeacherUser) return coreDirectory.subjects;
    if (!activeExam) return [];
    const allowedNames = teacherExamAccess.getAllowedSubjectsForClass(activeExam.className);
    return coreDirectory.subjects.filter((sub) =>
      allowedNames.some((n) => n.trim().toLowerCase() === sub.name.trim().toLowerCase())
    );
  }, [isTeacherUser, activeExam, coreDirectory.subjects, teacherExamAccess]);

  React.useEffect(() => {
    if (!isTeacherUser) return;
    if (visibleSubjectsForActiveExam.length === 0) {
      if (selectedSubject !== '') setSelectedSubject('');
      if (attSubject !== '') setAttSubject('');
      return;
    }
    if (!visibleSubjectsForActiveExam.some((s) => s.name === selectedSubject)) {
      setSelectedSubject(visibleSubjectsForActiveExam[0].name);
    }
    if (!visibleSubjectsForActiveExam.some((s) => s.name === attSubject)) {
      setAttSubject(visibleSubjectsForActiveExam[0].name);
    }
  }, [isTeacherUser, visibleSubjectsForActiveExam, selectedSubject, attSubject]);

  const activeExamSchedules = useMemo(() => {
    if (!activeExam) return [];
    const seenSubjects = new Set<string>();
    return schedules
      .filter((s) => s.examId === activeExam.id)
      .sort((a, b) => a.examDate.localeCompare(b.examDate))
      .filter((s) => {
        const key = (s.subject || '').trim().toLowerCase();
        if (!key || seenSubjects.has(key)) return false;
        seenSubjects.add(key);
        return true;
      });
  }, [schedules, activeExam]);

  const examStudents = useMemo(() => {
    if (!activeExam) return [];
    return studentsData.students
      .filter((s) => s.status !== 'TC_ISSUED' && s.className === activeExam.className)
      .sort((a, b) => Number(a.rollNo || 0) - Number(b.rollNo || 0));
  }, [studentsData.students, activeExam]);

  const activeAttSchedule = useMemo(
    () => activeExamSchedules.find((s) => s.subject === attSubject),
    [activeExamSchedules, attSubject]
  );

  // Create Exam for selected classes with duplicate prevention
  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = examName.trim();
    if (!trimmedName) return;

    const targetClasses =
      selectedCreateClasses.length > 0 ? selectedCreateClasses : [examClass];

    const normTitle = trimmedName.toLowerCase();
    const classesToCreate: string[] = [];
    const skippedDuplicates: string[] = [];

    targetClasses.forEach((clsName) => {
      const alreadyExists = academicOps.exams.some(
        (ex) =>
          ex.className === clsName &&
          ex.academicYear === activeSession &&
          ex.name.trim().toLowerCase() === normTitle
      );
      if (alreadyExists) {
        skippedDuplicates.push(clsName);
      } else {
        classesToCreate.push(clsName);
      }
    });

    if (classesToCreate.length === 0) {
      setExamSaveBanner(
        `⚠️ "${trimmedName}" पहले से ${skippedDuplicates.join(', ')} के लिए बनी हुई है — डुप्लीकेट परीक्षा नहीं बनाई गई।`
      );
      return;
    }

    const createdExams: Exam[] = classesToCreate.map((clsName, idx) => ({
      id: `${generateId('exm')}_${idx}`,
      name: trimmedName,
      academicYear: activeSession,
      className: clsName,
      startDate,
      endDate,
      examType,
      shiftTime: examShiftTime,
      roomNo: examRoomNo,
      passingPercent: Number(passingPercent),
      status: 'UPCOMING',
    }));

    updateAcademicOps((prev) => ({
      ...prev,
      exams: [...createdExams, ...prev.exams],
    }));
    if (createdExams[0]) {
      setSelectedExamId(createdExams[0].id);
    }
    setExamSaveBanner(
      skippedDuplicates.length > 0
        ? `✓ ${createdExams.length} नई परीक्षा बनाई गई (${skippedDuplicates.length} पहले से मौजूद कक्षाएँ डुप्लीकेट होने से बचाई गईं)।`
        : `✓ ${createdExams.length} परीक्षा (${classesToCreate.join(', ')}) सफलतापूर्वक बनाई गई।`
    );
  };

  const handleUpdateExamStatus = (examId: string, status: Exam['status']) => {
    updateAcademicOps((prev) => ({
      ...prev,
      exams: prev.exams.map((ex) => (ex.id === examId ? { ...ex, status } : ex)),
    }));
  };

  const executeDeleteExams = (examIdsToDelete: string[]) => {
    const deleteSet = new Set(examIdsToDelete);
    if (deleteSet.size === 0) return;
    updateAcademicOps((prev) => ({
      ...prev,
      exams: prev.exams.filter((ex) => !deleteSet.has(ex.id)),
      examSchedules: (prev.examSchedules || []).filter((s) => !deleteSet.has(s.examId)),
      examAttendance: (prev.examAttendance || []).filter((a) => !deleteSet.has(a.examId)),
      examMarks: prev.examMarks.filter((m) => !deleteSet.has(m.examId)),
    }));
    setSelectedExamIdsForBulk((prev) => prev.filter((id) => !deleteSet.has(id)));
    if (activeExam && deleteSet.has(activeExam.id)) {
      setSelectedExamId('');
    }
    setExamSaveBanner(
      `✓ ${deleteSet.size} परीक्षा(एँ) एवं उनकी संबंधित समय-सारणी सफलतापूर्वक हटा दी गईं और Cloud पर सेव हो रही हैं।`
    );
  };

  const handleDeleteExam = (ex: Exam) => {
    setConfirmModal({
      title: 'परीक्षा हटाने की पुष्टि (Confirm Delete Exam)',
      message: `क्या आप वाकई "${ex.name} — ${ex.className}" और इसकी समय-सारणी व अंक हटाना चाहते हैं?`,
      confirmLabel: 'हाँ, हटाएँ (Delete)',
      tone: 'danger',
      onConfirm: () => {
        executeDeleteExams([ex.id]);
        setConfirmModal(null);
      },
    });
  };

  const handleBulkDeleteSelectedExams = () => {
    if (selectedExamIdsForBulk.length === 0) return;
    const selectedObjects = academicOps.exams.filter((ex) =>
      selectedExamIdsForBulk.includes(ex.id)
    );
    const classListPreview = Array.from(new Set(selectedObjects.map((e) => e.className))).join(', ');
    setConfirmModal({
      title: `${selectedObjects.length} चुनी गई परीक्षाएँ हटाएँ?`,
      message: `यह ${selectedObjects.length} परीक्षाएँ (${classListPreview}) और उनकी ऑटो/डुप्लीकेट समय-सारणी स्थायी रूप से हटा देगा। आपकी बाकी असली परीक्षाएँ (जैसे Class 3–8) बिल्कुल सुरक्षित रहेंगी।`,
      confirmLabel: `हाँ, ${selectedObjects.length} परीक्षाएँ हटाएँ`,
      tone: 'danger',
      onConfirm: () => {
        executeDeleteExams(selectedExamIdsForBulk);
        setConfirmModal(null);
      },
    });
  };

  // Auto-generate Date Sheet for all school subjects (with confirmation if rows already exist)
  const executeAutoGenerateDateSheet = () => {
    if (!activeExam) return;
    const baseDate = activeExam.startDate || todayIso();
    const teachers = coreDirectory.teachers;

    const generated: ExamScheduleItem[] = coreDirectory.subjects.map((sub, idx) => {
      const dateStr = addDaysSkippingSunday(baseDate, idx);
      const assignedTeacher =
        teachers.find((t) => t.subjects?.includes(sub.name))?.name ||
        teachers[idx % Math.max(1, teachers.length)]?.name ||
        'Room Invigilator';
      return {
        id: generateId('esch'),
        examId: activeExam.id,
        className: activeExam.className,
        subject: sub.name,
        SubjectCode: sub.code || sub.name.slice(0, 3).toUpperCase(),
        examDate: dateStr,
        dayName: getDayNameBilingual(dateStr),
        shift: 'MORNING',
        startTime: '09:00 AM',
        endTime: '12:00 PM',
        roomNo: activeExam.roomNo || 'Hall-1',
        invigilatorName: assignedTeacher,
        maxTheoryMarks: 80,
        maxPracticalMarks: 20,
        passingMarks: 33,
        syllabusNotes: 'Full Term Syllabus',
      };
    });

    updateAcademicOps((prev) => {
      const filtered = (prev.examSchedules || []).filter((s) => s.examId !== activeExam.id);
      return {
        ...prev,
        examSchedules: [...filtered, ...generated],
      };
    });
    setExamSaveBanner(
      `✓ ${activeExam.name} (${activeExam.className}) के लिए ${generated.length} विषयों की समय-सारणी तैयार की गई।`
    );
  };

  const handleAutoGenerateDateSheet = () => {
    if (!activeExam) return;
    if (activeExamSchedules.length > 0) {
      setConfirmModal({
        title: 'मौजूदा समय-सारणी बदलें? (Replace Date Sheet?)',
        message: `"${activeExam.name} (${activeExam.className})" में पहले से ${activeExamSchedules.length} विषयों की समय-सारणी बनी हुई है। ऑटो-जनरेट करने से पुरानी तारीखें हटकर स्कूल के सभी ${coreDirectory.subjects.length} विषय आ जाएंगे। क्या आप आगे बढ़ना चाहते हैं?`,
        confirmLabel: 'हाँ, नई समय-सारणी बनाएं',
        tone: 'danger',
        onConfirm: () => {
          executeAutoGenerateDateSheet();
          setConfirmModal(null);
        },
      });
      return;
    }
    executeAutoGenerateDateSheet();
  };

  // Copy active exam's Date Sheet to all other exams sharing the same exam title
  const siblingExamsSameTitle = useMemo(() => {
    if (!activeExam) return [];
    const norm = activeExam.name.trim().toLowerCase();
    return academicOps.exams.filter(
      (ex) =>
        ex.id !== activeExam.id &&
        ex.academicYear === activeExam.academicYear &&
        ex.name.trim().toLowerCase() === norm
    );
  }, [academicOps.exams, activeExam]);

  const handleCopyDateSheetToSiblingClasses = () => {
    if (!activeExam || activeExamSchedules.length === 0 || siblingExamsSameTitle.length === 0) {
      return;
    }
    const targetClassList = siblingExamsSameTitle.map((e) => e.className).join(', ');
    setConfirmModal({
      title: 'समय-सारणी अन्य कक्षाओं में कॉपी करें? (Copy Date Sheet)',
      message: `"${activeExam.className}" की ${activeExamSchedules.length} विषयों की समय-सारणी को ${targetClassList} की "${activeExam.name}" परीक्षा में कॉपी किया जाएगा। क्या आप आगे बढ़ना चाहते हैं?`,
      confirmLabel: `हाँ, ${siblingExamsSameTitle.length} कक्षाओं में कॉपी करें`,
      tone: 'primary',
      onConfirm: () => {
        const targetIds = new Set(siblingExamsSameTitle.map((e) => e.id));
        const copiedRows: ExamScheduleItem[] = [];
        siblingExamsSameTitle.forEach((targetEx) => {
          activeExamSchedules.forEach((srcRow) => {
            copiedRows.push({
              ...srcRow,
              id: generateId('esch'),
              examId: targetEx.id,
              className: targetEx.className,
            });
          });
        });
        updateAcademicOps((prev) => ({
          ...prev,
          examSchedules: [
            ...(prev.examSchedules || []).filter((s) => !targetIds.has(s.examId)),
            ...copiedRows,
          ],
        }));
        setExamSaveBanner(
          `✓ ${activeExam.className} की समय-सारणी ${siblingExamsSameTitle.length} अन्य कक्षाओं (${targetClassList}) में सफलतापूर्वक कॉपी हो गई!`
        );
        setConfirmModal(null);
      },
    });
  };

  const handleAddDateSheetRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExam || !dsSubject) return;
    const subObj = coreDirectory.subjects.find((s) => s.name === dsSubject);
    const newItem: ExamScheduleItem = {
      id: generateId('esch'),
      examId: activeExam.id,
      className: activeExam.className,
      subject: dsSubject,
      SubjectCode: subObj?.code || dsSubject.slice(0, 3).toUpperCase(),
      examDate: dsDate,
      dayName: getDayNameBilingual(dsDate),
      shift: dsShift,
      startTime: dsStartTime,
      endTime: dsEndTime,
      roomNo: dsRoomNo,
      invigilatorName: dsInvigilator || 'Invigilator',
      maxTheoryMarks: Number(dsMaxTheory),
      maxPracticalMarks: Number(dsMaxPractical),
      passingMarks: Number(dsPassing),
      syllabusNotes: dsSyllabus,
    };

    updateAcademicOps((prev) => {
      const existingList = prev.examSchedules || [];
      const filtered = existingList.filter(
        (s) => !(s.examId === activeExam.id && s.subject === dsSubject)
      );
      return {
        ...prev,
        examSchedules: [...filtered, newItem],
      };
    });
  };

  const handleUpdateScheduleField = (
    scheduleId: string,
    field: keyof ExamScheduleItem,
    value: string | number
  ) => {
    updateAcademicOps((prev) => ({
      ...prev,
      examSchedules: (prev.examSchedules || []).map((item) => {
        if (item.id !== scheduleId) return item;
        const updated = { ...item, [field]: value };
        if (field === 'examDate' && typeof value === 'string') {
          updated.dayName = getDayNameBilingual(value);
        }
        return updated;
      }),
    }));
  };

  const handleDeleteScheduleRow = (scheduleId: string) => {
    updateAcademicOps((prev) => ({
      ...prev,
      examSchedules: (prev.examSchedules || []).filter((s) => s.id !== scheduleId),
    }));
  };

  // Draft states so clicking Exam Attendance options or typing Marks requires clicking "Save Changes"
  const [examAttDrafts, setExamAttDrafts] = useState<
    Record<string, Partial<ExamAttendanceRecord>>
  >({});
  const [marksDrafts, setMarksDrafts] = useState<
    Record<
      string,
      {
        studentId: string;
        subjectName: string;
        theory: number;
        practical: number;
        customMaxTheory?: number;
        customMaxPractical?: number;
        remarksText?: string;
      }
    >
  >({});
  const [examSaveBanner, setExamSaveBanner] = useState<string | null>(null);

  const pendingExamAttCount = Object.keys(examAttDrafts).length;
  const pendingMarksCount = Object.keys(marksDrafts).length;

  // 3. Exam Hall Attendance handlers (staged in draft until Save Changes is clicked)
  const getStudentExamAttendance = (studentId: string, subjectName: string): ExamAttendanceRecord | undefined => {
    if (!activeExam) return undefined;
    const saved = examAttendances.find(
      (a) => a.examId === activeExam.id && a.subject === subjectName && a.studentId === studentId
    );
    const draftKey = `${activeExam.id}_${subjectName}_${studentId}`;
    const draft = examAttDrafts[draftKey];
    if (!draft) return saved;
    const examDate = activeAttSchedule?.examDate || activeExam.startDate || todayIso();
    const stu = examStudents.find((s) => s.id === studentId);
    const base: ExamAttendanceRecord =
      saved || {
        id: `draft_${draftKey}`,
        examId: activeExam.id,
        scheduleId: activeAttSchedule?.id || '',
        className: stu?.className || activeExam.className,
        section: stu?.section || 'A',
        subject: subjectName,
        examDate,
        studentId,
        status: 'PRESENT',
        answerSheetNo: '',
        seatNo: '',
        remarks: '',
        invigilatorName: activeAttSchedule?.invigilatorName || '',
      };
    return { ...base, ...draft };
  };

  const handleUpsertExamAttendance = (
    student: Student,
    updates: Partial<ExamAttendanceRecord>
  ) => {
    if (!activeExam) return;
    setExamSaveBanner(null);
    const draftKey = `${activeExam.id}_${attSubject}_${student.id}`;
    setExamAttDrafts((prev) => ({
      ...prev,
      [draftKey]: {
        ...(prev[draftKey] || {}),
        ...updates,
      },
    }));
  };

  const handleMarkAllExamPresent = () => {
    if (!activeExam) return;
    setExamSaveBanner(null);
    const nextDrafts = { ...examAttDrafts };
    examStudents.forEach((stu, i) => {
      const draftKey = `${activeExam.id}_${attSubject}_${stu.id}`;
      const existing = examAttendances.find(
        (a) => a.examId === activeExam.id && a.subject === attSubject && a.studentId === stu.id
      );
      const copyNo = `${attSerialPrefix}${1001 + i}`;
      const seat = `R${(i % 4) + 1}-B${Math.floor(i / 4) + 1}`;
      nextDrafts[draftKey] = {
        ...(nextDrafts[draftKey] || {}),
        status: 'PRESENT',
        answerSheetNo:
          nextDrafts[draftKey]?.answerSheetNo || existing?.answerSheetNo || copyNo,
        seatNo: nextDrafts[draftKey]?.seatNo || existing?.seatNo || seat,
      };
    });
    setExamAttDrafts(nextDrafts);
  };

  const handleCommitExamAttendanceChanges = () => {
    if (!activeExam) return;
    const draftEntries = Object.entries(examAttDrafts);
    if (draftEntries.length === 0) {
      setExamSaveBanner('कोई नया बदलाव नहीं है (No unsaved exam attendance changes).');
      return;
    }
    const examDate = activeAttSchedule?.examDate || activeExam.startDate || todayIso();
    updateAcademicOps((prev) => {
      const list = [...(prev.examAttendance || [])];
      const marksList = [...prev.examMarks];

      draftEntries.forEach(([draftKey, updates]) => {
        const parts = draftKey.split('_');
        const studentId = parts[parts.length - 1];
        const stu = examStudents.find((s) => s.id === studentId);
        if (!stu) return;

        const idx = list.findIndex(
          (a) => a.examId === activeExam.id && a.subject === attSubject && a.studentId === stu.id
        );
        const current: ExamAttendanceRecord =
          idx >= 0
            ? list[idx]
            : {
                id: generateId('eatt'),
                examId: activeExam.id,
                scheduleId: activeAttSchedule?.id || '',
                className: stu.className,
                section: stu.section,
                subject: attSubject,
                examDate,
                studentId: stu.id,
                status: 'PRESENT',
                answerSheetNo: '',
                seatNo: '',
                remarks: '',
                invigilatorName: activeAttSchedule?.invigilatorName || '',
              };
        const nextRecord: ExamAttendanceRecord = { ...current, ...updates };
        if (idx >= 0) list[idx] = nextRecord;
        else list.push(nextRecord);

        if (updates.status === 'ABSENT') {
          const mIdx = marksList.findIndex(
            (m) => m.examId === activeExam.id && m.studentId === stu.id && m.subject === attSubject
          );
          const totalMax =
            (activeAttSchedule?.maxTheoryMarks ?? 80) +
            (activeAttSchedule?.maxPracticalMarks ?? 20);
          const absentMark = {
            id: mIdx >= 0 ? marksList[mIdx].id : generateId('mrk'),
            examId: activeExam.id,
            studentId: stu.id,
            className: stu.className,
            subject: attSubject,
            maxMarks: totalMax,
            obtainedMarks: 0,
            theoryMarks: 0,
            practicalMarks: 0,
            isAbsent: true,
            grade: 'AB',
            remarks: 'Absent in Exam',
          };
          if (mIdx >= 0) marksList[mIdx] = absentMark;
          else marksList.push(absentMark);
        }
      });

      return { ...prev, examAttendance: list, examMarks: marksList };
    });

    setExamAttDrafts({});
    setExamSaveBanner(
      `✓ ${draftEntries.length} छात्रों की परीक्षा उपस्थिति (${attSubject}) सफलतापूर्वक सहेज ली गई है!`
    );
  };

  // 5. Marks Entry handlers (staged in draft until Save Marks Changes is clicked)
  const handleStageDetailedMark = (
    studentId: string,
    subjectName: string,
    theory: number,
    practical: number,
    customMaxTheory?: number,
    customMaxPractical?: number,
    remarksText?: string
  ) => {
    if (!activeExam) return;
    if (isTeacherUser && !teacherExamAccess.canAccessClassSubject(activeExam.className, subjectName)) {
      setExamSaveBanner(
        `⛔ आप केवल अपनी आवंटित कक्षा व विषय के ही अंक भर सकते हैं (${activeExam.className} - ${subjectName} आवंटित नहीं है)।`
      );
      return;
    }
    setExamSaveBanner(null);
    const key = `${activeExam.id}:::${studentId}:::${subjectName}`;
    setMarksDrafts((prev) => ({
      ...prev,
      [key]: {
        studentId,
        subjectName,
        theory,
        practical,
        customMaxTheory,
        customMaxPractical,
        remarksText:
          remarksText !== undefined ? remarksText : prev[key]?.remarksText,
      },
    }));
  };

  const handleCommitMarksChanges = () => {
    if (!activeExam) return;
    if (isTeacherExamLocked) {
      setExamSaveBanner('🔒 अभी आपको कोई कक्षा/विषय आवंटित नहीं है। कृपया स्कूल एडमिन से संपर्क करें।');
      return;
    }
    const rawEntries = Object.values(marksDrafts);
    const entries = isTeacherUser
      ? rawEntries.filter((item) =>
          teacherExamAccess.canAccessClassSubject(activeExam.className, item.subjectName)
        )
      : rawEntries;
    if (entries.length === 0) {
      setExamSaveBanner('कोई नया अंक बदलाव नहीं है (No unsaved marks changes).');
      return;
    }

    updateAcademicOps((prev) => {
      const next = [...prev.examMarks];
      entries.forEach((item) => {
        const sched = activeExamSchedules.find((s) => s.subject === item.subjectName);
        const mTheory = item.customMaxTheory ?? sched?.maxTheoryMarks ?? maxTheoryMarks;
        const mPrac = item.customMaxPractical ?? sched?.maxPracticalMarks ?? maxPracticalMarks;
        const totalMax = mTheory + mPrac;
        const safeTheory = Math.max(
          0,
          Math.min(mTheory, Number.isNaN(item.theory) ? 0 : item.theory)
        );
        const safePrac = Math.max(
          0,
          Math.min(mPrac, Number.isNaN(item.practical) ? 0 : item.practical)
        );
        const totalObt = safeTheory + safePrac;
        const pct = totalMax > 0 ? (totalObt / totalMax) * 100 : 0;
        const grade = computeGrade(pct);

        const idx = next.findIndex(
          (m) =>
            m.examId === activeExam.id &&
            m.studentId === item.studentId &&
            m.subject === item.subjectName
        );
        const prevEntry = idx >= 0 ? next[idx] : undefined;
        const entry = {
          id: prevEntry ? prevEntry.id : generateId('mrk'),
          examId: activeExam.id,
          studentId: item.studentId,
          className: activeExam.className,
          subject: item.subjectName,
          maxMarks: totalMax,
          maxTheoryMarks: mTheory,
          maxPracticalMarks: mPrac,
          theoryMarks: safeTheory,
          practicalMarks: safePrac,
          obtainedMarks: totalObt,
          isAbsent: false,
          grade,
          remarks:
            item.remarksText !== undefined
              ? item.remarksText
              : prevEntry?.remarks || '',
        };
        if (idx >= 0) next[idx] = entry;
        else next.push(entry);
      });
      return { ...prev, examMarks: next };
    });

    setMarksDrafts({});
    setExamSaveBanner(
      `✓ ${entries.length} अंक प्रविष्टियाँ (Marks Entries) सफलतापूर्वक सहेज ली गई हैं!`
    );
  };

  const examSubjectSpecs = useMemo<ExamMarksTemplateSubjectSpec[]>(() => {
    return visibleSubjectsForActiveExam.map((sub) => {
      const sched = activeExamSchedules.find(
        (s) => s.subject.trim().toLowerCase() === sub.name.trim().toLowerCase()
      );
      return {
        subject: sub.name,
        maxTheoryMarks: sched?.maxTheoryMarks ?? (sub.name === selectedSubject ? maxTheoryMarks : 100),
        maxPracticalMarks: sched?.maxPracticalMarks ?? (sub.name === selectedSubject ? maxPracticalMarks : 0),
      };
    });
  }, [visibleSubjectsForActiveExam, activeExamSchedules, selectedSubject, maxTheoryMarks, maxPracticalMarks]);

  const activeSingleSubjectSpec = useMemo<ExamMarksTemplateSubjectSpec | undefined>(() => {
    if (!selectedSubject) return undefined;
    const sched = activeExamSchedules.find(
      (s) => s.subject.trim().toLowerCase() === selectedSubject.trim().toLowerCase()
    );
    return {
      subject: selectedSubject,
      maxTheoryMarks: maxTheoryMarks || sched?.maxTheoryMarks || 100,
      maxPracticalMarks: maxPracticalMarks ?? sched?.maxPracticalMarks ?? 0,
    };
  }, [selectedSubject, activeExamSchedules, maxTheoryMarks, maxPracticalMarks]);

  const handleSaveImportedExamMarks = async (
    parsed: ParseExamMarksResult
  ): Promise<{ ok: boolean; message: string }> => {
    if (!activeExam) {
      return { ok: false, message: 'पहले कोई परीक्षा चुनें।' };
    }
    if (isTeacherExamLocked) {
      return { ok: false, message: 'आपको इस परीक्षा के लिए विषय आवंटित नहीं हैं।' };
    }

    updateAcademicOps((prev) => {
      const nextMarks = [...prev.examMarks];
      parsed.marksToUpsert.forEach((entry) => {
        const idx = nextMarks.findIndex(
          (m) =>
            m.examId === entry.examId &&
            m.studentId === entry.studentId &&
            m.subject.trim().toLowerCase() === entry.subject.trim().toLowerCase()
        );
        if (idx >= 0) nextMarks[idx] = { ...entry, id: nextMarks[idx].id };
        else nextMarks.push(entry);
      });

      const nextAtt = [...(prev.examAttendance || [])];
      parsed.attendanceToUpsert.forEach((att) => {
        const idx = nextAtt.findIndex(
          (a) =>
            a.examId === att.examId &&
            a.studentId === att.studentId &&
            a.subject.trim().toLowerCase() === att.subject.trim().toLowerCase()
        );
        if (idx >= 0) nextAtt[idx] = { ...att, id: nextAtt[idx].id };
        else nextAtt.push(att);
      });

      return {
        ...prev,
        examMarks: nextMarks,
        examAttendance: nextAtt,
      };
    });

    const cloudSynced = await waitForCloudSave('academic_ops');
    setMarksDrafts({});

    const msg = cloudSynced
      ? `✓ Excel से ${parsed.studentsMatched} छात्रों की ${parsed.marksToUpsert.length} अंक प्रविष्टियाँ (${parsed.subjectsDetected.join(', ')}) सफलतापूर्वक Cloud पर सेव हो गई हैं!`
      : `⚠️ ${parsed.marksToUpsert.length} अंक लोकल सेव हो गए हैं, लेकिन Cloud Sync में देरी हुई — इंटरनेट आते ही ऑटो-सिंक होगा।`;
    setExamSaveBanner(msg);
    return { ok: true, message: msg };
  };

  const handleSaveImportedExamAttendance = async (
    parsed: ParseExamAttendanceResult
  ): Promise<{ ok: boolean; message: string }> => {
    if (!activeExam || !attSubject) {
      return { ok: false, message: 'कृपया परीक्षा और विषय चुनें।' };
    }

    updateAcademicOps((prev) => {
      const nextAtt = [...(prev.examAttendance || [])];
      const nextMarks = [...prev.examMarks];

      parsed.recordsToUpsert.forEach((rec) => {
        const aIdx = nextAtt.findIndex(
          (a) =>
            a.examId === rec.examId &&
            a.studentId === rec.studentId &&
            a.subject.trim().toLowerCase() === rec.subject.trim().toLowerCase()
        );
        if (aIdx >= 0) nextAtt[aIdx] = { ...rec, id: nextAtt[aIdx].id };
        else nextAtt.push(rec);

        if (rec.status === 'ABSENT') {
          const mIdx = nextMarks.findIndex(
            (m) =>
              m.examId === rec.examId &&
              m.studentId === rec.studentId &&
              m.subject.trim().toLowerCase() === rec.subject.trim().toLowerCase()
          );
          const sched = activeAttSchedule;
          const totalMax = (sched?.maxTheoryMarks ?? 80) + (sched?.maxPracticalMarks ?? 20);
          const absentMark = {
            id: mIdx >= 0 ? nextMarks[mIdx].id : generateId('mrk'),
            examId: rec.examId,
            studentId: rec.studentId,
            className: rec.className,
            subject: rec.subject,
            maxMarks: totalMax,
            maxTheoryMarks: sched?.maxTheoryMarks ?? 80,
            maxPracticalMarks: sched?.maxPracticalMarks ?? 20,
            theoryMarks: 0,
            practicalMarks: 0,
            obtainedMarks: 0,
            isAbsent: true,
            grade: 'AB',
            remarks: 'Absent in Exam',
          };
          if (mIdx >= 0) nextMarks[mIdx] = absentMark;
          else nextMarks.push(absentMark);
        }
      });

      return {
        ...prev,
        examAttendance: nextAtt,
        examMarks: nextMarks,
      };
    });

    const cloudSynced = await waitForCloudSave('academic_ops');
    setExamAttDrafts({});
    const msg = cloudSynced
      ? `✓ Excel से ${parsed.studentsMatched} छात्रों की परीक्षा उपस्थिति (P: ${parsed.counts.PRESENT}, A: ${parsed.counts.ABSENT}) Cloud पर सेव हो गई!`
      : `⚠️ ${parsed.studentsMatched} छात्रों की परीक्षा उपस्थिति लोकल सेव हो गई है — इंटरनेट आते ही Cloud पर ऑटो-सिंक होगा।`;
    setExamSaveBanner(msg);
    return { ok: true, message: msg };
  };

  // Safe Auto Marks Generator: Admin-only, NEVER creates new exams or modifies Date Sheets
  const [autoMinMarks, setAutoMinMarks] = useState(55);
  const [autoMaxMarks, setAutoMaxMarks] = useState(95);

  const executeAutoGenerateMarksForActiveExam = () => {
    if (!activeExam) return;
    const safeMin = Math.max(35, Math.min(94, Number(autoMinMarks) || 55));
    const safeMax = Math.max(safeMin + 1, Math.min(99, Number(autoMaxMarks) || 95));

    const res = generateAutoHalfYearlyAndAnnualMarks({
      students: studentsData.students,
      classes: coreDirectory.classes,
      subjects: coreDirectory.subjects,
      activeSession,
      existingExams: academicOps.exams,
      existingSchedules: academicOps.examSchedules || [],
      existingMarks: academicOps.examMarks,
      minMarks: safeMin,
      maxMarks: safeMax,
      targetMode: 'SINGLE_EXAM',
      singleExamId: activeExam.id,
      variationSalt: String(Date.now()).slice(-4),
      createMissingExamsAndSchedules: false,
    });

    updateAcademicOps((prev) => ({
      ...prev,
      examMarks: res.nextMarks,
    }));

    setMarksDrafts({});
    setExamSaveBanner(
      `✓ सफल! केवल चुनी गई परीक्षा "${activeExam.name} (${activeExam.className})" के ${res.studentsMarked} छात्रों के अंक (${res.marksGenerated} प्रविष्टियाँ) जोड़े गए। कोई नई परीक्षा या समय-सारणी नहीं बदली गई।`
    );
  };

  const handleAutoGenerateMarks55To95 = () => {
    if (!isAdminUser || !activeExam) return;
    setConfirmModal({
      title: 'चुनी गई परीक्षा के अंक ऑटो-भरें? (Auto-Fill Marks)',
      message: `यह केवल "${activeExam.name} (${activeExam.className})" के छात्रों के अंक ${autoMinMarks} से ${autoMaxMarks} के बीच भरेगा। इससे किसी अन्य कक्षा की कोई नई परीक्षा या समय-सारणी नहीं बनेगी। क्या आप आगे बढ़ना चाहते हैं?`,
      confirmLabel: 'हाँ, केवल इस परीक्षा के अंक भरें',
      tone: 'primary',
      onConfirm: () => {
        executeAutoGenerateMarksForActiveExam();
        setConfirmModal(null);
      },
    });
  };

  // 6. Tabulation Broadsheet & Ranks computation
  const studentBroadsheetRows = useMemo(() => {
    if (!activeExam) return [];
    const subjectsList = coreDirectory.subjects.map((s) => s.name);
    const passPct = activeExam.passingPercent || 33;

    const rawRows = examStudents.map((stu) => {
      let totalObt = 0;
      let totalMax = 0;
      let failedSubjects = 0;
      let absentCount = 0;

      const subjectCells = subjectsList.map((subName) => {
        const mark = academicOps.examMarks.find(
          (m) => m.examId === activeExam.id && m.studentId === stu.id && m.subject === subName
        );
        const att = examAttendances.find(
          (a) => a.examId === activeExam.id && a.studentId === stu.id && a.subject === subName
        );
        const sched = activeExamSchedules.find((s) => s.subject === subName);
        const subMax = mark?.maxMarks || (sched ? sched.maxTheoryMarks + sched.maxPracticalMarks : 100);
        const isAbs = Boolean(mark?.isAbsent || att?.status === 'ABSENT');
        const obt = isAbs ? 0 : mark?.obtainedMarks ?? 0;
        const hasEntry = Boolean(mark || isAbs);

        if (hasEntry) {
          totalObt += obt;
          totalMax += subMax;
          const subPct = subMax > 0 ? (obt / subMax) * 100 : 0;
          if (isAbs || subPct < passPct) {
            failedSubjects += 1;
          }
          if (isAbs) absentCount += 1;
        }

        return {
          subject: subName,
          hasEntry,
          isAbsent: isAbs,
          theory: mark?.theoryMarks,
          practical: mark?.practicalMarks,
          obtained: obt,
          max: subMax,
          grade: isAbs ? 'AB' : mark ? mark.grade || computeGrade((obt / subMax) * 100) : '—',
        };
      });

      const pct = totalMax > 0 ? (totalObt / totalMax) * 100 : 0;
      const passedAll = totalMax > 0 && failedSubjects === 0;
      const resultStatus: 'PASS' | 'SUPPLEMENTARY' | 'FAIL' | 'PENDING' =
        totalMax === 0
          ? 'PENDING'
          : failedSubjects === 0
          ? 'PASS'
          : failedSubjects === 1
          ? 'SUPPLEMENTARY'
          : 'FAIL';

      return {
        student: stu,
        subjectCells,
        totalObt,
        totalMax,
        pct,
        grade: totalMax > 0 ? computeGrade(pct) : '—',
        division: totalMax > 0 ? computeDivision(pct, passedAll) : '—',
        resultStatus,
        failedSubjects,
        absentCount,
        rank: 0,
      };
    });

    // Assign Class Ranks by descending percentage among passing students
    const sortedForRank = [...rawRows]
      .filter((r) => r.totalMax > 0 && r.resultStatus === 'PASS')
      .sort((a, b) => b.pct - a.pct);

    sortedForRank.forEach((r, idx) => {
      r.rank = idx + 1;
    });

    return rawRows;
  }, [activeExam, coreDirectory.subjects, examStudents, academicOps.examMarks, examAttendances, activeExamSchedules]);

  const handleExportBroadsheetCsv = () => {
    if (!activeExam) return;
    const subjectsList = coreDirectory.subjects.map((s) => s.name);
    const headers = [
      'Roll No',
      'Admission No',
      'Student Name',
      'Father Name',
      ...subjectsList,
      'Total Obtained',
      'Max Marks',
      'Percentage',
      'Grade',
      'Division',
      'Result',
      'Rank',
    ];
    const rows = studentBroadsheetRows.map((r) => [
      r.student.rollNo,
      r.student.admissionNo,
      `${r.student.firstName} ${r.student.lastName}`,
      r.student.fatherName,
      ...r.subjectCells.map((c) => (c.isAbsent ? 'AB' : c.hasEntry ? Number(c.obtained) : '-')),
      r.totalObt,
      r.totalMax,
      `${r.pct.toFixed(1)}%`,
      r.grade,
      r.division,
      r.resultStatus,
      r.rank > 0 ? r.rank : '-',
    ]);
    exportStyledExcelWorkbook(
      `MMPS_${activeExam.name.replace(/\s+/g, '_')}_${activeExam.className}_Broadsheet`,
      [
        {
          sheetName: `${activeExam.className}_Result`.slice(0, 31),
          reportTitle: `EXAMINATION RESULT BROADSHEET — ${activeExam.name.toUpperCase()}`,
          reportSubtitle: `Class: ${activeExam.className} · Academic Year: ${activeExam.academicYear || activeSession}`,
          schoolName: coreDirectory.settings.schoolName,
          schoolAddress: coreDirectory.settings.address,
          sessionLabel: activeExam.academicYear || activeSession,
          legendText: 'Green = PASS / A1-A2 / 1st Div | Amber = B1-B2 / 2nd Div | Red = FAIL / AB / E',
          theme: 'CRIMSON_DUES',
          orientation: 'landscape',
          headers,
          rows,
        },
      ]
    );
  };

  const schoolLogo = resolveDocumentLogo(coreDirectory.settings, mediaCache);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Top Header & Active Exam Selector Bar */}
      <div className="bg-gradient-to-r from-rose-50/90 via-white to-blue-50/90 border-2 border-rose-200/80 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-gradient-to-r from-[#D90429] to-rose-700 text-white text-[11px] font-extrabold uppercase shadow-2xs">
                A-to-Z Examination Controller
              </span>
              <span className="text-xs font-mono text-[#0018A8] font-bold">· Session {activeSession}</span>
            </div>
            <h1 className="text-xl font-extrabold text-[#0B1D51] mt-1">
              {lang === 'hi'
                ? 'परीक्षा नियंत्रण कक्ष — समय-सारणी, प्रवेश पत्र, परीक्षा उपस्थिति एवं प्रगति पत्रक'
                : 'Complete Examination Management — Date Sheet, Admit Cards, Attendance & Report Cards'}
            </h1>
          </div>

          {/* Global Active Exam & Class Switcher */}
          <div className="flex flex-wrap items-center gap-2 bg-gradient-to-r from-blue-50 to-indigo-50 p-2 rounded-xl border border-blue-200">
            <span className="text-xs font-extrabold text-[#0B1D51] pl-1">Active Exam:</span>
            <select
              value={activeExam?.id || ''}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="h-9 px-3 text-xs font-bold border border-blue-300 rounded-lg bg-white text-[#0B1D51]"
            >
              {visibleExams.length === 0 && (
                <option value="">
                  {isTeacherUser ? 'No Assigned Class Exam Available' : 'No Exam Created Yet'}
                </option>
              )}
              {visibleExams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} — {ex.className} ({ex.academicYear})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Royal Multi-Color Glossy 3D Sub-Tab Navigation Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[#e7d4b3]">
          {(
            [
              ['exams', '1. Exams & Terms (परीक्षाएं)', Award],
              ['datesheet', '2. Date Sheet (समय-सारणी)', Calendar],
              ['attendance', '3. Exam Attendance (परीक्षा उपस्थिति)', ClipboardCheck],
              ['seating', '4. Seating & Duty (बैठक/ड्यूटी)', Grid],
              ['marks', '5. Marks Entry (अंक प्रविष्टि)', FileText],
              ['results', '6. Broadsheet, Admit & Report Cards', Trophy],
              ['tc', '7. Transfer Certificate (TC)', Users],
              ['online_portal', '8. Online Result Link (फीस गेट)', Globe],
            ] as const
          )
            .filter(([id]) => allowedExamSubTabs.includes(id))
            .map(([id, label, Icon], idx) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                playRoyalTabSound();
                setSubTab(id);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-full cursor-pointer transition-all whitespace-nowrap ${getRoyalGlossyTabClass(idx, subTab === id)}`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Teacher Assigned Class & Subject Marks Restriction Banner */}
        {isTeacherUser && (
          <div className="pt-2.5 border-t border-rose-200/60">
            {isTeacherExamLocked ? (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-3.5 flex items-start gap-2.5 text-amber-950 text-xs">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    🔒 अभी आपको कोई कक्षा या विषय परीक्षा अंक प्रविष्टि के लिए आवंटित नहीं किया गया है।
                  </p>
                  <p className="text-amber-900 mt-0.5">
                    कृपया स्कूल एडमिन (Faculty → Assign Class) से अपनी कक्षा व विषय आवंटित करवाएं, ताकि आप अपनी आवंटित कक्षा के परीक्षा अंक भर सकें।
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-indigo-50/90 border border-indigo-200 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-extrabold text-indigo-950">
                    ✓ आवंटित परीक्षा कक्षाएं:
                  </span>
                  {teacherExamAccess.allowedClassNames.map((cls) => (
                    <span
                      key={cls}
                      className="px-2 py-0.5 rounded bg-white border border-indigo-300 text-indigo-900 font-bold text-[11px]"
                    >
                      {cls}
                    </span>
                  ))}
                  {activeExam && (
                    <>
                      <span className="text-indigo-400 font-bold mx-1">|</span>
                      <span className="font-extrabold text-purple-950">
                        {activeExam.className} के आवंटित विषय:
                      </span>
                      {visibleSubjectsForActiveExam.map((sub) => (
                        <span
                          key={sub.id}
                          className="px-2 py-0.5 rounded bg-purple-100 border border-purple-300 text-purple-900 font-bold text-[11px]"
                        >
                          {sub.name}
                        </span>
                      ))}
                    </>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-indigo-700">
                  केवल आवंटित कक्षा व विषय के ही अंक भरे जा सकते हैं
                </span>
              </div>
            )}
          </div>
        )}

        {/* Admin-Only Collapsible Auto Marks Tool (Safely restricted to Active Exam ONLY — never creates new exams or alters Date Sheets) */}
        {isAdminUser && activeExam && (
          <div className="pt-2.5 border-t border-rose-200/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowAdminAutoMarksTool((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 text-indigo-700" />
                <span>
                  {showAdminAutoMarksTool
                    ? 'Auto Marks Tool बंद करें'
                    : '⚙️ Admin Tool: इस चुनी गई परीक्षा के अंक ऑटो-भरें (Optional)'}
                </span>
              </button>
              <span className="text-[11px] text-slate-500 font-medium">
                🔒 सुरक्षा: अब कोई भी परीक्षा या समय-सारणी अपने-आप नहीं बनेगी।
              </span>
            </div>

            {showAdminAutoMarksTool && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 bg-indigo-50/70 p-3 rounded-xl border border-indigo-200">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold text-[#0B1D51]">
                    केवल "{activeExam.name} ({activeExam.className})" के अंक भरें:
                  </span>
                  <div className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-white px-2 py-1 rounded-lg border border-slate-300">
                    <span>Min:</span>
                    <input
                      type="number"
                      min={35}
                      max={94}
                      value={autoMinMarks}
                      onChange={(e) => setAutoMinMarks(Number(e.target.value))}
                      className="w-12 h-6 px-1 text-center font-mono font-extrabold border border-slate-200 rounded text-emerald-800"
                    />
                    <span>Max:</span>
                    <input
                      type="number"
                      min={40}
                      max={99}
                      value={autoMaxMarks}
                      onChange={(e) => setAutoMaxMarks(Number(e.target.value))}
                      className="w-12 h-6 px-1 text-center font-mono font-extrabold border border-slate-200 rounded text-[#0018A8]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAutoGenerateMarks55To95}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>इस परीक्षा ({activeExam.className}) के अंक ({autoMinMarks}–{autoMaxMarks}) भरें</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {examSaveBanner && subTab !== 'marks' && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-xs font-extrabold text-emerald-900 flex items-center justify-between shadow-xs">
          <span>{examSaveBanner}</span>
          <button
            type="button"
            onClick={() => setExamSaveBanner(null)}
            className="px-2 py-0.5 rounded bg-emerald-200/70 text-emerald-950 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 1: EXAMS & TERMS SETUP
         ===================================================================== */}
      {subTab === 'exams' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateExam}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-2xs"
          >
            <div className="border-b border-slate-100 pb-2.5">
              <h2 className="text-sm font-extrabold text-[#0B1D51]">
                Create New Examination (नई परीक्षा बनाएं)
              </h2>
              <p className="text-[11px] text-slate-500">
                Schedule Unit Test, Quarterly, Half-Yearly, Pre-Board, or Annual Exam.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Exam Title</label>
              <input
                required
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="e.g. Annual Examination 2026-27"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Exam Type (परीक्षा प्रकार)
                </label>
              </div>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value as Exam['examType'])}
                className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="UNIT_TEST">Unit Test (मासिक टेस्ट)</option>
                <option value="QUARTERLY">Quarterly (त्रैमासिक)</option>
                <option value="HALF_YEARLY">Half Yearly (अर्धवार्षिक)</option>
                <option value="PRE_BOARD">Pre-Board (प्री-बोर्ड)</option>
                <option value="ANNUAL">Annual (वार्षिक परीक्षा)</option>
              </select>
            </div>

            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-extrabold text-[#0B1D51]">
                  कक्षाएँ चुनें (Select Classes: {selectedCreateClasses.length})
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const cls3To8 = coreDirectory.classes
                        .map((c) => c.name)
                        .filter((n) => /^Class\s*[3-8]$/i.test(n.trim()));
                      setSelectedCreateClasses(cls3To8);
                    }}
                    className="px-2 py-0.5 rounded bg-[#0018A8] text-white text-[10px] font-bold cursor-pointer"
                  >
                    Class 3–8
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCreateClasses(coreDirectory.classes.map((c) => c.name))
                    }
                    className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10px] font-bold cursor-pointer"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCreateClasses([])}
                    className="px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-600 text-[10px] font-bold cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {coreDirectory.classes.map((c) => {
                  const checked = selectedCreateClasses.includes(c.name);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setExamClass(c.name);
                          if (e.target.checked) {
                            setSelectedCreateClasses((prev) =>
                              prev.includes(c.name) ? prev : [...prev, c.name]
                            );
                          } else {
                            setSelectedCreateClasses((prev) => prev.filter((x) => x !== c.name));
                          }
                        }}
                        className="rounded"
                      />
                      <span className="truncate">{c.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Default Shift Time</label>
                <input
                  value={examShiftTime}
                  onChange={(e) => setExamShiftTime(e.target.value)}
                  placeholder="10:30 AM - 12:30 PM"
                  className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pass %</label>
                <input
                  type="number"
                  value={passingPercent}
                  onChange={(e) => setPassingPercent(Number(e.target.value))}
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Default Exam Hall / Room</label>
              <input
                value={examRoomNo}
                onChange={(e) => setExamRoomNo(e.target.value)}
                placeholder="Hall-1 / Room 101"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={selectedCreateClasses.length === 0}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D90429] to-[#0018A8] disabled:opacity-50 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>
                {selectedCreateClasses.length > 1
                  ? `${selectedCreateClasses.length} चुनी गई कक्षाओं के लिए परीक्षा बनाएं`
                  : selectedCreateClasses.length === 1
                  ? `${selectedCreateClasses[0]} के लिए परीक्षा बनाएं`
                  : 'कृपया कम से कम 1 कक्षा चुनें'}
              </span>
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold text-[#0B1D51]">
                    Scheduled Examinations ({filteredScheduledExams.length} / {academicOps.exams.length})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Click any exam to configure Date Sheet, mark Exam Hall Attendance, or enter Marks.
                  </p>
                </div>
                <select
                  value={examListFilter}
                  onChange={(e) => setExamListFilter(e.target.value)}
                  className="h-8 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50 text-[#0B1D51]"
                >
                  <option value="ALL">सभी कक्षाएँ (All Classes — {academicOps.exams.length})</option>
                  {flaggedAutoOrDuplicateIds.size > 0 && (
                    <option value="FLAGGED">
                      ⚠️ केवल ऑटो / डबल परीक्षाएँ ({flaggedAutoOrDuplicateIds.size})
                    </option>
                  )}
                  {Array.from(new Set(academicOps.exams.map((e) => e.className))).map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              {/* Bulk Cleanup & Duplicate Removal Toolbar */}
              {academicOps.exams.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={
                          filteredScheduledExams.length > 0 &&
                          filteredScheduledExams.every((ex) =>
                            selectedExamIdsForBulk.includes(ex.id)
                          )
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedExamIdsForBulk(filteredScheduledExams.map((ex) => ex.id));
                          } else {
                            setSelectedExamIdsForBulk([]);
                          }
                        }}
                        className="rounded"
                      />
                      <span>सब चुनें (Select Visible)</span>
                    </label>

                    {flaggedAutoOrDuplicateIds.size > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedExamIdsForBulk(Array.from(flaggedAutoOrDuplicateIds))
                        }
                        className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold border border-amber-300 cursor-pointer"
                      >
                        ⚠️ ऑटो / डबल परीक्षाएँ चुनें ({flaggedAutoOrDuplicateIds.size})
                      </button>
                    )}

                    {selectedExamIdsForBulk.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedExamIdsForBulk([])}
                        className="px-2 py-1 rounded-lg text-slate-600 hover:bg-slate-200 font-bold cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {selectedExamIdsForBulk.length > 0 && (
                    <button
                      type="button"
                      onClick={handleBulkDeleteSelectedExams}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-extrabold cursor-pointer shadow-2xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>चुनी गई {selectedExamIdsForBulk.length} परीक्षाएँ हटाएँ (Delete Selected)</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {filteredScheduledExams.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No examinations scheduled yet. Use the form on the left to create an exam.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredScheduledExams.map((ex) => {
                  const exSchedCount = schedules.filter((s) => s.examId === ex.id).length;
                  const exMarksCount = academicOps.examMarks.filter((m) => m.examId === ex.id).length;
                  const isSelected = activeExam?.id === ex.id;
                  const isChecked = selectedExamIdsForBulk.includes(ex.id);
                  const isAuto = autoGeneratedExamIds.has(ex.id);
                  const isDup = duplicateExamIds.has(ex.id);
                  return (
                    <div
                      key={ex.id}
                      className={`p-4 flex flex-wrap items-center justify-between gap-3 text-xs transition-colors ${
                        isChecked
                          ? 'bg-red-50/70'
                          : isSelected
                          ? 'bg-blue-50/50'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedExamIdsForBulk((prev) =>
                                prev.includes(ex.id) ? prev : [...prev, ex.id]
                              );
                            } else {
                              setSelectedExamIdsForBulk((prev) =>
                                prev.filter((id) => id !== ex.id)
                              );
                            }
                          }}
                          className="mt-1 rounded cursor-pointer"
                          title="Select for Bulk Delete"
                        />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-[#0B1D51] text-sm">
                              {ex.name} — <span className="text-[#D90429]">{ex.className}</span>
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                              {ex.examType || 'ANNUAL'}
                            </span>
                            {isAuto && (
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                                Auto-Generated
                              </span>
                            )}
                            {isDup && (
                              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-extrabold">
                                Duplicate
                              </span>
                            )}
                            <select
                              value={ex.status || 'UPCOMING'}
                              onChange={(e) =>
                                handleUpdateExamStatus(ex.id, e.target.value as Exam['status'])
                              }
                              className="h-6 px-2 rounded border border-slate-200 text-[10px] font-bold bg-white text-[#0018A8]"
                            >
                              <option value="UPCOMING">UPCOMING</option>
                              <option value="ONGOING">ONGOING</option>
                              <option value="COMPLETED">COMPLETED</option>
                              <option value="RESULT_PUBLISHED">RESULT PUBLISHED</option>
                            </select>
                          </div>
                          <p className="text-slate-500 font-mono text-[11px]">
                            📅 {ex.startDate} to {ex.endDate} · ⏰ {ex.shiftTime || '09:00 AM - 12:00 PM'} · 🏛️{' '}
                            {ex.roomNo || 'Hall-1'} · Date Sheet: <strong>{exSchedCount} subjects</strong> · Marks:{' '}
                            <strong>{exMarksCount} entries</strong>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExamId(ex.id);
                            setSubTab('datesheet');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-[#0018A8] font-bold cursor-pointer hover:bg-blue-100"
                        >
                          Date Sheet
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExamId(ex.id);
                            setSubTab('attendance');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 font-bold cursor-pointer hover:bg-emerald-100"
                        >
                          Attendance
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExamId(ex.id);
                            setSubTab('marks');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0B1D51] text-white font-bold cursor-pointer hover:bg-[#0018A8]"
                        >
                          Enter Marks
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExamId(ex.id);
                            setSubTab('results');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#D90429] text-white font-bold cursor-pointer hover:bg-red-700"
                        >
                          Results &amp; Admit Cards
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExam(ex)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          title="Delete Exam"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 2: SUBJECT-WISE DATE SHEET & EXAM TIMETABLE
         ===================================================================== */}
      {subTab === 'datesheet' && (
        <div className="space-y-5">
          {!activeExam ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Please create an examination in Step 1 first.
            </div>
          ) : (
            <>
              {/* Quick Add / Auto-Generate Date Sheet Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-[#0B1D51]">
                      Subject-Wise Date Sheet &amp; Timetable — {activeExam.name} ({activeExam.className})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Set exam dates, shift timings, room numbers, invigilators, and theory/practical marks breakdown.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeExamSchedules.length > 0 && siblingExamsSameTitle.length > 0 && (
                      <button
                        type="button"
                        onClick={handleCopyDateSheetToSiblingClasses}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer shadow-sm"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          अन्य {siblingExamsSameTitle.length} कक्षाओं में कॉपी करें (Copy Date Sheet)
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAutoGenerateDateSheet}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-bold cursor-pointer shadow-sm"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>1-Click Auto-Generate All Subjects Date Sheet</span>
                    </button>
                    <button
                      type="button"
                      disabled={activeExamSchedules.length === 0}
                      onClick={() => setPrintReport({ mode: 'DATE_SHEET' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Official Date Sheet (समय-सारणी प्रिंट)</span>
                    </button>
                  </div>
                </div>

                {/* Add / Update Single Subject Schedule Form */}
                <form onSubmit={handleAddDateSheetRow} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Subject</label>
                    <select
                      value={dsSubject}
                      onChange={(e) => setDsSubject(e.target.value)}
                      className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white font-semibold"
                    >
                      {coreDirectory.subjects.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Exam Date</label>
                    <input
                      type="date"
                      value={dsDate}
                      onChange={(e) => setDsDate(e.target.value)}
                      className="w-full h-9 px-2 font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Shift</label>
                    <select
                      value={dsShift}
                      onChange={(e) => setDsShift(e.target.value as 'MORNING' | 'AFTERNOON')}
                      className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="MORNING">Morning (प्रातः)</option>
                      <option value="AFTERNOON">Afternoon (दोपहर)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Start - End Time</label>
                    <div className="flex gap-1">
                      <input
                        value={dsStartTime}
                        onChange={(e) => setDsStartTime(e.target.value)}
                        placeholder="09:00 AM"
                        className="w-1/2 h-9 px-1.5 font-mono text-[11px] border border-slate-300 rounded-lg"
                      />
                      <input
                        value={dsEndTime}
                        onChange={(e) => setDsEndTime(e.target.value)}
                        placeholder="12:00 PM"
                        className="w-1/2 h-9 px-1.5 font-mono text-[11px] border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Hall / Room</label>
                    <input
                      value={dsRoomNo}
                      onChange={(e) => setDsRoomNo(e.target.value)}
                      placeholder="Hall-1"
                      className="w-full h-9 px-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Invigilator (वीक्षक)</label>
                    <input
                      list="faculty-list-ds"
                      value={dsInvigilator}
                      onChange={(e) => setDsInvigilator(e.target.value)}
                      placeholder="Teacher Name"
                      className="w-full h-9 px-2 border border-slate-300 rounded-lg"
                    />
                    <datalist id="faculty-list-ds">
                      {coreDirectory.teachers.map((t) => (
                        <option key={t.id} value={t.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Theory + Prac Max</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        value={dsMaxTheory}
                        onChange={(e) => setDsMaxTheory(Number(e.target.value))}
                        title="Max Theory Marks"
                        className="w-1/2 h-9 px-1.5 font-mono border border-slate-300 rounded-lg"
                      />
                      <input
                        type="number"
                        value={dsMaxPractical}
                        onChange={(e) => setDsMaxPractical(Number(e.target.value))}
                        title="Max Practical Marks"
                        className="w-1/2 h-9 px-1.5 font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full h-9 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white font-bold cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Subject</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Editable Date Sheet Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                {activeExamSchedules.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-sm text-slate-600 font-semibold">
                      No subject schedule added for {activeExam.name} ({activeExam.className}) yet.
                    </p>
                    <button
                      type="button"
                      onClick={handleAutoGenerateDateSheet}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-bold cursor-pointer"
                    >
                      <Wand2 className="w-4 h-4" />
                      <span>Auto-Generate Complete Date Sheet Now</span>
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#0B1D51] text-white text-[11px] uppercase">
                          <th className="py-3 px-3">S.No</th>
                          <th className="py-3 px-3">Subject &amp; Code</th>
                          <th className="py-3 px-3">Exam Date</th>
                          <th className="py-3 px-3">Day (दिन)</th>
                          <th className="py-3 px-3">Timing</th>
                          <th className="py-3 px-3">Room / Hall</th>
                          <th className="py-3 px-3">Invigilator (वीक्षक)</th>
                          <th className="py-3 px-3">Theory / Prac</th>
                          <th className="py-3 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeExamSchedules.map((sch, index) => (
                          <tr key={sch.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-500">{index + 1}</td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-[#0B1D51]">{sch.subject}</div>
                              <div className="text-[10px] font-mono text-slate-500">Code: {sch.SubjectCode || '—'}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="date"
                                value={sch.examDate}
                                onChange={(e) => handleUpdateScheduleField(sch.id, 'examDate', e.target.value)}
                                className="h-8 px-2 font-mono border border-slate-200 rounded bg-white text-xs"
                              />
                            </td>
                            <td className="py-2.5 px-3 font-medium text-slate-700">{sch.dayName}</td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1">
                                <input
                                  value={sch.startTime}
                                  onChange={(e) => handleUpdateScheduleField(sch.id, 'startTime', e.target.value)}
                                  className="w-20 h-8 px-1.5 font-mono border border-slate-200 rounded text-[11px]"
                                />
                                <span>-</span>
                                <input
                                  value={sch.endTime}
                                  onChange={(e) => handleUpdateScheduleField(sch.id, 'endTime', e.target.value)}
                                  className="w-20 h-8 px-1.5 font-mono border border-slate-200 rounded text-[11px]"
                                />
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                value={sch.roomNo}
                                onChange={(e) => handleUpdateScheduleField(sch.id, 'roomNo', e.target.value)}
                                className="w-24 h-8 px-2 border border-slate-200 rounded text-xs"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                list="faculty-list-ds"
                                value={sch.invigilatorName}
                                onChange={(e) => handleUpdateScheduleField(sch.id, 'invigilatorName', e.target.value)}
                                className="w-36 h-8 px-2 border border-slate-200 rounded text-xs"
                              />
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={sch.maxTheoryMarks}
                                  onChange={(e) =>
                                    handleUpdateScheduleField(sch.id, 'maxTheoryMarks', Number(e.target.value))
                                  }
                                  className="w-14 h-8 px-1.5 border border-slate-200 rounded text-center"
                                />
                                <span>+</span>
                                <input
                                  type="number"
                                  value={sch.maxPracticalMarks}
                                  onChange={(e) =>
                                    handleUpdateScheduleField(sch.id, 'maxPracticalMarks', Number(e.target.value))
                                  }
                                  className="w-14 h-8 px-1.5 border border-slate-200 rounded text-center"
                                />
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAttSubject(sch.subject);
                                    setSubTab('attendance');
                                  }}
                                  className="px-2 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px] cursor-pointer"
                                >
                                  Attendance
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteScheduleRow(sch.id)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 3: SUBJECT-WISE EXAM HALL ATTENDANCE & ANSWER SHEET REGISTER
         ===================================================================== */}
      {subTab === 'attendance' && (
        <div className="space-y-4">
          {!activeExam ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Create an examination first to mark subject-wise exam attendance.
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase">Select Paper / Subject</label>
                      <select
                        value={attSubject}
                        onChange={(e) => setAttSubject(e.target.value)}
                        className="h-9 px-3 text-xs font-bold border border-slate-300 rounded-lg bg-white text-[#0B1D51] mt-0.5"
                      >
                        {visibleSubjectsForActiveExam.length === 0 ? (
                          <option value="">No Assigned Subject</option>
                        ) : (
                          visibleSubjectsForActiveExam.map((sub) => (
                            <option key={sub.id} value={sub.name}>
                              {sub.name}
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div className="text-xs bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200">
                      <span className="text-slate-500">Scheduled Date:</span>{' '}
                      <strong className="font-mono text-[#0018A8]">
                        {activeAttSchedule?.examDate || activeExam.startDate} ({activeAttSchedule?.dayName || getDayNameBilingual(activeExam.startDate)})
                      </strong>{' '}
                      · <span className="text-slate-500">Room:</span>{' '}
                      <strong>{activeAttSchedule?.roomNo || activeExam.roomNo || 'Hall-1'}</strong> ·{' '}
                      <span className="text-slate-500">Invigilator:</span>{' '}
                      <strong>{activeAttSchedule?.invigilatorName || 'Assigned Teacher'}</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-semibold text-slate-600">Copy Prefix:</span>
                      <input
                        value={attSerialPrefix}
                        onChange={(e) => setAttSerialPrefix(e.target.value)}
                        className="w-24 h-9 px-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleMarkAllExamPresent}
                      className="px-3.5 py-2 rounded-xl border-2 border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold cursor-pointer"
                    >
                      ✓ Select All Present &amp; Copy No.
                    </button>
                    {pendingExamAttCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setExamAttDrafts({})}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCommitExamAttendanceChanges}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-extrabold cursor-pointer shadow-sm ${
                        pendingExamAttCount > 0
                          ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] ring-2 ring-amber-300'
                          : 'bg-[#0018A8] hover:bg-[#0B1D51]'
                      }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        परीक्षा उपस्थिति सहेजें (Save Changes
                        {pendingExamAttCount > 0 ? ` • ${pendingExamAttCount}` : ''})
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isTeacherExamLocked || !activeExam || !attSubject}
                      onClick={() => setExcelModalMode('EXAM_ATTENDANCE')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel फॉर्मेट / अपलोड</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintReport({ mode: 'EXAM_ATTENDANCE_SHEET' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] text-white text-xs font-bold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Hall Sign Sheet</span>
                    </button>
                  </div>
                </div>

                {/* Summary KPI Counters for Current Paper */}
                {(() => {
                  const total = examStudents.length;
                  let present = 0;
                  let absent = 0;
                  let leave = 0;
                  examStudents.forEach((stu) => {
                    const rec = getStudentExamAttendance(stu.id, attSubject);
                    if (!rec || rec.status === 'PRESENT') present += 1;
                    else if (rec.status === 'ABSENT') absent += 1;
                    else leave += 1;
                  });
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <p className="text-[11px] text-slate-500 font-semibold">Total Registered ({activeExam.className})</p>
                        <p className="text-lg font-extrabold text-[#0B1D51] font-mono">{total}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                        <p className="text-[11px] text-emerald-700 font-semibold">Present in Exam Hall (उपस्थित)</p>
                        <p className="text-lg font-extrabold text-emerald-800 font-mono">{present}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                        <p className="text-[11px] text-[#D90429] font-semibold">Absent in Paper (अनुपस्थित)</p>
                        <p className="text-lg font-extrabold text-[#D90429] font-mono">{absent}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                        <p className="text-[11px] text-amber-800 font-semibold">Medical / Leave / UFM</p>
                        <p className="text-lg font-extrabold text-amber-900 font-mono">{leave}</p>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                {examStudents.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    No students enrolled in {activeExam.className}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#0B1D51] text-white text-[11px] uppercase">
                          <th className="py-3 px-4">Roll No</th>
                          <th className="py-3 px-3">Adm No</th>
                          <th className="py-3 px-3">Candidate Name</th>
                          <th className="py-3 px-3">Exam Attendance Status</th>
                          <th className="py-3 px-3">Answer Sheet / Copy No. (उत्तर पुस्तिका क्र.)</th>
                          <th className="py-3 px-3">Seat / Bench No.</th>
                          <th className="py-3 px-4">Invigilator Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {examStudents.map((stu, idx) => {
                          const rec = getStudentExamAttendance(stu.id, attSubject);
                          const status = rec?.status || 'PRESENT';
                          return (
                            <tr key={stu.id} className={status === 'ABSENT' ? 'bg-red-50/40' : 'hover:bg-slate-50'}>
                              <td className="py-2.5 px-4 font-mono font-bold text-[#0018A8]">{stu.rollNo}</td>
                              <td className="py-2.5 px-3 font-mono text-slate-600">{stu.admissionNo}</td>
                              <td className="py-2.5 px-3 font-bold text-slate-900">
                                <div>
                                  {stu.firstName} {stu.lastName}
                                </div>
                                <div className="text-[10.5px] font-medium text-slate-600 mt-0.5">
                                  पिता (F): {stu.fatherName || '—'}
                                  {getStudentAddressLabel(stu) && (
                                    <span className="text-slate-500">
                                      {' '}· 📍 {getStudentAddressLabel(stu)}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="inline-flex items-center gap-1">
                                  {(
                                    [
                                      ['PRESENT', 'P (उपस्थित)', 'bg-emerald-600 text-white'],
                                      ['ABSENT', 'AB (अनुपस्थित)', 'bg-[#D90429] text-white'],
                                      ['LEAVE', 'LEAVE', 'bg-amber-600 text-white'],
                                    ] as const
                                  ).map(([st, lbl, activeCls]) => (
                                    <button
                                      key={st}
                                      type="button"
                                      onClick={() => handleUpsertExamAttendance(stu, { status: st })}
                                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer border ${
                                        status === st
                                          ? `${activeCls} border-transparent`
                                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                                      }`}
                                    >
                                      {lbl}
                                    </button>
                                  ))}
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  value={rec?.answerSheetNo ?? ''}
                                  onChange={(e) =>
                                    handleUpsertExamAttendance(stu, { answerSheetNo: e.target.value })
                                  }
                                  placeholder={`${attSerialPrefix}${1001 + idx}`}
                                  className="w-36 h-8 px-2.5 font-mono text-xs border border-slate-200 rounded-lg bg-white"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  value={rec?.seatNo ?? ''}
                                  onChange={(e) => handleUpsertExamAttendance(stu, { seatNo: e.target.value })}
                                  placeholder={`R${(idx % 4) + 1}-B${Math.floor(idx / 4) + 1}`}
                                  className="w-24 h-8 px-2 font-mono text-xs border border-slate-200 rounded-lg bg-white"
                                />
                              </td>
                              <td className="py-2.5 px-4">
                                <input
                                  value={rec?.remarks ?? ''}
                                  onChange={(e) => handleUpsertExamAttendance(stu, { remarks: e.target.value })}
                                  placeholder="Optional note"
                                  className="w-full h-8 px-2 text-xs border border-slate-200 rounded-lg bg-white"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 4: SEATING PLAN & INVIGILATION DUTY CHART
         ===================================================================== */}
      {subTab === 'seating' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Visual Exam Hall Seating Arrangement */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-[#0B1D51]">
                  Exam Hall Seating Plan Generator (परीक्षा कक्ष बैठक व्यवस्था)
                </h2>
                <p className="text-xs text-slate-500">
                  Auto-arrange class roll numbers across benches &amp; rows for room door display.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintReport({ mode: 'SEATING_PLAN' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] text-white text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Room Seating Chart</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Hall / Room Name</label>
                <input
                  value={seatingRoom}
                  onChange={(e) => setSeatingRoom(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Row Columns (कतारें)</label>
                <select
                  value={seatingCols}
                  onChange={(e) => setSeatingCols(Number(e.target.value))}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value={2}>2 Rows</option>
                  <option value={3}>3 Rows</option>
                  <option value={4}>4 Rows</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Candidates per Bench</label>
                <select
                  value={studentsPerBench}
                  onChange={(e) => setStudentsPerBench(Number(e.target.value) as 1 | 2)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value={1}>1 Student / Bench</option>
                  <option value={2}>2 Students / Bench</option>
                </select>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 text-white text-center text-xs font-bold tracking-wider uppercase">
              📋 BLACKBOARD / INVIGILATOR PODIUM — {seatingRoom} ({activeExam?.className || 'Class'})
            </div>

            {examStudents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No students in {activeExam?.className || 'selected class'} to arrange on benches.
              </div>
            ) : (
              <div
                className="grid gap-3"
                style={{ gridTemplateColumns: `repeat(${seatingCols}, minmax(0, 1fr))` }}
              >
                {(() => {
                  const benches: Student[][] = [];
                  for (let i = 0; i < examStudents.length; i += studentsPerBench) {
                    benches.push(examStudents.slice(i, i + studentsPerBench));
                  }
                  return benches.map((pair, bIdx) => (
                    <div
                      key={`bench_${bIdx}`}
                      className="p-2.5 rounded-xl border-2 border-[#0B1D51]/20 bg-slate-50 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#0018A8] border-b border-slate-200 pb-1">
                        <span>BENCH #{bIdx + 1}</span>
                        <span>R{(bIdx % seatingCols) + 1}</span>
                      </div>
                      {pair.map((stu) => (
                        <div
                          key={stu.id}
                          className="p-1.5 rounded bg-white border border-slate-200 text-[11px] flex items-center justify-between gap-1"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 truncate block">
                              {stu.firstName} {stu.lastName}
                            </span>
                            <span className="text-[9.5px] text-slate-500 truncate block">
                              F: {stu.fatherName || '—'}
                              {getStudentAddressLabel(stu) ? ` · ${getStudentAddressLabel(stu)}` : ''}
                            </span>
                          </div>
                          <span className="px-1.5 py-0.5 rounded bg-red-50 text-[#D90429] font-mono font-bold text-[10px] shrink-0">
                            Roll {stu.rollNo}
                          </span>
                        </div>
                      ))}
                    </div>
                  ));
                })()}
              </div>
            )}
          </div>

          {/* Right: Invigilator Duty Chart */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-[#0B1D51]">
                  Invigilator Duty Register (वीक्षक ड्यूटी चार्ट)
                </h2>
                <p className="text-xs text-slate-500">
                  Date-wise teacher invigilation duties synced from Date Sheet.
                </p>
              </div>
              <button
                type="button"
                disabled={schedules.length === 0}
                onClick={() => setPrintReport({ mode: 'INVIGILATION_CHART' })}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D90429] disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Duty Order</span>
              </button>
            </div>

            {activeExamSchedules.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Create the Date Sheet in Tab 2 to auto-populate Invigilator Duties.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {activeExamSchedules.map((sch) => (
                  <div key={sch.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-[#0B1D51]">
                        {sch.invigilatorName || 'Unassigned Teacher'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {sch.subject} ({sch.className}) · Room: <strong>{sch.roomNo}</strong>
                      </p>
                    </div>
                    <div className="text-right font-mono text-[11px]">
                      <div className="font-bold text-[#D90429]">{sch.examDate}</div>
                      <div className="text-slate-500">
                        {sch.startTime} - {sch.endTime}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 5: ADVANCED MARKS ENTRY (SINGLE SUBJECT + ALL-SUBJECTS MATRIX)
         ===================================================================== */}
      {subTab === 'marks' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
            <div className="flex flex-wrap items-center gap-3">
              {/* Toggle Single Subject vs All-Subjects Master Grid */}
              <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
                <button
                  type="button"
                  onClick={() => setMarksEntryMode('SINGLE_SUBJECT')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    marksEntryMode === 'SINGLE_SUBJECT'
                      ? 'bg-[#0B1D51] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Subject-Wise (Theory + Practical)
                </button>
                <button
                  type="button"
                  onClick={() => setMarksEntryMode('ALL_SUBJECTS_GRID')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    marksEntryMode === 'ALL_SUBJECTS_GRID'
                      ? 'bg-[#D90429] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All-Subjects Master Matrix (सभी विषय एक साथ)
                </button>
              </div>

              {marksEntryMode === 'SINGLE_SUBJECT' && (
                <>
                  <select
                    value={selectedSubject}
                    onChange={(e) => {
                      const sub = e.target.value;
                      setSelectedSubject(sub);
                      const sch = activeExamSchedules.find((s) => s.subject === sub);
                      if (sch) {
                        setMaxTheoryMarks(sch.maxTheoryMarks);
                        setMaxPracticalMarks(sch.maxPracticalMarks);
                      }
                    }}
                    className="h-9 px-3 text-xs font-bold border border-slate-300 rounded-lg bg-white text-[#0B1D51]"
                  >
                    {visibleSubjectsForActiveExam.length === 0 ? (
                      <option value="">No Assigned Subject</option>
                    ) : (
                      visibleSubjectsForActiveExam.map((sub) => (
                        <option key={sub.id} value={sub.name}>
                          {sub.name}
                        </option>
                      ))
                    )}
                  </select>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-slate-500 font-semibold">Theory Max:</span>
                    <input
                      type="number"
                      value={maxTheoryMarks}
                      onChange={(e) => setMaxTheoryMarks(Number(e.target.value))}
                      className="w-16 h-9 px-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                    <span className="text-slate-500 font-semibold">+ Prac/Proj Max:</span>
                    <input
                      type="number"
                      value={maxPracticalMarks}
                      onChange={(e) => setMaxPracticalMarks(Number(e.target.value))}
                      className="w-16 h-9 px-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                    <div className="flex flex-wrap items-center gap-1 ml-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMaxTheoryMarks(60);
                          setMaxPracticalMarks(20);
                        }}
                        title="RSK MP वार्षिक/अर्धवार्षिक: 60 लिखित + 20 प्रोजेक्ट"
                        className={`px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer transition-colors ${
                          maxTheoryMarks === 60 && maxPracticalMarks === 20
                            ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51]'
                            : 'bg-indigo-50 text-[#0B1D51] border-indigo-200 hover:bg-indigo-100'
                        }`}
                      >
                        RSK 60+20
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMaxTheoryMarks(80);
                          setMaxPracticalMarks(20);
                        }}
                        title="RSK MP कुल 100 अंक (60 वार्षिक + 20 अर्धवार्षिक = 80 लिखित + 20 प्रोजेक्ट)"
                        className={`px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer transition-colors ${
                          maxTheoryMarks === 80 && maxPracticalMarks === 20
                            ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51]'
                            : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        RSK 80+20
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMaxTheoryMarks(20);
                          setMaxPracticalMarks(0);
                        }}
                        title="RSK MP मासिक मूल्यांकन (20 अंक)"
                        className={`px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer transition-colors ${
                          maxTheoryMarks === 20 && maxPracticalMarks === 0
                            ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51]'
                            : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        मासिक 20
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMaxTheoryMarks(20);
                          setMaxPracticalMarks(30);
                        }}
                        title="बालवाटिका (Nursery/LKG/UKG): 20 लिखित + 30 मौखिक/गतिविधि = 50 अंक"
                        className={`px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer transition-colors ${
                          maxTheoryMarks === 20 && maxPracticalMarks === 30
                            ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51]'
                            : 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        FLN 20+30
                      </button>
                    </div>
                  </div>
                </>
              )}
              {activeExam && (() => {
                const rskRule = detectRskClassTier(activeExam.className);
                return (
                  <div className="w-full mt-1 px-2.5 py-1 rounded-lg bg-amber-50/90 border border-amber-200 text-[10.5px] font-bold text-[#0B1D51] flex flex-wrap items-center justify-between gap-2">
                    <span>
                      🏛️ MP राज्य शिक्षा केंद्र (RSKMP) — {rskRule.tierNameHi}: {rskRule.promotionPolicyHi}
                    </span>
                    <span className="text-rose-700 font-extrabold">
                      न्यूनतम उत्तीर्ण: {rskRule.minPassingPercent}%
                      {rskRule.separateWrittenProjectPass
                        ? ` (लिखित ≥${rskRule.writtenMinPassMarks}/${rskRule.writtenMax} व प्रोजेक्ट ≥${rskRule.projectMinPassMarks}/${rskRule.projectMax} पृथक अनिवार्य)`
                        : ''}
                    </span>
                  </div>
                );
              })()}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeExam && (
                <>
                  <button
                    type="button"
                    disabled={isTeacherExamLocked || examStudents.length === 0}
                    onClick={() => {
                      const fname = downloadExamMarksExcelTemplate({
                        exam: activeExam,
                        mode: marksEntryMode === 'SINGLE_SUBJECT' ? 'SINGLE_SUBJECT' : 'ALL_SUBJECTS',
                        subjects: examSubjectSpecs,
                        singleSubject: activeSingleSubjectSpec,
                        students: examStudents,
                        existingMarks: academicOps.examMarks,
                        existingExamAttendance: examAttendances,
                      });
                      setExamSaveBanner(
                        `✓ Excel फॉर्मेट "${fname}" डाउनलोड हो गया है! इसमें अंक भरें और "Excel से अंक अपलोड करें" बटन से अपलोड करें।`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-extrabold cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Excel फॉर्मेट डाउनलोड</span>
                  </button>
                  <button
                    type="button"
                    disabled={isTeacherExamLocked || examStudents.length === 0}
                    onClick={() => setExcelModalMode('EXAM_MARKS')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:opacity-95 text-white text-xs font-extrabold cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Excel से अंक अपलोड करें</span>
                  </button>
                </>
              )}
              {isAdminUser && activeExam && (
                <button
                  type="button"
                  onClick={handleAutoGenerateMarks55To95}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>⚡ इस परीक्षा के अंक ({autoMinMarks}–{autoMaxMarks}) ऑटो भरें</span>
                </button>
              )}
              {pendingMarksCount > 0 && (
                <button
                  type="button"
                  onClick={() => setMarksDrafts({})}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>रद्द करें (Reset)</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCommitMarksChanges}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-extrabold cursor-pointer shadow-sm transition-all ${
                  pendingMarksCount > 0
                    ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] ring-2 ring-amber-300'
                    : 'bg-[#0018A8] hover:bg-[#0B1D51]'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  अंक सहेजें (Save Marks Changes
                  {pendingMarksCount > 0 ? ` • ${pendingMarksCount}` : ''})
                </span>
              </button>
            </div>
          </div>

          {examSaveBanner && (
            <div className="mx-4 mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-extrabold text-emerald-900 flex items-center justify-between">
              <span>{examSaveBanner}</span>
              <button
                type="button"
                onClick={() => setExamSaveBanner(null)}
                className="px-2 py-0.5 rounded bg-emerald-200/70 text-emerald-950 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {!activeExam ? (
            <div className="p-8 text-center text-sm text-slate-500">Create an exam first to enter marks.</div>
          ) : examStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No students found in {activeExam.className}.
            </div>
          ) : marksEntryMode === 'SINGLE_SUBJECT' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white text-[11px] uppercase">
                    <th className="py-3 px-4">Roll No</th>
                    <th className="py-3 px-3">Student Name</th>
                    <th className="py-3 px-3">Exam Attendance</th>
                    <th className="py-3 px-3">Theory (/{maxTheoryMarks})</th>
                    <th className="py-3 px-3">Practical/Proj (/{maxPracticalMarks})</th>
                    <th className="py-3 px-3">Total (/{maxTheoryMarks + maxPracticalMarks})</th>
                    <th className="py-3 px-3">Grade &amp; Status</th>
                    <th className="py-3 px-4">Teacher Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {examStudents.map((s) => {
                    const existing = academicOps.examMarks.find(
                      (m) =>
                        m.examId === activeExam.id &&
                        m.studentId === s.id &&
                        m.subject === selectedSubject
                    );
                    const draftKey = `${activeExam.id}:::${s.id}:::${selectedSubject}`;
                    const draft = marksDrafts[draftKey];
                    const att = getStudentExamAttendance(s.id, selectedSubject);
                    const isAbs = Boolean(existing?.isAbsent || att?.status === 'ABSENT');
                    const thVal =
                      draft !== undefined
                        ? draft.theory
                        : existing?.theoryMarks !== undefined
                        ? existing.theoryMarks
                        : existing?.obtainedMarks ?? '';
                    const prVal = draft !== undefined ? draft.practical : existing?.practicalMarks ?? 0;
                    const totVal =
                      draft !== undefined
                        ? Number(draft.theory || 0) + Number(draft.practical || 0)
                        : existing?.obtainedMarks ?? 0;
                    const totalMax = maxTheoryMarks + maxPracticalMarks;
                    const pct = totalMax > 0 ? (totVal / totalMax) * 100 : 0;
                    const passed = !isAbs && pct >= (activeExam.passingPercent || 33);

                    return (
                      <tr
                        key={s.id}
                        className={
                          isAbs
                            ? 'bg-red-50/40'
                            : draft
                            ? 'bg-amber-50/70'
                            : 'hover:bg-slate-50'
                        }
                      >
                        <td className="py-2.5 px-4 font-mono font-bold text-[#0018A8]">{s.rollNo}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          <div>
                            {s.firstName} {s.lastName}
                            {draft && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-extrabold">
                                Unsaved
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] font-medium text-slate-600 mt-0.5">
                            पिता (F): <span className="font-semibold text-slate-800">{s.fatherName || '—'}</span>
                            {getStudentAddressLabel(s) && (
                              <span className="text-slate-500">
                                {' '}· 📍 {getStudentAddressLabel(s)}
                              </span>
                            )}
                            {s.admissionNo && (
                              <span className="text-slate-400 font-mono"> · Adm: {s.admissionNo}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {isAbs ? (
                            <span className="px-2 py-0.5 rounded bg-red-100 text-[#D90429] font-bold text-[11px]">
                              ABSENT (AB)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                              PRESENT
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            disabled={isAbs}
                            min={0}
                            max={maxTheoryMarks}
                            value={isAbs ? 0 : thVal}
                            onChange={(e) => {
                              handleStageDetailedMark(
                                s.id,
                                selectedSubject,
                                e.target.value === '' ? 0 : Number(e.target.value),
                                Number(prVal || 0)
                              );
                            }}
                            placeholder="0"
                            className="w-20 h-8 px-2.5 font-mono border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            disabled={isAbs}
                            min={0}
                            max={maxPracticalMarks}
                            value={isAbs ? 0 : prVal}
                            onChange={(e) => {
                              handleStageDetailedMark(
                                s.id,
                                selectedSubject,
                                Number(thVal || 0),
                                e.target.value === '' ? 0 : Number(e.target.value)
                              );
                            }}
                            placeholder="0"
                            className="w-20 h-8 px-2.5 font-mono border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono font-extrabold text-sm text-[#0B1D51]">
                          {isAbs ? 'AB' : existing || draft ? totVal : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          {isAbs ? (
                            <span className="font-bold text-[#D90429]">AB (FAIL)</span>
                          ) : existing || draft ? (
                            <span className={passed ? 'font-bold text-emerald-700' : 'font-bold text-[#D90429]'}>
                              {computeGrade(pct)} · {passed ? 'PASS' : 'FAIL'}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            value={draft?.remarksText !== undefined ? draft.remarksText : existing?.remarks || ''}
                            onChange={(e) =>
                              handleStageDetailedMark(
                                s.id,
                                selectedSubject,
                                Number(thVal || 0),
                                Number(prVal || 0),
                                undefined,
                                undefined,
                                e.target.value
                              )
                            }
                            placeholder="Good / Needs improvement"
                            className="w-full h-8 px-2 text-xs border border-slate-200 rounded-lg"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* All-Subjects Master Matrix Grid */
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white text-[11px] uppercase">
                    <th className="py-3 px-3">Roll</th>
                    <th className="py-3 px-3">Student Name</th>
                    {visibleSubjectsForActiveExam.map((sub) => (
                      <th key={sub.id} className="py-3 px-2 text-center">
                        {sub.name}
                        <span className="block text-[9px] font-mono text-blue-200">/100</span>
                      </th>
                    ))}
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 px-3 text-center">% / Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentBroadsheetRows.map((row) => (
                    <tr key={row.student.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-[#0018A8]">{row.student.rollNo}</td>
                      <td className="py-2 px-3 font-bold text-slate-900 min-w-[200px]">
                        <div className="whitespace-nowrap">
                          {row.student.firstName} {row.student.lastName}
                        </div>
                        <div className="text-[10px] font-medium text-slate-600 leading-snug mt-0.5">
                          पिता: <span className="font-semibold text-slate-800">{row.student.fatherName || '—'}</span>
                          {getStudentAddressLabel(row.student) && (
                            <span className="text-slate-500">
                              {' '}· 📍 {getStudentAddressLabel(row.student)}
                            </span>
                          )}
                        </div>
                      </td>
                      {visibleSubjectsForActiveExam.map((sub) => {
                        const existing = academicOps.examMarks.find(
                          (m) =>
                            m.examId === activeExam.id &&
                            m.studentId === row.student.id &&
                            m.subject === sub.name
                        );
                        const draftKey = `${activeExam.id}:::${row.student.id}:::${sub.name}`;
                        const draft = marksDrafts[draftKey];
                        const isAbs = Boolean(
                          existing?.isAbsent ||
                            getStudentExamAttendance(row.student.id, sub.name)?.status === 'ABSENT'
                        );
                        return (
                          <td key={sub.id} className="py-2 px-2 text-center">
                            {isAbs ? (
                              <span className="inline-block w-16 py-1 rounded bg-red-100 text-[#D90429] font-mono font-bold text-xs">
                                AB
                              </span>
                            ) : (
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={
                                  draft !== undefined
                                    ? draft.theory
                                    : existing?.obtainedMarks ?? ''
                                }
                                onChange={(e) => {
                                  handleStageDetailedMark(
                                    row.student.id,
                                    sub.name,
                                    e.target.value === '' ? 0 : Number(e.target.value),
                                    0,
                                    100,
                                    0
                                  );
                                }}
                                placeholder="—"
                                className={`w-16 h-8 px-1.5 text-center font-mono border rounded-lg focus:border-[#0018A8] ${
                                  draft ? 'border-amber-400 bg-amber-50' : 'border-slate-300 bg-white'
                                }`}
                              />
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2 px-3 text-right font-mono font-extrabold text-[#0B1D51]">
                        {row.totalObt}/{row.totalMax}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-[#D90429]">
                        {row.totalMax > 0 ? `${row.pct.toFixed(1)}% (${row.grade})` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Bottom Save Bar for Marks Entry */}
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-700">
              {pendingMarksCount > 0
                ? `⚠️ ${pendingMarksCount} विषयों/छात्रों के अंक दर्ज किए गए हैं — सेव करने के लिए "अंक सहेजें (Save Marks Changes)" बटन दबाएं।`
                : 'अंक दर्ज करने के बाद "अंक सहेजें (Save Marks Changes)" बटन दबाएं।'}
            </span>
            <div className="flex items-center gap-2">
              {pendingMarksCount > 0 && (
                <button
                  type="button"
                  onClick={() => setMarksDrafts({})}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  रद्द करें (Cancel)
                </button>
              )}
              <button
                type="button"
                onClick={handleCommitMarksChanges}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-sm"
              >
                <Save className="w-4 h-4" />
                <span>
                  अंक सहेजें (Save Marks Changes
                  {pendingMarksCount > 0 ? ` • ${pendingMarksCount}` : ''})
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 6: TABULATION BROADSHEET, TOPPERS MERIT LIST & CERTIFICATES
         ===================================================================== */}
      {subTab === 'results' && (
        <div className="space-y-5">
          {/* Top Merit Podium & Bulk Print Actions */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-[#0B1D51]">
                  Master Result Broadsheet, Class Toppers &amp; Printable Certificates —{' '}
                  {activeExam ? `${activeExam.name} (${activeExam.className})` : ''}
                </h2>
                <p className="text-xs text-slate-500">
                  Automatic Rank calculation, Pass/Supplementary/Fail analysis, Bulk Admit Cards &amp; MP Pragati Patra.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={examStudents.length === 0}
                  onClick={() =>
                    setExamWaBulkMode((prev) =>
                      prev === 'RESULTS' ? 'NONE' : 'RESULTS'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>🚀 पूरी कक्षा का रिजल्ट WhatsApp पर भेजें ({examStudents.length})</span>
                </button>
                <button
                  type="button"
                  disabled={examStudents.length === 0}
                  onClick={() =>
                    setExamWaBulkMode((prev) =>
                      prev === 'ADMIT_CARDS' ? 'NONE' : 'ADMIT_CARDS'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>🎫 सभी प्रवेश पत्र WhatsApp पर भेजें</span>
                </button>
                <button
                  type="button"
                  disabled={examStudents.length === 0}
                  onClick={() => setPrintReport({ mode: 'BULK_ADMIT_CARDS' })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white text-xs font-bold cursor-pointer shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print All Admit Cards (सभी प्रवेश पत्र)</span>
                </button>
                <button
                  type="button"
                  disabled={examStudents.length === 0}
                  onClick={() => setPrintReport({ mode: 'BULK_REPORT_CARDS' })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-600 via-[#D90429] to-[#0B1D51] text-white text-xs font-bold cursor-pointer shadow-sm"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Print All Report Cards (सभी प्रगति पत्रक)</span>
                </button>
                <button
                  type="button"
                  disabled={studentBroadsheetRows.length === 0}
                  onClick={() => setPrintReport({ mode: 'TABULATION_GAZETTE' })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] text-white text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Result Gazette (परीक्षाफल सारणी)</span>
                </button>
                <button
                  type="button"
                  disabled={studentBroadsheetRows.length === 0}
                  onClick={handleExportBroadsheetCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#0018A8]" />
                  <span>Export Result Excel (.xlsx)</span>
                </button>
              </div>
            </div>

            {/* Bulk Class Result / Admit Card WhatsApp Queue Panel */}
            {examWaBulkMode !== 'NONE' &&
              (() => {
                const sentCount = studentBroadsheetRows.filter(
                  (r) => examWaSentIds[r.student.id]
                ).length;
                const nextRow =
                  studentBroadsheetRows.find(
                    (r) => !examWaSentIds[r.student.id]
                  ) || null;

                const formatRowWaText = (
                  row: (typeof studentBroadsheetRows)[number]
                ) => {
                  if (examWaBulkMode === 'ADMIT_CARDS') {
                    const schLines =
                      activeExamSchedules.length > 0
                        ? activeExamSchedules
                            .map(
                              (s) =>
                                `• ${s.examDate} (${s.dayName}): *${s.subject}* (${s.startTime} - ${s.endTime})`
                            )
                            .join('\n')
                        : `• परीक्षा तिथि: *${activeExam?.startDate || todayIso()}* (कक्ष: ${activeExam?.roomNo || 'Hall-1'})`;
                    return (
                      `🎫 *परीक्षा प्रवेश-पत्र (EXAM ADMIT CARD)*\n` +
                      `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                      `प्रिय अभिभावक *${row.student.fatherName || 'जी'}*,\n` +
                      `विद्यार्थी *${row.student.firstName} ${row.student.lastName}* (कक्षा: *${row.student.className}-${row.student.section}*, अनुक्रमांक / Roll No: *${row.student.rollNo}*, Adm No: *${row.student.admissionNo}*) का *${activeExam?.name || 'वार्षिक परीक्षा'}* प्रवेश-पत्र एवं समय-सारणी:\n\n` +
                      `${schLines}\n\n` +
                      `कृपया विद्यार्थी को समय पर परीक्षा कक्ष में भेजें। शुभकामनाएँ! 🌟`
                    );
                  }
                  const subLines = row.subjectCells
                    .filter((c) => c.hasEntry || c.isAbsent)
                    .map(
                      (c) =>
                        `• ${c.subject}: *${
                          c.isAbsent ? 'AB' : `${c.obtained}/${c.max}`
                        }*`
                    )
                    .join('\n');
                  return (
                    `🏆 *परीक्षा परिणाम एवं प्रगति पत्रक (EXAM RESULT / REPORT CARD)*\n` +
                    `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                    `प्रिय अभिभावक *${row.student.fatherName || 'जी'}*,\n` +
                    `विद्यार्थी *${row.student.firstName} ${row.student.lastName}* (कक्षा: *${row.student.className}-${row.student.section}*, रोल नं.: *${row.student.rollNo}*) का *${activeExam?.name || 'वार्षिक परीक्षा'}* परिणाम:\n\n` +
                    `${subLines || '• विषयवार अंक दर्ज'}\n\n` +
                    `• कुल प्राप्तांक (Total Marks): *${row.totalObt}/${row.totalMax}*\n` +
                    `• प्रतिशत (Percentage): *${row.pct.toFixed(1)}%*\n` +
                    `• ग्रेड / श्रेणी: *${row.grade} (${row.division})*\n` +
                    `• कक्षा रैंक (Rank): *${row.rank > 0 ? `#${row.rank}` : '—'}*\n` +
                    `• परीक्षाफल (Result): *${row.resultStatus}*\n\n` +
                    `हार्दिक बधाई एवं उज्ज्वल भविष्य की शुभकामनाएँ! 🌟`
                  );
                };

                return (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950 via-[#075E54] to-[#0B1D51] text-white border-2 border-amber-400 shadow-lg space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                          {examWaBulkMode === 'RESULTS'
                            ? 'BULK CLASS RESULT & REPORT CARD WHATSAPP SENDER'
                            : 'BULK CLASS ADMIT CARD & DATE SHEET WHATSAPP SENDER'}
                        </span>
                        <h4 className="text-sm font-black mt-1">
                          🚀 {activeExam?.className} के सभी {studentBroadsheetRows.length} अभिभावकों को एक-एक कर WhatsApp पर{' '}
                          {examWaBulkMode === 'RESULTS'
                            ? 'रिजल्ट / प्रगति पत्रक'
                            : 'प्रवेश-पत्र व टाइम-टेबल'}{' '}
                          भेजें (भेजे गए: {sentCount} / {studentBroadsheetRows.length})
                        </h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExamWaSentIds({})}
                          className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
                        >
                          रीसेट (Reset)
                        </button>
                        <button
                          type="button"
                          onClick={() => setExamWaBulkMode('NONE')}
                          className="p-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {nextRow ? (
                      <div className="bg-white text-slate-900 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="space-y-1 flex-1">
                          <p className="text-xs font-black text-[#0B1D51]">
                            अगला विद्यार्थी #{sentCount + 1}: {nextRow.student.firstName}{' '}
                            {nextRow.student.lastName} (Roll: {nextRow.student.rollNo}) — पिता:{' '}
                            {nextRow.student.fatherName || '—'} · 📞{' '}
                            <span className="font-mono text-[#D90429]">
                              {nextRow.student.guardianPhone || 'No Phone'}
                            </span>
                          </p>
                          <pre className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2 whitespace-pre-wrap font-sans max-h-28 overflow-y-auto">
                            {formatRowWaText(nextRow)}
                          </pre>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={buildWhatsAppUrl(
                              nextRow.student.guardianPhone,
                              formatRowWaText(nextRow)
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              setExamWaSentIds((prev) => ({
                                ...prev,
                                [nextRow.student.id]: true,
                              }))
                            }
                            className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-2 shadow-md"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>
                              📲 WhatsApp पर भेजें व अगले छात्र पर जाएँ →
                            </span>
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              setExamWaSentIds((prev) => ({
                                ...prev,
                                [nextRow.student.id]: true,
                              }))
                            }
                            className="px-3 py-3 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            Skip
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-3 text-xs font-black text-amber-300">
                        ✅ कक्षा {activeExam?.className} के सभी {studentBroadsheetRows.length} अभिभावकों को WhatsApp संदेश भेजे जा चुके हैं!
                      </div>
                    )}
                  </div>
                );
              })()}

            {/* Class Result Analytics + Top 3 Merit Holders */}
            {(() => {
              const appeared = studentBroadsheetRows.filter((r) => r.totalMax > 0);
              const passed = appeared.filter((r) => r.resultStatus === 'PASS');
              const supp = appeared.filter((r) => r.resultStatus === 'SUPPLEMENTARY');
              const failed = appeared.filter((r) => r.resultStatus === 'FAIL');
              const passRate = appeared.length > 0 ? ((passed.length / appeared.length) * 100).toFixed(1) : '0.0';
              const topThree = [...passed].sort((a, b) => b.pct - a.pct).slice(0, 3);

              return (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  <div className="lg:col-span-5 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <p className="text-emerald-700 font-semibold">Passed (उत्तीर्ण)</p>
                      <p className="text-xl font-extrabold text-emerald-900 font-mono">
                        {passed.length} <span className="text-xs font-normal">({passRate}%)</span>
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <p className="text-amber-800 font-semibold">Supplementary (पूरक)</p>
                      <p className="text-xl font-extrabold text-amber-900 font-mono">{supp.length}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                      <p className="text-[#D90429] font-semibold">Failed (अनुत्तीर्ण)</p>
                      <p className="text-xl font-extrabold text-[#D90429] font-mono">{failed.length}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                      <p className="text-[#0018A8] font-semibold">Total Evaluated</p>
                      <p className="text-xl font-extrabold text-[#0B1D51] font-mono">
                        {appeared.length}/{studentBroadsheetRows.length}
                      </p>
                    </div>
                  </div>

                  <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {topThree.length === 0 ? (
                      <div className="sm:col-span-3 p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-xs text-slate-500">
                        Enter student marks in Tab 5 to view Top 3 Class Rank Holders.
                      </div>
                    ) : (
                      topThree.map((tRow, idx) => (
                        <div
                          key={tRow.student.id}
                          className="p-3.5 rounded-xl bg-gradient-to-br from-[#0B1D51] to-[#0018A8] text-white flex flex-col justify-between"
                        >
                          <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 rounded bg-[#D90429] text-white font-mono text-[10px] font-extrabold">
                              🏆 RANK #{idx + 1}
                            </span>
                            <span className="font-mono text-xs text-rose-200">Roll {tRow.student.rollNo}</span>
                          </div>
                          <div className="my-2">
                            <p className="font-extrabold text-sm truncate">
                              {tRow.student.firstName} {tRow.student.lastName}
                            </p>
                            <p className="text-[11px] text-blue-200 truncate">F: {tRow.student.fatherName}</p>
                          </div>
                          <div className="flex items-center justify-between border-t border-white/15 pt-1.5 font-mono text-xs">
                            <span className="font-extrabold text-amber-300">{tRow.pct.toFixed(1)}%</span>
                            <span>
                              {tRow.totalObt}/{tRow.totalMax} ({tRow.grade})
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Master Tabulation Broadsheet & Individual Certificate Buttons */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white text-[11px] uppercase">
                    <th className="py-3 px-3">Rank</th>
                    <th className="py-3 px-3">Roll / Adm</th>
                    <th className="py-3 px-3">Student Name</th>
                    {coreDirectory.subjects.map((sub) => (
                      <th key={sub.id} className="py-3 px-2 text-center">
                        {sub.code || sub.name.slice(0, 3)}
                      </th>
                    ))}
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 px-3 text-center">% / Div</th>
                    <th className="py-3 px-3 text-center">Result</th>
                    <th className="py-3 px-4 text-right">Print Admit &amp; Report Cards</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentBroadsheetRows.map((row) => (
                    <tr key={row.student.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-extrabold text-[#D90429]">
                        {row.rank > 0 ? `#${row.rank}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        <div className="font-bold text-[#0018A8]">Roll: {row.student.rollNo}</div>
                        <div className="text-[10px] text-slate-500">{row.student.admissionNo}</div>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        <div>
                          {row.student.firstName} {row.student.lastName}
                        </div>
                        <span className="block text-[10.5px] font-medium text-slate-600 mt-0.5">
                          पिता (F): {row.student.fatherName || '—'}
                          {getStudentAddressLabel(row.student) && (
                            <span className="text-slate-500">
                              {' '}· 📍 {getStudentAddressLabel(row.student)}
                            </span>
                          )}
                        </span>
                      </td>
                      {row.subjectCells.map((cell) => (
                        <td key={cell.subject} className="py-2.5 px-2 text-center font-mono">
                          {cell.isAbsent ? (
                            <span className="px-1.5 py-0.5 rounded bg-red-100 text-[#D90429] font-bold text-[10px]">
                              AB
                            </span>
                          ) : cell.hasEntry ? (
                            <span className="font-semibold text-slate-800">{cell.obtained}</span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0B1D51]">
                        {row.totalMax > 0 ? `${row.totalObt}/${row.totalMax}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono">
                        {row.totalMax > 0 ? (
                          <div>
                            <span className="font-extrabold text-[#0018A8]">{row.pct.toFixed(1)}%</span>
                            <span className="block text-[10px] text-slate-500">
                              {row.grade} · {row.division}
                            </span>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.resultStatus === 'PASS' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                            <CheckCircle2 className="w-3 h-3" /> PASS
                          </span>
                        )}
                        {row.resultStatus === 'SUPPLEMENTARY' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                            <AlertCircle className="w-3 h-3" /> SUPP
                          </span>
                        )}
                        {row.resultStatus === 'FAIL' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-[#D90429] border border-red-200 font-bold text-[10px]">
                            <XCircle className="w-3 h-3" /> FAIL
                          </span>
                        )}
                        {row.resultStatus === 'PENDING' && (
                          <span className="text-slate-400 text-[10px]">Pending</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex flex-wrap gap-1 justify-end">
                          {(() => {
                            const schLines =
                              activeExamSchedules.length > 0
                                ? activeExamSchedules
                                    .map(
                                      (s) =>
                                        `• ${s.examDate} (${s.dayName}): *${s.subject}* (${s.startTime} - ${s.endTime})`
                                    )
                                    .join('\n')
                                : `• परीक्षा तिथि: *${activeExam?.startDate || todayIso()}* (कक्ष: ${activeExam?.roomNo || 'Hall-1'})`;
                            const admitWaText =
                              `🎫 *परीक्षा प्रवेश-पत्र (EXAM ADMIT CARD)*\n` +
                              `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                              `प्रिय अभिभावक *${row.student.fatherName || 'जी'}*,\n` +
                              `विद्यार्थी *${row.student.firstName} ${row.student.lastName}* (कक्षा: *${row.student.className}-${row.student.section}*, Roll No: *${row.student.rollNo}*, Adm No: *${row.student.admissionNo}*) का *${activeExam?.name || 'वार्षिक परीक्षा'}* प्रवेश-पत्र व समय-सारणी:\n\n` +
                              `${schLines}\n\n` +
                              `शुभकामनाएँ! 🌟`;

                            const subLines = row.subjectCells
                              .filter((c) => c.hasEntry || c.isAbsent)
                              .map(
                                (c) =>
                                  `• ${c.subject}: *${
                                    c.isAbsent ? 'AB' : `${c.obtained}/${c.max}`
                                  }*`
                              )
                              .join('\n');
                            const resultWaText =
                              `🏆 *परीक्षा परिणाम एवं प्रगति पत्रक (REPORT CARD)*\n` +
                              `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                              `प्रिय अभिभावक *${row.student.fatherName || 'जी'}*,\n` +
                              `विद्यार्थी *${row.student.firstName} ${row.student.lastName}* (कक्षा: *${row.student.className}-${row.student.section}*, रोल नं.: *${row.student.rollNo}*) का *${activeExam?.name || 'वार्षिक परीक्षा'}* परिणाम:\n\n` +
                              `${subLines || '• विषयवार अंक दर्ज'}\n\n` +
                              `• कुल प्राप्तांक: *${row.totalObt}/${row.totalMax}*\n` +
                              `• प्रतिशत: *${row.pct.toFixed(1)}%*\n` +
                              `• ग्रेड / श्रेणी: *${row.grade} (${row.division})*\n` +
                              `• परिणाम: *${row.resultStatus}*\n\n` +
                              `शुभकामनाएँ! 🌟`;

                            return (
                              <>
                                <a
                                  href={buildWhatsAppUrl(
                                    row.student.guardianPhone,
                                    admitWaText
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-300 hover:bg-teal-100 font-extrabold inline-flex items-center gap-1"
                                  title="Share Admit Card & Exam Schedule on Parent's WhatsApp"
                                >
                                  <MessageCircle className="w-3 h-3 text-teal-700" />
                                  <span>WA प्रवेश-पत्र</span>
                                </a>
                                <a
                                  href={buildWhatsAppUrl(
                                    row.student.guardianPhone,
                                    resultWaText
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-extrabold inline-flex items-center gap-1 shadow-2xs"
                                  title="Share Exam Result / Report Card directly on Parent's WhatsApp"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  <span>WA रिजल्ट</span>
                                </a>
                              </>
                            );
                          })()}
                          <button
                            type="button"
                            onClick={() => setPrintReport({ mode: 'ADMIT_CARD', student: row.student })}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#0018A8] border border-blue-200 hover:bg-blue-100 font-bold cursor-pointer"
                          >
                            Admit Card
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintReport({ mode: 'PRAGATI_PATRA', student: row.student })}
                            className="px-2.5 py-1 rounded-lg bg-red-50 text-[#D90429] border border-red-200 hover:bg-red-100 font-bold cursor-pointer"
                          >
                            MP Pragati Patra
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintReport({ mode: 'CBSE_CARD', student: row.student })}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold cursor-pointer"
                          >
                            CBSE Card
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 8: ONLINE RESULT LINK & FEE-CLEARANCE GATE (ADMIN CONTROL)
         ===================================================================== */}
      {subTab === 'online_portal' && isAdminUser && (
        <OnlineResultAdminPanel />
      )}

      {/* =====================================================================
          SUB-TAB 7: TRANSFER CERTIFICATE (TC)
         ===================================================================== */}
      {subTab === 'tc' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-2xl space-y-4 shadow-2xs">
          <h2 className="text-sm font-extrabold text-[#0B1D51] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#D90429]" />
            <span>Transfer Certificate (स्थानांतरण प्रमाण पत्र / TC) Generator</span>
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Student</label>
            <select
              value={tcStudentId}
              onChange={(e) => setTcStudentId(e.target.value)}
              className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">-- Choose Student --</option>
              {studentsData.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {formatStudentOptionLabel(s, { includeRoll: true })}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Leaving</label>
              <input
                value={tcReason}
                onChange={(e) => setTcReason(e.target.value)}
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">General Conduct</label>
              <input
                value={tcCharacter}
                onChange={(e) => setTcCharacter(e.target.value)}
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={!tcStudentId}
              onClick={() => {
                const stu = studentsData.students.find((s) => s.id === tcStudentId);
                if (!stu) return;
                updateStudentsData((prev) => ({
                  ...prev,
                  students: prev.students.map((s) =>
                    s.id === stu.id ? { ...s, status: 'TC_ISSUED' } : s
                  ),
                }));
                setPrintReport({ mode: 'TC', student: stu, tcReason, tcCharacter });
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D90429] to-[#0018A8] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Issue &amp; Print Official TC</span>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          ALL PRINTABLE EXAMINATION DOCUMENTS & CERTIFICATES MODAL
         ===================================================================== */}
      {printReport && (
        <PrintModal
          title={`Official Designer Exam Document — ${printReport.mode.replace(/_/g, ' ')}`}
          onClose={() => setPrintReport(null)}
          whatsappPhone={printReport.student?.guardianPhone || ''}
          studentName={
            printReport.student
              ? `${printReport.student.firstName} ${printReport.student.lastName}`
              : ''
          }
          whatsappText={(() => {
            const stu = printReport.student;
            if (!stu) return '';
            if (printReport.mode === 'ADMIT_CARD') {
              const schLines =
                activeExamSchedules.length > 0
                  ? activeExamSchedules
                      .map(
                        (s) =>
                          `• ${s.examDate} (${s.dayName}): *${s.subject}* (${s.startTime} - ${s.endTime})`
                      )
                      .join('\n')
                  : `• परीक्षा तिथि: *${activeExam?.startDate || todayIso()}*`;
              return (
                `🎫 *परीक्षा प्रवेश-पत्र (EXAM ADMIT CARD)*\n` +
                `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                `प्रिय अभिभावक *${stu.fatherName || 'जी'}*,\n` +
                `विद्यार्थी *${stu.firstName} ${stu.lastName}* (कक्षा: *${stu.className}-${stu.section}*, Roll No: *${stu.rollNo}*, Adm No: *${stu.admissionNo}*) का *${activeExam?.name || 'वार्षिक परीक्षा'}* प्रवेश-पत्र:\n\n` +
                `${schLines}`
              );
            }
            if (
              printReport.mode === 'PRAGATI_PATRA' ||
              printReport.mode === 'CBSE_CARD'
            ) {
              const bRow = studentBroadsheetRows.find(
                (r) => r.student.id === stu.id
              );
              if (bRow) {
                const subLines = bRow.subjectCells
                  .filter((c) => c.hasEntry || c.isAbsent)
                  .map(
                    (c) =>
                      `• ${c.subject}: *${
                        c.isAbsent ? 'AB' : `${c.obtained}/${c.max}`
                      }*`
                  )
                  .join('\n');
                return (
                  `🏆 *वार्षिक प्रगति पत्रक / रिपोर्ट कार्ड (REPORT CARD)*\n` +
                  `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                  `प्रिय अभिभावक *${stu.fatherName || 'जी'}*,\n` +
                  `विद्यार्थी *${stu.firstName} ${stu.lastName}* (कक्षा: *${stu.className}-${stu.section}*, Roll No: *${stu.rollNo}*) का *${activeExam?.name || 'वार्षिक परीक्षा'}* परिणाम:\n\n` +
                  `${subLines}\n\n` +
                  `• कुल प्राप्तांक: *${bRow.totalObt}/${bRow.totalMax}*\n` +
                  `• प्रतिशत: *${bRow.pct.toFixed(1)}%*\n` +
                  `• ग्रेड / श्रेणी: *${bRow.grade} (${bRow.division})*\n` +
                  `• परीक्षाफल: *${bRow.resultStatus}*`
                );
              }
            }
            return '';
          })()}
          defaultOrientation={
            printReport.mode === 'TABULATION_GAZETTE' || printReport.mode === 'SEATING_PLAN'
              ? 'LANDSCAPE'
              : 'PORTRAIT'
          }
          defaultPerPage={
            printReport.mode === 'BULK_ADMIT_CARDS' || printReport.mode === 'ADMIT_CARD'
              ? 3
              : 1
          }
          toolbar={
            printReport.mode === 'BULK_ADMIT_CARDS' || printReport.mode === 'ADMIT_CARD' ? (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-amber-300 text-xs font-extrabold text-[#0B1D51]">
                <span>
                  🎫 प्रवेश-पत्र Multi-Print मोड — ऊपर से <strong>1/A4, 2/A4, 3/A4, 4/A4 या 6/A4</strong> चुनें (✂ कैंची कटलाइन ऑटोमैटिक)।
                </span>
                <span className="text-[#D90429] font-mono">
                  {printReport.mode === 'BULK_ADMIT_CARDS'
                    ? `${examStudents.length} Admit Cards Ready`
                    : 'Single Admit Card (Auto-Repeats for Multi-Print)'}
                </span>
              </div>
            ) : undefined
          }
          items={
              printReport.mode === 'BULK_ADMIT_CARDS'
              ? examStudents.map((stu) => (
                  <div
                    key={stu.id}
                    className="relative doc-guilloche-blue px-3 py-1.5 w-full text-slate-900 break-inside-avoid overflow-hidden shadow-md"
                    style={{
                      border: '3px solid #0B1D51',
                      boxShadow: 'inset 0 0 0 2px #ffffff, inset 0 0 0 4px #D90429',
                    }}
                  >
                    <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tl" />
                    <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tr" />
                    <CornerOrnament color="#0B1D51" accentColor="#D90429" position="bl" />
                    <CornerOrnament color="#0B1D51" accentColor="#D90429" position="br" />
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                      <img src={schoolLogo} alt="" className="w-44 h-44 rounded-full object-contain opacity-[0.07] mix-blend-multiply" referrerPolicy="no-referrer" />
                    </div>
                    <div className="relative z-10 space-y-1">
                      <div className="h-1 bg-gradient-to-r from-[#D90429] via-amber-400 to-[#0018A8] rounded-full" />

                      {/* Top School Header: Round Logo + Stretched Double-Color School Name & Address Banner */}
                      <div className="flex items-center justify-center gap-3.5 bg-gradient-to-r from-blue-50 via-white to-rose-50 border border-blue-200 rounded-lg px-3 py-1.5">
                        <img
                          src={schoolLogo}
                          alt="Madani Memorial Public School Round Logo"
                          className="h-16 w-16 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                          referrerPolicy="no-referrer"
                        />
                        <img
                          src={DEFAULT_SCHOOL_CREST}
                          alt="Madani Memorial Public School, Nagora, Badnawar, Dhar - MP"
                          className="h-20 sm:h-22 w-[84%] max-w-[680px] object-fill"
                          referrerPolicy="no-referrer"
                        />
                      </div>

                      {/* Centered Highlighted ADMIT CARD Badge */}
                      <div className="flex items-center justify-center">
                        <div className="inline-flex flex-wrap items-center justify-center gap-2 px-5 py-0.5 rounded-md bg-gradient-to-r from-[#D90429] via-[#0B1D51] to-[#0018A8] text-white border border-amber-300 shadow-2xs">
                          <span className="text-xs font-black uppercase tracking-wider">
                            प्रवेश-पत्र / ADMIT CARD
                          </span>
                          <span className="text-amber-300 font-black">•</span>
                          <span className="text-xs font-mono font-extrabold text-amber-200">
                            {activeExam?.name || 'Annual Examination'} ({activeSession})
                          </span>
                        </div>
                      </div>

                      {/* Candidate Details (Left) + Photo & QR Code (Right) */}
                      <div className="flex items-center justify-between gap-2.5 bg-transparent border border-blue-200 rounded-lg px-3 py-1 shadow-2xs">
                        <div className="flex-1 grid grid-cols-3 gap-x-3 gap-y-0.5 text-xs items-center">
                          <div className="col-span-2 bg-blue-50/80 px-2 py-0.5 rounded border border-blue-200 flex items-baseline justify-between gap-2">
                            <span className="text-[10px] font-extrabold uppercase text-slate-600 whitespace-nowrap">
                              Candidate (विद्यार्थी):
                            </span>
                            <span className="font-black text-sm text-[#0B1D51] truncate">
                              {stu.firstName} {stu.lastName}
                            </span>
                          </div>
                          <div className="bg-rose-50/90 px-2 py-0.5 rounded border border-rose-200 flex items-baseline justify-between gap-1.5">
                            <span className="text-[10px] font-extrabold uppercase text-rose-800 whitespace-nowrap">
                              Roll No.:
                            </span>
                            <span className="font-mono font-black text-sm text-[#D90429]">
                              {stu.rollNo || '—'}
                            </span>
                          </div>
                          <div className="truncate">
                            <span className="text-slate-600 font-bold">Father (पिता):</span>{' '}
                            <strong className="text-slate-950 font-black">{stu.fatherName || '—'}</strong>
                          </div>
                          <div className="truncate">
                            <span className="text-slate-600 font-bold">Mother (माता):</span>{' '}
                            <strong className="text-slate-950 font-black">{stu.motherName || '—'}</strong>
                          </div>
                          <div className="truncate">
                            <span className="text-slate-600 font-bold">Class (कक्षा):</span>{' '}
                            <strong className="text-[#0018A8] font-black">{stu.className} ({stu.section})</strong>
                          </div>
                          <div className="truncate">
                            <span className="text-slate-600 font-bold">Adm No.:</span>{' '}
                            <strong className="font-mono text-slate-950 font-black">{stu.admissionNo}</strong>
                          </div>
                          <div className="truncate">
                            <span className="text-slate-600 font-bold">DOB (जन्म तिथि):</span>{' '}
                            <strong className="font-mono font-black">{formatDateDMY(stu.dob)}</strong>
                          </div>
                          <div className="truncate">
                            <span className="text-slate-600 font-bold">Session (सत्र):</span>{' '}
                            <strong className="font-mono text-[#D90429] font-black">{activeSession}</strong>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="w-15 h-18 rounded-md border-2 border-[#D90429] ring-1 ring-amber-300 overflow-hidden bg-slate-50 flex items-center justify-center shadow-2xs">
                            {resolveMediaUri(stu.photoUrl, mediaCache) ? (
                              <img src={resolveMediaUri(stu.photoUrl, mediaCache)} alt="Student" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-[10px] font-bold text-slate-400 text-center px-1">Photo</span>
                            )}
                          </div>
                          <div className="flex flex-col items-center justify-center p-0.5 bg-white border border-slate-300 rounded-md">
                            <QRCodeSVG value={`MMPS-ADMIT|ADM:${stu.admissionNo}|ROLL:${stu.rollNo}|NAME:${stu.firstName}|CLS:${stu.className}|EXAM:${activeExam?.name || 'EXAM'}`} size={44} />
                            <span className="text-[8px] font-mono font-extrabold text-[#0018A8]">VERIFIED</span>
                          </div>
                        </div>
                      </div>

                      {/* Centered Highlighted TIME-TABLE Box + Single-Line Schedule Table without Hall Column */}
                      {activeExamSchedules.length > 0 && (
                        <div>
                          <div className="flex items-center justify-center mb-0.5">
                            <div className="inline-flex items-center justify-center gap-2 px-5 py-0.5 rounded-md bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white border border-amber-300 shadow-2xs">
                              <span className="text-[11px] font-black uppercase tracking-wider">
                                📅 परीक्षा समय-सारणी / EXAMINATION TIME-TABLE
                              </span>
                            </div>
                          </div>
                          <table className="w-full border-collapse border-2 border-[#0B1D51] text-xs bg-transparent">
                            <thead>
                              <tr className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#0B1D51] text-white">
                                <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[6%] whitespace-nowrap">S.No</th>
                                <th className="border border-slate-400 px-2 py-0.5 text-left w-[27%]">Subject (विषय)</th>
                                <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[17%] whitespace-nowrap">Exam Date (दिनांक)</th>
                                <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[17%] whitespace-nowrap">Day (वार)</th>
                                <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[21%] whitespace-nowrap">Timing (समय)</th>
                                <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[12%] whitespace-nowrap">Invigilator Sign</th>
                              </tr>
                            </thead>
                            <tbody>
                              {activeExamSchedules.map((sch, idx) => (
                                <tr key={sch.id}>
                                  <td className="border border-slate-300 px-1.5 py-0.5 text-center font-mono font-extrabold whitespace-nowrap">{idx + 1}</td>
                                  <td className="border border-slate-300 px-2 py-0.5 font-black text-[#0B1D51] whitespace-nowrap">{sch.subject}</td>
                                  <td className="border border-slate-300 px-1.5 py-0.5 text-center font-mono font-black text-[#D90429] whitespace-nowrap">{formatDateDMY(sch.examDate)}</td>
                                  <td className="border border-slate-300 px-1.5 py-0.5 text-center font-bold whitespace-nowrap">{sch.dayName}</td>
                                  <td className="border border-slate-300 px-1.5 py-0.5 text-center font-mono font-extrabold text-slate-950 whitespace-nowrap">{sch.startTime} - {sch.endTime}</td>
                                  <td className="border border-slate-300 px-1.5 py-0.5" />
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      <div className="flex items-end justify-between gap-3 pt-0.5">
                        <div className="flex-1 bg-amber-50/90 border border-amber-300 rounded-md px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-800">
                          <span><strong>निर्देश:</strong> यह प्रवेश पत्र प्रतिदिन परीक्षा कक्ष में साथ लाना अनिवार्य है। परीक्षा समय से 15 मिनट पूर्व उपस्थित हों।</span>
                        </div>
                        <div className="flex flex-col items-center shrink-0 text-xs font-extrabold pt-8">
                          <div className="border-t-2 border-[#D90429] w-44 pt-0.5 text-center text-[#D90429]">
                            Principal Signature &amp; Seal
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              : printReport.mode === 'BULK_REPORT_CARDS'
              ? examStudents.map((stu) => {
                  const bRow = studentBroadsheetRows.find((r) => r.student.id === stu.id);
                  const stuMarks = academicOps.examMarks.filter(
                    (m) => m.studentId === stu.id && (!activeExam || m.examId === activeExam.id)
                  );
                  const totalObt = bRow ? bRow.totalObt : stuMarks.reduce((s, m) => s + m.obtainedMarks, 0);
                  const totalMax = bRow ? bRow.totalMax : stuMarks.reduce((s, m) => s + m.maxMarks, 0);
                  const pct = totalMax > 0 ? ((totalObt / totalMax) * 100).toFixed(1) : '0.0';
                  const overallGrade = computeGrade(Number(pct));
                  const rskRule = detectRskClassTier(stu.className);
                  const coGrade =
                    Number(pct) >= 81 ? 'A+' : Number(pct) >= 61 ? 'A' : Number(pct) >= 41 ? 'B+' : 'B';
                  const rskPromoStatus =
                    rskRule.tierId === 'PRE_PRIMARY'
                      ? 'अगली कक्षा में समग्र प्रोन्नत (FLN)'
                      : bRow?.resultStatus === 'FAIL'
                      ? 'पुनः परीक्षा हेतु पात्र (RSK Re-Exam)'
                      : 'उत्तीर्ण एवं अगली कक्षा में प्रोन्नत';
                  return (
                    <div
                      key={stu.id}
                      className="relative doc-guilloche-gold p-5 sm:p-6 w-full text-slate-900 break-inside-avoid overflow-hidden shadow-lg"
                      style={{
                        border: '4.5px solid #0B1D51',
                        boxShadow: 'inset 0 0 0 3px #ffffff, inset 0 0 0 6px #D97706',
                      }}
                    >
                      <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tl" />
                      <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tr" />
                      <CornerOrnament color="#0B1D51" accentColor="#D90429" position="bl" />
                      <CornerOrnament color="#0B1D51" accentColor="#D90429" position="br" />
                      <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                        <img src={schoolLogo} alt="" className="w-76 h-76 rounded-full object-contain opacity-[0.08] mix-blend-multiply" referrerPolicy="no-referrer" />
                      </div>
                      <div className="relative z-10 space-y-3">
                        <div className="rounded-lg bg-[#0F2744] text-amber-200 px-3 py-1 text-center text-[10.5px] font-extrabold border border-amber-400">
                          मध्य प्रदेश शासन — स्कूल शिक्षा विभाग · राज्य शिक्षा केंद्र (RSKMP, भोपाल) मूल्यांकन पद्धति अनुसार
                        </div>
                        <div className="flex items-center justify-center gap-3.5 bg-gradient-to-r from-amber-50 via-white to-blue-50 border-2 border-amber-300 rounded-xl px-4 py-2 shadow-2xs">
                          <img src={schoolLogo} alt="Madani Memorial Public School Crest" className="h-18 w-18 sm:h-20 sm:w-20 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs" referrerPolicy="no-referrer" />
                          <img src={DEFAULT_SCHOOL_CREST} alt="Madani Memorial Public School" className="h-20 sm:h-22 w-[84%] max-w-[660px] object-fill" referrerPolicy="no-referrer" />
                        </div>
                        <div className="text-center">
                          <div className="inline-block px-7 py-1.5 rounded-xl bg-gradient-to-r from-[#D90429] via-[#0B1D51] to-[#0018A8] text-white border-2 border-amber-400 shadow-sm">
                            <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider">
                              वार्षिक मूल्यांकन प्रगति-पत्रक / RSKMP PROGRESS REPORT CARD
                            </h2>
                            <p className="text-[10.5px] font-bold text-amber-200">
                              {activeExam?.name || 'Annual Examination'} · {rskRule.tierNameHi} · सत्र {activeSession}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-stretch justify-between gap-3.5 bg-transparent border-2 border-amber-300 rounded-xl p-3 shadow-2xs">
                          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs">
                            <div className="sm:col-span-2 bg-blue-50/70 px-2.5 py-1 rounded-lg border border-blue-200">
                              <span className="text-[10px] font-bold uppercase text-slate-500 block">Student Name (विद्यार्थी का नाम)</span>
                              <span className="font-extrabold text-sm text-[#0B1D51]">{stu.firstName} {stu.lastName}</span>
                            </div>
                            <div className="bg-rose-50/80 px-2.5 py-1 rounded-lg border border-rose-200">
                              <span className="text-[10px] font-bold uppercase text-rose-700 block">Roll No. (रोल नं.)</span>
                              <span className="font-mono font-black text-sm text-[#D90429]">{stu.rollNo || '—'}</span>
                            </div>
                            <div><span className="text-slate-500 font-semibold">Class &amp; Sec:</span> <strong className="text-[#0018A8]">{stu.className} - {stu.section}</strong></div>
                            <div><span className="text-slate-500 font-semibold">Scholar / Adm No:</span> <strong className="font-mono text-slate-900">{stu.admissionNo}</strong></div>
                            <div><span className="text-slate-500 font-semibold">Date of Birth:</span> <strong className="font-mono">{formatDateDMY(stu.dob)}</strong></div>
                            <div><span className="text-slate-500 font-semibold">Father&apos;s Name:</span> <strong className="text-slate-900">{stu.fatherName || '—'}</strong></div>
                            <div><span className="text-slate-500 font-semibold">Mother&apos;s Name:</span> <strong className="text-slate-900">{stu.motherName || '—'}</strong></div>
                            <div><span className="text-slate-500 font-semibold">Samagra SSSM ID:</span> <strong className="font-mono">{stu.sssmId || '—'}</strong></div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="w-20 h-24 border-2 border-[#0B1D51] ring-2 ring-amber-400 rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center">
                              {resolveMediaUri(stu.photoUrl, mediaCache) ? (
                                <img src={resolveMediaUri(stu.photoUrl, mediaCache)} alt="Student" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              ) : (
                                <span className="text-[10px] text-slate-400 text-center px-1">Student Photo</span>
                              )}
                            </div>
                            <div className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-300 rounded-lg">
                              <QRCodeSVG value={`MMPS-RESULT|ADM:${stu.admissionNo}|NAME:${stu.firstName}|CLS:${stu.className}|PCT:${pct}%|RES:${bRow?.resultStatus || 'PASS'}`} size={52} />
                              <span className="text-[8px] font-mono font-bold text-[#0018A8] mt-1">SCAN RSK</span>
                            </div>
                          </div>
                        </div>
                        <div>
                          <div className="bg-[#0B1D51] text-amber-200 px-3 py-1 text-[10.5px] font-extrabold rounded-t-md flex items-center justify-between">
                            <span>भाग-1: शैक्षिक क्षेत्रों का मूल्यांकन (Part-I: Scholastic Evaluation — RSKMP)</span>
                            <span className="text-[9.5px] font-semibold text-blue-100">{rskRule.promotionPolicyHi}</span>
                          </div>
                          <table className="w-full border-collapse border-2 border-[#0B1D51] text-xs bg-transparent">
                            <thead>
                              <tr className="bg-slate-100 text-[#0B1D51]">
                                <th className="border border-slate-400 p-1.5 text-left">क्र.</th>
                                <th className="border border-slate-400 p-1.5 text-left">विषय (Subject)</th>
                                <th className="border border-slate-400 p-1.5 text-right">पूर्णांक (Max)</th>
                                <th className="border border-slate-400 p-1.5 text-right">लिखित (Written)</th>
                                <th className="border border-slate-400 p-1.5 text-right">प्रोजेक्ट / आंतरिक</th>
                                <th className="border border-slate-400 p-1.5 text-right">कुल प्राप्तांक</th>
                                <th className="border border-slate-400 p-1.5 text-center">ग्रेड (Grade)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {stuMarks.length === 0 ? (
                                <tr>
                                  <td colSpan={7} className="border border-slate-300 p-3 text-center text-slate-500">
                                    Subject marks will appear here once entered in Tab 5 (Marks Entry).
                                  </td>
                                </tr>
                              ) : (
                                stuMarks.map((m, idx) => (
                                  <tr key={m.id}>
                                    <td className="border border-slate-300 p-1.5 font-mono font-bold">{idx + 1}</td>
                                    <td className="border border-slate-300 p-1.5 font-extrabold text-[#0B1D51]">{m.subject}</td>
                                    <td className="border border-slate-300 p-1.5 text-right font-mono">{m.maxMarks}</td>
                                    <td className="border border-slate-300 p-1.5 text-right font-mono">{m.isAbsent ? 'AB' : m.theoryMarks ?? m.obtainedMarks}</td>
                                    <td className="border border-slate-300 p-1.5 text-right font-mono">{m.isAbsent ? '—' : m.practicalMarks ?? 0}</td>
                                    <td className="border border-slate-300 p-1.5 text-right font-mono font-extrabold text-slate-900">{m.isAbsent ? 'AB' : m.obtainedMarks}</td>
                                    <td className="border border-slate-300 p-1.5 text-center font-mono font-extrabold text-[#0018A8]">{m.isAbsent ? 'AB' : computeGrade(m.maxMarks > 0 ? (m.obtainedMarks / m.maxMarks) * 100 : 0)}</td>
                                  </tr>
                                ))
                              )}
                              <tr className="bg-gradient-to-r from-amber-100 via-rose-50 to-amber-100 font-extrabold text-xs sm:text-sm">
                                <td className="border-2 border-[#0B1D51] p-1.5 text-[#0B1D51]" colSpan={2}>GRAND TOTAL (महायोग)</td>
                                <td className="border-2 border-[#0B1D51] p-1.5 text-right font-mono">{totalMax}</td>
                                <td className="border-2 border-[#0B1D51] p-1.5 text-right font-mono text-[#0018A8]" colSpan={2}>Percentage (प्रतिशत): {pct}%</td>
                                <td className="border-2 border-[#0B1D51] p-1.5 text-right font-mono text-[#D90429] text-base">{totalObt}</td>
                                <td className="border-2 border-[#0B1D51] p-1.5 text-center font-mono text-[#0B1D51]">{overallGrade}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        {/* Part 2 & Part 3: RSKMP Co-Scholastic & Personal-Social Qualities */}
                        <div className="grid grid-cols-2 gap-2.5 text-[10.5px]">
                          <div className="border border-slate-400 rounded-lg overflow-hidden bg-white/90">
                            <div className="bg-[#0B1D51] text-white px-2.5 py-1 font-extrabold">
                              भाग-2: सह-शैक्षिक क्षेत्र (Co-Scholastic Areas)
                            </div>
                            <div className="divide-y divide-slate-200">
                              {RSK_MP_CO_SCHOLASTIC_AREAS.coScholastic.map((area, idx) => (
                                <div key={area.key} className="px-2.5 py-1 flex items-center justify-between">
                                  <span className="font-semibold text-slate-800">{idx + 1}. {area.hi}</span>
                                  <strong className="font-mono text-[#0B1D51]">{coGrade}</strong>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="border border-slate-400 rounded-lg overflow-hidden bg-white/90">
                            <div className="bg-[#0B1D51] text-white px-2.5 py-1 font-extrabold">
                              भाग-3: व्यक्तिगत एवं सामाजिक गुण (Personal-Social)
                            </div>
                            <div className="divide-y divide-slate-200">
                              {RSK_MP_CO_SCHOLASTIC_AREAS.personalSocial.map((area, idx) => (
                                <div key={area.key} className="px-2.5 py-1 flex items-center justify-between">
                                  <span className="font-semibold text-slate-800">{idx + 1}. {area.hi}</span>
                                  <strong className="font-mono text-[#0B1D51]">{coGrade}</strong>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5 text-xs">
                          <div className="p-2 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-center">
                            <span className="text-[10px] font-bold uppercase text-emerald-700 block">Final Result (परीक्षाफल)</span>
                            <strong className="text-sm font-black text-emerald-900">{bRow?.resultStatus || 'PASS (उत्तीर्ण)'} ({overallGrade})</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-blue-50 border-2 border-blue-300 text-center">
                            <span className="text-[10px] font-bold uppercase text-[#0018A8] block">Division (श्रेणी)</span>
                            <strong className="text-sm font-black text-[#0B1D51]">{bRow?.division || '1st Division'}</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-amber-50 border-2 border-amber-300 text-center">
                            <span className="text-[10px] font-bold uppercase text-amber-800 block">Promotion Status (कक्षोन्नति)</span>
                            <strong className="text-xs font-black text-[#D90429]">{rskPromoStatus}</strong>
                          </div>
                        </div>
                        <div className="text-[9.5px] font-mono text-slate-600 bg-white/80 px-3 py-1 rounded border border-slate-200 text-center">
                          <strong>MP RSK Grading Scale:</strong> A+ (91-100%) · A (81-90%) · B+ (71-80%) · B (61-70%) · C+ (51-60%) · C (41-50%) · D (33-40% Pass) · E (&lt;33% Re-Exam)
                        </div>
                        <div className="pt-8 flex items-end justify-between text-xs font-bold">
                          <div className="border-t-2 border-[#0B1D51] w-36 pt-1 text-center text-[#0B1D51]">Class Teacher Sign</div>
                          <div className="border-t-2 border-slate-700 w-36 pt-1 text-center text-slate-700">Parent / Guardian Sign</div>
                          <div className="border-t-2 border-[#D90429] w-40 pt-1 text-center text-[#D90429]">Principal Seal &amp; Sign</div>
                        </div>
                      </div>
                    </div>
                  );
                })
              : undefined
          }
        >
          {/* 1. PRINT OFFICIAL DATE SHEET */}
          {printReport.mode === 'DATE_SHEET' && activeExam && (
            <div
              className="relative doc-guilloche-blue p-8 max-w-3xl mx-auto text-slate-900 space-y-4 overflow-hidden shadow-md"
              style={{
                border: '4px solid #0B1D51',
                boxShadow: 'inset 0 0 0 3px #ffffff, inset 0 0 0 5.5px #D90429',
              }}
            >
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tl" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tr" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="bl" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="br" />

              {/* Center Watermark */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-72 h-72 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="relative z-10 space-y-4">
                <div className="h-2 bg-gradient-to-r from-[#D90429] via-amber-400 to-[#0018A8] rounded-full" />
                <div className="flex items-center justify-center gap-3.5 bg-gradient-to-r from-blue-50 via-white to-rose-50 border-2 border-blue-200 rounded-xl px-4 py-2.5">
                  <img
                    src={schoolLogo}
                    alt="Madani Memorial Public School Crest"
                    className="h-18 w-18 sm:h-20 sm:w-20 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                    referrerPolicy="no-referrer"
                  />
                  <img
                    src={DEFAULT_SCHOOL_CREST}
                    alt="Madani Memorial Public School"
                    className="h-22 sm:h-24 w-[84%] max-w-[660px] object-fill"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="text-center">
                  <div className="inline-block px-6 py-1.5 rounded-lg bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white border-2 border-amber-400 shadow-2xs">
                    <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wider">
                      {activeExam.name} — परीक्षा समय-सारणी (Date Sheet)
                    </h3>
                  </div>
                  <p className="text-xs font-extrabold text-[#D90429] mt-1.5">
                    Class (कक्षा): {activeExam.className} · Default Shift: {activeExam.shiftTime || '09:00 AM - 12:00 PM'}
                  </p>
                </div>

                <table className="w-full border-collapse border-2 border-[#0B1D51] text-xs bg-transparent">
                  <thead>
                    <tr className="bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white">
                      <th className="border border-slate-400 p-2 text-left">S.No</th>
                      <th className="border border-slate-400 p-2 text-left">Date (दिनांक)</th>
                      <th className="border border-slate-400 p-2 text-left">Day (दिन)</th>
                      <th className="border border-slate-400 p-2 text-left">Subject (विषय)</th>
                      <th className="border border-slate-400 p-2 text-left">Timing (समय)</th>
                      <th className="border border-slate-400 p-2 text-left">Hall / Room</th>
                      <th className="border border-slate-400 p-2 text-center">Max Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeExamSchedules.map((sch, i) => (
                      <tr key={sch.id}>
                        <td className="border border-slate-300 p-2 font-mono font-bold">{i + 1}</td>
                        <td className="border border-slate-300 p-2 font-mono font-extrabold text-[#D90429]">
                          {formatDateDMY(sch.examDate)}
                        </td>
                        <td className="border border-slate-300 p-2 font-medium">{sch.dayName}</td>
                        <td className="border border-slate-300 p-2 font-extrabold text-[#0B1D51]">
                          {sch.subject} ({sch.SubjectCode})
                        </td>
                        <td className="border border-slate-300 p-2 font-mono">
                          {sch.startTime} - {sch.endTime}
                        </td>
                        <td className="border border-slate-300 p-2 font-semibold">{sch.roomNo}</td>
                        <td className="border border-slate-300 p-2 text-center font-mono font-bold">
                          {sch.maxTheoryMarks + sch.maxPracticalMarks}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="text-[11px] bg-amber-50/90 border border-amber-300 rounded-xl p-3 text-slate-700 space-y-1">
                  <p className="font-extrabold text-[#0B1D51]">परीक्षा निर्देश (Important Instructions):</p>
                  <p>1. सभी विद्यार्थी परीक्षा समय से 15 मिनट पूर्व अपने परीक्षा कक्ष में प्रवेश पत्र (Admit Card) के साथ उपस्थित हों।</p>
                  <p>2. परीक्षा कक्ष में मोबाइल, स्मार्टवॉच, कैलकुलेटर या किसी भी प्रकार की अनुचित सामग्री लाना वर्जित है।</p>
                </div>

                <div className="pt-4 flex items-end justify-between text-xs font-bold">
                  <div className="border-t-2 border-[#0B1D51] w-40 pt-1 text-center text-[#0B1D51]">
                    Exam Controller Sign
                  </div>
                  <SchoolStampSvg
                    sealSrc={coreDirectory.settings.principalSealPath}
                    signatureSrc={coreDirectory.settings.principalSignaturePath}
                  />
                  <div className="border-t-2 border-[#D90429] w-44 pt-1 text-center text-[#D90429]">
                    Principal Seal &amp; Signature
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. PRINT EXAM HALL ATTENDANCE & ANSWER COPY SIGNATURE REGISTER */}
          {printReport.mode === 'EXAM_ATTENDANCE_SHEET' && activeExam && (
            <div
              className="relative doc-guilloche-blue p-7 max-w-4xl mx-auto text-slate-900 space-y-4 overflow-hidden"
              style={{
                border: '4px solid #0B1D51',
                boxShadow: 'inset 0 0 0 3px #ffffff, inset 0 0 0 5px #059669',
              }}
            >
              <CornerOrnament color="#0B1D51" accentColor="#059669" position="tl" />
              <CornerOrnament color="#0B1D51" accentColor="#059669" position="tr" />
              <CornerOrnament color="#0B1D51" accentColor="#059669" position="bl" />
              <CornerOrnament color="#0B1D51" accentColor="#059669" position="br" />

              {/* Center Watermark */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-72 h-72 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="relative z-10 flex items-center justify-center gap-3.5 bg-gradient-to-r from-emerald-50 via-white to-blue-50 border-2 border-emerald-200 rounded-xl px-4 py-2.5">
                <img
                  src={schoolLogo}
                  alt="Madani Memorial Public School Crest"
                  className="h-18 w-18 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                  referrerPolicy="no-referrer"
                />
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt="Madani Memorial Public School"
                  className="h-22 sm:h-24 w-[84%] max-w-[660px] object-fill"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="relative z-10 text-center">
                <span className="inline-block px-5 py-1 rounded-lg bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-xs font-black uppercase tracking-wider border border-amber-300">
                  EXAM HALL ATTENDANCE &amp; ANSWER COPY REGISTER · {activeExam.name} ({activeExam.className}) · Subject: {attSubject} ({formatDateDMY(activeAttSchedule?.examDate || activeExam.startDate)})
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs bg-amber-50/90 p-2.5 rounded-lg border border-amber-300 font-bold text-[#0B1D51]">
                <div>Room / Hall: {activeAttSchedule?.roomNo || activeExam.roomNo || 'Hall-1'}</div>
                <div>Timing: {activeAttSchedule ? `${activeAttSchedule.startTime} - ${activeAttSchedule.endTime}` : activeExam.shiftTime}</div>
                <div>Invigilator: {activeAttSchedule?.invigilatorName || '____________________'}</div>
              </div>

              <table className="w-full border-collapse border-2 border-[#0B1D51] text-xs bg-transparent">
                <thead>
                  <tr className="bg-gradient-to-r from-[#0B1D51] to-[#065F46] text-white">
                    <th className="border border-slate-400 p-2 text-left">Roll No</th>
                    <th className="border border-slate-400 p-2 text-left">Adm No</th>
                    <th className="border border-slate-400 p-2 text-left">Candidate Name</th>
                    <th className="border border-slate-400 p-2 text-center">Seat No</th>
                    <th className="border border-slate-400 p-2 text-left">Answer Copy No. (उत्तर पुस्तिका क्र.)</th>
                    <th className="border border-slate-400 p-2 text-center">Status</th>
                    <th className="border border-slate-400 p-2 text-center w-36">Candidate Signature (हस्ताक्षर)</th>
                  </tr>
                </thead>
                <tbody>
                  {examStudents.map((stu) => {
                    const rec = getStudentExamAttendance(stu.id, attSubject);
                    return (
                      <tr key={stu.id}>
                        <td className="border border-slate-300 p-2 font-mono font-bold text-[#D90429]">{stu.rollNo}</td>
                        <td className="border border-slate-300 p-2 font-mono">{stu.admissionNo}</td>
                        <td className="border border-slate-300 p-2 font-bold text-[#0B1D51]">
                          {stu.firstName} {stu.lastName}
                        </td>
                        <td className="border border-slate-300 p-2 text-center font-mono">
                          {rec?.seatNo || '—'}
                        </td>
                        <td className="border border-slate-300 p-2 font-mono font-bold text-[#0018A8]">
                          {rec?.answerSheetNo || ''}
                        </td>
                        <td className="border border-slate-300 p-2 text-center font-bold">
                          {rec?.status || 'PRESENT'}
                        </td>
                        <td className="border border-slate-300 p-2" />
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="pt-6 flex items-end justify-between text-xs font-bold">
                <div className="border-t-2 border-[#0B1D51] w-44 pt-1 text-center">
                  Room Invigilator Sign (वीक्षक)
                </div>
                <SchoolStampSvg
                  sealSrc={coreDirectory.settings.principalSealPath}
                  signatureSrc={coreDirectory.settings.principalSignaturePath}
                />
                <div className="border-t-2 border-[#D90429] w-44 pt-1 text-center text-[#D90429]">
                  Center Superintendent / Principal
                </div>
              </div>
            </div>
          )}

          {/* 3. PRINT ROOM SEATING PLAN */}
          {printReport.mode === 'SEATING_PLAN' && activeExam && (
            <div
              className="relative doc-guilloche-gold p-7 max-w-4xl mx-auto text-slate-900 space-y-4 overflow-hidden"
              style={{
                border: '4px solid #0B1D51',
                boxShadow: 'inset 0 0 0 3px #ffffff, inset 0 0 0 5px #D97706',
              }}
            >
              <CornerOrnament color="#0B1D51" accentColor="#D97706" position="tl" />
              <CornerOrnament color="#0B1D51" accentColor="#D97706" position="tr" />
              <CornerOrnament color="#0B1D51" accentColor="#D97706" position="bl" />
              <CornerOrnament color="#0B1D51" accentColor="#D97706" position="br" />

              {/* Center Watermark */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-72 h-72 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="relative z-10 flex items-center justify-center gap-3.5 bg-gradient-to-r from-amber-50 via-white to-blue-50 border-2 border-amber-300 rounded-xl px-4 py-2.5">
                <img
                  src={schoolLogo}
                  alt="Madani Memorial Public School Crest"
                  className="h-18 w-18 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                  referrerPolicy="no-referrer"
                />
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt="Madani Memorial Public School"
                  className="h-22 sm:h-24 w-[84%] max-w-[660px] object-fill"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="relative z-10 text-center">
                <span className="inline-block px-5 py-1 rounded-lg bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-xs font-black uppercase tracking-wider border border-amber-300">
                  EXAM HALL SEATING ARRANGEMENT (बैठक व्यवस्था) · {seatingRoom} · {activeExam.className} ({activeExam.name} - {activeSession})
                </span>
              </div>

              <div
                className="grid gap-3"
                style={{ gridTemplateColumns: `repeat(${seatingCols}, minmax(0, 1fr))` }}
              >
                {(() => {
                  const benches: Student[][] = [];
                  for (let i = 0; i < examStudents.length; i += studentsPerBench) {
                    benches.push(examStudents.slice(i, i + studentsPerBench));
                  }
                  return benches.map((pair, bIdx) => (
                    <div
                      key={`p_bench_${bIdx}`}
                      className="p-2.5 bg-white border-2 border-[#0B1D51] rounded-xl space-y-1.5 shadow-2xs"
                    >
                      <div className="text-[10px] font-mono font-extrabold text-white bg-gradient-to-r from-[#0B1D51] to-[#0018A8] px-2 py-0.5 rounded flex justify-between">
                        <span>BENCH #{bIdx + 1}</span>
                        <span>ROW {(bIdx % seatingCols) + 1}</span>
                      </div>
                      {pair.map((stu) => (
                        <div key={stu.id} className="text-xs flex justify-between font-bold bg-amber-50/70 px-1.5 py-1 rounded border border-amber-200">
                          <span className="text-[#0B1D51] truncate">
                            {stu.firstName} {stu.lastName}
                          </span>
                          <span className="font-mono font-extrabold text-[#D90429] shrink-0">Roll: {stu.rollNo}</span>
                        </div>
                      ))}
                    </div>
                  ));
                })()}
              </div>
            </div>
          )}

          {/* 4. PRINT INVIGILATION DUTY CHART */}
          {printReport.mode === 'INVIGILATION_CHART' && activeExam && (
            <div
              className="relative doc-guilloche-blue p-7 max-w-3xl mx-auto text-slate-900 space-y-4 overflow-hidden"
              style={{
                border: '4px solid #0B1D51',
                boxShadow: 'inset 0 0 0 3px #ffffff, inset 0 0 0 5px #D90429',
              }}
            >
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tl" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tr" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="bl" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="br" />

              {/* Center Watermark */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-72 h-72 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="relative z-10 flex items-center justify-center gap-3.5 bg-gradient-to-r from-blue-50 via-white to-rose-50 border-2 border-blue-200 rounded-xl px-4 py-2.5">
                <img
                  src={schoolLogo}
                  alt="Madani Memorial Public School Crest"
                  className="h-18 w-18 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                  referrerPolicy="no-referrer"
                />
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt="Madani Memorial Public School"
                  className="h-22 sm:h-24 w-[84%] max-w-[660px] object-fill"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="relative z-10 text-center">
                <span className="inline-block px-5 py-1 rounded-lg bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-xs font-black uppercase tracking-wider border border-amber-300">
                  INVIGILATION DUTY ORDER (वीक्षक ड्यूटी चार्ट) · {activeExam.name} ({activeSession})
                </span>
              </div>
              <table className="w-full border-collapse border-2 border-[#0B1D51] text-xs bg-transparent">
                <thead>
                  <tr className="bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white">
                    <th className="border border-slate-400 p-2 text-left">Date &amp; Day</th>
                    <th className="border border-slate-400 p-2 text-left">Timing</th>
                    <th className="border border-slate-400 p-2 text-left">Class &amp; Subject</th>
                    <th className="border border-slate-400 p-2 text-left">Room</th>
                    <th className="border border-slate-400 p-2 text-left">Invigilator Name</th>
                    <th className="border border-slate-400 p-2 text-center">Teacher Sign</th>
                  </tr>
                </thead>
                <tbody>
                  {activeExamSchedules.map((sch) => (
                    <tr key={sch.id}>
                      <td className="border border-slate-300 p-2 font-mono">
                        <strong className="text-[#D90429]">{formatDateDMY(sch.examDate)}</strong> ({sch.dayName})
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {sch.startTime} - {sch.endTime}
                      </td>
                      <td className="border border-slate-300 p-2 font-bold text-[#0B1D51]">
                        {sch.className} · {sch.subject}
                      </td>
                      <td className="border border-slate-300 p-2 font-semibold">{sch.roomNo}</td>
                      <td className="border border-slate-300 p-2 font-extrabold text-[#0018A8]">
                        {sch.invigilatorName}
                      </td>
                      <td className="border border-slate-300 p-2 w-28" />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 5. PRINT MASTER TABULATION GAZETTE */}
          {printReport.mode === 'TABULATION_GAZETTE' && activeExam && (
            <div
              className="relative doc-guilloche-gold p-6 max-w-5xl mx-auto text-slate-900 space-y-4 overflow-hidden"
              style={{
                border: '4px solid #0B1D51',
                boxShadow: 'inset 0 0 0 3px #ffffff, inset 0 0 0 5px #D90429',
              }}
            >
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tl" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tr" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="bl" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="br" />

              {/* Center Watermark */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-72 h-72 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="relative z-10 flex items-center justify-center gap-3.5 bg-gradient-to-r from-amber-50 via-white to-blue-50 border-2 border-amber-300 rounded-xl px-4 py-2.5">
                <img
                  src={schoolLogo}
                  alt="Madani Memorial Public School Crest"
                  className="h-18 w-18 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                  referrerPolicy="no-referrer"
                />
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt="Madani Memorial Public School"
                  className="h-22 sm:h-24 w-[84%] max-w-[660px] object-fill"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="relative z-10 text-center">
                <span className="inline-block px-5 py-1 rounded-lg bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-xs font-black uppercase tracking-wider border border-amber-300">
                  MASTER RESULT TABULATION REGISTER (परीक्षाफल गजट) · {activeExam.name} — {activeExam.className} ({activeSession})
                </span>
              </div>
              <table className="w-full border-collapse border-2 border-[#0B1D51] text-[11px] bg-transparent">
                <thead>
                  <tr className="bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white">
                    <th className="border border-slate-400 p-1.5">Rank</th>
                    <th className="border border-slate-400 p-1.5">Roll</th>
                    <th className="border border-slate-400 p-1.5 text-left">Student Name</th>
                    {coreDirectory.subjects.map((sub) => (
                      <th key={sub.id} className="border border-slate-400 p-1.5 text-center">
                        {sub.name}
                      </th>
                    ))}
                    <th className="border border-slate-400 p-1.5 text-right">Total</th>
                    <th className="border border-slate-400 p-1.5 text-center">%</th>
                    <th className="border border-slate-400 p-1.5 text-center">Division</th>
                    <th className="border border-slate-400 p-1.5 text-center">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {studentBroadsheetRows.map((row) => (
                    <tr key={row.student.id}>
                      <td className="border border-slate-300 p-1.5 text-center font-mono font-extrabold text-[#D90429]">
                        {row.rank > 0 ? `#${row.rank}` : '—'}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-center font-mono font-bold text-[#0018A8]">{row.student.rollNo}</td>
                      <td className="border border-slate-300 p-1.5 font-bold text-[#0B1D51]">
                        {row.student.firstName} {row.student.lastName}
                      </td>
                      {row.subjectCells.map((c) => (
                        <td key={c.subject} className="border border-slate-300 p-1.5 text-center font-mono">
                          {c.isAbsent ? 'AB' : c.hasEntry ? c.obtained : '—'}
                        </td>
                      ))}
                      <td className="border border-slate-300 p-1.5 text-right font-mono font-extrabold">
                        {row.totalObt}/{row.totalMax}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-center font-mono font-bold text-[#0018A8]">
                        {row.pct.toFixed(1)}%
                      </td>
                      <td className="border border-slate-300 p-1.5 text-center font-semibold">{row.division}</td>
                      <td className="border border-slate-300 p-1.5 text-center font-extrabold text-emerald-800">{row.resultStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 6. DESIGNER SINGLE ADMIT CARD (ROYAL ORNAMENTAL FRAME + WATERMARK + QR + DATE SHEET) */}
          {printReport.mode === 'ADMIT_CARD' && printReport.student && (() => {
            const stu = printReport.student;
            return (
              <div
                key={stu.id}
                className="relative doc-guilloche-blue px-3 py-1.5 w-full text-slate-900 break-inside-avoid overflow-hidden shadow-md"
                style={{
                  border: '3px solid #0B1D51',
                  boxShadow: 'inset 0 0 0 2px #ffffff, inset 0 0 0 4px #D90429',
                }}
              >
                <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tl" />
                <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tr" />
                <CornerOrnament color="#0B1D51" accentColor="#D90429" position="bl" />
                <CornerOrnament color="#0B1D51" accentColor="#D90429" position="br" />

                {/* Watermark Logo */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                  <img
                    src={schoolLogo}
                    alt=""
                    className="w-44 h-44 rounded-full object-contain opacity-[0.07] mix-blend-multiply"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="relative z-10 space-y-1">
                  {/* Top Gradient Ribbon */}
                  <div className="h-1 bg-gradient-to-r from-[#D90429] via-amber-400 to-[#0018A8] rounded-full" />

                  {/* Top School Header: Round Logo + Stretched Double-Color School Name & Address Banner */}
                  <div className="flex items-center justify-center gap-3.5 bg-gradient-to-r from-blue-50 via-white to-rose-50 border border-blue-200 rounded-lg px-3 py-1.5">
                    <img
                      src={schoolLogo}
                      alt="Madani Memorial Public School Round Logo"
                      className="h-16 w-16 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                      referrerPolicy="no-referrer"
                    />
                    <img
                      src={DEFAULT_SCHOOL_CREST}
                      alt="Madani Memorial Public School, Nagora, Badnawar, Dhar - MP"
                      className="h-20 sm:h-22 w-[84%] max-w-[680px] object-fill"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  {/* Centered Highlighted ADMIT CARD Badge */}
                  <div className="flex items-center justify-center">
                    <div className="inline-flex flex-wrap items-center justify-center gap-2 px-5 py-0.5 rounded-md bg-gradient-to-r from-[#D90429] via-[#0B1D51] to-[#0018A8] text-white border border-amber-300 shadow-2xs">
                      <span className="text-xs font-black uppercase tracking-wider">
                        प्रवेश-पत्र / ADMIT CARD
                      </span>
                      <span className="text-amber-300 font-black">•</span>
                      <span className="text-xs font-mono font-extrabold text-amber-200">
                        {activeExam?.name || 'Annual Examination'} ({activeSession})
                      </span>
                    </div>
                  </div>

                  {/* Candidate Profile Card + Photo + QR Code */}
                  <div className="flex items-center justify-between gap-2.5 bg-transparent border border-blue-200 rounded-lg px-3 py-1 shadow-2xs">
                    <div className="flex-1 grid grid-cols-3 gap-x-3 gap-y-0.5 text-xs items-center">
                      <div className="col-span-2 bg-blue-50/80 px-2 py-0.5 rounded border border-blue-200 flex items-baseline justify-between gap-2">
                        <span className="text-[10px] font-extrabold uppercase text-slate-600 whitespace-nowrap">
                          Candidate (विद्यार्थी):
                        </span>
                        <span className="font-black text-sm text-[#0B1D51] truncate">
                          {stu.firstName} {stu.lastName}
                        </span>
                      </div>
                      <div className="bg-rose-50/90 px-2 py-0.5 rounded border border-rose-200 flex items-baseline justify-between gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase text-rose-800 whitespace-nowrap">
                          Roll No.:
                        </span>
                        <span className="font-mono font-black text-sm text-[#D90429]">
                          {stu.rollNo || '—'}
                        </span>
                      </div>
                      <div className="truncate">
                        <span className="text-slate-600 font-bold">Father (पिता):</span>{' '}
                        <strong className="text-slate-950 font-black">{stu.fatherName || '—'}</strong>
                      </div>
                      <div className="truncate">
                        <span className="text-slate-600 font-bold">Mother (माता):</span>{' '}
                        <strong className="text-slate-950 font-black">{stu.motherName || '—'}</strong>
                      </div>
                      <div className="truncate">
                        <span className="text-slate-600 font-bold">Class (कक्षा):</span>{' '}
                        <strong className="text-[#0018A8] font-black">{stu.className} ({stu.section})</strong>
                      </div>
                      <div className="truncate">
                        <span className="text-slate-600 font-bold">Adm No.:</span>{' '}
                        <strong className="font-mono text-slate-950 font-black">{stu.admissionNo}</strong>
                      </div>
                      <div className="truncate">
                        <span className="text-slate-600 font-bold">DOB (जन्म तिथि):</span>{' '}
                        <strong className="font-mono font-black">{formatDateDMY(stu.dob)}</strong>
                      </div>
                      <div className="truncate">
                        <span className="text-slate-600 font-bold">Session (सत्र):</span>{' '}
                        <strong className="font-mono text-[#D90429] font-black">{activeSession}</strong>
                      </div>
                    </div>

                    {/* Photo + QR Verification */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="w-15 h-18 rounded-md border-2 border-[#D90429] ring-1 ring-amber-300 overflow-hidden bg-slate-50 flex items-center justify-center shadow-2xs">
                        {resolveMediaUri(stu.photoUrl, mediaCache) ? (
                          <img
                            src={resolveMediaUri(stu.photoUrl, mediaCache)}
                            alt="Student"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 text-center px-1">Photo</span>
                        )}
                      </div>
                      <div className="flex flex-col items-center justify-center p-0.5 bg-white border border-slate-300 rounded-md">
                        <QRCodeSVG
                          value={`MMPS-ADMIT|ADM:${stu.admissionNo}|ROLL:${stu.rollNo}|NAME:${stu.firstName}|CLS:${stu.className}|EXAM:${activeExam?.name || 'EXAM'}`}
                          size={44}
                        />
                        <span className="text-[8px] font-mono font-extrabold text-[#0018A8]">VERIFIED</span>
                      </div>
                    </div>
                  </div>

                  {/* Centered Highlighted TIME-TABLE Box + Single-Line Schedule Table without Hall Column */}
                  {activeExamSchedules.length > 0 && (
                    <div>
                      <div className="flex items-center justify-center mb-0.5">
                        <div className="inline-flex items-center justify-center gap-2 px-5 py-0.5 rounded-md bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white border border-amber-300 shadow-2xs">
                          <span className="text-[11px] font-black uppercase tracking-wider">
                            📅 परीक्षा समय-सारणी / EXAMINATION TIME-TABLE
                          </span>
                        </div>
                      </div>
                      <table className="w-full border-collapse border-2 border-[#0B1D51] text-xs bg-transparent">
                        <thead>
                          <tr className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#0B1D51] text-white">
                            <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[6%] whitespace-nowrap">S.No</th>
                            <th className="border border-slate-400 px-2 py-0.5 text-left w-[27%]">Subject (विषय)</th>
                            <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[17%] whitespace-nowrap">Exam Date (दिनांक)</th>
                            <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[17%] whitespace-nowrap">Day (वार)</th>
                            <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[21%] whitespace-nowrap">Timing (समय)</th>
                            <th className="border border-slate-400 px-1.5 py-0.5 text-center w-[12%] whitespace-nowrap">Invigilator Sign</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeExamSchedules.map((sch, idx) => (
                            <tr key={sch.id}>
                              <td className="border border-slate-300 px-1.5 py-0.5 text-center font-mono font-extrabold whitespace-nowrap">{idx + 1}</td>
                              <td className="border border-slate-300 px-2 py-0.5 font-black text-[#0B1D51] whitespace-nowrap">
                                {sch.subject}
                              </td>
                              <td className="border border-slate-300 px-1.5 py-0.5 text-center font-mono font-black text-[#D90429] whitespace-nowrap">
                                {formatDateDMY(sch.examDate)}
                              </td>
                              <td className="border border-slate-300 px-1.5 py-0.5 text-center font-bold whitespace-nowrap">{sch.dayName}</td>
                              <td className="border border-slate-300 px-1.5 py-0.5 text-center font-mono font-extrabold text-slate-950 whitespace-nowrap">
                                {sch.startTime} - {sch.endTime}
                              </td>
                              <td className="border border-slate-300 px-1.5 py-0.5" />
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Instructions Strip + Principal Signature & Seal Only */}
                  <div className="flex items-end justify-between gap-3 pt-0.5">
                    <div className="flex-1 bg-amber-50/90 border border-amber-300 rounded-md px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-800">
                      <span><strong>निर्देश:</strong> यह प्रवेश पत्र प्रतिदिन परीक्षा कक्ष में साथ लाना अनिवार्य है। परीक्षा समय से 15 मिनट पूर्व उपस्थित हों।</span>
                    </div>
                    <div className="flex flex-col items-center shrink-0 text-xs font-extrabold pt-8">
                      <div className="border-t-2 border-[#D90429] w-44 pt-0.5 text-center text-[#D90429]">
                        Principal Signature &amp; Seal
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 7. DESIGNER TRANSFER CERTIFICATE (TC) */}
          {printReport.mode === 'TC' && printReport.student && (
            <div
              className="relative doc-guilloche-gold p-8 max-w-3xl mx-auto text-slate-900 space-y-4 overflow-hidden shadow-md"
              style={{
                border: '4px solid #0B1D51',
                boxShadow: 'inset 0 0 0 3px #ffffff, inset 0 0 0 6px #D90429',
              }}
            >
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tl" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tr" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="bl" />
              <CornerOrnament color="#0B1D51" accentColor="#D90429" position="br" />

              {/* Center Watermark */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                <img
                  src={schoolLogo}
                  alt=""
                  className="w-72 h-72 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="relative z-10 space-y-4">
                <div className="h-2 bg-gradient-to-r from-[#D90429] via-amber-400 to-[#0018A8] rounded-full" />
                <div className="flex items-center justify-center gap-3.5 bg-gradient-to-r from-amber-50 via-white to-blue-50 border-2 border-amber-300 rounded-xl px-4 py-2.5">
                  <img
                    src={schoolLogo}
                    alt="Madani Memorial Public School Crest"
                    className="h-18 w-18 sm:h-20 sm:w-20 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                    referrerPolicy="no-referrer"
                  />
                  <img
                    src={DEFAULT_SCHOOL_CREST}
                    alt="Madani Memorial Public School"
                    className="h-22 sm:h-24 w-[84%] max-w-[660px] object-fill"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="text-center">
                  <span className="inline-block px-6 py-1.5 rounded-lg bg-gradient-to-r from-[#D90429] via-[#0B1D51] to-[#0018A8] text-white text-sm font-extrabold uppercase tracking-wider border-2 border-amber-400">
                    शाला स्थानांतरण प्रमाण-पत्र / TRANSFER CERTIFICATE (TC)
                  </span>
                </div>

                <div className="flex justify-between text-xs font-mono bg-transparent px-3.5 py-2 rounded-lg border border-slate-300">
                  <span>
                    TC Serial No: <strong className="text-[#D90429]">TC/{activeSession}/{printReport.student.admissionNo}</strong>
                  </span>
                  <span>
                    Scholar / Admission No: <strong className="text-[#0018A8]">{printReport.student.admissionNo}</strong>
                  </span>
                  <span>
                    Issue Date: <strong>{formatDateDMY(todayIso())}</strong>
                  </span>
                </div>

                <table className="w-full border-collapse border-2 border-[#0B1D51] text-xs bg-transparent">
                  <tbody>
                    {[
                      ['1. Name of Student (विद्यार्थी का नाम)', `${printReport.student.firstName} ${printReport.student.lastName}`],
                      ["2. Father's Name (पिता का नाम)", printReport.student.fatherName || '—'],
                      ["3. Mother's Name (माता का नाम)", printReport.student.motherName || '—'],
                      ['4. Date of Birth (जन्म तिथि)', formatDateDMY(printReport.student.dob)],
                      ['5. Samagra SSSM ID & Aadhar No.', `SSSM: ${printReport.student.sssmId || '—'} · Aadhar: ${printReport.student.aadharNo || '—'}`],
                      ['6. Caste / Category & Nationality', `${printReport.student.caste || 'General'} · Indian (भारतीय)`],
                      ['7. Class Last Studied (अंतिम अध्ययनरत कक्षा)', `${printReport.student.className} (Section ${printReport.student.section})`],
                      ['8. School / Board Examination Result', 'Passed & Promoted to Next Higher Class (उत्तीर्ण)'],
                      ['9. Reason for Leaving the School (छोड़ने का कारण)', printReport.tcReason || 'Parent Request / Higher Studies'],
                      ['10. General Conduct & Character (आचरण एवं चरित्र)', printReport.tcCharacter || 'Exemplary (उत्तम)'],
                    ].map(([lbl, val], idx) => (
                      <tr key={idx}>
                        <td className="border border-slate-300 px-3 py-2 font-semibold text-slate-700 w-[48%]">{lbl}</td>
                        <td className="border border-slate-300 px-3 py-2 font-extrabold text-[#0B1D51]">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <p className="text-[11px] italic text-slate-700">
                  Certified that the above entries are verified from the official Scholar Register of Madani Memorial Public School, Nagora.
                </p>

                <div className="pt-10 flex items-end justify-between text-xs font-bold text-[#0B1D51]">
                  <div className="flex items-end gap-3">
                    <div className="p-1 bg-white border border-slate-300 rounded">
                      <QRCodeSVG
                        value={`MMPS-TC|ADM:${printReport.student.admissionNo}|NAME:${printReport.student.firstName}|DATE:${todayIso()}`}
                        size={52}
                      />
                    </div>
                    <div className="border-t-2 border-[#0B1D51] w-36 pt-1 text-center">Class Teacher / Clerk</div>
                  </div>
                  <div className="border-t-2 border-[#D90429] w-44 pt-1 text-center text-[#D90429]">
                    Principal Seal &amp; Signature
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 8. DESIGNER MP PRAGATI PATRA / CBSE PROGRESS REPORT CARD (SINGLE PRINT) */}
          {(printReport.mode === 'PRAGATI_PATRA' || printReport.mode === 'CBSE_CARD') &&
            printReport.student &&
            (() => {
              const stu = printReport.student;
              const bRow = studentBroadsheetRows.find((r) => r.student.id === stu.id);
              const stuMarks = academicOps.examMarks.filter(
                (m) => m.studentId === stu.id && (!activeExam || m.examId === activeExam.id)
              );
              const totalObt = bRow ? bRow.totalObt : stuMarks.reduce((s, m) => s + m.obtainedMarks, 0);
              const totalMax = bRow ? bRow.totalMax : stuMarks.reduce((s, m) => s + m.maxMarks, 0);
              const pct = totalMax > 0 ? ((totalObt / totalMax) * 100).toFixed(1) : '0.0';
              const overallGrade = computeGrade(Number(pct));
              const isCbse = printReport.mode === 'CBSE_CARD';
              const rskRule = detectRskClassTier(stu.className);
              const coGrade =
                Number(pct) >= 81 ? 'A+' : Number(pct) >= 61 ? 'A' : Number(pct) >= 41 ? 'B+' : 'B';
              const rskPromoStatus =
                rskRule.tierId === 'PRE_PRIMARY'
                  ? 'अगली कक्षा में समग्र प्रोन्नत (बालवाटिका FLN)'
                  : bRow?.resultStatus === 'FAIL'
                  ? 'पुनः परीक्षा हेतु पात्र (RSK Re-Exam)'
                  : 'उत्तीर्ण एवं अगली कक्षा में प्रोन्नत';

              return (
                <div
                  key={stu.id}
                  className="relative doc-guilloche-gold p-5 sm:p-6 w-full text-slate-900 break-inside-avoid overflow-hidden shadow-lg"
                  style={{
                    border: '4.5px solid #0B1D51',
                    boxShadow: 'inset 0 0 0 3px #ffffff, inset 0 0 0 6px #D97706',
                  }}
                >
                  <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tl" />
                  <CornerOrnament color="#0B1D51" accentColor="#D90429" position="tr" />
                  <CornerOrnament color="#0B1D51" accentColor="#D90429" position="bl" />
                  <CornerOrnament color="#0B1D51" accentColor="#D90429" position="br" />

                  {/* Center Watermark */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 mix-blend-multiply">
                    <img
                      src={schoolLogo}
                      alt=""
                      className="w-76 h-76 rounded-full object-contain opacity-[0.08] mix-blend-multiply"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div className="relative z-10 space-y-3.5">
                    {/* Official MP Rajya Shiksha Kendra (RSKMP) Top Strip */}
                    <div className="rounded-lg bg-[#0F2744] text-amber-200 px-3 py-1.5 text-center text-[10.5px] font-extrabold border border-amber-400">
                      मध्य प्रदेश शासन — स्कूल शिक्षा विभाग · राज्य शिक्षा केंद्र (RSKMP, भोपाल) मूल्यांकन पद्धति अनुसार
                    </div>

                    {/* School Header Banner: Round Logo + Stretched Double-Color School Name & Address Banner */}
                    <div className="flex items-center justify-center gap-3.5 bg-gradient-to-r from-amber-50 via-white to-blue-50 border-2 border-amber-300 rounded-xl px-4 py-2.5 shadow-2xs">
                      <img
                        src={schoolLogo}
                        alt="Madani Memorial Public School Crest"
                        className="h-18 w-18 sm:h-20 sm:w-20 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
                        referrerPolicy="no-referrer"
                      />
                      <img
                        src={DEFAULT_SCHOOL_CREST}
                        alt="Madani Memorial Public School"
                        className="h-22 sm:h-24 w-[84%] max-w-[660px] object-fill"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Report Card Title Ribbon */}
                    <div className="text-center">
                      <div className="inline-block px-7 py-1.5 rounded-xl bg-gradient-to-r from-[#D90429] via-[#0B1D51] to-[#0018A8] text-white border-2 border-amber-400 shadow-sm">
                        <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider">
                          {isCbse
                            ? 'SCHOLASTIC PROGRESS REPORT CARD · प्रगति पत्रक'
                            : 'वार्षिक मूल्यांकन प्रगति-पत्रक / RSKMP PROGRESS REPORT CARD'}
                        </h2>
                        <p className="text-[10.5px] font-bold text-amber-200">
                          {activeExam?.name || 'Annual Examination'} · {rskRule.tierNameHi} · सत्र {activeSession}
                        </p>
                      </div>
                    </div>

                    {/* Student Profile Details + Photo + QR */}
                    <div className="flex items-stretch justify-between gap-3.5 bg-transparent border-2 border-amber-300 rounded-xl p-3.5 shadow-2xs">
                      <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs">
                        <div className="sm:col-span-2 bg-blue-50/70 px-2.5 py-1.5 rounded-lg border border-blue-200">
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">Student Name (विद्यार्थी का नाम)</span>
                          <span className="font-extrabold text-sm text-[#0B1D51]">{stu.firstName} {stu.lastName}</span>
                        </div>
                        <div className="bg-rose-50/80 px-2.5 py-1.5 rounded-lg border border-rose-200">
                          <span className="text-[10px] font-bold uppercase text-rose-700 block">Roll No. (रोल नं.)</span>
                          <span className="font-mono font-black text-sm text-[#D90429]">{stu.rollNo || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-semibold">Class &amp; Sec:</span>{' '}
                          <strong className="text-[#0018A8]">{stu.className} - {stu.section}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 font-semibold">Scholar / Adm No:</span>{' '}
                          <strong className="font-mono text-slate-900">{stu.admissionNo}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 font-semibold">Date of Birth:</span>{' '}
                          <strong className="font-mono">{formatDateDMY(stu.dob)}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 font-semibold">Father&apos;s Name:</span>{' '}
                          <strong className="text-slate-900">{stu.fatherName || '—'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 font-semibold">Mother&apos;s Name:</span>{' '}
                          <strong className="text-slate-900">{stu.motherName || '—'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 font-semibold">Samagra SSSM ID:</span>{' '}
                          <strong className="font-mono">{stu.sssmId || '—'}</strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="w-21 h-26 border-2 border-[#0B1D51] ring-2 ring-amber-400 rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center">
                          {resolveMediaUri(stu.photoUrl, mediaCache) ? (
                            <img
                              src={resolveMediaUri(stu.photoUrl, mediaCache)}
                              alt="Student"
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span className="text-[10px] text-slate-400 text-center px-1">Student Photo</span>
                          )}
                        </div>
                        <div className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-300 rounded-lg">
                          <QRCodeSVG
                            value={`MMPS-RESULT|ADM:${stu.admissionNo}|NAME:${stu.firstName}|CLS:${stu.className}|PCT:${pct}%|RES:${bRow?.resultStatus || 'PASS'}`}
                            size={56}
                          />
                          <span className="text-[8px] font-mono font-bold text-[#0018A8] mt-1">SCAN RESULT</span>
                        </div>
                      </div>
                    </div>

                    {/* Scholastic Marks Table */}
                    <table className="w-full border-collapse border-2 border-[#0B1D51] text-xs bg-transparent">
                      <thead>
                        <tr className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#0B1D51] text-white">
                          <th className="border border-slate-400 p-2 text-left">S.No</th>
                          <th className="border border-slate-400 p-2 text-left">Subject (विषय)</th>
                          <th className="border border-slate-400 p-2 text-right">Max Marks (पूर्णांक)</th>
                          <th className="border border-slate-400 p-2 text-right">Theory (लिखित)</th>
                          <th className="border border-slate-400 p-2 text-right">Practical / Project</th>
                          <th className="border border-slate-400 p-2 text-right">Total Obtained (प्राप्तांक)</th>
                          <th className="border border-slate-400 p-2 text-center">Grade (ग्रेड)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stuMarks.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="border border-slate-300 p-4 text-center text-slate-500">
                              Subject marks will appear here once entered in Tab 5 (Marks Entry).
                            </td>
                          </tr>
                        ) : (
                          stuMarks.map((m, idx) => (
                            <tr key={m.id}>
                              <td className="border border-slate-300 p-2 font-mono font-bold">{idx + 1}</td>
                              <td className="border border-slate-300 p-2 font-extrabold text-[#0B1D51]">{m.subject}</td>
                              <td className="border border-slate-300 p-2 text-right font-mono">{m.maxMarks}</td>
                              <td className="border border-slate-300 p-2 text-right font-mono">
                                {m.isAbsent ? 'AB' : m.theoryMarks ?? m.obtainedMarks}
                              </td>
                              <td className="border border-slate-300 p-2 text-right font-mono">
                                {m.isAbsent ? '—' : m.practicalMarks ?? 0}
                              </td>
                              <td className="border border-slate-300 p-2 text-right font-mono font-extrabold text-slate-900">
                                {m.isAbsent ? 'AB' : m.obtainedMarks}
                              </td>
                                <td className="border border-slate-300 p-2 text-center font-mono font-extrabold text-[#0018A8]">
                                  {m.isAbsent
                                    ? 'AB'
                                    : computeGrade(m.maxMarks > 0 ? (m.obtainedMarks / m.maxMarks) * 100 : 0)}
                                </td>
                              </tr>
                            ))
                          )}
                          <tr className="bg-gradient-to-r from-amber-100 via-rose-50 to-amber-100 font-extrabold text-sm">
                            <td className="border-2 border-[#0B1D51] p-2 text-[#0B1D51]" colSpan={2}>
                              GRAND TOTAL (महायोग)
                            </td>
                            <td className="border-2 border-[#0B1D51] p-2 text-right font-mono">{totalMax}</td>
                            <td className="border-2 border-[#0B1D51] p-2 text-right font-mono text-[#0018A8]" colSpan={2}>
                              Percentage (प्रतिशत): {pct}%
                            </td>
                            <td className="border-2 border-[#0B1D51] p-2 text-right font-mono text-[#D90429] text-base">
                              {totalObt}
                            </td>
                            <td className="border-2 border-[#0B1D51] p-2 text-center font-mono text-[#0B1D51]">
                              {overallGrade}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                    {/* Part 2 & Part 3: Official MP Rajya Shiksha Kendra Co-Scholastic & Personal-Social Qualities */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                      <div className="border border-slate-400 rounded-lg overflow-hidden bg-white/90">
                        <div className="bg-[#0B1D51] text-white px-2.5 py-1 text-[10.5px] font-extrabold">
                          भाग-2: सह-शैक्षिक क्षेत्रों का मूल्यांकन (Co-Scholastic Areas)
                        </div>
                        <div className="divide-y divide-slate-200">
                          {RSK_MP_CO_SCHOLASTIC_AREAS.coScholastic.map((area, idx) => (
                            <div key={area.key} className="px-2.5 py-1 flex items-center justify-between">
                              <span className="font-semibold text-slate-800">{idx + 1}. {area.hi}</span>
                              <strong className="font-mono text-[#0B1D51]">{coGrade}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="border border-slate-400 rounded-lg overflow-hidden bg-white/90">
                        <div className="bg-[#0B1D51] text-white px-2.5 py-1 text-[10.5px] font-extrabold">
                          भाग-3: व्यक्तिगत एवं सामाजिक गुण (Personal &amp; Social Qualities)
                        </div>
                        <div className="divide-y divide-slate-200">
                          {RSK_MP_CO_SCHOLASTIC_AREAS.personalSocial.map((area, idx) => (
                            <div key={area.key} className="px-2.5 py-1 flex items-center justify-between">
                              <span className="font-semibold text-slate-800">{idx + 1}. {area.hi}</span>
                              <strong className="font-mono text-[#0B1D51]">{coGrade}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Final Result, Division & RSK Promotion Outcome Banner */}
                    <div className="grid grid-cols-3 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-center">
                        <span className="text-[10px] font-bold uppercase text-emerald-700 block">Final Result (परीक्षाफल)</span>
                        <strong className="text-sm font-black text-emerald-900">{bRow?.resultStatus || 'PASS (उत्तीर्ण)'} ({overallGrade})</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-blue-50 border-2 border-blue-300 text-center">
                        <span className="text-[10px] font-bold uppercase text-[#0018A8] block">Division (श्रेणी)</span>
                        <strong className="text-sm font-black text-[#0B1D51]">{bRow?.division || '1st Division'}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-amber-50 border-2 border-amber-300 text-center">
                        <span className="text-[10px] font-bold uppercase text-amber-800 block">Promotion Status (कक्षोन्नति)</span>
                        <strong className="text-xs font-black text-[#D90429]">{rskPromoStatus}</strong>
                      </div>
                    </div>

                    {/* Official MP Rajya Shiksha Kendra (RSKMP) Grading Scale Legend */}
                    <div className="text-[9.5px] font-mono text-slate-600 bg-white/80 px-3 py-1 rounded border border-slate-200 text-center">
                      <strong>MP RSK Grading Scale:</strong> A+ (91-100% Outstanding) · A (81-90% Excellent) · B+ (71-80% Very Good) · B (61-70% Good) · C+ (51-60% Above Avg) · C (41-50% Average) · D (33-40% Pass) · E (&lt;33% Re-Exam)
                    </div>

                    {/* Official Signatures (Clean Blank Space for Physical Seal & Sign) */}
                    <div className="pt-10 flex items-end justify-between text-xs font-bold">
                      <div className="border-t-2 border-[#0B1D51] w-36 pt-1 text-center text-[#0B1D51]">
                        Class Teacher Sign
                      </div>
                      <div className="border-t-2 border-slate-700 w-36 pt-1 text-center text-slate-700">
                        Parent / Guardian Sign
                      </div>
                      <div className="border-t-2 border-[#D90429] w-40 pt-1 text-center text-[#D90429]">
                        Principal Seal &amp; Sign
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
        </PrintModal>
      )}

      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle
                  className={`w-5 h-5 shrink-0 ${
                    confirmModal.tone === 'danger' ? 'text-red-600' : 'text-[#0018A8]'
                  }`}
                />
                <h3 className="text-sm font-extrabold text-[#0B1D51]">{confirmModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{confirmModal.message}</p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                रद्द करें (Cancel)
              </button>
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer shadow-xs ${
                  confirmModal.tone === 'danger'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#0018A8] hover:bg-[#0B1D51]'
                }`}
              >
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
      {excelModalMode === 'EXAM_MARKS' && activeExam && (
        <ExcelBulkImportModal
          isOpen
          kind="EXAM_MARKS"
          onClose={() => setExcelModalMode('NONE')}
          titleHi="परीक्षा के अंक Excel से अपलोड करें"
          titleEn="Bulk Upload Exam Marks via Excel (.xlsx / .csv)"
          contextSubtitle={`${activeExam.name} • ${activeExam.className} • कुल छात्र: ${examStudents.length}`}
          templateActions={[
            {
              id: 'all-subjects',
              label: 'सभी विषय Master Excel फॉर्मेट डाउनलोड करें',
              sublabel: 'All Subjects in 1 Sheet',
              variant: 'primary',
              onClick: () =>
                downloadExamMarksExcelTemplate({
                  exam: activeExam,
                  mode: 'ALL_SUBJECTS',
                  subjects: examSubjectSpecs,
                  students: examStudents,
                  existingMarks: academicOps.examMarks,
                  existingExamAttendance: examAttendances,
                }),
            },
            ...(activeSingleSubjectSpec
              ? [
                  {
                    id: 'single-subject',
                    label: `केवल ${activeSingleSubjectSpec.subject} फॉर्मेट डाउनलोड करें`,
                    sublabel: 'Theory + Prac + Attendance',
                    variant: 'secondary' as const,
                    onClick: () =>
                      downloadExamMarksExcelTemplate({
                        exam: activeExam,
                        mode: 'SINGLE_SUBJECT',
                        subjects: examSubjectSpecs,
                        singleSubject: activeSingleSubjectSpec,
                        students: examStudents,
                        existingMarks: academicOps.examMarks,
                        existingExamAttendance: examAttendances,
                      }),
                  },
                ]
              : []),
          ]}
          onParseFile={(file) =>
            parseExamMarksExcelFile({
              file,
              exam: activeExam,
              students: examStudents,
              subjects: examSubjectSpecs,
              activeSingleSubject: activeSingleSubjectSpec,
              allowedSubjectNames: isTeacherUser
                ? visibleSubjectsForActiveExam.map((s) => s.name)
                : undefined,
              existingMarks: academicOps.examMarks,
              existingExamAttendance: examAttendances,
              schedules: activeExamSchedules,
            })
          }
          onConfirmSave={handleSaveImportedExamMarks}
        />
      )}

      {excelModalMode === 'EXAM_ATTENDANCE' && activeExam && attSubject && (
        <ExcelBulkImportModal
          isOpen
          kind="EXAM_ATTENDANCE"
          onClose={() => setExcelModalMode('NONE')}
          titleHi="परीक्षा हॉल उपस्थिति Excel से अपलोड करें"
          titleEn="Bulk Upload Exam Hall Attendance via Excel (.xlsx / .csv)"
          contextSubtitle={`${activeExam.name} • ${activeExam.className} • विषय: ${attSubject} • छात्र: ${examStudents.length}`}
          templateActions={[
            {
              id: 'exam-att',
              label: `${attSubject} परीक्षा उपस्थिति फॉर्मेट डाउनलोड करें`,
              sublabel: 'P / A / L / UFM + Copy No',
              variant: 'primary',
              onClick: () =>
                downloadExamAttendanceExcelTemplate({
                  exam: activeExam,
                  subject: attSubject,
                  examDate: activeAttSchedule?.examDate || activeExam.startDate || todayIso(),
                  students: examStudents,
                  existingExamAttendance: examAttendances,
                }),
            },
          ]}
          onParseFile={(file) =>
            parseExamAttendanceExcelFile({
              file,
              exam: activeExam,
              subject: attSubject,
              examDate: activeAttSchedule?.examDate || activeExam.startDate || todayIso(),
              scheduleId: activeAttSchedule?.id,
              invigilatorName: activeAttSchedule?.invigilatorName,
              students: examStudents,
              existingExamAttendance: examAttendances,
            })
          }
          onConfirmSave={handleSaveImportedExamAttendance}
        />
      )}
    </div>
  );
};

