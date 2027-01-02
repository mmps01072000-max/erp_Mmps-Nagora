import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  GraduationCap,
  Image as ImageIcon,
  IndianRupee,
  Printer,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import {
  AcademicOpsPayload,
  CoreDirectoryPayload,
  FeeRecord,
  FinanceDataPayload,
  Language,
  MediaDoc,
  OnlineFeePaymentRequest,
  Student,
  StudentsDataPayload,
} from '../../types/erp';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  formatDateDMY,
  resolveDocumentLogo,
  resolveMediaUri,
} from '../../lib/mediaUtils';
import { DEFAULT_MP_SCHOOL_HOLIDAYS, isSundayOrHoliday } from '../../lib/academicAutoGenerators';
import { printElementWithStyles, saveElementToJpeg, saveElementToPdf } from '../../lib/printUtils';
import {
  DEFAULT_ONLINE_RESULT_CONFIG,
  evaluateStudentPortalResultAccess,
  getLiveOnlineResultUrl,
  normalizeOnlineResultConfig,
} from '../../lib/onlineResultUtils';
import { getPrimarySiblingMobile, normalizeValidFamilyId } from '../../lib/siblingUtils';
import { HomeworkAttachmentList, HomeworkTextDisplay } from '../HomeworkAttachmentList';
import { StudentOnlineFeePayCard } from './StudentOnlineFeePayCard';

interface CombinedSiblingsDashboardProps {
  lang: Language;
  activeSession: string;
  siblings: Student[];
  studentsData: StudentsDataPayload;
  coreDirectory: CoreDirectoryPayload;
  financeData: FinanceDataPayload;
  academicOps: AcademicOpsPayload;
  mediaCache: Record<string, MediaDoc>;
  schoolLogo?: string;
  onSelectChild: (studentId: string, targetTab?: string) => void;
}

interface ChildSummaryRow {
  student: Student;
  photo: string;
  villageName: string;
  annualClassFee: number;
  previousDues: number;
  discount: number;
  netPayableTotal: number;
  totalPaid: number;
  balanceDue: number;
  attendancePct: number;
  attendancePresent: number;
  attendanceAbsent: number;
  attendanceTotal: number;
  latestExamTitle: string;
  latestExamPct: number | null;
  latestExamGrade: string;
  canViewPortalResult: boolean;
  homeworkCount: number;
  receipts: Array<{
    record: FeeRecord;
    studentPaidAmount: number;
    childName: string;
    childClass: string;
  }>;
}

function getGradeLabel(pct: number): string {
  if (pct >= 91) return 'A+';
  if (pct >= 81) return 'A';
  if (pct >= 71) return 'B+';
  if (pct >= 61) return 'B';
  if (pct >= 51) return 'C+';
  if (pct >= 41) return 'C';
  if (pct >= 33) return 'D';
  return 'E';
}

export const CombinedSiblingsDashboard: React.FC<CombinedSiblingsDashboardProps> = ({
  lang,
  activeSession,
  siblings,
  studentsData,
  coreDirectory,
  financeData,
  academicOps,
  mediaCache,
  schoolLogo,
  onSelectChild,
}) => {
  const statementRef = useRef<HTMLDivElement>(null);
  const familyReceiptRef = useRef<HTMLDivElement>(null);
  const [previewFamilyReceipt, setPreviewFamilyReceipt] = useState<{
    receiptNo: string;
    paymentDate: string;
    paymentMode: string;
    collectedBy: string;
    remarks?: string;
    utrNumber?: string;
    isOnlineVerified?: boolean;
    items: Array<{
      studentName: string;
      admissionNo: string;
      className: string;
      amount: number;
    }>;
  } | null>(null);
  const [savingFamilyPdf, setSavingFamilyPdf] = useState(false);

  const openCombinedOnlineReceipt = (req: OnlineFeePaymentRequest) => {
    const items =
      req.isSiblingCombined && Array.isArray(req.siblingAllocations) && req.siblingAllocations.length > 0
        ? req.siblingAllocations.map((a) => ({
            studentName: a.studentName,
            admissionNo: a.admissionNo,
            className: a.className,
            amount: a.amount,
          }))
        : [
            {
              studentName: req.studentName,
              admissionNo: req.admissionNo,
              className: req.className,
              amount: req.amount,
            },
          ];

    setPreviewFamilyReceipt({
      receiptNo: req.generatedReceiptNo || req.requestNo,
      paymentDate: req.paidDate,
      paymentMode: req.paymentApp,
      collectedBy: req.reviewedBy || 'School Office (Online Verified)',
      remarks: req.feeMonthsNote || `Online ${req.paymentApp} · UTR: ${req.utrNumber}`,
      utrNumber: req.utrNumber,
      isOnlineVerified: true,
      items,
    });
  };

  const openReceiptFromFeeRow = (item: ChildSummaryRow['receipts'][number]) => {
    const rec = item.record;
    const linkedOnline = (financeData.onlinePaymentRequests || []).find(
      (r) =>
        r.status === 'APPROVED' &&
        (r.generatedFeeRecordId === rec.id ||
          r.generatedFeeRecordIds?.includes(rec.id) ||
          (r.generatedReceiptNo && rec.receiptNo?.startsWith(r.generatedReceiptNo)))
    );

    if (linkedOnline) {
      openCombinedOnlineReceipt(linkedOnline);
      return;
    }

    const items =
      rec.isSiblingCombined && Array.isArray(rec.siblingItems) && rec.siblingItems.length > 0
        ? rec.siblingItems.map((si) => ({
            studentName: si.studentName,
            admissionNo: si.admissionNo,
            className: si.className,
            amount: Number(si.paidNowAmount ?? si.netAmount ?? 0),
          }))
        : [
            {
              studentName: item.childName,
              admissionNo: rec.admissionNo || '',
              className: item.childClass,
              amount: item.studentPaidAmount,
            },
          ];

    setPreviewFamilyReceipt({
      receiptNo: rec.receiptNo,
      paymentDate: rec.paymentDate,
      paymentMode: rec.paymentMode,
      collectedBy: rec.collectedBy || 'School Office',
      remarks: rec.remarks,
      isOnlineVerified: String(rec.receiptNo || '').startsWith('MMPS/ONL/'),
      items,
    });
  };

  const handleDownloadFamilyReceiptPdf = async () => {
    if (!previewFamilyReceipt || !familyReceiptRef.current) return;
    setSavingFamilyPdf(true);
    try {
      const safeNo = previewFamilyReceipt.receiptNo.replace(/[^a-zA-Z0-9_-]/g, '_');
      await saveElementToPdf(familyReceiptRef.current, `Family_Fee_Receipt_${safeNo}`);
    } finally {
      setSavingFamilyPdf(false);
    }
  };

  const handleDownloadFamilyReceiptJpeg = async () => {
    if (!previewFamilyReceipt || !familyReceiptRef.current) return;
    setSavingFamilyPdf(true);
    try {
      const safeNo = previewFamilyReceipt.receiptNo.replace(/[^a-zA-Z0-9_-]/g, '_');
      await saveElementToJpeg(familyReceiptRef.current, `Family_Fee_Receipt_${safeNo}`);
    } finally {
      setSavingFamilyPdf(false);
    }
  };

  const primaryMobile = useMemo(
    () => getPrimarySiblingMobile(siblings[0], siblings),
    [siblings]
  );
  const sharedFamilyId = useMemo(
    () =>
      siblings.map((s) => normalizeValidFamilyId(s.familyId)).find(Boolean) || '',
    [siblings]
  );

  const childRows = useMemo<ChildSummaryRow[]>(() => {
    const schoolHolidays =
      academicOps.holidays && academicOps.holidays.length > 0
        ? academicOps.holidays
        : DEFAULT_MP_SCHOOL_HOLIDAYS;

    return siblings.map((stu) => {
      const stuId = stu.id;
      const photo =
        resolveMediaUri(stu.photoUrl, mediaCache, undefined, stu.id || stu.admissionNo) || '';

      // 1. Attendance calculation (same rule as individual dashboard)
      const attRecs = academicOps.studentAttendance.filter(
        (r) => r.studentId === stuId && !isSundayOrHoliday(r.date, schoolHolidays).isOff
      );
      const attTotal = attRecs.length;
      const attPresent = attRecs.filter(
        (r) => r.status === 'PRESENT' || r.status === 'LATE'
      ).length;
      const attAbsent = attRecs.filter((r) => r.status === 'ABSENT').length;
      const attendancePct =
        attTotal > 0 ? Math.round((attPresent / attTotal) * 1000) / 10 : 0;

      // 2. Fee calculation (same non-double-counting rule as individual dashboard)
      const villageName =
        studentsData.studentRouteMap?.[stuId] ||
        stu.villageCategory ||
        stu.busRouteId ||
        'Nagora';
      const matchedGroup = coreDirectory.routeFeeGroups?.find(
        (g) => g.name.trim().toLowerCase() === villageName.trim().toLowerCase()
      );
      const matrixFee = matchedGroup?.classFees?.[stu.className] || 0;
      const structureFee =
        financeData.feeStructures.find(
          (fs) => fs.className.trim().toLowerCase() === stu.className.trim().toLowerCase()
        )?.totalAnnualFee || 0;
      const customFee = studentsData.studentCustomFees?.[stuId] || 0;
      const annualClassFee =
        customFee > 0 ? customFee : matrixFee > 0 ? matrixFee : structureFee;
      const previousDues = Number(studentsData.studentPreviousDues?.[stuId] || 0);
      const concessionDiscount =
        stu.isFeeConcession && stu.concessionPercent > 0
          ? Math.round((annualClassFee * stu.concessionPercent) / 100)
          : 0;
      const manualDiscount = Number(studentsData.studentDiscounts?.[stuId] || 0);
      const discount = Math.max(concessionDiscount, manualDiscount);

      const seenRecordIds = new Set<string>();
      const seenSiblingGroupIds = new Set<string>();
      const cleanStuAdm = (stu.admissionNo || '').trim().toLowerCase();
      const receipts: ChildSummaryRow['receipts'] = [];
      let totalReceiptDiscounts = 0;
      let totalReceiptOther = 0;

      financeData.feeRecords.forEach((rec) => {
        const recAdm = (rec.admissionNo || '').trim().toLowerCase();
        const isDirect =
          rec.studentId === stuId || (cleanStuAdm.length > 0 && recAdm === cleanStuAdm);
        if (isDirect) {
          seenRecordIds.add(rec.id);
          if (rec.siblingGroupId) seenSiblingGroupIds.add(rec.siblingGroupId);
          totalReceiptDiscounts += Number(rec.discountAmount || 0);
          totalReceiptOther += Number(rec.otherAmount || 0);
          receipts.push({
            record: rec,
            studentPaidAmount: Number(rec.amount || 0),
            childName: `${stu.firstName} ${stu.lastName}`.trim(),
            childClass: `${stu.className}-${stu.section}`,
          });
        }
      });

      financeData.feeRecords.forEach((rec) => {
        if (seenRecordIds.has(rec.id)) return;
        if (rec.siblingGroupId && seenSiblingGroupIds.has(rec.siblingGroupId)) return;
        if (
          rec.isSiblingCombined &&
          Array.isArray(rec.siblingItems) &&
          rec.siblingItems.length > 0
        ) {
          const sibItem = rec.siblingItems.find(
            (item) =>
              item.studentId === stuId ||
              (cleanStuAdm.length > 0 &&
                (item.admissionNo || '').trim().toLowerCase() === cleanStuAdm)
          );
          if (sibItem) {
            seenRecordIds.add(rec.id);
            if (rec.siblingGroupId) seenSiblingGroupIds.add(rec.siblingGroupId);
            totalReceiptDiscounts += Number(sibItem.discountAmount || 0);
            totalReceiptOther += Number(sibItem.otherAmount || 0);
            receipts.push({
              record: rec,
              studentPaidAmount: Number(sibItem.paidNowAmount ?? sibItem.netAmount ?? 0),
              childName: `${stu.firstName} ${stu.lastName}`.trim(),
              childClass: `${stu.className}-${stu.section}`,
            });
          }
        }
      });

      const totalPaid = receipts.reduce((sum, r) => sum + r.studentPaidAmount, 0);
      const totalEffectiveDiscount = discount + totalReceiptDiscounts;
      const netPayableTotal = Math.max(
        0,
        annualClassFee + previousDues + totalReceiptOther - totalEffectiveDiscount
      );
      const balanceDue = Math.max(0, netPayableTotal - totalPaid);

      // 3. Latest Exam Result % (Only exposed on Student Portal if Admin explicitly allowed)
      const onlineResultConfig = academicOps.onlineResultConfig
        ? normalizeOnlineResultConfig(academicOps.onlineResultConfig)
        : DEFAULT_ONLINE_RESULT_CONFIG;
      const canViewPortalResult = evaluateStudentPortalResultAccess(
        stuId,
        balanceDue,
        onlineResultConfig
      ).canViewOnPortal;

      const matchingExams = academicOps.exams.filter(
        (ex) =>
          ex.className.trim().toLowerCase() === stu.className.trim().toLowerCase() ||
          ex.className === 'ALL'
      );
      const latestExam = matchingExams[matchingExams.length - 1] || null;
      let latestExamPct: number | null = null;
      let latestExamGrade = '—';
      if (canViewPortalResult && latestExam) {
        const marks = academicOps.examMarks.filter(
          (m) => m.examId === latestExam.id && m.studentId === stuId
        );
        if (marks.length > 0) {
          const totMax = marks.reduce((s, m) => s + Number(m.maxMarks || 100), 0);
          const totObt = marks.reduce((s, m) => s + Number(m.obtainedMarks || 0), 0);
          if (totMax > 0) {
            latestExamPct = Math.round((totObt / totMax) * 1000) / 10;
            latestExamGrade = getGradeLabel(latestExamPct);
          }
        }
      }

      // 4. Homework count for this child's class
      const homeworkCount = (coreDirectory.homework || []).filter(
        (hw) =>
          hw.className.trim().toLowerCase() === stu.className.trim().toLowerCase() ||
          hw.className === 'ALL'
      ).length;

      return {
        student: stu,
        photo,
        villageName,
        annualClassFee,
        previousDues,
        discount: totalEffectiveDiscount,
        netPayableTotal,
        totalPaid,
        balanceDue,
        attendancePct,
        attendancePresent: attPresent,
        attendanceAbsent: attAbsent,
        attendanceTotal: attTotal,
        latestExamTitle: latestExam?.name || '—',
        latestExamPct,
        latestExamGrade,
        canViewPortalResult,
        homeworkCount,
        receipts,
      };
    });
  }, [siblings, academicOps, studentsData, coreDirectory, financeData, mediaCache]);

  const familyTotals = useMemo(() => {
    const totalNetPayable = childRows.reduce((s, r) => s + r.netPayableTotal, 0);
    const totalPaid = childRows.reduce((s, r) => s + r.totalPaid, 0);
    const totalPending = childRows.reduce((s, r) => s + r.balanceDue, 0);
    const totalPresent = childRows.reduce((s, r) => s + r.attendancePresent, 0);
    const totalDays = childRows.reduce((s, r) => s + r.attendanceTotal, 0);
    const avgAttendance =
      totalDays > 0 ? Math.round((totalPresent / totalDays) * 1000) / 10 : 0;
    const totalHomework = childRows.reduce((s, r) => s + r.homeworkCount, 0);

    const allReceipts = childRows
      .flatMap((r) => r.receipts)
      .sort((a, b) => (b.record.paymentDate || '').localeCompare(a.record.paymentDate || ''));

    return {
      totalNetPayable,
      totalPaid,
      totalPending,
      totalPresent,
      totalDays,
      avgAttendance,
      totalHomework,
      allReceipts,
    };
  }, [childRows]);

  // Combined Homework across all siblings' classes
  const combinedHomeworks = useMemo(() => {
    const classSet = new Map<string, string[]>();
    siblings.forEach((s) => {
      const key = s.className.trim().toLowerCase();
      const existing = classSet.get(key) || [];
      existing.push(s.firstName);
      classSet.set(key, existing);
    });

    return (coreDirectory.homework || [])
      .filter(
        (hw) =>
          hw.className === 'ALL' || classSet.has(hw.className.trim().toLowerCase())
      )
      .sort((a, b) => (b.assignedDate || '').localeCompare(a.assignedDate || ''))
      .slice(0, 12)
      .map((hw) => ({
        hw,
        childNames:
          hw.className === 'ALL'
            ? siblings.map((s) => s.firstName)
            : classSet.get(hw.className.trim().toLowerCase()) || [],
      }));
  }, [coreDirectory.homework, siblings]);

  // Combined Exam Schedules across all siblings' classes
  const combinedExamSchedules = useMemo(() => {
    const classMap = new Map<string, Student[]>();
    siblings.forEach((s) => {
      const key = s.className.trim().toLowerCase();
      const arr = classMap.get(key) || [];
      arr.push(s);
      classMap.set(key, arr);
    });

    const examById = new Map(academicOps.exams.map((ex) => [ex.id, ex]));
    return (academicOps.examSchedules || [])
      .filter((sch) => classMap.has(sch.className.trim().toLowerCase()))
      .sort((a, b) => (a.examDate || '').localeCompare(b.examDate || ''))
      .slice(0, 16)
      .map((sch) => ({
        sch,
        examTitle: examById.get(sch.examId)?.name || 'Exam',
        studentsForClass: classMap.get(sch.className.trim().toLowerCase()) || [],
      }));
  }, [academicOps.examSchedules, academicOps.exams, siblings]);

  return (
    <div className="mmps-cashbook-canvas mmps-royal-module-workspace rounded-2xl border border-[#e7d4b3] p-3 sm:p-4 space-y-5 relative overflow-hidden">
      {/* Combined Printable Area */}
      <div ref={statementRef} className="space-y-5 relative z-10">
        {/* Combined Family Banner (Royal Heritage Cashbook Style) */}
        <div className="mmps-cashbook-header text-white rounded-2xl p-5 shadow-lg border-2 border-[#f5c46b]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-full bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-md overflow-hidden">
                <img
                  src={
                    resolveDocumentLogo(coreDirectory.settings, mediaCache) ||
                    DEFAULT_DOCUMENT_CREST_LOGO
                  }
                  alt="School Logo"
                  className="w-full h-full rounded-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <div className="inline-flex bg-white rounded-lg px-2 py-0.5 border border-amber-300 shadow-xs mb-1.5">
                  <img
                    src={schoolLogo || DEFAULT_SCHOOL_CREST}
                    alt="Madani Memorial Public School"
                    className="h-7 w-auto object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#4a1806] text-[10px] font-black uppercase">
                    {lang === 'hi'
                      ? `👨‍👩‍👧‍👦 संयुक्त परिवार डैशबोर्ड (${siblings.length} भाई-बहन)`
                      : `👨‍👩‍👧‍👦 Combined Family Dashboard (${siblings.length} Siblings)`}
                  </span>
                  {sharedFamilyId && (
                    <span className="px-2 py-0.5 rounded-full bg-black/25 border border-amber-300/35 text-[10px] font-mono font-bold text-amber-200">
                      Family ID: {sharedFamilyId}
                    </span>
                  )}
                  {primaryMobile && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-[10px] font-mono font-bold text-emerald-100">
                      📱 Login Mobile: {primaryMobile}
                    </span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-black text-amber-50 mt-1">
                  {lang === 'hi'
                    ? `सभी ${siblings.length} बच्चों की संयुक्त स्थिति (Combined Sibling Overview)`
                    : `Combined Summary for All ${siblings.length} Linked Children`}
                </h2>
                <p className="text-xs text-amber-100/90">
                  {lang === 'hi'
                    ? `सत्र ${activeSession} · एक ही लॉगिन पर सभी बच्चों की संयुक्त फीस, उपस्थिति, परीक्षा व गृहकार्य स्थिति`
                    : `Session ${activeSession} · Unified family fees, attendance, exams & homework on one login`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() =>
                  printElementWithStyles(
                    statementRef.current,
                    `Combined_Family_Report_${primaryMobile || sharedFamilyId || 'Siblings'}`
                  )
                }
                className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] text-[#4a1806] border border-[#fff2bf] text-xs font-black cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'संयुक्त रिपोर्ट प्रिंट' : 'Print Family Report'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void saveElementToPdf(
                    statementRef.current,
                    `Combined_Family_Report_${primaryMobile || sharedFamilyId || 'Siblings'}`
                  )
                }
                className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-b from-[#34d399] via-[#10b981] to-[#047857] text-white border border-emerald-200/80 text-xs font-black cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void saveElementToJpeg(
                    statementRef.current,
                    `Combined_Family_Report_${primaryMobile || sharedFamilyId || 'Siblings'}`
                  )
                }
                className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0369a1] text-white border border-sky-200/80 text-xs font-black cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>HD JPEG</span>
              </button>
            </div>
          </div>

          {/* 4 Stitched-Border Colorful Combined Family KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4 pt-4 border-t border-white/15">
            <div className="mmps-stitched-kpi bg-gradient-to-b from-[#2f66cc] to-[#1c4496] p-3 text-white">
              <span className="text-[11px] font-bold text-white/90 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-amber-200" />
                <span>{lang === 'hi' ? 'कुल जुड़े बच्चे' : 'Linked Children'}</span>
              </span>
              <div className="text-xl sm:text-2xl font-black text-white mt-1 tabular-nums">
                {siblings.length} {lang === 'hi' ? 'बच्चे' : 'Students'}
              </div>
              <div className="text-[10px] text-amber-100 truncate mt-0.5">
                {siblings.map((s) => `${s.firstName} (${s.className})`).join(' · ')}
              </div>
            </div>

            <div className="mmps-stitched-kpi bg-gradient-to-b from-[#17969e] to-[#0e6b73] p-3 text-white">
              <span className="text-[11px] font-bold text-white/90 flex items-center gap-1">
                <CalendarCheck className="w-3.5 h-3.5 text-emerald-200" />
                <span>{lang === 'hi' ? 'परिवार औसत उपस्थिति' : 'Combined Attendance'}</span>
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-white mt-1">
                {familyTotals.avgAttendance}%
              </div>
              <div className="text-[10px] text-white/90 mt-0.5">
                {familyTotals.totalPresent} / {familyTotals.totalDays}{' '}
                {lang === 'hi' ? 'कार्यदिवस उपस्थित' : 'days present'}
              </div>
            </div>

            <div className="mmps-stitched-kpi bg-gradient-to-b from-[#1ca460] to-[#117341] p-3 text-white">
              <span className="text-[11px] font-bold text-white/90 flex items-center gap-1">
                <IndianRupee className="w-3.5 h-3.5 text-amber-200" />
                <span>{lang === 'hi' ? 'संयुक्त कुल जमा फीस' : 'Combined Paid Fees'}</span>
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-white mt-1">
                {formatCurrency(familyTotals.totalPaid)}
              </div>
              <div className="text-[10px] text-white/90 mt-0.5">
                {lang === 'hi' ? 'कुल देय:' : 'Total Payable:'}{' '}
                <strong className="font-mono">{formatCurrency(familyTotals.totalNetPayable)}</strong>
              </div>
            </div>

            <div className="mmps-stitched-kpi bg-gradient-to-b from-[#d9365f] to-[#a81c40] p-3 text-white">
              <span className="text-[11px] font-bold text-white/90 flex items-center gap-1">
                <IndianRupee className="w-3.5 h-3.5 text-amber-200" />
                <span>{lang === 'hi' ? 'संयुक्त शेष बकाया' : 'Combined Balance Due'}</span>
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-amber-200 mt-1">
                {formatCurrency(familyTotals.totalPending)}
              </div>
              <div className="text-[10px] text-white/90 mt-0.5">
                {familyTotals.totalPending === 0
                  ? lang === 'hi'
                    ? '✅ सभी बच्चों की फीस पूर्ण जमा!'
                    : '✅ All siblings fully paid!'
                  : lang === 'hi'
                  ? `सभी ${siblings.length} बच्चों का कुल बकाया`
                  : `Total pending across ${siblings.length} children`}
              </div>
            </div>
          </div>
        </div>

        {/* All Siblings Side-by-Side Cards (Click any child to open their full individual dashboard) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-black text-[#7a1e14] flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#D90429]" />
              <span>
                {lang === 'hi'
                  ? 'प्रत्येक बच्चे का तुलनात्मक विवरण (क्लिक करके अलग डैशबोर्ड खोलें)'
                  : 'All Siblings Side-by-Side (Click Any Child for Full Dashboard)'}
              </span>
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {childRows.map((row) => (
              <div
                key={row.student.id}
                className="bg-white rounded-2xl border-2 border-blue-200 hover:border-[#0018A8] p-4 shadow-xs transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3.5">
                  {row.photo ? (
                    <img
                      src={row.photo}
                      alt={row.student.firstName}
                      className="w-16 h-18 rounded-xl object-cover border-2 border-[#0018A8] shrink-0 bg-slate-50"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-16 h-18 rounded-xl bg-gradient-to-br from-[#0B1D51] to-[#0018A8] text-amber-300 font-black text-xl flex flex-col items-center justify-center shrink-0">
                      <UserIcon className="w-6 h-6" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-base font-black text-[#0B1D51] truncate">
                        {row.student.firstName} {row.student.lastName}
                      </h4>
                      <span className="px-2 py-0.5 rounded-md bg-blue-100 text-[#0018A8] text-[11px] font-black shrink-0">
                        {row.student.className}-{row.student.section}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 font-mono mt-0.5">
                      Adm: {row.student.admissionNo} · Roll: {row.student.rollNo || '—'} · {row.villageName}
                    </p>

                    {/* 3 Mini Metric Boxes */}
                    <div className="grid grid-cols-3 gap-2 mt-2.5 text-center">
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                        <div className="text-[10px] font-bold text-emerald-700">
                          {lang === 'hi' ? 'उपस्थिति' : 'Attendance'}
                        </div>
                        <div className="text-sm font-black font-mono text-emerald-900">
                          {row.attendancePct}%
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-blue-50 border border-blue-200">
                        <div className="text-[10px] font-bold text-blue-700">
                          {lang === 'hi' ? 'जमा फीस' : 'Paid Fee'}
                        </div>
                        <div className="text-xs sm:text-sm font-black font-mono text-blue-950">
                          {formatCurrency(row.totalPaid)}
                        </div>
                      </div>
                      <div
                        className={`p-2 rounded-lg border ${
                          row.balanceDue > 0
                            ? 'bg-rose-50 border-rose-200'
                            : 'bg-emerald-50 border-emerald-200'
                        }`}
                      >
                        <div
                          className={`text-[10px] font-bold ${
                            row.balanceDue > 0 ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {lang === 'hi' ? 'शेष बकाया' : 'Balance'}
                        </div>
                        <div
                          className={`text-xs sm:text-sm font-black font-mono ${
                            row.balanceDue > 0 ? 'text-rose-900' : 'text-emerald-900'
                          }`}
                        >
                          {formatCurrency(row.balanceDue)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px] text-slate-600">
                      <span>
                        🏆 {lang === 'hi' ? 'नवीनतम रिजल्ट:' : 'Latest Result:'}{' '}
                        {row.canViewPortalResult ? (
                          <strong className="text-[#0B1D51]">
                            {row.latestExamPct !== null
                              ? `${row.latestExamPct}% (${row.latestExamGrade})`
                              : lang === 'hi'
                              ? 'अंक प्रतीक्षित'
                              : 'Pending'}
                          </strong>
                        ) : (
                          <a
                            href={getLiveOnlineResultUrl()}
                            className="font-extrabold text-[#0018A8] underline decoration-dotted hover:text-[#D90429]"
                          >
                            {lang === 'hi' ? 'ऑनलाइन रिजल्ट पोर्टल पर देखें' : 'View on Online Result Portal'}
                          </a>
                        )}
                      </span>
                      <span>
                        📚 {lang === 'hi' ? 'गृहकार्य:' : 'Homework:'}{' '}
                        <strong className="text-[#0018A8]">{row.homeworkCount}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quick Direct Jump Multi-Color 3D Glossy Buttons to this Child's Individual Modules */}
                <div className="pt-2.5 border-t border-[#efe0c2] flex flex-wrap items-center justify-between gap-2 no-print">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectChild(row.student.id, 'student_attendance')}
                      className="mmps-btn-3d-sm mmps-no-3d px-2.5 py-1 rounded-full bg-gradient-to-b from-[#34d399] via-[#10b981] to-[#047857] text-white border border-emerald-200/80 text-[10.5px] font-black cursor-pointer"
                    >
                      📅 {lang === 'hi' ? 'उपस्थिति' : 'Attendance'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectChild(row.student.id, 'student_fees')}
                      className="mmps-btn-3d-sm mmps-no-3d px-2.5 py-1 rounded-full bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#b45309] text-[#3b1506] border border-amber-200 text-[10.5px] font-black cursor-pointer"
                    >
                      💰 {lang === 'hi' ? 'फीस' : 'Fees'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectChild(row.student.id, 'student_admit_card')}
                      className="mmps-btn-3d-sm mmps-no-3d px-2.5 py-1 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border border-sky-200/80 text-[10.5px] font-black cursor-pointer"
                    >
                      🎫 {lang === 'hi' ? 'प्रवेश पत्र' : 'Admit Card'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectChild(row.student.id, 'student_report_card')}
                      className="mmps-btn-3d-sm mmps-no-3d px-2.5 py-1 rounded-full bg-gradient-to-b from-[#c084fc] via-[#9333ea] to-[#581c87] text-white border border-purple-200/80 text-[10.5px] font-black cursor-pointer"
                    >
                      🏆 {lang === 'hi' ? 'रिजल्ट' : 'Result'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectChild(row.student.id, 'student_overview')}
                    className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#fb7185] via-[#D90429] to-[#881337] text-white border border-rose-200/80 text-[11px] font-black cursor-pointer"
                  >
                    <span>{lang === 'hi' ? 'पूरा डैशबोर्ड' : 'Full Dashboard'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Combined Family Fee Breakdown Table */}
        <div className="bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h3 className="text-sm sm:text-base font-black text-[#0B1D51] flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-[#D90429]" />
            <span>
              {lang === 'hi'
                ? 'संयुक्त परिवार फीस तालिका (Combined Family Fee Ledger)'
                : 'Combined Family Fee Breakdown Table'}
            </span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#0B1D51] text-white text-left">
                  <th className="p-2.5 rounded-tl-lg">{lang === 'hi' ? 'विद्यार्थी' : 'Student'}</th>
                  <th className="p-2.5">{lang === 'hi' ? 'कक्षा' : 'Class'}</th>
                  <th className="p-2.5 text-right">{lang === 'hi' ? 'वार्षिक फीस' : 'Annual Fee'}</th>
                  <th className="p-2.5 text-right">{lang === 'hi' ? 'पिछला बकाया' : 'Prev Dues'}</th>
                  <th className="p-2.5 text-right">{lang === 'hi' ? 'छूट' : 'Discount'}</th>
                  <th className="p-2.5 text-right">{lang === 'hi' ? 'कुल देय' : 'Net Payable'}</th>
                  <th className="p-2.5 text-right">{lang === 'hi' ? 'जमा' : 'Paid'}</th>
                  <th className="p-2.5 text-right rounded-tr-lg">{lang === 'hi' ? 'शेष बकाया' : 'Balance'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {childRows.map((row) => (
                  <tr key={row.student.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-extrabold text-slate-900">
                      {row.student.firstName} {row.student.lastName}
                    </td>
                    <td className="p-2.5 text-slate-600 font-semibold">
                      {row.student.className}-{row.student.section}
                    </td>
                    <td className="p-2.5 text-right font-mono">{formatCurrency(row.annualClassFee)}</td>
                    <td className="p-2.5 text-right font-mono">{formatCurrency(row.previousDues)}</td>
                    <td className="p-2.5 text-right font-mono text-emerald-700">
                      -{formatCurrency(row.discount)}
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(row.netPayableTotal)}
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold text-emerald-700">
                      {formatCurrency(row.totalPaid)}
                    </td>
                    <td
                      className={`p-2.5 text-right font-mono font-black ${
                        row.balanceDue > 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(row.balanceDue)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-amber-50 font-black text-[#0B1D51] border-t-2 border-[#0B1D51]">
                  <td className="p-2.5" colSpan={5}>
                    {lang === 'hi'
                      ? `कुल परिवार योग (${siblings.length} भाई-बहन)`
                      : `FAMILY GRAND TOTAL (${siblings.length} Siblings)`}
                  </td>
                  <td className="p-2.5 text-right font-mono">
                    {formatCurrency(familyTotals.totalNetPayable)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-emerald-700">
                    {formatCurrency(familyTotals.totalPaid)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-rose-700">
                    {formatCurrency(familyTotals.totalPending)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Combined Family Receipts History */}
          {familyTotals.allReceipts.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <h4 className="text-xs font-black text-slate-800">
                {lang === 'hi'
                  ? `🧾 सभी बच्चों की जमा रसीदें (${familyTotals.allReceipts.length})`
                  : `🧾 Combined Fee Receipts History (${familyTotals.allReceipts.length})`}
              </h4>
              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0">
                    <tr>
                      <th className="p-2 text-left">{lang === 'hi' ? 'दिनांक' : 'Date'}</th>
                      <th className="p-2 text-left">{lang === 'hi' ? 'रसीद क्र.' : 'Receipt No'}</th>
                      <th className="p-2 text-left">{lang === 'hi' ? 'बच्चा / कक्षा' : 'Child / Class'}</th>
                      <th className="p-2 text-left">{lang === 'hi' ? 'माध्यम' : 'Mode'}</th>
                      <th className="p-2 text-right">{lang === 'hi' ? 'जमा राशि' : 'Paid'}</th>
                      <th className="p-2 text-right no-print">{lang === 'hi' ? 'रसीद' : 'Receipt'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {familyTotals.allReceipts.map((item, idx) => (
                      <tr key={`${item.record.id}_${item.childName}_${idx}`}>
                        <td className="p-2 font-mono">{formatDateDMY(item.record.paymentDate)}</td>
                        <td className="p-2 font-mono font-bold text-[#0018A8]">
                          {item.record.receiptNo}
                        </td>
                        <td className="p-2 font-bold text-slate-800">
                          {item.childName}{' '}
                          <span className="text-[10px] text-slate-500 font-normal">
                            ({item.childClass})
                          </span>
                        </td>
                        <td className="p-2 text-slate-600">{item.record.paymentMode}</td>
                        <td className="p-2 text-right font-mono font-black text-emerald-700">
                          {formatCurrency(item.studentPaidAmount)}
                        </td>
                        <td className="p-2 text-right no-print">
                          <button
                            type="button"
                            onClick={() => openReceiptFromFeeRow(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10.5px] font-bold cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <Download className="w-3 h-3" />
                            <span>{lang === 'hi' ? 'देखें / PDF' : 'View / PDF'}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* COMBINED FAMILY ONLINE UPI FEE PAYMENT (1 UPI TRANSFER FOR ALL SIBLINGS) */}
      {siblings[0] && (
        <div id="combined-family-online-pay" className="no-print relative z-10">
          <StudentOnlineFeePayCard
            student={siblings[0]}
            balanceDue={familyTotals.totalPending}
            activeSession={activeSession}
            familyId={sharedFamilyId}
            familySiblings={childRows.map((r) => ({
              student: r.student,
              balanceDue: r.balanceDue,
            }))}
            onViewApprovedReceipt={openCombinedOnlineReceipt}
            onPrintApprovedReceipt={(req) => {
              openCombinedOnlineReceipt(req);
            }}
          />
        </div>
      )}

      {/* Combined Homework & Exam Timetable Feed Across All Siblings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 no-print">
        {/* Combined Homework */}
        <div className="bg-white rounded-2xl border-2 border-emerald-200 p-4 shadow-xs space-y-3">
          <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-700" />
            <span>
              {lang === 'hi'
                ? `📚 सभी बच्चों का संयुक्त गृहकार्य (${combinedHomeworks.length})`
                : `📚 Combined Homework Feed (${combinedHomeworks.length})`}
            </span>
          </h3>
          {combinedHomeworks.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              {lang === 'hi'
                ? 'अभी किसी भी बच्चे की कक्षा का गृहकार्य दर्ज नहीं है।'
                : 'No homework assigned yet for linked children.'}
            </p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {combinedHomeworks.map(({ hw, childNames }) => (
                <div
                  key={hw.id}
                  className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-black text-slate-900">
                      {hw.subject}: {hw.title}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-amber-300 text-[10px] font-bold">
                      {childNames.join(', ')} ({hw.className})
                    </span>
                  </div>
                  <HomeworkTextDisplay
                    textHi={hw.textHi}
                    textEn={hw.textEn}
                    description={hw.description}
                    lang={lang}
                    compact
                  />
                  <div className="text-[10px] text-slate-500 font-mono">
                    {lang === 'hi' ? 'अंतिम तिथि:' : 'Due:'} {formatDateDMY(hw.dueDate)}
                  </div>
                  {hw.attachments && hw.attachments.length > 0 && (
                    <HomeworkAttachmentList
                      attachments={hw.attachments}
                      lang={lang}
                      homeworkTitle={`${hw.className} - ${hw.subject}: ${hw.title}`}
                      compact
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Combined Exam Schedule */}
        <div className="bg-white rounded-2xl border-2 border-indigo-200 p-4 shadow-xs space-y-3">
          <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-indigo-700" />
            <span>
              {lang === 'hi'
                ? `🗓️ सभी बच्चों की परीक्षा समय-सारणी (${combinedExamSchedules.length})`
                : `🗓️ Combined Exam Time-Table (${combinedExamSchedules.length})`}
            </span>
          </h3>
          {combinedExamSchedules.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              {lang === 'hi'
                ? 'अभी कोई आगामी परीक्षा समय-सारणी दर्ज नहीं है।'
                : 'No upcoming exam schedules found for linked children.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {combinedExamSchedules.map(({ sch, examTitle, studentsForClass }) => (
                <div
                  key={sch.id}
                  className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-black text-[#0B1D51]">
                      {sch.subject}{' '}
                      <span className="text-[10px] font-semibold text-slate-500">
                        ({examTitle})
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-indigo-900">
                      📅 {formatDateDMY(sch.examDate)}{' '}
                      {sch.startTime ? `· ⏰ ${sch.startTime}${sch.endTime ? ` - ${sch.endTime}` : ''}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {studentsForClass.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectChild(s.id, 'student_admit_card')}
                        className="mmps-btn-3d-sm mmps-no-3d px-2.5 py-1 rounded-full bg-gradient-to-b from-[#818cf8] via-[#4f46e5] to-[#312e81] text-white border border-indigo-200/80 text-[10px] font-black cursor-pointer inline-flex items-center gap-1"
                      >
                        <Award className="w-3 h-3 text-amber-300" />
                        <span>
                          {s.firstName} ({s.className})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {/* COMBINED FAMILY OFFICIAL RECEIPT PREVIEW & PDF DOWNLOAD MODAL */}
      {previewFamilyReceipt && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print"
          onClick={() => setPreviewFamilyReceipt(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border-2 border-[#0B1D51] overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0B1D51] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span className="text-xs sm:text-sm font-black">
                  {lang === 'hi'
                    ? `संयुक्त परिवार फीस रसीद — ${previewFamilyReceipt.receiptNo}`
                    : `Combined Family Fee Receipt — ${previewFamilyReceipt.receiptNo}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingFamilyPdf}
                  onClick={() => void handleDownloadFamilyReceiptPdf()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {savingFamilyPdf
                      ? lang === 'hi'
                        ? 'डाउनलोड हो रहा है...'
                        : 'Saving...'
                      : lang === 'hi'
                      ? 'PDF डाउनलोड'
                      : 'Download PDF'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={savingFamilyPdf}
                  onClick={() => void handleDownloadFamilyReceiptJpeg()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'HD JPEG' : 'HD JPEG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printElementWithStyles(
                      familyReceiptRef.current,
                      `Family_Fee_Receipt_${previewFamilyReceipt.receiptNo}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFamilyReceipt(null)}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 bg-slate-100 max-h-[80vh] overflow-y-auto">
              <div
                ref={familyReceiptRef}
                className="relative bg-white border-[3px] border-double border-[#0B1D51] rounded-xl p-4 sm:p-5 text-slate-900 overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0B1D51] pb-3 mb-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={
                        resolveDocumentLogo(coreDirectory.settings, mediaCache) ||
                        DEFAULT_DOCUMENT_CREST_LOGO
                      }
                      alt="School Crest"
                      className="w-14 h-14 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <img
                        src={schoolLogo || DEFAULT_SCHOOL_CREST}
                        alt={coreDirectory.settings.schoolName}
                        className="h-11 sm:h-13 w-auto max-w-full object-contain object-left block"
                        referrerPolicy="no-referrer"
                      />
                      <p className="text-[11px] font-bold text-[#1e3a8a] mt-0.5">
                        {coreDirectory.settings.address}, {coreDirectory.settings.district} ({coreDirectory.settings.state})
                      </p>
                      <p className="text-[10px] text-slate-500 font-semibold">
                        Session: {activeSession} · {sharedFamilyId ? `Family ID: ${sharedFamilyId}` : `Mobile: ${primaryMobile}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="inline-block bg-[#0B1D51] text-white px-2.5 py-1 rounded text-[11px] font-black">
                      संयुक्त परिवार रसीद / FAMILY RECEIPT
                    </div>
                    <div className="mt-1 text-xs font-mono font-black text-[#D90429]">
                      No: {previewFamilyReceipt.receiptNo}
                    </div>
                    <div className="text-[11px] text-slate-600 font-semibold">
                      Date: {formatDateDMY(previewFamilyReceipt.paymentDate)}
                    </div>
                  </div>
                </div>

                {previewFamilyReceipt.isOnlineVerified && (
                  <div className="mb-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-black text-emerald-900">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      {lang === 'hi'
                        ? 'एडमिन द्वारा स्वीकृत ऑनलाइन UPI संयुक्त भुगतान (Verified ✓)'
                        : 'Admin Verified Online UPI Combined Payment ✓'}
                    </span>
                    {previewFamilyReceipt.utrNumber && (
                      <span className="font-mono font-bold text-emerald-950 bg-white px-2 py-0.5 rounded border border-emerald-200">
                        UTR: {previewFamilyReceipt.utrNumber}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs mb-3">
                  <div>
                    <span className="text-slate-500 font-semibold">पिता / अभिभावक: </span>
                    <strong className="text-[#0B1D51]">{siblings[0]?.fatherName || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">भुगतान माध्यम: </span>
                    <strong>{previewFamilyReceipt.paymentMode}</strong>
                  </div>
                </div>

                <table className="w-full text-xs border-collapse mb-3.5">
                  <thead>
                    <tr className="bg-[#0B1D51] text-white">
                      <th className="py-2 px-2.5 text-left border border-[#0B1D51]">#</th>
                      <th className="py-2 px-2.5 text-left border border-[#0B1D51]">
                        विद्यार्थी का नाम (Student)
                      </th>
                      <th className="py-2 px-2.5 text-left border border-[#0B1D51]">प्रवेश क्र.</th>
                      <th className="py-2 px-2.5 text-left border border-[#0B1D51]">कक्षा</th>
                      <th className="py-2 px-2.5 text-right border border-[#0B1D51]">
                        जमा राशि (₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewFamilyReceipt.items.map((it, i) => (
                      <tr key={`${it.admissionNo}_${i}`}>
                        <td className="py-2 px-2.5 border border-slate-300 font-mono">{i + 1}</td>
                        <td className="py-2 px-2.5 border border-slate-300 font-bold text-[#0B1D51]">
                          {it.studentName}
                        </td>
                        <td className="py-2 px-2.5 border border-slate-300 font-mono">
                          {it.admissionNo || '—'}
                        </td>
                        <td className="py-2 px-2.5 border border-slate-300">{it.className}</td>
                        <td className="py-2 px-2.5 border border-slate-300 text-right font-mono font-black text-emerald-800">
                          {formatCurrency(it.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-emerald-50 text-sm">
                      <td
                        colSpan={4}
                        className="py-2.5 px-2.5 border border-emerald-600 font-black text-emerald-900"
                      >
                        परिवार कुल जमा राशि (Combined Grand Total)
                      </td>
                      <td className="py-2.5 px-2.5 border border-emerald-600 text-right font-mono font-black text-emerald-900">
                        {formatCurrency(
                          previewFamilyReceipt.items.reduce((s, it) => s + it.amount, 0)
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {previewFamilyReceipt.remarks && (
                  <div className="mb-3 px-3 py-2 rounded-lg bg-amber-50/70 border border-dashed border-[#0B1D51] text-[11px] text-slate-700 font-semibold">
                    <span className="font-black text-[#0B1D51]">विवरण: </span>
                    {previewFamilyReceipt.remarks}
                  </div>
                )}

                <div className="flex items-end justify-between gap-3 pt-3 border-t border-dashed border-slate-300 text-[11px]">
                  <div className="text-slate-600">
                    <div>
                      Approved By: <strong className="text-slate-800">{previewFamilyReceipt.collectedBy}</strong>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Official combined digital family receipt.
                    </div>
                  </div>
                  <div className="text-center shrink-0">
                    <div className="h-5" />
                    <div className="font-black text-[#0B1D51] border-t border-[#0B1D51] pt-1">
                      अधिकृत हस्ताक्षर (Authorized Signatory)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
