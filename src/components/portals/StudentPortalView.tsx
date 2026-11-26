import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  GraduationCap,
  IdCard,
  IndianRupee,
  LogOut,
  MapPin,
  Megaphone,
  Phone,
  Printer,
  Send,
  User as UserIcon,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useErp } from '../../context/ErpContext';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  generateId,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import {
  printElementWithStyles,
  printHtmlDocument,
  saveElementToPdf,
} from '../../lib/printUtils';
import { FeeRecord } from '../../types/erp';

export const STUDENT_PORTAL_TABS = [
  {
    id: 'student_overview',
    labelHi: '1. मेरी प्रोफ़ाइल व आईडी कार्ड',
    labelEn: '1. My Profile & ID Card',
    icon: IdCard,
  },
  {
    id: 'student_attendance',
    labelHi: '2. उपस्थिति व प्रतिशत (%)',
    labelEn: '2. Attendance & %',
    icon: CalendarCheck,
  },
  {
    id: 'student_fees',
    labelHi: '3. फीस रिकॉर्ड व रसीदें',
    labelEn: '3. Fee Record & Receipts',
    icon: IndianRupee,
  },
  {
    id: 'student_admit_card',
    labelHi: '4. परीक्षा प्रवेश पत्र (Admit Card)',
    labelEn: '4. Exam Admit Card',
    icon: FileText,
  },
  {
    id: 'student_report_card',
    labelHi: '5. प्रगति पत्रक (Report Card)',
    labelEn: '5. Report Card / Result',
    icon: Award,
  },
  {
    id: 'student_homework',
    labelHi: '6. गृहकार्य, समय-सारणी व सूचनाएं',
    labelEn: '6. Homework, Timetable & Leave',
    icon: BookOpen,
  },
] as const;

export type StudentPortalTabId = (typeof STUDENT_PORTAL_TABS)[number]['id'];

export const StudentPortalView: React.FC = () => {
  const {
    user,
    member,
    userRole,
    lang,
    setLang,
    activeSession,
    setActiveSession,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    accessControl,
    mediaCache,
    updateAcademicOps,
    signOut,
  } = useErp();

  const idCardRef = useRef<HTMLDivElement>(null);
  const admitCardRef = useRef<HTMLDivElement>(null);
  const reportCardRef = useRef<HTMLDivElement>(null);

  // Determine which student panels Super Admin has allowed for STUDENT role
  const allowedStudentTabs = useMemo(() => {
    const configured = accessControl.permissions?.STUDENT;
    if (Array.isArray(configured) && configured.length > 0) {
      const filtered = STUDENT_PORTAL_TABS.filter((tab) => configured.includes(tab.id));
      if (filtered.length > 0) return filtered;
    }
    return [...STUDENT_PORTAL_TABS];
  }, [accessControl.permissions]);

  const [activeTab, setActiveTab] = useState<string>(
    () => allowedStudentTabs[0]?.id || 'student_overview'
  );

  // Resolve the logged-in Student record
  const currentStudent = useMemo(() => {
    const list = studentsData.students;
    if (list.length === 0) return null;

    const entityId = (member?.entityId || '').trim();
    const loginId = (member?.loginId || member?.authEmailKey || '').trim().toLowerCase();
    const dispName = (member?.displayName || user?.displayName || '').trim().toLowerCase();

    return (
      list.find((s) => entityId && s.id === entityId) ||
      list.find((s) => loginId && s.admissionNo.trim().toLowerCase() === loginId) ||
      list.find((s) => loginId && `stu${s.id.slice(-4)}`.toLowerCase() === loginId) ||
      list.find(
        (s) =>
          dispName &&
          `${s.firstName} ${s.lastName}`.trim().toLowerCase() === dispName
      ) ||
      null
    );
  }, [studentsData.students, member, user]);

  // Exam selection state for Admit Card & Report Card
  const studentClassExams = useMemo(() => {
    if (!currentStudent) return [];
    const matching = academicOps.exams.filter(
      (ex) =>
        ex.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase() ||
        ex.className === 'ALL'
    );
    return matching.length > 0 ? matching : academicOps.exams;
  }, [academicOps.exams, currentStudent]);

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const activeExam = useMemo(() => {
    if (selectedExamId) {
      const found = studentClassExams.find((e) => e.id === selectedExamId);
      if (found) return found;
    }
    return studentClassExams[studentClassExams.length - 1] || studentClassExams[0] || null;
  }, [studentClassExams, selectedExamId]);

  // Leave request form state
  const [leaveFrom, setLeaveFrom] = useState(todayIso());
  const [leaveTo, setLeaveTo] = useState(todayIso());
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveNotice, setLeaveNotice] = useState<string | null>(null);

  const schoolLogo = resolveMediaUri(
    coreDirectory.settings.logoPath,
    mediaCache,
    DEFAULT_SCHOOL_CREST
  );

  const studentPhoto = resolveMediaUri(
    currentStudent?.photoUrl || member?.photoUrl,
    mediaCache,
    undefined
  );

  // Attendance Calculation for this student
  const attendanceStats = useMemo(() => {
    if (!currentStudent) {
      return {
        records: [],
        total: 0,
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
        percentage: 0,
        monthlyMap: [] as Array<{
          month: string;
          total: number;
          present: number;
          absent: number;
          leave: number;
          percent: number;
        }>,
      };
    }
    const records = academicOps.studentAttendance
      .filter((r) => r.studentId === currentStudent.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    const total = records.length;
    const present = records.filter((r) => r.status === 'PRESENT').length;
    const late = records.filter((r) => r.status === 'LATE').length;
    const absent = records.filter((r) => r.status === 'ABSENT').length;
    const leave = records.filter((r) => r.status === 'LEAVE').length;
    const effectivePresent = present + late;
    const percentage = total > 0 ? Math.round((effectivePresent / total) * 1000) / 10 : 0;

    const byMonth = new Map<
      string,
      { total: number; present: number; absent: number; leave: number }
    >();
    records.forEach((r) => {
      const ym = (r.date || '').slice(0, 7) || 'Unknown';
      const cur = byMonth.get(ym) || { total: 0, present: 0, absent: 0, leave: 0 };
      cur.total += 1;
      if (r.status === 'PRESENT' || r.status === 'LATE') cur.present += 1;
      else if (r.status === 'ABSENT') cur.absent += 1;
      else cur.leave += 1;
      byMonth.set(ym, cur);
    });

    const monthlyMap = Array.from(byMonth.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([month, m]) => ({
        month,
        ...m,
        percent: m.total > 0 ? Math.round((m.present / m.total) * 100) : 0,
      }));

    return { records, total, present, absent, late, leave, percentage, monthlyMap };
  }, [academicOps.studentAttendance, currentStudent]);

  // Fee Calculation & Receipts for this student
  const feeStats = useMemo(() => {
    if (!currentStudent) {
      return {
        villageName: 'Nagora',
        annualClassFee: 0,
        previousDues: 0,
        discount: 0,
        netPayableTotal: 0,
        totalPaid: 0,
        balanceDue: 0,
        receipts: [] as Array<{
          record: FeeRecord;
          studentPaidAmount: number;
          studentBalanceAfter?: number;
        }>,
      };
    }

    const stuId = currentStudent.id;
    const villageName =
      studentsData.studentRouteMap?.[stuId] ||
      currentStudent.villageCategory ||
      currentStudent.busRouteId ||
      'Nagora';

    // Look up Village × Class Fee Matrix
    const matchedGroup = coreDirectory.routeFeeGroups?.find(
      (g) => g.name.trim().toLowerCase() === villageName.trim().toLowerCase()
    );
    const matrixFee = matchedGroup?.classFees?.[currentStudent.className] || 0;
    const structureFee =
      financeData.feeStructures.find(
        (fs) => fs.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase()
      )?.totalAnnualFee || 0;
    const customFee = studentsData.studentCustomFees?.[stuId] || 0;

    const annualClassFee = customFee > 0 ? customFee : matrixFee > 0 ? matrixFee : structureFee;
    const previousDues = Number(studentsData.studentPreviousDues?.[stuId] || 0);
    const concessionDiscount =
      currentStudent.isFeeConcession && currentStudent.concessionPercent > 0
        ? Math.round((annualClassFee * currentStudent.concessionPercent) / 100)
        : 0;
    const manualDiscount = Number(studentsData.studentDiscounts?.[stuId] || 0);
    const discount = Math.max(concessionDiscount, manualDiscount);

    // Find all fee records belonging to this student (direct or inside siblingItems)
    const receipts: Array<{
      record: FeeRecord;
      studentPaidAmount: number;
      studentBalanceAfter?: number;
    }> = [];

    financeData.feeRecords.forEach((rec) => {
      if (rec.isSiblingCombined && Array.isArray(rec.siblingItems) && rec.siblingItems.length > 0) {
        const sibItem = rec.siblingItems.find(
          (item) =>
            item.studentId === stuId ||
            (currentStudent.admissionNo &&
              item.admissionNo.trim().toLowerCase() ===
                currentStudent.admissionNo.trim().toLowerCase())
        );
        if (sibItem) {
          const paidForStu = Number(sibItem.paidNowAmount ?? sibItem.netAmount ?? 0);
          receipts.push({
            record: rec,
            studentPaidAmount: paidForStu,
            studentBalanceAfter: sibItem.balanceAfterPayment,
          });
          return;
        }
      }
      if (
        rec.studentId === stuId ||
        (currentStudent.admissionNo &&
          rec.admissionNo.trim().toLowerCase() === currentStudent.admissionNo.trim().toLowerCase())
      ) {
        receipts.push({
          record: rec,
          studentPaidAmount: Number(rec.amount || 0),
          studentBalanceAfter: rec.balanceAfterPayment,
        });
      }
    });

    receipts.sort((a, b) => (b.record.paymentDate || '').localeCompare(a.record.paymentDate || ''));

    const totalPaid = receipts.reduce((sum, r) => sum + r.studentPaidAmount, 0);
    const netPayableTotal = Math.max(0, annualClassFee + previousDues - discount);
    const balanceDue = Math.max(0, netPayableTotal - totalPaid);

    return {
      villageName,
      annualClassFee,
      previousDues,
      discount,
      netPayableTotal,
      totalPaid,
      balanceDue,
      receipts,
    };
  }, [currentStudent, studentsData, coreDirectory.routeFeeGroups, financeData]);

  // Exam Schedule & Marks for Active Exam
  const examData = useMemo(() => {
    if (!currentStudent || !activeExam) {
      return {
        schedules: [],
        marksRows: [],
        totalMax: 0,
        totalObtained: 0,
        percentage: 0,
        grade: '—',
        division: '—',
        isPass: true,
      };
    }

    const schedules = (academicOps.examSchedules || [])
      .filter(
        (sch) =>
          sch.examId === activeExam.id &&
          sch.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase()
      )
      .sort((a, b) => (a.examDate || '').localeCompare(b.examDate || ''));

    const studentMarks = academicOps.examMarks.filter(
      (m) => m.examId === activeExam.id && m.studentId === currentStudent.id
    );

    const subjectNames = Array.from(
      new Set([
        ...coreDirectory.subjects.map((s) => s.name),
        ...schedules.map((s) => s.subject),
        ...studentMarks.map((m) => m.subject),
      ])
    ).filter(Boolean);

    const marksRows = subjectNames.map((subj) => {
      const m = studentMarks.find(
        (item) => item.subject.trim().toLowerCase() === subj.trim().toLowerCase()
      );
      const sch = schedules.find(
        (item) => item.subject.trim().toLowerCase() === subj.trim().toLowerCase()
      );
      const maxTheory = m?.maxTheoryMarks ?? sch?.maxTheoryMarks ?? 80;
      const maxPractical = m?.maxPracticalMarks ?? sch?.maxPracticalMarks ?? 20;
      const maxTotal = m?.maxMarks ?? maxTheory + maxPractical;
      const theory = m?.theoryMarks ?? (m ? m.obtainedMarks : undefined);
      const practical = m?.practicalMarks ?? 0;
      const obtained = m ? m.obtainedMarks : 0;
      const pct = maxTotal > 0 ? Math.round((obtained / maxTotal) * 100) : 0;
      const grade =
        pct >= 90
          ? 'A+'
          : pct >= 75
          ? 'A'
          : pct >= 60
          ? 'B'
          : pct >= 45
          ? 'C'
          : pct >= 33
          ? 'D'
          : 'E';

      return {
        subject: subj,
        hasEntry: Boolean(m),
        maxTheory,
        maxPractical,
        maxTotal,
        theory,
        practical,
        obtained,
        isAbsent: Boolean(m?.isAbsent),
        grade: m?.grade || (m ? grade : '—'),
        passThreshold: Math.ceil(maxTotal * ((activeExam.passingPercent || 33) / 100)),
      };
    });

    const enteredRows = marksRows.filter((r) => r.hasEntry);
    const rowsToSum = enteredRows.length > 0 ? enteredRows : marksRows;
    const totalMax = rowsToSum.reduce((s, r) => s + r.maxTotal, 0);
    const totalObtained = rowsToSum.reduce((s, r) => s + r.obtained, 0);
    const percentage =
      enteredRows.length > 0 && totalMax > 0
        ? Math.round((totalObtained / totalMax) * 1000) / 10
        : 0;

    const grade =
      enteredRows.length === 0
        ? '—'
        : percentage >= 85
        ? 'A+'
        : percentage >= 75
        ? 'A'
        : percentage >= 60
        ? 'B'
        : percentage >= 45
        ? 'C'
        : percentage >= 33
        ? 'D'
        : 'F';

    const division =
      enteredRows.length === 0
        ? 'Result Awaited'
        : percentage >= 60
        ? 'First Division (प्रथम श्रेणी)'
        : percentage >= 45
        ? 'Second Division (द्वितीय श्रेणी)'
        : percentage >= 33
        ? 'Third Division (तृतीय श्रेणी)'
        : 'Supplementary / Needs Improvement';

    const isPass =
      enteredRows.length === 0 ||
      enteredRows.every((r) => !r.isAbsent && r.obtained >= r.passThreshold);

    return {
      schedules,
      marksRows,
      totalMax,
      totalObtained,
      percentage,
      grade,
      division,
      isPass,
    };
  }, [currentStudent, activeExam, academicOps.examSchedules, academicOps.examMarks, coreDirectory.subjects]);

  // Homework, Timetable & Notices for Student's Class
  const classHomework = useMemo(() => {
    if (!currentStudent) return [];
    return coreDirectory.homework
      .filter(
        (hw) =>
          hw.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase() &&
          (!hw.section || hw.section === 'ALL' || hw.section === currentStudent.section)
      )
      .sort((a, b) => (b.assignedDate || '').localeCompare(a.assignedDate || ''));
  }, [coreDirectory.homework, currentStudent]);

  const classTimetable = useMemo(() => {
    if (!currentStudent) return [];
    return academicOps.timetableEntries
      .filter(
        (tt) =>
          tt.className.trim().toLowerCase() === currentStudent.className.trim().toLowerCase() &&
          (!tt.section || tt.section === currentStudent.section)
      )
      .sort((a, b) => a.periodNo - b.periodNo);
  }, [academicOps.timetableEntries, currentStudent]);

  const studentNotices = useMemo(() => {
    return coreDirectory.notices
      .filter((n) => !n.targetRole || n.targetRole === 'ALL' || n.targetRole === 'STUDENT')
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [coreDirectory.notices]);

  const myLeaveRequests = useMemo(() => {
    if (!currentStudent) return [];
    return academicOps.leaveRequests.filter(
      (lv) => lv.applicantType === 'STUDENT' && lv.applicantId === currentStudent.id
    );
  }, [academicOps.leaveRequests, currentStudent]);

  const handlePrintSingleReceipt = (
    rec: FeeRecord,
    studentPaidAmount: number,
    studentBalanceAfter?: number
  ) => {
    if (!currentStudent) return;
    const s = coreDirectory.settings;
    const html = `
      <div style="font-family: 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif; border: 3px double #0B1D51; border-radius: 14px; padding: 20px; background: #ffffff; color: #0f172a;">
        <div style="display:flex; align-items:center; justify-content:space-between; border-bottom: 2px solid #0B1D51; padding-bottom: 12px; margin-bottom: 14px;">
          <div style="display:flex; align-items:center; gap: 14px;">
            <img src="${schoolLogo}" alt="School Logo" style="height: 60px; object-fit: contain;" />
            <div>
              <h1 style="margin:0; font-size: 20px; font-weight: 900; color: #0B1D51;">${s.schoolName}</h1>
              <p style="margin:2px 0 0; font-size: 12px; font-weight: 700; color: #D90429;">${s.address}, ${s.district} (${s.state}) - ${s.pinCode}</p>
              <p style="margin:2px 0 0; font-size: 11px; color: #475569;">UDISE: ${s.uDiseCode || '—'} · Session: ${rec.academicYear || activeSession}</p>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="background:#0B1D51; color:#fff; padding:4px 12px; border-radius:6px; font-size:12px; font-weight:800;">आधिकारिक शुल्क रसीद / FEE RECEIPT</div>
            <p style="margin:4px 0 0; font-size:12px; font-family:monospace; font-weight:800; color:#D90429;">Receipt No: ${rec.receiptNo}</p>
            <p style="margin:2px 0 0; font-size:11px; color:#334155;">Date: ${rec.paymentDate}</p>
          </div>
        </div>

        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap: 8px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px; font-size:12px; margin-bottom:14px;">
          <div><strong>छात्र का नाम (Student Name):</strong> ${currentStudent.firstName} ${currentStudent.lastName}</div>
          <div><strong>प्रवेश क्र. (Admission No):</strong> ${currentStudent.admissionNo}</div>
          <div><strong>कक्षा व वर्ग (Class &amp; Sec):</strong> ${currentStudent.className} - ${currentStudent.section}</div>
          <div><strong>पिता का नाम (Father's Name):</strong> ${currentStudent.fatherName || '—'}</div>
          <div><strong>गाँव / रूट (Village Category):</strong> ${feeStats.villageName}</div>
          <div><strong>भुगतान माध्यम (Payment Mode):</strong> ${rec.paymentMode}</div>
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:16px;">
          <thead>
            <tr style="background:#0B1D51; color:#ffffff;">
              <th style="padding:8px 12px; text-align:left; border:1px solid #0B1D51;">विवरण (Particulars)</th>
              <th style="padding:8px 12px; text-align:right; border:1px solid #0B1D51;">राशि (Amount ₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:8px 12px; border:1px solid #cbd5e1; font-weight:700;">
                ${rec.feeType || 'School Tuition & Annual Fee'} ${rec.isSiblingCombined ? '(संयुक्त पारिवारिक रसीद में छात्र का हिस्सा)' : ''}
              </td>
              <td style="padding:8px 12px; border:1px solid #cbd5e1; text-align:right; font-weight:800; font-family:monospace;">
                ${formatCurrency(studentPaidAmount)}
              </td>
            </tr>
            ${
              studentBalanceAfter !== undefined
                ? `<tr style="background:#fffbeb;">
                    <td style="padding:8px 12px; border:1px solid #cbd5e1; font-weight:700; color:#b45309;">रसीद के बाद शेष बकाया (Balance After Payment)</td>
                    <td style="padding:8px 12px; border:1px solid #cbd5e1; text-align:right; font-weight:800; color:#b45309; font-family:monospace;">${formatCurrency(studentBalanceAfter)}</td>
                  </tr>`
                : ''
            }
          </tbody>
          <tfoot>
            <tr style="background:#ecfdf5; font-size:14px;">
              <td style="padding:10px 12px; border:1px solid #059669; font-weight:900; color:#065f46;">आज जमा कुल राशि (Total Paid Amount)</td>
              <td style="padding:10px 12px; border:1px solid #059669; text-align:right; font-weight:900; color:#065f46; font-family:monospace;">${formatCurrency(studentPaidAmount)}</td>
            </tr>
          </tfoot>
        </table>

        <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:24px; padding-top:12px; border-top:1px dashed #cbd5e1; font-size:11px;">
          <div>
            <p style="margin:0; color:#64748b;">Collected By: ${rec.collectedBy || 'School Office'}</p>
            <p style="margin:2px 0 0; color:#64748b;">Remarks: ${rec.remarks || 'Thank you for timely fee payment.'}</p>
          </div>
          <div style="text-align:center;">
            <div style="height:28px;"></div>
            <p style="margin:0; font-weight:800; color:#0B1D51; border-top:1px solid #0B1D51; padding-top:4px;">हस्ताक्षर एवं सील (Authorized Signatory)</p>
          </div>
        </div>
      </div>
    `;
    printHtmlDocument(`Fee_Receipt_${rec.receiptNo}_${currentStudent.firstName}`, html, {
      orientation: 'PORTRAIT',
      perPage: 1,
    });
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent || !leaveReason.trim()) return;
    const item = {
      id: generateId('lv'),
      applicantType: 'STUDENT' as const,
      applicantId: currentStudent.id,
      applicantName: `${currentStudent.firstName} ${currentStudent.lastName}`,
      classOrRole: `${currentStudent.className}-${currentStudent.section}`,
      fromDate: leaveFrom,
      toDate: leaveTo,
      reason: leaveReason.trim(),
      status: 'PENDING' as const,
      createdAt: todayIso(),
    };
    updateAcademicOps((prev) => ({
      ...prev,
      leaveRequests: [item, ...prev.leaveRequests],
    }));
    setLeaveReason('');
    setLeaveNotice(
      lang === 'hi'
        ? '✅ आपका अवकाश आवेदन विद्यालय कार्यालय को भेज दिया गया है।'
        : '✅ Your leave application has been submitted to the school office.'
    );
    setTimeout(() => setLeaveNotice(null), 5000);
  };

  const displayLoginId =
    currentStudent?.admissionNo ||
    member?.loginId ||
    member?.authEmailKey ||
    user?.email ||
    'STU-ID';

  const sessions = coreDirectory.sessions?.length
    ? coreDirectory.sessions
    : [
        { id: 's1', name: '2025-26', isActive: false },
        { id: 's2', name: '2026-27', isActive: true },
      ];

  return (
    <div className="h-screen w-full max-w-[100vw] overflow-hidden bg-gradient-to-br from-sky-100/90 via-indigo-50/80 to-rose-100/75 text-slate-900 flex flex-col">
      {/* Top Royal Accent Strip */}
      <div className="h-2 shrink-0 bg-gradient-to-r from-[#D90429] via-[#F59E0B] to-[#0018A8] no-print" />

      {/* Top Student Portal Header Bar Locked Inside Visible Screen: Session, Language, User Photo, Role, ID & Logout */}
      <header className="w-full max-w-full bg-white/95 backdrop-blur-md border-b-2 border-blue-200 px-2.5 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs shrink-0 z-30 no-print overflow-x-hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="bg-white rounded-xl p-1 border-2 border-amber-400 shadow-2xs shrink-0">
            <img
              src={schoolLogo}
              alt="Madani Memorial Public School"
              className="h-9 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h1 className="text-xs sm:text-sm font-black tracking-tight text-[#0B1D51] truncate">
                {lang === 'hi'
                  ? 'मदनी मेमोरियल पब्लिक स्कूल — छात्र पोर्टल'
                  : 'MADANI MEMORIAL PUBLIC SCHOOL — STUDENT PORTAL'}
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gradient-to-r from-[#0018A8] to-[#D90429] text-white text-[10px] font-extrabold shrink-0">
                <GraduationCap className="w-3 h-3" />
                <span>{lang === 'hi' ? 'छात्र पोर्टल' : 'Student Portal'}</span>
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-600 font-semibold truncate">
              {coreDirectory.settings.address}, {coreDirectory.settings.district} (M.P.)
            </p>
          </div>
        </div>

        {/* Right Side (Always Visible on Main Screen): Session + Language + Student Photo, Name, Role, ID & Logout */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end ml-auto">
          {/* Academic Session Selector */}
          <div className="flex items-center gap-1 bg-blue-50/90 border border-blue-200 rounded-lg px-2 py-1 shrink-0">
            <label
              htmlFor="student-session-select"
              className="text-[11px] font-extrabold text-slate-700 whitespace-nowrap"
            >
              {lang === 'hi' ? 'सत्र:' : 'Session:'}
            </label>
            <select
              id="student-session-select"
              value={activeSession}
              onChange={(e) => setActiveSession(e.target.value)}
              className="text-xs font-mono font-extrabold bg-transparent text-[#0018A8] focus:outline-none cursor-pointer"
            >
              {sessions.map((s, idx) => (
                <option key={s.id || `stu_sess_${idx}`} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Bilingual Language Toggle */}
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 text-[11px] sm:text-xs font-extrabold rounded-md cursor-pointer ${
                lang === 'en' ? 'bg-[#0018A8] text-white' : 'text-slate-600'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-2 py-1 text-[11px] sm:text-xs font-extrabold rounded-md cursor-pointer ${
                lang === 'hi' ? 'bg-[#D90429] text-white' : 'text-slate-600'
              }`}
            >
              हिन्दी
            </button>
          </div>

          {/* User Photo + Name + Role + Login ID + Top Logout Button */}
          <div className="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-blue-50 via-white to-rose-50 border-2 border-blue-200 rounded-xl px-2 py-1 shadow-2xs shrink-0 max-w-full">
            {studentPhoto ? (
              <img
                src={studentPhoto}
                alt={currentStudent?.firstName || 'Student'}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border-2 border-[#0018A8] shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-[#0018A8] to-[#D90429] text-white text-xs font-black flex items-center justify-center shrink-0">
                {(
                  currentStudent?.firstName ||
                  member?.displayName ||
                  user?.displayName ||
                  'S'
                )[0].toUpperCase()}
              </div>
            )}

            <div className="text-left leading-tight min-w-0">
              <p className="text-[11px] sm:text-xs font-extrabold text-[#0B1D51] truncate max-w-[110px] sm:max-w-[150px]">
                {currentStudent
                  ? `${currentStudent.firstName} ${currentStudent.lastName}`
                  : member?.displayName || user?.displayName || 'Student'}
              </p>
              <div className="flex items-center gap-1 flex-wrap mt-0.5">
                <span className="px-1.5 py-0.2 rounded bg-[#0018A8] text-white text-[9px] sm:text-[10px] font-extrabold uppercase">
                  {userRole}
                </span>
                <span className="text-[9px] sm:text-[10px] font-mono font-bold text-[#D90429] truncate max-w-[100px] sm:max-w-[130px]">
                  ID: {displayLoginId}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#D90429] to-rose-700 hover:from-red-700 hover:to-rose-800 text-white text-[11px] sm:text-xs font-extrabold cursor-pointer shadow-xs whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'hi' ? 'लॉगआउट' : 'Logout'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area with full 2D horizontal + vertical touch scroll support */}
      <main className="mmps-scroll-2d flex-1 min-h-0 w-full overflow-x-auto overflow-y-auto">
        <div className="max-w-7xl w-full mx-auto p-3 sm:p-6 space-y-5">
        {!currentStudent ? (
          <div className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center space-y-3 shadow-sm">
            <h2 className="text-lg font-extrabold text-[#0B1D51]">
              {lang === 'hi'
                ? 'छात्र रिकॉर्ड लिंक नहीं मिला (Student Record Not Linked)'
                : 'Student Profile Not Found'}
            </h2>
            <p className="text-xs text-slate-600 max-w-lg mx-auto">
              {lang === 'hi'
                ? `आपकी लॉगिन आईडी (${displayLoginId}) से कोई छात्र रिकॉर्ड मैच नहीं हुआ। कृपया सुपर एडमिन से "Auto-Generate Student Logins" या आपका सही Admission No लिंक करवाएं।`
                : `No student record matched Login ID (${displayLoginId}). Please ask Super Admin to link your Admission Number.`}
            </p>
          </div>
        ) : (
          <>
            {/* Top Student Hero Banner with Profile Photo, Personal Details & 3 Live KPI Cards */}
            <div className="bg-gradient-to-r from-[#061236] via-[#0B1D51] to-[#132C7A] text-white rounded-2xl p-4 sm:p-6 shadow-lg border-2 border-amber-400/70">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                {/* Student Photo & Identity */}
                <div className="lg:col-span-6 flex flex-col sm:flex-row items-center sm:items-start gap-4">
                  <div className="relative shrink-0">
                    {studentPhoto ? (
                      <img
                        src={studentPhoto}
                        alt={`${currentStudent.firstName} ${currentStudent.lastName}`}
                        className="w-24 h-28 sm:w-28 sm:h-32 rounded-2xl object-cover border-3 border-amber-400 shadow-md bg-white"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-24 h-28 sm:w-28 sm:h-32 rounded-2xl bg-gradient-to-br from-amber-400 to-[#D90429] text-slate-950 font-black text-3xl flex flex-col items-center justify-center border-3 border-white shadow-md">
                        <UserIcon className="w-10 h-10 mb-1" />
                        <span className="text-xs font-extrabold">PHOTO</span>
                      </div>
                    )}
                    <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 font-mono text-[10px] font-black whitespace-nowrap shadow">
                      Roll: {currentStudent.rollNo || '—'}
                    </span>
                  </div>

                  <div className="text-center sm:text-left space-y-1.5 min-w-0 flex-1">
                    <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/20 text-amber-300 text-[11px] font-extrabold">
                      <span>
                        {lang === 'hi' ? 'प्रवेश क्र. (Login ID):' : 'Admission No (Login ID):'}{' '}
                        <strong className="font-mono text-white">
                          {currentStudent.admissionNo}
                        </strong>
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                      {currentStudent.firstName} {currentStudent.lastName}
                    </h2>
                    <p className="text-xs sm:text-sm text-blue-100 font-semibold">
                      {lang === 'hi' ? 'कक्षा' : 'Class'}:{' '}
                      <strong className="text-amber-300">
                        {currentStudent.className} ({currentStudent.section})
                      </strong>{' '}
                      · {lang === 'hi' ? 'पिता:' : 'Father:'}{' '}
                      <strong className="text-white">{currentStudent.fatherName || '—'}</strong> ·{' '}
                      {lang === 'hi' ? 'माता:' : 'Mother:'}{' '}
                      <strong className="text-white">{currentStudent.motherName || '—'}</strong>
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1 text-[11px] text-blue-200">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10">
                        <MapPin className="w-3 h-3 text-amber-300" />
                        {feeStats.villageName}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 font-mono">
                        <Phone className="w-3 h-3 text-emerald-300" />
                        {currentStudent.guardianPhone || '—'}
                      </span>
                      {currentStudent.sssmId && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 font-mono">
                          समग्र ID: {currentStudent.sssmId}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3 Live Student KPI Cards: Attendance %, Fee Balance, Exam % */}
                <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* KPI 1: Attendance % */}
                  <div className="bg-white/12 backdrop-blur-xs border border-emerald-400/40 rounded-xl p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-emerald-200">
                        {lang === 'hi' ? 'उपस्थिति प्रतिशत' : 'Attendance %'}
                      </span>
                      <CalendarCheck className="w-4 h-4 text-emerald-300" />
                    </div>
                    <div className="my-1.5">
                      <div className="text-2xl font-black font-mono text-emerald-300">
                        {attendanceStats.percentage}%
                      </div>
                      <div className="w-full h-2 bg-white/15 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-teal-300 rounded-full"
                          style={{ width: `${Math.min(100, attendanceStats.percentage)}%` }}
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-blue-100 font-semibold">
                      {lang === 'hi' ? 'उपस्थित:' : 'Present:'}{' '}
                      <strong>{attendanceStats.present + attendanceStats.late}</strong> /{' '}
                      {attendanceStats.total} {lang === 'hi' ? 'दिन' : 'Days'}
                    </p>
                  </div>

                  {/* KPI 2: Fee Status */}
                  <div className="bg-white/12 backdrop-blur-xs border border-amber-400/40 rounded-xl p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-200">
                        {lang === 'hi' ? 'फीस एवं बकाया' : 'Fee Status'}
                      </span>
                      <IndianRupee className="w-4 h-4 text-amber-300" />
                    </div>
                    <div className="my-1">
                      <div className="text-xs text-blue-200">
                        {lang === 'hi' ? 'जमा:' : 'Paid:'}{' '}
                        <strong className="text-emerald-300 font-mono">
                          {formatCurrency(feeStats.totalPaid)}
                        </strong>
                      </div>
                      <div className="text-lg font-black font-mono text-amber-300 mt-0.5">
                        {lang === 'hi' ? 'शेष:' : 'Due:'} {formatCurrency(feeStats.balanceDue)}
                      </div>
                    </div>
                    <p className="text-[11px] text-blue-100 font-semibold">
                      {lang === 'hi' ? 'कुल रसीदें:' : 'Receipts:'}{' '}
                      <strong>{feeStats.receipts.length}</strong>
                    </p>
                  </div>

                  {/* KPI 3: Exam Result % */}
                  <div className="bg-white/12 backdrop-blur-xs border border-rose-400/40 rounded-xl p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-rose-200">
                        {lang === 'hi' ? 'परीक्षा परिणाम' : 'Exam Result'}
                      </span>
                      <Award className="w-4 h-4 text-rose-300" />
                    </div>
                    <div className="my-1">
                      <div className="text-2xl font-black font-mono text-white">
                        {examData.percentage > 0 ? `${examData.percentage}%` : '—'}
                      </div>
                      <div className="text-xs font-extrabold text-amber-300">
                        {lang === 'hi' ? 'ग्रेड:' : 'Grade:'} {examData.grade}
                      </div>
                    </div>
                    <p className="text-[11px] text-blue-100 font-semibold truncate">
                      {activeExam?.name || (lang === 'hi' ? 'वार्षिक परीक्षा' : 'Annual Exam')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation Bar for Allowed Student Portal Panels */}
            <div className="bg-white/95 border-2 border-blue-200 rounded-2xl p-2 shadow-xs overflow-x-auto no-print">
              <div className="flex items-center gap-2 min-w-max">
                {allowedStudentTabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white shadow-sm'
                          : 'bg-slate-100 hover:bg-blue-50 text-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{lang === 'hi' ? tab.labelHi : tab.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TAB 1: MY PROFILE & DIGITAL QR ID CARD */}
            {activeTab === 'student_overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Complete Student Profile Details */}
                <div className="lg:col-span-7 bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <h3 className="text-base font-black text-[#0B1D51]">
                      {lang === 'hi'
                        ? '📋 मेरी संपूर्ण छात्र प्रोफ़ाइल (My Student Profile)'
                        : '📋 My Complete Student Profile'}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                      {currentStudent.status || 'ACTIVE'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'छात्र का पूरा नाम' : 'Full Name'}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {currentStudent.firstName} {currentStudent.lastName}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'प्रवेश क्र. (Admission / Login ID)' : 'Admission No'}
                      </span>
                      <strong className="text-sm font-mono text-[#0018A8]">
                        {currentStudent.admissionNo}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'कक्षा एवं वर्ग' : 'Class & Section'}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {currentStudent.className} - {currentStudent.section} (Roll No:{' '}
                        {currentStudent.rollNo || '—'})
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'जन्म तिथि एवं लिंग' : 'Date of Birth & Gender'}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {currentStudent.dob || '—'} · {currentStudent.gender || '—'}{' '}
                        {currentStudent.bloodGroup ? `(${currentStudent.bloodGroup})` : ''}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'पिता का नाम' : "Father's Name"}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {currentStudent.fatherName || '—'}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'माता का नाम' : "Mother's Name"}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {currentStudent.motherName || '—'}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'अभिभावक मोबाइल नंबर' : 'Guardian Mobile'}
                      </span>
                      <strong className="text-sm font-mono text-slate-900">
                        {currentStudent.guardianPhone || '—'}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'गाँव / बस रूट एवं पता' : 'Village / Route & Address'}
                      </span>
                      <strong className="text-sm text-slate-900">
                        {feeStats.villageName}{' '}
                        {currentStudent.address ? `· ${currentStudent.address}` : ''}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'समग्र आईडी (SSSM ID) व परिवार ID' : 'Samagra & Family ID'}
                      </span>
                      <strong className="text-sm font-mono text-slate-900">
                        {currentStudent.sssmId || '—'}{' '}
                        {currentStudent.familyId ? `/ ${currentStudent.familyId}` : ''}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">
                        {lang === 'hi' ? 'आधार नंबर एवं जाति वर्ग' : 'Aadhar No & Category'}
                      </span>
                      <strong className="text-sm font-mono text-slate-900">
                        {currentStudent.aadharNo || '—'}{' '}
                        {currentStudent.caste ? `(${currentStudent.caste})` : ''}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Printable Digital Student QR ID Card */}
                <div className="lg:col-span-5 bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs flex flex-col items-center space-y-4">
                  <div className="w-full flex items-center justify-between">
                    <h3 className="text-base font-black text-[#0B1D51]">
                      {lang === 'hi' ? '🪪 डिजिटल छात्र परिचय पत्र' : '🪪 Digital Student ID Card'}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          printElementWithStyles(
                            idCardRef.current,
                            `Student_ID_Card_${currentStudent.admissionNo}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-bold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void saveElementToPdf(
                            idCardRef.current,
                            `Student_ID_Card_${currentStudent.admissionNo}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                    </div>
                  </div>

                  <div
                    ref={idCardRef}
                    className="w-full max-w-sm bg-white border-2 border-[#0B1D51] rounded-2xl overflow-hidden shadow-md"
                  >
                    <div className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white p-3 text-center">
                      <div className="bg-white rounded-lg p-1.5 mb-1.5 mx-auto max-w-[220px]">
                        <img
                          src={schoolLogo}
                          alt="School Logo"
                          className="h-9 w-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <p className="text-[11px] font-bold text-amber-300">
                        {coreDirectory.settings.address}, {coreDirectory.settings.district} (M.P.)
                      </p>
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                        STUDENT IDENTITY CARD · {activeSession}
                      </span>
                    </div>

                    <div className="p-4 flex items-start gap-3.5">
                      <div className="shrink-0 flex flex-col items-center gap-2">
                        {studentPhoto ? (
                          <img
                            src={studentPhoto}
                            alt={currentStudent.firstName}
                            className="w-20 h-24 rounded-xl object-cover border-2 border-[#0B1D51]"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-20 h-24 rounded-xl bg-blue-50 border-2 border-[#0B1D51] flex items-center justify-center text-xs font-bold text-[#0B1D51]">
                            PHOTO
                          </div>
                        )}
                        <div className="p-1 bg-white border border-slate-200 rounded-lg">
                          <QRCodeSVG
                            value={currentStudent.qrCodeToken || currentStudent.admissionNo}
                            size={54}
                          />
                        </div>
                      </div>

                      <div className="flex-1 text-xs space-y-1.5">
                        <div className="text-sm font-black text-[#0B1D51]">
                          {currentStudent.firstName} {currentStudent.lastName}
                        </div>
                        <div>
                          <span className="text-slate-500">Class:</span>{' '}
                          <strong className="text-[#D90429]">
                            {currentStudent.className} ({currentStudent.section})
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Adm No:</span>{' '}
                          <strong className="font-mono">{currentStudent.admissionNo}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Roll No:</span>{' '}
                          <strong className="font-mono">{currentStudent.rollNo || '—'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Father:</span>{' '}
                          <strong>{currentStudent.fatherName || '—'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">DOB:</span>{' '}
                          <strong>{currentStudent.dob || '—'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Phone:</span>{' '}
                          <strong className="font-mono">
                            {currentStudent.guardianPhone || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Village:</span>{' '}
                          <strong>{feeStats.villageName}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-100 border-t border-slate-200 px-4 py-2 flex items-center justify-between text-[10px] font-bold text-slate-700">
                      <span>Phone: {coreDirectory.settings.phone || 'School Office'}</span>
                      <span className="text-[#0B1D51]">Principal Sign</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ATTENDANCE & PERCENTAGE */}
            {activeTab === 'student_attendance' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="bg-white border-2 border-emerald-300 rounded-2xl p-4 text-center">
                    <span className="text-xs font-bold text-slate-500">
                      {lang === 'hi' ? 'कुल उपस्थिति प्रतिशत' : 'Overall Attendance %'}
                    </span>
                    <div className="text-2xl font-black text-emerald-700 font-mono mt-1">
                      {attendanceStats.percentage}%
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 text-center">
                    <span className="text-xs font-bold text-slate-500">
                      {lang === 'hi' ? 'कुल कार्य दिवस' : 'Total Working Days'}
                    </span>
                    <div className="text-2xl font-black text-slate-900 font-mono mt-1">
                      {attendanceStats.total}
                    </div>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
                    <span className="text-xs font-bold text-emerald-800">
                      {lang === 'hi' ? 'उपस्थित (Present)' : 'Present Days'}
                    </span>
                    <div className="text-2xl font-black text-emerald-700 font-mono mt-1">
                      {attendanceStats.present + attendanceStats.late}
                    </div>
                  </div>
                  <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-center">
                    <span className="text-xs font-bold text-rose-800">
                      {lang === 'hi' ? 'अनुपस्थित (Absent)' : 'Absent Days'}
                    </span>
                    <div className="text-2xl font-black text-rose-700 font-mono mt-1">
                      {attendanceStats.absent}
                    </div>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center col-span-2 sm:col-span-1">
                    <span className="text-xs font-bold text-amber-800">
                      {lang === 'hi' ? 'अवकाश (Leave)' : 'Leave Days'}
                    </span>
                    <div className="text-2xl font-black text-amber-700 font-mono mt-1">
                      {attendanceStats.leave}
                    </div>
                  </div>
                </div>

                {/* Month-wise Attendance Summary */}
                <div className="bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs space-y-3">
                  <h3 className="text-sm font-black text-[#0B1D51]">
                    {lang === 'hi'
                      ? '📅 माह-वार उपस्थिति प्रतिशत विवरण (Month-wise Attendance %)'
                      : '📅 Month-wise Attendance Percentage Breakdown'}
                  </h3>
                  {attendanceStats.monthlyMap.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      {lang === 'hi'
                        ? 'अभी तक उपस्थिति रिकॉर्ड दर्ज नहीं किया गया है।'
                        : 'No attendance records found for this session yet.'}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                            <th className="py-2.5 px-3">{lang === 'hi' ? 'माह (Month)' : 'Month'}</th>
                            <th className="py-2.5 px-3 text-center">
                              {lang === 'hi' ? 'कुल दिन' : 'Total Days'}
                            </th>
                            <th className="py-2.5 px-3 text-center text-emerald-700">
                              {lang === 'hi' ? 'उपस्थित' : 'Present'}
                            </th>
                            <th className="py-2.5 px-3 text-center text-rose-700">
                              {lang === 'hi' ? 'अनुपस्थित' : 'Absent'}
                            </th>
                            <th className="py-2.5 px-3 text-center text-amber-700">
                              {lang === 'hi' ? 'अवकाश' : 'Leave'}
                            </th>
                            <th className="py-2.5 px-3 text-right">
                              {lang === 'hi' ? 'प्रतिशत (%)' : 'Percentage'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {attendanceStats.monthlyMap.map((m) => (
                            <tr key={m.month}>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                                {m.month}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono">{m.total}</td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                                {m.present}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-rose-700">
                                {m.absent}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-700">
                                {m.leave}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-black text-[#0018A8]">
                                {m.percent}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Daily Attendance Log */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                  <h3 className="text-sm font-black text-[#0B1D51]">
                    {lang === 'hi'
                      ? '🕒 दैनिक उपस्थिति रजिस्टर लॉग (Daily Attendance History)'
                      : '🕒 Daily Attendance History'}
                  </h3>
                  <div className="max-h-80 overflow-y-auto overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                          <th className="py-2 px-3">{lang === 'hi' ? 'दिनांक (Date)' : 'Date'}</th>
                          <th className="py-2 px-3">{lang === 'hi' ? 'कक्षा' : 'Class'}</th>
                          <th className="py-2 px-3">{lang === 'hi' ? 'स्थिति (Status)' : 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {attendanceStats.records.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2 px-3 font-mono font-semibold">{r.date}</td>
                            <td className="py-2 px-3">
                              {r.className} - {r.section}
                            </td>
                            <td className="py-2 px-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                                  r.status === 'PRESENT'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : r.status === 'ABSENT'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {r.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {attendanceStats.records.length === 0 && (
                          <tr>
                            <td colSpan={3} className="py-6 text-center text-slate-500">
                              No daily attendance entries yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: FEE RECORD & OFFICIAL RECEIPTS */}
            {activeTab === 'student_fees' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <span className="text-xs font-bold text-slate-500">
                      {lang === 'hi'
                        ? `वार्षिक कक्षा शुल्क (${feeStats.villageName})`
                        : `Annual Fee (${feeStats.villageName})`}
                    </span>
                    <div className="text-xl font-black text-slate-900 font-mono mt-1">
                      {formatCurrency(feeStats.annualClassFee)}
                    </div>
                    {feeStats.previousDues > 0 && (
                      <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
                        + पिछला बकाया: {formatCurrency(feeStats.previousDues)}
                      </p>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <span className="text-xs font-bold text-slate-500">
                      {lang === 'hi' ? 'छूट / रियायत (Concession)' : 'Discount / Concession'}
                    </span>
                    <div className="text-xl font-black text-blue-700 font-mono mt-1">
                      {formatCurrency(feeStats.discount)}
                    </div>
                  </div>

                  <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4">
                    <span className="text-xs font-bold text-emerald-800">
                      {lang === 'hi' ? 'कुल जमा शुल्क (Total Paid)' : 'Total Paid Fee'}
                    </span>
                    <div className="text-xl font-black text-emerald-700 font-mono mt-1">
                      {formatCurrency(feeStats.totalPaid)}
                    </div>
                  </div>

                  <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4">
                    <span className="text-xs font-bold text-amber-900">
                      {lang === 'hi' ? 'वर्तमान शेष बकाया (Balance Due)' : 'Remaining Balance Due'}
                    </span>
                    <div className="text-xl font-black text-[#D90429] font-mono mt-1">
                      {formatCurrency(feeStats.balanceDue)}
                    </div>
                  </div>
                </div>

                {/* Receipts Table */}
                <div className="bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs space-y-3">
                  <h3 className="text-sm font-black text-[#0B1D51]">
                    {lang === 'hi'
                      ? '🧾 मेरी जमा फीस रसीदें (My Official Fee Receipts)'
                      : '🧾 My Official Fee Receipts'}
                  </h3>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                          <th className="py-2.5 px-3">{lang === 'hi' ? 'रसीद क्र.' : 'Receipt No'}</th>
                          <th className="py-2.5 px-3">{lang === 'hi' ? 'दिनांक' : 'Date'}</th>
                          <th className="py-2.5 px-3">{lang === 'hi' ? 'विवरण' : 'Fee Type'}</th>
                          <th className="py-2.5 px-3">{lang === 'hi' ? 'माध्यम' : 'Mode'}</th>
                          <th className="py-2.5 px-3 text-right">
                            {lang === 'hi' ? 'जमा राशि (₹)' : 'Paid Amount'}
                          </th>
                          <th className="py-2.5 px-3 text-right">
                            {lang === 'hi' ? 'प्रिंट / डाउनलोड' : 'Print Receipt'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {feeStats.receipts.map(({ record, studentPaidAmount, studentBalanceAfter }) => (
                          <tr key={record.id} className="hover:bg-blue-50/40">
                            <td className="py-2.5 px-3 font-mono font-bold text-[#0018A8]">
                              {record.receiptNo}
                            </td>
                            <td className="py-2.5 px-3 font-mono">{record.paymentDate}</td>
                            <td className="py-2.5 px-3 font-semibold">
                              {record.feeType}
                              {record.isSiblingCombined && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                                  Sibling Combined
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">{record.paymentMode}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700">
                              {formatCurrency(studentPaidAmount)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  handlePrintSingleReceipt(
                                    record,
                                    studentPaidAmount,
                                    studentBalanceAfter
                                  )
                                }
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-[11px] font-bold cursor-pointer"
                              >
                                <Printer className="w-3 h-3" />
                                <span>{lang === 'hi' ? 'रसीद प्रिंट' : 'Print Receipt'}</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                        {feeStats.receipts.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-500">
                              {lang === 'hi'
                                ? 'अभी तक कोई फीस रसीद दर्ज नहीं है।'
                                : 'No fee receipts recorded yet.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: EXAM ADMIT CARD (प्रवेश पत्र) */}
            {activeTab === 'student_admit_card' && (
              <div className="space-y-4">
                <div className="bg-white border-2 border-blue-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="text-xs font-extrabold text-[#0B1D51]">
                      {lang === 'hi' ? 'परीक्षा चुनें (Select Exam):' : 'Select Examination:'}
                    </label>
                    <select
                      value={activeExam?.id || ''}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                      className="h-9 px-3 rounded-xl border border-blue-300 bg-blue-50/60 text-xs font-bold text-[#0B1D51]"
                    >
                      {studentClassExams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} ({ex.className} · {ex.academicYear})
                        </option>
                      ))}
                      {studentClassExams.length === 0 && (
                        <option value="">Annual Examination {activeSession}</option>
                      )}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        printElementWithStyles(
                          admitCardRef.current,
                          `Admit_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Exam'}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      <Printer className="w-4 h-4" />
                      <span>
                        {lang === 'hi' ? 'प्रवेश पत्र प्रिंट करें' : 'Print Admit Card'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void saveElementToPdf(
                          admitCardRef.current,
                          `Admit_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Exam'}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      <Download className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Save PDF'}</span>
                    </button>
                  </div>
                </div>

                {/* Printable Admit Card Sheet */}
                <div className="overflow-x-auto">
                  <div
                    ref={admitCardRef}
                    className="bg-white border-4 border-double border-[#0B1D51] rounded-2xl p-6 max-w-4xl mx-auto shadow-md space-y-4 min-w-[640px]"
                  >
                    {/* School Header */}
                    <div className="flex items-center justify-between border-b-2 border-[#0B1D51] pb-3">
                      <img
                        src={schoolLogo}
                        alt="School Logo"
                        className="h-16 w-auto object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <div className="text-center flex-1 px-4">
                        <h2 className="text-xl font-black text-[#0B1D51] uppercase">
                          {coreDirectory.settings.schoolName}
                        </h2>
                        <p className="text-xs font-bold text-[#D90429]">
                          {coreDirectory.settings.address}, {coreDirectory.settings.district} (
                          {coreDirectory.settings.state}) - {coreDirectory.settings.pinCode}
                        </p>
                        <div className="inline-block mt-1.5 px-4 py-1 rounded-md bg-[#0B1D51] text-white text-xs font-black uppercase tracking-wider">
                          परीक्षा प्रवेश पत्र / EXAMINATION ADMIT CARD ·{' '}
                          {activeExam?.name || `Annual Exam ${activeSession}`}
                        </div>
                      </div>
                      <div className="p-1.5 border border-slate-300 rounded-xl">
                        <QRCodeSVG
                          value={`ADMIT:${currentStudent.admissionNo}:${activeExam?.name || activeSession}`}
                          size={64}
                        />
                      </div>
                    </div>

                    {/* Student Details + Photo */}
                    <div className="grid grid-cols-12 gap-4 items-center bg-slate-50 border border-slate-300 rounded-xl p-4 text-xs">
                      <div className="col-span-9 grid grid-cols-2 gap-2.5">
                        <div>
                          <span className="text-slate-500">छात्र/छात्रा का नाम (Student Name):</span>{' '}
                          <strong className="text-sm text-[#0B1D51]">
                            {currentStudent.firstName} {currentStudent.lastName}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">रोल नंबर (Roll No):</span>{' '}
                          <strong className="text-sm font-mono text-[#D90429]">
                            {currentStudent.rollNo || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">कक्षा एवं वर्ग (Class &amp; Sec):</span>{' '}
                          <strong className="text-slate-900">
                            {currentStudent.className} - {currentStudent.section}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">प्रवेश क्रमांक (Admission No):</span>{' '}
                          <strong className="font-mono text-slate-900">
                            {currentStudent.admissionNo}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">पिता का नाम (Father's Name):</span>{' '}
                          <strong className="text-slate-900">
                            {currentStudent.fatherName || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">माता का नाम (Mother's Name):</span>{' '}
                          <strong className="text-slate-900">
                            {currentStudent.motherName || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">जन्म तिथि (Date of Birth):</span>{' '}
                          <strong className="font-mono text-slate-900">
                            {currentStudent.dob || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">परीक्षा समय (Exam Shift):</span>{' '}
                          <strong className="text-slate-900">
                            {activeExam?.shiftTime || '09:00 AM - 12:00 PM'}
                          </strong>
                        </div>
                      </div>

                      <div className="col-span-3 flex flex-col items-center">
                        {studentPhoto ? (
                          <img
                            src={studentPhoto}
                            alt={currentStudent.firstName}
                            className="w-24 h-28 rounded-xl object-cover border-2 border-[#0B1D51]"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-24 h-28 rounded-xl border-2 border-[#0B1D51] bg-white flex items-center justify-center text-xs font-bold text-slate-400">
                            STUDENT PHOTO
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Exam Time-Table / Date Sheet */}
                    <div>
                      <h4 className="text-xs font-black text-[#0B1D51] uppercase mb-2">
                        📅 परीक्षा समय-सारणी (Examination Subject Schedule / Date Sheet)
                      </h4>
                      <table className="w-full text-left text-xs border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-[#0B1D51] text-white">
                            <th className="py-2 px-3 border border-slate-300">क्र. (S.No)</th>
                            <th className="py-2 px-3 border border-slate-300">विषय (Subject)</th>
                            <th className="py-2 px-3 border border-slate-300">
                              दिनांक (Exam Date)
                            </th>
                            <th className="py-2 px-3 border border-slate-300">दिन (Day)</th>
                            <th className="py-2 px-3 border border-slate-300">समय (Time)</th>
                            <th className="py-2 px-3 border border-slate-300">कक्ष (Room)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {examData.schedules.length > 0 ? (
                            examData.schedules.map((sch, idx) => (
                              <tr key={sch.id} className="odd:bg-white even:bg-slate-50">
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-bold text-slate-900">
                                  {sch.subject}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-mono font-bold text-[#0018A8]">
                                  {sch.examDate || '—'}
                                </td>
                                <td className="py-2 px-3 border border-slate-300">
                                  {sch.dayName || '—'}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {sch.startTime} - {sch.endTime}
                                </td>
                                <td className="py-2 px-3 border border-slate-300">
                                  {sch.roomNo || activeExam?.roomNo || 'Hall-1'}
                                </td>
                              </tr>
                            ))
                          ) : (
                            coreDirectory.subjects.map((sub, idx) => (
                              <tr key={sub.id} className="odd:bg-white even:bg-slate-50">
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-bold text-slate-900">
                                  {sub.name}
                                </td>
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {activeExam?.startDate || 'As per notice'}
                                </td>
                                <td className="py-2 px-3 border border-slate-300">—</td>
                                <td className="py-2 px-3 border border-slate-300 font-mono">
                                  {activeExam?.shiftTime || '09:00 AM - 12:00 PM'}
                                </td>
                                <td className="py-2 px-3 border border-slate-300">
                                  {activeExam?.roomNo || 'Hall-1'}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Footer Signatures */}
                    <div className="pt-8 flex items-end justify-between text-xs font-bold text-[#0B1D51]">
                      <div className="text-center border-t border-slate-400 pt-1 px-4">
                        छात्र/अभिभावक हस्ताक्षर (Student Sign)
                      </div>
                      <div className="text-center border-t border-slate-400 pt-1 px-4">
                        परीक्षा प्रभारी (Exam Controller)
                      </div>
                      <div className="text-center border-t border-[#0B1D51] pt-1 px-4">
                        प्राचार्य हस्ताक्षर एवं सील (Principal)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: PROGRESS REPORT CARD (प्रगति पत्रक / रिजल्ट) */}
            {activeTab === 'student_report_card' && (
              <div className="space-y-4">
                <div className="bg-white border-2 border-blue-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="text-xs font-extrabold text-[#0B1D51]">
                      {lang === 'hi' ? 'परीक्षा परिणाम चुनें:' : 'Select Exam Result:'}
                    </label>
                    <select
                      value={activeExam?.id || ''}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                      className="h-9 px-3 rounded-xl border border-blue-300 bg-blue-50/60 text-xs font-bold text-[#0B1D51]"
                    >
                      {studentClassExams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} ({ex.className} · {ex.academicYear})
                        </option>
                      ))}
                      {studentClassExams.length === 0 && (
                        <option value="">Annual Examination {activeSession}</option>
                      )}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        printElementWithStyles(
                          reportCardRef.current,
                          `Report_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Result'}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      <Printer className="w-4 h-4" />
                      <span>
                        {lang === 'hi' ? 'प्रगति पत्रक प्रिंट करें' : 'Print Report Card'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void saveElementToPdf(
                          reportCardRef.current,
                          `Report_Card_${currentStudent.admissionNo}_${activeExam?.name || 'Result'}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      <Download className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Save PDF'}</span>
                    </button>
                  </div>
                </div>

                {/* Printable Official Progress Report Card Sheet */}
                <div className="overflow-x-auto">
                  <div
                    ref={reportCardRef}
                    className="bg-white border-4 border-double border-[#0B1D51] rounded-2xl p-6 max-w-4xl mx-auto shadow-md space-y-4 min-w-[660px]"
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between border-b-2 border-[#0B1D51] pb-3">
                      <img
                        src={schoolLogo}
                        alt="School Logo"
                        className="h-16 w-auto object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <div className="text-center flex-1 px-4">
                        <h2 className="text-xl font-black text-[#0B1D51] uppercase">
                          {coreDirectory.settings.schoolName}
                        </h2>
                        <p className="text-xs font-bold text-[#D90429]">
                          {coreDirectory.settings.address}, {coreDirectory.settings.district} (
                          {coreDirectory.settings.state}) - {coreDirectory.settings.pinCode}
                        </p>
                        <p className="text-[11px] text-slate-600 font-semibold">
                          UDISE: {coreDirectory.settings.uDiseCode || '—'} · Affiliation:{' '}
                          {coreDirectory.settings.affiliationNo || 'MPBSE'}
                        </p>
                        <div className="inline-block mt-1.5 px-4 py-1 rounded-md bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white text-xs font-black uppercase tracking-wider">
                          वार्षिक प्रगति पत्रक / PROGRESS REPORT CARD ·{' '}
                          {activeExam?.name || activeSession}
                        </div>
                      </div>
                      {studentPhoto ? (
                        <img
                          src={studentPhoto}
                          alt={currentStudent.firstName}
                          className="w-20 h-24 rounded-xl object-cover border-2 border-[#0B1D51]"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-20 h-24 rounded-xl border-2 border-[#0B1D51] bg-slate-50 flex items-center justify-center text-[10px] font-bold text-slate-400">
                          PHOTO
                        </div>
                      )}
                    </div>

                    {/* Student Info Grid */}
                    <div className="grid grid-cols-3 gap-2.5 bg-slate-50 border border-slate-300 rounded-xl p-3.5 text-xs">
                      <div>
                        <span className="text-slate-500">छात्र का नाम (Name):</span>{' '}
                        <strong className="text-[#0B1D51]">
                          {currentStudent.firstName} {currentStudent.lastName}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">कक्षा एवं वर्ग (Class):</span>{' '}
                        <strong>
                          {currentStudent.className} ({currentStudent.section})
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">रोल नं. / प्रवेश क्र.:</span>{' '}
                        <strong className="font-mono">
                          {currentStudent.rollNo || '—'} / {currentStudent.admissionNo}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">पिता का नाम (Father):</span>{' '}
                        <strong>{currentStudent.fatherName || '—'}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">माता का नाम (Mother):</span>{' '}
                        <strong>{currentStudent.motherName || '—'}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">जन्म तिथि (DOB):</span>{' '}
                        <strong className="font-mono">{currentStudent.dob || '—'}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">समग्र आईडी (SSSM ID):</span>{' '}
                        <strong className="font-mono">{currentStudent.sssmId || '—'}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">उपस्थिति % (Attendance):</span>{' '}
                        <strong className="font-mono text-emerald-700">
                          {attendanceStats.percentage}% ({attendanceStats.present + attendanceStats.late}/
                          {attendanceStats.total})
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">शैक्षणिक सत्र (Session):</span>{' '}
                        <strong className="font-mono">{activeSession}</strong>
                      </div>
                    </div>

                    {/* Marks Table */}
                    <table className="w-full text-left text-xs border-collapse border border-slate-300">
                      <thead>
                        <tr className="bg-[#0B1D51] text-white">
                          <th className="py-2 px-3 border border-slate-300">विषय (Subject)</th>
                          <th className="py-2 px-3 border border-slate-300 text-center">
                            पूर्णांक (Max Marks)
                          </th>
                          <th className="py-2 px-3 border border-slate-300 text-center">
                            उत्तीर्णांक (Min Pass)
                          </th>
                          <th className="py-2 px-3 border border-slate-300 text-center">
                            प्राप्तांक (Obtained Marks)
                          </th>
                          <th className="py-2 px-3 border border-slate-300 text-center">
                            ग्रेड (Grade)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {examData.marksRows.map((row) => (
                          <tr key={row.subject} className="odd:bg-white even:bg-slate-50">
                            <td className="py-2 px-3 border border-slate-300 font-bold text-slate-900">
                              {row.subject}
                            </td>
                            <td className="py-2 px-3 border border-slate-300 text-center font-mono">
                              {row.maxTotal}
                            </td>
                            <td className="py-2 px-3 border border-slate-300 text-center font-mono text-slate-600">
                              {row.passThreshold}
                            </td>
                            <td className="py-2 px-3 border border-slate-300 text-center font-mono font-black text-[#0018A8]">
                              {row.isAbsent ? (
                                <span className="text-rose-600">ABSENT</span>
                              ) : row.hasEntry ? (
                                row.obtained
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-2 px-3 border border-slate-300 text-center font-black">
                              {row.grade}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-amber-50 font-black text-slate-900">
                          <td className="py-2.5 px-3 border border-slate-300">
                            महायोग (Grand Total)
                          </td>
                          <td className="py-2.5 px-3 border border-slate-300 text-center font-mono">
                            {examData.totalMax}
                          </td>
                          <td className="py-2.5 px-3 border border-slate-300 text-center">—</td>
                          <td className="py-2.5 px-3 border border-slate-300 text-center font-mono text-base text-[#0018A8]">
                            {examData.totalObtained}
                          </td>
                          <td className="py-2.5 px-3 border border-slate-300 text-center text-[#D90429]">
                            {examData.grade}
                          </td>
                        </tr>
                      </tfoot>
                    </table>

                    {/* Result Summary Strip */}
                    <div className="grid grid-cols-3 gap-3 bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 text-xs font-bold">
                      <div>
                        प्रतिशत (Percentage):{' '}
                        <span className="text-base font-black font-mono text-[#0018A8]">
                          {examData.percentage}%
                        </span>
                      </div>
                      <div>
                        श्रेणी (Division):{' '}
                        <span className="text-[#0B1D51]">{examData.division}</span>
                      </div>
                      <div className="text-right">
                        परिणाम (Result):{' '}
                        <span
                          className={`px-2.5 py-0.5 rounded ${
                            examData.isPass
                              ? 'bg-emerald-700 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {examData.isPass ? 'PASS (उत्तीर्ण)' : 'NEEDS IMPROVEMENT'}
                        </span>
                      </div>
                    </div>

                    {/* Signatures */}
                    <div className="pt-8 flex items-end justify-between text-xs font-bold text-[#0B1D51]">
                      <div className="text-center border-t border-slate-400 pt-1 px-4">
                        कक्षा अध्यापक (Class Teacher)
                      </div>
                      <div className="text-center border-t border-slate-400 pt-1 px-4">
                        अभिभावक हस्ताक्षर (Parent Sign)
                      </div>
                      <div className="text-center border-t border-[#0B1D51] pt-1 px-4">
                        प्राचार्य हस्ताक्षर एवं सील (Principal)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: HOMEWORK, TIMETABLE, NOTICES & LEAVE APPLICATION */}
            {activeTab === 'student_homework' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Homework & Timetable */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-xs space-y-3">
                    <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#0018A8]" />
                      <span>
                        {lang === 'hi'
                          ? `📚 दैनिक गृहकार्य (${currentStudent.className}-${currentStudent.section})`
                          : `📚 Daily Homework (${currentStudent.className}-${currentStudent.section})`}
                      </span>
                    </h3>
                    {classHomework.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        {lang === 'hi'
                          ? 'आपकी कक्षा के लिए अभी कोई नया गृहकार्य नहीं है।'
                          : 'No homework assigned for your class yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {classHomework.map((hw) => (
                          <div
                            key={hw.id}
                            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded bg-[#0018A8] text-white text-[11px] font-bold">
                                {hw.subject}
                              </span>
                              <span className="text-[11px] font-mono text-slate-500">
                                Date: {hw.assignedDate} · Due: {hw.dueDate || '—'}
                              </span>
                            </div>
                            <h4 className="text-xs font-extrabold text-slate-900">{hw.title}</h4>
                            <p className="text-xs text-slate-700 leading-relaxed">
                              {hw.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Class Timetable */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                    <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#D90429]" />
                      <span>
                        {lang === 'hi'
                          ? `⏰ कक्षा समय-सारणी (${currentStudent.className})`
                          : `⏰ Class Timetable (${currentStudent.className})`}
                      </span>
                    </h3>
                    {classTimetable.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No timetable periods published for {currentStudent.className} yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700">
                              <th className="py-2 px-3">Day</th>
                              <th className="py-2 px-3">Period</th>
                              <th className="py-2 px-3">Time</th>
                              <th className="py-2 px-3">Subject</th>
                              <th className="py-2 px-3">Teacher</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {classTimetable.map((tt) => (
                              <tr key={tt.id}>
                                <td className="py-2 px-3 font-semibold">{tt.day}</td>
                                <td className="py-2 px-3 font-mono">#{tt.periodNo}</td>
                                <td className="py-2 px-3 font-mono">
                                  {tt.startTime} - {tt.endTime}
                                </td>
                                <td className="py-2 px-3 font-bold text-[#0018A8]">{tt.subject}</td>
                                <td className="py-2 px-3">{tt.teacherName || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: School Notices & Student Leave Application */}
                <div className="lg:col-span-5 space-y-5">
                  {/* Notices */}
                  <div className="bg-white border-2 border-amber-300 rounded-2xl p-5 shadow-xs space-y-3">
                    <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-[#D90429]" />
                      <span>
                        {lang === 'hi'
                          ? '📢 विद्यालय सूचना पटल (School Notices)'
                          : '📢 School Notice Board'}
                      </span>
                    </h3>
                    {studentNotices.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No active notices posted.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-64 overflow-y-auto">
                        {studentNotices.map((n) => (
                          <div
                            key={n.id}
                            className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-extrabold text-[#D90429]">
                                {lang === 'hi' ? n.titleHi || n.titleEn : n.titleEn || n.titleHi}
                              </span>
                              <span className="font-mono text-slate-500">{n.date}</span>
                            </div>
                            <p className="text-xs text-slate-700">
                              {lang === 'hi'
                                ? n.contentHi || n.contentEn
                                : n.contentEn || n.contentHi}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Student Leave Application */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                    <h3 className="text-sm font-black text-[#0B1D51]">
                      {lang === 'hi'
                        ? '✉️ अवकाश हेतु आवेदन (Apply for Leave)'
                        : '✉️ Apply for Student Leave'}
                    </h3>
                    {leaveNotice && (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{leaveNotice}</span>
                      </div>
                    )}
                    <form onSubmit={handleLeaveSubmit} className="space-y-3 text-xs">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-slate-600 mb-1">
                            {lang === 'hi' ? 'कब से (From Date)' : 'From Date'}
                          </label>
                          <input
                            required
                            type="date"
                            value={leaveFrom}
                            onChange={(e) => setLeaveFrom(e.target.value)}
                            className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">
                            {lang === 'hi' ? 'कब तक (To Date)' : 'To Date'}
                          </label>
                          <input
                            required
                            type="date"
                            value={leaveTo}
                            onChange={(e) => setLeaveTo(e.target.value)}
                            className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-slate-600 mb-1">
                          {lang === 'hi' ? 'अवकाश का कारण (Reason)' : 'Reason for Leave'}
                        </label>
                        <textarea
                          required
                          rows={2}
                          value={leaveReason}
                          onChange={(e) => setLeaveReason(e.target.value)}
                          placeholder={
                            lang === 'hi'
                              ? 'अवकाश का कारण लिखें...'
                              : 'Write reason for leave...'
                          }
                          className="w-full p-2.5 border border-slate-300 rounded-lg"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full h-9 rounded-xl bg-gradient-to-r from-[#0B1D51] to-[#0018A8] text-white font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'hi' ? 'आवेदन भेजें (Submit Leave)' : 'Submit Leave Request'}
                        </span>
                      </button>
                    </form>

                    {myLeaveRequests.length > 0 && (
                      <div className="pt-3 border-t border-slate-200 space-y-2">
                        <div className="text-xs font-bold text-slate-700">
                          {lang === 'hi' ? 'मेरे अवकाश आवेदन:' : 'My Leave Requests:'}
                        </div>
                        {myLeaveRequests.map((lv) => (
                          <div
                            key={lv.id}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="font-mono font-bold">
                                {lv.fromDate} → {lv.toDate}
                              </div>
                              <div className="text-slate-600">{lv.reason}</div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                lv.status === 'APPROVED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : lv.status === 'REJECTED'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {lv.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        </div>
      </main>
    </div>
  );
};
