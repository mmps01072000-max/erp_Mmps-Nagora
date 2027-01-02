import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  FileDown,
  Download,
  Users,
  IndianRupee,
  CalendarCheck,
  MapPin,
  Layers,
  ShieldCheck,
  Award,
  Search,
  MessageCircle,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Image as ImageIcon,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import {
  ExcelThemeId,
  StyledExcelSheet,
  exportObjectsToStyledExcel,
  exportStyledExcelWorkbook,
} from '../../lib/styledExcelUtils';
import { Student } from '../../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import {
  PrintOrientation,
  PrintPerPage,
  printElementWithStyles,
  saveElementToJpeg,
  saveElementToPdf,
} from '../../lib/printUtils';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import {
  DEFAULT_MP_SCHOOL_HOLIDAYS,
  getWorkingDaysInRange,
  isSundayOrHoliday,
} from '../../lib/academicAutoGenerators';
import {
  AttendanceRegisterRowItem,
  buildMonthlyRegisterSheetRows,
  exportMonthlyRegisterToExcel,
  formatMonthLabel,
  getMonthDayColumns,
} from '../../lib/attendanceRegisterUtils';
import { MonthlyAttendanceRegisterTable } from '../MonthlyAttendanceRegisterTable';
import { AttendanceStatus } from '../../types/erp';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';

type ReportCategoryTab =
  | 'ENROLLMENT_CATEGORY'
  | 'VILLAGE_TRANSPORT'
  | 'SIBLING_FAMILY'
  | 'FEE_DUES_COLLECTION'
  | 'ATTENDANCE_REGISTER'
  | 'SCHOLARSHIP_GOVT_AUDIT'
  | 'EXAM_MERIT_SUMMARY'
  | 'CUSTOM_MASTER_SHEET';

type CasteCategory = 'SC' | 'ST' | 'OBC' | 'GEN';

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

const CLASS_SORT_ORDER = [
  'Nursery',
  'LKG',
  'KG-1',
  'UKG',
  'KG-2',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

function sortClassName(a: string, b: string): number {
  const ia = CLASS_SORT_ORDER.findIndex((c) => c.toLowerCase() === a.toLowerCase());
  const ib = CLASS_SORT_ORDER.findIndex((c) => c.toLowerCase() === b.toLowerCase());
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return a.localeCompare(b, undefined, { numeric: true });
}

function normalizeCasteCategory(raw?: string): CasteCategory {
  const val = (raw || '').trim().toUpperCase();
  if (
    val === 'SC' ||
    val.includes('SCHEDULED CASTE') ||
    val.includes('अनुसूचित जाति') ||
    val.startsWith('SC ') ||
    val.includes('(SC)')
  ) {
    return 'SC';
  }
  if (
    val === 'ST' ||
    val.includes('SCHEDULED TRIBE') ||
    val.includes('अनुसूचित जनजाति') ||
    val.startsWith('ST ') ||
    val.includes('(ST)')
  ) {
    return 'ST';
  }
  if (
    val === 'OBC' ||
    val.includes('OTHER BACKWARD') ||
    val.includes('अन्य पिछड़ा') ||
    val.startsWith('OBC') ||
    val.includes('(OBC)')
  ) {
    return 'OBC';
  }
  return 'GEN';
}

function isGirl(gender?: string): boolean {
  const g = (gender || '').trim().toLowerCase();
  return g.startsWith('f') || g === 'girl' || g === 'बालिका' || g === 'महिला';
}

export const ReportsView: React.FC = () => {
  const {
    lang,
    userRole,
    accessControl,
    activeSession,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    mediaCache,
  } = useErp();

  const allowedReportIds = useMemo<ReportCategoryTab[]>(() => {
    const all: ReportCategoryTab[] = [
      'ENROLLMENT_CATEGORY',
      'FEE_DUES_COLLECTION',
      'VILLAGE_TRANSPORT',
      'SIBLING_FAMILY',
      'ATTENDANCE_REGISTER',
      'SCHOLARSHIP_GOVT_AUDIT',
      'EXAM_MERIT_SUMMARY',
      'CUSTOM_MASTER_SHEET',
    ];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'reports', id)
    );
  }, [userRole, accessControl.permissions]);

  const [activeReport, setActiveReport] = useState<ReportCategoryTab>(
    () => allowedReportIds[0] || 'ENROLLMENT_CATEGORY'
  );
  useReportActiveSubTab('reports', activeReport);

  React.useEffect(() => {
    if (allowedReportIds.length > 0 && !allowedReportIds.includes(activeReport)) {
      setActiveReport(allowedReportIds[0]);
    }
  }, [allowedReportIds, activeReport]);

  React.useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (
        custom.detail?.tab === 'reports' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'reports', custom.detail.subTab)
      ) {
        setActiveReport(custom.detail.subTab as ReportCategoryTab);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  const [filterClass, setFilterClass] = useState<string>('ALL');
  const [filterVillage, setFilterVillage] = useState<string>('ALL');
  const [filterCaste, setFilterCaste] = useState<string>('ALL');
  const [filterGender, setFilterGender] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ACTIVE' | 'ALL' | 'TC_ISSUED'>('ACTIVE');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [attendanceMonth, setAttendanceMonth] = useState<string>(() => todayIso().slice(0, 7));
  const [attendanceReportScope, setAttendanceReportScope] = useState<'STUDENT' | 'STAFF' | 'BOTH'>('STUDENT');
  const [duesMinAmount, setDuesMinAmount] = useState<number>(0);

  // Print & PDF controls
  const [printOrientation, setPrintOrientation] = useState<PrintOrientation>('LANDSCAPE');
  const [printPerPage, setPrintPerPage] = useState<PrintPerPage>(1);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Custom Master Sheet Column Toggles
  const [customCols, setCustomCols] = useState<Record<string, boolean>>({
    admissionNo: true,
    rollNo: true,
    studentName: true,
    className: true,
    fatherName: true,
    motherName: true,
    gender: true,
    caste: true,
    dob: true,
    village: true,
    phone: true,
    sssmId: true,
    familyId: false,
    aadharNo: true,
    bankAccount: false,
    annualFee: true,
    paidFee: true,
    pendingFee: true,
    attendancePct: false,
  });

  const printableReportRef = useRef<HTMLDivElement | null>(null);

  const logoSrc = resolveDocumentLogo(coreDirectory.settings, mediaCache);

  const isSameAcademicSession = (a?: string, b?: string): boolean => {
    if (!a || !b) return true;
    const norm = (s: string) => s.replace(/\s+/g, '').replace(/^(\d{4})-20(\d{2})$/, '$1-$2');
    return norm(a) === norm(b);
  };

  const getStudentVillage = (s: Student): string => {
    const raw = (
      s.villageCategory ||
      studentsData.studentRouteMap?.[s.id] ||
      s.busRouteId ||
      ''
    ).trim();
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
    const grp = coreDirectory.routeFeeGroups.find((g) => g.name.toLowerCase() === vKey);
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
      (r) =>
        String(r.studentId) === String(s.id) &&
        isSameAcademicSession(r.academicYear, activeSession)
    );
    const paidFee = studentRecs.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    const receiptDiscounts = studentRecs.reduce(
      (sum, r) => sum + (Number(r.discountAmount) || 0),
      0
    );
    const otherBilled = studentRecs.reduce((sum, r) => sum + (Number(r.otherAmount) || 0), 0);
    const concessionDisc =
      s.isFeeConcession && s.concessionPercent > 0
        ? Math.round((annualFee * Number(s.concessionPercent)) / 100)
        : 0;
    const fixedDiscount = Number(studentsData.studentDiscounts?.[s.id] ?? 0);
    const discount = concessionDisc + fixedDiscount + receiptDiscounts;
    const netPayable = Math.max(0, annualFee + prevDues + otherBilled - discount);
    const pendingFee = Math.max(0, netPayable - paidFee);
    const lastPaymentDate =
      studentRecs.length > 0
        ? [...studentRecs].sort((a, b) =>
            (b.paymentDate || '').localeCompare(a.paymentDate || '')
          )[0]?.paymentDate || '—'
        : '—';
    return {
      village,
      annualFee,
      prevDues,
      discount,
      netPayable,
      paidFee,
      pendingFee,
      receiptCount: studentRecs.length,
      lastPaymentDate,
    };
  };

  // Enriched Student Master List
  const enrichedStudents = useMemo(() => {
    const schoolHolidays =
      academicOps.holidays && academicOps.holidays.length > 0
        ? academicOps.holidays
        : DEFAULT_MP_SCHOOL_HOLIDAYS;

    const attByStudent: Record<string, { present: number; total: number; monthPresent: number; monthTotal: number }> = {};
    for (const rec of academicOps.studentAttendance) {
      if (rec.date && isSundayOrHoliday(rec.date, schoolHolidays).isOff) {
        continue;
      }
      const sid = String(rec.studentId);
      if (!attByStudent[sid]) {
        attByStudent[sid] = { present: 0, total: 0, monthPresent: 0, monthTotal: 0 };
      }
      attByStudent[sid].total += 1;
      if (rec.status === 'PRESENT' || rec.status === 'LATE') {
        attByStudent[sid].present += 1;
      }
      if (rec.date && rec.date.startsWith(attendanceMonth)) {
        attByStudent[sid].monthTotal += 1;
        if (rec.status === 'PRESENT' || rec.status === 'LATE') {
          attByStudent[sid].monthPresent += 1;
        }
      }
    }

    return studentsData.students.map((s) => {
      const fb = getStudentFeeBreakdown(s);
      const cat = normalizeCasteCategory(s.caste);
      const girl = isGirl(s.gender);
      const att = attByStudent[String(s.id)] || {
        present: 0,
        total: 0,
        monthPresent: 0,
        monthTotal: 0,
      };
      const attendancePct =
        att.total > 0 ? Math.round((att.present / att.total) * 1000) / 10 : 0;
      const monthAttendancePct =
        att.monthTotal > 0 ? Math.round((att.monthPresent / att.monthTotal) * 1000) / 10 : 0;

      return {
        ...s,
        fullName: `${s.firstName || ''} ${s.lastName || ''}`.trim(),
        categoryNorm: cat,
        isGirlStudent: girl,
        genderLabel: girl ? 'Girl (बालिका)' : 'Boy (बालक)',
        ...fb,
        attPresent: att.present,
        attTotal: att.total,
        attendancePct,
        monthPresent: att.monthPresent,
        monthTotal: att.monthTotal,
        monthAttendancePct,
      };
    });
  }, [
    studentsData,
    financeData,
    coreDirectory.routeFeeGroups,
    academicOps.studentAttendance,
    academicOps.holidays,
    activeSession,
    attendanceMonth,
  ]);

  // Distinct Classes & Villages
  const allClasses = useMemo(() => {
    const set = new Set<string>();
    coreDirectory.classes.forEach((c) => {
      if (c.name) set.add(c.name);
    });
    enrichedStudents.forEach((s) => {
      if (s.className) set.add(s.className);
    });
    return Array.from(set).sort(sortClassName);
  }, [coreDirectory.classes, enrichedStudents]);

  const allVillages = useMemo(() => {
    const set = new Set<string>(['Nagora', 'Palwada', 'Badagara', 'Nogawa', 'Babarda']);
    coreDirectory.routeFeeGroups.forEach((g) => {
      if (g.name) set.add(g.name);
    });
    enrichedStudents.forEach((s) => {
      if (s.village) set.add(s.village);
    });
    return Array.from(set).sort();
  }, [coreDirectory.routeFeeGroups, enrichedStudents]);

  // Filtered students according to universal top filter bar
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedStudents.filter((s) => {
      if (filterStatus === 'ACTIVE' && (s.status === 'TC_ISSUED' || s.status === 'INACTIVE')) {
        return false;
      }
      if (filterStatus === 'TC_ISSUED' && s.status !== 'TC_ISSUED') {
        return false;
      }
      if (filterClass !== 'ALL' && s.className !== filterClass) return false;
      if (filterVillage !== 'ALL' && s.village.toLowerCase() !== filterVillage.toLowerCase()) {
        return false;
      }
      if (filterCaste !== 'ALL' && s.categoryNorm !== filterCaste) return false;
      if (filterGender === 'BOYS' && s.isGirlStudent) return false;
      if (filterGender === 'GIRLS' && !s.isGirlStudent) return false;
      if (q) {
        const hay = `${s.fullName} ${s.admissionNo} ${s.fatherName} ${s.motherName} ${s.guardianPhone} ${s.village} ${s.className} ${s.caste} ${s.sssmId} ${s.familyId} ${s.aadharNo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    enrichedStudents,
    filterStatus,
    filterClass,
    filterVillage,
    filterCaste,
    filterGender,
    searchQuery,
  ]);

  // ============================================================================
  // 1. CLASS-WISE & CATEGORY-WISE (SC / ST / OBC / GEN × BOYS / GIRLS) MATRIX
  // ============================================================================
  const classCategoryMatrix = useMemo(() => {
    type Cell = { boys: number; girls: number; total: number };
    type Row = {
      className: string;
      SC: Cell;
      ST: Cell;
      OBC: Cell;
      GEN: Cell;
      totalBoys: number;
      totalGirls: number;
      grandTotal: number;
      rteOrConcession: number;
      netFeeBilled: number;
      feePaid: number;
      feeDue: number;
    };

    const emptyCell = (): Cell => ({ boys: 0, girls: 0, total: 0 });
    const map = new Map<string, Row>();

    for (const cls of allClasses) {
      map.set(cls, {
        className: cls,
        SC: emptyCell(),
        ST: emptyCell(),
        OBC: emptyCell(),
        GEN: emptyCell(),
        totalBoys: 0,
        totalGirls: 0,
        grandTotal: 0,
        rteOrConcession: 0,
        netFeeBilled: 0,
        feePaid: 0,
        feeDue: 0,
      });
    }

    for (const s of filteredStudents) {
      const cls = s.className || 'Unassigned';
      if (!map.has(cls)) {
        map.set(cls, {
          className: cls,
          SC: emptyCell(),
          ST: emptyCell(),
          OBC: emptyCell(),
          GEN: emptyCell(),
          totalBoys: 0,
          totalGirls: 0,
          grandTotal: 0,
          rteOrConcession: 0,
          netFeeBilled: 0,
          feePaid: 0,
          feeDue: 0,
        });
      }
      const row = map.get(cls)!;
      const cell = row[s.categoryNorm];
      if (s.isGirlStudent) {
        cell.girls += 1;
        row.totalGirls += 1;
      } else {
        cell.boys += 1;
        row.totalBoys += 1;
      }
      cell.total += 1;
      row.grandTotal += 1;
      if (s.isFeeConcession) row.rteOrConcession += 1;
      row.netFeeBilled += s.netPayable;
      row.feePaid += s.paidFee;
      row.feeDue += s.pendingFee;
    }

    const rows = Array.from(map.values())
      .filter((r) => r.grandTotal > 0 || filterClass === r.className)
      .sort((a, b) => sortClassName(a.className, b.className));

    const totals: Row = {
      className: 'TOTAL (कुल योग)',
      SC: emptyCell(),
      ST: emptyCell(),
      OBC: emptyCell(),
      GEN: emptyCell(),
      totalBoys: 0,
      totalGirls: 0,
      grandTotal: 0,
      rteOrConcession: 0,
      netFeeBilled: 0,
      feePaid: 0,
      feeDue: 0,
    };

    for (const r of rows) {
      (['SC', 'ST', 'OBC', 'GEN'] as CasteCategory[]).forEach((cat) => {
        totals[cat].boys += r[cat].boys;
        totals[cat].girls += r[cat].girls;
        totals[cat].total += r[cat].total;
      });
      totals.totalBoys += r.totalBoys;
      totals.totalGirls += r.totalGirls;
      totals.grandTotal += r.grandTotal;
      totals.rteOrConcession += r.rteOrConcession;
      totals.netFeeBilled += r.netFeeBilled;
      totals.feePaid += r.feePaid;
      totals.feeDue += r.feeDue;
    }

    return { rows, totals };
  }, [filteredStudents, allClasses, filterClass]);

  // ============================================================================
  // 2. VILLAGE-WISE ENROLLMENT, DEMOGRAPHICS & FEE COLLECTION / DUES REPORT
  // ============================================================================
  const villageReport = useMemo(() => {
    type VillageRow = {
      village: string;
      boys: number;
      girls: number;
      total: number;
      sc: number;
      st: number;
      obc: number;
      gen: number;
      netPayable: number;
      paidFee: number;
      pendingFee: number;
      defaultersCount: number;
    };

    const map = new Map<string, VillageRow>();
    for (const s of filteredStudents) {
      const v = s.village || 'Nagora';
      if (!map.has(v)) {
        map.set(v, {
          village: v,
          boys: 0,
          girls: 0,
          total: 0,
          sc: 0,
          st: 0,
          obc: 0,
          gen: 0,
          netPayable: 0,
          paidFee: 0,
          pendingFee: 0,
          defaultersCount: 0,
        });
      }
      const r = map.get(v)!;
      if (s.isGirlStudent) r.girls += 1;
      else r.boys += 1;
      r.total += 1;
      if (s.categoryNorm === 'SC') r.sc += 1;
      else if (s.categoryNorm === 'ST') r.st += 1;
      else if (s.categoryNorm === 'OBC') r.obc += 1;
      else r.gen += 1;
      r.netPayable += s.netPayable;
      r.paidFee += s.paidFee;
      r.pendingFee += s.pendingFee;
      if (s.pendingFee > 0) r.defaultersCount += 1;
    }

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredStudents]);

  // ============================================================================
  // 3. SIBLING & FAMILY-WISE GROUPED REPORT
  // ============================================================================
  const siblingGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        fatherName: string;
        motherName: string;
        phone: string;
        familyId: string;
        village: string;
        children: typeof filteredStudents;
        totalNetFee: number;
        totalPaidFee: number;
        totalPendingFee: number;
      }
    >();

    for (const s of filteredStudents) {
      const cleanPhone = (s.guardianPhone || '').replace(/\D/g, '').slice(-10);
      const cleanFamId = (s.familyId || '').trim();

      // Group strictly by Manual Family ID / Sibling Link ID OR 10-digit Mobile No. (NEVER by Father/Mother name)
      const groupKey =
        cleanFamId.length >= 2
          ? `FAM_${cleanFamId.toUpperCase()}`
          : cleanPhone.length === 10
          ? `PH_${cleanPhone}`
          : '';

      if (!groupKey) continue;

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          key: groupKey,
          fatherName: s.fatherName || '—',
          motherName: s.motherName || '—',
          phone: s.guardianPhone || '—',
          familyId: s.familyId || '—',
          village: s.village,
          children: [],
          totalNetFee: 0,
          totalPaidFee: 0,
          totalPendingFee: 0,
        });
      }
      const g = groups.get(groupKey)!;
      g.children.push(s);
      g.totalNetFee += s.netPayable;
      g.totalPaidFee += s.paidFee;
      g.totalPendingFee += s.pendingFee;
    }

    return Array.from(groups.values())
      .filter((g) => g.children.length >= 2)
      .sort((a, b) => b.children.length - a.children.length || b.totalPendingFee - a.totalPendingFee);
  }, [filteredStudents]);

  // ============================================================================
  // 4. FEE DUES & DEFAULTERS LIST
  // ============================================================================
  const duesStudents = useMemo(() => {
    return filteredStudents
      .filter((s) => s.pendingFee >= duesMinAmount && (duesMinAmount > 0 ? true : s.pendingFee > 0))
      .sort((a, b) => b.pendingFee - a.pendingFee);
  }, [filteredStudents, duesMinAmount]);

  // ============================================================================
  // 5. SCHOLARSHIP / GOVT UDISE+ AUDIT (SAMAGRA, AADHAR, BANK, DOCUMENTS)
  // ============================================================================
  const govtAuditSummary = useMemo(() => {
    const missingAadhar = filteredStudents.filter(
      (s) => !s.aadharNo || s.aadharNo.replace(/\D/g, '').length < 12
    );
    const missingSamagra = filteredStudents.filter(
      (s) => !s.sssmId || s.sssmId.replace(/\D/g, '').length < 8
    );
    const missingBank = filteredStudents.filter((s) => !s.bankAccountNo || !s.ifscCode);
    const missingPhone = filteredStudents.filter(
      (s) => !s.guardianPhone || s.guardianPhone.replace(/\D/g, '').length < 10
    );
    return {
      missingAadhar,
      missingSamagra,
      missingBank,
      missingPhone,
    };
  }, [filteredStudents]);

  // ============================================================================
  // 6. EXAM RESULT & CLASS MERIT TOPPERS SUMMARY
  // ============================================================================
  const examPerformanceReport = useMemo(() => {
    const marksByStudent = new Map<string, { obtained: number; max: number; subjects: number }>();
    for (const m of academicOps.examMarks) {
      const sid = String(m.studentId);
      if (!marksByStudent.has(sid)) {
        marksByStudent.set(sid, { obtained: 0, max: 0, subjects: 0 });
      }
      const rec = marksByStudent.get(sid)!;
      rec.obtained += Number(m.obtainedMarks) || 0;
      rec.max += Number(m.maxMarks) || 0;
      rec.subjects += 1;
    }

    return filteredStudents
      .map((s) => {
        const mk = marksByStudent.get(String(s.id));
        const pct = mk && mk.max > 0 ? Number(((mk.obtained / mk.max) * 100).toFixed(1)) : 0;
        const division =
          pct >= 75
            ? 'Distinction (75%+)'
            : pct >= 60
            ? 'First Division (60%+)'
            : pct >= 45
            ? 'Second Division'
            : pct >= 33
            ? 'Third Division / Pass'
            : mk && mk.max > 0
            ? 'Needs Improvement (<33%)'
            : 'No Marks Entered';
        return {
          ...s,
          examObtained: mk?.obtained || 0,
          examMax: mk?.max || 0,
          examSubjects: mk?.subjects || 0,
          examPct: pct,
          division,
        };
      })
      .sort((a, b) => b.examPct - a.examPct);
  }, [filteredStudents, academicOps.examMarks]);

  // ============================================================================
  // 7. DAY-BY-DAY (1..31) MONTHLY ATTENDANCE REGISTER DATA (STUDENTS & STAFF)
  // ============================================================================
  const schoolHolidays = useMemo(
    () =>
      academicOps.holidays && academicOps.holidays.length > 0
        ? academicOps.holidays
        : DEFAULT_MP_SCHOOL_HOLIDAYS,
    [academicOps.holidays]
  );

  const attendanceDayCols = useMemo(
    () => getMonthDayColumns(attendanceMonth, schoolHolidays),
    [attendanceMonth, schoolHolidays]
  );

  const attendanceMonthStats = useMemo(() => {
    const [yStr, mStr] = attendanceMonth.split('-');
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
    const lastDay = new Date(y, m, 0).getDate();
    return getWorkingDaysInRange(
      `${attendanceMonth}-01`,
      `${attendanceMonth}-${String(lastDay).padStart(2, '0')}`,
      schoolHolidays
    );
  }, [attendanceMonth, schoolHolidays]);

  const attendanceMonthLabel = useMemo(
    () => formatMonthLabel(attendanceMonth),
    [attendanceMonth]
  );

  const studentAttMonthMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    academicOps.studentAttendance
      .filter((a) => a.date && a.date.startsWith(attendanceMonth))
      .forEach((a) => map.set(`${a.studentId}__${a.date}`, a.status));
    return map;
  }, [academicOps.studentAttendance, attendanceMonth]);

  const staffAttMonthMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    academicOps.teacherAttendance
      .filter((a) => a.date && a.date.startsWith(attendanceMonth))
      .forEach((a) => map.set(`${a.teacherId}__${a.date}`, a.status));
    return map;
  }, [academicOps.teacherAttendance, attendanceMonth]);

  const studentRegisterRows = useMemo<AttendanceRegisterRowItem[]>(() => {
    return [...filteredStudents]
      .sort(
        (a, b) =>
          sortClassName(a.className || '', b.className || '') ||
          String(a.rollNo || '').localeCompare(String(b.rollNo || ''), undefined, { numeric: true }) ||
          a.fullName.localeCompare(b.fullName)
      )
      .map((s, idx) => ({
        id: s.id,
        code: String(s.rollNo || idx + 1),
        name: s.fullName,
        subLabel: `${s.className}${s.section ? `-${s.section}` : ''}`,
        extraLabel: s.fatherName || s.admissionNo || undefined,
      }));
  }, [filteredStudents]);

  const filteredStaffRegisterRows = useMemo<AttendanceRegisterRowItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return coreDirectory.teachers
      .filter((tch) => {
        if (!q) return true;
        return `${tch.name} ${tch.employeeId || ''} ${tch.designation || ''} ${tch.phone || ''}`
          .toLowerCase()
          .includes(q);
      })
      .map((tch, idx) => ({
        id: tch.id,
        code: tch.employeeId || `T-${idx + 1}`,
        name: tch.name,
        subLabel: tch.designation || 'Teacher',
        extraLabel: tch.phone || undefined,
      }));
  }, [coreDirectory.teachers, searchQuery]);

  // ============================================================================
  // PRINT, PDF & EXCEL EXPORT ACTIONS
  // ============================================================================
  const handleDirectPrint = () => {
    printElementWithStyles(
      printableReportRef.current,
      `MMPS_Report_${activeReport}_${todayIso()}`,
      {
        orientation: printOrientation,
        perPage: printPerPage,
        duplicateSingle: printPerPage > 1,
      }
    );
  };

  const handleSavePdf = async () => {
    if (!printableReportRef.current || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await saveElementToPdf(
        printableReportRef.current,
        `MMPS_Report_${activeReport}_${todayIso()}`,
        {
          orientation: printOrientation,
          perPage: printPerPage,
          duplicateSingle: printPerPage > 1,
        }
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSaveJpeg = async () => {
    if (!printableReportRef.current || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await saveElementToJpeg(
        printableReportRef.current,
        `MMPS_Report_${activeReport}_${todayIso()}`,
        {
          orientation: printOrientation,
          perPage: printPerPage,
          duplicateSingle: printPerPage > 1,
        }
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleExportExcel = () => {
    const schoolName = coreDirectory.settings.schoolName;
    const schoolAddress = coreDirectory.settings.address;

    if (activeReport === 'ENROLLMENT_CATEGORY') {
      const matrixData: Array<Record<string, unknown>> = classCategoryMatrix.rows.map((r) => ({
        Class: r.className,
        'SC Boys': r.SC.boys,
        'SC Girls': r.SC.girls,
        'SC Total': r.SC.total,
        'ST Boys': r.ST.boys,
        'ST Girls': r.ST.girls,
        'ST Total': r.ST.total,
        'OBC Boys': r.OBC.boys,
        'OBC Girls': r.OBC.girls,
        'OBC Total': r.OBC.total,
        'GEN Boys': r.GEN.boys,
        'GEN Girls': r.GEN.girls,
        'GEN Total': r.GEN.total,
        'Total Boys': r.totalBoys,
        'Total Girls': r.totalGirls,
        'Grand Total': r.grandTotal,
        'Net Fee Billed (₹)': r.netFeeBilled,
        'Fee Collected (₹)': r.feePaid,
        'Pending Dues (₹)': r.feeDue,
      }));
      matrixData.push({
        Class: 'GRAND TOTAL',
        'SC Boys': classCategoryMatrix.totals.SC.boys,
        'SC Girls': classCategoryMatrix.totals.SC.girls,
        'SC Total': classCategoryMatrix.totals.SC.total,
        'ST Boys': classCategoryMatrix.totals.ST.boys,
        'ST Girls': classCategoryMatrix.totals.ST.girls,
        'ST Total': classCategoryMatrix.totals.ST.total,
        'OBC Boys': classCategoryMatrix.totals.OBC.boys,
        'OBC Girls': classCategoryMatrix.totals.OBC.girls,
        'OBC Total': classCategoryMatrix.totals.OBC.total,
        'GEN Boys': classCategoryMatrix.totals.GEN.boys,
        'GEN Girls': classCategoryMatrix.totals.GEN.girls,
        'GEN Total': classCategoryMatrix.totals.GEN.total,
        'Total Boys': classCategoryMatrix.totals.totalBoys,
        'Total Girls': classCategoryMatrix.totals.totalGirls,
        'Grand Total': classCategoryMatrix.totals.grandTotal,
        'Net Fee Billed (₹)': classCategoryMatrix.totals.netFeeBilled,
        'Fee Collected (₹)': classCategoryMatrix.totals.feePaid,
        'Pending Dues (₹)': classCategoryMatrix.totals.feeDue,
      });
      exportObjectsToStyledExcel({
        fileName: `MMPS_${activeReport}_${todayIso()}`,
        sheetName: 'Class_Category_Matrix',
        reportTitle: 'CLASS & CATEGORY ENROLLMENT MATRIX (SC / ST / OBC / GEN)',
        reportSubtitle: `Boys / Girls Distribution & Fee Summary — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        theme: 'ROYAL_NAVY',
        orientation: 'landscape',
        rows: matrixData,
      });
      return;
    }

    if (activeReport === 'VILLAGE_TRANSPORT') {
      const villageData: Array<Record<string, unknown>> = villageReport.map((v) => ({
        Village: v.village,
        Boys: v.boys,
        Girls: v.girls,
        'Total Students': v.total,
        SC: v.sc,
        ST: v.st,
        OBC: v.obc,
        General: v.gen,
        'Total Billed (₹)': v.netPayable,
        'Collected (₹)': v.paidFee,
        'Pending Dues (₹)': v.pendingFee,
        'Defaulter Students': v.defaultersCount,
      }));
      exportObjectsToStyledExcel({
        fileName: `MMPS_${activeReport}_${todayIso()}`,
        sheetName: 'Village_Report',
        reportTitle: 'VILLAGE-WISE ENROLLMENT, TRANSPORT & FEE DUES REPORT',
        reportSubtitle: `गाँव-वार छात्र एवं शुल्क विवरण — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        theme: 'EMERALD_ATTENDANCE',
        orientation: 'landscape',
        rows: villageData,
      });
      return;
    }

    if (activeReport === 'SIBLING_FAMILY') {
      const sibRows: Record<string, string | number>[] = [];
      siblingGroups.forEach((g, idx) => {
        g.children.forEach((c) => {
          sibRows.push({
            'Family Group #': idx + 1,
            'Father Name': g.fatherName,
            'Mother Name': g.motherName,
            Phone: g.phone,
            'Family Samagra ID': g.familyId,
            Village: g.village,
            'Sibling Count': g.children.length,
            'Admission No': c.admissionNo,
            'Student Name': c.fullName,
            Class: `${c.className}-${c.section}`,
            Gender: c.genderLabel,
            Category: c.categoryNorm,
            'Net Fee (₹)': c.netPayable,
            'Paid Fee (₹)': c.paidFee,
            'Pending Dues (₹)': c.pendingFee,
          });
        });
      });
      exportObjectsToStyledExcel({
        fileName: `MMPS_${activeReport}_${todayIso()}`,
        sheetName: 'Siblings_Report',
        reportTitle: 'SIBLING & FAMILY-WISE CONSOLIDATED REPORT (भाई-बहन रिपोर्ट)',
        reportSubtitle: `${siblingGroups.length} Families · Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        theme: 'INDIGO_DOCUMENTS',
        orientation: 'landscape',
        rows: sibRows,
      });
      return;
    }

    if (activeReport === 'ATTENDANCE_REGISTER') {
      const mLbl = formatMonthLabel(attendanceMonth);
      const sheets: StyledExcelSheet[] = [];
      if (attendanceReportScope === 'STUDENT' || attendanceReportScope === 'BOTH') {
        const stuSheetRows = buildMonthlyRegisterSheetRows({
          mode: 'STUDENT',
          rows: studentRegisterRows,
          dayCols: attendanceDayCols,
          recordsMap: studentAttMonthMap,
        });
        const headers = stuSheetRows.length > 0 ? Object.keys(stuSheetRows[0]) : ['Info'];
        sheets.push({
          sheetName: `Students_${attendanceMonth}`.slice(0, 31),
          reportTitle: 'MONTHLY STUDENT ATTENDANCE REGISTER (मासिक छात्र उपस्थिति रजिस्टर)',
          reportSubtitle: `${mLbl.en} (${mLbl.hi})`,
          schoolName,
          schoolAddress,
          sessionLabel: activeSession,
          legendText:
            'Color Key: P = Present (Green) | A = Absent (Red) | L = Leave (Amber) | Lt = Late (Blue) | S = Sunday (Pink) | H = Holiday (Sky)',
          theme: 'EMERALD_ATTENDANCE',
          orientation: 'landscape',
          headers,
          rows: stuSheetRows.map((r) => headers.map((h) => r[h])),
          isAttendanceMatrix: true,
        });
      }
      if (attendanceReportScope === 'STAFF' || attendanceReportScope === 'BOTH') {
        const staffSheetRows = buildMonthlyRegisterSheetRows({
          mode: 'STAFF',
          rows: filteredStaffRegisterRows,
          dayCols: attendanceDayCols,
          recordsMap: staffAttMonthMap,
        });
        const headers = staffSheetRows.length > 0 ? Object.keys(staffSheetRows[0]) : ['Info'];
        sheets.push({
          sheetName: `Staff_${attendanceMonth}`.slice(0, 31),
          reportTitle: 'MONTHLY STAFF / TEACHER ATTENDANCE REGISTER (मासिक शिक्षक उपस्थिति रजिस्टर)',
          reportSubtitle: `${mLbl.en} (${mLbl.hi})`,
          schoolName,
          schoolAddress,
          sessionLabel: activeSession,
          legendText:
            'Color Key: P = Present (Green) | A = Absent (Red) | L = Leave (Amber) | Lt = Late (Blue) | S = Sunday (Pink) | H = Holiday (Sky)',
          theme: 'EMERALD_ATTENDANCE',
          orientation: 'landscape',
          headers,
          rows: staffSheetRows.map((r) => headers.map((h) => r[h])),
          isAttendanceMatrix: true,
        });
      }
      exportStyledExcelWorkbook(
        `MMPS_${attendanceReportScope}_Attendance_Register_${attendanceMonth}`,
        sheets
      );
      return;
    }

    const themeByReport: Record<ReportCategoryTab, ExcelThemeId> = {
      ENROLLMENT_CATEGORY: 'ROYAL_NAVY',
      FEE_DUES_COLLECTION: 'CRIMSON_DUES',
      VILLAGE_TRANSPORT: 'EMERALD_ATTENDANCE',
      SIBLING_FAMILY: 'INDIGO_DOCUMENTS',
      ATTENDANCE_REGISTER: 'EMERALD_ATTENDANCE',
      SCHOLARSHIP_GOVT_AUDIT: 'AMBER_FINANCE',
      EXAM_MERIT_SUMMARY: 'CRIMSON_DUES',
      CUSTOM_MASTER_SHEET: 'ROYAL_NAVY',
    };

    const studentRows = filteredStudents.map((s, idx) => ({
      'S.No.': idx + 1,
      'Admission No': s.admissionNo,
      'Roll No': s.rollNo,
      'Student Name': s.fullName,
      Class: s.className,
      Section: s.section,
      Gender: s.genderLabel,
      'Category (SC/ST/OBC/GEN)': s.categoryNorm,
      Caste: s.caste || s.categoryNorm,
      DOB: s.dob,
      'Father Name': s.fatherName,
      'Mother Name': s.motherName,
      Phone: s.guardianPhone,
      Village: s.village,
      'Samagra SSSM ID': s.sssmId,
      'Family ID': s.familyId,
      'Aadhar No': s.aadharNo,
      'Bank Account': s.bankAccountNo,
      'IFSC Code': s.ifscCode,
      'Annual Fee (₹)': s.annualFee,
      'Previous Dues (₹)': s.prevDues,
      'Discount (₹)': s.discount,
      'Net Payable (₹)': s.netPayable,
      'Paid Fee (₹)': s.paidFee,
      'Pending Dues (₹)': s.pendingFee,
      'Attendance %': `${s.attendancePct}%`,
    }));

    exportObjectsToStyledExcel({
      fileName: `MMPS_${activeReport}_${todayIso()}`,
      sheetName: 'MMPS_Master_Report',
      reportTitle: currentTabMeta?.titleEn || 'MMPS MASTER STUDENT REPORT',
      reportSubtitle: `${currentTabMeta?.titleHi || ''} · ${filteredStudents.length} Students`,
      schoolName,
      schoolAddress,
      sessionLabel: activeSession,
      theme: themeByReport[activeReport] || 'ROYAL_NAVY',
      orientation: 'landscape',
      rows: studentRows,
    });
  };

  const allReportTabs: Array<{
    id: ReportCategoryTab;
    titleHi: string;
    titleEn: string;
    subtitleHi: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeColor: string;
  }> = [
    {
      id: 'ENROLLMENT_CATEGORY',
      titleHi: '1. नामांकन एवं जाति वर्ग (SC/ST/OBC/Gen)',
      titleEn: '1. Class & Category Matrix (Boys/Girls)',
      subtitleHi: 'कक्षावार बालक/बालिका एवं SC, ST, OBC, General सारणी',
      icon: Layers,
      badgeColor: 'from-[#0018A8] to-indigo-700',
    },
    {
      id: 'FEE_DUES_COLLECTION',
      titleHi: '2. बकाया शुल्क (Fee Dues) एवं वसूली',
      titleEn: '2. Fee Dues & Defaulters Register',
      subtitleHi: 'छात्रवार कुल फीस, जमा, बकाया एवं WhatsApp रिमाइंडर',
      icon: IndianRupee,
      badgeColor: 'from-[#D90429] to-rose-700',
    },
    {
      id: 'VILLAGE_TRANSPORT',
      titleHi: '3. गाँव-वार (Village-wise) छात्र एवं शुल्क',
      titleEn: '3. Village-wise Enrollment & Dues',
      subtitleHi: 'नगोरा, पलवाड़ा, बड़ागरा, नौगाँवा, बबरदा व अन्य गाँव',
      icon: MapPin,
      badgeColor: 'from-emerald-600 to-teal-700',
    },
    {
      id: 'SIBLING_FAMILY',
      titleHi: '4. भाई-बहन (Siblings / Family) रिपोर्ट',
      titleEn: '4. Sibling & Family-wise Report',
      subtitleHi: 'एक ही परिवार/पिता/मोबाइल के सभी भाई-बहन व संयुक्त बकाया',
      icon: Users,
      badgeColor: 'from-purple-600 to-indigo-800',
    },
    {
      id: 'ATTENDANCE_REGISTER',
      titleHi: '5. छात्र एवं स्टाफ उपस्थिति रजिस्टर (1–31)',
      titleEn: '5. Student & Staff Monthly Register (1–31)',
      subtitleHi: 'मासिक 1 से 31 तारीख तक छात्र व शिक्षक रजिस्टर रिपोर्ट व डाउनलोड',
      icon: CalendarCheck,
      badgeColor: 'from-teal-600 to-cyan-700',
    },
    {
      id: 'SCHOLARSHIP_GOVT_AUDIT',
      titleHi: '6. समग्र / आधार / छात्रवृत्ति ऑडिट (UDISE+)',
      titleEn: '6. Govt Scholarship & UDISE+ Audit',
      subtitleHi: 'Samagra ID, Aadhar, Bank खाता एवं अपूर्ण दस्तावेज़ जाँच',
      icon: ShieldCheck,
      badgeColor: 'from-amber-600 to-orange-700',
    },
    {
      id: 'EXAM_MERIT_SUMMARY',
      titleHi: '7. परीक्षा परिणाम एवं मेरिट (Toppers)',
      titleEn: '7. Exam Result & Class Merit List',
      subtitleHi: 'कक्षावार प्राप्तांक प्रतिशत, डिवीज़न एवं टॉपर्स सूची',
      icon: Award,
      badgeColor: 'from-rose-600 to-pink-700',
    },
    {
      id: 'CUSTOM_MASTER_SHEET',
      titleHi: '8. कस्टम मास्टर रजिस्टर (Custom Columns)',
      titleEn: '8. Custom Master Gazette Builder',
      subtitleHi: 'अपनी पसंद के कॉलम चुनकर A4 शीट या Excel तैयार करें',
      icon: FileSpreadsheet,
      badgeColor: 'from-[#0B1D51] to-slate-800',
    },
  ];
  const reportTabs = allReportTabs.filter((tab) => allowedReportIds.includes(tab.id));

  const currentTabMeta =
    reportTabs.find((r) => r.id === activeReport) || reportTabs[0];

  const totalPendingDuesAll = useMemo(
    () => filteredStudents.reduce((s, r) => s + r.pendingFee, 0),
    [filteredStudents]
  );
  const totalCollectedAll = useMemo(
    () => filteredStudents.reduce((s, r) => s + r.paidFee, 0),
    [filteredStudents]
  );

  return (
    <div className="space-y-5 max-w-[1480px] mx-auto">
      {/* ================================================================= */}
      {/* TOP ROYAL COMMAND HEADER + DIRECT PRINT / PDF / EXCEL CONTROLS    */}
      {/* ================================================================= */}
      <div className="rounded-2xl overflow-hidden border-2 border-teal-300/80 bg-gradient-to-r from-[#0B1D51] via-[#0F766E] to-[#0018A8] text-white shadow-lg no-print">
        <div className="h-1.5 bg-gradient-to-r from-[#D90429] via-amber-400 to-emerald-400" />
        <div className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="bg-white rounded-xl p-1.5 shrink-0 shadow-md border-2 border-amber-300">
              <img
                src={logoSrc}
                alt="MMPS Logo"
                className="h-12 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider">
                  {lang === 'hi'
                    ? 'एडवांस्ड स्कूल रिपोर्ट्स एवं MIS सूचना केंद्र'
                    : 'Advanced School Reports & MIS Intelligence Center'}
                </span>
                <span className="text-xs font-mono text-teal-200 font-bold">
                  Session {activeSession} · {filteredStudents.length} Students Selected
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white mt-1">
                {lang === 'hi'
                  ? 'समग्र विद्यालय रिपोर्ट्स — उपस्थिति, बकाया, कक्षा, गाँव, भाई-बहन एवं जाति वर्ग (SC/ST/OBC/General)'
                  : 'Complete School MIS Reports — Enrollment, Category (SC/ST/OBC/Gen), Village, Siblings, Dues & Attendance'}
              </h1>
            </div>
          </div>

          {/* Print Orientation + Multi-Up + Direct Print / Save PDF / Export Excel */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 bg-black/25 p-2.5 rounded-xl border border-white/15">
            <select
              value={printOrientation}
              onChange={(e) => setPrintOrientation(e.target.value as PrintOrientation)}
              className="h-8 px-2.5 rounded-lg bg-white text-slate-900 text-xs font-extrabold cursor-pointer"
              title="Page Orientation"
            >
              <option value="PORTRAIT">📄 Portrait (सीधा A4)</option>
              <option value="LANDSCAPE">🖼️ Landscape (आड़ा A4)</option>
            </select>

            <select
              value={printPerPage}
              onChange={(e) => setPrintPerPage(Number(e.target.value) as PrintPerPage)}
              className="h-8 px-2.5 rounded-lg bg-white text-slate-900 text-xs font-extrabold cursor-pointer"
              title="Copies per A4 Sheet"
            >
              <option value={1}>1 / A4 (Full Page)</option>
              <option value={2}>2 / A4 (1 पेज पर 2)</option>
              <option value={3}>3 / A4 (1 पेज पर 3)</option>
              <option value={4}>4 / A4 (1 पेज पर 4)</option>
            </select>

            <button
              type="button"
              onClick={handleDirectPrint}
              className="h-8 px-3 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'सीधा प्रिंट (Direct Print)' : 'Direct Print'}</span>
            </button>

            <button
              type="button"
              onClick={handleSavePdf}
              disabled={downloadingPdf}
              className="h-8 px-3 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-60"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>
                {downloadingPdf
                  ? lang === 'hi'
                    ? 'डाउनलोड...'
                    : 'Saving...'
                  : lang === 'hi'
                  ? 'PDF डाउनलोड'
                  : 'Save to PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSaveJpeg}
              disabled={downloadingPdf}
              className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-60"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'HD JPEG डाउनलोड' : 'Save HD JPEG'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'Excel डाउनलोड' : 'Export Excel'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 8 REPORT MODULE SELECTOR CARDS                                    */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        {reportTabs.map((tab, idx) => {
          const Icon = tab.icon;
          const isSelected = activeReport === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playRoyalTabSound();
                setActiveReport(tab.id);
              }}
              className={`p-3.5 rounded-2xl text-left transition-all cursor-pointer flex items-start gap-3 ${getRoyalGlossyTabClass(idx, isSelected)}`}
            >
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold leading-snug">
                  {lang === 'hi' ? tab.titleHi : tab.titleEn}
                </p>
                <p className="text-[11px] mt-0.5 line-clamp-2 opacity-90">
                  {tab.subtitleHi}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* UNIVERSAL FILTER BAR (CLASS, VILLAGE, CATEGORY, GENDER, SEARCH)   */}
      {/* ================================================================= */}
      <div className="bg-white/95 rounded-2xl border-2 border-blue-200/80 p-3.5 shadow-xs space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B1D51]">
            <Filter className="w-4 h-4 text-[#D90429]" />
            <span>
              {lang === 'hi'
                ? 'रिपोर्ट फ़िल्टर चुनें (किसी भी कक्षा, गाँव, जाति वर्ग SC/ST/OBC/General या बालक/बालिका की अलग रिपोर्ट निकालें):'
                : 'Filter Report (Slice by Class, Village, Category SC/ST/OBC/General, or Boys/Girls):'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilterClass('ALL');
              setFilterVillage('ALL');
              setFilterCaste('ALL');
              setFilterGender('ALL');
              setFilterStatus('ACTIVE');
              setSearchQuery('');
              setDuesMinAmount(0);
            }}
            className="text-[11px] font-bold text-[#D90429] hover:underline cursor-pointer"
          >
            {lang === 'hi' ? 'सभी फ़िल्टर रीसेट करें (Reset Filters)' : 'Reset All Filters'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* Class Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'कक्षा (Class)' : 'Class'}
            </label>
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-blue-50/60 border border-blue-200 text-xs font-bold text-slate-900"
            >
              <option value="ALL">सभी कक्षाएं (All Classes)</option>
              {allClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          {/* Village Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'गाँव / रूट (Village)' : 'Village / Route'}
            </label>
            <select
              value={filterVillage}
              onChange={(e) => setFilterVillage(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200 text-xs font-bold text-slate-900"
            >
              <option value="ALL">सभी गाँव (All Villages)</option>
              {allVillages.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {/* Category SC / ST / OBC / GEN Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'जाति वर्ग (Category)' : 'Caste Category'}
            </label>
            <select
              value={filterCaste}
              onChange={(e) => setFilterCaste(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs font-bold text-slate-900"
            >
              <option value="ALL">सभी वर्ग (SC + ST + OBC + Gen)</option>
              <option value="SC">SC (अनुसूचित जाति)</option>
              <option value="ST">ST (अनुसूचित जनजाति)</option>
              <option value="OBC">OBC (अन्य पिछड़ा वर्ग)</option>
              <option value="GEN">General (सामान्य वर्ग)</option>
            </select>
          </div>

          {/* Gender Boys / Girls Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'बालक / बालिका (Gender)' : 'Boys / Girls'}
            </label>
            <select
              value={filterGender}
              onChange={(e) => setFilterGender(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-rose-50/60 border border-rose-200 text-xs font-bold text-slate-900"
            >
              <option value="ALL">दोनों (Boys & Girls)</option>
              <option value="BOYS">केवल बालक (Only Boys)</option>
              <option value="GIRLS">केवल बालिका (Only Girls)</option>
            </select>
          </div>

          {/* Student Status Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'छात्र स्थिति (Status)' : 'Enrollment Status'}
            </label>
            <select
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(e.target.value as 'ACTIVE' | 'ALL' | 'TC_ISSUED')
              }
              className="w-full h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
            >
              <option value="ACTIVE">अध्ययनरत (Active Students)</option>
              <option value="TC_ISSUED">TC जारी (TC Issued)</option>
              <option value="ALL">सभी (Active + TC)</option>
            </select>
          </div>

          {/* Quick Search */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {lang === 'hi' ? 'खोजें (Search)' : 'Quick Search'}
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="नाम, पिता, समग्र, मोबाइल..."
                className="w-full h-9 pl-8 pr-2.5 rounded-lg bg-white border border-slate-300 text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* QUICK SUMMARY KPI RIBBON FOR CURRENT FILTER                       */}
      {/* ================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5 no-print">
        <div className="p-3 rounded-xl bg-white border border-blue-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">कुल छात्र (Total)</span>
          <span className="text-lg font-extrabold font-mono text-[#0B1D51]">
            {classCategoryMatrix.totals.grandTotal}
          </span>
          <span className="text-[10px] text-slate-500 block">
            B: {classCategoryMatrix.totals.totalBoys} · G: {classCategoryMatrix.totals.totalGirls}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-amber-50/90 border border-amber-200 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-900 block">SC वर्ग (अनु. जाति)</span>
          <span className="text-lg font-extrabold font-mono text-amber-950">
            {classCategoryMatrix.totals.SC.total}
          </span>
          <span className="text-[10px] text-amber-800 block">
            B: {classCategoryMatrix.totals.SC.boys} · G: {classCategoryMatrix.totals.SC.girls}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-emerald-50/90 border border-emerald-200 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-900 block">ST वर्ग (अनु. जनजाति)</span>
          <span className="text-lg font-extrabold font-mono text-emerald-950">
            {classCategoryMatrix.totals.ST.total}
          </span>
          <span className="text-[10px] text-emerald-800 block">
            B: {classCategoryMatrix.totals.ST.boys} · G: {classCategoryMatrix.totals.ST.girls}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-sky-50/90 border border-sky-200 shadow-2xs">
          <span className="text-[11px] font-bold text-sky-900 block">OBC वर्ग (अन्य पिछड़ा)</span>
          <span className="text-lg font-extrabold font-mono text-sky-950">
            {classCategoryMatrix.totals.OBC.total}
          </span>
          <span className="text-[10px] text-sky-800 block">
            B: {classCategoryMatrix.totals.OBC.boys} · G: {classCategoryMatrix.totals.OBC.girls}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-purple-50/90 border border-purple-200 shadow-2xs">
          <span className="text-[11px] font-bold text-purple-900 block">General (सामान्य)</span>
          <span className="text-lg font-extrabold font-mono text-purple-950">
            {classCategoryMatrix.totals.GEN.total}
          </span>
          <span className="text-[10px] text-purple-800 block">
            B: {classCategoryMatrix.totals.GEN.boys} · G: {classCategoryMatrix.totals.GEN.girls}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-indigo-50/90 border border-indigo-200 shadow-2xs">
          <span className="text-[11px] font-bold text-indigo-900 block">भाई-बहन परिवार</span>
          <span className="text-lg font-extrabold font-mono text-indigo-950">
            {siblingGroups.length}
          </span>
          <span className="text-[10px] text-indigo-800 block">Families (2+ बच्चों वाले)</span>
        </div>

        <div className="p-3 rounded-xl bg-teal-50/90 border border-teal-200 shadow-2xs">
          <span className="text-[11px] font-bold text-teal-900 block">जमा शुल्क (Collected)</span>
          <span className="text-base font-extrabold font-mono text-teal-950">
            {formatCurrency(totalCollectedAll)}
          </span>
          <span className="text-[10px] text-teal-800 block">Session {activeSession}</span>
        </div>

        <div className="p-3 rounded-xl bg-rose-50/90 border border-rose-200 shadow-2xs">
          <span className="text-[11px] font-bold text-rose-900 block">कुल बकाया (Pending)</span>
          <span className="text-base font-extrabold font-mono text-[#D90429]">
            {formatCurrency(totalPendingDuesAll)}
          </span>
          <span className="text-[10px] text-rose-800 block">
            {duesStudents.length} Students Due
          </span>
        </div>
      </div>

      {/* ================================================================= */}
      {/* OFFICIAL A4 PRINTABLE REPORT SHEET                                */}
      {/* ================================================================= */}
      <div
        ref={printableReportRef}
        className="relative bg-white rounded-2xl border-2 border-[#0B1D51] shadow-lg overflow-hidden p-4 sm:p-6 space-y-5"
      >
        {/* Center Watermark */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 mix-blend-multiply">
          <img
            src={logoSrc}
            alt=""
            className="w-72 h-72 rounded-full object-contain opacity-[0.07] mix-blend-multiply"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Official School Letterhead inside Printable Area */}
        <div className="relative z-10 border-b-2 border-[#0B1D51] pb-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={logoSrc}
              alt="Madani Memorial Public School Crest"
              className="h-18 w-18 rounded-full object-contain border-2 border-amber-400 bg-white p-0.5 shrink-0 shadow-xs"
              referrerPolicy="no-referrer"
            />
            <div>
              <img
                src={DEFAULT_SCHOOL_CREST}
                alt="Madani Memorial Public School"
                className="h-18 sm:h-20 w-auto max-w-[490px] object-contain object-left"
                referrerPolicy="no-referrer"
              />
              <p className="text-xs font-bold text-[#D90429] mt-0.5">
                मदनी मेमोरियल पब्लिक स्कूल — नगोरा, तहसील बदनावर, जिला धार (म.प्र.)
              </p>
              <p className="text-[11px] text-slate-600 font-medium">
                {coreDirectory.settings.address || 'Nagora, Tehsil Badnawar, Dist. Dhar (M.P.)'} ·
                Board: {coreDirectory.settings.affiliationBoard || 'MPBSE'}
                {coreDirectory.settings.uDiseCode
                  ? ` · UDISE: ${coreDirectory.settings.uDiseCode}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="text-center sm:text-right bg-blue-50/80 border border-blue-200 rounded-xl px-3.5 py-2 shrink-0">
            <p className="text-xs font-extrabold text-[#0018A8] uppercase">
              {lang === 'hi' ? currentTabMeta.titleHi : currentTabMeta.titleEn}
            </p>
            <p className="text-[11px] font-mono text-slate-700 mt-0.5">
              Session: <strong>{activeSession}</strong> · Date: <strong>{todayIso()}</strong>
            </p>
            <p className="text-[10px] text-slate-600">
              Filters: Class={filterClass} | Village={filterVillage} | Cat={filterCaste} | Gender=
              {filterGender}
            </p>
          </div>
        </div>

        {/* =============================================================== */}
        {/* TAB 1: CLASS-WISE & CATEGORY-WISE (SC / ST / OBC / GEN) MATRIX  */}
        {/* =============================================================== */}
        {activeReport === 'ENROLLMENT_CATEGORY' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1D51] mb-2 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#0018A8]" />
                <span>
                  भाग 1: कक्षावार एवं जाति-वर्गवार (SC / ST / OBC / General — बालक एवं बालिका) नामांकन सारणी (UDISE+ गोसवारा)
                </span>
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0B1D51] text-white">
                      <th rowSpan={2} className="border border-slate-300 px-2.5 py-2 text-left">
                        कक्षा (Class)
                      </th>
                      <th
                        colSpan={3}
                        className="border border-slate-300 px-2 py-1.5 text-center bg-amber-700"
                      >
                        SC (अनुसूचित जाति)
                      </th>
                      <th
                        colSpan={3}
                        className="border border-slate-300 px-2 py-1.5 text-center bg-emerald-700"
                      >
                        ST (अनुसूचित जनजाति)
                      </th>
                      <th
                        colSpan={3}
                        className="border border-slate-300 px-2 py-1.5 text-center bg-sky-700"
                      >
                        OBC (अन्य पिछड़ा वर्ग)
                      </th>
                      <th
                        colSpan={3}
                        className="border border-slate-300 px-2 py-1.5 text-center bg-purple-700"
                      >
                        General (सामान्य)
                      </th>
                      <th
                        colSpan={3}
                        className="border border-slate-300 px-2 py-1.5 text-center bg-[#D90429]"
                      >
                        कुल योग (Grand Total)
                      </th>
                    </tr>
                    <tr className="bg-slate-100 text-slate-800 font-bold text-[11px]">
                      {/* SC */}
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Boys</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Girls</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center bg-amber-50">
                        Tot
                      </th>
                      {/* ST */}
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Boys</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Girls</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center bg-emerald-50">
                        Tot
                      </th>
                      {/* OBC */}
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Boys</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Girls</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center bg-sky-50">
                        Tot
                      </th>
                      {/* GEN */}
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Boys</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Girls</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center bg-purple-50">
                        Tot
                      </th>
                      {/* ALL */}
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Boys</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center">Girls</th>
                      <th className="border border-slate-300 px-2 py-1 text-center bg-rose-50 text-[#D90429]">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {classCategoryMatrix.rows.map((r, i) => (
                      <tr
                        key={r.className}
                        className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}
                      >
                        <td className="border border-slate-300 px-2.5 py-1.5 font-extrabold text-[#0B1D51]">
                          {r.className}
                        </td>
                        {/* SC */}
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono">
                          {r.SC.boys}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono">
                          {r.SC.girls}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono font-bold bg-amber-50/60">
                          {r.SC.total}
                        </td>
                        {/* ST */}
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono">
                          {r.ST.boys}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono">
                          {r.ST.girls}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono font-bold bg-emerald-50/60">
                          {r.ST.total}
                        </td>
                        {/* OBC */}
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono">
                          {r.OBC.boys}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono">
                          {r.OBC.girls}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono font-bold bg-sky-50/60">
                          {r.OBC.total}
                        </td>
                        {/* GEN */}
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono">
                          {r.GEN.boys}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono">
                          {r.GEN.girls}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono font-bold bg-purple-50/60">
                          {r.GEN.total}
                        </td>
                        {/* TOTAL */}
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono font-bold">
                          {r.totalBoys}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono font-bold">
                          {r.totalGirls}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-extrabold bg-rose-50 text-[#D90429]">
                          {r.grandTotal}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0B1D51] text-white font-extrabold">
                      <td className="border border-slate-300 px-2.5 py-2">
                        {classCategoryMatrix.totals.className}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.SC.boys}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.SC.girls}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono text-amber-300">
                        {classCategoryMatrix.totals.SC.total}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.ST.boys}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.ST.girls}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono text-emerald-300">
                        {classCategoryMatrix.totals.ST.total}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.OBC.boys}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.OBC.girls}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono text-sky-300">
                        {classCategoryMatrix.totals.OBC.total}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.GEN.boys}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.GEN.girls}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono text-purple-300">
                        {classCategoryMatrix.totals.GEN.total}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.totalBoys}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono">
                        {classCategoryMatrix.totals.totalGirls}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono text-amber-300 text-sm">
                        {classCategoryMatrix.totals.grandTotal}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Detailed Filtered Student List Below the Matrix */}
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1D51] mb-2">
                भाग 2: चयनित छात्र नामांकन सूची ({filteredStudents.length} Students)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900 font-extrabold">
                      <th className="border border-slate-300 px-2 py-1.5 text-center">#</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">प्रवेश क्र.</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">छात्र/छात्रा का नाम</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">कक्षा</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">पिता का नाम</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center">लिंग (B/G)</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center">वर्ग (Cat)</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">गाँव</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">मोबाइल</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">समग्र ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((s, idx) => (
                      <tr key={s.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                        <td className="border border-slate-300 px-2 py-1 text-center font-mono">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 px-2 py-1 font-mono font-bold">
                          {s.admissionNo}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1 font-bold text-[#0B1D51]">
                          {s.fullName}
                        </td>
                        <td className="border border-slate-300 px-2 py-1 font-semibold">
                          {s.className} {s.section ? `(${s.section})` : ''}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1">{s.fatherName || '—'}</td>
                        <td className="border border-slate-300 px-2 py-1 text-center">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              s.isGirlStudent
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {s.isGirlStudent ? 'Girl' : 'Boy'}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-2 py-1 text-center font-mono font-bold">
                          {s.categoryNorm}
                        </td>
                        <td className="border border-slate-300 px-2 py-1">{s.village}</td>
                        <td className="border border-slate-300 px-2 py-1 font-mono">
                          {s.guardianPhone || '—'}
                        </td>
                        <td className="border border-slate-300 px-2 py-1 font-mono">
                          {s.sssmId || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 2: FEE DUES & DEFAULTERS REGISTER                           */}
        {/* =============================================================== */}
        {activeReport === 'FEE_DUES_COLLECTION' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-rose-50 border border-rose-200 rounded-xl p-3 no-print">
              <div className="flex items-center gap-2 text-xs font-extrabold text-rose-950">
                <IndianRupee className="w-4 h-4 text-[#D90429]" />
                <span>
                  बकाया शुल्क फ़िल्टर — न्यूनतम बकाया राशि (Minimum Due Filter):
                </span>
              </div>
              <div className="flex items-center gap-2">
                {[0, 1000, 3000, 5000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setDuesMinAmount(amt)}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                      duesMinAmount === amt
                        ? 'bg-[#D90429] text-white'
                        : 'bg-white border border-rose-200 text-rose-900'
                    }`}
                  >
                    {amt === 0 ? 'सभी बकाया (> ₹0)' : `₹${amt}+ बकाया`}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white">
                    <th className="border border-slate-300 px-2 py-2 text-center">#</th>
                    <th className="border border-slate-300 px-2 py-2 text-left">प्रवेश क्र.</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">छात्र का नाम</th>
                    <th className="border border-slate-300 px-2 py-2 text-left">कक्षा</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">पिता का नाम</th>
                    <th className="border border-slate-300 px-2 py-2 text-left">गाँव</th>
                    <th className="border border-slate-300 px-2 py-2 text-left">मोबाइल</th>
                    <th className="border border-slate-300 px-2 py-2 text-right">कुल देय (Net)</th>
                    <th className="border border-slate-300 px-2 py-2 text-right">जमा (Paid)</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-right bg-[#D90429]">
                      बकाया (Pending)
                    </th>
                    <th className="border border-slate-300 px-2 py-2 text-center no-print">
                      WhatsApp
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {duesStudents.map((s, idx) => {
                    const waUrl = buildWhatsAppUrl(
                      s.guardianPhone,
                      `नमस्ते, मदनी मेमोरियल पब्लिक स्कूल (नगोरा): आपके बच्चे ${s.fullName} (कक्षा ${s.className}) की इस सत्र की बकाया फीस ${formatCurrency(s.pendingFee)} है। कृपया विद्यालय कार्यालय में जमा कराने का कष्ट करें।`
                    );
                    return (
                      <tr key={s.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-rose-50/30'}>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 font-mono font-bold">
                          {s.admissionNo}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-bold text-[#0B1D51]">
                          {s.fullName}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5">{s.className}</td>
                        <td className="border border-slate-300 px-2.5 py-1.5">
                          {s.fatherName || '—'}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5">{s.village}</td>
                        <td className="border border-slate-300 px-2 py-1.5 font-mono">
                          {s.guardianPhone || '—'}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                          {formatCurrency(s.netPayable)}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono text-emerald-700 font-bold">
                          {formatCurrency(s.paidFee)}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono font-extrabold text-[#D90429] bg-rose-50">
                          {formatCurrency(s.pendingFee)}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center no-print">
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>Remind</span>
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[#0B1D51] text-white font-extrabold">
                    <td colSpan={7} className="border border-slate-300 px-3 py-2 text-right">
                      कुल योग ({duesStudents.length} बकायादार छात्र):
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right font-mono">
                      {formatCurrency(duesStudents.reduce((s, r) => s + r.netPayable, 0))}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right font-mono text-emerald-300">
                      {formatCurrency(duesStudents.reduce((s, r) => s + r.paidFee, 0))}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-right font-mono text-amber-300">
                      {formatCurrency(duesStudents.reduce((s, r) => s + r.pendingFee, 0))}
                    </td>
                    <td className="border border-slate-300 no-print" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 3: VILLAGE-WISE ENROLLMENT, CATEGORY & FEE DUES REPORT      */}
        {/* =============================================================== */}
        {activeReport === 'VILLAGE_TRANSPORT' && (
          <div className="space-y-5">
            <h3 className="text-sm font-extrabold text-[#0B1D51]">
              गाँव-वार (Village-wise) छात्र नामांकन, जाति वर्ग एवं शुल्क वसूली / बकाया विवरण
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white">
                    <th className="border border-slate-300 px-2.5 py-2 text-left">गाँव का नाम (Village)</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">बालक (Boys)</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">बालिका (Girls)</th>
                    <th className="border border-slate-300 px-2 py-2 text-center bg-blue-900">
                      कुल छात्र
                    </th>
                    <th className="border border-slate-300 px-2 py-2 text-center">SC</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">ST</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">OBC</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">GEN</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-right">कुल देय शुल्क</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-right">जमा शुल्क</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-right bg-[#D90429]">
                      बकाया शुल्क
                    </th>
                    <th className="border border-slate-300 px-2 py-2 text-center">बकायादार छात्र</th>
                  </tr>
                </thead>
                <tbody>
                  {villageReport.map((v, i) => (
                    <tr key={v.village} className={i % 2 === 0 ? 'bg-white' : 'bg-emerald-50/40'}>
                      <td className="border border-slate-300 px-2.5 py-2 font-extrabold text-[#0B1D51]">
                        {v.village}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono">
                        {v.boys}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono">
                        {v.girls}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono font-extrabold bg-blue-50 text-[#0018A8]">
                        {v.total}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono">
                        {v.sc}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono">
                        {v.st}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono">
                        {v.obc}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono">
                        {v.gen}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-right font-mono">
                        {formatCurrency(v.netPayable)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-right font-mono text-emerald-700 font-bold">
                        {formatCurrency(v.paidFee)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-right font-mono font-extrabold text-[#D90429] bg-rose-50">
                        {formatCurrency(v.pendingFee)}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono font-bold">
                        {v.defaultersCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 4: SIBLINGS & FAMILY-WISE GROUPED REPORT                    */}
        {/* =============================================================== */}
        {activeReport === 'SIBLING_FAMILY' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#0B1D51]">
                भाई-बहन एवं परिवार-वार समग्र रिपोर्ट ({siblingGroups.length} परिवार जिनमें 2 या अधिक भाई-बहन अध्ययनरत हैं)
              </h3>
            </div>

            {siblingGroups.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl">
                वर्तमान फ़िल्टर में एक ही परिवार/पिता/मोबाइल से जुड़े 2+ भाई-बहन नहीं मिले।
              </div>
            ) : (
              <div className="space-y-3">
                {siblingGroups.map((fam, idx) => (
                  <div
                    key={fam.key}
                    className="rounded-xl border-2 border-indigo-200 overflow-hidden bg-white"
                  >
                    <div className="px-4 py-2.5 bg-gradient-to-r from-indigo-950 via-[#0B1D51] to-indigo-900 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold">
                          परिवार #{idx + 1} ({fam.children.length} भाई-बहन)
                        </span>
                        <span className="font-extrabold">पिता: {fam.fatherName}</span>
                        <span>· माता: {fam.motherName}</span>
                        <span>· गाँव: {fam.village}</span>
                        <span className="font-mono text-amber-200">· 📞 {fam.phone}</span>
                        {fam.familyId !== '—' && (
                          <span className="font-mono text-sky-200">
                            · Family ID: {fam.familyId}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 font-mono">
                        <span>कुल फीस: {formatCurrency(fam.totalNetFee)}</span>
                        <span className="text-emerald-300">
                          जमा: {formatCurrency(fam.totalPaidFee)}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#D90429] text-white font-extrabold">
                          परिवार बकाया: {formatCurrency(fam.totalPendingFee)}
                        </span>
                      </div>
                    </div>

                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-indigo-50/70 text-slate-800 font-bold">
                          <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                            प्रवेश क्र.
                          </th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                            बच्चे का नाम
                          </th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-left">कक्षा</th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-center">
                            लिंग
                          </th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-center">
                            वर्ग
                          </th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-right">
                            देय शुल्क
                          </th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-right">
                            जमा शुल्क
                          </th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-right">
                            बकाया शुल्क
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {fam.children.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold">
                              {c.admissionNo}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5 font-extrabold text-[#0B1D51]">
                              {c.fullName}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5">
                              {c.className} {c.section ? `(${c.section})` : ''}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5 text-center">
                              {c.isGirlStudent ? 'Girl' : 'Boy'}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5 text-center font-mono">
                              {c.categoryNorm}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                              {formatCurrency(c.netPayable)}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono text-emerald-700 font-bold">
                              {formatCurrency(c.paidFee)}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono font-extrabold text-[#D90429]">
                              {formatCurrency(c.pendingFee)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 5: DAY-BY-DAY (1–31) STUDENT & STAFF ATTENDANCE REGISTERS   */}
        {/* =============================================================== */}
        {activeReport === 'ATTENDANCE_REGISTER' && (
          <div className="space-y-4">
            {/* Controls Bar (hidden on print) */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-teal-50 border border-teal-200 rounded-xl p-3 no-print">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-1 bg-white border border-teal-300 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setAttendanceReportScope('STUDENT')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                      attendanceReportScope === 'STUDENT'
                        ? 'bg-[#0018A8] text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    🎓 छात्र रजिस्टर (Students)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendanceReportScope('STAFF')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                      attendanceReportScope === 'STAFF'
                        ? 'bg-[#D90429] text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    👨‍🏫 स्टाफ / शिक्षक रजिस्टर (Staff)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendanceReportScope('BOTH')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                      attendanceReportScope === 'BOTH'
                        ? 'bg-[#0B1D51] text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    📋 दोनों साथ (Both)
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <CalendarCheck className="w-4 h-4 text-teal-700" />
                  <input
                    type="month"
                    value={attendanceMonth}
                    onChange={(e) => setAttendanceMonth(e.target.value)}
                    className="h-8 px-2.5 rounded-lg bg-white border border-teal-300 text-xs font-mono font-bold text-slate-900"
                  />
                </div>

                <span className="px-2 py-1 rounded-lg bg-white border border-teal-200 text-teal-900 text-[11px] font-extrabold">
                  कार्य दिवस: {attendanceMonthStats.workingDates.length} · रविवार: {attendanceMonthStats.sundaysCount} · अवकाश: {attendanceMonthStats.holidaysCount}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    exportMonthlyRegisterToExcel({
                      fileName: `MMPS_Students_Attendance_Register_${filterClass}_${attendanceMonth}`,
                      sheetName: `Students_${attendanceMonth}`,
                      mode: 'STUDENT',
                      rows: studentRegisterRows,
                      dayCols: attendanceDayCols,
                      recordsMap: studentAttMonthMap,
                      schoolName: coreDirectory.settings.schoolName,
                      schoolAddress: coreDirectory.settings.address,
                      sessionLabel: activeSession,
                      monthLabel: `${attendanceMonthLabel.hi} (${attendanceMonthLabel.en})`,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-extrabold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>छात्र Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportMonthlyRegisterToExcel({
                      fileName: `MMPS_Staff_Attendance_Register_${attendanceMonth}`,
                      sheetName: `Staff_${attendanceMonth}`,
                      mode: 'STAFF',
                      rows: filteredStaffRegisterRows,
                      dayCols: attendanceDayCols,
                      recordsMap: staffAttMonthMap,
                      schoolName: coreDirectory.settings.schoolName,
                      schoolAddress: coreDirectory.settings.address,
                      sessionLabel: activeSession,
                      monthLabel: `${attendanceMonthLabel.hi} (${attendanceMonthLabel.en})`,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-[11px] font-extrabold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>स्टाफ Excel डाउनलोड</span>
                </button>
              </div>
            </div>

            {/* Students Day-by-Day (1–31) Attendance Register */}
            {(attendanceReportScope === 'STUDENT' || attendanceReportScope === 'BOTH') && (
              <MonthlyAttendanceRegisterTable
                mode="STUDENT"
                month={attendanceMonth}
                holidays={schoolHolidays}
                rows={studentRegisterRows}
                recordsMap={studentAttMonthMap}
                titleText={`🎓 छात्र मासिक उपस्थिति रजिस्टर — ${
                  filterClass === 'ALL' ? 'सभी कक्षाएं' : filterClass
                } · ${attendanceMonthLabel.hi} (${attendanceMonthLabel.en})`}
                subtitleText={`कुल छात्र: ${studentRegisterRows.length} · कार्य दिवस: ${attendanceMonthStats.workingDates.length} · रविवार: ${attendanceMonthStats.sundaysCount} · अवकाश: ${attendanceMonthStats.holidaysCount}`}
              />
            )}

            {/* Staff / Teachers Day-by-Day (1–31) Attendance Register */}
            {(attendanceReportScope === 'STAFF' || attendanceReportScope === 'BOTH') && (
              <MonthlyAttendanceRegisterTable
                mode="STAFF"
                month={attendanceMonth}
                holidays={schoolHolidays}
                rows={filteredStaffRegisterRows}
                recordsMap={staffAttMonthMap}
                titleText={`👨‍🏫 शिक्षक एवं स्टाफ मासिक उपस्थिति रजिस्टर — ${attendanceMonthLabel.hi} (${attendanceMonthLabel.en})`}
                subtitleText={`कुल शिक्षक/स्टाफ: ${filteredStaffRegisterRows.length} · कार्य दिवस: ${attendanceMonthStats.workingDates.length} · रविवार: ${attendanceMonthStats.sundaysCount} · अवकाश: ${attendanceMonthStats.holidaysCount}`}
              />
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 6: GOVT SCHOLARSHIP & UDISE+ DATA COMPLETENESS AUDIT        */}
        {/* =============================================================== */}
        {activeReport === 'SCHOLARSHIP_GOVT_AUDIT' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-xs font-bold text-amber-900">समग्र ID अपूर्ण (Missing SSSMID)</p>
                <p className="text-xl font-extrabold font-mono text-[#D90429] mt-1">
                  {govtAuditSummary.missingSamagra.length}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                <p className="text-xs font-bold text-rose-900">आधार नंबर अपूर्ण (Missing Aadhar)</p>
                <p className="text-xl font-extrabold font-mono text-[#D90429] mt-1">
                  {govtAuditSummary.missingAadhar.length}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                <p className="text-xs font-bold text-blue-900">बैंक खाता/IFSC अपूर्ण</p>
                <p className="text-xl font-extrabold font-mono text-[#0018A8] mt-1">
                  {govtAuditSummary.missingBank.length}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs font-bold text-emerald-900">मोबाइल नंबर अपूर्ण</p>
                <p className="text-xl font-extrabold font-mono text-emerald-800 mt-1">
                  {govtAuditSummary.missingPhone.length}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white">
                    <th className="border border-slate-300 px-2 py-2 text-center">#</th>
                    <th className="border border-slate-300 px-2 py-2 text-left">प्रवेश क्र.</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">छात्र का नाम</th>
                    <th className="border border-slate-300 px-2 py-2 text-left">कक्षा</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">वर्ग (Cat)</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">
                      समग्र ID (9 अंक)
                    </th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">
                      परिवार ID (8 अंक)
                    </th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">
                      आधार नंबर (12 अंक)
                    </th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">
                      बैंक खाता एवं IFSC
                    </th>
                    <th className="border border-slate-300 px-2 py-2 text-center">ऑडिट स्थिति</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s, idx) => {
                    const hasSssm = (s.sssmId || '').replace(/\D/g, '').length >= 8;
                    const hasAadhar = (s.aadharNo || '').replace(/\D/g, '').length >= 12;
                    const hasBank = Boolean(s.bankAccountNo && s.ifscCode);
                    const allComplete = hasSssm && hasAadhar && hasBank;
                    return (
                      <tr key={s.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-amber-50/30'}>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 font-mono font-bold">
                          {s.admissionNo}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-bold text-[#0B1D51]">
                          {s.fullName}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5">{s.className}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-bold">
                          {s.categoryNorm}
                        </td>
                        <td
                          className={`border border-slate-300 px-2.5 py-1.5 font-mono ${
                            hasSssm ? 'text-slate-900' : 'text-[#D90429] font-bold bg-rose-50'
                          }`}
                        >
                          {s.sssmId || 'Missing'}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                          {s.familyId || '—'}
                        </td>
                        <td
                          className={`border border-slate-300 px-2.5 py-1.5 font-mono ${
                            hasAadhar ? 'text-slate-900' : 'text-[#D90429] font-bold bg-rose-50'
                          }`}
                        >
                          {s.aadharNo || 'Missing'}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-mono text-[11px]">
                          {s.bankAccountNo ? `${s.bankAccountNo} (${s.ifscCode || 'No IFSC'})` : '—'}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center">
                          {allComplete ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5" /> पूर्ण
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-bold text-[11px]">
                              <AlertTriangle className="w-3.5 h-3.5" /> अपूर्ण
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 7: EXAM RESULT & CLASS MERIT SUMMARY                        */}
        {/* =============================================================== */}
        {activeReport === 'EXAM_MERIT_SUMMARY' && (
          <div className="space-y-4">
            <h3 className="text-sm font-extrabold text-[#0B1D51]">
              परीक्षा परिणाम, मेरिट रैंक एवं डिवीज़न विश्लेषण ({examPerformanceReport.length} छात्र)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white">
                    <th className="border border-slate-300 px-2 py-2 text-center">मेरिट रैंक</th>
                    <th className="border border-slate-300 px-2 py-2 text-left">प्रवेश क्र.</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">छात्र का नाम</th>
                    <th className="border border-slate-300 px-2 py-2 text-left">कक्षा</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">वर्ग (Cat)</th>
                    <th className="border border-slate-300 px-2 py-2 text-center">लिंग</th>
                    <th className="border border-slate-300 px-2 py-2 text-right">प्राप्तांक / पूर्णांक</th>
                    <th className="border border-slate-300 px-2 py-2 text-right">प्रतिशत (%)</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">श्रेणी (Division)</th>
                  </tr>
                </thead>
                <tbody>
                  {examPerformanceReport.map((s, idx) => (
                    <tr key={s.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-rose-50/30'}>
                      <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-extrabold">
                        #{idx + 1}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 font-mono font-bold">
                        {s.admissionNo}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-bold text-[#0B1D51]">
                        {s.fullName}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5">{s.className}</td>
                      <td className="border border-slate-300 px-2 py-1.5 text-center font-mono">
                        {s.categoryNorm}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-center">
                        {s.isGirlStudent ? 'Girl' : 'Boy'}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                        {s.examObtained} / {s.examMax}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-extrabold text-[#0018A8]">
                        {s.examMax > 0 ? `${s.examPct}%` : '—'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-bold">
                        {s.division}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 8: CUSTOM MASTER GAZETTE BUILDER (PICK ANY COLUMNS)         */}
        {/* =============================================================== */}
        {activeReport === 'CUSTOM_MASTER_SHEET' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 no-print">
              <p className="text-xs font-extrabold text-[#0B1D51]">
                अपनी पसंद के कॉलम चुनें (Tick columns to include in Printable A4 Sheet):
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'admissionNo', label: 'प्रवेश क्र.' },
                  { key: 'rollNo', label: 'रोल नं.' },
                  { key: 'studentName', label: 'छात्र का नाम' },
                  { key: 'className', label: 'कक्षा' },
                  { key: 'fatherName', label: 'पिता का नाम' },
                  { key: 'motherName', label: 'माता का नाम' },
                  { key: 'gender', label: 'बालक/बालिका' },
                  { key: 'caste', label: 'जाति वर्ग (SC/ST/OBC/Gen)' },
                  { key: 'dob', label: 'जन्मतिथि (DOB)' },
                  { key: 'village', label: 'गाँव' },
                  { key: 'phone', label: 'मोबाइल' },
                  { key: 'sssmId', label: 'समग्र ID' },
                  { key: 'familyId', label: 'परिवार ID' },
                  { key: 'aadharNo', label: 'आधार नंबर' },
                  { key: 'bankAccount', label: 'बैंक खाता/IFSC' },
                  { key: 'annualFee', label: 'कुल फीस' },
                  { key: 'paidFee', label: 'जमा फीस' },
                  { key: 'pendingFee', label: 'बकाया फीस' },
                  { key: 'attendancePct', label: 'उपस्थिति %' },
                ].map((col) => (
                  <label
                    key={col.key}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                      customCols[col.key]
                        ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(customCols[col.key])}
                      onChange={(e) =>
                        setCustomCols((prev) => ({ ...prev, [col.key]: e.target.checked }))
                      }
                      className="accent-amber-400"
                    />
                    <span>{col.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1D51] text-white">
                    <th className="border border-slate-300 px-2 py-1.5 text-center">#</th>
                    {customCols.admissionNo && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">प्रवेश क्र.</th>
                    )}
                    {customCols.rollNo && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">रोल नं.</th>
                    )}
                    {customCols.studentName && (
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                        छात्र का नाम
                      </th>
                    )}
                    {customCols.className && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">कक्षा</th>
                    )}
                    {customCols.fatherName && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">पिता का नाम</th>
                    )}
                    {customCols.motherName && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">माता का नाम</th>
                    )}
                    {customCols.gender && (
                      <th className="border border-slate-300 px-2 py-1.5 text-center">लिंग</th>
                    )}
                    {customCols.caste && (
                      <th className="border border-slate-300 px-2 py-1.5 text-center">वर्ग</th>
                    )}
                    {customCols.dob && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">जन्मतिथि</th>
                    )}
                    {customCols.village && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">गाँव</th>
                    )}
                    {customCols.phone && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">मोबाइल</th>
                    )}
                    {customCols.sssmId && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">समग्र ID</th>
                    )}
                    {customCols.familyId && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">परिवार ID</th>
                    )}
                    {customCols.aadharNo && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">आधार</th>
                    )}
                    {customCols.bankAccount && (
                      <th className="border border-slate-300 px-2 py-1.5 text-left">बैंक खाता</th>
                    )}
                    {customCols.annualFee && (
                      <th className="border border-slate-300 px-2 py-1.5 text-right">कुल फीस</th>
                    )}
                    {customCols.paidFee && (
                      <th className="border border-slate-300 px-2 py-1.5 text-right">जमा</th>
                    )}
                    {customCols.pendingFee && (
                      <th className="border border-slate-300 px-2 py-1.5 text-right">बकाया</th>
                    )}
                    {customCols.attendancePct && (
                      <th className="border border-slate-300 px-2 py-1.5 text-center">उपस्थिति</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s, idx) => (
                    <tr key={s.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                      <td className="border border-slate-300 px-2 py-1 text-center font-mono">
                        {idx + 1}
                      </td>
                      {customCols.admissionNo && (
                        <td className="border border-slate-300 px-2 py-1 font-mono font-bold">
                          {s.admissionNo}
                        </td>
                      )}
                      {customCols.rollNo && (
                        <td className="border border-slate-300 px-2 py-1 font-mono">
                          {s.rollNo || '—'}
                        </td>
                      )}
                      {customCols.studentName && (
                        <td className="border border-slate-300 px-2.5 py-1 font-bold text-[#0B1D51]">
                          {s.fullName}
                        </td>
                      )}
                      {customCols.className && (
                        <td className="border border-slate-300 px-2 py-1">{s.className}</td>
                      )}
                      {customCols.fatherName && (
                        <td className="border border-slate-300 px-2 py-1">{s.fatherName || '—'}</td>
                      )}
                      {customCols.motherName && (
                        <td className="border border-slate-300 px-2 py-1">{s.motherName || '—'}</td>
                      )}
                      {customCols.gender && (
                        <td className="border border-slate-300 px-2 py-1 text-center">
                          {s.isGirlStudent ? 'Girl' : 'Boy'}
                        </td>
                      )}
                      {customCols.caste && (
                        <td className="border border-slate-300 px-2 py-1 text-center font-mono font-bold">
                          {s.categoryNorm}
                        </td>
                      )}
                      {customCols.dob && (
                        <td className="border border-slate-300 px-2 py-1 font-mono">
                          {s.dob || '—'}
                        </td>
                      )}
                      {customCols.village && (
                        <td className="border border-slate-300 px-2 py-1">{s.village}</td>
                      )}
                      {customCols.phone && (
                        <td className="border border-slate-300 px-2 py-1 font-mono">
                          {s.guardianPhone || '—'}
                        </td>
                      )}
                      {customCols.sssmId && (
                        <td className="border border-slate-300 px-2 py-1 font-mono">
                          {s.sssmId || '—'}
                        </td>
                      )}
                      {customCols.familyId && (
                        <td className="border border-slate-300 px-2 py-1 font-mono">
                          {s.familyId || '—'}
                        </td>
                      )}
                      {customCols.aadharNo && (
                        <td className="border border-slate-300 px-2 py-1 font-mono">
                          {s.aadharNo || '—'}
                        </td>
                      )}
                      {customCols.bankAccount && (
                        <td className="border border-slate-300 px-2 py-1 font-mono">
                          {s.bankAccountNo || '—'}
                        </td>
                      )}
                      {customCols.annualFee && (
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">
                          {formatCurrency(s.netPayable)}
                        </td>
                      )}
                      {customCols.paidFee && (
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono text-emerald-700">
                          {formatCurrency(s.paidFee)}
                        </td>
                      )}
                      {customCols.pendingFee && (
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono font-bold text-[#D90429]">
                          {formatCurrency(s.pendingFee)}
                        </td>
                      )}
                      {customCols.attendancePct && (
                        <td className="border border-slate-300 px-2 py-1 text-center font-mono">
                          {s.attendancePct}%
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Official Signature Footer on Every Printed Report */}
        <div className="pt-8 border-t border-slate-300 flex items-end justify-between text-xs text-slate-700">
          <div>
            <p className="font-bold text-[#0B1D51]">तैयारकर्ता / लिपिक (Prepared By)</p>
            <p className="text-[11px] text-slate-500">हस्ताक्षर एवं दिनांक</p>
          </div>
          <div className="text-center">
            <p className="font-bold text-[#0B1D51]">परीक्षा / रिकॉर्ड प्रभारी (Incharge)</p>
            <p className="text-[11px] text-slate-500">हस्ताक्षर</p>
          </div>
          <div className="text-right">
            <p className="font-extrabold text-[#0B1D51]">
              प्राचार्य हस्ताक्षर एवं पदमुद्रा (Principal Seal & Sign)
            </p>
            <p className="text-[11px] text-[#D90429] font-bold">
              Madani Memorial Public School, Nagora
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
