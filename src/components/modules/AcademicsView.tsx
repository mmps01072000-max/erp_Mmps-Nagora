import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  BookOpen,
  Edit2,
  Save,
  X,
  Calendar,
  CheckCircle2,
  GraduationCap,
  RefreshCw,
  MessageCircle,
  ClipboardCheck,
  Users,
  Upload,
  FileText,
  FileImage,
  Paperclip,
  Loader2,
  Copy,
  ClipboardPaste,
  Check,
  Lock,
  Printer,
  Download,
  Clock,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { HomeworkAttachment, HomeworkItem, PtmEventItem, SyllabusItem } from '../../types/erp';
import { formatDateDMY, formatFileSize, generateId, todayIso } from '../../lib/mediaUtils';
import { t } from '../../lib/i18n';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { copyTextSafe, HomeworkAttachmentList, HomeworkTextDisplay } from '../HomeworkAttachmentList';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { SchoolBellControlView } from './SchoolBellControlView';
import { CombinedTimetableSection } from '../CombinedTimetableSection';
import {
  buildTeacherPersonalSchedule,
  getTeacherAcademicScope,
  resolveLoggedInTeacher,
} from '../../lib/teacherAssignmentUtils';
import {
  exportSingleTeacherTimetableExcel,
  printSingleTeacherTimetable,
} from '../../lib/timetableExportUtils';

type AcademicsSubTab = 'sessions' | 'classes' | 'timetable' | 'homework' | 'syllabus' | 'ptm' | 'bell';

export const AcademicsView: React.FC = () => {
  const {
    lang,
    userRole,
    member,
    accessControl,
    activeSession,
    setActiveSession,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    updateCoreDirectory,
    updateStudentsData,
    updateFinanceData,
    updateAcademicOps,
    uploadHomeworkFile,
    deleteCloudAttachment,
    user,
  } = useErp();

  const isTeacherUser = userRole === 'TEACHER';
  const loggedInTeacher = useMemo(
    () => (isTeacherUser ? resolveLoggedInTeacher(coreDirectory.teachers, member) : null),
    [isTeacherUser, coreDirectory.teachers, member]
  );
  const personalTeacherSlots = useMemo(
    () =>
      isTeacherUser && loggedInTeacher
        ? buildTeacherPersonalSchedule(loggedInTeacher, academicOps.timetableEntries)
        : [],
    [isTeacherUser, loggedInTeacher, academicOps.timetableEntries]
  );

  // Strict Teacher Class + Subject Scope for Homework & Syllabus (Admin sees all; Teacher sees ONLY assigned class+subject)
  const teacherAcademicScope = useMemo(
    () =>
      getTeacherAcademicScope(
        loggedInTeacher,
        academicOps.timetableEntries,
        coreDirectory.classes.map((c) => c.name),
        coreDirectory.subjects.map((s) => s.name)
      ),
    [loggedInTeacher, academicOps.timetableEntries, coreDirectory.classes, coreDirectory.subjects]
  );
  const isTeacherAcademicLocked = isTeacherUser && !teacherAcademicScope.hasAnyAssignment;

  const visibleHomeworkClasses = useMemo(() => {
    if (!isTeacherUser) return coreDirectory.classes;
    return coreDirectory.classes.filter((c) =>
      teacherAcademicScope.allowedClassNames.some(
        (ac) => ac.trim().toLowerCase() === c.name.trim().toLowerCase()
      )
    );
  }, [isTeacherUser, coreDirectory.classes, teacherAcademicScope.allowedClassNames]);

  const allowedAcademicsSubTabs = useMemo<AcademicsSubTab[]>(() => {
    const all: AcademicsSubTab[] = [
      'sessions',
      'classes',
      'timetable',
      'homework',
      'syllabus',
      'ptm',
      'bell',
    ];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'academics', id)
    );
  }, [userRole, accessControl.permissions]);

  const [subTab, setSubTab] = useState<AcademicsSubTab>(() => {
    try {
      const raw = sessionStorage.getItem('mmps_pending_subtab');
      if (raw) {
        const parsed = JSON.parse(raw) as { tab?: string; subTab?: string };
        if (
          parsed?.tab === 'academics' &&
          parsed?.subTab &&
          isSubTabAllowedForRole(userRole, accessControl.permissions, 'academics', parsed.subTab)
        ) {
          sessionStorage.removeItem('mmps_pending_subtab');
          return parsed.subTab as AcademicsSubTab;
        }
      }
    } catch {
      // Ignore storage error
    }
    return allowedAcademicsSubTabs[0] || 'classes';
  });
  useReportActiveSubTab('academics', subTab);

  useEffect(() => {
    if (allowedAcademicsSubTabs.length > 0 && !allowedAcademicsSubTabs.includes(subTab)) {
      setSubTab(allowedAcademicsSubTabs[0]);
    }
  }, [allowedAcademicsSubTabs, subTab]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (
        custom.detail?.tab === 'academics' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'academics', custom.detail.subTab)
      ) {
        try {
          sessionStorage.removeItem('mmps_pending_subtab');
        } catch {
          // Ignore
        }
        setSubTab(custom.detail.subTab as AcademicsSubTab);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  // 1. Academic Sessions Master State
  const [newSessName, setNewSessName] = useState('');
  const [newSessStart, setNewSessStart] = useState('2027-04-01');
  const [newSessEnd, setNewSessEnd] = useState('2028-03-31');
  const [editingSessId, setEditingSessId] = useState<string | null>(null);
  const [editSessName, setEditSessName] = useState('');
  const [editSessStart, setEditSessStart] = useState('');
  const [editSessEnd, setEditSessEnd] = useState('');
  const [sessionActionMsg, setSessionActionMsg] = useState<string | null>(null);

  const sessionsList = useMemo(() => {
    return coreDirectory.sessions?.length
      ? coreDirectory.sessions
      : [
          { id: 'sess_2024_25', name: '2024-25', startDate: '2024-04-01', endDate: '2025-03-31', isActive: false },
          { id: 'sess_2025_26', name: '2025-26', startDate: '2025-04-01', endDate: '2026-03-31', isActive: false },
          { id: 'sess_2026_27', name: '2026-27', startDate: '2026-04-01', endDate: '2027-03-31', isActive: true },
          { id: 'sess_2027_28', name: '2027-28', startDate: '2027-04-01', endDate: '2028-03-31', isActive: false },
        ];
  }, [coreDirectory.sessions]);

  // 2. Classes, Sections & Subjects State
  const [newClassName, setNewClassName] = useState('');
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editClassName, setEditClassName] = useState('');

  const [newSectionName, setNewSectionName] = useState('');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editSectionName, setEditSectionName] = useState('');

  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubjectName, setEditSubjectName] = useState('');
  const [editSubjectCode, setEditSubjectCode] = useState('');
  const [editSubjectMaxMarks, setEditSubjectMaxMarks] = useState(100);

  // 3. Timetable State is managed inside CombinedTimetableSection

  // 4. Homework State (Class-wise PDF / Word / JPG Images)
  const [editingHwId, setEditingHwId] = useState<string | null>(null);
  const [hwClass, setHwClass] = useState(coreDirectory.classes[0]?.name || 'Class 1');
  const [hwSection, setHwSection] = useState('ALL');
  const [hwMultiClassMode, setHwMultiClassMode] = useState(false);
  const [hwSelectedClasses, setHwSelectedClasses] = useState<string[]>([]);
  const [hwSubject, setHwSubject] = useState(coreDirectory.subjects[0]?.name || 'Hindi');
  const [hwTitle, setHwTitle] = useState('');
  const [hwTextHi, setHwTextHi] = useState('');
  const [hwTextEn, setHwTextEn] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDueDate, setHwDueDate] = useState(todayIso());
  const [hwAttachments, setHwAttachments] = useState<HomeworkAttachment[]>([]);
  const [hwUploading, setHwUploading] = useState(false);
  const [hwUploadError, setHwUploadError] = useState<string | null>(null);
  const [hwSuccessMsg, setHwSuccessMsg] = useState<string | null>(null);
  const [hwClipboardHint, setHwClipboardHint] = useState<string | null>(null);
  const [hwCopiedBox, setHwCopiedBox] = useState<'hi' | 'en' | null>(null);
  const [hwFilterClass, setHwFilterClass] = useState<string>('ALL');

  // 5. Syllabus & Lesson Planner State
  const [editingSylId, setEditingSylId] = useState<string | null>(null);
  const [sylFilterClass, setSylFilterClass] = useState<string>('ALL');
  const [sylClass, setSylClass] = useState(coreDirectory.classes[0]?.name || 'Class 1');
  const [sylSubject, setSylSubject] = useState(coreDirectory.subjects[0]?.name || 'Hindi');
  const [sylTerm, setSylTerm] = useState<SyllabusItem['term']>('HALF_YEARLY');
  const [sylChapterNo, setSylChapterNo] = useState('Ch-1');
  const [sylTitle, setSylTitle] = useState('');
  const [sylTeacher, setSylTeacher] = useState('');
  const [sylTargetDate, setSylTargetDate] = useState(todayIso());
  const [sylPercent, setSylPercent] = useState<number>(0);

  // 6. PTM & Academic Event Calendar State
  const [editingPtmId, setEditingPtmId] = useState<string | null>(null);
  const [ptmTitleHi, setPtmTitleHi] = useState('');
  const [ptmTitleEn, setPtmTitleEn] = useState('');
  const [ptmType, setPtmType] = useState<PtmEventItem['eventType']>('PTM');
  const [ptmDate, setPtmDate] = useState(todayIso());
  const [ptmTime, setPtmTime] = useState('10:00 AM - 01:30 PM');
  const [ptmClasses, setPtmClasses] = useState('सभी कक्षाएं (All Classes)');
  const [ptmVenue, setPtmVenue] = useState('विद्यालय मुख्य सभागार (MMPS Main Campus)');
  const [ptmAgenda, setPtmAgenda] = useState('');

  const visibleHwSubjects = useMemo(() => {
    if (!isTeacherUser) return coreDirectory.subjects.map((s) => s.name);
    return teacherAcademicScope.getAllowedSubjectsForClass(hwClass);
  }, [isTeacherUser, coreDirectory.subjects, teacherAcademicScope, hwClass]);

  const visibleSylSubjects = useMemo(() => {
    if (!isTeacherUser) return coreDirectory.subjects.map((s) => s.name);
    return teacherAcademicScope.getAllowedSubjectsForClass(sylClass);
  }, [isTeacherUser, coreDirectory.subjects, teacherAcademicScope, sylClass]);

  // Keep Teacher's selected homework class & subject strictly inside their assigned scope
  useEffect(() => {
    if (!isTeacherUser) return;
    if (visibleHomeworkClasses.length === 0) {
      setHwClass('');
      setHwSubject('');
      return;
    }
    const validClass = visibleHomeworkClasses.some(
      (c) => c.name.trim().toLowerCase() === hwClass.trim().toLowerCase()
    );
    const nextClass = validClass ? hwClass : visibleHomeworkClasses[0].name;
    if (!validClass) setHwClass(nextClass);
    const allowedSubs = teacherAcademicScope.getAllowedSubjectsForClass(nextClass);
    if (
      allowedSubs.length > 0 &&
      !allowedSubs.some((s) => s.trim().toLowerCase() === hwSubject.trim().toLowerCase())
    ) {
      setHwSubject(allowedSubs[0]);
    }
  }, [isTeacherUser, visibleHomeworkClasses, hwClass, hwSubject, teacherAcademicScope]);

  // Keep Teacher's selected syllabus class & subject strictly inside their assigned scope
  useEffect(() => {
    if (!isTeacherUser) return;
    if (visibleHomeworkClasses.length === 0) {
      setSylClass('');
      setSylSubject('');
      return;
    }
    const validClass = visibleHomeworkClasses.some(
      (c) => c.name.trim().toLowerCase() === sylClass.trim().toLowerCase()
    );
    const nextClass = validClass ? sylClass : visibleHomeworkClasses[0].name;
    if (!validClass) setSylClass(nextClass);
    const allowedSubs = teacherAcademicScope.getAllowedSubjectsForClass(nextClass);
    if (
      allowedSubs.length > 0 &&
      !allowedSubs.some((s) => s.trim().toLowerCase() === sylSubject.trim().toLowerCase())
    ) {
      setSylSubject(allowedSubs[0]);
    }
  }, [isTeacherUser, visibleHomeworkClasses, sylClass, sylSubject, teacherAcademicScope]);

  const scopedSyllabusAll = useMemo(() => {
    const all = academicOps.syllabusItems || [];
    if (!isTeacherUser) return all;
    return all.filter((item) => teacherAcademicScope.canAccessSyllabus(item));
  }, [academicOps.syllabusItems, isTeacherUser, teacherAcademicScope]);

  const syllabusList = useMemo(() => {
    if (sylFilterClass === 'ALL') return scopedSyllabusAll;
    return scopedSyllabusAll.filter(
      (item) => item.className.trim().toLowerCase() === sylFilterClass.trim().toLowerCase()
    );
  }, [scopedSyllabusAll, sylFilterClass]);

  const overallSyllabusAverage = useMemo(() => {
    if (syllabusList.length === 0) return 0;
    const sum = syllabusList.reduce((acc, item) => acc + (Number(item.completionPercent) || 0), 0);
    return Math.round(sum / syllabusList.length);
  }, [syllabusList]);

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSessName.trim();
    if (!clean) return;
    updateCoreDirectory((prev) => {
      const exists = (prev.sessions || []).some(
        (s) => s.name.trim().toLowerCase() === clean.toLowerCase()
      );
      const nextSessions = exists
        ? (prev.sessions || []).map((s) =>
            s.name.trim().toLowerCase() === clean.toLowerCase()
              ? { ...s, name: clean, startDate: newSessStart, endDate: newSessEnd, isActive: true }
              : { ...s, isActive: false }
          )
        : [
            ...(prev.sessions || []).map((s) => ({ ...s, isActive: false })),
            {
              id: generateId('sess'),
              name: clean,
              startDate: newSessStart,
              endDate: newSessEnd,
              isActive: true,
            },
          ];
      return {
        ...prev,
        settings: { ...prev.settings, activeAcademicYear: clean },
        sessions: nextSessions,
      };
    });
    setActiveSession(clean);
    setNewSessName('');
    setSessionActionMsg(`✅ नया शैक्षणिक सत्र "${clean}" जोड़ा गया और सक्रिय (Active) कर दिया गया है!`);
    setTimeout(() => setSessionActionMsg(null), 5000);
  };

  const handleSyncStudentsToActiveSession = () => {
    updateStudentsData((prev) => ({
      ...prev,
      students: prev.students.map((stu) =>
        (stu.status || 'ACTIVE') === 'ACTIVE'
          ? { ...stu, academicYear: activeSession }
          : stu
      ),
    }));
    setSessionActionMsg(
      `✅ सभी सक्रिय छात्रों (${studentsData.students.filter((s) => (s.status || 'ACTIVE') === 'ACTIVE').length}) का शैक्षणिक सत्र "${activeSession}" पर अपडेट कर दिया गया है!`
    );
    setTimeout(() => setSessionActionMsg(null), 5000);
  };

  const handleCopyFeeStructureToActiveSession = () => {
    const currentSessionFees = financeData.feeStructures.filter(
      (f) => f.academicYear === activeSession
    );
    if (currentSessionFees.length > 0) {
      setSessionActionMsg(`ℹ️ सत्र "${activeSession}" में पहले से ${currentSessionFees.length} कक्षाओं की फीस संरचना मौजूद है।`);
      setTimeout(() => setSessionActionMsg(null), 5000);
      return;
    }
    const templateFees = financeData.feeStructures;
    if (templateFees.length === 0) {
      setSessionActionMsg('⚠️ कॉपी करने के लिए कोई पिछली फीस संरचना नहीं मिली।');
      setTimeout(() => setSessionActionMsg(null), 5000);
      return;
    }
    const seenClasses = new Set<string>();
    const copied = templateFees
      .filter((f) => {
        if (seenClasses.has(f.className)) return false;
        seenClasses.add(f.className);
        return true;
      })
      .map((f) => ({
        ...f,
        id: generateId('fst'),
        academicYear: activeSession,
      }));
    updateFinanceData((prev) => ({
      ...prev,
      feeStructures: [...prev.feeStructures, ...copied],
    }));
    setSessionActionMsg(`✅ ${copied.length} कक्षाओं की फीस संरचना नए सत्र "${activeSession}" में कॉपी कर दी गई है!`);
    setTimeout(() => setSessionActionMsg(null), 5000);
  };

  const handleAddClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    updateCoreDirectory((prev) => ({
      ...prev,
      classes: [...prev.classes, { id: generateId('cls'), name: newClassName.trim(), order: prev.classes.length + 1 }],
    }));
    setNewClassName('');
  };

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionName.trim()) return;
    updateCoreDirectory((prev) => ({
      ...prev,
      sections: [...prev.sections, { id: generateId('sec'), name: newSectionName.trim().toUpperCase() }],
    }));
    setNewSectionName('');
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    updateCoreDirectory((prev) => ({
      ...prev,
      subjects: [
        ...prev.subjects,
        {
          id: generateId('sub'),
          name: newSubjectName.trim(),
          code: newSubjectCode.trim().toUpperCase() || newSubjectName.trim().slice(0, 3).toUpperCase(),
          maxMarks: 100,
        },
      ],
    }));
    setNewSubjectName('');
    setNewSubjectCode('');
  };

  const handleHomeworkFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setHwUploadError(null);
    setHwSuccessMsg(null);
    setHwUploading(true);
    try {
      const uploaded: HomeworkAttachment[] = [];
      for (const file of files) {
        const att = await uploadHomeworkFile(`hw_${hwClass}`, file);
        uploaded.push(att);
      }
      setHwAttachments((prev) => [...prev, ...uploaded]);
      if (!hwTitle.trim() && uploaded[0]?.name) {
        const cleanName = uploaded[0].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        if (cleanName) setHwTitle(cleanName);
      }
    } catch (err) {
      setHwUploadError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
          ? 'फाइल अपलोड करने में समस्या आई। कृपया पुनः प्रयास करें।'
          : 'Failed to upload file. Please retry.'
      );
    } finally {
      setHwUploading(false);
    }
  };

  const handleRemoveDraftAttachment = (att: HomeworkAttachment) => {
    setHwAttachments((prev) => prev.filter((x) => x.id !== att.id));
    // Only delete from cloud if no already-saved homework references this URL
    const usedInSaved = coreDirectory.homework.some((hw) =>
      (hw.attachments || []).some((a) => a.url === att.url)
    );
    if (!usedInSaved) {
      void deleteCloudAttachment(att.url);
    }
  };

  const handlePasteHomeworkText = async (target: 'hi' | 'en') => {
    setHwClipboardHint(null);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip && clip.trim()) {
          if (target === 'hi') {
            setHwTextHi((prev) => (prev.trim() ? `${prev}\n${clip}` : clip));
          } else {
            setHwTextEn((prev) => (prev.trim() ? `${prev}\n${clip}` : clip));
          }
          return;
        }
      }
      setHwClipboardHint(
        lang === 'hi'
          ? 'सीधे बॉक्स पर टैप करके Paste (Ctrl+V / Long-Press → Paste) करें।'
          : 'Tap inside the box and use Paste (Ctrl+V / Long-Press → Paste).'
      );
    } catch {
      setHwClipboardHint(
        lang === 'hi'
          ? 'ब्राउज़र अनुमति के कारण कृपया सीधे बॉक्स में टैप करके Paste (Ctrl+V / Long-Press → Paste) करें।'
          : 'Browser blocked auto-paste — tap inside the box and press Ctrl+V or Long-Press → Paste.'
      );
    }
  };

  const handleCopyDraftText = async (target: 'hi' | 'en') => {
    const content = target === 'hi' ? hwTextHi.trim() : hwTextEn.trim();
    if (!content) return;
    const ok = await copyTextSafe(content);
    if (ok) {
      setHwCopiedBox(target);
      setTimeout(() => setHwCopiedBox((prev) => (prev === target ? null : prev)), 1600);
    }
  };

  const resetHomeworkForm = () => {
    setEditingHwId(null);
    setHwTitle('');
    setHwTextHi('');
    setHwTextEn('');
    setHwDesc('');
    setHwAttachments([]);
    setHwUploadError(null);
    setHwClipboardHint(null);
    setHwMultiClassMode(false);
    setHwSelectedClasses([]);
  };

  const handleSaveHomework = (e: React.FormEvent) => {
    e.preventDefault();
    if (isTeacherAcademicLocked) return;
    const cleanHi = hwTextHi.trim();
    const cleanEn = hwTextEn.trim();
    const cleanLegacyDesc = hwDesc.trim();
    const firstTextLine = (cleanHi || cleanEn || cleanLegacyDesc)
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean);

    const resolvedTitle =
      hwTitle.trim() ||
      (hwAttachments[0]?.name
        ? hwAttachments[0].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
        : '') ||
      (firstTextLine ? firstTextLine.slice(0, 72) : '');

    if (!resolvedTitle && hwAttachments.length === 0 && !cleanHi && !cleanEn && !cleanLegacyDesc) {
      return;
    }

    const finalTitle = resolvedTitle || `${hwSubject} Homework`;
    const combinedDesc =
      cleanLegacyDesc ||
      [cleanHi, cleanEn].filter(Boolean).join('\n\n') ||
      '';

    if (editingHwId) {
      if (isTeacherUser && !teacherAcademicScope.canAccessHomework({ className: hwClass, subject: hwSubject })) {
        return;
      }
      const existing = coreDirectory.homework.find((x) => x.id === editingHwId);
      const hwObj: HomeworkItem = {
        id: editingHwId,
        className: hwClass,
        section: hwSection,
        subject: hwSubject,
        title: finalTitle,
        description: combinedDesc,
        textHi: cleanHi || undefined,
        textEn: cleanEn || undefined,
        dueDate: hwDueDate,
        assignedDate: existing?.assignedDate || todayIso(),
        teacherName: existing?.teacherName || loggedInTeacher?.name || user?.displayName || 'Admin',
        attachments: hwAttachments.length > 0 ? hwAttachments : undefined,
      };
      updateCoreDirectory((prev) => ({
        ...prev,
        homework: prev.homework.map((x) => (x.id === editingHwId ? hwObj : x)),
      }));
      setHwSuccessMsg(
        lang === 'hi'
          ? `गृहकार्य (${hwClass}) सफलतापूर्वक अपडेट हो गया।`
          : `Homework updated for ${hwClass}.`
      );
      resetHomeworkForm();
      return;
    }

    const rawTargets =
      hwMultiClassMode && hwSelectedClasses.length > 0 ? hwSelectedClasses : [hwClass];
    const targetClasses = isTeacherUser
      ? rawTargets.filter((cls) =>
          teacherAcademicScope.canAccessHomework({ className: cls, subject: hwSubject })
        )
      : rawTargets;
    if (targetClasses.length === 0) return;

    const assignedDate = todayIso();
    const authorName = loggedInTeacher?.name || user?.displayName || 'Admin';

    const newItems: HomeworkItem[] = targetClasses.map((clsName) => ({
      id: generateId('hw'),
      className: clsName,
      section: hwSection,
      subject: hwSubject,
      title: finalTitle,
      description: combinedDesc,
      textHi: cleanHi || undefined,
      textEn: cleanEn || undefined,
      dueDate: hwDueDate,
      assignedDate,
      teacherName: authorName,
      attachments: hwAttachments.length > 0 ? [...hwAttachments] : undefined,
    }));

    updateCoreDirectory((prev) => ({
      ...prev,
      homework: [...newItems, ...prev.homework],
    }));

    setHwSuccessMsg(
      lang === 'hi'
        ? `${targetClasses.join(', ')} के लिए गृहकार्य (${hwAttachments.length} फाइल) क्लाउड पर प्रकाशित हो गया!`
        : `Homework published for ${targetClasses.join(', ')} (${hwAttachments.length} file${hwAttachments.length === 1 ? '' : 's'}).`
    );
    resetHomeworkForm();
  };

  const handleDeleteHomework = (hw: HomeworkItem) => {
    if (isTeacherUser && !teacherAcademicScope.canAccessHomework(hw)) return;
    const remaining = coreDirectory.homework.filter((x) => x.id !== hw.id);
    updateCoreDirectory((prev) => ({
      ...prev,
      homework: prev.homework.filter((x) => x.id !== hw.id),
    }));
    // Clean up cloud attachment files that are no longer used by any other homework
    (hw.attachments || []).forEach((att) => {
      const stillReferenced = remaining.some((other) =>
        (other.attachments || []).some((a) => a.url === att.url)
      );
      if (!stillReferenced) {
        void deleteCloudAttachment(att.url);
      }
    });
  };

  const scopedHomeworkAll = useMemo(() => {
    const list = coreDirectory.homework || [];
    if (!isTeacherUser) return list;
    return list.filter((hw) => teacherAcademicScope.canAccessHomework(hw));
  }, [coreDirectory.homework, isTeacherUser, teacherAcademicScope]);

  const filteredHomeworkList = useMemo(() => {
    if (hwFilterClass === 'ALL') return scopedHomeworkAll;
    return scopedHomeworkAll.filter(
      (hw) => hw.className.trim().toLowerCase() === hwFilterClass.trim().toLowerCase()
    );
  }, [scopedHomeworkAll, hwFilterClass]);

  const handleSaveSyllabus = (e: React.FormEvent) => {
    e.preventDefault();
    if (isTeacherAcademicLocked) return;
    if (isTeacherUser && !teacherAcademicScope.canAccessSyllabus({ className: sylClass, subject: sylSubject })) {
      return;
    }
    if (!sylTitle.trim()) return;
    const sylId = editingSylId || generateId('syl');
    const pct = Math.min(100, Math.max(0, Number(sylPercent) || 0));
    const status: SyllabusItem['status'] =
      pct >= 100 ? 'COMPLETED' : pct > 0 ? 'IN_PROGRESS' : 'PENDING';
    const item: SyllabusItem = {
      id: sylId,
      academicYear: activeSession,
      className: sylClass,
      subject: sylSubject,
      term: sylTerm,
      chapterNo: sylChapterNo.trim() || 'Ch-1',
      chapterTitle: sylTitle.trim(),
      teacherName: sylTeacher.trim() || user?.displayName || 'Subject Teacher',
      targetDate: sylTargetDate,
      completionPercent: pct,
      status,
    };
    updateAcademicOps((prev) => {
      const list = prev.syllabusItems || [];
      const exists = list.some((x) => x.id === sylId);
      return {
        ...prev,
        syllabusItems: exists ? list.map((x) => (x.id === sylId ? item : x)) : [item, ...list],
      };
    });
    setEditingSylId(null);
    setSylTitle('');
    setSylPercent(0);
  };

  const handleUpdateSyllabusPercent = (id: string, pct: number) => {
    updateAcademicOps((prev) => ({
      ...prev,
      syllabusItems: (prev.syllabusItems || []).map((item) =>
        item.id === id
          ? {
              ...item,
              completionPercent: pct,
              status: pct >= 100 ? 'COMPLETED' : pct > 0 ? 'IN_PROGRESS' : 'PENDING',
            }
          : item
      ),
    }));
  };

  const handleSavePtm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ptmTitleHi.trim() && !ptmTitleEn.trim()) return;
    const pId = editingPtmId || generateId('ptm');
    const item: PtmEventItem = {
      id: pId,
      academicYear: activeSession,
      title: ptmTitleEn.trim() || ptmTitleHi.trim(),
      titleHi: ptmTitleHi.trim() || ptmTitleEn.trim(),
      eventType: ptmType,
      date: ptmDate,
      timeSlot: ptmTime.trim() || '10:00 AM - 01:00 PM',
      targetClasses: ptmClasses.trim() || 'All Classes',
      venue: ptmVenue.trim() || 'School Campus',
      agenda: ptmAgenda.trim(),
      status: 'UPCOMING',
    };
    updateAcademicOps((prev) => {
      const list = prev.ptmEvents || [];
      const exists = list.some((x) => x.id === pId);
      return {
        ...prev,
        ptmEvents: exists ? list.map((x) => (x.id === pId ? item : x)) : [item, ...list],
      };
    });
    setEditingPtmId(null);
    setPtmTitleHi('');
    setPtmTitleEn('');
    setPtmAgenda('');
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="bg-gradient-to-r from-[#0C4A6E] via-[#0284C7] to-[#2563EB] text-white rounded-2xl p-5 shadow-md border border-cyan-900/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-cyan-100 text-[10px] font-black uppercase tracking-wider mb-1">
            Academic Sessions · Classes &amp; Subjects · Timetable · Homework · Syllabus · PTM
          </span>
          <h1 className="text-xl font-extrabold text-white">
            {t(lang, 'navAcademics')} — {lang === 'hi' ? `सक्रिय सत्र ${activeSession}` : `Active Session ${activeSession}`}
          </h1>
          <p className="text-xs text-cyan-100 mt-0.5">
            शैक्षणिक सत्र प्रबंधन (Academic Session Master), कक्षाएं व विषय, साप्ताहिक समय-सारणी, गृहकार्य, पाठ्यक्रम ट्रैकर एवं PTM कैलेंडर
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white/95 border border-cyan-200 rounded-xl shadow-xs">
          {(
            [
              ['sessions', '1. शैक्षणिक सत्र (Sessions)', 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'],
              ['classes', '2. कक्षाएं व विषय (Classes)', 'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100'],
              ['timetable', '3. समय-सारणी (Timetable)', 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'],
              ['homework', '4. गृहकार्य (Homework)', 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'],
              ['syllabus', '5. पाठ्यक्रम (Syllabus)', 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'],
              ['ptm', '6. PTM व कैलेंडर', 'bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100'],
              ['bell', '7. 🔔 स्कूल घंटी (Auto Bell)', 'bg-orange-50 text-orange-900 border-orange-300 hover:bg-orange-100'],
            ] as const
          )
            .filter(([id]) => allowedAcademicsSubTabs.includes(id))
            .map(([id, label, tone]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3 py-2 text-xs font-extrabold rounded-lg cursor-pointer whitespace-nowrap border transition-all ${
                subTab === id
                  ? 'bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white border-transparent shadow-sm'
                  : tone
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* SubTab 1: Academic Sessions Master & New Session Roll-Over Studio */}
      {subTab === 'sessions' && (
        <div className="space-y-5">
          {sessionActionMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-xs font-extrabold text-emerald-950 flex items-center justify-between">
              <span>{sessionActionMsg}</span>
              <button
                type="button"
                onClick={() => setSessionActionMsg(null)}
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Add New Academic Session + Quick Presets + Roll-Over Utilities */}
            <div className="lg:col-span-5 space-y-4">
              <form
                onSubmit={handleAddSession}
                className="bg-white border-2 border-blue-200 rounded-2xl p-5 space-y-4 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-[#D90429]" />
                    <h2 className="text-sm font-black text-[#0B1D51]">
                      नया शैक्षणिक सत्र जोड़ें (Add Academic Session)
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0018A8] font-mono text-[11px] font-black">
                    सक्रिय: {activeSession}
                  </span>
                </div>

                {/* 1-Click Quick Year Presets */}
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-600 mb-1.5">
                    ⚡ 1-क्लिक में सत्र जोड़ें व सक्रिय करें (Quick Add &amp; Switch):
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {['2023-24', '2024-25', '2025-26', '2026-27', '2027-28', '2028-29', '2029-30', '2030-31'].map(
                      (preset) => {
                        const isCurrent = activeSession === preset;
                        const exists = sessionsList.some((s) => s.name === preset);
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              const startYear = Number(preset.split('-')[0]) || 2026;
                              if (!exists) {
                                updateCoreDirectory((prev) => ({
                                  ...prev,
                                  settings: { ...prev.settings, activeAcademicYear: preset },
                                  sessions: [
                                    ...(prev.sessions || []).map((s) => ({ ...s, isActive: false })),
                                    {
                                      id: `sess_${preset.replace('-', '_')}`,
                                      name: preset,
                                      startDate: `${startYear}-04-01`,
                                      endDate: `${startYear + 1}-03-31`,
                                      isActive: true,
                                    },
                                  ],
                                }));
                              }
                              setActiveSession(preset);
                              setSessionActionMsg(`✅ शैक्षणिक सत्र "${preset}" सक्रिय (Active) कर दिया गया है!`);
                              setTimeout(() => setSessionActionMsg(null), 4000);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-extrabold border cursor-pointer transition-all ${
                              isCurrent
                                ? 'bg-[#D90429] text-white border-[#D90429] shadow-xs'
                                : exists
                                ? 'bg-blue-50 text-[#0018A8] border-blue-200 hover:bg-blue-100'
                                : 'bg-slate-50 text-slate-700 border-dashed border-slate-300 hover:border-blue-400 hover:text-[#0018A8]'
                            }`}
                          >
                            {preset} {isCurrent ? '✓' : exists ? '' : '+'}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      सत्र का नाम (Session) *
                    </label>
                    <input
                      required
                      value={newSessName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewSessName(val);
                        const match = val.match(/^(\d{4})/);
                        if (match) {
                          const y = Number(match[1]);
                          setNewSessStart(`${y}-04-01`);
                          setNewSessEnd(`${y + 1}-03-31`);
                        }
                      }}
                      placeholder="e.g. 2027-28"
                      className="w-full h-9 px-3 text-xs font-mono font-bold border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      प्रारंभ तिथि (Start Date)
                    </label>
                    <input
                      type="date"
                      value={newSessStart}
                      onChange={(e) => setNewSessStart(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      समाप्ति तिथि (End Date)
                    </label>
                    <input
                      type="date"
                      value={newSessEnd}
                      onChange={(e) => setNewSessEnd(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>नया शैक्षणिक सत्र जोड़ें और सक्रिय करें (Add &amp; Activate Session)</span>
                </button>
              </form>

              {/* Session Roll-Over & Bulk Sync Tools */}
              <div className="bg-gradient-to-br from-amber-50 via-white to-blue-50 border-2 border-amber-300 rounded-2xl p-5 space-y-3 shadow-xs">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[#0018A8]" />
                  <h3 className="text-sm font-black text-[#0B1D51]">
                    नया सत्र रोल-ओवर एवं ऑटो-सिंक टूल्स (Session Roll-Over Tools)
                  </h3>
                </div>
                <p className="text-xs text-slate-600">
                  नया सत्र ({activeSession}) चुनने के बाद एक क्लिक में सभी सक्रिय छात्रों और फीस संरचना को वर्तमान सत्र के साथ सिंक करें:
                </p>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleSyncStudentsToActiveSession}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#0018A8] hover:bg-blue-900 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      सभी सक्रिय छात्रों का सत्र &ldquo;{activeSession}&rdquo; पर सेट करें
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyFeeStructureToActiveSession}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      पिछली कक्षा फीस संरचना को सत्र &ldquo;{activeSession}&rdquo; में कॉपी करें
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Registered Academic Sessions Table with Live Stats */}
            <div className="lg:col-span-7 bg-white border-2 border-cyan-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="px-5 py-3.5 bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black">
                    पंजीकृत शैक्षणिक सत्र सूची (Configured Academic Sessions — {sessionsList.length})
                  </h3>
                  <p className="text-[11px] text-blue-100">
                    किसी भी सत्र को संपादित (Edit) करें, सक्रिय (Active) करें या सत्र-वार रिकॉर्ड देखें
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {sessionsList.map((sess) => {
                  const isCurrent = sess.name === activeSession;
                  const studentCount = studentsData.students.filter(
                    (s) => (s.academicYear || activeSession) === sess.name
                  ).length;
                  const feeReceiptsCount = financeData.feeRecords.filter(
                    (f) => f.academicYear === sess.name
                  ).length;
                  const examsCount = academicOps.exams.filter(
                    (ex) => ex.academicYear === sess.name
                  ).length;

                  return (
                    <div
                      key={sess.id || sess.name}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isCurrent ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      {editingSessId === sess.id ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                          <input
                            value={editSessName}
                            onChange={(e) => setEditSessName(e.target.value)}
                            placeholder="Session e.g. 2027-28"
                            className="h-8 px-2.5 text-xs font-mono font-bold border border-blue-300 rounded-lg bg-white"
                          />
                          <input
                            type="date"
                            value={editSessStart}
                            onChange={(e) => setEditSessStart(e.target.value)}
                            className="h-8 px-2 text-xs font-mono border border-blue-300 rounded-lg bg-white"
                          />
                          <input
                            type="date"
                            value={editSessEnd}
                            onChange={(e) => setEditSessEnd(e.target.value)}
                            className="h-8 px-2 text-xs font-mono border border-blue-300 rounded-lg bg-white"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const clean = editSessName.trim();
                                if (!clean) return;
                                updateCoreDirectory((prev) => ({
                                  ...prev,
                                  settings: isCurrent
                                    ? { ...prev.settings, activeAcademicYear: clean }
                                    : prev.settings,
                                  sessions: (prev.sessions || []).map((x) =>
                                    x.id === sess.id
                                      ? {
                                          ...x,
                                          name: clean,
                                          startDate: editSessStart,
                                          endDate: editSessEnd,
                                        }
                                      : x
                                  ),
                                }));
                                if (isCurrent) setActiveSession(clean);
                                setEditingSessId(null);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSessId(null)}
                              className="p-1.5 rounded-lg border border-slate-300 text-slate-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-black text-base text-[#0B1D51]">
                                सत्र {sess.name}
                              </span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-black uppercase">
                                  सक्रिय सत्र (ACTIVE SESSION) ✓
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 font-mono">
                              अवधि:{' '}
                              <strong>
                                {sess.startDate ? formatDateDMY(sess.startDate) : '01/04/' + sess.name.slice(0, 4)}
                              </strong>{' '}
                              से{' '}
                              <strong>
                                {sess.endDate
                                  ? formatDateDMY(sess.endDate)
                                  : '31/03/' + (Number(sess.name.slice(0, 4)) + 1 || '2027')}
                              </strong>
                            </p>
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-0.5">
                              <span>
                                👨‍🎓 छात्र: <strong className="text-[#0018A8]">{studentCount}</strong>
                              </span>
                              <span>·</span>
                              <span>
                                🧾 फीस रसीदें: <strong className="text-emerald-700">{feeReceiptsCount}</strong>
                              </span>
                              <span>·</span>
                              <span>
                                📝 परीक्षाएं: <strong className="text-[#D90429]">{examsCount}</strong>
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isCurrent && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSession(sess.name);
                                  setSessionActionMsg(`✅ सत्र "${sess.name}" को सक्रिय (Active) कर दिया गया है!`);
                                  setTimeout(() => setSessionActionMsg(null), 4000);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#0018A8] hover:bg-blue-900 text-white text-xs font-extrabold cursor-pointer shadow-2xs"
                              >
                                सक्रिय करें (Set Active)
                              </button>
                            )}
                            <button
                              type="button"
                              title="Edit Session"
                              onClick={() => {
                                setEditingSessId(sess.id);
                                setEditSessName(sess.name);
                                setEditSessStart(sess.startDate || `${sess.name.slice(0, 4)}-04-01`);
                                setEditSessEnd(
                                  sess.endDate || `${Number(sess.name.slice(0, 4)) + 1 || 2027}-03-31`
                                );
                              }}
                              className="p-1.5 text-[#0018A8] hover:bg-blue-100 rounded-lg cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {sessionsList.length > 1 && !isCurrent && (
                              <button
                                type="button"
                                title="Delete Session"
                                onClick={() =>
                                  updateCoreDirectory((prev) => ({
                                    ...prev,
                                    sessions: (prev.sessions || []).filter((x) => x.name !== sess.name),
                                  }))
                                }
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SubTab 2: Classes, Sections & Subjects */}
      {subTab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Classes */}
          <div className="bg-white/95 border-2 border-cyan-200/80 rounded-xl p-5 space-y-4 shadow-xs">
            <h2 className="text-sm font-extrabold text-[#0B1D51]">Classes ({coreDirectory.classes.length})</h2>
            <form onSubmit={handleAddClass} className="flex gap-2">
              <input
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="e.g. Class 11"
                className="flex-1 h-9 px-3 text-xs border border-slate-200 rounded-lg"
              />
              <button type="submit" className="px-3 h-9 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                Add
              </button>
            </form>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {coreDirectory.classes.map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  {editingClassId === c.id ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        value={editClassName}
                        onChange={(e) => setEditClassName(e.target.value)}
                        className="flex-1 h-7 px-2 border border-blue-300 rounded text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!editClassName.trim()) return;
                          updateCoreDirectory((prev) => ({
                            ...prev,
                            classes: prev.classes.map((x) =>
                              x.id === c.id ? { ...x, name: editClassName.trim() } : x
                            ),
                          }));
                          setEditingClassId(null);
                        }}
                        className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingClassId(null)}
                        className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="font-medium text-slate-800">{c.name}</span>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit Class"
                          onClick={() => {
                            setEditingClassId(c.id);
                            setEditClassName(c.name);
                          }}
                          className="text-[#0018A8] p-1 hover:bg-blue-50 rounded cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Class"
                          onClick={() =>
                            updateCoreDirectory((prev) => ({
                              ...prev,
                              classes: prev.classes.filter((x) => x.id !== c.id),
                            }))
                          }
                          className="text-red-600 p-1 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Sections */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Sections ({coreDirectory.sections.length})</h2>
            <form onSubmit={handleAddSection} className="flex gap-2">
              <input
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                placeholder="e.g. D"
                className="flex-1 h-9 px-3 text-xs border border-slate-200 rounded-lg"
              />
              <button type="submit" className="px-3 h-9 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                Add
              </button>
            </form>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {coreDirectory.sections.map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  {editingSectionId === s.id ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        value={editSectionName}
                        onChange={(e) => setEditSectionName(e.target.value)}
                        className="flex-1 h-7 px-2 border border-blue-300 rounded text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!editSectionName.trim()) return;
                          updateCoreDirectory((prev) => ({
                            ...prev,
                            sections: prev.sections.map((x) =>
                              x.id === s.id ? { ...x, name: editSectionName.trim().toUpperCase() } : x
                            ),
                          }));
                          setEditingSectionId(null);
                        }}
                        className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSectionId(null)}
                        className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="font-medium text-slate-800">Section {s.name}</span>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit Section"
                          onClick={() => {
                            setEditingSectionId(s.id);
                            setEditSectionName(s.name);
                          }}
                          className="text-[#0018A8] p-1 hover:bg-blue-50 rounded cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Section"
                          onClick={() =>
                            updateCoreDirectory((prev) => ({
                              ...prev,
                              sections: prev.sections.filter((x) => x.id !== s.id),
                            }))
                          }
                          className="text-red-600 p-1 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Subjects */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Subjects ({coreDirectory.subjects.length})</h2>
            <form onSubmit={handleAddSubject} className="flex gap-2">
              <input
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Subject Name"
                className="flex-1 h-9 px-3 text-xs border border-slate-200 rounded-lg"
              />
              <input
                value={newSubjectCode}
                onChange={(e) => setNewSubjectCode(e.target.value)}
                placeholder="Code"
                className="w-16 h-9 px-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
              <button type="submit" className="px-3 h-9 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer">
                Add
              </button>
            </form>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {coreDirectory.subjects.map((sub) => (
                <div key={sub.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  {editingSubjectId === sub.id ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        value={editSubjectName}
                        onChange={(e) => setEditSubjectName(e.target.value)}
                        placeholder="Name"
                        className="flex-1 h-7 px-2 border border-blue-300 rounded text-xs"
                      />
                      <input
                        value={editSubjectCode}
                        onChange={(e) => setEditSubjectCode(e.target.value)}
                        placeholder="Code"
                        className="w-14 h-7 px-1.5 font-mono border border-blue-300 rounded text-xs"
                      />
                      <input
                        type="number"
                        value={editSubjectMaxMarks}
                        onChange={(e) => setEditSubjectMaxMarks(Number(e.target.value))}
                        placeholder="Max"
                        className="w-14 h-7 px-1.5 font-mono border border-blue-300 rounded text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!editSubjectName.trim()) return;
                          updateCoreDirectory((prev) => ({
                            ...prev,
                            subjects: prev.subjects.map((x) =>
                              x.id === sub.id
                                ? {
                                    ...x,
                                    name: editSubjectName.trim(),
                                    code: editSubjectCode.trim().toUpperCase() || x.code,
                                    maxMarks: Number(editSubjectMaxMarks) || 100,
                                  }
                                : x
                            ),
                          }));
                          setEditingSubjectId(null);
                        }}
                        className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSubjectId(null)}
                        className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <span className="font-medium text-slate-800">{sub.name}</span>
                        <span className="ml-2 font-mono text-slate-400">{sub.code}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-slate-500">({sub.maxMarks}M)</span>
                      </div>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit Subject"
                          onClick={() => {
                            setEditingSubjectId(sub.id);
                            setEditSubjectName(sub.name);
                            setEditSubjectCode(sub.code || '');
                            setEditSubjectMaxMarks(sub.maxMarks || 100);
                          }}
                          className="text-[#0018A8] p-1 hover:bg-blue-50 rounded cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Subject"
                          onClick={() =>
                            updateCoreDirectory((prev) => ({
                              ...prev,
                              subjects: prev.subjects.filter((x) => x.id !== sub.id),
                            }))
                          }
                          className="text-red-600 p-1 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 3: Weekly Timetable (Privacy-Scoped Personal View for Teachers; Full Master Timetable for Admin) */}
      {subTab === 'timetable' &&
        (isTeacherUser ? (
          <div className="space-y-4">
            <div className="bg-white border-2 border-indigo-200 rounded-2xl p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-black mb-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'hi'
                        ? 'प्राइवेसी सुरक्षित · केवल आपकी व्यक्तिगत समय-सारणी'
                        : 'Privacy Protected · Personal Teaching Timetable Only'}
                    </span>
                  </div>
                  <h2 className="text-lg font-black text-[#0B1D51]">
                    {lang === 'hi' ? 'मेरी समय-सारणी' : 'My Personal Timetable'} —{' '}
                    {loggedInTeacher?.name || member?.displayName || 'Teacher'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === 'hi'
                      ? 'अन्य स्टाफ सदस्यों का टाइम टेबल गोपनीय रखा गया है। यहाँ केवल आपके निर्धारित पीरियड्स दिखाए जा रहे हैं।'
                      : 'Other staff members’ timetables are hidden for privacy. Only periods assigned to you are shown below.'}
                  </p>
                </div>
                {loggedInTeacher && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        printSingleTeacherTimetable(
                          loggedInTeacher,
                          academicOps.timetableEntries,
                          coreDirectory.settings
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-bold cursor-pointer shadow-xs"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'मेरा टाइम टेबल प्रिंट करें' : 'Print My Timetable'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportSingleTeacherTimetableExcel(
                          loggedInTeacher,
                          academicOps.timetableEntries,
                          coreDirectory.settings
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'Excel डाउनलोड' : 'Export Excel'}</span>
                    </button>
                  </div>
                )}
              </div>

              {personalTeacherSlots.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  {lang === 'hi'
                    ? 'अभी आपके लिए कोई पीरियड असाइन नहीं किया गया है। कृपया प्राचार्य / एडमिन से संपर्क करें।'
                    : 'No teaching periods have been assigned to you yet. Please contact Admin / Principal.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
                  {(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const).map(
                    (dayName) => {
                      const daySlots = personalTeacherSlots
                        .filter((s) => s.day === dayName || s.day === 'All Days')
                        .sort((a, b) => a.periodNo - b.periodNo);
                      return (
                        <div
                          key={dayName}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden"
                        >
                          <div className="px-3.5 py-2 bg-[#0B1D51] text-white flex items-center justify-between">
                            <span className="text-xs font-black tracking-wide">{dayName}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/15">
                              {daySlots.length} {lang === 'hi' ? 'पीरियड' : 'Periods'}
                            </span>
                          </div>
                          {daySlots.length === 0 ? (
                            <div className="p-4 text-center text-xs text-slate-400">
                              {lang === 'hi' ? 'कोई पीरियड नहीं' : 'No periods'}
                            </div>
                          ) : (
                            <div className="divide-y divide-slate-200/80 bg-white">
                              {daySlots.map((slot) => (
                                <div key={`${dayName}_${slot.id}`} className="p-3 flex items-start justify-between gap-2">
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-black">
                                        P{slot.periodNo}
                                      </span>
                                      <span className="text-xs font-black text-slate-900">
                                        {slot.subject}
                                      </span>
                                    </div>
                                    <p className="text-[11px] font-bold text-[#0018A8] mt-1">
                                      {slot.combinedGroupLabel
                                        ? `${slot.combinedGroupLabel}`
                                        : `${slot.className}${slot.section ? ` (${slot.section})` : ''}`}
                                    </p>
                                  </div>
                                  <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1 shrink-0">
                                    <Clock className="w-3 h-3 text-slate-400" />
                                    <span>
                                      {slot.startTime}–{slot.endTime}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <CombinedTimetableSection
            lang={lang}
            coreDirectory={coreDirectory}
            timetableEntries={academicOps.timetableEntries}
            combinedClassGroups={academicOps.combinedClassGroups || []}
            onSaveTimetable={(updater) =>
              updateAcademicOps((prev) => ({
                ...prev,
                timetableEntries: updater(prev.timetableEntries),
              }))
            }
            onSaveGroups={(updater) =>
              updateAcademicOps((prev) => ({
                ...prev,
                combinedClassGroups: updater(prev.combinedClassGroups || []),
              }))
            }
          />
        ))}

      {/* SubTab 4: Homework (Class-wise PDF / Word / JPG Images) */}
      {subTab === 'homework' && (
        <div className="space-y-4">
          {isTeacherUser && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
                isTeacherAcademicLocked
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-blue-50 border-blue-200 text-blue-950'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  {isTeacherAcademicLocked
                    ? 'एडमिन द्वारा अभी आपको कोई कक्षा या विषय आवंटित नहीं किया गया है — इसलिए गृहकार्य लॉक है।'
                    : `आपकी आवंटित कक्षाएं (${teacherAcademicScope.allowedClassNames.join(', ')}) एवं विषय (${teacherAcademicScope.allowedSubjectNames.join(', ')}) का ही गृहकार्य यहाँ दिखाया व भेजा जा सकता है।`}
                </span>
              </div>
              <span className="font-mono text-[11px] font-extrabold">
                {scopedHomeworkAll.length} {lang === 'hi' ? 'आवंटित गृहकार्य' : 'Scoped Homework'}
              </span>
            </div>
          )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveHomework}
            className="lg:col-span-5 bg-white border-2 border-amber-200 rounded-2xl p-5 space-y-3.5 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h2 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#0018A8]" />
                <span>
                  {editingHwId
                    ? lang === 'hi'
                      ? 'गृहकार्य अपडेट करें (Edit Homework)'
                      : 'Edit Homework'
                    : lang === 'hi'
                    ? 'कक्षा अनुसार गृहकार्य भेजें (PDF / Word / JPG)'
                    : 'Assign Class Homework (PDF / Word / JPG)'}
                </span>
              </h2>
              {editingHwId && (
                <button
                  type="button"
                  onClick={resetHomeworkForm}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  {lang === 'hi' ? 'रद्द करें' : 'Cancel Edit'}
                </button>
              )}
            </div>

            {hwSuccessMsg && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center justify-between gap-2">
                <span>✓ {hwSuccessMsg}</span>
                <button
                  type="button"
                  onClick={() => setHwSuccessMsg(null)}
                  className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Class & Section Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-extrabold text-slate-700">
                  {lang === 'hi' ? '1. कक्षा और सेक्शन चुनें (Select Class)' : '1. Select Class & Section'}
                </label>
                {!editingHwId && (
                  <button
                    type="button"
                    onClick={() => {
                      setHwMultiClassMode((prev) => {
                        const next = !prev;
                        if (next && hwSelectedClasses.length === 0) {
                          setHwSelectedClasses([hwClass]);
                        }
                        return next;
                      });
                    }}
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border cursor-pointer transition-colors ${
                      hwMultiClassMode
                        ? 'bg-[#0018A8] text-white border-[#0018A8]'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-blue-50'
                    }`}
                  >
                    {hwMultiClassMode
                      ? lang === 'hi'
                        ? '✓ एक से अधिक कक्षाएं चालू'
                        : '✓ Multi-Class Active'
                      : lang === 'hi'
                      ? '+ एक से अधिक कक्षाएं चुनें'
                      : '+ Select Multiple Classes'}
                  </button>
                )}
              </div>

              {hwMultiClassMode && !editingHwId ? (
                <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold text-blue-900">
                    <span>
                      {lang === 'hi'
                        ? `चुनी गई कक्षाएं: ${hwSelectedClasses.length}`
                        : `Selected Classes: ${hwSelectedClasses.length}`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setHwSelectedClasses(visibleHomeworkClasses.map((c) => c.name))
                        }
                        className="underline cursor-pointer"
                      >
                        {lang === 'hi' ? 'सभी चुनें' : 'Select All'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setHwSelectedClasses([])}
                        className="underline text-rose-700 cursor-pointer"
                      >
                        {lang === 'hi' ? 'हटाएँ' : 'Clear'}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {visibleHomeworkClasses.map((c) => {
                      const active = hwSelectedClasses.includes(c.name);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setHwSelectedClasses((prev) =>
                              prev.includes(c.name)
                                ? prev.filter((x) => x !== c.name)
                                : [...prev, c.name]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#0018A8] text-white border-[#0018A8]'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50'
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={hwClass}
                    disabled={isTeacherAcademicLocked}
                    onChange={(e) => setHwClass(e.target.value)}
                    className="h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900 disabled:bg-slate-100"
                  >
                    {visibleHomeworkClasses.length === 0 ? (
                      <option value="">कोई कक्षा आवंटित नहीं</option>
                    ) : (
                      visibleHomeworkClasses.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))
                    )}
                  </select>
                  <select
                    value={hwSection}
                    onChange={(e) => setHwSection(e.target.value)}
                    className="h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    <option value="ALL">
                      {lang === 'hi' ? 'सभी सेक्शन (All Sections)' : 'All Sections'}
                    </option>
                    {coreDirectory.sections.map((s) => (
                      <option key={s.id} value={s.name}>
                        Section {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {hwMultiClassMode && !editingHwId && (
                <select
                  value={hwSection}
                  onChange={(e) => setHwSection(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="ALL">
                    {lang === 'hi' ? 'सभी सेक्शन (All Sections)' : 'All Sections'}
                  </option>
                  {coreDirectory.sections.map((s) => (
                    <option key={s.id} value={s.name}>
                      Section {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Subject & Due Date */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  {lang === 'hi' ? 'विषय (Subject)' : 'Subject'}
                </label>
                <select
                  value={hwSubject}
                  disabled={isTeacherAcademicLocked}
                  onChange={(e) => setHwSubject(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                >
                  {(!isTeacherUser || teacherAcademicScope.hasAllSubjectsForClass(hwClass)) && (
                    <option value="All Subjects">
                      {lang === 'hi' ? 'सभी विषय (All Subjects)' : 'All Subjects'}
                    </option>
                  )}
                  {visibleHwSubjects.length === 0 ? (
                    <option value="">कोई विषय आवंटित नहीं</option>
                  ) : (
                    visibleHwSubjects.map((subName) => (
                      <option key={subName} value={subName}>
                        {subName}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  {lang === 'hi' ? 'जमा करने की अंतिम तिथि (Due Date)' : 'Due Date'}
                </label>
                <input
                  type="date"
                  value={hwDueDate}
                  onChange={(e) => setHwDueDate(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Title */}
            <input
              required={hwAttachments.length === 0 && !hwTextHi.trim() && !hwTextEn.trim()}
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'गृहकार्य शीर्षक / पाठ का नाम (टेक्स्ट या फाइल डालने पर अपने-आप भर जाएगा)'
                  : 'Homework Title / Chapter (auto-fills from text or file)'
              }
              className="w-full h-9 px-3 text-xs font-semibold border border-slate-300 rounded-lg"
            />

            {/* Direct Bilingual Text (Hindi & English Copy/Paste Boxes) */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#0B1D51]">
                  {lang === 'hi'
                    ? '2. गृहकार्य टेक्स्ट (हिन्दी / English — सीधा Copy / Paste करें)'
                    : '2. Direct Homework Text (Hindi & English Copy / Paste)'}
                </span>
              </div>

              {hwClipboardHint && (
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-[11px] font-semibold text-amber-950">
                  {hwClipboardHint}
                </div>
              )}

              {/* Hindi Text Box */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <label className="text-[11px] font-extrabold text-amber-900">
                    🇮🇳 हिन्दी टेक्स्ट (Hindi Homework Text)
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handlePasteHomeworkText('hi')}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-extrabold cursor-pointer"
                    >
                      <ClipboardPaste className="w-3 h-3" />
                      <span>पेस्ट (Paste)</span>
                    </button>
                    {hwTextHi.trim() && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleCopyDraftText('hi')}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-[10px] font-bold cursor-pointer"
                        >
                          {hwCopiedBox === 'hi' ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{hwCopiedBox === 'hi' ? 'कॉपी हुआ' : 'कॉपी'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setHwTextHi('')}
                          className="px-1.5 py-0.5 rounded-md bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-[10px] font-bold cursor-pointer"
                        >
                          साफ़
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={hwTextHi}
                  onChange={(e) => setHwTextHi(e.target.value)}
                  placeholder="यहाँ हिन्दी गृहकार्य टाइप करें या WhatsApp / नोट्स से सीधा Copy करके Paste करें..."
                  className="w-full p-2.5 text-xs bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              {/* English Text Box */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <label className="text-[11px] font-extrabold text-blue-900">
                    🇬🇧 English Text (English Homework Text)
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handlePasteHomeworkText('en')}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0018A8] hover:bg-[#0B1D51] text-white text-[10px] font-extrabold cursor-pointer"
                    >
                      <ClipboardPaste className="w-3 h-3" />
                      <span>Paste</span>
                    </button>
                    {hwTextEn.trim() && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleCopyDraftText('en')}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-blue-300 hover:bg-blue-100 text-blue-900 text-[10px] font-bold cursor-pointer"
                        >
                          {hwCopiedBox === 'en' ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{hwCopiedBox === 'en' ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setHwTextEn('')}
                          className="px-1.5 py-0.5 rounded-md bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-[10px] font-bold cursor-pointer"
                        >
                          Clear
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={hwTextEn}
                  onChange={(e) => setHwTextEn(e.target.value)}
                  placeholder="Type or directly Copy & Paste English homework instructions, questions, or notes here..."
                  className="w-full p-2.5 text-xs bg-white border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
            </div>

            {/* PDF / Word / JPG Multi-File Upload Box */}
            <div className="rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#0B1D51] flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-[#0018A8]" />
                  <span>
                    {lang === 'hi'
                      ? '3. गृहकार्य फाइल अपलोड करें (PDF / Word / JPG — वैकल्पिक)'
                      : '3. Attach Homework Files (PDF / Word / JPG — Optional)'}
                  </span>
                </span>
                <span className="text-[10px] font-semibold text-slate-500">Max 5 MB</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 cursor-pointer transition-colors text-center">
                  <FileText className="w-4 h-4" />
                  <span className="text-[11px] font-extrabold">PDF चुनें</span>
                  <span className="text-[9px] text-slate-500">.pdf</span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,application/pdf"
                    disabled={hwUploading}
                    onChange={(e) => void handleHomeworkFilesChange(e)}
                    className="hidden"
                  />
                </label>

                <label className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white border border-blue-200 hover:bg-blue-50 text-blue-700 cursor-pointer transition-colors text-center">
                  <FileText className="w-4 h-4" />
                  <span className="text-[11px] font-extrabold">Word फाइल</span>
                  <span className="text-[9px] text-slate-500">.doc / .docx</span>
                  <input
                    type="file"
                    multiple
                    accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    disabled={hwUploading}
                    onChange={(e) => void handleHomeworkFilesChange(e)}
                    className="hidden"
                  />
                </label>

                <label className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 cursor-pointer transition-colors text-center">
                  <FileImage className="w-4 h-4" />
                  <span className="text-[11px] font-extrabold">JPG / फोटो</span>
                  <span className="text-[9px] text-slate-500">.jpg / .png</span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/jpg,image/png,image/webp,image/*"
                    disabled={hwUploading}
                    onChange={(e) => void handleHomeworkFilesChange(e)}
                    className="hidden"
                  />
                </label>
              </div>

              <label className="w-full py-2 px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-[11px] font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer">
                {hwUploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0018A8]" />
                    <span>
                      {lang === 'hi'
                        ? 'फाइल क्लाउड पर अपलोड हो रही है...'
                        : 'Uploading files to Cloud...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-[#0018A8]" />
                    <span>
                      {lang === 'hi'
                        ? 'या एक साथ कई PDF / Word / JPG फाइलें चुनें'
                        : 'Or select multiple PDF / Word / JPG files at once'}
                    </span>
                  </>
                )}
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,image/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  disabled={hwUploading}
                  onChange={(e) => void handleHomeworkFilesChange(e)}
                  className="hidden"
                />
              </label>

              {hwUploadError && (
                <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700">
                  {hwUploadError}
                </div>
              )}

              {/* Attached Draft Files List */}
              {hwAttachments.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[10px] font-extrabold text-emerald-800">
                    {lang === 'hi'
                      ? `✓ जुड़ी हुई फाइलें (${hwAttachments.length}):`
                      : `✓ Attached Files (${hwAttachments.length}):`}
                  </p>
                  {hwAttachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black text-white shrink-0 ${
                            att.fileType === 'PDF'
                              ? 'bg-rose-600'
                              : att.fileType === 'WORD'
                              ? 'bg-blue-700'
                              : 'bg-emerald-600'
                          }`}
                        >
                          {att.fileType}
                        </span>
                        <span className="font-bold text-slate-800 truncate" title={att.name}>
                          {att.name}
                        </span>
                        {att.sizeBytes > 0 && (
                          <span className="text-[10px] text-slate-400 shrink-0">
                            ({formatFileSize(att.sizeBytes)})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDraftAttachment(att)}
                        className="p-1 rounded hover:bg-rose-50 text-rose-600 cursor-pointer shrink-0"
                        title={lang === 'hi' ? 'फाइल हटाएँ' : 'Remove file'}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={hwUploading || (hwMultiClassMode && !editingHwId && hwSelectedClasses.length === 0)}
              className="w-full py-2.5 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>
                {editingHwId
                  ? lang === 'hi'
                    ? 'गृहकार्य अपडेट करें'
                    : 'Update Homework'
                  : hwMultiClassMode && hwSelectedClasses.length > 1
                  ? lang === 'hi'
                    ? `${hwSelectedClasses.length} कक्षाओं के लिए गृहकार्य पब्लिश करें`
                    : `Publish Homework to ${hwSelectedClasses.length} Classes`
                  : lang === 'hi'
                  ? `${hwClass} के लिए गृहकार्य पब्लिश करें`
                  : `Publish Homework for ${hwClass}`}
              </span>
            </button>
          </form>

          {/* Right Panel: Class-Wise Published Homework List */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#0018A8]" />
                <h3 className="text-xs sm:text-sm font-black text-[#0B1D51]">
                  {lang === 'hi'
                    ? `प्रकाशित गृहकार्य सूची (${filteredHomeworkList.length})`
                    : `Published Homework (${filteredHomeworkList.length})`}
                </h3>
              </div>
              <select
                value={hwFilterClass}
                onChange={(e) => setHwFilterClass(e.target.value)}
                className="h-8 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-800"
              >
                <option value="ALL">
                  {isTeacherUser
                    ? lang === 'hi'
                      ? `मेरी आवंटित कक्षाएं (${scopedHomeworkAll.length})`
                      : `My Assigned Classes (${scopedHomeworkAll.length})`
                    : lang === 'hi'
                    ? `सभी कक्षाएं (${scopedHomeworkAll.length})`
                    : `All Classes (${scopedHomeworkAll.length})`}
                </option>
                {visibleHomeworkClasses.map((c) => {
                  const count = scopedHomeworkAll.filter(
                    (h) => h.className.trim().toLowerCase() === c.name.trim().toLowerCase()
                  ).length;
                  return (
                    <option key={c.id} value={c.name}>
                      {c.name} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredHomeworkList.length === 0 ? (
                <div className="p-10 text-center space-y-1.5">
                  <p className="text-sm font-bold text-slate-600">
                    {lang === 'hi'
                      ? 'इस कक्षा के लिए अभी कोई गृहकार्य अपलोड नहीं है।'
                      : 'No homework assigned for this class yet.'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {lang === 'hi'
                      ? 'बाईं ओर से कक्षा चुनकर PDF, Word या JPG फोटो अपलोड करें — वह सीधे उस कक्षा के Student Portal में दिखने लगेगा।'
                      : 'Select a class on the left and upload PDF, Word, or JPG files — students will see it immediately in their portal.'}
                  </p>
                </div>
              ) : (
                filteredHomeworkList.map((hw) => {
                  const attCount = hw.attachments?.length || 0;
                  return (
                    <div key={hw.id} className="p-4 space-y-2 hover:bg-slate-50/60 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-[#0B1D51] text-amber-300 text-[10px] font-extrabold">
                              {hw.className}
                              {hw.section && hw.section !== 'ALL' ? ` - ${hw.section}` : ' (All Sec)'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 text-[10px] font-extrabold">
                              {hw.subject}
                            </span>
                            {attCount > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold inline-flex items-center gap-1">
                                <Paperclip className="w-2.5 h-2.5" />
                                {attCount} {lang === 'hi' ? 'फाइल' : attCount === 1 ? 'File' : 'Files'}
                              </span>
                            )}
                            <span className="text-[10px] font-mono text-slate-500">
                              {formatDateDMY(hw.assignedDate)} · Due: {formatDateDMY(hw.dueDate)}
                            </span>
                          </div>
                          <p className="text-sm font-extrabold text-slate-900">{hw.title}</p>
                        </div>

                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title={lang === 'hi' ? 'संपादित करें' : 'Edit Homework'}
                            onClick={() => {
                              setEditingHwId(hw.id);
                              setHwMultiClassMode(false);
                              setHwClass(hw.className);
                              setHwSection(hw.section || 'ALL');
                              setHwSubject(hw.subject);
                              setHwTitle(hw.title);
                              setHwTextHi(hw.textHi || '');
                              setHwTextEn(hw.textEn || (!hw.textHi ? hw.description || '' : ''));
                              setHwDesc('');
                              setHwDueDate(hw.dueDate);
                              setHwAttachments(hw.attachments ? [...hw.attachments] : []);
                              setHwUploadError(null);
                              setHwClipboardHint(null);
                              setHwSuccessMsg(null);
                            }}
                            className="text-[#0018A8] p-1.5 hover:bg-blue-50 rounded-lg cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title={lang === 'hi' ? 'हटाएँ' : 'Delete Homework'}
                            onClick={() => handleDeleteHomework(hw)}
                            className="text-rose-600 p-1.5 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Bilingual Hindi & English Homework Text with 1-click Copy */}
                      <HomeworkTextDisplay
                        textHi={hw.textHi}
                        textEn={hw.textEn}
                        description={hw.description}
                        lang={lang}
                      />

                      {/* Attachments Preview / Download / Share */}
                      {attCount > 0 && (
                        <HomeworkAttachmentList
                          attachments={hw.attachments}
                          lang={lang}
                          homeworkTitle={`${hw.className} - ${hw.subject}: ${hw.title}`}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* SubTab 5: Syllabus & Lesson Tracker */}
      {subTab === 'syllabus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSyllabus}
            className="lg:col-span-4 bg-white border-2 border-emerald-200 rounded-2xl p-5 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-extrabold text-[#0B1D51] flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                <span>
                  {editingSylId ? 'पाठ्यक्रम इकाई अपडेट करें' : 'पाठ्यक्रम / अध्याय जोड़ें (Add Syllabus Unit)'}
                </span>
              </h2>
              {editingSylId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSylId(null);
                    setSylTitle('');
                  }}
                  className="text-xs text-red-600 font-bold hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">कक्षा (Class)</label>
                <select
                  value={sylClass}
                  disabled={isTeacherAcademicLocked}
                  onChange={(e) => setSylClass(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                >
                  {visibleHomeworkClasses.length === 0 ? (
                    <option value="">कोई कक्षा आवंटित नहीं</option>
                  ) : (
                    visibleHomeworkClasses.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">विषय (Subject)</label>
                <select
                  value={sylSubject}
                  disabled={isTeacherAcademicLocked}
                  onChange={(e) => setSylSubject(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                >
                  {visibleSylSubjects.length === 0 ? (
                    <option value="">कोई विषय आवंटित नहीं</option>
                  ) : (
                    visibleSylSubjects.map((subName) => (
                      <option key={subName} value={subName}>
                        {subName}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">परीक्षा टर्म (Term)</label>
                <select
                  value={sylTerm}
                  onChange={(e) => setSylTerm(e.target.value as SyllabusItem['term'])}
                  className="w-full h-9 px-2.5 text-xs font-bold border border-slate-300 rounded-lg bg-white"
                >
                  <option value="QUARTERLY">त्रैमासिक (Quarterly)</option>
                  <option value="HALF_YEARLY">अर्द्धवार्षिक (Half Yearly)</option>
                  <option value="ANNUAL">वार्षिक (Annual)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">अध्याय क्र. (Chapter #)</label>
                <input
                  value={sylChapterNo}
                  onChange={(e) => setSylChapterNo(e.target.value)}
                  placeholder="e.g. Ch-1"
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                अध्याय / पाठ का नाम (Chapter / Topic Title) *
              </label>
              <input
                required
                value={sylTitle}
                onChange={(e) => setSylTitle(e.target.value)}
                placeholder="e.g. वास्तविक संख्याएं (Real Numbers)"
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">विषय शिक्षक (Teacher)</label>
                <input
                  value={sylTeacher}
                  onChange={(e) => setSylTeacher(e.target.value)}
                  placeholder="Teacher Name"
                  className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">लक्ष्य तिथि (Target Date)</label>
                <input
                  type="date"
                  value={sylTargetDate}
                  onChange={(e) => setSylTargetDate(e.target.value)}
                  className="w-full h-9 px-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">
                पूर्णता प्रतिशत (Completion Progress: {sylPercent}%)
              </label>
              <div className="flex gap-1.5">
                {[0, 25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setSylPercent(pct)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-mono font-extrabold border cursor-pointer ${
                      sylPercent === pct
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-[#0B1D51] text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              {editingSylId ? '✓ पाठ्यक्रम अपडेट करें' : '+ पाठ्यक्रम इकाई जोड़ें'}
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white border-2 border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
              <div className="flex items-center gap-3">
                <select
                  value={sylFilterClass}
                  onChange={(e) => setSylFilterClass(e.target.value)}
                  className="h-9 px-3 text-xs font-extrabold border border-emerald-300 rounded-lg bg-emerald-50 text-[#0B1D51]"
                >
                  <option value="ALL">
                    {isTeacherUser
                      ? `मेरी आवंटित कक्षाएं (${scopedSyllabusAll.length})`
                      : `सभी कक्षाएं (All Classes — ${scopedSyllabusAll.length})`}
                  </option>
                  {visibleHomeworkClasses.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div>
                  <p className="text-xs font-extrabold text-[#0B1D51]">
                    औसत पाठ्यक्रम पूर्णता (Overall Syllabus Completion):{' '}
                    <span className="font-mono text-emerald-700 text-sm">{overallSyllabusAverage}%</span>
                  </p>
                  <div className="w-48 h-2 bg-slate-200 rounded-full overflow-hidden mt-1">
                    <div
                      className="h-full bg-gradient-to-r from-[#0018A8] to-emerald-600 rounded-full transition-all"
                      style={{ width: `${overallSyllabusAverage}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden shadow-xs">
              {syllabusList.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  अभी कोई पाठ्यक्रम अध्याय दर्ज नहीं है। बाईं ओर से अध्याय जोड़ें और 1-क्लिक में प्रगति ट्रैक करें।
                </div>
              ) : (
                syllabusList.map((item) => (
                  <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-extrabold text-xs text-[#0018A8]">
                          {item.className} · {item.subject}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-xs font-bold text-[#D90429]">{item.chapterNo}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-[11px] font-semibold text-slate-500">{item.term}</span>
                      </div>
                      <p className="text-sm font-black text-slate-900">{item.chapterTitle}</p>
                      <p className="text-[11px] text-slate-500">
                        शिक्षक: <strong>{item.teacherName}</strong> · लक्ष्य तिथि:{' '}
                        <span className="font-mono">{formatDateDMY(item.targetDate)}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      {[0, 25, 50, 75, 100].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handleUpdateSyllabusPercent(item.id, pct)}
                          className={`px-2 py-1 rounded text-[11px] font-mono font-extrabold border cursor-pointer ${
                            item.completionPercent === pct
                              ? pct === 100
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-[#0018A8] text-white border-[#0018A8]'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSylId(item.id);
                          setSylClass(item.className);
                          setSylSubject(item.subject);
                          setSylTerm(item.term);
                          setSylChapterNo(item.chapterNo);
                          setSylTitle(item.chapterTitle);
                          setSylTeacher(item.teacherName);
                          setSylTargetDate(item.targetDate);
                          setSylPercent(item.completionPercent);
                        }}
                        className="p-1.5 text-[#0018A8] hover:bg-blue-50 rounded cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateAcademicOps((prev) => ({
                            ...prev,
                            syllabusItems: (prev.syllabusItems || []).filter((x) => x.id !== item.id),
                          }))
                        }
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 6: PTM & Academic Events Calendar */}
      {subTab === 'ptm' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSavePtm}
            className="lg:col-span-4 bg-white border-2 border-purple-200 rounded-2xl p-5 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-extrabold text-[#0B1D51] flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-700" />
                <span>{editingPtmId ? 'PTM / कार्यक्रम संशोधित करें' : 'नया PTM / शैक्षणिक कार्यक्रम जोड़ें'}</span>
              </h2>
              {editingPtmId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPtmId(null);
                    setPtmTitleHi('');
                    setPtmTitleEn('');
                    setPtmAgenda('');
                  }}
                  className="text-xs text-red-600 font-bold hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">कार्यक्रम का प्रकार (Event Type)</label>
              <select
                value={ptmType}
                onChange={(e) => setPtmType(e.target.value as PtmEventItem['eventType'])}
                className="w-full h-9 px-2.5 text-xs font-extrabold border border-slate-300 rounded-lg bg-purple-50 text-[#0B1D51]"
              >
                <option value="PTM">👨‍👩‍👧 अभिभावक-शिक्षक बैठक (Parent-Teacher Meeting)</option>
                <option value="EXAM_ORIENTATION">📝 परीक्षा मार्गदर्शन बैठक (Exam Orientation)</option>
                <option value="ANNUAL_FUNCTION">🎭 वार्षिक उत्सव / सांस्कृतिक कार्यक्रम</option>
                <option value="SPORTS_DAY">🏆 वार्षिक खेलकूद प्रतियोगिता (Sports Day)</option>
                <option value="SCIENCE_FAIR">🔬 विज्ञान एवं कला प्रदर्शनी (Science Fair)</option>
                <option value="STAFF_MEETING">👩‍🏫 शिक्षक समीक्षा बैठक (Staff Academic Review)</option>
              </select>
            </div>

            <input
              required
              value={ptmTitleHi}
              onChange={(e) => setPtmTitleHi(e.target.value)}
              placeholder="बैठक / कार्यक्रम का शीर्षक (हिन्दी में) *"
              className="w-full h-9 px-3 text-xs font-bold border border-slate-300 rounded-lg"
            />
            <input
              value={ptmTitleEn}
              onChange={(e) => setPtmTitleEn(e.target.value)}
              placeholder="Event Title in English (Optional)"
              className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">दिनांक (Date)</label>
                <input
                  type="date"
                  value={ptmDate}
                  onChange={(e) => setPtmDate(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">समय (Time Slot)</label>
                <input
                  value={ptmTime}
                  onChange={(e) => setPtmTime(e.target.value)}
                  placeholder="10:00 AM - 01:30 PM"
                  className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                value={ptmClasses}
                onChange={(e) => setPtmClasses(e.target.value)}
                placeholder="Target Classes"
                className="h-9 px-2.5 text-xs border border-slate-300 rounded-lg"
              />
              <input
                value={ptmVenue}
                onChange={(e) => setPtmVenue(e.target.value)}
                placeholder="Venue / Room"
                className="h-9 px-2.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <textarea
              rows={3}
              value={ptmAgenda}
              onChange={(e) => setPtmAgenda(e.target.value)}
              placeholder="बैठक का मुख्य एजेंडा व अभिभावकों के लिए संदेश..."
              className="w-full p-2.5 text-xs border border-slate-300 rounded-lg"
            />

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-800 via-[#0018A8] to-[#D90429] text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              {editingPtmId ? '✓ कार्यक्रम अपडेट करें' : '📅 PTM / कार्यक्रम शेड्यूल करें'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border-2 border-purple-200 rounded-2xl divide-y divide-slate-100 overflow-hidden shadow-xs">
            {(academicOps.ptmEvents || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                अभी कोई PTM या शैक्षणिक कार्यक्रम शेड्यूल नहीं है। बाईं ओर से नया PTM शेड्यूल करें और WhatsApp पर अभिभावकों को आमंत्रण भेजें।
              </div>
            ) : (
              (academicOps.ptmEvents || []).map((ev) => {
                const waInviteMsg =
                  `🙏 *अभिभावक-शिक्षक बैठक आमंत्रण (OFFICIAL PTM INVITATION)*\n` +
                  `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                  `विषय: *${ev.titleHi || ev.title}*\n` +
                  `📅 दिनांक: *${formatDateDMY(ev.date)}*\n` +
                  `⏰ समय: *${ev.timeSlot}*\n` +
                  `🎓 कक्षाएं: *${ev.targetClasses}*\n` +
                  `📍 स्थान: *${ev.venue}*\n\n` +
                  (ev.agenda ? `📋 मुख्य बिंदु: ${ev.agenda}\n\n` : '') +
                  `आपकी गरिमामयी उपस्थिति प्रार्थनीय है।\nआज्ञा से — प्राचार्य, ${coreDirectory.settings.schoolName || 'मदनी मेमोरियल पब्लिक स्कूल, नागोरा'}`;

                return (
                  <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-extrabold text-purple-800">{ev.eventType}</span>
                        <span>·</span>
                        <span className="font-mono font-bold text-[#D90429]">{formatDateDMY(ev.date)}</span>
                        <span>·</span>
                        <span className="font-mono text-slate-600">{ev.timeSlot}</span>
                      </div>
                      <p className="text-sm font-black text-[#0B1D51]">{ev.titleHi || ev.title}</p>
                      <p className="text-xs text-slate-600">
                        कक्षाएं: <strong>{ev.targetClasses}</strong> · स्थान: <strong>{ev.venue}</strong>
                      </p>
                      {ev.agenda && <p className="text-xs text-slate-500">{ev.agenda}</p>}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={buildWhatsAppUrl('', waInviteMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-2xs"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WA आमंत्रण</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPtmId(ev.id);
                          setPtmType(ev.eventType);
                          setPtmTitleHi(ev.titleHi || ev.title);
                          setPtmTitleEn(ev.title);
                          setPtmDate(ev.date);
                          setPtmTime(ev.timeSlot);
                          setPtmClasses(ev.targetClasses);
                          setPtmVenue(ev.venue);
                          setPtmAgenda(ev.agenda);
                        }}
                        className="p-1.5 text-[#0018A8] hover:bg-blue-50 rounded cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateAcademicOps((prev) => ({
                            ...prev,
                            ptmEvents: (prev.ptmEvents || []).filter((x) => x.id !== ev.id),
                          }))
                        }
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SubTab 7: Advanced Automatic School Bell Ring System (Period & Chutti) */}
      {subTab === 'bell' && <SchoolBellControlView />}
    </div>
  );
};
