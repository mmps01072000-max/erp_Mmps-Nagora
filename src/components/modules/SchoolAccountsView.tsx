import React, { useEffect, useMemo, useRef, useState } from 'react';
import { exportStyledExcelWorkbook } from '../../lib/styledExcelUtils';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  BookOpenText,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  Filter,
  Gauge,
  HandCoins,
  Image as ImageIcon,
  Landmark,
  Layers,
  ListChecks,
  LogOut,
  MinusCircle,
  Package,
  PieChart,
  PlusCircle,
  Printer,
  Receipt,
  Scale,
  Search,
  Settings2,
  Tag,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { useReportActiveSubTab } from '../../lib/erpNavigation';
import { ActiveTab, ExpenseRecord, SchoolIncomeRecord } from '../../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  formatCurrency,
  formatDateDMY,
  generateId,
  resolveDocumentLogo,
  resolveMediaUri,
  todayIso,
} from '../../lib/mediaUtils';
import {
  getBannerImgStyle,
  getHeaderBarBannerStyle,
  resolveBrandSizing,
} from '../../lib/brandSizingUtils';
import { printElementWithStyles, saveElementToJpeg, saveElementToPdf } from '../../lib/printUtils';
import { isSubTabAllowedForRole } from '../../lib/permissionsUtils';
import { getSalaryInstallments } from '../../lib/salaryCalcUtils';
import {
  CashbookExtrasState,
  CreditBillAssetRecord,
  formatCurrencyExact,
  formatShortInr,
  loadCashbookExtras,
  saveCashbookExtras,
} from '../../lib/cashbookExtras';
import { websiteSoundEngine } from '../../lib/websiteSoundEngine';
import {
  BalanceSheetTrialView,
  CashbookLedgerRow,
  CashbookSetupManagerView,
  ContraVoucherView,
  CreditBillsAssetsView,
  LoansManagementView,
  TwoSidedCashbookView,
  VoucherPrintStudioView,
} from './CashbookSubViews';
import { FinancialPerformanceDashboard } from './FinancialPerformanceDashboard';

type AccountsSubTab = 'passbook' | 'income' | 'expense' | 'monthly';
type CashbookPanel =
  | 'hub'
  | 'analytics'
  | 'passbook'
  | 'two_sided'
  | 'income'
  | 'expense'
  | 'monthly'
  | 'contra'
  | 'credit_bills'
  | 'loans'
  | 'balance_sheet'
  | 'materials'
  | 'income_heads'
  | 'expense_cats'
  | 'payment_modes'
  | 'voucher_print';

type EntryFlowType = 'INCOME' | 'EXPENSE';
type LedgerSource = 'FEE' | 'OTHER_INCOME' | 'SALARY' | 'EXPENSE';

interface UnifiedLedgerEntry extends CashbookLedgerRow {
  rawId: string;
  source: LedgerSource;
  editable: boolean;
  runningBalance: number;
}

const DEFAULT_INCOME_CATEGORIES = [
  'Admission & Registration Form',
  'Books, Copy & Uniform',
  'Transport / Bus Extra',
  'Exam / TC / Certificate Fee',
  'Government Grant / Scholarship',
  'Donation / Trust Support',
  'Event / Hall / Misc Income',
  'Other School Income',
];

const DEFAULT_EXPENSE_CATEGORIES = [
  'Electricity & Water Bill',
  'Bus Diesel / Fuel',
  'Vehicle Repair & Maintenance',
  'Stationery & Printing',
  'Building Maintenance & Repair',
  'Furniture & Lab Equipment',
  'School Events & Functions',
  'Internet, Software & Phone',
  'Refreshment & Hospitality',
  'Rent / Taxes / Legal',
  'Miscellaneous Expense',
];

const PAYMENT_MODES: Array<{ value: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'; label: string }> = [
  { value: 'CASH', label: 'Cash (नकद)' },
  { value: 'UPI', label: 'UPI / PhonePe / GPay' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer / NEFT' },
  { value: 'CHEQUE', label: 'Cheque (चेक)' },
];

function normalizePayMode(mode?: string): 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' {
  const m = String(mode || 'CASH').toUpperCase();
  if (m.includes('UPI')) return 'UPI';
  if (m.includes('BANK') || m.includes('NEFT') || m.includes('ONLINE')) return 'BANK_TRANSFER';
  if (m.includes('CHEQUE') || m.includes('CHQ')) return 'CHEQUE';
  return 'CASH';
}

function formatModeHindi(mode: string, lang: 'en' | 'hi'): string {
  if (lang !== 'hi') return mode.replace('_', ' ');
  if (mode === 'CASH') return 'नकद';
  if (mode === 'UPI') return 'UPI';
  if (mode === 'CHEQUE') return 'चेक';
  return 'बैंक';
}

function formatShortDDMM(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) return isoDate || '--';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}`;
}

interface SchoolAccountsViewProps {
  onNavigate?: (tab: ActiveTab) => void;
}

export const SchoolAccountsView: React.FC<SchoolAccountsViewProps> = ({ onNavigate }) => {
  const {
    user,
    userRole,
    accessControl,
    lang,
    setLang,
    activeSession,
    coreDirectory,
    financeData,
    mediaCache,
    updateFinanceData,
  } = useErp();

  const schoolKey = coreDirectory.settings.uDiseCode || coreDirectory.settings.schoolName || 'mmps';
  const schoolName = coreDirectory.settings.schoolName || 'Madani Memorial Public School';
  const schoolAddress = coreDirectory.settings.address || 'Nagora, Badnawar, Dhar (M.P.)';
  const logoSrc = resolveDocumentLogo(coreDirectory.settings, mediaCache);
  const brandNameBannerSrc =
    resolveMediaUri(coreDirectory.settings.logoPath, mediaCache, DEFAULT_SCHOOL_CREST) ||
    DEFAULT_SCHOOL_CREST;
  const brandSizing = resolveBrandSizing(coreDirectory.settings);

  const allowedAccountSubTabs = useMemo<AccountsSubTab[]>(() => {
    const all: AccountsSubTab[] = ['passbook', 'income', 'expense', 'monthly'];
    return all.filter((id) =>
      isSubTabAllowedForRole(userRole, accessControl.permissions, 'accounts', id)
    );
  }, [userRole, accessControl.permissions]);

  const [activePanel, setActivePanel] = useState<CashbookPanel>('hub');
  const [subTab, setSubTab] = useState<AccountsSubTab>(
    () => allowedAccountSubTabs[0] || 'passbook'
  );
  useReportActiveSubTab('accounts', subTab);

  // Extras state (Contra, Credit Bills/Assets, Loans, Custom Heads, Payment Accounts)
  // Synced to Supabase/Cloud via financeData.cashbookExtras + cached locally for instant offline load
  const [extras, setExtras] = useState<CashbookExtrasState>(() =>
    financeData.cashbookExtras || loadCashbookExtras(schoolKey)
  );
  const migratedLocalExtrasRef = useRef<string>('');

  useEffect(() => {
    const cloudExtras = financeData.cashbookExtras;
    const localExtras = loadCashbookExtras(schoolKey);
    const hasCloud =
      Boolean(cloudExtras) &&
      ((cloudExtras?.contraVouchers?.length || 0) > 0 ||
        (cloudExtras?.creditBillsAssets?.length || 0) > 0 ||
        (cloudExtras?.loans?.length || 0) > 0 ||
        (cloudExtras?.customIncomeHeads?.length || 0) > 0 ||
        (cloudExtras?.customExpenseCategories?.length || 0) > 0 ||
        (cloudExtras?.paymentAccounts?.length || 0) > 0);
    const hasLocalCustom =
      localExtras.contraVouchers.length > 0 ||
      localExtras.creditBillsAssets.length > 0 ||
      localExtras.loans.length > 0 ||
      localExtras.customIncomeHeads.length > 0 ||
      localExtras.customExpenseCategories.length > 0 ||
      localExtras.paymentAccounts.some((a) => a.openingBalance !== 0 || Boolean(a.accountNumber));

    if (hasCloud && cloudExtras) {
      setExtras(cloudExtras);
      saveCashbookExtras(schoolKey, cloudExtras);
    } else if (hasLocalCustom && migratedLocalExtrasRef.current !== schoolKey) {
      migratedLocalExtrasRef.current = schoolKey;
      setExtras(localExtras);
      updateFinanceData((prev) => ({
        ...prev,
        cashbookExtras: localExtras,
      }));
    } else {
      setExtras(localExtras);
    }
  }, [schoolKey, financeData.cashbookExtras]);

  const updateExtras = (updater: (prev: CashbookExtrasState) => CashbookExtrasState) => {
    setExtras((prev) => {
      const next = updater(prev);
      saveCashbookExtras(schoolKey, next);
      updateFinanceData((finPrev) => ({
        ...finPrev,
        cashbookExtras: next,
      }));
      return next;
    });
  };

  // Menu quick search (supports "/" keyboard shortcut like screenshot)
  const [menuSearch, setMenuSearch] = useState('');
  const menuSearchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activePanel !== 'hub') return;
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (e.key === '/' && !isInput) {
        e.preventDefault();
        menuSearchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel]);

  useEffect(() => {
    if (allowedAccountSubTabs.length > 0 && !allowedAccountSubTabs.includes(subTab)) {
      setSubTab(allowedAccountSubTabs[0]);
    }
  }, [allowedAccountSubTabs, subTab]);

  // Ledger filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [flowFilter, setFlowFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | LedgerSource>('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'>('ALL');

  // Inline Quick Entry Drawer State
  const [entryFormMode, setEntryFormMode] = useState<null | 'INCOME' | 'EXPENSE'>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formDate, setFormDate] = useState(todayIso());
  const [formVoucherNo, setFormVoucherNo] = useState('');
  const [formCategory, setFormCategory] = useState(DEFAULT_INCOME_CATEGORIES[0]);
  const [formTitle, setFormTitle] = useState('');
  const [formParty, setFormParty] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formPayMode, setFormPayMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'>('CASH');
  const [formRemarks, setFormRemarks] = useState('');

  const [selectedVoucherId, setSelectedVoucherId] = useState<string | null>(null);
  const [pendingDeleteKey, setPendingDeleteKey] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const printRef = useRef<HTMLDivElement | null>(null);

  const incomeCategoryOptions = useMemo(
    () => Array.from(new Set([...extras.customIncomeHeads, ...DEFAULT_INCOME_CATEGORIES])),
    [extras.customIncomeHeads]
  );

  const expenseCategoryOptions = useMemo(
    () => Array.from(new Set([...extras.customExpenseCategories, ...DEFAULT_EXPENSE_CATEGORIES])),
    [extras.customExpenseCategories]
  );

  // Listen for sidebar sub-menu selection
  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (
        custom.detail?.tab === 'accounts' &&
        custom.detail?.subTab &&
        isSubTabAllowedForRole(userRole, accessControl.permissions, 'accounts', custom.detail.subTab)
      ) {
        const nextSub = custom.detail.subTab as AccountsSubTab;
        setSubTab(nextSub);
        setActivePanel(nextSub);
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, [userRole, accessControl.permissions]);

  const showToast = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => {
      setFeedbackBanner((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  const playUiClick = () => {
    try {
      websiteSoundEngine.playClick('primary');
    } catch {
      // Ignore audio errors
    }
  };

  // 1. Complete A-to-Z Unified Ledger (All 4 streams merged chronologically with Running Balance)
  const allChronologicalEntries = useMemo<UnifiedLedgerEntry[]>(() => {
    const rawItems: Omit<UnifiedLedgerEntry, 'runningBalance'>[] = [];

    // Stream A: Student Fee Collections (Auto-synced Income)
    (financeData.feeRecords || []).forEach((fee) => {
      const amt = Number(fee.amount || 0);
      if (amt <= 0) return;
      rawItems.push({
        id: `FEE_${fee.id}`,
        rawId: fee.id,
        date: fee.paymentDate || todayIso(),
        voucherNo: fee.receiptNo || `FEE-${fee.id.slice(-4)}`,
        flow: 'INCOME',
        source: 'FEE',
        sourceLabelEn: 'Fee Collection',
        sourceLabelHi: 'फीस संग्रह',
        category: 'Student Tuition & School Fees',
        title:
          lang === 'hi'
            ? `फीस संग्रह · ${fee.studentName || 'छात्र'}`
            : `${fee.feeType || 'School Fee'} (${fee.className || 'Class'})`,
        partyName: fee.studentName || 'Student',
        paymentMode: normalizePayMode(fee.paymentMode),
        amount: amt,
        remarks: fee.remarks || '',
        editable: false,
      });
    });

    // Stream B: Manual Other School Income Entries
    (financeData.incomeRecords || []).forEach((inc) => {
      const amt = Number(inc.amount || 0);
      if (amt <= 0) return;
      rawItems.push({
        id: `INC_${inc.id}`,
        rawId: inc.id,
        date: inc.date || todayIso(),
        voucherNo: inc.voucherNo || `INC-${inc.id.slice(-4)}`,
        flow: 'INCOME',
        source: 'OTHER_INCOME',
        sourceLabelEn: 'Other Income',
        sourceLabelHi: 'अन्य आय',
        category: inc.category || 'Other School Income',
        title: inc.title || inc.category || 'School Income',
        partyName: inc.payerName || '—',
        paymentMode: normalizePayMode(inc.paymentMode),
        amount: amt,
        remarks: inc.remarks || '',
        editable: true,
      });
    });

    // Stream C: Staff Salary Payments (Auto-synced Expense)
    (financeData.salaries || []).forEach((sal) => {
      const insts = getSalaryInstallments(sal);
      if (insts.length === 0) return;
      insts.forEach((inst, idx) => {
        const amt = Number(inst.amount || 0);
        if (amt <= 0) return;
        const partSuffix = insts.length > 1 ? ` (किस्त #${idx + 1})` : '';
        rawItems.push({
          id: insts.length > 1 ? `SAL_${sal.id}_${inst.id}` : `SAL_${sal.id}`,
          rawId: sal.id,
          date: inst.paymentDate || sal.paymentDate || todayIso(),
          voucherNo:
            insts.length > 1
              ? `${sal.voucherNo || `SAL-${sal.id.slice(-4)}`}-P${idx + 1}`
              : sal.voucherNo || `SAL-${sal.id.slice(-4)}`,
          flow: 'EXPENSE',
          source: 'SALARY',
          sourceLabelEn: 'Staff Salary',
          sourceLabelHi: 'स्टाफ वेतन',
          category: 'Staff Salaries & Payroll',
          title: `Salary — ${sal.month || ''} ${sal.year || ''}${partSuffix}`.trim(),
          partyName: sal.teacherName || 'Staff Member',
          paymentMode: normalizePayMode(inst.paymentMode || sal.paymentMode),
          amount: amt,
          remarks: inst.description || sal.paymentDescription || 'Payroll',
          editable: false,
        });
      });
    });

    // Stream D: School Operational Expenses
    (financeData.expenses || []).forEach((exp) => {
      const amt = Number(exp.amount || 0);
      if (amt <= 0) return;
      rawItems.push({
        id: `EXP_${exp.id}`,
        rawId: exp.id,
        date: exp.date || todayIso(),
        voucherNo: `EXP-${exp.id.slice(-5).toUpperCase()}`,
        flow: 'EXPENSE',
        source: 'EXPENSE',
        sourceLabelEn: 'School Expense',
        sourceLabelHi: 'खर्च',
        category: exp.category || 'General Expense',
        title: exp.title || 'School Expense',
        partyName: exp.paidTo || '—',
        paymentMode: normalizePayMode(exp.paymentMode),
        amount: amt,
        remarks: exp.remarks || '',
        editable: true,
      });
    });

    rawItems.sort((a, b) => a.date.localeCompare(b.date) || a.voucherNo.localeCompare(b.voucherNo));

    let running = 0;
    return rawItems.map((item) => {
      running += item.flow === 'INCOME' ? item.amount : -item.amount;
      return { ...item, runningBalance: running };
    });
  }, [financeData.feeRecords, financeData.incomeRecords, financeData.salaries, financeData.expenses, lang]);

  const newestFirstAll = useMemo(() => [...allChronologicalEntries].reverse(), [allChronologicalEntries]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    allChronologicalEntries.forEach((e) => {
      if (e.date && e.date.length >= 7) set.add(e.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [allChronologicalEntries]);

  // Filtered entries for ledger table views
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allChronologicalEntries.filter((e) => {
      if (activePanel === 'income' && e.flow !== 'INCOME') return false;
      if (activePanel === 'expense' && e.flow !== 'EXPENSE') return false;
      if (activePanel === 'passbook' && flowFilter !== 'ALL' && e.flow !== flowFilter) return false;
      if (sourceFilter !== 'ALL' && e.source !== sourceFilter) return false;
      if (modeFilter !== 'ALL' && e.paymentMode !== modeFilter) return false;
      if (monthFilter !== 'ALL' && !e.date.startsWith(monthFilter)) return false;
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      if (q) {
        const hay = `${e.voucherNo} ${e.title} ${e.partyName} ${e.category} ${e.remarks} ${e.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allChronologicalEntries,
    activePanel,
    flowFilter,
    sourceFilter,
    modeFilter,
    monthFilter,
    dateFrom,
    dateTo,
    searchQuery,
  ]);

  const displayEntries = useMemo(() => [...filteredEntries].reverse(), [filteredEntries]);

  // Overall Financial KPI Stats (includes Opening Balances, Contra Vouchers, Loans, Bills & Assets!)
  const summaryStats = useMemo(() => {
    let feeIncome = 0;
    let otherIncome = 0;
    let salaryExpense = 0;
    let schoolExpense = 0;
    let cashIn = 0;
    let cashOut = 0;
    let bankIn = 0;
    let bankOut = 0;

    allChronologicalEntries.forEach((e) => {
      if (e.source === 'FEE') feeIncome += e.amount;
      if (e.source === 'OTHER_INCOME') otherIncome += e.amount;
      if (e.source === 'SALARY') salaryExpense += e.amount;
      if (e.source === 'EXPENSE') schoolExpense += e.amount;

      const isCash = e.paymentMode === 'CASH';
      if (e.flow === 'INCOME') {
        if (isCash) cashIn += e.amount;
        else bankIn += e.amount;
      } else {
        if (isCash) cashOut += e.amount;
        else bankOut += e.amount;
      }
    });

    // Apply Opening Balances from Payment Accounts Setup
    const openingCash = extras.paymentAccounts
      .filter((a) => a.mode === 'CASH')
      .reduce((s, a) => s + (Number(a.openingBalance) || 0), 0);
    const openingBank = extras.paymentAccounts
      .filter((a) => a.mode !== 'CASH')
      .reduce((s, a) => s + (Number(a.openingBalance) || 0), 0);

    // Apply Contra Vouchers (Cash <-> Bank transfers)
    let contraCashDelta = 0;
    let contraBankDelta = 0;
    extras.contraVouchers.forEach((c) => {
      if (c.direction === 'CASH_TO_BANK') {
        contraCashDelta -= c.amount;
        contraBankDelta += c.amount;
      } else {
        contraCashDelta += c.amount;
        contraBankDelta -= c.amount;
      }
    });

    const totalIncome = feeIncome + otherIncome;
    const totalExpense = salaryExpense + schoolExpense;
    const netSurplus = totalIncome - totalExpense;
    const cashBalance = openingCash + cashIn - cashOut + contraCashDelta;
    const bankBalance = openingBank + bankIn - bankOut + contraBankDelta;

    const outstandingLoans = extras.loans.reduce(
      (s, l) => s + Math.max(0, l.principalAmount - l.repaidAmount),
      0
    );
    const pendingBills = extras.creditBillsAssets
      .filter((x) => x.kind === 'CREDIT_BILL' && x.status === 'PENDING')
      .reduce((s, x) => s + Math.max(0, x.amount - x.paidAmount), 0);
    const fixedAssets = extras.creditBillsAssets
      .filter((x) => x.kind === 'SCHOOL_ASSET')
      .reduce((s, x) => s + x.amount, 0);

    return {
      feeIncome,
      otherIncome,
      totalIncome,
      salaryExpense,
      schoolExpense,
      totalExpense,
      netSurplus,
      cashBalance,
      bankBalance,
      outstandingLoans,
      pendingBills,
      fixedAssets,
      totalEntries: allChronologicalEntries.length,
    };
  }, [allChronologicalEntries, extras]);

  // Monthly Cashflow & Category Analytics
  const monthlySummary = useMemo(() => {
    const map = new Map<
      string,
      { month: string; feeIncome: number; otherIncome: number; salaryExpense: number; schoolExpense: number; count: number }
    >();
    allChronologicalEntries.forEach((e) => {
      const m = e.date && e.date.length >= 7 ? e.date.slice(0, 7) : 'Unknown';
      const cur = map.get(m) || {
        month: m,
        feeIncome: 0,
        otherIncome: 0,
        salaryExpense: 0,
        schoolExpense: 0,
        count: 0,
      };
      if (e.source === 'FEE') cur.feeIncome += e.amount;
      else if (e.source === 'OTHER_INCOME') cur.otherIncome += e.amount;
      else if (e.source === 'SALARY') cur.salaryExpense += e.amount;
      else cur.schoolExpense += e.amount;
      cur.count += 1;
      map.set(m, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.month.localeCompare(a.month));
  }, [allChronologicalEntries]);

  // Quick Glance: Last 6 Months Bar Chart & Current vs Last Month comparison
  const quickGlanceAnalytics = useMemo(() => {
    const now = new Date();
    const months: Array<{ key: string; label: string; income: number; expense: number }> = [];
    const shortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Anchor on the latest month with data or current month so chart always looks meaningful
    let anchorYear = now.getFullYear();
    let anchorMonth = now.getMonth(); // 0-indexed
    if (monthlySummary.length > 0 && /^\d{4}-\d{2}$/.test(monthlySummary[0].month)) {
      const [yStr, mStr] = monthlySummary[0].month.split('-');
      const yNum = Number(yStr);
      const mNum = Number(mStr) - 1;
      const curKey = `${anchorYear}-${String(anchorMonth + 1).padStart(2, '0')}`;
      const hasCurMonth = monthlySummary.some((m) => m.month === curKey);
      if (!hasCurMonth && Number.isFinite(yNum) && Number.isFinite(mNum)) {
        anchorYear = yNum;
        anchorMonth = mNum;
      }
    }

    const summaryByKey = new Map(monthlySummary.map((m) => [m.month, m]));
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(anchorYear, anchorMonth - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const found = summaryByKey.get(key);
      months.push({
        key,
        label: shortNames[d.getMonth()],
        income: found ? found.feeIncome + found.otherIncome : 0,
        expense: found ? found.salaryExpense + found.schoolExpense : 0,
      });
    }

    const maxBarVal = Math.max(
      1,
      ...months.map((m) => Math.max(m.income, m.expense))
    );

    const thisMonth = months[months.length - 1] || { income: 0, expense: 0 };
    const prevMonth = months[months.length - 2] || { income: 0, expense: 0 };

    const incDeltaPct =
      prevMonth.income > 0
        ? Math.round(((thisMonth.income - prevMonth.income) / prevMonth.income) * 100)
        : thisMonth.income > 0
        ? 100
        : 0;
    const expDeltaPct =
      prevMonth.expense > 0
        ? Math.round(((thisMonth.expense - prevMonth.expense) / prevMonth.expense) * 100)
        : thisMonth.expense > 0
        ? 100
        : 0;

    return {
      months,
      maxBarVal,
      thisMonthIncome: thisMonth.income,
      prevMonthIncome: prevMonth.income,
      incDeltaPct,
      thisMonthExpense: thisMonth.expense,
      prevMonthExpense: prevMonth.expense,
      expDeltaPct,
    };
  }, [monthlySummary]);

  const categoryBreakdown = useMemo(() => {
    const incMap = new Map<string, number>();
    const expMap = new Map<string, number>();
    filteredEntries.forEach((e) => {
      if (e.flow === 'INCOME') {
        incMap.set(e.category, (incMap.get(e.category) || 0) + e.amount);
      } else {
        expMap.set(e.category, (expMap.get(e.category) || 0) + e.amount);
      }
    });
    const incomeCats = Array.from(incMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
    const expenseCats = Array.from(expMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
    return { incomeCats, expenseCats };
  }, [filteredEntries]);

  // Open Quick Add / Edit Form
  const openNewForm = (mode: 'INCOME' | 'EXPENSE') => {
    playUiClick();
    setEntryFormMode(mode);
    setEditingId(null);
    setFormDate(todayIso());
    setFormVoucherNo(
      mode === 'INCOME'
        ? `INC-${new Date().getFullYear().toString().slice(-2)}${String((financeData.incomeRecords?.length || 0) + 1).padStart(3, '0')}`
        : `EXP-${new Date().getFullYear().toString().slice(-2)}${String((financeData.expenses?.length || 0) + 1).padStart(3, '0')}`
    );
    setFormCategory(mode === 'INCOME' ? incomeCategoryOptions[0] : expenseCategoryOptions[0]);
    setFormTitle('');
    setFormParty('');
    setFormAmount('');
    setFormPayMode('CASH');
    setFormRemarks('');
  };

  const openEditEntry = (entry: UnifiedLedgerEntry) => {
    if (!entry.editable) return;
    setEntryFormMode(entry.flow);
    setEditingId(entry.rawId);
    setFormDate(entry.date);
    setFormVoucherNo(entry.voucherNo);
    setFormCategory(entry.category);
    setFormTitle(entry.title);
    setFormParty(entry.partyName === '—' ? '' : entry.partyName);
    setFormAmount(String(entry.amount));
    setFormPayMode(normalizePayMode(entry.paymentMode));
    setFormRemarks(entry.remarks || '');
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = Number(formAmount);
    if (!formTitle.trim() || !Number.isFinite(numericAmt) || numericAmt <= 0) return;

    if (entryFormMode === 'INCOME') {
      const record: SchoolIncomeRecord = {
        id: editingId || generateId('inc'),
        voucherNo: formVoucherNo.trim() || `INC-${Date.now().toString().slice(-5)}`,
        date: formDate || todayIso(),
        category: formCategory || 'Other School Income',
        title: formTitle.trim(),
        payerName: formParty.trim() || 'School Counter',
        amount: numericAmt,
        paymentMode: formPayMode,
        remarks: formRemarks.trim(),
        academicYear: activeSession,
        recordedBy: user?.displayName || user?.email || 'Admin',
      };

      updateFinanceData((prev) => {
        const list = prev.incomeRecords || [];
        const nextList = editingId
          ? list.map((item) => (item.id === editingId ? record : item))
          : [record, ...list];
        return { ...prev, incomeRecords: nextList };
      });
      showToast(
        lang === 'hi'
          ? `नई आय (${formatCurrencyExact(numericAmt)}) कैशबुक में दर्ज हो गई!`
          : `Income entry (${formatCurrencyExact(numericAmt)}) saved to Cashbook!`
      );
    } else if (entryFormMode === 'EXPENSE') {
      const record: ExpenseRecord = {
        id: editingId || generateId('exp'),
        title: formTitle.trim(),
        category: formCategory || 'Miscellaneous Expense',
        amount: numericAmt,
        date: formDate || todayIso(),
        paymentMode: formPayMode,
        paidTo: formParty.trim() || 'Vendor / Staff',
        remarks: formRemarks.trim(),
        recordedBy: user?.displayName || user?.email || 'Admin',
      };

      updateFinanceData((prev) => {
        const list = prev.expenses || [];
        const nextList = editingId
          ? list.map((item) => (item.id === editingId ? record : item))
          : [record, ...list];
        return { ...prev, expenses: nextList };
      });
      showToast(
        lang === 'hi'
          ? `नया खर्च (${formatCurrencyExact(numericAmt)}) कैशबुक में दर्ज हो गया!`
          : `Expense entry (${formatCurrencyExact(numericAmt)}) saved to Cashbook!`
      );
    }

    setEntryFormMode(null);
    setEditingId(null);
  };

  const handleRecordExpenseFromBill = (bill: CreditBillAssetRecord) => {
    const exp: ExpenseRecord = {
      id: generateId('exp'),
      title: `Bill Paid: ${bill.title}`,
      category: bill.materialType || 'Miscellaneous Expense',
      amount: bill.amount,
      date: todayIso(),
      paymentMode: 'CASH',
      paidTo: bill.partyOrVendor || 'Vendor',
      remarks: `Settled credit bill (${formatDateDMY(bill.date)})`,
      recordedBy: user?.displayName || user?.email || 'Admin',
    };
    updateFinanceData((prev) => ({
      ...prev,
      expenses: [exp, ...(prev.expenses || [])],
    }));
    showToast(
      lang === 'hi'
        ? `बिल भुगतान (${formatCurrencyExact(bill.amount)}) खर्च लेजर में भी दर्ज हो गया!`
        : `Bill payment (${formatCurrencyExact(bill.amount)}) synced to Expense Ledger!`
    );
  };

  const handleConfirmDelete = (entry: UnifiedLedgerEntry) => {
    if (!entry.editable) return;
    if (entry.source === 'OTHER_INCOME') {
      updateFinanceData((prev) => ({
        ...prev,
        incomeRecords: (prev.incomeRecords || []).filter((item) => item.id !== entry.rawId),
      }));
    } else if (entry.source === 'EXPENSE') {
      updateFinanceData((prev) => ({
        ...prev,
        expenses: (prev.expenses || []).filter((item) => item.id !== entry.rawId),
      }));
    }
    setPendingDeleteKey(null);
    showToast(lang === 'hi' ? 'प्रविष्टि सफलतापूर्वक हटाई गई।' : 'Entry deleted successfully.');
  };

  // Exports: Print, PDF, Multi-sheet Excel
  const handlePrintStatement = () => {
    if (!printRef.current) return;
    printElementWithStyles(
      printRef.current,
      `MMPS_School_Income_Expense_Statement_${todayIso()}`,
      { orientation: 'PORTRAIT', marginPreset: 'STANDARD' }
    );
  };

  const handleSavePdfStatement = async () => {
    if (!printRef.current) return;
    setExportingPdf(true);
    try {
      await saveElementToPdf(
        printRef.current,
        `MMPS_School_Income_Expense_Ledger_${todayIso()}`,
        { orientation: 'PORTRAIT', marginPreset: 'STANDARD' }
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSaveJpegStatement = async () => {
    if (!printRef.current) return;
    setExportingPdf(true);
    try {
      await saveElementToJpeg(
        printRef.current,
        `MMPS_School_Income_Expense_Ledger_${todayIso()}`,
        { orientation: 'PORTRAIT', marginPreset: 'STANDARD' }
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportExcel = () => {
    const passbookHeaders = [
      'S.No',
      'Date',
      'Voucher / Receipt No',
      'Type',
      'Source',
      'Category',
      'Particulars',
      'Party / Payer / Paid To',
      'Payment Mode',
      'Credit / Income (INR)',
      'Debit / Expense (INR)',
      'Running Balance (INR)',
      'Remarks',
    ];
    const passbookMatrix: Array<Array<string | number>> = allChronologicalEntries.map((e, i) => [
      i + 1,
      e.date,
      e.voucherNo,
      e.flow,
      e.sourceLabelEn,
      e.category,
      e.title,
      e.partyName,
      e.paymentMode,
      e.flow === 'INCOME' ? e.amount : 0,
      e.flow === 'EXPENSE' ? e.amount : 0,
      e.runningBalance,
      e.remarks || '',
    ]);
    const totalIncomeAll = allChronologicalEntries
      .filter((e) => e.flow === 'INCOME')
      .reduce((s, e) => s + e.amount, 0);
    const totalExpenseAll = allChronologicalEntries
      .filter((e) => e.flow === 'EXPENSE')
      .reduce((s, e) => s + e.amount, 0);
    passbookMatrix.push([
      '',
      'GRAND TOTAL',
      '',
      '',
      '',
      '',
      `${allChronologicalEntries.length} Total Entries`,
      '',
      '',
      totalIncomeAll,
      totalExpenseAll,
      totalIncomeAll - totalExpenseAll,
      'Net Cash Flow',
    ]);

    const incHeaders = ['S.No', 'Date', 'Receipt / Voucher', 'Source', 'Category', 'Title', 'Payer', 'Mode', 'Amount (INR)'];
    const incEntries = allChronologicalEntries.filter((e) => e.flow === 'INCOME');
    const incMatrix: Array<Array<string | number>> = incEntries.map((e, i) => [
      i + 1,
      e.date,
      e.voucherNo,
      e.sourceLabelEn,
      e.category,
      e.title,
      e.partyName,
      e.paymentMode,
      e.amount,
    ]);
    incMatrix.push(['', 'GRAND TOTAL', '', '', '', `${incEntries.length} Income Entries`, '', '', totalIncomeAll]);

    const expHeaders = ['S.No', 'Date', 'Voucher', 'Source', 'Category', 'Title', 'Paid To', 'Mode', 'Amount (INR)'];
    const expEntries = allChronologicalEntries.filter((e) => e.flow === 'EXPENSE');
    const expMatrix: Array<Array<string | number>> = expEntries.map((e, i) => [
      i + 1,
      e.date,
      e.voucherNo,
      e.sourceLabelEn,
      e.category,
      e.title,
      e.partyName,
      e.paymentMode,
      e.amount,
    ]);
    expMatrix.push(['', 'GRAND TOTAL', '', '', '', `${expEntries.length} Expense Entries`, '', '', totalExpenseAll]);

    const monthHeaders = [
      'Month',
      'Student Fees (INR)',
      'Other Income (INR)',
      'Total Income (INR)',
      'Staff Salaries (INR)',
      'School Expenses (INR)',
      'Total Expense (INR)',
      'Net Surplus / Deficit (INR)',
      'Entries',
    ];
    const monthMatrix: Array<Array<string | number>> = monthlySummary.map((m) => {
      const totInc = m.feeIncome + m.otherIncome;
      const totExp = m.salaryExpense + m.schoolExpense;
      return [m.month, m.feeIncome, m.otherIncome, totInc, m.salaryExpense, m.schoolExpense, totExp, totInc - totExp, m.count];
    });
    monthMatrix.push([
      'GRAND TOTAL',
      monthlySummary.reduce((s, m) => s + m.feeIncome, 0),
      monthlySummary.reduce((s, m) => s + m.otherIncome, 0),
      totalIncomeAll,
      monthlySummary.reduce((s, m) => s + m.salaryExpense, 0),
      monthlySummary.reduce((s, m) => s + m.schoolExpense, 0),
      totalExpenseAll,
      totalIncomeAll - totalExpenseAll,
      allChronologicalEntries.length,
    ]);

    exportStyledExcelWorkbook(`MMPS_Cashbook_A_to_Z_${todayIso()}`, [
      {
        sheetName: 'A_to_Z_Passbook',
        reportTitle: 'SCHOOL A-TO-Z CASHBOOK PASSBOOK (संपूर्ण आय-व्यय पासबुक)',
        reportSubtitle: `All Fee Receipts, Other Income, Staff Payroll & Expenses — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        legendText: 'Green = Credit / Income | Red = Debit / Expense | Blue = Running Balance',
        theme: 'ACCOUNTS_LEDGER',
        orientation: 'landscape',
        headers: passbookHeaders,
        rows: passbookMatrix,
      },
      {
        sheetName: 'All_Income',
        reportTitle: 'SCHOOL ALL INCOME REGISTER (कुल आय रजिस्टर)',
        reportSubtitle: `Student Fees + Donations + Grants + Books/Uniform — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        theme: 'EMERALD_ATTENDANCE',
        orientation: 'landscape',
        headers: incHeaders,
        rows: incMatrix,
      },
      {
        sheetName: 'All_Expenses',
        reportTitle: 'SCHOOL ALL EXPENSES REGISTER (कुल खर्च एवं वेतन रजिस्टर)',
        reportSubtitle: `Staff Salaries + Operational Expenses — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        theme: 'CRIMSON_DUES',
        orientation: 'landscape',
        headers: expHeaders,
        rows: expMatrix,
      },
      {
        sheetName: 'Monthly_Summary',
        reportTitle: 'MONTHLY PROFIT & LOSS SUMMARY (मासिक आय-व्यय विश्लेषण)',
        reportSubtitle: `Month-by-Month Surplus / Deficit Statement — Session ${activeSession}`,
        schoolName,
        schoolAddress,
        sessionLabel: activeSession,
        theme: 'ROYAL_NAVY',
        orientation: 'landscape',
        headers: monthHeaders,
        rows: monthMatrix,
      },
    ]);

    showToast(
      lang === 'hi'
        ? 'संपूर्ण रंगीन A-to-Z कैशबुक एक्सेल फाइल डाउनलोड हो गई!'
        : 'Complete colorful A-to-Z Cashbook Excel workbook exported!'
    );
  };

  // Navigate to a Cashbook sub-panel
  const openPanel = (panel: CashbookPanel) => {
    playUiClick();
    if (panel === 'passbook' || panel === 'income' || panel === 'expense' || panel === 'monthly') {
      setSubTab(panel);
    }
    setActivePanel(panel);
  };

  // Today formatted like "31 Dec 2026"
  const formattedTodayPill = useMemo(() => {
    const d = new Date();
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }, []);

  // Hub Menu Columns Definition (Matches screenshot 100%)
  interface HubTileItem {
    id: string;
    titleHi: string;
    titleEn: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
    borderClass: string;
    bgClass: string;
    iconBgClass: string;
    titleColorClass: string;
    arrowClass: string;
    keywords: string;
    onClick: () => void;
  }

  const col1Items: HubTileItem[] = [
    {
      id: 'new_income',
      titleHi: 'नई आय (Receipt)',
      titleEn: 'New Income (Receipt)',
      subtitle: '(New Income Entry)',
      icon: HandCoins,
      borderClass: 'border-[#118c54]',
      bgClass: 'bg-gradient-to-r from-[#f1fbf6] via-white to-[#def5ea]',
      iconBgClass: 'bg-[#118c54] text-white',
      titleColorClass: 'text-[#0c663d]',
      arrowClass: 'bg-[#118c54] text-white',
      keywords: 'income receipt aay nai aay fee जमा आय',
      onClick: () => openNewForm('INCOME'),
    },
    {
      id: 'new_expense',
      titleHi: 'नया खर्च (Payment)',
      titleEn: 'New Expense (Payment)',
      subtitle: '(New Expense Entry)',
      icon: Receipt,
      borderClass: 'border-[#cc234d]',
      bgClass: 'bg-gradient-to-r from-[#fff3f6] via-white to-[#fadce5]',
      iconBgClass: 'bg-[#cc234d] text-white',
      titleColorClass: 'text-[#9e1637]',
      arrowClass: 'bg-[#f4c0cf] text-[#9e1637]',
      keywords: 'expense payment kharch bill खर्च भुगतान',
      onClick: () => openNewForm('EXPENSE'),
    },
    {
      id: 'contra',
      titleHi: 'कॉन्ट्रा वाउचर',
      titleEn: 'Contra Voucher',
      subtitle: '(Cash ⇄ Bank)',
      icon: ArrowLeftRight,
      borderClass: 'border-[#2157b8]',
      bgClass: 'bg-gradient-to-r from-[#f0f6ff] via-white to-[#dce8ff]',
      iconBgClass: 'bg-[#2157b8] text-white',
      titleColorClass: 'text-[#18418c]',
      arrowClass: 'bg-[#d0e1ff] text-[#18418c]',
      keywords: 'contra cash bank transfer deposit withdraw कॉन्ट्रा',
      onClick: () => openPanel('contra'),
    },
    {
      id: 'credit_bills',
      titleHi: 'उधार / बिल व एसेट',
      titleEn: 'Credit / Bills / Assets',
      subtitle: '(Credit / Bills / Assets)',
      icon: Package,
      borderClass: 'border-[#c98412]',
      bgClass: 'bg-gradient-to-r from-[#fffbf0] via-white to-[#faecc8]',
      iconBgClass: 'bg-[#c98412] text-white',
      titleColorClass: 'text-[#8c5a06]',
      arrowClass: 'bg-[#f5dfa4] text-[#8c5a06]',
      keywords: 'credit bill udhar asset property vendor उधार बिल एसेट',
      onClick: () => openPanel('credit_bills'),
    },
    {
      id: 'loans',
      titleHi: 'लोन व देनदारी प्रबंधन',
      titleEn: 'Loans & Liabilities',
      subtitle: '(Bank/Personal Loans)',
      icon: Landmark,
      borderClass: 'border-[#7c30b5]',
      bgClass: 'bg-gradient-to-r from-[#faf3ff] via-white to-[#ebd6fc]',
      iconBgClass: 'bg-[#7c30b5] text-white',
      titleColorClass: 'text-[#5b1f8a]',
      arrowClass: 'bg-[#e3c4fa] text-[#5b1f8a]',
      keywords: 'loan emi bank personal debt liability लोन देनदारी',
      onClick: () => openPanel('loans'),
    },
  ];

  const col2Items: HubTileItem[] = [
    {
      id: 'financial_performance_overview',
      titleHi: 'त्वरित वित्तीय प्रदर्शन अवलोकन',
      titleEn: 'Financial Performance Dashboard',
      subtitle: '(8 KPIs, Charts, Health Gauge & Guide)',
      icon: BarChart3,
      borderClass: 'border-[#17365d]',
      bgClass: 'bg-gradient-to-r from-[#eef5ff] via-white to-[#d6e7ff]',
      iconBgClass: 'bg-[#17365d] text-amber-300',
      titleColorClass: 'text-[#0f2744]',
      arrowClass: 'bg-[#17365d] text-amber-300',
      keywords: 'analytics performance overview dashboard chart gauge report त्वरित वित्तीय प्रदर्शन अवलोकन',
      onClick: () => openPanel('analytics'),
    },
    {
      id: 'cashbook_overview',
      titleHi: 'कैशबुक डैशबोर्ड',
      titleEn: 'Cashbook Passbook',
      subtitle: '(Overview & A-Z Passbook)',
      icon: PieChart,
      borderClass: 'border-[#d08b12]',
      bgClass: 'bg-gradient-to-r from-[#fffcf2] via-white to-[#faedcc]',
      iconBgClass: 'bg-[#d08b12] text-white',
      titleColorClass: 'text-[#8f5d05]',
      arrowClass: 'bg-[#f7e2aa] text-[#8f5d05]',
      keywords: 'cashbook dashboard overview passbook all entries कैशबुक डैशबोर्ड',
      onClick: () => openPanel('passbook'),
    },
    {
      id: 'two_sided',
      titleHi: 'दोतरफा कैशबुक लेजर',
      titleEn: 'Two-Sided Cashbook',
      subtitle: '(प्राप्ति | भुगतान खाता)',
      icon: BookOpenText,
      borderClass: 'border-[#0f8699]',
      bgClass: 'bg-gradient-to-r from-[#f0fbfd] via-white to-[#d6f2f7]',
      iconBgClass: 'bg-[#0f8699] text-white',
      titleColorClass: 'text-[#0b5e6c]',
      arrowClass: 'bg-[#c5ecf3] text-[#0b5e6c]',
      keywords: 'two sided t format cashbook receipt payment दोतरफा कैशबुक लेजर',
      onClick: () => openPanel('two_sided'),
    },
    {
      id: 'income_ledger',
      titleHi: 'आय लेजर',
      titleEn: 'Income Ledger',
      subtitle: '(Receipt List)',
      icon: ListChecks,
      borderClass: 'border-[#1d8546]',
      bgClass: 'bg-gradient-to-r from-[#f2fcf5] via-white to-[#dbf5e3]',
      iconBgClass: 'bg-[#1d8546] text-white',
      titleColorClass: 'text-[#136132]',
      arrowClass: 'bg-[#c9efd6] text-[#136132]',
      keywords: 'income ledger receipt list fees आय लेजर',
      onClick: () => openPanel('income'),
    },
    {
      id: 'expense_ledger',
      titleHi: 'खर्च लेजर',
      titleEn: 'Expense Ledger',
      subtitle: '(Payment List)',
      icon: FileText,
      borderClass: 'border-[#b92b27]',
      bgClass: 'bg-gradient-to-r from-[#fff5f5] via-white to-[#fae0e0]',
      iconBgClass: 'bg-[#b92b27] text-white',
      titleColorClass: 'text-[#8c1d1a]',
      arrowClass: 'bg-[#f6cccc] text-[#8c1d1a]',
      keywords: 'expense ledger payment list salary खर्च लेजर',
      onClick: () => openPanel('expense'),
    },
    {
      id: 'balance_sheet',
      titleHi: 'बैलेंस शीट व ट्रायल बैलेंस',
      titleEn: 'Balance Sheet & Trial',
      subtitle: '(Financial Health)',
      icon: Scale,
      borderClass: 'border-[#3e42a8]',
      bgClass: 'bg-gradient-to-r from-[#f4f5ff] via-white to-[#dfe1fc]',
      iconBgClass: 'bg-[#3e42a8] text-white',
      titleColorClass: 'text-[#2b2e7d]',
      arrowClass: 'bg-[#d4d6fa] text-[#2b2e7d]',
      keywords: 'balance sheet trial balance financial health बैलेंस शीट ट्रायल',
      onClick: () => openPanel('balance_sheet'),
    },
    {
      id: 'financial_reports',
      titleHi: 'वित्तीय रिपोर्ट्स',
      titleEn: 'Financial Reports',
      subtitle: '(P&L, Cashflow, etc.)',
      icon: TrendingUp,
      borderClass: 'border-[#7c2685]',
      bgClass: 'bg-gradient-to-r from-[#fcf2fd] via-white to-[#efd5f2]',
      iconBgClass: 'bg-[#7c2685] text-white',
      titleColorClass: 'text-[#5c1963]',
      arrowClass: 'bg-[#e6c2eb] text-[#5c1963]',
      keywords: 'financial report profit loss p&l monthly cashflow वित्तीय रिपोर्ट',
      onClick: () => openPanel('monthly'),
    },
  ];

  const col3Items: HubTileItem[] = [
    {
      id: 'material_types',
      titleHi: 'सामग्री के प्रकार',
      titleEn: 'Material Types',
      subtitle: '(Material Types)',
      icon: Package,
      borderClass: 'border-[#b87c14]',
      bgClass: 'bg-gradient-to-r from-[#fffbf0] via-white to-[#f7e7c1]',
      iconBgClass: 'bg-[#b87c14] text-white',
      titleColorClass: 'text-[#7d5209]',
      arrowClass: 'bg-[#f2daa0] text-[#7d5209]',
      keywords: 'material types stock items furniture सामग्री प्रकार',
      onClick: () => openPanel('materials'),
    },
    {
      id: 'income_heads',
      titleHi: 'आय हेड प्रबंधन',
      titleEn: 'Manage Income Heads',
      subtitle: '(Manage Income Types)',
      icon: Layers,
      borderClass: 'border-[#118c78]',
      bgClass: 'bg-gradient-to-r from-[#effcf9] via-white to-[#d4f4ee]',
      iconBgClass: 'bg-[#118c78] text-white',
      titleColorClass: 'text-[#0c6153]',
      arrowClass: 'bg-[#c2ede5] text-[#0c6153]',
      keywords: 'income head category setup manage आय हेड प्रबंधन',
      onClick: () => openPanel('income_heads'),
    },
    {
      id: 'expense_cats',
      titleHi: 'खर्च कैटेगरी प्रबंधन',
      titleEn: 'Manage Expense Types',
      subtitle: '(Manage Expense Types)',
      icon: Tag,
      borderClass: 'border-[#b83265]',
      bgClass: 'bg-gradient-to-r from-[#fff3f8] via-white to-[#f8d7e5]',
      iconBgClass: 'bg-[#b83265] text-white',
      titleColorClass: 'text-[#871e46]',
      arrowClass: 'bg-[#f2c4d7] text-[#871e46]',
      keywords: 'expense category setup manage खर्च कैटेगरी प्रबंधन',
      onClick: () => openPanel('expense_cats'),
    },
    {
      id: 'payment_setup',
      titleHi: 'भुगतान माध्यम सेटअप',
      titleEn: 'Payment Mode Setup',
      subtitle: '(Cash/Bank/Online Setup)',
      icon: CreditCard,
      borderClass: 'border-[#22689c]',
      bgClass: 'bg-gradient-to-r from-[#f0f8ff] via-white to-[#d7eaf8]',
      iconBgClass: 'bg-[#22689c] text-white',
      titleColorClass: 'text-[#15486e]',
      arrowClass: 'bg-[#c5e0f4] text-[#15486e]',
      keywords: 'payment mode cash bank upi opening balance भुगतान माध्यम सेटअप',
      onClick: () => openPanel('payment_modes'),
    },
    {
      id: 'voucher_print',
      titleHi: 'वाउचर प्रिंटिंग',
      titleEn: 'Print Vouchers',
      subtitle: '(Print Vouchers)',
      icon: Printer,
      borderClass: 'border-[#334e68]',
      bgClass: 'bg-gradient-to-r from-[#f4f7fa] via-white to-[#dde6ef]',
      iconBgClass: 'bg-[#334e68] text-white',
      titleColorClass: 'text-[#1f3447]',
      arrowClass: 'bg-[#cbd8e6] text-[#1f3447]',
      keywords: 'voucher print receipt pdf slip वाउचर प्रिंटिंग',
      onClick: () => openPanel('voucher_print'),
    },
    {
      id: 'exit_module',
      titleHi: 'डैशबोर्ड वापसी',
      titleEn: 'Back to Dashboard',
      subtitle: '(Exit Module)',
      icon: LogOut,
      borderClass: 'border-[#8f2424]',
      bgClass: 'bg-gradient-to-r from-[#fff5f5] via-white to-[#f5d7d7]',
      iconBgClass: 'bg-[#8f2424] text-white',
      titleColorClass: 'text-[#6e1717]',
      arrowClass: 'bg-[#ecc3c3] text-[#6e1717]',
      keywords: 'dashboard back exit home डैशबोर्ड वापसी',
      onClick: () => {
        playUiClick();
        if (onNavigate) onNavigate('dashboard');
      },
    },
  ];

  const filterHubList = (items: HubTileItem[]) => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.titleHi.toLowerCase().includes(q) ||
        i.titleEn.toLowerCase().includes(q) ||
        i.subtitle.toLowerCase().includes(q) ||
        i.keywords.toLowerCase().includes(q)
    );
  };

  const filteredCol1 = filterHubList(col1Items);
  const filteredCol2 = filterHubList(col2Items);
  const filteredCol3 = filterHubList(col3Items);

  const panelTitleMap: Record<CashbookPanel, { hi: string; en: string }> = {
    hub: { hi: 'लेखांकन केंद्र (Cashbook Hub)', en: 'Accounting Hub' },
    analytics: { hi: 'त्वरित वित्तीय प्रदर्शन अवलोकन (Performance Dashboard)', en: 'Quick Financial Performance Overview' },
    passbook: { hi: 'कैशबुक डैशबोर्ड व संपूर्ण A-Z पासबुक', en: 'Cashbook Overview & A-Z Passbook' },
    two_sided: { hi: 'दोतरफा कैशबुक लेजर (प्राप्ति | भुगतान खाता)', en: 'Two-Sided Cashbook Ledger' },
    income: { hi: 'आय लेजर (All Receipts Register)', en: 'Income Ledger (Receipt List)' },
    expense: { hi: 'खर्च लेजर (All Payments Register)', en: 'Expense Ledger (Payment List)' },
    monthly: { hi: 'वित्तीय रिपोर्ट्स (मासिक लाभ-हानि व कैशफ्लो)', en: 'Financial Reports (P&L & Cashflow)' },
    contra: { hi: 'कॉन्ट्रा वाउचर (Cash ⇄ Bank)', en: 'Contra Vouchers (Cash ⇄ Bank)' },
    credit_bills: { hi: 'उधार / बिल व एसेट प्रबंधन', en: 'Credit Bills & School Assets' },
    loans: { hi: 'लोन व देनदारी प्रबंधन', en: 'Loans & Liabilities Management' },
    balance_sheet: { hi: 'बैलेंस शीट व ट्रायल बैलेंस', en: 'Balance Sheet & Trial Balance' },
    materials: { hi: 'सामग्री के प्रकार सेटअप', en: 'Material Types Setup' },
    income_heads: { hi: 'आय हेड प्रबंधन', en: 'Manage Income Heads' },
    expense_cats: { hi: 'खर्च कैटेगरी प्रबंधन', en: 'Manage Expense Categories' },
    payment_modes: { hi: 'भुगतान माध्यम व ओपनिंग बैलेंस सेटअप', en: 'Payment Mode Setup' },
    voucher_print: { hi: 'ऑफिशियल वाउचर प्रिंटिंग स्टूडियो', en: 'Official Voucher Printing Studio' },
  };

  return (
    <div className="mmps-cashbook-canvas rounded-2xl border border-[#e7d4b3] p-3 sm:p-4 space-y-3.5 relative overflow-hidden">
      {/* Subtle decorative floating gold coins in background corners */}
      <div className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-25" aria-hidden="true">
        <span className="mmps-coin-float absolute top-24 left-[18%] text-amber-500 font-black text-xl">₹</span>
        <span
          className="mmps-coin-float absolute top-40 right-[26%] text-emerald-600 font-black text-lg"
          style={{ animationDelay: '1.8s' }}
        >
          ₹
        </span>
        <span
          className="mmps-coin-float absolute bottom-20 left-[44%] text-amber-600 font-black text-2xl"
          style={{ animationDelay: '3.2s' }}
        >
          ₹
        </span>
      </div>

      {/* =====================================================================
          ROYAL CASHBOOK MANAGEMENT HEADER BAR (Exact Screenshot Heritage Style)
          ===================================================================== */}
      <header className="mmps-cashbook-header relative z-10 rounded-xl px-3.5 py-2.5 border border-[#f5c46b]/45 shadow-md flex flex-wrap items-center justify-between gap-2.5 text-white">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              playUiClick();
              if (activePanel !== 'hub') {
                setActivePanel('hub');
              } else if (onNavigate) {
                onNavigate('dashboard');
              }
            }}
            className="mmps-btn-3d-sm inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border border-yellow-200 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>
              {activePanel !== 'hub'
                ? lang === 'hi'
                  ? 'लेखांकन केंद्र'
                  : 'Cashbook Hub'
                : lang === 'hi'
                ? 'डैशबोर्ड'
                : 'Dashboard'}
            </span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-white p-0.5 border-2 border-amber-300 shadow-sm shrink-0 overflow-hidden">
              <img
                src={logoSrc}
                alt="School Logo"
                className="w-full h-full rounded-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="hidden md:flex bg-white rounded-lg px-1.5 py-0.5 border border-amber-300/90 shadow-xs shrink min-w-0 overflow-hidden">
              <img
                src={brandNameBannerSrc}
                alt={schoolName}
                style={getHeaderBarBannerStyle(brandSizing)}
                className="block"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-royal-en text-base sm:text-lg font-black tracking-wide text-amber-100 leading-tight truncate">
                CASHBOOK MANAGEMENT
              </h1>
              <p className="text-[11px] font-semibold text-amber-100/90 truncate">
                {lang === 'hi'
                  ? 'आय एवं व्यय लेखांकन केंद्र'
                  : 'Financial Accounting & Cashbook Suite'}
              </p>
            </div>
          </div>
        </div>

        {/* Right Header Controls: Performance Analytics CTA, Session, Date, HI/EN Switch */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openPanel(activePanel === 'analytics' ? 'hub' : 'analytics')}
            className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border border-[#bae6fd]/85 text-[11px] font-black cursor-pointer whitespace-nowrap shadow-sm"
          >
            <BarChart3 className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {activePanel === 'analytics'
                ? lang === 'hi'
                  ? 'कैशबुक हब देखें'
                  : 'Cashbook Hub'
                : lang === 'hi'
                ? 'त्वरित प्रदर्शन अवलोकन'
                : 'Performance Analytics'}
            </span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-amber-300/35 text-[11px] font-bold text-amber-50 whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {lang === 'hi' ? `सत्र: ${activeSession}` : `Session: ${activeSession}`}
            </span>
          </span>

          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-amber-300/35 text-[11px] font-mono font-bold text-amber-50 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 text-amber-300" />
            <span>{formattedTodayPill}</span>
          </span>

          {/* Working Bilingual Toggle */}
          <div className="inline-flex items-center rounded-full bg-black/35 p-0.5 border border-amber-200/40 shrink-0">
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setLang('hi');
              }}
              className={`mmps-no-3d px-2.5 py-0.5 rounded-full text-[11px] font-black cursor-pointer transition-colors ${
                lang === 'hi' ? 'bg-amber-300 text-[#5e1410]' : 'text-amber-100 hover:text-white'
              }`}
            >
              HI
            </button>
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setLang('en');
              }}
              className={`mmps-no-3d px-2.5 py-0.5 rounded-full text-[11px] font-black cursor-pointer transition-colors ${
                lang === 'en' ? 'bg-amber-300 text-[#5e1410]' : 'text-amber-100 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          6 STITCHED-BORDER COLORFUL KPI CARDS (Exact Screenshot Strip)
          ===================================================================== */}
      <div className="relative z-10 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {/* 1. Total Session Income (Teal) */}
        <button
          type="button"
          onClick={() => openPanel('income')}
          className="mmps-stitched-kpi text-center px-3 py-3 text-white cursor-pointer bg-gradient-to-b from-[#17969e] to-[#0e6b73]"
        >
          <div className="text-[11px] font-bold text-teal-50 flex items-center justify-center gap-1 whitespace-nowrap truncate">
            <span>↑</span>
            <span>{lang === 'hi' ? 'चालू सत्र की कुल आय' : 'Session Total Income'}</span>
          </div>
          <div className="text-base sm:text-lg font-black font-mono tabular-nums tracking-tight mt-0.5">
            {formatCurrencyExact(summaryStats.totalIncome)}
          </div>
        </button>

        {/* 2. Total Session Expense (Crimson/Rose) */}
        <button
          type="button"
          onClick={() => openPanel('expense')}
          className="mmps-stitched-kpi text-center px-3 py-3 text-white cursor-pointer bg-gradient-to-b from-[#d9365f] to-[#a81c40]"
        >
          <div className="text-[11px] font-bold text-rose-50 flex items-center justify-center gap-1 whitespace-nowrap truncate">
            <span>↓</span>
            <span>{lang === 'hi' ? 'चालू सत्र का कुल खर्च' : 'Session Total Expense'}</span>
          </div>
          <div className="text-base sm:text-lg font-black font-mono tabular-nums tracking-tight mt-0.5">
            {formatCurrencyExact(summaryStats.totalExpense)}
          </div>
        </button>

        {/* 3. Net Balance (Emerald Green) */}
        <button
          type="button"
          onClick={() => openPanel('passbook')}
          className="mmps-stitched-kpi text-center px-3 py-3 text-white cursor-pointer bg-gradient-to-b from-[#1ca460] to-[#117341]"
        >
          <div className="text-[11px] font-bold text-emerald-50 flex items-center justify-center gap-1 whitespace-nowrap truncate">
            <span>⚖</span>
            <span>{lang === 'hi' ? 'नेट बैलेंस' : 'Net Balance'}</span>
          </div>
          <div className="text-base sm:text-lg font-black font-mono tabular-nums tracking-tight mt-0.5">
            {formatCurrencyExact(summaryStats.netSurplus)}
          </div>
        </button>

        {/* 4. Cash Balance (Golden Amber) */}
        <button
          type="button"
          onClick={() => openPanel('contra')}
          className="mmps-stitched-kpi text-center px-3 py-3 text-white cursor-pointer bg-gradient-to-b from-[#e0a224] to-[#b57a0d]"
        >
          <div className="text-[11px] font-bold text-amber-50 flex items-center justify-center gap-1 whitespace-nowrap truncate">
            <span>💵</span>
            <span>{lang === 'hi' ? 'नकद शेष (सभी सत्र)' : 'Cash Balance (All)'}</span>
          </div>
          <div className="text-base sm:text-lg font-black font-mono tabular-nums tracking-tight mt-0.5">
            {formatCurrencyExact(summaryStats.cashBalance)}
          </div>
        </button>

        {/* 5. Bank Balance (Royal Blue) */}
        <button
          type="button"
          onClick={() => openPanel('payment_modes')}
          className="mmps-stitched-kpi text-center px-3 py-3 text-white cursor-pointer bg-gradient-to-b from-[#2f66cc] to-[#1c4496]"
        >
          <div className="text-[11px] font-bold text-blue-50 flex items-center justify-center gap-1 whitespace-nowrap truncate">
            <span>🏦</span>
            <span>{lang === 'hi' ? 'बैंक शेष (सभी सत्र)' : 'Bank / UPI Balance'}</span>
          </div>
          <div className="text-base sm:text-lg font-black font-mono tabular-nums tracking-tight mt-0.5">
            {formatCurrencyExact(summaryStats.bankBalance)}
          </div>
        </button>

        {/* 6. Outstanding Loan (Royal Purple) */}
        <button
          type="button"
          onClick={() => openPanel('loans')}
          className="mmps-stitched-kpi text-center px-3 py-3 text-white cursor-pointer bg-gradient-to-b from-[#8b40c9] to-[#632499]"
        >
          <div className="text-[11px] font-bold text-purple-50 flex items-center justify-center gap-1 whitespace-nowrap truncate">
            <span>📄</span>
            <span>{lang === 'hi' ? 'बकाया लोन (कुल)' : 'Outstanding Loan'}</span>
          </div>
          <div className="text-base sm:text-lg font-black font-mono tabular-nums tracking-tight mt-0.5">
            {formatCurrencyExact(summaryStats.outstandingLoans)}
          </div>
        </button>
      </div>

      {/* Feedback Toast Banner */}
      {feedbackBanner && (
        <div className="relative z-10 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2 shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* =====================================================================
          INLINE ADD / EDIT INCOME OR EXPENSE FORM DRAWER (Works from Hub or Sub-Views)
          ===================================================================== */}
      {entryFormMode && (
        <form
          onSubmit={handleSaveEntry}
          className="relative z-10 bg-white border-2 border-[#d4a44e] rounded-xl p-4 space-y-3 shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              {entryFormMode === 'INCOME' ? (
                <PlusCircle className="w-4 h-4 text-emerald-600" />
              ) : (
                <MinusCircle className="w-4 h-4 text-rose-600" />
              )}
              <span>
                {editingId
                  ? entryFormMode === 'INCOME'
                    ? lang === 'hi'
                      ? 'आय प्रविष्टि संपादित करें (Edit Income)'
                      : 'Edit School Income Entry'
                    : lang === 'hi'
                    ? 'खर्च प्रविष्टि संपादित करें (Edit Expense)'
                    : 'Edit School Expense Entry'
                  : entryFormMode === 'INCOME'
                  ? lang === 'hi'
                    ? 'नई आय (Receipt) दर्ज करें'
                    : 'Record New Income (Receipt)'
                  : lang === 'hi'
                  ? 'नया खर्च (Payment) दर्ज करें'
                  : 'Record New Expense (Payment)'}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => {
                setEntryFormMode(null);
                setEditingId(null);
              }}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'दिनांक (Date) *' : 'Date *'}
              </label>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'वाउचर / रसीद क्र.' : 'Voucher / Receipt No.'}
              </label>
              <input
                type="text"
                value={formVoucherNo}
                onChange={(e) => setFormVoucherNo(e.target.value)}
                placeholder="e.g. INC-2601"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'मद / श्रेणी (Category) *' : 'Category *'}
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
              >
                {(entryFormMode === 'INCOME' ? incomeCategoryOptions : expenseCategoryOptions).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'राशि (Amount ₹) *' : 'Amount (₹) *'}
              </label>
              <input
                type="number"
                required
                min={1}
                step="any"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono font-bold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'विवरण / शीर्षक (Particulars) *' : 'Particulars / Description *'}
              </label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={
                  entryFormMode === 'INCOME'
                    ? 'e.g. Admission Forms Sale / Books & Uniform / Grant Received'
                    : 'e.g. Monthly Electricity Bill / Bus Diesel 40L / Chalk & Register'
                }
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {entryFormMode === 'INCOME'
                  ? lang === 'hi'
                    ? 'प्राप्तकर्ता / किससे प्राप्त'
                    : 'Received From (Payer)'
                  : lang === 'hi'
                  ? 'किसे भुगतान किया (Paid To)'
                  : 'Paid To (Vendor / Person)'}
              </label>
              <input
                type="text"
                value={formParty}
                onChange={(e) => setFormParty(e.target.value)}
                placeholder="Name / Vendor / Dept"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {lang === 'hi' ? 'भुगतान माध्यम (Mode)' : 'Payment Mode'}
              </label>
              <select
                value={formPayMode}
                onChange={(e) => setFormPayMode(e.target.value as 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE')}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
            <input
              type="text"
              value={formRemarks}
              onChange={(e) => setFormRemarks(e.target.value)}
              placeholder={lang === 'hi' ? 'अतिरिक्त टिप्पणी / बिल नंबर (वैकल्पिक)' : 'Optional bill number or remarks'}
              className="flex-1 h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEntryFormMode(null);
                  setEditingId(null);
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-lg text-white text-xs font-extrabold cursor-pointer ${
                  entryFormMode === 'INCOME' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {editingId
                  ? lang === 'hi'
                    ? 'अपडेट सेव करें'
                    : 'Save Changes'
                  : entryFormMode === 'INCOME'
                  ? lang === 'hi'
                    ? 'आय सेव करें'
                    : 'Save Income Entry'
                  : lang === 'hi'
                  ? 'खर्च सेव करें'
                  : 'Save Expense Entry'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* =====================================================================
          VIEW A: ROYAL 4-COLUMN ACCOUNTING HUB ("लेखांकन केंद्र")
          ===================================================================== */}
      {activePanel === 'hub' ? (
        <div className="relative z-10 space-y-3">
          {/* Section Title + Search Bar Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 flex-1">
              <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#c98412] shrink-0" />
              <h2 className="text-base sm:text-lg font-black text-[#7a1e14] whitespace-nowrap">
                {lang === 'hi' ? 'लेखांकन केंद्र' : 'Accounting Hub'}
              </h2>
              <div className="h-[2px] flex-1 bg-gradient-to-r from-[#d69f3a]/70 via-[#e8c67d]/50 to-transparent rounded-full" />
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[#9b6a24] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={menuSearchRef}
                type="text"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'नाम से मेन्यू खोजें... ( / दबाएँ )'
                    : 'Search cashbook menu... ( press / )'
                }
                className="w-full h-9 pl-9 pr-8 rounded-full bg-white/95 border border-[#dbb56b] text-xs font-semibold text-slate-800 placeholder:text-[#9c7b46] focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-sm"
              />
              {menuSearch && (
                <button
                  type="button"
                  onClick={() => setMenuSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 4-COLUMN ROYAL ACCOUNTING GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
            {/* COLUMN 1: लेन-देन दर्ज करें (Green Header) */}
            <section className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-[#128a52] to-[#23a668] text-white px-3.5 py-2.5 flex items-center gap-2 border-b-2 border-[#e0b868]">
                <Edit2 className="w-4 h-4 text-amber-200 shrink-0" />
                <h3 className="text-xs sm:text-sm font-extrabold tracking-wide">
                  {lang === 'hi' ? 'लेन-देन दर्ज करें' : 'Record Transactions'}
                </h3>
              </div>
              <div className="p-2.5 space-y-2.5">
                {filteredCol1.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`mmps-cashbook-tile w-full text-left rounded-xl border-2 ${item.borderClass} ${item.bgClass} px-3 py-3 flex items-center justify-between gap-2.5 cursor-pointer`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-xl ${item.iconBgClass} flex items-center justify-center shadow-sm shrink-0`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <div className={`text-sm font-extrabold leading-tight truncate ${item.titleColorClass}`}>
                            {lang === 'hi' ? item.titleHi : item.titleEn}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full ${item.arrowClass} flex items-center justify-center shrink-0`}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
                {filteredCol1.length === 0 && (
                  <p className="text-center text-xs text-slate-400 py-4">No matching item</p>
                )}
              </div>
            </section>

            {/* COLUMN 2: लेजर व रिपोर्ट (Royal Blue Header) */}
            <section className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-[#1f56b5] to-[#2c72d6] text-white px-3.5 py-2.5 flex items-center gap-2 border-b-2 border-[#e0b868]">
                <BarChart3 className="w-4 h-4 text-amber-200 shrink-0" />
                <h3 className="text-xs sm:text-sm font-extrabold tracking-wide">
                  {lang === 'hi' ? 'लेजर व रिपोर्ट' : 'Ledgers & Reports'}
                </h3>
              </div>
              <div className="p-2.5 space-y-2.5">
                {filteredCol2.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`mmps-cashbook-tile w-full text-left rounded-xl border-2 ${item.borderClass} ${item.bgClass} px-3 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl ${item.iconBgClass} flex items-center justify-center shadow-sm shrink-0`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className={`text-[13px] font-extrabold leading-tight truncate ${item.titleColorClass}`}>
                            {lang === 'hi' ? item.titleHi : item.titleEn}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full ${item.arrowClass} flex items-center justify-center shrink-0`}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
                {filteredCol2.length === 0 && (
                  <p className="text-center text-xs text-slate-400 py-4">No matching item</p>
                )}
              </div>
            </section>

            {/* COLUMN 3: सेटअप व टूल (Teal Header) */}
            <section className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-[#0f8574] to-[#1aa18e] text-white px-3.5 py-2.5 flex items-center gap-2 border-b-2 border-[#e0b868]">
                <Settings2 className="w-4 h-4 text-amber-200 shrink-0" />
                <h3 className="text-xs sm:text-sm font-extrabold tracking-wide">
                  {lang === 'hi' ? 'सेटअप व टूल' : 'Setup & Tools'}
                </h3>
              </div>
              <div className="p-2.5 space-y-2.5">
                {filteredCol3.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`mmps-cashbook-tile w-full text-left rounded-xl border-2 ${item.borderClass} ${item.bgClass} px-3 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl ${item.iconBgClass} flex items-center justify-center shadow-sm shrink-0`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className={`text-[13px] font-extrabold leading-tight truncate ${item.titleColorClass}`}>
                            {lang === 'hi' ? item.titleHi : item.titleEn}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full ${item.arrowClass} flex items-center justify-center shrink-0`}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
                {filteredCol3.length === 0 && (
                  <p className="text-center text-xs text-slate-400 py-4">No matching item</p>
                )}
              </div>
            </section>

            {/* COLUMN 4: त्वरित झलक (Quick Glance — Maroon Header) */}
            <section className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden flex flex-col">
              <div className="bg-gradient-to-r from-[#78171c] to-[#9e262c] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 border-b-2 border-[#e0b868]">
                <div className="flex items-center gap-2 min-w-0">
                  <Gauge className="w-4 h-4 text-amber-200 shrink-0" />
                  <h3 className="text-xs sm:text-sm font-extrabold tracking-wide truncate">
                    {lang === 'hi' ? 'त्वरित झलक' : 'Quick Glance'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => openPanel('analytics')}
                  className="px-2 py-0.5 rounded-full bg-amber-300 hover:bg-amber-200 text-[#5e1410] text-[10px] font-black cursor-pointer whitespace-nowrap shrink-0 transition"
                >
                  {lang === 'hi' ? 'पूरा अवलोकन →' : 'Full View →'}
                </button>
              </div>

              <div className="p-3 space-y-3">
                {/* 6-Month Income vs Expense Grouped Bar Chart */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 text-emerald-800">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#169156]" />
                        {lang === 'hi' ? 'आय' : 'Income'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-rose-900">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#9e262c]" />
                        {lang === 'hi' ? 'खर्च' : 'Expense'}
                      </span>
                    </div>
                    <span className="text-slate-500">
                      {lang === 'hi' ? 'पिछले 6 माह' : 'Last 6 Months'}
                    </span>
                  </div>

                  <div className="bg-[#fffdf8] border border-[#eadbc0] rounded-xl p-2.5">
                    <div className="h-28 flex items-end justify-between gap-1.5 pt-4">
                      {quickGlanceAnalytics.months.map((m) => {
                        const incH =
                          m.income > 0
                            ? Math.max(10, Math.round((m.income / quickGlanceAnalytics.maxBarVal) * 100))
                            : 3;
                        const expH =
                          m.expense > 0
                            ? Math.max(10, Math.round((m.expense / quickGlanceAnalytics.maxBarVal) * 100))
                            : 3;
                        return (
                          <div key={m.key} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                            <div className="w-full h-20 flex items-end justify-center gap-1 relative">
                              <div
                                title={`${m.label} Income: ${formatCurrencyExact(m.income)}`}
                                className="w-2.5 sm:w-3 rounded-t bg-[#169156] transition-all relative group"
                                style={{ height: `${incH}%` }}
                              >
                                {m.income > 0 && m.income >= quickGlanceAnalytics.maxBarVal * 0.45 && (
                                  <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[9px] font-mono font-extrabold text-emerald-800 whitespace-nowrap">
                                    {formatShortInr(m.income)}
                                  </span>
                                )}
                              </div>
                              <div
                                title={`${m.label} Expense: ${formatCurrencyExact(m.expense)}`}
                                className="w-2.5 sm:w-3 rounded-t bg-[#9e262c] transition-all"
                                style={{ height: `${expH}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-bold text-slate-600">{m.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* हाल के लेन-देन (Recent Transactions) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#9b2615]" />
                      <span>{lang === 'hi' ? 'हाल के लेन-देन' : 'Recent Transactions'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPanel('passbook')}
                      className="text-[11px] font-extrabold text-blue-700 hover:underline cursor-pointer"
                    >
                      {lang === 'hi' ? 'सभी देखें >' : 'View All >'}
                    </button>
                  </div>

                  <div className="divide-y divide-[#f1e6d2] border border-[#eadbc0] rounded-xl bg-white overflow-hidden">
                    {newestFirstAll.slice(0, 7).map((tx) => (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => {
                          setSelectedVoucherId(tx.id);
                          openPanel('voucher_print');
                        }}
                        className="w-full text-left px-2.5 py-1.5 hover:bg-amber-50/70 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        title={lang === 'hi' ? 'वाउचर प्रिंट देखने के लिए क्लिक करें' : 'Click to view/print voucher'}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                            {formatShortDDMM(tx.date)}
                          </span>
                          <span className="text-[11px] font-bold text-slate-800 truncate">
                            {tx.source === 'FEE'
                              ? lang === 'hi'
                                ? 'फीस संग्रह'
                                : 'Fee Collection'
                              : tx.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[11px] font-mono tabular-nums font-extrabold ${
                              tx.flow === 'INCOME' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {tx.flow === 'INCOME' ? '+' : '-'}
                            {formatCurrencyExact(tx.amount)}
                          </span>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {formatModeHindi(tx.paymentMode, lang)}
                          </span>
                        </div>
                      </button>
                    ))}
                    {newestFirstAll.length === 0 && (
                      <div className="py-6 text-center text-[11px] text-slate-400">
                        {lang === 'hi' ? 'अभी कोई लेन-देन दर्ज नहीं है' : 'No transactions yet'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Month-over-Month Comparison Cards (इस माह • आय | इस माह • खर्च) */}
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <div className="rounded-xl bg-[#ecf9f2] border border-[#b7e6cd] p-2.5">
                    <div className="text-[10px] font-extrabold text-emerald-900">
                      {lang === 'hi' ? 'इस माह • आय' : 'This Month • Inc'}
                    </div>
                    <div className="flex items-baseline gap-1 mt-0.5 flex-wrap">
                      <span className="text-sm font-black font-mono tabular-nums text-emerald-800">
                        {formatCurrencyExact(quickGlanceAnalytics.thisMonthIncome)}
                      </span>
                      {quickGlanceAnalytics.incDeltaPct !== 0 && (
                        <span className="text-[9px] font-mono font-extrabold text-emerald-700">
                          {quickGlanceAnalytics.incDeltaPct > 0 ? '▲' : '▼'}
                          {Math.abs(quickGlanceAnalytics.incDeltaPct)}%
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-600 font-mono tabular-nums mt-0.5">
                      {lang === 'hi' ? 'पिछला माह: ' : 'Last: '}
                      {formatCurrency(quickGlanceAnalytics.prevMonthIncome)}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#fff2f4] border border-[#f2c6cf] p-2.5">
                    <div className="text-[10px] font-extrabold text-rose-900">
                      {lang === 'hi' ? 'इस माह • खर्च' : 'This Month • Exp'}
                    </div>
                    <div className="flex items-baseline gap-1 mt-0.5 flex-wrap">
                      <span className="text-sm font-black font-mono tabular-nums text-rose-800">
                        {formatCurrencyExact(quickGlanceAnalytics.thisMonthExpense)}
                      </span>
                      {quickGlanceAnalytics.expDeltaPct !== 0 && (
                        <span className="text-[9px] font-mono font-extrabold text-rose-700">
                          {quickGlanceAnalytics.expDeltaPct > 0 ? '▲' : '▼'}
                          {Math.abs(quickGlanceAnalytics.expDeltaPct)}%
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-600 font-mono tabular-nums mt-0.5">
                      {lang === 'hi' ? 'पिछला माह: ' : 'Last: '}
                      {formatCurrency(quickGlanceAnalytics.prevMonthExpense)}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : (
        /* ===================================================================
           VIEW B: DEDICATED SUB-MODULE WORKSPACE (With 1-Click Return to Hub)
           =================================================================== */
        <div className="relative z-10 space-y-3.5 mmps-royal-module-workspace">
          {/* Sub-Module Royal Action Bar + Multi-Color Glossy 3D Sub-Menu Tabs */}
          <div className="bg-white/95 border-2 border-[#dcc59d] rounded-2xl p-3 space-y-2.5 shadow-sm no-print">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => openPanel('hub')}
                  className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#b54513] via-[#8c1d18] to-[#5e1410] text-amber-100 border border-[#f5c46b]/85 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-amber-300" />
                  <span>{lang === 'hi' ? 'लेखांकन केंद्र' : 'Back to Hub'}</span>
                </button>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#c98412] shrink-0" />
                  <h2 className="text-sm sm:text-base font-black text-[#7a1e14] truncate">
                    {lang === 'hi' ? panelTitleMap[activePanel].hi : panelTitleMap[activePanel].en}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openNewForm('INCOME')}
                  className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#34d399] via-[#10b981] to-[#047857] text-white border border-[#a7f3d0]/85 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? '+ नई आय' : '+ Income'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openNewForm('EXPENSE')}
                  className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#fb7185] via-[#e11d48] to-[#9f1239] text-white border border-[#fecdd3]/85 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <MinusCircle className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? '- नया खर्च' : '- Expense'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#2dd4bf] via-[#0d9488] to-[#115e59] text-white border border-[#99f6e4]/80 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-amber-200" />
                  <span>Excel</span>
                </button>
                {(activePanel === 'passbook' ||
                  activePanel === 'income' ||
                  activePanel === 'expense' ||
                  activePanel === 'monthly') && (
                  <>
                    <button
                      type="button"
                      disabled={exportingPdf}
                      onClick={handleSavePdfStatement}
                      className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#c084fc] via-[#9333ea] to-[#581c87] text-white border border-[#e9d5ff]/80 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-200" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingPdf}
                      onClick={handleSaveJpegStatement}
                      className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#f59e0b] via-[#d97706] to-[#92400e] text-white border border-[#fde68a]/80 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-amber-100" />
                      <span>HD JPEG</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintStatement}
                      className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border border-[#bae6fd]/80 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Multi-Color Mixed Website-Style 3D Glossy Cashbook Sub-Menu Switcher */}
            <div className="pt-2 border-t border-[#efe0c2] flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'analytics', hi: 'प्रदर्शन अवलोकन (Charts)', en: 'Analytics', cls: 'from-[#1e3a8a] via-[#172554] to-[#0f172a] text-amber-200 border-amber-300/85' },
                  { id: 'passbook', hi: 'A-Z पासबुक', en: 'Passbook', cls: 'from-[#fde047] via-[#f59e0b] to-[#b45309] text-[#3b1506] border-[#fef08a]' },
                  { id: 'two_sided', hi: 'दोतरफा लेजर', en: 'Two-Sided', cls: 'from-[#2dd4bf] via-[#0d9488] to-[#115e59] text-white border-[#99f6e4]/85' },
                  { id: 'income', hi: 'आय लेजर', en: 'Income', cls: 'from-[#34d399] via-[#10b981] to-[#047857] text-white border-[#a7f3d0]/85' },
                  { id: 'expense', hi: 'खर्च लेजर', en: 'Expense', cls: 'from-[#fb7185] via-[#e11d48] to-[#9f1239] text-white border-[#fecdd3]/85' },
                  { id: 'contra', hi: 'कॉन्ट्रा वाउचर', en: 'Contra', cls: 'from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border-[#bae6fd]/85' },
                  { id: 'credit_bills', hi: 'उधार व एसेट', en: 'Credit & Assets', cls: 'from-[#fb923c] via-[#ea580c] to-[#9a3412] text-white border-[#fed7aa]/85' },
                  { id: 'loans', hi: 'लोन प्रबंधन', en: 'Loans', cls: 'from-[#c084fc] via-[#9333ea] to-[#581c87] text-white border-[#e9d5ff]/85' },
                  { id: 'balance_sheet', hi: 'बैलेंस शीट', en: 'Balance Sheet', cls: 'from-[#818cf8] via-[#4f46e5] to-[#312e81] text-white border-[#c7d2fe]/85' },
                  { id: 'monthly', hi: 'वित्तीय रिपोर्ट', en: 'Reports', cls: 'from-[#f472b6] via-[#db2777] to-[#831843] text-white border-[#fbcfe8]/85' },
                  { id: 'voucher_print', hi: 'वाउचर प्रिंट', en: 'Vouchers', cls: 'from-[#ef4444] via-[#991b1b] to-[#5e1410] text-amber-50 border-[#f5c46b]/85' },
                  { id: 'payment_modes', hi: 'भुगतान सेटअप', en: 'Setup', cls: 'from-[#38bdf8] via-[#0284c7] to-[#075985] text-white border-[#bae6fd]/85' },
                ] as Array<{ id: CashbookPanel; hi: string; en: string; cls: string }>
              ).map((tab) => {
                const isAct = activePanel === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => openPanel(tab.id)}
                    className={`mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-b border text-[11px] font-black cursor-pointer whitespace-nowrap transition-all ${tab.cls} ${
                      isAct
                        ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#fdf7e9] scale-[1.03] brightness-110'
                        : 'opacity-90 hover:opacity-100'
                    }`}
                  >
                    <span>{lang === 'hi' ? tab.hi : tab.en}</span>
                    {isAct && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-amber-200 ring-2 ring-white/80 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dedicated Sub-Views */}
          {activePanel === 'analytics' && (
            <FinancialPerformanceDashboard
              lang={lang}
              schoolName={schoolName}
              activeSession={activeSession}
              entries={allChronologicalEntries}
              extras={extras}
              onBackToHub={() => openPanel('hub')}
              onOpenDetailedLedger={() => openPanel('passbook')}
              onOpenVoucher={(entryId) => {
                setSelectedVoucherId(entryId);
                openPanel('voucher_print');
              }}
            />
          )}

          {activePanel === 'contra' && (
            <ContraVoucherView
              lang={lang}
              schoolName={schoolName}
              schoolAddress={schoolAddress}
              logoSrc={logoSrc}
              activeSession={activeSession}
              extras={extras}
              onUpdateExtras={updateExtras}
              onNotify={showToast}
              recordedBy={user?.displayName || user?.email || 'Admin'}
            />
          )}

          {activePanel === 'credit_bills' && (
            <CreditBillsAssetsView
              lang={lang}
              schoolName={schoolName}
              schoolAddress={schoolAddress}
              logoSrc={logoSrc}
              activeSession={activeSession}
              extras={extras}
              onUpdateExtras={updateExtras}
              onNotify={showToast}
              onRecordExpenseFromBill={handleRecordExpenseFromBill}
            />
          )}

          {activePanel === 'loans' && (
            <LoansManagementView
              lang={lang}
              schoolName={schoolName}
              schoolAddress={schoolAddress}
              logoSrc={logoSrc}
              activeSession={activeSession}
              extras={extras}
              onUpdateExtras={updateExtras}
              onNotify={showToast}
            />
          )}

          {activePanel === 'two_sided' && (
            <TwoSidedCashbookView
              lang={lang}
              schoolName={schoolName}
              schoolAddress={schoolAddress}
              logoSrc={logoSrc}
              activeSession={activeSession}
              extras={extras}
              onUpdateExtras={updateExtras}
              onNotify={showToast}
              entries={newestFirstAll}
            />
          )}

          {activePanel === 'balance_sheet' && (
            <BalanceSheetTrialView
              lang={lang}
              schoolName={schoolName}
              schoolAddress={schoolAddress}
              logoSrc={logoSrc}
              activeSession={activeSession}
              extras={extras}
              onUpdateExtras={updateExtras}
              onNotify={showToast}
              totalIncome={summaryStats.totalIncome}
              feeIncome={summaryStats.feeIncome}
              otherIncome={summaryStats.otherIncome}
              totalExpense={summaryStats.totalExpense}
              salaryExpense={summaryStats.salaryExpense}
              schoolExpense={summaryStats.schoolExpense}
              cashBalance={summaryStats.cashBalance}
              bankBalance={summaryStats.bankBalance}
              outstandingLoans={summaryStats.outstandingLoans}
              pendingBills={summaryStats.pendingBills}
              fixedAssets={summaryStats.fixedAssets}
            />
          )}

          {(activePanel === 'materials' ||
            activePanel === 'income_heads' ||
            activePanel === 'expense_cats' ||
            activePanel === 'payment_modes') && (
            <CashbookSetupManagerView
              lang={lang}
              schoolName={schoolName}
              schoolAddress={schoolAddress}
              logoSrc={logoSrc}
              activeSession={activeSession}
              extras={extras}
              onUpdateExtras={updateExtras}
              onNotify={showToast}
              section={activePanel}
              builtInIncomeHeads={DEFAULT_INCOME_CATEGORIES}
              builtInExpenseCats={DEFAULT_EXPENSE_CATEGORIES}
            />
          )}

          {activePanel === 'voucher_print' && (
            <VoucherPrintStudioView
              lang={lang}
              schoolName={schoolName}
              schoolAddress={schoolAddress}
              schoolPhone={coreDirectory.settings.phone}
              logoSrc={logoSrc}
              activeSession={activeSession}
              extras={extras}
              onUpdateExtras={updateExtras}
              onNotify={showToast}
              entries={newestFirstAll}
              initialSelectedId={selectedVoucherId}
            />
          )}

          {/* CORE PASSBOOK / INCOME / EXPENSE / MONTHLY P&L VIEWS */}
          {(activePanel === 'passbook' ||
            activePanel === 'income' ||
            activePanel === 'expense' ||
            activePanel === 'monthly') && (
            <div className="space-y-3.5">
              {/* Sub-Tabs & Live Filter Toolbar */}
              <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      {
                        id: 'passbook' as AccountsSubTab,
                        labelHi: '1. संपूर्ण A-Z पासबुक',
                        labelEn: '1. A-to-Z Passbook',
                        icon: BookOpenText,
                      },
                      {
                        id: 'income' as AccountsSubTab,
                        labelHi: '2. आय लेजर (Receipts)',
                        labelEn: '2. Income Ledger',
                        icon: ArrowDownLeft,
                      },
                      {
                        id: 'expense' as AccountsSubTab,
                        labelHi: '3. खर्च लेजर (Payments)',
                        labelEn: '3. Expense Ledger',
                        icon: ArrowUpRight,
                      },
                      {
                        id: 'monthly' as AccountsSubTab,
                        labelHi: '4. मासिक P&L व रिपोर्ट्स',
                        labelEn: '4. Monthly P&L Reports',
                        icon: BarChart3,
                      },
                    ]
                      .filter((t) => allowedAccountSubTabs.includes(t.id))
                      .map((t) => {
                        const Icon = t.icon;
                        const active = activePanel === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => openPanel(t.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
                              active ? 'bg-[#0B1D51] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? t.labelHi : t.labelEn}</span>
                          </button>
                        );
                      })}
                  </div>

                  <div className="text-xs font-mono tabular-nums font-bold text-slate-600">
                    {displayEntries.length} {lang === 'hi' ? 'एंट्री दिख रही हैं' : 'entries shown'}
                  </div>
                </div>

                {/* Filter Row */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        lang === 'hi'
                          ? 'वाउचर नं., छात्र/पार्टी नाम, मद या विवरण से खोजें...'
                          : 'Search voucher, student/party name, category, remarks...'
                      }
                      className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={monthFilter}
                      onChange={(e) => setMonthFilter(e.target.value)}
                      className="h-8 px-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                    >
                      <option value="ALL">{lang === 'hi' ? 'सभी माह' : 'All Months'}</option>
                      {availableMonths.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  {activePanel === 'passbook' && (
                    <select
                      value={flowFilter}
                      onChange={(e) => setFlowFilter(e.target.value as 'ALL' | 'INCOME' | 'EXPENSE')}
                      className="h-8 px-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                    >
                      <option value="ALL">All (Income + Expense)</option>
                      <option value="INCOME">Income Only (+)</option>
                      <option value="EXPENSE">Expense Only (-)</option>
                    </select>
                  )}

                  <select
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value as 'ALL' | LedgerSource)}
                    className="h-8 px-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                  >
                    <option value="ALL">All Sources (A-Z)</option>
                    <option value="FEE">Student Fees</option>
                    <option value="OTHER_INCOME">Other School Income</option>
                    <option value="SALARY">Staff Salaries</option>
                    <option value="EXPENSE">School Expenses</option>
                  </select>

                  <select
                    value={modeFilter}
                    onChange={(e) =>
                      setModeFilter(e.target.value as 'ALL' | 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE')
                    }
                    className="h-8 px-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                  >
                    <option value="ALL">All Modes</option>
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>

                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    title="From Date"
                    className="h-8 px-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    title="To Date"
                    className="h-8 px-2 rounded-lg border border-slate-300 text-xs"
                  />

                  {(searchQuery ||
                    dateFrom ||
                    dateTo ||
                    monthFilter !== 'ALL' ||
                    flowFilter !== 'ALL' ||
                    sourceFilter !== 'ALL' ||
                    modeFilter !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setDateFrom('');
                        setDateTo('');
                        setMonthFilter('ALL');
                        setFlowFilter('ALL');
                        setSourceFilter('ALL');
                        setModeFilter('ALL');
                      }}
                      className="h-8 px-2.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* MAIN PRINTABLE LEDGER / ANALYTICS CONTENT */}
              <div ref={printRef} className="space-y-4">
                <div className="hidden print:flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    {logoSrc && (
                      <img
                        src={logoSrc}
                        alt="Logo"
                        style={{
                          width: `${brandSizing.docLogoPx}px`,
                          height: `${brandSizing.docLogoPx}px`,
                        }}
                        className="rounded-full object-contain border-2 border-amber-500 p-0.5 shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div style={{ width: `${brandSizing.docWidthPct}%` }} className="max-w-full">
                        <img
                          src={brandNameBannerSrc}
                          alt={schoolName}
                          style={getBannerImgStyle(
                            brandSizing.docFitMode,
                            Math.round(brandSizing.docHeightPx * 0.82)
                          )}
                          className="block"
                        />
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">{schoolAddress}</div>
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-black text-sm text-slate-900">SCHOOL CASHBOOK STATEMENT</div>
                    <div>
                      Session: {activeSession} · Printed: {formatDateDMY(todayIso())}
                    </div>
                    <div className="font-mono font-bold mt-0.5">
                      Income: {formatCurrencyExact(summaryStats.totalIncome)} | Expense:{' '}
                      {formatCurrencyExact(summaryStats.totalExpense)} | Net:{' '}
                      {formatCurrencyExact(summaryStats.netSurplus)}
                    </div>
                  </div>
                </div>

                {/* LEDGER TABLE */}
                {activePanel !== 'monthly' && (
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    {displayEntries.length === 0 ? (
                      <div className="p-10 text-center space-y-3">
                        <p className="text-sm font-bold text-slate-700">
                          {lang === 'hi'
                            ? 'इस फ़िल्टर में अभी कोई आय या खर्च एंट्री नहीं मिली।'
                            : 'No income or expense entries match the current filter.'}
                        </p>
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => openNewForm('INCOME')}
                            className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                          >
                            + Record Income
                          </button>
                          <button
                            type="button"
                            onClick={() => openNewForm('EXPENSE')}
                            className="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            - Record Expense
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-extrabold">
                              <th className="py-2.5 px-3 whitespace-nowrap">{lang === 'hi' ? 'दिनांक' : 'Date'}</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">{lang === 'hi' ? 'वाउचर / रसीद' : 'Voucher No.'}</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">{lang === 'hi' ? 'स्रोत' : 'Source'}</th>
                              <th className="py-2.5 px-3">{lang === 'hi' ? 'विवरण एवं श्रेणी' : 'Particulars & Category'}</th>
                              <th className="py-2.5 px-3">{lang === 'hi' ? 'पार्टी / छात्र / स्टाफ' : 'Party / Person'}</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">{lang === 'hi' ? 'माध्यम' : 'Mode'}</th>
                              <th className="py-2.5 px-3 text-right whitespace-nowrap text-emerald-800">
                                {lang === 'hi' ? 'आय (+₹)' : 'Income (+₹)'}
                              </th>
                              <th className="py-2.5 px-3 text-right whitespace-nowrap text-rose-800">
                                {lang === 'hi' ? 'व्यय (-₹)' : 'Expense (-₹)'}
                              </th>
                              {activePanel === 'passbook' && (
                                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                                  {lang === 'hi' ? 'शेष राशि' : 'Running Bal.'}
                                </th>
                              )}
                              <th className="py-2.5 px-3 text-right whitespace-nowrap no-print">
                                {lang === 'hi' ? 'कार्य' : 'Action'}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {displayEntries.map((entry) => (
                              <tr key={entry.id} className="hover:bg-amber-50/40 transition-colors">
                                <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                  {formatDateDMY(entry.date)}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-800 whitespace-nowrap">
                                  {entry.voucherNo}
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span
                                    className={`text-[11px] font-bold ${
                                      entry.flow === 'INCOME' ? 'text-emerald-700' : 'text-rose-700'
                                    }`}
                                  >
                                    {lang === 'hi' ? entry.sourceLabelHi : entry.sourceLabelEn}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 min-w-[200px]">
                                  <div className="font-bold text-slate-900">{entry.title}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {entry.category}
                                    {entry.remarks ? ` · ${entry.remarks}` : ''}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-slate-700">{entry.partyName}</td>
                                <td className="py-2.5 px-3 text-[11px] font-mono text-slate-600 whitespace-nowrap">
                                  {formatModeHindi(entry.paymentMode, lang)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-extrabold text-emerald-700 whitespace-nowrap">
                                  {entry.flow === 'INCOME' ? formatCurrencyExact(entry.amount) : '—'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-extrabold text-rose-700 whitespace-nowrap">
                                  {entry.flow === 'EXPENSE' ? formatCurrencyExact(entry.amount) : '—'}
                                </td>
                                {activePanel === 'passbook' && (
                                  <td
                                    className={`py-2.5 px-3 text-right font-mono tabular-nums font-extrabold whitespace-nowrap ${
                                      entry.runningBalance >= 0 ? 'text-slate-900' : 'text-rose-700'
                                    }`}
                                  >
                                    {formatCurrencyExact(entry.runningBalance)}
                                  </td>
                                )}
                                <td className="py-2.5 px-3 text-right whitespace-nowrap no-print">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedVoucherId(entry.id);
                                        openPanel('voucher_print');
                                      }}
                                      className="p-1.5 rounded hover:bg-amber-50 text-amber-700 cursor-pointer"
                                      title="Print Voucher"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                    </button>
                                    {entry.editable ? (
                                      pendingDeleteKey === entry.id ? (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => handleConfirmDelete(entry)}
                                            className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                          >
                                            Confirm
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setPendingDeleteKey(null)}
                                            className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                                          >
                                            No
                                          </button>
                                        </>
                                      ) : (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => openEditEntry(entry)}
                                            className="p-1.5 rounded hover:bg-blue-50 text-blue-700 cursor-pointer"
                                            title="Edit Entry"
                                          >
                                            <Edit2 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setPendingDeleteKey(entry.id)}
                                            className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                                            title="Delete Entry"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-semibold text-slate-400">Auto</span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-slate-900">
                              <td colSpan={6} className="py-2.5 px-3 text-right">
                                {lang === 'hi' ? 'कुल योग (Filtered Total):' : 'Filtered Period Total:'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800 whitespace-nowrap">
                                {formatCurrencyExact(
                                  filteredEntries
                                    .filter((e) => e.flow === 'INCOME')
                                    .reduce((sum, e) => sum + e.amount, 0)
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-800 whitespace-nowrap">
                                {formatCurrencyExact(
                                  filteredEntries
                                    .filter((e) => e.flow === 'EXPENSE')
                                    .reduce((sum, e) => sum + e.amount, 0)
                                )}
                              </td>
                              {activePanel === 'passbook' && (
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                                  {formatCurrencyExact(
                                    filteredEntries.reduce(
                                      (sum, e) => sum + (e.flow === 'INCOME' ? e.amount : -e.amount),
                                      0
                                    )
                                  )}
                                </td>
                              )}
                              <td className="no-print" />
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* MONTHLY P&L & CATEGORY ANALYTICS */}
                {activePanel === 'monthly' && (
                  <div className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {lang === 'hi'
                            ? 'मासिक आय-व्यय एवं शुद्ध बचत विवरण (Month-wise P&L Statement)'
                            : 'Month-wise Income, Expense & Net Surplus Statement'}
                        </h3>
                        <span className="text-xs font-mono text-slate-500">{monthlySummary.length} months</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 font-extrabold text-slate-700">
                              <th className="py-2.5 px-3">Month</th>
                              <th className="py-2.5 px-3 text-right">Student Fees</th>
                              <th className="py-2.5 px-3 text-right">Other Income</th>
                              <th className="py-2.5 px-3 text-right text-emerald-800">Total Income</th>
                              <th className="py-2.5 px-3 text-right">Staff Salary</th>
                              <th className="py-2.5 px-3 text-right">School Bills</th>
                              <th className="py-2.5 px-3 text-right text-rose-800">Total Expense</th>
                              <th className="py-2.5 px-3 text-right">Net Surplus</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {monthlySummary.map((m) => {
                              const totInc = m.feeIncome + m.otherIncome;
                              const totExp = m.salaryExpense + m.schoolExpense;
                              const net = totInc - totExp;
                              return (
                                <tr key={m.month} className="hover:bg-slate-50">
                                  <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{m.month}</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                    {formatCurrencyExact(m.feeIncome)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                    {formatCurrencyExact(m.otherIncome)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                                    {formatCurrencyExact(totInc)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                    {formatCurrencyExact(m.salaryExpense)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                    {formatCurrencyExact(m.schoolExpense)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700">
                                    {formatCurrencyExact(totExp)}
                                  </td>
                                  <td
                                    className={`py-2.5 px-3 text-right font-mono tabular-nums font-extrabold ${
                                      net >= 0 ? 'text-[#0B1D51]' : 'text-rose-700'
                                    }`}
                                  >
                                    {formatCurrencyExact(net)}
                                  </td>
                                </tr>
                              );
                            })}
                            {monthlySummary.length === 0 && (
                              <tr>
                                <td colSpan={8} className="py-8 text-center text-slate-500">
                                  No monthly records available yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                          {lang === 'hi' ? 'आय का मद-वार विवरण (Income by Category)' : 'Income Breakdown by Category'}
                        </h3>
                        {categoryBreakdown.incomeCats.length === 0 ? (
                          <p className="text-xs text-slate-500">No income recorded in selected period.</p>
                        ) : (
                          <div className="space-y-2.5">
                            {categoryBreakdown.incomeCats.map((c) => {
                              const pct =
                                summaryStats.totalIncome > 0
                                  ? Math.round((c.amount / summaryStats.totalIncome) * 100)
                                  : 0;
                              return (
                                <div key={c.category} className="space-y-1">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-800">{c.category}</span>
                                    <span className="font-mono tabular-nums font-extrabold text-emerald-700">
                                      {formatCurrencyExact(c.amount)} ({pct}%)
                                    </span>
                                  </div>
                                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-emerald-600 rounded-full"
                                      style={{ width: `${Math.max(2, pct)}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-800">
                          {lang === 'hi' ? 'व्यय का मद-वार विवरण (Expense by Category)' : 'Expense Breakdown by Category'}
                        </h3>
                        {categoryBreakdown.expenseCats.length === 0 ? (
                          <p className="text-xs text-slate-500">No expenses recorded in selected period.</p>
                        ) : (
                          <div className="space-y-2.5">
                            {categoryBreakdown.expenseCats.map((c) => {
                              const pct =
                                summaryStats.totalExpense > 0
                                  ? Math.round((c.amount / summaryStats.totalExpense) * 100)
                                  : 0;
                              return (
                                <div key={c.category} className="space-y-1">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-800">{c.category}</span>
                                    <span className="font-mono tabular-nums font-extrabold text-rose-700">
                                      {formatCurrencyExact(c.amount)} ({pct}%)
                                    </span>
                                  </div>
                                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-rose-600 rounded-full"
                                      style={{ width: `${Math.max(2, pct)}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
