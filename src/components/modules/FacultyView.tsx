import React, { useState } from 'react';
import {
  UserPlus,
  Camera,
  Trash2,
  Edit2,
  KeyRound,
  X,
  CalendarClock,
  Plus,
  Clock,
  BookOpen,
  Building2,
  CheckCircle2,
  Link2,
  Layers,
  Printer,
  FileSpreadsheet,
  Eye,
  EyeOff,
  CreditCard,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useErp } from '../../context/ErpContext';
import {
  CombinedClassGroup,
  DEFAULT_PORTAL_PASSWORD,
  Teacher,
  TeacherClassAssignment,
  TeachingDayScope,
} from '../../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import {
  sanitizeMobile10,
  isValidMobile10,
  sanitizeSssm9,
  isValidSssm9,
  sanitizeAadhaar12,
  isValidAadhaar12,
} from '../../lib/validationUtils';
import {
  SCHOOL_WEEKDAYS,
  WEEKDAY_HI_LABELS,
  formatTime12h,
  syncTeacherAssignmentsToTimetable,
} from '../../lib/teacherAssignmentUtils';
import { t } from '../../lib/i18n';
import { getPayoutStatusMeta, isWithinCoolingOffWindow } from '../../lib/payoutSecurityUtils';
import { AdminPayoutVerifyModal } from '../AdminPayoutVerifyModal';
import { PrintModal } from '../PrintModal';
import {
  exportAllTeachersTimetableExcel,
  printAllTeachersTimetable,
  printSingleTeacherTimetable,
} from '../../lib/timetableExportUtils';

const DEFAULT_PERIOD_TIMES: Record<number, { start: string; end: string }> = {
  1: { start: '09:00', end: '09:40' },
  2: { start: '09:40', end: '10:20' },
  3: { start: '10:20', end: '11:00' },
  4: { start: '11:00', end: '11:40' },
  5: { start: '12:10', end: '12:50' },
  6: { start: '12:50', end: '13:30' },
  7: { start: '13:30', end: '14:10' },
  8: { start: '14:10', end: '14:50' },
};

export const FacultyView: React.FC = () => {
  const {
    lang,
    activeSession,
    coreDirectory,
    academicOps,
    mediaCache,
    updateCoreDirectory,
    updateAcademicOps,
    updateAccessControl,
    uploadMediaPhoto,
  } = useErp();

  const [staffIdPrintMode, setStaffIdPrintMode] = useState<
    | null
    | { type: 'SINGLE'; teacher: Teacher }
    | { type: 'BULK'; teachers: Teacher[] }
  >(null);
  const [staffIdTheme, setStaffIdTheme] = useState<
    'CLASSIC_MAROON' | 'ROYAL_BLUE' | 'EMERALD_GOLD' | 'PURPLE_GOLD'
  >('CLASSIC_MAROON');
  const schoolLogo = resolveDocumentLogo(coreDirectory.settings, mediaCache);

  const combinedGroups = academicOps.combinedClassGroups || [];
  const sortByClassOrder = (list: string[]) => {
    const orderMap = new Map<string, number>();
    coreDirectory.classes.forEach((c, idx) => orderMap.set(c.name.trim().toLowerCase(), c.order ?? idx + 1));
    return [...list].sort(
      (a, b) =>
        (orderMap.get(a.trim().toLowerCase()) ?? 999) -
        (orderMap.get(b.trim().toLowerCase()) ?? 999)
    );
  };

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [fatherOrHusbandName, setFatherOrHusbandName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [dob, setDob] = useState('');
  const [samagraId, setSamagraId] = useState('');
  const [aadharNo, setAadharNo] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [designation, setDesignation] = useState('Assistant Teacher');
  const [qualification, setQualification] = useState('');
  const [salary, setSalary] = useState(15000);
  const [showSalaryInPortal, setShowSalaryInPortal] = useState(true);
  const [subjectsText, setSubjectsText] = useState('');
  const [classesText, setClassesText] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [uploading, setUploading] = useState(false);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [rowUploadingId, setRowUploadingId] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);

  // Class, Subject & Timing Assignment Modal state (supports selecting multiple classes & multiple subjects at once)
  const [assignTeacher, setAssignTeacher] = useState<Teacher | null>(null);
  const [draftAssignments, setDraftAssignments] = useState<TeacherClassAssignment[]>([]);
  const [selectedSlotClasses, setSelectedSlotClasses] = useState<string[]>([]);
  const [slotSection, setSlotSection] = useState('ALL');
  const [selectedSlotSubjects, setSelectedSlotSubjects] = useState<string[]>([]);
  const [slotDay, setSlotDay] = useState<TeachingDayScope>('ALL_DAYS');
  const [slotPeriodNo, setSlotPeriodNo] = useState<number>(1);
  const [slotStartTime, setSlotStartTime] = useState('09:00');
  const [slotEndTime, setSlotEndTime] = useState('09:40');
  const [slotCanAttendance, setSlotCanAttendance] = useState(true);
  const [slotCanMarks, setSlotCanMarks] = useState(true);
  const [slotAsCombined, setSlotAsCombined] = useState(false);
  const [slotCombinedGroupId, setSlotCombinedGroupId] = useState('');
  const [payoutVerifyTeacher, setPayoutVerifyTeacher] = useState<Teacher | null>(null);

  const openAssignModal = (tch: Teacher) => {
    const existing = tch.classSubjectAssignments ? [...tch.classSubjectAssignments] : [];
    setAssignTeacher(tch);
    setDraftAssignments(existing);
    const defaultClass = coreDirectory.classes[0]?.name || tch.assignedClasses?.[0] || 'Class 1';
    const defaultSubject = coreDirectory.subjects[0]?.name || tch.subjects?.[0] || 'Mathematics';
    const nextPeriod = Math.min(8, existing.length + 1);
    const pt = DEFAULT_PERIOD_TIMES[nextPeriod] || DEFAULT_PERIOD_TIMES[1];
    setSelectedSlotClasses(defaultClass ? [defaultClass] : []);
    setSlotSection('ALL');
    setSelectedSlotSubjects(defaultSubject ? [defaultSubject] : []);
    setSlotDay('ALL_DAYS');
    setSlotPeriodNo(nextPeriod);
    setSlotStartTime(pt.start);
    setSlotEndTime(pt.end);
    setSlotCanAttendance(true);
    setSlotCanMarks(true);
    setSlotAsCombined(false);
    setSlotCombinedGroupId('');
  };

  const toggleSlotClass = (className: string) => {
    setSlotCombinedGroupId('');
    setSelectedSlotClasses((prev) => {
      const next = prev.includes(className) ? prev.filter((c) => c !== className) : [...prev, className];
      if (next.length < 2) setSlotAsCombined(false);
      return next;
    });
  };

  const handleSelectCombinedGroupForSlot = (grp: CombinedClassGroup) => {
    const sorted = sortByClassOrder(grp.classes);
    setSelectedSlotClasses(sorted);
    setSlotCombinedGroupId(grp.id);
    setSlotAsCombined(true);
    if (grp.section && grp.section !== 'ALL') {
      setSlotSection(grp.section);
    }
  };

  const toggleCommaGroupValues = (currentText: string, values: string[]): string => {
    const items = currentText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const lowerItems = new Set(items.map((i) => i.toLowerCase()));
    const allPresent = values.every((v) => lowerItems.has(v.trim().toLowerCase()));
    if (allPresent) {
      const removeSet = new Set(values.map((v) => v.trim().toLowerCase()));
      return items.filter((i) => !removeSet.has(i.toLowerCase())).join(', ');
    }
    const next = [...items];
    values.forEach((v) => {
      if (!lowerItems.has(v.trim().toLowerCase())) {
        next.push(v.trim());
        lowerItems.add(v.trim().toLowerCase());
      }
    });
    return next.join(', ');
  };

  const toggleSlotSubject = (subjectName: string) => {
    setSelectedSlotSubjects((prev) => {
      if (subjectName === 'ALL') {
        return prev.includes('ALL') ? [] : ['ALL'];
      }
      const withoutAll = prev.filter((s) => s !== 'ALL');
      return withoutAll.includes(subjectName)
        ? withoutAll.filter((s) => s !== subjectName)
        : [...withoutAll, subjectName];
    });
  };

  const toggleCommaListValue = (currentText: string, value: string): string => {
    const items = currentText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = items.some((i) => i.toLowerCase() === value.toLowerCase());
    const next = exists
      ? items.filter((i) => i.toLowerCase() !== value.toLowerCase())
      : [...items, value];
    return next.join(', ');
  };

  const handlePeriodNoChange = (pNo: number) => {
    setSlotPeriodNo(pNo);
    const pt = DEFAULT_PERIOD_TIMES[pNo];
    if (pt) {
      setSlotStartTime(pt.start);
      setSlotEndTime(pt.end);
    }
  };

  const handleAddAssignmentSlots = () => {
    if (selectedSlotClasses.length === 0 || selectedSlotSubjects.length === 0) return;

    const existingKeys = new Set(
      draftAssignments.map(
        (a) =>
          `${a.className.trim().toLowerCase()}__${(a.section || 'ALL').toUpperCase()}__${a.subject.trim().toLowerCase()}__${a.day}`
      )
    );

    const orderedClasses = sortByClassOrder(Array.from(new Set(selectedSlotClasses.filter(Boolean))));
    const useCombined = slotAsCombined && orderedClasses.length >= 2;
    const activeGroup = slotCombinedGroupId
      ? combinedGroups.find((g) => g.id === slotCombinedGroupId)
      : undefined;
    const combinedLabel = useCombined
      ? activeGroup &&
        sortByClassOrder(activeGroup.classes)
          .map((c) => c.trim().toLowerCase())
          .join('|') === orderedClasses.map((c) => c.trim().toLowerCase()).join('|')
        ? activeGroup.label
        : orderedClasses.join(' + ')
      : undefined;
    const combinedGroupIdFinal = useCombined
      ? activeGroup?.id || `custom_${orderedClasses.map((c) => c.trim().toLowerCase()).join('_')}`
      : undefined;

    const newSlots: TeacherClassAssignment[] = [];
    let currentPeriod = Number(slotPeriodNo) || 1;
    let isFirstSlot = true;

    if (useCombined) {
      // Combined mode: ALL selected classes share the SAME period & timing per subject!
      selectedSlotSubjects.forEach((sub) => {
        const defaultTime = DEFAULT_PERIOD_TIMES[currentPeriod] || DEFAULT_PERIOD_TIMES[1];
        const start = isFirstSlot ? slotStartTime || defaultTime.start : defaultTime.start;
        const end = isFirstSlot ? slotEndTime || defaultTime.end : defaultTime.end;
        const batchId = generateId('cb');
        let addedAnyForSub = false;

        orderedClasses.forEach((cls) => {
          const key = `${cls.trim().toLowerCase()}__${(slotSection || 'ALL').toUpperCase()}__${sub.trim().toLowerCase()}__${slotDay}`;
          if (existingKeys.has(key)) return;
          existingKeys.add(key);
          addedAnyForSub = true;

          newSlots.push({
            id: generateId('asg'),
            className: cls.trim(),
            section: slotSection || 'ALL',
            subject: sub.trim(),
            day: slotDay,
            periodNo: currentPeriod,
            startTime: start,
            endTime: end,
            canTakeAttendance: slotCanAttendance,
            canEnterMarks: slotCanMarks,
            combinedGroupId: combinedGroupIdFinal,
            combinedGroupLabel: combinedLabel,
            combinedClasses: orderedClasses,
            combinedBatchId: batchId,
          });
        });

        if (addedAnyForSub) {
          isFirstSlot = false;
          currentPeriod = currentPeriod < 8 ? currentPeriod + 1 : 1;
        }
      });
    } else {
      orderedClasses.forEach((cls) => {
        selectedSlotSubjects.forEach((sub) => {
          const key = `${cls.trim().toLowerCase()}__${(slotSection || 'ALL').toUpperCase()}__${sub.trim().toLowerCase()}__${slotDay}`;
          if (existingKeys.has(key)) return;
          existingKeys.add(key);

          const defaultTime = DEFAULT_PERIOD_TIMES[currentPeriod] || DEFAULT_PERIOD_TIMES[1];
          const start = isFirstSlot ? slotStartTime || defaultTime.start : defaultTime.start;
          const end = isFirstSlot ? slotEndTime || defaultTime.end : defaultTime.end;

          newSlots.push({
            id: generateId('asg'),
            className: cls.trim(),
            section: slotSection || 'ALL',
            subject: sub.trim(),
            day: slotDay,
            periodNo: currentPeriod,
            startTime: start,
            endTime: end,
            canTakeAttendance: slotCanAttendance,
            canEnterMarks: slotCanMarks,
          });

          isFirstSlot = false;
          currentPeriod = currentPeriod < 8 ? currentPeriod + 1 : 1;
        });
      });
    }

    if (newSlots.length === 0) return;

    setDraftAssignments((prev) => [...prev, ...newSlots]);
    setSlotPeriodNo(currentPeriod);
    const nextPt = DEFAULT_PERIOD_TIMES[currentPeriod];
    if (nextPt) {
      setSlotStartTime(nextPt.start);
      setSlotEndTime(nextPt.end);
    }
  };

  const handleUpdateSlotField = <K extends keyof TeacherClassAssignment>(
    slotId: string,
    field: K,
    value: TeacherClassAssignment[K]
  ) => {
    setDraftAssignments((prev) => {
      const target = prev.find((i) => i.id === slotId);
      const batchId = target?.combinedBatchId;
      const syncAcrossBatch =
        Boolean(batchId) &&
        (field === 'periodNo' ||
          field === 'startTime' ||
          field === 'endTime' ||
          field === 'day' ||
          field === 'section');

      return prev.map((item) => {
        const shouldUpdate = item.id === slotId || (syncAcrossBatch && item.combinedBatchId === batchId);
        if (!shouldUpdate) return item;
        if (field === 'periodNo') {
          const pNo = Number(value) || 1;
          const pt = DEFAULT_PERIOD_TIMES[pNo];
          return {
            ...item,
            periodNo: pNo,
            startTime: pt ? pt.start : item.startTime,
            endTime: pt ? pt.end : item.endTime,
          };
        }
        return { ...item, [field]: value };
      });
    });
  };

  const handleToggleSlotPermission = (
    slotId: string,
    field: 'canTakeAttendance' | 'canEnterMarks'
  ) => {
    setDraftAssignments((prev) =>
      prev.map((item) =>
        item.id === slotId
          ? { ...item, [field]: item[field] === false ? true : false }
          : item
      )
    );
  };

  const handleRemoveSlot = (slotId: string) => {
    setDraftAssignments((prev) => {
      const target = prev.find((i) => i.id === slotId);
      const batchId = target?.combinedBatchId;
      const remaining = prev.filter((item) => item.id !== slotId);
      if (!batchId) return remaining;
      const batchRest = remaining.filter((x) => x.combinedBatchId === batchId);
      const nextClasses = sortByClassOrder(batchRest.map((x) => x.className));
      return remaining.map((x) => {
        if (x.combinedBatchId !== batchId) return x;
        return nextClasses.length >= 2
          ? { ...x, combinedClasses: nextClasses, combinedGroupLabel: nextClasses.join(' + ') }
          : {
              ...x,
              combinedClasses: undefined,
              combinedGroupLabel: undefined,
              combinedGroupId: undefined,
              combinedBatchId: undefined,
            };
      });
    });
  };

  const handleRemoveCombinedBatch = (batchId: string) => {
    setDraftAssignments((prev) => prev.filter((item) => item.combinedBatchId !== batchId));
  };

  const handleSaveAssignments = () => {
    if (!assignTeacher) return;
    const uniqueClasses = Array.from(
      new Set(draftAssignments.map((a) => a.className.trim()).filter(Boolean))
    );
    const uniqueSubjects = Array.from(
      new Set(
        draftAssignments
          .map((a) => a.subject.trim())
          .filter((s) => Boolean(s) && s.toUpperCase() !== 'ALL')
      )
    );

    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((item) =>
        item.id === assignTeacher.id
          ? {
              ...item,
              classSubjectAssignments: draftAssignments,
              assignedClasses: uniqueClasses,
              subjects:
                uniqueSubjects.length > 0
                  ? uniqueSubjects
                  : draftAssignments.some((a) => a.subject.toUpperCase() === 'ALL')
                    ? ['All Subjects']
                    : [],
            }
          : item
      ),
    }));

    updateAcademicOps((prev) => ({
      ...prev,
      timetableEntries: syncTeacherAssignmentsToTimetable(
        assignTeacher,
        draftAssignments,
        prev.timetableEntries
      ),
    }));

    setNoticeText(
      `✅ ${assignTeacher.name} के लिए ${draftAssignments.length} क्लास/विषय/टाइमिंग स्लॉट सेव हो गए! अब वे केवल आवंटित कक्षा की हाजिरी व विषय के अंक भर सकेंगे और उनके Teacher Portal पर पूरा शेड्यूल दिखेगा।`
    );
    setTimeout(() => setNoticeText(null), 7000);
    setAssignTeacher(null);
  };

  const toggleTeacherSalaryVisibility = (tch: Teacher) => {
    const nextShow = tch.showSalaryInPortal === false;
    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((item) =>
        item.id === tch.id ? { ...item, showSalaryInPortal: nextShow } : item
      ),
    }));
    setNoticeText(
      nextShow
        ? `👁️ ${tch.name} का वेतन अब Teacher Portal पर दिखेगा (Show)।`
        : `🙈 ${tch.name} का वेतन Teacher Portal से छिपा दिया गया है (Hidden)।`
    );
    setTimeout(() => setNoticeText(null), 4500);
  };

  const handleBulkSalaryVisibility = (show: boolean) => {
    if (coreDirectory.teachers.length === 0) return;
    updateCoreDirectory((prev) => ({
      ...prev,
      teachers: prev.teachers.map((item) => ({ ...item, showSalaryInPortal: show })),
    }));
    setNoticeText(
      show
        ? `👁️ सभी ${coreDirectory.teachers.length} स्टाफ का वेतन Teacher Portal पर चालू (Show) कर दिया गया है।`
        : `🙈 सभी ${coreDirectory.teachers.length} स्टाफ का वेतन Teacher Portal से छिपा (Hide) दिया गया है।`
    );
    setTimeout(() => setNoticeText(null), 4500);
  };

  const openNew = () => {
    setEditingId(null);
    setName('');
    setFatherOrHusbandName('');
    setMotherName('');
    setDob('');
    setSamagraId('');
    setAadharNo('');
    setPhone('');
    setEmail('');
    setDesignation('Assistant Teacher');
    setQualification('');
    setSalary(15000);
    setShowSalaryInPortal(true);
    setSubjectsText('');
    setClassesText('');
    setPhotoUrl('');
    setLoginUsername('');
    setLoginPassword(DEFAULT_PORTAL_PASSWORD);
    setShowModal(true);
  };

  const openEdit = (tch: Teacher) => {
    setEditingId(tch.id);
    setName(tch.name);
    setFatherOrHusbandName(tch.fatherOrHusbandName || '');
    setMotherName(tch.motherName || '');
    setDob(tch.dob || '');
    setSamagraId(sanitizeSssm9(tch.samagraId || ''));
    setAadharNo(sanitizeAadhaar12(tch.aadharNo || ''));
    setPhone(tch.phone);
    setEmail(tch.email || '');
    setDesignation(tch.designation || 'Assistant Teacher');
    setQualification(tch.qualification || '');
    setSalary(tch.salary || 15000);
    setShowSalaryInPortal(tch.showSalaryInPortal !== false);
    setSubjectsText((tch.subjects || []).join(', '));
    setClassesText((tch.assignedClasses || []).join(', '));
    setPhotoUrl(tch.photoUrl || '');
    setLoginUsername(tch.loginUsername || sanitizeMobile10(tch.phone) || '');
    setLoginPassword(tch.loginPassword || DEFAULT_PORTAL_PASSWORD);
    setShowModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uri = await uploadMediaPhoto('TEACHER', editingId || name || `tch_${Date.now()}`, file);
      setPhotoUrl(uri);
    } finally {
      setUploading(false);
    }
  };

  const handleQuickTeacherRowPhoto = async (tch: Teacher, file?: File) => {
    if (!file) return;
    setRowUploadingId(tch.id);
    try {
      const uri = await uploadMediaPhoto('TEACHER', tch.id, file);
      updateCoreDirectory((prev) => ({
        ...prev,
        teachers: prev.teachers.map((item) =>
          item.id === tch.id ? { ...item, photoUrl: uri } : item
        ),
      }));
      setNoticeText(`✅ ${tch.name} का फोटो सफलतापूर्वक अपलोड हो गया!`);
      setTimeout(() => setNoticeText(null), 5000);
    } finally {
      setRowUploadingId(null);
    }
  };

  const handleBulkTeacherPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArray.length === 0) return;

    setBulkUploading(true);
    try {
      const pool = coreDirectory.teachers;
      const usedIds = new Set<string>();
      const assignments: Array<{ teacher: Teacher; file: File }> = [];
      const unmatched: File[] = [];

      const norm = (s: string) =>
        s
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9\u0900-\u097F]/g, '');

      for (const file of fileArray) {
        const base = norm(file.name.replace(/\.[^/.]+$/, ''));
        const matched = pool.find(
          (tItem) =>
            !usedIds.has(tItem.id) &&
            (norm(tItem.employeeId || '') === base ||
              norm(tItem.name) === base ||
              (norm(tItem.name).length >= 3 && base.includes(norm(tItem.name))) ||
              (tItem.loginUsername && norm(tItem.loginUsername) === base))
        );
        if (matched) {
          usedIds.add(matched.id);
          assignments.push({ teacher: matched, file });
        } else {
          unmatched.push(file);
        }
      }

      const remaining = [
        ...pool.filter((tItem) => !usedIds.has(tItem.id) && !tItem.photoUrl),
        ...pool.filter((tItem) => !usedIds.has(tItem.id) && Boolean(tItem.photoUrl)),
      ];
      unmatched.forEach((file, idx) => {
        if (remaining[idx]) {
          usedIds.add(remaining[idx].id);
          assignments.push({ teacher: remaining[idx], file });
        }
      });

      const uploadedMap: Record<string, string> = {};
      for (const item of assignments) {
        uploadedMap[item.teacher.id] = await uploadMediaPhoto(
          'TEACHER',
          item.teacher.id,
          item.file
        );
      }

      updateCoreDirectory((prev) => ({
        ...prev,
        teachers: prev.teachers.map((tItem) =>
          uploadedMap[tItem.id] ? { ...tItem, photoUrl: uploadedMap[tItem.id] } : tItem
        ),
      }));

      setNoticeText(
        `🎉 एक साथ ${assignments.length} शिक्षकों के फोटो बल्क में सफलतापूर्वक अपलोड हो गए!`
      );
      setTimeout(() => setNoticeText(null), 6000);
    } finally {
      setBulkUploading(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (!isValidMobile10(phone)) {
      setNoticeText(
        `⚠️ शिक्षक का मोबाइल नंबर पूरे 10 अंकों का होना अनिवार्य है (अभी ${phone.length} अंक हैं — न 9 अंक, न 11 अंक)।`
      );
      return;
    }
    const cleanSamagra = sanitizeSssm9(samagraId);
    if (cleanSamagra && !isValidSssm9(cleanSamagra)) {
      setNoticeText(
        `⚠️ समग्र आईडी ठीक 9 अंकों की होनी चाहिए (अभी ${cleanSamagra.length} अंक हैं)।`
      );
      return;
    }
    const cleanAadhar = sanitizeAadhaar12(aadharNo);
    if (cleanAadhar && !isValidAadhaar12(cleanAadhar)) {
      setNoticeText(
        `⚠️ आधार कार्ड नंबर ठीक 12 अंकों का होना चाहिए (अभी ${cleanAadhar.length} अंक हैं)।`
      );
      return;
    }
    const id = editingId || generateId('tch');
    const existing = coreDirectory.teachers.find((x) => x.id === id);
    const cleanPhone10 = sanitizeMobile10(phone);
    const username =
      loginUsername.trim() ||
      cleanPhone10 ||
      existing?.loginUsername ||
      `mmps.${name.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`;
    const password =
      loginPassword.trim() ||
      existing?.loginPassword ||
      DEFAULT_PORTAL_PASSWORD;

    const teacherObj: Teacher = {
      id,
      employeeId: existing?.employeeId || `EMP-${String(coreDirectory.teachers.length + 1).padStart(3, '0')}`,
      name: name.trim(),
      fatherOrHusbandName: fatherOrHusbandName.trim(),
      motherName: motherName.trim(),
      dob: dob.trim(),
      samagraId: cleanSamagra,
      aadharNo: cleanAadhar,
      phone: cleanPhone10,
      email: email.trim(),
      designation,
      qualification: qualification.trim(),
      salary: Number(salary),
      showSalaryInPortal,
      subjects: subjectsText.split(',').map((s) => s.trim()).filter(Boolean),
      assignedClasses: classesText.split(',').map((s) => s.trim()).filter(Boolean),
      classSubjectAssignments: existing?.classSubjectAssignments || [],
      joiningDate: existing?.joiningDate || todayIso(),
      photoUrl,
      isActive: true,
      loginUsername: username,
      loginPassword: password,
      payoutDetails: existing?.payoutDetails,
    };

    updateCoreDirectory((prev) => {
      const exists = prev.teachers.some((tItem) => tItem.id === id);
      return {
        ...prev,
        teachers: exists
          ? prev.teachers.map((tItem) => (tItem.id === id ? teacherObj : tItem))
          : [teacherObj, ...prev.teachers],
      };
    });

    // Auto-sync staff login credential to access_control
    updateAccessControl((prev) => {
      const credIdx = prev.credentials.findIndex((c) => c.entityId === id);
      const cred = {
        id: credIdx >= 0 ? prev.credentials[credIdx].id : generateId('cred'),
        entityType: 'TEACHER' as const,
        entityId: id,
        name: teacherObj.name,
        username,
        password,
        roleOrClass: teacherObj.designation || 'Teacher',
        isActive: true,
        updatedAt: new Date().toISOString(),
      };
      const next = [...prev.credentials];
      if (credIdx >= 0) next[credIdx] = cred;
      else next.unshift(cred);
      return { ...prev, credentials: next };
    });

    setShowModal(false);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="bg-gradient-to-r from-[#3B0764] via-[#6D28D9] to-[#4338CA] text-white rounded-2xl p-5 shadow-md border border-purple-900/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-purple-100 text-[10px] font-black uppercase tracking-wider mb-1">
            Faculty Directory · Auto Login Credentials · Payroll Sync
          </span>
          <h1 className="text-xl font-extrabold text-white">{t(lang, 'navFaculty')}</h1>
          <p className="text-xs text-purple-100 mt-0.5 font-mono">
            {coreDirectory.teachers.length} Faculty &amp; Staff Members Registered
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {coreDirectory.teachers.length > 0 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setStaffIdPrintMode({
                    type: 'BULK',
                    teachers: coreDirectory.teachers,
                  })
                }
                title="सभी स्टाफ / शिक्षकों के QR ID कार्ड मल्टी-प्रिंट (1, 2, 4, 6, 8, 9, 10 प्रति A4 पेज)"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer shadow-sm"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi'
                    ? `स्टाफ ID कार्ड Multi-Print (${coreDirectory.teachers.length})`
                    : `Bulk Staff ID Cards (${coreDirectory.teachers.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  printAllTeachersTimetable(
                    coreDirectory.teachers,
                    academicOps.timetableEntries,
                    coreDirectory.settings,
                    'BOOKLET'
                  )
                }
                title="सभी शिक्षकों का अलग-अलग व मास्टर टाइम-टेबल एक साथ डाउनलोड/प्रिंट करें"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white text-[#3B0764] hover:bg-amber-100 text-xs font-extrabold cursor-pointer shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'सभी टाइम-टेबल (PDF)' : 'All Timetables (PDF)'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  printAllTeachersTimetable(
                    coreDirectory.teachers,
                    academicOps.timetableEntries,
                    coreDirectory.settings,
                    'MATRIX'
                  )
                }
                title="एक ही पेज पर सभी शिक्षकों का मास्टर मैट्रिक्स प्रिंट करें"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-indigo-500/90 hover:bg-indigo-400 border border-white/25 text-white text-xs font-extrabold cursor-pointer shadow-sm"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'मास्टर शीट' : 'Master Sheet'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportAllTeachersTimetableExcel(
                    coreDirectory.teachers,
                    academicOps.timetableEntries,
                    coreDirectory.settings
                  )
                }
                title="सभी शिक्षकों का मल्टी-शीट Excel (.xlsx) डाउनलोड करें"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer shadow-sm"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>All Excel</span>
              </button>
            </>
          )}
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-extrabold cursor-pointer shadow-sm">
            <Camera className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {bulkUploading ? 'Uploading...' : '📸 Bulk Upload Photos (बल्क फोटो अपलोड)'}
            </span>
            <input
              type="file"
              multiple
              accept="image/*"
              disabled={bulkUploading}
              onChange={(e) => handleBulkTeacherPhotos(e.target.files)}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Faculty / Staff</span>
          </button>
        </div>
      </div>

      {noticeText && (
        <div className="bg-emerald-50 border-2 border-emerald-300 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-extrabold">
          {noticeText}
        </div>
      )}

      {coreDirectory.teachers.length > 0 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-[#0B1D51] flex items-center gap-2">
            <span>💰 Teacher Portal पर वेतन (Salary) Show/Hide:</span>
            <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-amber-300 text-[10px] font-black">
              दिख रहा है: {coreDirectory.teachers.filter((x) => x.showSalaryInPortal !== false).length} / {coreDirectory.teachers.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleBulkSalaryVisibility(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>सभी को दिखाएं (Show All)</span>
            </button>
            <button
              type="button"
              onClick={() => handleBulkSalaryVisibility(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>सभी से छिपाएं (Hide All)</span>
            </button>
          </div>
        </div>
      )}

      <div className="bg-white/95 border-2 border-purple-200/80 rounded-2xl overflow-hidden shadow-xs">
        {coreDirectory.teachers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No faculty records added yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-purple-200 bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 text-[11px] font-extrabold text-[#3B0764] uppercase">
                  <th className="py-3 px-4">Staff Member &amp; Quick Photo</th>
                  <th className="py-3 px-3">Designation &amp; Contact</th>
                  <th className="py-3 px-3">Subjects &amp; Classes</th>
                  <th className="py-3 px-3">Auto Login Credential</th>
                  <th className="py-3 px-3 text-right">Salary</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {coreDirectory.teachers.map((tch) => {
                  const photo = resolveMediaUri(tch.photoUrl, mediaCache);
                  return (
                    <tr key={tch.id}>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          {photo ? (
                            <img src={photo} alt={tch.name} className="w-9 h-9 rounded-lg object-cover border border-slate-200" referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-[#0F2744]">
                              {tch.name[0]}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-900 text-sm">{tch.name}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <p className="font-mono text-slate-500">{tch.employeeId} · {tch.qualification || '—'}</p>
                              <label className="px-2 py-0.5 rounded bg-purple-50 hover:bg-purple-700 text-purple-800 hover:text-white border border-purple-200 text-[10px] font-extrabold cursor-pointer">
                                {rowUploadingId === tch.id ? '...' : '📷 फोटो'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={rowUploadingId === tch.id}
                                  onChange={(e) => handleQuickTeacherRowPhoto(tch, e.target.files?.[0])}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-800">{tch.designation}</div>
                        <div className="font-mono text-slate-500">{tch.phone}</div>
                      </td>
                      <td className="py-2.5 px-3 max-w-xs">
                        {tch.classSubjectAssignments && tch.classSubjectAssignments.length > 0 ? (() => {
                          const collapsed: TeacherClassAssignment[] = [];
                          const seenBatch = new Set<string>();
                          tch.classSubjectAssignments.forEach((slot) => {
                            const key = slot.combinedBatchId
                              ? `b__${slot.combinedBatchId}`
                              : slot.combinedGroupId
                              ? `g__${slot.combinedGroupId}__${slot.day}__${slot.periodNo}__${slot.subject}`
                              : slot.id;
                            if (seenBatch.has(key)) return;
                            seenBatch.add(key);
                            collapsed.push(slot);
                          });
                          return (
                            <div className="space-y-1">
                              <div className="flex flex-wrap gap-1">
                                {collapsed.slice(0, 3).map((slot) => {
                                  const isComb = Boolean(slot.combinedGroupLabel);
                                  return (
                                    <span
                                      key={slot.id}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                                        isComb
                                          ? 'bg-violet-50 border-violet-300 text-violet-900'
                                          : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                                      }`}
                                    >
                                      {isComb && <Link2 className="w-2.5 h-2.5 shrink-0" />}
                                      <span>
                                        {slot.combinedGroupLabel || slot.className}
                                        {slot.section && slot.section !== 'ALL' ? `-${slot.section}` : ''}
                                      </span>
                                      <span className="text-indigo-400">·</span>
                                      <span className="text-purple-800">
                                        {slot.subject === 'ALL' ? 'All Sub' : slot.subject}
                                      </span>
                                      <span className="text-slate-500 font-mono text-[9px]">
                                        ({formatTime12h(slot.startTime)})
                                      </span>
                                    </span>
                                  );
                                })}
                                {collapsed.length > 3 && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-600">
                                    +{collapsed.length - 3} more
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })() : (
                          <div>
                            <div className="text-slate-800">{(tch.subjects || []).join(', ') || '—'}</div>
                            <div className="text-slate-500">{(tch.assignedClasses || []).join(', ') || 'No class assigned'}</div>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        <div className="flex items-center gap-1 text-slate-700">
                          <KeyRound className="w-3 h-3 text-amber-700" />
                          <span>{tch.loginUsername || '—'}</span>
                        </div>
                        <div className="text-slate-400">Pass: {tch.loginPassword || '—'}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                        <div>{formatCurrency(tch.salary || 0)}</div>
                        <div className="mt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => toggleTeacherSalaryVisibility(tch)}
                            title={
                              tch.showSalaryInPortal !== false
                                ? 'Teacher Portal पर वेतन दिख रहा है — छिपाने के लिए क्लिक करें'
                                : 'Teacher Portal पर वेतन छिपा हुआ है — दिखाने के लिए क्लिक करें'
                            }
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-sans font-extrabold cursor-pointer transition-colors ${
                              tch.showSalaryInPortal !== false
                                ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                                : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800'
                            }`}
                          >
                            {tch.showSalaryInPortal !== false ? (
                              <>
                                <Eye className="w-2.5 h-2.5" />
                                <span>Portal: Show</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-2.5 h-2.5" />
                                <span>Portal: Hidden</span>
                              </>
                            )}
                          </button>
                        </div>
                        {(() => {
                          const pm = getPayoutStatusMeta(tch.payoutDetails?.verificationStatus);
                          const cooling = isWithinCoolingOffWindow(tch.payoutDetails?.lastChangedAt, 24);
                          return (
                            <div className="mt-1 flex flex-col items-end gap-0.5">
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-sans font-extrabold ${pm.badgeClass}`}
                              >
                                {tch.payoutDetails?.verificationStatus === 'VERIFIED'
                                  ? '✓ Bank Verified'
                                  : tch.payoutDetails?.verificationStatus === 'PENDING_VERIFICATION'
                                  ? '⏳ Bank Pending'
                                  : tch.payoutDetails?.verificationStatus === 'REJECTED'
                                  ? '✗ Bank Rejected'
                                  : 'Bank Not Added'}
                              </span>
                              {cooling && tch.payoutDetails?.verificationStatus !== 'VERIFIED' && (
                                <span className="text-[9px] font-sans font-black text-amber-700">
                                  ⚠ 24h Hold
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPayoutVerifyTeacher(tch)}
                            title="बैंक खाता, UPI एवं QR कोड सत्यापित करें"
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-extrabold cursor-pointer shadow-xs"
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            <span>Bank/UPI</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openAssignModal(tch)}
                            title="कक्षा, विषय व क्लास टाइमिंग आवंटित करें"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold cursor-pointer shadow-xs"
                          >
                            <CalendarClock className="w-3.5 h-3.5" />
                            <span>Assign Class</span>
                            {tch.classSubjectAssignments && tch.classSubjectAssignments.length > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-white/20 text-[10px] font-mono">
                                {tch.classSubjectAssignments.length}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setStaffIdPrintMode({ type: 'SINGLE', teacher: tch })}
                            title="स्टाफ QR ID कार्ड प्रिंट (1, 2, 4, 6, 8 प्रति A4 पेज)"
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#8f1d1d] hover:bg-[#731414] text-amber-100 text-[11px] font-extrabold cursor-pointer shadow-xs"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>ID Card</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              printSingleTeacherTimetable(
                                tch,
                                academicOps.timetableEntries,
                                coreDirectory.settings
                              )
                            }
                            title="इस शिक्षक का टाइम-टेबल प्रिंट / PDF डाउनलोड करें"
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#0F2744] hover:bg-[#1E3A8A] text-white text-[11px] font-extrabold cursor-pointer shadow-xs"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>TT PDF</span>
                          </button>
                          <button type="button" onClick={() => openEdit(tch)} className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateCoreDirectory((prev) => ({
                                ...prev,
                                teachers: prev.teachers.filter((x) => x.id !== tch.id),
                              }))
                            }
                            className="p-1.5 rounded border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border-2 border-blue-200 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl my-auto">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white flex items-center justify-between shrink-0">
              <h2 className="text-sm font-extrabold">
                {editingId ? 'Edit Faculty Member (शिक्षक विवरण संशोधित करें)' : 'Add Faculty / Staff (नया शिक्षक / स्टाफ जोड़ें)'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                  {resolveMediaUri(photoUrl, mediaCache, undefined, editingId || loginUsername || name) ? (
                    <img
                      src={resolveMediaUri(photoUrl, mediaCache, undefined, editingId || loginUsername || name)}
                      alt="Teacher"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <Camera className="w-5 h-5 text-slate-400" />
                  )}
                </div>
                <label className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium cursor-pointer hover:bg-slate-50">
                  {uploading ? 'Uploading...' : 'Upload Photo (फोटो अपलोड करें)'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Full Name (पूरा नाम) *</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Father&apos;s / Husband&apos;s Name (पिता / पति का नाम)
                  </label>
                  <input
                    value={fatherOrHusbandName}
                    onChange={(e) => setFatherOrHusbandName(e.target.value)}
                    placeholder="Father's / Husband's Name"
                    className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Mother&apos;s Name (माता का नाम)
                  </label>
                  <input
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    placeholder="Mother's Name"
                    className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Date of Birth (जन्मतिथि)
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Samagra ID (समग्र आईडी — 9 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={9}
                    placeholder="9-digit Samagra ID"
                    value={samagraId}
                    onChange={(e) => setSamagraId(sanitizeSssm9(e.target.value))}
                    className={`w-full h-9 px-3 text-xs font-mono border rounded-lg ${
                      samagraId && !isValidSssm9(samagraId)
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Aadhaar Card No. (आधार नंबर — 12 अंक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="12-digit Aadhaar No."
                    value={aadharNo}
                    onChange={(e) => setAadharNo(sanitizeAadhaar12(e.target.value))}
                    className={`w-full h-9 px-3 text-xs font-mono border rounded-lg ${
                      aadharNo && !isValidAadhaar12(aadharNo)
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Phone (मोबाइल — फिक्स 10 अंक) *
                  </label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit Mobile No"
                    value={phone}
                    onChange={(e) => setPhone(sanitizeMobile10(e.target.value))}
                    className={`w-full h-9 px-3 text-xs font-mono border rounded-lg ${
                      phone && !isValidMobile10(phone)
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Email (ईमेल आईडी)</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Designation</label>
                  <input value={designation} onChange={(e) => setDesignation(e.target.value)} className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Qualification</label>
                  <input value={qualification} onChange={(e) => setQualification(e.target.value)} placeholder="M.Sc, B.Ed" className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Monthly Salary (₹)</label>
                  <input type="number" value={salary} onChange={(e) => setSalary(Number(e.target.value))} className="w-full h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg" />
                </div>
                <div className="flex items-end">
                  <label className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 cursor-pointer select-none">
                    <span className="text-[11px] font-bold text-slate-700 truncate">
                      Teacher Portal पर वेतन दिखाएं (Show Salary)
                    </span>
                    <input
                      type="checkbox"
                      checked={showSalaryInPortal}
                      onChange={(e) => setShowSalaryInPortal(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subjects (एक से ज़्यादा विषय चुनें / comma-separated)
                </label>
                <input
                  value={subjectsText}
                  onChange={(e) => setSubjectsText(e.target.value)}
                  placeholder="Mathematics, Science, Hindi"
                  className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg"
                />
                {coreDirectory.subjects.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {coreDirectory.subjects.map((sub) => {
                      const active = subjectsText
                        .split(',')
                        .map((s) => s.trim().toLowerCase())
                        .includes(sub.name.trim().toLowerCase());
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() =>
                            setSubjectsText((prev) => toggleCommaListValue(prev, sub.name))
                          }
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-purple-700 border-purple-700 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-purple-50'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {sub.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Classes (एक से ज़्यादा कक्षाएं चुनें / comma-separated)
                </label>
                <input
                  value={classesText}
                  onChange={(e) => setClassesText(e.target.value)}
                  placeholder="Class 6, Class 7, Class 8"
                  className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg"
                />
                {combinedGroups.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5 p-2 rounded-lg bg-violet-50/70 border border-violet-200">
                    <span className="text-[10px] font-extrabold text-violet-900 inline-flex items-center gap-1 mr-0.5">
                      <Layers className="w-3 h-3" />
                      Combined:
                    </span>
                    {combinedGroups.map((grp) => {
                      const lowerSet = new Set(
                        classesText
                          .split(',')
                          .map((s) => s.trim().toLowerCase())
                          .filter(Boolean)
                      );
                      const allActive = grp.classes.every((c) => lowerSet.has(c.trim().toLowerCase()));
                      return (
                        <button
                          key={grp.id}
                          type="button"
                          onClick={() =>
                            setClassesText((prev) => toggleCommaGroupValues(prev, grp.classes))
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                            allActive
                              ? 'bg-violet-700 border-violet-700 text-white'
                              : 'bg-white border-violet-300 text-violet-800 hover:bg-violet-100'
                          }`}
                        >
                          <Link2 className="w-3 h-3" />
                          <span>{allActive ? '✓ ' : ''}{grp.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {coreDirectory.classes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {coreDirectory.classes.map((cls) => {
                      const active = classesText
                        .split(',')
                        .map((s) => s.trim().toLowerCase())
                        .includes(cls.name.trim().toLowerCase());
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() =>
                            setClassesText((prev) => toggleCommaListValue(prev, cls.name))
                          }
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-indigo-700 border-indigo-700 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-indigo-50'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {cls.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#0018A8]" />
                    <span>Staff Login ID &amp; Password Reset</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setLoginPassword(DEFAULT_PORTAL_PASSWORD)}
                    className="text-[11px] font-bold text-[#D90429] hover:underline cursor-pointer"
                  >
                    Reset to Default ({DEFAULT_PORTAL_PASSWORD})
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Login Username / Mobile No.</label>
                    <input
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder="10-digit Mobile No. (auto if empty)"
                      className="w-full h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Login Password / PIN</label>
                    <input
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Set Staff Password"
                      className="w-full h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 sticky bottom-0 bg-white pb-1">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium cursor-pointer hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-sm">
                  {editingId ? 'Update Staff & Credentials' : 'Save Staff (स्टाफ सेव करें)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {assignTeacher && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border-2 border-indigo-200 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl my-auto">
            <div className="px-5 py-3.5 border-b border-indigo-200 bg-gradient-to-r from-[#312E81] via-[#4338CA] to-[#6D28D9] text-white flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-amber-300" />
                  <span>
                    Assign Classes, Subjects &amp; Timings (कक्षा, विषय व समय आवंटन)
                  </span>
                </h2>
                <p className="text-[11px] text-indigo-100 mt-0.5">
                  Teacher: <span className="font-bold text-white">{assignTeacher.name}</span> ({assignTeacher.employeeId}) — आवंटित कक्षा व विषय ही शिक्षक के Attendance, Exam Marks व Portal पर दिखेंगे
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTeacher(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {/* Add New Multi-Class & Multi-Subject Slot Form */}
              <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-indigo-700" />
                    <span>
                      1 या उससे ज़्यादा कक्षाएं और विषय एक साथ चुनें (Select Multiple Classes &amp; Subjects)
                    </span>
                  </h3>
                  <span className="text-[10px] font-bold text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200">
                    Multi-Select · Timetable Auto-Sync
                  </span>
                </div>

                {/* Multi-Select Classes Grid */}
                <div className="bg-white rounded-xl border border-indigo-200 p-3 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="text-[11px] font-extrabold text-indigo-950">
                      1. Classes चुनें (1 या अधिक कक्षाएं टिक करें) * —{' '}
                      <span className="text-indigo-700">
                        {selectedSlotClasses.length} selected
                      </span>
                    </label>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSlotClasses(coreDirectory.classes.map((c) => c.name))
                        }
                        className="px-2 py-0.5 rounded bg-indigo-100 hover:bg-indigo-200 text-indigo-900 cursor-pointer"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedSlotClasses([])}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  {/* Combined Class Groups Quick Picker */}
                  {combinedGroups.length > 0 ? (
                    <div className="p-2.5 rounded-lg bg-violet-50 border border-violet-200 space-y-1.5">
                      <span className="text-[11px] font-extrabold text-violet-950 inline-flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-violet-700" />
                        <span>
                          {lang === 'hi'
                            ? 'संयुक्त कक्षा ग्रुप चुनें (1-Click Combined Classes):'
                            : 'Select Combined Class Group (1-Click):'}
                        </span>
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {combinedGroups.map((grp) => {
                          const selected =
                            slotAsCombined && slotCombinedGroupId === grp.id;
                          return (
                            <button
                              key={grp.id}
                              type="button"
                              onClick={() => handleSelectCombinedGroupForSlot(grp)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer transition-all ${
                                selected
                                  ? 'bg-violet-700 border-violet-800 text-white shadow-xs'
                                  : 'bg-white border-violet-300 text-violet-900 hover:bg-violet-100'
                              }`}
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              <span>{grp.label}</span>
                              {grp.section && grp.section !== 'ALL' && (
                                <span
                                  className={`text-[10px] px-1 rounded ${
                                    selected
                                      ? 'bg-violet-600 text-white'
                                      : 'bg-violet-100 text-violet-700'
                                  }`}
                                >
                                  Sec {grp.section}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-[11px] text-slate-600">
                      {lang === 'hi'
                        ? 'टिप: आप नीचे 2 या अधिक कक्षाएं टिक करके "Combined Class" चालू कर सकते हैं, या Academics → Timetable में स्थायी ग्रुप बना सकते हैं।'
                        : 'Tip: Tick 2+ classes below and enable "Combined Class", or save reusable groups in Academics → Timetable.'}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {coreDirectory.classes.map((cls) => {
                      const isChecked = selectedSlotClasses.includes(cls.name);
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() => toggleSlotClass(cls.name)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                            isChecked
                              ? slotAsCombined
                                ? 'bg-violet-700 border-violet-800 text-white shadow-2xs'
                                : 'bg-indigo-600 border-indigo-700 text-white shadow-2xs'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded flex items-center justify-center text-[10px] font-black ${
                              isChecked
                                ? slotAsCombined
                                  ? 'bg-white text-violet-700'
                                  : 'bg-white text-indigo-700'
                                : 'border border-slate-400 bg-white'
                            }`}
                          >
                            {isChecked ? '✓' : ''}
                          </span>
                          <span>{cls.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Same-period Combined Toggle when 2+ classes selected */}
                  {selectedSlotClasses.length >= 2 && (
                    <label
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer select-none transition-colors ${
                        slotAsCombined
                          ? 'bg-violet-50 border-violet-300 text-violet-950'
                          : 'bg-amber-50/60 border-amber-200 text-amber-900'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={slotAsCombined}
                        onChange={(e) => {
                          setSlotAsCombined(e.target.checked);
                          if (!e.target.checked) setSlotCombinedGroupId('');
                        }}
                        className="w-4 h-4 accent-violet-700 rounded"
                      />
                      <Link2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lang === 'hi'
                          ? `Combined Class के रूप में जोड़ें: सभी चुनी कक्षाएं (${sortByClassOrder(selectedSlotClasses).join(' + ')}) एक साथ एक ही Period में जुड़ेंगी`
                          : `Treat as Combined Class: assign all (${sortByClassOrder(selectedSlotClasses).join(' + ')}) together in the SAME Period`}
                      </span>
                    </label>
                  )}
                </div>

                {/* Multi-Select Subjects Grid */}
                <div className="bg-white rounded-xl border border-purple-200 p-3 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="text-[11px] font-extrabold text-purple-950">
                      2. Subjects चुनें (1 या अधिक विषय टिक करें) * —{' '}
                      <span className="text-purple-700">
                        {selectedSlotSubjects.includes('ALL')
                          ? 'All Subjects (सभी विषय)'
                          : `${selectedSlotSubjects.length} selected`}
                      </span>
                    </label>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSlotSubjects(coreDirectory.subjects.map((s) => s.name))
                        }
                        className="px-2 py-0.5 rounded bg-purple-100 hover:bg-purple-200 text-purple-900 cursor-pointer"
                      >
                        Select All Subjects
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedSlotSubjects([])}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleSlotSubject('ALL')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition-all cursor-pointer ${
                        selectedSlotSubjects.includes('ALL')
                          ? 'bg-amber-500 border-amber-600 text-slate-950 shadow-2xs'
                          : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                      }`}
                    >
                      <span>{selectedSlotSubjects.includes('ALL') ? '✓' : '+'}</span>
                      <span>All Subjects (क्लास टीचर / सभी विषय)</span>
                    </button>
                    {coreDirectory.subjects.map((sub) => {
                      const isChecked = selectedSlotSubjects.includes(sub.name);
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => toggleSlotSubject(sub.name)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                            isChecked
                              ? 'bg-purple-700 border-purple-800 text-white shadow-2xs'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-purple-300 hover:bg-purple-50/50'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded flex items-center justify-center text-[10px] font-black ${
                              isChecked
                                ? 'bg-white text-purple-800'
                                : 'border border-slate-400 bg-white'
                            }`}
                          >
                            {isChecked ? '✓' : ''}
                          </span>
                          <span>{sub.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section, Day, Starting Period & Timing Controls */}
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Section (सेक्शन)
                    </label>
                    <select
                      value={slotSection}
                      onChange={(e) => setSlotSection(e.target.value)}
                      className="w-full h-9 px-2 text-xs font-semibold border border-indigo-200 rounded-lg bg-white"
                    >
                      <option value="ALL">All Sections</option>
                      {coreDirectory.sections.map((sec) => (
                        <option key={sec.id} value={sec.name}>
                          Section {sec.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Day (दिन)
                    </label>
                    <select
                      value={slotDay}
                      onChange={(e) => setSlotDay(e.target.value as TeachingDayScope)}
                      className="w-full h-9 px-2 text-xs font-semibold border border-indigo-200 rounded-lg bg-white"
                    >
                      <option value="ALL_DAYS">{WEEKDAY_HI_LABELS.ALL_DAYS}</option>
                      {SCHOOL_WEEKDAYS.map((d) => (
                        <option key={d} value={d}>
                          {WEEKDAY_HI_LABELS[d]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Start Period
                    </label>
                    <select
                      value={slotPeriodNo}
                      onChange={(e) => handlePeriodNoChange(Number(e.target.value))}
                      className="w-full h-9 px-2 text-xs font-mono font-bold border border-indigo-200 rounded-lg bg-white"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                        <option key={p} value={p}>
                          Period {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={slotStartTime}
                      onChange={(e) => setSlotStartTime(e.target.value)}
                      className="w-full h-9 px-2 text-xs font-mono border border-indigo-200 rounded-lg bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      End Time
                    </label>
                    <input
                      type="time"
                      value={slotEndTime}
                      onChange={(e) => setSlotEndTime(e.target.value)}
                      className="w-full h-9 px-2 text-xs font-mono border border-indigo-200 rounded-lg bg-white"
                    />
                  </div>

                  <div>
                    <button
                      type="button"
                      disabled={
                        selectedSlotClasses.length === 0 || selectedSlotSubjects.length === 0
                      }
                      onClick={handleAddAssignmentSlots}
                      className="w-full h-9 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {slotAsCombined && selectedSlotClasses.length >= 2
                          ? `Add Combined (${selectedSlotSubjects.length})`
                          : `Add ${
                              selectedSlotClasses.length * selectedSlotSubjects.length > 0
                                ? `(${selectedSlotClasses.length * selectedSlotSubjects.length})`
                                : ''
                            }`}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={slotCanAttendance}
                      onChange={(e) => setSlotCanAttendance(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 rounded"
                    />
                    <span>Allow Student Attendance (हाजिरी लेने की अनुमति)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={slotCanMarks}
                      onChange={(e) => setSlotCanMarks(e.target.checked)}
                      className="w-4 h-4 accent-indigo-600 rounded"
                    />
                    <span>Allow Exam Marks Entry (परीक्षा अंक भरने की अनुमति)</span>
                  </label>
                </div>
              </div>

              {/* Assigned Slots Table (with inline Period, Timing, Day & Permission editing) */}
              <div>
                <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                  <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-purple-700" />
                    <span>
                      आवंटित कक्षाएं व समय-सारणी ({draftAssignments.length} Slots ·{' '}
                      {new Set(draftAssignments.map((a) => a.className)).size} Classes ·{' '}
                      {new Set(draftAssignments.map((a) => a.subject)).size} Subjects)
                    </span>
                  </h3>
                  <div className="flex items-center gap-2">
                    {draftAssignments.length > 0 && (
                      <span className="text-[10px] text-indigo-700 font-semibold flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>नीचे किसी भी रो का Period या Time सीधे बदल सकते हैं</span>
                      </span>
                    )}
                    {draftAssignments.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDraftAssignments([])}
                        className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                </div>

                {draftAssignments.length === 0 ? (
                  <div className="p-6 rounded-xl border-2 border-dashed border-slate-200 text-center text-xs text-slate-500">
                    अभी कोई क्लास / विषय स्लॉट नहीं जोड़ा गया है। ऊपर से 1 या अधिक Classes और Subjects चुनकर &ldquo;+ Add&rdquo; बटन दबाएं।
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-700 uppercase">
                          <th className="py-2.5 px-2.5">Class &amp; Section</th>
                          <th className="py-2.5 px-2.5">Subject (विषय)</th>
                          <th className="py-2.5 px-2.5">Day (दिन)</th>
                          <th className="py-2.5 px-2.5">Period &amp; Timing</th>
                          <th className="py-2.5 px-2.5 text-center">Permissions</th>
                          <th className="py-2.5 px-2.5 text-right">Del</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {draftAssignments.map((slot) => (
                          <tr
                            key={slot.id}
                            className={slot.combinedBatchId ? 'bg-violet-50/35 hover:bg-violet-50/70' : 'hover:bg-slate-50/70'}
                          >
                            <td className="py-2 px-2.5 whitespace-nowrap">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-extrabold text-slate-900">{slot.className}</span>
                                {slot.combinedGroupLabel && (
                                  <span
                                    title={`Combined Group: ${slot.combinedGroupLabel} (Period व Time एक साथ Sync होते हैं)`}
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-violet-100 border border-violet-200 text-[9px] font-extrabold text-violet-800"
                                  >
                                    <Link2 className="w-2.5 h-2.5" />
                                    {slot.combinedGroupLabel}
                                  </span>
                                )}
                              </div>
                              <select
                                value={slot.section || 'ALL'}
                                onChange={(e) =>
                                  handleUpdateSlotField(slot.id, 'section', e.target.value)
                                }
                                className="mt-0.5 h-6 px-1.5 text-[10px] font-semibold border border-slate-200 rounded bg-white text-slate-700"
                              >
                                <option value="ALL">All Sec</option>
                                {coreDirectory.sections.map((sec) => (
                                  <option key={sec.id} value={sec.name}>
                                    Sec {sec.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-2.5 font-bold text-purple-900 whitespace-nowrap">
                              {slot.subject === 'ALL' ? 'All Subjects (सभी)' : slot.subject}
                            </td>
                            <td className="py-2 px-2.5 whitespace-nowrap">
                              <select
                                value={slot.day}
                                onChange={(e) =>
                                  handleUpdateSlotField(
                                    slot.id,
                                    'day',
                                    e.target.value as TeachingDayScope
                                  )
                                }
                                className="h-7 px-1.5 text-[11px] font-semibold border border-slate-200 rounded bg-white text-slate-800"
                              >
                                <option value="ALL_DAYS">Daily (सोम-शनि)</option>
                                {SCHOOL_WEEKDAYS.map((d) => (
                                  <option key={d} value={d}>
                                    {WEEKDAY_HI_LABELS[d]}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-2.5 whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <select
                                  value={slot.periodNo}
                                  onChange={(e) =>
                                    handleUpdateSlotField(
                                      slot.id,
                                      'periodNo',
                                      Number(e.target.value)
                                    )
                                  }
                                  className="h-7 px-1 text-[11px] font-mono font-bold border border-indigo-200 rounded bg-indigo-50/50 text-indigo-900"
                                >
                                  {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                                    <option key={p} value={p}>
                                      P-{p}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="time"
                                  value={slot.startTime}
                                  onChange={(e) =>
                                    handleUpdateSlotField(slot.id, 'startTime', e.target.value)
                                  }
                                  className="h-7 px-1 text-[11px] font-mono border border-slate-200 rounded bg-white"
                                />
                                <span className="text-slate-400">–</span>
                                <input
                                  type="time"
                                  value={slot.endTime}
                                  onChange={(e) =>
                                    handleUpdateSlotField(slot.id, 'endTime', e.target.value)
                                  }
                                  className="h-7 px-1 text-[11px] font-mono border border-slate-200 rounded bg-white"
                                />
                              </div>
                            </td>
                            <td className="py-2 px-2.5 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleSlotPermission(slot.id, 'canTakeAttendance')
                                  }
                                  className={`px-2 py-0.5 rounded text-[10px] font-extrabold border cursor-pointer ${
                                    slot.canTakeAttendance !== false
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                      : 'bg-slate-100 border-slate-200 text-slate-400 line-through'
                                  }`}
                                >
                                  ✓ Att
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleSlotPermission(slot.id, 'canEnterMarks')
                                  }
                                  className={`px-2 py-0.5 rounded text-[10px] font-extrabold border cursor-pointer ${
                                    slot.canEnterMarks !== false
                                      ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                                      : 'bg-slate-100 border-slate-200 text-slate-400 line-through'
                                  }`}
                                >
                                  ✓ Marks
                                </button>
                              </div>
                            </td>
                            <td className="py-2 px-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                {slot.combinedBatchId && (
                                  <button
                                    type="button"
                                    title="पूरे Combined ग्रुप को हटाएं"
                                    onClick={() => handleRemoveCombinedBatch(slot.combinedBatchId!)}
                                    className="px-1.5 py-1 rounded border border-violet-300 bg-violet-50 text-violet-800 hover:bg-violet-100 text-[9px] font-extrabold cursor-pointer"
                                  >
                                    All
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title="सिर्फ यह कक्षा हटाएं"
                                  onClick={() => handleRemoveSlot(slot.id)}
                                  className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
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
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <p className="text-[11px] text-slate-600">
                सेव करने पर यह शेड्यूल अपने आप <b>Teacher Portal</b>, <b>Attendance</b>, <b>Exam Marks</b> और <b>Timetable</b> में लागू हो जाएगा।
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printSingleTeacherTimetable(
                      { ...assignTeacher, classSubjectAssignments: draftAssignments },
                      academicOps.timetableEntries,
                      coreDirectory.settings
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F2744] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'टाइम-टेबल PDF' : 'Print Timetable'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAssignTeacher(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveAssignments}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save &amp; Sync Schedule (आवंटन सेव करें)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {payoutVerifyTeacher && (
        <AdminPayoutVerifyModal
          teacher={
            coreDirectory.teachers.find((t) => t.id === payoutVerifyTeacher.id) ||
            payoutVerifyTeacher
          }
          onClose={() => setPayoutVerifyTeacher(null)}
          onActionDone={(msg) => setNoticeText(msg)}
        />
      )}

      {/* ===================================================================
          SINGLE & BULK STAFF QR ID CARDS MULTI-PRINT MODAL (1–10 / A4 + ✂)
          =================================================================== */}
      {staffIdPrintMode && (() => {
        const renderStaffIdCard = (tch: Teacher) => {
          const photo = resolveMediaUri(tch.photoUrl, mediaCache, '');
          const s = coreDirectory.settings;
          if (staffIdTheme === 'CLASSIC_MAROON') {
            return (
              <div
                key={tch.id}
                className="relative rounded-xl overflow-hidden border-2 border-[#7f1316] bg-[#fffdf8] shadow-xs break-inside-avoid"
              >
                {/* Watermark */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
                  <img
                    src={schoolLogo}
                    alt=""
                    className="w-28 h-28 rounded-full object-contain opacity-[0.07]"
                    referrerPolicy="no-referrer"
                  />
                </div>
                {/* Maroon Header Bar */}
                <div className="relative z-10 bg-gradient-to-r from-[#6f0c10] via-[#8b1116] to-[#6f0c10] text-white px-2.5 py-1.5 flex items-center gap-2 border-b-2 border-amber-400">
                  <img
                    src={schoolLogo}
                    alt="School Crest"
                    className="w-10 h-10 rounded-full bg-white p-0.5 border border-amber-300 object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0 flex-1 text-center">
                    <div className="text-[12px] font-black text-amber-300 leading-tight truncate uppercase">
                      {s.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                    </div>
                    <div className="text-[8.5px] font-bold text-amber-100/95 truncate">
                      {s.affiliationNo ? `Affiliated: ${s.affiliationNo} | ` : ''}UDISE: {s.uDiseCode || '232101'} · STAFF ID ({activeSession})
                    </div>
                    <div className="text-[8px] font-semibold text-white/90 truncate">
                      {s.address || 'Nagora, Teh. Badnawar, Dist. Dhar (M.P.)'} · Ph: {s.phone || ''}
                    </div>
                  </div>
                </div>
                {/* Body */}
                <div className="relative z-10 px-2.5 py-2 flex items-center gap-2.5">
                  <div className="w-16 h-20 rounded-lg border-2 border-[#b45309] overflow-hidden bg-white shrink-0 flex items-center justify-center shadow-2xs">
                    {photo ? (
                      <img src={photo} alt={tch.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-xl font-black text-[#8b1116]">{tch.name[0]}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 text-[10.5px] space-y-0.5">
                    <div className="flex items-baseline gap-1 border-b border-dashed border-slate-300 pb-0.5">
                      <span className="font-bold text-[#8b1116] shrink-0">Name:</span>
                      <span className="font-black text-slate-900 uppercase truncate">{tch.name}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-slate-300 pb-0.5">
                      <span className="truncate">
                        <strong className="text-[#8b1116]">Post:</strong>{' '}
                        <strong className="text-slate-900">{tch.designation || 'Teacher'}</strong>
                      </span>
                      <span className="font-mono text-[9.5px] font-bold text-[#0B1D51] shrink-0">
                        ID: {tch.employeeId || tch.id.slice(-5).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1 border-b border-dashed border-slate-300 pb-0.5">
                      <span className="font-bold text-[#8b1116] shrink-0">Subject:</span>
                      <span className="font-bold text-slate-800 truncate">{tch.subjects?.length ? tch.subjects.join(', ') : 'All Subjects'}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="font-mono font-bold text-slate-900">
                        <strong className="text-[#8b1116] font-sans">Mob:</strong> {tch.phone || '—'}
                      </span>
                      {tch.qualification && (
                        <span className="text-[9px] font-bold text-slate-600 truncate">{tch.qualification}</span>
                      )}
                    </div>
                  </div>
                  <div className="p-1 bg-white border border-slate-300 rounded-md shrink-0">
                    <QRCodeSVG value={`MMPS-STAFF:${tch.employeeId || tch.id}:${tch.name}`} size={46} />
                  </div>
                </div>
                {/* Gold Footer */}
                <div className="relative z-10 bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#f59e0b] text-[#5e1410] text-center py-0.5 px-2 text-[8.5px] font-black tracking-wide uppercase">
                  OFFICIAL STAFF IDENTITY CARD · {s.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
                </div>
              </div>
            );
          }

          const borderCls =
            staffIdTheme === 'EMERALD_GOLD'
              ? 'border-emerald-800 doc-guilloche-emerald'
              : staffIdTheme === 'PURPLE_GOLD'
              ? 'border-purple-900 doc-guilloche-gold'
              : 'border-[#0018A8] doc-guilloche-blue';
          const ribbonCls =
            staffIdTheme === 'EMERALD_GOLD'
              ? 'bg-gradient-to-r from-emerald-700 via-amber-400 to-teal-800'
              : staffIdTheme === 'PURPLE_GOLD'
              ? 'bg-gradient-to-r from-purple-900 via-amber-400 to-rose-700'
              : 'bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8]';

          return (
            <div
              key={tch.id}
              className={`relative rounded-2xl overflow-hidden break-inside-avoid border-[2.5px] shadow-xs ${borderCls}`}
              style={{ boxShadow: 'inset 0 0 0 2px #FFFDF7, inset 0 0 0 3.5px #F59E0B' }}
            >
              <div className={`relative z-10 h-1.5 ${ribbonCls}`} />
              <div className="relative z-10 bg-white/95 px-2.5 py-1.5 border-b border-amber-300 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <img
                    src={schoolLogo}
                    alt="School Crest"
                    className="h-9 w-9 rounded-full object-contain border border-amber-400 bg-white p-0.5 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <img
                    src={DEFAULT_SCHOOL_CREST}
                    alt={s.schoolName || 'Madani Memorial Public School'}
                    className="h-10 w-full max-w-[230px] object-contain object-left mix-blend-multiply"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-amber-200 text-[9px] font-black uppercase shrink-0">
                  STAFF · {activeSession}
                </span>
              </div>
              <div className="p-2.5 flex items-center gap-3">
                <div className="w-15 h-19 rounded-lg border-2 border-[#D90429] ring-1 ring-amber-400 overflow-hidden shrink-0 bg-white flex items-center justify-center">
                  {photo ? (
                    <img src={photo} alt={tch.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="text-base font-black text-[#0018A8]">{tch.name[0]}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1 text-[11px] space-y-0.5">
                  <p className="font-black text-[#0B1D51] truncate uppercase">{tch.name}</p>
                  <p className="font-extrabold text-[#D90429] truncate">
                    {tch.designation || 'Faculty'} · <span className="text-[#0018A8]">{tch.subjects?.length ? tch.subjects.join(', ') : 'General'}</span>
                  </p>
                  <p className="font-mono font-bold text-slate-800 text-[10px]">
                    Emp ID: {tch.employeeId || tch.id.slice(-5).toUpperCase()}
                  </p>
                  <p className="font-mono font-bold text-slate-800 text-[10px]">Mob: {tch.phone || '—'}</p>
                  <p className="text-[9px] text-slate-600 truncate">
                    Qual: <strong>{tch.qualification || '—'}</strong> · Join: {tch.joiningDate || '—'}
                  </p>
                </div>
                <div className="p-1 bg-white border border-[#0018A8] rounded-lg shrink-0">
                  <QRCodeSVG value={`MMPS-STAFF:${tch.employeeId || tch.id}:${tch.name}`} size={46} />
                </div>
              </div>
              <div className="bg-[#0B1D51] text-amber-200 text-center py-0.5 px-2 text-[8px] font-bold">
                Official Faculty &amp; Staff Identity Card · {s.schoolName || 'Madani Memorial Public School, Nagora'}
              </div>
            </div>
          );
        };

        const themeToolbar = (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-blue-200">
            <span className="text-xs font-extrabold text-[#0B1D51]">
              {staffIdPrintMode.type === 'BULK'
                ? `Printing ${staffIdPrintMode.teachers.length} Staff QR ID Cards (Select 1, 2, 3, 4, 6, 8, 9, or 10 / A4 above with ✂ Cut Lines)`
                : `Single Staff ID Card — Select 2/A4, 4/A4, 6/A4, or 8/A4 above to print multiple copies with ✂ Cut Lines`}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['CLASSIC_MAROON', 'Classic Maroon (Sticker / 6-Up)'],
                  ['ROYAL_BLUE', 'Royal Blue & Crimson'],
                  ['EMERALD_GOLD', 'Emerald & Gold'],
                  ['PURPLE_GOLD', 'Purple & Gold'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStaffIdTheme(key)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer border ${
                    staffIdTheme === key
                      ? 'bg-[#8b1116] text-amber-100 border-[#8b1116]'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        );

        return staffIdPrintMode.type === 'BULK' ? (
          <PrintModal
            title={`Bulk Staff QR ID Cards (${staffIdPrintMode.teachers.length} Members)`}
            onClose={() => setStaffIdPrintMode(null)}
            defaultPerPage={6}
            toolbar={themeToolbar}
            items={staffIdPrintMode.teachers.map((tch) => renderStaffIdCard(tch))}
          />
        ) : (
          <PrintModal
            title={`Staff QR ID Card — ${staffIdPrintMode.teacher.name}`}
            onClose={() => setStaffIdPrintMode(null)}
            defaultPerPage={6}
            whatsappPhone={staffIdPrintMode.teacher.phone}
            studentName={staffIdPrintMode.teacher.name}
            toolbar={themeToolbar}
          >
            {renderStaffIdCard(staffIdPrintMode.teacher)}
          </PrintModal>
        );
      })()}
    </div>
  );
};
