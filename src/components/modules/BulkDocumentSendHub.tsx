import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Award,
  CheckCircle2,
  CheckSquare,
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  Filter,
  IdCard,
  Loader2,
  MessageCircle,
  Play,
  Receipt,
  RefreshCw,
  Search,
  Send,
  Share2,
  SkipForward,
  Square,
  Ticket,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { Exam, ExamMark, ExamScheduleItem, FeeRecord, Student } from '../../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  formatDateDMY,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import {
  canNativeShareFiles,
  captureElementToJpegData,
  createCombinedPdfFromJpegs,
  downloadBlobFile,
  exportNodeToJpegFile,
  exportNodeToPdfFile,
  sanitizeFileName,
  shareFileViaNativeSheet,
  showPrintStatusBanner,
} from '../../lib/printUtils';
import {
  buildWhatsAppUrl,
  fillWhatsAppTemplate,
  normalizeIndianPhone,
  WHATSAPP_TEMPLATES,
} from '../../lib/whatsappUtils';
import { extractValid10DigitMobile } from '../../lib/siblingUtils';

export type BulkSendDocType =
  | 'ADMIT_CARD'
  | 'FEE_RECEIPT'
  | 'FEE_DEMAND'
  | 'REPORT_CARD'
  | 'ID_CARD';

export type BulkExportFormat = 'JPEG' | 'PDF';

interface ComputedStudentSnapshot {
  student: Student;
  fullName: string;
  photoUrl: string;
  mobile10: string;
  villageName: string;
  annualFee: number;
  previousDues: number;
  discount: number;
  otherCharges: number;
  netPayable: number;
  totalPaid: number;
  pendingBalance: number;
  receipts: Array<{ record: FeeRecord; studentPaidAmount: number }>;
  latestReceipt: { record: FeeRecord; studentPaidAmount: number } | null;
  examSchedules: ExamScheduleItem[];
  examMarks: ExamMark[];
  totalMaxMarks: number;
  totalObtainedMarks: number;
  examPercentage: number;
  examGrade: string;
  examPassed: boolean;
}

const DOC_TYPE_OPTIONS: Array<{
  id: BulkSendDocType;
  labelHi: string;
  labelEn: string;
  shortPrefix: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  {
    id: 'ADMIT_CARD',
    labelHi: 'प्रवेश पत्र (Admit Card)',
    labelEn: 'Admit Card',
    shortPrefix: 'AdmitCard',
    icon: Ticket,
    accent: 'from-indigo-700 to-blue-700',
  },
  {
    id: 'FEE_RECEIPT',
    labelHi: 'जमा फीस रसीद (Fees Receipt)',
    labelEn: 'Paid Fees Receipt',
    shortPrefix: 'FeeReceipt',
    icon: Receipt,
    accent: 'from-emerald-700 to-teal-700',
  },
  {
    id: 'FEE_DEMAND',
    labelHi: 'फीस बकाया मांग-पत्र (Fee Demand)',
    labelEn: 'Fee Demand Receipt',
    shortPrefix: 'FeeDemand',
    icon: Wallet,
    accent: 'from-rose-700 to-red-700',
  },
  {
    id: 'REPORT_CARD',
    labelHi: 'प्रगति पत्रक (Report Card)',
    labelEn: 'Report Card',
    shortPrefix: 'ReportCard',
    icon: Award,
    accent: 'from-amber-600 to-orange-700',
  },
  {
    id: 'ID_CARD',
    labelHi: 'छात्र परिचय पत्र (ID Card)',
    labelEn: 'Student ID Card',
    shortPrefix: 'IDCard',
    icon: IdCard,
    accent: 'from-violet-700 to-purple-700',
  },
];

function computeGrade(pct: number): string {
  if (pct >= 91) return 'A+';
  if (pct >= 81) return 'A';
  if (pct >= 71) return 'B+';
  if (pct >= 61) return 'B';
  if (pct >= 51) return 'C+';
  if (pct >= 41) return 'C';
  if (pct >= 33) return 'D';
  return 'E';
}

function getDayNameHindi(dateStr: string, fallbackDay?: string): string {
  if (fallbackDay && fallbackDay.trim()) return fallbackDay;
  if (!dateStr) return '—';
  const d = new Date(dateStr);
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

function waitAnimationFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    let left = count;
    const step = () => {
      left -= 1;
      if (left <= 0) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

async function waitImagesReady(container: HTMLElement | null): Promise<void> {
  if (!container) return;
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((res) => {
        const timer = setTimeout(() => res(), 1500);
        img.onload = () => {
          clearTimeout(timer);
          res();
        };
        img.onerror = () => {
          clearTimeout(timer);
          res();
        };
      });
    })
  );
}

export const BulkDocumentSendHub: React.FC = () => {
  const {
    lang,
    activeSession,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    mediaCache,
    updateStudentsData,
  } = useErp();

  const settings = coreDirectory.settings;
  const schoolLogo = useMemo(
    () => resolveDocumentLogo(settings, mediaCache) || DEFAULT_SCHOOL_CREST,
    [settings, mediaCache]
  );
  const principalSignatureUrl = useMemo(
    () =>
      settings.principalSignaturePath
        ? resolveMediaUri(settings.principalSignaturePath, mediaCache) || ''
        : '',
    [settings.principalSignaturePath, mediaCache]
  );
  const principalSealUrl = useMemo(
    () =>
      settings.principalSealPath
        ? resolveMediaUri(settings.principalSealPath, mediaCache) || ''
        : '',
    [settings.principalSealPath, mediaCache]
  );

  // Controls
  const [docType, setDocType] = useState<BulkSendDocType>('ADMIT_CARD');
  const [exportFormat, setExportFormat] = useState<BulkExportFormat>('JPEG');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [selectedVillage, setSelectedVillage] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyPendingFees, setOnlyPendingFees] = useState<boolean>(false);
  const [onlyWithReceipts, setOnlyWithReceipts] = useState<boolean>(false);
  const [onlyWithMobile, setOnlyWithMobile] = useState<boolean>(false);
  const [demandDueDate, setDemandDueDate] = useState<string>(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 10);
    return dt.toISOString().slice(0, 10);
  });
  const [oldDuesSavedId, setOldDuesSavedId] = useState<string | null>(null);

  const handleUpdateOldDues = useCallback(
    (studentId: string, rawVal: number) => {
      const cleanAmt = Math.max(0, Math.round(Number(rawVal) || 0));
      const existing = Number(studentsData.studentPreviousDues?.[studentId] || 0);
      if (cleanAmt === existing) return;
      updateStudentsData((prev) => {
        const nextMap = { ...(prev.studentPreviousDues || {}) };
        if (cleanAmt > 0) {
          nextMap[studentId] = cleanAmt;
        } else {
          delete nextMap[studentId];
        }
        return {
          ...prev,
          studentPreviousDues: nextMap,
        };
      });
      setOldDuesSavedId(studentId);
      setTimeout(() => {
        setOldDuesSavedId((prev) => (prev === studentId ? null : prev));
      }, 1800);
    },
    [studentsData.studentPreviousDues, updateStudentsData]
  );
  const [customNoteLine, setCustomNoteLine] = useState<string>('');

  // Exam selection (for Admit Card & Report Card)
  const exams = academicOps.exams || [];
  const [selectedExamId, setSelectedExamId] = useState<string>(() => exams[0]?.id || '');

  useEffect(() => {
    if (!selectedExamId && exams.length > 0) {
      setSelectedExamId(exams[0].id);
    }
  }, [exams, selectedExamId]);

  const selectedExam: Exam | undefined = useMemo(() => {
    if (selectedExamId) {
      const found = exams.find((e) => e.id === selectedExamId);
      if (found) return found;
    }
    if (selectedClass !== 'ALL') {
      const classMatch = exams.find(
        (e) => e.className.trim().toLowerCase() === selectedClass.trim().toLowerCase()
      );
      if (classMatch) return classMatch;
    }
    return exams[0];
  }, [exams, selectedExamId, selectedClass]);

  // Distinct classes, sections, villages
  const classOptions = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    (coreDirectory.classes || []).forEach((c) => {
      const n = (c.name || '').trim();
      if (n && !seen.has(n.toLowerCase())) {
        seen.add(n.toLowerCase());
        ordered.push(n);
      }
    });
    (studentsData.students || []).forEach((s) => {
      const n = (s.className || '').trim();
      if (n && !seen.has(n.toLowerCase())) {
        seen.add(n.toLowerCase());
        ordered.push(n);
      }
    });
    return ordered;
  }, [coreDirectory.classes, studentsData.students]);

  const sectionOptions = useMemo(() => {
    const set = new Set<string>();
    (studentsData.students || []).forEach((s) => {
      if (
        selectedClass === 'ALL' ||
        (s.className || '').trim().toLowerCase() === selectedClass.trim().toLowerCase()
      ) {
        if (s.section?.trim()) set.add(s.section.trim());
      }
    });
    return Array.from(set).sort();
  }, [studentsData.students, selectedClass]);

  const villageOptions = useMemo(() => {
    const set = new Set<string>();
    (studentsData.students || []).forEach((s) => {
      const v =
        studentsData.studentRouteMap?.[s.id] || s.villageCategory || s.busRouteId || '';
      if (v.trim()) set.add(v.trim());
    });
    return Array.from(set).sort();
  }, [studentsData.students, studentsData.studentRouteMap]);

  // Compute rich snapshots for all active students
  const allSnapshots = useMemo<ComputedStudentSnapshot[]>(() => {
    const activeStudents = (studentsData.students || []).filter(
      (s) => s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE'
    );

    return activeStudents.map((stu) => {
      const stuId = stu.id;
      const fullName = `${stu.firstName || ''} ${stu.lastName || ''}`.trim();
      const photoUrl =
        resolveMediaUri(stu.photoUrl, mediaCache, undefined, stu.id || stu.admissionNo) || '';
      const mobile10 = extractValid10DigitMobile(stu.guardianPhone);
      const villageName =
        studentsData.studentRouteMap?.[stuId] ||
        stu.villageCategory ||
        stu.busRouteId ||
        'Nagora';

      // Fee computation (exact ERP non-double-counting logic)
      const matchedGroup = (coreDirectory.routeFeeGroups || []).find(
        (g) => g.name.trim().toLowerCase() === villageName.trim().toLowerCase()
      );
      const matrixFee = matchedGroup?.classFees?.[stu.className] || 0;
      const structureFee =
        (financeData.feeStructures || []).find(
          (fs) => fs.className.trim().toLowerCase() === stu.className.trim().toLowerCase()
        )?.totalAnnualFee || 0;
      const customFee = studentsData.studentCustomFees?.[stuId] || 0;
      const annualFee = customFee > 0 ? customFee : matrixFee > 0 ? matrixFee : structureFee;
      const previousDues = Number(studentsData.studentPreviousDues?.[stuId] || 0);
      const concessionDiscount =
        stu.isFeeConcession && stu.concessionPercent > 0
          ? Math.round((annualFee * stu.concessionPercent) / 100)
          : 0;
      const manualDiscount = Number(studentsData.studentDiscounts?.[stuId] || 0);
      const baseDiscount = Math.max(concessionDiscount, manualDiscount);

      const seenRecordIds = new Set<string>();
      const seenSiblingGroupIds = new Set<string>();
      const cleanAdm = (stu.admissionNo || '').trim().toLowerCase();
      const receipts: Array<{ record: FeeRecord; studentPaidAmount: number }> = [];
      let receiptDiscounts = 0;
      let otherCharges = 0;

      // Pass 1: Direct records
      (financeData.feeRecords || []).forEach((rec) => {
        const recAdm = (rec.admissionNo || '').trim().toLowerCase();
        const isDirect =
          rec.studentId === stuId || (cleanAdm.length > 0 && recAdm === cleanAdm);
        if (isDirect) {
          seenRecordIds.add(rec.id);
          if (rec.siblingGroupId) seenSiblingGroupIds.add(rec.siblingGroupId);
          receiptDiscounts += Number(rec.discountAmount || 0);
          otherCharges += Number(rec.otherAmount || 0);
          receipts.push({
            record: rec,
            studentPaidAmount: Number(rec.amount || 0),
          });
        }
      });

      // Pass 2: Legacy combined sibling records
      (financeData.feeRecords || []).forEach((rec) => {
        if (seenRecordIds.has(rec.id)) return;
        if (rec.siblingGroupId && seenSiblingGroupIds.has(rec.siblingGroupId)) return;
        if (rec.isSiblingCombined && Array.isArray(rec.siblingItems)) {
          const matchedItem = rec.siblingItems.find(
            (it) =>
              it.studentId === stuId ||
              (cleanAdm.length > 0 && (it.admissionNo || '').trim().toLowerCase() === cleanAdm)
          );
          if (matchedItem) {
            seenRecordIds.add(rec.id);
            if (rec.siblingGroupId) seenSiblingGroupIds.add(rec.siblingGroupId);
            receiptDiscounts += Number(matchedItem.discountAmount || 0);
            otherCharges += Number(matchedItem.otherAmount || 0);
            receipts.push({
              record: rec,
              studentPaidAmount: Number(
                matchedItem.paidNowAmount ?? matchedItem.netAmount ?? 0
              ),
            });
          }
        }
      });

      receipts.sort((a, b) =>
        (b.record.paymentDate || '').localeCompare(a.record.paymentDate || '')
      );
      const totalPaid = receipts.reduce((sum, r) => sum + r.studentPaidAmount, 0);
      const discount = Math.max(baseDiscount, receiptDiscounts);
      const netPayable = Math.max(0, annualFee + previousDues + otherCharges - discount);
      const pendingBalance = Math.max(0, netPayable - totalPaid);

      // Exam schedules & marks for selected exam (or matching class exam)
      const stuClassLow = (stu.className || '').trim().toLowerCase();
      const targetExamForStudent =
        selectedExam &&
        (selectedExam.className === 'ALL' ||
          selectedExam.className.trim().toLowerCase() === stuClassLow)
          ? selectedExam
          : exams.find(
              (ex) =>
                ex.name === selectedExam?.name &&
                ex.className.trim().toLowerCase() === stuClassLow
            ) || selectedExam;

      const targetExamId = targetExamForStudent?.id || selectedExamId;

      const examSchedules = (academicOps.examSchedules || [])
        .filter((sch) => {
          const sameExam = targetExamId ? sch.examId === targetExamId : true;
          const sameClass =
            !sch.className ||
            sch.className === 'ALL' ||
            sch.className.trim().toLowerCase() === stuClassLow;
          return sameExam && sameClass;
        })
        .sort((a, b) => (a.examDate || '').localeCompare(b.examDate || ''));

      const examMarks = (academicOps.examMarks || []).filter(
        (m) =>
          m.studentId === stuId &&
          (targetExamId ? m.examId === targetExamId : true)
      );

      const totalMaxMarks = examMarks.reduce((s, m) => s + Number(m.maxMarks || 0), 0);
      const totalObtainedMarks = examMarks.reduce(
        (s, m) => s + (m.isAbsent ? 0 : Number(m.obtainedMarks || 0)),
        0
      );
      const examPercentage =
        totalMaxMarks > 0
          ? Math.round((totalObtainedMarks / totalMaxMarks) * 1000) / 10
          : 0;
      const passingPct = Number(targetExamForStudent?.passingPercent || 33);
      const examGrade = totalMaxMarks > 0 ? computeGrade(examPercentage) : '—';
      const examPassed = totalMaxMarks > 0 && examPercentage >= passingPct;

      return {
        student: stu,
        fullName,
        photoUrl,
        mobile10,
        villageName,
        annualFee,
        previousDues,
        discount,
        otherCharges,
        netPayable,
        totalPaid,
        pendingBalance,
        receipts,
        latestReceipt: receipts[0] || null,
        examSchedules,
        examMarks,
        totalMaxMarks,
        totalObtainedMarks,
        examPercentage,
        examGrade,
        examPassed,
      };
    });
  }, [
    studentsData.students,
    studentsData.studentRouteMap,
    studentsData.studentCustomFees,
    studentsData.studentPreviousDues,
    studentsData.studentDiscounts,
    coreDirectory.routeFeeGroups,
    financeData.feeStructures,
    financeData.feeRecords,
    academicOps.examSchedules,
    academicOps.examMarks,
    exams,
    selectedExam,
    selectedExamId,
    mediaCache,
  ]);

  // Filtered students list
  const filteredSnapshots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSnapshots
      .filter((snap) => {
        const s = snap.student;
        if (
          selectedClass !== 'ALL' &&
          (s.className || '').trim().toLowerCase() !== selectedClass.trim().toLowerCase()
        ) {
          return false;
        }
        if (
          selectedSection !== 'ALL' &&
          (s.section || '').trim().toLowerCase() !== selectedSection.trim().toLowerCase()
        ) {
          return false;
        }
        if (
          selectedVillage !== 'ALL' &&
          snap.villageName.trim().toLowerCase() !== selectedVillage.trim().toLowerCase()
        ) {
          return false;
        }
        if (onlyPendingFees && snap.pendingBalance <= 0) return false;
        if (onlyWithReceipts && !snap.latestReceipt) return false;
        if (onlyWithMobile && !snap.mobile10) return false;
        if (q) {
          const hay = [
            snap.fullName,
            s.admissionNo,
            s.rollNo,
            s.fatherName,
            s.guardianPhone,
            s.className,
            snap.villageName,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const clsCmp = (a.student.className || '').localeCompare(b.student.className || '');
        if (clsCmp !== 0) return clsCmp;
        const rollA = parseInt(a.student.rollNo || '9999', 10);
        const rollB = parseInt(b.student.rollNo || '9999', 10);
        if (!Number.isNaN(rollA) && !Number.isNaN(rollB) && rollA !== rollB) {
          return rollA - rollB;
        }
        return a.fullName.localeCompare(b.fullName);
      });
  }, [
    allSnapshots,
    selectedClass,
    selectedSection,
    selectedVillage,
    onlyPendingFees,
    onlyWithReceipts,
    onlyWithMobile,
    searchQuery,
  ]);

  // Selection, Preview & Sent Tracking state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewStudentId, setPreviewStudentId] = useState<string>('');
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [downloadedIds, setDownloadedIds] = useState<Record<string, boolean>>({});

  // Guided Bulk WhatsApp Send Queue state
  const [queueOpen, setQueueOpen] = useState<boolean>(false);
  const [queueIndex, setQueueIndex] = useState<number>(0);

  // Batch Export Progress state
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportStatusText, setExportStatusText] = useState<string>('');
  const [exportProgress, setExportProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const cancelBatchRef = useRef<boolean>(false);

  // Hidden offscreen render target for crisp batch capture
  const [captureStudentId, setCaptureStudentId] = useState<string | null>(null);
  const offscreenCardRef = useRef<HTMLDivElement>(null);
  const previewCardRef = useRef<HTMLDivElement>(null);

  const nativeShareAvailable = useMemo(() => canNativeShareFiles(), []);

  // Ensure preview always shows a valid student from current filter
  useEffect(() => {
    if (
      filteredSnapshots.length > 0 &&
      !filteredSnapshots.some((s) => s.student.id === previewStudentId)
    ) {
      setPreviewStudentId(filteredSnapshots[0].student.id);
    }
  }, [filteredSnapshots, previewStudentId]);

  const selectedSnapshots = useMemo(() => {
    const idSet = new Set(selectedIds);
    return filteredSnapshots.filter((s) => idSet.has(s.student.id));
  }, [filteredSnapshots, selectedIds]);

  const previewSnapshot = useMemo(
    () =>
      filteredSnapshots.find((s) => s.student.id === previewStudentId) ||
      filteredSnapshots[0] ||
      null,
    [filteredSnapshots, previewStudentId]
  );

  const captureSnapshot = useMemo(
    () =>
      captureStudentId
        ? allSnapshots.find((s) => s.student.id === captureStudentId) || null
        : null,
    [allSnapshots, captureStudentId]
  );

  const currentDocMeta = useMemo(
    () => DOC_TYPE_OPTIONS.find((d) => d.id === docType) || DOC_TYPE_OPTIONS[0],
    [docType]
  );

  // Selection helpers
  const toggleSelectOne = (stuId: string) => {
    setSelectedIds((prev) =>
      prev.includes(stuId) ? prev.filter((id) => id !== stuId) : [...prev, stuId]
    );
  };

  const selectAllFiltered = () => {
    setSelectedIds(filteredSnapshots.map((s) => s.student.id));
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const selectNext10Unsent = () => {
    const unsent = filteredSnapshots
      .filter((s) => !sentIds[s.student.id])
      .slice(0, 10)
      .map((s) => s.student.id);
    setSelectedIds(unsent);
  };

  const handleQuickClassPick = (clsName: string) => {
    setSelectedClass(clsName);
    setSelectedSection('ALL');
    if (clsName !== 'ALL') {
      // Auto-select all students in the chosen class for fast bulk workflow
      const classIds = allSnapshots
        .filter(
          (s) =>
            (s.student.className || '').trim().toLowerCase() === clsName.trim().toLowerCase()
        )
        .map((s) => s.student.id);
      setSelectedIds(classIds);
    }
  };

  // Build contextual WhatsApp message for a student & active document type
  const buildStudentWhatsAppMessage = (snap: ComputedStudentSnapshot): string => {
    const s = snap.student;
    const examName = selectedExam?.name || `Annual Examination (${activeSession})`;
    const scheduleText =
      snap.examSchedules.length > 0
        ? snap.examSchedules
            .map(
              (sch, i) =>
                `${i + 1}. *${sch.subject}* — ${formatDateDMY(sch.examDate)} (${sch.startTime} - ${sch.endTime})`
            )
            .join('\n')
        : 'परीक्षा समय-सारणी विद्यालय सूचना पटल के अनुसार रहेगी।';

    const resultSummary =
      snap.examMarks.length > 0
        ? snap.examMarks
            .map(
              (m) =>
                `• ${m.subject}: *${m.isAbsent ? 'Absent' : `${m.obtainedMarks}/${m.maxMarks}`}*`
            )
            .join('\n')
        : 'अंक तालिका संलग्न फ़ाइल (Report Card) में देखें।';

    const vars: Record<string, string | number> = {
      student_name: snap.fullName,
      father_name: s.fatherName || 'अभिभावक',
      class: `${s.className}${s.section ? ` (${s.section})` : ''}`,
      admission_no: s.admissionNo || '—',
      roll_no: s.rollNo || '—',
      village: snap.villageName,
      session: activeSession,
      annual_fee: snap.annualFee.toLocaleString('en-IN'),
      last_dues: snap.previousDues.toLocaleString('en-IN'),
      discount: snap.discount.toLocaleString('en-IN'),
      net_payable: snap.netPayable.toLocaleString('en-IN'),
      paid_fee: snap.totalPaid.toLocaleString('en-IN'),
      pending_fee: snap.pendingBalance.toLocaleString('en-IN'),
      latest_receipt_no: snap.latestReceipt?.record.receiptNo || 'N/A',
      latest_receipt_date: snap.latestReceipt
        ? formatDateDMY(snap.latestReceipt.record.paymentDate)
        : formatDateDMY(todayIso()),
      latest_receipt_amount: (snap.latestReceipt?.studentPaidAmount || 0).toLocaleString('en-IN'),
      exam_name: examName,
      exam_schedule: scheduleText,
      result_summary: resultSummary,
      total_marks: `${snap.totalObtainedMarks} / ${snap.totalMaxMarks}`,
      percentage: `${snap.examPercentage}%`,
      grade: snap.examGrade,
      result_status: snap.totalMaxMarks > 0 ? (snap.examPassed ? 'PASS ✅' : 'NEEDS IMPROVEMENT') : 'DECLARED',
    };

    if (docType === 'ADMIT_CARD') {
      const tpl = WHATSAPP_TEMPLATES.find((t) => t.id === 'admit_card_schedule')?.body || '';
      const base = fillWhatsAppTemplate(tpl, vars);
      return `${base}${customNoteLine ? `\n\n📝 ${customNoteLine}` : ''}\n📎 (संलग्न फ़ाइल: प्रवेश पत्र ${exportFormat})`;
    }
    if (docType === 'FEE_RECEIPT') {
      const tpl = WHATSAPP_TEMPLATES.find((t) => t.id === 'fee_paid_receipt')?.body || '';
      const base = fillWhatsAppTemplate(tpl, vars);
      return `${base}${customNoteLine ? `\n\n📝 ${customNoteLine}` : ''}\n📎 (संलग्न फ़ाइल: फीस रसीद ${exportFormat})`;
    }
    if (docType === 'FEE_DEMAND') {
      const tpl = WHATSAPP_TEMPLATES.find((t) => t.id === 'fee_demand_notice')?.body || '';
      const base = fillWhatsAppTemplate(tpl, vars);
      return `${base}\n📅 अंतिम तिथि (Due Date): *${formatDateDMY(demandDueDate)}*${customNoteLine ? `\n📝 ${customNoteLine}` : ''}\n📎 (संलग्न फ़ाइल: फीस बकाया मांग-पत्र ${exportFormat})`;
    }
    if (docType === 'REPORT_CARD') {
      const tpl = WHATSAPP_TEMPLATES.find((t) => t.id === 'exam_result_report_card')?.body || '';
      const base = fillWhatsAppTemplate(tpl, vars);
      return `${base}${customNoteLine ? `\n\n📝 ${customNoteLine}` : ''}\n📎 (संलग्न फ़ाइल: प्रगति पत्रक / Report Card ${exportFormat})`;
    }
    return (
      `🪪 *छात्र डिजिटल परिचय-पत्र (STUDENT ID CARD)*\n` +
      `🏫 *${settings.schoolName}*\n\n` +
      `प्रिय अभिभावक *${s.fatherName || 'जी'}*,\n` +
      `आपके पाल्य *${snap.fullName}* (कक्षा: *${s.className}*, रोल नं.: *${s.rollNo || '—'}*, प्रवेश क्र.: *${s.admissionNo}*) का आधिकारिक छात्र परिचय पत्र संलग्न है।` +
      `${customNoteLine ? `\n\n📝 ${customNoteLine}` : ''}`
    );
  };

  const getStudentFileBaseName = (snap: ComputedStudentSnapshot): string => {
    return sanitizeFileName(
      `${currentDocMeta.shortPrefix}_${snap.student.className}_${snap.student.rollNo || snap.student.admissionNo}_${snap.fullName}`
    );
  };

  // Capture a specific student's document using the offscreen slot cleanly
  const renderAndCaptureStudentNode = async (
    studentId: string
  ): Promise<HTMLElement | null> => {
    setCaptureStudentId(studentId);
    await waitAnimationFrames(3);
    const node = offscreenCardRef.current;
    if (!node) return null;
    await waitImagesReady(node);
    await waitAnimationFrames(2);
    return node;
  };

  // 1. Export single student's JPEG or PDF immediately
  const handleSingleDownload = async (
    snap: ComputedStudentSnapshot,
    formatOverride?: BulkExportFormat
  ) => {
    if (isExporting) return;
    const fmt = formatOverride || exportFormat;
    setIsExporting(true);
    setExportStatusText(
      lang === 'hi'
        ? `${snap.fullName} का ${fmt} तैयार हो रहा है...`
        : `Generating ${fmt} for ${snap.fullName}...`
    );
    try {
      const node = await renderAndCaptureStudentNode(snap.student.id);
      if (!node) throw new Error('Render container unavailable');
      const baseName = getStudentFileBaseName(snap);
      const targetWidth = docType === 'ID_CARD' ? 680 : 880;
      const orientation = docType === 'ADMIT_CARD' || docType === 'ID_CARD' ? 'LANDSCAPE' : 'PORTRAIT';

      if (fmt === 'JPEG') {
        const res = await exportNodeToJpegFile(node, baseName, targetWidth);
        downloadBlobFile(res.blob, res.fileName);
        showPrintStatusBanner(`✅ JPEG डाउनलोड हो गया: ${res.fileName}`, 'success', 3500);
      } else {
        const res = await exportNodeToPdfFile(node, baseName, orientation, targetWidth);
        downloadBlobFile(res.blob, res.fileName);
        showPrintStatusBanner(`✅ PDF डाउनलोड हो गया: ${res.fileName}`, 'success', 3500);
      }
      setDownloadedIds((prev) => ({ ...prev, [snap.student.id]: true }));
    } catch {
      showPrintStatusBanner(
        lang === 'hi'
          ? 'फ़ाइल तैयार करने में त्रुटि आई, कृपया पुनः प्रयास करें।'
          : 'Failed to generate document file. Please retry.',
        'info',
        4000
      );
    } finally {
      setCaptureStudentId(null);
      setIsExporting(false);
      setExportStatusText('');
    }
  };

  // 2. Native Share with ACTUAL attached JPEG/PDF File (works directly to WhatsApp on mobile/supported browsers!)
  const handleSingleNativeShare = async (
    snap: ComputedStudentSnapshot,
    formatOverride?: BulkExportFormat
  ) => {
    if (isExporting) return;
    const fmt = formatOverride || exportFormat;
    setIsExporting(true);
    setExportStatusText(
      lang === 'hi'
        ? `${snap.fullName} के लिए ${fmt} फ़ाइल शेयर तैयार हो रही है...`
        : `Preparing ${fmt} file share for ${snap.fullName}...`
    );
    try {
      const node = await renderAndCaptureStudentNode(snap.student.id);
      if (!node) throw new Error('Render container unavailable');
      const baseName = getStudentFileBaseName(snap);
      const targetWidth = docType === 'ID_CARD' ? 680 : 880;
      const orientation = docType === 'ADMIT_CARD' || docType === 'ID_CARD' ? 'LANDSCAPE' : 'PORTRAIT';

      const generated =
        fmt === 'JPEG'
          ? await exportNodeToJpegFile(node, baseName, targetWidth)
          : await exportNodeToPdfFile(node, baseName, orientation, targetWidth);

      const message = buildStudentWhatsAppMessage(snap);
      const shareResult = await shareFileViaNativeSheet(
        generated.file,
        `${currentDocMeta.labelEn} - ${snap.fullName}`,
        message
      );

      if (shareResult === 'shared') {
        setSentIds((prev) => ({ ...prev, [snap.student.id]: true }));
        setDownloadedIds((prev) => ({ ...prev, [snap.student.id]: true }));
        showPrintStatusBanner(
          `✅ ${snap.fullName} की ${fmt} फ़ाइल सफलतापूर्वक शेयर की गई!`,
          'success',
          3500
        );
      } else if (shareResult === 'unsupported') {
        // Fallback: save file to device so user can drop it into WhatsApp chat cleanly
        downloadBlobFile(generated.blob, generated.fileName);
        setDownloadedIds((prev) => ({ ...prev, [snap.student.id]: true }));
        showPrintStatusBanner(
          `📥 ${generated.fileName} सेव हो गई है — अब WhatsApp बटन दबाकर फ़ाइल अटैच कर दें।`,
          'info',
          5000
        );
      }
    } catch {
      showPrintStatusBanner('फ़ाइल शेयर करने में समस्या आई।', 'info', 3500);
    } finally {
      setCaptureStudentId(null);
      setIsExporting(false);
      setExportStatusText('');
    }
  };

  // 3. Bulk Export: ONE Combined Multi-Page PDF for all selected students
  const handleBulkCombinedPdf = async () => {
    if (isExporting || selectedSnapshots.length === 0) return;
    cancelBatchRef.current = false;
    setIsExporting(true);
    setExportProgress({ done: 0, total: selectedSnapshots.length });

    const captures: Array<{ dataUrl: string; width: number; height: number }> = [];
    const targetWidth = docType === 'ID_CARD' ? 680 : 880;
    const orientation = docType === 'ADMIT_CARD' || docType === 'ID_CARD' ? 'LANDSCAPE' : 'PORTRAIT';

    try {
      for (let i = 0; i < selectedSnapshots.length; i += 1) {
        if (cancelBatchRef.current) break;
        const snap = selectedSnapshots[i];
        setExportStatusText(
          `PDF पेज तैयार हो रहा है (${i + 1}/${selectedSnapshots.length}): ${snap.fullName}`
        );
        const node = await renderAndCaptureStudentNode(snap.student.id);
        if (node) {
          const cap = await captureElementToJpegData(node, targetWidth);
          captures.push(cap);
        }
        setExportProgress({ done: i + 1, total: selectedSnapshots.length });
      }

      if (captures.length > 0 && !cancelBatchRef.current) {
        const classLabel = selectedClass === 'ALL' ? 'All_Classes' : selectedClass;
        const combinedName = `${currentDocMeta.shortPrefix}_Bulk_${classLabel}_${captures.length}_Students`;
        const pdfResult = createCombinedPdfFromJpegs(captures, combinedName, orientation);
        downloadBlobFile(pdfResult.blob, pdfResult.fileName);
        showPrintStatusBanner(
          `✅ ${captures.length} छात्रों की 1 Combined PDF डाउनलोड हो गई: ${pdfResult.fileName}`,
          'success',
          5000
        );
      } else if (cancelBatchRef.current) {
        showPrintStatusBanner('बल्क PDF प्रक्रिया रद्द कर दी गई।', 'info', 3000);
      }
    } catch {
      showPrintStatusBanner('बल्क PDF तैयार करने में त्रुटि आई।', 'info', 4000);
    } finally {
      setCaptureStudentId(null);
      setIsExporting(false);
      setExportStatusText('');
      setExportProgress({ done: 0, total: 0 });
    }
  };

  // 4. Bulk Export: Individual Named JPEG or PDF per selected student
  const handleBulkIndividualDownload = async (formatOverride?: BulkExportFormat) => {
    if (isExporting || selectedSnapshots.length === 0) return;
    const fmt = formatOverride || exportFormat;
    cancelBatchRef.current = false;
    setIsExporting(true);
    setExportProgress({ done: 0, total: selectedSnapshots.length });

    const targetWidth = docType === 'ID_CARD' ? 680 : 880;
    const orientation = docType === 'ADMIT_CARD' || docType === 'ID_CARD' ? 'LANDSCAPE' : 'PORTRAIT';
    let completed = 0;

    try {
      for (let i = 0; i < selectedSnapshots.length; i += 1) {
        if (cancelBatchRef.current) break;
        const snap = selectedSnapshots[i];
        setExportStatusText(
          `${fmt} डाउनलोड (${i + 1}/${selectedSnapshots.length}): ${snap.fullName}`
        );
        const node = await renderAndCaptureStudentNode(snap.student.id);
        if (node) {
          const baseName = getStudentFileBaseName(snap);
          if (fmt === 'JPEG') {
            const res = await exportNodeToJpegFile(node, baseName, targetWidth);
            downloadBlobFile(res.blob, res.fileName);
          } else {
            const res = await exportNodeToPdfFile(node, baseName, orientation, targetWidth);
            downloadBlobFile(res.blob, res.fileName);
          }
          completed += 1;
          setDownloadedIds((prev) => ({ ...prev, [snap.student.id]: true }));
        }
        setExportProgress({ done: i + 1, total: selectedSnapshots.length });
        // Short pacing pause so Chrome/Edge/Mobile browsers don't throttle sequential file saves
        await new Promise((r) => setTimeout(r, 340));
      }

      if (!cancelBatchRef.current) {
        showPrintStatusBanner(
          `✅ ${completed} छात्रों की अलग-अलग ${fmt} फ़ाइलें डाउनलोड हो गईं!`,
          'success',
          5000
        );
      } else {
        showPrintStatusBanner(
          `${completed} फ़ाइलें डाउनलोड होने के बाद प्रक्रिया रोकी गई।`,
          'info',
          3500
        );
      }
    } catch {
      showPrintStatusBanner('बल्क डाउनलोड में समस्या आई।', 'info', 4000);
    } finally {
      setCaptureStudentId(null);
      setIsExporting(false);
      setExportStatusText('');
      setExportProgress({ done: 0, total: 0 });
    }
  };

  // Start Guided Bulk WhatsApp Send Queue
  const handleOpenSendQueue = () => {
    if (selectedSnapshots.length === 0) return;
    setQueueIndex(0);
    setQueueOpen(true);
    setPreviewStudentId(selectedSnapshots[0].student.id);
  };

  const activeQueueSnap =
    queueOpen && selectedSnapshots.length > 0
      ? selectedSnapshots[Math.min(queueIndex, selectedSnapshots.length - 1)]
      : null;

  const handleQueueMarkSentAndNext = () => {
    if (!activeQueueSnap) return;
    setSentIds((prev) => ({ ...prev, [activeQueueSnap.student.id]: true }));
    if (queueIndex + 1 < selectedSnapshots.length) {
      const nextIdx = queueIndex + 1;
      setQueueIndex(nextIdx);
      setPreviewStudentId(selectedSnapshots[nextIdx].student.id);
    } else {
      showPrintStatusBanner(
        `🎉 सभी ${selectedSnapshots.length} चयनित छात्रों को डॉक्यूमेंट भेजे जा चुके हैं!`,
        'success',
        5000
      );
      setQueueOpen(false);
    }
  };

  // Official Document Card Renderer (zero logo clipping, crisp borders, bilingual Hindi+English)
  const renderOfficialDocument = (snap: ComputedStudentSnapshot) => {
    const s = snap.student;
    const schoolAddr = `${settings.address || 'Nagora, Tehsil Badnawar'}, Dist. ${
      settings.district || 'Dhar'
    } (${settings.state || 'M.P.'}) - ${settings.pinCode || '454001'}`;
    const examTitle = selectedExam?.name || `Half Yearly / Annual Examination (${activeSession})`;

    const renderSchoolHeader = (badgeText: string, badgeGradient: string) => (
      <div className="relative pb-3 mb-3 border-b-2 border-[#0B1D51]/20">
        <div className="flex items-center justify-between gap-3">
          <div className="w-16 h-16 shrink-0 rounded-full border-2 border-amber-400 bg-white p-1 flex items-center justify-center shadow-sm">
            <img
              src={schoolLogo}
              alt="School Crest"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex-1 text-center px-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-rose-700">
              {settings.affiliationBoard || 'M.P. Board Recognized English & Hindi Medium School'}
            </p>
            <h2 className="text-xl font-black tracking-tight text-[#0B1D51] leading-tight uppercase">
              {settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
            </h2>
            <p className="text-[11px] font-semibold text-slate-700 mt-0.5">{schoolAddr}</p>
            <p className="text-[10px] font-bold text-slate-600">
              {settings.phone ? `Mob: ${settings.phone}` : ''}
              {settings.uDiseCode ? `  •  UDISE: ${settings.uDiseCode}` : ''}
              {`  •  Session: ${activeSession}`}
            </p>
          </div>
          <div className="w-16 h-16 shrink-0 flex flex-col items-center justify-center border border-slate-200 rounded-lg bg-white p-1">
            <QRCodeSVG
              value={`MMPS|${docType}|${s.admissionNo}|${snap.fullName}|${s.className}|${activeSession}`}
              size={48}
              level="M"
            />
            <span className="text-[7px] font-extrabold text-[#0B1D51] mt-0.5 tracking-wider">
              VERIFIED
            </span>
          </div>
        </div>
        <div className="mt-2.5 flex justify-center">
          <div
            className={`inline-flex items-center px-5 py-1 rounded-full bg-gradient-to-r ${badgeGradient} text-white text-xs font-black tracking-wide shadow-sm`}
          >
            {badgeText}
          </div>
        </div>
      </div>
    );

    const renderWatermark = () => (
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden">
        <img
          src={schoolLogo}
          alt=""
          className="w-60 h-60 object-contain opacity-[0.06]"
        />
      </div>
    );

    const renderFooterSignatures = (
      leftLabel: string,
      rightLabel: string,
      hideDigitalSealAndSign = false
    ) => (
      <div className="mt-4 pt-3 border-t border-slate-200 flex items-end justify-between gap-4 text-[11px]">
        <div className="text-center min-w-[140px]">
          <div className="h-10 flex items-end justify-center">
            <span className="text-[10px] text-slate-400 font-semibold">
              Date: {formatDateDMY(todayIso())}
            </span>
          </div>
          <div className="border-t border-slate-500 pt-1 font-extrabold text-slate-700">
            {leftLabel}
          </div>
        </div>
        <div className="text-center min-w-[170px]">
          <div className="h-10 flex items-center justify-center gap-2">
            {!hideDigitalSealAndSign && principalSealUrl ? (
              <img
                src={principalSealUrl}
                alt="School Seal"
                className="h-10 w-10 object-contain"
              />
            ) : null}
            {!hideDigitalSealAndSign && principalSignatureUrl ? (
              <img
                src={principalSignatureUrl}
                alt="Principal Sign"
                className="h-9 max-w-[110px] object-contain"
              />
            ) : null}
          </div>
          <div className="border-t border-slate-600 pt-1 font-extrabold text-[#0B1D51]">
            {rightLabel}
          </div>
        </div>
      </div>
    );

    // 1. ADMIT CARD
    if (docType === 'ADMIT_CARD') {
      return (
        <div className="relative bg-white border-[3px] border-[#0B1D51] rounded-xl p-4 text-slate-900 overflow-hidden shadow-sm">
          {renderWatermark()}
          <div className="relative z-10">
            {renderSchoolHeader(
              `प्रवेश-पत्र / ADMIT CARD • ${examTitle}`,
              'from-[#D90429] via-[#7C2D12] to-[#0B1D51]'
            )}

            {/* Candidate Info Box */}
            <div className="grid grid-cols-12 gap-3 items-center bg-slate-50/90 border border-slate-200 rounded-xl p-3 mb-3">
              <div className="col-span-10 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                <div className="col-span-2 flex items-center justify-between bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1">
                  <span className="font-bold text-slate-600">CANDIDATE (विद्यार्थी):</span>
                  <span className="text-sm font-black text-[#0B1D51] uppercase">
                    {snap.fullName}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Father (पिता): </span>
                  <span className="font-extrabold text-slate-900 uppercase">
                    {s.fatherName || '—'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Roll No. (रोल नं.): </span>
                  <span className="font-black text-rose-700 text-sm">
                    {s.rollNo || s.admissionNo}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Mother (माता): </span>
                  <span className="font-extrabold text-slate-900 uppercase">
                    {s.motherName || '—'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Class (कक्षा): </span>
                  <span className="font-extrabold text-[#0B1D51]">
                    {s.className} {s.section ? `(${s.section})` : ''}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Adm No.: </span>
                  <span className="font-bold text-slate-900">{s.admissionNo || '—'}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">DOB (जन्म तिथि): </span>
                  <span className="font-bold text-slate-900">
                    {s.dob ? formatDateDMY(s.dob) : '—'}
                  </span>
                </div>
              </div>

              <div className="col-span-2 flex flex-col items-center">
                <div className="w-20 h-24 rounded-lg border-2 border-rose-700 bg-white overflow-hidden flex items-center justify-center">
                  {snap.photoUrl ? (
                    <img
                      src={snap.photoUrl}
                      alt={snap.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-bold text-slate-400">Photo</span>
                  )}
                </div>
              </div>
            </div>

            {/* Examination Time-Table */}
            <div className="mb-2">
              <div className="text-center mb-1.5">
                <span className="inline-block px-4 py-0.5 rounded-md bg-[#0B1D51] text-white text-[11px] font-extrabold tracking-wide">
                  परीक्षा समय-सारणी / EXAMINATION TIME-TABLE
                </span>
              </div>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white">
                    <th className="border border-slate-400 px-2 py-1.5 text-center w-10">S.No</th>
                    <th className="border border-slate-400 px-2.5 py-1.5 text-left">
                      Subject (विषय)
                    </th>
                    <th className="border border-slate-400 px-2 py-1.5 text-center">
                      Exam Date (दिनांक)
                    </th>
                    <th className="border border-slate-400 px-2 py-1.5 text-center">
                      Day (वार)
                    </th>
                    <th className="border border-slate-400 px-2 py-1.5 text-center">
                      Timing (समय)
                    </th>
                    <th className="border border-slate-400 px-2 py-1.5 text-center w-24">
                      Invigilator Sign
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {snap.examSchedules.length > 0 ? (
                    snap.examSchedules.map((sch, idx) => (
                      <tr key={sch.id || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-extrabold text-slate-900">
                          {sch.subject}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-extrabold text-rose-700">
                          {formatDateDMY(sch.examDate)}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                          {getDayNameHindi(sch.examDate, sch.dayName)}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-bold text-slate-800">
                          {sch.startTime} - {sch.endTime}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center" />
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="border border-slate-300 px-3 py-4 text-center text-slate-500 font-semibold"
                      >
                        इस परीक्षा/कक्षा के लिए समय-सारणी परीक्षा मॉड्यूल से जोड़ी जाएगी।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-2.5 px-3 py-1.5 bg-amber-50 border border-amber-300 rounded-lg text-[10px] font-bold text-amber-950">
              निर्देश: यह प्रवेश पत्र प्रतिदिन परीक्षा कक्ष में साथ लाना अनिवार्य है। परीक्षा समय से 15 मिनट पूर्व उपस्थित हों।
              {customNoteLine ? ` • ${customNoteLine}` : ''}
            </div>

            {renderFooterSignatures(
              'Class Teacher / Exam Controller',
              'Principal Signature & Seal',
              true
            )}
          </div>
        </div>
      );
    }

    // 2. PAID FEES RECEIPT
    if (docType === 'FEE_RECEIPT') {
      const latest = snap.latestReceipt;
      return (
        <div className="relative bg-white border-[3px] border-emerald-800 rounded-xl p-5 text-slate-900 overflow-hidden shadow-sm">
          {renderWatermark()}
          <div className="relative z-10">
            {renderSchoolHeader(
              'आधिकारिक शुल्क जमा रसीद / OFFICIAL FEE RECEIPT',
              'from-emerald-700 to-teal-700'
            )}

            <div className="grid grid-cols-2 gap-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-xs mb-3">
              <div>
                <span className="font-bold text-slate-500">Receipt No. (रसीद क्र.): </span>
                <span className="font-black text-emerald-900">
                  {latest?.record.receiptNo || 'SESSION-SUMMARY'}
                </span>
              </div>
              <div className="text-right">
                <span className="font-bold text-slate-500">Date (दिनांक): </span>
                <span className="font-extrabold text-slate-900">
                  {latest ? formatDateDMY(latest.record.paymentDate) : formatDateDMY(todayIso())}
                </span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Student (विद्यार्थी): </span>
                <span className="font-black text-[#0B1D51] uppercase">{snap.fullName}</span>
              </div>
              <div className="text-right">
                <span className="font-bold text-slate-500">Class (कक्षा): </span>
                <span className="font-extrabold text-slate-900">
                  {s.className} {s.section ? `(${s.section})` : ''}
                </span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Father (पिता): </span>
                <span className="font-bold text-slate-900 uppercase">
                  {s.fatherName || '—'}
                </span>
              </div>
              <div className="text-right">
                <span className="font-bold text-slate-500">Adm No. / Village: </span>
                <span className="font-bold text-slate-900">
                  {s.admissionNo} • {snap.villageName}
                </span>
              </div>
            </div>

            {latest ? (
              <div className="mb-3">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-emerald-800 text-white">
                      <th className="border border-emerald-900 px-3 py-1.5 text-left">
                        Fee Particulars (शुल्क विवरण)
                      </th>
                      <th className="border border-emerald-900 px-3 py-1.5 text-center w-32">
                        Mode (माध्यम)
                      </th>
                      <th className="border border-emerald-900 px-3 py-1.5 text-right w-36">
                        Amount (राशि ₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-white">
                      <td className="border border-slate-300 px-3 py-2 font-bold text-slate-900">
                        {latest.record.feeType || 'School Tuition & Transport Fee'}
                        {latest.record.installmentLabel
                          ? ` (${latest.record.installmentLabel})`
                          : ''}
                        {latest.record.remarks ? (
                          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                            Note: {latest.record.remarks}
                          </div>
                        ) : null}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-center font-extrabold text-emerald-800">
                        {latest.record.paymentMode || 'CASH'}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-black text-base text-emerald-800">
                        {formatCurrency(latest.studentPaidAmount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mb-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 text-center">
                इस सत्र में अभी तक कोई फीस रसीद दर्ज नहीं है — नीचे कुल शुल्क खाता सारांश दिया गया है।
              </div>
            )}

            {/* Session Account Summary Box */}
            <div className="grid grid-cols-4 gap-2 mb-3">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-center">
                <div className="text-[10px] font-bold text-slate-500">Net Payable (कुल देय)</div>
                <div className="text-sm font-black text-slate-900 mt-0.5">
                  {formatCurrency(snap.netPayable)}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-center">
                <div className="text-[10px] font-bold text-indigo-700">Discount (छूट)</div>
                <div className="text-sm font-black text-indigo-900 mt-0.5">
                  {formatCurrency(snap.discount)}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-center">
                <div className="text-[10px] font-bold text-emerald-700">Total Paid (कुल जमा)</div>
                <div className="text-sm font-black text-emerald-800 mt-0.5">
                  {formatCurrency(snap.totalPaid)}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-300 text-center">
                <div className="text-[10px] font-bold text-rose-700">Balance Due (बकाया)</div>
                <div className="text-sm font-black text-rose-700 mt-0.5">
                  {formatCurrency(snap.pendingBalance)}
                </div>
              </div>
            </div>

            {snap.receipts.length > 1 && (
              <div className="mb-2">
                <div className="text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                  सत्र {activeSession} की सभी रसीदें ({snap.receipts.length}):
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  {snap.receipts.slice(0, 6).map((r) => (
                    <div
                      key={r.record.id}
                      className="flex items-center justify-between px-2 py-1 bg-slate-50 border border-slate-200 rounded"
                    >
                      <span className="font-bold text-slate-700">
                        {r.record.receiptNo} ({formatDateDMY(r.record.paymentDate)})
                      </span>
                      <span className="font-black text-emerald-700">
                        {formatCurrency(r.studentPaidAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-[10px] font-bold text-slate-600 text-center mt-2">
              समय पर शुल्क जमा करने के लिए धन्यवाद! यह कंप्यूटर जनित आधिकारिक रसीद है।
              {customNoteLine ? ` • ${customNoteLine}` : ''}
            </div>

            {renderFooterSignatures('Accountant / Cashier', 'Principal Signature & Seal')}
          </div>
        </div>
      );
    }

    // 3. FEE DEMAND RECEIPT / DUES NOTICE
    if (docType === 'FEE_DEMAND') {
      return (
        <div className="relative bg-white border-[3px] border-rose-800 rounded-xl p-5 text-slate-900 overflow-hidden shadow-sm">
          {renderWatermark()}
          <div className="relative z-10">
            {renderSchoolHeader(
              'फीस बकाया मांग-पत्र / OFFICIAL FEE DEMAND SLIP',
              'from-rose-700 to-red-700'
            )}

            <div className="grid grid-cols-2 gap-2.5 bg-rose-50/70 border border-rose-200 rounded-xl p-3 text-xs mb-3">
              <div>
                <span className="font-bold text-slate-500">Student (विद्यार्थी): </span>
                <span className="font-black text-[#0B1D51] uppercase">{snap.fullName}</span>
              </div>
              <div className="text-right">
                <span className="font-bold text-slate-500">Issue Date (दिनांक): </span>
                <span className="font-extrabold text-slate-900">{formatDateDMY(todayIso())}</span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Father (पिता): </span>
                <span className="font-extrabold text-slate-900 uppercase">
                  {s.fatherName || '—'}
                </span>
              </div>
              <div className="text-right">
                <span className="font-bold text-slate-500">Class (कक्षा): </span>
                <span className="font-extrabold text-slate-900">
                  {s.className} {s.section ? `(${s.section})` : ''}
                </span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Adm No. / Roll: </span>
                <span className="font-bold text-slate-900">
                  {s.admissionNo || '—'} / {s.rollNo || '—'}
                </span>
              </div>
              <div className="text-right">
                <span className="font-bold text-slate-500">Village / Mobile: </span>
                <span className="font-bold text-slate-900">
                  {snap.villageName} • {snap.mobile10 || s.guardianPhone || '—'}
                </span>
              </div>
            </div>

            <table className="w-full border-collapse text-xs mb-3">
              <thead>
                <tr className="bg-[#0B1D51] text-white">
                  <th className="border border-slate-400 px-3 py-1.5 text-left">
                    Fee Head Description (शुल्क मद विवरण)
                  </th>
                  <th className="border border-slate-400 px-3 py-1.5 text-right w-40">
                    Amount (राशि ₹)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="bg-white">
                  <td className="border border-slate-300 px-3 py-1.5 font-bold">
                    1. निर्धारित वार्षिक कक्षा एवं परिवहन शुल्क (Annual Class + Village Category Fee)
                  </td>
                  <td className="border border-slate-300 px-3 py-1.5 text-right font-extrabold">
                    {formatCurrency(snap.annualFee)}
                  </td>
                </tr>
                <tr className="bg-amber-50/70">
                  <td className="border border-slate-300 px-3 py-1.5 font-bold text-amber-950">
                    2. पिछला शेष बकाया (Old / Previous Session Dues)
                  </td>
                  <td className="border border-slate-300 px-3 py-1.5 text-right font-extrabold text-amber-900">
                    {formatCurrency(snap.previousDues)}
                  </td>
                </tr>
                {snap.otherCharges > 0 && (
                  <tr className="bg-white">
                    <td className="border border-slate-300 px-3 py-1.5 font-bold">
                      3. अन्य शुल्क (Other / Exam / Misc. Charges)
                    </td>
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-extrabold">
                      {formatCurrency(snap.otherCharges)}
                    </td>
                  </tr>
                )}
                <tr className="bg-white">
                  <td className="border border-slate-300 px-3 py-1.5 font-bold text-indigo-800">
                    कम: छात्रवृत्ति / छूट (Less: Fee Discount / Concession)
                  </td>
                  <td className="border border-slate-300 px-3 py-1.5 text-right font-extrabold text-indigo-800">
                    - {formatCurrency(snap.discount)}
                  </td>
                </tr>
                <tr className="bg-slate-100 font-black">
                  <td className="border border-slate-300 px-3 py-1.5">
                    कुल देय राशि (Total Net Payable)
                  </td>
                  <td className="border border-slate-300 px-3 py-1.5 text-right">
                    {formatCurrency(snap.netPayable)}
                  </td>
                </tr>
                <tr className="bg-emerald-50 text-emerald-900">
                  <td className="border border-slate-300 px-3 py-1.5 font-bold">
                    अब तक जमा की गई राशि (Less: Total Paid Till Date)
                  </td>
                  <td className="border border-slate-300 px-3 py-1.5 text-right font-black">
                    - {formatCurrency(snap.totalPaid)}
                  </td>
                </tr>
                <tr className="bg-rose-100 text-rose-950">
                  <td className="border border-rose-400 px-3 py-2 font-black text-sm">
                    ⚠️ शेष बकाया देय राशि (TOTAL PENDING BALANCE DUE)
                  </td>
                  <td className="border border-rose-400 px-3 py-2 text-right font-black text-base text-rose-800">
                    {formatCurrency(snap.pendingBalance)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-xs font-bold text-amber-950 flex items-center justify-between gap-2">
              <span>
                कृपया दिनांक <strong className="text-rose-800">{formatDateDMY(demandDueDate)}</strong> तक बकाया शुल्क विद्यालय कार्यालय में जमा कर रसीद अवश्य प्राप्त करें।
                {customNoteLine ? ` (${customNoteLine})` : ''}
              </span>
            </div>

            {renderFooterSignatures('Accountant / Fee Clerk', 'Principal Signature & Seal')}
          </div>
        </div>
      );
    }

    // 4. REPORT CARD / MARKSHEET
    if (docType === 'REPORT_CARD') {
      return (
        <div className="relative bg-white border-[3px] border-amber-600 rounded-xl p-5 text-slate-900 overflow-hidden shadow-sm">
          {renderWatermark()}
          <div className="relative z-10">
            {renderSchoolHeader(
              `प्रगति पत्रक / REPORT CARD • ${examTitle}`,
              'from-amber-600 via-orange-600 to-rose-700'
            )}

            <div className="grid grid-cols-12 gap-3 items-center bg-amber-50/70 border border-amber-200 rounded-xl p-3 mb-3 text-xs">
              <div className="col-span-10 grid grid-cols-2 gap-x-4 gap-y-1">
                <div>
                  <span className="font-bold text-slate-500">Student (विद्यार्थी): </span>
                  <span className="font-black text-[#0B1D51] uppercase text-sm">
                    {snap.fullName}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Roll No. (रोल नं.): </span>
                  <span className="font-black text-rose-700">{s.rollNo || s.admissionNo}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Father (पिता): </span>
                  <span className="font-bold uppercase">{s.fatherName || '—'}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Class (कक्षा): </span>
                  <span className="font-extrabold text-[#0B1D51]">
                    {s.className} {s.section ? `(${s.section})` : ''}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Mother (माता): </span>
                  <span className="font-bold uppercase">{s.motherName || '—'}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Adm No. / DOB: </span>
                  <span className="font-bold">
                    {s.admissionNo} • {s.dob ? formatDateDMY(s.dob) : '—'}
                  </span>
                </div>
              </div>
              <div className="col-span-2 flex justify-center">
                <div className="w-16 h-20 rounded-lg border-2 border-amber-600 bg-white overflow-hidden flex items-center justify-center">
                  {snap.photoUrl ? (
                    <img
                      src={snap.photoUrl}
                      alt={snap.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[9px] font-bold text-slate-400">Photo</span>
                  )}
                </div>
              </div>
            </div>

            <table className="w-full border-collapse text-xs mb-3">
              <thead>
                <tr className="bg-[#0B1D51] text-white">
                  <th className="border border-slate-400 px-2 py-1.5 text-center w-10">S.No</th>
                  <th className="border border-slate-400 px-3 py-1.5 text-left">Subject (विषय)</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center w-24">
                    Max Marks
                  </th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center w-28">
                    Obtained
                  </th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center w-20">Grade</th>
                </tr>
              </thead>
              <tbody>
                {snap.examMarks.length > 0 ? (
                  snap.examMarks.map((m, idx) => {
                    const pct =
                      m.maxMarks > 0 && !m.isAbsent ? (m.obtainedMarks / m.maxMarks) * 100 : 0;
                    const grd = m.isAbsent ? 'AB' : m.grade || computeGrade(pct);
                    return (
                      <tr key={m.id || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 font-extrabold text-slate-900">
                          {m.subject}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                          {m.maxMarks}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-black text-[#0B1D51]">
                          {m.isAbsent ? 'ABSENT' : m.obtainedMarks}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-extrabold text-amber-800">
                          {grd}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="border border-slate-300 px-3 py-5 text-center text-slate-500 font-semibold"
                    >
                      इस परीक्षा के अंक अभी प्रविष्ट नहीं हुए हैं (Marks pending in Examination Module)।
                    </td>
                  </tr>
                )}
              </tbody>
              {snap.examMarks.length > 0 && (
                <tfoot>
                  <tr className="bg-amber-100 font-black text-slate-900">
                    <td colSpan={2} className="border border-amber-400 px-3 py-1.5 text-right">
                      GRAND TOTAL (महायोग)
                    </td>
                    <td className="border border-amber-400 px-2 py-1.5 text-center">
                      {snap.totalMaxMarks}
                    </td>
                    <td className="border border-amber-400 px-2 py-1.5 text-center text-sm text-[#0B1D51]">
                      {snap.totalObtainedMarks}
                    </td>
                    <td className="border border-amber-400 px-2 py-1.5 text-center text-amber-900">
                      {snap.examGrade}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>

            <div className="grid grid-cols-3 gap-2.5 mb-2">
              <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-center">
                <div className="text-[10px] font-bold text-indigo-700">Percentage (प्रतिशत)</div>
                <div className="text-base font-black text-[#0B1D51]">
                  {snap.totalMaxMarks > 0 ? `${snap.examPercentage}%` : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-center">
                <div className="text-[10px] font-bold text-amber-800">Overall Grade (श्रेणी)</div>
                <div className="text-base font-black text-amber-900">{snap.examGrade}</div>
              </div>
              <div
                className={`p-2.5 rounded-lg border text-center ${
                  snap.examPassed
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-slate-50 border-slate-300 text-slate-700'
                }`}
              >
                <div className="text-[10px] font-bold">Result Status (परिणाम)</div>
                <div className="text-base font-black">
                  {snap.totalMaxMarks > 0 ? (snap.examPassed ? 'PASS ✅' : 'PROMOTED / RE-TEST') : 'PENDING'}
                </div>
              </div>
            </div>

            {customNoteLine && (
              <div className="text-[11px] font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 mb-1">
                Remarks: {customNoteLine}
              </div>
            )}

            {renderFooterSignatures('Class Teacher Signature', 'Principal Signature & Seal', true)}
          </div>
        </div>
      );
    }

    // 5. STUDENT QR ID CARD
    return (
      <div className="relative bg-white border-[3px] border-[#0B1D51] rounded-2xl overflow-hidden shadow-md max-w-[640px] mx-auto">
        <div className="bg-gradient-to-r from-[#0B1D51] via-[#1E3A8A] to-[#D90429] text-white px-4 py-3 flex items-center gap-3">
          <div className="w-12 h-12 shrink-0 rounded-full bg-white p-1 border-2 border-amber-300 flex items-center justify-center">
            <img src={schoolLogo} alt="Logo" className="w-full h-full object-contain" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-black tracking-wide uppercase leading-tight">
              {settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
            </h3>
            <p className="text-[10px] text-amber-200 font-semibold truncate">{schoolAddr}</p>
            <p className="text-[9px] text-white/90 font-bold">
              STUDENT IDENTITY CARD • SESSION {activeSession}
            </p>
          </div>
        </div>

        <div className="relative p-4 flex items-center gap-4">
          {renderWatermark()}
          <div className="relative z-10 w-24 h-28 shrink-0 rounded-xl border-2 border-[#0B1D51] bg-slate-50 overflow-hidden flex items-center justify-center">
            {snap.photoUrl ? (
              <img
                src={snap.photoUrl}
                alt={snap.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-slate-400">Photo</span>
            )}
          </div>
          <div className="relative z-10 flex-1 space-y-1 text-xs">
            <div className="text-base font-black text-[#0B1D51] uppercase leading-tight">
              {snap.fullName}
            </div>
            <div className="inline-block px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-extrabold text-[11px]">
              Class: {s.className} {s.section ? `(${s.section})` : ''} • Roll: {s.rollNo || '—'}
            </div>
            <div className="pt-1 space-y-0.5 text-[11px]">
              <div>
                <span className="font-bold text-slate-500">Father: </span>
                <span className="font-extrabold text-slate-900">{s.fatherName || '—'}</span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Adm No.: </span>
                <span className="font-bold text-slate-900">{s.admissionNo || '—'}</span>
                <span className="font-bold text-slate-500 ml-2">DOB: </span>
                <span className="font-bold text-slate-900">
                  {s.dob ? formatDateDMY(s.dob) : '—'}
                </span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Mobile: </span>
                <span className="font-extrabold text-[#0B1D51]">
                  {snap.mobile10 || s.guardianPhone || '—'}
                </span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Village: </span>
                <span className="font-bold text-slate-800">{snap.villageName}</span>
              </div>
            </div>
          </div>
          <div className="relative z-10 shrink-0 flex flex-col items-center gap-1 border border-slate-200 rounded-xl p-1.5 bg-white">
            <QRCodeSVG
              value={`MMPS-ID|${s.admissionNo}|${snap.fullName}|${s.className}|${snap.mobile10}`}
              size={64}
              level="M"
            />
            <span className="text-[8px] font-black text-[#0B1D51]">SCAN VERIFY</span>
          </div>
        </div>

        <div className="bg-slate-100 border-t border-slate-200 px-4 py-1.5 flex items-center justify-between text-[10px] font-bold text-slate-700">
          <span>School Contact: {settings.phone || '—'}</span>
          <span className="text-[#0B1D51] font-extrabold">Principal Authorised Sign</span>
        </div>
      </div>
    );
  };

  const sentCountInSelected = selectedSnapshots.filter((s) => sentIds[s.student.id]).length;

  return (
    <div className="space-y-4">
      {/* Top Hero Header */}
      <div className="bg-gradient-to-r from-[#0B1D51] via-[#1E3A8A] to-[#D90429] text-white rounded-2xl p-4 sm:p-5 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold mb-1.5">
              <Send className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {lang === 'hi'
                  ? 'कक्षा-वार बल्क PDF / JPEG जनरेटर एवं WhatsApp सेंड हब'
                  : 'Class-Wise Bulk PDF / JPEG Generator & WhatsApp Send Hub'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black tracking-tight">
              {lang === 'hi'
                ? 'बल्क में Admit Card, Fees Receipt, Fee Demand व Report Card भेजें'
                : 'Bulk Select Students & Send Admit Card, Fee Receipt, Fee Demand & Report Card'}
            </h2>
            <p className="text-xs text-blue-100 mt-0.5">
              {lang === 'hi'
                ? 'अपनी कक्षा और विद्यार्थी चुनें → हाई-क्वालिटी JPEG या PDF बनाएँ → 1-क्लिक में डाउनलोड करें या सीधे अभिभावकों के WhatsApp पर भेजें।'
                : 'Select class & students, choose JPEG or PDF format, bulk download individual/combined files, or send sequentially via WhatsApp / Share.'}
            </p>
          </div>

          {/* Export Format Toggle */}
          <div className="flex items-center gap-2 bg-white/10 border border-white/20 rounded-xl p-1.5 self-start lg:self-center">
            <button
              type="button"
              onClick={() => setExportFormat('JPEG')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
                exportFormat === 'JPEG'
                  ? 'bg-amber-400 text-[#0B1D51] shadow-sm'
                  : 'text-white hover:bg-white/15'
              }`}
            >
              <FileImage className="w-4 h-4" />
              <span>JPEG (.jpg)</span>
            </button>
            <button
              type="button"
              onClick={() => setExportFormat('PDF')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
                exportFormat === 'PDF'
                  ? 'bg-amber-400 text-[#0B1D51] shadow-sm'
                  : 'text-white hover:bg-white/15'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>PDF (.pdf)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 1: Document Type Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {DOC_TYPE_OPTIONS.map((item) => {
          const Icon = item.icon;
          const active = docType === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setDocType(item.id);
                if (item.id === 'FEE_DEMAND') setOnlyWithReceipts(false);
                if (item.id === 'FEE_RECEIPT') setOnlyPendingFees(false);
              }}
              className={`flex items-center gap-2.5 p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                active
                  ? `bg-gradient-to-r ${item.accent} text-white border-transparent shadow-md scale-[1.01]`
                  : 'bg-white border-slate-200 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#0B1D51]'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black leading-snug truncate">
                  {lang === 'hi' ? item.labelHi : item.labelEn}
                </div>
                <div
                  className={`text-[10px] font-semibold ${
                    active ? 'text-white/85' : 'text-slate-500'
                  }`}
                >
                  {exportFormat} Ready
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Step 2: Class-Wise Filter & Document Options Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
        {/* Quick Class Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-extrabold text-slate-600 mr-1 inline-flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-indigo-700" />
            {lang === 'hi' ? 'कक्षा चुनें (Class):' : 'Select Class:'}
          </span>
          <button
            type="button"
            onClick={() => handleQuickClassPick('ALL')}
            className={`px-3 py-1 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
              selectedClass === 'ALL'
                ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            All ({allSnapshots.length})
          </button>
          {classOptions.map((cls) => {
            const count = allSnapshots.filter(
              (s) => (s.student.className || '').trim().toLowerCase() === cls.trim().toLowerCase()
            ).length;
            const active = selectedClass.trim().toLowerCase() === cls.trim().toLowerCase();
            return (
              <button
                key={cls}
                type="button"
                onClick={() => handleQuickClassPick(cls)}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#0B1D51] to-[#D90429] text-white border-transparent shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50'
                }`}
              >
                {cls} <span className={active ? 'text-amber-200' : 'text-slate-400'}>({count})</span>
              </button>
            );
          })}
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'नाम, रोल नं., मोबाइल खोजें...'
                  : 'Search name, roll, mobile...'
              }
              className="w-full pl-9 pr-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Section Filter */}
          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">All Sections (सभी सेक्शन)</option>
            {sectionOptions.map((sec) => (
              <option key={sec} value={sec}>
                Section {sec}
              </option>
            ))}
          </select>

          {/* Village Filter */}
          <select
            value={selectedVillage}
            onChange={(e) => setSelectedVillage(e.target.value)}
            className="px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">All Villages / Routes (सभी गाँव)</option>
            {villageOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          {/* Exam Selector (for Admit Card & Report Card) OR Due Date (for Fee Demand) */}
          {docType === 'ADMIT_CARD' || docType === 'REPORT_CARD' ? (
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="px-3 py-2 text-xs font-bold border border-indigo-300 bg-indigo-50/50 text-[#0B1D51] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {exams.length === 0 ? (
                <option value="">No Exams Created Yet</option>
              ) : (
                exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.className})
                  </option>
                ))
              )}
            </select>
          ) : docType === 'FEE_DEMAND' ? (
            <div className="flex items-center gap-1.5 border border-rose-300 bg-rose-50/50 rounded-xl px-2.5 py-1.5">
              <span className="text-[10px] font-extrabold text-rose-800 whitespace-nowrap">
                Due Date:
              </span>
              <input
                type="date"
                value={demandDueDate}
                onChange={(e) => setDemandDueDate(e.target.value)}
                className="w-full text-xs font-bold bg-transparent text-rose-950 focus:outline-none"
              />
            </div>
          ) : (
            <input
              type="text"
              value={customNoteLine}
              onChange={(e) => setCustomNoteLine(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'वैकल्पिक विशेष संदेश / नोट...'
                  : 'Optional custom note on document...'
              }
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          )}

          {/* Optional Note Input for Exam / Demand modes */}
          {docType === 'ADMIT_CARD' || docType === 'REPORT_CARD' || docType === 'FEE_DEMAND' ? (
            <input
              type="text"
              value={customNoteLine}
              onChange={(e) => setCustomNoteLine(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'वैकल्पिक नोट / निर्देश (यदि कोई हो)...'
                  : 'Optional custom note...'
              }
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          ) : (
            <div className="flex items-center justify-end text-xs font-extrabold text-slate-600">
              Showing {filteredSnapshots.length} Students
            </div>
          )}
        </div>

        {/* Toggle Checkboxes */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700 pt-1">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyWithMobile}
              onChange={(e) => setOnlyWithMobile(e.target.checked)}
              className="rounded border-slate-300 text-indigo-700"
            />
            <span>केवल वैध मोबाइल नंबर वाले (Valid Mobile Only)</span>
          </label>
          {docType === 'FEE_DEMAND' && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-rose-700">
              <input
                type="checkbox"
                checked={onlyPendingFees}
                onChange={(e) => setOnlyPendingFees(e.target.checked)}
                className="rounded border-rose-300 text-rose-700"
              />
              <span>केवल बकाया फीस वाले छात्र (Only Pending Dues &gt; ₹0)</span>
            </label>
          )}
          {docType === 'FEE_RECEIPT' && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-emerald-700">
              <input
                type="checkbox"
                checked={onlyWithReceipts}
                onChange={(e) => setOnlyWithReceipts(e.target.checked)}
                className="rounded border-emerald-300 text-emerald-700"
              />
              <span>केवल जमा रसीद वाले छात्र (Only With Paid Receipts)</span>
            </label>
          )}
        </div>
      </div>

      {/* Bulk Export Progress Banner */}
      {isExporting && (
        <div className="bg-indigo-950 text-white rounded-2xl p-4 border-2 border-amber-400 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1">
            <Loader2 className="w-5 h-5 animate-spin text-amber-300 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-black truncate">{exportStatusText}</div>
              {exportProgress.total > 0 && (
                <div className="mt-1.5 w-full bg-white/20 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-amber-400 h-2 rounded-full transition-all duration-200"
                    style={{
                      width: `${Math.round((exportProgress.done / exportProgress.total) * 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </div>
          {exportProgress.total > 0 && (
            <button
              type="button"
              onClick={() => {
                cancelBatchRef.current = true;
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-extrabold cursor-pointer self-end sm:self-center"
            >
              <X className="w-3.5 h-3.5" />
              <span>रद्द करें (Cancel)</span>
            </button>
          )}
        </div>
      )}

      {/* Bulk Action Toolbar */}
      <div className="bg-gradient-to-r from-slate-50 to-indigo-50/70 border-2 border-indigo-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B1D51] text-white text-xs font-black">
            <Users className="w-3.5 h-3.5 text-amber-300" />
            <span>
              Selected: {selectedSnapshots.length} / {filteredSnapshots.length}
            </span>
          </span>
          <button
            type="button"
            onClick={selectAllFiltered}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-indigo-50 text-xs font-extrabold text-slate-800 cursor-pointer"
          >
            सभी चुनें (Select All)
          </button>
          <button
            type="button"
            onClick={selectNext10Unsent}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-indigo-50 text-xs font-extrabold text-slate-800 cursor-pointer"
          >
            अगले 10 चुनें (Next 10)
          </button>
          <button
            type="button"
            onClick={clearSelection}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-rose-50 text-xs font-extrabold text-rose-700 cursor-pointer"
          >
            हटाएँ (Clear)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isExporting || selectedSnapshots.length === 0}
            onClick={handleBulkCombinedPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] hover:bg-indigo-900 disabled:opacity-45 text-white text-xs font-black shadow-sm cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-amber-300" />
            <span>1 Combined PDF ({selectedSnapshots.length})</span>
          </button>

          <button
            type="button"
            disabled={isExporting || selectedSnapshots.length === 0}
            onClick={() => handleBulkIndividualDownload(exportFormat)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-black shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              बल्क अलग-अलग {exportFormat} डाउनलोड ({selectedSnapshots.length})
            </span>
          </button>

          <button
            type="button"
            disabled={isExporting || selectedSnapshots.length === 0}
            onClick={handleOpenSendQueue}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 disabled:opacity-45 text-white text-xs font-black shadow-md cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>
              WhatsApp बल्क सेंड क्यू शुरू करें ({selectedSnapshots.length})
            </span>
          </button>
        </div>
      </div>

      {/* Active Guided Bulk WhatsApp Send Queue Panel */}
      {queueOpen && activeQueueSnap && (
        <div className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-4 shadow-md space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-black">
                Queue: {queueIndex + 1} / {selectedSnapshots.length}
              </span>
              <h3 className="text-sm font-black text-emerald-950">
                {activeQueueSnap.fullName} ({activeQueueSnap.student.className}
                {activeQueueSnap.student.section ? `-${activeQueueSnap.student.section}` : ''})
              </h3>
              <span className="text-xs font-bold text-emerald-800">
                • Mob: {activeQueueSnap.mobile10 || activeQueueSnap.student.guardianPhone || 'No Number'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-emerald-800">
                Sent: {sentCountInSelected}/{selectedSnapshots.length}
              </span>
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                className="p-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                title="Close Queue"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {nativeShareAvailable ? (
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleSingleNativeShare(activeQueueSnap, exportFormat)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black shadow cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>
                  1-क्लिक में {exportFormat} फ़ाइल सीधे WhatsApp पर शेयर करें
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleSingleDownload(activeQueueSnap, exportFormat)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D51] hover:bg-indigo-900 text-white text-xs font-black shadow cursor-pointer"
                >
                  <Download className="w-4 h-4 text-amber-300" />
                  <span>
                    1️⃣ {exportFormat} फ़ाइल डाउनलोड करें
                    {downloadedIds[activeQueueSnap.student.id] ? ' ✅' : ''}
                  </span>
                </button>
                <a
                  href={buildWhatsAppUrl(
                    normalizeIndianPhone(
                      activeQueueSnap.mobile10 || activeQueueSnap.student.guardianPhone || ''
                    ),
                    buildStudentWhatsAppMessage(activeQueueSnap)
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    setSentIds((prev) => ({ ...prev, [activeQueueSnap.student.id]: true }))
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>2️⃣ WhatsApp चैट खोलें (अभिभावक को भेजें)</span>
                </a>
              </>
            )}

            <button
              type="button"
              onClick={handleQueueMarkSentAndNext}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shadow cursor-pointer ml-auto"
            >
              <SkipForward className="w-4 h-4" />
              <span>
                {queueIndex + 1 < selectedSnapshots.length
                  ? '✅ Sent मार्क करें व अगला छात्र →'
                  : '✅ पूर्ण करें (Finish)'}
              </span>
            </button>
          </div>

          <p className="text-[11px] font-semibold text-emerald-900">
            {nativeShareAvailable
              ? '💡 आपके डिवाइस में डायरेक्ट फ़ाइल शेयर उपलब्ध है — शेयर बटन दबाकर सीधे WhatsApp चुनें और फ़ाइल भेजें।'
              : '💡 डेस्कटॉप ब्राउज़र गाइड: पहले "1️⃣ फ़ाइल डाउनलोड करें" दबाएँ, फिर "2️⃣ WhatsApp चैट खोलें" पर क्लिक कर डाउनलोड हुई JPEG/PDF फ़ाइल ड्रैग-ड्रॉप करके भेजें, फिर "अगला छात्र →" दबाएँ।'}
          </p>
        </div>
      )}

      {/* Main Split Workspace: Left = Multi-Select Student List, Right = Live Document Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT (6 cols): Class-Wise Student Multi-Selector Table */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="text-xs font-black text-slate-800 flex items-center gap-2">
              <Play className="w-3.5 h-3.5 text-indigo-700" />
              <span>
                विद्यार्थी चयन सूची ({filteredSnapshots.length} छात्र)
              </span>
            </div>
            {Object.keys(sentIds).length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSentIds({});
                  setDownloadedIds({});
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-rose-700 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Sent स्टेटस रीसेट</span>
              </button>
            )}
          </div>

          <div className="max-h-[650px] overflow-y-auto divide-y divide-slate-100">
            {filteredSnapshots.length === 0 ? (
              <div className="p-8 text-center text-sm font-bold text-slate-500">
                चयनित फ़िल्टर में कोई विद्यार्थी नहीं मिला। कृपया कक्षा या फ़िल्टर बदलें।
              </div>
            ) : (
              filteredSnapshots.map((snap) => {
                const stuId = snap.student.id;
                const checked = selectedIds.includes(stuId);
                const isPreviewing = previewSnapshot?.student.id === stuId;
                const isSent = Boolean(sentIds[stuId]);
                const waHref = buildWhatsAppUrl(
                  normalizeIndianPhone(snap.mobile10 || snap.student.guardianPhone || ''),
                  buildStudentWhatsAppMessage(snap)
                );

                return (
                  <div
                    key={stuId}
                    className={`p-3 flex items-center gap-3 transition ${
                      isPreviewing
                        ? 'bg-indigo-50/80 border-l-4 border-l-indigo-700'
                        : checked
                        ? 'bg-emerald-50/30 hover:bg-slate-50'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    {/* Checkbox */}
                    <button
                      type="button"
                      onClick={() => toggleSelectOne(stuId)}
                      className="text-indigo-700 hover:text-indigo-900 shrink-0 cursor-pointer"
                      aria-label={`Select ${snap.fullName}`}
                    >
                      {checked ? (
                        <CheckSquare className="w-5 h-5 text-indigo-700" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-400" />
                      )}
                    </button>

                    {/* Photo */}
                    <div
                      onClick={() => setPreviewStudentId(stuId)}
                      className="w-10 h-10 rounded-full border border-slate-300 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center cursor-pointer"
                    >
                      {snap.photoUrl ? (
                        <img
                          src={snap.photoUrl}
                          alt={snap.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-black text-slate-500">
                          {snap.fullName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>

                    {/* Info */}
                    <div
                      onClick={() => setPreviewStudentId(stuId)}
                      className="flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-slate-900 truncate">
                          {snap.fullName}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-[#0B1D51] text-[10px] font-extrabold">
                          {snap.student.className}
                          {snap.student.section ? `-${snap.student.section}` : ''}
                        </span>
                        {isSent && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">
                            <CheckCircle2 className="w-3 h-3" /> Sent
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 font-semibold truncate mt-0.5">
                        पिता: {snap.student.fatherName || '—'} • Roll:{' '}
                        {snap.student.rollNo || '—'} • 📱{' '}
                        {snap.mobile10 || (
                          <span className="text-rose-600 font-bold">No Mobile</span>
                        )}
                      </div>
                      {/* Contextual metric badge */}
                      <div className="text-[10px] font-extrabold mt-0.5 space-y-1">
                        {docType === 'FEE_DEMAND' && (
                          <>
                            <div
                              className={
                                snap.pendingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
                              }
                            >
                              बकाया (Pending): {formatCurrency(snap.pendingBalance)} | Old Dues:{' '}
                              {formatCurrency(snap.previousDues)} | जमा:{' '}
                              {formatCurrency(snap.totalPaid)}
                            </div>
                            <div
                              className="flex items-center gap-1.5 flex-wrap pt-0.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="text-[10px] font-bold text-amber-800">
                                Old Dues (₹):
                              </span>
                              <input
                                type="number"
                                min={0}
                                key={`bulk_old_dues_${stuId}_${snap.previousDues}`}
                                defaultValue={snap.previousDues}
                                onBlur={(e) =>
                                  handleUpdateOldDues(stuId, Number(e.target.value || 0))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                placeholder="0"
                                className="w-20 h-6 px-1.5 rounded border border-amber-300 bg-amber-50/70 text-[11px] font-extrabold text-amber-950 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                title={
                                  lang === 'hi'
                                    ? 'पिछला बकाया (Old Dues ₹) लिखकर बाहर क्लिक करें या Enter दबाएँ'
                                    : 'Enter Old Dues (₹) and press Enter or click outside to save'
                                }
                              />
                              {oldDuesSavedId === stuId && (
                                <span className="text-[10px] font-black text-emerald-700">
                                  ✓ Saved
                                </span>
                              )}
                            </div>
                          </>
                        )}
                        {docType === 'FEE_RECEIPT' && (
                          <span className="text-emerald-700">
                            {snap.latestReceipt
                              ? `Last Receipt: ${snap.latestReceipt.record.receiptNo} (${formatCurrency(
                                  snap.latestReceipt.studentPaidAmount
                                )})`
                              : 'अभी कोई जमा रसीद नहीं'}
                          </span>
                        )}
                        {docType === 'REPORT_CARD' && (
                          <span className="text-amber-800">
                            {snap.totalMaxMarks > 0
                              ? `Marks: ${snap.totalObtainedMarks}/${snap.totalMaxMarks} (${snap.examPercentage}% • Grade ${snap.examGrade})`
                              : 'Marks pending'}
                          </span>
                        )}
                        {docType === 'ADMIT_CARD' && (
                          <span className="text-indigo-700">
                            Exam Papers: {snap.examSchedules.length} विषय | Adm:{' '}
                            {snap.student.admissionNo}
                          </span>
                        )}
                        {docType === 'ID_CARD' && (
                          <span className="text-violet-700">
                            Village: {snap.villageName} | Adm: {snap.student.admissionNo}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Per-Row Quick Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewStudentId(stuId)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 text-indigo-700 cursor-pointer"
                        title="Live Preview"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => handleSingleDownload(snap, exportFormat)}
                        className="px-2 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-indigo-900 disabled:opacity-40 text-white text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                        title={`Download ${exportFormat}`}
                      >
                        <Download className="w-3 h-3" />
                        <span>{exportFormat}</span>
                      </button>
                      {nativeShareAvailable ? (
                        <button
                          type="button"
                          disabled={isExporting}
                          onClick={() => handleSingleNativeShare(snap, exportFormat)}
                          className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white cursor-pointer"
                          title={`Share ${exportFormat} File`}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setSentIds((prev) => ({ ...prev, [stuId]: true }))}
                          className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center"
                          title="Open WhatsApp Chat"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT (6 cols): Live High-Res Document Preview */}
        <div className="xl:col-span-6 space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#0B1D51]">
                  Live Document Preview ({currentDocMeta.labelHi})
                </h3>
                {previewSnapshot && (
                  <p className="text-[11px] font-semibold text-slate-600">
                    {previewSnapshot.fullName} • {previewSnapshot.student.className} (Roll:{' '}
                    {previewSnapshot.student.rollNo || '—'})
                  </p>
                )}
              </div>

              {previewSnapshot && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => handleSingleDownload(previewSnapshot, 'JPEG')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-[11px] font-black cursor-pointer"
                  >
                    <FileImage className="w-3.5 h-3.5" />
                    <span>JPEG</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => handleSingleDownload(previewSnapshot, 'PDF')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-indigo-900 disabled:opacity-40 text-white text-[11px] font-black cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                  {nativeShareAvailable ? (
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={() => handleSingleNativeShare(previewSnapshot, exportFormat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-[11px] font-black cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share {exportFormat}</span>
                    </button>
                  ) : (
                    <a
                      href={buildWhatsAppUrl(
                        normalizeIndianPhone(
                          previewSnapshot.mobile10 ||
                            previewSnapshot.student.guardianPhone ||
                            ''
                        ),
                        buildStudentWhatsAppMessage(previewSnapshot)
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        setSentIds((prev) => ({
                          ...prev,
                          [previewSnapshot.student.id]: true,
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Direct Old Dues Quick Add / Edit Bar inside Fee Demand Receipt Preview */}
            {docType === 'FEE_DEMAND' && previewSnapshot && (
              <div className="mb-3 p-2.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-extrabold text-amber-950">
                  💰 {lang === 'hi' ? 'पिछला बकाया जोड़ें / बदलें (Add / Edit Old Dues ₹):' : 'Add / Edit Old Dues (₹):'}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    key={`preview_old_dues_${previewSnapshot.student.id}_${previewSnapshot.previousDues}`}
                    defaultValue={previewSnapshot.previousDues}
                    id={`preview-old-dues-input-${previewSnapshot.student.id}`}
                    onBlur={(e) =>
                      handleUpdateOldDues(
                        previewSnapshot.student.id,
                        Number(e.target.value || 0)
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder="0"
                    className="w-28 h-8 px-2.5 rounded-lg border border-amber-400 bg-white text-xs font-black text-amber-950 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(
                        `preview-old-dues-input-${previewSnapshot.student.id}`
                      ) as HTMLInputElement | null;
                      if (el) {
                        handleUpdateOldDues(
                          previewSnapshot.student.id,
                          Number(el.value || 0)
                        );
                      }
                    }}
                    className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold cursor-pointer"
                  >
                    {lang === 'hi' ? 'सेव करें' : 'Save'}
                  </button>
                  {oldDuesSavedId === previewSnapshot.student.id && (
                    <span className="text-[11px] font-black text-emerald-700">✓ Saved</span>
                  )}
                </div>
              </div>
            )}

            {previewSnapshot ? (
              <div ref={previewCardRef} className="overflow-x-auto">
                <div className="min-w-[540px]">{renderOfficialDocument(previewSnapshot)}</div>
              </div>
            ) : (
              <div className="p-10 text-center text-sm font-bold text-slate-400">
                प्रीव्यू देखने के लिए बाईं सूची से कोई छात्र चुनें।
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Offscreen Fixed-Width Capture Stage (Renders 1 student cleanly during batch export without clipping) */}
      <div
        aria-hidden="true"
        className="fixed left-[-15000px] top-0 pointer-events-none z-[-9999]"
        style={{ width: docType === 'ID_CARD' ? '680px' : '880px' }}
      >
        {captureSnapshot && (
          <div ref={offscreenCardRef} className="bg-white p-2">
            {renderOfficialDocument(captureSnapshot)}
          </div>
        )}
      </div>
    </div>
  );
};
