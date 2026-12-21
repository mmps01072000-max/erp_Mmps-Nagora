import React, { useMemo, useRef, useState } from 'react';
import {
  UserPlus,
  IndianRupee,
  CalendarCheck,
  Megaphone,
  Award,
  Briefcase,
  ArrowRight,
  Clock,
  Users,
  CloudUpload,
  CheckCircle2,
  Receipt,
  Printer,
  Search,
  MessageCircle,
  AlertCircle,
  TrendingUp,
  Cake,
  FileCheck2,
  X,
  Check,
  Share2,
  BookOpen,
  Calendar,
  Send,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { ActiveTab, Notice, Student } from '../../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  generateId,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import { t } from '../../lib/i18n';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { printElementWithStyles } from '../../lib/printUtils';
import { SHARED_APP_URL } from '../../lib/firebase';
import { PWAInstallButton } from '../PWAControls';
import { dispatchModuleSubTab } from '../Layout';

interface DashboardViewProps {
  onNavigate: (tab: ActiveTab) => void;
}

type FinanceChartTab = 'MONTHLY' | 'VILLAGE' | 'MODES';
type AcademicChartTab = 'ATTENDANCE_TREND' | 'CLASSES' | 'VILLAGES';
type FeedMiddleTab = 'RECEIPTS' | 'QUICK_NOTICE';

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const {
    user,
    userRole,
    lang,
    activeSession,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    mediaCache,
    lastSyncedAt,
    uploadMediaPhoto,
    updateCoreDirectory,
    updateAcademicOps,
  } = useErp();

  const [syncingLogo, setSyncingLogo] = useState(false);
  const [logoSyncedMsg, setLogoSyncedMsg] = useState(false);

  // Omni-search & Student Quick 360° Drawer
  const [omniQuery, setOmniQuery] = useState('');
  const [selectedQuickStudent, setSelectedQuickStudent] = useState<Student | null>(null);

  // Interactive Chart Tabs
  const [financeTab, setFinanceTab] = useState<FinanceChartTab>('MONTHLY');
  const [academicTab, setAcademicTab] = useState<AcademicChartTab>('CLASSES');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  // Middle Feed Quick Notice Publisher
  const [middleTab, setMiddleTab] = useState<FeedMiddleTab>('RECEIPTS');
  const [quickNoticeTitle, setQuickNoticeTitle] = useState('');
  const [quickNoticeBody, setQuickNoticeBody] = useState('');
  const [quickNoticeImportant, setQuickNoticeImportant] = useState(false);
  const [noticePublishedBanner, setNoticePublishedBanner] = useState(false);

  // Portal link copied toast
  const [copiedPortal, setCopiedPortal] = useState(false);

  // Hidden Daily Summary Print Ref
  const dailySummaryPrintRef = useRef<HTMLDivElement | null>(null);

  const today = todayIso();
  const todayMonthDay = today.slice(5); // MM-DD

  const logoSrc =
    resolveMediaUri(coreDirectory.settings.logoPath, mediaCache, DEFAULT_SCHOOL_CREST) ||
    DEFAULT_SCHOOL_CREST;

  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return lang === 'hi' ? 'सुप्रभात (Good Morning)' : 'Good Morning';
    if (hr < 17) return lang === 'hi' ? 'नमस्ते (Good Afternoon)' : 'Good Afternoon';
    return lang === 'hi' ? 'शुभ संध्या (Good Evening)' : 'Good Evening';
  }, [lang]);

  const portalUrl = `${SHARED_APP_URL}/?portal=admission`;

  // Fallback class-wise fee map for the 5 villages when routeFeeGroups does not have an explicit override
  const DEFAULT_VILLAGE_CLASS_FEES: Record<string, Record<string, number>> = {
    nagora: {
      Nursery: 5500, LKG: 5800, 'KG-1': 5800, UKG: 6000, 'KG-2': 6000,
      'Class 1': 6500, 'Class 2': 6800, 'Class 3': 7000, 'Class 4': 7200,
      'Class 5': 7500, 'Class 6': 8000, 'Class 7': 8500, 'Class 8': 9000,
    },
    palwada: {
      Nursery: 7500, LKG: 7800, 'KG-1': 7800, UKG: 8000, 'KG-2': 8000,
      'Class 1': 8500, 'Class 2': 8800, 'Class 3': 9000, 'Class 4': 9200,
      'Class 5': 9500, 'Class 6': 10000, 'Class 7': 10500, 'Class 8': 11000,
    },
    badagara: {
      Nursery: 8000, LKG: 8300, 'KG-1': 8300, UKG: 8500, 'KG-2': 8500,
      'Class 1': 9000, 'Class 2': 9300, 'Class 3': 9500, 'Class 4': 9700,
      'Class 5': 10000, 'Class 6': 10500, 'Class 7': 11000, 'Class 8': 11500,
    },
    nogawa: {
      Nursery: 8500, LKG: 8800, 'KG-1': 8800, UKG: 9000, 'KG-2': 9000,
      'Class 1': 9500, 'Class 2': 9800, 'Class 3': 10000, 'Class 4': 10200,
      'Class 5': 10500, 'Class 6': 11000, 'Class 7': 11500, 'Class 8': 12000,
    },
    babarda: {
      Nursery: 9000, LKG: 9300, 'KG-1': 9300, UKG: 9500, 'KG-2': 9500,
      'Class 1': 10000, 'Class 2': 10300, 'Class 3': 10500, 'Class 4': 10700,
      'Class 5': 11000, 'Class 6': 11500, 'Class 7': 12000, 'Class 8': 12500,
    },
  };

  const isSameAcademicSession = (a?: string, b?: string): boolean => {
    if (!a || !b) return true;
    const norm = (s: string) => s.replace(/\s+/g, '').replace(/^(\d{4})-20(\d{2})$/, '$1-$2');
    return norm(a) === norm(b);
  };

  const getStudentVillage = (s: Student): string => {
    const raw = (s.villageCategory || studentsData.studentRouteMap?.[s.id] || s.busRouteId || '').trim();
    if (raw && raw !== '-1' && !/^category\s*\d+$/i.test(raw)) {
      const grp = coreDirectory.routeFeeGroups.find(
        (g) => g.id === raw || g.name.toLowerCase() === raw.toLowerCase()
      );
      return grp?.name || raw;
    }
    return 'Nagora';
  };

  const getStudentFeeBreakdown = (s: Student) => {
    const village = getStudentVillage(s);
    const vKey = village.toLowerCase();
    const grp = coreDirectory.routeFeeGroups.find(
      (g) => g.name.toLowerCase() === vKey
    );
    const rawCatFee = Number(grp?.classFees?.[s.className] ?? 0);
    const defaultCatFee = Number(
      DEFAULT_VILLAGE_CLASS_FEES[vKey]?.[s.className] ??
        DEFAULT_VILLAGE_CLASS_FEES.nagora[s.className] ??
        7200
    );
    const feeStruct = financeData.feeStructures.find((fs) => fs.className === s.className);
    const structFee = Number(feeStruct?.totalAnnualFee ?? 0);
    const customFee = Number(studentsData.studentCustomFees?.[s.id] ?? 0);
    const annualFee =
      customFee > 0
        ? customFee
        : rawCatFee > 0
        ? rawCatFee
        : defaultCatFee > 0
        ? defaultCatFee
        : structFee;

    const prevDues = Number(studentsData.studentPreviousDues?.[s.id] ?? 0);
    const studentRecs = financeData.feeRecords.filter(
      (r) => String(r.studentId) === String(s.id) && isSameAcademicSession(r.academicYear, activeSession)
    );
    const paidFee = studentRecs.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    const receiptDiscounts = studentRecs.reduce((sum, r) => sum + (Number(r.discountAmount) || 0), 0);
    const otherBilled = studentRecs.reduce((sum, r) => sum + (Number(r.otherAmount) || 0), 0);
    const concessionDisc =
      s.isFeeConcession && s.concessionPercent > 0
        ? Math.round((annualFee * Number(s.concessionPercent)) / 100)
        : 0;
    const fixedDiscount = Number(studentsData.studentDiscounts?.[s.id] ?? 0);
    const discount = concessionDisc + fixedDiscount + receiptDiscounts;
    const netPayable = Math.max(0, annualFee + prevDues + otherBilled - discount);
    const pendingFee = Math.max(0, netPayable - paidFee);
    return { village, annualFee, prevDues, discount, netPayable, paidFee, pendingFee };
  };

  const handleSyncOfficialLogoToCloud = async () => {
    setSyncingLogo(true);
    setLogoSyncedMsg(false);
    try {
      const res = await fetch(DEFAULT_SCHOOL_CREST);
      const blob = await res.blob();
      const file = new File([blob], 'Mmps_Logo_and_Name.jpeg', { type: 'image/jpeg' });
      const cloudUri = await uploadMediaPhoto('SCHOOL_LOGO', 'mmps_logo', file);
      updateCoreDirectory((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          schoolName: 'Madani Memorial Public School',
          address: prev.settings.address || 'Nagora, Badnawar',
          district: prev.settings.district || 'Dhar',
          state: prev.settings.state || 'MP',
          logoPath: cloudUri,
        },
      }));
      setLogoSyncedMsg(true);
      setTimeout(() => setLogoSyncedMsg(false), 4500);
    } catch (err) {
      console.error('Logo cloud sync error:', err);
    } finally {
      setSyncingLogo(false);
    }
  };

  // Comprehensive School Intelligence Metrics
  const intel = useMemo(() => {
    const activeStudents = studentsData.students.filter(
      (s) => s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE'
    );
    const tcIssuedCount = studentsData.students.filter((s) => s.status === 'TC_ISSUED').length;
    const boysCount = activeStudents.filter((s) =>
      (s.gender || '').toLowerCase().startsWith('m')
    ).length;
    const girlsCount = activeStudents.filter((s) =>
      (s.gender || '').toLowerCase().startsWith('f')
    ).length;

    const totalStaff = coreDirectory.teachers.filter((tch) => tch.isActive !== false).length;
    const todayTeacherRecs = academicOps.teacherAttendance.filter((a) => a.date === today);
    const staffPresentToday = todayTeacherRecs.filter(
      (a) => a.status === 'PRESENT' || a.status === 'LATE' || a.status === 'HALF_DAY'
    ).length;

    const todayRecs = academicOps.studentAttendance.filter((a) => a.date === today);
    const presentToday = todayRecs.filter(
      (a) => a.status === 'PRESENT' || a.status === 'LATE'
    ).length;
    const absentToday = todayRecs.filter((a) => a.status === 'ABSENT').length;
    const attendancePct =
      todayRecs.length > 0 ? Math.round((presentToday / todayRecs.length) * 100) : 0;

    const sessionFees = financeData.feeRecords.filter((f) =>
      isSameAcademicSession(f.academicYear, activeSession)
    );
    const totalFeeCollected = sessionFees.reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
    const todayFeeCollected = financeData.feeRecords
      .filter((f) => f.paymentDate === today)
      .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);

    const totalExpenses = financeData.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const totalSalaries = financeData.salaries
      .filter((s) => s.status === 'PAID')
      .reduce((sum, s) => sum + (Number(s.netPaid) || 0), 0);
    const totalOutflow = totalExpenses + totalSalaries;

    // Student-by-student fee intelligence
    let totalExpectedSessionFee = 0;
    let totalPendingFee = 0;
    const defaulters: Array<{
      student: Student;
      village: string;
      annualFee: number;
      paidFee: number;
      pendingFee: number;
    }> = [];

    const villageMap = new Map<
      string,
      { name: string; students: number; expected: number; collected: number; pending: number }
    >();
    coreDirectory.routeFeeGroups.forEach((g) => {
      villageMap.set(g.name, {
        name: g.name,
        students: 0,
        expected: 0,
        collected: 0,
        pending: 0,
      });
    });

    let incompleteDocsCount = 0;
    const birthdayStudents: Student[] = [];

    activeStudents.forEach((s) => {
      const fb = getStudentFeeBreakdown(s);
      totalExpectedSessionFee += fb.netPayable;
      totalPendingFee += fb.pendingFee;
      if (fb.pendingFee > 0) {
        defaulters.push({
          student: s,
          village: fb.village,
          annualFee: fb.netPayable,
          paidFee: fb.paidFee,
          pendingFee: fb.pendingFee,
        });
      }

      const vEntry = villageMap.get(fb.village) || {
        name: fb.village,
        students: 0,
        expected: 0,
        collected: 0,
        pending: 0,
      };
      vEntry.students += 1;
      vEntry.expected += fb.netPayable;
      vEntry.collected += fb.paidFee;
      vEntry.pending += fb.pendingFee;
      villageMap.set(fb.village, vEntry);

      // Missing docs check (birthCert, aadhar, samagra, photo)
      const docs = s.documentsSubmitted || {};
      const coreDone =
        Boolean(docs.birthCertificate) &&
        Boolean(docs.aadharCard) &&
        Boolean(docs.samagraId) &&
        Boolean(docs.passportPhoto);
      if (!coreDone) incompleteDocsCount += 1;

      // Birthday check (YYYY-MM-DD)
      if (s.dob && s.dob.length >= 10 && s.dob.slice(5, 10) === todayMonthDay) {
        birthdayStudents.push(s);
      }
    });

    defaulters.sort((a, b) => b.pendingFee - a.pendingFee);

    const collectionRatePct =
      totalExpectedSessionFee > 0
        ? Math.min(100, Math.round((totalFeeCollected / totalExpectedSessionFee) * 100))
        : 0;

    // Payment Mode breakdown
    const modeTotals: Record<string, number> = {
      CASH: 0,
      UPI: 0,
      BANK_TRANSFER: 0,
      CHEQUE: 0,
    };
    sessionFees.forEach((r) => {
      const m = r.paymentMode || 'CASH';
      modeTotals[m] = (modeTotals[m] || 0) + (Number(r.amount) || 0);
    });

    // Monthly Cashflow (last 6 months including current)
    const now = new Date();
    const monthlyCashflow: Array<{
      key: string;
      label: string;
      collected: number;
      outflow: number;
    }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const lbl = d.toLocaleString('en-IN', { month: 'short' });
      const col = financeData.feeRecords
        .filter((f) => (f.paymentDate || '').startsWith(ym))
        .reduce((s, f) => s + (Number(f.amount) || 0), 0);
      const exp = financeData.expenses
        .filter((e) => (e.date || '').startsWith(ym))
        .reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const sal = financeData.salaries
        .filter((s) => s.status === 'PAID' && (s.paymentDate || '').startsWith(ym))
        .reduce((s, rec) => s + (Number(rec.netPaid) || 0), 0);
      monthlyCashflow.push({ key: ym, label: lbl, collected: col, outflow: exp + sal });
    }

    // 7-day Attendance Trend (last 7 distinct marked dates)
    const attByDate = new Map<string, { present: number; total: number }>();
    academicOps.studentAttendance.forEach((a) => {
      if (!a.date) return;
      const cur = attByDate.get(a.date) || { present: 0, total: 0 };
      cur.total += 1;
      if (a.status === 'PRESENT' || a.status === 'LATE') cur.present += 1;
      attByDate.set(a.date, cur);
    });
    const attendanceTrend = Array.from(attByDate.entries())
      .sort(([d1], [d2]) => d1.localeCompare(d2))
      .slice(-7)
      .map(([date, val]) => ({
        date,
        shortDate: date.slice(5),
        pct: val.total > 0 ? Math.round((val.present / val.total) * 100) : 0,
        present: val.present,
        total: val.total,
      }));

    const pendingLeavesList = academicOps.leaveRequests.filter((l) => l.status === 'PENDING');
    const newAdmissionRequests = (studentsData.admissionRequests || []).filter(
      (r) => r.status === 'NEW' || r.status === 'FOLLOW_UP' || r.status === 'TEST_SCHEDULED'
    );
    const issuedDocumentsCount = Array.isArray(
      coreDirectory.customTemplateConfigs?.issuedDocumentLogs
    )
      ? (coreDirectory.customTemplateConfigs.issuedDocumentLogs as unknown[]).length
      : 0;

    // Upcoming Exam Schedules
    const upcomingSchedules = [...(academicOps.examSchedules || [])]
      .filter((es) => !es.examDate || es.examDate >= today)
      .sort((a, b) => (a.examDate || '').localeCompare(b.examDate || ''))
      .slice(0, 5);

    return {
      activeStudents,
      totalStudents: activeStudents.length,
      tcIssuedCount,
      boysCount,
      girlsCount,
      totalStaff,
      staffPresentToday,
      todayTeacherMarked: todayTeacherRecs.length,
      presentToday,
      absentToday,
      markedToday: todayRecs.length,
      attendancePct,
      totalFeeCollected,
      todayFeeCollected,
      totalExpectedSessionFee,
      totalPendingFee,
      collectionRatePct,
      totalOutflow,
      netBalance: totalFeeCollected - totalOutflow,
      defaulters,
      villageStats: Array.from(villageMap.values()),
      modeTotals,
      monthlyCashflow,
      attendanceTrend,
      pendingLeavesList,
      newAdmissionRequests,
      incompleteDocsCount,
      birthdayStudents,
      issuedDocumentsCount,
      upcomingSchedules,
      totalExams: academicOps.exams.length,
    };
  }, [
    studentsData,
    coreDirectory,
    academicOps,
    financeData,
    activeSession,
    today,
    todayMonthDay,
  ]);

  const classCounts = useMemo(() => {
    const map = new Map<string, number>();
    coreDirectory.classes.forEach((c, idx) => {
      const name = typeof c === 'string' ? c : c?.name || `Class ${idx + 1}`;
      if (name) map.set(name, 0);
    });
    intel.activeStudents.forEach((s) => {
      const clsName = s.className || 'Unassigned';
      map.set(clsName, (map.get(clsName) || 0) + 1);
    });
    return Array.from(map.entries());
  }, [coreDirectory.classes, intel.activeStudents]);

  // Omni-search matches
  const omniMatches = useMemo(() => {
    const q = omniQuery.trim().toLowerCase();
    if (!q) return { students: [] as Student[], teachers: [] as typeof coreDirectory.teachers };
    const matchedStudents = intel.activeStudents
      .filter((s) =>
        `${s.firstName} ${s.lastName} ${s.admissionNo} ${s.fatherName} ${s.guardianPhone} ${s.className} ${getStudentVillage(s)}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
    const matchedTeachers = coreDirectory.teachers
      .filter((tch) =>
        `${tch.name} ${tch.phone} ${tch.designation || ''}`.toLowerCase().includes(q)
      )
      .slice(0, 3);
    return { students: matchedStudents, teachers: matchedTeachers };
  }, [omniQuery, intel.activeStudents, coreDirectory.teachers]);

  const recentNotices = useMemo(() => [...coreDirectory.notices].slice(0, 4), [coreDirectory.notices]);
  const recentFees = useMemo(() => [...financeData.feeRecords].slice(0, 6), [financeData.feeRecords]);

  // Dashboard inline actions
  const handleLeaveDecision = (leaveId: string, status: 'APPROVED' | 'REJECTED') => {
    updateAcademicOps((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((l) =>
        l.id === leaveId
          ? { ...l, status, reviewedBy: user?.displayName || user?.email || userRole }
          : l
      ),
    }));
  };

  const handlePublishQuickNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickNoticeTitle.trim() || !quickNoticeBody.trim()) return;
    const newNotice: Notice = {
      id: generateId('ntc'),
      titleEn: quickNoticeTitle.trim(),
      titleHi: quickNoticeTitle.trim(),
      contentEn: quickNoticeBody.trim(),
      contentHi: quickNoticeBody.trim(),
      targetRole: 'ALL',
      date: today,
      isImportant: quickNoticeImportant,
      createdBy: user?.displayName || user?.email || userRole,
    };
    updateCoreDirectory((prev) => ({
      ...prev,
      notices: [newNotice, ...prev.notices],
    }));
    setQuickNoticeTitle('');
    setQuickNoticeBody('');
    setQuickNoticeImportant(false);
    setNoticePublishedBanner(true);
    setTimeout(() => setNoticePublishedBanner(false), 3500);
  };

  // Max value for monthly SVG bar chart
  const maxCashflowVal = Math.max(
    1000,
    ...intel.monthlyCashflow.map((m) => Math.max(m.collected, m.outflow))
  );

  // SVG Attendance ring math
  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (intel.attendancePct / 100) * ringCircumference;

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* ================================================================= */}
      {/* 0. DIRECT LIVE WEBSITE SETTINGS, THEMES & SUPABASE 24x7 BAR       */}
      {/* ================================================================= */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white p-4 border-2 border-amber-300 shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
              🌐 DIRECT LIVE WEBSITE &amp; SUPABASE CLOUD
            </span>
            <span className="text-xs font-extrabold text-amber-200">
              बिना किसी index.html फाइल के 100% डायरेक्ट लाइव सिंक · 6 वेबसाइट व सिस्टम थीम्स
            </span>
          </div>
          <p className="text-sm font-black">
            पब्लिक वेबसाइट का <span className="text-amber-300 underline">Admission Open बैनर, टिकर, थीम्स और कंटेंट</span> सीधे यहाँ से लाइव बदलें:
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('smart_hub')}
            className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black inline-flex items-center gap-2 cursor-pointer shadow-md"
          >
            <span>✨ 5-in-1 स्मार्ट एडवांस टूल्स खोलें (परिवार फीस, सर्टिफिकेट, पेपर मेकर)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('website')}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-2 cursor-pointer shadow-md"
          >
            <span>🌐 वेबसाइट सेटिंग व थीम्स (Website CMS)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-4 h-4 text-amber-300" />
            <span>⇅ छात्र लिस्ट सॉर्टिंग व 10/12 अंक जांच</span>
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 1. EXECUTIVE ROYAL SCHOOL COMMAND HERO + OMNI-SEARCH              */}
      {/* ================================================================= */}
      <div className="rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-[#081742] via-[#0B1D51] to-[#132C78] text-white">
        <div className="h-1.5 bg-gradient-to-r from-[#D90429] via-[#E11D48] to-[#3B82F6]" />
        <div className="p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          {/* Left: Official Crest + Greeting + School Identity */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="bg-white rounded-xl p-2 shrink-0 self-start sm:self-auto">
              <img
                src={logoSrc}
                alt="Madani Memorial Public School — Nagora, Badnawar, Dhar - MP"
                className="h-16 w-auto max-w-[220px] object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-blue-200 font-medium">
                <span>{greeting}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-white">Session {activeSession}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3 text-rose-300" />
                  {today}
                </span>
                {lastSyncedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-300 font-mono">Synced {lastSyncedAt}</span>
                  </>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white mt-1">
                MADANI MEMORIAL PUBLIC SCHOOL
              </h1>
              <p className="text-xs text-blue-200 mt-0.5">
                Nagora, Tehsil Badnawar, Dist. Dhar (M.P.) ·{' '}
                {coreDirectory.settings.affiliationBoard || 'MPBSE / CBSE'}
                {coreDirectory.settings.uDiseCode ? ` · UDISE: ${coreDirectory.settings.uDiseCode}` : ''}
              </p>
            </div>
          </div>

          {/* Right: Global Omni-Search + Primary Actions */}
          <div className="flex flex-col sm:items-end gap-3 w-full xl:w-auto xl:min-w-[440px]">
            {/* Live Omni-Search */}
            <div className="relative w-full">
              <Search className="w-4 h-4 text-blue-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={omniQuery}
                onChange={(e) => setOmniQuery(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'तुरंत छात्र / शिक्षक खोजें (नाम, प्रवेश क्र., मोबाइल, गाँव)...'
                    : 'Instant search student or staff (name, adm no, phone, village)...'
                }
                className="w-full h-10 pl-10 pr-9 rounded-xl bg-white/12 border border-white/20 text-xs text-white placeholder:text-blue-200/80 focus:outline-none focus:bg-white/18 focus:border-white/50 transition-colors"
              />
              {omniQuery && (
                <button
                  type="button"
                  onClick={() => setOmniQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-blue-200 hover:text-white cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {/* Live Omni-Search Dropdown */}
              {omniQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-11 z-40 bg-white text-slate-900 border border-slate-200 rounded-xl shadow-xl overflow-hidden">
                  {omniMatches.students.length === 0 && omniMatches.teachers.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      No matching students or teachers found for &ldquo;{omniQuery}&rdquo;.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                      {omniMatches.students.map((s) => {
                        const fb = getStudentFeeBreakdown(s);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setSelectedQuickStudent(s);
                              setOmniQuery('');
                            }}
                            className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-blue-50/70 text-left cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {s.firstName} {s.lastName}{' '}
                                <span className="font-mono text-slate-500 font-normal">
                                  ({s.className}-{s.section} · Adm {s.admissionNo})
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                Father: {s.fatherName || '—'} · {fb.village} · {s.guardianPhone || '—'}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <span
                                className={`text-[11px] font-mono font-bold ${
                                  fb.pendingFee > 0 ? 'text-[#D90429]' : 'text-emerald-700'
                                }`}
                              >
                                {fb.pendingFee > 0
                                  ? `Due ${formatCurrency(fb.pendingFee)}`
                                  : 'Fees Paid'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                      {omniMatches.teachers.map((tch) => (
                        <button
                          key={tch.id}
                          type="button"
                          onClick={() => {
                            setOmniQuery('');
                            onNavigate('faculty');
                          }}
                          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B1D51] truncate">
                              {tch.name} · {tch.designation || 'Teacher'}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono">
                              Staff · {tch.phone || '—'}
                            </p>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Hero Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  printElementWithStyles(
                    dailySummaryPrintRef.current,
                    `MMPS Daily Executive Report - ${today}`,
                    'A4 portrait'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'दैनिक रिपोर्ट प्रिंट' : 'Daily Report'}</span>
              </button>

              <button
                type="button"
                onClick={handleSyncOfficialLogoToCloud}
                disabled={syncingLogo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {logoSyncedMsg ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    <span className="text-emerald-200">Logo Synced</span>
                  </>
                ) : (
                  <>
                    <CloudUpload className="w-3.5 h-3.5 text-rose-300" />
                    <span>{syncingLogo ? 'Syncing...' : 'Sync Logo'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#0B1D51] hover:bg-blue-50 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-[#0018A8]" />
                <span>{lang === 'hi' ? 'प्रिंट स्टूडियो' : 'Print Studio'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-xs"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'समग्र रिपोर्ट्स (MIS)' : 'Reports & MIS'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('students')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t(lang, 'newAdmission')}</span>
              </button>

              <PWAInstallButton lang={lang} variant="banner" />
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 1B. DESKTOP & MOBILE PWA APP INSTALLER + WEBSITE / DOMAIN BANNER  */}
      {/* ================================================================= */}
      <PWAInstallButton lang={lang} variant="card" />

      {/* ================================================================= */}
      {/* 2. 6-METRIC EXECUTIVE KPI STRIP                                   */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {/* KPI 1: Active Students */}
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="bg-white border border-slate-200 hover:border-[#0018A8] rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t(lang, 'totalStudents')}</span>
            <Users className="w-4 h-4 text-[#0018A8]" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0B1D51] mt-2">
            {intel.totalStudents}
          </p>
          <p className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums truncate">
            B: {intel.boysCount} · G: {intel.girlsCount} · TC: {intel.tcIssuedCount}
          </p>
        </button>

        {/* KPI 2: Today's Attendance with SVG Ring */}
        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="bg-white border border-slate-200 hover:border-emerald-600 rounded-xl p-4 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-500 block">
              {t(lang, 'todayAttendance')}
            </span>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-2">
              {intel.markedToday > 0 ? `${intel.attendancePct}%` : '—'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums truncate">
              P: {intel.presentToday} · A: {intel.absentToday}
            </p>
          </div>
          <svg width="54" height="54" viewBox="0 0 54 54" className="shrink-0">
            <circle cx="27" cy="27" r={ringRadius} fill="none" stroke="#E2E8F0" strokeWidth="5" />
            <circle
              cx="27"
              cy="27"
              r={ringRadius}
              fill="none"
              stroke={intel.attendancePct >= 75 ? '#16A34A' : '#D97706'}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={intel.markedToday > 0 ? ringOffset : ringCircumference}
              transform="rotate(-90 27 27)"
            />
          </svg>
        </button>

        {/* KPI 3: Total Fee Collected */}
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="bg-white border border-slate-200 hover:border-[#0018A8] rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              {t(lang, 'totalFeeCollected')}
            </span>
            <IndianRupee className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-2 truncate">
            {formatCurrency(intel.totalFeeCollected)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums truncate">
            Today: <strong className="text-slate-800">{formatCurrency(intel.todayFeeCollected)}</strong>
          </p>
        </button>

        {/* KPI 4: Pending Dues + Progress Bar */}
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="bg-white border border-slate-200 hover:border-[#D90429] rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              {lang === 'hi' ? 'बकाया शुल्क' : 'Pending Fee Dues'}
            </span>
            <TrendingUp className="w-4 h-4 text-[#D90429]" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#D90429] mt-2 truncate">
            {formatCurrency(intel.totalPendingFee)}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0018A8] rounded-full"
                style={{ width: `${intel.collectionRatePct}%` }}
              />
            </div>
            <span className="text-[10.5px] font-mono font-bold text-slate-600 tabular-nums">
              {intel.collectionRatePct}%
            </span>
          </div>
        </button>

        {/* KPI 5: Faculty & Staff */}
        <button
          type="button"
          onClick={() => onNavigate('faculty')}
          className="bg-white border border-slate-200 hover:border-[#0018A8] rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              {t(lang, 'activeFaculty')}
            </span>
            <Briefcase className="w-4 h-4 text-[#0B1D51]" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0B1D51] mt-2">
            {intel.totalStaff}
          </p>
          <p className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums truncate">
            Present: {intel.staffPresentToday}/{intel.todayTeacherMarked || intel.totalStaff} · Leaves:{' '}
            {intel.pendingLeavesList.length}
          </p>
        </button>

        {/* KPI 6: Admissions, Exams & Docs Pulse */}
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="bg-white border border-slate-200 hover:border-[#D90429] rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              {lang === 'hi' ? 'प्रवेश व दस्तावेज़' : 'Admissions & Docs'}
            </span>
            <Award className="w-4 h-4 text-[#D90429]" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0018A8] mt-2">
            {intel.newAdmissionRequests.length}
            <span className="text-xs font-sans font-semibold text-slate-500 ml-1">New</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums truncate">
            Exams: {intel.totalExams} · Docs Issued: {intel.issuedDocumentsCount}
          </p>
        </button>
      </div>

      {/* ================================================================= */}
      {/* 3. SMART ACTION RADAR (Birthdays, Pending Leaves, Online Requests) */}
      {/* ================================================================= */}
      {(intel.birthdayStudents.length > 0 ||
        intel.pendingLeavesList.length > 0 ||
        intel.newAdmissionRequests.length > 0 ||
        intel.incompleteDocsCount > 0) && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0B1D51] flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-[#D90429]" />
              <span>
                {lang === 'hi'
                  ? 'आज के आवश्यक कार्य और अलर्ट (Smart Action Radar)'
                  : "Today's Action Radar & Approvals"}
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              {intel.newAdmissionRequests.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('students')}
                  className="font-semibold text-[#0018A8] hover:underline cursor-pointer"
                >
                  {intel.newAdmissionRequests.length} Online Admission Enquiries →
                </button>
              )}
              {intel.incompleteDocsCount > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('students')}
                  className="font-semibold text-amber-700 hover:underline cursor-pointer"
                >
                  {intel.incompleteDocsCount} Incomplete Document Files →
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Pending Leave Quick Approvals */}
            {intel.pendingLeavesList.length > 0 && (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                <div className="px-3.5 py-2 bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Pending Leave Approvals ({intel.pendingLeavesList.length})</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('operations')}
                    className="text-[#0018A8] font-semibold hover:underline cursor-pointer"
                  >
                    All Leaves
                  </button>
                </div>
                {intel.pendingLeavesList.slice(0, 3).map((lv) => (
                  <div
                    key={lv.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {lv.applicantName}{' '}
                        <span className="font-normal text-slate-500">({lv.classOrRole})</span>
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {lv.fromDate} → {lv.toDate} · {lv.reason}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLeaveDecision(lv.id, 'APPROVED')}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLeaveDecision(lv.id, 'REJECTED')}
                        className="px-2 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-bold cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Today's Student Birthdays with 1-Click WhatsApp Wish */}
            {intel.birthdayStudents.length > 0 && (
              <div className="border border-amber-200 bg-amber-50/40 rounded-lg divide-y divide-amber-100">
                <div className="px-3.5 py-2 bg-amber-50 flex items-center justify-between text-xs font-bold text-amber-900">
                  <span className="flex items-center gap-1.5">
                    <Cake className="w-3.5 h-3.5 text-[#D90429]" />
                    <span>Today&apos;s Student Birthdays ({intel.birthdayStudents.length})</span>
                  </span>
                  <span className="font-mono text-[11px]">{today}</span>
                </div>
                {intel.birthdayStudents.slice(0, 3).map((st) => (
                  <div
                    key={st.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {st.firstName} {st.lastName} ({st.className}-{st.section})
                      </p>
                      <p className="text-[11px] text-slate-600 truncate">
                        Father: {st.fatherName || '—'} · DOB: {st.dob}
                      </p>
                    </div>
                    {st.guardianPhone && (
                      <a
                        href={buildWhatsAppUrl(
                          st.guardianPhone,
                          `🎂 *Happy Birthday ${st.firstName}!* 🎉\n\n` +
                            `Madani Memorial Public School, Nagora की ओर से छात्र *${st.firstName} ${st.lastName}* (${st.className}) को जन्मदिन की हार्दिक शुभकामनाएँ! ईश्वर आपको उत्तम स्वास्थ्य, सफलता और उज्ज्वल भविष्य प्रदान करे। 🌟`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>Wish</span>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 4. INTERACTIVE ANALYTICS STUDIO (Financial + Academic Visuals)    */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT (7 cols): Financial Intelligence Charts */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-extrabold text-[#0B1D51]">
                  {lang === 'hi'
                    ? 'वित्तीय विश्लेषण (Financial Intelligence)'
                    : 'Financial Intelligence & Fee Analytics'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Session {activeSession} · Net Surplus:{' '}
                  <strong className="font-mono text-emerald-700">
                    {formatCurrency(intel.netBalance)}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    ['MONTHLY', 'Monthly'],
                    ['VILLAGE', 'Village Fees'],
                    ['MODES', 'Pay Modes'],
                  ] as Array<[FinanceChartTab, string]>
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFinanceTab(id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      financeTab === id
                        ? 'bg-white text-[#0B1D51] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab A: 6-Month Cashflow SVG Grouped Bar Chart */}
            {financeTab === 'MONTHLY' && (
              <div className="pt-4">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#0018A8] inline-block" />
                      Fee Collected
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#D90429] inline-block" />
                      Expenses &amp; Salaries
                    </span>
                  </div>
                  {hoveredBarIdx !== null && intel.monthlyCashflow[hoveredBarIdx] && (
                    <span className="font-mono text-[11px] font-bold text-[#0B1D51]">
                      {intel.monthlyCashflow[hoveredBarIdx].label}: +
                      {formatCurrency(intel.monthlyCashflow[hoveredBarIdx].collected)} / -
                      {formatCurrency(intel.monthlyCashflow[hoveredBarIdx].outflow)}
                    </span>
                  )}
                </div>

                <div className="w-full overflow-x-auto">
                  <svg viewBox="0 0 600 220" className="w-full h-52 min-w-[440px]">
                    {/* Horizontal grid lines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((step, i) => {
                      const y = 185 - step * 155;
                      const val = Math.round(maxCashflowVal * step);
                      return (
                        <g key={i}>
                          <line
                            x1="54"
                            y1={y}
                            x2="585"
                            y2={y}
                            stroke="#E2E8F0"
                            strokeDasharray="3 3"
                          />
                          <text
                            x="48"
                            y={y + 3}
                            textAnchor="end"
                            fill="#64748B"
                            fontSize="9.5"
                            fontFamily="monospace"
                          >
                            {val >= 1000 ? `${Math.round(val / 1000)}k` : val}
                          </text>
                        </g>
                      );
                    })}

                    {/* Grouped Bars */}
                    {intel.monthlyCashflow.map((m, idx) => {
                      const groupX = 72 + idx * 85;
                      const colH = Math.max(
                        m.collected > 0 ? 4 : 0,
                        Math.round((m.collected / maxCashflowVal) * 155)
                      );
                      const outH = Math.max(
                        m.outflow > 0 ? 4 : 0,
                        Math.round((m.outflow / maxCashflowVal) * 155)
                      );
                      const isHover = hoveredBarIdx === idx;
                      return (
                        <g
                          key={m.key}
                          onMouseEnter={() => setHoveredBarIdx(idx)}
                          onMouseLeave={() => setHoveredBarIdx(null)}
                          className="cursor-pointer"
                        >
                          {isHover && (
                            <rect
                              x={groupX - 8}
                              y="24"
                              width="68"
                              height="165"
                              rx="6"
                              fill="#F1F5F9"
                            />
                          )}
                          <rect
                            x={groupX}
                            y={185 - colH}
                            width="22"
                            height={colH}
                            rx="4"
                            fill="#0018A8"
                          />
                          <rect
                            x={groupX + 26}
                            y={185 - outH}
                            width="22"
                            height={outH}
                            rx="4"
                            fill="#D90429"
                            opacity="0.88"
                          />
                          <text
                            x={groupX + 24}
                            y="204"
                            textAnchor="middle"
                            fill="#334155"
                            fontSize="11"
                            fontWeight="600"
                          >
                            {m.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            )}

            {/* Tab B: Village Category Fee Performance */}
            {financeTab === 'VILLAGE' && (
              <div className="pt-4 space-y-3 max-h-60 overflow-y-auto pr-1">
                {intel.villageStats.map((v) => {
                  const pct =
                    v.expected > 0 ? Math.min(100, Math.round((v.collected / v.expected) * 100)) : 0;
                  return (
                    <div key={v.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900">
                          {v.name}{' '}
                          <span className="font-normal text-slate-500">({v.students} students)</span>
                        </span>
                        <span className="font-mono tabular-nums text-[11px]">
                          <strong className="text-emerald-700">{formatCurrency(v.collected)}</strong>{' '}
                          / {formatCurrency(v.expected)}{' '}
                          <span className="text-[#D90429]">
                            (Due {formatCurrency(v.pending)})
                          </span>
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#0018A8] to-emerald-600 rounded-full"
                          style={{ width: `${Math.max(pct, v.collected > 0 ? 4 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab C: Payment Mode Breakdown */}
            {financeTab === 'MODES' && (
              <div className="pt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { key: 'CASH', label: 'Cash Counter', color: 'text-emerald-700' },
                  { key: 'UPI', label: 'UPI / QR Pay', color: 'text-[#0018A8]' },
                  { key: 'BANK_TRANSFER', label: 'Bank Transfer', color: 'text-[#0B1D51]' },
                  { key: 'CHEQUE', label: 'Cheque / DD', color: 'text-amber-700' },
                ].map((m) => {
                  const amt = intel.modeTotals[m.key] || 0;
                  const share =
                    intel.totalFeeCollected > 0
                      ? Math.round((amt / intel.totalFeeCollected) * 100)
                      : 0;
                  return (
                    <div
                      key={m.key}
                      className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70"
                    >
                      <p className="text-[11px] font-semibold text-slate-500">{m.label}</p>
                      <p className={`text-lg font-extrabold font-mono tabular-nums mt-1 ${m.color}`}>
                        {formatCurrency(amt)}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-1">{share}% share</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Summary Bar */}
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block text-[11px]">Expected Session Fees</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatCurrency(intel.totalExpectedSessionFee)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Total Expenses &amp; Salary</span>
              <span className="font-mono font-bold text-[#D90429] tabular-nums">
                {formatCurrency(intel.totalOutflow)}
              </span>
            </div>
            <div className="text-right">
              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="text-xs font-bold text-[#0018A8] hover:underline cursor-pointer"
              >
                Open Full Ledger →
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT (5 cols): Enrollment, Village & 7-Day Attendance Intelligence */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <h2 className="text-sm font-extrabold text-[#0B1D51]">
                {lang === 'hi' ? 'छात्र एवं उपस्थिति ग्राफ' : 'Enrollment & Attendance'}
              </h2>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    ['CLASSES', 'Classes'],
                    ['VILLAGES', 'Villages'],
                    ['ATTENDANCE_TREND', '7-Day Att.'],
                  ] as Array<[AcademicChartTab, string]>
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAcademicTab(id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      academicTab === id
                        ? 'bg-white text-[#0B1D51] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Class Distribution */}
            {academicTab === 'CLASSES' && (
              <div className="pt-3 space-y-2 max-h-60 overflow-y-auto pr-1">
                {classCounts.map(([cls, count], idx) => {
                  const pct =
                    intel.totalStudents > 0 ? Math.round((count / intel.totalStudents) * 100) : 0;
                  return (
                    <div
                      key={`cls_${cls}_${idx}`}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="font-semibold text-slate-800 w-20 shrink-0 truncate">
                        {cls}
                      </span>
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#D90429] to-[#0018A8] rounded-full"
                          style={{ width: `${Math.max(pct, count > 0 ? 5 : 0)}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[#0B1D51] w-9 text-right">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Village / Route Distribution */}
            {academicTab === 'VILLAGES' && (
              <div className="pt-3 space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {intel.villageStats.map((v) => {
                  const pct =
                    intel.totalStudents > 0
                      ? Math.round((v.students / intel.totalStudents) * 100)
                      : 0;
                  return (
                    <div
                      key={v.name}
                      className="flex items-center justify-between gap-3 text-xs py-1"
                    >
                      <span className="font-bold text-slate-800 w-24 shrink-0 truncate">
                        {v.name}
                      </span>
                      <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0018A8] rounded-full"
                          style={{ width: `${Math.max(pct, v.students > 0 ? 6 : 0)}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums font-bold text-slate-800 w-16 text-right">
                        {v.students} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 7-Day Attendance Trend SVG */}
            {academicTab === 'ATTENDANCE_TREND' && (
              <div className="pt-4">
                {intel.attendanceTrend.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    No attendance records marked yet.
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => onNavigate('attendance')}
                        className="px-3.5 py-1.5 rounded-lg bg-[#0018A8] text-white font-semibold cursor-pointer"
                      >
                        Mark Today&apos;s Attendance
                      </button>
                    </div>
                  </div>
                ) : (
                  <svg viewBox="0 0 380 185" className="w-full h-48">
                    {[0, 50, 100].map((v) => {
                      const y = 150 - (v / 100) * 120;
                      return (
                        <g key={v}>
                          <line
                            x1="34"
                            y1={y}
                            x2="365"
                            y2={y}
                            stroke="#E2E8F0"
                            strokeDasharray="3 3"
                          />
                          <text
                            x="28"
                            y={y + 3}
                            textAnchor="end"
                            fill="#64748B"
                            fontSize="9"
                            fontFamily="monospace"
                          >
                            {v}%
                          </text>
                        </g>
                      );
                    })}
                    {intel.attendanceTrend.map((pt, i) => {
                      const x = 56 + i * 48;
                      const h = Math.max(4, Math.round((pt.pct / 100) * 120));
                      return (
                        <g key={pt.date}>
                          <rect
                            x={x - 13}
                            y={150 - h}
                            width="26"
                            height={h}
                            rx="4"
                            fill={pt.pct >= 75 ? '#16A34A' : '#D97706'}
                          />
                          <text
                            x={x}
                            y={144 - h}
                            textAnchor="middle"
                            fill="#0F172A"
                            fontSize="9.5"
                            fontWeight="700"
                            fontFamily="monospace"
                          >
                            {pt.pct}%
                          </text>
                          <text
                            x={x}
                            y="168"
                            textAnchor="middle"
                            fill="#475569"
                            fontSize="9.5"
                            fontFamily="monospace"
                          >
                            {pt.shortDate}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>
            )}
          </div>

          {/* Share Public Admission Portal Quick Strip */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-600 truncate">
              Online Admission Portal Link
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(portalUrl);
                  setCopiedPortal(true);
                  setTimeout(() => setCopiedPortal(false), 2500);
                }}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
              >
                {copiedPortal ? 'Copied!' : 'Copy Link'}
              </button>
              <a
                href={buildWhatsAppUrl(
                  '',
                  `✨ *ADMISSIONS OPEN (${activeSession}) — Madani Memorial Public School, Nagora (Badnawar, Dhar - MP)* ✨\n\nघर बैठे ऑनलाइन एडमिशन फॉर्म भरें:\n${portalUrl}`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <Share2 className="w-3 h-3" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 5. 3-COLUMN LIVE OPERATIONAL COMMAND GRID                         */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* COL 1 (4 cols): Priority Pending Fee Defaulters with 1-Click WhatsApp */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0B1D51]">
              {lang === 'hi' ? 'शीर्ष बकाया शुल्क छात्र' : 'Top Pending Fee Accounts'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-xs font-semibold text-[#D90429] hover:underline cursor-pointer"
            >
              Collect Fee
            </button>
          </div>
          {intel.defaulters.length === 0 ? (
            <div className="p-8 text-center text-xs text-emerald-700 font-semibold">
              All active students have zero pending fee dues!
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-88 overflow-y-auto">
              {intel.defaulters.slice(0, 6).map((d) => (
                <div
                  key={d.student.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-2.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedQuickStudent(d.student)}
                    className="min-w-0 text-left cursor-pointer"
                  >
                    <p className="font-bold text-slate-900 truncate hover:text-[#0018A8]">
                      {d.student.firstName} {d.student.lastName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {d.student.className} · {d.village} · Paid {formatCurrency(d.paidFee)}
                    </p>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums font-extrabold text-[#D90429]">
                      {formatCurrency(d.pendingFee)}
                    </span>
                    {d.student.guardianPhone && (
                      <a
                        href={buildWhatsAppUrl(
                          d.student.guardianPhone,
                          `📌 *Fee Reminder — Madani Memorial Public School, Nagora*\n\nप्रिय अभिभावक *${d.student.fatherName || ''}* जी,\nछात्र *${d.student.firstName} ${d.student.lastName}* (${d.student.className}, गाँव: ${d.village}) का सत्र ${activeSession} का शेष शुल्क *${formatCurrency(d.pendingFee)}* बकाया है। कृपया शीघ्र कार्यालय में जमा कर रसीद प्राप्त करें। धन्यवाद! 🙏`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        title="Send WhatsApp Fee Reminder"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* COL 2 (4 cols): Recent Fee Receipts OR Quick Notice Publisher */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMiddleTab('RECEIPTS')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  middleTab === 'RECEIPTS' ? 'bg-white text-[#0B1D51] shadow-2xs' : 'text-slate-600'
                }`}
              >
                Recent Receipts
              </button>
              <button
                type="button"
                onClick={() => setMiddleTab('QUICK_NOTICE')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  middleTab === 'QUICK_NOTICE'
                    ? 'bg-white text-[#D90429] shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                + Quick Notice
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(middleTab === 'RECEIPTS' ? 'finance' : 'operations')}
              className="text-xs font-semibold text-[#0018A8] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>

          {middleTab === 'RECEIPTS' ? (
            recentFees.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No fee receipts recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-88 overflow-y-auto">
                {recentFees.map((f, idx) => (
                  <div
                    key={f.id || `fee_${idx}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{f.studentName}</p>
                      <p className="text-[11px] text-slate-500 font-mono truncate">
                        {f.receiptNo} · {f.className} · {f.paymentMode} · {f.paymentDate}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-emerald-700 shrink-0">
                      +{formatCurrency(f.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : (
            <form onSubmit={handlePublishQuickNotice} className="p-4 space-y-2.5">
              {noticePublishedBanner && (
                <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                  Notice published &amp; synced to Mobile App!
                </div>
              )}
              <input
                type="text"
                required
                value={quickNoticeTitle}
                onChange={(e) => setQuickNoticeTitle(e.target.value)}
                placeholder="Notice Headline (Hindi / English)..."
                className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg"
              />
              <textarea
                rows={4}
                required
                value={quickNoticeBody}
                onChange={(e) => setQuickNoticeBody(e.target.value)}
                placeholder="Write school announcement, holiday, or PTM notice..."
                className="w-full p-2.5 text-xs border border-slate-200 rounded-lg"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quickNoticeImportant}
                    onChange={(e) => setQuickNoticeImportant(e.target.checked)}
                    className="accent-[#D90429]"
                  />
                  <span>Mark Urgent / Important</span>
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Publish Live</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* COL 3 (4 cols): Upcoming Exam Dates & Recent Bilingual Notices */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0B1D51] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#0018A8]" />
              <span>{lang === 'hi' ? 'सूचनाएँ एवं आगामी परीक्षाएं' : 'Notices & Upcoming Exams'}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="text-xs font-semibold text-[#0018A8] hover:underline cursor-pointer"
            >
              Date Sheet
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-88 overflow-y-auto">
            {intel.upcomingSchedules.length > 0 && (
              <div className="p-3.5 bg-blue-50/40 space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase text-[#0018A8]">
                  Upcoming Exam Papers ({intel.upcomingSchedules.length})
                </p>
                {intel.upcomingSchedules.slice(0, 3).map((es) => (
                  <div
                    key={es.id}
                    className="flex items-center justify-between text-xs text-slate-800"
                  >
                    <span className="truncate font-semibold">
                      {es.className} · {es.subject}
                    </span>
                    <span className="font-mono text-[11px] text-slate-600 shrink-0">
                      {es.examDate} ({es.startTime})
                    </span>
                  </div>
                ))}
              </div>
            )}

            {recentNotices.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No notices published yet. Switch to &ldquo;+ Quick Notice&rdquo; to post one now.
              </div>
            ) : (
              recentNotices.map((n, idx) => (
                <div key={n.id || `ntc_${idx}`} className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 truncate">
                      {lang === 'hi' ? n.titleHi || n.titleEn : n.titleEn || n.titleHi}
                    </h3>
                    <span className="text-[10.5px] font-mono text-slate-500 shrink-0">
                      {n.date}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-slate-600 line-clamp-2">
                    {lang === 'hi' ? n.contentHi || n.contentEn : n.contentEn || n.contentHi}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 6. 8-MODULE COMPACT WORKSPACE LAUNCHPAD                           */}
      {/* ================================================================= */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-extrabold text-[#0B1D51] uppercase tracking-wider">
            {t(lang, 'quickActions')}
          </h2>
          <span className="text-[11px] text-slate-500">Direct module shortcuts</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-9 gap-2.5">
          {[
            { id: 'students', tab: 'students' as ActiveTab, label: t(lang, 'newAdmission'), icon: UserPlus, accent: 'bg-[#D90429]' },
            { id: 'finance', tab: 'finance' as ActiveTab, label: t(lang, 'collectFee'), icon: IndianRupee, accent: 'bg-[#0018A8]' },
            { id: 'attendance', tab: 'attendance' as ActiveTab, label: t(lang, 'markAttendance'), icon: CalendarCheck, accent: 'bg-emerald-700' },
            { id: 'exams', tab: 'exams' as ActiveTab, label: t(lang, 'navExams'), icon: Award, accent: 'bg-[#0B1D51]' },
            {
              id: 'homework_shortcut',
              tab: 'academics' as ActiveTab,
              subTab: 'homework',
              label: lang === 'hi' ? 'गृहकार्य (PDF/Word/JPG)' : 'Homework (PDF/Word/JPG)',
              icon: BookOpen,
              accent: 'bg-amber-600',
            },
            { id: 'documents', tab: 'documents' as ActiveTab, label: t(lang, 'navDocuments'), icon: Printer, accent: 'bg-[#D90429]' },
            { id: 'faculty', tab: 'faculty' as ActiveTab, label: t(lang, 'navFaculty'), icon: Briefcase, accent: 'bg-[#0018A8]' },
            { id: 'academics', tab: 'academics' as ActiveTab, label: t(lang, 'navAcademics'), icon: BookOpen, accent: 'bg-[#0B1D51]' },
            { id: 'operations', tab: 'operations' as ActiveTab, label: t(lang, 'publishNotice'), icon: Megaphone, accent: 'bg-amber-700' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.subTab) {
                    dispatchModuleSubTab(item.tab, item.subTab);
                    onNavigate(item.tab);
                    setTimeout(() => dispatchModuleSubTab(item.tab, item.subTab!), 40);
                  } else {
                    onNavigate(item.tab);
                  }
                }}
                className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:border-[#0018A8] hover:bg-slate-50 text-left transition-colors cursor-pointer"
              >
                <div
                  className={`w-7 h-7 rounded-md ${item.accent} text-white flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-bold text-slate-800 truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* QUICK STUDENT 360° SNAPSHOT MODAL (Triggered from Omni-Search)    */}
      {/* ================================================================= */}
      {selectedQuickStudent && (() => {
        const st = selectedQuickStudent;
        const fb = getStudentFeeBreakdown(st);
        const photo = resolveMediaUri(st.photoUrl, mediaCache, '');
        const stAtt = academicOps.studentAttendance.filter((a) => a.studentId === st.id);
        const stPresent = stAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
        const stPct = stAtt.length > 0 ? Math.round((stPresent / stAtt.length) * 100) : 0;

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-xl">
              <div className="px-5 py-4 bg-[#0B1D51] text-white flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-white/15 overflow-hidden flex items-center justify-center shrink-0 font-bold text-sm">
                    {photo ? (
                      <img
                        src={photo}
                        alt={st.firstName}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      (st.firstName || 'S')[0]
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold truncate">
                      {st.firstName} {st.lastName}
                    </h3>
                    <p className="text-xs text-blue-200 font-mono truncate">
                      {st.className}-{st.section} · Adm {st.admissionNo} · {fb.village}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedQuickStudent(null)}
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-2.5 text-slate-700">
                  <div>
                    <span className="text-slate-500 block">Father / Mother</span>
                    <strong className="text-slate-900">
                      {st.fatherName || '—'} / {st.motherName || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Guardian Mobile</span>
                    <strong className="font-mono text-slate-900">{st.guardianPhone || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">DOB / Samagra ID</span>
                    <strong className="font-mono text-slate-900">
                      {st.dob || '—'} · {st.sssmId || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Attendance Record</span>
                    <strong className="font-mono text-emerald-700">
                      {stAtt.length > 0 ? `${stPct}% (${stPresent}/${stAtt.length})` : 'Not marked'}
                    </strong>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-[10.5px] text-slate-500 block">Net Session Fee</span>
                    <strong className="font-mono text-sm text-slate-900">
                      {formatCurrency(fb.netPayable)}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                    <span className="text-[10.5px] text-emerald-700 block">Paid</span>
                    <strong className="font-mono text-sm text-emerald-800">
                      {formatCurrency(fb.paidFee)}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200">
                    <span className="text-[10.5px] text-rose-700 block">Pending Due</span>
                    <strong className="font-mono text-sm text-[#D90429]">
                      {formatCurrency(fb.pendingFee)}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  {st.guardianPhone && (
                    <a
                      href={buildWhatsAppUrl(
                        st.guardianPhone,
                        `🙏 *Madani Memorial Public School, Nagora*\nछात्र: *${st.firstName} ${st.lastName}* (${st.className})\nगाँव कैटेगरी: ${fb.village}\nकुल शुल्क: ${formatCurrency(fb.netPayable)} | जमा: ${formatCurrency(fb.paidFee)} | शेष बकाया: *${formatCurrency(fb.pendingFee)}*`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Parent</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedQuickStudent(null);
                      onNavigate('documents');
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 font-bold text-slate-800 cursor-pointer"
                  >
                    Print Certificate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedQuickStudent(null);
                      onNavigate('finance');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white font-bold cursor-pointer"
                  >
                    Collect Fee
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================================================================= */}
      {/* HIDDEN A4 PRINCIPAL DAILY EXECUTIVE SUMMARY FOR 1-CLICK PRINT     */}
      {/* ================================================================= */}
      <div className="hidden">
        <div ref={dailySummaryPrintRef} className="p-8 bg-white text-slate-900 font-sans">
          <div className="flex items-center justify-between border-b-2 border-[#0B1D51] pb-4 mb-5">
            <div className="flex items-center gap-4">
              <img src={logoSrc} alt="MMPS Logo" className="h-14 object-contain" />
              <div>
                <h1 className="text-xl font-extrabold text-[#0B1D51]">
                  MADANI MEMORIAL PUBLIC SCHOOL
                </h1>
                <p className="text-xs text-slate-600">
                  Nagora, Tehsil Badnawar, Dist. Dhar (M.P.) · Session {activeSession}
                </p>
              </div>
            </div>
            <div className="text-right text-xs font-mono">
              <div className="font-bold text-[#D90429]">DAILY EXECUTIVE REPORT</div>
              <div>Date: {today}</div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 mb-5 text-center">
            <div className="border border-slate-300 p-3 rounded">
              <div className="text-[10px] text-slate-500">Active Students</div>
              <div className="text-xl font-extrabold font-mono">{intel.totalStudents}</div>
            </div>
            <div className="border border-slate-300 p-3 rounded">
              <div className="text-[10px] text-slate-500">Today&apos;s Attendance</div>
              <div className="text-xl font-extrabold font-mono">
                {intel.markedToday > 0 ? `${intel.attendancePct}%` : '—'}
              </div>
            </div>
            <div className="border border-slate-300 p-3 rounded">
              <div className="text-[10px] text-slate-500">Today&apos;s Collection</div>
              <div className="text-xl font-extrabold font-mono text-emerald-700">
                {formatCurrency(intel.todayFeeCollected)}
              </div>
            </div>
            <div className="border border-slate-300 p-3 rounded">
              <div className="text-[10px] text-slate-500">Total Pending Dues</div>
              <div className="text-xl font-extrabold font-mono text-[#D90429]">
                {formatCurrency(intel.totalPendingFee)}
              </div>
            </div>
          </div>

          <h2 className="text-xs font-extrabold uppercase text-[#0B1D51] mb-2">
            Village Category Fee &amp; Student Summary
          </h2>
          <table className="w-full border-collapse text-xs mb-6">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2.5 py-1.5 text-left">Village Category</th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-right">Students</th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-right">Expected Fees</th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-right">Collected</th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-right">Pending Due</th>
              </tr>
            </thead>
            <tbody>
              {intel.villageStats.map((v) => (
                <tr key={v.name}>
                  <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">{v.name}</td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono">
                    {v.students}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono">
                    {formatCurrency(v.expected)}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono text-emerald-700">
                    {formatCurrency(v.collected)}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono text-[#D90429]">
                    {formatCurrency(v.pending)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-10 pt-6 flex justify-between text-xs font-bold">
            <span>Office Accountant Signature</span>
            <span>Principal Signature &amp; Seal</span>
          </div>
        </div>
      </div>
    </div>
  );
};
