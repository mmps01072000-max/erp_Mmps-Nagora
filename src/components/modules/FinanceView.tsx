import React, { useState, useMemo } from 'react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { getRoyalGlossyTabClass, playRoyalTabSound } from '../../lib/royalGlossyTabs';
import { formatStudentOptionLabel, getStudentAddressLabel } from '../../lib/studentDisplayUtils';
import {
  IndianRupee,
  Plus,
  Printer,
  Search,
  Receipt,
  TrendingDown,
  Wallet,
  Trash2,
  Bus,
  CheckCircle2,
  AlertCircle,
  Users,
  Sparkles,
  FileSpreadsheet,
  MessageCircle,
  BellRing,
  Layers,
  Percent,
  History,
  Edit2,
  MapPin,
  Save,
  X,
  Copy,
  Building2,
  ShieldCheck,
  ShieldAlert,
  QrCode,
  ExternalLink,
  Calendar,
  Loader2,
} from 'lucide-react';
import {
  FeeRecord,
  FeeStructure,
  ExpenseRecord,
  SalaryInstallment,
  SalaryRecord,
  TransportRoute,
  RouteFeeGroup,
  SiblingFeeItem,
  Student,
} from '../../types/erp';
import {
  printHtmlDocument,
  PrintOrientation,
  PrintPerPage,
} from '../../lib/printUtils';
import { PrintModal } from '../PrintModal';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import {
  resolveDocumentLogo,
  compressImageToDataUri,
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  formatDateDMY,
  resolveMediaUri,
} from '../../lib/mediaUtils';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { exportObjectsToStyledExcel } from '../../lib/styledExcelUtils';
import {
  ACADEMIC_SALARY_MONTHS,
  calculateMonthlyStaffSalary,
  computeStaffRunningBalance,
  getSalaryInstallments,
  getSlipSettlement,
} from '../../lib/salaryCalcUtils';
import {
  buildPayoutTargetSummary,
  buildSafeUpiPayUrl,
  escapeHtmlText,
  getCoolingOffHoursRemaining,
  getPayoutStatusMeta,
  isSafeQrImageUri,
  isWithinCoolingOffWindow,
  maskAccountNumber,
  maskUpiId,
} from '../../lib/payoutSecurityUtils';

import { OnlinePaymentAdminPanel } from '../finance/OnlinePaymentAdminPanel';

type SubTab = 'collect' | 'siblings' | 'dues' | 'structures' | 'expenses' | 'salaries' | 'online_pay';

const DEFAULT_VILLAGE_CATEGORIES: RouteFeeGroup[] = [
  {
    id: 'cat_nagora',
    name: 'Nagora',
    monthlyFee: 0,
    description: 'नागोरा (Local Village Category)',
    classFees: {
      Nursery: 5500,
      LKG: 5800,
      UKG: 6000,
      'Class 1': 6500,
      'Class 2': 6800,
      'Class 3': 7000,
      'Class 4': 7200,
      'Class 5': 7500,
      'Class 6': 8000,
      'Class 7': 8500,
      'Class 8': 9000,
      'Class 9': 10500,
      'Class 10': 11500,
    },
  },
  {
    id: 'cat_palwada',
    name: 'Palwada',
    monthlyFee: 200,
    description: 'पलवाड़ा (Palwada Village Category)',
    classFees: {
      Nursery: 7500,
      LKG: 7800,
      UKG: 8000,
      'Class 1': 8500,
      'Class 2': 8800,
      'Class 3': 9000,
      'Class 4': 9200,
      'Class 5': 9500,
      'Class 6': 10000,
      'Class 7': 10500,
      'Class 8': 11000,
      'Class 9': 12500,
      'Class 10': 13500,
    },
  },
  {
    id: 'cat_badagara',
    name: 'Badagara',
    monthlyFee: 250,
    description: 'बड़ागरा (Badagara Village Category)',
    classFees: {
      Nursery: 8000,
      LKG: 8300,
      UKG: 8500,
      'Class 1': 9000,
      'Class 2': 9300,
      'Class 3': 9500,
      'Class 4': 9700,
      'Class 5': 10000,
      'Class 6': 10500,
      'Class 7': 11000,
      'Class 8': 11500,
      'Class 9': 13000,
      'Class 10': 14000,
    },
  },
  {
    id: 'cat_nogawa',
    name: 'Nogawa',
    monthlyFee: 300,
    description: 'नोगावा (Nogawa Village Category)',
    classFees: {
      Nursery: 8500,
      LKG: 8800,
      UKG: 9000,
      'Class 1': 9500,
      'Class 2': 9800,
      'Class 3': 10000,
      'Class 4': 10200,
      'Class 5': 10500,
      'Class 6': 11000,
      'Class 7': 11500,
      'Class 8': 12000,
      'Class 9': 13500,
      'Class 10': 14500,
    },
  },
  {
    id: 'cat_babarda',
    name: 'Babarda',
    monthlyFee: 350,
    description: 'बबरदा (Babarda Village Category)',
    classFees: {
      Nursery: 9000,
      LKG: 9300,
      UKG: 9500,
      'Class 1': 10000,
      'Class 2': 10300,
      'Class 3': 10500,
      'Class 4': 10700,
      'Class 5': 11000,
      'Class 6': 11500,
      'Class 7': 12000,
      'Class 8': 12500,
      'Class 9': 14000,
      'Class 10': 15000,
    },
  },
];

export const FinanceView: React.FC = () => {
  const {
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    updateFinanceData,
    updateCoreDirectory,
    updateStudentsData,
    mediaCache,
    uploadMediaPhoto,
    lang,
    user,
    userRole,
    accessControl,
    waitForCloudSave,
  } = useErp();

  const documentLogoUrl = useMemo(
    () => resolveDocumentLogo(coreDirectory.settings, mediaCache),
    [coreDirectory.settings, mediaCache]
  );

  const handleUploadReceiptDocumentLogo = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ref = await uploadMediaPhoto('SCHOOL_LOGO', 'document_crest_logo', file);
      updateCoreDirectory((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          documentLogoPath: ref,
        },
      }));
      showToast(
        '✓ सभी स्कूल रसीदों व डॉक्यूमेंट्स का लोगो सफलतापूर्वक अपडेट हो गया!',
        'success'
      );
    } catch {
      showToast('लोगो अपलोड में त्रुटि हुई', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleResetReceiptDocumentLogo = async () => {
    await updateCoreDirectory((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        documentLogoPath: DEFAULT_DOCUMENT_CREST_LOGO,
      },
    }));
    showToast(
      '✓ डिफ़ॉल्ट गोल स्कूल क्रेस्ट लोगो (School Document Crest) रीस्टोर हो गया!',
      'success'
    );
  };

  const [toastMsg, setToastMsg] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);
  const showToast = (
    text: string,
    type: 'success' | 'error' | 'info' = 'success'
  ) => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const [savingFee, setSavingFee] = useState(false);
  const [savingSalary, setSavingSalary] = useState(false);

  const saveFinanceData = async (next: typeof financeData): Promise<boolean> => {
    const base = financeData;
    updateFinanceData((prev) => {
      const patched = { ...prev };
      (Object.keys(next) as Array<keyof typeof financeData>).forEach((k) => {
        if (next[k] !== base[k]) {
          (patched as Record<string, unknown>)[k] = next[k];
        }
      });
      return patched;
    });
    return waitForCloudSave('finance_data');
  };
  const saveCoreDirectory = async (next: typeof coreDirectory): Promise<boolean> => {
    const base = coreDirectory;
    updateCoreDirectory((prev) => {
      const patched = { ...prev };
      (Object.keys(next) as Array<keyof typeof coreDirectory>).forEach((k) => {
        if (next[k] !== base[k]) {
          (patched as Record<string, unknown>)[k] = next[k];
        }
      });
      return patched;
    });
    return waitForCloudSave('core_directory');
  };
  const saveStudentsData = async (next: typeof studentsData): Promise<boolean> => {
    const base = studentsData;
    updateStudentsData((prev) => {
      const patched = { ...prev };
      (Object.keys(next) as Array<keyof typeof studentsData>).forEach((k) => {
        if (next[k] !== base[k]) {
          (patched as Record<string, unknown>)[k] = next[k];
        }
      });
      return patched;
    });
    return waitForCloudSave('students_data');
  };

  const allowedFinanceSubTabs = useMemo<SubTab[]>(() => {
    const all: SubTab[] = ['collect', 'siblings', 'dues', 'structures', 'expenses', 'salaries', 'online_pay'];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'finance', id)
    );
  }, [userRole, accessControl.permissions]);

  const pendingOnlinePayCount = useMemo(
    () => (financeData.onlinePaymentRequests || []).filter((r) => r.status === 'PENDING').length,
    [financeData.onlinePaymentRequests]
  );

  const [subTab, setSubTab] = useState<SubTab>(() => allowedFinanceSubTabs[0] || 'collect');
  useReportActiveSubTab('finance', subTab);

  React.useEffect(() => {
    if (allowedFinanceSubTabs.length > 0 && !allowedFinanceSubTabs.includes(subTab)) {
      setSubTab(allowedFinanceSubTabs[0]);
    }
  }, [allowedFinanceSubTabs, subTab]);

  React.useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (
        custom.detail?.tab === 'finance' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'finance', custom.detail.subTab)
      ) {
        setSubTab(custom.detail.subTab as SubTab);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [onlyDefaulters, setOnlyDefaulters] = useState(false);
  const [receiptOrientation, setReceiptOrientation] = useState<PrintOrientation>('PORTRAIT');
  const [receiptPerPage, setReceiptPerPage] = useState<PrintPerPage>(1);
  const [bulkDemandQueueOpen, setBulkDemandQueueOpen] = useState(false);
  const [bulkDemandPrintOpen, setBulkDemandPrintOpen] = useState(false);
  const [sentDemandIds, setSentDemandIds] = useState<Record<string, boolean>>({});

  // Ensure we always have the 5 core village categories (Nagora, Palwada, Badagara, Nogawa, Babarda) + any user-added ones
  const villageCategories: RouteFeeGroup[] = useMemo(() => {
    const existing = coreDirectory.routeFeeGroups || [];
    if (existing.length === 0) return DEFAULT_VILLAGE_CATEGORIES;
    const byName = new Map<string, RouteFeeGroup>();
    DEFAULT_VILLAGE_CATEGORIES.forEach((def) => byName.set(def.name.toLowerCase(), def));
    existing.forEach((g) => {
      const def = byName.get(g.name.toLowerCase());
      byName.set(g.name.toLowerCase(), {
        ...def,
        ...g,
        classFees: { ...(def?.classFees || {}), ...(g.classFees || {}) },
      });
    });
    return Array.from(byName.values());
  }, [coreDirectory.routeFeeGroups]);

  // Helper to get the Class-Wise Fee for a given Village Category & Class Name
  const getCategoryClassFee = (categoryNameOrId: string, className: string): {
    categoryName: string;
    categoryClassFee: number;
    extraTransportFee: number;
  } => {
    const cleanKey = (categoryNameOrId || 'Nagora').trim().toLowerCase();
    const matchedCat =
      villageCategories.find(
        (c) => c.name.toLowerCase() === cleanKey || c.id.toLowerCase() === cleanKey
      ) || villageCategories[0];

    const struct = financeData.feeStructures.find((s) => s.className === className);
    const matrixFee = matchedCat?.classFees?.[className];

    if (matrixFee !== undefined && matrixFee > 0) {
      return {
        categoryName: matchedCat.name,
        categoryClassFee: Number(matrixFee),
        extraTransportFee: 0,
      };
    }

    const baseClassFee = Number(struct?.totalAnnualFee || 6500);
    const routeExtra = Number(matchedCat?.monthlyFee || 0) * 10;
    return {
      categoryName: matchedCat?.name || 'Nagora',
      categoryClassFee: baseClassFee + routeExtra,
      extraTransportFee: 0,
    };
  };

  // ---------------- TAB 1: SINGLE STUDENT SMART FEE COUNTER & RECEIPT EDIT STATE ----------------
  const [collectCategoryFilter, setCollectCategoryFilter] = useState('ALL');
  const [collectClassFilter, setCollectClassFilter] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [editingReceiptId, setEditingReceiptId] = useState<string | null>(null);
  const [tuitionAmount, setTuitionAmount] = useState<string>('0');
  const [transportAmount, setTransportAmount] = useState<string>('0');
  const [previousDuesAmount, setPreviousDuesAmount] = useState<string>('0');
  const [previousDuesSession, setPreviousDuesSession] = useState<string>('2025-26');
  const [customReceiptNoInput, setCustomReceiptNoInput] = useState<string>('');
  const [otherAmount, setOtherAmount] = useState<string>('0');
  const [otherLabel, setOtherLabel] = useState<string>('Exam / Tie-Belt / ID / Misc');
  const [discountAmount, setDiscountAmount] = useState<string>('0');
  const [installmentLabel, setInstallmentLabel] = useState<string>('1st Installment');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'>('CASH');
  const [paymentDateInput, setPaymentDateInput] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [remarks, setRemarks] = useState('');

  // ---------------- TAB 2: SIBLINGS COMBINED FEE RECEIPT STATE ----------------
  const [selectedFamilyKey, setSelectedFamilyKey] = useState<string>('');
  const [manualSiblingIds, setManualSiblingIds] = useState<string[]>([]);
  const [siblingClassFilter, setSiblingClassFilter] = useState<string>('ALL');
  const [siblingAddStudentId, setSiblingAddStudentId] = useState<string>('');
  const [siblingLinkPhoneInput, setSiblingLinkPhoneInput] = useState<string>('');
  const [familyLumpSumInput, setFamilyLumpSumInput] = useState<string>('');
  const [siblingDrafts, setSiblingDrafts] = useState<
    Record<
      string,
      {
        tuitionAmount: number;
        transportAmount: number;
        previousDuesAmount: number;
        previousDuesSession?: string;
        otherAmount: number;
        discountAmount: number;
        paidNowAmount: number;
      }
    >
  >({});
  const [siblingPreviousDuesSession, setSiblingPreviousDuesSession] =
    useState<string>('2025-26');
  const [siblingPaymentDateInput, setSiblingPaymentDateInput] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [siblingCustomReceiptNo, setSiblingCustomReceiptNo] = useState<string>('');
  const [siblingPaymentMode, setSiblingPaymentMode] = useState<
    'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'
  >('CASH');
  const [siblingInstallmentLabel, setSiblingInstallmentLabel] =
    useState<string>('Combined Family Fee');
  const [siblingRemarks, setSiblingRemarks] = useState<string>('');

  // ---------------- TAB 4: VILLAGE CATEGORY × CLASS FEE MATRIX & ROUTES STATE ----------------
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  const [structClass, setStructClass] = useState(
    coreDirectory.classes[0]?.name || 'Class 1'
  );
  const [tuitionFee, setTuitionFee] = useState('');
  const [admissionFee, setAdmissionFee] = useState('');
  const [examFee, setExamFee] = useState('');
  const [annualFee, setAnnualFee] = useState('');
  const [computerFee, setComputerFee] = useState('');
  const [sportsFee, setSportsFee] = useState('');

  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [routeName, setRouteName] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [routeStops, setRouteStops] = useState('');
  const [routeMonthlyFee, setRouteMonthlyFee] = useState('');

  // ---------------- TAB 5: EXPENSE STATE (WITH EDIT/UPDATE) ----------------
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState('Infrastructure');
  const [expAmount, setExpAmount] = useState('');
  const [expPaidTo, setExpPaidTo] = useState('');
  const [expMode, setExpMode] = useState('CASH');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));

  // ---------------- TAB 6: SALARY STATE (WITH AUTO PER-DAY ABSENT DEDUCTION & EDIT/UPDATE) ----------------
  const [editingSalId, setEditingSalId] = useState<string | null>(null);
  const [salTeacherId, setSalTeacherId] = useState('');
  const [salMonth, setSalMonth] = useState(
    new Date().toLocaleString('en-US', { month: 'long' })
  );
  const [salYear, setSalYear] = useState(String(new Date().getFullYear()));
  const [salBasic, setSalBasic] = useState('');
  const [salBonus, setSalBonus] = useState('0');
  const [salBonusReason, setSalBonusReason] = useState('');
  const [salDeduction, setSalDeduction] = useState('0');
  const [salDeductionReason, setSalDeductionReason] = useState('');
  const [salAutoDeductAbsent, setSalAutoDeductAbsent] = useState(true);
  const [salDeductLeave, setSalDeductLeave] = useState(false);
  const [salAdjustPrevBalance, setSalAdjustPrevBalance] = useState(false);
  const [salPaidAmount, setSalPaidAmount] = useState('');
  const [salPaidManuallyEdited, setSalPaidManuallyEdited] = useState(false);
  const [salPaymentDate, setSalPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [salPaymentDescription, setSalPaymentDescription] = useState('');
  const [salMode, setSalMode] = useState('BANK_TRANSFER');
  const [salUtr, setSalUtr] = useState('');
  const [salCopiedField, setSalCopiedField] = useState<string | null>(null);
  const [salUnverifiedAck, setSalUnverifiedAck] = useState(false);
  const [salFilterStatus, setSalFilterStatus] = useState<'ALL' | 'DUE' | 'ADVANCE' | 'SETTLED'>('ALL');
  const [salRegisterSearch, setSalRegisterSearch] = useState('');

  const selectedSalaryTeacher = useMemo(
    () => coreDirectory.teachers.find((tc) => tc.id === salTeacherId) || null,
    [coreDirectory.teachers, salTeacherId]
  );

  const liveSalaryCalc = useMemo(() => {
    const fixed = Number(salBasic !== '' ? salBasic : selectedSalaryTeacher?.salary || 0);
    return calculateMonthlyStaffSalary({
      teacher: selectedSalaryTeacher,
      fixedSalary: fixed,
      month: salMonth,
      year: salYear,
      attendanceRecords: academicOps.teacherAttendance || [],
      autoDeductAbsent: salAutoDeductAbsent,
      deductLeave: salDeductLeave,
      extraDeduction: Number(salDeduction || 0),
      bonus: Number(salBonus || 0),
    });
  }, [
    selectedSalaryTeacher,
    salBasic,
    salMonth,
    salYear,
    academicOps.teacherAttendance,
    salAutoDeductAbsent,
    salDeductLeave,
    salDeduction,
    salBonus,
  ]);

  const selectedStaffPrevBalance = useMemo(
    () =>
      computeStaffRunningBalance({
        teacherId: selectedSalaryTeacher?.id || salTeacherId,
        teacherName: selectedSalaryTeacher?.name,
        salaries: financeData.salaries || [],
        excludeSalaryId: editingSalId,
      }),
    [selectedSalaryTeacher, salTeacherId, financeData.salaries, editingSalId]
  );

  const prevBalanceApplied = salAdjustPrevBalance
    ? selectedStaffPrevBalance.netBalance
    : 0;
  const effectiveTotalPayable = Math.max(
    0,
    Math.round(liveSalaryCalc.netPayable + prevBalanceApplied)
  );
  const effectivePaidAmount = salPaidManuallyEdited
    ? Math.max(0, Math.round(Number(salPaidAmount || 0)))
    : effectiveTotalPayable;
  const liveDueBalance = Math.max(0, effectiveTotalPayable - effectivePaidAmount);
  const liveAdvanceBalance = Math.max(0, effectivePaidAmount - effectiveTotalPayable);

  // Auto-detect if a Salary Slip already exists for the selected Staff + Month + Year (Same-Month Part-Payment Mode)
  const existingSameMonthSlip = useMemo(() => {
    if (editingSalId || !salTeacherId) return null;
    const targetNameNorm = (selectedSalaryTeacher?.name || '').trim().toLowerCase();
    const targetMonthNorm = (salMonth || '').trim().toLowerCase();
    const targetYear = String(salYear || '').trim();
    return (
      (financeData.salaries || []).find((s) => {
        const sameStaff =
          s.teacherId === salTeacherId ||
          (Boolean(targetNameNorm) &&
            (s.teacherName || '').trim().toLowerCase() === targetNameNorm);
        const sameMonth = (s.month || '').trim().toLowerCase() === targetMonthNorm;
        const sameYear = String(s.year || '').trim() === targetYear;
        return sameStaff && sameMonth && sameYear;
      }) || null
    );
  }, [editingSalId, salTeacherId, selectedSalaryTeacher, salMonth, salYear, financeData.salaries]);

  const sameMonthExistingSettlement = existingSameMonthSlip
    ? getSlipSettlement(existingSameMonthSlip)
    : null;
  const sameMonthExistingInstallments = existingSameMonthSlip
    ? getSalaryInstallments(existingSameMonthSlip)
    : [];
  const sameMonthPartPayAmount = existingSameMonthSlip
    ? salPaidManuallyEdited
      ? Math.max(0, Math.round(Number(salPaidAmount || 0)))
      : sameMonthExistingSettlement?.dueBalance || 0
    : 0;
  const sameMonthNewTotalPaid = existingSameMonthSlip
    ? (sameMonthExistingSettlement?.paid || 0) + sameMonthPartPayAmount
    : 0;
  const sameMonthNewDue = existingSameMonthSlip
    ? Math.max(0, (sameMonthExistingSettlement?.payable || 0) - sameMonthNewTotalPaid)
    : 0;
  const sameMonthNewAdvance = existingSameMonthSlip
    ? Math.max(0, sameMonthNewTotalPaid - (sameMonthExistingSettlement?.payable || 0))
    : 0;

  const staffPayrollLedgerSummary = useMemo(() => {
    let totalPaidAll = 0;
    const staffBalances: Array<{
      teacherId: string;
      teacherName: string;
      designation: string;
      dueBalance: number;
      advanceBalance: number;
      totalPaid: number;
      slipCount: number;
    }> = [];

    const seenIds = new Set<string>();
    for (const sal of financeData.salaries || []) {
      totalPaidAll += Math.max(0, Math.round(Number(sal.netPaid || 0)));
    }

    for (const tch of coreDirectory.teachers || []) {
      seenIds.add(tch.id);
      const bal = computeStaffRunningBalance({
        teacherId: tch.id,
        teacherName: tch.name,
        salaries: financeData.salaries || [],
      });
      if (bal.dueBalance > 0 || bal.advanceBalance > 0) {
        staffBalances.push({
          teacherId: tch.id,
          teacherName: tch.name,
          designation: tch.designation || 'Staff',
          dueBalance: bal.dueBalance,
          advanceBalance: bal.advanceBalance,
          totalPaid: bal.totalPaid,
          slipCount: bal.slipCount,
        });
      }
    }

    // Include any historical staff slips whose teacher record was removed
    const orphanNames = new Map<string, { id: string; name: string }>();
    for (const sal of financeData.salaries || []) {
      if (sal.teacherId && seenIds.has(sal.teacherId)) continue;
      const key = sal.teacherId || (sal.teacherName || '').trim().toLowerCase();
      if (!key || orphanNames.has(key)) continue;
      orphanNames.set(key, { id: sal.teacherId || '', name: sal.teacherName || 'Staff' });
    }
    orphanNames.forEach((info) => {
      const bal = computeStaffRunningBalance({
        teacherId: info.id,
        teacherName: info.name,
        salaries: financeData.salaries || [],
      });
      if (bal.dueBalance > 0 || bal.advanceBalance > 0) {
        staffBalances.push({
          teacherId: info.id,
          teacherName: info.name,
          designation: 'Former Staff',
          dueBalance: bal.dueBalance,
          advanceBalance: bal.advanceBalance,
          totalPaid: bal.totalPaid,
          slipCount: bal.slipCount,
        });
      }
    });

    const totalDueAll = staffBalances.reduce((sum, x) => sum + x.dueBalance, 0);
    const totalAdvanceAll = staffBalances.reduce((sum, x) => sum + x.advanceBalance, 0);

    return {
      totalPaidAll,
      totalDueAll,
      totalAdvanceAll,
      staffBalances: staffBalances.sort(
        (a, b) => b.dueBalance + b.advanceBalance - (a.dueBalance + a.advanceBalance)
      ),
    };
  }, [coreDirectory.teachers, financeData.salaries]);

  // ---------------- MASTER STUDENT FEE LEDGER COMPUTATION ----------------
  const studentLedgerMap = useMemo(() => {
    const map = new Map<
      string,
      {
        student: Student;
        villageCategory: string;
        classAnnualFee: number;
        annualTransportFee: number;
        lastDues: number;
        concessionDiscount: number;
        fixedDiscount: number;
        receiptDiscountsTotal: number;
        otherChargesBilled: number;
        grossAnnualPayable: number;
        netAnnualPayable: number;
        totalPaid: number;
        tuitionPaid: number;
        transportPaid: number;
        lastDuesPaid: number;
        pendingTuition: number;
        pendingTransport: number;
        pendingLastDues: number;
        pendingTotal: number;
      }
    >();

    studentsData.students.forEach((st) => {
      const assignedCatKey =
        st.villageCategory ||
        studentsData.studentRouteMap?.[st.id] ||
        st.busRouteId ||
        'Nagora';

      const { categoryName, categoryClassFee } = getCategoryClassFee(
        assignedCatKey,
        st.className
      );

      const customFee = studentsData.studentCustomFees?.[st.id];
      const classAnnualFee =
        customFee !== undefined && customFee > 0
          ? Number(customFee)
          : categoryClassFee;

      const annualTransportFee = 0; // Included in Village Category Class-Wise Fee (or can be added separately)
      const lastDues = Number(studentsData.studentPreviousDues?.[st.id] ?? 0);
      const concessionDiscount =
        st.isFeeConcession && st.concessionPercent > 0
          ? Math.round((classAnnualFee * Number(st.concessionPercent)) / 100)
          : 0;
      const fixedDiscount = Number(studentsData.studentDiscounts?.[st.id] ?? 0);

      const studentRecords = financeData.feeRecords.filter(
        (r) => r.studentId === st.id
      );
      const totalPaid = studentRecords.reduce(
        (acc, r) => acc + Number(r.amount || 0),
        0
      );
      const receiptDiscountsTotal = studentRecords.reduce(
        (acc, r) => acc + Number(r.discountAmount || 0),
        0
      );
      const otherChargesBilled = studentRecords.reduce(
        (acc, r) => acc + Number(r.otherAmount || 0),
        0
      );

      let tuitionPaid = 0;
      let transportPaid = 0;
      let lastDuesPaid = 0;
      studentRecords.forEach((r) => {
        if (
          r.tuitionAmount !== undefined ||
          r.transportAmount !== undefined ||
          r.previousDuesAmount !== undefined
        ) {
          tuitionPaid += Number(r.tuitionAmount || 0);
          transportPaid += Number(r.transportAmount || 0);
          lastDuesPaid += Number(r.previousDuesAmount || 0);
        } else {
          tuitionPaid += Number(r.amount || 0);
        }
      });

      const grossAnnualPayable =
        classAnnualFee + annualTransportFee + lastDues + otherChargesBilled;
      const totalDiscount =
        concessionDiscount + fixedDiscount + receiptDiscountsTotal;
      const netAnnualPayable = Math.max(0, grossAnnualPayable - totalDiscount);
      const pendingTotal = Math.max(0, netAnnualPayable - totalPaid);

      const netClassTarget = Math.max(
        0,
        classAnnualFee - concessionDiscount - fixedDiscount
      );
      const pendingTuition = Math.max(
        0,
        netClassTarget - tuitionPaid - transportPaid
      );
      const pendingTransport = 0;
      const pendingLastDues = Math.max(0, lastDues - lastDuesPaid);

      map.set(st.id, {
        student: st,
        villageCategory: categoryName,
        classAnnualFee,
        annualTransportFee,
        lastDues,
        concessionDiscount,
        fixedDiscount,
        receiptDiscountsTotal,
        otherChargesBilled,
        grossAnnualPayable,
        netAnnualPayable,
        totalPaid,
        tuitionPaid,
        transportPaid,
        lastDuesPaid,
        pendingTuition,
        pendingTransport,
        pendingLastDues,
        pendingTotal,
      });
    });

    return map;
  }, [
    studentsData.students,
    studentsData.studentCustomFees,
    studentsData.studentRouteMap,
    studentsData.studentPreviousDues,
    studentsData.studentDiscounts,
    financeData.feeStructures,
    financeData.feeRecords,
    villageCategories,
  ]);

  const allLedgerList = useMemo(
    () => Array.from(studentLedgerMap.values()),
    [studentLedgerMap]
  );

  // Overall Financial Summary Totals
  const totalFeesCollected = useMemo(
    () =>
      financeData.feeRecords.reduce((acc, r) => acc + Number(r.amount || 0), 0),
    [financeData.feeRecords]
  );
  const totalPendingDues = useMemo(
    () => allLedgerList.reduce((acc, item) => acc + item.pendingTotal, 0),
    [allLedgerList]
  );
  const totalLastYearArrears = useMemo(
    () => allLedgerList.reduce((acc, item) => acc + item.lastDues, 0),
    [allLedgerList]
  );
  const totalDiscountsGiven = useMemo(
    () =>
      allLedgerList.reduce(
        (acc, item) =>
          acc +
          item.concessionDiscount +
          item.fixedDiscount +
          item.receiptDiscountsTotal,
        0
      ),
    [allLedgerList]
  );
  const totalExpenses = useMemo(
    () =>
      financeData.expenses.reduce((acc, r) => acc + Number(r.amount || 0), 0),
    [financeData.expenses]
  );
  const totalSalaries = useMemo(
    () =>
      financeData.salaries.reduce((acc, r) => acc + Number(r.netPaid || 0), 0),
    [financeData.salaries]
  );

  // ---------------- HELPER: SELECT STUDENT FOR TAB 1 ----------------
  const handleSelectStudentForCollection = (studentId: string) => {
    setEditingReceiptId(null);
    setSelectedStudentId(studentId);
    setCustomReceiptNoInput('');
    const ledger = studentLedgerMap.get(studentId);
    if (!ledger) {
      setTuitionAmount('0');
      setTransportAmount('0');
      setPreviousDuesAmount('0');
      setOtherAmount('0');
      setDiscountAmount('0');
      return;
    }
    setTuitionAmount(String(ledger.pendingTuition));
    setTransportAmount('0');
    setPreviousDuesAmount(String(ledger.pendingLastDues));
    setPreviousDuesSession('2025-26');
    setOtherAmount('0');
    setDiscountAmount('0');
    setPaymentDateInput(new Date().toISOString().slice(0, 10));
  };

  // Load an existing Fee Receipt for Super Admin Edit / Update
  const handleEditFeeReceipt = (record: FeeRecord) => {
    setSubTab('collect');
    setEditingReceiptId(record.id);
    setSelectedStudentId(record.studentId);
    setCustomReceiptNoInput(record.receiptNo || '');
    setTuitionAmount(
      String(
        record.tuitionAmount !== undefined ? record.tuitionAmount : record.amount
      )
    );
    setTransportAmount(String(record.transportAmount || 0));
    setPreviousDuesAmount(String(record.previousDuesAmount || 0));
    setPreviousDuesSession(record.previousDuesSession || '2025-26');
    setOtherAmount(String(record.otherAmount || 0));
    setOtherLabel(record.otherLabel || 'Exam / Tie-Belt / ID / Misc');
    setDiscountAmount(String(record.discountAmount || 0));
    setInstallmentLabel(record.installmentLabel || record.feeType || '1st Installment');
    setPaymentMode(record.paymentMode || 'CASH');
    setPaymentDateInput(record.paymentDate || new Date().toISOString().slice(0, 10));
    setRemarks(record.remarks || '');
    showToast(`Editing Receipt ${record.receiptNo} — make changes and click Update Receipt`, 'info');
  };

  const handleDeleteFeeReceipt = async (receiptId: string, receiptNo: string) => {
    await saveFinanceData({
      ...financeData,
      feeRecords: financeData.feeRecords.filter((r) => r.id !== receiptId),
    });
    if (editingReceiptId === receiptId) {
      setEditingReceiptId(null);
    }
    showToast(`Receipt ${receiptNo} deleted`, 'info');
  };

  const selectedStudentLedger = selectedStudentId
    ? studentLedgerMap.get(selectedStudentId)
    : undefined;

  const existingEditingRecord = useMemo(
    () =>
      editingReceiptId
        ? financeData.feeRecords.find((r) => r.id === editingReceiptId)
        : undefined,
    [editingReceiptId, financeData.feeRecords]
  );

  // Compute exact remaining limits for the selected student (accounting for old receipt values if editing an existing receipt)
  const maxAllowedTuition = useMemo(() => {
    if (!selectedStudentLedger) return 0;
    const oldTuition = existingEditingRecord
      ? Number(
          existingEditingRecord.tuitionAmount !== undefined
            ? existingEditingRecord.tuitionAmount
            : existingEditingRecord.amount || 0
        ) + Number(existingEditingRecord.discountAmount || 0)
      : 0;
    return Math.max(0, selectedStudentLedger.pendingTuition + oldTuition);
  }, [selectedStudentLedger, existingEditingRecord]);

  const maxAllowedLastDues = useMemo(() => {
    if (!selectedStudentLedger) return 0;
    const oldLastDues = existingEditingRecord
      ? Number(existingEditingRecord.previousDuesAmount || 0)
      : 0;
    return Math.max(
      0,
      selectedStudentLedger.pendingLastDues + oldLastDues,
      Number(previousDuesAmount || 0)
    );
  }, [selectedStudentLedger, existingEditingRecord, previousDuesAmount]);

  const effectivePendingBeforeThisReceipt = useMemo(() => {
    if (!selectedStudentLedger) return 0;
    const oldNetAndDisc = existingEditingRecord
      ? Number(existingEditingRecord.amount || 0) +
        Number(existingEditingRecord.discountAmount || 0) -
        Number(existingEditingRecord.otherAmount || 0)
      : 0;
    return Math.max(0, selectedStudentLedger.pendingTotal + oldNetAndDisc);
  }, [selectedStudentLedger, existingEditingRecord]);

  // Any Last Session Dues entered on the counter beyond existing pendingLastDues is automatically added to the student's ledger
  const extraLastDuesAddedOnCounter = useMemo(() => {
    if (!selectedStudentLedger) return 0;
    const oldLastDues = existingEditingRecord
      ? Number(existingEditingRecord.previousDuesAmount || 0)
      : 0;
    const baselinePendingDues = selectedStudentLedger.pendingLastDues + oldLastDues;
    return Math.max(0, Number(previousDuesAmount || 0) - baselinePendingDues);
  }, [selectedStudentLedger, existingEditingRecord, previousDuesAmount]);

  const currentGrossAmount =
    Number(tuitionAmount || 0) +
    Number(transportAmount || 0) +
    Number(previousDuesAmount || 0) +
    Number(otherAmount || 0);
  const currentNetPayable = Math.max(
    0,
    currentGrossAmount - Number(discountAmount || 0)
  );
  const maxCollectibleTotal =
    effectivePendingBeforeThisReceipt +
    extraLastDuesAddedOnCounter +
    Number(otherAmount || 0) +
    Number(transportAmount || 0);

  const isOverCollectingTuition =
    selectedStudentLedger !== undefined &&
    Number(tuitionAmount || 0) > maxAllowedTuition;
  const isOverCollectingLastDues = false;
  const isOverCollectingTotal =
    selectedStudentLedger !== undefined &&
    currentGrossAmount > maxCollectibleTotal;
  const isAlreadyFullyPaid =
    selectedStudentLedger !== undefined &&
    !editingReceiptId &&
    selectedStudentLedger.pendingTotal <= 0 &&
    Number(previousDuesAmount || 0) <= 0 &&
    Number(otherAmount || 0) <= 0 &&
    Number(transportAmount || 0) <= 0;

  const currentBalanceAfter = selectedStudentLedger
    ? Math.max(
        0,
        effectivePendingBeforeThisReceipt +
          extraLastDuesAddedOnCounter +
          Number(otherAmount || 0) +
          Number(transportAmount || 0) -
          Number(discountAmount || 0) -
          currentNetPayable
      )
    : 0;

  // Detect any students who have been over-collected in the past (e.g. test duplicate receipts where totalPaid > netAnnualPayable)
  const overpaidLedgers = useMemo(
    () =>
      allLedgerList.filter(
        (l) => l.totalPaid > l.netAnnualPayable && l.netAnnualPayable > 0
      ),
    [allLedgerList]
  );

  // 1-Click Fix for Overpaid / Duplicate Test Receipts for a Student
  const handleFixOverpaidStudentReceipts = async (studentId: string) => {
    const ledger = studentLedgerMap.get(studentId);
    if (!ledger) return;
    // Get this student's receipts sorted chronologically (oldest first)
    const stuReceipts = financeData.feeRecords
      .filter((r) => r.studentId === studentId)
      .slice()
      .sort((a, b) => a.id.localeCompare(b.id));

    let runningPaid = 0;
    let runningDisc = 0;
    const baseTarget =
      ledger.classAnnualFee +
      ledger.annualTransportFee +
      ledger.lastDues -
      ledger.concessionDiscount -
      ledger.fixedDiscount;

    const idsToRemove = new Set<string>();
    const updatedRecordsMap = new Map<string, FeeRecord>();

    for (const r of stuReceipts) {
      const rOther = Number(r.otherAmount || 0);
      const rDisc = Number(r.discountAmount || 0);
      const rAmt = Number(r.amount || 0);
      const remainingBefore = Math.max(
        0,
        baseTarget - runningPaid - runningDisc + rOther
      );

      if (remainingBefore <= 0 && rOther <= 0) {
        // Student was already 100% paid before this duplicate receipt! Remove it.
        idsToRemove.add(r.id);
      } else if (rAmt + rDisc > remainingBefore) {
        // Cap this receipt to the exact remaining balance so totalPaid never exceeds payable
        const allowedNet = Math.max(0, remainingBefore - rDisc);
        const cappedTuition = Math.max(
          0,
          allowedNet +
            rDisc -
            Number(r.previousDuesAmount || 0) -
            Number(r.transportAmount || 0) -
            rOther
        );
        updatedRecordsMap.set(r.id, {
          ...r,
          tuitionAmount: cappedTuition,
          grossAmount:
            cappedTuition +
            Number(r.previousDuesAmount || 0) +
            Number(r.transportAmount || 0) +
            rOther,
          amount: allowedNet,
          balanceAfterPayment: 0,
          status: 'PAID',
        });
        runningPaid += allowedNet;
        runningDisc += rDisc;
      } else {
        runningPaid += rAmt;
        runningDisc += rDisc;
      }
    }

    const cleanedRecords = financeData.feeRecords
      .filter((r) => !idsToRemove.has(r.id))
      .map((r) => updatedRecordsMap.get(r.id) || r);

    await saveFinanceData({
      ...financeData,
      feeRecords: cleanedRecords,
    });

    if (selectedStudentId === studentId) {
      setTuitionAmount('0');
      setPreviousDuesAmount('0');
    }

    showToast(
      `सुधार पूर्ण: ${ledger.student.firstName} ${ledger.student.lastName} की अतिरिक्त/डुप्लीकेट रसीदें हटाकर हिसाब (₹${ledger.netAnnualPayable.toLocaleString('en-IN')}) सटीक कर दिया गया है!`,
      'success'
    );
  };

  // ---------------- SUBMIT OR UPDATE SINGLE STUDENT ITEMIZED FEE ----------------
  const handleCollectFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentLedger) {
      showToast('कृपया पहले छात्र चुनें (Please select a student first)', 'error');
      return;
    }

    // Strict Lock 1: Block new fee receipt when student's pending balance is already ₹0 (unless billing Last Session Dues or Other/Extra charges)
    if (isAlreadyFullyPaid) {
      showToast(
        `रोक लगाई गई: ${selectedStudentLedger.student.firstName} की पूरी फीस (₹${selectedStudentLedger.netAnnualPayable.toLocaleString('en-IN')}) पहले ही जमा हो चुकी है (बकाया ₹0)। नई रसीद नहीं काटी जा सकती!`,
        'error'
      );
      return;
    }

    if (currentNetPayable <= 0 && Number(discountAmount || 0) <= 0) {
      showToast('कृपया जमा करने के लिए वैध फीस राशि दर्ज करें (Enter valid fee amount)', 'error');
      return;
    }

    // Strict Lock 2: Block Class/Tuition Fee exceeding pending class fee
    if (Number(tuitionAmount || 0) > maxAllowedTuition) {
      showToast(
        `अधिक फीस त्रुटि: इस छात्र की शेष कक्षा फीस केवल ₹${maxAllowedTuition.toLocaleString('en-IN')} है। आप ₹${Number(tuitionAmount).toLocaleString('en-IN')} जमा नहीं कर सकते!`,
        'error'
      );
      return;
    }

    // Strict Lock 3: Block Gross or Net amount exceeding total pending payable
    if (currentGrossAmount > maxCollectibleTotal) {
      showToast(
        `ओवर-कलेक्शन रोक: कुल देय शेष राशि ₹${maxCollectibleTotal.toLocaleString('en-IN')} से अधिक (₹${currentGrossAmount.toLocaleString('en-IN')}) फीस जमा करने की अनुमति नहीं है!`,
        'error'
      );
      return;
    }

    if (savingFee) return;
    setSavingFee(true);
    try {
      const student = selectedStudentLedger.student;
      const existingRecord = existingEditingRecord;

      // If Last Session Dues entered on the counter exceeds the student's stored studentPreviousDues, auto-sync it into studentsData
      if (extraLastDuesAddedOnCounter > 0) {
        const updatedLastDuesTotal =
          selectedStudentLedger.lastDues + extraLastDuesAddedOnCounter;
        await saveStudentsData({
          ...studentsData,
          studentPreviousDues: {
            ...(studentsData.studentPreviousDues || {}),
            [student.id]: updatedLastDuesTotal,
          },
        });
      }

      const cleanCustomRcpt = customReceiptNoInput.trim();
      const receiptNo =
        cleanCustomRcpt ||
        (existingRecord
          ? existingRecord.receiptNo
          : `MMPS-${new Date().getFullYear()}-${String(
              financeData.feeRecords.length + 1001
            )}`);

      const duesSessionLabel = (previousDuesSession || '2025-26').trim();

      const activeHeads: string[] = [];
      if (Number(tuitionAmount || 0) > 0)
        activeHeads.push(
          `Class Fee (${selectedStudentLedger.villageCategory} - ${student.className})`
        );
      if (Number(transportAmount || 0) > 0)
        activeHeads.push(`Extra Bus Fee`);
      if (Number(previousDuesAmount || 0) > 0)
        activeHeads.push(`Old Session Dues (${duesSessionLabel})`);
      if (Number(otherAmount || 0) > 0)
        activeHeads.push(otherLabel || 'Other Fee');

      const newRecord: FeeRecord = {
        id: existingRecord ? existingRecord.id : `fee_${Date.now()}`,
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`.trim(),
        admissionNo: student.admissionNo,
        className: student.className,
        receiptNo,
        amount: currentNetPayable,
        feeType:
          activeHeads.length > 0
            ? activeHeads.join(' + ')
            : installmentLabel || 'School Fee',
        paymentMode,
        paymentDate: paymentDateInput || new Date().toISOString().slice(0, 10),
        academicYear: coreDirectory.settings.activeAcademicYear,
        status: currentBalanceAfter === 0 ? 'PAID' : 'PARTIAL',
        remarks: remarks.trim(),
        collectedBy: user?.email || 'Super Admin',
        tuitionAmount: Number(tuitionAmount || 0),
        transportAmount: Number(transportAmount || 0),
        previousDuesAmount: Number(previousDuesAmount || 0),
        previousDuesSession: duesSessionLabel,
        otherAmount: Number(otherAmount || 0),
        otherLabel: otherLabel.trim() || 'Other Charges',
        discountAmount: Number(discountAmount || 0),
        grossAmount: currentGrossAmount,
        balanceAfterPayment: currentBalanceAfter,
        routeName: selectedStudentLedger.villageCategory,
        installmentLabel,
      };

      const updatedList = existingRecord
        ? financeData.feeRecords.map((r) => (r.id === existingRecord.id ? newRecord : r))
        : [newRecord, ...financeData.feeRecords];

      const savedCloud = await saveFinanceData({
        ...financeData,
        feeRecords: updatedList,
      });

      const cloudNote = savedCloud
        ? ' · ✓ डेटाबेस में पक्का सेव'
        : ' · फोन/PC में सुरक्षित (नेटवर्क पर सिंक होगा)';
      showToast(
        existingRecord
          ? `Receipt ${receiptNo} updated${cloudNote}`
          : `Fee Receipt ${receiptNo} generated (₹${currentNetPayable.toLocaleString('en-IN')})${cloudNote}`,
        savedCloud ? 'success' : 'info'
      );
      if (!existingRecord) {
        handlePrintReceipt(newRecord, 'A4');
      }
      setEditingReceiptId(null);
      setSelectedStudentId('');
      setCustomReceiptNoInput('');
      setTuitionAmount('0');
      setTransportAmount('0');
      setPreviousDuesAmount('0');
      setOtherAmount('0');
      setDiscountAmount('0');
      setRemarks('');
    } finally {
      setSavingFee(false);
    }
  };

  // ---------------- INLINE UPDATE OF STUDENT VILLAGE CATEGORY, CLASS, LAST DUES & DISCOUNT ----------------
  const handleUpdateStudentVillageCategory = async (
    studentId: string,
    newVillageCategory: string
  ) => {
    const updatedStudents = studentsData.students.map((s) =>
      s.id === studentId
        ? { ...s, villageCategory: newVillageCategory, busRouteId: newVillageCategory }
        : s
    );
    await saveStudentsData({
      ...studentsData,
      students: updatedStudents,
      studentRouteMap: {
        ...(studentsData.studentRouteMap || {}),
        [studentId]: newVillageCategory,
      },
    });

    // If this student is currently selected in Tab 1, auto-refresh their REMAINING pending tuition amount
    const st = updatedStudents.find((s) => s.id === studentId);
    if (st && selectedStudentId === studentId) {
      const { categoryClassFee } = getCategoryClassFee(
        newVillageCategory,
        st.className
      );
      const alreadyPaidTuition = selectedStudentLedger
        ? selectedStudentLedger.tuitionPaid +
          selectedStudentLedger.transportPaid +
          selectedStudentLedger.concessionDiscount +
          selectedStudentLedger.fixedDiscount +
          selectedStudentLedger.receiptDiscountsTotal
        : 0;
      const newPendingTuition = Math.max(0, categoryClassFee - alreadyPaidTuition);
      setTuitionAmount(String(newPendingTuition));
    }
    showToast(
      `Student category updated to "${newVillageCategory}" & remaining fee auto-recalculated!`,
      'success'
    );
  };

  const handleUpdateStudentClassInFinance = async (
    studentId: string,
    newClassName: string
  ) => {
    const updatedStudents = studentsData.students.map((s) =>
      s.id === studentId ? { ...s, className: newClassName } : s
    );
    await saveStudentsData({
      ...studentsData,
      students: updatedStudents,
    });
    const st = updatedStudents.find((s) => s.id === studentId);
    if (st && selectedStudentId === studentId) {
      const cat =
        st.villageCategory ||
        studentsData.studentRouteMap?.[st.id] ||
        'Nagora';
      const { categoryClassFee } = getCategoryClassFee(cat, newClassName);
      const alreadyPaidTuition = selectedStudentLedger
        ? selectedStudentLedger.tuitionPaid +
          selectedStudentLedger.transportPaid +
          selectedStudentLedger.concessionDiscount +
          selectedStudentLedger.fixedDiscount +
          selectedStudentLedger.receiptDiscountsTotal
        : 0;
      const newPendingTuition = Math.max(0, categoryClassFee - alreadyPaidTuition);
      setTuitionAmount(String(newPendingTuition));
    }
    showToast(`Student class updated to ${newClassName} & remaining fee recalculated!`, 'success');
  };

  const handleUpdateStudentLastDues = async (studentId: string, duesVal: number) => {
    await saveStudentsData({
      ...studentsData,
      studentPreviousDues: {
        ...(studentsData.studentPreviousDues || {}),
        [studentId]: Math.max(0, duesVal),
      },
    });
    showToast('Last year pending dues updated', 'success');
  };

  const handleUpdateStudentFixedDiscount = async (
    studentId: string,
    discVal: number
  ) => {
    await saveStudentsData({
      ...studentsData,
      studentDiscounts: {
        ...(studentsData.studentDiscounts || {}),
        [studentId]: Math.max(0, discVal),
      },
    });
    showToast('Student custom discount updated', 'success');
  };

  const handleUpdateStudentCustomFee = async (
    studentId: string,
    customVal: number
  ) => {
    const nextCustom = { ...(studentsData.studentCustomFees || {}) };
    if (customVal > 0) {
      nextCustom[studentId] = customVal;
    } else {
      delete nextCustom[studentId];
    }
    await saveStudentsData({
      ...studentsData,
      studentCustomFees: nextCustom,
    });
    showToast(
      customVal > 0
        ? `Custom annual fee ₹${customVal} set for student`
        : 'Reset to standard village category class fee',
      'success'
    );
  };

  // ---------------- SIBLING / FAMILY GROUP DETECTION (STRICTLY MOBILE NO. OR MANUAL FAMILY GROUP ID — NEVER PARENTS NAME) ----------------
  const detectedFamilies = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        label: string;
        fatherName: string;
        phone: string;
        familyId: string;
        students: Student[];
      }
    >();

    studentsData.students.forEach((s) => {
      if (s.status === 'TC_ISSUED' || s.status === 'INACTIVE') return;
      const rawFam = (s.familyId || '').trim();
      const famId =
        rawFam.length >= 2 &&
        !['0', '-1', '-', 'na', 'n/a', 'none', 'null', 'undefined', 'no'].includes(
          rawFam.toLowerCase()
        )
          ? rawFam
          : '';
      const rawPhone = (s.guardianPhone || '').replace(/\D/g, '').slice(-10);
      const cleanPhone =
        rawPhone.length === 10 && /^[6-9]\d{9}$/.test(rawPhone) && !/^(\d)\1{9}$/.test(rawPhone)
          ? rawPhone
          : '';

      // Strict Rule requested by user: Match ONLY by Mobile No. (10 digits) or Manual Sibling Family Group ID — NEVER by Father/Mother Name
      let key = '';
      if (famId) {
        key = `FAM_${famId.toUpperCase()}`;
      } else if (cleanPhone) {
        key = `PH_${cleanPhone}`;
      }

      if (!key) return;
      const existing = groups.get(key);
      if (existing) {
        existing.students.push(s);
        if (!existing.phone && cleanPhone) existing.phone = cleanPhone;
        if (!existing.familyId && famId) existing.familyId = famId;
      } else {
        groups.set(key, {
          key,
          label: cleanPhone
            ? `📞 ${cleanPhone}${famId ? ` • Group: ${famId}` : ''}`
            : `Group: ${famId}`,
          fatherName: s.fatherName || 'Parent',
          phone: cleanPhone || s.guardianPhone || '',
          familyId: famId,
          students: [s],
        });
      }
    });

    return Array.from(groups.values()).filter((g) => g.students.length >= 2);
  }, [studentsData.students]);

  const handleSaveManualSiblingsPermanently = async () => {
    if (manualSiblingIds.length < 2) {
      showToast('कृपया स्थायी भाई-बहन ग्रुप बनाने के लिए कम से कम 2 छात्र चुनें', 'error');
      return;
    }
    const chosenStudents = studentsData.students.filter((s) =>
      manualSiblingIds.includes(s.id)
    );
    const existingFamId =
      chosenStudents.map((s) => (s.familyId || '').trim()).find((f) => f.length >= 2) ||
      `SIB-${Date.now().toString().slice(-5)}`;
    const cleanInputPhone = siblingLinkPhoneInput.replace(/\D/g, '').slice(-10);
    const sharedPhone =
      cleanInputPhone.length === 10
        ? cleanInputPhone
        : chosenStudents
            .map((s) => (s.guardianPhone || '').replace(/\D/g, '').slice(-10))
            .find((p) => p.length === 10) || '';

    const updatedStudents = studentsData.students.map((s) => {
      if (!manualSiblingIds.includes(s.id)) return s;
      return {
        ...s,
        familyId: existingFamId,
        guardianPhone: sharedPhone || s.guardianPhone,
      };
    });

    await saveStudentsData({
      ...studentsData,
      students: updatedStudents,
    });

    showToast(
      `✓ ${manualSiblingIds.length} भाई-बहन स्थायी रूप से जुड़ गए (Group: ${existingFamId}${sharedPhone ? ` • Mobile: ${sharedPhone}` : ''})!`,
      'success'
    );
  };

  const loadSiblingsIntoDraft = (studentsList: Student[]) => {
    const ids = studentsList.map((s) => s.id);
    setManualSiblingIds(ids);
    const nextDrafts: Record<
      string,
      {
        tuitionAmount: number;
        transportAmount: number;
        previousDuesAmount: number;
        otherAmount: number;
        discountAmount: number;
        paidNowAmount: number;
      }
    > = {};
    let totalDefaultPayable = 0;
    studentsList.forEach((s) => {
      const l = studentLedgerMap.get(s.id);
      const tuit = l ? l.pendingTuition : 0;
      const prev = l ? l.pendingLastDues : 0;
      const payNow = tuit + prev;
      totalDefaultPayable += payNow;
      nextDrafts[s.id] = {
        tuitionAmount: tuit,
        transportAmount: 0,
        previousDuesAmount: prev,
        otherAmount: 0,
        discountAmount: 0,
        paidNowAmount: payNow,
      };
    });
    setSiblingDrafts(nextDrafts);
    setFamilyLumpSumInput(String(totalDefaultPayable));
  };

  const handleSelectFamilyGroup = (key: string) => {
    setSelectedFamilyKey(key);
    const found = detectedFamilies.find((f) => f.key === key);
    if (found) {
      loadSiblingsIntoDraft(found.students);
    }
  };

  const handleAddManualSibling = () => {
    if (!siblingAddStudentId) return;
    if (manualSiblingIds.includes(siblingAddStudentId)) {
      showToast('Student already added in sibling list', 'info');
      return;
    }
    const st = studentsData.students.find((s) => s.id === siblingAddStudentId);
    if (!st) return;
    const l = studentLedgerMap.get(st.id);
    const tuit = l ? l.pendingTuition : 0;
    const prevDues = l ? l.pendingLastDues : 0;
    setManualSiblingIds((prev) => [...prev, st.id]);
    setSiblingDrafts((prev) => ({
      ...prev,
      [st.id]: {
        tuitionAmount: tuit,
        transportAmount: 0,
        previousDuesAmount: prevDues,
        otherAmount: 0,
        discountAmount: 0,
        paidNowAmount: tuit + prevDues,
      },
    }));
    setSiblingAddStudentId('');
  };

  const handleRemoveSiblingFromList = (id: string) => {
    setManualSiblingIds((prev) => prev.filter((item) => item !== id));
    setSiblingDrafts((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const updateSiblingDraftField = (
    studentId: string,
    field:
      | 'tuitionAmount'
      | 'transportAmount'
      | 'previousDuesAmount'
      | 'otherAmount'
      | 'discountAmount'
      | 'paidNowAmount',
    value: number
  ) => {
    const ledger = studentLedgerMap.get(studentId);
    let cleanVal = Math.max(0, value);
    if (ledger && field === 'tuitionAmount' && cleanVal > ledger.pendingTuition) {
      cleanVal = ledger.pendingTuition;
      showToast(
        `${ledger.student.firstName} की शेष कक्षा फीस केवल ₹${ledger.pendingTuition.toLocaleString('en-IN')} है (अधिकतम सीमा लागू)`,
        'error'
      );
    }

    setSiblingDrafts((prev) => {
      const existing = prev[studentId] || {
        tuitionAmount: 0,
        transportAmount: 0,
        previousDuesAmount: 0,
        otherAmount: 0,
        discountAmount: 0,
        paidNowAmount: 0,
      };
      const updated = {
        ...existing,
        [field]: cleanVal,
      };
      const grossPayable =
        Number(updated.tuitionAmount || 0) +
        Number(updated.transportAmount || 0) +
        Number(updated.previousDuesAmount || 0) +
        Number(updated.otherAmount || 0);
      const maxNetPayable = Math.max(
        0,
        grossPayable - Number(updated.discountAmount || 0)
      );

      if (field === 'paidNowAmount') {
        // Clamp paidNowAmount so parent cannot pay more than this student's net payable
        if (cleanVal > maxNetPayable) {
          updated.paidNowAmount = maxNetPayable;
          showToast(
            `${ledger?.student.firstName || 'छात्र'} की कुल देय राशि (छूट के बाद) केवल ₹${maxNetPayable.toLocaleString('en-IN')} है!`,
            'error'
          );
        }
      } else {
        // When changing fee or discount, if paidNowAmount was exceeding maxNetPayable (or equal to previous net payable), sync it
        const oldGross =
          Number(existing.tuitionAmount || 0) +
          Number(existing.transportAmount || 0) +
          Number(existing.previousDuesAmount || 0) +
          Number(existing.otherAmount || 0);
        const oldMaxNet = Math.max(0, oldGross - Number(existing.discountAmount || 0));
        if (existing.paidNowAmount === oldMaxNet || updated.paidNowAmount > maxNetPayable) {
          updated.paidNowAmount = maxNetPayable;
        }
      }

      return {
        ...prev,
        [studentId]: updated,
      };
    });
  };

  // Auto-distribute a family lump-sum amount across all selected siblings
  const handleDistributeFamilyLumpSum = (customLumpSum?: number) => {
    const rawAmount =
      customLumpSum !== undefined ? customLumpSum : Number(familyLumpSumInput || 0);
    let remainingToAllocate = Math.max(0, rawAmount);

    setSiblingDrafts((prev) => {
      const next = { ...prev };
      manualSiblingIds.forEach((id) => {
        const d = next[id];
        if (!d) return;
        const gross =
          Number(d.tuitionAmount || 0) +
          Number(d.transportAmount || 0) +
          Number(d.previousDuesAmount || 0) +
          Number(d.otherAmount || 0);
        const netPayable = Math.max(0, gross - Number(d.discountAmount || 0));
        const allocateHere = Math.min(netPayable, remainingToAllocate);
        remainingToAllocate -= allocateHere;
        next[id] = {
          ...d,
          paidNowAmount: allocateHere,
        };
      });
      return next;
    });
  };

  const activeSiblingItems: SiblingFeeItem[] = useMemo(() => {
    return manualSiblingIds
      .map((id) => {
        const l = studentLedgerMap.get(id);
        if (!l) return null;
        const d = siblingDrafts[id] || {
          tuitionAmount: 0,
          transportAmount: 0,
          previousDuesAmount: 0,
          otherAmount: 0,
          discountAmount: 0,
          paidNowAmount: 0,
        };
        const gross =
          Number(d.tuitionAmount || 0) +
          Number(d.transportAmount || 0) +
          Number(d.previousDuesAmount || 0) +
          Number(d.otherAmount || 0);
        const totalPayableAfterDisc = Math.max(
          0,
          gross - Number(d.discountAmount || 0)
        );
        const paidNow = Math.min(
          totalPayableAfterDisc,
          Math.max(0, Number(d.paidNowAmount ?? totalPayableAfterDisc))
        );
        const extraLastDues = Math.max(
          0,
          Number(d.previousDuesAmount || 0) - l.pendingLastDues
        );
        const balAfter = Math.max(
          0,
          l.pendingTotal +
            extraLastDues +
            Number(d.otherAmount || 0) -
            Number(d.discountAmount || 0) -
            paidNow
        );
        return {
          studentId: l.student.id,
          studentName: `${l.student.firstName} ${l.student.lastName}`.trim(),
          admissionNo: l.student.admissionNo,
          className: l.student.className,
          routeName: l.villageCategory,
          tuitionAmount: Number(d.tuitionAmount || 0),
          transportAmount: Number(d.transportAmount || 0),
          previousDuesAmount: Number(d.previousDuesAmount || 0),
          previousDuesSession: siblingPreviousDuesSession || '2025-26',
          otherAmount: Number(d.otherAmount || 0),
          discountAmount: Number(d.discountAmount || 0),
          totalPayableBeforePayment: totalPayableAfterDisc,
          paidNowAmount: paidNow,
          netAmount: paidNow,
          balanceAfterPayment: balAfter,
        };
      })
      .filter(Boolean) as SiblingFeeItem[];
  }, [manualSiblingIds, siblingDrafts, studentLedgerMap, siblingPreviousDuesSession]);

  const siblingGrandTotalPayable = useMemo(
    () =>
      activeSiblingItems.reduce(
        (acc, item) => acc + (item.totalPayableBeforePayment ?? item.netAmount),
        0
      ),
    [activeSiblingItems]
  );
  const siblingGrandTotalNet = useMemo(
    () => activeSiblingItems.reduce((acc, item) => acc + item.netAmount, 0),
    [activeSiblingItems]
  );
  const siblingGrandTotalBalanceNext = useMemo(
    () =>
      activeSiblingItems.reduce(
        (acc, item) => acc + Number(item.balanceAfterPayment || 0),
        0
      ),
    [activeSiblingItems]
  );
  const siblingGrandTotalDiscount = useMemo(
    () => activeSiblingItems.reduce((acc, item) => acc + item.discountAmount, 0),
    [activeSiblingItems]
  );

  const handleCollectCombinedSiblingFees = async () => {
    if (activeSiblingItems.length < 2) {
      showToast(
        'कृपया संयुक्त रसीद के लिए कम से कम 2 भाई-बहन चुनें (Select at least 2 siblings)',
        'error'
      );
      return;
    }
    if (siblingGrandTotalNet <= 0 && siblingGrandTotalDiscount <= 0) {
      showToast(
        'आज जमा करने की कुल राशि (Paid Now) ₹0 से अधिक होनी चाहिए!',
        'error'
      );
      return;
    }

    // Validate each sibling does not exceed their pending balance (accounting for any Last Session Dues added inline)
    const nextPrevDuesMap = { ...(studentsData.studentPreviousDues || {}) };
    let prevDuesChanged = false;

    for (const item of activeSiblingItems) {
      const l = studentLedgerMap.get(item.studentId);
      if (!l) continue;
      const extraLastDues = Math.max(0, item.previousDuesAmount - l.pendingLastDues);
      if (extraLastDues > 0) {
        nextPrevDuesMap[item.studentId] = l.lastDues + extraLastDues;
        prevDuesChanged = true;
      }
      const maxForSibling =
        l.pendingTotal + extraLastDues + item.otherAmount + item.transportAmount;
      if (item.netAmount + item.discountAmount > maxForSibling) {
        showToast(
          `ओवर-कलेक्शन रोक: ${item.studentName} की कुल बकाया फीस ₹${maxForSibling} से अधिक जमा नहीं की जा सकती!`,
          'error'
        );
        return;
      }
    }

    if (prevDuesChanged) {
      await saveStudentsData({
        ...studentsData,
        studentPreviousDues: nextPrevDuesMap,
      });
    }

    const familyReceiptBase =
      siblingCustomReceiptNo.trim() ||
      `FAM-${new Date().getFullYear()}-${String(
        financeData.feeRecords.length + 1001
      )}`;
    const siblingGroupId = `sibgrp_${Date.now()}`;
    const paymentDate =
      siblingPaymentDateInput || new Date().toISOString().slice(0, 10);
    const duesSessionLabel = (siblingPreviousDuesSession || '2025-26').trim();

    const createdRecords: FeeRecord[] = activeSiblingItems.map((item, idx) => {
      // Allocate the actual paidNowAmount + discountAmount across previousDues -> other -> transport -> tuition
      let creditPool = item.netAmount + item.discountAmount;
      const allocPrevDues = Math.min(item.previousDuesAmount, creditPool);
      creditPool = Math.max(0, creditPool - allocPrevDues);

      const allocOther = Math.min(item.otherAmount, creditPool);
      creditPool = Math.max(0, creditPool - allocOther);

      const allocTransport = Math.min(item.transportAmount, creditPool);
      creditPool = Math.max(0, creditPool - allocTransport);

      const allocTuition = creditPool;

      const gross =
        item.tuitionAmount +
        item.transportAmount +
        item.previousDuesAmount +
        item.otherAmount;
      return {
        id: `fee_${Date.now()}_${idx}`,
        studentId: item.studentId,
        studentName: item.studentName,
        admissionNo: item.admissionNo,
        className: item.className,
        receiptNo:
          idx === 0 ? familyReceiptBase : `${familyReceiptBase}-${idx + 1}`,
        amount: item.netAmount,
        feeType: `Sibling Combined (${siblingInstallmentLabel})`,
        paymentMode: siblingPaymentMode,
        paymentDate,
        academicYear: coreDirectory.settings.activeAcademicYear,
        status: (item.balanceAfterPayment || 0) === 0 ? 'PAID' : 'PARTIAL',
        remarks:
          siblingRemarks.trim() ||
          `Combined Family Receipt (${activeSiblingItems.length} Siblings • Paid: ₹${item.netAmount}, Next Bal: ₹${item.balanceAfterPayment || 0})`,
        collectedBy: user?.email || 'Super Admin',
        tuitionAmount: allocTuition,
        transportAmount: allocTransport,
        previousDuesAmount: allocPrevDues,
        previousDuesSession: duesSessionLabel,
        otherAmount: allocOther,
        otherLabel: 'Other Charges',
        discountAmount: item.discountAmount,
        grossAmount: gross,
        balanceAfterPayment: item.balanceAfterPayment,
        routeName: item.routeName,
        installmentLabel: siblingInstallmentLabel,
        isSiblingCombined: true,
        siblingGroupId,
        siblingItems: activeSiblingItems,
      };
    });

    await saveFinanceData({
      ...financeData,
      feeRecords: [...createdRecords, ...financeData.feeRecords],
    });

    setSiblingCustomReceiptNo('');
    showToast(
      `संयुक्त रसीद ${familyReceiptBase} जारी! आज जमा: ₹${siblingGrandTotalNet.toLocaleString('en-IN')} • अगली रसीद हेतु शेष बकाया: ₹${siblingGrandTotalBalanceNext.toLocaleString('en-IN')}`,
      'success'
    );
    handlePrintCombinedSiblingReceipt(createdRecords[0], 'A4');
  };

  // ---------------- PRINT SINGLE / ITEMIZED RECEIPT (A4 & 80mm THERMAL) ----------------
  const handlePrintReceipt = (
    record: FeeRecord,
    format: 'A4' | 'THERMAL' = 'A4'
  ) => {
    if (
      record.isSiblingCombined &&
      record.siblingItems &&
      record.siblingItems.length > 1
    ) {
      handlePrintCombinedSiblingReceipt(record, format);
      return;
    }

    const s = coreDirectory.settings;
    const docLogo = resolveDocumentLogo(s, mediaCache);
    const schoolTitleEn = (s.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL').toUpperCase();
    const student = studentsData.students.find(
      (st) => st.id === record.studentId
    );
    const ledger = studentLedgerMap.get(record.studentId);

    const tuitionVal =
      record.tuitionAmount !== undefined ? record.tuitionAmount : record.amount;
    const transportVal = record.transportAmount || 0;
    const prevDuesVal = record.previousDuesAmount || 0;
    const prevDuesSessionName = record.previousDuesSession || '2025-26';
    const otherVal = record.otherAmount || 0;
    const discVal = record.discountAmount || 0;
    const grossVal =
      record.grossAmount || tuitionVal + transportVal + prevDuesVal + otherVal;
    const balAfter =
      record.balanceAfterPayment !== undefined
        ? record.balanceAfterPayment
        : ledger
        ? ledger.pendingTotal
        : 0;
    const catName =
      record.routeName || ledger?.villageCategory || student?.villageCategory || 'Nagora';

    const escapeReceiptHtml = (val: string) =>
      val
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const safeRemarksHtml = record.remarks?.trim() ? escapeReceiptHtml(record.remarks.trim()) : '';

    if (format === 'THERMAL') {
      const html = `
        <div style="position: relative; overflow: hidden; width: 76mm; margin: 0 auto; font-family: monospace; font-size: 11px; border: 1px dashed #000; padding: 8px; background: #fff;">
          <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 10; mix-blend-mode: multiply;">
            <img src="${docLogo}" alt="" style="width: 44mm; height: 44mm; object-fit: contain; border-radius: 50%; opacity: 0.08; mix-blend-mode: multiply;" />
          </div>
          <div style="position: relative; z-index: 1;">
          <div style="text-align: center; border-bottom: 1px dashed #000; padding-bottom: 6px; margin-bottom: 6px;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 4px;">
              <img src="${docLogo}" alt="Logo" style="width: 14mm; height: 14mm; object-fit: contain; border-radius: 50%; border: 1.5px solid #D97706; background: #fff; padding: 1px; flex-shrink: 0;" />
              <img src="${DEFAULT_SCHOOL_CREST}" alt="${schoolTitleEn}" style="width: 58mm; max-width: 100%; height: 18mm; object-fit: fill; display: block;" />
            </div>
            <div style="font-size: 9.5px;">Ph: ${s.phone} | U-DISE: ${s.uDiseCode}</div>
            <div style="font-weight: bold; margin-top: 4px; background: #0B1D51; color: #fff; padding: 2px;">FEE RECEIPT (${record.academicYear})</div>
          </div>
          <div style="display:flex; justify-content:space-between;"><span>Rcpt: <b>${record.receiptNo}</b></span><span>${formatDateDMY(record.paymentDate)}</span></div>
          <div>Student: <b>${record.studentName}</b></div>
          <div>Father: ${student?.fatherName || '-'}</div>
          <div style="display:flex; justify-content:space-between;"><span>Class: <b>${record.className}</b></span><span>Adm: ${record.admissionNo}</span></div>
          <div>Category/Village: <b>${catName}</b></div>
          <div style="border-top: 1px dashed #000; border-bottom: 1px dashed #000; margin: 6px 0; padding: 4px 0;">
            <div style="display:flex; justify-content:space-between;"><span>Class Fee (${catName}):</span><span>Rs.${tuitionVal}</span></div>
            ${transportVal > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Extra Bus Fee:</span><span>Rs.${transportVal}</span></div>` : ''}
            ${prevDuesVal > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Old Session Dues (${prevDuesSessionName}):</span><span>Rs.${prevDuesVal}</span></div>` : ''}
            ${otherVal > 0 ? `<div style="display:flex; justify-content:space-between;"><span>${record.otherLabel || 'Other Fee'}:</span><span>Rs.${otherVal}</span></div>` : ''}
            ${discVal > 0 ? `<div style="display:flex; justify-content:space-between; color:#D90429;"><span>Less Discount:</span><span>-Rs.${discVal}</span></div>` : ''}
            <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:13px; border-top:1px solid #000; margin-top:4px; padding-top:3px;">
              <span>NET PAID (${record.paymentMode}):</span><span>Rs.${record.amount}</span>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:10px; margin-top:2px;">
              <span>Remaining Balance:</span><span>Rs.${balAfter}</span>
            </div>
          </div>
          <div style="text-align: center; font-size: 9px; margin-top: 8px;">
            Collected By: ${record.collectedBy}<br/>Thank You! ${s.schoolName}
          </div>
          ${safeRemarksHtml ? `<div style="margin-top: 6px; padding-top: 5px; border-top: 1px dashed #000; font-size: 9.5px; white-space: pre-wrap; word-break: break-word;"><b>Note / हिसाब विवरण:</b>\n${safeRemarksHtml}</div>` : ''}
          </div>
        </div>
      `;
      printHtmlDocument(`Thermal Receipt ${record.receiptNo}`, html);
      return;
    }

    const html = `
      <div style="position: relative; border: 3px solid #0B1D51; box-shadow: inset 0 0 0 3px #FFFDF7, inset 0 0 0 5px #D97706; background: linear-gradient(135deg, #F0F6FF 0%, #FFFDF7 52%, #EFF6FF 100%); padding: 20px; border-radius: 16px; max-width: 780px; margin: 0 auto; font-family: 'Inter', sans-serif; overflow: hidden;">
        <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 10; mix-blend-mode: multiply;">
          <img src="${docLogo}" alt="" style="width: 280px; height: 280px; object-fit: contain; border-radius: 50%; opacity: 0.08; mix-blend-mode: multiply;" />
        </div>
        <div style="position: relative; z-index: 1;">
        <div style="height: 6px; background: linear-gradient(90deg, #D90429, #F59E0B, #0018A8); border-radius: 99px; margin-bottom: 12px;"></div>
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: rgba(255,255,255,0.96); border: 2px solid #F59E0B; border-radius: 14px; padding: 10px 16px; margin-bottom: 10px;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 14px; width: 100%;">
            <img src="${docLogo}" alt="School Crest" style="width: 78px; height: 78px; object-fit: contain; border-radius: 50%; border: 2.5px solid #D97706; background: #fff; padding: 2px; flex-shrink: 0;" />
            <img src="${DEFAULT_SCHOOL_CREST}" alt="${schoolTitleEn}" style="height: 88px; width: 84%; max-width: 640px; object-fit: fill; display: block;" />
          </div>
          <div style="font-size: 11px; color: #1E293B; font-weight: 700;">Phone: ${s.phone} • U-DISE: ${s.uDiseCode}</div>
          <div style="display: inline-block; background: linear-gradient(90deg, #0B1D51, #0018A8, #D90429); color: #fff; border: 1.5px solid #FCD34D; padding: 4px 20px; border-radius: 8px; font-size: 11.5px; font-weight: 900; letter-spacing: 0.6px;">
            OFFICIAL ITEMIZED FEE RECEIPT · आधिकारिक शुल्क रसीद (${record.academicYear})
          </div>
        </div>

        <table style="width: 100%; font-size: 12px; margin-bottom: 14px; border-collapse: collapse; background: transparent;">
          <tr>
            <td style="padding: 6px 10px; border: 1px solid #93C5FD;"><strong>Receipt No (रसीद क्र.):</strong> <span style="color:#D90429; font-weight:900;">${record.receiptNo}</span></td>
            <td style="padding: 6px 10px; border: 1px solid #93C5FD;"><strong>Date / दिनांक:</strong> <b>${formatDateDMY(record.paymentDate)}</b></td>
            <td style="padding: 6px 10px; border: 1px solid #93C5FD;"><strong>Payment Mode:</strong> <b style="color:#0018A8;">${record.paymentMode}</b></td>
          </tr>
          <tr>
            <td style="padding: 6px 10px; border: 1px solid #93C5FD;"><strong>Student Name:</strong> <b style="color:#0B1D51;">${record.studentName}</b></td>
            <td style="padding: 6px 10px; border: 1px solid #93C5FD;"><strong>Admission No:</strong> <b>${record.admissionNo}</b></td>
            <td style="padding: 6px 10px; border: 1px solid #93C5FD;"><strong>Class / कक्षा:</strong> <b style="color:#D90429;">${record.className}</b></td>
          </tr>
          <tr>
            <td style="padding: 6px 10px; border: 1px solid #93C5FD;"><strong>Father's Name:</strong> ${student?.fatherName || '-'}</td>
            <td style="padding: 6px 10px; border: 1px solid #93C5FD;"><strong>Village Category:</strong> <span style="color:#0018A8; font-weight:800;">${catName}</span></td>
            <td style="padding: 6px 10px; border: 1px solid #93C5FD;"><strong>Installment:</strong> ${record.installmentLabel || record.feeType}</td>
          </tr>
        </table>

        <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 14px; background: transparent;">
          <thead>
            <tr style="background: linear-gradient(90deg, #0B1D51, #0018A8); color: #fff;">
              <th style="padding: 8px; text-align: left; border: 1px solid #0B1D51;">S.No</th>
              <th style="padding: 8px; text-align: left; border: 1px solid #0B1D51;">Fee Head / शुल्क विवरण</th>
              <th style="padding: 8px; text-align: right; border: 1px solid #0B1D51;">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1;">1</td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1;"><strong>Class &amp; Category Fee</strong> (${record.className} • Village Category: <strong>${catName}</strong> • Session ${record.academicYear})</td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700;">₹${tuitionVal.toLocaleString('en-IN')}</td>
            </tr>
            ${
              transportVal > 0
                ? `<tr>
                    <td style="padding: 7px 8px; border: 1px solid #cbd5e1;">2</td>
                    <td style="padding: 7px 8px; border: 1px solid #cbd5e1;"><strong>Additional Transport / Bus Charge</strong></td>
                    <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700;">₹${transportVal.toLocaleString('en-IN')}</td>
                  </tr>`
                : ''
            }
            <tr>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1;">${transportVal > 0 ? 3 : 2}</td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1;"><strong>Last Session Dues / पिछला सत्र बकाया (Old Session: <span style="color:#D90429;">${prevDuesSessionName}</span>)</strong></td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700;">₹${prevDuesVal.toLocaleString('en-IN')}</td>
            </tr>
            <tr>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1;">${transportVal > 0 ? 4 : 3}</td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1;"><strong>Other / Misc Charges</strong> (${record.otherLabel || 'Exam / ID / Tie-Belt / Fine'})</td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700;">₹${otherVal.toLocaleString('en-IN')}</td>
            </tr>
            <tr style="background: #EFF6FF;">
              <td colspan="2" style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: right; font-weight: 800; color: #0B1D51;">Gross Total / कुल योग:</td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: right; font-weight: 900; color: #0B1D51;">₹${grossVal.toLocaleString('en-IN')}</td>
            </tr>
            ${
              discVal > 0
                ? `<tr style="background: #fff1f2; color: #be123c;">
                    <td colspan="2" style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700;">Less: Special Discount / Concession (छूट):</td>
                    <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: right; font-weight: 800;">- ₹${discVal.toLocaleString('en-IN')}</td>
                  </tr>`
                : ''
            }
            <tr style="background: #D1FAE5; font-size: 14px;">
              <td colspan="2" style="padding: 9px 8px; border: 1px solid #6EE7B7; text-align: right; font-weight: 900; color: #065f46;">NET AMOUNT PAID / कुल जमा राशि:</td>
              <td style="padding: 9px 8px; border: 1px solid #6EE7B7; text-align: right; font-weight: 900; color: #065f46;">₹${record.amount.toLocaleString('en-IN')}</td>
            </tr>
            <tr style="background: #FEF3C7;">
              <td colspan="2" style="padding: 6px 8px; border: 1px solid #FCD34D; text-align: right; font-weight: 800; color: #92400e;">Remaining Pending Balance / शेष बकाया राशि:</td>
              <td style="padding: 6px 8px; border: 1px solid #FCD34D; text-align: right; font-weight: 900; color: #b45309;">₹${balAfter.toLocaleString('en-IN')}</td>
            </tr>
          </tbody>
        </table>

        <div style="display: flex; align-items: flex-end; justify-content: space-between; margin-top: 18px; font-size: 11px; color: #1E293B;">
          <div><strong>Collected By:</strong> ${record.collectedBy}<br/><span style="color:#64748b;">Computer Generated Official School Fee Receipt</span></div>
          <div style="text-align: center;">
            ${s.principalSealPath ? `<img src="${s.principalSealPath}" alt="Seal" style="height: 52px; width: auto; object-fit: contain;" />` : ''}
          </div>
          <div style="text-align: right;">
            ${s.principalSignaturePath ? `<img src="${s.principalSignaturePath}" alt="Sign" style="height: 38px; width: auto; object-fit: contain; display: inline-block; margin-bottom: 2px;" />` : '<div style="height: 28px;"></div>'}
            <div style="border-top: 2px solid #0B1D51; padding-top: 4px; font-weight: 900; color: #0B1D51;">Cashier / Principal Signature &amp; Seal</div>
            <span>${s.schoolName}</span>
          </div>
        </div>

        ${
          safeRemarksHtml
            ? `<div style="margin-top: 14px; padding: 9px 12px; border-radius: 10px; border: 1.5px dashed #0B1D51; background: rgba(255, 251, 235, 0.92); color: #0F172A; font-size: 11.5px; line-height: 1.5;">
                <div style="font-weight: 900; color: #0B1D51; margin-bottom: 3px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.3px;">📝 भुगतान विवरण / अभिभावक हिसाब नोट (Payment Note &amp; Description):</div>
                <div style="white-space: pre-wrap; word-break: break-word; font-weight: 600;">${safeRemarksHtml}</div>
              </div>`
            : ''
        }
        </div>
      </div>
    `;
    printHtmlDocument(`Fee Receipt ${record.receiptNo}`, html, {
      orientation: receiptOrientation,
      perPage: receiptPerPage,
      duplicateSingle: true,
    });
  };

  // ---------------- PRINT COMBINED SIBLING / FAMILY FEE RECEIPT ----------------
  const handlePrintCombinedSiblingReceipt = (
    record: FeeRecord,
    format: 'A4' | 'THERMAL' = 'A4'
  ) => {
    const s = coreDirectory.settings;
    const docLogo = resolveDocumentLogo(s, mediaCache);
    const schoolTitleEn = (s.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL').toUpperCase();
    const prevDuesSessionName = record.previousDuesSession || '2025-26';
    const items = record.siblingItems || [];
    const firstStudent = studentsData.students.find(
      (st) => st.id === record.studentId
    );
    const totalTuition = items.reduce((a, b) => a + b.tuitionAmount, 0);
    const totalPrevDues = items.reduce((a, b) => a + b.previousDuesAmount, 0);
    const totalOther = items.reduce((a, b) => a + b.otherAmount, 0);
    const totalDisc = items.reduce((a, b) => a + b.discountAmount, 0);
    const grandNet = items.reduce((a, b) => a + b.netAmount, 0);
    const grandBal = items.reduce(
      (a, b) => a + Number(b.balanceAfterPayment || 0),
      0
    );

    const totalPayableAfterDisc = items.reduce(
      (a, b) =>
        a +
        (b.totalPayableBeforePayment ??
          Math.max(
            0,
            b.tuitionAmount +
              b.previousDuesAmount +
              b.otherAmount -
              b.discountAmount
          )),
      0
    );

    const escapeReceiptHtml = (val: string) =>
      val
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const safeFamilyRemarksHtml = record.remarks?.trim()
      ? escapeReceiptHtml(record.remarks.trim())
      : '';

    if (format === 'THERMAL') {
      const rowsHtml = items
        .map(
          (it, i) => `
          <div style="border-bottom: 1px dotted #999; padding: 3px 0;">
            <div><b>${i + 1}. ${it.studentName}</b> (${it.className})</div>
            <div style="font-size:10px;">Payable: Rs.${it.totalPayableBeforePayment ?? it.netAmount} | Paid Now: <b>Rs.${it.netAmount}</b> | Next Bal: <b>Rs.${it.balanceAfterPayment || 0}</b></div>
          </div>`
        )
        .join('');
      const html = `
        <div style="position: relative; overflow: hidden; width: 76mm; margin: 0 auto; font-family: monospace; font-size: 11px; border: 1px dashed #000; padding: 8px; background: #fff;">
          <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 10; mix-blend-mode: multiply;">
            <img src="${docLogo}" alt="" style="width: 44mm; height: 44mm; object-fit: contain; border-radius: 50%; opacity: 0.08; mix-blend-mode: multiply;" />
          </div>
          <div style="position: relative; z-index: 1;">
          <div style="text-align: center; border-bottom: 1px dashed #000; padding-bottom: 6px; margin-bottom: 6px;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 4px;">
              <img src="${docLogo}" alt="Logo" style="width: 14mm; height: 14mm; object-fit: contain; border-radius: 50%; border: 1.5px solid #D97706; background: #fff; padding: 1px; flex-shrink: 0;" />
              <img src="${DEFAULT_SCHOOL_CREST}" alt="${schoolTitleEn}" style="width: 58mm; max-width: 100%; height: 18mm; object-fit: fill; display: block;" />
            </div>
            <div style="font-weight: bold; margin-top: 3px; background: #0B1D51; color: #fff; padding: 2px;">SIBLING COMBINED RECEIPT</div>
          </div>
          <div style="display:flex; justify-content:space-between;"><span>Rcpt: <b>${record.receiptNo}</b></span><span>${formatDateDMY(record.paymentDate)}</span></div>
          <div>Father: <b>${firstStudent?.fatherName || 'Parent'}</b> (${firstStudent?.guardianPhone || ''})</div>
          <div style="border-top: 1px dashed #000; margin-top: 5px; padding-top: 4px;">
            ${rowsHtml}
          </div>
          <div style="margin-top: 6px; border-top: 1px solid #000; padding-top: 4px;">
            <div style="display:flex; justify-content:space-between;"><span>Total Discount:</span><span>-Rs.${totalDisc}</span></div>
            <div style="display:flex; justify-content:space-between;"><span>Net Payable:</span><span>Rs.${totalPayableAfterDisc}</span></div>
            <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:13px;"><span>PAID TODAY (आज जमा):</span><span>Rs.${grandNet}</span></div>
            <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:11px;"><span>NEXT RECEIPT BAL (शेष बकाया):</span><span>Rs.${grandBal}</span></div>
          </div>
          ${safeFamilyRemarksHtml ? `<div style="margin-top: 6px; padding-top: 5px; border-top: 1px dashed #000; font-size: 9.5px; white-space: pre-wrap; word-break: break-word;"><b>Note / हिसाब विवरण:</b>\n${safeFamilyRemarksHtml}</div>` : ''}
          </div>
        </div>
      `;
      printHtmlDocument(`Combined Thermal Receipt ${record.receiptNo}`, html);
      return;
    }

    const siblingRows = items
      .map((it, idx) => {
        const netPayableBefore =
          it.totalPayableBeforePayment ??
          Math.max(
            0,
            it.tuitionAmount +
              it.previousDuesAmount +
              it.otherAmount -
              it.discountAmount
          );
        return `
        <tr>
          <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: center;">${idx + 1}</td>
          <td style="padding: 7px; border: 1px solid #cbd5e1;"><strong>${it.studentName}</strong><br/><span style="font-size:10px; color:#64748b;">Adm: ${it.admissionNo}</span></td>
          <td style="padding: 7px; border: 1px solid #cbd5e1;">${it.className}</td>
          <td style="padding: 7px; border: 1px solid #cbd5e1; font-weight:700; color:#0018A8;">${it.routeName || 'Nagora'}</td>
          <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right;">₹${it.tuitionAmount.toLocaleString('en-IN')}</td>
          <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right;">₹${it.previousDuesAmount.toLocaleString('en-IN')}</td>
          <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right;">₹${it.otherAmount.toLocaleString('en-IN')}</td>
          <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right; color: #be123c;">-₹${it.discountAmount.toLocaleString('en-IN')}</td>
          <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700; color: #0B1D51;">₹${netPayableBefore.toLocaleString('en-IN')}</td>
          <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right; font-weight: 900; color: #065f46; background: #ECFDF5;">₹${it.netAmount.toLocaleString('en-IN')}</td>
          <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right; font-weight: 800; color: #b45309; background: #FFFBEB;">₹${Number(it.balanceAfterPayment || 0).toLocaleString('en-IN')}</td>
        </tr>`;
      })
      .join('');

    const html = `
      <div style="position: relative; border: 3px solid #0B1D51; box-shadow: inset 0 0 0 3px #FFFDF7, inset 0 0 0 5px #D97706; background: linear-gradient(135deg, #F0F6FF 0%, #FFFDF7 52%, #EFF6FF 100%); padding: 20px; border-radius: 16px; max-width: 960px; margin: 0 auto; font-family: 'Inter', sans-serif; overflow: hidden;">
        <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 10; mix-blend-mode: multiply;">
          <img src="${docLogo}" alt="" style="width: 300px; height: 300px; object-fit: contain; border-radius: 50%; opacity: 0.08; mix-blend-mode: multiply;" />
        </div>
        <div style="position: relative; z-index: 1;">
        <div style="height: 6px; background: linear-gradient(90deg, #D90429, #F59E0B, #0018A8); border-radius: 99px; margin-bottom: 12px;"></div>
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: rgba(255,255,255,0.96); border: 2px solid #F59E0B; border-radius: 14px; padding: 10px 16px; margin-bottom: 10px;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 14px; width: 100%;">
            <img src="${docLogo}" alt="School Crest" style="width: 78px; height: 78px; object-fit: contain; border-radius: 50%; border: 2.5px solid #D97706; background: #fff; padding: 2px; flex-shrink: 0;" />
            <img src="${DEFAULT_SCHOOL_CREST}" alt="${schoolTitleEn}" style="height: 88px; width: 84%; max-width: 660px; object-fit: fill; display: block;" />
          </div>
          <div style="font-size: 11px; color: #1E293B; font-weight: 700;">Phone: ${s.phone} • U-DISE: ${s.uDiseCode}</div>
          <div style="display: inline-block; background: linear-gradient(90deg, #0B1D51, #0018A8, #D90429); color: #fff; border: 1.5px solid #FCD34D; padding: 4px 20px; border-radius: 8px; font-size: 11.5px; font-weight: 900;">
            SIBLINGS / FAMILY COMBINED FEE RECEIPT (भाई-बहन संयुक्त फीस रसीद • ${record.academicYear})
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; background: transparent; border: 1.5px solid #93C5FD; padding: 10px 14px; border-radius: 10px; font-size: 12px; margin-bottom: 14px;">
          <div><strong>Combined Receipt No:</strong> <span style="color:#D90429; font-weight:900;">${record.receiptNo}</span></div>
          <div><strong>Parent / Father's Name:</strong> <b>${firstStudent?.fatherName || 'Parent'}</b> (${firstStudent?.guardianPhone || '-'})</div>
          <div><strong>Date:</strong> ${formatDateDMY(record.paymentDate)} | <strong>Mode:</strong> <b style="color:#0018A8;">${record.paymentMode}</b></div>
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 14px; background: transparent;">
          <thead>
            <tr style="background: linear-gradient(90deg, #0B1D51, #0018A8); color: #fff;">
              <th style="padding: 7px; border: 1px solid #0B1D51;">#</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:left;">Sibling Name</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:left;">Class</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:left;">Village</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:right;">Class Fee</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:right;">Old Dues (${prevDuesSessionName})</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:right;">Other</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:right;">Discount</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:right;">Net Payable (कुल देय)</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:right; background:#065f46;">Paid Today (आज जमा)</th>
              <th style="padding: 7px; border: 1px solid #0B1D51; text-align:right; background:#b45309;">Next Bal (शेष बकाया)</th>
            </tr>
          </thead>
          <tbody>
            ${siblingRows}
          </tbody>
          <tfoot>
            <tr style="background: #D1FAE5; font-weight: 900; font-size: 12px;">
              <td colspan="4" style="padding: 8px; border: 1px solid #6EE7B7; text-align: right; color:#065f46;">FAMILY GRAND TOTAL (${items.length} Siblings):</td>
              <td style="padding: 8px; border: 1px solid #6EE7B7; text-align: right;">₹${totalTuition.toLocaleString('en-IN')}</td>
              <td style="padding: 8px; border: 1px solid #6EE7B7; text-align: right;">₹${totalPrevDues.toLocaleString('en-IN')}</td>
              <td style="padding: 8px; border: 1px solid #6EE7B7; text-align: right;">₹${totalOther.toLocaleString('en-IN')}</td>
              <td style="padding: 8px; border: 1px solid #6EE7B7; text-align: right; color:#be123c;">-₹${totalDisc.toLocaleString('en-IN')}</td>
              <td style="padding: 8px; border: 1px solid #6EE7B7; text-align: right; color:#0B1D51;">₹${totalPayableAfterDisc.toLocaleString('en-IN')}</td>
              <td style="padding: 8px; border: 1px solid #6EE7B7; text-align: right; color:#065f46; font-size: 14px;">₹${grandNet.toLocaleString('en-IN')}</td>
              <td style="padding: 8px; border: 1px solid #6EE7B7; text-align: right; color:#b45309; font-size: 13px;">₹${grandBal.toLocaleString('en-IN')}</td>
            </tr>
          </tfoot>
        </table>

        <div style="display: flex; align-items: flex-end; justify-content: space-between; margin-top: 20px; font-size: 11px; color: #1E293B;">
          <div><strong>Collected By:</strong> ${record.collectedBy}</div>
          <div style="text-align: center;">
            ${s.principalSealPath ? `<img src="${s.principalSealPath}" alt="Seal" style="height: 52px; width: auto; object-fit: contain;" />` : ''}
          </div>
          <div style="text-align: right;">
            ${s.principalSignaturePath ? `<img src="${s.principalSignaturePath}" alt="Sign" style="height: 38px; width: auto; object-fit: contain; display: inline-block; margin-bottom: 2px;" />` : '<div style="height: 28px;"></div>'}
            <div style="border-top: 2px solid #0B1D51; padding-top: 4px; font-weight: 900; color: #0B1D51;">Authorized Signatory / Principal</div>
            (${s.schoolName})
          </div>
        </div>

        ${
          safeFamilyRemarksHtml
            ? `<div style="margin-top: 14px; padding: 9px 12px; border-radius: 10px; border: 1.5px dashed #0B1D51; background: rgba(255, 251, 235, 0.92); color: #0F172A; font-size: 11.5px; line-height: 1.5;">
                <div style="font-weight: 900; color: #0B1D51; margin-bottom: 3px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.3px;">📝 भुगतान विवरण / अभिभावक हिसाब नोट (Payment Note &amp; Description):</div>
                <div style="white-space: pre-wrap; word-break: break-word; font-weight: 600;">${safeFamilyRemarksHtml}</div>
              </div>`
            : ''
        }
        </div>
      </div>
    `;
    printHtmlDocument(`Combined Family Receipt ${record.receiptNo}`, html, {
      orientation: receiptOrientation,
      perPage: receiptPerPage,
      duplicateSingle: true,
    });
  };

  // ---------------- PRINT DEMAND BILL / FEE REMINDER SLIP ----------------
  const handlePrintDemandNotice = (studentId: string) => {
    const l = studentLedgerMap.get(studentId);
    if (!l) return;
    const s = coreDirectory.settings;
    const docLogo = resolveDocumentLogo(s, mediaCache);
    const schoolTitleEn = (s.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL').toUpperCase();
    const st = l.student;
    const html = `
      <div style="position: relative; border: 3px solid #D90429; box-shadow: inset 0 0 0 3px #FFFDF7, inset 0 0 0 5px #0018A8; background: linear-gradient(135deg, #FFFBEB 0%, #FFFFFF 52%, #FEF3C7 100%); padding: 20px; border-radius: 16px; max-width: 720px; margin: 0 auto; font-family: 'Inter', sans-serif; overflow: hidden;">
        <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 10; mix-blend-mode: multiply;">
          <img src="${docLogo}" alt="" style="width: 260px; height: 260px; object-fit: contain; border-radius: 50%; opacity: 0.08; mix-blend-mode: multiply;" />
        </div>
        <div style="position: relative; z-index: 1;">
        <div style="height: 6px; background: linear-gradient(90deg, #D90429, #F59E0B, #0018A8); border-radius: 99px; margin-bottom: 12px;"></div>
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: rgba(255,255,255,0.96); border: 2px solid #F59E0B; border-radius: 14px; padding: 10px 16px; margin-bottom: 10px;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 14px; width: 100%;">
            <img src="${docLogo}" alt="School Crest" style="width: 76px; height: 76px; object-fit: contain; border-radius: 50%; border: 2.5px solid #D97706; background: #fff; padding: 2px; flex-shrink: 0;" />
            <img src="${DEFAULT_SCHOOL_CREST}" alt="${schoolTitleEn}" style="height: 86px; width: 84%; max-width: 620px; object-fit: fill; display: block;" />
          </div>
          <div style="font-size: 11px; color: #334155; font-weight: 700;">Phone: ${s.phone} • U-DISE: ${s.uDiseCode}</div>
          <div style="display: inline-block; background: linear-gradient(90deg, #D90429, #0018A8); color: #fff; border: 1.5px solid #FCD34D; padding: 4px 18px; border-radius: 8px; font-size: 11.5px; font-weight: 900;">
            FEE DEMAND BILL &amp; REMINDER NOTICE / बकाया शुल्क सूचना पत्र (${s.activeAcademicYear})
          </div>
        </div>
        <p style="font-size: 12px; line-height: 1.6; background: transparent; padding: 10px 14px; border-radius: 10px; border: 1px solid #FDE68A;">
          प्रिय अभिभावक <strong>श्री ${st.fatherName || 'अभिभावक'}</strong> (मो. ${st.guardianPhone || '-'}),<br/>
          आपके पाल्य <strong style="color:#0B1D51;">${st.firstName} ${st.lastName}</strong> (कक्षा: <strong style="color:#D90429;">${st.className} - ${st.section}</strong>, ग्राम/कैटेगरी: <strong style="color:#0018A8;">${l.villageCategory}</strong>, प्रवेश क्र.: <strong>${st.admissionNo}</strong>) का विद्यालय शुल्क विवरण निम्नानुसार है:
        </p>
        <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin: 12px 0; background: transparent;">
          <tr>
            <td style="padding: 7px; border: 1px solid #cbd5e1;"><strong>1. Annual Class &amp; Village Category Fee (${st.className} • ${l.villageCategory})</strong></td>
            <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700;">₹${l.classAnnualFee.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="padding: 7px; border: 1px solid #cbd5e1;"><strong>2. Last Session Pending Dues / पिछला सत्र बकाया (2025-26)</strong></td>
            <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700;">₹${l.lastDues.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="padding: 7px; border: 1px solid #cbd5e1; color: #be123c;"><strong>3. Less: Approved Concession / Discount (छूट)</strong></td>
            <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700; color: #be123c;">- ₹${(l.concessionDiscount + l.fixedDiscount + l.receiptDiscountsTotal).toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="padding: 7px; border: 1px solid #cbd5e1;"><strong>Total Net Payable / कुल देय शुल्क</strong></td>
            <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right; font-weight: 800;">₹${l.netAnnualPayable.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="padding: 7px; border: 1px solid #cbd5e1; color: #065f46;"><strong>Total Fee Paid So Far / अब तक जमा राशि</strong></td>
            <td style="padding: 7px; border: 1px solid #cbd5e1; text-align: right; font-weight: 800; color: #065f46;">₹${l.totalPaid.toLocaleString('en-IN')}</td>
          </tr>
          <tr style="background: #FFE4E6; font-size: 14px;">
            <td style="padding: 9px; border: 1px solid #FDA4AF; color: #991b1b; font-weight: 900;">NET PENDING DUES / कुल शेष बकाया राशि</td>
            <td style="padding: 9px; border: 1px solid #FDA4AF; text-align: right; color: #991b1b; font-weight: 900;">₹${l.pendingTotal.toLocaleString('en-IN')}</td>
          </tr>
        </table>
        <p style="font-size: 11px; color: #334155; font-weight: 600;">कृपया उपरोक्त बकाया शुल्क विद्यालय कार्यालय में शीघ्र जमा कराकर आधिकारिक रसीद प्राप्त करें।</p>
        <div style="display: flex; align-items: flex-end; justify-content: space-between; margin-top: 24px; font-size: 11px;">
          <div><strong>Issue Date:</strong> ${formatDateDMY(new Date().toISOString().slice(0, 10))}</div>
          <div style="border-top: 2px solid #0B1D51; padding-top: 4px; font-weight: 900; color: #0B1D51;">Principal / Accountant (${s.schoolName})</div>
        </div>
        </div>
      </div>
    `;
    printHtmlDocument(`Fee Demand Notice - ${st.firstName}`, html, {
      orientation: receiptOrientation,
      perPage: receiptPerPage,
      duplicateSingle: true,
    });
  };

  // ---------------- TAB 4: VILLAGE CATEGORY × CLASS FEE MATRIX HANDLERS ----------------
  const handleUpdateCategoryClassFeeCell = async (
    catId: string,
    className: string,
    newFeeVal: number
  ) => {
    const nextGroups = villageCategories.map((g) => {
      if (g.id !== catId) return g;
      return {
        ...g,
        classFees: {
          ...(g.classFees || {}),
          [className]: Math.max(0, newFeeVal),
        },
      };
    });
    await saveCoreDirectory({
      ...coreDirectory,
      routeFeeGroups: nextGroups,
    });
    showToast(`Updated ${className} fee for ${catId.replace('cat_', '')}`, 'success');
  };

  const handleSaveOrUpdateVillageCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    if (editingCatId) {
      const nextGroups = villageCategories.map((g) =>
        g.id === editingCatId
          ? {
              ...g,
              name: newCatName.trim(),
              description: newCatDesc.trim() || `${newCatName.trim()} Village Category`,
            }
          : g
      );
      await saveCoreDirectory({ ...coreDirectory, routeFeeGroups: nextGroups });
      showToast(`Village Category "${newCatName}" updated!`, 'success');
      setEditingCatId(null);
      setNewCatName('');
      setNewCatDesc('');
      return;
    }

    const defaultClassFees: Record<string, number> = {};
    coreDirectory.classes.forEach((cls, idx) => {
      defaultClassFees[cls.name] = 6500 + idx * 500;
    });

    const newCat: RouteFeeGroup = {
      id: `cat_${newCatName.trim().toLowerCase().replace(/\s+/g, '_')}_${Date.now().toString(36)}`,
      name: newCatName.trim(),
      monthlyFee: 0,
      description: newCatDesc.trim() || `${newCatName.trim()} Village Category`,
      classFees: defaultClassFees,
    };

    await saveCoreDirectory({
      ...coreDirectory,
      routeFeeGroups: [...villageCategories, newCat],
    });
    showToast(`New Village Category "${newCat.name}" added to Class-Wise Fee Matrix!`, 'success');
    setNewCatName('');
    setNewCatDesc('');
  };

  const handleDeleteVillageCategory = async (catId: string, catName: string) => {
    if (villageCategories.length <= 1) {
      showToast('At least one village category must remain', 'error');
      return;
    }
    await saveCoreDirectory({
      ...coreDirectory,
      routeFeeGroups: villageCategories.filter((g) => g.id !== catId),
    });
    showToast(`Village Category "${catName}" removed`, 'info');
  };

  const handleResetDefaultVillageMatrix = async () => {
    await saveCoreDirectory({
      ...coreDirectory,
      routeFeeGroups: DEFAULT_VILLAGE_CATEGORIES,
    });
    showToast(
      'Default Village Categories (Nagora, Palwada, Badagara, Nogawa, Babarda) & Class-Wise Fees restored!',
      'success'
    );
  };

  // ---------------- TAB 4: SAVE & AUTO-GENERATE CLASS FEE STRUCTURES & BUS ROUTES ----------------
  const handleSaveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = Number(tuitionFee || 0);
    const a = Number(admissionFee || 0);
    const ex = Number(examFee || 0);
    const an = Number(annualFee || 0);
    const comp = Number(computerFee || 0);
    const sp = Number(sportsFee || 0);
    const total = t + a + ex + an + comp + sp;

    const existingIdx = financeData.feeStructures.findIndex(
      (s) => s.className === structClass
    );
    const item: FeeStructure = {
      id:
        existingIdx >= 0
          ? financeData.feeStructures[existingIdx].id
          : `fstr_${Date.now()}`,
      className: structClass,
      academicYear: coreDirectory.settings.activeAcademicYear,
      tuitionFee: t,
      admissionFee: a,
      examFee: ex,
      annualFee: an,
      computerFee: comp,
      sportsFee: sp,
      totalAnnualFee: total,
    };

    const next =
      existingIdx >= 0
        ? financeData.feeStructures.map((s, i) => (i === existingIdx ? item : s))
        : [...financeData.feeStructures, item];

    await saveFinanceData({ ...financeData, feeStructures: next });
    showToast(
      `Base Fee structure saved for ${structClass} (₹${total.toLocaleString('en-IN')})`,
      'success'
    );
  };

  const handleSaveOrUpdateTransportRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim()) return;
    const routeObj: TransportRoute = {
      id: editingRouteId || `rte_${Date.now()}`,
      routeName: routeName.trim(),
      vehicleNo: vehicleNo.trim() || 'MP-11-BUS',
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      stops: routeStops
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      monthlyFee: Number(routeMonthlyFee || 0),
    };

    const nextRoutes = editingRouteId
      ? coreDirectory.transportRoutes.map((r) =>
          r.id === editingRouteId ? routeObj : r
        )
      : [...coreDirectory.transportRoutes, routeObj];

    await saveCoreDirectory({
      ...coreDirectory,
      transportRoutes: nextRoutes,
    });
    showToast(
      editingRouteId
        ? `Bus Route "${routeObj.routeName}" updated!`
        : `Bus Route "${routeObj.routeName}" added!`,
      'success'
    );
    setEditingRouteId(null);
    setRouteName('');
    setVehicleNo('');
    setDriverName('');
    setDriverPhone('');
    setRouteStops('');
    setRouteMonthlyFee('');
  };

  // ---------------- TAB 5 & 6: EXPENSES & SALARIES (WITH EDIT & DELETE) ----------------
  const handleAddOrUpdateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle || !expAmount) return;
    const expObj: ExpenseRecord = {
      id: editingExpId || `exp_${Date.now()}`,
      title: expTitle.trim(),
      category: expCategory,
      amount: Number(expAmount),
      date: expDate || new Date().toISOString().slice(0, 10),
      paymentMode: expMode,
      paidTo: expPaidTo.trim() || 'Vendor',
    };

    const nextExpenses = editingExpId
      ? financeData.expenses.map((ex) => (ex.id === editingExpId ? expObj : ex))
      : [expObj, ...financeData.expenses];

    await saveFinanceData({
      ...financeData,
      expenses: nextExpenses,
    });
    showToast(
      editingExpId ? 'Expense voucher updated!' : 'Expense voucher saved',
      'success'
    );
    setEditingExpId(null);
    setExpTitle('');
    setExpAmount('');
    setExpPaidTo('');
  };

  const handleDeleteSalaryInstallment = async (slipId: string, installmentId: string) => {
    const slip = financeData.salaries.find((s) => s.id === slipId);
    if (!slip) return;
    const currentInsts = getSalaryInstallments(slip);
    const remainingInsts = currentInsts.filter((it) => it.id !== installmentId);
    const st = getSlipSettlement(slip);
    const newNetPaid = remainingInsts.reduce((sum, it) => sum + Math.max(0, Math.round(it.amount)), 0);
    const newDue = Math.max(0, st.payable - newNetPaid);
    const newAdv = Math.max(0, newNetPaid - st.payable);
    const lastInst = remainingInsts[remainingInsts.length - 1];
    const combinedDesc = remainingInsts
      .map((it, idx) =>
        it.description
          ? `किस्त #${idx + 1} (₹${it.amount.toLocaleString('en-IN')}): ${it.description}`
          : ''
      )
      .filter(Boolean)
      .join(' | ');

    const updatedSlip: SalaryRecord = {
      ...slip,
      installments: remainingInsts,
      netPaid: newNetPaid,
      dueBalance: newDue,
      advanceBalance: newAdv,
      paymentDate: lastInst?.paymentDate || slip.paymentDate,
      paymentMode: lastInst?.paymentMode || slip.paymentMode,
      utrNumber: lastInst?.utrNumber || undefined,
      paymentDescription: combinedDesc || undefined,
      status: newNetPaid > 0 ? 'PAID' : 'PENDING',
    };

    updateFinanceData((prev) => ({
      ...prev,
      salaries: (prev.salaries || []).map((s) => (s.id === slipId ? updatedSlip : s)),
    }));
    const savedCloud = await waitForCloudSave('finance_data');
    showToast(
      `किस्त हटाई गई · ${slip.month} ${slip.year} कुल जमा: ₹${newNetPaid.toLocaleString('en-IN')} · बकाया: ₹${newDue.toLocaleString('en-IN')}${savedCloud ? ' · ✓ डेटाबेस में सेव' : ''}`,
      'info'
    );
  };

  const handleAddOrUpdateSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    const teacher = coreDirectory.teachers.find((t) => t.id === salTeacherId);
    const existingSal = editingSalId
      ? financeData.salaries.find((s) => s.id === editingSalId)
      : undefined;
    if (!teacher && !existingSal) return;

    const payout = teacher?.payoutDetails;
    const isDigitalMode = salMode === 'BANK_TRANSFER' || salMode === 'UPI';
    const isVerifiedPayout = payout?.verificationStatus === 'VERIFIED';

    // BRANCH 1: Same-Month Part-Payment / Installment Addition into Existing Month Slip (No Duplicate Month Salary!)
    if (!editingSalId && existingSameMonthSlip && sameMonthExistingSettlement) {
      const partAmt = salPaidManuallyEdited
        ? Math.max(0, Math.round(Number(salPaidAmount || 0)))
        : sameMonthExistingSettlement.dueBalance;
      if (partAmt <= 0) {
        showToast('कृपया नई किस्त की सही राशि (₹0 से अधिक) भरें।', 'error');
        return;
      }
      if (isDigitalMode && !isVerifiedPayout && !salUnverifiedAck) {
        showToast(
          'Anti-Fraud Guard: Selected staff Bank/UPI details are NOT verified yet. Verify in Faculty module or confirm manual check checkbox.',
          'error'
        );
        return;
      }

      const priorInsts = getSalaryInstallments(existingSameMonthSlip);
      const newInst: SalaryInstallment = {
        id: `inst_${Date.now()}`,
        amount: partAmt,
        paymentDate: salPaymentDate || new Date().toISOString().slice(0, 10),
        paymentMode: salMode,
        utrNumber: salUtr.trim() ? salUtr.trim().slice(0, 64) : undefined,
        description: salPaymentDescription.trim() || undefined,
      };
      const allInsts = [...priorInsts, newInst];
      const totalPaidNow = allInsts.reduce((sum, it) => sum + Math.max(0, Math.round(it.amount)), 0);
      const payableForMonth = sameMonthExistingSettlement.payable;
      const newDue = Math.max(0, payableForMonth - totalPaidNow);
      const newAdv = Math.max(0, totalPaidNow - payableForMonth);
      const combinedDesc = allInsts
        .map((it, idx) =>
          it.description
            ? `किस्त #${idx + 1} (₹${it.amount.toLocaleString('en-IN')}): ${it.description}`
            : ''
        )
        .filter(Boolean)
        .join(' | ');

      const updatedSlip: SalaryRecord = {
        ...existingSameMonthSlip,
        payableAmount: payableForMonth,
        netPaid: totalPaidNow,
        dueBalance: newDue,
        advanceBalance: newAdv,
        paymentDate: newInst.paymentDate,
        paymentMode: newInst.paymentMode,
        utrNumber: newInst.utrNumber || existingSameMonthSlip.utrNumber,
        paymentDescription: combinedDesc || existingSameMonthSlip.paymentDescription,
        payoutTargetMasked:
          buildPayoutTargetSummary(payout, salMode) || existingSameMonthSlip.payoutTargetMasked,
        status: totalPaidNow > 0 ? 'PAID' : 'PENDING',
        installments: allInsts,
      };

      if (savingSalary) return;
      setSavingSalary(true);
      try {
        updateFinanceData((prev) => ({
          ...prev,
          salaries: (prev.salaries || []).map((s) =>
            s.id === existingSameMonthSlip.id ? updatedSlip : s
          ),
        }));
        const savedCloud = await waitForCloudSave('finance_data');

        const balToast =
          newDue > 0
            ? ` · शेष बकाया: ₹${newDue.toLocaleString('en-IN')}`
            : newAdv > 0
            ? ` · एडवांस: ₹${newAdv.toLocaleString('en-IN')}`
            : ' · पूर्ण भुगतान ✓';
        const cloudNote = savedCloud
          ? ' · ✓ डेटाबेस में पक्का सेव'
          : ' · फोन/PC में सुरक्षित (नेटवर्क पर सिंक होगा)';
        showToast(
          `${updatedSlip.month} ${updatedSlip.year} में किस्त #${allInsts.length} (₹${partAmt.toLocaleString('en-IN')}) जुड़ गई · कुल जमा: ₹${totalPaidNow.toLocaleString('en-IN')}${balToast}${cloudNote}`,
          savedCloud ? 'success' : 'info'
        );
        setSalPaidAmount('');
        setSalPaidManuallyEdited(false);
        setSalPaymentDescription('');
        setSalUtr('');
        setSalUnverifiedAck(false);
      } finally {
        setSavingSalary(false);
      }
      return;
    }

    // BRANCH 2: Create New Monthly Salary Slip OR Edit Existing Slip
    const calc = calculateMonthlyStaffSalary({
      teacher: teacher || (existingSal ? { id: existingSal.teacherId, name: existingSal.teacherName, salary: existingSal.basicSalary } : null),
      fixedSalary: Number(salBasic !== '' ? salBasic : teacher?.salary || existingSal?.basicSalary || 0),
      month: salMonth,
      year: salYear || existingSal?.year || String(new Date().getFullYear()),
      attendanceRecords: academicOps.teacherAttendance || [],
      autoDeductAbsent: salAutoDeductAbsent,
      deductLeave: salDeductLeave,
      extraDeduction: Number(salDeduction || 0),
      bonus: Number(salBonus || 0),
    });

    const prevBal = computeStaffRunningBalance({
      teacherId: teacher?.id || existingSal?.teacherId,
      teacherName: teacher?.name || existingSal?.teacherName,
      salaries: financeData.salaries || [],
      excludeSalaryId: editingSalId,
    });
    const prevAdj = salAdjustPrevBalance ? prevBal.netBalance : 0;
    const totalPayable = Math.max(0, Math.round(calc.netPayable + prevAdj));
    const paidNow = salPaidManuallyEdited
      ? Math.max(0, Math.round(Number(salPaidAmount || 0)))
      : totalPayable;
    const slipDue = Math.max(0, totalPayable - paidNow);
    const slipAdvance = Math.max(0, paidNow - totalPayable);

    if (!editingSalId && paidNow > 0 && isDigitalMode && !isVerifiedPayout && !salUnverifiedAck) {
      showToast(
        'Anti-Fraud Guard: Selected staff Bank/UPI details are NOT verified yet. Verify in Faculty module or confirm manual check checkbox.',
        'error'
      );
      return;
    }

    const payDateFinal =
      salPaymentDate || existingSal?.paymentDate || new Date().toISOString().slice(0, 10);
    const existingInsts = existingSal?.installments || [];
    let resolvedInstallments: SalaryInstallment[] | undefined;
    if (!editingSalId) {
      resolvedInstallments =
        paidNow > 0
          ? [
              {
                id: `inst_${Date.now()}`,
                amount: paidNow,
                paymentDate: payDateFinal,
                paymentMode: salMode,
                utrNumber: salUtr.trim() ? salUtr.trim().slice(0, 64) : undefined,
                description: salPaymentDescription.trim() || undefined,
              },
            ]
          : [];
    } else if (existingInsts.length > 1 && paidNow === Math.round(Number(existingSal?.netPaid || 0))) {
      resolvedInstallments = existingInsts;
    } else if (paidNow > 0) {
      resolvedInstallments = [
        {
          id: existingInsts[0]?.id || `inst_${Date.now()}`,
          amount: paidNow,
          paymentDate: payDateFinal,
          paymentMode: salMode,
          utrNumber: salUtr.trim() ? salUtr.trim().slice(0, 64) : undefined,
          description: salPaymentDescription.trim() || undefined,
        },
      ];
    } else {
      resolvedInstallments = [];
    }

    const salObj: SalaryRecord = {
      id: editingSalId || `sal_${Date.now()}`,
      teacherId: teacher?.id || existingSal?.teacherId || '',
      teacherName: teacher?.name || existingSal?.teacherName || 'Staff',
      month: salMonth,
      year: calc.year,
      basicSalary: calc.fixedSalary,
      bonus: calc.bonus,
      deductions: calc.totalDeductions,
      payableAmount: totalPayable,
      previousBalanceAdjusted: prevAdj !== 0 ? prevAdj : undefined,
      netPaid: paidNow,
      dueBalance: slipDue,
      advanceBalance: slipAdvance,
      paymentDate: payDateFinal,
      paymentMode: salMode,
      paymentDescription: salPaymentDescription.trim() || undefined,
      installments: resolvedInstallments,
      voucherNo:
        existingSal?.voucherNo ||
        `SAL-${calc.year}-${financeData.salaries.length + 101}`,
      status: paidNow > 0 ? 'PAID' : 'PENDING',
      utrNumber: salUtr.trim() ? salUtr.trim().slice(0, 64) : undefined,
      payoutTargetMasked:
        buildPayoutTargetSummary(payout, salMode) || existingSal?.payoutTargetMasked || undefined,
      payoutVerificationAtPayment:
        payout?.verificationStatus || existingSal?.payoutVerificationAtPayment || 'NOT_SUBMITTED',
      daysInMonth: calc.daysInMonth,
      perDaySalary: Number(calc.perDaySalary.toFixed(2)),
      presentDays: calc.presentDays,
      absentDays: calc.absentDays,
      halfDays: calc.halfDays,
      leaveDays: calc.leaveDays,
      effectiveAbsentDays: calc.effectiveAbsentDays,
      absentDeduction: calc.absentDeduction,
      extraDeduction: calc.extraDeduction,
      bonusReason: salBonusReason.trim() || undefined,
      deductionReason: salDeductionReason.trim() || undefined,
    };

    if (savingSalary) return;
    setSavingSalary(true);
    try {
      updateFinanceData((prev) => ({
        ...prev,
        salaries: editingSalId
          ? (prev.salaries || []).map((s) => (s.id === editingSalId ? salObj : s))
          : [salObj, ...(prev.salaries || []).filter((s) => s.id !== salObj.id)],
      }));
      const savedCloud = await waitForCloudSave('finance_data');
      const balToast =
        slipDue > 0
          ? ` · Due: ₹${slipDue.toLocaleString('en-IN')}`
          : slipAdvance > 0
          ? ` · Advance: ₹${slipAdvance.toLocaleString('en-IN')}`
          : ' · Full Settled ✓';
      const cloudNote = savedCloud
        ? ' · ✓ डेटाबेस में पक्का सेव'
        : ' · फोन/PC में सुरक्षित (नेटवर्क पर सिंक होगा)';
      showToast(
        editingSalId
          ? `Salary voucher updated for ${salObj.teacherName} (Paid: ₹${paidNow.toLocaleString('en-IN')}${balToast})${cloudNote}`
          : `Salary voucher generated for ${salObj.teacherName} (Paid: ₹${paidNow.toLocaleString('en-IN')}${balToast})${cloudNote}`,
        savedCloud ? 'success' : 'info'
      );
      setEditingSalId(null);
      setSalTeacherId('');
      setSalBasic('');
      setSalBonus('0');
      setSalBonusReason('');
      setSalDeduction('0');
      setSalDeductionReason('');
      setSalAutoDeductAbsent(true);
      setSalDeductLeave(false);
      setSalAdjustPrevBalance(false);
      setSalPaidAmount('');
      setSalPaidManuallyEdited(false);
      setSalPaymentDate(new Date().toISOString().slice(0, 10));
      setSalPaymentDescription('');
      setSalUtr('');
      setSalUnverifiedAck(false);
    } finally {
      setSavingSalary(false);
    }
  };

  const handlePrintSalarySlip = (sal: SalaryRecord) => {
    const s = coreDirectory.settings;
    const docLogo = resolveDocumentLogo(s, mediaCache);
    const schoolTitleEn = escapeHtmlText((s.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL').toUpperCase());
    const safePhone = escapeHtmlText(s.phone || '');
    const safeUdise = escapeHtmlText(s.uDiseCode || '');
    const safeVoucher = escapeHtmlText(sal.voucherNo);
    const safeTeacher = escapeHtmlText(sal.teacherName);
    const safeMonth = escapeHtmlText(sal.month);
    const safeYear = escapeHtmlText(sal.year);
    const safeMode = escapeHtmlText(sal.paymentMode);
    const safeUtr = sal.utrNumber ? escapeHtmlText(sal.utrNumber) : '';
    const safeTarget = sal.payoutTargetMasked ? escapeHtmlText(sal.payoutTargetMasked) : '';
    const safeDesc = sal.paymentDescription
      ? escapeHtmlText(sal.paymentDescription).replace(/\n/g, '<br/>')
      : '';
    const hasDetailedBreakdown =
      sal.absentDeduction !== undefined ||
      sal.extraDeduction !== undefined ||
      sal.daysInMonth !== undefined;
    const absentDed = Number(sal.absentDeduction || 0);
    const extraDed =
      sal.extraDeduction !== undefined
        ? Number(sal.extraDeduction)
        : Math.max(0, Number(sal.deductions || 0) - absentDed);
    const safeBonusReason = sal.bonusReason ? ` (${escapeHtmlText(sal.bonusReason)})` : '';
    const safeDedReason = sal.deductionReason ? ` (${escapeHtmlText(sal.deductionReason)})` : '';
    const settlement = getSlipSettlement(sal);
    const prevAdj = Number(sal.previousBalanceAdjusted || 0);

    const attendanceStripHtml = sal.daysInMonth
      ? `<div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px; font-size:11px; margin-bottom:10px; background:#EFF6FF; padding:8px 10px; border-radius:8px; border:1px solid #BFDBFE; color:#1E3A8A;">
          <span><strong>Month Days:</strong> ${sal.daysInMonth} दिन</span>
          <span><strong>Per-Day Rate:</strong> ₹${Number(sal.perDaySalary || (sal.basicSalary / sal.daysInMonth)).toFixed(2)}/दिन</span>
          <span><strong>Present:</strong> ${sal.presentDays ?? 0}</span>
          <span><strong>Absent:</strong> ${sal.absentDays ?? 0}${sal.halfDays ? ` + ${sal.halfDays} Half` : ''}${sal.leaveDays ? ` · Leave: ${sal.leaveDays}` : ''}</span>
          <span><strong>Deducted Days:</strong> ${sal.effectiveAbsentDays ?? 0}</span>
        </div>`
      : '';
    const deductionRowsHtml = hasDetailedBreakdown
      ? `<tr><td style="padding:7px 8px; border:1px solid #cbd5e1;">Absent Deduction / अनुपस्थिति कटौती${sal.effectiveAbsentDays ? ` (${sal.effectiveAbsentDays} दिन × ₹${Number(sal.perDaySalary || 0).toFixed(2)})` : ''}</td><td style="padding:7px 8px; border:1px solid #cbd5e1; text-align:right; color:#be123c; font-weight:700;">- ₹${absentDed.toLocaleString('en-IN')}</td></tr>
         <tr><td style="padding:7px 8px; border:1px solid #cbd5e1;">Extra Deduction / अतिरिक्त कटौती${safeDedReason}</td><td style="padding:7px 8px; border:1px solid #cbd5e1; text-align:right; color:#be123c; font-weight:700;">- ₹${extraDed.toLocaleString('en-IN')}</td></tr>`
      : `<tr><td style="padding:7px 8px; border:1px solid #cbd5e1;">Deductions / Leave</td><td style="padding:7px 8px; border:1px solid #cbd5e1; text-align:right; color:#be123c; font-weight:700;">- ₹${sal.deductions.toLocaleString('en-IN')}</td></tr>`;

    const prevAdjRowHtml =
      prevAdj > 0
        ? `<tr><td style="padding:7px 8px; border:1px solid #cbd5e1;">Previous Due Balance Added / पिछला बकाया जोड़ा गया</td><td style="padding:7px 8px; border:1px solid #cbd5e1; text-align:right; color:#b45309; font-weight:700;">+ ₹${prevAdj.toLocaleString('en-IN')}</td></tr>`
        : prevAdj < 0
        ? `<tr><td style="padding:7px 8px; border:1px solid #cbd5e1;">Previous Advance Adjusted / पिछला एडवांस समायोजित</td><td style="padding:7px 8px; border:1px solid #cbd5e1; text-align:right; color:#6d28d9; font-weight:700;">- ₹${Math.abs(prevAdj).toLocaleString('en-IN')}</td></tr>`
        : '';

    const balanceRowHtml =
      settlement.dueBalance > 0
        ? `<tr style="background:#FEF3C7; font-weight:900; color:#92400E;"><td style="padding:8px; border:1px solid #F59E0B;">DUE BALANCE / बकाया राशि (बाकी देना है)</td><td style="padding:8px; border:1px solid #F59E0B; text-align:right;">₹${settlement.dueBalance.toLocaleString('en-IN')}</td></tr>`
        : settlement.advanceBalance > 0
        ? `<tr style="background:#EDE9FE; font-weight:900; color:#5B21B6;"><td style="padding:8px; border:1px solid #A78BFA;">ADVANCE BALANCE / अग्रिम (एडवांस) भुगतान</td><td style="padding:8px; border:1px solid #A78BFA; text-align:right;">₹${settlement.advanceBalance.toLocaleString('en-IN')}</td></tr>`
        : `<tr style="background:#F0FDF4; font-weight:800; color:#166534;"><td style="padding:7px 8px; border:1px solid #86EFAC;">BALANCE STATUS / शेष स्थिति</td><td style="padding:7px 8px; border:1px solid #86EFAC; text-align:right;">FULL PAID / पूर्ण भुगतान (₹0 बकाया)</td></tr>`;

    const slipInstallments = getSalaryInstallments(sal);
    const installmentsTableHtml =
      slipInstallments.length > 1
        ? `<div style="margin-top:10px; border:1px solid #93C5FD; border-radius:8px; overflow:hidden; background:#FFFFFF;">
            <div style="background:#EFF6FF; padding:6px 10px; font-size:11px; font-weight:900; color:#0B1D51; border-bottom:1px solid #BFDBFE;">
              किस्तवार भुगतान विवरण / Part-Payment Installments History (${slipInstallments.length} किस्तें)
            </div>
            <table style="width:100%; border-collapse:collapse; font-size:11px;">
              <thead>
                <tr style="background:#F8FAFC; color:#475569;">
                  <th style="padding:5px 7px; border-bottom:1px solid #E2E8F0; text-align:left;">#</th>
                  <th style="padding:5px 7px; border-bottom:1px solid #E2E8F0; text-align:left;">Date</th>
                  <th style="padding:5px 7px; border-bottom:1px solid #E2E8F0; text-align:left;">Mode / Ref</th>
                  <th style="padding:5px 7px; border-bottom:1px solid #E2E8F0; text-align:left;">Description</th>
                  <th style="padding:5px 7px; border-bottom:1px solid #E2E8F0; text-align:right;">Paid (₹)</th>
                </tr>
              </thead>
              <tbody>
                ${slipInstallments
                  .map(
                    (inst, idx) => `<tr>
                      <td style="padding:5px 7px; border-bottom:1px solid #F1F5F9; font-weight:700;">किस्त #${idx + 1}</td>
                      <td style="padding:5px 7px; border-bottom:1px solid #F1F5F9; font-family:monospace;">${escapeHtmlText(formatDateDMY(inst.paymentDate))}</td>
                      <td style="padding:5px 7px; border-bottom:1px solid #F1F5F9;">${escapeHtmlText(inst.paymentMode)}${inst.utrNumber ? ` (${escapeHtmlText(inst.utrNumber)})` : ''}</td>
                      <td style="padding:5px 7px; border-bottom:1px solid #F1F5F9; color:#334155;">${escapeHtmlText(inst.description || '—')}</td>
                      <td style="padding:5px 7px; border-bottom:1px solid #F1F5F9; text-align:right; font-weight:800; color:#065f46; font-family:monospace;">₹${Math.round(inst.amount).toLocaleString('en-IN')}</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : '';

    const descriptionBoxHtml =
      safeDesc && slipInstallments.length <= 1
        ? `<div style="margin-top:10px; padding:8px 10px; border-radius:8px; background:#FFFBEB; border:1px solid #FCD34D; font-size:11px; color:#334155;">
            <strong style="color:#92400E;">Payment Description / भुगतान विवरण (कब, कहाँ, कैसे):</strong><br/>
            <span style="display:inline-block; margin-top:3px; line-height:1.45;">${safeDesc}</span>
          </div>`
        : '';

    const html = `
      <div style="position: relative; border: 3px solid #0B1D51; box-shadow: inset 0 0 0 3px #FFFDF7, inset 0 0 0 5px #D97706; background: linear-gradient(135deg, #F0F6FF 0%, #FFFDF7 52%, #EFF6FF 100%); padding: 20px; border-radius: 16px; max-width: 680px; margin: 0 auto; font-family: 'Inter', sans-serif; overflow: hidden;">
        <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 10; mix-blend-mode: multiply;">
          <img src="${docLogo}" alt="" style="width: 240px; height: 240px; object-fit: contain; border-radius: 50%; opacity: 0.08; mix-blend-mode: multiply;" />
        </div>
        <div style="position: relative; z-index: 1;">
        <div style="height: 6px; background: linear-gradient(90deg, #D90429, #F59E0B, #0018A8); border-radius: 99px; margin-bottom: 12px;"></div>
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: #fff; border: 2px solid #F59E0B; border-radius: 14px; padding: 10px 16px; margin-bottom: 12px;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 14px; width: 100%;">
            <img src="${docLogo}" alt="School Crest" style="width: 76px; height: 76px; object-fit: contain; border-radius: 50%; border: 2.5px solid #D97706; background: #fff; padding: 2px; flex-shrink: 0;" />
            <img src="${DEFAULT_SCHOOL_CREST}" alt="${schoolTitleEn}" style="height: 86px; width: 84%; max-width: 600px; object-fit: fill; display: block;" />
          </div>
          <div style="font-size: 11px; color: #334155; font-weight: 700;">Phone: ${safePhone} • U-DISE: ${safeUdise}</div>
          <div style="display: inline-block; background: linear-gradient(90deg, #0B1D51, #0018A8, #D90429); color: #fff; border: 1.5px solid #FCD34D; padding: 4px 18px; border-radius: 8px; font-size: 11.5px; font-weight: 900;">
            OFFICIAL STAFF SALARY VOUCHER (${safeMonth} ${safeYear})
          </div>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:10px; background:transparent; padding:10px; border-radius:10px; border:1px solid #93C5FD;">
          <div><strong>Voucher No:</strong> <b style="color:#D90429;">${safeVoucher}</b><br/><strong>Staff Name:</strong> <b style="color:#0B1D51;">${safeTeacher}</b>${safeTarget ? `<br/><strong>Account/UPI:</strong> <span style="font-family:monospace;">${safeTarget}</span>` : ''}</div>
          <div style="text-align:right;"><strong>Date:</strong> ${escapeHtmlText(formatDateDMY(sal.paymentDate))}<br/><strong>Mode:</strong> <b style="color:#0018A8;">${safeMode}</b>${safeUtr ? `<br/><strong>UTR/Ref:</strong> <span style="font-family:monospace;">${safeUtr}</span>` : ''}</div>
        </div>
        ${attendanceStripHtml}
        <table style="width:100%; border-collapse:collapse; font-size:12px; background:transparent;">
          <tr><td style="padding:7px 8px; border:1px solid #cbd5e1;">Fixed Monthly Salary / मूल वेतन</td><td style="padding:7px 8px; border:1px solid #cbd5e1; text-align:right; font-weight:700;">₹${sal.basicSalary.toLocaleString('en-IN')}</td></tr>
          ${deductionRowsHtml}
          <tr><td style="padding:7px 8px; border:1px solid #cbd5e1;">Bonus / Allowance (बोनस)${safeBonusReason}</td><td style="padding:7px 8px; border:1px solid #cbd5e1; text-align:right; color:#065f46; font-weight:700;">+ ₹${sal.bonus.toLocaleString('en-IN')}</td></tr>
          ${prevAdjRowHtml}
          <tr style="background:#EFF6FF; font-weight:900; color:#0B1D51;"><td style="padding:8px; border:1px solid #93C5FD;">TOTAL PAYABLE SALARY / इस माह का कुल देय वेतन</td><td style="padding:8px; border:1px solid #93C5FD; text-align:right;">₹${settlement.payable.toLocaleString('en-IN')}</td></tr>
          <tr style="background:#D1FAE5; font-weight:900; color:#065f46;"><td style="padding:9px; border:1px solid #6EE7B7;">ACTUAL AMOUNT PAID / इस माह किया गया भुगतान</td><td style="padding:9px; border:1px solid #6EE7B7; text-align:right;">₹${settlement.paid.toLocaleString('en-IN')}</td></tr>
          ${balanceRowHtml}
        </table>
        ${installmentsTableHtml}
        ${descriptionBoxHtml}
        <div style="display:flex; justify-content:space-between; margin-top:22px; font-size:11px;">
          <div style="border-top:2px solid #334155; padding-top:4px; font-weight:700;">Employee Signature</div>
          <div style="border-top:2px solid #0B1D51; padding-top:4px; font-weight:900; color:#0B1D51;">Principal / DDO Signature &amp; Seal</div>
        </div>
        </div>
      </div>
    `;
    printHtmlDocument(`Salary Slip ${safeVoucher}`, html, {
      orientation: receiptOrientation,
      perPage: receiptPerPage,
      duplicateSingle: true,
    });
  };

  // Filtered Lists
  const filteredFeeRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return financeData.feeRecords.filter((r) => {
      if (filterClass !== 'ALL' && r.className !== filterClass) return false;
      if (
        filterCategory !== 'ALL' &&
        (r.routeName || '').toLowerCase() !== filterCategory.toLowerCase()
      )
        return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.receiptNo.toLowerCase().includes(q) ||
        r.admissionNo.toLowerCase().includes(q) ||
        (r.routeName || '').toLowerCase().includes(q)
      );
    });
  }, [financeData.feeRecords, search, filterClass, filterCategory]);

  const filteredDuesLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLedgerList.filter((item) => {
      if (filterClass !== 'ALL' && item.student.className !== filterClass)
        return false;
      if (
        filterCategory !== 'ALL' &&
        item.villageCategory.toLowerCase() !== filterCategory.toLowerCase()
      )
        return false;
      if (onlyDefaulters && item.pendingTotal <= 0) return false;
      if (!q) return true;
      return (
        `${item.student.firstName} ${item.student.lastName}`
          .toLowerCase()
          .includes(q) ||
        item.student.admissionNo.toLowerCase().includes(q) ||
        (item.student.fatherName || '').toLowerCase().includes(q) ||
        item.villageCategory.toLowerCase().includes(q)
      );
    });
  }, [allLedgerList, filterClass, filterCategory, onlyDefaulters, search]);

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-sm ${
            toastMsg.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-[#D90429]'
              : toastMsg.type === 'info'
              ? 'bg-blue-50 border-blue-200 text-[#0018A8]'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toastMsg.text}
          </span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-[11px] underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Colorful Finance Header Banner with Compulsory Document Crest Logo Preview & Change Button */}
      <div className="bg-gradient-to-r from-[#78350F] via-[#B45309] to-[#D90429] text-white rounded-2xl p-5 shadow-md border border-amber-900/20 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={documentLogoUrl}
            alt="Document Crest Logo"
            className="w-14 h-14 rounded-full object-contain bg-white p-1 border-2 border-amber-300 shadow-md shrink-0"
          />
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-amber-100 text-[10px] font-black uppercase tracking-wider mb-1">
              Royal Fee Counter · Compulsory Document Crest Logo · Back-Date &amp; Old Session Dues
            </span>
            <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-amber-300" />
              <span>
                {lang === 'hi'
                  ? 'शाही फीस, बकाया लेजर एवं अकाउंट्स प्रबंधन (Fees, Dues & Payroll Suite)'
                  : 'Royal Fees, Village Category Ledger & Payroll Suite'}
              </span>
            </h1>
            <p className="text-xs text-amber-100 mt-0.5">
              Editable Old Session Dues with Session Name · Back-Dated Receipts · Super Admin Add/Edit/Delete · Official School Crest on All Receipts
            </p>
          </div>
        </div>

        {/* 1-Click Change Document & Receipt Crest Logo Control */}
        <div className="flex flex-wrap items-center gap-2 bg-black/25 border border-white/20 rounded-xl px-3 py-2">
          <div className="text-[11px]">
            <p className="font-black text-amber-300">
              {lang === 'hi' ? '🏛️ रसीद व डॉक्यूमेंट लोगो' : '🏛️ Receipt & Document Logo'}
            </p>
            <p className="text-[10px] text-amber-100">
              सभी रसीदों व प्रमाण-पत्रों पर अनिवार्य
            </p>
          </div>
          <label className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer transition shadow-xs">
            {lang === 'hi' ? 'लोगो बदलें (Upload)' : 'Change Logo'}
            <input
              type="file"
              accept="image/*"
              onChange={handleUploadReceiptDocumentLogo}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={handleResetReceiptDocumentLogo}
            className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold cursor-pointer"
            title="डिफ़ॉल्ट गोल स्कूल लोगो रीस्टोर करें"
          >
            डिफ़ॉल्ट लोगो
          </button>
        </div>
      </div>

      {/* Top Hero KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-gradient-to-br from-emerald-50 via-white to-teal-100/70 rounded-2xl border-2 border-emerald-200 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
              {lang === 'hi' ? 'कुल फीस संग्रह' : 'Total Fee Collected'}
            </p>
            <p className="text-xl font-black text-emerald-700 mt-1">
              ₹{totalFeesCollected.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-600 font-medium mt-0.5">
              {financeData.feeRecords.length} Receipts
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-rose-50 via-white to-red-100/70 rounded-2xl border-2 border-rose-200 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D90429]">
              {lang === 'hi' ? 'कुल शेष बकाया (Pending)' : 'Total Pending Dues'}
            </p>
            <p className="text-xl font-black text-[#D90429] mt-1">
              ₹{totalPendingDues.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-600 font-medium mt-0.5">
              {allLedgerList.filter((i) => i.pendingTotal > 0).length} Students
              Pending
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#D90429] text-white flex items-center justify-center shadow-xs">
            <AlertCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-50 via-white to-orange-100/70 rounded-2xl border-2 border-amber-200 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
              {lang === 'hi' ? 'पिछला बकाया (Last Dues)' : 'Last Year Arrears'}
            </p>
            <p className="text-xl font-black text-amber-800 mt-1">
              ₹{totalLastYearArrears.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-600 font-medium mt-0.5">
              Previous Session Dues
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-xs">
            <History className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 via-white to-indigo-100/70 rounded-2xl border-2 border-blue-200 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0018A8]">
              {lang === 'hi' ? 'कुल फीस छूट (Discount)' : 'Total Concessions'}
            </p>
            <p className="text-xl font-black text-[#0018A8] mt-1">
              ₹{totalDiscountsGiven.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-600 font-medium mt-0.5">
              Scholarships &amp; Spot Disc.
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#0018A8] text-white flex items-center justify-center shadow-xs">
            <Percent className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#0B1D51] via-[#0018A8] to-[#D90429] rounded-2xl p-4 shadow-md text-white flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {lang === 'hi' ? 'शुद्ध विद्यालय कोष' : 'Net School Balance'}
            </p>
            <p className="text-xl font-black mt-1">
              ₹
              {(
                totalFeesCollected -
                totalExpenses -
                totalSalaries
              ).toLocaleString('en-IN')}
            </p>
            <p className="text-[10px] text-blue-100 mt-0.5">
              Exp: ₹{(totalExpenses + totalSalaries).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-amber-300" />
          </div>
        </div>
      </div>

      {/* Colorful 6-Tab Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white/95 p-2 rounded-2xl border-2 border-amber-200/80 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              {
                id: 'collect',
                label:
                  lang === 'hi'
                    ? '1. स्मार्ट फीस काउंटर'
                    : '1. Smart Fee Counter',
                icon: Receipt,
                tone: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
              },
              {
                id: 'siblings',
                label:
                  lang === 'hi'
                    ? '2. भाई-बहन संयुक्त रसीद (Siblings)'
                    : '2. Siblings Combined Receipt',
                icon: Users,
                tone: 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100',
              },
              {
                id: 'dues',
                label:
                  lang === 'hi'
                    ? '3. छात्र कैटेगरी (गाँव), बकाया एवं ड्यूज'
                    : '3. Village Category & Dues Ledger',
                icon: Layers,
                tone: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100',
              },
              {
                id: 'structures',
                label:
                  lang === 'hi'
                    ? '4. गाँव कैटेगरी × कक्षा फीस मास्टर (Nagora, Palwada...)'
                    : '4. Village Category × Class Fee Matrix',
                icon: MapPin,
                tone: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100',
              },
              {
                id: 'expenses',
                label: lang === 'hi' ? '5. विद्यालय खर्च' : '5. School Expenses',
                icon: TrendingDown,
                tone: 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100',
              },
              {
                id: 'salaries',
                label: lang === 'hi' ? '6. स्टाफ वेतन' : '6. Staff Payroll',
                icon: Wallet,
                tone: 'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100',
              },
              {
                id: 'online_pay',
                label: lang === 'hi' ? '7. ऑनलाइन UPI पेमेंट (QR / Approval)' : '7. Online UPI Payments & QR',
                icon: QrCode,
                tone: 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100',
              },
            ] as {
              id: SubTab;
              label: string;
              icon: React.ComponentType<{ className?: string }>;
              tone: string;
            }[]
          )
            .filter((t) => allowedFinanceSubTabs.includes(t.id))
            .map((t, idx) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playRoyalTabSound();
                  setSubTab(t.id);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap ${getRoyalGlossyTabClass(idx, subTab === t.id)}`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {t.label}
                {t.id === 'online_pay' && pendingOnlinePayCount > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black shadow-xs">
                    {pendingOnlinePayCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => {
            const rows: Array<Record<string, unknown>> = allLedgerList.map((l, idx) => ({
              'S.No.': idx + 1,
              'Admission No': l.student.admissionNo,
              'Student Name': `${l.student.firstName} ${l.student.lastName}`,
              'Father Name': l.student.fatherName,
              Phone: l.student.guardianPhone,
              Class: l.student.className,
              'Village Category': l.villageCategory,
              'Class Annual Fee (₹)': l.classAnnualFee,
              'Last Year Dues (₹)': l.lastDues,
              'Total Discount (₹)':
                l.concessionDiscount + l.fixedDiscount + l.receiptDiscountsTotal,
              'Net Payable (₹)': l.netAnnualPayable,
              'Paid Fee (₹)': l.totalPaid,
              'Pending Dues (₹)': l.pendingTotal,
            }));
            rows.push({
              'S.No.': '',
              'Admission No': 'GRAND TOTAL',
              'Student Name': `${allLedgerList.length} Students`,
              'Father Name': '',
              Phone: '',
              Class: '',
              'Village Category': '',
              'Class Annual Fee (₹)': allLedgerList.reduce((s, l) => s + l.classAnnualFee, 0),
              'Last Year Dues (₹)': allLedgerList.reduce((s, l) => s + l.lastDues, 0),
              'Total Discount (₹)': allLedgerList.reduce(
                (s, l) => s + l.concessionDiscount + l.fixedDiscount + l.receiptDiscountsTotal,
                0
              ),
              'Net Payable (₹)': allLedgerList.reduce((s, l) => s + l.netAnnualPayable, 0),
              'Paid Fee (₹)': allLedgerList.reduce((s, l) => s + l.totalPaid, 0),
              'Pending Dues (₹)': allLedgerList.reduce((s, l) => s + l.pendingTotal, 0),
            });
            exportObjectsToStyledExcel({
              fileName: `MMPS_Complete_Fee_Dues_Ledger_${new Date().toISOString().slice(0, 10)}`,
              sheetName: 'Fee_Dues_Ledger',
              reportTitle: 'COMPLETE STUDENT FEE & PENDING DUES LEDGER (संपूर्ण शुल्क एवं बकाया रजिस्टर)',
              reportSubtitle: `${allLedgerList.length} Students · Green = Paid | Red = Pending Dues`,
              schoolName: coreDirectory.settings.schoolName,
              schoolAddress: coreDirectory.settings.address,
              sessionLabel: coreDirectory.settings.activeAcademicYear,
              theme: 'AMBER_FINANCE',
              orientation: 'landscape',
              rows,
            });
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          {lang === 'hi' ? 'पूरी फीस एक्सेल रिपोर्ट' : 'Export Full Fee Ledger'}
        </button>
      </div>

      {/* Receipt & Voucher Print Layout Selector (Portrait / Landscape & 1, 2, 3, 4 per A4 Page) */}
      <div className="bg-white/95 rounded-2xl border-2 border-blue-200/80 px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B1D51]">
          <Printer className="w-4 h-4 text-[#D90429]" />
          <span>
            {lang === 'hi'
              ? 'रसीद / बिल प्रिंट सेटिंग (Receipt Print Orientation & Copies per A4):'
              : 'Receipt & Demand Bill Print Setup:'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-600">Orientation:</span>
            <div className="inline-flex rounded-lg border border-blue-200 bg-blue-50/50 p-0.5">
              <button
                type="button"
                onClick={() => setReceiptOrientation('PORTRAIT')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition ${
                  receiptOrientation === 'PORTRAIT'
                    ? 'bg-[#0B1D51] text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                Portrait (खड़ा A4)
              </button>
              <button
                type="button"
                onClick={() => setReceiptOrientation('LANDSCAPE')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition ${
                  receiptOrientation === 'LANDSCAPE'
                    ? 'bg-[#0B1D51] text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                Landscape (आड़ा A4)
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-[#D90429]">Multi-Print / A4:</span>
            <div className="inline-flex flex-wrap rounded-lg border border-rose-200 bg-rose-50/50 p-0.5 gap-0.5">
              {([1, 2, 3, 4, 6, 8] as PrintPerPage[]).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setReceiptPerPage(num)}
                  className={`px-2 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition ${
                    receiptPerPage === num
                      ? 'bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  {num === 2 ? '2/A4 (Office+Student)' : `${num}/A4`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          TAB 1: SMART ITEMIZED FEE COUNTER (WITH VILLAGE CATEGORY × CLASS AUTO FEE & RECEIPT EDIT)
         ===================================================================== */}
      {subTab === 'collect' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 5 Cols: Itemized Fee Collection Calculator */}
          <form
            onSubmit={handleCollectFee}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4 h-fit"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-[#0B1D51] flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-[#D90429]" />
                  {editingReceiptId
                    ? lang === 'hi'
                      ? 'फीस रसीद एडिट / अपडेट करें'
                      : 'Edit & Update Fee Receipt'
                    : lang === 'hi'
                    ? 'स्मार्ट कैटेगरी एवं कक्षावार फीस काउंटर'
                    : 'Smart Village Category & Class Fee Counter'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Nagora • Palwada • Badagara • Nogawa • Babarda Class-Wise Auto Fee
                </p>
              </div>
              {editingReceiptId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingReceiptId(null);
                    setSelectedStudentId('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-[#D90429] text-[11px] font-bold flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Cancel Edit
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSubTab('siblings')}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-50 text-[#0018A8] hover:bg-blue-100 text-[11px] font-bold flex items-center gap-1"
                >
                  <Users className="w-3.5 h-3.5" />
                  {lang === 'hi' ? 'भाई-बहन रसीद' : 'Siblings Receipt'}
                </button>
              )}
            </div>

            {/* Filter by Village Category + Class + Student Selector */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#0018A8] mb-1">
                  {lang === 'hi'
                    ? 'गाँव / कैटेगरी फ़िल्टर (Village Category)'
                    : 'Filter Village Category'}
                </label>
                <select
                  value={collectCategoryFilter}
                  onChange={(e) => setCollectCategoryFilter(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-blue-200 bg-blue-50/40 text-xs font-bold text-[#0B1D51]"
                >
                  <option value="ALL">All Villages (Nagora, Palwada...)</option>
                  {villageCategories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {lang === 'hi' ? 'कक्षा फ़िल्टर (Class)' : 'Filter Class'}
                </label>
                <select
                  value={collectClassFilter}
                  onChange={(e) => setCollectClassFilter(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  <option value="ALL">All Classes</option>
                  {coreDirectory.classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {lang === 'hi'
                    ? 'छात्र चुनें (Select Student) *'
                    : 'Select Student *'}
                </label>
                <select
                  required
                  value={selectedStudentId}
                  onChange={(e) =>
                    handleSelectStudentForCollection(e.target.value)
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:ring-2 focus:ring-[#0018A8]"
                >
                  <option value="">-- Choose Student --</option>
                  {studentsData.students
                    .filter((s) => {
                      const l = studentLedgerMap.get(s.id);
                      if (
                        collectClassFilter !== 'ALL' &&
                        s.className !== collectClassFilter
                      )
                        return false;
                      if (
                        collectCategoryFilter !== 'ALL' &&
                        (l?.villageCategory || 'Nagora').toLowerCase() !==
                          collectCategoryFilter.toLowerCase()
                      )
                        return false;
                      return true;
                    })
                    .map((s) => {
                      const l = studentLedgerMap.get(s.id);
                      return (
                        <option key={s.id} value={s.id}>
                          {formatStudentOptionLabel(s, {
                            includeRoll: true,
                            villageFallback: l?.villageCategory || 'Nagora',
                            extraSuffix: `• Due: ₹${l ? l.pendingTotal.toLocaleString('en-IN') : 0}`,
                          })}
                        </option>
                      );
                    })}
                </select>
              </div>
            </div>

            {/* Student Live Fee Summary Banner + Instant Category & Class Switcher */}
            {selectedStudentLedger && (
              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 via-[#0B1D51] to-[#0018A8] text-white space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between border-b border-white/15 pb-2">
                  <div>
                    <p className="text-xs font-black">
                      {selectedStudentLedger.student.firstName}{' '}
                      {selectedStudentLedger.student.lastName}{' '}
                      <span className="text-amber-300">
                        ({selectedStudentLedger.student.className})
                      </span>
                    </p>
                    <p className="text-[11px] text-blue-200">
                      पिता (Father): {selectedStudentLedger.student.fatherName || '-'} •
                      पता: {getStudentAddressLabel(selectedStudentLedger.student) || selectedStudentLedger.villageCategory} •
                      Adm: {selectedStudentLedger.student.admissionNo}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase text-blue-200 block">
                      Net Pending
                    </span>
                    <span className="text-base font-black text-amber-300">
                      ₹{selectedStudentLedger.pendingTotal.toLocaleString('en-IN')}
                    </span>
                    <a
                      href={buildWhatsAppUrl(
                        selectedStudentLedger.student.guardianPhone,
                        `📌 *फीस विवरण / मांग-पत्र — Madani Memorial Public School, Nagora*\n\nप्रिय अभिभावक *${selectedStudentLedger.student.fatherName || 'जी'}*,\nविद्यार्थी: *${selectedStudentLedger.student.firstName} ${selectedStudentLedger.student.lastName}* (${selectedStudentLedger.student.className}, ग्राम: ${selectedStudentLedger.villageCategory})\n• कुल देय शुल्क: *₹${selectedStudentLedger.netAnnualPayable.toLocaleString('en-IN')}*\n• अब तक जमा: *₹${selectedStudentLedger.totalPaid.toLocaleString('en-IN')}*\n• शेष बकाया राशि: *₹${selectedStudentLedger.pendingTotal.toLocaleString('en-IN')}*\n\nकृपया समय पर बकाया शुल्क जमा कराने का कष्ट करें। धन्यवाद! 🙏`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black shadow-2xs"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>📲 WhatsApp</span>
                    </a>
                  </div>
                </div>

                {/* Direct Village Category & Class Selector on the Counter */}
                <div className="grid grid-cols-2 gap-2 bg-white/10 p-2 rounded-xl">
                  <div>
                    <label className="block text-[10px] font-bold text-amber-300 mb-0.5">
                      {lang === 'hi'
                        ? 'गाँव कैटेगरी बदलें (Change Category)'
                        : 'Student Village Category'}
                    </label>
                    <select
                      value={selectedStudentLedger.villageCategory}
                      onChange={(e) =>
                        handleUpdateStudentVillageCategory(
                          selectedStudentLedger.student.id,
                          e.target.value
                        )
                      }
                      className="w-full px-2 py-1 rounded-lg bg-white text-slate-900 text-xs font-extrabold"
                    >
                      {villageCategories.map((cat) => {
                        const feeForCls =
                          cat.classFees?.[selectedStudentLedger.student.className] ||
                          0;
                        return (
                          <option key={cat.id} value={cat.name}>
                            {cat.name} (₹{feeForCls.toLocaleString('en-IN')})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-blue-200 mb-0.5">
                      {lang === 'hi' ? 'कक्षा बदलें (Change Class)' : 'Student Class'}
                    </label>
                    <select
                      value={selectedStudentLedger.student.className}
                      onChange={(e) =>
                        handleUpdateStudentClassInFinance(
                          selectedStudentLedger.student.id,
                          e.target.value
                        )
                      }
                      className="w-full px-2 py-1 rounded-lg bg-white text-slate-900 text-xs font-extrabold"
                    >
                      {coreDirectory.classes.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="bg-white/10 rounded-lg p-1.5">
                    <span className="text-blue-200 block text-[10px]">
                      {selectedStudentLedger.villageCategory} Class Fee
                    </span>
                    <span className="font-bold">
                      ₹{selectedStudentLedger.classAnnualFee.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="bg-white/10 rounded-lg p-1.5">
                    <span className="text-amber-200 block text-[10px]">
                      Last Dues
                    </span>
                    <span className="font-bold text-amber-300">
                      ₹{selectedStudentLedger.lastDues.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="bg-white/10 rounded-lg p-1.5">
                    <span className="text-emerald-200 block text-[10px]">
                      Paid So Far
                    </span>
                    <span className="font-bold text-emerald-300">
                      ₹{selectedStudentLedger.totalPaid.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Quick Fill Preset Buttons (Auto-Capped to Remaining Pending Fee) */}
                {selectedStudentLedger.pendingTotal > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setTuitionAmount(
                          String(selectedStudentLedger.pendingTuition)
                        );
                        setPreviousDuesAmount(
                          String(selectedStudentLedger.pendingLastDues)
                        );
                      }}
                      className="px-2 py-1 rounded-md bg-white/15 hover:bg-white/25 text-[10px] font-bold cursor-pointer"
                    >
                      Full Pending (₹{selectedStudentLedger.pendingTotal.toLocaleString('en-IN')})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTuitionAmount(
                          String(Math.round(selectedStudentLedger.pendingTuition / 2))
                        );
                        setPreviousDuesAmount(
                          String(selectedStudentLedger.pendingLastDues)
                        );
                      }}
                      className="px-2 py-1 rounded-md bg-white/15 hover:bg-white/25 text-[10px] font-bold cursor-pointer"
                    >
                      50% Pending + Last Dues
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const oneThird = Math.min(
                          selectedStudentLedger.pendingTuition,
                          Math.round(selectedStudentLedger.classAnnualFee / 3)
                        );
                        setTuitionAmount(String(oneThird));
                        setPreviousDuesAmount('0');
                      }}
                      className="px-2 py-1 rounded-md bg-white/15 hover:bg-white/25 text-[10px] font-bold cursor-pointer"
                    >
                      1/3rd Term (₹
                      {Math.min(
                        selectedStudentLedger.pendingTuition,
                        Math.round(selectedStudentLedger.classAnnualFee / 3)
                      ).toLocaleString('en-IN')}
                      )
                    </button>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-emerald-500/25 border border-emerald-300/40 text-emerald-100 text-xs font-extrabold flex items-center justify-between gap-2">
                    <span>
                      ✅ पूर्ण शुल्क जमा (FULLY PAID — ₹0 बकाया)। इस छात्र की कोई कक्षा फीस बाकी नहीं है।
                    </span>
                    {selectedStudentLedger.totalPaid >
                      selectedStudentLedger.netAnnualPayable && (
                      <button
                        type="button"
                        onClick={() =>
                          handleFixOverpaidStudentReceipts(
                            selectedStudentLedger.student.id
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black shrink-0 hover:bg-amber-300 cursor-pointer"
                      >
                        Fix Overpaid (₹{selectedStudentLedger.totalPaid.toLocaleString('en-IN')} → ₹{selectedStudentLedger.netAnnualPayable.toLocaleString('en-IN')})
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Overpaid / Duplicate Receipt Alert Banner if any student has totalPaid > netAnnualPayable */}
            {overpaidLedgers.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-[#D90429] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-black text-[#D90429] flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {lang === 'hi'
                        ? `⚠️ अधिक फीस जमा (Over-Collection) चेतावनी: ${overpaidLedgers.length} छात्र`
                        : `⚠️ Over-Collection Detected (${overpaidLedgers.length} Student)`}
                    </p>
                    <p className="text-[11px] text-slate-700 mt-0.5">
                      नीचे दिए गए छात्र की निर्धारित वार्षिक फीस से अधिक रसीदें कट गई हैं। 1-क्लिक में अतिरिक्त/डुप्लीकेट रसीद हटाकर हिसाब ठीक करें:
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {overpaidLedgers.map((item) => (
                    <div
                      key={item.student.id}
                      className="flex items-center justify-between gap-2 bg-white p-2 rounded-xl border border-rose-200 text-xs"
                    >
                      <div>
                        <span className="font-black text-slate-900">
                          {item.student.firstName} {item.student.lastName}
                        </span>{' '}
                        <span className="text-slate-600">
                          (पिता: {item.student.fatherName || '-'} • पता: {getStudentAddressLabel(item.student) || item.villageCategory} • {item.student.className})
                        </span>
                        <div className="text-[11px] font-bold text-[#D90429]">
                          निर्धारित फीस: ₹{item.netAnnualPayable.toLocaleString('en-IN')} | जमा हो गई: ₹{item.totalPaid.toLocaleString('en-IN')} (अतिरिक्त: ₹{(item.totalPaid - item.netAnnualPayable).toLocaleString('en-IN')})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleFixOverpaidStudentReceipts(item.student.id)
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#D90429] hover:bg-rose-700 text-white text-[11px] font-black shrink-0 cursor-pointer shadow-sm"
                      >
                        1-Click हिसाब ठीक करें (Fix to ₹{item.netAnnualPayable.toLocaleString('en-IN')})
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Itemized Fee Heads Inputs with Max Limit Guards */}
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    1. Class & Category Fee (₹)
                  </label>
                  {selectedStudentLedger && (
                    <span className="text-[10px] font-extrabold text-[#0018A8]">
                      Max: ₹{maxAllowedTuition.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  max={selectedStudentLedger ? maxAllowedTuition : undefined}
                  value={tuitionAmount}
                  onChange={(e) => setTuitionAmount(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border bg-white text-sm font-bold ${
                    isOverCollectingTuition
                      ? 'border-[#D90429] ring-2 ring-rose-200 text-[#D90429]'
                      : 'border-slate-300 text-slate-900'
                  }`}
                />
                {isOverCollectingTuition && (
                  <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-[#D90429]">
                    <span>शेष फीस ₹{maxAllowedTuition} से अधिक नहीं हो सकती!</span>
                    <button
                      type="button"
                      onClick={() => setTuitionAmount(String(maxAllowedTuition))}
                      className="underline font-black cursor-pointer"
                    >
                      ₹{maxAllowedTuition} सेट करें
                    </button>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-amber-800">
                    2. Last Session Dues / पिछला बकाया (₹)
                  </label>
                  <select
                    value={previousDuesSession}
                    onChange={(e) => setPreviousDuesSession(e.target.value)}
                    className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-[10px] font-extrabold text-amber-950"
                    title="पुराने सत्र का नाम चुनें (Select Old Session Name)"
                  >
                    <option value="2025-26">सत्र 2025-26</option>
                    <option value="2024-25">सत्र 2024-25</option>
                    <option value="2023-24">सत्र 2023-24</option>
                    <option value="2022-23">सत्र 2022-23</option>
                    <option value="Old Session">Old Session</option>
                  </select>
                </div>
                <input
                  type="number"
                  min={0}
                  value={previousDuesAmount}
                  onChange={(e) => setPreviousDuesAmount(e.target.value)}
                  placeholder="पिछले सत्र का बकाया ₹"
                  className="w-full px-3 py-2 rounded-xl border border-amber-400 bg-amber-50/70 text-sm font-black text-amber-950 focus:ring-2 focus:ring-amber-500"
                />
                <span className="block text-[9px] font-bold text-amber-800 mt-0.5">
                  ✓ रसीद में &ldquo;Last Session Dues ({previousDuesSession})&rdquo; नाम सहित जुड़ेगा
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  3. Other / Misc Fee (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={otherAmount}
                  onChange={(e) => setOtherAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#D90429] mb-1">
                  4. Less: Discount / छूट (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-rose-50/50 text-sm font-black text-[#D90429]"
                />
              </div>

              <div className="col-span-2 grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Other Fee Label (विवरण)
                  </label>
                  <input
                    type="text"
                    value={otherLabel}
                    onChange={(e) => setOtherLabel(e.target.value)}
                    placeholder="Exam / ID / Tie-Belt / Fine"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Extra Transport / Bus (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={transportAmount}
                    onChange={(e) => setTransportAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            {/* Installment, Payment Mode, Back-Date Receipt Date & Custom Receipt No */}
            <div className="grid grid-cols-2 gap-2.5 bg-blue-50/50 p-3 rounded-2xl border border-blue-200/80">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Installment Title
                </label>
                <select
                  value={installmentLabel}
                  onChange={(e) => setInstallmentLabel(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="1st Installment">1st Installment</option>
                  <option value="2nd Installment">2nd Installment</option>
                  <option value="3rd Installment">3rd Installment</option>
                  <option value="Full Session Fee">Full Session Fee</option>
                  <option value="Monthly Fee">Monthly Fee</option>
                  <option value="Last Year Dues">Last Year Dues</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(
                      e.target.value as
                        | 'CASH'
                        | 'UPI'
                        | 'BANK_TRANSFER'
                        | 'CHEQUE'
                    )
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="CASH">Cash (नकद)</option>
                  <option value="UPI">UPI / Online</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-extrabold text-[#D90429] mb-1">
                  📅 रसीद दिनांक (Back-Date / Today)
                </label>
                <input
                  type="date"
                  value={paymentDateInput}
                  onChange={(e) => setPaymentDateInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border-2 border-blue-300 bg-white text-xs font-mono font-bold text-[#0B1D51]"
                  title="यहाँ से आप आज की या पिछली किसी भी तारीख (Back-Date) की रसीद बना सकते हैं"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#0018A8] mb-1">
                  Receipt No. (Auto / Custom)
                </label>
                <input
                  type="text"
                  value={customReceiptNoInput}
                  onChange={(e) => setCustomReceiptNoInput(e.target.value)}
                  placeholder="Auto (या पुरानी रसीद नं. लिखें)"
                  className="w-full px-2.5 py-2 rounded-xl border border-blue-200 bg-white text-xs font-mono font-bold"
                />
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
              <label className="block text-[11px] font-extrabold text-[#0B1D51]">
                📝 भुगतान विवरण / अभिभावक हिसाब नोट (Payment Note &amp; Full Hisab Description)
              </label>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="अभिभावक का पूरा हिसाब लिखें — भुगतान किसे दिया, कब दिया, स्थान, समय, व्यक्ति का नाम, UPI/Cheque विवरण आदि... (यह रसीद PDF व Text के अंत में दिखाई देगा)"
                className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs text-slate-900 leading-relaxed resize-y"
              />
            </div>

            {/* Net Payable Summary Bar */}
            <div
              className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                isOverCollectingTuition ||
                isOverCollectingLastDues ||
                isOverCollectingTotal
                  ? 'bg-rose-50 border-[#D90429]'
                  : 'bg-emerald-50 border-emerald-200'
              }`}
            >
              <div>
                <span
                  className={`text-[11px] font-bold uppercase block ${
                    isOverCollectingTuition ||
                    isOverCollectingLastDues ||
                    isOverCollectingTotal
                      ? 'text-[#D90429]'
                      : 'text-emerald-700'
                  }`}
                >
                  {isOverCollectingTuition ||
                  isOverCollectingLastDues ||
                  isOverCollectingTotal
                    ? '⚠️ राशि शेष बकाया से अधिक है (Over-Collection Blocked)'
                    : 'Net Amount to Collect'}
                </span>
                <span
                  className={`text-2xl font-black ${
                    isOverCollectingTuition ||
                    isOverCollectingLastDues ||
                    isOverCollectingTotal
                      ? 'text-[#D90429]'
                      : 'text-emerald-800'
                  }`}
                >
                  ₹{currentNetPayable.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-semibold text-slate-500 block">
                  Balance After Payment
                </span>
                <span className="text-sm font-black text-amber-700">
                  ₹{currentBalanceAfter.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={
                savingFee ||
                isAlreadyFullyPaid ||
                isOverCollectingTuition ||
                isOverCollectingLastDues ||
                isOverCollectingTotal
              }
              className={`w-full py-3 rounded-xl text-xs font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-2 transition ${
                savingFee ||
                isAlreadyFullyPaid ||
                isOverCollectingTuition ||
                isOverCollectingLastDues ||
                isOverCollectingTotal
                  ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#D90429] to-[#0018A8] hover:opacity-95 text-white cursor-pointer'
              }`}
            >
              {savingFee ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  डेटाबेस में सेव हो रहा है... (Saving to Database)
                </>
              ) : isAlreadyFullyPaid ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {lang === 'hi'
                    ? 'पूरी फीस जमा है — कोई बकाया नहीं (Fully Paid)'
                    : 'Student Fee Already 100% Paid (₹0 Due)'}
                </>
              ) : isOverCollectingTuition ||
                isOverCollectingLastDues ||
                isOverCollectingTotal ? (
                <>
                  <AlertCircle className="w-4 h-4" />
                  {lang === 'hi'
                    ? `बकाया (₹${maxCollectibleTotal.toLocaleString('en-IN')}) से अधिक फीस जमा करना प्रतिबंधित है`
                    : `Blocked: Exceeds Max Pending (₹${maxCollectibleTotal.toLocaleString('en-IN')})`}
                </>
              ) : editingReceiptId ? (
                <>
                  <Save className="w-4 h-4" />
                  {lang === 'hi'
                    ? 'फीस रसीद अपडेट करें (Update Receipt)'
                    : 'Update & Save Fee Receipt'}
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4" />
                  {lang === 'hi'
                    ? 'फीस जमा करें एवं रसीद प्रिंट करें'
                    : 'Collect Fee & Print Itemized Receipt'}
                </>
              )}
            </button>
          </form>

          {/* Right 7 Cols: Recent Receipts Ledger with Edit, Delete & Print */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  {lang === 'hi'
                    ? 'फीस रसीद रजिस्टर (Edit / Update / Print Daybook)'
                    : 'Fee Receipts Daybook (Edit / Update / Print)'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Super Admin can Edit, Update, Delete or Print (A4 / 80mm) any receipt
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  <option value="ALL">All Villages</option>
                  {villageCategories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  <option value="ALL">All Classes</option>
                  {coreDirectory.classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="relative w-44">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search receipt / student..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-2.5 px-3">Receipt / Date</th>
                    <th className="py-2.5 px-3">Student & Village Category</th>
                    <th className="py-2.5 px-3">Breakdown</th>
                    <th className="py-2.5 px-3 text-right">Net Paid</th>
                    <th className="py-2.5 px-3 text-right">Edit / Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredFeeRecords.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-12 text-center text-slate-400"
                      >
                        No fee receipts found.
                      </td>
                    </tr>
                  ) : (
                    filteredFeeRecords.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3">
                          <span className="font-mono font-bold text-[#0018A8] block">
                            {r.receiptNo}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatDateDMY(r.paymentDate)} • {r.paymentMode}
                          </span>
                          {r.isSiblingCombined && (
                            <span className="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-bold">
                              SIBLING COMBINED
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-bold text-slate-900">
                            {r.studentName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {r.className} •{' '}
                            <span className="font-bold text-[#0018A8]">
                              {r.routeName || 'Nagora'}
                            </span>
                          </p>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-600">
                          <div className="flex flex-wrap gap-1">
                            {r.tuitionAmount ? (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100">
                                Fee: ₹{r.tuitionAmount}
                              </span>
                            ) : null}
                            {r.previousDuesAmount ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800">
                                Dues: ₹{r.previousDuesAmount}
                              </span>
                            ) : null}
                            {r.otherAmount ? (
                              <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">
                                Other: ₹{r.otherAmount}
                              </span>
                            ) : null}
                            {r.discountAmount ? (
                              <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                                Disc: -₹{r.discountAmount}
                              </span>
                            ) : null}
                          </div>
                          {r.remarks?.trim() && (
                            <p
                              className="mt-1 text-[10px] text-amber-900 bg-amber-50/90 border border-amber-200 rounded px-1.5 py-0.5 line-clamp-2 max-w-[260px]"
                              title={r.remarks}
                            >
                              📝 {r.remarks}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <span className="font-black text-emerald-700 text-sm block">
                            ₹{Number(r.amount).toLocaleString('en-IN')}
                          </span>
                          {r.balanceAfterPayment !== undefined && (
                            <span className="text-[10px] text-amber-700">
                              Bal: ₹{r.balanceAfterPayment}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {(() => {
                              const stObj = studentsData.students.find(
                                (s) => s.id === r.studentId
                              );
                              const phone = stObj?.guardianPhone || '';
                              const ledger = studentLedgerMap.get(r.studentId);
                              const bal =
                                r.balanceAfterPayment !== undefined
                                  ? r.balanceAfterPayment
                                  : ledger?.pendingTotal ?? 0;
                              const waReceiptMsg =
                                `✅ *आधिकारिक फीस रसीद (OFFICIAL FEE RECEIPT)*\n` +
                                `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                                `• रसीद क्र. (Receipt No): *${r.receiptNo}*\n` +
                                `• दिनांक (Date): *${formatDateDMY(r.paymentDate)}*\n` +
                                `• विद्यार्थी (Student): *${r.studentName}* (${r.className})\n` +
                                `• पिता का नाम (Father): *${stObj?.fatherName || '—'}*\n` +
                                `• ग्राम कैटेगरी (Village): *${r.routeName || 'Nagora'}*\n` +
                                (r.tuitionAmount
                                  ? `• शिक्षण शुल्क (Tuition Fee): ₹${Number(r.tuitionAmount).toLocaleString('en-IN')}\n`
                                  : '') +
                                (r.previousDuesAmount
                                  ? `• पिछला बकाया (Last Dues): ₹${Number(r.previousDuesAmount).toLocaleString('en-IN')}\n`
                                  : '') +
                                (r.otherAmount
                                  ? `• अन्य शुल्क (${r.otherLabel || 'Other'}): ₹${Number(r.otherAmount).toLocaleString('en-IN')}\n`
                                  : '') +
                                (r.discountAmount
                                  ? `• विशेष छूट (Discount): -₹${Number(r.discountAmount).toLocaleString('en-IN')}\n`
                                  : '') +
                                `• *कुल जमा राशि (Net Paid): ₹${Number(r.amount).toLocaleString('en-IN')}* (${r.paymentMode})\n` +
                                `• शेष बकाया (Balance Due): *₹${Number(bal).toLocaleString('en-IN')}*\n` +
                                (r.remarks?.trim()
                                  ? `\n📝 *भुगतान विवरण / हिसाब नोट (Payment Note):*\n${r.remarks.trim()}\n`
                                  : '') +
                                `\nधन्यवाद! 🙏`;
                              return (
                                <>
                                  <a
                                    href={buildWhatsAppUrl(phone, waReceiptMsg)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1 transition shadow-2xs"
                                    title="Share Fee Receipt directly on Parent's WhatsApp"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    <span>WhatsApp</span>
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(waReceiptMsg);
                                      showToast(`रसीद ${r.receiptNo} का पूरा Text व हिसाब नोट कॉपी हो गया!`, 'success');
                                    }}
                                    className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition cursor-pointer"
                                    title="Copy Full Receipt Text with Payment Note"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => handleEditFeeReceipt(r)}
                              className="p-1.5 bg-blue-50 hover:bg-[#0018A8] hover:text-white text-[#0018A8] rounded-lg transition cursor-pointer"
                              title="Edit / Update Fee Receipt"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrintReceipt(r, 'A4')}
                              className="px-2 py-1 bg-slate-100 hover:bg-[#0018A8] hover:text-white text-slate-700 rounded-lg text-[10px] font-bold transition cursor-pointer"
                              title="Print Official A4 Receipt"
                            >
                              A4
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrintReceipt(r, 'THERMAL')}
                              className="px-2 py-1 bg-amber-50 hover:bg-amber-600 hover:text-white text-amber-800 rounded-lg text-[10px] font-bold transition cursor-pointer"
                              title="Print 80mm POS Thermal Slip"
                            >
                              80mm
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteFeeReceipt(r.id, r.receiptNo)
                              }
                              className="p-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 rounded-lg transition cursor-pointer"
                              title="Delete Receipt"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: SIBLINGS / FAMILY COMBINED FEE RECEIPT
         ===================================================================== */}
      {subTab === 'siblings' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-black text-[#0B1D51] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#D90429]" />
                  {lang === 'hi'
                    ? 'भाई-बहन संयुक्त फीस कलेक्शन एवं फैमिली रसीद (Siblings Combined Receipt)'
                    : 'Siblings / Family Combined Fee Receipt Generator'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Auto-detect brothers & sisters or select manually — change any sibling&apos;s Village Category (Nagora, Palwada, Badagara, Nogawa, Babarda) and their Class-Wise fee loads automatically!
                </p>
              </div>
            </div>

            {/* Family Auto-Selector (Mobile No. Only) + Class-Wise Manual Sibling Adder */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-amber-50/50 p-4 rounded-2xl border-2 border-blue-200/80">
              <div className="lg:col-span-5 space-y-1.5">
                <label className="block text-xs font-extrabold text-[#0B1D51]">
                  {lang === 'hi'
                    ? '1. मोबाइल नंबर / मैन्युअल ग्रुप से जुड़े भाई-बहन चुनें (केवल Mobile No. आधारित)'
                    : '1. Select Sibling Group (Matched strictly by Mobile No. or Manual Group)'}
                </label>
                <select
                  value={selectedFamilyKey}
                  onChange={(e) => handleSelectFamilyGroup(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-blue-300 bg-white text-xs font-bold text-slate-900"
                >
                  <option value="">
                    -- मोबाइल नं. से जुड़े भाई-बहन चुनें ({detectedFamilies.length} Sibling Groups) --
                  </option>
                  {detectedFamilies.map((fam) => (
                    <option key={fam.key} value={fam.key}>
                      📞 {fam.phone || fam.familyId} —{' '}
                      {fam.students
                        .map((s) => `${s.firstName} ${s.lastName} [${s.className}]`)
                        .join(' + ')}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-600">
                  ✓ यहाँ माता-पिता के नाम से नहीं, केवल <strong>एक समान मोबाइल नंबर</strong> या आपके द्वारा <strong>मैन्युअल जोड़े गए भाई-बहन</strong> ही दिखते हैं।
                </p>
              </div>

              <div className="lg:col-span-7 space-y-1.5">
                <label className="block text-xs font-extrabold text-[#0B1D51]">
                  {lang === 'hi'
                    ? '2. मैन्युअल रूप से कक्षा (Class) चुनें → छात्र का नाम चुनें → भाई-बहन जोड़ें'
                    : '2. Manually Select Class → Select Student Name → Add as Sibling'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  {/* Step A: Select Class */}
                  <div className="sm:col-span-4">
                    <select
                      value={siblingClassFilter}
                      onChange={(e) => {
                        setSiblingClassFilter(e.target.value);
                        setSiblingAddStudentId('');
                      }}
                      className="w-full px-3 py-2.5 rounded-xl border border-indigo-300 bg-white text-xs font-extrabold text-[#0018A8]"
                    >
                      <option value="ALL">सभी कक्षाएं (All Classes)</option>
                      {coreDirectory.classes.map((c) => (
                        <option key={c.id} value={c.name}>
                          कक्षा: {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Step B: Select Student from that Class */}
                  <div className="sm:col-span-5">
                    <select
                      value={siblingAddStudentId}
                      onChange={(e) => setSiblingAddStudentId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                    >
                      <option value="">
                        -- छात्र का नाम चुनें ({
                          studentsData.students.filter(
                            (s) =>
                              s.status !== 'TC_ISSUED' &&
                              (siblingClassFilter === 'ALL' || s.className === siblingClassFilter)
                          ).length
                        }{' '}
                        Students) --
                      </option>
                      {studentsData.students
                        .filter(
                          (s) =>
                            s.status !== 'TC_ISSUED' &&
                            (siblingClassFilter === 'ALL' || s.className === siblingClassFilter)
                        )
                        .map((s) => {
                          const l = studentLedgerMap.get(s.id);
                          return (
                            <option key={s.id} value={s.id}>
                              {formatStudentOptionLabel(s, {
                                includePhone: true,
                                villageFallback: l?.villageCategory || 'Nagora',
                              })}
                            </option>
                          );
                        })}
                    </select>
                  </div>

                  {/* Step C: Add Sibling Button */}
                  <div className="sm:col-span-3">
                    <button
                      type="button"
                      onClick={handleAddManualSibling}
                      className="w-full h-full px-3 py-2.5 bg-gradient-to-r from-[#0018A8] to-[#0B1D51] hover:opacity-95 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'भाई/बहन जोड़ें' : 'Add Sibling'}</span>
                    </button>
                  </div>
                </div>

                {/* Permanent Save Manual Sibling Link Bar */}
                {manualSiblingIds.length >= 2 && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-blue-200/80">
                    <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                      <input
                        type="text"
                        value={siblingLinkPhoneInput}
                        onChange={(e) => setSiblingLinkPhoneInput(e.target.value)}
                        placeholder="समान मोबाइल नं. दें (वैकल्पिक, जैसे 9876543210)"
                        className="flex-1 h-8 px-2.5 rounded-lg border border-blue-300 bg-white text-xs font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveManualSiblingsPermanently}
                      className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'hi'
                          ? `इन ${manualSiblingIds.length} छात्रों को स्थायी भाई-बहन (Sibling Group) के रूप में सेव करें`
                          : `Save these ${manualSiblingIds.length} students as Permanent Siblings`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Sibling Items Editable Table */}
            {activeSiblingItems.length === 0 ? (
              <div className="py-12 text-center border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 text-xs">
                Select a sibling family above or add 2+ brothers/sisters
                manually to prepare a combined family fee receipt.
              </div>
            ) : (
              <div className="space-y-4">
                {/* Family Lump-Sum Partial Payment Auto-Distributor Bar */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 via-emerald-50 to-blue-50 border-2 border-emerald-300 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold text-[#0B1D51]">
                      💡 अभिभावक (Parents) आज कुल कितनी राशि जमा कर रहे हैं? (आंशिक भुगतान / Partial Payment):
                    </p>
                    <p className="text-[11px] text-slate-600">
                      नीचे हर बच्चे के <strong>&ldquo;आज जमा राशि (Paid Now ₹)&rdquo;</strong> बॉक्स में अलग-अलग राशि भरें, या यहाँ परिवार की कुल जमा राशि लिखकर <strong>&ldquo;सभी बच्चों में बाँटें&rdquo;</strong> दबाएँ — बाकी शेष राशि अपने-आप अगली रसीद के बकाया में चली जाएगी!
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="flex items-center gap-1.5 bg-white border-2 border-emerald-500 rounded-xl px-2.5 py-1">
                      <span className="text-xs font-extrabold text-emerald-800">आज कुल जमा ₹:</span>
                      <input
                        type="number"
                        min={0}
                        value={familyLumpSumInput}
                        onChange={(e) => setFamilyLumpSumInput(e.target.value)}
                        placeholder="जैसे 15000"
                        className="w-28 font-mono font-black text-sm text-emerald-900 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDistributeFamilyLumpSum()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      सभी बच्चों में बाँटें (Auto-Split)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const half = Math.round(siblingGrandTotalPayable / 2);
                        setFamilyLumpSumInput(String(half));
                        handleDistributeFamilyLumpSum(half);
                      }}
                      className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      50% जमा करें (₹{Math.round(siblingGrandTotalPayable / 2).toLocaleString('en-IN')})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFamilyLumpSumInput(String(siblingGrandTotalPayable));
                        handleDistributeFamilyLumpSum(siblingGrandTotalPayable);
                      }}
                      className="px-3 py-2 rounded-xl bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-extrabold cursor-pointer"
                    >
                      100% पूरी जमा (₹{siblingGrandTotalPayable.toLocaleString('en-IN')})
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto border-2 border-slate-200 rounded-2xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#0B1D51] text-white text-[11px] font-bold uppercase">
                        <th className="py-3 px-3">Sibling &amp; Class</th>
                        <th className="py-3 px-2">Village Category (गाँव)</th>
                        <th className="py-3 px-2 text-right">Total Pending</th>
                        <th className="py-3 px-2">Class &amp; Cat. Fee (₹)</th>
                        <th className="py-3 px-2">
                          <div className="flex flex-col gap-0.5">
                            <span>Old Session Dues (₹)</span>
                            <select
                              value={siblingPreviousDuesSession}
                              onChange={(e) =>
                                setSiblingPreviousDuesSession(e.target.value)
                              }
                              className="px-1 py-0.5 rounded bg-amber-300 text-slate-950 text-[10px] font-black"
                            >
                              <option value="2025-26">सत्र 2025-26</option>
                              <option value="2024-25">सत्र 2024-25</option>
                              <option value="2023-24">सत्र 2023-24</option>
                              <option value="Old Session">Old Session</option>
                            </select>
                          </div>
                        </th>
                        <th className="py-3 px-2">Other Fee (₹)</th>
                        <th className="py-3 px-2">Discount (₹)</th>
                        <th className="py-3 px-2 text-right">कुल देय (Net Payable)</th>
                        <th className="py-3 px-2.5 bg-emerald-700 text-amber-200">
                          आज जमा राशि (Paid Now ₹)
                        </th>
                        <th className="py-3 px-3 text-right bg-amber-700 text-white">
                          अगली रसीद हेतु शेष बकाया
                        </th>
                        <th className="py-3 px-2 text-center">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {activeSiblingItems.map((item) => {
                        const l = studentLedgerMap.get(item.studentId);
                        const netPayableBefore =
                          item.totalPayableBeforePayment ?? item.netAmount;
                        return (
                          <tr key={item.studentId} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3">
                              <p className="font-black text-slate-900">
                                {item.studentName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {item.className} • Adm: {item.admissionNo}
                              </p>
                            </td>
                            <td className="py-2.5 px-2">
                              <select
                                value={l?.villageCategory || 'Nagora'}
                                onChange={async (e) => {
                                  const newCat = e.target.value;
                                  await handleUpdateStudentVillageCategory(
                                    item.studentId,
                                    newCat
                                  );
                                  const { categoryClassFee } =
                                    getCategoryClassFee(newCat, item.className);
                                  updateSiblingDraftField(
                                    item.studentId,
                                    'tuitionAmount',
                                    categoryClassFee
                                  );
                                }}
                                className="px-2 py-1.5 rounded-lg border border-blue-200 bg-blue-50/50 text-[#0018A8] font-bold text-xs"
                              >
                                {villageCategories.map((cat) => (
                                  <option key={cat.id} value={cat.name}>
                                    {cat.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold text-rose-600">
                              ₹{l ? l.pendingTotal.toLocaleString('en-IN') : 0}
                            </td>
                            <td className="py-2.5 px-2">
                              <input
                                type="number"
                                min={0}
                                value={item.tuitionAmount}
                                onChange={(e) =>
                                  updateSiblingDraftField(
                                    item.studentId,
                                    'tuitionAmount',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-22 px-2 py-1.5 rounded-lg border border-slate-300 font-bold text-xs"
                              />
                            </td>
                            <td className="py-2.5 px-2">
                              <input
                                type="number"
                                min={0}
                                value={item.previousDuesAmount}
                                onChange={(e) =>
                                  updateSiblingDraftField(
                                    item.studentId,
                                    'previousDuesAmount',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-20 px-2 py-1.5 rounded-lg border border-amber-300 bg-amber-50/40 font-bold text-xs"
                              />
                            </td>
                            <td className="py-2.5 px-2">
                              <input
                                type="number"
                                min={0}
                                value={item.otherAmount}
                                onChange={(e) =>
                                  updateSiblingDraftField(
                                    item.studentId,
                                    'otherAmount',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-18 px-2 py-1.5 rounded-lg border border-slate-300 font-bold text-xs"
                              />
                            </td>
                            <td className="py-2.5 px-2">
                              <input
                                type="number"
                                min={0}
                                value={item.discountAmount}
                                onChange={(e) =>
                                  updateSiblingDraftField(
                                    item.studentId,
                                    'discountAmount',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-20 px-2 py-1.5 rounded-lg border border-rose-300 bg-rose-50/50 text-[#D90429] font-black text-xs"
                              />
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-black text-[#0B1D51]">
                              ₹{netPayableBefore.toLocaleString('en-IN')}
                            </td>
                            {/* NEW COLUMN: How much parent is actually paying TODAY for this sibling */}
                            <td className="py-2.5 px-2.5 bg-emerald-50/70">
                              <input
                                type="number"
                                min={0}
                                max={netPayableBefore}
                                value={item.netAmount}
                                onChange={(e) =>
                                  updateSiblingDraftField(
                                    item.studentId,
                                    'paidNowAmount',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-24 px-2.5 py-1.5 rounded-lg border-2 border-emerald-600 bg-white text-emerald-800 font-mono font-black text-sm shadow-2xs"
                              />
                            </td>
                            {/* NEW COLUMN: Remaining Balance carried forward to NEXT receipt */}
                            <td className="py-2.5 px-3 text-right bg-amber-50/60">
                              <span
                                className={`font-mono font-black text-sm block ${
                                  (item.balanceAfterPayment || 0) > 0
                                    ? 'text-[#D90429]'
                                    : 'text-emerald-700'
                                }`}
                              >
                                ₹{Number(item.balanceAfterPayment || 0).toLocaleString('en-IN')}
                              </span>
                              <span className="text-[10px] font-bold text-amber-800">
                                {(item.balanceAfterPayment || 0) > 0
                                  ? 'Next Receipt Due'
                                  : 'Fully Paid ✓'}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  handleRemoveSiblingFromList(item.studentId)
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 font-extrabold text-xs border-t-2 border-slate-300">
                        <td colSpan={6} className="py-2.5 px-3 text-right text-[#0B1D51]">
                          कुल परिवार योग ({activeSiblingItems.length} भाई-बहन):
                        </td>
                        <td className="py-2.5 px-2 text-rose-700 font-mono">
                          -₹{siblingGrandTotalDiscount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-[#0B1D51]">
                          ₹{siblingGrandTotalPayable.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-2.5 bg-emerald-100 text-emerald-900 font-mono text-sm">
                          आज जमा: ₹{siblingGrandTotalNet.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right bg-amber-100 text-[#D90429] font-mono text-sm">
                          शेष बकाया: ₹{siblingGrandTotalBalanceNext.toLocaleString('en-IN')}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Combined Family Checkout Footer */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-emerald-50/80 border-2 border-emerald-300 p-4 rounded-2xl">
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Installment / Receipt Title
                    </label>
                    <input
                      type="text"
                      value={siblingInstallmentLabel}
                      onChange={(e) =>
                        setSiblingInstallmentLabel(e.target.value)
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={siblingPaymentMode}
                      onChange={(e) =>
                        setSiblingPaymentMode(
                          e.target.value as
                            | 'CASH'
                            | 'UPI'
                            | 'BANK_TRANSFER'
                            | 'CHEQUE'
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    >
                      <option value="CASH">Cash (नकद)</option>
                      <option value="UPI">UPI / Online</option>
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CHEQUE">Cheque</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-extrabold text-[#D90429] mb-1">
                      📅 रसीद दिनांक (Back-Date)
                    </label>
                    <input
                      type="date"
                      value={siblingPaymentDateInput}
                      onChange={(e) =>
                        setSiblingPaymentDateInput(e.target.value)
                      }
                      className="w-full px-2.5 py-2 rounded-xl border-2 border-blue-300 bg-white text-xs font-mono font-bold text-[#0B1D51]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-[#0018A8] mb-1">
                      Receipt No (Auto / Custom)
                    </label>
                    <input
                      type="text"
                      value={siblingCustomReceiptNo}
                      onChange={(e) =>
                        setSiblingCustomReceiptNo(e.target.value)
                      }
                      placeholder="Auto / Custom Rcpt"
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold"
                    />
                  </div>
                  <div className="md:col-span-12">
                    <label className="block text-[11px] font-extrabold text-[#0B1D51] mb-1">
                      📝 पारिवारिक भुगतान विवरण / हिसाब नोट (Family Payment Note &amp; Full Hisab — किसे दिया, कब दिया, स्थान, समय, व्यक्ति का विवरण)
                    </label>
                    <textarea
                      rows={2}
                      value={siblingRemarks}
                      onChange={(e) => setSiblingRemarks(e.target.value)}
                      placeholder="पूरा हिसाब लिखें — भुगतान किसे दिया, कब दिया, स्थान, समय, व्यक्ति का नाम आदि... (यह रसीद PDF व WhatsApp Text के अंत में दिखाई देगा)"
                      className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs text-slate-900 leading-relaxed resize-y"
                    />
                  </div>
                  <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-4 border-t border-emerald-200 pt-3">
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-bold text-slate-600 block">
                        कुल देय (Net Payable):{' '}
                        <strong className="font-mono text-slate-900">
                          ₹{siblingGrandTotalPayable.toLocaleString('en-IN')}
                        </strong>
                        {siblingGrandTotalDiscount > 0 && (
                          <span className="text-[#D90429] ml-1.5">
                            (छूट: -₹{siblingGrandTotalDiscount.toLocaleString('en-IN')})
                          </span>
                        )}
                      </span>
                      <span className="text-xl font-black text-emerald-800 block">
                        आज जमा (Paid Today): ₹{siblingGrandTotalNet.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs font-extrabold text-[#D90429] bg-amber-100 px-2 py-0.5 rounded-md inline-block">
                        अगली रसीद हेतु शेष बकाया (Remaining Balance): ₹
                        {siblingGrandTotalBalanceNext.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const firstStu = studentsData.students.find(
                          (s) => s.id === activeSiblingItems[0]?.studentId
                        );
                        const famPhone = firstStu?.guardianPhone || '';
                        const sibLines = activeSiblingItems
                          .map(
                            (it, i) =>
                              `${i + 1}. *${it.studentName}* (${it.className}): आज जमा ₹${Number(it.netAmount).toLocaleString('en-IN')} | शेष ₹${Number(it.balanceAfterPayment || 0).toLocaleString('en-IN')}`
                          )
                          .join('\n');
                        const famWaMsg =
                          `👨‍👩‍👧‍👦 *भाई-बहन संयुक्त फीस रसीद विवरण (SIBLING COMBINED FEE RECEIPT)*\n` +
                          `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                          `प्रिय अभिभावक *${firstStu?.fatherName || 'जी'}*,\n` +
                          `आपके बच्चों का संयुक्त शुल्क विवरण:\n${sibLines}\n\n` +
                          `• कुल देय राशि: *₹${siblingGrandTotalPayable.toLocaleString('en-IN')}*\n` +
                          `• *आज कुल जमा (Paid Today): ₹${siblingGrandTotalNet.toLocaleString('en-IN')}*\n` +
                          `• अगली रसीद हेतु शेष बकाया: *₹${siblingGrandTotalBalanceNext.toLocaleString('en-IN')}*\n` +
                          (siblingRemarks.trim()
                            ? `\n📝 *भुगतान विवरण / हिसाब नोट (Payment Note):*\n${siblingRemarks.trim()}\n`
                            : '') +
                          `\nधन्यवाद! 🙏`;
                        return (
                          <a
                            href={buildWhatsAppUrl(famPhone, famWaMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>📲 WhatsApp पर भेजें</span>
                          </a>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={handleCollectCombinedSiblingFees}
                        className="px-5 py-3 bg-gradient-to-r from-[#D90429] to-[#0018A8] text-white rounded-xl text-xs font-black uppercase shadow-md hover:opacity-95 flex items-center gap-2 cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        {lang === 'hi'
                          ? 'संयुक्त रसीद जारी करें'
                          : 'Generate Combined Receipt'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Super Admin Combined Sibling Receipts Daybook (Print / Edit / Delete) */}
            {financeData.feeRecords.some((r) => r.isSiblingCombined) && (
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <h4 className="text-xs font-black text-[#0B1D51] uppercase tracking-wider">
                  {lang === 'hi'
                    ? 'जारी की गई भाई-बहन संयुक्त रसीदें (Super Admin Edit / Print / Delete)'
                    : 'Issued Combined Sibling Receipts (Super Admin Edit / Print / Delete)'}
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                        <th className="py-2 px-3">Receipt No &amp; Date</th>
                        <th className="py-2 px-3">Sibling Student</th>
                        <th className="py-2 px-3">Old Session Dues</th>
                        <th className="py-2 px-3 text-right">Paid Amount</th>
                        <th className="py-2 px-3 text-right">Actions (Edit / Print / Delete)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {financeData.feeRecords
                        .filter((r) => r.isSiblingCombined)
                        .slice(0, 25)
                        .map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-mono font-bold text-[#0018A8]">
                              {r.receiptNo}{' '}
                              <span className="text-slate-400 font-normal">
                                ({r.paymentDate})
                              </span>
                            </td>
                            <td className="py-2 px-3 font-bold text-slate-900">
                              {r.studentName} ({r.className})
                            </td>
                            <td className="py-2 px-3 text-amber-800 font-semibold">
                              ₹{Number(r.previousDuesAmount || 0).toLocaleString('en-IN')}{' '}
                              ({r.previousDuesSession || '2025-26'})
                            </td>
                            <td className="py-2 px-3 text-right font-black text-emerald-700">
                              ₹{Number(r.amount || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditFeeReceipt(r)}
                                  className="p-1.5 rounded-lg bg-blue-50 text-[#0018A8] hover:bg-[#0018A8] hover:text-white cursor-pointer"
                                  title="Edit Receipt"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePrintCombinedSiblingReceipt(r, 'A4')
                                  }
                                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-[#0018A8] hover:text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Print Family A4
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteFeeReceipt(r.id, r.receiptNo)
                                  }
                                  className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white cursor-pointer"
                                  title="Delete Receipt"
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
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: STUDENT VILLAGE CATEGORY, FEE LEDGER, LAST DUES & DEFAULTERS
         ===================================================================== */}
      {subTab === 'dues' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-[#0B1D51]">
                {lang === 'hi'
                  ? 'छात्रवार गाँव कैटेगरी (Nagora, Palwada, Badagara, Nogawa, Babarda), कक्षा फीस, पिछला बकाया एवं डिफ़ॉल्टर रजिस्टर'
                  : 'Student Village Category, Class-Wise Fee, Last Dues & Defaulters Register'}
              </h3>
              <p className="text-xs text-slate-500">
                Select any student&apos;s Village Category or Class below — their Class-Wise Category Fee automatically updates!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/40 text-xs font-bold text-[#0018A8]"
              >
                <option value="ALL">All Village Categories</option>
                {villageCategories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
              >
                <option value="ALL">All Classes</option>
                {coreDirectory.classes.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 text-[#D90429] border border-rose-200 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyDefaulters}
                  onChange={(e) => setOnlyDefaulters(e.target.checked)}
                  className="rounded text-[#D90429]"
                />
                Defaulters Only (Due &gt; ₹0)
              </label>

              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student / father / village..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <button
                type="button"
                onClick={() => setBulkDemandPrintOpen(true)}
                disabled={filteredDuesLedger.filter((i) => i.pendingTotal > 0).length === 0}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] hover:brightness-110 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {lang === 'hi'
                    ? `बल्क Demand Slips Multi-Print (${filteredDuesLedger.filter((i) => i.pendingTotal > 0).length})`
                    : `Bulk Demand Slips Multi-Print (${filteredDuesLedger.filter((i) => i.pendingTotal > 0).length})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setBulkDemandQueueOpen((prev) => !prev)}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>
                  🚀 सभी बकायादारों को एक साथ WhatsApp डिमांड भेजें (
                  {filteredDuesLedger.filter((i) => i.pendingTotal > 0).length})
                </span>
              </button>
            </div>
          </div>

          {/* Bulk WhatsApp Fee Demand Notice Queue Panel */}
          {bulkDemandQueueOpen &&
            (() => {
              const defaultersList = filteredDuesLedger.filter(
                (i) => i.pendingTotal > 0
              );
              const sentCount = defaultersList.filter(
                (i) => sentDemandIds[i.student.id]
              ).length;
              const nextDefaulter =
                defaultersList.find((i) => !sentDemandIds[i.student.id]) || null;

              const buildDemandMsg = (item: (typeof defaultersList)[number]) => {
                const st = item.student;
                return (
                  `📌 *फीस बकाया मांग-पत्र (FEE DEMAND RECEIPT / NOTICE)*\n` +
                  `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                  `प्रिय अभिभावक *${st.fatherName || 'जी'}*,\n` +
                  `आपके पाल्य *${st.firstName} ${st.lastName}* (कक्षा: *${st.className}*, Adm No: *${st.admissionNo}*, ग्राम कैटेगरी: *${item.villageCategory}*) का शुल्क बकाया विवरण:\n\n` +
                  `• निर्धारित वार्षिक शुल्क: *₹${item.classAnnualFee.toLocaleString('en-IN')}*\n` +
                  `• पिछला बकाया (Last Dues): *₹${item.lastDues.toLocaleString('en-IN')}*\n` +
                  `• कुल छूट (Discount): *-₹${(item.concessionDiscount + item.fixedDiscount + item.receiptDiscountsTotal).toLocaleString('en-IN')}*\n` +
                  `• कुल देय शुल्क (Net Payable): *₹${item.netAnnualPayable.toLocaleString('en-IN')}*\n` +
                  `• अब तक जमा शुल्क (Paid): *₹${item.totalPaid.toLocaleString('en-IN')}*\n` +
                  `• ⚠️ *शेष बकाया राशि (Pending Due): ₹${item.pendingTotal.toLocaleString('en-IN')}*\n\n` +
                  `कृपया विद्यालय कार्यालय में शीघ्र बकाया शुल्क जमा कराकर रसीद प्राप्त करें। धन्यवाद! 🙏`
                );
              };

              return (
                <div className="m-4 p-4 rounded-2xl bg-gradient-to-r from-emerald-950 via-[#075E54] to-[#0B1D51] text-white border-2 border-amber-400 shadow-lg space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                        BULK FEE DEMAND WHATSAPP SENDER (बल्क बकाया मांग-पत्र कतार)
                      </span>
                      <h4 className="text-sm font-black mt-1">
                        🚀 कुल {defaultersList.length} बकायादार अभिभावकों को क्रम से WhatsApp डिमांड नोटिस भेजें (भेजे गए: {sentCount} / {defaultersList.length})
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSentDemandIds({})}
                        className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
                      >
                        रीसेट (Reset)
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkDemandQueueOpen(false)}
                        className="p-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {nextDefaulter ? (
                    <div className="bg-white text-slate-900 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1 flex-1">
                        <p className="text-xs font-black text-[#0B1D51]">
                          अगला बकायादार #{sentCount + 1}: {nextDefaulter.student.firstName}{' '}
                          {nextDefaulter.student.lastName} ({nextDefaulter.student.className} ·{' '}
                          {nextDefaulter.villageCategory}) — पिता:{' '}
                          {nextDefaulter.student.fatherName || '—'} · 📞{' '}
                          <span className="font-mono text-[#D90429]">
                            {nextDefaulter.student.guardianPhone || 'No Phone'}
                          </span>{' '}
                          · बकाया: ₹{nextDefaulter.pendingTotal.toLocaleString('en-IN')}
                        </p>
                        <pre className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2 whitespace-pre-wrap font-sans max-h-28 overflow-y-auto">
                          {buildDemandMsg(nextDefaulter)}
                        </pre>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={buildWhatsAppUrl(
                            nextDefaulter.student.guardianPhone,
                            buildDemandMsg(nextDefaulter)
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            setSentDemandIds((prev) => ({
                              ...prev,
                              [nextDefaulter.student.id]: true,
                            }))
                          }
                          className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-2 shadow-md"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>📲 WhatsApp डिमांड नोटिस भेजें व अगले पर जाएँ →</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setSentDemandIds((prev) => ({
                              ...prev,
                              [nextDefaulter.student.id]: true,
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
                      ✅ सभी {defaultersList.length} बकायादार अभिभावकों को WhatsApp मांग-पत्र भेजे जा चुके हैं!
                    </div>
                  )}
                </div>
              );
            })()}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-3 px-3">Student & Father</th>
                  <th className="py-3 px-2">Class (Edit)</th>
                  <th className="py-3 px-2">
                    Village Category (Nagora/Palwada...)
                  </th>
                  <th className="py-3 px-2">Class-Wise Fee (Edit/Auto)</th>
                  <th className="py-3 px-2">Last Dues (पिछला बकाया)</th>
                  <th className="py-3 px-2">Fixed Discount (छूट)</th>
                  <th className="py-3 px-2 text-right">Net Payable</th>
                  <th className="py-3 px-2 text-right">Paid</th>
                  <th className="py-3 px-2 text-right">Pending Due</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredDuesLedger.map((item) => {
                  const st = item.student;
                  const waDemandMessage =
                    `📌 *फीस बकाया मांग-पत्र (FEE DEMAND RECEIPT)*\n` +
                    `🏫 *${coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora'}*\n\n` +
                    `प्रिय अभिभावक *${st.fatherName || 'जी'}*,\n` +
                    `आपके पाल्य *${st.firstName} ${st.lastName}* (${st.className}, ग्राम कैटेगरी: ${item.villageCategory}, Adm No: ${st.admissionNo}) का शुल्क विवरण:\n` +
                    `• निर्धारित वार्षिक शुल्क: ₹${item.classAnnualFee.toLocaleString('en-IN')}\n` +
                    `• पिछला बकाया (Last Dues): ₹${item.lastDues.toLocaleString('en-IN')}\n` +
                    `• कुल छूट (Discount): -₹${(item.concessionDiscount + item.fixedDiscount + item.receiptDiscountsTotal).toLocaleString('en-IN')}\n` +
                    `• कुल देय शुल्क (Net Payable): ₹${item.netAnnualPayable.toLocaleString('en-IN')}\n` +
                    `• अब तक जमा शुल्क (Paid): ₹${item.totalPaid.toLocaleString('en-IN')}\n` +
                    `• ⚠️ *शेष बकाया राशि (Pending Due): ₹${item.pendingTotal.toLocaleString('en-IN')}*\n\n` +
                    `कृपया शीघ्र जमा कराएं। धन्यवाद! 🙏`;

                  return (
                    <tr key={st.id} className="hover:bg-slate-50/90">
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-slate-900">
                          {st.firstName} {st.lastName}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          पिता (F): <span className="font-semibold text-slate-800">{st.fatherName || '-'}</span>
                          {(getStudentAddressLabel(st) || item.villageCategory) && (
                            <span className="text-slate-500">
                              {' '}· 📍 {getStudentAddressLabel(st) || item.villageCategory}
                            </span>
                          )}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">
                          Adm: {st.admissionNo}{st.rollNo ? ` • Roll: ${st.rollNo}` : ''}
                        </p>
                      </td>

                      {/* Direct Class Edit Dropdown */}
                      <td className="py-2.5 px-2">
                        <select
                          value={st.className}
                          onChange={(e) =>
                            handleUpdateStudentClassInFinance(
                              st.id,
                              e.target.value
                            )
                          }
                          className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-800"
                        >
                          {coreDirectory.classes.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Direct Village Category Assignment Dropdown */}
                      <td className="py-2.5 px-2">
                        <select
                          value={item.villageCategory}
                          onChange={(e) =>
                            handleUpdateStudentVillageCategory(
                              st.id,
                              e.target.value
                            )
                          }
                          className="px-2.5 py-1 rounded-lg border border-blue-300 bg-blue-50/50 text-[11px] font-extrabold text-[#0018A8]"
                        >
                          {villageCategories.map((cat) => {
                            const fee = cat.classFees?.[st.className] || 0;
                            return (
                              <option key={cat.id} value={cat.name}>
                                {cat.name} (₹{fee.toLocaleString('en-IN')})
                              </option>
                            );
                          })}
                        </select>
                      </td>

                      {/* Auto Class-Wise Category Fee (Also Editable for Custom Override) */}
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            key={`${st.id}_${item.villageCategory}_${st.className}_${item.classAnnualFee}`}
                            defaultValue={item.classAnnualFee}
                            onBlur={(e) => {
                              const val = Number(e.target.value || 0);
                              if (val !== item.classAnnualFee) {
                                handleUpdateStudentCustomFee(st.id, val);
                              }
                            }}
                            className="w-24 px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-extrabold text-[#0B1D51]"
                            title="Auto-loaded from Village Category × Class Matrix (Edit to override for this student)"
                          />
                        </div>
                      </td>

                      {/* Direct Editable Last Year Dues */}
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          key={`dues_${st.id}_${item.lastDues}`}
                          defaultValue={item.lastDues}
                          onBlur={(e) =>
                            handleUpdateStudentLastDues(
                              st.id,
                              Number(e.target.value || 0)
                            )
                          }
                          className="w-20 px-2 py-1 rounded-lg border border-amber-300 bg-amber-50/40 text-xs font-bold text-amber-900"
                          title="Enter Last Session Pending Dues & click outside to save"
                        />
                      </td>

                      {/* Direct Editable Fixed Discount */}
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          key={`disc_${st.id}_${item.fixedDiscount}`}
                          defaultValue={item.fixedDiscount}
                          onBlur={(e) =>
                            handleUpdateStudentFixedDiscount(
                              st.id,
                              Number(e.target.value || 0)
                            )
                          }
                          className="w-20 px-2 py-1 rounded-lg border border-rose-200 bg-rose-50/40 text-xs font-bold text-[#D90429]"
                          title="Enter Fixed Annual Discount & click outside to save"
                        />
                        {item.concessionDiscount > 0 && (
                          <span className="block text-[9px] text-rose-600">
                            +{st.concessionPercent}% (₹{item.concessionDiscount})
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-2 text-right font-bold text-slate-900">
                        ₹{item.netAnnualPayable.toLocaleString('en-IN')}
                      </td>

                      <td className="py-2.5 px-2 text-right font-bold text-emerald-700">
                        ₹{item.totalPaid.toLocaleString('en-IN')}
                      </td>

                      <td className="py-2.5 px-2 text-right">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-black ${
                            item.pendingTotal > 0
                              ? 'bg-rose-50 text-[#D90429]'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          ₹{item.pendingTotal.toLocaleString('en-IN')}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectStudentForCollection(st.id);
                              setSubTab('collect');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#0018A8] hover:bg-[#0B1D51] text-white text-[10px] font-bold cursor-pointer"
                            title="Collect Fee for this Student"
                          >
                            Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintDemandNotice(st.id)}
                            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer"
                            title="Print Fee Demand Bill / Reminder Slip"
                          >
                            <BellRing className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={buildWhatsAppUrl(
                              st.guardianPhone,
                              waDemandMessage
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              setSentDemandIds((prev) => ({
                                ...prev,
                                [st.id]: true,
                              }))
                            }
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black inline-flex items-center gap-1 shadow-2xs"
                            title="Send Itemized Fee Demand Notice on WhatsApp"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>WhatsApp डिमांड</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: VILLAGE CATEGORY (NAGORA, PALWADA, BADAGARA, NOGAWA, BABARDA) × CLASS FEE MATRIX
         ===================================================================== */}
      {subTab === 'structures' && (
        <div className="space-y-6">
          {/* SECTION A: VILLAGE CATEGORY × CLASS-WISE FEE MATRIX EDITOR */}
          <div className="bg-white rounded-2xl border-2 border-[#0018A8]/20 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-black text-[#0B1D51] flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#D90429]" />
                  {lang === 'hi'
                    ? 'गाँव कैटेगरी के अनुसार कक्षावार फीस चार्ट (Nagora, Palwada, Badagara, Nogawa, Babarda)'
                    : 'Village Category × Class-Wise Automatic Fee Matrix'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Edit the exact Class-Wise Annual Fee for each Village Category below. When a student&apos;s village category & class are selected, this fee loads automatically!
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetDefaultVillageMatrix}
                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {lang === 'hi'
                  ? 'डिफ़ॉल्ट गाँव कैटेगरी फीस रीस्टोर करें'
                  : 'Load Default 5 Villages × Class Fees'}
              </button>
            </div>

            {/* Add / Edit Village Category Form */}
            <form
              onSubmit={handleSaveOrUpdateVillageCategory}
              className="flex flex-wrap items-end gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80"
            >
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {editingCatId
                    ? 'Edit Village / Category Name *'
                    : 'Add New Village / Fee Category *'}
                </label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. Nagora, Palwada, Badagara, Nogawa, Babarda..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Description / Hindi Name
                </label>
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="e.g. पलवाड़ा रूट / कैटेगरी"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0018A8] hover:bg-[#0B1D51] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {editingCatId ? (
                  <>
                    <Save className="w-3.5 h-3.5" /> Update Category
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" /> Add Village Category
                  </>
                )}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setNewCatName('');
                    setNewCatDesc('');
                  }}
                  className="px-3 py-2 bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </form>

            {/* Matrix Table: Rows = Classes, Columns = Village Categories */}
            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0B1D51] text-white text-xs">
                    <th className="py-3 px-4 font-black">Class / कक्षा</th>
                    {villageCategories.map((cat) => (
                      <th
                        key={cat.id}
                        className="py-3 px-3 text-center min-w-[140px]"
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="font-black text-amber-300">
                            {cat.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setNewCatName(cat.name);
                              setNewCatDesc(cat.description || '');
                            }}
                            className="p-1 rounded hover:bg-white/15 text-blue-200 cursor-pointer"
                            title={`Edit ${cat.name}`}
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteVillageCategory(cat.id, cat.name)
                            }
                            className="p-1 rounded hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                            title={`Delete ${cat.name}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="block text-[10px] font-normal text-blue-200">
                          {cat.description || 'Annual Fee (₹)'}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {coreDirectory.classes.map((cls) => (
                    <tr key={cls.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-black text-[#0B1D51] bg-slate-50/70">
                        {cls.name}
                      </td>
                      {villageCategories.map((cat) => {
                        const cellVal =
                          cat.classFees?.[cls.name] ??
                          getCategoryClassFee(cat.name, cls.name)
                            .categoryClassFee;
                        return (
                          <td
                            key={`${cat.id}_${cls.name}`}
                            className="py-2 px-3 text-center"
                          >
                            <div className="inline-flex items-center gap-1">
                              <span className="text-slate-400 font-bold">₹</span>
                              <input
                                type="number"
                                min={0}
                                key={`${cat.id}_${cls.name}_${cellVal}`}
                                defaultValue={cellVal}
                                onBlur={(e) => {
                                  const nextVal = Number(e.target.value || 0);
                                  if (nextVal !== cellVal) {
                                    handleUpdateCategoryClassFeeCell(
                                      cat.id,
                                      cls.name,
                                      nextVal
                                    );
                                  }
                                }}
                                className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 focus:border-[#0018A8] text-center font-extrabold text-slate-900 bg-white"
                              />
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION B: BUS ROUTES & VEHICLE MASTER (WITH EDIT / UPDATE) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveOrUpdateTransportRoute}
              className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-3 h-fit"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
                  <Bus className="w-4 h-4 text-[#D90429]" />
                  {editingRouteId
                    ? 'Edit Bus Route / Vehicle'
                    : lang === 'hi'
                    ? 'बस रूट एवं वाहन विवरण जोड़ें'
                    : 'Add / Edit Bus Transport Route'}
                </h3>
                {editingRouteId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRouteId(null);
                      setRouteName('');
                      setVehicleNo('');
                      setDriverName('');
                      setDriverPhone('');
                      setRouteStops('');
                      setRouteMonthlyFee('');
                    }}
                    className="text-xs text-rose-600 font-bold"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Route / Village Name *
                </label>
                <input
                  type="text"
                  required
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="e.g. Palwada - Badagara Route"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Monthly Bus Fee (₹)
                  </label>
                  <input
                    type="number"
                    value={routeMonthlyFee}
                    onChange={(e) => setRouteMonthlyFee(e.target.value)}
                    placeholder="e.g. 300"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Bus / Vehicle No
                  </label>
                  <input
                    type="text"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                    placeholder="MP-11-P-1234"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Driver Name
                  </label>
                  <input
                    type="text"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder="Driver Name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Driver Mobile
                  </label>
                  <input
                    type="text"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Stops / Villages (Comma separated)
                </label>
                <input
                  type="text"
                  value={routeStops}
                  onChange={(e) => setRouteStops(e.target.value)}
                  placeholder="Nagora, Palwada, Badagara, Nogawa, Babarda..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#D90429] hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
              >
                {editingRouteId ? 'Update Bus Route' : 'Save Transport Route'}
              </button>
            </form>

            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900">
                  Configured Bus Routes & Vehicles (Edit / Update / Delete)
                </h3>
                <span className="text-xs text-slate-500">
                  {coreDirectory.transportRoutes.length} Active Routes
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                      <th className="py-2.5 px-3">Route Name & Vehicle</th>
                      <th className="py-2.5 px-3">Village Stops</th>
                      <th className="py-2.5 px-3 text-right">Monthly Fee</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {coreDirectory.transportRoutes.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3">
                          <p className="font-bold text-slate-900">
                            {r.routeName}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {r.vehicleNo || 'Bus'} • {r.driverName || 'Driver'} (
                            {r.driverPhone || '-'})
                          </p>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {(r.stops || []).join(', ') || '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#0018A8]">
                          ₹{Number(r.monthlyFee || 0).toLocaleString('en-IN')}/mo
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRouteId(r.id);
                                setRouteName(r.routeName);
                                setVehicleNo(r.vehicleNo || '');
                                setDriverName(r.driverName || '');
                                setDriverPhone(r.driverPhone || '');
                                setRouteStops((r.stops || []).join(', '));
                                setRouteMonthlyFee(String(r.monthlyFee || 0));
                              }}
                              className="p-1.5 rounded-lg bg-blue-50 text-[#0018A8] hover:bg-[#0018A8] hover:text-white cursor-pointer"
                              title="Edit Route"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                saveCoreDirectory({
                                  ...coreDirectory,
                                  transportRoutes:
                                    coreDirectory.transportRoutes.filter(
                                      (x) => x.id !== r.id
                                    ),
                                })
                              }
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white cursor-pointer"
                              title="Delete Route"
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
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: SCHOOL EXPENSES (WITH SUPER ADMIN EDIT & DELETE)
         ===================================================================== */}
      {subTab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddOrUpdateExpense}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4 h-fit"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingExpId
                  ? 'Edit & Update Expense Voucher'
                  : 'Record School Expense'}
              </h3>
              {editingExpId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingExpId(null);
                    setExpTitle('');
                    setExpAmount('');
                    setExpPaidTo('');
                  }}
                  className="text-xs text-rose-600 font-bold"
                >
                  Cancel
                </button>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expense Title *
              </label>
              <input
                type="text"
                required
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="e.g. Diesel for School Bus / Electricity Bill"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                >
                  <option value="Infrastructure">Infrastructure</option>
                  <option value="Transport Fuel">Transport / Bus Fuel</option>
                  <option value="Stationery">Stationery & Printing</option>
                  <option value="Electricity & Water">
                    Electricity & Water
                  </option>
                  <option value="Events">School Events</option>
                  <option value="Miscellaneous">Miscellaneous</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Paid To
                </label>
                <input
                  type="text"
                  value={expPaidTo}
                  onChange={(e) => setExpPaidTo(e.target.value)}
                  placeholder="Vendor Name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Mode
              </label>
              <select
                value={expMode}
                onChange={(e) => setExpMode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
            >
              {editingExpId ? 'Update Expense Voucher' : 'Record Expense Voucher'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                Expense Vouchers Ledger (Edit / Update / Delete)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Title</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Paid To</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {financeData.expenses.map((ex) => (
                    <tr key={ex.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 text-slate-500">{ex.date}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">
                        {ex.title}
                      </td>
                      <td className="py-2.5 px-4">{ex.category}</td>
                      <td className="py-2.5 px-4">{ex.paidTo}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-rose-700">
                        ₹{Number(ex.amount).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingExpId(ex.id);
                              setExpTitle(ex.title);
                              setExpCategory(ex.category);
                              setExpAmount(String(ex.amount));
                              setExpPaidTo(ex.paidTo);
                              setExpMode(ex.paymentMode);
                              setExpDate(ex.date);
                            }}
                            className="p-1.5 rounded-lg bg-blue-50 text-[#0018A8] hover:bg-[#0018A8] hover:text-white cursor-pointer"
                            title="Edit Expense"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              saveFinanceData({
                                ...financeData,
                                expenses: financeData.expenses.filter(
                                  (item) => item.id !== ex.id
                                ),
                              })
                            }
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white cursor-pointer"
                            title="Delete Expense"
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
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 7: ONLINE UPI FEE PAYMENTS (₹0 COMMISSION QR + 1-CLICK APPROVAL)
         ===================================================================== */}
      {subTab === 'online_pay' && <OnlinePaymentAdminPanel />}

      {/* =====================================================================
          TAB 6: STAFF PAYROLL & SALARY VOUCHERS (WITH SUPER ADMIN EDIT & DELETE)
         ===================================================================== */}
      {subTab === 'salaries' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            id="salary-payroll-form"
            onSubmit={handleAddOrUpdateSalary}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                {editingSalId
                  ? 'Edit & Update Staff Salary'
                  : existingSameMonthSlip
                  ? `➕ इसी माह में अगली किस्त (${salMonth} ${salYear})`
                  : 'Disburse Staff Salary'}
              </h3>
              {editingSalId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSalId(null);
                    setSalTeacherId('');
                    setSalYear(String(new Date().getFullYear()));
                    setSalBasic('');
                    setSalBonus('0');
                    setSalBonusReason('');
                    setSalDeduction('0');
                    setSalDeductionReason('');
                    setSalAutoDeductAbsent(true);
                    setSalDeductLeave(false);
                    setSalAdjustPrevBalance(false);
                    setSalPaidAmount('');
                    setSalPaidManuallyEdited(false);
                    setSalPaymentDate(new Date().toISOString().slice(0, 10));
                    setSalPaymentDescription('');
                    setSalUtr('');
                    setSalUnverifiedAck(false);
                  }}
                  className="text-xs text-rose-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Teacher / Staff *
              </label>
              <select
                required={!editingSalId}
                value={salTeacherId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSalTeacherId(id);
                  setSalUnverifiedAck(false);
                  setSalPaidManuallyEdited(false);
                  setSalPaidAmount('');
                  setSalAdjustPrevBalance(false);
                  const t = coreDirectory.teachers.find((tc) => tc.id === id);
                  if (t?.salary !== undefined) setSalBasic(String(t.salary));
                  else setSalBasic('');
                  if (t?.payoutDetails?.preferredMode === 'UPI') setSalMode('UPI');
                  else if (t?.payoutDetails?.preferredMode === 'BANK_TRANSFER') setSalMode('BANK_TRANSFER');
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              >
                <option value="">-- Choose Staff --</option>
                {coreDirectory.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.designation || 'Teacher'}) — ₹{(t.salary || 0).toLocaleString('en-IN')}
                    {t.payoutDetails?.verificationStatus === 'VERIFIED' ? ' ✓' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Salary Month (माह)
                </label>
                <select
                  value={salMonth}
                  onChange={(e) => {
                    setSalMonth(e.target.value);
                    setSalPaidManuallyEdited(false);
                    setSalPaidAmount('');
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  {ACADEMIC_SALARY_MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Year (वर्ष)
                </label>
                <select
                  value={salYear}
                  onChange={(e) => {
                    setSalYear(e.target.value);
                    setSalPaidManuallyEdited(false);
                    setSalPaidAmount('');
                  }}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold"
                >
                  {Array.from(
                    new Set([
                      String(new Date().getFullYear() - 1),
                      String(new Date().getFullYear()),
                      String(new Date().getFullYear() + 1),
                      salYear,
                    ])
                  )
                    .sort()
                    .map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {existingSameMonthSlip && sameMonthExistingSettlement ? (
              <div className="rounded-xl border-2 border-emerald-400 bg-gradient-to-br from-emerald-50 via-white to-blue-50/70 p-3.5 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-emerald-950 text-xs flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {existingSameMonthSlip.month} {existingSameMonthSlip.year} की स्लिप पहले से मौजूद है ({existingSameMonthSlip.voucherNo})
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      नीचे नया भुगतान भरने पर वह <strong>इसी माह की अगली किस्त (Part Payment)</strong> के रूप में जुड़ जाएगा — डुप्लिकेट सैलरी नहीं बनेगी।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const sal = existingSameMonthSlip;
                      const hasAutoMeta =
                        sal.absentDeduction !== undefined ||
                        sal.effectiveAbsentDays !== undefined;
                      const loadedExtra =
                        sal.extraDeduction !== undefined
                          ? sal.extraDeduction
                          : hasAutoMeta
                          ? Math.max(0, Number(sal.deductions || 0) - Number(sal.absentDeduction || 0))
                          : Number(sal.deductions || 0);
                      setEditingSalId(sal.id);
                      setSalTeacherId(sal.teacherId);
                      setSalMonth(sal.month);
                      setSalYear(sal.year || String(new Date().getFullYear()));
                      setSalBasic(String(sal.basicSalary));
                      setSalBonus(String(sal.bonus || 0));
                      setSalBonusReason(sal.bonusReason || '');
                      setSalDeduction(String(loadedExtra));
                      setSalDeductionReason(sal.deductionReason || '');
                      setSalAutoDeductAbsent(
                        hasAutoMeta
                          ? Number(sal.absentDeduction || 0) > 0 ||
                              Number(sal.effectiveAbsentDays || 0) === 0
                          : false
                      );
                      setSalDeductLeave(false);
                      setSalAdjustPrevBalance(Boolean(sal.previousBalanceAdjusted));
                      setSalPaidAmount(String(sal.netPaid ?? 0));
                      setSalPaidManuallyEdited(true);
                      setSalPaymentDate(
                        sal.paymentDate || new Date().toISOString().slice(0, 10)
                      );
                      setSalPaymentDescription(sal.paymentDescription || '');
                      setSalMode(sal.paymentMode);
                      setSalUtr(sal.utrNumber || '');
                      setSalUnverifiedAck(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-white border border-blue-300 text-[#0018A8] hover:bg-blue-50 text-[10px] font-extrabold whitespace-nowrap cursor-pointer"
                  >
                    Edit Slip
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-2">
                    <div className="text-[10px] font-bold text-slate-600">माह का वेतन</div>
                    <div className="font-mono font-black text-sm text-[#0018A8]">
                      ₹{sameMonthExistingSettlement.payable.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2">
                    <div className="text-[10px] font-bold text-emerald-800">पहले जमा</div>
                    <div className="font-mono font-black text-sm text-emerald-700">
                      ₹{sameMonthExistingSettlement.paid.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div
                    className={`rounded-lg border p-2 ${
                      sameMonthExistingSettlement.dueBalance > 0
                        ? 'bg-amber-50 border-amber-300'
                        : sameMonthExistingSettlement.advanceBalance > 0
                        ? 'bg-purple-50 border-purple-300'
                        : 'bg-emerald-50 border-emerald-300'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-slate-700">
                      {sameMonthExistingSettlement.advanceBalance > 0
                        ? 'एडवांस (Adv)'
                        : 'बाकी शेष (Due)'}
                    </div>
                    <div
                      className={`font-mono font-black text-sm ${
                        sameMonthExistingSettlement.dueBalance > 0
                          ? 'text-rose-700'
                          : sameMonthExistingSettlement.advanceBalance > 0
                          ? 'text-purple-800'
                          : 'text-emerald-700'
                      }`}
                    >
                      ₹
                      {(sameMonthExistingSettlement.advanceBalance > 0
                        ? sameMonthExistingSettlement.advanceBalance
                        : sameMonthExistingSettlement.dueBalance
                      ).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {sameMonthExistingInstallments.length > 0 && (
                  <div className="bg-white/90 rounded-lg border border-slate-200 p-2 space-y-1.5">
                    <div className="text-[10px] font-extrabold text-slate-600 uppercase tracking-wide">
                      इस माह की पिछली किस्तें ({sameMonthExistingInstallments.length})
                    </div>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {sameMonthExistingInstallments.map((inst, idx) => (
                        <div
                          key={inst.id}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-slate-50 border border-slate-200/80 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-extrabold text-[#0B1D51]">
                              किस्त #{idx + 1}
                            </span>{' '}
                            <span className="font-mono text-slate-500">
                              · {formatDateDMY(inst.paymentDate)}
                            </span>{' '}
                            <span className="text-[10px] font-bold text-slate-600">
                              ({inst.paymentMode})
                            </span>
                            {inst.description && (
                              <div className="text-[10px] text-amber-900 truncate">
                                📝 {inst.description}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono font-black text-emerald-700">
                              ₹{Number(inst.amount || 0).toLocaleString('en-IN')}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteSalaryInstallment(
                                  existingSameMonthSlip.id,
                                  inst.id
                                )
                              }
                              className="p-0.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white cursor-pointer"
                              title="यह किस्त हटाएं"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Fixed Monthly Salary / तय मासिक वेतन (₹) *
                </label>
                {liveSalaryCalc.fixedSalary > 0 && (
                  <span className="text-[10px] font-mono font-extrabold text-[#0018A8] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                    ₹{liveSalaryCalc.perDaySalary.toFixed(2)} / दिन ({liveSalaryCalc.daysInMonth} दिन)
                  </span>
                )}
              </div>
              <input
                type="number"
                required
                min={0}
                value={salBasic}
                onChange={(e) => setSalBasic(e.target.value)}
                placeholder="e.g. 15000"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold"
              />
            </div>

            {/* Automatic Attendance & Per-Day Absent Deduction Panel */}
            {selectedSalaryTeacher && (
              <div className="rounded-xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-blue-50/60 p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#0B1D51] flex items-center gap-1.5 text-[11px]">
                    <Calendar className="w-3.5 h-3.5 text-[#0018A8]" />
                    <span>
                      ऑटो उपस्थिति गणना ({salMonth} {salYear} · {liveSalaryCalc.daysInMonth} दिन)
                    </span>
                  </span>
                  <span className="text-[10px] font-mono font-bold text-slate-600">
                    दर: ₹{liveSalaryCalc.perDaySalary.toFixed(2)}/दिन
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5 text-center">
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 py-1 px-1">
                    <div className="text-[9px] font-bold text-emerald-700">Present</div>
                    <div className="text-xs font-mono font-black text-emerald-900">
                      {liveSalaryCalc.presentDays}
                    </div>
                  </div>
                  <div className="rounded-lg bg-rose-50 border border-rose-200 py-1 px-1">
                    <div className="text-[9px] font-bold text-rose-700">Absent</div>
                    <div className="text-xs font-mono font-black text-rose-800">
                      {liveSalaryCalc.absentDays}
                    </div>
                  </div>
                  <div className="rounded-lg bg-amber-50 border border-amber-200 py-1 px-1">
                    <div className="text-[9px] font-bold text-amber-800">Half Day</div>
                    <div className="text-xs font-mono font-black text-amber-900">
                      {liveSalaryCalc.halfDays}
                    </div>
                  </div>
                  <div className="rounded-lg bg-sky-50 border border-sky-200 py-1 px-1">
                    <div className="text-[9px] font-bold text-sky-700">Leave</div>
                    <div className="text-xs font-mono font-black text-sky-900">
                      {liveSalaryCalc.leaveDays}
                    </div>
                  </div>
                </div>

                {(liveSalaryCalc.absentDates.length > 0 ||
                  liveSalaryCalc.halfDayDates.length > 0 ||
                  liveSalaryCalc.leaveDates.length > 0) ? (
                  <div className="text-[10px] text-slate-700 bg-white/90 border border-slate-200 rounded-lg px-2 py-1 space-y-0.5">
                    {liveSalaryCalc.absentDates.length > 0 && (
                      <div>
                        <strong className="text-rose-700">Absent तारीख:</strong>{' '}
                        <span className="font-mono">{liveSalaryCalc.absentDates.join(', ')}</span>
                      </div>
                    )}
                    {liveSalaryCalc.halfDayDates.length > 0 && (
                      <div>
                        <strong className="text-amber-700">Half-Day (0.5 दिन) तारीख:</strong>{' '}
                        <span className="font-mono">{liveSalaryCalc.halfDayDates.join(', ')}</span>
                      </div>
                    )}
                    {liveSalaryCalc.leaveDates.length > 0 && (
                      <div>
                        <strong className="text-sky-700">Leave तारीख:</strong>{' '}
                        <span className="font-mono">{liveSalaryCalc.leaveDates.join(', ')}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-500">
                    {liveSalaryCalc.totalMarkedDays > 0
                      ? `✓ इस माह में कोई अनुपस्थिति (Absent/Half-Day) दर्ज नहीं है (${liveSalaryCalc.totalMarkedDays} दिन उपस्थिति दर्ज)।`
                      : 'इस माह में स्टाफ उपस्थिति रजिस्टर में कोई Absent दर्ज नहीं है (0 दिन कटौती)।'}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-indigo-200/80">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={salAutoDeductAbsent}
                      onChange={(e) => setSalAutoDeductAbsent(e.target.checked)}
                      className="accent-[#0018A8] cursor-pointer"
                    />
                    <span>Absent ऑटो काटें ({liveSalaryCalc.effectiveAbsentDays} दिन)</span>
                  </label>
                  {liveSalaryCalc.leaveDays > 0 && (
                    <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-sky-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={salDeductLeave}
                        onChange={(e) => setSalDeductLeave(e.target.checked)}
                        className="accent-sky-700 cursor-pointer"
                      />
                      <span>Leave ({liveSalaryCalc.leaveDays}d) भी काटें</span>
                    </label>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] font-extrabold bg-rose-50/90 border border-rose-200 rounded-lg px-2.5 py-1.5">
                  <span className="text-rose-900">ऑटो Absent कटौती (Absent Deduction):</span>
                  <span className="font-mono text-rose-700">
                    - ₹{liveSalaryCalc.absentDeduction.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            )}

            {/* Bonus & Extra Deduction */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-emerald-800">
                  Bonus / बोनस (+ ₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={salBonus}
                  onChange={(e) => setSalBonus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs font-mono font-bold text-emerald-900"
                />
                <input
                  type="text"
                  value={salBonusReason}
                  onChange={(e) => setSalBonusReason(e.target.value.slice(0, 60))}
                  placeholder="बोनस कारण (जैसे Extra Class)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-rose-800">
                  Extra Deduction / अतिरिक्त कटौती (- ₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={salDeduction}
                  onChange={(e) => setSalDeduction(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/40 text-xs font-mono font-bold text-rose-900"
                />
                <input
                  type="text"
                  value={salDeductionReason}
                  onChange={(e) => setSalDeductionReason(e.target.value.slice(0, 60))}
                  placeholder="कटौती कारण (जैसे Advance / Fine)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                />
              </div>
            </div>

            {/* Previous Running Balance Carry-Forward Card (when staff has prior Due or Advance) */}
            {selectedSalaryTeacher &&
              (selectedStaffPrevBalance.dueBalance > 0 ||
                selectedStaffPrevBalance.advanceBalance > 0) && (
                <div
                  className={`rounded-xl border-2 p-3 space-y-2 text-xs ${
                    selectedStaffPrevBalance.dueBalance > 0
                      ? 'bg-amber-50/90 border-amber-300'
                      : 'bg-purple-50/90 border-purple-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-slate-900 text-[11px]">
                      {selectedStaffPrevBalance.dueBalance > 0
                        ? '📌 पिछला बकाया शेष (Previous Due Balance)'
                        : '⚡ पिछला एडवांस शेष (Previous Advance Balance)'}
                    </span>
                    <span
                      className={`font-mono font-black text-xs ${
                        selectedStaffPrevBalance.dueBalance > 0
                          ? 'text-amber-800'
                          : 'text-purple-800'
                      }`}
                    >
                      {selectedStaffPrevBalance.dueBalance > 0
                        ? `+ ₹${selectedStaffPrevBalance.dueBalance.toLocaleString('en-IN')}`
                        : `- ₹${selectedStaffPrevBalance.advanceBalance.toLocaleString('en-IN')}`}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-[11px] font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={salAdjustPrevBalance}
                      onChange={(e) => {
                        setSalAdjustPrevBalance(e.target.checked);
                        setSalPaidManuallyEdited(false);
                      }}
                      className="accent-[#0018A8] cursor-pointer"
                    />
                    <span>
                      {selectedStaffPrevBalance.dueBalance > 0
                        ? `पिछला बकाया (+₹${selectedStaffPrevBalance.dueBalance.toLocaleString('en-IN')}) इस माह के वेतन में जोड़ें`
                        : `पिछला एडवांस (-₹${selectedStaffPrevBalance.advanceBalance.toLocaleString('en-IN')}) इस माह के वेतन से घटाएं`}
                    </span>
                  </label>
                </div>
              )}

            {/* Automatic Live Net Payable Salary Summary */}
            <div className="rounded-xl border-2 border-blue-300 bg-gradient-to-r from-blue-50 via-white to-indigo-50 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-700">
                <span>Fixed Monthly Salary (मूल वेतन)</span>
                <span className="font-mono font-bold">
                  ₹{liveSalaryCalc.fixedSalary.toLocaleString('en-IN')}
                </span>
              </div>
              {liveSalaryCalc.absentDeduction > 0 && (
                <div className="flex items-center justify-between text-[11px] text-rose-700 font-semibold">
                  <span>
                    Absent Deduction ({liveSalaryCalc.effectiveAbsentDays} दिन × ₹
                    {liveSalaryCalc.perDaySalary.toFixed(2)})
                  </span>
                  <span className="font-mono">
                    - ₹{liveSalaryCalc.absentDeduction.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              {liveSalaryCalc.extraDeduction > 0 && (
                <div className="flex items-center justify-between text-[11px] text-rose-700 font-semibold">
                  <span>
                    Extra Deduction{salDeductionReason.trim() ? ` (${salDeductionReason.trim()})` : ''}
                  </span>
                  <span className="font-mono">
                    - ₹{liveSalaryCalc.extraDeduction.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              {liveSalaryCalc.bonus > 0 && (
                <div className="flex items-center justify-between text-[11px] text-emerald-700 font-semibold">
                  <span>
                    Bonus / बोनस{salBonusReason.trim() ? ` (${salBonusReason.trim()})` : ''}
                  </span>
                  <span className="font-mono">
                    + ₹{liveSalaryCalc.bonus.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              {prevBalanceApplied !== 0 && (
                <div
                  className={`flex items-center justify-between text-[11px] font-semibold ${
                    prevBalanceApplied > 0 ? 'text-amber-800' : 'text-purple-800'
                  }`}
                >
                  <span>
                    {prevBalanceApplied > 0
                      ? 'पिछला बकाया जोड़ा गया (Prev Due)'
                      : 'पिछला एडवांस घटाया गया (Prev Advance)'}
                  </span>
                  <span className="font-mono">
                    {prevBalanceApplied > 0
                      ? `+ ₹${prevBalanceApplied.toLocaleString('en-IN')}`
                      : `- ₹${Math.abs(prevBalanceApplied).toLocaleString('en-IN')}`}
                  </span>
                </div>
              )}
              <div className="pt-1.5 border-t border-blue-200 flex items-center justify-between">
                <span className="text-xs font-black text-[#0B1D51]">
                  इस माह का कुल वेतन बना (Total Payable)
                </span>
                <span className="text-base font-mono font-black text-[#0018A8]">
                  ₹{effectiveTotalPayable.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
              </>
            )}

            {/* Actual Amount Paid Now + Automatic Due / Advance Balance */}
            {existingSameMonthSlip && sameMonthExistingSettlement ? (
              <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50/60 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <label className="text-xs font-black text-emerald-950">
                    नई किस्त / अगली भुगतान राशि (Part-Payment ₹) *
                  </label>
                  {sameMonthExistingSettlement.dueBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSalPaidAmount(String(sameMonthExistingSettlement.dueBalance));
                        setSalPaidManuallyEdited(false);
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer"
                    >
                      बाकी पूरा (₹{sameMonthExistingSettlement.dueBalance.toLocaleString('en-IN')})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  required
                  min={1}
                  value={
                    salPaidManuallyEdited
                      ? salPaidAmount
                      : String(sameMonthExistingSettlement.dueBalance)
                  }
                  onChange={(e) => {
                    setSalPaidManuallyEdited(true);
                    setSalPaidAmount(e.target.value);
                  }}
                  placeholder="जैसे 3500 (नई किस्त की राशि लिखें)"
                  className="w-full px-3 py-2 rounded-xl border-2 border-emerald-400 bg-white text-sm font-mono font-black text-emerald-800"
                />
                <div className="text-[11px] font-bold text-slate-700 bg-white/90 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                  <span>
                    पहले जमा ₹{sameMonthExistingSettlement.paid.toLocaleString('en-IN')} + नई किस्त ₹
                    {sameMonthPartPayAmount.toLocaleString('en-IN')}
                  </span>
                  <span className="font-mono font-black text-emerald-800">
                    = ₹{sameMonthNewTotalPaid.toLocaleString('en-IN')}
                  </span>
                </div>
                {sameMonthNewDue > 0 ? (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-amber-100/90 border border-amber-400 text-amber-950 text-xs font-black">
                    <span>⚠️ इस किस्त के बाद शेष बकाया (Remaining Due):</span>
                    <span className="font-mono text-sm text-rose-700">
                      ₹{sameMonthNewDue.toLocaleString('en-IN')}
                    </span>
                  </div>
                ) : sameMonthNewAdvance > 0 ? (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-purple-100/90 border border-purple-400 text-purple-950 text-xs font-black">
                    <span>⚡ अतिरिक्त भुगतान एडवांस में जुड़ेगा (Advance):</span>
                    <span className="font-mono text-sm text-purple-800">
                      ₹{sameMonthNewAdvance.toLocaleString('en-IN')}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-100/90 border border-emerald-300 text-emerald-900 text-[11px] font-extrabold">
                    <span>✓ इस किस्त के बाद माह का पूरा वेतन चुकता (Full Settled)</span>
                    <span className="font-mono">₹0 बकाया</span>
                  </div>
                )}
              </div>
            ) : (
            <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50/40 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <label className="text-xs font-black text-emerald-950">
                  अभी भुगतान राशि / Paid Amount (₹) *
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSalPaidAmount(String(effectiveTotalPayable));
                      setSalPaidManuallyEdited(false);
                    }}
                    className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer"
                  >
                    पूरा (₹{effectiveTotalPayable.toLocaleString('en-IN')})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSalPaidAmount('0');
                      setSalPaidManuallyEdited(true);
                    }}
                    className="px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 text-[10px] font-extrabold cursor-pointer"
                  >
                    ₹0 (Due)
                  </button>
                </div>
              </div>
              <input
                type="number"
                required
                min={0}
                value={salPaidManuallyEdited ? salPaidAmount : String(effectiveTotalPayable)}
                onChange={(e) => {
                  setSalPaidManuallyEdited(true);
                  setSalPaidAmount(e.target.value);
                }}
                placeholder="अभी जितना भुगतान कर रहे हैं वह राशि लिखें"
                className="w-full px-3 py-2 rounded-xl border-2 border-emerald-300 bg-white text-sm font-mono font-black text-emerald-800"
              />

              {/* Live Due / Advance / Settled Balance Banner */}
              {liveDueBalance > 0 ? (
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-amber-100/90 border border-amber-400 text-amber-950 text-xs font-black">
                  <span>⚠️ बकाया राशि (Due Balance — देना बाकी):</span>
                  <span className="font-mono text-sm text-rose-700">
                    ₹{liveDueBalance.toLocaleString('en-IN')}
                  </span>
                </div>
              ) : liveAdvanceBalance > 0 ? (
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-purple-100/90 border border-purple-400 text-purple-950 text-xs font-black">
                  <span>⚡ एडवांस राशि (Advance Balance — अग्रिम):</span>
                  <span className="font-mono text-sm text-purple-800">
                    ₹{liveAdvanceBalance.toLocaleString('en-IN')}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-100/90 border border-emerald-300 text-emerald-900 text-[11px] font-extrabold">
                  <span>✓ पूर्ण भुगतान (Full Settled)</span>
                  <span className="font-mono">₹0 बकाया / ₹0 एडवांस</span>
                </div>
              )}
            </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Date (भुगतान तारीख)
                </label>
                <input
                  type="date"
                  value={salPaymentDate}
                  onChange={(e) => setSalPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Mode (माध्यम)
                </label>
                <select
                  value={salMode}
                  onChange={(e) => {
                    setSalMode(e.target.value);
                    setSalUnverifiedAck(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                >
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT/IMPS)</option>
                  <option value="UPI">UPI / QR Code</option>
                  <option value="CASH">Cash (नकद)</option>
                  <option value="CHEQUE">Cheque (चेक)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                UTR / Txn Ref / Cheque No. (वैकल्पिक)
              </label>
              <input
                type="text"
                value={salUtr}
                onChange={(e) => setSalUtr(e.target.value.slice(0, 64))}
                placeholder="Optional UPI / Bank UTR / Cheque reference no."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
            </div>

            {/* Payment Description Box: When, Where, How Paid */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">
                भुगतान विवरण / Payment Description (कब, कहाँ, कैसे भुगतान किया)
              </label>
              <textarea
                rows={2}
                value={salPaymentDescription}
                onChange={(e) => setSalPaymentDescription(e.target.value.slice(0, 300))}
                placeholder="उदाहरण: 24 Dec को स्कूल ऑफिस में Principal द्वारा नकद ₹5,500 दिए गए, ₹180 अगले माह में जुड़ेंगे / PhonePe UPI से SBI खाते में भेजा गया..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-amber-50/30 text-xs leading-relaxed resize-y"
              />
              <div className="flex flex-wrap gap-1">
                {[
                  'स्कूल ऑफिस में नकद भुगतान किया गया',
                  'बैंक खाते में ऑनलाइन ट्रांसफर किया गया',
                  'UPI / PhonePe द्वारा भुगतान किया गया',
                ].map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() =>
                      setSalPaymentDescription((prev) =>
                        prev.trim() ? `${prev.trim()} · ${tpl}` : tpl
                      )
                    }
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-50 border border-slate-200 text-[10px] font-semibold text-slate-700 cursor-pointer"
                  >
                    + {tpl}
                  </button>
                ))}
              </div>
            </div>

            {/* Verified Direct Payout Destination Card */}
            {(() => {
              const selTeacher = coreDirectory.teachers.find((tc) => tc.id === salTeacherId);
              if (!selTeacher) return null;
              const payout = selTeacher.payoutDetails;
              const pm = getPayoutStatusMeta(payout?.verificationStatus);
              const isVerified = payout?.verificationStatus === 'VERIFIED';
              const cooling = isWithinCoolingOffWindow(payout?.lastChangedAt, 24);
              const coolingHours = getCoolingOffHoursRemaining(payout?.lastChangedAt, 24);
              const netAmount = existingSameMonthSlip
                ? sameMonthPartPayAmount
                : effectivePaidAmount;
              const upiUrl = isVerified
                ? buildSafeUpiPayUrl({
                    upiId: payout?.upiId,
                    payeeName: payout?.accountHolderName || selTeacher.name,
                    amount: netAmount,
                    note: `Salary ${salMonth} ${salYear}`,
                  })
                : null;
              const qrImg =
                payout?.upiQrUrl && isSafeQrImageUri(payout.upiQrUrl)
                  ? resolveMediaUri(payout.upiQrUrl, mediaCache)
                  : '';

              const copyText = async (field: string, val?: string) => {
                if (!val) return;
                try {
                  await navigator.clipboard.writeText(val);
                  setSalCopiedField(field);
                  setTimeout(() => setSalCopiedField(null), 1500);
                } catch {
                  // Ignore clipboard restrictions
                }
              };

              return (
                <div
                  className={`rounded-xl border-2 p-3 space-y-2 text-xs ${
                    isVerified
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : 'bg-amber-50 border-amber-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-black text-slate-900 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Payout Account Details</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${pm.badgeClass}`}
                    >
                      {isVerified ? (
                        <ShieldCheck className="w-3 h-3" />
                      ) : (
                        <ShieldAlert className="w-3 h-3" />
                      )}
                      <span>
                        {isVerified
                          ? payout?.pennyDropConfirmed
                            ? 'Verified + ₹1 Test ✓'
                            : 'Verified'
                          : payout?.verificationStatus || 'Not Added'}
                      </span>
                    </span>
                  </div>
                  {isVerified && payout?.pennyDropUtr && (
                    <p className="text-[10px] font-mono text-emerald-800 font-bold">
                      ₹1 Test UTR: {payout.pennyDropUtr}
                    </p>
                  )}

                  {cooling && !isVerified && (
                    <p className="text-[11px] font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                      ⚠ Alert: Recently updated ({coolingHours}h left in 24h security hold). Confirm by phone before transfer!
                    </p>
                  )}

                  {!payout || (!payout.accountNumber && !payout.upiId && !payout.upiQrUrl) ? (
                    <p className="text-[11px] text-amber-900 font-semibold">
                      Staff member has not added Bank/UPI/QR details in Teacher Portal yet.
                    </p>
                  ) : (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">Holder:</span>
                        <strong className="text-slate-900">{payout.accountHolderName || '—'}</strong>
                      </div>
                      {payout.accountNumber && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-600">A/C ({payout.bankName || 'Bank'}):</span>
                          <div className="flex items-center gap-1">
                            <strong className="font-mono text-[#0018A8]">
                              {isVerified ? payout.accountNumber : maskAccountNumber(payout.accountNumber)}
                            </strong>
                            {isVerified && (
                              <button
                                type="button"
                                onClick={() => copyText('acc', payout.accountNumber)}
                                className="p-0.5 rounded bg-white border border-slate-200 cursor-pointer"
                                title="Copy Account Number"
                              >
                                <Copy className="w-3 h-3 text-slate-600" />
                              </button>
                            )}
                            {salCopiedField === 'acc' && (
                              <span className="text-[9px] text-emerald-700 font-bold">Copied</span>
                            )}
                          </div>
                        </div>
                      )}
                      {payout.ifscCode && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-600">IFSC:</span>
                          <div className="flex items-center gap-1">
                            <strong className="font-mono text-slate-900">{payout.ifscCode}</strong>
                            {isVerified && (
                              <button
                                type="button"
                                onClick={() => copyText('ifsc', payout.ifscCode)}
                                className="p-0.5 rounded bg-white border border-slate-200 cursor-pointer"
                                title="Copy IFSC"
                              >
                                <Copy className="w-3 h-3 text-slate-600" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                      {payout.upiId && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-600">UPI ID:</span>
                          <div className="flex items-center gap-1">
                            <strong className="font-mono text-emerald-800">
                              {isVerified ? payout.upiId : maskUpiId(payout.upiId)}
                            </strong>
                            {isVerified && (
                              <button
                                type="button"
                                onClick={() => copyText('upi', payout.upiId)}
                                className="p-0.5 rounded bg-white border border-slate-200 cursor-pointer"
                                title="Copy UPI ID"
                              >
                                <Copy className="w-3 h-3 text-slate-600" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {qrImg && (
                        <div className="pt-2 flex flex-col items-center gap-1">
                          <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                            <QrCode className="w-3 h-3 text-emerald-700" /> UPI QR Code
                          </span>
                          <div className="relative">
                            <img
                              src={qrImg}
                              alt="Staff UPI QR"
                              className={`w-28 h-28 object-contain bg-white border border-slate-300 rounded-lg p-1 ${
                                isVerified ? '' : 'blur-xs opacity-60'
                              }`}
                            />
                            {!isVerified && (
                              <div className="absolute inset-0 flex items-center justify-center p-1 text-center">
                                <span className="px-1.5 py-0.5 rounded bg-rose-700 text-white text-[9px] font-black">
                                  Verify in Faculty First
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {upiUrl && netAmount > 0 && (
                        <a
                          href={upiUrl}
                          className="w-full mt-1 py-1.5 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Pay ₹{netAmount.toLocaleString('en-IN')} via UPI App</span>
                        </a>
                      )}
                    </div>
                  )}

                  {!editingSalId &&
                    (salMode === 'BANK_TRANSFER' || salMode === 'UPI') &&
                    !isVerified && (
                      <label className="flex items-start gap-2 pt-2 border-t border-amber-300/80 cursor-pointer text-[11px] font-bold text-rose-900">
                        <input
                          type="checkbox"
                          checked={salUnverifiedAck}
                          onChange={(e) => setSalUnverifiedAck(e.target.checked)}
                          className="mt-0.5 accent-rose-600"
                        />
                        <span>
                          Account is not verified in Faculty yet. I confirm I verified the payee manually before recording this transfer.
                        </span>
                      </label>
                    )}
                </div>
              );
            })()}

            <button
              type="submit"
              disabled={savingSalary}
              className={`w-full py-2.5 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                savingSalary
                  ? 'bg-slate-500 cursor-not-allowed'
                  : existingSameMonthSlip
                  ? 'bg-emerald-700 hover:bg-emerald-800 cursor-pointer'
                  : 'bg-slate-900 hover:bg-slate-800 cursor-pointer'
              }`}
            >
              {savingSalary ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  डेटाबेस में सेव हो रहा है...
                </>
              ) : editingSalId ? (
                'Update Salary Slip'
              ) : existingSameMonthSlip ? (
                `➕ इसी माह (${salMonth}) में ₹${sameMonthPartPayAmount.toLocaleString('en-IN')} किस्त जोड़ें (Add Part Payment)`
              ) : (
                'Generate Salary Slip'
              )}
            </button>
          </form>

          <div className="lg:col-span-2 space-y-4">
            {/* Payroll Balance KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-2xl border-2 border-emerald-200 p-3.5 shadow-xs">
                <div className="text-[11px] font-bold text-emerald-800">
                  कुल वेतन भुगतान (Total Paid)
                </div>
                <div className="text-xl font-mono font-black text-emerald-700 mt-0.5">
                  ₹{staffPayrollLedgerSummary.totalPaidAll.toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-slate-500">
                  कुल वाउचर: {financeData.salaries.length}
                </div>
              </div>
              <div className="bg-amber-50/80 rounded-2xl border-2 border-amber-300 p-3.5 shadow-xs">
                <div className="text-[11px] font-bold text-amber-900">
                  स्टाफ बकाया (Total Due Balance)
                </div>
                <div className="text-xl font-mono font-black text-rose-700 mt-0.5">
                  ₹{staffPayrollLedgerSummary.totalDueAll.toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-amber-800 font-semibold">
                  स्कूल द्वारा स्टाफ को देना बाकी
                </div>
              </div>
              <div className="bg-purple-50/80 rounded-2xl border-2 border-purple-300 p-3.5 shadow-xs">
                <div className="text-[11px] font-bold text-purple-900">
                  स्टाफ एडवांस (Total Advance)
                </div>
                <div className="text-xl font-mono font-black text-purple-700 mt-0.5">
                  ₹{staffPayrollLedgerSummary.totalAdvanceAll.toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-purple-800 font-semibold">
                  अग्रिम भुगतान (अगले माह में समायोज्य)
                </div>
              </div>
            </div>

            {/* Staff-wise Due / Advance Balance Ledger */}
            {staffPayrollLedgerSummary.staffBalances.length > 0 && (
              <div className="bg-white rounded-2xl border-2 border-amber-200 p-4 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-black text-[#0B1D51]">
                    📊 स्टाफ-वार बकाया व एडवांस खाता (Staff Due / Advance Ledger)
                  </h4>
                  <span className="text-[10px] font-bold text-slate-500">
                    &quot;Adjust&quot; पर क्लिक करके अगले वेतन में सीधे समायोजित करें
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {staffPayrollLedgerSummary.staffBalances.map((sb) => (
                    <div
                      key={`${sb.teacherId}_${sb.teacherName}`}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                        sb.dueBalance > 0
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-purple-50/70 border-purple-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {sb.teacherName}
                        </div>
                        <div className="text-[10px] font-bold">
                          {sb.dueBalance > 0 ? (
                            <span className="text-rose-700">
                              बकाया (Due): ₹{sb.dueBalance.toLocaleString('en-IN')}
                            </span>
                          ) : (
                            <span className="text-purple-800">
                              एडवांस (Advance): ₹{sb.advanceBalance.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      </div>
                      {sb.teacherId && coreDirectory.teachers.some((t) => t.id === sb.teacherId) && (
                        <button
                          type="button"
                          onClick={() => {
                            const tch = coreDirectory.teachers.find((t) => t.id === sb.teacherId);
                            setEditingSalId(null);
                            setSalTeacherId(sb.teacherId);
                            if (tch?.salary !== undefined) setSalBasic(String(tch.salary));
                            setSalAdjustPrevBalance(true);
                            setSalPaidManuallyEdited(false);
                            setSalPaidAmount('');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                        >
                          Adjust / Pay
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Staff Payroll Register (Edit / Update / Print / Delete)
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={salRegisterSearch}
                    onChange={(e) => setSalRegisterSearch(e.target.value)}
                    placeholder="नाम / वाउचर / विवरण खोजें..."
                    className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs w-44"
                  />
                  {(
                    [
                      { id: 'ALL', label: 'All' },
                      { id: 'DUE', label: 'बकाया (Due)' },
                      { id: 'ADVANCE', label: 'एडवांस (Adv)' },
                      { id: 'SETTLED', label: 'पूर्ण (Paid)' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSalFilterStatus(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                        salFilterStatus === f.id
                          ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                      <th className="py-3 px-4">Voucher &amp; Date</th>
                      <th className="py-3 px-4">Staff &amp; Description</th>
                      <th className="py-3 px-4">Month &amp; Mode</th>
                      <th className="py-3 px-4 text-right">Payable / Paid / Balance</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {financeData.salaries
                      .filter((sal) => {
                        const st = getSlipSettlement(sal);
                        if (salFilterStatus === 'DUE' && st.dueBalance <= 0) return false;
                        if (salFilterStatus === 'ADVANCE' && st.advanceBalance <= 0) return false;
                        if (
                          salFilterStatus === 'SETTLED' &&
                          (st.dueBalance > 0 || st.advanceBalance > 0)
                        )
                          return false;
                        const q = salRegisterSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          (sal.teacherName || '').toLowerCase().includes(q) ||
                          (sal.voucherNo || '').toLowerCase().includes(q) ||
                          (sal.month || '').toLowerCase().includes(q) ||
                          (sal.paymentDescription || '').toLowerCase().includes(q)
                        );
                      })
                      .map((sal) => {
                        const st = getSlipSettlement(sal);
                        const salInsts = getSalaryInstallments(sal);
                        return (
                      <tr key={sal.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-4">
                          <div className="font-mono font-bold text-slate-700">
                            {sal.voucherNo}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {formatDateDMY(sal.paymentDate)}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 max-w-xs">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900">{sal.teacherName}</span>
                            {salInsts.length > 1 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-emerald-900 text-[9px] font-black">
                                {salInsts.length} किस्तें
                              </span>
                            )}
                          </div>
                          {sal.payoutTargetMasked && (
                            <div className="text-[10px] font-mono text-slate-500">
                              {sal.payoutTargetMasked}
                            </div>
                          )}
                          {salInsts.length > 1 && (
                            <div className="mt-1 space-y-0.5 bg-emerald-50/70 border border-emerald-200 rounded px-1.5 py-1">
                              {salInsts.map((inst, idx) => (
                                <div
                                  key={inst.id}
                                  className="text-[10px] text-slate-700 flex items-center justify-between gap-2"
                                >
                                  <span className="truncate">
                                    <strong className="text-emerald-900">किस्त #{idx + 1}:</strong>{' '}
                                    {formatDateDMY(inst.paymentDate)} ({inst.paymentMode})
                                  </span>
                                  <span className="font-mono font-extrabold text-emerald-800 shrink-0">
                                    ₹{Number(inst.amount || 0).toLocaleString('en-IN')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          {sal.paymentDescription && (
                            <div className="mt-1 text-[10px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 leading-snug">
                              📝 {sal.paymentDescription}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold">
                            {sal.month} {sal.year}
                          </div>
                          <div className="text-[10px] text-slate-500 font-semibold">
                            {sal.paymentMode}
                            {sal.utrNumber ? ` · UTR: ${sal.utrNumber}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="text-[10px] font-semibold text-slate-600">
                            बना (Payable):{' '}
                            <span className="font-mono font-bold text-[#0018A8]">
                              ₹{st.payable.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="font-extrabold text-emerald-700 font-mono text-sm">
                            दिया: ₹{st.paid.toLocaleString('en-IN')}
                          </div>
                          <div className="mt-0.5 flex justify-end">
                            {st.dueBalance > 0 ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-rose-800 text-[10px] font-black">
                                बकाया (Due): ₹{st.dueBalance.toLocaleString('en-IN')}
                              </span>
                            ) : st.advanceBalance > 0 ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-purple-100 border border-purple-300 text-purple-800 text-[10px] font-black">
                                एडवांस (Adv): ₹{st.advanceBalance.toLocaleString('en-IN')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-extrabold">
                                ✓ Full Paid
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 space-x-1 mt-0.5">
                            <span>Fix: ₹{Number(sal.basicSalary || 0).toLocaleString('en-IN')}</span>
                            {Number(sal.absentDeduction || 0) > 0 && (
                              <span className="text-rose-700 font-semibold">
                                · Abs({sal.effectiveAbsentDays ?? sal.absentDays ?? 0}d): -₹
                                {Number(sal.absentDeduction).toLocaleString('en-IN')}
                              </span>
                            )}
                            {(sal.extraDeduction !== undefined
                              ? Number(sal.extraDeduction)
                              : Math.max(0, Number(sal.deductions || 0) - Number(sal.absentDeduction || 0))) > 0 && (
                              <span className="text-rose-700 font-semibold">
                                · Extra: -₹
                                {(sal.extraDeduction !== undefined
                                  ? Number(sal.extraDeduction)
                                  : Math.max(0, Number(sal.deductions || 0) - Number(sal.absentDeduction || 0))
                                ).toLocaleString('en-IN')}
                              </span>
                            )}
                            {Number(sal.bonus || 0) > 0 && (
                              <span className="text-emerald-700 font-semibold">
                                · Bonus: +₹{Number(sal.bonus).toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1 flex-wrap justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSalId(null);
                                setSalTeacherId(sal.teacherId);
                                setSalMonth(sal.month);
                                setSalYear(sal.year || String(new Date().getFullYear()));
                                setSalBasic(String(sal.basicSalary || 0));
                                setSalPaidManuallyEdited(false);
                                setSalPaidAmount('');
                                setSalPaymentDate(new Date().toISOString().slice(0, 10));
                                setSalPaymentDescription('');
                                setSalUtr('');
                                setSalUnverifiedAck(false);
                                document
                                  .getElementById('salary-payroll-form')
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }}
                              className="inline-flex items-center gap-0.5 px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                              title="इसी माह में अगली किस्त (Part Payment) जोड़ें"
                            >
                              <Plus className="w-3 h-3" /> किस्त
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const hasAutoMeta =
                                  sal.absentDeduction !== undefined ||
                                  sal.effectiveAbsentDays !== undefined;
                                const loadedExtra =
                                  sal.extraDeduction !== undefined
                                    ? sal.extraDeduction
                                    : hasAutoMeta
                                    ? Math.max(0, Number(sal.deductions || 0) - Number(sal.absentDeduction || 0))
                                    : Number(sal.deductions || 0);
                                setEditingSalId(sal.id);
                                setSalTeacherId(sal.teacherId);
                                setSalMonth(sal.month);
                                setSalYear(sal.year || String(new Date().getFullYear()));
                                setSalBasic(String(sal.basicSalary));
                                setSalBonus(String(sal.bonus || 0));
                                setSalBonusReason(sal.bonusReason || '');
                                setSalDeduction(String(loadedExtra));
                                setSalDeductionReason(sal.deductionReason || '');
                                setSalAutoDeductAbsent(
                                  hasAutoMeta
                                    ? Number(sal.absentDeduction || 0) > 0 ||
                                        Number(sal.effectiveAbsentDays || 0) === 0
                                    : false
                                );
                                setSalDeductLeave(false);
                                setSalAdjustPrevBalance(Boolean(sal.previousBalanceAdjusted));
                                setSalPaidAmount(String(sal.netPaid ?? 0));
                                setSalPaidManuallyEdited(true);
                                setSalPaymentDate(
                                  sal.paymentDate || new Date().toISOString().slice(0, 10)
                                );
                                setSalPaymentDescription(sal.paymentDescription || '');
                                setSalMode(sal.paymentMode);
                                setSalUtr(sal.utrNumber || '');
                                setSalUnverifiedAck(false);
                              }}
                              className="p-1.5 bg-blue-50 text-[#0018A8] hover:bg-[#0018A8] hover:text-white rounded-lg cursor-pointer"
                              title="Edit Salary Slip"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrintSalarySlip(sal)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" /> Slip
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateFinanceData((prev) => ({
                                  ...prev,
                                  salaries: (prev.salaries || []).filter(
                                    (item) => item.id !== sal.id
                                  ),
                                }))
                              }
                              className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white rounded-lg cursor-pointer"
                              title="Delete Salary Record"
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
            </div>
          </div>
        </div>
      )}
      {/* Bulk Fee Demand Slips Multi-Print Modal (1, 2, 3, 4, 6, 8, 9, 10 / A4 with ✂ Scissor Cutlines) */}
      {bulkDemandPrintOpen && (() => {
        const defaulters = filteredDuesLedger.filter((item) => item.pendingTotal > 0);
        const s = coreDirectory.settings;
        const docLogo = resolveDocumentLogo(s, mediaCache);
        const issueDateStr = formatDateDMY(new Date().toISOString().slice(0, 10));
        return (
          <PrintModal
            title={`Bulk Fee Demand Slips (${defaulters.length} Students · ${filterClass === 'ALL' ? 'All Classes' : filterClass})`}
            onClose={() => setBulkDemandPrintOpen(false)}
            defaultPerPage={4}
            toolbar={
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-amber-300 text-xs font-extrabold text-[#0B1D51]">
                <span>
                  📄 कुल {defaulters.length} बकाया शुल्क डिमांड स्लिप तैयार हैं — ऊपर से <strong>2/A4, 4/A4, 6/A4 या 8/A4</strong> चुनें (✂ कैंची कटलाइन ऑटोमैटिक)।
                </span>
                <span className="text-[#D90429] font-mono">
                  Total Pending: ₹{defaulters.reduce((sum, x) => sum + x.pendingTotal, 0).toLocaleString('en-IN')}
                </span>
              </div>
            }
            items={defaulters.map((l) => {
              const st = l.student;
              return (
                <div
                  key={st.id}
                  className="relative rounded-xl border-2 border-[#7f1316] bg-[#fffdf8] p-2.5 space-y-1.5 text-[10.5px] break-inside-avoid overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#6f0c10] via-[#8b1116] to-[#6f0c10] text-white rounded-lg px-2 py-1 border-b border-amber-400">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <img
                        src={docLogo}
                        alt="Crest"
                        className="w-7 h-7 rounded-full bg-white p-0.5 object-contain shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-black text-amber-300 truncate uppercase leading-tight">
                          {s.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL'}
                        </div>
                        <div className="text-[8px] font-semibold text-amber-100 truncate">
                          FEE DEMAND SLIP ({s.activeAcademicYear}) · Ph: {s.phone || ''}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[9px] font-black bg-amber-300 text-[#5e1410] px-1.5 py-0.5 rounded shrink-0">
                      {issueDateStr}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 font-bold text-slate-800 border-b border-dashed border-slate-300 pb-1">
                    <span className="truncate">
                      Student: <strong className="text-[#0B1D51] uppercase">{st.firstName} {st.lastName}</strong>
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-100 text-[#8b1116] font-black text-[9.5px] shrink-0">
                      {st.className}-{st.section}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-700">
                    <span className="truncate">
                      Father: <strong>{st.fatherName || '—'}</strong> · {l.villageCategory}
                    </span>
                    <span className="font-mono font-bold shrink-0">Mob: {st.guardianPhone || '—'}</span>
                  </div>

                  <div className="grid grid-cols-4 gap-1 text-center font-mono text-[9.5px] pt-0.5">
                    <div className="bg-blue-50 border border-blue-200 rounded p-1">
                      <span className="block text-[8px] text-blue-700 font-sans font-bold">Annual+Old</span>
                      <strong className="text-[#0B1D51]">₹{(l.classAnnualFee + l.lastDues).toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 rounded p-1">
                      <span className="block text-[8px] text-amber-800 font-sans font-bold">Discount</span>
                      <strong className="text-amber-900">₹{(l.concessionDiscount + l.fixedDiscount + l.receiptDiscountsTotal).toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded p-1">
                      <span className="block text-[8px] text-emerald-700 font-sans font-bold">Paid</span>
                      <strong className="text-emerald-800">₹{l.totalPaid.toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="bg-rose-100 border border-rose-300 rounded p-1">
                      <span className="block text-[8px] text-rose-800 font-sans font-black">NET DUE</span>
                      <strong className="text-[#D90429] text-[10.5px]">₹{l.pendingTotal.toLocaleString('en-IN')}</strong>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[9px] text-slate-700 font-bold border-t border-slate-200">
                    <span>कृपया बकाया शुल्क शीघ्र कार्यालय में जमा कराएँ।</span>
                    <span className="text-[#0B1D51] font-black shrink-0">Principal / Office</span>
                  </div>
                </div>
              );
            })}
          />
        );
      })()}
    </div>
  );
};
