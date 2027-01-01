import React, { useMemo, useRef, useState } from 'react';
import {
  UserPlus,
  IndianRupee,
  CalendarCheck,
  Award,
  Briefcase,
  ArrowRight,
  ArrowUpRight,
  Clock,
  Users,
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
  CreditCard,
  Bus,
  Banknote,
  ClipboardList,
  Building2,
  Layers,
  GraduationCap,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { ActiveTab, Notice, Student } from '../../types/erp';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import { resolveBrandSizing } from '../../lib/brandSizingUtils';
import { t } from '../../lib/i18n';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { printElementWithStyles } from '../../lib/printUtils';
import { SHARED_APP_URL } from '../../lib/firebase';
import { dispatchModuleSubTab } from '../Layout';

interface DashboardViewProps {
  onNavigate: (tab: ActiveTab) => void;
}

type FinanceChartTab = 'MONTHLY' | 'VILLAGE' | 'MODES';
type AcademicChartTab = 'ATTENDANCE_TREND' | 'CLASSES' | 'VILLAGES';
type FeedMiddleTab = 'RECEIPTS' | 'QUICK_NOTICE';
type CoverageFilter = 'ALL' | 'NEEDS_FILL' | 'COMPLETE';

type ColorThemeKey =
  | 'blue'
  | 'indigo'
  | 'amber'
  | 'cyan'
  | 'emerald'
  | 'teal'
  | 'violet'
  | 'fuchsia'
  | 'rose'
  | 'orange'
  | 'sky'
  | 'lime';

interface ColorThemeStyle {
  surface: string;
  border: string;
  iconBg: string;
  title: string;
  accent: string;
  barFill: string;
  barTrack: string;
  divider: string;
}

const CARD_THEMES: Record<ColorThemeKey, ColorThemeStyle> = {
  blue: {
    surface: 'bg-gradient-to-br from-blue-50/90 via-white to-blue-50/40',
    border: 'border-blue-200 hover:border-blue-400',
    iconBg: 'bg-blue-600 text-white',
    title: 'text-blue-950',
    accent: 'text-blue-700',
    barFill: 'bg-blue-600',
    barTrack: 'bg-blue-200/75',
    divider: 'border-blue-100',
  },
  indigo: {
    surface: 'bg-gradient-to-br from-indigo-50/90 via-white to-indigo-50/40',
    border: 'border-indigo-200 hover:border-indigo-400',
    iconBg: 'bg-indigo-600 text-white',
    title: 'text-indigo-950',
    accent: 'text-indigo-700',
    barFill: 'bg-indigo-600',
    barTrack: 'bg-indigo-200/75',
    divider: 'border-indigo-100',
  },
  amber: {
    surface: 'bg-gradient-to-br from-amber-50/90 via-white to-amber-50/40',
    border: 'border-amber-200 hover:border-amber-400',
    iconBg: 'bg-amber-600 text-white',
    title: 'text-amber-950',
    accent: 'text-amber-700',
    barFill: 'bg-amber-600',
    barTrack: 'bg-amber-200/75',
    divider: 'border-amber-100',
  },
  cyan: {
    surface: 'bg-gradient-to-br from-cyan-50/90 via-white to-cyan-50/40',
    border: 'border-cyan-200 hover:border-cyan-400',
    iconBg: 'bg-cyan-600 text-white',
    title: 'text-cyan-950',
    accent: 'text-cyan-700',
    barFill: 'bg-cyan-600',
    barTrack: 'bg-cyan-200/75',
    divider: 'border-cyan-100',
  },
  emerald: {
    surface: 'bg-gradient-to-br from-emerald-50/90 via-white to-emerald-50/40',
    border: 'border-emerald-200 hover:border-emerald-400',
    iconBg: 'bg-emerald-600 text-white',
    title: 'text-emerald-950',
    accent: 'text-emerald-700',
    barFill: 'bg-emerald-600',
    barTrack: 'bg-emerald-200/75',
    divider: 'border-emerald-100',
  },
  teal: {
    surface: 'bg-gradient-to-br from-teal-50/90 via-white to-teal-50/40',
    border: 'border-teal-200 hover:border-teal-400',
    iconBg: 'bg-teal-600 text-white',
    title: 'text-teal-950',
    accent: 'text-teal-700',
    barFill: 'bg-teal-600',
    barTrack: 'bg-teal-200/75',
    divider: 'border-teal-100',
  },
  violet: {
    surface: 'bg-gradient-to-br from-violet-50/90 via-white to-violet-50/40',
    border: 'border-violet-200 hover:border-violet-400',
    iconBg: 'bg-violet-600 text-white',
    title: 'text-violet-950',
    accent: 'text-violet-700',
    barFill: 'bg-violet-600',
    barTrack: 'bg-violet-200/75',
    divider: 'border-violet-100',
  },
  fuchsia: {
    surface: 'bg-gradient-to-br from-fuchsia-50/90 via-white to-fuchsia-50/40',
    border: 'border-fuchsia-200 hover:border-fuchsia-400',
    iconBg: 'bg-fuchsia-600 text-white',
    title: 'text-fuchsia-950',
    accent: 'text-fuchsia-700',
    barFill: 'bg-fuchsia-600',
    barTrack: 'bg-fuchsia-200/75',
    divider: 'border-fuchsia-100',
  },
  rose: {
    surface: 'bg-gradient-to-br from-rose-50/90 via-white to-rose-50/40',
    border: 'border-rose-200 hover:border-rose-400',
    iconBg: 'bg-rose-600 text-white',
    title: 'text-rose-950',
    accent: 'text-rose-700',
    barFill: 'bg-rose-600',
    barTrack: 'bg-rose-200/75',
    divider: 'border-rose-100',
  },
  orange: {
    surface: 'bg-gradient-to-br from-orange-50/90 via-white to-orange-50/40',
    border: 'border-orange-200 hover:border-orange-400',
    iconBg: 'bg-orange-600 text-white',
    title: 'text-orange-950',
    accent: 'text-orange-700',
    barFill: 'bg-orange-600',
    barTrack: 'bg-orange-200/75',
    divider: 'border-orange-100',
  },
  sky: {
    surface: 'bg-gradient-to-br from-sky-50/90 via-white to-sky-50/40',
    border: 'border-sky-200 hover:border-sky-400',
    iconBg: 'bg-sky-600 text-white',
    title: 'text-sky-950',
    accent: 'text-sky-700',
    barFill: 'bg-sky-600',
    barTrack: 'bg-sky-200/75',
    divider: 'border-sky-100',
  },
  lime: {
    surface: 'bg-gradient-to-br from-lime-50/90 via-white to-lime-50/40',
    border: 'border-lime-300 hover:border-lime-500',
    iconBg: 'bg-lime-700 text-white',
    title: 'text-lime-950',
    accent: 'text-lime-800',
    barFill: 'bg-lime-600',
    barTrack: 'bg-lime-200/80',
    divider: 'border-lime-200/70',
  },
};

interface ErpDataBoxItem {
  id: string;
  titleHi: string;
  titleEn: string;
  theme: ColorThemeKey;
  icon: React.ComponentType<{ className?: string }>;
  tab: ActiveTab;
  subTab?: string;
  filledCount: number;
  blankCount: number;
  totalCount: number;
  levelPct: number;
  headlineValue: string;
  filledLabel: string;
  blankLabel: string;
  metaLine: string;
}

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
    accessControl,
    mediaCache,
    lastSyncedAt,
    updateCoreDirectory,
    updateAcademicOps,
  } = useErp();

  // Omni-search & Student Quick 360° Drawer
  const [omniQuery, setOmniQuery] = useState('');
  const [selectedQuickStudent, setSelectedQuickStudent] = useState<Student | null>(null);

  // ERP Data Feed Coverage Filter
  const [coverageFilter, setCoverageFilter] = useState<CoverageFilter>('ALL');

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
  const roundLogoSrc =
    resolveDocumentLogo(coreDirectory.settings, mediaCache) || DEFAULT_DOCUMENT_CREST_LOGO;
  const brandSizing = resolveBrandSizing(coreDirectory.settings);

  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return lang === 'hi' ? 'सुप्रभात (Good Morning)' : 'Good Morning';
    if (hr < 17) return lang === 'hi' ? 'नमस्ते (Good Afternoon)' : 'Good Afternoon';
    return lang === 'hi' ? 'शुभ संध्या (Good Evening)' : 'Good Evening';
  }, [lang]);

  const portalUrl = `${SHARED_APP_URL}/?portal=admission`;

  const openModule = (tab: ActiveTab, subTab?: string) => {
    if (subTab) {
      dispatchModuleSubTab(tab, subTab);
      onNavigate(tab);
      setTimeout(() => dispatchModuleSubTab(tab, subTab), 50);
    } else {
      onNavigate(tab);
    }
  };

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

  // Comprehensive School Intelligence Metrics
  const intel = useMemo(() => {
    const activeStudents = studentsData.students.filter(
      (s) => s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE'
    );
    const totalRegisteredStudents = studentsData.students.length;
    const tcIssuedCount = studentsData.students.filter((s) => s.status === 'TC_ISSUED').length;
    const boysCount = activeStudents.filter((s) =>
      (s.gender || '').toLowerCase().startsWith('m')
    ).length;
    const girlsCount = activeStudents.filter((s) =>
      (s.gender || '').toLowerCase().startsWith('f')
    ).length;

    const activeTeachers = coreDirectory.teachers.filter((tch) => tch.isActive !== false);
    const totalStaff = activeTeachers.length;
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

    // Student-by-student fee & profile completeness intelligence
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
    let profilesCompleteCount = 0;
    let withPhotoCount = 0;
    let withPhoneCount = 0;
    let kycCompleteCount = 0;
    let withAadharCount = 0;
    let withSamagraCount = 0;
    let withBankCount = 0;
    let routeAssignedCount = 0;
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

      // Profile completeness
      const hasPhoto = Boolean(s.photoUrl && s.photoUrl.trim().length > 0);
      const hasPhone = Boolean(s.guardianPhone && s.guardianPhone.trim().length >= 8);
      const hasFather = Boolean(s.fatherName && s.fatherName.trim().length > 0);
      const hasDob = Boolean(s.dob && s.dob.trim().length >= 6);
      if (hasPhoto) withPhotoCount += 1;
      if (hasPhone) withPhoneCount += 1;
      if (hasPhoto && hasPhone && hasFather && hasDob) profilesCompleteCount += 1;

      // KYC completeness
      const hasAadhar = Boolean(s.aadharNo && s.aadharNo.trim().length >= 8);
      const hasSamagra = Boolean(s.sssmId && s.sssmId.trim().length >= 6);
      const hasBank = Boolean(s.bankAccountNo && s.bankAccountNo.trim().length >= 6);
      if (hasAadhar) withAadharCount += 1;
      if (hasSamagra) withSamagraCount += 1;
      if (hasBank) withBankCount += 1;
      if (hasAadhar && hasSamagra) kycCompleteCount += 1;

      // Route / Village mapping completeness
      const rawRoute = (s.villageCategory || studentsData.studentRouteMap?.[s.id] || s.busRouteId || '').trim();
      if (rawRoute && rawRoute !== '-1') routeAssignedCount += 1;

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

    // Exam Marks Student Coverage
    const activeStudentIds = new Set(activeStudents.map((s) => s.id));
    const latestExam = academicOps.exams[academicOps.exams.length - 1];
    const latestExamMarks = latestExam
      ? academicOps.examMarks.filter((m) => m.examId === latestExam.id)
      : [];
    const targetMarks = latestExamMarks.length > 0 ? latestExamMarks : academicOps.examMarks;
    const studentsWithMarksSet = new Set<string>();
    targetMarks.forEach((m) => {
      if (activeStudentIds.has(m.studentId)) studentsWithMarksSet.add(m.studentId);
    });

    // Staff profile & payroll completeness
    let staffProfileComplete = 0;
    let staffWithBank = 0;
    let staffWithSalary = 0;
    let teachersWithPeriods = 0;
    const classesWithTimetableSet = new Set<string>();
    academicOps.timetableEntries.forEach((tt) => {
      if (tt.className) classesWithTimetableSet.add(tt.className.toLowerCase());
    });

    activeTeachers.forEach((tch) => {
      const hasPhone = Boolean(tch.phone && tch.phone.trim().length >= 8);
      const hasSalary = Number(tch.salary || 0) > 0;
      const hasBankOrUpi = Boolean(
        tch.payoutDetails?.accountNumber?.trim() || tch.payoutDetails?.upiId?.trim()
      );
      if (hasSalary) staffWithSalary += 1;
      if (hasBankOrUpi) staffWithBank += 1;
      if (hasPhone && hasSalary && (hasBankOrUpi || Boolean(tch.aadharNo?.trim()))) {
        staffProfileComplete += 1;
      }
      if ((tch.classSubjectAssignments || []).length > 0) {
        teachersWithPeriods += 1;
        (tch.classSubjectAssignments || []).forEach((a) => {
          if (a.className) classesWithTimetableSet.add(a.className.toLowerCase());
        });
      }
    });

    const currentMonthName = now.toLocaleString('en-US', { month: 'long' });
    const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const paidStaffThisMonthSet = new Set<string>();
    const activeTeacherIdSet = new Set(activeTeachers.map((tch) => tch.id));
    financeData.salaries.forEach((sal) => {
      if (sal.status !== 'PAID') return;
      const matchMonth =
        (sal.month || '').toLowerCase() === currentMonthName.toLowerCase() ||
        (sal.paymentDate || '').startsWith(currentYearMonth);
      if (matchMonth && activeTeacherIdSet.has(sal.teacherId)) {
        paidStaffThisMonthSet.add(sal.teacherId);
      }
    });

    // Classes with timetable & subjects/homework
    const schoolClassNames = coreDirectory.classes
      .map((c) => (typeof c === 'string' ? c : c?.name || ''))
      .filter(Boolean);
    const classesWithTimetableCount = schoolClassNames.filter((cls) =>
      classesWithTimetableSet.has(cls.toLowerCase())
    ).length;

    const classesWithAcadFeedSet = new Set<string>();
    coreDirectory.subjects.forEach((sub) => {
      if (sub.className) classesWithAcadFeedSet.add(sub.className.toLowerCase());
    });
    coreDirectory.homework.forEach((hw) => {
      if (hw.className) classesWithAcadFeedSet.add(hw.className.toLowerCase());
    });
    (academicOps.syllabusItems || []).forEach((sy) => {
      if (sy.className) classesWithAcadFeedSet.add(sy.className.toLowerCase());
    });
    const syllabusItems = academicOps.syllabusItems || [];
    const syllabusCompletedCount = syllabusItems.filter(
      (sy) =>
        sy.status === 'COMPLETED' ||
        sy.status === 'REVISION_DONE' ||
        Number(sy.completionPercent || 0) >= 100
    ).length;
    const classesWithAcadFeedCount =
      classesWithAcadFeedSet.size > 0
        ? schoolClassNames.filter((cls) => classesWithAcadFeedSet.has(cls.toLowerCase())).length
        : coreDirectory.subjects.length > 0
        ? schoolClassNames.length
        : 0;

    // School Setup & Operations 10-point factual readiness check
    const settings = coreDirectory.settings;
    const setupChecks = [
      Boolean(settings.schoolName?.trim()),
      Boolean(settings.address?.trim() && settings.phone?.trim()),
      Boolean(settings.uDiseCode?.trim()),
      Boolean(settings.affiliationNo?.trim() || settings.affiliationBoard?.trim()),
      Boolean(settings.principalName?.trim()),
      Boolean(settings.logoPath?.trim()),
      financeData.feeStructures.length > 0,
      coreDirectory.notices.length > 0,
      academicOps.libraryBooks.length > 0,
      (academicOps.holidays || []).length > 0 || accessControl.credentials.length > 0,
    ];
    const setupFilledCount = setupChecks.filter(Boolean).length;

    return {
      activeStudents,
      activeTeachers,
      totalStudents: activeStudents.length,
      totalRegisteredStudents,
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
      // ERP-wide fill/blank analytics
      profilesCompleteCount,
      withPhotoCount,
      withPhoneCount,
      kycCompleteCount,
      withAadharCount,
      withSamagraCount,
      withBankCount,
      routeAssignedCount,
      studentsWithMarksCount: studentsWithMarksSet.size,
      latestExamName: latestExam?.name || '',
      staffProfileComplete,
      staffWithBank,
      staffWithSalary,
      teachersWithPeriods,
      currentMonthName,
      paidStaffThisMonthCount: paidStaffThisMonthSet.size,
      totalClasses: schoolClassNames.length,
      classesWithTimetableCount,
      syllabusItemsCount: syllabusItems.length,
      syllabusCompletedCount,
      classesWithAcadFeedCount,
      setupFilledCount,
      setupTotalCount: setupChecks.length,
    };
  }, [
    studentsData,
    coreDirectory,
    academicOps,
    financeData,
    accessControl,
    activeSession,
    today,
    todayMonthDay,
  ]);

  // 12 Colorful ERP-Wide Data Feed Boxes (Every Module with Live Filled vs Blank Level Line)
  const erpDataBoxes: ErpDataBoxItem[] = useMemo(() => {
    const pct = (filled: number, total: number) =>
      total > 0 ? Math.min(100, Math.max(0, Math.round((filled / total) * 100))) : 0;

    const totalSt = intel.totalStudents;
    const docsComplete = Math.max(0, totalSt - intel.incompleteDocsCount);
    const feePaidStudents = Math.max(0, totalSt - intel.defaulters.length);
    const markedTodayClamped = Math.min(intel.markedToday, totalSt);

    const acadFilled =
      intel.syllabusItemsCount > 0 ? intel.syllabusCompletedCount : intel.classesWithAcadFeedCount;
    const acadTotal =
      intel.syllabusItemsCount > 0 ? intel.syllabusItemsCount : intel.totalClasses;

    return [
      {
        id: 'student_profiles',
        titleHi: 'छात्र प्रोफ़ाइल व फोटो',
        titleEn: 'Student Profiles & Photos',
        theme: 'blue',
        icon: Users,
        tab: 'students',
        subTab: 'directory',
        filledCount: intel.profilesCompleteCount,
        blankCount: Math.max(0, totalSt - intel.profilesCompleteCount),
        totalCount: totalSt,
        levelPct: pct(intel.profilesCompleteCount, totalSt),
        headlineValue: `${intel.profilesCompleteCount} / ${totalSt}`,
        filledLabel: `${intel.profilesCompleteCount} पूर्ण`,
        blankLabel: `${Math.max(0, totalSt - intel.profilesCompleteCount)} खाली`,
        metaLine: `Photos: ${intel.withPhotoCount}/${totalSt} · Mobile: ${intel.withPhoneCount}/${totalSt}`,
      },
      {
        id: 'student_kyc',
        titleHi: 'आधार, समग्र व बैंक KYC',
        titleEn: 'Aadhaar, Samagra & Bank IDs',
        theme: 'indigo',
        icon: CreditCard,
        tab: 'students',
        subTab: 'bulk_edit',
        filledCount: intel.kycCompleteCount,
        blankCount: Math.max(0, totalSt - intel.kycCompleteCount),
        totalCount: totalSt,
        levelPct: pct(intel.kycCompleteCount, totalSt),
        headlineValue: `${intel.kycCompleteCount} / ${totalSt}`,
        filledLabel: `${intel.kycCompleteCount} भरा`,
        blankLabel: `${Math.max(0, totalSt - intel.kycCompleteCount)} खाली`,
        metaLine: `Aadhaar: ${intel.withAadharCount} · Samagra: ${intel.withSamagraCount} · Bank: ${intel.withBankCount}`,
      },
      {
        id: 'student_docs',
        titleHi: 'छात्र दस्तावेज़ चेकलिस्ट',
        titleEn: 'Student Documents File',
        theme: 'amber',
        icon: FileCheck2,
        tab: 'students',
        subTab: 'documents',
        filledCount: docsComplete,
        blankCount: intel.incompleteDocsCount,
        totalCount: totalSt,
        levelPct: pct(docsComplete, totalSt),
        headlineValue: `${docsComplete} / ${totalSt}`,
        filledLabel: `${docsComplete} फ़ाइल पूर्ण`,
        blankLabel: `${intel.incompleteDocsCount} अधूरा`,
        metaLine:
          lang === 'hi'
            ? 'जन्म प्रमाण, आधार, समग्र व पासपोर्ट फोटो'
            : 'Birth Cert, Aadhaar, Samagra & Photo',
      },
      {
        id: 'village_routes',
        titleHi: 'गाँव व बस रूट आवंटन',
        titleEn: 'Village & Bus Route Feed',
        theme: 'cyan',
        icon: Bus,
        tab: 'operations',
        subTab: 'transport',
        filledCount: intel.routeAssignedCount,
        blankCount: Math.max(0, totalSt - intel.routeAssignedCount),
        totalCount: totalSt,
        levelPct: pct(intel.routeAssignedCount, totalSt),
        headlineValue: `${intel.routeAssignedCount} / ${totalSt}`,
        filledLabel: `${intel.routeAssignedCount} मैप`,
        blankLabel: `${Math.max(0, totalSt - intel.routeAssignedCount)} खाली`,
        metaLine: `Bus Routes: ${coreDirectory.transportRoutes.length} · Village Groups: ${coreDirectory.routeFeeGroups.length}`,
      },
      {
        id: 'fee_collection',
        titleHi: 'फीस वसूली बनाम बकाया',
        titleEn: 'Fee Collection vs Dues',
        theme: 'emerald',
        icon: IndianRupee,
        tab: 'finance',
        subTab: 'collect',
        filledCount: feePaidStudents,
        blankCount: intel.defaulters.length,
        totalCount: totalSt,
        levelPct: intel.collectionRatePct,
        headlineValue: formatCurrency(intel.totalFeeCollected),
        filledLabel: `${feePaidStudents} छात्र क्लियर`,
        blankLabel: `${intel.defaulters.length} बकाया (${formatCurrency(intel.totalPendingFee)})`,
        metaLine: `Expected: ${formatCurrency(intel.totalExpectedSessionFee)} · Receipts: ${financeData.feeRecords.length}`,
      },
      {
        id: 'attendance_feed',
        titleHi: 'दैनिक व कुल उपस्थिति डेटा',
        titleEn: 'Daily & Total Attendance',
        theme: 'teal',
        icon: CalendarCheck,
        tab: 'attendance',
        subTab: 'register',
        filledCount: markedTodayClamped,
        blankCount: Math.max(0, totalSt - markedTodayClamped),
        totalCount: totalSt,
        levelPct: pct(markedTodayClamped, totalSt),
        headlineValue: `${markedTodayClamped} / ${totalSt}`,
        filledLabel: `आज मार्क: ${markedTodayClamped}`,
        blankLabel: `आज शेष: ${Math.max(0, totalSt - markedTodayClamped)}`,
        metaLine: `Cloud Saved Rows: ${academicOps.studentAttendance.length.toLocaleString('en-IN')} · P: ${intel.presentToday} · A: ${intel.absentToday}`,
      },
      {
        id: 'faculty_profiles',
        titleHi: 'शिक्षक प्रोफ़ाइल व बैंक KYC',
        titleEn: 'Faculty Profiles & Bank',
        theme: 'violet',
        icon: Briefcase,
        tab: 'faculty',
        filledCount: intel.staffProfileComplete,
        blankCount: Math.max(0, intel.totalStaff - intel.staffProfileComplete),
        totalCount: intel.totalStaff,
        levelPct: pct(intel.staffProfileComplete, intel.totalStaff),
        headlineValue: `${intel.staffProfileComplete} / ${intel.totalStaff}`,
        filledLabel: `${intel.staffProfileComplete} पूर्ण`,
        blankLabel: `${Math.max(0, intel.totalStaff - intel.staffProfileComplete)} खाली`,
        metaLine: `Bank/UPI: ${intel.staffWithBank}/${intel.totalStaff} · Salary Set: ${intel.staffWithSalary}/${intel.totalStaff}`,
      },
      {
        id: 'staff_payroll',
        titleHi: 'मासिक वेतन भुगतान स्थिति',
        titleEn: 'Monthly Staff Salary Slips',
        theme: 'fuchsia',
        icon: Banknote,
        tab: 'finance',
        subTab: 'salaries',
        filledCount: intel.paidStaffThisMonthCount,
        blankCount: Math.max(0, intel.totalStaff - intel.paidStaffThisMonthCount),
        totalCount: intel.totalStaff,
        levelPct: pct(intel.paidStaffThisMonthCount, intel.totalStaff),
        headlineValue: `${intel.paidStaffThisMonthCount} / ${intel.totalStaff}`,
        filledLabel: `${intel.paidStaffThisMonthCount} पेड (${intel.currentMonthName})`,
        blankLabel: `${Math.max(0, intel.totalStaff - intel.paidStaffThisMonthCount)} शेष`,
        metaLine: `Total Salary Slips Saved: ${financeData.salaries.length} · Expenses: ${financeData.expenses.length}`,
      },
      {
        id: 'exam_marks',
        titleHi: 'परीक्षा अंक प्रविष्टि स्तर',
        titleEn: 'Exam Marks Entry Feed',
        theme: 'rose',
        icon: GraduationCap,
        tab: 'exams',
        subTab: 'marks',
        filledCount: intel.studentsWithMarksCount,
        blankCount: Math.max(0, totalSt - intel.studentsWithMarksCount),
        totalCount: totalSt,
        levelPct: pct(intel.studentsWithMarksCount, totalSt),
        headlineValue: `${intel.studentsWithMarksCount} / ${totalSt}`,
        filledLabel: `${intel.studentsWithMarksCount} अंक दर्ज`,
        blankLabel: `${Math.max(0, totalSt - intel.studentsWithMarksCount)} खाली`,
        metaLine: `Exams: ${intel.totalExams} · Marks Rows: ${academicOps.examMarks.length} · Date Sheets: ${(academicOps.examSchedules || []).length}`,
      },
      {
        id: 'timetable_setup',
        titleHi: 'टाइम-टेबल व पीरियड आवंटन',
        titleEn: 'Weekly Timetable Coverage',
        theme: 'orange',
        icon: ClipboardList,
        tab: 'academics',
        subTab: 'timetable',
        filledCount: intel.classesWithTimetableCount,
        blankCount: Math.max(0, intel.totalClasses - intel.classesWithTimetableCount),
        totalCount: intel.totalClasses,
        levelPct: pct(intel.classesWithTimetableCount, intel.totalClasses),
        headlineValue: `${intel.classesWithTimetableCount} / ${intel.totalClasses}`,
        filledLabel: `${intel.classesWithTimetableCount} कक्षा सेट`,
        blankLabel: `${Math.max(0, intel.totalClasses - intel.classesWithTimetableCount)} खाली`,
        metaLine: `Periods: ${academicOps.timetableEntries.length} · Teachers Mapped: ${intel.teachersWithPeriods}/${intel.totalStaff}`,
      },
      {
        id: 'academics_content',
        titleHi: 'विषय, सिलेबस व होमवर्क',
        titleEn: 'Subjects, Syllabus & Homework',
        theme: 'sky',
        icon: BookOpen,
        tab: 'academics',
        subTab: intel.syllabusItemsCount > 0 ? 'syllabus' : 'classes',
        filledCount: acadFilled,
        blankCount: Math.max(0, acadTotal - acadFilled),
        totalCount: acadTotal,
        levelPct: pct(acadFilled, acadTotal),
        headlineValue: `${acadFilled} / ${acadTotal}`,
        filledLabel:
          intel.syllabusItemsCount > 0
            ? `${acadFilled} अध्याय पूर्ण`
            : `${acadFilled} कक्षा सक्रिय`,
        blankLabel:
          intel.syllabusItemsCount > 0
            ? `${Math.max(0, acadTotal - acadFilled)} शेष`
            : `${Math.max(0, acadTotal - acadFilled)} खाली`,
        metaLine: `Subjects: ${coreDirectory.subjects.length} · Homework: ${coreDirectory.homework.length} · Syllabus: ${intel.syllabusItemsCount}`,
      },
      {
        id: 'school_ops_setup',
        titleHi: 'स्कूल सेटअप, नोटिस व लाइब्रेरी',
        titleEn: 'School Identity & Operations',
        theme: 'lime',
        icon: Building2,
        tab: 'admin',
        filledCount: intel.setupFilledCount,
        blankCount: Math.max(0, intel.setupTotalCount - intel.setupFilledCount),
        totalCount: intel.setupTotalCount,
        levelPct: pct(intel.setupFilledCount, intel.setupTotalCount),
        headlineValue: `${intel.setupFilledCount} / ${intel.setupTotalCount}`,
        filledLabel: `${intel.setupFilledCount} सेटअप पूर्ण`,
        blankLabel: `${Math.max(0, intel.setupTotalCount - intel.setupFilledCount)} खाली`,
        metaLine: `Notices: ${coreDirectory.notices.length} · Books: ${academicOps.libraryBooks.length} · Holidays: ${(academicOps.holidays || []).length} · Logins: ${accessControl.credentials.length}`,
      },
    ];
  }, [intel, coreDirectory, financeData, academicOps, accessControl, lang]);

  // Overall ERP Data Completeness Summary (Strictly computed from real Filled/Total across all 12 boxes)
  const overallCoverage = useMemo(() => {
    const totalPctSum = erpDataBoxes.reduce((sum, b) => sum + b.levelPct, 0);
    const avgPct = erpDataBoxes.length > 0 ? Math.round(totalPctSum / erpDataBoxes.length) : 0;
    const completeModules = erpDataBoxes.filter((b) => b.levelPct >= 100).length;
    const needsFillModules = erpDataBoxes.filter((b) => b.levelPct < 100).length;
    return {
      avgPct,
      blankPct: Math.max(0, 100 - avgPct),
      completeModules,
      needsFillModules,
      totalModules: erpDataBoxes.length,
    };
  }, [erpDataBoxes]);

  const filteredDataBoxes = useMemo(() => {
    if (coverageFilter === 'NEEDS_FILL') return erpDataBoxes.filter((b) => b.levelPct < 100);
    if (coverageFilter === 'COMPLETE') return erpDataBoxes.filter((b) => b.levelPct >= 100);
    return erpDataBoxes;
  }, [erpDataBoxes, coverageFilter]);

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

  // Derived KPI Level Percentages
  const activeStudentsPct =
    intel.totalRegisteredStudents > 0
      ? Math.round((intel.totalStudents / intel.totalRegisteredStudents) * 100)
      : 0;
  const attMarkedPct =
    intel.totalStudents > 0
      ? Math.min(100, Math.round((intel.markedToday / intel.totalStudents) * 100))
      : 0;
  const pendingFeePct = Math.max(0, 100 - intel.collectionRatePct);
  const staffPresentPct =
    intel.totalStaff > 0
      ? Math.min(100, Math.round((intel.staffPresentToday / intel.totalStaff) * 100))
      : 0;
  const examCoveragePct =
    intel.totalStudents > 0
      ? Math.min(100, Math.round((intel.studentsWithMarksCount / intel.totalStudents) * 100))
      : 0;

  return (
    <div className="mmps-cashbook-canvas rounded-2xl border border-[#e7d4b3] p-3.5 sm:p-5 space-y-5 max-w-[1440px] mx-auto shadow-xs">
      {/* ================================================================= */}
      {/* 1. ROYAL HERITAGE EXECUTIVE COMMAND HEADER + OMNI-SEARCH          */}
      {/* ================================================================= */}
      <div className="mmps-cashbook-header rounded-2xl overflow-hidden border border-[#f5c46b]/55 text-white shadow-md">
        <div className="h-1 bg-gradient-to-r from-amber-300 via-yellow-100 to-amber-400" />
        <div className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Left: Official Round Crest Logo + Stretched Two-Color School Name Branding */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 flex-1 min-w-0">
            <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-full p-1 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shrink-0 self-start sm:self-auto shadow-lg">
              <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-0.5 overflow-hidden">
                <img
                  src={roundLogoSrc}
                  alt="Madani Memorial Public School Logo"
                  className="w-full h-full rounded-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-amber-100 font-semibold">
                <span>{greeting}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-amber-200 font-bold">Session {activeSession}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="w-3 h-3 text-amber-300" />
                  {today}
                </span>
                {lastSyncedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-200 font-mono tabular-nums">
                      Synced {lastSyncedAt}
                    </span>
                  </>
                )}
              </div>
              <h1 className="sr-only">
                {coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
              </h1>
              <div
                style={{ width: `${brandSizing.dashboardWidthPct}%` }}
                className="relative bg-white/98 rounded-xl px-3 py-1.5 mt-1.5 border-2 border-amber-300 shadow-md max-w-full"
              >
                <img
                  src={logoSrc}
                  alt={coreDirectory.settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                  style={{
                    width: '100%',
                    height: `clamp(48px, 6.2vw, ${brandSizing.dashboardHeightPx}px)`,
                    objectFit: brandSizing.dashboardFitMode === 'STRETCH' ? 'fill' : 'contain',
                  }}
                  className="block"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <p className="text-xs text-amber-100/90 font-medium">
                  {coreDirectory.settings.address || 'Nagora, Tehsil Badnawar'},{' '}
                  {coreDirectory.settings.district || 'Dhar'} ({coreDirectory.settings.state || 'M.P.'}) ·{' '}
                  {coreDirectory.settings.affiliationBoard || 'MPBSE / CBSE'}
                  {coreDirectory.settings.uDiseCode ? ` · UDISE: ${coreDirectory.settings.uDiseCode}` : ''}
                </p>
                {(userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') && (
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent('mmps_open_brand_sizer', {
                          detail: { section: 'dashboard' },
                        })
                      )
                    }
                    className="mmps-btn-3d-sm inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] text-[#4a1806] border border-[#fff2bf] text-[10.5px] font-black cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {lang === 'hi'
                        ? '↔ नाम साइज़ / स्ट्रेच बदलें'
                        : '↔ Resize / Stretch Name'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Live Omni-Search + 2 Essential Primary Actions */}
          <div className="flex flex-col sm:items-end gap-3 w-full xl:w-auto xl:min-w-[440px]">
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
                                className={`text-[11px] font-mono font-bold tabular-nums ${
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

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  printElementWithStyles(
                    dailySummaryPrintRef.current,
                    `MMPS Daily Executive Report - ${today}`,
                    'A4 portrait'
                  )
                }
                className="mmps-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border border-yellow-200 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'दैनिक रिपोर्ट प्रिंट' : 'Daily Report'}</span>
              </button>

              <button
                type="button"
                onClick={() => openModule('students', 'directory')}
                className="mmps-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 text-white border border-emerald-200/80 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5 text-amber-200" />
                <span>{t(lang, 'newAdmission')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 2. 6 ROYAL STITCHED-BORDER COLORFUL KPI CARDS (CASHBOOK STYLE)    */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* KPI 1: Active Students — Teal */}
        <button
          type="button"
          onClick={() => openModule('students', 'directory')}
          className="mmps-stitched-kpi bg-gradient-to-b from-[#17969e] to-[#0e6b73] p-3.5 text-left text-white cursor-pointer flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-white/95 truncate">
                🎓 {t(lang, 'totalStudents')}
              </span>
              <Users className="w-4 h-4 text-amber-200 shrink-0" />
            </div>
            <p className="text-2xl font-black font-mono tabular-nums text-white mt-1.5">
              {intel.totalStudents}
            </p>
            <p className="text-[10.5px] text-white/85 mt-0.5 font-mono tabular-nums truncate">
              B: {intel.boysCount} · G: {intel.girlsCount} · TC: {intel.tcIssuedCount}
            </p>
          </div>
          <div className="mt-2.5 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full bg-amber-300 rounded-full transition-all"
                style={{ width: `${activeStudentsPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-white/90">
              <span>Active {activeStudentsPct}%</span>
              <span>Total {intel.totalRegisteredStudents}</span>
            </div>
          </div>
        </button>

        {/* KPI 2: Today's Attendance — Emerald */}
        <button
          type="button"
          onClick={() => openModule('attendance', 'register')}
          className="mmps-stitched-kpi bg-gradient-to-b from-[#1ca460] to-[#117341] p-3.5 text-left text-white cursor-pointer flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-white/95 truncate">
                ✅ {t(lang, 'todayAttendance')}
              </span>
              <CalendarCheck className="w-4 h-4 text-amber-200 shrink-0" />
            </div>
            <p className="text-2xl font-black font-mono tabular-nums text-white mt-1.5">
              {intel.markedToday > 0 ? `${intel.attendancePct}%` : '0%'}
            </p>
            <p className="text-[10.5px] text-white/85 mt-0.5 font-mono tabular-nums truncate">
              P: {intel.presentToday} · A: {intel.absentToday} · Left: {Math.max(0, intel.totalStudents - intel.markedToday)}
            </p>
          </div>
          <div className="mt-2.5 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full bg-amber-300 rounded-full transition-all"
                style={{ width: `${attMarkedPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-white/90">
              <span>Marked {attMarkedPct}%</span>
              <span>Blank {100 - attMarkedPct}%</span>
            </div>
          </div>
        </button>

        {/* KPI 3: Total Fee Collected — Royal Blue */}
        <button
          type="button"
          onClick={() => openModule('finance', 'collect')}
          className="mmps-stitched-kpi bg-gradient-to-b from-[#2f66cc] to-[#1c4496] p-3.5 text-left text-white cursor-pointer flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-white/95 truncate">
                💰 {t(lang, 'totalFeeCollected')}
              </span>
              <IndianRupee className="w-4 h-4 text-amber-200 shrink-0" />
            </div>
            <p className="text-xl sm:text-2xl font-black font-mono tabular-nums text-white mt-1.5 truncate">
              {formatCurrency(intel.totalFeeCollected)}
            </p>
            <p className="text-[10.5px] text-white/85 mt-0.5 font-mono tabular-nums truncate">
              Today: <strong>{formatCurrency(intel.todayFeeCollected)}</strong>
            </p>
          </div>
          <div className="mt-2.5 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full bg-amber-300 rounded-full transition-all"
                style={{ width: `${intel.collectionRatePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-white/90">
              <span>Collected {intel.collectionRatePct}%</span>
              <span>Due {pendingFeePct}%</span>
            </div>
          </div>
        </button>

        {/* KPI 4: Pending Fee Dues — Crimson */}
        <button
          type="button"
          onClick={() => openModule('finance', 'dues')}
          className="mmps-stitched-kpi bg-gradient-to-b from-[#d9365f] to-[#a81c40] p-3.5 text-left text-white cursor-pointer flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-white/95 truncate">
                📉 {lang === 'hi' ? 'बकाया शुल्क' : 'Pending Fee Dues'}
              </span>
              <TrendingUp className="w-4 h-4 text-amber-200 shrink-0" />
            </div>
            <p className="text-xl sm:text-2xl font-black font-mono tabular-nums text-white mt-1.5 truncate">
              {formatCurrency(intel.totalPendingFee)}
            </p>
            <p className="text-[10.5px] text-white/85 mt-0.5 font-mono tabular-nums truncate">
              Due Accounts: {intel.defaulters.length} / {intel.totalStudents}
            </p>
          </div>
          <div className="mt-2.5 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full bg-amber-300 rounded-full transition-all"
                style={{ width: `${pendingFeePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-white/90">
              <span>Pending {pendingFeePct}%</span>
              <span>Paid {intel.collectionRatePct}%</span>
            </div>
          </div>
        </button>

        {/* KPI 5: Faculty & Staff — Royal Purple */}
        <button
          type="button"
          onClick={() => openModule('faculty')}
          className="mmps-stitched-kpi bg-gradient-to-b from-[#8b40c9] to-[#632499] p-3.5 text-left text-white cursor-pointer flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-white/95 truncate">
                👨‍🏫 {t(lang, 'activeFaculty')}
              </span>
              <Briefcase className="w-4 h-4 text-amber-200 shrink-0" />
            </div>
            <p className="text-2xl font-black font-mono tabular-nums text-white mt-1.5">
              {intel.totalStaff}
            </p>
            <p className="text-[10.5px] text-white/85 mt-0.5 font-mono tabular-nums truncate">
              Present: {intel.staffPresentToday}/{intel.totalStaff} · Leaves: {intel.pendingLeavesList.length}
            </p>
          </div>
          <div className="mt-2.5 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full bg-amber-300 rounded-full transition-all"
                style={{ width: `${staffPresentPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-white/90">
              <span>Present {staffPresentPct}%</span>
              <span>Blank {100 - staffPresentPct}%</span>
            </div>
          </div>
        </button>

        {/* KPI 6: Exams & Cloud Records — Royal Gold/Amber */}
        <button
          type="button"
          onClick={() => openModule('exams', 'marks')}
          className="mmps-stitched-kpi bg-gradient-to-b from-[#e0a224] to-[#b57a0d] p-3.5 text-left text-white cursor-pointer flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-white/95 truncate">
                🏆 {lang === 'hi' ? 'परीक्षा व क्लाउड डेटा' : 'Exams & Records'}
              </span>
              <Award className="w-4 h-4 text-amber-100 shrink-0" />
            </div>
            <p className="text-2xl font-black font-mono tabular-nums text-white mt-1.5">
              {intel.totalExams}
              <span className="text-xs font-sans font-bold text-white/90 ml-1">
                {lang === 'hi' ? 'परीक्षाएँ' : 'Exams'}
              </span>
            </p>
            <p className="text-[10.5px] text-white/85 mt-0.5 font-mono tabular-nums truncate">
              Marks: {academicOps.examMarks.length} · Docs: {intel.issuedDocumentsCount}
            </p>
          </div>
          <div className="mt-2.5 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all"
                style={{ width: `${examCoveragePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-white/90">
              <span>Filled {examCoveragePct}%</span>
              <span>Blank {100 - examCoveragePct}%</span>
            </div>
          </div>
        </button>
      </div>

      {/* ================================================================= */}
      {/* 2B. ROYAL 4-COLUMN ERP MODULE LAUNCHPAD (EXACT CASHBOOK DESIGN)   */}
      {/* ================================================================= */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#c98412] shrink-0" />
          <h2 className="text-base sm:text-lg font-black text-[#7a1e14] whitespace-nowrap">
            {lang === 'hi' ? 'सभी ERP मॉड्यूल नियंत्रण केंद्र' : 'All ERP Modules Command Hub'}
          </h2>
          <div className="h-[2px] flex-1 bg-gradient-to-r from-[#d69f3a]/70 via-[#e8c67d]/50 to-transparent rounded-full" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
          {/* Column 1: Student, Attendance & Academics */}
          <section className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-[#128a52] to-[#23a668] text-white px-3.5 py-2.5 border-b-2 border-[#e0b868]">
              <h3 className="text-xs sm:text-sm font-extrabold tracking-wide">
                {lang === 'hi' ? 'छात्र, उपस्थिति व शैक्षणिक' : 'Students, Attendance & Academics'}
              </h3>
            </div>
            <div className="p-2.5 space-y-2.5">
              {[
                { tab: 'students' as ActiveTab, titleHi: 'छात्र एवं प्रवेश केंद्र', titleEn: 'Students & Admission', sub: `(${intel.totalStudents} Active Students)`, border: 'border-[#118c54]', bg: 'from-[#f1fbf6] via-white to-[#def5ea]', iconBg: 'bg-[#118c54]', titleCls: 'text-[#0c663d]', icon: Users },
                { tab: 'attendance' as ActiveTab, titleHi: 'दैनिक उपस्थिति व QR', titleEn: 'Attendance & QR Hub', sub: `(Today ${intel.attendancePct}% · P:${intel.presentToday})`, border: 'border-[#0f8699]', bg: 'from-[#f0fbfd] via-white to-[#d6f2f7]', iconBg: 'bg-[#0f8699]', titleCls: 'text-[#0b5e6c]', icon: CalendarCheck },
                { tab: 'academics' as ActiveTab, titleHi: 'कक्षा, गृहकार्य व घंटी', titleEn: 'Academics & School Bell', sub: '(Timetable, Homework & Bell)', border: 'border-[#2157b8]', bg: 'from-[#f0f6ff] via-white to-[#dce8ff]', iconBg: 'bg-[#2157b8]', titleCls: 'text-[#18418c]', icon: BookOpen },
                { tab: 'faculty' as ActiveTab, titleHi: 'शिक्षक एवं स्टाफ प्रबंधन', titleEn: 'Faculty & Staff HR', sub: `(${intel.totalStaff} Registered Staff)`, border: 'border-[#7c30b5]', bg: 'from-[#faf3ff] via-white to-[#ebd6fc]', iconBg: 'bg-[#7c30b5]', titleCls: 'text-[#5b1f8a]', icon: Briefcase },
              ].map((m) => {
                const MIcon = m.icon;
                return (
                  <button
                    key={m.tab}
                    type="button"
                    onClick={() => onNavigate(m.tab)}
                    className={`mmps-cashbook-tile w-full text-left rounded-xl border-2 ${m.border} bg-gradient-to-r ${m.bg} px-3 py-2 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-8 h-8 rounded-xl ${m.iconBg} text-white flex items-center justify-center shadow-sm shrink-0`}>
                        <MIcon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-[12.5px] font-extrabold leading-tight truncate ${m.titleCls}`}>
                          {lang === 'hi' ? m.titleHi : m.titleEn}
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-600 truncate mt-0.5">{m.sub}</div>
                      </div>
                    </div>
                    <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${m.titleCls}`} />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Column 2: Finance, Cashbook & Exams */}
          <section className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-[#1f56b5] to-[#2c72d6] text-white px-3.5 py-2.5 border-b-2 border-[#e0b868]">
              <h3 className="text-xs sm:text-sm font-extrabold tracking-wide">
                {lang === 'hi' ? 'फीस, कैशबुक व परीक्षा' : 'Fees, Cashbook & Exams'}
              </h3>
            </div>
            <div className="p-2.5 space-y-2.5">
              {[
                { tab: 'finance' as ActiveTab, titleHi: 'स्मार्ट फीस व वेतन केंद्र', titleEn: 'Fees & Payroll Hub', sub: `(Collected ${formatCurrency(intel.totalFeeCollected)})`, border: 'border-[#c98412]', bg: 'from-[#fffbf0] via-white to-[#faecc8]', iconBg: 'bg-[#c98412]', titleCls: 'text-[#8c5a06]', icon: IndianRupee },
                { tab: 'accounts' as ActiveTab, titleHi: 'आय-व्यय रॉयल कैशबुक', titleEn: 'Income & Expense Cashbook', sub: '(Receipts, Bills, Loans & P&L)', border: 'border-[#118c54]', bg: 'from-[#f1fbf6] via-white to-[#def5ea]', iconBg: 'bg-[#118c54]', titleCls: 'text-[#0c663d]', icon: Banknote },
                { tab: 'exams' as ActiveTab, titleHi: 'परीक्षा, प्रवेश पत्र व रिजल्ट', titleEn: 'Exams & Report Cards', sub: `(${intel.totalExams} Exams · Online Portal)`, border: 'border-[#cc234d]', bg: 'from-[#fff3f6] via-white to-[#fadce5]', iconBg: 'bg-[#cc234d]', titleCls: 'text-[#9e1637]', icon: Award },
                { tab: 'documents' as ActiveTab, titleHi: 'ID कार्ड, TC व 16 प्रमाणपत्र', titleEn: 'Documents & Print Studio', sub: '(Pro Designers & Bulk Print)', border: 'border-[#3e42a8]', bg: 'from-[#f4f5ff] via-white to-[#dfe1fc]', iconBg: 'bg-[#3e42a8]', titleCls: 'text-[#2b2e7d]', icon: Printer },
              ].map((m) => {
                const MIcon = m.icon;
                return (
                  <button
                    key={m.tab}
                    type="button"
                    onClick={() => onNavigate(m.tab)}
                    className={`mmps-cashbook-tile w-full text-left rounded-xl border-2 ${m.border} bg-gradient-to-r ${m.bg} px-3 py-2 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-8 h-8 rounded-xl ${m.iconBg} text-white flex items-center justify-center shadow-sm shrink-0`}>
                        <MIcon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-[12.5px] font-extrabold leading-tight truncate ${m.titleCls}`}>
                          {lang === 'hi' ? m.titleHi : m.titleEn}
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-600 truncate mt-0.5">{m.sub}</div>
                      </div>
                    </div>
                    <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${m.titleCls}`} />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Column 3: Govt, UDISE+, Transport & Reports */}
          <section className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-[#0f8574] to-[#1aa18e] text-white px-3.5 py-2.5 border-b-2 border-[#e0b868]">
              <h3 className="text-xs sm:text-sm font-extrabold tracking-wide">
                {lang === 'hi' ? 'UDISE+, पंजियाँ, बस व रिपोर्ट्स' : 'UDISE+, Govt, Bus & Reports'}
              </h3>
            </div>
            <div className="p-2.5 space-y-2.5">
              {[
                { tab: 'udise_plus' as ActiveTab, titleHi: 'UDISE+ ऑटो-फिल व PEN हब', titleEn: 'UDISE+ Auto-Fill & PEN', sub: '(Chrome Ext & Bulk Excel)', border: 'border-[#2157b8]', bg: 'from-[#f0f6ff] via-white to-[#dce8ff]', iconBg: 'bg-[#2157b8]', titleCls: 'text-[#18418c]', icon: GraduationCap },
                { tab: 'mp_registers' as ActiveTab, titleHi: 'MP शासकीय पंजियाँ (13-in-1)', titleEn: 'MP Govt Registers', sub: '(Scholar, TC, RTE & RSKMP)', border: 'border-[#c98412]', bg: 'from-[#fffbf0] via-white to-[#faecc8]', iconBg: 'bg-[#c98412]', titleCls: 'text-[#8c5a06]', icon: ClipboardList },
                { tab: 'operations' as ActiveTab, titleHi: 'लाइव बस GPS, नोटिस व लाइब्रेरी', titleEn: 'Live Bus GPS & Operations', sub: `(${coreDirectory.transportRoutes.length} Routes · ${coreDirectory.notices.length} Notices)`, border: 'border-[#0f8699]', bg: 'from-[#f0fbfd] via-white to-[#d6f2f7]', iconBg: 'bg-[#0f8699]', titleCls: 'text-[#0b5e6c]', icon: Bus },
                { tab: 'reports' as ActiveTab, titleHi: 'संपूर्ण रिपोर्ट्स व एक्सेल', titleEn: 'Reports & Excel Analytics', sub: '(8 Master Printable Suites)', border: 'border-[#118c54]', bg: 'from-[#f1fbf6] via-white to-[#def5ea]', iconBg: 'bg-[#118c54]', titleCls: 'text-[#0c663d]', icon: FileCheck2 },
              ].map((m) => {
                const MIcon = m.icon;
                return (
                  <button
                    key={m.tab}
                    type="button"
                    onClick={() => onNavigate(m.tab)}
                    className={`mmps-cashbook-tile w-full text-left rounded-xl border-2 ${m.border} bg-gradient-to-r ${m.bg} px-3 py-2 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-8 h-8 rounded-xl ${m.iconBg} text-white flex items-center justify-center shadow-sm shrink-0`}>
                        <MIcon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-[12.5px] font-extrabold leading-tight truncate ${m.titleCls}`}>
                          {lang === 'hi' ? m.titleHi : m.titleEn}
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-600 truncate mt-0.5">{m.sub}</div>
                      </div>
                    </div>
                    <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${m.titleCls}`} />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Column 4: Website, Promotion, Smart Hub & Settings */}
          <section className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-[#78171c] to-[#9e262c] text-white px-3.5 py-2.5 border-b-2 border-[#e0b868]">
              <h3 className="text-xs sm:text-sm font-extrabold tracking-wide">
                {lang === 'hi' ? 'स्मार्ट हब, वेबसाइट व सेटिंग्स' : 'Smart Hub, Website & Settings'}
              </h3>
            </div>
            <div className="p-2.5 space-y-2.5">
              {[
                { tab: 'smart_hub' as ActiveTab, titleHi: '5-in-1 स्मार्ट एडवांस हब', titleEn: '5-in-1 Smart Advanced Hub', sub: '(Family Fee, Paper & WhatsApp)', border: 'border-[#7c30b5]', bg: 'from-[#faf3ff] via-white to-[#ebd6fc]', iconBg: 'bg-[#7c30b5]', titleCls: 'text-[#5b1f8a]', icon: Layers },
                { tab: 'website' as ActiveTab, titleHi: 'वेबसाइट CMS, साउंड व घड़ी', titleEn: 'Website CMS, Sound & Watch', sub: '(Edit All Text, MP3 & Themes)', border: 'border-[#cc234d]', bg: 'from-[#fff3f6] via-white to-[#fadce5]', iconBg: 'bg-[#cc234d]', titleCls: 'text-[#9e1637]', icon: Share2 },
                { tab: 'promotion' as ActiveTab, titleHi: 'FB / Insta एड्स व पोस्टर', titleEn: 'FB / Insta Ads & Posters', sub: '(HD Posters & Lead Tracker)', border: 'border-[#c98412]', bg: 'from-[#fffbf0] via-white to-[#faecc8]', iconBg: 'bg-[#c98412]', titleCls: 'text-[#8c5a06]', icon: Send },
                { tab: 'settings' as ActiveTab, titleHi: 'मास्टर सेटिंग्स व एडमिन', titleEn: 'Master Settings & Print', sub: '(9 Suites + Security Controls)', border: 'border-[#8f2424]', bg: 'from-[#fff5f5] via-white to-[#f5d7d7]', iconBg: 'bg-[#8f2424]', titleCls: 'text-[#6e1717]', icon: Building2 },
              ].map((m) => {
                const MIcon = m.icon;
                return (
                  <button
                    key={m.tab}
                    type="button"
                    onClick={() => onNavigate(m.tab)}
                    className={`mmps-cashbook-tile w-full text-left rounded-xl border-2 ${m.border} bg-gradient-to-r ${m.bg} px-3 py-2 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-8 h-8 rounded-xl ${m.iconBg} text-white flex items-center justify-center shadow-sm shrink-0`}>
                        <MIcon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-[12.5px] font-extrabold leading-tight truncate ${m.titleCls}`}>
                          {lang === 'hi' ? m.titleHi : m.titleEn}
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-600 truncate mt-0.5">{m.sub}</div>
                      </div>
                    </div>
                    <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${m.titleCls}`} />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 3. COMPLETE ERP DATA FEED & FILL-LEVEL MATRIX (12 COLORFUL BOXES) */}
      {/* ================================================================= */}
      <section className="bg-white/95 border border-[#d6c29d] rounded-2xl p-5 space-y-5 shadow-sm">
        {/* Matrix Header + Overall Level Bar + Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#efe2c6]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#78171c] to-[#b54513] text-amber-200 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[#7a1e14] tracking-tight">
                  {lang === 'hi'
                    ? 'संपूर्ण ERP डेटा फीड स्थिति — भरा बनाम खाली स्तर'
                    : 'Complete ERP Data Feed Status — Filled vs Blank Levels'}
                </h2>
                <p className="text-xs text-slate-500">
                  {lang === 'hi'
                    ? 'पूरे ERP में हर मॉड्यूल का लाइव डेटा स्तर देखें · किसी भी बॉक्स पर क्लिक कर सीधे खाली डेटा भरें'
                    : 'Live fill vs blank coverage across every ERP module · Click any box to open and fill blank records'}
                </p>
              </div>
            </div>
          </div>

          {/* Segmented Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start lg:self-auto">
            {(
              [
                ['ALL', lang === 'hi' ? `सभी (${overallCoverage.totalModules})` : `All (${overallCoverage.totalModules})`],
                [
                  'NEEDS_FILL',
                  lang === 'hi'
                    ? `खाली / शेष (${overallCoverage.needsFillModules})`
                    : `Needs Fill (${overallCoverage.needsFillModules})`,
                ],
                [
                  'COMPLETE',
                  lang === 'hi'
                    ? `पूर्ण (${overallCoverage.completeModules})`
                    : `Complete (${overallCoverage.completeModules})`,
                ],
              ] as Array<[CoverageFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCoverageFilter(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  coverageFilter === id
                    ? 'bg-white text-[#0B1D51] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Overall ERP Fill vs Blank Master Level Strip */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3.5 flex flex-col md:flex-row md:items-center gap-4">
          <div className="shrink-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {lang === 'hi' ? 'कुल ERP डेटा पूर्णता स्तर' : 'Overall ERP Fill Level'}
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-extrabold font-mono tabular-nums text-[#0B1D51]">
                {overallCoverage.avgPct}%
              </span>
              <span className="text-xs font-semibold text-emerald-700 font-mono tabular-nums">
                {lang === 'hi' ? 'भरा हुआ' : 'Filled'}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-xs font-semibold text-rose-600 font-mono tabular-nums">
                {overallCoverage.blankPct}% {lang === 'hi' ? 'खाली' : 'Blank'}
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-1.5">
            <div className="relative h-3.5 w-full rounded-full bg-rose-100 overflow-hidden border border-slate-200/80">
              <div
                className="h-full bg-gradient-to-r from-[#0018A8] via-teal-600 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${overallCoverage.avgPct}%` }}
              />
              {/* Precision Quarter Level Markers */}
              <div className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-white/70" />
              <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/70" />
              <div className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-white/70" />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600">
              <span>0%</span>
              <span>
                {overallCoverage.completeModules} / {overallCoverage.totalModules}{' '}
                {lang === 'hi' ? 'मॉड्यूल 100% पूर्ण' : 'Modules 100% Filled'}
              </span>
              <span>100%</span>
            </div>
          </div>
        </div>

        {/* 12 Distinct Color-Coded ERP Data Boxes */}
        {filteredDataBoxes.length === 0 ? (
          <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60">
            <p className="text-sm font-bold text-slate-700">
              {coverageFilter === 'COMPLETE'
                ? lang === 'hi'
                  ? 'अभी कोई मॉड्यूल 100% पूर्ण नहीं है — खाली डेटा भरने के लिए "सभी" देखें।'
                  : 'No module is at 100% yet — switch to "All" to fill pending records.'
                : lang === 'hi'
                ? 'शानदार! सभी ERP मॉड्यूल का डेटा 100% भरा हुआ है।'
                : 'Great! All tracked ERP modules are 100% filled.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredDataBoxes.map((box) => {
              const Icon = box.icon;
              const style = CARD_THEMES[box.theme];
              const blankPct = Math.max(0, 100 - box.levelPct);

              return (
                <button
                  key={box.id}
                  type="button"
                  onClick={() => openModule(box.tab, box.subTab)}
                  className={`group rounded-xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col justify-between ${style.surface} ${style.border}`}
                >
                  {/* Top Row: Colored Icon + Bilingual Title + Percentage */}
                  <div>
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-lg ${style.iconBg} flex items-center justify-center shrink-0 shadow-2xs`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <h3 className={`text-xs font-extrabold leading-tight truncate ${style.title}`}>
                            {lang === 'hi' ? box.titleHi : box.titleEn}
                          </h3>
                          <p className="text-[10.5px] text-slate-500 truncate mt-0.5">
                            {lang === 'hi' ? box.titleEn : box.titleHi}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-black font-mono tabular-nums shrink-0 ${style.accent}`}
                      >
                        {box.levelPct}%
                      </span>
                    </div>

                    {/* Primary Count Display */}
                    <div className="mt-3.5 flex items-baseline justify-between gap-2">
                      <p className={`text-xl font-extrabold font-mono tabular-nums truncate ${style.title}`}>
                        {box.headlineValue}
                      </p>
                      <span className="text-[10.5px] font-bold text-slate-500 group-hover:text-slate-900 inline-flex items-center gap-0.5 shrink-0 transition-colors">
                        <span>{lang === 'hi' ? 'खोलें' : 'Open'}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </div>

                    {/* Dedicated Filled vs Blank Level Line */}
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums font-bold">
                        <span className={style.accent}>
                          {lang === 'hi' ? 'भरा' : 'Filled'} {box.levelPct}%
                        </span>
                        <span className={blankPct > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                          {lang === 'hi' ? 'खाली' : 'Blank'} {blankPct}%
                        </span>
                      </div>

                      <div
                        className={`relative h-2.5 w-full rounded-full overflow-hidden ${style.barTrack}`}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${style.barFill}`}
                          style={{
                            width: `${box.levelPct > 0 ? Math.max(box.levelPct, 3) : 0}%`,
                          }}
                        />
                        <div className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-white/55" />
                        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/55" />
                        <div className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-white/55" />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tabular-nums">
                        <span className="text-slate-800 truncate">{box.filledLabel}</span>
                        <span
                          className={`truncate font-bold ${
                            box.blankCount > 0 ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {box.blankLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Subtle Footer Metadata */}
                  <div className={`mt-3 pt-2.5 border-t ${style.divider}`}>
                    <p className="text-[10.5px] text-slate-600 font-mono tabular-nums truncate">
                      {box.metaLine}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ================================================================= */}
      {/* 4. SMART ACTION RADAR (Birthdays, Pending Leaves, Enquiries)      */}
      {/* ================================================================= */}
      {(intel.birthdayStudents.length > 0 ||
        intel.pendingLeavesList.length > 0 ||
        intel.newAdmissionRequests.length > 0 ||
        intel.incompleteDocsCount > 0) && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0B1D51] flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-[#D90429]" />
              <span>
                {lang === 'hi'
                  ? 'आज के आवश्यक कार्य और अलर्ट (Action Radar)'
                  : "Today's Action Radar & Approvals"}
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              {intel.newAdmissionRequests.length > 0 && (
                <button
                  type="button"
                  onClick={() => openModule('students', 'requests')}
                  className="font-semibold text-[#0018A8] hover:underline cursor-pointer"
                >
                  {intel.newAdmissionRequests.length} Online Admission Enquiries →
                </button>
              )}
              {intel.incompleteDocsCount > 0 && (
                <button
                  type="button"
                  onClick={() => openModule('students', 'documents')}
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
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Pending Leave Approvals ({intel.pendingLeavesList.length})</span>
                  <button
                    type="button"
                    onClick={() => openModule('operations', 'leaves')}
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
              <div className="border border-amber-200 bg-amber-50/40 rounded-xl divide-y divide-amber-100 overflow-hidden">
                <div className="px-3.5 py-2 bg-amber-50 flex items-center justify-between text-xs font-bold text-amber-900">
                  <span className="flex items-center gap-1.5">
                    <Cake className="w-3.5 h-3.5 text-[#D90429]" />
                    <span>Today&apos;s Student Birthdays ({intel.birthdayStudents.length})</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums">{today}</span>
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
      {/* 5. INTERACTIVE ANALYTICS STUDIO (Financial + Academic Visuals)    */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT (7 cols): Financial Intelligence Charts */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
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
                  <strong className="font-mono tabular-nums text-emerald-700">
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
                    <span className="font-mono tabular-nums text-[11px] font-bold text-[#0B1D51]">
                      {intel.monthlyCashflow[hoveredBarIdx].label}: +
                      {formatCurrency(intel.monthlyCashflow[hoveredBarIdx].collected)} / -
                      {formatCurrency(intel.monthlyCashflow[hoveredBarIdx].outflow)}
                    </span>
                  )}
                </div>

                <div className="w-full overflow-x-auto">
                  <svg viewBox="0 0 600 220" className="w-full h-52 min-w-[440px]">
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
                  const pctVal =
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
                          style={{ width: `${Math.max(pctVal, v.collected > 0 ? 4 : 0)}%` }}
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
                  { key: 'CASH', label: 'Cash Counter', bg: 'bg-emerald-50/70 border-emerald-200', color: 'text-emerald-700' },
                  { key: 'UPI', label: 'UPI / QR Pay', bg: 'bg-blue-50/70 border-blue-200', color: 'text-blue-700' },
                  { key: 'BANK_TRANSFER', label: 'Bank Transfer', bg: 'bg-indigo-50/70 border-indigo-200', color: 'text-indigo-800' },
                  { key: 'CHEQUE', label: 'Cheque / DD', bg: 'bg-amber-50/70 border-amber-200', color: 'text-amber-700' },
                ].map((m) => {
                  const amt = intel.modeTotals[m.key] || 0;
                  const share =
                    intel.totalFeeCollected > 0
                      ? Math.round((amt / intel.totalFeeCollected) * 100)
                      : 0;
                  return (
                    <div key={m.key} className={`border rounded-xl p-3.5 ${m.bg}`}>
                      <p className="text-[11px] font-bold text-slate-600">{m.label}</p>
                      <p className={`text-lg font-extrabold font-mono tabular-nums mt-1 ${m.color}`}>
                        {formatCurrency(amt)}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                        {share}% share
                      </p>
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
                onClick={() => openModule('finance', 'collect')}
                className="text-xs font-bold text-[#0018A8] hover:underline cursor-pointer"
              >
                Open Full Ledger →
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT (5 cols): Enrollment, Village & 7-Day Attendance Intelligence */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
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
                  const pctVal =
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
                          style={{ width: `${Math.max(pctVal, count > 0 ? 5 : 0)}%` }}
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
                  const pctVal =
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
                          style={{ width: `${Math.max(pctVal, v.students > 0 ? 6 : 0)}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums font-bold text-slate-800 w-16 text-right">
                        {v.students} ({pctVal}%)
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
                        onClick={() => openModule('attendance', 'register')}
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
      {/* 6. 3-COLUMN LIVE OPERATIONAL COMMAND GRID                         */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* COL 1 (4 cols): Priority Pending Fee Defaulters with 1-Click WhatsApp */}
        <div className="lg:col-span-4 bg-white border border-rose-200/80 rounded-2xl overflow-hidden">
          <div className="px-4 py-3.5 bg-rose-50/70 border-b border-rose-100 flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-rose-950">
              {lang === 'hi' ? 'शीर्ष बकाया शुल्क छात्र' : 'Top Pending Fee Accounts'}
            </h2>
            <button
              type="button"
              onClick={() => openModule('finance', 'dues')}
              className="text-xs font-bold text-[#D90429] hover:underline cursor-pointer"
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
                  className="px-4 py-2.5 flex items-center justify-between gap-2.5 text-xs hover:bg-rose-50/30 transition-colors"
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
        <div className="lg:col-span-4 bg-white border border-emerald-200/80 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 bg-emerald-50/60 border-b border-emerald-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-0.5 bg-white/80 border border-emerald-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setMiddleTab('RECEIPTS')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  middleTab === 'RECEIPTS' ? 'bg-emerald-700 text-white' : 'text-slate-600'
                }`}
              >
                Recent Receipts
              </button>
              <button
                type="button"
                onClick={() => setMiddleTab('QUICK_NOTICE')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  middleTab === 'QUICK_NOTICE' ? 'bg-[#D90429] text-white' : 'text-slate-600'
                }`}
              >
                + Quick Notice
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                openModule(
                  middleTab === 'RECEIPTS' ? 'finance' : 'operations',
                  middleTab === 'RECEIPTS' ? 'collect' : 'notices'
                )
              }
              className="text-xs font-bold text-emerald-800 hover:underline cursor-pointer"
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
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-emerald-50/30 transition-colors"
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
        <div className="lg:col-span-4 bg-white border border-blue-200/80 rounded-2xl overflow-hidden">
          <div className="px-4 py-3.5 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-blue-950 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-700" />
              <span>{lang === 'hi' ? 'सूचनाएँ एवं आगामी परीक्षाएं' : 'Notices & Upcoming Exams'}</span>
            </h2>
            <button
              type="button"
              onClick={() => openModule('exams', 'datesheet')}
              className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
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
                    <span className="font-mono tabular-nums text-[11px] text-slate-600 shrink-0">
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
                    <span className="text-[10.5px] font-mono tabular-nums text-slate-500 shrink-0">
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
                    <strong className="font-mono tabular-nums text-sm text-slate-900">
                      {formatCurrency(fb.netPayable)}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                    <span className="text-[10.5px] text-emerald-700 block">Paid</span>
                    <strong className="font-mono tabular-nums text-sm text-emerald-800">
                      {formatCurrency(fb.paidFee)}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200">
                    <span className="text-[10.5px] text-rose-700 block">Pending Due</span>
                    <strong className="font-mono tabular-nums text-sm text-[#D90429]">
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
            <div className="flex items-center gap-3.5 flex-1 min-w-0">
              <img
                src={roundLogoSrc}
                alt="MMPS Round Logo"
                style={{ width: `${brandSizing.docLogoPx}px`, height: `${brandSizing.docLogoPx}px` }}
                className="rounded-full object-contain border-2 border-amber-500 p-0.5 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <img
                  src={logoSrc}
                  alt="MADANI MEMORIAL PUBLIC SCHOOL"
                  style={{
                    width: `${brandSizing.docWidthPct}%`,
                    height: `${Math.round(brandSizing.docHeightPx * 0.85)}px`,
                    objectFit: brandSizing.docFitMode === 'STRETCH' ? 'fill' : 'contain',
                  }}
                  className="block"
                />
                <p className="text-xs text-slate-600 mt-0.5">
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
